import type { Kit } from './haebi.ts'
import type { RigPose } from './skill-motion.ts'

type Point = RigPose['hip']
export interface RigSkin {
  head: HTMLCanvasElement; chest: HTMLCanvasElement; skirt: HTMLCanvasElement
  bracer: HTMLCanvasElement; boot: HTMLCanvasElement
  cloth: string; shade: string
}
const skins = new WeakMap<HTMLImageElement, RigSkin | null>()

/** Keep the equipped hero's hair, headgear and cloth colour on the animated body.
 * Only the first standing cell is sampled. HD sheets can have several rows. */
export function rigSkin(image: HTMLImageElement | undefined, cellWidth: number, cellHeight: number): RigSkin | null {
  if (!image) return null
  if (skins.has(image)) return skins.get(image) ?? null
  const tile = document.createElement('canvas')
  tile.width = Math.max(1, Math.round(60 * cellWidth / cellHeight)); tile.height = 60
  const ctx = tile.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(image, 0, 0, cellWidth, cellHeight, 0, 0, tile.width, 60)
  const pixels = ctx.getImageData(0, 0, tile.width, 60).data
  const mid = Math.floor(tile.width / 2)
  const opaque = (x: number, y: number) => pixels[(y * tile.width + x) * 4 + 3]! > 150
  let top = 0, bottom = 59
  const hasBody = (y: number) => {
    let n = 0
    for (let x = Math.max(0, mid - 7); x <= Math.min(tile.width - 1, mid + 7); x++) if (opaque(x, y)) n++
    return n >= 4
  }
  while (top < bottom && !hasBody(top)) top++
  while (bottom > top && !hasBody(bottom)) bottom--
  if (bottom - top < 16) { skins.set(image, null); return null }
  const height = Math.max(5, Math.round((bottom - top) * .25))
  let sum = 0, n = 0
  for (let y = top; y < top + height; y++) for (let x = Math.max(0, mid - 10); x <= Math.min(tile.width - 1, mid + 10); x++)
    if (opaque(x, y)) { sum += x; n++ }
  const center = n ? Math.round(sum / n) : mid
  const head = document.createElement('canvas')
  head.width = Math.round(height * 1.45); head.height = height
  head.getContext('2d')!.drawImage(tile, center - head.width / 2, top, head.width, height, 0, 0, head.width, height)
  const rgb = [0,0,0]; let count = 0
  for (let y = top + height; y < top + height * 2; y++) for (let x = Math.max(0, center - 4); x <= Math.min(tile.width - 1, center + 4); x++) {
    if (!opaque(x,y)) continue
    const i = (y * tile.width + x) * 4
    for (let channel = 0; channel < 3; channel++) rgb[channel]! += pixels[i + channel]!
    count++
  }
  const tint = (light: number) => 'rgb(' + rgb.map(v => Math.min(255, Math.round(v / Math.max(1,count) * light))).join(',') + ')'
  // Sample narrow strips inside the standing silhouette. Art outside the body (especially
  // the idle weapon) must not rotate along with the shoulders or shins.
  function panel(y0: number, y1: number, width: number, side = 0) {
    const y = Math.round(top + (bottom-top)*y0), end = Math.round(top+(bottom-top)*y1)
    const part = document.createElement('canvas')
    part.width = width; part.height = Math.max(1,end-y)
    let axis = center + side
    if (side) {
      const row = Math.round((y+end)/2)
      // Pick an opaque boot on this side of the gap between the feet.
      for (let gap = 0; gap < 12; gap++) {
        if (opaque(axis+gap,row)) { axis += gap; break }
        if (opaque(axis-gap,row)) { axis -= gap; break }
      }
    }
    part.getContext('2d')!.drawImage(tile,axis-width/2,y,width,part.height,0,0,width,part.height)
    return part
  }
  const skin = { head, chest: panel(.25,.58,11), skirt: panel(.55,.74,12),
    bracer: panel(.48,.61,5,-5), boot: panel(.73,.97,5,5), cloth: tint(1.3), shade: tint(.66) }
  skins.set(image, skin); return skin
}

