import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createArena,stepArena,perfectTicks,ARENA_REACH} from '../src/duel/arena.ts'
import {P} from '../src/tune/params.ts'

const idle={x:0,y:0,attack:false,guard:false}
const regular={seed:11,tier:1,muMe:5,muFoe:5}
const masters=[{...regular,muFoe:10},{...regular,foeParryMaster:true}]
/** 멀쩡히 친 한 대를 적장이 어떻게 받나 (형 12-14 「적한테 내 평타가 안먹히는거 개빡침」) */
function answers(opts: typeof masters[number] | typeof regular, swings=240){
  const seen: string[]=[]
  for(let seed=1;seed<=swings;seed++){
    const a=createArena({...opts,seed},{me:ARENA_REACH,foe:13})
    a.foe.x=a.me.x+ARENA_REACH-3
    a.nextAttack=1000
    const strikes=Array.from({length:30},(_,i)=>stepArena(a,{...idle,attack:i===0})).flat()
    seen.push(strikes.find(e=>e.target==='foe')?.contact ?? 'miss')
  }
  return (kind:string)=>seen.filter(x=>x===kind).length/swings
}
test('a master defends more than others, yet more than a third of plain swings still land',()=>{
  const plain=answers(regular)
  for(const opts of masters){
    const of=answers(opts)
    assert.ok(of('hit')>.35,'hit '+of('hit'))
    assert.ok(of('parry')>0 && of('parry')<.35,'parry '+of('parry'))
    assert.ok(of('hit')<plain('hit'))
  }
  assert.ok(plain('hit')>.55,'regular '+plain('hit'))
})
test('after two defended swings in a row the next plain swing lands',()=>{
  for(const opts of masters)for(let seed=1;seed<=40;seed++){
    const a=createArena({...opts,seed},{me:ARENA_REACH,foe:13})
    a.foe.x=a.me.x+ARENA_REACH-3; a.nextAttack=1000; a.foeRun=P.duel.foeRunMax
    const strikes=Array.from({length:30},(_,i)=>stepArena(a,{...idle,attack:i===0})).flat()
    assert.equal(strikes.find(e=>e.target==='foe')?.contact,'hit','seed '+seed)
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
