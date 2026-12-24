import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { CHIEF_LINE_EN } from '../../src/i18n/chief-en.ts'
import { forceLang } from '../../src/i18n/index.ts'
import { askSay } from '../../src/ui/realm/audience.ts'
import { CHIEF_LINE, CHIEF_SITS } from '../../src/ui/realm/chief-lines.ts'
import type { BaseKind } from '../../src/ui/realm/voice.ts'

afterEach(() => forceLang(null))

test('군장의 말 — 결 · 상황 · 적극/소극마다 영어가 있고 한글과 긴 줄표가 없다', () => {
  for (const k of Object.keys(CHIEF_LINE) as BaseKind[]) for (const s of CHIEF_SITS) {
    assert.equal(CHIEF_LINE_EN[k][s].length, 2)
    for (const line of CHIEF_LINE_EN[k][s]) assert.ok(line.trim() !== '' && !/[가-힣—]/.test(line), `${k} ${s}: ${line}`)
  }
})

test('사신의 청 — 영어 화면은 영어 자막 · 소리는 한국어 화면과 같은 파일', () => {
  for (const cast of ['a', 'b'] as const) {
    forceLang('ko')
    const ko = askSay('tribute', 'cautious', 'm-sage', cast)
    forceLang('en')
    const en = askSay('tribute', 'cautious', 'm-sage', cast)
    assert.match(ko.text, /[가-힣]/)
    assert.equal(en.text, CHIEF_LINE_EN['m-sage'].tribute[1])
    assert.equal(en.voice, ko.voice)
  }
})
