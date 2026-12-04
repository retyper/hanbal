/**
 * 지도의 땅 모양 — 휘는 길 · 강 · 뭍 (형: "강도 안 뚜렷하고 개활지 같은데 직선 경로만 있는게 이상하지 않냐?" — 2026-10-19)
 *
 * mapview 가 읽는다. 셈은 다 그림을 위한 것이다 — 판(realm)은 그대로 점과 길이다.
 *   길: 영남 판은 tools/yeongnam-routes.ts 가 미리 셈한 물길(ROUTES), 남부 판은 그 영남 길 + tools/south-routes.ts 의 마한·충청·경기·강원 길, 삼한과 북녘 판은 거기에 tools/world-routes.ts 의 북녘 길,
 *       변한 판은 길마다 살짝 휜 한 구비.
 *   강: 영남 판의 실제 강(yeongnam-geo RIVERS)을 또렷하게 덧그린다.
 *   땅: 고을마다의 구역은 미리 구워 둔 데이터다 (realm/data/zones · tools/bake-zones.ts) — 여기서는 뭍 밖을 잘라 낼 틀만 만든다.
 * 길 모양은 판마다 한 번만 셈해 둔다 (고을 자리는 안 바뀐다) — 계절마다는 색만 바뀐다.
 */
import { ISLES, LAND, RIVERS } from '../../realm/data/regions/yeongnam-geo.ts'
import { FERRIES, ROUTES } from '../../realm/data/regions/yeongnam-routes.ts'
import { YEONGNAM_PROJ, yeongnamPos } from '../../realm/data/regions/yeongnam.ts'
import type { WorldGeo } from '../../realm/data/regions/geoframe.ts'
import { worldGeoOf } from '../../realm/data/regions/index.ts'
import { CHAPTER_FERRIES, CHAPTER_ROUTES } from '../../realm/data/regions/chapter-routes.ts'
import { SOUTH_FERRIES, SOUTH_ROUTES } from '../../realm/data/regions/south-routes.ts'
import { SOUTH_WORLD } from '../../realm/data/regions/south-geo.ts'
import { WORLD_FERRIES, WORLD_ROUTES } from '../../realm/data/regions/world-routes.ts'
import type { REdge, RegionId } from '../../realm/types.ts'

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
  const fw = region === 'world' ? WORLD_FERRIES[ed.id] : undefined
  if (fw !== undefined) return [fw[0] * W, fw[1] * H]
  const fs = g !== null ? SOUTH_FERRIES[ed.id] : undefined
  const f0 = region === 'yeongnam' || g !== null ? FERRIES[ed.id] : undefined
  const f = fs !== undefined && g !== null ? southToWorld(g, fs) : f0 !== undefined && g !== null ? yToWorld(g, f0) : f0
  return f !== undefined ? [f[0] * W, f[1] * H] : null
}

const f1 = (v: number): string => v.toFixed(1)

