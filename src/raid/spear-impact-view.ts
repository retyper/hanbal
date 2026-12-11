import { SPEAR_CEL_CONTACT } from './skill-cels.ts'
import type { Effect } from './haebi.ts'

export const HAESOL_EARTH = 'raid/haesol-earth.webp'

// The crack forks stay in the ground plane. The taller slivers rise out of those
// forks, with their feet held in place until they sink below the surface again.
const spokes = [
  [ .98, .09, 1.00], [ .76, .62, .75], [ .19, .97, .50],
  [-.53, .81, .62], [-.97, .11, .86], [-.74,-.62, .66],
  [-.13,-.98, .52], [ .67,-.73, .78],
] as const

export function drawSpearEarth(ctx: CanvasRenderingContext2D, images: Map<string,HTMLImageElement>,
  pulse: Effect, age: number, scale: number, bodyHeight: number, reduced: boolean) {
  const first = pulse.angle === 0
  const reach = pulse.r
  const face = pulse.face ?? 1
  const contactX = SPEAR_CEL_CONTACT[0] * scale
  const contactY = SPEAR_CEL_CONTACT[1] * scale - bodyHeight * .03
  const spread = reduced ? 1 : 1 - (1 - Math.min(1, age * 2.7)) ** 2
  ctx.save()
  ctx.translate(pulse.x,pulse.y)
  ctx.scale(face,1)
  ctx.lineJoin = 'round'
  for (const [nx,ny,height] of spokes) {
    const ex = nx * reach, ey = ny * reach * .58
    const sx = first ? contactX : ex * .63, sy = first ? contactY : ey * .63
    const dx = ex - sx, dy = ey - sy
    const elbowX = sx + spread * (.58 * dx - ny * 6)
    const elbowY = sy + spread * (.58 * dy + nx * 3)
    const endX = sx + dx * spread, endY = sy + dy * spread
    // Bare soil between the fissures keeps the casting hand and footprint readable.
    const start = first ? .21 + .28*(1-height) : .16
    const startX = sx + (elbowX-sx)*start, startY = sy + (elbowY-sy)*start
    const forkX = elbowX - ny*height*7*spread, forkY = elbowY + nx*height*3*spread
    ctx.strokeStyle = '#513b2b'
    ctx.lineWidth = first ? 2.4 : 1.7
    ctx.beginPath(); ctx.moveTo(startX,startY); ctx.lineTo(forkX,forkY); ctx.lineTo(elbowX,elbowY)
    ctx.moveTo(elbowX+.32*(endX-elbowX),elbowY+.32*(endY-elbowY)); ctx.lineTo(endX,endY); ctx.stroke()
    ctx.strokeStyle = '#c5ae82'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(startX,startY-1); ctx.lineTo(forkX,forkY-1); ctx.stroke()

    // A few asymmetric, two-faced points crest on the outer waves.
    if (first || spread < .78) continue
    const rise = reduced ? .38 : Math.sin(Math.PI * Math.max(0,(age-.20)/.80))
    const h = (13 + 27*height) * rise, w = (2 + height*3) * rise
    const tipX = ex + nx * h * .32, tipY = ey - h
    ctx.fillStyle = '#4c604d'
    ctx.beginPath(); ctx.moveTo(ex-w,ey); ctx.lineTo(tipX,tipY); ctx.lineTo(ex+w,ey+1); ctx.fill()
    ctx.fillStyle = '#ced7b5'
    ctx.beginPath(); ctx.moveTo(ex,ey-2); ctx.lineTo(tipX,tipY); ctx.lineTo(ex+w,ey+1); ctx.fill()
  }
  const earth = first && images.get(HAESOL_EARTH)
  if (earth) {
    const cel = reduced ? 3 : age < .08 ? 0 : age < .30 ? 1 : age < .59 ? 2 : 3
    ctx.drawImage(earth,cel*192,0,192,112,contactX-48*scale,contactY-69*scale,144*scale,84*scale)
  }
  ctx.restore()
}
