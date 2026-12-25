/**
 * 실시간 전장의 적장 사로잡기 (field-command.fieldCaptureOdds · docs/realm/BATTLE-LIVE.md 「사로잡기」)
 *
 *  - 이겨서(적이 무너져) 끝난 자리에서 우리 칼이 적장 곁에 붙어 있어야 가망이 선다 — 가망은 옛 battle.fate 값 + 덧값
 *  - 같은 판 · 같은 명령 기록 · 같은 계절이면 같은 결과
 *  - 물러남 · 때 끝 · 짐이면 0 · 우리 장수는 전장에서 잡히지 않는다
 *  - 배우는 판의 해비는 이기면 반드시
 *  - 잡히면 battleFates 가 옥에 가둔다(사로잡음 장면이 보는 battle 줄의 captured) · 오리모양 토기는 빠져나온다
 *
 * 붙박이 임무(fixtures/field-capture-mission.json)는 본편 마한 판에서 봇이 플레이어 자리일 때 거둔 들판 싸움 하나다 (tools/out/field-capture/harvest.ts).
 * 우리 자리도 판 AI 가 쥐게 돌린다 — 우리가 크게 이기고 우리 장수가 적장 곁에 붙은 채 끝난다.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { fieldCapturable, fieldCaptureOdds, fieldEndButton, missionSetup, resolveField, type FieldMission } from '../../src/realm/field-command.ts'
import { createField, heroGap2, liveCaptureChance, liveDuelPair, runField, sideMorale, stepField } from '../../src/field/sim.ts'
import { fieldGrade } from '../../src/realm/field-grade.ts'
import { fate } from '../../src/realm/battle.ts'
import { roll } from '../../src/core/rng.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { battleFates } from '../../src/realm/season.ts'
import { P } from '../../src/tune/params.ts'
import { OP_CAPTURE_HERO, OP_DUEL, type FieldState } from '../../src/field/types.ts'
import { serialize } from '../../src/field/rec.ts'
import type { Side } from '../../src/realm/tactics.ts'
import type { ReportLine } from '../../src/realm/types.ts'

const raw = JSON.parse(readFileSync(new URL('./fixtures/field-capture-mission.json', import.meta.url), 'utf8')) as FieldMission
/** 우리 자리도 판 AI 가 쥔다 (명령 기록 없음) */
const MISSION: FieldMission = { ...raw, sides: [{ ...raw.sides[0], player: false }, raw.sides[1]] }
const BOT = { cmds: [], fieldOrders: '' } as const
/** 우리가 첫 틱에 물러난다 (relief-outcome 시험의 기록) */
const RETREAT = { cmds: [], fieldOrders: '0,0,3,0,0' } as const
const FOE = MISSION.sides[1].hero!.id
const OURS = MISSION.sides[0].hero!.id

const played = (): { s: FieldState; grade: ReturnType<typeof fieldGrade> } => {
  const s = runField(missionSetup(MISSION)!, [])
  return { s, grade: fieldGrade(s.winner, s.end!, s.squads, [sideMorale(s, 0), sideMorale(s, 1)]) }
}
const BASE = played()
const capOf = (season: number, p: number): boolean => roll(MISSION.seed, season, `${MISSION.key}:fieldcap`) < p
const seasonWhere = (want: boolean, p: number): number => { for (let k = 0; k < 500; k++) if (capOf(k, p) === want) return k; throw new Error('no season') }

