/**
 * 사건 카드 영어 (12-07) — 영어 화면에서 카드 글이 한국어로 새지 않게: 모든 카드·세기·제천 대회를 영어로 열어 한글이 없는지 본다.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { forceLang } from '../../src/i18n/lang.ts'
import { CARDS, cardInfo } from '../../src/realm/data/cards.ts'

test('영어 화면의 사건 카드 글에 한글이 없다', () => {
  forceLang('en')
  try {
    const bad: string[] = []
    const look = (tag: string, c: ReturnType<typeof cardInfo>): void => {
      const all = [c.name, c.line, c.ask, ...c.beats, ...c.opts.flatMap((o) => [o.name, o.does])]
      for (const s of all) if (/[가-힣]/.test(s)) bad.push(`${tag}: ${s}`)
    }
    for (const kind of Object.keys(CARDS) as (keyof typeof CARDS)[]) {
      look(kind, cardInfo({ kind }))
      for (const sev of [1, 3] as const) look(`${kind}/sev${sev}`, cardInfo({ kind, sev }))
    }
    look('grandfest', cardInfo({ kind: 'skyfest', grand: true }))
    assert.deepEqual(bad, [])
  } finally { forceLang(null) }
})
