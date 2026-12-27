/** 「다음 일까지」의 멈춤 · 자유 판의 첫 손님과 유예 (형 12-25) */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { aiOrders, spared } from '../../src/realm/ai.ts'
import { callerOf } from '../../src/realm/caller.ts'
import { graceOf } from '../../src/realm/grace.ts'
import { isSeasonStart, perSeason } from '../../src/realm/calendar.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { foodMonths } from '../../src/realm/economy.ts'
import { granaryMonths, ourFight, stopOf, type Stop } from '../../src/realm/nextstop.ts'
import { partyEta, partyMoves, partyRoute, partiesOf, stepParties } from '../../src/realm/parties.ts'
import { advance } from '../../src/realm/season.ts'
import { ko } from '../../src/i18n/ko.ts'
import { en } from '../../src/i18n/en.ts'
import { threatsTo } from '../../src/realm/warn.ts'
import { setLang } from '../../src/i18n/index.ts'
import { visibleNodes } from '../../src/ui/realm/mapview.ts'
import { skipNoteOf } from '../../src/ui/realm/skipto.ts'
import { P } from '../../src/tune/params.ts'
import type { Realm, ReportLine } from '../../src/realm/types.ts'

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

  // 비평 12-27: 군량이 0 이 된 달을 지나쳐, 마흔이 떠난 뒤에야 멈췄다
  it('우리 군대의 군량이 떨어지는 달에 그 곳에서 멈춘다 — 사람이 떠나기 전에 · 우리 땅 밖, 끊긴 고을, 길 위', () => {
    const cases: [string, (r: Realm) => string][] = [
      ['우리 땅 밖', (r) => { const a = r.armies['a-jm-us2']!; a.at = Object.values(r.nodes).find((n) => n.owner === null && n.kind !== 'sodo')!.id; a.food = 3; return a.at }],
      ['끊긴 고을', (r) => {
        const a = r.armies['a-jm-us2']!, town = r.nodes['jm-eomri']!
        for (const e of Object.values(r.edges)) if (e.a === town.id || e.b === town.id) delete r.edges[e.id]
        a.at = town.id; a.food = 3; delete town.localGrain
        return town.id
      }],
      ['길 위', (r) => {
        const a = r.armies['a-jm-us2']!, e = Object.values(r.edges).find((x) => x.a === a.at || x.b === a.at)!
        const to = e.a === a.at ? e.b : e.a
        a.food = 3; a.march = { from: a.at, to, edge: e.id, left: 9, ambush: false }
        return to
      }],
    ]
    for (const [name, set] of cases) {
      let r = startRegion('jumong', 21, 'goguryeo')
      const where = set(r)
      const id = 'a-jm-us2', men = r.armies[id]!.mix
      const seen: (Stop | null)[] = []
      let lines: readonly ReportLine[] = []
      while (seen.length < 4) {
        const x = advance(r, [])
        lines = x.report.lines
        // 카드 · 청 · 들어온 사람은 먼저 멈추는 다른 까닭이다 — 군량만 본다
        for (const p of [r, x.next]) { p.card = null; p.asks = [] }
        seen.push(stopOf(r, x.next, lines.filter((l) => l.kind === 'hungry'), 'goguryeo', () => false, 0))
        r = x.next
        const left = foodMonths(r, r.armies[id]!)
        assert.equal(left, Math.max(0, 3 - seen.length), `${name} ${seen.length}달`)
        if (left > 0) assert.notEqual(seen.at(-1)?.why, 'food', `${name}: 아직 ${left}달 남았다`)
        else if (seen.length === 3) {
          assert.deepEqual(seen.at(-1), { why: 'food', node: where }, name)
          assert.ok(!lines.some((l) => l.kind === 'hungry' && l.army === id), `${name}: 떠난 사람이 없다`)
          assert.deepEqual(r.armies[id]!.mix, men)
        } else assert.equal(seen.at(-1)?.why, 'food', `${name}: 사람이 빠지는 달에도 멈춘다`)
      }
    }
  })

  it('멈춘 까닭이 곳을 말한다 — 두 말 모두', () => {
    const r = startRegion('jumong', 21, 'goguryeo')
    const stop: Stop = { why: 'food', node: 'jm-eomri' }
    assert.match(skipNoteOf(r, 3, stop), /엄리.*군량이 떨어졌습니다/)
    // 곳간이 까닭이면 몇 달치 남았는지 숫자로 — 곡식이 는 달에 「모자랍니다」만 뜨면 까닭을 모른다 (12-27)
    const eat = granaryMonths(r, 'goguryeo')
    assert.ok(eat >= 1 && Number.isFinite(eat))
    assert.ok(skipNoteOf(r, 3, { why: 'food' }).includes(`곳간 곡식이 ${eat}달치 남았습니다`))
    r.stock['goguryeo']!.grain = 0
    assert.match(skipNoteOf(r, 3, { why: 'food' }), /한 달치도 안 남았습니다/)
    try {
      setLang('en')
      assert.match(skipNoteOf(r, 3, stop), /near .+ is out of rations/)
      assert.doesNotMatch(skipNoteOf(r, 3, stop), /[가-힣]/)
    } finally { setLang('ko') }
  })
})

