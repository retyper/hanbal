import assert from 'node:assert/strict'
import test from 'node:test'
import { createArena, stepArena, type Strike } from '../src/duel/arena.ts'
import { daggerContactGeometry, projectArenaPoint } from '../src/duel/contact-geometry.ts'

const idle = { x: 0, y: 0, attack: false, guard: false }
const tap = { ...idle, attack: true, attackPressed: true }
const sprites = { me: 'sori', foe: 'gaon' }
const opts = { seed: 4, tier: 1, muMe: 4, muFoe: 2, weapons: { me: 'dagger', foe: 'magic' } } as const

function setup(x: number, depth = 0, face = 1, width = 1000, height = 428, master = false) {
  const arena = createArena({ ...opts, foeParryMaster: master }, undefined, undefined, {
    sprites, representative: true, px: true, viewport: { width, height },
  })
  Object.assign(arena.me, { x: 50, y: 26 })
  Object.assign(arena.foe, { x: 50 + x * face, y: 26 + depth, faceX: -face, readyAt: 1000 })
  return arena
}

function swing(arena: ReturnType<typeof createArena>, parry = false): Strike[] {
  stepArena(arena, tap)
  const out: Strike[] = []
  while (arena.t < arena.me.readyAt && arena.t < 1000) {
    if (parry) Object.assign(arena, { foePlan: 'parry' }), Object.assign(arena.foe, { action: 'guard', since: arena.t, readyAt: 1000 })
    out.push(...stepArena(arena, idle))
  }
  return out
}

test('Gaon guard can be struck on her new coat and bracing hand, but the hanging bell is outside her body', () => {
  const arena = setup(9)
  Object.assign(arena.me, {action:'attack',since:0,hitAt:12,readyAt:24})
  Object.assign(arena.foe, {action:'guard',since:0,readyAt:24})
  arena.swings.me = {since:0,hitAt:12,readyAt:24,face:1,aimX:1,aimY:0,row:0}
  arena.t = 12
  const trace = daggerContactGeometry(arena,'me')
  assert.ok(trace)
  const base = projectArenaPoint(arena.foe,{width:1000,height:428})
  const contains = (x:number,y:number) => trace.body.some(poly => {
    const xs=poly.map(p=>p.x), ys=poly.map(p=>p.y)
    const px=base.x-(x-83), py=base.y+y-150
    return px>=Math.min(...xs) && px<=Math.max(...xs) && py>=Math.min(...ys) && py<=Math.max(...ys)
  })
  assert.ok(contains(51,112),'painted front hem')
  assert.ok(contains(98,56),'bracing fingers')
  assert.ok(!contains(119,48),'bell outside the hands')
})

test('at dagger release a blade can reach past the old radius in both facings', () => {
  for (const face of [-1, 1]) {
    const arena = setup(12.5, 0, face)
    const strikes = swing(arena)
    assert.equal(strikes.length, 1, 'facing ' + face)
    assert.equal(strikes[0]?.contact, 'hit')
    assert.ok(strikes[0]?.point, 'impact point')
    assert.equal(arena.foe.maxHp - arena.foe.hp, 6)
  }
})

test('a dagger drawn past a very close body and away at deep angles does not hit', () => {
  for (const [x, depth] of [[4, 0], [8, 6], [8, -6], [15.5, 0]] as const) {
    const arena = setup(x, depth)
    assert.deepEqual(swing(arena), [], 'x/depth ' + [x, depth])
    assert.equal(arena.foe.hp, arena.foe.maxHp)
  }
})

test('the edge of the new standing silhouette is reachable at 15 units and clears at 15.5', () => {
  const near = setup(15)
  const hit = swing(near)[0]
  assert.equal(hit?.contact,'hit')
  assert.ok(hit?.point)
  assert.deepEqual(swing(setup(15.5)),[])
})

test('the second blade has its own shape and the viewport does not decide damage', () => {
  const points: Array<{ x: number, y: number }> = []
  for (const [width, height] of [[1000, 428], [1440, 900], [844, 390]]) {
    const arena = setup(12.5, 0, 1, width, height)
    const first = swing(arena)
    assert.equal(first[0]?.contact, 'hit')
    points.push(first[0]!.point!)
    const second = swing(arena)
    assert.deepEqual(second, [], 'rising blade has shorter forward reach')
    assert.equal(arena.foe.maxHp - arena.foe.hp, 6)
  }
  assert.notDeepEqual(points[0], points[1])
})

