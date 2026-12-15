// 바위 돌아가기 (형 12-15 「장수가 찍은대로 안감 돌 걸려서」) — 오목한 바위 덩이 안에서 찍은 곳까지 간다 · 목책은 돌아가지 않는다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { P } from '../../src/tune/params.ts'
import { routeGoal } from '../../src/field/route.ts'
import { G_BLOCK, G_PLAIN, type FieldMap, type Point } from '../../src/field/types.ts'

const U = P.field.unit
function map(rock: (x: number, y: number) => boolean, pieces: FieldMap['pieces'] = []): FieldMap {
  const u = 40, w = 24, cells = new Uint8Array(u * w).fill(G_PLAIN)
  for (let x = 0; x < u; x++) for (let y = 0; y < w; y++) if (rock(x, y)) cells[x * w + y] = G_BLOCK
  for (const p of pieces) for (let x = p.u0; x < p.u1; x++) for (let y = p.v0; y < p.v1; y++) cells[x * w + y] = G_BLOCK
  return { v: 1, u, w, cells, camps: [] as never, pieces, rule: 'meet', highOwner: -1, deco: [] } as unknown as FieldMap
}
const at = (x: number, y: number): Point => ({ u: x * U + U / 2, v: y * U + U / 2 })
/** 걸음꾼: 다음 목표로 반 칸씩 곧게 · 바위를 밟으면 실패 */
function walkTo(m: FieldMap, from: Point, goal: Point, steps = 400): { got: boolean; hitRock: boolean } {
  let p = { ...from }
  for (let i = 0; i < steps; i++) {
    const g = routeGoal(m, p, goal), dx = g.u - p.u, dy = g.v - p.v, d = Math.hypot(dx, dy)
    if (Math.hypot(goal.u - p.u, goal.v - p.v) < U / 2) return { got: true, hitRock: false }
    const s = Math.min(d, U / 2)
    p = { u: Math.round(p.u + dx / d * s), v: Math.round(p.v + dy / d * s) }
    if (m.cells[Math.floor(p.u / U) * m.w + Math.floor(p.v / U)] === G_BLOCK) return { got: false, hitRock: true }
  }
  return { got: false, hitRock: false }
}

test('오목한 바위(ㄷ자) 안에서 뒤쪽을 찍으면 돌아 나가 닿는다', () => {
  // ㄷ자: x 20 벽(y 6~17) + 위아래 팔(x 12~20) — 왼쪽으로 열린 주머니 안에서 오른쪽을 찍는다
  const m = map((x, y) => (x === 20 && y >= 6 && y <= 17) || ((y === 6 || y === 17) && x >= 12 && x <= 20))
  const r = walkTo(m, at(17, 12), at(30, 12))
  assert.deepEqual(r, { got: true, hitRock: false })
})

test('바위가 없으면 목표 그대로 · 목책(조각) 칸은 돌아가지 않는다', () => {
  const open = map(() => false)
  assert.deepEqual(routeGoal(open, at(2, 2), at(30, 20)), at(30, 20))
  const wall = map(() => false, [{ id: 0, kind: 'stake', u0: 20, v0: 0, u1: 21, v1: 24, hp: 100, owner: 1 }] as never)
  assert.deepEqual(routeGoal(wall, at(10, 12), at(30, 12)), at(30, 12), '목책은 깨고 들어가는 길 그대로')
})
