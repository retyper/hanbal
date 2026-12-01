/**
 * 55 구미호 그리기 — 판 상태를 읽기만 한다 (관절 · 고정 붉은 예고 · 판 시각 age). 화면 시계·난수 없음.
 * 판정과 같은 관절 자리(gumiho.ts gumihoSkeleton) 위에 자세 그림을 얹는다: 뒤 꼬리 → 몸(옷자락 물결) → 앞 꼬리.
 * 12-01 (형 「보스전 퀄리티 최악」 · tools/out/boss-study/DESIGN.md §2~4): 두 장을 반투명으로 섞지 않고 칸을 바로 넘긴다 · 넘기는 순간 공격 쪽으로 밀리며 가로로 늘었다 돌아오고
 * 부채 끝에 궤적 입자 · 꼬리 아홉은 칸이 바뀔 때마다 스프링으로 출렁 · 수마다 「준비 → 순간 → 따라감」 그림 (새 자세 그림이 없으면 옛 네 자세로 대신) ·
 * 장수가 몸 뒤에 서도 몸을 옅게 하지 않는다(판이 장수를 하늘빛 실루엣으로 한 번 더) · 여우불 띠는 꼬리가 낳은 불 (꼬리 튕김 → 불 솟음 · 기울기 · 빨려 가는 빛).
 * 12-01 낮 (형 「분신술할때 파란색으로 너무 분신이 티나잖아」): 분신은 진짜와 같은 그림·색·짙기·자세 칸·꼬리 출렁임·부채 궤적 (푸른 빛·반투명·깜빡임·머리 위 여우불 없음) ·
 * 단서는 하나 — 분신은 발밑 그림자가 없다(BF.gumiho.illusion.clue · 0 이면 분신도 그림자) · 갈라질 때 세 자리 모두 여우불이 터지고 연기가 핀다(진짜도 같이) ·
 * 진짜가 치는 순간 분신은 연기와 여우불로 흩어진다 (그때 가짜였다는 게 읽힌다) · 붉은 예고는 진짜 앞에만 있다(판 규칙 그대로).
 * 예고 테는 여우불 결(tell-ground fox) · 테를 따라 여우불이 선다.
 */
import { HAEBI_GUMIHO as F, HAEBI_GIANT as G, HAEBI_FX as FX, HAEBI_RUN as C } from '../tune/params.ts'
import type { Point, Shape } from './giant-core.ts'
import { GUMIHO_ART, GUMIHO_GROGGY, GUMIHO_NEW, GUMIHO_SOURCE, GUMIHO_TAIL_ART, GUMIHO_TAIL_BONE, HAVE, gumihoNewPath, type GumihoNewPose, type GumihoPoseArt } from './gumiho-art.ts'
import { GUMIHO_TAILS, gumihoAngle, gumihoSkeleton, gumihoSquash, gumihoWorld, type GumihoFrame, type GumihoHp, type GumihoPoseId, type GumihoSkeleton, type GumihoState, type GumihoTail } from './gumiho.ts'
import { drawImugiThreats } from './imugi-view.ts'
import { drawTellShapes, giantTell, shapePath, tellRimColor } from './tell-fill.ts'
import { rimPoint, type RimPt } from './tell-ground.ts'
import { bossFeelNow, bossFeelLow, noteHeroBehind } from './boss-feel.ts'
import { RAID_BOSS_FEEL as BF } from '../tune/params.ts'

const V = F.view, R = F.rig, K = R.scale, TAU = Math.PI * 2
const point = (x: number, y: number): Point => ({ x, y })
const unit = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => { const t = unit(x); return t * t * (3 - 2 * t) }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const posePiece = (fox: boolean, pose: GumihoPoseId): GumihoPoseArt => `${fox ? 'fox' : 'woman'}-${pose}`
const NONE: ReadonlySet<number> = new Set()
export interface Rect { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }

