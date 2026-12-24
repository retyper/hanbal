/**
 * 고을 일터 · 단 올리기 (works.ts · 형 11-03 "1 사면 나중에 2가 되고 5가 돼")
 *  - 지으면 workTurns 뒤에 선다 · 값이 든다
 *  - 같은 일터를 다시 고르면 단이 오른다 · 값은 workLvCostMul 의 거듭제곱 · 효과는 곱으로 더
 *  - workLvMax 를 넘지 못한다 · 터가 남으면 다른 일터도 짓는다 · 터 수는 땅 크기대로 (형 11-05)
 *  - 같은 판이면 같은 결과 (A1)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { advance } from '../../src/realm/season.ts'
import { canWork, lotCap, lvOf, plotsOf, sitesOf, workBlocked, workCost, workLv, workMulAt, workTurnsOf, worksOf } from '../../src/realm/works.ts'
import { P } from '../../src/tune/params.ts'
import type { Order, Realm } from '../../src/realm/types.ts'

const work = (r: Realm, what: 'paddy' | 'yard', lot?: number): Order => ({ kind: 'work', faction: r.player, node: 'our-cap', what, ...(lot !== undefined ? { lot } : {}) })

describe('마을의 자리', () => {
  it('고른 빈 터에 그대로 선다 · 다음 것도 남의 자리를 밀지 않는다', () => {
    let r = byeonhanMini(7)
    const put = (what: 'paddy' | 'yard', at?: number): void => {
      r.stock[r.player]!.grain = 100000
      r = advance(r, [{ ...work(r, what, sitesOf(r.nodes['our-cap']).length), ...(at !== undefined ? { at } : {}) } as Order]).next
      for (let i = 0; i < 12 && (r.works ?? []).length > 0; i++) r = advance(r, []).next
    }
    const n0 = sitesOf(r.nodes['our-cap']).length
    put('paddy', 3)
    assert.deepEqual(plotsOf(sitesOf(r.nodes['our-cap'])).slice(n0), [3])
    const before = plotsOf(sitesOf(r.nodes['our-cap']))
    put('yard')
    const after = plotsOf(sitesOf(r.nodes['our-cap']))
    assert.deepEqual(after.slice(0, before.length), before)
    assert.equal(new Set(after).size, after.length)
    assert.deepEqual(plotsOf([{ what: 'paddy', lv: 1 }, { what: 'yard', lv: 2 }]), [0, 1]) // 옛 저장
    assert.deepEqual(plotsOf([{ what: 'paddy', lv: 1, at: 2 }, { what: 'yard', lv: 2, at: 2 }]), [2, 0]) // 겹친 값
  })
})

describe('나라의 첫 일터는 그 달에 선다 (형 12-15 · 첫 두 달에 끝나는 일이 없었다)', () => {
  it('첫째는 workFirstTurns · 둘째부터와 단 올리기는 제 달 수 · 두 곳을 함께 시키면 하나만 빠르다', () => {
    let r = byeonhanMini(7)
    for (const n of Object.values(r.nodes)) if (n.owner === r.player) r.nodes[n.id] = { ...n, sites: [], works: undefined } as typeof n
    const have = (x: Realm): number => Object.values(x.nodes).filter((n) => n.owner === x.player).reduce((a, n) => a + sitesOf(n).length, 0)
    assert.equal(have(r), 0)
    assert.equal(workTurnsOf(r, r.player), P.realm.workFirstTurns)
    assert.equal(workTurnsOf(r, r.player, 1, true), P.realm.workTurns, '이번 달에 다른 곳에도 시켰으면 둘째는 제 달 수')
    assert.equal(workTurnsOf(r, r.player, 2), Math.round(P.realm.workTurns * P.realm.workLvTurnsMul))
    r.stock[r.player]!.grain = 100000
    r = advance(r, [work(r, 'paddy')]).next
    assert.equal(have(r), 1, '다음 달 보고에 다 서 있다')
    assert.equal(workTurnsOf(r, r.player), P.realm.workTurns)
    r.stock[r.player]!.grain = 100000
    r = advance(r, [work(r, 'yard', 1)]).next
    assert.equal(have(r), 1, '둘째는 아직 짓는 중')
  })
})

/** 일터 주문을 넣고 다 설 때까지 돌린다 */
function build(r0: Realm, what: 'paddy' | 'yard', lot?: number): Realm {
  let r = r0
  r.stock[r.player]!.grain = 100000
  r = advance(r, [work(r, what, lot)]).next
  for (let i = 0; i < 12 && (r.works ?? []).length > 0; i++) {
    r.stock[r.player]!.grain = 100000
    r = advance(r, []).next
  }
  return r
}

