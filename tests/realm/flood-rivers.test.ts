/** 범람이 따라 번질 강줄기(flood-rivers.ts)가 지금의 나루 길과 맞는가 — 길을 다시 구웠는데 강줄기를 안 구우면 물이 엉뚱한 데 뜬다 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REGION_ART } from '../../src/realm/data/art.ts'
import { STRATEGY_ROADS } from '../../src/realm/data/regions/strategy-roads.ts'
import type { RegionId } from '../../src/realm/types.ts'
import { curvePts, type Pt } from '../../src/ui/realm/mapgeo.ts'
import { FLOOD_RIVERS } from '../../src/ui/realm/flood-rivers.ts'
import { floodLine } from '../../src/ui/realm/mapflood.ts'
import { P } from '../../src/tune/params.ts'

const unitOf = (region: RegionId): number => 0.085 * 0.45 * REGION_ART[region].nodeScale * REGION_ART[region].w

test('나루 길마다 강줄기가 있고, 그 가운데 점이 길 위에 있다 (어긋나면 tools/bake-flood-rivers.py)', () => {
  for (const region of Object.keys(STRATEGY_ROADS) as RegionId[]) {
    const { w: W, h: H } = REGION_ART[region]
    for (const [id, road] of Object.entries(STRATEGY_ROADS[region] ?? {})) {
      if (road[2] !== 'ford') continue
      const river = FLOOD_RIVERS[region]?.[id]
      assert.ok(river, `${region} ${id} 강줄기 없음`)
      const [mid, pts] = river
      const [x, y] = pts[mid]!
      const near = Math.min(...curvePts(road[3].map(([a, b]): Pt => [a * W, b * H]), 12).map(([a, b]) => Math.hypot(a - x * W, b - y * H)))
      assert.ok(near < unitOf(region), `${region} ${id} 강줄기가 길에서 ${(near / unitOf(region)).toFixed(2)} 만큼 벗어났다`)
    }
  }
})

test('물이 닿는 길이는 길 길이를 따르고, 구운 자료가 없으면 길을 가로지른다', () => {
  const F = P.realmMap.wxFlood
  const line = (len: number) => floodLine('yeongnam', 'no-such-road', [len / 2, 0], [[0, 0], [len, 0]], 1000, 1000, 10)
  assert.equal(line(10).reach, F.reachMin * 10)
  assert.equal(line(10_000).reach, F.reach * 10)
  const { pts } = line(200)
  assert.ok(pts[0]![1] * pts[pts.length - 1]![1] < 0, '길의 양쪽으로 뻗는다')
})
