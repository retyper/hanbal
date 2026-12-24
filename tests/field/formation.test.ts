/** 군대 편성 (시험판 · docs/realm/battle-study/62-army-formation.md) — 편성 셈(formation.ts)과 판(sim)에 걸리는 배수·시너지 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { LAB_DEFAULT, labSetup, mvpSetup, withFormation, type LabConfig } from '../../src/field/scenario.ts'
import { createField, formSlowed, members, stepField } from '../../src/field/sim.ts'
import { hashField } from '../../src/field/state.ts'
import { FORM_EMPTY, FORM_HEROES, FORM_KINDS, formNextFree, formPct, formSeat, formToggle, formationOf, type FormPick } from '../../src/field/formation.ts'
import { HIT_BLOCKED, HIT_GOOD, OP_ATTACK, OP_MOVE, STANCE_NONE, type FieldState, type SideFormation, type Squad } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'
import { ko } from '../../src/i18n/ko.ts'
import { en } from '../../src/i18n/en.ts'
import { keepOnly } from './kit.ts'

const EVEN: FormPick = ['gj-suro', 'jm-oi', 'jm-jumong', 'sabeol-1']
const OURS: LabConfig['sides'][0] = { front: { kind: 'spear', men: 600 }, bows: { kind: 'bow', men: 300 }, horse: 300, shield: 300 }
const cfg = (formation?: LabConfig['formation']): LabConfig => ({ ...LAB_DEFAULT, map: 'meet', foe: 1000, spread: 0, sides: [OURS, OURS], ...(formation ? { formation } : {}) })
const run = (c: LabConfig, ticks: number, seed = 9): string => { const s = createField(labSetup(c, seed)); for (let i = 0; i < ticks; i++) stepField(s); return hashField(s) }
const PLAIN: SideFormation = { shieldTaken: 1000, spearDeal: 1000, bowDeal: 1000, horseSpeed: 1000 }
/** 편성 값을 바로 실은 판 (셈을 거치지 않고 배수 하나씩 갈라 본다) */
function field(f0: SideFormation | null, f1: SideFormation | null, seed = 5): FieldState {
  const su = labSetup(cfg(), seed)
  return createField({ ...su, sides: [f0 ? { ...su.sides[0], formation: f0 } : su.sides[0], f1 ? { ...su.sides[1], formation: f1 } : su.sides[1]] })
}
const U = P.field.unit, sec = (n: number): number => n * P.field.hz

// ---- 편성 셈 ----
test('아무도 안 끼우면 편성이 없다 · 제 결 자리에 끼우면 세기 그대로 오른다', () => {
  const none = formationOf(FORM_EMPTY)
  assert.equal(none.formation, null); assert.deepEqual(none.pct, [0, 0, 0, 0]); assert.deepEqual(none.open, []); assert.deepEqual(none.links, [])
  const r = formationOf(EVEN)
  assert.deepEqual(r.pct, [12, 12, 12, 12])
  assert.deepEqual(r.formation, { shieldTaken: 880, spearDeal: 1120, bowDeal: 1120, horseSpeed: 1120 })
  assert.deepEqual(r.open, []); assert.deepEqual(r.links, [])
  assert.deepEqual(r.count, { shield: 1, spear: 1, bow: 1, horse: 1 })
  // 한 자리만: 나머지 배수는 그대로
  assert.deepEqual(formationOf([null, 'jm-oi', null, null]).formation, { shieldTaken: 1000, spearDeal: 1120, bowDeal: 1000, horseSpeed: 1000 })
})

test('제 결이 아닌 자리는 formOffKindPermille 몫만 · 한 자리는 formPctMax 를 넘지 않는다', () => {
  const horse = FORM_HEROES.find(h => h.id === 'sabeol-1')!
  const off = Math.trunc(horse.pow * P.field.formOffKindPermille / 1000)
  assert.equal(formPct(0, horse), off); assert.equal(formPct(3, horse), horse.pow)
  assert.ok(off < horse.pow)
  assert.equal(formationOf(['sabeol-1', null, null, null]).formation!.shieldTaken, 1000 - off * 10)
  assert.equal(formPct(3, { ...horse, pow: 999 }), P.field.formPctMax)
})

