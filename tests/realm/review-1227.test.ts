/**
 * 내보내기 전 검수(12-27)가 찾은 규칙의 흠 — 고친 것이 되돌아가지 않게
 *
 *  - 다툼 카드의 두 사람은 늘 다른 사람 · 이어 하는 판에서도 적이 온다고 알리고 「판이 끝났습니다」로 멈추지 않는다
 *  - 화면이 미리 해 본 판의 곡식 = 정말 치른 곡식 (큰 잔치 · 길 위의 백성) · 잔치의 굴림은 미리 보이지 않는다
 *  - 부른 동맹 군대가 선 고을에서 개척단이 흩어지지 않는다 · 도읍을 빼앗긴 동안 상단은 적 고을에 서지 않는다
 *  - 망한 나라는 같은 적으로 세지 않고, 공물도 공작도 없다 · 사로의 물음이 남의 출정을 막지 않는다
 *  - 굶는 군대는 작아도 줄어든다 · 남의 징병은 넘친 만큼만 깎는다
 *  - 부른 원군은 칠 채비로 서 있지 않고 말한 달에 온다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { headcount } from '../../src/realm/battle.ts'
import { readFileSync } from 'node:fs'
import { aiOrders } from '../../src/realm/ai.ts'
import { driftFavor, envoyTrueChance, favorOf, lentEta, makeVassal, pairKey, stepTribute } from '../../src/realm/diplomacy.ts'
import { draftLimit, settleLimit } from '../../src/realm/economy.ts'
import { cardFits, possibleCards } from '../../src/realm/events.ts'
import { knows } from '../../src/realm/discovery.ts'
import { approachMoves, movesSeen } from '../../src/realm/estimate.ts'
import { homeOf } from '../../src/realm/heroes.ts'
import { marketOf, stepMarket } from '../../src/realm/merchant.ts'
import { stopOf } from '../../src/realm/nextstop.ts'
import { formParty, partiesOf } from '../../src/realm/parties.ts'
import { advance, forceOf, marchWeather, planned, prepareDepartures, rationCost, rationFor, rationTurns, tripTurns } from '../../src/realm/season.ts'
import { threatsTo } from '../../src/realm/warn.ts'
import { WONDER_ORDER, canWonder } from '../../src/realm/wonders.ts'
import type { Army, Order, Realm, ReportLine } from '../../src/realm/types.ts'

const copy = <T>(x: T): T => structuredClone(x)
const state = (r: Realm, a: string, b: string, s: 'war' | 'ally' | 'neutral'): void => { r.relations[pairKey(a, b)] = { ...r.relations[pairKey(a, b)], state: s, until: null } }
const armyOf = (r: Realm, f: string): Army => Object.values(r.armies).find((a) => a.faction === f)!
const other = (e: { a: string; b: string }, id: string): string => (e.a === id ? e.b : e.a)

describe('다툼 카드의 두 사람', () => {
  it('늘 서로 다른 사람이다 — 어느 판 어느 달이든', () => {
    let quarrels = 0
    for (const [reg, me] of [['yeongnam', 'saro'], ['mahan', 'baekje'], ['jumong', 'goguryeo']] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        const r = startRegion(reg, seed, me)
        const cap = homeOf(r, me)!
        // 도읍에 장수가 여럿 모인 판
        for (const h of Object.values(r.heroes).slice(0, 5)) { h.faction = me; h.at = cap; h.status = 'free'; for (const a of Object.values(r.armies)) if (a.hero === h.id) a.hero = null }
        for (let s = 0; s < 36; s++) for (const c of possibleCards(r, s)) {
          if (c.kind !== 'quarrel') continue
          quarrels++
          assert.notEqual(c.hero, c.hero2, `${reg} ${seed} ${s}`)
        }
      }
    }
    assert.ok(quarrels > 50, `다툼 ${quarrels}`)
  })

  it('한때 한 사람으로 뽑혀 저장에 남은 카드는 펴지 않는다', () => {
    const r = startRegion('yeongnam', 1, 'saro')
    const h = Object.values(r.heroes).find((x) => x.faction === 'saro')!
    for (const kind of ['quarrel', 'feudMend'] as const) assert.equal(cardFits(r, { kind, season: 0, hero: h.id, hero2: h.id, why: 'feast' }), false)
  })
})

describe('답하지 않은 카드와 출정 군량', () => {
  it('다음 달에 자동으로 적용될 가뭄 답값을 뺀 뒤 출발 군량을 셈한다', () => {
    const r = startRegion('byeonhan-mini', 7, 'us')
    const a = armyOf(r, r.player)
    r.card = { kind: 'drought', season: r.season }
    r.stock[r.player]!.grain = 25
    a.food = 4
    const orders: Order[] = [{ kind: 'march', army: a.id, edge: 'e01', ambush: false, approach: 'road', ration: 2 }]
    const before = structuredClone(r)
    const { r: p, lines: previewLines } = prepareDepartures(r, orders)
    assert.deepEqual(r, before, '미리 보기는 원본 판을 바꾸지 않는다')
    const ready = p.armies[a.id]!
    const trip = tripTurns(p, ready, p.edges['e01']!, 'road')
    const shown = rationTurns(p, ready, trip, rationFor(p, ready, 2, trip))
    const { next, report } = advance(r, orders)
    assert.equal(next.armies[a.id]?.at, other(r.edges['e01']!, a.at))
    const actual = next.armies[a.id]!.food! + 1 // 빈땅까지 한 달 걷는 동안 한 달치를 먹었다.
    assert.equal(shown, actual, '출정 화면 군량과 실제로 싣고 떠난 군량')
    assert.equal(shown, 4)
    const card = report.lines.find((l) => l.kind === 'card')
    assert.equal(card?.pick, 0)
    assert.equal(card?.grain, -15)
    assert.deepEqual(previewLines.find((l) => l.kind === 'card'), card)
  })

  it('곡식이 부족해 첫 답을 못 쓰면 실제로 적용할 무료 대체 답을 예고한다', () => {
    const r = startRegion('byeonhan-mini', 7, 'us')
    r.card = { kind: 'flood', season: r.season, node: r.factions[r.player]!.capital }
    r.lastHarvest = 50_000
    r.stock[r.player]!.grain = 1
    const predicted = prepareDepartures(r, []).lines.find((l) => l.kind === 'card')
    const actual = advance(r, []).report.lines.find((l) => l.kind === 'card')
    assert.deepEqual(predicted, actual)
    assert.equal(predicted?.pick, 1)
    assert.equal(predicted?.grain ?? 0, 0)
  })

  it('겨울 고개에서는 눈길 손실 뒤의 병력으로 짐을 싣는다', () => {
    const r = startRegion('byeonhan-mini', 7, 'us')
    r.season = 9
    const a = armyOf(r, r.player)
    a.food = 2
    const ed = { ...r.edges['e01']!, kind: 'pass' as const }
    r.edges[ed.id] = ed
    r.card = { kind: 'halo', season: r.season }
    const trip = tripTurns(r, a, ed, 'road')
    r.stock[r.player]!.grain = rationCost(r, a, trip, 3) - 1
    const orders: Order[] = [{ kind: 'march', army: a.id, edge: ed.id, ambush: false, approach: 'road', ration: 3 }]
    const { r: p } = prepareDepartures(r, orders)
    const ready = p.armies[a.id]!
    const weather = marchWeather(p, ready, ed)
    assert.equal(weather.why, 'winterPass')
    const extra = rationFor(p, weather.army, 3, trip)
    assert.equal(extra, 3)
    assert.ok(rationFor(p, ready, 3, trip) < extra)
    const { next, report } = advance(r, orders)
    assert.ok(report.lines.some((l) => l.kind === 'blocked' && l.army === a.id && (l.lost ?? 0) > 0))
    assert.equal(next.armies[a.id]!.food! + 1, rationTurns(p, weather.army, trip, extra))
  })
})

describe('이긴 뒤 이어 하는 판', () => {
  const won = (r: Realm): Realm => { r.outcome = { kind: 'win', by: 'unify', season: r.season } as unknown as NonNullable<Realm['outcome']>; r.endless = true; return r }
  it('「다음 일까지」가 달마다 판이 끝났다며 멈추지 않는다', () => {
    const r = startRegion('yeongnam', 1, 'guya')
    const x = advance(r, [])
    const plain = stopOf(r, x.next, [], 'guya', () => false, 1)
    assert.notEqual(stopOf(won(copy(r)), won(copy(x.next)), [], 'guya', () => false, 1)?.why, 'end')
    assert.deepEqual(stopOf(won(copy(r)), won(copy(x.next)), [], 'guya', () => false, 1), plain)
    const over = won(copy(x.next)); delete over.endless
    assert.equal(stopOf(r, over, [], 'guya', () => false, 1)?.why, 'end')
  })

  it('적이 온다는 예고가 그대로 뜬다', () => {
    const r = startRegion('yeongnam', 1, 'guya')
    const cap = homeOf(r, 'guya')!
    const e = Object.values(r.edges).find((x) => x.a === cap || x.b === cap)!
    const foe = Object.values(r.armies).find((a) => a.faction !== 'guya')!
    state(r, 'guya', foe.faction, 'war')
    foe.at = other(e, cap)
    foe.march = { from: foe.at, to: cap, edge: e.id, left: 1, ambush: false, aim: 'guya' }
    const before = threatsTo(r, 'guya', () => true)
    assert.ok(before.length > 0)
    assert.deepEqual(threatsTo(won(copy(r)), 'guya', () => true), before)
  })
})

describe('화면이 미리 해 본 판', () => {
  const rich = (): Realm => {
    const r = byeonhanMini(1)
    r.nodes['our-cap']!.hh = 9000
    r.stock['us'] = { ...r.stock['us']!, grain: 9000, iron: 5000, wood: 5000 }
    return r
  }
  it('큰 잔치를 어느 차례로 눌러도 붓는 곡식과 남는 곡식이 정말과 같고, 굴린 결과는 보이지 않는다', () => {
    const r = rich()
    const what = WONDER_ORDER.find((w) => canWonder(r, 'us', w))!
    const feast: Order = { kind: 'feast', faction: 'us' }, wonder: Order = { kind: 'wonder', faction: 'us', what }, palace: Order = { kind: 'palace', faction: 'us' }
    const poured = new Set<number>()
    for (const os of [[feast], [feast, wonder, palace], [wonder, palace, feast], [wonder, feast, palace]]) {
      const did: ReportLine[] = []
      const p = planned(r, os, did)
      const real = advance(r, os).report.lines.find((l) => l.kind === 'feast')
      const say = did.find((l) => l.kind === 'feast')
      assert.ok(real?.kind === 'feast' && say?.kind === 'feast')
      assert.equal(say.grain, real.grain, os.map((o) => o.kind).join(' '))
      assert.equal(say.p, 0)
      poured.add(say.grain)
      // 굴림의 몫(사기 · 손님 · 호감)은 미리 해 본 판에 없다
      const bare = planned(r, os.filter((o) => o.kind !== 'feast'), [])
      assert.deepEqual(p.wanderers ?? [], bare.wanderers ?? [])
      assert.deepEqual(Object.values(p.armies).map((a) => a.morale), Object.values(bare.armies).map((a) => a.morale))
      assert.deepEqual(p.relations, bare.relations)
    }
    assert.ok(poured.size >= 2, '차례에 따라 붓는 곡식이 다르다')
  })

  it('길 위의 백성이 닿는 달이면 닿은 뒤의 집으로 센다 — 화면이 부를 때만', () => {
    const r = rich()
    r.nodes['our-cap']!.inbound = { faction: 'us', n: 300 }
    const now = r.nodes['our-cap']!.hh
    assert.equal(planned(r, []).nodes['our-cap']!.hh, now)
    const seen = planned(r, [], []).nodes['our-cap']!
    assert.ok(seen.hh > now)
    // 궁궐 값이 정말 치르는 값과 같다
    const palace: Order = { kind: 'palace', faction: 'us' }
    const spent = (x: Realm): number => r.stock['us']!.grain - x.stock['us']!.grain
    const did: ReportLine[] = []
    const plan = spent(planned(r, [palace], did))
    const line = advance(r, [palace]).report.lines.find((l) => l.kind === 'palace') as { grain?: number } | undefined
    assert.ok(plan > 0)
    if (line?.grain !== undefined) assert.equal(plan, line.grain)
  })
})

describe('부른 도움과 떠돌이 상단', () => {
  it('지켜 달라고 부른 동맹 군대가 선 고을에서 꾸린 개척단은 흩어지지 않는다 · 남남이면 흩어진다', () => {
    const run = (s: 'ally' | 'neutral'): { lost: boolean; parties: number } => {
      const r = byeonhanMini(1)
      r.stock['us'] = { ...r.stock['us']!, grain: 4000, wood: 2000 }
      r.nodes['our-cap']!.hh = 3000
      const a = armyOf(r, 'guya')
      a.at = 'our-cap'; a.march = null
      state(r, 'us', 'guya', s)
      const lines: ReportLine[] = []
      formParty(r, { kind: 'party', faction: 'us', node: 'our-cap' }, lines)
      assert.equal(partiesOf(r, 'us').length, 1)
      const x = advance(r, [])
      return { lost: x.report.lines.some((l) => l.kind === 'partyLost'), parties: partiesOf(x.next, 'us').length }
    }
    assert.deepEqual(run('ally'), { lost: false, parties: 1 })
    assert.equal(run('neutral').lost, true)
  })

  it('동맹 군대가 머무는 빈 땅에도 집을 보낼 수 있다', () => {
    const r = byeonhanMini(1)
    r.season = 0
    r.stock['us'] = { ...r.stock['us']!, grain: 4000, wood: 2000 }
    const free = settleLimit(r, 'us', 'our-cap', 'wild-dolseom')
    assert.ok(free > 0)
    armyOf(r, 'guya').at = 'wild-dolseom'
    state(r, 'us', 'guya', 'neutral')
    assert.equal(settleLimit(r, 'us', 'our-cap', 'wild-dolseom'), 0)
    state(r, 'us', 'guya', 'ally')
    assert.equal(settleLimit(r, 'us', 'our-cap', 'wild-dolseom'), free)
  })

  it('도읍을 빼앗긴 동안 상단은 우리 고을에만 선다 · 머물던 고을을 잃으면 장도 없다', () => {
    const r = byeonhanMini(1)
    const cap = r.factions['us']!.capital
    const foe = Object.keys(r.factions).find((f) => f !== 'us')!
    const inland = Object.values(r.nodes).find((n) => n.id !== cap && n.owner === foe && n.kind !== 'port')!
    for (const n of Object.values(r.nodes)) if (n.owner === 'us') n.owner = foe
    inland.owner = 'us'
    r.marketNext = { us: 0 }
    stepMarket(r, [])
    const m = r.markets?.['us']
    assert.ok(m !== undefined)
    assert.equal(r.nodes[m.at]!.owner, 'us')
    assert.notEqual(marketOf(r, 'us'), null)
    r.nodes[m.at]!.owner = foe
    assert.equal(marketOf(r, 'us'), null)
  })
})

describe('망한 나라', () => {
  /** 구야가 땅을 다 잃은 판 */
  const fallen = (): Realm => {
    const r = byeonhanMini(1)
    for (const n of Object.values(r.nodes)) if (n.owner === 'guya') n.owner = 'miri'
    return r
  }
  it('같은 적으로 세지 않는다 — 동맹 확률도 호감도 오르지 않는다', () => {
    const live = byeonhanMini(1), dead = fallen()
    for (const r of [live, dead]) { state(r, 'us', 'guya', 'war'); state(r, 'anya', 'guya', 'war') }
    const f0 = favorOf(live, 'us', 'anya'), g0 = favorOf(dead, 'us', 'anya')
    driftFavor(live); driftFavor(dead)
    assert.ok(favorOf(live, 'us', 'anya') > f0)
    assert.equal(favorOf(dead, 'us', 'anya'), g0)
    const calmed = (r: Realm): Realm => { const c = copy(r); state(c, 'us', 'guya', 'neutral'); return c }
    const odds = (r: Realm): number => envoyTrueChance(r, 'us', 'anya', 'alliance', { grain: 0, iron: 0 }, { grain: 0, iron: 0 })
    assert.ok(odds(live) > odds(calmed(live)), '살아 있는 같은 적은 확률을 올린다')
    assert.equal(odds(dead), odds(calmed(dead)))
  })

  it('공물을 바치지도, 불을 놓지도 않는다', () => {
    const pay = (r: Realm): number => {
      makeVassal(r, 'guya', 'us', [])
      r.season += 3
      const lines: ReportLine[] = []
      stepTribute(r, lines)
      return lines.filter((l) => l.kind === 'tribute').length
    }
    assert.equal(pay(byeonhanMini(1)), 1)
    assert.equal(pay(fallen()), 0)
    const burn = (r: Realm): number => {
      r.stock['guya'] = { ...r.stock['guya']!, grain: 5000, iron: 500 }
      return advance(r, [{ kind: 'plot', faction: 'guya', op: 'burn', target: 'us' }]).report.lines.filter((l) => l.kind === 'plot' && l.faction === 'guya').length
    }
    assert.equal(burn(byeonhanMini(1)), 1)
    assert.equal(burn(fallen()), 0)
  })
})

