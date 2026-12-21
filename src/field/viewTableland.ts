import { tablelandHeights } from './tableland.ts'
import type { VModel } from './viewRead.ts'
import { P } from '../tune/params.ts'

/** 층 그림의 촘촘함: 한 칸에 이만큼의 화소 (벼랑 줄이 또렷하게 · 판마다 한 번만 굽는다) */
const RES = 4, TIERS = 3
const tier = (h: number): number => Math.min(TIERS, Math.floor(h/P.field.reliefStep))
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
    layer.width = cols*RES; layer.height = rows*RES
    const g = layer.getContext('2d')!, image = g.createImageData(layer.width,layer.height)
    const sample = (x: number,y: number) => {
      x = Math.max(0,Math.min(cols-1,x)); y = Math.max(0,Math.min(rows-1,y))
      const i = Math.floor(x), j = Math.floor(y), k = Math.min(cols-1,i+1), l = Math.min(rows-1,j+1)
      return ((1-x+i)*heights[i*rows+j]! + (x-i)*heights[k*rows+j]!)*(1-y+j) +
        ((1-x+i)*heights[i*rows+l]! + (x-i)*heights[k*rows+l]!)*(y-j)
    }
    for (let y = 0; y < layer.height; y++) for (let x = 0; x < layer.width; x++) {
      const u = (x+.5)/RES-.5, v = (y+.5)/RES-.5, h = sample(u,v)
      const dx = (sample(u+1,v)-sample(u-1,v))*.059, dy = (sample(u,v+1)-sample(u,v-1))*.059
      const light = (.60*dx+.58*dy+.55)/Math.sqrt(1+dx*dx+dy*dy)-.55
      const occlusion = Math.max(0,sample(u-5,v-4)-h-38)/310
      const tone = light - Math.log1p(occlusion)*.28
      const i = 4*(y*layer.width+x), sun = tone > 0
      image.data[i] = sun ? 231 : 48; image.data[i+1] = sun ? 219 : 52; image.data[i+2] = sun ? 183 : 60
      image.data[i+3] = (sun ? 145 : 174)*Math.abs(tone)/(.64+Math.abs(tone))*P.field.reliefShadePermille/1000
      // 층 (12-21 형 「높은 곳과 낮은 곳 구분이 안 됨 · 높이도 비현실적으로 낮음」): 높이를 reliefStep 마다 끊어
      // 높은 층의 아래쪽(화면 아래) 가장자리에 벼랑 면을 세우고 · 위 가장자리에 밝은 테 · 층마다 빛을 한 단씩 올린다.
      // 맨 위 층의 문턱(3단)은 판정의 높은 터(G_HIGH)와 같다 — 그림의 맨 위 층 = 규칙이 걸리는 땅.
      const F = P.field, t = tier(h)
      let wall = 0, depth = 0
      for (let d = 1; d <= F.reliefFaceCells*TIERS*RES; d++) {
        const up = tier(sample(u, v-d/RES)) - t
        if (up > 0 && d <= up*F.reliefFaceCells*RES) { wall = up; depth = d/(up*F.reliefFaceCells*RES); break }
      }
      const put = (r: number, g2: number, b: number, a: number): void => {
        const k = a/255, o = image.data[i+3]!/255, out = k + o*(1-k)
        image.data[i] = (r*k + image.data[i]!*o*(1-k))/out; image.data[i+1] = (g2*k + image.data[i+1]!*o*(1-k))/out
        image.data[i+2] = (b*k + image.data[i+2]!*o*(1-k))/out; image.data[i+3] = out*255
      }
      if (wall > 0) {
        // 벼랑 면: 위는 밝은 흙 · 아래로 갈수록 어둡게 · 세로 결(기둥마다 조금 다르게)
        const streak = ((x*2654435761)>>>0)%100/100
        put(92-46*depth+18*streak, 70-34*depth+12*streak, 46-22*depth+8*streak, F.reliefFaceAlpha)
      } else {
        if (t > 0) put(244, 232, 190, F.reliefTierLightAlpha*t); else put(34, 40, 30, F.reliefLowDarkAlpha)
        // 테: 바로 아래가 낮은 층이면 밝은 줄 (벼랑 머리)
        if (tier(sample(u, v+1.5/RES)) < t) put(250, 240, 204, F.reliefRimAlpha)
        // 옆·위 가장자리: 층이 바뀌는 곳에 가는 어두운 줄
        else if (tier(sample(u-1/RES, v)) !== t || tier(sample(u+1/RES, v)) !== t || tier(sample(u, v-1/RES)) > t) put(40, 34, 26, F.reliefEdgeAlpha)
      }
    }
    g.putImageData(image,0,0); relief.set(heights,layer)
  }
  ctx.drawImage(layer,0,0,cols*cell,rows*cell)
}
