import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ACTION_LESSONS, FIRSTS, GUIDE_TABS, lessonText } from '../../src/ui/realm/firsts.ts'
import { wipeable } from '../../src/ui/realm/wipe.ts'

test('첫 이용 안내마다 도감에 제목과 설명이 있다', () => {
  for (const id of ['field', ...FIRSTS.map(f => f.id), ...ACTION_LESSONS.map(([id]) => id), ...GUIDE_TABS.map(tab => 'tab-' + tab)]) {
    assert.ok(lessonText(id)?.title, id)
    assert.ok(lessonText(id)?.text, id)
  }
  assert.equal(lessonText('missing'), undefined)
})

test('본 기록은 기록 지우기로 지워진다 (다시 알려 준다)', () => {
  assert.ok(wipeable('hanbal.realm.firsts'))
})

test('알림 글은 존댓말로 끝나고 긴 줄표가 없다', () => {
  for (const f of FIRSTS) {
    assert.match(f.text, /니다\.$/, f.id)
    assert.ok(!f.text.includes('—'), f.id)
  }
})
