/**
 * 먼 곳으로 (src/realm/goal.ts · 형 10-25: "먼 곳으로도 이동시킬 수 있어야 · 매번 옆 고을을 선택해 줘야 하는 게 귀찮어")
 *
 *  - 갈 곳을 두면 닿을 때까지 계절마다 한 걸음씩 저절로 간다 · 닿으면 갈 곳이 지워진다
 *  - 지나는 고을은 우리·친한 나라·주인 없는 땅만 — 적 땅 너머는 닿을 곳이 아니다
 *  - 갈 곳 없이 직접 보내면 갈 곳을 지운다 · 같은 판이면 같은 길 (A1)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { startMahan } from '../../src/realm/data/regions/mahan.ts'
import { startYeongnam } from '../../src/realm/data/regions/yeongnam.ts'
import { goalAhead, goalReach } from '../../src/realm/goal.ts'
import { relationOf } from '../../src/realm/diplomacy.ts'
import { advance } from '../../src/realm/season.ts'
import type { Army, Order, Realm } from '../../src/realm/types.ts'

const mine = (r: Realm): Army => Object.values(r.armies).filter((a) => a.faction === r.player && a.march === null).sort((a, b) => (a.id < b.id ? -1 : 1))[0]!
/** 두 걸음 넘게 떨어진 우리 고을이나 빈땅 */
function farOwn(r: Realm, a: Army): [string, number] | null {
  const reach = goalReach(r, r.player, a.at)
  const xs = [...reach.entries()].filter(([id, x]) => x.hops >= 2 && (r.nodes[id]!.owner === r.player || r.nodes[id]!.owner === null)).sort((x, y) => y[1].hops - x[1].hops || (x[0] < y[0] ? -1 : 1))
  return xs.length > 0 ? [xs[0]![0], xs[0]![1].seasons] : null
}

