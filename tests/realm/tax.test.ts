/**
 * 고을 세율 (형 12-15 · 문명의 생산력 · docs/realm/study/civ-rim/40-town-power.md)
 *  - 가볍게: 가을걷이 덜 · 집이 빨리 는다 / 무겁게: 가을걷이 더 · 집이 덜 는다
 *  - 남의 고을에는 못 매긴다 · 보통(1)을 고르면 값이 지워진다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { fieldMul, hhGrowth } from '../../src/realm/economy.ts'
import { advance } from '../../src/realm/season.ts'
import type { Order } from '../../src/realm/types.ts'

const tax = (node: string, level: 0 | 1 | 2, faction = 'us'): Order => ({ kind: 'tax', faction, node, level })

describe('고을 세율', () => {
  it('명령이 걸리고, 보통을 고르면 지워진다', () => {
    const r = byeonhanMini(1)
    const heavy = advance(r, [tax('our-north', 2)]).next
    assert.equal(heavy.nodes['our-north']!.tax, 2)
    const back = advance(heavy, [tax('our-north', 1)]).next
    assert.equal(back.nodes['our-north']!.tax, undefined)
  })

  it('무거우면 가을걷이 배수가 오르고 집이 덜 는다 · 가벼우면 반대', () => {
    const r = byeonhanMini(1)
    const base = fieldMul(r, 'our-north'), grow = hhGrowth(r, 'our-north').per
    r.nodes['our-north']!.tax = 2
    assert.ok(fieldMul(r, 'our-north') > base)
    assert.ok(hhGrowth(r, 'our-north').per <= grow)
    assert.ok(hhGrowth(r, 'our-north').why.includes('taxHeavy'))
    r.nodes['our-north']!.tax = 0
    assert.ok(fieldMul(r, 'our-north') < base)
    assert.ok(hhGrowth(r, 'our-north').per >= grow)
  })

  it('남의 고을에는 못 매긴다', () => {
    const r = byeonhanMini(1)
    const other = Object.values(r.nodes).find((n) => n.owner !== null && n.owner !== 'us' && n.kind !== 'sodo' && n.kind !== 'wild')!
    const next = advance(r, [tax(other.id, 2)]).next
    assert.equal(next.nodes[other.id]!.tax, undefined)
  })

  it('한 해를 돌리면 무거운 고을이 곡식을 더 · 집은 덜 (같은 판에서 견줌)', () => {
    const run = (lv: 0 | 1 | 2): { grain: number; hh: number } => {
      let r = byeonhanMini(1)
      r = advance(r, [tax('our-north', lv)]).next
      for (let i = 0; i < 12; i++) r = advance(r, []).next
      return { grain: r.stock['us']!.grain, hh: r.nodes['our-north']!.hh }
    }
    const light = run(0), mid = run(1), heavy = run(2)
    assert.ok(heavy.grain > mid.grain && mid.grain > light.grain, `곡식 ${light.grain} ${mid.grain} ${heavy.grain}`)
    assert.ok(light.hh >= mid.hh && mid.hh >= heavy.hh, `집 ${light.hh} ${mid.hh} ${heavy.hh}`)
  })
})
