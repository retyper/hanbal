import { drawSea } from './viewSea.ts'
import { drawSeasonQuilt } from './viewSeasonQuilt.ts'
import { drawSeasonGateRoad, drawSeasonRiver, groundSeason, seasonScenery } from './viewSeasonGround.ts'
import { drawUplandApproach, drawUplandScenery } from './viewUpland.ts'
import { groundOverlap } from './viewGroundPeriod.ts'
import { groundMaterial } from './viewGroundMaterial.ts'
import { drawTraps } from './viewTraps.ts'
import { drawEngines, drawStones } from './viewEngines.ts'
import { flagDims } from './viewBanner.ts'

import { drawDecals, drawGroundTile, drawVignette, groundTilePending } from './viewDecals.ts'
/**
 * 전장 그리기: VModel(viewRead.ts)만 읽는다. sim 상태를 모른다 (규칙 2).
 * 판 좌표 = 칸 × P.field.cellPx. u = 가로 · v = 세로. 우리 편(0)은 오른쪽을 보고 적(1)은 왼쪽을 보는 것이 처음 방향이고,
 * 움직이면 가는 쪽을 본다 (물러나는 대는 뒤돌아 걷는다).
 * 점 · 쓰러진 병사 · 목책 말뚝은 세로(y) 차례로 늘어세워 앞의 것이 뒤의 것을 덮는다. 화살은 맨 위에 낱낱이 그린다.
 * 그리는 쪽 기억(쓰러진 병사 · 방향)은 이 파일 안에만 있고 sim 으로 안 나간다.
 */
import { P } from '../tune/params.ts'
import { HERO_CM } from '../realm/data/hero-height.ts'
import { fieldView, inView, type Cam, type Viewport } from './viewCamera.ts'
import { ATTACK0, ATTACK_N, DOWN, HIT, RUN_N, STAND0, STAND_N, WALK0, WALK_N, heroKey, heroStrip, pieceImg, propImg, holdStripFor, runStripFor, sheetOf, stripFor, stripKey, type Art, type Strip } from './viewArt.ts'
import { dotPh, hash2 } from './viewDots.ts'
import { dotDied, dotsOf, offU, offV, peekDots, resetForm, rowCount, rowOfDot, stepDots } from './viewForm.ts'
import { FORM_HOLD, FORM_SCATTER, FORM_WALL, LOSS_ARROW, LOSS_IMPACT, ORD_DIRECT, ORD_VOLLEY, moraleOf } from './viewFxRead.ts'
import { drawRain, resetRain } from './viewRain.ts'
import { drawDash, queueDash, resetDash } from './viewDash.ts'
import { FLAG_FALLEN, arrowHitProgress, arrowRecoil, bashDirOf, bashPoseOf, knockOf, knockSide, bracedAt, drawOmens, drawRegroupZone, drawShouts, drawStands, isShouting, liftOf, noteShouts, raisedAt, riseTilt, standingAt, drawPops, noteOmens, flagTilt, ingestHits, kickOf, resetHit, scatterOf, sc, shake, shakeAt, viewClock } from './viewHit.ts'
import { compactCombatMarks } from './viewCombatMarks.ts'
import { computePairs, coolPress, notePush, dotMelee, drawParticles, flinchOf, isFront, maxFwdOf, minFwdOf, mo, noteLoss, partnerOf, resetMelee, spawn, swingChance, swings } from './viewMelee.ts'
import { drawRaidPasses, drawRestingGuards, drawSiteGround, drawSiteName } from './viewObjective.ts'
import { drawTerrain, drawRelief } from './viewTerrain.ts'
import { SHORE_WIDTH } from './shore.ts'
import { bowDistance, elevationAt, kindReach } from './bowRange.ts'
import { drawRiverFort, drawSeasonFort } from './viewRiverFort.ts'
import { drawFortDamage, noteFortDamage, resetFortDamage, wallStrikeDirection } from './viewFortDamage.ts'
import { casualtyFrame, hitFrame, knockFrame, RUN_START, HOLD_START } from './viewUnitMotion.ts'
import { usable, battleBanner, fieldUnitPending, fieldUnitStrip, unitArtKey, riverFortImage, riverFortPending, riverFortTroop } from './viewArt.ts'
import { drawFlood, drawSeasonTint, drawWeather } from './viewSeason.ts'
import { sideColors as SIDE_COLOR } from './viewLivery.ts'
import { fieldFacing, type VLoss, type VModel, type VSquad } from './viewRead.ts'

const GROUND_TILE_CELLS = 12
const GROUND_FALLBACK = '#5b7a3c'
const BACKDROP = '#10140d'
/** 방향 번호(0~15) → 보는 쪽(+u 1 · -u -1 · 위아래 0) */
const FACE_U: readonly number[] = [1, 1, 1, 1, 0, -1, -1, -1, -1, -1, -1, -1, 0, 1, 1, 1]
const GROUND_VEIL = '#8c7650'
const ARROW_COLOR = '#f4ead0', DIRECT_ARROW_COLOR = '#fff5cb'
const TRIM_COLOR = '#ffd27a'
const SEL_RING_COLOR = '#c8ecff'
const FULL_TURN = 6.2832
const STAKE_VARIANTS = 17

type Kind = 0 | 1 | 2 // 0 병사 · 1 쓰러진 병사 · 2 소품(목책 말뚝·문)
interface Item { y: number; x: number; kind: Kind; strip: Strip | null; frame: number; flip: boolean; side: 0 | 1; h: number; img: HTMLImageElement | null; alpha: number; hero: boolean; rot: number; lift: number; grit: number; ready: boolean; sel: boolean; flash: boolean; openGate?: 'roof'|'palisade'|undefined }
const pool: Item[] = []
const order: Item[] = []
let used = 0

/** 프레임마다 새로 만들지 않는 작업 배열 */
const arrowBuf: number[] = [], flagBuf: number[] = [], trimBuf: number[] = [], standBuf: number[] = [], mine: VModel['squads'] = []
const byY = (a: Item, b: Item): number => a.y - b.y
function nextItem(): Item {
  if (used === pool.length) pool.push({ y: 0, x: 0, kind: 0, strip: null, frame: 0, flip: false, side: 0, h: 0, img: null, alpha: 1, hero: false, rot: 0, lift: 0, grit: 0, ready: false, sel: false, flash: false })
  const d = pool[used++]!
  d.openGate=undefined
  d.img = null; d.strip = null; d.alpha = 1; d.hero = false; d.rot = 0; d.lift = 0; d.grit = 0; d.ready = false; d.sel = false; d.flash = false
  return d
}

/** 시험판: 고른 것 (우리 대 번호 · 장수 · 무리 깃 앞줄/활/위 날개) — 그 병사마다 발밑에 밝은 테 · 깃은 커지고 빛난다 (그리는 쪽 기억만 · 판은 안 건드린다) */
const selShow = { ids: new Set<number>(), hero: false, flags: [false, false, false, false] }
export function setFieldSel(ids: readonly number[], hero: boolean, flags: readonly boolean[]): void {
  selShow.ids.clear(); for (const id of ids) selShow.ids.add(id)
  selShow.hero = hero
  for (let g = 0; g < 4; g++) selShow.flags[g] = flags[g] === true
}
/** 고른 무리 깃의 자리 (at 의 첫 칸 번호) */
const glowBuf: number[] = []
/** 언덕 위에 선 대의 산 표 자리 (판 px · x, y 쌍) */
const highBuf: number[] = []
/** 높은 터 칸 (types.ts G_HIGH 와 같은 값 · 그리는 쪽은 판 정의를 들이지 않는다) */
const HIGH_CELL = 4
/** 언덕 위 대: 크림빛 봉우리 둘 (어두운 테) — 화면 크기 highMarkPx */
function drawHighMarks(ctx: CanvasRenderingContext2D, at: readonly number[], zoom: number): void {
  if (at.length === 0) return
  const s = P.field.highMarkPx / zoom
  ctx.beginPath()
  for (let i = 0; i < at.length; i += 2) {
    const x = at[i]!, y = at[i + 1]!
    ctx.moveTo(x - s, y); ctx.lineTo(x - s * 0.25, y - s * 1.1); ctx.lineTo(x + s * 0.15, y - s * 0.45); ctx.lineTo(x + s * 0.45, y - s * 0.8); ctx.lineTo(x + s, y); ctx.closePath()
  }
  ctx.fillStyle = '#fff0c4'; ctx.globalAlpha = 0.95; ctx.fill()
  ctx.strokeStyle = '#3a2a12'; ctx.lineWidth = Math.max(1, 1.4 / zoom); ctx.stroke()
  ctx.globalAlpha = 1
}

/** born 이 앞날이면 아직 서 있다가 그때 맞음 칸 → 쓰러짐 칸으로 간다 (치는 쪽이 맞히는 순간에 맞춘다) · ph 는 서 있는 동안의 걸음 몫 */
/** air > 0 이면 들이받혀 날아가는 중 — (fx, fy) 만큼 밀려나며 up 높이로 뜬다 · 떨어지면 air 를 0 으로 */
interface Corpse { x: number; y: number; side: 0 | 1; flip: boolean; strip: Strip | null; extra: Strip | null; h: number; born: number; ph: number; stained: boolean; air: number; fx: number; fy: number; up: number; spin: number }
/** 대마다 점 자리(칸) 수와 쓰러진 자리 — 줄어들 점은 아무 데서나가 아니라 적과 맞닿은 쪽에서 고른다 */
interface Slots { N: number; dead: Set<number> }
/** 활이 쏜 한 대 — 맞는 점이 쓰러지는 순간(t0 + 나는 시간)에 닿는다 */
interface Shot { x0: number; y0: number; x1: number; y1: number; t0: number; side: 0 | 1; direct?: 1; look: number }
/** 날아가는 것의 생김 — 0 화살 · 1 돌(돌팔매병) · 2 불화살 (arrows 의 일곱째 칸 = 직사 + 2 × 생김) */
const lookOf = (kind: string): number => kind === 'slinger' ? 1 : kind === 'firebow' ? 2 : 0
/** 그리는 쪽 기억 — 점 수가 줄면 쓰러진 병사를 남기고 대의 마지막 방향을 기억한다 */
const fx = { rain: [] as number[], rainRing: [] as number[], pushed: new Map<number, number>(), counts: new Map<number, number>(), menMax: new Map<number, number>(), face: new Map<number, 1 | -1>(), corpses: [] as Corpse[], fling: new Map<number, { men: number; src: number }>(), figs: new Map<number, number>(), tick: -1, slots: new Map<number, Slots>(), lastHit: new Map<number, { src: number; how: number }>(), shots: [] as Shot[], directCycle: new Map<number, number>(), nowMs: 0, attackers: 0, routeAt: [-1, -1, -1, -1, -1, -1] as number[], dustAt: new Map<number, number>(), sparkAt: new Map<number, number>() }
const form0Hold = (q: VSquad): boolean => q.grp === 'front' && q.form === FORM_HOLD && q.flee !== 1
/**
 * 대 하나가 그리는 병사 수 — 사람 수에 맞춘다 (병사 그림 하나 = menPerDotRef 명 · 형 12-21 「유닛마다 하나의 오브젝트」「병졸폭이 너무 좁다」).
 * 옛 값은 대마다 15·12·8 칸 고정이라 100명 대도 400명 대도 같은 두 줄 기둥이었다. 편의 합이 dotsPerSide 를 넘으면 그림 하나가 맡는 사람 수를 늘린다.
 * 대를 처음 볼 때 한 번 정해 둔다 (원군이 와도 이미 선 대의 그림 수가 바뀌지 않게).
 */
