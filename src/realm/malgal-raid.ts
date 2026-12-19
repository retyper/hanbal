import { roll } from '../core/rng.ts'
import { P } from '../tune/params.ts'
import { DEMO } from './edition.ts'
import type { Realm, ReportLine } from './types.ts'

/** 예고의 숫자를 저장해 불러왔을 때도 같은 조건으로 판정한다. */
export interface MalgalRaid {
  readonly node: string
  readonly faction: string
  readonly due: number
  readonly defenders: number
  readonly grain: number
  readonly iron: number
  readonly households: number
}

export function malgalTurnsLeft(r: Realm, raid: MalgalRaid): number {
  return Math.max(1, raid.due - r.season + 1)
}

export function malgalGarrison(r: Realm, raid: MalgalRaid): number {
  let men = 0
  for (const army of Object.values(r.armies)) {
    if (army.faction !== raid.faction || army.at !== raid.node || army.march !== null) continue
    men += Object.values(army.mix).reduce((n, v) => n + (v ?? 0), 0)
  }
  return men
}

function announceMalgalRaid(r: Realm, lines: ReportLine[]): void {
  const R = P.realm
  const then = r.season + 1
  if (then < R.malgalFirstTurn) return

  const owned = new Set(Object.values(r.nodes).filter(n => n.owner === r.player).map(n => n.id))
  const border = new Set<string>()
  for (const { a, b } of Object.values(r.edges)) {
    if (owned.has(a) && !owned.has(b) && r.nodes[b]?.kind !== 'sodo') border.add(a)
    if (owned.has(b) && !owned.has(a) && r.nodes[a]?.kind !== 'sodo') border.add(b)
  }
  const towns = [...border].sort().filter(id => {
    const n = r.nodes[id]!
    return id !== r.factions[r.player]?.capital && n.hh > 0 && (n.kind === 'village' || n.kind === 'port')
  })
  if (towns.length === 0) return

  const node = towns[Math.floor(roll(r.seed, then, 'malgal-raid') * towns.length)]!
  const raid: MalgalRaid = {
    node, faction: r.player, due: then + R.malgalWarningTurns - 1, defenders: R.malgalDefenders,
    grain: R.malgalRewardGrain, iron: R.malgalRewardIron, households: R.malgalLostHouseholds,
  }
  r.malgalRaid = raid
  lines.push({ kind: 'malgal-warning', raid })
}

/** 한 판에 한 번. 이동·징병을 처리한 그 자리에 서 있는 군대로 막는다. */
export function stepMalgalRaid(r: Realm, lines: ReportLine[]): void {
  if (DEMO || r.scenario?.id !== 'jumong' || r.player !== 'goguryeo' || r.outcome != null) return
  if (r.malgalRaid === undefined) {
    announceMalgalRaid(r, lines)
    return
  }
  const raid = r.malgalRaid
  if (raid === null) return
  const n = r.nodes[raid.node]
  const stock = r.stock[raid.faction]
  const valid = n?.owner === raid.faction && stock !== undefined
  if (valid && r.season < raid.due) return
  r.malgalRaid = null
  if (!valid) {
    lines.push({ kind: 'malgal-result', faction: raid.faction, node: raid.node, outcome: 'cancelled', grain: 0, iron: 0, households: 0 })
    return
  }
  if (malgalGarrison(r, raid) >= raid.defenders) {
    stock.grain += raid.grain
    stock.iron += raid.iron
    lines.push({ kind: 'malgal-result', faction: raid.faction, node: raid.node, outcome: 'held', grain: raid.grain, iron: raid.iron, households: 0 })
    return
  }
  const households = Math.min(Math.max(0, Math.floor(n.hh)), raid.households)
  n.hh -= households
  lines.push({ kind: 'malgal-result', faction: raid.faction, node: raid.node, outcome: 'looted', grain: 0, iron: 0, households })
}
