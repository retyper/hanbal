import test from 'node:test'
import assert from 'node:assert/strict'

const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) }, removeItem: (k: string) => { mem.delete(k) } }
const { bindCodes, bindLabel, bindActionOf, setBind, resetBinds, onBindsChange, forgetBinds } = await import('../src/input/binds.ts')

test('겨루기 기본 키: 이동 WASD(+방향키) · 공격 J · 막기 K · 회피 L', () => {
  assert.deepEqual(bindCodes('duel', 'up'), ['KeyW', 'ArrowUp'])
  assert.equal(bindLabel('duel', 'attack'), 'J')
  assert.equal(bindLabel('duel', 'guard'), 'K')
  assert.equal(bindLabel('duel', 'evade'), 'L')
  assert.equal(bindActionOf('duel', 'ArrowLeft'), 'left')
})
test('키를 바꾸면 글자가 바뀌고 · 듣는 곳에 알리고 · 저장된다', () => {
  let calls = 0
  const off = onBindsChange(() => { calls++ })
  assert.equal(setBind('duel', 'attack', 'KeyU'), true)
  assert.equal(bindLabel('duel', 'attack'), 'U')
  assert.equal(calls, 1)
  off()
  forgetBinds()
  assert.equal(bindLabel('duel', 'attack'), 'U')
})
test('남이 쓰는 키를 고르면 둘이 맞바뀐다 · 붙박이 방향키는 못 고른다', () => {
  resetBinds('duel')
  assert.equal(setBind('duel', 'attack', 'KeyK'), true)
  assert.equal(bindLabel('duel', 'attack'), 'K')
  assert.equal(bindLabel('duel', 'guard'), 'J')
  assert.equal(setBind('duel', 'evade', 'ArrowUp'), false)
  assert.equal(bindLabel('duel', 'evade'), 'L')
  resetBinds('duel')
  assert.equal(bindLabel('duel', 'attack'), 'J')
})
test('깨진 저장 값은 버리고 기본 키로', () => {
  mem.set('hanbal.keys.v1', '{"duel":{"attack":5,"nope":"KeyQ"}}')
  forgetBinds()
  assert.equal(bindLabel('duel', 'attack'), 'J')
  mem.set('hanbal.keys.v1', 'not json')
  forgetBinds()
  assert.equal(bindLabel('duel', 'guard'), 'K')
})
