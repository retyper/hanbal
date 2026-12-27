/**
 * 사건 카드의 빈 답 없음 · 뒷일 (src/realm/events.ts · echoes.ts · 형 12-25)
 *
 *  - 올 수 있는 모든 카드 × 모든 답 × 네 계절 × 고을 하나와 열에서 고르면 반드시 판이 바뀐다
 *  - 고른 답이 몇 달 뒤 돌아온다 · 「그때」가 실린다 · 갈래마다 한 판에 한 번 · 장수는 유저가 고를 때만 떠난다
 *  - 같은 갈래는 스물네 달 안에 다시 안 온다 · 옛 저장에 걸린 걷어 낸 카드로도 안 터진다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { BOARD_KINDS, CARDS, ECHO_KINDS, RETIRED, cardFallback, cardPicks, type CardKind } from '../../src/realm/data/cards.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { cardPreview, cardValid, cardWhole, fxMoves, possibleCards, resolveCard, stepCards, stepEchoes } from '../../src/realm/events.ts'
import { freeHeroes, noteEcho, poolFree } from '../../src/realm/echoes.ts'
import { addTie, isRuler } from '../../src/realm/heroes.ts'
import { advance } from '../../src/realm/season.ts'
import type { Card, Echo, Realm, ReportLine } from '../../src/realm/types.ts'

const CHAPTER: ReadonlySet<CardKind> = new Set<CardKind>(['fishbridge', 'gogak', 'mhscold', 'mhhunt', 'opengate', 'redsail', 'selfpot'])
const copy = (r: Realm): Realm => structuredClone(r)
/** 카드 장부(본 카드 · 기다리는 뒷일)를 뺀 판 */
const body = (r: Realm): string => JSON.stringify({ ...r, card: null, cardNext: null, cardSeen: null, echoes: null, echoSeen: null, echoRest: null })

/** 고을 n 개짜리 우리 나라 (달 q 째). 대장간 고을도 하나 */
function nation(n: number, q: number, seed: number, as = 'saro'): Realm {
  const r = startRegion('world', seed, as, (x) => { x.tier = 3 })
  r.season = q * 3
  const cap = r.factions[r.player]!.capital
  const mine = Object.values(r.nodes).filter((x) => x.owner === r.player && x.id !== cap)
  const rest = Object.values(r.nodes).filter((x) => x.owner !== r.player && x.kind !== 'sodo' && !Object.values(r.factions).some((f) => f.capital === x.id))
  if (n === 1) for (const x of mine) x.owner = null
  else for (const x of rest.slice(0, Math.max(0, n - 1 - mine.length))) x.owner = r.player
  r.card = null
  if (seed > 1) delete r.known // 이웃을 다 아는 판
  return r
}

/** 그 카드의 모든 답을 하나씩 걸어 본다: 판이 그대로인 답이 있으면 이름을 돌려준다 */
function empties(r0: Realm, c: Card): string[] {
  const out: string[] = []
  for (const pick of cardPicks(c)) for (const held of cardPreview(r0, c, pick)?.hand === true ? [0, 3] : [undefined]) {
    const r = copy(r0)
    r.card = structuredClone(c)
    const before = body(r)
    resolveCard(r, [{ kind: 'card', faction: r.player, pick, ...(held !== undefined ? { held } : {}) }], [])
    if (body(r) === before) out.push(`${c.kind}#${pick} 고을 ${Object.values(r.nodes).filter((x) => x.owner === r.player).length} 계절 ${r.season / 3 % 4}`)
  }
  // 굴리는 답은 되든 안 되든 무슨 일이 난다 (돌림병만 안 번지는 것이 곧 보람)
  for (const pick of cardPicks(c)) {
    const p = cardPreview(r0, c, pick)!
    if (p.chance === undefined || fxMoves(r0, r0.player, p.sure)) continue
    for (const [k, fx] of [['됨', p.win], ['안 됨', p.lose]] as const) if (!(c.kind === 'plague' && k === '됨')) if (!fxMoves(r0, r0.player, fx ?? {})) out.push(`${c.kind}#${pick} ${k}`)
  }
  return out
}

