/** Bake the small runtime table from the hand-traced sprite coordinates. */
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { grabSkillAction, representativeGrab } from '../src/duel/representative-motion.ts'
import { pxAtlas } from '../src/duel/fighter-motion.ts'
import { representativeReactionPlate } from '../src/raid/representative-reaction.ts'
import { duelRepresentatives } from '../src/duel/representative-roster.ts'
import { SPRITE_PX } from '../src/realm/data/spritePx.ts'
import { signatureCel, signatureKit } from '../src/raid/signature-moves.ts'
import { skillCel } from '../src/raid/skill-cels.ts'
import type { Kit } from '../src/raid/haebi.ts'
import { P } from '../src/tune/params.ts'
import { makeOmakeMotions } from './bake-omake-motions.ts'

type Png = { w: number; h: number; px: Uint8Array }
const { decodePng } = await import(new URL('./png.mjs', import.meta.url).href) as {
  decodePng: (file: URL) => Png
}

type Pixel = readonly [number, number]
type Trace = { j: readonly Pixel[]; w: readonly Pixel[]; frontArm?: 'left' | 'right'; arrowTip?: Pixel }
type Art = { from: Pixel; weapon: Pixel; previous: Pixel; edge?: readonly Pixel[]; priorEdge?: readonly Pixel[] }
type PoseTable = Record<string, Record<string, Trace>>
const output = new URL('../src/duel/effect-landmarks.ts', import.meta.url)

function file<T>(name: string): T {
  return JSON.parse(readFileSync(new URL('./sprite-kit/weapon-' + name + '-poses.json', import.meta.url), 'utf8')) as T
}

function hand(trace: Trace) {
  return trace.j[trace.frontArm === 'left' ? 8 : 5]!
}

function basicTip(kit: Kit, trace: Trace) {
  // The sling cord loops back after the rounded stone pocket.
  if (kit === 'sling') return trace.w.reduce((a, b) => a[0] >= b[0] ? a : b)
  return trace.w.at(-1)!
}

function basicEdge(kit: Kit, trace: Trace): readonly Pixel[] {
  if (kit === 'axe' || kit === 'sword' && trace.w.length >= 3) return trace.w.slice(-2)
  if (kit === 'spear') return trace.w.slice(1)
  if (kit === 'whip') return trace.w.slice(1)
  const a = trace.w[0]!, b = trace.w.at(-1)!
  // The first eighth is the hand/guard; the remaining line is the visible blade.
  return [[a[0] + (b[0] - a[0]) * .12, a[1] + (b[1] - a[1]) * .12], b]
}

function basicArt(kit: Kit, trace: Trace, previous: Trace): Art {
  if (kit === 'bow') {
    // The release hand is already opening. Continue the nocked arrow from the last painted tip.
    const release = trace.arrowTip ?? previous.arrowTip ?? trace.j[8]!
    return { from: release, weapon: release, previous: previous.j[8]! }
  }
  const weapon = basicTip(kit, trace)
  const from = kit === 'sling' || kit === 'magic' ? weapon
    : kit === 'spear' ? trace.w[1]! : trace.w[0] ?? hand(trace)
  const motion = { from, weapon, previous: basicTip(kit, previous) }
  return kit === 'sling' || kit === 'magic' ? motion
    : { ...motion, edge: basicEdge(kit, trace), priorEdge: basicEdge(kit, previous) }
}

function skillArt(kit: Kit, trace: Trace, previous: Trace): Art {
  const grip = trace.w[0] ?? hand(trace), tip = trace.w.at(-1) ?? grip
  if (kit === 'bow') {
    const release = trace.arrowTip ?? previous.arrowTip ?? trace.j[8]!
    return { from: trace.j[8]!, weapon: release, previous: previous.j[8]! }
  }
  if (kit === 'sling') {
    // At release the stone leaves the pouch visible in the preceding cel.
    // The preceding and release cels share one sprite-local rectangle.
    return { from: [216, 145], weapon: tip, previous: previous.w.at(-1)! }
  }
  if (kit === 'magic') {
    // The bell stays in the near hand. The bare forward hand releases the wave.
    return { from: trace.j[8]!, weapon: trace.j[8]!, previous: previous.j[8]! }
  }
  return { from: kit === 'spear' ? trace.j[8]! : grip, weapon: tip,
    previous: previous.w.at(-1) ?? hand(previous) }
}

type Crop = readonly [number, number, number, number]

function bodyInk(trace: Trace, root: number, feet: number, image: Png, crop: Crop) {
  const [ox, oy, w, h] = crop
  const [head, neck, hip] = trace.j
  const rightKnee = trace.j[9]!, leftKnee = trace.j[11]!
  const knees: Pixel = [(rightKnee[0] + leftKnee[0]) / 2, Math.max(rightKnee[1], leftKnee[1])]
  const top = Math.max(0, Math.floor(head![1] - Math.max(12, neck![1] - head![1])))
  // Low cuts can cross the painted thigh below the belt. Read the silhouette
  // down to the knees while leaving the planted boots outside the hit mask.
  const end = Math.min(h, Math.ceil(Math.max(knees[1], hip![1] + (hip![1] - neck![1]) * .48)))
  const rows: number[] = []
  for (let y = top; y < end; y++) {
    const [a, b] = y < neck![1] ? [head!, neck!] : y < hip![1] ? [neck!, hip!] : [hip!, knees]
    const t = Math.max(0, Math.min(1, (y - a[1]) / Math.max(1, b[1] - a[1])))
    const center = a[0] + (b[0] - a[0]) * t
    const left = Math.max(0, Math.floor(center - 44), root - 127)
    const right = Math.min(w, Math.ceil(center + 44), root + 127)
    const spans: [number, number][] = []
    let start = -1
    for (let x = left; x <= right; x++) {
      const ink = x < right && image.px[((oy+y)*image.w+ox+x)*4+3]! >= 128
      if (ink && start < 0) start = x
      if (!ink && start >= 0) {
        // A one-pixel fringe should not place the impact outside the body.
        if (x - start > 1) spans.push([start, x])
        start = -1
      }
    }
    const distance = ([start, end]: [number, number]) => Math.max(0, start - center, center - end)
    spans.sort((p, q) => distance(p) - distance(q))
    for (const i of [0, 1]) {
      const span = spans[i]
      if (span) rows.push(span[0] - root + 128, span[1] - root + 128)
      else rows.push(128, 128)
    }
  }
  return { row: top - feet, runs: Buffer.from(rows).toString('base64') }
}

