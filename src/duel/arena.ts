/** 장수 겨루기. 화면 크기와 무관한 100×52 경기장에서 고정 틱으로 진행한다. */
import type { Kit } from '../raid/haebi.ts';
import { DUEL_WEAPONS, isRangedWeapon } from './weapon-profile.ts';
import { canReachWithDagger, daggerContactGeometry, FIGHTER_RADIUS, isDaggerSide, usesDaggerContact, type ArenaGeometry, type ContactPoint, type DaggerContactGeometry } from './contact-geometry.ts';
import { observeRepresentativeAttack, type RepresentativeAttack } from './representative-motion.ts';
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
  evadePressed?: boolean;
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
  geometry: ArenaGeometry | undefined;
  swings: Record<Side, RepresentativeAttack | undefined>;
  daggerContactSince: number;
  lastDaggerContact?: DaggerContactGeometry & { tick: number; side: Side };
  opts: DuelOpts;
  reach: Readonly<Record<Side,number>>;
  weapons: Readonly<Record<Side,Kit>>;
  me: Fighter;
  foe: Fighter;
  t: number;
  end: number;
  over: Outcome | null;
  counter: ({ kind: 'opening' } | { kind: 'grapple'; breaksPosture: boolean; lastBeat?: number }) & { owner: Side; since: number } | null;
  evade: { since: number; x: number; y: number } | null;
  evadeReadyAt: number;
  seenSwing: number;
  guardAt: number;
  riposteAt: number;
  /** 적장이 이번 휘두름을 어떻게 받기로 했나 · 잇달아 막거나 피한 수 (defendRun 이 차면 다음 한 대는 반드시 들어간다) */
  foePlan: 'open' | 'guard' | 'parry' | 'dodge';
  foeRun: number;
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
  point?: ContactPoint;
}
export const ARENA_REACH = 13;
const PLAYER_SPEED = 29;
type ArenaOpts = DuelOpts & { weapons?: Readonly<Record<Side,Kit>>;
  /** 시작 자리와 여유 — gap 두 장수 사이(판 0~100) · holdSec 이 동안 적이 먼저 치지 않는다 (형 12-14 「서로 너무 가까이 시작해서 내가 뚜들겨 맞고 시작함」) */
  opening?: { readonly gap: number; readonly holdSec: number } };
