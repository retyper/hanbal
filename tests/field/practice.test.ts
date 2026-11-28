import assert from 'node:assert/strict'
import test from 'node:test'
import { PRACTICES, practiceConfig } from '../../src/field/practice.ts'
import { labSetup } from '../../src/field/scenario.ts'
import { P } from '../../src/tune/params.ts'
import { readField } from '../../src/field/viewRead.ts'
import { objectiveTick } from '../../src/field/terrainTactics.ts'
import { OP_BREACH } from '../../src/field/types.ts'
import { createField, stepField } from '../../src/field/sim.ts'

test('every practice opens a distinct selectable configuration and advances on the field', () => {
  assert.equal(new Set(PRACTICES.map(p => p.id)).size, PRACTICES.length)
  for (const { id } of PRACTICES) {
    const cfg = practiceConfig(id)!
    const state = createField(labSetup(cfg))
    stepField(state)
    assert.equal(state.tick, 1, id)
    assert.equal(state.map.w, state.map.u, id)
    assert.ok(state.map.camps.every(c => c.spread < state.map.w), id)
    assert.notEqual(practiceConfig(id)?.sides, cfg.sides)
  }
  assert.equal(practiceConfig('unknown'), undefined)
})

test('the river citadel mirrors ownership, crossings and earthworks for both players', () => {
  for (const [id, owner] of [['citadel', 1], ['citadelDef', 0]] as const) {
    const { map } = labSetup(practiceConfig(id)!)
    assert.equal(map.fort?.side, owner)
    assert.ok(map.fort?.hill && map.fort.earth)
    assert.ok(map.pieces.some(p => p.kind === 'gate' && p.owner === owner))
    assert.ok(map.pieces.some(p => p.kind === 'moat'))
    assert.ok(map.fort.sidePasses?.length)
  }
})

test('same practice mechanism holds the reserve in a winning fight and sends it downhill in a losing one', () => {
  for (const id of ['rescue','holding']) {
    const s = createField(labSetup(practiceConfig(id)!))
    let arrival = false, impact = false
    while (s.tick < 1800 && !s.end) {
      stepField(s)
      arrival ||= s.log.events.some(e => e.kind === 'reinf' && e.side === 0)
      impact ||= s.log.events.some(e => e.kind === 'impact' && e.downhill && e.id >= 24)
      if (impact) break
    }
    assert.equal(arrival, id === 'rescue', id)
    assert.equal(impact, id === 'rescue', id)
    if (id === 'holding') assert.ok(s.end)
  }
})

test('night raids start on the correct side of a real gate with an alerted or scattered garrison', () => {
  for (const id of ['ambushOk', 'ambushBad']) {
    const setup = labSetup(practiceConfig(id)!)
    assert.equal(setup.night, true)
    assert.deepEqual(setup.sides[0].men, {front:160,bows:40,horse:0})
    assert.deepEqual(setup.sides[1].men, {front:200,bows:80,horse:0})
    const state = createField(setup), gate = state.map.pieces.find(p => p.kind === 'gate')!
    const success = id === 'ambushOk', unit = P.field.unit
    assert.ok(state.squads.filter(q => q.side === 0).every(q => success ? q.u >= gate.u1*unit : q.u < gate.u0*unit))
    const defenders = state.squads.filter(q => q.side === 1)
    assert.ok(defenders.every(q => (q.sleep > 0) === success))
    if (success) assert.ok(new Set(defenders.filter(q => q.grp === 'front').map(q => q.u)).size > 1)
  }
})

test('infantry breach a targeted gate from their actual intercepted starting positions', () => {
  const s = createField(labSetup(practiceConfig('ambushBad')!))
  const gate = s.map.pieces.find(p => p.kind === 'gate')!, before = gate.hp
  stepField(s, [{tick:s.tick,g:0,op:OP_BREACH,u:gate.id,v:0}])
  assert.equal(s.log.accepted.at(-1)?.op, OP_BREACH)
  while (!s.end && gate.hp && s.tick < P.field.hz*90) stepField(s)
  assert.ok(before > 0)
  assert.equal(gate.hp,0)
})

test('the objective display explains the same occupants that advance or interrupt capture', () => {
  const s = createField(labSetup(practiceConfig('ambushOk')!))
  const site = s.map.defense!
  const at = { u:site.u*P.field.unit, v:site.v*P.field.unit }
  for (const q of s.squads) { q.u = 0; q.v = 0 }
  const state = () => readField(s).objective!.status
  assert.equal(state(), 'idle')
  Object.assign(s.squads.find(q => q.side === 0 && q.grp === 'bows')!,at)
  assert.equal(state(), 'bows')
  Object.assign(s.squads.find(q => q.side === 0 && q.grp === 'front')!,at)
  objectiveTick(s)
  assert.equal(state(), 'taking')
  assert.equal(s.capture, 1)
  const guard = s.squads.find(q => q.side === 1)!
  Object.assign(guard,at)
  assert.ok(guard.sleep > 0)
  assert.equal(state(), 'taking', 'a sleeping guard cannot contest the point')
  guard.sleep = 0
  objectiveTick(s)
  assert.equal(state(), 'contested')
  assert.equal(s.capture, 0)
})

test('a hidden night column can choose its first move before an automatic engagement', () => {
  for (const seed of [1,4,7,19,42]) {
    const s = createField(labSetup(practiceConfig('ambushOk')!,seed))
    const guards = s.squads.filter(q => q.side === 1)
    assert.equal(readField(s).objective?.status, 'idle')
    for (let i=0; i<5*P.field.hz; i++) stepField(s)
    assert.ok(guards.every(q => q.sleep > 0 && q.men === q.menMax), String(seed))
    assert.equal(s.capture,0)
  }
})
