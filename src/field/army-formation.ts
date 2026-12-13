import { P } from '../tune/params.ts'
import { HERO_DIR, type InputGroup, type MoveFormation, type Point } from './types.ts'

export const FORMATION_PRESETS = [
  { width: 1150, rear: 5, wings: 2, spread: 1, wedge: false },
  { width: 760, rear: 8, wings: 4, spread: 2, wedge: true },
  { width: 1450, rear: 5, wings: -2, spread: 4, wedge: false },
] as const

export function wedgeFallBack(lateral: number): number {
  return Math.min(8 * P.field.unit, Math.trunc(Math.abs(lateral) * 5 / 4))
}

interface Rank { g: InputGroup; width: number; depth: number }
type Preset = typeof FORMATION_PRESETS[number]

/** Place the front and bows on the same axis, with cavalry protecting opposite flanks. */
export function armyFormationTargets(ranks: readonly Rank[], at: Point, shape: MoveFormation,
  preset: Preset, bounds: Point) {
  const gap = P.field.unit
  const front = ranks.find(rank => rank.g === 0)
  const bows = ranks.find(rank => rank.g === 1)
  const coreWidth = Math.max(front?.width ?? 0, bows?.width ?? 0)
  const [du,dv] = HERO_DIR[shape.dir]!
  const wedgeDepth = preset.wedge && front ? wedgeFallBack(front.width / 2) : 0
  const rear = Math.max(preset.rear * gap, wedgeDepth + ((front?.depth ?? 0) + (bows?.depth ?? 0)) / 2 + gap)
  const places = ranks.map(rank => {
    const flank = rank.g === 2 ? -1 : rank.g === 4 ? 1 : 0
    const side = flank * ((coreWidth + rank.width) / 2 + preset.spread * gap)
    const back = flank ? preset.wings * gap : rank.g === 1 ? rear :
      rank.g === 5 ? rear + ((bows?.depth ?? 0) + rank.depth) / 2 + gap : 0
    return { g:rank.g, u: Math.round((-dv * side - du * back) / 1000),
      v: Math.round((du * side - dv * back) / 1000),
      ru: Math.ceil((Math.abs(du)*rank.depth + Math.abs(dv)*rank.width)/2000),
      rv: Math.ceil((Math.abs(dv)*rank.depth + Math.abs(du)*rank.width)/2000) }
  })
  // Slide the whole army inward before the individual ranks meet a map edge.
  function anchor(value:number, lo:number, hi:number) {
    return lo<=hi ? Math.max(lo,Math.min(hi,value)) : Math.round((lo+hi)/2)
  }
  const u=anchor(at.u,Math.max(0,...places.map(p=>p.ru-p.u)),Math.min(bounds.u,...places.map(p=>bounds.u-p.ru-p.u)))
  const v=anchor(at.v,Math.max(0,...places.map(p=>p.rv-p.v)),Math.min(bounds.v,...places.map(p=>bounds.v-p.rv-p.v)))
  return places.map(p => ({ g: p.g, u: u + p.u, v: v + p.v, formation: p.g === 0 && preset.wedge ? { ...shape, wedge: true as const } : shape }))
}
