import type {Kit} from './haebi.ts'

export type SignatureKit = Exclude<Kit,'spear'|'dagger'>
// Authored at 60 Hz. Each boundary is the pouch crossing the same point.
// The last turn occupies seven ticks, one per painted angle, directly before the throw.
// Cel 3 carries the weighted pouch through the lower forward quadrant back to the starting angle.
const slingCircleCels = [4,5,6,7,8,9,10,3] as const
const slingTurns = [15,49,70,83,90].map(tick=>tick/60)
export function slingTurnAt(time:number):number {
  for (let i=slingTurns.length-2;i>=0;i--) {
    if (time+1e-9>=slingTurns[i]!) return i+1
  }
  return 0
}

// Chart in seconds after the cut-in. The release cel drives both the simulation and art.
export const signatureMoves = {
  axe:   {actor:'haebi', frames:[0,.07,.15,.24,.34,.44,.55,.65,.74,.82,.88,.93,.98,1.04,1.12,1.20,1.28,1.37,1.46,1.55,1.64,1.73,1.82,1.91],end:2.02},
  sword: {actor:'ara', frames:[0,.06,.13,.21,.30,.39,.48,.56,.63,.70,.76,.80,.85,.91,.97,1.045,1.14,1.25,1.32,1.40,1.48,1.56,1.64,1.72],end:1.83},
  bow:   {actor:'jumong', frames:[0,.075,.14,.19,.24,.31,.40,.50,.61,.72,.84,.96,1.02,1.065,1.13,1.21,1.29,1.36,1.44,1.52,1.61,1.69,1.77,1.86],end:1.97},
  magic: {actor:'gaon', frames:[0,.07,.15,.24,.33,.43,.54,.64,.74,.83,.91,.99,1.08,1.20,1.32,1.42,1.51,1.59,1.67,1.75,1.83,1.92,2.01,2.11],end:2.22},
  sling: {actor:'base-g-38-chopal-palmae', frames:[0,.07,.14,.20,15/60,84/60,85/60,86/60,87/60,88/60,89/60,90/60,92/60,95/60,102/60,109/60,116/60,122/60,128/60,134/60,140/60,146/60,152/60,158/60],end:165/60},
  whip:  {actor:'malgalgi', frames:[0,.075,.15,.23,.31,.39,.48,.56,.63,.69,.75,.80,.85,.90,.97,1.05,1.13,1.21,1.29,1.37,1.45,1.53,1.61,1.69],end:1.79},
} as const satisfies Record<SignatureKit,{actor:string;frames:readonly number[];end:number}>

// The six impacts follow the painted hands from release through recoil.
const whipFrames = signatureMoves.whip.frames
export const whipVolley = [
  {time:whipFrames[12], damage:.28, angle:-.62, trail:.105},
  {time:whipFrames[13], damage:.25, angle: .48, trail:.095},
  {time:whipFrames[14], damage:.24, angle:-.24, trail:.095},
  {time:whipFrames[15], damage:.26, angle: .72, trail:.105},
  {time:whipFrames[16], damage:.31, angle:-.52, trail:.11},
  {time:whipFrames[17], damage:.66, angle: .16, trail:.19},
] as const

export const slingFlight=.42
export const releaseCel=12
export const classicSignature = {
  axe:[.55,1.08],sword:[.35,.84],bow:[.56,.99],magic:[.64,1.16],sling:[.50,1.03],whip:[.43,1.03],
} as const

export function signatureKit(kit:Kit):kit is SignatureKit {
  return kit!=='spear' && kit!=='dagger'
}
export function isRepresentative(sprite:string,kit:Kit) {
  return kit==='dagger' ? sprite==='sori' : signatureKit(kit) && signatureMoves[kit].actor===sprite
}
export function signatureCel(kit:SignatureKit,time:number,classic=false):number {
  const {frames:keys,end}=signatureMoves[kit]
  if(classic){
    const [oldContact,oldEnd]=classicSignature[kit], contact=keys[releaseCel]
    time=time<=oldContact ? time*contact/oldContact : contact+(time-oldContact)*(end-contact)/(oldEnd-oldContact)
  }
  if(kit==='sling' && time+1e-9<keys[11]!){
    const turn=slingTurnAt(time)
    if(turn>0){
      const start=slingTurns[turn-1]!, end=slingTurns[turn]!
      const progress=(time-start)/(end-start)
      const count=turn===slingTurns.length-1 ? slingCircleCels.length-1 : slingCircleCels.length
      return slingCircleCels[Math.min(count-1,Math.max(0,Math.floor(progress*count+1e-8)))]!
    }
  }
  let index=0
  while(index+1<keys.length && time+1e-9>=keys[index+1]!) index++
  return index
}

// All six plates share a 188-pixel standing height and a heel line at 242.
// Horizontal origins follow the stance, leaving room for the extending weapon.
const stanceX:Record<SignatureKit,number>={axe:128,sword:102,bow:140,magic:128,sling:98,whip:112}
const cell=256
const unitsPerPixel=50/188
export function signatureSpriteFrame(kit: SignatureKit, time: number, classic = false) {
  const id = signatureCel(kit, time, classic)
  return {
    id,
    crop: [id % 4 * cell, Math.floor(id / 4) * cell, cell, cell] as const,
    rect: [-stanceX[kit] * unitsPerPixel, -242 * unitsPerPixel, cell * unitsPerPixel, cell * unitsPerPixel] as const,
  }
}

