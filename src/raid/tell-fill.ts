/**
 * 붉은 예고 「차오르는 원」 (12-01 형 「의미 없이 땅에 불이 붙는 기분」 · tools/out/boss-study/DESIGN.md §1) — 그리기만 · 판의 모양은 읽기만.
 * 바깥 테 = 실제 판정 모양 그대로 · 안쪽은 진행도만큼 차오른다 (원은 가운데에서 · 띠는 시작에서 끝으로) · 다 차는 순간이 곧 타격.
 * 마지막 flash 초 동안 테가 흰 빛으로 flashes 번 깜빡인다.
 * 12-01 낮 (형 「땅바닥 피격지역 너무 허접해보이니까 개선해서」 · 주 담당 검수 「주황 물감으로 칠한 납작한 원으로 읽힌다」): 붉은 면 채움 없이 「땅이 변한다」 (tell-ground.ts) —
 *  ① 모양 안 그을음이 진행도만큼 짙어진다 ② 차오름 = 달아오른 금이 가운데에서 테까지 자란다 (금의 밝기 = 언제 · 마지막 hot 초에 희게 달아오름)
 *  ③ 테: 어두운 밑줄 + 가는 붉은 줄(판정) + 안쪽으로 사그라드는 빛 띠 ④ 테 위 불씨 · 안에서 떠오르는 잔불 ⑤ 타격 순간 테가 터지고 흙·돌이 튀고 금 간 자국이 식으며 사라진다 (drawTellMarks).
 * 결(skin)은 보스마다: earth 대두목·졸개·돌 · fox 구미호(푸른 그을음 · 여우불 테) · water 이무기 · iron 불가사리·무녀 · claw 호랑이.
 * 폰 한도: 'evenodd' 자르기와 곱하기·더하기 섞기를 넓은 면에 쓰지 않는다 (헤드리스 잼: 한 번에 4~5ms · 보통 칠 0.3ms) · 테 안쪽 빛은 줄인 길에 긋는다(자르기 없이).
 */
import { RAID_BOSS_FEEL as BF } from '../tune/params.ts'
import type { Point, Shape } from './giant-core.ts'
import { bossFeelLow, bossFeelNow } from './boss-feel.ts'
import { drawChips, drawMotes, drawRisers, groundPattern, patternScale, resetMoteBudget, scalePattern, skinOf, type GroundSkin, type PatternKind, type SkinColors } from './tell-ground.ts'
export type { GroundSkin } from './tell-ground.ts'

const T = BF.tell, GR = BF.ground, TAU = Math.PI * 2
const unit = (x: number) => Math.max(0, Math.min(1, x))
type Prim = Exclude<Shape, { kind: 'union' }>
/** 진행도에 맞는 옛 단색 채움 짙기 (지금 예고는 붉은 면을 칠하지 않는다 · 다른 곳이 쓰면 남겨 둔 값) */
export const tellFillAlpha = (progress: number) => T.fillFrom.v + (T.fillTo.v - T.fillFrom.v) * unit(progress)
/** 테 빛 — 마지막 flash 초에 흰 빛으로 깜빡 */
export function tellRimColor(left: number | undefined, base: string = T.rim): string {
  if (left === undefined || !(left > 0) || left > T.flash.v) return base
  const n = Math.max(1, T.flashes.v), slot = T.flash.v / (n * 2), k = Math.floor((T.flash.v - left) / slot)
  return k % 2 === 0 ? T.flashColor : base
}
/** 결의 바깥 테 빛 (구미호만 여우불 빛 · 나머지는 붉은 테 그대로 — 붉은 것 = 적의 것) */
const rimOf = (S: SkinColors): string => S.rim || T.rim

