/**
 * 회의가 지난 일을 말하는 때 (비평 12-26 #21): 6월(여름) 보고에 뜬 싸움을 7월 회의가 「지난 봄」이라 했다.
 * 기억은 달이 넘어가기 전 턴으로 적히니, 유저가 보고에서 본 달로 말한다.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startYeongnam } from '../../src/realm/data/regions/yeongnam.ts'
import { whenSaid } from '../../src/ui/realm/council-recall.ts'
import { monthly, seasonOf } from '../../src/realm/calendar.ts'
import { seasonLabel } from '../../src/realm/data/prose.ts'

test('달 시계: 봄 마지막 달에 풀려 여름 첫 달 보고에 뜬 싸움은 「이번 여름」', () => {
  const r = { ...startYeongnam(1, 'guya'), clock: 'month' as const }
  assert.ok(monthly(r))
  // 봄 마지막 달 턴을 찾는다 (그다음 턴이 여름)
  let s = 0
  while (!(seasonOf(r, s) === 'spring' && seasonOf(r, s + 1) === 'summer')) s++
  r.season = s + 2 // 여름 둘째 달의 회의
  const said = whenSaid(r, s)
  assert.ok(said.includes('여름') && said.startsWith('이번'), said)
  assert.ok(!said.includes('봄'), said)
})

test('같은 턴 안의 일은 그 턴의 계절 · 한 해 전 일은 지난해', () => {
  const r = { ...startYeongnam(1, 'guya'), clock: 'month' as const }
  r.season = 4
  assert.ok(whenSaid(r, 4).startsWith('이번'), whenSaid(r, 4))
  r.season = 20
  assert.ok(whenSaid(r, 2).startsWith('지난해') || /해 전/.test(whenSaid(r, 2)), whenSaid(r, 2))
})

test('해는 화면에 적힌 해로 센다: 3년 1월의 회의에서 1년 6월은 두 해 전 · 2년 1월은 지난해 (비평 12-27)', () => {
  const r = { ...startYeongnam(1, 'guya'), clock: 'month' as const }
  /** 보고에 `shown` 턴으로 뜬 일 — 기억은 한 턴 앞으로 적힌다 */
  const said = (shown: number): string => whenSaid(r, shown - 1)
  r.season = 22
  assert.equal(seasonLabel(r), '3년 1월 · 겨울')
  assert.equal(seasonLabel(r, 3), '1년 6월 · 여름')
  assert.equal(said(3), '두 해 전 여름')
  assert.equal(seasonLabel(r, 10), '2년 1월 · 겨울')
  assert.equal(said(10), '지난해 겨울')
  assert.equal(seasonLabel(r, 15), '2년 6월 · 여름')
  assert.equal(said(15), '지난 여름')
  // 같은 해 안의 지난 겨울은 「지난해」가 아니다
  r.season = 21
  assert.equal(seasonLabel(r), '2년 12월 · 겨울')
  assert.equal(said(10), '지난 겨울')
})
