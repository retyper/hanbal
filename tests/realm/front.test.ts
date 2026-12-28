/**
 * 판의 앞과 끝 (front.ts — 형 2026-10-19: "게임 시작과 자동저장과 종료도 시스테믹하게")
 *
 *  - 첫 화면: 판이 있으면 "이어 하기"(나라 · 계절 · 도읍) · 끝난 판이면 이어 하기가 없다
 *  - 판 고르기: 넷 · 이기는 도음 수가 checkOutcome 과 같다
 *  - 서막 세 장 · 끝 화면의 연대기는 우리 일만 (남의 도읍 빼앗기는 안 적는다)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { menN } from '../../src/i18n/heads.ts'

import { NATIONS } from '../../src/realm/data/nations.ts'
import { YEONGNAM_NATIONS } from '../../src/realm/data/nations-yeongnam.ts'
import { SOUTH_NATIONS } from '../../src/realm/data/nations-south.ts'
import { WORLD_NATIONS } from '../../src/realm/data/nations-world.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { startYeongnam } from '../../src/realm/data/regions/yeongnam.ts'
import { josa } from '../../src/realm/data/prose.ts'
import { checkOutcome } from '../../src/realm/season.ts'
import type { RegionId } from '../../src/realm/types.ts'
import { BOARDS, PROLOGUE_STEPS, boardHtml, goalBeats, chronicleOf, endingHtml, prologueHtml, titleHtml, winNeed, type FrontKit } from '../../src/ui/realm/front.ts'

const KIT: FrontKit = {
  art: '/', esc: (s) => s, icon: (n) => `[${n}]`, emblem: (f) => `{${f}}`, face: (f) => `(${f})`,
  nations: (r: RegionId) => (r === 'yeongnam' ? YEONGNAM_NATIONS : r === 'south' ? SOUTH_NATIONS : r === 'world' ? WORLD_NATIONS : NATIONS),
}

describe('판의 앞과 끝', () => {
  it('캠페인 0~5장은 두 인물의 대화로 목표와 첫 지령을 전한다 · 한 번에 한 사람만 말한다', () => {
    const starts = [
      ['tutorial', 'baekje', 'tut-gaetgol'], ['mahan', 'baekje', 'mh-handeul'],
      ['seorabeol', 'saro', 'sr-yangsan-cap'], ['jumong', 'goguryeo', 'jm-biryu-cap'],
      ['gujibong', 'garak', 'gj-ado-cap'], ['daemusin', 'goguryeo', 'dm-biryusu'],
    ] as const
    for (const [region, nation, target] of starts) {
      const r = startRegion(region, 2, nation)
      const opening = prologueHtml(KIT, r, 0, 0), reply = prologueHtml(KIT, r, 0, 1), order = prologueHtml(KIT, r, PROLOGUE_STEPS - 1, 2)
      // 두 사람이 서 있고, 말하는 사람(on)은 한 명 · 다음 말에서 상대가 말한다
      assert.equal((opening.match(/class="sfig /g) ?? []).length, 2, region)
      assert.equal((opening.match(/class="sfig [lr] on"/g) ?? []).length, 1, region)
      assert.ok(opening.includes('class="sfig l on"') && reply.includes('class="sfig r on"'), region)
      assert.ok(opening.includes('class="sbox l"') && reply.includes('class="sbox r"'), region)
      assert.ok(order.includes(`data-opening-target="${target}"`), region)
      assert.ok(order.includes('승리 목표') && order.includes('data-act="pl-next"'), region)
      assert.doesNotMatch(order, /data-act="pl-skip"/, region)
    }
  })

  it('첫 화면 — 판이 있으면 이어 하기, 끝난 판이면 새 판만', () => {
    const r = startYeongnam(1, 'saro')
    const h = titleHtml(KIT, r, new Date().toISOString())
    assert.ok(h.includes('data-act="continue"') && h.includes('사로국') && h.includes('1년 봄') && h.includes(`도읍 1/${winNeed('yeongnam')}`))
    assert.ok(h.includes('최근 저장 · 방금'))
    assert.ok(!titleHtml(KIT, null, null).includes('continue'))
    r.outcome = { kind: 'lose', season: 3 }
    assert.ok(!titleHtml(KIT, r, null).includes('continue'))
  })

  it('판 고르기 다섯(배우는 판이 맨 위) · 이기는 도읍 수는 판정과 같은 값', () => {
    assert.equal(BOARDS.length, 5)
    assert.equal(BOARDS[0]!.id, 'tutorial')
    const h = boardHtml(KIT, false, undefined, undefined, 'campaign') + boardHtml(KIT, false, undefined, undefined, 'free')
    for (const b of BOARDS) assert.ok(h.includes(`data-v="${b.id}"`) && (b.id === 'tutorial' || h.includes(`도읍 ${winNeed(b.id)}곳`)))
    // 도읍을 winNeed 만큼 쥐면 checkOutcome 이 이김
    const r = startRegion('yeongnam', 2, 'saro') // 실제로 여는 판 — 타국 수가 정해져 있다 (rivals.ts)
    const caps = Object.values(r.factions).map((f) => f.capital).filter((c) => c !== r.factions['saro']!.capital)
    for (const c of caps.slice(0, winNeed('yeongnam') - 1)) r.nodes[c]!.owner = 'saro'
    assert.equal(checkOutcome(r), 'win')
  })

  it('서막 세 장 — 시대 · 우리 나라(군장) · 할 일', () => {
    const r = startYeongnam(1, 'saro')
    assert.equal(PROLOGUE_STEPS, 3)
    assert.ok(prologueHtml(KIT, r, 0).includes('기원후 2세기'))
    const you = prologueHtml(KIT, r, 1)
    assert.ok(you.includes('사로국') && you.includes(r.heroes[r.factions['saro']!.ruler!]!.name))
    // 셋째 장 = 승리 카드 한 장씩 (형 12-16) — 첫 카드는 정복 승리, 마지막 장에서 첫 봄을 연다
    const goal = prologueHtml(KIT, r, 2, 0)
    assert.ok(goal.includes(`<b>${winNeed('yeongnam')}</b>곳`) && goal.includes('정복 승리') && !goal.includes('첫 봄을 연다'))
    const lastGoal = prologueHtml(KIT, r, 2, goalBeats(r) - 1)
    assert.ok(lastGoal.includes('첫 봄을 연다') && lastGoal.includes('우리 도읍을 잃으면 집니다'))
  })

  it('끝 화면 — 연대기는 우리 일만 · 이긴 싸움을 센다', () => {
    const r = startYeongnam(1, 'saro')
    const cap = r.factions['guya']!.capital
    r.outcome = { kind: 'win', season: 9 }
    const h = endingHtml(KIT, r, [
      { s: 2, lines: [{ kind: 'take', faction: 'saro', node: cap }, { kind: 'take', faction: 'guya', node: 'x' }] },
      { s: 4, lines: [{ kind: 'relation', a: 'saro', b: 'dabeol', state: 'ally' }] },
    ])
    assert.ok(h.includes(`${josa(r.nodes[cap]!.name, '을', '를')} 쥐었다`), '조사는 받침 따라 — 「을(를)」 둘 다 적기 없이')
    assert.ok(!h.includes('을(를)'))
    assert.ok(h.includes('동맹을 맺었다'))
    assert.ok(h.includes('data-act="fr-again"') && h.includes('data-act="fr-look"'))
    // 새 게임이 눈에 띄고 무한 모드는 곁길 (형 10-24) · 12-25 부터 새 게임은 늘 보이는 아래 붙박이 칸, 무한 모드는 굴려야 나오는 글 끝
    const dock = h.slice(h.indexOf('class="endbtns enddock"')), body = h.slice(0, h.indexOf('class="endbtns enddock"'))
    assert.ok(/class="btn pri" data-act="fr-new"/.test(dock) && !body.includes('data-act="fr-new"'), '눈에 띄는 단추는 새 게임 (붙박이 칸)')
    assert.ok(body.includes('data-act="fr-endless"') && !dock.includes('data-act="fr-endless"') && !/class="btn pri" data-act="fr-endless"/.test(h), '무한 모드는 곁길')
    assert.ok(!h.includes('x를 쥐었다'), '남이 쥔 것은 우리 연대기에 없다')
    // 안 고른 보상 상자가 있으면 붙박이 칸에서 그것이 먼저, 새 게임은 그 곁 (비평 12-26 #17)
    const hc = endingHtml(KIT, r, [], '<button class="btn pri big tbopen" data-act="tomb-open">상자</button>')
    const dockC = hc.slice(hc.indexOf('class="endbtns enddock"'))
    assert.ok(/class="btn pri chestgo" data-act="tomb-open"/.test(dockC), '상자 단추가 붙박이 칸에')
    assert.ok(dockC.indexOf('data-act="tomb-open"') < dockC.indexOf('data-act="fr-new"') && !/class="btn pri" data-act="fr-new"/.test(dockC), '새 게임은 그 뒤 · 금빛은 하나')
    assert.ok(!dock.includes('data-act="tomb-open"'), '상자가 없으면 단추도 없다')
    assert.ok(h.includes('으로 다시') && !/국로 다시/.test(h), '「○○국으로 다시」 — 「골포국로」가 아니다')
  })
  it('기한이 지난 패배와 도읍을 빼앗긴 패배는 제목이 다르다', () => {
    const r = startYeongnam(1, 'saro')
    r.outcome = { kind: 'lose', season: 9 }
    assert.match(endingHtml(KIT, r, []), /기한 안에 뜻을 이루지 못했다/)
    r.nodes[r.factions['saro']!.capital]!.owner = 'guya'
    assert.match(endingHtml(KIT, r, []), /도읍이 무너졌다/)
  })

  it('본기 — 싸움은 서로 몇 명으로 붙어 몇 명 남았나 · 들인 장수는 누가 어디서 어떻게 (형 11-08)', () => {
    const r = startYeongnam(1, 'saro')
    const cap = r.factions['guya']!.capital
    const ours = Object.values(r.heroes).find((h) => h.faction === 'saro')!
    const theirs = Object.values(r.heroes).find((h) => h.faction === 'guya')!
    const battle = {
      kind: 'battle', node: cap, attacker: 'a1', allies: [], pincer: false, defender: 'guya', ambush: 'none', p: 0.7, outcome: 'rout',
      captured: theirs.id, killed: null, militia: 0, atkFaction: 'saro',
      start: { men: [3000, 2500], morale: [70, 60], heroes: [ours.id, theirs.id] },
      rounds: [{ na: 0.9, nd: 0.5 }, { na: 0.8, nd: 0.1 }],
    }
    const lost = { ...battle, node: r.factions['saro']!.capital, atkFaction: 'guya', defender: 'saro', outcome: 'win', captured: null, start: { men: [4000, 1200], morale: [70, 60], heroes: [theirs.id, ours.id] }, rounds: [{ na: 0.9, nd: 0.3 }] }
    const ch = chronicleOf(KIT, r, [
      { s: 2, lines: [battle as never] },
      { s: 3, lines: [{ kind: 'recruit', hero: theirs.id, faction: 'saro', how: 'persuade', by: ours.id, talk: true }] },
      { s: 4, lines: [lost as never] },
    ])
    const [won, rec, loss] = ch.events
    const guya = r.factions['guya']!.name
    assert.ok(won!.d!.includes(`${menN(3000)}명`) && won!.d!.includes(`${menN(2500)}명`), '서로 몇 명으로 붙었나')
    assert.ok(won!.d!.includes(`${menN(2400)}명`) && won!.d!.includes(`${menN(250)}명`), '끝났을 때 서로 몇 명 남았나')
    assert.ok(won!.d!.includes(theirs.name) && won!.d!.includes('사로잡았다'), '누구를 사로잡았나')
    assert.ok(rec!.t.includes(`사로잡은 ${guya} 장수`) && rec!.d!.includes('옥중에서') && rec!.d!.includes(ours.name), '누가 어디서 어떻게 우리 편이 됐나')
    assert.ok(loss!.lose === true && loss!.d!.includes(`${menN(4000)}명`) && ch.lost === 1, '진 싸움도 본기에 (끝 화면 필름엔 안 건다)')
  })
})

it('시나리오 고르기 첫 화면은 큰 갈래 둘(캠페인 · 자유 게임) · 고른 뒤에 그 갈래만 (형 12-15)', () => {
  const pick = boardHtml(KIT, false)
  assert.equal((pick.match(/data-act="fr-mode"/g) ?? []).length, 2)
  assert.ok(pick.includes('data-v="campaign"') && pick.includes('data-v="free"') && !pick.includes('data-act="fr-board"'))
  const camp = boardHtml(KIT, false, undefined, undefined, 'campaign'), free = boardHtml(KIT, false, undefined, undefined, 'free')
  assert.ok(camp.includes('bcards chaps') && !free.includes('bcards chaps'))
  assert.ok(free.includes('data-v="byeonhan-mini"') && !camp.includes('data-v="byeonhan-mini"'))
})

it('튜토리얼 다음으로 권하는 곳은 캠페인 1장 마한 · 1장을 이기면 딱지가 사라진다 (형 12-22)', () => {
  const open = new Set<RegionId>(['tutorial', 'byeonhan-mini', 'mahan'])
  const tag = '튜토리얼 다음은 여기'
  const modes = boardHtml(KIT, false, open, () => 0)
  assert.ok(modes.indexOf(tag) > modes.indexOf('data-v="campaign"') && modes.indexOf(tag) < modes.indexOf('data-v="free"'))
  assert.equal(boardHtml(KIT, false, open, () => 0, 'campaign').split(tag).length, 2)
  assert.ok(!boardHtml(KIT, false, open, () => 0, 'free').includes(tag))
  assert.ok(!boardHtml(KIT, false, open, (r) => (r === 'mahan' ? 1 : 0)).includes(tag))
})

it('groups unreleased chapters under one status while retaining their story previews', () => {
  const html = boardHtml(KIT, false, undefined, undefined, 'campaign')
  assert.equal((html.match(/준비 중/g) ?? []).length, 1)
  assert.ok(html.includes('자명고') && html.includes('삼성혈') && html.includes('나무 사자'))
  assert.ok(!html.includes('곧 열립니다'))
})
