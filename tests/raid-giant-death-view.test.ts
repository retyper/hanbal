// Controlled renderer fixture; no browser or actual-user-save claim.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHaebi,spawnGiant,stepHaebi,type HaebiRun} from '../src/raid/haebi.ts'
import {updateImugiPose,type ImugiState} from '../src/raid/imugi.ts'
import {drawField} from '../src/raid/haebi-view.ts'
import {RaidEnding} from '../src/raid/ending.ts'
const image=(path:string)=>({path,width:5120,height:256,complete:true}) as unknown as HTMLImageElement
function canvas(){
 const images:(string|null)[]=[],state:Record<string|symbol,unknown>={canvas:{width:1120,height:720},globalAlpha:1,lineWidth:1},stack:Record<string|symbol,unknown>[]=[]
 const ctx=new Proxy(state,{get(o,k){if(k in o)return o[k];return(...args:unknown[])=>{if(k==='save')stack.push({...state});else if(k==='restore')Object.assign(state,stack.pop());else if(k==='drawImage')images.push((args[0] as {path?:string}|undefined)?.path??null);else if(k==='measureText')return{width:12};else if(String(k).includes('Gradient'))return{addColorStop(){}}}},set(o,k,v){o[k]=v;return true}}) as unknown as CanvasRenderingContext2D
 return{ctx,images}
}
const art=new Map(['anim-px/boss-ford.png','anim-px/bandit-warlord.png','anim-px/bandit-club.png','raid/death-strip.png'].map(p=>[p,image(p)]))
function lethal(){
 const s=createHaebi(61,'stage','sword',{stage:'ford',simRules:'55-IMUGI'});s.spawn=1e9;s.nextElite=1e9;s.nextBarrage=1e9
 const e=spawnGiant(s);assert.ok(e?.giant);const g=e.giant as ImugiState;e.hp=1;e.poison=1;e.pdps=10000;g.state='recover';g.timer=10;updateImugiPose(g,e,0)
 stepHaebi(s,{x:0,y:0},1/120)
 assert.equal(s.state,'won');assert.equal(s.giantFlow?.finalDefeated,true);assert.equal(g.state,'dead');assert.ok(g.pose.parts.every(p=>!p.visible))
 const f=s.fx.find(f=>f.kind==='death'&&f.mob==='boss');assert.ok(f);return{s,f}
}
function render(s:HaebiRun){const before=JSON.stringify(s),ending=new RaidEnding();ending.observe(s);const c=canvas();drawField(c.ctx,art,s,null,undefined,undefined,ending);assert.equal(JSON.stringify(s),before,'renderer must not mutate serialized state');return c.images}
test('giant real lethal death has particles but no human warlord corpse',()=>{
 const{s}=lethal(),images=render(s)
 assert.equal(images.filter(p=>p==='anim-px/boss-ford.png'||p==='anim-px/bandit-warlord.png').length,0)
 assert.ok(images.includes('raid/death-strip.png'))
})
test('midboss-only human corpse and death particles remain',()=>{
 const{s,f}=lethal();assert.ok(s.giantFlow);s.giantFlow.finalDefeated=false;s.giantFlow.finalSpawned=false;delete s.giantFlow.finalOwner;s.state='playing';s.fx=[{...f}]
 const images=render(s);assert.equal(images.filter(p=>p==='anim-px/boss-ford.png').length,1);assert.ok(images.includes('raid/death-strip.png'))
})
test('ordinary corpse and both particle strips remain during giant final death',()=>{
 const{s,f}=lethal();s.fx.push({...f,mob:'club',x:f.x+100,r:25});const images=render(s)
 assert.equal(images.filter(p=>p==='anim-px/bandit-club.png').length,1);assert.equal(images.filter(p=>p==='raid/death-strip.png').length,2)
})
test('12-25 이무기 쓰러짐: 판은 죽는 틱에 모든 마디가 안 보이고(판정 없음) · 그림만 마지막 자세에서 쓰러졌다 잠긴다',async()=>{
 const {drawImugiFall}=await import('../src/raid/imugi-view.ts'),{IMUGI_ART}=await import('../src/raid/imugi-art.ts'),{HAEBI_GIANT:G}=await import('../src/tune/params.ts')
 const{s}=lethal(),g=s.giantFlow!.finalOwner!.giant as ImugiState
 assert.equal(g.state,'dead');assert.ok(g.pose.parts.every(p=>!p.visible&&!p.targetable),'판의 죽은 자세는 안 보이고 맞지도 않는다')
 const imugi=new Map(Object.values(IMUGI_ART).map(p=>[p,image(p)])),view={bounds:{left:-1e9,top:-1e9,right:1e9,bottom:1e9},density:1},F=G.anim.fall,before=JSON.stringify(s)
 for(const t of [0,F.flash+F.drop/2,F.flash+F.drop+F.sink*.3]){const c=canvas();assert.equal(drawImugiFall(c.ctx,imugi,g,t,view),true,t+'초에 쓰러지는 몸이 보인다');assert.ok(c.images.includes(IMUGI_ART['neck-segment']))}
 const late=canvas();assert.equal(drawImugiFall(late.ctx,imugi,g,F.flash+F.drop+F.sink,view),false,'다 잠기면 아무것도 그리지 않는다');assert.equal(late.images.length,0)
 assert.equal(JSON.stringify(s),before,'그림은 판을 고치지 않는다');assert.ok(g.pose.parts.every(p=>!p.visible))
 // 실제 판 그리기에서도: 이무기 그림이 실려 있으면 막 내림 동안 몸이 그려진다
 const all=new Map([...art,...imugi]),ending=new RaidEnding();ending.observe(s);const c=canvas();drawField(c.ctx,all,s,null,undefined,undefined,ending);assert.ok(c.images.includes(IMUGI_ART['neck-segment']),'drawField 가 쓰러지는 이무기를 그린다');assert.equal(JSON.stringify(s),before)
})
test('12-25 이무기 덧 그림: 몸 띠는 옆모습 그림으로 · 머리가 땅에 닿은 뒤에는 눈 감은 머리(턱 없이) · 잠기는 마디에 물 튀김 · 덧 그림이 없어도 그대로 돈다',async()=>{
 const {drawImugiFall}=await import('../src/raid/imugi-view.ts'),{IMUGI_ART,IMUGI_EXTRA}=await import('../src/raid/imugi-art.ts'),{HAEBI_GIANT:G}=await import('../src/tune/params.ts')
 const{s}=lethal(),g=s.giantFlow!.finalOwner!.giant as ImugiState,F=G.anim.fall,view={bounds:{left:-1e9,top:-1e9,right:1e9,bottom:1e9},density:1},before=JSON.stringify(s)
 const imugi=new Map([...Object.values(IMUGI_ART),...Object.values(IMUGI_EXTRA)].map(p=>[p,image(p)]))
 const early=canvas();assert.equal(drawImugiFall(early.ctx,imugi,g,F.flash+F.drop/2,view),true)
 assert.ok(early.images.includes(IMUGI_EXTRA.side),'몸 띠는 옆모습 그림');assert.ok(!early.images.includes(IMUGI_ART['neck-segment']),'옛 몸 띠는 안 쓴다')
 assert.ok(early.images.includes(IMUGI_ART['head-upper'])&&early.images.includes(IMUGI_ART['jaw-lower'])&&!early.images.includes(IMUGI_EXTRA.fallen),'떨어지는 동안은 본 머리와 턱')
 const down=canvas();assert.equal(drawImugiFall(down.ctx,imugi,g,F.flash+F.drop+F.sink*.3,view),true)
 assert.ok(down.images.includes(IMUGI_EXTRA.fallen)&&!down.images.includes(IMUGI_ART['head-upper'])&&!down.images.includes(IMUGI_ART['jaw-lower']),'닿은 뒤에는 눈 감은 머리 하나')
 assert.ok(down.images.includes(IMUGI_EXTRA.splash),'잠기는 마디에 물 튀김')
 assert.equal(JSON.stringify(s),before,'그림은 판을 고치지 않는다')
})
