/** 다국어 틀 (docs/realm/I18N.md) — 한국어 출력이 그대로인지 · 영어 빠진 키 · 말 고르기 · 조사/복수 */
import { describe, it, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { ko } from '../src/i18n/ko.ts'
import { en, PENDING_EN } from '../src/i18n/en.ts'
import { forceLang, forcePointer, pickLang, t, tIn, tRaw } from '../src/i18n/index.ts'
import { clickWords } from '../src/i18n/pointer.ts'
import { dateLabel, seasonLabel, turnsLabel, turnWord } from '../src/realm/data/prose.ts'
import type { Clocked } from '../src/realm/calendar.ts'
import { chapterTag } from '../src/realm/data/campaign.ts'
import { TUT_STEPS, tutBandHtml, tutCss } from '../src/ui/realm/tutorial.ts'
import { FIRSTS } from '../src/ui/realm/firsts.ts'
import { raidBannerHtml } from '../src/ui/realm/raid-banner.ts'
import { BOARDS, boardHtml, slotsHtml, titleHtml, type FrontKit } from '../src/ui/realm/front.ts'

const kit: FrontKit = {
  art: '/a/', esc: (s) => s, icon: () => '', emblem: () => '', face: () => '', nations: () => [],
}

afterEach(() => forceLang(null))

describe('i18n 키', () => {
  it('한국어 키는 영어에 있거나 PENDING_EN 에 적혀 있다', () => {
    const missing = (Object.keys(ko) as (keyof typeof ko)[]).filter((k) => en[k] === undefined && !PENDING_EN.includes(k))
    assert.deepEqual(missing, [])
  })
  it('영어에 한국어에 없는 키가 없다', () => {
    assert.deepEqual(Object.keys(en).filter((k) => !(k in ko)), [])
  })
  it('같은 자리표를 쓴다 (영어가 {name} 을 빠뜨리지 않는다)', () => {
    const vars = (s: string): string[] => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]!).sort()
    for (const k of Object.keys(en) as (keyof typeof ko)[]) assert.deepEqual(vars(en[k]!), vars(ko[k]), k)
  })
  it('영어 글에 긴 줄표가 없다', () => {
    for (const v of [...Object.values(en), ...Object.values(ko)]) assert.ok(!String(v).includes('\u2014'))
  })
})

describe('말 고르기', () => {
  it('주소 > 저장 > 브라우저 > 한국어', () => {
    assert.equal(pickLang('?lang=en', 'ko', 'ko-KR'), 'en')
    assert.equal(pickLang('', 'en', 'ko-KR'), 'en')
    assert.equal(pickLang('', null, 'en-US'), 'en')
    assert.equal(pickLang('', null, 'ja-JP'), 'ko')
    assert.equal(pickLang('?lang=xx', 'zz', null), 'ko')
  })
})

describe('t()', () => {
  it('조사는 한국어에서만 붙고, 영어는 하나/여럿', () => {
    assert.equal(tIn('ko', 'title.new'), '새 게임')
    assert.equal(tIn('en', 'ago.min', { n: 1 }), '1 minute ago')
    assert.equal(tIn('en', 'ago.min', { n: 5 }), '5 minutes ago')
    assert.equal(tIn('ko', 'ago.min', { n: 5 }), '5분 전')
  })
  it('빈 영어는 한국어로 나가고 자리표 규칙은 한국어 것', () => {
    const k = 'title.new' as const
    const saved = en[k]
    delete en[k]
    try { assert.equal(tIn('en', k), '새 게임') } finally { en[k] = saved! }
  })
  it('기본은 한국어 (노드 시험)', () => {
    assert.equal(t('title.learnFirst'), '튜토리얼 · 형제의 강')
  })
})

describe('열전 배너의 목표와 위치', () => {
  const bounty = { stage: 'palisade', place: '목지 도읍', grain: 188, iron: 47, grainIcon: 'grain', ironIcon: 'iron' } as const
  it('목책 돌파가 제목이고 고을은 단독 토벌의 위치다', () => {
    forceLang('ko')
    assert.match(raidBannerHtml('/a/', bounty), /<b>목책 돌파<\/b><span>목지 도읍 인근 · 단독 토벌<\/span>/)
  })
  it('영어와 고을 표적 없는 열전에도 토벌 맥락이 보인다', () => {
    forceLang('en')
    assert.match(raidBannerHtml('/a/', { ...bounty, place: '' }), /<b>Palisade Breach<\/b><span>Solo Hunt<\/span>/)
  })
})

