/**
 * 나라 살림 · 나라 고르기 · 이김·짐 · 행군 목격 (docs/realm/FLOW.md §1~3 · §7)
 *
 *  - 여섯 나라 모두 판을 연다 — 플레이어는 하나, 창고·가호가 있다
 *  - 가을 수확은 봄에 심은 가호가 정한다: 봄 징병은 그해 수확을 깎고, 여름 징병은 안 깎는다
 *  - 군대는 곡식을 먹는다 (겨울 ×1.5) · 바닥나면 굶는다 (사기 −, 가호 −)
 *  - 징병·해산은 (가호 + 군사)를 지킨다 · 한도를 넘으면 아무 일도 없다
 *  - 국읍 셋을 쥐면 이기고, 제 국읍을 잃으면 진다
 *  - 우리 고을에 맞닿은 길 위의 남의 군대는 보인다
 *  - 징병·해산을 섞어 아무렇게나 돌려도 불변식이 선다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { roll } from '../../src/core/rng.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { NATIONS } from '../../src/realm/data/nations.ts'
import { NATION_IDS, byeonhanMini, startRealm } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { draftCost, draftLimit, fieldMul, foodMonths, goodOf, hhOf, menOf, militiaMen, nodeYield, upkeepOf, homeFoodTarget, monthSupplyDraw, stockRations, supplyNetwork, townFood, turnRationPrice } from '../../src/realm/economy.ts'
import { militiaMul } from '../../src/realm/heroes.ts'
import { movesSeen } from '../../src/realm/estimate.ts'
import { advance, approachOptions, otherEnd, planned, rationCost, rationFor, rationGrainOf, rationStop, rationTurns, seenMarches, tripTurns } from '../../src/realm/season.ts'
import { P } from '../../src/tune/params.ts'
import type { Army, Order, Realm, ReportLine } from '../../src/realm/types.ts'

const harvestOf = (lines: readonly ReportLine[], f: string): number =>
  lines.filter((l): l is Extract<ReportLine, { kind: 'harvest' }> => l.kind === 'harvest' && l.faction === f).reduce((s, l) => s + l.grain, 0)

describe('나라 고르기', () => {
  it('여섯 나라 모두 판을 연다 — 플레이어는 고른 나라 하나', () => {
    assert.deepEqual([...NATION_IDS].sort(), NATIONS.map((n) => n.id).sort())
    for (const id of NATION_IDS) {
      const r = startRealm(7, id)
      assert.equal(r.player, id)
      const players = Object.values(r.factions).filter((f) => f.mind === 'player').map((f) => f.id)
      assert.deepEqual(players, [id])
      assert.equal(r.outcome, null)
      assert.deepEqual(r.relations, {})
      for (const f of Object.keys(r.factions)) assert.ok(r.stock[f] !== undefined && r.stock[f]!.grain > 0, `${f} 창고`)
      for (const n of Object.values(r.nodes)) {
        assert.ok(n.hh >= 0)
        assert.equal(n.sown, n.hh)
      }
      for (const a of Object.values(r.armies)) assert.ok(r.factions[a.faction] !== undefined)
      // 한 판을 돌려도 깨지지 않는다
      advance(r, [])
    }
  })

  it('byeonhanMini 는 갯마을 판이다 · 모르는 나라는 갯마을로', () => {
    assert.deepEqual(byeonhanMini(3), startRealm(3, 'us'))
    assert.equal(startRealm(3, 'nowhere').player, 'us')
  })

  it('장정은 가호에 비례하고 국읍·산성은 더 두껍다', () => {
    const r = byeonhanMini(1)
    assert.equal(militiaMen(r, 'our-north'), Math.round(r.nodes['our-north']!.hh * P.realm.militiaPerHH))
    // 도읍은 군주가 맡는다 — 군주의 매력이 장정에 걸린다 (HEROES §7)
    assert.equal(militiaMen(r, 'our-cap'), Math.round(r.nodes['our-cap']!.hh * P.realm.militiaPerHH * P.realm.militiaCapitalMul * militiaMul(r, 'our-cap')))
    assert.equal(militiaMen(r, 'anya-fort'), Math.round(r.nodes['anya-fort']!.hh * P.realm.militiaPerHH * P.realm.militiaFortMul))
    assert.equal(militiaMen(r, 'sodo'), 0)
  })
})

describe('한 해의 살림', () => {
  /** AI 없이 빈 명령으로 계절을 넘긴다 — 살림만 본다 */
  const pass = (r: Realm, orders: Order[] = []): { next: Realm; lines: readonly ReportLine[] } => {
    const { next, report } = advance(r, orders)
    return { next, lines: report.lines }
  }

  it('가을 수확 = 봄에 심은 가호 × 군주·맡은 장수의 배수 × 땅의 결 × harvestPerHH', () => {
    let r = byeonhanMini(1)
    r = pass(r).next // 봄이 끝나 여름
    const sown = Object.values(r.nodes).filter((n) => n.owner === 'us').reduce((s, n) => s + n.sown * fieldMul(r, n.id), 0)
    const { lines, next } = pass(r) // 여름이 끝나 가을 — 가을 소식에 가을걷이
    assert.equal(next.season % 4, 2, '가을로 넘어가는 소식')
    assert.equal(harvestOf(lines, 'us'), Math.round(sown * P.realm.harvestPerHH))
    assert.equal(harvestOf(pass(next).lines, 'us'), 0, '가을이 끝나 겨울로 갈 때는 거두지 않는다')
    // 가을이 아니면 거두지 않는다
    assert.equal(harvestOf(pass(byeonhanMini(1)).lines, 'us'), 0)
  })

  it('봄 징병은 그해 수확을 깎고, 여름 징병은 안 깎는다', () => {
    const draft: Order = { kind: 'draft', faction: 'us', node: 'our-cap', unit: 'spear', n: 20 }
    const run = (springDraft: boolean, summerDraft: boolean): number => {
      let r = byeonhanMini(1)
      r = pass(r, springDraft ? [draft] : []).next
      return harvestOf(pass(r, summerDraft ? [draft] : []).lines, 'us') // 여름이 끝날 때 거둔다
    }
    const none = run(false, false)
    assert.ok(run(true, false) < none, '봄 징병')
    assert.equal(run(false, true), none, '여름 징병')
  })

  it('군대는 곡식을 먹는다 — 겨울엔 winterRation 배', () => {
    const r = byeonhanMini(1)
    const g0 = r.stock['us']!.grain
    const { next } = pass(r)
    // 바닷가 고을은 물고기를 낸다 (nodeYield) — 봄에 든 것을 더하고 군량을 뺀다
    const fish = Object.values(r.nodes).filter((n) => n.owner === 'us').reduce((s, n) => s + goodOf(nodeYield(r, n.id, 'spring'), 'grain'), 0)
    assert.equal(next.stock['us']!.grain, g0 + fish - upkeepOf(r, 'us', false))
    assert.equal(upkeepOf(r, 'us', true), Math.ceil(menOf(r, 'us') * P.realm.rationPerSoldier * P.realm.winterRation))
  })

  it('곡식이 바닥나면 굶는다 — 사기가 떨어지고 가호가 준다', () => {
    const r = planned(byeonhanMini(1), [])
    r.stock['us']!.grain = 0
    const hh0 = hhOf(r, 'us')
    const { next, lines } = pass(r)
    assert.ok(lines.some((l) => l.kind === 'hunger' && l.faction === 'us'))
    assert.ok(Math.abs(next.armies['a-us']!.morale - (1 - P.realm.hungerMorale)) < 1e-12)
    assert.ok(hhOf(next, 'us') < hh0)
    assert.equal(next.stock['us']!.grain, 0)
  })

  it('고을을 뺏기면 가호가 흩어진다', () => {
    const r = planned(byeonhanMini(1), [])
    r.season = 3
    r.armies['a-us']!.mix = { spear: 900, bow: 300 }
    const hh0 = r.nodes['guya-cap']!.hh
    r.armies['a-us']!.at = 'wild-dolseom'
    const { next, report } = advance(r, [{ kind: 'march', army: 'a-us', edge: 'e35', ambush: false }])
    if (next.nodes['guya-cap']!.owner === 'us') {
      assert.ok(report.lines.some((l) => l.kind === 'take'))
      // 뺏길 때 hhLossOnTake, 그 뒤 계절의 살림에서 ± 조금
      assert.ok(next.nodes['guya-cap']!.hh <= Math.round(hh0 * (1 - P.realm.hhLossOnTake) * (1 + P.realm.hhGrowth)) + 1)
    }
  })
})

