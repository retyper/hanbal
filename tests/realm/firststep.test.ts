// 처음 온 사람의 첫 몇 달 (12-25): 배우는 판 목표 넘어감 · 징병 까닭 · 가장 가까운 적과 다음 한 걸음 · 내 승리와 맡은 군사 수
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REGION_IDS, regionNations, startRegion } from '../../src/realm/data/regions/index.ts'
import { startTutorial } from '../../src/realm/data/regions/tutorial.ts'
import { draftBlock, draftCost, draftLimit, hhOf, menOf } from '../../src/realm/economy.ts'
import { friendly, pairKey } from '../../src/realm/diplomacy.ts'
import { goalReach } from '../../src/realm/goal.ts'
import { advance } from '../../src/realm/season.ts'
import { reportText } from '../../src/realm/data/prose.ts'
import { reportEnAll } from '../../src/i18n/report-en.ts'
import type { Realm, ReportLine } from '../../src/realm/types.ts'
import { tutGoalKey } from '../../src/ui/realm/tutorial.ts'
import { visibleNodes } from '../../src/ui/realm/mapview.ts'
import { dirOf, firstStep, nearFoe, type StepPlan } from '../../src/ui/realm/firststep.ts'
import { P } from '../../src/tune/params.ts'

const FREE = REGION_IDS.filter((g) => g !== 'tutorial' && startRegion(g, 7, regionNations(g)[0]!).scenario === undefined)
const plan = (r: Realm, o: Partial<StepPlan> = {}): StepPlan => ({ vis: visibleNodes(r, r.player), moving: false, scoutable: [], scouts: [], canDraft: false, drafted: false, canGrow: true, ...o })

test('배우는 판: 출정을 고르면 바로 「다음 달」로 넘어간다', () => {
  const r = startTutorial(1)
  assert.equal(tutGoalKey(r, [], []), 'learn.goalMarch')
  r.armies['a-us']!.at = 'tut-galdae'
  assert.equal(tutGoalKey(r, [], ['a-us']), 'learn.goalGaetgol')
  assert.equal(tutGoalKey(r, ['a-us'], ['a-us']), 'learn.goalNext', '명령만 내고 아직 안 떠난 군대')
  assert.equal(tutGoalKey(r, ['없는 군대'], []), 'learn.goalMarch')
  r.nodes['tut-gaetgol']!.owner = r.player
  assert.equal(tutGoalKey(r, [], []), 'learn.goalWin')
})

test('징병 까닭: 못 뽑는 고을은 늘 까닭이 있고 숫자가 실제 한도와 맞는다', () => {
  for (const g of REGION_IDS) for (const f of regionNations(g)) {
    const r = startRegion(g, 7, f)
    for (const n of Object.values(r.nodes)) {
      if (n.owner !== r.player || n.kind === 'sodo') continue
      assert.equal(draftBlock(r, r.player, n.id) === null, draftLimit(r, r.player, n.id) > 0, `${g} ${f} ${n.id}`)
    }
  }
  // 구지봉 장의 가락: 곡식이 아니라 나라 군사 한도. 말한 만큼 집이 늘면 정말 풀린다
  const r = startRegion('gujibong', 7, regionNations('gujibong')[0]!)
  const cap = r.factions[r.player]!.capital
  const b = draftBlock(r, r.player, cap)
  assert.equal(b?.why, 'cap')
  if (b?.why !== 'cap') return
  assert.ok(b.men >= b.max && b.homes > 0)
  r.nodes[cap]!.hh += b.homes - 2
  assert.equal(draftBlock(r, r.player, cap)?.why, 'cap', '그보다 적으면 아직')
  r.nodes[cap]!.hh += 4
  assert.equal(draftBlock(r, r.player, cap), null)
})

