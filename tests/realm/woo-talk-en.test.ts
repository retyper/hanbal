/**
 * 회유 대사 영어 (src/i18n/woo-talk-en · 12-07) — 한국어 묶음과 같은 열쇠·같은 모양 · 자리표가 하나도 빠지거나 생기지 않게.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RULER_HELD, WOO_TALK } from '../../src/realm/data/woo-talk/index.ts'
import { KIND_HELD_EN, KIND_SPEAK_EN, RULER_HELD_EN, WOO_TALK_EN } from '../../src/i18n/woo-talk-en/index.ts'
import { forceLang } from '../../src/i18n/lang.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import type { WooApproach, WooReact } from '../../src/realm/types.ts'
import { wooKneelLine, wooLordLine, wooNotYetLine, wooOpenLine, wooPitchLine, wooReactLine, wooWonLine } from '../../src/ui/realm/woo-lines.ts'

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

const leaves = (x: unknown): string[] => (typeof x === 'string' ? [x] : Object.values(x as object).flatMap(leaves))

test('성격 묶음 아홉도 군주 묶음 · 사람 묶음과 같은 모양이고 자리표가 맞다', () => {
  const bad: string[] = []
  const shape = (a: unknown, b: unknown, at: string): void => {
    if (typeof a === 'string') {
      if (typeof b !== 'string' || b === '' || b.length > 220 || /[가-힣—–]/.test(b)) bad.push(`${at}: ${String(b).slice(0, 40)}`)
      return
    }
    const ak = Object.keys(a as object), bk = Object.keys((b ?? {}) as object)
    if (ak.sort().join() !== bk.sort().join()) { bad.push(`${at}: 열쇠`); return }
    for (const k of ak) shape((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${at}.${k}`)
  }
  const speak0 = Object.values(WOO_TALK)[0]!.speak
  assert.equal(Object.keys(KIND_HELD_EN).length, 9)
  assert.deepEqual(Object.keys(KIND_SPEAK_EN), Object.keys(KIND_HELD_EN))
  const lines: string[] = []
  for (const [k, h] of Object.entries(KIND_HELD_EN)) {
    shape(RULER_HELD, h, k)
    shape(speak0, KIND_SPEAK_EN[k as keyof typeof KIND_SPEAK_EN], k)
    const s = KIND_SPEAK_EN[k as keyof typeof KIND_SPEAK_EN]
    for (const g of s.gain) if (!g.includes('{grain}')) bad.push(`${k}: 이익 줄에 곡식이 없다`)
    if (!s.bond.kin.includes('{rel} {kin}') || !s.bond.home.includes('{home}') || !h.kin.includes('{rel} {kin}')) bad.push(`${k}: 인연 자리표`)
    if (!s.cause.alone.includes('{jail}')) bad.push(`${k}: 갇힌 동안`)
    lines.push(...leaves(h), ...leaves(s))
  }
  assert.deepEqual(bad, [])
  assert.equal(new Set(lines).size, lines.length, '같은 줄이 두 번')
})

test('영어 화면의 회유: 이 판의 어느 장수가 어느 장수를 달래도 한글이 없다', () => {
  forceLang('en')
  try {
    const bad = new Set<string>()
    const A: readonly WooApproach[] = ['soothe', 'cause', 'gain', 'fear', 'bond'], R: readonly WooReact[] = ['big', 'sway', 'hold', 'rage']
    for (const [region, as] of [['world', 'saro'], ['yeongnam', 'saro'], ['mahan', 'baekje']] as const) {
      const r = startRegion(region, 1, as)
      const all = Object.values(r.heroes), by = all.filter((h) => h.faction === as)
      for (const x of all) {
        x.caughtAt = r.season - 3
        for (const y of by) {
          const out = [wooLordLine(y, r), wooOpenLine(r, x, y.id), wooNotYetLine(r, x)]
          for (const a of A) for (const re of R) {
            const talk = [a, a, a], reacts = [re, re, re]
            for (let i = 0; i < 3; i++) out.push(wooPitchLine(r, y, x, talk, i, reacts), wooReactLine(r, y, x, talk, i, reacts))
            out.push(wooKneelLine(r, y, x, talk, reacts), wooWonLine(r, y, x, talk, reacts))
          }
          for (const s of out) if (/[가-힣]|\{\w+\}/.test(s)) bad.add(`${x.name}: ${s}`)
        }
      }
    }
    assert.deepEqual([...bad].slice(0, 12), [])
  } finally { forceLang(null) }
})
