/**
 * 이기는 법 — 진 싸움을 읽어 까닭을 짚고, 넘길 판 아홉 장을 까닭부터 늘어놓는다 (src/ui/realm/howwin.ts · 형 10-29)
 * 장마다 위 그림 밑에 짠 그림 · 맨 끝은 적은 군사로 대군을 이긴 좌원 싸움 (형 10-30)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { startRegion } from '../../src/realm/data/regions/index.ts'
import { advance } from '../../src/realm/season.ts'
import type { ReportLine } from '../../src/realm/types.ts'
import { P } from '../../src/tune/params.ts'
import { menN } from '../../src/i18n/heads.ts'
import { flagSrc } from '../../src/ui/realm/battlefield.ts'
import { CMD_ICON } from '../../src/field/mainCmdIcons.ts'
import { LESSON_ORDER, lessons, lossOf } from '../../src/ui/realm/howwin.ts'

function fake(outcome: 'lose' | 'win', men: [number, number]): { loss: ReturnType<typeof lossOf> } {
  const r0 = startRegion('byeonhan-mini', 7, 'us')
  const { next, report } = advance(r0, [])
  const ours = Object.values(r0.armies).find((a) => a.faction === r0.player)!
  const foe = Object.values(r0.armies).find((a) => a.faction !== r0.player && a.march === null)!
  const line = {
    kind: 'battle', node: foe.at, attacker: ours.id, allies: [], pincer: false, defender: foe.faction, ambush: 'none', p: 0.3, outcome,
    captured: null, killed: null, militia: 0, atkFaction: r0.player, start: { men, morale: [1, 1], heroes: [null, null] },
    rounds: [{ a: 'charge', d: 'hold', beat: 'd', push: 0.3, na: 0, nd: 0, ma: 0, md: 0 }],
  } as unknown as ReportLine
  return { loss: lossOf(r0, next, { ...report, lines: [...report.lines, line] }, r0.player) }
}

describe('이기는 법', () => {
  it('쳐서 졌으면 읽고 · 이겼으면 없다', () => {
    const { loss } = fake('lose', [80, 240])
    assert.ok(loss !== null)
    assert.equal(loss.causes[0], 'draft') // 적이 셋 배 — 머릿수가 첫 까닭
    assert.ok(loss.causes.length <= 3)
    assert.equal(fake('win', [80, 240]).loss, null)
  })
  it('판은 아홉 장 · 까닭이 앞에 · 좌원 싸움이 맨 끝', () => {
    const { loss } = fake('lose', [80, 240])
    const pages = lessons({ art: '/', flag: () => null, wait: () => 0, turns: (n) => `${n}달` }, loss)
    assert.equal(pages.length, LESSON_ORDER.length)
    assert.deepEqual(pages.slice(0, loss!.causes.length).map((p) => p.id), [...loss!.causes])
    assert.ok(pages.every((p) => p.html.includes('lsn-go')))
    // 그림 밑에 짠 그림(병사·깃발·숫자)이 붙고, 이번 싸움의 숫자는 그 짠 그림에 든다
    assert.ok(pages.every((p) => p.html.includes('lsn-pic') && p.html.includes('lsn-dg')))
    assert.ok(pages[0]!.html.includes(`적 ${menN(240)}`), '적 수는 보이는 눈금으로 (i18n/heads.ts hw.foeN)')
    const last = pages[pages.length - 1]!
    assert.equal(last.id, 'few')
    assert.ok(last.html.includes('좌원') && last.html.includes('삼국사기 고구려본기 신대왕 8년'))
  })
  it('전투 카드와 이기는 법은 같은 명령 그림을 쓴다', () => {
    const base = '/hanbal/realm/'
    const pages = lessons({ art: base, flag: () => null, wait: () => 0, turns: String }, null)
    for (const [id, cmds] of [['flag', ['hold', 'charge', 'open']], ['few', ['hold', 'pursue']]] as const) {
      const page = pages.find(p => p.id === id)!
      for (const cmd of cmds) {
        assert.equal(flagSrc(base, cmd), base + CMD_ICON[cmd])
        assert.ok(page.html.includes(`src="${flagSrc(base, cmd)}"`), cmd)
      }
    }
    assert.equal(flagSrc(base, 'art', 'snipe'), base + CMD_ICON.snipe)
    assert.equal(flagSrc(base, 'wake'), base + CMD_ICON.drum)
    assert.match(flagSrc(base, 'wake', undefined, 'fire'), /fx\/awaken\/beast-/)
  })

  it('띠의 시간 값은 맨 숫자', () => {
    assert.equal(typeof P.realm.howWinToastMs, 'number')
    assert.equal(typeof P.realm.howWinFreeShows, 'number')
  })
})