/** 큰 보스 판의 지금 예고 — 진행도(0~1) · 남은 초 (tell 동안) · strike 동안은 다 찬 채 · hit 판정 몫(impactAt)을 넘었나 */
export interface GiantTellLike {
  readonly state: string; readonly timer: number
  readonly attack: { readonly windup?: { readonly red: number }; readonly hits?: readonly { readonly red: number }[]; readonly step?: number; readonly subs?: readonly { readonly red: number; readonly impactAt?: number }[]; readonly sub?: number; readonly impactAt?: number } | null
  readonly motion?: { readonly progress: number }
}
export function giantTell(g: GiantTellLike): { progress: number; left: number | undefined; hit: boolean } {
  const a = g.attack
  if (g.state === 'tell' && a) {
    const total = (a.hits && a.step !== undefined ? a.hits[a.step]?.red : undefined) ?? (a.subs && a.sub !== undefined ? a.subs[a.sub]?.red : undefined) ?? a.windup?.red ?? 0
    return total > 0 ? { progress: unit(1 - g.timer / total), left: g.timer, hit: false } : { progress: 1, left: g.timer, hit: false }
  }
  const at = (a?.subs && a.sub !== undefined ? a.subs[a.sub]?.impactAt : undefined) ?? a?.impactAt ?? 0
  return { progress: 1, left: undefined, hit: g.state === 'strike' && (g.motion?.progress ?? 1) >= at }
}

