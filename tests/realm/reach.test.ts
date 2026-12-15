/** 나라 카드의 지름길 (realm/reach.ts · civ-rim/30 가8) */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { reachOf } from '../../src/realm/reach.ts'

describe('지름길', () => {
  it('쥔 것은 0 · 아니면 길 수 · 같은 판이면 같은 값', () => {
    const r = byeonhanMini(1)
    const a = reachOf(r, 'us'), b = reachOf(byeonhanMini(1), 'us')
    assert.deepEqual(a, b)
    for (const v of [a.iron, a.port, a.sodo]) assert.ok(v === null || (Number.isInteger(v) && v >= 0))
    const mine = Object.values(r.nodes).find((n) => n.kind === 'ironMine')
    if (mine) { mine.owner = 'us'; assert.equal(reachOf(r, 'us').iron, 0) }
  })
  it('땅이 없는 나라는 다 null', () => {
    const r = byeonhanMini(1)
    assert.deepEqual(reachOf(r, 'nobody'), { iron: null, port: null, sodo: null })
  })
})
