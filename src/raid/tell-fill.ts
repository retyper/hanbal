/**
 * 붉은 예고 「차오르는 원」 (12-01 형 「의미 없이 땅에 불이 붙는 기분」 · tools/out/boss-study/DESIGN.md §1) — 그리기만 · 판의 모양은 읽기만.
 * 바깥 테 = 실제 판정 모양 그대로 (2px 실선) · 안쪽은 진행도만큼 차오른다 (원은 가운데에서 · 띠는 시작에서 끝으로) · 다 차는 순간이 곧 타격.
 * 마지막 flash 초 동안 테가 흰 빛으로 flashes 번 깜빡인다. 무늬·질감(용암 그림·빗금·맥박)은 없다 — 「언제 맞나」만 읽히게.
 */
import { RAID_BOSS_FEEL as BF } from '../tune/params.ts'
import type { Point, Shape } from './giant-core.ts'

const T = BF.tell, TAU = Math.PI * 2
const unit = (x: number) => Math.max(0, Math.min(1, x))
/** 진행도에 맞는 채움 짙기 · 테 빛 (마지막 깜빡임) */
export const tellFillAlpha = (progress: number) => T.fillFrom.v + (T.fillTo.v - T.fillFrom.v) * unit(progress)
export function tellRimColor(left: number | undefined): string {
  if (left === undefined || !(left > 0) || left > T.flash.v) return T.rim
  const n = Math.max(1, T.flashes.v), slot = T.flash.v / (n * 2), k = Math.floor((T.flash.v - left) / slot)
  return k % 2 === 0 ? T.flashColor : T.rim
}

/** 큰 보스 판의 지금 예고 — 진행도(0~1) · 남은 초 (tell 동안) · strike 동안은 다 찬 채 */
export interface GiantTellLike {
  readonly state: string; readonly timer: number
  readonly attack: { readonly windup?: { readonly red: number }; readonly hits?: readonly { readonly red: number }[]; readonly step?: number; readonly subs?: readonly { readonly red: number }[]; readonly sub?: number } | null
}
export function giantTell(g: GiantTellLike): { progress: number; left: number | undefined } {
  const a = g.attack
  if (g.state === 'tell' && a) {
    const total = (a.hits && a.step !== undefined ? a.hits[a.step]?.red : undefined) ?? (a.subs && a.sub !== undefined ? a.subs[a.sub]?.red : undefined) ?? a.windup?.red ?? 0
    return total > 0 ? { progress: unit(1 - g.timer / total), left: g.timer } : { progress: 1, left: g.timer }
  }
  return { progress: 1, left: undefined }
}

/** 판정 모양의 겉 둘레를 길에 싣는다 (imugi-view 의 옛 길과 같은 모양 · 사각은 모서리 그대로 · 고리는 구멍 둘) */
export function shapePath(ctx: CanvasRenderingContext2D, s: Exclude<Shape, { kind: 'union' }>) {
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
function filledPath(ctx: CanvasRenderingContext2D, s: Exclude<Shape, { kind: 'union' }>, k: number): boolean {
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
const needsClip = (s: Exclude<Shape, { kind: 'union' }>) => s.kind === 'annulus' || s.kind === 'arc' || s.kind === 'diskCap'

/**
 * 붉은 예고 모양들 — 진행도 progress(0~1) · 남은 초 left(마지막 깜빡임 · 없으면 깜빡이지 않음).
 * 칠하기는 모양마다 (자르기가 모양마다 달라서) · 테는 한 길로 모아 한 번.
 */
export function drawTellShapes(ctx: CanvasRenderingContext2D, shapes: readonly Shape[], progress: number, left?: number) {
  if (!shapes.length) return
  const k = unit(progress), a0 = ctx.globalAlpha
  ctx.save()
  try {
    ctx.fillStyle = T.rim; ctx.globalAlpha = a0 * tellFillAlpha(k)
    const fill = (s: Shape): void => {
      if (s.kind === 'union') { for (const c of s.shapes) fill(c); return }
      if (needsClip(s)) { ctx.save(); ctx.beginPath(); shapePath(ctx, s); ctx.clip('evenodd'); ctx.beginPath(); if (filledPath(ctx, s, k)) ctx.fill(); ctx.restore(); return }
      ctx.beginPath(); if (filledPath(ctx, s, k)) ctx.fill()
    }
    for (const s of shapes) fill(s)
    ctx.beginPath()
    const rim = (s: Shape): void => { if (s.kind === 'union') { for (const c of s.shapes) rim(c); return } shapePath(ctx, s) }
    for (const s of shapes) rim(s)
    ctx.globalAlpha = a0 * T.rimAlpha.v; ctx.strokeStyle = tellRimColor(left); ctx.lineWidth = T.rimWidth.v; ctx.lineJoin = 'round'; ctx.stroke()
  } finally { ctx.restore() }
}
/** 둥근 자리 여럿 (두목·정예 내려찍기 · 돌·불 던지기 · 일제 사격) — 칠하기·테 모두 한 길에 모아 한 번씩 · k 자리마다 진행도 · left 남은 초 */
export interface TellCircle { x: number; y: number; r: number; k: number; left: number }
export function drawTellCircles(ctx: CanvasRenderingContext2D, list: readonly TellCircle[], n = list.length) {
  if (!n) return
  const a0 = ctx.globalAlpha
  ctx.fillStyle = T.rim
  for (let i = 0; i < n; i++) { const z = list[i]!, r = z.r * unit(z.k); if (r <= .5) continue; ctx.beginPath(); ctx.arc(z.x, z.y, r, 0, TAU); ctx.globalAlpha = a0 * tellFillAlpha(z.k); ctx.fill() }
  ctx.globalAlpha = a0 * T.rimAlpha.v; ctx.lineWidth = T.rimWidth.v
  for (const color of [T.rim, T.flashColor]) {
    let any = false; ctx.beginPath()
    for (let i = 0; i < n; i++) { const z = list[i]!; if (tellRimColor(z.left) !== color) continue; ctx.moveTo(z.x + z.r, z.y); ctx.arc(z.x, z.y, z.r, 0, TAU); any = true }
    if (any) { ctx.strokeStyle = color; ctx.stroke() }
  }
  ctx.globalAlpha = a0
}
/** 띠 예고 (두목 돌진 길 · 부채꼴 다섯 통로) — 판정 너비 그대로의 알약 · 시작에서 끝으로 차오른다 */
export function drawTellLanes(ctx: CanvasRenderingContext2D, from: Point, ends: readonly Point[], radius: number, progress: number, left?: number) {
  const shapes: Shape[] = ends.map(to => ({ kind: 'capsule', from, to, radius }))
  drawTellShapes(ctx, shapes, progress, left)
}
