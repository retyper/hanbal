import type { Realm } from './types.ts'
import { relationOf } from './diplomacy.ts'
import { P } from '../tune/params.ts'

export interface RaidNewsChange {
  readonly node: string
  readonly low: number
  readonly high: number
}

/** 소식은 한 갈래 길을 건너 주인이 있는 고을의 주둔군에 닿는다. */
export function spreadRaidNews(r: Realm, source: string, victor: string, fillVictor = false): RaidNewsChange[] {
  const neighbors = new Set<string>()
  for (const edge of Object.values(r.edges)) {
    if (edge.a === source) neighbors.add(edge.b)
    if (edge.b === source) neighbors.add(edge.a)
  }
  neighbors.delete(source)

  const changes = new Map<string, RaidNewsChange>()
  const { moraleFloor, moraleMax, raidNewsMorale } = P.realm
  for (const army of Object.values(r.armies)) {
    const node = r.nodes[army.at]
    if (node?.owner !== army.faction || node.hh <= 0 || !neighbors.has(node.id) || army.march !== null) continue
    if (!Object.values(army.mix).some(n => n > 0)) continue

    const before = army.morale
    if (army.faction === victor) {
      army.morale = Math.max(before, fillVictor ? moraleMax : Math.min(moraleMax, before + raidNewsMorale))
    } else if (relationOf(r, victor, army.faction).state === 'war') {
      army.morale = Math.min(before, Math.max(moraleFloor, before - raidNewsMorale))
    }

    const change = Math.round(army.morale * 100) - Math.round(before * 100)
    if (!change) continue
    const prior = changes.get(node.id)
    changes.set(node.id, {
      node: node.id,
      low: Math.min(prior?.low ?? change, change),
      high: Math.max(prior?.high ?? change, change),
    })
  }
  return [...changes.values()].sort((a, b) => a.node.localeCompare(b.node))
}
