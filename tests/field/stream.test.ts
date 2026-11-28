import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mixMap } from '../../src/field/map.ts'
import { FIELD_SEASONS } from '../../src/field/types.ts'
import { extendTerrain } from '../../src/field/viewTerrain.ts'
import { readField } from '../../src/field/viewRead.ts'
import { createField, stepField } from '../../src/field/sim.ts'
import { plainSetup } from '../../src/field/scenario.ts'
import { G_FORD, G_PLAIN, G_SHALLOW } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'
import { keepOnly } from './kit.ts'

test('네 철의 개울은 여울에서도 마른 틈 없이 위에서 아래까지 이어진다', () => {
  for (const season of FIELD_SEASONS) for (let seed = 1; seed <= 30; seed++) {
    const m = mixMap(seed, season)
    const wet = (g: number): boolean => g === 1 || g === 7 || g === 8
    let previous: number[] = []
    for (let v = 0; v < m.w; v++) {
      const row = Array.from({ length: m.u }, (_, u) => u).filter(u => wet(m.cells[u * m.w + v]!))
      assert.ok(row.length > 0, `${season} seed${seed} row${v}: 물줄기가 끊김`)
      if (v > 0) assert.ok(row.some(u => previous.includes(u)), `${season} seed${seed} row${v}: 인접 물줄기 단절`)
      previous = row
    }
    assert.ok(m.deco!.some(d => d.k.startsWith('step-')), '여울은 디딤돌로 구분한다')
  }
})

test('여울은 실제로 건널 수 있고 장마의 본 물살보다 빠르지만 평지보다 느리다', () => {
  const step = (ground: typeof G_FORD | typeof G_PLAIN | typeof G_SHALLOW): number => {
    const map = mixMap(7, 'summer'); map.cells.fill(ground)
    const s = createField({ ...plainSetup(7, 1200, true, map), mvp: true, season: 'summer' })
    const q = s.squads.find(q => q.side === 0 && q.grp === 'front')!
    keepOnly(s, [q]); s.heroes.length = 0
    const u = 30 * P.field.unit, v = 20 * P.field.unit
    Object.assign(q, {u, v, goal:{u:u + 10 * P.field.unit, v}, manual:1})
    stepField(s)
    return q.u - u
  }
  const ford = step(G_FORD), water = step(G_SHALLOW), plain = step(G_PLAIN)
  assert.ok(water > 0 && water < ford && ford < plain, JSON.stringify({water,ford,plain}))
})

test('그리기용 개울은 판 밖까지 이어지고 원본 지도와 판 안 좌표는 보존한다', () => {
  for (const season of FIELD_SEASONS) {
    const state = createField({ ...plainSetup(7, 1200, true, mixMap(7, season)), season })
    const m = readField(state)
    const before = m.cells.slice()
    const e = extendTerrain(m), pad = (e.mapW - m.mapW) / 2
    assert.ok(pad > 0)
    for (let u = 0; u < m.mapU; u++) for (let v = 0; v < m.mapW; v++) {
      assert.equal(e.cells[u * e.mapW + v + pad], m.cells[u * m.mapW + v])
    }
    for (const v of [0, e.mapW - 1]) assert.ok(Array.from({ length: e.mapU }, (_, u) => e.cells[u * e.mapW + v]).some(g => g === 1 || g === 7))
    assert.deepEqual(m.cells, before)
  }
})
