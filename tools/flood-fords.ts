/**
 * 나루 길 목록 — 판마다 나루(ford) 길의 그림 좌표 · 나루터 자리 · 고을 그림 반 너비를 JSON 으로 찍는다.
 * tools/bake-flood-rivers.py 가 불러 쓴다 (범람이 따라 번질 강줄기를 바탕 그림에서 뽑는 도구).
 */
import { worldGeoOf } from '../src/realm/data/regions/index.ts'
import { REGION_ART } from '../src/realm/data/art.ts'
import { STRATEGY_ROADS } from '../src/realm/data/regions/strategy-roads.ts'
import type { RegionId } from '../src/realm/types.ts'
import { curvePts, ferryAt, midOf, type Pt } from '../src/ui/realm/mapgeo.ts'
import { roadCrossingAt } from '../src/ui/realm/roadlayout.ts'

/** 고을 그림 반 너비의 몫 — mapview 의 nodeHalf 와 같은 셈 (ICON_W 0.085 × 0.45) */
const NODE_HALF = 0.085 * 0.45
const out: unknown[] = []
for (const region of Object.keys(REGION_ART).sort() as RegionId[]) {
  const { w: W, h: H, nodeScale } = REGION_ART[region]
  const base = worldGeoOf(region)?.base
  if (base === undefined) continue
  const fords = Object.entries(STRATEGY_ROADS[region] ?? {}).filter(([, road]) => road[2] === 'ford').map(([id, [a, b, kind, points]]) => {
    const road = points.map(([x, y]): Pt => [x * W, y * H])
    const ed = { id, a, b, kind, tags: [] }
    const at = roadCrossingAt(region, ed, W, H, road) ?? ferryAt(region, ed, W, H)
    return { id, at, mid: midOf(road), road: curvePts(road, 12) }
  })
  out.push({ region, base, W, H, unit: NODE_HALF * nodeScale * W, fords })
}
process.stdout.write(JSON.stringify(out))