describe('사건 — 빈 답이 없다', () => {
  it('올 수 있는 모든 카드 × 모든 답 × 네 계절 × 고을 하나와 열', () => {
    const met = new Set<string>()
    const bad: string[] = []
    for (const n of [1, 10]) for (let q = 0; q < 8; q++) for (const seed of [1, 2, 3]) {
      const r = nation(n, q, seed, seed === 3 ? 'guya' : 'saro')
      for (const c of possibleCards(r)) {
        if (!cardValid(r, c)) continue
        met.add(c.kind)
        bad.push(...empties(r, c))
      }
    }
    // 봇이 한 해를 굴려야 나오는 것은 손으로 만든다: 맞수 · 연정 · 스승과 제자
    for (const n of [1, 10]) for (let q = 0; q < 4; q++) {
      const r = nation(n, q, 2)
      const foe = Object.values(r.heroes).find((h) => h.faction !== r.player && h.status === 'free')!
      const c: Card = { kind: 'rival', season: r.season, hero: freeHeroes(r, r.player)[0]!.id, hero2: foe.id }
      assert.ok(cardValid(r, c))
      met.add('rival')
      bad.push(...empties(r, c))
      const [a, b] = [Object.values(r.heroes).find((h) => h.look === 'g' && h !== foe && !isRuler(r, h.id))!, Object.values(r.heroes).find((h) => h.look === 'w' && h !== foe && !isRuler(r, h.id))!]
      for (const h of [a, b]) { h.faction = r.player; h.status = 'free'; h.bond = 40; h.at = null; delete h.spouse } // 자리를 안 적으면 도읍에 있다
      a.mu = 90; b.mu = 60
      for (const x of possibleCards(r)) if (x.kind === 'mentor') { met.add('mentor'); bad.push(...empties(r, x)) }
      addTie(r, a.id, b.id, 90)
      for (const x of possibleCards(r)) if (x.kind === 'romance') { met.add('romance'); bad.push(...empties(r, x)) }
    }
    assert.deepEqual([...new Set(bad)], [])
    // 내 판이 부르는 카드(BOARD_KINDS)는 까닭이 있어야 와서 board-cards.test.ts 가 저마다의 판을 세워 본다
    const never = (Object.keys(CARDS) as CardKind[]).filter((k) => !met.has(k) && !RETIRED.has(k) && !ECHO_KINDS.has(k) && !CHAPTER.has(k) && !BOARD_KINDS.has(k))
    assert.deepEqual(never, [], '시험에서 한 번도 안 만난 카드')
  })

  it('장 카드도 (군대가 아직 없는 나라라도)', () => {
    const at = [['mahan', 'baekje', 'mhscold'], ['mahan', 'baekje', 'mhhunt'], ['seorabeol', 'saro', 'opengate'], ['gujibong', 'garak', 'redsail'], ['daemusin', 'goguryeo', 'selfpot'], ['jumong', 'goguryeo', 'fishbridge'], ['jumong', 'goguryeo', 'gogak']] as const
    assert.equal(at.length, CHAPTER.size)
    for (const [region, as, kind] of at) for (const bare of [false, true]) {
      const r = startRegion(region, 1, as)
      assert.ok(cardValid(r, { kind, season: r.season }), kind)
      if (bare) for (const a of Object.values(r.armies)) if (a.faction !== r.player) delete r.armies[a.id]
      assert.deepEqual(empties(r, { kind, season: r.season }), [], `${kind} ${bare}`)
    }
  })
})

