/**
 * 내 판이 부르는 카드 열둘 (src/realm/boardcards.ts · events.ts · 형 12-26)
 *
 *  ① 까닭이 서면 후보에 든다 ② 까닭이 없으면 안 든다 ③ 답마다 적힌 일이 판에서 실제로 일어난다 (상태와 보고 줄)
 *  ④ 카드에 적힌 사람·고을·나라가 사라지거나 까닭이 풀리면 안 편다 ⑤ 같은 시드면 같은 카드
 *  글: 한국어와 영어의 들어가는 자리가 같고, 답 이름은 세 마디 안, 보고 줄이 두 말 다 멀쩡하다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { forceLang } from '../../src/i18n/lang.ts'
import { isOld } from '../../src/realm/age.ts'
import { boardCards, onceKey } from '../../src/realm/boardcards.ts'
import { nationLives } from '../../src/realm/discovery.ts'
import { seasonIdx } from '../../src/realm/calendar.ts'
import { BOARD_KINDS, BOARD_ORDER, CARDS, CARD_KINDS, cardFallback, cardInfo, cardPicks, type BoardKind } from '../../src/realm/data/cards.ts'
import { reportText } from '../../src/realm/data/prose.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { favorOf, stepTribute, waiveLeft } from '../../src/realm/diplomacy.ts'
import { stepMeet } from '../../src/realm/discovery.ts'
import { bigNodes, freeHeroes, poolFree } from '../../src/realm/echoes.ts'
import { answerMoves, cardPreview, cardValid, cardWhole, drawCard, possibleCards, resolveCard, stepCards } from '../../src/realm/events.ts'
import { addTie, bondOf, isRuler, tieOf } from '../../src/realm/heroes.ts'
import { advance } from '../../src/realm/season.ts'
import type { Card, Hero, RNode, Realm, ReportLine } from '../../src/realm/types.ts'
import { wallOf } from '../../src/realm/woo.ts'
import { wonderLeft, wonderWorkOf } from '../../src/realm/wonders.ts'
import { P } from '../../src/tune/params.ts'
import { cardArt, saidBy, sayOfBeat } from '../../src/ui/realm/card-lines.ts'

const R = P.realm
const copy = (r: Realm): Realm => structuredClone(r)
const pair = (a: string, b: string): string => [a, b].sort().join('|')
const own = (r: Realm): string[] => bigNodes(r, r.player)
const cap = (r: Realm): string => r.factions[r.player]!.capital
/** 땅이 있는 남의 나라들 (id 차례) */
const others = (r: Realm): string[] => Object.keys(r.factions).filter((f) => f !== r.player && nationLives(r, f)).sort()
const isKind = (r: Realm, k: BoardKind): boolean => boardCards(r, r.player, r.season).some((x) => x.kind === k)
const find = (r: Realm, k: BoardKind): Card | undefined => possibleCards(r).find((c) => c.kind === k)

/** 아무 까닭도 없는 셋째 해의 판: 아는 나라 없음 · 전쟁 없음 · 작은 군대 · 새 땅 없음 · 우리 장수 넷 */
function plain(seed = 1): Realm {
  const r = startRegion('yeongnam', seed, 'guya', (x) => { x.tier = 3 })
  r.season = 30
  r.card = null
  r.cardNext = null
  r.known = { ...(r.known ?? {}), [r.player]: [] }
  r.relations = {}
  r.lastHarvest = 2000
  Object.assign(r.stock[r.player]!, { grain: 2000, iron: 200 })
  for (const n of Object.values(r.nodes)) delete n.takenAt
  const army = Object.values(r.armies).find((a) => a.faction === r.player)!
  for (const a of Object.values(r.armies)) if (a.faction === r.player && a !== army) delete r.armies[a.id]
  Object.assign(army, { mix: { spear: 100 }, morale: 0.9, at: cap(r), march: null })
  // 같은 성별 우리 장수를 넷까지 (혼인할 수 있는 사이는 연정 소문이 맡으니 의형제가 안 된다)
  const young = Object.values(r.heroes).filter((h) => !isRuler(r, h.id) && !isOld(h) && h.look === 'g' && h.parents === undefined).sort((a, b) => (a.id < b.id ? -1 : 1))
  for (const h of Object.values(r.heroes)) if (h.faction === r.player && !isRuler(r, h.id)) h.faction = others(r)[0]!
  for (const h of young.slice(0, 4)) Object.assign(h, { faction: r.player, status: 'free', at: cap(r), post: null, bond: 40 })
  delete r.ties
  for (const h of Object.values(r.heroes)) { delete h.ascended; delete h.spouse }
  for (const a of Object.values(r.armies)) a.hero = null
  return r
}
const mine = (r: Realm): Hero[] => freeHeroes(r, r.player)
/** 잡아 둔 적장 하나 (그 나라는 살아 있다) */
function captive(r: Realm): Hero {
  const h = Object.values(r.heroes).filter((x) => x.faction !== r.player && nationLives(r, x.faction) && !isRuler(r, x.id) && !isOld(x) && x.parents === undefined && x.status === 'free').sort((a, b) => (a.id < b.id ? -1 : 1))[0]!
  Object.assign(h, { status: 'captive', captor: r.player, at: null, post: null })
  return h
}
const know = (r: Realm, ...fs: string[]): void => { r.known = { ...r.known, [r.player]: fs } }
/** 사람이 사는 주인 없는 고을 (도읍이 아니다) */
const freeTown = (r: Realm): RNode => Object.values(r.nodes).filter((n) => n.owner === null && n.hh > 0 && n.kind !== 'sodo').sort((a, b) => (a.id < b.id ? -1 : 1))[0]!

