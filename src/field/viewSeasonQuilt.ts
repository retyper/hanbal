import { groundOverlap } from './viewGroundPeriod.ts'
import { joinEdge } from './viewGroundRestore.ts'

interface Quilt { tile:HTMLCanvasElement; patches:HTMLCanvasElement[]; chunks:Map<string,HTMLCanvasElement> }
const quilts = new WeakMap<HTMLImageElement, Quilt>()
const patchSize = 512
/** 구워 두는 땅 한 판의 변(판 px) · 이웃과 겹치는 테 · 쥐고 있는 수 */
const chunkSize = 1024, chunkLap = 2, chunkKeep = 40

/** Use the final wrapped material from the very first frame, including while the older
 * panorama's sharpening worker is busy. A CanvasPattern samples across both quilt edges. */
function quilt(image:HTMLImageElement):Quilt {
  const found=quilts.get(image)
  if (found) return found
  const work=document.createElement('canvas')
  work.width=image.naturalWidth; work.height=image.naturalHeight
  const g=work.getContext('2d',{willReadFrequently:true})!
  g.drawImage(image,0,0)
  const data=g.getImageData(0,0,work.width,work.height)
  joinEdge(data,true,groundOverlap)
  joinEdge(data,false,groundOverlap)
  // 화소를 고친 판은 CPU 에 있다. 그대로 무늬로 쓰면 쓸 때마다 그래픽 카드로 다시 올라가서 새 판에 옮겨 둔다
  const tile=document.createElement('canvas')
  tile.width=work.width-groundOverlap; tile.height=work.height-groundOverlap
  tile.getContext('2d')!.putImageData(data,0,0)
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
  const result={tile,patches,chunks:new Map<string,HTMLCanvasElement>()}; quilts.set(image,result); return result
}

type Bounds = {left:number;top:number;right:number;bottom:number}
/**
 * 보이는 땅을 깐다. 예전에는 무늬와 천 조각 쉰 장을 매 장 다시 그려 본편 전투가 5~7fps 였다 (GTX 1050 Ti · 1910×1006 · 형 12-14).
 * 땅은 판에 붙어 안 변하니 `chunkSize` 크기로 한 번씩만 구워 두고 보이는 판 몇 장만 얹는다.
 */
export function drawSeasonQuilt(ctx:CanvasRenderingContext2D, image:HTMLImageElement, view:Bounds):void {
  const q=quilt(image)
  for (let cy=Math.floor(view.top/chunkSize); cy*chunkSize<view.bottom; cy++) {
    for (let cx=Math.floor(view.left/chunkSize); cx*chunkSize<view.right; cx++) {
      const key=cx+','+cy
      let chunk=q.chunks.get(key)
      if (chunk) q.chunks.delete(key) // 방금 본 판을 맨 뒤로 (오래 안 본 것부터 버린다)
      else {
        const side=chunkSize+chunkLap*2, left=cx*chunkSize-chunkLap, top=cy*chunkSize-chunkLap
        chunk=document.createElement('canvas'); chunk.width=chunk.height=side
        const g=chunk.getContext('2d',{alpha:false})!
        g.translate(-left,-top)
        paintQuilt(g,q,{left,top,right:left+side,bottom:top+side})
      }
      q.chunks.set(key,chunk)
      ctx.drawImage(chunk,cx*chunkSize-chunkLap,cy*chunkSize-chunkLap)
    }
  }
  for (const key of q.chunks.keys()) { if (q.chunks.size<=chunkKeep) break; q.chunks.delete(key) }
}

function paintQuilt(ctx:CanvasRenderingContext2D, {tile,patches}:Quilt, view:Bounds):void {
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
