import { SPRITE_PX } from '../realm/data/spritePx.ts'
import { P } from '../tune/params.ts'
import { basicRootX, combatPlateScale } from '../raid/hero-registration.ts'
import type { Arena, Fighter, Side } from './arena.ts'
import { LEGACY_ATLAS, arenaAttackFrame, fighterMotion, pxAtlas } from './fighter-motion.ts'
import { representativeAttackCel, type RepresentativeAttack } from './representative-motion.ts'
import { DUEL_WEAPONS } from './weapon-profile.ts'
import { gaonContactRects, type GaonContactPlate } from './gaon-contact-data.ts'

export interface ContactPoint { x: number; y: number }
export interface ArenaViewport { width: number; height: number }
export interface ArenaGeometry {
  sprites: Readonly<Record<Side, string>>;
  representative: boolean;
  px: boolean;
  viewport: ArenaViewport;
  companion?: boolean;
  calm?: boolean;
}
export type ContactPolygon = readonly ContactPoint[]
export interface DaggerContactGeometry {
  blades: readonly ContactPolygon[];
  body: readonly ContactPolygon[];
  point: ContactPoint | null;
  depthAligned: boolean;
  lastActiveTick: boolean;
}

const FIELD = { width: 1000, height: 428 }
export const FIGHTER_RADIUS = 2
const SLOT_FOOT = 150
const SORI = SPRITE_PX['gen-sori']!

export function usesDaggerContact(geometry?: ArenaGeometry): boolean {
  if (!geometry?.px || !geometry.representative) return false
  const { me, foe } = geometry.sprites
  return (me === 'sori' && foe === 'gaon') || (me === 'gaon' && foe === 'sori')
}

export function arenaSpriteScale(viewport: ArenaViewport): number {
  return Math.min(viewport.width / FIELD.width, viewport.height / FIELD.height)
}

function onScreen(point: ContactPoint, viewport: ArenaViewport): ContactPoint {
  const scale = arenaSpriteScale(viewport)
  return {
    x: viewport.width / 2 + (point.x - FIELD.width / 2) * scale,
    y: viewport.height / 2 + (point.y - FIELD.height / 2) * scale,
  }
}

/**
 * 판 좌표 → 화면. 늘 기준 판(1000×428)에서 자리를 잡고 그 판을 화면에 맞춰 넣는다 — 장수 그림 배율(arenaSpriteScale)과 같은 배율이라
 * 창이 어떤 크기·비율이어도 「칼이 닿아 보이는 거리 = 맞는 거리」가 같다.
 * (옛 판은 자리를 창 폭에 · 그림을 창의 짧은 변에 맞춰, 넓은 PC 창에서는 칼이 닿아 보여도 훨씬 더 붙어야 맞았다 · 형 12-21)
 */
export function projectArenaPoint(point: ContactPoint, viewport: ArenaViewport, _fitted = true): ContactPoint {
  return onScreen({ x: FIELD.width * (.07 + .86 * point.x / 100), y: FIELD.height * (.46 + .39 * point.y / 52) }, viewport)
}
/** 기준 판 높이 (그림 배율을 기준 판에서 정할 때) */
export const ARENA_FIELD_HEIGHT = FIELD.height

// Coordinates traced from public/realm/raid/basic-sori.webp column 4 of
// each row. The hand and the sheath at her back are outside the attack.
const bladeCels: readonly ContactPolygon[] = [
  [{ x: 181, y: 67 }, { x: 187, y: 67 }, { x: 197, y: 69 }, { x: 189, y: 71 }, { x: 181, y: 72 }],
  [{ x: 163, y: 34 }, { x: 171, y: 29 }, { x: 176, y: 27 }, { x: 173, y: 32 }, { x: 165, y: 38 }],
]

const gaonAtlas = pxAtlas('gaon')
const gaonMainAtlas = pxAtlas('gaon', false)
export function gaonBodyFrame(f: Fighter, tick: number, companion = true, calm = false): number {
  const atlas = companion ? gaonAtlas : gaonMainAtlas
  if (f.action === 'attack') return arenaAttackFrame(atlas, tick, f.since, f.hitAt, f.readyAt)
  if (f.action === 'guard') return LEGACY_ATLAS.guard[0]!
  if (f.walking && f.action === 'idle') return 4 + Math.floor(tick / Math.max(1, P.duel.hz * .095)) % 8
  const msPerTick = 1000 / P.duel.hz
  return fighterMotion(atlas, { kind: f.action, t0: f.since * msPerTick }, tick * msPerTick, false, null, undefined, calm).frame
}

function gaonPlate(plate: GaonContactPlate): Readonly<Record<number, readonly ContactPolygon[]>> {
  return Object.fromEntries(Object.entries(gaonContactRects[plate]).map(([id,rects]) =>
    [id,rects.map(([top,bottom,left,right]) => [
      {x:left,y:top},{x:right,y:top},{x:right,y:bottom},{x:left,y:bottom},
    ])],
  ))
}

const gaonBodies = {
  main: gaonPlate('main'),
  companion: gaonPlate('companion'),
  cast: gaonPlate('cast'),
  guard: gaonPlate('guard'),
  fall: gaonPlate('fall'),
}

