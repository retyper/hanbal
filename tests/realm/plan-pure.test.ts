/**
 * 미리 해 보는 셈(planned)과 다른 나라의 셈(aiOrders)은 진짜 판을 고치지 않는다 (12-27)
 *
 * 관계 칸을 사본과 같이 쓰면서 답하지 않은 사건 카드까지 치러, 명령을 바꿀 때마다 · 달을 넘길 때마다 이웃의 호감이 8~60 씩 달라졌다.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { aiOrders, decide } from '../../src/realm/ai.ts'
import { afterChoices, freshTake } from '../../src/realm/aftertake.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { advance, planned } from '../../src/realm/season.ts'
import type { Order } from '../../src/realm/types.ts'

describe('미리 해 보기는 판을 고치지 않는다', () => {
  it('카드가 온 달에도 · 고을을 차지한 달에도 판이 그대로다', () => {
    let cards = 0, takes = 0
    for (const seed of [1, 8]) {
      let r = startRegion('yeongnam', seed, 'saro')
      for (let m = 0; m < 60 && r.outcome == null; m++) {
        const was = JSON.stringify(r)
        const ai = aiOrders(r)
        assert.equal(JSON.stringify(r), was, `씨앗 ${seed} · ${m}달: 다른 나라의 셈이 판을 고쳤다 (카드 ${r.card?.kind ?? '없음'})`)
        const mine = decide(r, 'saro', 'planner')
        const p = planned(r, mine)
        assert.equal(JSON.stringify(r), was, `씨앗 ${seed} · ${m}달: 미리 해 보기가 판을 고쳤다 (카드 ${r.card?.kind ?? '없음'})`)
        if (r.card != null) { cards++; assert.equal(JSON.stringify(planned(r, []).stock['saro']), JSON.stringify(r.stock['saro']), '답하지 않은 카드의 값은 곳간에서 미리 빠지지 않는다') }
        assert.ok(p !== r)
        for (const n of Object.values(r.nodes)) if (freshTake(r, 'saro', n.id)) for (const fx of afterChoices(r, 'saro', n.id, [])) {
          takes++
          const o: Order = { kind: 'after', faction: 'saro', node: n.id, what: fx.what }
          planned(r, [o])
          assert.equal(JSON.stringify(r), was, `씨앗 ${seed} · ${m}달: 차지한 뒤 고르기(${fx.what})를 미리 해 보다 판을 고쳤다`)
        }
        r = advance(r, [...mine, ...ai]).next
      }
    }
    assert.ok(cards >= 10 && takes >= 2, `카드 ${cards} · 차지 ${takes}`)
  })
})
