import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createHaebi,spawnMob,stepHaebi} from '../src/raid/haebi.ts'
import {createPalisade} from '../src/raid/palisade.ts'
import {skillBeat,type SkillAction} from '../src/raid/skill-motion.ts'
import {skillCelFile} from '../src/raid/skill-cels.ts'

for(const side of [-1,1])test('Ara cuts through a lane then brakes before recovering '+side,()=>{
  const s=createHaebi(22,'stage','sword',{skillMotion:true,extendedPose:true,fixedLanding:true,representativeImpact:true})
  s.level=15;s.spawn=s.nextElite=s.nextBarrage=1e9
  const x=s.x,y=s.y
  for(const gap of [80,270]){
    spawnMob(s,'shield')
    const m=s.enemies.at(-1)!
    m.x=x+side*gap;m.y=y;m.hp=m.max=10000;m.daze=10
  }
  const target=s.enemies.at(-1)!
  s.cool.sword=8
  assert.ok(skillCelFile('anim-px/gen-ara.png','sword'))
  let active=false,before=0,contact=false,stopped=false
  for(let i=0;i<500;i++){
    stepHaebi(s,{x:active?-side:0,y:0,dash:active,skill:i===0},1/120)
    const a=s.skillAction
    if(!a?.released){if(active)break;continue}
    assert.ok(a.swordDash,'dash retains an actual origin and stop')
    const p=a.swordDash,age=a.elapsed-p.start
    if(!active){assert.equal(s.x,p.fromX);assert.equal(target.hp,10000)}
    active=true
    const advance=(s.x-x)*side
    assert.ok(advance>=before-.00001)
    if(age>.04 && age<.08)assert.ok(advance>10 && advance<Math.abs(p.x-p.fromX))
    if(target.hp<10000){contact=true;assert.ok(advance>190)}
    if(age>=.40){assert.equal(s.x,p.x);assert.equal(s.face,side);stopped=true}
    before=advance
  }
  assert.ok(active && contact && stopped)
})

test('a standing wall stops the sword body, its trail and its damage in front of the wall',()=>{
  const s=createHaebi(22,'stage','sword',{skillMotion:true,extendedPose:true,fixedLanding:true,representativeImpact:true})
  s.level=15;s.spawn=s.nextElite=s.nextBarrage=1e9;s.cool.sword=8
  s.palisade=createPalisade({y:s.y+130,layout:'w',wallHp:99999,gateHp:99999})
  spawnMob(s,'shield')
  const e=s.enemies.at(-1)!
  e.x=s.x;e.y=s.y+240;e.hp=e.max=10000;e.daze=10
  let finished=false
  for(let i=0;i<550;i++){
    stepHaebi(s,{x:0,y:0,skill:i===0},1/120)
    const p=s.skillAction?.swordDash
    if(!p)continue
    assert.ok(p.y<s.palisade.y-14 && p.y>p.fromY)
    assert.equal(e.hp,10000)
    if(s.y===p.y){finished=true;break}
  }
  assert.ok(finished)
})
test('recorded Ara runs from before the physical dash release control at their original time',()=>{
  const beat=skillBeat('sword',{signature:true,extendedPose:true} as SkillAction)
  assert.equal(beat.contact,.85)
  assert.equal(beat.contact+beat.settle,1.80)
})