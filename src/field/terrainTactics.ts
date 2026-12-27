/** 도하·구간 돌파·방어 목표. 정수만 쓰며 실제 이동과 전투가 같은 지형을 읽는다. */
import {P} from '../tune/params.ts'
import {kindReach} from './bowRange.ts'
import {clamp,dist2,idiv} from './num.ts'
import {groundAt} from './map.ts'
import {G_BLOCK,G_PLAIN,G_FORD,G_RIVER,HERO_DIR,ORD_HOLD} from './types.ts'
import type {FieldState,Piece,Point,Squad} from './types.ts'

export const inWater=(s:FieldState,q:Point):boolean=>s.map.river!==undefined && [G_FORD,G_RIVER].includes(groundAt(s.map,q.u,q.v))

export function recoverCrossing(s:FieldState):void {
  if(!s.map.river)return
  for(const q of s.squads) {
    q.wet=inWater(s,q)?P.field.riverRecoverSec*P.field.hz:Math.max(0,(q.wet??0)-1)
    if(inWater(s,q)){q.ran=0;q.bonus=0}
  }
}

/** 목책은 실제로 사격선을 가로지르는 살아 있는 구간만 엄폐를 준다. */
export function wallCover(s:FieldState,a:Squad,b:Squad):boolean {
  if(!s.map.fort)return false
  const U=P.field.unit, f=s.map.camps[b.side].face
  return s.map.pieces.some(p=>{
    if(p.kind==='moat'||p.open||p.hp<=0||p.owner!==b.side)return false
    const x=idiv((p.u0+p.u1)*U,2)
    if((b.u-x)*f>=0||(a.u-x)*f<=0||a.u===b.u)return false
    const v=a.v+idiv((b.v-a.v)*(x-a.u),b.u-a.u)
    return v>=p.v0*U&&v<p.v1*U
  })
}

/** 길 위에서 살아 있는 구조물의 사각형을 실제로 통과하는지 본다. */
function crosses(start:Point,end:Point,p:Piece):boolean {
  const U=P.field.unit,lo=p.u0*U,hi=p.u1*U-1
  if(start.u===end.u||Math.max(start.u,end.u)<lo||Math.min(start.u,end.u)>hi)return false
  const at=(x:number)=>start.v+idiv((end.v-start.v)*(clamp(x,Math.min(start.u,end.u),Math.max(start.u,end.u))-start.u),end.u-start.u)
  const a=at(lo),b=at(hi)
  return Math.max(a,b)>=p.v0*U&&Math.min(a,b)<p.v1*U
}

/** 출성·복귀하는 수비대의 접근으로만 문을 열고, 문간에 사람이 있으면 닫지 않는다. */
export function updateFortGates(s:FieldState):void {
  if(!s.map.fort)return
  const U=P.field.unit
  for(const gate of s.map.pieces){
    if(gate.kind!=='gate'||gate.hp<=0)continue
    const lo=gate.u0*U,hi=gate.u1*U,top=gate.v0*U,bottom=gate.v1*U
    const needsOpen=(p:Point&{side:0|1},target:Point|null,steer=true)=>{
      if(p.v<top||p.v>=bottom||p.u<lo-2*U||p.u>=hi+2*U)return false
      if(gate.open&&p.u>=lo-idiv(U,2)&&p.u<hi+idiv(U,2))return true
      if(p.side!==gate.owner||target===null)return false
      return crosses(p,steer?passageGoal(s,p,target):target,gate)
    }
    const open=s.squads.some(q=>q.men>0&&needsOpen(q,q.sleep>0?null:q.goal))||s.heroes.some(h=>{
      if(h.stun>0)return false
      const dir=h.dash>0?h.dashDir:h.dir
      const vec=dir>=0?HERO_DIR[dir]:null
      const target=vec?{u:h.u+idiv(4*U*vec[0],1000),v:h.v+idiv(4*U*vec[1],1000)}:s.squads[h.foe]??h.goal
      return needsOpen(h,target,!vec)
    })
    if(open===Boolean(gate.open))continue
    gate.open=open
    for(let x=gate.u0;x<gate.u1;x++)for(let y=gate.v0;y<gate.v1;y++)s.map.cells[x*s.map.w+y]=open?G_PLAIN:G_BLOCK
  }
}

