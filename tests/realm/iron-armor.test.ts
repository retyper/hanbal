// 철제 강화 (형 12-25 「병사들 철제강화 업그레이드 … 이게 업그레이드야?」) — 군대 전부를 한 번에 올리는 값과 결과 · 철갑 그림 고르기 · 전장 셈에 무장이 들어가는지
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAB_DEFAULT, labSetup } from '../../src/field/scenario.ts'
import { createField, stepField } from '../../src/field/sim.ts'
import { unitArtKey } from '../../src/field/viewArt.ts'
import type { LiveSide } from '../../src/field/types.ts'
import { ironClad, IRON_ART, plainKind, soldierArt } from '../../src/realm/data/iron-art.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { applyArm, armCost, raiseBest, raiseCost } from '../../src/realm/economy.ts'
import { gearMul } from '../../src/realm/battle.ts'
import { armsOf } from '../../src/realm/field-command.ts'
import type { Realm, ReportLine } from '../../src/realm/types.ts'
import { mapSquad } from '../../src/ui/realm/map-unit.ts'
import { P } from '../../src/tune/params.ts'

function scene(): { r: Realm; id: string } {
  const r = startRegion('byeonhan-mini', 5, 'us')
  const a = Object.values(r.armies).find((x) => x.faction === r.player)!
  a.mix = { spear: 60, bow: 40 }
  a.kit = { spear: { stone: 40, ironTip: 20 }, bow: { bronze: 40 } }
  Object.assign(r.stock[r.player]!, { iron: 500, grain: 5000 })
  return { r, id: a.id }
}

test('한 번에 올리는 철은 한 단계씩 올린 철의 합과 같다 (올림 차이만)', () => {
  const { r, id } = scene()
  const once = raiseCost(r, id, 'iron')!
  let sum = 0
  const lines: ReportLine[] = []
  for (let g = 0; g < 12; g++) { const c = armCost(r, id, 'spear') ?? armCost(r, id, 'bow'); if (c === null) break; sum += c.iron; applyArm(r, { kind: 'arm', army: id, unit: c.unit! }, lines) }
  assert.ok(Math.abs(once.iron - sum) <= 5, `${once.iron} ~ ${sum}`)
  assert.equal(raiseCost(r, id, 'iron'), null)
})

test('명령 하나로 군대 전부가 철갑을 입고, 보고에 장비 배수 앞뒤가 남는다', () => {
  const { r, id } = scene()
  const c = raiseCost(r, id, 'iron')!
  const lines: ReportLine[] = []
  applyArm(r, { kind: 'arm', army: id, to: 'iron' }, lines)
  const a = r.armies[id]!
  assert.deepEqual(a.kit, { spear: { iron: 60 }, bow: { iron: 40 } })
  assert.equal(r.stock[r.player]!.iron, 500 - c.iron)
  const l = lines[0]!
  assert.ok(l.kind === 'arm' && l.all !== undefined && l.all[0] < l.all[1] && l.all[1] === gearMul(a) && l.n === 100)
})

test('쇠가 모자라면 되는 가장 높은 단계를 고르고, 하나도 안 되면 없다 · 모자란 명령은 아무 일도 없다', () => {
  const { r, id } = scene()
  const tip = raiseCost(r, id, 'ironTip')!, iron = raiseCost(r, id, 'iron')!
  assert.equal(raiseBest(r, id, { iron: iron.iron, grain: 999 })?.to, 'iron')
  assert.equal(raiseBest(r, id, { iron: iron.iron - 1, grain: 999 })?.to, 'ironTip')
  assert.equal(raiseBest(r, id, { iron: 0, grain: 999 }), null)
  r.stock[r.player]!.iron = tip.iron - 1
  const lines: ReportLine[] = []
  applyArm(r, { kind: 'arm', army: id, to: 'ironTip' }, lines)
  assert.equal(lines.length, 0)
})

test('철갑 그림은 철갑을 입은 사람이 가장 많은 병종만, 그림이 있는 병종만', () => {
  const a = { mix: { spear: 100, bow: 100, pike: 50 }, equip: 'stone' as const, kit: { spear: { stone: 40, iron: 60 }, bow: { ironTip: 60, iron: 40 }, pike: { iron: 50 } } }
  assert.equal(ironClad(a, 'spear'), true)
  assert.equal(ironClad(a, 'bow'), false)
  assert.equal(soldierArt('spear', true), 'iron-spear')
  assert.equal(soldierArt('pike', true), 'iron-pike')
  assert.equal(soldierArt('catapult', true), 'catapult') // 투석기는 사람 그림이 아니다
  assert.equal(plainKind('iron-spear'), 'spear')
  for (const k of IRON_ART) assert.equal(plainKind(soldierArt(k, true)), k)
})

