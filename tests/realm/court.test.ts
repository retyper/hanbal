/**
 * 조정 건의 (court.ts · 형 12-25) — 자리는 퍼센트 대신 석 달에 한 번 일을 들고 온다.
 *  - 같은 판이면 같은 건의 · 계절에 한 번 · 사건 카드가 있는 달은 비킨다 · 두 사람은 서로 다른 일
 *  - 보인 값과 치른 값이 같다 (여섯 일 모두) · 안 고르면 잃는 것이 없고 다음 몫만 +1
 *  - 자리 없는 이가 세 번 뽑히면 자리를 청한다 · 옛 저장 · 자리 하나 · 장수 하나 · 도읍을 잃은 나라
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { monthClock } from '../../src/realm/data/regions/index.ts'
import { HERO_POOL } from '../../src/realm/data/heroes-pool.ts'
import { advance } from '../../src/realm/season.ts'
import { bondOf } from '../../src/realm/heroes.ts'
import { knows } from '../../src/realm/discovery.ts'
import { SEATS, seatHero, type Seat } from '../../src/realm/palace.ts'
import { COURT_ACTS, courtAuto, courtPlan, courtVoices, resolveCourt, sizeOf, stepCourt, styleOf } from '../../src/realm/court.ts'
import { P } from '../../src/tune/params.ts'
import type { CourtAct, Hero, Order, Realm, ReportLine } from '../../src/realm/types.ts'

/** 타고난 셈을 결에 맞게 */
const SHAPE: Record<CourtAct, Partial<Hero>> = {
  call: { chi: 7, deok: 9, ryak: 3 }, rush: { chi: 7, deok: 3, ryak: 9 }, arm: { mu: 7, tong: 3 }, guard: { mu: 3, tong: 7 },
  heaven: { deok: 7, uiri: 10, ryak: 2 }, heart: { deok: 7, uiri: 2, ryak: 9 },
}
const seatOf = (a: CourtAct): Seat => SEATS.find((s) => COURT_ACTS[s].includes(a))!

/** 궁궐 tier 단 · 곳간 넉넉 · acts 의 결로 자리를 채운다 (앞 계절에 앉은 것으로) */
function board(acts: readonly CourtAct[], tier = 4): Realm {
  const r = monthClock(byeonhanMini(1))
  r.season = 4 // 둘째 달
  delete r.card
  const st = r.stock['us']!
  st.grain = 5000; st.iron = 500; st.wood = 500
  r.factions['us']!.palace = { tier: tier as 2 | 3 | 4, stage: 0 }
  r.factions['us']!.seatOrder = acts.map(seatOf)
  r.factions['us']!.seats = {}
  acts.forEach((a, i) => {
    const h = r.heroes[`us-${i + 1}`]!
    Object.assign(h, SHAPE[a])
    r.factions['us']!.seats![seatOf(a)] = h.id
  })
  return r
}
const pick = (k: 0 | 1 | null): Order => ({ kind: 'court', faction: 'us', pick: k })
const settle = (r: Realm, k: 0 | 1 | null): ReportLine[] => { const l: ReportLine[] = []; resolveCourt(r, [pick(k)], l); return l }

describe('조정이 열리는 달', () => {
  it('같은 판이면 같은 건의 · 두 사람은 서로 다른 일을 권한다', () => {
    const a = board(['call', 'arm']), b = structuredClone(a)
    stepCourt(a); stepCourt(b)
    assert.deepEqual(a.court, b.court)
    assert.equal(a.court!.voices.length, 2)
    assert.notEqual(a.court!.voices[0]!.act, a.court!.voices[1]!.act)
  })

  it('계절 첫 달은 쉰다 · 카드가 있는 달은 비켜 셋째 달 · 계절에 한 번', () => {
    const r = board(['call', 'arm'])
    r.season = 3
    stepCourt(r)
    assert.equal(r.court, undefined)
    r.season = 4
    r.card = { kind: 'romance', season: 4, hero: 'us-1', hero2: 'us-2' }
    stepCourt(r)
    assert.equal(r.court, undefined)
    r.season = 5
    r.card = null
    stepCourt(r)
    assert.ok(r.court !== undefined)
    delete r.court
    stepCourt(r)
    assert.equal(r.court, undefined)
  })

  it('궁궐 1단 · 빈 조정 · 이번 계절에 막 앉은 이뿐이면 열리지 않는다', () => {
    const low = board(['call'], 2)
    delete low.factions['us']!.palace
    stepCourt(low)
    assert.equal(low.court, undefined)
    const none = board([])
    stepCourt(none)
    assert.equal(none.court, undefined)
    const fresh = board(['call'])
    fresh.factions['us']!.seatSince = { chancellor: 4 }
    stepCourt(fresh)
    assert.equal(fresh.court, undefined)
  })

  it('모르는 나라와 맞닿은 고을 이야기는 꺼내지 않는다', () => {
    const r = board(['guard'])
    const p = courtPlan(r, 'us', 'guard', 4)
    for (const id of p?.nodes ?? []) {
      const near = Object.values(r.edges).flatMap((e) => (e.a === id ? [e.b] : e.b === id ? [e.a] : []))
      assert.ok(near.some((n) => { const o = r.nodes[n]!.owner; return o !== null && o !== 'us' && knows(r, 'us', o) }))
    }
  })
})