/** 그 카드에 그 답을 걸고 기다리는 뒷일을 돌려준다 */
function answer(r: Realm, c: Card, pick: 0 | 1 | 2, more: { held?: number; perfect?: boolean } = {}): Echo | undefined {
  r.card = c
  resolveCard(r, [{ kind: 'card', faction: r.player, pick, ...more }], [])
  return r.echoes?.[0]
}
/** 때로 건너뛰어 편다 */
function open(r: Realm, e: Echo): Card | null {
  r.season = e.due
  r.card = null
  const lines: ReportLine[] = []
  if (r.season % 3 === 0) stepCards(r, lines)
  else stepEchoes(r, lines)
  return r.card
}
const base = (): Realm => { const r = nation(5, 2, 1); r.stock[r.player]!.grain = 2000; r.lastHarvest = 2000; return r }
const other = (r: Realm): string => Object.keys(r.factions).find((f) => f !== r.player)!
const own = (r: Realm): string => r.factions[r.player]!.capital

describe('뒷일 — 고른 답이 돌아온다', () => {
  const cases: Array<[string, (r: Realm) => [Card, 0 | 1 | 2, { held?: number; perfect?: boolean }?], CardKind]> = [
    ['소도의 법을 지켰다', (r) => [{ kind: 'fugitive', season: r.season, from: other(r) }, 0], 'sodoThanks'],
    ['도망자를 넘겨주었다', (r) => [{ kind: 'fugitive', season: r.season, from: other(r) }, 1], 'sodoBrother'],
    ['길값을 주었다', (r) => [{ kind: 'bandits', season: r.season, node: own(r), sev: 2 }, 0], 'raidAgain'],
    ['두목을 잡았다', (r) => [{ kind: 'bandits', season: r.season, node: own(r), sev: 2 }, 1, { held: 3, perfect: true }], 'raidChief'],
    ['보를 쌓았다', (r) => [{ kind: 'drought', season: r.season, sev: 2 }, 1], 'weirFull'],
    ['곡식을 꿔 주었다', (r) => [{ kind: 'bounty', season: r.season, from: other(r) }, 2], 'loanBack'],
  ]
  for (const [name, make, kind] of cases) it(`${name} → ${CARDS[kind].name}`, () => {
    const r = base()
    const [c, pick, more] = make(r)
    const made = r.season
    const e = answer(r, c, pick, more)
    assert.ok(e !== undefined && e.due > made, '뒷일이 안 적혔다')
    const back = open(r, e)
    assert.equal(back?.kind, kind)
    assert.deepEqual({ ...back!.was }, { kind: c.kind, pick, season: made })
    assert.ok(cardWhole(r, back!))
    assert.deepEqual(empties(r, back!), [])
    // 한 판에 한 번 · 같은 카드에 또 답해도 안 적힌다
    r.season++
    answer(r, { ...c, season: r.season }, pick, more)
    assert.ok(!(r.echoes ?? []).some((x) => x.id === e.id))
  })

  it('편든 다툼: 정이 낮으면 외면당한 이가 짐을 싸고, 사이가 나아졌으면 앙금이 풀린다', () => {
    for (const mend of [false, true]) {
      const r = base()
      const [a, b] = freeHeroes(r, r.player)
      assert.ok(a && b)
      const e = answer(r, { kind: 'quarrel', season: r.season, hero: a.id, hero2: b.id, why: 'feast' }, 0)!
      r.heroes[b.id]!.bond = 10
      delete r.heroes[b.id]!.spouse
      if (mend) { r.echoes = [{ ...e, n: -1 }] }
      const back = open(r, r.echoes![0]!)
      assert.equal(back?.kind, mend ? 'feudMend' : 'feudPack')
      assert.deepEqual([back!.hero, back!.hero2], [a.id, b.id])
      assert.deepEqual(empties(r, back!), [])
    }
  })

  it('짐을 싼 장수: 답하지 않으면 남고, 노자를 주면 도읍의 떠돌이가 된다', () => {
    const r0 = base()
    const [a, b] = freeHeroes(r0, r0.player)
    const c: Card = { kind: 'feudPack', season: r0.season, hero: a!.id, hero2: b!.id, was: { kind: 'quarrel', pick: 0, season: 0 } }
    const stay = copy(r0); stay.card = c
    resolveCard(stay, [], [])
    assert.equal(stay.heroes[b!.id]?.faction, stay.player)
    const go = copy(r0); go.card = c
    resolveCard(go, [{ kind: 'card', faction: go.player, pick: 1 }], [])
    assert.equal(go.heroes[b!.id], undefined)
    assert.ok(go.wanderers!.some((w) => w.hero.id === b!.id && w.node === own(go)))
    assert.ok(Object.values(go.armies).every((x) => x.hero !== b!.id))
    advance(go, []) // 떠난 뒤에도 판이 돈다
    assert.equal(cardFallback('feudPack', false), 0)
  })

  it('고을을 빼앗기면 보의 뒷일은 한 줄만 남기고 깨진다', () => {
    const r = base()
    const e = answer(r, { kind: 'drought', season: r.season, sev: 2 }, 1)!
    r.nodes[e.node!]!.owner = other(r)
    const lines: ReportLine[] = []
    r.season++
    r.card = null
    stepEchoes(r, lines)
    assert.ok(lines.some((l) => l.kind === 'echoLost'))
    assert.deepEqual(r.echoes, [])
  })

  it('다짐을 받으면 도적이 안 온다 · 대장간 나라는 투석기를 곧장 받는다', () => {
    const r = base()
    r.card = { kind: 'raidChief', season: r.season, node: own(r), was: { kind: 'bandits', pick: 1, season: 0 } }
    resolveCard(r, [{ kind: 'card', faction: r.player, pick: 1 }], [])
    for (let i = 0; i < 40; i++) assert.ok(!possibleCards(r, r.season + i).some((c) => c.kind === 'bandits' || c.kind === 'pirates'))
    r.card = { kind: 'smith', season: r.season, node: own(r), engine: own(r) }
    const count = (): number => Object.values(r.armies).filter((a) => a.faction === r.player).reduce((s, a) => s + (a.mix.catapult ?? 0), 0)
    const was = count()
    resolveCard(r, [{ kind: 'card', faction: r.player, pick: 2 }], [])
    assert.ok(count() > was)
  })

  it('곡식 값은 지금 창고가 아니라 지난 가을걷이로 잰다', () => {
    const r = base()
    const cost = (grain: number): number => { r.stock[r.player]!.grain = grain; return cardPreview(r, { kind: 'bandits', season: r.season, node: own(r), sev: 2 }, 0)!.sure.grain! }
    assert.equal(cost(1500), cost(9000))
  })
})

