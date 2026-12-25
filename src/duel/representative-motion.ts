import { basicFrame } from '../raid/basic-motion.ts'
import { landingBeat } from '../raid/skill-travel.ts'
import { skillBeat, type SkillAction } from '../raid/skill-motion.ts'
import { releaseCel, signatureKit, signatureMoves, whipVolley } from '../raid/signature-moves.ts'
import type { Kit } from '../raid/haebi.ts'
import { P } from '../tune/params.ts'
import { isRangedWeapon } from './weapon-profile.ts'
import { duelRepresentative } from './representative-roster.ts'
import type { Fighter, GrabTiming } from './arena.ts'

export interface RepresentativeAttack {
  since: number
  hitAt: number
  readyAt: number
  face: number
  aimX: number
  aimY: number
  row: number
}

export function observeRepresentativeAttack(f: Fighter, prev?: RepresentativeAttack): RepresentativeAttack | undefined {
  if (f.action !== 'attack' || f.since === prev?.since) return prev
  return { since: f.since, hitAt: f.hitAt, readyAt: f.readyAt, face: f.faceX < 0 ? -1 : 1, aimX: f.faceX, aimY: f.faceY, row: prev?.row === 0 ? 1 : 0 }
}

export function representativeAttackCel(a: RepresentativeAttack, tick: number): number | null {
  if (tick < a.since || tick >= a.readyAt) return null
  return basicFrame({
    started: a.since, duration: a.readyAt - a.since, contact: a.hitAt - a.since,
    angle: 0, target: 0, face: a.face, row: a.row, released: tick >= a.hitAt,
  }, tick)
}

export interface RepresentativeGrab extends GrabTiming { kit: Kit; contact: number }

const DAGGER_CONTACT = .64
const DAGGER_CUTS = 5
const DAGGER_CADENCE = .12
const DAGGER_LAND = 1.24

export function grabSkillAction(kit: 'dagger' | 'spear', elapsed: number): SkillAction {
  const action: SkillAction = { cast: { kind: 'ult', t: 0, total: 0, tru: false }, elapsed, released: elapsed >= DAGGER_CONTACT }
  if (kit === 'spear') {
    action.weightedSpear = true
    action.released = elapsed >= skillBeat(kit, action).contact
    return action
  }
  action.extendedPose = true
  action.landingPath = {fromX:0, fromY:0, x:0, y:0, face:1, height:100}
  if (elapsed + 1e-9 >= DAGGER_LAND) action.landAt = DAGGER_LAND
  else if (action.released) {
    action.strike = Math.min(DAGGER_CUTS - 1, Math.floor((elapsed - DAGGER_CONTACT + 1e-9) / DAGGER_CADENCE))
    action.strikeAt = DAGGER_CONTACT + action.strike * DAGGER_CADENCE
  }
  return action
}

// A beat belongs to the first simulation tick on which its authored cel can be drawn.
function paintedBeat(seconds: number): number {
  const hz = P.duel.hz
  return Math.ceil(seconds * hz - 1e-9) / hz
}

/** 앞잡기의 타격 시점과 길이는 무기마다 하나다. 대표 장수도 새 장수도 같은 값을 쓴다. */
export function weaponGrab(kit: Kit): RepresentativeGrab {
  if (signatureKit(kit)) {
    const move = signatureMoves[kit]
    const contact = paintedBeat(move.frames[releaseCel])
    return { kit, contact, duration: move.end, beats: kit === 'whip' ? whipVolley.map(hit => paintedBeat(hit.time)) : [contact] }
  }
  if (kit === 'dagger') return { kit, beats: Array.from({length:DAGGER_CUTS}, (_,i)=>paintedBeat(DAGGER_CONTACT + i * DAGGER_CADENCE)), contact: paintedBeat(DAGGER_CONTACT), duration: DAGGER_LAND + landingBeat.end }
  const {contact, settle} = skillBeat(kit, grabSkillAction(kit, 0))
  const release = paintedBeat(contact)
  return { kit, beats:[release], contact: release, duration: contact + settle }
}

export function representativeGrab(sprite: string): RepresentativeGrab | null {
  const kit = duelRepresentative(sprite)?.kit
  return kit === undefined ? null : weaponGrab(kit)
}

export {isRangedWeapon as rangedRepresentative} from './weapon-profile.ts'

/**
 * 쏘는 무기의 그림 시각 — 규칙은 hitAt 에 바로 맞는다. 그림은 날아갈 시간만큼 먼저 놓아 화살이 떠나서 닿는 것이 보이게 한다.
 * 판정 · 피해 · 피할 수 있는 때는 그대로다 (형 12-25).
 */
export function loosedSwing<T extends { since: number; hitAt: number }>(kit: Kit, swing: T): T {
  if (!isRangedWeapon(kit)) return swing
  const fly = Math.round(P.duel.trail.flight.time[kit] * P.duel.hz)
  return { ...swing, hitAt: Math.max(swing.since + 1, swing.hitAt - fly) }
}
