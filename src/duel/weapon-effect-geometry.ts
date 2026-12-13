import { basicFile } from '../raid/basic-motion.ts'
import type { Kit } from '../raid/haebi.ts'
import { basicRootX, combatPlateScale } from '../raid/hero-registration.ts'
import { paintedSkillSpriteFrame, skillCelFile } from '../raid/skill-cels.ts'
import { signatureKit } from '../raid/signature-moves.ts'
import { signatureSpriteFrame } from '../raid/signature-moves.ts'
import { SPRITE_PX } from '../realm/data/spritePx.ts'
import { P } from '../tune/params.ts'
import { opponent, type Arena, type Side, type Strike } from './arena.ts'
import { projectArenaPoint, usesDaggerContact, type ContactPoint } from './contact-geometry.ts'
import { pxAtlas, type FighterAtlas } from './fighter-motion.ts'
import { grabReaction } from './grab-reaction.ts'
import { EFFECT_ART } from './effect-landmarks.ts'
import { grabSkillAction, representativeAttackCel, representativeGrab, type RepresentativeAttack } from './representative-motion.ts'
import { duelRepresentative } from './representative-roster.ts'
import { basicSwordSweep } from './sword-trail.ts'
import { DUEL_WEAPONS, isRangedWeapon } from './weapon-profile.ts'

type Pixel = readonly [number, number]
type Rect = readonly [number, number, number, number]
type Art = { from: Pixel; weapon: Pixel; previous: Pixel; edge?: readonly Pixel[]; priorEdge?: readonly Pixel[] }
type Surface = { chest: Pixel; top: number; bottom: number; halfWidth: number; ink?: { row: number; runs: string } }
type Trace = {
  basic: readonly Art[]
  special: Readonly<Partial<Record<number, Art>>>
  openingHand: Pixel
  guard: readonly Pixel[]
  body: Surface
  hurt: Readonly<Partial<Record<number, Surface>>>
}

export interface EffectFighterView {
  sprite: string
  foot: ContactPoint
  /** CSS height supplied to the representative artist. */
  body: number
  /** The projected contact point of the rendered reaction, if the view supplies it. */
  contact?: ContactPoint
  /** Optional active atlas when the view had to fall back while loading images. */
  atlas?: FighterAtlas
}

export interface EffectView {
  attacker: EffectFighterView
  defender: EffectFighterView
  reduced?: boolean
}

export interface DuelEffectGeometry {
  from: ContactPoint
  weapon: ContactPoint
  to: ContactPoint
  aim: ContactPoint
  kit: Kit
  profile: (typeof DUEL_WEAPONS)[Kit]
  projectile: boolean
  source: string
  cel: number
  beat?: number
  contactBasis: 'exact' | 'edge' | 'sweep' | 'body' | 'projectile' | 'guard' | 'miss'
}

const artwork: Readonly<Partial<Record<string, Trace>>> = EFFECT_ART
const plateFoot = 150
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const signedFace = (x: number) => x < 0 ? -1 : 1
const distance = (a: ContactPoint, b: ContactPoint) => Math.hypot(a.x - b.x, a.y - b.y)

function platePoint(p: Pixel, who: EffectFighterView, face: number, root: number): ContactPoint {
  const native = who.body / (SPRITE_PX['gen-' + who.sprite]?.bodyPx ?? who.body)
  const scale = combatPlateScale(who.sprite, native, who.body)
  return {
    x: who.foot.x + face * (p[0] + .5 - root) * scale,
    y: who.foot.y + (p[1] + .5 - plateFoot) * scale,
  }
}

function framePoint(p: Pixel, rect: Rect, crop: Rect, foot: ContactPoint, face: number, scale: number): ContactPoint {
  return {
    x: foot.x + face * (rect[0] + (p[0] + .5) * rect[2] / crop[2]) * scale,
    y: foot.y + (rect[1] + (p[1] + .5) * rect[3] / crop[3]) * scale,
  }
}

