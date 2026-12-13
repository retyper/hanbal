/** Bake the representative duel gallery from the live arena, motion and art rules. */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createArena, stepArena } from '../src/duel/arena.ts'
import { arenaAttackFrame, arenaWalkCycleTicks, arenaWalkFrame, fighterMotion, pxAtlas } from '../src/duel/fighter-motion.ts'
import { grabSkillAction, representativeAttackCel, representativeGrab } from '../src/duel/representative-motion.ts'
import { duelRepresentatives } from '../src/duel/representative-roster.ts'
import { usesMainDuelStrip } from '../src/duel/sprite-source.ts'
import { kitOfSprite } from '../src/raid/hero-kit.ts'
import type { Kit } from '../src/raid/haebi.ts'
import { basicFile, basicRecoveryFrame } from '../src/raid/basic-motion.ts'
import { basicRootX, combatPlateScale, walkRegistration } from '../src/raid/hero-registration.ts'
import { STRIP_CELLS, companionOf, usesCompanion } from '../src/raid/hero-idle.ts'
import { fallCells, fallTime } from '../src/raid/ko.ts'
import { representativeReactionPlate } from '../src/raid/representative-reaction.ts'
import { paintedSkillSpriteFrame, skillCelFile, soseonoSpearFile, soseonoSpearSpriteFrame } from '../src/raid/skill-cels.ts'
import { SKILL_BEATS, skillRigFrame, type SkillAction } from '../src/raid/skill-motion.ts'
import { signatureKit } from '../src/raid/signature-moves.ts'
import { signatureSpriteFrame } from '../src/raid/signature-moves.ts'
import { companionPlace } from '../src/raid/strip-geom.ts'
import { SPRITE_PX } from '../src/realm/data/spritePx.ts'
import { HAEBI_END, HAEBI_IDLE, HAEBI_KO, P } from '../src/tune/params.ts'

type Box = readonly [number, number, number, number]
type Point = readonly [number, number]
type Drawing = { source: string; id: number; crop: Box; rect: Box; flip: boolean; contact?: true }
type Frame = Drawing & { ticks: number; positions?: Point[] }
type Action = 'idle' | 'walk' | 'basicA' | 'basicB' | 'guard' | 'hit' | 'skill' | 'fall'
type MotionActor = { sprite: string; name: string; kit: Kit; actions: Record<Action, Frame[]>; review?: string }
type MotionEntry = Pick<MotionActor, 'sprite' | 'name' | 'kit'> & { mu: number }

const additionalForms: readonly [sprite: string, name: string][] = [
  ['soseono', '소서노'],
  ['aw1-soseono', '소서노 (각성)'],
]
const hz = P.duel.hz
const realm = new URL('../public/realm/', import.meta.url)
const output = new URL('omake/motions.json', realm)
const ATLAS_CELL = { width: 208, height: 160, columns: 8, foot: 150 }
const NO_PRESS = { x: 0, y: 0, attack: false, guard: false }
const review: Readonly<Record<string, string>> = {
  ara: '걷기에서 윗몸 이동이 보입니다. 평타 회수 두 칸은 원본 대기 자세로 이어집니다.',
  haebi: '걷기에서 머리와 상체가 좌우로 움직입니다.',
  sori: '착지와 대기에서 발 높이는 이어지고 발의 가로 간격은 달라집니다.',
  'base-g-38-chopal-palmae': '피격 때 움츠렸다가 젖혀지고, 쓰러질 때 무릎과 손을 차례로 짚습니다.',
  gaon: '비기 마지막 칸에서 대기로 넘어갈 때 발과 외곽선의 위치가 바뀝니다.',
}

const tickAt = (seconds: number) => Math.ceil(seconds * hz - 1e-9)
const msAt = (tick: number) => tick * 1000 / hz
const round = (n: number) => Math.round(n * 10000) / 10000
function scaleRect(rect: Box, scale: number): Box {
  return [round(rect[0] * scale), round(rect[1] * scale), round(rect[2] * scale), round(rect[3] * scale)]
}

function cellCrop(id: number, columns: number, width: number, height: number): Box {
  return [id % columns * width, Math.floor(id / columns) * height, width, height]
}

function sampled(length: number, draw: (tick: number) => Drawing): Frame[] {
  const frames: Frame[] = []
  let previous = ''
  for (let tick = 0; tick < length; tick++) {
    const drawing = draw(tick)
    const key = JSON.stringify(drawing)
    if (frames.length > 0 && key === previous) frames[frames.length - 1]!.ticks++
    else frames.push({ ...drawing, ticks: 1 })
    previous = key
  }
  return frames
}

function pngDimensions(source: string): readonly [number, number] {
  const png = readFileSync(new URL(source, realm))
  if (png.toString('ascii', 12, 16) !== 'IHDR') throw Error(`Expected a PNG strip: ${source}`)
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}