describe('일터 단 올리기', () => {
  it('지으면 1단 · 다시 고르면 2단 · 3단 · 그 위는 못 올린다', () => {
    let r = build(byeonhanMini(1), 'paddy')
    assert.equal(lvOf(r.nodes['our-cap'], 'paddy'), 1)
    assert.equal(workLv(r.nodes['our-cap']), 1)
    const m1 = workMulAt(r, 'our-cap', 'harvest')
    r = build(r, 'paddy')
    assert.equal(workLv(r.nodes['our-cap']), 2)
    const m2 = workMulAt(r, 'our-cap', 'harvest')
    r = build(r, 'paddy')
    assert.equal(workLv(r.nodes['our-cap']), Math.round(P.realm.workLvMax))
    const m3 = workMulAt(r, 'our-cap', 'harvest')
    assert.ok(m1 > 1 && m2 > m1 && m3 > m2, `${m1} ${m2} ${m3}`)
    // 효과 몫이 곱으로 커진다 — 2단은 1단 몫의 workLv2Gain 배
    assert.ok(Math.abs((m2 - 1) / (m1 - 1) - P.realm.workLv2Gain) < 1e-9)
    assert.equal(workBlocked(r, r.player, 'our-cap', 'paddy'), '다 올렸습니다')
    assert.equal(canWork(r, r.player, 'our-cap', 'paddy'), false)
    assert.equal(workBlocked(r, r.player, 'our-cap', 'yard'), null) // 터가 남으면 다른 일터도 (형 11-05: 논을 지으면 다른 걸 못 짓는 게 말이 안 된다)
  })

  it('올리는 값은 단마다 workLvCostMul 배', () => {
    const c1 = workCost('paddy', 1).grain!
    const c2 = workCost('paddy', 2).grain!
    const c3 = workCost('paddy', 3).grain!
    assert.equal(c2, Math.round(c1 * P.realm.workLvCostMul))
    assert.equal(c3, Math.round(c1 * P.realm.workLvCostMul ** 2))
    // 실제로 그만큼 빠진다
    let r = build(byeonhanMini(1), 'paddy')
    r.stock[r.player]!.grain = 1000
    const before = advance(r, []).next.stock[r.player]!.grain
    const after = advance(r, [work(r, 'paddy')]).next.stock[r.player]!.grain
    assert.equal(before - after, c2)
  })

  it('같은 판이면 같은 결과', () => {
    const a = build(build(byeonhanMini(2), 'yard'), 'yard')
    const b = build(build(byeonhanMini(2), 'yard'), 'yard')
    assert.deepEqual(a, b)
    assert.equal(workLv(a.nodes['our-cap']), 2)
  })
})

