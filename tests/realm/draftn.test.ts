/** 징병 칸 — 단추에 적힌 수를 끝까지 누르면 그만큼이 모두 뽑힌다 (ui/realm/draftn.ts · 검수 12-27) */
import { it } from 'node:test'
import assert from 'node:assert/strict'

import { startRegion } from '../../src/realm/data/regions/index.ts'
import { draftLimit } from '../../src/realm/economy.ts'
import { advance } from '../../src/realm/season.ts'
import type { Order } from '../../src/realm/types.ts'
import { draftRoom, draftWant } from '../../src/ui/realm/draftn.ts'

it('누를 때마다 단추에 적힌 수가 명령에 들고, 끝까지 누르면 한도와 같다', () => {
  let odd = 0
  for (const [reg, me] of [['mahan', 'baekje'], ['yeongnam', 'guya'], ['jumong', 'goguryeo']] as const) {
    const r = startRegion(reg, 5, me)
    Object.assign(r.stock[me]!, { grain: 4000 })
    for (const n of Object.values(r.nodes).filter((x) => x.owner === me)) {
      const limit = draftLimit(r, me, n.id, 'spear')
      if (limit < 1) continue
      const orders: Order[] = []
      for (let i = 0; i < 200; i++) {
        const k = draftWant(draftRoom(r, me, n.id, 'spear', orders), undefined, 1)
        if (k <= 0) break
        orders.push({ kind: 'draft', faction: me, node: n.id, unit: 'spear', n: k })
      }
      const said = orders.reduce((s, o) => s + (o.kind === 'draft' ? o.n : 0), 0)
      assert.equal(said, limit)
      if (orders.length > 1 && limit % (orders[0] as { n: number }).n !== 0) odd++ // 마지막 누름이 앞의 누름보다 적은 고을
      const got = advance(r, orders).report.lines.reduce((s, l) => s + (l.kind === 'draft' && l.node === n.id ? l.n : 0), 0)
      assert.equal(got, said, `${n.name}: 말한 수와 뽑힌 수`)
    }
  }
  assert.ok(odd > 0, '끝수가 남는 고을을 한 번은 봐야 한다')
})

it('−/＋ 로 고른 수는 남은 자리를 넘지 않고, 투석기는 한 대를 다루는 묶음으로만 뽑는다', () => {
  assert.equal(draftWant(3, 20, 1), 3)
  assert.equal(draftWant(50, 12, 1), 12)
  assert.equal(draftWant(50, 0, 1), 0)
  assert.equal(draftWant(50, undefined, 12), 12)
  assert.equal(draftWant(50, 30, 12), 24)
  assert.equal(draftWant(11, undefined, 12), 0)
})