describe('명령의 차례', () => {
  it('사로가 싸움을 묻는 달에도, 이미 싸우던 다른 나라의 출정은 떠난다', () => {
    const base = startRegion('yeongnam', 3, 'saro')
    let n = 0
    for (const t of Object.values(base.nodes)) {
      if (t.owner === null || t.owner === 'saro' || t.kind === 'sodo') continue
      const es = Object.values(base.edges).filter((e) => e.a === t.id || e.b === t.id)
      if (es.length < 2) continue
      const z = Object.keys(base.factions).find((f) => f !== 'saro' && f !== t.owner && Object.values(base.armies).some((a) => a.faction === f))!
      const r = copy(base)
      r.season = 1
      const ours = armyOf(r, 'saro'), theirs = armyOf(r, z)
      ours.at = other(es[0]!, t.id); theirs.at = other(es[1]!, t.id)
      for (const a of Object.values(r.armies)) if (a !== ours && a !== theirs && (a.at === ours.at || a.at === theirs.at)) delete r.armies[a.id]
      state(r, z, t.owner, 'war')
      const ask: Order = { kind: 'march', army: ours.id, edge: es[0]!.id, ambush: false }, go: Order = { kind: 'march', army: theirs.id, edge: es[1]!.id, ambush: false }
      const went = (os: Order[]): boolean => { const x = advance(r, os), a = x.next.armies[theirs.id]; return a === undefined || a.march !== null || a.at !== theirs.at || x.report.lines.some((l) => l.kind === 'battle') }
      if (!went([go])) continue
      n++
      assert.ok(went([ask, go]), `${z} → ${t.id}`)
    }
    assert.ok(n >= 3, `본 꾸밈 ${n}`)
  })

  it('남의 나라 징병은 한도를 넘으면 넘친 만큼만 깎는다 · 우리 것은 화면이 한도를 보이니 그대로 거절한다', () => {
    const r = byeonhanMini(1)
    for (const f of ['us', 'guya']) r.stock[f] = { ...r.stock[f]!, grain: 9000, iron: 900 }
    const drafted = (f: string, over: number): number => {
      const cap = r.factions[f]!.capital
      const n = draftLimit(r, f, cap, 'spear')
      assert.ok(n > 1)
      return advance(r, [{ kind: 'draft', faction: f, node: cap, unit: 'spear', n: n + over }]).report.lines.reduce((s, l) => s + (l.kind === 'draft' && l.faction === f ? l.n : 0), 0)
    }
    const lim = draftLimit(r, 'guya', r.factions['guya']!.capital, 'spear')
    assert.equal(drafted('guya', 0), lim)
    assert.equal(drafted('guya', 7), lim)
    assert.equal(drafted('us', 7), 0)
  })

  it('굶는 군대는 작아도 달마다 줄어든다', () => {
    const r = startRegion('yeongnam', 1, 'guya')
    const a = armyOf(r, 'guya')
    const wild = Object.values(r.nodes).find((n) => n.owner === null && n.kind === 'wild')!
    for (const x of Object.values(r.armies)) if (x !== a && x.at === wild.id) delete r.armies[x.id]
    a.at = wild.id; a.food = 0; a.foodValue = 0
    a.mix = { spear: 29, bow: 29 }; delete a.kit
    let x = r
    const seen: number[] = [headcount(forceOf(x, a))]
    for (let i = 0; i < 4; i++) {
      const y = advance(x, [])
      const lost = y.report.lines.find((l) => l.kind === 'hungry' && l.army === a.id)
      assert.ok(lost?.kind === 'hungry' && lost.lost >= 1, `${i}달째`)
      x = y.next
      seen.push(headcount(forceOf(x, x.armies[a.id]!)))
    }
    for (let i = 1; i < seen.length; i++) assert.ok(seen[i]! < seen[i - 1]!)
  })
})

