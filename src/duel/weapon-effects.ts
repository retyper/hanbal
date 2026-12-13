import type { Kit } from '../raid/haebi.ts'

type Point = { x: number; y: number }
export type WeaponCue = {
  kit: Kit
  mode: 'miss' | 'basic' | 'grab'
  point: Point
  aim: Point
  foot: Point
  groundSource: Point
  body: number
  reverse: boolean
  start: number
}

const ROW: Record<Kit,number> = {sword:0,axe:1,spear:2,dagger:3,bow:4,sling:5,magic:6,whip:7}
const GROUP = {miss:0,basic:1,grab:2}
const CELS = 7
const WIDTH = 72, HEIGHT = 64
const ANCHOR_X = 47, ANCHOR_Y = 32

function life(cue: WeaponCue) {
  if (cue.mode==='miss') return 115
  if (cue.mode==='basic') return 155
  return cue.kit==='dagger' || cue.kit==='whip' ? 145 : 285
}

export function weaponCueCel(cue:WeaponCue,now:number) {
  const progress=(now-cue.start)/life(cue)
  if (progress<0 || progress>=1) return null
  const frame=Math.min(CELS-1,Math.floor(progress*CELS))
  return {x:frame*WIDTH,y:(GROUP[cue.mode]*8+ROW[cue.kit])*HEIGHT}
}

export function drawWeaponCue(ctx:CanvasRenderingContext2D, sheet:HTMLImageElement, cue:WeaponCue, now:number) {
  const cel=weaponCueCel(cue,now)
  if (!cel) return false
  const scale=Math.max(.5,Math.round(cue.body*(cue.mode==='grab'?.012:.0095)*2)/2)
  const facing=cue.aim.x<0 ? -1 : 1
  // Local positive x always follows the stroke; mirror before pitching the ribbon.
  const pitch=Math.atan2(cue.aim.y,Math.abs(cue.aim.x))
  ctx.save()
  ctx.translate(Math.round(cue.point.x),Math.round(cue.point.y))
  ctx.scale(facing,1)
  ctx.rotate(pitch)
  ctx.scale(scale,cue.reverse ? -scale : scale)
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(sheet,cel.x,cel.y,WIDTH,HEIGHT,-ANCHOR_X,-ANCHOR_Y,WIDTH,HEIGHT)
  ctx.restore()
  return true
}

/** A planted impact travels through the floor and stays behind the fighters' boots. */
export function drawWeaponGround(ctx:CanvasRenderingContext2D, cue:WeaponCue, now:number) {
  if (cue.mode!=='grab' || (cue.kit!=='axe' && cue.kit!=='spear')) return
  const p=(now-cue.start)/410
  if (p<0 || p>=1) return
  const k=Math.min(1,Math.sqrt(p*3.8))
  const size=cue.body*(cue.kit==='axe'?.77:.62)
  const from=cue.groundSource, to=cue.foot
  const deltaX=to.x-from.x, deltaY=to.y-from.y
  const length=Math.hypot(deltaX,deltaY)
  const direction=Math.sign(deltaX)||Math.sign(cue.aim.x)||1
  ctx.save()
  ctx.globalAlpha*=Math.min(1,(1-p)*2)
  for (const [color,thickness,lip] of [['#382920',.041,0],['#ba9572',.012,.014]] as const) {
    ctx.strokeStyle=color
    ctx.lineWidth=Math.max(1,size*thickness)
    ctx.beginPath()
    const edge=lip*size
    // The fissure already joins the floor strike to the recipient when damage lands.
    ctx.moveTo(from.x,from.y+edge)
    const joints=Math.max(1,Math.ceil(length/15))
    for(let i=1;i<=joints;i++){
      const t=i/joints
      const bend=i===joints ? 0 : Math.sin(i*2.17)*Math.min(5,size*.04)
      const x=from.x+t*deltaX, y=from.y+t*deltaY+bend+edge
      ctx.lineTo(x,y)
      if(i<joints && i%2===1){
        ctx.lineTo(x-6*direction*k,y-8*k)
        ctx.moveTo(x,y)
      }
    }
    for(const sign of [-1,1]){
      const reach=size*(.16+.40*k)
      ctx.moveTo(from.x,from.y+edge)
      ctx.lineTo(from.x+sign*reach*.42,from.y+edge+3)
      ctx.lineTo(from.x+sign*reach*.72,from.y+edge-2)
      ctx.lineTo(from.x+sign*reach,from.y+edge+2)
    }
    ctx.stroke()
  }
  ctx.restore()
}

export const weaponCueExpired=(cue:WeaponCue,now:number)=>now-cue.start>=(cue.mode==='grab' && (cue.kit==='axe'||cue.kit==='spear') ? 410 : life(cue))
