/** 55 read-only continuous UV view. Raw part pixels are preserved; sim owns every socket/hazard. */
import {HAEBI_GIANT as G,HAEBI_FX as K,HAEBI_RUN as C} from '../tune/params.ts'
import {bossFeelNow,bossFeelLow,bossThud} from './boss-feel.ts'
import {raidGraphicsPref} from './surface.ts'
import type {Point,PartId,PartPose,ImugiPose,Shape} from './giant-core.ts'
import {IMUGI_ART,IMUGI_JET,IMUGI_EXTRA} from './imugi-art.ts'
import {drawGroundSteady,giantTell,type GroundSkin} from './tell-fill.ts'
import {RAID_BOSS_FEEL as BF} from '../tune/params.ts'
import {paintSkin,skinLine,skinRows,type SkinNode,type SkinTexture} from './imugi-skin.ts'
import {imugiPoseAt,imugiRevealing,type ImugiState,type ImugiFrame} from './imugi.ts'
export interface WorldRect {readonly left:number;readonly top:number;readonly right:number;readonly bottom:number}
export interface View {readonly bounds:WorldRect;readonly density:number}
export interface RibbonQuad {readonly from:PartId;readonly to:PartId;readonly world:readonly Point[];readonly uv:readonly Point[]}
export interface Ribbon {readonly quads:readonly RibbonQuad[];readonly overflow:boolean;readonly coarse?:boolean}
// Shared visual params; source pixel coordinates below are immutable asset metadata.
const {maxQuads:MAX_QUADS,perEdge:PER_EDGE,period:PERIOD}=G.view
const SX=263,SY=350,SW=608
/** 실제로 그리는 그림 가로 자리·폭 — 옆모습이면 왼쪽 반 (판정·뼈대와는 상관없는 그림 값) */
const SIDE=G.view.side.on,DX=SIDE?G.view.side.x:SX,DW=SIDE?G.view.side.w:SW
/** 옆모습 몸 띠 그림(body-side)의 규격. 무늬 한 주기(PERIOD 칸)가 그림 세로 한 장 — 몸 굵기 하나에 무늬가 나아가는 칸 수 FLOW 를 그 비율로 맞춰 이음매·늘어짐이 없게 */
const B=G.view.body,TW=B.size[0],TH=B.size[1],FLOW=SIDE?B.bodyW*PERIOD/TH:SW
/** 조각이 놓인 무늬 주기 번호 (머리 뒤가 0 · 등 깃 섞기용 · 그림 전용) */
const cycles=new WeakMap<RibbonQuad,number>()
const chain:readonly PartId[]=['neck-top','neck-mid','neck-base','root','body1','body2','body3','tail1','tail2','tail3']
const widths=G.view.widths
const widthScale=(p:PartPose|undefined)=>(p as (PartPose & {readonly widthScale?:number})|undefined)?.widthScale??1
const widthAt=(p:PartPose|undefined,i:number)=>widths[i]!*widthScale(p)
// MD55: a broken part bends and seals its move; its visible collapsed skin stays attached.
const shown=(p:PartPose|undefined):p is PartPose=>!!p&&p.alive&&p.visible
const point=(x:number,y:number):Point=>({x,y})
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function curve(a:Point,b:Point,c:Point,d:Point,t:number):Point {
 const q=(x:number,y:number,z:number,w:number)=>.5*(2*y+(-x+z)*t+(2*x-5*y+4*z-w)*t*t+(-x+3*y-3*z+w)*t*t*t)
 return point(q(a.x,b.x,c.x,d.x),q(a.y,b.y,c.y,d.y))
}
/** Same source and canonical start phase; bounded coarse strips keep a pathological actor visible.
 * In coarse mode repeated interior periods are intentionally compressed, never sampled outside the native UV rect. */
export function buildRibbon(pose:ImugiPose,density:number):Ribbon {
 const fine=fineRibbon(pose,density);if(!fine.overflow&&fine.quads.length)return fine
 const byId=new Map(pose.parts.map(p=>[p.id,p])),quads:RibbonQuad[]=[];let phase=0
 for(let i=0;i<chain.length-1;i++){
  const a=byId.get(chain[i]!),b=byId.get(chain[i+1]!);if(!a||!b)continue
  const pa=a.id==='root'?a.start:a.end,pb=b.id==='root'?b.start:b.end,dx=pb.x-pa.x,dy=pb.y-pa.y,length=Math.hypot(dx,dy),w0=widthAt(a,i),w1=widthAt(b,i+1),start=phase
  phase+=length*FLOW/((w0+w1)/2)
  if(!shown(a)||!shown(b)||!(a.parent===b.id||b.parent===a.id)||!Number.isFinite(length)||!length)continue
  const nx=dy/length,ny=-dx/length,y0=SY+((start%PERIOD)+PERIOD)%PERIOD,y1=Math.min(SY+PERIOD,y0+phase-start)
  quads.push({from:a.id,to:b.id,world:[point(pa.x-nx*w0/2,pa.y-ny*w0/2),point(pa.x+nx*w0/2,pa.y+ny*w0/2),point(pb.x+nx*w1/2,pb.y+ny*w1/2),point(pb.x-nx*w1/2,pb.y-ny*w1/2)],uv:[point(SX,y0),point(SX+SW,y0),point(SX+SW,y1),point(SX,y1)]})
 }
 return {quads,overflow:false,coarse:true}
}

const boundsCache=new WeakMap<ImugiPose,WorldRect|null>()
/** 카메라가 프레임마다 묻는다 — 자세 하나에 한 번만 센다 (자세는 얼린 값이라 같은 물건이면 같은 답). */
export function imugiVisualBounds(pose:ImugiPose):WorldRect|null {
 if(boundsCache.has(pose))return boundsCache.get(pose)!
 const b=visualBounds(pose,buildRibbon(pose,1));boundsCache.set(pose,b);return b
}
function visualBounds(pose:ImugiPose,mesh:Ribbon):WorldRect|null {
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,any=false
 const add=(x:number,y:number)=>{any=true;if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y}
 const linked=new Set<PartId>();for(const q of mesh.quads){linked.add(q.from);linked.add(q.to);for(const p of q.world)add(p.x,p.y)}
 const byId=new Map(pose.parts.map(p=>[p.id,p]))
 for(let i=0;i<chain.length;i++){const p=byId.get(chain[i]!);if(shown(p)&&!linked.has(p.id)){const x=(p.start.x+p.end.x)/2,y=(p.start.y+p.end.y)/2,w=widthAt(p,i),r=Math.max(w,PERIOD*w/SW)/2;add(x-r,y-r);add(x+r,y+r)}}
 for(const a of assets){const p=byId.get(a.id);if(shown(p)){const[x,y,w,h]=a.rect;for(const q of [point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h)]){const z=assetPoint(p,a,q);add(z.x,z.y)}}}
 if(!any){const p=byId.get('root');if(shown(p)){add(p.start.x-widths[3]!/2,p.start.y-widths[3]!/2);add(p.start.x+widths[3]!/2,p.start.y+widths[3]!/2)}}
 return any?{left,top,right,bottom}:null
}

const TAU=Math.PI*2,unit=(x:number)=>Math.max(0,Math.min(1,x))
const between=(a:ImugiFrame,b:ImugiFrame,k:number):ImugiFrame=>({...b,x:mix(a.x,b.x,k),y:mix(a.y,b.y,k),head:mix(a.head,b.head,k),jaw:mix(a.jaw,b.jaw,k),neckLength:mix(a.neckLength,b.neckLength,k),bodyLength:mix(a.bodyLength,b.bodyLength,k),neckWidth:mix(a.neckWidth,b.neckWidth,k),joints:a.joints.map((v,i)=>mix(v,b.joints[i]??0,k))})
/** 틀의 관절 차례에서 몸통 첫 마디 자리 (목 셋 다음 · imugi.ts MOTION_IDS) */
const BODY0=3,TAIL1=6
const MOTION_BODY:readonly PartId[]=['body1','body2','body3','tail1','tail2','tail3','tail-tip']
/** 몸통 첫 마디가 뿌리에서 뻗는 쉬는 각 (판 뼈대 값) */
const BODY_REST=G.pose.parts.find(p=>p[0]==='body1')![2]
const smooth=(x:number)=>{const k=unit(x);return k*k*(3-2*k)}
const clamp=(x:number,r:number)=>Math.max(-r,Math.min(r,x))
export type ImugiFade=Partial<Record<PartId,number>>
export interface ImugiLive {readonly pose:ImugiPose;readonly fade:ImugiFade|null}
const lives=new WeakMap<ImugiPose,ImugiLive>()
/**
 * 12-24 (형 「공격과 모션도 엄청 어색」) 그림용 자세 — 판 자세 틀(motion.current) 위에 몸놀림을 얹어 같은 뼈대로 다시 낸다.
 * 늘: 몸통~꼬리를 타고 내려가는 물결 · 목의 숨. 예고: 타격 반대쪽으로 점점 더 감고 끝에 떤다. 타격: 감은 것을 풀며 내지르고(돌진은 머리가 나간다 · 꼬리는 끝이 늦게 따라온다),
 * 맞힌 뒤: 지나쳤다 돌아오는 출렁임이 회복까지 잦아든다. 잠길 때: 마디가 툭 사라지지 않고 차례로 흐려진다.
 * 시계는 판 틱뿐이다 (멈춤·히트스톱이면 같은 자세 물건이 와서 그대로 멈춘다). 판정·예고 모양·시각은 판의 것 그대로 — 여기선 아무것도 적지 않는다.
 */
