import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { duelRepresentatives } from '../src/duel/representative-roster.ts'
import { fighterMotion, pxAtlas } from '../src/duel/fighter-motion.ts'
import { fallCells, fallTime, koFrame } from '../src/raid/ko.ts'
import { HAEBI_END, HAEBI_KO, P } from '../src/tune/params.ts'
import { representativeReactionPlate } from '../src/raid/representative-reaction.ts'
import { makeOmakeMotions } from '../tools/bake-omake-motions.ts'

test('대표 여덟 장수의 쓰러짐이 제 시간 안에 여덟 자세를 차례로 지난다', () => {
  assert.equal(duelRepresentatives.length, 8)
  for (const { sprite } of duelRepresentatives) {
    const atlas = pxAtlas(sprite)
    const cells = fallCells(atlas.fall, atlas.hit, atlas.dead)
    assert.equal(new Set(cells).size, 8, sprite)
    assert.equal(Math.round(fallTime(cells) * 100), 105, sprite)
    const played = new Set<number>()
    for (let tick = 0; tick <= Math.ceil((HAEBI_END.defeat.freeze + fallTime(cells)) * P.duel.hz); tick++) {
      const ms = tick / P.duel.hz * 1000
      const duel = fighterMotion(atlas, { kind: 'hit', t0: 0 }, ms, false, 'dead', ms).frame
      const raid = koFrame(cells, ms / 1000 - HAEBI_END.defeat.freeze)
      assert.equal(duel, raid, sprite)
      played.add(duel)
    }
    assert.deepEqual([...played], cells, sprite)
    assert.equal(koFrame(cells, fallTime(cells) + HAEBI_KO.hold - .001), cells.at(-1), sprite)
  }
})

test('팔매의 일반 피격은 기존 겨루기 피격 시간에 세 단계가 모두 보인다', () => {
  const atlas = pxAtlas('base-g-38-chopal-palmae')
  const time = 1000 / P.duel.hz * 10
  const played = new Set(Array.from({ length: 10 }, (_, tick) =>
    fighterMotion(atlas, { kind: 'hit', t0: 0 }, time * tick / 10, false, null, undefined, false, time).frame))
  assert.equal(played.size, 3)
})

test('쓰러짐 여덟 자세와 팔매 피격 세 자세는 실제 감상실에서 같은 아틀라스를 사용한다', () => {
  const { actors } = makeOmakeMotions()
  for (const { sprite, actions } of actors) {
    const start = actions.fall[0]!
    const path = new URL('../public/realm/' + start.source, import.meta.url)
    const png = readFileSync(path)
    assert.equal(png.toString('ascii', 12, 16), 'IHDR', sprite)
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20)
    const hit = sprite === 'base-g-38-chopal-palmae' ? actions.hit : []
    assert.equal(new Set(actions.fall.map(f => JSON.stringify(f.crop))).size, 8, sprite)
    if (sprite === 'base-g-38-chopal-palmae') assert.equal(new Set(hit.map(f => JSON.stringify(f.crop))).size, 3)
    for (const f of [...actions.fall, ...hit]) {
      assert.equal(f.source, start.source, sprite)
      const plate = representativeReactionPlate(sprite, f.id)
      assert.deepEqual(f.crop, plate?.crop, sprite)
      assert.deepEqual(f.rect, plate?.rect, sprite)
      const [x,y,w,h] = f.crop
      assert.ok(x+w<=width && y+h<=height, sprite)
    }
  }
})
test('고해상도 반응 원화는 원래 몸 크기와 발 기준을 사용한다', () => {
  for (const sprite of ['malgalgi', 'aw1-malgalgi', 'soseono', 'aw1-soseono']) {
    const atlas = pxAtlas(sprite)
    const cells = fallCells(atlas.fall, atlas.hit, atlas.dead)
    assert.deepEqual(cells, [100, 101, 102, 103, 104, 105, 106, 107], sprite)
    for (let i = 0; i < cells.length; i++) {
      const frame = representativeReactionPlate(sprite, cells[i]!)
      assert.deepEqual(frame?.crop, [i % 4 * 480, Math.floor(i / 4) * 448, 480, 448], sprite)
      assert.deepEqual(frame?.rect, [-120, -204, 240, 224], sprite)
    }
    assert.equal(representativeReactionPlate(sprite, 18), undefined, sprite)
    if (sprite.endsWith('malgalgi')) {
      assert.deepEqual(representativeReactionPlate(sprite, 34)?.crop, [0, 896, 480, 448], sprite)
      assert.deepEqual(representativeReactionPlate(sprite, 37)?.crop, [1440, 896, 480, 448], sprite)
    } else {
      assert.equal(representativeReactionPlate(sprite, 34), undefined, sprite)
      assert.equal(representativeReactionPlate(sprite, 37), undefined, sprite)
    }
  }
})