describe('실시간 전장 — 적장 사로잡기', () => {
  it('연습 싸움은 사로잡기 표시 없이 첫 화면으로 돌아간다', () => {
    const campaign = {mission: MISSION, nations: ['baekje', 'mahan'] as [string,string], finish() {}}
    const practice = {...campaign, practice: true as const}
    assert.equal(fieldCapturable(campaign), true)
    assert.equal(fieldCapturable(practice), false)
    assert.equal(fieldCapturable(undefined), false)
    assert.equal(fieldEndButton(campaign), 'field.campaign.return')
    assert.equal(fieldEndButton(practice), 'field.campaign.title')
    assert.equal(fieldEndButton(undefined), 'field.again')
  })

  it('붙박이 판: 우리가 적을 무너뜨려 이기고 우리 칼이 적장 곁에 붙은 채 끝난다', () => {
    assert.equal(BASE.grade, 'rout')
    const o = fieldCaptureOdds(BASE.s, BASE.grade)
    assert.ok(o.by !== null, JSON.stringify(o))
    const foe = BASE.s.heroes.find((h) => h.side === 1)!
    const me = BASE.s.heroes.find((h) => h.side === 0)!
    const bonus = (o.down ? P.realm.fieldCapDownBonus : 0) + (o.by === 'horse' ? P.realm.fieldCapHorseBonus : 0) + P.realm.tacCapPerMu * (me.mu - foe.mu) / 10
    assert.equal(o.p, fate('rout', bonus).capture)
    assert.ok(o.p >= P.realm.captureRout - 1e-9 && o.p <= P.realm.captureMax)
  })

  it('가망은 battle.fate 그대로 + 덧값: 대패 captureRout · 패 captureLose · 쓰러짐 · 기병 · 상한', () => {
    const s = structuredClone(BASE.s)
    const foe = s.heroes.find((h) => h.side === 1)!
    const me = s.heroes.find((h) => h.side === 0)!
    me.mu = foe.mu // 무예 차 0
    // 아무도 곁에 없다 — 적장은 빠져나갔다
    for (const q of s.squads) if (q.side === 0) { q.u = foe.u + 40 * P.field.unit; q.v = foe.v }
    me.u = foe.u + 40 * P.field.unit
    assert.equal(fieldCaptureOdds(s, 'rout').p, 0)
    // 우리 앞줄 대 하나를 적장 몸에 붙인다
    const front = s.squads.find((q) => q.side === 0 && q.grp === 'front' && q.men > 0)!
    front.u = foe.u; front.v = foe.v; front.flee = 0
    assert.equal(heroGap2(foe, front), 0)
    foe.stun = 0
    assert.equal(fieldCaptureOdds(s, 'rout').p, P.realm.captureRout)
    assert.equal(fieldCaptureOdds(s, 'win').p, P.realm.captureLose)
    foe.stun = 5
    assert.ok(Math.abs(fieldCaptureOdds(s, 'rout').p - (P.realm.captureRout + P.realm.fieldCapDownBonus)) < 1e-9)
    front.grp = 'horse'
    assert.ok(Math.abs(fieldCaptureOdds(s, 'rout').p - Math.min(P.realm.captureMax, P.realm.captureRout + P.realm.fieldCapDownBonus + P.realm.fieldCapHorseBonus)) < 1e-9)
    // 달아나는 대는 못 잡는다
    front.flee = 1
    assert.equal(fieldCaptureOdds(s, 'rout').p, 0)
  })

  it('진 판 · 비김 · 물러남 · 때 끝 · 지켜 냄이면 0', () => {
    const s = structuredClone(BASE.s)
    const foe = s.heroes.find((h) => h.side === 1)!
    const front = s.squads.find((q) => q.side === 0 && q.grp === 'front' && q.men > 0)!
    front.u = foe.u; front.v = foe.v; front.flee = 0
    for (const g of ['lose', 'routed', 'draw'] as const) assert.equal(fieldCaptureOdds(s, g).p, 0, g)
    for (const end of ['retreat', 'time', 'held'] as const) { s.end = end; assert.equal(fieldCaptureOdds(s, 'rout').p, 0, end) }
    s.end = 'capture'
    assert.ok(fieldCaptureOdds(s, 'rout').p > 0)
  })

  it('같은 판 · 같은 기록 · 같은 계절이면 같은 결과 — 굴림이 가망 밑이면 잡고, 위면 못 잡는다', () => {
    const p = fieldCaptureOdds(BASE.s, BASE.grade).p
    const yes = seasonWhere(true, p), no = seasonWhere(false, p)
    const a = resolveField(MISSION, BOT, yes)!
    assert.deepEqual(resolveField(MISSION, BOT, yes), a)
    // 우리가 지킨 판(defender 0) — 적장은 치는 쪽(a)
    assert.equal(MISSION.defender, 0)
    assert.deepEqual(a.taken, [{ side: 'a', hero: FOE }])
    assert.equal(a.captured, 'a')
    assert.equal(a.outcome, 'routed') // 치는 쪽 시점 — 등급은 사로잡음과 상관없이 전장 그대로
    const b = resolveField(MISSION, BOT, no)!
    assert.deepEqual(b.taken, [])
    assert.equal(b.captured, null)
    assert.equal(b.outcome, a.outcome)
  })

  it('생포를 포기하면 잡힐 굴림도 건너뛰고, 시도와 이전 기록은 같은 확률을 쓴다', () => {
    const yes = seasonWhere(true, fieldCaptureOdds(BASE.s, BASE.grade).p)
    const before = resolveField(MISSION, BOT, yes)!
    assert.deepEqual(resolveField(MISSION, { ...BOT, fieldCapture: true }, yes), before)
    assert.deepEqual(resolveField(MISSION, { ...BOT, fieldCapture: false }, yes), {
      ...before, captured: null, taken: [],
    })
  })
  it('포획 카드를 전투 중 한 번 행사하고, 결과를 같은 명령 기록으로 재생한다', () => {
    const setup = missionSetup(MISSION)!
    const live = createField(setup)
    let offered = 0
    while (!live.end) {
      offered = liveCaptureChance(live)
      if (offered > 0) break
      stepField(live)
    }
    assert.ok(offered > 0 && live.end === null, 'weak enemy with an adjacent melee unit gets a live card')
    const card = { tick: live.tick, g: 3 as const, op: OP_CAPTURE_HERO, u: 0, v: 0 }
    stepField(live, [card, card])
    assert.equal(liveCaptureChance(live), 0, 'only one attempt')
    assert.equal(live.log.accepted.filter(i => i.op === OP_CAPTURE_HERO).length, 1)
    const b = resolveField(MISSION, { ...BOT, fieldCapture: false, fieldOrders: serialize(live.log.accepted) }, 0)!
    const replay = runField(setup, live.log.accepted)
    assert.equal(replay.heroCapture?.result, live.heroCapture?.result)
    assert.deepEqual(b.taken, replay.heroCapture?.result === 'caught' && replay.winner === 0 ? [{ side: 'a', hero: FOE }] : [])
    assert.deepEqual(resolveField(MISSION, { ...BOT, fieldCapture: false }, 0)!.taken, [])
    const early = runField(setup, [{ ...card, tick: 0 }], 1)
    assert.equal(early.heroCapture?.result, null)
  })

  it('우리가 물러나 진 판에서는 아무도 잡히지 않는다 — 우리 장수도', () => {
    for (const season of [0, 1, 2, 3]) {
      const res = resolveField(MISSION, RETREAT, season)!
      assert.equal(res.endWhy, 'retreat')
      assert.deepEqual(res.taken, [])
      assert.equal(res.captured, null)
    }
    assert.ok(OURS !== FOE)
  })

  it('배우는 판의 해비는 이기면 반드시 · 지면 아니다', () => {
    const tut: FieldMission = { ...MISSION, tutorialCaptive: 'tut-haebi' }
    const p = fieldCaptureOdds(BASE.s, BASE.grade).p
    const res = resolveField(tut, BOT, seasonWhere(false, p))!
    assert.deepEqual(res.taken, [{ side: 'a', hero: 'tut-haebi' }])
    assert.deepEqual(resolveField(tut, RETREAT, 0)!.taken, [])
  })

  it('잡히면 battleFates 가 옥에 가둔다(battle 줄의 captured) · 오리모양 토기는 다쳐서 빠져나온다', () => {
    const p = fieldCaptureOdds(BASE.s, BASE.grade).p
    const res = resolveField(MISSION, BOT, seasonWhere(true, p))!
    const r = startRegion('mahan', 1, 'us')
    const me = r.player
    const h = r.heroes[FOE]!
    assert.ok(h.status === 'free' && h.faction !== me)
    const side = { hero: null } as unknown as Side
    const lines: ReportLine[] = []
    const got = battleFates(r, res, side, side, [], [], h.faction, me, MISSION.key, lines)
    assert.equal(got.captured, FOE)
    assert.equal(h.status, 'captive')
    assert.equal(h.captor, me)
    // 오리모양 토기 — 같은 판, 다른 장수 몸
    const r2 = startRegion('mahan', 1, 'us')
    const h2 = r2.heroes[FOE]!
    h2.relics = ['duck']
    const lines2: ReportLine[] = []
    const got2 = battleFates(r2, res, side, side, [], [], h2.faction, r2.player, MISSION.key, lines2)
    assert.equal(got2.captured, null)
    assert.equal(h2.status, 'free')
    assert.ok(lines2.some((l) => l.kind === 'relicSave' && l.hero === FOE))
  })
})

describe('실시간 전장 — 맞붙어 겨룬 끝', () => {
  it('이긴 장수가 결과에 남아 단련 공을 받는다 · 안 겨뤘으면 비어 있다', () => {
    const setup = missionSetup(MISSION)!, s = createField(setup)
    while (s.end === null && s.tick < 6000 && liveDuelPair(s) === null) stepField(s)
    assert.ok(liveDuelPair(s), '이 판에서는 두 장수가 맞붙는 순간이 있다')
    const at = (u: number) => resolveField(MISSION, { cmds: [], fieldOrders: serialize([{ tick: s.tick, g: 3, op: OP_DUEL, u, v: 0 }]) } as never)!
    assert.equal(resolveField(MISSION, BOT as never)!.duel, null)
    const weAttack = MISSION.defender === 1
    assert.deepEqual(at(1).duel, { loser: weAttack ? 'd' : 'a', kill: false, winner: OURS })
    assert.deepEqual(at(-1).duel, { loser: weAttack ? 'a' : 'd', kill: false, winner: FOE })
    assert.equal(at(0).duel, null)
  })
})
