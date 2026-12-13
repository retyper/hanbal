export type RigPoint = [number, number]
type Side = 'left' | 'right'
type Joint = 'head' | 'neck' | 'hip' | `${Side}${'Shoulder' | 'Elbow' | 'Hand' | 'Knee' | 'Foot'}`
type Pair = [RigPoint, RigPoint]
export interface RigPose {
  joints: Record<Joint, RigPoint>
  weapon: RigPoint[]
  kind: string
  bodyPx: number
  frontArm: Side
  frontLeg: Side
  occluded: (Joint | 'weapon')[]
  soles?: Partial<Record<Side, Pair>>
  headShape?: { crown: RigPoint; chin: RigPoint; width: number }
  support?: { head: RigPoint; shoulder: RigPoint; hip: RigPoint }
  trunkOutline?: RigPoint[]
  headOutline?: RigPoint[]
}
// Old offline gallery data named the two slots near/far in its canonical right-facing view.
export function migrateRigPose(pose: RigPose): void {
  const joints = pose.joints as unknown as Record<string, RigPoint>
  if (joints.rightShoulder) return
  const anatomical = (key: string) => key.replace(/^near/, 'right').replace(/^far/, 'left')
  pose.joints = Object.fromEntries(Object.entries(joints).map(([key,p]) => [anatomical(key),p])) as RigPose['joints']
  pose.occluded = (pose.occluded ?? []).map(key => anatomical(key)) as RigPose['occluded']
  pose.frontArm = pose.frontLeg = 'right'
}

