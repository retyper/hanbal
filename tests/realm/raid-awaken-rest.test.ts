// 12-15 형 「각성캐릭 보내고 나면 한달만에 오지말고 3개월로해」
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { markRaid, raidOpen, raidRestLeft } from '../../src/realm/raid-month.ts'
import type { Realm } from '../../src/realm/types.ts'

const realm = (ascended: boolean) => ({ season: 10, clock: 'month', raidRuns: {}, heroes: { a: { ascended }, b: { ascended: false } } }) as unknown as Realm

test('각성한 장수는 열전에 다녀오면 석 달 뒤에야 다시 나간다 · 다른 장수는 다음 달이면 된다', () => {
  const r = realm(true) as { season: number } & Realm
  markRaid(r, 'a')
  for (const [t, open] of [[11, false], [12, false], [13, true]] as const) {
    r.season = t
    assert.equal(raidOpen(r, 'a'), open, `${t}달`)
  }
  assert.equal(raidRestLeft({ ...r, season: 11 }, 'a'), 2)
})
test('각성 안 한 장수는 쉼이 없다', () => {
  const r = realm(false) as { season: number } & Realm
  markRaid(r, 'a'); r.season = 11
  assert.equal(raidOpen(r, 'a'), true)
})
test('쉬는 장수 기록은 다른 장수가 나가도 남는다', () => {
  const r = realm(true) as { season: number } & Realm
  markRaid(r, 'a'); r.season = 11; markRaid(r, 'b'); r.season = 12
  assert.equal(raidOpen(r, 'a'), false)
})