/** 판정 모양의 겉 둘레를 길에 싣는다 (imugi-view 의 옛 길과 같은 모양 · 사각은 모서리 그대로 · 고리는 구멍 둘) */
export function shapePath(ctx: CanvasRenderingContext2D, s: Prim) {
  if (s.kind === 'ellipse') ctx.ellipse(s.center.x, s.center.y, s.rx, s.ry, s.angle, 0, TAU)
  else if (s.kind === 'circle') ctx.arc(s.center.x, s.center.y, s.radius, 0, TAU)
  else if (s.kind === 'box') {
    const c = Math.cos(s.angle), t = Math.sin(s.angle)
    for (const [i, q] of [[-s.halfX, -s.halfY], [s.halfX, -s.halfY], [s.halfX, s.halfY], [-s.halfX, s.halfY]].entries()) { const x = s.center.x + c * q[0]! - t * q[1]!, y = s.center.y + t * q[0]! + c * q[1]!; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) }
    ctx.closePath()
  } else if (s.kind === 'diskCap') {
    if (s.radius === 0) return
    const half = Math.acos(Math.max(-1, Math.min(1, s.minAlong / s.radius))); ctx.arc(s.center.x, s.center.y, s.radius, s.angle - half, s.angle + half); ctx.closePath()
  } else if (s.kind === 'capsule' || s.kind === 'line') capsulePath(ctx, s.from, s.to, s.kind === 'line' ? s.width / 2 : s.radius)
  else {
    const inner = s.kind === 'cone' ? 0 : s.inner, outer = s.kind === 'cone' ? s.radius : s.outer, start = s.kind === 'annulus' ? 0 : s.angle - s.halfAngle, end = s.kind === 'annulus' ? TAU : s.angle + s.halfAngle
    ctx.moveTo(s.center.x + Math.cos(start) * outer, s.center.y + Math.sin(start) * outer); ctx.arc(s.center.x, s.center.y, outer, start, end)
    if (inner) { ctx.lineTo(s.center.x + Math.cos(end) * inner, s.center.y + Math.sin(end) * inner); ctx.arc(s.center.x, s.center.y, inner, end, start, true) } else ctx.lineTo(s.center.x, s.center.y)
    ctx.closePath()
  }
}
export function capsulePath(ctx: CanvasRenderingContext2D, from: Point, to: Point, r: number) {
  const a = Math.atan2(to.y - from.y, to.x - from.x), nx = -Math.sin(a) * r, ny = Math.cos(a) * r
  ctx.moveTo(from.x + nx, from.y + ny); ctx.lineTo(to.x + nx, to.y + ny); ctx.arc(to.x, to.y, r, a + Math.PI / 2, a - Math.PI / 2, true); ctx.lineTo(from.x - nx, from.y - ny); ctx.arc(from.x, from.y, r, a - Math.PI / 2, a + Math.PI / 2, true); ctx.closePath()
}
/** 판정 모양 안의 「차오른」 부분 — 띠(선·알약)는 시작 → 끝으로 · 나머지는 가운데(고리는 안쪽 테)에서 바깥으로 · 사각은 가운데에서 같은 꼴로 */
function filledPath(ctx: CanvasRenderingContext2D, s: Prim, k: number): boolean {
  if (k <= 0) return false
  if (s.kind === 'capsule' || s.kind === 'line') { const r = s.kind === 'line' ? s.width / 2 : s.radius; capsulePath(ctx, s.from, { x: s.from.x + (s.to.x - s.from.x) * k, y: s.from.y + (s.to.y - s.from.y) * k }, r); return true }
  if (s.kind === 'box') { shapePath(ctx, { ...s, halfX: s.halfX * k, halfY: s.halfY * k }); return true }
  if (s.kind === 'ellipse') { ctx.ellipse(s.center.x, s.center.y, s.rx * k, s.ry * k, s.angle, 0, TAU); return true }
  if (s.kind === 'circle') { ctx.arc(s.center.x, s.center.y, s.radius * k, 0, TAU); return true }
  if (s.kind === 'diskCap') { if (s.radius === 0) return false; ctx.arc(s.center.x, s.center.y, s.radius * k, 0, TAU); return true }
  if (s.kind === 'cone') { ctx.moveTo(s.center.x, s.center.y); ctx.arc(s.center.x, s.center.y, s.radius * k, s.angle - s.halfAngle, s.angle + s.halfAngle); ctx.closePath(); return true }
  const r = s.inner + (s.outer - s.inner) * k
  if (s.kind === 'annulus') { ctx.arc(s.center.x, s.center.y, r, 0, TAU); return true }
  ctx.moveTo(s.center.x, s.center.y); ctx.arc(s.center.x, s.center.y, r, s.angle - s.halfAngle, s.angle + s.halfAngle); ctx.closePath(); return true
}
/** 모양 안을 채울 때 판정 밖으로 넘지 않게 자르는 모양인가 (고리의 구멍 · 반원 끝 · 사각 안 원) */
const needsClip = (s: Prim) => s.kind === 'annulus' || s.kind === 'arc' || s.kind === 'diskCap'
/** 합친 모양을 낱 모양으로 (그릇 하나를 돌려 쓴다) */
const flatBuf: Prim[] = []
function flatten(shapes: readonly Shape[], out: Prim[] = flatBuf): Prim[] {
  out.length = 0
  const walk = (s: Shape): void => { if (s.kind === 'union') { for (const c of s.shapes) walk(c); return } out.push(s) }
  for (const s of shapes) walk(s)
  return out
}
/** 모양마다 다른 박자 (자리로 정한다) */
const seedOf = (s: Prim) => { const p = 'center' in s ? s.center : s.from; return Math.round(p.x * .37 + p.y * .71) }
/** 판정 모양을 d 만큼 안으로 줄인 길 (자르기 없이 테 안쪽 빛을 긋는다) — 못 줄이는 모양(부채꼴·고리·반원)은 false */
function insetPath(ctx: CanvasRenderingContext2D, s: Prim, d: number): boolean {
  if (s.kind === 'circle') { if (s.radius - d <= 1) return false; ctx.arc(s.center.x, s.center.y, s.radius - d, 0, TAU); return true }
  if (s.kind === 'ellipse') { if (Math.min(s.rx, s.ry) - d <= 1) return false; ctx.ellipse(s.center.x, s.center.y, s.rx - d, s.ry - d, s.angle, 0, TAU); return true }
  if (s.kind === 'capsule' || s.kind === 'line') { const r = (s.kind === 'line' ? s.width / 2 : s.radius) - d; if (r <= 1) return false; capsulePath(ctx, s.from, s.to, r); return true }
  if (s.kind === 'box') { if (Math.min(s.halfX, s.halfY) - d <= 1) return false; shapePath(ctx, { ...s, halfX: s.halfX - d, halfY: s.halfY - d }); return true }
  return false
}
/** 무늬 넷 (결마다 · 화면 배율에 맞춘 크기) */
interface Pats { stain: CanvasPattern | null; vein: CanvasPattern | null; hot: CanvasPattern | null; scar: CanvasPattern | null }
const PATS: Pats = { stain: null, vein: null, hot: null, scar: null }
const KINDS: readonly PatternKind[] = ['stain', 'vein', 'hot', 'scar']
function patsOf(ctx: CanvasRenderingContext2D, skin: GroundSkin): Pats {
  const s = patternScale(ctx)
  for (const k of KINDS) { const p = groundPattern(ctx, skin, k); if (p) scalePattern(p, s); PATS[k] = p }
  return PATS
}
/** ① 그을음(진행도만큼 짙게) + ③ 테 안쪽으로 사그라드는 빛 띠 */
function groundUnder(ctx: CanvasRenderingContext2D, s: Prim, S: SkinColors, P: Pats, a0: number, k: number, glowK = 1) {
  if (P.stain && GR.stainTo.v > 0) { ctx.beginPath(); shapePath(ctx, s); ctx.globalAlpha = a0 * (GR.stainFrom.v + (GR.stainTo.v - GR.stainFrom.v) * k); ctx.fillStyle = P.stain; ctx.fill() }
  const w = GR.glow.v; if (w <= 0 || glowK <= 0) return
  const ga = a0 * GR.glowAlpha.v * glowK * (.6 + .4 * k)
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (insetPath(ctx, s, w * .5)) {
    ctx.strokeStyle = S.glow; ctx.globalAlpha = ga * .45; ctx.lineWidth = w; ctx.stroke()
    ctx.beginPath(); insetPath(ctx, s, w * .18); ctx.strokeStyle = S.glowCore; ctx.globalAlpha = ga; ctx.lineWidth = w * .36; ctx.stroke()
    return
  }
  // 부채꼴·고리·반원: 모양 안으로 잘라 테 길을 굵게 (바깥 반이 잘린다)
  ctx.save(); shapePath(ctx, s); ctx.clip()
  ctx.beginPath(); shapePath(ctx, s); ctx.strokeStyle = S.glow; ctx.globalAlpha = ga * .45; ctx.lineWidth = w * 2; ctx.stroke()
  ctx.strokeStyle = S.glowCore; ctx.globalAlpha = ga; ctx.lineWidth = w * .72; ctx.stroke()
  ctx.restore()
}
/** ② 차오른 몫 — 달아오른 금 (밝기 = 진행도) · 마지막 hot 초에 희게 달아오름 (strike 동안은 다 달아오른 채) */
function groundFill(ctx: CanvasRenderingContext2D, s: Prim, k: number, S: SkinColors, P: Pats, a0: number, left: number | undefined) {
  if (k <= 0) return
  ctx.save()
  try {
    if (needsClip(s)) { ctx.beginPath(); shapePath(ctx, s); ctx.clip() }
    ctx.beginPath(); if (!filledPath(ctx, s, k)) return
    if (P.vein && GR.vein.v > 0) { ctx.fillStyle = P.vein; ctx.globalAlpha = a0 * GR.vein.v * S.veinK * (.35 + .65 * k); ctx.fill() }
    const heat = left === undefined ? (k >= 1 ? 1 : 0) : GR.hot.v > 0 && left < GR.hot.v ? 1 - left / GR.hot.v : 0
    if (P.hot && heat > 0) { ctx.fillStyle = P.hot; ctx.globalAlpha = a0 * S.veinK * heat; ctx.fill() }
    // 가운데 쪽이 더 달아오른다 — 차오른 몫의 안쪽 coreShare 만큼에 흰 금을 한 겹 더 (진행도만큼 · 다 달아오르면 필요 없다)
    const core = GR.core.v * k * (1 - heat)
    if (P.hot && core > 0) { ctx.beginPath(); if (filledPath(ctx, s, k * GR.coreShare.v)) { ctx.fillStyle = P.hot; ctx.globalAlpha = a0 * S.veinK * core; ctx.fill() } }
  } finally { ctx.restore() }
}
/** 테 밑 어두운 줄 (밝은 흙·눈 위에서 테가 뜨게) — 길은 부른 쪽이 실어 둔다 */
function underStroke(ctx: CanvasRenderingContext2D, a0: number) {
  if (GR.under.v <= 0) return
  ctx.globalAlpha = a0 * GR.underAlpha.v; ctx.strokeStyle = GR.underColor; ctx.lineWidth = T.rimWidth.v + GR.under.v * 2; ctx.lineJoin = 'round'; ctx.stroke()
}
const moteCount = (S: SkinColors) => Math.round((bossFeelLow() ? GR.motesLow.v : GR.motes.v) * S.motes)
const riserCount = () => bossFeelLow() ? GR.risersLow.v : GR.risers.v

