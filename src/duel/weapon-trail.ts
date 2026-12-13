/**
 * 무기 궤적 — 속이 찬 초승달·쐐기·고리를 장수 그림과 같은 화소 격자에 찍는다.
 *
 * 순서: 잰 자세(trail-traces.ts) → 칸 안 화소 격자에 색 번호를 찍음(rasterTrail · 순수 함수) →
 *       작은 캔버스로 한 번 굽고 그 뒤로는 장수 그림과 똑같은 네모에 얹는다.
 * 단계(stage)는 투명도가 아니라 모양이 깎이는 칸이다. 값은 전부 P.duel.trail.
 */
import type { Kit } from '../raid/haebi.ts'
import { P } from '../tune/params.ts'
import { TRAIL_TRACES, type TrailAction, type TrailStroke } from './trail-traces.ts'

type Point = readonly [x: number, y: number]
type Rect = readonly [x: number, y: number, w: number, h: number]
export type { TrailAction }
export type TrailLayer = 'back' | 'front'
export interface TrailCue {
  sprite: string
  action: TrailAction
  /** 몇 번째 타격인가 (연타 비기) */
  strike?: number
  /** 타격 순간부터 흐른 초 */
  age: number
  /** 빨리 휘두르면 궤적도 짧게 (1 = 제 길이) */
  haste?: number
}
export interface TrailFrame { rect: Rect; flip?: boolean }
/** 색 번호 격자: 0 빈 칸 · 1 심 · 2 무기 색 · 3 어두운 바깥 줄 */
export interface TrailRaster { x: number; y: number; w: number; h: number; ink: Uint8Array; front: Uint8Array }

const T = P.duel.trail
const RAD = Math.PI / 180
const EMPTY = 0, CORE = 1, TINT = 2, EDGE = 3
const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** 톱니마다 다른 길이 — 난수가 아니라 자리로 정한다 */
const uneven = (n: number) => { const x = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x) }

export const TRAIL_STAGES = T.erode.length

/** 무기를 휘두르는 동작만 궤적이 있다 — 걷기·대기·막기·피격·쓰러짐은 없다. */
export function isTrailAction(action: string): action is TrailAction {
  return action === 'basicA' || action === 'basicB' || action === 'skill'
}

export function trailStroke(sprite: string, action: string, strike = 0): TrailStroke | undefined {
  return isTrailAction(action) ? TRAIL_TRACES[sprite]?.[action]?.[strike] : undefined
}

/** 무기가 맞는 장수인가 — 같은 이름에 다른 무기를 들린 판은 궤적을 빌리지 않는다. */
export function hasWeaponTrail(sprite: string, kit: Kit): boolean {
  return TRAIL_TRACES[sprite]?.kit === kit
}

export function trailKit(sprite: string): Kit | undefined {
  return TRAIL_TRACES[sprite]?.kit as Kit | undefined
}

export function trailSeconds(kit: Kit): number {
  return T.stageMs[kit] * TRAIL_STAGES / 1000
}

/** 타격 칸 = 0 단계(다 뜬 모양). 끝나면 null. */
export function trailStage(kit: Kit, age: number, haste = 1): number | null {
  if (!(age >= -1e-9) || !(haste > 0)) return null
  const stage = Math.floor(age * 1000 / (T.stageMs[kit] * haste) + 1e-6)
  return stage < TRAIL_STAGES ? Math.max(0, stage) : null
}

// ── 잰 자세 → 칼끝이 지나간 길 ─────────────────────────────────────────

interface Section { tip: Point; pivot: Point }
interface ArcShape { span: number; least: number; width: number; taper: number; teeth: number }

