import test from 'node:test';
import assert from 'node:assert/strict';
import { createArena, stepArena, type ArenaInput } from '../src/duel/arena.ts';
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
test('an attack in reach connects once and sustained blocking reduces incoming damage', () => {
  const a = createArena(opts), b = createArena(opts);
  const c = createArena(opts);
  for (const s of [a, b, c]) {
    s.foe.x = s.me.x + 7;
    s.foe.y = s.me.y;
  }
  const hp = a.foe.hp;
  for (let i = 0; i < 34; i++) {
    stepArena(a, { ...idle, attack: i === 0 });
    stepArena(b, { ...idle, guard: true });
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
