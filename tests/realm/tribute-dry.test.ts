/** 속국의 공물 · 가뭄 든 해의 하늘 · 대장장이의 새 틀 (형 12-25) */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { isDry, isMonsoon, seasonOf, seasons, yearOf } from '../../src/realm/calendar.ts'
import { canRenewVassal, envoyOptions, makeVassal, relationOf, resolveEnvoys, stepTribute, tributeOf } from '../../src/realm/diplomacy.ts'
import { drawCard, resolveCard, setHarvest } from '../../src/realm/events.ts'
import { ironYearMul } from '../../src/realm/wonders.ts'
import type { Realm, ReportLine } from '../../src/realm/types.ts'

const monthly = (): Realm => ({ ...byeonhanMini(1), clock: 'month' })

describe('속국의 공물', () => {
  it('맺은 계절은 건너뛰고 그 뒤 계절마다 바친다 · 준 만큼 받는다', () => {
    const r = byeonhanMini(1), L: ReportLine[] = []
    makeVassal(r, 'guya', 'us', L)
    stepTribute(r, L)
    assert.equal(L.length, 0)
    r.season += seasons(r, 1)
    const a = r.stock['guya']!.grain, b = r.stock['us']!.grain, give = tributeOf(r, 'guya')
    assert.ok(give.grain > 0)
    stepTribute(r, L)
    assert.equal(L.filter((l) => l.kind === 'tribute' && l.from === 'guya' && l.to === 'us').length, 1)
    assert.equal(r.stock['guya']!.grain, a - give.grain)
    assert.equal(r.stock['us']!.grain, b + give.grain)
  })
  it('우리가 섬기면 우리가 바친다 · 전쟁이면 안 바친다 · 기한이 지나면 끝난다', () => {
    const r = byeonhanMini(1)
    makeVassal(r, 'us', 'guya', [])
    r.season += seasons(r, 1)
    const L: ReportLine[] = []
    stepTribute(r, L)
    assert.ok(L.some((l) => l.kind === 'tribute' && l.from === 'us' && l.to === 'guya'))
    const war: ReportLine[] = []
    relationOf(r, 'us', 'guya').state = 'war'
    stepTribute(r, war)
    assert.equal(war.length, 0)
    relationOf(r, 'us', 'guya').state = 'truce'
    r.season = relationOf(r, 'us', 'guya').vassal!.until + 1
    stepTribute(r, war)
    assert.deepEqual(war, [{ kind: 'vassalEnd', vassal: 'us', lord: 'guya', why: 'expire' }])
    assert.equal(relationOf(r, 'us', 'guya').vassal, undefined)
  })
  it('약조를 깨면 섬기는 사이도 끝난다 · 주인은 하나뿐이다', () => {
    const r = byeonhanMini(1), L: ReportLine[] = []
    makeVassal(r, 'guya', 'us', L)
    relationOf(r, 'guya', 'us').state = 'truce'
    resolveEnvoys(r, [{ kind: 'envoy', from: 'guya', to: 'us', ask: 'break' }] as never, L)
    assert.equal(relationOf(r, 'guya', 'us').vassal, undefined)
    assert.ok(L.some((l) => l.kind === 'vassalEnd' && l.why === 'broke'))
    const other = Object.keys(r.factions).find((f) => f !== 'us' && f !== 'guya')
    if (other === undefined) return
    makeVassal(r, 'guya', 'us', L)
    makeVassal(r, 'guya', other, L)
    assert.equal(relationOf(r, 'guya', 'us').vassal, undefined)
    assert.equal(relationOf(r, 'guya', other).vassal!.lord, other)
  })
  it('기한이 가까우면 다시 묶을 수 있다', () => {
    const r = byeonhanMini(1)
    makeVassal(r, 'guya', 'us', [])
    relationOf(r, 'guya', 'us').state = 'truce'
    assert.equal(canRenewVassal(r, 'us', 'guya'), false)
    assert.ok(!envoyOptions(r, 'us', 'guya').includes('tribute'))
    r.season = relationOf(r, 'us', 'guya').vassal!.until - 1
    assert.ok(envoyOptions(r, 'us', 'guya').includes('tribute'))
    assert.ok(!envoyOptions(r, 'guya', 'us').includes('tribute'))
  })
  it('가을에는 더 바친다', () => {
    const r = byeonhanMini(1)
    const by = new Map<string, number>()
    for (let t = 0; t < 4; t++) by.set(seasonOf(r, t), tributeOf(r, 'guya', t).grain)
    assert.ok(by.get('autumn')! > by.get('spring')!)
  })
})

describe('가뭄 든 해', () => {
  it('가뭄 카드를 펼친 때부터 그해 장마가 없다 · 이듬해 장마는 온다', () => {
    const r = monthly()
    const wet = Array.from({ length: 24 }, (_, t) => t).filter((t) => isMonsoon(r, t))
    const first = wet[0]!, next = wet.find((t) => yearOf(r, t) > yearOf(r, first))!
    r.card = { kind: 'drought', season: first - 1 }
    assert.equal(isMonsoon(r, first), false)
    r.season = first - 1
    resolveCard(r, [], [])
    assert.equal(r.card, null)
    assert.equal(isDry(r, first), true)
    assert.equal(isMonsoon(r, first), false)
    assert.equal(isMonsoon(r, next), true)
  })
  it('가뭄 든 해에는 범람도 풍년 조짐도 안 뽑힌다', () => {
    for (let seed = 1; seed <= 80; seed++) {
      const r = byeonhanMini(seed)
      r.cardSeen = { drought: 0 }
      const k = drawCard(r, 1)?.kind
      assert.ok(k !== 'flood' && k !== 'bounty' && k !== 'drought', `${seed} ${k}`)
    }
  })
})

describe('대장장이의 새 틀', () => {
  it('쇠를 고르면 한 해 동안만 산출이 는다', () => {
    const r = byeonhanMini(1), had = r.stock['us']!.iron
    r.card = { kind: 'smith', season: r.season, node: 'our-cap' }
    resolveCard(r, [{ kind: 'card', faction: 'us', pick: 0 }], [])
    assert.ok(r.stock['us']!.iron > had)
    assert.ok(ironYearMul(r, 'us') > 1)
    r.season += seasons(r, 4)
    assert.equal(ironYearMul(r, 'us'), 1)
  })
})

describe('가을걷이에 거는 사건', () => {
  it('어느 계절에 골라도 다음에 거둘 해에 걸린다', () => {
    for (let t = 0; t < 12; t++) {
      const r = { ...monthly(), season: t }
      setHarvest(r, 'us', 1.2)
      const y = r.harvestMod!['us']!.year
      // 그 해의 여름 끝이 아직 오지 않았다
      let left = false
      for (let u = t; u < t + 12; u++) if (yearOf(r, u) === y && seasonOf(r, u) === 'summer') left = true
      assert.ok(left, `${t}번째 달`)
    }
  })
})