/** 덧칠한 그림 (부서진 팔 · 환영 빛) — 그림·빛마다 한 번 굽는다 · DOM 이 없으면 원본 */
const tinted = new WeakMap<object, Map<string, CanvasImageSource>>()
function tintOf(img: HTMLImageElement, color: string): CanvasImageSource {
  let m = tinted.get(img); if (!m) { m = new Map(); tinted.set(img, m) }
  const hit = m.get(color); if (hit) return hit
  if (typeof document === 'undefined') return img
  const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height
  const x = c.getContext('2d'); if (!x) return img
  x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height)
  m.set(color, c); return c
}
// ── 12-01 수별 칸 배치 (DESIGN §3 · 준비 → 순간 → 따라감) — 자세 이름 → 그림 · 새 그림이 아직 없으면 옛 네 자세(0 서기 · 1 부채 뒤로 · 2 찌르기 · 3 부채 폄)로 대신 ──
const GB = BF.gumiho
type Look = 'stand' | 'back' | 'thrust' | 'open' | 'gale' | 'veil' | 'crouch' | 'air' | 'land' | 'hit' | 'laugh' | 'raise' | 'tailsweep' | 'gather' | 'burst' | 'slash' | 'clawup' | 'point'
/** 자세 이름 → [여인 새 그림, 반여우 새 그림, 없을 때 옛 자세, 없을 때 세로 몫] */
const LOOKS: Readonly<Record<Look, readonly [GumihoNewPose | null, GumihoNewPose | null, GumihoPoseId, number]>> = {
  stand: [null, null, 0, 1], back: [null, null, 1, 1], thrust: [null, null, 2, 1], open: [null, null, 3, 1],
  gale: ['w1-gale-end', 'f1-gale-end', 3, 1], veil: ['w2-veil', 'f2-veil', 3, 1], crouch: ['w3-crouch', 'f3-crouch', 0, GB.crouch.v], air: ['w4-air', 'f4-air', 0, 1],
  land: ['w5-land', 'f5-land', 0, GB.crouch.v], hit: ['w6-hit', 'f6-hit', 0, 1], laugh: ['w-laugh', null, 0, 1], raise: ['w-raise', null, 1, 1],
  tailsweep: [null, 'f7-tailsweep', 1, 1], gather: [null, 'f8-gather', 0, 1], burst: [null, 'f9-burst', 3, 1], slash: [null, 'f-slash', 2, 1], clawup: [null, 'f-clawup', 3, 1], point: [null, 'f-point', 2, 1],
}
/** 수마다 [준비, 순간(판정 전), 순간(판정 뒤), 따라감] */
const MOVE_LOOKS: Readonly<Record<string, readonly [Look, Look, Look, Look]>> = {
  thrust: ['back', 'thrust', 'thrust', 'stand'],
  gale: ['raise', 'gale', 'gale', 'open'],
  illusion: ['veil', 'thrust', 'thrust', 'stand'],
  sweep: ['crouch', 'tailsweep', 'tailsweep', 'stand'],
  leap: ['crouch', 'air', 'slash', 'land'],
  ninetail: ['gather', 'burst', 'burst', 'open'],
}
const SIM_LOOK: readonly Look[] = ['stand', 'back', 'thrust', 'open']
/** 지금 그릴 자세 이름 — 판 상태(준비·순간·회복·포효·맞음)를 읽기만 한다 */
function lookOf(g: GumihoState, f: GumihoFrame): Look {
  const sim = SIM_LOOK[f.mix < .5 ? f.pose : f.pose2]!
  if (g.stagger > 0) return 'hit'
  if (g.state === 'roar') {
    const k = 1 - g.timer / (g.phase === 2 ? F.transformSeconds : F.roarSeconds)
    if (g.phase === 2) return k < F.motion.transform.fox ? 'laugh' : k < F.motion.transform.fox + (1 - F.motion.transform.fox) * .5 ? 'clawup' : 'point'
    return 'burst'
  }
  const a = g.attack, move = a?.move ?? (g.state === 'recover' ? g.last : null), row = move ? MOVE_LOOKS[move] : undefined
  if (!row) return sim
  if (g.state === 'body' || g.state === 'hold' || g.state === 'tell') return row[0]
  if (g.state === 'strike') return a && g.motion.progress >= a.impactAt ? row[2] : row[1]
  if (g.state === 'recover') return row[3]
  return sim
}
/** 그릴 그림 하나: 경로 · 크기 · 발 · 옷자락 물결의 엉덩이 줄(옛 자세 id) · 세로 몫 · 새 그림인가 */
interface Art { path: string; size: readonly [number, number]; feet: readonly [number, number]; hip: GumihoPoseId; squash: number; fresh: boolean }
const ART: Art = { path: '', size: [1, 1], feet: [0, 0], hip: 0, squash: 1, fresh: false }
function artOf(images: ReadonlyMap<string, HTMLImageElement>, look: Look, fox: boolean): Art {
  const L = LOOKS[look], key = fox ? L[1] : L[0]
  if (key && HAVE.has(key) && images.has(gumihoNewPath(key))) { const m = GUMIHO_NEW[key]; ART.path = gumihoNewPath(key); ART.size = m.size; ART.feet = m.feet; ART.hip = L[2]; ART.squash = 1; ART.fresh = true; return ART }
  const piece = posePiece(fox, L[2]), S = GUMIHO_SOURCE[piece]
  ART.path = GUMIHO_ART[piece]; ART.size = S.size; ART.feet = S.feet!; ART.hip = L[2]; ART.squash = L[3]; ART.fresh = false
  return ART
}
/** 칸이 바뀐 순간 (구미호마다 · 판 자리 번호로) — 즉시 넘김의 변형 · 꼬리 스프링 충격이 이 시각에서 센다 */
const snaps = new Map<number, { path: string; at: number }>()
function snapAge(id: number, path: string): number {
  const now = bossFeelNow(), m = snaps.get(id)
  if (!m) { snaps.set(id, { path, at: -9 }); return 9 }
  if (m.path !== path) { m.path = path; m.at = now }
  return now - m.at
}
/** 자세 그림 하나를 몸 변환(gumihoWorld 와 같은 차례)으로 — 엉덩이 위는 한 장 · 아래 옷자락은 가로 띠로 물결 (발은 그대로) */
function poseImage(ctx: CanvasRenderingContext2D, src: CanvasImageSource, art: Art, f: GumihoFrame, t: number, snap: number) {
  const [fx, fy] = art.feet, [w, h] = art.size, Y = V.sway, n = Y.strips, pose = art.hip
  const top = Math.max(1, Math.min(fy - 1, Math.round(fy + R.poses[pose].hip[1]))), span = fy - top
  // 칸이 바뀐 순간: snap 초 동안 공격 쪽으로 밀리고 가로로 늘었다 돌아온다
  const sk = snap < GB.snap.v ? 1 - snap / GB.snap.v : 0
  ctx.save()
  ctx.translate(f.x + f.facing * GB.snapPush.v * sk, f.y - f.lift); ctx.scale(f.facing * gumihoSquash(f) * (1 + (GB.snapStretch.v - 1) * sk), 1)
  // 새 그림은 그 자체가 자세라 판의 웅크림·기울임을 덧대지 않는다
  if (art.fresh) ctx.scale(K, K)
  else { ctx.transform(1, 0, -f.lean, 1, 0, 0); ctx.scale(K, K * (1 - f.crouch * R.crouch) * art.squash) }
  const lean = Math.sin(t * TAU * Y.hz * .7) * Y.amp * Y.upper / K
  ctx.drawImage(src, 0, 0, w, top + 1, -fx + lean, -fy, w, top + 1)
  for (let k = 0; k < n; k++) {
    const y0 = Math.floor(top + span * k / n), y1 = k === n - 1 ? h : Math.ceil(top + span * (k + 1) / n) + 1, v = (k + .5) / n
    const weight = smooth((v - Y.from) / (Y.peak - Y.from)) * (1 - smooth((v - Y.to) / (1 - Y.to))), near = 1 - smooth(v / Y.from)
    const dx = Math.sin(t * TAU * Y.hz - v * Y.wave * TAU) * Y.amp / K * weight + lean * near
    ctx.drawImage(src, 0, y0, w, y1 - y0, -fx + dx, y0 - fy, w, y1 - y0)
  }
  ctx.restore()
}
/**
 * 몸 — 12-01 반투명 섞기 없음: 지금 칸 하나를 바로 (여인↔반여우도 반을 넘는 순간 바뀐다 · 그 순간은 변신의 흰 빛이 덮는다).
 * look 이 있으면 수별 칸 배치표의 그림 · 없으면(환영·쓰러짐) 판의 자세 그대로.
 */
