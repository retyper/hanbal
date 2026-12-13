import { ARA_SWORD_BLADES } from './effect-landmarks.ts'
import type { BasicSwing } from '../raid/basic-motion.ts'
import { classicSignature, releaseCel, signatureCel, signatureMoves } from '../raid/signature-moves.ts'

type Point = readonly [x: number, y: number]
type Rect = readonly [x: number, y: number, w: number, h: number]

type Blade = { root: Point; tip: Point }

export type SwordTrailFrame = {
  source: string
  id: number
  crop: Rect
  rect: Rect
  flip?: boolean
}

type TrailRecipe = {
  poses: readonly [previous: Blade, current: Blade] | readonly [previous: Blade, contact: Blade, current: Blade]
  handLift?: number
  strength: number
  last: number
}

const blade = (root: Point, tip: Point): Blade => ({ root, tip })

// Crop-local grip and blade point on the original right-facing plates.
// Measured against the basic/ult WebPs and the weapon-basic/skill-poses Ara trace.
const b = ARA_SWORD_BLADES.basic, u = ARA_SWORD_BLADES.skill
const aReady = blade(...b[3]), aContact = blade(...b[4])
const bReady = blade(...b[11]), bContact = blade(...b[12])
const lungeReady = blade(...u[10]), lunge = blade(...u[11]), thrust = blade(...u[12])

const basic: Readonly<Partial<Record<number, TrailRecipe>>> = {
  4: { poses: [aReady, aContact], strength: 1, last: 1 },
  5: { poses: [aReady, aContact, blade(...b[5])], strength: .48, last: .72 },
  11: { poses: [blade(...b[10]), bReady], handLift: 18, strength: .65, last: 1 },
  12: { poses: [bReady, bContact], strength: 1, last: 1 },
  13: { poses: [bReady, bContact, blade(...b[13])], strength: .34, last: .56 },
}

const signature: Readonly<Partial<Record<number, TrailRecipe>>> = {
  11: { poses: [lungeReady, lunge], strength: .65, last: 1 },
  12: { poses: [lunge, thrust], strength: .9, last: 1 },
  13: { poses: [thrust, blade(...u[13])], strength: .6, last: .85 },
  15: { poses: [blade(...u[14]), blade(...u[15])], strength: .65, last: .76 },
}

const unit = (n: number) => Math.max(0, Math.min(1, n))

// Same cel windows as basicFrame. Only the fraction of the current window is needed.
export function basicSwordTrailProgress(swing: Pick<BasicSwing, 'started' | 'duration' | 'contact'>, time: number): number {
  const { started, duration, contact } = swing
  const age = time - started
  const tail = duration - contact
  if (age < 0) return 0
  if (age >= duration || !(tail > 0 && contact > 0)) return 1
  const boundaries = [0, .24 * contact, .56 * contact, .81 * contact, contact,
    contact + .14 * tail, contact + .42 * tail, contact + .72 * tail, duration]
  const next = boundaries.findIndex(boundary => age < boundary - 1e-9)
  if (next < 1) return 1
  const start = boundaries[next - 1]!
  return unit((age - start) / (boundaries[next]! - start))
}

export function signatureSwordTrailProgress(time: number, classic = false): number {
  const { frames, end } = signatureMoves.sword
  const cel = signatureCel('sword', time, classic)
  if (classic) {
    const [oldContact, oldEnd] = classicSignature.sword
    const contact = frames[releaseCel]
    time = time <= oldContact ? time * contact / oldContact :
      contact + (time - oldContact) * (end - contact) / (oldEnd - oldContact)
  }
  const start = frames[cel]!
  return unit((time - start) / ((frames[cel + 1] ?? end) - start))
}

function interpolatePoint(from: Point, to: Point, t: number): Point {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
}

/** Rotate around the advancing grip. A descends via the upper arc, B rises via the lower arc. */
function interpolateBlade(from: Blade, to: Blade, t: number, handLift = 0): Blade {
  if (t <= 0) return from
  if (t >= 1) return to
  const [x, y] = interpolatePoint(from.root, to.root, t)
  // In the low turnaround the wrist lifts as the tip passes beneath it.
  const root: Point = [x, y - 4 * t * (1 - t) * handLift]
  const [ax, ay] = [from.tip[0] - from.root[0], from.tip[1] - from.root[1]]
  const [bx, by] = [to.tip[0] - to.root[0], to.tip[1] - to.root[1]]
  const a = Math.atan2(ay, ax)
  const b = Math.atan2(by, bx)
  const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a))
  const angle = a + turn * t
  const length = Math.hypot(ax, ay) * (1 - t) + Math.hypot(bx, by) * t
  return { root, tip: [root[0] + Math.cos(angle) * length, root[1] + Math.sin(angle) * length] }
}

