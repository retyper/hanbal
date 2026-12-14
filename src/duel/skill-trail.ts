import type { Kit } from '../raid/haebi.ts'
import { paintedSkillSpriteFrame } from '../raid/skill-cels.ts'
import { skillBeat, type SkillAction } from '../raid/skill-motion.ts'
import { classicSignature, releaseCel, signatureMoves, whipVolley, type SignatureKit } from '../raid/signature-moves.ts'
import { P } from '../tune/params.ts'
import { drawWeaponTrail, hasWeaponTrail, trailSeconds, type TrailAction, type TrailCue, type TrailLayer } from './weapon-trail.ts'

type Rect = readonly [x: number, y: number, w: number, h: number]

/** 평타 한 번의 궤적 — 빨라진 손이면 회수 동작 안에서 끝나도록 같이 짧아진다. */
export function basicTrail(sprite: string, kit: Kit, row: number, sinceContact: number, recovery: number): TrailCue | undefined {
  if (!hasWeaponTrail(sprite, kit)) return undefined
  const action: TrailAction = row === 1 ? 'basicB' : 'basicA'
  return { sprite, action, age: sinceContact, haste: Math.min(1, recovery * P.duel.trail.recoveryShare / trailSeconds(kit)) }
}

/** 여섯 비기(drawSignature): 채찍은 여섯 번, 나머지는 놓는 칸 한 번. */
export function signatureTrail(kit: SignatureKit, time: number, classic = false): TrailCue {
  const contacts = classic ? [classicSignature[kit][0]] : kit === 'whip' ? whipVolley.map(hit => hit.time) : [signatureMoves[kit].frames[releaseCel]!]
  const strike = Math.max(0, contacts.filter(contact => time + 1e-9 >= contact).length - 1)
  return { sprite: signatureMoves[kit].actor, action: 'skill', strike, age: time - contacts[strike]! + 1e-9 }
}

/** 단검 연격·창 내려찍기: 그림(drawPaintedSkill)과 같은 자리 계산을 쓴다. */
export function drawPaintedSkillTrail(ctx: CanvasRenderingContext2D, layer: TrailLayer, sprite: string, kit: 'dagger' | 'spear',
  action: SkillAction, hipX: number, heelY: number, landingFace: number, reduced: boolean): boolean {
  if (reduced || !action.released || !hasWeaponTrail(sprite, kit)) return false
  if (kit === 'dagger' && (action.strike === undefined || action.landAt !== undefined)) return false
  const { id, x, y, rect } = paintedSkillSpriteFrame(kit, action, hipX, heelY, landingFace, reduced)
  const placed: Rect = [x + rect[0], y + rect[1], rect[2], rect[3]]
  return drawWeaponTrail(ctx, layer, {
    sprite, action: 'skill', strike: action.strike ?? 0, cel: id,
    age: action.elapsed - (kit === 'dagger' ? action.strikeAt! : skillBeat(kit, action).contact) + 1e-9,
  }, { rect: placed })
}
