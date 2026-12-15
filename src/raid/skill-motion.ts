import type { CastState, Kit } from './haebi.ts'
import {classicSignature,releaseCel,signatureKit,signatureMoves} from './signature-moves.ts'

// Seconds after the cut-in, at normal play speed. Contact is shared by the picture and the simulation.
export const SKILL_BEATS = {
  spear: { contact: .70, settle: .38 },
  dagger: { contact: .34, settle: .32 },
  axe: { contact: .44, settle: .28 },
  sword: { contact: .23, settle: .21 },
  bow: { contact: .38, settle: .22 },
  sling: { contact: .46, settle: .33 },
  whip: { contact: .32, settle: .30 },
  magic: { contact: .48, settle: .32 },
} as const satisfies Record<Kit, { contact: number; settle: number }>
/**
 * 12-15 형 「스킬 모션도 너무 빠르다 · 롤 궁극기 애니메이션 전체 시간의 평균 정도」: 롤 단발 R 몸 동작 평균 약 1.0초(공식 위키 9명).
 * 창(이미 1.08초 · 그림 칸 시각이 묶임)만 두고 나머지를 1.4배 — 무기 평균 0.71초 → 약 1.0초. opts.ultPace 판(실제 플레이)에서만 · 옛 판 기록은 그대로.
 */
export const SKILL_BEATS_PACED = {
  spear: SKILL_BEATS.spear,
  dagger: { contact: .48, settle: .45 },
  axe: { contact: .62, settle: .39 },
  sword: { contact: .32, settle: .29 },
  bow: { contact: .53, settle: .31 },
  sling: { contact: .64, settle: .46 },
  whip: { contact: .45, settle: .42 },
  magic: { contact: .67, settle: .45 },
} as const satisfies Record<Kit, { contact: number; settle: number }>

import {landingBeat,type TravelPath,type SwordDash} from './skill-travel.ts'

export interface SkillAction {
  landingPath?:TravelPath
  swordDash?:SwordDash
  cast: CastState
  /** 12-15 SKILL_BEATS_PACED 로 (opts.ultPace) */
  paced?: true
  signature?: true
  extendedPose?: true
  castAim?: number
  weightedSpear?: true
  elapsed: number
  released: boolean
  castFace?: number
  strikeAt?: number
  strike?: number
  landAt?: number
  returnFrom?: { x: number; y: number }
}

export const SPEAR_FLIGHT = {takeoff:.335,apex:.397,fall:.631,land:SKILL_BEATS.spear.contact} as const
export const SPEAR_WHIP_START = .642
const weightedBeat = { contact: SKILL_BEATS.spear.contact, settle: .68 } as const
export function skillBeat(kit:Kit,a:SkillAction) {
  if(a.signature && signatureKit(kit)){
    if(!a.extendedPose){
      const [contact,end]=classicSignature[kit]
      return {contact,settle:end-contact}
    }
    const move=signatureMoves[kit], contact=move.frames[releaseCel]
    // Earlier extended sword recordings released control at 1.80s. Only the
    // physical dash owns the longer recovery once its path has been created.
    const end=kit==='sword' && !a.swordDash ? 1.80 : move.end
    return {contact,settle:end-contact}
  }
  if(kit==='dagger' && a.landingPath)return {contact:.64,settle:landingBeat.end}
  if(kit==='dagger' && a.extendedPose)return {contact:.64,settle:.78}
  return kit==='spear' && a.weightedSpear ? weightedBeat : (a.paced ? SKILL_BEATS_PACED : SKILL_BEATS)[kit]
}

// Play the same joint path with a longer preload, a compressed downswing and
// a slower recovery. Contact remains fixed to the simulation's damage step.
const spearClock = [
  [0,0],[.105,.055],[.245,.144],[SPEAR_FLIGHT.takeoff,.18],[.358,.23],[SPEAR_FLIGHT.apex,.29],
  [SPEAR_FLIGHT.fall,.46],[SPEAR_WHIP_START,.505],[.660,.59],[.680,.655],[SPEAR_FLIGHT.land,.70],
  [.78,.75],[.85,.79],[.975,.85],[1.11,.94],[1.28,1.04],[1.38,1.08],
] as const
function weightTime(t: number) {
  for (let i=1;i<spearClock.length;i++) {
    const [end,b]=spearClock[i]!
    if(t<=end) {
      const [start,a]=spearClock[i-1]!
      return a+(b-a)*(t-start)/(end-start)
    }
  }
  return 1.08
}

