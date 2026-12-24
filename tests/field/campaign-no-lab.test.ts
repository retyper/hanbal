/**
 * 본편에서 연 전장에는 시험장(lab.html)으로 가는 길이 없다 (12-25 · 전투 중 「전투 상황 고르기」를 누르면 본편 싸움이 사라졌다).
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const src = (p: string): string => readFileSync(new URL(`../../src/${p}`, import.meta.url), 'utf8')

describe('본편 전장 · 다른 화면으로 새는 길', () => {
  it('시험장 주소는 깃발 줄의 단추 하나에만 있다', () => {
    const files = ['field-main.ts', ...readdirSync(new URL('../../src/field/', import.meta.url)).filter((f) => f.endsWith('.ts')).map((f) => `field/${f}`)]
    const hits = files.filter((f) => /['"`][^'"`\n]*lab\.html/.test(src(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')))
    assert.deepEqual(hits, ['field/mainFlags.ts'])
  })
  it('그 단추는 labLink 일 때만 만들고, 본편(campaign)은 끈다', () => {
    const flags = src('field/mainFlags.ts')
    const at = flags.lastIndexOf('lab.html')
    assert.match(flags.slice(Math.max(0, at - 700), at), /labLink/)
    const main = src('field-main.ts')
    const call = main.slice(main.indexOf('mountFlags(', main.indexOf('mountFlags(') + 1) > 0 ? main.lastIndexOf('mountFlags(') : main.indexOf('mountFlags('))
    assert.match(call.slice(0, call.indexOf('\n\n') > 0 ? call.indexOf('\n\n') : 4000), /!query\.has\('campaign'\)/)
  })
  it('전장 코드가 창 주소를 바꾸는 곳은 그 단추 말고 없다', () => {
    for (const f of readdirSync(new URL('../../src/field/', import.meta.url)).filter((x) => x.endsWith('.ts') && x !== 'mainFlags.ts' && x !== 'mainLab.ts')) {
      assert.doesNotMatch(src(`field/${f}`), /location\.(assign|replace)\(|location\.href\s*=[^=]/, f)
    }
  })
})
