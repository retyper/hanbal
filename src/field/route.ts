/**
 * 바위 돌아가기 (형 12-15 「장수가 찍은대로 안감 돌 걸려서」) — 걸음은 목표 쪽으로 곧게 한 걸음씩이라 바위 덩이의 오목한 곳에 서 버렸다.
 * 곧은 줄이 바위를 지나면 목표 칸에서 퍼진 거리표(8방 · 모서리 깎기 없음)를 따라가며, 지금 자리에서 곧게 보이는 가장 먼 칸을 다음 목표로 준다.
 * 바위만 돌아간다: 막힘 칸 가운데 목책·문·말뚝(map.pieces 의 네모) 칸은 지나갈 수 있다고 본다 — 깨고 들어가는 길(passageGoal)은 그대로.
 * 바위 칸은 판 내내 안 바뀌므로 거리표는 (지도 · 목표 칸)의 순수 함수다 — 담아 둔 것을 써도 안 써도 같은 답 (결정론 A1).
 */
import { P } from '../tune/params.ts'
import { idiv } from './num.ts'
import { G_BLOCK, type FieldMap, type Point } from './types.ts'

const masks = new WeakMap<FieldMap, Uint8Array | null>()
/** 바위 칸 표 (막힘 칸 − 목책 네모) · 바위가 없으면 null */
function rocksOf(map: FieldMap): Uint8Array | null {
  if (masks.has(map)) return masks.get(map)!
  const n = map.u * map.w, m = new Uint8Array(n), wall = new Uint8Array(n)
  for (const p of map.pieces) for (let x = Math.max(0, p.u0); x < Math.min(map.u, p.u1); x++) for (let y = Math.max(0, p.v0); y < Math.min(map.w, p.v1); y++) wall[x * map.w + y] = 1
  let any = false
  for (let i = 0; i < n; i++) if (map.cells[i] === G_BLOCK && !wall[i]) { m[i] = 1; any = true }
  masks.set(map, any ? m : null)
  return any ? m : null
}

const fields = new WeakMap<Uint8Array, Map<number, Int32Array>>()
const FIELD_CAP = 48
/** 목표 칸 goal 에서 퍼진 거리표 (바위 −1 · 못 닿음 −1) */
function distField(map: FieldMap, rocks: Uint8Array, goal: number): Int32Array {
  let byGoal = fields.get(rocks)
  if (!byGoal) { byGoal = new Map(); fields.set(rocks, byGoal) }
  const hit = byGoal.get(goal); if (hit) return hit
  const W = map.w, U = map.u, d = new Int32Array(U * W).fill(-1), q = new Int32Array(U * W)
  let head = 0, tail = 0
  d[goal] = 0; q[tail++] = goal
  while (head < tail) {
    const c = q[head++]!, x = idiv(c, W), y = c - x * W
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (dx === 0 && dy === 0) continue
      const nx = x + dx, ny = y + dy
      if (nx < 0 || ny < 0 || nx >= U || ny >= W) continue
      const ni = nx * W + ny
      if (d[ni]! >= 0 || rocks[ni]) continue
      if (dx !== 0 && dy !== 0 && (rocks[(x + dx) * W + y] || rocks[x * W + y + dy])) continue   // 바위 모서리는 깎지 않는다
      d[ni] = d[c]! + 1; q[tail++] = ni
    }
  }
  if (byGoal.size >= FIELD_CAP) byGoal.delete(byGoal.keys().next().value!)
  byGoal.set(goal, d)
  return d
}

