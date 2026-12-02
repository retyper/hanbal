// 전장 장수 그림 고름 (형 12-03 「아군 장수는 전투판에서 왜 죄다 견지 아라」)
// 막는 것: 본편이 넘긴 장수 띠 이름을 전장이 안 보고 기본 띠(아라)로 떨어뜨리는 것 · 명령 둘이 같은 그림을 쓰는 것
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { heroKey, heroStripNames, type Art } from '../../src/field/viewArt.ts'
import { CMD_ICON, cmdIcon } from '../../src/field/mainCmdIcons.ts'

const artWith = (keys: string[]): Art => ({ manifest: Object.fromEntries(keys.map(k => [k, {}])) } as unknown as Art)

test('장수 id 가 아니라 본편이 넘긴 띠 이름으로 찾는다 · 모르는 장수만 기본으로', () => {
  const art = artWith(['gen-ara', 'gen-soebi', 'gen-aw1-bdanbi'])
  heroStripNames.clear()
  heroStripNames.set('goguryeo-1', 'soebi')
  heroStripNames.set('wander-15', 'aw1-bdanbi')
  assert.equal(heroKey(art, 'goguryeo-1', null), 'gen-soebi')
  assert.equal(heroKey(art, 'wander-15', null), 'gen-aw1-bdanbi')
  assert.equal(heroKey(art, 'nobody', null), 'gen-ara')
  assert.equal(heroKey(art, 'goguryeo-1', 'gen-aw1-bdanbi'), 'gen-aw1-bdanbi', '주소 ?hero= 는 늘 이긴다')
  heroStripNames.clear()
})

test('서로 다른 장수 둘은 서로 다른 띠로 선다', () => {
  const art = artWith(['gen-ara', 'gen-soebi', 'gen-bdanbi'])
  heroStripNames.clear()
  heroStripNames.set('a', 'soebi'); heroStripNames.set('b', 'bdanbi')
  assert.notEqual(heroKey(art, 'a', null), heroKey(art, 'b', null))
  heroStripNames.clear()
})

test('명령 그림: 명령마다 제 파일 · 돌격 ≠ 내닫기 · 파일이 있다', () => {
  const files = Object.values(CMD_ICON)
  assert.equal(new Set(files).size, files.length)
  assert.notEqual(cmdIcon('charge'), cmdIcon('dash'))
  assert.equal(cmdIcon('없는 명령'), '')
  for (const f of files) assert.ok(fs.statSync(`public/realm/${f}`).size > 0, f)
})
