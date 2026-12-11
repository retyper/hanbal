import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHaebi, KIT_RULES, spawnMob, stepHaebi, xpNeeded, type Kit, type HaebiRun, type Mob } from '../src/raid/haebi.ts'
import { HAEBI_ULT as U } from '../src/tune/params.ts'
import { enemyWeaponImpactPose } from '../src/raid/weapon-reaction.ts'

const dt = 1 / 120
const idle = { x: 0, y: 0 }

function start(kit: Kit, representativeImpact?: true, permanentAwake = false) {
  const s = createHaebi(17, 'stage', kit, { kitRules: KIT_RULES, skillMotion: true, phantomRules: '73-PHANTOM', permanentAwake, ...(representativeImpact ? { representativeImpact } : {}) })
  s.spawn = s.nextElite = s.nextBarrage = 1e9
  s.level = U.unlockLevel
  for (const k of Object.keys(s.cool) as (keyof typeof s.cool)[]) s.cool[k] = 100
  return s
}

function target(s: HaebiRun, x: number, y = 0, kind: Mob['kind'] = 'club') {
  spawnMob(s, kind)
  const e = s.enemies.at(-1)!
  e.x = s.x + x
  e.y = s.y + y
  e.hp = e.max = 100000
  return e
}

const contacts = (s: HaebiRun) => s.fx.flatMap(f => f.weaponImpact ? [f.weaponImpact] : [])

for (const [kit, power, weapon, x] of [
  ['axe', 'axe', 'axe', 48],
  ['sword', 'sword', 'sword', 42],
  ['magic', 'bell', 'bell', 48],
  ['whip', 'lash', 'whip', 105],
] as const) test(kit + ' applies its contact only when the actual hit damages an enemy', () => {
  const s = start(kit, true)
  const e = target(s, x)
  const miss = target(s, 800)
  s.cool[power] = 0
  stepHaebi(s, idle, dt)
  assert.ok(e.hp < e.max)
  assert.equal(miss.hp, miss.max)
  assert.deepEqual(contacts(s).map(f => f.weapon), [weapon])
})

for (const [kit, projectile, targetX] of [['bow', 'arrow', 180], ['sling', 'pebble', 180]] as const) {
  test(kit + ' makes no contact while its shot is in flight', () => {
    const s = start(kit, true)
    const e = target(s, targetX)
    s.cool[kit] = 0
    stepHaebi(s, idle, dt)
    assert.ok(s.shots.some(o => o.kind === projectile))
    assert.equal(e.hp, e.max)
    assert.equal(contacts(s).length, 0)
    s.cool[kit] = 100
    for (let i = 0; i < 180 && e.hp === e.max; i++) stepHaebi(s, idle, dt)
    assert.ok(e.hp < e.max)
    assert.equal(contacts(s)[0]?.weapon, kit)
  })
  test(kit + ' misses without making an enemy contact effect', () => {
    const s = start(kit, true)
    const e = target(s, targetX)
    s.cool[kit] = 0
    stepHaebi(s, idle, dt)
    s.cool[kit] = 100
    e.y += 650
    for (let i = 0; i < 120 && s.shots.length > 0; i++) stepHaebi(s, idle, dt)
    assert.equal(e.hp, e.max)
    assert.equal(contacts(s).length, 0)
  })
}

test('phantom ties each of its five impacts to the actual strike tick', () => {
  const s = start('dagger', true)
  for (let i = 0; i < 5; i++) target(s, 70 + i * 12, i % 2 ? 7 : -7, 'shield')
  stepHaebi(s, { ...idle, skill: true }, dt)
  assert.ok(s.cast)
  const damageTicks: number[] = []
  const contactTicks: number[] = []
  const seen = new Set<number>()
  for (let i = 0; i < 700 && (s.cast || s.skillAction); i++) {
    const damageBefore = s.damage
    stepHaebi(s, idle, dt)
    if (s.damage > damageBefore) damageTicks.push(i)
    for (const hit of contacts(s)) {
      assert.equal(hit.weapon, 'dagger')
      if (hit.beat !== undefined && !seen.has(hit.beat)) {
        seen.add(hit.beat)
        contactTicks.push(i)
        assert.ok(s.enemies.some(e => e.hp < e.max))
        assert.equal(hit.beat, s.skillAction?.strike)
      }
    }
  }
  assert.deepEqual([...seen], [0, 1, 2, 3, 4])
  assert.deepEqual(contactTicks, damageTicks)
})

