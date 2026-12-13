// 함정 — 목책을 두른 고을에만 · 그 달에 놓임 · 모자란 만큼만 값 · 밟힌 만큼 사라짐 · 고을을 잃으면 없음 (형 12-14)
import test from 'node:test'
import assert from 'node:assert/strict'
import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { advance, fortMul, planned } from '../../src/realm/season.ts'
import { goodOf } from '../../src/realm/economy.ts'
import { canTrap, spendTraps, trapCost, trapsAt } from '../../src/realm/traps.ts'
import { campaignMission, missionSetup, resolveField } from '../../src/realm/field-command.ts'
import { settlementGround } from '../../src/field/map.ts'
import { P } from '../../src/tune/params.ts'
import type { Order, Realm, RNode } from '../../src/realm/types.ts'

const FULL = P.field.trapSetMax
const fresh = (): Realm => {
  const r = planned(byeonhanMini(1), [])
  Object.assign(r.stock['us']!, { wood: 200, grain: 800, iron: 50 })
  return r
}
const lay = (what: 'pit' | 'caltrop'): Order => ({ kind: 'trap', faction: 'us', node: 'our-north', what })
const fence = (r: Realm): void => { r.nodes['our-north'] = { ...r.nodes['our-north']!, tags: [...r.nodes['our-north']!.tags, 'palisade'] } }

test('목책이 없으면 못 놓고, 두르면 그 달에 놓이고 값을 치른다', () => {
  const r = fresh()
  assert.equal(canTrap(r, 'us', 'our-north', 'pit'), false)
  fence(r)
  assert.equal(canTrap(r, 'us', 'guya-cap', 'pit'), false)
  const p = planned(r, [lay('pit'), lay('caltrop')])
  assert.equal(trapsAt(p.nodes['our-north'], 'pit'), FULL)
  assert.equal(goodOf(p.stock['us'], 'wood'), 200 - P.realm.trapPitWood)
  assert.equal(goodOf(p.stock['us'], 'iron'), 50 - P.realm.trapCaltropIron)
  assert.equal(canTrap(p, 'us', 'our-north', 'pit'), false, '다 놓았다')
  const { report } = advance(r, [lay('pit')])
  assert.ok(report.lines.some((l) => l.kind === 'trap' && l.what === 'pit'))
})

test('모자란 자리만큼만 값이 들고 성 배수도 남은 만큼만 오른다', () => {
  const n = { traps: { pit: FULL - 1 } } as unknown as RNode
  assert.deepEqual(trapCost(n, 'pit'), { wood: Math.ceil(P.realm.trapPitWood / FULL), grain: Math.ceil(P.realm.trapPitGrain / FULL) })
  const r = fresh(); fence(r)
  const bare = fortMul(r.nodes['our-north']!, 'summer')
  const some = fortMul({ ...r.nodes['our-north']!, traps: { pit: 1 } }, 'summer'), full = fortMul({ ...r.nodes['our-north']!, traps: { pit: FULL } }, 'summer')
  assert.ok(bare < some && some < full)
})

test('밟힌 것만 사라지고, 고을을 잃으면 다 없어진다', () => {
  const mk = (): RNode => ({ traps: { pit: 4, caltrop: 2 } }) as unknown as RNode
  const a = mk(); assert.deepEqual(spendTraps(a, false, { pit: 3, caltrop: 2 }), { pit: 1, caltrop: 0 }); assert.deepEqual(a.traps, { pit: 3, caltrop: 2 })
  const b = mk(); spendTraps(b, false, undefined); assert.deepEqual(b.traps, { pit: 2, caltrop: 1 })
  const c = mk(); spendTraps(c, true, { pit: 4, caltrop: 2 }); assert.equal(c.traps, undefined)
  assert.equal(spendTraps({} as RNode, false, undefined), null)
})

test('전장에는 놓은 수만큼 놓이고, 같은 명령이면 남는 수도 같다', () => {
  const r = fresh(); fence(r)
  const node = { ...r.nodes['our-north']!, traps: { pit: 4, caltrop: 4 } }
  const ground = settlementGround(node, undefined)
  const side = (player: boolean, n: number) => ({ mix: { spear: n, bow: n / 2, horse: n / 4 }, F: 100, morale: .7, hero: null, player, seen: true }) as never
  const m = campaignMission(r, 'k', side(false, 600), side(true, 500), ground, 0)!
  assert.equal(missionSetup(m)!.map.traps!.length, 8)
  const one = resolveField(m, { cmds: [], fieldOrders: '' } as never)!, two = resolveField(m, { cmds: [], fieldOrders: '' } as never)!
  assert.ok(one.traps!.pit + one.traps!.caltrop < 8)
  assert.deepEqual(one.traps, two.traps)
})