/** 까닭을 세운다 */
const SET: Record<BoardKind, (r: Realm) => void> = {
  captiveKin: (r) => { captive(r) },
  veterans: (r) => { Object.values(r.armies).find((a) => a.faction === r.player)!.mix = { spear: R.vetMin } },
  elders: (r) => {
    Object.assign(freeTown(r), { owner: r.player, takenAt: r.season - 3 })
  },
  refugees: (r) => { const [a, b] = others(r); know(r, a!); r.relations = { [pair(a!, b!)]: { state: 'war', until: null } } },
  lostEnvoy: (r) => { const [a, b] = others(r); know(r, a!, b!) },
  oldFlag: (r) => { const a = others(r)[0]!; for (const n of Object.values(r.nodes)) if (n.owner === a) n.owner = r.player },
  granaryRats: (r) => { r.stock[r.player]!.grain = Math.ceil(r.lastHarvest! * R.ratsFull) },
  vassalPlea: (r) => { const a = others(r)[0]!; know(r, a); r.relations = { [pair(a, r.player)]: { state: 'neutral', until: null, vassal: { lord: r.player, until: r.season + 20 } } } },
  tiredBuilders: (r) => { r.wonderWorks = [{ faction: r.player, node: cap(r), what: 'dolmen', stage: 0, busy: r.season + 1, poured: { grain: 100, good: 10 } }] },
  awakenCrowd: (r) => { mine(r)[0]!.ascended = true },
  omenCalf: (r) => { know(r, others(r)[0]!) },
  sworn: (r) => { const [a, b] = mine(r); addTie(r, a!.id, b!.id, R.swornTie) },
}

/** 까닭이 서지 않은 여러 꼴 (까닭을 세운 판을 흐트러뜨린다) */
const NOT: Record<BoardKind, Record<string, (r: Realm) => void>> = {
  captiveKin: {
    '놓아주었다': (r) => { const h = Object.values(r.heroes).find((x) => x.captor === r.player)!; Object.assign(h, { status: 'free', captor: null }) },
    '그 나라가 망했다': (r) => { const h = Object.values(r.heroes).find((x) => x.captor === r.player)!; for (const n of Object.values(r.nodes)) if (n.owner === h.faction) n.owner = null },
    '남이 잡아 두었다': (r) => { const h = Object.values(r.heroes).find((x) => x.captor === r.player)!; h.captor = others(r).find((f) => f !== h.faction)! },
  },
  veterans: {
    '군대가 작다': (r) => { Object.values(r.armies).find((a) => a.faction === r.player)!.mix = { spear: R.vetMin - 1 } },
    '둘째 해다': (r) => { r.season = R.vetAfter * 3 - 1 },
  },
  elders: {
    '한 해가 지났다': (r) => { for (const n of Object.values(r.nodes)) if (n.takenAt !== undefined) n.takenAt = r.season - R.elderWithin * 3 },
    '우리가 처음 연 마을이다': (r) => { for (const n of Object.values(r.nodes)) if (n.takenAt !== undefined) n.foundedBy = r.player },
  },
  refugees: {
    '싸움이 끝났다': (r) => { r.relations = {} },
    '우리와만 싸운다': (r) => { const a = others(r)[0]!; r.relations = { [pair(a, r.player)]: { state: 'war', until: null } } },
    '모르는 나라다': (r) => { know(r) },
  },
  lostEnvoy: {
    '아는 나라가 하나뿐이다': (r) => { know(r, others(r)[0]!) },
    '둘 다 동맹이다': (r) => { r.relations = Object.fromEntries(others(r).map((f) => [pair(f, r.player), { state: 'ally' as const, until: null }])) },
  },
  oldFlag: {
    '도읍을 남이 쥐고 있다': (r) => { const f = Object.values(r.factions).find((x) => x.id !== r.player && r.nodes[x.capital]?.owner === r.player)!; r.nodes[f.capital]!.owner = others(r)[0]! },
    '그 나라가 살아 있다': (r) => { const f = Object.values(r.factions).find((x) => x.id !== r.player && r.nodes[x.capital]?.owner === r.player)!; freeTown(r).owner = f.id },
  },
  granaryRats: {
    '곳간이 덜 찼다': (r) => { r.stock[r.player]!.grain = r.lastHarvest! * R.ratsFull - 1 },
    '아직 거둔 적이 없다': (r) => { delete r.lastHarvest },
  },
  vassalPlea: {
    '기한이 두 계절 남았다': (r) => { const k = Object.keys(r.relations!)[0]!; r.relations![k]!.vassal = { lord: r.player, until: r.season + R.pleaLeft * 3 } },
    '이미 덜어 줬다': (r) => { const k = Object.keys(r.relations!)[0]!; r.relations![k]!.vassal = { lord: r.player, until: r.season + 20, waive: r.season + 5 } },
    '우리가 섬기는 쪽이다': (r) => { const k = Object.keys(r.relations!)[0]!; r.relations![k]!.vassal = { lord: others(r)[0]!, until: r.season + 20 } },
  },
  tiredBuilders: {
    '두 달이면 끝난다': (r) => { r.wonderWorks![0]!.stage = Math.round(R.wonderStages) - 1 },
    '남의 공사다': (r) => { r.wonderWorks = [{ ...r.wonderWorks![0]!, faction: others(r)[0]! }] },
  },
  awakenCrowd: {
    '아직 각성하지 않았다': (r) => { for (const h of Object.values(r.heroes)) delete h.ascended },
    '맡길 장수가 없다': (r) => { for (const h of mine(r).slice(1)) h.faction = others(r)[0]! },
  },
  omenCalf: {
    '첫해다': (r) => { r.season = R.omenAfter * 3 - 3 },
    '아는 나라가 모두 동맹이다': (r) => { r.relations = { [pair(others(r)[0]!, r.player)]: { state: 'ally', until: null } } },
    '이미 한 번 왔다': (r) => { r.cardSeen = { omenCalf: 0 }; r.season = 90 },
  },
  sworn: {
    '친밀이 모자란다': (r) => { const [a, b] = mine(r); addTie(r, a!.id, b!.id, -1) },
    '혼인할 수 있는 사이다': (r) => { Object.assign(mine(r)[1]!, { look: 'w' }) },
    '부부다': (r) => { const [a, b] = mine(r); a!.spouse = b!.id; b!.spouse = a!.id },
    '어버이가 같다': (r) => { const [a, b] = mine(r); a!.parents = ['x', 'y']; b!.parents = ['x', 'y'] },
  },
}

