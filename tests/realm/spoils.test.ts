/**
 * 전리품 (형 12-24: 「전투 이기거나 적 마을 차지하면 획득하는 게 전혀 없음. 국고가 채워지지도 않음. 그 마을 식량이나 이런 건 우리가 챙겨져야」)
 *
 *  - 고을을 차지하면 진 나라 곳간에서 그 고을 몫이 이긴 나라 곳간으로 옮겨진다 (만들어지지 않는다 · 옮겨진다)
 *  - 도읍이 아닌 고을 하나로 spoilsCap 넘게 거두지 않는다
 *  - 싸움 줄에는 앞뒤 사람 수가 남는다 (결과 화면의 격파 수)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { baggageSpoils, stockOf, takeSpoils } from '../../src/realm/economy.ts'
import { advance } from '../../src/realm/season.ts'
import { P } from '../../src/tune/params.ts'
import type { ReportLine } from '../../src/realm/types.ts'

type Spoils = Extract<ReportLine, { kind: 'spoils' }>
type Battle = Extract<ReportLine, { kind: 'battle' }>

describe('전리품', () => {
  it('고을을 차지한 판 — 곳간 몫이 진 나라에서 이긴 나라로 옮겨지고 보고에 남는다', () => {
    let found = 0
    for (let s = 1; s < 200 && found < 3; s++) {
      const r = byeonhanMini(s)
      const me = r.armies['a-us']!.faction
      const { next, report } = advance(r, [{ kind: 'march', army: 'a-us', edge: 'e03', ambush: false }])
      const take = report.lines.find((l) => l.kind === 'take' && l.faction === me)
      if (take === undefined) continue
      const sp = report.lines.filter((l): l is Spoils => l.kind === 'spoils' && l.faction === me && l.how === 'take')
      assert.equal(sp.length, 1, `시드 ${s}: 차지했는데 전리품 줄이 없다`)
      assert.ok(sp[0]!.grain > 0, `시드 ${s}: 곡식을 거두지 못했다`)
      assert.ok(next.stock[me]!.grain >= sp[0]!.grain, '거둔 곡식이 곳간에 들었다')
      const b = report.lines.find((l): l is Battle => l.kind === 'battle')
      if (b !== undefined) {
        assert.ok(b.men !== undefined && b.men.a0 > 0 && b.men.a1 <= b.men.a0 && b.men.d1 <= b.men.d0, '싸움 줄에 앞뒤 사람 수')
        assert.ok(report.lines.indexOf(sp[0]!) > report.lines.indexOf(b), '전리품 줄은 싸움 줄 뒤')
      }
      found++
    }
    assert.ok(found > 0, '고을을 차지한 시드가 없다')
  })

  it('만들어 내지 않는다 — 두 나라 곳간의 합은 그대로 · 한도를 넘지 않는다', () => {
    const r = byeonhanMini(1)
    const me = r.armies['a-us']!.faction
    const node = Object.values(r.nodes).find((n) => n.owner !== null && n.owner !== me && r.factions[n.owner]!.capital !== n.id)!
    const foe = node.owner!
    stockOf(r, foe).grain = 1000
    stockOf(r, foe).iron = 200
    const g0 = stockOf(r, me).grain + 1000, i0 = stockOf(r, me).iron + 200
    const lines: ReportLine[] = []
    takeSpoils(r, me, foe, node.id, lines)
    assert.equal(stockOf(r, me).grain + stockOf(r, foe).grain, g0)
    assert.equal(stockOf(r, me).iron + stockOf(r, foe).iron, i0)
    const sp = lines[0] as Spoils
    assert.ok(sp.grain > 0 && sp.grain <= 1000 * P.realm.spoilsCap, `한 고을 몫 ${sp.grain}`)
  })

  it('도읍은 크게 · 열세로 이기면 더', () => {
    const grab = (underdog: boolean): number => {
      const r = byeonhanMini(1)
      const me = r.armies['a-us']!.faction
      const foe = Object.keys(r.factions).find((f) => f !== me)!
      stockOf(r, foe).grain = 1000
      const lines: ReportLine[] = []
      takeSpoils(r, me, foe, r.factions[foe]!.capital, lines, underdog)
      return (lines[0] as Spoils).grain
    }
    assert.equal(grab(false), Math.floor(1000 * P.realm.spoilsCapital))
    assert.ok(grab(true) > grab(false))
  })

  it('물러난 적의 군량 — 지고 온 만큼에서만 · 진 군대의 군량은 준다', () => {
    const r = byeonhanMini(1)
    const me = r.armies['a-us']!.faction
    const foeArmy = Object.values(r.armies).find((a) => a.faction !== me)!
    foeArmy.food = 3
    foeArmy.foodValue = 90
    const g0 = stockOf(r, me).grain
    const lines: ReportLine[] = []
    baggageSpoils(r, me, [foeArmy], foeArmy.at, lines)
    const got = Math.floor(90 * P.realm.spoilsBaggage)
    assert.equal(stockOf(r, me).grain, g0 + got)
    assert.equal(foeArmy.foodValue, 90 - got)
    assert.ok((foeArmy.food ?? 0) < 3)
    // 군량이 없는 군대는 내놓을 것이 없다
    const none: ReportLine[] = []
    baggageSpoils(r, me, [{ ...foeArmy, food: 0, foodValue: 0 }], foeArmy.at, none)
    assert.equal(none.length, 0)
  })
})

describe('싸움 결과 판의 셈 (ui/realm/battletally.tallyOf)', () => {
  it('고을을 차지한 판 — 격파 · 전리품 · 종합 평가가 나오고 국고의 끝 값은 실제 곳간과 같다', async () => {
    const { tallyOf } = await import('../../src/ui/realm/battletally.ts')
    let found = 0
    for (let s = 1; s < 200 && found < 3; s++) {
      const r = byeonhanMini(s)
      const me = r.armies['a-us']!.faction
      const { next, report } = advance(r, [{ kind: 'march', army: 'a-us', edge: 'e03', ambush: false }])
      const b = report.lines.find((l): l is Battle => l.kind === 'battle')
      if (b === undefined || !report.lines.some((l) => l.kind === 'take' && l.faction === me)) continue
      const ts = tallyOf(r, next, report.lines, me)
      assert.equal(ts.length, 1)
      const T = ts[0]!
      assert.equal(T.good, true)
      assert.ok(T.rank !== null, '이긴 판은 평가가 있다')
      const ids = T.rows.map((x) => x.id)
      for (const want of ['kills', 'lost', 'take', 'grain'] as const) assert.ok(ids.includes(want), `시드 ${s}: ${want} 줄이 없다 (${ids.join(',')})`)
      const gained = report.lines.filter((l): l is Spoils => l.kind === 'spoils' && l.faction === me).reduce((n, l) => n + l.grain, 0)
      assert.equal(T.grain[1], Math.round(next.stock[me]!.grain))
      assert.equal(T.grain[1] - T.grain[0], gained)
      assert.equal(T.hero, r.armies['a-us']!.hero ?? undefined)
      found++
    }
    assert.ok(found > 0)
  })

  it('우리가 끼지 않은 싸움 · 비긴 판은 뺀다', async () => {
    const { tallyOf } = await import('../../src/ui/realm/battletally.ts')
    const r = byeonhanMini(1)
    const { next, report } = advance(r, [{ kind: 'march', army: 'a-us', edge: 'e03', ambush: false }])
    assert.equal(tallyOf(r, next, report.lines, 'nobody').length, 0)
  })
})
