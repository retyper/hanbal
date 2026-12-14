import assert from 'node:assert/strict'
import test from 'node:test'
import type { Kit } from '../src/raid/haebi.ts'
import { createArena, stepArena, type Strike } from '../src/duel/arena.ts'

const idle = { x: 0, y: 0, attack: false, guard: false }
const opts = { seed: 4, tier: 1, muMe: 5, muFoe: 5 }

test('Sori can tap once after walking up to Gaon and reach her body', () => {
  const arena = createArena({ ...opts, tier: 6, muMe: 4, muFoe: 2,
    weapons: { me: 'dagger', foe: 'magic' } })
  while (arena.t < 62) {
    stepArena(arena, { ...idle, x: arena.t >= 3 ? 1 : 0 })
  }
  stepArena(arena, { ...idle, attack: true, attackPressed: true })
  const impact = arena.me.hitAt
  const initialHp = arena.foe.hp
  const strikes: Strike[] = []
  while (arena.t < impact) strikes.push(...stepArena(arena, idle))
  const distance = Math.hypot(arena.me.x - arena.foe.x, arena.me.y - arena.foe.y)
  assert.ok(distance > arena.reach.me && distance < arena.reach.me + 2, 'center distance ' + distance)
  assert.ok(strikes.some(strike => strike.target === 'foe' && strike.contact === 'hit'))
  assert.equal(arena.foe.hp, initialHp - 6)
})

function swing(kit: Kit, angle: number, excess: number, master = false) {
  const arena = createArena({ ...opts, weapons: { me: kit, foe: 'magic' }, foeParryMaster: master })
  const distance = arena.reach.me + excess
  Object.assign(arena.me, { x: 50, y: 26 })
  Object.assign(arena.foe, {
    x: arena.me.x + Math.cos(angle) * distance,
    y: arena.me.y + Math.sin(angle) * distance,
    readyAt: 90,
  })
  stepArena(arena, { ...idle, attack: true, attackPressed: true })
  const strikes: Strike[] = []
  const impact = arena.me.hitAt
  while (arena.t < impact) {
    // 적장의 패링은 휘두름마다 미리 정한다 (foePlan)
    if (master) Object.assign(arena, { foePlan: 'parry' }, arena.t === impact - 1 ? { guardAt: -1 } : {}), Object.assign(arena.foe, { action: 'guard', since: arena.t, readyAt: 90 })
    strikes.push(...stepArena(arena, idle))
  }
  return { arena, strikes }
}

test('the body edge can take dagger, sword and spear hits from any bearing', () => {
  for (const kit of ['dagger', 'sword', 'spear'] as const) {
    for (let direction = 0; direction < 8; direction++) {
      const angle = direction * Math.PI / 4
      const label = kit + ' bearing ' + direction
      assert.equal(swing(kit, angle, 1.5).strikes[0]?.contact, 'hit', label)
      assert.equal(swing(kit, angle, 2.5).strikes.length, 0, label + ' outside the body')
    }
  }
})

test('a genuine parry still stops a body-edge strike and bell range stays 28', () => {
  const { arena, strikes } = swing('dagger', 0, 1.5, true)
  assert.equal(strikes[0]?.contact, 'parry')
  assert.equal(arena.foe.hp, arena.foe.maxHp)
  assert.equal(swing('magic', 0, -.5).strikes[0]?.contact, 'hit')
  assert.equal(swing('magic', 0, .5).strikes.length, 0)
})

test('without input Gaon advances and can hit, and the player stays in place', () => {
  const arena = createArena({ ...opts, weapons: { me: 'dagger', foe: 'magic' } })
  const initial = { meX: arena.me.x, meY: arena.me.y, foeX: arena.foe.x }
  const strikes: Strike[] = []
  for (let tick = 0; tick < 118; tick++) strikes.push(...stepArena(arena, idle))
  assert.equal(arena.me.x, initial.meX)
  assert.equal(arena.me.y, initial.meY)
  assert.ok(arena.foe.x < initial.foeX)
  assert.ok(strikes.some(strike => strike.target === 'me' && strike.contact === 'hit'))
  assert.equal(arena.foe.hp, arena.foe.maxHp)
})
