/**
 * 사건 카드 영어 (12-07) — 영어 화면에서 카드 글이 한국어로 새지 않게: 모든 카드·세기·제천 대회를 영어로 열어 한글이 없는지 본다.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { forceLang } from '../../src/i18n/lang.ts'
import { CARDS, CARD_ALT, cardInfo, cardInfoKo } from '../../src/realm/data/cards.ts'

test('영어 화면의 사건 카드 글에 한글이 없다', () => {
  forceLang('en')
  try {
    const bad: string[] = []
    const look = (tag: string, c: ReturnType<typeof cardInfo>): void => {
      const all = [c.name, c.line, c.ask, ...c.beats, ...c.opts.flatMap((o) => [o.name, o.does])]
      for (const s of all) if (/[가-힣]/.test(s)) bad.push(`${tag}: ${s}`)
    }
    for (const kind of Object.keys(CARDS) as (keyof typeof CARDS)[]) {
      look(kind, cardInfo({ kind }))
      for (const sev of [1, 3] as const) look(`${kind}/sev${sev}`, cardInfo({ kind, sev }))
    }
    look('grandfest', cardInfo({ kind: 'skyfest', grand: true }))
    for (const [tag, spec] of VARIANTS) look(tag, cardInfo(spec))
    assert.deepEqual(bad, [])
  } finally { forceLang(null) }
})

type Spec = Parameters<typeof cardInfo>[0]
/** 사정에 따라 글이 갈리는 카드 전부 */
const VARIANTS: ReadonlyArray<readonly [string, Spec]> = [
  ...(['spoils', 'town', 'feast'] as const).map((why) => [`quarrel/${why}`, { kind: 'quarrel', why }] as const),
  ['fugitive/from', { kind: 'fugitive', from: 'x' }], ['refugees/war', { kind: 'refugees', to: 'x' }], ['weirFull/flood', { kind: 'weirFull', was: { kind: 'flood' } }],
  ['raidAgain/sea', { kind: 'raidAgain', was: { kind: 'pirates' } }], ['sworn/ww', { kind: 'sworn', pair: 'ww' }], ['sworn/mw', { kind: 'sworn', pair: 'mw' }],
  ...Object.entries(CARD_ALT).flatMap(([kind, alts]) => Object.keys(alts!).map((alt) => [`${kind}/${alt}`, { kind, [alt]: true } as unknown as Spec] as const)),
]

test('갈리는 글도 영어와 한국어의 자막 수와 빈칸이 같다', () => {
  const holes = (x: string): string => [...x.matchAll(/\{[a-z]\}/g)].map((m) => m[0]).sort().join('')
  const specs: Array<readonly [string, Spec]> = [...VARIANTS]
  for (const kind of Object.keys(CARDS) as (keyof typeof CARDS)[]) specs.push([kind, { kind }], [`${kind}/sev1`, { kind, sev: 1 }], [`${kind}/sev3`, { kind, sev: 3 }])
  forceLang('en')
  try {
    const bad: string[] = []
    for (const [tag, spec] of specs) {
      const en = cardInfo(spec), ko = cardInfoKo(spec)
      if (en.beats.length !== ko.beats.length || en.opts.length !== ko.opts.length) bad.push(`${tag}: 줄 수`)
      // 자막은 나라 말마다 나누는 자리가 달라 한 덩이로 본다 · 답의 이름은 줄마다
      if (new Set(holes(en.beats.join(' '))).size !== new Set(holes(ko.beats.join(' '))).size) bad.push(`${tag}: 자막 빈칸 ${holes(en.beats.join(' '))} / ${holes(ko.beats.join(' '))}`)
      en.opts.forEach((o, i) => { if (holes(o.name) !== holes(ko.opts[i]?.name ?? '')) bad.push(`${tag}: 답 ${i} 이름 빈칸`) })
    }
    assert.deepEqual(bad, [])
  } finally { forceLang(null) }
})
