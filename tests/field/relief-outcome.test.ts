import test from 'node:test'
import assert from 'node:assert/strict'
import { mixMap } from '../../src/field/map.ts'
import { fieldGrade } from '../../src/realm/field-grade.ts'
import { G_SHALLOW } from '../../src/field/types.ts'

test('mixed ground has continuous slopes outside the cavalry entrance and a level stream', () => {
  const m = mixMap(4)
  assert.ok(m.elevations)
  assert.ok(m.elevations.filter(n => n > 40 && n < 740).length > m.cells.length * .30)
  for (let i = 0; i < m.cells.length; i++) if (m.cells[i] === G_SHALLOW) assert.equal(m.elevations[i], 0)
})

test('four result grades follow the victorious side, with draws and held objectives preserved', () => {
  for (const side of [0,1] as const) {
    const even = [{side:0 as const,men:80}, {side:1 as const,men:80}]
    const strong = even.map(q => ({ ...q, men:q.side === side ? 140 : 10 }))
    assert.equal(fieldGrade(side,'morale',even,[800,800]), side ? 'lose' : 'win')
    assert.equal(fieldGrade(side,'men',strong,[800,800]), side ? 'routed' : 'rout')
    assert.equal(fieldGrade(side,'capture',even,[800,800]), side ? 'routed' : 'rout')
    assert.equal(fieldGrade(side,'held',strong,[800,800]), side ? 'lose' : 'win')
  }
  assert.equal(fieldGrade(-1,'time',[],[0,0]),'draw')
})

import { createField, walk, type Kit } from '../../src/field/sim.ts'
import { bindElevations } from '../../src/field/bowRange.ts'
import { plainSetup } from '../../src/field/scenario.ts'
import { P } from '../../src/tune/params.ts'
import { startTutorial } from '../../src/realm/data/regions/tutorial.ts'
import { advance } from '../../src/realm/season.ts'
import { rehearse } from '../../src/realm/warroom.ts'
import type { Order } from '../../src/realm/types.ts'

test('ascending, traversing and descending the same slope have ordered speeds in both directions', t => {
  const setup = plainSetup(2,300)
  const s = createField({...setup,mvp:true}), m = s.map, unit = P.field.unit
  m.elevations = Uint16Array.from(m.cells,(_,i)=>Math.max(0,Math.min(1000,(Math.floor(i/m.w)-30)*25)))
  bindElevations(m.cells,m.elevations)
  const u = 50*unit, v = Math.floor(m.w/2)*unit
  const samples = [[1,0],[1,1],[0,1],[-1,-1],[-1,0]].map(([x,y])=>{
    const p = walk(s,{} as Kit,0,u,v,{u:u+x!*20*unit,v:v+y!*20*unit},160)
    return {step:Math.round(Math.hypot(p.u-u,p.v-v)),offset:p.v-v}
  })
  assert.ok(samples.every((s,i)=>i===0 || s.step>samples[i-1]!.step),JSON.stringify(samples))
  assert.ok(samples[0]!.offset>0 && samples[4]!.offset<0)
  t.diagnostic(JSON.stringify(samples))
})

test('a campaign march exposes its real forces and applies the played order log on the committed turn', () => {
  let r = startTutorial(4)
  const a = r.armies['a-us']!
  const edge = Object.values(r.edges).find(e=>{
    const to=e.a===a.at?e.b:e.b===a.at?e.a:null
    return to && r.nodes[to]!.owner && r.nodes[to]!.owner!==r.player && r.nodes[to]!.kind!=='sodo'
  })!
  let orders: Order[] = [{kind:'march',army:a.id,edge:edge.id,approach:'road',ambush:false,ration:'full'}]
  let battle = rehearse(r,orders,{},null,r.player).line
  for (let i=0; !battle && i<5; i++) {
    r=advance(r,orders).next; orders=[]; battle=rehearse(r,orders,{},null,r.player).line
  }
  assert.ok(battle?.fieldMission && battle.start && battle.key)
  const we = battle.atkFaction===r.player?0:1
  assert.equal(Object.values(battle.fieldMission.sides[0].men).reduce((a,b)=>a+b,0),battle.start.men[we])
  const cmd = {cmds:[],fieldOrders:'0,0,3,0,0'} as const
  const preview = rehearse(r,orders,{[battle.key]:cmd},null,r.player,battle.key).line!
  const turn = advance(r,[...orders,{kind:'command',key:battle.key,...cmd}])
  const line = turn.report.lines.find(l=>l.kind==='battle' && l.key===battle.key)
  assert.ok(line?.kind==='battle' && line.led)
  assert.equal(line.outcome,preview.outcome)
  assert.equal(line.endWhy,'retreat')
  assert.ok(we===0 ? ['lose','routed'].includes(line.outcome) : ['win','rout'].includes(line.outcome))
  assert.equal(turn.next.nodes[line.node]?.owner,r.nodes[line.node]?.owner)
})

import { campaignMission, missionSetup, resolveField } from '../../src/realm/field-command.ts'
import type { Side } from '../../src/realm/tactics.ts'

test('defensive campaign records from the attacker perspective and preserves a reserve that never arrived', () => {
  const realm = startTutorial(7)
  const side: Side = {F:100, mix:{spear:300},morale:.8,hero:null,hungry:false,specials:[],water:false,player:false,seen:true}
  const defenders:Side = {...side,player:true,mix:{spear:150,bow:50,horse:100},relief:{mix:{horse:100},at:1}}
  const mission = campaignMission(realm,'siege',side,defenders,{field:false,nodeKind:'fort',edgeKind:'field',tags:{palisade:true,moat:true},approach:'road',ambush:'none',water:false},50)!
  const setup = missionSetup(mission)!
  assert.equal(setup.map.fort?.side,0)
  assert.equal(setup.sides[0].kinds?.militia,50)
  assert.equal(setup.sides[0].men.horse,0)
  assert.equal(setup.waves?.[0]?.men,100)
  const result=resolveField(mission,{cmds:[],fieldOrders:'0,0,3,0,0'})!
  assert.equal(result.outcome,'win')
  assert.equal(result.endWhy,'retreat')
  assert.equal(result.unarrivedD?.horse,1)
  assert.equal(result.gd.horse,1)
  assert.equal(result.nd,1)
})

test('갈대 나루에서 들킨 육상군은 수군도 내려 싸우며 해상전은 따로 처리한다', () => {
  const r=startTutorial(7)
  const a:Side={F:300,mix:{spear:140,boat:60},morale:1,hero:null,hungry:false,specials:[],water:true,player:true,seen:true,
    relief:{mix:{boat:20},at:1}}
  const d:Side={...a,player:false}
  const ground={nodeKind:'port',edgeKind:'reeds',tags:{},approach:'ford',ambush:'fail' as const,water:false,field:false}
  const mission=campaignMission(r,'ford',a,d,ground,0)
  assert.ok(mission)
  const setup=missionSetup(mission)!
  assert.ok(setup.night && setup.map.river)
  assert.equal(setup.map.camps[1].asleep,0)
  assert.equal(setup.sides[0].kinds?.spear,180)
  assert.equal(setup.waves?.[0]?.men,20)
  assert.equal(setup.waves?.[0]?.kind,'spear')
  assert.equal(campaignMission(r,'sea',a,d,{...ground,water:true,edgeKind:'sea'},0),undefined)
})
