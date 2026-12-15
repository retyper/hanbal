import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { advance } from '../../src/realm/season.ts'
import { comingOf, soonHtml, soonOf } from '../../src/ui/realm/soon.ts'

const esc = (s: string): string => s
describe('곧 오는 것 셋 (civ-rim/30 가5)', () => {
  it('짧은 것 · 가운데 · 긴 것에서 하나씩, 가까운 차례로', () => {
    const r = startRegion('mahan', 3, 'baekje')
    const s = soonOf(r, 'baekje')
    assert.ok(s.length >= 1 && s.length <= 3)
    assert.deepEqual(s.map((x) => x.turns), [...s.map((x) => x.turns)].sort((a, b) => a - b))
  })

  it('일터에 적힌 달 수대로 정말 끝난다 (본 대로 된다)', () => {
    let r = startRegion('mahan', 3, 'baekje')
    const cap = r.factions['baekje']!.capital
    r.works = [{ faction: 'baekje', node: cap, what: 'paddy', done: r.season + 2 }]
    const left = (): number | undefined => comingOf(r, 'baekje').find((c) => c.node === cap)?.turns
    for (let k = 3; k > 0; k--) { assert.equal(left(), k); assert.equal((r.works ?? []).length, 1); r = advance(r, []).next }
    assert.equal((r.works ?? []).length, 0)
    assert.equal(left(), undefined)
  })

  it('남의 일은 말하지 않는다', () => {
    const r = startRegion('mahan', 3, 'baekje')
    r.works = [{ faction: 'mokji', node: 'mh-mokji-cap', what: 'paddy', done: r.season + 1 }]
    assert.ok(!soonHtml(r, 'baekje', '', esc).includes('mh-mokji-cap'))
  })
})
