// 나라 고르기 글의 영어 (비평 12-26 #2) — 영어 화면에서 나라 소개 · 자리 · 사서 출처에 한글이 남지 않는다. 한국어 화면은 데이터 그대로.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { forceLang } from '../../src/i18n/lang.ts'
import { NATIONS } from '../../src/realm/data/nations.ts'
import { YEONGNAM_NATIONS } from '../../src/realm/data/nations-yeongnam.ts'
import { SOUTH_NATIONS } from '../../src/realm/data/nations-south.ts'
import { WORLD_NATIONS } from '../../src/realm/data/nations-world.ts'
import { HAENGIN_NATION, JUMONG_NATIONS } from '../../src/realm/data/regions/jumong.ts'
import { MAHAN_NATIONS } from '../../src/realm/data/regions/mahan.ts'
import { SEORA_NATIONS } from '../../src/realm/data/regions/seorabeol.ts'
import { GUJI_NATIONS } from '../../src/realm/data/regions/gujibong.ts'
import { DAEMUSIN_NATIONS } from '../../src/realm/data/regions/daemusin.ts'

const LISTS = { mini: NATIONS, yeongnam: YEONGNAM_NATIONS, south: SOUTH_NATIONS, world: WORLD_NATIONS, jumong: [...JUMONG_NATIONS, HAENGIN_NATION], mahan: MAHAN_NATIONS, seorabeol: SEORA_NATIONS, gujibong: GUJI_NATIONS, daemusin: DAEMUSIN_NATIONS }
const HANGUL = /[\uac00-\ud7a3]/

describe('나라 소개의 영어', () => {
  it('영어 화면: 모든 판의 나라 소개 · 자리 · 출처에 한글과 긴 줄표가 없다', () => {
    forceLang('en')
    try {
      for (const [board, list] of Object.entries(LISTS)) for (const n of list) for (const f of ['place', 'blurb', 'source'] as const) {
        const v = n[f]
        if (typeof v !== 'string' || v === '') continue
        assert.ok(!HANGUL.test(v), `${board} ${n.id} ${f}: ${v}`)
        assert.ok(!v.includes('—'), `${board} ${n.id} ${f}`)
      }
    } finally { forceLang(null) }
  })
  it('한국어 화면: 데이터 글 그대로', () => {
    forceLang('ko')
    try {
      assert.equal(YEONGNAM_NATIONS.find((n) => n.id === 'saro')!.place, '경주')
      assert.ok(HANGUL.test(YEONGNAM_NATIONS.find((n) => n.id === 'saro')!.blurb))
    } finally { forceLang(null) }
  })
})