export function imugiLivePose(state:ImugiViewState,flash=0):ImugiLive {
 const sim=state.pose,m=state.motion,st=state.state
 if(!m||!st||state.timer===undefined||st==='dead'||!sim.parts.length)return{pose:sim,fade:null}
 const seen=lives.get(sim);if(seen)return seen
 const live=liveAt(state,flash,0);lives.set(sim,live);return live
}
/** 뿌리에서 몸통~꼬리 끝 마디 끝까지의 길이 (판 뼈대 값 · 끌려오는 몸의 굽힘을 거리로 나눈다) */
const DRAG_REACH:readonly number[]=(()=>{let d=0;return MOTION_BODY.map(id=>{const p=G.pose.parts.find(q=>q[0]===id)!;d+=id==='tail-tip'?Math.hypot(1060,605)*G.view.tipScale:p[3];return d})})()
/** 틀의 관절 차례에서 부위의 자리 (imugi.ts MOTION_IDS 와 같은 차례) */
const JOINT_OF:Partial<Record<PartId,number>>={'neck-base':0,'neck-mid':1,'neck-top':2,body1:3,body2:4,body3:5,tail1:6,tail2:7,tail3:8,'tail-tip':9}
/**
 * 그림 자세 하나. back<1 이면 타격 중의 「조금 전」 자세(잔상): 타격 진행 q 를 back 만큼 되돌린 틀 — 타격 중이 아니면 지금 자세와 같다.
 */
function liveAt(state:ImugiViewState,flash:number,behind:number):ImugiLive {
 const sim=state.pose,m=state.motion!,st=state.state!
 const g=state as ImugiState,A=G.anim,timer=state.timer!,t=sim.tick/A.tickHz
 const move=m.move,active=!!move&&!m.blocked,first=(state.attack?.sub??0)===0
 // 타격: 판은 준비→타격을 부드럽게(느리게 나가 느리게 닿게) 잇는다 — 그림은 같은 두 틀 사이를 갈수록 빠르게 (닿는 순간이 가장 빠르다 · 닿는 때 q=1 은 판과 같다)
 const striking=active&&first&&st==='strike',p=striking?unit(1-timer/G.strikeSeconds):0,q=striking?unit(p/G.motion.impactAt-behind):1
 const swing=striking&&move!=='emerge'?q:1
 const from=swing<1?between(m.prepared,m.impact,swing*swing):m.current,f:ImugiFrame={...from,joints:[...from.joints]}
 const gap=(i:number)=>(m.impact.joints[i]??0)-(m.prepared.joints[i]??0)
 const jaws=move==='jaw-dash'||move==='water-fan'
 /** 감기 k: 0 풀림 ~ 1 다 감김 */
 const wind=(k:number)=>{for(let i=0;i<f.joints.length;i++)f.joints[i]=f.joints[i]!-gap(i)*A.wind*k;if(jaws){f.x-=f.facing*A.pull*k;f.neckLength*=1-A.coil*k}}
 /** 맞힌 뒤 tau 초: 지나쳤다 돌아오는 출렁임 */
 const settle=(since:number)=>{
  // 닿은 순간 boss-feel 히트스톱만큼은 닿은 자세 그대로 (뚝) — 그 뒤에 출렁인다
  const tau=Math.max(0,since-BF.hit.stop.v),fall=Math.exp(-tau/A.settle),swing=fall*Math.sin(TAU*A.settleHz*tau),back=fall*Math.cos(TAU*A.settleHz*tau)
  for(let i=0;i<f.joints.length;i++)f.joints[i]=f.joints[i]!+gap(i)*A.over*swing
  if(move==='jaw-dash'){f.x+=f.facing*A.lunge*back;f.neckLength*=1+A.coil*back}
  if(move==='water-fan')f.x-=f.facing*A.kick*swing
  if(jaws){open=mix(A.jawShut,1,fall);snap=A.jawSnap*back}
 }
 // 턱 그림은 이가 없는 한 줄기라 벌리면 따로 논다 — 입을 쓰는 수(돌진·물뿜기)에서만 예고를 따라 벌어지고, 그 밖엔 판 값의 jawShut 몫만
 // calm = 물결·숨의 몫. 12-25: 상태가 바뀌는 틱에 1↔waveCoil 로 튀지 않게 calmEase 초에 걸쳐 섞는다 (꼬리 끝이 한 틱에 4~8px 튀었다)
 let calm=1,open:number=A.jawShut,snap=0
 if(active&&st==='body'){
  calm=mix(A.waveCoil,1,unit(timer/A.calmEase))
  // 12-25 끌려오는 몸: 뿌리가 옮겨 가는 동안 몸통~꼬리는 마디마다 늦게 출발해 같이 닿는다 — 옆으로 옮기면 뒤로 휘고, 앞뒤로 옮기면 늘었다 줄어든다 (통짜로 미끄러지지 않게)
  const dx=m.prepared.x-m.from.x,dy=m.prepared.y-m.from.y
  if(m.from.facing===m.prepared.facing&&Math.hypot(dx,dy)>A.dragMin){
   const k=unit(1-timer/(state.attack?.windup?.body??G.bodySeconds)),sk=smooth(k)
   const phi=(f.facing===1?0:Math.PI)+f.facing*BODY_REST,across=dx*Math.sin(phi)-dy*Math.cos(phi),along=dx*Math.cos(phi)+dy*Math.sin(phi)
   let before=0,lag=0
   for(let i=0;i<DRAG_REACH.length;i++){
    const late=A.dragLag*(i+1);lag=sk-smooth((k-late)/(1-late))
    const turn=clamp(A.drag*across*lag/(DRAG_REACH[i]!*f.bodyLength),A.dragMax)
    f.joints[BODY0+i]=(f.joints[BODY0+i]??0)+f.facing*(turn-before);before=turn
   }
   f.bodyLength*=1+A.dragStretch*lag*clamp(-along/A.dragRef,1)
  }
 }else if(active&&move!=='emerge'&&first&&(st==='hold'||st==='tell')){
  const w=state.attack?.windup,red=w?.red??G.moves[move!].tell,left=st==='hold'?timer+red:timer,u=unit(1-left/((w?.hold??0)+red))
  wind(u*u);if(jaws)open=mix(A.jawShut,1,u)
  if(move==='water-fan')f.neckWidth*=1+A.swell*(2*u-1)
  const shake=Math.sin(TAU*A.trembleHz*t)*A.tremble*unit(1-left/A.trembleLast)
  f.joints[0]=f.joints[0]!+shake;f.joints[1]=f.joints[1]!-shake;f.head+=shake
  calm=A.waveCoil
 }else if(active&&first&&(st==='hold'||st==='tell'))calm=A.waveCoil
 else if(striking){
  calm=A.waveCoil;if(jaws)open=1
  if(q<1){
   if(move!=='emerge')wind((1-q)*(1-q))
   if(move==='tail-sweep'){const lag=Math.sign(gap(TAIL1))*A.whip*Math.sin(Math.PI*q);f.joints[TAIL1+1]=f.joints[TAIL1+1]!-lag;f.joints[TAIL1+2]=f.joints[TAIL1+2]!-lag}
   if(move==='jaw-dash'){f.x+=f.facing*A.lunge*q;f.neckLength*=1+A.coil*q}
   if(jaws)snap=A.jawSnap*q
  }else settle((p-G.motion.impactAt)*G.strikeSeconds)
 }else if(active&&!first&&(st==='tell'||st==='strike')){
  // 12-25 2타(고리 파동) 예고: 몸이 1초 넘게 굳어 있었다 — 몸이 굽이치고 목이 떤다 (판 자세는 닿은 자세 그대로)
  const follow=G.moves['failed-rise'].followTell
  if(st==='tell'){
   calm=mix(A.waveCoil,A.followWave,unit((follow-timer)/A.calmEase))
   const shake=Math.sin(TAU*A.trembleHz*t)*A.tremble*unit(1-timer/follow)
   f.joints[0]=f.joints[0]!+shake;f.joints[1]=f.joints[1]!-shake;f.head+=shake
  }else calm=mix(A.followWave,A.waveCoil,unit(1-timer/G.strikeSeconds))
 }else if(active&&st==='recover'){settle((1-G.motion.impactAt)*G.strikeSeconds+m.recoverSeconds-timer);calm=mix(A.waveCoil,1,unit((m.recoverSeconds-timer)/A.calmEase))}
 else if(st==='roar'){
  // 12-25 막 전환 포효: 소리만 나고 몸은 그대로였다 — 목을 세우고 머리를 젖히고 입을 벌려 떤다
  const e=Math.sin(Math.PI*unit(1-timer/G.roarSeconds)),shake=Math.sin(TAU*A.trembleHz*t)*A.tremble*A.roarShake*e
  f.joints[0]=f.joints[0]!-A.roarRise*e+shake;f.joints[1]=f.joints[1]!-A.roarRise*A.roarNeck*e-shake;f.joints[2]=f.joints[2]!-A.roarRise*A.roarNeck*e
  f.head+=shake-A.roarHead*e;open=1;snap=A.roarJaw*e
 }
 f.jaw=f.jaw*open+snap
 // 12-25 맞은 마디가 움찔한다 (판의 맞음 번쩍 e.flash 가 남은 동안 · 다음 마디는 반대로 절반)
 if(flash>0&&state.lastHitPart){
  const k=A.hitKick*Math.min(1,flash/A.hitRef),j=JOINT_OF[state.lastHitPart]
  if(j===undefined)f.head+=k
  else{f.joints[j]=f.joints[j]!+k;if(j!==BODY0-1&&j+1<f.joints.length)f.joints[j+1]=f.joints[j+1]!-k*A.hitNext}
 }
 // 12-25 분노·막이 오르면 물결과 숨이 빨라진다 (분노는 HUD 빛깔뿐이었다)
 const pace=(g.enraged?A.rageWave:1)*(A.phaseWave[(g.phase??1)-1]??1)
 const phase=TAU*A.waveHz*pace*t
 for(let i=0;i<A.wave.length;i++)f.joints[BODY0+i]=(f.joints[BODY0+i]??0)+A.wave[i]!*calm*Math.sin(phase-i*A.wavePhase)
 const breath=Math.sin(TAU*A.breathHz*(g.enraged?A.rageBreath:1)*t)*A.breath*Math.min(1,calm)
 f.joints[0]=f.joints[0]!+breath;f.joints[1]=f.joints[1]!-2*breath;f.joints[2]=f.joints[2]!+breath
 let fade:ImugiFade|null=null
 if(f.submerged>0){
  const order=G.motion.submergeOrder,n=order.length,rising=imugiRevealing(g);fade={}
  for(let i=0;i<n;i++)fade[order[i]!]=unit((rising?1-f.submerged-(i+1)/n:(i+.5)/n-f.submerged)*n/A.sinkSpan)
 }
 return{pose:imugiPoseAt(g,f,sim.tick),fade}
}

