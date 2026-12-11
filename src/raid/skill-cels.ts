import type { Kit } from './haebi.ts'
import { SKILL_BEATS, type SkillAction } from './skill-motion.ts'

type CelKey = readonly [from: number, cel: number]
const SPEAR = 'raid/ult-haesol.webp'
const DAGGER = 'raid/ult-sori.webp'

// The shaft and the hand are part of each painted cel. Coordinates below are in
// the same 50-unit actor space as the rig. The heel line is the local y origin.
const spearSwing: readonly CelKey[] = [
  [0,0],[.044,12],[.081,1],[.137,13],[.174,2],[.199,14],[.220,24],[.240,15],[.264,3],
  [.284,16],[.305,4],[.34,25],[.46,5],[.505,17],[.548,6],[.586,18],[.616,7],[.636,19],
  [.658,8],[.679,20],[SKILL_BEATS.spear.contact,9],[.721,21],[.75,26],[.802,10],[.851,22],
  [.891,11],[.964,23],[1.02,0],
]
const vanish: readonly CelKey[] = [[0,0],[.052,12],[.104,1],[.185,2],[.287,14]]
const landing: readonly CelKey[] = [[0,22],[.018,24],[.05,8],[.075,25],[.099,9],[.12,26],[.15,23],[.178,10],[.205,27],[.24,14],[.264,1],[.29,11]]
// Contact, follow-through and preparation for the next actual target.
const cuts = [[3,13,14],[4,15,16],[17,5,18],[19,6,20],[7,21,12]] as const
const groundTips: Readonly<Partial<Record<number, readonly [number, number]>>> = {
  9:[62.3,6.7], 21:[57.1,9.6], 10:[61.7,4.5], 22:[63.5,4.9], 26:[61.4,10.2],
}

export function skillCelFile(appearance: string, kit: Kit) {
  if (appearance==='anim-px/gen-haesol.png' && kit==='spear') return SPEAR
  if (appearance==='anim-px/gen-sori.png' && kit==='dagger') return DAGGER
  return undefined
}

function timedCel(keys: readonly CelKey[], t: number) {
  let cel=keys[0]![1]
  for (const [from,id] of keys) {
    if (t+1e-9<from) break
    cel=id
  }
  return cel
}

export function skillCel(kit: 'dagger'|'spear', action: SkillAction) {
  if (kit==='spear') return timedCel(spearSwing,action.elapsed)
  if (action.landAt!==undefined) return timedCel(landing,action.elapsed-action.landAt)
  if (action.strike===undefined) return timedCel(vanish,action.elapsed)
  const age=action.elapsed-(action.strikeAt??action.elapsed)
  return cuts[action.strike%cuts.length]![age<.025?0:age<.05?1:2]
}

export const SPEAR_CEL_CONTACT = [63,6] as const

export function drawPaintedSkill(ctx: CanvasRenderingContext2D, image: HTMLImageElement,
  kit: 'dagger'|'spear', action: SkillAction, hipX: number, heelY: number, landingFace: number) {
  const cell=skillCel(kit,action)
  const tip=kit==='spear' ? groundTips[cell] : undefined
  const x=tip ? SPEAR_CEL_CONTACT[0]-tip[0] : hipX
  const y=tip ? SPEAR_CEL_CONTACT[1]-tip[1] : heelY
  ctx.save()
  ctx.translate(x,y)
  if (kit==='dagger' && action.landAt!==undefined) ctx.scale(landingFace,1)
  ctx.drawImage(image,cell%6*344,Math.floor(cell/6)*296,344,296,-83,-127,172,148)
  ctx.restore()
}
