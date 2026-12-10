/**
 * 넓어지는 지도의 틀 — 조각 그림을 이어 붙인 판(삼한 남부 · 삼한과 북녘)이 함께 쓰는 꼴 (docs/realm/WORLD-MAP.md §1)
 *
 * 판마다 경위도 틀 · 조각 · 뭍 · 섬 · 강을 한 묶음(WorldGeo)으로 둔다. 화면(mapgeo · mapview · worldmap)은 이 묶음만 읽는다.
 * 판(realm 상태)의 셈에는 안 쓴다 — 시험이 고을이 뭍 위에 있는지 본다.
 */

export type LL = readonly [number, number]

/** 조각 — 그림 파일 · 경위도 틀 · 앞 조각과 겹친 띠(섞는 쪽) */
export interface WorldTile {
  readonly file: string
  readonly lon0: number; readonly lon1: number; readonly lat0: number; readonly lat1: number
  /** 이 조각의 가장자리 가운데 앞 조각과 겹친 띠의 너비(도) — 그 띠는 서서히 비친다 */
  readonly fade: { readonly e?: number; readonly w?: number; readonly s?: number }
  /**
   * 그림 가장자리의 누런 종이 테두리 폭 (그림 1024×765 기준 px) — 잘라 내고 남은 것을 조각 틀에 맞춰 편다.
   * 첫 묶음 조각(챗지피티)은 가장자리에 종이빛 테두리를 칠해 와서, 그대로 이으면 이음매마다 줄이 생겼다 (2026-10-20)
   */
  readonly trim?: { readonly e?: number; readonly w?: number; readonly n?: number; readonly s?: number }
}

export interface WorldRiver { readonly name: string; readonly w: number; readonly pts: readonly LL[] }

export interface ReliefLand {
  readonly w: number
  readonly h: number
  readonly rings: readonly (readonly LL[])[]
}

export function reliefLandRings(land: ReliefLand, w: number, h: number): LL[][] {
  return land.rings.map((ring) => ring.map(([x, y]) => [x / land.w * w, y / land.h * h]))
}

export interface WorldGeo {
  /** 판의 틀 — 경도 lon0..lon1 이 가로 0..1, 위도 lat1..lat0 이 세로 0..1 */
  readonly proj: { readonly lon0: number; readonly lon1: number; readonly lat0: number; readonly lat1: number }
  /** 앞에서부터 차례로 깐다 — 뒤 조각이 겹친 띠에서 앞 조각을 서서히 덮는다 */
  readonly tiles: readonly WorldTile[]
  /** 뭍 — 조각마다의 뭍을 겹쳐 둔다 (합친 것이 뭍) */
  readonly lands: readonly (readonly LL[])[]
  readonly isles: readonly (readonly LL[])[]
  /** 강 — 이름 · 굵기(1536 폭 기준) · 물길 */
  readonly rivers: readonly WorldRiver[]
  /** 바탕 캔버스의 배율 — 조각 눈금(1024px = 경도 2.9°)의 몇 배로 잇나. 큰 판은 폰 메모리를 위해 줄인다 */
  readonly scale: number
  /**
   * 이 판만의 그림 한 장 (public/realm 아래 길) — 있으면 조각을 잇지 않고 이 그림을 틀(proj)에 꽉 차게 깐다.
   * 좁은 판은 조각을 크게 늘려 흐릿했다 (형 10-25: "서라벌 여섯 마을 맵 배경 이미지가 너무 허접 · 해상도 최악")
   */
  readonly base?: string
  /** 바탕과 같은 격자에서 뽑은 뭍과 수면 윤곽. 물 고리는 뭍과 반대로 감긴다. */
  readonly reliefLand?: ReliefLand
  /** 경위도 → 판 위 비율 */
  pos(lon: number, lat: number): readonly [number, number]
  /** 이 경위도가 뭍(또는 섬) 위인가 */
  onLand(lon: number, lat: number): boolean
}

/** 점이 다각형 안에 있나 (짝홀 규칙) */
export function inside(p: LL, poly: readonly LL[]): boolean {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!
    const [xj, yj] = poly[j]!
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

export function makeWorldGeo(g: Omit<WorldGeo, 'pos' | 'onLand'>): WorldGeo {
  const P = g.proj
  const pos: WorldGeo['pos'] = (lon, lat) => [(lon - P.lon0) / (P.lon1 - P.lon0), (P.lat1 - lat) / (P.lat1 - P.lat0)]
  const relief = g.reliefLand
  return {
    ...g,
    pos,
    onLand(lon, lat) {
      if (relief === undefined) return g.lands.some((l) => inside([lon, lat], l)) || g.isles.some((l) => inside([lon, lat], l))
      const [x, y] = pos(lon, lat)
      const pixel: LL = [x * relief.w, y * relief.h]
      return relief.rings.reduce((land, ring) => land !== inside(pixel, ring), false)
    },
  }
}