const parentViews=new WeakMap<ReadonlyMap<string,HTMLImageElement>,ReturnType<typeof createImugiView>>()
export interface ImugiViewState {readonly pose:ImugiPose;readonly partHP:Readonly<Record<PartId,number>>;readonly partMax:Readonly<Record<PartId,number>>;readonly state?:ImugiState['state'];readonly timer?:number;readonly motion?:ImugiState['motion'];readonly attack?:ImugiState['attack'];readonly lastHitPart?:PartId;readonly phase?:number;readonly enraged?:boolean}
let leanAt=-9,leanMid=false
/** 잔상·물 고리를 끄는가 — 그래픽 낮음(판이 알려 준다)이거나 중간(.q-mid · 설정 mid). 중간은 leanCheck 초마다만 다시 읽는다. */
function lean():boolean {
 if(bossFeelLow())return true
 const now=bossFeelNow()
 if(now<leanAt||now-leanAt>=G.view.leanCheck){
  leanAt=now;leanMid=false
  if(typeof document!=='undefined'){
   try{leanMid=raidGraphicsPref()==='mid'||!!document.querySelector('.q-mid')||window.parent!==window&&!!window.parent.document.querySelector('.q-mid')}catch{/* 다른 출처의 틀 */}
  }
 }
 return leanMid
}
const GHOST_TAIL:ReadonlySet<PartId>=new Set<PartId>(['tail1','tail2','tail3','tail-tip']),GHOST_NECK:ReadonlySet<PartId>=new Set<PartId>(['neck-base','neck-mid','neck-top','head','jaw'])
/** 방금 맞은 마디의 기억 (그림 전용 · 보스의 부위 체력표마다) — 그 마디의 체력이 바뀐 때를 그리기 시계로 적는다 */
const hitSeen=new WeakMap<object,{part:PartId|undefined;hp:number;at:number}>()
/** flash = 판이 세운 맞음 번쩍의 남은 초 (Mob.flash) — 맞은 마디가 번쩍이고 움찔한다 */
export function drawImugiParent(ctx:CanvasRenderingContext2D,images:ReadonlyMap<string,HTMLImageElement>,state:ImugiViewState,view:View,flash=0):boolean {
 let renderer=parentViews.get(images);if(!renderer?.ready){renderer=createImugiView(images);parentViews.set(images,renderer)}
 const live=imugiLivePose(state,flash),last=state.lastHitPart,lit=flash>0&&last?C.flashAdd*Math.min(1,flash/G.anim.hitRef):0
 // 12-25 타격 잔상: 타격 진행을 되돌린 자세로 움직이는 마디만 옅게 먼저 (저사양은 없음 · 타격 동안만 = 수마다 0.2초 안팎)
 const m=state.motion,a=state.attack
 if(state.state==='strike'&&m?.move&&m.move!=='emerge'&&!m.blocked&&!(a?.sub)&&state.timer!==undefined&&!lean()){
  const raw=unit(1-state.timer/G.strikeSeconds)/G.motion.impactAt,T=G.view.ghost,parts=m.move==='tail-sweep'?GHOST_TAIL:GHOST_NECK,a0=ctx.globalAlpha
  for(let i=T.lags.length-1;i>=0;i--){
   if(raw<=0||raw-T.lags[i]!>=1)continue
   ctx.globalAlpha=a0*T.alphas[i]!;renderer.draw(ctx,liveAt(state,0,T.lags[i]!).pose,view,null,undefined,0,parts)
  }
  ctx.globalAlpha=a0
 }
 const drew=renderer.draw(ctx,live.pose,view,live.fade,lit>0?last:undefined,lit)
 // 12-25 물 튀김: 잠기거나 솟는 마디(짙기가 0~1 사이로 들어선 때부터) 자리에 한 번 (저사양은 없음)
 if(live.fade&&!lean()){
  const sheet=images.get(IMUGI_EXTRA.splash),order=G.motion.submergeOrder,now=bossFeelNow()
  if(sheet)for(let i=0;i<order.length;i+=G.view.splash.every){
   const id=order[i]!,k=live.fade[id],moving=k!==undefined&&k>0&&k<1
   let m=splashes.get(id);if(!m){m={at:-9,x:0,y:0,armed:true};splashes.set(id,m)}
   if(moving&&m.armed){const p=live.pose.parts.find(q=>q.id===id);if(p){const j=chain.indexOf(id);m.at=now;m.x=(p.start.x+p.end.x)/2;m.y=(p.start.y+p.end.y)/2+(j>=0?widthAt(p,j):G.pose.headRadii[1])*G.view.splash.drop;m.armed=false}}
   else if(!moving)m.armed=true
  }
 }
 // 걸린 물 튀김은 마디가 다 잠긴 뒤에도 끝까지 재생한다
 if(splashes.size&&!lean()){const sheet=images.get(IMUGI_EXTRA.splash),now=bossFeelNow();if(sheet)for(const m of splashes.values()){if(now<m.at)m.at=-9;splashAt(ctx,sheet,m.x,m.y,now-m.at)}}
 if(!drew)return false
 // 12-25 부위 체력 막대: 열두 개가 몸을 덮었다 — 방금 맞은 마디 하나만 partHpShow 초
 if(!last||last==='root')return true
 const hp=state.partHP[last],max=state.partMax[last],now=bossFeelNow()
 let seen=hitSeen.get(state.partHP);if(!seen){seen={part:last,hp,at:-9};hitSeen.set(state.partHP,seen)}
 if(seen.part!==last||seen.hp!==hp){seen.part=last;seen.hp=hp;seen.at=now}
 if(now<seen.at)seen.at=now
 const p=live.pose.parts.find(q=>q.id===last),v=G.view,[w,h,lift]=v.partHpOne
 if(!shown(p)||!(max>0&&hp>0&&hp<max)||now-seen.at>=v.partHpShow)return true
 const x=Math.max(view.bounds.left,Math.min(view.bounds.right-w,(p.start.x+p.end.x)/2-w/2)),y=Math.max(view.bounds.top,Math.min(view.bounds.bottom-h,Math.min(p.start.y,p.end.y)-widths[3]!/2-lift))
 const fill=ctx.fillStyle;ctx.fillStyle=K.foe.rimDark;ctx.fillRect(x-1,y-1,w+2,h+2);ctx.fillStyle=K.own.rim;ctx.fillRect(x,y,w*hp/max,h);ctx.fillStyle=fill
 return true
}

