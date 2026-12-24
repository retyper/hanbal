/**
 * 보스 타격감 묶음 (12-01 형 「보스가 공격을 하는 게 아니라 그냥 의미 없이 땅에 불이 붙는 기분」 · tools/out/boss-study/DESIGN.md §6) — 그리기만.
 * 판(haebi.ts · 큰 보스 판)은 읽기만 한다. 박자는 boss-beat.ts 가 찾고, 이 모듈은 그 순간에 화면만 움직인다:
 *  - 히트스톱: 보스·타격 이펙트·맞은 장수의 「그림」만 hit.stop 초 멈춘다 (판은 계속 돈다 · 그동안 붙든 자세를 그린다)
 *  - 흔들림: 땅을 치는 수는 세로(폰 5 · PC 8px) · 내지르는 수는 공격 방향(3px) · 지수 감쇠 · 이미 있는 흔들림과는 더 큰 쪽 하나만
 *  - 먼지 14 + 돌 파편 6 (낱 입자 · 저사양은 적게) · 그을음 1초
 *  - 장수 피격: 흰 섬광 · 그림만 밀렸다 돌아옴 · 화면 가장자리 붉은 띠 · 붉은 피해 숫자(1.5배)
 * 시계는 그리기 시계(RaidFeel.time · 없으면 판 초) — 숨은 탭·멈춤 창에서는 같이 멈춘다. 입자는 처음에 만든 그릇을 돌려 쓴다(틀마다 새 물건 없음).
 */
import { RAID_BOSS_FEEL as BF, HAEBI_RUN as C, HAEBI_CHAMPION as B } from '../tune/params.ts'
import { bossBeatWatcher, type BossBeat } from './boss-beat.ts'
import type { HaebiRun, Mob } from './haebi.ts'

const H = BF.hit, I = BF.imugi, E = BF.warlord.entry, TAU = Math.PI * 2
const unit = (x: number) => Math.max(0, Math.min(1, x))
/** 자리로 정하는 들쭉날쭉 (0~1 · 그림 전용 · 난수 없음) */
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }

interface Dust { /** 물빛 먼지 (이무기 물줄기) */ wet: boolean; on: boolean; x: number; y: number; vx: number; vy: number; born: number; life: number; r0: number; r1: number }
interface Rock { on: boolean; x: number; y: number; vx: number; vy: number; born: number; life: number; lift: number; spin: number }
interface Soot { on: boolean; x: number; y: number; born: number; r: number }
interface HeroNum { on: boolean; x: number; y: number; born: number; text: string }
const dusts: Dust[] = Array.from({ length: 96 }, () => ({ wet: false, on: false, x: 0, y: 0, vx: 0, vy: 0, born: 0, life: 0, r0: 0, r1: 0 }))
const rocks: Rock[] = Array.from({ length: 40 }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, born: 0, life: 0, lift: 0, spin: 0 }))
const soots: Soot[] = Array.from({ length: 8 }, () => ({ on: false, x: 0, y: 0, born: 0, r: 0 }))
const heroNums: HeroNum[] = Array.from({ length: 6 }, () => ({ on: false, x: 0, y: 0, born: 0, text: '' }))
let dustAt = 0, rockAt = 0, sootAt = 0, numAt = 0

const watch = bossBeatWatcher()
const state = {
  run: null as HaebiRun | null, now: 0, low: false, phone: false, hp: 0,
  /** 흔들림: 시작 · 길이 · 크기 · 방향 */
  shakeAt: -9, shakeLife: 0, shakeAmp: 0, shakeDx: 0, shakeDy: 1,
  /** 마지막 타격 (장수 맞음 판정 창) */
  impactAt: -9, impactX: 0, impactY: 0,
  /** 장수 피격 */
  heroAt: -9, heroDx: 0, heroDy: 0,
  /** 마지막 타격이 이무기의 것인가 (맞은 장수의 밀림 크기를 따로 쓴다) */
  impactWet: false, heroPush: H.heroPush.v as number, heroBack: H.heroBack.v as number,
  /** 장수가 큰 몸 뒤에 섰다 (그 몸을 그린 쪽이 알려 준다 · 그린 뒤 실루엣) */
  behind: false,
}
/** 보스별 그림 멈춤 — 멈춘 때 · 붙든 자세 */
const holds = new WeakMap<object, { until: number; pose: unknown }>()
/** 중간 보스 낙하 등장 (내린 때 · 자리) */
const lands = new WeakMap<Mob, number>()
let landing = { x: 0, y: 0, at: -9 }
/** 낙하 등장 그림 자리 — 판이 화면 가장자리에 낳으면 그림만 화면 안(tx,ty)에 내려앉히고 settle 초에 걸쳐 판 자리로 (rx,ry: 내려앉은 때의 판 자리) */
const entries = new WeakMap<Mob, { tx: number; ty: number; rx: number; ry: number; at: number }>()
export interface ViewRect { left: number; top: number; right: number; bottom: number }
const beatsSeen: BossBeat[] = []

