import assert from 'node:assert/strict'
import test from 'node:test'
import { practiceConfig } from '../../src/field/practice.ts'
import { labSetup } from '../../src/field/scenario.ts'
import { createField, stepField, members } from '../../src/field/sim.ts'
import { OP_MOVE } from '../../src/field/types.ts'

// 형 11-30 「원군은 따로 컨트롤 해야겠는데」 — 시험판의 우리 원군은 무리 5 로만 부린다
test('우리 원군은 도착 뒤 무리 5 에만 들고 본대 무리 명령에 딸려 가지 않는다', () => {
  const s = createField(labSetup(practiceConfig('rescue')!))
  assert.equal(s.base, undefined)
  // 원군이 오기 전에는 무리 5 명령을 받지 않는다
  stepField(s, [{ tick: s.tick, g: 5, op: OP_MOVE, u: 100, v: 100 }])
  assert.equal(s.log.dropped, 1)
  while (s.tick < 1800 && !s.end && s.base === undefined) stepField(s)
  assert.ok(s.base !== undefined, '원군이 왔다')
  const late = members(s, 0, 5)
  assert.ok(late.length > 0)
  assert.ok(late.every(q => q.id >= s.base!))
  for (const g of [0, 1, 2, 4]) assert.ok(members(s, 0, g).every(q => q.id < s.base!), `무리 ${g} 에 원군이 섞이지 않는다`)
  const before = s.log.accepted.length
  stepField(s, [{ tick: s.tick, g: 5, op: OP_MOVE, u: late[0]!.u, v: late[0]!.v }])
  assert.equal(s.log.accepted.length, before + 1, '원군 명령을 받는다')
})