const TELL={progress:0,left:undefined as number|undefined,hit:false}
/** 붉은 예고의 차오름. 12-25: 2타(고리 파동) 예고는 1.0초(followTell)인데 첫 예고 길이로 나눠 41% 찬 채로 시작했다 — 2타는 제 길이로 센다 (판 값은 읽기만). */
export function imugiTell(g:Pick<ImugiState,'state'|'timer'|'attack'|'motion'>):{progress:number;left:number|undefined;hit:boolean} {
 if(g.state==='tell'&&g.attack?.sub){TELL.progress=unit(1-g.timer/G.moves['failed-rise'].followTell);TELL.left=g.timer;TELL.hit=false;return TELL}
 return giantTell(g)
}
/**
 * 12-25 땅 차례 (몸보다 먼저): 몸 밑 그림자 · 잠기거나 솟는 마디의 물 고리 · 솟구침 예고 끝의 부푸는 고리 — 그림자가 없어 몸이 땅에 붙지 않고 떠 보였다.
 * 그림자는 마디 타원을 길 하나에 실어 한 번만 칠한다. 고리는 저사양에서 그리지 않는다. 판은 읽기만.
 */
export function drawImugiGround(ctx:CanvasRenderingContext2D,state:ImugiViewState,flash=0):void {
 if(state.state==='dead'||state.state==='entry'&&!state.pose.parts.length)return
 const live=imugiLivePose(state,flash),S=G.view.shadow,R=G.view.ring,a0=ctx.globalAlpha,low=lean()
 ctx.fillStyle=S.color;ctx.beginPath();let any=false,mean=0,count=0
 for(let i=0;i<chain.length;i++){
  const p=live.pose.parts.find(q=>q.id===chain[i]);if(!shown(p))continue
  const k=live.fade?live.fade[p.id]??1:1;if(k<=0)continue
  mean+=k;count++
  const w=widthAt(p,i),x=p.id==='root'?p.start.x:(p.start.x+p.end.x)/2,y=(p.id==='root'?p.start.y:(p.start.y+p.end.y)/2)+w*S.drop,rx=w*S.rx*k+(p.id==='root'?0:Math.abs(p.end.x-p.start.x)/2),ry=w*S.ry*k
  ctx.moveTo(x+rx,y);ctx.ellipse(x,y,rx,ry,0,0,TAU);any=true
 }
 const head=live.pose.parts.find(q=>q.id==='head')
 if(shown(head)&&(live.fade?live.fade.head??1:1)>0){const w=G.pose.headRadii[0],x=(head.start.x+head.end.x)/2,y=Math.max(head.start.y,head.end.y)+w*S.drop;ctx.moveTo(x+w,y);ctx.ellipse(x,y,w,w*S.ry,0,0,TAU);any=true}
 if(any){ctx.globalAlpha=a0*S.alpha*(count?mean/count:1);ctx.fill()}
 ctx.globalAlpha=a0
 if(low)return
 const stroke=ctx.strokeStyle,width=ctx.lineWidth;ctx.strokeStyle=R.color;ctx.lineWidth=R.width
 // 잠기거나 솟는 마디: 짙기가 0~1 사이인 마디 자리에 고리 (짙기가 곧 나이)
 if(live.fade)for(const p of live.pose.parts){
  const k=live.fade[p.id];if(k===undefined||k<=0||k>=1||!p.visible)continue
  const r=R.r*(1+R.grow*(1-k));ctx.globalAlpha=a0*R.alpha*k;ctx.beginPath();ctx.ellipse((p.start.x+p.end.x)/2,(p.start.y+p.end.y)/2,r,r*R.squash,0,0,TAU);ctx.stroke()
 }
 // 솟구침 예고의 마지막 trembleLast 초: 착지 원 가운데서 물이 부푼다 (몸이 안 보이는 동안 「지금이다」의 근거)
 const a=state.attack,shape=a?.shapes[0]
 if(state.state==='tell'&&a?.move==='emerge'&&shape?.kind==='circle'&&state.timer!==undefined&&state.timer<G.anim.trembleLast){
  const u=1-state.timer/G.anim.trembleLast
  for(let i=0;i<2;i++){const v=unit(u*(1+R.emergeGap)-i*R.emergeGap);if(v<=0)continue;const r=shape.radius*mix(R.emergeFrom,R.emergeTo,v);ctx.globalAlpha=a0*R.emergeAlpha*u;ctx.beginPath();ctx.ellipse(shape.center.x,shape.center.y,r,r*R.emergeSquash,0,0,TAU);ctx.stroke()}
 }
 ctx.globalAlpha=a0;ctx.strokeStyle=stroke;ctx.lineWidth=width
}
/** 물 튀김 한 칸: age 초 지난 칸을 마디 자리에 (다 재생했으면 아무것도 안 그린다) */
function splash(ctx:CanvasRenderingContext2D,sheet:CanvasImageSource,p:PartPose,age:number):void {
 const i=chain.indexOf(p.id),w=i>=0?widthAt(p,i):G.pose.headRadii[1]
 splashAt(ctx,sheet,(p.start.x+p.end.x)/2,(p.start.y+p.end.y)/2+w*G.view.splash.drop,age)
}
function splashAt(ctx:CanvasRenderingContext2D,sheet:CanvasImageSource,x:number,y:number,age:number):void {
 const S=G.view.splash,frame=Math.floor(age*S.fps);if(!(age>=0)||frame>=S.frames)return
 const z=S.size/S.cell;ctx.drawImage(sheet,frame*S.cell,0,S.cell,S.cell,x-S.size/2,y-S.base*z,S.size,S.size)
}
/** 살아 있는 몸의 물 튀김 기억 (그림 전용 · 그리기 시계): 마디가 잠기거나 솟기 시작한 때와 자리. 한 번 재생하고, 그 마디가 다 잠기거나 다 솟은 뒤에야 다시 걸린다. */
const splashes=new Map<PartId,{at:number;x:number;y:number;armed:boolean}>()
const fallShims=new WeakMap<object,ImugiState>()
/**
 * 12-25 쓰러짐 (형 「AI슬롭」 · 600px 몸이 한 프레임에 사라지고 80px 먼지 한 번이었다) — 이긴 막 내림 동안 그림만.
 * 판의 죽은 자세(모든 마디 안 보임 · 판정 없음)는 그대로 두고, 마지막 자세 틀(motion.current)에서 읽기 전용으로 다시 세워 그린다:
 * 뚝(흰 번쩍으로 멈춤) → 팡(목이 꺾여 떨어져 땅을 침) → 꼬리부터 머리 차례로 잠김. elapsed = 막 내림이 흐른 초.
 */