/** 까닭이 선 판과 그 카드 */
function due(k: BoardKind, seed = 1): { r: Realm; c: Card } {
  const r = plain(seed)
  SET[k](r)
  const c = find(r, k)
  assert.ok(c !== undefined, `${k}: 후보에 없다`)
  return { r, c }
}
/** 답을 건다 */
function pick(r: Realm, c: Card, i: 0 | 1 | 2): { r: Realm; lines: ReportLine[]; line: Extract<ReportLine, { kind: 'card' }> } {
  const x = copy(r)
  x.card = structuredClone(c)
  const lines: ReportLine[] = []
  resolveCard(x, [{ kind: 'card', faction: x.player, pick: i }], lines)
  const line = lines.find((l) => l.kind === 'card') as Extract<ReportLine, { kind: 'card' }>
  assert.ok(line !== undefined, `${c.kind}#${i}: 보고 줄이 없다`)
  return { r: x, lines, line }
}
/** 미리 뽑아 둔 이 카드를 이 달에 편다 */
function open(r: Realm, c: Card): Card | null {
  r.card = null
  r.cardNext = { ...c, season: r.season }
  stepCards(r, [])
  return r.card
}
const grain = (r: Realm): number => r.stock[r.player]!.grain
const iron = (r: Realm): number => r.stock[r.player]!.iron
const hh = (r: Realm, id: string): number => r.nodes[id]!.hh
const alert = (r: Realm, id: string): number => r.watch[id]?.alert ?? 0
const bond = (r: Realm, h: string): number => bondOf(r, r.heroes[h]!) ?? 0
const morale = (r: Realm): number => Object.values(r.armies).find((a) => a.faction === r.player)!.morale
const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`)
/** 확률 답의 두 갈래를 다 만나는 시드로 판을 바꾼다 */
function bySeed(r: Realm, c: Card, i: 0 | 1 | 2, good: boolean): ReturnType<typeof pick> {
  for (let s = 1; s < 200; s++) {
    const x = pick({ ...copy(r), seed: s }, c, i)
    if (x.line.good === good) return x
  }
  throw new Error(`${c.kind}#${i}: ${good} 를 못 만났다`)
}

