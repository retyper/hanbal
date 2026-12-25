/**
 * 판 고르기 — 변한 6국 축소판 · 영남 판 · 삼한 남부 판 · 삼한과 북녘 판(넓어지는 지도)
 * (형: "사료대로 키우고 땅도 넓힘" — 2026-10-18 · "발견국가가 많아지면 확장" · "고구려도 … 꼭 넣어야함" — 2026-10-19).
 * 옛 저장은 region 이 없다 = 변한 축소판.
 */
import type { Realm, RegionId } from '../../types.ts'
import type { WorldGeo } from './geoframe.ts'
import { NATION_IDS, startRealm } from './byeonhan-mini.ts'
import { capitalOnly, keepRivals, sendHome } from './rivals.ts'
import { modernizeNames } from '../placenames.ts'
import { P } from '../../../tune/params.ts'
import { inlandWaterways, mahanEstuary } from './inland-waterways.ts'
import { STRATEGY_ROADS } from './strategy-roads.ts'
import { curvePts } from './route-curve.ts'
import { SOUTH_WORLD } from './south-geo.ts'
import { SOUTH_NATION_IDS, southGeo, startSouth } from './south.ts'
import { WORLD_GEO } from './world-geo.ts'
import { WORLD_NATION_IDS, startWorld, worldGeo } from './world.ts'
import { BYEONHAN_PLACES, BYEONHAN_WORLD, YEONGNAM_WORLD } from './southeast-geo.ts'
import { GEO as YEONGNAM_GEO, YEONGNAM_NATION_IDS, startYeongnam } from './yeongnam.ts'
import { TUTORIAL_NATION_IDS, startTutorial } from './tutorial.ts'
import { TUTORIAL_WORLD, tutorialGeo } from './tutorial-geo.ts'
import { JUMONG_NATION_IDS, startJumong } from './jumong.ts'
import { MAHAN_NATION_IDS, startMahan } from './mahan.ts'
import { MAHAN_WORLD, mahanGeo } from './mahan-geo.ts'
import { SEORA_NATION_IDS, startSeorabeol } from './seorabeol.ts'
import { SEORA_WORLD, seoraGeo } from './seorabeol-geo.ts'
import { GUJI_NATION_IDS, startGujibong } from './gujibong.ts'
import { GUJI_WORLD, gujiGeo } from './gujibong-geo.ts'
import { DAEMUSIN_NATION_IDS, startDaemusin } from './daemusin.ts'
import { DAEMUSIN_WORLD, daemusinGeo } from './daemusin-geo.ts'
import { JUMONG_WORLD, jumongGeo } from './jumong-geo.ts'
import { startCustoms } from '../../hooks.ts'
import { fogStart } from '../../discovery.ts'
import { watchBorders } from '../../scouts.ts'

export const REGION_IDS: readonly RegionId[] = ['tutorial', 'mahan', 'jumong', 'seorabeol', 'gujibong', 'daemusin', 'byeonhan-mini', 'yeongnam', 'south', 'world']

/** 그 판의 고를 수 있는 나라 id */
export function regionNations(region: RegionId): readonly string[] {
  switch (region) {
    case 'yeongnam': return YEONGNAM_NATION_IDS
    case 'south': return SOUTH_NATION_IDS
    case 'world': return WORLD_NATION_IDS
    case 'tutorial': return TUTORIAL_NATION_IDS
    case 'jumong': return JUMONG_NATION_IDS
    case 'mahan': return MAHAN_NATION_IDS
    case 'seorabeol': return SEORA_NATION_IDS
    case 'gujibong': return GUJI_NATION_IDS
    case 'daemusin': return DAEMUSIN_NATION_IDS
    default: return NATION_IDS
  }
}

/** 판을 연다 */
export function startRegion(region: RegionId, seed: number, player: string, edit?: (r: Realm) => void): Realm {
  // 모든 판은 안개 속에서 연다 — 제 땅과 길로 맞닿은 곳만 (형 10-27 · discovery.fogStart)
  const r = openRegion(region, seed, player, edit)
  modernizeNames(r) // 고을 이름은 지금 지명으로 · 옛 이름은 작게 (형 11-03 · placenames.ts)
  fogStart(r)
  watchBorders(r) // 첫 턴부터 우리 고을 이웃의 군세가 범위로 보인다 (scouts.ts · FOCUS D)
  // 배우는 판도 달 시계 (형 11-01: "아직도 턴이 계절로 넘어가잖아" · 0장이 형이 여는 보통 판이다). 상대가 먼저 치지 않아 차례가 흔들리지 않는다
  return P.realm.monthClock >= 1 ? monthClock(r) : r
}

/** 지난 판에도 새 물길을 연결한다. 진행 중인 행군과 그때 저장한 남은 달은 보존한다. */
export function refreshSavedRoutes(r: Realm): Realm {
  const region = regionOf(r)
  const additions = inlandWaterways(region).filter(e => !r.edges[e.id] && r.nodes[e.a] && r.nodes[e.b])
  const oldEstuary = r.edges[mahanEstuary.id]
  if (region === 'mahan' && oldEstuary?.kind === 'sea' && !oldEstuary.coastalEnd
    && oldEstuary.a === mahanEstuary.a && oldEstuary.b === mahanEstuary.b) {
    additions.push({ ...oldEstuary, coastalEnd: mahanEstuary.b })
  }
  const updated = additions.length ? { ...r, edges: { ...r.edges, ...Object.fromEntries(additions.map(e => [e.id, e])) } } : r
  return updated.clock === 'month' ? monthClock(updated) : updated
}

