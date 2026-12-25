import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HAEBI_GIANT as G } from '../src/tune/params.ts'
import { paintSkin, skinLine, skinRows, type SkinNode, type SkinTexture } from '../src/raid/imugi-skin.ts'

const solid: SkinTexture = { data: new Uint8ClampedArray(8 * 8 * 4).fill(200), width: 8, height: 8 }
const bent = (deg: number): SkinNode[] => { const a = deg * Math.PI / 180, n = (x: number, y: number): SkinNode => ({ x, y, w: 80, alpha: 1, lit: 0 }); return [n(60, 200), n(140, 200), n(220, 200), n(220 + 80 * Math.cos(a), 200 - 80 * Math.sin(a)), n(220 + 160 * Math.cos(a), 200 - 160 * Math.sin(a))] }

test('이무기 몸 — 굽어도 가운데 몸에 빈틈이 없다', () => {
  for (const deg of [0, 40, 80, 110]) {
    const line = skinLine(bent(deg)), w = 460, h = 420, out = new Uint32Array(w * h)
    assert.ok(paintSkin(out, w, h, 0, 0, skinRows(line, false), () => solid) > 0)
    for (const p of line.slice(5, -5)) for (let dx = -12; dx <= 12; dx += 3) for (let dy = -12; dy <= 12; dy += 3) assert.equal(out[Math.round(p.y + dy) * w + Math.round(p.x + dx)]! >>> 24, 255, `${deg}도 ${Math.round(p.x + dx)},${Math.round(p.y + dy)}`)
  }
})
test('이무기 몸 — 양 끝은 머리·꼬리가 붙는 그 자리', () => {
  const nodes = bent(70), line = skinLine(nodes)
  assert.deepEqual([line[0]!.x, line[0]!.y], [nodes[0]!.x, nodes[0]!.y])
  assert.deepEqual([line.at(-1)!.x, line.at(-1)!.y], [nodes.at(-1)!.x, nodes.at(-1)!.y])
  assert.ok(G.view.skin.step > 0)
})