describe('내 판이 부르는 카드: 때', () => {
  it('아무 일도 없는 판에는 하나도 안 온다', () => {
    assert.deepEqual(boardCards(plain(), 'guya', 30), [])
    assert.deepEqual(possibleCards(plain()).filter((c) => BOARD_KINDS.has(c.kind)), [])
  })
  for (const k of BOARD_ORDER) {
    it(`${CARDS[k].name}: 까닭이 서면 후보에 들고 빈 답이 없다`, () => {
      for (const seed of [1, 2, 3]) {
        const { r, c } = due(k, seed)
        assert.ok(cardValid(r, c) && cardWhole(r, c), `${k} 시드 ${seed}`)
        for (const i of cardPicks(c)) assert.ok(answerMoves(r, c, i), `${k}#${i}`)
      }
    })
    it(`${CARDS[k].name}: 까닭이 없으면 안 든다`, () => {
      for (const [why, off] of Object.entries(NOT[k])) {
        const r = plain()
        SET[k](r)
        off(r)
        assert.equal(isKind(r, k), false, `${k}: ${why}`)
      }
    })
  }
  it('점괘는 이 카드들을 헛보지 않는다 (까닭이 있어야 오는 카드다)', () => {
    assert.deepEqual(CARD_KINDS.filter((k) => BOARD_KINDS.has(k)), [])
  })
  it('무게를 0 으로 두면 하나도 안 온다', () => {
    const r = due('sworn').r
    const was = R.cardBoardW
    try { (R as { cardBoardW: number }).cardBoardW = 0; assert.equal(find(r, 'sworn'), undefined) } finally { (R as { cardBoardW: number }).cardBoardW = was }
  })
  it('이 판에서 처음 보는 갈래가 이미 본 갈래보다 잘 온다 (되풀이를 줄인다)', () => {
    const { r } = due('granaryRats')
    const came = (cardSeen: Record<string, number>): number => Array.from({ length: 300 }, (_, i) => drawCard({ ...r, seed: i + 1, cardSeen }, r.season)?.kind).filter((k) => k === 'granaryRats').length
    const first = came({}), again = came({ granaryRats: r.season - R.cardSeenSeasons * 3 })
    assert.ok(again > 0 && first > again * 1.5, `처음 ${first} · 다시 ${again} (300번에)`)
  })
  it('포로의 어버이: 늙은 장수와 이 판에서 난 아이에게는 안 온다', () => {
    const kid = plain()
    captive(kid).parents = ['x', 'y']
    assert.equal(isKind(kid, 'captiveKin'), false)
    // 늙은 장수가 있는 판에서 (영남에 없으면 삼한 판)
    const r = startRegion('world', 1, 'guya', (x) => { x.tier = 3 })
    const old = Object.values(r.heroes).find((h) => h.faction !== r.player && nationLives(r, h.faction) && isOld(h) && !isRuler(r, h.id))!
    for (const [who, want] of [[old, false], [Object.values(r.heroes).find((h) => h.faction === old.faction && !isOld(h) && !isRuler(r, h.id)) ?? Object.values(r.heroes).find((h) => h.faction !== r.player && nationLives(r, h.faction) && !isOld(h) && !isRuler(r, h.id))!, true]] as const) {
      const x = copy(r)
      Object.assign(x.heroes[who.id]!, { status: 'captive', captor: x.player, at: null })
      assert.equal(boardCards(x, x.player, x.season).some((c) => c.kind === 'captiveKin'), want, who.name)
    }
  })
  it('국경을 넘은 사람들: 싸우는 상대를 우리도 알면 두 나라 이름이 다 나온다 · 모르면 말하지 않는다', () => {
    const { r, c } = due('refugees')
    assert.equal(c.to, undefined)
    know(r, ...others(r).slice(0, 2))
    const both = find(r, 'refugees')!
    assert.deepEqual([both.from, both.to].sort(), others(r).slice(0, 2))
    assert.match(cardInfo(both).beats[0]!, /\{f\} · \{t\}/)
    assert.doesNotMatch(cardInfo(c).beats[0]!, /\{t\}/)
  })
  it('카드 글이 부르는 두 나라는 소개 줄을 건너뛰어 바로 소개된다', () => {
    const { r, c } = due('lostEnvoy')
    r.card = c
    r.meet = { wait: [c.from!, c.to!, 'jomun'].filter((f, i, xs) => xs.indexOf(f) === i).map((nation) => ({ nation, how: 'rumor' as const })), at: seasonIdx(r, r.season), n: 99 }
    const lines: ReportLine[] = []
    stepMeet(r, lines, r.season)
    assert.deepEqual(lines.map((l) => (l.kind === 'discover' ? l.nation : l.kind)).sort(), [c.from, c.to].sort())
  })
  it('의형제의 잔: 여장수 둘이면 의자매, 남녀면 의남매 · 말과 그림과 보고 줄이 같이 갈린다', () => {
    const of = (la: Hero['look'], lb: Hero['look']): { r: Realm; c: Card } => {
      const r = plain()
      const [a, b] = mine(r)
      Object.assign(a!, { look: la })
      Object.assign(b!, { look: lb })
      b!.spouse = 'someone' // 남녀가 혼인할 수 있는 사이면 연정 소문이 맡는다
      SET.sworn(r)
      return { r, c: find(r, 'sworn')! }
    }
    for (const [la, lb, pair, word] of [['g', 'g', undefined, '의형제'], ['w', 'w', 'ww', '의자매'], ['w', 'g', 'mw', '의남매'], ['g', 'w', 'mw', '의남매']] as const) {
      const { r, c } = of(la, lb)
      assert.equal(c.pair, pair)
      const info = cardInfo(c)
      assert.ok(info.name.startsWith(word) && info.line.includes(word), info.name)
      assert.equal(cardArt(c.kind, info.art, r.heroes[c.hero!], r.heroes[c.hero2!]).art === CARDS.sworn.art, pair === undefined, '남자 둘이 그려진 그림은 남자 둘에게만')
      const x = pick(r, c, 0)
      const ko = reportText(r, x.r, x.line, r.player)!
      assert.ok(ko.includes(`「${word}의 잔」`) && ko.includes(`${word}가 됐다`), ko)
    }
  })
  it('옛 깃발: 앞장선 이는 남장수부터 (그림에서 깃발을 든 이가 남자다)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { r, c } = due('oldFlag', seed)
      assert.equal(poolFree(r).find((h) => h.id === c.guest)?.look, 'g')
    }
  })
  it('각성한 장수: 맡기는 이는 무예가 가장 낮은 우리 장수다', () => {
    const { r, c } = due('awakenCrowd')
    const rest = mine(r).filter((h) => h.id !== c.hero)
    assert.equal(r.heroes[c.hero2!]!.mu, Math.min(...rest.map((h) => h.mu)))
  })
})