test('같은 결 둘이 이웃하면 그 결의 시너지가 열리고 이어진 쌍이 나온다 · 떨어져 앉으면 안 열린다', () => {
  const wall = formationOf(['gj-suro', 'mh-onjo', 'jm-jumong', 'sabeol-1'])
  assert.deepEqual(wall.open, ['shield']); assert.deepEqual(wall.links, [[0, 1]]); assert.equal(wall.formation!.wall, 1)
  assert.equal(wall.formation!.brace, undefined); assert.equal(wall.count.shield, 2)
  const apart = formationOf(['gj-suro', 'jm-oi', 'mh-onjo', 'sabeol-1'])
  assert.deepEqual(apart.open, []); assert.deepEqual(apart.links, []); assert.equal(apart.count.shield, 2); assert.equal(apart.formation!.wall, undefined)
  // 한 사람을 빼면 닫힌다
  assert.deepEqual(formationOf(formSeat(['gj-suro', 'mh-onjo', null, null], 1, null)).open, [])
  // 두 쌍 · 셋이 나란히
  const two = formationOf(['gj-suro', 'mh-onjo', 'dm-buyeo-1', 'sabeol-1'])
  assert.deepEqual(two.open, ['shield', 'horse']); assert.deepEqual(two.links, [[0, 1], [2, 3]]); assert.equal(two.formation!.wall, 1); assert.equal(two.formation!.again, 1)
  const three = formationOf(['jm-jumong', 'goguryeo-2', 'saro-2', 'sabeol-1'])
  assert.deepEqual(three.open, ['bow']); assert.deepEqual(three.links, [[0, 1], [1, 2]]); assert.equal(three.formation!.slow, 1)
  assert.equal(formationOf([null, 'us-ruler', 'jm-oi', null]).formation!.brace, 1)
})

test('모르는 장수 · 두 번 끼운 장수는 빈 자리로 센다', () => {
  const r = formationOf(['gj-suro', 'gj-suro', 'nobody', null])
  assert.deepEqual(r.seats.map(h => h?.id ?? null), ['gj-suro', null, null, null])
  assert.deepEqual(r.open, []); assert.equal(r.count.shield, 1)
})

test('누름: 끼우기 · 빼기 · 옮기기 · 다음 빈 자리', () => {
  let p: FormPick = FORM_EMPTY
  p = formToggle(p, 'jm-oi', 1); assert.deepEqual(p, [null, 'jm-oi', null, null])
  assert.equal(formNextFree(p, 2), 2); assert.equal(formNextFree(p, 1), 2); assert.equal(formNextFree(p), 0)
  p = formSeat(p, 3, 'jm-oi'); assert.deepEqual(p, [null, null, null, 'jm-oi'], '다른 자리에 끼우면 옮겨 간다')
  p = formToggle(p, 'jm-oi', 0); assert.deepEqual(p, FORM_EMPTY, '앉은 장수를 누르면 빠진다')
  assert.equal(formNextFree(EVEN), -1)
  assert.deepEqual(formSeat(EVEN, 0, 'mh-onjo'), ['mh-onjo', 'jm-oi', 'jm-jumong', 'sabeol-1'])
})

test('장수 표: 결마다 셋 · id 가 겹치지 않고 · 초상 파일과 이름 글(한글 · 영어)이 있다', () => {
  assert.equal(new Set(FORM_HEROES.map(h => h.id)).size, FORM_HEROES.length)
  for (const k of FORM_KINDS) assert.equal(FORM_HEROES.filter(h => h.kind === k).length, 3, k)
  for (const h of FORM_HEROES) {
    assert.ok(existsSync(new URL(`../../public/${h.bust}`, import.meta.url)), h.bust)
    const key = `fmn.hero.${h.id}`
    assert.ok((ko as Record<string, string>)[key], key); assert.ok((en as Record<string, string | undefined>)[key], key)
  }
  const ui = readFileSync(new URL('../../src/field/mainFormation.ts', import.meta.url), 'utf8')
  for (const f of ['frame-panel.png', 'bar.png', 'btn-gold.png', 'ring-portrait.png', 'unit-shield-wall.png', 'unit-spear.png', 'unit-archer.png', 'unit-buyeo-cavalry.png']) assert.ok(ui.includes(f), f)
})

