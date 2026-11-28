import { groundOverlap } from './viewGroundPeriod.ts'
import { joinEdge } from './viewGroundRestore.ts'

interface Quilt { tile:HTMLCanvasElement; patches:HTMLCanvasElement[] }
const quilts = new WeakMap<HTMLImageElement, Quilt>()
const patchSize = 512

/** Use the final wrapped material from the very first frame, including while the older
 * panorama's sharpening worker is busy. A CanvasPattern samples across both quilt edges. */
function quilt(image:HTMLImageElement):Quilt {
  const found=quilts.get(image)
  if (found) return found
  const tile=document.createElement('canvas')
  tile.width=image.naturalWidth; tile.height=image.naturalHeight
  const g=tile.getContext('2d',{willReadFrequently:true})!
  g.drawImage(image,0,0)
  const data=g.getImageData(0,0,tile.width,tile.height)
  joinEdge(data,true,groundOverlap)
  joinEdge(data,false,groundOverlap)
  tile.width-=groundOverlap; tile.height-=groundOverlap
  g.putImageData(data,0,0)
  const patches:HTMLCanvasElement[]=[]
  for (const [i,[sx,sy]] of ([[.14,.06],[.91,.68],[.25,.83],[.65,.22]] as const).entries()) {
    const stamp=document.createElement('canvas'); stamp.width=stamp.height=patchSize
    const brush=stamp.getContext('2d')!
    brush.translate(patchSize/2,patchSize/2); // Preserve the prevailing wind: quarter turns make flat snow look like upright rock faces.
    brush.rotate((i-1.5)*Math.PI/60)
    brush.drawImage(image,(image.naturalWidth-patchSize)*sx,(image.naturalHeight-patchSize)*sy,patchSize,patchSize,
      -patchSize/2,-patchSize/2,patchSize,patchSize)
    const fade=brush.createRadialGradient(0,0,patchSize*.19,0,0,patchSize*.5)
    fade.addColorStop(0,'rgba(0,0,0,.68)'); fade.addColorStop(.52,'rgba(0,0,0,.45)'); fade.addColorStop(1,'transparent')
    brush.globalCompositeOperation='destination-in'; brush.fillStyle=fade
    brush.fillRect(-patchSize/2,-patchSize/2,patchSize,patchSize)
    patches.push(stamp)
  }
  const result={tile,patches}; quilts.set(image,result); return result
}

type Bounds = {left:number;top:number;right:number;bottom:number}
export function drawSeasonQuilt(ctx:CanvasRenderingContext2D, image:HTMLImageElement, view:Bounds):void {
  const {tile,patches}=quilt(image)
  const pattern=ctx.createPattern(tile,'repeat')
  if (!pattern) return
  ctx.fillStyle=pattern; ctx.fillRect(view.left,view.top,view.right-view.left,view.bottom-view.top)
  // Vary the grass lay and snow drift direction in world space. The main quilt and
  // the rotated patches retain their native texel density, including on close zoom.
  const pitch=430
  for (let y=Math.floor(view.top/pitch)-1; y<=Math.ceil(view.bottom/pitch); y++) {
    for (let x=Math.floor(view.left/pitch)-1; x<=Math.ceil(view.right/pitch); x++) {
      const bits=Math.imul((Math.imul(x,73856093)^Math.imul(y,19349663))>>>0,1597334677)>>>0
      ctx.drawImage(patches[(bits>>>15)%patches.length]!,x*pitch+(bits%149)-72,y*pitch+((bits>>>8)%151)-74)
    }
  }
}
