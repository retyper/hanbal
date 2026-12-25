/** 멀리 쏘는 장수 (형 12-25 「원거리 장수들이 근거리일때만 때리는거 아주 잘못됨」) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createField, stepField } from '../../src/field/sim.ts'
import { hashField } from '../../src/field/state.ts'
import { plainSetup } from '../../src/field/scenario.ts'
import { OP_ATTACK, type FarKit, type FieldState } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'
import { assertInts, keepOnly, pick, place, run, U } from './kit.ts'

const hero = (s: FieldState, side: 0 | 1 = 0) => s.heroes.find(e => e.side === side)!
/** 우리 장수 하나와 gap 칸 떨어진 적 앞줄 하나 (적은 서 있다) */
function facing(gap: number, far?: FarKit): FieldState {
  const setup = plainSetup(1, 1300)
  const s = createField({ ...setup, sides: [{ ...setup.sides[0], hero: { id: 'h', mu: 50, ...(far ? { far } : {}) } }, setup.sides[1]] })
  keepOnly(s, [pick(s, 0, 'front'), pick(s, 1, 'front')])
  place(s.squads[0]!, 5, 5); place(s.squads[1]!, 40 + gap, 20)
  s.squads[1]!.manual = 1
  s.heroes = [hero(s)]
  Object.assign(hero(s), { u: U(40), v: U(20), manual: 1 })
  return s
}
const lost = (s: FieldState): number => 500 - s.squads[1]!.men

test('활 장수는 붙지 않고 제 사거리에서 쏜다 · 칼 장수는 닿아야 친다', () => {
  const gap = P.field.bowRangeCells - 2
  const bow = facing(gap, 'bow'), sword = facing(gap)
  const u = hero(bow).u
  run(bow, 200); run(sword, 200)
  assert.ok(lost(bow) > 0, '멀리서 맞았다')
  assert.equal(hero(bow).atk, 1)
  assert.equal(hero(bow).u, u, '제자리에서 쏜다')
  assert.equal(lost(sword), 0)
  assert.equal(hero(sword).atk, -1)
  assertInts(bow)
})

test('사거리 밖은 안 쏘고 · 무기마다 닿는 거리가 다르다 (활 > 돌팔매 > 방울)', () => {
  const reach = (k: FarKit): number => { for (let g = P.field.bowRangeCells + 6; g > 2; g--) { const s = facing(g, k); stepField(s); if (hero(s).atk === 1) return g } return 0 }
  const [b, l, m] = [reach('bow'), reach('sling'), reach('magic')]
  assert.ok(b > l && l > m && m > 4, `${b} ${l} ${m}`)
  assert.ok(b <= P.field.bowRangeCells)
})

test('「적을 쳐라」를 받은 활 장수는 사거리에 들면 멈춰 쏜다', () => {
  const s = facing(P.field.bowRangeCells + 12, 'bow')
  stepField(s, [{ tick: 0, g: 3, op: OP_ATTACK, u: 1, v: 0 }])
  run(s, 200)
  const d = (s.squads[1]!.u - hero(s).u) / P.field.unit
  assert.ok(d > P.field.bowRangeCells * .7 && d <= P.field.bowRangeCells, `${d}칸`)
  assert.ok(lost(s) > 0)
})

test('멀리서 쏘는 세기는 칼로 칠 때보다 약하다', () => {
  const near = facing(1, 'bow'), away = facing(10, 'bow')
  for (const s of [near, away]) { s.squads[1]!.flee = 0; run(s, 60) }
  assert.ok(lost(away) > 0 && lost(near) > lost(away), `${lost(near)} ${lost(away)}`)
})

test('적장이 활이면 우리 장수도 멀리서 맞는다 · 같은 판은 같은 결과', () => {
  const make = (): FieldState => {
    const setup = plainSetup(1, 1300)
    const s = createField({ ...setup, sides: [{ ...setup.sides[0], hero: { id: 'a', mu: 50 } }, { ...setup.sides[1], hero: { id: 'b', mu: 50, far: 'bow' } }] })
    keepOnly(s, [pick(s, 0, 'front'), pick(s, 1, 'front')])
    place(s.squads[0]!, 5, 5); place(s.squads[1]!, 150, 35)
    Object.assign(hero(s, 0), { u: U(40), v: U(20), manual: 1 }); Object.assign(hero(s, 1), { u: U(52), v: U(20), manual: 1 })
    return run(s, 80)
  }
  const s = make()
  assert.ok(hero(s, 0).hp < P.field.heroHp)
  assert.equal(hero(s, 1).hp, P.field.heroHp)
  assert.equal(hashField(s), hashField(make()))
})