function trailSections(recipe: TrailRecipe, phase: number): Blade[] {
  const [from, to, follow] = recipe.poses
  // A follow-through retains only the end of the swing. The older edge retreats as each pose holds.
  const onset = (follow ? .78 : .08) + phase * (follow ? .66 : .72)
  const end = follow ? 2 : 1
  return Array.from({ length: 9 }, (_, index) => {
    const t = onset + (end - onset) * index / 8
    return follow && t > 1 ? interpolateBlade(to, follow, t - 1) : interpolateBlade(from, to, t, recipe.handLift)
  })
}

function innerEdge(blade: Blade, index: number): Point {
  return interpolatePoint(blade.tip, blade.root, index * .065)
}

/** Cross-sections of the visible slash at release, in the original plate coordinates. */
export function basicSwordSweep(row: number): readonly (readonly [Point, Point])[] {
  const recipe = row === 0 ? basic[4]! : basic[12]!
  return trailSections(recipe, 0).map((section, i) => [innerEdge(section, i), section.tip])
}

/** Sections progress from the fading tail to the exact current blade in drawImage coordinates. */
export function swordTrailGeometry(frame: SwordTrailFrame, progress = 0) {
  const source = frame.source.replaceAll('\\', '/').split(/[?#]/, 1)[0]!
  const isBasic = /(?:^|\/)raid\/basic-ara\.webp$/.test(source)
  const isSignature = /(?:^|\/)raid\/ult-ara\.webp$/.test(source)
  if (!isBasic && !isSignature) return null
  const recipe = (isBasic ? basic : signature)[frame.id]
  if (!recipe || !Number.isFinite(progress)) return null
  const [w, h, cols] = isBasic ? [208, 160, 8] : [256, 256, 4]
  const [sx, sy, sw, sh] = frame.crop
  if (sx !== frame.id % cols * w || sy !== Math.floor(frame.id / cols) * h || sw !== w || sh !== h) return null
  const [dx, dy, dw, dh] = frame.rect
  if (!(dw > 0 && dh > 0) || !frame.rect.every(Number.isFinite)) return null
  const phase = unit(progress / recipe.last)
  if (phase >= 1) return null

  const map = ([x, y]: Point): Point => {
    const offset = (x + .5) / w * dw
    return [frame.flip ? dx + dw - offset : dx + offset, dy + (y + .5) / h * dh]
  }
  const sections = trailSections(recipe, phase).map(section => ({ root: map(section.root), tip: map(section.tip) }))
  const fade = phase < .36 ? 1 : phase < .7 ? .62 : .24
  const alpha = recipe.strength * fade * (1 - phase ** 1.65)
  return { blade: sections.at(-1)!, sections, alpha, pixel: Math.min(dw / w, dh / h) }
}

/** Draw before the sprite, in the same local transform as its image. */
export function drawSwordTrail(ctx: CanvasRenderingContext2D, frame: SwordTrailFrame, progress = 0, reduced = false): boolean {
  if (reduced) return false
  const trail = swordTrailGeometry(frame, progress)
  if (!trail) return false

  const { sections, alpha, pixel } = trail
  ctx.save()
  const opacity = ctx.globalAlpha * alpha
  // Leave the space between the lit cutting edge and its shorter warm accent empty.
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#e6b967'
  // The inner streak follows the same rotation as the tip, just inside its radius.
  // Changing its radius abruptly makes a straight-sided notch in an upward cut.
  for (let i = 3; i <= 7; i++) {
    const previous = sections[i - 1]!
    const next = sections[i]!
    const tail = interpolatePoint(previous.tip, previous.root, .13)
    const head = interpolatePoint(next.tip, next.root, .13)
    ctx.lineWidth = pixel * (i < 5 ? .8 : i < 7 ? 1.6 : 1)
    ctx.globalAlpha = opacity * (i < 6 ? i * .095 : (9 - i) * .16)
    ctx.beginPath()
    ctx.moveTo(...tail)
    ctx.lineTo(...head)
    ctx.stroke()
  }
  ctx.strokeStyle = '#fff2c8'
  for (let i = 1; i < sections.length; i++) {
    ctx.lineWidth = pixel * (i < 3 ? .7 : i < 5 ? 1.25 : i < 8 ? 2.2 : 2.8)
    ctx.globalAlpha = opacity * (i < 4 ? .15 + i * .07 : i * .12)
    ctx.beginPath()
    ctx.moveTo(...sections[i - 1]!.tip)
    ctx.lineTo(...sections[i]!.tip)
    ctx.stroke()
  }
  ctx.restore()
  return true
}
