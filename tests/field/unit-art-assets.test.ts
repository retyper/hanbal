import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const legacy = new URL('../../public/realm/anim-px/', import.meta.url)
const root = new URL('./field-units/', legacy)
const plain = ['spear', 'shield', 'bow', 'militia', 'crossbow', 'pike', 'horse', 'axe', 'marine', 'slinger', 'scout', 'firebow'] as const
/** 철갑 그림 (형 12-25 · src/realm/data/iron-art.ts) — 같은 칸·같은 발 줄 */
const kinds = [...plain, 'iron-spear', 'iron-shield', 'iron-axe', 'iron-bow', 'iron-horse']
/** 처음부터 전장 전용 띠만 있는 병종 — 옛 공용 띠가 없다 (12-25) */
const fieldOnly: readonly string[] = ['slinger', 'scout', 'firebow']
type Entry = { cell: [number, number]; feet: number; bodyPx: number; kind: string; cells: number }
const manifest: Record<string, Entry> = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'))
const shared: Record<string, Entry> = JSON.parse(readFileSync(new URL('manifest.json', legacy), 'utf8'))
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

test('field-only unit manifest has the seven infantry and cavalry kinds, the axemen, the marines and the three building-unlocked kinds', () => {
  assert.deepEqual(Object.keys(manifest).sort(), [...kinds].sort())
})

for (const kind of kinds) {
  test(`${kind}: both field strips and masks match their manifest; shared strip stays available`, () => {
    const entry = manifest[kind]!
    const [width, height] = entry.cell
    assert.ok(Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0)
    assert.ok(Number.isInteger(entry.feet) && entry.feet >= 0 && entry.feet < height)
    assert.ok(Number.isFinite(entry.bodyPx) && entry.bodyPx > 0 && entry.bodyPx <= height)
    assert.equal(entry.kind, 'soldier')
    assert.equal(entry.cells, 20)
    for (const [suffix, cells, colorType] of [
      ['', entry.cells, 6],
      ['-mask', entry.cells, 0],
      ['-extra', 22, 6],
      ['-extra-mask', 22, 0],
    ] as const) {
      const file = kind + suffix + '.png'
      const png = readFileSync(new URL(file, root))
      assert.deepEqual(png.subarray(0,8), pngSignature, file)
      assert.equal(png.toString('ascii',12,16), 'IHDR', file)
      assert.equal(png.readUInt32BE(16), width*cells, file)
      assert.equal(png.readUInt32BE(20), height, file)
      assert.equal(png[24], 8, file)
      assert.equal(png[25], colorType, file)
    }
    if (fieldOnly.includes(kind) || kind.startsWith('iron-')) { assert.equal(shared[kind], undefined); return }
    const old = shared[kind]!
    const oldPng = readFileSync(new URL(kind + '.png', legacy))
    assert.deepEqual(oldPng.subarray(0,8), pngSignature)
    assert.equal(oldPng.readUInt32BE(16), old.cell[0] * old.cells)
    assert.equal(oldPng.readUInt32BE(20), old.cell[1])
  })
}