describe('내 판이 부르는 카드: 답', () => {
  it('포로의 어버이: 돌려보내면 풀려나고, 어버이를 모셔 오면 벽이 깎인다', () => {
    const { r, c } = due('captiveKin')
    const a = pick(r, c, 0)
    const h = a.r.heroes[c.hero!]!
    assert.deepEqual([h.status, h.captor, h.faction, h.at], ['free', null, c.from, a.r.factions[c.from!]!.capital])
    near(favorOf(a.r, r.player, c.from!) - favorOf(r, r.player, c.from!), R.cardKinFavor)
    assert.ok(grain(a.r) > grain(r))
    assert.equal(a.line.freed, c.hero)
    assert.ok(a.lines.some((l) => l.kind === 'freed' && l.hero === c.hero && l.why === 'kin'))
    const w = wallOf(r, c.hero!)
    const b = pick(r, c, 1)
    assert.equal(b.r.heroes[c.hero!]!.status, 'captive')
    near(wallOf(b.r, c.hero!), Math.max(0, w - R.cardKinLean))
    assert.ok(grain(b.r) < grain(r))
    // 회유하는 중이면 남은 벽이 깎인다
    const x = copy(r)
    x.heroes[c.hero!]!.persuade = { by: mine(x)[0]!.id, left: 4, resist: 9, tries: 0, since: x.season - 1, talkAt: x.season - 1 }
    near(wallOf(pick(x, c, 1).r, c.hero!), 9 - R.cardKinLean)
  })
  it('늙은 병사들: 땅을 주면 집과 정이, 맡기면 사기가 (오를 군대가 없으면 경계가) 오른다', () => {
    const { r, c } = due('veterans')
    assert.equal(c.node, own(r)[0])
    const a = pick(r, c, 0)
    assert.ok(grain(a.r) < grain(r) && hh(a.r, c.node!) > hh(r, c.node!))
    near(bond(a.r, mine(r)[0]!.id) - bond(r, mine(r)[0]!.id), R.cardVetBond)
    const b = pick(r, c, 1)
    near(morale(b.r) - morale(r), R.cardVetMorale)
    assert.equal(b.line.watch, undefined)
    const full = copy(r)
    for (const x of Object.values(full.armies)) x.morale = R.moraleMax
    const d = pick(full, c, 1)
    near(alert(d.r, cap(r)) - alert(full, cap(r)), R.cardHaloWatch)
  })
  it('새 고을의 어른들: 옛 법이면 집이 크게 늘고, 우리 법이면 곡식과 경계가 오르고 집이 준다', () => {
    const { r, c } = due('elders')
    const a = pick(r, c, 0)
    assert.equal(hh(a.r, c.node!) - hh(r, c.node!), Math.max(R.cardHomeMin, Math.round(hh(r, c.node!) * R.cardElderHome)))
    assert.equal(grain(a.r), grain(r))
    const b = pick(r, c, 1)
    assert.ok(grain(b.r) > grain(r) && hh(b.r, c.node!) < hh(r, c.node!))
    near(alert(b.r, cap(r)) - alert(r, cap(r)), R.cardHaloWatch)
  })
  it('국경을 넘은 사람들: 받으면 집이 늘고 그 나라가 노하고, 먹여 보내면 곡식이 덜 들고 반긴다', () => {
    const { r, c } = due('refugees')
    const a = pick(r, c, 0), b = pick(r, c, 1)
    assert.ok(hh(a.r, c.node!) > hh(r, c.node!))
    near(favorOf(a.r, r.player, c.from!) - favorOf(r, r.player, c.from!), -R.cardFavorDown)
    near(favorOf(b.r, r.player, c.from!) - favorOf(r, r.player, c.from!), R.cardRefugeeFavor)
    assert.ok(grain(r) > grain(b.r) && grain(b.r) > grain(a.r))
    near(bond(b.r, mine(r)[0]!.id) - bond(r, mine(r)[0]!.id), R.cardBond)
  })
  it('길 잃은 사신: 뜯으면 그 나라 고을 전부를 지금 값으로 알고, 들켰을 때만 호감이 떨어진다', () => {
    const { r, c } = due('lostEnvoy')
    const theirs = Object.values(r.nodes).filter((n) => n.owner === c.from)
    for (const good of [true, false]) {
      const x = bySeed(r, c, 0, good)
      for (const n of theirs) {
        const k = x.r.intel[r.player]![n.id]
        assert.equal(k?.force?.season, r.season, n.id)
        assert.deepEqual(k?.grain, { v: r.stock[c.from!]!.grain, season: r.season })
      }
      assert.deepEqual(x.line.spied, { faction: c.from, n: theirs.length, grain: Math.round(r.stock[c.from!]!.grain) })
      near(favorOf(x.r, r.player, c.from!) - favorOf(r, r.player, c.from!), good ? 0 : -R.cardLetterAngry)
    }
    near(cardPreview(r, c, 0)!.chance!, 1 - R.cardLetterCaught)
    const b = pick(r, c, 1)
    near(favorOf(b.r, r.player, c.from!) - favorOf(r, r.player, c.from!), R.cardLetterFavor)
    assert.equal(b.line.spied, undefined)
  })
  it('옛 깃발: 벼슬을 주면 새 장수가 오고 정이 떨어지고, 에워싸면 도적을 맡길 때와 같은 확률로 갈린다', () => {
    const { r, c } = due('oldFlag')
    assert.equal(nationLives(r, c.from!), false)
    const h = mine(r)[0]!.id
    const a = pick(r, c, 0)
    assert.equal(a.r.heroes[c.guest!]?.faction, r.player)
    assert.equal(a.line.joined, c.guest)
    near(bond(a.r, h) - bond(r, h), -R.cardFlagBond)
    assert.ok(grain(a.r) < grain(r))
    near(cardPreview(r, c, 1)!.chance!, cardPreview(r, { kind: 'bandits', season: r.season, node: c.node! }, 2)!.chance!)
    const win = bySeed(r, c, 1, true), lose = bySeed(r, c, 1, false)
    assert.ok(iron(win.r) > iron(r) && alert(win.r, cap(r)) > alert(r, cap(r)) && hh(win.r, c.node!) === hh(r, c.node!))
    assert.ok(iron(lose.r) === iron(r) && hh(lose.r, c.node!) < hh(r, c.node!))
  })
  it('곳간의 쥐 떼: 풀면 넷째 몫이 나가고 고을마다 집이 늘고, 다락 곳간은 다음 가을걷이를 늘린다', () => {
    const { r, c } = due('granaryRats')
    const a = pick(r, c, 0)
    assert.equal(grain(r) - grain(a.r), Math.round(grain(r) * R.cardRatsGive))
    for (const id of own(r)) assert.ok(hh(a.r, id) > hh(r, id), id)
    near(bond(a.r, mine(r)[0]!.id) - bond(r, mine(r)[0]!.id), R.cardRatsBond)
    const b = pick(r, c, 1)
    assert.ok(grain(b.r) < grain(r) && iron(b.r) < iron(r))
    assert.equal(b.r.harvestMod?.[r.player]?.mul, R.cardRatsMul)
    // 쇠가 하나도 없어도 터지지 않는다
    const poor = copy(r)
    poor.stock[r.player]!.iron = 0
    assert.equal(cardPreview(poor, c, 1)!.sure.iron, undefined)
  })
  it('속국의 하소연: 덜어 주면 열두 달 동안 공물이 안 오다가 다시 오고, 받으면 곡식이 들어온다', () => {
    const { r, c } = due('vassalPlea')
    const k = pair(c.from!, r.player)
    r.relations![k]!.vassal = { lord: r.player, until: r.season + 23 }
    Object.assign(r.stock[c.from!]!, { grain: 5000, iron: 100 })
    const a = pick(r, c, 0)
    near(favorOf(a.r, r.player, c.from!) - favorOf(r, r.player, c.from!), R.cardPleaFavor)
    assert.deepEqual(a.line.waived, { faction: c.from, turns: R.cardPleaWaive * 3 })
    const paid = (x: Realm): number[] => {
      const out: number[] = []
      for (let t = r.season; t < r.season + 18; t++) {
        const lines: ReportLine[] = []
        x.season = t
        x.relations![k]!.vassal = { ...x.relations![k]!.vassal!, until: t + 12 } // 기한은 이 시험이 재는 것이 아니다
        if (t % 3 === 2) stepTribute(x, lines)
        if (lines.some((l) => l.kind === 'tribute')) out.push(t - r.season)
      }
      return out
    }
    assert.deepEqual(paid(copy(r)), [2, 5, 8, 11, 14, 17])
    assert.deepEqual(paid(a.r), [14, 17])
    assert.equal(waiveLeft(pick(r, c, 0).r, pick(r, c, 0).r.relations![k]!.vassal), R.cardPleaWaive * 3)
    const b = pick(r, c, 1)
    assert.ok(grain(b.r) > grain(r))
    near(favorOf(b.r, r.player, c.from!) - favorOf(r, r.player, c.from!), -R.cardFavorDown)
    assert.equal(b.r.relations![k]!.vassal!.waive, undefined)
  })
  it('지친 일꾼들: 쉬면 한 달 늦고, 먹이면 그대로, 밤에도 일하면 한 달 빠르다', () => {
    const { r, c } = due('tiredBuilders')
    const left = wonderLeft(r, r.player), h = mine(r)[0]!.id
    const a = pick(r, c, 0), b = pick(r, c, 1), d = pick(r, c, 2)
    assert.deepEqual([wonderLeft(a.r, r.player), wonderLeft(b.r, r.player), wonderLeft(d.r, r.player)], [left + 1, left, left - 1])
    assert.deepEqual([a.line.haste, b.line.haste, d.line.haste], [-1, undefined, 1])
    assert.ok(hh(a.r, c.node!) > hh(r, c.node!) && hh(d.r, c.node!) < hh(r, c.node!))
    near(bond(a.r, h) - bond(r, h), R.cardTiredBond)
    near(bond(d.r, h) - bond(r, h), -R.cardTiredBond)
    assert.ok(grain(b.r) < grain(r) && morale(b.r) > morale(r))
    // 단을 쉬는 중이면 다음 단에 걸린다 · 이번 달에 끝날 단은 더 당길 수 없으니 다음 단으로 넘어간다
    for (const busy of [undefined, r.season]) {
      const x = copy(r)
      const w = wonderWorkOf(x, x.player)!
      if (busy === undefined) delete w.busy
      else w.busy = busy
      const l0 = wonderLeft(x, x.player)
      assert.equal(wonderLeft(pick(x, c, 0).r, x.player), l0 + 1)
      assert.equal(wonderLeft(pick(x, c, 2).r, x.player), l0 - 1)
    }
  })
  it('각성한 장수를 보러 온 사람들: 보여 주면 집과 호감이, 맡기면 무예와 친밀이 오른다', () => {
    const { r, c } = due('awakenCrowd')
    know(r, ...others(r).slice(0, 2))
    const a = pick(r, c, 0)
    assert.ok(hh(a.r, cap(r)) > hh(r, cap(r)))
    for (const f of others(r).slice(0, 2)) near(favorOf(a.r, r.player, f) - favorOf(r, r.player, f), R.cardSkyFavor)
    const b = pick(r, c, 1)
    assert.equal(b.r.heroes[c.hero2!]!.mu - r.heroes[c.hero2!]!.mu, R.cardCrowdStat)
    assert.equal(b.r.heroes[c.hero2!]!.grown?.mu, R.cardCrowdStat)
    near(tieOf(b.r, c.hero!, c.hero2!) - tieOf(r, c.hero!, c.hero2!), R.cardCrowdTie)
    assert.match(b.lines.filter((l) => l.kind === 'grow').map((l) => reportText(r, b.r, l, r.player)).join(), new RegExp(`\\+${R.cardCrowdStat}`))
  })
  it('말이 소를 낳았다: 알리면 사기와 정이 오르고 이웃이 노하고, 제사하면 가을걷이가 는다', () => {
    const { r, c } = due('omenCalf')
    const f = others(r)[0]!, h = mine(r)[0]!.id
    const a = pick(r, c, 0)
    near(morale(a.r) - morale(r), R.cardSkyMorale)
    near(bond(a.r, h) - bond(r, h), R.cardCalfBond)
    near(favorOf(a.r, r.player, f) - favorOf(r, r.player, f), -R.cardFavorDown)
    const b = pick(r, c, 1)
    assert.ok(grain(b.r) < grain(r))
    assert.equal(b.r.harvestMod?.[r.player]?.mul, R.cardCalfMul)
  })
  it('의형제의 잔: 따라 주면 친밀과 정이, 군기를 앞세우면 사기가 오르고 둘의 정이 떨어진다', () => {
    const { r, c } = due('sworn')
    const a = pick(r, c, 0), b = pick(r, c, 1)
    near(tieOf(a.r, c.hero!, c.hero2!) - tieOf(r, c.hero!, c.hero2!), Math.min(R.cardSwornTie, R.tieMax - R.swornTie))
    for (const h of [c.hero!, c.hero2!]) { near(bond(a.r, h) - bond(r, h), R.cardSwornBond); near(bond(b.r, h) - bond(r, h), -R.cardSwornCold) }
    assert.ok(grain(a.r) < grain(r))
    near(morale(b.r) - morale(r), R.cardMorale)
  })
  it('나라가 크면 오가는 몫도 크다', () => {
    const small = due('captiveKin'), big = due('captiveKin')
    big.r.lastHarvest = 20000
    Object.assign(big.r.stock[big.r.player]!, { grain: 20000 })
    for (const i of [0, 1] as const) assert.ok(Math.abs(cardPreview(big.r, big.c, i)!.sure.grain!) > 5 * Math.abs(cardPreview(small.r, small.c, i)!.sure.grain!), `#${i}`)
  })
  it('고르지 않으면 잃는 것이 적은 쪽: 잡아 둔 장수도 곳간도 그대로고, 새 장수도 안 든다', () => {
    const none = (k: BoardKind): { r: Realm; c: Card; x: Realm } => { const { r, c } = due(k); const x = copy(r); x.card = structuredClone(c); resolveCard(x, [], []); return { r, c, x } }
    const kin = none('captiveKin')
    assert.equal(kin.x.heroes[kin.c.hero!]!.status, 'captive')
    const rats = none('granaryRats')
    assert.ok(grain(rats.x) > grain(rats.r) * 0.85)
    const flag = none('oldFlag')
    assert.equal(flag.x.heroes[flag.c.guest!], undefined)
    const plea = none('vassalPlea')
    assert.equal(plea.x.relations![pair(plea.c.from!, plea.r.player)]!.vassal!.waive, undefined)
    for (const k of BOARD_ORDER) assert.ok(cardPicks({ kind: k }).includes(cardFallback(k)), k)
  })
})