// ---- 판 ----
test('편성이 없으면 옛 판과 같다 (칸 자체가 없고 해시가 같다) · 있으면 같은 씨앗이 같은 판을 낸다', () => {
  assert.equal(run(cfg(), 600), run(cfg([null, null]), 600))
  assert.equal(run(cfg(), 600), run(cfg([FORM_EMPTY, FORM_EMPTY]), 600))
  assert.equal(createField(labSetup(cfg(), 9)).formation, undefined)
  assert.equal(createField(mvpSetup(3, 1200)).formation, undefined)
  // 방패를 안 섞은 옛 짜임도 그대로 (shield 칸이 없으면 kinds 가 옛 꼴)
  const old: LabConfig = { ...LAB_DEFAULT, map: 'meet', foe: 1000, spread: 0 }
  assert.equal(run(old, 300), run({ ...old, formation: [FORM_EMPTY, null] }, 300))
  const on = cfg([EVEN, null])
  assert.equal(run(on, 600), run(on, 600))
  assert.notEqual(run(on, 600), run(cfg(), 600))
  assert.notEqual(run(on, 600, 9), run(on, 600, 10), '씨앗이 다르면 다른 판')
  const s = createField(labSetup(on, 9))
  assert.deepEqual(s.formation, [{ shieldTaken: 880, spearDeal: 1120, bowDeal: 1120, horseSpeed: 1120 }, null])
})

test('배수가 모두 1000 이고 시너지가 없으면 대의 자리와 사람 수가 편성 없는 판과 같다', () => {
  const a = field(null, null), b = field(PLAIN, PLAIN)
  for (let i = 0; i < sec(60); i++) { stepField(a); stepField(b) }
  assert.deepEqual(b.squads.map(q => [q.u, q.v, q.men, q.morale]), a.squads.map(q => [q.u, q.v, q.men, q.morale]))
})

test('틀린 편성 값(0 · 소수 · 너무 큰 배수)은 판을 세우지 않는다', () => {
  for (const bad of [{ ...PLAIN, spearDeal: 0 }, { ...PLAIN, bowDeal: 1100.5 }, { ...PLAIN, horseSpeed: 9000 }]) assert.equal(field(bad, null).end, 'invalid')
  assert.equal(field(PLAIN, null).end, null)
})

test('withFormation: 편성을 싣고 · 장수 짝은 빼고 · 창 앞줄의 반을 방패병으로', () => {
  const c = withFormation({ ...LAB_DEFAULT, duo: ['anvil', null] }, EVEN)
  assert.equal(c.duo, undefined); assert.deepEqual(c.formation, [EVEN, null])
  assert.equal(c.sides[0].shield, Math.trunc(LAB_DEFAULT.sides[0].front.men / 2))
  const s = createField(labSetup({ ...c, map: 'meet' }, 9))
  for (const side of [0, 1] as const) assert.deepEqual([...new Set(s.squads.filter(q => q.side === side && q.grp === 'front').map(q => q.kind))].sort(), ['shield', 'spear'])
})

/** 우리 대 a 와 적 대 e 만 남겨 맞붙이고 n 초 뒤 잃은 사람 수 [우리, 적] */
function clash(f0: SideFormation | null, f1: SideFormation | null, ours: Squad['kind'], foe: Squad['kind'], gapCells: number, n = 8): [number, number] {
  const s = field(f0, f1)
  const a = s.squads.find(q => q.side === 0 && q.kind === ours)!, e = s.squads.find(q => q.side === 1 && q.kind === foe)!
  keepOnly(s, [a, e])
  Object.assign(e, { u: 80 * U, v: 30 * U, manual: 1, goal: null })
  Object.assign(a, { u: (80 - gapCells) * U, v: 30 * U, manual: 1, goal: null })
  const a0 = a.men, e0 = e.men
  for (let i = 0; i < sec(n); i++) stepField(s)
  return [a0 - a.men, e0 - e.men]
}

