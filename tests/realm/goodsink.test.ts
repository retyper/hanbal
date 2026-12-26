import { test } from 'node:test'
import assert from 'node:assert/strict'
import { goodsInk } from '../../src/ui/realm/goodsink.ts'

const pics = (h: string): string[] => [...h.matchAll(/icon\/([a-z-]+)\.png/g)].map((m) => m[1]!)
const words = (h: string): string => h.replace(/<[^>]*>/g, '')

test('물자와 수가 붙은 글은 그림 + 수가 된다 — 한글', () => {
  const h = goodsInk('모자람: 나무 12 · 곡식 5', 'A/')
  assert.deepEqual(pics(h).sort(), ['good-rice', 'good-wood'])
  assert.equal(words(h), '모자람: 12 · 5')
  assert.equal(words(goodsInk('곡식 +1,200섬을 돌려받았습니다', '')), '+1,200섬을 돌려받았습니다')
  assert.deepEqual(pics(goodsInk('곡식 +30 · 쇠 +4', '')), ['good-rice', 'treasure-iron-ingots'])
})

test('영어는 앞뒤 두 차례를 다 읽는다', () => {
  assert.equal(words(goodsInk('Build Kiln in Saro: 30 grain, 12 timber', '')), 'Build Kiln in Saro: 30, 12')
  assert.equal(words(goodsInk('Grain +30 · Iron +4', '')), '+30 · +4')
  assert.deepEqual(pics(goodsInk('Sell 10 for 7 grain · buy for 12', '')), ['good-rice'])
})

test('수가 없는 말과 다른 낱말은 그대로 둔다', () => {
  for (const s of ['곡식이 모자랍니다', '백성 3집이 옵니다', '정말 3번', 'Not enough grain', '12 grains of truth']) assert.equal(goodsInk(s, ''), s)
})

test('이스케이프는 그대로 — 글이 태그가 되지 않는다', () => {
  assert.ok(goodsInk('<b>곡식 3</b> & 끝', '').startsWith('&lt;b&gt;'))
  assert.ok(goodsInk('a & b', '').includes('&amp;'))
})
