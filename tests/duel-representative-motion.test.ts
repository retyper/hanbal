import test from 'node:test'
import assert from 'node:assert/strict'
import { createArena, stepArena } from '../src/duel/arena.ts'
import { observeRepresentativeAttack, representativeAttackCel, representativeGrab, grabSkillAction } from '../src/duel/representative-motion.ts'
import { skillCel } from '../src/raid/skill-cels.ts'

test('real attack ticks select alternating representative rows, with cel four at contact', () => {
  const arena = createArena({ seed: 5, muMe: 5, muFoe: 5, tier: 2 })
  arena.me.x = arena.foe.x - 10
  let attack: ReturnType<typeof observeRepresentativeAttack>
  const rows = new Map<number, number>()
  const contacts = new Set<number>()
  for (let i = 0; i < 150 && contacts.size < 2; i++) {
    const strikes = stepArena(arena, {x: 0, y: 0, attack: true, guard: false})
    attack = observeRepresentativeAttack(arena.me, attack)
    if (!attack || arena.me.action !== 'attack' || attack.since !== arena.me.since) continue
    const cel = representativeAttackCel(attack, arena.t)
    if (cel !== null && !rows.has(attack.since)) rows.set(attack.since, cel)
    if (arena.t === attack.hitAt) {
      assert.equal(cel, attack.row * 8 + 4)
      assert.ok(strikes.some(strike => strike.target === 'foe'))
      assert.equal(attack.face, 1)
      contacts.add(attack.since)
    }
  }
  assert.deepEqual([...rows.values()].slice(0, 2), [0, 8])
  assert.equal(contacts.size, 2)
})

test('each grapple follows its own original contact and recovery frames', () => {
  assert.equal(representativeGrab('beom'), null)
  const ara = representativeGrab('ara')!
  assert.deepEqual([ara.kit, ara.contact, ara.duration], ['sword', .85, 1.83])
  const sori = representativeGrab('sori')!
  assert.equal(sori.beats.length, 5)
  assert.equal(representativeGrab('malgalgi')?.beats.length, 6)
  const cuts = Array.from({length: 5}, (_, i) => skillCel('dagger', grabSkillAction('dagger', sori.contact + i * .12)))
  assert.equal(new Set(cuts).size, 5)
  assert.equal(skillCel('dagger', grabSkillAction('dagger', 1.28)), 36)
})