/**
 * 예고 모양들 — 진행도 progress(0~1) · 남은 초 left(마지막 깜빡임 · 없으면 깜빡이지 않음) · skin 결 · hit 판정 몫을 넘었나(넘는 순간 자국을 남긴다).
 * 칠하기는 모양마다 · 테는 한 길로 모아 한 번.
 */
export function drawTellShapes(ctx: CanvasRenderingContext2D, shapes: readonly Shape[], progress: number, left?: number, skin: GroundSkin = 'earth', hit = false) {
  if (!shapes.length) return
  const k = unit(progress), a0 = ctx.globalAlpha, S = skinOf(skin), list = flatten(shapes), P = patsOf(ctx, skin)
  ctx.save()
  try {
    for (const s of list) groundUnder(ctx, s, S, P, a0, k)
    for (const s of list) groundFill(ctx, s, k, S, P, a0, left)
    ctx.beginPath()
    for (const s of list) shapePath(ctx, s)
    underStroke(ctx, a0)
    ctx.globalAlpha = a0 * T.rimAlpha.v; ctx.strokeStyle = tellRimColor(left, rimOf(S)); ctx.lineWidth = T.rimWidth.v; ctx.lineJoin = 'round'; ctx.stroke()
    const n = moteCount(S), m = riserCount(), t = bossFeelNow()
    ctx.globalAlpha = a0
    for (const s of list) { const seed = seedOf(s); if (n > 0) drawMotes(ctx, s, skin, t, n, seed, .6 + .4 * k); if (m > 0) drawRisers(ctx, s, skin, t, k, m, seed) }
  } finally { ctx.restore() }
  // 판정 몫을 넘는 순간 (올라가는 한 번) 자국 — 모양 배열마다 지난 상태를 기억한다
  const was = hitSeen.get(shapes) ?? false
  if (hit && !was) addMark(list, skin)
  hitSeen.set(shapes, hit)
}
const hitSeen = new WeakMap<object, boolean>()

