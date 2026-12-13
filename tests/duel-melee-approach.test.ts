import test from 'node:test'
import assert from 'node:assert/strict'
import {createArena,stepArena} from '../src/duel/arena.ts'
import {representativeGrab} from '../src/duel/representative-motion.ts'

const opts={muMe:5,muFoe:5,seed:4,tier:6}
test('holding a direction and a melee attack closes on Gaon between swings',()=>{
  const s=createArena({...opts,weapons:{me:'dagger',foe:'magic'}},undefined,
    {me:representativeGrab('sori'),foe:representativeGrab('gaon')})
  let hits=0
  while(!s.over){
    const events=stepArena(s,{x:s.foe.x-s.me.x,y:s.foe.y-s.me.y,attack:true,guard:false})
    hits+=events.filter(e=>e.target==='foe' && e.contact==='hit' && e.damage===7).length
  }
  assert.ok(hits>0,'unblocked dagger hits: '+hits)
})
test('a deliberate swing still starts immediately and holding attack alone repeats in place',()=>{
  const s=createArena({...opts,weapons:{me:'dagger',foe:'magic'}})
  const origin=s.me.x
  stepArena(s,{x:1,y:0,attack:true,guard:false})
  assert.equal(s.me.action,'attack')
  for(let i=0;i<22;i++)stepArena(s,{x:0,y:0,attack:true,guard:false})
  assert.equal(s.me.x,origin)
  assert.ok(s.me.since>1)
})
