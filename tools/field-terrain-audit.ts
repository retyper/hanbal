import {riverMap,fortMap} from '../src/field/map.ts'
import {mvpSetup} from '../src/field/scenario.ts'
import {createField,stepField,members} from '../src/field/sim.ts'
import {P} from '../src/tune/params.ts'
import type {FieldInput} from '../src/field/types.ts'
import {OP_MOVE,OP_ATTACK,OP_STANCE} from '../src/field/types.ts'
const count=Number(process.argv[2]??20),from=Number(process.argv[4]??1),runs=[];const U=P.field.unit
for(const map of (process.argv[3]&&process.argv[3]!=='all'?[process.argv[3]]:['river','stake','moat','fort','riverFort']))for(const role of ['attack','defend'])for(const tactic of role==='attack'?['front','tactical']:['hold','counter'])for(let seed=from;seed<from+count;seed++){
 const def=role==='attack'?1:0,m=map==='river'?riverMap(def):fortMap(def,map!=='moat',map!=='stake',map==='riverFort')
 const setup={...mvpSetup(seed,1200),map:m}
 const s=createField(setup),plans=([0,1,2,4] as const).map(g=>({g,stage:0,target:-1,ready:-1}));let crossed=0,waterTicks=0
 while(s.end===null){const inp:FieldInput[]=[]
 if(s.tick%P.field.hz===0)for(const p of plans){
  const qs=members(s,0,p.g).filter(q=>q.men>0&&q.flee===0);if(!qs.length)continue
  const u=qs.reduce((n,q)=>n+q.u,0)/qs.length,v=qs.reduce((n,q)=>n+q.v,0)/qs.length
  const foes=s.squads.filter(q=>q.side===1&&q.men>0&&q.flee===0);if(!foes.length)continue
  const attack=()=>{const targets=(p.g===2||p.g===4)&&tactic==='tactical'?foes.filter(q=>q.grp==='bows'):foes;const list=targets.length?targets:foes;list.sort((a,b)=>(a.u-u)**2+(a.v-v)**2-((b.u-u)**2+(b.v-v)**2));p.target=list[0]!.id;inp.push({tick:s.tick,g:p.g,op:OP_ATTACK,u:p.target,v:0})}
  if(role==='defend'){
   if(tactic==='counter') {const line=m.fort?m.fort.wall:m.river!.lo;const e=foes.filter(q=>q.u<(line-2)*U&&((p.g===2||p.g===4)?q.grp==='horse':true)).sort((a,b)=>Math.abs(a.v-v)-Math.abs(b.v-v))[0];if(e&&p.g!==1)inp.push({tick:s.tick,g:p.g,op:OP_ATTACK,u:e.id,v:0});else inp.push({tick:s.tick,g:p.g,op:OP_MOVE,u:qs.reduce((n,q)=>n+q.homeU,0)/qs.length|0,v:qs.reduce((n,q)=>n+q.homeV,0)/qs.length|0})}
   if(s.tick===0&&p.g===0)inp.push({tick:0,g:0,op:OP_STANCE,u:1,v:0})
   continue
  }
  if(tactic==='front'){if(p.target<0||!foes.some(q=>q.id===p.target))attack();continue}
  const horse=p.g===2||p.g===4,ford=m.river?.fords[p.g===2?0:p.g===4?2:1],lane=ford?(ford[0]+ford[1])/2*U:v
  if(p.stage===0){const near=m.river?m.river.lo-(p.g===1?8:3):m.fort!.wall-8;inp.push({tick:s.tick,g:p.g,op:OP_MOVE,u:near*U,v:lane});p.stage=1}
  if(p.stage===1&&(!m.river||u>(m.river.lo-6-(p.g===1?5:0))*U)){
   if(m.river&&p.g===0){if(p.ready<0)p.ready=s.tick;if(s.tick-p.ready<6*P.field.hz)continue}
   if(m.river&&p.g===1&&!s.squads.some(q=>q.side===0&&q.grp==='front'&&q.u>(m.river!.hi+2)*U))continue
   const vv=horse&&m.fort?(p.g===2?3:m.w-4)*U:lane
   const dest=m.fort?m.fort.wall+8:m.river!.hi+5
   inp.push({tick:s.tick,g:p.g,op:OP_MOVE,u:dest*U,v:vv});p.stage=2
  }
  const far=m.fort?m.fort.wall+4:m.river!.hi+2
  if(p.stage===2&&u>far*U){
   if(horse){inp.push({tick:s.tick,g:p.g,op:OP_MOVE,u:Math.min(m.u-3,m.camps[1].u+14)*U,v:(p.g===2?3:m.w-4)*U});p.stage=3}
   else{attack();p.stage=4}
  }
  if(p.stage===3&&u>(m.camps[1].u+10)*U){attack();p.stage=4}
  if(p.stage===4&&(p.target<0||!foes.some(q=>q.id===p.target)))attack()
 }
 stepField(s,inp)
 if(m.river){waterTicks+=s.squads.filter(q=>q.side===0&&q.u>=m.river!.lo*U&&q.u<m.river!.hi*U).length;crossed=Math.max(crossed,s.squads.filter(q=>q.side===0&&q.u>=m.river!.hi*U).length)}
 }
 runs.push({map,role,tactic,seed,winner:s.winner,sec:s.tick/P.field.hz,end:s.end,broken:s.map.pieces.filter(p=>p.hp===0&&p.kind!=='moat').length,filled:s.map.pieces.filter(p=>p.hp===0&&p.kind==='moat').length,crossed,waterTicks,men:s.squads.filter(q=>q.side===0).reduce((n,q)=>n+q.men,0)})
}
console.log(JSON.stringify(runs))