export function drawImugiFall(ctx:CanvasRenderingContext2D,images:ReadonlyMap<string,HTMLImageElement>,state:ImugiViewState,elapsed:number,view:View):boolean {
 const m=state.motion,F=G.anim.fall,total=F.flash+F.drop+F.sink
 if(!m||!(elapsed>=0)||elapsed>=total)return false
 let renderer=parentViews.get(images);if(!renderer?.ready){renderer=createImugiView(images);parentViews.set(images,renderer)}
 if(!renderer.ready)return false
 // 살아 있는 것으로 자세를 내는 읽기 전용 사본 (판 상태 g 는 죽은 채 그대로)
 let g=fallShims.get(state);if(!g){g={...(state as ImugiState),state:'recover'};fallShims.set(state,g)}
 const f0=m.current,f:ImugiFrame={...f0,joints:[...f0.joints],submerged:0}
 const d=unit((elapsed-F.flash)/F.drop),fall=d*d,rest=G.motion.rest
 for(let i=0;i<f.joints.length;i++)f.joints[i]=mix(f0.joints[i]??0,(i<BODY0?F.neck[i]:rest[i])??0,fall)
 f.head=mix(f0.head,F.head,fall);f.jaw=mix(f0.jaw*G.anim.jawShut,F.jaw,fall)
 const pose=imugiPoseAt(g,f,state.pose.tick),head=pose.parts.find(p=>p.id==='head')
 if(d>=1&&head)bossThud(state,head.end.x,head.end.y)
 // 잠김: 꼬리 끝부터 머리까지 (잠기는 차례를 거꾸로)
 const order=G.motion.submergeOrder,n=order.length,span=G.anim.sinkSpan,s=unit((elapsed-F.flash-F.drop)/F.sink)*(n+span)
 let fade:ImugiFade|null=null
 if(s>0){fade={};for(let i=0;i<n;i++)fade[order[n-1-i]!]=unit(1-(s-i)/span)}
 const white=elapsed<F.flash?F.white:F.white*unit(1-(elapsed-F.flash)/F.whiteFade)
 const drew=renderer.draw(ctx,pose,view,fade,white>0?'all':undefined,white,undefined,d>=1)
 if(s>0&&!lean()){
  // 잠기는 마디마다 물 튀김 한 번 (마디가 잠기기 시작한 때부터 센 시간)
  const sheet=images.get(IMUGI_EXTRA.splash)
  if(sheet)for(let i=0;i<n;i+=G.view.splash.every){const p=pose.parts.find(q=>q.id===order[n-1-i]);if(p)splash(ctx,sheet,p,(s-i)/(n+span)*F.sink)}
  const a0=ctx.globalAlpha,stroke=ctx.strokeStyle,width=ctx.lineWidth
  ctx.strokeStyle=F.ringColor;ctx.lineWidth=F.ringWidth
  for(let i=0;i<n;i++){
   const age=(s-i)/F.ringParts;if(age<=0||age>=1)continue
   const p=pose.parts.find(q=>q.id===order[n-1-i]);if(!p)continue
   const r=F.ringR*(F.ringFrom+age);ctx.globalAlpha=a0*F.ringAlpha*(1-age);ctx.beginPath();ctx.ellipse((p.start.x+p.end.x)/2,(p.start.y+p.end.y)/2,r,r*F.ringSquash,0,0,TAU);ctx.stroke()
  }
  ctx.globalAlpha=a0;ctx.strokeStyle=stroke;ctx.lineWidth=width
 }
 return drew
}

/** Render exactly the frozen sim geometry; no attack-specific guessed radii or renderer clock.
 * 12-01 낮 (형 「땅바닥 피격지역 너무 허접」): 늘 서 있는 환경 위험에도 땅의 결 — 모양 안 자국 · 안쪽 빛 · 테 위 낱 알 (tell-fill drawGroundSteady · skin 보스마다) · 테 밑 어두운 줄. 칠·테는 그대로. */
export function drawImugiThreats(ctx:CanvasRenderingContext2D,shapes:readonly Shape[],skin:GroundSkin='earth'):void {
 const TAU=Math.PI*2,GR=BF.ground
 const paint=(s:Shape):void=>{
  if(s.kind==='union'){for(const child of s.shapes)paint(child);return}
  drawGroundSteady(ctx,s,skin)
  ctx.beginPath()
  if(s.kind==='ellipse')ctx.ellipse(s.center.x,s.center.y,s.rx,s.ry,s.angle,0,TAU)
  else if(s.kind==='circle')ctx.arc(s.center.x,s.center.y,s.radius,0,TAU)
  else if(s.kind==='box'){
   const c=Math.cos(s.angle),t=Math.sin(s.angle)
   for(const [i,q]of [[-s.halfX,-s.halfY],[s.halfX,-s.halfY],[s.halfX,s.halfY],[-s.halfX,s.halfY]].entries()){const x=s.center.x+c*q[0]!-t*q[1]!,y=s.center.y+t*q[0]!+c*q[1]!;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)}ctx.closePath()
  }else if(s.kind==='diskCap'){
   if(s.radius===0)return
   const half=Math.acos(Math.max(-1,Math.min(1,s.minAlong/s.radius)));ctx.arc(s.center.x,s.center.y,s.radius,s.angle-half,s.angle+half);ctx.closePath()
  }
  else if(s.kind==='capsule'||s.kind==='line'){
   const r=s.kind==='line'?s.width/2:s.radius,a=Math.atan2(s.to.y-s.from.y,s.to.x-s.from.x),nx=-Math.sin(a)*r,ny=Math.cos(a)*r
   ctx.moveTo(s.from.x+nx,s.from.y+ny);ctx.lineTo(s.to.x+nx,s.to.y+ny);ctx.arc(s.to.x,s.to.y,r,a+Math.PI/2,a-Math.PI/2,true);ctx.lineTo(s.from.x-nx,s.from.y-ny);ctx.arc(s.from.x,s.from.y,r,a-Math.PI/2,a+Math.PI/2,true);ctx.closePath()
  }else{
   const inner=s.kind==='cone'?0:s.inner,outer=s.kind==='cone'?s.radius:s.outer,start=s.kind==='annulus'?0:s.angle-s.halfAngle,end=s.kind==='annulus'?TAU:s.angle+s.halfAngle
   ctx.moveTo(s.center.x+Math.cos(start)*outer,s.center.y+Math.sin(start)*outer);ctx.arc(s.center.x,s.center.y,outer,start,end)
   if(inner){ctx.lineTo(s.center.x+Math.cos(end)*inner,s.center.y+Math.sin(end)*inner);ctx.arc(s.center.x,s.center.y,inner,end,start,true)}else ctx.lineTo(s.center.x,s.center.y)
   ctx.closePath()
  }
  ctx.save();ctx.globalAlpha*=K.foe.fillAlpha*GR.steadyFill.v;ctx.fillStyle=K.foe.line;ctx.fill('evenodd');ctx.restore()
  if(GR.under.v>0){ctx.save();ctx.globalAlpha*=GR.underAlpha.v;ctx.strokeStyle=GR.underColor;ctx.lineWidth=K.foe.rimWidth+GR.under.v*2;ctx.stroke();ctx.restore()}
  ctx.strokeStyle=K.foe.line;ctx.lineWidth=K.foe.rimWidth;ctx.stroke()
 }
 ctx.save();try{for(const s of shapes)paint(s)}finally{ctx.restore()}
}
/** Pure bounded visual mesh, never authoritative collision/hazard geometry. */
function fineRibbon(pose:ImugiPose,density:number):Ribbon {
 const map=new Map(pose.parts.map(p=>[p.id,p])),nodes=chain.map(id=>map.get(id))
 if(nodes.some(p=>!p))return {quads:[],overflow:false}
 const pos=nodes.map(p=>p!.id==='root'?p!.start:p!.end)
 if(pos.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return {quads:[],overflow:true}
 const eligible=nodes.slice(0,-1).map((a,i)=>{const b=nodes[i+1]!;return shown(a)&&shown(b)&&(a.parent===b.id||b.parent===a.id)})
 const quads:RibbonQuad[]=[];let phase=0
 const lod=Number.isFinite(density)?Math.max(G.view.densityMin,Math.min(G.view.densityMax,density)):1
 for(let i=0;i<pos.length-1;i++) {
  const p0=pos[Math.max(0,i-1)]!,p1=pos[i]!,p2=pos[i+1]!,p3=pos[Math.min(pos.length-1,i+2)]!
  const sample=(t:number,render=false)=>curve(render&&!eligible[i-1]?p1:p0,p1,p2,render&&!eligible[i+1]?p2:p3,t)
  const width=(t:number)=>mix(widthAt(nodes[i],i),widthAt(nodes[i+1],i+1),t*t*(3-2*t))
  // Canonical phase ignores damage, visibility and LOD; do not reset after a broken interval.
  const phases=[phase];let last=p1,length=0
  for(let k=1;k<=PER_EDGE;k++){const t=k/PER_EDGE,p=sample(t),ds=Math.hypot(p.x-last.x,p.y-last.y);length+=ds;phase+=ds*FLOW/((width(t)+width((k-1)/PER_EDGE))/2);phases.push(phase);last=p}
  if(!eligible[i])continue
  const vAt=(t:number)=>{const k=Math.min(PER_EDGE-1,Math.floor(t*PER_EDGE));return mix(phases[k]!,phases[k+1]!,t*PER_EDGE-k)}
  const edge=(t:number):readonly Point[]=>{const p=sample(t,true),a=sample(Math.max(0,t-.001),true),b=sample(Math.min(1,t+.001),true),dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy)||1,w=width(t)/2;return [point(p.x-dy/n*w,p.y+dx/n*w),point(p.x+dy/n*w,p.y-dx/n*w)]}
  const count=Math.max(1,Math.min(PER_EDGE,Math.ceil(length*lod/G.view.screenStep)))
  for(let k=0;k<count;k++){
   const ta=k/count,tb=(k+1)/count,va=vAt(ta),vb=vAt(tb)
   if(vb-va>PERIOD*MAX_QUADS)return {quads:[],overflow:true}
   const splits=[{t:ta,v:va}]
   for(let v=(Math.floor(va/PERIOD)+1)*PERIOD;v<vb-1e-7;v+=PERIOD)splits.push({t:mix(ta,tb,(v-va)/(vb-va)),v})
   splits.push({t:tb,v:vb})
   for(let j=0;j<splits.length-1;j++){
    if(quads.length>=MAX_QUADS)return {quads:[],overflow:true}
    const a=splits[j]!,b=splits[j+1]!,period=Math.floor((a.v+1e-7)/PERIOD),y0=SY+Math.max(0,Math.min(PERIOD,a.v-period*PERIOD)),y1=SY+Math.max(0,Math.min(PERIOD,b.v-period*PERIOD)),aa=edge(a.t),bb=edge(b.t)
    const quad:RibbonQuad={from:chain[i]!,to:chain[i+1]!,world:[aa[0]!,aa[1]!,bb[1]!,bb[0]!],uv:[point(SX,y0),point(SX+SW,y0),point(SX+SW,y1),point(SX,y1)]}
    quads.push(quad);cycles.set(quad,period)
   }
  }
 }
 return {quads,overflow:false}
}
type NativeKey='head-upper'|'jaw-lower'|'neck-segment'|'tail-tip'
const assets:readonly {id:PartId;key:NativeKey;pivot:Point;scale:number;basis:number;rect:readonly [number,number,number,number]}[]=[
 {id:'tail-tip',key:'tail-tip',pivot:point(350,270),scale:G.view.tipScale,basis:-Math.atan2(605,1060),rect:[87,62,1362,898]},
 {id:'jaw',key:'jaw-lower',pivot:point(470,330),scale:G.view.jawScale,basis:0,rect:[416,238,970,441]}, // 12-24 이·혀가 달린 턱(혀끝이 앞으로 28 더)
 {id:'head',key:'head-upper',pivot:point(525,575),scale:G.view.headScale,basis:0,rect:[258,158,1041,697]},
]
function assetPoint(p:PartPose,a:typeof assets[number],q:Point):Point {const bc=Math.cos(a.basis),bs=Math.sin(a.basis),qx=q.x-a.pivot.x,qy=q.y-a.pivot.y,x=(bc*qx-bs*qy)*a.scale,y=(bs*qx+bc*qy)*a.scale*(p.mirrorY??1),c=Math.cos(p.angle),s=Math.sin(p.angle);return point(p.start.x+c*x-s*y,p.start.y+s*x+c*y)}
const intersects=(a:WorldRect,b:WorldRect)=>a.right>=b.left&&a.left<=b.right&&a.bottom>=b.top&&a.top<=b.bottom
const TINY=1e-6
/**
 * 몸 띠 한 조각 — 그림의 한 가로 띠를 평행사변형으로 눕힌다 (12-24 렉: 예전엔 조각마다 삼각형 둘을 clip 으로 오려 원본 통짜를 두 번 그렸다 = 프레임마다 clip 190번).
 * 오리지 않고 원본의 그 띠만 한 번 그린다. 굽은 바깥쪽 틈은 다음 조각 쪽으로 seam 만큼 겹쳐 가린다.
 */