describe('내 판이 부르는 카드: 그새 바뀐 판', () => {
  const lose = (id: (c: Card) => string) => (r: Realm, c: Card): void => { r.nodes[id(c)]!.owner = null }
  const fall = (id: (c: Card) => string) => (r: Realm, c: Card): void => { for (const n of Object.values(r.nodes)) if (n.owner === id(c)) n.owner = null }
  const gone = (id: (c: Card) => string) => (r: Realm, c: Card): void => { delete r.heroes[id(c)] }
  /** 카드에 적힌 것이 사라진다 → 펴지도, 답을 걸지도 않는다 */
  const GONE: Partial<Record<BoardKind, Record<string, (r: Realm, c: Card) => void>>> = {
    captiveKin: { '그 장수가 없다': gone((c) => c.hero!), '풀려났다': (r, c) => { Object.assign(r.heroes[c.hero!]!, { status: 'free', captor: null }) }, '그 나라가 망했다': fall((c) => c.from!) },
    veterans: { '고을을 잃었다': lose((c) => c.node!) },
    elders: { '고을을 잃었다': lose((c) => c.node!) },
    refugees: { '고을을 잃었다': lose((c) => c.node!), '그 나라가 망했다': fall((c) => c.from!) },
    lostEnvoy: { '그 나라가 망했다': fall((c) => c.from!), '가던 나라가 망했다': fall((c) => c.to!) },
    oldFlag: {
      '도읍을 잃었다': lose((c) => c.node!), '그 사람이 남의 장수가 됐다': (r, c) => { const p = poolFree(r).find((h) => h.id === c.guest)!; r.heroes[p.id] = { ...structuredClone(p), faction: others(r)[0]!, status: 'free', captor: null } as Hero },
      '그 나라가 되살아났다': (r, c) => { freeTown(r).owner = c.from! },
    },
    vassalPlea: { '이제 섬기지 않는다': (r) => { r.relations = {} }, '그 나라가 망했다': fall((c) => c.from!) },
    tiredBuilders: { '고을을 잃었다': lose((c) => c.node!), '다 지었다': (r) => { r.wonderWorks = [] } },
    awakenCrowd: { '그 장수가 떠났다': gone((c) => c.hero!), '맡을 장수가 떠났다': gone((c) => c.hero2!), '고을을 잃었다': lose((c) => c.node!) },
    sworn: { '한 사람이 떠났다': gone((c) => c.hero2!), '한 사람이 붙잡혔다': (r, c) => { Object.assign(r.heroes[c.hero!]!, { status: 'captive', captor: others(r)[0]! }) } },
  }
  const same = (a: Card | null, b: Card): boolean => a !== null && a.kind === b.kind && a.hero === b.hero && a.hero2 === b.hero2 && a.node === b.node && a.from === b.from && a.to === b.to && a.guest === b.guest
  for (const k of BOARD_ORDER) {
    it(`${CARDS[k].name}: 그대로면 펴고, 사람·고을·나라가 사라지면 안 편다`, () => {
      const { r, c } = due(k)
      assert.ok(same(open(copy(r), c), c), `${k}: 그대로인데 안 폈다`)
      for (const [why, off] of Object.entries(GONE[k] ?? {})) {
        const x = copy(r)
        off(x, c)
        assert.equal(cardValid(x, c), false, `${k}: ${why}`)
        assert.ok(!same(open(copy(x), c), c), `${k}: ${why} (폈다)`)
        x.card = structuredClone(c)
        const lines: ReportLine[] = []
        resolveCard(x, [{ kind: 'card', faction: x.player, pick: 0 }], lines)
        assert.deepEqual(lines, [], `${k}: ${why} (답이 걸렸다)`)
      }
    })
    it(`${CARDS[k].name}: 한 계절 앞서 뽑아 둔 뒤 까닭이 풀리면 안 편다`, () => {
      for (const [why, off] of Object.entries(NOT[k])) {
        const { r, c } = due(k)
        off(r)
        assert.ok(!same(open(r, c), c), `${k}: ${why}`)
      }
    })
  }
  it('편 뒤에 곳간을 써 버려도 고른 답은 걸린다', () => {
    const { r, c } = due('granaryRats')
    r.stock[r.player]!.grain = 300
    assert.equal(pick(r, c, 1).line.harvest, Math.round((R.cardRatsMul - 1) * 100))
  })
  it('사람·나라·짝마다 한 번뿐인 카드는 스물네 달이 지나도 같은 이에게 다시 안 온다', () => {
    for (const k of ['captiveKin', 'oldFlag', 'awakenCrowd', 'sworn'] as const) {
      const { r, c } = due(k)
      assert.ok(same(open(r, c), c))
      assert.equal(r.cardSeen?.[onceKey(c)!], r.season, k)
      r.card = null
      r.season += R.cardSeenSeasons * 3 + 3
      assert.equal(isKind(r, k), false, k)
    }
    // 다른 포로가 있으면 그 어버이는 온다
    const { r, c } = due('captiveKin')
    open(r, c)
    r.card = null
    r.season += R.cardSeenSeasons * 3
    const next = captive(r)
    assert.equal(find(r, 'captiveKin')?.hero, next.id)
  })
})

