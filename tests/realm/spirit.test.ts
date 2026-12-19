// 소도의 신령 (realm/spirit.ts · 형 12-15) — 하나가 잡힐 때까지 머물고 · 손으로 잡으면 사기까지 · 각성한 장수는 대신 다녀온다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { advance } from '../../src/realm/season.ts'
import { armyOfHero, isAway } from '../../src/realm/heroes.ts'
import { SPIRIT_STAGES, sendSpirit, sendWhy, spiritOf, spiritReward, winSpirit } from '../../src/realm/spirit.ts'
import * as spiritRules from '../../src/realm/spirit.ts'
import { pairKey } from '../../src/realm/diplomacy.ts'
import { P } from '../../src/tune/params.ts'
import type { Realm } from '../../src/realm/types.ts'

const board = (seed = 1): Realm => { const r = startRegion('mahan', seed, 'baekje'); r.raidIntroReady = true; return advance(r, []).next }
const leader = (r: Realm): string => Object.values(r.armies).find((a) => a.faction === r.player && a.hero !== null && r.factions[r.player]!.ruler !== a.hero)?.hero
  ?? Object.values(r.heroes).find((h) => h.faction === r.player && h.status === 'free' && r.factions[r.player]!.ruler !== h.id)!.id

test('소도에 하나 — 달이 넘어가도 잡기 전에는 그대로 · 열린 신령만', () => {
  let r = board()
  const s = spiritOf(r)!
  assert.equal(r.nodes[s.node]!.kind, 'sodo')
  assert.equal(spiritOf(r, ['forest'])!.stage, 'forest', '처음 하는 사람에게는 구미호부터')
  for (let i = 0; i < 4; i++) { r = advance(r, []).next; assert.deepEqual(spiritOf(r), s) }
  assert.equal(spiritOf(startRegion('seorabeol', 1, 'saro')), null, '시험판은 1장에서만')
})

test('손으로 잡으면 곡식·쇠와 온 군대의 사기 · 석 달 뒤 다른 신령', () => {
  let r = board(3)
  const s = spiritOf(r)!, grain = r.stock[r.player]!.grain
  const got = winSpirit(r, s)!
  assert.equal(r.stock[r.player]!.grain, grain + got.grain)
  assert.ok(Object.values(r.armies).filter((a) => a.faction === r.player).every((a) => a.morale >= P.realm.moraleMax))
  assert.equal(winSpirit(r, s), null, '같은 달에 두 번 받지 않는다')
  for (let i = 0; i < P.realm.spiritBackMonths; i++) { assert.equal(spiritOf(r), null); r = advance(r, []).next }
  assert.notEqual(spiritOf(r)!.stage, s.stage, '방금 잡은 신령은 다음에 빠진다')
})

test('셋이 고르게 나온다', () => {
  const n = { forest: 0, ford: 0, palisade: 0 }
  for (let seed = 1; seed <= 300; seed++) { const r = startRegion('mahan', seed, 'baekje'); r.raidIntroReady = true; r.season = 2; n[spiritOf(r)!.stage]++ }
  for (const k of SPIRIT_STAGES) assert.ok(n[k] > 60 && n[k] < 140, JSON.stringify(n))
})

test('각성한 장수만 대신 — 그달은 비우고 다음 달 돌아와 제 군대를 다시 맡는다', () => {
  const r = board(5), id = leader(r), s = spiritOf(r)!
  assert.equal(sendWhy(r, id), 'awake')
  assert.equal(sendSpirit(r, id, s), false)
  r.heroes[id]!.ascended = true
  const army = armyOfHero(r, id)?.id
  assert.equal(sendWhy(r, r.factions[r.player]!.ruler!), r.heroes[r.factions[r.player]!.ruler!]!.ascended === true ? 'ruler' : 'awake')
  assert.equal(sendSpirit(r, id, s), true)
  assert.ok(isAway(r, id))
  assert.equal(spiritOf(r), null, '가 있는 동안은 자리가 빈다')
  const { next, report } = advance(r, [])
  const line = report.lines.find((l) => l.kind === 'spirit')
  assert.ok(line !== undefined && line.kind === 'spirit' && line.hero === id)
  assert.equal(line.grain, spiritReward(next, true).grain)
  assert.ok(line.grain < spiritReward(next).grain, '손으로 잡는 것보다 적다')
  assert.ok(!isAway(next, id))
  if (army !== undefined && next.armies[army] !== undefined) assert.equal(next.armies[army]!.hero, id)
  assert.equal(next.spirits!.trip, undefined)
})

