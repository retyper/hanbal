/**
 * 회유 대사 영어 (src/i18n/woo-talk-en · 12-07) — 한국어 묶음과 같은 열쇠·같은 모양 · 자리표가 하나도 빠지거나 생기지 않게.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RULER_HELD, WOO_TALK } from '../../src/realm/data/woo-talk/index.ts'
import { RULER_HELD_EN, WOO_TALK_EN } from '../../src/i18n/woo-talk-en/index.ts'

const holes = (s: string): string => (s.match(/\{\w+\}/g) ?? []).sort().join(',')
function walk(ko: unknown, en: unknown, at: string, bad: string[]): number {
  if (typeof ko === 'string') {
    if (typeof en !== 'string' || en === '') { bad.push(`${at}: 빠짐`); return 1 }
    if (/[가-힣]/.test(en)) bad.push(`${at}: 한글`)
    if (/[—–]/.test(en)) bad.push(`${at}: 긴 줄표`)
    if (en.length > 220) bad.push(`${at}: ${en.length}자`)
    if (holes(ko) !== holes(en)) bad.push(`${at}: 자리표 ${holes(ko)} ≠ ${holes(en)}`)
    return 1
  }
  if (typeof ko !== 'object' || ko === null || typeof en !== 'object' || en === null) { bad.push(`${at}: 모양`); return 0 }
  const kk = Object.keys(ko), ek = Object.keys(en)
  if (kk.join() !== ek.join()) bad.push(`${at}: 열쇠 ${kk.join()} ≠ ${ek.join()}`)
  return kk.reduce((n, k) => n + walk((ko as Record<string, unknown>)[k], (en as Record<string, unknown>)[k], `${at}.${k}`, bad), 0)
}

test('사람마다 회유 대사 영어가 한국어와 같은 모양', () => {
  const bad: string[] = []
  assert.deepEqual(Object.keys(WOO_TALK_EN).sort(), Object.keys(WOO_TALK).sort())
  const n = walk(WOO_TALK, WOO_TALK_EN, 'woo', bad) + walk(RULER_HELD, RULER_HELD_EN, 'ruler', bad)
  assert.deepEqual(bad, [])
  assert.ok(n > 4000, `줄 ${n}`)
})