function figuresOf(m: VModel, q: VSquad, lowShare: number): number {
  const got = fx.figs.get(q.id)
  if (got !== undefined) return got
  const F = P.field
  let sideMen = 0
  for (const o of m.squads) if (o.side === q.side) sideMen += Math.max(o.men, o.menMax)
  const per = Math.max(F.menPerDotRef, sideMen / F.dotsPerSide) * (q.grp === 'horse' ? F.horseFigureMul : 1)
  const cap = Math.max(1, q.menMax)
  const n = Math.max(1, Math.min(cap, Math.round(Math.min(F.dotsPerSquadMax, Math.max(F.dotsPerSquadMin, Math.round(cap / per))) * lowShare / 1000)))
  fx.figs.set(q.id, n)
  return n
}
/** 들이받은 자리의 흙먼지: 맞은 대의 친 쪽 가장자리를 따라 터져 친 쪽 반대로 퍼진다 */
function impactDust(by: VSquad, hit: VSquad, nowMs: number): void {
  const F = P.field, cp = F.cellPx, horse = by.grp === 'horse'
  const bx = unitsToPx(by.u), by0 = unitsToPx(by.v), hx = unitsToPx(hit.u), hy = unitsToPx(hit.v)
  const dx = hx - bx, dy = hy - by0, len = Math.hypot(dx, dy) || 1, nx = dx / len, ny = dy / len
  const half = Math.max(cp, unitsToPx(Math.max(hit.bw, hit.bd)) / 2), n = horse ? F.impactDustHorse : F.impactDustFront
  const cx = hx - nx * unitsToPx(hit.bd) / 2, cy = hy - ny * unitsToPx(hit.bd) / 2
  for (let j = 0; j < n; j++) {
    const hh = hash2(by.id * 97 + j, hit.id * 13 + Math.floor(nowMs)), along = ((hh % 200) / 100 - 1) * half, sp = 30 + (hh >>> 8) % 70
    spawn(0, cx - ny * along, cy + nx * along, nx * sp + ((hh >>> 16) % 40 - 20), ny * sp * 0.6 - 10 - (hh >>> 20) % 26, nowMs + (hh >>> 4) % 120, F.impactDustLife, cp * (horse ? 0.42 : 0.28) * (0.7 + (hh >>> 12) % 60 / 100))
  }
}
/** 시험용 읽기: 지금 날아가는 중인 병사 수와 그 가운데 자리(판 좌표) */
export function airborne(): { n: number; u: number; v: number } {
  let n = 0, x = 0, y = 0
  for (const c of fx.corpses) if (c.air > 0 && fx.nowMs >= c.born) { n++; x += c.x; y += c.y }
  const k = P.field.unit / P.field.cellPx
  return n === 0 ? { n, u: 0, v: 0 } : { n, u: Math.round(x / n * k), v: Math.round(y / n * k) }
}
/** 시험용 읽기: 지금 쓰러진 점 수 · 쓰러지기를 기다리는(앞날 born) 점 수 · 이번 장에서 치는 모습으로 그린 점 수 */
export function fxStats(): { dead: number; pending: number; attackers: number; alive: number } {
  let dead = 0, alive = 0
  for (const sl of fx.slots.values()) { dead += sl.dead.size; alive += sl.N - sl.dead.size }
  return { dead, alive, pending: fx.corpses.filter(c => c.born > fx.nowMs).length, attackers: fx.attackers }
}
/** 새 판이 시작되면 부른다 */
export function resetFx(): void { fx.pushed.clear(); fx.counts.clear(); fx.menMax.clear(); fx.face.clear(); fx.corpses.length = 0; fx.fling.clear(); fx.figs.clear(); fx.tick = -1; fx.slots.clear(); fx.lastHit.clear(); fx.shots.length = 0; fx.directCycle.clear(); fx.routeAt.fill(-1); fx.dustAt.clear(); fx.sparkAt.clear(); flagSpot.clear(); flagLast = -1; resetForm(); resetMelee(); resetHit(); resetDash(); resetRain(); resetFortDamage() }

const mix = (a: number, b: number, t: number): number => a + (b - a) * t
/** sim 단위 → 판 px */
export const unitsToPx = (u: number): number => u / P.field.unit * P.field.cellPx
/** 판 좌표로 바꾼 맵 크기 */
/** 장수 키(cm · hero-height.ts) ÷ 기준 키 — 그림 몸 키(정수리~발 · 관·깃털 뺀 manifest bodyPx)가 이 비에 비례한다 (본편 레이드 heroFit 과 같은 법) */
function cmRatio(key: string | null): number {
  const cm = HERO_CM[(key ?? '').replace(/^gen-/, '')] ?? P.field.heroCmDefault
  return Math.min(P.field.heroCmFit[1], Math.max(P.field.heroCmFit[0], cm / P.field.heroCmRef))
}
export const worldSize = (m: VModel): { w: number; h: number } => ({ w: m.mapU * P.field.cellPx, h: m.mapW * P.field.cellPx })

/** 카메라가 담을 점들(판 px): 적 대와 engageCells 안에 붙은 대 · 없으면 우리 편 살아 있는 대 */
export function focusPoints(m: VModel): { xs: number[]; ys: number[]; engaged: boolean } {
  const r = P.field.engageCells * P.field.unit, r2 = r * r
  const xs: number[] = [], ys: number[] = []
  for (const q of m.squads) {
    if (q.men <= 0) continue
    let near = false
    for (const e of m.squads) {
      if (e.side === q.side || e.men <= 0) continue
      const du = q.u - e.u, dv = q.v - e.v
      if (du * du + dv * dv <= r2) { near = true; break }
    }
    if (near) { xs.push(unitsToPx(q.u)); ys.push(unitsToPx(q.v)) }
  }
  if (xs.length > 0) return { xs, ys, engaged: true }
  for (const q of m.squads) if (q.side === 0 && q.men > 0) { xs.push(unitsToPx(q.u)); ys.push(unitsToPx(q.v)) }
  return { xs, ys, engaged: false }
}

/** 장수가 쏜 것 — 병사 화살보다 굵고 길게 그려 누가 쐈는지 보인다. 화살은 대결과 같은 그림 · 돌은 돌멩이 · 방울은 퍼지는 물결 */
interface HeroShot { kit: 'bow' | 'sling' | 'magic'; side: 0 | 1; x0: number; y0: number; x1: number; y1: number; t: number }
const heroShots: HeroShot[] = []
/** [생김, 테, 속] — 돌은 잿빛 · 불은 주황 테에 노란 속 */
const SHOT_DOTS = [[1, '#1c140c', '#b9b0a0'], [2, '#e8601c', '#ffd86a']] as const
/** 공격 여섯 칸 가운데 놓는 칸 */
const HERO_LOOSE = 3
function drawHeroShots(ctx: CanvasRenderingContext2D, zoom: number, art: Art): void {
  const F = P.field, arc = F.heroShotArcCells * F.cellPx, wide = Math.max(F.heroShotWidthPx, F.heroShotWidthPx / zoom)
  for (const s of heroShots) {
    const at = (t: number): readonly [number, number] => [mix(s.x0, s.x1, t), mix(s.y0, s.y1, t) - 4 * t * (1 - t) * arc]
    const [x, y] = at(s.t), [bx, by] = at(Math.max(0, s.t - .04)), a = s.t < .04 ? Math.atan2(s.y1 - s.y0, s.x1 - s.x0) : Math.atan2(y - by, x - bx)
    ctx.save()
    ctx.translate(x, y); ctx.rotate(a)
    ctx.lineCap = 'round'; ctx.lineWidth = wide
    if (s.kit === 'bow') {
      const len = F.heroShotLenCells * F.cellPx * 1.15, pic = art.heroArrow
      if (pic !== undefined && usable(pic)) { ctx.imageSmoothingEnabled = false; ctx.drawImage(pic, -len * .87, -len / 2, len, len) }
    } else if (s.kit === 'sling') {
      ctx.fillStyle = '#1c140c'; ctx.beginPath(); ctx.arc(0, 0, wide * 2, 0, FULL_TURN); ctx.fill()
      ctx.fillStyle = '#b9b0a0'; ctx.beginPath(); ctx.arc(0, 0, wide * 1.4, 0, FULL_TURN); ctx.fill()
    } else {
      const r = F.heroShotLenCells * F.cellPx * mix(.4, .9, s.t)
      ctx.globalAlpha = 1 - s.t * .4
      for (const [k, color] of [[1, '#7fd8e8'], [.6, '#f2fdff']] as const) { ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(-r * k, 0, r * k, -.9, .9); ctx.stroke() }
    }
    ctx.restore()
  }
}

function pose(nowMs: number, phase: number, moving: boolean, attacking: boolean): number {
  const F = P.field
  if (attacking) return ATTACK0 + Math.floor(nowMs / F.animAttackMs + phase * ATTACK_N) % ATTACK_N
  if (moving) return WALK0 + Math.floor(nowMs / F.animWalkMs + phase * WALK_N) % WALK_N
  return STAND0 + Math.floor(nowMs / F.animStandMs + phase * STAND_N) % STAND_N
}

/** 점 하나가 쓰러지는 순간을 정한다: 칼·부딪힘은 친 쪽 앞줄 병사의 맞히는 칸에 · 화살은 날아가 닿는 때에 · 그 밖은 곧바로. 지연(ms)을 돌려준다 */
function strikeDelay(foe: VSquad, vx: number, vy: number, how: number, nowMs: number): number {
  const F = P.field, cp = F.cellPx
  const sl = fx.slots.get(foe.id)
  const fx0 = unitsToPx(foe.u), fy0 = unitsToPx(foe.v)
  const dir = fx0 <= vx ? 1 : -1
  let bk = -1, bd = Infinity
  const n = sl === undefined ? 0 : sl.N
  for (let k = 0; k < n; k++) {
    if (sl!.dead.has(k)) continue
    if (how !== 1 && offU(foe.id, k) * dir < 0) continue
    const dx = fx0 + offU(foe.id, k) * cp - vx, dy = fy0 + offV(foe.id, k) * cp - vy, d = dx * dx + dy * dy
    if (d < bd) { bd = d; bk = k }
  }
  if (bk < 0) return 0
  if (how === 1) {
    const direct = foe.direct
    fx.shots.push({
      x0: direct ? fx0 : fx0 + offU(foe.id, bk) * cp,
      y0: (direct ? fy0 : fy0 + offV(foe.id, bk) * cp) - F.soldierCells * cp * 0.5,
      x1: vx, y1: vy - F.soldierCells * cp * 0.4, t0: nowMs, side: foe.side, look: lookOf(foe.kind), ...(direct ? { direct } : {}),
    })
    return direct ? F.arrowDirectMs : F.arrowFlightMs
  }
  if (how !== 0 && how !== 4) return 0
  // 치는 점이 칼을 내는 휘두름 칸의 맞히는 칸에 맞춘다 (칼을 안 내는 칸은 건너뛴다)
  const x0 = nowMs / F.animAttackMs + dotPh(foe.id, bk) * ATTACK_N, chance = swingChance(foe.id)
  let cyc = Math.floor(x0 / ATTACK_N)
  if (cyc * ATTACK_N + F.attackHitFrame + 1 <= x0) cyc++
  for (let i = 0; i < 6 && !swings(foe.id, bk, cyc, chance); i++) cyc++
  return Math.max(0, (cyc * ATTACK_N + F.attackHitFrame - x0) * F.animAttackMs)
}

/** 점 수를 판의 사람 수에 맞춘다: 늘면 쓰러진 자리부터 살리고 · 줄면 적과 맞닿은 쪽 점이 쓰러진다 (쓰러짐은 strikeDelay 만큼 뒤) */
function settleDots(q: VSquad, n: number, N0: number, cur: VModel, nowMs: number, qu: number, qv: number, strip: Strip | null, extra: Strip | null, flip: boolean, baseH: number, worldH: number): Slots {
  let sl = fx.slots.get(q.id)
  if (sl === undefined) { sl = { N: N0, dead: new Set() }; fx.slots.set(q.id, sl) }
  let alive = sl.N - sl.dead.size
  while (alive < n && sl.dead.size > 0) { sl.dead.delete(sl.dead.values().next().value as number); alive++ }
  if (alive <= n) return sl
  const hit = fx.lastHit.get(q.id)
  const src = hit !== undefined && hit.src >= 0 ? cur.squads[hit.src] : undefined
  const foe = src !== undefined && src.men > 0 ? src : q.aim >= 0 ? cur.squads[q.aim] : undefined
  const dirU = foe === undefined ? (flip ? -1 : 1) : foe.u >= q.u ? 1 : -1
  const cp = P.field.cellPx
  for (; alive > n; alive--) {
    let bk = -1, bv = -Infinity
    for (let k = 0; k < sl.N; k++) { if (sl.dead.has(k)) continue; const v = offU(q.id, k) * dirU; if (v > bv) { bv = v; bk = k } }
    if (bk < 0) break
    sl.dead.add(bk)
    const x = unitsToPx(qu) + offU(q.id, bk) * cp, y = Math.min(worldH, Math.max(0, unitsToPx(qv) + offV(q.id, bk) * cp))
    const pd = peekDots(q.id)
    if (pd !== undefined) dotDied(pd, bk, nowMs)
    // 들이받힌 병사는 친 쪽 반대로 튕겨 날아가 떨어진다 (기병이면 멀리 · 형 12-21 「앞줄이 퍽하고 죽어나가는」)
    // (마지막 맞음만 보면 같은 틱의 칼 손실이 덮어써 한 번도 안 날아갔다 — 들이받혀 잃은 사람 수를 따로 세어 그만큼만 날린다)
    const owed = fx.fling.get(q.id), ram = owed !== undefined && owed.men > 0 ? cur.squads[owed.src] : undefined
    const flung = ram !== undefined
    if (flung) owed!.men -= Math.max(1, q.menMax / sl.N)
    const delay = flung ? (hash2(q.id * 7 + bk, 5) % 90) : hit !== undefined && foe !== undefined && foe.men > 0 ? strikeDelay(foe, x, y, hit.how, nowMs) : 0
    const c: Corpse = { x, y, side: q.side, flip, strip, extra, h: baseH, born: nowMs + delay, ph: dotPh(q.id, bk), stained: false, air: 0, fx: 0, fy: 0, up: 0, spin: 0 }
    if (flung) {
      const F = P.field, hh = hash2(q.id * 31 + bk, sl.dead.size), horse = ram!.grp === 'horse'
      const dx = x - unitsToPx(ram!.u), dy = y - unitsToPx(ram!.v), len = Math.hypot(dx, dy) || 1
      const far = cp * (horse ? F.flingHorseCells : F.flingFrontCells) * (0.55 + (hh % 100) / 100)
      c.fx = dx / len * far + ((hh >>> 8) % 100 / 100 - 0.5) * cp * 0.8
      c.fy = dy / len * far * 0.6 + ((hh >>> 16) % 100 / 100 - 0.5) * cp * 1.2
      c.air = F.flingMs * (0.75 + (hh >>> 4) % 50 / 100)
      c.up = cp * F.flingUpCells * (horse ? 1 : 0.45) * (0.6 + (hh >>> 12) % 80 / 100)
      c.spin = (c.fx >= 0 ? 1 : -1) * (1.2 + (hh >>> 20) % 100 / 60)
    }
    fx.corpses.push(c)
  }
  return sl
}

