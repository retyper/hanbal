import test from 'node:test'
import assert from 'node:assert/strict'
import {armyFormationTargets,FORMATION_PRESETS} from '../../src/field/army-formation.ts'
import {queueGroupOrder} from '../../src/field/input.ts'
import {HERO_DIR} from '../../src/field/types.ts'
import { mvpSetup } from '../../src/field/scenario.ts'
import { parse, serialize } from '../../src/field/rec.ts'
import { applyFieldFormation, createField, fieldArmyFormation, groupMoveTargets, liveDuelPair, stepField } from '../../src/field/sim.ts'
import { mvpMap } from '../../src/field/map.ts'
import { hashField } from '../../src/field/state.ts'
import { OP_DUEL, OP_FORMATION, OP_MOVE, type FieldInput } from '../../src/field/types.ts'

const ranks=[{g:0,width:4100,depth:600},{g:1,width:6400,depth:500},{g:2,width:1800,depth:700},{g:4,width:900,depth:700}] as const
test('each army preset keeps archers behind the centre and the cavalry on opposite wings for every heading',()=>{
  for(const preset of FORMATION_PRESETS)for(let dir=0;dir<HERO_DIR.length;dir++){
    const [x,y]=HERO_DIR[dir]!
    const [front,bows,left,right]=armyFormationTargets(ranks,{u:200,v:200},{dir,width:preset.width},preset,{u:81000,v:40000})
    assert.ok(front && bows && left && right)
    assert.ok((bows.u-front.u)*x+(bows.v-front.v)*y<0)
    const side=(p:typeof front)=>(p.v-front.v)*x-(p.u-front.u)*y
    assert.ok(Math.abs(side(bows))<1500)
    assert.ok(side(left)<0 && side(right)>0)
    for(const p of [front,bows,left,right])assert.ok(p.u>=0 && p.v>=0)
  }
})
test('groups receiving the same attack-move retain independent targets, including shift waypoints',()=>{
  type Order={kind:'attackMove',engaged?:number}
  const order:Order={kind:'attackMove'},front:Order[]=[],bows:Order[]=[]
  for(const q of [front,bows]){
    assert.equal(queueGroupOrder(q,order,false,2),true)
    assert.equal(queueGroupOrder(q,order,true,2),false)
    assert.equal(queueGroupOrder(q,order,true,2),false)
    assert.equal(q.length,2)
  }
  front[0]!.engaged=7;front[1]!.engaged=8
  assert.equal(bows[0]!.engaged,undefined);assert.equal(bows[1]!.engaged,undefined)
  assert.equal(order.engaged,undefined)
})

test('army deployment matches the staging preview and changes the infantry and cavalry by role', () => {
  const setup = mvpSetup(7, 1200)
  const deploy = (line: number) => {
    const s = createField(setup)
    assert.equal(applyFieldFormation(s, line, true), true)
    return s
  }
  const wall = deploy(0), wedge = deploy(1), wings = deploy(2)
  const depth = (s: typeof wall, grp: string) => s.squads.filter(q => q.side === 0 && q.grp === grp).map(q => q.u)
  assert.equal(new Set(depth(wall, 'front')).size, 1)
  assert.ok(new Set(depth(wedge, 'front')).size > 1)
  assert.ok(Math.min(...depth(wings, 'horse')) > Math.max(...depth(wings, 'front')))
  for (const s of [wall, wedge, wings]) assert.ok(Math.max(...depth(s, 'bows')) < Math.min(...depth(s, 'front')))
  const replay = createField(setup)
  stepField(wedge)
  const command: FieldInput = { tick: 0, g: 0, op: OP_FORMATION, u: 1, v: 1 }
  stepField(replay, parse(serialize([command]))!)
  assert.equal(hashField(replay), hashField(wedge))
})

