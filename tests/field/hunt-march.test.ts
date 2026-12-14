/** 형 12-14: 「적장수는 왜 우리아군이 공격을 안하냐」 · 「어택땅도 제대로 안먹히는거같음 … 위로 올라가는 전법이 어색함」 · 「동시에 사기 0 되면 무승부 아닌가?」 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createField, marchFormation, members, stepField } from '../../src/field/sim.ts'
import { hashField } from '../../src/field/state.ts'
import { parse, serialize } from '../../src/field/rec.ts'
import { openMap } from '../../src/field/map.ts'
import { HERO_DIR, OP_ATTACK, OP_MOVE, OP_SWEEP, TARGET_FLAGSHIP, type FieldInput, type LiveSetup, type LiveSide } from '../../src/field/types.ts'
import { groupsInBox } from '../../src/field/pickmodel.ts'
import { P } from '../../src/tune/params.ts'

const side = (f: number, b: number, h: number, player: boolean): LiveSide => ({ men: { front: f, bows: b, horse: h }, kinds: { spear: f, bow: b, horse: h }, F: 0, form: 0, morale: 700, hero: { id: player ? 'a' : 'b', mu: 50 }, player, seen: true }) as LiveSide
const battle = (map = openMap(), seed = 3): LiveSetup => ({ v: 1, key: 'd', seed, map, sides: [side(644, 434, 86, true), side(580, 290, 290, false)], mvp: true, night: false }) as LiveSetup
const unit = P.field.unit

for (const [g, name] of [[0, '앞줄'], [1, '활'], [2, '기병']] as const) test(`${name}에게 적장을 치라고 하면 쫓아가 친다`, () => {
  const s = createField(battle()), foe = s.heroes.find(h => h.side === 1)!
  // 적장을 병사들에게서 떼어 혼자 세운다
  for (const q of s.squads) if (q.side === 1) { q.u = s.map.u * unit - 2 * unit; q.sleep = 1e6 }
  foe.u = Math.round(s.map.u * unit * .55); foe.v = Math.round(s.map.w * unit * .3)
  stepField(s, [{ tick: 0, g, op: OP_ATTACK, u: TARGET_FLAGSHIP, v: 0 } as FieldInput])
  assert.equal(s.log.dropped, 0)
  assert.ok(members(s, 0, g).every(q => q.hunt === 1))
  const hp = foe.hp
  for (let i = 0; i < 40 * P.field.hz && foe.hp === hp && s.end === null; i++) { foe.manual = 1; foe.goal = null; stepField(s, []) }
  assert.ok(foe.hp < hp, '적장의 체력이 줄지 않는다')
})

test('위로 보낸 부대는 위를 보고 가로로 줄을 선다 · 앞으로 보낸 부대는 시작 줄 그대로', () => {
  const s = createField(battle()), qs = members(s, 0, 0), u = qs[0]!.u
  for (const q of s.squads) if (q.side === 1) q.sleep = 1e6
  assert.equal(marchFormation(s, [0], { u: u + 30 * unit, v: qs[1]!.v }, 0), null)
  const plan = marchFormation(s, [0], { u, v: 3 * unit }, 0)!
  assert.equal(HERO_DIR[plan[0]!.formation.dir]![1] < 0, true)
  for (const op of [OP_SWEEP, OP_MOVE]) {
    const w = createField(battle())
    for (const q of w.squads) if (q.side === 1) q.sleep = 1e6
    stepField(w, [{ tick: 0, g: 0, op, u: plan[0]!.u, v: Math.max(plan[0]!.v, 8 * unit), formation: plan[0]!.formation } as FieldInput])
    assert.equal(w.log.dropped, 0)
    for (let i = 0; i < 60 * P.field.hz; i++) stepField(w, [])
    const row = members(w, 0, 0).filter(q => q.men > 0)
    const spanU = Math.max(...row.map(q => q.u)) - Math.min(...row.map(q => q.u)), spanV = Math.max(...row.map(q => q.v)) - Math.min(...row.map(q => q.v))
    assert.ok(spanU > spanV, `${op}: 가로 ${spanU} 세로 ${spanV}`)
    assert.ok(row.every(q => HERO_DIR[q.face]![1] < 0), '위를 안 본다')
  }
})

test('네모에 닿은 무리만 고른다', () => {
  const cands = [{ g: 0, x: 100, y: 100, reach: 20 }, { g: 1, x: 200, y: 100, reach: 20 }, { g: 3, x: 150, y: 300, reach: 0 }] as const
  assert.deepEqual(groupsInBox(cands, 140, 140, 80, 80), [0])
  assert.deepEqual(groupsInBox(cands, 90, 90, 210, 310), [0, 1, 3])
  assert.deepEqual(groupsInBox(cands, 0, 0, 10, 10), [])
})

test('다 무너지기 전에 두 편이 모두 무너지면 비긴다', () => {
  const s = createField(battle())
  s.breakTick[1] = s.tick; s.breakWhy[1] = 2
  s.breakTick[0] = s.tick + 3; s.breakWhy[0] = 2
  while (s.end === null && s.tick < 30 * P.field.hz) stepField(s, [])
  assert.equal(s.winner, -1)
  assert.equal(s.end, 'morale')
})

test('받아들인 명령은 무엇이든 기록에서 다시 읽히고 같은 판이 된다 (공격 이동의 줄 모양이 빠져 전투 결과가 거부될 뻔했다 · 12-14)', () => {
  const setup = battle(), s = createField(setup), u = members(s, 0, 0)[0]!.u
  const plan = marchFormation(s, [0, 1], { u, v: 10 * unit }, 0)!
  stepField(s, plan.map(p => ({ tick: 0, op: OP_SWEEP, ...p }) as FieldInput))
  for (let i = 0; i < 20 * P.field.hz; i++) stepField(s, [])
  stepField(s, plan.map(p => ({ tick: s.tick, op: OP_MOVE, ...p }) as FieldInput))
  stepField(s, [{ tick: s.tick, g: 2, op: OP_ATTACK, u: TARGET_FLAGSHIP, v: 0 } as FieldInput])
  for (let i = 0; i < 20 * P.field.hz; i++) stepField(s, [])
  assert.equal(s.log.dropped, 0)
  assert.ok(s.log.accepted.some(i => i.op === OP_SWEEP && i.formation))
  const log = parse(serialize(s.log.accepted))
  assert.deepEqual(log, s.log.accepted)
  const again = createField(setup)
  while (again.tick < s.tick) stepField(again, log!.filter(i => i.tick === again.tick))
  assert.equal(hashField(again), hashField(s))
})
