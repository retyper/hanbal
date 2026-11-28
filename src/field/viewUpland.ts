import { paintTrail } from './viewTrail.ts'
import { P } from '../tune/params.ts'
import { riverFortImage, type Art } from './viewArt.ts'
import type { VModel } from './viewRead.ts'

// Anchors lie inside the field. The ground repeats independently of complete tree crowns and shadows.
const scenery = [
  [.09, .13, 0, .86], [.16, .18, 2, .60], [.38, .11, 1, .72],
  [.65, .18, 3, .81], [.86, .11, 0, .68], [.94, .31, 2, .74],
  [.10, .44, 1, .63], [.36, .37, 3, .54], [.58, .30, 2, .59],
  [.21, .66, 2, .67], [.07, .80, 0, .79], [.38, .86, 1, .70],
  [.46, .82, 2, .68], [.68, .72, 0, .68], [.82, .88, 3, .75],
  [.94, .70, 1, .66], [.55, .62, 0, .90], [.59, .64, 2, .69],
  [.73, .29, 1, .86], [.20, .31, 3, .69],
] as const

// Sparse wind-exposed rubble on the upper benches; clumps of pine shelter
// in the reentrant and on the lower shoulder. Leave the deployment lines clear.
const shelfScenery = [
  [.47,.39,0,.57],[.49,.41,2,.43],[.55,.72,1,.78],
  [.69,.43,2,.88],[.70,.46,3,.54],[.64,.59,2,.39],
  [.85,.34,0,.87],[.87,.36,1,.53],[.92,.50,2,.79],
  [.82,.68,2,.78],[.85,.69,3,.55],[.76,.81,2,.63],
] as const

const tablelandScenery = [...scenery, ...shelfScenery]

export function drawUplandScenery(ctx: CanvasRenderingContext2D, art: Art, map: VModel): void {
  const atlas = riverFortImage(art, 'upland-details')
  if (!atlas) return
  const cell = P.field.cellPx, tile = atlas.naturalWidth / 2
  for (const [u, v, sprite, size] of map.tableland === undefined ? scenery : tablelandScenery) {
    const x = (map.tableland === 0 ? 1 - u : u) * map.mapU, y = v * map.mapW
    const radius = tile * size / (2 * cell)
    if (x < radius || y < radius || x + radius > map.mapU || y + radius > map.mapW) continue
    // Keep complete tree groups together on the same meadow or plateau bench.
    const terrain = map.cells[Math.floor(x) * map.mapW + Math.floor(y)]
    if (terrain !== 0 && (map.tableland === undefined || terrain !== 4)) continue
    let clear = true
    for (let i = Math.floor(x - radius); clear && i <= x + radius; i++)
      for (let j = Math.floor(y - radius); j <= y + radius; j++)
        if (map.cells[i * map.mapW + j] !== terrain) { clear = false; break }
    if (clear) ctx.drawImage(atlas, sprite % 2 * tile, Math.floor(sprite / 2) * tile, tile, tile,
      (x - radius) * cell, (y - radius) * cell, tile * size, tile * size)
  }
}

const approaches = new WeakMap<object, { tile: HTMLCanvasElement; x: number; y: number; cell: number }>()

/** The main high-ground battle has a trampled approach to the broad southwest shoulder. */
export function drawUplandApproach(ctx: CanvasRenderingContext2D, art: Art, map: VModel): void {
  const hill = map.hills[0]?.lobes[0]
  if (map.tableland === undefined || !hill) return
  const trail = riverFortImage(art, 'side-trail')
  if (!trail) return
  const cell = P.field.cellPx
  let stamp = approaches.get(hill)
  if (!stamp || stamp.cell !== cell) {
    const start = .10 * map.mapU, end = .91 * map.mapU
    const mirror = (x: number) => map.tableland === 1 ? x : map.mapU - x
    // The three benches have a broad, low-gradient reentrant around the southern pass.
    // A diagonal track turns along each shoulder as it gains elevation.
    const points = []
    for (let u = start; u <= end; u += .45) {
      const t = (u - start) / (end - start)
      const row = .563 + .029 * Math.sin(t * 10 - .8) + .019 * Math.sin(t * 19)
      points.push({x:mirror(u), y:row * map.mapW})
    }
    const x = Math.min(mirror(start), mirror(end)) - 2, y = Math.floor(Math.min(...points.map(p => p.y))) - 2
    const tile = document.createElement('canvas')
    tile.width = Math.ceil((end - start + 4) * cell)
    tile.height = Math.ceil((Math.max(...points.map(p => p.y)) - y + 2) * cell)
    const line = points.map(p => ({ x: (p.x - x) * cell, y: (p.y - y) * cell }))
    paintTrail(tile, trail, line, 1.60 * cell, local => {
      const u = mirror(local / cell + x)
      const feather = Math.max(0, Math.min(1, (u - start) / 12, (end - u) / 7))
      return .76 * feather
    })
    stamp = { tile, x, y, cell }
    approaches.set(hill, stamp)
  }
  ctx.drawImage(stamp.tile, stamp.x * cell, stamp.y * cell)
}
