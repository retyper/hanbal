import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ACTION_LESSONS, FIRSTS, GUIDE_TABS, firstLine, lessonText, withFirstLine } from '../../src/ui/realm/firsts.ts'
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

test('탭 설명도 존댓말이고, 처음 한 번만 판 제목 바로 밑에 적힌다 (12-26 떠 있는 상자가 장수 이름을 덮었다)', () => {
  for (const tab of GUIDE_TABS) assert.match(lessonText('tab-' + tab)!.text, /니다\.$/, tab)
  const line = firstLine('tab-army')
  assert.equal(line, lessonText('tab-army')!.text)
  assert.equal(firstLine('tab-army'), '')
  assert.equal(withFirstLine('<h3>군대</h3><div>장수</div>', line), `<h3>군대</h3><p class="tabfirst">${line}</p><div>장수</div>`)
  assert.equal(withFirstLine('<div class="nhead"><h3>나라</h3></div>', '말'), '<p class="tabfirst">말</p><div class="nhead"><h3>나라</h3></div>')
  assert.equal(withFirstLine('<h3>군대</h3>', ''), '<h3>군대</h3>')
})
