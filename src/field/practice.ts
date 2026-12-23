import { LAB_DEFAULT, LAB_MAPS, LAB_PRESETS, LAB_REINF, PRACTICE_GROUND, type LabConfig, type PracticeGround } from './scenario.ts'
import { FIELD_SEASONS } from './types.ts'
import type { Key } from '../i18n/ko.ts'

type Group = 'ground' | 'siege' | 'season' | 'relief' | 'tactics'
interface Practice { id: string; group: Group; label: Key; settings: Partial<LabConfig> }
const preset = (id: string, group: Group, settings: Partial<LabConfig>): Practice =>
  ({ id, group, label: `lab.practice.${id}` as Key, settings })
const fortifications: Array<[string, Partial<PracticeGround>]> = [
  ['earth', { earthwall: true }], ['heights', { highland: true }],
  ['highFord', { highland: true, river: true }],
  ['palace', { palace: true, palisade: true, moat: true }],
  ['citadel', { river: true, palisade: true, moat: true, earthwall: true, highland: true, palace: true }],
]
// Both outcomes use the same night column and standing garrison. The gate and alert change.
const nightForces: LabConfig['sides'] = [
  { front: { kind:'spear', men:160 }, bows:{ kind:'bow', men:40 }, horse:0 },
  { front: { kind:'spear', men:200 }, bows:{ kind:'bow', men:80 }, horse:0 },
]
export const PRACTICES: readonly Practice[] = [
  ...LAB_MAPS.filter(m => m !== 'site' && m !== 'cross').map((map): Practice => ({
    id: map, group: ['mix', 'meet', 'high', 'river', 'riverDef', 'ambushOk', 'ambushBad'].includes(map) ? 'ground' : 'siege',
    label: `lab.map.${map}`, settings: map === 'ambushOk' || map === 'ambushBad'
      ? { map, sides: nightForces, foe:1000, spread:0 } : { map },
  })),
  ...fortifications.flatMap(([id, ground]) => ([1, 0] as const).map(defender =>
    preset(id + (defender === 0 ? 'Def' : ''), 'siege', { map: 'site', ground: { ...PRACTICE_GROUND, ...ground, defender } }))),
  preset('engine', 'siege', { map: 'stake', engines: [2, 0], foe: 1000, spread: 0 }),
  preset('engineDef', 'siege', { map: 'stakeDef', engines: [0, 2], foe: 850, spread: 0 }),
  ...FIELD_SEASONS.map((season): Practice => ({ id: season, group: 'season', label: `lab.season.${season}`, settings: { season } })),
  preset('rescue', 'relief', { rescue: true, seed: 4 }),
  preset('holding', 'relief', { rescue: true, seed: 4, sides: [LAB_PRESETS.even, LAB_PRESETS.small], foe: 300, spread: 0 }),
  preset('summon', 'relief', { reinf: [LAB_REINF[0], null] }),
  preset('allied', 'relief', { reinf: [{ ...LAB_REINF[0], kind: 'spear', sec: 15 }, null] }),
  preset('enemy', 'relief', { reinf: [null, { ...LAB_REINF[1], sec: 20 }] }),
  preset('both', 'relief', { reinf: [LAB_REINF[0], { ...LAB_REINF[1], sec: 20 }] }),
  preset('downhill', 'tactics', { map: 'high', hillHold: false, sides: [LAB_PRESETS.even, LAB_PRESETS.horse] }),
  preset('fleet', 'ground', { map: 'site', ground: { ...PRACTICE_GROUND, fleet: true } }),
  preset('landing', 'ground', { map: 'site', ground: { ...PRACTICE_GROUND, landing: 'sea' } }),
  preset('landingMud', 'ground', { map: 'site', ground: { ...PRACTICE_GROUND, landing: 'mudflat' } }),
  preset('flank', 'tactics', { map: 'meet', sides: [LAB_PRESETS.horse, LAB_PRESETS.foot], tricks: true }),
  preset('volley', 'tactics', { map: 'site', ground: { ...PRACTICE_GROUND, highland: true, defender: 0 },
    sides: [{ front: { kind: 'shield', men: 500 }, bows: { kind: 'crossbow', men: 600 }, horse: 100 }, LAB_PRESETS.foot] }),
  preset('outnumbered', 'tactics', { sides: [LAB_PRESETS.militia, LAB_PRESETS.foot], foe: 1600, spread: 0, tricks: true }),
  preset('advantage', 'tactics', { sides: [LAB_PRESETS.foot, LAB_PRESETS.small], foe: 650, spread: 0 }),
]
export function practiceConfig(id: string | null): LabConfig | undefined {
  const item = PRACTICES.find(p => p.id === id)
  return item && structuredClone({ ...LAB_DEFAULT, ...item.settings })
}
