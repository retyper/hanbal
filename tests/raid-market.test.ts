// 상점 장터 (형 12-15 「상점에 아무것도 없던데. 좀 상점답게」) — 판마다 바뀌는 물건 · 보따리 · 물건 바꾸기 · 다음 판 한 번만
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HAEBI_GOODS as GD } from '../src/tune/params.ts'
import { NO_BONUS } from '../src/raid/haebi.ts'
import { marketStock, buyGood, returnGood, rerollMarket, rerollCost, packBonus, record, type RaidMeta } from '../src/raid/meta.ts'

const meta = (gold = 10000): RaidMeta => ({ gold, spent: 0, shop: { ...NO_BONUS }, cleared: {}, best: {}, runs: 0, heroes: {}, jackpots: {}, hard: {}, hardOn: false, off: [], pack: [], market: { run: 0, rolls: 0, sold: [] } })

test('장터: 물건 넷은 다시 열어도 같고, 판이 끝나면 바뀐다', () => {
  const m = meta(), a = marketStock(m)
  assert.equal(a.length, GD.slots); assert.equal(new Set(a).size, GD.slots)
  assert.deepEqual(marketStock(m), a)
  const seen = new Set<string>()
  for (let i = 0; i < 12; i++) { record(m, 'forest', 0, false, 10); seen.add(marketStock(m).join()) }
  assert.ok(seen.size >= 8, `판마다 물건이 바뀐다 (${seen.size}/12)`)
})

test('장터: 사면 금이 줄고 보따리에 들고, 팔린 것은 다시 못 산다 · 보따리는 셋까지 · 되돌리면 값 그대로', () => {
  const m = meta(), [k] = marketStock(m), c = GD.items[k!].cost
  assert.ok(buyGood(m, k!)); assert.equal(m.gold, 10000 - c); assert.deepEqual(m.pack, [k])
  assert.equal(buyGood(m, k!), false, '팔린 물건')
  for (const o of marketStock(m).slice(1)) buyGood(m, o)
  assert.equal(m.pack.length, GD.packMax)
  assert.ok(returnGood(m, 0)); assert.equal(m.pack.length, GD.packMax - 1)
  assert.ok(buyGood(m, k!), '되돌린 물건은 다시 산다')
})

test('장터: 물건 바꾸기는 값이 오르고, 금이 모자라면 안 바뀐다', () => {
  const m = meta(GD.reroll + GD.reroll + GD.rerollGrow - 1), a = marketStock(m)
  assert.ok(rerollMarket(m)); assert.notDeepEqual(marketStock(m), a)
  assert.equal(rerollCost(m), GD.reroll + GD.rerollGrow)
  assert.equal(rerollMarket(m), false); assert.equal(m.gold, GD.reroll + GD.rerollGrow - 1)
})

test('보따리는 강화 칸에 더한다 (단 끝을 넘어도) · 영구 강화는 그대로', () => {
  const shop = { ...NO_BONUS, might: 10 }, b = packBonus(shop, ['crown', 'crown', 'duck'])
  assert.equal(b.might, 10 + 2 * GD.items.crown.add); assert.equal(b.revive, GD.items.duck.add)
  assert.equal(shop.might, 10)
})
