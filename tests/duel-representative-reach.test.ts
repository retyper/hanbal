import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createArena, stepArena} from '../src/duel/arena.ts'
import {duelRepresentative} from '../src/duel/representative-roster.ts'

function release(weapon:string, distance:number, guard=false){
  const hero=duelRepresentative(weapon)!
  const s=createArena({seed:4,tier:0,muMe:5,muFoe:5},{me:hero.reach,foe:13})
  s.me.x=10; s.foe.x=10+distance
  s.foe.readyAt=100
  s.me.hitAt=1; s.me.action='attack'; s.me.readyAt=20
  if(guard){s.foe.action='guard';s.foePlan='parry';s.seenSwing=s.me.since}
  const strikes=stepArena(s,{x:0,y:0,attack:false,guard:false})
  return {s,strikes}
}
test('a bow reaches a distant rival along the committed line, melee falls short',()=>{
  assert.equal(release('jumong',32).strikes[0]?.contact,'hit')
  assert.equal(release('ara',32).strikes.length,0)
  assert.equal(release('jumong',48).strikes.length,0)
})
test('a ranged parry cannot pull two distant rivals into a grapple',()=>{
  const {s,strikes}=release('jumong',32,true)
  assert.equal(strikes[0]?.contact,'parry')
  assert.equal(s.counter,null)
})
