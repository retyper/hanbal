import type {HaebiRun, Kit} from './haebi.ts'
import {isRepresentative} from './signature-moves.ts'

export interface BasicSwing {
  started: number
  duration: number
  contact: number
  angle: number
  target: number
  face: number
  row: number
  released: boolean
}

// An attack occupies only part of its cooldown. At high haste the entire phrase
// contracts together, leaving the release-to-release interval intact.
const timing: Record<Kit, readonly [seconds:number, contactFraction:number]> = {
  sword:[.55,.43], dagger:[.34,.40], spear:[.54,.48], axe:[.72,.56],
  bow:[.53,.57], sling:[.61,.58], whip:[.48,.46], magic:[.62,.51],
}

export function basicFile(sprite:string,kit:Kit):string|null {
  return isRepresentative(sprite,kit) || kit==='spear' && sprite==='haesol' ? 'raid/basic-'+sprite+'.webp' : null
}

/** Ara's final recovery pose is the same authored pose as her neutral cel. */
export function basicRecoveryFrame(sprite: string, cel: number): number | null {
  return sprite === 'ara' && (cel === 7 || cel === 15) ? 0 : null
}

export function beginBasic(s:HaebiRun, interval:number, angle:number, target:number) {
  const [seconds, fraction]=timing[s.kit]
  const duration=Math.min(seconds,interval)
  const row=(s.basicCount??0)%2
  s.basicCount=(s.basicCount??0)+1
  s.basicSwing={started:s.t,duration,contact:duration*fraction,angle,target,face:Math.abs(Math.cos(angle))<.05?s.face:Math.sign(Math.cos(angle)),row,released:false}
}

export function basicFrame(swing:BasicSwing,time:number):number {
  const age=Math.max(0,time-swing.started)
  const prep=age/swing.contact
  const tail=(age-swing.contact)/(swing.duration-swing.contact)
  const cel=prep<.24?0:prep<.56?1:prep<.81?2:prep<1-1e-9?3:tail<.14?4:tail<.42?5:tail<.72?6:7
  return swing.row*8+cel
}
