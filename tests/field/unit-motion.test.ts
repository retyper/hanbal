import assert from 'node:assert/strict'
import test from 'node:test'
import { casualtyFrame, hitFrame, knockFrame, RUN_START, HOLD_START } from '../../src/field/viewUnitMotion.ts'

test('a surviving knocked soldier passes through all twelve frames and stands back up', () => {
  const frames = Array.from({ length: 1000 }, (_, i) => knockFrame(i / 1000))
  assert.deepEqual([...new Set(frames)], Array.from({ length: 12 }, (_, i) => i))
  assert.deepEqual(frames, [...frames].sort((a,b) => a - b))
})

test('a casualty shows impact and fall, then stays in the last prone frame', () => {
  const frames = Array.from({ length: 900 }, (_, ms) => casualtyFrame(ms, 120, 300))
  assert.deepEqual([...new Set(frames)], [0,1,2,3,4,5,6,7])
  assert.equal(casualtyFrame(60000, 120, 300), 7)
  assert.equal(casualtyFrame(0, 0, 300), 4)
})

test('a volley reaction, eight running frames and two guard frames fit the extra strip', () => {
  assert.deepEqual([.1,.35,.55,.9].map(hitFrame), [0,1,2,3])
  assert.equal(RUN_START + 8, HOLD_START)
  assert.equal(HOLD_START + 2, 22)
})
