import {test} from 'node:test'
import assert from 'node:assert/strict'
import { createField, fitBody, stepField } from '../../src/field/sim.ts'
import { plainSetup } from '../../src/field/scenario.ts'
import { FORM_OPEN, G_BLOCK, OP_STANCE, ORD_HOLD, ORD_NONE, STANCE_HOLD, STANCE_OPEN } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'
import { keepOnly, pick, place, run } from './kit.ts'

function shot(open: boolean, block: boolean, reverse = false, terrain = false) {
  const s = createField(plainSetup(7, 1300, false))
  const side = reverse ? 1 : 0, enemy = reverse ? 0 : 1
  const bows = pick(s, side, 'bows'), left = pick(s, side, 'front'), right = pick(s, side, 'front', 1)
  const target = pick(s, enemy, 'front')
  keepOnly(s, [bows, left, right, target])
  place(bows, reverse ? 56 : 48, 20, 100)
  place(left, 52, block ? 20 : 16, 100)
  place(right, 52, 24, 100)
  place(target, reverse ? 48 : 56, 20, 100)
  for (const q of [bows, left, right, target]) { q.order = ORD_NONE; fitBody(q) }
  left.stance = right.stance = open ? STANCE_OPEN : STANCE_HOLD
  if (terrain) s.map.cells[54 * s.map.w + 20] = G_BLOCK
  run(s, P.field.hz * P.field.volleyEventSec)
  const event = s.log.events.find(e => e.kind === 'volley' && e.id === bows.id)
  assert.ok(event, 'the bow unit fired at the hostile front')
  return {event, bows, target}
}

test('길 트기로 실제 두 날개 사이가 열린 쪽만 직사한다', () => {
  for (const reverse of [false, true]) {
    const {event, target} = shot(true, false, reverse)
    assert.equal(event.to, target.id)
    assert.equal(event.direct, 1)
  }
})

test('닫힌 줄과 아군으로 막힌 길은 곡사를 유지한다', () => {
  assert.equal(shot(false, false).event.direct, undefined)
  assert.equal(shot(true, true).event.direct, undefined)
  assert.equal(shot(true, false, false, true).event.direct, undefined)
})

test('방진에서 길 트기로 바꾸면 앞줄이 정지 명령을 풀고 갈라진다', () => {
  const s = createField(plainSetup(7, 1300, false))
  const line = s.squads.filter(q => q.side === 0 && q.grp === 'front')
  stepField(s, [{tick:0, g:0, op:OP_STANCE, u:STANCE_HOLD, v:0}])
  assert.ok(line.every(q => q.order === ORD_HOLD))
  stepField(s, [{tick:s.tick, g:0, op:OP_STANCE, u:STANCE_OPEN, v:0}])
  assert.ok(line.every(q => q.order !== ORD_HOLD && q.stance === STANCE_OPEN && q.form === FORM_OPEN))
})
