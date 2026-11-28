import assert from 'node:assert/strict'
import test from 'node:test'
import { restore } from '../../src/field/viewGroundRestore.ts'
import { groundOverlap } from '../../src/field/viewGroundPeriod.ts'

test('terrain material fills a low-detail patch, retaining the sharp donor and its original colour', () => {
  const width = 320, height = 240
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const grass = x < 160 ? 10 * (2 * ((x + y) % 2) - 1) : 0
    data.set([130 + grass, 111 + grass, 70 + grass, 255], 4 * (y * width + x))
  }
  const before = data.slice()
  restore({ data, width, height } as ImageData)
  let detail = 0, bias = 0
  for (let y = 100; y < 140; y++) for (let x = 185; x < 230; x++) {
    const p = 4 * (width * y + x), change = data[p]! - before[p]!
    detail += Math.abs(change)
    bias += change
    assert.equal(data[p]! - data[p+2]!, 60)
  }
  assert.ok(detail / 1800 > 3)
  assert.ok(Math.abs(bias / 1800) < 1)
  for (let y = 95; y < 125; y++) for (let x = 100; x < 125; x++) {
    const p = 4 * (width * y + x)
    assert.equal(data[p], before[p])
  }
  const row = (y: number) => data.slice(4 * (y * width + 110), 4 * (y * width + 111))
  assert.deepEqual(row(0), row(height - groundOverlap))
})