describe('터 — 땅 크기대로 여러 일터 (형 11-05)', () => {
  it('도읍은 터가 가장 많고 · 논과 장정 마을이 함께 선다 · 터가 차면 더는 못 새로 짓는다', () => {
    let r = build(byeonhanMini(1), 'paddy')
    r = build(r, 'yard')
    const cap = r.nodes['our-cap']!
    assert.deepEqual(worksOf(cap).map(([w]) => w), ['paddy', 'yard'])
    assert.ok(workMulAt(r, 'our-cap', 'harvest') > 1 && workMulAt(r, 'our-cap', 'draft') > 1)
    assert.equal(lotCap(cap), Math.round(P.realm.workLotCapital))
    const village = Object.values(r.nodes).find((n) => n.kind === 'village' || n.kind === 'port')!
    assert.ok(lotCap(cap) > lotCap(village))
    // 터를 다 채우면 새 일터는 막힌다 (올리기는 된다)
    r.nodes['our-cap'] = { ...cap, sites: [{ what: 'paddy', lv: 1 }, { what: 'yard', lv: 1 }, { what: 'market', lv: 1 }, { what: 'smithy', lv: 1 }] }
    assert.match(workBlocked(r, r.player, 'our-cap', 'saltpan') ?? '', /터가 다 찼습니다|맞지 않습니다/)
    assert.equal(workBlocked(r, r.player, 'our-cap', 'paddy'), null)
  })
  it('같은 일터를 여러 터에 — 논 둘이면 몫이 더해지고 · 터마다 따로 단을 올린다 (형 11-09)', () => {
    let r = build(byeonhanMini(1), 'paddy')
    const one = workMulAt(r, 'our-cap', 'harvest')
    r = build(r, 'paddy', 1) // 둘째 터에 또 논
    assert.deepEqual(worksOf(r.nodes['our-cap']).map(([w, lv]) => [w, lv]), [['paddy', 1], ['paddy', 1]])
    const two = workMulAt(r, 'our-cap', 'harvest')
    assert.ok(Math.abs((two - 1) - 2 * (one - 1)) < 1e-9, `논 둘 = 몫 두 배 (${one} → ${two})`)
    r = build(r, 'paddy', 1) // 둘째 논만 2단으로
    assert.deepEqual(worksOf(r.nodes['our-cap']).map(([, lv]) => lv), [1, 2])
    assert.equal(lvOf(r.nodes['our-cap'], 'paddy'), 2)
  })
  it('옛 판의 터(lots: 일터 → 단)도 그대로 읽는다', () => {
    const r = byeonhanMini(1)
    r.nodes['our-cap'] = { ...r.nodes['our-cap']!, lots: { paddy: 2, yard: 1 } }
    assert.deepEqual(worksOf(r.nodes['our-cap']), [['paddy', 2], ['yard', 1]])
    assert.ok(workMulAt(r, 'our-cap', 'harvest') > 1)
  })
  it('옛 판의 일터 하나(work·workLv)도 그대로 읽는다', () => {
    const r = byeonhanMini(1)
    const n = { ...r.nodes['our-cap']!, work: 'paddy' as const, workLv: 2 }
    assert.equal(lvOf(n, 'paddy'), 2)
    assert.deepEqual(worksOf(n), [['paddy', 2]])
  })
})

describe('터 닦기 (형 11-08: 자물쇠 건 터는 공사로 연다)', () => {
  it('마을(터 셋)에서 닦으면 workClearTurns 뒤 터가 넷 · 값이 들고 · 더는 못 닦는다', async () => {
    const { clearBlocked, clearCost, canClear } = await import('../../src/realm/works.ts')
    let r = byeonhanMini(1)
    r.nodes['our-cap'] = { ...r.nodes['our-cap']!, kind: 'village' }
    assert.equal(lotCap(r.nodes['our-cap']), Math.round(P.realm.workLotTown))
    const c = clearCost(r.nodes['our-cap'])
    r.stock[r.player]!.grain = 100000
    ;(r.stock[r.player] as unknown as Record<string, number>)['wood'] = 1000
    assert.equal(canClear(r, r.player, 'our-cap'), true)
    const g0 = r.stock[r.player]!.grain
    r = advance(r, [{ kind: 'clearLot', faction: r.player, node: 'our-cap' }]).next
    assert.ok(r.stock[r.player]!.grain <= g0 - c.grain, '곡식이 든다')
    assert.equal(clearBlocked(r, r.player, 'our-cap'), '이 고을은 지금 다른 일을 짓는 중입니다 (한 번에 하나)')
    for (let i = 0; i < 12 && (r.clears ?? []).length > 0; i++) { r.stock[r.player]!.grain = 100000; r = advance(r, []).next }
    assert.equal(lotCap(r.nodes['our-cap']), Math.round(P.realm.workLotTown) + 1)
    assert.equal(clearBlocked(r, r.player, 'our-cap'), '더 닦을 땅이 없다')
  })
})