describe('징병 · 해산', () => {
  it('징병은 가호의 일손을 군사로 옮기고 채비 곡식을 쓴다 — 군사 하나에 집 draftHHPerMan 몫', () => {
    const r = byeonhanMini(1)
    const n = 20
    const p = planned(r, [{ kind: 'draft', faction: 'us', node: 'our-cap', unit: 'bow', n }])
    // 집이 통째로 사라지지 않는다 (형: "5명으로 무슨 고을을 어떻게 지켜") — 일손 몫만 빠진다
    assert.equal(hhOf(p, 'us'), hhOf(r, 'us') - Math.round(n * P.realm.draftHHPerMan))
    assert.equal(menOf(p, 'us'), menOf(r, 'us') + n)
    assert.equal(p.stock['us']!.grain, r.stock['us']!.grain - draftCost(n).grain)
    assert.equal(p.armies['a-us']!.mix.bow, (r.armies['a-us']!.mix.bow ?? 0) + n, '쉬는 군대에 든다')
  })

  it('쉬는 군대가 없으면 새 군대가 선다 · 그 판에서 바로 떠날 수 있다', () => {
    const r = byeonhanMini(1)
    const p = planned(r, [{ kind: 'draft', faction: 'us', node: 'our-north', unit: 'spear', n: 12 }])
    const fresh = Object.values(p.armies).find((a) => a.faction === 'us' && a.at === 'our-north')
    assert.ok(fresh !== undefined)
    assert.equal(fresh.mix.spear, 12)
    assert.equal(fresh.equip, r.factions['us']!.equip)
  })

  it('뽑은 군사는 그 고을에 머무는 가장 큰 제 군대에 든다: 떠날 군대 · 빌려준 군대는 비킨다 (비평 12-27)', () => {
    const at = 'our-cap'
    /** 뽑은 사람이 든 군대 — 도읍에 큰 군대(a-us)와 이름이 앞서는 작은 무리(a-aa)가 함께 쉰다 */
    const into = (orders: readonly Order[], fix: (r: Realm) => void = () => {}): string => {
      const r = planned(byeonhanMini(1), [])
      r.armies['a-aa'] = { id: 'a-aa', faction: 'us', hero: null, mix: { spear: 3 }, equip: 'bronze', morale: 1, at, march: null }
      fix(r)
      const before = Object.values(r.armies).filter((a) => a.faction === 'us').length
      const all: Order[] = [...orders, { kind: 'draft', faction: 'us', node: at, unit: 'spear', n: 12 }]
      const { next, report } = advance(r, all)
      const l = report.lines.find((x): x is Extract<ReportLine, { kind: 'draft' }> => x.kind === 'draft' && x.faction === 'us')
      assert.ok(l !== undefined)
      // 미리 해 본 판(화면의 다음 달 군량 예보)도 같은 군대에 넣는다
      const grew = Object.values(planned(r, all).armies).filter((a) => a.faction === 'us' && (a.mix.spear ?? 0) - (r.armies[a.id]?.mix.spear ?? 0) === 12)
      assert.deepEqual(grew.map((a) => a.id), [l.army])
      return Object.values(next.armies).filter((a) => a.faction === 'us').length > before ? 'new' : l.army
    }
    const go = (army: string): Order => ({ kind: 'march', army, edge: 'e01', ambush: false })
    assert.equal(into([]), 'a-us', '이름이 앞서도 작은 무리로 들지 않는다')
    assert.equal(into([go('a-us')]), 'a-aa', '이번 달 떠나는 군대는 비킨다')
    assert.equal(into([{ kind: 'goal', army: 'a-us', node: 'our-east' }]), 'a-aa', '먼 곳으로 떠나는 군대도')
    assert.equal(into([], (r) => { r.armies['a-us']!.goal = 'our-east' }), 'a-aa', '먼 곳으로 가던 군대도')
    assert.equal(into([{ kind: 'goal', army: 'a-us', node: null }], (r) => { r.armies['a-us']!.goal = 'our-east' }), 'a-us', '가기를 거두면 머문다')
    assert.equal(into([], (r) => { r.armies['a-us']!.lent = { to: 'guya', node: at, until: 99 } }), 'a-aa', '빌려준 군대에는 들지 않는다')
    // 머무는 군대가 없으면 떠날 군대에 든다 (손으로 뽑아 함께 보내던 그대로) · 아무도 없으면 새 군대
    assert.equal(into([go('a-us')], (r) => { delete r.armies['a-aa'] }), 'a-us')
    assert.equal(into([], (r) => { delete r.armies['a-aa']; r.armies['a-us']!.at = 'our-east' }), 'new')
  })

  it('한도를 넘거나 남의 땅·소도·없는 병종이면 아무 일도 없다', () => {
    const r = byeonhanMini(1)
    const lim = draftLimit(r, 'us', 'our-cap')
    assert.ok(lim > 0)
    const bad: Order[] = [
      { kind: 'draft', faction: 'us', node: 'our-cap', unit: 'spear', n: lim + 1 },
      { kind: 'draft', faction: 'us', node: 'guya-cap', unit: 'spear', n: 10 },
      { kind: 'draft', faction: 'us', node: 'sodo', unit: 'spear', n: 10 },
      { kind: 'draft', faction: 'us', node: 'our-cap', unit: 'horse', n: 10 },
      { kind: 'draft', faction: 'us', node: 'our-cap', unit: 'boat', n: 10 }, // 국읍은 포구가 아니다
      { kind: 'draft', faction: 'us', node: 'our-cap', unit: 'spear', n: 2.5 },
    ]
    for (const o of bad) assert.deepEqual(planned(r, [o]), planned(r, []), JSON.stringify(o))
  })

  it('해산하면 사람이 그 고을 가호로 돌아간다', () => {
    const r = byeonhanMini(1)
    const p = planned(r, [{ kind: 'disband', army: 'a-us' }])
    assert.equal(p.armies['a-us'], undefined)
    assert.equal(p.nodes['our-cap']!.hh, r.nodes['our-cap']!.hh + Math.round(menOf(r, 'us') * P.realm.draftHHPerMan))
    // 남의 땅에서는 해산하지 못한다
    const away = planned(r, [])
    away.armies['a-us']!.at = 'sodo'
    assert.ok(planned(away, [{ kind: 'disband', army: 'a-us' }]).armies['a-us'] !== undefined)
  })
})

