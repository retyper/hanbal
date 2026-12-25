/** 「다음 일까지」의 멈춤 · 자유 판의 첫 손님과 유예 (형 12-25) */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { aiOrders, spared } from '../../src/realm/ai.ts'
import { callerOf } from '../../src/realm/caller.ts'
import { graceOf } from '../../src/realm/grace.ts'
import { isSeasonStart, perSeason } from '../../src/realm/calendar.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { ourFight, stopOf } from '../../src/realm/nextstop.ts'
import { advance } from '../../src/realm/season.ts'
import { threatsTo } from '../../src/realm/warn.ts'
import { visibleNodes } from '../../src/ui/realm/mapview.ts'
import { P } from '../../src/tune/params.ts'
import type { Realm } from '../../src/realm/types.ts'

const me = 'guya'
const see = (r: Realm) => { const v = visibleNodes(r, me); return (n: string): boolean => v.has(n) }

describe('다음 일까지 — 어느 달에 멈추나', () => {
  it('묻는 것은 판을 고치지 않는다 — 물으며 넘긴 판과 그냥 넘긴 판이 같다', () => {
    let a = startRegion('yeongnam', 3, me), b = startRegion('yeongnam', 3, me)
    for (let i = 0; i < 30 && a.outcome === null; i++) {
      const x = advance(a, aiOrders(a))
      stopOf(a, x.next, x.report.lines, me, see(x.next))
      a = x.next
      b = advance(b, aiOrders(b)).next
    }
    assert.deepEqual(a, b)
  })

  it('카드 · 청 · 싸움 · 예고된 적 · 철이 바뀌는 달은 하나도 지나치지 않는다', () => {
    let stops = 0, months = 0
    for (let seed = 1; seed <= 6; seed++) {
      let r = startRegion('yeongnam', seed, me)
      for (let i = 0; i < 36 && r.outcome === null; i++) {
        const { next, report } = advance(r, aiOrders(r))
        const s = stopOf(r, next, report.lines, me, see(next))
        const must = next.outcome !== null || next.card != null && next.card.season === next.season || (next.asks ?? []).some((x) => x.to === me)
          || report.lines.some((l) => ourFight(l, me)) || threatsTo(next, me, see(next)).length > 0 || isSeasonStart(next)
        if (must) assert.notEqual(s, null, `시드 ${seed} · ${i + 1}달`)
        if (s !== null) stops++
        months++
        r = next
      }
    }
    assert.ok(stops < months * 0.75, `넘어갈 달이 있어야 한다: ${stops}/${months}`)
  })
})

describe('자유 판의 첫 손님', () => {
  it('가장 가까운 이웃의 군대가 아홉 달 안에 우리 땅 앞에 보인다 · 유예 동안 우리 땅엔 안 든다 · 도읍은 첫 해에 안 친다', () => {
    let came = 0
    for (let seed = 1; seed <= 8; seed++) {
      let r = startRegion('yeongnam', seed, me)
      assert.notEqual(callerOf(r), null)
      const cap = r.factions[me]!.capital
      for (let i = 0; i < 9; i++) r = advance(r, aiOrders(r)).next
      const near = new Set(Object.values(r.edges).flatMap((e) => (e.a === cap ? [e.b] : e.b === cap ? [e.a] : [])))
      if (Object.values(r.armies).some((a) => a.faction !== me && near.has(a.at))) came++
      assert.equal(r.nodes[cap]!.owner, me)
      const foe = callerOf(r) ?? Object.keys(r.factions).find((f) => f !== me)!
      r.provoked = [foe]
      r.season = P.realm.aiCapGrace * perSeason(r) - 1
      assert.equal(spared(r, foe, cap), true, '먼저 쳤어도 첫 해엔 도읍을 치지 않는다')
      r.season = P.realm.aiCapGrace * perSeason(r)
      assert.equal(spared(r, foe, cap), false)
    }
    assert.ok(came >= 6, `찾아온 판 ${came}/8`)
  })

  it('쉬움은 유예가 더 길고, 이야기 판과 배우는 판에는 첫 손님이 없다', () => {
    const r = startRegion('yeongnam', 1, me)
    assert.equal(graceOf(r), P.realm.aiGraceFree)
    assert.equal(graceOf({ ...r, tier: 0 }), P.realm.aiGraceFree + P.realm.aiGraceEasyAdd)
    const g = startRegion('gujibong', 1, 'garak')
    assert.equal(graceOf(g), P.realm.aiGrace)
    assert.equal(callerOf(g), null)
    assert.equal(callerOf(startRegion('mahan', 1, 'baekje')), null)
  })
})
