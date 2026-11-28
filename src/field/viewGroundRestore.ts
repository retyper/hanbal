import { groundOverlap } from './viewGroundPeriod.ts'

/** Recover missing mid- and high-frequency ground detail from sharp areas of the same painting.
 * All colour, large contours and object positions come from the original. Runs once per atlas. */
const spacing = 24
interface Sample { x: number; y: number; r: number; g: number; b: number; energy: number; donor: number; gain: number }

export function restore(image: ImageData): void {
  const { width, height, data } = image
  if (width <= groundOverlap + spacing || height <= groundOverlap + spacing) return
  const count = width * height, light = new Uint8Array(count), detail = new Int16Array(count)
  for (let p = 0; p < count; p++) light[p] = (data[p*4]! + 2*data[p*4+1]! + data[p*4+2]!) >> 2
  for (let y=5; y<height-5; y++) for (let x=5; x<width-5; x++) {
    const p=y*width+x, d=width*5
    detail[p] = light[p]! - ((light[p-5]! + light[p+5]! + light[p-d]! + light[p+d]! +
      light[p-width-2]! + light[p+width+2]! + light[p-2*width+1]! + light[p+2*width-1]!) >> 3)
  }
  const cols = Math.ceil(width/spacing)+1, rows = Math.ceil(height/spacing)+1
  const samples: Sample[] = [], library: Sample[] = []
  for (let j=0; j<rows; j++) for (let i=0; i<cols; i++) {
    const x = Math.min(width-spacing-1,Math.max(spacing,i*spacing)), y=Math.min(height-spacing-1,Math.max(spacing,j*spacing))
    let r=0,g=0,b=0,energy=0
    for(let dy=-12;dy<12;dy+=2) for(let dx=-12;dx<12;dx+=2) {
      const p=(y+dy)*width+x+dx
      r+=data[p*4]!; g+=data[p*4+1]!; b+=data[p*4+2]!; energy+=Math.min(26,Math.abs(detail[p]!))
    }
    const s={x,y,r:r/144,g:g/144,b:b/144,energy:energy/144,donor:0,gain:0}
    samples.push(s)
    if (i%3===1 && j%2===1 && s.energy>=8 && s.energy<=25) library.push(s)
  }
  if (!library.length) return
  for(const [index,s] of samples.entries()) {
    if(s.energy>=8.5 || (s.b>s.r && s.g>s.r)) continue // water and already resolved material
    let best=Infinity, chosen=library[0]!
    // Limit candidates per patch; offset varies by location so identical materials do not tile.
    const stride=Math.max(1,Math.floor(library.length/160))
    for(let k=index%stride;k<library.length;k+=stride) {
      const a=library[k]!, l=a.g-s.g, rg=(a.r-a.g)-(s.r-s.g), gb=(a.g-a.b)-(s.g-s.b)
      const cost=l*l*.35+rg*rg*3+gb*gb*3+Math.max(0,a.energy-14)**2
      if(cost<best){best=cost;chosen=a}
    }
    s.donor=chosen.y*width+chosen.x
    s.gain=Math.min(1, Math.max(0,(8.5-s.energy)/5.5)) * Math.min(1.65,13/chosen.energy)
  }
  for(let y=0; y<height; y++) {
    const j=Math.floor(y/spacing), dy=y%spacing, v=dy/spacing
    for(let x=0;x<width;x++) {
      const i=Math.floor(x/spacing), dx=x%spacing, u=dx/spacing, n=j*cols+i
      const a=samples[n]!,b=samples[n+1]!,c=samples[n+cols]!,d=samples[n+cols+1]!
      if(!(a.gain||b.gain||c.gain||d.gain))continue
      const k=dy*width+dx
      const top=(1-u)*a.gain*(detail[a.donor+k]??0)+u*b.gain*(detail[b.donor+k-spacing]??0)
      const bottom=(1-u)*c.gain*(detail[c.donor+k-spacing*width]??0)+u*d.gain*(detail[d.donor+k-spacing*width-spacing]??0)
      const norm=Math.sqrt(((1-u)**2+u*u)*((1-v)**2+v*v))
      const index=y*width+x, p=index*4
      // Restore the shape of a soft blade or stone edge as well as its fine texture.
      let edge=0
      if(x>=7 && y>=7 && x+7<width && y+7<height) {
        const r=7*width
        const surround=(light[index-r-4]!+light[index+r+4]!+light[index+4*width-7]!+light[index-4*width+7]!)/4
        const mask=(1-v)*((1-u)*a.gain+u*b.gain)+v*((1-u)*c.gain+u*d.gain)
        edge=Math.max(-13,Math.min(13,(light[index]!-surround)*.52+detail[index]!*.65))*Math.min(1,mask)
      }
      const delta=((1-v)*top+v*bottom)/norm+edge
      data[p]=data[p]!+delta; data[p+1]=data[p+1]!+delta; data[p+2]=data[p+2]!+delta
    }
  }
  joinEdge(image,true,groundOverlap)
  joinEdge(image,false,groundOverlap)
}

/** Quilt one overlap along a low-error path before repeating the painting upright.
 * All pixels in the central playable frontage retain their source coordinates. */
export function joinEdge(image: ImageData, vertical: boolean, overlap: number): void {
  const {width,height,data} = image
  const length = vertical ? width : height, period = (vertical ? height : width) - overlap
  const stride = vertical ? width : 1
  const step = 4, bands = Math.floor(overlap / step) - 2, sections = Math.ceil(length / step)
  const parents = new Int8Array(sections * bands)
  let prev = new Float32Array(bands), next = new Float32Array(bands)
  for (let i=0; i<sections; i++) {
    const along = i*step
    for (let k=0; k<bands; k++) {
      const depth=(k+1)*step
      const a=4*(vertical ? depth*width+along : along*width+depth), b=a+4*period*stride
      const error=Math.abs(data[a]!-data[b]!)+Math.abs(data[a+1]!-data[b+1]!)+Math.abs(data[a+2]!-data[b+2]!)
      let best=k
      if (k>0 && prev[k-1]! < prev[best]!) best=k-1
      if (k+1<bands && prev[k+1]! < prev[best]!) best=k+1
      next[k]=error+prev[best]!
      parents[i*bands+k]=best-k
    }
    const swap=next; next=prev; prev=swap
  }
  let k=prev.indexOf(Math.min(...prev))
  for(let i=sections-1;i>=0;i--) {
    const last=(k+1)*step
    const parent=k+parents[i*bands+k]!
    for(let along=i*step;along<Math.min(length,(i+1)*step);along++) {
      const cut=last+(parent-k)*((i+1)*step-along)
      for(let depth=0;depth<cut+2;depth++) {
        const a=4*(vertical?depth*width+along:along*width+depth), b=a+4*period*stride
        const t=Math.max(0,Math.min(1,(cut+2-depth)/4))
        for(let ch=0;ch<3;ch++) data[a+ch]=data[a+ch]!+t*(data[b+ch]!-data[a+ch]!)
      }
    }
    k=parent
  }
}
