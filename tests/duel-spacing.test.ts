import {strict as assert} from 'node:assert'
import test from 'node:test'
import {createArena,stepArena} from '../src/duel/arena.ts'

const idle={x:0,y:0,attack:false,guard:false}
const opts={seed:4,tier:1,muMe:5,muFoe:5}
test('a bow user creates distance during the pause between shots against a spear',()=>{
  for(const facing of [1,-1]){
    const s=createArena({...opts,weapons:{me:'spear',foe:'bow'}})
    s.me.x=50;s.foe.x=50+12*facing;s.nextAttack=45
    for(let i=0;i<28;i++)stepArena(s,idle)
    const distance=Math.hypot(s.me.x-s.foe.x,s.me.y-s.foe.y)
    assert.ok(distance>20,'distance '+distance)
    assert.ok(distance<s.reach.foe)
  }
})

test('a dagger user closes inside attack range while waiting for the next swing',()=>{
  const s=createArena({...opts,weapons:{me:'spear',foe:'dagger'}})
  s.me.x=50;s.foe.x=61;s.nextAttack=45
  for(let i=0;i<20;i++)stepArena(s,idle)
  assert.ok(Math.hypot(s.me.x-s.foe.x,s.me.y-s.foe.y)<=9)
})

test('a ranged defender can leave the wall when retreating from an opponent',()=>{
  const s=createArena({...opts,weapons:{me:'spear',foe:'bow'}})
  s.me.x=85;s.foe.x=96;s.nextAttack=75
  for(let i=0;i<60;i++)stepArena(s,idle)
  assert.ok(Math.hypot(s.me.x-s.foe.x,s.me.y-s.foe.y)>20)
  assert.ok(s.foe.x<=96 && s.foe.y>=3 && s.foe.y<=49)
})

test('an uncommitted defender can evade a narrow thrust after seeing its windup',()=>{
  for(const y of [4,48]){
    let dodges=0
    for(let seed=1;seed<=64;seed++){
      const s=createArena({...opts,seed,weapons:{me:'spear',foe:'sword'}})
      s.me.x=45;s.foe.x=60;s.me.y=s.foe.y=y
      stepArena(s,{...idle,attack:true})
      const impact=s.me.hitAt
      let contact=false
      while(s.t<impact)contact=stepArena(s,idle).some(e=>e.target==='foe')
      if(!contact && Math.abs(s.foe.y-y)>2.8)dodges++
    }
    assert.ok(dodges>0 && dodges<64,'dodges '+dodges+' at y='+y)
  }
})

test('a bow user leaves enough shooting room for an advancing spear during the draw',()=>{
  const s=createArena({...opts,weapons:{me:'spear',foe:'bow'}})
  s.me.x=30;s.foe.x=55;s.nextAttack=45
  for(let i=0;i<46;i++)stepArena(s,idle)
  assert.equal(s.foe.action,'attack')
  const drawDistance=(s.foe.hitAt-s.foe.since)*29/60
  assert.ok(Math.hypot(s.me.x-s.foe.x,s.me.y-s.foe.y)>s.reach.me+drawDistance)
})

test('after shooting, a bow user can spend a bounded time making room for the next shot',()=>{
  const s=createArena({...opts,weapons:{me:'spear',foe:'bow'}})
  s.me.x=40;s.foe.x=71
  stepArena(s,idle)
  assert.equal(s.foe.action,'attack')
  const next=s.nextAttack
  const draw=(s.foe.hitAt-s.foe.since)/60
  let second=0,distance=0
  while(s.t<=next+45){
    const dx=s.foe.x-s.me.x
    stepArena(s,{...idle,x:dx>15?1:0})
    if(s.foe.action==='attack' && s.foe.since>1){
      second=s.foe.since;distance=dx;break
    }
  }
  assert.ok(second>next,'next shot '+second+' earliest '+next+' gap '+distance)
  assert.ok(second<=next+Math.ceil(draw*60),'retreat cannot delay the shot indefinitely')
})

test('a defender boxed into a corner follows the open wall instead of reversing every step',()=>{
  for(const [fx,mx] of [[96,85],[4,15]])for(const [fy,my] of [[49,42],[3,10]]){
    const s=createArena({...opts,weapons:{me:'spear',foe:'bow'}})
    s.me.x=mx!;s.me.y=my!;s.foe.x=fx!;s.foe.y=fy!;s.nextAttack=100
    for(let i=0;i<90;i++)stepArena(s,idle)
    assert.ok(Math.hypot(s.me.x-s.foe.x,s.me.y-s.foe.y)>20,'corner '+fx+','+fy)
  }
})
