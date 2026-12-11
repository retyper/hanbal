import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createArena,stepArena,perfectTicks,ARENA_REACH} from '../src/duel/arena.ts'
import {P} from '../src/tune/params.ts'

const idle={x:0,y:0,attack:false,guard:false}
const regular={seed:11,tier:1,muMe:5,muFoe:5}
const masters=[{...regular,muFoe:10},{...regular,foeParryMaster:true}]
test('master parries every incoming normal hit at close or long range across seeds',()=>{
  for(const opts of masters)for(const range of [ARENA_REACH,43])for(let seed=1;seed<=20;seed++){
    const a=createArena({...opts,seed},{me:range,foe:13})
    a.foe.x=a.me.x+range-2
    a.nextAttack=100
    const strikes=Array.from({length:15},(_,i)=>stepArena(a,{...idle,attack:i===0})).flat()
    assert.deepEqual(strikes.filter(e=>e.target==='foe').map(e=>e.contact),['parry'])
    assert.equal(a.foe.hp,a.foe.maxHp)
  }
})
test('ordinary guard cannot break an elite enemy or grant a free grab, even with full posture',()=>{
  for(const opts of masters){
    const a=createArena(opts)
    a.foe.x=a.me.x+8
    a.foe.posture=P.duel.posture-1
    stepArena(a,idle)
    const impact=a.foe.hitAt
    const events=[]
    while(a.t<impact)events.push(...stepArena(a,{...idle,guard:a.t+1===impact-10}))
    assert.ok(events.some(e=>e.contact==='block'))
    assert.equal(a.counter,null)
  }
})
test('a master can be defeated by a timed player parry and follow-up, including without bespoke art',()=>{
  for(const opts of masters){
    const a=createArena(opts)
    a.foe.x=a.me.x+8
    const events=[]
    while(!a.over){
      const input={...idle,guard:a.foe.action==='attack' && a.foe.hitAt===a.t+1,
        attack:a.counter?.kind==='opening' && a.counter.owner==='me'}
      events.push(...stepArena(a,input))
    }
    assert.equal(a.over,'ko')
    assert.equal(a.me.hp,a.me.maxHp)
    assert.ok(events.some(e=>e.contact==='counterHit'))
    assert.ok(!events.some(e=>e.target==='foe' && e.contact==='hit'))
  }
})
test('unequally skilled fighters get different parry windows and a readable tell remains',()=>{
  assert.ok(perfectTicks(masters[0]!,'me')<perfectTicks(regular,'me'))
  assert.ok(perfectTicks({...regular,muMe:9},'me')>perfectTicks(regular,'me'))
  for(const opts of masters)assert.ok(perfectTicks(opts,'me')>=2)
})

import {duelRepresentatives} from '../src/duel/representative-roster.ts'
import {duelParryMasterOf} from '../src/duel/power.ts'
import {startJumong} from '../src/realm/data/regions/jumong.ts'
import {startTutorial} from '../src/realm/data/regions/tutorial.ts'
import {YEONGNAM_DATA} from '../src/realm/data/regions/yeongnam.ts'
import {HERO_POOL} from '../src/realm/data/heroes-pool.ts'

test('representative starting power agrees with the actual campaign and wanderer data',()=>{
  const heroes=[...YEONGNAM_DATA.HEROES,...HERO_POOL,...Object.values(startJumong(1).heroes),...Object.values(startTutorial(1).heroes)]
  const ids=['anya-1','tut-haebi','wander-04','us-ruler','jm-jumong','chopal-ruler','wander-07','tut-malgalgi']
  duelRepresentatives.forEach((rep,i)=>assert.equal(rep.mu,heroes.find(hero=>hero.id===ids[i])?.mu,rep.name))
  assert.ok(duelParryMasterOf({relics:['dagger']}))
  assert.equal(duelParryMasterOf({relics:['bipa']}),false)
})
