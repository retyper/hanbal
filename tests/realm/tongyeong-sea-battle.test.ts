import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { advance, ANY_BATTLE } from '../../src/realm/season.ts'
import { missionSetup } from '../../src/realm/field-command.ts'
import { createField, runField } from '../../src/field/sim.ts'
import { OP_RETREAT } from '../../src/field/types.ts'
import { pairKey } from '../../src/realm/diplomacy.ts'
import type { Realm } from '../../src/realm/types.ts'

function opposingFleets() {
  const r = startRegion('yeongnam', 41, 'golbeol')
  const edge = r.edges.y07!
  const player = r.armies['a-golbeol']!
  const enemy = r.armies['a-samul']!
  player.at = 'y-us-cap'
  enemy.at = 'y-goja-v'
  r.nodes[player.at]!.owner = 'golbeol'
  r.nodes[enemy.at]!.owner = 'samul'
  r.relations[pairKey('golbeol', 'samul')] = { state: 'war', until: null }
  return { r, edge, player, enemy }
}

function encounter(r: Realm, edge: string, player: string, enemy: string, open: boolean) {
  return advance(r, [
    { kind: 'march', army: player, edge, ambush: false },
    { kind: 'march', army: enemy, edge, ambush: false },
  ], {}, open ? { [ANY_BATTLE]: { cmds: [], open: true } } : {}).report.lines.find(
    l => l.kind === 'battle' && l.field && l.edge === edge,
  )
}

test('통영 바닷길에서 마주친 군대의 조우가 그 자리에서 실시간 해전으로 열린다', () => {
  const {r, edge, player, enemy} = opposingFleets()
  const battle = encounter(r, edge.id, player.id, enemy.id, true)
  assert.ok(battle?.kind === 'battle', '통영 항로에서 두 군대가 마주친다')
  assert.equal(battle.node, 'y-goja-v')
  assert.equal(battle.via, 'sea')
  assert.ok(battle.fieldMission, '해전 임무가 없으면 통영 조우가 카드 전투로 돌아간다')
  const setup = missionSetup(battle.fieldMission)
  assert.ok(setup)
  assert.equal(setup.map.rule, 'sea')
  assert.equal(setup.map.defense, undefined)
  const state = createField(setup)
  assert.ok(state.squads.some(s => s.side === 0 && s.men > 0))
  assert.ok(state.squads.some(s => s.side === 1 && s.men > 0))
  assert.equal(runField(setup, [{tick:0,g:0,op:OP_RETREAT,u:0,v:0}]).end, 'retreat')
})

test('바다 싸움을 맡기면 자동 정산이 유지된다', () => {
  const {r, edge, player, enemy} = opposingFleets()
  const card = encounter(r, edge.id, player.id, enemy.id, false)
  const realtime = encounter(r, edge.id, player.id, enemy.id, true)
  assert.ok(card?.kind === 'battle' && realtime?.kind === 'battle')
  assert.deepEqual([card.outcome, card.captured, card.killed], [realtime.outcome, realtime.captured, realtime.killed])
})
