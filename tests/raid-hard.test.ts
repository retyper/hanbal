// 82-HARD 「험」 (12-08 형 「모은 돈으로 강화 다하니까 너무 쉽다」 · 33-decisions 1번 · meta-progression-survivors-20261207 안 A)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { HAEBI_HARD as HD, HAEBI_STAGES as ST } from '../src/tune/params.ts'
import { createHaebi, runGold, spawnMob, stepHaebi, NO_BONUS } from '../src/raid/haebi.ts'
import { activeShop, hardCleared, hardOpen, record, refund, toggleOff, type RaidMeta } from '../src/raid/meta.ts'

const hash = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const meta = (): RaidMeta => ({ gold: 0, spent: 0, shop: { ...NO_BONUS }, cleared: {}, best: {}, runs: 0, heroes: {}, jackpots: {}, hard: {}, hardOn: false, off: [], pack: [], market: { run: 0, rolls: 0, sold: [] } })

test('험을 안 켠 판은 상태에 흔적이 없다 (옛 기록·해시 그대로) · 스테이지 판이 아니면 켜지지 않는다', () => {
  assert.equal(hash(createHaebi(7, 'stage', 'axe', {})), hash(createHaebi(7, 'stage', 'axe', { stage: 'forest' })))
  assert.equal('hard' in createHaebi(7, 'stage', 'axe', {}), false)
  assert.equal(createHaebi(7, 'stage', 'axe', { hard: true }).hard, true)
  assert.equal('hard' in createHaebi(7, 'trial', 'axe', { hard: true }), false)
})

test('험: 잡졸·두목 체력 · 받는 피해 · 금이 HAEBI_HARD 배 · 정예가 더 자주', () => {
  const pair = () => [createHaebi(7, 'stage', 'axe', { stage: 'ford' }), createHaebi(7, 'stage', 'axe', { stage: 'ford', hard: true })] as const
  {
    const [a, b] = pair()
    for (const r of [a, b]) { r.t = 120; spawnMob(r, 'club'); spawnMob(r, 'boss') }
    assert.ok(Math.abs(b.enemies[0]!.max / a.enemies[0]!.max - HD.hp) < 1e-9, '잡졸 체력')
    assert.ok(Math.abs(b.enemies[1]!.max / a.enemies[1]!.max - HD.bossHp) < 1e-9, '두목 체력')
  }
  {
    const [a, b] = pair()
    for (const r of [a, b]) { r.kills = 300; r.t = 200 }
    assert.ok(runGold(b) > runGold(a) * (HD.gold - .02), '금')
    assert.equal(ST.ford.gold * HD.gold, ST.ford.gold * 1.5)
  }
  {
    const [a, b] = pair()
    const hurt = (r: ReturnType<typeof createHaebi>) => { r.spawn = 1e9; r.nextElite = r.nextBarrage = 1e9; spawnMob(r, 'club'); const e = r.enemies[0]!; Object.assign(e, { x: r.x + 4, y: r.y, cd: 0 }); const hp = r.hp; for (let i = 0; i < 240 && r.hp === hp; i++) stepHaebi(r, { x: 0, y: 0 }, 1 / 120); return hp - r.hp }
    const da = hurt(a), db = hurt(b)
    assert.ok(da > 0 && db > da, `피해 ${da} → ${db}`)
  }
  {
    const [a, b] = pair()
    const gap = (r: ReturnType<typeof createHaebi>) => { r.spawn = 1e9; const first = r.nextElite; r.t = first; stepHaebi(r, { x: 0, y: 0 }, 1 / 120); return r.nextElite - first }
    assert.ok(Math.abs(gap(b) / gap(a) - HD.eliteEvery) < 1e-6, '정예 간격')
  }
})

test('험 기록: 깬 스테이지에서만 열리고 · 험으로 이기면 그 장수에게 ★ 하나 · 지면 없다', () => {
  const m = meta()
  assert.equal(hardOpen(m, 'forest'), false)
  record(m, 'forest', 100, true, 360, 'gj-heo')
  assert.equal(hardOpen(m, 'forest'), true); assert.equal(hardOpen(m, 'ford'), false)
  assert.equal(hardCleared(m, 'gj-heo', 'forest'), false, '보통으로 깬 것은 ★ 아님')
  assert.equal(record(m, 'forest', 100, false, 200, 'gj-heo', true).hardFirst, false)
  assert.equal(hardCleared(m, 'gj-heo', 'forest'), false, '지면 없다')
  assert.equal(record(m, 'forest', 100, true, 360, 'gj-heo', true).hardFirst, true)
  assert.equal(record(m, 'forest', 100, true, 360, 'gj-heo', true).hardFirst, false, '두 번째는 처음 아님')
  assert.equal(hardCleared(m, 'gj-heo', 'forest'), true); assert.equal(hardCleared(m, 'gj-suro', 'forest'), false)
  assert.deepEqual(m.hard, { 'gj-heo': ['forest'] })
})

test('산 강화 끄기: 값 없이 켰다 껐다 · 판에 붙는 것만 0 · 산 단계와 금은 그대로 · 안 산 칸은 못 끈다 · 되돌리면 끔도 풀린다', () => {
  const m = meta(); m.shop.might = 4; m.shop.vigor = 2; m.gold = 5000; m.spent = 1000
  assert.equal(toggleOff(m, 'armor'), false, '안 산 칸')
  assert.equal(toggleOff(m, 'might'), true)
  assert.equal(activeShop(m).might, 0); assert.equal(activeShop(m).vigor, 2); assert.equal(m.shop.might, 4); assert.equal(m.gold, 5000)
  assert.equal(toggleOff(m, 'might'), true); assert.equal(activeShop(m).might, 4)
  toggleOff(m, 'vigor'); assert.ok(refund(m)); assert.deepEqual(m.off, [])
})
