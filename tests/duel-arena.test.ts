import test from 'node:test';
import { P } from '../src/tune/params.ts'
import assert from 'node:assert/strict';
import { arenaRate, createArena, stepArena, type ArenaInput } from '../src/duel/arena.ts';
const opts = { seed: 7, muMe: 5, muFoe: 5, tier: 1 };
const idle: ArenaInput = { x: 0, y: 0, attack: false, guard: false };
test('free movement normalizes diagonals and an out-of-range swing misses', () => {
  const a = createArena(opts), b = createArena(opts);
  const x = a.me.x, y = a.me.y;
  stepArena(a, { ...idle, x: 1, y: -1 });
  stepArena(b, { ...idle, x: 1 });
  assert.ok(a.me.x > x && a.me.y < y);
  assert.ok(Math.abs(Math.hypot(a.me.x - x, a.me.y - y) - (b.me.x - x)) < 1e-6);
  const hp = a.foe.hp;
  stepArena(a, { ...idle, attack: true });
  for (let i = 0; i < 20; i++)
    stepArena(a, idle);
  assert.equal(a.foe.hp, hp);
});
test('an attack in reach connects once and an early timed block reduces incoming damage', () => {
  const a = createArena(opts), b = createArena(opts);
  const c = createArena(opts);
  for (const s of [a, b, c]) {
    s.foe.x = s.me.x + 7;
    s.foe.y = s.me.y;
  }
  const hp = a.foe.hp;
  for (let i = 0; i < 34; i++) {
    stepArena(a, { ...idle, attack: i === 0 });
    stepArena(b, { ...idle, guard: i === 14 });
    stepArena(c, idle);
  }
  assert.ok(a.foe.hp < hp && a.foe.hp > hp - 30);
  assert.ok(b.me.hp > c.me.hp);
});
test('an unattended match always resolves and seeded input replays the result', () => {
  const a = createArena(opts), b = createArena(opts);
  for (let i = 0; i <= a.end; i++) {
    stepArena(a, idle);
    stepArena(b, idle);
  }
  assert.ok(a.over === 'lose' || a.over === 'kod');
  assert.equal(a.over, b.over);
  assert.equal(a.me.hp, b.me.hp);
});
test('a sidestep during the opponent windup clears the line of attack', () => {
  const dodge = createArena(opts);
  const standing = createArena(opts);
  for (const state of [dodge, standing])
    state.foe.x = state.me.x + 9;
  stepArena(dodge, idle);
  stepArena(standing, idle);
  assert.equal(dodge.foe.action, 'attack');
  const impact = dodge.foe.hitAt;
  while (dodge.t < impact) {
    stepArena(dodge, { ...idle, y: -1 });
    stepArena(standing, idle);
  }
  assert.equal(dodge.me.hp, dodge.me.maxHp);
  assert.ok(standing.me.hp < standing.me.maxHp);
});