test('돌팔매병·척후·불화살병도 철갑 그림을 입는다 — 전장은 그림 표에 없으면 본 그림으로', () => {
  const art = { fieldUnits: { slinger: {}, scout: {}, firebow: {}, 'iron-spear': {} }, pieces: new Map() } as never
  for (const k of ['slinger', 'scout', 'firebow'] as const) {
    const a = { id: 'x', faction: 'f', hero: null, mix: { [k]: 50 }, kit: { [k]: { iron: 50 } }, equip: 'iron' as const, morale: 1, at: '', march: null }
    assert.equal(ironClad(a, k), true)
    assert.equal(unitArtKey(art, k, true), k)
    assert.ok(mapSquad([k], undefined, '/', true, a)[0]!.src.endsWith(`map-units/iron-${k}.png`))
  }
})

test('지도: 군대를 아는 때만 철갑 그림', () => {
  const { r, id } = scene()
  r.armies[id]!.kit = { spear: { iron: 60 }, bow: { iron: 40 } }
  assert.match(mapSquad(['spear'], undefined, '/', true, r.armies[id])[0]!.src, /map-units\/iron-spear\.png$/)
  assert.match(mapSquad(['spear'], undefined, '/', false, r.armies[id])[0]!.src, /map-units\/iron-spear-foe\.png$/)
  assert.match(mapSquad(['spear'], undefined, '/', true)[0]!.src, /map-units\/spear\.png$/)
})

test('전장: 철갑 그림이 없으면 본 그림으로 돌아간다', () => {
  const art = (keys: string[]): never => ({ fieldUnits: Object.fromEntries(keys.map((k) => [k, {}])), pieces: new Map() }) as never
  assert.equal(unitArtKey(art(['spear']), 'spear', true), 'spear')
  assert.equal(unitArtKey(art(['spear', 'iron-spear']), 'spear', true), 'iron-spear')
  assert.equal(unitArtKey(art(['spear', 'iron-spear']), 'spear', false), 'spear')
})

/** 같은 군대 둘을 AI 로 붙인다 */
function fight(mine: number, theirs: number, seed: number): { men: [number, number] } {
  const S = { front: { kind: 'spear', men: 600 }, bows: { kind: 'bow', men: 300 }, horse: 300, shield: 300 }
  const su = labSetup({ ...LAB_DEFAULT, map: 'meet', foe: 1000, spread: 0, sides: [S, S] } as never, seed)
  const all = (n: number): Record<string, number> => ({ spear: n, shield: n, bow: n, horse: n })
  const side = (s: LiveSide, n: number): LiveSide => ({ ...s, player: false, ...(n > 0 ? { arms: all(n) } : {}) }) as LiveSide
  const s = createField({ ...su, sides: [side(su.sides[0], mine), side(su.sides[1], theirs)] } as never)
  for (let t = 0; t < 20000 && s.end === null; t++) stepField(s)
  const men: [number, number] = [0, 0]
  for (const q of s.squads) men[q.side as 0 | 1] += q.men
  return { men }
}

test('전장: 좋은 무장이 정말 이긴다 · 두 편이 같으면 싸움이 그대로다', () => {
  const same = fight(0, 0, 11), eq = fight(1200, 1200, 11)
  assert.deepEqual(eq.men, same.men)
  for (const seed of [11, 12]) { const b = fight(1200, 800, seed); assert.ok(b.men[0] > b.men[1], `${b.men}`) }
})

test('전장에 넘기는 무장은 병종마다 천분율, 고을 백성 군사는 뺀다', () => {
  const side = { kit: { spear: { iron: 100, stone: 50 }, bow: { stone: 100 } }, mix: { spear: 150, bow: 100 }, equip: 'stone' }
  const x = armsOf(side as never, 50)
  assert.equal(x.arms?.spear, Math.round(P.realm.equipIron * 1000))
  assert.equal(x.arms?.bow, Math.round(P.realm.equipStone * 1000))
  assert.deepEqual(x.iron, ['spear'])
})
