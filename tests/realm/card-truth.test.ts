/**
 * 사건 카드의 글과 답이 판과 맞나 (비평 12-27: 카드 76곳이 판과 어긋났다)
 *
 *  - 하늘은 한 해에 한 얼굴 · 다툼과 연정은 한 고을에 있는 둘 · 고을 맡기 다툼은 빈 고을이고 답하면 정말 맡는다
 *  - 전리품 다툼은 요즘 이긴 싸움이 있어야 · 싸운 적 없는 둘에게 싸움 이야기를 하지 않는다
 *  - 혼례 값은 한 번 · 못 치르는 답은 잠기고 저절로 걸리지도 않는다 · 도적은 갈 수 있는 장수가 막는다
 *  - 붉은 돛 배의 허황옥 · 왕비는 신하와 소문나지 않는다 · 헛점괘도 이 판에 올 수 있는 일만
 *  - 보고 줄의 답 이름은 카드에 떠 있던 그대로 · 곧 오는 것의 가을걷이는 8월을 넘길 때
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { startRegion } from '../../src/realm/data/regions/index.ts'
import { CARDS, cardInfo } from '../../src/realm/data/cards.ts'
import { reportText } from '../../src/realm/data/prose.ts'
import { dexCatalog } from '../../src/realm/dex.ts'
import { cardCant, cardDefault, cardFits, cardPreview, guestOf, possibleCards, raidSender, resolveCard, stepCards } from '../../src/realm/events.ts'
import { freeHeroes } from '../../src/realm/echoes.ts'
import { canPost, canWed, heroAt, homeOf, inOnePlace, isRuler, wedCost } from '../../src/realm/heroes.ts'
import { noteMemory } from '../../src/realm/memory.ts'
import { runOver } from '../../src/realm/over.ts'
import type { Card, Hero, Realm, ReportLine } from '../../src/realm/types.ts'
import { quarrelBeats, romanceBeats } from '../../src/ui/realm/card-lines.ts'
import { comingOf } from '../../src/ui/realm/soon.ts'

type CardLine = Extract<ReportLine, { kind: 'card' }>
const world = (seed: number, as = 'saro'): Realm => {
  const r = startRegion('world', seed, as, (x) => { x.tier = 3 })
  delete r.known
  return r
}
/** 우리 장수 둘 (군주 말고) · 둘 다 도읍에 · 모자라면 떠돌이처럼 남의 장수를 데려온다 */
function duo(r: Realm, looks: readonly ['g' | 'w', 'g' | 'w'] = ['g', 'w']): [Hero, Hero] {
  const cap = homeOf(r, r.player)!
  const out: Hero[] = []
  for (const look of looks) {
    const h = Object.values(r.heroes).find((x) => x.look === look && x.status === 'free' && !isRuler(r, x.id) && !out.includes(x))!
    for (const a of Object.values(r.armies)) if (a.hero === h.id) a.hero = null
    h.faction = r.player; h.at = cap; h.post = null; delete h.spouse
    out.push(h)
  }
  return [out[0]!, out[1]!]
}
/** 도읍 말고 우리 고을 하나 */
function town(r: Realm): string {
  const cap = r.factions[r.player]!.capital
  const near = Object.values(r.edges).flatMap((e) => (e.a === cap ? [e.b] : e.b === cap ? [e.a] : []))
  const id = near.find((x) => r.nodes[x]!.kind !== 'sodo' && !Object.values(r.factions).some((f) => f.capital === x))!
  r.nodes[id]!.owner = r.player
  return id
}
const settle = (r: Realm, card: Card, pick: 0 | 1 | 2): CardLine => {
  r.card = card
  const lines: ReportLine[] = []
  resolveCard(r, [{ kind: 'card', faction: r.player, pick }], lines)
  return lines.find((l): l is CardLine => l.kind === 'card')!
}

