import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHaebi, spawnMob, stepHaebi, KITS, type Kit } from '../src/raid/haebi.ts'
import { SKILL_BEATS, skillRigFrame, type SkillAction } from '../src/raid/skill-motion.ts'
import { HAEBI_ULT as U } from '../src/tune/params.ts'

const dt = 1 / 120
const idle = { x: 0, y: 0 }
for (const kit of Object.keys(KITS) as Kit[]) test(kit + ' plays its action after the cut-in and before the release', () => {
  const s = createHaebi(17, 'stage', kit, { skillMotion: true, phantomRules: '73-PHANTOM' })
  s.spawn = s.nextElite = s.nextBarrage = 1e9
  s.level = U.unlockLevel
  for (const key of Object.keys(s.cool) as (keyof typeof s.cool)[]) s.cool[key] = 100
  for (let i = 0; i < 6; i++) {
    spawnMob(s, 'shield')
    const mob = s.enemies.at(-1)!
    mob.x = s.x + 85 + i * 8; mob.y = s.y; mob.hp = mob.max = 1e5
  }
  stepHaebi(s, { ...idle, skill: true }, dt)
  assert.ok(s.cast)
  for (let i = 0; i < 600 && s.cast; i++) stepHaebi(s, idle, dt)
  assert.ok(s.skillAction, 'the cut-in must hand over to a character action')
  assert.equal(s.damage, 0)
  const origin = [s.x, s.y], poses = new Set<number>()
  let released = false, landed = false
  for (let i = 0; i < 450 && s.skillAction; i++) {
    stepHaebi(s, idle, dt)
    if (s.skillAction?.released && !released) {
      released = true
      assert.ok(Math.abs(s.skillAction.elapsed - SKILL_BEATS[kit].contact) <= dt + 1e-9)
      assert.ok(s.fx.some(f => f.ult === kit), 'release produces the first effect on the contact tick')
    }
    if (!released) {
      assert.equal(s.damage, 0)
      assert.equal(s.fx.some(f => f.ult === kit), false)
    }
    if (s.skillAction?.strike !== undefined) poses.add(s.skillAction.strike)
    if (s.skillAction?.landAt !== undefined) landed = true
  }
  assert.ok(released); assert.equal(s.skillAction, undefined)
  if (kit === 'dagger') { assert.equal(poses.size, 5); assert.ok(landed); assert.deepEqual([s.x, s.y], origin) }
})


test('a phantom cast with no targets lands and recovers without a hit', () => {
  const s = createHaebi(19, 'stage', 'dagger', { skillMotion: true })
  s.spawn = s.nextElite = s.nextBarrage = 1e9
  s.level = U.unlockLevel
  stepHaebi(s, { ...idle, skill:true }, dt)
  let landed = false
  for (let i=0; i<350; i++) {
    stepHaebi(s,idle,dt)
    if (s.skillAction?.landAt !== undefined) landed = true
  }
  assert.ok(landed); assert.equal(s.damage,0); assert.equal(s.skillAction,undefined)
})

test('spear holds both grips overhead and makes ground contact only at the release', () => {
  const frame = (elapsed: number) => skillRigFrame('spear', { elapsed } as SkillAction).pose
  const high = frame(.35)
  assert.deepEqual(frame(.60),high)
  assert.ok(high.hand[1] < high.shoulder[1] && high.rearHand[1] < high.shoulder[1])
  assert.ok(Math.max(high.foot[1],high.rearFoot[1]) < -25)
  assert.notDeepEqual(frame(.69),frame(SKILL_BEATS.spear.contact))
  assert.equal(frame(.70).foot[1], -1)
})

test('phantom has five silhouettes and its landing has a free hand on the foot line', () => {
  const cut = (strike: number) => skillRigFrame('dagger', {elapsed:.4,released:true,strike} as SkillAction).pose
  assert.equal(new Set([0,1,2,3,4].map(i=>JSON.stringify(cut(i)))).size,5)
  const land=skillRigFrame('dagger',{elapsed:.81,landAt:.8,released:true} as SkillAction).pose
  assert.equal(land.hand[1],-1); assert.ok(land.foot[0] - land.rearFoot[0] > 45)
})
