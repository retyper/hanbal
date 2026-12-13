import {drawSwordTrail, signatureSwordTrailProgress} from '../duel/sword-trail.ts'
import {signatureSpriteFrame,signatureMoves,releaseCel,type SignatureKit} from './signature-moves.ts'

export function drawSignature(ctx: CanvasRenderingContext2D, art:HTMLImageElement, kit:SignatureKit,time:number,classic=false,reduced=false) {
  const { id: n, crop, rect } = signatureSpriteFrame(kit, time, classic)
  const beat=signatureMoves[kit].frames[releaseCel]
  if(!classic && !reduced && kit==='bow' && n>=8 && n<12){
    const t=(time-signatureMoves.bow.frames[8])/(beat-signatureMoves.bow.frames[8])
    ctx.save();ctx.translate(9,-24);ctx.strokeStyle='#eacb86';ctx.lineWidth=.65
    for(let i=0;i<3;i++){
      const k=(t*2.8+i/3)%1
      ctx.globalAlpha=(1-k)*.72
      ctx.beginPath();ctx.arc(0,0,2+8*(1-k),i*2.1+t,i*2.1+t+.85);ctx.stroke()
    }
    ctx.restore()
  }
  if (kit === 'sword') {
    drawSwordTrail(ctx, { source: art.src, id: n, crop, rect }, signatureSwordTrailProgress(time, classic), reduced)
  }
  ctx.drawImage(art, ...crop, ...rect)
  if(!classic && !reduced && kit==='magic' && time>=beat && time<beat+.26){
    const k=(time-beat)/.26
    ctx.save();ctx.translate(-18,-28);ctx.globalAlpha*=(1-k)*.80;ctx.strokeStyle='#ffe398';ctx.lineWidth=1.1
    ctx.beginPath();ctx.ellipse(0,0,2+9*k,1+5*k,-.21,0,2*Math.PI);ctx.stroke();ctx.restore()
  }
  if(!classic && !reduced && kit==='whip' && time>=beat && time<beat+.115){
    const k=(time-beat)/.115
    ctx.save();ctx.translate(35,-25);ctx.globalAlpha*=1-k;ctx.strokeStyle='#fff0c8';ctx.lineWidth=1.1
    for(let i=0;i<5;i++){
      const a=(i-2)*.52,r=2+3*k
      ctx.beginPath();ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r)
      ctx.lineTo(Math.cos(a)*(r+4+k*5),Math.sin(a)*(r+4+k*5));ctx.stroke()
    }
    ctx.restore()
  }
}