/** 점들을 매끈한 곡선으로 (캣멀-롬 → 3차 베지에) */
export function smoothPath(p: readonly Pt[]): string {
  if (p.length < 2) return ''
  let d = `M${f1(p[0]![0])} ${f1(p[0]![1])}`
  if (p.length === 2) return `${d}L${f1(p[1]![0])} ${f1(p[1]![1])}`
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)]!
    const p1 = p[i]!
    const p2 = p[i + 1]!
    const p3 = p[Math.min(p.length - 1, i + 2)]!
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(p2[0])} ${f1(p2[1])}`
  }
  return d
}

/** smoothPath 가 그리는 곡선 위의 점들 — 구간마다 n 등분 (길이 서로·금과 엇갈리는지 잴 때 · roadlayout · tools/realm-tangle.ts) */
export function curvePts(p: readonly Pt[], n = 6): Pt[] {
  if (p.length <= 2) return p.slice()
  const out: Pt[] = [p[0]!]
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)]!
    const p1 = p[i]!
    const p2 = p[i + 1]!
    const p3 = p[Math.min(p.length - 1, i + 2)]!
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const u = 1 - t
      const a = u * u * u
      const b = 3 * u * u * t
      const c = 3 * u * t * t
      const d = t * t * t
      out.push([a * p1[0] + b * c1[0] + c * c2[0] + d * p2[0], a * p1[1] + b * c1[1] + c * c2[1] + d * p2[1]])
    }
  }
  return out
}

/** 두 선분 ab · cd 가 엇갈리는 자리 (끝끼리 닿는 것은 빼고) — 없으면 null */
export function segCross(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const rx = b[0] - a[0]
  const ry = b[1] - a[1]
  const sx = d[0] - c[0]
  const sy = d[1] - c[1]
  const den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return null
  const qx = c[0] - a[0]
  const qy = c[1] - a[1]
  const t = (qx * sy - qy * sx) / den
  const u = (qx * ry - qy * rx) / den
  if (t <= 1e-6 || t >= 1 - 1e-6 || u <= 1e-6 || u >= 1 - 1e-6) return null
  return [a[0] + rx * t, a[1] + ry * t]
}

/** 꺾은선의 길이 몫 t0..t1 만 (화살이 고을 기호에 안 묻히게 끝을 당긴다) */
export function trimPolyline(p: readonly Pt[], t0: number, t1: number): Pt[] {
  const seg: number[] = []
  let total = 0
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1])
    seg.push(l)
    total += l
  }
  const at = (t: number): { i: number; q: Pt } => {
    let d = t * total
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i]! || i === seg.length - 1) {
        const k = seg[i]! > 0 ? Math.min(1, d / seg[i]!) : 0
        return { i, q: [p[i]![0] + (p[i + 1]![0] - p[i]![0]) * k, p[i]![1] + (p[i + 1]![1] - p[i]![1]) * k] }
      }
      d -= seg[i]!
    }
    return { i: 0, q: p[0]! }
  }
  const s = at(t0)
  const e = at(t1)
  return [s.q, ...p.slice(s.i + 1, e.i + 1), e.q]
}

/**
 * 끝 곁의 잔 점을 덜어 낸다 — 길 가르기(separatedRoutes)가 민 점이 끝 바로 앞에서 뒤로 한 발 물러나 있으면
 * 곡선의 마지막 방향이 거꾸로 서서 화살촉이 떠난 쪽을 가리킨다 (2026-10-21 형: "가지산소도에서 곰골로 병사보내는데 화살표가 반대방향임").
 * 양 끝에서 길이의 몫 `frac` 안에 든 가운데 점은 버린다.
 */
export function tidyEnds(p: readonly Pt[], frac: number): Pt[] {
  if (p.length <= 2) return [...p]
  let total = 0
  for (let i = 1; i < p.length; i++) total += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1])
  const min = total * frac
  const s = p[0]!
  const e = p[p.length - 1]!
  const mid = p.slice(1, -1).filter((q) => Math.hypot(q[0] - s[0], q[1] - s[1]) > min && Math.hypot(q[0] - e[0], q[1] - e[1]) > min)
  return [s, ...mid, e]
}

/** 꺾은선의 가운데 점 */
export const midOf = (p: readonly Pt[]): Pt => trimPolyline(p, 0.5, 0.5)[0]!

// ───────── 강 (영남 판)

/** 강 줄기 — 지도 좌표의 꺾은선과 하구 굵기 (그려 넣은 지도 판은 빈 배열: 강이 그림 속에 있다) */
export function riverLines(region: RegionId, W: number, H: number): ReadonlyArray<{ name: string; pts: Pt[]; w: number }> {
  // 그려 넣은 지도(map-world 조각)에는 강이 이미 그림 속에 있다 — 그 위에 또 그리면 그림과 어긋나 빈 데·끊긴 데에 파란 선이 뜬다 (형 10-23)
  if (region !== 'yeongnam' || worldGeoOf(region) !== null) return []
  const k = W / 1536
  return RIVERS.map((r) => ({ name: r.name, w: r.w * k, pts: r.pts.map(([lon, lat]) => { const [x, y] = yeongnamPos(lon, lat); return [x * W, y * H] as Pt }) }))
}

/** 강물이 가늘게 시작하는 몫 (하구 굵기에 곱한다) · 굵기를 나눠 그리는 마디 수 */
const RIVER_SRC = 0.3
const RIVER_STEPS = 6
/** 먹선 테두리 · 물빛 · 강 무리 전체의 진하기 — 밑그림(종이·먹)과 같은 결 */
const RIVER_INK = '#45647a'
const RIVER_WASH = '#86abc4'
const RIVER_OP = 0.72
/** 먹선 테두리는 물빛보다 옅게 — 진하면 관(管)처럼 두 줄로 읽힌다 */
const RIVER_INK_OP = 0.5

/**
 * 강 — 근원에서 가늘게 시작해 하구로 갈수록 굵어진다 (형 11-04: "물길끼리 합쳐지는 게 지렁이 겹쳐 놓은 것 같다 · 지도에 안 어울린다").
 * 예전엔 같은 굵기 파란 띠에 크림빛 테두리라 갈래가 만나는 곳이 덩어리처럼 겹쳤다. 이제 먹선 테두리에 옅은 물빛 · 갈래는 가는 끝으로 본줄기에 스민다.
 * 굵기 마디를 겹쳐 그려도 진해지지 않게 무리 전체에 진하기를 준다
 */
/** 강 한 마디 — 캔버스 판이 같은 모양을 그린다 (ink: 먹선 굵기 · wash: 물빛 굵기, 지도 좌표) */
export interface RiverSeg { readonly d: string; readonly ink: number; readonly wash: number }
export const RIVER_PAINT = { ink: RIVER_INK, wash: RIVER_WASH, inkOp: RIVER_INK_OP, washOp: RIVER_OP } as const
export function riversData(region: RegionId, W: number, H: number): RiverSeg[] {
  const out: RiverSeg[] = []
  for (const r of riverLines(region, W, H)) {
    for (let i = 0; i < RIVER_STEPS; i++) {
      const w = r.w * (RIVER_SRC + (1 - RIVER_SRC) * ((i + 1) / RIVER_STEPS))
      out.push({ d: smoothPath(trimPolyline(r.pts, i / RIVER_STEPS, 1)), ink: Number(f1(w + 1.4)), wash: Number(f1(w)) })
    }
  }
  return out
}

export function riversSvg(region: RegionId, W: number, H: number): string {
  const lines = riverLines(region, W, H)
  if (lines.length === 0) return ''
  let ink = ''
  let wash = ''
  for (const r of lines) {
    for (let i = 0; i < RIVER_STEPS; i++) {
      const t0 = i / RIVER_STEPS
      const w = r.w * (RIVER_SRC + (1 - RIVER_SRC) * ((i + 1) / RIVER_STEPS))
      const d = smoothPath(trimPolyline(r.pts, t0, 1))
      ink += `<path d="${d}" stroke="${RIVER_INK}" stroke-width="${f1(w + 1.4)}"/>`
      wash += `<path d="${d}" stroke="${RIVER_WASH}" stroke-width="${f1(w)}">${i === 0 ? `<title>${r.name}</title>` : ''}</path>`
    }
  }
  return `<g class="rivers" fill="none" stroke-linecap="round" stroke-linejoin="round"><g opacity="${RIVER_INK_OP}">${ink}</g><g opacity="${RIVER_OP}">${wash}</g></g>`
}

// ───────── 뭍
/** 영남 판의 뭍 (땅빛을 뭍 안에 가둔다) — SVG clipPath 안에 넣을 다각형들 */
/** 뭍 다각형들을 한 패스(M·L·Z)로 — 캔버스 판이 Path2D 로 자르는 틀 (없으면 '') */
export function landClipD(region: RegionId, W: number, H: number): string {
  const g = worldGeoOf(region)
  if (region !== 'yeongnam' && g === null) return ''
  const pos = g !== null ? g.pos : yeongnamPos
  // 다각형마다 감긴 방향을 같게 — SVG clipPath 는 도형들의 합집합인데, 한 패스로 합치면 반대로 감긴 겹침은 구멍이 된다
  const ring = (ll: readonly Pt[]): string => {
    const q = ll.map(([lon, lat]) => { const [x, y] = pos(lon, lat); return [x * W, y * H] as const })
    let area = 0
    for (let i = 0; i < q.length; i++) { const a = q[i]!; const b = q[(i + 1) % q.length]!; area += a[0] * b[1] - b[0] * a[1] }
    if (area < 0) q.reverse()
    return `M${q.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L')}Z`
  }
  if (g !== null) return [...g.lands, ...g.isles].map(ring).join('')
  return [LAND, ...ISLES].map(ring).join('')
}

