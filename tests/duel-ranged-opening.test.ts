import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createArena,stepArena} from '../src/duel/arena.ts'

const idle={x:0,y:0,attack:false,guard:false}
const options={seed:4,muMe:5,muFoe:5,tier:1}
test('a bell at its effective reach gets its first note off against a straight spear advance',()=>{
  const s=createArena({...options,weapons:{me:'spear',foe:'magic'}})
  s.me.x=35;s.foe.x=62.9
  let first=''
  while(s.t<65 && !first){
    const near=s.foe.x-s.me.x<=s.reach.me
    const events=stepArena(s,{...idle,x:near?0:1,attack:near})
    first=events.find(e=>e.contact==='hit')?.target??''
  }
  assert.equal(first,'me')
})

test('closing before the bell is set can still interrupt its first note',()=>{
  const s=createArena({...options,weapons:{me:'spear',foe:'magic'}})
  s.me.x=35;s.foe.x=54
  const hits=[]
  while(s.t<30)hits.push(...stepArena(s,{...idle,attack:true}))
  assert.equal(hits.find(e=>e.contact==='hit')?.target,'foe')
  assert.ok(s.me.hp===s.me.maxHp)
})

test('a sidestep clears the bell wave inside its range after the cast starts',()=>{
  for(const moving of [false,true]){
    const s=createArena({...options,weapons:{me:'spear',foe:'magic'}})
    s.me.x=35;s.foe.x=53
    stepArena(s,idle)
    const impact=s.foe.hitAt
    assert.ok(impact>1)
    const events=[]
    while(s.t<impact)events.push(...stepArena(s,{...idle,y:moving?1:0}))
    assert.ok(Math.hypot(s.me.x-s.foe.x,s.me.y-s.foe.y)<s.reach.foe)
    assert.equal(events.some(e=>e.contact==='hit' && e.target==='me'),!moving)
  }
})