type Point = readonly [number, number]
export interface RigPose {
  hip: Point; shoulder: Point
  rearElbow: Point; rearHand: Point; elbow: Point; hand: Point
  rearKnee: Point; rearFoot: Point; knee: Point; foot: Point
}
// Coordinates are authored in profile, in pixels from the original planted foot line.
function pose(hip: Point, shoulder: Point, rearElbow: Point, rearHand: Point, elbow: Point, hand: Point,
  rearKnee: Point, rearFoot: Point, knee: Point, foot: Point): RigPose {
  return { hip, shoulder, rearElbow, rearHand, elbow, hand, rearKnee, rearFoot, knee, foot }
}
const ready = pose([0,-21],[1,-37],[-10,-30],[-4,-30],[12,-27],[10,-32],[-8,-12],[-10,-1],[7,-12],[11,-1])
const coil = pose([-3,-12],[3,-25],[-12,-19],[-8,-18],[14,-18],[9,-20],[-13,-7],[-10,-1],[11,-10],[9,-1])
const push = pose([-1,-26],[-4,-43],[-15,-40],[-14,-50],[7,-45],[0,-54],[-7,-15],[-10,-4],[10,-19],[14,-11])
const rise = pose([-3,-45],[-10,-59],[-21,-55],[-23,-67],[4,-61],[0,-72],[-14,-38],[-19,-42],[7,-32],[14,-30])
const arch = pose([8,-52],[-6,-70],[-19,-67],[-23,-80],[6,-78],[8,-93],[-5,-44],[-18,-53],[20,-42],[15,-28])
const dive = pose([-4,-37],[6,-49],[0,-59],[12,-54],[19,-44],[16,-37],[-18,-40],[-26,-47],[4,-23],[11,-15])
const impact = pose([-5,-12],[7,-24],[6,-36],[13,-32],[24,-22],[18,-15],[-18,-7],[-24,-1],[8,-9],[13,-1])
const riseBack = pose([-4,-18],[3,-32],[-7,-29],[-3,-34],[17,-23],[11,-25],[-14,-9],[-16,-1],[7,-10],[12,-1])
const prowl = pose([-4,-12],[9,-21],[-5,-24],[-13,-25],[16,-15],[16,-8],[-17,-9],[-20,-1],[8,-10],[10,-1])
const slip = pose([-6,-12],[10,-17],[-5,-22],[-17,-26],[19,-12],[25,-13],[-18,-8],[-29,-4],[6,-8],[11,-1])
const cuts = [
  pose([-3,-19],[8,-30],[0,-37],[-13,-41],[22,-30],[33,-33],[-15,-12],[-22,-3],[12,-13],[17,-2]),
  pose([0,-23],[4,-39],[-12,-32],[-21,-26],[17,-46],[20,-58],[-13,-16],[-18,-8],[14,-11],[22,-7]),
  pose([-5,-21],[5,-30],[15,-41],[22,-47],[21,-22],[28,-14],[-20,-17],[-29,-20],[9,-9],[20,-5]),
  pose([-1,-16],[-8,-31],[2,-43],[14,-49],[-22,-29],[-30,-20],[-12,-6],[-24,-2],[13,-11],[23,-10]),
  pose([-6,-17],[9,-22],[-3,-34],[-14,-39],[23,-19],[35,-20],[-22,-13],[-34,-16],[6,-5],[18,-2]),
] as const
const touchdown = pose([1,-13],[13,-24],[-2,-31],[-12,-32],[20,-13],[19,-1],[-12,-13],[-28,-15],[11,-7],[27,-3])
const brace = pose([-2,-10],[10,-22],[-4,-26],[-13,-23],[17,-12],[16,-1],[-15,-9],[-26,-3],[9,-6],[16,-1])
type Beat = readonly [until: number, pose: RigPose, opacity?: number]
// Keys describe arrivals. Duplicate a pose to hold it; the other intervals travel
// to the next key. Bake once so the play loop only selects a frame.
type Key = readonly [time: number, pose: RigPose, opacity?: number]
type Frame = { time: number; pose: RigPose; opacity: number }
const fps = 60
function blendPoint(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}
function bake(keys: readonly Key[]): Frame[] {
  const frames: Frame[] = []
  let next = 1
  const times = new Set(keys.map(([time]) => time))
  for (let i = 0; i / fps < keys[keys.length - 1]![0]; i++) times.add(i / fps)
  // Contact and touchdown must also land exactly on keys that fall between display frames.
  for (const time of [...times].sort((a,b) => a-b)) {
    while (next < keys.length - 1 && time > keys[next]![0]) next++
    const [from, a, oa = 1] = keys[next - 1]!, [to, b, ob = 1] = keys[next]!
    const t = Math.min(1, Math.max(0, (time - from) / (to - from)))
    const p = { ...a }
    for (const joint of Object.keys(a) as (keyof RigPose)[]) p[joint] = blendPoint(a[joint], b[joint], t)
    frames.push({ time, pose: p, opacity: oa + (ob - oa) * t })
  }
  return frames
}
function frameAt(frames: readonly Frame[], age: number) {
  let lo = 0, hi = frames.length
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1
    if (frames[mid]!.time <= age + 1e-9) lo = mid
    else hi = mid
  }
  return frames[lo]!
}

