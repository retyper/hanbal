/**
 * 둥근 국경 (아트 검토 12-01 · ui/realm/mapsmooth.ts) — 구운 고을 구역의 곧은 변을 나라 둘레 고리로 잇고 편다.
 *  - 고리는 닫히고, 편 뒤에도 꼬리표(전선) 토막만 꺼낼 수 있다
 *  - 굽힘은 변의 두 끝으로만 정해져 거꾸로 걸어도 같은 점이 나온다 (이웃 나라 둘레가 같은 변을 같은 꼴로 굽힌다)
 *  - 실제 판(변한 작은 판)의 나라 땅 둘레가 닫혀 편 고리가 나온다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { chaikin, chainEdges, parsePoly, smoothArea, wobble, type Run } from '../../src/ui/realm/mapsmooth.ts'
import { ZONES } from '../../src/realm/data/zones/index.ts'

describe('둥근 국경', () => {
  it('패스 글을 토막으로 읽는다', () => {
    const p = parsePoly('M0 0L10 0L10 10ZM5 5L6 6')
    assert.equal(p.length, 2)
    assert.equal(p[0]!.closed, true)
    assert.deepEqual(p[1]!.pts, [[5, 5], [6, 6]])
  })

  it('네 변을 이어 닫힌 고리 하나로 · 꼬리표가 따라온다', () => {
    const runs = chainEdges([
      { pts: [[0, 0], [10, 0]], lab: 1 },
      { pts: [[10, 10], [10, 0]], lab: 2 }, // 거꾸로 놓인 변
      { pts: [[10, 10], [0, 10]], lab: 1 },
      { pts: [[0, 10], [0, 0]], lab: 1 },
    ])
    assert.equal(runs.length, 1)
    assert.equal(runs[0]!.closed, true)
    assert.equal(runs[0]!.pts.length, 4)
    assert.equal(runs[0]!.lab.length, 4)
    assert.equal(runs[0]!.lab.filter((l) => l === 2).length, 1)
  })

  it('Chaikin — 닫힌 고리는 점이 두 배 · 열린 줄은 두 끝을 지킨다', () => {
    const sq: Run = { pts: [[0, 0], [10, 0], [10, 10], [0, 10]], lab: [1, 1, 1, 1], closed: true }
    const c = chaikin(sq)
    assert.equal(c.pts.length, 8)
    assert.equal(c.lab.length, 8)
    const open: Run = { pts: [[0, 0], [10, 0], [10, 10]], lab: [1, 2], closed: false }
    const o = chaikin(open)
    assert.deepEqual(o.pts[0], [0, 0])
    assert.deepEqual(o.pts[o.pts.length - 1], [10, 10])
    assert.equal(o.lab.length, o.pts.length - 1)
  })

  it('굽힘은 거꾸로 걸어도 같은 점', () => {
    const a: Run = { pts: [[0, 0], [200, 30]], lab: [1], closed: false }
    const b: Run = { pts: [[200, 30], [0, 0]], lab: [1], closed: false }
    const wa = wobble(a, 40, 3).pts
    const wb = wobble(b, 40, 3).pts.slice().reverse()
    assert.equal(wa.length, wb.length)
    for (let i = 0; i < wa.length; i++) {
      assert.ok(Math.abs(wa[i]![0] - wb[i]![0]) < 1e-9 && Math.abs(wa[i]![1] - wb[i]![1]) < 1e-9, `점 ${i}`)
    }
    // 실제로 굽었다
    assert.ok(wa.some((p) => Math.abs(p[1] - (p[0] * 30) / 200) > 0.5))
  })

  it('전선 꼬리표만 따로 꺼낸다', () => {
    const sm = smoothArea([
      { d: 'M0 0L100 0', lab: 1 }, { d: 'M100 0L100 100', lab: 2 }, { d: 'M100 100L0 100', lab: 1 }, { d: 'M0 100L0 0', lab: 1 },
    ], { seg: 40, amp: 2, passes: 2 })
    assert.ok(sm !== null)
    assert.match(sm!.ring, /^M.*Z$/)
    const f = sm!.parts.get(2) ?? ''
    assert.ok(f.startsWith('M') && !f.includes('Z'))
    // 전선 토막은 오른쪽 변 곁에만
    for (const m of f.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) assert.ok(Number(m[1]) > 60, f)
  })

  it('안 닫히면 null — 부르는 쪽이 곧은 옛 모양으로', () => {
    assert.equal(smoothArea([{ d: 'M0 0L10 0', lab: 1 }, { d: 'M10 0L10 10', lab: 1 }], { seg: 40, amp: 2, passes: 2 }), null)
  })

  it('한 점으로 줄어든 해안 토막이 멀쩡한 고리를 막지 않는다', () => {
    const edges = [
      { d: 'M0 0L100 0L100 0L100 100L0 100Z', lab: 1 },
      { d: 'M58.2 71.5L58.2 71.5', lab: 2 },
    ]
    const smooth = smoothArea(edges, { seg: 40, amp: 2, passes: 2 })
    assert.ok(smooth)
    assert.match(smooth.ring, /^M.*Z$/)
    assert.equal(smooth.parts.has(2), false)
  })
  it('변한 작은 판 — 고을마다 둘레가 닫혀 편 고리가 나온다', () => {
    const z = ZONES['byeonhan-mini']!
    for (const id of Object.keys(z.fill)) {
      const es = z.edge.filter(([a, b]) => (a === id) !== (b === id)).map(([, , d]) => ({ d, lab: 1 }))
      const sm = smoothArea(es, { seg: 46, amp: 2.6, passes: 2 })
      assert.ok(sm !== null, id)
      assert.ok(sm!.ring.length > 20, id)
    }
  })
})
