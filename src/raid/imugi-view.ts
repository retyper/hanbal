/** 55 read-only continuous UV view. Raw part pixels are preserved; sim owns every socket/hazard. */
import {HAEBI_GIANT as G,HAEBI_FX as K} from '../tune/params.ts'
import type {Point,PartId,PartPose,ImugiPose,Shape} from './giant-core.ts'
import {IMUGI_ART,IMUGI_JET} from './imugi-art.ts'
import {drawGroundSteady,type GroundSkin} from './tell-fill.ts'
import {RAID_BOSS_FEEL as BF} from '../tune/params.ts'
import {imugiPoseAt,imugiRevealing,type ImugiState,type ImugiFrame} from './imugi.ts'
export interface WorldRect {readonly left:number;readonly top:number;readonly right:number;readonly bottom:number}
export interface View {readonly bounds:WorldRect;readonly density:number}
export interface RibbonQuad {readonly from:PartId;readonly to:PartId;readonly world:readonly Point[];readonly uv:readonly Point[]}
export interface Ribbon {readonly quads:readonly RibbonQuad[];readonly overflow:boolean;readonly coarse?:boolean}
// Shared visual params; source pixel coordinates below are immutable asset metadata.
const {maxQuads:MAX_QUADS,perEdge:PER_EDGE,period:PERIOD}=G.view
const SX=263,SY=350,SW=608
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
  phase+=length*SW/((w0+w1)/2)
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
export type ImugiFade=Partial<Record<PartId,number>>
export interface ImugiLive {readonly pose:ImugiPose;readonly fade:ImugiFade|null}
const lives=new WeakMap<ImugiPose,ImugiLive>()
/**
 * 12-24 (형 「공격과 모션도 엄청 어색」) 그림용 자세 — 판 자세 틀(motion.current) 위에 몸놀림을 얹어 같은 뼈대로 다시 낸다.
 * 늘: 몸통~꼬리를 타고 내려가는 물결 · 목의 숨. 예고: 타격 반대쪽으로 점점 더 감고 끝에 떤다. 타격: 감은 것을 풀며 내지르고(돌진은 머리가 나간다 · 꼬리는 끝이 늦게 따라온다),
 * 맞힌 뒤: 지나쳤다 돌아오는 출렁임이 회복까지 잦아든다. 잠길 때: 마디가 툭 사라지지 않고 차례로 흐려진다.
 * 시계는 판 틱뿐이다 (멈춤·히트스톱이면 같은 자세 물건이 와서 그대로 멈춘다). 판정·예고 모양·시각은 판의 것 그대로 — 여기선 아무것도 적지 않는다.
 */
export function imugiLivePose(state:ImugiViewState):ImugiLive {
 const sim=state.pose,m=state.motion,st=state.state
 if(!m||!st||state.timer===undefined||st==='dead'||!sim.parts.length)return{pose:sim,fade:null}
 const seen=lives.get(sim);if(seen)return seen
 const g=state as ImugiState,A=G.anim,timer=state.timer,t=sim.tick/A.tickHz
 const move=m.move,active=!!move&&!m.blocked,first=(state.attack?.sub??0)===0
 // 타격: 판은 준비→타격을 부드럽게(느리게 나가 느리게 닿게) 잇는다 — 그림은 같은 두 틀 사이를 갈수록 빠르게 (닿는 순간이 가장 빠르다 · 닿는 때 q=1 은 판과 같다)
 const swing=active&&first&&st==='strike'&&move!=='emerge'?unit(unit(1-timer/G.strikeSeconds)/G.motion.impactAt):1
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
 let calm=1,open:number=A.jawShut,snap=0
 if(active&&move!=='emerge'&&first&&(st==='hold'||st==='tell')){
  const w=state.attack?.windup,red=w?.red??G.moves[move!].tell,left=st==='hold'?timer+red:timer,u=unit(1-left/((w?.hold??0)+red))
  wind(u*u);if(jaws)open=mix(A.jawShut,1,u)
  if(move==='water-fan')f.neckWidth*=1+A.swell*(2*u-1)
  const shake=Math.sin(TAU*A.trembleHz*t)*A.tremble*unit(1-left/A.trembleLast)
  f.joints[0]=f.joints[0]!+shake;f.joints[1]=f.joints[1]!-shake;f.head+=shake
  calm=A.waveCoil
 }else if(active&&first&&st==='strike'){
  const p=unit(1-timer/G.strikeSeconds),q=unit(p/G.motion.impactAt)
  calm=A.waveCoil;if(jaws)open=1
  if(q<1){
   if(move!=='emerge')wind((1-q)*(1-q))
   if(move==='tail-sweep'){const lag=Math.sign(gap(TAIL1))*A.whip*Math.sin(Math.PI*q);f.joints[TAIL1+1]=f.joints[TAIL1+1]!-lag;f.joints[TAIL1+2]=f.joints[TAIL1+2]!-lag}
   if(move==='jaw-dash'){f.x+=f.facing*A.lunge*q;f.neckLength*=1+A.coil*q}
   if(jaws)snap=A.jawSnap*q
  }else settle((p-G.motion.impactAt)*G.strikeSeconds)
 }else if(active&&st==='recover')settle((1-G.motion.impactAt)*G.strikeSeconds+m.recoverSeconds-timer)
 f.jaw=f.jaw*open+snap
 const phase=TAU*A.waveHz*t
 for(let i=0;i<A.wave.length;i++)f.joints[BODY0+i]=(f.joints[BODY0+i]??0)+A.wave[i]!*calm*Math.sin(phase-i*A.wavePhase)
 const breath=Math.sin(TAU*A.breathHz*t)*A.breath*calm
 f.joints[0]=f.joints[0]!+breath;f.joints[1]=f.joints[1]!-2*breath;f.joints[2]=f.joints[2]!+breath
 let fade:ImugiFade|null=null
 if(f.submerged>0){
  const order=G.motion.submergeOrder,n=order.length,rising=imugiRevealing(g);fade={}
  for(let i=0;i<n;i++)fade[order[i]!]=unit((rising?1-f.submerged-(i+1)/n:(i+.5)/n-f.submerged)*n/A.sinkSpan)
 }
 const live:ImugiLive={pose:imugiPoseAt(g,f,sim.tick),fade};lives.set(sim,live);return live
}