function strip(ctx:CanvasRenderingContext2D,image:CanvasImageSource,q:RibbonQuad,base:DOMMatrix|undefined,bake:Bake|null=null):void {
 const w=q.world,y0=q.uv[0]!.y,h=q.uv[3]!.y-y0
 const ux=w[1]!.x-w[0]!.x,uy=w[1]!.y-w[0]!.y,vx=(w[3]!.x-w[0]!.x+w[2]!.x-w[1]!.x)/2,vy=(w[3]!.y-w[0]!.y+w[2]!.y-w[1]!.y)/2,length=Math.hypot(vx,vy)
 if(!(h>TINY)||!(length>TINY)||!(Math.abs(ux*vy-uy*vx)>TINY))return
 if(base)ctx.setTransform(base);else ctx.save()
 // 옆모습: 그림의 왼쪽(깃 비늘)이 늘 등 쪽(위)에 오게 — 몸이 오른쪽으로 뻗는 조각은 가로를 뒤집는다
 if(SIDE&&vx>0)ctx.transform(-ux/DW,-uy/DW,vx/h,vy/h,w[1]!.x,w[1]!.y)
 else ctx.transform(ux/DW,uy/DW,vx/h,vy/h,w[0]!.x,w[0]!.y)
 if(bake)ctx.drawImage(bake.canvas,0,(y0-SY)*bake.ky,bake.width,h*bake.ky,0,0,DW,h*(1+G.view.seam/length))
 else ctx.drawImage(image,DX,y0,DW,h,0,0,DW,h*(1+G.view.seam/length))
 if(!base)ctx.restore()
}
interface Bake {readonly canvas:CanvasImageSource;readonly width:number;readonly ky:number}
/**
 * 12-25 옆모습 몸 띠 한 조각 (body-side / body-fin). 그림 왼쪽(등)이 늘 위로 오게 뒤집고, 몸 폭(bodyW)을 조각 폭에 맞춘 채 그림 가로 전부를 그린다(등 깃이 몸 밖으로 삐져나온다).
 * 평행사변형의 두 축을 조각의 앞·뒤 모서리 평균으로 잡아 가운데에 놓는다 — 한쪽 모서리에 맞추면 크게 꺾이는 관절에서 반대쪽 모서리가 삼각으로 삐져나왔다.
 */