function withinGrapple(s:Arena):boolean {
  return Math.hypot(s.me.x-s.foe.x,s.me.y-s.foe.y)<=ARENA_REACH;
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ticks = (seconds: number) => Math.max(1, Math.round(seconds * P.duel.hz));
const EVADE_TICKS = ticks(.20);
const EVADE_SAFE_TICKS = ticks(.12);
const EVADE_DISTANCE = 12;

function advanceEvade(s: Arena, input: ArenaInput): boolean {
  if (s.evade && s.t - s.evade.since >= EVADE_TICKS) s.evade = null;
  const f = s.me;
  if (input.evadePressed && s.t >= s.evadeReadyAt && s.t >= f.readyAt) {
    const directed = Math.hypot(input.x, input.y) > 0;
    const dx = directed ? input.x : s.foe.x - f.x;
    const dy = directed ? input.y : s.foe.y - f.y;
    const length = Math.hypot(dx, dy);
    s.evade = { since: s.t, x: length ? dx / length : f.faceX, y: length ? dy / length : f.faceY };
    s.evadeReadyAt = s.t + ticks(.8);
    act(f, 'idle', s.t);
    f.readyAt = s.t + EVADE_TICKS;
    f.hitAt = -1;
  }
  if (!s.evade) return false;
  const age = s.t - s.evade.since;
  // Front-load the step, then brake. The discrete weights sum to one.
  const step = EVADE_DISTANCE * (2 * (EVADE_TICKS - age) - 1) / (EVADE_TICKS * EVADE_TICKS);
  f.x = clamp(f.x + step * s.evade.x, 4, 96);
  f.y = clamp(f.y + step * s.evade.y, 3, 49);
  f.walking = true;
  return true;
}
export const COUNTER = {
  guard: .30, guardRecovery: .48, perfect: .10,
  opening: .50, slowDuration: .15, slowScale: .30,
  beats: [.28, .55, .82], release: 1.05,
} as const;
export function arenaRate(s: Arena): number {
  return s.counter?.kind === 'opening' && s.t - s.counter.since < ticks(COUNTER.slowDuration)
    ? COUNTER.slowScale : 1;
}
export function createArena(opts: ArenaOpts, rangeOverride?:Readonly<Record<Side,number>>, grabMoves:GrabMoves={me:null,foe:null}, geometry?: ArenaGeometry): Arena {
  const fighter = (x: number, dir: number, hp: number): Fighter => ({
    x, y: 26, hp, maxHp: hp, posture: 0, faceX: dir, faceY: 0, walking: false,
    action: 'idle', since: 0, readyAt: 0, hitAt: -1, guardReadyAt: 0,
  });
  const weapons = opts.weapons ?? {me:'sword',foe:'sword'};
  const reach = rangeOverride ?? {me:DUEL_WEAPONS[weapons.me].reach, foe:DUEL_WEAPONS[weapons.foe].reach};
  const half = (opts.opening?.gap ?? 44) / 2;
  return { opts, reach, weapons, grabMoves, me: fighter(50 - half, 1, P.duel.hp), foe: fighter(50 + half, -1, Math.round(P.duel.hp * tierOf({ opts }).foeHp)),
    geometry, swings: { me: undefined, foe: undefined }, daggerContactSince: -1, evade: null, evadeReadyAt: 0,
    seenSwing: -1, guardAt: -1, riposteAt: -1, foePlan: 'open', foeRun: 0, counter: null, heldGuard: false, heldAttack: false,
    t: 0, end: P.duel.length, over: null, nextAttack: opts.opening ? ticks(opts.opening.holdSec) : 1, strafe: (opts.seed & 1) ? 1 : -1, rng: makeRng(opts.seed >>> 0) };
}
function act(f: Fighter, action: Action, t: number): void {
  if (action !== f.action) {
    f.action = action;
    f.since = t;
  }
}
function advance(f: Fighter, other: Fighter, input: ArenaInput, t: number, wind: number, recovery: number, speed: number): void {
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
    f.readyAt = f.hitAt + ticks(recovery);
    return;
  }
  act(f, 'idle', t);
  walk(f, input, speed);
}
function walk(f: Fighter, input: Pick<ArenaInput, 'x' | 'y'>, speed: number): void {
  const len = Math.hypot(input.x, input.y);
  if (!len)
    return;
  const step = speed / P.duel.hz / Math.max(1, len);
  f.x = clamp(f.x + input.x * step, 4, 96);
  f.y = clamp(f.y + input.y * step, 3, 49);
  f.walking = true;
}
// Choose an exit the threat cannot cover along this edge. Basing available room
// on the opponent keeps the direction stable while we round a corner.
function alongWall(target: number, away: number, lo: number, hi: number, clearance: number, fallback: number): number {
  if (target - lo < clearance && hi - target < clearance) return hi - target > target - lo ? 1 : -1;
  if (target - lo < clearance) return 1;
  if (hi - target < clearance) return -1;
  return Math.sign(away) || fallback;
}
function connect(f: Fighter, target: Fighter, reach: number, kit: Kit, lenient = false): boolean {
  const dx = target.x - f.x, dy = target.y - f.y;
  // A melee weapon can reach the near edge of the opponent's body.
  // Ranged travel distance and the committed attack lane keep their own limits.
  const contactReach = reach + (isRangedWeapon(kit) ? 0 : FIGHTER_RADIUS);
  return Math.hypot(dx, dy) <= contactReach && dx * f.faceX + dy * f.faceY >= 0 &&
    // 유저 무기는 적장의 몸 너비만큼 너그럽다 — 눈에는 몸을 지나갔는데 헛친 것으로 나던 것 (형 12-14 「내 평타가 안 먹히는 거」)
    Math.abs(dx * f.faceY - dy * f.faceX) <= DUEL_WEAPONS[kit].halfWidth + (lenient ? FIGHTER_RADIUS : 0);
}
function strikeAt(s: Arena, side: Side, evading = false): { point?: ContactPoint } | null {
  if (!isDaggerSide(s, side)) {
    const f = s[side];
    return !evading && f.hitAt === s.t && connect(f, s[opponent(side)], s.reach[side], s.weapons[side], side === 'me' && s.foePlan !== 'dodge') ? {} : null;
  }
  if (s.daggerContactSince === s[side].since) return null;
  const contact = daggerContactGeometry(s, side);
  if (!contact) return null;
  s.lastDaggerContact = { ...contact, side, tick: s.t };
  if (evading || contact.point === null) return null;
  s.daggerContactSince = s[side].since;
  return { point: contact.point };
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
function resolveStrike(s: Arena, target: Side, out: Strike[], point?: ContactPoint): void {
  const source = opponent(target), attacker = s[source], defender = s[target];
  const power = source === 'me' ? s.opts.muMe : s.opts.muFoe;
  const location = point ? { point } : {};
  const block = defender.action === 'guard';
  // 유저의 패링은 누른 때로, 적장의 패링은 휘두름마다 미리 정한 대로 (planGuard) — 적장이 막는 족족 패링이 되던 것
  if (block && (target === 'foe' ? s.foePlan === 'parry' : s.t - defender.since < perfectTicks(s.opts,target))) {
    if (!withinGrapple(s)) {
      out.push({target,contact:'parry',damage:0,...location});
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
      s.riposteAt = s.rng.next() < P.duel.foeRiposte + tier * P.duel.foeRiposteTier ? s.t + ticks(.30 + s.rng.next() * .16) : -1;
    }
    out.push({ target, contact: 'parry', damage: 0, ...location });
    return;
  }
  (block ? attacker : defender).posture += P.duel.goodPosture;
  const amount = block ? 1 : Math.round(DUEL_WEAPONS[s.weapons[source]].damage * clamp(12 + (power - 5) * 1.4, 6, 26) / 12);
  defender.hp = Math.max(0, defender.hp - amount);
  if (!block) {
    if (target === 'me') s.evade = null;
    const interrupted = defender.action === 'attack' && defender.hitAt > s.t;
    const stunEnd = s.t + ticks(.16);
    defender.readyAt = interrupted ? stunEnd : Math.max(defender.readyAt, stunEnd);
    defender.action = 'hit';
    defender.since = s.t;
    defender.hitAt = -1;
  }
  out.push({ target, contact: block ? 'block' : 'hit', damage: amount, ...location });
}
function startGrapple(s: Arena, owner: Side, events: Strike[], breaksPosture = false): void {
  const victim = opponent(owner);
  s.evade = null;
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
function counterStep(s: Arena, pressed: boolean, escape: boolean): Strike[] {
  const events: Strike[] = [];
  const counter = s.counter!;
  const owner = counter.owner, victim = opponent(owner);
  const age = s.t - counter.since;
  if (counter.kind === 'opening') {
    const wantsRiposte = owner === 'me' ? pressed : s.t === s.riposteAt;
    // 튕겨 나간 뒤에도 막기나 회피를 누르면 빠져나온다 — 손쓸 길 없이 잡히지 않게 (형 12-14 「불합리하다고 느끼는 건 최소화」)
    if (owner === 'foe' && escape) { s.counter = null; s.me.action = 'idle'; s.me.since = s.t; s.me.readyAt = s.t; }
    else if (wantsRiposte && age <= ticks(COUNTER.opening)) startGrapple(s, owner, events);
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
  if (swing.action !== 'attack' || s.t > swing.hitAt) return false;
  if (isDaggerSide(s, 'me') ? !canReachWithDagger(s, 'me') : distance > s.reach.me + 2) return false;
  if (s.seenSwing !== swing.since) {
    s.seenSwing = swing.since;
    const tier = clamp(s.opts.tier ?? 1, 0, 6);
    const D = P.duel, gap = s.opts.muFoe - s.opts.muMe, master = isMaster(s.opts);
    const roll = s.rng.next(), skill = s.rng.next();
    const guard = clamp(D.foeGuard + D.foeGuardTier * tier + D.foeGuardMu * gap + (master ? D.foeGuardMaster : 0), .10, D.foeGuardMax);
    const dodge = isRangedWeapon(s.weapons.me) ? D.foeDodgeShot : D.foeDodge;
    const spent = s.foeRun >= D.foeRunMax;
    const reacts = !spent && roll < guard;
    const parry = clamp(D.foeParry + D.foeParryTier * tier + (master ? D.foeParryMaster : 0), 0, .6);
    s.foePlan = reacts ? (skill < parry ? 'parry' : 'guard') : !spent && roll < guard + dodge ? 'dodge' : 'open';
    s.foeRun = s.foePlan === 'open' ? 0 : s.foeRun + 1;
    // Some defenders wait for the final .20 s of a long swing; others guard on sight.
    const windup = swing.hitAt - swing.since;
    const wait = Math.max(0, windup - ticks(.20));
    const patient = reacts && wait > 0 && s.rng.next() < .50 + tier * .05;
    s.guardAt = reacts ? s.t + ticks(.008 + s.rng.next() * .19) + (patient ? wait : 0) : -1;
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
    const events = counterStep(s, attackPress, guardPress || input.evadePressed === true);
    finish(s);
    return events;
  }
  for (const f of [s.me, s.foe]) f.posture = Math.max(0, f.posture - P.duel.postureRecover);
  const dx = s.me.x - s.foe.x, dy = s.me.y - s.foe.y, dist = Math.hypot(dx, dy);
  const guarding = planGuard(s, dist);
  const preparingGuard = s.me.action === 'attack' && s.seenSwing === s.me.since &&
    s.guardAt >= s.t && s.guardAt <= s.me.hitAt && s.foe.guardReadyAt <= s.guardAt;
  const me = DUEL_WEAPONS[s.weapons.me], foe = DUEL_WEAPONS[s.weapons.foe];
  const enemySpeed = 19 + clamp(s.opts.tier ?? 1, 0, 6);
  const reaction = ticks(.05);
  const swing = s.me;
  const dodge = s.foePlan === 'dodge' && swing.action === 'attack' && s.guardAt < 0 &&
    s.seenSwing === swing.since && s.t - swing.since >= reaction && s.t <= swing.hitAt &&
    dist <= s.reach.me + 1 && (swing.hitAt - swing.since - reaction) * enemySpeed / P.duel.hz > me.halfWidth;
  const ranged = isRangedWeapon(s.weapons.foe);
  const tell = clamp(.29 - (s.opts.tier ?? 1) * .025 - .016 * (s.opts.muFoe - 5), .06, .37);
  // The draw or cast already shows the attack. Count part of it toward the AI's tell.
  const foeWindup = foe.windup + (ranged ? Math.max(0, tell - foe.windup / 2) : tell);
  const attackDistance = ranged ? s.reach.foe : s.reach.foe - 2;
  const shootingDistance = Math.min(attackDistance, s.reach.me + PLAYER_SPEED * foeWindup + 1);
  const longer = s.reach.foe >= s.reach.me + 5;
  const retreatForShot = (ranged ? longer : s.reach.foe >= s.reach.me + 10) && dist < shootingDistance &&
    s.nextAttack > 1 && s.t < s.nextAttack + ticks(foeWindup);
  const waiting = s.t < s.nextAttack || retreatForShot;
  const mayAttack = !dodge && !preparingGuard && !guarding && !waiting &&
    s.t >= s.foe.readyAt && (isDaggerSide(s, 'foe') ? canReachWithDagger(s, 'foe') : dist <= attackDistance);
  const shorter = s.reach.me >= s.reach.foe + 5;
  const sidestep = waiting && dist < (shorter ? s.reach.foe - 2 : s.reach.foe + 2);
  let x = sidestep ? -dy * s.strafe : dx;
  let y = sidestep ? dx * s.strafe : dy;
  if (waiting && longer && dist < shootingDistance) {
    x = -dx;
    y = -dy;
    // At a wall, escape along its open edge instead of continuing to walk into it.
    const wallX = (x < 0 && s.foe.x <= 4.5) || (x > 0 && s.foe.x >= 95.5);
    const wallY = (y < 0 && s.foe.y <= 3.5) || (y > 0 && s.foe.y >= 48.5);
    if (wallX) {
      x = 0;
      y = alongWall(s.me.y, y, 3, 49, Math.sqrt(Math.max(0, shootingDistance ** 2 - dx ** 2)), s.strafe);
    } else if (wallY) {
      y = 0;
      x = alongWall(s.me.x, x, 4, 96, Math.sqrt(Math.max(0, shootingDistance ** 2 - dy ** 2)), s.strafe);
    }
  }
  if (!waiting && !mayAttack && isDaggerSide(s, 'foe')) {
    // Circle to the same ground lane with room for the blade in front.
    const gap = s.reach.foe - FIGHTER_RADIUS / 2;
    const toward = Math.sign(dx) || Math.sign(s.foe.faceX) || 1;
    const near = s.me.x - toward * gap;
    const attackX = near >= 4 && near <= 96 ? near : s.me.x + toward * gap;
    x = attackX - s.foe.x;
    y = dy;
  }
  if (dodge) {
    // Pick a side of the committed attack line. Leave enough room at the boundary.
    const nx = -swing.faceY, ny = swing.faceX;
    const offset = -dx * nx - dy * ny;
    let side = Math.abs(offset) > .05 ? Math.sign(offset) : s.strafe;
    const clearance = me.halfWidth + 1;
    const endX = s.foe.x + nx * side * clearance, endY = s.foe.y + ny * side * clearance;
    if (endX < 4 || endX > 96 || endY < 3 || endY > 49) side = -side;
    x = nx * side;
    y = ny * side;
  }
  const enemy = { x, y, attack: mayAttack, guard: guarding };
  // A fresh press can whiff. During a held melee combo, let the player's
  // movement close the gap before committing the next swing.
  const closing = input.x * dx + input.y * dy < 0;
  const dagger = isDaggerSide(s, 'me');
  const approaching = !attackPress && (dagger
    ? (input.x !== 0 || input.y !== 0) && !canReachWithDagger(s, 'me')
    : closing && !isRangedWeapon(s.weapons.me) && dist > s.reach.me);
  const lead = P.duel.daggerPursuit;
  const pursuing = dagger && input.x * dx < 0 && !guardPress &&
    (input.attack || s.me.action === 'attack' && s.t < s.me.readyAt);
  const followLane = pursuing && Math.abs(input.y) < lead.manualDepth &&
    Math.abs(dy) <= me.halfWidth + FIGHTER_RADIUS && dist <= s.reach.me * lead.distance;
  const movement = { ...input, y: followLane ? clamp(-dy * lead.depthResponse, -lead.depthLimit, lead.depthLimit) : input.y };
  if (!advanceEvade(s, input)) {
    advance(s.me, s.foe, { ...movement, attack: input.attack && !approaching, guard: guardPress },
      s.t, me.windup, me.recovery, PLAYER_SPEED);
    // Keep the forward step against a retreat through the wind-up and a missed recovery.
    // The blade still has to cross the defender in its release pose.
    if (pursuing && retreatForShot && enemy.x * dx < 0 && !guarding && s.foe.readyAt <= s.t &&
        s.me.action === 'attack' && s.me.since < s.t && s.t < s.me.readyAt &&
        s.daggerContactSince !== s.me.since) walk(s.me, movement, PLAYER_SPEED);
  }
  advance(s.foe, s.me, enemy, s.t, foeWindup, foe.recovery, enemySpeed);
  if (usesDaggerContact(s.geometry)) {
    s.swings.me = observeRepresentativeAttack(s.me, s.swings.me);
    s.swings.foe = observeRepresentativeAttack(s.foe, s.swings.foe);
  }
  if (mayAttack) {
    s.nextAttack = s.t + ticks(foe.windup + foe.recovery + .42 + s.rng.next() * .55);
    s.strafe = s.rng.next() < .5 ? -1 : 1;
  }
  const mx = s.foe.x - s.me.x, my = s.foe.y - s.me.y, len = Math.hypot(mx, my);
  const separation = FIGHTER_RADIUS * 2;
  if (len < separation) {
    const k = (separation - len) / 2, nx = len ? mx / len : 1, ny = len ? my / len : 0;
    s.me.x = clamp(s.me.x - nx * k, 4, 96);
    s.foe.x = clamp(s.foe.x + nx * k, 4, 96);
    s.me.y = clamp(s.me.y - ny * k, 3, 49);
    s.foe.y = clamp(s.foe.y + ny * k, 3, 49);
  }
  // 휘두르거나 당기는 동안 유저의 조준은 적장을 따라간다 — 적장이 일부러 비켜설 때(foePlan dodge)만 빗나간다
  if (s.me.action === 'attack' && s.t <= s.me.hitAt && s.foePlan !== 'dodge' && s.seenSwing === s.me.since) {
    const ax = s.foe.x - s.me.x, ay = s.foe.y - s.me.y, al = Math.hypot(ax, ay);
    if (al > 0) { s.me.faceX = ax / al; s.me.faceY = ay / al; }
  }
  const fromMe = strikeAt(s, 'me');
  const evadingContact = s.evade !== null && s.t - s.evade.since < EVADE_SAFE_TICKS;
  const fromFoe = strikeAt(s, 'foe', evadingContact);
  const out: Strike[] = [];
  // Both normal attacks have already reached contact.
  const trade = fromMe && fromFoe && s.me.action === 'attack' && s.foe.action === 'attack';
  if (fromMe) resolveStrike(s, 'foe', out, fromMe.point);
  if (fromFoe && (trade || s.foe.action === 'attack')) resolveStrike(s, 'me', out, fromFoe.point);
  if (out.length && s.me.hp > 0 && s.foe.hp > 0) {
    const meBroken = s.me.posture >= P.duel.posture;
    const foeBroken = s.foe.posture >= P.duel.posture;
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