/**
 * 달 시계를 건다 — 한 턴 = 한 달 (형 10-31 · calendar.ts). 길마다 지도 위 길이(km)를 적어 둔다 (행군 달 수 · season.marchTurns).
 * 고을 자리(경위도)가 없는 판(변한 축소판)은 길이를 안 적는다 — 그 판의 길은 한 달 길로 친다.
 */
export function monthClock(r: Realm): Realm {
  const roadKm: Record<string, number> = {}
  const roads = r.region && STRATEGY_ROADS[r.region]
  const geo = worldGeoOf(r.region)
  for (const id of Object.keys(r.edges).sort()) {
    const e = r.edges[id]!
    const a = lonLatOf(r.region, e.a)
    const b = lonLatOf(r.region, e.b)
    if (a === undefined || b === undefined) continue
    const route = roads?.[e.id]
    let length = r.roadKm?.[e.id] ?? kmBetween(a, b)
    if (geo && route && route[0] === e.a && route[1] === e.b && route[2] === e.kind) {
      const {lon0, lon1, lat0, lat1} = geo.proj
      const points = curvePts(route[3])
      length = 0
      let last = a
      for (const [x, y] of points.slice(1)) {
        const next = [lon0 + x*(lon1-lon0), lat1 - y*(lat1-lat0)] as const
        length += kmBetween(last, next)
        last = next
      }
    }
    roadKm[e.id] = Math.round(length * 10) / 10
  }
  return { ...r, clock: 'month', ...(Object.keys(roadKm).length > 0 ? { roadKm } : {}) }
}

/** 고을의 실제 자리 [경도, 위도] — 영남 판은 GEO, 넓어지는 지도·장은 placeOf */
export function lonLatOf(region: RegionId | undefined, id: string): readonly [number, number] | undefined {
  // The small scenario's fictional locations do not change legacy march durations.
  return region === 'byeonhan-mini' ? undefined : placeOf(region, id)
}

/** 두 자리 사이 땅 위 거리(km) — 짧은 거리라 평면으로 어림한다 */
function kmBetween(a: readonly [number, number], b: readonly [number, number]): number {
  const lat = (((a[1] + b[1]) / 2) * Math.PI) / 180
  return Math.hypot((a[0] - b[0]) * P.realm.kmPerLon * Math.cos(lat), (a[1] - b[1]) * P.realm.kmPerLat)
}

function openRegion(region: RegionId, seed: number, player: string, edit?: (r: Realm) => void): Realm {
  // 자유 판은 판을 열 때 풍습의 처음 것을 건다 (바닷가 여덟 나라 — hooks.startCustoms). 장(캠페인)은 짜인 대로.
  // edit — 그 앞에 판을 고친다 (짝 씨앗 도구가 나라의 풍습을 더하고 뺀다 · tools/realm-customs.ts)
  // 자유판은 늘 도읍 하나로 시작한다 (rivals.capitalOnly · 형 10-30)
  const free = (r: Realm): Realm => { capitalOnly(r); edit?.(r); startCustoms(r); sendHome(r); return r }
  switch (region) {
    case 'yeongnam': return free(keepRivals(startYeongnam(seed, player), P.realm.yeongnamRivals))
    case 'south': return free(keepRivals(startSouth(seed, player), P.realm.southRivals))
    case 'world': return free(keepRivals(startWorld(seed, player), P.realm.worldRivals))
    case 'tutorial': return startTutorial(seed)
    case 'jumong': return startJumong(seed)
    case 'mahan': return startMahan(seed)
    case 'seorabeol': return startSeorabeol(seed)
    case 'gujibong': return startGujibong(seed)
    case 'daemusin': return startDaemusin(seed)
    // 자유판마다 타국 수가 정해져 있다 — 판마다 무작위 나라, 나머지 나라 땅은 빈 땅 (rivals.ts · FOCUS.md J)
    // 새 1:1 판은 판 이름을 적어 둔다 — 짧은 유예·붙은 시작이 이 판에만 걸리게 (긴급 위원회 11-04 · 옛 저장은 비어 있어 예전대로)
    default: { const r0 = startRealm(seed, player); r0.region = 'byeonhan-mini'; return free(keepRivals(r0, P.realm.miniRivals)) }
  }
}

/** 이 판은 어느 판인가 (옛 저장 = 변한 축소판) */
export function regionOf(r: Realm): RegionId {
  return r.region ?? 'byeonhan-mini'
}

/** 조각 지도를 이은 판(넓어지는 지도)이면 그 땅 묶음 — 아니면 null */
export function worldGeoOf(region: RegionId | undefined): WorldGeo | null {
  return region === 'byeonhan-mini' ? BYEONHAN_WORLD : region === 'yeongnam' ? YEONGNAM_WORLD : region === 'south' ? SOUTH_WORLD : region === 'world' ? WORLD_GEO : region === 'tutorial' ? TUTORIAL_WORLD : region === 'jumong' ? JUMONG_WORLD : region === 'mahan' ? MAHAN_WORLD : region === 'seorabeol' ? SEORA_WORLD : region === 'gujibong' ? GUJI_WORLD : region === 'daemusin' ? DAEMUSIN_WORLD : null
}

/** 넓어지는 지도의 고을 자리 [경도, 위도] */
export function placeOf(region: RegionId | undefined, id: string): readonly [number, number] | undefined {
  return region === 'byeonhan-mini' ? BYEONHAN_PLACES[id] : region === 'yeongnam' ? YEONGNAM_GEO[id] : region === 'south' ? southGeo(id) : region === 'world' ? worldGeo(id) : region === 'tutorial' ? tutorialGeo(id) : region === 'jumong' ? jumongGeo(id) : region === 'mahan' ? mahanGeo(id) : region === 'seorabeol' ? seoraGeo(id) : region === 'gujibong' ? gujiGeo(id) : region === 'daemusin' ? daemusinGeo(id) : undefined
}
