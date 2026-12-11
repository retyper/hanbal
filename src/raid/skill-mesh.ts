import { projectSkillPoint, yaw, type SpatialPose, type V3 } from './skill-space.ts'
import type { RigSkin } from './skill-rig-view.ts'

type Face = { points: V3[]; depth: number; colour: string; texture: HTMLCanvasElement | undefined }
const add = (a: V3, b: V3): V3 => [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const sub = (a: V3, b: V3): V3 => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const mul = (a: V3, k: number): V3 => [a[0]*k,a[1]*k,a[2]*k]
const unit = (a: V3): V3 => mul(a,1/(Math.hypot(...a)||1))
const cross = (a: V3,b: V3): V3 => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const mix = (a: V3,b: V3,k: number): V3 => add(a,mul(sub(b,a),k))
const lightCache = new Map<string,string[]>()
function lit(base: string, n: V3) {
  let palette=lightCache.get(base)
  if (!palette) {
    const channels=base.startsWith('#') ? [1,3,5].map(i=>parseInt(base.slice(i,i+2),16)) : base.match(/\d+/g)!.map(Number)
    palette=Array.from({length:9},(_,i)=>'rgb('+channels.map(c=>Math.min(255,Math.round(c*(.57+.087*i)))).join(',')+')')
    lightCache.set(base,palette)
  }
  return palette[Math.round(Math.max(0,Math.min(8,4-2*n[0]-3*n[1]+2*n[2])))]!
}

// All limbs, clothing, and both ends of the weapon share the same depth buffer order.
export function drawSkillMesh(ctx: CanvasRenderingContext2D, p: SpatialPose, kit: 'spear'|'dagger', planted: boolean, skin?: RigSkin|null) {
  const faces: Face[]=[]
  const face=(points: V3[],colour: string,texture?: HTMLCanvasElement)=>{
    const n=unit(cross(sub(points[1]!,points[0]!),sub(points[2]!,points[0]!)))
    if (n[2]-.1*n[1]<=0) return
    faces.push({points,depth:points.reduce((v,a)=>v+a[2]-.1*a[1],0)/points.length,colour:lit(colour,n),texture})
  }
  const ring=(a: V3,b: V3,ra: number,rb: number,colour: string)=>{
    const axis=unit(sub(b,a)), side=unit(cross(axis,Math.abs(axis[2])<.86?[0,0,1]:[0,1,0])), other=cross(axis,side)
    const rim=(i:number)=>add(mul(side,Math.cos(i*Math.PI/3)),mul(other,Math.sin(i*Math.PI/3)))
    for(let i=0;i<6;i++){
      const v=rim(i),w=rim(i+1)
      face([add(a,mul(v,ra)),add(a,mul(w,ra)),add(b,mul(w,rb)),add(b,mul(v,rb))],colour)
    }
  }
  const cloth=skin?.cloth??(kit==='spear'?'#6b7b80':'#685681'), leather='#544443',metal='#b8b7ac',flesh='#d5a680'
  // Horizontal sections preserve the torso twist between the belt and shoulders.
  const section=(c: V3,r: number,rx: number,rz: number)=>Array.from({length:8},(_,i)=>add(c,yaw([rx*Math.cos(i*Math.PI/4),0,rz*Math.sin(i*Math.PI/4)],r)))
  const wrap=(bot: V3[],top: V3[],colour: string)=>{
    for(let i=0;i<bot.length;i++){const j=(i+1)%bot.length;face([bot[i]!,bot[j]!,top[j]!,top[i]!],colour)}
  }
  const waist=mix(p.hip,p.shoulder,.33),chest=mix(p.hip,p.shoulder,.76)
  const hem=section(add(p.hip,[0,3,0]),p.hipYaw,5.4,5.9), belt=section(waist,p.hipYaw,4.3,4.8)
  const rib=section(chest,p.chestYaw,5.2,6.0), collar=section(p.shoulder,p.chestYaw,3.6,5.0)
  wrap(hem,belt,cloth);wrap(belt,rib,cloth);wrap(rib,collar,metal)
  const sash=section(waist,p.hipYaw,4.65,5.25)
  wrap(sash,section(add(waist,[0,-2,0]),p.hipYaw,4.7,5.3),leather)
  ring(p.shoulder,add(p.shoulder,[0,-6,0]),2,2.2,flesh)
  // Stretch an equipped cloth sample between two cross sections on each flank.
  // The back-facing panel is culled along with its underlying mesh.
  function clothPanels(top: V3, bottom: V3, turns: readonly [number,number], widths: readonly [number,number],
    depths: readonly [number,number], texture: HTMLCanvasElement, colour: string) {
    for (const side of [-1,1]) {
      const corner=(c:V3,angle:number,w:number,z:number)=>add(c,yaw([w,0,z*side],angle))
      const a=corner(top,turns[0],-widths[0],depths[0]), b=corner(top,turns[0],widths[0],depths[0])
      const c=corner(bottom,turns[1],widths[1],depths[1]), d=corner(bottom,turns[1],-widths[1],depths[1])
      face(side>0?[a,b,c,d]:[b,a,d,c],colour,texture)
    }
  }
  if (skin) {
    clothPanels(mix(p.shoulder,chest,.32),waist,[p.chestYaw,p.hipYaw],[3.6,3.1],[5.8,4.85],skin.chest,cloth)
    clothPanels(waist,add(p.hip,[0,2,0]),[p.hipYaw,p.hipYaw],[3.0,4.3],[4.9,5.7],skin.skirt,cloth)
  }
  const head=(v:V3)=>add(p.shoulder,yaw(v,p.chestYaw))
  const jaw=section(head([1,-4,0]),p.chestYaw,3.1,3.4),temple=section(head([.7,-10,0]),p.chestYaw,4.5,4.1)
  wrap(jaw,temple,flesh);wrap(temple,section(head([0,-13,0]),p.chestYaw,2.7,2.5),'#38323a')
  ring(head([0,-12,0]),head([-2,-16,0]),2.8,.9,'#38323a')
  face([head([4,-9,-1.8]),head([6,-6,0]),head([4,-9,1.8])],flesh)
  if(skin) for(const s of [-1,1]) {
    const corners=[head([-4,-13,4.2*s]),head([5,-13,4.2*s]),head([5,-3,4.2*s]),head([-4,-3,4.2*s])]
    face(s>0?corners:[corners[1]!,corners[0]!,corners[3]!,corners[2]!],flesh,skin.head)
  }
  function leg(hip:V3,knee:V3,foot:V3){
    ring(hip,knee,3.6,2.5,cloth);ring(knee,foot,2.7,1.7,leather)
    const ankle=mix(knee,foot,.88)
    ring(ankle,add(foot,yaw([4,-.4,0],p.hipYaw)),2.25,1.25,leather)
  }
  function arm(shoulder:V3,elbow:V3,hand:V3,blade:boolean){
    ring(shoulder,mix(shoulder,elbow,.32),3.5,3.1,metal);ring(shoulder,elbow,2.9,1.8,cloth);ring(elbow,hand,2.0,1.35,flesh)
    ring(mix(elbow,hand,.38),mix(elbow,hand,.85),2.15,1.8,leather)
    ring(mix(elbow,hand,.91),hand,1.8,1.55,flesh)
    if(blade){
      const dir=unit(sub(hand,elbow)),end=add(hand,mul(dir,16))
      ring(hand,mix(hand,end,.24),1,1.6,leather);ring(mix(hand,end,.24),end,2.1,.1,'#b0cede')
    }
  }
  leg(p.frontHip,p.knee,p.foot);leg(p.rearHip,p.rearKnee,p.rearFoot)
  arm(p.frontShoulder,p.elbow,p.hand,kit==='dagger'&&!planted);arm(p.rearShoulder,p.rearElbow,p.rearHand,kit==='dagger')
  if(kit==='spear'){
    const socket=mix(p.butt,p.tip,.88)
    ring(p.butt,socket,1.25,1.4,'#a7784f');ring(mix(p.butt,p.tip,.84),socket,2,2,'#ac4a42');ring(socket,p.tip,2.15,.12,'#cedee5')
  }
  for(const f of faces.sort((a,b)=>a.depth-b.depth)){
    const pts=f.points.map(projectSkillPoint),a=pts[0]!,b=pts[1]!,c=pts[3]
    ctx.beginPath();ctx.moveTo(...a);for(const v of pts.slice(1))ctx.lineTo(...v);ctx.closePath()
    ctx.fillStyle=f.colour;ctx.fill()
    if(f.texture && c){ctx.save();ctx.clip();ctx.transform(b[0]-a[0],b[1]-a[1],c[0]-a[0],c[1]-a[1],...a);ctx.drawImage(f.texture,0,0,1,1);ctx.restore()}
  }
}
