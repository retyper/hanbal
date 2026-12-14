import {test} from 'node:test'
import assert from 'node:assert/strict'
import { createField, fitBody, stepField } from '../../src/field/sim.ts'
import { plainSetup } from '../../src/field/scenario.ts'
import { CMD_DIRECT, FORM_OPEN, G_BLOCK, OP_AIM, OP_STANCE, ORD_DIRECT, ORD_HOLD, ORD_NONE, STANCE_HOLD, STANCE_OPEN, WHY_NO_LANE, WHY_PRESSED } from '../../src/field/types.ts'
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

/** 활 하나 앞에 벌린 앞줄 둘, gap 칸 앞에 적 앞줄 — 직사 명령의 판 */
function lane(open: boolean, gap: number) {
  const s = createField(plainSetup(7, 1300, false))
  const bows = pick(s, 0, 'bows'), left = pick(s, 0, 'front'), right = pick(s, 0, 'front', 1), target = pick(s, 1, 'front')
  keepOnly(s, [bows, left, right, target])
  place(bows, 48, 20, 100); place(target, 48 + gap, 20, 100)
  place(left, open ? 51 : 40, open ? 16 : 6, 100); place(right, open ? 51 : 40, open ? 24 : 34, 100)
  for (const q of [bows, left, right, target]) { q.order = ORD_NONE; fitBody(q) }
  left.stance = right.stance = open ? STANCE_OPEN : STANCE_HOLD
  return { s, bows, target }
}
const order = (s: ReturnType<typeof lane>['s'], u: number): void => stepField(s, [{ tick: s.tick, g: 1, op: OP_STANCE, u, v: 0 }])

test('직사 명령은 앞줄이 길을 텄거나 적이 바로 앞일 때만 먹힌다 (형 12-15)', () => {
  for (const [open, gap, ok] of [[true, 10, true], [false, 10, false], [false, P.field.directNearCells - 1, true]] as const) {
    const { s, bows } = lane(open, gap)
    stepField(s, [])
    assert.equal(bows.shot !== undefined, ok, `${open} ${gap}`)
    order(s, CMD_DIRECT)
    assert.equal(bows.order === ORD_DIRECT, ok)
    if (!ok) assert.equal(s.grpWhy[1], WHY_NO_LANE)
  }
})

test('직사는 보통 화살보다 세고 · 쏠 곳이 없어지면 풀린다', () => {
  const loss = (cmd: boolean): number => {
    const { s, target } = lane(true, 10)
    stepField(s, [])
    if (cmd) order(s, CMD_DIRECT); else stepField(s, [])
    const from = target.hp
    run(s, 10)
    return from - target.hp
  }
  assert.ok(loss(true) > loss(false) * 1.4, `${loss(true)} / ${loss(false)}`)
  const { s, bows, target } = lane(true, 10)
  s.heroes = createField(plainSetup(7, 1300)).heroes.filter(h => h.side === 0) // 명령의 끝은 장수가 있는 편만 센다
  stepField(s, []); order(s, CMD_DIRECT)
  place(target, 90, 20, 100) // 적이 멀리 물러나 쏠 곳이 없다
  run(s, P.field.hz * (P.field.directGraceSec + 1))
  assert.notEqual(bows.order, ORD_DIRECT)
})

test('근접병이 붙은 활은 화살비도 직사도 못 한다 — 떨어지면 다시 된다', () => {
  const { s, bows, target } = lane(false, 1)
  stepField(s, [])
  assert.equal(bows.pressed, 1)
  for (const i of [{ op: OP_STANCE, u: CMD_DIRECT, v: 0 }, { op: OP_AIM, u: target.u, v: target.v }]) {
    stepField(s, [{ tick: s.tick, g: 1, ...i }])
    assert.equal(bows.order, ORD_NONE)
    assert.equal(s.grpWhy[1], WHY_PRESSED)
  }
  place(target, 53, 20, 100); place(bows, 48, 20, 100)
  stepField(s, [])
  assert.equal(bows.pressed, undefined)
  order(s, CMD_DIRECT)
  assert.equal(bows.order, ORD_DIRECT)
})
