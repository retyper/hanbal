import { tablelandHeights } from './tableland.ts'
import type { VModel } from './viewRead.ts'

const relief = new WeakMap<Uint16Array, HTMLCanvasElement>()
// One light source across the entire valley. The grass painting under the translucent
// light retains its native grain even at close zoom.
export function drawTableland(ctx: CanvasRenderingContext2D, map: VModel, cell: number): void {
  const heights = map.elevations ?? (map.tableland === undefined ? undefined : tablelandHeights(map.cells,map.mapW,map.tableland))
  if (!heights) return
  const rows = map.mapW, cols = map.mapU
  let layer = relief.get(heights)
  if (!layer) {
    layer = document.createElement('canvas')
    layer.width = cols*3; layer.height = rows*3
    const g = layer.getContext('2d')!, image = g.createImageData(layer.width,layer.height)
    const sample = (x: number,y: number) => {
      x = Math.max(0,Math.min(cols-1,x)); y = Math.max(0,Math.min(rows-1,y))
      const i = Math.floor(x), j = Math.floor(y), k = Math.min(cols-1,i+1), l = Math.min(rows-1,j+1)
      return ((1-x+i)*heights[i*rows+j]! + (x-i)*heights[k*rows+j]!)*(1-y+j) +
        ((1-x+i)*heights[i*rows+l]! + (x-i)*heights[k*rows+l]!)*(y-j)
    }
    for (let y = 0; y < layer.height; y++) for (let x = 0; x < layer.width; x++) {
      const u = (x+.5)/3-.5, v = (y+.5)/3-.5, h = sample(u,v)
      const dx = (sample(u+1,v)-sample(u-1,v))*.059, dy = (sample(u,v+1)-sample(u,v-1))*.059
      const light = (.60*dx+.58*dy+.55)/Math.sqrt(1+dx*dx+dy*dy)-.55
      const occlusion = Math.max(0,sample(u-5,v-4)-h-38)/310
      const tone = light - Math.log1p(occlusion)*.28
      const i = 4*(y*layer.width+x), sun = tone > 0
      image.data[i] = sun ? 231 : 48; image.data[i+1] = sun ? 219 : 52; image.data[i+2] = sun ? 183 : 60
      image.data[i+3] = (sun ? 145 : 174)*Math.abs(tone)/(.64+Math.abs(tone))
    }
    g.putImageData(image,0,0); relief.set(heights,layer)
  }
  ctx.drawImage(layer,0,0,cols*cell,rows*cell)
}
