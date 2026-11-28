import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mvpSetup, plainSetup } from '../../src/field/scenario.ts'
import { elevationAt } from '../../src/field/bowRange.ts'
import { P } from '../../src/tune/params.ts'
import { createField, stepField, wingOf } from '../../src/field/sim.ts'
import { G_HIGH, HIT_BLOCKED, OP_ATTACK } from '../../src/field/types.ts'
import { readField } from '../../src/field/viewRead.ts'
import { keepOnly, pick, place, U } from './kit.ts'

function ride(slope: 'flat' | 'down' | 'up', pikes = false) {
  const setup = plainSetup(7, 1200)
  const s = createField({ ...setup, mvp: true, sides: [setup.sides[0], { ...setup.sides[1], player: true }] })
  for (let x = 0; x < s.map.u; x++) {
    if (slope === 'down' && x < 48 || slope === 'up' && x >= 48) s.map.cells.fill(G_HIGH, x * s.map.w, (x + 1) * s.map.w)
  }
  const q = pick(s, 0, 'horse'), target = pick(s, 1, pikes ? 'front' : 'bows')
  keepOnly(s, [q, target]); place(q, 40, 30, 150); place(target, 56, 30, 150)
  if (pikes) target.kind = 'pike'
  const g = wingOf(s, q) === 0 ? 2 : 4
  let speed = 0, firstHp = 0, firstShove = 0, firstShock = 0, flashes = 0, blocked = false, hitTick = -1
  while (s.tick < 65 && !s.end) {
    const before = q.u, hp = target.hp, shock = target.shock
    stepField(s, s.tick === 0 ? [{tick: 0, g, op: OP_ATTACK, u: target.id, v: 0}] : [])
    if (before >= U(51) && before < U(53)) speed = Math.max(speed, q.u - before)
    const impact = readField(s).events.find(e => e.kind === 'impact' && e.id === q.id)
    if (impact?.downhill) flashes++
    if (impact && hitTick < 0) {
      hitTick = s.tick; firstHp = hp - target.hp; firstShock = target.shock - shock
      firstShove = target.shoveU; blocked = impact.how === HIT_BLOCKED
    }
  }
  assert.ok(hitTick > 0, `${slope} 돌격이 실제로 충돌`)
  return { speed, firstHp, firstShove, firstShock, flashes, blocked, hitTick }
}

test('기병 공격 명령은 내리막을 지나 평지에서도 더 빠르며, 오르막은 감속한다', t => {
  const flat = ride('flat'), down = ride('down'), up = ride('up')
  assert.ok(down.speed > flat.speed && flat.speed > up.speed, JSON.stringify({ down, flat, up }))
  assert.ok(down.hitTick < flat.hitTick && up.hitTick > flat.hitTick)
  t.diagnostic(JSON.stringify({down, flat, up}))
})

test('실험실에서 지정한 5초 원군은 구원 컷 없이 합류해 실제 내리막 충돌을 낸다', () => {
  const setup = mvpSetup(4, 1200)
  const s = createField({...setup, reinf: [{kind: 'horse', men: 300, sec: 5, callSec: 15, edge: 1}, null]})
  const first = s.squads.length, entry = s.reinf![0]!
  assert.ok(elevationAt(s.map.cells, s.map.w, entry.u, entry.v) >= 750)
  let arrival = -1, contact = -1
  while (s.tick < 15 * P.field.hz && !s.end && contact < 0) {
    stepField(s)
    for (const e of readField(s).events) {
      if (e.kind === 'reinf') {
        assert.equal(e.how, 0)
        arrival = s.tick - 1
      }
      if (e.kind === 'impact' && e.downhill && e.id >= first && s.squads[e.to]?.side === 1) contact = s.tick - 1
    }
  }
  assert.equal(arrival, 5 * P.field.hz); assert.ok(contact > arrival)
})

test('내리막 기병의 첫 충돌만 추가 피해·밀림·사기 충격을 주며 창 방진이 막는다', () => {
  const down = ride('down'), flat = ride('flat'), pikes = ride('down', true)
  assert.equal(down.flashes, 1); assert.equal(flat.flashes, 0)
  assert.ok(down.firstHp > flat.firstHp && down.firstShove > flat.firstShove && down.firstShock > flat.firstShock, JSON.stringify({ down, flat }))
  assert.ok(pikes.blocked); assert.equal(pikes.flashes, 0)
})
