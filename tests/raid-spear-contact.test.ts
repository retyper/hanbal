import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHaebi, stepHaebi, xpNeeded } from '../src/raid/haebi.ts'
import { SKILL_BEATS, type SkillAction } from '../src/raid/skill-motion.ts'
import { skillCel } from '../src/raid/skill-cels.ts'

test('spear contact holds its full silhouette for three 60 Hz frames, then releases', () => {
  const cel = (t: number) => skillCel('spear', { elapsed: t } as SkillAction)
  const impact = SKILL_BEATS.spear.contact
  assert.equal(cel(impact), 9)
  assert.equal(cel(impact + 2 / 60), 9)
  assert.notEqual(cel(impact + .09), 9)
})

for (const uninterrupted of [true,false]) test('reward offer timing, continuous cast '+uninterrupted, () => {
  const s = createHaebi(27,'stage','spear',{skillMotion:true,...(uninterrupted ? {finishSpearCast:true as const} : {})})
  s.spawn = s.nextElite = s.nextBarrage = 1e9
  s.level = 2
  const input = { x:0, y:0 }
  stepHaebi(s,{...input,skill:true},1/120)
  assert.ok(s.cast)
  s.xp = xpNeeded(s)
  stepHaebi(s,input,1/120)
  if (!uninterrupted) { assert.ok(s.offers.length); return }
  assert.equal(s.offers.length,0)
  for(let i=0; i<500 && !s.offers.length; i++) {
    if (s.skillAction || s.cast) assert.ok(s.xp >= xpNeeded(s))
    stepHaebi(s,input,1/120)
  }
  assert.ok(s.offers.length)
  assert.equal(s.skillAction,undefined)
  assert.equal(s.cast,null)
})

test('a chest picked up during the dive pays once and offers the choice after landing', () => {
  const s = createHaebi(91,'stage','spear',{skillMotion:true,finishSpearCast:true})
  s.spawn = s.nextElite = s.nextBarrage = 1e9
  s.level = 3
  const input = { x:0, y:0 }
  stepHaebi(s,{...input,skill:true},1/120)
  for(let i=0;i<400 && !s.skillAction;i++) stepHaebi(s,input,1/120)
  assert.ok(s.skillAction)
  const chest = {id:1,eliteId:8,x:s.x,y:s.y,bornAt:s.t,state:'ground' as const,choicesRemaining:1,gold:3,large:false}
  s.chests = [chest]
  stepHaebi(s,input,1/120)
  assert.equal(chest.state,'opened')
  assert.equal(s.chestGold,3)
  assert.equal(s.offers.length,0)
  for(let i=0;i<300 && !s.offers.length;i++) stepHaebi(s,input,1/120)
  assert.equal(s.skillAction,undefined)
  assert.equal(s.choiceOrigin,'chest')
  assert.ok(s.offers.length)
  assert.equal(s.chestGold,3)
})

for (const face of [-1, 1] as const) test('the three shockwaves remember the striking side '+face, () => {
  const s = createHaebi(102, 'stage', 'spear', { skillMotion: true })
  s.level = 8
  s.spawn = s.nextElite = s.nextBarrage = 1e9
  s.face = face
  const input = { x:0, y:0, dash:false, skill:false, wake:false }
  stepHaebi(s, {...input, skill:true}, 1/120)
  const pulses = new Map<number, number|undefined>()
  for(let i=0; i<520; i++) {
    stepHaebi(s, input, 1/120)
    for(const fx of s.fx) if(fx.ult==='spear') pulses.set(fx.angle, fx.face)
    if(pulses.size) s.face = face===1 ? -1 : 1
  }
  assert.deepEqual([...pulses.values()], [face,face,face])
})