export function landClipSvg(region: RegionId, W: number, H: number): string {
  const g = worldGeoOf(region)
  if (region !== 'yeongnam' && g === null) return ''
  const pos = g !== null ? g.pos : yeongnamPos
  const poly = (ll: readonly Pt[]): string => `<polygon points="${ll.map(([lon, lat]) => {
    const [x, y] = pos(lon, lat)
    return `${f1(x * W)},${f1(y * H)}`
  }).join(' ')}"/>`
  if (g !== null) return `<clipPath id="rm-land">${g.lands.map(poly).join('')}${g.isles.map(poly).join('')}</clipPath>`
  return `<clipPath id="rm-land">${poly(LAND)}${ISLES.map(poly).join('')}</clipPath>`
}

/**
 * 길끼리 겹치지 않게 (형: "길 라인끼리 겹치는문제도 해결필요") — 같은 골짜기를 따라가는 두 길은 한 줄로 포개진다.
 * 길마다 고른 간격으로 점을 다시 찍고, 다른 길의 점과 `gap` 보다 가까우면 서로 밀어 낸다 (세 번).
 * 두 끝 고을 둘레(`endR`)는 그대로 둔다 — 고을에서 길이 갈라지는 자리는 모여야 맞다. 판마다 한 번 셈해 둔다.
 */