export function drawSkillRig(ctx: CanvasRenderingContext2D, p: RigPose, weapon: Kit, skin?: RigSkin | null, elapsed = 0) {
  const edge = '#1c202a', boot = '#423b40', steel = '#b9d5d4'
  const cloth = skin?.cloth ?? (weapon === 'dagger' ? '#655579' : '#4c8292')
  const shade = skin?.shade ?? (weapon === 'dagger' ? '#3e344e' : '#314d61')
  function line(points: Point[], width: number, color: string) {
    ctx.beginPath(); ctx.moveTo(...points[0]!)
    for (const point of points.slice(1)) ctx.lineTo(...point)
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke()
  }
  function shape(points: Point[], fill: string) {
    ctx.beginPath(); ctx.moveTo(...points[0]!)
    for (const point of points.slice(1)) ctx.lineTo(...point)
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill()
  }
  function wrap(part: HTMLCanvasElement, a: Point, b: Point, width: number) {
    const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy)
    ctx.save(); ctx.translate(...a); ctx.rotate(Math.atan2(dy,dx)-Math.PI/2)
    ctx.drawImage(part,-width/2,0,width,length); ctx.restore()
  }
  function limb(base: Point, bend: Point, end: Point, leg: boolean, far: boolean) {
    line([base,bend,end],leg ? 7 : 5,edge)
    line([base,bend],leg ? 5.5 : 4,far ? shade : cloth)
    line([bend,end],leg ? 4 : 3,leg ? boot : far ? '#796253' : '#ae8871')
    if (skin) {
      if (leg) wrap(skin.skirt,base,bend,8)
      wrap(leg ? skin.boot : skin.bracer,bend,end,leg ? 6 : 4)
    }
    if (leg) line([[end[0]-1,end[1]-1],[end[0]+4,end[1]-1]],3,boot)
  }
  const [hx,hy] = p.hip, [sx,sy] = p.shoulder
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  limb(p.hip,p.rearKnee,p.rearFoot,true,true)
  limb(p.shoulder,p.rearElbow,p.rearHand,false,true)
  limb(p.hip,p.knee,p.foot,true,false)
  shape([[sx-6,sy],[sx+5,sy-1],[hx+5,hy],[hx+5,hy+5],[hx-7,hy+4],[hx-4,hy-3]],edge)
  shape([[sx-5,sy+1],[sx+4,sy],[hx+3,hy-1],[hx-5,hy+1]],cloth)
  if (skin) {
    wrap(skin.chest,p.shoulder,p.hip,15)
    ctx.drawImage(skin.skirt,hx-7,hy-3,14,9)
  } else line([[sx-4,sy+3],[hx+2,hy-3]],2,'#b49465')
  line([[hx-4,hy-1],[hx+4,hy-2]],2,'#583e32')
  const arch = weapon === 'spear' && p.hip[1] < -50
  ctx.save(); ctx.translate(sx,sy); if (arch) ctx.rotate(-.34); ctx.translate(-sx,-sy)
  if (skin) ctx.drawImage(skin.head,sx-7,sy-12,15,13)
  else {
    shape([[sx-5,sy-10],[sx-1,sy-14],[sx+3,sy-13],[sx+6,sy-9],[sx+6,sy-5],[sx+2,sy-1],[sx-4,sy-4]],edge)
    shape([[sx-2,sy-10],[sx+4,sy-10],[sx+5,sy-6],[sx+2,sy-3],[sx-2,sy-5]],'#dbb390')
    line([[sx-4,sy-9],[sx+3,sy-11]],2,cloth)
  }
  ctx.restore()
  if (weapon === 'spear') {
    const [a,b] = [p.rearHand,p.hand], length = Math.hypot(b[0]-a[0],b[1]-a[1])
    const ux = (b[0]-a[0])/length, uy = (b[1]-a[1])/length
    const point = (along: number, across = 0): Point => [b[0]+ux*along-uy*across,b[1]+uy*along+ux*across]
    const tip = Math.min(23, uy > 0 ? (-b[1]-1)/uy : 23)
    line([point(tip-77),point(tip-5)],2.5,'#815c3f')
    line([point(tip-77),point(tip-5)],.8,'#dab778')
    shape([point(tip-7,2),point(tip),point(tip-7,-2)],steel)
    line([point(tip-8),point(tip-10,4)],1.8,'#b3463e')
  } else if (weapon === 'dagger') {
    function blade(from: Point, hand: Point) {
      const dx = hand[0]-from[0], dy = hand[1]-from[1], len = Math.hypot(dx,dy)
      const ux = dx/len, uy = dy/len
      shape([hand,[hand[0]+ux*4-uy*2,hand[1]+uy*4+ux*2],[hand[0]+ux*13, Math.min(-1,hand[1]+uy*13)],[hand[0]+uy,hand[1]-ux]],steel)
    }
    blade(p.rearElbow,p.rearHand)
    // Keep the planted hand clear during the three-point landing.
    if (p.hand[1] < -2) blade(p.elbow,p.hand)
  }
  if (weapon !== 'dagger' && weapon !== 'spear') {
    const h=p.hand, e=p.elbow, len=Math.hypot(h[0]-e[0],h[1]-e[1]) || 1
    const ux=(h[0]-e[0])/len, uy=(h[1]-e[1])/len
    const at=(along:number,across=0):Point=>[h[0]+along*ux-across*uy,h[1]+along*uy+across*ux]
    if (weapon === 'axe') {
      line([at(-6),at(17)],3,'#a38561')
      shape([at(13,-2),at(13,-8),at(21,-13),at(24,-6),at(22,2),at(19,6),at(16,2)],steel)
    } else if (weapon === 'sword') {
      line([at(-5),at(3)],2,'#b89663')
      line([at(2,-3),at(2,3)],2,'#d5b172')
      shape([at(3,-1),at(20,-2),at(31,-3),at(27,0),at(3,2)],steel)
    } else if (weapon === 'bow') {
      const top:Point=[h[0]-4,h[1]-16], bottom:Point=[h[0]-4,h[1]+16]
      ctx.beginPath();ctx.moveTo(...top);ctx.quadraticCurveTo(h[0]+8,h[1],...bottom)
      ctx.strokeStyle='#cfa369';ctx.lineWidth=2.5;ctx.stroke()
      const nock:Point=elapsed < .38 ? p.rearHand : [h[0]-5,h[1]]
      line([top,nock,bottom],1,'#ded3ad')
      if(elapsed < .38) line([nock,[h[0]+7,h[1]]],1.2,steel)
    } else if (weapon === 'magic') {
      line([h,[h[0]+1,h[1]+5]],2,'#e9cb89')
      shape([[h[0]-3,h[1]+5],[h[0]+3,h[1]+5],[h[0]+6,h[1]+13],[h[0]-6,h[1]+13]],'#d5aa57')
      line([[h[0]-5,h[1]+13],[h[0]+5,h[1]+13]],2,'#fff0aa')
    } else if (weapon === 'sling') {
      const angle=elapsed*27-2
      const end:Point=elapsed < .46 ? [h[0]+20*Math.cos(angle),h[1]+10*Math.sin(angle)] : at(16,5)
      line([h,[end[0]-2,end[1]+2],end],1.5,'#d1ae78')
      if(elapsed<.46) line([end,[end[0]+2,end[1]-1]],3,'#8a9699')
    } else {
      const snap = elapsed>=.32 && elapsed<.48
      ctx.beginPath();ctx.moveTo(...h)
      if(snap)ctx.bezierCurveTo(h[0]+23,h[1]-14,h[0]+35,h[1]+8,h[0]+52,h[1]-2)
      else ctx.bezierCurveTo(h[0]-31,h[1]-25,h[0]-26,h[1]+18,h[0]-8,h[1]+10)
      ctx.strokeStyle='#cb9869';ctx.lineWidth=2;ctx.stroke()
    }
  }
  limb(p.shoulder,p.elbow,p.hand,false,false)
  line([p.hand,[p.hand[0]+1,p.hand[1]]],3,'#dec09a')
}

export function drawShadowAura(ctx: CanvasRenderingContext2D, elapsed: number) {
  const alpha = ctx.globalAlpha, ramp = Math.min(1,elapsed/.15)
  for(let i=0;i<6;i++) {
    const t=(elapsed*2.2+i/6)%1, x=(i%3-1)*9 + Math.sin(i*2.1+t*4)*4
    ctx.globalAlpha = alpha*ramp*(1-t)*.82
    ctx.fillStyle = i%2 ? '#171122' : '#302238'
    ctx.beginPath(); ctx.moveTo(x-5,-3); ctx.quadraticCurveTo(x+6,-14,x-3,-12-35*t)
    ctx.quadraticCurveTo(x+13,-14,x+5,-3); ctx.fill()
  }
  ctx.globalAlpha=alpha
}
