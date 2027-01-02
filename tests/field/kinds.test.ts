import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createField, groupKinds, stepField } from '../../src/field/sim.ts'
import { LAB_DEFAULT, labSetup, plainSetup } from '../../src/field/scenario.ts'
import { KIND_BEATS, KIND_GRP, OP_BREACH, UNIT_KINDS, type FieldState, type LiveSetup, type Squad, type UnitKind } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'
import { kindReach } from '../../src/field/bowRange.ts'
import { hashField } from '../../src/field/state.ts'
import { fortMap } from '../../src/field/map.ts'
import { U, keepOnly } from './kit.ts'

test('병종 상성 표는 본편 battle.ts 의 BEATS 와 같다 (배·투석기 빼고)', () => {
  const src = fs.readFileSync(path.resolve(import.meta.dirname, '../../src/realm/battle.ts'), 'utf8')
  const block = /const BEATS[^{]*\{([\s\S]*?)\n\}/.exec(src)![1]!
  const real: Record<string, string[]> = {}
  for (const m of block.matchAll(/^\s*(\w+): \[([^\]]*)\]/gm)) real[m[1]!] = [...m[2]!.matchAll(/'(\w+)'/g)].map(x => x[1]!)
  // 장정(militia)은 실험실의 병종이라 본편 표에 없다 — 상성 없음 (아무도 이기지 않고 아무에게도 지지 않는다)
  // 투석기(catapult)는 전장에서 부대가 아니라 장치다 (engines.ts) — 기병이 덮치는 것은 engineStrike 가 센다
  for (const k of UNIT_KINDS) if (k !== 'militia') assert.deepEqual([...KIND_BEATS[k]], real[k]!.filter(x => x !== 'boat' && x !== 'catapult'), k)
  assert.deepEqual([...KIND_BEATS.militia], [])
  for (const k of UNIT_KINDS) assert.ok(!KIND_BEATS[k].includes('militia'), k)
})

test('무리를 병종으로 가른다 — 기본(앞줄 방패·창 반반 · 활 4분의 3 활) · 줄 자리(방패 가운데 · 창 옆 · 긴 창 끝) · 사람 수가 맞는다', () => {
  const s = createField(plainSetup(1, 1200))
  const front = s.squads.filter(q => q.side === 0 && q.grp === 'front')
  assert.deepEqual(front.map(q => q.kind), ['spear', 'shield', 'shield', 'spear'])
  assert.deepEqual(s.squads.filter(q => q.side === 0 && q.grp === 'bows').map(q => q.kind).sort(), ['bow', 'bow', 'bow', 'crossbow'])
  for (const q of s.squads) assert.equal(KIND_GRP[q.kind as UnitKind], q.grp)
  const side = { ...plainSetup(1, 1200).sides[0], men: { front: 800, bows: 200, horse: 200 }, kinds: { shield: 400, spear: 200, pike: 200, bow: 200, horse: 200 } }
  const parts = groupKinds(side, 'front', 4)
  assert.deepEqual(parts.map(p => p.kind), ['spear', 'shield', 'shield', 'pike'])
  assert.equal(parts.reduce((a, p) => a + p.men, 0), 800)
  // 8분의 1 이하 병종은 가장 큰 병종에 붙는다
  const tiny = groupKinds({ ...side, kinds: { shield: 750, pike: 50, bow: 200, horse: 200 } }, 'front', 4)
  assert.deepEqual(tiny.map(p => p.kind), ['shield', 'shield', 'shield', 'shield'])
  assert.equal(tiny.reduce((a, p) => a + p.men, 0), 800)
})

