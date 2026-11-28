import { test } from 'node:test'
import assert from 'node:assert/strict'
import { riverMap } from '../../src/field/map.ts'
import { createField, detour, stepField, banks, leash, holdOk, riverMoveGoal } from '../../src/field/sim.ts'
import { plainSetup, labSetup, LAB_DEFAULT } from '../../src/field/scenario.ts'
import { G_FORD, G_RIVER, ORD_MOVE } from '../../src/field/types.ts'
import { P } from '../../src/tune/params.ts'
import { hashField } from '../../src/field/state.ts'
import { keepOnly } from './kit.ts'

test('여울 이동은 양 날개를 따로 좁히고 건넌 뒤 원래 목표로 펼친다', () => {
  const s=createField(labSetup({...LAB_DEFAULT,map:'river'})),r=s.map.river!,U=P.field.unit
  const horses=s.squads.filter(q=>q.side===0&&q.grp==='horse')
  for(const q of horses){
    const ford=r.fords[q.homeV<s.map.w*U/2?0:2]!
    Object.assign(q,{manual:1,order:ORD_MOVE,goal:{u:(r.hi+10)*U,v:(ford[0]+2)*U},u:(r.lo-4)*U,v:ford[0]*U})
  }
  for(const q of horses){
    const ford=r.fords[q.homeV<s.map.w*U/2?0:2]!, goal=q.goal!
    const lane=riverMoveGoal(s,q,goal)
    assert.ok(lane.v>=ford[0]*U&&lane.v<ford[1]*U,'다른 날개 목표와 평균내 중앙 여울로 보내지 않는다')
    q.u=(r.hi+10)*U
    assert.deepEqual(riverMoveGoal(s,q,goal),goal)
  }
  keepOnly(s,[horses[0]!])
  const q=horses[0]!,goal={u:(r.hi+10)*U,v:U}
  q.u=(r.lo-4)*U;q.goal=goal
  assert.deepEqual(riverMoveGoal(s,q,goal),goal,'깊은 물을 찍은 명령은 우회시키지 않는다')
})

test('넓은 강은 돌다리 없이 넓은 얕은 여울 세 곳을 가지며 지키는 군이 가까운 강둑에 선다', () => {
  for (const defender of [0,1] as const) {
    const m=riverMap(defender), r=m.river!
    assert.equal(r.hi-r.lo,P.field.riverWidthCells)
    assert.equal(r.fords.length,3)
    assert.ok(r.hi-r.lo>=10)
    assert.ok(r.fords.every(([a,b])=>b-a>=12))
    assert.equal(m.deco?.some(d=>d.k.startsWith('step-')),false)
    for(let v=0;v<m.w;v++) assert.equal(Array.from({length:m.u},(_,u)=>m.cells[u*m.w+v]).filter(g=>g===G_FORD||g===G_RIVER).length,P.field.riverWidthCells)
    assert.equal(m.camps[defender].hold,true)
    assert.ok(Math.abs(m.camps[defender].u-(r.lo+r.hi)/2)<Math.abs(m.camps[1-defender]!.u-(r.lo+r.hi)/2))
    const s=createField({...plainSetup(7,1200,true,m),mvp:true})
    assert.notEqual(banks(s)[defender],null)
  }
})

test('수비 역할이어도 플레이어가 직접 찍은 도하 명령은 강둑에 묶지 않는다', () => {
  const s=createField(labSetup({...LAB_DEFAULT,map:'riverDef'})),r=s.map.river!
  const q=s.squads.find(q=>q.side===0&&q.grp==='front')!
  q.manual=1
  const goal={u:(r.hi+5)*P.field.unit,v:q.v}, bank=banks(s)
  assert.deepEqual(leash(s,q,goal,bank),goal)
  assert.equal(holdOk(s,q,goal.u,goal.v,bank),true)
  assert.deepEqual(detour(s,q,goal),goal,'사람의 경로를 AI가 여울로 돌리지 않는다')
})

test('같은 이동 명령도 본 물줄기에서는 여울의 절반 속도이고 도움닫기가 사라진다', () => {
  const move = (water: boolean): number => {
    const s=createField(labSetup({...LAB_DEFAULT,map:'river',foe:1000,spread:0})), r=s.map.river!
    const q=s.squads.find(q=>q.side===0&&q.grp==='horse')!
    keepOnly(s,[q]);s.heroes.length=0
    const v=(water ? 1 : r.fords[0]![0]+1)*P.field.unit, u=(r.lo+1)*P.field.unit
    Object.assign(q,{u,v,ran:9999,manual:1,goal:{u:(r.hi+2)*P.field.unit,v}})
    stepField(s)
    if(water) assert.equal(q.ran,0)
    return q.u-u
  }
  const ford=move(false),water=move(true)
  assert.ok(water>0&&water<ford,JSON.stringify({ford,water}))
})

test('물속 궁병은 쏘지 못하며 같은 병력이 둑에서 쏘면 명중한다', () => {
  const shoot=(wet:boolean):number=>{
    const s=createField(labSetup({...LAB_DEFAULT,map:'river',foe:1000,spread:0})),r=s.map.river!
    const q=s.squads.find(q=>q.side===0&&q.grp==='bows')!,e=s.squads.find(q=>q.side===1&&q.grp==='front')!
    keepOnly(s,[q,e]);s.heroes.length=0
    Object.assign(q,{u:(wet?r.lo+1:r.lo-1)*P.field.unit,v:P.field.unit,manual:1,goal:null,foe:e.id})
    Object.assign(e,{u:(r.hi+1)*P.field.unit,v:P.field.unit,manual:1,goal:null})
    const hp=e.hp
    stepField(s)
    return hp-e.hp
  }
  assert.equal(shoot(true),0)
  assert.ok(shoot(false)>0)
})

test('강을 건너는 적은 자기 줄의 여울로 나뉘어 접근하며 같은 입력은 같은 결과다', () => {
  const cfg={...LAB_DEFAULT,map:'riverDef' as const,foe:1000,spread:0}
  const s=createField(labSetup(cfg)), a=s.squads.filter(q=>q.side===1&&q.grp==='front'), e=s.squads.find(q=>q.side===0)!
  const lanes=new Set(a.map(q=>detour(s,q,e).v))
  assert.ok(lanes.size>1,'여울 하나로 몰리지 않는다')
  const b=createField(labSetup(cfg))
  for(let i=0;i<100;i++){stepField(s);stepField(b)}
  assert.equal(hashField(s),hashField(b))
})