describe('첫 화면 한국어 출력은 그대로', () => {
  it('처음 켠 사람의 첫 화면', () => {
    const h = titleHtml(kit, null, null, '', true, '', '')
    assert.ok(h.includes('<img class="ltitle" src="/a/logo/title.png" alt="열국군웅전">'))
    assert.ok(h.includes('<button class="btn pri big" data-act="fr-tutorial">튜토리얼 · 형제의 강</button><button class="btn big" data-act="fr-new">새 게임</button></div>'))
  })
  it('불러온 판 목록', () => {
    const h = slotsHtml(kit, [{ seed: 7, nation: 'baekje', name: '백제', region: 'tutorial', season: 0, at: new Date().toISOString() }], 7)
    assert.ok(h.includes('<small class="slh">끝나지 않은 판</small>'))
    assert.ok(h.includes('aria-label="이 판 지우기">한 번 더 누르면 지웁니다</button>'))
    assert.ok(h.includes('· 방금</small>'))
  })
  it('판 고르기 머리', () => {
    const h = boardHtml(kit, true, new Set(BOARDS.map((b) => b.id)))
    assert.ok(h.includes('data-act="fr-back">‹ 처음으로</button><h2>시나리오 선택</h2>'))
    assert.ok(h.includes('<p class="fine">새 게임을 시작하면 지금 판은 끝난 판으로 기록됩니다.</p>'))
  })
  it('영어로는 갈아입는다', () => {
    forceLang('en')
    const h = titleHtml(kit, null, null, '', true, '', '')
    assert.ok(h.includes('New Game') && h.includes('alt="First Realms"'))
    assert.ok(!/[가-힣]/.test(h))
  })
})

describe('껍데기: 날짜 · 탭 · 배우는 판 · 처음 알림', () => {
  const mo = { season: 14, clock: 'month' } as unknown as Clocked
  const old = { season: 5 } as unknown as Clocked
  it('한국어 출력은 그대로', () => {
    assert.equal(seasonLabel(old), '2년 여름')
    assert.equal(turnsLabel(mo, 3), '3달')
    assert.equal(turnsLabel(old, 3), '3계절')
    assert.equal(turnWord(old), '계절')
    assert.equal(chapterTag(2), '2장')
    assert.equal(chapterTag(0), '튜토리얼')
    assert.equal(TUT_STEPS[0]!.name, '우리 땅')
    assert.equal(TUT_STEPS[1]!.text, '갈대울의 우리 군대 말(장수 얼굴)을 누르고, 밝아진 갯골 마을을 누르세요. 그리로 갑니다.')
    assert.ok(tutBandHtml(99, (x) => x).includes('<b>다 배웠습니다</b>'))
    assert.ok(tutCss().includes("content: '먼저 소식을 읽고 「확인」을 누르세요';"))
    assert.equal(FIRSTS[0]!.title, '고을지기')
    assert.equal(tIn('ko', 'tab.locked', { name: '외교', turns: '2달' }), '외교: 2달 뒤에 열립니다')
    assert.equal(tIn('ko', 'legend.war', { name: '백제' }), '백제와 싸우는 중')
    assert.equal(tIn('ko', 'legend.war', { name: '신라' }), '신라와 싸우는 중')
  })
  it('영어로는 갈아입는다', () => {
    forceLang('en')
    assert.equal(seasonLabel(old), 'Year 2, Summer')
    // 1월에 새해 — 「Year 2, Month 12」 다음
    assert.equal(seasonLabel({ season: 21, clock: 'month' }), 'Year 2, Month 12 · Winter')
    assert.equal(seasonLabel({ season: 22, clock: 'month' }), 'Year 3, Month 1 · Winter')
    assert.equal(dateLabel({ season: 22, clock: 'month' }), 'Y3 M1')
    assert.equal(turnsLabel(old, 1), '1 season')
    assert.equal(turnsLabel(old, 3), '3 seasons')
    assert.equal(chapterTag(2), 'Ch. 2')
    assert.equal(TUT_STEPS[0]!.name, 'Our Land')
    assert.equal(FIRSTS[0]!.title, 'Governor')
    assert.equal(tIn('en', 'tab.locked', { name: 'Diplomacy', turns: '2 months' }), 'Diplomacy: opens in 2 months')
    assert.equal(tIn('en', 'date.monthSeason', { y: 13, m: 3, s: 'Spring' }), 'Year 13, Month 3 · Spring')
    assert.ok(tutBandHtml(0, (x) => x).includes('1/10'))
  })
})