test('steel stands its ground without suppressing the actual weapon contact', () => {
  const s = start('axe', true)
  const armored = target(s, 50, 2, 'iron')
  const normal = target(s, 54, -2)
  s.cool.axe = 0
  stepHaebi(s, idle, dt)
  assert.deepEqual(contacts(s).map(hit => hit.anchored), [true, false])
  assert.ok(normal.x - armored.x > 20)
  const planted = enemyWeaponImpactPose(armored, s.t + .055)!
  const unplanted = enemyWeaponImpactPose(normal, s.t + .055)!
  assert.deepEqual([planted.x, planted.y, planted.tilt], [0, 0, 0])
  assert.ok(unplanted.x > 0)
  assert.ok(unplanted.sy < planted.sy)
})

test('a legacy matching attack still does damage without the opt-in metadata', () => {
  const s = start('axe')
  const e = target(s, 48)
  s.cool.axe = 0
  stepHaebi(s, idle, dt)
  assert.ok(e.hp < e.max)
  assert.equal(contacts(s).length, 0)
})

test('focused bow prepares left and still lands on that side if a fresh right-side target appears', () => {
  const s = start('bow', true)
  s.face = 1
  const left = target(s, -125)
  stepHaebi(s, { ...idle, skill: true }, dt)
  for (let tick = 0; tick < 400 && s.cast; tick++) stepHaebi(s, idle, dt)
  assert.equal(s.skillAction?.signature, true)
  assert.equal(s.skillAction?.castFace, -1)
  assert.ok(Math.cos(s.skillAction!.castAim!) < -.99)
  const right = target(s, 100)
  for (let tick = 0; tick < 350 && !s.skillAction?.released; tick++) {
    assert.equal(s.damage, 0)
    stepHaebi(s, idle, dt)
  }
  assert.ok(s.skillAction?.released)
  assert.ok(left.hp < left.max)
  assert.equal(right.hp, right.max)
  assert.equal(contacts(s)[0]?.weapon, 'bow')
})

test('phantom still hits all eight eligible targets using the five-pose sequence', () => {
  const s = start('dagger', true)
  for (let i = 0; i < U.dagger.targets; i++) target(s, 60 + i * 48, i % 2 ? 3 : -3, 'shield')
  stepHaebi(s, { ...idle, skill: true }, dt)
  const landed: number[] = []
  for (let tick = 0; tick < 700 && (s.cast || s.skillAction); tick++) {
    stepHaebi(s, idle, dt)
    const contact = contacts(s).find(hit => hit.time === s.t)
    if (contact) landed.push(contact.beat!)
  }
  assert.deepEqual(landed, [0, 1, 2, 3, 4, 0, 1, 2])
})

for (const kit of ['axe', 'sword', 'bow', 'magic', 'sling', 'whip', 'dagger'] as const) {
  test(kit + ' queues an earned level choice until the normal manual art settles', () => {
    const s = start(kit, true)
    target(s, 80, 0, 'shield')
    stepHaebi(s, { ...idle, skill: true }, dt)
    assert.ok(s.cast)
    s.drops.push({ x: s.x, y: s.y, value: xpNeeded(s), age: 0 })
    let released = false
    for (let tick = 0; tick < 500 && (s.cast || s.skillAction); tick++) {
      stepHaebi(s, idle, dt)
      if (s.skillAction?.released) released = true
      if (s.cast || s.skillAction) assert.equal(s.offers.length, 0)
    }
    assert.ok(released)
    assert.ok(s.offers.length)
    assert.equal(s.skillAction, undefined)
    assert.equal(s.cast, null)
  })
}

test('a representative cast keeps a chest choice queued and counts its gold once', () => {
  const s = start('axe', true)
  target(s, 80, 0, 'shield')
  stepHaebi(s, { ...idle, skill: true }, dt)
  const chest: NonNullable<HaebiRun['chests']>[number] = {
    id: 9, eliteId: 9, x: s.x, y: s.y, bornAt: s.t, state: 'ground', choicesRemaining: 1, gold: 5, large: false,
  }
  s.chests = [chest]
  stepHaebi(s, idle, dt)
  assert.equal(chest.state, 'opened')
  assert.equal(s.chestGold, 5)
  assert.equal(s.offers.length, 0)
  for (let tick = 0; tick < 500 && (s.cast || s.skillAction); tick++) stepHaebi(s, idle, dt)
  assert.equal(s.choiceOrigin, 'chest')
  assert.ok(s.offers.length)
  assert.equal(s.chestGold, 5)
})

test('awakening keeps the existing choice timing for a representative', () => {
  const s = start('axe', true, true)
  stepHaebi(s, { ...idle, skill: true }, dt)
  assert.ok(s.cast?.awakened)
  s.drops.push({ x: s.x, y: s.y, value: xpNeeded(s), age: 0 })
  stepHaebi(s, idle, dt)
  assert.ok(s.offers.length)
  assert.ok(s.cast)
})
