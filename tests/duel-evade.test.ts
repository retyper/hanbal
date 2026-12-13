import test from 'node:test'
import assert from 'node:assert/strict'
import {createArena,stepArena} from '../src/duel/arena.ts'
const opts={seed:4,tier:6,muMe:5,muFoe:5}
const idle={x:0,y:0,attack:false,guard:false}
test('evade follows eight normalized input directions; neutral heads toward the opponent',()=>{
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1],[0,0]] as const){
    const s=createArena(opts);s.me.x=50;s.foe.x=25;s.foe.y=38
    const nx=x||y?x:-25,ny=x||y?y:12
    stepArena(s,{...idle,x,y,evadePressed:true})
    for(let i=1;i<12;i++)stepArena(s,idle)
    const ax=s.me.x-50,ay=s.me.y-26
    assert.ok(Math.abs(ax*ny-ay*nx)<.00001 && ax*nx+ay*ny>0)
    assert.ok(Math.abs(Math.hypot(ax,ay)-12)<.001)
    stepArena(s,{...idle,x:-1,evadePressed:true,attack:true})
    assert.equal(s.me.action,'attack','cooldown permits ordinary attacks after the dash')
  }
})
test('a clean evade avoids contact early, can be hit late, and cannot cancel a swing',()=>{
  for(const tick of [3,11]){
    const s=createArena(opts)
    s.foe.x=s.me.x+7
    s.foe.action='attack';s.foe.hitAt=tick;s.foe.readyAt=100
    for(let i=1;i<=tick;i++)stepArena(s,{...idle,evadePressed:i===1})
    if(tick===3)assert.equal(s.me.hp,s.me.maxHp)
    else assert.ok(s.me.hp<s.me.maxHp)
  }
  const s=createArena(opts);stepArena(s,{...idle,attack:true})
  stepArena(s,{...idle,evadePressed:true})
  assert.equal(s.evade,null)
})
