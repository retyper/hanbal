import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createArena,stepArena} from '../src/duel/arena.ts'
import {P} from '../src/tune/params.ts'

const released={x:0,y:0,attack:false,guard:false}
function parry(){
  const arena=createArena({seed:4,muMe:5,muFoe:5,tier:1},undefined,{me:{beats:[.85],duration:1.83},foe:null})
  arena.foe.x=arena.me.x+8
  arena.foe.faceX=-1;arena.foe.action='attack';arena.foe.readyAt=12;arena.foe.hitAt=1
  assert.equal(stepArena(arena,{...released,guard:true})[0]?.contact,'parry')
  return arena
}
test('a released guard alone never starts a representative skill',()=>{
  const a=parry()
  for(let i=0;i<P.duel.hz;i++)assert.ok(!stepArena(a,released).some(s=>s.contact==='grapple'))
  assert.equal(a.foe.hp,a.foe.maxHp)
})
for(const hp of [80,5])test('a confirmed front grapple deals its skill damage on contact and releases once, HP '+hp,()=>{
  const a=parry()
  a.foe.hp=hp
  assert.equal(stepArena(a,{...released,attack:true})[0]?.contact,'grapple')
  const start=a.t, hits:number[]=[]
  for(let i=0;i<Math.round(1.83*P.duel.hz);i++){
    for(const e of stepArena(a,released))if(e.contact==='counterHit')hits.push(a.t-start)
    if(i+1<Math.round(.85*P.duel.hz))assert.equal(a.foe.hp,hp)
  }
  assert.deepEqual(hits,[Math.round(.85*P.duel.hz)])
  assert.equal(a.counter,null)
  assert.equal(a.over,hp===5?'ko':null)
  if(hp===80){
    const x=a.me.x;stepArena(a,{...released,x:-1});assert.ok(a.me.x<x)
  }
})
