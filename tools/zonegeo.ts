/**
 * 고을 구역 굽기의 셈 — tools/bake-zones.ts 가 판마다 한 번 돌려 src/realm/data/zones/ 에 데이터로 적는다
 * (FOCUS H · 형: "국경이 줌마다 꼬이고 작으면 사라짐"). 게임은 이 셈을 하지 않는다 — 구운 구역과 맞닿은 변만 읽는다 (ui/realm/zones.ts).
 *
 * 고을마다의 땅 — 산과 강을 따라 갈린다 (형: "모양이 안이쁨... 고대시대에는 산이나 강같은게 자연국경같은거로 되는거 아닌가?" — 2026-10-19).
 *
 * 고을 구역의 퍼짐 반지름을 기준으로 판을 눈금으로 나누고, 고을들에서 한꺼번에 퍼져 나가는 가장 가까운 길(다익스트라)로 칸마다 주인 고을을 정한다.
 *   - 강 칸에 들어서면 큰 값을 더한다 → 두 고을의 땅이 강에서 맞닿는다 (강이 경계가 된다)
 *   - 산줄기 안은 걸음이 무겁다 → 경계가 능선 쪽으로 밀린다
 *   - 뭍이 있는 판은 바다 칸으로 못 건넌다 → 만 건너편까지 땅이 번지지 않는다
 *   - 고을마다 퍼질 수 있는 끝(큰 고을이 조금 멀리) — 빈 들·먼 바다로 끝없이 번지지 않게
 * 칸의 테두리를 이어 고을마다의 고리로 만들고, 이웃이 같은 구간마다 줄여(더글러스-포이커) 매끈하게(차이킨) 다듬는다.
 * 맞닿은 두 고을은 같은 구간을 똑같이 다듬어 쓰므로 땅빛과 금이 꼭 맞물린다.
 *
 * 길은 제 두 고을의 땅으로 미리 묶는다 (형 10-27: "국경이랑 길이 … 서로 꼬이지 않게") — 길 둘레 몇 칸을 가운데 금까지는 앞 고을,
 * 그 너머는 뒤 고을 땅으로 정해 두고 퍼지기 시작한다. 그래서 길은 남의 고을 땅을 지나지 않고, 두 고을 사이 금을 한 번만 건넌다.
 * 가운데 금은 두 끝에서 같은 걸음(산·강 값까지 셈한)이 되는 자리 — 길이 강을 건너면 대개 그 강에서 갈린다.
 */
import { REGION_ART, nodePos } from '../src/realm/data/art.ts'
import { NATION_IDS, startRealm } from '../src/realm/data/regions/byeonhan-mini.ts'
import { startJumong } from '../src/realm/data/regions/jumong.ts'
import { startMahan } from '../src/realm/data/regions/mahan.ts'
import { startSeorabeol } from '../src/realm/data/regions/seorabeol.ts'
import { startGujibong } from '../src/realm/data/regions/gujibong.ts'
import { startDaemusin } from '../src/realm/data/regions/daemusin.ts'
import { SOUTH_NATION_IDS, startSouth } from '../src/realm/data/regions/south.ts'
import { SOUTH_MOUNTAINS } from '../src/realm/data/regions/south-geo.ts'
import { startTutorial } from '../src/realm/data/regions/tutorial.ts'
import { WORLD_NATION_IDS, startWorld } from '../src/realm/data/regions/world.ts'
import { ISLES, LAND, MOUNTAINS, RIVERS } from '../src/realm/data/regions/yeongnam-geo.ts'
import { YEONGNAM_NATION_IDS, startYeongnam, yeongnamPos } from '../src/realm/data/regions/yeongnam.ts'
import { worldGeoOf } from '../src/realm/data/regions/index.ts'
import { reliefLandRings } from '../src/realm/data/regions/geoframe.ts'
import { readTerrain, wetPixel, type WaterSurface } from './relief-ridges.ts'
import type { ZoneData } from '../src/realm/data/zones/index.ts'
import type { Realm, RegionId } from '../src/realm/types.ts'
import { P as TUNE } from '../src/tune/params.ts'
import { curvePts, ferryAt, routePoints, segCross, type Pt } from '../src/ui/realm/mapgeo.ts'
import { wobble } from '../src/ui/realm/mapsmooth.ts'
import { boardTowns, layRoads, terrReach } from '../src/ui/realm/roadlayout.ts'

/** 판마다 구울 때 쓰는 처음 판 — 고을 자리·종류·길은 판을 어떻게 열든 같다 (빈 땅이 된 고을도 구역은 처음 종류로) */
export function canonicalRealm(region: RegionId): Realm {
  switch (region) {
    case 'yeongnam': return startYeongnam(1, YEONGNAM_NATION_IDS[0]!)
    case 'south': return startSouth(1, SOUTH_NATION_IDS[0]!)
    case 'world': return startWorld(1, WORLD_NATION_IDS[0]!)
    case 'tutorial': return startTutorial(1)
    case 'jumong': return startJumong(1)
    case 'mahan': return startMahan(1)
    case 'seorabeol': return startSeorabeol(1)
    case 'gujibong': return startGujibong(1)
    case 'daemusin': return startDaemusin(1)
    case 'byeonhan-mini': return startRealm(1, NATION_IDS[0]!)
  }
}

/** 구역을 굽는 지형·해상도·길·고을 입력을 기록한다. 값이 바뀌면 tools/bake-zones.ts 로 다시 굽는다. */
export function zoneHash(region: RegionId, r: Realm, cellDiv = CELL_DIV): string {
  const RA = REGION_ART[region]
  const terrain = naturalLines(region, RA.w, RA.h)
  const { towns } = boardTowns(r, true)
  const routes = layRoads(region + ':bake', region, Object.values(r.edges), towns, RA.w, RA.h)
  let s = JSON.stringify({
    w: RA.w, h: RA.h, reach: terrReach(region), cellDiv,
    terrain: { ...terrain, water: terrain.water?.hash },
    riverCost: RIVER_COST, roughMultiplier: ROUGH_MUL,
    roadCorridor: TUNE.realm.roadCorridor, roadCorridorReach: TUNE.realm.roadCorridorReach,
    borderSmooth: TUNE.realm.borderSmooth, borderSimplify: TUNE.realm.borderSimplify,
    borderGap: TUNE.realm.borderGap, borderRiverCells: TUNE.realm.borderRiverCells, borderCrumb: TUNE.realm.borderCrumb, borderFinger: TUNE.realm.borderFinger, borderIsle: [TUNE.realm.borderIsleMin, TUNE.realm.borderIsleSea],
    terrainBorder: [FINE_CELL, FINE_BAND, RIDGE_WEIGHT, GRAIN_WEIGHT, SHORE_HALF, FRAME_OUT, LONGEST_RULE, RULE_BOW],
    borderBend: [TUNE.realmMap.borderWobbleSeg, TUNE.realmMap.borderWobbleAmp, BORDER_BEND_CELL],
  })
  for (const n of Object.values(r.nodes).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const p = nodePos(region, n.id) ?? [0.5, 0.5]
    s += `|${n.id}:${p[0].toFixed(5)},${p[1].toFixed(5)}:${n.kind}`
  }
  for (const e of Object.values(r.edges).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const a = nodePos(region, e.a) ?? [0.5, 0.5]
    const b = nodePos(region, e.b) ?? [0.5, 0.5]
    const shape = routePoints(region, e, a, b, 1, 1)
    s += '|' + [e.id, e.a, e.b, e.kind, JSON.stringify(shape), JSON.stringify(routes.get(e.id)), JSON.stringify(ferryAt(region, e, 1, 1))].join(':')
  }
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0).toString(16).padStart(8, '0')
}

/**
 * 땅을 가를 자연의 금 — 판마다의 강 · 산줄기 · 뭍 (그림 좌표).
 * 지형 바탕이 있는 판은 그림과 함께 구운 수면과 높이 격자를 읽는다.
 */
