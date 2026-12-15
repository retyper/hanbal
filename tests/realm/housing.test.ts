/**
 * 움집 마을 — 고을이 품는 집(homeRoom)을 늘리는 일터 (형 12-01: "고을이 꽉차는 경우가 많은데 주거시설 늘리는 건물도 추가해줘")
 *  - 지으면 그 고을 품이 workHouseRoom 몫만큼 · 단마다 workLv2Gain·workLv3Gain 배 · 한 고을 끝 workHouseRoomMax
 *  - 값은 다른 일터와 같은 꼴(곡식·나무 · 단마다 workLvCostMul 배)
 *  - 꽉 찬(붐비는) 고을에 지으면 붐빔이 풀려 집이 제 빠르기로 다시 는다 · 개척 마을은 품 끝에서 멈췄다가 다시 큰다
 *  - 옛 판(움집 마을이 없는 저장)은 품이 그대로 · 저장을 거쳐도 같은 흐름
 *  - AI 나라·봇은 짓지 않는다 (같은 씨앗의 옛 흐름 · 골든을 지킨다)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { aiOrders, decide } from '../../src/realm/ai.ts'
import { addGood, crowdOf, goodOf, hhGrowth, homeRoom, stockOf } from '../../src/realm/economy.ts'
import { advance } from '../../src/realm/season.ts'
import { houseRoomShare, lvOf, sitesOf, workCost, workEffect, workOptions, WORKS } from '../../src/realm/works.ts'
import { P } from '../../src/tune/params.ts'
import type { Order, Realm, RNode } from '../../src/realm/types.ts'

const R = P.realm
const house = (r: Realm, node = 'our-cap', lot?: number): Order => ({ kind: 'work', faction: r.player, node, what: 'housing', ...(lot !== undefined ? { lot } : {}) })
const rich = (r: Realm): void => { stockOf(r, r.player).grain = 100000; addGood(r, r.player, 'wood', 10000 - goodOf(stockOf(r, r.player), 'wood')) }

/** 움집 마을 주문을 넣고 다 설 때까지 돌린다 */
function build(r0: Realm, node = 'our-cap'): Realm {
  let r = r0
  rich(r)
  r = advance(r, [house(r, node)]).next
  for (let i = 0; i < 12 && (r.works ?? []).length > 0; i++) {
    rich(r)
    r = advance(r, []).next
  }
  return r
}
/** 일터 없는 땅의 품 (지금 판의 수치) */
const baseOf = (n: RNode): number => { const { sites: _s, lots: _l, work: _w, workLv: _v, ...bare } = n; return homeRoom(bare) }

describe('움집 마을 — 품을 늘린다', () => {
  it('어느 사람 사는 고을에나 지을 수 있고 · 소도·빈 땅에는 없다', () => {
    const r = byeonhanMini(1)
    assert.ok(workOptions(r, 'our-cap').includes('housing'))
    for (const n of Object.values(r.nodes)) {
      const lived = n.kind !== 'sodo' && !(n.kind === 'wild' && n.hh <= 0)
      assert.equal(workOptions(r, n.id).includes('housing'), lived, n.id)
    }
    assert.equal(WORKS.housing.icon, 'settle-housing')
  })

  it('1단 · 2단 · 3단 — 품이 workHouseRoom × 단의 몫만큼 늘고 · 효과 글이 같은 셈', () => {
    let r = byeonhanMini(1)
    const base = homeRoom(r.nodes['our-cap']!)
    assert.equal(base, R.roomCapital)
    const want = (lv: number): number => Math.round(base * (1 + Math.min(R.workHouseRoomMax, R.workHouseRoom * (lv === 1 ? 1 : lv === 2 ? R.workLv2Gain : R.workLv3Gain))))
    for (const lv of [1, 2, 3]) {
      r = build(r)
      assert.equal(lvOf(r.nodes['our-cap'], 'housing'), lv)
      assert.equal(homeRoom(r.nodes['our-cap']!), want(lv), `${lv}단`)
      assert.equal(workEffect('housing', lv), `살 자리 +${Math.round(Math.min(R.workHouseRoomMax, R.workHouseRoom * (lv === 1 ? 1 : lv === 2 ? R.workLv2Gain : R.workLv3Gain)) * 100)}%`)
    }
    assert.ok(want(1) > base && want(2) > want(1) && want(3) > want(2))
  })

  it('여러 터에 지어도 한 고을 끝은 workHouseRoomMax', () => {
    const n = byeonhanMini(1).nodes['our-cap']!
    const many: RNode = { ...n, sites: [{ what: 'housing', lv: 3 }, { what: 'housing', lv: 3 }, { what: 'housing', lv: 3 }, { what: 'housing', lv: 3 }] }
    assert.equal(houseRoomShare(many), R.workHouseRoomMax)
    assert.equal(homeRoom(many), Math.round(R.roomCapital * (1 + R.workHouseRoomMax)))
  })

  it('값은 다른 일터와 같은 꼴 — 곡식(+ workHouseWood 나무), 단마다 workLvCostMul 배 · 실제로 그만큼 빠진다', () => {
    const at = (lv: number): Record<string, number> => {
      const k = R.workLvCostMul ** (lv - 1)
      return R.workHouseWood > 0 ? { grain: Math.round(R.workGrain * k), wood: Math.round(R.workHouseWood * k) } : { grain: Math.round(R.workGrain * k) }
    }
    assert.deepEqual(workCost('housing', 1), at(1))
    assert.deepEqual(workCost('housing', 2), at(2))
    assert.deepEqual(workCost('housing', 3), at(3))
    const r = byeonhanMini(1)
    rich(r)
    const g0 = stockOf(r, r.player).grain
    const w0 = goodOf(stockOf(r, r.player), 'wood')
    const plain = advance(structuredClone(r), []).next
    const built = advance(r, [house(r)]).next
    assert.equal(stockOf(plain, r.player).grain - stockOf(built, r.player).grain, R.workGrain)
    assert.equal(goodOf(stockOf(plain, r.player), 'wood') - goodOf(stockOf(built, r.player), 'wood'), R.workHouseWood)
    assert.ok(g0 > 0 && w0 > 0)
    assert.equal(lvOf(built.nodes['our-cap'], 'housing'), 1, '첫 일터는 그 달에 선다 (workFirstTurns)')
  })
})