describe('부른 원군', () => {
  it('우리 도읍 옆까지 온 동맹 군대가 칠 채비로 멈추지 않고 말한 달에 닿는다', () => {
    let tried = 0
    for (const [reg, me] of [['mahan', 'baekje'], ['jumong', 'goguryeo'], ['yeongnam', 'saro']] as const) {
      for (let seed = 1; seed <= 3; seed++) {
        let r = startRegion(reg, seed, me)
        const cap = homeOf(r, me)!
        const e = Object.values(r.edges).find((x) => x.a === cap || x.b === cap)!
        // 동맹은 아는 나라뿐이다 — 아직 모르는 먼 나라의 두뇌는 가볍게만 돈다
        const a = Object.values(r.armies).find((x) => x.faction !== me && x.march === null && (r.known === undefined || knows(r, me, x.faction)))
        if (a === undefined) continue
        state(r, me, a.faction, 'ally')
        a.at = other(e, cap)
        a.lent = { to: me, node: cap, until: r.season + 24 }
        const eta = lentEta(r, a.id)
        if (eta === null) continue
        tried++
        assert.ok(aiOrders(r).some((o) => o.kind === 'march' && o.army === a.id), '바로 떠난다')
        for (let i = 0; i < eta; i++) r = advance(r, aiOrders(r)).next
        assert.equal(r.armies[a.id]?.at, cap)
        assert.equal(r.armies[a.id]?.march, null)
      }
    }
    assert.ok(tried >= 6)
  })
})

