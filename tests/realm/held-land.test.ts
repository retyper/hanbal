/**
 * 빈 땅에 싸우지 않는 사이의 군대가 먼저 와 있으면 — 들어가지 않고 떠난 고을에 선다
 * (비평 12-27: 「할 일」을 따라 빈 마을로 갔더니 묻지도 않고 전쟁 · 형 10-20 "전쟁시도하지 않았는데 왜")
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { declareWar, relationOf } from '../../src/realm/diplomacy.ts'
import { reportText } from '../../src/realm/data/prose.ts'
import { advance, heldBy, planned, scoutSeesNode } from '../../src/realm/season.ts'
import type { Realm } from '../../src/realm/types.ts'

const LAND = 'wild-beodeul'
/** 미리의 군대가 빈 땅에 서 있고, 우리 군대가 그리로 간다 */
function meet(over: Partial<{ force: true; goal: string }> = {}): Realm {
  const r = planned(byeonhanMini(1), [])
  r.armies['a-miri']!.at = LAND
  const a = r.armies['a-us']!
  a.at = 'sodo'
  a.march = { from: 'sodo', to: LAND, edge: 'e24', left: 1, ambush: false, aim: null, ...(over.force === true ? { force: true as const } : {}) }
  if (over.goal !== undefined) { a.goal = over.goal; a.goalAim = r.nodes[over.goal]!.owner }
  return r
}

