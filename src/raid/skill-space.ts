import { STAFF, type RigPose, type SkillAction } from './skill-motion.ts'

export type V3 = readonly [number, number, number]
export type Pair = readonly [number, number]
type RotationKey = readonly [time: number, hips: number, chest: number]
const RAD = Math.PI / 180
const vadd = (a:V3,b:V3):V3 => [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const vsub = (a:V3,b:V3):V3 => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const vmul = (a:V3,k:number):V3 => [a[0]*k,a[1]*k,a[2]*k]
const dot = (a:V3,b:V3) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const yaw = (p:V3,r:number):V3 => [Math.cos(r)*p[0]+Math.sin(r)*p[2],p[1],-Math.sin(r)*p[0]+Math.cos(r)*p[2]]
export const projectSkillPoint = (p:V3):Pair => [p[0],p[1]+.10*p[2]]
const spearTurn:readonly RotationKey[] = [[0,0,0],[.12,-28,-62],[.21,-38,-54],[.29,-32,-26],[.46,-32,-26],[.54,-23,-16],[.59,-8,11],[.64,12,34],[.70,24,0],[.78,15,0],[.88,9,-7],[1.08,0,0]]
const sneakTurn:readonly RotationKey[] = [[0,0,0],[.10,-16,-26],[.21,-34,-57],[.34,-42,-74]]
const brakeTurn:readonly RotationKey[] = [[0,0,0],[.075,16,32],[.13,34,47],[.20,24,20],[.26,6,-3],[.32,0,0]]
function angles(keys:readonly RotationKey[], t:number):Pair {
  let i=1
  while(i<keys.length-1 && t>keys[i]![0]) i++
  const a=keys[i-1]!,b=keys[i]!, k=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])))
  return [(a[1]+(b[1]-a[1])*k)*RAD,(a[2]+(b[2]-a[2])*k)*RAD]
}

const PALM_DOWN=.075, STOP=.20
export function brakeTravel(dx:number,dy:number,age:number,height:number,extended=false) {
  const distance=Math.hypot(dx,dy)
  const plant=extended ? .055 : PALM_DOWN, stop=extended ? .33 : STOP
  const slide=extended?Math.min(distance*.38,height*.68):Math.min(distance*.28,height*.36)
  const inbound=Math.max(0,Math.min(1,age/plant))
  const braking=Math.max(0,Math.min(1,(age-plant)/(stop-plant)))
  const remaining=age<plant ? distance+(slide-distance)*inbound : slide*(1-braking)**2
  const ratio=distance ? remaining/distance : 0
  const lift=Math.min(distance*.10,height*.22)*4*inbound*(1-inbound)
  return { x:dx*ratio,y:dy*ratio,lift,slide:distance ? slide/distance : 0,braking,remaining }
}

function solveElbow(root:V3,wrist:V3,hint:V3):V3 {
  const direction=vsub(wrist,root), length=Math.hypot(...direction)
  if(length<.01) return hint
  const axis=vmul(direction,1/length), toward=vsub(hint,root)
  const normal=vsub(toward,vmul(axis,dot(toward,axis))), n=Math.hypot(...normal)
  const height=Math.sqrt(Math.max(0,12.4**2-length**2*.25))
  return vadd(vadd(root,vmul(direction,.5)),vmul(normal,height/Math.max(.01,n)))
}

export function spatialSkillPose(kit:'spear'|'dagger', p:RigPose, a:SkillAction, returnYaw=0) {
  let turns: Pair
  if(kit==='spear') turns=angles(spearTurn,a.elapsed)
  else if(a.landAt!==undefined) {
    const age=Math.max(0,a.elapsed-a.landAt), turn=angles(brakeTurn,age)
    const unwind=1-Math.min(1,Math.max(0,(age-.13)/.18))
    // The trailing body aligns with the real return vector, then unwinds into idle.
    turns=[turn[0]+returnYaw*unwind,turn[1]+returnYaw*unwind]
  } else if(a.strike!==undefined) {
    const phase=Math.max(0,Math.min(1,(a.elapsed-(a.strikeAt??a.elapsed))/.07))
    const advance=a.strike*72
    turns=[(advance-31+55*phase)*RAD,(advance-9+73*phase)*RAD]
  } else turns=angles(sneakTurn,a.elapsed)
  const [hipYaw,chestYaw]=turns
  const hip:V3=[...p.hip,0]
  const lower=(point:Pair,depth:number)=>vadd(hip,yaw([point[0]-p.hip[0],point[1]-p.hip[1],depth],hipYaw))
  const shoulder=vadd(hip,yaw([p.shoulder[0]-p.hip[0],p.shoulder[1]-p.hip[1],0],(hipYaw+chestYaw)*.5))
  const upper=(point:Pair,depth:number)=>vadd(shoulder,yaw([point[0]-p.shoulder[0],point[1]-p.shoulder[1],depth],chestYaw))
  const frontShoulder=upper(p.shoulder,4.6),rearShoulder=upper(p.shoulder,-4.6)
  const frontHip=lower(p.hip,3.1),rearHip=lower(p.hip,-3.1)
  // At contact the shaft pivots on the ground while the chest settles behind it.
  const gripPoint=(point:Pair,depth:number):V3 => kit==='spear' && a.elapsed>=.70 && a.elapsed<=.82
    ? [point[0],point[1],0] : upper(point,depth)
  const hand=gripPoint(p.hand,kit==='spear'?0:4),rearHand=gripPoint(p.rearHand,kit==='spear'?0:-4)
  const elbow=solveElbow(frontShoulder,hand,upper(p.elbow,6.5))
  const rearElbow=solveElbow(rearShoulder,rearHand,upper(p.rearElbow,-6.5))
  const axis=vmul(vsub(hand,rearHand),1/STAFF.handSpacing)
  const grip=vmul(vadd(hand,rearHand),.5)
  return {hip,shoulder,hipYaw,chestYaw,frontHip,rearHip,frontShoulder,rearShoulder,hand,rearHand,elbow,rearElbow,
    knee:lower(p.knee,3.6),foot:lower(p.foot,3.6),rearKnee:lower(p.rearKnee,-3.6),rearFoot:lower(p.rearFoot,-3.6),
    tip:vadd(grip,vmul(axis,STAFF.front)),butt:vadd(grip,vmul(axis,-STAFF.back)) }
}
export type SpatialPose = ReturnType<typeof spatialSkillPose>
