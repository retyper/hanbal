import type {Effect} from './haebi.ts'

// A fixed polyline reveals progressively from the embedded blade. Every branch
// shares the same ground transform, so the opening seam cannot swim or pop.
export function drawAxeEarth(ctx:CanvasRenderingContext2D,f:Effect,age:number,bladeOffset:number){
  const startX=f.x+bladeOffset,dx=f.x2-startX,dy=f.y2-f.y
  const length=Math.hypot(dx,dy)
  if(length<1 || age<0 || age>=1)return
  const reach=length*Math.min(1,Math.sqrt(age*3.8))
  const width=Math.min(32,f.r*.32)
  ctx.save()
  ctx.translate(startX,f.y)
  ctx.rotate(Math.atan2(dy,dx))
  ctx.lineCap='round'
  ctx.lineJoin='round'
  ctx.globalAlpha*=Math.min(1,(1-age)*2.4)
  const point=(n:number)=>n===0?0:Math.sin(n*2.17)*width*(.35+.4*Math.abs(Math.sin(n*.71)))
  for(const [ink,thickness,lip] of [['#241912',7,0],['#97704b',1.6,2]] as const){
    ctx.strokeStyle=ink
    ctx.lineWidth=thickness
    ctx.beginPath()
    ctx.moveTo(0,lip)
    const extent=reach
    for(let i=1;(i-1)*22<extent;i++){
      const t=Math.min(1,(extent-(i-1)*22)/22)
      ctx.lineTo((i-1+t)*22,lip+point(i-1)+(point(i)-point(i-1))*t)
    }
    ctx.stroke()
    ctx.lineWidth=thickness*.56
    ctx.beginPath()
    for(let i=2;i*22<extent;i+=2){
      const x=i*22,y=point(i)+lip,side=i%4===2?1:-1
      const k=Math.min(1,(extent-i*22)/30)
      ctx.moveTo(x,y)
      ctx.lineTo(x+13*k,y+side*width*.75*k)
      ctx.lineTo(x+27*k,y+side*width*1.08*k)
    }
    ctx.stroke()
  }
  ctx.restore()
}
