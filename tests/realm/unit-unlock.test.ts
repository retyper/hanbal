/**
 * 건물이 여는 병종 (형 12-23 「새 건물 지을 때 거기서 다른 유닛 뽑듯이 … 특수 유닛들도 그런 건물들 만들어질 때만」 · 12-24 「병종 늘리기 · 건물이랑 해금 연결」)
 *  - 투석기 = 대장간이 선 고을에서만 · 한 대씩(다루는 사람 engineCrew 명) · 대장간 한 단에 한 대 · 나무와 쇠가 든다
 *  - 장창병 = 장정 마을이 선 고을에서만
 *  - 도끼병 = 목수 마을 2단이 선 고을에서만 (12-25)
 *  - 돌팔매병 = 장정 마을 · 척후 = 말 목장 2단 · 불화살병 = 대장간 2단 (12-25)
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
import { catapultsIn, counterMul, enginesOf, fortVs, OPEN_FIELD, power, winChance, type Field, type Force } from '../../src/realm/battle.ts'
import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { regionNations, startRegion } from '../../src/realm/data/regions/index.ts'
import { kyeolOf } from '../../src/realm/data/customs.ts'
import { mixOf, withAxes, withFirebows, withScouts, withSlingers } from '../../src/realm/data/armymix.ts'
import { UNIT_NEEDS, addGood, catapultCrew, catapultRoom, draftLimit, draftNeeds, draftPay, goodOf, stockOf, unitLock, unitNeedLv, unitsOpenedBy } from '../../src/realm/economy.ts'
import { movesOf } from '../../src/realm/estimate.ts'
import { missionSetup } from '../../src/realm/field-command.ts'
import { addMen, kitOf, scaleKinds, scaleMen } from '../../src/realm/kit.ts'
import { migrate } from '../../src/realm/migrate.ts'
import { ANY_BATTLE, advance, draftable, marchCut, planned, seasonOf } from '../../src/realm/season.ts'
import { lvOf, sitesOf, withSite } from '../../src/realm/works.ts'
import type { Army, Order, Realm } from '../../src/realm/types.ts'
import { createField, stepField } from '../../src/field/sim.ts'
import { LAB_DEFAULT, labSetup } from '../../src/field/scenario.ts'
import { P } from '../../src/tune/params.ts'

const CAP = 'our-cap'
type NewUnit = 'slinger' | 'scout' | 'firebow'
/** 새 병종 셋이 요구하는 일터와 단 (12-25) */
const NEW = { slinger: ['yard', 1], scout: ['ranch', 2], firebow: ['smithy', 2] } as const
const rich = (r: Realm, f = r.player): void => {
  const s = stockOf(r, f)
  s.grain = 100000
  s.iron = 1000
  addGood(r, f, 'wood', 1000)
}
/** 그 고을에 일터를 바로 세운다 (짓는 달을 건너뛴다) */
const put = (r: Realm, node: string, what: 'smithy' | 'yard' | 'lumber' | 'ranch', lv = 1): void => { r.nodes[node] = withSite(r.nodes[node]!, 99, what, lv) }
const draft = (r: Realm, unit: 'catapult' | 'pike' | 'axe' | 'spear' | NewUnit, n: number, node = CAP): Order => ({ kind: 'draft', faction: r.player, node, unit, n })
const menOfKind = (r: Realm, f: string, k: 'catapult' | 'pike' | 'axe' | NewUnit): number => Object.values(r.armies).filter((a) => a.faction === f).reduce((s, a) => s + (a.mix[k] ?? 0), 0)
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
    assert.deepEqual(UNIT_NEEDS, { catapult: 'smithy', pike: 'yard', axe: 'lumber', slinger: 'yard', scout: 'ranch', firebow: 'smithy' })
    assert.deepEqual(unitsOpenedBy('smithy'), ['catapult', 'firebow'])
    assert.deepEqual(unitsOpenedBy('yard'), ['pike', 'slinger'])
    assert.deepEqual(unitsOpenedBy('lumber'), ['axe'])
    assert.deepEqual(unitsOpenedBy('ranch'), ['scout'])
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

  it('장창병은 기병에만 창병보다 세고, 다른 상대에는 모두 창병보다 약하다 (칠 때도 지킬 때도 · 형 12-25)', () => {
    const F = (mix: Force['mix']): Force => ({ mix, equip: 'bronze', mu: 5, morale: 1 })
    const pike = F({ pike: 300 }), spear = F({ spear: 300 })
    for (const edge of ['field', undefined] as const) {
      const g: Field = { ...OPEN_FIELD, ...(edge ? { edge } : {}) }
      const win = (me: Force, foe: Force, at: boolean): number => at
        ? winChance(power(me, foe, g, 'atk'), power(foe, me, g, 'def'))
        : 1 - winChance(power(foe, me, g, 'atk'), power(me, foe, g, 'def'))
      for (const at of [true, false]) {
        const horse = F({ horse: 300 })
        assert.ok(win(pike, horse, at) - win(spear, horse, at) >= 0.09, `기병 ${edge} ${at}`)
        for (const k of ['shield', 'bow', 'crossbow', 'spear', 'axe'] as const) {
          const d = win(spear, F({ [k]: 300 }), at) - win(pike, F({ [k]: 300 }), at)
          assert.ok(d >= 0.04 && d <= 0.18, `${k} ${edge} ${at ? '칠 때' : '지킬 때'} ${d}`)
        }
      }
    }
    assert.equal(counterMul(pike, F({ horse: 100 })), P.realm.pikeHorseUp)
    assert.ok(counterMul(pike, F({ bow: 100 })) < counterMul(spear, F({ bow: 100 })))
    assert.equal(counterMul(pike, pike), 1)
  })

  it('AI(예 결)는 정찰로 본 남의 군대에 기병이 넉넉할 때만 장창병을 뽑는다 (아니면 창병)', () => {
    let r = startRegion('world', 5, 'guya')
    const f = Object.keys(r.factions).find((x) => kyeolOf(x) === 'ye')!
    for (let i = 0; i < 12 && seasonOf(r) !== 'autumn'; i++) r = advance(r, []).next
    const cap = r.factions[f]!.capital
    put(r, cap, 'yard')
    rich(r, f)
    r.nodes[cap]!.hh += 3000
    const drafted = (horse: number): string[] => {
      const x = structuredClone(r)
      x.intel[f] = {}
      for (const n of Object.values(x.nodes)) if (n.owner === 'guya') x.intel[f]![n.id] = { force: { season: x.season, lo: 100, hi: 100, mix: { spear: 1 - horse, horse } } } as never
      return aiOrders(x).flatMap((o) => (o.kind === 'draft' && o.faction === f ? [o.unit] : []))
    }
    assert.ok(!drafted(0).includes('pike') && drafted(0).includes('spear'))
    assert.ok(drafted(0.4).includes('pike'))
  })
})

