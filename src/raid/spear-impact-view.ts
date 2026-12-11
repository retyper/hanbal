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

/** The ground shadow stays under the victim. The dust opens only when the feet land. */
export function drawLaunchGround(ctx:CanvasRenderingContext2D,x:number,y:number,height:number,landing:number,size:number) {
  ctx.save(); ctx.translate(x,y)
  if (height>0) {
    ctx.globalAlpha*=.26; ctx.fillStyle='#29251e'
    const w=Math.max(6,size*.21-height*.08)
    ctx.beginPath();ctx.ellipse(0,0,w,w*.27,0,0,Math.PI*2);ctx.fill()
  } else if (landing>0 && landing<1) {
    ctx.globalAlpha*=(1-landing)*.8;ctx.fillStyle='#bba27c'
    for (const dir of [-1,1]) {
      const x=dir*(3+landing*size*.27),y=-8*4*landing*(1-landing)
      ctx.beginPath();ctx.moveTo(x-4,y+2);ctx.lineTo(x+dir*5,y-2);ctx.lineTo(x+5,y+2);ctx.fill()
    }
  }
  ctx.restore()
}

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
  if (first && pulse.spearDebris && !reduced && age<.55) {
    const t=age/.55
    ctx.save();ctx.translate(contactX,contactY);ctx.globalAlpha*=1-t*t
    for (const [dx,peak] of [[-19,10],[12,22],[30,15],[40,7]] as const) {
      const x=dx*t*scale,y=-4*peak*t*(1-t)*scale
      ctx.fillStyle='#98724a'
      ctx.beginPath();ctx.moveTo(x-2*scale,y);ctx.lineTo(x+scale,y-2.5*scale);ctx.lineTo(x+3*scale,y+scale);ctx.fill()
    }
    ctx.restore()
  }
  const earth = first && images.get(HAESOL_EARTH)
  if (earth) {
    const cel = reduced ? 3 : age < .08 ? 0 : age < .30 ? 1 : age < .59 ? 2 : 3
    ctx.drawImage(earth,cel*192,0,192,112,contactX-48*scale,contactY-69*scale,144*scale,84*scale)
  }
  ctx.restore()
}
