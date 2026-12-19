import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { ANY_BATTLE, advance } from '../../src/realm/season.ts'
import { missionSetup } from '../../src/realm/field-command.ts'
import { movesOf, riverGuideStatus } from '../../src/realm/estimate.ts'
import { createField, runField, stepField, ticksOf } from '../../src/field/sim.ts'
import { hashField } from '../../src/field/state.ts'
import { readField } from '../../src/field/viewRead.ts'
import { barOf, moraleLabelPct } from '../../src/field/mainHud.ts'
import { inWater } from '../../src/field/terrainTactics.ts'
import { OP_MOVE, type FieldInput } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'
import type { Order } from '../../src/realm/types.ts'

const march = (army: string, edge: string, follow = false): Order => ({ kind: 'march', army, edge, ambush: false, follow })
function biryu(follow = false) {
  const r = advance(startRegion('jumong', 17, 'goguryeo'), [march('a-jm-us2', 'j01')]).next
  const orders = [march('a-jm-us', 'j06'), march('a-jm-us2', 'j06', follow)]
  const battle = advance(r, orders, {}, { [ANY_BATTLE]: { open: true, cmds: [] } }).report.lines.find(l => l.kind === 'battle')
  assert.ok(battle?.fieldMission)
  const setup = missionSetup(battle.fieldMission)
  assert.ok(setup)
  return { setup, battle, r, orders }
}

test('출정 전에 마리의 나루 특기가 적용되는 길과 편성을 구별한다', () => {
  const { r, setup } = biryu()
  const army = r.armies['a-jm-us2']!
  const ford = movesOf(r, r.player, army).find(m => m.edge.id === 'j06')!
  assert.equal(ford.hostile, true)
  assert.equal(riverGuideStatus(r, army, ford), 'ford')
  assert.ok(setup.map.river)
  assert.equal(riverGuideStatus(r, army, { ...ford, edge: { ...ford.edge, kind:'reeds' } }), 'direct')
  assert.equal(riverGuideStatus(r, army, { ...ford, edge: { ...ford.edge, kind:'sea' } }), 'other')
  assert.equal(riverGuideStatus(r, { ...army, mix:{ horse:25 } }, ford), 'needsFoot')
  assert.equal(riverGuideStatus(r, { ...army, hero:null }, ford), null)
  assert.equal(riverGuideStatus(r, army, { ...ford, blocked:'summerFord' }), 'closed')
  assert.equal(riverGuideStatus(r, army, { ...ford, hostile:false }), null)
})

test('비류 실시간 전장에는 총대장과 부장이 실제 맡은 병력을 이끈다', () => {
  const { setup } = biryu()
  assert.deepEqual(setup.sides[0].aides, ['jm-mari'])
  const s = createField(setup)
  assert.equal(s.squads.filter(q => q.officer?.hero === 'jm-oi').reduce((n, q) => n + q.men, 0), 280)
  assert.equal(s.squads.filter(q => q.officer?.hero === 'jm-mari').reduce((n, q) => n + q.men, 0), 200)
  assert.equal(s.squads.filter(q => q.side === 0).reduce((n, q) => n + q.men, 0), 760)
})

test('위임한 실시간 비류 전장에서 두 장수가 각각 자기 부대를 지원하고 기록이 재현된다', () => {
  const { setup } = biryu()
  const bot = { ...setup, sides: [{...setup.sides[0], player:false}, {...setup.sides[1], player:false}] as typeof setup.sides }
  const s = createField(bot)
  const supports = []
  while (!s.end) {
    stepField(s)
    supports.push(...readField(s).events.filter(e => e.kind === 'officerSupport'))
  }
  assert.deepEqual(supports.map(e => e.officer?.hero).sort(), ['jm-mari','jm-oi'])
  assert.ok(supports.every(e => e.officer?.hero === s.squads[e.id]?.officer?.hero))
  assert.equal(hashField(runField(bot, s.log.accepted)), hashField(s))
})

