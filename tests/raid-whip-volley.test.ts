import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createHaebi,spawnMob,stepHaebi,type HaebiOpts,type Effect} from '../src/raid/haebi.ts'
import {signatureCel} from '../src/raid/signature-moves.ts'

const dt=1/120
function exercise(opts:HaebiOpts, representative=true) {
  const s=createHaebi(41,'stage','whip',{skillMotion:true,...(representative?{representativeImpact:true as const}:{}),extendedPose:true,whipStyle:'crack',...opts})
  s.level=3;s.spawn=s.nextElite=s.nextBarrage=1e8
  s.cool.lash=s.cool.lasso=30
  const place=(dx:number,dy:number,hp=10000)=>{
    spawnMob(s,'club')
    const e=s.enemies.at(-1)!
    Object.assign(e,{x:s.x+dx,y:s.y+dy,hp,max:hp,daze:10})
    return e
  }
  const mobs=[place(100,15),place(-95,35),place(15,-110),place(375,30),place(42,90,1),place(80,-70),place(30,-100,0)]
  mobs[5]!.flee=5
  const seen=new Set<Effect>(),beats:{id:number,cel:number,t:number}[]=[],hits=mobs.map(()=>[] as number[])
  let pulled=0,releaseTime=0,releaseInv=0,maxInv=0,previousInv:number|undefined
  let invReset=false
  for(let i=0;i<500;i++){
    const old=mobs.map(e=>e.hp)
    stepHaebi(s,{x:0,y:0,skill:i===0},dt)
    if(s.skillAction?.released && !releaseTime){releaseTime=s.t;releaseInv=s.inv}
    if(releaseTime){maxInv=Math.max(maxInv,s.inv);if(previousInv!==undefined && s.inv>previousInv+.00001)invReset=true;previousInv=s.inv}
    pulled=Math.max(pulled,mobs.filter(e=>e.pull).length)
    mobs.forEach((e,j)=>{if(old[j]!>e.hp)hits[j]!.push(i)})
    for(const f of s.fx){if(seen.has(f))continue;seen.add(f)
      if(f.ult==='whip')beats.push({id:f.whipBeat??-1,cel:signatureCel('whip',s.skillAction?.elapsed??0),t:+(s.t-releaseTime).toFixed(3)})
    }
  }
  return {pulled,beats,hits,releaseInv,maxInv,invReset}
}
test('말갈기 수동 비기는 같은 박자에 둘레의 적을 여섯 번 치고 마지막 채찍을 회수한다',()=>{
  const a=exercise({basicMotion:true})
  assert.deepEqual(a.beats.map(b=>b.id),[0,1,2,3,4,5],JSON.stringify(a))
  assert.deepEqual(a.beats.map(b=>b.cel),[12,13,14,15,16,17])
  assert.deepEqual(a.hits[0],a.hits[1]);assert.deepEqual(a.hits[0],a.hits[2]);assert.equal(a.hits[0]!.length,6)
  assert.deepEqual(a.hits.slice(3).map(h=>h.length),[0,1,0,0])
  assert.equal(a.pulled,0)
  assert.equal(a.maxInv,a.releaseInv);assert.equal(a.invReset,false)
})
for(const [name,opts,representative] of [['옛 기록',{},true],['올가미',{basicMotion:true,whipStyle:'noose'},true],['다른 장수',{basicMotion:true},false]] as const){
  test(name+' 재생 시 기존 모으기와 두 번의 후려치기를 유지한다',()=>{
    const a=exercise(opts,representative)
    assert.ok(a.pulled>=2);assert.deepEqual(a.beats.map(b=>b.id),[-1,-1,-1])
  })
}