describe('길마다 미리 말한 승산과 실제 (검수 12-27)', () => {
  it('벼랑을 올랐을 때도, 들켰을 때도 말한 범위가 실제를 크게 벗어나지 않는다', () => {
    const seen: Record<string, number> = {}
    for (let seed = 1; seed <= 5; seed++) {
      for (const men of [60, 140, 240]) {
        const r0 = startRegion('jumong', seed, 'goguryeo')
        const foe = r0.nodes['jm-biryu-cap']!.owner!
        r0.armies['a-jm-us']!.mix = { spear: men, bow: Math.round(men / 2) }
        // 게임이 하는 그대로 먼저 정찰해서 본다
        const r = advance(r0, [{ kind: 'scout', faction: 'goguryeo', node: 'jm-biryu-cap', hero: null }]).next
        r.card = null
        const a = r.armies['a-jm-us']!
        const m = movesSeen(r, 'goguryeo', a).find((x) => x.to === 'jm-biryu-cap')!
        assert.equal(r.nodes['jm-biryu-cap']!.owner, foe)
        for (const am of approachMoves(r, 'goguryeo', a, m)) {
          if (am.ap === 'road' || am.ap === 'ridge' || am.hit === null || am.miss === null || am.seasons !== 1) continue
          const march: Order = { kind: 'march', army: a.id, edge: m.edge.id, ambush: true, approach: am.ap, ration: 0 }
          const b = advance(r, [march]).report.lines.find((l): l is Extract<ReportLine, { kind: 'battle' }> => l.kind === 'battle' && l.node === m.to)
          if (b === undefined || b.p === undefined) continue
          const [lo, hi] = b.ambush === 'caught' ? am.miss : am.hit
          assert.ok(b.p >= lo - 0.08 && b.p <= hi + 0.08, `${am.ap} ${b.ambush}: 말 ${lo.toFixed(2)}~${hi.toFixed(2)} 실제 ${b.p.toFixed(2)}`)
          const k = `${am.ap}/${b.ambush}`
          seen[k] = (seen[k] ?? 0) + 1
        }
      }
    }
    assert.ok((seen['cliff/success'] ?? 0) > 0, `벼랑을 오른 싸움을 봐야 한다 ${JSON.stringify(seen)}`)
    assert.ok(Object.entries(seen).some(([k, n]) => k.endsWith('/caught') && n > 0), `들킨 싸움을 봐야 한다 ${JSON.stringify(seen)}`)
  })
})

describe('화면이 규칙의 셈을 다시 만들지 않는다 (검수 12-27)', () => {
  const app = readFileSync(new URL('../../src/ui/realm/app.ts', import.meta.url), 'utf8')
  it('일터를 높이는 달수는 works.workTurnsOf 하나로 말한다', () => {
    // 고을 판은 5달, 마을 안은 3달이라 했고 정말은 3달이었다
    assert.ok(!app.includes('workLvTurnsMul'))
  })
  it('달이 바뀌면 새 판을 먼저 놓고 이번 달 명령을 비운다', () => {
    // 거꾸로 하면 갓 차지한 고을로 정찰꾼을 또 보낸다
    const end = app.slice(app.indexOf('function endSeason('))
    assert.ok(end.indexOf('realm = res.next') < end.indexOf('resetTurn()'))
  })
})
