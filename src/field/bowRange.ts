import { tablelandHeights } from './tableland.ts'
import { P } from '../tune/params.ts'
import { clamp, idiv, volleyDistance } from './num.ts'
import { G_HIGH, type FieldState, type Point } from './types.ts'

// G_HIGH describes level ground at the top. Its margins become traversable slopes.
// Fort destruction changes barriers and water cells only, so the height field is static.
const surfaces = new WeakMap<Readonly<Uint8Array>, Uint16Array | null>()
export function bindElevations(cells: Readonly<Uint8Array>, heights: Uint16Array): void { surfaces.set(cells,heights) }
const kernel = [1, 4, 6, 4, 1] as const

function surfaceOf(cells: Readonly<Uint8Array>, rows: number): Uint16Array | null {
  const existing = surfaces.get(cells)
  if (existing !== undefined) return existing
  if (!cells.includes(G_HIGH)) { surfaces.set(cells, null); return null }
  const cols = cells.length / rows
  // Distance inside the raised footprint distinguishes its shoulder from its summit.
  const depth = Uint16Array.from(cells, g => g === G_HIGH ? 64 : 0)
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    const i = x*rows+y
    depth[i] = Math.min(depth[i]!, x ? depth[i-rows]!+1 : 64, y ? depth[i-1]!+1 : 64)
  }
  for (let x = cols-1; x >= 0; x--) for (let y = rows-1; y >= 0; y--) {
    const i = x*rows+y
    depth[i] = Math.min(depth[i]!, x+1<cols ? depth[i+rows]!+1 : 64, y+1<rows ? depth[i+1]!+1 : 64)
  }
  const intermediate = new Uint16Array(cells.length), heights = new Uint16Array(cells.length)
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    let sum = 0
    for (let i = 0; i < kernel.length; i++) {
      const d = depth[clamp(x + i - 2, 0, cols - 1) * rows + y]!
      if (d) sum += kernel[i]! * Math.min(1000, 430 + d * 70)
    }
    intermediate[x * rows + y] = sum
  }
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    let sum = 0
    for (let i = 0; i < kernel.length; i++) sum += intermediate[x * rows + clamp(y + i - 2, 0, rows - 1)]! * kernel[i]!
    heights[x * rows + y] = idiv(sum + 128, 256)
  }
  surfaces.set(cells, heights)
  return heights
}

/** Ground height in thousandths, interpolated at simulation coordinates between cell centres. */
export function elevationAt(cells: Readonly<Uint8Array>, rows: number, u: number, v: number, tableland?: 0 | 1): number {
  const heights = tableland === undefined ? surfaceOf(cells, rows) : tablelandHeights(cells, rows, tableland)
  if (!heights) return 0
  const unit = P.field.unit, cols = cells.length / rows
  // A cell spans 0..unit-1. Doubled coordinates keep its half-unit centre exact
  // when exchanging attacker and defender under u -> mapLength-1-u.
  const span = 2 * unit
  const x = clamp(2 * u + 1 - unit, 0, (cols - 1) * span)
  const y = clamp(2 * v + 1 - unit, 0, (rows - 1) * span)
  const col = idiv(x, span), row = idiv(y, span)
  const nextCol = Math.min(col + 1, cols - 1), nextRow = Math.min(row + 1, rows - 1)
  const fx = x - col * span, fy = y - row * span
  const a = heights[col * rows + row]! * (span - fx) + heights[nextCol * rows + row]! * fx
  const b = heights[col * rows + nextRow]! * (span - fx) + heights[nextCol * rows + nextRow]! * fx
  return idiv(a * (span - fy) + b * fy, span * span)
}

/** Effective radius in simulation units. Elevations use the same 0–1000 scale for all shots. */
export function bowDistance(from: number, to: number, mvp: boolean, rain: boolean, volley: boolean): number {
  const f = P.field
  let reach = f.bowRangeCells * f.unit
  if (from !== to) {
    const factor = from > to ? (mvp ? f.mvpBowHighReachPermille : f.bowHighReachPermille) : f.mvpBowUpReachPermille
    reach = idiv(reach * (1000000 + (factor - 1000) * Math.abs(from - to)), 1000000)
  }
  if (rain) reach = idiv(reach * f.mvpRainBowPermille, 1000)
  return volley ? volleyDistance(reach) : reach
}

/** 병종마다의 닿는 거리 — 돌팔매병은 활보다 짧다 (지형·날씨 배수를 다 곱한 뒤에) */
export const kindReach = (kind: string | undefined, reach: number): number => kind === 'slinger' ? idiv(reach * P.field.slingerReachPermille, 1000) : reach

export function fieldBowDistance(s: FieldState, from: Point & { readonly kind?: string }, to: Point, volley = false): number {
  const { cells, w } = s.map
  return kindReach(from.kind, bowDistance(elevationAt(cells, w, from.u, from.v, s.map.tableland), elevationAt(cells, w, to.u, to.v, s.map.tableland), s.mvp === 1, s.season === 1, volley))
}
