/**
 * 사람이 나오는 사건의 자막·그림 (src/ui/realm/card-lines.ts)
 *
 *  - 이야기는 여덟아홉 장 — 배경 · 까닭 · 맞섬 · 걸린 것 (형 10-29: "3~4줄 가지고 무슨 스토리가 생기겠냐")
 *  - 내세우는 까닭은 그 장수가 잘하는 것, 깎아내리는 말은 상대가 못하는 것 (형 10-29: "아이들이 따른다고 고을 주인 자격이 있냐")
 *  - 부부 · 부모와 자식 · 한 핏줄이면 그 사이를 말하는 한 장이 붙는다
 *  - 그림은 성별로 — 사내 둘 기본 · 여인 둘 -ww · 남녀 -mw (먼저 나선 이가 여인이면 뒤집는다)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { CARDS, QUARREL_WHYS, cardInfoKo, type CardKind } from '../../src/realm/data/cards.ts'
import type { Card, Hero } from '../../src/realm/types.ts'
import { captureArt, cardArt, exileBeats, fugitiveBeats, heroArt, pairArt, quarrelBeats, romanceBeats, saidByEither, sayOfBeat, beatSteps } from '../../src/ui/realm/card-lines.ts'

const R = byeonhanMini(1)
const hero = (id: string, look: 'g' | 'w', more: Partial<Hero> = {}): Hero => ({
  id, name: id, faction: 'x', mu: 5, tong: 5, ryak: 5, chi: 5, deok: 5, uiri: 5, traits: [], look,
  status: 'free', captor: null, at: null, post: null, ...more,
})
const card = (why: Card['why'], more: Partial<Card> = {}): Card => ({ kind: 'quarrel', season: 0, hero: 'a', hero2: 'b', ...(why !== undefined ? { why } : {}), ...more })
const town = Object.keys(R.nodes)[0]!

describe('장수 다툼 자막', () => {
  it('이야기는 여덟 장 넘게 · 이름이 들어간다', () => {
    for (const why of ['spoils', 'town', 'feast'] as const) {
      const beats = quarrelBeats(R, card(why, { node: town }), hero('가람', 'g'), hero('누리', 'w'))
      assert.ok(beats.length >= 8, `${why} ${beats.length}장`)
      assert.ok(beats.some((s) => s.includes('가람')) && beats.some((s) => s.includes('누리')))
      assert.ok(beats.every((s) => !s.includes('{a}') && !s.includes('{b}')))
    }
  })

  it('고을을 맡겠다는 까닭은 잘하는 것에서, 깎아내림은 상대가 못하는 것에서', () => {
    const steward = hero('a', 'g', { chi: 9 })
    const brute = hero('b', 'g', { mu: 9, chi: 1 })
    const beats = quarrelBeats(R, card('town', { node: town }), steward, brute)
    assert.ok(beats.some((s) => s.includes('곳간과 물길을 셈할 줄 아는')))
    assert.ok(beats.some((s) => s.includes('셈 한 줄 못 하는')))
  })

  it('말투에 따라 높임이 다르다', () => {
    const young = hero('a', 'g', { traits: ['coward'] }) // 젊은이 결
    const x = quarrelBeats(R, card('spoils'), young, hero('b', 'g', { mu: 9 }))
    assert.ok(x.some((s) => s.includes('합니다') || s.includes('습니다')))
  })

  it('부부 · 부모와 자식 · 한 핏줄', () => {
    const a = hero('a', 'g', { spouse: 'b' })
    const b = hero('b', 'w', { spouse: 'a' })
    assert.ok(quarrelBeats(R, card('feast'), a, b).some((s) => s.includes('부부')))
    const mom = hero('a', 'w')
    const son = hero('b', 'g', { parents: ['a', 'z'] })
    assert.ok(quarrelBeats(R, card('town', { node: town }), mom, son).some((s) => s.includes('어머니와 아들이')))
    const s1 = hero('a', 'w', { parents: ['p', 'q'] })
    const s2 = hero('b', 'g', { parents: ['p', 'q'] })
    assert.ok(quarrelBeats(R, card('spoils'), s1, s2).some((s) => s.includes('남매')))
  })

  it('갓 자란 자식 장수 · 옛 저장(까닭 없음)도 덩이쇠 몫으로', () => {
    const kid = hero('a', 'g', { parents: ['p', 'q'], came: R.season })
    const beats = quarrelBeats(R, card(undefined), kid, hero('b', 'g'))
    assert.ok(beats.some((s) => s.includes('갓 자라')))
    assert.ok(beats[0]!.includes('덩이쇠'))
  })

  it('그림은 성별로', () => {
    const g = hero('a', 'g')
    const w = hero('b', 'w')
    assert.deepEqual(pairArt('event-quarrel-feast', g, hero('b', 'g')), { art: 'event-quarrel-feast', flip: false })
    assert.deepEqual(pairArt('event-quarrel-feast', hero('a', 'w'), w), { art: 'event-quarrel-feast-ww', flip: false })
    assert.deepEqual(pairArt('event-quarrel-feast', g, w), { art: 'event-quarrel-feast-mw', flip: false })
    assert.deepEqual(pairArt('event-quarrel-feast', hero('a', 'w'), hero('b', 'g')), { art: 'event-quarrel-feast-mw', flip: true })
    // 앞에 선 이 · 가르치는 이가 여인인 그림은 뒤집지 않고 따로 있다
    assert.deepEqual(pairArt('event-master-pupil', hero('a', 'w'), hero('b', 'g')), { art: 'event-master-pupil-wm', flip: false })
    assert.deepEqual(pairArt('event-rivals', g, w), { art: 'event-rivals-mw', flip: false })
  })

  it('한 사람이 크게 나오는 그림도 그 사람의 성별로 · 적어 둔 그림 파일이 다 있다', () => {
    const g = hero('a', 'g'), w = hero('b', 'w')
    assert.equal(cardArt('song', 'event-war-song', w, undefined).art, 'event-war-song-w')
    assert.equal(cardArt('feudPack', 'event-packed-saddle', g, w).art, 'event-packed-saddle-w')
    assert.equal(cardArt('exile', 'event-wanderer-arrives', undefined, undefined, g).art, 'event-wanderer-arrives-g')
    assert.equal(cardArt('poor', 'event-famine', w, undefined).art, 'event-famine', '사람이 안 나오는 그림은 그대로')
    assert.equal(captureArt(g, w), 'event-capture', '여인 군장 앞의 사내는 맨이름 그림')
    assert.equal(captureArt(g, g), 'event-capture-g')
    assert.equal(captureArt(w, g), 'event-capture-w')
    const src = readFileSync(new URL('../../src/ui/realm/card-lines.ts', import.meta.url), 'utf8')
    const table = src.slice(src.indexOf('const HERO_ART'), src.indexOf('export const heroArt'))
    const names = [...table.matchAll(/'(event-[a-z-]+)': \{([^}]*)\}/g)].flatMap((m) => [m[1]!, ...[...m[2]!.matchAll(/'(-[gw])'/g)].map((x) => m[1]! + x[1]!)])
    for (const b of ['event-quarrel-feast', 'event-quarrel-spoils', 'event-quarrel-town', 'event-sworn', 'event-feud-mended']) names.push(b, `${b}-ww`, `${b}-mw`)
    for (const b of ['event-rivals', 'event-master-pupil']) names.push(b, `${b}-ww`, `${b}-mw`, `${b}-wm`)
    names.push('event-capture-g')
    assert.ok(names.length > 40)
    for (const n of names) assert.ok(existsSync(new URL(`../../public/realm/event/${n}.jpg`, import.meta.url)), `그림 파일 없음: ${n}`)
  })

  // 12-27: 의자매 카드가 「큰 잔치」 그림의 여인 판(없는 파일)을 찾아 그림 자리가 비었다
  it('어떤 카드가 뜨든 · 누가 나오든 그림 파일이 있다', () => {
    const specs = (Object.keys(CARDS) as CardKind[]).flatMap((kind) => [
      { kind }, { kind, from: 'x' }, { kind, from: 'x', to: 'y' }, { kind, war: true as const }, { kind, calm: true as const }, { kind, early: true as const }, { kind, grand: true as const },
      ...(kind === 'quarrel' ? QUARREL_WHYS.map((why) => ({ kind, why })) : []),
      ...(kind === 'sworn' ? (['ww', 'mw'] as const).map((pair) => ({ kind, pair })) : []),
      ...(['raidAgain', 'raidChief', 'weirFull'].includes(kind) ? (['pirates', 'bandits', 'flood'] as const).map((was) => ({ kind, was: { kind: was } })) : []),
    ])
    const looks = ['g', 'w'] as const, none = new Set<string>()
    for (const c of specs) {
      const base = cardInfoKo(c).art
      for (const a of looks) for (const b of looks) for (const guest of looks) {
        const { art } = cardArt(c.kind, base, hero('a', a), hero('b', b), hero('c', guest))
        if (!existsSync(new URL(`../../public/realm/event/${art}.jpg`, import.meta.url))) none.add(`${c.kind}: ${art}`)
      }
      assert.ok(existsSync(new URL(`../../public/realm/event/${cardArt(c.kind, base, undefined, undefined).art}.jpg`, import.meta.url)), c.kind)
    }
    assert.deepEqual([...none], [])
  })
})

describe('쫓겨 온 사람 · 소도 · 연정 소문 자막', () => {
  it('쫓겨 온 사람 — 성별·특성에 맞게 · 배신 기질이면 위험을 말한다', () => {
    const other = Object.keys(R.factions).find((f) => f !== R.player)!
    const c: Card = { kind: 'exile', season: 0, guest: 'g', from: other }
    const w = exileBeats(R, c, hero('다솜', 'w', { traits: ['farmer', 'traitor'] }))
    assert.ok(w.length >= 6)
    assert.ok(w[0]!.includes('여인') && w[0]!.includes(R.factions[other]!.name))
    assert.ok(w.some((s) => s.includes('팔아넘겼다')) && w.some((s) => s.includes('등에 칼')))
    assert.equal(heroArt('event-wanderer-arrives', hero('g', 'g')), 'event-wanderer-arrives-g')
  })

  it('소도 — 내놓으라는 나라가 있을 때만 새 글', () => {
    const other = Object.keys(R.factions).find((f) => f !== R.player)!
    assert.equal(fugitiveBeats(R, { kind: 'fugitive', season: 0 }), null)
    const b = fugitiveBeats(R, { kind: 'fugitive', season: 1, from: other })!
    assert.ok(b.length >= 6 && b.some((s) => s.includes(`${R.factions[other]!.name} 사신`)))
  })

  it('연정 소문 — 이름이 들어가고 · 같은 결이면 둘째는 다른 말', () => {
    const c: Card = { kind: 'romance', season: 0, hero: 'a', hero2: 'b' }
    const beats = romanceBeats(R, c, hero('바위', 'g', { mu: 9 }), hero('물결', 'g', { mu: 9 }))
    assert.ok(beats.length >= 8 && beats[0]!.includes('바위') && beats[0]!.includes('물결'))
    const say = beats.map(sayOfBeat).filter((x) => x !== null)
    assert.ok(say.length >= 2)
    assert.notEqual(say[0]!.line, say[1]!.line)
  })
})

describe('자막 묶음 (비평 12-26 #24: 한 줄짜리 글 넷을 네 번 눌렀다)', () => {
  const say = (h: string, l: string): string => `\u0001${h}\u0001${l}`
  it('이어진 짧은 해설 줄은 둘씩 한 묶음 · 셋 이상은 안 뭉친다', () => {
    assert.deepEqual(beatSteps(['비가 오지 않는다.', '논이 갈라진다.', '소도에서 북이 운다.', '사람들이 하늘을 본다.'], 64), [['비가 오지 않는다.', '논이 갈라진다.'], ['소도에서 북이 운다.', '사람들이 하늘을 본다.']])
  })
  it('두 사람이 주고받는 짧은 말은 한 묶음 · 한 사람이 잇는 말과 긴 말은 따로 (12-27)', () => {
    assert.deepEqual(beatSteps([say('h1', '내가 먼저 넘었소!'), say('h2', '길은 내가 열었소!'), '둘 다 칼을 쥔다.'], 64).map((x) => x.length), [2, 1])
    assert.deepEqual(beatSteps([say('h1', '하나.'), say('h1', '둘.')], 64).map((x) => x.length), [1, 1])
    assert.deepEqual(beatSteps([say('h1', '가'.repeat(40)), say('h2', '나'.repeat(40))], 64).map((x) => x.length), [1, 1])
    assert.deepEqual(beatSteps([say('h1', '하나.'), say('h2', '둘.'), say('h1', '셋.')], 64).map((x) => x.length), [2, 1])
  })
  it('영어 자막의 「"말": {a}」 도 그 사람의 말로 그린다', () => {
    const a = { id: 'h1' } as Hero, b = { id: 'h2' } as Hero
    assert.deepEqual(sayOfBeat(saidByEither('"The townsfolk follow me.": {b}', a, b)), { hero: 'h2', line: 'The townsfolk follow me.' })
    assert.equal(sayOfBeat(saidByEither('Neither will back down.', a, b)), null)
  })
  it('장수의 말은 늘 한 줄씩 · 긴 해설도 혼자', () => {
    const long = '가'.repeat(70)
    const s = beatSteps(['짧은 줄.', say('h1', '말입니다.'), '다음 줄.', long, '끝 줄.'], 64)
    assert.deepEqual(s.map((x) => x.length), [1, 1, 1, 1, 1])
    assert.ok(sayOfBeat(s[1]![0]!) !== null)
  })
  it('한도가 0 이면 옛날처럼 한 줄씩 · 줄을 잃지 않는다', () => {
    const b = ['하나.', '둘.', '셋.']
    assert.deepEqual(beatSteps(b, 0), [['하나.'], ['둘.'], ['셋.']])
    assert.deepEqual(beatSteps(b, 64).flat(), b)
  })
})
