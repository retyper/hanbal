/** 겨루기 끝 「승리 · 패배 · 비김」 도장의 소리 (12-26 점검 56) — 판마다 한 번, 도장이 박히는 순간에 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duelEndCue } from '../src/duel/view.ts'
import { P } from '../src/tune/params.ts'

const STAMP = P.duel.endStampMs
const heard = () => { const out: string[] = []; return { out, cue: duelEndCue((slot, vol) => { assert.ok(vol > 0 && vol <= 0.7, slot); out.push(slot) }) } }

test('이기면 뿔나팔 · 지면 큰 북 · 비기면 종', () => {
  for (const [over, slot] of [['ko', 'horn_victory'], ['win', 'horn_victory'], ['kod', 'bad_big'], ['lose', 'bad_big'], ['draw', 'tap_bell']] as const) {
    const { out, cue } = heard()
    cue.at(over, STAMP)
    assert.deepEqual(out, [slot], over)
  }
})
test('도장이 떨어지는 동안은 조용하고 · 박힌 뒤 프레임이 몇 번 돌아도 한 번 · 새 판이면 다시', () => {
  const { out, cue } = heard()
  for (const age of [0, STAMP / 2, STAMP - 1]) cue.at('win', age)
  assert.deepEqual(out, [])
  for (const age of [STAMP + 3, STAMP + 20, STAMP + 900]) cue.at('win', age)
  assert.deepEqual(out, ['horn_victory'])
  cue.at('win', 0, true) // 다 보고 닫음 — 또 내지 않는다
  assert.deepEqual(out, ['horn_victory'])
  cue.reset(); cue.at('lose', STAMP)
  assert.deepEqual(out, ['horn_victory', 'bad_big'])
})
test('도장이 박히기 전에 넘겨 닫으면 닫는 순간에 한 번 · 아직 안 끝난 판은 조용', () => {
  const { out, cue } = heard()
  cue.at(null, STAMP, true)
  assert.deepEqual(out, [])
  cue.at('kod', 0, true); cue.at('kod', STAMP)
  assert.deepEqual(out, ['bad_big'])
})