describe('이름표 표 (tn)', () => {
  it('영어 이름표가 한국어 표의 키를 다 덮고, 한국어는 옛 표 그대로', async () => {
    const P = await import('../src/realm/data/prose.ts')
    const { nameTable, enName } = await import('../src/i18n/names.ts')
    const B = await import('../src/ui/realm/battlefield.ts')
    const sets = [['good', P.GOOD_NAME], ['build', P.BUILD_NAME], ['unit', P.UNIT_NAME], ['ask', P.ASK_NAME], ['askKind', P.ASK_KIND_NAME], ['plot', P.PLOT_NAME], ['approach', B.APPROACH_NAME]] as const
    for (const [ns, tab] of sets) {
      const tb = tab as Record<string, string>
      for (const k of Object.keys(tb)) {
        assert.ok(enName(ns, k), `${ns}.${k}`)
        forceLang('ko'); assert.equal(nameTable(ns, tb)[k], tb[k])
        forceLang('en'); assert.equal(nameTable(ns, tb)[k], enName(ns, k))
      }
    }
  })
})

describe('첫 30분 (12-01): 이름 로마자 · 내용 글 · 한국어 그대로', () => {
  it('국어의 로마자 표기법 (소리 이음 · 비음화 · 유음화 · 「국」 떼기)', async () => {
    const { romanize } = await import('../src/i18n/roman.ts')
    const want: Record<string, string> = { 신라: 'Silla', 백제: 'Baekje', 고구려: 'Goguryeo', 가락국: 'Garak', 미추홀: 'Michuhol', 온조: 'Onjo', 혁거세: 'Hyeokgeose', 탐라: 'Tamna', 낙랑: 'Nangnang', 갯골: 'Gaetgol', '위례 도읍': 'Wirye Capital', '아차 마을': 'Acha Village', 종로: 'Jongno', 한라: 'Halla' }
    for (const [k, v] of Object.entries(want)) assert.equal(romanize(k), v, k)
  })
  it('익힌 이름만 영어 화면에서 바뀌고, 한국어 화면은 그대로', async () => {
    const { learnNames, nm } = await import('../src/i18n/roman.ts')
    learnNames(['골포 도읍'])
    assert.equal(nm('골포 도읍'), '골포 도읍')
    forceLang('en')
    assert.equal(nm('골포 도읍'), 'Golpo Capital')
    assert.equal(nm('군대'), '군대')
    assert.equal(tIn('en', 'hv.rest', { at: '골포 도읍', hurt: '' }), 'Resting at Golpo Capital')
  })
  it('내용 글: 한국어는 데이터 그대로 · 영어는 표 · 긴 줄표 없음', async () => {
    const { CONTENT_EN } = await import('../src/i18n/content-en.ts')
    const { CHAPTERS } = await import('../src/realm/data/campaign.ts')
    const { TRAIT, GRADE_NAME } = await import('../src/realm/data/traits.ts')
    const { STAT_NAME, GEAR_NAME } = await import('../src/realm/data/prose.ts')
    for (const v of Object.values(CONTENT_EN)) assert.ok(!v.includes('—'))
    assert.equal(CHAPTERS[0]!.name, '형제의 강')
    assert.equal(TRAIT['farmer']!.name, '농사꾼')
    assert.equal(GRADE_NAME.rare, '드묾')
    assert.equal(STAT_NAME.mu, '무예')
    assert.equal(GEAR_NAME.spear.ironTip, '쇠날 창')
    forceLang('en')
    assert.equal(CHAPTERS[0]!.name, 'River of Brothers')
    assert.equal(TRAIT['farmer']!.name, 'Farmer')
    assert.equal(STAT_NAME.mu, 'Might')
    assert.equal(GEAR_NAME.spear.ironTip, 'Iron-tipped spear')
  })
})