describe('보인 값이 치른 값이다', () => {
  for (const act of ['call', 'rush', 'arm', 'guard', 'heaven', 'heart'] as const) {
    it(act, () => {
      const r = board([act])
      if (act === 'rush') r.works = [{ node: 'our-north', faction: 'us', kind: 'mill', done: 8 } as never]
      if (act === 'heart') r.heroes['us-2']!.bond = 10
      stepCourt(r)
      const v = r.court!.voices[0]!
      assert.equal(v.act, act)
      const p = courtPlan(r, 'us', v.act, v.n)!
      const g0 = r.stock['us']!.grain, i0 = r.stock['us']!.iron
      const line = settle(r, 0).find((l) => l.kind === 'court')
      assert.ok(line !== undefined && line.kind === 'court' && line.act === act)
      const levy = p.levy ?? 0
      assert.ok(Math.abs(r.stock['us']!.grain - (g0 - p.grain + levy)) < 1e-6, `${r.stock['us']!.grain} ${g0} ${p.grain}`)
      assert.ok(Math.abs(r.stock['us']!.iron - (i0 - p.iron)) < 1e-6)
      assert.deepEqual(line.nodes ?? [], [...p.nodes])
      if (act === 'call') p.nodes.forEach((id, k) => assert.ok(r.nodes[id]!.inbound!.n >= p.homes[k]!))
      if (act === 'guard') for (const id of p.nodes) assert.equal(r.watch[id]!.guarded, 4)
    })
  }

  it('제사 철의 하늘 — 제사를 싸게 지낸다', () => {
    const r = board(['heaven'])
    r.season = 7 // 시월 — 가을
    stepCourt(r)
    const p = courtPlan(r, 'us', 'heaven', r.court!.voices[0]!.n)!
    assert.equal(p.rite, true)
    const g0 = r.stock['us']!.grain, i0 = r.stock['us']!.iron
    assert.ok(settle(r, 0).some((l) => l.kind === 'court' && l.rite === true))
    assert.ok(Math.abs(r.stock['us']!.grain - (g0 - p.grain)) < 1e-6)
    assert.ok(Math.abs(r.stock['us']!.iron - (i0 - p.iron)) < 1e-6)
  })

  it('하늘 — 다가올 재해를 약하게 하고, 작은 재해면 오지 않게 한다', () => {
    const r = board(['heaven'])
    r.cardNext = { kind: 'drought', season: 6, sev: 3 } as unknown as NonNullable<Realm['cardNext']>
    const v = { hero: 'us-1', seat: 'priest', act: 'heaven', n: 1 } as const
    r.court = { season: 4, voices: [v] }
    settle(r, 0)
    assert.equal(r.cardNext!.sev, 2)
    r.court = { season: 4, voices: [{ ...v, n: 3 }] }
    settle(r, 0)
    assert.equal(r.cardNext, null)
  })
})