test('자유 판: 고른 나라는 첫 달부터 징병이 열린다 · 넘치던 군사는 백성으로 돌아가 사람 수가 그대로다 (형 12-25)', () => {
  for (const g of ['byeonhan-mini', 'yeongnam', 'south', 'world'] as const) for (const f of regionNations(g)) {
    const r = startRegion(g, 7, f)
    assert.ok(draftLimit(r, f, r.factions[f]!.capital) > 0, `${g} ${f}`)
    for (const a of Object.values(r.armies)) for (const [k, n] of Object.entries(a.mix)) {
      const kit = a.kit?.[k as 'spear']
      if (kit !== undefined) assert.equal(Object.values(kit).reduce((s, x) => s + x, 0), n, `${g} ${f} ${a.id} ${k} 무장`)
    }
  }
  const people = (player: string): number => { const r = startRegion('byeonhan-mini', 7, player); return menOf(r, 'guya') + hhOf(r, 'guya') }
  const foe = startRegion('byeonhan-mini', 7, 'us')
  if (foe.factions['guya'] !== undefined) { assert.equal(people('guya'), people('us')); assert.ok(menOf(foe, 'guya') > menOf(startRegion('byeonhan-mini', 7, 'guya'), 'guya'), '적일 때는 그대로 세다') }
})

test('징병 까닭: 곡식 · 이번 달 몫', () => {
  const f = regionNations('byeonhan-mini').find((x) => { const q = startRegion('byeonhan-mini', 7, x); return draftLimit(q, x, q.factions[x]!.capital) > 0 })!
  const r = startRegion('byeonhan-mini', 7, f)
  const cap = r.factions[f]!.capital
  assert.equal(draftBlock(r, f, cap, draftLimit(r, f, cap))?.why === undefined, false, '다 고르면 까닭이 있다')
  r.stock[f]!.grain = 0; r.stock[f]!.iron = 0
  const b = draftBlock(r, f, cap)
  assert.equal(b?.why, 'grain')
  if (b?.why === 'grain') { assert.equal(b.have, 0); assert.ok(b.need > 0 && b.lot === P.realm.draftMinLot); assert.ok(b.need <= draftCost(b.lot, 2).grain) }
})

test('자유 판 모든 나라: 첫 달에 가까운 적과 다음 한 걸음이 있고, 안개를 지킨다', () => {
  assert.ok(FREE.length >= 3)
  for (const g of FREE) for (const f of regionNations(g)) {
    const r = startRegion(g, 7, f)
    const foe = nearFoe(r, 1)
    assert.ok(foe !== null, `${g} ${f}`)
    assert.ok(r.nodes[foe.node]!.owner === foe.faction && foe.faction !== f && !friendly(r, f, foe.faction))
    const p = plan(r), s = firstStep(r, foe, p, 1)
    assert.ok(s !== null, `${g} ${f}`)
    if ('to' in s) assert.ok(p.vis.has(s.to), `${g} ${f}: 안개 속 고을 이름을 말했다`)
    if (s.kind === 'approach' || s.kind === 'march') assert.ok(goalReach(r, f, r.armies[s.army]!.at).has(s.to), `${g} ${f}: 갈 수 없는 곳`)
  }
})

