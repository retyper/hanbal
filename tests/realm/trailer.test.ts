import assert from 'node:assert/strict'
import { test } from 'node:test'
import { trailerSeen } from '../../src/ui/realm/trailer.ts'

const key = 'hanbal.trailer.seen'

test('예전 트레일러를 본 기록은 교체한 영상을 건너뛰지 않는다', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const saved = new Map([[key, '1']])
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (name: string) => saved.get(name) ?? null,
  } })
  try {
    assert.equal(trailerSeen(), false)
    saved.set(key, 'old-trailer-hash')
    assert.equal(trailerSeen(), false)
    saved.set(key, 'trailer-test')
    assert.equal(trailerSeen(), true)
    saved.clear()
    assert.equal(trailerSeen(), false)
  } finally {
    if (old !== undefined) Object.defineProperty(globalThis, 'localStorage', old)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
