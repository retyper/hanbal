import { survey } from './data/gangwon.ts'
import { P } from '../tune/params.ts'

export function smoothGrade(t: number): number {
  t = Math.min(1, Math.max(0, t))
  return t*t*(3-2*t)
}

export function mountainSample(x: number, y: number): number {
  const span = survey.length - 1
  x = Math.max(0, Math.min(1,x))*span
  y = Math.max(0, Math.min(1,y))*span
  const i = Math.floor(x), j = Math.floor(y), k = Math.min(span,i+1), l = Math.min(span,j+1)
  const fx = x-i, fy = y-j
  return ((survey[j]![i]!*(1-fx) + survey[j]![k]!*fx)*(1-fy) +
    (survey[l]![i]!*(1-fx) + survey[l]![k]!*fx)*fy)/255
}

const grids = new WeakMap<Readonly<Uint8Array>, { side:number; heights:Uint16Array }>()
export function tablelandHeights(cells: Readonly<Uint8Array>, rows: number, side: 0 | 1): Uint16Array {
  const cached = grids.get(cells)
  if (cached?.side === side) return cached.heights
  const cols = cells.length/rows, heights = new Uint16Array(cells.length)
  for (let u = 0; u < cols; u++) for (let v = 0; v < rows; v++) {
    const x = ((side === 1 ? u : cols-1-u) + .5)/cols
    const rock = mountainSample(1-x,(v+.5)/rows)
    const rise = smoothGrade((x-.16+(rock-.36)*.62+(P.field.mvpHillFrontCells-10)/cols)/.58)
    heights[u*rows+v] = Math.round(1000*(.73*rise + (.20+.07*rise)*rock))
  }
  grids.set(cells,{side,heights})
  return heights
}
