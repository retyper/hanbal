/** 투석기 (시험장만 · docs/realm/battle-study/58 §4) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LAB_DEFAULT, labSetup, type LabConfig } from '../../src/field/scenario.ts'
import { createField, stepField } from '../../src/field/sim.ts'
import { hashField, snapshot } from '../../src/field/state.ts'
import { P } from '../../src/tune/params.ts'
import type { FieldState } from '../../src/field/types.ts'

const F = P.field, U = F.unit
const cfg = (map: LabConfig['map'], engines?: [number, number]): LabConfig => ({ ...LAB_DEFAULT, map, foe: 1000, spread: 0, ...(engines ? { engines } : {}) })
const start = (map: LabConfig['map'], engines?: [number, number]): FieldState => createField(labSetup(cfg(map, engines), 5))
const go = (s: FieldState, sec: number, until: () => boolean = () => false): void => { for (let i = 0; i < sec * F.hz && s.end === null && !until(); i++) stepField(s) }

test('투석기가 없으면 옛 판 그대로이고, 있으면 같은 씨앗이 같은 판을 낸다', () => {
  const run = (e?: [number, number]): string => { const s = start('stake', e); go(s, 60); return hashField(s) }
  assert.equal(run(), run([0, 0]))
  assert.equal(run([2, 0]), run([2, 0]))
  assert.notEqual(run(), run([2, 0]))
})

test('성을 치는 편에만, 정한 수까지만 놓인다', () => {
  assert.equal(start('meet', [2, 2]).engines, undefined)
  assert.deepEqual(start('stake', [9, 2]).engines!.map(e => e.side), Array(F.engineMax).fill(0))
  assert.deepEqual(start('stakeDef', [2, 1]).engines!.map(e => e.side), [1])
})

test('자리를 잡아야 쏘고, 돌은 예고한 시간 뒤에 문을 깎는다', () => {
  const s = start('stake', [1, 0]), e = s.engines![0]!, gate = s.map.pieces.find(p => p.kind === 'gate')!, hp = gate.hp
  go(s, 60, () => e.shot !== null)
  assert.ok(e.set >= F.engineSetSec * F.hz)
  assert.equal(e.shot!.land - e.shot!.at, Math.round(F.engineWarnSec * F.hz))
  const land = e.shot!.land
  while (s.tick < land) stepField(s)
  assert.equal(gate.hp, hp)
  go(s, 1)
  assert.ok(gate.hp < hp)
  const copy = snapshot(s); copy.engines![0]!.crew = 0
  assert.ok(e.crew > 0)
})

test('적이 달라붙으면 멈추고 끝내 부서진다', () => {
  const s = start('stake', [1, 0]), e = s.engines![0]!, foe = s.squads.find(q => q.side === 1 && q.grp === 'front')!
  Object.assign(foe, { u: e.u + U, v: e.v })
  stepField(s)
  assert.ok(e.crew < F.engineCrew * 1000)
  assert.equal(e.set, 0)
  e.crew = 1; Object.assign(foe, { u: e.u + U, v: e.v })
  stepField(s)
  assert.equal(e.crew, 0)
  assert.ok(s.log.events.some(x => x.kind === 'stone' && x.n === 2))
})

test('지키는 적은 허술한 투석기를 치러 문을 열고 나온다', () => {
  const s = start('stake', [2, 0])
  go(s, 60, () => s.squads.some(q => q.side === 1 && q.grp === 'horse' && q.sally === 1 && q.u < (s.map.fort!.wall - 3) * U))
  assert.ok(s.squads.some(q => q.sally === 1 && q.u < (s.map.fort!.wall - 3) * U))
  go(s, 40, () => s.engines!.every(e => e.crew <= 0))
  assert.ok(s.engines!.every(e => e.crew <= 0))
})

test('적 머리는 떨어질 자리에서 비키고, 제 투석기 앞에 앞줄을 남긴다', () => {
  const s = start('stake', [1, 0]), q = s.squads.find(q => q.side === 1 && q.grp === 'front')!
  s.engines![0]!.fired = 1
  s.engines![0]!.shot = { u: q.u, v: q.v, piece: -1, at: s.tick, land: s.tick + 15 }
  const v = q.v
  stepField(s)
  assert.ok(q.goal !== null && Math.abs(q.goal.v - v) >= F.engineBlastCells * U)
  const d = start('stakeDef', [0, 2])
  go(d, 70)
  const e = d.engines!.find(e => e.crew > 0)!
  assert.ok(d.squads.some(q => q.side === 1 && q.grp === 'front' && q.men > 0 && Math.abs(q.u - e.u) <= F.engineGuardCells * U && Math.abs(q.v - e.v) <= F.engineGuardCells * U))
})
