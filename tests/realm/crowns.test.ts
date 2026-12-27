/**
 * 결승선 왕관 (src/ui/realm/crowns.ts · 위원회 11-08 loop L4) — 정복이 반을 넘으면 왕관이 뜨고, 쥔 도읍만큼 켜지고, 새로 쥔 도읍에서 날아온다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { startRegion } from '../../src/realm/data/regions/index.ts'
import { startYeongnam } from '../../src/realm/data/regions/yeongnam.ts'
import { makeVassal } from '../../src/realm/diplomacy.ts'
import { movesOf } from '../../src/realm/estimate.ts'
import { otherEnd } from '../../src/realm/season.ts'
import { crownCount, crownPhase, crownRowHtml, crownTargets, newCrowns, vassalCrown } from '../../src/ui/realm/crowns.ts'
import { P } from '../../src/tune/params.ts'

describe('결승선 왕관', () => {
  it('정복이 crownShowAt 몫을 넘어야 뜬다 · 남은 남의 도읍마다 · 쥔 만큼 켜진다', () => {
    const r = startYeongnam(1, 'saro')
    const me = r.player
    const c0 = crownCount(r, me)!
    assert.ok(c0.need > 1)
    assert.equal(crownPhase(r, me), false, '처음엔 안 뜬다')
    assert.equal(crownRowHtml(r, me, '/'), '')
    // 남의 도읍을 쥐어 crownShowAt 몫을 넘긴다
    const others = Object.values(r.factions).filter((f) => f.id !== me).map((f) => f.capital)
    const want = Math.ceil(c0.need * P.realm.crownShowAt) - c0.held
    for (const cap of others.slice(0, want)) r.nodes[cap]!.owner = me
    assert.equal(crownPhase(r, me), true)
    const t = crownTargets(r, me)
    assert.ok(t.size > 0 && [...t].every((id) => r.nodes[id]!.owner !== me), '왕관은 아직 못 쥔 도읍에만')
    const row = crownRowHtml(r, me, '/')
    assert.equal((row.match(/class="on"/g) ?? []).length, crownCount(r, me)!.held, '쥔 만큼 켜진다')
    assert.equal((row.match(/<img/g) ?? []).length, c0.need)
  })
  it('속국이 되겠다는 나라의 도읍 — 정복을 고른 판에서, 그 나라가 제 도읍을 쥐고 있을 때만 셈에서 빠진다고 알린다 (비평 12-27)', () => {
    const r = startYeongnam(1, 'saro')
    const me = r.player
    const foe = Object.values(r.factions).find((f) => f.id !== me)!
    const c = crownCount(r, me)!
    assert.equal(vassalCrown(r, me, foe.id, 'conquest'), c.need)
    assert.equal(vassalCrown(r, me, foe.id, null), c.need, '아직 안 골랐으면 목표 띠가 정복을 말한다')
    for (const p of ['suzerain', 'ironsea', 'rite']) assert.equal(vassalCrown(r, me, foe.id, p), null, p)
    // 정말 그런가 — 받으면 그 도읍은 칠 곳이 아니게 되고 쥔 도읍 수도 그대로다
    const v = structuredClone(r)
    const ed = Object.values(v.edges).find((e) => otherEnd(e, foe.capital) !== null)!
    const a = Object.values(v.armies).find((x) => x.faction === me)!
    a.at = otherEnd(ed, foe.capital)!
    const hits = (): boolean => movesOf(v, me, a).some((m) => m.to === foe.capital && m.hostile)
    assert.equal(hits(), true, '받기 전에는 칠 수 있다')
    makeVassal(v, foe.id, me, [])
    assert.equal(hits(), false, '속국은 못 친다')
    assert.equal(crownCount(v, me)!.held, c.held)
    // 그 도읍이 이미 다른 나라(또는 우리) 손이면 받아도 셈이 그대로다
    const taken = structuredClone(r)
    taken.nodes[foe.capital]!.owner = me
    assert.equal(vassalCrown(taken, me, foe.id, 'conquest'), null)
    // 이야기 장은 도읍 수로 이기지 않는다
    const story = startRegion('mahan', 1, 'baekje')
    assert.equal(vassalCrown(story, 'baekje', Object.keys(story.factions).find((f) => f !== 'baekje')!, null), null)
  })
  it('새로 쥔 남의 도읍만 날아온다 (우리 도읍·옛 것 빼고)', () => {
    const prev = startYeongnam(1, 'saro')
    const next = structuredClone(prev)
    const cap = Object.values(next.factions).find((f) => f.id !== next.player)!.capital
    next.nodes[cap]!.owner = next.player
    assert.deepEqual(newCrowns(prev, next, next.player), [cap])
    assert.deepEqual(newCrowns(next, next, next.player), [])
  })
})
