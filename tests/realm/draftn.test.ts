/** 징병 칸 — 단추에 적힌 수를 끝까지 누르면 그만큼이 모두 뽑힌다 (ui/realm/draftn.ts · 검수 12-27) */
import { it } from 'node:test'
import assert from 'node:assert/strict'

import { startRegion } from '../../src/realm/data/regions/index.ts'
import { draftLimit } from '../../src/realm/economy.ts'
import { partySize } from '../../src/realm/parties.ts'
import { advance, planned } from '../../src/realm/season.ts'
import type { Order } from '../../src/realm/types.ts'
import { draftRoom, draftWant, fitDrafts } from '../../src/ui/realm/draftn.ts'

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

it('끝까지 뽑기로 한 고을에서 개척단을 꾸려도 징병이 사라지지 않는다', () => {
  let shrunk = 0
  for (const [reg, me] of [['mahan', 'baekje'], ['yeongnam', 'guya'], ['jumong', 'goguryeo']] as const) {
    const r = startRegion(reg, 5, me)
    Object.assign(r.stock[me]!, { grain: 4000, wood: 400 })
    const node = r.factions[me]!.capital
    const limit = draftLimit(r, me, node, 'spear')
    const draft: Order = { kind: 'draft', faction: me, node, unit: 'spear', n: limit }
    const party: Order = { kind: 'party', faction: me, node }
    if (limit < 1 || partySize(r, me, node, false) <= 0) continue
    const board = planned(r, [party]) // 화면의 plan(): 개척을 먼저 해 본 판
    const fit = fitDrafts(board, me, [draft])
    assert.equal(fit.length, 1, `${reg}: 줄어든 징병이 남는다`)
    const n = (fit[0] as { n: number }).n
    assert.ok(n <= draftLimit(board, me, node, 'spear'))
    if (n < limit) shrunk++
    const got = (os: Order[]): number => advance(r, os).report.lines.reduce((t, l) => t + (l.kind === 'draft' && l.node === node ? l.n : 0), 0)
    assert.equal(got([party, ...fit]), n, `${reg}: 적힌 만큼 뽑힌다`)
    if (n < limit) assert.equal(got([party, draft]), 0, '맞추지 않으면 통째로 버려진다 (이 시험이 지키는 까닭)')
  }
  assert.ok(shrunk > 0, '한도가 줄어드는 판을 한 번은 봐야 한다')
})

it('징병 수를 맞출 때 다른 명령과 한도 안의 징병은 그대로 둔다', () => {
  const r = startRegion('jumong', 5, 'goguryeo')
  const node = r.factions['goguryeo']!.capital
  const os: Order[] = [{ kind: 'tax', faction: 'goguryeo', node, level: 2 }, { kind: 'draft', faction: 'goguryeo', node, unit: 'spear', n: 5 }]
  const fit = fitDrafts(r, 'goguryeo', os)
  assert.deepEqual(fit, os)
  assert.equal(fit[1], os[1])
})