/** 어깨를 축으로 각과 길이를 이어 칼끝의 길을 만든다. 마지막 점은 잰 칼끝 그대로다. */
export function sweepSections(stroke: TrailStroke, shape: { span: number; least: number }, count = 40): Section[] {
  const polar = stroke.poses.map(([px, py, , , tx, ty]) => ({
    px: px!, py: py!, r: Math.hypot(tx! - px!, ty! - py!), a: Math.atan2(ty! - py!, tx! - px!) / RAD,
  }))
  const now = polar.at(-1)!
  // 거슬러 올라간 각: 0 = 타격 칸
  const keys = [{ ...now, back: 0 }]
  for (let i = polar.length - 2; i >= 0; i--) {
    const back = keys.at(-1)!.back + Math.abs(stroke.turns[i]!)
    if (Math.sign(stroke.turns[i]!) !== stroke.sense || back < 1) break
    keys.push({ ...polar[i]!, back })
  }
  const reach = Math.min(shape.span, Math.max(shape.least, keys.at(-1)!.back))
  const floor = stroke.foot - T.floorGap
  return Array.from({ length: count + 1 }, (_, i) => {
    const back = reach * (1 - i / count)
    const n = Math.max(1, keys.findIndex(key => key.back >= back))
    const a = keys[keys.length > 1 ? n - 1 : 0]!, b = keys[keys.length > 1 ? n : 0]!
    const past = keys.length === 1 || back > keys.at(-1)!.back
    const t = past ? 0 : (back - a.back) / Math.max(1e-6, b.back - a.back)
    const from = past ? keys.at(-1)! : a, to = past ? from : b
    const px = mix(from.px, to.px, t), py = mix(from.py, to.py, t)
    const angle = (now.a - stroke.sense * back) * RAD
    const r = mix(from.r, to.r, t)
    // 올려베기가 발밑을 지날 때는 땅 위에 눕는 타원이 된다 (꺾이지 않게 서서히 · 타격 칸에 가까우면 잰 그대로)
    let low = Math.sin(angle) * r
    const room = floor - py, knee = room * T.floorKnee
    if (low > knee) low = mix(low, knee + (room - knee) * Math.tanh((low - knee) / (room - knee)), Math.min(1, back / T.floorEase))
    return { pivot: [px, py], tip: i === count ? [stroke.poses.at(-1)![4]!, stroke.poses.at(-1)![5]!] : [px + Math.cos(angle) * r, py + low] }
  })
}

// ── 찍기 ──────────────────────────────────────────────────────────

class Grid {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly ink: Uint8Array
  readonly along: Float32Array
  constructor(left: number, top: number, right: number, bottom: number) {
    this.x = Math.floor(left) - 2
    this.y = Math.floor(top) - 2
    this.w = Math.ceil(right) + 3 - this.x
    this.h = Math.ceil(bottom) + 3 - this.y
    this.ink = new Uint8Array(this.w * this.h)
    this.along = new Float32Array(this.w * this.h)
  }
  /** 밝은 색이 어두운 색을 이긴다 → 겹치는 조각의 차례가 모양을 바꾸지 않는다 */
  put(i: number, ink: number, along: number) {
    const old = this.ink[i]!
    if (ink !== EMPTY && (old === EMPTY || ink < old)) { this.ink[i] = ink; this.along[i] = along }
  }
  triangle(a: Point, b: Point, c: Point, shade: (wa: number, wb: number, wc: number) => readonly [ink: number, along: number]) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if (Math.abs(area) < 1e-6) return
    const x0 = Math.max(this.x, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(this.x + this.w - 1, Math.ceil(Math.max(a[0], b[0], c[0])))
    const y0 = Math.max(this.y, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(this.y + this.h - 1, Math.ceil(Math.max(a[1], b[1], c[1])))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const wb = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area
      const wc = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area
      const wa = 1 - wb - wc
      if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue
      const [ink, along] = shade(wa, wb, wc)
      this.put((y - this.y) * this.w + x - this.x, ink, along)
    }
  }
}