test('방패 자리: 방패병이 덜 쓰러진다 · 창 자리: 창병이 더 쓰러뜨린다 · 활 자리: 화살이 더 쓰러뜨린다', () => {
  const [shield0] = clash(null, null, 'shield', 'spear', 1), [shield1] = clash({ ...PLAIN, shieldTaken: 700 }, null, 'shield', 'spear', 1)
  assert.ok(shield0 > 0 && shield1 < shield0, `방패 ${shield0} → ${shield1}`)
  const [, spear0] = clash(null, null, 'spear', 'shield', 1), [, spear1] = clash({ ...PLAIN, spearDeal: 1300 }, null, 'spear', 'shield', 1)
  assert.ok(spear0 > 0 && spear1 > spear0, `창 ${spear0} → ${spear1}`)
  const [, bow0] = clash(null, null, 'bow', 'spear', 8), [, bow1] = clash({ ...PLAIN, bowDeal: 1300 }, null, 'bow', 'spear', 8)
  assert.ok(bow0 > 0 && bow1 > bow0, `활 ${bow0} → ${bow1}`)
  // 남의 편 배수는 우리 대에 안 걸린다
  assert.deepEqual(clash(null, { ...PLAIN, bowDeal: 1300, horseSpeed: 1300 }, 'shield', 'spear', 1), clash(null, PLAIN, 'shield', 'spear', 1))
})

test('방패 둘(wall): 방패병이 화살을 덜 맞는다 · 다른 병종은 그대로', () => {
  const [, plain] = clash(PLAIN, PLAIN, 'bow', 'shield', 8), [, wall] = clash(PLAIN, { ...PLAIN, wall: 1 }, 'bow', 'shield', 8)
  assert.ok(plain > 0 && wall < plain, `방패가 맞은 화살 ${plain} → ${wall}`)
  assert.deepEqual(clash(PLAIN, { ...PLAIN, wall: 1 }, 'bow', 'spear', 8), clash(PLAIN, PLAIN, 'bow', 'spear', 8))
})

test('활 둘(slow): 우리 화살에 맞은 적만 formSlowSec 동안 느려진다', () => {
  const slow = (f0: SideFormation | null): { marked: boolean; own: boolean; walked: number } => {
    const s = field(f0, f0 ? PLAIN : null)
    const a = s.squads.find(q => q.side === 0 && q.kind === 'bow')!, e = s.squads.find(q => q.side === 1 && q.kind === 'spear')!
    keepOnly(s, [a, e])
    Object.assign(e, { u: 80 * U, v: 30 * U, manual: 1, goal: null })
    Object.assign(a, { u: 72 * U, v: 30 * U, manual: 1, goal: null })
    for (let i = 0; i < sec(3); i++) stepField(s)
    const marked = formSlowed(s, e), from = e.u
    // 맞은 적이 뒤로 걷는다 — 느려진 동안 덜 간다
    Object.assign(e, { goal: { u: 100 * U, v: 30 * U } })
    for (let i = 0; i < sec(1); i++) stepField(s)
    return { marked, own: a.slowAt !== undefined, walked: e.u - from }
  }
  const off = slow(PLAIN), on = slow({ ...PLAIN, slow: 1 })
  assert.equal(off.marked, false); assert.equal(on.marked, true); assert.equal(on.own, false)
  assert.ok(off.walked > 0 && on.walked < off.walked, `걸은 거리 ${off.walked} → ${on.walked}`)
  // 때가 지나면 풀린다
  const s = field({ ...PLAIN, slow: 1 }, null), q = s.squads.find(x => x.side === 1)!
  q.slowAt = 0; s.tick = sec(P.field.formSlowSec) + 1
  assert.equal(formSlowed(s, q), false)
})

test('기병 자리: 기병이 더 빨리 간다 · 다른 병종은 그대로', () => {
  const walked = (f0: SideFormation | null, grp: 'horse' | 'front'): number => {
    const s = field(f0, null)
    const h = s.squads.find(q => q.side === 0 && q.grp === grp)!
    keepOnly(s, [h, s.squads.find(q => q.side === 1 && q.grp === 'bows')!])
    Object.assign(s.squads[1]!, { u: 150 * U, v: 55 * U, manual: 1, goal: null })
    Object.assign(h, { u: 20 * U, v: 20 * U })
    const g = grp === 'front' ? 0 : members(s, 0, 2).includes(h) ? 2 : 4
    stepField(s, [{ tick: 0, g, op: OP_MOVE, u: 90 * U, v: 20 * U }])
    for (let i = 0; i < sec(4); i++) stepField(s)
    return h.u - 20 * U
  }
  const slow = walked(PLAIN, 'horse'), fast = walked({ ...PLAIN, horseSpeed: 1300 }, 'horse')
  assert.ok(slow > 0 && fast > slow, `기병 ${slow} → ${fast}`)
  assert.equal(walked({ ...PLAIN, horseSpeed: 1300 }, 'front'), walked(PLAIN, 'front'))
})