function targetArt(trace: Trace, root: number, feet: number, ink?: ReturnType<typeof bodyInk>) {
  const [head, neck, hip, rightShoulder, , , leftShoulder] = trace.j
  return {
    chest: [(neck![0] + hip![0]) / 2 - root, (neck![1] + hip![1]) / 2 - feet],
    top: (head![1] + neck![1]) / 2 - feet,
    bottom: hip![1] + (hip![1] - neck![1]) * .40 - feet,
    halfWidth: Math.max(8, Math.abs(rightShoulder![0] - leftShoulder![0]) * .65), ink,
  }
}

function cel(kit: Kit, tick: number) {
  const elapsed = tick / P.duel.hz
  return signatureKit(kit) ? signatureCel(kit, elapsed) : skillCel(kit, grabSkillAction(kit, elapsed))
}

export function effectLandmarksText() {
  const basic = file<PoseTable>('basic')
  const skills = file<PoseTable>('skill')
  const reactions = file<Record<string, { hit: Record<string, Trace> }>>('reaction')
  const bodies = file<Record<string, { idle: Record<string, Trace> }>>('body')
  const motions = makeOmakeMotions()
  const lines = duelRepresentatives.map(({ sprite, kit }) => {
    const strokes = basic[sprite]!, trace = skills[sprite]!
    const move = representativeGrab(sprite)!
    const stats = SPRITE_PX['gen-' + sprite]!
    const guard = strokes.guard!
    const guardHands = [guard.j[5], guard.j[8]].filter((p): p is Pixel => p !== undefined)
    const guardPoints = kit === 'magic' || kit === 'sling' || kit === 'whip' ? guardHands : [...guardHands, ...guard.w]
    const special: Record<number, Art> = {}
    const openingHand = hand(trace[cel(kit, 0)]!)
    for (const seconds of move.beats) {
      const tick = Math.round(seconds * P.duel.hz)
      const id = cel(kit, tick)
      let prior = tick - 1
      while (prior > 0 && cel(kit, prior) === id) prior--
      special[id] = skillArt(kit, trace[id]!, trace[cel(kit, prior)]!)
    }
    const addition = pxAtlas(sprite).plan?.xGeom
    const actor = motions.actors.find(actor => actor.sprite === sprite)!
    const png = new Map<string, Png>()
    const mask = (pose: Trace, atlasFrame: (typeof actor.actions.hit)[number] | undefined, root: number, feet: number) => {
      if (!atlasFrame) return
      const { source, crop } = atlasFrame
      let image = png.get(source)
      if (!image) {
        image = decodePng(new URL('../public/realm/' + source, import.meta.url))
        png.set(source, image)
      }
      return bodyInk(pose, root, feet, image, crop)
    }
    const hurt = Object.fromEntries(Object.entries(reactions[sprite]!.hit).map(([key, pose]) => {
      const id = Number(key.split(':').at(-1))
      const plate = representativeReactionPlate(sprite, id)
      const root = plate ? -plate.rect[0] : id >= 20 && addition ? addition.root : stats.cell[0] / 2
      const feet = plate ? -plate.rect[1] : id >= 20 && addition ? addition.foot : stats.feet
      return [id, targetArt(pose, root, feet, mask(pose, actor.actions.hit.find(frame => frame.id === id), root, feet))]
    }))
    const art = {
      basic: [basicArt(kit, strokes[4]!, strokes[3]!), basicArt(kit, strokes[12]!, strokes[11]!)],
      special, openingHand, guard: guardPoints, body: targetArt(bodies[sprite]!.idle[0]!, stats.cell[0] / 2, stats.feet,
        mask(bodies[sprite]!.idle[0]!, actor.actions.idle.find(frame => frame.id === 0), stats.cell[0] / 2, stats.feet)), hurt,
    }
    return '  ' + JSON.stringify(sprite) + ': ' + JSON.stringify(art) + ','
  })
  const sword = (rows: PoseTable, ids: number[]) => Object.fromEntries(ids.map(id => {
    const points = rows.ara![id]!.w
    return [id, points.slice(-2)]
  }))
  const swordBlades = { basic: sword(basic, [3,4,5,10,11,12,13]), skill: sword(skills, [10,11,12,13,14,15]) }
  return '// Generated from the painted poses by tools/bake-duel-effect-landmarks.ts.\nexport const EFFECT_ART = {\n' +
     lines.join('\n') + '\n} as const\n' +
     'export const ARA_SWORD_BLADES = ' + JSON.stringify(swordBlades) + ' as const\n'
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const generated = effectLandmarksText()
  if (process.argv.includes('--check')) {
    if (readFileSync(output, 'utf8') !== generated) throw Error('Duel effect anchors are out of date')
  } else writeFileSync(output, generated)
}