describe('고르지 않아도 손해가 없다', () => {
  it('다음에 — 곳간·장수가 그대로고 다음 몫만 한 번 +1', () => {
    const r = board(['call', 'arm'])
    stepCourt(r)
    const n0 = sizeOf(r, 'us', r.heroes['us-2']!, 'general')
    const st = structuredClone(r.stock), heroes = structuredClone(r.heroes)
    assert.deepEqual(settle(r, null), [])
    assert.deepEqual(r.stock, st)
    assert.deepEqual(r.heroes, heroes)
    assert.equal(sizeOf(r, 'us', r.heroes['us-2']!, 'general'), n0 + 1)
    r.season = 7
    stepCourt(r)
    settle(r, null)
    assert.equal(sizeOf(r, 'us', r.heroes['us-2']!, 'general'), n0 + 1) // 쌓이지 않는다
  })

  it('첫 자리 +1 · 끝은 courtMax · 자리 없는 이는 1', () => {
    const r = board(['call', 'arm'])
    Object.assign(r.heroes['us-1']!, { chi: 10 })
    assert.equal(sizeOf(r, 'us', r.heroes['us-1']!, 'chancellor'), 4)
    r.factions['us']!.seatWait = { chancellor: 1 }
    assert.equal(sizeOf(r, 'us', r.heroes['us-1']!, 'chancellor'), P.realm.courtMax)
    assert.equal(sizeOf(r, 'us', r.heroes['us-1']!, 'chancellor', true), 1)
  })

  it('사람을 바꾸면 밀린 몫은 사라지고 그 계절은 말이 없다', () => {
    const r = board(['call'])
    r.factions['us']!.seatWait = { chancellor: 1 }
    const next = advance(r, [{ kind: 'seat', faction: 'us', seat: 'chancellor', hero: 'us-2' }]).next
    assert.equal(seatHero(next, 'us', 'chancellor')!.id, 'us-2')
    assert.equal(next.factions['us']!.seatWait?.chancellor, undefined)
    assert.equal(next.court, undefined)
  })
})

describe('자리를 청한다', () => {
  const asking = (): Realm => {
    const r = board(['call'], 2)
    r.heroes['us-2']!.courtWins = P.realm.courtAskWins
    stepCourt(r)
    return r
  }
  it('앉히면 밀려난 이만 서운하고, 자리가 바뀐다', () => {
    const r = asking()
    assert.deepEqual(r.court!.want, { hero: 'us-2', seat: 'chancellor', over: 'us-1' })
    const b1 = bondOf(r, r.heroes['us-1']!)!, b2 = bondOf(r, r.heroes['us-2']!)!
    settle(r, 0)
    assert.equal(seatHero(r, 'us', 'chancellor')!.id, 'us-2')
    assert.equal(bondOf(r, r.heroes['us-1']!), Math.max(0, b1 - P.realm.courtOust))
    assert.ok(bondOf(r, r.heroes['us-2']!)! >= b2)
  })
  it('기다리라 하면 아무것도 잃지 않고 네 계절은 다시 청하지 않는다', () => {
    const r = asking()
    const h = structuredClone(r.heroes)
    delete h['us-2']!.courtWins
    settle(r, 1)
    assert.deepEqual(r.heroes, h)
    r.heroes['us-2']!.courtWins = P.realm.courtAskWins
    r.season += 3
    stepCourt(r)
    assert.equal(r.court?.want, undefined)
    r.season += 3 * P.realm.courtAskRest
    stepCourt(r)
    assert.ok(r.court?.want !== undefined)
  })
})

describe('작은 나라 · 옛 저장', () => {
  it('자리 하나 · 장수 하나여도 열리고, 고르면 돈다', () => {
    const r = board(['rush'], 2)
    for (const h of Object.values(r.heroes)) if (h.faction === 'us' && h.id !== 'us-1' && h.id !== 'us-ruler') h.status = 'dead' as never
    stepCourt(r)
    assert.equal(r.court!.voices.length, 1)
    assert.equal(courtAuto(r, 'us').length, 1)
    assert.doesNotThrow(() => advance(r, courtAuto(r, 'us')))
  })
  it('도읍을 잃으면 조정은 열리지 않는다 · 저장했다 열어도 같다', () => {
    const r = board(['call'], 2)
    stepCourt(r)
    const back = JSON.parse(JSON.stringify(r)) as Realm
    assert.deepEqual(advance(back, [pick(0)]).next, advance(r, [pick(0)]).next)
    r.nodes['our-cap']!.owner = 'guya'
    const n = advance(r, []).next
    assert.equal(n.court, undefined)
  })
  it('새 칸이 없는 옛 저장 — 앉은 이가 다음 계절부터 말한다', () => {
    const r = board(['call', 'arm'])
    for (const k of ['seatOrder', 'seatSince', 'seatWait', 'seatSpoke', 'wantAt'] as const) delete r.factions['us']![k]
    stepCourt(r)
    assert.equal(r.court!.voices.length, 2)
    assert.doesNotThrow(() => courtVoices(r, 'us'))
  })
  it('장수들이 자리마다 두 결로 고루 갈린다 (한쪽이 25% 아래로 내려가지 않는다)', () => {
    for (const s of SEATS) {
      const all = (HERO_POOL as unknown as Hero[]).filter((h) => typeof h.chi === 'number')
      const k = all.filter((h) => styleOf(h, s) === COURT_ACTS[s][0]).length / all.length
      assert.ok(k >= 0.25 && k <= 0.75, `${s} ${k}`)
    }
  })
})
