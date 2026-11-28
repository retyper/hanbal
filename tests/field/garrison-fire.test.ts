import { test } from 'node:test'
import assert from 'node:assert/strict'
import { P } from '../../src/tune/params.ts'
import { practiceConfig } from '../../src/field/practice.ts'
import { labSetup } from '../../src/field/scenario.ts'
import { createField, stepField } from '../../src/field/sim.ts'
import { fieldBowDistance } from '../../src/field/bowRange.ts'
import { G_RIVER, OP_AIM, OP_MOVE, ORD_VOLLEY } from '../../src/field/types.ts'
import { keepOnly } from './kit.ts'

test('공성 연습판에서 수비 궁병은 성벽 안에 전개하고 공격 궁병의 장거리 화살비에 맞선다', () => {
  const s = createField(labSetup(practiceConfig('fort')!))
  const unit = P.field.unit
  const wall = s.map.fort!.wall + 1
  const garrison = s.squads.filter(q => q.side === 1 && q.grp === 'bows')
  const waiting = 6 * P.field.hz
  for (let i = 0; i < waiting; i++) stepField(s)
  assert.ok(garrison.some(q => (q.u / unit) - wall < 5), '궁병이 성벽 가까운 사격 위치를 잡는다')
  assert.ok(garrison.every(q => q.aim < 0), '아직 닿지 않는 적에게는 쏘지 않는다')
  const target = garrison[Math.floor(garrison.length / 2)]!
  const input = { tick:s.tick, g:1 as const, op:OP_AIM, u:target.u, v:target.v } as const
  let counter = false
  for (let i = 0; i < 65 * P.field.hz && !s.end; i++) {
    stepField(s, i === 0 ? [input] : [])
    for (const q of garrison) {
      assert.ok(q.u >= wall * unit, '궁병이 성 밖으로 추격하지 않는다')
      const foe = s.squads[q.aim]
      if (!foe || foe.grp !== 'bows' || q.order !== ORD_VOLLEY) continue
      const d = Math.hypot(q.u - foe.u, q.v - foe.v)
      if (d > fieldBowDistance(s, q, foe) && d <= fieldBowDistance(s, q, foe, true) + unit / 2) counter = true
    }
    if (counter && s.squads.some(q => q.side === 0 && q.grp === 'bows' && q.men < q.menMax)) break
  }
  assert.ok(counter, '일반 사거리 밖에서도 지정 사거리 안의 적에 화살비를 명령한다')
  assert.ok(s.squads.some(q => q.side === 0 && q.grp === 'bows' && q.men < q.menMax), '공격 궁병이 실제 손실을 입는다')
})

test('강변 공성에서 공격군이 보병만 전진시켜도 수비군이 먼저 화살을 쏜다', () => {
  const s = createField(labSetup(practiceConfig('riverFort')!))
  const wall = s.squads.find(q => q.side === 1 && q.grp === 'bows')!
  let fired = false
  for (let i = 0; i < 60 * P.field.hz && !s.end; i++) {
    stepField(s, i === 6 * P.field.hz ? [{tick:s.tick, g:0, op:OP_MOVE, u:wall.u, v:wall.v}] : [])
    const shots = s.log.events.filter(e => e.kind === 'volley')
    if (shots.length) {
      assert.ok(shots.every(e => e.side === 1))
      assert.ok(shots.some(e => e.to !== undefined && s.squads[e.to]?.grp === 'front'))
      fired = true
      break
    }
  }
  assert.ok(fired)
})

test('깊은 물에 들어간 궁병은 화살비를 지정해도 피격 연출용 사격 사건을 내지 않는다', () => {
  const s = createField(labSetup(practiceConfig('riverFort')!))
  const bow = s.squads.find(q => q.side === 0 && q.grp === 'bows')!
  const target = s.squads.find(q => q.side === 1 && q.grp === 'front')!
  keepOnly(s, [bow, target])
  const i = s.map.cells.indexOf(G_RIVER)
  assert.ok(i >= 0)
  const unit = P.field.unit
  Object.assign(bow, {u:(Math.floor(i / s.map.w) + .5) * unit, v:(i % s.map.w + .5) * unit})
  Object.assign(target, {u:bow.u + 8*unit, v:bow.v})
  stepField(s, [{tick:s.tick, g:1, op:OP_AIM, u:target.u, v:target.v}])
  assert.ok(!s.log.events.some(e => e.kind === 'volley' && e.id === bow.id))
  assert.equal(target.hp, target.menMax * 1000)
})