const load = pose([-5,-14],[2,-30],[-13,-26],[-12,-28],[14,-24],[8,-27],[-14,-8],[-10,-1],[10,-11],[11,-1])
const heelDrive = pose([-2,-17],[-2,-35],[-17,-30],[-19,-38],[10,-32],[2,-42],[-14,-10],[-10,-1],[10,-12],[11,-1])
const toeOff = pose([0,-23],[-5,-41],[-18,-39],[-19,-49],[7,-40],[1,-51],[-8,-13],[-10,-2],[11,-19],[13,-8])
const unwind = pose([6,-52],[-3,-67],[-21,-70],[-17,-84],[12,-70],[13,-77],[-13,-45],[-22,-51],[12,-41],[8,-28])
const drop = pose([-2,-27],[9,-41],[2,-53],[12,-48],[22,-34],[18,-28],[-17,-29],[-27,-36],[7,-15],[12,-7])
const rebound = pose([-6,-10],[7,-21],[5,-30],[13,-29],[23,-17],[19,-12],[-17,-7],[-24,-1],[8,-8],[13,-1])
// A single rigid staff pivots through both hands. Angles are unwrapped so it can
// travel behind the hero, over the crown, and out in front without reversing at 180°.
export const STAFF = { front: 62, back: 25, handSpacing: 13, groundX: 71 } as const
type Grip = readonly [time: number, x: number, y: number, angle: number]
function groundedGrip(time: number, y: number): Grip {
  const angle=Math.asin((-1-y)/STAFF.front)
  return [time,STAFF.groundX-Math.cos(angle)*STAFF.front,y,angle*180/Math.PI]
}
const gripKeys: readonly Grip[] = [
  [0,2,-31,-14],[.07,0,-25,-44],[.12,-4,-22,-82],[.15,-6,-25,-103],
  [.18,-8,-35,-122],[.21,-10,-48,-152],[.24,-12,-64,-173],
  [.29,-12,-82,-194],[.46,-12,-82,-194],[.50,-13,-83,-184],
  [.54,-11,-83,-158],[.565,-8,-80,-133],[.59,-4,-74,-102],
  [.615,1,-65,-70],[.64,5,-49,-43],[.665,10,-32,-17],[.685,12,-23,2],
  groundedGrip(.70,-20),groundedGrip(.75,-16),groundedGrip(.79,-16),
  groundedGrip(.82,-19),[.89,10,-29,6],[.98,5,-33,-8],[1.08,2,-31,-14],
]
function staffArms(frame: Frame): Frame {
  const time=frame.time
  let next=1
  while(next<gripKeys.length-1 && time>gripKeys[next]![0]) next++
  const a=gripKeys[next-1]!, b=gripKeys[next]!, t=Math.min(1,(time-a[0])/(b[0]-a[0]))
  const y=a[2]+(b[2]-a[2])*t
  const locked=time>=.70 && time<=.82
  const angle=locked ? Math.asin((-1-y)/STAFF.front) : (a[3]+(b[3]-a[3])*t)*Math.PI/180
  const x=locked ? STAFF.groundX-STAFF.front*Math.cos(angle) : a[1]+(b[1]-a[1])*t
  const wrist=(sign:number):Point=>[x+sign*STAFF.handSpacing*.5*Math.cos(angle),y+sign*STAFF.handSpacing*.5*Math.sin(angle)]
  const p=frame.pose, hand=wrist(1), rearHand=wrist(-1)
  function elbow(shoulder:Point, end:Point, side:number):Point {
    const dx=end[0]-shoulder[0],dy=end[1]-shoulder[1],d=Math.max(.01,Math.hypot(dx,dy))
    const bend=Math.sqrt(Math.max(0,12.4**2-d*d/4))*side
    return [(shoulder[0]+end[0])*.5-dy/d*bend,(shoulder[1]+end[1])*.5+dx/d*bend]
  }
  return {...frame,pose:{...p,hand,rearHand,
    elbow:elbow([p.shoulder[0]+2,p.shoulder[1]],hand,1),
    rearElbow:elbow([p.shoulder[0]-2,p.shoulder[1]],rearHand,-1)}}
}
const spearFrames = bake([[0,ready],[.05,load],[.12,coil],[.15,coil],[.18,heelDrive],
  [.21,toeOff],[.23,push],[.255,rise],[.29,arch],[.46,arch],[.54,unwind],
  [.615,dive],[.665,drop],[.70,impact],[.75,rebound],[.79,rebound],[.85,impact],
  [.94,riseBack],[1.04,ready],[1.08,ready]]).map(staffArms)