function skillPlacement(kit: Kit, elapsed: number, face: number, view: EffectView) {
  const { body, foot } = view.attacker
  // Same standing scale as drawRepresentativeFighter.
  const scale = body / 50 * (kit === 'bow' ? 138 / 124 : kit === 'whip' ? 188 / 169 : 1)
  if (signatureKit(kit)) {
    const frame = signatureSpriteFrame(kit, elapsed)
    return { ...frame, point: (p: Pixel) => framePoint(p, frame.rect, frame.crop, foot, face, scale) }
  }
  const frame = paintedSkillSpriteFrame(kit, grabSkillAction(kit, elapsed), 0, 0, -1, view.reduced ?? false)
  const pivot = { x: foot.x + face * frame.x * scale, y: foot.y + frame.y * scale }
  return { ...frame, point: (p: Pixel) => framePoint(p, frame.rect, frame.crop, pivot, face * frame.face, scale) }
}

function victimPose(s: Arena, side: Side, view: EffectView, strike: Strike) {
  const { defender } = view
  const victim = s[opponent(side)], counter = s.counter
  const face = signedFace(victim.faceX), away = -face
  const trace = artwork[defender.sprite], atlas = defender.atlas ?? pxAtlas(defender.sprite)
  const hurt = atlas.paintedHit?.[0] ?? atlas.plan?.hurt?.[0] ?? atlas.hit
  const neutral = { foot: defender.foot, rotation: 0, squash: 1, mark: trace?.body }
  if (strike.contact === 'hit') return { ...neutral, mark: trace?.hurt[hurt] ?? neutral.mark }
  const move = counter?.kind === 'grapple' && representativeGrab(view.attacker.sprite)
  if (!move || !counter || strike.contact !== 'counterHit') return neutral
  const pose = grabReaction(move, atlas, s.t - counter.since, counter.kind === 'grapple' ? counter.lastBeat : undefined, P.duel.hz, victim.hp <= 0)
  const { viewport } = s.geometry ?? { viewport: { width: 1000, height: 428 } }
  const fitted = usesDaggerContact(s.geometry)
  const advance = projectArenaPoint({ x: clamp(victim.x + away * 3, 4, 96), y: victim.y }, viewport, fitted)
  const base = projectArenaPoint(victim, viewport, fitted)
  const slide = (advance.x - base.x) * pose.slide
  const active = view.reduced ? 0 : 1
  return {
    foot: { x: defender.foot.x + slide + away * pose.push * defender.body * active,
      y: defender.foot.y - pose.lift * defender.body * active },
    rotation: away * pose.lean * active, squash: 1 - pose.crouch * active,
    mark: trace?.hurt[pose.frame] ?? neutral.mark,
  }
}

function targetPoint(s: Arena, side: Side, view: EffectView, from: ContactPoint, weapon: ContactPoint,
  strike: Strike, face: number, projectile: boolean): ContactPoint {
  if (strike.point) return strike.point
  const { defender } = view
  if (defender.contact) return defender.contact
  const trace = artwork[defender.sprite], facing = signedFace(s[opponent(side)].faceX)
  if (trace && (strike.contact === 'block' || strike.contact === 'parry')) {
    const candidates = trace.guard.map(point => platePoint(point, defender, facing, 83))
    return candidates.reduce((a, b) => distance(a, weapon) <= distance(b, weapon) ? a : b)
  }
  const { body } = defender
  const nativeBody = SPRITE_PX['gen-' + defender.sprite]?.bodyPx ?? body
  const scale = body / nativeBody
  const { foot, mark, rotation, squash } = victimPose(s, side, view, strike)
  const c = Math.cos(rotation), n = Math.sin(rotation)
  const chest = mark?.chest ?? [0, -nativeBody * .51]
  const centerX = facing * chest[0] * scale
  const top = (mark?.top ?? -nativeBody * .83) * scale * squash
  const bottom = (mark?.bottom ?? -nativeBody * .28) * scale * squash
  const localFromX = (from.x - foot.x) * c + (from.y - foot.y) * n
  const near = Math.sign(localFromX - centerX) || -face
  const edge = (mark?.halfWidth ?? nativeBody * .10) * scale
  const x = centerX + near * Math.min(edge, Math.abs(localFromX - centerX) * .6)
  const weaponY = (weapon.y - foot.y) * c - (weapon.x - foot.x) * n
  const y = projectile ? chest[1] * scale * squash : clamp(weaponY, top, bottom)
  return { x: foot.x + x * c - y * n, y: foot.y + x * n + y * c }
}

const amount = (a: ContactPoint, b: ContactPoint, t: number): ContactPoint => ({
  x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
})

