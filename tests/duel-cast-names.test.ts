import assert from 'node:assert/strict'
import { test } from 'node:test'
import config from '../vite.config.ts'
import { GEN_OWN } from '../src/realm/data/art.ts'
import { duelRepresentative } from '../src/duel/representative-roster.ts'

test('빈 명부의 결투도 모든 정식 장수 이름을 빌드에서 받는다', async () => {
  assert.ok(typeof config === 'function')
  const { define } = await config({ command: 'build', mode: 'production' })
  const names = JSON.parse(define?.__DUEL_CAST_NAMES__ ?? '{}') as Record<string, string>
  assert.equal(names['sangdang-1'], '살해 쇠망치')
  assert.equal(names['bihwa-1'], '살해 늪')
  assert.equal(names['baekje-ruler'], '신지 온누리')
  assert.equal(names['goja-ruler'], '험측 바우')
  assert.equal(names['gj-adogan'], '아도간')
  assert.equal(names['dm-buyeo-2'], '사냥꾼 다래')
  assert.equal(names['goguryeo-2'], '조의 혜미')
  for (const [id, sprite] of Object.entries(GEN_OWN)) {
    assert.ok(names[id] || duelRepresentative(sprite), id)
  }
})
