/**
 * VS 화면·싸움 띠가 부르는 병졸 아이콘(icon/sol-*.png)은 모두 파일이 있어야 한다.
 * 12-26: 새 병종 셋(돌팔매병·척후·불화살병)을 목록에만 넣고 그림을 안 넣어 깨진 그림이 나갔고, 농민군은 창병 그림으로 나왔다.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

test('battlefield.ts 의 병졸 아이콘 목록마다 그림 파일이 있다', () => {
  const src = readFileSync('src/ui/realm/battlefield.ts', 'utf8')
  const sets = [...src.matchAll(/const SOLS? = new Set\(\[([^\]]*)\]\)/g)].map((m) => [...m[1]!.matchAll(/'([a-z-]+)'/g)].map((x) => x[1]!))
  assert.equal(sets.length, 2, '병졸 아이콘 목록 둘(SOL · SOLS)을 찾지 못했다')
  for (const keys of sets) {
    assert.ok(keys.includes('militia'), '농민군이 제 그림 없이 창병 그림으로 나간다')
    for (const k of keys) assert.ok(existsSync(`public/realm/icon/sol-${k}.png`), `icon/sol-${k}.png 없음`)
  }
})