/** 초승달 단면: u 0 꼬리 → 1 칼끝 · v 0 바깥 날 → 1 가장 안쪽 */
function crescentInk(u: number, v: number, stage: number, shape: ArcShape): number {
  const cut = T.erode[stage]!
  const x = (u - cut) / (1 - cut)
  if (x <= 0) return EMPTY
  const width = T.thin[stage]! * x ** shape.taper
  if (v < 0) return width > .12 ? EDGE : EMPTY
  if (v > width) return EMPTY
  // 안쪽으로 갈수록 꼬리가 톱니로 갈라진다
  const row = Math.min(shape.teeth - 1, Math.floor(v * shape.teeth)), across = Math.abs(v * shape.teeth - row - .5) * 2
  const start = (v / T.thin[stage]!) ** (1 / shape.taper)
  if (row > 0 && x < start + T.toothDepth * (.25 + uneven(row + shape.teeth)) * (.35 + .65 * across) * (1 - start)) return EMPTY
  // 심도 꼬리로 갈수록 뾰족하게 준다
  return v < width * T.core * Math.min(1, (x - T.coreFrom) / T.coreEase) ? CORE : TINT
}

function drawCrescent(grid: Grid, sections: readonly Section[], width: number, stage: number, shape: ArcShape) {
  const last = sections.length - 1
  const at = ({ tip, pivot }: Section, v: number): Point => {
    const dx = pivot[0] - tip[0], dy = pivot[1] - tip[1], d = Math.hypot(dx, dy) || 1
    // 축을 넘어가지 않는다 (무기가 몸에 붙은 자세)
    const s = Math.min(v * width, d * .86)
    return [tip[0] + dx / d * s, tip[1] + dy / d * s]
  }
  const rim = -1.5 / width
  for (let i = 1; i <= last; i++) {
    const a = sections[i - 1]!, b = sections[i]!, ua = (i - 1) / last, ub = i / last
    const a0 = at(a, rim), a1 = at(a, 1), b0 = at(b, rim), b1 = at(b, 1)
    const ink = (u: number, v: number) => [crescentInk(u, v, stage, shape), u] as const
    grid.triangle(a0, b0, b1, (wa, wb, wc) => ink(wa * ua + (wb + wc) * ub, (wa + wb) * rim + wc))
    grid.triangle(a0, b1, a1, (wa, wb, wc) => ink((wa + wc) * ua + wb * ub, wa * rim + wb + wc))
  }
}

/** 뾰족한 쐐기 줄기: 끝에서 좁고 어깨에서 가장 넓고 뒤로 갈라지며 준다. */
function drawNeedle(grid: Grid, tip: Point, dir: Point, length: number, half: number, stage: number, shape: { shoulder: number; teeth: number }, seed = 0) {
  // 짧아지기보다 먼저 가늘어진다 — 뭉툭한 조각으로 남지 않게
  const reach = length * (1 - T.erode[stage]! * T.needle.shorten), thin = T.thin[stage]! ** T.needle.thin
  const tail: Point = [tip[0] - dir[0] * reach, tip[1] - dir[1] * reach], pad = half + 2
  const x0 = Math.max(grid.x, Math.floor(Math.min(tip[0], tail[0]) - pad)), x1 = Math.min(grid.x + grid.w, Math.ceil(Math.max(tip[0], tail[0]) + pad))
  const y0 = Math.max(grid.y, Math.floor(Math.min(tip[1], tail[1]) - pad)), y1 = Math.min(grid.y + grid.h, Math.ceil(Math.max(tip[1], tail[1]) + pad))
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const dx = x - tip[0], dy = y - tip[1]
    const s = -(dx * dir[0] + dy * dir[1]) / reach, q = dy * dir[0] - dx * dir[1]
    if (s < -.5 / reach || s > 1) continue
    const wide = half * thin * (s < shape.shoulder ? Math.max(.08, (Math.max(0, s) / shape.shoulder) ** 1.35) : (1 - (s - shape.shoulder) / (1 - shape.shoulder)) ** .8)
    const off = Math.abs(q)
    const row = Math.floor((q / half + 1) / 2 * shape.teeth), end = 1 - T.toothDepth * 1.6 * uneven(row + 7 + seed) * Math.min(1, off / half + .25)
    const ink = off > wide ? off <= wide + 1.1 && wide > 1.6 && s < .8 ? EDGE : EMPTY : s > end && off > .8 ? EMPTY : off <= Math.max(.7, wide * T.core) && s < .82 ? CORE : TINT
    grid.put((y - grid.y) * grid.w + x - grid.x, ink, 1 - s)
  }
}

