import { FERRIES, ROUTES } from './yeongnam-routes.ts'
import { YEONGNAM_PROJ } from './yeongnam.ts'
import type { WorldGeo } from './geoframe.ts'
import { worldGeoOf } from './index.ts'
import { CHAPTER_FERRIES, CHAPTER_ROUTES } from './chapter-routes.ts'
import { SOUTH_FERRIES, SOUTH_ROUTES } from './south-routes.ts'
import { SOUTH_WORLD } from './south-geo.ts'
import { WORLD_RELIEF_FORDS } from './world-geo.ts'
import { WORLD_FERRIES, WORLD_ROUTES } from './world-routes.ts'
import type { REdge, RegionId } from '../../types.ts'

export type Pt = readonly [number, number]

/** 영남 판 그림 좌표(0..1) → 넓어지는 지도의 그림 좌표(0..1) — 영남 고을·길은 넓은 판에 그대로 들어 있다 */
function yToWorld(g: WorldGeo, [x, y]: Pt): Pt {
  const P = YEONGNAM_PROJ
  return g.pos(P.lon0 + x * (P.lon1 - P.lon0), P.lat1 - y * (P.lat1 - P.lat0))
}

/** 남부 판 그림 좌표(0..1) → 넓어지는 지도의 그림 좌표 — 남부 판에선 그대로, 삼한과 북녘 판에선 위도를 옮긴다 */
function southToWorld(g: WorldGeo, [x, y]: Pt): Pt {
  const P = SOUTH_WORLD.proj
  return g.pos(P.lon0 + x * (P.lon1 - P.lon0), P.lat1 - y * (P.lat1 - P.lat0))
}

/** 판마다 미리 셈한 물길 (그림 좌표 0..1) — 영남 길 · 남부 판 길(tools/south-routes.ts)을 그 판 좌표로 옮겨 쓴다. 북녘·요동·요서·연해주·우산국 길은 tools/world-routes.ts */
function viaOf(region: RegionId, id: string): readonly Pt[] | undefined {
  if (region === 'yeongnam') return ROUTES[id]
  const chapter = CHAPTER_ROUTES[region]
  if (chapter !== undefined) return chapter[id]
  const g = worldGeoOf(region)
  if (g === null) return undefined
  if (region === 'world' && WORLD_ROUTES[id] !== undefined) return WORLD_ROUTES[id]
  const s = SOUTH_ROUTES[id]
  if (s !== undefined) return s.map((p) => southToWorld(g, p))
  return ROUTES[id]?.map((p) => yToWorld(g, p))
}

/** 길 위의 점들 (그림 좌표, a → b) — 영남 판은 미리 셈한 물길, 아니면 한 구비 휜 길 */
export function routePoints(region: RegionId, ed: REdge, a: Pt, b: Pt, W: number, H: number): Pt[] {
  const via = viaOf(region, ed.id)
  if (via !== undefined) return [a, ...via.map(([x, y]) => [x * W, y * H] as const), b]
  // 변한 판 — 길 id 로 정한 쪽으로 살짝 휜다 (뱃길은 더 크게, 바닷가를 도는 것처럼)
  let h = 0
  for (const ch of ed.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const side = h % 2 === 0 ? 1 : -1
  const bend = (ed.kind === 'sea' ? 0.16 : 0.07) * side * (0.6 + ((h >> 3) % 5) / 10)
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  return [a, [(a[0] + b[0]) / 2 - dy * bend, (a[1] + b[1]) / 2 + dx * bend], b]
}

/** 나루의 배 자리 (그림 좌표) — 영남 판 · 남부 판의 나루 길 */
export function ferryAt(region: RegionId, ed: REdge, W: number, H: number): Pt | null {
  const g = worldGeoOf(region)
  const chapter = CHAPTER_FERRIES[region]
  if (chapter !== undefined) {
    const f = chapter[ed.id]
    return f === undefined ? null : [f[0] * W, f[1] * H]
  }
  const fw = region === 'world' ? WORLD_RELIEF_FORDS[ed.id] ?? WORLD_FERRIES[ed.id] : undefined
  if (fw !== undefined) return [fw[0] * W, fw[1] * H]
  const fs = g !== null ? SOUTH_FERRIES[ed.id] : undefined
  const f0 = region === 'yeongnam' || g !== null ? FERRIES[ed.id] : undefined
  const f = fs !== undefined && g !== null ? southToWorld(g, fs) : f0 !== undefined && g !== null ? yToWorld(g, f0) : f0
  return f !== undefined ? [f[0] * W, f[1] * H] : null
}