test('방패는 화살을 덜 맞는다 (활 → 창보다 counterDown/counterUp 몫) · 같은 상성이 칼날에도', () => {
  const loss = (kind: UnitKind): number => {
    const base = plainSetup(1, 1200)
    const setup: LiveSetup = { ...base, sides: [{ ...base.sides[0], kinds: { shield: 300, bow: 300, horse: 300 } }, { ...base.sides[1], men: { front: 600, bows: 300, horse: 300 }, kinds: { [kind]: 600, bow: 300, horse: 300 } }] }
    const s = createField(setup)
    const bow = s.squads.find(q => q.side === 0 && q.grp === 'bows')!, t = s.squads.find(q => q.side === 1 && q.kind === kind)!
    s.squads = [bow, t]; s.squads.forEach((q, i) => { q.id = i; q.lock = -1; q.target = -1 }); s.heroes = []
    Object.assign(bow, { u: U(50), v: U(20), manual: 1, goal: null })
    Object.assign(t, { u: U(60), v: U(20), manual: 1, goal: null, stance: 2 })
    const hp0 = t.hp
    for (let i = 0; i < 100 && s.end === null; i++) stepField(s)
    return hp0 - t.hp
  }
  const sh = loss('shield'), sp = loss('spear')
  assert.ok(sh > 0 && sh * 10 <= sp * 7, `방패 ${sh} · 창 ${sp}`)
})

test('도끼병은 앞줄에 선다 · 방패 곁, 긴 창 안쪽', () => {
  const base = plainSetup(1, 1200).sides[0]
  const parts = groupKinds({ ...base, men: { front: 800, bows: 200, horse: 200 }, kinds: { shield: 200, spear: 200, axe: 200, pike: 200, bow: 200, horse: 200 } }, 'front', 4)
  assert.equal(parts.reduce((a, p) => a + p.men, 0), 800)
  assert.deepEqual(parts.map(p => p.kind).sort(), ['axe', 'pike', 'shield', 'spear'])
  assert.ok(['axe', 'spear', 'shield'].includes(parts[1]!.kind) && ['axe', 'spear', 'shield'].includes(parts[2]!.kind))
})

/** 두 대만 두 칸 떨어져 마주 선 판 */
function duel(mine: UnitKind, foe: UnitKind, stance = 2, foeStance = 2): FieldState {
  const base = plainSetup(1, 1200)
  const kinds = (k: UnitKind) => ({ spear: 0, bow: KIND_GRP[k] === 'bows' ? 0 : 300, horse: KIND_GRP[k] === 'horse' ? 0 : 300, [k]: KIND_GRP[k] === 'front' ? 600 : 300 })
  const men = { front: 600, bows: 300, horse: 300 }
  const side = (i: 0 | 1, k: UnitKind) => ({ ...base.sides[i], men, kinds: KIND_GRP[k] === 'front' ? kinds(k) : { ...kinds(k), spear: 600 } })
  const s = createField({ ...base, sides: [side(0, mine), side(1, foe)] })
  const a = s.squads.find(q => q.side === 0 && q.kind === mine)!, b = s.squads.find(q => q.side === 1 && q.kind === foe)!
  s.squads = [a, b]; s.squads.forEach((q, i) => { q.id = i; q.lock = -1; q.target = -1 }); s.heroes = []
  Object.assign(a, { u: U(50), v: U(20), manual: 1, goal: null, stance, men: 150, menMax: 150, hp: 150000 })
  Object.assign(b, { u: U(52), v: U(20), manual: 1, goal: null, stance: foeStance, men: 150, menMax: 150, hp: 150000 })
  return s
}
/** 그 판에서 치는 대가 sec 초 동안 깎은 체력 */
function duelLoss(mine: UnitKind, foe: UnitKind, stance = 2, foeStance = 2, sec = 8): { dealt: number; taken: number } {
  const s = duel(mine, foe, stance, foeStance), [a, b] = s.squads as [Squad, Squad]
  for (let i = 0; i < sec * P.field.hz && s.end === null; i++) stepField(s)
  return { dealt: 150000 - b.hp, taken: 150000 - a.hp }
}