const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
export const bossFeelNow = () => state.now
export const bossFeelLow = () => state.low
/** 이 프레임에 찾은 박자 (그리는 쪽이 칸·이펙트를 맞출 때 읽는다) */
export const bossBeats = (): readonly BossBeat[] => beatsSeen

/** delay: 이 초 뒤에 흔들기 시작 (그림 멈춤이 풀리는 때 · bossShake 는 그 전엔 0) */
function startShake(amp: number, life: number, dx: number, dy: number, delay = 0) {
  const left = state.shakeAmp * Math.exp(-H.shakeDecay.v * unit((state.now - state.shakeAt) / (state.shakeLife || 1)))
  if (state.now - state.shakeAt < state.shakeLife && left > amp) return
  state.shakeAt = state.now + delay; state.shakeLife = life; state.shakeAmp = amp; state.shakeDx = dx; state.shakeDy = dy
}
function spawnDust(x: number, y: number, n: number, speedK: number, ring = 0, wet = false) {
  for (let i = 0; i < n; i++) {
    const d = dusts[dustAt]!; dustAt = (dustAt + 1) % dusts.length
    const a = i * TAU / n + hash(x + i, y) * .5, v = (H.dustSpeedMin.v + (H.dustSpeedMax.v - H.dustSpeedMin.v) * hash(i, x * .01 + y)) * speedK
    d.on = true; d.wet = wet; d.x = x + Math.cos(a) * ring; d.y = y + Math.sin(a) * ring * .45; d.vx = Math.cos(a) * v; d.vy = Math.sin(a) * v * .45; d.born = state.now + H.stop.v; d.life = H.dustLife.v * (.8 + .4 * hash(y, i))
    d.r0 = H.dustFrom.v * (.7 + .6 * hash(i, y)); d.r1 = H.dustTo.v * (.7 + .6 * hash(x, i))
  }
}
function spawnRocks(x: number, y: number, n: number) {
  for (let i = 0; i < n; i++) {
    const r = rocks[rockAt]!; rockAt = (rockAt + 1) % rocks.length
    const a = i * TAU / n + hash(i, x) * .8, v = H.rockSpeed.v * (.6 + .8 * hash(y, i))
    r.on = true; r.x = x; r.y = y; r.vx = Math.cos(a) * v; r.vy = Math.sin(a) * v * .45; r.born = state.now + H.stop.v; r.life = H.rockLife.v * (.8 + .4 * hash(x, i)); r.lift = H.rockLift.v * (.6 + .8 * hash(i, i + y)); r.spin = (hash(i, 3) - .5) * 20
  }
}
function impact(b: BossBeat, who: Mob | undefined) {
  state.impactAt = state.now; state.impactX = b.x; state.impactY = b.y
  if (who?.giant) holds.set(who.giant, { until: state.now + H.stop.v, pose: who.giant.pose })
  else if (who) holds.set(who, { until: state.now + H.stop.v, pose: null })
  // 12-25 이무기만: 흔들림을 그림 멈춤 뒤로(뚝 → 팡) · 더 크게 · 물줄기와 솟구침의 먼지는 물빛
  const giant = who?.giant as { kind?: string; attack?: { move?: string } | null } | undefined, imugi = giant?.kind === 'imugi', delay = imugi && I.shakeDelay ? H.stop.v : 0
  state.impactWet = imugi
  if (b.heavy) startShake(imugi ? (state.phone ? I.shakeHeavyPhone.v : I.shakeHeavyPc.v) : state.phone ? H.shakeHeavyPhone.v : H.shakeHeavyPc.v, H.shakeHeavyLife.v, 0, 1, delay)
  else startShake(imugi ? I.shakeLight.v : H.shakeLight.v, H.shakeLightLife.v, b.dx, b.dy, delay)
  const k = b.heavy ? 1 : H.lightDust.v
  spawnDust(b.x, b.y, Math.round((state.low ? H.dustLow.v : H.dust.v) * k), 1, 0, imugi && (!b.heavy || giant?.attack?.move === 'emerge'))
  if (b.heavy) {
    spawnRocks(b.x, b.y, state.low ? H.rocksLow.v : H.rocks.v)
    const s = soots[sootAt]!; sootAt = (sootAt + 1) % soots.length; s.on = true; s.x = b.x; s.y = b.y; s.born = state.now; s.r = H.scorchR.v
  }
}

