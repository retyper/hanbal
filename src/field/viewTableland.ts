import { tablelandHeights } from './tableland.ts'
import type { VModel } from './viewRead.ts'
import { P } from '../tune/params.ts'

/** 층 그림의 촘촘함: 한 칸에 이만큼의 화소 (벼랑 줄이 또렷하게 · 판마다 한 번만 굽는다) */
const RES = 6, TIERS = 3
const tier = (h: number): number => Math.max(0, Math.min(TIERS, Math.floor(h/P.field.reliefStep)))
/** 자리마다 정해진 잔물결 (−1~1 · 판 상태와 상관없는 그림용) — 층 금이 자로 그은 듯 곧지 않게 */
const lattice = (x: number, y: number): number => { const n = Math.imul(x*374761393 + y*668265263, 1274126177); return ((n ^ (n >>> 15)) >>> 0)/2147483648 - 1 }
const ripple = (x: number, y: number): number => {
  const i = Math.floor(x), j = Math.floor(y), a = x-i, b = y-j, p = a*a*(3-2*a), q = b*b*(3-2*b)
  return (lattice(i,j)*(1-p)+lattice(i+1,j)*p)*(1-q)+(lattice(i,j+1)*(1-p)+lattice(i+1,j+1)*p)*q
}
const relief = new WeakMap<Uint16Array, HTMLCanvasElement>()

/**
 * 층 (12-21 형 「높은 곳과 낮은 곳 구분이 안 됨 · 높이도 비현실적으로 낮음」): 높이를 reliefStep 마다 끊어 높은 층의 아래쪽에
 * 벼랑 면을 세우고, 옆에는 흙 둔덕을 두고, 층마다 빛을 한 단씩 올린다. 맨 위 층의 문턱(3단)은 판정의 높은 터(G_HIGH)와 같다.
 * 층을 가르는 금은 비탈을 따라 reliefWanderCells 칸까지 구불거린다 — 고르게 오르는 비탈에서 금이 자로 그은 듯 곧게 서서
 * 화면에 세로 막대가 선 것처럼 보였다 (12-26 비평 23). 평평한 데서는 0 이라 없는 섬이 생기지 않는다.
 */