describe('내 판이 부르는 카드: 같은 시드면 같은 카드', () => {
  it('까닭이 선 판에서 뽑은 것과 편 것이 같다', () => {
    for (const k of BOARD_ORDER) for (const seed of [1, 7]) {
      const { r } = due(k, seed)
      assert.deepEqual(possibleCards(copy(r)), possibleCards(copy(r)), k)
      const [a, b] = [copy(r), copy(r)]
      stepCards(a, [])
      stepCards(b, [])
      assert.deepEqual([a.card, a.cardNext, a.cardSeen], [b.card, b.cardNext, b.cardSeen], k)
    }
  })
  it('달을 넘긴 판도 같다 · 새 칸이 없는 옛 저장으로도 넘어간다', () => {
    const run = (): string => {
      let r = plain(3)
      for (const k of ['vassalPlea', 'tiredBuilders', 'awakenCrowd', 'sworn', 'granaryRats'] as const) SET[k](r)
      r = JSON.parse(JSON.stringify(r)) as Realm
      const out: string[] = []
      for (let i = 0; i < 9; i++) { r = advance(r, []).next; if (r.card != null) out.push(`${r.season}:${JSON.stringify(r.card)}`) }
      return out.join('\n')
    }
    const a = run()
    assert.equal(a, run())
    assert.ok(a.length > 0)
  })
})

