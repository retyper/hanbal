/**
 * 영어 화면에 한글 0 (형 12-25 점검) — 전략 회의의 말 · 끝 칭호 · 여는 VS 화면 · 고을 이름 · 크레딧 소리 목록 · 로딩 고지 · 전장 도움말
 * 한글이 남으면 그 글을 그대로 보여 준다. 긴 줄표도 함께 본다
 */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { SAYS_EN, VOLUNTEER_ASK_EN, VOLUNTEER_EN } from '../../src/i18n/council-en.ts'
import { tc } from '../../src/i18n/content.ts'
import { t, tk, tIn, type Key } from '../../src/i18n/index.ts'
import { ko } from '../../src/i18n/ko.ts'
import { forceLang } from '../../src/i18n/lang.ts'
import { tnFrom } from '../../src/i18n/names.ts'
import { learnRealmNames, rn } from '../../src/i18n/roman.ts'
import { whyL } from '../../src/i18n/seat-why.ts'
import { reportEnAll } from '../../src/i18n/report-en.ts'
import { annalOf } from '../../src/realm/data/annals.ts'
import { TAG_LINE } from '../../src/realm/data/prose.ts'
import { nameHtml } from '../../src/ui/realm/heroview.ts'
import { WISH_GRADE_NAME } from '../../src/realm/merchant.ts'
import { KYEOL_MIX, NATION_MIX } from '../../src/realm/data/armymix.ts'
import { REGION_IDS, regionNations, startRegion } from '../../src/realm/data/regions/index.ts'
import { approachMoves, matchupHints, movesOf } from '../../src/realm/estimate.ts'
import { titleOf } from '../../src/realm/title.ts'
import type { Realm } from '../../src/realm/types.ts'
import type { BattleLine } from '../../src/realm/warroom.ts'
import { openHtml } from '../../src/ui/realm/battlefield.ts'
import { councilAgendas } from '../../src/ui/realm/council-agenda.ts'
import { adviseMarch } from '../../src/ui/realm/council-lines.ts'
import { fill, NEED, type Move } from '../../src/ui/realm/council-says.ts'
import { parseSoundCredits } from '../../src/ui/realm/credits-sound.ts'
import { miniHtml, oddsWord, outlookHtml, pickBoxHtml, progressHtml, wallHtml, whoHtml } from '../../src/ui/realm/woo-view.ts'
import { soundHtml } from '../../src/ui/realm/credits.ts'

/** 태그와 그림 주소를 뺀 글 + 읽어 주는 이름 */
const textOf = (h: string): string => [h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' '), ...[...h.matchAll(/(?:aria-label|title|alt|data-more)="([^"]*)"/g)].map((m) => m[1]!)].join(' ')
function clean(s: string, where: string): void {
  assert.doesNotMatch(s, /[ㄱ-ㆎ가-힣]/, `${where}: ${/.{0,40}[ㄱ-ㆎ가-힣]+.{0,30}/.exec(s)?.[0]}`)
  assert.doesNotMatch(s, /—|undefined|NaN/, `${where}: ${s.slice(0, 200)}`)
}

