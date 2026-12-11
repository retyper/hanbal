import type { CastState, Kit } from './haebi.ts'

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

export interface SkillAction {
  cast: CastState
  elapsed: number
  released: boolean
  strike?: number
  landAt?: number
  returnFrom?: { x: number; y: number }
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
const arch = pose([6,-54],[-9,-70],[-23,-69],[-25,-82],[4,-72],[10,-86],[-9,-43],[-24,-49],[11,-40],[-1,-29])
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
const spear: readonly Beat[] = [[.06,ready],[.18,coil],[.24,push],[.34,rise],[.61,arch],[.70,dive],[.82,impact],[.96,riseBack],[1.08,ready]]
const dagger: readonly Beat[] = [[.06,ready],[.17,prowl],[.25,slip,.78],[.30,slip,.33],[.34,slip,0]]
const landing: readonly Beat[] = [[.10,touchdown],[.17,brace],[.25,coil],[.32,ready]]
function sample(beats: readonly Beat[], elapsed: number) {
  const [ , pose, opacity = 1] = beats.find(([end]) => elapsed < end) ?? beats[beats.length - 1]!
  return { pose, opacity }
}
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
export function skillRigFrame(kit: Kit, a: SkillAction) {
  if (kit !== 'spear' && kit !== 'dagger') return sample(weaponPoses[kit], a.elapsed)
  if (kit === 'spear') return sample(spear, a.elapsed)
  if (a.landAt !== undefined) return sample(landing, a.elapsed - a.landAt)
  if (a.strike !== undefined) return { pose: cuts[a.strike]!, opacity: 1 }
  return sample(dagger, a.elapsed)
}
export const PHANTOM_POSE_COUNT = cuts.length
