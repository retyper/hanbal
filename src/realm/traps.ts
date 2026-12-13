/**
 * 함정 놓기 — 목책을 두른 고을이 나무·곡식·쇠로 성벽 밖에 놓는 한 번 쓰는 방비 (형 12-14).
 * 명령한 달에 바로 놓인다(싸움보다 먼저). 적이 밟은 만큼 사라지고 남은 것은 다음 싸움까지 간다.
 * 다시 놓으면 모자란 자리만 채우고 값도 그만큼만 든다. 고을을 잃으면 없어진다.
 */
import { P } from '../tune/params.ts'
import type { TrapKind } from '../field/types.ts'
import { addGood, goodOf, stockOf } from './economy.ts'
import type { Good, Order, Realm, ReportLine, RNode } from './types.ts'

export const TRAP_KINDS: readonly TrapKind[] = ['pit', 'caltrop']
export const trapsAt = (n: RNode | undefined, what: TrapKind): number => n?.traps?.[what] ?? 0

/** 모자란 자리를 채우는 값 — 다 차 있으면 null */
export function trapCost(n: RNode | undefined, what: TrapKind): Partial<Record<Good, number>> | null {
  const R = P.realm, full = P.field.trapSetMax, need = full - trapsAt(n, what)
  if (need <= 0) return null
  const part = (x: number): number => Math.ceil(x * need / full)
  return what === 'pit' ? { wood: part(R.trapPitWood), grain: part(R.trapPitGrain) } : { iron: part(R.trapCaltropIron) }
}

export function canTrap(r: Realm, faction: string, node: string, what: TrapKind): boolean {
  const n = r.nodes[node]
  if (n === undefined || n.owner !== faction || !n.tags.includes('palisade')) return false
  const c = trapCost(n, what)
  if (c === null) return false
  const s = stockOf(r, faction)
  return (Object.entries(c) as [Good, number][]).every(([g, v]) => goodOf(s, g) >= v)
}

export function applyTrap(r: Realm, o: Extract<Order, { kind: 'trap' }>, lines: ReportLine[]): void {
  if (!canTrap(r, o.faction, o.node, o.what)) return
  const n = r.nodes[o.node]!
  for (const [g, v] of Object.entries(trapCost(n, o.what)!) as [Good, number][]) addGood(r, o.faction, g, -v)
  n.traps = { ...n.traps, [o.what]: P.field.trapSetMax }
  lines.push({ kind: 'trap', faction: o.faction, node: o.node, what: o.what })
}

/** 성 배수에 얹는 몫 — 맡겨 둔 싸움(카드·자동)에서 함정이 하는 일 */
export function trapFort(n: RNode): number {
  return TRAP_KINDS.reduce((m, k) => m * (1 + (P.realm.trapFort - 1) * trapsAt(n, k) / P.field.trapSetMax), 1)
}

/** 싸움이 끝났다 — 전장에서 센 수가 있으면 그대로, 맡긴 싸움이면 trapAutoKeep 만큼만 남는다. 고을을 잃으면 없다 */
export function spendTraps(n: RNode, lost: boolean, left: Readonly<Record<TrapKind, number>> | undefined): Record<TrapKind, number> | null {
  if (n.traps === undefined) return null
  const was: Record<TrapKind, number> = { pit: trapsAt(n, 'pit'), caltrop: trapsAt(n, 'caltrop') }
  const keep = (k: TrapKind): number => lost ? 0 : Math.min(was[k], left?.[k] ?? Math.floor(was[k] * P.realm.trapAutoKeep))
  const now = { pit: keep('pit'), caltrop: keep('caltrop') }
  if (now.pit + now.caltrop > 0) n.traps = now
  else delete n.traps
  return { pit: was.pit - now.pit, caltrop: was.caltrop - now.caltrop }
}
