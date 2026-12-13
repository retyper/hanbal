import assert from 'node:assert/strict'
import test from 'node:test'
import { packPath, unpackPath } from '../../src/realm/data/zones/pack.ts'

test('구역 패스는 짧게 적었다 되펴도 한 글자도 안 바뀐다 (음수 · 큰 걸음 · 여러 고리)', () => {
  const d = 'M2523.9 337.1L2532.8 337.5L-0.4 -12.0L4908.0 4781.9ZM0.0 0.1L-0.1 0.0L10.0 9.9'
  assert.equal(unpackPath(packPath(d)), d)
  assert.ok(packPath(d).length < d.length / 1.5)
})

test('0.1 눈금이 아닌 패스는 조용히 뭉개지 않고 멈춘다', () => {
  assert.throws(() => packPath('M1.25 2.0L3.0 4.0'))
  assert.throws(() => packPath('M1.0 2.0C3.0 4.0 5.0 6.0 7.0 8.0'))
})
