import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RaidResolution, fieldPixels } from '../src/raid/surface.ts'

function sample(resolution: RaidResolution, start: number, intervals: readonly number[], drawing = true) {
  let now = start
  for (const elapsed of intervals) { now += elapsed; resolution.sample(now, drawing) }
  return now
}

test('raid preserves sharp rendering with regular frames and isolated stalls', () => {
  const resolution = new RaidResolution()
  sample(resolution, 0, Array.from({ length: 480 }, (_, i) => i % 80 === 0 ? 90 : 16.7))
  assert.equal(resolution.limit, 2)
})

test('raid reduces draw pixels in steps, only when active combat stays slow', () => {
  const resolution = new RaidResolution()
  const slow = Array<number>(75).fill(35)
  let now = sample(resolution, 0, slow, false)
  assert.equal(resolution.limit, 2)
  now = sample(resolution, now, slow)
  assert.equal(resolution.limit, 1.5)
  assert.deepEqual(fieldPixels(588, 378, 3, false, resolution.limit), { width: 882, height: 567, ratio: 1.5 })
  now = sample(resolution, now, slow)
  assert.equal(resolution.limit, 1)
  sample(resolution, now, slow)
  assert.equal(resolution.limit, 1)
  resolution.reset()
  assert.equal(resolution.limit, 2)
})

test('raid discards timings across pauses and tab switches', () => {
  const resolution = new RaidResolution()
  let now = sample(resolution, 0, Array<number>(38).fill(35))
  now = sample(resolution, now, [4000], false)
  sample(resolution, now + 10000, Array<number>(80).fill(16.7))
  assert.equal(resolution.limit, 2)
})