export function naturalLines(region: RegionId, W: number, H: number): {
  rivers: Pt[][]; rough: Array<[number, number, number, number]>; land: Pt[][] | null; landParity?: true; ridges?: RidgeGrid; water?: WaterSurface
} {
  const g = worldGeoOf(region)
  if (region !== 'yeongnam' && g === null) return { rivers: [], rough: [], land: null }
  if (g?.reliefLand !== undefined) {
    const { water, ridges } = readTerrain(region)
    return { rivers: [], rough: [], land: reliefLandRings(g.reliefLand, W, H), landParity: true, water, ridges }
  }
  const pos = g !== null ? g.pos : yeongnamPos
  const px = ([lon, lat]: readonly [number, number]): Pt => {
    const [x, y] = pos(lon, lat)
    return [x * W, y * H]
  }
  const rivers = (g !== null ? g.rivers : RIVERS).map((rv) => rv.pts.map(px))
  const rough = (g !== null ? SOUTH_MOUNTAINS : MOUNTAINS).map(([lon0, lon1, lat0, lat1]) => {
    const a = px([lon0, lat1])
    const b = px([lon1, lat0])
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] as [number, number, number, number]
  })
  const land = g !== null ? [...g.lands, ...g.isles].map((l) => l.map(px)) : [LAND, ...ISLES].map((l) => l.map(px))
  return { rivers, rough, land }
}

/** 땅 반지름을 몇 칸으로 나눌지 — 게임 중에 셈하던 때(10)보다 곱게. 굽는 때만 무거워진다 */
export const CELL_DIV = 14

/**
 * 판 하나를 굽는다 — 처음 판의 고을(id 순)에서 땅을 가르고(길 둘레는 두 끝 고을 땅으로 묶는다), 고을 id 로 적는다.
 * `cellDiv` — 땅 반지름을 몇 칸으로 나눌지 (클수록 곱다).
 */
export function bakeRegion(region: RegionId, cellDiv = CELL_DIV): { data: ZoneData; cells: Record<string, number> } {
  const r = canonicalRealm(region)
  const { w: W, h: H } = REGION_ART[region]
  const { nodes, towns } = boardTowns(r, true)
  const nat = naturalLines(region, W, H)
  const at = new Map(towns.map((t, i) => [t.id, i] as const))
  // 길 모양 — 게임이 그리는 그대로 (게임은 구운 크기 배수 = 여기 처음 종류의 배수로 길을 편다)
  const rt = layRoads(`${region}:bake`, region, Object.values(r.edges), towns, W, H)
  const roads = Object.values(r.edges).filter((ed) => ed.kind !== 'sea' && at.has(ed.a) && at.has(ed.b)).sort((x, y) => (x.id < y.id ? -1 : 1))
    .map((ed) => ({ a: at.get(ed.a)!, b: at.get(ed.b)!, pts: curvePts(rt.get(ed.id)!, 8) }))
  const t = territory(W, H, terrReach(region), { seeds: towns.map((x) => ({ x: x.p[0], y: x.p[1], size: x.size })), ...nat, roads }, cellDiv)
  const fill: Record<string, string> = {}
  const size: Record<string, number> = {}
  const cells: Record<string, number> = {}
  for (const [i, n] of nodes.entries()) {
    if (t.fills[i] !== '') fill[n.id] = t.fills[i]!
    size[n.id] = towns[i]!.size
    cells[n.id] = t.cells[i]!
  }
  const edge = t.edges.map((e) => [nodes[e.i]!.id, e.j < 0 ? '' : nodes[e.j]!.id, e.d] as const)
  return { data: { hash: zoneHash(region, r, cellDiv), w: W, h: H, size, fill, edge }, cells }
}

interface RidgeGrid { readonly w: number; readonly h: number; readonly base64: string }

export interface TerritoryIn {
  /** 고을 자리(그림 좌표) · 크기 배수 */
  readonly seeds: ReadonlyArray<{ readonly x: number; readonly y: number; readonly size: number }>
  /** 강 (그림 좌표 꺾은선) */
  readonly rivers: readonly (readonly Pt[])[]
  /** 산줄기 네모 [x0, y0, x1, y1] (그림 좌표) */
  readonly rough: readonly (readonly [number, number, number, number])[]
  /** 뭍 다각형들 (그림 좌표) — 없으면 온 판이 뭍 */
  readonly land: readonly (readonly Pt[])[] | null
  /** 바탕 윤곽에서 겹친 짝수 고리는 물로 남긴다. */
  readonly landParity?: true
  /** 바탕의 높이 격자에서 뽑은 능선 비용 (0~255). */
  readonly water?: WaterSurface
  readonly ridges?: RidgeGrid
  /** 두 끝 고을(seeds 번호)을 잇는 길 — 그려지는 곡선 위의 촘촘한 점들. 뱃길은 넣지 않는다 (바다는 땅이 아니다) */
  readonly roads?: ReadonlyArray<{ readonly a: number; readonly b: number; readonly pts: readonly Pt[] }>
}

export interface Territory {
  /** 고을마다 땅빛을 칠할 패스 ('' = 땅이 없다) */
  readonly fills: readonly string[]
  /** 금 — i 와 j 사이(j = -1 이면 바깥: 바다·빈 땅). i < j 만 한 번씩 */
  readonly edges: ReadonlyArray<{ readonly i: number; readonly j: number; readonly d: string }>
  /** 고을마다의 칸 수 — 시험용 */
  readonly cells: readonly number[]
}

/** 강을 건너는 값 · 산 속 걸음의 배수 — R(퍼지는 끝)에 대한 몫. 화면의 생김새라 params 가 아니라 여기 */
const RIVER_COST = 0.55
const ROUGH_MUL = 1.9
/** 뭍 경계 잔 굽이의 최대 폭은 격자 1/4칸 이내다. */
const BORDER_BEND_CELL = 0.25
/** 도곽 너머 — 바다·빈 땅(-1)과 갈라 둔다 */
const FRAME = -2
/** 도곽에 잘린 변을 그림 밖으로 미는 거리 — R 에 대한 몫 (가장 굵은 번짐보다 멀리) */
const FRAME_OUT = 0.25
/** 금을 지형에 앉힐 때 — 쪼개는 잔 칸의 크기(지도 좌표) · 금이 옮겨 갈 수 있는 폭(R 의 몫) · 능선 마루의 무게 · 평지 잔 기복의 무게 */
const FINE_CELL = 2.8
const FINE_BAND = 0.2
const RIDGE_WEIGHT = 9
const GRAIN_WEIGHT = 2.5
/** 반폭이 이 잔 칸 수를 넘고 도곽까지 이어진 물은 바다 */
const SHORE_HALF = 2.5
/** 이보다 길게 곧은 토막(R 의 몫)은 살짝 휜다 · 휘는 크기(토막 길이의 몫) */
const LONGEST_RULE = 0.3
const RULE_BOW = 0.13

