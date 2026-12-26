/**
 * 보급로가 끊긴 고을의 보고 글 (비평 12-26 #21):
 * 실어 온 군량으로 사기가 오른 달에 「보급로가 끊겼다 … 사기 최대 +1%p」만 적혀 앞뒤가 안 맞았다.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startYeongnam } from '../../src/realm/data/regions/yeongnam.ts'
import { reportText } from '../../src/realm/data/prose.ts'
import { reportEnAll } from '../../src/i18n/report-en.ts'
import type { ReportLine } from '../../src/realm/types.ts'

const r = startYeongnam(1, 'guya')
const node = r.factions['guya']!.capital
const line = (morale: number, lost: number): ReportLine => ({ kind: 'supply', faction: 'guya', node, grain: 0, lost, morale, isolated: true })

test('끊긴 길에서 사기가 오르면 까닭(실어 온 군량)을 함께 적는다', () => {
  const ko = reportText(r, r, line(1, 0), 'guya')!
  assert.ok(ko.includes('끊겼지만 실어 온 군량으로 버틴다') && ko.includes('사기 최대 +1%p'), ko)
  const en = reportEnAll(r, r, line(1, 0), 'guya')!
  assert.ok(en.includes('holds on the rations it carried') && en.includes('+1%'), en)
})

test('사기가 떨어지거나 군사가 이탈한 달은 옛 글 그대로', () => {
  const down = reportText(r, r, line(-3, 0), 'guya')!
  assert.ok(down.includes('보급로가 끊겼다.') && down.includes('-3%p') && !down.includes('버틴다'), down)
  const fled = reportText(r, r, line(1, 40), 'guya')!
  assert.ok(fled.includes('보급로가 끊겼다.') && fled.includes('이탈했다'), fled)
})

test('한 달 만에 선 일터는 「짓기 시작했다」 줄을 빼고 「섰다」만 (비평 12-26 #21)', () => {
  const start: ReportLine = { kind: 'work', faction: 'guya', node, what: 'yard', done: false }
  const done: ReportLine = { kind: 'work', faction: 'guya', node, what: 'yard', done: true }
  // 이미 섰다(짓는 중 목록에 없다) → 시작 줄은 없다 · 선 줄은 그대로
  assert.equal(reportText(r, r, start, 'guya'), null)
  assert.equal(reportEnAll(r, r, start, 'guya'), null)
  assert.ok(reportText(r, r, done, 'guya')!.includes('섰다'))
  // 여러 달 걸리는 일터는 짓는 중이라 시작 줄이 뜬다
  const going = { ...r, works: [{ faction: 'guya', node, what: 'yard' as const, done: r.season + 2, lot: 0 }] }
  assert.ok(reportText(r, going, start, 'guya')!.includes('짓기 시작했다'))
  assert.ok(reportEnAll(r, going, start, 'guya')!.includes('Work began'))
})
