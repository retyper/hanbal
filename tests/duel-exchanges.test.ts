import test from 'node:test'
import assert from 'node:assert/strict'
import {createArena, stepArena} from '../src/duel/arena.ts'

const idle={x:0,y:0,attack:false,guard:false}
const opts={seed:4,tier:1,muMe:5,muFoe:5}

test('a normal CPU can miss, block or parry a telegraphed axe strike',()=>{
  const observed=new Set<string>()
  for(let seed=1;seed<=128;seed++){
    const s=createArena({...opts,seed,weapons:{me:'axe',foe:'sword'}})
    s.foe.x=s.me.x+8
    s.nextAttack=150
    stepArena(s,{...idle,attack:true})
    const impact=s.me.hitAt
    while(s.t<impact){
      for(const e of stepArena(s,idle))if(e.target==='foe')observed.add(e.contact)
    }
  }
  assert.deepEqual([...observed].sort(),['block','hit','parry'])
})

test('two committed strikes landing on the same tick both deal damage, including a double KO',()=>{
  for(const lethal of [false,true]){
    const s=createArena(opts)
    s.foe.x=s.me.x+8
    if(lethal)s.me.hp=s.foe.hp=1
    stepArena(s,idle)
    const impact=s.foe.hitAt
    while(s.t<impact-11)stepArena(s,idle)
    stepArena(s,{...idle,attack:true})
    assert.equal(s.me.hitAt,impact)
    while(s.t<impact-1)stepArena(s,idle)
    const strikes=stepArena(s,idle)
    assert.deepEqual(strikes.map(e=>[e.target,e.contact,e.damage]),[['foe','hit',12],['me','hit',12]])
    assert.equal(s.over,lethal?'draw':null)
  }
})

test('being hit after releasing a heavy swing does not refund its recovery',()=>{
  const s=createArena({...opts,weapons:{me:'axe',foe:'dagger'}})
  s.foe.x=s.me.x+8
  s.nextAttack=200
  stepArena(s,{...idle,attack:true})
  const ready=s.me.readyAt
  // Model a returning contact after the axe was already released.
  s.t=s.me.hitAt+1
  s.foe.action='attack';s.foe.hitAt=s.t+1;s.foe.readyAt=s.t+10
  assert.ok(stepArena(s,idle).some(e=>e.target==='me'&&e.contact==='hit'))
  assert.ok(s.me.readyAt>=ready)
})
