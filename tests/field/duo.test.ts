/** 장수 짝 (실험실만 · docs/realm/battle-study/61-hero-duo.md) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { LAB_DEFAULT, labSetup, mvpSetup, type LabConfig } from '../../src/field/scenario.ts'
import { createField, members, stepField } from '../../src/field/sim.ts'
import { hashField } from '../../src/field/state.ts'
import { readField } from '../../src/field/viewRead.ts'
import { DUOS, DUO_HEROES, OP_ATTACK, STANCE_HOLD, type DuoId } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'
import { keepOnly } from './kit.ts'

const cfg = (duo?: LabConfig['duo']): LabConfig => ({ ...LAB_DEFAULT, map: 'meet', foe: 1000, spread: 0, ...(duo ? { duo } : {}) })
const run = (c: LabConfig, ticks: number): string => { const s = createField(labSetup(c, 9)); for (let i = 0; i < ticks; i++) stepField(s); return hashField(s) }

test('짝이 없으면 옛 판과 같고 · 짝이 있으면 같은 씨앗이 같은 판을 낸다', () => {
  assert.equal(run(cfg(), 600), run(cfg([null, null]), 600))
  assert.equal(createField(mvpSetup(3, 1200)).duo, undefined)
  for (const d of DUOS) { assert.equal(run(cfg([d, null]), 600), run(cfg([d, null]), 600)); assert.notEqual(DUO_HEROES[d][0], DUO_HEROES[d][1]) }
})

/** 우리 기병 한 대가 창 방진의 정면(front) 또는 등(rear)으로 달려든다 */
function charge(duo: DuoId | null, prep: 'arrow' | 'held' | 'old' | 'none', from: 'front' | 'rear'): { lost: number; own: number; duo: number; mark: boolean } {
  const s = createField(labSetup(cfg([duo, null]), 5)), U = P.field.unit
  const h = s.squads.find(q => q.side === 0 && q.grp === 'horse')!, e = s.squads.find(q => q.side === 1 && q.grp === 'front')!, f = s.squads.find(q => q.side === 0 && q.grp === 'front')!
  keepOnly(s, [h, e, f])
  Object.assign(e, { u: 80 * U, v: 30 * U, stance: STANCE_HOLD, manual: 1, goal: null })
  Object.assign(h, { u: (from === 'front' ? 60 : 100) * U, v: 30 * U })
  Object.assign(f, prep === 'held' ? { u: 79 * U, v: 30 * U, manual: 1, goal: null } : { u: 5 * U, v: 55 * U, manual: 1, goal: null })
  const h0 = h.men, face = e.face; let n = 0, mark = false
  for (let i = 0; i < 12 * P.field.hz; i++) {
    if (prep === 'arrow') e.arrowAt = s.tick
    if (prep === 'old') e.arrowAt = s.tick - P.field.duoMarkSec * P.field.hz - 5
    e.face = face // 앞의 창과 맞붙은 채 뒤를 못 본다
    const e1 = e.men, h1 = h.men
    stepField(s, i === 0 ? [{ tick: 0, g: members(s, 0, 2).includes(h) ? 2 : 4, op: OP_ATTACK, u: e.id, v: 0 }] : [])
    mark ||= readField(s).squads[e.id]!.duo === 1
    n += s.log.events.filter(x => x.tick === s.tick - 1 && x.kind === 'duo').length
    if (s.log.events.some(x => x.tick === s.tick - 1 && x.kind === 'impact' && x.id === h.id && x.to === e.id)) return { lost: e1 - e.men, own: h1 - h.men, duo: n, mark }
  }
  assert.fail(`기병이 닿지 않았다 (${h0})`)
}
test('활+기병: 막 화살 맞은 창 방진은 정면에서도 뚫린다 · 때가 지났거나 짝이 없으면 막힌다', () => {
  const plain = charge(null, 'arrow', 'front'), on = charge('arrowHorse', 'arrow', 'front'), late = charge('arrowHorse', 'old', 'front')
  assert.ok(plain.own > plain.lost, '짝이 없으면 들이받은 기병이 더 쓰러진다')
  assert.ok(on.lost > plain.lost * 2 && on.duo === 1 && on.mark, JSON.stringify({ plain, on }))
  assert.equal(late.duo, 0); assert.equal(plain.mark, false)
})
test('창+기병: 앞줄이 붙든 적의 등을 칠 때만 더 크게 쓰러진다', () => {
  const plain = charge(null, 'held', 'rear'), on = charge('anvil', 'held', 'rear'), alone = charge('anvil', 'none', 'rear')
  assert.ok(on.lost > plain.lost && on.duo === 1, JSON.stringify({ plain, on, alone }))
  assert.equal(alone.duo, 0)
})
test('창+활: 앞줄이 붙든 적에게 화살이 걸린다', () => {
  const s = createField(labSetup(cfg(['pinned', null]), 9)); let n = 0
  for (let i = 0; i < 60 * P.field.hz && s.end === null; i++) { stepField(s); n += s.log.events.filter(e => e.tick === s.tick - 1 && e.kind === 'duo').length }
  assert.ok(n > 0)
})

test('짝 얼굴은 파일 이름을 통째로 적는다 (사이트 판이 이름 적힌 초상만 싣는다)', () => {
  const src = readFileSync(new URL('../../src/field/mainDuo.ts', import.meta.url), 'utf8')
  assert.ok(!src.includes('bust-cut/${'))
  for (const h of new Set(Object.values(DUO_HEROES).flat())) {
    assert.ok(src.includes(`'realm/bust-cut/${h}.webp'`), h)
    assert.ok(existsSync(new URL(`../../public/realm/bust-cut/${h}.webp`, import.meta.url)), h)
  }
})