test('다음 한 걸음: 다가감 → 정찰 → 징병 → 출정 → 다음 달 · 첫 땅을 앗으면 걷힌다', () => {
  const r = startRegion('byeonhan-mini', 7, 'guya')
  const foe = nearFoe(r, 1)!
  const open = new Set(Object.keys(r.nodes))
  const me = r.player
  assert.equal(firstStep(r, foe, plan(r, { vis: new Set(Object.values(r.nodes).filter((n) => n.owner !== foe.faction).map((n) => n.id)) }), 1)?.kind, 'approach')
  delete r.intel[me]![foe.node]
  assert.equal(firstStep(r, foe, plan(r, { vis: open, scoutable: [foe.node] }), 1)?.kind, 'scout')
  assert.equal(firstStep(r, foe, plan(r, { vis: open, scoutable: [foe.node], scouts: [foe.node] }), 1)?.kind, 'next')
  r.intel[me]![foe.node] = { land: true, force: { season: r.season, f0: 1e6, u: 0.5, src: 'scout' }, alert: null }
  assert.equal(firstStep(r, foe, plan(r, { vis: open, canDraft: true }), 1)?.kind, 'draft')
  assert.equal(firstStep(r, foe, plan(r, { vis: open }), 1)?.kind, 'grow')
  assert.equal(firstStep(r, foe, plan(r, { vis: open, canGrow: false }), 1)?.kind, 'wait', '백성 탭이 잠긴 첫 몇 달')
  r.intel[me]![foe.node] = { land: true, force: { season: r.season, f0: 1, u: 0.5, src: 'scout' }, alert: null }
  r.nodes[foe.node]!.hh = 20 // 장정도 적은 마을
  assert.equal(firstStep(r, foe, plan(r, { vis: open, canDraft: true }), 1)?.kind, 'march')
  assert.equal(firstStep(r, foe, plan(r, { vis: open, moving: true }), 1)?.kind, 'next')
  r.relations = { ...r.relations, [pairKey(me, foe.faction)]: { state: 'neutral', until: null, took: { [me]: r.season } } }
  assert.equal(firstStep(r, foe, plan(r, { vis: open }), 1), null)
})

test('방향: 지도에서 위가 북쪽', () => {
  const r = startRegion('byeonhan-mini', 7, 'guya')
  const ids = Object.keys(r.nodes)
  const op: Record<string, string> = { n: 's', s: 'n', e: 'w', w: 'e', ne: 'sw', sw: 'ne', nw: 'se', se: 'nw' }
  for (const a of ids) for (const b of ids) if (a !== b) assert.equal(op[dirOf(r, a, b, 1.3)], dirOf(r, b, a, 1.3))
})

test('이번 달 나눠 보낸 군대의 싸움도 우리 싸움이다 · 재상이 맡긴 군사는 그때의 수', () => {
  const before = startRegion('byeonhan-mini', 7, 'guya')
  const me = before.player
  const a = Object.values(before.armies).find((x) => x.faction === me)!
  const { next: after } = advance(before, [])
  const foe = nearFoe(before, 1)!
  const line = { kind: 'battle', node: foe.node, attacker: 'new-split', atkFaction: me, defender: foe.faction, outcome: 'win', allies: [], pincer: false, atkLoss: 0.1, defLoss: 0.3 } as unknown as ReportLine
  assert.ok(!/소문/.test(reportText(before, after, line, me) ?? ''))
  assert.ok(!/Rumor/.test(reportEnAll(before, after, line, me) ?? ''))
  const hero = Object.values(before.heroes).find((h) => h.faction === me)!
  const led = { kind: 'chancellor', faction: me, hero: hero.id, army: a.id, men: 180 } as ReportLine
  assert.match(reportText(before, after, led, me) ?? '', /900명/)
  assert.match(reportEnAll(before, after, led, me) ?? '', /900 troops/)
})

test('다가가는 걸음은 어느 나라 쪽 길인지와 그 뒤 남은 걸음을 함께 싣는다 (비평 12-26 #4)', () => {
  let seen = 0
  for (const g of FREE) for (const f of regionNations(g)) {
    const r = startRegion(g, 7, f)
    const foe = nearFoe(r, 1)
    if (foe === null) continue
    const s = firstStep(r, foe, plan(r), 1)
    if (s === null || s.kind !== 'approach') continue
    seen++
    assert.equal(s.foe, foe.faction, `${g} ${f}`)
    assert.ok(s.left !== undefined && s.left >= 1, `${g} ${f}: 안개 속 적까지는 적어도 한 걸음 남는다`)
  }
  assert.ok(seen > 0, '다가가는 걸음이 뜨는 나라가 하나는 있어야 한다')
})
