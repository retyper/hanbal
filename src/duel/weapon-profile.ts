import type { Kit } from '../raid/haebi.ts'

interface DuelWeapon {
  reach: number
  halfWidth: number
  windup: number
  recovery: number
  damage: number
}

// Arena distances are measured in the 100 × 52 field. Times are in seconds;
// damage is for an unguarded opponent at martial skill 5.
export const DUEL_WEAPONS: Readonly<Record<Kit, DuelWeapon>> = {
  sword:  { reach: 13, halfWidth: 7,   windup: .17, recovery: .31, damage: 12 },
  dagger: { reach: 10, halfWidth: 3,   windup: .10, recovery: .20, damage: 7 },
  axe:    { reach: 14, halfWidth: 9,   windup: .35, recovery: .46, damage: 20 },
  spear:  { reach: 20, halfWidth: 2.8, windup: .22, recovery: .36, damage: 14 },
  bow:    { reach: 43, halfWidth: 2,   windup: .30, recovery: .36, damage: 10 },
  sling:  { reach: 34, halfWidth: 3.8, windup: .37, recovery: .37, damage: 13 },
  whip:   { reach: 23, halfWidth: 4.8, windup: .13, recovery: .41, damage: 9 },
  magic:  { reach: 28, halfWidth: 6.5, windup: .41, recovery: .42, damage: 15 },
}

export function isRangedWeapon(kit: Kit): kit is 'bow' | 'sling' | 'magic' {
  return kit === 'bow' || kit === 'sling' || kit === 'magic'
}