/** 우리 기병 한 대가 적 창병(방진 아님)의 앞 · 옆 · 등으로 달려든다 — 들이받은 사건의 [틱, 막힘/뚫림] 줄 */
function charge(f0: SideFormation | null, f1: SideFormation | null, from: 'front' | 'side' | 'rear'): Array<[number, number]> {
  const s = field(f0, f1)
  const h = s.squads.find(q => q.side === 0 && q.grp === 'horse')!, e = s.squads.find(q => q.side === 1 && q.kind === 'spear')!
  keepOnly(s, [h, e])
  Object.assign(e, { u: 80 * U, v: 30 * U, stance: STANCE_NONE, manual: 1, goal: null })
  Object.assign(h, from === 'side' ? { u: 80 * U, v: 8 * U } : { u: (from === 'front' ? 58 : 102) * U, v: 30 * U })
  const face = e.face, out: Array<[number, number]> = []
  for (let i = 0; i < sec(12); i++) {
    e.face = face; e.stance = STANCE_NONE // 앞만 본 채 선다
    stepField(s, i === 0 ? [{ tick: 0, g: members(s, 0, 2).includes(h) ? 2 : 4, op: OP_ATTACK, u: e.id, v: 0 }] : [])
    for (const x of s.log.events) if (x.tick === s.tick - 1 && x.kind === 'impact' && x.id === h.id && x.to === e.id) out.push([x.tick, x.how ?? 0])
  }
  assert.ok(out.length > 0, `기병이 닿지 않았다 (${from})`)
  return out
}

test('창 둘(brace): 창병이 옆에서 오는 기병 돌격도 막는다 · 등은 못 막는다', () => {
  assert.equal(charge(null, null, 'front')[0]![1], HIT_BLOCKED, '정면은 본디 막힌다')
  assert.equal(charge(PLAIN, PLAIN, 'side')[0]![1], HIT_GOOD, '시너지가 없으면 옆은 뚫린다')
  assert.equal(charge(PLAIN, { ...PLAIN, brace: 1 }, 'side')[0]![1], HIT_BLOCKED)
  assert.equal(charge(PLAIN, { ...PLAIN, brace: 1 }, 'rear')[0]![1], HIT_GOOD)
  // 우리 편의 brace 는 우리 기병을 막지 않는다
  assert.equal(charge({ ...PLAIN, brace: 1 }, PLAIN, 'side')[0]![1], HIT_GOOD)
})

test('기병 둘(again): 뚫은 뒤 formAgainSec 에 한 번 더 들이받는다 · 한 번뿐 · 막힌 돌격에는 없다', () => {
  const win = sec(P.field.formAgainSec) + sec(1)
  const within = (hits: Array<[number, number]>): Array<[number, number]> => hits.filter(x => x[0] <= hits[0]![0] + win)
  const plain = within(charge(PLAIN, PLAIN, 'rear')), again = within(charge({ ...PLAIN, again: 1 }, PLAIN, 'rear'))
  assert.equal(plain.length, 1, JSON.stringify(plain))
  assert.equal(again.length, 2, JSON.stringify(again))
  assert.equal(again[1]![0] - again[0]![0], sec(P.field.formAgainSec))
  assert.equal(within(charge({ ...PLAIN, again: 1 }, PLAIN, 'front')).length, 1)
})

test('편성이 있는 판도 끝까지 정수로 돌고 끝난다', () => {
  const s = createField(labSetup(cfg([['gj-suro', 'mh-onjo', 'dm-buyeo-1', 'sabeol-1'], ['jm-jumong', 'goguryeo-2', 'us-ruler', 'jm-oi']]), 11))
  let guard = 0
  while (s.end === null && guard++ < sec(600)) stepField(s)
  assert.notEqual(s.end, null); assert.notEqual(s.end, 'invalid')
  for (const q of s.squads) for (const n of [q.u, q.v, q.men, q.hp, q.morale, q.slowAt ?? 0, q.again ?? 0]) assert.ok(Number.isSafeInteger(n), `대 ${q.id}: ${n}`)
})
