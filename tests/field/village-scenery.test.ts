import test from 'node:test'
import assert from 'node:assert/strict'
import { mapFor, mvpMap, type MapMeta } from '../../src/field/map.ts'
import { plainSetup } from '../../src/field/scenario.ts'
import { runField } from '../../src/field/sim.ts'
import { hashField } from '../../src/field/state.ts'

const plain: MapMeta = {
  edgeKind: 'field', nodeKind: 'village', tags: {}, approach: 'road',
  ambush: 'none', water: false, field: false,
}

test('settlement props are limited to dry, open village and capital battlefields', () => {
  const keys = ['village-hut.webp', 'village-granary.webp', 'village-jars.webp', 'sotdae', 'watchtower']
  for (const side of [0, 1] as const) {
    for (const nodeKind of ['village', 'capital']) {
      const { deco, ...map } = mapFor({ ...plain, nodeKind }, side)!
      assert.deepEqual(deco?.map(p => p.k), keys)
      assert.deepEqual(map, mvpMap())
    }
  }
  for (const variant of [
    { nodeKind: 'field' }, { nodeKind: 'port' }, { edgeKind: 'ford' }, { edgeKind: 'reeds' },
    { edgeKind: 'pass' }, { tags: { highland: true } }, { tags: { palisade: true } },
    { tags: { earthwall: true } }, { tags: { moat: true } }, { tags: { palace: true } },
    { ambush: 'success' }, { water: true },
  ] satisfies Partial<MapMeta>[]) {
    assert.ok(!mapFor({ ...plain, ...variant })?.deco?.some(p => keys.slice(0, 3).includes(p.k)))
  }
})

test('settlement scenery leaves the result and final state hash unchanged', () => {
  const map = mapFor(plain)!
  const simulate = (ground: typeof map) => runField(plainSetup(11, 420, false, ground), [])
  const base = simulate(mvpMap())
  const actual = simulate(map)
  assert.deepEqual([actual.end, actual.winner, actual.tick, hashField(actual)],
    [base.end, base.winner, base.tick, hashField(base)])
})
