import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mapFor} from '../../src/field/map.ts'
test('본편 해자·목책 조합은 지원되는 실제 전장이다',()=>{
 const map=mapFor({edgeKind:'road',nodeKind:'town',tags:{palisade:true,moat:true},approach:'march',ambush:'none',water:false,field:true})
 assert.ok(map,'해자 설정이 null로 버려지면 안 된다')
 assert.ok(map.pieces.some(p=>(p.kind as string)==='moat'))
 assert.ok(map.pieces.some(p=>p.kind==='stake'))
})

import {fortMap,riverMap,groundAt} from '../../src/field/map.ts'
import {plainSetup} from '../../src/field/scenario.ts'
import {createField,stepField,bladeLine} from '../../src/field/sim.ts'
import {P} from '../../src/tune/params.ts'
import {G_BLOCK,G_DEEP,G_MUD,G_PLAIN,OP_BREACH,OP_MOVE,ORD_MOVE} from '../../src/field/types.ts'
import {fortGoal,objectiveTick,recoverCrossing,wallCover,defenseGoal} from '../../src/field/terrainTactics.ts'
import {hashField,snapshot} from '../../src/field/state.ts'
import {keepOnly} from './kit.ts'
const U=P.field.unit
function isolated(map=fortMap(1,true,true),kind='front'){
 const s=createField({...plainSetup(4,1200,false,map),mvp:true}),q=s.squads.find(q=>q.side===0&&q.grp===kind)!,e=s.squads.find(q=>q.side===1&&q.grp==='front')!
 keepOnly(s,[q,e]);Object.assign(e,{u:155*U,v:2*U,manual:1,goal:null});return {s,q,e}
}
test('양쪽 역할 모두 방어선이 맵 끝에 닿고 가운데 통로만 열린다 · 두 샛길은 얕은 목책 (12-15)',()=>{
 for(const side of [0,1] as const){const m=fortMap(side,true,true)
 assert.equal(m.defense?.side,side);assert.ok(m.pieces.filter(p=>p.kind==='stake').length>2)
 const trench=m.pieces.find(p=>p.kind==='moat')!,gate=m.pieces.find(p=>p.kind==='gate')!
 assert.equal(groundAt(m,trench.u0*U,trench.v0*U),G_DEEP)
 assert.notEqual(groundAt(m,trench.u0*U,(gate.v0+1)*U),G_DEEP)
 const f=m.fort!, trails=f.sidePasses!
 assert.equal(f.v0,0);assert.equal(f.v1,m.w);assert.equal(trails.length,2)
 for(let v=0;v<m.w;v++){
   const path=trails.some(([a,b])=>v>=a&&v<b), gateRow=v>=gate.v0&&v<gate.v1
   assert.equal(groundAt(m,gate.u0*U,v*U),G_BLOCK)
   assert.equal(m.pieces.some(p=>p.weak===true&&v>=p.v0&&v<p.v1),path,'샛길 칸만 얕은 목책')
   assert.equal(groundAt(m,trench.u0*U,v*U),path||gateRow?G_PLAIN:G_DEEP)
 }
 }
})
test('지정한 해자를 메우고 별도 이동 명령으로 열린 구간을 건넌다',()=>{
 const {s,q}=isolated(fortMap(1,false,true)),p=s.map.pieces.find(p=>p.kind==='moat')!
 const v=(p.v0+2)*U
 Object.assign(q,{u:(p.u0-2)*U,v})
 stepField(s,[{tick:s.tick,g:0,op:OP_BREACH,u:p.id,v:0}])
 for(let i=0;i<40*P.field.hz&&p.hp>0&&s.end===null;i++)stepField(s)
 assert.equal(p.hp,0);assert.equal(groundAt(s.map,p.u0*U,v),G_MUD)
 stepField(s,[{tick:s.tick,g:0,op:OP_MOVE,u:(p.u1+5)*U,v}])
 for(let i=0;i<20*P.field.hz&&q.u<(p.u1+2)*U&&s.end===null;i++)stepField(s)
 assert.ok(q.u>p.u1*U)
})
test('기병은 해자를 메우지 못하며 열린 통로나 방어진 끝으로 돌아간다',()=>{
 const {s,q}=isolated(fortMap(1,false,true),'horse'),p=s.map.pieces.find(p=>p.kind==='moat')!,hp=p.hp
 Object.assign(q,{u:(p.u0-2)*U,v:(p.v0+2)*U,manual:1,order:ORD_MOVE,goal:{u:(p.u1+5)*U,v:(p.v0+2)*U}})
 const goal=fortGoal(s,q,q.goal!);assert.notEqual(goal.v,q.v)
 for(let i=0;i<20*P.field.hz&&s.end===null;i++)stepField(s)
 assert.equal(p.hp,hp)
})
test('보병이 때린 목책 구간만 깨지고 그 칸이 열린다',()=>{
 const {s,q}=isolated(fortMap(1)),p=s.map.pieces.find(p=>p.kind==='stake')!,other=s.map.pieces.find(o=>o.kind==='stake'&&o.id!==p.id)!,hp=other.hp
 Object.assign(q,{u:(p.u0-2)*U,v:(p.v0+2)*U})
 stepField(s,[{tick:s.tick,g:0,op:OP_BREACH,u:p.id,v:0}])
 for(let i=0;i<90*P.field.hz&&p.hp>0&&s.end===null;i++)stepField(s)
 assert.equal(p.hp,0);assert.equal(other.hp,hp);assert.equal(groundAt(s.map,p.u0*U,(p.v0+2)*U),G_PLAIN)
})
test('목책 엄폐는 살아 있는 해당 구간에만 적용되며 완전 무적이 아니다',()=>{
 const shoot=(open:boolean)=>{
 const {s,q,e}=isolated(fortMap(1),'bows'),p=s.map.pieces.find(p=>p.kind==='stake')!
 Object.assign(q,{u:(p.u0-5)*U,v:(p.v0+2)*U,manual:1,goal:null});Object.assign(e,{u:(p.u1+3)*U,v:q.v,manual:1,goal:null})
 if(open){p.hp=0;for(let v=p.v0;v<p.v1;v++)s.map.cells[p.u0*s.map.w+v]=G_PLAIN}
 assert.equal(wallCover(s,q,e),!open)
 const hp=e.hp;stepField(s);return hp-e.hp
 };const covered=shoot(false),open=shoot(true);assert.ok(covered>0&&covered<open,JSON.stringify({covered,open}))
})
test('도하 자체로 사기를 깎지 않고 상륙 뒤 정돈 시간이 지나면 불이익이 끝난다',()=>{
 const {s,q}=isolated(riverMap(1)),r=s.map.river!,shock=q.shock
 q.u=(r.lo+1)*U;q.v=(r.fords[0]![0]+1)*U;q.ran=9999
 recoverCrossing(s);assert.equal(q.wet,P.field.riverRecoverSec*P.field.hz);assert.equal(q.ran,0)
 q.u=(r.hi+1)*U
 for(let i=0;i<P.field.riverRecoverSec*P.field.hz;i++)recoverCrossing(s)
 assert.equal(q.wet,0);assert.equal(q.shock,shock)
})
test('점령은 실제 진영 안 이동과 유지로 끝나며 수비 병력이 있으면 진행하지 않는다',()=>{
 const {s,q,e}=isolated(fortMap(1,false,false)),d=s.map.defense!
 Object.assign(q,{u:(d.u-12)*U,v:d.v*U,manual:1,order:ORD_MOVE,goal:{u:d.u*U,v:d.v*U}})
 for(let i=0;i<35*P.field.hz&&s.end===null;i++)stepField(s)
 assert.equal(s.end,'capture');assert.equal(s.winner,0)
 const b=isolated(fortMap(1,false,false));b.q.u=d.u*U;b.q.v=d.v*U;b.e.u=b.q.u;b.e.v=b.q.v
 for(let i=0;i<P.field.captureSec*P.field.hz+1;i++)objectiveTick(b.s)
 assert.equal(b.s.capture,0);assert.equal(b.s.end,null)
 assert.ok(e.men>0)
})
test('양쪽 수비 역할은 제한 시간이 끝나면 해당 편이 승리한다',()=>{
 for(const side of [0,1] as const){const s=createField(plainSetup(1,1200,false,fortMap(side)));s.tick=P.field.defenseLimitSec*P.field.hz;objectiveTick(s);assert.equal(s.winner,side);assert.equal(s.end,'held')}
})
test('도하 회복·점령·해자 상태는 해시와 분리된 읽기 사본에 들어간다',()=>{
 const s=createField(plainSetup(7,1200,false,fortMap(1,true,true,true))),before=hashField(s)
 s.capture=1;assert.notEqual(hashField(s),before)
 const h=hashField(s);s.squads[0]!.wet=1;assert.notEqual(hashField(s),h)
 const copy=snapshot(s);assert.notEqual(copy.map.defense,s.map.defense);assert.notEqual(copy.map.river?.fords,s.map.river?.fords)
 assert.ok(s.map.cells.includes(G_BLOCK))
})