/** 둥근 자리 여럿 (두목·정예 내려찍기 · 돌·불 던지기 · 일제 사격) — 칠하기는 자리마다 · 테는 한 길에 모아 한 번 · k 자리마다 진행도 · left 남은 초 */
export interface TellCircle { x: number; y: number; r: number; k: number; left: number }
type Circle = { kind: 'circle'; center: { x: number; y: number }; radius: number }
const circlePool: Circle[] = []
const circleAt = (i: number, z: TellCircle): Circle => { const c = circlePool[i] ??= { kind: 'circle', center: { x: 0, y: 0 }, radius: 0 }; c.center.x = z.x; c.center.y = z.y; c.radius = z.r; return c }
export function drawTellCircles(ctx: CanvasRenderingContext2D, list: readonly TellCircle[], n = list.length, skin: GroundSkin = 'earth') {
  if (!n) return
  const a0 = ctx.globalAlpha, S = skinOf(skin), P = patsOf(ctx, skin)
  ctx.save()
  for (let i = 0; i < n; i++) { const z = list[i]!; groundUnder(ctx, circleAt(i, z), S, P, a0, unit(z.k)); noteCircle(z, skin) }
  for (let i = 0; i < n; i++) { const z = list[i]!; if (z.r * unit(z.k) > .5) groundFill(ctx, circleAt(i, z), unit(z.k), S, P, a0, z.left) }
  ctx.beginPath(); for (let i = 0; i < n; i++) { const z = list[i]!; ctx.moveTo(z.x + z.r, z.y); ctx.arc(z.x, z.y, z.r, 0, TAU) }
  underStroke(ctx, a0)
  ctx.globalAlpha = a0 * T.rimAlpha.v; ctx.lineWidth = T.rimWidth.v
  for (const color of [rimOf(S), T.flashColor]) {
    let any = false; ctx.beginPath()
    for (let i = 0; i < n; i++) { const z = list[i]!; if (tellRimColor(z.left, rimOf(S)) !== color) continue; ctx.moveTo(z.x + z.r, z.y); ctx.arc(z.x, z.y, z.r, 0, TAU); any = true }
    if (any) { ctx.strokeStyle = color; ctx.stroke() }
  }
  ctx.globalAlpha = a0
  const mc = moteCount(S), rc = riserCount(), t = bossFeelNow()
  for (let i = 0; i < n; i++) {
    const z = list[i]!, c = circleAt(i, z), seed = Math.round(z.x * .37 + z.y * .71), size = Math.min(1, z.r / 120)
    if (mc > 0) drawMotes(ctx, c, skin, t, Math.max(4, Math.round(mc * size)), seed, .6 + .4 * unit(z.k))
    if (rc > 0) drawRisers(ctx, c, skin, t, unit(z.k), Math.max(2, Math.round(rc * size)), seed)
  }
  ctx.restore()
}
/** 띠 예고 (두목 돌진 길 · 부채꼴 다섯 통로) — 판정 너비 그대로의 알약 · 시작에서 끝으로 차오른다 */
export function drawTellLanes(ctx: CanvasRenderingContext2D, from: Point, ends: readonly Point[], radius: number, progress: number, left?: number, skin: GroundSkin = 'earth') {
  const shapes: Shape[] = ends.map(to => ({ kind: 'capsule', from, to, radius }))
  drawTellShapes(ctx, shapes, progress, left, skin)
}
/** 늘 서 있는 환경 위험(숲바람 띠 · 물 고리 · 불바닥 길 등 · imugi-view drawImugiThreats) — 그을음 · 안쪽 빛 · 테 위 불씨 (차오름 없음 · 칠과 테는 부른 쪽이 그대로) */
export function drawGroundSteady(ctx: CanvasRenderingContext2D, s: Shape, skin: GroundSkin = 'earth') {
  const S = skinOf(skin), a0 = ctx.globalAlpha, P = patsOf(ctx, skin), list = flatten([s], [])
  ctx.save()
  for (const p of list) groundUnder(ctx, p, S, P, a0, .3, .6)
  ctx.globalAlpha = a0
  const n = moteCount(S), t = bossFeelNow()
  if (n > 0) for (const p of list) drawMotes(ctx, p, skin, t, Math.max(3, Math.round(n * .6)), seedOf(p), .7)
  ctx.restore()
}