describe('도끼병', () => {
  const F = (mix: Force['mix']): Force => ({ mix, equip: 'bronze', mu: 5, morale: 1 })
  const wall = { fort: 1.6, crossing: false, ambush: 'none', snipeAtk: 1, snipeDef: 1 } as const
  const open = { ...wall, fort: 1 }
  const odds = (a: Force, d: Force, g: typeof wall | typeof open): number => power(a, d, g, 'atk') / power(d, a, g, 'def')

  it('목수 마을 2단이 선 고을에서만 뽑는다 · 1단은 모자라다 · 나무와 쇠가 든다', () => {
    const r = start()
    assert.equal(unitNeedLv('axe'), 2)
    for (const lv of [0, 1]) {
      if (lv > 0) put(r, CAP, 'lumber', lv)
      assert.equal(unitLock(r, CAP, 'axe'), 'lumber')
      assert.equal(draftLimit(r, r.player, CAP, 'axe'), 0)
      assert.equal(menOfKind(advance(r, [draft(r, 'axe', 20)]).next, r.player, 'axe'), 0)
    }
    assert.ok(draftable(r.nodes[CAP]!, r, r.player).includes('axe'), '잠긴 칸으로 보인다')
    r.nodes[CAP] = withSite(r.nodes[CAP]!, sitesOf(r.nodes[CAP]).findIndex((s) => s.what === 'lumber'), 'lumber', 2)
    assert.equal(unitLock(r, CAP, 'axe'), null)
    assert.ok(draftLimit(r, r.player, CAP, 'axe') >= 40)
    assert.deepEqual(draftNeeds('axe', 40), { wood: Math.ceil(40 * P.realm.axeWood), horse: 0, iron: Math.ceil(40 * P.realm.axeIron) })
    const plain = advance(r, []).next, next = advance(r, [draft(r, 'axe', 40)]).next
    assert.equal(menOfKind(next, r.player, 'axe'), 40)
    assert.ok(goodOf(stockOf(next, r.player), 'wood') < goodOf(stockOf(plain, r.player), 'wood'))
    assert.ok(stockOf(next, r.player).iron < stockOf(plain, r.player).iron)
  })

  it('나무나 쇠가 모자라면 그만큼만 뽑고, 한도까지의 명령은 늘 받아들여진다 (쇠가 돈인 나라도)', () => {
    for (const [wood, iron, grain] of [[0, 50, 9000], [50, 0, 9000], [3, 50, 9000], [50, 3, 9000], [7, 1, 9000], [50, 5, 4], [50, 9, 1]] as const) {
      const r = start()
      put(r, CAP, 'lumber', 2)
      const s = stockOf(r, r.player)
      s.iron = iron
      s.grain = grain
      addGood(r, r.player, 'wood', wood - goodOf(s, 'wood'))
      const n = draftLimit(r, r.player, CAP, 'axe')
      if (wood === 0 || iron === 0) { assert.equal(n, 0); continue }
      assert.ok(n > 0, `${wood} ${iron} ${grain}`)
      assert.ok(n * P.realm.axeWood <= wood + 1e-9 && n * P.realm.axeIron <= iron + 1e-9)
      assert.equal(menOfKind(advance(r, [draft(r, 'axe', n)]).next, r.player, 'axe'), n, `나무 ${wood} 쇠 ${iron} 곡식 ${grain} · ${n}명`)
    }
  })

  it('방패병에는 창병보다 세고, 활과 기병에는 진다', () => {
    const c = (a: Force['mix'], b: Force['mix']): number => counterMul(F(a), F(b))
    assert.equal(c({ axe: 100 }, { shield: 100 }), P.realm.axeShieldUp)
    assert.ok(P.realm.axeShieldUp > c({ spear: 100 }, { shield: 100 }))
    assert.equal(c({ shield: 100 }, { axe: 100 }), P.realm.counterDown)
    for (const k of ['bow', 'horse'] as const) {
      assert.equal(c({ axe: 100 }, { [k]: 100 }), P.realm.counterDown, k)
      assert.equal(c({ [k]: 100 }, { axe: 100 }), P.realm.counterUp, k)
    }
    assert.equal(c({ axe: 100 }, { spear: 100 }), 1)
    const axe = F({ axe: 300 }), spear = F({ spear: 300 })
    assert.ok(odds(axe, F({ shield: 300 }), open) > odds(spear, F({ shield: 300 }), open))
    assert.ok(odds(axe, F({ horse: 300 }), open) < odds(spear, F({ horse: 300 }), open))
    assert.ok(odds(axe, F({ spear: 300 }), open) < 1.0001 && odds(axe, F({ spear: 300 }), open) < odds(spear, F({ spear: 300 }), open), '들판의 맞붙음은 창병이 낫다')
  })

  it('도끼병 몫만큼 성의 덤을 깎는다 · 투석기와 겹쳐도 성의 덤이 1 아래로는 안 간다', () => {
    assert.ok(Math.abs(fortVs(1.6, { axe: 300 }) - (1 + 0.6 * (1 - P.realm.axeFortCut))) < 1e-9)
    assert.ok(Math.abs(fortVs(1.6, { axe: 150, spear: 150 }) - (1 + 0.6 * (1 - P.realm.axeFortCut / 2))) < 1e-9)
    assert.equal(fortVs(1, { axe: 300 }), 1)
    assert.equal(fortVs(1.6, { axe: 0, spear: 10 }), 1.6)
    assert.ok(fortVs(1.6, { axe: 900, catapult: catapultCrew() * P.field.engineMax }) >= 1)
    const def = F({ spear: 200, bow: 100 })
    assert.ok(odds(F({ spear: 200, axe: 100 }), def, wall) > odds(F({ spear: 300 }), def, wall), '목책 앞에서는 도끼병을 섞은 쪽이 낫다')
    assert.ok(odds(F({ spear: 200, axe: 100 }), def, open) < odds(F({ spear: 300 }), def, open), '들판에서는 창병만인 쪽이 낫다')
  })

  it('잃을 때 제 몫대로 줄고 무장도 따라간다 · 저장을 거쳐도 그대로 · 나누면 데려간 만큼', () => {
    const r = start()
    const a = Object.values(r.armies).find((x) => x.faction === r.player && x.march === null)!
    a.mix = { spear: 100 }
    delete a.kit
    addMen(a, 'axe', 80, 'ironTip')
    scaleKinds(a, (k) => (k === 'axe' ? 0.5 : 1))
    assert.deepEqual(a.mix, { spear: 100, axe: 40 })
    assert.equal(Object.values(kitOf(a).axe ?? {}).reduce((x, y) => x + (y ?? 0), 0), 40)
    const saved = JSON.parse(JSON.stringify(r)) as Realm
    migrate(saved)
    assert.equal(saved.armies[a.id]!.mix.axe, 40)
    const next = planned(saved, [{ kind: 'split', army: a.id, id: 'a-new', hero: false, take: { axe: 30, spear: 20 } }])
    assert.equal(next.armies['a-new']?.mix.axe, 30)
    assert.equal(next.armies[a.id]!.mix.axe, 10)
  })

  it('AI 는 목수 마을 2단이 선 고을에서만 창 몫을 조금 돌린다 (그 단이 아니면 옛 명령 그대로)', () => {
    let r = byeonhanMini(11)
    const f = Object.keys(r.factions).find((x) => x !== r.player && r.factions[x]!.mind !== 'player')!
    const cap = r.factions[f]!.capital
    for (let i = 0; i < 24 && !['autumn', 'winter'].includes(seasonOf(r)); i++) r = advance(r, []).next
    r.nodes[cap]!.hh = 6000
    rich(r, f)
    // 새로 다 뽑는 판 — 병종마다 비대로 모자라다
    for (const a of Object.values(r.armies)) if (a.faction === f) { a.mix = { spear: 40, bow: 60, shield: 30 }; delete a.kit }
    const drafts = (x: Realm): Extract<Order, { kind: 'draft' }>[] => decide(x, f, 'planner').filter((o): o is Extract<Order, { kind: 'draft' }> => o.kind === 'draft')
    const one = structuredClone(r); put(one, cap, 'lumber', 1)
    assert.ok(!drafts(one).some((o) => o.unit === 'axe'))
    const two = structuredClone(r); put(two, cap, 'lumber', 2)
    let axe = 0
    let x = two
    for (let i = 0; i < 6; i++) { const os = decide(x, f, 'planner'); for (const o of os) if (o.kind === 'draft' && o.unit === 'axe') { assert.equal(o.node, cap); axe += o.n } x = advance(x, os).next }
    assert.ok(axe > 0, '도끼병을 뽑았다')
    const m = withAxes(mixOf('guya', () => false))
    assert.ok(Math.abs(m.reduce((a, [, w]) => a + w, 0) - 1) < 1e-9)
    assert.equal(m.find(([k]) => k === 'axe')?.[1], P.realm.axeMix)
  })
})