describe('먼 곳으로 — 갈 곳', () => {
  it('두면 계절마다 한 걸음씩 가서 닿고, 닿으면 지워진다', () => {
    let found = false
    for (const tier of [1, 2, 3]) {
      let r = startMahan(tier)
      const a = mine(r)
      const far = farOwn(r, a)
      if (far === null) continue
      found = true
      const [to, seasons] = far
      const first = goalReach(r, r.player, a.at).get(to)!
      const orders: Order[] = [{ kind: 'march', army: a.id, edge: first.edge, ambush: false }, { kind: 'goal', army: a.id, node: to }]
      r = advance(r, orders).next
      assert.equal(r.armies[a.id]?.goal, to)
      for (let i = 0; i < seasons + 3 && r.armies[a.id]?.at !== to; i++) r = advance(r, []).next
      const b = r.armies[a.id]
      if (b === undefined || (r.nodes[to]!.owner !== r.player && r.nodes[to]!.owner !== null)) continue // 싸움에 휩쓸렸다 — 이 시드는 넘긴다
      assert.equal(b.at, to, `${tier}: ${to} 에 닿아야 한다`)
      r = advance(r, []).next
      assert.equal(r.armies[a.id]?.goal, undefined)
      return
    }
    assert.fail(found ? '갈 곳에 닿은 시드가 없다' : '두 걸음 넘는 우리·빈 고을이 있는 시드가 없다')
  })

  it('갈 곳 없이 직접 보내면 갈 곳을 지운다', () => {
    let r = byeonhanMini(2)
    const a = mine(r)
    const reach = goalReach(r, r.player, a.at)
    const far = [...reach.entries()].find(([, x]) => x.hops >= 2)
    const near = [...reach.entries()].find(([, x]) => x.hops === 1)
    assert.ok(far !== undefined && near !== undefined)
    r = advance(r, [{ kind: 'goal', army: a.id, node: far[0] }]).next
    const b = r.armies[a.id]!
    assert.equal(b.goal, far[0])
    if (b.march !== null) return // 첫 걸음을 이미 떠났다 — 다음 시험에서
    r = advance(r, [{ kind: 'march', army: a.id, edge: reach.get(near[0])!.edge, ambush: false }]).next
    assert.equal(r.armies[a.id]?.goal, undefined)
  })

  it('적 땅은 지나지 않는다 — 닿는 길의 가운데 고을은 다 우리·친한 나라·주인 없는 땅', () => {
    const r = byeonhanMini(3)
    const a = mine(r)
    const reach = goalReach(r, r.player, a.at)
    for (const [to] of reach) {
      // 한 걸음씩 따라가 본다
      let at = a.at
      for (let k = 0; k < 40 && at !== to; k++) {
        const step = goalReach(r, r.player, at).get(to)!
        const e = r.edges[step.edge]!
        at = e.a === at ? e.b : e.a
        if (at !== to) {
          const o = r.nodes[at]!.owner
          assert.ok(o === null || o === r.player || r.relations[[r.player, o].sort().join('|')]?.state === 'ally' || r.relations[[r.player, o].sort().join('|')]?.state === 'truce', `${to} 가는 길에 ${at}(${o})`)
        }
      }
      assert.equal(at, to)
    }
  })

  it('집결이 닿으면 그 고을의 장수 없는 군대끼리 하나로 합친다 (형 11-11)', () => {
    for (const tier of [1, 2, 3, 4]) {
      let r = structuredClone(byeonhanMini(tier))
      const a = mine(r)
      a.hero = null
      const near = [...goalReach(r, r.player, a.at).entries()].find(([id, x]) => x.hops === 1 && r.nodes[id]!.owner === r.player)
      if (near === undefined) continue
      const b: Army = { ...structuredClone(a), id: 'rally-test-b', at: near[0], hero: null }
      r.armies[b.id] = b
      const men = (rr: Realm): number => Object.values(rr.armies).filter((x) => x.faction === rr.player && x.hero === null && x.at === a.at)
        .reduce((s, x) => s + Object.values(x.mix).reduce((t, n) => t + (n ?? 0), 0), 0)
      const step = goalReach(r, r.player, b.at).get(a.at)!
      r = advance(r, [{ kind: 'march', army: b.id, edge: step.edge, ambush: false }, { kind: 'goal', army: b.id, node: a.at, rally: true }]).next
      for (let i = 0; i < 6 && r.armies[b.id] !== undefined && r.armies[b.id]!.at !== a.at; i++) r = advance(r, []).next
      if (r.nodes[a.at]!.owner !== r.player) continue // 싸움에 휩쓸렸다
      const here = Object.values(r.armies).filter((x) => x.faction === r.player && x.hero === null && x.at === a.at && x.march === null)
      assert.equal(here.length, 1, `${tier}: 장수 없는 군대는 하나여야 한다 (${here.map((x) => x.id).join(',')})`)
      assert.equal([a.id, b.id].filter((id) => r.armies[id] !== undefined).length, 1, `${tier}: 둘 중 하나로 합쳐져야 한다`)
      assert.ok(men(r) > 0)
      assert.equal(here[0]!.rally, undefined)
      return
    }
    assert.fail('집결을 시험할 시드가 없다')
  })

  it('같은 판이면 같은 길', () => {
    const r = byeonhanMini(5)
    const a = mine(r)
    const x = [...goalReach(r, r.player, a.at).entries()]
    const y = [...goalReach(r, r.player, a.at).entries()]
    assert.deepEqual(x, y)
  })
})

