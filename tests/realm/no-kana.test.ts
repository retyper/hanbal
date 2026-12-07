/**
 * 화면 글에 일본 글자(가나)가 섞이지 않게 (12-07 · 부여 군주 회유 대사에 「역代の」가 섞여 있던 것) — 일본 결 금지와 같은 줄기.
 * 주석 줄은 빼고 본다.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const KANA = /[぀-ヿ]/
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : []
  })
}

test('src 의 글에 가나가 없다', () => {
  const bad: string[] = []
  for (const p of ['src/realm', 'src/ui', 'src/i18n', 'src/raid', 'src/field', 'src/duel'].flatMap(files)) {
    readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '').replace(/^\s*(\/\*\*|\*).*$/, '')
      if (KANA.test(code)) bad.push(`${p}:${i + 1}: ${code.trim().slice(0, 80)}`)
    })
  }
  assert.deepEqual(bad, [])
})