function drawGround(ctx: CanvasRenderingContext2D, art: Art, view: ReturnType<typeof fieldView>, model: VModel): boolean {
  if (model.shore) {
    const coast = riverFortImage(art,'shore')
    if (coast) {
      const w = model.mapU * P.field.cellPx, h = model.mapW * P.field.cellPx
      ctx.save()
      ctx.beginPath()
      ctx.rect(0,0,w,h)
      ctx.clip()
      if (model.shore.side === 0) { ctx.translate(w,0); ctx.scale(-1,1) }
      ctx.drawImage(coast,0,0,w*SHORE_WIDTH,h)
      ctx.restore()
      return true
    }
    if (riverFortPending(art,'shore')) return false
  }
  const g = art.ground
  // 바닥 그림을 받기 전에는 어두운 바탕 (옛 초록 단색이 준비 화면에서 다른 땅처럼 번져 보였다 · 12-01)
  ctx.fillStyle = g.complete && g.naturalWidth > 0 ? GROUND_FALLBACK : BACKDROP
  ctx.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top)
  if (!(g.complete && g.naturalWidth > 0)) return false
  // Keep the authored landscape at the same world scale in plains, ford approaches and relief battles.
  const meadowKey = groundSeason(model.season) ?? (model.hills.length ? 'upland-grass' : 'meadow')
  const meadow = riverFortImage(art, meadowKey)
  // 기준 들판: 준비 화면과 접전 화면이 같은 땅 타일 한 장 (받기 전에는 아래 들판 그림 → 그것도 받는 중이면 어두운 바탕)
  const tiled = !groundSeason(model.season) && !model.hills.length && P.field.groundTileOn === 1
  if (tiled && drawGroundTile(ctx, art.base, view)) return true
  // 받는 중인 바닥 그림 대신 숲 바닥(초록)이 잠깐 깔려 준비 화면이 다른 땅처럼 보였다 (12-01 아트 판정) — 받는 동안은 어두운 바탕
  if ((tiled && groundTilePending()) || (!meadow && riverFortPending(art, meadowKey))) { ctx.fillStyle = BACKDROP; ctx.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top); return false }
  if (meadow) {
    if (groundSeason(model.season)) { drawSeasonQuilt(ctx, meadow, view); return true }
    const surface = groundMaterial(meadow)
    const width = Math.min(model.mapU * P.field.cellPx, meadow.naturalWidth)
    const height = width * meadow.naturalHeight / meadow.naturalWidth
    const left = (model.mapU * P.field.cellPx - width) / 2
    const top = (model.mapW * P.field.cellPx - height) / 2
    const sw=surface.width-groundOverlap, sh=surface.height-groundOverlap
    const periodX=width*sw/surface.width, periodY=height*sh/surface.height
    for (let y=Math.floor((view.top-top)/periodY); y<Math.ceil((view.bottom-top)/periodY); y++) {
      for (let x=Math.floor((view.left-left)/periodX); x<Math.ceil((view.right-left)/periodX); x++) {
        ctx.drawImage(surface,0,0,sw,sh,left+x*periodX,top+y*periodY,periodX,periodY)
      }
    }
    return true
  }
  const th = GROUND_TILE_CELLS * P.field.cellPx, tw = th * g.naturalWidth / g.naturalHeight
  const x0 = Math.floor(view.left / tw), x1 = Math.ceil(view.right / tw)
  const y0 = Math.floor(view.top / th), y1 = Math.ceil(view.bottom / th)
  for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) ctx.drawImage(g, tx * tw, ty * th, tw + 1, th + 1)
  return true
}

/** 목책 말뚝·문을 소품으로 모은다 (있는 그림 · 안 왔으면 건너뛴다) */
function addProps(m: VModel, art: Art, view: ReturnType<typeof fieldView>, painted: boolean): void {
  const F = P.field, cp = F.cellPx
  for (const p of m.pieces) {
    if(p.kind==='moat')continue
    if ((painted || m.seasonalFort) && !p.weak) {
      if (p.hp <= 0) continue
      const x = (p.u0 + p.u1) * cp / 2, y = p.v1 * cp
      const h = (p.v1 - p.v0 + 0.7) * cp
      if (!inView(view, x, y, h)) continue
      const image = riverFortImage(art, p.kind === 'gate' ? 'gate' : 'wall')
      if (image) {
        const d = nextItem()
        d.kind = 2; d.x = x; d.y = y; d.img = image; d.h = h
        if(p.open)d.openGate='roof'
        continue
      }
    }
    if (p.kind === 'stake') {
      if (p.hp <= 0) continue
      // 얕은 목책(샛길)은 허술하게 얽은 말뚝 덩이(fx/field/broken) — 깨기 쉬운 곳이 눈에 보이게 (형 12-15)
      const gap = p.weak ? 1.2 : F.stakeGapCells, tall = p.weak ? 1.5 * cp : F.stakeHeightCells * cp
      const x = (p.u0 + p.u1) / 2 * cp, n = Math.max(1, Math.ceil((p.v1 - p.v0) / gap))
      for (let i = 0; i < n; i++) {
        const y = (p.v0 + (i + 0.5) * (p.v1 - p.v0) / n) * cp
        if (!inView(view, x, y, tall)) continue
        const img = pieceImg(art, p.weak ? 'broken' : `stake-${String(1 + hash2(p.id, i) % STAKE_VARIANTS).padStart(2, '0')}`)
        if (img === null) continue
        const d = nextItem()
        d.kind = 2; d.x = x; d.y = y; d.img = img; d.h = tall
      }
    } else {
      const x = (p.u0 + p.u1) / 2 * cp, y = (p.v0 + p.v1) / 2 * cp
      if (!inView(view, x, y, F.stakeHeightCells * cp * 2)) continue
      const img = pieceImg(art, p.hp > 0 ? 'gate-oblique' : 'gate-oblique-broken')
      if (img === null) continue
      const d = nextItem()
      d.kind = 2; d.x = x; d.y = y; d.img = img; d.h = Math.max((p.v1 - p.v0) * cp * 1.1, F.stakeHeightCells * cp)
      if(p.open)d.openGate='palisade'
    }
  }
}

/** 부대 깃발은 소속 나라의 인게임 원화를 쓴다. 선택 강조와 번호 위치는 그대로 유지한다. */
function drawBanners(ctx: CanvasRenderingContext2D, art: Art, at: readonly number[], zoom: number, flagH: number,
  trim: readonly number[], glow: readonly number[]): void {
  const F = P.field
  ownTips.clear()
  const flags = [battleBanner(art, 0), battleBanner(art, 1)]
  for (let i = 0; i < at.length; i += 5) {
    const x = at[i]!, y = at[i + 1]!, side = at[i + 2]!, kind = at[i + 3]!, tilt = at[i + 4]!
    const img = flags[side]
    const selected = glow.includes(i), fallen = Math.abs(tilt) >= FLAG_FALLEN - 0.5
    const big = kind === 1 || kind === 2
    const d = flagDims(zoom, kind >= 3 ? flagH * F.flagGroupPermille / 1000 * 0.9 : flagH * 1.3, big, selected ? F.mvpSelFlagPermille / 1000 : 1)
    const width = Math.max(d.w * 1.28, d.pole * 0.72)
    const height = d.pole
    if (img) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(fallen ? (tilt < 0 ? -1.35 : 1.35) : tilt * 0.25)
      ctx.globalAlpha = fallen ? 0.55 : kind === 2 ? 0.37 : 1
      if (selected || trim.includes(i)) {
        ctx.shadowBlur = selected ? F.mvpSelGlowPx : 3
        ctx.shadowColor = selected ? SEL_RING_COLOR : TRIM_COLOR
      }
      ctx.drawImage(img, -width / 2, -height, width, height)
      ctx.restore()
    }
    if (side === 0 && !fallen && kind !== 2) {
      const key = kind === 1 ? 3 : kind === 6 ? 4 : kind >= 3 ? kind - 3 : -1
      if (key >= 0) {
        const tip = tipPool[key] ?? { x: 0, y: 0, h: 0 }
        tip.x = x + width / 2; tip.y = y - height; tip.h = height
        tipPool[key] = tip
        ownTips.set(key, tip)
      }
    }
  }
}
/** 우리 깃의 천 끝 자리 (판 px · 시험판 키 차례 번호 → 자리) — 지난 그리기의 것 */
const ownTips = new Map<number, { x: number; y: number; h: number }>()
const tipPool: { x: number; y: number; h: number }[] = []
/** 맵 위 표시(field-main)가 부대 번호를 깃 곁에 붙일 자리 — 그 무리 깃이 없으면 undefined */
export function ownFlagTip(key: number): { x: number; y: number; h: number } | undefined { return ownTips.get(key) }