/** drawField 맨 앞에서 한 번 — 박자를 찾고 이펙트를 켠다 (판은 읽기만) */
export function beginBossFeel(s: HaebiRun, now: number, low: boolean, view?: ViewRect) {
  if (state.run !== s || now < state.now - 1) {
    state.run = s; state.hp = s.hp; state.shakeAt = state.impactAt = state.heroAt = -9; landing.at = -9
    for (const p of dusts) p.on = false; for (const p of rocks) p.on = false; for (const p of soots) p.on = false; for (const p of heroNums) p.on = false
  }
  state.now = now; state.low = low; state.phone = coarse; state.behind = false
  beatsSeen.length = 0
  for (const b of watch(s)) {
    beatsSeen.push(b)
    if (b.kind === 'impact') impact(b, b.who as Mob)
  }
  // 중간 보스 낙하 등장: 내린 순간 흔들림 · 먼지 고리
  for (const e of s.enemies) {
    const c = e.champion; if (!c || e.kind !== 'boss' || e.giant || c.mode !== 'enter') continue
    if (lands.has(e)) continue
    let spot = entries.get(e)
    if (!spot) {
      const v = view ?? { left: 0, top: 0, right: C.width, bottom: C.height }, w = v.right - v.left, h = v.bottom - v.top
      const tx = Math.max(v.left + w * E.viewX.v, Math.min(v.right - w * E.viewX.v, e.x)), ty = Math.max(v.top + h * E.viewTop.v, Math.min(v.bottom - h * E.viewBottom.v, e.y))
      spot = { tx, ty, rx: e.x, ry: e.y, at: -1 }; entries.set(e, spot)
    }
    if (B.entrySeconds - c.t >= E.fall.v) {
      lands.set(e, now); spot.at = now; spot.rx = e.x; spot.ry = e.y; landing = { x: spot.tx, y: spot.ty, at: now }
      startShake(E.shake.v, E.shakeLife.v, 0, 1)
      spawnDust(spot.tx, spot.ty, state.low ? Math.round(E.dust.v / 2) : E.dust.v, .6, E.ring.v * .35)
    }
  }
  // 장수가 보스 타격 직후에 맞았다
  if (s.hp < state.hp - 1e-9 && now - state.impactAt <= H.window.v) {
    const dx = s.x - state.impactX, dy = s.y - state.impactY, d = Math.hypot(dx, dy) || 1
    state.heroAt = now; state.heroDx = dx / d; state.heroDy = dy / d
    state.heroPush = state.impactWet ? I.heroPush.v : H.heroPush.v; state.heroBack = state.impactWet ? I.heroBack.v : H.heroBack.v
    const n = heroNums[numAt]!; numAt = (numAt + 1) % heroNums.length
    n.on = true; n.x = s.x; n.y = s.y - C.heroPx * .9; n.born = now; n.text = String(Math.max(1, Math.round(state.hp - s.hp)))
  }
  state.hp = s.hp
}
const thuds = new WeakSet<object>()
/** 쓰러진 큰 몸이 땅에 닿는 순간 (그림 전용 · 몸 하나에 한 번) — 세로 흔들림과 먼지. 판은 건드리지 않는다. */
export function bossThud(key: object, x: number, y: number) {
  if (thuds.has(key)) return
  thuds.add(key)
  startShake(state.phone ? I.shakeHeavyPhone.v : I.shakeHeavyPc.v, H.shakeHeavyLife.v, 0, 1)
  spawnDust(x, y, state.low ? H.dustLow.v : H.dust.v, 1)
}
/** 화면 흔들림 (판 좌표 px) — 이미 있는 흔들림과 견주어 큰 쪽만 쓰게 크기도 준다 */
export function bossShake(): { x: number; y: number; amp: number } {
  const age = state.now - state.shakeAt
  if (age < 0 || age >= state.shakeLife) return NO_SHAKE
  const amp = state.shakeAmp * Math.exp(-H.shakeDecay.v * age / state.shakeLife), w = Math.sin(age * TAU * H.shakeHz.v)
  SHAKE.x = state.shakeDx * amp * w; SHAKE.y = state.shakeDy * amp * w; SHAKE.amp = amp
  return SHAKE
}
const NO_SHAKE = { x: 0, y: 0, amp: 0 }, SHAKE = { x: 0, y: 0, amp: 0 }
/** 히트스톱 동안 붙든 큰 보스 자세 — 판은 계속 돌고 그림만 그 자세로 (풀리면 지금 자세로 따라잡는다) */
export function heldGiant<G extends { pose: unknown }>(g: G): G {
  const h = holds.get(g)
  return h && state.now < h.until && h.pose && h.pose !== g.pose ? { ...g, pose: h.pose } : g
}
/** 중간 보스의 그림 멈춤이 남은 초 */
export function heldFor(e: object) { const h = holds.get(e); return h ? Math.max(0, h.until - state.now) : 0 }
/** 장수 피격 그림 — 흰 섬광 · 밀림(px) · 칸 멈춤 */
export function heroHitLook(): { white: boolean; dx: number; dy: number; hold: boolean } {
  const age = state.now - state.heroAt
  if (age < 0 || age > state.heroBack + H.heroFlash.v) { HERO.white = false; HERO.dx = HERO.dy = 0; HERO.hold = false; return HERO }
  const push = age < H.stop.v ? 1 : 1 - unit((age - H.stop.v) / state.heroBack)
  HERO.white = age < H.heroFlash.v; HERO.dx = state.heroDx * state.heroPush * push; HERO.dy = state.heroDy * state.heroPush * push * .5; HERO.hold = age < H.stop.v
  return HERO
}
const HERO = { white: false, dx: 0, dy: 0, hold: false }
/** 낙하 등장 둘레 졸개의 움찔 (그리기만 · 판 자리는 그대로) */
export function flinchOf(x: number, y: number): { x: number; y: number } {
  const age = state.now - landing.at
  if (age < 0 || age >= E.flinchLife.v) return NO_SHAKE
  const dx = x - landing.x, dy = y - landing.y, d = Math.hypot(dx, dy)
  if (d < 1 || d > E.flinchReach.v) return NO_SHAKE
  const k = Math.sin(Math.PI * age / E.flinchLife.v) * E.flinch.v
  FLINCH.x = dx / d * k; FLINCH.y = dy / d * k * .5
  return FLINCH
}
const FLINCH = { x: 0, y: 0, amp: 0 }
export const landingActive = () => state.now - landing.at < E.flinchLife.v
/** 낙하 등장 동안 그림을 옮길 만큼 (판 px) — 내려앉기 전엔 화면 안 자리 그대로 · 뒤엔 settle 초에 걸쳐 0 으로 (판 자리로 걸어 들어간다) */
export function entryShift(e: Mob): { x: number; y: number } {
  const v = entries.get(e)
  if (!v) return NO_SHAKE
  if (v.at < 0) { SHIFT.x = v.tx - e.x; SHIFT.y = v.ty - e.y; return SHIFT }
  const u = unit((state.now - v.at) / E.settle.v)
  if (u >= 1) return NO_SHAKE
  const k = 1 - u * u * (3 - 2 * u)
  SHIFT.x = (v.tx - v.rx) * k; SHIFT.y = (v.ty - v.ry) * k
  return SHIFT
}
const SHIFT = { x: 0, y: 0, amp: 0 }
/** 큰 몸 뒤에 장수가 섰다 — 몸을 그린 쪽이 부르고 (옅게 하지 않는다) · 다 그린 뒤 판이 실루엣을 한 번 더 */
export function noteHeroBehind() { state.behind = true }
export function takeHeroBehind() { const b = state.behind; state.behind = false; return b }

