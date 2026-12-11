import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHaebi, spawnMob, stepHaebi, KITS, type Kit } from '../src/raid/haebi.ts'
import { SKILL_BEATS, skillRigFrame, type SkillAction } from '../src/raid/skill-motion.ts'
import { brakeTravel, spatialSkillPose } from '../src/raid/skill-space.ts'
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
  assert.deepEqual(frame(.45),high)
  assert.ok(high.hand[1] < high.shoulder[1] && high.rearHand[1] < high.shoulder[1])
  assert.ok(Math.max(high.foot[1],high.rearFoot[1]) < -25)
  assert.notDeepEqual(frame(.69),frame(SKILL_BEATS.spear.contact))
  assert.equal(frame(.70).foot[1], -1)
})

test('phantom has five silhouettes and its landing has a free hand on the foot line', () => {
  const cut = (strike: number) => skillRigFrame('dagger', {elapsed:.4,released:true,strike} as SkillAction).pose
  assert.equal(new Set([0,1,2,3,4].map(i=>JSON.stringify(cut(i)))).size,5)
  const land=skillRigFrame('dagger',{elapsed:.89,landAt:.8,released:true} as SkillAction).pose
  assert.equal(land.hand[1],-1); assert.ok(land.foot[0] - land.rearFoot[0] > 45)
})

test('spear loads over planted feet and uncoils through the toe rather than popping up', () => {
  const frame = (elapsed: number) => skillRigFrame('spear', { elapsed } as SkillAction).pose
  assert.ok(frame(.12).hip[1] > frame(.05).hip[1])
  assert.ok(frame(.18).hip[1] < frame(.14).hip[1])
  assert.equal(frame(.18).rearFoot[1], -1)
  assert.ok(frame(.225).foot[1] < frame(.18).foot[1])
  assert.ok(frame(.68).hip[1] > frame(.65).hip[1])
})

test('phantom follows through after each hit and plants the hand before folding in the legs', () => {
  for (let strike = 0; strike < 5; strike++) {
    const strikeAt = .34 + strike * .07
    const f = (age: number) => skillRigFrame('dagger', { elapsed:strikeAt+age, released:true, strike, strikeAt } as SkillAction).pose
    assert.notDeepEqual(f(.035), f(.001))
    assert.notDeepEqual(f(.060), f(.035))
  }
  const landing = (age: number) => skillRigFrame('dagger', { elapsed:1+age, landAt:1, released:true } as SkillAction).pose
  assert.ok(landing(.004).hand[1] < -2)
  assert.equal(landing(.085).hand[1], -1)
  assert.ok(landing(.12).hip[1] > landing(.085).hip[1])
})

test('the shaft has fixed length in three dimensions during the whole swing', () => {
  for (let tick=0;tick<108;tick++) {
    const action={elapsed:tick/100} as SkillAction
    const body=spatialSkillPose('spear',skillRigFrame('spear',action).pose,action)
    const length=Math.hypot(...body.tip.map((v,i)=>v-body.butt[i]!))
    if (tick>=70 && tick<=82) {
      assert.ok(Math.abs(body.tip[0]-71)<.001)
      assert.ok(Math.abs(body.tip[1]+1)<.001)
    }
    assert.ok(Math.abs(length-87)<.05, 'shaft length at '+action.elapsed+': '+length)
  }
})

test('the far and near shoulders change order during the phantom chain', () => {
  const shoulderDepth=[0,1,2,3,4].map(strike=>{
    const action={elapsed:.42, strikeAt:.40, strike} as SkillAction
    const p=spatialSkillPose('dagger',skillRigFrame('dagger',action).pose,action)
    return p.frontShoulder[2]-p.rearShoulder[2]
  })
  assert.ok(Math.min(...shoulderDepth)<-7 && Math.max(...shoulderDepth)>7)
})

test('the actor slides after palm contact and comes to rest at the actual origin', () => {
  for (const dx of [-95,95,0]) {
    const at=(t:number)=>brakeTravel(dx,32,t,45)
    assert.deepEqual([at(0).x,at(0).y],[dx,32])
    assert.ok(at(.04).lift>0 && at(.075).lift===0)
    const a=at(.075).remaining,b=at(.1).remaining,c=at(.125).remaining
    assert.ok(a>b && b>c && a-b>b-c)
    assert.equal(at(.2).remaining,0)
  }
  assert.equal(brakeTravel(0,0,.04,45).lift,0)
})

test('the long end of the raised staff crosses behind, overhead and far ahead before contact', () => {
  const axis = (t: number) => {
    const p=skillRigFrame('spear',{elapsed:t} as SkillAction).pose
    return Math.atan2(p.hand[1]-p.rearHand[1],p.hand[0]-p.rearHand[0])
  }
  assert.ok(Math.cos(axis(.37)) < -.8, 'long striking end trails behind the jumper')
  assert.ok(Math.sin(axis(.59)) < -.8, 'shaft passes overhead')
  assert.ok(Math.cos(axis(.70)) > .82, 'swing lands well in front rather than pointing straight down')
})
