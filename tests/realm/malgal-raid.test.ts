import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { advance } from '../../src/realm/season.ts'

function warned(seed = 1) {
  let r = startRegion('jumong', seed, 'goguryeo')
  for (let i = 0; i < 6; i++) {
    const { next, report } = advance(r, [])
    assert.ok(!report.lines.some(l => l.kind === 'malgal-result'), '예고 없이 피해를 주지 않는다')
    r = next
    if (r.malgalRaid) {
      assert.ok(report.lines.some(l => l.kind === 'malgal-warning' && l.raid.node === r.malgalRaid?.node))
      return r
    }
  }
  throw new Error('3장에 말갈 습격 예고가 나오지 않았다')
}

test('습격은 우리 국경 마을과 도착일, 방어선과 전리품 및 가호 피해를 기록한다', () => {
  const r = warned()
  const raid = r.malgalRaid!
  assert.deepEqual(warned().malgalRaid, raid)
  assert.equal(r.nodes[raid.node]!.owner, r.player)
  assert.notEqual(raid.node, r.factions[r.player]!.capital)
  assert.equal(raid.due - r.season + 1, 3)
  assert.ok(raid.defenders > 0 && raid.grain > 0 && raid.iron > 0 && raid.households > 0)
  const saved = JSON.parse(JSON.stringify(r)) as typeof r
  assert.deepEqual(saved.malgalRaid, raid)
  const another = startRegion('mahan', 1, 'baekje')
  another.season = r.season
  assert.equal(advance(another, []).next.malgalRaid, undefined)
})

test('당월에도 들어오지 않은 군대는 제외하고 예고한 가호 피해만 한 번 낸다', () => {
  let r = warned()
  const raid = r.malgalRaid!
  while (r.season < raid.due) {
    const turn = advance(r, [])
    assert.ok(!turn.report.lines.some(l => l.kind === 'malgal-result'))
    r = turn.next
  }
  const without = structuredClone(r)
  without.malgalRaid = null
  const orders = [{ kind: 'march', army: 'a-jm-us', edge: 'j01', ambush: false }] as const
  const normal = advance(without, orders).next
  const { next, report } = advance(r, orders)
  assert.equal(next.armies['a-jm-us']!.march?.to, raid.node, '뒤늦은 지원군은 아직 행군 중이다')
  const l = report.lines.find(line => line.kind === 'malgal-result')
  assert.ok(l)
  assert.equal(l.outcome, 'looted')
  assert.equal(l.households, raid.households)
  assert.equal(next.nodes[raid.node]!.hh, normal.nodes[raid.node]!.hh - l.households)
  assert.deepEqual(next.stock[r.player], normal.stock[r.player])
  assert.equal(next.malgalRaid, null)
  assert.ok(!advance(next, []).report.lines.some(line => line.kind === 'malgal-result'))
})

test('기한까지 지원군을 보내면 방어하고 예고한 양만큼 보상을 받는다', () => {
  let r = warned()
  const raid = r.malgalRaid!
  const army = 'a-jm-us'
  const edge = Object.values(r.edges).find(e => [e.a, e.b].includes(raid.node) && [e.a, e.b].includes(r.armies[army]!.at))!
  assert.ok(edge, '실제 접경 마을으로 가는 길을 사용한다')
  const march = { kind: 'march', army, edge: edge.id, ambush: false } as const
  while (r.season < raid.due - 1) r = advance(r, []).next
  r = advance(r, [march]).next
  assert.equal(r.armies[army]!.march?.left, 1, '습격 당월에 닿을 지원군')
  const without = structuredClone(r)
  without.malgalRaid = null
  const normal = advance(without, []).next
  const { next, report } = advance(r, [])
  const l = report.lines.find(line => line.kind === 'malgal-result')
  assert.ok(l)
  assert.equal(l.outcome, 'held')
  assert.equal(next.armies[army]!.at, raid.node)
  assert.equal(next.stock[r.player]!.grain - normal.stock[r.player]!.grain, raid.grain)
  assert.equal(next.stock[r.player]!.iron - normal.stock[r.player]!.iron, raid.iron)
  assert.equal(next.nodes[raid.node]!.hh, normal.nodes[raid.node]!.hh)
})

test('고을을 빼앗기면 공격 대상과 보상을 취소한다', () => {
  const r = warned()
  const raid = r.malgalRaid!
  r.nodes[raid.node]!.owner = 'buyeo'
  const { next, report } = advance(r, [])
  const l = report.lines.find(line => line.kind === 'malgal-result')
  assert.ok(l)
  assert.equal(l.outcome, 'cancelled')
  assert.equal(l.households, 0)
  assert.equal(l.grain, 0)
  assert.equal(next.malgalRaid, null)
})