describe('돌팔매병 · 척후 · 불화살병 (12-25)', () => {
  const units = ['slinger', 'scout', 'firebow'] as const
  const F = (mix: Force['mix']): Force => ({ mix, equip: 'bronze', mu: 5, morale: 1 })
  const c = (a: Force['mix'], b: Force['mix']): number => counterMul(F(a), F(b))
  const odds = (a: Force, d: Force, g: Field): number => power(a, d, g, 'atk') / power(d, a, g, 'def')
  /** 곳간이 넉넉한 도읍 (말까지) */
  const full = (): Realm => { const r = start(); addGood(r, r.player, 'horse', 1000); return r }

  it('제 일터가 제 단으로 선 고을에서만 뽑는다 · 못 미치면 명령을 내도 아무 일이 없다', () => {
    for (const k of units) {
      const [site, lv] = NEW[k]
      assert.equal(unitNeedLv(k), lv, k)
      for (let have = 0; have < lv; have++) {
        const r = full()
        if (have > 0) put(r, CAP, site, have)
        assert.equal(unitLock(r, CAP, k), site, `${k} ${have}단`)
        assert.equal(draftLimit(r, r.player, CAP, k), 0, k)
        assert.ok(draftable(r.nodes[CAP]!, r, r.player).includes(k), '잠긴 칸으로 보이려면 목록에는 있어야 한다')
        assert.equal(menOfKind(advance(r, [draft(r, k, 40)]).next, r.player, k), 0, k)
      }
      const r = full()
      put(r, CAP, site, lv)
      assert.equal(unitLock(r, CAP, k), null, k)
      assert.equal(menOfKind(advance(r, [draft(r, k, 40)]).next, r.player, k), 40, k)
    }
  })

  it('값: 돌팔매병은 곡식이 덜 들고 쇠가 안 든다 · 척후는 말이 기병의 반 · 불화살병은 나무가 든다', () => {
    const r = full()
    stockOf(r, r.player).iron = 0 // 덩이쇠 나라라 쇠가 있으면 징병값 일부를 쇠로 낸다
    put(r, CAP, 'yard'); put(r, CAP, 'ranch', 2); put(r, CAP, 'smithy', 2)
    const plain = stockOf(advance(r, []).next, r.player)
    const spent = (k: Parameters<typeof draft>[1]) => { const s = stockOf(advance(r, [draft(r, k, 40)]).next, r.player); return { grain: plain.grain - s.grain, iron: plain.iron - s.iron, wood: goodOf(plain, 'wood') - goodOf(s, 'wood'), horse: goodOf(plain, 'horse') - goodOf(s, 'horse') } }
    const spear = spent('spear'), sling = spent('slinger'), scout = spent('scout'), fire = spent('firebow')
    assert.ok(sling.grain < spear.grain, `${sling.grain} ${spear.grain}`)
    for (const x of [sling, scout, fire]) assert.ok(Math.abs(x.iron - spear.iron) < 1e-9)
    assert.ok(Math.abs(scout.horse - spear.horse - 40 * P.realm.scoutHorse) < 1e-9, JSON.stringify(scout))
    assert.ok(P.realm.scoutHorse < P.realm.horsePerRider)
    assert.ok(Math.abs(fire.wood - spear.wood - 40 * P.realm.firebowWood) < 1e-9, JSON.stringify(fire))
    stockOf(r, r.player).iron = 1000
    assert.ok(draftPay(r, r.player, 40, 0, 'spear').iron > 0)
    assert.equal(draftPay(r, r.player, 40, 0, 'slinger').iron, 0, '돌팔매병은 덩이쇠 나라에서도 쇠가 안 든다')
  })

  it('말이나 나무가 모자라면 그만큼만 뽑고, 한도까지의 명령은 받아들여진다', () => {
    for (const [k, good, per] of [['scout', 'horse', P.realm.scoutHorse], ['firebow', 'wood', P.realm.firebowWood]] as const) for (const have of [0, 3, 7]) {
      const r = start()
      put(r, CAP, NEW[k][0], NEW[k][1])
      addGood(r, r.player, good, have - goodOf(stockOf(r, r.player), good))
      const n = draftLimit(r, r.player, CAP, k)
      if (have === 0) { assert.equal(n, 0, k); continue }
      assert.ok(n > 0 && n * per <= have + 1e-9, `${k} ${have} → ${n}`)
      assert.equal(menOfKind(advance(r, [draft(r, k, n)]).next, r.player, k), n, `${k} ${have}`)
    }
  })

  it('상성: 돌팔매병은 방패병에 크게 약하고 창병에 세다 · 척후는 활을 잡고 창에 진다 · 불화살병은 방패와 말에 약하다', () => {
    const { counterUp: up, counterDown: down } = P.realm
    assert.equal(c({ slinger: 100 }, { shield: 100 }), P.realm.slingerShieldDown)
    assert.ok(P.realm.slingerShieldDown < c({ bow: 100 }, { shield: 100 }))
    assert.equal(c({ slinger: 100 }, { spear: 100 }), up)
    assert.equal(c({ slinger: 100 }, { horse: 100 }), down)
    assert.equal(c({ scout: 100 }, { bow: 100 }), up)
    for (const k of ['spear', 'horse'] as const) assert.equal(c({ scout: 100 }, { [k]: 100 }), down, k)
    for (const k of ['shield', 'horse', 'scout'] as const) assert.equal(c({ firebow: 100 }, { [k]: 100 }), down, k)
    const spear = F({ spear: 300 }), bow = F({ bow: 300 })
    assert.ok(odds(F({ slinger: 300 }), spear, OPEN_FIELD) < odds(bow, spear, OPEN_FIELD), '같은 사람 수면 활이 낫다')
    assert.ok(odds(F({ scout: 300 }), bow, OPEN_FIELD) < odds(F({ horse: 300 }), bow, OPEN_FIELD), '같은 사람 수면 기병이 낫다')
    assert.ok(odds(F({ firebow: 300 }), spear, OPEN_FIELD) < odds(bow, spear, OPEN_FIELD), '들판에서는 활이 낫다')
  })

  it('불화살병은 성의 덤을 깎고, 지키는 쪽이면 투석기의 몫을 줄인다 · 1 아래로는 안 간다', () => {
    assert.ok(Math.abs(fortVs(1.6, { firebow: 300 }) - (1 + 0.6 * (1 - P.realm.firebowFortCut))) < 1e-9)
    assert.equal(fortVs(1, { firebow: 300 }), 1)
    const cat = { spear: 200, catapult: catapultCrew() * 2 }
    assert.ok(fortVs(1.6, cat, { firebow: 200 }) > fortVs(1.6, cat, { bow: 200 }))
    assert.ok(fortVs(1.6, cat, { firebow: 200 }) <= 1.6)
    assert.ok(fortVs(1.6, { firebow: 900, axe: 900, catapult: catapultCrew() * P.field.engineMax }) >= 1)
  })

  it('척후 군대는 뭍길을 기병보다 더 줄인다', () => {
    const r = start()
    const a = Object.values(r.armies).find((x) => x.faction === r.player && x.march === null)!
    const cut = (mix: Army['mix']): number => marchCut({ ...r, clock: 'month' }, { ...a, hero: null, mix })
    const base = cut({ spear: 100 })
    assert.ok(cut({ scout: 100 }) >= cut({ horse: 100 }) && cut({ horse: 100 }) >= base)
    assert.ok(P.realm.scoutMarchCut > P.realm.horseMarchCut)
  })

  it('저장을 거쳐도 병종과 무장이 그대로 · 이어서 돌리면 같은 판 · 나누면 데려간 만큼', () => {
    const r = full()
    const a = Object.values(r.armies).find((x) => x.faction === r.player && x.march === null)!
    a.mix = { spear: 100 }
    delete a.kit
    for (const k of units) addMen(a, k, 40, 'ironTip')
    const saved = JSON.parse(JSON.stringify(r)) as Realm
    migrate(saved)
    for (const k of units) {
      assert.equal(saved.armies[a.id]!.mix[k], 40)
      assert.equal(Object.values(kitOf(saved.armies[a.id]!)[k] ?? {}).reduce((x, y) => x + (y ?? 0), 0), 40)
    }
    const next = planned(saved, [{ kind: 'split', army: a.id, id: 'a-new', hero: false, take: { slinger: 10, scout: 20, firebow: 30 } }])
    assert.deepEqual(units.map((k) => next.armies['a-new']?.mix[k]), [10, 20, 30])
    const go = (x: Realm): Realm => { for (let i = 0; i < 3 && !x.outcome; i++) x = advance(x, [...aiOrders(x), ...decide(x, x.player, 'planner')]).next; return x }
    const same = structuredClone(r); migrate(same)
    assert.equal(JSON.stringify(go(saved)), JSON.stringify(go(same)))
  })

  it('AI 는 여는 일터가 제 단으로 선 고을에서만 뽑는다 · 몫의 합은 1 그대로', () => {
    // 척후는 말을 타는 나라(부여)에서 — 기병 몫이 없는 나라는 척후도 안 뽑는다
    for (const k of units) {
      const r = k === 'scout' ? startRegion('daemusin', 1, regionNations('daemusin')[0]!) : byeonhanMini(11)
      const f = k === 'scout' ? 'buyeo' : Object.keys(r.factions).find((x) => x !== r.player && r.factions[x]!.mind !== 'player')!
      const cap = r.factions[f]!.capital
      r.nodes[cap]!.hh = 6000
      rich(r, f)
      addGood(r, f, 'horse', 1000)
      const got = (lv: number): number => {
        let x = structuredClone(r), n = 0
        if (lv > 0) put(x, cap, NEW[k][0], lv)
        // 한 달에 가장 모자란 병종부터 뽑으니 열여덟 달을 본다
        for (let i = 0; i < 18 && n === 0; i++) { const os = decide(x, f, 'planner'); for (const o of os) if (o.kind === 'draft' && o.unit === k) { assert.equal(unitLock(x, o.node, k), null); n += o.n } x = advance(x, os).next }
        return n
      }
      got(NEW[k][1] - 1) // 단이 모자란 채로 시작 — 스스로 올려 지은 뒤에만 뽑는다 (위 unitLock 확인)
      assert.ok(got(NEW[k][1]) > 0, `${k}: 열리면 뽑는다`)
    }
    const m = withScouts(withFirebows(withSlingers(mixOf('guya', () => false))))
    assert.ok(Math.abs(m.reduce((a, [, w]) => a + w, 0) - 1) < 1e-9)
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
      for (const o of orders) if (o.kind === 'draft' && (o.unit === 'pike' || o.unit === 'catapult' || o.unit === 'axe' || o.unit in NEW)) assert.equal(unitLock(r, o.node, o.unit), null, `${o.faction} ${o.node} ${o.unit}`)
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
      assert.equal(draftLimit(r, n.owner, n.id, 'axe'), 0)
      for (const k of ['slinger', 'scout', 'firebow'] as const) if (unitLock(r, n.id, k) !== null) assert.equal(draftLimit(r, n.owner, n.id, k), 0, k)
      assert.ok(Number.isFinite(draftLimit(r, n.owner, n.id, 'spear')))
    }
    assert.equal(catapultRoom(r, r.player), 0)
    for (let i = 0; i < 4 && !r.outcome; i++) r = JSON.parse(JSON.stringify(advance(r, [...aiOrders(r), ...decide(r, r.player, 'planner')]).next)) as Realm
  })
})

