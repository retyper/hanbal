/** 소식판의 그림 · 물자 칩 · 소리 하나 (12-26 점검: 식은 동맹을 축하하고, 썩은 쌀을 +로 적고, 굶주려도 조용했다) */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { ReportLine } from '../../src/realm/types.ts'
import { lineGoods, lineIcon, relTurn } from '../../src/ui/realm/lineicon.ts'
import { monthCue } from '../../src/ui/realm/monthcue.ts'
import { SCENE_SOUND } from '../../src/ui/realm/sound.ts'

const rel = (state: 'war' | 'ally' | 'truce' | 'neutral', why?: string, by?: string): Extract<ReportLine, { kind: 'relation' }> =>
  ({ kind: 'relation', a: 'us', b: 'x', state, ...(why !== undefined ? { why } : {}), ...(by !== undefined ? { by } : {}) }) as Extract<ReportLine, { kind: 'relation' }>

test('식은 동맹과 깨진 약조는 「맺었다」가 아니다', () => {
  assert.equal(relTurn(rel('truce', 'envoy')), 'truce')
  assert.equal(relTurn(rel('truce')), 'truce')
  for (const why of ['distrust', 'plot', 'sow']) { assert.equal(relTurn(rel('truce', why)), 'cooled'); assert.equal(relTurn(rel('neutral', why)), 'broken') }
  assert.equal(relTurn(rel('neutral', 'break', 'x')), 'broken')
  assert.equal(relTurn(rel('neutral', 'expire')), 'ended')
  assert.equal(relTurn(rel('war', 'plot')), 'war')
  assert.equal(relTurn(rel('ally', 'envoy')), 'ally')
})

test('보고 줄의 그림 이름마다 그림 파일이 있다', () => {
  const src = readFileSync('src/ui/realm/lineicon.ts', 'utf8')
  const table = src.slice(src.indexOf('export const COURT_ICON'), src.indexOf('export function lineIcon'))
  const body = src.slice(src.indexOf('export function lineIcon'), src.indexOf('export const FACE_LINES'))
  const names = new Set([...table.matchAll(/: '([a-z]+-[a-z-]+)'/g), ...body.matchAll(/(?:return|\?|:|\?\?) '([a-z][a-z-]+-[a-z-]+)'/g)].map((m) => m[1]!))
  assert.ok(names.size > 40, `그림 이름이 너무 적게 잡힌다 ${names.size}`)
  const none = [...names].filter((x) => !existsSync(`public/realm/icon/${x}.png`))
  assert.deepEqual(none, [])
  // 사신 줄은 청의 갈래가 곧 그림 이름이다 (바치라는 요구는 조공 그림)
  for (const ask of ['truce', 'alliance', 'joint', 'troops', 'trade', 'tribute', 'gift', 'aid', 'break'] as const) {
    const ic = lineIcon({ kind: 'envoy', from: 'us', to: 'x', ask, accepted: true } as unknown as ReportLine)
    assert.ok(existsSync(`public/realm/icon/${ic}.png`), ic)
  }
})

test('오간 물자 — 썩은 쌀은 빼기, 거둔 쌀은 더하기', () => {
  const spoil = lineGoods({ kind: 'spoil', faction: 'us', grain: 40 } as unknown as ReportLine, 'us')
  assert.deepEqual(spoil.map(([g, n]) => [g, Math.sign(n)]), [['grain', -1]])
  const crop = lineGoods({ kind: 'harvest', faction: 'us', grain: 120 } as unknown as ReportLine, 'us')
  assert.deepEqual(crop, [['grain', 120]])
  assert.deepEqual(lineGoods({ kind: 'harvest', faction: 'x', grain: 120 } as unknown as ReportLine, 'us'), [])
})

test('한 달에 소리 하나 — 굶주림이 가장 먼저, 좋은 소식은 나쁜 소식 뒤', () => {
  const hunger = { kind: 'hunger', faction: 'us' } as ReportLine
  const lost = { kind: 'partyLost', faction: 'us' } as unknown as ReportLine
  const pay = { kind: 'tribute', from: 'x', to: 'us', grain: 30, iron: 0, left: 3 } as unknown as ReportLine
  const base = { me: 'us' }
  assert.equal(monthCue({ ...base, lines: [pay, lost, hunger] })?.slot, 'bad_big')
  assert.equal(monthCue({ ...base, lines: [pay, lost] })?.slot, 'bad_small')
  assert.equal(monthCue({ ...base, lines: [pay] })?.slot, 'coins')
  assert.equal(monthCue({ ...base, lines: [] }), null)
  assert.equal(monthCue({ ...base, lines: [pay], fell: 'us' })?.slot, 'horn_victory')
  assert.equal(monthCue({ ...base, lines: [pay], fell: 'other' })?.slot, 'bad_small')
  assert.equal(monthCue({ ...base, lines: [hunger], battle: true })?.slot, 'war_drums')
  assert.equal(monthCue({ ...base, lines: [{ kind: 'hunger', faction: 'x' } as ReportLine] }), null) // 남의 굶주림엔 울리지 않는다
  assert.equal(monthCue({ ...base, lines: [], scene: 'event-expedition-return' })?.slot, 'horses')
})

test('소식판 머리 그림마다 소리가 있다 (sceneOf 가 고르는 것 전부)', () => {
  const src = readFileSync('src/ui/realm/app.ts', 'utf8')
  const body = src.slice(src.indexOf('  function sceneOf('), src.indexOf('  function drillStrip('))
  const used = new Set([...body.matchAll(/ev: '(event-[\w-]+)'/g)].map((m) => m[1]!))
  assert.ok(used.size > 15)
  const mute = [...used].filter((x) => SCENE_SOUND[x] === undefined)
  assert.deepEqual(mute, [], `소리 없는 장면: ${mute.join(' ')}`)
  for (const x of used) assert.ok(existsSync(`public/realm/event/${x}.jpg`), `그림 없음 ${x}`)
})