function bake(heights: Uint16Array, cols: number, rows: number): HTMLCanvasElement {
  const F = P.field, W = cols*RES, H = rows*RES
  const layer = document.createElement('canvas'); layer.width = W; layer.height = H
  const g = layer.getContext('2d')!, image = g.createImageData(W,H), px = image.data
  const sample = (x: number,y: number) => {
    x = Math.max(0,Math.min(cols-1,x)); y = Math.max(0,Math.min(rows-1,y))
    const i = Math.floor(x), j = Math.floor(y), k = Math.min(cols-1,i+1), l = Math.min(rows-1,j+1)
    return ((1-x+i)*heights[i*rows+j]! + (x-i)*heights[k*rows+j]!)*(1-y+j) +
      ((1-x+i)*heights[i*rows+l]! + (x-i)*heights[k*rows+l]!)*(y-j)
  }
  // 한 번에 재어 두고 이웃을 되읽는다: 화소마다의 높이 · 층
  const high = new Float32Array(W*H), gradX = new Float32Array(W*H), gradY = new Float32Array(W*H), steps = new Uint8Array(W*H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) high[y*W+x] = sample((x+.5)/RES-.5,(y+.5)/RES-.5)
  const highAt = (x: number, y: number): number => high[Math.max(0,Math.min(H-1,y))*W + Math.max(0,Math.min(W-1,x))]!
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y*W+x, dx = gradX[i] = highAt(x+RES,y)-highAt(x-RES,y), dy = gradY[i] = highAt(x,y+RES)-highAt(x,y-RES)
    const pitch = Math.sqrt(dx*dx+dy*dy)/2, reach = pitch*F.reliefWanderCells, u = x/RES, v = y/RES, h = high[i]!
    // 문턱에서 먼 화소는 구불거려도 층이 안 바뀐다 — 물결을 재지 않는다
    steps[i] = pitch < 1 || tier(h-reach) === tier(h+reach) ? tier(h) : tier(h + reach*(.62*ripple(u/6.5,v/6.5)+.26*ripple(u/2.1+9,v/2.1+5)+.12*ripple(u/.7+3,v/.7+7)))
  }
  const stepAt = (x: number, y: number): number => steps[Math.max(0,Math.min(H-1,y))*W + Math.max(0,Math.min(W-1,x))]!
  let at = 0
  const put = (r: number, g2: number, b: number, a: number): void => {
    const k = Math.min(1,a/255), o = px[at+3]!/255, out = k + o*(1-k)
    if (out <= 0) return
    px[at] = (r*k + px[at]!*o*(1-k))/out; px[at+1] = (g2*k + px[at+1]!*o*(1-k))/out
    px[at+2] = (b*k + px[at+2]!*o*(1-k))/out; px[at+3] = out*255
  }
  // 화소마다 「위로 가장 가까운 더 높은 층」까지의 거리 — 줄을 내려오며 층마다 마지막 자리를 적어 두면 되짚어 찾지 않아도 된다
  const lastRow = Array.from({ length: TIERS+1 }, () => new Int32Array(W).fill(-1e6))
  const faceRows = F.reliefFaceCells*RES, shadowRows = F.reliefFootCells*RES, bankCols = Math.round(F.reliefBankCells*RES)
  // 옆으로 가장 가까운 더 높은 층까지의 칸 (왼쪽은 음수 · 없으면 0) — 줄마다 두 번 훑는다
  const side = new Int16Array(W), lastCol = new Int32Array(TIERS+1)
  const scanSides = (y: number): void => {
    side.fill(0)
    for (const dir of [1,-1]) {
      lastCol.fill(-1e6)
      for (let n = 0; n < W; n++) {
        const x = dir === 1 ? n : W-1-n, t = steps[y*W+x]!
        lastCol[t] = n
        for (let k = t+1; k <= TIERS; k++) { const d = n-lastCol[k]!; if (d <= bankCols && (side[x] === 0 || d < Math.abs(side[x]!))) side[x] = -dir*d }
      }
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (x === 0) scanSides(y)
    at = 4*(y*W+x)
    const h = high[y*W+x]!, t = steps[y*W+x]!
    lastRow[t]![x] = y
    const dx = gradX[y*W+x]!*.059, dy = gradY[y*W+x]!*.059
    const light = (.60*dx+.58*dy+.55)/Math.sqrt(1+dx*dx+dy*dy)-.55
    const occlusion = Math.max(0,highAt(x-5*RES,y-4*RES)-h-38)/310
    const tone = light - Math.log1p(occlusion)*.28, sun = tone > 0
    px[at] = sun ? 231 : 48; px[at+1] = sun ? 219 : 52; px[at+2] = sun ? 183 : 60
    px[at+3] = (sun ? 145 : 174)*Math.abs(tone)/(.64+Math.abs(tone))*F.reliefShadePermille/1000
    let up = 0, row = -1e6
    for (let k = t+1; k <= TIERS; k++) if (lastRow[k]![x]! > row) { row = lastRow[k]![x]!; up = k-t }
    const d = y-row, tall = up*faceRows, grain = (lattice(x,y)+1)/2
    // 벼랑 머리의 풀은 들쭉날쭉 드리운다 — 그 아래부터 흙이 드러난다
    const lip = up > 0 ? RES*(.16+.2*(ripple(x/3.1,row/9)+1)/2+.1*grain) : 0
    if (up > 0 && d <= tall && d > lip) {
      const depth = (d-lip)/Math.max(1,tall-lip), vein = ripple(x/2.6,y/11), band = ripple(x/19,y/2.4)
      const tint = 1-.5*depth+.13*vein+.1*band-(d < lip+1.6 ? .3 : 0)
      put(112*tint, 86*tint, 57*tint, F.reliefFaceAlpha)
      continue
    }
    if (t > 0) put(244, 232, 190, F.reliefTierLightAlpha*t); else put(34, 40, 30, F.reliefLowDarkAlpha)
    if (up > 0 && d > tall && d <= tall+shadowRows) put(22, 24, 16, F.reliefFootAlpha*(1-(d-tall)/shadowRows)) // 벼랑 발치의 그늘
    if (stepAt(x,y+1) < t || (up > 0 && d <= lip)) { put(250, 240, 204, F.reliefRimAlpha*(.35+.65*grain)); continue }
    // 옆 가장자리: 낮은 쪽에 비스듬한 흙 둔덕 — 왼쪽을 보는 면은 해를 받고 오른쪽을 보는 면은 그늘진다 (빛은 왼쪽 위에서)
    const to = side[x]!
    if (to !== 0) {
      const near = (1-(Math.abs(to)-1)/bankCols)*(.6+.4*grain)
      if (to > 0) put(142, 116, 76, F.reliefEdgeAlpha*near); else put(44, 38, 28, F.reliefEdgeAlpha*1.25*near)
    }
  }
  g.putImageData(image,0,0)
  return layer
}

// One light source across the entire valley. The grass painting under the translucent
// light retains its native grain even at close zoom.
export function drawTableland(ctx: CanvasRenderingContext2D, map: VModel, cell: number): void {
  const heights = map.elevations ?? (map.tableland === undefined ? undefined : tablelandHeights(map.cells,map.mapW,map.tableland))
  if (!heights) return
  const rows = map.mapW, cols = map.mapU
  let layer = relief.get(heights)
  if (!layer) { layer = bake(heights,cols,rows); relief.set(heights,layer) }
  ctx.drawImage(layer,0,0,cols*cell,rows*cell)
}
