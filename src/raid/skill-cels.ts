import {landingBeat} from './skill-travel.ts'
import type { Kit } from './haebi.ts'
import {signatureKit,signatureMoves} from './signature-moves.ts'
import { SKILL_BEATS, SPEAR_FLIGHT, SPEAR_WHIP_START, daggerPoseTime, skillRigFrame, type SkillAction } from './skill-motion.ts'

type CelKey = readonly [from: number, cel: number]
export const HAESOL_SPEAR_ART = 'raid/ult-haesol.webp'
const DAGGER = 'raid/ult-sori.webp'
const paintedRect = [-83, -127, 172, 148] as const

// The shaft and the hand are part of each painted cel. Coordinates below are in
// the same 50-unit actor space as the rig. The heel line is the local y origin.
const spearSwing: readonly CelKey[] = [
  [0,0],[.044,12],[.081,1],[.137,13],[.174,2],[.199,14],[.220,24],[.240,15],[.264,3],
  [.284,16],[.305,4],[.34,25],[.46,5],[.505,17],[.548,6],[.586,18],[.616,7],[.636,19],
  [.658,8],[.679,20],[SKILL_BEATS.spear.contact,9],[.762,21],[.792,26],[.824,10],[.862,22],
  [.891,11],[.964,23],[1.02,0],
]
const weightedSwing: readonly CelKey[] = [
  [0,0],[.028,12],[.061,27],[.169,33],[.214,28],[.287,2],[SPEAR_FLIGHT.takeoff,14],
  [.346,24],[.357,15],[.367,3],[.377,16],[.387,4],[SPEAR_FLIGHT.apex,25],[.492,36],[.552,37],
  [.602,38],[.623,39],[SPEAR_WHIP_START,40],[.665,41],[.685,20],
  [SKILL_BEATS.spear.contact,9],[.747,29],[.817,30],[.920,34],
  [1.018,31],[1.12,35],[1.185,32],[1.334,0],
]
const soriCrouch = 28
const vanish: readonly CelKey[] = [[0,0],[.052,soriCrouch],[.104,1],[.185,2],[.287,14]]
const landing: readonly CelKey[] = [[0,22],[.018,24],[.05,8],[.075,25],[.099,9],[.12,26],[.15,34],[.178,10],[.205,35],[.264,11]]
// The five contact cels keep their original beats. Each contact turns through
// a new painted follow-through before the next target.
const extendedLanding:readonly CelKey[]=[
  [0,36],[.055,37],[.11,38],[.19,39],[.32,40],[.43,41],[.55,35],[.68,11],
]
const plantedLanding:readonly CelKey[]=[
  [0,36],[landingBeat.palm,37],[.14,38],[.23,39],[landingBeat.rise,40],[.65,41],[.79,35],[.90,11],
]
const cuts = [[3,29,14],[4,30,16],[17,31,18],[19,32,20],[7,33,soriCrouch]] as const
const groundTips: Readonly<Partial<Record<number, readonly [number, number]>>> = {
  9:[62.3,6.7], 21:[57.1,9.6], 10:[61.7,4.5], 22:[63.5,4.9], 26:[61.4,10.2], 29:[63,6], 30:[63,6],
}

export function soseonoSpearFile(appearance: string) {
  if (appearance === 'anim-px/gen-soseono.png') return 'raid/ult-soseono.webp'
  if (appearance === 'anim-px/gen-aw1-soseono.png') return 'raid/ult-aw1-soseono.webp'
}

export function skillCelFile(appearance: string, kit: Kit) {
  if (kit === 'spear') return appearance === 'anim-px/gen-haesol.png' ? HAESOL_SPEAR_ART : soseonoSpearFile(appearance)
  if (appearance==='anim-px/gen-sori.png' && kit==='dagger') return DAGGER
  if(signatureKit(kit) && appearance==='anim-px/gen-'+signatureMoves[kit].actor+'.png')
    return 'raid/ult-'+signatureMoves[kit].actor+'.webp'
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
  if(action.landingPath && action.landAt!==undefined)return timedCel(plantedLanding,action.elapsed-action.landAt)
  if (action.landAt!==undefined) return action.extendedPose ? timedCel(extendedLanding,action.elapsed-action.landAt) : timedCel(landing,daggerPoseTime(action))
  if (action.strike===undefined) return timedCel(vanish,daggerPoseTime(action))
  const age=action.elapsed-(action.strikeAt??action.elapsed)
  return cuts[action.strike%cuts.length]![age<.025?0:age<.05?1:2]
}

export const SPEAR_CEL_CONTACT = [63,6] as const

const soseonoRecoveryStart = .925
const soseonoRecoveryPlant = 1.02
const soseonoSwing: readonly CelKey[] = [
  [0,0],[.08,1],[.18,2],[.24,3],[.30,4],[.38,5],[.49,6],[.60,7],
  [SKILL_BEATS.spear.contact,8],[.765,9],[.84,10],[soseonoRecoveryStart,11],
]

