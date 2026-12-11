import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHaebi, stepHaebi, choose, xpNeeded } from '../src/raid/haebi.ts'
import { skillCel, spearNumberLift, fitSpearNumberLift } from '../src/raid/skill-cels.ts'
import { skillRigFrame, type SkillAction } from '../src/raid/skill-motion.ts'

test('Haesol coils on the ground, snaps through the swing, absorbs and settles before guard',()=>{
  const at=(t:number)=>skillCel('spear',{elapsed:t,weightedSpear:true} as SkillAction)
  assert.deepEqual([.12,.18,.23,.46,.51,.58,.615,.637,.652,.676,.702,.78,.85,.95,1.08,1.15,1.24,1.36].map(at),[27,33,28,25,36,37,38,39,40,41,9,29,30,34,31,35,32,0])
})

test('Haesol drives off late, reaches the apex quickly, and holds her height before the plunge',()=>{
  const y=(elapsed:number)=>skillRigFrame('spear',{elapsed,weightedSpear:true} as SkillAction).pose.hip[1]
  assert.ok(y(.335)>-20)
  assert.ok(y(.397)<-50)
  assert.ok(y(.631)<-50)
  assert.ok(y(.665)>y(.631)+5)
})

test('damage labels keep their lateral spacing and lift continuously past Haesol',()=>{
  const lift=(x:number,y=-20)=>spearNumberLift(x,y,1,.70)
  assert.equal(lift(2),114)
  assert.equal(lift(180),0)
  assert.ok(49-fitSpearNumberLift(186.25,49,16,0,470,true)>65)
  assert.ok(449-fitSpearNumberLift(186.25,449,16,0,470,true)<=454)
  assert.ok(39-fitSpearNumberLift(186.25,39,16,0,470,false)>=16)
  assert.equal(lift(0,400),0)
  assert.ok(Math.abs(lift(-49.9)-lift(-50.1))<1)
  assert.ok(Math.abs(lift(49.9)-lift(50.1))<1)
  assert.equal(lift(-12),lift(12))
  assert.equal(spearNumberLift(0,-20,1,1.38),0)
})

test('opening XP from a pile is banked, paid in full, and cannot chain level choices in a single step',()=>{
  const input={x:0,y:0}
  for (const paced of [false,true]) {
    const s=createHaebi(37,'stage','spear',{shortRun:true,...(paced?{pacedGrowth:true as const}:{})})
    s.spawn=s.nextElite=s.nextBarrage=1e9
    const earned=250
    s.drops.push({x:s.x+.01,y:s.y,value:100,age:0})
    let spent=0
    const offers:number[]=[]
    for(let i=0;i<120*70;i++){
      stepHaebi(s,input,1/120)
      while(s.offers.length){const next=xpNeeded(s);offers.push(s.t);assert.ok(choose(s,s.offers[0]!));spent+=next}
    }
    assert.ok(Math.abs(spent+s.xp-earned)<.001)
    if(!paced){assert.ok(offers.length>2 && offers[0]===offers[1]); continue}
    assert.ok(offers.length>=2)
    assert.ok(offers[0]!>=9)
    assert.ok(offers[1]!-offers[0]!>=9)
  }
})