/** 보병은 공격 중인 구간을 돌파하고 나머지는 열린 구간으로 정렬해 통과한다. */
export function passageGoal(s:FieldState,q:Point&{side:0|1},goal:Point,breach=false):Point {
  const fort=s.map.fort,U=P.field.unit
  if(!fort||q.u===goal.u)return goal
  const f=goal.u>=q.u?1:-1
  const live=s.map.pieces.filter(p=>p.hp>0&&!(p.kind==='gate'&&(p.owner===q.side||p.open)))
  const p=live.filter(p=>crosses(q,goal,p)).sort((a,b)=>Math.abs(q.u-a.u0*U)-Math.abs(q.u-b.u0*U)||a.v0-b.v0)[0]
  if(!p)return goal
  if(breach&&q.side!==fort.side) {
    const v=clamp(q.v,p.v0*U+idiv(U,2),p.v1*U-idiv(U,2))
    // 먼저 옆줄을 맞춘다. 해자를 메우는 동안 실제 병력은 둑에 머문다.
    const near=f>0?p.u0*U-U:p.u1*U+U
    if(Math.abs(q.v-v)>U)return {u:near,v}
    return {u:f>0?p.u1*U+U:p.u0*U-U,v}
  }
  // 목적지로 가는 동안 만나는 모든 방어선을 관통하는 줄을 고른다.
  let v=q.v,best=Infinity
  const layers=live.filter(p=>Math.max(q.u,goal.u)>=p.u0*U&&Math.min(q.u,goal.u)<p.u1*U)
  const half=idiv(U,2)
  for(let row=0;row<s.map.w;row++) {
    const y=row*U+idiv(U,2)
    if(layers.some(p=>y+half>p.v0*U&&y-half<p.v1*U))continue
    const cost=2*Math.abs(q.v-y)+Math.abs(goal.v-y)
    if(cost<best){best=cost;v=y}
  }
  if(best===Infinity)return goal
  const lo=Math.min(...layers.map(p=>p.u0))*U,hi=Math.max(...layers.map(p=>p.u1))*U
  const near=f>0?lo-U:hi+U
  if((f>0?q.u<lo:q.u>=hi)&&Math.abs(q.v-v)>idiv(U,2))return {u:near,v}
  return {u:f>0?hi+U:lo-U,v}
}

export function fortGoal(s:FieldState,q:Squad,goal:Point):Point {
  return q.order===ORD_HOLD?goal:passageGoal(s,q,goal,q.grp==='front'&&q.flee===0&&!(s.mvp===1&&s.ai[q.side]===0))
}

const flankLane=(s:FieldState,v:number):boolean=>{
  const f=s.map.fort,U=P.field.unit
  return !!f&&(v<f.v0*U||v>=f.v1*U||!!f.sidePasses?.some(([a,b])=>v>=a*U&&v<b*U))
}

/** 수비 AI는 둑·목책 뒤에서 기다리다가 상륙/돌파한 적을 요격한다. 사람이 내린 명령은 바꾸지 않는다. */
export function defenseGoal(s:FieldState,q:Squad,goal:Point):Point {
  const d=s.map.defense,U=P.field.unit
  if(!d||d.side!==q.side||s.ai[q.side]!==1||q.manual===1||q.flee===1||q.foe>=0)return goal
  const f=s.map.camps[q.side].face
  const line=s.map.fort ? (s.map.fort.wall+(f<0?1:0))*U : s.map.river ? (f>0?s.map.river.lo:s.map.river.hi)*U : q.homeU
  const enemies=s.squads.filter(e=>e.side!==q.side&&e.men>0&&e.flee===0&&(e.u-line)*f<P.field.defenseReactCells*U)
  let e=enemies.sort((a,b)=>dist2(q.homeU,q.homeV,a.u,a.v)-dist2(q.homeU,q.homeV,b.u,b.v)||a.id-b.id)[0]
  if(q.grp==='horse'&&s.map.fort){
    e=enemies.filter(e=>e.grp==='horse'&&flankLane(s,e.v)).sort((a,b)=>Math.abs(q.homeV-a.v)-Math.abs(q.homeV-b.v)||a.v-b.v)[0]??e
  }
  // 성 안 수비 궁병은 접근을 기다리는 동안에도 성벽 뒤 사격선을 점유한다.
  const parapet = q.grp === 'bows' && s.map.fort ? {
    u:clamp(line - f * (idiv(q.bd, 2) + U), 0, s.map.u * U - 1), v:q.homeV,
  } : null
  if(!e)return parapet ?? {u:q.homeU,v:q.homeV}
  // 도하 전부터 둑에 붙어 화살을 맞지 않는다. 적 주력이 물에 들어오면 나가서 요격한다.
  if(q.grp==='front'&&s.map.river&&!s.map.fort&&!enemies.some(e=>inWater(s,e)||(e.u-line)*f<=0))return {u:clamp(q.homeU-f*P.field.bowsBackoffCells*U,0,s.map.u*U-1),v:q.homeV}
  if(q.grp==='bows'){
    // army가 잡은 근접 위협 회피를 강둑 배치가 덮어쓰지 않는다.
    const back=P.field.bowsBackoffCells*U
    const danger=enemies.filter(e=>e.grp!=='bows'&&dist2(q.u,q.v,e.u,e.v)<=back*back&&(!parapet||!wallCover(s,e,q))).sort((a,b)=>dist2(q.u,q.v,a.u,a.v)-dist2(q.u,q.v,b.u,b.v))[0]
    if(danger){
      const du=q.u-danger.u,dv=q.v-danger.v,len=Math.max(1,Math.abs(du),Math.abs(dv)),half=idiv(q.bw,2)
      return {u:clamp(q.u+idiv((du||-f)*back,len),0,s.map.u*U-1),v:clamp(q.v+idiv(dv*back,len),half,s.map.w*U-half-1)}
    }
    // 성도 강도 없는 들판은 지킬 선이 곧 제 자리다 — 거기서 사거리만큼 물러나면 적이 닿지 않는 곳에서 끝까지 한 발도 못 쏘았다 (비평 12-27 #2)
    if(!s.map.fort&&!s.map.river)return {u:q.homeU,v:q.homeV}
    return parapet ?? {u:Math.min(s.map.u*U-1,Math.max(0,line-f*(kindReach(q.kind,P.field.bowRangeCells*U)-P.field.bowStandoffCells*U))),v:q.homeV}
  }
  // 기병 예비대는 적이 건너기 전에는 맞은편으로 달려 나가지 않는다.
  if(q.grp==='horse'&&(e.u-line)*f>0){
    if(flankLane(s,e.v))return {u:line-f*idiv(q.bd,2),v:e.v}
    return {u:q.homeU,v:q.homeV}
  }
  return {u:f>0?Math.min(e.u,line-idiv(q.bd,2)):Math.max(e.u,line+idiv(q.bd,2)),v:e.v}
}