describe('사건 카드가 판과 맞나: 뽑기', () => {
  it('풍년 조짐이 온 해에는 가뭄이 오지 않는다', () => {
    let dry = 0
    for (let seed = 1; seed <= 12; seed++) {
      const r = world(seed)
      dry += possibleCards(r, 3).filter((c) => c.kind === 'drought').length
      r.cardSeen = { bounty: 0 }
      assert.ok(!possibleCards(r, 3).some((c) => c.kind === 'drought'), `${seed}`)
    }
    assert.ok(dry > 0, '풍년이 없던 해에는 가뭄이 올 수 있어야 한다')
  })

  it('다툼은 한 고을에 있는 둘 사이에서만 난다', () => {
    const r = world(3)
    const [a, b] = duo(r)
    const c: Card = { kind: 'quarrel', season: r.season, hero: a.id, hero2: b.id, why: 'feast' }
    assert.ok(inOnePlace(r, a.id, b.id) && cardFits(r, c))
    b.at = town(r)
    assert.equal(cardFits(r, c), false)
    b.at = a.at; b.awayUntil = r.season + 3
    assert.equal(cardFits(r, c), false, '먼 길을 떠난 이')
    for (let seed = 1; seed <= 20; seed++) for (const x of possibleCards(world(seed), 0)) if (x.kind === 'quarrel') assert.ok(inOnePlace(world(seed), x.hero!, x.hero2!))
  })

  it('전리품 다툼은 요즘 이긴 싸움과 창고의 쇠가 있어야 · 고을 다툼은 맡은 이 없는 고을에서만', () => {
    const whys = (set: (r: Realm, a: Hero, b: Hero) => void): Set<string> => {
      const out = new Set<string>()
      for (let seed = 1; seed <= 40; seed++) {
        const r = world(seed)
        for (const h of freeHeroes(r, r.player)) h.status = 'dead' as Hero['status']
        const [a, b] = duo(r)
        set(r, a, b)
        for (const c of possibleCards(r, 0)) if (c.kind === 'quarrel') out.add(c.why!)
      }
      return out
    }
    assert.ok(!whys((r) => { r.stock[r.player]!.iron = 50 }).has('spoils'), '싸운 적이 없다')
    const won = (r: Realm, a: Hero): void => { a.mem = [{ s: r.season, k: 'battle', at: 'x', foe: 'y', res: 'won' }] as NonNullable<Hero['mem']> }
    assert.ok(!whys((r, a) => { won(r, a); r.stock[r.player]!.iron = 0 }).has('spoils'), '쇠가 없다')
    assert.ok(whys((r, a) => { won(r, a); r.stock[r.player]!.iron = 50 }).has('spoils'))
    assert.ok(whys((r) => { town(r) }).has('town'))
    assert.ok(!whys((r, a) => { a.post = town(r); a.at = a.post }).has('town'), '이미 맡은 이가 있다')
  })

  it('왕비는 신하와 소문나지 않는다', () => {
    const r = startRegion('seorabeol', 1, 'saro')
    const w = r.heroes['sr-aryeong'], man = Object.values(r.heroes).find((h) => h.faction === 'saro' && h.look === 'g' && !isRuler(r, h.id))
    assert.ok(w !== undefined && man !== undefined)
    assert.equal(canWed(r, 'saro', man.id, w.id), false)
  })

  it('헛점괘도 그 계절에 정말 올 수 있는 일만 본다', () => {
    let wrong = 0
    for (let seed = 1; seed <= 60; seed++) {
      const r = world(seed)
      for (const h of freeHeroes(r, r.player)) Object.assign(h, { traits: [...h.traits, 'shaman'] })
      const lines: ReportLine[] = []
      stepCards(r, lines)
      const o = lines.find((l) => l.kind === 'omen')
      if (o?.kind !== 'omen' || o.right) continue
      wrong++
      if (o.card !== null) assert.ok(possibleCards(r, 3).some((c) => c.kind === o.card), `${seed} ${o.card}`)
    }
    assert.ok(wrong > 0)
  })
})

