/** 형 12-14: 「앞줄도 몇개의 덩어리들이 있잖아. 이 덩어리들을 개별적으로 컨트롤하게. 토탈워처럼. 어떤건 방진 어떤건 돌격」 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createField, marchFormation, members, stepField } from '../../src/field/sim.ts'
import { hashField } from '../../src/field/state.ts'
import { parse, serialize } from '../../src/field/rec.ts'
import { openMap } from '../../src/field/map.ts'
import { OP_ATTACK, OP_AUTO, OP_MOVE, OP_RALLY, OP_STANCE, OP_SWEEP, ORD_HOLD, STANCE_CHARGE, STANCE_HOLD, type FieldInput, type FieldState, type LiveSetup, type LiveSide } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'

const side = (f: number, b: number, h: number, player: boolean): LiveSide => ({ men: { front: f, bows: b, horse: h }, kinds: { spear: f, bow: b, horse: h }, F: 0, form: 0, morale: 700, hero: { id: player ? 'ara' : 'haebi', mu: 7 }, player }) as unknown as LiveSide
const battle = (seed = 3): LiveSetup => ({ v: 1, key: 'd', seed, map: openMap(), sides: [side(644, 434, 86, true), side(580, 290, 290, false)], mvp: true, night: false }) as LiveSetup
const unit = P.field.unit
const go = (s: FieldState, sec: number): void => { for (let i = 0; i < sec * P.field.hz && s.end === null; i++) stepField(s, []) }
const asleep = (s: FieldState): void => { for (const q of s.squads) if (q.side === 1) q.sleep = 1e6 }
const order = (s: FieldState, i: Partial<FieldInput>): void => stepField(s, [{ tick: s.tick, g: 0, op: OP_MOVE, u: 0, v: 0, ...i } as FieldInput])

test('가운데 둘은 방진으로 버티고 양 끝 둘만 돌격한다', () => {
  const s = createField(battle()), [a, b, c, d] = members(s, 0, 0) as [FieldState['squads'][number], FieldState['squads'][number], FieldState['squads'][number], FieldState['squads'][number]]
  const byV = [a, b, c, d].sort((x, y) => x.v - y.v), ends = [byV[0]!, byV[3]!], mid = [byV[1]!, byV[2]!]
  const ids = (qs: typeof ends): number[] => qs.map(q => q.id).sort((x, y) => x - y), from = new Map([a, b, c, d].map(q => [q.id, q.u]))
  order(s, { op: OP_STANCE, u: STANCE_HOLD, only: ids(mid) })
  order(s, { op: OP_STANCE, u: STANCE_CHARGE, only: ids(ends) })
  assert.equal(s.log.dropped, 0)
  assert.deepEqual(mid.map(q => q.stance), [STANCE_HOLD, STANCE_HOLD])
  assert.deepEqual(ends.map(q => q.stance), [STANCE_CHARGE, STANCE_CHARGE])
  go(s, 8)
  for (const q of ends) assert.ok(q.u - from.get(q.id)! > 5 * unit, `돌격한 대가 안 나갔다 ${(q.u - from.get(q.id)!) / unit}`)
  for (const q of mid) { assert.ok(Math.abs(q.u - from.get(q.id)!) < unit, '방진이 자리를 떴다'); assert.equal(q.order, ORD_HOLD) }
  // 방진을 한 번 더 누르면 그 둘만 풀린다
  order(s, { op: OP_STANCE, u: STANCE_HOLD, only: ids(mid) })
  assert.ok(mid.every(q => q.order !== ORD_HOLD))
})

test('무리 전체가 방진인 채 한 덩어리만 돌격시켜도 남은 셋은 제자리다', () => {
  const s = createField(battle()), qs = members(s, 0, 0)
  asleep(s); order(s, { op: OP_STANCE, u: STANCE_HOLD }); go(s, 4)
  const at = new Map(qs.map(q => [q.id, { u: q.u, v: q.v }])), out = qs[0]!
  order(s, { op: OP_STANCE, u: STANCE_CHARGE, only: [out.id] }); go(s, 6)
  assert.ok(out.u - at.get(out.id)!.u > 3 * unit)
  for (const q of qs.slice(1)) assert.ok(Math.abs(q.u - at.get(q.id)!.u) < unit && Math.abs(q.v - at.get(q.id)!.v) < unit, '남은 방진이 끌려갔다')
})

for (const [g, name] of [[0, '앞줄'], [1, '활'], [2, '기병']] as const) for (const op of [OP_MOVE, OP_SWEEP]) test(`${name} 한 덩어리만 보낸다 (${op === OP_MOVE ? '이동' : '공격 이동'})`, () => {
  const s = createField(battle()), qs = members(s, 0, g), one = qs[1]!, to = { u: one.u + 4 * unit, v: Math.round(s.map.w * unit / 2) + 3 * unit }
  asleep(s); const at = new Map(qs.map(q => [q.id, { u: q.u, v: q.v }]))
  order(s, { g, op, ...to, only: [one.id] }); assert.equal(s.log.dropped, 0); go(s, 25)
  assert.ok(Math.hypot(one.u - to.u, one.v - to.v) < 2 * P.field.arriveCells * unit, '찍은 자리에 안 닿았다')
  for (const q of qs) if (q !== one) assert.ok(Math.hypot(q.u - at.get(q.id)!.u, q.v - at.get(q.id)!.v) < 2 * unit, '다른 덩어리가 따라갔다')
})

test('틀린 덩어리 번호는 버린다 · 무리에만 되는 명령도 버린다', () => {
  const s = createField(battle()), f = members(s, 0, 0).map(q => q.id), b = members(s, 0, 1)[0]!.id, foe = s.squads.find(q => q.side === 1)!.id
  const bad: Partial<FieldInput>[] = [{ only: [] }, { only: [b] }, { only: [foe] }, { only: [f[1]!, f[0]!] }, { only: [f[0]!, f[0]!] }, { op: OP_RALLY, only: [f[0]!] }, { g: 3, only: [f[0]!] }, { g: 1, op: OP_STANCE, only: [b] }]
  for (const i of bad) order(s, { u: 10 * unit, v: 10 * unit, ...i })
  assert.equal(s.log.dropped, bad.length); assert.equal(s.log.accepted.length, 0)
})

test('덩어리마다 내린 명령도 기록에서 같은 판으로 되살아난다', () => {
  const setup = battle(9), s = createField(setup), f = members(s, 0, 0).map(q => q.id), h = members(s, 0, 2).map(q => q.id), foe = s.squads.find(q => q.side === 1)!
  order(s, { op: OP_STANCE, u: STANCE_HOLD, only: [f[1]!, f[2]!] }); order(s, { op: OP_STANCE, u: STANCE_CHARGE, only: [f[0]!] })
  order(s, { op: OP_ATTACK, u: foe.id, only: [f[3]!] }); go(s, 6)
  const p = marchFormation(s, [2], { u: s.squads[h[0]!]!.u, v: 8 * unit }, 0, [h[0]!])
  order(s, { g: 2, op: OP_SWEEP, u: p?.[0]?.u ?? 20 * unit, v: p?.[0]?.v ?? 8 * unit, ...(p?.[0] ? { formation: p[0].formation } : {}), only: [h[0]!] })
  go(s, 15); order(s, { op: OP_AUTO, only: [f[1]!] }); go(s, 10)
  assert.equal(s.log.dropped, 0)
  const log = parse(serialize(s.log.accepted)); assert.deepEqual(log, s.log.accepted)
  const again = createField(setup); while (again.tick < s.tick) stepField(again, log!.filter(i => i.tick === again.tick))
  assert.equal(hashField(again), hashField(s))
  for (const t of ['0,0,0,1,1@', '0,0,0,1,1@1@2', '0,0,0,1,1@1.!']) assert.equal(parse(t), null)
})

test('고르기: 덩어리를 누르면 그것만 · 한 번 더면 무리 전부 · Shift 는 더하고 뺀다 · 다 고르면 무리 전부와 같다', async () => {
  const { tapBlock, pickBlocks, pickedIds, onlyOf, inBox } = await import('../../src/field/pickmodel.ts'), { readField } = await import('../../src/field/viewRead.ts')
  const s = createField(battle()), m = readField(s), f = members(s, 0, 0).map(q => q.id), b = members(s, 0, 1).map(q => q.id)
  let ui = tapBlock(m, { sel: [3], only: undefined }, 0, f[1]!, false)
  assert.deepEqual(ui, { sel: [0], only: [f[1]] })
  assert.deepEqual(tapBlock(m, ui, 0, f[1]!, false), { sel: [0], only: undefined })
  ui = tapBlock(m, ui, 0, f[3]!, true); assert.deepEqual(onlyOf(m, ui, 0), [f[1], f[3]])
  ui = tapBlock(m, ui, 1, b[0]!, true); assert.deepEqual([ui.sel, onlyOf(m, ui, 0), onlyOf(m, ui, 1), onlyOf(m, ui, 2)], [[0, 1], [f[1], f[3]], [b[0]], undefined])
  ui = tapBlock(m, ui, 0, f[1]!, true); assert.deepEqual(onlyOf(m, ui, 0), [f[3]])
  assert.deepEqual(pickBlocks(m, [...f, ...b], false), { sel: [0, 1], only: undefined })
  assert.equal(pickedIds(m, { sel: [0, 3], only: undefined }).length, f.length)
  assert.deepEqual(inBox([{ x: 5, y: 5, reach: 2 }, { x: 50, y: 5, reach: 2 }], 0, 0, 10, 10).length, 1)
})

test('준비 화면: 덩어리마다 꽂은 명령은 서로 지우지 않고, 무리 전부에 내리면 하나로 바뀐다', async () => {
  const { mergePlan } = await import('../../src/field/input.ts'), o = (only?: number[]): FieldInput => ({ tick: 0, g: 0, op: OP_STANCE, u: STANCE_HOLD, v: 0, ...(only ? { only } : {}) })
  const two = mergePlan(mergePlan([], [o([0])]), [o([1])]); assert.equal(two.length, 2)
  assert.equal(mergePlan(two, [o([1])]).length, 2); assert.deepEqual(mergePlan(two, [o()]), [o()])
})