function drawBody(ctx: CanvasRenderingContext2D, images: ReadonlyMap<string, HTMLImageElement>, f: GumihoFrame, t: number, tint: string | null, look: Look | null, snap: number): boolean {
  const fox = f.fox >= .5, art = artOf(images, look ?? SIM_LOOK[f.mix < .5 ? f.pose : f.pose2]!, fox), i = images.get(art.path)
  if (!i) return false
  poseImage(ctx, tint ? tintOf(i, tint) : i, art, f, t, snap); return true
}
/** 꼬리만 (그로기 동안 몸 뒤에 옅게) */
function drawFigureTails(ctx: CanvasRenderingContext2D, images: ReadonlyMap<string, HTMLImageElement>, f: GumihoFrame, sk: GumihoSkeleton, partHP: Readonly<Record<GumihoHp, number>>) {
  for (let i = GUMIHO_TAILS.length - 1; i >= 0; i--) {
    const tt = sk.tails[i]!, img = images.get(GUMIHO_ART[GUMIHO_TAIL_ART[i]!])
    if (tt.shown <= 0 || partHP[GUMIHO_TAILS[i]!] <= 0 || !img) continue
    drawTail(ctx, img, i, tt, f.facing)
  }
}
/** 꼬리 하나 — 그림의 뿌리→끝 줄을 꼬리 뼈에 맞춘다 (왼쪽을 보면 그 줄을 따라 뒤집는다) */
function drawTail(ctx: CanvasRenderingContext2D, src: CanvasImageSource, i: number, t: GumihoTail, facing: 1 | -1, extra = 0) {
  const bone = GUMIHO_TAIL_BONE[GUMIHO_TAIL_ART[i]!], [bx, by] = bone.base, [tx, ty] = bone.tip, chord = Math.hypot(tx - bx, ty - by)
  if (t.length < 1) return
  const k = t.length / chord
  ctx.save(); ctx.translate(t.base.x, t.base.y); ctx.rotate(t.angle + extra); ctx.scale(1, facing); ctx.rotate(-Math.atan2(ty - by, tx - bx)); ctx.scale(k, k)
  ctx.drawImage(src, -bx, -by); ctx.restore()
}
interface FigureOpts { readonly alpha: number; readonly tint: string | null; readonly partHP: Readonly<Record<GumihoHp, number>>; readonly front: ReadonlySet<number>; readonly t: number; readonly look?: Look | null; readonly snap?: number; readonly sway?: (i: number) => number }
/** 한 몸 (진짜 · 환영 · 쓰러짐이 같이 쓴다) */
function drawFigure(ctx: CanvasRenderingContext2D, images: ReadonlyMap<string, HTMLImageElement>, f: GumihoFrame, sk: GumihoSkeleton, o: FigureOpts): boolean {
  ctx.save(); ctx.globalAlpha *= o.alpha
  try {
    const tail = (i: number) => {
      const tt = sk.tails[i]!, img = images.get(GUMIHO_ART[GUMIHO_TAIL_ART[i]!])
      if (tt.shown <= 0 || o.partHP[GUMIHO_TAILS[i]!] <= 0 || !img) return
      ctx.save(); ctx.globalAlpha *= Math.min(1, tt.shown * 2); drawTail(ctx, o.tint ? tintOf(img, o.tint) : img, i, tt, f.facing, o.sway?.(i) ?? 0); ctx.restore()
    }
    for (let i = GUMIHO_TAILS.length - 1; i >= 0; i--) if (!o.front.has(i)) tail(i)
    const drew = drawBody(ctx, images, f, o.t, o.tint, o.look ?? null, o.snap ?? 9)
    for (const i of o.front) tail(i)
    return drew
  } finally { ctx.restore() }
}
/** 앞에 그릴 꼬리 — 순차쓸기에서 지금 땅을 훑는 꼬리 하나만 (나머지는 늘 몸 뒤 · 몸과 얼굴을 가리지 않게) */
function frontTails(g: GumihoState): ReadonlySet<number> {
  const a = g.attack, o = a?.move === 'sweep' && g.state === 'strike' ? a.hits[a.step]?.owners[0] : null
  return o ? new Set([GUMIHO_TAILS.indexOf(o as typeof GUMIHO_TAILS[number])]) : NONE
}
/** 여우불이 일렁이는 시각 — 그리는 함수가 판 시각(age)으로 맞춘다 (화면 시계가 아니다) */
let clock = 0
/** 불꽃 꼴 — 둥근 밑동에서 혀 셋(가운데 긴 혀 · 양옆 짧은 혀)이 일렁이며 솟는다 (ph 는 일렁임 박자) */
function flame(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ph: number) {
  const main = 2.3 + .5 * Math.sin(ph), left = 1.4 + .35 * Math.sin(ph * 1.7 + 1), right = 1.5 + .35 * Math.sin(ph * 1.3 + 2), bend = Math.sin(ph * .8) * .35
  ctx.beginPath(); ctx.moveTo(x - r * .9, y)
  ctx.quadraticCurveTo(x - r * .95, y - r * .7, x - r * .55 + bend * r * .5, y - r * left)
  ctx.quadraticCurveTo(x - r * .35, y - r * .85, x - r * .2, y - r * .75)
  ctx.quadraticCurveTo(x - r * .3 + bend * r, y - r * 1.6, x + bend * r, y - r * main)
  ctx.quadraticCurveTo(x + r * .25 + bend * r * .5, y - r * 1.3, x + r * .22, y - r * .75)
  ctx.quadraticCurveTo(x + r * .4, y - r * .85, x + r * .6 + bend * r * .5, y - r * right)
  ctx.quadraticCurveTo(x + r * .95, y - r * .7, x + r * .9, y)
  ctx.arc(x, y, r * .9, 0, Math.PI); ctx.fill()
}
/** 여우불 띠의 불꽃 꼴 — 기울기(라디안 · 밑동을 축으로) · 세로 늘림 (drawEnvironment 가 잠깐 바꾸고 되돌린다) */
let wispTilt = 0, wispStretch = 1, wispBase = 0, wispGlow = 1
/** 여우불 한 점 — 옅은 빛무리 · 푸른(또는 보랏) 겉불 · 흰 속불 (더하기 빛 · 혀가 일렁인다) */
function wisp(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number, violet = false) {
  if (alpha <= .01 || r <= .5) return
  const ph = clock * 9 + x * .07 + y * .05, glow = violet ? V.fire.violet : V.fire.glow
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = glow
  if (wispTilt || wispStretch !== 1) { ctx.translate(x, y); ctx.rotate(wispTilt); ctx.scale(1, wispStretch); ctx.translate(-x, -y) }
  // 막 2·3 띠: 'lighter' 만으로는 밝은 흙 위에서 바랜다 → 밑에 짙은 푸른 불씨 한 겹 (source-over)
  if (wispBase > 0) { const a0 = ctx.globalAlpha; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = GB.band.fireBase; ctx.globalAlpha = a0 * unit(alpha) * wispBase; flame(ctx, x, y, r * 1.1, ph); ctx.globalAlpha = a0; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = glow }
  ctx.globalAlpha *= unit(alpha) * .12 * wispGlow; ctx.beginPath(); ctx.arc(x, y - r * .6, r * 1.8, 0, TAU); ctx.fill()
  ctx.globalAlpha *= 4; flame(ctx, x, y, r, ph)
  ctx.globalAlpha *= 1.5; ctx.fillStyle = V.fire.core; flame(ctx, x, y + r * .2, r * .5, ph + 1.3)
  ctx.restore()
}

/**
 * 원래 그림 크기의 경계 (카메라가 온몸과 꼬리를 담는다) — 그리기만 · 판 상태를 바꾸지 않는다.
 * 등장 중엔 걸어 나와 설 자리로 잰다 (안 보이는 몸 때문에 판이 작아지지 않게).
 */
