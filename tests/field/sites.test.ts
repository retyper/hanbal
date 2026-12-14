import test from 'node:test'
import assert from 'node:assert/strict'
import { SITE_PLANS } from '../../src/tune/params.ts'
import { fieldMapForSite } from '../../src/field/map.ts'
import { siteKind } from '../../src/field/sites.ts'
import { G_BLOCK, G_HIGH, type FieldMap } from '../../src/field/types.ts'
import type { EdgeKind, RNode, Tag } from '../../src/realm/types.ts'

type Node = Pick<RNode, 'id' | 'kind' | 'tags'>
const ROADS: readonly (EdgeKind | undefined)[] = [undefined, 'field', 'pass', 'forest', 'reeds', 'ford', 'sea', 'mudflat']
const NODES: readonly Node[] = [
  { id: 'a-field', kind: 'village', tags: [] }, { id: 'b-field', kind: 'capital', tags: ['pines'] }, { id: 'c-field', kind: 'sodo', tags: [] },
  { id: 'a-mount', kind: 'fort', tags: [] }, { id: 'b-mount', kind: 'village', tags: ['high'] }, { id: 'c-mount', kind: 'ironMine', tags: ['iron'] },
  { id: 'a-shore', kind: 'port', tags: [] }, { id: 'b-shore', kind: 'village', tags: ['reeds'] }, { id: 'c-shore', kind: 'village', tags: ['shallows'] },
]
const siege = (node: Node, road: EdgeKind | undefined, built: Tag[], side: 0 | 1 = 1, n = 0): FieldMap =>
  fieldMapForSite({ ...node, tags: [...node.tags, ...built] }, road && { id: `${road}-${n}`, kind: road, tags: [] }, side, 'march', 'none', n * 5)!

/** 벽 안쪽 전부와 벽 앞 ring 칸 */
function home(m: FieldMap): number[] {
  const f = m.fort!, outward = f.side === 0 ? 1 : -1, out: number[] = []
  for (let u = 0; u < m.u; u++) if ((u - f.wall) * outward <= SITE_PLANS.ring) for (let v = 0; v < m.w; v++) out.push(m.cells[u * m.w + v]!)
  return out
}

test('같은 고을의 터는 어느 길로 쳐들어와도 한 칸도 다르지 않다', () => {
  for (const node of NODES) for (const built of [['palisade'], ['palisade', 'moat'], ['earthwall'], ['earthwall', 'moat']] as Tag[][]) for (const side of [0, 1] as const) {
    const first = siege(node, undefined, built, side)
    for (const [n, road] of ROADS.entries()) {
      const m = siege(node, road, built, side, n)
      assert.deepEqual(home(m), home(first), `${node.id} ${built} ${road}`)
      assert.deepEqual(m.pieces, first.pieces)
      assert.deepEqual(m.hills ?? [], first.hills ?? [])
    }
  }
})

test('목책을 토성이나 해자로 올려도 문과 샛길과 언덕은 제자리다', () => {
  for (const node of NODES) {
    const base = siege(node, undefined, ['palisade'])
    for (const built of [['palisade', 'moat'], ['earthwall'], ['earthwall', 'moat']] as Tag[][]) {
      const m = siege(node, undefined, built), gate = (x: FieldMap): number[] => x.pieces.filter(p => p.kind === 'gate').flatMap(p => [p.v0, p.v1])
      assert.deepEqual(gate(m), gate(base))
      assert.deepEqual(m.fort!.sidePasses, base.fort!.sidePasses)
      assert.deepEqual(m.hills ?? [], base.hills ?? [])
    }
  }
})

test('들·산·물가의 터가 서로 다르고 벽 앞에 실제 땅이 있다', () => {
  const plain = (m: FieldMap): string => JSON.stringify([m.fort!.sidePasses, m.pieces.find(p => p.kind === 'gate')?.v0, home(m).join('')])
  const maps = ['a-field', 'a-mount', 'a-shore'].map(id => siege(NODES.find(n => n.id === id)!, undefined, ['palisade']))
  assert.deepEqual(NODES.map(siteKind), ['field', 'field', 'field', 'mountain', 'mountain', 'mountain', 'shore', 'shore', 'shore'])
  assert.equal(new Set(maps.map(plain)).size, 3)
  assert.ok(maps[0]!.hills!.length === 1 && maps[0]!.cells.includes(G_HIGH))
  const out = maps[1]!.fort!.wall - 16
  assert.ok([...maps[1]!.cells.slice(out * maps[1]!.w, (out + 1) * maps[1]!.w)].includes(G_BLOCK))
})

test('지키는 편이 바뀌면 같은 땅이 좌우로만 뒤집힌다', () => {
  for (const node of NODES) {
    const a = siege(node, undefined, ['palisade'], 1), b = siege(node, undefined, ['palisade'], 0)
    assert.deepEqual(a.fort!.sidePasses, b.fort!.sidePasses)
    for (let d = 1; d <= SITE_PLANS.ring; d++) assert.deepEqual(
      [...a.cells.slice((a.fort!.wall - d) * a.w, (a.fort!.wall - d + 1) * a.w)], [...b.cells.slice((b.fort!.wall + d) * b.w, (b.fort!.wall + d + 1) * b.w)], `${node.id} ${d}`)
  }
})
