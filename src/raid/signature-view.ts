import { drawWeaponTrail } from '../duel/weapon-trail.ts'
import { signatureTrail } from '../duel/skill-trail.ts'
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
  const trail = { ...signatureTrail(kit, time, classic), cel: n }
  drawWeaponTrail(ctx, 'back', trail, { rect }, reduced)
  ctx.drawImage(art, ...crop, ...rect)
  drawWeaponTrail(ctx, 'front', trail, { rect }, reduced)
}