function gaonBody(s: Arena, side: Side): readonly ContactPolygon[] {
  const f = s[side]
  const geometry = s.geometry
  const swing = f.action === 'attack' ? s.swings[side] : undefined
  const cast = swing && representativeAttackCel(swing,s.t)
  const cel = gaonBodyFrame(f,s.t,geometry?.companion,geometry?.calm)
  const parts = f.action === 'guard' ? gaonBodies.guard[0]!
    : cast !== undefined && cast !== null ? gaonBodies.cast[cast]!
    : (cel >= 100 ? gaonBodies.fall : cel >= 20 ? gaonBodies.companion : gaonBodies.main)[cel] ?? gaonBodies.main[0]!
  const base = projectArenaPoint(f, FIELD)
  const face = f.faceX < 0 ? -1 : 1
  const evade = side === 'me' && !geometry?.calm ? s.evade : null
  const remainder = evade ? Math.max(0, (f.readyAt - s.t) / (f.readyAt - evade.since)) : 0
  const turn = evade ? evade.x * remainder * .16 : 0
  return parts.map(part => part.map(p => {
    const x = face * p.x, y = (1 - remainder * .15) * p.y
    return { x: base.x + x * Math.cos(turn) - y * Math.sin(turn), y: base.y + x * Math.sin(turn) + y * Math.cos(turn) }
  }))
}

function cross(a: ContactPoint, b: ContactPoint, p: ContactPoint): number {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
}

function intersection(blade: ContactPolygon, body: ContactPolygon, face: number): ContactPoint | null {
  let overlap = blade
  for (const [i, a] of body.entries()) {
    const b = body[(i + 1) % body.length]!
    const clipped: ContactPoint[] = []
    for (const [j, q] of overlap.entries()) {
      const p = overlap[(j + overlap.length - 1) % overlap.length]!
      const dp = face * cross(a, b, p), dq = face * cross(a, b, q)
      if ((dp < 0) !== (dq < 0)) {
        const fraction = dp / (dp - dq)
        clipped.push({ x: p.x + (q.x - p.x) * fraction, y: p.y + (q.y - p.y) * fraction })
      }
      if (dq >= 0) clipped.push(q)
    }
    if (clipped.length < 3) return null
    overlap = clipped
  }
  const center = overlap.reduce((sum, p) => ({ x: sum.x + p.x, y: sum.y + p.y }), { x: 0, y: 0 })
  return { x: center.x / overlap.length, y: center.y / overlap.length }
}

function daggerInField(s: Arena, side: Side, face: number, row: number): Omit<DaggerContactGeometry, 'lastActiveTick'> {
  const attacker = s[side]
  const victim = side === 'me' ? 'foe' : 'me'
  const defender = s[victim]
  const base = projectArenaPoint(attacker, FIELD)
  const spriteScale = combatPlateScale('sori', 1, SORI.bodyPx)
  const root = basicRootX('sori')
  const blade = bladeCels[row]!.map(({ x, y }) => ({
    x: base.x + face * (x - root) * spriteScale,
    y: base.y + (y - SLOT_FOOT) * spriteScale,
  }))
  const body = gaonBody(s, victim)
  // Screen silhouettes can cross while standing in different ground lanes.
  // The dagger lane has its weapon half-width plus the target's foot radius.
  const depthAligned = Math.abs(attacker.y - defender.y) <= DUEL_WEAPONS.dagger.halfWidth + FIGHTER_RADIUS
  let point: ContactPoint | null = null
  if (depthAligned) {
    const left=Math.min(...blade.map(p=>p.x)), right=Math.max(...blade.map(p=>p.x))
    const top=Math.min(...blade.map(p=>p.y)), bottom=Math.max(...blade.map(p=>p.y))
    for (const part of body) {
      if (part.every(p=>p.x<left) || part.every(p=>p.x>right) ||
          part.every(p=>p.y<top) || part.every(p=>p.y>bottom)) continue
      point = intersection(blade, part, defender.faceX < 0 ? -1 : 1)
      if (point) break
    }
  }
  return { blades: [blade], body, point, depthAligned }
}

export function isDaggerSide(s: Arena, side: Side): boolean {
  return usesDaggerContact(s.geometry) && s.geometry?.sprites[side] === 'sori' && s.weapons[side] === 'dagger'
}

export function daggerContactGeometry(s: Arena, side: Side, viewport = s.geometry?.viewport ?? FIELD): DaggerContactGeometry | null {
  if (!isDaggerSide(s, side) || s[side].action !== 'attack') return null
  const swing = s.swings[side]
  if (!swing || !daggerActive(swing, s.t)) return null
  const { blades, body, point, depthAligned } = daggerInField(s, side, swing.face, swing.row)
  const project = (polygon: ContactPolygon) => polygon.map(p => onScreen(p, viewport))
  return { blades: blades.map(project), body: body.map(project), point: point && onScreen(point, viewport), depthAligned,
    lastActiveTick: !daggerActive(swing, s.t + 1) }
}

function daggerActive(swing: RepresentativeAttack, tick: number): boolean {
  return representativeAttackCel(swing, tick) === swing.row * 8 + 4
}

export function canReachWithDagger(s: Arena, side: Side): boolean {
  const attacker = s[side], defender = s[side === 'me' ? 'foe' : 'me']
  const previous = s.swings[side]
  if (attacker.action === 'attack' && s.t < attacker.readyAt && previous) {
    return daggerInField(s, side, previous.face, previous.row).point !== null
  }
  const face = (defender.x === attacker.x ? attacker.faceX : defender.x - attacker.x) < 0 ? -1 : 1
  return daggerInField(s, side, face, previous?.row === 0 ? 1 : 0).point !== null
}