function incoming(lead: number) {
  const s = createArena(opts)
  s.foe.x = s.me.x + 8
  stepArena(s, idle)
  const impact = s.foe.hitAt
  const events = []
  while (s.t < impact) {
    events.push(...stepArena(s, { ...idle, guard: s.t + 1 === impact - lead }))
  }
  return { s, events }
}
test('guard begins on press, expires even if held and never refreshes without a second press', () => {
  const s = createArena(opts)
  stepArena(s, { ...idle, guard: true })
  assert.equal(s.me.action, 'guard')
  for (let i = 0; i < 65; i++) stepArena(s, { ...idle, guard: true })
  assert.notEqual(s.me.action, 'guard')
})
test('parry takes no damage and one new attack triggers the full nonlethal grapple', () => {
  const { s, events } = incoming(2)
  assert.ok(events.some(e => e.contact === 'parry'))
  assert.equal(s.me.hp, s.me.maxHp)
  assert.equal(s.counter?.kind, 'opening')
  const start = s.foe.hp
  stepArena(s, { ...idle, attack: true })
  assert.equal(s.counter?.kind, 'grapple')
  const hits = []
  while (s.counter) hits.push(...stepArena(s, idle))
  assert.equal(hits.filter(e => e.contact === 'counterHit').length, 3)
  assert.ok(s.foe.hp < start - 20)
  const low = incoming(2).s
  low.foe.hp = 4
  stepArena(low, { ...idle, attack: true })
  while (low.counter) stepArena(low, idle)
  assert.equal(low.foe.hp, 1)
  assert.equal(low.over, null)
})
test('ordinary block opens no riposte, unclaimed parry expires, holding attack cannot claim it', () => {
  const early = incoming(12)
  assert.equal(early.events.at(-1)?.contact, 'block')
  assert.equal(early.s.counter, null)
  const { s } = incoming(2)
  const hp = s.foe.hp
  for(let i=0;i<31;i++) stepArena(s,{...idle,attack:true, attackPressed:false})
  assert.equal(s.counter,null)
  assert.equal(s.foe.hp,hp)
})
test('full posture starts a single automatic grapple even without an attack input', () => {
  const s = createArena(opts)
  s.foe.x = s.me.x + 8
  s.foe.posture = P.duel.posture - 1
  stepArena(s,idle)
  const impact = s.foe.hitAt
  while (s.t < impact) stepArena(s,{...idle,guard:s.t+1===impact-12})
  assert.equal(s.counter?.kind,'grapple')
  const initial = s.foe.hp
  while(s.counter) stepArena(s,idle)
  assert.ok(s.foe.hp < initial)
  assert.equal(s.foe.posture,0)
})

test('parry slows the opening, and extra inputs cannot accelerate or multiply the counter', () => {
  const slow = incoming(2).s
  assert.ok(arenaRate(slow) < 0.5)
  while (arenaRate(slow) < 1) stepArena(slow, idle)
  assert.equal(slow.counter?.kind, 'opening')
  const quiet = incoming(2).s, mash = incoming(2).s
  for (const s of [quiet, mash]) stepArena(s, { ...idle, attack: true })
  while (quiet.counter) {
    const a = stepArena(quiet, idle)
    const b = stepArena(mash, { x: 1, y: 1, attack: true, attackPressed: true, guard: true, guardPressed: true })
    assert.deepEqual(b, a)
    assert.deepEqual(mash.foe, quiet.foe)
    assert.deepEqual(mash.me, quiet.me)
  }
  assert.equal(mash.counter, null)
})

test('enemy can parry an observed swing, add player posture, and riposte without player permission', () => {
  let successes = 0
  let misses = 0
  for (let seed = 0; seed < 30; seed++) {
    const s = createArena({ ...opts, seed })
    s.foe.x = s.me.x + 8
    s.nextAttack = 150
    const events = []
    for (let i = 0; i < 18; i++) events.push(...stepArena(s,{...idle, attack:i === 0}))
    if (!events.some(e => e.contact === 'parry' && e.target === 'foe')) { misses++; continue }
    assert.ok(s.me.posture > 0)
    assert.equal(s.foe.posture, 0)
    assert.equal(s.foe.hp, s.foe.maxHp)
    assert.equal(s.counter?.owner, 'foe')
    const initial = s.me.hp
    for (let i = 0; i < 105; i++) events.push(...stepArena(s, idle))
    if (events.some(e => e.contact === 'grapple' && e.target === 'me')) {
      successes++
      assert.ok(s.me.hp < initial)
      assert.ok(s.me.posture > 0, 'parry pressure persists through a normal riposte')
      assert.equal(events.filter(e=>e.contact==='counterHit' && e.target==='me').length, 3)
    }
  }
  assert.ok(successes > 0)
  assert.ok(misses > 0)
})
test('player posture breaks into an enemy-owned grapple and that grapple cannot kill', () => {
  const s = createArena(opts)
  s.foe.x = s.me.x + 8
  s.me.posture = P.duel.posture - 1
  s.me.hp = 14
  stepArena(s,idle)
  const impact = s.foe.hitAt
  while(s.t<impact) stepArena(s,idle)
  assert.equal(s.counter?.owner,'foe')
  assert.equal(s.counter?.kind,'grapple')
  while(s.counter) stepArena(s,idle)
  assert.equal(s.me.hp,1)
  assert.equal(s.me.posture,0)
  assert.equal(s.over,null)
})
