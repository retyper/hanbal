/** 등급 판(15세 · 스팀·스토브)에 바꿔 끼우는 그림 — 게임이 실제로 쓰는 파일만 바꾸고, 옛 초상 영상은 부르지 않는다 (desktop/rated-overlay.mjs · 형 12-26) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
// @ts-expect-error 스팀 빌드 도구 (mjs · 타입 없음)
import { overlayFiles, stillVideo } from '../desktop/rated-overlay.mjs'
import { AWAKEN_ART, AWAKEN_LOOP } from '../src/realm/data/awaken-art.ts'
import { RATED, RATED_STILL } from '../src/realm/edition.ts'

const files = overlayFiles() as [string, string][]

test('15세 그림은 모두 게임에 같은 경로로 있는 파일을 바꾼다', () => {
  assert.ok(files.length >= 20, `15세 그림 ${files.length}장`)
  for (const [, rel] of files) assert.ok(existsSync(new URL(`../public/${rel}`, import.meta.url)), `public/${rel} 이 없다`)
})

test('작은 판과 큰 판이 짝으로 있다', () => {
  const rels = new Set(files.map(([, rel]) => rel))
  for (const rel of rels) {
    const pair = rel.includes('/awaken-hd/') ? rel.replace('/awaken-hd/', '/awaken/') : rel.replace('/awaken/', '/awaken-hd/')
    assert.ok(rels.has(pair), `${rel} 의 짝 ${pair} 이 없다`)
  }
})

test('영상을 빼는 장수는 각성 초상이 있는 장수다', () => {
  for (const id of RATED_STILL) assert.ok(AWAKEN_ART.has(id), id)
})

test('옛 초상 영상의 모든 판을 가린다', () => {
  assert.equal(stillVideo('w-18-jinhan-salt-widow.mp4'), true)
  assert.equal(stillVideo('w-18-jinhan-salt-widow.2.mp4'), true)
  assert.equal(stillVideo('w-95-michuhol-haebi.mp4'), false)
  assert.equal(stillVideo('w-18-jinhan-salt-widow.jpg'), false)
})

test('사이트 판과 시험에서는 등급 판이 꺼져 있다', () => {
  assert.equal(RATED, false)
  assert.ok([...RATED_STILL].some((id) => AWAKEN_LOOP.has(id)), '사이트 판은 영상을 그대로 쓴다')
})