// ── ⑤ 타격 자국 — 테가 한 번 터지고 · 흙·돌이 튀고 · 금의 빛이 먼저 꺼지고 어두운 금이 남았다 사라진다 ──
interface Mark { on: boolean; shapes: Prim[]; skin: GroundSkin; born: number }
const marks: Mark[] = Array.from({ length: 8 }, () => ({ on: false, shapes: [], skin: 'earth' as GroundSkin, born: 0 }))
let markAt = 0, markRun: object | null = null
function addMark(list: readonly Prim[], skin: GroundSkin) {
  // 같은 자리에 방금(burst 초 안) 남긴 자국이 있으면 또 남기지 않는다 (판이 모양 배열을 틀마다 새로 만들어도 한 번만)
  const now = bossFeelNow(), key = list[0] ? seedOf(list[0]) : 0
  if (marks.some(m => m.on && m.shapes[0] && seedOf(m.shapes[0]) === key && now - m.born < GR.burst.v)) return
  const m = marks[markAt]!; markAt = (markAt + 1) % marks.length
  m.on = true; m.shapes = list.map(s => s.kind === 'circle' ? { kind: 'circle', center: { x: s.center.x, y: s.center.y }, radius: s.radius } : s); m.skin = skin; m.born = now
}
/** 지난 프레임 · 이 프레임의 원 예고 (사라진 원 = 떨어졌다 → 자국) */
type Seen = { x: number; y: number; r: number; left: number; skin: GroundSkin }
let prevSeen: Seen[] = [], curSeen: Seen[] = [], prevN = 0, curN = 0
function noteCircle(z: TellCircle, skin: GroundSkin) { const s = curSeen[curN] ??= { x: 0, y: 0, r: 0, left: 0, skin: 'earth' }; curN++; s.x = z.x; s.y = z.y; s.r = z.r; s.left = z.left; s.skin = skin }
/**
 * 타격 자국 — 판(drawField)이 땅 표식을 다 그린 뒤 한 프레임에 한 번 부른다 · run 이 바뀌면 다 지운다.
 * 원 예고는 「지난 프레임에 끝나 가던 원이 이 프레임에 없다」로 떨어진 것을 안다 (판은 읽기만).
 */