interface Rays { rays: readonly number[]; length: readonly number[]; width: number; start: number; drift: number }
/** 놓는 순간의 튐: 길이가 고르지 않은 쐐기 몇 개가 앞으로만 튄다 (사방으로 뻗는 햇살이 아니다). */
function drawRays(grid: Grid, from: Point, dir: Point, body: number, stage: number, shape: Rays) {
  const base = Math.atan2(dir[1], dir[0])
  shape.rays.forEach((degrees, i) => {
    const a = base + degrees * RAD, u: Point = [Math.cos(a), Math.sin(a)]
    // 조각은 둥글게 퍼지지 않고 겨눈 쪽으로 함께 밀려가며 뒤부터 깎인다
    const start = body * shape.start, push = body * shape.drift * stage, whole = body * shape.length[i]!, length = whole * (1 - T.erode[stage]!)
    const half = Math.max(.8, body * shape.width * T.thin[stage]!)
    const ox = from[0] + dir[0] * push + u[0] * (start + whole - length), oy = from[1] + dir[1] * push + u[1] * (start + whole - length)
    const p = (s: number, q: number): Point => [ox + u[0] * s - u[1] * q, oy + u[1] * s + u[0] * q]
    const put = (size: number, ink: number) => {
      const root = p(length * .22, size), back = p(0, 0), low = p(length * .22, -size), tip = p(length * (ink === CORE ? .72 : 1), 0)
      grid.triangle(back, root, tip, () => [ink, 1])
      grid.triangle(back, tip, low, () => [ink, 1])
    }
    put(half + 1, EDGE)
    put(half, TINT)
    put(half * .5, CORE)
  })
}

function drawRing(grid: Grid, center: Point, dir: Point, body: number, stage: number) {
  const R = T.ring, aim = Math.atan2(dir[1], dir[0]), open = R.open[stage]! * RAD
  for (const [scale, seed] of [[1, 0], [R.inner, 1]] as const) {
    const radius = R.radius[stage]! * body * scale, half = Math.max(.75, R.width[stage]! * body * (seed ? .34 : .5))
    for (let y = grid.y; y < grid.y + grid.h; y++) for (let x = grid.x; x < grid.x + grid.w; x++) {
      const dx = x - center[0], dy = (y - center[1]) / R.flat
      const a = Math.atan2(dy, dx), behind = Math.abs(Math.atan2(Math.sin(a - aim), Math.cos(a - aim)))
      if (behind > open) continue
      // 열린 끝은 뾰족하게
      const tip = open >= Math.PI ? 1 : Math.min(1, (open - behind) / .5)
      const d = Math.hypot(dx, dy) - radius, off = Math.abs(d)
      const ink = off <= half * tip * .5 ? CORE : off <= half * tip ? TINT : d > 0 && d <= half * tip + 1 && tip > .4 ? EDGE : EMPTY
      grid.put((y - grid.y) * grid.w + x - grid.x, ink, 1)
    }
  }
}

function unit(from: Point, to: Point): Point {
  const dx = to[0] - from[0], dy = to[1] - from[1], d = Math.hypot(dx, dy)
  return d > 1e-6 ? [dx / d, dy / d] : [1, 0]
}