describe('사건 — 되풀이와 옛 저장', () => {
  it('같은 갈래는 스물네 달 안에 다시 안 온다 · 산적과 바다 도적은 한 갈래', () => {
    const r = base()
    r.cardSeen = { drought: r.season, pirates: r.season, 'homenews:g-01': r.season }
    for (let i = 1; i < 24; i++) for (const c of possibleCards(r, r.season + i)) assert.ok(!['drought', 'pirates', 'bandits', 'homenews'].includes(c.kind), c.kind)
  })
  for (const kind of RETIRED) it(`옛 저장의 ${kind}: 편 채로도, 다음 칸에 있어도 돈다`, () => {
    const r = startRegion('yeongnam', 3, 'guya')
    r.card = { kind, season: r.season, node: own(r) }
    r.cardNext = { kind, season: r.season + 3, node: own(r) }
    let x = advance(r, [{ kind: 'card', faction: r.player, pick: 0 }])
    assert.ok(x.report.lines.some((l) => l.kind === 'card' && l.card === kind))
    for (let i = 0; i < 4; i++) { assert.ok(x.next.card == null || !RETIRED.has(x.next.card.kind)); x = advance(x.next, []) }
  })
  it('뒷일이 없는 옛 저장에서 noteEcho 가 새로 적는다', () => {
    const r = base()
    delete r.echoes; delete r.echoSeen
    noteEcho(r, { kind: 'fugitive', season: r.season, from: other(r) }, 0, { paid: 0, caught: false, tie: 0 })
    assert.equal(r.echoes!.length, 1)
    assert.ok(poolFree(r).length > 0)
  })
})
