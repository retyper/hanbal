/**
 * 건물이 여는 병종 (형 12-23 「새 건물 지을 때 거기서 다른 유닛 뽑듯이 … 특수 유닛들도 그런 건물들 만들어질 때만」 · 12-24 「병종 늘리기 · 건물이랑 해금 연결」)
 *  - 투석기 = 대장간이 선 고을에서만 · 한 대씩(다루는 사람 engineCrew 명) · 대장간 한 단에 한 대 · 나무와 쇠가 든다
 *  - 장창병 = 장정 마을이 선 고을에서만
 *  - 창·활·방패는 잠그지 않는다
 *  - AI 도 같은 규칙 (건물 없이 안 뽑는다 · 있으면 뽑는다)
 *  - 자동 셈: 투석기는 성의 덤을 깎는다 · 들판에서는 하는 일이 없다 · 기병에 약하다
 *  - 본편 → 전장: 성을 치는 편의 투석기가 놓이고 돌을 던진다 · 같은 판이면 같은 결과 (A1)
 *  - 옛 저장: 새 칸이 없어도 그대로 돈다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { aiOrders, decide } from '../../src/realm/ai.ts'
import { counterMul, enginesOf, fortVs, power, type Force } from '../../src/realm/battle.ts'
import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { mixOf } from '../../src/realm/data/armymix.ts'
import { UNIT_NEEDS, addGood, catapultCrew, catapultRoom, draftLimit, draftNeeds, goodOf, stockOf, unitLock, unitsOpenedBy } from '../../src/realm/economy.ts'
import { movesOf } from '../../src/realm/estimate.ts'
import { missionSetup } from '../../src/realm/field-command.ts'
import { addMen } from '../../src/realm/kit.ts'
import { ANY_BATTLE, advance, draftable, seasonOf } from '../../src/realm/season.ts'
import { lvOf, withSite } from '../../src/realm/works.ts'
import type { Order, Realm } from '../../src/realm/types.ts'
import { createField, stepField } from '../../src/field/sim.ts'
import { LAB_DEFAULT, labSetup } from '../../src/field/scenario.ts'
import { P } from '../../src/tune/params.ts'

const CAP = 'our-cap'
const rich = (r: Realm, f = r.player): void => {
  const s = stockOf(r, f)
  s.grain = 100000
  s.iron = 1000
  addGood(r, f, 'wood', 1000)
}
/** 그 고을에 일터를 바로 세운다 (짓는 달을 건너뛴다) */
const put = (r: Realm, node: string, what: 'smithy' | 'yard', lv = 1): void => { r.nodes[node] = withSite(r.nodes[node]!, 99, what, lv) }
const draft = (r: Realm, unit: 'catapult' | 'pike' | 'spear', n: number, node = CAP): Order => ({ kind: 'draft', faction: r.player, node, unit, n })
const menOfKind = (r: Realm, f: string, k: 'catapult' | 'pike'): number => Object.values(r.armies).filter((a) => a.faction === f).reduce((s, a) => s + (a.mix[k] ?? 0), 0)
/** 집이 넉넉한 도읍 — 한 계절 몫이 투석기 한 대(crew)를 넘게 */
function start(seed = 7): Realm {
  const r = byeonhanMini(seed)
  r.nodes[CAP]!.hh = 4000
  rich(r)
  return r
}

