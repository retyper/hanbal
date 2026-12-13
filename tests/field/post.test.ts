// 명령을 받고 닿은 대가 동상이 되지 않는다 · 공격 이동 · 진형은 한 대가 막혀도 나머지가 선다 (형 12-14 수성전)
import test from 'node:test'
import assert from 'node:assert/strict'
import { createField, fieldFormationAvailable, members, runField, stepField } from '../../src/field/sim.ts'
import { openMap, riverMap } from '../../src/field/map.ts'
import { OP_FORMATION, OP_MOVE, OP_SWEEP, ORD_MOVE, type FieldInput, type LiveSetup, type LiveSide } from '../../src/field/types.ts'
import { parse, serialize } from '../../src/field/rec.ts'
import { P } from '../../src/tune/params.ts'

const side = (f: number, b: number, h: number, player: boolean): LiveSide => ({ men: { front: f, bows: b, horse: h }, kinds: { spear: f, bow: b, horse: h }, F: 0, form: 0, morale: 700, hero: { id: player ? 'a' : 'b', mu: 50 }, player, seen: true }) as LiveSide
const battle = (map = riverMap(0), seed = 3): LiveSetup => ({ v: 1, key: 'd', seed, map, sides: [side(644, 434, 86, true), side(580, 290, 290, false)], mvp: true, night: false }) as LiveSetup
const at = (tick: number, op: number, g = 0, u = 0, v = 0): FieldInput => ({ tick, g, op, u, v }) as FieldInput

for (const line of [0, 1, 2]) for (const sec of [5, 20, 45]) {
  test(`진형 ${line} 을 ${sec}초에 한 번 눌러도 같은 수의 적을 막아 낸다`, () => {
    const s = runField(battle(), [at(sec * P.field.hz, OP_FORMATION, 0, line)])
    assert.equal(s.winner, 0)
  })
}

test('보낸 자리에 닿은 앞줄은 손을 떼고 그 자리를 지킨다', () => {
  const s = createField(battle())
  const q = members(s, 0, 0)[0]!
  stepField(s, [at(0, OP_MOVE, 0, q.u + 4 * P.field.unit, q.v)])
  assert.equal(q.order, ORD_MOVE)
  while (s.tick < 12 * P.field.hz) stepField(s, [])
  assert.equal(q.manual, 0)
  assert.ok(q.post)
})

test('공격 이동은 가는 길의 적과 맞붙고, 장수를 뺀 무리만 받는다', () => {
  const s = createField(battle(openMap()))
  const u = Math.round(s.map.u * P.field.unit * .8), v = Math.round(s.map.w * P.field.unit / 2)
  stepField(s, [at(0, OP_SWEEP, 3, u, v)])
  assert.equal(s.log.dropped, 1)
  stepField(s, [at(1, OP_SWEEP, 0, u, v)])
  const front = members(s, 0, 0)
  assert.ok(front.every(q => q.sweep === 1 && q.manual === 0))
  let fought = false
  while (s.end === null && !fought) { stepField(s, []); fought = front.some(q => q.lock >= 0) }
  assert.ok(fought)
  assert.ok(front.some(q => q.target >= 0))
})

test('공격 이동 기록은 그대로 되돌려 재생된다', () => {
  const orders = [at(30, OP_SWEEP, 0, 20000, 20000), at(60, OP_FORMATION, 0, 1)]
  assert.deepEqual(parse(serialize(orders)), orders)
  assert.deepEqual(runField(battle(), orders).stats.lost, runField(battle(), orders).stats.lost)
})

test('진형 자리가 물에 걸린 대가 있어도 진형은 바뀐다', () => {
  const s = createField(battle())
  for (const g of [0, 1] as const) for (const q of members(s, 0, g)) q.u += 12 * P.field.unit
  for (const line of [0, 1, 2]) assert.ok(fieldFormationAvailable(s, line))
})