const parentViews=new WeakMap<ReadonlyMap<string,HTMLImageElement>,ReturnType<typeof createImugiView>>()
export interface ImugiViewState {readonly pose:ImugiPose;readonly partHP:Readonly<Record<PartId,number>>;readonly partMax:Readonly<Record<PartId,number>>;readonly state?:ImugiState['state'];readonly timer?:number;readonly motion?:ImugiState['motion'];readonly attack?:ImugiState['attack']}
export function drawImugiParent(ctx:CanvasRenderingContext2D,images:ReadonlyMap<string,HTMLImageElement>,state:ImugiViewState,view:View):boolean {
 let renderer=parentViews.get(images);if(!renderer?.ready){renderer=createImugiView(images);parentViews.set(images,renderer)}
 const live=imugiLivePose(state)
 const drew=renderer.draw(ctx,live.pose,view,live.fade);if(!drew)return false
 const v=G.view
 ctx.save();try{for(const p of live.pose.parts){const hp=state.partHP[p.id],max=state.partMax[p.id];if(!shown(p)||p.id==='root'||!(max>0&&hp>0&&hp<max))continue
  const x=Math.max(view.bounds.left,Math.min(view.bounds.right-v.partHpWidth,p.start.x-v.partHpWidth/2)),y=Math.max(view.bounds.top,Math.min(view.bounds.bottom-v.partHpHeight,p.start.y-v.partHpLift))
  ctx.fillStyle=K.foe.rimDark;ctx.fillRect(x,y,v.partHpWidth,v.partHpHeight);ctx.fillStyle=K.own.rim;ctx.fillRect(x,y,v.partHpWidth*hp/max,v.partHpHeight)
 }}finally{ctx.restore()}return true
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
  for(let k=1;k<=PER_EDGE;k++){const t=k/PER_EDGE,p=sample(t),ds=Math.hypot(p.x-last.x,p.y-last.y);length+=ds;phase+=ds*SW/((width(t)+width((k-1)/PER_EDGE))/2);phases.push(phase);last=p}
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
    quads.push({from:chain[i]!,to:chain[i+1]!,world:[aa[0]!,aa[1]!,bb[1]!,bb[0]!],uv:[point(SX,y0),point(SX+SW,y0),point(SX+SW,y1),point(SX,y1)]})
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
function strip(ctx:CanvasRenderingContext2D,image:CanvasImageSource,q:RibbonQuad,base:DOMMatrix|undefined):void {
 const w=q.world,y0=q.uv[0]!.y,h=q.uv[3]!.y-y0
 const ux=w[1]!.x-w[0]!.x,uy=w[1]!.y-w[0]!.y,vx=(w[3]!.x-w[0]!.x+w[2]!.x-w[1]!.x)/2,vy=(w[3]!.y-w[0]!.y+w[2]!.y-w[1]!.y)/2,length=Math.hypot(vx,vy)
 if(!(h>TINY)||!(length>TINY)||!(Math.abs(ux*vy-uy*vx)>TINY))return
 if(base)ctx.setTransform(base);else ctx.save()
 ctx.transform(ux/SW,uy/SW,vx/h,vy/h,w[0]!.x,w[0]!.y)
 ctx.drawImage(image,SX,y0,SW,h,0,0,SW,h*(1+G.view.seam/length))
 if(!base)ctx.restore()
}
/** Already decoded originals supplied by caller. No network/DOM/RNG/local clock. One call per parent. */
export function createImugiView(images:ReadonlyMap<string,CanvasImageSource>) {
 const sources=new Map<NativeKey,CanvasImageSource>()
 for(const key of ['head-upper','jaw-lower','neck-segment','tail-tip'] as const){const image=images.get(IMUGI_ART[key])??images.get(key);if(image)sources.set(key,image)}
 let disposed=false,lastPose:ImugiPose|null=null,lastDensity=NaN,cached:Ribbon={quads:[],overflow:false},bounds:WorldRect|null=null,linked=new Set<PartId>()
 return {
  get ready(){return !disposed&&sources.size===4},
  /** fade: 잠기는 마디의 짙기 0~1 (없으면 다 1) */
  draw(ctx:CanvasRenderingContext2D,pose:ImugiPose,view:View,fade?:ImugiFade|null):boolean {
   if(disposed||sources.size!==4)return false
   // 자세는 얼린 값 — 같은 물건이면 띠도 같다 (프레임마다 긴 열쇠 글을 짓지 않는다)
   if(pose!==lastPose||view.density!==lastDensity){cached=buildRibbon(pose,view.density);lastPose=pose;lastDensity=view.density;bounds=visualBounds(pose,cached);linked=new Set();for(const q of cached.quads){linked.add(q.from);linked.add(q.to)}}
   if(!bounds||!intersects(bounds,view.bounds))return false
   const byId=new Map(pose.parts.map(p=>[p.id,p])),alpha=ctx.globalAlpha,skin=sources.get('neck-segment')!
   const dim=(id:PartId)=>fade?fade[id]??1:1
   ctx.save();try{
    ctx.imageSmoothingEnabled=false
    const base=(ctx.getTransform as (()=>DOMMatrix|undefined)|undefined)?.call(ctx)
    for(const q of cached.quads){const a=Math.min(dim(q.from),dim(q.to));if(a<=0)continue;ctx.globalAlpha=alpha*a;strip(ctx,skin,q,base)}
    if(base)ctx.setTransform(base)
    // Mouth remains a separate read-only part; cavity quality is verified in actual pose screenshots.
    for(let i=0;i<chain.length;i++){const p=byId.get(chain[i]!);if(!shown(p)||linked.has(p.id)||dim(p.id)<=0)continue;ctx.save();try{ctx.globalAlpha=alpha*dim(p.id);ctx.translate((p.start.x+p.end.x)/2,(p.start.y+p.end.y)/2);ctx.rotate(p.angle+Math.PI/2);const z=widthAt(p,i)/SW;ctx.scale(z,z*(p.mirrorY??1));ctx.drawImage(skin,SX,SY,SW,PERIOD,-SW/2,-PERIOD/2,SW,PERIOD)}finally{ctx.restore()}}
    for(const a of assets){const p=byId.get(a.id);if(!shown(p)||dim(a.id)<=0)continue;const [x,y,w,h]=a.rect;ctx.save();try{ctx.globalAlpha=alpha*dim(a.id);ctx.translate(p.start.x,p.start.y);ctx.rotate(p.angle);ctx.scale(a.scale,a.scale*(p.mirrorY??1));ctx.rotate(a.basis);ctx.drawImage(sources.get(a.key)!,x,y,w,h,x-a.pivot.x,y-a.pivot.y,w,h)}finally{ctx.restore()}}
   }finally{ctx.restore()}
   return true
  },
  dispose(){disposed=true;sources.clear();cached={quads:[],overflow:false};lastPose=null;bounds=null},
 }
}

/** A short moving water highlight over the sim's active capsule. It creates no damage geometry or clock. */
export function drawImugiWater(ctx:CanvasRenderingContext2D,attack:Readonly<{front?:Point;activeShapes?:readonly Shape[];shapes?:readonly Shape[];move?:string}>,images?:ReadonlyMap<string,CanvasImageSource>):void {
 const jet=images?.get(IMUGI_JET) as (CanvasImageSource&{width:number;height:number})|undefined
 // 물줄기 한 가닥: 입(from)에서 끝(to)까지 그림을 눕힌다 · 굵기는 길이에 비례
 const spray=(from:Point,angle:number,length:number,thick:number):void=>{if(!jet||!(length>0))return;ctx.save();ctx.translate(from.x,from.y);ctx.rotate(angle);ctx.drawImage(jet,0,-thick*G.view.jetAxis,length,thick);ctx.restore()}
 if(jet){
  const J=G.view
  const each=(s:Shape):void=>{
   if(s.kind==='union'){for(const c of s.shapes)each(c);return}
   if(s.kind==='capsule'&&s.radius>0){const a=Math.atan2(s.to.y-s.from.y,s.to.x-s.from.x);spray(s.from,a,Math.hypot(s.to.x-s.from.x,s.to.y-s.from.y)+s.radius,s.radius*2*J.jetDash)}
   // 부채꼴(물뿜기): 가닥 여럿을 부채로 편다 · 가닥마다 길이를 조금씩 달리
   else if(s.kind==='cone'){const n=J.jetFan;for(let i=0;i<n;i++){const u=n>1?i/(n-1)*2-1:0,len=s.radius*(1-J.jetVary*((i*7)%3)/2);spray(s.center,s.angle+u*s.halfAngle*J.jetSpread,len,len*J.jetThick)}}
  }
  ctx.save();try{ctx.imageSmoothingEnabled=false;for(const s of attack.move==='water-fan'?attack.shapes??[]:attack.activeShapes??[])each(s)}finally{ctx.restore()}
  return
 }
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