describe('건물이 여는 병종: 잠금', () => {
  it('창·활·방패·기병·수군은 건물이 잠그지 않는다', () => {
    const r = start()
    for (const u of ['spear', 'bow', 'shield', 'horse', 'boat', 'crossbow'] as const) assert.equal(unitLock(r, CAP, u), null, u)
    assert.ok(draftLimit(r, r.player, CAP, 'spear') > 0)
    assert.deepEqual(UNIT_NEEDS, { catapult: 'smithy', pike: 'yard' })
    assert.deepEqual(unitsOpenedBy('smithy'), ['catapult'])
    assert.deepEqual(unitsOpenedBy('yard'), ['pike'])
    assert.deepEqual(unitsOpenedBy('paddy'), [])
  })

  it('대장간이 없으면 투석기를 못 뽑는다 · 명령을 내도 아무 일이 없다', () => {
    const r = start()
    assert.equal(lvOf(r.nodes[CAP], 'smithy'), 0)
    assert.equal(unitLock(r, CAP, 'catapult'), 'smithy')
    assert.equal(draftLimit(r, r.player, CAP, 'catapult'), 0)
    assert.ok(draftable(r.nodes[CAP]!, r, r.player).includes('catapult'), '잠긴 칸으로 보이려면 목록에는 있어야 한다')
    const next = advance(r, [draft(r, 'catapult', catapultCrew())]).next
    assert.equal(menOfKind(next, r.player, 'catapult'), 0)
  })

  it('대장간이 서면 그 고을에서 한 대씩 뽑는다 · 나무와 쇠가 든다 · 한 단에 한 대', () => {
    const r = start()
    put(r, CAP, 'smithy')
    const crew = catapultCrew()
    assert.equal(unitLock(r, CAP, 'catapult'), null)
    assert.equal(catapultRoom(r, r.player), 1)
    assert.equal(draftLimit(r, r.player, CAP, 'catapult'), crew)
    assert.deepEqual(draftNeeds('catapult', crew), { wood: P.realm.catapultWood, horse: 0, iron: P.realm.catapultIron })
    // 한 대가 안 되는 수는 받지 않는다
    assert.equal(menOfKind(advance(r, [draft(r, 'catapult', crew - 1)]).next, r.player, 'catapult'), 0)
    const wood0 = goodOf(stockOf(r, r.player), 'wood')
    const next = advance(r, [draft(r, 'catapult', crew)]).next
    assert.equal(menOfKind(next, r.player, 'catapult'), crew)
    assert.ok(goodOf(stockOf(next, r.player), 'wood') <= wood0 - P.realm.catapultWood + 200, '나무가 들었다') // 그 달에 난 나무를 빼고도
    // 한 단에 한 대 — 다 찼다
    assert.equal(catapultRoom(next, r.player), 0)
    assert.equal(draftLimit(next, r.player, CAP, 'catapult'), 0)
    // 다른 고을(대장간 없음)에서는 여전히 못 뽑는다
    const other = Object.values(next.nodes).find((n) => n.owner === r.player && n.id !== CAP)
    if (other !== undefined) assert.equal(draftLimit(next, r.player, other.id, 'catapult'), 0)
  })

  it('나무나 쇠가 없으면 대장간이 있어도 못 뽑는다', () => {
    const r = start()
    put(r, CAP, 'smithy')
    stockOf(r, r.player).iron = 0
    assert.equal(draftLimit(r, r.player, CAP, 'catapult'), 0)
  })

  it('장창병은 장정 마을이 선 고을에서만 뽑는다', () => {
    const r = start()
    assert.equal(unitLock(r, CAP, 'pike'), 'yard')
    assert.equal(draftLimit(r, r.player, CAP, 'pike'), 0)
    assert.equal(menOfKind(advance(r, [draft(r, 'pike', 20)]).next, r.player, 'pike'), 0)
    put(r, CAP, 'yard')
    assert.equal(unitLock(r, CAP, 'pike'), null)
    assert.ok(draftLimit(r, r.player, CAP, 'pike') >= 20)
    assert.equal(menOfKind(advance(r, [draft(r, 'pike', 20)]).next, r.player, 'pike'), 20)
    // 긴 창대에 나무가 든다 · 나무가 없으면 못 뽑는다
    assert.equal(draftNeeds('pike', 20).wood, Math.ceil(20 * P.realm.pikeWood))
    addGood(r, r.player, 'wood', -goodOf(stockOf(r, r.player), 'wood'))
    assert.equal(draftLimit(r, r.player, CAP, 'pike'), 0)
  })

  it('장창병은 기병에 강하고 활에 약하다 (하나가 모두를 이기지 않게)', () => {
    const F = (mix: Force['mix']): Force => ({ mix, equip: 'bronze', mu: 5, morale: 1 })
    assert.ok(counterMul(F({ pike: 100 }), F({ horse: 100 })) > 1)
    assert.ok(counterMul(F({ pike: 100 }), F({ bow: 100 })) < 1)
    assert.equal(counterMul(F({ pike: 100 }), F({ shield: 100 })), 1)
    assert.ok(counterMul(F({ spear: 100 }), F({ shield: 100 })) > 1, '방패는 창병이 뚫는다')
  })
})