test('메우지 않은 해자를 사이에 두고 칼날이 닿지 않는다',()=>{
 const m=fortMap(1,false,true),p=m.pieces.find(p=>p.kind==='moat')!
 const a={u:(p.u0-1)*U,v:(p.v0+1)*U},b={u:(p.u1+1)*U,v:a.v}
 assert.equal(bladeLine(m,a,b),false)
})

test('해자·목책 지형은 공수 역할을 바꾸면 정확히 반사된다',()=>{
 const a=fortMap(0,true,true,true),b=fortMap(1,true,true,true)
 for(let u=0;u<a.u;u++)for(let v=0;v<a.w;v++)assert.equal(a.cells[u*a.w+v],b.cells[(b.u-1-u)*b.w+v],`${u}:${v}`)
})

test('수비 기병 예비대는 기존 교전 거리 밖의 후방 침입에도 반응한다',()=>{
 const s=createField({...plainSetup(7,1200,true,fortMap(1)),mvp:true}),q=s.squads.find(q=>q.side===1&&q.grp==='horse')!,e=s.squads.find(q=>q.side===0&&q.grp==='horse')!
 keepOnly(s,[q,e]);Object.assign(e,{u:q.u+16*U,v:q.v,manual:1,goal:null});q.goal=null;q.target=-1
 stepField(s)
 assert.equal(q.target,e.id,'자리에 멈춘 예비대도 뒤로 돌아온 기병을 요격 대상으로 삼아야 한다')
})


