import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createHaebi,spawnMob,stepHaebi} from '../src/raid/haebi.ts'
import type {TravelPath} from '../src/raid/skill-travel.ts'
import {skillCel} from '../src/raid/skill-cels.ts'

for(const side of [-1,1]){
  test('a crowded dagger landing follows one side, stops, then rises '+side,()=>{
    const s=createHaebi(17,'stage','dagger',{skillMotion:true,extendedPose:true,fixedLanding:true,representativeImpact:true,kitRules:'58-KITS',mapRules:'59-WIDE',blockRules:'61-SOLID',anchorRules:'62-ANCHOR',phantomRules:'73-PHANTOM'})
    s.spawn=s.nextElite=s.nextBarrage=1e9
    s.level=15
    const x=s.x,y=s.y
    for(const offset of [90,-80,150,-140,70,-120,260,320]){
      spawnMob(s,'shield');const e=s.enemies.at(-1)!
      e.x=x+offset*side;e.y=y;e.max=e.hp=1e5
    }
    const rows:{t:number;x:number;y:number;face:number;cel:number;p:TravelPath}[]=[]
    for(let i=0;i<650;i++){
      const live=s.skillAction?.landAt!==undefined
      stepHaebi(s,{x:live?(i%2?1:-1):0,y:0,dash:live,skill:i===0},1/120)
      const a=s.skillAction
      if(!a && rows.length)break
      if(a?.landAt===undefined)continue
      assert.ok(a.landingPath,'snapshot the final attack and landing before reacquiring any target')
      const p=a.landingPath
      rows.push({t:a.elapsed-a.landAt,x:s.x,y:s.y,face:s.face,cel:skillCel('dagger',a),p})
    }
    assert.ok(rows.length>70)
    const p=rows[0]!.p
    assert.ok(Math.abs(p.x-p.fromX)>25)
    assert.equal(rows[0]!.x,p.fromX)
    assert.deepEqual([p.x,p.y],[x,y])
    assert.ok(rows.every(v=>v.p===p && v.face===p.face))
    assert.ok(rows.every((v,i)=>!i||(v.x-rows[i-1]!.x)*p.face>=-.00001))
    assert.ok(rows.some(v=>v.t>.16 && v.t<.28 && Math.abs(v.x-p.x)>2))
    const stop=rows.find(v=>v.x===p.x && v.y===p.y)!
    const rise=rows.find(v=>v.cel===40)!
    assert.ok(rise.t-stop.t>=.085)
    assert.ok(rows.slice(rows.indexOf(stop)).every(v=>v.x===p.x && v.y===p.y))
  })
}