function sideStrip(ctx:CanvasRenderingContext2D,image:CanvasImageSource,q:RibbonQuad,base:DOMMatrix|undefined,k:number):void {
 const w=q.world,y0=q.uv[0]!.y-SY,h=q.uv[3]!.y-SY-y0
 const ux=(w[1]!.x-w[0]!.x+w[2]!.x-w[3]!.x)/2,uy=(w[1]!.y-w[0]!.y+w[2]!.y-w[3]!.y)/2,vx=(w[3]!.x-w[0]!.x+w[2]!.x-w[1]!.x)/2,vy=(w[3]!.y-w[0]!.y+w[2]!.y-w[1]!.y)/2,length=Math.hypot(vx,vy)
 if(!(h>TINY)||!(length>TINY)||!(Math.abs(ux*vy-uy*vx)>TINY))return
 const ox=(w[0]!.x+w[1]!.x+w[2]!.x+w[3]!.x)/4-ux/2-vx/2,oy=(w[0]!.y+w[1]!.y+w[2]!.y+w[3]!.y)/4-uy/2-vy/2,W=B.bodyW
 if(base)ctx.setTransform(base);else ctx.save()
 if(vx>0)ctx.transform(-ux/W,-uy/W,vx/h,vy/h,ox+ux,oy+uy)
 else ctx.transform(ux/W,uy/W,vx/h,vy/h,ox,oy)
 // 굽은 조각은 바깥쪽 모서리가 가운데보다 길다 — 앞·뒤 모서리가 벌어진 만큼(굵기 절반 × 꺾인 각) 앞뒤로 늘려 바깥쪽 틈을 메운다
 const ax=w[1]!.x-w[0]!.x,ay=w[1]!.y-w[0]!.y,bx=w[2]!.x-w[3]!.x,by=w[2]!.y-w[3]!.y,la=Math.hypot(ax,ay),lb=Math.hypot(bx,by)
 const fan=la>TINY&&lb>TINY?Math.min(length*B.fanMax,Math.abs(ax*by-ay*bx)/(la*lb)*Math.hypot(ux,uy)/2*B.fan):0
 const ky=TH/PERIOD*k
 ctx.drawImage(image,0,y0*ky,TW*k,h*ky,-B.bodyX,-h*fan/2/length,TW,h*(1+(G.view.seam+fan)/length))
 if(!base)ctx.restore()
}
/** 옆모습 몸 띠를 처음 한 번 줄여 굽는다 (몸 폭이 body.bake px). 못 구우면 원본 그대로(k=1). */
function bakeSide(image:CanvasImageSource):{image:CanvasImageSource;k:number} {
 const k=B.bake/B.bodyW;if(!(k>0)||k>=1||typeof document==='undefined')return{image,k:1}
 try{
  const canvas=document.createElement('canvas');canvas.width=Math.round(TW*k);canvas.height=Math.round(TH*k)
  const c=canvas.getContext('2d');if(!c)return{image,k:1}
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(image,0,0,TW,TH,0,0,canvas.width,canvas.height)
  return{image:canvas,k:canvas.height/TH}
 }catch{return{image,k:1}}
}
/** 구운 몸 그림의 화소 (가죽 한 장을 칠할 때 읽는다). 못 읽으면 null — 옛 조각 길로 */
function pixelsOf(s:{image:CanvasImageSource}):SkinTexture|null {
 try{const c=s.image as HTMLCanvasElement,g=c.getContext?.('2d');return g?{data:g.getImageData(0,0,c.width,c.height).data,width:c.width,height:c.height}:null}catch{return null}
}
/** 가죽을 칠하는 그림판 하나 (자세가 바뀔 때만 다시 칠한다 · 커지기만 한다) */
let hide:{canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;image:ImageData;px:Uint32Array}|null=null
function hideFor(w:number,h:number):NonNullable<typeof hide>|null {
 if(hide&&hide.canvas.width>=w&&hide.canvas.height>=h)return hide
 const canvas=document.createElement('canvas');canvas.width=Math.max(hide?.canvas.width??0,Math.ceil(w/64)*64);canvas.height=Math.max(hide?.canvas.height??0,Math.ceil(h/64)*64)
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null
 const image=ctx.createImageData(canvas.width,canvas.height);return hide={canvas,ctx,image,px:new Uint32Array(image.data.buffer)}
}
/** 몸 전체를 한 장으로 그린다. 마디가 잠겨 끊기면 이어진 토막마다. 그렸으면 true */
function drawHide(ctx:CanvasRenderingContext2D,pose:ImugiPose,pick:(period:number)=>SkinTexture,dim:(id:PartId)=>number,lit:PartId|'all'|undefined,litAlpha:number):boolean {
 const byId=new Map(pose.parts.map(p=>[p.id,p])),runs:SkinNode[][]=[];let run:SkinNode[]=[],before:PartPose|undefined
 const pos=(p:PartPose)=>p.id==='root'?p.start:p.end
 const parts=chain.map(id=>byId.get(id))
 for(let i=0;i<chain.length;i++){
  const p=parts[i],joined=shown(p)&&shown(before)&&(p.parent===before.id||before.parent===p.id)
  if(!joined&&run.length){runs.push(run);run=[]}
  before=p
  if(!shown(p))continue
  const node=(q:Point,w:number,f:PartPose):SkinNode=>({x:q.x,y:q.y,w,alpha:dim(f.id),lit:lit==='all'||lit===f.id?litAlpha:0})
  if(joined){
   // 앞 마디에서 이 마디까지 매끈한 곡선으로
   const a=parts[i-1]!,p1=pos(a),p2=pos(p),z=parts[i-2],n=parts[i+1],p0=shown(z)?pos(z):p1,p3=shown(n)?pos(n):p2,w0=widthAt(a,i-1),w1=widthAt(p,i)
   for(let k=1;k<PER_EDGE;k++){const t=k/PER_EDGE,e=t*t*(3-2*t),x=node(p1,w0,a),y=node(p2,w1,p),c=curve(p0,p1,p2,p3,t);run.push({x:c.x,y:c.y,w:mix(w0,w1,e),alpha:mix(x.alpha,y.alpha,t),lit:mix(x.lit,y.lit,t)})}
  }
  run.push(node(pos(p),widthAt(p,i),p))
 }
 if(run.length)runs.push(run)
 const flip=(byId.get('head')?.mirrorY??1)<0,meshes=runs.filter(r=>r.length>1).map(r=>skinRows(skinLine(r),flip))
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
 for(const rows of meshes)for(const r of rows)for(const q of [r.l,r.r]){left=Math.min(left,q.x);right=Math.max(right,q.x);top=Math.min(top,q.y);bottom=Math.max(bottom,q.y)}
 if(!(right>left)||!(bottom>top))return false
 left=Math.floor(left)-1;top=Math.floor(top)-1
 const w=Math.ceil(right)-left+2,h=Math.ceil(bottom)-top+2,board=hideFor(w,h);if(!board)return false
 const stride=board.canvas.width;board.px.fill(0,0,stride*h)
 for(const rows of meshes)paintSkin(board.px,stride,h,left,top,rows,pick)
 board.ctx.putImageData(board.image,0,0,0,0,w,h)
 ctx.drawImage(board.canvas,0,0,w,h,left,top,w,h)
 return true
}
/** 몸 띠 한 주기를 skinBake 폭으로 한 번 줄여 굽는다 (브라우저에서만 · 원본 그림은 그대로). 못 구우면 null — 원본에서 바로 그린다. */
function bakeSkin(image:CanvasImageSource):Bake|null {
 const width=Math.round(G.view.skinBake*DW/SW);if(!(width>0)||typeof document==='undefined')return null
 try{
  const canvas=document.createElement('canvas'),height=Math.max(1,Math.round(PERIOD*width/DW));canvas.width=width;canvas.height=height
  const c=canvas.getContext('2d');if(!c)return null
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(image,DX,SY,DW,PERIOD,0,0,width,height)
  return{canvas,width,ky:height/PERIOD}
 }catch{return null}
}
/** Already decoded originals supplied by caller. No network/DOM/RNG/local clock. One call per parent. */
export function createImugiView(images:ReadonlyMap<string,CanvasImageSource>) {
 const sources=new Map<NativeKey,CanvasImageSource>()
 for(const key of ['head-upper','jaw-lower','neck-segment','tail-tip'] as const){const image=images.get(IMUGI_ART[key])??images.get(key);if(image)sources.set(key,image)}
 let baked:Bake|null|undefined,side:{image:CanvasImageSource;k:number}|undefined,fin:{image:CanvasImageSource;k:number}|undefined
 let skins:{side:SkinTexture;fin:SkinTexture|null}|null|undefined
 let disposed=false,lastPose:ImugiPose|null=null,lastDensity=NaN,cached:Ribbon={quads:[],overflow:false},bounds:WorldRect|null=null,linked=new Set<PartId>()
 return {
  get ready(){return !disposed&&sources.size===4},
  /** fade: 잠기는 마디의 짙기 0~1 (없으면 다 1) */
  draw(ctx:CanvasRenderingContext2D,pose:ImugiPose,view:View,fade?:ImugiFade|null,lit?:PartId|'all',litAlpha=0,only?:ReadonlySet<PartId>,fallen=false):boolean {
   if(disposed||sources.size!==4)return false
   // 자세는 얼린 값 — 같은 물건이면 띠도 같다 (프레임마다 긴 열쇠 글을 짓지 않는다)
   if(pose!==lastPose||view.density!==lastDensity){cached=buildRibbon(pose,view.density);lastPose=pose;lastDensity=view.density;bounds=visualBounds(pose,cached);linked=new Set();for(const q of cached.quads){linked.add(q.from);linked.add(q.to)}}
   if(!bounds||!intersects(bounds,view.bounds))return false
   const byId=new Map(pose.parts.map(p=>[p.id,p])),alpha=ctx.globalAlpha,skin=sources.get('neck-segment')!
   const dim=(id:PartId)=>only&&!only.has(id)?0:fade?fade[id]??1:1
   ctx.save();try{
    ctx.imageSmoothingEnabled=false
    const base=(ctx.getTransform as (()=>DOMMatrix|undefined)|undefined)?.call(ctx)
    // 옆모습 그림이 실렸으면 그것으로 (늦게 실려도 그때부터) · 없으면 옛 그림 길
    if(SIDE&&!side){const image=images.get(IMUGI_EXTRA.side);if(image)side=bakeSide(image)}
    if(side&&!fin){const image=images.get(IMUGI_EXTRA.fin);if(image)fin=bakeSide(image)}
    if(!side&&baked===undefined)baked=bakeSkin(skin)
    if(side&&typeof document!=='undefined'&&(skins===undefined||skins&&!skins.fin&&fin)){const s=pixelsOf(side);skins=s?{side:s,fin:fin?pixelsOf(fin):null}:null}
    const whole=!!skins&&drawHide(ctx,pose,period=>skins!.fin&&(B.fins as readonly number[]).includes(period)?skins!.fin:skins!.side,dim,lit,litAlpha)
    const piece=(q:RibbonQuad):void=>{if(side){const s=fin&&(B.fins as readonly number[]).includes(cycles.get(q)??-1)?fin:side;sideStrip(ctx,s.image,q,base,s.k)}else strip(ctx,skin,q,base,baked)}
    // 등 깃이 다음 조각에 덮이지 않게 꼬리 쪽부터 머리 쪽으로 그린다(옆모습일 때)
    if(!whole)for(let i=cached.quads.length-1;i>=0;i--){const q=cached.quads[side?i:cached.quads.length-1-i]!,a=Math.min(dim(q.from),dim(q.to));if(a<=0)continue;ctx.globalAlpha=alpha*a;piece(q)}
    // 12-25 맞은 마디 번쩍: 그 마디에 걸친 조각만 밝게 한 번 더 (판의 맞음 번쩍이 남은 동안만)
    if(!whole&&lit&&litAlpha>0){ctx.globalCompositeOperation='lighter';for(const q of cached.quads){if(lit!=='all'&&q.from!==lit&&q.to!==lit)continue;const a=Math.min(dim(q.from),dim(q.to));if(a<=0)continue;ctx.globalAlpha=alpha*a*litAlpha;piece(q)}ctx.globalCompositeOperation='source-over'}
    if(base)ctx.setTransform(base)
    // 옆모습: 잘린 배 쪽(아래) 가장자리에 어두운 외곽선 — 조각들의 아래 모서리를 길 하나로
    if(SIDE&&!side&&cached.quads.length){
     ctx.globalAlpha=alpha;ctx.strokeStyle=G.view.side.edgeColor;ctx.lineWidth=G.view.side.edge;ctx.lineJoin='round';ctx.beginPath()
     let prev:PartId|null=null
     for(const q of cached.quads){if(Math.min(dim(q.from),dim(q.to))<1){prev=null;continue}const w=q.world,right=w[3]!.x-w[0]!.x+w[2]!.x-w[1]!.x>0,a=right?w[0]!:w[1]!,b=right?w[3]!:w[2]!;if(prev===null)ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);prev=q.to}
     ctx.stroke()
    }
    // Mouth remains a separate read-only part; cavity quality is verified in actual pose screenshots.
    for(let i=0;i<chain.length;i++){const p=byId.get(chain[i]!);if(!shown(p)||linked.has(p.id)||dim(p.id)<=0)continue;ctx.save();try{ctx.globalAlpha=alpha*dim(p.id);ctx.translate((p.start.x+p.end.x)/2,(p.start.y+p.end.y)/2);ctx.rotate(p.angle+Math.PI/2);const z=widthAt(p,i)/SW;ctx.scale(z,z*(p.mirrorY??1));ctx.drawImage(skin,SX,SY,SW,PERIOD,-SW/2,-PERIOD/2,SW,PERIOD)}finally{ctx.restore()}}
    // 쓰러진 뒤: 머리는 눈 감은 그림(같은 자리·크기)으로, 다문 입이 그림에 있으니 턱은 안 그린다
    const down=fallen?images.get(IMUGI_EXTRA.fallen):undefined
    for(const a of assets){const p=byId.get(a.id);if(!shown(p)||dim(a.id)<=0||down&&a.id==='jaw')continue;const [x,y,w,h]=a.rect,image=down&&a.id==='head'?down:sources.get(a.key)!;ctx.save();try{ctx.globalAlpha=alpha*dim(a.id);ctx.translate(p.start.x,p.start.y);ctx.rotate(p.angle);ctx.scale(a.scale,a.scale*(p.mirrorY??1));ctx.rotate(a.basis);ctx.drawImage(image,x,y,w,h,x-a.pivot.x,y-a.pivot.y,w,h);if((lit===a.id||lit==='all')&&litAlpha>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha*dim(a.id)*litAlpha;ctx.drawImage(image,x,y,w,h,x-a.pivot.x,y-a.pivot.y,w,h)}}finally{ctx.restore()}}
   }finally{ctx.restore()}
   return true
  },
  dispose(){disposed=true;baked=undefined;side=fin=undefined;sources.clear();cached={quads:[],overflow:false};lastPose=null;bounds=null},
 }
}