/** 기병이 도는 길: 낱낱 점선 (길이 새로 정해진 뒤 routeMs 동안 · 끝에서 옅어져 걷힌다) */
function drawRoutes(ctx: CanvasRenderingContext2D, m: VModel, nowMs: number, zoom: number): void {
  const F = P.field, step = F.routeDashCells * F.cellPx, r = Math.max(1.6, 2.2 / zoom)
  for (let i = 0; i < m.route.length && i < 6; i++) {
    const rt = m.route[i]!
    if (rt.length < 2) { fx.routeAt[i] = -1; continue }
    if (fx.routeAt[i]! < 0) fx.routeAt[i] = nowMs
    const age = nowMs - fx.routeAt[i]!
    if (age > F.routeMs) continue
    ctx.globalAlpha = Math.min(0.85, (F.routeMs - age) / (F.routeMs * 0.25) * 0.85)
    ctx.fillStyle = SIDE_COLOR[i < 3 ? 0 : 1]!
    ctx.beginPath()
    let carry = 0
    for (let j = 1; j < rt.length; j++) {
      const ax = unitsToPx(rt[j - 1]!.u), ay = unitsToPx(rt[j - 1]!.v), bx = unitsToPx(rt[j]!.u), by = unitsToPx(rt[j]!.v)
      const len = Math.hypot(bx - ax, by - ay)
      for (let d = carry; d < len; d += step) { const x = ax + (bx - ax) * d / len, y = ay + (by - ay) * d / len; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, FULL_TURN) }
      carry = ((carry - len) % step + step) % step
    }
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

/** 깃을 붙일 대를 고르는 임시 목록 (프레임마다 새로 만들지 않는다) */
const spotBuf: VSquad[] = []
/** 무리 깃이 선 자리의 그리는 쪽 기억 (자리·옮겨 가는 부드러움) — 키 편×3+무리 */
const flagSpot = new Map<number, { x: number; y: number }>()
let flagLast = -1
let drawNow = 0
/** 편마다 이번 장의 장수 자리 (판 px · 사이 틱을 메운 것) — 버팀 표시가 장수를 따라간다 */
const heroX = [0, 0], heroY = [0, 0]
/**
 * 무리 깃 자리 (sim 단위): 깃은 무리의 가운데가 아니라 그 무리의 대 하나의 뒤 가장자리 바로 뒤에 붙는다 —
 * 앞줄 = 위에서 둘째 대 · 활 = 위에서 둘째 대 · 기병 = 위쪽 날개의 앞 대 (그 대가 없어지면 살아 있는 다음 대로).
 * 대의 몸(bd)이 오기 전에는 2칸으로 본다. 살아 있는 대가 없으면 false.
 */
export function bannerSpot(m: VModel, side: 0 | 1, grp: string, out: { u: number; v: number; id: number }, wing = -1): boolean {
  const F = P.field
  spotBuf.length = 0
  for (const q of m.squads) if (q.side === side && q.grp === grp && q.men > 0 && (wing < 0 || q.wing === wing)) spotBuf.push(q)
  if (spotBuf.length === 0) return false
  spotBuf.sort((x, y) => x.v - y.v)
  const enemyDir = side === 0 ? m.face : -m.face
  let q: VSquad
  if (grp === 'horse') {
    // 위쪽 날개 (위 절반) 가운데 적에 가까운 앞 대
    const half = wing >= 0 ? spotBuf.length : Math.max(1, Math.ceil(spotBuf.length / 2))
    q = spotBuf[0]!
    for (let i = 1; i < half; i++) if (spotBuf[i]!.u * enemyDir > q.u * enemyDir) q = spotBuf[i]!
  } else q = spotBuf[Math.min(1, spotBuf.length - 1)]!
  const depth = q.bd > 0 ? q.bd : 2 * F.unit
  out.u = q.u - enemyDir * (depth / 2 + F.flagBackCells * F.unit); out.v = q.v; out.id = q.id
  return true
}

/**
 * 무리 깃: 편마다 무리(앞줄·활·기병)마다 하나 — bannerSpot 의 자리에 서고 대가 바뀌면 0.3초에 걸쳐 미끄러진다.
 * 깃 꺾임·기운 채·떨어짐은 이 깃에 건다 (사기는 무리의 사람 수로 가중 평균 · 꺾임은 무리 안 대 가운데 가장 큰 것)
 */
const spot = { u: 0, v: 0, id: 0 }
/** trim = 금빛 테를 두를 깃의 자리 (at 의 첫 칸 번호) — 버티는 무리 · 대가 방금 다시 선 무리 */
function addGroupFlags(m: VModel, at: number[], nowMs: number, trim: number[]): void {
  const GRPS = ['front', 'bows', 'horse', 'horse']
  const dt = flagLast < 0 || nowMs < flagLast ? 1000 : Math.min(200, nowMs - flagLast)
  flagLast = nowMs
  const ease = 1 - Math.exp(-dt / 100)
  // 시험판은 기병이 날개 둘(위 0 · 아래 1)로 갈린다 — 날개마다 깃 하나 (부대마다 깃발이 서게 · 12-01)
  const groups = m.mvp ? 4 : 3
  for (const side of [0, 1] as const) {
    const enemyDir = side === 0 ? m.face : -m.face
    for (let g = 0; g < groups; g++) {
      const grp = GRPS[g]!, wing = m.mvp && g >= 2 ? g - 2 : -1
      const isIn = (q: VSquad): boolean => q.side === side && q.grp === grp && (wing < 0 || q.wing === wing)
      if (!bannerSpot(m, side, grp, spot, wing)) { flagSpot.delete(side * 4 + g); continue }
      let men = 0, mor = 0
      for (const q of m.squads) if (isIn(q) && q.men > 0) { men += q.men; mor += moraleOf(q) * q.men }
      mor /= men
      // 버티는 무리(장수 곁 · 버팀 시간 안)는 깃이 곧추선다: 70% 아래의 기운 채를 풀고 금빛 테 (무너짐 문턱 아래면 그대로 떨어진다)
      let stand = false
      for (const q of m.squads) if (isIn(q) && standingAt(m, q)) { stand = true; break }
      const morFlag = stand && mor >= P.realm.tacBreakMorale ? Math.max(mor, P.field.waverPermille / 1000) : mor
      let tilt = 0, rise = NaN
      for (const q of m.squads) if (isIn(q) && q.men > 0) {
        const v = flagTilt(q.id, morFlag, enemyDir, nowMs, P.realm.tacBreakMorale); if (Math.abs(v) > Math.abs(tilt)) tilt = v
        // 이 무리의 대가 방금 다시 섰으면 무리 깃이 한 번 일어서고 금빛 테 (깃은 무리마다 하나 · 대마다 따로 세우지 않는다)
        if (q.flee === 0 && Number.isNaN(rise)) rise = riseTilt(q.id, nowMs, enemyDir >= 0 ? -1 : 1)
      }
      if (!Number.isNaN(rise) && Math.abs(tilt) < FLAG_FALLEN - 0.5) tilt = rise
      if (m.breakTick[side] >= 0 && (m.tick - m.breakTick[side]) / P.field.hz >= g * P.field.breakFlagSec) tilt = FLAG_FALLEN * (enemyDir >= 0 ? -1 : 1)
      const tx = unitsToPx(spot.u), ty = unitsToPx(spot.v)
      let s = flagSpot.get(side * 4 + g)
      if (s === undefined) { s = { x: tx, y: ty }; flagSpot.set(side * 4 + g, s) } else { s.x += (tx - s.x) * ease; s.y += (ty - s.y) * ease }
      if (stand || !Number.isNaN(rise)) trim.push(at.length)
      if (side === 0 && selShow.flags[g] === true) glowBuf.push(at.length)
      at.push(s.x, s.y, side, 3 + g, tilt)
    }
  }
}


/** 들판 소품 가운데 바닥에 눕는 것 (풀·꽃·자갈·디딤돌·그루터기·통나무) — 병사 밑에 먼저 그린다 · 나머지(나무·바위·갈대·망루·솟대)는 병사와 y 차례로 */
const FLAT_PROPS: ReadonlySet<string> = new Set(['grass-small', 'grass', 'grass-dry', 'flowers', 'flower', 'pebbles', 'stones', 'stones-wet', 'stump', 'log', 'step-1', 'step-2', 'step-3', 'step-4', 'step-5'])
/** 바닥 소품을 그린다 (그림은 두 배로 구워 두었다 · 배율 1 화면 크기 = 그림 크기 / 2) */
function drawFlatProps(ctx: CanvasRenderingContext2D, m: VModel, art: Art, view: ReturnType<typeof fieldView>): void {
  const cp = P.field.cellPx
  for (const d of seasonScenery(m)) {
    if (!FLAT_PROPS.has(d.k)) continue
    const x = d.u * cp, y = d.v * cp
    if (!inView(view, x, y, cp * 4)) continue
    const img = propImg(art, d.k, m.season)
    if (img === null) continue
    const w = img.naturalWidth / 2, h = img.naturalHeight / 2
    ctx.drawImage(img, x - w / 2, y - h, w, h)
  }
}
/** 키 큰 소품을 병사와 함께 y 차례로 — 그 뒤(위쪽)에 산 대가 몸을 들이밀면 옅어진다 (나무 밑에 숨은 대가 보이게) */
function addTallProps(m: VModel, art: Art, view: ReturnType<typeof fieldView>): void {
  const F = P.field, cp = F.cellPx, k = cp / F.unit
  for (const d of seasonScenery(m)) {
    if (FLAT_PROPS.has(d.k)) continue
    const x = d.u * cp, y = d.v * cp
    if (!inView(view, x, y, cp * 8)) continue
    const img = propImg(art, d.k, m.season)
    if (img === null) continue
    const h = d.heightCells === undefined ? img.naturalHeight / 2 : d.heightCells * cp
    const w = h * img.naturalWidth / img.naturalHeight
    let hide = false
    for (const q of m.squads) {
      if (q.men <= 0) continue
      const qx = q.u * k, qy = q.v * k, hw = Math.max(cp, q.bw * k / 2), hd = Math.max(cp, q.bd * k / 2)
      if (qy < y && qy + hd > y - h && qx + hw > x - w * 0.5 && qx - hw < x + w * 0.5) { hide = true; break }
    }
    for (const e of m.heroes) { const ex = e.u * k, ey = e.v * k; if (!hide && ey < y && ey > y - h && Math.abs(ex - x) < w * 0.4) hide = true }
    const it = nextItem()
    it.kind = 2; it.x = x; it.y = y; it.img = img; it.h = h; it.alpha = hide ? F.propFadePermille / 1000 : 1
  }
}

function drawItem(ctx: CanvasRenderingContext2D, d: Item, m: VModel): void {
  if (d.kind === 2) {
    const img = d.img!
    const w = d.h * img.naturalWidth / img.naturalHeight
    if (d.alpha < 1) ctx.globalAlpha = d.alpha
    if(d.openGate){
      // 문루·문설주는 그대로 두고 두 문짝만 경첩 쪽으로 접는다.
      const roof=d.openGate==='roof'
      const top=roof ? .635 : 0, left=roof ? .29 : .15, right=roof ? .75 : .83
      const sw=img.naturalWidth,sh=img.naturalHeight,x=d.x-w/2,y=d.y-d.h
      const crop=(a:number,b:number,c:number,e:number,at=a,span=c-a)=>{
        ctx.drawImage(img,a*sw,b*sh,(c-a)*sw,(e-b)*sh,x+at*w,y+b*d.h,span*w,(e-b)*d.h)
      }
      if(roof)crop(0,0,1,top)
      crop(0,top,left,1);crop(right,top,1,1)
      const hinge=.035,mid=(left+right)/2
      crop(left,top,mid,1,left,hinge);crop(mid,top,right,1,right-hinge,hinge)
    }else ctx.drawImage(img, d.x - w / 2, d.y - d.h, w, d.h)
    if (d.alpha < 1) ctx.globalAlpha = 1
    return
  }
  if (d.kind === 0 && d.hero) {
    // 장수 발밑: 그림자 위에 편 색 테두리 (병사 그림자는 편마다 한 경로로 미리 칠했다)
    ctx.fillStyle = SIDE_COLOR[d.side]!
    ctx.beginPath(); ctx.ellipse(d.x, d.y, d.h * 0.3, d.h * 0.1, 0, 0, FULL_TURN)
    if (d.side === 0) { ctx.globalAlpha = 0.4; ctx.fill() }
    const base = Math.max(P.field.heroRingPx, d.h * 0.04)
    ctx.globalAlpha = d.grit > 0 && d.grit < 1000 ? 0.4 : 0.95; ctx.strokeStyle = SIDE_COLOR[d.side]!; ctx.lineWidth = base; ctx.stroke()
    if (d.grit >= 1000) {
      // 투지 가득: 금빛이 아니라 편 색으로 두껍게 맥이 뛴다
      const pulse = 0.5 + 0.5 * Math.sin(drawNow / P.field.gritPulseMs * FULL_TURN)
      ctx.globalAlpha = 0.65 + 0.35 * pulse; ctx.lineWidth = base * (1.8 + 1.2 * pulse); ctx.stroke()
    } else if (d.grit > 0) {
      // 차오르는 동안은 고리의 호 길이로
      ctx.beginPath(); ctx.ellipse(d.x, d.y, d.h * 0.3, d.h * 0.1, 0, -Math.PI / 2, -Math.PI / 2 + FULL_TURN * d.grit / 1000)
      ctx.globalAlpha = 0.95; ctx.lineWidth = base * 1.7; ctx.stroke()
    }
    if (d.ready) {
      // 도움닫기가 찼다 (지금 적 줄에 닿으면 밀친다): 고른 고리(금빛)보다 크게 · 금빛 굵은 테 위에 흰 속테가 빠르게 뛴다
      const pulse = 0.5 + 0.5 * Math.sin(drawNow / 90)
      ctx.beginPath(); ctx.ellipse(d.x, d.y, d.h * (0.44 + 0.04 * pulse), d.h * (0.15 + 0.013 * pulse), 0, 0, FULL_TURN)
      ctx.globalAlpha = 0.85; ctx.strokeStyle = TRIM_COLOR; ctx.lineWidth = base * 2.6; ctx.stroke()
      ctx.globalAlpha = 0.6 + 0.4 * pulse; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = base * 1.1; ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  const s = d.strip
  if (s === null) return
  const sc = d.h / s.bodyPx, dw = s.cw * sc, dh = s.ch * sc
  const sheet = sheetOf(s, d.hero ? -1 : d.side, d.flip)
  const cu = Math.floor(d.x / P.field.cellPx), cv = Math.floor(d.y / P.field.cellPx)
  const ground = cu >= 0 && cv >= 0 && cu < m.mapU && cv < m.mapW ? m.cells[cu * m.mapW + cv] : 0
  const wet = ground === 8 || ground === 9
  const fraction = (ground === 8 ? P.field.riverFordSubmerge : P.field.riverDeepSubmerge) / 1000
  const phase = drawNow / 360 + d.x * .084 + d.y * .031
  const waterY = d.y - d.h * (fraction + (m.riverFort ? .07 + .018 * Math.sin(phase) : 0))
  const sxp = (d.frame % s.cols) * s.cw, syp = Math.floor(d.frame / s.cols) * s.ch
  if (wet && m.riverFort) {
    // The submerged boots remain faintly visible through the moving surface.
    const clipped = Math.max(0, Math.min(s.ch, s.feet + (waterY - d.y + d.lift) / sc))
    if (clipped < s.ch) {
      ctx.save(); ctx.globalAlpha = d.alpha * (ground === 8 ? .24 : .11)
      ctx.drawImage(sheet, sxp, syp + clipped, s.cw, s.ch - clipped,
        d.x - dw / 2 + Math.sin(phase) * d.h * .035, waterY, dw, (s.ch - clipped) * sc * .7)
      ctx.restore()
    }
  }
  if (wet) { ctx.save(); ctx.beginPath(); ctx.rect(d.x - dw, d.y - dh * 2, dw * 2, waterY - d.y + dh * 2); ctx.clip() }
  if (d.alpha < 1) ctx.globalAlpha = d.alpha
  if (d.rot !== 0) {
    // 몸 숙임: 발 자리를 축으로 돌린다
    ctx.save(); ctx.translate(d.x, d.y - d.lift); ctx.rotate(d.rot)
    ctx.drawImage(sheet, sxp, syp, s.cw, s.ch, -dw / 2, -s.feet * sc, dw, dh)
    ctx.restore()
  } else ctx.drawImage(sheet, sxp, syp, s.cw, s.ch, d.x - dw / 2, d.y - d.lift - s.feet * sc, dw, dh)
  if (d.flash) {
    // 맞은 순간: 같은 칸을 밝게 한 번 더 (짧게 · 몇 명뿐이라 합성 바꿈이 싸다)
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = P.field.hitFlashAlphaPct / 100
    ctx.drawImage(sheet, sxp, syp, s.cw, s.ch, d.x - dw / 2, d.y - d.lift - s.feet * sc, dw, dh)
    ctx.globalCompositeOperation = 'source-over'
  }
  if (d.alpha < 1 || d.flash) ctx.globalAlpha = 1
  if (wet) {
    ctx.restore(); ctx.beginPath()
    const ripple = m.riverFort ? 0.91 + 0.12 * Math.sin(drawNow / 420 + d.x * 0.3) : 1
    ctx.ellipse(d.x, waterY, d.h * 0.3 * ripple, d.h * 0.06 * ripple, 0, 0, m.riverFort ? Math.PI * 1.13 : FULL_TURN)
    ctx.strokeStyle = m.riverFort ? 'rgba(224,235,211,0.58)' : '#c8d4d4'; ctx.lineWidth = 1; ctx.stroke()
    if (m.riverFort && d.kind === 0 && (s.n === 22 ? d.frame >= RUN_START && d.frame < HOLD_START : d.frame >= WALK0 && d.frame < ATTACK0)) {
      const dir = d.flip ? -1 : 1, reach = d.h * (.47 + .08 * Math.cos(phase))
      ctx.beginPath()
      for (const sign of [-1,1]) {
        ctx.moveTo(d.x + dir * d.h * .17, waterY)
        ctx.quadraticCurveTo(d.x, waterY + sign * d.h * .075, d.x - dir * reach, waterY + sign * d.h * .135)
      }
      ctx.strokeStyle = 'rgba(217,229,207,.45)'; ctx.stroke()
    }
  }
}

/**
 * 부대 발밑 원판: 편 색 타원 (편마다 한 경로 · 고른 대는 더 진하게 + 테) — 편은 이 원판과 깃발로 읽는다 (병사 옷 물들임은 낮췄다).
 * 멀리서 병사가 작게 보이면 원판을 넓고 진하게 — 대가 편 색 덩이로 읽히게 (형 11-30 「왜 유닛들이 잘 안보이는거같지」 · 옛 발밑 편 색 넓힘과 같은 값)
 */
const discBuf: number[] = []
function drawDiscs(ctx: CanvasRenderingContext2D, zoom: number, baseH: number, painted: boolean): void {
  if (discBuf.length === 0) return
  const F = P.field
  const far = painted ? 0 : Math.max(0, Math.min(1, (F.farBasePx - baseH * zoom) / F.farBasePx))
  const kx = 1 + far * F.farBaseGrowPermille / 1000 * 0.25, ky = 1 + far * F.farBaseGrowPermille / 1000 * 0.35
  for (const side of [0, 1] as const) {
    for (const sel of [0, 1]) {
      ctx.beginPath()
      let any = false
      for (let i = 0; i < discBuf.length; i += 6) {
        if (discBuf[i + 4] !== side || discBuf[i + 5] !== sel) continue
        const x = discBuf[i]!, y = discBuf[i + 1]!, rx = discBuf[i + 2]! * kx, ry = discBuf[i + 3]! * ky
        ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, ry, 0, 0, FULL_TURN); any = true
      }
      if (!any) continue
      ctx.fillStyle = SIDE_COLOR[side]!
      ctx.globalAlpha = Math.min(0.85, (sel ? F.squadDiscSelAlphaPct : F.squadDiscAlphaPct) / 100 + far * F.farBaseAlphaPct / 100)
      ctx.fill()
      if (sel) { ctx.globalAlpha = 0.9; ctx.strokeStyle = SIDE_COLOR[side]!; ctx.lineWidth = F.squadDiscRingPx / zoom; ctx.stroke() }
    }
  }
  ctx.globalAlpha = 1
}
/** 병사 그림자: 검은 타원을 한 경로로 모아 한 번에 칠한다 (점마다 칠하면 호출이 점 수에 그대로 비례한다) */
function drawShadows(ctx: CanvasRenderingContext2D, count: number, low: boolean, zoom: number, baseH: number, painted: boolean, m: VModel): void {
  const F = P.field
  // 세로 반지름은 화면 하한(soldierShadowMinPx)을 둔다 — 멀리서도 흑백으로 바꿔 보이게
  const ryMin = F.soldierShadowMinPx / zoom
  // 아주 멀리서는(타원 짧은 반지름이 화면 shadowRectPx 아래) 타원 대신 작은 네모로 — 모양이 안 보이는 크기라 같은 점으로 읽히고 훨씬 싸다
  const tiny = Math.max(baseH * 0.07, ryMin) * zoom < F.shadowRectPx
  ctx.beginPath()
  let any = false
  for (let i = 0; i < count; i++) {
    const d = pool[i]!
    if (d.kind !== 0 || d.hero) continue
    if (painted) {
      const cell = m.cells[Math.floor(d.x / F.cellPx) * m.mapW + Math.floor(d.y / F.cellPx)]
      if (cell === 8 || cell === 9 || cell === 2) continue
      const rx = d.h * 0.26, x = d.x + d.h * 0.09, y = d.y + d.h * 0.025
      ctx.moveTo(x + rx * 1.15, y); ctx.ellipse(x, y, rx * 1.15, d.h * 0.075, 0.19, 0, FULL_TURN)
    } else {
      const rx = d.h * F.soldierShadowWPermille / 1000, ry = Math.max(d.h * 0.07, ryMin), y = d.y + ry * 0.45, sx = d.x + d.h * 0.05
      if (tiny) ctx.rect(sx - rx, y - ry, rx * 2, ry * 2)
      else { ctx.moveTo(sx + rx, y); ctx.ellipse(sx, y, rx, ry, 0, 0, FULL_TURN) }
    }
    any = true
  }
  if (any) {
    ctx.fillStyle = painted ? '#29221a' : '#000'
    ctx.globalAlpha = painted ? 0.38 : (low ? Math.max(F.soldierShadowAlphaPct, F.shadowAlphaLow * 0.8) : F.soldierShadowAlphaPct) / 100
    ctx.fill()
  }
  ctx.globalAlpha = 1
  // 시험판: 고른 대의 병사마다 발밑에 밝은 테 (한 경로)
  if (selShow.ids.size === 0 && !selShow.hero) return
  ctx.beginPath()
  let anySel = false
  for (let i = 0; i < count; i++) {
    const d = pool[i]!
    if (d.kind !== 0 || !d.sel) continue
    const rx = d.h * P.field.mvpSelRingPermille / 1000
    ctx.moveTo(d.x + rx, d.y); ctx.ellipse(d.x, d.y, rx, rx * 0.36, 0, 0, FULL_TURN)
    anySel = true
  }
  if (!anySel) return
  ctx.fillStyle = SEL_RING_COLOR; ctx.globalAlpha = P.field.mvpSelFillPermille / 1000; ctx.fill(); ctx.globalAlpha = 1
  ctx.strokeStyle = SEL_RING_COLOR; ctx.lineWidth = Math.max(1, P.field.mvpSelRingPx / zoom)
  ctx.stroke()
}

/**
 * 한 장 그린다. prev 는 직전 틱의 모양(없으면 null) · alpha 는 직전 틱과 지금 틱 사이 0~1.
 * ctx 는 CSS px 기준(setTransform 으로 dpr 를 이미 곱해 둔 것). 반환: 그린 점 수(병사+장수).
 * heroPick: 주소의 ?hero= (없으면 null)
 */
export function drawField(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, cur: VModel, prev: VModel | null, alpha: number, realMs: number, art: Art, low: boolean, heroPick: string | null = null, hits: readonly VLoss[] = cur.loss, groundMarks?: () => void): number {
  const F = P.field, compact = compactCombatMarks(vp)
  if (cur.tick < fx.tick) resetFx()
  const nowMs = viewClock(realMs)
  drawNow = nowMs
  const tickNew = cur.tick !== fx.tick
  if (tickNew) noteFortDamage(cur, nowMs)
  fx.tick = cur.tick
  fx.nowMs = nowMs; fx.attackers = 0
  for (const h of hits) {
    fx.lastHit.set(h.to, { src: h.from, how: h.how }); noteLoss(h, nowMs)
    // 화살에 쓰러진 자리: 맞은 대 몸 안 여기저기서 흙이 튄다
    if (h.how === LOSS_ARROW && h.n > 0) { const hit = cur.squads[h.to]; if (hit !== undefined) for (let j = 0; j < P.field.arrowHitPuffs; j++) {
      const hh = hash2(hit.id * 53 + j, cur.tick), cp = P.field.cellPx
      spawn(0, unitsToPx(hit.u) + ((hh % 200) / 100 - 1) * unitsToPx(hit.bd) * 0.6, unitsToPx(hit.v) + (((hh >>> 8) % 200) / 100 - 1) * unitsToPx(hit.bw) * 0.6, ((hh >>> 16) % 30) - 15, -14 - (hh >>> 20) % 14, nowMs + (hh >>> 4) % 160, 420, cp * 0.16)
    } }
    // 들이받는 순간: 맞닿은 선을 따라 흙먼지가 터진다 (낱낱 · 기병이면 크게)
    if (h.how === LOSS_IMPACT && h.n > 0) { const by = cur.squads[h.from], hit = cur.squads[h.to]; if (by !== undefined && hit !== undefined) { impactDust(by, hit, nowMs); const o = fx.fling.get(h.to); if (o === undefined) fx.fling.set(h.to, { men: h.n, src: h.from }); else { o.men = Math.max(0, o.men) + h.n; o.src = h.from } } }
  }
  if (tickNew) { coolPress(1000 / F.hz); ingestHits(cur, hits, nowMs, realMs, prev, compact); noteOmens(cur, nowMs); noteShouts(cur, prev, nowMs, realMs) }
  shakeAt(realMs)
  const world = worldSize(cur)
  const view = fieldView(cam, vp)
  const screen = groundMarks ? ctx.getTransform() : null
  const paintGroundMarks = (): void => {
    drawRoutes(ctx, cur, nowMs, cam.zoom)
    if (screen === null || groundMarks === undefined) return
    ctx.save()
    ctx.setTransform(screen)
    ctx.translate(shake.x, shake.y)
    groundMarks()
    ctx.restore()
  }
  ctx.save()
  ctx.fillStyle = BACKDROP
  ctx.fillRect(0, 0, vp.w, vp.h)
  ctx.translate(vp.w / 2 + shake.x, vp.h / 2 + shake.y)
  ctx.scale(cam.zoom, cam.zoom)
  ctx.translate(-cam.x, -cam.y)
  if (cur.rule === 'sea') {
    const drawn = drawSea(ctx, art, view, cur, prev, alpha, nowMs, cam.zoom, selShow.ids, selShow.hero, heroPick, paintGroundMarks)
    drawPops(ctx, nowMs, cam.zoom, F.flagBaseCells * F.cellPx, art, compact ? view : null)
    ctx.restore()
    drawVignette(ctx, vp.w, vp.h)
    return drawn
  }
  const painted = !cur.shore && drawRiverFort(ctx, art, cur, view, nowMs)
  // 바닥 그림을 받는 동안은 어두운 바탕에 병사만 (언덕 그늘·강·물 띠를 맨바닥 위에 얹으면 다른 땅처럼 보였다 · 12-01)
  const groundReady = painted || drawGround(ctx, art, view, cur)
  if (!painted && groundReady) {
    if (cur.hills.length) {
      drawUplandApproach(ctx, art, cur)
      if (!groundSeason(cur.season)) drawUplandScenery(ctx, art, cur)
    }
    ctx.fillStyle = GROUND_VEIL; ctx.globalAlpha = F.groundVeilPct / 100
    ctx.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top)
    ctx.globalAlpha = 1
    drawTerrain(ctx, cur, world.w, world.h, art)
    drawSeasonRiver(ctx, art, cur, view, nowMs)
    drawSeasonGateRoad(ctx, art, cur)
    drawSeasonFort(ctx, art, cur)
  }
  if (!painted && groundReady && !cur.seasonalFort && !cur.hills.length) drawRelief(ctx, cur, world.w, world.h)
  if (cur.raid) {
    ctx.fillStyle = 'rgba(10,24,59,.53)'
    ctx.fillRect(0, 0, world.w, world.h)
    const gate = cur.pieces.find(p => p.kind === 'gate')
    if (gate) for (const v of [gate.v0, gate.v1]) {
      const x = (gate.u0 + 0.5) * F.cellPx, y = v * F.cellPx
      const glow = ctx.createRadialGradient(x,y,0,x,y,3 * F.cellPx)
      glow.addColorStop(0,'rgba(255,188,79,.67)'); glow.addColorStop(1,'rgba(255,156,49,0)')
      ctx.fillStyle = glow; ctx.fillRect(x-3*F.cellPx,y-3*F.cellPx,6*F.cellPx,6*F.cellPx)
    }
  }
  if (cur.traps) drawTraps(ctx, art, cur)
  if (cur.engines) drawEngines(ctx, art, cur, alpha, cam.zoom)
  drawRaidPasses(ctx,cur,cam.zoom)
  if (cur.objective) drawSiteGround(ctx,cur.objective,cam.zoom)
  if (cur.season !== null && groundReady) drawSeasonTint(ctx, cur.season, view) // 판 밖 여백까지 (판 둘레에 네모 테가 서지 않게)
  if (!painted && groundReady && !cur.shore && !cur.seasonalRiver && (cur.monsoon || cur.cells.includes(9))) drawFlood(ctx, cur, view, nowMs, cam.zoom)
  if (!painted && groundReady) drawFlatProps(ctx, cur, art, view)
  if (!painted && groundReady && !cur.raid) drawDecals(ctx, cur, art.base, view, cam.zoom)

  // The ground painting extends beyond the simulation. Mark the playable edge at every zoom.
  ctx.fillStyle = 'rgba(11,17,18,.88)'
  if (view.top < 0) ctx.fillRect(view.left, view.top, view.right-view.left, -view.top)
  if (view.bottom > world.h) ctx.fillRect(view.left, world.h, view.right-view.left, view.bottom-world.h)
  if (view.left < 0) ctx.fillRect(view.left, 0, -view.left, world.h)
  if (view.right > world.w) ctx.fillRect(world.w, 0, view.right-world.w, world.h)
  ctx.strokeStyle = 'rgba(226,206,151,.60)'; ctx.lineWidth = 1/cam.zoom
  ctx.strokeRect(0,0,world.w,world.h)
  paintGroundMarks()
  used = 0
  addProps(cur, art, view, painted)
  if (!painted || cur.raid) addTallProps(cur, art, view)
  const baseH = F.soldierCells * F.cellPx, flagH = F.flagBaseCells * F.cellPx
  const pad = baseH * 3
  const lowShare = low ? F.lowDotsShare : 1000
  const arrows = arrowBuf; arrows.length = 0
  const arrowArc = F.arrowArcCells * F.cellPx
  const rain = fx.rain; rain.length = 0
  const rainRing = fx.rainRing; rainRing.length = 0
  /** 대 깃 자리 (x · y · 편 · 장수면 1) — 끝에서 한꺼번에 그린다 */
  const flagsAt = flagBuf; flagsAt.length = 0
  discBuf.length = 0
  standBuf.length = 0
  let drawn = 0
  for (const side of [0, 1] as const) {
    mine.length = 0
    for (const q of cur.squads) if (q.side === side) mine.push(q)
    for (let i = 0; i < mine.length; i++) {
      const q = mine[i]!
      // 대마다 그림 칸이 고정이다 — 다만 처음 사람 수보다 많이 그리지 않는다(9명 대에 15명이 서 있던 것 · 형 12-02) · 잃은 비율만큼 뺀다
      const N0 = figuresOf(cur, q, lowShare)
      const mm = Math.max(fx.menMax.get(q.id) ?? 0, q.men)
      fx.menMax.set(q.id, mm)
      const n = q.men <= 0 ? 0 : Math.min(N0, Math.max(1, Math.ceil(N0 * q.men / mm)))
      fx.counts.set(q.id, n)
      const pq = prev !== null ? prev.squads[q.id] : undefined
      const du0 = pq === undefined ? 0 : q.u - pq.u
      const moving = pq !== undefined && (du0 !== 0 || pq.v !== q.v)
      const length = moving ? Math.hypot(du0,q.v-pq!.v) : 0
      const grade = length && (cur.elevations || cur.tableland !== undefined) ?
        (elevationAt(cur.cells,cur.mapW,q.u,q.v,cur.tableland)-elevationAt(cur.cells,cur.mapW,pq!.u,pq!.v,cur.tableland))*F.unit/length : 0
      const incline = grade/(Math.abs(grade)+F.slopeHalfGrade)
      // 싸우는 중 = 엔진이 실제로 치고 있는 상대(aim)가 있다 — 손으로 몰았든 알아서든 같다 (target 은 가려는 적이라 손으로 몬 대는 -1)
      // 적장을 치는 대 — 적장 자리에 한 사람짜리 대가 있는 셈으로 그린다 (화살·칼이 적장에게 간다)
      const rival = q.onHero ? cur.heroes.find(h => h.side !== q.side) : undefined
      const aq: VSquad | undefined = rival ? { ...q, id: -9, side: rival.side, u: rival.u, v: rival.v, men: 1 } : q.burn && q.aim < 0 ? { ...q, id: -9, side: side === 0 ? 1 : 0, u: q.burn.u, v: q.burn.v, men: 1 } : q.aim >= 0 ? cur.squads[q.aim] : undefined
      const fighting = cur.end === null && aq !== undefined && aq.men > 0
      const hitWall = cur.end === null && !fighting ? wallStrikeDirection(q.id) : 0
      if (tickNew) { if (q.pushed > (fx.pushed.get(q.id) ?? q.pushed)) notePush(q.id, nowMs); fx.pushed.set(q.id, q.pushed) }
      // 보는 쪽은 엔진의 향(16방위)이 정한다 (옆을 맞은 대는 옆을 보고 · 달아나는 대는 등을 보인다) · 위아래 향이면 움직임·싸움 상대로
      const fu = FACE_U[q.face] ?? 0
      if (fu !== 0) fx.face.set(q.id, fu as 1 | -1)
      else if (du0 !== 0) fx.face.set(q.id, du0 > 0 ? 1 : -1)
      else if (fighting) fx.face.set(q.id, aq!.u >= q.u ? 1 : -1)
      const face = hitWall !== 0 ? (hitWall > 0 ? 1 : -1) : fx.face.get(q.id) ?? (side === 0 ? 1 : -1)
      const qu = pq === undefined ? q.u : mix(pq.u, q.u, alpha), qv = pq === undefined ? q.v : mix(pq.v, q.v, alpha)
      const kk = stripKey(art, q.grp, q.kind)
      const ak = unitArtKey(art, q.kind, q.iron === 1)
      const unit = fieldUnitStrip(art, ak, side)
      const extra = unit ? fieldUnitStrip(art, ak, side, true) : null
      const waiting = unit === null && fieldUnitPending(art, ak)
      const uniform = unit ?? (!waiting && (cur.riverFort || cur.paintedFort) ? riverFortTroop(art, q.kind, side) : null)
      const strip = uniform ?? (waiting ? null : stripFor(art, q.grp, q.kind))
      const brkT = cur.breakTick[side], broken = brkT >= 0
      const oBrk = cur.breakTick[side === 0 ? 1 : 0], winRaise = oBrk >= 0 && (cur.tick - oBrk) / F.hz < F.winRaiseSec
      const fleeing = q.flee === 1 || broken
      const running = moving && (q.ran > 0 || fleeing) && (cur.end === null || broken)
      const holdStrip = form0Hold(q) ? extra ?? (!uniform ? holdStripFor(art, q.grp, q.kind) : null) : null
      const braced = holdStrip !== null && bracedAt(q.id, nowMs)
      const runStrip = running ? extra ?? (!uniform ? runStripFor(art, q.grp, q.kind) : null) : null
      // 버팀(stand) 중인 장수 곁 대: 앞 열은 버팀 칸으로 낮추고 뒤 열은 무기를 치켜든 채 선다 (엔진 standing 과 같은 셈)
      const standing = standingAt(cur, q) && !running
      const standHold = standing && q.grp === 'front' ? extra ?? (!uniform ? holdStripFor(art, q.grp, q.kind) : null) : null
      if (standing) standBuf.push(unitsToPx(qu), unitsToPx(qv), q.bd > 0 ? unitsToPx(q.bd) : 2 * F.cellPx, q.bw > 0 ? unitsToPx(q.bw) : 2 * F.cellPx, side)
      const sH = q.grp === 'horse' ? baseH * F.horseBodyPermille / 1000 : baseH
      const sl = settleDots(q, n, N0, cur, nowMs, qu, qv, strip, extra, face === -1, sH, world.h)
      if (n === 0) continue
      const form = fleeing || q.sleeping ? FORM_SCATTER : q.grp === 'front' ? q.form : 0
      const wall = kk === 'shield' && form === FORM_HOLD
      const dd = dotsOf(q.id, sl.N, wall ? FORM_WALL : form, face, nowMs, sl.dead, wall ? 1 : (q.grp === 'horse' ? F.horseSpaceMul : q.grp === 'bows' ? F.bowsSpaceMul : 1) * (kk === 'shield' ? F.shieldSpaceMul : kk === 'crossbow' ? F.crossbowSpaceMul : 1), q.grp === 'front' ? F.depthFront : q.grp === 'bows' ? F.depthBows : F.depthHorse, wall ? 0 : q.bw / F.unit * (q.grp === 'horse' ? F.figSpreadHorseW : F.figSpreadW), wall ? 0 : q.bd / F.unit * (q.grp === 'horse' ? F.figSpreadHorseD : F.figSpreadD))
      const kickCells = kickOf(q.id, nowMs)
      if (running && nowMs - (fx.dustAt.get(-1 - q.id) ?? -1e9) > F.runDustMs) {
        fx.dustAt.set(-1 - q.id, nowMs)
        // 달리는 기병은 말마다 흙먼지 꼬리를 끈다 (그림 수의 runDustHorseSharePct · 알도 크게) — 보병은 대마다 두 알
        const horseRun = q.grp === 'horse', puffs = horseRun ? Math.max(2, Math.round(dd.N * F.runDustHorseSharePct / 100)) : 2
        for (let j = 0; j < puffs; j++) {
          const hh = hash2(q.id * 13 + j, Math.floor(nowMs / F.runDustMs)), kk = hh % dd.N
          if (sl.dead.has(kk)) continue
          spawn(0, unitsToPx(qu) + dd.cu[kk]! * F.cellPx - face * F.cellPx * 0.4, unitsToPx(qv) + dd.cv[kk]! * F.cellPx, -face * (8 + hh % 10) * (horseRun ? 2 : 1), -4 - hh % 6, nowMs, F.runDustLife * (horseRun ? F.runDustHorseLifeMul : 1), F.cellPx * (horseRun ? F.runDustHorseR : 0.2))
        }
      }
      // 들판(섞임)의 언덕 위: 대 머리 위에 작은 산 표 · 올라가며 걷는 동안 발밑에 흙먼지(느려진 것이 보이게)
      if (cur.hills.length > 0 && cur.cells[Math.floor(q.u / F.unit) * cur.mapW + Math.floor(q.v / F.unit)] === HIGH_CELL) {
        highBuf.push(unitsToPx(qu), unitsToPx(qv) - sH * 1.25)
        if (moving && !running && nowMs - (fx.dustAt.get(-5000 - q.id) ?? -1e9) > F.climbDustMs) {
          fx.dustAt.set(-5000 - q.id, nowMs)
          for (let j = 0; j < 3; j++) {
            const hh = hash2(q.id * 17 + j, Math.floor(nowMs / F.climbDustMs)), kk = hh % dd.N
            if (sl.dead.has(kk)) continue
            spawn(0, unitsToPx(qu) + dd.cu[kk]! * F.cellPx, unitsToPx(qv) + dd.cv[kk]! * F.cellPx, -face * (4 + hh % 6), -3 - hh % 4, nowMs, F.runDustLife, F.cellPx * 0.18)
          }
        }
      }
      stepDots(dd, q.id, sl.dead, nowMs)
      const tqu = aq === undefined ? 0 : unitsToPx(aq.u), tqv = aq === undefined ? 0 : unitsToPx(aq.v)
      if (q.direct && fighting && aq !== undefined) {
        const cycle = Math.floor(nowMs / F.arrowCycleMs + dotPh(q.id, 0))
        if (fx.directCycle.get(q.id) !== cycle) {
          fx.directCycle.set(q.id, cycle)
          const x = unitsToPx(qu), y = unitsToPx(qv)
          const dx = tqu - x, dy = tqv - y, span = Math.max(1, Math.hypot(dx, dy))
          const shafts = q.order === ORD_DIRECT ? F.directShafts : 4 // 명령한 직사는 빽빽하게
          for (let i = 0; i < shafts; i++) {
            const spread = (i - (shafts - 1) / 2) * F.cellPx / 10
            const sx = -dy / span * spread, sy = dx / span * spread
            fx.shots.push({
              x0: x + sx, y0: y + sy - baseH * .5,
              x1: tqu + sx, y1: tqv + sy - baseH * .4,
              t0: nowMs + (i * 7 % shafts) * F.arrowDirectMs / shafts, side, look: lookOf(q.kind), direct: 1,
            })
          }
        }
      }
      const od = aq === undefined ? undefined : peekDots(aq.id), osl = aq === undefined ? undefined : fx.slots.get(aq.id)
      const melee = fighting && q.grp !== 'bows'
      // 시험판: 찍은 자리로 걸어가는 동안(그 대가 아직 안 닿음)은 화살비를 그리지 않는다
      const volley = q.grp === 'bows' && q.pressed === undefined && q.order === ORD_VOLLEY && q.orderAt !== null && cur.tick - q.orderTick < F.volleySec * F.hz && ((q.u - q.orderAt.u) ** 2 + (q.v - q.orderAt.v) ** 2 <= kindReach(q.kind, bowDistance(elevationAt(cur.cells, cur.mapW, q.u, q.v, cur.tableland), elevationAt(cur.cells, cur.mapW, q.orderAt.u, q.orderAt.v, cur.tableland), cur.mvp, cur.monsoon, true)) ** 2)
      if (volley) { const rx = unitsToPx(q.orderAt!.u), ry = unitsToPx(q.orderAt!.v); if (rainRing.length < 3 || rainRing[rainRing.length - 3] !== rx || rainRing[rainRing.length - 2] !== ry) rainRing.push(rx, ry, rx >= unitsToPx(q.u) ? 1 : -1); if (q.kind !== 'slinger') rain.push(unitsToPx(qu), unitsToPx(qv), q.id * 137) }
      let chance = 0, flinch = 0, mor = 1, mf = 0, mn = 0
      if (melee) {
        if (tickNew) computePairs(q.id, dd, sl.dead, face, od, osl?.dead)
        chance = swingChance(q.id); flinch = flinchOf(q.id, nowMs); mor = moraleOf(q)
        mf = maxFwdOf(dd, sl.dead, face); mn = minFwdOf(dd, sl.dead, face)
        if (q.id % 2 === side && nowMs - (fx.dustAt.get(q.id) ?? -1e9) > F.dustEveryMs) {
          fx.dustAt.set(q.id, nowMs)
          const lines = Math.max(1, Math.round(dd.N / F.dustLineCells))
          for (let j = 0; j < lines; j++) {
            const hh = hash2(q.id * 7 + j, Math.floor(nowMs / F.dustEveryMs))
            const kk = hh % dd.N
            if (sl.dead.has(kk)) continue
            const px = unitsToPx(qu) + dd.cu[kk]! * F.cellPx + face * F.cellPx * 0.6
            spawn(0, px, unitsToPx(qv) + dd.cv[kk]! * F.cellPx, face * (4 + hh % 7), -6 - hh % 9, nowMs, F.dustMs, F.cellPx * 0.14)
          }
        }
      }
      // 걷는 부대: 발밑 흙먼지 2~3알 (낱 입자 · 저사양에서는 안 일어난다)
      if (!low && moving && !running && !fighting && nowMs - (fx.dustAt.get(-9000 - q.id) ?? -1e9) > F.walkDustMs) {
        fx.dustAt.set(-9000 - q.id, nowMs)
        const h0 = hash2(q.id * 29 + 5, Math.floor(nowMs / F.walkDustMs)), cnt = 2 + (h0 & 1)
        for (let j = 0; j < cnt; j++) {
          const hh = hash2(h0, j), kk = hh % dd.N
          if (sl.dead.has(kk)) continue
          spawn(0, unitsToPx(qu) + dd.cu[kk]! * F.cellPx - face * F.cellPx * 0.3, unitsToPx(qv) + dd.cv[kk]! * F.cellPx, -face * (3 + hh % 5), -2 - (hh >>> 8) % 4, nowMs, F.runDustLife, F.cellPx * 0.13)
        }
      }
      let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity
      const [turnU, turnV] = fieldFacing(q.face)
      for (let k = 0; k < sl.N; k++) {
        if (sl.dead.has(k)) continue
        const u = dd.cu[k]!, v = dd.cv[k]!
        const forward = u * face
        const localX = q.placed && !fleeing ? (turnU * forward - turnV * v) / 1000 : u
        const localY = q.placed && !fleeing ? (turnV * forward + turnU * v) / 1000 : v
        const x = unitsToPx(qu) + localX * F.cellPx, y = Math.min(world.h, Math.max(0, unitsToPx(qv) + localY * F.cellPx))
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y
        if (!inView(view, x, y, pad)) continue
        const ph = dotPh(q.id, k)
        const d = nextItem()
        // 적과 닿는 쪽 줄의 병사가 치고 뒷줄은 서 있는다 (활은 모두 쏜다)
        const row = rowOfDot(dd, k)
        const front = q.grp === 'bows' || (melee ? isFront(dd, k, face, mf) : row >= 0 ? row === 0 : dd.cu[k]! * face >= 0)
        const gathering = dd.gap[k]! > F.formGatherCells
        let ox = 0, oy = 0, swing = fighting && front, flipDot = face === -1
        if (melee) {
          const pk = partnerOf(q.id, k)
          const rear = row >= 0 ? row >= 1 && row === rowCount(dd) - 1 : dd.cu[k]! * face <= mn + F.frontBandCells
          dotMelee(q.id, k, ph, face, front, rear && !front, true, mor, nowMs, x, y, pk >= 0 && aq !== undefined ? tqu + offU(aq.id, pk) * F.cellPx : NaN, pk >= 0 && aq !== undefined ? tqv + offV(aq.id, pk) * F.cellPx : NaN, chance, flinch)
          ox = mo.x - face * F.meleeGapCells * F.cellPx; oy = mo.y; swing = mo.swing
          if (mo.turn) flipDot = !flipDot
          if (mo.hitFrame && hash2(q.id * 3 + k, Math.floor(nowMs / F.animAttackMs)) % F.sparkEveryHits === 0 && aq !== undefined && nowMs - (fx.sparkAt.get(q.id * 64 + k) ?? -1e9) > F.animAttackMs * ATTACK_N * 0.8) {
            fx.sparkAt.set(q.id * 64 + k, nowMs)
            const sx0 = x + face * F.cellPx * 0.5, hh = hash2(k, Math.floor(nowMs))
            for (let j = 0; j < 2; j++) spawn(1, sx0, y - baseH * 0.45, face * 40 + (hh % 60) - 30, -60 - ((hh >> 4) % 40) + j * 30, nowMs, F.sparkMs, 1)
          }
        }
        scatterOf(q.id, k, nowMs)
        ox += (kickCells * (front ? 1 : 0.6) + sc.x) * F.cellPx
        oy -= liftOf(q.id, nowMs)
        if (sc.turn) flipDot = !flipDot
        d.kind = 0; d.x = x + ox; d.y = y + oy; d.strip = strip; d.side = side; d.flip = flipDot; d.h = sH; d.sel = selShow.ids.has(q.id)
        if ((cur.riverFort || cur.paintedFort) && uniform && q.grp !== 'horse' && row >= 0 && row % 2 === 1) d.y = Math.min(world.h, Math.max(0, d.y + F.cellPx * .22))
        d.frame = pose(nowMs, ph, moving || gathering || (melee && mo.back === 1), fighting && front && swing)
        if ((winRaise || raisedAt(q.id, nowMs)) && !moving && !fighting) d.frame = ATTACK0 // 이긴 편·버팀·다시 섬을 받은 대는 무기를 치켜든다 (공격 첫 칸)
        else if (standing && !moving && !(fighting && front)) {
          if (row === 0 && !fighting && standHold !== null) { d.strip = standHold; d.frame = extra ? HOLD_START : 0; d.h = sH * F.holdDropPermille / 1000 } else d.frame = ATTACK0
        }
        if (running && !fighting) {
          if (runStrip !== null) { d.strip = runStrip; d.frame = (extra ? RUN_START : 0) + Math.floor(nowMs / F.runCellMs + ph * RUN_N) % RUN_N }
          else {
            // 달리기 띠가 아직 없으면: 걷기 칸을 빠르게 + 몸 숙임 + 큰 출렁임
            d.frame = WALK0 + Math.floor(nowMs / (F.animWalkMs / F.runWalkMul) + ph * WALK_N) % WALK_N
            d.rot = (face === -1 ? -1 : 1) * F.runLeanDeg * Math.PI / 180
            d.lift = Math.abs(Math.sin(nowMs / (F.animWalkMs / F.runWalkMul) * 0.5 + ph * 6.28)) * F.runBobPx
          }
        }
        if (moving && !fighting && !hitWall && incline) {
          d.rot += (q.grp === 'horse' ? -1 : 1)*incline*(du0/length)*.19
          d.h *= 1-Math.max(0,incline)*.055
        }
        // 방진: 창을 앞으로 내민 채(공격 첫 칸 고정) 몸을 살짝 낮춘다
        if (form === FORM_HOLD && !gathering && !fighting) {
          // 방진: 맨 앞 열은 버팀 칸(부딪히면 더 낮춰) · 뒤 열은 서기 칸에 창을 세운 채
          if (row === 0) { if (holdStrip !== null) { d.strip = holdStrip; d.frame = (extra ? HOLD_START : 0) + (braced ? 1 : 0) } else d.frame = ATTACK0 }
          d.h = sH * F.holdDropPermille / 1000
        } else if (kk === 'pike' && !moving && !gathering && !fighting && !running) d.frame = ATTACK0 // 긴 창: 뒤 열 창도 앞 열 어깨 위로 숲처럼
        if (hitWall && front) {
          d.strip = strip
          d.frame = pose(nowMs, ph, false, true)
        }
        if (kk === 'crossbow') d.h *= F.crossbowDropPermille / 1000
        const hitProgress = arrowHitProgress(q.id, k, nowMs)
        const recoil = arrowRecoil(q.id, k, nowMs, hitProgress)
        if (recoil) {
          d.strip = extra ?? strip; d.frame = extra ? hitFrame(hitProgress) : HIT
          d.x += recoil * F.cellPx; d.rot = recoil * .20
          d.h *= 1 - Math.abs(recoil) * .18
        }
        // 장수에게 밀친 대: 몇이 뒤로 넘어졌다가(맞음 → 누움) 일어난다
        const kn = knockOf(q.id, k, nowMs)
        if (kn >= 0 && (extra || kn < .85)) {
          d.strip = extra ?? strip
          d.frame = extra ? knockFrame(kn) : kn < .2 ? HIT : DOWN
          const retreat = kn < .65 ? 1 : Math.max(0, (1 - kn) / .35)
          d.x += knockSide.dir * F.heroBashKnockCells * F.cellPx * Math.min(1, kn * 4) * retreat
        }
        if (q.sleeping) {
          d.strip = strip
          d.frame = STAND0
          d.rot = (d.flip ? -1 : 1)*.19
          d.h *= .80
        }
        if (fighting && front && swing) fx.attackers++
        drawn++
        if (fighting && q.grp === 'bows' && aq !== undefined && !q.direct) {
          const cyc = F.arrowCycleMs, tt = (nowMs + ph * cyc) % cyc
          if (tt < F.arrowFlightMs) {
            const idx = Math.floor((nowMs + ph * cyc) / cyc), tk = (k + idx) % F.dotsPerSquadMax
            // 불화살병이 사람도 쏘고 나무도 태울 때 — 살마다 번갈아
            const wood = q.burn && q.aim >= 0 && (k + idx) % 2 === 0 ? q.burn : null
            arrows.push(x, y - baseH * 0.5, (wood ? unitsToPx(wood.u) : tqu) + offU(aq.id, tk) * F.cellPx * (wood ? .3 : 1), (wood ? unitsToPx(wood.v) : tqv) + offV(aq.id, tk) * F.cellPx * (wood ? .3 : 1) - baseH * 0.4, tt / F.arrowFlightMs, side, 2 * lookOf(q.kind))
          }
        }
      }
      // 부대 발밑 원판 (그 대 병사들의 둘레 · 화면 밖 대는 뺀다 · 흩어져 달아나는 대는 진이 없으니 안 깐다)
      if (!fleeing && !q.sleeping && bx1 >= bx0 && inView(view, (bx0 + bx1) / 2, (by0 + by1) / 2, pad + (bx1 - bx0) + (by1 - by0))) {
        const dp = F.squadDiscPadCells * F.cellPx
        discBuf.push((bx0 + bx1) / 2, (by0 + by1) / 2 - sH * 0.05, (bx1 - bx0) / 2 + dp, (by1 - by0) / 2 + dp * 0.7, side, selShow.ids.has(q.id) ? 1 : 0)
      }
    }
  }
  // 점 하나가 쓰러지는 순간에 닿는 화살
  let ws = 0, hasDirect = false
  for (const sh of fx.shots) {
    const t = (nowMs - sh.t0) / (sh.direct ? F.arrowDirectMs : F.arrowFlightMs)
    if (t >= 1) continue
    fx.shots[ws++] = sh
    if (t >= 0) {
      arrows.push(sh.x0, sh.y0, sh.x1, sh.y1, t, sh.side, (sh.direct ? 1 : 0) + 2 * sh.look)
      if (sh.direct) hasDirect = true
    }
  }
  fx.shots.length = ws
  // 쓰러진 병사: 오래된 것을 버리고 남은 것은 누운 칸(쓰러짐)으로 그리다 끝에서 옅어진다
  const cs = fx.corpses
  while (cs.length > F.stainMax) cs.shift()
  let w = 0
  for (const c of cs) if (nowMs - c.born < F.stainMs) cs[w++] = c
  cs.length = w
  for (const c of cs) {
    if (!inView(view, c.x, c.y, pad)) continue
    const age = (nowMs - c.born) / F.corpseMs
    const lyingMs = nowMs - c.born
    const d = nextItem()
    if (age < 0) { d.kind = 0; d.x = c.x; d.y = c.y; d.strip = c.strip; d.side = c.side; d.flip = c.flip; d.h = c.h; d.frame = pose(nowMs, c.ph, false, false); continue }
    if (c.air > 0) {
      // 날아가는 중: 맞음 칸으로 포물선 · 돌면서 · 떨어지면 그 자리에 눕고 흙먼지
      const t = lyingMs / c.air
      if (t < 1) {
        d.kind = 0; d.x = c.x + c.fx * t; d.y = c.y + c.fy * t; d.lift = c.up * 4 * t * (1 - t); d.rot = c.spin * t
        d.strip = c.strip; d.side = c.side; d.flip = c.flip; d.h = c.h; d.frame = HIT; d.flash = lyingMs < F.hitFlashMs
        continue
      }
      c.x += c.fx; c.y += c.fy; c.born = nowMs - F.hitFrameMs; c.air = 0
      for (let j = 0; j < 4; j++) spawn(0, c.x + (j - 1.5) * F.cellPx * 0.22, c.y, (j - 1.5) * 14, -6 - j * 3, nowMs, F.runDustLife, F.cellPx * 0.26)
      d.x = c.x; d.y = c.y
    }
    d.kind = 1; d.x = c.x; d.y = c.y; d.strip = c.extra ?? c.strip; d.side = c.side; d.flip = c.flip; d.h = c.h
    d.frame = c.extra ? casualtyFrame(lyingMs, F.hitFrameMs, F.corpseMs / 3) : lyingMs < F.hitFrameMs ? HIT : DOWN
    d.flash = lyingMs < F.hitFlashMs
    // 쓰러진 병사는 그림 그대로 눕고 어둡게(옅게) 남다가 끝에서 사라진다 (자국)
    d.alpha = lyingMs < F.corpseMs ? 1 : lyingMs < F.stainMs * 0.85 ? Math.max(0.5, 1 - (lyingMs - F.corpseMs) / 600) : Math.max(0, 0.5 * (F.stainMs - lyingMs) / (F.stainMs * 0.15))
  }
  // 장수
  heroShots.length = 0
  for (const e of cur.heroes) {
    const pe = prev !== null ? prev.heroes.find(h => h.side === e.side) : undefined
    const hu = pe === undefined ? e.u : mix(pe.u, e.u, alpha), hv = pe === undefined ? e.v : mix(pe.v, e.v, alpha)
    const x = unitsToPx(hu), y = unitsToPx(hv)
    heroX[e.side] = x; heroY[e.side] = y
    if (!inView(view, x, y, pad)) continue
    const mr = (F.meleeRangeCells + 1) * F.unit
    let fighting = false, faceU = e.side === 0 ? 1 : -1
    for (const q of cur.squads) {
      if (q.side === e.side || q.men <= 0) continue
      const du = q.u - e.u, dv = q.v - e.v
      if (du * du + dv * dv <= mr * mr) { fighting = true; faceU = du >= 0 ? 1 : -1; break }
    }
    const moved = pe !== undefined && (pe.u !== e.u || pe.v !== e.v)
    // 멀리 쏘는 장수 — 쏘는 적을 보고 서서 쏜다 (걷는 동안에는 걷는 그림)
    const prey = !e.far || e.stun > 0 || cur.end !== null || e.atk === -1 ? undefined : e.atk === -2 ? cur.heroes.find(h => h.side !== e.side) : cur.squads[e.atk]
    if (prey !== undefined) { fighting = true; faceU = prey.u >= e.u ? 1 : -1 }
    const d = nextItem()
    d.grit = e.gritN < F.gritUses ? e.grit : 0 // 투지를 다 썼으면(gritN) 고리를 끈다
    d.kind = 0; d.hero = true; d.x = x; d.y = y; d.strip = heroStrip(art, e.id, heroPick); d.side = e.side; d.sel = selShow.hero && e.side === 0
    d.flip = (moved ? e.u < (pe?.u ?? e.u) : faceU < 0); d.h = baseH * F.heroScale / 100 * cmRatio(heroKey(art, e.id, heroPick))
    d.frame = e.stun > 0 ? DOWN : isShouting(e.side, nowMs) ? ATTACK0 + 2 : pose(nowMs, 0, moved, cur.end === null && fighting && e.stun === 0)
    if (prey !== undefined && !(moved && d.frame < ATTACK0)) {
      const span = F.animAttackMs * ATTACK_N, t = (nowMs % span - F.animAttackMs * HERO_LOOSE) / F.arrowFlightMs
      const flying = t < 0 ? t + span / F.arrowFlightMs : t
      if (flying < 1) heroShots.push({ kit: e.far!, side: e.side, x0: x + (faceU < 0 ? -1 : 1) * d.h * .3, y0: y - d.h * .55, x1: unitsToPx(prey.u), y1: unitsToPx(prey.v) - baseH * .45, t: flying })
    }
    // 밀침: 그 쪽으로 크게 내딛으며 휘두른다 (공격 칸을 끝까지 · 그림이 잠깐 커진다)
    const bash = e.stun > 0 ? -1 : bashPoseOf(e.side, nowMs)
    if (bash >= 0) {
      const bd = bashDirOf(e.side), sw = Math.sin(bash * Math.PI)
      d.frame = ATTACK0 + Math.min(ATTACK_N - 1, Math.floor(bash * ATTACK_N)); d.flip = bd < 0
      d.h *= 1 + F.heroBashSwingScale * sw; d.x += bd * F.heroBashLungeCells * F.cellPx * sw
    }
    // 도움닫기가 찼다: 손으로 heroRunInCells 넘게 걸어 왔고 밀침 쿨이 돌았다 — 고리가 밝아지고 발밑에 흙먼지 꼬리
    d.ready = e.stun === 0 && cur.end === null && e.runIn >= F.heroRunInCells * F.unit && (e.bangTick < 0 || cur.tick - e.bangTick >= F.heroBangCdSec * F.hz)
    if (d.ready && moved && nowMs - (fx.dustAt.get(-1000 - e.side) ?? -1e9) > F.runInDustMs) {
      fx.dustAt.set(-1000 - e.side, nowMs)
      const mdx = e.u - pe!.u, mdy = e.v - pe!.v, ml = Math.max(1, Math.hypot(mdx, mdy)), hh = hash2(e.side * 5 + 3, Math.floor(nowMs / F.runInDustMs))
      for (let j = 0; j < 2; j++) spawn(0, x - mdx / ml * F.cellPx * (0.4 + j * 0.3), y - mdy / ml * F.cellPx * 0.3 + (j - 0.5) * F.cellPx * 0.3, -mdx / ml * (20 + hh % 15), -mdy / ml * 12 - 6 - hh % 6, nowMs, F.runDustLife, F.cellPx * 0.3)
    }
    drawn++
    if (e.dash > 0 && e.stun === 0) {
      const hk = heroKey(art, e.id, heroPick), me = hk === null ? undefined : art.manifest?.[hk]
      if (hk !== null && me !== undefined && queueDash(art.base, hk.slice(4), x, y, d.flip, d.h, me.bodyPx, nowMs)) { used--; continue }
    }
    if (e.stun > 0) flagsAt.push(x, y - d.h * 0.2, e.side, 2, 0)
    // 장수 깃: 장수 등 뒤에 조금 큰 깃 하나 (장수는 깃보다 나중에 그려 장대가 몸 뒤로 간다)
    else flagsAt.push(x + (d.flip ? 1 : -1) * d.h * 0.22, y - d.h * 0.04, e.side, 1, 0)
  }

  order.length = 0
  for (let i = 0; i < used; i++) order.push(pool[i]!)
  if (rainRing.length > 0) {
    ctx.strokeStyle = '#f4ead0'; ctx.globalAlpha = 0.55; ctx.lineWidth = Math.max(F.rainRingPx, F.rainRingPx / cam.zoom)
    ctx.beginPath()
    const rr = F.volleyRadiusCells * F.cellPx
    for (let i = 0; i < rainRing.length; i += 3) { ctx.moveTo(rainRing[i]! + rr, rainRing[i + 1]!); ctx.arc(rainRing[i]!, rainRing[i + 1]!, rr, 0, FULL_TURN) }
    ctx.stroke(); ctx.globalAlpha = 1
  }
  drawDiscs(ctx, cam.zoom, baseH, painted)
  drawShadows(ctx, used, low, cam.zoom, baseH, painted, cur)
  drawStands(ctx, cur, heroX, heroY, standBuf, nowMs, cam.zoom, SIDE_COLOR)
  drawRegroupZone(ctx, cur, heroX[0]!, heroY[0]!, nowMs, cam.zoom, SIDE_COLOR[0]!)
  order.sort(byY)
  for (const d of order) if (!d.hero) drawItem(ctx, d, cur)
  drawShouts(ctx, nowMs, cam.zoom, SIDE_COLOR)

  drawOmens(ctx, nowMs, cam.zoom)
  trimBuf.length = 0; glowBuf.length = 0
  addGroupFlags(cur, flagsAt, nowMs, trimBuf)
  drawParticles(ctx, nowMs, cam.zoom)
  drawBanners(ctx, art, flagsAt, cam.zoom, flagH, trimBuf, glowBuf)
  drawHighMarks(ctx, highBuf, cam.zoom)
  highBuf.length = 0
  // 장수는 깃보다 위에 (적 깃이 우리 장수 머리 위에 서서 적 깃을 든 것처럼 읽히던 것)
  for (const d of order) if (d.hero) drawItem(ctx, d, cur)
  drawDash(ctx, nowMs)
  drawHeroShots(ctx, cam.zoom, art)
  drawPops(ctx, nowMs, cam.zoom, flagH, art, compact ? view : null)

  // 보통 화살은 곡사, 길 트기 사격은 수평선으로 보낸다. 끝과 꼬리 색을 나눠 어느 편 사격인지 읽히게 한다.
  if (arrows.length > 0) {
    ctx.save()
    ctx.globalAlpha = F.arrowFadePermille / 1000
    ctx.lineWidth = Math.max(1, 1 / cam.zoom)
    ctx.lineCap = 'round'
    const len = F.arrowLenCells * F.cellPx
    for (let pass = 0; pass < (hasDirect ? 4 : 3); pass++) {
      const direct = pass === 3, shaft = pass === 0 || direct
      ctx.strokeStyle = direct ? DIRECT_ARROW_COLOR : pass === 0 ? ARROW_COLOR : SIDE_COLOR[pass - 1]!
      if (direct) { ctx.globalAlpha = .95; ctx.lineWidth = Math.max(1.25, 1.25 / cam.zoom) }
      ctx.beginPath()
      for (let i = 0; i < arrows.length; i += 7) {
        if (!shaft && arrows[i + 5] !== pass - 1) continue
        const x0 = arrows[i]!, y0 = arrows[i + 1]!, x1 = arrows[i + 2]!, y1 = arrows[i + 3]!, t = arrows[i + 4]!
        const look = arrows[i + 6]! >> 1, straight = (arrows[i + 6]! & 1) === 1
        if (look === 1) continue // 돌은 아래에서 낱낱이
        if (shaft && direct !== straight) continue
        const arc = straight ? 0 : arrowArc
        const dist = Math.max(1, Math.abs(x1 - x0) + Math.abs(y1 - y0)), t0 = Math.max(0, t - len * (straight ? 2 : 1) / dist)
        const tm = t0 + (t - t0) / 3 // 꼬리 쪽 3분의 1
        const ua = shaft ? tm : t0, ub = shaft ? t : tm
        ctx.moveTo(mix(x0, x1, ua), mix(y0, y1, ua) - 4 * ua * (1 - ua) * arc)
        ctx.lineTo(mix(x0, x1, ub), mix(y0, y1, ub) - 4 * ub * (1 - ub) * arc)
      }
      ctx.stroke()
    }
    // 돌팔매의 돌 · 불화살의 불 — 한 점씩
    ctx.globalAlpha = 1
    const r = Math.max(F.cellPx * F.shotDotCells, 1.4 / cam.zoom)
    for (const [look, rim, core] of SHOT_DOTS) {
      for (const [color, size] of [[rim, 1.5], [core, 1]] as const) {
        ctx.fillStyle = color
        ctx.beginPath()
        for (let i = 0; i < arrows.length; i += 7) {
          if (arrows[i + 6]! >> 1 !== look) continue
          const t = arrows[i + 4]!, arc = (arrows[i + 6]! & 1) === 1 ? 0 : arrowArc
          const x = mix(arrows[i]!, arrows[i + 2]!, t), y = mix(arrows[i + 1]!, arrows[i + 3]!, t) - 4 * t * (1 - t) * arc
          ctx.moveTo(x + r * size, y); ctx.arc(x, y, r * size, 0, FULL_TURN)
        }
        ctx.fill()
      }
    }
    ctx.restore()
  }
  drawRain(ctx, nowMs, cam.zoom, rainRing, rain)
  if (cur.engines) drawStones(ctx, art, cur, alpha)
  if (cur.monsoon) drawWeather(ctx, view, nowMs, cam.zoom, low)
  drawFortDamage(ctx, cur, nowMs, cam.zoom)
  drawRestingGuards(ctx,cur,cam.zoom)
  if (cur.objective) drawSiteName(ctx,cur.objective,cam.zoom)
  ctx.restore()
  drawVignette(ctx, vp.w, vp.h)
  return drawn
}