test('같은 대형에서 오이의 보병은 특기 없을 때보다 비탈에서 더 걷는다', () => {
  const { setup } = biryu()
  const bot = { ...setup, sides: [{...setup.sides[0], player:false}, {...setup.sides[1], player:false}] as typeof setup.sides }
  const s = createField(bot), baseline = createField(bot)
  for (const q of baseline.squads) if (q.officer?.role === 'mountain') delete q.officer
  let support: (typeof s.log.events)[number] | undefined
  while (!s.end && !baseline.end && !support) {
    stepField(s)
    stepField(baseline)
    support = s.log.events.find(e => e.tick === s.tick - 1 && e.officer?.role === 'mountain')
  }
  assert.ok(support)
  const { id, u, v } = support
  const distance = (state: typeof s) => (state.squads[id]!.u - u) ** 2 + (state.squads[id]!.v - v) ** 2
  assert.ok(distance(s) > distance(baseline))
})

test('비류 전장의 직접 이동과 사격에도 같은 지원이 발동한다', () => {
  const { setup } = biryu()
  const s = createField(setup)
  const unit = P.field.unit
  const inputs: FieldInput[] = [0, 1].map(g => ({
    tick:0, g:g as 0 | 1, op:OP_MOVE,
    u:s.map.camps[1].u * unit, v:s.map.camps[1].v * unit,
  }))
  const found = new Set<string>()
  while (!s.end) {
    stepField(s, s.tick === 0 ? inputs : [])
    for (const e of s.log.events) if (e.kind === 'officerSupport' && e.officer) found.add(e.officer.hero)
  }
  assert.deepEqual([...found].sort(), ['jm-mari', 'jm-oi'])
  assert.equal(hashField(runField(setup, s.log.accepted)), hashField(s))
})

test('늦은 마리는 원군 도착 전에는 실시간 전장에 병력과 특기를 보태지 않는다', () => {
  const { setup } = biryu(true)
  const arrival = setup.waves?.find(w => w.officers?.some(o => o.hero === 'jm-mari'))
  assert.ok(arrival)
  const s = createField(setup)
  const menOfMari = () => s.squads.filter(q => q.officer?.hero === 'jm-mari').reduce((n, q) => n + q.menMax, 0)
  while (s.tick < ticksOf(arrival.sec) && !s.end) stepField(s)
  assert.equal(menOfMari(), 0)
  stepField(s)
  assert.equal(menOfMari(), 200)
})

test('월말 위임에서 비류 나루에 동행한 마리가 매복을 맡고 늦게 오는 마리는 먼저 쓸 수 없다', () => {
  for (const follow of [false, true]) {
    const { r, orders, battle } = biryu(follow)
    const result = advance(r, orders, {}, { [battle.key!]: { cmds: [] } }).report.lines.find(l => l.kind === 'battle')
    assert.ok(result?.rounds?.length)
    const art = result.rounds.flatMap(rd => rd.acts ?? []).filter(a => a.s === 'a' && a.art === 'ambush')
    assert.equal(result.rounds[0]!.acts?.some(a => a.hero === 'jm-mari' && a.art === 'ambush') ?? false, !follow)
    if (!follow) {
      const support = art.find(a => a.hero === 'jm-mari')
      assert.equal(support?.tg, 'bows')
      assert.equal(support?.terrainSupport, 'river')
      const withoutGuide = structuredClone(r)
      withoutGuide.heroes['jm-mari'] = { ...withoutGuide.heroes['jm-mari']!, traits: ['nighteye'] } // 매복은 유지하고 나루에서의 지원만 뺀다.
      const base = advance(withoutGuide, orders, {}, { [battle.key!]: { cmds: [] } }).report.lines.find(l => l.kind === 'battle')
      assert.ok(base?.rounds?.[0])
      const shot = (round: NonNullable<typeof base.rounds>[number]) => round.acts?.find(a => a.s === 'd' && a.g === 'bows')?.tl ?? 0
      assert.ok(shot(result.rounds[0]!) < shot(base.rounds[0]))
    }
    else assert.ok(result.rounds.some(rd => rd.relief?.heroes?.includes('jm-mari')))
  }
})