const unpacked = new Map<string, string>()
function firstWeaponContact(stroke: readonly ContactPoint[], inside: (p: ContactPoint) => boolean) {
  for (let i = 1; i < stroke.length; i++) {
    const a = stroke[i - 1]!, b = stroke[i]!
    const samples = Math.max(1, Math.ceil(distance(a, b) * 2))
    for (let j = 0; j <= samples; j++) {
      const p = amount(a, b, j / samples)
      if (inside(p)) return p
    }
  }
  return undefined
}

function evenPoints(stroke: readonly ContactPoint[], count: number): ContactPoint[] {
  const marks = [0]
  for (let i = 1; i < stroke.length; i++) marks.push(marks[i - 1]! + distance(stroke[i - 1]!, stroke[i]!))
  const total = marks.at(-1)!
  let next = 1
  return Array.from({ length: count }, (_, i) => {
    const at = total * i / (count - 1)
    while (next < marks.length - 1 && marks[next]! < at) next++
    const start = marks[next - 1]!, length = marks[next]! - start
    return amount(stroke[next - 1]!, stroke[next]!, length ? (at - start) / length : 0)
  })
}

function firstPaintedContact(s: Arena, side: Side, view: EffectView, strike: Strike,
  stroke: readonly ContactPoint[], prior: readonly ContactPoint[],
  curve?: readonly (readonly [inner: ContactPoint, tip: ContactPoint])[]) {
  const { defender } = view
  const { foot, mark, rotation, squash } = victimPose(s, side, view, strike)
  const ink = mark?.ink
  if (!ink || stroke.length < 2 || prior.length < 2) return
  let rows = unpacked.get(ink.runs)
  if (!rows) {
    rows = atob(ink.runs)
    unpacked.set(ink.runs, rows)
  }
  const facing = signedFace(s[opponent(side)].faceX)
  const scale = defender.body / (SPRITE_PX['gen-' + defender.sprite]?.bodyPx ?? defender.body)
  const c = Math.cos(rotation), n = Math.sin(rotation)
  const inside = (p: ContactPoint) => {
    const x = p.x - foot.x, y = p.y - foot.y
    const pixelX = facing * (x * c + y * n) / scale + 128
    const row = (Math.floor((y * c - x * n) / (scale * squash)) - ink.row) * 4
    return (pixelX >= rows.charCodeAt(row) && pixelX < rows.charCodeAt(row + 1)) ||
      (pixelX >= rows.charCodeAt(row + 2) && pixelX < rows.charCodeAt(row + 3))
  }
  const direct = firstWeaponContact(stroke, inside)
  if (direct) return { point: direct, basis: 'edge' as const }
  if (curve) {
    // The gold lines bracket the portion of the blade that paints the actual swing.
    for (let section = 1; section < curve.length; section++) {
      const [a, b] = curve[section - 1]!, [c, d] = curve[section]!
      const samples = Math.max(1, Math.ceil(Math.max(distance(a, c), distance(b, d)) * 2))
      for (let i = 0; i <= samples; i++) {
        const t = i / samples
        const hit = firstWeaponContact([amount(a, c, t), amount(b, d, t)], inside)
        if (hit) return { point: hit, basis: 'sweep' as const }
      }
    }
    return undefined
  }
  // A held end pose can have already passed the target. Trace the path
  // between the preceding and contact poses without extending the weapon.
  const count = Math.max(stroke.length, prior.length)
  const from = evenPoints(prior, count), to = evenPoints(stroke, count)
  const travel = Math.max(...to.map((p, i) => distance(p, from[i]!)))
  const samples = Math.max(1, Math.ceil(travel / 2))
  for (let i = 0; i < samples; i++) {
    const path = to.map((end, j) => amount(from[j]!, end, i / samples))
    const hit = firstWeaponContact(path, inside)
    if (hit) return { point: hit, basis: 'sweep' as const }
  }
  return undefined
}

function contactBasis(strike: Strike | undefined, view: EffectView, projectile: boolean): DuelEffectGeometry['contactBasis'] {
  if (!strike) return 'miss'
  if (strike.point || view.defender.contact) return 'exact'
  if (projectile) return 'projectile'
  return strike.contact === 'block' || strike.contact === 'parry' ? 'guard' : 'body'
}