export function soseonoSpearSpriteFrame(elapsed: number, heelY: number, reduced: boolean) {
  const id = timedCel(soseonoSwing,elapsed)
  const returnProgress = Math.max(0,Math.min(1,(elapsed-soseonoRecoveryStart)/(soseonoRecoveryPlant-soseonoRecoveryStart)))
  const remaining = id === 11 ? 1-returnProgress*returnProgress*(3-2*returnProgress) : 0
  // Match the forward planting of cel 10 before the final cel returns home.
  const x = 31*remaining
  const y = remaining ? SPEAR_CEL_CONTACT[1]*remaining : id >= 3 && id <= 7 ? Math.min(0,heelY+1)*(reduced ? .3 : 1) : 0
  return { id, crop: [id % 4 * 344, Math.floor(id / 4) * 296, 344, 296] as const,
    rect: [paintedRect[0]+x,paintedRect[1]+y,paintedRect[2],paintedRect[3]] as const }
}

export function drawSoseonoSpear(ctx: CanvasRenderingContext2D, image: HTMLImageElement,
  elapsed: number, heelY: number, reduced: boolean) {
  const {crop, rect} = soseonoSpearSpriteFrame(elapsed,heelY,reduced)
  ctx.drawImage(image,...crop,...rect)
}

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

// Cel-local spearhead and its sampled world-space position in the painted swing.
const turningBlade = [
  {cel:37,x:-74.7,y:-63.4,t:.552},
  {cel:38,x:-56.3,y:-81,t:.602},
  {cel:39,x:-39.2,y:-93.5,t:.623},
  {cel:40,x:32.5,y:-90.2,t:SPEAR_WHIP_START},
  {cel:41,x:61.1,y:-39.8,t:.665},
  {...bladeArc[7]!,t:.685},{...bladeArc[8]!,t:.70},
] as const
function jumpLift(t: number) {
  const {takeoff,apex,fall,land}=SPEAR_FLIGHT
  if (t<=takeoff || t>=land) return 0
  if (t<apex) return 14*(1-((apex-t)/(apex-takeoff))**2)
  if (t<=fall) return 14
  return 14*(1-((t-fall)/(land-fall))**2)
}
const turningTrail = turningBlade.map(key=>{
  const t=key.t
  const {pose}=skillRigFrame('spear',{elapsed:t,weightedSpear:true} as SkillAction)
  return {...key,atX:key.x+pose.hip[0],atY:key.y+Math.max(pose.foot[1],pose.rearFoot[1])-jumpLift(t)}
})
function drawBladeTrail(ctx: CanvasRenderingContext2D, cel: number, action: SkillAction, dx: number, dy: number) {
  const arc = action.weightedSpear ? turningTrail : bladeArc
  const i = arc.findIndex(key => key.cel === cel)
  if (i < 2) return
  const tail = arc[i-2]!, bend = arc[i-1]!, tip = arc[i]!
  const [tx,ty] = [tail.atX,tail.atY]
  const [bx,by] = [bend.atX,bend.atY]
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

/** Nearby labels rise together, retaining their horizontal trajectories.
 * The wide falloffs avoid a discontinuity as a label or the caster moves. */
export function spearNumberLift(dx:number,dy:number,bodyScale:number,elapsed:number) {
  const x=Math.max(0,Math.min(1,(140-Math.abs(dx)/bodyScale)/92))
  const y=Math.max(0,Math.min(1,(360-Math.abs(dy)/bodyScale)/235))
  const phase=Math.max(0,Math.min(1,elapsed/.20,(1.38-elapsed)/.24))
  return 114*bodyScale*x*x*(3-2*x)*y*y*(3-2*y)*phase
}

export function fitSpearNumberLift(lift:number,y:number,padding:number,top:number,bottom:number,below:boolean) {
  // Keep some of the original vertical spacing even when several labels reach the edge.
  const room=below ? bottom-padding-y : y-padding-top
  return (below?-1:1)*Math.min(lift*(below ? .56 : 1),.8*Math.max(0,room))
}

export function paintedSkillSpriteFrame(kit: 'dagger' | 'spear', action: SkillAction,
  hipX: number, heelY: number, landingFace: number, reduced: boolean) {
  const id = skillCel(kit, action)
  const tip = kit === 'spear' ? groundTips[id] : undefined
  const lift = action.weightedSpear && !reduced ? jumpLift(action.elapsed) : 0
  // The new arrival faces left in the atlas. The two original ready poses face right.
  const face = kit === 'dagger' && action.landAt !== undefined
    ? (action.extendedPose && id < 36 ? -landingFace : landingFace) : 1
  return {
    id,
    x: tip ? SPEAR_CEL_CONTACT[0] - tip[0] : hipX,
    y: tip ? SPEAR_CEL_CONTACT[1] - tip[1] : heelY - lift,
    face,
    crop: [id % 6 * 344, Math.floor(id / 6) * 296, 344, 296] as const,
    rect: paintedRect,
  }
}

export function drawPaintedSkill(ctx: CanvasRenderingContext2D, image: HTMLImageElement,
  kit: 'dagger'|'spear', action: SkillAction, hipX: number, heelY: number, landingFace: number, reduced: boolean) {
  const { id, x, y, face, crop, rect } = paintedSkillSpriteFrame(kit, action, hipX, heelY, landingFace, reduced)
  ctx.save()
  if (kit==='spear' && !reduced) drawBladeTrail(ctx,id,action,x,y)
  ctx.translate(x,y)
  if (face !== 1) ctx.scale(face,1)
  ctx.drawImage(image, ...crop, ...rect)
  ctx.restore()
}