test('도끼병은 방패병을 창병보다 세게 치고, 기병에는 창병보다 크게 진다', () => {
  const axe = duelLoss('axe', 'shield'), spear = duelLoss('spear', 'shield')
  assert.ok(axe.dealt > spear.dealt * 1.15, `도끼 ${axe.dealt} · 창 ${spear.dealt}`)
  const axeH = duelLoss('axe', 'horse'), spearH = duelLoss('spear', 'horse')
  assert.ok(axeH.taken > spearH.taken * 1.3, `기병에게 잃음: 도끼 ${axeH.taken} · 창 ${spearH.taken}`)
  assert.ok(axeH.dealt < spearH.dealt, `기병을 침: 도끼 ${axeH.dealt} · 창 ${spearH.dealt}`)
  // 방진을 서도 자루가 짧아 기병을 못 받아 낸다
  const axeHold = duelLoss('axe', 'horse', 1), spearHold = duelLoss('spear', 'horse', 1)
  assert.ok(axeHold.taken > spearHold.taken * 1.5, `방진: 도끼 ${axeHold.taken} · 창 ${spearHold.taken}`)
})

test('정문은 일반 근접 피해를 줄이고 도끼병은 그 저항을 건너뛴다', () => {
  const cut = (kind: UnitKind): number => {
    const s = createField({ ...plainSetup(5, 1200, false, fortMap(1, true, true)), mvp: true })
    const gate = s.map.pieces.find(p => p.kind === 'gate')!
    const q = s.squads.find(q => q.side === 0 && q.grp === 'front')!, e = s.squads.find(q => q.side === 1)!
    keepOnly(s, [q, e])
    q.kind = kind
    Object.assign(e, { manual: 1, goal: null, u: U(150), v: U(55) })
    Object.assign(q, { u: U(gate.u0 - 1), v: U(gate.v0 + 2) })
    gate.hp = gate.maxHp = 1_000_000
    stepField(s, [{ tick: s.tick, g: 0, op: OP_BREACH, u: gate.id, v: 0 }])
    for (let i = 0; i < 60; i++) stepField(s)
    return 1_000_000 - gate.hp
  }
  const axe = cut('axe'), spear = cut('spear')
  assert.ok(spear > 0, '창병도 깎는다')
  const ratio = P.field.axePiecePermille / P.field.fortGateMeleePermille
  assert.ok(Math.abs(axe / spear / ratio - 1) < .1, `도끼 ${axe} · 창 ${spear}`)
})

test('장창병은 기병을 창병보다 세게 치고, 다른 상대는 창병보다 약하게 친다 (본편과 같은 값)', () => {
  const horse = duelLoss('pike', 'horse'), spearH = duelLoss('spear', 'horse')
  assert.ok(horse.dealt > spearH.dealt * 1.3, `기병을 침: 장창 ${horse.dealt} · 창 ${spearH.dealt}`)
  for (const k of ['shield', 'spear', 'axe'] as const) {
    const pike = duelLoss('pike', k), spear = duelLoss('spear', k)
    assert.ok(pike.dealt < spear.dealt * 0.97, `${k}: 장창 ${pike.dealt} · 창 ${spear.dealt}`)
  }
})

test('돌팔매병은 활보다 가까이서만 닿고, 방패병에게 활보다 크게 약하다 (12-25)', () => {
  assert.equal(kindReach('slinger', 1000), P.field.slingerReachPermille)
  assert.equal(kindReach('bow', 1000), 1000)
  assert.equal(kindReach('firebow', 1000), 1000)
  /** 거리 cells 칸 밖의 상대에게 4초 동안 준 피해 */
  const shot = (mine: UnitKind, foe: UnitKind, cells: number): number => {
    const s = duel(mine, foe)
    Object.assign(s.squads[1]!, { u: U(50 + cells) })
    for (let i = 0; i < 4 * P.field.hz && s.end === null; i++) stepField(s)
    return 150000 - s.squads[1]!.hp
  }
  const far = Math.trunc(P.field.bowRangeCells * P.field.slingerReachPermille / 1000) + 2
  assert.ok(shot('bow', 'spear', far) > 0, '활은 닿는다')
  assert.equal(shot('slinger', 'spear', far), 0, '돌은 안 닿는다')
  const near = far - 5
  assert.ok(shot('slinger', 'spear', near) > 0)
  assert.ok(shot('slinger', 'shield', near) / shot('slinger', 'spear', near) < shot('bow', 'shield', near) / shot('bow', 'spear', near))
})