/** 한 단계의 궤적을 칸 안 화소 격자에 찍는다. DOM 없이 돈다. */
export function rasterTrail(kit: Kit, stroke: TrailStroke, stage: number): TrailRaster {
  const body = stroke.body, now = stroke.poses.at(-1)!
  const pivot: Point = [now[0]!, now[1]!], root: Point = [now[2]!, now[3]!], tip: Point = [now[4]!, now[5]!]
  const around = (r: number) => new Grid(tip[0] - r, tip[1] - r, tip[0] + r, tip[1] + r)
  const along = (sections: readonly Section[], pad: number) => new Grid(
    Math.min(...sections.map(s => Math.min(s.tip[0], s.pivot[0]))) - pad, Math.min(...sections.map(s => Math.min(s.tip[1], s.pivot[1]))) - pad,
    Math.max(...sections.map(s => Math.max(s.tip[0], s.pivot[0]))) + pad, Math.max(...sections.map(s => Math.max(s.tip[1], s.pivot[1]))) + pad)
  let grid: Grid
  if (stroke.shape === 'arc') {
    const shape = T.arc[kit === 'axe' || kit === 'spear' ? kit : 'sword']
    const sections = sweepSections(stroke, shape)
    drawCrescent(grid = along(sections, 2), sections, shape.width * body, stage, shape)
  } else if (stroke.shape === 'twin') {
    const shape = T.twin, sections = sweepSections(stroke, shape)
    drawCrescent(grid = along(sections, shape.gap * body + 2), sections, shape.width * body, stage, shape)
    // 둘째 줄: 바깥으로 한 뼘, 조금 늦게
    const lag = Math.round(shape.lag / shape.span * (sections.length - 1))
    const second = sections.slice(0, sections.length - lag).map(({ tip: p, pivot: c }): Section => {
      const [ux, uy] = unit(p, c)
      return { pivot: c, tip: [p[0] - ux * shape.gap * body, p[1] - uy * shape.gap * body] }
    })
    drawCrescent(grid, second, shape.width * body * .7, stage, shape)
  } else if (stroke.shape === 'lash') {
    const shape = T.lash, sections = sweepSections(stroke, shape)
    drawCrescent(grid = along(sections, body * .4), sections, shape.width * body, stage, shape)
    const before = sections.at(-4)!
    drawRays(grid, tip, unit(before.tip, tip), body, stage, T.crack)
  } else if (stroke.shape === 'thrust') {
    const shape = T.thrust
    const dir = unit(root, tip)
    drawNeedle(grid = around(shape.length * body), tip, dir, shape.length * body, shape.width * body, stage, shape)
    // 양옆에서 뒤처져 따라오는 바람 줄
    for (const side of [-1, 1]) {
      const back = shape.flank.back[side < 0 ? 0 : 1]! * body, off = side * shape.flank.gap * body
      drawNeedle(grid, [tip[0] - dir[0] * back - dir[1] * off, tip[1] - dir[1] * back + dir[0] * off], dir, shape.flank.length * body, shape.flank.width * body, stage, { shoulder: .35, teeth: 1 }, side)
    }
  } else if (stroke.shape === 'stab') {
    const shape = T.stab, dir = unit(root, tip)
    drawNeedle(grid = around(shape.length * body), tip, dir, shape.length * body, shape.width * body, stage, shape)
    const g = shape.gap * body
    drawNeedle(grid, [tip[0] - dir[0] * g * 2 - dir[1] * g * 1.5, tip[1] - dir[1] * g * 2 + dir[0] * g * 1.5], dir, shape.length * body * .72, shape.width * body * .7, stage, shape, 3)
  } else if (stroke.shape === 'burst') {
    const shape = T.burst[kit === 'sling' ? 'sling' : 'bow']
    drawRays(grid = around((Math.max(...shape.length) + shape.start + shape.drift * TRAIL_STAGES) * body), tip, unit(root, tip), body, stage, shape)
  } else {
    drawRing(grid = around(T.ring.radius.at(-1)! * body + 4), tip, unit(pivot, tip), body, stage)
  }

  // 앞 겹: 몸통 줄(어깨 위 얼굴 ~ 배)에서 떨어진 머리 쪽만
  // (단검은 궤적이 남은 사이에 몸이 앞질러 나가므로 늘 뒤에 둔다)
  const front = new Uint8Array(grid.ink.length), keep = T.keepOut * body
  if (kit !== 'dagger') for (let i = 0; i < front.length; i++) {
    if (!grid.ink[i] || grid.along[i]! < T.frontFrom) continue
    const x = grid.x + i % grid.w - pivot[0], y = grid.y + Math.floor(i / grid.w) - pivot[1]
    const dy = y < -.22 * body ? y + .22 * body : y > .3 * body ? y - .3 * body : 0
    if (Math.hypot(x, dy) > keep) front[i] = 1
  }
  return { x: grid.x, y: grid.y, w: grid.w, h: grid.h, ink: grid.ink, front }
}