describe('개척단: 처음 막힌 달과 마을이 선 달에 멈춘다 (비평 12-27)', () => {
  /** 겨울 고개나 장마 나루에 막히는 개척단 하나 — 도읍 곁 빈땅 둘을 우리 마을로 삼아 그 너머까지 */
  function trip(why: 'winterPass' | 'summerFord'): { r: Realm; cap: string; goal: string; months: number } {
    for (let month = 0; month < 12; month++) {
      const r = startRegion('yeongnam', 7, 'daegaya'), f = r.player, cap = r.factions[f]!.capital
      r.season = month
      r.stock[f]!.grain = 5000
      r.stock[f]!.wood = 500
      for (const m of partyMoves(r, f, cap, true).filter((x) => x.found).slice(0, 2)) { r.nodes[m.to]!.owner = f; r.nodes[m.to]!.hh = 40 }
      for (const n of Object.values(r.nodes)) {
        if (n.owner !== null || partyRoute(r, f, cap, n.id) === null) continue
        const e = partyEta(r, { kind: 'party', faction: f, node: cap, goal: n.id })
        if (e?.wait === why) return { r, cap, goal: n.id, months: e.months }
      }
    }
    throw new Error(why)
  }

  it('막힌 달에 한 번 「못 떠난다」 · 마을이 선 달에 「새 마을」 · 그 사이 달은 개척단 때문에 멈추지 않는다', () => {
    for (const why of ['winterPass', 'summerFord'] as const) {
      const { r, cap, goal, months } = trip(why)
      let prev = r
      const stops: Array<Stop | null> = []
      for (let i = 0; i < months; i++) {
        const { next, report } = advance(prev, i === 0 ? [{ kind: 'party', faction: r.player, node: cap, goal }] : [])
        const lines = report.lines.filter((l) => l.kind === 'party' || l.kind === 'partyWait' || l.kind === 'settle')
        // 카드와 청은 앞선 까닭이라 걷어 내고 개척단만 본다
        stops.push(stopOf(prev, { ...next, card: null, asks: [], outcome: null }, lines, r.player, () => false, 0))
        prev = next
      }
      assert.equal(partiesOf(prev, r.player).length, 0)
      assert.deepEqual(stops.filter((s) => s?.why === 'stuck'), [{ why: 'stuck', node: goal }], why)
      assert.deepEqual(stops.at(-1), { why: 'village', node: goal }, why)
      assert.equal(stops.filter((s) => s?.why === 'village' || s?.why === 'land').length, 1, '새 마을을 「주인이 바뀌었다」로 말하지 않는다')
    }
    for (const k of ['skip.village', 'skip.stuck'] as const) assert.ok(ko[k].includes('{place') && en[k]!.includes('{place'), k)
  })

  it('막힌 까닭이 바뀐 달에 한 번 더 멈춘다 — 눈이 녹았는데 갈 곳에 남의 군대가 서 있을 때', () => {
    const r = startRegion('yeongnam', 7, 'daegaya'), f = r.player, cap = r.factions[f]!.capital
    r.season = 9 // 9~11 = 겨울 · 12 = 3월
    const goal = Object.keys(r.nodes).sort().find((id) => r.nodes[id]!.owner === null && partyRoute(r, f, cap, id) === null && partyRoute(r, f, cap, id, true) !== null)!
    const foe = Object.values(r.armies).find((a) => a.faction !== f)!, home = foe.at
    foe.march = null
    r.parties = { pz: { id: 'pz', faction: f, home: cap, at: cap, hh: 30, march: null, goal } }
    const stops: number[] = []
    for (let s = 9; s < 15; s++) {
      r.season = s
      foe.at = s < 12 ? home : goal
      const lines: ReportLine[] = []
      stepParties(r, lines)
      if (stopOf(r, { ...r, card: null, asks: [], outcome: null }, lines, f, () => false, 0)?.why === 'stuck') stops.push(s)
    }
    assert.deepEqual(stops, [9, 12])
  })

  it('우리 마을에 백성이 더 들어온 것과 남의 개척단은 멈출 까닭이 아니다', () => {
    const r = startRegion('yeongnam', 3, me), cap = r.factions[me]!.capital
    const at = r.nodes[partyMoves(r, me, cap, true).find((m) => m.found)!.to]!
    at.owner = me
    at.hh = 40
    r.parties = { pz: { id: 'pz', faction: me, home: cap, at: at.id, hh: 30, march: null } }
    const next = { ...structuredClone(r), card: null, asks: [], outcome: null }, lines: ReportLine[] = []
    stepParties(next, lines)
    assert.equal(next.nodes[at.id]!.hh, 70)
    assert.deepEqual(lines, [{ kind: 'migrate', faction: me, from: cap, to: at.id, n: 30, walk: true }], '이미 사람이 사는 마을이면 새 마을이라 하지 않는다')
    assert.equal(stopOf(r, next, lines, me, () => false, 0), null)
    const foe = Object.keys(r.factions).find((f) => f !== me)!
    assert.equal(stopOf(r, next, [{ kind: 'partyWait', faction: foe, party: 'x', from: cap, to: cap, why: 'winterPass', n: 30 }], me, () => false, 0), null)
  })

  // 12-27: 남이 우리 소문을 들은 달에 「새 소식이 있습니다」로 멈추고는 보고에 보여 줄 줄이 없었다
  it('소식으로 멈추면 보고에 그 소식이 있다 — 남이 우리를 알게 된 달은 지나치고, 우리가 남을 알게 된 달은 멈춘다', () => {
    const r = startRegion('yeongnam', 3, me), foe = Object.keys(r.factions).find((f) => f !== me)!
    const next = { ...structuredClone(r), card: null, asks: [], outcome: null }
    const heard = (faction: string, nation: string): ReportLine => ({ kind: 'discover', faction, nation, how: 'rumor' })
    assert.equal(stopOf(r, next, [heard(foe, me)], me, () => false, 0), null)
    assert.deepEqual(stopOf(r, next, [heard(me, foe)], me, () => false, 0), { why: 'news' })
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