test('수비 보병은 도하 전에는 물러나고 적이 물에 들어온 뒤 둑에서 요격한다',()=>{
 const s=createField({...plainSetup(7,1200,true,riverMap(1)),mvp:true}),r=s.map.river!,q=s.squads.find(q=>q.side===1&&q.grp==='front')!,e=s.squads.find(q=>q.side===0&&q.grp==='front')!
 keepOnly(s,[q,e]);e.u=(r.lo-3)*U;e.v=q.homeV
 const before=defenseGoal(s,q,e);assert.ok(before.u>r.hi*U)
 e.u=(r.lo+1)*U
 const crossing=defenseGoal(s,q,e);assert.ok(crossing.u<before.u);assert.ok(crossing.u>=r.hi*U)
})

test('수비 기병은 북쪽·남쪽 샛길로 오는 우회 병력을 미리 맞으러 간다',()=>{
 const s=createField({...plainSetup(7,1200,true,fortMap(1,true,true,true)),mvp:true}),f=s.map.fort!,q=s.squads.find(q=>q.side===1&&q.grp==='horse')!,e=s.squads.find(q=>q.side===0&&q.grp==='horse')!
 keepOnly(s,[q,e]);e.u=(f.wall-6)*U
 for(const [a,b] of f.sidePasses!){e.v=(a+b)*U/2
 const goal=defenseGoal(s,q,e);assert.ok(goal.u<q.homeU);assert.equal(goal.v,e.v)}
})

import {extendTerrain} from '../../src/field/viewTerrain.ts'
import {readField} from '../../src/field/viewRead.ts'

test('판 밖 확장 그림에서도 해자의 재질 경계는 지형과 같은 만큼 이동한다',()=>{
 const s=createField(plainSetup(1,1200,false,fortMap(1,true,true,true))),m=readField(s),x=extendTerrain(m),p=m.pieces.find(p=>p.kind==='moat')!,q=x.pieces.find(q=>q.id===p.id)!,pad=(x.mapW-m.mapW)/2
 assert.equal(q.v0,p.v0+pad);assert.equal(q.v1,p.v1+pad);assert.notEqual(q,p)
 assert.equal(s.map.pieces.find(q=>q.id===p.id)!.v0,p.v0)
})
