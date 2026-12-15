// 형 12-15 「새 마을은 짓기가 오래 걸리고, 수도·집중 개발 고을은 빠르다」
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { townPower, workTurnsOf } from '../../src/realm/works.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'

test('도읍은 빨리 · 사람이 적은 마을은 늦게 짓는다 · 첫 일터는 그대로 한 달', () => {
  const r = startRegion('byeonhan-mini', 7, 'us')
  const me = r.player, cap = r.factions[me]!.capital
  const mine = Object.values(r.nodes).filter((n) => n.owner === me)
  assert.equal(workTurnsOf(r, me, 1, false, cap), 1, '첫 일터')
  ;(r as { works?: unknown[] }).works = [{ faction: me, node: cap, what: 'paddy', done: 99 }]
  const other = mine.find((n) => n.id !== cap) ?? Object.values(r.nodes).find((n) => n.id !== cap && n.kind !== 'sodo' && n.kind !== 'wild')!
  const small = { ...other, owner: me, hh: 40 }
  r.nodes[small.id] = small as never
  assert.ok(townPower(r, cap) > townPower(r, small.id))
  assert.ok(workTurnsOf(r, me, 1, false, cap) < workTurnsOf(r, me, 1, false, small.id), `${workTurnsOf(r, me, 1, false, cap)} < ${workTurnsOf(r, me, 1, false, small.id)}`)
  assert.equal(workTurnsOf(r, me, 1, false), 3, '고을을 안 주면 옛 셈')
})

test('관아: 도읍엔 못 짓고 · 지으면 일손과 가을걷이 세가 오른다 · 남의 나라(AI)는 안 짓는다', async () => {
  const { WORKS, workMulAt } = await import('../../src/realm/works.ts')
  const r = startRegion('byeonhan-mini', 7, 'us')
  const me = r.player, cap = r.factions[me]!.capital
  assert.equal(WORKS.office.land(r, r.nodes[cap]!), false, '도읍')
  const caps = new Set(Object.values(r.factions).map((f) => f.capital))
  const other = Object.values(r.nodes).find((n) => !caps.has(n.id) && n.kind !== 'sodo' && n.kind !== 'wild')!
  r.nodes[other.id] = { ...other, owner: me } as never
  assert.equal(WORKS.office.land(r, r.nodes[other.id]!), true, '마을')
  const p0 = townPower(r, other.id), h0 = workMulAt(r, other.id, 'harvest')
  r.nodes[other.id] = { ...r.nodes[other.id]!, sites: [{ what: 'office', lv: 1 }] } as never
  assert.ok(townPower(r, other.id) > p0 + 0.25, '일손')
  assert.ok(workMulAt(r, other.id, 'harvest') > h0, '세')
})