test('척후는 기병보다 빠르고, 붙으면 기병보다 약하다', () => {
  const run = (kind: UnitKind): number => {
    const s = duel(kind, 'bow')
    Object.assign(s.squads[1]!, { u: U(95) })
    const q = s.squads[0]!
    Object.assign(q, { goal: { u: U(80), v: U(20) }, foe: -1 })
    for (let i = 0; i < 2 * P.field.hz; i++) stepField(s)
    return q.u - U(50)
  }
  const scout = run('scout'), horse = run('horse')
  assert.ok(horse > 0)
  assert.ok(Math.abs(scout / horse - P.field.scoutSpeedPermille / 1000) < .15, `척후 ${scout} · 기병 ${horse}`)
  assert.ok(duelLoss('scout', 'axe').dealt < duelLoss('horse', 'axe').dealt)
  assert.ok(duelLoss('scout', 'horse').taken > duelLoss('scout', 'horse').dealt)
})

test('불화살병은 멀리서 문과 목책을 태우고 투석기 사람을 쓰러뜨린다 · 활은 못 한다', () => {
  const cut = (kind: UnitKind): number => {
    const s = createField({ ...plainSetup(5, 1200, false, fortMap(1, true, true)), mvp: true })
    const gate = s.map.pieces.find(p => p.kind === 'gate')!
    const q = s.squads.find(q => q.side === 0 && q.grp === 'bows')!, e = s.squads.find(q => q.side === 1)!
    keepOnly(s, [q, e])
    q.kind = kind
    Object.assign(e, { manual: 1, goal: null, u: U(150), v: U(55) })
    Object.assign(q, { manual: 1, goal: null, u: U(gate.u0 - 8), v: U(gate.v0 + 2) })
    const hp = s.map.pieces.reduce((n, p) => n + p.hp, 0)
    for (let i = 0; i < 60; i++) stepField(s)
    return hp - s.map.pieces.reduce((n, p) => n + p.hp, 0)
  }
  assert.equal(cut('bow'), 0)
  assert.ok(cut('firebow') > 0)
  const crew = (kind: UnitKind, cells = 8): number => {
    const s = createField(labSetup({ ...LAB_DEFAULT, map: 'stake', foe: 1000, spread: 0, engines: [1, 0] }, 5))
    const q = s.squads.find(q => q.side === 1 && q.grp === 'bows')!, a = s.squads.find(q => q.side === 0)!, e = s.engines![0]!
    keepOnly(s, [a, q])
    q.kind = kind
    Object.assign(a, { manual: 1, goal: null, u: U(3), v: U(3) })
    Object.assign(q, { manual: 1, goal: null, u: e.u + U(cells), v: e.v })
    const c0 = e.crew
    for (let i = 0; i < 6 * P.field.hz && s.end === null && e.crew > 0; i++) stepField(s)
    return c0 - e.crew
  }
  assert.equal(crew('bow'), 0)
  assert.ok(crew('firebow') > 0)
  // 투석기는 활 사거리 밖에 서도 불화살은 닿는다
  assert.ok(crew('firebow', P.field.bowRangeCells + 6) > 0)
})

test('새 병종 셋이 섞인 판도 같은 시드면 끝까지 같다 (A1)', () => {
  const run = (): string => {
    const base = plainSetup(9, 1200)
    const kinds = { spear: 300, shield: 300, slinger: 150, firebow: 150, scout: 300 }, men = { front: 600, bows: 300, horse: 300 }
    const s = createField({ ...base, sides: [{ ...base.sides[0], men, kinds }, { ...base.sides[1], men, kinds }] })
    for (const k of ['slinger', 'firebow', 'scout']) assert.ok(s.squads.some(q => q.kind === k), k)
    while (s.end === null) stepField(s)
    for (const q of s.squads) assert.ok(Number.isInteger(q.hp) && Number.isInteger(q.u) && Number.isInteger(q.v))
    return `${s.tick}:${s.winner}:${hashField(s)}`
  }
  assert.equal(run(), run())
})
