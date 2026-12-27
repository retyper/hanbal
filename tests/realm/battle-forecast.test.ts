/**
 * 싸우기 전의 말과 실제가 맞나 (12-25) — 판세 범위 · 적의 사람 수 · 결과 판의 까닭 · 곡식 예보.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { startTutorial } from '../../src/realm/data/regions/tutorial.ts'
import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { advance, forceOf, otherEnd, tripTurns } from '../../src/realm/season.ts'
import { headcount } from '../../src/realm/battle.ts'
import { aiOrders } from '../../src/realm/ai.ts'
import { arrivalSupply, militiaMen, monthSupplyDraw } from '../../src/realm/economy.ts'
import { approachMoves, fightGroups, foeHeads, jointMove, legsTo, movesOf, movesSeen, type Leg } from '../../src/realm/estimate.ts'
import { rehearse } from '../../src/realm/warroom.ts'
import { tallyOf } from '../../src/ui/realm/battletally.ts'
import type { Army, Order, Realm, REdge, ReportLine } from '../../src/realm/types.ts'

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

  // 비평 12-27: 군막은 연 군대 하나만 셈해 35~45% 라고 했는데, 그 달 다른 군대도 같은 곳에 닿아 4,395명이 함께 섰다.
  // 한 달 늦은 군대는 뺐더니 25~35% 라던 싸움이 68% 였다 — 판정은 그 군대도 원군으로 세운다 (season.waveOf)
  it('한 싸움에 함께 설 우리 군대를 더한 판세 — 어느 군대로 열든 같고, 함께 선 군대와 이길 몫이 싸움과 맞는다 · 한 달 늦은 군대도 선다', () => {
    for (const late of [3, 2]) for (const men of [40, 60, 120]) {
      const r = startRegion('mahan', 1, 'baekje'), me = r.player, to = 'mh-asan'
      for (const a of Object.values(r.armies)) if (a.faction === me) delete r.armies[a.id]
      const roads = Object.values(r.edges).filter((e) => otherEnd(e, to) !== null)
      const put = (id: string, e: REdge, at: string, left?: number): Army => (r.armies[id] = {
        id, faction: me, hero: null, mix: { spear: men }, equip: 'bronze', morale: 1, at, food: 9, foodValue: 0,
        march: left === undefined ? null : { from: at, to, edge: e.id, left, ambush: false, aim: r.nodes[to]!.owner },
      })
      const [e1, e2] = roads.filter((e) => tripTurns(r, { mix: { spear: men }, faction: me, hero: null } as unknown as Army, e) === 1) as [REdge, REdge]
      const one = put('a-one', e1, otherEnd(e1, to)!), two = put('a-two', e2, otherEnd(e2, to)!)
      put('b-road', e1, otherEnd(e1, to)!, 1) // 지난달 떠나 이번 달 닿는다
      put('c-late', e2, otherEnd(e2, to)!, late) // 두 달 늦으면 따로, 한 달 늦으면 뒤늦은 원군 (reliefReach)
      put('d-home', e2, otherEnd(e2, to)!) // 떠나지 않는다
      const legs = legsTo(r, me, to, { [one.id]: { edge: e1.id }, [two.id]: { edge: e2.id } })
      assert.deepEqual(legs.map((x) => [x.army.id, x.seasons]), [['a-one', 1], ['a-two', 1], ['b-road', 1], ['c-late', late]])
      const now = fightGroups(r, legs)[0]!
      assert.equal(now.length, late === 2 ? 4 : 3)
      const seen = (a: Army, e: REdge) => {
        const m = movesSeen(r, me, a).find((x) => x.edge.id === e.id)!
        const j = jointMove(r, me, a, m, now)
        assert.equal(jointMove(r, me, a, m, now.filter((x) => x.army.id === a.id)), m, '혼자면 그 군대의 셈 그대로')
        assert.deepEqual(approachMoves(r, me, a, j).find((x) => x.ap === 'road')!.hit, j.win)
        return { alone: m.win!, all: j.win! }
      }
      const s1 = seen(one, e1), s2 = seen(two, e2)
      s1.all.forEach((p, i) => assert.ok(Math.abs(p - s2.all[i]!) < 1e-9, '어느 군대로 열든 같은 판세'))
      const { report } = advance(r, [one, two].map((a, i) => ({ kind: 'march', army: a.id, edge: [e1, e2][i]!.id, ambush: false })))
      const b = report.lines.find((l) => l.kind === 'battle' && l.node === to)
      assert.ok(b?.kind === 'battle')
      assert.deepEqual([b.attacker, ...b.allies].sort(), now.map((x) => x.army.id), '함께 선 군대')
      assert.ok(s1.all[0] <= b.p && b.p <= s1.all[1], `${men}명씩 · ${late}달: ${s1.all} 에 ${b.p}`)
      assert.ok(s1.alone[1] < b.p, '하나만 셈하면 판세가 낮다')
    }
  })

  it('누가 함께 싸우나 — 첫 군대가 닿고 reliefReach 달 안이면 함께, 그보다 늦으면 다음 싸움 · 계절 시계 판은 같은 때 닿아야 함께', () => {
    const r = startRegion('mahan', 1, 'baekje'), e = Object.values(r.edges)[0]!, any = Object.values(r.armies)[0]!
    const leg = (id: string, seasons: number): Leg => ({ army: { ...any, id }, edge: e, seasons })
    const who = (x: Realm): string[][] => fightGroups(x, [leg('c', 3), leg('b', 2), leg('z', 1), leg('a', 2)]).map((g) => g.map((l) => l.army.id))
    assert.deepEqual(who(r), [['z', 'a', 'b'], ['c']], '무리의 첫째는 가장 먼저 닿는 군대')
    delete (r as { clock?: 'month' }).clock // 옛 저장 — 한 턴이 한 계절
    assert.deepEqual(who(r), [['z'], ['a', 'b'], ['c']])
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
