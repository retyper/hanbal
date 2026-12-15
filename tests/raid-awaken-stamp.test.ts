import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stampPose, stampShake } from '../src/raid/awakening-cutin.ts'

// 12-15 형 「네 글자면 글자 하나하나 쾅쾅쾅쾅」
test('각성 기술 이름 글자는 차례로 하나씩 박히고 시전이 끝나기 전에 다 박힌다', () => {
  const n = 4, landed = (p: number) => Array.from({ length: n }, (_, i) => stampPose(p, i, n).k >= 1).filter(Boolean).length
  assert.equal(landed(0), 0)
  let last = 0
  for (let p = 0; p <= 1.0001; p += .01) { const now = landed(p); assert.ok(now >= last && now - last <= 1, `한 번에 하나씩 ${p}`); last = now }
  assert.equal(landed(.8), n)
  for (let i = 0; i < n; i++) assert.ok(stampPose(0, i, n).scale > 2 && stampPose(1, i, n).scale === 1)
})
test('글자가 박힌 직후만 제목이 흔들리고 다 박힌 뒤에는 멎는다', () => {
  const n = 4, at = stampPose(1, 2, n).landedAt
  assert.notEqual(stampShake(at + .01, n), 0)
  assert.equal(stampShake(.99, n), 0)
  assert.equal(stampShake(0, n), 0)
})