describe('건물이 여는 병종: AI 도 같은 규칙', () => {
  /** AI 나라 하나를 가을로 맞추고 곳간을 채운다 */
  function aiRealm(smithy: boolean): { r: Realm; f: string; cap: string } {
    let r = byeonhanMini(11)
    const f = Object.keys(r.factions).find((x) => x !== r.player && r.factions[x]!.mind !== 'player')!
    const cap = r.factions[f]!.capital
    for (let i = 0; i < 24 && !['autumn', 'winter'].includes(seasonOf(r)); i++) r = advance(r, []).next
    r.nodes[cap]!.hh = 6000
    rich(r, f)
    if (smithy) put(r, cap, 'smithy')
    return { r, f, cap }
  }
  it('대장간이 없으면 투석기를 안 뽑고, 있으면 뽑는다', () => {
    const no = aiRealm(false)
    assert.ok(!decide(no.r, no.f, 'planner').some((o) => o.kind === 'draft' && o.unit === 'catapult'))
    const yes = aiRealm(true)
    const orders = decide(yes.r, yes.f, 'planner')
    const cat = orders.filter((o): o is Extract<Order, { kind: 'draft' }> => o.kind === 'draft' && o.unit === 'catapult')
    assert.equal(cat.length, 1, JSON.stringify(orders.filter((o) => o.kind === 'draft')))
    assert.equal(cat[0]!.node, yes.cap)
    assert.equal(cat[0]!.n, catapultCrew())
    // 판정을 지나 정말 군대에 실린다
    const next = advance(yes.r, orders).next
    assert.equal(menOfKind(next, yes.f, 'catapult'), catapultCrew())
  })

  it('스무 달 동안 어느 나라도 건물 없는 고을에서 장창병·투석기를 뽑지 않는다', () => {
    let r = byeonhanMini(3)
    for (let i = 0; i < 20 && !r.outcome; i++) {
      const orders = [...aiOrders(r), ...decide(r, r.player, 'planner')]
      for (const o of orders) if (o.kind === 'draft' && (o.unit === 'pike' || o.unit === 'catapult')) assert.equal(unitLock(r, o.node, o.unit), null, `${o.faction} ${o.node} ${o.unit}`)
      r = advance(r, orders).next
    }
  })

  it('예 결의 장창 몫은 창 몫에서 떼어 온다 (합은 그대로)', () => {
    const m = mixOf('bullae', () => false)
    assert.ok(Math.abs(m.reduce((a, [, w]) => a + w, 0) - 1) < 1e-9)
    assert.equal(m.find(([k]) => k === 'pike')?.[1], P.realm.pikeMix)
    // 다른 결은 그대로 · 풍습을 안 보면(나라 고르기 화면의 비) 옛 비 그대로
    assert.ok(!mixOf('guya', () => false).some(([k]) => k === 'pike'))
    assert.ok(!mixOf('bullae').some(([k]) => k === 'pike'))
  })
})

describe('투석기: 자동 셈', () => {
  const F = (mix: Force['mix']): Force => ({ mix, equip: 'bronze', mu: 5, morale: 1 })
  const crew = catapultCrew()
  it('한 대마다 성의 덤을 catapultFortCut 만큼 깎는다 · 싸움 하나에 engineMax 대까지 · 성이 없으면 그대로', () => {
    assert.equal(enginesOf({ spear: 300 }), 0)
    assert.equal(enginesOf({ catapult: crew - 1 }), 0)
    assert.equal(enginesOf({ catapult: crew }), 1)
    assert.equal(enginesOf({ catapult: crew * 9 }), P.field.engineMax)
    assert.equal(fortVs(1, { catapult: crew * 2 }), 1)
    assert.ok(Math.abs(fortVs(1.5, { catapult: crew }) - (1 + 0.5 * (1 - P.realm.catapultFortCut))) < 1e-9)
    assert.equal(fortVs(1.5, { spear: 300 }), 1.5)
  })
  it('성을 칠 때는 투석기를 끌고 간 쪽이 낫고, 들판에서는 그만큼 창병이 낫다', () => {
    const def = F({ spear: 200, bow: 100 })
    const wall = { fort: 1.6, crossing: false, ambush: 'none', snipeAtk: 1, snipeDef: 1 } as const
    const open = { ...wall, fort: 1 }
    const withCat = F({ spear: 300 - crew * 2, catapult: crew * 2 })
    const plain = F({ spear: 300 })
    const odds = (a: Force, g: typeof wall | typeof open): number => power(a, def, g, 'atk') / power(def, a, g, 'def')
    assert.ok(odds(withCat, wall) > odds(plain, wall), '성 앞에서는 투석기가 낫다')
    assert.ok(odds(withCat, open) < odds(plain, open), '들판에서는 투석기가 짐이다')
  })
  it('기병은 투석기를 덮친다', () => {
    const cat = F({ catapult: crew * 2 })
    const g = { fort: 1, crossing: false, ambush: 'none', snipeAtk: 1, snipeDef: 1 } as const
    assert.ok(power(cat, F({ horse: 80 }), g, 'def') < power(cat, F({ spear: 80 }), g, 'def'))
  })
})