test('master parry still requires the blade to reach the braced target', () => {
  const near = setup(9, 0, 1, 1000, 428, true)
  assert.equal(swing(near, true)[0]?.contact, 'parry')
  assert.equal(near.foe.hp, near.foe.maxHp)
  const far = setup(9, 7, 1, 1000, 428, true)
  assert.deepEqual(swing(far, true), [])
  assert.equal(far.counter, null)
})

test('holding movement and attack reaches a moving Gaon across seeds and difficulties', () => {
  for (const tier of [0, 3, 6]) {
    for (const seed of [1, 4, 8, 12]) {
      const arena = createArena({ ...opts, tier, seed }, undefined, undefined, {
        sprites, representative: true, px: true, viewport: { width: 844, height: 390 },
      })
      const strikes: Strike[] = []
      for (let tick = 0; tick < 115; tick++) strikes.push(...stepArena(arena, { ...idle, x: 1, attack: true }))
      assert.ok(arena.me.x > 28)
      assert.ok(strikes.some(strike => strike.target === 'foe' && strike.contact === 'hit' && strike.point),
        'tier/seed ' + [tier, seed])
    }
  }
})

function cpuSori() {
  return createArena({ ...opts, tier: 6, muMe: 2, muFoe: 4, weapons: { me: 'magic', foe: 'dagger' } },
    undefined, undefined, { sprites: { me: 'gaon', foe: 'sori' }, representative: true, px: true,
      viewport: { width: 1440, height: 900 } })
}

test('CPU Sori closes to visible range and a timed evade can pass through that blade', () => {
  const normal = cpuSori()
  const strikes: Strike[] = []
  for (let tick = 0; tick < 100; tick++) strikes.push(...stepArena(normal, idle))
  assert.ok(strikes.some(strike => strike.target === 'me' && strike.contact === 'hit' && strike.point))

  const evaded = cpuSori()
  while (evaded.foe.hitAt < 0 && evaded.t < 90) stepArena(evaded, idle)
  assert.ok(evaded.foe.hitAt > 0, 'CPU Sori started her swing')
  while (evaded.t < evaded.foe.hitAt - 1) stepArena(evaded, idle)
  const impact = evaded.foe.hitAt
  assert.deepEqual(stepArena(evaded, { ...idle, x: 1, evadePressed: true }), [])
  assert.equal(evaded.lastDaggerContact?.tick, impact)
  assert.ok(evaded.lastDaggerContact?.point, 'the blade would have reached the dodging sprite')
  assert.deepEqual(stepArena(evaded, idle), [])
  assert.equal(evaded.me.hp, evaded.me.maxHp)
})

test('a forward dagger combo recovers attack opportunities against a retreat with slight depth drift', () => {
  const scenarios = [
    { width: 1000, height: 470, depthTicks: 4, depth: -1, seed: 4 },
    { width: 1280, height: 720, depthTicks: 3, depth: 1, seed: 17 },
  ]
  for (const { width, height, depthTicks, depth, seed } of scenarios) {
    const arena = createArena({ ...opts, tier: 6, seed }, undefined, undefined, {
      sprites, representative: true, px: true, viewport: { width, height }, companion: true,
    })
    for (let t = 0; t < depthTicks; t++) stepArena(arena, { ...idle, y: depth })
    const forward = { ...idle, x: 1 }
    const gap = () => (arena.foe.x - arena.me.x) * .86 * Math.min(width, height * 1000 / 428) / 100
    for (let t = 0; t < 198 && gap() > 145; t++) stepArena(arena, forward)
    let attacks = 0
    const strikes: Strike[] = []
    // With the new guard silhouette the first attack in seed 4 meets the
    // bracing hand. Include its full counter and the player's next swing.
    for (let t = 0; t < 150; t++) {
      strikes.push(...stepArena(arena, { ...forward, attack: true }))
      if (arena.me.action === 'attack' && arena.me.since === arena.t) attacks++
    }
    assert.ok(attacks >= 2, 'repeat swings for seed ' + seed + ': ' + attacks)
    if (seed === 4) assert.ok(strikes.some(strike => strike.contact === 'parry' && strike.point))
    assert.ok(strikes.some(strike => strike.target === 'foe' && strike.contact === 'hit' && strike.point),
      'verified blade contact for seed ' + seed)
  }
})