export function territory(W: number, H: number, R: number, inp: TerritoryIn, cellDiv = 10): Territory {
  // 칸 크기 — 고을 땅 하나의 반지름이 cellDiv 칸 남짓 (판 크기가 아니라 고을 크기에 맞춘다 — 세로로 긴 판은 고을이 빽빽해 칸이 크면 계단이 진다)
  const cs = R / cellDiv
  const cols = Math.ceil(W / cs)
  const rows = Math.ceil(H / cs)
  const N = cols * rows
  const idx = (x: number, y: number): number => y * cols + x

  // 뭍 — 줄마다 다각형 변과의 교점으로 칸을 칠한다 (짝홀 · 조각마다 따로 · 합집합)
  const land = new Uint8Array(N)
  if (inp.water !== undefined || inp.land === null) land.fill(1)
  else {
    // 다각형마다 위아래 끝 — 그 줄에 안 걸치는 다각형은 건너뛴다 (섬이 수백 개다)
    const spans = inp.land.map((poly) => {
      let lo = Infinity
      let hi = -Infinity
      for (const q of poly) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]) }
      return [lo, hi] as const
    })
    for (let y = 0; y < rows; y++) {
      const py = (y + 0.5) * cs
      for (const [pi, poly] of inp.land.entries()) {
        if (py < spans[pi]![0] || py > spans[pi]![1]) continue
        const xs: number[] = []
        for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
          const [x1, y1] = poly[a]!
          const [x2, y2] = poly[b]!
          if (y1 > py !== y2 > py) xs.push(x1 + ((py - y1) * (x2 - x1)) / (y2 - y1))
        }
        xs.sort((p, q) => p - q)
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const x0 = Math.max(0, Math.ceil(xs[k]! / cs - 0.5))
          const x1 = Math.min(cols - 1, Math.floor(xs[k + 1]! / cs - 0.5))
          for (let x = x0; x <= x1; x++) {
            const cell = idx(x, y)
            land[cell] = inp.landParity ? 1 - land[cell]! : 1
          }
        }
      }
    }
  }
  // 강 — 꺾은선을 반 칸씩 밟아 칸과 그 이웃(대각으로 새지 않게)을 표시
  const river = new Uint8Array(N)
  if (inp.water) {
    const wet = wetCells(inp.water, W, H, cs, cols, rows)
    for (let c = 0; c < N; c++) { land[c] = wet.land[c]!; river[c] = wet.river[c]! }
  }
  for (const pl of inp.rivers) {
    for (let k = 1; k < pl.length; k++) {
      const [ax, ay] = pl[k - 1]!
      const [bx, by] = pl[k]!
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (cs * 0.5)))
      for (let s = 0; s <= n; s++) {
        const x = Math.floor((ax + ((bx - ax) * s) / n) / cs)
        const y = Math.floor((ay + ((by - ay) * s) / n) / cs)
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]] as const) {
          const xx = x + dx
          const yy = y + dy
          if (xx >= 0 && yy >= 0 && xx < cols && yy < rows) river[idx(xx, yy)] = 1
        }
      }
    }
  }
  // 산 — 네모 안 칸. 가장자리에서 안쪽으로 갈수록 무거워진다 (네모의 곧은 변이 그대로 경계가 되지 않게)
  const rough = new Float32Array(N)
  if (inp.ridges !== undefined) {
    const { w, h, base64 } = inp.ridges
    const grid = Buffer.from(base64, 'base64')
    if (grid.length !== w * h) throw new Error('Invalid terrain ridge grid')
    for (let y = 0; y < rows; y++) {
      const v = Math.min(h - 1, Math.floor((y + .5) * cs / H * h))
      for (let x = 0; x < cols; x++) {
        const u = Math.min(w - 1, Math.floor((x + .5) * cs / W * w))
        rough[idx(x, y)] = grid[v * w + u]! / 255
      }
    }
  }
  const ramp = R * 0.45
  for (const [x0, y0, x1, y1] of inp.rough) {
    for (let y = Math.max(0, Math.floor(y0 / cs)); y <= Math.min(rows - 1, Math.floor(y1 / cs)); y++) {
      for (let x = Math.max(0, Math.floor(x0 / cs)); x <= Math.min(cols - 1, Math.floor(x1 / cs)); x++) {
        const px = (x + 0.5) * cs
        const py = (y + 0.5) * cs
        const w = Math.min(1, Math.max(0, Math.min(px - x0, x1 - px, py - y0, y1 - py)) / ramp)
        const c = idx(x, y)
        rough[c] = Math.max(rough[c]!, w)
      }
    }
  }

  // 여럿에서 한꺼번에 퍼지는 가장 가까운 길 — 이진 더미
  const dist = new Float32Array(N).fill(Infinity)
  const owner = new Int16Array(N).fill(-1)
  const reach = inp.seeds.map((s) => R * (0.85 + 0.25 * s.size))
  const { heap, push, pop } = frontier(dist)
  inp.seeds.forEach((s, i) => {
    const x = Math.min(cols - 1, Math.max(0, Math.floor(s.x / cs)))
    const y = Math.min(rows - 1, Math.max(0, Math.floor(s.y / cs)))
    const c = idx(x, y)
    // 큰 고을이 조금 앞에서 출발한다 (거듭제곱 보로노이와 같은 뜻) — 겹치면 먼저 놓인 쪽
    const d0 = -R * 0.3 * (s.size - 1)
    if (d0 < dist[c]!) {
      dist[c] = d0
      owner[c] = i
      land[c] = 1 // 바닷가 고을이 칸 반올림으로 바다에 떨어져도 제 칸은 뭍
      push(c)
    }
  })
  // 길 둘레를 두 끝 고을 땅으로 묶는다 — 묶인 칸은 남이 못 가져간다
  const locked = new Uint8Array(N)
  const peer = new Int16Array(N).fill(-1) // 묶인 칸을 지나는 길의 건너편 고을
  if (inp.roads !== undefined && inp.roads.length > 0) {
    const rad = cs * TUNE.realm.roadCorridor
    const ri = Math.ceil(rad / cs)
    // 남의 고을 자리 둘레는 묶지 않는다 — 길이 남의 고을 곁을 스쳐도 그 고을 땅은 제 자리에서 난다
    const near = new Int16Array(N).fill(-1)
    const nearD = new Float32Array(N).fill(Infinity)
    const keep = rad * 1.5
    const ki = Math.ceil(keep / cs)
    inp.seeds.forEach((s, i) => {
      const sx = Math.floor(s.x / cs)
      const sy = Math.floor(s.y / cs)
      for (let y = Math.max(0, sy - ki); y <= Math.min(rows - 1, sy + ki); y++) {
        for (let x = Math.max(0, sx - ki); x <= Math.min(cols - 1, sx + ki); x++) {
          const d = Math.hypot((x + 0.5) * cs - s.x, (y + 0.5) * cs - s.y)
          const c = idx(x, y)
          if (d <= keep && d < nearD[c]!) { nearD[c] = d; near[c] = i }
        }
      }
    })
    const lockD = new Float32Array(N).fill(Infinity)
    const lockO = new Int16Array(N).fill(-1)
    const lockS = new Float32Array(N)
    const lockP = new Int16Array(N)
    const cellOf = (q: Pt): number => idx(Math.min(cols - 1, Math.max(0, Math.floor(q[0] / cs))), Math.min(rows - 1, Math.max(0, Math.floor(q[1] / cs))))
    for (const rd of inp.roads) {
      // 반 칸씩 다시 찍고, 걸음 값(산 속은 무겁고 강을 건너면 더한다)을 쌓는다
      const q: Pt[] = [rd.pts[0]!]
      for (let k = 1; k < rd.pts.length; k++) {
        const [ax, ay] = rd.pts[k - 1]!
        const [bx, by] = rd.pts[k]!
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (cs * 0.5)))
        for (let s = 1; s <= n; s++) q.push([ax + ((bx - ax) * s) / n, ay + ((by - ay) * s) / n])
      }
      const cum: number[] = [0]
      for (let k = 1; k < q.length; k++) {
        const c = cellOf(q[k]!)
        let step = Math.hypot(q[k]![0] - q[k - 1]![0], q[k]![1] - q[k - 1]![1]) * (1 + (ROUGH_MUL - 1) * rough[c]!)
        if (river[c] === 1 && river[cellOf(q[k - 1]!)] === 0) step += R * RIVER_COST
        cum.push(cum[k - 1]! + step)
      }
      const total = cum[cum.length - 1]!
      const offA = -R * 0.3 * (inp.seeds[rd.a]!.size - 1)
      const offB = -R * 0.3 * (inp.seeds[rd.b]!.size - 1)
      // 두 끝에서 같은 걸음이 되는 자리 — 너무 한쪽으로 쏠리지 않게
      const split = Math.min(total * 0.8, Math.max(total * 0.2, (total + offB - offA) / 2))
      for (let k = 0; k < q.length; k++) {
        const [px, py] = q[k]!
        const toA = cum[k]! <= split
        const o = toA ? rd.a : rd.b
        const s0 = toA ? offA + cum[k]! : offB + total - cum[k]!
        const cx = Math.floor(px / cs)
        const cy = Math.floor(py / cs)
        for (let y = Math.max(0, cy - ri); y <= Math.min(rows - 1, cy + ri); y++) {
          for (let x = Math.max(0, cx - ri); x <= Math.min(cols - 1, cx + ri); x++) {
            const c = idx(x, y)
            if (land[c] === 0) continue
            if (near[c]! >= 0 && near[c] !== rd.a && near[c] !== rd.b) continue
            const d = Math.hypot((x + 0.5) * cs - px, (y + 0.5) * cs - py)
            if (d > rad || d >= lockD[c]!) continue
            lockD[c] = d
            lockO[c] = o
            lockP[c] = toA ? rd.b : rd.a
            // 먼 길은 퍼지는 끝에 걸려 가는 띠만 남지 않게, 묶인 칸의 걸음을 끝의 몫까지만 센다
            lockS[c] = Math.min(s0, reach[o]! * TUNE.realm.roadCorridorReach)
          }
        }
      }
    }
    const seedCell = new Set(inp.seeds.map((s) => cellOf([s.x, s.y])))
    for (let c = 0; c < N; c++) {
      const o = lockO[c]!
      if (o < 0 || seedCell.has(c)) continue // 고을 자리 칸은 그 고을 것
      locked[c] = 1
      peer[c] = lockP[c]!
      dist[c] = lockS[c]!
      owner[c] = o
      push(c)
    }
  }
  // 열여섯 방향 — 여덟 방향만 쓰면 거리가 팔각형이 되어 두 고을의 경계가 가로·세로·대각 곧은 금으로 나온다
  const S5 = Math.sqrt(5)
  const D8: ReadonlyArray<readonly [number, number, number]> = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
    [2, 1, S5], [2, -1, S5], [-2, 1, S5], [-2, -1, S5], [1, 2, S5], [1, -2, S5], [-1, 2, S5], [-1, -2, S5],
  ]
  /** 더미에 든 칸에서 퍼진다 — open 이 아닌 칸과 fixed(이미 임자가 굳은 칸)에는 못 들어간다 */
  const spread = (open: Uint8Array, fixed: Uint8Array, limited: boolean): void => {
    const done = new Uint8Array(N)
    while (heap.length > 0) {
      const c = pop()
      if (done[c] === 1) continue
      done[c] = 1
      const o = owner[c]!
      const cx = c % cols
      const cy = (c - cx) / cols
      for (const [dx, dy, len] of D8) {
        const x = cx + dx
        const y = cy + dy
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue
        const n = idx(x, y)
        if (done[n] === 1 || open[n] === 0 || fixed[n] === 1) continue
        // 말 뜀(2칸)은 건너뛰는 칸도 본다 — 강·바다를 뛰어넘지 않게
        const mid = len > 2 ? idx(cx + Math.trunc(dx / 2), cy + Math.trunc(dy / 2)) : n
        if (open[mid] === 0) continue
        let step = len * cs * (1 + (ROUGH_MUL - 1) * rough[n]!)
        if ((river[n] === 1 || river[mid] === 1) && river[c] === 0) step += R * RIVER_COST
        const nd = dist[c]! + step
        if ((limited && nd > reach[o]!) || nd >= dist[n]!) continue
        dist[n] = nd
        owner[n] = o
        push(n)
      }
    }
  }
  spread(land, locked, true)

  // 틈 메우기 — 퍼지는 끝이 모자라 남은 쐐기와 물 칸(호수·강)이 두 땅 사이에 끼면 국경이 두 줄로 갈라지고 물마다 작은 고리가 떴다
  // (형 12-14 「이거 국경들 제대로 그려진거 맞아?」). 먼저 난 땅은 그대로 두고, 남은 칸만 같은 걸음 값으로 이어 나눈다
  const grid = { cols, rows }
  const unowned = (c: number): boolean => owner[c]! < 0
  const sea = openWater(grid, (c) => land[c] === 0, TUNE.realm.borderRiverCells)
  const gap = closeGap(grid, (c) => !unowned(c), TUNE.realm.borderGap * R / cs)
  const fill = new Uint8Array(N)
  for (let c = 0; c < N; c++) if (unowned(c) && gap[c] === 1 && sea[c] === 0) fill[c] = 1
  // 도곽에 닿지 않고 땅에 둘러싸인 빈 자리는 크기와 상관없이 메운다 (땅 속의 호수·빈 구멍)
  for (const { cells, rim } of patches(grid, (c) => (unowned(c) && fill[c] === 0 ? 1 : 0))) if (!rim) for (const c of cells) fill[c] = 1
  const keep = new Uint8Array(N)
  for (let c = 0; c < N; c++) if (!unowned(c)) { keep[c] = 1; fill[c] = 1; push(c) }
  spread(fill, keep, false)
  // 손가락 — 길 둘레만 따라 이웃 땅 속으로 좁게 뻗은 조각은 둘러싼 쪽에 돌려준다. 길이 지나면 그 길의 건너편 고을에게만 (길이 남의 땅을 안 지나게)
  const home = new Set(inp.seeds.map((s) => idx(Math.min(cols - 1, Math.max(0, Math.floor(s.x / cs))), Math.min(rows - 1, Math.max(0, Math.floor(s.y / cs))))))
  const thin = TUNE.realm.borderFinger
  const side = (c: number): number[] => {
    const x = c % cols
    const y = (c - x) / cols
    return [x + 1 < cols ? c + 1 : -1, x > 0 ? c - 1 : -1, y + 1 < rows ? c + cols : -1, y > 0 ? c - cols : -1].filter((n) => n >= 0)
  }
  const rimD = farFrom(grid, (c) => side(c).some((n) => owner[n] !== owner[c]))
  const coreD = farFrom(grid, (c) => rimD[c]! > (thin - 1) ** 2)
  const finger = [...patches(grid, (c) => (owner[c]! >= 0 && coreD[c]! > (thin + .4) ** 2 ? owner[c]! + 1 : 0))]
  const before = owner.slice()
  for (const { cells } of finger) {
    if (cells.length < thin * thin && cells.every((c) => locked[c] === 0)) continue // 세 땅이 만나는 모서리의 잔 칸은 그대로
    if (cells.some((c) => home.has(c))) continue // 본디 작은 고을 땅은 손가락이 아니다
    const o = before[cells[0]!]!
    const touch = new Map<number, number>()
    for (const c of cells) for (const n of side(c)) if (before[n] !== o) touch.set(before[n]!, (touch.get(before[n]!) ?? 0) + 1)
    let to = -1
    let best = touch.get(-1) ?? 0 // 바깥(빈 땅·바다)에 더 닿은 곶은 그대로 둔다
    for (const [k, n] of [...touch].sort((a, b) => a[0] - b[0])) if (k >= 0 && n > best) { best = n; to = k }
    if (to >= 0 && cells.every((c) => peer[c] === -1 || peer[c] === to)) for (const c of cells) owner[c] = to
  }
  // 부스러기 — 고을 자리와 떨어진 조각은 둘러싼 이웃에 붙인다. 바다에 뜬 섬은 몇 칸짜리만 비운다 (작은 섬마다 고리가 떴다)
  sweepCrumbs(grid, owner, home, TUNE.realm.borderCrumb * (R / cs) ** 2)
  const k = Math.round(cs / FINE_CELL)
  const board = inp.water === undefined || k < 2 ? { ...grid, cs, owner, div: 1 } : refine(W, H, R, inp, inp.water, { ...grid, cs, owner, land }, k)
  isleWaters(board, inp.seeds, R)
  return contour(inp.seeds.length, board, inp.water === undefined ? 0 : R)
}