const sepCache = new Map<string, Map<string, Pt[]>>()
export function separatedRoutes(key: string, routes: ReadonlyArray<readonly [string, readonly Pt[]]>, gap: number, endR: number): Map<string, Pt[]> {
  const hit = sepCache.get(key)
  if (hit !== undefined) return hit
  const step = gap * 0.8
  // 다시 찍기 — 꺾은선을 step 간격으로
  const pts = routes.map(([id, p]) => {
    const out: Array<[number, number]> = [[p[0]![0], p[0]![1]]]
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1]!
      const [bx, by] = p[i]!
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step))
      for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n])
    }
    return { id, a: p[0]!, b: p[p.length - 1]!, out }
  })
  const cell = gap
  for (let it = 0; it < 6; it++) {
    const grid = new Map<string, Array<[number, number, number]>>()
    pts.forEach((r, ri) => r.out.forEach(([x, y], pi) => {
      const k = `${Math.floor(x / cell)},${Math.floor(y / cell)}`
      ;(grid.get(k) ?? grid.set(k, []).get(k)!).push([ri, pi, 0])
    }))
    const push = pts.map((r) => r.out.map(() => [0, 0] as [number, number]))
    pts.forEach((r, ri) => r.out.forEach(([x, y], pi) => {
      if (Math.hypot(x - r.a[0], y - r.a[1]) < endR || Math.hypot(x - r.b[0], y - r.b[1]) < endR) return
      const cx = Math.floor(x / cell)
      const cy = Math.floor(y / cell)
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
        for (const [rj, pj] of grid.get(`${gx},${gy}`) ?? []) {
          if (rj === ri) continue
          const [ox, oy] = pts[rj]!.out[pj]!
          const d = Math.hypot(x - ox, y - oy)
          if (d >= gap) continue
          // 똑같은 자리면 길 id 순서로 갈라 민다
          const [ux, uy] = d > 0.01 ? [(x - ox) / d, (y - oy) / d] : ri < rj ? [0, -1] : [0, 1]
          const f = (gap - d) / 2
          push[ri]![pi]![0] += ux * f
          push[ri]![pi]![1] += uy * f
        }
      }
    }))
    pts.forEach((r, ri) => r.out.forEach((q, pi) => {
      q[0] += push[ri]![pi]![0]
      q[1] += push[ri]![pi]![1]
    }))
    // 밀린 점이 들쭉날쭉하지 않게 이웃과 한 번 고른다 (끝점은 그대로)
    for (const r of pts) {
      for (let i = 1; i < r.out.length - 1; i++) {
        const p0 = r.out[i - 1]!
        const p1 = r.out[i]!
        const p2 = r.out[i + 1]!
        p1[0] = (p0[0] + p1[0] * 2 + p2[0]) / 4
        p1[1] = (p0[1] + p1[1] * 2 + p2[1]) / 4
      }
    }
  }
  const res = new Map(pts.map((r) => [r.id, r.out as Pt[]]))
  sepCache.set(key, res)
  return res
}