describe('사건 카드가 판과 맞나: 답', () => {
  it('고을 다툼에서 고른 이가 정말 그 고을을 맡는다', () => {
    const r = world(3)
    const [a, b] = duo(r)
    const node = town(r)
    assert.ok(canPost(r, a.id, node))
    const line = settle(r, { kind: 'quarrel', season: r.season, hero: a.id, hero2: b.id, why: 'town', node }, 0)
    assert.equal(r.heroes[a.id]!.post, node)
    assert.equal(line.post, true)
    assert.match(reportText(r, { ...r, season: r.season + 1 }, line, r.player)!, /고을지기/)
  })

  it('혼례 값은 한 번만 나간다 · 모자라면 잠기고, 걸려도 곡식만 사라지지 않는다', () => {
    const r = world(3)
    const [a, b] = duo(r)
    const price = wedCost(r, a.id, b.id)
    const c: Card = { kind: 'romance', season: r.season, hero: a.id, hero2: b.id }
    r.stock[r.player]!.grain = price + 7
    assert.equal(cardCant(r, c, 0), false)
    const line = settle(r, c, 0)
    assert.equal(r.stock[r.player]!.grain, 7)
    assert.equal(line.grain, -price)
    assert.equal(r.heroes[a.id]!.spouse, b.id)

    const poor = world(3)
    const [x, y] = duo(poor)
    poor.stock[poor.player]!.grain = price - 1
    const c2: Card = { kind: 'romance', season: poor.season, hero: x.id, hero2: y.id }
    assert.equal(cardCant(poor, c2, 0), true)
    const l2 = settle(poor, c2, 0)
    assert.equal(poor.stock[poor.player]!.grain, price - 1)
    assert.equal(l2.short, true)
    assert.match(reportText(poor, { ...poor, season: poor.season + 1 }, l2, poor.player)!, /곡식이 모자라/)
  })

  it('값을 못 치르는 답은 저절로 걸리지 않는다', () => {
    const r = world(3)
    duo(r)
    const c: Card = { kind: 'bandits', season: r.season, node: r.factions[r.player]!.capital, sev: 2 }
    r.stock[r.player]!.grain = 500
    assert.equal(cardDefault(r, c), 0)
    assert.equal(cardCant(r, c, 0), false)
    // 달 처음에는 넉넉했는데 그달 다른 명령으로 다 써 버렸다
    const base = { grain: 500, iron: 0 }, left = { grain: 0, iron: 0 }
    assert.equal(cardCant(r, c, 0, left, base), true)
    assert.equal(cardDefault(r, c, left, base), 2)
  })

  it('도적을 막으러 가는 이: 길 위에 있거나 다친 장수는 빼고, 군주는 다른 이가 없을 때만', () => {
    const r = world(3)
    for (const h of freeHeroes(r, r.player)) h.mu = 1
    const [a, b] = duo(r)
    a.mu = 9; b.mu = 5
    assert.equal(raidSender(r)?.id, a.id)
    a.woundedUntil = r.season + 2
    assert.equal(raidSender(r)?.id, b.id)
    delete a.woundedUntil
    a.awayUntil = r.season + 2
    assert.equal(raidSender(r)?.id, b.id)
    for (const h of Object.values(r.heroes)) if (h.faction === r.player && !isRuler(r, h.id)) h.awayUntil = r.season + 2
    assert.ok(isRuler(r, raidSender(r)!.id))
  })

  it('붉은 돛: 첫 여름에 오고, 맞으면 허황옥이 우리 장수가 된다 · 돌아서면 포구에 머문다', () => {
    const at = (seed: number): Realm => { const r = startRegion('gujibong', seed, 'garak'); r.season = 3; r.card = null; return r }
    const r = at(1)
    const heo = (): Realm['heroes'][string] | undefined => r.heroes['gj-heo']
    assert.equal(heo(), undefined, '아직 배가 안 왔다')
    const c: Card = { kind: 'redsail', season: 3, node: 'gj-mangsan', guest: 'gj-heo' }
    assert.equal(guestOf(c.guest)?.name, '허황옥')
    r.stock['garak']!.grain = 400
    const l = settle(r, c, 1)
    assert.equal(heo()?.faction, 'garak')
    assert.equal(l.joined, 'gj-heo')
    assert.ok(!reportText(r, { ...r, season: 4 }, l, 'garak')!.includes('지나갔다'))
    let stay = 0
    for (let seed = 1; seed <= 12; seed++) {
      const x = at(seed)
      const y = settle(x, c, 0)
      if (y.good === true) { assert.equal(x.heroes['gj-heo']?.faction, 'garak'); continue }
      stay++
      assert.equal(x.wanderers?.find((w) => w.hero.id === 'gj-heo')?.node, 'gj-mangsan')
      assert.match(reportText(x, { ...x, season: 4 }, y, 'garak')!, /포구에 머문다/)
    }
    assert.ok(stay > 0)
    assert.ok(dexCatalog().some((d) => d.hero.id === 'gj-heo'), '영웅전에 있다')
  })
})