test('월말 위임에서 행인 고개로 출전한 오이는 적 앞줄을 친다', () => {
  const army = 'a-jm-us'
  let r = startRegion('jumong', 17, 'goguryeo')
  for (const edge of ['j01','j04','j11']) {
    r = advance(r, [march(army,edge)]).next
    for (let i = 0; i < 7 && r.armies[army]?.march; i++) r = advance(r, []).next
  }
  assert.equal(r.armies[army]?.at, 'jm-gaema')
  const orders = [march(army, 'j13')]
  const found = advance(r, orders, {}, { [ANY_BATTLE]: { open:true, cmds:[] } }).report.lines.find(l => l.kind === 'battle')
  assert.ok(found?.key)
  const result = advance(r, orders, {}, { [found.key]: { cmds:[] } }).report.lines.find(l => l.kind === 'battle')
  const art = result?.rounds?.flatMap(rd => rd.acts ?? []).find(a => a.hero === 'jm-oi' && a.art === 'ambush')
  assert.equal(art?.tg, 'front')
  assert.equal(art?.terrainSupport, 'mountain')
  assert.ok((art?.tl ?? 0) > 0)
})

test('사기 118%는 숫자로 보이며 막대는 100%에서 멈춘다', () => {
  assert.equal(barOf(1180), 1000)
  assert.equal(moraleLabelPct(1180), 118)
})

for (const [group, commandGroup] of [['front',0], ['bows',1]] as const) {
  test(`마리의 ${group === 'front' ? '보병' : '궁병'}은 첫 도하를 먼저 마치고 상륙 후 공격력도 유지한다`, () => {
    const { setup } = biryu()
    const ready = createField(setup)
    const unit = P.field.unit
    const river = ready.map.river!
    const order: FieldInput = { tick:0, g:commandGroup, op:OP_MOVE, u:ready.map.camps[1].u * unit, v:ready.map.camps[1].v * unit }
    const crossings = [true,false].map(guide => {
      const s = createField(setup)
      const squad = s.squads.find(q => q.officer?.hero === 'jm-mari' && q.grp === group)!
      if (!guide) delete squad.officer
      for (let i = 0; i < 1000 && !s.end; i++) {
        stepField(s, i === 0 ? [order] : [])
        if (squad.u < river.hi * unit || inWater(s, squad)) continue
        stepField(s)
        return { tick:s.tick, guided:squad.guidedCrossing, weakened:readField(s).squads[squad.id]?.crossingRecovery ?? 0 }
      }
      assert.fail(`${group} 부대가 이동 명령으로 맞은편 둑에 도착해야 한다`)
    })
    assert.ok(crossings[0]!.tick + P.field.hz <= crossings[1]!.tick)
    assert.equal(crossings[0]!.guided, 3)
    assert.equal(crossings[0]!.weakened, 0)
    assert.ok(crossings[1]!.weakened > 0)
  })
}

test('접근만으로 겨루기 창을 열지 않고 캠페인 준비 화면에 조작표를 편다', () => {
  const src = readFileSync(new URL('../../src/field-main.ts', import.meta.url), 'utf8')
  assert.equal([...src.matchAll(/void openFieldDuel\(\)/g)].length, 1)
  assert.match(src, /onDuel: \(\) => \{ void openFieldDuel\(\)/)
  assert.match(src, /let helpFolded = MVP && !campaign/)
  const css = readFileSync(new URL('../../src/field/mainBattleHud.css', import.meta.url), 'utf8')
  assert.match(css, /\.fd-hmvp:not\(\.fd-hcampaign\) \.fd-mv \{ display: none/)
})
