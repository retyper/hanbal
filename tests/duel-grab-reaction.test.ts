import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createArena, opponent, stepArena} from '../src/duel/arena.ts'
import {grabReaction} from '../src/duel/grab-reaction.ts'
import {representativeGrab} from '../src/duel/representative-motion.ts'
import {duelRepresentatives} from '../src/duel/representative-roster.ts'
import {LEGACY_ATLAS,pxAtlas} from '../src/duel/fighter-motion.ts'
import {P} from '../src/tune/params.ts'

for (const hero of duelRepresentatives) for (const owner of ['me','foe'] as const) {
  test(hero.kit+' reacts only to confirmed contact, owner '+owner,()=>{
    const move = representativeGrab(hero.sprite)!
    const s = createArena({muMe:5,muFoe:5,tier:0,seed:7},undefined,{me:move,foe:move})
    const victim = opponent(owner)
    s.counter = {kind:'grapple',owner,since:s.t,breaksPosture:false}
    const beats:number[] = []
    while (s.counter) {
      const hp = s[victim].hp
      const strikes = stepArena(s,{x:0,y:0,attack:false,guard:false})
      if (!s.counter || s.counter.kind !== 'grapple') break
      const pose = grabReaction(move,LEGACY_ATLAS,s.t,s.counter.lastBeat,P.duel.hz,false)
      if (strikes.some(strike=>strike.contact==='counterHit')) {
        assert.ok(s[victim].hp<hp && pose.lean>0)
        assert.equal(pose.frame,LEGACY_ATLAS.hit)
        assert.equal(s.counter.lastBeat,beats.length)
        beats.push(s.t)
      } else if (!beats.length) {
        assert.equal(pose.lean,0)
        assert.equal(pose.frame,LEGACY_ATLAS.idle[0])
      }
    }
    assert.deepEqual(beats,move.beats.map(t=>Math.round(t*P.duel.hz)))
    const end = grabReaction(move,LEGACY_ATLAS,Math.round(move.duration*P.duel.hz),beats.length-1,P.duel.hz,false)
    assert.equal(end.frame,LEGACY_ATLAS.idle[0])
    assert.equal(end.push,0)
    assert.equal(end.slide,1)
  })
}

test('each whip lash compresses then recoils before the next contact',()=>{
  const move = representativeGrab('malgalgi')!
  const atlas = pxAtlas('haebi')
  const hz = P.duel.hz
  const beatTicks = move.beats.map(t=>Math.round(t*hz))
  for (const [beat,t] of beatTicks.entries()) {
    const contact = grabReaction(move,atlas,t,beat,hz,false)
    const recoil = grabReaction(move,atlas,(beatTicks[beat+1] ?? t+9)-1,beat,hz,false)
    assert.equal(contact.frame,atlas.plan!.hurt![0])
    assert.equal(recoil.frame,atlas.plan!.hurt![1])
  }
  const afterLethal = grabReaction(move,atlas,beatTicks.at(-1)!+hz,0,hz,true)
  assert.equal(afterLethal.frame,atlas.hit)
})