/** 두 점 사이 곧은 띠에 바위 칸이 없나 — 칸 안 어디서 떠나도 모서리를 긁지 않게 몸 폭(반 칸 가까이)만큼 두껍게 본다 (반 칸 이하 간격으로 찍는다) */
function clear(map: FieldMap, rocks: Uint8Array, a: Point, b: Point): boolean {
  const unit = P.field.unit, r = idiv(unit * 9, 20), span = Math.max(Math.abs(b.u - a.u), Math.abs(b.v - a.v)), n = Math.max(2, idiv(4 * span + unit - 1, unit))
  for (let k = 0; k <= n; k++) {
    const u = a.u + idiv((b.u - a.u) * k, n), v = a.v + idiv((b.v - a.v) * k, n)
    for (const [du, dv] of [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]] as const) {
      const x = idiv(u + du, unit), y = idiv(v + dv, unit)
      if (x < 0 || y < 0 || x >= map.u || y >= map.w) continue
      if (rocks[x * map.w + y]) return false
    }
  }
  return true
}

const routes = new WeakMap<Uint8Array, Map<number, Point | null>>()
const ROUTE_CAP = 4096
/** 바위를 돌아 가는 다음 목표 — 곧게 보이면 goal 그대로. 답은 (선 칸 · 목표 칸)으로만 정해 담아 둔다 (틱마다 온 지도를 다시 훑지 않게 · 순수 함수라 결정론 그대로) */
export function routeGoal(map: FieldMap, from: Point, goal: Point): Point {
  const rocks = rocksOf(map); if (!rocks) return goal
  const unit = P.field.unit, W = map.w
  const cellOf = (p: Point) => { const x = idiv(p.u, unit), y = idiv(p.v, unit); return x < 0 || y < 0 || x >= map.u || y >= W ? -1 : x * W + y }
  const gi = cellOf(goal), fi = cellOf(from)
  if (gi < 0 || fi < 0 || rocks[gi]) return goal
  let byKey = routes.get(rocks)
  if (!byKey) { byKey = new Map(); routes.set(rocks, byKey) }
  const key = fi * map.u * W + gi
  let hit = byKey.get(key)
  if (hit === undefined) {
    if (byKey.size >= ROUTE_CAP) byKey.clear()
    hit = routeFrom(map, rocks, fi, gi)
    byKey.set(key, hit)
  }
  return hit ?? goal
}

/** 선 칸 fi 의 가운데에서 목표 칸 gi 로 — 바위를 돌아 곧게 보이는 가장 먼 칸 (null = 목표 칸이 곧게 보인다 · 못 닿는다) */
function routeFrom(map: FieldMap, rocks: Uint8Array, fi: number, gi: number): Point | null {
  const unit = P.field.unit, W = map.w
  const centre = (c: number): Point => { const x = idiv(c, W); return { u: x * unit + idiv(unit, 2), v: (c - x * W) * unit + idiv(unit, 2) } }
  const from = centre(fi), goal = centre(gi)
  if (clear(map, rocks, from, goal)) return null
  const d = distField(map, rocks, gi)
  if (d[fi]! < 0) return null
  let cur = fi, best: Point | null = null, first: Point | null = null
  for (let k = 0; k < 64 && d[cur]! > 0; k++) {
    const x = idiv(cur, W), y = cur - x * W
    let next = -1
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const nx = x + dx, ny = y + dy
      if ((dx === 0 && dy === 0) || nx < 0 || ny < 0 || nx >= map.u || ny >= W) continue
      const ni = nx * W + ny
      if (dx !== 0 && dy !== 0 && (rocks[(x + dx) * W + y] || rocks[x * W + y + dy])) continue   // 내려갈 때도 바위 모서리는 깎지 않는다
      if (d[ni]! >= 0 && d[ni]! < d[cur]! && (next < 0 || d[ni]! < d[next]!)) next = ni
    }
    if (next < 0) break
    cur = next
    const c = centre(cur)
    first ??= c   // 아무것도 곧게 안 보이면 길의 첫 칸으로 (이웃 칸 · 모서리를 깎지 않은 길이라 안전)
    if (d[cur] === 0) return best ?? first
    if (clear(map, rocks, from, c)) best = c
    else if (best) break
  }
  return best ?? first ?? centre(cur)
}
