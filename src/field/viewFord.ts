import type { VModel } from './viewRead.ts'

type River = NonNullable<VModel['riverFort']>
type Fort = NonNullable<VModel['paintedFort']>
type Band = readonly [number, number]

/** Same two shoreline points for the dry road and the gravel visible through the water. */
export function fordMouths(band: Band, river: River, fort?: Fort, opening?: Band) {
  const middle = (band[0] + band[1]) / 2
  if (!fort || !opening) return { west: middle, east: middle }
  const outward = fort.side === 0 ? 1 : -1
  const run = ((outward === 1 ? river.lo : river.hi) - fort.wall) * outward
  const center = (opening[0] + opening[1]) / 2
  const margin = Math.min(2, (band[1] - band[0]) / 3)
  const inside = (v: number) => Math.max(band[0] + margin, Math.min(band[1] - margin, v))
  const near = inside(center)
  const far = inside(near + (near - center) * (river.hi - river.lo) / (2 * Math.max(1, run)))
  return outward === 1 ? { west: near, east: far } : { west: far, east: near }
}

interface Bed { tile: HTMLCanvasElement; x: number; y: number; w: number; h: number }
const cache = new WeakMap<River, { fort: Fort | undefined; beds: Bed[] }>()

function makeBeds(river: River, fort: Fort | undefined, gravel: HTMLImageElement, pool: HTMLImageElement): Bed[] {
  const density = 40, channel = river.hi - river.lo
  // The banks in the painting occur at 8% and 92% of its width.
  const width = channel / .84, x = river.lo - width * .08
  return river.fords.map((band, i) => {
    const passes = fort?.sidePasses
    const opening = i === 0 ? passes?.[0] : i === river.fords.length - 1 ? passes?.[1] : undefined
    const { west, east } = fordMouths(band, river, fort, opening)
    const diagonal = opening !== undefined && Math.abs(east - west) > 1
    const image = diagonal || (!fort && i !== 1) ? pool : gravel
    const flip = image === pool && (diagonal ? west > east : i === 2)
    // The pool already contains a broad shallow basin and two offset landings.
    // Register its painted mouths to the road with only the residual shear.
    const westMark = image === gravel ? .50 : flip ? .82 : .19
    const eastMark = image === gravel ? .50 : flip ? .19 : .82
    const height = band[1] - band[0]
    const tile = document.createElement('canvas')
    tile.width = Math.ceil(width * density)
    tile.height = Math.ceil(height * density)
    const ctx = tile.getContext('2d')!
    ctx.save()
    ctx.scale(tile.width / width, tile.height / height)
    if (opening) {
      const slope = ((east - west) - (eastMark - westMark) * height) / channel
      ctx.transform(1, slope, 0, 1, 0, west - band[0] - westMark * height - (river.lo - x) * slope)
    }
    if (flip) { ctx.translate(width, 0); ctx.scale(-1, 1) }
    ctx.drawImage(image, 0, 0, width, height)
    ctx.restore()
    // Fade in simulation rows as well as along the painted bank. An angled
    // crossing can approach the edge of the ford, but never marks deep water.
    const edge = ctx.createLinearGradient(0, 0, 0, tile.height)
    edge.addColorStop(0, 'transparent'); edge.addColorStop(.11, '#000')
    edge.addColorStop(.89, '#000'); edge.addColorStop(1, 'transparent')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = edge; ctx.fillRect(0, 0, tile.width, tile.height)
    return { tile, x, y: band[0], w: width, h: height }
  })
}

export function drawFordBeds(ctx: CanvasRenderingContext2D, river: River, fort: Fort | undefined,
  gravel: HTMLImageElement, pool: HTMLImageElement, cell: number, top: number, bottom: number): void {
  let entry = cache.get(river)
  if (!entry || entry.fort !== fort) {
    entry = { fort, beds: makeBeds(river, fort, gravel, pool) }
    cache.set(river, entry)
  }
  for (const bed of entry.beds) {
    if ((bed.y + bed.h) * cell <= top || bed.y * cell >= bottom) continue
    ctx.drawImage(bed.tile, bed.x * cell, bed.y * cell, bed.w * cell, bed.h * cell)
  }
}
