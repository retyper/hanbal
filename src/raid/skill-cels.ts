import type { Kit } from './haebi.ts'
import { SKILL_BEATS, SPEAR_WHIP_START, type SkillAction } from './skill-motion.ts'

type CelKey = readonly [from: number, cel: number]
const SPEAR = 'raid/ult-haesol.webp'
const DAGGER = 'raid/ult-sori.webp'

// The shaft and the hand are part of each painted cel. Coordinates below are in
// the same 50-unit actor space as the rig. The heel line is the local y origin.
const spearSwing: readonly CelKey[] = [
  [0,0],[.044,12],[.081,1],[.137,13],[.174,2],[.199,14],[.220,24],[.240,15],[.264,3],
  [.284,16],[.305,4],[.34,25],[.46,5],[.505,17],[.548,6],[.586,18],[.616,7],[.636,19],
  [.658,8],[.679,20],[SKILL_BEATS.spear.contact,9],[.762,21],[.792,26],[.824,10],[.862,22],
  [.891,11],[.964,23],[1.02,0],
]
const weightedSwing: readonly CelKey[] = [
  [0,0],[.028,12],[.061,27],[.169,33],[.214,28],[.263,2],[.282,14],
  [.309,24],[.337,15],[.361,3],[.386,16],[.407,4],[.443,25],[.575,5],
  [SPEAR_WHIP_START,17],[.624,6],[.637,18],[.648,7],[.659,19],[.669,8],[.685,20],
  [SKILL_BEATS.spear.contact,9],[.747,29],[.817,30],[.920,34],
  [1.018,31],[1.12,35],[1.185,32],[1.334,0],
]
const vanish: readonly CelKey[] = [[0,0],[.052,12],[.104,1],[.185,2],[.287,14]]
const landing: readonly CelKey[] = [[0,22],[.018,24],[.05,8],[.075,25],[.099,9],[.12,26],[.15,23],[.178,10],[.205,27],[.24,14],[.264,1],[.29,11]]
// Contact, follow-through and preparation for the next actual target.
const cuts = [[3,13,14],[4,15,16],[17,5,18],[19,6,20],[7,21,12]] as const
const groundTips: Readonly<Partial<Record<number, readonly [number, number]>>> = {
  9:[62.3,6.7], 21:[57.1,9.6], 10:[61.7,4.5], 22:[63.5,4.9], 26:[61.4,10.2], 29:[63,6], 30:[63,6],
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
  if (kit==='spear') return timedCel(action.weightedSpear ? weightedSwing : spearSwing,action.elapsed)
  if (action.landAt!==undefined) return timedCel(landing,action.elapsed-action.landAt)
  if (action.strike===undefined) return timedCel(vanish,action.elapsed)
  const age=action.elapsed-(action.strikeAt??action.elapsed)
  return cuts[action.strike%cuts.length]![age<.025?0:age<.05?1:2]
}

export const SPEAR_CEL_CONTACT = [63,6] as const

// Blade endpoints measured in the painted cells. The head of the ribbon follows
// the current ink. Older points already include the airborne displacement.
const bladeArc = [
  { cel:5,  x:-63.4,y:-48.5, atX:-56,atY:-76 },
  { cel:17, x:-59.3,y:-62.8, atX:-53,atY:-91 },
  { cel:6,  x:-25.8,y:-92.6, atX:-21,atY:-119 },
  { cel:18, x:-10.2,y:-95.0, atX:-12,atY:-113 },
  { cel:7,  x:24.0, y:-90.6, atX:20, atY:-105 },
  { cel:19, x:39.6, y:-81.8, atX:36, atY:-94 },
  { cel:8,  x:62.2, y:-44.9, atX:60, atY:-52 },
  { cel:20, x:61.6, y:-29.5, atX:58, atY:-33 },
  { cel:9,  x:62.3, y:6.7,   atX:63, atY:6 },
] as const

const weightedArc = [[-56,-87],[-53,-100],[-21,-127],[-10,-122],[20,-111],[36,-98],[60,-55],[58,-34],[63,6]] as const
function drawBladeTrail(ctx: CanvasRenderingContext2D, cel: number, action: SkillAction, dx: number, dy: number) {
  const i = bladeArc.findIndex(key => key.cel === cel)
  if (i < 2) return
  const tail = bladeArc[i-2]!, bend = bladeArc[i-1]!, tip = bladeArc[i]!
  const [tx,ty] = action.weightedSpear ? weightedArc[i-2]! : [tail.atX,tail.atY]
  const [bx,by] = action.weightedSpear ? weightedArc[i-1]! : [bend.atX,bend.atY]
  const x = tip.x + dx, y = tip.y + dy
  const length = Math.hypot(x-tx,y-ty) || 1
  const width = Math.min(5,length*.09)
  const nx = -(y-ty)*width/length, ny = (x-tx)*width/length
  const fade = Math.max(0,1-Math.max(0,action.elapsed-SKILL_BEATS.spear.contact)/.046)
  if (!fade) return
  ctx.save()
  ctx.globalAlpha *= fade*.72
  ctx.fillStyle = '#d6dbbd'
  ctx.beginPath(); ctx.moveTo(tx,ty)
  ctx.quadraticCurveTo(bx,by,x,y)
  ctx.quadraticCurveTo(bx+nx*2,by+ny*2,tx,ty); ctx.fill()
  ctx.strokeStyle = '#fff0cb'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.moveTo(bx,by); ctx.lineTo(x,y); ctx.stroke()
  ctx.restore()
}

export function drawPaintedSkill(ctx: CanvasRenderingContext2D, image: HTMLImageElement,
  kit: 'dagger'|'spear', action: SkillAction, hipX: number, heelY: number, landingFace: number, reduced: boolean) {
  const cell=skillCel(kit,action)
  const tip=kit==='spear' ? groundTips[cell] : undefined
  const x=tip ? SPEAR_CEL_CONTACT[0]-tip[0] : hipX
  const air = action.weightedSpear && !reduced ? Math.max(0,Math.min(1,(action.elapsed-.288)/(.70-.288))) : 0
  const y=tip ? SPEAR_CEL_CONTACT[1]-tip[1] : heelY - 14*4*air*(1-air)
  ctx.save()
  if (kit==='spear' && !reduced) drawBladeTrail(ctx,cell,action,x,y)
  ctx.translate(x,y)
  if (kit==='dagger' && action.landAt!==undefined) ctx.scale(landingFace,1)
  ctx.drawImage(image,cell%6*344,Math.floor(cell/6)*296,344,296,-83,-127,172,148)
  ctx.restore()
}