describe('투석기: 본편에서 전장으로', () => {
  it('목책 고을을 치는 우리 군대의 투석기가 전장에 놓인다 · 다루는 사람은 줄에 서지 않는다', () => {
    const r = start(7)
    const army = Object.values(r.armies).find((a) => a.faction === r.player && a.march === null)!
    const move = movesOf(r, r.player, army).find((m) => m.hostile && r.nodes[m.to]?.owner !== null)
    assert.ok(move, '칠 수 있는 남의 고을이 있어야 한다')
    const crew = catapultCrew()
    const before = Object.values(army.mix).reduce((a, b) => a + (b ?? 0), 0)
    addMen(army, 'catapult', crew * 2, army.equip)
    if (!r.nodes[move.to]!.tags.includes('palisade')) r.nodes[move.to] = { ...r.nodes[move.to]!, tags: [...r.nodes[move.to]!.tags, 'palisade'] }
    const res = advance(r, [{ kind: 'march', army: army.id, edge: move.edge.id, ambush: false, follow: false }], {}, { [ANY_BATTLE]: { open: true, cmds: [] } })
    const battle = res.report.lines.find((l) => l.kind === 'battle')
    assert.ok(battle?.kind === 'battle' && battle.fieldMission, '실시간 전장이 열려야 한다')
    const mission = battle.fieldMission
    assert.deepEqual(mission.engines, [2, 0])
    const setup = missionSetup(mission)
    assert.ok(setup)
    assert.deepEqual(setup.engines, [2, 0])
    const men = setup.sides[0].men
    assert.equal(men.front + men.bows + men.horse, before, '투석기를 다루는 사람은 줄에 서지 않는다')
    const s = createField(setup)
    assert.ok(s.map.fort, '목책이 전장에 선다')
    assert.equal(s.engines?.length, 2)
  })

  it('전장에서 투석기가 돌을 던져 문을 깎는다 · 같은 판이면 같은 결과', () => {
    const run = (): { fired: number; gate: number; tick: number } => {
      const s = createField(labSetup({ ...LAB_DEFAULT, map: 'stake', foe: 1000, spread: 0, engines: [2, 0] }, 5))
      const gate0 = s.map.pieces.filter((p) => p.kind === 'gate').reduce((n, p) => n + p.hp, 0)
      for (let i = 0; i < 70 * P.field.hz && s.end === null; i++) stepField(s, [])
      return { fired: (s.engines ?? []).reduce((n, e) => n + e.fired, 0), gate: gate0 - s.map.pieces.filter((p) => p.kind === 'gate').reduce((n, p) => n + Math.max(0, p.hp), 0), tick: s.tick }
    }
    const a = run()
    assert.ok(a.fired > 0, '돌을 던졌다')
    assert.ok(a.gate > 0, '문이 깎였다')
    assert.deepEqual(run(), a)
  })
})

describe('옛 저장', () => {
  it('새 병종·건물 칸이 없는 옛 판도 그대로 돈다 (투석기 0대 · 잠금은 건물을 본다)', () => {
    let r = JSON.parse(readFileSync(new URL('./fixtures/realm-80eb366.json', import.meta.url), 'utf8')) as Realm
    for (const a of Object.values(r.armies)) assert.equal(enginesOf(a.mix), 0)
    for (const n of Object.values(r.nodes)) if (n.owner !== null) {
      assert.equal(draftLimit(r, n.owner, n.id, 'catapult'), 0)
      assert.equal(draftLimit(r, n.owner, n.id, 'pike'), 0)
      assert.ok(Number.isFinite(draftLimit(r, n.owner, n.id, 'spear')))
    }
    assert.equal(catapultRoom(r, r.player), 0)
    for (let i = 0; i < 4 && !r.outcome; i++) r = JSON.parse(JSON.stringify(advance(r, [...aiOrders(r), ...decide(r, r.player, 'planner')]).next)) as Realm
  })
})