/** 돌진 물줄기의 기억 (그림 전용 · 그리기 시계): 타격 동안은 입에서 물머리까지 통째로, 끝난 뒤 jetFade 초 옅어지며 남는다 */
const jetSeen={on:false,x:0,y:0,angle:0,length:0,thick:0,at:-9}
/** 그림 자세의 입 끝 (턱 끝) — 돌진 물줄기가 내지른 머리에서 나오게 */
export function imugiMouth(state:ImugiViewState,flash=0):Point|undefined {return imugiLivePose(state,flash).pose.parts.find(p=>p.id==='jaw')?.end}
/** A water highlight over the sim's dash capsule / fan. It creates no damage geometry; the only clock is the draw clock for the fade-out.
 * attack = null 이면(타격이 끝남) 남은 물줄기만 옅어지며 그린다. mouth = 그림 자세의 입 끝. */
export function drawImugiWater(ctx:CanvasRenderingContext2D,attack:Readonly<{front?:Point;activeShapes?:readonly Shape[];shapes?:readonly Shape[];move?:string}>|null,images?:ReadonlyMap<string,CanvasImageSource>,mouth?:Point):void {
 const jet=images?.get(IMUGI_JET) as (CanvasImageSource&{width:number;height:number})|undefined
 // 물줄기 한 가닥: 입(from)에서 끝(to)까지 그림을 눕힌다 · 굵기는 길이에 비례
 const spray=(x:number,y:number,angle:number,length:number,thick:number):void=>{if(!jet||!(length>0))return;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(jet,0,-thick*G.view.jetAxis,length,thick);ctx.restore()}
 if(jet){
  const J=G.view,now=bossFeelNow()
  const each=(s:Shape):void=>{
   if(s.kind==='union'){for(const c of s.shapes)each(c);return}
   if(s.kind==='capsule'&&s.radius>0){const a=Math.atan2(s.to.y-s.from.y,s.to.x-s.from.x);spray(s.from.x,s.from.y,a,Math.hypot(s.to.x-s.from.x,s.to.y-s.from.y)+s.radius,s.radius*2*J.jetDash)}
   // 부채꼴(물뿜기): 가닥 여럿을 부채로 편다 · 가닥마다 길이를 조금씩 달리
   else if(s.kind==='cone'){const n=J.jetFan;for(let i=0;i<n;i++){const u=n>1?i/(n-1)*2-1:0,len=s.radius*(1-J.jetVary*((i*7)%3)/2);spray(s.center.x,s.center.y,s.angle+u*s.halfAngle*J.jetSpread,len,len*J.jetThick)}}
  }
  ctx.save();try{
   ctx.imageSmoothingEnabled=false
   const whole=attack?.move!=='water-fan'?attack?.shapes?.[0]:undefined,front=attack?.front
   if(attack?.move==='water-fan')for(const s of attack.shapes??[])each(s)
   else if(whole?.kind==='capsule'&&front&&whole.radius>0){
    // 12-25 돌진: 틱마다의 조각(약 31px)에 그림을 눌러 그려 덩이가 7프레임에 지나갔다 — 입에서 물머리까지 한 줄기로
    const dx=whole.to.x-whole.from.x,dy=whole.to.y-whole.from.y,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len
    const head=(front.x-whole.from.x)*ux+(front.y-whole.from.y)*uy+whole.radius,start=mouth?Math.max(0,Math.min(len,(mouth.x-whole.from.x)*ux+(mouth.y-whole.from.y)*uy)):0
    if(head>start){jetSeen.on=true;jetSeen.x=whole.from.x+ux*start;jetSeen.y=whole.from.y+uy*start;jetSeen.angle=Math.atan2(dy,dx);jetSeen.length=head-start;jetSeen.thick=Math.min(whole.radius*2*J.jetWhole,(head-start)*J.jetSquash);jetSeen.at=now}
   }else if(attack)for(const s of attack.activeShapes??[])each(s)
   if(jetSeen.on){
    const age=now-jetSeen.at
    if(age<0||age>=J.jetFade)jetSeen.on=false
    else{ctx.globalAlpha*=1-age/J.jetFade;spray(jetSeen.x,jetSeen.y,jetSeen.angle,jetSeen.length,jetSeen.thick)}
   }
  }finally{ctx.restore()}
  return
 }
 if(!attack)return
 const front=attack.front;if(!front||!attack.activeShapes?.length)return
 const paint=(s:Shape):void=>{
  if(s.kind==='union'){for(const child of s.shapes)paint(child);return}
  if(s.kind!=='capsule'||s.radius<=0)return
  ctx.strokeStyle=G.view.waterOuter;ctx.lineWidth=s.radius*2*G.view.waterOuterShare
  ctx.beginPath();ctx.moveTo(s.from.x,s.from.y);ctx.lineTo(s.to.x,s.to.y);ctx.stroke()
  ctx.strokeStyle=G.view.waterCore;ctx.lineWidth=s.radius*2*G.view.waterCoreShare
  ctx.beginPath();ctx.moveTo(s.from.x,s.from.y);ctx.lineTo(front.x,front.y);ctx.stroke()
 }
 ctx.save();try{ctx.globalAlpha*=G.view.waterAlpha;ctx.lineCap='round';ctx.lineJoin='round';for(const s of attack.activeShapes)paint(s)}finally{ctx.restore()}
}
