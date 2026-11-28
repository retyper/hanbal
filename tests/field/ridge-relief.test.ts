import test from 'node:test'
import assert from 'node:assert/strict'
import { createField, stepField } from '../../src/field/sim.ts'
import { mvpSetup, prepareCavalryRescue } from '../../src/field/scenario.ts'
import { meetMap } from '../../src/field/map.ts'
import type { UnitKind } from '../../src/field/types.ts'

function arrival(kind: UnitKind, flat = false) {
  const setup = mvpSetup(4, 1200)
  if (flat) setup.map = meetMap()
  setup.reinf = [{ kind, men: 300, sec: 5, callSec: 0, edge: 1 }, null]
  const state = createField(setup)
  while (state.tick <= 65 && !state.end) stepField(state)
  return state.log.events
}

test('구원 기병은 아군 피해가 없는 초반에 등장하지 않는다', () => {
  const setup = mvpSetup(4, 1200)
  setup.reinf = [{ kind: 'horse', men: 300, sec: 5, callSec: 0, edge: 1, rescue: true }, null]
  const state = createField(setup)
  while (state.tick < 100) stepField(state)
  assert.equal(state.stats.lost[0], 0)
  assert.equal(state.reinf?.[0]?.done, 0)
})

test('위쪽 능선의 기병 원군이 등장해 명령 없이 첫 내리막 충돌을 낸다', () => {
  const setup = mvpSetup(4, 1200)
  prepareCavalryRescue(setup)
  const state = createField(setup)
  let losses = 0, firstHit = -1
  while (state.tick < 650 && !state.end) {
    if (!state.reinf![0]!.done) losses = state.stats.lost[0]
    stepField(state)
    if (firstHit < 0 && state.stats.lost[0]) firstHit = state.tick
    if (state.log.events.some(e => e.downhill && e.id >= 24)) break
  }
  assert.ok(losses > 0)
  const events = state.log.events
  const entry = events.find(e => e.kind === 'reinf')
  assert.equal(entry?.how, 1)
  assert.equal(entry.n, 300)
  assert.ok(firstHit > 0 && firstHit < entry.tick)
  assert.ok(events.some(e => e.kind === 'impact' && e.downhill && e.side === entry.side && e.id >= entry.to! && e.tick > entry.tick))
})

test('우리 전열이 우세한 교전은 구원 원군 없이 끝난다', () => {
  const setup = mvpSetup(4, 1200)
  prepareCavalryRescue(setup)
  const foe = setup.sides[1]
  foe.men = { front: 100, bows: 30, horse: 50 }
  foe.kinds = { spear: 100, bow: 30, horse: 50 }
  const s = createField(setup)
  while (s.tick < 1800 && !s.end) stepField(s)
  assert.ok(s.stats.lost[0] > 0 && s.stats.lost[1] > 0)
  assert.ok(s.end)
  assert.equal(s.reinf?.[0]?.done, 0)
})

test('평지의 기병과 능선 전장의 보병 원군은 일반 합류로 처리한다', () => {
  for (const events of [arrival('horse', true), arrival('spear')]) {
    const entry = events.find(e => e.kind === 'reinf')
    assert.ok(entry)
    assert.equal(entry.how, undefined)
  }
})