describe('내 판이 부르는 카드: 글', () => {
  const slots = (s: string): string => (s.match(/\{[a-z]\}/g) ?? []).sort().join('')
  const all = (c: ReturnType<typeof cardInfo>): string[] => [c.name, c.line, c.ask, ...c.beats, ...c.opts.flatMap((o) => [o.name, o.does])]
  const specs = [...BOARD_ORDER.map((kind) => ({ kind })), { kind: 'refugees' as const, to: 'x' }, { kind: 'sworn' as const, pair: 'ww' as const }, { kind: 'sworn' as const, pair: 'mw' as const }]
  it('한국어와 영어에서 들어가는 자리의 수가 같고, 카드에 실린 것만 부른다', () => {
    const ko = specs.map((s) => all(cardInfo(s)))
    forceLang('en')
    const en = (() => { try { return specs.map((s) => all(cardInfo(s))) } finally { forceLang(null) } })()
    ko.forEach((xs, i) => xs.forEach((s, j) => {
      assert.equal(slots(en[i]![j]!), slots(s), `${specs[i]!.kind}: ${s} / ${en[i]![j]}`)
      assert.notEqual(en[i]![j], s, `${specs[i]!.kind}: 영어 글이 없다 (${s})`)
    }))
    const field = { a: 'hero', b: 'hero2', n: 'node', f: 'from', t: 'to', g: 'guest' } as const
    for (const k of BOARD_ORDER) {
      const { c } = due(k)
      for (const s of all(cardInfo(c))) for (const m of s.match(/\{[a-z]\}/g) ?? []) assert.ok(c[field[m[1] as keyof typeof field]] !== undefined, `${k}: ${m} (${s})`)
    }
  })
  it('자막은 짧고 답 이름은 세 마디 안이다 · 긴 줄표가 없다', () => {
    for (const s of specs) {
      const c = cardInfo(s)
      for (const b of c.beats) assert.ok(b.length <= 36, `${s.kind}: ${b} (${b.length}자)`)
      for (const o of c.opts) assert.ok(o.name.split(' ').length <= 3, `${s.kind}: ${o.name}`)
      for (const x of all(c)) assert.doesNotMatch(x, /—/, x)
    }
  })
  it('의형제의 맹세와 옛 깃발을 든 이의 말은 그 사람 얼굴과 함께 나온다 (두 말 다)', () => {
    const h = mine(plain())[0]!
    for (const kind of ['sworn', 'oldFlag'] as const) for (const lang of [null, 'en'] as const) {
      forceLang(lang)
      const says = (() => { try { return cardInfo({ kind }).beats.map((b) => sayOfBeat(saidBy(h, b))).filter((x) => x !== null) } finally { forceLang(null) } })()
      assert.equal(says.length, 1, `${kind} ${lang}`)
      assert.equal(says[0]!.hero, h.id)
      assert.doesNotMatch(says[0]!.line, /"/)
    }
  })
  it('그림 이름은 사건 카드마다 하나씩이고 서로 다르다', () => {
    const arts = BOARD_ORDER.map((k) => CARDS[k].art)
    assert.equal(new Set(arts).size, BOARD_ORDER.length)
    for (const a of arts) assert.match(a, /^event-[a-z-]+$/)
  })
  it('보고 줄이 한국어와 영어에서 다 멀쩡하다 (모든 카드 × 모든 답 × 되고 안 되고)', () => {
    for (const k of BOARD_ORDER) {
      const { r, c } = due(k)
      for (const i of cardPicks(c)) for (const x of cardPreview(r, c, i)!.chance === undefined ? [pick(r, c, i)] : [bySeed(r, c, i, true), bySeed(r, c, i, false)]) {
        const ko = x.lines.map((l) => reportText(r, x.r, l, r.player)).filter((s): s is string => s !== null)
        forceLang('en')
        const en = (() => { try { return x.lines.map((l) => reportText(r, x.r, l, r.player)).filter((s): s is string => s !== null) } finally { forceLang(null) } })()
        assert.equal(ko.length, en.length, `${k}#${i}`)
        assert.ok(ko.some((s) => s.includes(CARDS[k].name)), `${k}#${i}: ${ko.join(' / ')}`)
        for (const s of [...ko, ...en]) assert.doesNotMatch(s, /undefined|NaN|\{|\}|\?/, `${k}#${i}: ${s}`)
        for (const s of en) assert.doesNotMatch(s, /[가-힣]/, `${k}#${i}: ${s}`)
      }
    }
  })
})
