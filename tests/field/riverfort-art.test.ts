import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldMapForSite, fortMap } from '../../src/field/map.ts'
import { G_HIGH, G_PLAIN, OP_AIM } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'
import { plainSetup } from '../../src/field/scenario.ts'
import { createField, stepField } from '../../src/field/sim.ts'
import { keepOnly } from './kit.ts'
import { readField } from '../../src/field/viewRead.ts'
import { fieldBowDistance } from '../../src/field/bowRange.ts'

test('낮은 강변에서 고원으로 올라가는 구간 안의 사거리가 칸 경계 양쪽에서 연속으로 변한다', () => {
  const s = createField({ ...plainSetup(7, 1200, false), mvp: true })
  const unit = P.field.unit, edge = 70, v = 30 * unit
  for (let x = edge; x < s.map.u; x++) s.map.cells.fill(G_HIGH, x * s.map.w, (x + 1) * s.map.w)
  for (const fromX of [44, 96]) {
    const from = {u: fromX * unit, v}
    const radius = (u: number) => fieldBowDistance(s, from, {u, v}, true)
    for (let u = (edge - 3) * unit; u <= (edge + 3) * unit; u++) {
      assert.ok(radius(u) <= radius(u - 1))
      assert.ok(radius(u - 1) - radius(u) < 8, '한 시뮬 단위에서 사거리가 뛰지 않는다')
    }
    const left = radius((edge - 4) * unit), right = radius((edge + 4) * unit)
    assert.ok(radius(edge * unit) < left && radius(edge * unit) > right)
  }
})

test('공수 모두 실물 도하 칸을 그리며 토루·겨울의 고유 지형은 보존한다', () => {
  for (const defender of [0, 1] as const) {
    const map = fortMap(defender, true, true, true)
    const setup = { ...plainSetup(7, 1200, true, map), mvp: true }
    const battle = createField(setup)
    assert.deepEqual(readField(battle).riverFort?.fords, map.river?.fords)
    assert.equal(readField(createField({ ...setup, season: 'winter' })).riverFort, undefined)
    const earthwork = fortMap(defender, true, true, true, true)
    const fort = readField(createField({ ...setup, map: earthwork })).paintedFort
    assert.equal(fort?.earth, true)
    assert.equal(fort?.hill, undefined)
    const direction = defender === 1 ? 1 : -1, v = earthwork.fort!.v0 + 2, wall = earthwork.fort!.wall
    assert.equal(earthwork.cells[(wall + direction * 2) * earthwork.w + v], G_HIGH)
    assert.equal(earthwork.cells[(wall + direction * (P.field.earthCrestCells + 1)) * earthwork.w + v], G_PLAIN)
    const hill = fieldMapForSite({ kind:'capital', tags:['high','palisade'] }, {kind:'ford',tags:[]}, defender)!
    assert.ok(hill.fort?.hill && !hill.fort.earth && hill.river)
    assert.equal(hill.cells[(wall + direction * (P.field.earthCrestCells + 1)) * hill.w + v], G_HIGH)
  }
})

test('공격·수비 궁병 모두 실제 둑마루에 오른 경우에만 사거리 증가', () => {
  const reach = (side: 0 | 1, crest: boolean): number => {
    const map = fortMap(1, true, true, true, true)
    const s = createField({ ...plainSetup(7,1200,true,map), mvp:true })
    const bow = s.squads.find(q => q.grp === 'bows' && q.side === side)!
    const foe = s.squads.find(q => q.grp === 'front' && q.side !== side)!
    keepOnly(s,[bow,foe])
    Object.assign(bow,{u:(map.fort!.wall + (crest ? 2 : 9)) * P.field.unit,v:12 * P.field.unit,manual:1,goal:null})
    Object.assign(foe,{u:4 * P.field.unit,v:2 * P.field.unit,manual:1,goal:null})
    stepField(s)
    return bow.reach
  }
  for (const side of [0,1] as const) assert.ok(reach(side,true) > reach(side,false))
  assert.equal(reach(0,true),reach(1,true))
})

test('평지의 24칸 표적은 화살비 명령으로만 피해를 입고 32칸 표적은 닿지 않는다', () => {
  function damage(distance: number, volley: boolean): number {
    const s = createField({ ...plainSetup(7, 1200, false), mvp: true })
    const bow = s.squads.find(q => q.side === 0 && q.grp === 'bows')!
    const foe = s.squads.find(q => q.side === 1 && q.grp === 'front')!
    keepOnly(s, [bow, foe])
    const unit = P.field.unit
    Object.assign(bow, { u: 40*unit, v: 32*unit, manual: 1, goal: null })
    Object.assign(foe, { u: (40+distance)*unit, v: bow.v, manual: 1, goal: null })
    const hp = foe.hp
    stepField(s, volley ? [{tick:s.tick, g:1, op:OP_AIM, u:foe.u, v:foe.v}] : [])
    return hp - foe.hp
  }
  assert.equal(damage(24,false),0)
  assert.ok(damage(24,true)>0)
  assert.equal(damage(32,true),0)
})

test('두 지점의 높이 차로만 일반 활과 지정 화살비가 더 멀거나 짧아진다', () => {
  function hits(highShooter: boolean, highTarget: boolean, distance: number, volley: boolean, mvp: boolean) {
    const s = createField({ ...plainSetup(7, 1200, false), mvp })
    const bow = s.squads.find(q => q.side === 0 && q.grp === 'bows')!
    const foe = s.squads.find(q => q.side === 1 && q.grp === 'front')!
    keepOnly(s, [bow, foe])
    const unit = P.field.unit
    Object.assign(bow, { u: 40 * unit, v: 32 * unit, manual: 1, goal: null })
    Object.assign(foe, { u: (40 + distance) * unit, v: bow.v, manual: 1, goal: null })
    // Each endpoint is on level ground, clear of the intervening slope.
    for (const [x, high] of [[40, highShooter], [40 + distance, highTarget]] as const) {
      for (let u = x - 3; u <= x + 3; u++) {
        s.map.cells.fill(high ? G_HIGH : G_PLAIN, u * s.map.w + 29, u * s.map.w + 36)
      }
    }
    const hp = foe.hp
    stepField(s, volley ? [{tick:s.tick, g:1, op:OP_AIM, u:foe.u, v:foe.v}] : [])
    return foe.hp < hp
  }
  for (const mvp of [false, true]) for (const volley of [false, true]) {
    const base = volley ? 28 : 14
    assert.equal(hits(true, false, base + 2, volley, mvp), true)
    assert.equal(hits(true, true, base + 2, volley, mvp), false)
    assert.equal(hits(true, true, base, volley, mvp), true)
    assert.equal(hits(false, false, base, volley, mvp), true)
    assert.equal(hits(false, true, base, volley, mvp), false)
    assert.equal(hits(false, true, Math.floor(base * .85), volley, mvp), true)
  }
})