describe('사건 카드가 판과 맞나: 글', () => {
  it('싸운 적 없는 둘에게 싸움 이야기를 하지 않는다', () => {
    const r = world(3)
    const [a, b] = duo(r)
    const feast = quarrelBeats(r, { kind: 'quarrel', season: 0, why: 'feast', hero: a.id, hero2: b.id }, a, b).join(' ')
    assert.ok(!/지난 싸움|싸움터|목책|적에게|봄 제사/.test(feast), feast)
    const love = romanceBeats(r, { kind: 'romance', season: 0, hero: a.id, hero2: b.id }, a, b).join(' ')
    assert.ok(!/싸움터|죽을 고비/.test(love), love)
    const mem = [{ s: 0, k: 'battle', at: 'x', foe: 'y', res: 'won' }] as NonNullable<Hero['mem']>
    a.mem = structuredClone(mem); b.mem = structuredClone(mem)
    assert.match(quarrelBeats(r, { kind: 'quarrel', season: 0, why: 'feast', hero: a.id, hero2: b.id }, a, b).join(' '), /지난 싸움/)
  })

  it('그 싸움에 없던 이는 성문을 부쉈다고 하지 않는다', () => {
    const r = world(3)
    const [a, b] = duo(r)
    a.mu = 9; b.mu = 9
    a.mem = [{ s: 0, k: 'battle', at: 'x', foe: 'y', res: 'won' }] as NonNullable<Hero['mem']>
    const t = quarrelBeats(r, { kind: 'quarrel', season: 0, why: 'spoils', hero: a.id, hero2: b.id }, a, b)
    assert.equal(t.filter((s) => s.includes('성문 빗장')).length, 1)
    assert.ok(t.some((s) => s.includes('그 싸움터에 서 보지도')))
  })

  it('보고 줄의 답 이름은 카드에 떠 있던 그대로', () => {
    const r = world(3)
    const from = Object.keys(r.factions).find((f) => f !== r.player)!
    for (const [c, pick] of [
      [{ kind: 'fugitive', season: r.season, from }, 0], [{ kind: 'fugitive', season: r.season, from }, 1],
    ] as Array<[Card, 0 | 1]>) {
      const x = structuredClone(r)
      const line = settle(x, c, pick)
      const text = reportText(x, { ...x, season: x.season + 1 }, line, x.player)!
      assert.ok(text.includes(cardInfo(c).opts[pick]!.name), text)
      assert.ok(!text.includes(CARDS.fugitive.opts[pick]!.name), text)
    }
  })

  it('가을과 겨울에 고른 수확 몫은 「다음 가을」이다', () => {
    for (const [s, want] of [[3, '올가을'], [6, '다음 가을'], [9, '다음 가을']] as const) {
      const r = world(3)
      r.season = s
      const line = settle(r, { kind: 'smith', season: s, node: r.factions[r.player]!.capital }, 1)
      const text = reportText(r, { ...r, season: s + 1 }, line, r.player)!
      if (line.harvest !== undefined) assert.ok(text.includes(`${want} 수확`), `${s}: ${text}`)
      else assert.ok(cardPreview(r, { kind: 'smith', season: s }, 1) !== null)
    }
  })

  it('곧 오는 것: 가을걷이는 8월을 넘길 때 · 제사는 소도와 맞닿은 나라만', () => {
    const r = startRegion('world', 1, 'saro')
    const icon = (x: Realm, tip: RegExp): number | undefined => comingOf(x, x.player).find((c) => tip.test(c.tip))?.turns
    r.season = 5
    assert.equal(icon(r, /가을걷이/), 1)
    r.season = 6
    assert.equal(icon(r, /가을걷이/), 12)
    assert.equal(icon(startRegion('daemusin', 1, 'goguryeo'), /제사/), undefined)
  })
})

describe('이어 하는 판 · 회의의 기억 (비평 12-27)', () => {
  it('이긴 뒤 이어 하는 판은 끝난 판이 아니다', () => {
    const r = world(1)
    assert.equal(runOver(r), false)
    r.outcome = { kind: 'win', season: 3 } as Realm['outcome']
    assert.equal(runOver(r), true)
    r.endless = true
    assert.equal(runOver(r), false)
  })

  it('「기다린다」를 따른 뒤 그 나라에 지면 탈이 없었던 것이 아니다', () => {
    const r = world(1)
    const [a] = duo(r)
    const foe = Object.keys(r.factions).find((f) => f !== r.player)!
    a.mem = [{ s: r.season, k: 'council', how: 'wait', foe, at: heroAt(r, a.id)!, n: 1 }] as NonNullable<Hero['mem']>
    noteMemory(r, [], [], [])
    assert.equal(a.mem![0]!.res, 'ok')
    r.season++
    const lost = { kind: 'battle', atkFaction: foe, defender: r.player, node: 'x', outcome: 'win' } as unknown as ReportLine
    noteMemory(r, [lost], [], [])
    assert.equal(a.mem!.find((m) => m.k === 'council')!.res, 'lost')
  })
})
