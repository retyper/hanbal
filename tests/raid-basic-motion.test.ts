import assert from 'node:assert/strict'
import { test } from 'node:test'
import {readFileSync} from 'node:fs'
import {createHaebi, stepHaebi, spawnMob, KIT_RULES, type Kit} from '../src/raid/haebi.ts'
import {basicFile, basicFrame} from '../src/raid/basic-motion.ts'

test('each representative loads a lossless two-stroke atlas with the canvas cell dimensions',()=>{
  const actors:Record<Kit,string>={
    sword:'ara',dagger:'sori',axe:'haebi',spear:'haesol',bow:'jumong',
    sling:'base-g-38-chopal-palmae',whip:'malgalgi',magic:'gaon',
  }
  for(const kit of Object.keys(actors) as Kit[]){
    const file=basicFile(actors[kit],kit)
    assert.ok(file)
    const image=readFileSync(new URL('../public/realm/'+file,import.meta.url))
    assert.equal(image.toString('ascii',0,4),'RIFF')
    assert.equal(image.toString('ascii',8,12),'WEBP')
    let found=false
    for(let offset=12;offset+12<=image.length;){
      const tag=image.toString('ascii',offset,offset+4), length=image.readUInt32LE(offset+4)
      if(tag==='VP8L'){
        assert.equal(image[offset+8],0x2f)
        const geometry=image.readUInt32LE(offset+9)
        assert.equal((geometry&0x3fff)+1,208*8)
        assert.equal(((geometry>>>14)&0x3fff)+1,160*2)
        assert.equal((geometry>>>28)&1,1,'sprite must have an alpha channel')
        found=true
      }
      offset+=8+length+(length%2)
    }
    assert.ok(found,actors[kit]+' requires a lossless WebP')
  }
  assert.equal(basicFile('ara','bow'),null)
})

const input={x:0,y:0,dash:false,skill:false}
function duel(kit:Kit,modern=true){
  const s=createHaebi(17,'stage',kit,{kitRules:KIT_RULES,...(modern?{basicMotion:true as const}:{})})
  s.spawn=s.nextElite=s.nextBarrage=1e9
  spawnMob(s,'shield')
  const m=s.enemies[0]!
  m.x=s.x+36;m.y=s.y;m.hp=m.max=1e7;m.daze=100
  return {s,m}
}

for(const kit of ['sword','dagger','spear','axe','sling','whip','bow','magic'] as const){
  test(kit+' begins in anticipation, releases once and alternates during sustained combat',()=>{
    const {s}=duel(kit)
    const phases=new Map<number,Set<number>>()
    let impacts=0
    for(let i=0;i<360;i++){
      const old=s.basicSwing?.released
      stepHaebi(s,input,1/120)
      const swing=s.basicSwing
      if(!swing)continue
      const frame=basicFrame(swing,s.t)
      if(!phases.has(swing.started))phases.set(swing.started,new Set())
      phases.get(swing.started)!.add(frame)
      if(!old && swing.released){impacts++;assert.equal(frame%8,4)}
    }
    const [a,b]=[...phases.values()]
    assert.deepEqual([...a!],[0,1,2,3,4,5,6,7])
    assert.deepEqual([...b!],[8,9,10,11,12,13,14,15])
    assert.ok(impacts>=2)
  })
}
test('sword damage begins on contact and a dodge can interrupt the windup',()=>{
  const {s,m}=duel('sword')
  stepHaebi(s,input,.01)
  assert.equal(m.hp,m.max)
  stepHaebi(s,{...input,x:-1,dash:true},.01)
  assert.equal(s.basicSwing,undefined)
  assert.equal(m.hp,m.max)
  const old=duel('sword',false)
  stepHaebi(old.s,input,.01)
  assert.ok(old.m.hp<old.m.max)
})
