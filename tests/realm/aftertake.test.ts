/**
 * 고을을 차지한 뒤 고르는 하나 (src/realm/aftertake.ts · 형 12-24 「차지하면 획득하는 게 전혀 없음」 · 조사 12-25)
 *
 *  1. 막 빼앗은 우리 고을에서만 고를 수 있다 (한 달이 지나면 닫힌다)
 *  2. 화면이 보이는 값(afterFx)과 엔진이 거는 값이 같다 — 곡식·철·집·호감·적군·사기
 *  3. 한 고을에 하나 · 고르지 않으면 아무 일도 없다 · 곡식이 모자라면 다독이지 못한다
 *  4. 다른 명령보다 먼저 걸린다 · 같은 입력이면 같은 결과다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { afterChoices, afterFx, applyAfter, settleAfter } from '../../src/realm/aftertake.ts'
import { relationOf } from '../../src/realm/diplomacy.ts'
import { draftLimit, homeRoom, stockOf } from '../../src/realm/economy.ts'
import { advance, neighbors, planned } from '../../src/realm/season.ts'
import { P } from '../../src/tune/params.ts'
import type { Army, Order, Realm, ReportLine } from '../../src/realm/types.ts'

type After = Extract<ReportLine, { kind: 'after' }>
const men = (a: Army | undefined): number => a === undefined ? 0 : Object.values(a.mix).reduce((s: number, v) => s + (v ?? 0), 0)

/** 우리가 지난달 이웃 고을 하나를 빼앗은 판 — 적군 하나가 그 곁으로 물러나 있다 */
function won(seed = 1): { r: Realm; me: string; node: string; foe: Army } {
  const r = byeonhanMini(seed)
  const me = r.armies['a-us']!.faction
  ;(r as { player: string }).player = me
  r.season = 3
  const node = Object.values(r.nodes).find((n) => n.owner !== null && n.owner !== me && n.kind !== 'sodo' && n.hh > 200)!
  node.owner = me
  node.takenAt = 2
  const foe = Object.values(r.armies).find((a) => a.faction !== me)!
  foe.at = neighbors(r, node.id)[0]!
  foe.march = null
  ;(r.relations ??= {})[[me, foe.faction].sort().join('|')] ??= { state: 'neutral', until: null }
  const us = r.armies['a-us']!
  us.at = node.id
  us.march = null
  stockOf(r, me).grain = 500
  stockOf(r, me).iron = 20
  return { r, me, node: node.id, foe }
}
const go = (r: Realm, orders: Order[]): ReportLine[] => { const lines: ReportLine[] = []; settleAfter(r, applyAfter(r, orders, lines)); return lines }

