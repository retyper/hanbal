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
export type Side = 'me' | 'foe';
export const opponent = (side: Side): Side => side === 'me' ? 'foe' : 'me';
export interface Fighter {
  posture: number;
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
export interface GrabTiming { beats: readonly number[]; duration: number }
type GrabMoves = Readonly<Record<Side, GrabTiming | null>>
export interface Arena {
  grabMoves: GrabMoves;
  opts: DuelOpts;
  reach: Readonly<Record<Side,number>>;
  me: Fighter;
  foe: Fighter;
  t: number;
  end: number;
  over: Outcome | null;
  counter: ({ kind: 'opening' } | { kind: 'grapple'; breaksPosture: boolean; lastBeat?: number }) & { owner: Side; since: number } | null;
  seenSwing: number;
  guardAt: number;
  riposteAt: number;
  heldGuard: boolean;
  heldAttack: boolean;
  nextAttack: number;
  strafe: number;
  rng: ReturnType<typeof makeRng>;
}
export type Contact = 'hit' | 'block' | 'parry' | 'grapple' | 'counterHit';
export interface Strike {
  target: Side;
  contact: Contact;
  damage: number;
}
export const ARENA_REACH = 13;
const meleeRanges = {me:ARENA_REACH,foe:ARENA_REACH} as const;
function withinGrapple(s:Arena):boolean {
  return Math.hypot(s.me.x-s.foe.x,s.me.y-s.foe.y)<=ARENA_REACH;
}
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
export function createArena(opts: DuelOpts, reach:Readonly<Record<Side,number>>=meleeRanges, grabMoves:GrabMoves={me:null,foe:null}): Arena {
  const fighter = (x: number, dir: number, hp: number): Fighter => ({
    x, y: 26, hp, maxHp: hp, posture: 0, faceX: dir, faceY: 0, walking: false,
    action: 'idle', since: 0, readyAt: 0, hitAt: -1, guardReadyAt: 0,
  });
  return { opts, reach, grabMoves, me: fighter(28, 1, P.duel.hp), foe: fighter(72, -1, Math.round(P.duel.hp * tierOf({ opts }).foeHp)),
    seenSwing: -1, guardAt: -1, riposteAt: -1, counter: null, heldGuard: false, heldAttack: false,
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
function connect(f: Fighter, target: Fighter, reach:number): boolean {
  const dx = target.x - f.x, dy = target.y - f.y;
  return Math.hypot(dx, dy) <= reach && dx * f.faceX + dy * f.faceY >= 0 && Math.abs(dx * f.faceY - dy * f.faceX) <= 7;
}
// Hero attributes use the campaign's 1–10 scale, including equipped duel bonuses.
export function isMaster(opts: DuelOpts): boolean {
  return opts.muFoe >= 10 || opts.foeParryMaster === true;
}
export function perfectTicks(opts:DuelOpts, side:Side):number {
  const gap = side === 'me' ? opts.muMe - opts.muFoe : opts.muFoe - opts.muMe;
  const seconds = COUNTER.perfect + clamp(gap, -8, 8) * .009;
  return ticks(clamp(seconds * (side === 'me' && isMaster(opts) ? .7 : 1), .033, .17));
}
function resolveStrike(s: Arena, target: Side, out: Strike[]): void {
  const source = opponent(target), attacker = s[source], defender = s[target];
  const power = source === 'me' ? s.opts.muMe : s.opts.muFoe;
  const masterParry = target === 'foe' && isMaster(s.opts);
  if (masterParry) {
    defender.action = 'guard';
    defender.since = s.t;
    defender.hitAt = -1;
    defender.walking = false;
    defender.readyAt = s.t + ticks(COUNTER.guard);
  }
  const block = defender.action === 'guard';
  if (block && s.t - defender.since < perfectTicks(s.opts,target)) {
    if (!withinGrapple(s)) {
      out.push({target,contact:'parry',damage:0});
      return;
    }
    attacker.posture += P.duel.perfectPosture;
    attacker.action = 'hit';
    attacker.since = s.t;
    attacker.hitAt = -1;
    attacker.walking = false;
    s.counter = { kind: 'opening', owner: target, since: s.t };
    if (target === 'foe') {
      const tier = clamp(s.opts.tier ?? 1, 0, 6);
      s.riposteAt = s.rng.next() < .65 + tier * .045 ? s.t + ticks(.18 + s.rng.next() * .22) : -1;
    }
    out.push({ target, contact: 'parry', damage: 0 });
    return;
  }
  if (!(source === 'foe' && block && isMaster(s.opts))) {
    (block ? attacker : defender).posture += P.duel.goodPosture;
  }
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
function startGrapple(s: Arena, owner: Side, events: Strike[], breaksPosture = false): void {
  const victim = opponent(owner);
  s.counter = { kind: 'grapple', owner, since: s.t, breaksPosture };
  if (breaksPosture) s[victim].posture = 0;
  for (const fighter of [s.me, s.foe]) {
    fighter.walking = false;
    fighter.hitAt = -1;
  }
  const direction = s.foe.x >= s.me.x ? 1 : -1;
  s.me.faceX = direction;
  s.foe.faceX = -direction;
  s.me.faceY = s.foe.faceY = 0;
  events.push({ target: victim, contact: 'grapple', damage: 0 });
}
function counterStep(s: Arena, pressed: boolean): Strike[] {
  const events: Strike[] = [];
  const counter = s.counter!;
  const owner = counter.owner, victim = opponent(owner);
  const age = s.t - counter.since;
  if (counter.kind === 'opening') {
    const wantsRiposte = owner === 'me' ? pressed : s.t === s.riposteAt;
    if (wantsRiposte && age <= ticks(COUNTER.opening)) startGrapple(s, owner, events);
    else if (age >= ticks(COUNTER.opening)) s.counter = null;
    return events;
  }
  const move = s.grabMoves[owner];
  const beats = move?.beats ?? COUNTER.beats;
  const beat = beats.findIndex(seconds => age === ticks(seconds));
  if (beat >= 0 && s[victim].hp > 0) {
    const mu = owner === 'me' ? s.opts.muMe : s.opts.muFoe;
    const power = clamp(8 + mu * .65, 7, 18);
    const total = 2 * Math.round(power * .8) + Math.round(power * 1.5);
    const damage = move ? Math.round(total * (beat + 1) / beats.length) - Math.round(total * beat / beats.length)
      : Math.round(power * (beat === 2 ? 1.5 : .8));
    const lethal = move || (owner === 'me' && isMaster(s.opts));
    const amount = Math.min(s[victim].hp - (lethal ? 0 : 1), damage);
    s[victim].hp -= amount;
    counter.lastBeat = beat;
    events.push({ target: victim, contact: 'counterHit', damage: amount });
  }
  if (age >= ticks(move?.duration ?? COUNTER.release)) {
    s.counter = null;
    s.me.action = s.foe.action = 'idle';
    s.me.since = s.foe.since = s.t;
    s[victim].x = clamp(s[victim].x + s[owner].faceX * 3, 4, 96);
    s.nextAttack = s.t + ticks(.45);
  }
  return events;
}
// React once to a wind-up that was already visible on the previous tick.
function planGuard(s: Arena, distance: number): boolean {
  const swing = s.me;
  if (swing.action !== 'attack' || s.t > swing.hitAt || distance > s.reach.me + 2) return false;
  if (s.seenSwing !== swing.since) {
    s.seenSwing = swing.since;
    const tier = clamp(s.opts.tier ?? 1, 0, 6);
    const reacts = s.rng.next() < clamp(.50 + .055 * tier + .04 * (s.opts.muFoe - s.opts.muMe), .15, .95);
    s.guardAt = reacts ? s.t + ticks(.008 + s.rng.next() * .19) : -1;
  }
  return s.t === s.guardAt;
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
  for (const f of [s.me, s.foe]) f.posture = Math.max(0, f.posture - P.duel.postureRecover);
  const dx = s.me.x - s.foe.x, dy = s.me.y - s.foe.y, dist = Math.hypot(dx, dy);
  const guarding = planGuard(s, dist);
  const preparingGuard = s.me.action === 'attack' && s.seenSwing === s.me.since &&
    s.guardAt >= s.t && s.guardAt <= s.me.hitAt && s.foe.guardReadyAt <= s.guardAt;
  const mayAttack = !preparingGuard && !guarding && dist <= s.reach.foe - 2 && s.t >= s.nextAttack && s.t >= s.foe.readyAt;
  const sidestep = dist < s.reach.foe + 2 && s.t < s.nextAttack;
  const enemy = { x: sidestep ? -dy * s.strafe : dx, y: sidestep ? dx * s.strafe : dy, attack: mayAttack, guard: guarding };
  advance(s.me, s.foe, { ...input, guard: guardPress }, s.t, .17, 29);
  advance(s.foe, s.me, enemy, s.t, clamp(.46 - (s.opts.tier ?? 1) * .025 - .016 * (s.opts.muFoe - 5), .23, .54), 19 + clamp(s.opts.tier ?? 1, 0, 6));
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
  const fromMe = s.me.hitAt === s.t && connect(s.me, s.foe, s.reach.me);
  const fromFoe = s.foe.hitAt === s.t && connect(s.foe, s.me, s.reach.foe);
  const out: Strike[] = [];
  if (fromMe) resolveStrike(s, 'foe', out);
  if (fromFoe && s.foe.hitAt === s.t) resolveStrike(s, 'me', out);
  if (out.length && s.me.hp > 0 && s.foe.hp > 0) {
    const meBroken = s.me.posture >= P.duel.posture;
    // A master only yields to the player's confirmed parry and fresh grab input.
    const foeBroken = !isMaster(s.opts) && s.foe.posture >= P.duel.posture;
    if (meBroken && foeBroken) {
      // A simultaneous break leaves neither fighter in control of a grapple.
      s.me.posture = s.foe.posture = 0;
      s.counter = null;
    } else if (meBroken || foeBroken) {
      if (withinGrapple(s)) startGrapple(s, meBroken ? 'foe' : 'me', out, true);
      else {
        const broken = meBroken ? s.me : s.foe;
        broken.posture = 0;
        broken.action = 'hit';
        broken.since = s.t;
        broken.hitAt = -1;
        broken.readyAt = s.t + ticks(COUNTER.opening);
      }
    }
  }
  finish(s);
  return out;
}
function finish(s: Arena): void {
  if (s.counter?.kind === 'grapple') return;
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
