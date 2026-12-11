import type { Kit, Missile, Mob } from './haebi.ts'

export type ImpactWeapon = 'axe' | 'sword' | 'bow' | 'bell' | 'sling' | 'whip' | 'dagger'
export interface ImpactCue {
  weapon: ImpactWeapon
  angle?: number
  beat?: number
}
export interface WeaponImpact extends ImpactCue {
  angle: number
  x: number
  y: number
  time: number
  anchored: boolean
}

export function impactWeaponOf(kit: Kit): ImpactWeapon | undefined {
  return kit === 'spear' ? undefined : kit === 'magic' ? 'bell' : kit
}

export const missileImpactWeapon: Readonly<Partial<Record<Missile['kind'], ImpactWeapon>>> = {
  arrow: 'bow', rain: 'bow', wave: 'sword', knife: 'dagger',
  skip: 'sling', boulder: 'sling', gale: 'axe', soul: 'bell',
}

const mobImpacts = new WeakMap<Mob, WeaponImpact>()
export function rememberWeaponImpact(enemy: Mob, impact: WeaponImpact): void {
  mobImpacts.set(enemy, impact)
}

const MOTION = {
  axe:    { seconds: .23, travel: 8,  lift: 2, lean: .11, squash: .21, flash: .048 },
  sword:  { seconds: .22, travel: 12, lift: 2, lean: .21, squash: .06, flash: .04 },
  bow:    { seconds: .13, travel: 3,  lift: 0, lean: .10, squash: .06, flash: .027 },
  bell:   { seconds: .24, travel: 2,  lift: 1, lean: .035, squash: .12, flash: .03 },
  sling:  { seconds: .22, travel: 8,  lift: 4, lean: .10, squash: .14, flash: .047 },
  whip:   { seconds: .17, travel: 5,  lift: 0, lean: .22, squash: .075, flash: .033 },
  dagger: { seconds: .15, travel: 5,  lift: 1, lean: .16, squash: .045, flash: .028 },
} as const satisfies Record<ImpactWeapon, Record<string, number>>

export const DAGGER_CUTS = [-.96, .76, -.35, 1.05, -.12] as const

export function weaponImpactPose(impact: WeaponImpact, time: number) {
  const profile = MOTION[impact.weapon]
  const elapsed = time - impact.time
  if (elapsed < -1e-8 || elapsed >= profile.seconds - 1e-8) return null
  const age = Math.max(0, elapsed) / profile.seconds
  const decay = (1 - age) ** 2
  const travel = Math.sin(age * Math.PI) * (1 - age) * profile.travel * 2.5
  const dirX = Math.cos(impact.angle), dirY = Math.sin(impact.angle)
  const side = Math.abs(dirX) > .05 ? Math.sign(dirX) : 1
  const beatLean = impact.beat === undefined ? 0 : (DAGGER_CUTS[impact.beat] ?? 0) * .08
  const force = impact.anchored ? .38 : 1
  return {
    x: impact.anchored ? 0 : travel * dirX,
    y: impact.anchored ? 0 : travel * dirY - profile.lift * Math.sin(age * Math.PI),
    tilt: impact.anchored ? 0 : (profile.lean + beatLean) * side * decay,
    sx: 1 + profile.squash * .67 * decay * force,
    sy: 1 - profile.squash * decay * force,
    white: elapsed < profile.flash,
    hurt: age < .72,
  }
}

export function enemyWeaponImpactPose(enemy: Mob, time: number) {
  const impact = mobImpacts.get(enemy)
  return impact ? weaponImpactPose(impact, time) : null
}