/** 멈춘 예비대도 감시한다. 이동 목표가 없다는 이유로 방어 반응이 생략되지 않는다. */
export function defenseTick(s:FieldState):void {
  const d=s.map.defense,U=P.field.unit
  if(!d||s.ai[d.side]!==1)return
  const f=s.map.camps[d.side].face,line=s.map.fort?(s.map.fort.wall+(f<0?1:0))*U:s.map.river?(f>0?s.map.river.lo:s.map.river.hi)*U:d.u*U
  const landed=s.squads.filter(e=>e.side!==d.side&&e.men>0&&e.flee===0&&(e.u-line)*f<=0)
  for(const q of s.squads){
    if(q.side!==d.side||q.manual===1||q.flee===1||q.foe>=0||q.men<=0)continue
    q.goal=defenseGoal(s,q,q.goal??{u:q.u,v:q.v})
    const e=q.grp==='bows'?undefined:landed.slice().sort((a,b)=>dist2(q.goal!.u,q.goal!.v,a.u,a.v)-dist2(q.goal!.u,q.goal!.v,b.u,b.v)||a.v-b.v)[0]
    q.target=e?.id??-1
  }
}

export type CaptureStatus = 'idle' | 'bows' | 'contested' | 'taking'

/** Read by both the battle tick and the HUD. Heroes and fleeing units cannot occupy the point. */
export function captureStatus(s: FieldState): CaptureStatus {
  const site = s.map.defense
  if (!site) return 'idle'
  const unit = P.field.unit, radius = P.field.captureCells * unit
  let melee = false, bows = false, defended = false
  for (const q of s.squads) {
    if (q.men <= 0 || q.flee || q.sleep > 0 || dist2(q.u,q.v,site.u*unit,site.v*unit) > radius*radius || inWater(s,q)) continue
    if (q.side === site.side) defended = true
    else if (q.grp === 'bows') bows = true
    else melee = true
  }
  if (melee) return defended ? 'contested' : 'taking'
  return bows ? 'bows' : 'idle'
}

export function objectiveTick(s:FieldState):void {
  const d=s.map.defense
  if(!d||s.end!==null)return
  s.capture = captureStatus(s) === 'taking' ? (s.capture ?? 0)+1 : Math.max(0,(s.capture ?? 0)-1)
  if(s.capture>=P.field.captureSec*P.field.hz){s.end='capture';s.winner=(1-d.side) as 0|1}
  else if(s.tick>=P.field.defenseLimitSec*P.field.hz){s.end='held';s.winner=d.side}
}