test('신령이 있어도 판의 셈은 그대로 — 같은 씨앗은 같은 판', () => {
  const run = (): string => { let r = board(9); for (let i = 0; i < 6; i++) r = advance(r, []).next; return JSON.stringify(r) }
  assert.equal(run(), run())
})


test('예고한 기한에는 마한이 소도 신령의 군량과 쇠를 가져간다', () => {
  let r = board()
  spiritRules.noteSpiritArrival(r, ['forest'])
  const spirit = spiritOf(r)!
  const rival = spiritRules.spiritRival(r)!
  assert.equal(spirit.stage, 'forest', '출현할 때 열린 신령으로 고정된다')
  assert.equal(rival.faction, 'mokji')
  assert.equal(rival.turns, 3)
  assert.deepEqual(spiritRules.spiritRival(JSON.parse(JSON.stringify(r))), rival, '불러와도 마감은 같다')
  for (const left of [2, 1]) {
    r = advance(r, []).next
    assert.deepEqual(spiritOf(r), spirit)
    assert.equal(spiritRules.spiritRival(r)?.turns, left)
  }
  const due = advance(r, [])
  const otherwise = structuredClone(r)
  otherwise.spirits = { n: 0, t: 0 }
  const baseline = advance(otherwise, [])
  const lost = due.report.lines.find(l => l.kind === 'spirit-rival')
  assert.ok(lost !== undefined)
  assert.equal(lost.faction, 'mokji')
  assert.equal(due.next.stock.mokji!.grain, baseline.next.stock.mokji!.grain + lost.grain)
  assert.equal(due.next.stock.mokji!.iron, baseline.next.stock.mokji!.iron + lost.iron)
  assert.deepEqual(due.next.stock.baekje, baseline.next.stock.baekje, '플레이어가 가진 자원을 뺏지 않는다')
  assert.equal(spiritOf(due.next), null)
  assert.equal(winSpirit(due.next, spirit), null, '이미 끝난 신령으로 보상을 중복 수령할 수 없다')
  assert.ok(!advance(due.next, []).report.lines.some(l => l.kind === 'spirit-rival'))
})

test('기한에 직접 토벌하거나 각성 장수를 보내면 마한은 보상을 받지 못한다', () => {
  let r = board(5)
  spiritRules.noteSpiritArrival(r, ['forest'])
  r = advance(advance(r, []).next, []).next
  const spirit = spiritOf(r)!
  const sent = structuredClone(r)
  assert.ok(winSpirit(r, spirit))
  assert.ok(!advance(r, []).report.lines.some(l => l.kind === 'spirit-rival'))
  const hero = leader(sent)
  sent.heroes[hero]!.ascended = true
  assert.ok(sendSpirit(sent, hero, spirit))
  const report = advance(sent, []).report
  assert.ok(report.lines.some(l => l.kind === 'spirit'))
  assert.ok(!report.lines.some(l => l.kind === 'spirit-rival'))
})

test('마한과 화친하면 선점이 취소되고 같은 신령이 소도에 남는다', () => {
  let r = board()
  spiritRules.noteSpiritArrival(r, ['forest'])
  const s = spiritOf(r)!
  r.relations[pairKey(r.player, 'mokji')] = { state: 'truce', until: r.season + 10 }
  r = advance(r, []).next
  assert.deepEqual(spiritOf(r), s)
  assert.equal(spiritRules.spiritRival(r), null)
  spiritRules.noteSpiritArrival(r, SPIRIT_STAGES)
  assert.equal(spiritRules.spiritRival(r), null, '해제한 경쟁을 도로 열지 않는다')
})