function basicTiming(kit: Kit, mu: number, guard = false) {
  const arena = createArena({ seed: 1, muMe: mu, muFoe: 1, tier: 0, weapons: { me: kit, foe: 'sword' } })
  stepArena(arena, { ...NO_PRESS, attack: !guard, guard })
  const { action, since, hitAt, readyAt } = arena.me
  if (action !== (guard ? 'guard' : 'attack')) throw Error(`Could not start ${kit} ${action}`)
  return { hitAt: hitAt - since, readyAt: readyAt - since }
}

function hitDuration(): number {
  const arena = createArena({ seed: 1, muMe: 5, muFoe: 1, tier: 0 })
  arena.foe.x = arena.me.x + 6
  arena.nextAttack = Number.MAX_SAFE_INTEGER
  stepArena(arena, { ...NO_PRESS, attack: true })
  while (arena.t < arena.me.hitAt) stepArena(arena, NO_PRESS)
  if (arena.foe.action !== 'hit') throw Error('Could not reproduce an unguarded hit')
  return arena.foe.readyAt - arena.foe.since
}

function plate(source: string, id: number, root: number, scale: number): Drawing {
  const { width, height, columns, foot } = ATLAS_CELL
  return {
    source, id, crop: cellCrop(id, columns, width, height),
    rect: scaleRect([-root, -foot, width, height], scale), flip: false,
  }
}

function soseonoSkill(main: string, scale: number): Frame[] {
  const source = soseonoSpearFile(main)
  if (!source || !existsSync(new URL(source, realm))) throw Error(`Missing spear painting for ${main}`)
  const {contact,settle} = SKILL_BEATS.spear
  const frames: Array<Frame & {positions: Point[]}> = []
  for (let tick = 0; tick < tickAt(contact+settle); tick++) {
    const elapsed = tick / hz
    const {pose} = skillRigFrame('spear',{elapsed} as SkillAction)
    const heelY = Math.max(pose.foot[1],pose.rearFoot[1])
    const {id,crop,rect} = soseonoSpearSpriteFrame(elapsed,heelY,false)
    const scaled = scaleRect(rect,scale)
    let frame = frames.at(-1)
    if (frame?.id !== id) {
      const mark = tick === tickAt(contact) ? {contact:true as const} : {}
      frame = {source,id,crop,rect:scaled,flip:false,ticks:0,positions:[],...mark}
      frames.push(frame)
    }
    frame.ticks++
    frame.positions.push([scaled[0],scaled[1]])
  }
  // Keep one frame per painted cel while preserving takeoff and recovery motion within it.
  return frames.map(({positions,...frame}) =>
    positions.some(([x,y]) => x !== frame.rect[0] || y !== frame.rect[1]) ? {...frame,positions} : frame)
}

