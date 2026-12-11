import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHaebi, stepHaebi, choose, xpNeeded } from '../src/raid/haebi.ts'
import { skillCel, spearNumberX } from '../src/raid/skill-cels.ts'
import type { SkillAction } from '../src/raid/skill-motion.ts'

test('Haesol coils on the ground, snaps through the swing, absorbs and settles before guard',()=>{
  const at=(t:number)=>skillCel('spear',{elapsed:t,weightedSpear:true} as SkillAction)
  assert.deepEqual([.12,.18,.23,.46,.51,.58,.615,.637,.652,.676,.702,.78,.85,.95,1.08,1.15,1.24,1.36].map(at),[27,33,28,25,36,37,38,39,40,41,9,29,30,34,31,35,32,0])
})

test('a nearby damage label clears both hands through the spear hit and a distant label keeps its anchor',()=>{
  assert.equal(spearNumberX(2,-20,1,16,1,.70),50)
  assert.equal(spearNumberX(-2,-20,1,16,-1,.70),-50)
  assert.equal(spearNumberX(80,-20,1,16,1,.70),80)
  assert.equal(spearNumberX(2,-170,1,16,1,.70),2)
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