// ── 얹기 ──────────────────────────────────────────────────────────

const rgb = (hex: string): readonly [number, number, number] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
type Baked = { x: number; y: number; w: number; h: number; back: HTMLCanvasElement; front: HTMLCanvasElement }
const baked = new WeakMap<TrailStroke, (Baked | undefined)[]>()

function plate(raster: TrailRaster, colors: readonly string[], layer: TrailLayer): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = raster.w
  canvas.height = raster.h
  const ctx = canvas.getContext('2d')!, image = ctx.createImageData(raster.w, raster.h), palette = colors.map(rgb)
  raster.ink.forEach((ink, i) => {
    if (ink && (raster.front[i] === 1) === (layer === 'front')) image.data.set([...palette[ink - 1]!, 255], i * 4)
  })
  ctx.putImageData(image, 0, 0)
  return canvas
}

function bake(kit: Kit, stroke: TrailStroke, stage: number): Baked {
  let stages = baked.get(stroke)
  if (!stages) baked.set(stroke, stages = [])
  const ready = stages[stage]
  if (ready) return ready
  const raster = rasterTrail(kit, stroke, stage), colors = T.color[kit]
  return stages[stage] = { x: raster.x, y: raster.y, w: raster.w, h: raster.h, back: plate(raster, colors, 'back'), front: plate(raster, colors, 'front') }
}

/**
 * 장수 그림과 같은 변환·같은 네모로 부른다: 그림 앞에 'back', 그림 뒤에 'front'.
 * frame.rect 는 타격 칸이 그려지는 네모(칸 전체)다.
 */
