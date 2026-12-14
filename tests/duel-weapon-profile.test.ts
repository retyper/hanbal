import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createArena, stepArena, type Side} from '../src/duel/arena.ts'
import {duelRepresentatives} from '../src/duel/representative-roster.ts'
import {observeRepresentativeAttack, representativeAttackCel} from '../src/duel/representative-motion.ts'
import type {Kit} from '../src/raid/haebi.ts'
import {isRangedWeapon} from '../src/duel/weapon-profile.ts'

const idle={x:0,y:0,guard:false,attack:false}
function strike(kit:Kit, side:Side='me', along=6, cross=0) {
  const s=createArena({seed:3,tier:1,muMe:5,muFoe:5,weapons:{me:kit,foe:kit}})
  const attacker=s[side], defender=s[side==='me'?'foe':'me']
  s.me.x=30; s.foe.x=36
  defender.readyAt=1000
  stepArena(s,{...idle,attack:side==='me'})
  assert.equal(attacker.action,'attack')
  const swing=observeRepresentativeAttack(attacker)!
  defender.x=attacker.x+attacker.faceX*along
  defender.y=attacker.y+cross
  let damage=0
  for(let t=s.t+1;t<=swing.hitAt;t++){
    const hits=stepArena(s,idle)
    if(t<swing.hitAt)assert.equal(hits.length,0)
    else damage=hits[0]?.damage??0
  }
  assert.equal(representativeAttackCel(swing,swing.hitAt),4)
  return {damage,wind:swing.hitAt-swing.since,cycle:swing.readyAt-swing.since}
}

test('ordinary duel attacks use the weapon on both sides, at equal martial skill',()=>{
  for(const side of ['me','foe'] as const){
    const dagger=strike('dagger',side), sword=strike('sword',side), axe=strike('axe',side)
    assert.ok(dagger.wind<sword.wind && sword.wind<axe.wind)
    assert.ok(dagger.cycle<sword.cycle && sword.cycle<axe.cycle)
    assert.ok(dagger.damage<sword.damage && sword.damage<axe.damage)
  }
})

test('every kit reaches its contact boundary and diagonal targets can evade a narrow thrust',()=>{
  const timings=duelRepresentatives.map(hero=>strike(hero.kit))
  for(const field of ['wind','cycle','damage'] as const) {
    assert.equal(new Set(timings.map(t=>t[field])).size,duelRepresentatives.length,field)
  }
  for(const hero of duelRepresentatives){
    const boundary=isRangedWeapon(hero.kit)?hero.reach:hero.reach+2
    assert.ok(strike(hero.kit,'me',boundary).damage>0,hero.kit)
    assert.equal(strike(hero.kit,'me',boundary+.1).damage,0,hero.kit)
  }
  // 유저의 조준은 적장을 따라가므로, 비켜서서 피하는 것은 유저가 맞는 쪽에서 본다 (형 12-14)
  assert.equal(strike('spear','foe',8,5).damage,0)
  assert.ok(strike('axe','foe',8,5).damage>0)
  assert.equal(strike('bow','foe',22,4).damage,0)
  assert.ok(strike('spear','me',8,5).damage>0)
})