describe('먼 곳으로 — 가는 사이 주인이 바뀐 갈 곳 (비평 12-26 #10)', () => {
  /** 두 걸음 넘게 떨어진 주인 없는 땅과, 우리와 싸우지 않는 다른 나라 */
  function setup(): { r: Realm; a: Army; to: string; other: string } | null {
    // 영남 판의 고자·구야 — 두세 걸음 밖에 주인 없는 땅이 있고 이웃 나라와는 싸우지 않는 사이로 시작한다 (비평이 본 판)
    for (const [seed, who] of [[1, 'goja'], [1, 'guya'], [2, 'goja'], [2, 'guya']] as const) {
      const r = startYeongnam(seed, who)
      const a = mine(r)
      const reach = goalReach(r, r.player, a.at)
      const to = [...reach.entries()].filter(([id, x]) => x.hops >= 2 && r.nodes[id]!.owner === null && r.nodes[id]!.kind !== 'sodo').sort((x, y) => (x[0] < y[0] ? -1 : 1))[0]?.[0]
      const other = Object.keys(r.factions).sort().find((f) => f !== r.player && relationOf(r, r.player, f).state === 'neutral')
      if (to !== undefined && other !== undefined) return { r, a, to, other }
    }
    return null
  }

  it('싸우지 않는 나라 땅이 되면 걸음을 멈추고 알린다 · 전쟁은 나지 않는다', () => {
    const s = setup()
    assert.ok(s !== null, '주인 없는 먼 땅이 있는 시드가 없다')
    let { r } = s
    const { a, to, other } = s
    const first = goalReach(r, r.player, a.at).get(to)!
    let out = advance(r, [{ kind: 'march', army: a.id, edge: first.edge, ambush: false }, { kind: 'goal', army: a.id, node: to }])
    r = out.next
    assert.equal(r.armies[a.id]?.goal, to)
    assert.equal(r.armies[a.id]?.goalAim, null)
    // 가는 사이 그 땅을 다른 나라가 차지했다
    r.nodes[to]!.owner = other
    let halted = false
    for (let i = 0; i < 12 && r.armies[a.id]?.goal !== undefined; i++) {
      out = advance(r, [])
      r = out.next
      if (out.report.lines.some((l) => l.kind === 'recall' && l.army === a.id && l.why === 'halt' && l.owner === other && l.node === to)) halted = true
      r.nodes[to]!.owner = other
    }
    const b = r.armies[a.id]
    assert.ok(b !== undefined)
    assert.ok(halted, '멈췄다는 보고가 있어야 한다')
    assert.equal(b.goal, undefined)
    assert.equal(b.goalAim, undefined)
    assert.notEqual(b.at, to)
    assert.notEqual(b.march?.to, to)
  })

  // 비평 12-27: 군막이 「마리와 함께 압도」라 했는데, 마리의 갈 곳은 싸우지 않는 나라 땅이 돼 판정이 그 달에 세웠다
  it('화면이 미리 보는 걸음(goalAhead)은 판정이 정말 내보낼 군대뿐이다 · 판은 그대로 둔다', () => {
    const s = setup()
    assert.ok(s !== null)
    const { r, a, to, other } = s
    const b = r.armies[a.id]!
    b.goal = to
    b.goalAim = null
    const go = [{ army: a.id, edge: goalReach(r, r.player, a.at).get(to)!.edge }]
    const real = (orders: Order[]): boolean => advance(r, orders).next.armies[a.id]!.march !== null || advance(r, orders).next.armies[a.id]!.at !== a.at
    const before = JSON.stringify(r)
    assert.deepEqual(goalAhead(r, []), go)
    assert.ok(real([]))
    const stop: Order[] = [{ kind: 'goal', army: a.id, node: null }]
    assert.deepEqual(goalAhead(r, stop), [])
    assert.ok(!real(stop))
    const take = Object.fromEntries(Object.entries(b.mix).map(([k, n]) => [k, Math.floor(n / 2)]))
    assert.deepEqual(goalAhead(r, [{ kind: 'split', army: a.id, id: 'x-part', take, hero: false }]), [], '이번 달 나눈 군대는 쉰다')
    assert.equal(JSON.stringify(r), before)
    r.nodes[to]!.owner = other
    assert.deepEqual(goalAhead(r, []), [], '싸우지 않는 나라 땅이 됐다')
    assert.equal(r.armies[a.id]!.goal, to, '미리 보기는 갈 곳을 지우지 않는다')
    assert.ok(!real([]))
  })

  it('주인이 그대로면 멈추지 않는다', () => {
    const s = setup()
    assert.ok(s !== null)
    let { r } = s
    const { a, to } = s
    const first = goalReach(r, r.player, a.at).get(to)!
    let out = advance(r, [{ kind: 'march', army: a.id, edge: first.edge, ambush: false }, { kind: 'goal', army: a.id, node: to }])
    r = out.next
    for (let i = 0; i < 4; i++) {
      out = advance(r, [])
      r = out.next
      assert.ok(!out.report.lines.some((l) => l.kind === 'recall' && l.army === a.id && l.why === 'halt'))
    }
  })
})
