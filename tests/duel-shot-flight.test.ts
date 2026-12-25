/** 대결에서 쏘는 장수의 투사체 (형 12-25 「활쓰는 애들도 투사체는 보여야」) — 그림만 먼저 놓고 규칙의 맞는 순간은 그대로다 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DUEL_WEAPONS } from '../src/duel/weapon-profile.ts'
import { loosedSwing } from '../src/duel/representative-motion.ts'
import { P } from '../src/tune/params.ts'

test('쏘는 무기는 맞기 전에 놓아 눈에 보일 만큼 날아간다 · 준비 동작이 남는다', () => {
  for (const kit of ['bow', 'sling', 'magic'] as const) {
    const windup = Math.round(DUEL_WEAPONS[kit].windup * P.duel.hz), swing = { since: 100, hitAt: 100 + windup }
    const loose = loosedSwing(kit, swing)
    const flying = swing.hitAt - loose.hitAt
    assert.ok(flying >= 6, `${kit} ${flying}틱`)
    assert.ok(loose.hitAt - swing.since >= windup * .35, `${kit} 당기는 시간`)
    assert.equal(swing.hitAt, 100 + windup, '넘겨받은 휘두름은 안 바뀐다')
  }
})

test('붙어 싸우는 무기는 그림 시각이 그대로다', () => {
  const swing = { since: 10, hitAt: 30 }
  for (const kit of ['sword', 'spear', 'axe', 'dagger', 'whip'] as const) assert.equal(loosedSwing(kit, swing), swing)
})