/** 다 나뉜 칸판 — div: 고을 칸 하나의 한 변을 몇으로 쪼갰는가 */
interface Board extends Grid { readonly cs: number; readonly owner: Int16Array; readonly div: number }

/**
 * 금을 지형에 앉힌다 — 굵은 칸으로 나눈 땅은 칸이 큰 판(변한)에서 자로 그은 사다리꼴이 되고 바닷가와 어긋났다
 * (형 12-14). 금 둘레의 띠만 비우고 칸을 k 로 쪼개, 양쪽에서 다시 번져 능선과 강에서 만나게 한다. 바닷가는 잔 칸의 수면을 따른다.
 * 누가 어디를 갖는지는 굵은 칸이 정한 그대로다.
 */
function refine(W: number, H: number, R: number, inp: TerritoryIn, water: WaterSurface, big: Grid & { cs: number; owner: Int16Array; land: Uint8Array }, k: number): Board {
  const T = TUNE.realm
  const cs = big.cs / k
  const cols = big.cols * k
  const rows = big.rows * k
  const g = { cols, rows }
  const N = cols * rows
  const WILD = inp.seeds.length // 임자 없는 뭍도 한 편으로 친다 — 바깥 금도 지형을 따르게
  const up = (c: number): number => { const x = c % cols; return Math.floor((c - x) / cols / k) * big.cols + Math.floor(x / k) }
  const cellAt = (x: number, y: number): number => Math.min(rows - 1, Math.max(0, Math.floor(y / cs))) * cols + Math.min(cols - 1, Math.max(0, Math.floor(x / cs)))
  const near = (x: number, y: number, r: number, f: (c: number) => void): void => {
    for (let v = Math.floor((y - r) / cs); v <= (y + r) / cs; v++) for (let u = Math.floor((x - r) / cs); u <= (x + r) / cs; u++) {
      if (u >= 0 && v >= 0 && u < cols && v < rows && Math.hypot((u + .5) * cs - x, (v + .5) * cs - y) <= r) f(v * cols + u)
    }
  }
  const want = Int16Array.from({ length: N }, (_, c) => { const b = up(c); const o = big.owner[b]!; return o >= 0 ? o : big.land[b] === 1 ? WILD : -1 })
  const { land, river } = wetCells(water, W, H, cs, cols, rows)
  for (const s of inp.seeds) near(s.x, s.y, big.cs * .6, (c) => { land[c] = 1 })
  // 바다 — 도곽까지 이어진 넓은 물만. 땅 속 호수와 막힌 만, 강은 땅 사이에서 나눠 갖는다
  const wide = openWater(g, (c) => land[c] === 0, SHORE_HALF)
  const sea = new Uint8Array(N)
  for (const { cells, rim } of patches(g, (c) => wide[c]!)) if (rim) for (const c of cells) sea[c] = 1

  const owner = new Int16Array(N).fill(-1)
  const dist = new Float32Array(N).fill(Infinity)
  const { heap, push, pop } = frontier(dist)
  const take = (c: number, o: number): void => { if (sea[c] === 0 && dist[c] !== 0) { owner[c] = o; dist[c] = 0; push(c) } }
  for (const [i, s] of inp.seeds.entries()) near(s.x, s.y, cs, (c) => take(c, i))
  for (const rd of inp.roads ?? []) for (const q of rd.pts) near(q[0], q[1], cs, (c) => { const o = want[cellAt(q[0], q[1])]!; if (o >= 0) take(c, o) })
  const band = (FINE_BAND * R / cs) ** 2
  const rimD = farFrom(g, (c) => {
    const x = c % cols
    return (x + 1 < cols && want[c + 1] !== want[c]) || (x > 0 && want[c - 1] !== want[c]) || (c + cols < N && want[c + cols] !== want[c]) || (c >= cols && want[c - cols] !== want[c])
  })
  for (let c = 0; c < N; c++) if (want[c]! >= 0 && rimD[c]! > band) take(c, want[c]!)

  const crest = crests(inp.ridges, W, H)
  const toll = Float32Array.from({ length: N }, (_, c) => {
    const x = c % cols
    const px = (x + .5) * cs
    const py = ((c - x) / cols + .5) * cs
    return cs * (1 + RIDGE_WEIGHT * crest(px, py) + GRAIN_WEIGHT * grain(px / (R * .16), py / (R * .16)))
  })
  while (heap.length > 0) {
    const c = pop()
    const x = c % cols
    for (const [n, len] of [[x + 1 < cols ? c + 1 : -1, 1], [x > 0 ? c - 1 : -1, 1], [c + cols < N ? c + cols : -1, 1], [c - cols, 1],
      [x + 1 < cols && c + cols < N ? c + cols + 1 : -1, Math.SQRT2], [x > 0 && c + cols < N ? c + cols - 1 : -1, Math.SQRT2],
      [x + 1 < cols ? c - cols + 1 : -1, Math.SQRT2], [x > 0 ? c - cols - 1 : -1, Math.SQRT2]] as const) {
      if (n < 0 || sea[n] === 1) continue
      const nd = dist[c]! + len * toll[n]! + (river[n] === 1 && river[c] === 0 ? R * RIVER_COST : 0)
      if (nd >= dist[n]!) continue
      dist[n] = nd
      owner[n] = owner[c]!
      push(n)
    }
  }
  for (let c = 0; c < N; c++) if (owner[c] === WILD) owner[c] = -1
  sweepCrumbs(g, owner, new Set(inp.seeds.map((s) => cellAt(s.x, s.y))), T.borderCrumb * (R / cs) ** 2)
  return { ...g, cs, owner, div: k }
}

