/** 스팀 판 · PC · 폰 웹 가르기와 스팀 판의 화면 배율 (ui/shell.ts · desktop/main.cjs uiZoom · 12-25) · 영어 Tap → Click */
import { it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { forcePointer, tIn, type Key } from '../../src/i18n/index.ts'
import { en } from '../../src/i18n/en.ts'
import { ko } from '../../src/i18n/ko.ts'
import { onDesktop, phoneWeb } from '../../src/ui/shell.ts'
import { perfRowHtml } from '../../src/ui/realm/perflog.ts'

it('앱 설치·진동은 폰 웹에서만', () => {
  const g = globalThis as { frDesktop?: unknown }
  try {
    forcePointer('touch'); assert.equal(phoneWeb(), true)
    forcePointer('mouse'); assert.equal(phoneWeb(), false)
    forcePointer('touch'); g.frDesktop = {}; assert.equal(phoneWeb(), false); assert.equal(onDesktop(), true) // 터치 되는 PC 의 스팀 판
  } finally { delete g.frDesktop; forcePointer(null) }
})

it('스팀 판 배율 — 1280x720 은 그대로 · 큰 화면은 게임이 1536x864 아래로 보지 않게', () => {
  const src = readFileSync(new URL('../../desktop/main.cjs', import.meta.url), 'utf8')
  const zoom = new Function(`${/const ZOOM_BASE = .*/.exec(src)![0]}\n${/function uiZoom.*/.exec(src)![0]}\nreturn uiZoom`)() as (w: number, h: number) => number
  assert.equal(zoom(1280, 720), 1); assert.equal(zoom(1600, 899), 1); assert.equal(zoom(1920, 1080), 1.25)
  for (const [w, h] of [[1920, 1200], [2560, 1440], [3440, 1440], [3840, 2160], [1280, 1024]] as const) { const z = zoom(w, h); assert.ok(z >= 1); assert.ok(z === 1 || (w / z >= 1535.9 && h / z >= 863.9)) }
})

it('마우스 기기의 영어 글에 Tap 이 남지 않는다 (터치에서만 뜨는 글은 빼고)', () => {
  forcePointer('mouse')
  try {
    const left = Object.keys(ko).filter((k) => en[k as Key] !== undefined && !/(\.touch|Touch)$|\.help\.t\./.test(k) && /\b[Tt]ap(s|ping|ped)?\b/.test(tIn('en', k as Key)))
    assert.deepEqual(left, [])
  } finally { forcePointer(null) }
})

it('끊김 기록은 주소에 ?review 가 있을 때만', () => {
  const g = globalThis as { location?: unknown }
  const was = Object.getOwnPropertyDescriptor(globalThis, 'location')
  try {
    Object.defineProperty(g, 'location', { value: { search: '' }, configurable: true }); assert.equal(perfRowHtml(), '')
    Object.defineProperty(g, 'location', { value: { search: '?review' }, configurable: true }); assert.match(perfRowHtml(), /perf-copy/)
  } finally { if (was === undefined) delete g.location; else Object.defineProperty(globalThis, 'location', was) }
})