describe('꽉 찬 고을에 지으면', () => {
  it('붐비는 도읍 — 붐빔이 풀리고 집이 제 빠르기로 다시 는다', () => {
    let r = byeonhanMini(1)
    const cap = (x: Realm): RNode => x.nodes['our-cap']!
    cap(r).hh = Math.round(homeRoom(cap(r)) * 1.1)
    assert.ok(crowdOf(cap(r)) > 1)
    const g0 = hhGrowth(r, 'our-cap')
    assert.ok(g0.why.includes('crowded'))
    const rate0 = g0.per / cap(r).hh
    r = build(r)
    assert.ok(crowdOf(cap(r)) < 1, `붐빔 ${crowdOf(cap(r))}`)
    const g = hhGrowth(r, 'our-cap')
    assert.ok(!g.why.includes('crowded'), g.why.join(','))
    // 붐빌 때는 crowdGrowMul 배로 더디던 늘기가 제 빠르기로
    assert.ok(g.per / cap(r).hh > rate0 * 1.3, `${g.per / cap(r).hh} > ${rate0}`)
  })

  it('품 끝에 닿은 개척 마을 — 멈춰 있다가 움집 마을이 서면 다시 큰다', () => {
    let r = byeonhanMini(1)
    const wild = Object.values(r.nodes).find((n) => n.kind === 'wild' && (n.room ?? 0) > 0)!
    r.nodes[wild.id] = { ...wild, owner: r.player, hh: wild.room! }
    assert.equal(homeRoom(r.nodes[wild.id]!), wild.room)
    const g0 = hhGrowth(r, wild.id)
    assert.equal(g0.per, 0)
    assert.ok(g0.why.includes('full'), g0.why.join(','))
    r = build(r, wild.id)
    assert.equal(lvOf(r.nodes[wild.id], 'housing'), 1)
    assert.ok(homeRoom(r.nodes[wild.id]!) > wild.room!)
    const g1 = hhGrowth(r, wild.id)
    assert.ok(g1.per > 0 && !g1.why.includes('full'), `${g1.per} ${g1.why.join(',')}`)
    // 몇 계절 지나면 옛 품을 넘어 산다
    for (let i = 0; i < 6; i++) { rich(r); r = advance(r, []).next }
    assert.ok(r.nodes[wild.id]!.hh > wild.room!, `${r.nodes[wild.id]!.hh} > ${wild.room}`)
  })
})

describe('옛 판 · 같은 흐름', () => {
  it('움집 마을이 없는 고을의 품은 땅 그대로 — 옛 일터 꼴(n.lots · n.work)도', () => {
    const r = byeonhanMini(2)
    for (const n of Object.values(r.nodes)) assert.equal(homeRoom(n), baseOf(n), n.id)
    const n = r.nodes['our-cap']!
    const oldLots = { ...n, lots: { paddy: 2, yard: 1 } } as RNode
    const oldWork = { ...n, work: 'paddy', workLv: 3 } as RNode
    assert.equal(homeRoom(oldLots), R.roomCapital)
    assert.equal(homeRoom(oldWork), R.roomCapital)
    assert.ok(!sitesOf(oldLots).some((s) => s.what === 'housing'))
  })

  it('저장(JSON)을 거친 옛 판 — 새 칸 없이 열리고 같은 흐름으로 돈다', () => {
    let r = byeonhanMini(3)
    for (let i = 0; i < 6; i++) r = advance(r, [...decide(r, r.player, 'planner'), ...aiOrders(r)]).next
    const saved = JSON.stringify(r)
    assert.ok(!saved.includes('housing'))
    const loaded = JSON.parse(saved) as Realm
    let a = r
    let b = loaded
    for (let i = 0; i < 8; i++) {
      a = advance(a, [...decide(a, a.player, 'planner'), ...aiOrders(a)]).next
      b = advance(b, [...decide(b, b.player, 'planner'), ...aiOrders(b)]).next
    }
    assert.equal(JSON.stringify(b), JSON.stringify(a))
  })

  it('AI 나라와 봇은 움집 마을을 짓지 않는다 — 곳간이 넘치고 고을이 꽉 차도', () => {
    let r = byeonhanMini(4)
    let others = 0
    for (let t = 0; t < 24; t++) {
      for (const f of Object.keys(r.factions)) { stockOf(r, f).grain = 50000; addGood(r, f, 'wood', 5000 - goodOf(stockOf(r, f), 'wood')) }
      for (const n of Object.values(r.nodes)) if (n.owner !== null && n.kind !== 'sodo' && n.kind !== 'wild') n.hh = Math.max(n.hh, Math.round(homeRoom(n) * 1.2))
      const os = [...decide(r, r.player, 'planner'), ...aiOrders(r)]
      assert.ok(!os.some((o) => o.kind === 'work' && o.what === 'housing'), `턴 ${t}`)
      others += os.filter((o) => o.kind === 'work').length
      r = advance(r, os).next
    }
    assert.ok(!Object.values(r.nodes).some((n) => sitesOf(n).some((s) => s.what === 'housing')))
    assert.ok(others > 0, '다른 일터는 지었다 — 시험이 헛돌지 않게')
  })
})