/** 능선 — 둘레보다 높이 솟은 만큼 (0~1). 온통 높은 산지에서도 마루와 골이 갈린다 */
function crests(grid: RidgeGrid | undefined, W: number, H: number): (x: number, y: number) => number {
  if (grid === undefined) return () => 0
  const { w, h } = grid
  const raw = Buffer.from(grid.base64, 'base64')
  const at = (x: number, y: number): number => raw[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!
  const up = Float32Array.from({ length: w * h }, (_, c) => {
    const x = c % w
    const y = (c - x) / w
    let sum = 0
    for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) sum += at(x + u, y + v)
    return Math.max(0, at(x, y) - sum / 81)
  })
  const top = up.filter((v) => v > 0).sort()
  const full = Math.max(1, top[Math.floor(top.length * .8)] ?? 1)
  const val = (x: number, y: number): number => Math.min(1, up[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]! / full)
  return (px, py) => lerp2(val, px / W * w - .5, py / H * h - .5)
}

/** 네 칸 사이를 매끈하게 */
function lerp2(val: (x: number, y: number) => number, x: number, y: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const ease = (t: number): number => t * t * (3 - 2 * t)
  const u = ease(x - x0)
  const v = ease(y - y0)
  return (val(x0, y0) * (1 - u) + val(x0 + 1, y0) * u) * (1 - v) + (val(x0, y0 + 1) * (1 - u) + val(x0 + 1, y0 + 1) * u) * v
}

/** 평지의 잔 기복 (0~1) — 능선도 강도 없는 들에서 금이 자로 그은 듯하지 않게. 자리만으로 정해져 늘 같다 */
function grain(x: number, y: number): number {
  const at = (a: number, b: number): number => {
    let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  return (lerp2(at, x, y) * 2 + lerp2(at, x * 2.1 + 17, y * 2.1 + 31)) / 3
}

/** 칸마다 뭍인가 · 물길이 지나는가 — 바탕 그림과 함께 구운 수면에서 */
function wetCells(surface: WaterSurface, W: number, H: number, cs: number, cols: number, rows: number): { land: Uint8Array; river: Uint8Array } {
  const land = new Uint8Array(cols * rows)
  const river = new Uint8Array(cols * rows)
  // Assign each source pixel to its owning territory cell by its pixel centre.
  const bound = (index: number, extent: number, pixels: number) =>
    Math.max(0, Math.min(pixels, Math.ceil(index * cs / extent * pixels - .5)))
  const xs = Array.from({length: cols + 1}, (_, x) => bound(x, W, surface.w))
  const ys = Array.from({length: rows + 1}, (_, y) => bound(y, H, surface.h))
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const x0 = xs[x]!, x1 = xs[x+1]!, y0 = ys[y]!, y1 = ys[y+1]!
    const c = y * cols + x, area = (x1-x0)*(y1-y0)
    if (area === 0) continue
    let wet = 0
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) wet += wetPixel(surface, u, v)
    land[c] = 2*wet < area ? 1 : 0
    // Even a one-source-pixel channel spanning a cell incurs a crossing cost.
    river[c] = wet >= Math.min(x1-x0, y1-y0) ? 1 : 0
  }
  return { land, river }
}