type Shape = { points: RigPoint[]; color: string; stroke?: number }
const mix = (a: RigPoint,b: RigPoint,t: number): RigPoint =>
  [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const offset = (p: RigPoint,n: RigPoint,d: number): RigPoint => [p[0]+n[0]*d,p[1]+n[1]*d]
function normal(a: RigPoint,b: RigPoint): RigPoint {
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1
  return [-dy/len,dx/len]
}
const opposite = (s: Side): Side => s==='right'?'left':'right'
const near = { body:'#d3b998', light:'#eed9b8', shade:'#ac9072' }
const far = { body:'#9a968b', light:'#b5afa0', shade:'#78776f' }
type Material = typeof near

// Shared by the gallery and the transparent artist sheets. All points are in game space.
export function mannequinShapes(pose: RigPose): Shape[] {
  const j=pose.joints, unit=pose.bodyPx/138
  const hidden=new Set(pose.occluded)
  const shapes: Shape[]=[]
  const fill=(points:RigPoint[],color:string) => {shapes.push({points,color})}
  const line=(points:RigPoint[],color:string,stroke:number) => {shapes.push({points,color,stroke})}
  function disk(center:RigPoint,rx:number,ry:number,color:string,axis:RigPoint=[1,0]) {
    const points:RigPoint[]=[]
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12, x=Math.cos(a)*rx, y=Math.sin(a)*ry
      points.push([center[0]+x*axis[0]-y*axis[1],center[1]+x*axis[1]+y*axis[0]])
    }
    fill(points,color)
  }
  function muscle(a:RigPoint,b:RigPoint,r1:number,r2:number,m:Material) {
    const n=normal(a,b),mid=mix(a,b,.34)
    const edge=(p:RigPoint,r:number) => offset(p,n,r*unit)
    fill([edge(a,r1),edge(mid,r1*1.09),edge(b,r2),edge(b,-r2),edge(mid,-r1),edge(a,-r1)],m.body)
    // Keep the light on the same screen-facing edge when a limb reverses direction.
    const lit=n[0]*-.65+n[1]*-.76>0?1:-1
    fill([edge(a,r1*lit),edge(mid,r1*lit),edge(b,r2*lit),edge(b,r2*.62*lit),edge(mid,r1*.72*lit)],m.light)
  }
  const shoulderSpan:RigPoint=[j.rightShoulder[0]-j.leftShoulder[0],j.rightShoulder[1]-j.leftShoulder[1]]
  const shoulderLength=Math.hypot(...shoulderSpan)||1
  const hipDistance=Math.min(5.8*unit,shoulderLength*.21)
  function leg(side:Side,m:Material) {
    const knee:Joint=`${side}Knee`,foot:Joint=`${side}Foot`
    const hip=offset(j.hip,[shoulderSpan[0]/shoulderLength,shoulderSpan[1]/shoulderLength],(side==='right'?1:-1)*hipDistance)
    muscle(hip,j[knee],6.9,3.8,m)
    disk(j[knee],4.0*unit,4.0*unit,m.body)
    muscle(j[knee],j[foot],4.6,2.6,m)
    const sole=pose.soles?.[side]
    if(sole){
      const [heel,toe]=sole
      const instep=mix(j[foot],toe,.43)
      fill([j[foot],[instep[0],instep[1]-2.3*unit],toe,heel],m.body)
      line([heel,toe],m.shade,1.4*unit)
    }else{
      disk(j[foot],3.1*unit,2.1*unit,m.body)
    }
  }
  function arm(side:Side,m:Material) {
    const shoulder:Joint=`${side}Shoulder`,elbow:Joint=`${side}Elbow`,hand:Joint=`${side}Hand`
    // A cuff or coat can hide a landmark while the whole arm still bears weight.
    // Keep the chain connected underneath overlapping anatomy.
    muscle(j.neck,j[shoulder],3.9,4.4,m)
    disk(j[shoulder],5.0*unit,4.7*unit,m.body)
    muscle(j[shoulder],j[elbow],4.5,3.1,m)
    disk(j[elbow],3.3*unit,3.3*unit,m.body)
    muscle(j[elbow],j[hand],3.8,2.5,m)
    disk(j[hand],3.3*unit,2.8*unit,m.light)
  }

  function trunk() {
    const axis=normal(j.neck,j.hip),chest=mix(j.neck,j.hip,.30),waist=mix(j.neck,j.hip,.75)
    const width=Math.max(8.5*unit,Math.min(18*unit,Math.abs(shoulderSpan[0]*axis[0]+shoulderSpan[1]*axis[1])*.52))
    const p=(center:RigPoint,factor:number)=>offset(center,axis,width*factor)
    if(pose.trunkOutline){
      fill(pose.trunkOutline,'#b9a78c')
      return
    }
    // Overlap the waist with the hip sockets as the pelvis rotates into profile.
    disk(j.hip,Math.max(8.3*unit,width*.78),7.4*unit,'#b3a086',axis)
    fill([p(j.neck,.35),p(chest,1),p(waist,.69),p(j.hip,.77),
          p(j.hip,-.77),p(waist,-.69),p(chest,-1),p(j.neck,-.35)],'#b9a78c')
    fill([p(chest,.48),p(chest,.94),p(waist,.64),p(j.hip,.76),p(j.hip,.28)],'#a59279')

  }
  function head() {
    // Crown/chin orientation is independent of the neck-to-head line in a tucked or resting pose.
    const headUp=normal(j.neck,j.head)
    const fallbackAxis:RigPoint=[-headUp[1],headUp[0]]
    const crown=pose.headShape?.crown??offset(j.head,fallbackAxis,-11.4*unit)
    const chin=pose.headShape?.chin??offset(j.head,fallbackAxis,10.2*unit)
    const width=pose.headShape?.width??16.0*unit
    const n=normal(crown,chin), axis:RigPoint=[n[1],-n[0]]
    const center=mix(crown,chin,.49),radius=Math.hypot(crown[0]-chin[0],crown[1]-chin[1])*.5
    const border:RigPoint[]=[]
    for(let k=0;k<32;k++){
      const a=k*Math.PI/16
      const t=Math.sin(a)
      border.push(offset(offset(center,axis,t*radius),n,Math.cos(a)*width*.5*(1-.16*Math.max(t,0))))
    }
    // A resting cheek can be supported by the forearm above the floor. Use that actual touch point.
    if(pose.support){
      const anchor=pose.support.head
      const theta=(v:RigPoint)=>Math.atan2(v[1]-center[1],v[0]-center[0])
      const d=(v:RigPoint)=>Math.abs(Math.atan2(Math.sin(theta(v)-theta(anchor)),Math.cos(theta(v)-theta(anchor))))
      let nearest=0
      for(let i=1;i<border.length;i++)if(d(border[i]!)<d(border[nearest]!))nearest=i
      border[nearest]=anchor
    }
    // A side plane follows the pose. A floating circular highlight reads as a forward-facing eye.
    fill(pose.headOutline ?? border,'#ddc5a3')
    if(!pose.headOutline){
      fill([...border.slice(0,8),mix(chin,center,.37),mix(chin,center,.85)],'#c9ae8a')
    }
  }
  function weapon() {
    const w=pose.weapon
    if(w.length<2||hidden.has('weapon'))return
    line(w,'#e5a263',(pose.kind==='whip'||pose.kind==='sling'?1.6:2.65)*unit)
    const tip=w[w.length-1]!,start=w[0]!,n=normal(start,tip)
    if(pose.kind==='sword'||pose.kind==='dagger'||pose.kind==='spear'){
      const base=pose.kind==='spear'?mix(w[w.length-2]!,tip,.80):mix(start,tip,.16)
      const width=(pose.kind==='spear'?2.7:1.9)*unit
      fill([offset(base,n,width),tip,offset(base,n,-width)],'#f0c991')
    }else if(pose.kind==='axe'&&w.length>=3){
      const socket=w[w.length-2]!,edge=mix(socket,tip,.67)
      fill([socket,offset(edge,n,4.6*unit),tip,offset(edge,n,-3.7*unit)],'#f0c991')
    }
  }
  leg(opposite(pose.frontLeg),far)
  arm(opposite(pose.frontArm),far)
  leg(pose.frontLeg,near)
  trunk()
  muscle(j.neck,j.head,3.6,4.0,near)
  if(pose.support){
    arm(pose.frontArm,near)
    head()
  }else{
    head()
    arm(pose.frontArm,near)
  }
  weapon()
  return shapes
}

export function drawMannequin(ctx:CanvasRenderingContext2D,pose:RigPose):void {
  ctx.save()
  ctx.lineJoin='round'
  ctx.lineCap='round'
  for(const shape of mannequinShapes(pose)){
    ctx.beginPath()
    ctx.moveTo(...shape.points[0]!)
    for(const point of shape.points.slice(1))ctx.lineTo(...point)
    if(shape.stroke!==undefined){
      ctx.strokeStyle=shape.color
      ctx.lineWidth=shape.stroke
      ctx.stroke()
    }else{
      ctx.closePath()
      ctx.fillStyle=shape.color
      ctx.fill()
    }
  }
  ctx.restore()
}