describe('빈 땅에 먼저 와 선 군대', () => {
  it('싸우지 않는 사이면 들어가지 않는다 — 전쟁이 나지 않고 떠난 고을에 서며, 마주친 군대는 본 것으로 남는다', () => {
    const r = meet()
    assert.equal(heldBy(r, LAND, 'us'), 'miri')
    const { next, report } = advance(r, [])
    assert.notEqual(relationOf(next, 'us', 'miri').state, 'war')
    assert.ok(!report.lines.some((l) => l.kind === 'battle'))
    const a = next.armies['a-us']!
    assert.equal(a.at, 'sodo')
    assert.equal(a.march, null)
    const line = report.lines.find((l) => l.kind === 'recall' && l.army === 'a-us')
    assert.ok(line !== undefined && line.kind === 'recall' && line.why === 'held' && line.owner === 'miri' && line.node === LAND)
    assert.match(reportText(r, next, line, 'us') ?? '', /군대가 먼저 와 있다: 싸우지 않는 사이라/)
    assert.equal(reportText(r, next, line, 'goja'), null) // 남의 일은 모른다
    assert.ok(scoutSeesNode(next, 'us', LAND), '다음 달에 그 군대가 지도에 보인다')
    assert.deepEqual(advance(meet(), []), advance(meet(), []))
  })

  it('알고 치러 갔으면(force) 싸움이 나고 전쟁이 된다 — 명령에 실은 그대로', () => {
    const { next, report } = advance(meet({ force: true }), [])
    assert.ok(report.lines.some((l) => l.kind === 'battle' && l.node === LAND))
    assert.equal(relationOf(next, 'us', 'miri').state, 'war')
    // 명령에서 행군으로 옮겨진다
    const r = meet()
    r.armies['a-us']!.march = null
    const out = advance(r, [{ kind: 'march', army: 'a-us', edge: 'e24', ambush: false, force: true }])
    assert.ok(out.report.lines.some((l) => l.kind === 'battle') || out.next.armies['a-us']?.march?.force === true)
  })

  it('전쟁 중이면 그대로 싸우고, 그 나라 고을을 치러 가는 길이어도 싸운다', () => {
    const w = meet()
    declareWar(w, 'us', 'miri', [], 'attack')
    assert.equal(heldBy(w, LAND, 'us'), null)
    assert.ok(advance(w, []).report.lines.some((l) => l.kind === 'battle' && l.node === LAND))
    assert.ok(advance(meet({ goal: 'miri-cap' }), []).report.lines.some((l) => l.kind === 'battle' && l.node === LAND))
  })

  it('먼 갈 곳으로 가던 군대는 갈 곳을 거둔다 — 달마다 부딪히지 않는다', () => {
    const { next } = advance(meet({ goal: 'anya-fort' }), [])
    assert.equal(next.armies['a-us']!.goal, undefined)
    assert.notEqual(relationOf(next, 'us', 'miri').state, 'war')
    // 다음 걸음에 선 군대가 보이면 떠나지도 않고 멈춘다
    const r = meet({ goal: 'anya-fort' })
    r.armies['a-us']!.march = null
    r.intel['us']![LAND] = { land: true, alert: null, force: { f0: 100, src: 'scout', u: 0.5, season: r.season } }
    const out = advance(r, [])
    assert.ok(out.report.lines.some((l) => l.kind === 'recall' && l.army === 'a-us' && l.why === 'held'))
    assert.equal(out.next.armies['a-us']!.at, 'sodo')
    assert.equal(out.next.armies['a-us']!.goal, undefined)
  })

  it('남의 나라 군대도 우리 군대가 선 빈 땅으로 말없이 들이치지 않는다', () => {
    const r = planned(byeonhanMini(1), [])
    r.armies['a-us']!.at = LAND
    const m = r.armies['a-miri']!
    m.at = 'miri-cap'
    m.march = { from: 'miri-cap', to: LAND, edge: 'e38', left: 1, ambush: false, aim: null }
    const { next, report } = advance(r, [])
    assert.ok(!report.lines.some((l) => l.kind === 'battle'))
    assert.notEqual(relationOf(next, 'us', 'miri').state, 'war')
    assert.equal(next.armies['a-us']!.at, LAND)
    assert.equal(next.armies['a-miri']!.at, 'miri-cap')
  })

  /** 우리 군대가 빈 땅 곰골에서 떠나 버들로 가는 사이, 고자의 군대가 곰골에 들었다 */
  const gone = (rel: 'war' | 'neutral'): Realm => {
    const r = planned(byeonhanMini(1), [])
    r.armies['a-miri']!.at = LAND
    const a = r.armies['a-us']!
    a.at = 'wild-gomgol'
    a.march = { from: 'wild-gomgol', to: LAND, edge: 'e24', left: 1, ambush: false, aim: null }
    r.armies['a-goja']!.at = 'wild-gomgol'
    if (rel === 'war') declareWar(r, 'us', 'goja', [], 'attack')
    return r
  }
  it('떠난 빈 땅에 그 사이 적이 들었으면 걸어 돌아가 맞붙고, 싸우지 않는 군대면 그 곁에 선다', () => {
    const war = advance(gone('war'), []).next
    assert.equal(war.armies['a-us']!.march?.to, 'wild-gomgol')
    const calm = advance(gone('neutral'), []).next
    assert.equal(calm.armies['a-us']!.march, null)
    assert.equal(calm.armies['a-us']!.at, 'wild-gomgol')
    for (const x of ['miri', 'goja']) assert.notEqual(relationOf(calm, 'us', x).state, 'war')
  })

  it('떠난 빈 땅이 그 사이 남의 마을이 됐으면 — 그 마을을 치지 않고 닿은 빈 땅에 선다', () => {
    const r = gone('neutral')
    r.nodes['wild-gomgol']!.owner = 'goja'
    r.nodes['wild-gomgol']!.hh = 50
    let x = r
    for (let i = 0; i < 4; i++) x = advance(x, []).next
    assert.equal(x.armies['a-us']!.at, LAND)
    assert.equal(x.armies['a-us']!.march, null)
    for (const f of ['miri', 'goja']) assert.notEqual(relationOf(x, 'us', f).state, 'war')
  })

  it('돌아오던 군대는 다시 돌아서지 않는다 — 두 빈 땅 사이를 오가며 굶거나, 거둔 출정이 되살아나지 않는다 (검수 12-27)', () => {
    // 버들에서 미리의 도읍을 치러 갔다가 회군하는 길, 버들엔 고자의 군대가 들어와 있다
    const r = planned(byeonhanMini(1), [])
    const a = r.armies['a-us']!
    a.at = LAND
    a.march = { from: 'miri-cap', to: LAND, edge: 'e38', left: 1, ambush: false, aim: null }
    r.armies['a-goja']!.at = LAND
    const { next } = advance(r, [])
    assert.equal(next.armies['a-us']!.march, null)
    assert.equal(next.armies['a-us']!.at, LAND)
    const later = advance(next, []).next
    for (const f of ['miri', 'goja']) assert.notEqual(relationOf(later, 'us', f).state, 'war')
    // 멈춘 군대라 명령이 먹는다
    const out = advance(next, [{ kind: 'march', army: 'a-us', edge: 'e24', ambush: false }]).next.armies['a-us']!
    assert.ok(out.march !== null || out.at !== LAND)
  })

  it('소도 · 주인 있는 땅은 이 규칙이 보지 않는다', () => {
    const r = meet()
    assert.equal(heldBy(r, 'sodo', 'us'), null)
    r.nodes[LAND]!.owner = 'miri'
    assert.equal(heldBy(r, LAND, 'us'), null)
  })
})
