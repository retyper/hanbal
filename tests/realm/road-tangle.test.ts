/**
 * 길이 꼬이지 않는다 (src/ui/realm/roadlayout.ts — 형 10-27: "길도 꼬이지 않게 해 줘")
 *
 *  - 고을 밖에서 두 길이 엇갈리지 않는다
 *  - 판(어느 고을끼리 잇나)은 그대로 — 길 모양의 두 끝은 제 두 고을 자리다
 * 금과 길의 엇갈림까지 판마다 낱낱이 재는 것은 tools/realm-tangle.ts.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { REGION_IDS, regionNations, startRegion } from '../../src/realm/data/regions/index.ts'
import { curvePts } from '../../src/ui/realm/mapgeo.ts'
import { boardRoutes, boardTowns, crossCount, layRoads, roadScale } from '../../src/ui/realm/roadlayout.ts'

describe('길이 꼬이지 않는다', () => {
  for (const region of REGION_IDS) {
    it(`${region} — 길끼리 고을 밖에서 엇갈리지 않고, 두 끝은 제 고을이다`, () => {
      const r = startRegion(region, 1, regionNations(region)[0]!)
      const routes = boardRoutes(r)
      const { towns } = boardTowns(r)
      const at = new Map(towns.map((t) => [t.id, t.p] as const))
      const { hub } = roadScale(region)
      const edges = Object.values(r.edges).sort((x, y) => (x.id < y.id ? -1 : 1))
      const curve = edges.map((ed) => curvePts(routes.get(ed.id)!, 8))
      for (const [i, ed] of edges.entries()) {
        const p = routes.get(ed.id)!
        const near = (q: readonly number[], t: readonly number[]): boolean => Math.hypot(q[0]! - t[0]!, q[1]! - t[1]!) < 0.5
        assert.ok(near(p[0]!, at.get(ed.a)!), `${ed.id} 의 앞 끝`)
        assert.ok(near(p[p.length - 1]!, at.get(ed.b)!), `${ed.id} 의 뒤 끝`)
        for (let j = i + 1; j < edges.length; j++) {
          const o = edges[j]!
          const shared = [ed.a, ed.b].filter((x) => x === o.a || x === o.b).map((x) => at.get(x)!)
          assert.equal(crossCount(curve[i]!, curve[j]!, shared, hub), 0, `${ed.id} ✕ ${o.id}`)
        }
      }
    })
  }

  it('같은 길 수라도 길이 바뀐 저장 지도에는 새 양 끝을 쓴다', () => {
    const original = startRegion('tutorial', 1, regionNations('tutorial')[0]!)
    const [road, alternate] = Object.values(original.edges)
    assert.ok(road && alternate)
    const other = [alternate.a, alternate.b].find(id => id !== road.a && id !== road.b)
    assert.ok(other)
    const changed = { ...original, edges: { ...original.edges, [road.id]: { ...road, b: other } } }
    const start = boardRoutes(original).get(road.id)!
    const next = boardRoutes(changed).get(road.id)!
    const endpoint = boardTowns(changed).towns.find(town => town.id === other)!.p
    assert.notDeepEqual(next, start)
    assert.deepEqual(next.at(-1), endpoint)
    assert.deepEqual(boardRoutes(original).get(road.id), start)
  })

  it('새로 계산하는 길도 같은 캐시 이름의 다른 마을 좌표를 사용한다', () => {
    const base = startRegion('tutorial', 1, regionNations('tutorial')[0]!)
    const first = Object.values(base.edges)[0]!
    const edge = { ...first, id: 'unbaked-test' }
    const a = { id: edge.a, p: [10, 10] as const, size: 1 }
    const b = { id: edge.b, p: [40, 40] as const, size: 1 }
    const newB = { ...b, p: [80, 80] as const }
    const original = layRoads('same-key', 'tutorial', [edge], [a,b], 100, 100)
    const changed = layRoads('same-key', 'tutorial', [edge], [a,newB], 100, 100)
    assert.deepEqual(original.get(edge.id)?.at(-1), b.p)
    assert.deepEqual(changed.get(edge.id)?.at(-1), newB.p)
  })


  it('한강 네 판에서 수운과 같은 양 끝의 육로가 함께 남는다', () => {
    for (const [region, landId, riverId] of [
      ['tutorial', 'e02', 't02'],
      ['mahan', 'h01', 'h14'],
      ['south', 's01', 's49'],
      ['world', 's01', 's49'],
    ] as const) {
      const realm = startRegion(region, 1, regionNations(region)[0]!)
      const land = realm.edges[landId]
      const river = realm.edges[riverId]
      assert.ok(land && river)
      assert.equal(land.kind, 'field')
      assert.deepEqual([river.a, river.b, river.kind, river.waterway], [land.a, land.b, 'sea', 'river'])
      const paths = boardRoutes(realm)
      assert.notDeepEqual(paths.get(landId), paths.get(riverId))
    }
  })

  it('남부와 세계의 한강 수운은 미추홀 해안까지 이어진다', () => {
    for (const region of ['south', 'world'] as const) {
      const realm = startRegion(region, 1, regionNations(region)[0]!)
      const river = realm.edges['s49']!
      const estuary = realm.edges['s54']!
      assert.equal(river.b, estuary.a)
      assert.equal(estuary.kind, 'sea')
      assert.equal(estuary.coastalEnd, estuary.b)
      assert.equal(realm.edges['s02']?.kind, 'field')
    }
    const tutorial = startRegion('tutorial', 1, regionNations('tutorial')[0]!)
    assert.equal(tutorial.edges['t03'], undefined)
    assert.equal(tutorial.edges['t01']?.b, 'tut-gaetgol')
  })
})