export function gumihoVisualBounds(g: GumihoState): Rect | null {
  if (g.state === 'dead') return null
  // 꼬리 찌르기·훑기로 잠깐 틀고 늘어난 꼬리는 재지 않는다 (카메라는 싸움 내내 가장 작은 배율을 지켜 한 번 멀어지면 돌아오지 않는다)
  const base = g.pose.frame, f: GumihoFrame = { ...base, ...(g.state === 'entry' ? { y: g.motion.from.y, fade: 1 } : {}), lift: 0, raise: base.raise.map(() => 0), reach: base.reach.map(() => 1) }, pts: Point[] = []
  const pose = f.mix < .5 ? f.pose : f.pose2, S = GUMIHO_SOURCE[posePiece(f.fox >= .5, pose)], [fx, fy] = S.feet!, [w, h] = S.size
  for (const [u, v] of [[0, 0], [w, 0], [w, h], [0, h]] as const) pts.push(gumihoWorld(f, point((u - fx) * K, (v - fy) * K)))
  const sk = gumihoSkeleton(f)
  sk.tails.forEach((t, i) => { if (t.shown <= 0 || g.partHP[GUMIHO_TAILS[i]!] <= 0) return; const r = t.length * .35; for (const p of [t.base, t.tip]) pts.push(point(p.x - r, p.y - r), point(p.x + r, p.y + r)) })
  return { left: Math.min(...pts.map(p => p.x)), top: Math.min(...pts.map(p => p.y)), right: Math.max(...pts.map(p => p.x)), bottom: Math.max(...pts.map(p => p.y)) }
}
export interface GumihoViewOptions { readonly heroX: number; readonly heroY: number; readonly daze?: number }
/** 그로기 칸 그림 — 처음 쓸 때 한 번 받는다(없거나 아직 안 왔으면 옛 자세로 그린다) · 판 상태는 읽기만 */
const groggyImg = new Map<string, HTMLImageElement>()
function groggyArt(path: string): HTMLImageElement | null {
  if (typeof document === 'undefined') return null
  let img = groggyImg.get(path)
  if (!img) { img = new Image(); img.src = (import.meta.env?.BASE_URL ?? '/') + 'realm/' + path; groggyImg.set(path, img) }
  return img.complete && img.naturalWidth > 0 ? img : null
}
/** 그로기가 시작된 판 시각 — 구미호마다 (그로기가 끝나면 지운다) */
const groggyAt = new WeakMap<GumihoState, { at: number; big: boolean }>()
/** 그로기 동작 칸: 휘청 → 주저앉음(한 번) → 땅 짚고 숨(되풀이) · 큰 부위(머리·팔)가 깨졌으면 옷이 찢긴 판 · 그렸으면 true */
function drawGroggyBody(ctx: CanvasRenderingContext2D, g: GumihoState, f: GumihoFrame, daze: number): boolean {
  if (daze <= 0) { groggyAt.delete(g); return false }
  if (!groggyAt.has(g)) groggyAt.set(g, { at: g.age, big: daze >= V.groggy.minDaze })   // 도끼 멈칫(.25초)·작은 부위 휘청은 옛 자세 그대로
  const G0 = groggyAt.get(g)!
  if (!G0.big) return false
  const torn = g.partHP['head'] <= 0 || g.partHP['fan-arm'] <= 0 || g.partHP['claw-arm'] <= 0
  const A = torn ? GUMIHO_GROGGY.torn : GUMIHO_GROGGY.intact, img = groggyArt(A.path)
  if (!img) return false
  const T = V.groggy, age = g.age - G0.at
  const frame = age < 4 * T.fall ? Math.floor(age / T.fall) : 4 + Math.floor((age - 4 * T.fall) / T.breath) % 4
  const feet = gumihoWorld(f, { x: 0, y: 0 } as Point)
  ctx.save(); ctx.translate(feet.x, feet.y); ctx.scale(K * f.facing, K)
  ctx.drawImage(img, frame * A.cell[0], 0, A.cell[0], A.cell[1], -A.feet[0], -A.feet[1], A.cell[0], A.cell[1])
  ctx.restore(); return true
}
/** 몸 — 환영 둘(있으면) · 진짜(장수가 몸 뒤에 서면 옅게) · 변신 빛 · 부서짐 · 부위 체력 */
export function drawGumiho(ctx: CanvasRenderingContext2D, images: ReadonlyMap<string, HTMLImageElement>, g: GumihoState, o: GumihoViewOptions): boolean {
  if (g.state === 'dead') return false
  clock = g.age
  const f = g.pose.frame, b = gumihoVisualBounds(g), behind = !!b && o.heroY < f.y - V.behindPad && o.heroX > b.left && o.heroX < b.right && o.heroY > b.top
  // 12-01 몸을 옅게 하지 않는다 — 다 그린 뒤 판이 장수를 하늘빛 실루엣으로 한 번 더 (boss-feel.ts)
  if (behind) noteHeroBehind()
  const look = lookOf(g, f), art = artOf(images, look, f.fox >= .5), snap = snapAge(g.pose.ownerId, art.path)
  drawIllusions(ctx, images, g, look, snap)
  drawGhostTail(ctx, images, g)
  drawChange(ctx, g, false)
  let drew = true
  if (f.fade > .01) {
    ctx.save(); ctx.globalAlpha *= f.fade
    // 11-23 형 「그로기 때 그로기 모습이 아니다」: 그로기 동안은 동작 칸(gm_groggy) · 꼬리는 옅게 뒤에
    const dazed = (o.daze ?? 0) > 0
    if (!dazed) groggyAt.delete(g)
    const groggy = dazed && drawGroggyBody(ctx, g, f, o.daze!)
    if (groggy) { ctx.save(); ctx.globalAlpha *= V.groggy.tailAlpha; drawFigureTails(ctx, images, f, g.pose.sk, g.partHP); ctx.restore() }
    else { drew = drawFigure(ctx, images, f, g.pose.sk, { alpha: 1, tint: null, partHP: g.partHP, front: frontTails(g), t: g.age, look, snap, sway: i => tailSway(g, i, snap) }); drawTrail(ctx, g, snap) }
    // 11-23 형 「구미호 상체에 검게 그림자」: 부서진 팔 둘레를 어둡게 덧칠하던 것(shadeArms)이 가슴·어깨까지 덮었다 → 뺌 · 부위 파괴는 글자·그로기 별·(옷 찢김 그림 86)으로
    ctx.restore()
  }
  drawChange(ctx, g, true)
  drawBreaks(ctx, images, g)
  drawPartBars(ctx, g)
  { const a = g.attack, now = illusionNow(g); if (a?.spots && a.spotFacing && a.real !== undefined && now.show > 0) a.spots.forEach((s, i) => { if (i !== a.real) drawPartBars(ctx, g, { x: s.x, y: s.y, m: a.spotFacing![i]! * f.facing }) }) }
  return drew
}
/** 꼬리 하나의 더 도는 각 — 칸이 바뀔 때 ±tailKick 충격 스프링 (꼬리마다 tailLag 늦게) + 여우불 띠가 물기 직전 바깥으로 튕김 */
function tailSway(g: GumihoState, i: number, snap: number): number {
  const tau = snap - i * GB.tailLag.v
  let a = tau > 0 && tau < 2 ? -g.pose.facing * GB.tailKick.v * Math.exp(-GB.tailDamp.v * tau) * Math.sin(Math.PI * 2 * GB.tailHz.v * tau) : 0
  const flick = bandFlick(g)
  if (flick > 0) { const tt = g.pose.sk.tails[i]!, mid = g.pose.sk.tails[4]!; a += Math.sign(Math.sin(tt.angle - mid.angle) || (i - 4) || 1) * GB.band.flickAngle.v * flick }
  return a
}
/** 부채·소매 끝 궤적 — 칸이 바뀐 순간 trailLife 초 동안 호를 따라 낱 입자 trail 개 */
function drawTrail(ctx: CanvasRenderingContext2D, g: GumihoState, snap: number) {
  if (snap >= GB.trailLife.v) return
  const u = snap / GB.trailLife.v, tip = g.pose.sk.fanTip, n = bossFeelLow() ? Math.ceil(GB.trail.v / 2) : GB.trail.v, f = g.pose.facing, r = GB.trailR.v, a0 = f > 0 ? -Math.PI * .5 : -Math.PI * .5
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = GB.trailColor
  for (let k = 0; k < n; k++) {
    const v = k / Math.max(1, n - 1), a = a0 - f * (GB.trailArc.v * (v - .5)) + f * u * .6, x = tip.x - f * r * .4 + Math.cos(a) * r * f, y = tip.y + r * .3 + Math.sin(a) * r * .55
    ctx.globalAlpha = (1 - u) * (.35 + .65 * v); ctx.beginPath(); ctx.arc(x, y, 1.5 + 2.5 * v * (1 - u), 0, TAU); ctx.fill()
  }
  ctx.restore()
}
// ── 분신 (12-01 낮 형 「파란색으로 너무 분신이 티나잖아 · 분신 의미가 없지」) ──
// 분신은 진짜와 같은 그림·색·짙기 · 같은 자세 칸(look) · 같은 꼬리 출렁임 · 같은 부채 궤적 · 같은 부위 체력 막대. 맞지도 때리지도 않는다(판 규칙 그대로).
// 단서 하나: 분신은 발밑 그림자가 없다 (GI.clue · 0 이면 분신도 그림자). 갈라짐·흩어짐만 분명히.
const GI = GB.illusion
const hsh = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }
/** 진짜가 친 순간의 분신 자리 (구미호마다 · 수마다 한 번) — 수가 끝난 뒤에도 pop 초 동안 흩어지는 그림을 그린다 (그림 전용 기억 · 판은 읽기만) */
interface Pop { seq: number; at: number; spots: readonly Point[]; facing: readonly (1 | -1)[]; real: number; frame: GumihoFrame; look: Look }
const pops = new WeakMap<GumihoState, Pop>()
const NOW = { show: 0, since: 9 }
/** 분신이 지금 서 있는 짙기(0~1 · 진짜가 사라졌다 나타나는 fade 와 같은 곡선) · 갈라진 지 몇 초(몸 예고 동안만 · 아니면 9) */
function illusionNow(g: GumihoState): typeof NOW {
  const a = g.attack, q = F.moves.illusion
  NOW.show = 0; NOW.since = 9
  if (!a || a.move !== 'illusion' || !a.spots || !a.spotFacing || a.real === undefined) return NOW
  if (g.state === 'body') { const p = 1 - g.timer / (a.windup.body || 1); NOW.show = unit((p - q.blinkAt) / q.blinkFade); NOW.since = (p - q.blinkAt) * a.windup.body }
  else if (g.state === 'hold' || g.state === 'tell') NOW.show = 1
  else if (g.state === 'strike') NOW.show = g.motion.progress >= a.impactAt ? 0 : 1
  return NOW
}
/** 분신 하나 — 진짜와 같은 그리기(몸·꼬리·부채 궤적) · 자리와 얼굴 방향만 다르다 */
function drawDecoy(ctx: CanvasRenderingContext2D, images: ReadonlyMap<string, HTMLImageElement>, g: GumihoState, f: GumihoFrame, spot: Point, facing: 1 | -1, alpha: number, look: Look, snap: number, rise: number) {
  const fi: GumihoFrame = { ...f, x: spot.x, y: spot.y - rise, facing, fade: 1 }, m = facing * f.facing
  ctx.save(); ctx.globalAlpha *= alpha
  drawFigure(ctx, images, fi, gumihoSkeleton(fi), { alpha: 1, tint: null, partHP: g.partHP, front: frontTails(g), t: g.age, look, snap, sway: i => tailSway(g, i, snap) })
  ctx.translate(spot.x, spot.y - rise); ctx.scale(m, 1); ctx.translate(-f.x, -f.y); drawTrail(ctx, g, snap)
  ctx.restore()
}
/** 연기 덩이 n 개 (몸 둘레 · 커지며 옅어진다) — 갈라짐·흩어짐이 같이 쓴다 */
function smoke(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, u: number, seed: number, n: number, alpha: number) {
  if (alpha <= 0 || n <= 0) return
  ctx.save(); ctx.fillStyle = GI.smokeColor
  for (let j = 0; j < n; j++) {
    const px = x + (hsh(j, seed) - .5) * w, py = y - hsh(seed, j + 3) * h - u * 30 * (.5 + hsh(j, 9)), r = GI.smokeR.v * (.35 + .65 * smooth(u)) * (.6 + .7 * hsh(j + 5, seed))
    ctx.globalAlpha = alpha * GI.smokeAlpha.v * (1 - u) * .5; ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill()
    ctx.globalAlpha = alpha * GI.smokeAlpha.v * (1 - u); ctx.beginPath(); ctx.arc(px + r * .15, py - r * .1, r * .62, 0, TAU); ctx.fill()
  }
  ctx.restore()
}
/** 분신 · 갈라짐 · 흩어짐 (진짜를 그리기 전에) */
function drawIllusions(ctx: CanvasRenderingContext2D, images: ReadonlyMap<string, HTMLImageElement>, g: GumihoState, look: Look, snap: number) {
  const a = g.attack, f = g.pose.frame, b = gumihoVisualBounds(g), h = b ? Math.max(120, f.y - b.top) : 400, w = h * .55
  if (a && a.move === 'illusion' && a.spots && a.spotFacing && a.real !== undefined) {
    const now = illusionNow(g), low = bossFeelLow()
    if (g.state === 'strike' && g.motion.progress >= a.impactAt && pops.get(g)?.seq !== a.seq) pops.set(g, { seq: a.seq, at: g.age - (g.motion.progress - a.impactAt) * a.strike, spots: a.spots, facing: a.spotFacing, real: a.real, frame: f, look })
    // 갈라질 때: 세 자리 모두(진짜 자리도) 여우불이 퍼지고 연기가 핀다 — 어느 쪽이 진짜인지 알려 주지 않는다
    if (now.since >= 0 && now.since < GI.split.v) {
      const u = now.since / GI.split.v, n = low ? Math.ceil(GI.splitWisps.v / 2) : GI.splitWisps.v
      a.spots.forEach((s, i) => {
        smoke(ctx, s.x, s.y, w, h * .9, u, 11 + i, low ? Math.ceil(GI.smoke.v / 2) : GI.smoke.v, 1)
        for (let k = 0; k < n; k++) { const th = k * TAU / n + i, d = 30 + GI.splitR.v * smooth(u); wisp(ctx, s.x + Math.cos(th) * d, s.y - h * .45 + Math.sin(th) * d * .8, V.fire.size * (1 - u * .5), 1 - u, k % 3 === 0) }
      })
    }
    if (now.show > 0) a.spots.forEach((spot, i) => { if (i !== a.real) drawDecoy(ctx, images, g, f, spot, a.spotFacing![i]!, now.show, look, snap, 0) })
  }
  // 흩어짐: 진짜가 친 순간부터 pop 초 — 몸이 떠오르며 옅어지고 연기와 여우불로 흩어진다
  const p = pops.get(g); if (!p) return
  const u = (g.age - p.at) / GI.pop.v
  if (u >= 1) { pops.delete(g); return }
  if (u < 0) return
  const low = bossFeelLow(), n = low ? Math.ceil(GI.popWisps.v / 2) : GI.popWisps.v
  p.spots.forEach((s, i) => {
    if (i === p.real) return
    const k = smooth(u * 1.6)
    if (k < 1) drawDecoy(ctx, images, g, p.frame, s, p.facing[i]!, 1 - k, p.look, 9, GI.popRise.v * u)
    smoke(ctx, s.x, s.y, w, h, u, 31 + i, low ? Math.ceil(GI.smoke.v / 2) : GI.smoke.v, 1)
    for (let j = 0; j < n; j++) { const th = j * TAU / n + i * .7, d = 20 + GI.splitR.v * .9 * smooth(u), x = s.x + Math.cos(th) * d * .8, y = s.y - h * (.25 + .6 * hsh(j, i)) + Math.sin(th) * d * .5 - u * 70; wisp(ctx, x, y, V.fire.size * (1 - u * .6), 1 - u, j % 3 === 0) }
  })
}
/** 분신의 발밑 그림자 — 단서를 끈 때(GI.clue 0)만 · 진짜와 같은 타원 */
function drawDecoyShadows(ctx: CanvasRenderingContext2D, g: GumihoState) {
  if (GI.clue.v >= 1) return
  const a = g.attack, S = V.shadow, now = illusionNow(g), p = pops.get(g)
  const one = (s: Point, alpha: number) => { if (alpha <= 0) return; ctx.save(); ctx.globalAlpha = S.alpha * alpha; ctx.fillStyle = '#0b1014'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 4, S.width, S.height, 0, 0, TAU); ctx.fill(); ctx.restore() }
  if (a && a.spots && a.real !== undefined && now.show > 0) a.spots.forEach((s, i) => { if (i !== a.real) one(s, now.show) })
  if (p) { const u = (g.age - p.at) / GI.pop.v; if (u >= 0 && u < 1) p.spots.forEach((s, i) => { if (i !== p.real) one(s, 1 - smooth(u * 1.6)) }) }
}
/** 막 1 환영 예고의 꼬리 그림자 — 몸을 낮추는 동안 등 뒤로 꼬리 하나가 비쳐 감긴다 (그림만 · 판정 없음) */
function drawGhostTail(ctx: CanvasRenderingContext2D, images: ReadonlyMap<string, HTMLImageElement>, g: GumihoState) {
  const a = g.attack
  // 12-01 낮: 갈라지는 순간(blinkAt)까지만 — 그 뒤에도 진짜에만 푸른 꼬리가 남으면 분신과 진짜가 한눈에 갈린다
  if (!a || a.move !== 'illusion' || g.phase !== 1 || g.state !== 'body') return
  const img = images.get(GUMIHO_ART['tail-5']); if (!img) return
  const f = g.pose.frame, sk = gumihoSkeleton({ ...f, tails: GUMIHO_TAILS.length }), u = 1 - g.timer / (a.windup.body || 1), q = F.moves.illusion
  if (u >= q.blinkAt) return
  const base = sk.tails[4]!, angle = gumihoAngle(f.facing, R.tails.rest[4]! + V.ghostTail.coil * (1 - u) + Math.sin(g.age * TAU * .8) * .15), length = R.tails.length[4]! * (.55 + .45 * u)
  ctx.save(); ctx.globalAlpha *= V.ghostTail.alpha * smooth(u * 2) * f.fade
  drawTail(ctx, tintOf(img, V.illusion.tint), 4, { base: base.base, tip: point(base.base.x + Math.cos(angle) * length, base.base.y + Math.sin(angle) * length), angle, length, shown: 1 }, f.facing)
  ctx.restore()
}
/** 변신(막 2)·웃음(막 3) — 여우불이 몸 뒤를 돌고(front=false) · 반여우가 되는 순간 흰 빛 · 꼬리가 나올 때마다 여우불이 터진다(front=true) */
function drawChange(ctx: CanvasRenderingContext2D, g: GumihoState, front: boolean) {
  if (g.state !== 'roar') return
  const total = g.phase === 2 ? F.transformSeconds : F.roarSeconds, k = 1 - g.timer / total, sk = g.pose.sk, c = point((sk.hip.x + sk.neck.x) / 2, (sk.hip.y + sk.neck.y) / 2), T = F.motion.transform
  const O = V.orbit
  if (!front) { for (let i = 0; i < O.count; i++) { const a = i * TAU / O.count + g.age * O.speed, r = O.radius + O.wobble * Math.sin(g.age * 3 + i); wisp(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * .6, V.fire.size, Math.sin(Math.PI * k) * .9, i % 3 === 0) } return }
  if (g.phase !== 2) return
  const flash = Math.sin(Math.PI * unit((k - T.fox) / T.foxSpan))
  if (flash > 0) {
    // 몸 가운데서 번지는 흰 빛 (가장자리는 투명하게 · 잠깐만)
    const r = V.flashRadius * (1 + flash * .3), glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r)
    glow.addColorStop(0, V.fire.core); glow.addColorStop(.45, V.fire.glow); glow.addColorStop(1, 'rgba(143,211,255,0)')
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = V.flash * flash; ctx.fillStyle = glow; ctx.beginPath(); ctx.ellipse(c.x, c.y, r * .75, r, 0, 0, TAU); ctx.fill(); ctx.restore()
  }
  sk.tails.forEach(t => { if (t.shown > 0 && t.shown < 1) wisp(ctx, t.tip.x, t.tip.y, V.fire.size * (1 + 2 * t.shown), 1 - t.shown) })
}
/** 부서진 순간 — 여우불 고리 · 끊긴 꼬리는 떨어지며 사라진다 */
function drawBreaks(ctx: CanvasRenderingContext2D, images: ReadonlyMap<string, HTMLImageElement>, g: GumihoState) {
  for (const [key, at] of Object.entries(g.brokenAt) as [GumihoHp, number][]) {
    const dt = g.age - at; if (dt < 0) continue
    const i = GUMIHO_TAILS.indexOf(key as typeof GUMIHO_TAILS[number]), part = g.pose.parts.find(p => p.id === key); if (!part) continue
    const c = part.collider.kind === 'ellipse' ? part.collider.center : point((part.start.x + part.end.x) / 2, (part.start.y + part.end.y) / 2)
    if (dt < V.breakLife) {
      const u = dt / V.breakLife, r = V.breakSize * (.3 + u)
      ctx.save(); ctx.globalAlpha = 1 - u; ctx.strokeStyle = V.fire.glow; ctx.lineWidth = 6 * (1 - u) + 1; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.stroke(); ctx.restore()
      for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + at; wisp(ctx, c.x + Math.cos(a) * r * (.6 + .5 * u), c.y + Math.sin(a) * r * (.6 + .5 * u), 6 * (1 - u) + 2, 1 - u, k % 2 === 0) }
    }
    if (i >= 0 && dt < V.dropLife) {
      const img = images.get(GUMIHO_ART[GUMIHO_TAIL_ART[i]!]), t = g.pose.sk.tails[i]!; if (!img || t.length < 1) continue
      const u = dt / V.dropLife
      ctx.save(); ctx.globalAlpha = 1 - u * u; ctx.translate(0, u * u * V.dropFall)
      drawTail(ctx, img, i, { ...t, angle: t.angle + u * V.dropSpin * -g.pose.facing }, g.pose.facing); ctx.restore()
    }
  }
}
/** 부위 체력 — 깎였지만 아직 남은 부위 곁에만 (화면 글 없음) */
// 12-01 낮: 분신 자리에도 같은 막대 (at: 그 자리 · m 얼굴 방향이 다르면 -1 로 좌우를 뒤집은 자리) — 진짜에만 막대가 뜨면 그것이 단서가 된다
function drawPartBars(ctx: CanvasRenderingContext2D, g: GumihoState, at?: { x: number; y: number; m: number }) {
  const v = G.view, f = g.pose.frame
  ctx.save()
  for (const key of Object.keys(g.partHP) as GumihoHp[]) {
    const hp = g.partHP[key], max = g.partMax[key]; if (!(max > 0 && hp > 0 && hp < max)) continue
    const part = g.pose.parts.find(p => p.id === key && p.visible); if (!part) continue
    const c = part.collider.kind === 'ellipse' ? point(part.collider.center.x, part.collider.center.y - part.collider.ry) : point((part.start.x + part.end.x) / 2, Math.min(part.start.y, part.end.y))
    const x = (at ? at.x + (c.x - f.x) * at.m : c.x) - v.partHpWidth / 2, y = (at ? at.y + c.y - f.y : c.y) - v.partHpLift - v.partHpHeight
    ctx.fillStyle = FX.foe.rimDark; ctx.fillRect(x, y, v.partHpWidth, v.partHpHeight); ctx.fillStyle = FX.own.rim; ctx.fillRect(x, y, v.partHpWidth * hp / max, v.partHpHeight)
  }
  ctx.restore()
}
/**
 * 쓰러짐 (승리 막 내림 동안 · 판은 이미 끝났다) — 무릎 꿇듯 주저앉고 꼬리가 늘어지며 여우불로 흩어진다.
 * 판 상태는 읽기만: 마지막 자세에서 그림용 자세를 새로 만든다.
 */