describe('이김 · 짐', () => {
  it('국읍 셋을 쥐면 이긴다 — 한 번 정해지면 그대로', () => {
    const r = planned(byeonhanMini(1), [])
    r.nodes['guya-cap']!.owner = 'us'
    r.nodes['miri-cap']!.owner = 'us'
    const { next, report } = advance(r, [])
    assert.deepEqual(next.outcome, { kind: 'win', season: r.season, path: 'conquest' })
    assert.ok(report.lines.some((l) => l.kind === 'end' && l.outcome === 'win'))
    next.nodes['our-cap']!.owner = 'guya'
    assert.equal(advance(next, []).next.outcome?.kind, 'win')
  })

  it('제 고을을 다 잃으면 진다 · 다른 나라를 고른 판도 같다 (도읍만 잃으면 피해 버틴다 — exile.test.ts)', () => {
    const r = planned(startRealm(1, 'miri'), [])
    for (const n of Object.values(r.nodes)) if (n.owner === 'miri') n.owner = 'guya'
    const { next, report } = advance(r, [])
    assert.equal(next.outcome?.kind, 'lose')
    assert.ok(report.lines.some((l) => l.kind === 'end' && l.outcome === 'lose' && l.faction === 'miri'))
  })
})

describe('행군은 보인다', () => {
  it('우리 고을에 맞닿은 길 위의 남의 군대만 보인다', () => {
    const r = planned(byeonhanMini(1), [])
    r.armies['a-guya-2']!.at = 'guya-vil'
    r.armies['a-guya-1']!.at = 'guya-vil'
    // 봉황 → 갈대울 (갯벌 e09, 두 계절 — 우리 고을에 맞닿는다) · 봉황 → 철산 (고갯길 e11, 두 계절 — 안 맞닿는다)
    const { next, report } = advance(r, [
      { kind: 'march', army: 'a-guya-2', edge: 'e09', ambush: false },
      { kind: 'march', army: 'a-guya-1', edge: 'e11', ambush: false },
    ])
    assert.ok(next.armies['a-guya-2']!.march !== null && next.armies['a-guya-1']!.march !== null)
    assert.deepEqual(seenMarches(next, 'us').map((a) => a.id), ['a-guya-2'])
    const sighted = report.lines.filter((l) => l.kind === 'sighted')
    assert.deepEqual(sighted, [{ kind: 'sighted', faction: 'guya', army: 'a-guya-2', from: 'guya-vil', to: 'our-east' }])
  })
})

