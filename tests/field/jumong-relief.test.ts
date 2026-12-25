import test from 'node:test'
import assert from 'node:assert/strict'
import { createField, members, overlapAt, stepField, ticksOf } from '../../src/field/sim.ts'
import { HIT_BLOCKED, OP_ATTACK, OP_MOVE, ORD_ATTACK, type FieldInput } from '../../src/field/types.ts'
import { startJumong } from '../../src/realm/data/regions/jumong.ts'
import { campaignMission, missionSetup } from '../../src/realm/field-command.ts'
import type { Side } from '../../src/realm/tactics.ts'
import { mvpMap } from '../../src/field/map.ts'
import { dist2 } from '../../src/field/num.ts'
import { plainSetup } from '../../src/field/scenario.ts'
import { P } from '../../src/tune/params.ts'

function encounter(highland: boolean, cavalryOnly = false, seed = 4) {
  const realm = startJumong(seed)
  const enemy: Side = { F: 200, mix: { pike: 200 }, morale: 1, hero: null, hungry: false, specials: [], water: false, player: false, seen: true }
  const reserve = cavalryOnly ? { horse: 500 } : { spear: 300, bow: 100, horse: 100 }
  const player: Side = { ...enemy, F: 680, mix: { ...reserve, spear: 180 + (reserve.spear ?? 0) }, player: true, relief: { mix: reserve, at: 0.4 } }
  return missionSetup(campaignMission(realm, 'jumong-relief', enemy, player, {
    nodeKind: 'village', edgeKind: 'field', tags: { highland }, field: false, water: false, approach: 'road', ambush: 'none',
  }, 180)!)!
}

test('3장 혼성 원군 500명은 능선에서도 지시를 기다리고 병종이 같은 자리에 겹치지 않는다', () => {
  const setup = encounter(true)
  const s = createField(setup)
  assert.equal(s.squads.filter(q => q.kind === 'militia').reduce((total, q) => total + q.men, 0), 180)
  while (s.tick <= ticksOf(setup.waves![0]!.sec) && !s.end) stepField(s)
  const reinf = members(s, 0, 5)
  assert.equal(reinf.reduce((total, q) => total + q.menMax, 0), 500)
  assert.equal(reinf.filter(q => q.order === ORD_ATTACK).length, 0, '원군 기병은 입력 없이 돌격하면 안 된다')
  for (const [i, q] of reinf.entries()) {
    assert.equal(q.morale, 1000, '원군 정규병이 농민군의 초기 사기 보정을 물려받으면 안 된다')
    assert.ok(reinf.slice(i + 1).every(b => overlapAt(q, q.u, q.v, b) === 0), '다른 원군 대와 같은 자리에 서면 안 된다')
  }
})

test('혼성 원군에 공격을 지시하면 기병이 원군 보병보다 먼저 적과 맞붙지 않는다', () => {
  // 승패는 씨앗 여섯 × 땅 둘로 본다 — 씨앗 하나(4)는 사기 몇 점 차로 갈려 병종 값을 조금만 만져도 뒤집힌다 (12-25 · 24판 재기: 장창 값 바꾸기 전 16승, 뒤 14승)
  let won = 0
  for (const highland of [true, false]) for (let seed = 1; seed <= 6; seed++) {
    const s = createField(encounter(highland, false, seed))
    while (s.base === undefined && !s.end) stepField(s)
    const target = s.squads.filter(q => q.side === 1).sort((a, b) => a.v - b.v)[0]!
    stepField(s, [{ tick: s.tick, g: 5, op: OP_ATTACK, u: target.id, v: 0 }])
    assert.equal(s.log.accepted.length, 1)
    let frontContact = false
    while (!s.end) {
      stepField(s)
      const reinf = members(s, 0, 5)
      frontContact ||= reinf.some(q => q.grp === 'front' && q.lock >= 0)
      if (!frontContact) assert.equal(reinf.some(q => q.grp === 'horse' && q.lock >= 0), false)
    }
    assert.equal(frontContact, true)
    if (s.winner === 0) won++
  }
  assert.ok(won >= 6, `원군이 온 판의 반은 이겨야 한다 (${won}/12)`)
})

test('전군 패주 처리 중에 도착할 원군은 도착 틱부터 도망치는 대신 지시를 받을 수 있다', () => {
  const s = createField(encounter(false, true))
  while (s.base === undefined && !s.end) stepField(s)
  const reinf = members(s, 0, 5)
  assert.equal(reinf.reduce((total, q) => total + q.menMax, 0), 500)
  assert.equal(s.breakTick[0], -1, '도착하기도 전에 전군 패주가 확정되었다')
  assert.ok(reinf.every(q => q.flee === 0))
  const target = s.squads.find(q => q.side === 1 && q.men > 0 && !q.flee)!
  stepField(s, [{ tick: s.tick, g: 5, op: OP_ATTACK, u: target.id, v: 0 }])
  assert.equal(s.log.accepted.length, 1)
  assert.ok(reinf.every(q => q.order === ORD_ATTACK))
})

test('장창병이 기병을 막아도 멀리 있는 농민군은 사기를 잃지 않는다', () => {
  const setup = plainSetup(4, 400, true, mvpMap())
  setup.mvp = true
  setup.sides[0].men = { front: 180, bows: 0, horse: 100 }
  setup.sides[0].kinds = { militia: 180, horse: 100 }
  setup.sides[1].men = { front: 200, bows: 0, horse: 0 }
  setup.sides[1].kinds = { pike: 200 }
  setup.sides[1].player = true
  const s = createField(setup)
  const target = s.squads.filter(q => q.side === 1).sort((a, b) => a.v - b.v)[0]!
  const group = members(s, 0, 2).length ? 2 : 4
  const militia = members(s, 0, 0)
  const unit = P.field.unit
  let attacked = false
  while (s.tick < ticksOf(30) && !s.end) {
    const tick = s.tick, before = militia.map(q => q.shock)
    const orders: FieldInput[] = []
    if (tick === 0) orders.push({ tick, g: group, op: OP_MOVE, u: target.u - 10 * unit, v: target.v })
    if (!attacked && members(s, 0, group).some(q => dist2(q.u, q.v, target.u, target.v) < (12 * unit) ** 2)) {
      orders.push({ tick, g: group, op: OP_ATTACK, u: target.id, v: 0 })
      attacked = true
    }
    stepField(s, orders)
    const repulses = s.log.events.filter(e => e.tick === tick && e.kind === 'impact' && e.how === HIT_BLOCKED && e.side === 0)
    if (!repulses.length) continue
    for (const [i, q] of militia.entries()) {
      for (const e of repulses) {
        const horse = s.squads[e.id]!
        assert.ok(dist2(q.u, q.v, horse.u, horse.v) > ((P.field.routPanicCells + 1) * unit) ** 2)
      }
      assert.equal(q.shock, before[i])
    }
    return
  }
  assert.fail('장창병이 실제로 기병의 돌격을 막아야 한다')
})