/** 땅 차례 — 그을음 (몸보다 먼저) */
export function drawBossGround(ctx: CanvasRenderingContext2D) {
  const a0 = ctx.globalAlpha
  ctx.fillStyle = '#140c08'
  for (const s of soots) {
    if (!s.on) continue
    const age = state.now - s.born; if (age < 0) continue
    if (age >= H.scorch.v) { s.on = false; continue }
    const k = 1 - age / H.scorch.v
    ctx.globalAlpha = a0 * H.scorchAlpha.v * k * .55; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * .45, 0, 0, TAU); ctx.fill()
    ctx.globalAlpha = a0 * H.scorchAlpha.v * k; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * .55, s.r * .25, 0, 0, TAU); ctx.fill()
  }
  ctx.globalAlpha = a0
}
/** 몸 위 — 먼지(커지며 옅어짐) · 돌 파편(포물선) · 장수 피해 숫자 */
export function drawBossAir(ctx: CanvasRenderingContext2D) {
  const a0 = ctx.globalAlpha
  let wet = false
  ctx.fillStyle = H.dustColor
  for (const d of dusts) {
    if (!d.on) continue
    if (d.wet !== wet) { wet = d.wet; ctx.fillStyle = wet ? I.sprayColor : H.dustColor }
    const age = state.now - d.born; if (age < 0) { ctx.globalAlpha = a0 * H.dustAlpha.v; ctx.beginPath(); ctx.arc(d.x, d.y, d.r0, 0, TAU); ctx.fill(); continue }
    const u = age / d.life; if (u >= 1) { d.on = false; continue }
    const ease = 1 - (1 - u) * (1 - u), x = d.x + d.vx * d.life * ease, y = d.y + d.vy * d.life * ease - u * 10
    ctx.globalAlpha = a0 * H.dustAlpha.v * (1 - u); ctx.beginPath(); ctx.arc(x, y, d.r0 + (d.r1 - d.r0) * ease, 0, TAU); ctx.fill()
  }
  const z = H.rockSize.v
  for (const r of rocks) {
    if (!r.on) continue
    const age = Math.max(0, state.now - r.born), u = age / r.life; if (u >= 1) { r.on = false; continue }
    const x = r.x + r.vx * age, y = r.y + r.vy * age - 4 * r.lift * u * (1 - u)
    ctx.globalAlpha = a0 * (u < .8 ? 1 : (1 - u) / .2)
    ctx.translate(x, y); ctx.rotate(r.spin * age); ctx.fillStyle = H.rockColor; ctx.fillRect(-z / 2, -z / 3, z, z * .66); ctx.fillStyle = H.rockLight; ctx.fillRect(-z / 2, -z / 3, z, z * .22); ctx.rotate(-r.spin * age); ctx.translate(-x, -y)   // 윗면 밝은 줄 (갈색 땅 위에서 돌로 읽히게)
  }
  ctx.globalAlpha = a0
  drawHeroNumbers(ctx)
}
function drawHeroNumbers(ctx: CanvasRenderingContext2D) {
  for (const n of heroNums) {
    if (!n.on) continue
    const age = state.now - n.born, u = age / H.numberLife.v; if (age < 0) continue; if (u >= 1) { n.on = false; continue }
    const pop = age < .08 ? 1.35 - .35 * age / .08 : 1
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.font = `900 ${Math.round(C.numSize * H.number.v)}px 'Barlow Condensed', system-ui, sans-serif`
    ctx.globalAlpha *= u < .7 ? 1 : (1 - u) / .3
    ctx.translate(n.x, n.y - H.numberRise.v * (1 - (1 - u) * (1 - u))); ctx.scale(pop, pop)
    ctx.lineWidth = 5; ctx.strokeStyle = '#2a0604'; ctx.strokeText(n.text, 0, 0); ctx.fillStyle = H.numberColor; ctx.fillText(n.text, 0, 0)
    ctx.restore()
  }
}
/** 화면에 붙은 것 — 장수가 보스에게 맞으면 가장자리 붉은 띠 (구운 띠 네 장 · 0.3초) */
let edges: HTMLCanvasElement[] | null = null
function edgeArt(): HTMLCanvasElement[] | null {
  if (edges) return edges
  if (typeof document === 'undefined') return null
  edges = [0, 1, 2, 3].map(side => {
    const c = document.createElement('canvas'); c.width = side < 2 ? 32 : 1; c.height = side < 2 ? 1 : 32
    const g = c.getContext('2d')!, grad = side === 0 ? g.createLinearGradient(0, 0, 32, 0) : side === 1 ? g.createLinearGradient(32, 0, 0, 0) : side === 2 ? g.createLinearGradient(0, 0, 0, 32) : g.createLinearGradient(0, 32, 0, 0)
    grad.addColorStop(0, H.edgeColor); grad.addColorStop(1, 'rgba(200,22,14,0)'); g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height)
    return c
  })
  return edges
}
export function drawBossScreen(ctx: CanvasRenderingContext2D, W: number, Hh: number) {
  const age = state.now - state.heroAt
  if (age < 0 || age >= H.edge.v) return
  const art = edgeArt(); if (!art) return
  const a0 = ctx.globalAlpha, w = Math.min(W, Hh) * H.edgeWidth.v
  ctx.globalAlpha = a0 * H.edgeAlpha.v * (1 - age / H.edge.v)
  ctx.drawImage(art[0]!, 0, 0, w, Hh); ctx.drawImage(art[1]!, W - w, 0, w, Hh); ctx.drawImage(art[2]!, 0, 0, W, w); ctx.drawImage(art[3]!, 0, Hh - w, W, w)
  ctx.globalAlpha = a0
}