export function drawWeaponTrail(ctx: CanvasRenderingContext2D, layer: TrailLayer, cue: TrailCue, frame: TrailFrame, reduced = false): boolean {
  if (reduced) return false
  const stroke = trailStroke(cue.sprite, cue.action, cue.strike)
  if (!stroke) return false
  const kit = TRAIL_TRACES[cue.sprite]!.kit as Kit
  if (cue.age < -1e-6) {
    // 감아 드는 동안 한 프레임에 한 단계씩 미리 굽는다 — 첫 타격 프레임이 늦지 않게
    if (layer === 'back') for (let stage = 0; stage < TRAIL_STAGES; stage++) if (!baked.get(stroke)?.[stage]) { bake(kit, stroke, stage); break }
    return false
  }
  const stage = trailStage(kit, cue.age, cue.haste)
  if (stage === null) return false
  const art = bake(kit, stroke, stage)
  const [x, y, w, h] = frame.rect, sx = w / stroke.size[0]!, sy = h / stroke.size[1]!
  const smooth = ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled = false
  if (frame.flip) {
    ctx.save()
    ctx.translate(2 * x + w, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(art[layer], x + art.x * sx, y + art.y * sy, art.w * sx, art.h * sy)
  if (frame.flip) ctx.restore()
  ctx.imageSmoothingEnabled = smooth
  return true
}

/**
 * 날아가는 것 뒤의 꼬리 — 화면 좌표, 정수 화소 격자에 네모로만 찍는다.
 * at(u): 0 놓은 자리 → 1 닿는 자리 · head: 지금 자리 · t: 0 → 1 수명 (꼬리가 머리로 따라붙으며 깎인다)
 */
export function drawShotTrail(ctx: CanvasRenderingContext2D, kit: 'bow' | 'sling' | 'magic', at: (u: number) => Readonly<{ x: number; y: number }>, head: number, t: number, body: number) {
  const S = T.shot, q = Math.max(1, Math.round(body * S.texel)), [core, tint, edge] = T.color[kit]
  const step = Math.min(TRAIL_STAGES - 1, Math.floor(t * TRAIL_STAGES)), a = at(0), b = at(1), path = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const from = Math.max(0, head - Math.min(head, body * S.length / path) * (1 - T.erode[step]!)), span = (head - from) * path
  const snap = (n: number) => Math.round(n / q) * q
  const dots = Math.max(2, Math.ceil(span / q)), flat = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)
  for (const [color, share, extra] of [[edge!, 1, 2], [tint!, 1, 0], [core!, .45, 0]] as const) {
    ctx.fillStyle = color
    for (let i = share < 1 ? Math.floor(dots * .35) : 0; i <= dots; i++) {
      const u = i / dots, p = at(mix(from, head, u))
      // 머리가 가장 굵고 꼬리는 한 화소
      const size = Math.max(1, Math.round(body * S.width[kit] * T.thin[step]! * share * u ** .8 / q)) + extra
      const x = snap(p.x), y = snap(p.y), half = Math.floor(size / 2) * q
      if (flat) ctx.fillRect(x, y - half, q, size * q)
      else ctx.fillRect(x - half, y, size * q, q)
    }
  }
  if (kit !== 'magic') return
  // 방울 물결: 나아가는 쪽으로 볼록한 호 둘
  const p = at(head), aim = Math.atan2(b.y - a.y, b.x - a.x)
  for (const [scale, color] of [[1, tint!], [.62, core!]] as const) {
    const r = body * mix(S.wave[0]!, S.wave[1]!, t) * scale, n = Math.ceil(r * 2 / q), open = mix(1.25, .5, t)
    ctx.fillStyle = color
    for (let i = 0; i <= n; i++) {
      const a = aim + (i / n * 2 - 1) * open
      ctx.fillRect(snap(p.x + Math.cos(a) * r - r * .6 * Math.cos(aim)), snap(p.y + Math.sin(a) * r - r * .6 * Math.sin(aim)), q, q * 2)
    }
  }
}

/**
 * 타격이 상대 몸의 어디를 지났는지 고를 때 쓰는 칼날의 길 [안쪽, 칼끝] (칸 안 화소).
 * 보기 좋게 부풀린 초승달이 아니라 잰 두 자세 사이에서 칼자루와 칼날만 돌린 것이다 — 맞은 자리가 그림보다 앞서 나가지 않게.
 */
export function weaponSweep(sprite: string, action: string): readonly (readonly [Point, Point])[] | undefined {
  const stroke = trailStroke(sprite, action)
  if (stroke?.shape !== 'arc' || stroke.poses.length < 2) return undefined
  const [from, to] = stroke.poses.slice(-2).map(([, , rx, ry, tx, ty]) => ({
    root: [rx!, ry!] as Point, reach: Math.hypot(tx! - rx!, ty! - ry!), angle: Math.atan2(ty! - ry!, tx! - rx!),
  }))
  const turn = to!.angle - from!.angle, S = P.duel.trail.sweep
  return Array.from({ length: S.steps + 1 }, (_, i) => {
    const t = mix(S.from, 1, i / S.steps), angle = from!.angle + Math.atan2(Math.sin(turn), Math.cos(turn)) * t, reach = mix(from!.reach, to!.reach, t)
    const root: Point = [mix(from!.root[0], to!.root[0], t), mix(from!.root[1], to!.root[1], t)]
    const at = (share: number): Point => [root[0] + Math.cos(angle) * reach * share, root[1] + Math.sin(angle) * reach * share]
    return [at(1 - S.depth * i / S.steps), at(1)] as const
  })
}