describe('고을을 차지한 뒤 고르기', () => {
  it('막 빼앗은 우리 고을에서만 — 한 달이 지나거나 남의 고을이면 없다', () => {
    const { r, me, node } = won()
    assert.ok(afterFx(r, me, node, 'haul') !== null)
    r.nodes[node]!.takenAt = 1
    assert.equal(afterFx(r, me, node, 'haul'), null, '한 달이 지났다')
    r.nodes[node]!.takenAt = 2
    r.nodes[node]!.owner = null
    assert.equal(afterFx(r, me, node, 'haul'), null, '우리 고을이 아니다')
  })

  it('곳간을 싣는다 — 보인 곡식·철이 그대로 들어오고 집이 떠난다', () => {
    const { r, me, node } = won()
    const fx = afterFx(r, me, node, 'haul')!, hh = r.nodes[node]!.hh
    assert.ok(fx.grain > 0 && fx.iron > 0 && fx.homes < 0, JSON.stringify(fx))
    const line = go(r, [{ kind: 'after', faction: me, node, what: 'haul' }])[0] as After
    assert.equal(stockOf(r, me).grain, 500 + fx.grain)
    assert.equal(stockOf(r, me).iron, 20 + fx.iron)
    assert.equal(r.nodes[node]!.hh, hh + fx.homes)
    assert.deepEqual([line.what, line.grain, line.iron, line.homes], ['haul', fx.grain, fx.iron, fx.homes])
  })

  it('백성을 다독인다 — 곡식이 나가고 집이 돌아오되 품는 집을 넘지 않는다 · 싸우지 않는 이웃만 좋게 본다', () => {
    const { r, me, node } = won()
    const n = r.nodes[node]!
    n.hh = Math.min(n.hh, homeRoom(n) - 5)
    const fx = afterFx(r, me, node, 'calm')!, hh = n.hh
    assert.ok(fx.grain < 0 && fx.homes > 0 && hh + fx.homes <= homeRoom(n), JSON.stringify(fx))
    assert.ok(fx.favorTo.length > 0, '땅이 닿은 나라가 있어야 이 시험이 뜻이 있다')
    const war = fx.favorTo[0]!
    const before = relationOf(r, me, war).favor ?? 0
    const other = won()
    ;(other.r.relations ??= {})[[me, war].sort().join('|')] = { state: 'war', until: null }
    assert.ok(!(afterFx(other.r, me, other.node, 'calm')?.favorTo ?? []).includes(war), '싸우는 나라는 좋게 보지 않는다')
    go(r, [{ kind: 'after', faction: me, node, what: 'calm' }])
    assert.equal(stockOf(r, me).grain, 500 + fx.grain)
    assert.equal(n.hh, hh + fx.homes)
    assert.equal(relationOf(r, me, war).favor, before + P.realm.afterCalmFavor)
  })

  it('곡식이 모자라면 다독이지 못한다 — 곳간이 음수가 되지 않는다', () => {
    const { r, me, node } = won()
    stockOf(r, me).grain = 0
    assert.equal(afterFx(r, me, node, 'calm')?.short, true)
    assert.equal(go(r, [{ kind: 'after', faction: me, node, what: 'calm' }]).length, 0)
    assert.equal(stockOf(r, me).grain, 0)
  })

  it('달아나는 적을 쫓는다 — 곁으로 물러난 적군이 보인 만큼 더 잃고 우리 사기가 내린다', () => {
    const { r, me, node, foe } = won()
    const had = men(foe), us = r.armies['a-us']!, morale = us.morale
    const fx = afterFx(r, me, node, 'chase', foe.id)!
    assert.ok(fx.foeMen > 0 && fx.foeHad === had)
    go(r, [{ kind: 'after', faction: me, node, what: 'chase', army: foe.id }])
    assert.ok(Math.abs(had - men(foe) - fx.foeMen) <= Object.keys(foe.mix).length, `${had} → ${men(foe)} · 보인 값 ${fx.foeMen}`)
    assert.ok(Math.abs(us.morale - Math.max(P.realm.moraleFloor, morale - P.realm.afterChaseMorale)) < 1e-9)
  })

  it('멀리 있거나 화친한 군대는 못 쫓는다 — 고를 것에서 빠진다', () => {
    const { r, me, node, foe } = won()
    assert.ok(afterChoices(r, me, node, [foe.id]).some((x) => x.what === 'chase'))
    ;(r.relations ??= {})[[me, foe.faction].sort().join('|')] = { state: 'truce', until: null }
    assert.ok(!afterChoices(r, me, node, [foe.id]).some((x) => x.what === 'chase'), '화친')
    r.relations![[me, foe.faction].sort().join('|')] = { state: 'war', until: null }
    foe.at = node
    assert.ok(!afterChoices(r, me, node, [foe.id]).some((x) => x.what === 'chase'), '곁의 고을이 아니다')
    assert.ok(!afterChoices(r, me, node, ['없는 군대']).some((x) => x.what === 'chase'))
  })

  it('한 고을에 하나 — 둘이 적혀도 먼저 적힌 것만', () => {
    const { r, me, node } = won()
    const lines = go(r, [{ kind: 'after', faction: me, node, what: 'haul' }, { kind: 'after', faction: me, node, what: 'calm' }])
    assert.deepEqual(lines.map((l) => (l as After).what), ['haul'])
  })

  it('큰 나라에서는 지난 가을걷이에 견준 바닥이 있다', () => {
    const { r, me, node } = won()
    const small = afterFx(r, me, node, 'haul')!.grain
    r.lastHarvest = 20000
    assert.equal(afterFx(r, me, node, 'haul')!.grain, Math.round(20000 * P.realm.afterNation * P.realm.afterHaulGrain))
    assert.ok(afterFx(r, me, node, 'haul')!.grain > small)
    const calm = afterFx(r, me, node, 'calm')!
    assert.equal(-calm.grain, Math.max(1, Math.round(calm.homes * P.realm.afterCalmHome + calm.favorTo.length * P.realm.afterCalmFavor * P.realm.afterCalmGrain)), '다독이는 값은 얻는 것만큼 — 나라가 커도 뛰지 않는다')
    r.nodes[node]!.hh = 0
    assert.equal(afterFx(r, me, node, 'haul'), null, '집이 없는 고을은 싣고 올 것이 없다 — 거저 들어오지 않는다')
  })

  it('집은 다른 명령 뒤에 떠난다 — 화면이 받아 준 징병이 빠지지 않는다 · 청의 답보다 먼저 치른다', () => {
    const { r, me, node, foe } = won()
    stockOf(r, me).grain = 3000
    const most = draftLimit(r, me, node, 'spear')
    assert.ok(most > 0)
    const { next, report } = advance(r, [{ kind: 'after', faction: me, node, what: 'haul' }, { kind: 'draft', faction: me, node, unit: 'spear', n: most }])
    assert.ok(report.lines.some((l) => l.kind === 'draft' && l.n === most), '징병이 다 됐다')
    assert.ok(report.lines.some((l) => l.kind === 'after' && l.homes < 0))
    assert.ok(next.nodes[node]!.hh < r.nodes[node]!.hh)
    // 쫓기로 하고 그 나라의 화친을 받아도 쫓는 것이 먼저다
    const t = won()
    t.r.asks = [{ id: 'ask-1', from: t.foe.faction, to: t.me, kind: 'truce', give: { grain: 0, iron: 0 }, take: { grain: 0, iron: 0 }, until: t.r.season }]
    const out = advance(t.r, [{ kind: 'after', faction: t.me, node: t.node, what: 'chase', army: t.foe.id }, { kind: 'answer', ask: 'ask-1', yes: true }])
    assert.ok(out.report.lines.some((l) => l.kind === 'after' && l.what === 'chase' && l.men > 0), '쫓은 줄이 있다')
    assert.ok(out.report.lines.some((l) => l.kind === 'answered' && l.yes))
    assert.ok(foe.id !== '')
  })

  it('싣고 온 곡식으로 조공 요구를 들어줄 수 있다 · 미리 보는 곳간도 받기로 한 청까지 친다', () => {
    const { r, me, node } = won()
    const from = Object.keys(r.factions).find((f) => f !== me && Object.values(r.nodes).some((n) => n.owner === f))!
    stockOf(r, me).grain = 10
    const got = afterFx(r, me, node, 'haul')!.grain
    r.asks = [{ id: 'ask-1', from, to: me, kind: 'demand', give: { grain: 0, iron: 0 }, take: { grain: 10 + Math.floor(got / 2), iron: 0 }, until: r.season }]
    const os: Order[] = [{ kind: 'after', faction: me, node, what: 'haul' }, { kind: 'answer', ask: 'ask-1', yes: true }]
    const was = JSON.stringify(r)
    assert.equal(planned(r, os).stock[me]!.grain, 10 + got - (10 + Math.floor(got / 2)))
    assert.equal(JSON.stringify(r), was, '미리 보기는 판을 고치지 않는다')
    const { report } = advance(r, os)
    assert.ok(report.lines.some((l) => l.kind === 'answered' && l.yes), '낼 것이 있으니 받은 것으로 친다')
    assert.ok(!report.lines.some((l) => l.kind === 'relation' && l.state === 'war'))
  })

  it('미리 보는 곳간(planned)과 한 달을 넘긴 판이 같은 셈을 쓴다 · 같은 입력이면 같은 결과', () => {
    const { r, me, node } = won()
    const o: Order[] = [{ kind: 'after', faction: me, node, what: 'haul' }]
    const fx = afterFx(r, me, node, 'haul')!
    assert.equal(planned(r, o).stock[me]!.grain, 500 + fx.grain, '고른 순간 위 띠에 보이는 곳간')
    assert.equal(stockOf(r, me).grain, 500, '판은 그대로다')
    const a = advance(r, o), b = advance(r, o)
    assert.equal(JSON.stringify(a.next), JSON.stringify(b.next))
    assert.ok(a.report.lines.some((l) => l.kind === 'after' && l.what === 'haul' && l.grain === fx.grain))
  })
})
