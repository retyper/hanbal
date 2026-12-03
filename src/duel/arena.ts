/** 장수 겨루기. 화면 크기와 무관한 100×52 경기장에서 고정 틱으로 진행한다. */
import { makeRng } from '../core/rng.ts';
import { P } from '../tune/params.ts';
import { tierOf, type DuelOpts, type Outcome } from './sim.ts';
export interface ArenaInput {
  x: number;
  y: number;
  attack: boolean;
  guard: boolean;
  /** Queued press also survives a quick press/release between simulation ticks. */
  attackPressed?: boolean;
  guardPressed?: boolean;
}
export type Action = 'idle' | 'attack' | 'guard' | 'hit';
export interface Fighter {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  faceX: number;
  faceY: number;
  walking: boolean;
  action: Action;
  since: number;
  readyAt: number;
  hitAt: number;
  guardReadyAt: number;
}
export interface Arena {
  opts: DuelOpts;
  me: Fighter;
  foe: Fighter;
  t: number;
  end: number;
  over: Outcome | null;
  posture: number;
  counter: { kind: 'opening' | 'grapple'; since: number } | null;
  heldGuard: boolean;
  heldAttack: boolean;
  nextAttack: number;
  strafe: number;
  rng: ReturnType<typeof makeRng>;
}
export type Contact = 'hit' | 'block' | 'parry' | 'grapple' | 'counterHit';
export interface Strike {
  target: 'me' | 'foe';
  contact: Contact;
  damage: number;
}
const reach = 13;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ticks = (seconds: number) => Math.max(1, Math.round(seconds * P.duel.hz));
export const COUNTER = {
  guard: .30, guardRecovery: .48, perfect: .10,
  opening: .50, slowDuration: .15, slowScale: .30,
  beats: [.28, .55, .82], release: 1.05,
} as const;
export function arenaRate(s: Arena): number {
  return s.counter?.kind === 'opening' && s.t - s.counter.since < ticks(COUNTER.slowDuration)
    ? COUNTER.slowScale : 1;
}
export function createArena(opts: DuelOpts): Arena {
  const fighter = (x: number, dir: number, hp: number): Fighter => ({
    x, y: 26, hp, maxHp: hp, faceX: dir, faceY: 0, walking: false,
    action: 'idle', since: 0, readyAt: 0, hitAt: -1, guardReadyAt: 0,
  });
  return { opts, me: fighter(28, 1, P.duel.hp), foe: fighter(72, -1, Math.round(P.duel.hp * tierOf({ opts }).foeHp)),
    posture: 0, counter: null, heldGuard: false, heldAttack: false,
    t: 0, end: P.duel.length, over: null, nextAttack: 1, strafe: (opts.seed & 1) ? 1 : -1, rng: makeRng(opts.seed >>> 0) };
}
function act(f: Fighter, action: Action, t: number): void {
  if (action !== f.action) {
    f.action = action;
    f.since = t;
  }
}
function advance(f: Fighter, other: Fighter, input: ArenaInput, t: number, wind: number, speed: number): void {
  f.walking = false;
  if (t < f.readyAt)
    return;
  const dx = other.x - f.x, dy = other.y - f.y, distance = Math.hypot(dx, dy);
  if (distance > 0) {
    f.faceX = dx / distance;
    f.faceY = dy / distance;
  }
  if (input.guard && t >= f.guardReadyAt) {
    f.action = 'guard';
    f.since = t;
    f.hitAt = -1;
    f.readyAt = t + ticks(COUNTER.guard);
    f.guardReadyAt = t + ticks(COUNTER.guardRecovery);
    return;
  }
  if (input.attack && !input.guard) {
    f.action = 'attack';
    f.since = t;
    f.hitAt = t + ticks(wind);
    f.readyAt = f.hitAt + ticks(.31);
    return;
  }
  act(f, 'idle', t);
  const len = Math.hypot(input.x, input.y);
  if (!len)
    return;
  const step = speed / P.duel.hz / Math.max(1, len);
  f.x = clamp(f.x + input.x * step, 4, 96);
  f.y = clamp(f.y + input.y * step, 3, 49);
  f.walking = true;
}
function connect(f: Fighter, target: Fighter): boolean {
  const dx = target.x - f.x, dy = target.y - f.y;
  return Math.hypot(dx, dy) <= reach && dx * f.faceX + dy * f.faceY >= 0 && Math.abs(dx * f.faceY - dy * f.faceX) <= 7;
}
function damage(s: Arena, target: 'me' | 'foe', out: Strike[]): void {
  const defender = s[target], power = target === 'me' ? s.opts.muFoe : s.opts.muMe;
  const block = defender.action === 'guard';
  const amount = block ? 1 : Math.round(clamp(12 + (power - 5) * 1.4, 6, 26));
  defender.hp = Math.max(0, defender.hp - amount);
  if (!block) {
    defender.action = 'hit';
    defender.since = s.t;
    defender.readyAt = s.t + ticks(.16);
    defender.hitAt = -1;
  }
  out.push({ target, contact: block ? 'block' : 'hit', damage: amount });
}
function startGrapple(s: Arena, events: Strike[]): void {
  s.counter = { kind: 'grapple', since: s.t };
  s.posture = 0;
  for (const fighter of [s.me, s.foe]) {
    fighter.walking = false;
    fighter.hitAt = -1;
  }
  const direction = s.foe.x >= s.me.x ? 1 : -1;
  s.me.faceX = direction;
  s.foe.faceX = -direction;
  s.me.faceY = s.foe.faceY = 0;
  events.push({ target: 'foe', contact: 'grapple', damage: 0 });
}
function counterStep(s: Arena, pressed: boolean): Strike[] {
  const events: Strike[] = [];
  const counter = s.counter!;
  const age = s.t - counter.since;
  if (counter.kind === 'opening') {
    if (pressed && age <= ticks(COUNTER.opening)) startGrapple(s, events);
    else if (age >= ticks(COUNTER.opening)) s.counter = null;
    return events;
  }
  const beat = COUNTER.beats.findIndex(seconds => age === ticks(seconds));
  if (beat >= 0) {
    const power = clamp(8 + s.opts.muMe * .65, 7, 18);
    const amount = Math.min(s.foe.hp - 1, Math.round(power * (beat === 2 ? 1.5 : .8)));
    s.foe.hp -= amount;
    events.push({ target: 'foe', contact: 'counterHit', damage: amount });
  }
  if (age >= ticks(COUNTER.release)) {
    s.counter = null;
    s.me.action = s.foe.action = 'idle';
    s.me.since = s.foe.since = s.t;
    s.foe.x = clamp(s.foe.x + s.me.faceX * 3, 4, 96);
    s.nextAttack = s.t + ticks(.45);
  }
  return events;
}
export function stepArena(s: Arena, input: ArenaInput): Strike[] {
  if (s.over !== null)
    return [];
  s.t++;
  const guardPress = input.guardPressed ?? (input.guard && !s.heldGuard);
  const attackPress = input.attackPressed ?? (input.attack && !s.heldAttack);
  s.heldGuard = input.guard;
  s.heldAttack = input.attack;
  if (s.counter) {
    const events = counterStep(s, attackPress);
    finish(s);
    return events;
  }
  s.posture = Math.max(0, s.posture - P.duel.postureRecover);
  const dx = s.me.x - s.foe.x, dy = s.me.y - s.foe.y, dist = Math.hypot(dx, dy);
  const mayAttack = dist <= reach - 2 && s.t >= s.nextAttack && s.t >= s.foe.readyAt;
  const guarding = !mayAttack && s.me.action === 'attack' && s.t >= s.me.since + ticks(.10) && dist <= reach && s.t < s.nextAttack;
  const sidestep = dist < reach + 2 && s.t < s.nextAttack;
  const enemy = { x: sidestep ? -dy * s.strafe : dx, y: sidestep ? dx * s.strafe : dy, attack: mayAttack, guard: guarding };
  advance(s.me, s.foe, { ...input, guard: guardPress }, s.t, .17, 29);
  advance(s.foe, s.me, enemy, s.t, clamp(.46 - (s.opts.tier ?? 1) * .025, .26, .46), 19 + clamp(s.opts.tier ?? 1, 0, 6));
  if (mayAttack) {
    s.nextAttack = s.t + ticks(.9 + s.rng.next() * .55);
    s.strafe = s.rng.next() < .5 ? -1 : 1;
  }
  const mx = s.foe.x - s.me.x, my = s.foe.y - s.me.y, len = Math.hypot(mx, my);
  if (len < 4) {
    const k = (4 - len) / 2, nx = len ? mx / len : 1, ny = len ? my / len : 0;
    s.me.x = clamp(s.me.x - nx * k, 4, 96);
    s.foe.x = clamp(s.foe.x + nx * k, 4, 96);
    s.me.y = clamp(s.me.y - ny * k, 3, 49);
    s.foe.y = clamp(s.foe.y + ny * k, 3, 49);
  }
  const fromMe = s.me.hitAt === s.t && connect(s.me, s.foe);
  const fromFoe = s.foe.hitAt === s.t && connect(s.foe, s.me);
  const out: Strike[] = [];
  if (fromMe) {
    damage(s, 'foe', out);
    s.posture += P.duel.goodPosture;
  }
  if (fromFoe && s.me.action === 'guard' && s.t - s.me.since < ticks(COUNTER.perfect)) {
    s.posture += P.duel.perfectPosture;
    s.counter = { kind: 'opening', since: s.t };
    s.foe.action = 'hit';
    s.foe.since = s.t;
    s.foe.hitAt = -1;
    s.foe.walking = false;
    out.push({ target: 'me', contact: 'parry', damage: 0 });
  } else if (fromFoe) {
    if (s.me.action === 'guard') s.posture += P.duel.goodPosture;
    damage(s, 'me', out);
  }
  if (s.posture >= P.duel.posture && s.me.hp > 0 && s.foe.hp > 0 && out.length > 0) {
    startGrapple(s, out);
  }
  finish(s);
  return out;
}
function finish(s: Arena): void {
  if (!s.me.hp && !s.foe.hp)
    s.over = 'draw';
  else if (!s.me.hp)
    s.over = 'kod';
  else if (!s.foe.hp)
    s.over = 'ko';
  else if (s.t >= s.end && !s.counter) {
    const diff = s.me.hp / s.me.maxHp - s.foe.hp / s.foe.maxHp;
    s.over = Math.abs(diff) < .015 ? 'draw' : diff > 0 ? 'win' : 'lose';
  }
}
