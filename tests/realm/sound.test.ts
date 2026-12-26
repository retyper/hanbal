/**
 * 칠십팔국의 소리 (ui/realm/sound.ts) — 고른 후보가 다 public/realm/sfx 에 있고, 장면 소리의 장면 그림도 있다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

import { LATER, PICK, ROTATE, SCENE_SOUND, sndFile, tapSlot, type Slot } from '../../src/ui/realm/sound.ts'

describe('칠십팔국의 소리', () => {
  it('고른 후보 파일이 다 있고, 출처에 적혀 있다', () => {
    const credits = readFileSync('public/realm/sfx/CREDITS.txt', 'utf8')
    for (const slot of Object.keys(PICK) as Slot[]) {
      if (LATER.has(slot) && !existsSync(`public/realm/sfx/${sndFile(slot)}`)) continue
      assert.ok(existsSync(`public/realm/sfx/${sndFile(slot)}`), slot)
      assert.ok(credits.includes(sndFile(slot)), `${slot} 출처`)
    }
  })

  it('번갈아 도는 곡이 다 있고, 첫 곡이 고른 후보다', () => {
    for (const [slot, list] of Object.entries(ROTATE) as Array<[Slot, readonly string[]]>) {
      assert.equal(list[0], PICK[slot], slot)
      for (const p of list) assert.ok(existsSync(`public/realm/sfx/${sndFile(slot, p)}`), `${slot}_${p}`)
    }
  })

  it('누른 것의 바탕대로 소리가 갈린다 — 안 받은 자리는 대신 소리', () => {
    const real = (s: Slot): Slot | null => (LATER.has(s) && !existsSync(`public/realm/sfx/${sndFile(s)}`) ? null : s)
    assert.equal(tapSlot('dex-open'), 'ui_open')
    assert.equal(tapSlot('help'), 'ui_open')
    assert.equal(tapSlot('lobby'), 'ui_order')
    // 형의 파일이 오면 그 자리로, 그 전엔 나무 딱 (지도 고을은 소리 없이)
    assert.equal(tapSlot('sortie-go'), real('tap_arms') ?? 'ui_order')
    assert.equal(tapSlot('hire'), real('tap_coin') ?? 'ui_order')
    assert.equal(tapSlot('compose-go'), real('tap_brush') ?? 'ui_order')
    assert.equal(tapSlot('mig-to'), real('tap_move') ?? 'ui_order')
    assert.equal(tapSlot('unplot'), real('tap_cancel') ?? 'ui_order')
    assert.equal(tapSlot('node'), real('tap_map'))
  })

  it('하는 일의 바탕대로 — 짓기 · 사고팔기 · 고르기 · 닫기 · 군사 (12-26 점검: 백아흔 가지가 모두 나무 딱이었다)', () => {
    const want: Readonly<Record<string, Slot>> = {
      work: 'tap_drum', build: 'tap_drum', palace: 'tap_drum', wonder: 'tap_drum', feast: 'tap_drum', buy: 'tap_coin', sell: 'tap_coin', tax: 'tap_coin', scale: 'tap_coin',
      'card-pick': 'tap_brush', 'court-pick': 'tap_brush', 'seat-set': 'tap_brush', 'dp-say': 'tap_brush', 'book-close': 'tap_cancel', 'seat-x': 'tap_cancel', 'dp-leave': 'tap_cancel', 'rl-off': 'tap_cancel',
      'auto-draft': 'tap_arms', assault: 'tap_arms', rally: 'tap_arms', call: 'tap_move', 'spirit-send': 'tap_move', howwin: 'ui_open', 'palace-tab': 'ui_open',
    }
    for (const [act, slot] of Object.entries(want)) assert.equal(tapSlot(act), slot, act)
  })

  it('장면 소리의 장면 그림이 있다', () => {
    for (const ev of Object.keys(SCENE_SOUND)) assert.ok(existsSync(`public/realm/event/${ev}.jpg`), ev)
  })
})

// 11-29: 안 쓰는 후보 음원을 걷다가 번호를 붙여 조립하는 이름(battle_melee_c2~c6)을 놓쳐 다섯 개를 지웠다 — 코드에 적힌 소리 길은 파일이 있어야 한다
describe('코드에 적힌 소리 파일', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []))
  // 설명 글(주석) 속 예시 길은 빼고 본다
  const src = files('src').map((f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')).join('\n')
  it('realm/sfx/… 로 바로 적힌 길이 다 있다', () => {
    const paths = new Set([...src.matchAll(/realm\/sfx\/[A-Za-z0-9_/-]+\.(?:ogg|mp3|wav)/g)].map((m) => m[0]))
    assert.ok(paths.size > 5)
    for (const p of paths) assert.ok(existsSync(`public/${p}`), p)
  })
  it('숫자를 붙여 조립하는 길([2,3…].map(n => `realm/sfx/이름${n}.ogg`))도 다 있다', () => {
    let n = 0
    for (const m of src.matchAll(/\[([\d,\s]+)\]\.map\(\(?\s*(\w+)\s*\)?\s*=>\s*`(realm\/sfx\/[^`$]*)\$\{\2\}([^`$]*\.(?:ogg|mp3|wav))`\)/g)) {
      for (const k of m[1]!.split(',').map((s) => s.trim()).filter(Boolean)) { n++; assert.ok(existsSync(`public/${m[3]}${k}${m[4]}`), `${m[3]}${k}${m[4]}`) }
    }
    assert.ok(n >= 5)
  })
})
