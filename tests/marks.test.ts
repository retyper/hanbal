/**
 * 글 속 이모지 → 게임 표식 (src/ui/marks.ts · 12-27)
 *
 *  - 표식마다 그림이 있다
 *  - 앞뒤 글과 차례를 잃지 않는다
 *  - 글 표(한국어 · 영어)에 표식이 없는 이모지가 새로 들어오면 여기서 걸린다: 그대로 두면 기기마다 다른 그림으로 나온다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { MARKS, markParts } from '../src/ui/marks.ts'
import { ko } from '../src/i18n/ko.ts'
import { en } from '../src/i18n/en.ts'

/** 글자꼴로 그려지는 것 — 빛깔 그림이 아니라 글꼴의 한 빛깔 기호 */
const PLAIN = new Set([...'▶◀↔↕↩↪☆★✓✔✕✖✗♡☀☁☂☎☑☺♠♣♦™©®〰〽'])

describe('글 속 이모지', () => {
  it('표식마다 그림이 있다', () => {
    for (const [e, m] of Object.entries(MARKS)) assert.ok(existsSync(`public/realm/icon/${m.split(' ')[0]}.png`), `${e} ${m}`)
  })
  it('글을 조각내도 차례와 글자가 그대로', () => {
    assert.equal(markParts('전투 개시'), null)
    assert.deepEqual(markParts('⚔ 전투 개시'), [{ mark: 'sy-war', was: '⚔' }, { text: ' 전투 개시' }])
    assert.deepEqual(markParts('⚔️'), [{ mark: 'sy-war', was: '⚔' }])
    const s = '앞 🔒 가운데 ⏳3달 🔒끝'
    assert.equal(markParts(s)!.map((x) => ('text' in x ? x.text : x.was)).join(''), s)
  })
  it('글 표에 표식 없는 이모지가 없다', () => {
    const bad: string[] = []
    for (const [k, v] of [...Object.entries(ko), ...Object.entries(en)]) {
      for (const c of String(v).match(/\p{Extended_Pictographic}/gu) ?? []) if (MARKS[c] === undefined && !PLAIN.has(c)) bad.push(`${k} ${c}`)
    }
    assert.deepEqual(bad, [])
  })
})