test('the infantry, archers and cavalry keep their roles on every rotated card axis', () => {
  const s = createField({ ...mvpSetup(7, 1200), map: mvpMap() })
  const at = { u: 30000, v: 30000 }
  for (let line = 0; line < FORMATION_PRESETS.length; line++) {
    for (let dir = 0; dir < HERO_DIR.length; dir++) {
      const [du, dv] = HERO_DIR[dir]!
      const forward = (p: { u: number; v: number }) => ((p.u - at.u) * du + (p.v - at.v) * dv) / 1000
      const lateral = (p: { u: number; v: number }) => ((p.v - at.v) * du - (p.u - at.u) * dv) / 1000
      const targets = fieldArmyFormation(s, [0, 1, 2, 4], at, dir, line)
      const ranks = targets.map(p => groupMoveTargets(s, p.g, p.u, p.v, p.formation))
      const [front, bows, upper, lower] = ranks
      assert.ok(front && bows && upper && lower)
      assert.ok(Math.max(...bows.map(forward)) < Math.min(...front.map(forward)))
      assert.ok(upper.every(q => lateral(q) < 0) && lower.every(q => lateral(q) > 0))
      if (line === 1) {
        const sorted = [...front].sort((a, b) => lateral(a) - lateral(b))
        const slope = (forward(sorted[1]!) - forward(sorted[0]!)) / (lateral(sorted[1]!) - lateral(sorted[0]!))
        assert.ok(slope > 1.20 && slope < 1.30, 'wedge slope at heading ' + dir + ': ' + slope)
      } else assert.ok(Math.max(...front.map(forward)) - Math.min(...front.map(forward)) < 3)
      if (line === 2) assert.ok(upper.every(q => forward(q) > 0) && lower.every(q => forward(q) > 0))
    }
  }
})

test('wedge movement survives old and new command records', () => {
  const old = { tick: 0, g: 0, op: OP_MOVE, u: 20000, v: 28000, formation: { dir: 0, width: 760 } } as const
  const wedge = { ...old, formation: { ...old.formation, wedge: true as const } }
  assert.deepEqual(parse(serialize([old, wedge])), [old, wedge])
})

test('duel records apply once at each contact with a living pair', () => {
  const s = createField(mvpSetup(7, 1200))
  const [me, foe] = s.heroes
  assert.ok(me && foe)
  const command: FieldInput = { tick: 0, g: 3, op: OP_DUEL, u: 1, v: 0 }
  assert.equal(liveDuelPair(s), null)
  stepField(s, [command])
  assert.equal(s.log.dropped, 1)
  foe.u = me.u + 256; foe.v = me.v
  const noOpponent = { ...s, heroes: [me] }
  assert.equal(liveDuelPair(noOpponent), null)
  assert.deepEqual(liveDuelPair(s), [me, foe])
  const retreat = { ...s, heroes: [me, { ...foe, u: foe.u + 3000 }] }
  assert.equal(liveDuelPair(retreat), null)
  const result = parse(serialize([{ ...command, tick: s.tick }]))![0]!
  stepField(s, [result, result])
  const first = s.duel
  assert.equal(first?.result, 1)
  assert.ok(foe.stun > 0)
  assert.ok(s.squads.some(q => q.side === 1 && q.shock > 0))
  assert.equal(s.log.accepted.filter(i => i.op === OP_DUEL).length, 1)
  assert.equal(liveDuelPair(s), null)
  foe.stun = 0
  assert.equal(liveDuelPair(s), null, 'standing up in the same place does not reopen the duel')
  foe.u = me.u + 3000
  stepField(s)
  assert.equal(liveDuelPair(s), null, 'the card is still absent while apart')
  foe.u = me.u + 256; foe.v = me.v
  assert.deepEqual(liveDuelPair(s), [me, foe])
  stepField(s, [{ ...command, tick: s.tick }])
  assert.ok(s.duel && first && s.duel.tick > first.tick)
  assert.equal(s.duel.result, first.result)
  assert.equal(s.log.accepted.filter(i => i.op === OP_DUEL).length, 2)
  assert.ok(foe.stun > 0)
})
