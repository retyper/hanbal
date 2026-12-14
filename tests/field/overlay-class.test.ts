/** 전투가 끝난 뒤 아무것도 안 눌리던 사고 (형 12-14) — 화면을 덮는 장면의 이름을 끝 화면의 작은 줄이 같이 써서, 그 줄이 투명한 덮개가 됐다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const main = readFileSync('src/field-main.ts', 'utf8'), hud = ['mainHud', 'mainFlags', 'mainMini', 'mainCard'].map(f => readFileSync(`src/field/${f}.ts`, 'utf8')).join('\n')
test('화면을 덮는 장면의 이름은 다른 전장 화면에서 안 쓴다', () => {
  const covers = [...main.matchAll(/^\.([a-z0-9-]+)\{position:fixed;inset:0/gm)].map(m => m[1]!)
  assert.ok(covers.includes('fd-capscene'))
  for (const c of covers) assert.ok(!new RegExp(`class="[^"]*\\b${c}\\b(?!-)|\\.${c}[{. :\\[]`).test(hud), `${c} 을 끝 화면·깃발 줄이 같이 쓴다`)
})
