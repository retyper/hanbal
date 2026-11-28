import test from 'node:test'
import assert from 'node:assert/strict'
import { fortMap, riverMap } from '../../src/field/map.ts'
import { G_FORD } from '../../src/field/types.ts'
import { fordMouths } from '../../src/field/viewFord.ts'
import { moatRoute } from '../../src/field/viewMoatRoute.ts'
import { paintTrail } from '../../src/field/viewTrail.ts'

test('wheel ruts stay the same distance apart on straight and diagonal stretches', t => {
  const width = 160, height = 160, imageWidth = 128, imageHeight = 21
  const road = new Uint8ClampedArray(imageWidth * imageHeight * 4)
  for (let y = 0; y < imageHeight; y++) for (let x = 0; x < imageWidth; x++) {
    const i = 4 * (y * imageWidth + x)
    road[i] = y === 5 || y === 15 ? 240 : 40
    road[i + 3] = 255
  }
  const source = { naturalWidth: imageWidth, naturalHeight: imageHeight } as HTMLImageElement
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => ({
      data: road, width: imageWidth, height: imageHeight,
    }) }) }),
  } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  for (const [vx, vy] of [[1, 0], [.6, .8], [-.8, .6]]) {
    const data = new Uint8ClampedArray(width * height * 4)
    const canvas = { width, height, getContext: () => ({
      createImageData: () => ({ data }), putImageData() {},
    }) } as unknown as HTMLCanvasElement
    paintTrail(canvas, source, [
      { x: 80.5 - 50 * vx!, y: 80.5 - 50 * vy! },
      { x: 80.5 + 50 * vx!, y: 80.5 + 50 * vy! },
    ], 20, () => 1)
    const pixel = (offset: number, channel: number) => data[
      4 * (Math.round(80 + offset * vx!) * width + Math.round(80 - offset * vy!)) + channel]
    for (const offset of [-5, 5]) assert.equal(pixel(offset, 0), 240)
    assert.equal(pixel(0, 0), 40)
    for (const offset of [-12, 12]) assert.equal(pixel(offset, 3), 0)
  }
})

test('gravel between the two trail ends stays in simulated ford cells for both deployments', () => {
  for (const side of [0, 1] as const) {
    const field = fortMap(side, true, false, true)
    const river = field.river!, fort = field.fort!
    for (const index of [0, 1] as const) {
      const band = river.fords[index === 0 ? 0 : river.fords.length - 1]!
      const opening = fort.sidePasses![index]!
      const { west, east } = fordMouths(band, river, fort, opening)
      const near = side === 0 ? west : east, far = side === 0 ? east : west
      const gate = (opening[0] + opening[1]) / 2
      assert.ok(Math.abs(near - gate) < Math.abs(far - gate))
      for (let col = river.lo; col < river.hi; col++) {
        const row = Math.floor(west + (east - west) * (col + .5 - river.lo) / (river.hi - river.lo))
        assert.equal(field.cells[col * field.w + row], G_FORD)
      }
    }
    const plainRiver = riverMap(side).river!
    for (const band of plainRiver.fords) {
      const middle = (band[0] + band[1]) / 2
      assert.deepEqual(fordMouths(band, plainRiver), { west: middle, east: middle })
    }
  }
})

test('both edges of every side trail clear the closed moat and its banks', () => {
  for (const side of [0, 1] as const) for (const water of [true, false]) {
    const field = fortMap(side, true, true, water)
    const river = field.river, fort = field.fort!, outward = side === 0 ? 1 : -1
    const ditches = field.pieces!.filter(p => p.kind === 'moat')
    assert.ok(ditches.length)
    for (const [i, cut] of fort.sidePasses!.entries()) {
      const sign = i === 0 ? 1 : -1, mid = (cut[0] + cut[1]) / 2
      const near = river ? ((side === 0 ? river.lo : river.hi) - fort.wall) * outward : 16
      const far = river ? near + river.hi - river.lo : near
      const ends = river && fordMouths(river.fords[i === 0 ? 0 : river.fords.length - 1]!, river, fort, cut)
      const cross = ends ? (side === 0 ? ends.west : ends.east) : mid + sign * 4
      const land = ends ? (side === 0 ? ends.east : ends.west) : cross
      const { route, width } = moatRoute(fort, fort.moat!, ditches[0]!.u1 - ditches[0]!.u0, cut, near, far, cross, land, sign)
      let crossed = false
      for (let j = 1; j < route.length; j++) {
        const a = route[j - 1]!, b = route[j]!
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 12))
        for (let k = 0; k <= steps; k++) {
          const x = a.x + (b.x - a.x) * k / steps, y = a.y + (b.y - a.y) * k / steps
          if (x >= ditches[0]!.u0 && x <= ditches[0]!.u1 && Math.abs(y - mid) < .1) crossed = true
          for (const p of ditches) {
            const dx = Math.max(0, p.u0 - .55 - x, x - p.u1 - .55)
            const dy = Math.max(0, p.v0 - y, y - p.v1)
            assert.ok(Math.hypot(dx, dy) >= width / 2, 'trail edge enters a closed bank')
          }
        }
      }
      assert.ok(crossed, 'trail actually crosses this opening')
    }
  }
})
