/**
 * 징병 칸의 셈 — 「n명 뽑기」의 n.
 * 단추에 적는 수 · −/＋ 가 바꾸는 수 · 명령에 드는 수가 모두 이 셈을 쓴다.
 * 따로 셈하던 때에는 단추가 15명이라 적고 명령은 100명을 담아, 엔진이 그 누름을 통째로 버렸다 (검수 12-27).
 */
import { catapultCrew, draftLimit } from '../../realm/economy.ts'
import type { UnitKind } from '../../realm/battle.ts'
import type { Order, Realm } from '../../realm/types.ts'
import { P } from '../../tune/params.ts'

/** 이 고을에서 이 병종으로 이번에 더 뽑을 수 있는 수 — 이미 뽑기로 한 것을 뺀다 */
export function draftRoom(r: Realm, faction: string, node: string, unit: UnitKind, musters: readonly Order[]): number {
  const done = musters.reduce((s, o) => s + (o.kind === 'draft' && o.node === node ? o.n : 0), 0)
  return Math.max(0, Math.min(draftLimit(r, faction, node), draftLimit(r, faction, node, unit)) - done)
}

/** 뽑을 수 — picked 는 −/＋ 로 고른 수(안 골랐으면 처음 권하는 수) · crew 는 한 대를 다루는 사람 수(투석기 · 나머지는 1) */
export function draftWant(room: number, picked: number | undefined, crew: number): number {
  return Math.floor(Math.min(room, picked ?? Math.max(P.realm.draftMinLot, crew)) / crew) * crew
}

/**
 * 적어 둔 징병을 지금 판의 한도에 맞춘다. `r` 은 개척 · 백성 배치를 먼저 해 본 판.
 * 끝까지 뽑기로 한 고을에서 개척단을 꾸리면 집이 줄어 한도도 준다: 그대로 두면 엔진이 그 징병을 통째로 버렸다 (103번 가운데 101번 · 검수 12-27)
 */
export function fitDrafts(r: Realm, faction: string, musters: readonly Order[]): Order[] {
  const out: Order[] = []
  for (const o of musters) {
    if (o.kind !== 'draft') { out.push(o); continue }
    const crew = o.unit === 'catapult' ? catapultCrew() : 1
    const done = out.reduce((s, x) => s + (x.kind === 'draft' && x.node === o.node ? x.n : 0), 0)
    const n = Math.floor(Math.min(o.n, draftLimit(r, faction, o.node, o.unit) - done) / crew) * crew
    if (n > 0) out.push(n === o.n ? o : { ...o, n })
  }
  return out
}