const stalk = pose([-3,-16],[6,-30],[-9,-27],[-15,-29],[16,-21],[17,-16],[-14,-11],[-15,-1],[8,-12],[11,-1])
const daggerFrames = bake([[0,ready],[.05,stalk],[.15,prowl],[.19,prowl,.90],
  [.245,slip,.68],[.30,slip,.19],[.333,slip,0],[.34,slip,0]])
// Each contact opens into its own follow-through before the next target.
const recoil = [
  pose([1,-18],[12,-29],[2,-35],[-10,-38],[23,-28],[36,-29],[-14,-12],[-22,-4],[13,-13],[19,-2]),
  pose([1,-25],[2,-41],[-13,-36],[-22,-31],[12,-52],[12,-62],[-13,-19],[-21,-13],[13,-14],[23,-11]),
  pose([-2,-16],[10,-26],[18,-35],[25,-40],[19,-16],[23,-5],[-18,-16],[-30,-19],[11,-8],[20,-2]),
  pose([-3,-18],[-11,-30],[-3,-43],[9,-53],[-24,-32],[-35,-30],[-15,-10],[-26,-6],[11,-12],[21,-13]),
  pose([0,-16],[15,-20],[4,-32],[-10,-36],[28,-16],[39,-13],[-18,-13],[-32,-14],[11,-6],[20,-1]),
] as const
const tuck = pose([-2,-20],[4,-33],[-7,-31],[-12,-37],[13,-24],[14,-30],[-13,-16],[-22,-18],[10,-16],[14,-9])
const cutFrames = cuts.map((cut,i) => bake([[0,cut],[.018,cut],[.045,recoil[i]!],[.070,tuck]]))
const skim = pose([-2,-21],[11,-31],[-4,-38],[-16,-37],[17,-24],[19,-12],[-17,-21],[-33,-23],[8,-14],[25,-13])
const reachFloor = pose([0,-16],[13,-26],[-3,-34],[-15,-35],[19,-17],[20,-5],[-15,-16],[-30,-18],[11,-9],[26,-6])
const gather = pose([-3,-14],[6,-27],[-8,-25],[-14,-23],[15,-15],[15,-5],[-15,-8],[-22,-1],[9,-9],[15,-1])
const landingFrames = bake([[0,skim],[.04,reachFloor],[.075,touchdown],[.09,touchdown],
  [.13,brace],[.16,brace],[.21,gather],[.255,coil],[.31,ready],[.32,ready]])
