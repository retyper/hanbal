import {signatureCel,type SignatureKit} from './signature-moves.ts'

// All six plates share a 188-pixel standing height and a heel line at 242.
// Horizontal origins follow the stance, leaving room for the extending weapon.
const stanceX:Record<SignatureKit,number>={axe:128,sword:102,bow:140,magic:116,sling:124,whip:91}
const cell=256
const unitsPerPixel=50/188
export function drawSignature(ctx: CanvasRenderingContext2D, art:HTMLImageElement, kit:SignatureKit,time:number) {
  const n=signatureCel(kit,time)
  ctx.drawImage(art,n%4*cell,Math.floor(n/4)*cell,cell,cell,-stanceX[kit]*unitsPerPixel,-242*unitsPerPixel,cell*unitsPerPixel,cell*unitsPerPixel)
}
