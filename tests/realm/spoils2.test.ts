/**
 * 전리품 셈의 구멍 넷 (12-25 봇 측정 · 독립 검수) — 값(spoils* 상수)은 그대로, 셈만 고쳤다.
 *
 *  a. 군량을 뺏겨도 다 뺏긴 것이 아니면 한 달치는 남는다 (1달치 × 0.5 가 0 이 되어 진 군대가 그 자리에서 굶었다)
 *  b. 도읍이 아닌 고을은 열세로 이겨도 spoilsCap 을 넘지 않는다 (한도가 열세 곱 앞에 걸려 있었다)
 *  c. 닿기 전에 싸움이 끝난 원군은 군량을 뺏기지 않는다 (도망병이 0 인 것과 같게)
 *  d. 들판 싸움 줄의 끝 사람 수는 물러나기 앞의 수다 (도망병이 격파에 들지 않고 · 항복병이 붙어 처음보다 커지지 않는다)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { baggageSpoils, hhOf, stockOf, takeSpoils } from '../../src/realm/economy.ts'
import { advance, marchSeasons, otherEnd, seasonOf } from '../../src/realm/season.ts'
import { PEOPLE_SCALE as S } from '../../src/realm/migrate.ts'
import { P } from '../../src/tune/params.ts'
import type { Army, Realm, ReportLine } from '../../src/realm/types.ts'

type Spoils = Extract<ReportLine, { kind: 'spoils' }>
type Battle = Extract<ReportLine, { kind: 'battle' }>
type Scatter = Extract<ReportLine, { kind: 'scatter' }>

const men = (a: Army | undefined): number => a === undefined ? 0 : Object.values(a.mix).reduce((s: number, v) => s + (v ?? 0), 0)

describe('전리품 셈의 구멍 (12-25)', () => {
  it('a. 군량 한 달치를 지고 온 군대 — 절반을 뺏겨도 한 달치는 남는다', () => {
    const r = byeonhanMini(1)
    const me = r.armies['a-us']!.faction
    const foe = Object.values(r.armies).find((a) => a.faction !== me)!
    foe.food = 1
    foe.foodValue = 30
    const lines: ReportLine[] = []
    baggageSpoils(r, me, [foe], foe.at, lines)
    const got = Math.floor(30 * P.realm.spoilsBaggage)
    assert.ok(got > 0 && got < 30, '절반만 뺏는 값이어야 이 시험이 뜻이 있다')
    assert.equal((lines[0] as Spoils).grain, got)
    assert.equal(foe.foodValue, 30 - got, '남은 값은 그대로 지고 있다')
    assert.equal(foe.food, 1, '남은 값이 있는데 군량이 0 달이 되면 안 된다')
  })

  it('b. 도읍이 아닌 고을 — 열세로 이겨도 진 나라 곳간의 spoilsCap 을 넘지 않는다', () => {
    const grab = (underdog: boolean): number => {
      const r = byeonhanMini(1)
      const me = r.armies['a-us']!.faction
      const foe = Object.keys(r.factions).find((f) => f !== me && Object.values(r.nodes).filter((n) => n.owner === f).length > 1)!
      const cap = r.factions[foe]!.capital
      const n = Object.values(r.nodes).find((x) => x.owner === foe && x.id !== cap)!
      // 그 고을이 나라의 거의 전부 — 가호 몫 × spoilsShare 가 한도를 넘게
      n.hh = hhOf(r, foe) * 20
      delete n.localGrain
      stockOf(r, foe).grain = 1000
      stockOf(r, foe).iron = 0
      const lines: ReportLine[] = []
      takeSpoils(r, me, foe, n.id, lines, underdog)
      return (lines[0] as Spoils).grain
    }
    assert.ok(P.realm.spoilsShare > P.realm.spoilsCap, '가호 몫이 한도를 넘는 값이어야 이 시험이 뜻이 있다')
    assert.equal(grab(false), Math.floor(1000 * P.realm.spoilsCap))
    assert.equal(grab(true), Math.floor(1000 * P.realm.spoilsCap), '열세 덤은 한도 안에서만')
  })

  it('c. 닿기 전에 싸움이 끝난 원군은 군량을 뺏기지 않는다', () => {
    const keep = P.realm.reliefRound
    P.realm.reliefRound = 6
    let found = 0
    try {
      for (let seed = 1; seed <= 30 && found < 3; seed++) {
        const r: Realm = byeonhanMini(seed)
        const cap = 'anya-cap'
        const way = Object.values(r.edges).find((e) => otherEnd(e, cap) !== null && marchSeasons(e.kind, seasonOf(r)) === 1)
        const main = Object.values(r.armies).find((a) => a.faction === r.player && a.hero !== null)
        if (way === undefined || main === undefined) continue
        main.at = otherEnd(way, cap)!
        main.mix = { spear: 3000 * S }
        main.march = null
        r.nodes[main.at]!.owner = r.player
        for (const a of Object.values(r.armies)) if (a.id !== main.id && a.at === main.at) a.at = cap
        const stood = Object.values(r.armies).find((a) => a.at === cap && a.faction !== r.player)
        if (stood === undefined) continue
        stood.mix = { spear: 40 * S }
        // 이번 턴에 막 닿은 원군 — 군량을 지고 왔다 (서 있던 군대는 지고 온 것이 없다)
        r.armies['d-late'] = { ...structuredClone(stood), id: 'd-late', hero: null, mix: { spear: 200 * S }, came: r.season, food: 3, foodValue: 90 }
        const lateMen = men(r.armies['d-late'])
        const { report } = advance(r, [{ kind: 'march', army: main.id, edge: way.id, ambush: false }])
        const b = report.lines.find((l): l is Battle => l.kind === 'battle' && l.node === cap)
        if (b === undefined || (b.outcome !== 'win' && b.outcome !== 'rout') || (b.rounds ?? []).some((x) => x.relief !== undefined)) continue
        const sc = report.lines.find((l): l is Scatter => l.kind === 'scatter' && l.army === 'd-late')
        assert.equal(sc, undefined, `시드 ${seed}: 싸우지 않은 원군은 도망병이 없다`)
        const bag = report.lines.filter((l): l is Spoils => l.kind === 'spoils' && l.how === 'baggage' && l.node === cap).reduce((n, l) => n + l.grain, 0)
        const stoodValue = Math.floor((stood.foodValue ?? 0) * P.realm.spoilsBaggage)
        assert.ok(bag <= stoodValue, `시드 ${seed}: 싸우지 않은 원군의 군량까지 거뒀다 (${bag} > ${stoodValue}) · 원군 ${lateMen}명`)
        found++
      }
    } finally { P.realm.reliefRound = keep }
    assert.ok(found > 0, '원군이 닿기 전에 이긴 싸움이 한 번은 나야 한다')
  })

  it('d. 들판 싸움 줄의 끝 사람 수 — 도망병을 빼기 앞의 수 · 처음보다 크지 않다', () => {
    let checked = 0
    for (let seed = 1; seed <= 40; seed++) {
      const r: Realm = { ...byeonhanMini(seed), clock: 'month' }
      r.armies['a-us']!.at = 'our-north'
      const { next, report } = advance(r, [
        { kind: 'march', army: 'a-us', edge: 'e05', ambush: false },
        { kind: 'march', army: 'a-anya-1', edge: 'e05', ambush: false },
      ])
      const f = report.lines.find((l): l is Battle => l.kind === 'battle' && l.field === true)
      if (f === undefined || f.men === undefined) continue
      assert.ok(f.men.a1 <= f.men.a0 && f.men.d1 <= f.men.d0, `시드 ${seed}: 끝 수가 처음보다 크다 ${JSON.stringify(f.men)}`)
      for (const sc of report.lines.filter((l): l is Scatter => l.kind === 'scatter' && (l.army === 'a-us' || l.army === 'a-anya-1'))) {
        // 그 군대가 이 들판 싸움의 어느 쪽인가 — 줄의 끝 수는 도망병(lost)이 달아나기 앞의 수
        const end: number = sc.army === f.attacker ? f.men.a1 : f.men.d1
        const left = men(next.armies[sc.army])
        // 남은 사람은 끝 수에서 도망병(과 항복한 이)을 뺀 것보다 많을 수 없다 — 물러난 뒤에 재면 끝 수가 곧 남은 수라 이 식이 깨진다
        assert.ok(end >= sc.lost + left - 1, `시드 ${seed}: 끝 수 ${end} < 도망병 ${sc.lost} + 남은 ${left}`)
        checked++
      }
    }
    assert.ok(checked > 0, '도망병이 난 들판 싸움이 한 번은 나야 한다')
  })
})
