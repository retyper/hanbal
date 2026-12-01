/** 생포 연출 시간표 (src/ui/realm/capturefx.ts · params realm.captureFx · 12-01) — 카드 앞 2.5~3.5초 · 감김 셋 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { P } from '../../src/tune/params.ts'

describe('생포 연출 시간표', () => {
  const C = P.realm.captureFx
  const wraps = C.wrapHeights.length
  const wrapsEnd = C.throwAt + C.throwS + (wraps - 1) * (C.wrapS + C.wrapGapS) + C.wrapS
  const cardAt = wrapsEnd + C.tightGapS + C.tightS + C.hitstopS + Math.max(C.droopS, C.crouchS) + C.holdS
  it('오랏줄은 세 번 감기고 높이·기울기 수가 같다', () => {
    assert.equal(wraps, 3)
    assert.equal(C.wrapTilts.length, wraps)
    for (const h of C.wrapHeights) assert.ok(h > 0.2 && h < 0.9, `감김 높이 ${h}`)
  })
  it('카드가 나오기까지 2.5~3.5초 · 걷힘까지 3.5초 안', () => {
    assert.ok(cardAt >= 2.5 && cardAt <= 3.5, `카드 ${cardAt.toFixed(2)}초`)
    assert.ok(cardAt + C.fadeS <= 3.6, `걷힘 ${(cardAt + C.fadeS).toFixed(2)}초`)
  })
  it('「탁」 멈춤은 0.05~0.12초 · 주저앉음 12~16% · 숙임 8~10도 · 번쩍은 0.15초 안', () => {
    assert.ok(C.hitstopS >= 0.05 && C.hitstopS <= 0.12)
    assert.ok(C.crouch >= 0.12 && C.crouch <= 0.16)
    assert.ok(C.droopDeg >= 8 && C.droopDeg <= 10)
    assert.ok(C.flashS <= 0.12 && C.cardFlashS <= 0.15)
  })
  it('카메라는 당겨 든다 — 적장이 화면 높이의 60~75%', () => {
    const h = C.foeBodyH * C.camZoom
    assert.ok(h >= 0.6 && h <= 0.75, `적장 ${h.toFixed(2)}`)
  })
  it('적장 몸 키는 화면 높이의 45% 안팎', () => {
    assert.ok(C.foeBodyH >= 0.4 && C.foeBodyH <= 0.5)
  })
})