/** 가장 가까운 칸부터 꺼내는 이진 더미 — 값은 dist */
function frontier(dist: Float32Array): { heap: number[]; push: (c: number) => void; pop: () => number } {
  const heap: number[] = []
  const push = (c: number): void => {
    heap.push(c)
    let i = heap.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (dist[heap[p]!]! <= dist[c]!) break
      heap[i] = heap[p]!
      i = p
    }
    heap[i] = c
  }
  const pop = (): number => {
    const top = heap[0]!
    const last = heap.pop()!
    if (heap.length > 0) {
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        if (l >= heap.length) break
        const rr = l + 1
        const m = rr < heap.length && dist[heap[rr]!]! < dist[heap[l]!]! ? rr : l
        if (dist[heap[m]!]! >= dist[last]!) break
        heap[i] = heap[m]!
        i = m
      }
      heap[i] = last
    }
    return top
  }
  return { heap, push, pop }
}

/** 고을 자리와 떨어진 조각은 둘러싼 이웃에 붙인다. 바다에 뜬 섬은 crumb 칸보다 작을 때만 비운다 */
function sweepCrumbs(g: Grid, owner: Int16Array, home: ReadonlySet<number>, crumb: number): void {
  for (let round = 0; round < 2; round++) for (const { cells, around } of [...patches(g, (c) => owner[c]! + 1)]) {
    if (cells.some((c) => home.has(c))) continue
    let to = -1
    let best = 0
    for (const [o, n] of [...around].sort((a, b) => a[0] - b[0])) if (o > 0 && n > best) { best = n; to = o - 1 }
    if (to >= 0 || cells.length < crumb) for (const c of cells) owner[c] = to
  }
}

/**
 * 작은 섬의 바다 — 뭍이 몇 칸뿐인 섬 고을은 둘레 바다(와 임자 없는 칸)를 제 땅으로 갖는다. 고을 자리에서 번져 반지름 안만,
 * 남의 땅은 건너지 않는다 (형 12-16 「가덕도는 내가 개척했는데 왜 영토가 안그러지는지?」 — 가덕도 구역이 21×18 화소라 섬 위 점으로만 보였다).
 * 다른 고을의 땅은 그대로다 — 섬이 작은 고을만 바뀐다.
 */
function isleWaters(b: Board, seeds: TerritoryIn['seeds'], R: number): void {
  const { cols, rows, cs, owner } = b
  const N = cols * rows
  const count = new Int32Array(seeds.length)
  for (let c = 0; c < N; c++) if (owner[c]! >= 0 && owner[c]! < seeds.length) count[owner[c]!]!++
  const min = TUNE.realm.borderIsleMin * (R / cs) ** 2
  const rad = TUNE.realm.borderIsleSea * R
  const side = (c: number): number[] => { const x = c % cols; return [x + 1 < cols ? c + 1 : -1, x > 0 ? c - 1 : -1, c + cols < N ? c + cols : -1, c - cols].filter((n) => n >= 0) }
  // 남의 땅과 맞닿은 칸 — 섬 바다는 여기까지 오지 않는다 (해협 건너 두 섬의 바다가 붙어 금이 생기지 않게)
  const nearOther = (c: number, i: number): boolean => side(c).some((n) => owner[n]! >= 0 && owner[n] !== i)
  // 진짜 섬만 — 다른 고을과 한 변도 맞닿지 않은 고을 (바닷가 고을의 땅이 작은 것은 그대로)
  const touches = new Uint8Array(seeds.length)
  for (let c = 0; c < N; c++) { const o = owner[c]!; if (o >= 0 && o < seeds.length && nearOther(c, o)) touches[o] = 1 }
  for (const [i, s] of seeds.entries()) {
    if (count[i]! >= min || touches[i] === 1) continue
    const sx = Math.min(cols - 1, Math.max(0, Math.floor(s.x / cs)))
    const sy = Math.min(rows - 1, Math.max(0, Math.floor(s.y / cs)))
    const seen = new Uint8Array(N)
    const q = [sy * cols + sx]
    seen[q[0]!] = 1
    while (q.length > 0) {
      const c = q.pop()!
      if (owner[c]! < 0) owner[c] = i
      for (const n of side(c)) {
        if (seen[n] === 1) continue
        seen[n] = 1
        const nx = n % cols
        if (Math.hypot((nx + 0.5) * cs - s.x, ((n - nx) / cols + 0.5) * cs - s.y) > rad) continue
        if ((owner[n]! >= 0 && owner[n] !== i) || nearOther(n, i)) continue
        q.push(n)
      }
    }
  }
}

