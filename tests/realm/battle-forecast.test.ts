/**
 * 싸우기 전의 말과 실제가 맞나 (12-25) — 판세 범위 · 적의 사람 수 · 결과 판의 까닭 · 곡식 예보.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { startTutorial } from '../../src/realm/data/regions/tutorial.ts'
import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { advance, forceOf } from '../../src/realm/season.ts'
import { headcount } from '../../src/realm/battle.ts'
import { aiOrders } from '../../src/realm/ai.ts'
import { arrivalSupply, militiaMen, monthSupplyDraw } from '../../src/realm/economy.ts'
import { foeHeads, movesOf, movesSeen } from '../../src/realm/estimate.ts'
import { rehearse } from '../../src/realm/warroom.ts'
import { tallyOf } from '../../src/ui/realm/battletally.ts'
import type { Order, ReportLine } from '../../src/realm/types.ts'

describe('싸우기 전의 셈', () => {
  it('배우는 판 — 적의 사람 수 범위가 나와 막는 장정까지 담고, 판세 범위가 닿았을 때의 이길 몫을 담는다', () => {
    let seen = 0
    for (let seed = 1; seed <= 4; seed++) {
      let r = startTutorial(seed)
      for (let t = 0; t < 6; t++) {
        const a = r.armies['a-us']
        if (a === undefined || r.outcome) break
        const m = a.march === null ? movesSeen(r, r.player, a).find((x) => x.hostile) : undefined
        const orders: Order[] = [...(m !== undefined ? [{ kind: 'march', army: a.id, edge: m.edge.id, ambush: false } as Order] : []), ...aiOrders(r)]
        const h = m !== undefined ? foeHeads(r, r.player, m.to) : null
        if (m !== undefined && h !== null) {
          const real = militiaMen(r, m.to) + Object.values(r.armies).filter((x) => x.at === m.to && x.march === null).reduce((s, x) => s + headcount(forceOf(r, x)), 0)
          assert.ok(h.all[0] <= real && real <= h.all[1], `시드 ${seed}: ${h.all} 에 ${real}`)
        }
        const l = m !== undefined && m.win !== null ? battleOf(r, orders) : null
        if (l !== null && m!.win !== null) {
          assert.ok(m!.win[0] <= l.p + 1e-9 && l.p <= m!.win[1] + 1e-9, `시드 ${seed}: ${m!.win} 에 ${l.p}`)
          seen++
        }
        r = advance(r, orders).next
      }
    }
    assert.ok(seen >= 2, `견준 싸움 ${seen}`)
  })

  it('명령을 고르는 셈(AI · 대리 진행)은 넓히지 않는다 (판의 흐름이 바뀌지 않게)', () => {
    const r = startTutorial(1)
    const { next } = advance(r, aiOrders(r))
    const a = next.armies['a-us']!
    const wide = movesSeen(next, next.player, a).filter((x) => x.win !== null)
    const same = movesOf(next, next.player, a).filter((x) => x.win !== null)
    wide.forEach((x, i) => { assert.ok(same[i]!.win![0] > x.win![0]); assert.equal(same[i]!.win![1], x.win![1]) })
  })

  it('다음 달 닿는 군대가 채울 군량도 예보에 든다', () => {
    const r = startRegion('byeonhan-mini', 1, 'us')
    const a = r.armies['a-us']!
    const e = Object.values(r.edges).find((x) => x.a === a.at || x.b === a.at)!
    const to = e.a === a.at ? e.b : e.a
    r.nodes[to]!.owner = r.player
    a.food = 1
    a.march = { from: a.at, to, edge: e.id, left: 1, ambush: false, aim: r.player }
    assert.equal(monthSupplyDraw(r, r.player), 0)
    const before = r.stock[r.player]!.grain
    const want = arrivalSupply(r, r.player).own
    assert.ok(want > 0)
    assert.equal(before - advance(r, []).next.stock[r.player]!.grain, want)
  })

  it('결과 판 — 등급을 깎은 가장 큰 것 하나를 말하고, 앞 판에 없던 군대라도 이끈 장수가 선다', () => {
    const prev = byeonhanMini(1), me = prev.player, foe = Object.keys(prev.factions).find((f) => f !== me)!
    const hero = Object.values(prev.heroes).find((h) => h.faction === me)!.id
    const node = Object.keys(prev.nodes)[0]!
    const line = { kind: 'battle', node, attacker: 'a-new', allies: [], atkFaction: me, defender: foe, outcome: 'win', pincer: false, ambush: 'none', p: 0.6, captured: null, killed: null, militia: 0,
      men: { a0: 100, a1: 60, d0: 100, d1: 95 }, start: { men: [100, 100], heroes: [hero, null] } } as unknown as ReportLine
    const T = tallyOf(prev, structuredClone(prev), [line], me)[0]!
    assert.equal(T.hero, hero)
    assert.equal(T.rank, 'C')
    assert.match(T.why ?? '', /뿐이라|only/) // 그냥 이긴 판에서 적을 거의 못 쓰러뜨렸다 (달아난 적은 벌점이 아니다 · 형 12-26)
  })
})

function battleOf(r: ReturnType<typeof startTutorial>, orders: readonly Order[]): { p: number } | null {
  // 길이 몇 달이면 닿는 달까지 넘긴다
  let x = r
  let os = orders
  for (let i = 0; i < 4; i++) {
    const l = rehearse(x, os, {}, null, r.player).line
    if (l !== null && l !== undefined) return l
    x = advance(x, os).next
    os = aiOrders(x)
  }
  return null
}
