// Ground coordinates and facing are chosen once, when the final strike finishes.
export interface TravelPath {
  readonly fromX:number
  readonly fromY:number
  readonly x:number
  readonly y:number
  readonly face:number
  readonly height:number
}

export const landingBeat={palm:.075,stop:.40,rise:.52,end:.98} as const

export interface SwordDash extends TravelPath {
  start:number
  angle:number
  width:number
  damage:number
  hitIds:number[]
}

export const swordBrake={palm:.12,stop:.39} as const
export function landingSample(p:TravelPath,age:number,beat:{palm:number;stop:number}=landingBeat){
  const dx=p.fromX-p.x,dy=p.fromY-p.y,d=Math.hypot(dx,dy)
  const skid=Math.min(d*.50,p.height*.68)
  const air=Math.min(1,Math.max(0,age/beat.palm))
  const brake=Math.max(0,Math.min(1,(age-beat.palm)/(beat.stop-beat.palm)))
  const remain=age<beat.palm?d+(skid-d)*air:skid*(1-brake)**2
  const ratio=d?remain/d:0
  return {x:p.x+dx*ratio,y:p.y+dy*ratio,lift:Math.min(d*.12,p.height*.22)*4*air*(1-air)}
}

// Each puff stays at the spot the boot scraped. Later puffs are smaller and
// closer together as the body slows. All drift is relative to that ground spot.
export function drawLandingDust(ctx:CanvasRenderingContext2D,p:TravelPath,age:number,reduced:boolean,beat:{palm:number;stop:number}=landingBeat){
  const dx=p.fromX-p.x,dy=p.fromY-p.y,dist=Math.hypot(dx,dy)
  if(dist<3||age<beat.palm||age>.94)return
  const ux=dx/dist,uy=dy/dist
  ctx.save()
  for(let i=0;i<8;i+=reduced?2:1){
    const born=beat.palm+i*(beat.stop-beat.palm)/8,t=age-born
    const life=.36+(i%3)*.045
    if(t<0||t>=life)continue
    const at=landingSample(p,born,beat),k=t/life
    const width=(6+(7-i)*.8)*(1+.85*k)
    const x=at.x+ux*(4+9*k)+(i%3-1)*2,y=at.y+uy*(4+9*k)-2-k*(8+i%3*2)
    ctx.globalAlpha=(1-k)**1.4*(reduced ? .24 : .57)
    ctx.fillStyle='#7d614b';ctx.beginPath();ctx.ellipse(x,y,width,width*.45,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#c5ac89';ctx.beginPath();ctx.ellipse(x-1,y-width*.21,width*.72,width*.39,0,0,Math.PI*2);ctx.fill()
  }
  ctx.restore()
}