/** 징병·해산을 섞어 명령을 지어내는 봇 */
function messy(r: Realm, tag: string): Order[] {
  const out: Order[] = []
  for (const f of Object.keys(r.factions).sort()) {
    for (const n of Object.values(r.nodes).filter((x) => x.owner === f).sort((x, y) => (x.id < y.id ? -1 : 1))) {
      const d = roll(r.seed, r.season, `${tag}:d:${n.id}`)
      if (d < 0.3) out.push({ kind: 'draft', faction: f, node: n.id, unit: d < 0.1 ? 'bow' : 'spear', n: 1 + Math.floor(draftLimit(r, f, n.id) * roll(r.seed, r.season, `${tag}:n:${n.id}`)) })
    }
  }
  for (const a of Object.values(r.armies).filter((x) => x.march === null).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    const d = roll(r.seed, r.season, `${tag}:a:${a.id}`)
    if (d < 0.05) out.push({ kind: 'disband', army: a.id })
    else if (d < 0.5) {
      const edges = Object.values(r.edges).filter((e) => otherEnd(e, a.at) !== null).sort((x, y) => (x.id < y.id ? -1 : 1))
      const ed = edges[Math.floor(roll(r.seed, r.season, `${tag}:e:${a.id}`) * edges.length)]
      if (ed !== undefined) out.push({ kind: 'march', army: a.id, edge: ed.id, ambush: d < 0.25 })
    }
  }
  return out
}