export function drawTellMarks(ctx: CanvasRenderingContext2D, run: object) {
  const now = bossFeelNow(), low = bossFeelLow()
  if (run !== markRun) { markRun = run; for (const m of marks) m.on = false; prevN = 0; curN = 0 }
  for (let i = 0; i < prevN; i++) {
    const p = prevSeen[i]!; if (p.left > GR.landLeft.v) continue
    let still = false
    for (let j = 0; j < curN && !still; j++) { const c = curSeen[j]!; still = c.x === p.x && c.y === p.y && c.r === p.r }
    if (!still) addMark([{ kind: 'circle', center: { x: p.x, y: p.y }, radius: p.r }], p.skin)
  }
  const sw = prevSeen; prevSeen = curSeen; curSeen = sw; prevN = curN; curN = 0
  resetMoteBudget(low)
  const a0 = ctx.globalAlpha
  ctx.save()
  for (const m of marks) {
    if (!m.on) continue
    const age = now - m.born
    if (age < 0) continue
    if (age >= GR.mark.v) { m.on = false; continue }
    const u = age / GR.mark.v, S = skinOf(m.skin), P = patsOf(ctx, m.skin), glow = 1 - unit(u * 2.5)
    for (const s of m.shapes) {
      ctx.beginPath(); shapePath(ctx, s)
      if (P.stain) { ctx.globalAlpha = a0 * GR.stainTo.v * (1 - u); ctx.fillStyle = P.stain; ctx.fill() }
      if (P.scar) { ctx.globalAlpha = a0 * S.veinK * (1 - u * u); ctx.fillStyle = P.scar; ctx.fill() }
      if (P.vein && glow > 0) { ctx.globalAlpha = a0 * S.veinK * glow; ctx.fillStyle = P.vein; ctx.fill() }
    }
    if (age < GR.burst.v) {
      const b = age / GR.burst.v
      ctx.beginPath(); for (const s of m.shapes) shapePath(ctx, s)
      ctx.lineJoin = 'round'; ctx.globalAlpha = a0 * (1 - b); ctx.strokeStyle = S.glow; ctx.lineWidth = GR.burstWidth.v * (1 - b * .6); ctx.stroke()
      ctx.strokeStyle = S.hot; ctx.lineWidth = 2 + GR.burstWidth.v * .3 * (1 - b); ctx.stroke()
    }
    ctx.globalAlpha = a0
    const n = low ? GR.chipsLow.v : GR.chips.v
    m.shapes.forEach((s, i) => drawChips(ctx, s, m.skin, age, n, seedOf(s) + i))
  }
  ctx.restore()
}
