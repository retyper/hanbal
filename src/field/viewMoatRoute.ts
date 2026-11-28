import type { VModel } from './viewRead.ts'

type Fort = NonNullable<VModel['paintedFort']>
interface Point { x: number; y: number }

/** Round a polyline in cell space, limiting the tangent run to half each adjoining leg. */
function roundBends(points: Point[], radius: number): Point[] {
  const route = [points[0]!]
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1]!, b = points[i]!, c = points[i + 1]!
    const before = Math.hypot(a.x - b.x, a.y - b.y), after = Math.hypot(c.x - b.x, c.y - b.y)
    if (!before || !after) continue
    const run = Math.min(radius, before / 2, after / 2)
    const enter = { x: b.x + (a.x - b.x) * run / before, y: b.y + (a.y - b.y) * run / before }
    const leave = { x: b.x + (c.x - b.x) * run / after, y: b.y + (c.y - b.y) * run / after }
    for (let j = 0; j <= 8; j++) {
      const t = j / 8, s = 1 - t
      route.push({ x: s*s*enter.x + 2*s*t*b.x + t*t*leave.x, y: s*s*enter.y + 2*s*t*b.y + t*t*leave.y })
    }
  }
  route.push(points[points.length - 1]!)
  return route
}

/** Cross the entire gate and trench on the dry causeway, then use the bank between trench and river. */
export function moatRoute(fort: Fort, trench: number, trenchWidth: number, opening: readonly [number, number],
  near: number, far: number, crossing: number, landing: number, sign: number) {
  const outward = fort.side === 0 ? 1 : -1
  const lip = ((outward === 1 ? trench + trenchWidth : trench) - fort.wall) * outward
  const center = (opening[0] + opening[1]) / 2
  const baseWidth = (opening[1] - opening[0]) * .70
  const wet = far > near
  const bank = near - lip
  const width = wet ? Math.min(baseWidth, Math.max(.65, bank - 1.25)) : baseWidth
  const lane = wet ? lip + (bank + .55) / 2 : lip + width
  const anchors: Point[] = [{ x: -19, y: center + sign * 4 }, { x: -5, y: center }, { x: lane, y: center }]
  if (wet) {
    anchors.push({ x: lane, y: crossing }, { x: near, y: crossing }, { x: far, y: landing })
  }
  anchors.push({ x: far + 16, y: landing + sign * 2.5 })
  const route = roundBends(anchors, wet ? Math.max(.3, (bank - .55) / 2) : 3)
  return { width, route: route.map(p => ({ x: fort.wall + outward * p.x, y: p.y })) }
}