describe('징병·해산을 섞어 아무렇게나 돌려도', () => {
  it('같은 시드면 같은 판 · 창고·가호는 음수가 안 된다 · 군대 상한 · 한 고을에 두 나라가 머물지 않는다 (60판 × 40계절)', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const as = NATION_IDS[seed % NATION_IDS.length]!
      let r = startRealm(seed, as)
      let again = startRealm(seed, as)
      for (let s = 0; s < 40; s++) {
        r = advance(r, messy(r, 'eco')).next
        again = advance(again, messy(again, 'eco')).next
        for (const f of Object.keys(r.factions)) {
          assert.ok(r.stock[f]!.grain >= 0 && r.stock[f]!.iron >= 0, `seed ${seed} ${f} 창고`)
          assert.ok(Object.values(r.armies).filter((a) => a.faction === f).length <= P.realm.armyMax)
        }
        for (const n of Object.values(r.nodes)) {
          assert.ok(n.hh >= 0 && Number.isInteger(n.hh), `seed ${seed} ${n.id} 가호 ${n.hh}`)
          const owners = new Set(Object.values(r.armies).filter((a) => a.march === null && a.at === n.id).map((a) => a.faction))
          if (n.kind !== 'sodo') assert.ok(owners.size <= 1, `seed ${seed} s${s} ${n.id} 에 두 나라`)
        }
      }
      assert.deepEqual(r, again)
    }
  })
})