describe('예고편 화면 (12-01): 열전 글 · 사람 대명사 · 한국어 그대로', () => {
  it('열전 카드에 뜰 수 있는 이름·설명·조합·스테이지·두목은 영어 표에 다 있다', async () => {
    const { rk, rmsg } = await import('../src/i18n/raid.ts')
    const { POWERS, NODE_TEXT, COMBOS, KITS, nodeText, ultName } = await import('../src/raid/haebi.ts')
    const { GIANT_NAMES } = await import('../src/raid/giant.ts')
    const { HAEBI_STAGES } = await import('../src/tune/params.ts')
    forceLang('en')
    const left: string[] = []
    const chk = (s: string, f: (x: string) => string = rk): void => { if (/[가-힣]/.test(f(s))) left.push(s) }
    for (const p of Object.values(POWERS)) { chk(p.name); if (p.desc) chk(p.desc) }
    for (const k of Object.keys(KITS) as (keyof typeof KITS)[]) {
      const K = KITS[k]; chk(K.title); chk(K.weapon); chk(K.skill); chk(ultName(k, true), rmsg); chk(NODE_TEXT[k].a); chk(NODE_TEXT[k].b)
      for (const p of Object.keys(POWERS) as (keyof typeof POWERS)[]) { const x = nodeText(k, p); chk(x.name); if (x.desc) chk(x.desc, rmsg) }
    }
    for (const c of COMBOS) { chk(c.name); chk(c.desc) }
    for (const g of Object.values(GIANT_NAMES)) chk(g)
    for (const s of Object.values(HAEBI_STAGES) as { name: string; bossName: string; eliteName: string }[]) { chk(s.name); chk(s.bossName); chk(s.eliteName) }
    assert.deepEqual(left, [])
    assert.equal(rmsg('조합 강화 · 천 갈래 바람 3단계'), 'Combo up · Thousand Winds Lv 3')
    assert.equal(rmsg('구미호 격파 · 토벌 완료'), 'Gumiho defeated · Hunt complete')
  })
  it('한국어 화면에서는 받은 글 그대로', async () => {
    const { rk, rmsg, pn } = await import('../src/i18n/raid.ts')
    forceLang('ko')
    assert.equal(rk('천지개벽'), '천지개벽')
    assert.equal(rmsg('조합 개방 · 산 가르기'), '조합 개방 · 산 가르기')
    assert.equal(pn('해비'), '해비')
    assert.equal(t('raid.hud.dash'), '회피 Shift')
    assert.equal(t('raid.hud.streak', { n: 15 }), '15 연속 격파')
    assert.equal(t('raid.lv.reroll', { n: 3 }), '리롤 · 3회 남음')
  })
  it('바뀌는 장수를 부르는 영어 글에 he/him/his 가 없다', () => {
    for (const k of ['cw.capLine', 'cw.capHow', 'chr.kneel', 'tut.council.text', 'tut.persuade.text', 'tut.talk.text', 'rpt.joinTalk', 'rpt.wooTalkBy'] as const) {
      assert.ok(!/\b(he|him|his)\b/i.test(en[k] ?? ''), k)
    }
  })
})

describe('영어 글의 Tap 은 마우스 기기에서 Click (i18n/pointer.ts)', () => {
  const g = globalThis as { matchMedia?: unknown }
  const fake = (coarse: boolean): void => { g.matchMedia = (q: string) => ({ matches: q === '(pointer: coarse)' ? coarse : !coarse }) }
  afterEach(() => { delete g.matchMedia; forcePointer(null) })
  it('마우스 기기: Click · 낱말 경계 · 대소문자 · 꼬리', () => {
    fake(false); forcePointer(null)
    assert.equal(tIn('en', 'opening.skip'), 'Click to skip')
    assert.equal(tIn('en', 'duel.tap'), 'Click')
    assert.ok(!/\btap/i.test(tIn('en', 'tut.council.text')))
    assert.equal(clickWords('Tap, tap. Tapping taps tapped a Tapestry on tape'), 'Click, click. Clicking clicks clicked a Tapestry on tape')
    forceLang('en')
    assert.ok(!/\btap/i.test(tRaw('tut.talk.text')))
  })
  it('터치 기기: Tap 그대로', () => {
    fake(true); forcePointer(null)
    assert.equal(tIn('en', 'opening.skip'), 'Tap to skip')
    assert.equal(clickWords('Tap here'), 'Tap here')
  })
  it('matchMedia 가 없는 곳(노드)은 적힌 그대로 · 한 번만 잰다', () => {
    forcePointer(null)
    assert.equal(tIn('en', 'opening.skip'), 'Tap to skip')
    let asked = 0
    g.matchMedia = () => { asked++; return { matches: false } }
    forcePointer(null)
    tIn('en', 'opening.skip'); tIn('en', 'tut.council.text'); tIn('en', 'cn.next', { n: 1, m: 2 })
    assert.equal(asked, 1)
  })
  it('한글 글과 터치 전용 글은 그대로', () => {
    forcePointer('mouse')
    assert.equal(tIn('ko', 'opening.skip'), ko['opening.skip'])
    assert.equal(tIn('en', 'field.step.3.touch'), en['field.step.3.touch'])
    assert.equal(tIn('en', 'field.brief.touch'), en['field.brief.touch'])
  })
})