/** 나뉜 칸판에서 고을마다의 고리와 금을 뜬다 */
function contour(towns: number, { cols, rows, cs, owner, div }: Board, reach: number): Territory {
  // 바탕 지형이 있는 판만 0 보다 크다 — 도곽 밖으로 미는 거리 · 곧은 토막을 휘는 문턱
  const frameOut = reach * FRAME_OUT
  const idx = (x: number, y: number): number => y * cols + x
  const seeds = Array.from({ length: towns })
  // 칸 테두리 → 고을마다 시계 방향 고리. 변마다 건너편 주인(없으면 -1)
  const V = cols + 1
  const vid = (x: number, y: number): number => y * V + x
  const own = (x: number, y: number): number => (x < 0 || y < 0 || x >= cols || y >= rows ? FRAME : owner[idx(x, y)]!)
  type E = { from: number; to: number; tag: number; used: boolean }
  const byNode: Array<Map<number, E[]>> = seeds.map(() => new Map())
  const cellCount = seeds.map(() => 0)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const o = owner[idx(x, y)]!
      if (o < 0) continue
      cellCount[o]!++
      const add = (from: number, to: number, tag: number): void => {
        const m = byNode[o]!
        const e: E = { from, to, tag, used: false }
        const list = m.get(from)
        if (list === undefined) m.set(from, [e])
        else list.push(e)
      }
      const t = own(x, y - 1)
      if (t !== o) add(vid(x, y), vid(x + 1, y), t)
      const rgt = own(x + 1, y)
      if (rgt !== o) add(vid(x + 1, y), vid(x + 1, y + 1), rgt)
      const b = own(x, y + 1)
      if (b !== o) add(vid(x + 1, y + 1), vid(x, y + 1), b)
      const l = own(x - 1, y)
      if (l !== o) add(vid(x, y + 1), vid(x, y), l)
    }
  }
  const P = (v: number): [number, number] => [(v % V) * cs, Math.floor(v / V) * cs]

  // 이웃이 같은 구간 하나를 다듬는다 — 두 고을이 같은 구간을 같게 쓰도록 바른 방향(작은 꼭짓점 번호에서)으로 셈해 둔다
  type Run = { canon: Pt[]; closed: boolean; sharedLand: boolean; frame: boolean; tol: number; pts: Pt[] }
  const runs = new Map<string, Run>()
  const smooth = (r: Run): Pt[] => {
    if (r.frame && frameOut > 0) {
      // 도곽에 잘린 변은 그림 밖으로 밀어 둔다 — 판이 끝나는 자리는 국경이 아닌데 자로 그은 금이 그어졌다. 두 끝은 이웃 금과 만나는 자리라 그대로
      const out = simplify(r.canon, cs * 1e-3, r.closed).map(([x, y]): Pt => [x <= 0 ? -frameOut : x >= cols * cs ? x + frameOut : x, y <= 0 ? -frameOut : y >= rows * cs ? y + frameOut : y])
      return r.closed ? out : [r.canon[0]!, ...out, r.canon.at(-1)!]
    }
    const thinned = r.tol > 0 ? simplify(r.canon, r.tol, r.closed) : r.canon
    const simplified = r.closed && thinned.length < 4 ? r.canon : thinned // 한두 칸 섬이 줄이다가 막대 하나로 납작해지지 않게
    if (reach > 0) return chaikin(r.tol > 0 && !r.closed ? unrule(simplified, reach * LONGEST_RULE) : simplified, TUNE.realm.borderSmooth, r.closed)
    if (!r.sharedLand || r.closed || r.tol === 0) return chaikin(simplified, TUNE.realm.borderSmooth, r.closed)
    // 양쪽 고을이 읽는 점열 하나에 굽이를 굽는다. 해안·미개척지 바깥선과 접점은 고정한다.
    const maxBend = Math.min(TUNE.realmMap.borderWobbleAmp, cs * BORDER_BEND_CELL) / 1.35
    const run = { pts: simplified, lab: new Array<number>(simplified.length - 1).fill(0), closed: false }
    const bent = wobble(run, TUNE.realmMap.borderWobbleSeg, maxBend)
    return chaikin(bent.pts, TUNE.realm.borderSmooth, false)
  }
  /** 구간을 적어 두고 그 열쇠와 이 고을이 그은 쪽(뒤집혔나)을 돌려준다 */
  const runOf = (vs: number[], a: number, b: number, closed: boolean): { key: string; rev: boolean } => {
    let key: string
    let rev: boolean
    let canon: number[]
    if (closed) {
      // 고리 — 가장 작은 꼭짓점에서 시작해 정한 쪽으로
      let mi = 0
      for (let k = 1; k < vs.length; k++) if (vs[k]! < vs[mi]!) mi = k
      const rot = [...vs.slice(mi), ...vs.slice(0, mi)]
      rev = rot.length > 2 && rot[1]! > rot[rot.length - 1]!
      canon = rev ? [rot[0]!, ...rot.slice(1).reverse()] : rot
      key = `c:${Math.min(a, b)}:${Math.max(a, b)}:${canon[0]}:${canon[1]}`
    } else {
      rev = vs[0]! > vs[vs.length - 1]!
      canon = rev ? vs.slice().reverse() : vs
      key = `o:${Math.min(a, b)}:${Math.max(a, b)}:${canon[0]}:${canon[canon.length - 1]}:${canon.length}`
    }
    if (!runs.has(key)) runs.set(key, { canon: canon.map(P), closed, sharedLand: b >= 0, frame: b === FRAME, tol: cs * TUNE.realm.borderSimplify, pts: [] })
    return { key, rev }
  }
  /** 이 고을이 그은 쪽으로 돌려 놓은 다듬은 구간 */
  const ptsOf = (key: string, rev: boolean): Pt[] => {
    const r = runs.get(key)!
    if (!rev) return r.pts
    return r.closed ? [r.pts[0]!, ...r.pts.slice(1).reverse()] : r.pts.slice().reverse()
  }

  // 1) 고을마다 고리를 잇고 이웃이 바뀌는 자리에서 구간으로 자른다
  type Ring = Array<{ tag: number; key: string; rev: boolean; one: boolean }>
  const rings: Ring[][] = seeds.map(() => [])
  for (let i = 0; i < seeds.length; i++) {
    for (const [, list] of byNode[i]!) {
      for (const start of list) {
        if (start.used) continue
        // 고리 하나를 잇는다
        const loop: E[] = []
        let e: E | undefined = start
        while (e !== undefined && !e.used) {
          e.used = true
          loop.push(e)
          const next: E[] | undefined = byNode[i]!.get(e.to)
          e = next?.find((x) => !x.used)
        }
        if (loop.length < 3) continue
        // 이웃이 바뀌는 자리에서 자른다
        let s0 = loop.findIndex((x, k) => x.tag !== loop[(k + loop.length - 1) % loop.length]!.tag)
        const one = s0 === -1
        if (one) s0 = 0
        const rot = [...loop.slice(s0), ...loop.slice(0, s0)]
        const segs: Array<{ tag: number; vs: number[] }> = []
        for (const x of rot) {
          const last = segs[segs.length - 1]
          if (last !== undefined && last.tag === x.tag) last.vs.push(x.to)
          else segs.push({ tag: x.tag, vs: [x.from, x.to] })
        }
        rings[i]!.push(segs.map((s) => ({ tag: s.tag, one, ...runOf(one ? s.vs.slice(0, -1) : s.vs, i, s.tag, one) })))
      }
    }
  }
  // 2) 구간마다 줄이고 깎는다
  for (const r of runs.values()) r.pts = smooth(r)
  // 3) 줄이다가 금끼리 엇갈리게 된 구간은 덜 줄인다 (좁은 땅에서 이웃 금을 가로질러 버린다) — 칸 금 그대로면 안 엇갈린다
  const closedPts = (r: Run): Pt[] => (r.closed && r.pts.length > 0 ? [...r.pts, r.pts[0]!] : r.pts)
  for (let round = 0; round < 4; round++) {
    const list = [...runs.values()].filter((r) => r.tol > 0)
    if (list.length === 0) break
    const all = [...runs.values()]
    const box = all.map((r) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (const [x, y] of r.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
      return [x0, y0, x1, y1] as const
    })
    const bad = new Set<Run>()
    for (let a = 0; a < all.length; a++) {
      const pa = closedPts(all[a]!)
      // 한 구간 안에서 — 이웃하지 않은 마디끼리
      for (let s = 1; s < pa.length && !bad.has(all[a]!); s++) {
        for (let t = s + 2; t < pa.length; t++) {
          if (s === 1 && t === pa.length - 1 && all[a]!.closed) continue
          if (segCross(pa[s - 1]!, pa[s]!, pa[t - 1]!, pa[t]!) !== null) { bad.add(all[a]!); break }
        }
      }
      for (let b = a + 1; b < all.length; b++) {
        const A = box[a]!
        const B = box[b]!
        if (A[0] > B[2] || B[0] > A[2] || A[1] > B[3] || B[1] > A[3]) continue
        const pb = closedPts(all[b]!)
        let hit = false
        for (let s = 1; s < pa.length && !hit; s++) for (let t = 1; t < pb.length; t++) {
          if (segCross(pa[s - 1]!, pa[s]!, pb[t - 1]!, pb[t]!) !== null) { hit = true; break }
        }
        if (hit) { bad.add(all[a]!); bad.add(all[b]!) }
      }
    }
    if (bad.size === 0) break
    for (const r of bad) {
      r.tol = r.tol > cs * 0.3 ? r.tol * 0.5 : 0
      r.pts = smooth(r)
    }
  }

  // 4) 땅빛과 금
  const fills: string[] = []
  const edges: Array<{ i: number; j: number; d: string }> = []
  for (let i = 0; i < seeds.length; i++) {
    let fill = ''
    for (const ring of rings[i]!) {
      let d = ''
      for (const run of ring) {
        const pts = ptsOf(run.key, run.rev)
        if (run.tag < 0 || i < run.tag) edges.push({ i, j: Math.max(-1, run.tag), d: path(pts, run.one) })
        d += d === '' ? `M${f1(pts[0]![0])} ${f1(pts[0]![1])}` : ''
        for (let k = 1; k < pts.length; k++) d += `L${f1(pts[k]![0])} ${f1(pts[k]![1])}`
      }
      fill += `${d}Z`
    }
    fills.push(fill)
  }
  return { fills, edges, cells: cellCount.map((n) => Math.ceil(n / div ** 2)) }
}

interface Grid { readonly cols: number; readonly rows: number }