/**
 * 투석기 사람 수는 언제나 한 대 몫(catapultCrew)의 배수다 (결정론 검수 12-25).
 * 전에는 싸움 손실이 40 → 38 로 깎아 「0대(내림)인데 자리는 1대(올림)로 차서 새로 못 만드는」 투석기가 남았다.
 */
describe('투석기: 사람 수는 한 대 몫의 배수', () => {
  const crew = catapultCrew()
  const men = (a: Army): number => Object.values(a.mix).reduce((s, v) => s + (v ?? 0), 0)
  /** 우리 도읍 군대를 투석기 n 대 + 창병 spear 명으로 바꾼다 (대장간 한 단) */
  function withEngines(n: number, spear: number): { r: Realm; a: Army } {
    const r = start()
    put(r, CAP, 'smithy', Math.max(1, n))
    const a = Object.values(r.armies).find((x) => x.faction === r.player && x.march === null && x.at === CAP)!
    a.mix = { spear, catapult: crew * n }
    delete a.kit
    return { r, a }
  }
  /** 무장 불변식 — 병종마다 단계의 합 = mix */
  const kitOk = (a: Army): void => {
    for (const [k, t] of Object.entries(kitOf(a))) assert.equal(Object.values(t ?? {}).reduce((s, v) => s + (v ?? 0), 0), a.mix[k as keyof Army['mix']] ?? 0, k)
  }

  it('5% 를 잃어도 한 대 그대로 · 자리는 찬 채 · 총원은 원래 셈과 같다', () => {
    const { r, a } = withEngines(1, 200)
    assert.equal(catapultRoom(r, r.player), 0)
    const want = Math.round(200 * 0.95) + Math.round(crew * 0.95)
    scaleMen(a, 0.95)
    assert.equal(a.mix.catapult, crew)
    assert.equal(catapultsIn(a.mix), 1)
    assert.equal(enginesOf(a.mix), 1)
    assert.equal(men(a), want, '투석기가 안 잃은 몫만큼 창병이 더 잃는다')
    assert.equal(a.mix.spear, want - crew)
    assert.equal(catapultRoom(r, r.player), 0, '한 대가 그대로 자리를 쓴다')
    assert.equal(draftLimit(r, r.player, CAP, 'catapult'), 0)
    kitOk(a)
  })

  it('60% 를 잃으면 0대가 되고 대장간 고을에서 다시 만들 수 있다', () => {
    const { r, a } = withEngines(1, 200)
    const want = Math.round(200 * 0.4) + Math.round(crew * 0.4)
    scaleMen(a, 0.4)
    assert.equal(a.mix.catapult, 0)
    assert.equal(men(a), want, '부서진 투석기를 다루던 사람은 창병으로 남는다')
    assert.equal(catapultRoom(r, r.player), 1, '자리가 빈다')
    assert.equal(draftLimit(r, r.player, CAP, 'catapult'), crew)
    const next = advance(r, [draft(r, 'catapult', crew)]).next
    assert.equal(menOfKind(next, r.player, 'catapult'), crew)
    kitOk(a)
  })

  it('두 대에서 30% 를 잃으면 한 대 (가장 가까운 대 수) · 병종마다 달리 잃어도 같다', () => {
    const { r, a } = withEngines(2, 300)
    const want = Math.round(300 * 0.7) + Math.round(crew * 2 * 0.7)
    scaleMen(a, 0.7)
    assert.equal(a.mix.catapult, crew)
    assert.equal(men(a), want)
    assert.equal(catapultRoom(r, r.player), 1)
    // 병종마다 다른 몫 (싸움의 scaleByGroups) — 차이는 남은 사람이 가장 많은 병종에서, 같으면 정해진 차례(창 먼저)
    const b: Army = { id: 'b', faction: 'f', hero: null, mix: { bow: 100, spear: 100, catapult: crew }, equip: 'bronze', morale: 1, at: CAP, march: null }
    scaleKinds(b, (k) => (k === 'catapult' ? 0.9 : 0.5))
    assert.deepEqual(b.mix, { bow: 50, spear: 50 - (crew - Math.round(crew * 0.9)), catapult: crew })
    kitOk(b)
  })

  it('다른 병종이 없으면 총원을 맞춘 대 수로 둔다 (음수 없음)', () => {
    const lone: Army = { id: 'x', faction: 'f', hero: null, mix: { catapult: crew }, equip: 'bronze', morale: 1, at: CAP, march: null }
    scaleMen(lone, 0.95)
    assert.deepEqual(lone.mix, { catapult: crew })
    scaleMen(lone, 0.4)
    assert.deepEqual(lone.mix, { catapult: 0 })
    const thin: Army = { id: 'y', faction: 'f', hero: null, mix: { spear: 1, catapult: crew }, equip: 'bronze', morale: 1, at: CAP, march: null }
    scaleMen(thin, 0.9) // 창 1 · 투석기 36 → 40: 뺄 창병은 한 명뿐
    assert.deepEqual(thin.mix, { spear: 0, catapult: crew })
  })

  it('스무 명씩 나누자고 하면 투석기는 통째로 한쪽에 남는다', () => {
    const { r, a } = withEngines(1, 200)
    const half = crew / 2
    const split = (take: Army['mix']): Realm =>
      planned(r, [{ kind: 'split', army: a.id, id: 'a-new', take, hero: false }])
    const p = split({ spear: 100, catapult: half })
    assert.equal(p.armies['a-new']!.mix.spear, 100)
    assert.equal(p.armies['a-new']!.mix.catapult ?? 0, 0)
    assert.equal(p.armies[a.id]!.mix.catapult, crew)
    assert.equal(catapultsIn(p.armies[a.id]!.mix) + catapultsIn(p.armies['a-new']!.mix), 1)
    assert.equal(catapultRoom(p, r.player), 0)
    // 한 대 몫을 다 달라고 하면 통째로 간다
    const q = split({ spear: 100, catapult: crew })
    assert.equal(q.armies['a-new']!.mix.catapult, crew)
    assert.equal(q.armies[a.id]!.mix.catapult ?? 0, 0)
    // 투석기 반 대만 떼자는 나누기는 뗄 사람이 없어 아무 일도 없다
    assert.equal(split({ catapult: half }).armies['a-new'], undefined)
  })

  it('38명으로 깎인 옛 저장은 불러오면 0대 + 창병 38 이고 자리가 빈다', () => {
    const { r, a } = withEngines(1, 200)
    a.mix = { spear: 200, catapult: crew - 2 }
    a.kit = { spear: { bronze: 200 }, catapult: { iron: crew - 2 } }
    const saved = JSON.parse(JSON.stringify(r)) as Realm
    assert.equal(catapultRoom(saved, saved.player), 1, '정규화 앞에도 0대로 센다 (자리와 싸움이 같은 내림)')
    migrate(saved)
    const b = saved.armies[a.id]!
    assert.equal(b.mix.catapult ?? 0, 0)
    assert.equal(b.mix.spear, 200 + crew - 2)
    assert.equal(b.kit?.spear?.iron, crew - 2, '들던 무장은 그대로 들고 창병이 된다')
    kitOk(b)
    assert.equal(catapultRoom(saved, saved.player), 1)
    assert.equal(draftLimit(saved, saved.player, CAP, 'catapult'), crew)
    // 한 대 반(60명)은 한 대 + 창병 20 · 달을 넘겨도 같은 정규화를 지난다
    const r2 = withEngines(2, 200)
    r2.a.mix = { spear: 200, catapult: crew + crew / 2 }
    const next = advance(r2.r, []).next
    assert.equal(next.armies[r2.a.id]!.mix.catapult, crew)
    for (const x of Object.values(next.armies)) assert.equal((x.mix.catapult ?? 0) % crew, 0, x.id)
    // 멀쩡한 판은 건드리지 않는다
    const ok = withEngines(1, 200)
    const snap = JSON.stringify(ok.r.armies)
    migrate(ok.r)
    assert.equal(JSON.stringify(ok.r.armies), snap)
  })
})