describe('영어 화면에 한글이 없다', () => {
  before(() => forceLang('en'))
  after(() => forceLang(null))

  it('회유 창 — 맡길 장수 고르기 · 벽 · 어림 · 진행 (형 12-25)', () => {
    const r = startRegion('mahan', 7, regionNations('mahan')[0]!)
    learnRealmNames(r)
    const mine = Object.values(r.heroes).filter((h) => h.faction === r.player && h.status === 'free')
    const foe = Object.values(r.heroes).find((h) => h.faction !== r.player && h.status === 'free')!
    const by = mine[0]!
    const held = { ...foe, status: 'captive', captor: r.player, grudge: 1 } as typeof foe
    const k = { art: '', esc: (x: string) => x, bust: () => '', name: (x: string) => rn(x), icon: () => '', cost: () => '', grainIcon: 'grain', jobOf: () => null }
    const at = (persuade?: object): Realm => ({ ...r, heroes: { ...r.heroes, [foe.id]: { ...held, ...(persuade ? { persuade } : {}) } } }) as Realm
    const a = at()
    for (const [name, h] of [['pick', pickBoxHtml(k, a, r.player, foe.id, by.id)], ['who', whoHtml(k, a, foe.id, by, true)], ['none', whoHtml(k, a, foe.id, null, false)],
      ['wall', wallHtml(k, a, foe.id)], ['out', outlookHtml(k, a, foe.id, by.id)], ['prog', progressHtml(k, at({ by: by.id, resist: 3, since: 0 }), foe.id)], ['mini', miniHtml(k, at({ by: by.id, resist: 0, since: 0 }), foe.id)]] as const) {
      assert.ok(h.length > 20, name)
      clean(textOf(h), name)
    }
    for (const p of [0.7, 0.4, 0.2, 0.05]) clean(oddsWord(p), 'odds')
  })

  it('다른 판 장수의 이름과 사서, 고을 지형 설명이 영어로 나온다', () => {
    clean(textOf(nameHtml('읍차 가람')), 'Heroes book')
    for (const id of ['tut-onjo', 'jm-jumong', 'sr-aryeong', 'gj-suro', 'dm-gwaeyu']) {
      const a = annalOf(id)
      assert.ok(a, id)
      clean([a.name, a.book, ...a.lines].join(' '), id)
    }
    for (const [tag, line] of Object.entries(TAG_LINE)) clean(line, tag)
  })

  it('고을 이름, 상단 주문, 풍습 출처, 출정 상성은 영어 표에서 읽는다', () => {
    assert.equal(t('node.settled'), 'New Village')
    assert.equal(rn('부여 남쪽 수렁'), 'South Buyeo Mire')
    assert.equal(rn('부여 서쪽 목장'), 'West Buyeo Pastures')
    for (const grade of [1, 2, 3] as const) clean(t('wish.head', { g: tnFrom('wishGrade', String(grade), WISH_GRADE_NAME[grade]) }), '상단 주문')
    for (const sure of ['문헌', '고고학', '전승', '땅']) clean(tnFrom('sure', sure, sure), '풍습 출처')

    const r = startRegion('byeonhan-mini', 7, 'us')
    const capital = r.factions[r.player]!.capital
    for (const [edge, mix, expected] of [
      ['forest', { bow: 100 }, /Forest path.*archers/],
      ['field', { spear: 100 }, /Open road.*spearmen/],
      ['pass', { spear: 100 }, /Narrow mountain pass.*spearmen/],
    ] as const) {
      const hint = matchupHints(r, r.player, mix, capital, edge)[0]
      assert.ok(hint)
      assert.match(tnFrom('matchup', hint, hint), expected)
    }
  })

  it('한 군대와 두 군대를 구분하고 쇠의 수에 맞는 조사를 붙인다', () => {
    const vars = { to: 'Wirye', when: 'May' }
    assert.match(t('toast.gather', { ...vars, n: 1 }), /1 army gathers/)
    assert.match(t('toast.gather', { ...vars, n: 2 }), /2 armies gather/)
    const iron = Object.entries(ko).find(([, line]) => line.includes('쇠 {iron|을/를} 얻었다'))
    assert.ok(iron)
    assert.match(tIn('ko', iron[0] as Key, { iron: 2 }), /쇠 2를 얻었다/)
    assert.match(tIn('ko', iron[0] as Key, { iron: 3 }), /쇠 3을 얻었다/)
  })

  it('보고에는 무장한 실제 인원과 보가 있던 고을의 영어 이름이 나온다', () => {
    const r = startRegion('byeonhan-mini', 7, 'us')
    const node = r.nodes[r.factions[r.player]!.capital]!
    const armed = reportEnAll(r, r, { kind: 'court', faction: r.player, hero: r.factions[r.player]!.ruler!, seat: 'general', act: 'arm', n: 1, men: 40 }, r.player)
    assert.match(armed ?? '', /200 troops were armed/)
    const lost = reportEnAll(r, r, { kind: 'echoLost', faction: r.player, node: node.id }, r.player)
    assert.ok(lost !== null && lost.includes(rn(node.name)), String(lost))
    clean(lost, '잃은 보')
    assert.match(reportEnAll(r, r, { kind: 'end', outcome: 'lose', faction: r.player, path: 'conquest' }, r.player) ?? '', /Time ran out before we reached our goal/)
  })

  it('군대의 결 — 풀이와 출처', () => {
    for (const [table, defs] of [['kyeol', KYEOL_MIX], ['nation', NATION_MIX]] as const) for (const [id, d] of Object.entries(defs)) {
      if (d.source === '') continue
      const src = tc(`army.${id}.source`, d.source)
      assert.notEqual(src, d.source, id)
      clean(src, id)
      if (table === 'kyeol') clean(tk(`kyarmy.${id}`), id)
    }
  })

  it('못 하는 까닭 — 규칙이 한국어로 돌려주는 글이 모두 영어 표에 있다', () => {
    let n = 0
    for (const f of ['economy', 'expedition', 'wonders', 'works', 'palace']) {
      const src = readFileSync(new URL(`../../src/realm/${f}.ts`, import.meta.url), 'utf8')
      for (const m of src.matchAll(/return (?:[^'`\n]*\? )?(['`])([^'`\n]*[가-힣][^'`\n]*다)\1/g)) {
        clean(whyL(m[2]!.replace(/\$\{[^}]*\}/g, '3'))!, `${f}: ${m[2]}`)
        n++
      }
    }
    assert.ok(n >= 30, `${n}`)
  })

  it('회의 대사 표 — 결마다 처지마다 두 마디 · 곳과 숫자 자리가 다 있다', () => {
    for (const [tone, by] of Object.entries(SAYS_EN)) for (const mv of Object.keys(NEED) as Move[]) {
      const ls = by[mv]
      assert.ok(ls.length >= 2 && new Set(ls).size === ls.length, `${tone} ${mv}`)
      for (const l of ls) {
        for (const k of NEED[mv]) assert.ok(l.includes(`{${k}`), `${tone} ${mv} 에 {${k}} 가 없다: ${l}`)
        clean(l, `${tone} ${mv}`)
      }
    }
    for (const ls of Object.values(VOLUNTEER_EN)) for (const l of ls) clean(l, '나섬')
    for (const x of Object.values(VOLUNTEER_ASK_EN)) for (const l of [...x.leads, ...x.lead]) clean(l, '나섬')
    assert.equal(fill('{here}', { here: '골포 도읍' }), rn('골포 도읍'))
  })

  it('모든 판의 전략 회의 — 안건 · 까닭 · 말 · 길 조언', () => {
    let n = 0
    for (const region of REGION_IDS) for (let seed = 1; seed <= 3; seed++) {
      const nations = regionNations(region)
      const r = startRegion(region, seed, nations[seed % nations.length]!)
      learnRealmNames(r)
      for (const a of Object.values(r.armies).filter((x) => x.faction === r.player && x.march === null)) for (const m of movesOf(r, r.player, a).filter((x) => x.hostile)) {
        const aps = approachMoves(r, r.player, a, m)
        for (const ag of councilAgendas(r, r.player, a, m, aps, { canLead: () => true, rationNow: 2, rationCost: () => 10, grain: 1000 })) {
          const { voices, ...head } = ag
          clean(Object.values(head).filter((x) => typeof x === 'string').join(' '), `${region} ${ag.id}`)
          for (const v of voices) { n++; clean([v.line, v.label].join(' '), `${region} ${ag.id} ${v.move}`); assert.doesNotMatch(v.line, /[{}]/) }
        }
        const to = m.edge.a === a.at ? m.edge.b : m.edge.a
        for (const x of adviseMarch(r, r.player, a, to, aps)) clean(`${x.say} ${x.readSay}`, `${region} 길 조언`)
      }
    }
    assert.ok(n > 20, `말이 너무 적다 ${n}`)
  })

  it('끝 칭호 — 이름과 한 줄', () => {
    const outs = [{ kind: 'lose' }, ...['conquest', 'suzerain', 'ironsea', 'rite'].map((path) => ({ kind: 'win', path }))]
    for (const outcome of outs) {
      const tt = titleOf({ outcome } as unknown as Realm)!
      clean(`${tnFrom('endTitle', tt.name, tt.name)} ${tnFrom('endTitleLine', tt.name, tt.line)}`, tt.name)
    }
  })

  it('고을 이름 — 도읍을 빼앗아도 여는 화면은 지도와 같은 이름', () => {
    const r = startRegion('byeonhan-mini', 7, 'us')
    learnRealmNames(r)
    const ours = Object.values(r.armies).find((a) => a.faction === r.player)!
    const foe = Object.values(r.armies).find((a) => a.faction !== r.player && r.nodes[a.at]!.name.includes('도읍'))!
    const node = r.nodes[foe.at]!
    const next = structuredClone(r)
    ;(next.nodes[foe.at] as { name: string }).name = node.name.replace('도읍', '옛터')
    const line = {
      kind: 'battle', node: foe.at, attacker: ours.id, allies: [], pincer: false, defender: foe.faction, ambush: 'none', p: 0.5, outcome: 'win', captured: null, killed: null, militia: 0, atkFaction: r.player,
      start: { men: [300, 70], morale: [1, 1], heroes: [ours.hero, foe.hero], mix: [{ bow: 300 }, { horse: 70 }] },
    } as unknown as BattleLine
    const s = textOf(openHtml(r, next, line, r.player, '/', 300, 70))
    clean(s, 'VS')
    assert.ok(s.includes(rn(node.name)), `${rn(node.name)} 가 없다: ${s}`)
    clean(rn(next.nodes[foe.at]!.name), '옛터')
  })

  it('크레딧 소리 목록 — 한글·파일 이름·안쪽 메모 없음 · 출처와 이용허락은 다 있다', () => {
    const txt = readFileSync('public/realm/sfx/CREDITS.txt', 'utf8')
    const s = textOf(soundHtml(txt))
    clean(s, '크레딧')
    assert.doesNotMatch(s, /\.(ogg|mp3|wav)\b|LUFS|sfx\/|cand\//)
    const { rows } = parseSoundCredits(txt)
    assert.ok(rows.length > 300, `${rows.length}`)
    for (const x of rows) {
      assert.ok(x.title !== '', JSON.stringify(x))
      if (x.source === 'gemini') continue
      assert.ok(x.license !== '' && x.who !== '', `출처·이용허락이 빈다: ${JSON.stringify(x)}`)
    }
    // 장부의 원본 주소는 하나도 빠지지 않는다 (공공누리 · CC BY 는 출처 표시가 이용 조건)
    const kept = new Set(rows.map((x) => x.url))
    for (const l of txt.split('\n').filter((x) => /^\S+\.(ogg|mp3|wav)/.test(x) && /공공누리|CC BY/.test(x))) {
      const url = /https?:\/\/[^\s)]+/.exec(l)?.[0]
      if (url !== undefined) assert.ok(kept.has(url), `출처가 빠졌다: ${l.slice(0, 160)}`)
    }
    assert.match(s, /National Gugak Center/)
  })

  it('로딩 고지 — 영어 글이 첫 그림 전에 들어간다 · 전장 도움말', () => {
    const html = readFileSync('realm.html', 'utf8')
    const en = /spnote'\)\.textContent = '([^']+)'/.exec(html)
    assert.ok(en !== null, '영어 고지가 없다')
    clean(en[1]!, '고지')
    assert.ok(html.indexOf(en[0]) > html.indexOf('class="spnote"') && html.indexOf(en[0]) < html.indexOf('type="module"'), '첫 그림 전이 아니다')
    for (const k of ['field.guide.close', 'field.guide.ordersMouse', 'field.rotate.h', 'field.rotate.p', 'war.van.name', 'war.van.short', 'war.van.head', 'war.van.body'] as const) clean(t(k), k)
  })
})