/** 칸마다 at 이 참인 가장 가까운 칸까지의 거리 제곱(칸) — 줄·기둥 따로 (Felzenszwalb) */
function farFrom({ cols, rows }: Grid, at: (c: number) => boolean): Float64Array {
  const big = (cols + rows) ** 2
  const out = new Float64Array(cols * rows)
  for (let c = 0; c < out.length; c++) out[c] = at(c) ? 0 : big
  const line = (n: number, from: number, step: number): void => {
    const src = Float64Array.from({ length: n }, (_, k) => out[from + k * step]!)
    const v = new Int32Array(n)
    const z = new Float64Array(n + 1)
    let k = 0
    z[0] = -Infinity
    z[1] = Infinity
    for (let q = 1; q < n; q++) {
      let s: number
      do {
        const p = v[k]!
        s = (src[q]! + q * q - src[p]! - p * p) / (2 * (q - p))
      } while (s <= z[k]! && --k >= 0)
      k++
      v[k] = q
      z[k] = s
      z[k + 1] = Infinity
    }
    k = 0
    for (let q = 0; q < n; q++) {
      while (z[k + 1]! < q) k++
      out[from + q * step] = (q - v[k]!) ** 2 + src[v[k]!]!
    }
  }
  for (let x = 0; x < cols; x++) line(rows, x, cols)
  for (let y = 0; y < rows; y++) line(cols, y * cols, 1)
  return out
}

/** 넓은 물(바다·큰 만) — 반폭이 half 칸을 넘는 물과 그 가장자리. 나머지 물(강·좁은 내·호수)은 땅 사이에서 나눠 갖는다 */
function openWater(g: Grid, wet: (c: number) => boolean, half: number): Uint8Array {
  const shore = farFrom(g, (c) => !wet(c))
  const core = farFrom(g, (c) => shore[c]! > half * half)
  return Uint8Array.from(core, (d, c) => (wet(c) && d <= (half + 1) ** 2 ? 1 : 0))
}

/** 임자 있는 땅을 r 칸 부풀렸다 도로 줄인다 — 사이에 낀 틈만 남고 바깥 둘레는 안 부푼다 */
function closeGap(g: Grid, owned: (c: number) => boolean, r: number): Uint8Array {
  const grown = farFrom(g, owned)
  const left = farFrom(g, (c) => grown[c]! > r * r)
  return Uint8Array.from(left, (d) => (d > r * r ? 1 : 0))
}

/** 같은 값끼리 이어진(네 방향) 조각 — 값이 0 인 칸은 건너뛴다. rim: 도곽에 닿는가 · around: 맞닿은 값마다 변의 수 */
function* patches({ cols, rows }: Grid, val: (c: number) => number): Generator<{ cells: number[]; rim: boolean; around: Map<number, number> }> {
  const v = Int32Array.from({ length: cols * rows }, (_, c) => val(c))
  const seen = new Uint8Array(v.length)
  for (let s = 0; s < v.length; s++) {
    if (v[s] === 0 || seen[s] === 1) continue
    seen[s] = 1
    const cells = [s]
    const around = new Map<number, number>()
    let rim = false
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]!
      const x = c % cols
      const y = (c - x) / cols
      for (const [xx, yy] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) { rim = true; continue }
        const n = yy * cols + xx
        if (v[n] !== v[s]) around.set(v[n]!, (around.get(v[n]!) ?? 0) + 1)
        else if (seen[n] === 0) { seen[n] = 1; cells.push(n) }
      }
    }
    yield { cells, rim, around }
  }
}

const f1 = (v: number): string => v.toFixed(1)
const path = (p: readonly Pt[], closed: boolean): string =>
  p.length === 0 ? '' : `M${p.map((q) => `${f1(q[0])} ${f1(q[1])}`).join('L')}${closed ? 'Z' : ''}`

/** 더글러스-포이커 — 칸 계단을 걷어 낸다. 끝점은 둔다 */
function simplify(p: readonly Pt[], tol: number, closed: boolean): Pt[] {
  if (p.length <= 2) return p.slice()
  if (closed) {
    // 고리는 가장 먼 점에서 반으로 갈라 각각 줄인다
    let far = 1
    let best = -1
    for (let k = 1; k < p.length; k++) {
      const d = Math.hypot(p[k]![0] - p[0]![0], p[k]![1] - p[0]![1])
      if (d > best) { best = d; far = k }
    }
    const a = simplify(p.slice(0, far + 1), tol, false)
    const b = simplify([...p.slice(far), p[0]!], tol, false)
    return [...a, ...b.slice(1, -1)]
  }
  const keep = new Uint8Array(p.length)
  keep[0] = 1
  keep[p.length - 1] = 1
  const stack: Array<[number, number]> = [[0, p.length - 1]]
  while (stack.length > 0) {
    const [s, e] = stack.pop()!
    const [ax, ay] = p[s]!
    const [bx, by] = p[e]!
    const L = Math.hypot(bx - ax, by - ay) || 1
    let mi = -1
    let md = tol
    for (let k = s + 1; k < e; k++) {
      const d = Math.abs((bx - ax) * (ay - p[k]![1]) - (ax - p[k]![0]) * (by - ay)) / L
      if (d > md) { md = d; mi = k }
    }
    if (mi !== -1) {
      keep[mi] = 1
      stack.push([s, mi], [mi, e])
    }
  }
  return p.filter((_, k) => keep[k] === 1)
}

/** 차이킨 모서리 깎기 — 열린 꺾은선은 두 끝을 둔다 */
function chaikin(p: readonly Pt[], n: number, closed: boolean): Pt[] {
  let cur = p.slice()
  for (let it = 0; it < n; it++) {
    if (cur.length < 3) return cur
    const out: Pt[] = closed ? [] : [cur[0]!]
    const m = closed ? cur.length : cur.length - 1
    for (let k = 0; k < m; k++) {
      const a = cur[k]!
      const b = cur[(k + 1) % cur.length]!
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
    }
    if (!closed) {
      out.splice(1, 1) // 첫 변의 앞 점 대신 끝점을 둔다
      out.splice(out.length - 1, 1, cur[cur.length - 1]!)
    }
    cur = out
  }
  return cur
}

/**
 * 자로 그은 듯 곧은 토막을 살짝 휜다 — 능선도 강도 없는 데서도 금이 손으로 그은 듯하게.
 * 거의 곧은 채 `max` 보다 긴 토막은 가운데를 길이에 맞춰 옆으로 밀고, 나뉜 두 쪽도 짧아질 때까지 되풀이한다 (길수록 크게, 짧을수록 잘게).
 * 양 끝은 그대로라 접점이 안 벌어지고, 자리만으로 정해져 늘 같다.
 */
function unrule(p: readonly Pt[], max: number): Pt[] {
  const out: Pt[] = [p[0]!]
  const bend = ([ax, ay]: Pt, [bx, by]: Pt, side: number): void => {
    const len = Math.hypot(bx - ax, by - ay)
    if (len > max) {
      const g = grain(ax * 7.3 / max, by * 7.3 / max)
      const t = .36 + .28 * g
      const off = side * RULE_BOW * (.7 + .6 * g) // 길이에 대한 몫
      const m: Pt = [ax + (bx - ax) * t - (by - ay) * off, ay + (by - ay) * t + (bx - ax) * off]
      bend([ax, ay], m, -side)
      bend(m, [bx, by], g < .5 ? side : -side)
    } else out.push([bx, by])
  }
  for (let i = 0; i < p.length - 1;) {
    const [ax, ay] = p[i]!
    const straight = (j: number): boolean => {
      const [bx, by] = p[j]!
      const len = Math.hypot(bx - ax, by - ay)
      for (let k = i + 1; k < j; k++) if (Math.abs((p[k]![0] - ax) * (by - ay) - (p[k]![1] - ay) * (bx - ax)) > max * .04 * len) return false
      return true
    }
    let j = i + 1
    while (j + 1 < p.length && straight(j + 1)) j++
    if (Math.hypot(p[j]![0] - ax, p[j]![1] - ay) <= max) j = i + 1
    bend(p[i]!, p[j]!, grain(ax, ay) < .5 ? -1 : 1)
    i = j
  }
  return out
}