function missAim(s: Arena, side: Side, swing: RepresentativeAttack, from: ContactPoint): ContactPoint {
  const f = s[side], reach = s.reach[side]
  const viewport = s.geometry?.viewport ?? { width: 1000, height: 428 }
  const fitted = usesDaggerContact(s.geometry)
  const base = projectArenaPoint(f, viewport, fitted)
  const aimed = projectArenaPoint({
    x: clamp(f.x + swing.aimX * reach, 4, 96),
    y: clamp(f.y + swing.aimY * reach, 3, 49),
  }, viewport, fitted)
  return { x: from.x + aimed.x - base.x, y: from.y + aimed.y - base.y }
}

function direction(from: ContactPoint, to: ContactPoint, facing: number): ContactPoint {
  const length = distance(from, to)
  return length > 0 ? { x: (to.x - from.x) / length, y: (to.y - from.y) / length } : { x: facing, y: 0 }
}

/** Anchor the contact pose of A/B. A missing Strike represents a committed miss. */
export function basicEffectGeometry(s: Arena, side: Side, swing: RepresentativeAttack | undefined,
  view: EffectView, strike?: Strike): DuelEffectGeometry | undefined {
  if (!swing || (strike && strike.target !== opponent(side))) return
  const kit = s.weapons[side], { attacker } = view
  const trace = artwork[attacker.sprite]?.basic[swing.row], source = basicFile(attacker.sprite, kit)
  if (!trace || !source || duelRepresentative(attacker.sprite)?.kit !== kit) return
  const cel = representativeAttackCel(swing, s.t)
  if (cel !== swing.row * 8 + 4) return
  const face = swing.face, root = basicRootX(attacker.sprite)
  const from = platePoint(trace.from, attacker, face, root)
  const weapon = platePoint(trace.weapon, attacker, face, root)
  const projectile = isRangedWeapon(kit)
  const point = (p: Pixel) => platePoint(p, attacker, face, root)
  const visible = strike?.contact === 'hit' && !strike.point && !view.defender.contact && trace.edge && trace.priorEdge
    ? firstPaintedContact(s, side, view, strike,
      trace.edge.map(point), trace.priorEdge.map(point),
      attacker.sprite === 'ara' && kit === 'sword' ? basicSwordSweep(swing.row).map(([inner, tip]) => [point(inner), point(tip)] as const) : undefined)
    : undefined
  const to = strike ? visible?.point ?? targetPoint(s, side, view, from, weapon, strike, face, projectile)
    : projectile ? missAim(s, side, swing, from) : weapon
  const previous = platePoint(trace.previous, attacker, face, root)
  const aim = projectile ? direction(from, to, face)
    : kit === 'spear' ? direction(from, weapon, face) : direction(previous, weapon, face)
  return { from, weapon, to, aim, kit, profile: DUEL_WEAPONS[kit], projectile, source, cel,
    contactBasis: visible?.basis ?? contactBasis(strike, view, projectile) }
}

/** Anchor the authoritative grapple event at its current painted beat. */
export function grabEffectGeometry(s: Arena, side: Side, view: EffectView, strike: Strike): DuelEffectGeometry | undefined {
  const kit = s.weapons[side], { attacker } = view
  const trace = artwork[attacker.sprite], counter = s.counter
  const source = skillCelFile('anim-px/gen-' + attacker.sprite + '.png', kit)
  if (!trace || !source || duelRepresentative(attacker.sprite)?.kit !== kit ||
      counter?.kind !== 'grapple' || counter.owner !== side || strike.target !== opponent(side)) return
  const opening = strike.contact === 'grapple'
  const beat = opening ? -1 : counter.lastBeat
  if (beat === undefined || (!opening && strike.contact !== 'counterHit')) return
  const elapsed = (s.t - counter.since) / P.duel.hz
  const face = signedFace(s[side].faceX)
  const { id: cel, point } = skillPlacement(kit, elapsed, face, view)
  const hand = trace.openingHand
  const art = opening ? { from: hand, weapon: hand, previous: hand } : trace.special[cel]
  if (!art) return
  const from = point(art.from), weapon = point(art.weapon)
  const projectile = !opening && isRangedWeapon(kit)
  const to = targetPoint(s, side, view, from, weapon, strike, face, projectile)
  const aim = opening || projectile ? direction(from, to, face)
    : kit === 'spear' ? direction(from, weapon, face) : direction(point(art.previous), weapon, face)
  return { from, weapon, to, aim, kit, profile: DUEL_WEAPONS[kit], projectile, source, cel, beat,
    contactBasis: contactBasis(strike, view, projectile) }
}