// Each weapon has its own grip and line of action. Keep props attached to the wrists.
const drawBow = { ...ready, shoulder: [-2,-38], rearElbow: [-19,-36], rearHand: [-3,-40], elbow: [10,-38], hand: [22,-39] } as const
const overhead = { ...coil, shoulder: [-6,-31], rearElbow: [-15,-35], rearHand: [-9,-49], elbow: [3,-36], hand: [-4,-48] } as const
const sheath = { ...prowl, rearElbow: [-8,-18], rearHand: [-8,-11], elbow: [10,-15], hand: [-2,-13] } as const
const reach = { ...impact, rearElbow: [-6,-24], rearHand: [-14,-28], elbow: [21,-23], hand: [34,-21] } as const
const bellLift = { ...ready, shoulder:[-2,-40], rearElbow:[-12,-46],rearHand:[-8,-56],elbow:[10,-49],hand:[7,-59] } as const
const circle = { ...ready, shoulder: [-3,-38], elbow: [8,-45], hand: [2,-55], rearHand: [-10,-27] } as const
const backSwing = { ...coil, shoulder: [-3,-29], elbow: [-12,-33], hand: [-24,-29], rearHand: [14,-24] } as const
const weaponPoses: Record<Exclude<Kit,'spear'|'dagger'>, readonly Beat[]> = {
  axe: [[.10,coil],[.33,overhead],[.44,{...overhead, hand:[9,-47], rearHand:[4,-49]}],[.56,impact],[.66,riseBack],[.72,ready]],
  sword: [[.07,prowl],[.18,sheath],[.23,{...sheath,hand:[6,-15]}],[.32,reach],[.39,riseBack],[.44,ready]],
  bow: [[.09,coil],[.19,{...ready,hand:[15,-34],rearHand:[9,-34]}],[.38,drawBow],[.46,{...drawBow,rearHand:[-15,-41]}],[.55,{...ready,hand:[15,-29]}],[.60,ready]],
  magic: [[.13,coil],[.27,{...ready, hand:[6,-47]}],[.48,bellLift],[.62,{...bellLift,elbow:[15,-38],hand:[16,-47]}],[.72,riseBack],[.80,ready]],
  sling: [[.11,backSwing],[.22,circle],[.32,{...circle,hand:[15,-48]}],[.46,{...circle,hand:[-8,-50]}],[.57,reach],[.70,riseBack],[.79,ready]],
  whip: [[.08,coil],[.22,backSwing],[.32,{...backSwing,hand:[-17,-40]}],[.43,reach],[.52,{...riseBack,hand:[15,-27]}],[.62,ready]],
}
const otherFrames = Object.fromEntries(Object.entries(weaponPoses).map(([kit, beats]) => {
  const keys: Key[] = [[0,ready]]
  beats.forEach(([end,p], i) => {
    // The first beats are wind-up. The contact picture arrives at its simulation timestamp.
    const start = i ? beats[i - 1]![0] : 0
    keys.push([i === 0 ? end * .65 : start,p])
  })
  keys.push([beats[beats.length - 1]![0],ready])
  return [kit,bake(keys)]
})) as Record<keyof typeof weaponPoses, Frame[]>
export function daggerPoseTime(a:SkillAction){
  if(a.landAt===undefined)return a.extendedPose ? a.elapsed*.34/.64 : a.elapsed
  const t=a.elapsed-a.landAt
  if(!a.extendedPose)return t
  if(t<=.055)return t*.075/.055
  if(t<=.33)return .075+(t-.055)*.125/.275
  return .20+Math.min(1,(t-.33)/.45)*.12
}
export function skillRigFrame(kit: Kit, a: SkillAction) {
  if (kit !== 'spear' && kit !== 'dagger') return frameAt(otherFrames[kit], a.elapsed)
  if (kit === 'spear') return frameAt(spearFrames, a.weightedSpear ? weightTime(a.elapsed) : a.elapsed)
  if (a.landAt !== undefined) return frameAt(landingFrames, daggerPoseTime(a))
  if (a.strike !== undefined) return frameAt(cutFrames[a.strike]!, a.elapsed - (a.strikeAt ?? a.elapsed))
  return frameAt(daggerFrames, daggerPoseTime(a))
}
export const PHANTOM_POSE_COUNT = cuts.length
