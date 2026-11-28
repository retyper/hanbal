import type { VModel } from './viewRead.ts'

const materials = new WeakMap<HTMLImageElement, Map<VModel['season'], HTMLCanvasElement>>()
/** Exposed packed soil and turf catch ambient light. Preserve the bank's ruts and stones,
 * temper the yellow baked into the old sprite and soften its join against the meadow. */
function soil(image: HTMLImageElement, season: VModel['season']): HTMLCanvasElement {
  let versions = materials.get(image)
  if (!versions) { versions = new Map(); materials.set(image, versions) }
  const saved = versions.get(season)
  if (saved) return saved
  const cv = document.createElement('canvas')
  cv.width = image.naturalWidth; cv.height = image.naturalHeight
  const g = cv.getContext('2d', {willReadFrequently:true})!
  g.drawImage(image,0,0)
  const im = g.getImageData(0,0,cv.width,cv.height), data = im.data
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const i = 4*(y*cv.width+x)
    if (!data[i+3]) continue
    const lum = data[i]!* .30 + data[i+1]!* .59 + data[i+2]!* .11
    const t = x / (cv.width - 1), ledge = Math.max(0, 1 - Math.abs(t - .22) * 7)
    const winter = season === 'winter' ? ledge : 0
    const grass = season === 'spring' || season === 'summer' ? ledge : 0
    data[i] = lum * .78 + 22 + winter * 29
    data[i+1] = lum * .69 + 13 + winter * 48 + grass * 10
    data[i+2] = lum * .55 + 10 + winter * 62
    data[i+3] = data[i+3]! * Math.min(1, t*11, (1-t)*8)
  }
  g.putImageData(im,0,0)
  versions.set(season,cv)
  return cv
}

/** Keep native rock grain and run the strip continuously around each opening. */
export function drawEarthenBank(ctx: CanvasRenderingContext2D, image: HTMLImageElement, season: VModel['season'],
  left: number, width: number, a: number, b: number, cell: number): void {
  const surface = soil(image,season), period = 22
  // The native sprite includes transparent end caps. Repeat only the complete
  // soil body; otherwise a false breach appears at every reflected tile join.
  const bodyTop = Math.ceil(surface.height * .055), bodyH = surface.height - 2*bodyTop
  // Fade both ends down into the dry entrances in roughly one cell.
  const cap = Math.min(.9,(b-a)/2)
  for (let v = a; v < b;) {
    const cycle = Math.floor(v/period), phase = v-cycle*period, capEnd = Math.min(b, a + cap)
    const capStart = Math.max(a, b-cap)
    const capStep = v < capEnd || v >= capStart ? .12 : capStart - v
    const end = Math.min(b, (cycle+1)*period, v+capStep)
    const len = end - v, rev = Math.abs(cycle % 2) === 1
    const mid = v + len/2
    const fade = Math.min(1, (mid-a)/cap, (b-mid)/cap)
    ctx.save(); ctx.globalAlpha *= fade
    ctx.translate(left, (rev ? end : v) * cell); ctx.scale(1,rev ? -1 : 1)
    ctx.drawImage(surface,0,bodyTop+(rev ? period-phase-len : phase)*bodyH/period,surface.width,len*bodyH/period,
      0,0,width,len*cell)
    ctx.restore()
    v = end
  }
}