describe('달 단위 보급', () => {
  it('도읍 보충 예고는 고립 수비대와 영토 밖 부대를 빼고 실제 지출과 맞는다', () => {
    const r = startRegion('jumong', 21, 'goguryeo')
    const home = r.armies['a-jm-us']!
    const island = r.armies['a-jm-us2']!
    const out = Object.values(r.nodes).find(n => n.owner === null && n.kind !== 'sodo')!
    const isolated = r.nodes['jm-eomri']!
    const central = r.stock[r.player]!
    for (const ed of Object.values(r.edges)) if (ed.a === isolated.id || ed.b === isolated.id) delete r.edges[ed.id]
    island.at = isolated.id
    isolated.localGrain = 60
    const away = { ...home, id: 'supply-away-test', hero: null, at: out.id, food: 0, foodValue: 0 }
    r.armies[away.id] = away
    const draw = monthSupplyDraw(r, r.player)
    assert.ok(draw > 0)
    assert.ok(!supplyNetwork(r, r.player).has(isolated.id))
    assert.equal(monthSupplyDraw(r, r.player, new Set([home.id])), 0)
    const { next, report } = advance(r, [])
    assert.equal(central.grain - next.stock[r.player]!.grain, draw)
    assert.equal(next.armies[home.id]?.food, homeFoodTarget(r))
    assert.equal(next.armies[island.id]?.food, homeFoodTarget(r))
    assert.ok(next.nodes[isolated.id]!.localGrain! < 60)
    assert.equal(next.armies[away.id]?.food, 0)
    assert.ok(next.armies[away.id]!.morale < away.morale)
    assert.ok(report.lines.some(line => line.kind === 'hungry' && line.army === away.id && line.lost > 0))
  })

  it('끊긴 고을 군량 형편(townFood)은 실제로 굶는 달과 맞고, 이어진 고을에는 없다', () => {
    const r = startRegion('jumong', 21, 'goguryeo')
    const town = r.nodes['jm-eomri']!
    const a = r.armies['a-jm-us2']!
    assert.equal(townFood(r, r.factions[r.player]!.capital), null)
    for (const ed of Object.values(r.edges)) if (ed.a === town.id || ed.b === town.id) delete r.edges[ed.id]
    a.at = town.id; a.food = 0; a.foodValue = 0
    town.localGrain = turnRationPrice(r, a) * 2
    const f = townFood(r, town.id)!
    assert.equal(f.left, 2)
    assert.equal(f.eat, turnRationPrice(r, a))
    assert.equal(f.road, false)
    assert.ok(f.next === null || (f.next.n > 0 && f.next.turns >= 1))
    let p = r
    for (let i = 0; i < 2; i++) { const z = advance(p, []); assert.ok(!z.report.lines.some((l) => l.kind === 'hungry' && l.army === a.id), `${i + 1}달째 굶지 않는다`); p = z.next }
  })

  // 비평 12-27: 같은 달 같은 군대를 지도는 0 · 군대 띠는 0 · 군막은 1 달이라고 했다 — 이제 셈이 하나(foodMonths)고, 그 셈이 정말 굶는 달이다
  it('남은 달(foodMonths)은 정말 굶는 달이다 — 한 곳간을 나눠 먹는 군대들 · 겨울 · 우리 땅 밖', () => {
    for (const season of [0, 5, 9]) for (const packed of [[0, 0], [2, 0], [1, 4]] as const) {
      const r = startRegion('jumong', 21, 'goguryeo')
      r.season = season
      const town = r.nodes['jm-eomri']!
      for (const ed of Object.values(r.edges)) if (ed.a === town.id || ed.b === town.id) delete r.edges[ed.id]
      Object.assign(town, { hh: 0, sown: 0 }) // 새로 들어올 곡식 없이 먹기만
      const two = [r.armies['a-jm-us2']!, { ...r.armies['a-jm-us']!, id: 'a-jm-zz', hero: null, mix: { spear: 260 } }]
      two.forEach((a, i) => { Object.assign(a, { at: town.id, food: packed[i], foodValue: 0 }); r.armies[a.id] = a })
      const out = { ...two[1]!, id: 'a-jm-out', at: Object.values(r.nodes).find((n) => n.owner === null && n.kind !== 'sodo')!.id, food: 3 }
      r.armies[out.id] = out
      town.localGrain = Math.round((turnRationPrice(r, two[0]!) + turnRationPrice(r, two[1]!)) * 3.5)
      const says = Object.fromEntries([...two, out].map((a) => [a.id, foodMonths(r, a)]))
      assert.equal(townFood(r, town.id)!.left, Math.min(says[two[0]!.id]!, says[two[1]!.id]!), '고을 판은 가장 먼저 떨어지는 군대')
      const lived: Record<string, number> = {}
      let p = r
      for (let i = 0; i < 15; i++) {
        const z = advance(p, [])
        for (const l of z.report.lines) if (l.kind === 'hungry' && says[l.army] !== undefined) lived[l.army] ??= i
        p = z.next
      }
      assert.deepEqual(lived, says, `${season}턴 · 든 군량 ${packed}`)
      assert.ok(Object.values(says).every((n) => n > 0 && n < 15))
    }
  })

  // 비평 12-27: 끊긴 고을에서 뽑고 나니 군대 띠는 1달, 지도 · 군대 목록 · 고을 판은 3달이라 했다 — 화면은 이번 달 명령을 다 해 본 판에서만 읽는다 (app.armyMonths)
  it('이번 달 뽑은 군사까지 해 본 판의 남은 달이 정말 굶는 달이다 — 뽑기 앞의 판은 더 길게 말한다', () => {
    const r = startRegion('jumong', 21, 'goguryeo')
    r.season = 7 // 가을걷이 뒤 — 새로 들어올 곡식 없이 먹기만
    const town = r.nodes['jm-eomri']!, a = r.armies['a-jm-us2']!
    for (const ed of Object.values(r.edges)) if (ed.a === town.id || ed.b === town.id) delete r.edges[ed.id]
    Object.assign(a, { at: town.id, food: 0, foodValue: 0, mix: { spear: 100 } })
    town.hh = Math.max(town.hh, 2000)
    town.localGrain = turnRationPrice(r, a) * 3
    const draft: Order = { kind: 'draft', faction: r.player, node: town.id, unit: 'spear', n: Math.min(150, draftLimit(r, r.player, town.id, 'spear')) }
    const p = planned(r, [draft]), says = foodMonths(p, p.armies[a.id]!)
    assert.ok(p.armies[a.id]!.mix.spear! > 100, '뽑히지 않았다')
    assert.ok(says < foodMonths(r, a), `${says}달 · 뽑기 전 ${foodMonths(r, a)}달`)
    let q = r, lived = -1
    for (let i = 0; i < 6 && lived < 0; i++) {
      const z = advance(q, i === 0 ? [draft] : [])
      if (z.report.lines.some((l) => l.kind === 'hungry' && l.army === a.id)) lived = i
      q = z.next
    }
    assert.equal(lived, says)
    // 화면은 한 곳(armyMonths)에서만 센다 — 저마다 다른 판을 넘기면 다시 갈린다
    const src = readFileSync(new URL('../../src/ui/realm/app.ts', import.meta.url), 'utf8')
    assert.equal(src.match(/\bfoodMonths\(/g)?.length, 1)
  })

  it('이어진 고을에서는 곳간이 대는 한 떨어지지 않고, 곳간이 비면 든 군량뿐이다 · 군량을 적지 않은 군대는 밖에서 기본만큼 찬다', () => {
    const r = startRegion('jumong', 21, 'goguryeo')
    const a = r.armies['a-jm-us']!
    a.food = 2
    assert.equal(foodMonths(r, a), Infinity)
    r.stock[r.player]!.grain = 0
    assert.equal(foodMonths(r, a), 2)
    a.at = Object.values(r.nodes).find((n) => n.owner === null && n.kind !== 'sodo')!.id
    delete a.food
    const says = foodMonths(r, a)
    assert.equal(advance(r, []).next.armies[a.id]!.food, says - 1)
  })

  it('군량을 못 싣는 까닭 — 우리 땅 밖 · 도읍과 끊긴 고을 · 빈 곳간. 우리 땅 밖에서는 더 챙기라고 해도 한 달도 늘지 않는다', () => {
    const r = startRegion('jumong', 21, 'goguryeo')
    const a = r.armies['a-jm-us2']!, town = r.nodes['jm-eomri']!
    const need = (): number => rationCost(r, a, 1, 1)
    a.food = 1
    assert.equal(rationStop(r, a, need()), null)
    r.stock[r.player]!.grain = 0
    assert.equal(rationStop(r, a, need()), 'short')
    r.stock[r.player]!.grain = 441
    for (const ed of Object.values(r.edges)) if (ed.a === town.id || ed.b === town.id) delete r.edges[ed.id]
    a.at = town.id
    town.localGrain = 3
    assert.equal(rationGrainOf(r, a), 3, '나라 곳간 441 은 이 고을에 닿지 않는다')
    assert.equal(rationStop(r, a, need()), 'cut')
    town.localGrain = need()
    assert.equal(rationStop(r, a, need()), null)
    a.at = Object.values(r.nodes).find((n) => n.owner === null && n.kind !== 'sodo')!.id
    assert.equal(rationStop(r, a, need()), 'away')
    for (const extra of [0, 1, P.realm.rationMaxExtra]) assert.equal(rationTurns(r, a, 2, extra), 1)
  })

  it('떠나기 전에 보인 길 달수와 군량이 떠난 군대의 것과 같다 — 산기슭 · 말 탄 군대 · 눈 덮인 고개 · 끊긴 고을 · 우리 땅 밖 · 빠듯한 곳간', () => {
    let gone = 0, snow = 0
    const put = (r: Realm, a: Army, how: string): void => {
      a.food = 1
      if (how === 'poor') r.stock[r.player]!.grain = 25
      if (how === 'away') r.nodes[a.at]!.owner = null
      if (how === 'cut') { Object.assign(r.factions[r.player]!, { capital: 'nowhere' }); r.nodes[a.at]!.localGrain = 60 } // 이 고을에서 닿지 않는 도읍
    }
    for (const [region, nation] of [['jumong', 'goguryeo'], ['yeongnam', 'saro']] as const) for (const season of [0, 4, 9]) for (const mix of [{ spear: 200 }, { horse: 200 }]) for (const how of ['rich', 'poor', 'cut', 'away']) {
      const r = startRegion(region, 3, nation)
      r.season = season
      const a = Object.assign(Object.values(r.armies).find((x) => x.faction === nation)!, { mix })
      put(r, a, how)
      for (const m of movesSeen(r, r.player, a)) for (const approach of approachOptions(r, m.edge, m.to)) {
        const trip = tripTurns(r, a, m.edge, approach)
        if (approach === 'road') assert.equal(trip, m.seasons)
        const extra = rationFor(r, a, undefined, trip)
        const says = { left: trip - 1, food: rationTurns(r, a, trip, extra) - 1 }
        if (trip < 2) continue
        const { next, report } = advance(r, [{ kind: 'march', army: a.id, edge: m.edge.id, ambush: approach !== 'road', approach }])
        const b = next.armies[a.id]!
        assert.deepEqual({ left: b.march!.left, food: b.food }, says, `${season}턴 ${how} ${approach} ${m.to}`)
        const frost = report.lines.find((l) => l.kind === 'blocked')
        assert.equal(frost?.kind === 'blocked' ? frost.why : null, m.blocked, '군막의 눈길 경고(Move.blocked)와 판정이 같은 길을 말한다')
        if (m.blocked !== null) snow++
        gone++
      }
    }
    assert.ok(gone >= 20 && snow >= 4, `견준 출정 ${gone} · 막힌 길 ${snow}`)
  })

  it('군량을 반복해서 싣고 내려도 창고나 지참 군량이 복제되지 않는다', () => {
    const r = startRegion('jumong', 21, 'goguryeo')
    const a = r.armies['a-jm-us']!
    const stock = r.stock[r.player]!
    const before = stock.grain
    const paid = stockRations(r, a, true)
    assert.ok(paid > 0)
    assert.equal(stockRations(r, a, true), 0)
    assert.equal(stockRations(r, a, false), -paid)
    assert.equal(stockRations(r, a, false), 0)
    assert.equal(stock.grain, before)
    assert.equal(a.food, 0)
    a.at = Object.values(r.nodes).find(n => n.owner === null)!.id
    assert.equal(stockRations(r, a, true), 0)
    assert.equal(stock.grain, before)
  })
})
