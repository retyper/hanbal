import type { FighterAtlas } from './fighter-motion.ts'
import type { RepresentativeGrab } from './representative-motion.ts'
import type { Kit } from '../raid/haebi.ts'

// Distances are fractions of the victim's standing height, tilt is in radians.
const reactions = {
  axe:    { push: .23, lift: .10, lean: .30, crouch: .16, duration: .48 },
  spear:  { push: .18, lift: .16, lean: .25, crouch: .15, duration: .46 },
  sword:  { push: .24, lift: .06, lean: .24, crouch: .06, duration: .34 },
  dagger: { push: .10, lift: .03, lean: .19, crouch: .04, duration: .21 },
  whip:   { push: .09, lift: .02, lean: .17, crouch: .03, duration: .17 },
  bow:    { push: .16, lift: .04, lean: .22, crouch: .04, duration: .31 },
  sling:  { push: .20, lift: .07, lean: .26, crouch: .08, duration: .36 },
  magic:  { push: .12, lift: .23, lean: .16, crouch: .05, duration: .53 },
} satisfies Record<Kit, {push:number; lift:number; lean:number; crouch:number; duration:number}>

export function grabReaction(move: RepresentativeGrab, atlas: FighterAtlas, ageTicks: number,
  lastBeat: number | undefined, hz: number, defeated: boolean) {
  const rest = atlas.idle[0] ?? 0
  const pose = { frame: rest, push: 0, lift: 0, lean: 0, crouch: 0, slide: 0 }
  if (lastBeat === undefined) return pose
  const style = reactions[move.kit]
  for (let beat = 0; beat <= lastBeat; beat++) {
    const age = (ageTicks - Math.max(1, Math.round(move.beats[beat]! * hz))) / hz
    const final = beat === move.beats.length - 1 || (defeated && beat === lastBeat)
    const u = Math.max(0, Math.min(1, age / style.duration))
    if (final) pose.slide = u * u * (3 - 2 * u)
    if (age < 0 || u >= 1) continue
    const weight = move.beats.length === 1 || final ? 1 : .62
    const snap = Math.min(1, .38 + u * 8) * (1-u) ** 2
    const arc = 4 * u * (1-u)
    pose.push += style.push * weight * snap
    pose.lift += style.lift * weight * arc
    pose.lean += style.lean * weight * snap
    pose.crouch += style.crouch * weight * Math.max(0, 1-u*5)
    const hurt = atlas.plan?.hurt
    const nextBeat = move.beats[beat + 1]
    const compressFor = Math.min(.24 * style.duration,
      nextBeat === undefined ? Infinity : (nextBeat - move.beats[beat]!) * .45)
    pose.frame = (age < compressFor ? hurt?.[0] : hurt?.[1]) ?? atlas.hit
  }
  if (defeated && pose.frame === rest) pose.frame = atlas.hit
  return pose
}