export function drawGumihoFall(ctx: CanvasRenderingContext2D, images: ReadonlyMap<string, HTMLImageElement>, g: GumihoState, elapsed: number): void {
  const u = unit(elapsed / V.fallSeconds); if (u >= 1) return
  clock = g.age + elapsed
  const c = g.pose.frame, k = 1 - (1 - u) * (1 - u), Fl = V.fall
  const f: GumihoFrame = { ...c, crouch: lerp(c.crouch, Fl.crouch, k), lean: c.lean + Fl.lean * k, lift: 0, fade: 1, turn: 0, raise: c.raise.map(v => v + Fl.droop * k), reach: c.reach.map(v => v * (1 - .4 * k)) }
  const alpha = u < V.fallHold ? 1 : 1 - (u - V.fallHold) / (1 - V.fallHold), sk = gumihoSkeleton(f)
  // 발을 축으로 등 쪽으로 기울며 땅으로 가라앉는다
  ctx.save(); ctx.translate(f.x, f.y + Fl.sink * k); ctx.rotate(-f.facing * Fl.tilt * k); ctx.translate(-f.x, -f.y)
  drawFigure(ctx, images, f, sk, { alpha, tint: null, partHP: g.partHP, front: NONE, t: g.age })
  ctx.restore()
  for (let i = 0; i < 12; i++) { const s = (i * .37 + u * 1.3) % 1, x = f.x + Math.sin(i * 2.3) * 110, y = f.y - 40 - s * 380; wisp(ctx, x, y, V.fire.size * (1 - s * .5), (1 - s) * unit(u * 3) * (1 - u), i % 3 === 0) }
}
/** 땅을 울린 뒤 (도약 착지) — 흙먼지 고리와 튀는 잎 */
function burst(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, size: number) {
  if (u < 0 || u >= 1) return
  const r = size * (.35 + .9 * u)
  ctx.save(); ctx.globalAlpha = (1 - u) * .8; ctx.strokeStyle = '#d9caa4'; ctx.fillStyle = '#7a9a52'; ctx.lineWidth = 2 + 8 * (1 - u)
  ctx.beginPath(); ctx.ellipse(x, y, r, r * .38, 0, 0, TAU); ctx.stroke()
  for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + .3, d = r * (.7 + .25 * Math.sin(i * 3.1)), h = size * .5 * Math.sin(Math.PI * u) * (.6 + .4 * Math.cos(i * 1.7)); ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * .38 - h, 5 * (1 - u) + 2, 3, a, 0, TAU); ctx.fill() }
  ctx.restore()
}
/** 땅에 붙은 것 — 발밑 그림자(진짜만 · 환영엔 없다) · 등장 때 모이는 여우불 · 부채를 펴는 여우불 고리 · 도약 착지 */
export function drawGumihoGround(ctx: CanvasRenderingContext2D, _images: ReadonlyMap<string, HTMLImageElement>, g: GumihoState): void {
  if (g.state === 'dead') return
  clock = g.age
  const f = g.pose.frame, S = V.shadow, a = g.attack
  // 12-01 도약: 그림자가 고도에 반비례해 작고 옅어진다 (떠 있는 높이가 읽히게)
  const high = 1 / (1 + Math.max(0, f.lift) * GB.shadowLift.v)
  ctx.save(); ctx.globalAlpha = S.alpha * f.fade * high; ctx.fillStyle = '#0b1014'
  ctx.beginPath(); ctx.ellipse(f.x, f.y + 4, S.width * high, S.height * high, 0, 0, TAU); ctx.fill(); ctx.restore()
  drawDecoyShadows(ctx, g)
  if (g.state === 'entry') {
    const k = 1 - g.timer / F.entrySeconds, E = F.motion.entry, n = V.entry.wisps, from = g.motion.from, cx = from.x, cy = from.y - E.rise - 200 * K
    const gather = unit(k / E.step), out = 1 - unit((k - E.step) / (1 - E.step) * 2)
    for (let i = 0; i < n; i++) { const th = i * TAU / n + gather * 2.2, r = V.entry.radius * (1 - smooth(gather)) + 30; wisp(ctx, cx + Math.cos(th) * r, cy + Math.sin(th) * r * .7 - Math.sin(g.age * 3 + i) * 6, V.fire.size * (.6 + .4 * Math.abs(Math.sin(i * 1.7))), unit(k * 4) * out, i % 4 === 0) }
    if (k >= E.open) { const u = (k - E.open) / (1 - E.open), sk = g.pose.sk; for (let i = 0; i < 14; i++) { const th = i * TAU / 14, r = 50 + u * 230; wisp(ctx, sk.fanTip.x + Math.cos(th) * r, sk.fanTip.y + Math.sin(th) * r * .6, V.fire.size * (1 - u * .5), 1 - u, i % 2 === 0) } }
  }
  const leapt = a?.move === 'leap' && g.state === 'strike' ? (g.motion.progress - a.impactAt) * a.strike : g.state === 'recover' && g.last === 'leap' ? (1 - F.moves.leap.impactAt) * F.moves.leap.strike + g.motion.recoverSeconds - g.timer : -1
  if (leapt >= 0) burst(ctx, f.x, f.y, leapt / V.land.life, V.land.size)
}
/** 여우불 띠가 물기 직전 꼬리 튕김 (0~1) — 판의 1초 박자(nextHit · 없으면 띠가 선 때부터)를 읽기만 · 막 2·3 */
function bandFlick(g: GumihoState): number {
  const e = g.environment; if (e.phase < 2 || !e.active) return 0
  const left = bandLeft(g), w = GB.band.flick.v
  return left > 0 && left <= w ? Math.sin(Math.PI * (1 - left / w) * .5) : 0
}
/** 다음 물기까지 남은 초 · 막 물고 지난 초 (박자는 판의 environmentEvery) */
function bandLeft(g: GumihoState) { const e = g.environment, every = G.environmentEvery, anchor = e.nextHit > 0 ? e.nextHit : G.environmentTell; return ((anchor - e.age) % every + every) % every }
function bandSince(g: GumihoState) { const e = g.environment, every = G.environmentEvery, anchor = e.nextHit > 0 ? e.nextHit : G.environmentTell; return ((e.age - anchor) % every + every) % every }
/** 띠 위 불 자리 (모양마다 고르게 · 그림 전용) */
function bandSpot(s: Shape, v: number): Point | null {
  if (s.kind === 'arc') { const a = s.angle - s.halfAngle + v * s.halfAngle * 2, r = (s.inner + s.outer) / 2; return point(s.center.x + Math.cos(a) * r, s.center.y + Math.sin(a) * r) }
  if (s.kind === 'line') return point(lerp(s.from.x, s.to.x, v), lerp(s.from.y, s.to.y, v))
  if (s.kind === 'box') return point(s.center.x, s.center.y - s.halfY + v * s.halfY * 2)
  if (s.kind === 'union') { const n = s.shapes.length; if (!n) return null; const k = Math.min(n - 1, Math.floor(v * n)); return bandSpot(s.shapes[k]!, v * n - k) }
  return null
}
const allSpot = (g: GumihoState, v: number) => { const sh = g.environment.shapes, n = sh.length; if (!n) return null; const k = Math.min(n - 1, Math.floor(v * n)); return bandSpot(sh[k]!, v * n - k) }
/** 막 2·3 첫 점화: 꼬리 끝 아홉 → 포물선 → 띠에 꽂힘 (판의 띠 예고 초 끝 igniteFly 초 동안) · 꽂힌 자리 불꽃 */
function drawIgnite(ctx: CanvasRenderingContext2D, g: GumihoState) {
  const e = g.environment, B = GB.band, fly = B.igniteFly.v, k = (e.age - (G.environmentTell - fly)) / fly
  if (e.phase < 2 || k < 0 || k > 1.6) return
  const tails = g.pose.sk.tails
  wispBase = B.fireBaseAlpha.v   // 밝은 흙 위에서 불덩이가 바래지 않게 (띠 불과 같은 푸른 불씨)
  for (let i = 0; i < 9; i++) {
    const to = allSpot(g, (i + .5) / 9); if (!to) continue
    const t = tails[i], from = t && t.shown > 0 ? t.tip : g.pose.sk.hip
    if (k <= 1) { const u = k * k * (3 - 2 * k), x = lerp(from.x, to.x, u), y = lerp(from.y, to.y, u) - Math.sin(Math.PI * u) * B.igniteArc.v; wisp(ctx, x, y, B.igniteSize.v, 1, i % 3 === 0) }
    else { const u = (k - 1) / .6; for (let j = 0; j < B.igniteSparks.v; j++) { const a = j * TAU / B.igniteSparks.v + i, d = 6 + 30 * u; wisp(ctx, to.x + Math.cos(a) * d, to.y + Math.sin(a) * d * .5 - 10 * u, 3 * (1 - u) + 1, 1 - u, j % 2 === 0) } }
  }
  wispBase = 0
}
/** 환경 결 — 숲바람 띠엔 잎 · 꼬리 호와 꼬리선엔 여우불 (판 시각으로 몇 개만 · 판정은 붉은 모양 그대로) */
function drawEnvironment(ctx: CanvasRenderingContext2D, g: GumihoState) {
  const e = g.environment, fox = e.phase >= 2, on = e.active ? 1 : fox ? 0 : unit(e.age / G.environmentTell) * .5
  if (fox) drawIgnite(ctx, g)
  if (on <= 0) return
  // 막 2·3: 불꽃이 보스 쪽으로 기울고 · 물 때 세로로 솟고 · 보스가 다른 수를 치는 동안은 옅게 (주의를 공격에)
  const B = GB.band, busy = g.state === 'body' || g.state === 'hold' || g.state === 'tell' || g.state === 'strike', since = fox ? bandSince(g) : 9
  const surge = fox && since < B.surgeLife.v ? 1 + (B.surge.v - 1) * Math.sin(Math.PI * since / B.surgeLife.v) : 1, dim = fox && busy ? B.dim.v : 1, bx = g.pose.frame.x
  ctx.save(); ctx.globalAlpha *= dim
  const leaf = (s: Shape, k: number) => {
    if (s.kind === 'box') { for (let i = 0; i < 9; i++) { const v = (i * .31 + g.age * .35 + k * .5) % 1, x = s.center.x + Math.sin(i * 2.7 + g.age * 2) * s.halfX * .7, y = s.center.y - s.halfY + v * s.halfY * 2; ctx.save(); ctx.globalAlpha = .7 * on; ctx.fillStyle = i % 3 ? '#8fb55a' : '#c9a24a'; ctx.beginPath(); ctx.ellipse(x, y, 7, 3.5, g.age * 3 + i, 0, TAU); ctx.fill(); ctx.restore() } }
    else if (s.kind === 'arc') { for (let i = 0; i < 9; i++) { const a = s.angle - s.halfAngle + ((i / 9 + g.age * .12) % 1) * s.halfAngle * 2, r = (s.inner + s.outer) / 2, x = s.center.x + Math.cos(a) * r; tilt(x); wisp(ctx, x, s.center.y + Math.sin(a) * r, V.fire.size * .8 * fsz, fal * on, i % 3 === 0) } }
    else if (s.kind === 'line') { for (let i = 0; i < 6; i++) { const v = (i / 6 + g.age * .2) % 1, x = lerp(s.from.x, s.to.x, v); tilt(x); wisp(ctx, x, lerp(s.from.y, s.to.y, v), V.fire.size * .7 * fsz, fal * on, i % 2 === 0) } }
    else if (s.kind === 'union') s.shapes.forEach((c, i) => leaf(c, i))
  }
  const tilt = (x: number) => { wispTilt = fox ? Math.sign(bx - x) * B.lean.v : 0; wispStretch = surge }
  const fsz = fox ? B.fireSize.v : 1, fal = fox ? B.fireAlpha.v : .55
  wispBase = fox ? B.fireBaseAlpha.v : 0; wispGlow = 1 + (surge - 1) / Math.max(1e-6, B.surge.v - 1) * B.surgeGlow.v * (fox ? 1 : 0)
  e.shapes.forEach((s, i) => leaf(s, i))
  wispTilt = 0; wispStretch = 1; wispBase = 0; wispGlow = 1
  ctx.restore()
  // 막 2·3: 불에서 moteEvery 초마다 빛 입자 하나가 꼬리 끝으로 빨려 간다 (moteLife 초 비행 · 판 나이로 셈)
  if (fox) {
    const tails = g.pose.sk.tails, every = B.moteEvery.v, life = B.moteLife.v
    for (let k = Math.max(0, Math.floor((e.age - life) / every)); k * every <= e.age; k++) {
      const u = (e.age - k * every) / life; if (u < 0 || u >= 1) continue
      const from = allSpot(g, (k * .618) % 1), t = tails[k % 9]; if (!from || !t || t.shown <= 0) continue
      const w = u * u, x = lerp(from.x, t.tip.x, w), y = lerp(from.y, t.tip.y, w) - Math.sin(Math.PI * u) * 30
      ctx.save(); ctx.globalAlpha = dim * Math.sin(Math.PI * u); ctx.fillStyle = B.fireBase; ctx.beginPath(); ctx.arc(x, y, B.moteSize.v * 1.4, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = V.fire.core; ctx.beginPath(); ctx.arc(x, y, B.moteSize.v, 0, TAU); ctx.fill(); ctx.restore()
    }
  }
}
/** 12-01 낮 예고 테에 선 여우불 — 테를 따라 천천히 돌며 차오를수록 커지고 짙어진다 (밝은 흙 위에서 바래지 않게 밑에 푸른 불씨 한 겹) */
const RP: RimPt = { x: 0, y: 0, nx: 0, ny: 0 }
function drawRimWisps(ctx: CanvasRenderingContext2D, shapes: readonly Shape[], k: number) {
  const n = bossFeelLow() ? Math.ceil(GB.tellWisps.v / 2) : GB.tellWisps.v; if (n <= 0) return
  wispBase = GB.band.fireBaseAlpha.v
  for (const s of shapes) for (let i = 0; i < n; i++) { if (!rimPoint(s, i / n + clock * .05, RP)) continue; wisp(ctx, RP.x - RP.nx * 5, RP.y - RP.ny * 5, V.fire.size * GB.tellWispSize.v * (.75 + .4 * k), .5 + .5 * k, i % 4 === 0) }
  wispBase = 0
}
/** 막 2·3 여우불 띠의 판정 테 — 붉은 채움 없이 2px 테만 (불이 판정을 보인다) · 첫 점화의 불덩이가 꽂힌 뒤에 나타난다 */
function drawBandRim(ctx: CanvasRenderingContext2D, shapes: readonly Shape[]) {
  ctx.save(); ctx.beginPath()
  const rim = (s: Shape): void => { if (s.kind === 'union') { for (const c of s.shapes) rim(c); return } shapePath(ctx, s) }
  for (const s of shapes) rim(s)
  ctx.globalAlpha *= BF.tell.envRimAlpha.v; ctx.strokeStyle = tellRimColor(undefined); ctx.lineWidth = BF.tell.rimWidth.v; ctx.stroke(); ctx.restore()
}
/** 붉은 예고(판의 고정 모양 그대로) · 막 환경 · 그 위 타격 빛 (찌르기 줄 · 곡풍 · 베기 · 꼬리 훑기 · 꼬리 찌르기) */
export function drawGumihoThreats(ctx: CanvasRenderingContext2D, g: GumihoState): void {
  if (g.state === 'dead') return
  clock = g.age
  const a = g.attack
  // 판 밖(체력 막대 아래 · 테두리 너머)으로 나간 붉은 예고는 자른다 — 판정도 판 안의 장수만 잰다
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, C.width, C.height); ctx.clip()
  try {
    if (g.state !== 'entry') { if (g.environment.phase < 2) drawImugiThreats(ctx, g.environment.shapes); else if (g.environment.active) drawBandRim(ctx, g.environment.shapes); drawEnvironment(ctx, g) }
    if (a && (g.state === 'tell' || g.state === 'strike')) { const t = giantTell(g); drawTellShapes(ctx, a.shapes, t.progress, t.left, 'fox', t.hit); drawRimWisps(ctx, a.shapes, t.progress) }   // 12-01 차오르는 원 · 12-01 낮 여우불 결
    if (!a || g.state !== 'strike') return
    const p = g.motion.progress, k = unit(p / Math.max(a.impactAt, 1e-6)), fade = 1 - unit((p - a.impactAt) / (1 - a.impactAt)), S = V.streak
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = V.fire.core; ctx.lineCap = 'round'; ctx.globalAlpha = S.alpha * fade
    for (const s of a.shapes) {
      if (s.kind === 'line') { ctx.lineWidth = S.width; ctx.beginPath(); ctx.moveTo(s.from.x, s.from.y); ctx.lineTo(lerp(s.from.x, s.to.x, k), lerp(s.from.y, s.to.y, k)); ctx.stroke() }
      else if (s.kind === 'arc') { ctx.lineWidth = (s.outer - s.inner) * .5; ctx.beginPath(); ctx.arc(s.center.x, s.center.y, (s.inner + s.outer) / 2, s.angle - s.halfAngle, s.angle - s.halfAngle + 2 * s.halfAngle * k); ctx.stroke() }
      else if (s.kind === 'cone') { ctx.lineWidth = S.width * 1.6; ctx.beginPath(); ctx.arc(s.center.x, s.center.y, s.radius * .75, s.angle - s.halfAngle, s.angle - s.halfAngle + 2 * s.halfAngle * k); ctx.stroke() }
    }
  } finally { ctx.restore() }
}