function actorMotions(entry: MotionEntry, column: number | undefined, hitTicks: number): MotionActor {
  const { sprite, name, kit, mu } = entry
  const main = `anim-px/gen-${sprite}.png`
  const companion = companionOf(main)
  if (column === undefined && !usesMainDuelStrip(sprite)) throw Error(`Gallery strip must match the duel source for ${sprite}`)
  const loaded = existsSync(new URL(companion, realm))
  const atlas = pxAtlas(sprite, loaded)
  const meta = SPRITE_PX['gen-' + sprite]
  if (!meta) throw Error(`Missing sprite metadata for ${sprite}`)
  const { cell: [width, height], feet, bodyPx } = meta
  const mainSize = pngDimensions(main)
  if (mainSize[0] !== width * STRIP_CELLS || mainSize[1] !== height) throw Error(`Unexpected strip dimensions for ${sprite}`)
  const extra = usesCompanion(atlas.plan ?? null) ? pngDimensions(companion) : undefined
  const extraCount = (atlas.plan?.cells ?? STRIP_CELLS) - STRIP_CELLS
  const xGeom = atlas.plan?.xGeom
  function body(id: number, walking = false): Drawing {
    const reaction = representativeReactionPlate(sprite, id)
    if (reaction) return { ...reaction, id, flip: false }
    if (id < STRIP_CELLS) {
      const offset = walking ? walkRegistration(main, id, height) : 0
      return { source: main, id, crop: cellCrop(id, STRIP_CELLS, width, height), rect: [-width / 2 + offset, -feet, width, height], flip: false }
    }
    if (!extra || extraCount <= 0 || extra[0] % extraCount !== 0) throw Error(`Invalid companion cell ${id} for ${sprite}`)
    const [w, h] = [extra[0] / extraCount, extra[1]]
    const place = xGeom ? companionPlace(w, h, 1, feet, xGeom) : { left: -w / 2, top: -feet }
    return { source: companion, id, crop: cellCrop(id - STRIP_CELLS, extraCount, w, h), rect: [place.left, place.top, w, h], flip: false }
  }

  const idle = (t: number) => body(fighterMotion(atlas, { kind: 'idle', t0: 0 }, msAt(t), false).frame)
  const idlePlan = atlas.plan
  const hasIdleEvents = idlePlan?.blink !== undefined || Boolean(idlePlan?.breath?.length || idlePlan?.quirk?.length)
  const idleSeconds = idlePlan
    ? (hasIdleEvents ? HAEBI_IDLE.cycle : idlePlan.hold * idlePlan.base.length)
    : (atlas.idleMs ?? P.duel.fighterIdleMs) * atlas.idle.length / 1000
  const guardTicks = basicTiming(kit, mu, true).readyAt
  const down = fallCells(atlas.fall, atlas.hit, atlas.dead)
  const fallTicks = tickAt(HAEBI_END.defeat.freeze + fallTime(down))
  const fall = sampled(fallTicks, tick => body(fighterMotion(atlas, { kind: 'hit', t0: 0 }, msAt(tick), false, 'dead', msAt(tick)).frame))
  fall.push({ ...body(down[down.length - 1]!), ticks: tickAt(HAEBI_KO.hold) })

  const idleFrames = sampled(tickAt(idleSeconds), idle)
  const walkFrames = sampled(arenaWalkCycleTicks(atlas, hz), tick => body(arenaWalkFrame(atlas, tick, hz), true))
  const hitFrames = sampled(hitTicks, tick => body(fighterMotion(atlas, { kind: 'hit', t0: 0 }, msAt(tick), false, null, undefined, false, msAt(hitTicks)).frame))
  const attackTime = basicTiming(kit, mu)

  // These forms use the ordinary arena attack on their own strip.
  if (column === undefined) {
    const basicA = sampled(attackTime.readyAt, tick => {
      const drawing = body(arenaAttackFrame(atlas, tick, 0, attackTime.hitAt, attackTime.readyAt))
      return tick === attackTime.hitAt ? { ...drawing, contact: true } : drawing
    })
    return { sprite, name, kit, actions: {
      idle: idleFrames, walk: walkFrames, basicA, basicB: [],
      guard: [{ ...body(atlas.guard[atlas.guard.length - 1]!), ticks: guardTicks }],
      hit: hitFrames, skill: soseonoSkill(main,bodyPx/50), fall,
    } }
  }

  const basic = basicFile(sprite, kit)
  const skill = skillCelFile(main, kit)
  const grab = representativeGrab(sprite)
  if (!basic || !skill || !grab) throw Error(`Missing representative motion for ${sprite}`)
  const scale = combatPlateScale(sprite, 1, bodyPx)
  const guard = plate('duel/representative-guards.webp', column, 83, scale)
  function swing(row: 0 | 1): Frame[] {
    return sampled(attackTime.readyAt, tick => {
      const id = representativeAttackCel({ since: 0, ...attackTime, face: 1, aimX: 1, aimY: 0, row }, tick)
      if (id === null) throw Error(`Missing ${kit} attack cel at tick ${tick}`)
      const recovery = basicRecoveryFrame(sprite, id)
      const drawing = recovery === null ? plate(basic!, id, basicRootX(sprite), scale) : body(recovery)
      return tick === attackTime.hitAt ? { ...drawing, contact: true } : drawing
    })
  }


  const skillScale = bodyPx / 50 * (kit === 'bow' ? 138 / 124 : kit === 'whip' ? 188 / 169 : 1)
  const contact = new Set(grab.beats.map(tickAt))
  const skillFrames = sampled(tickAt(grab.duration), tick => {
    const elapsed = tick / hz
    const mark = contact.has(tick) ? { contact: true as const } : {}
    if (signatureKit(kit)) {
      const { id, crop, rect } = signatureSpriteFrame(kit, elapsed)
      return { source: skill, id, crop, rect: scaleRect(rect, skillScale), flip: false, ...mark }
    }
    const { id, crop, rect, x, y, face } = paintedSkillSpriteFrame(kit, grabSkillAction(kit, elapsed), 0, 0, -1, false)
    const left = face < 0 ? x - rect[0] - rect[2] : x + rect[0]
    return { source: skill, id, crop, rect: scaleRect([left, y + rect[1], rect[2], rect[3]], skillScale), flip: face < 0, ...mark }
  })

  const actions = {
    idle: idleFrames,
    walk: walkFrames,
    basicA: swing(0), basicB: swing(1), guard: [{ ...guard, ticks: guardTicks }],
    hit: hitFrames,
    skill: skillFrames, fall,
  }
  const note = review[sprite]
  return { sprite, name, kit, actions, ...(note ? { review: note } : {}) }
}

export function makeOmakeMotions() {
  const hitTicks = hitDuration()
  const actors = duelRepresentatives.map((entry, column) => actorMotions(entry, column, hitTicks))
  const additionalActors = additionalForms.map(([sprite, name]) =>
    actorMotions({ sprite, name, kit: kitOfSprite(sprite.replace(/^aw[12]-/, '')), mu: 5 }, undefined, hitTicks))
  const newCastFile = new URL('omake/new-cast/motions.json', realm)
  const newCast = JSON.parse(readFileSync(newCastFile, 'utf8')) as MotionActor[]
  return { hz, actors, additionalActors: [...additionalActors, ...newCast] }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  mkdirSync(new URL('./', output), { recursive: true })
  const data = makeOmakeMotions()
  writeFileSync(output, JSON.stringify(data) + '\n')
  console.log(`${data.actors.length} representatives, ${data.additionalActors.length} additional forms, ${data.hz} Hz`)
}
