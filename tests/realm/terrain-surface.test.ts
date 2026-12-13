import {test} from 'node:test'
import assert from 'node:assert/strict'
import {naturalLines, territory} from '../../tools/zonegeo.ts'
import {REGION_ART} from '../../src/realm/data/art.ts'
import {REGION_IDS} from '../../src/realm/data/regions/index.ts'

test('고을 구역은 지도 그림을 만든 수면 격자를 읽는다', () => {
  for (const board of REGION_IDS) {
    const {w,h} = REGION_ART[board]
    const inputs = naturalLines(board,w,h)
    assert.ok(inputs.water,board+' 수면 원본')
    assert.equal(inputs.rivers.length,0,board+'에 서로 다른 하천 선이 끼어듦')
  }
})

test('바탕의 수면이 판을 가로막으면 한쪽 고을의 땅은 건너편까지 번지지 않는다', () => {
  const w = 80, h = 30
  const bits = new Uint8Array(Math.ceil(w*h/8))
  const inputs = {
    seeds: [{x: 28, y: 15, size: 1}],
    rivers: [], rough: [], land: null,
    water: {w, h, bits, hash: 'test'},
  }
  const dry = territory(w, h, 45, inputs, 45)
  for (let y = 0; y < h; y++) {
    for (let x = 39; x <= 42; x++) {
      const index = y*w + x
      const byte = index >> 3
      bits[byte] = bits[byte]! | (1 << (index & 7))
    }
  }
  const split = territory(w, h, 45, inputs, 45)
  assert.ok(dry.cells[0]! > w*h*.8, '물길이 없으면 고을 땅이 반대편까지 닿는다')
  assert.equal(split.cells[0], 39*h, '가까운 기슭의 뭍만 소유한다')
})
