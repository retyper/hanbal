import type {Kit} from './haebi.ts'

export type SignatureKit = Exclude<Kit,'spear'|'dagger'>

// Seconds from the end of the cut-in. The eighth picture is the gameplay release.
// The last pose has time to settle before blending into the field sprite.
export const signatureMoves = {
  axe:   { actor:'haebi', frames:[0,.07,.16,.25,.36,.45,.51,.55,.64,.70,.83,.98], end:1.08 },
  sword: { actor:'ara', frames:[0,.05,.11,.19,.25,.29,.32,.35,.41,.52,.63,.73], end:.84 },
  bow:   { actor:'jumong', frames:[0,.06,.14,.22,.30,.38,.45,.56,.61,.69,.78,.89], end:.99 },
  magic: { actor:'gaon', frames:[0,.08,.16,.25,.35,.45,.54,.64,.72,.82,.93,1.04], end:1.16 },
  sling: { actor:'base-g-38-chopal-palmae', frames:[0,.08,.16,.24,.31,.38,.45,.50,.56,.64,.78,.91], end:1.03 },
  whip:  { actor:'malgalgi', frames:[0,.06,.14,.22,.29,.35,.39,.43,.51,.64,.77,.90], end:1.03 },
} as const satisfies Record<SignatureKit,{actor:string;frames:readonly number[];end:number}>

export function signatureKit(kit:Kit):kit is SignatureKit {
  return kit!=='spear' && kit!=='dagger'
}
export function isRepresentative(sprite:string,kit:Kit) {
  return kit==='dagger' ? sprite==='sori' : signatureKit(kit) && signatureMoves[kit].actor===sprite
}
export function signatureCel(kit:SignatureKit,time:number):number {
  const keys=signatureMoves[kit].frames
  let index=0
  while(index+1<keys.length && time+1e-9>=keys[index+1]!) index++
  return index
}
