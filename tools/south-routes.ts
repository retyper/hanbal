/**
 * 삼한 남부 판의 길 모양을 미리 셈한다 — 마한·충청·경기·강원 쪽 길도 강·고개·바닷가를 따라 휘게 (영남 쪽은 tools/yeongnam-routes.ts 의 길을 그대로 쓴다)
 *
 *   node --experimental-strip-types tools/south-routes.ts
 *
 * 셈법은 yeongnam-routes.ts 와 같다 — 지도를 잘게 쪼갠 칸 위에서 길마다 가장 싼 물길(A*):
 *   뭍의 길 — 바다는 못 간다 · 강은 나루(ford)만 쉽게 건넌다 · 산은 고갯길(pass)·숲길만 덜 비싸다 · 강가 골짜기를 좋아한다 · 남의 고을 곁은 비켜 간다
 *   뱃길 — 뭍은 못 간다(떠나고 닿는 고을 곁만) · 바닷가를 따라간다
 * 결과는 src/realm/data/regions/south-routes.ts 에 남부 판 지도 비율 좌표로 적는다 (화면만 읽는다 — 판의 셈은 그대로).
 */
import { writeFileSync } from 'node:fs'
import { SOUTH_MOUNTAINS, SOUTH_WORLD, southPos } from '../src/realm/data/regions/south-geo.ts'
import { southGeo, startSouth } from '../src/realm/data/regions/south.ts'
import { ROUTES as Y_ROUTES } from '../src/realm/data/regions/yeongnam-routes.ts'

import { routePlanner } from './map-route-planner.ts'

type P = readonly [number, number]
const K = 2 / 3.75
const toXY = (ll: P): P => southPos(ll[0], ll[1])
const mounts = SOUTH_MOUNTAINS.map(([a, b, c, d]) => {
  const [x0, y1] = toXY([a, c])
  const [x1, y0] = toXY([b, d])
  return [x0, y0, x1, y1] as const
})

const { route, riverDist, onLand, distance: dist, seaToLand: SEA_LAND, riverWidth: RIVER_W, sampleHeight: GY } =
  routePlanner(SOUTH_WORLD, mounts, 1942 / 1434, K, true)
const realm = startSouth(1, 'baekje')
const pos = (id: string): P => toXY(southGeo(id)!)
const ids = Object.keys(realm.nodes)
const out: string[] = []
const ferries: string[] = []
const r4 = (v: number): number => Math.round(v * 10000) / 10000
let crossings = 0
// 영남 판의 길은 영남 판 셈을 그대로 쓴다 — 나머지(마한·충청·경기·강원, 영남으로 넘어가는 고개)만
for (const ed of Object.values(realm.edges).filter((x) => Y_ROUTES[x.id] === undefined).sort((x, y) => (x.id < y.id ? -1 : 1))) {
  const a = pos(ed.a)
  const b = pos(ed.b)
  const pts = route(a, b, ed.kind, ids.filter((id) => id !== ed.a && id !== ed.b).map(pos))
  out.push(`  ${ed.id}: [${pts.slice(1, -1).map((p) => `[${r4(p[0])}, ${r4(p[1])}]`).join(', ')}],`)
  if (ed.kind === 'ford') {
    let best: P | null = null
    let bd = Infinity
    for (let k = 1; k < pts.length; k++) {
      for (let s = 0; s <= 10; s++) {
        const q: P = [pts[k - 1]![0] + ((pts[k]![0] - pts[k - 1]![0]) * s) / 10, pts[k - 1]![1] + ((pts[k]![1] - pts[k - 1]![1]) * s) / 10]
        const d = riverDist(q[0], q[1])
        if (d < bd) { bd = d; best = q }
      }
    }
    if (best !== null) ferries.push(`  ${ed.id}: [${r4(best[0])}, ${r4(best[1])}],`)
  }
  // 뭍의 길이 바다를 건너거나 뱃길이 뭍을 가로지르면 알린다
  for (let k = 1; k < pts.length; k++) {
    for (let s = 1; s < 10; s++) {
      const x = pts[k - 1]![0] + ((pts[k]![0] - pts[k - 1]![0]) * s) / 10
      const y = pts[k - 1]![1] + ((pts[k]![1] - pts[k - 1]![1]) * s) / 10
      const nearEnd = Math.min(dist([x, y], a), dist([x, y], b)) < (ed.kind === 'sea' ? SEA_LAND : 0.035 * K)
      if (ed.kind === 'sea' && (riverDist(x, y) < RIVER_W * 1.5 || y >= 1 - 2 / GY)) continue
      if (!nearEnd && (ed.kind === 'sea') === onLand(x, y)) { crossings++; console.log('잘못:', ed.id, ed.kind, ed.a, ed.b, x.toFixed(3), y.toFixed(3)); break }
    }
  }
}
const file = `/**
 * 삼한 남부 판의 길 모양 — tools/south-routes.ts 가 만든다. 손으로 고치지 않는다 (다시 돌린다).
 * 영남 판에 없는 길만 (영남 길은 yeongnam-routes.ts 를 남부 판 좌표로 옮겨 쓴다 — ui/realm/mapgeo.ts).
 * 길 id → 두 고을 사이에 지나는 점들 (남부 판 지도 비율 0..1, REdge.a → b). 화면만 읽는다.
 */
export const SOUTH_ROUTES: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
${out.join('\n')}
}

/** 나루 — 길이 강을 건너는 자리 (배 표시) */
export const SOUTH_FERRIES: Readonly<Record<string, readonly [number, number]>> = {
${ferries.join('\n')}
}
`
writeFileSync(new URL('../src/realm/data/regions/south-routes.ts', import.meta.url), file)
console.log(`길 ${out.length} · 나루 ${ferries.length} · 뭍/바다를 잘못 지나는 길 ${crossings}`)
