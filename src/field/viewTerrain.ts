import { drawTableland } from './viewTableland.ts'
/**
 * 바닥 종류 그리기: cells(0 평지 · 1 얕은 물 · 2 깊은 물 · 3 막힘 · 4 높은 터 · 5 숲)를 맵마다 한 번 작은 캔버스에 칠해 두고 늘려 그린다.
 * 높은 터는 밝게 + 아래·옆 가장자리에 층진 그늘(계단 모양 · 부드러운 그러데이션은 폰에서 깨져 쓰지 않는다)로 「높다」가 읽히게.
 * 물은 가장자리에 옅은 물가 띠. 그리는 쪽 전용 · 맵 배열을 읽기만 한다.
 */
import { riverFortImage, type Art } from './viewArt.ts'
import { P } from '../tune/params.ts'
import { elevationAt } from './bowRange.ts'
import type { VModel } from './viewRead.ts'

const PX_PER_CELL = 8
const WATER_SHALLOW = 'rgba(78,138,128,0.6)'
const WATER_DEEP = 'rgba(34,84,96,0.86)'
/** 여름 장마의 불어난 흙탕물 */
const WATER_FLOOD = 'rgba(124,98,60,0.88)'
const WATER_EDGE = 'rgba(214,236,226,0.45)'
const SHADE = 'rgba(30,22,10,0.26)'
const HIGH_SOIL = 'rgba(105,96,71,.10)'
/** 낮은 언덕의 그늘 (들판 섞임 · 흐리기 전) */
const CLIFF_LOW = ['rgba(30,22,10,0.34)', 'rgba(30,22,10,0.2)', 'rgba(30,22,10,0.1)', 'rgba(30,22,10,0.04)'] as const
const HILL_FOOT = 'rgba(38,28,12,0.2)'
/** 성 앞 외딴 언덕의 발치 그늘 [크기, 아래로 내린 칸] */
const HILL_STEPS = [[1.08, 1.6], [1.02, 1], [.97, .5]] as const
const CLIFF = ['rgba(30,22,10,0.6)', 'rgba(30,22,10,0.4)', 'rgba(30,22,10,0.22)', 'rgba(30,22,10,0.1)'] as const
const SHALLOW = 1, DEEP = 2, BLOCK = 3, HIGH = 4, WOOD = 5, MUD = 6, ICE = 7, FORD = 8, RIVER = 9
/** 여울: 모래 바닥이 비치는 얕은 물 */
const WATER_FORD = 'rgba(128,182,168,0.55)'
/** 봄 개울가 진흙 · 겨울 언 개울 */
const MUD_FILL = 'rgba(92,64,34,0.5)', ICE_FILL = 'rgba(214,232,242,0.85)', ICE_EDGE = 'rgba(255,255,255,0.7)'
/** 숲 칸: 짙은 풀빛 그늘 (나무 소품이 그 위에 선다) */
const WOOD_FILL = 'rgba(28,50,20,0.62)'

/** 칸 배열마다 한 번 칠해 둔다. 칸 내용이나 부서진 조각이 바뀌면(목책이 깨지면) 서명이 달라져 다시 칠한다 */
const cache = new WeakMap<Readonly<Uint8Array>, { sig: string; cv: HTMLCanvasElement | null }>()
function signature(m: VModel): string {
  let sum = 0
  for (let i = 0; i < m.cells.length; i++) sum = (sum * 31 + m.cells[i]! + 1) % 1000003
  return sum + ':' + m.pieces.map(p => (p.hp > 0 ? 1 : 0)).join('')
}

/** 평지뿐인 맵인가 (칠할 것이 없다) */
export function isPlain(cells: Readonly<Uint8Array>): boolean {
  for (let i = 0; i < cells.length; i++) if (cells[i] !== 0) return false
  return true
}

function paint(m: VModel, soft = false, paintedCoast = false): HTMLCanvasElement {
  const U = m.mapU, W = m.mapW, S = PX_PER_CELL
  const cv = document.createElement('canvas')
  cv.width = U * S; cv.height = W * S
  const c = cv.getContext('2d') as CanvasRenderingContext2D
  // 들판(섞임)은 언덕을 칸이 아니라 모양(hills)으로 따로 그린다 (hillLayer) — 여기서는 높은 터 칸을 평지로 친다
  // 여름 장마의 불은 개울도 칸이 아니라 매끈한 모양으로 따로 그린다 (floodLayer)
  const flood = soft && m.monsoon && !m.shore
  const hasFace = m.elevations !== undefined || m.hills.length > 0 || m.seasonalFort?.earth || m.seasonalFort?.hill
  // 철 강(seasonalRiver)은 drawSeasonRiver 가 굽이치는 둑으로 따로 그린다 — 여기서 칸대로 칠하면 그 밑에 자로 자른 띠가 비친다
  const ownRiver = m.seasonalRiver !== undefined
  const cells = hasFace || flood || ownRiver ? m.cells.map(g => (g === HIGH && hasFace) || ((g === SHALLOW || g === FORD) && flood) || ((g === RIVER || g === FORD) && ownRiver) ? 0 : g) : m.cells
  const coastSide = paintedCoast ? m.shore?.side : undefined
  const at = (cu: number, cv2: number): number => cu < 0 || cv2 < 0 || cu >= U || cv2 >= W ? -1 : cells[cu * W + cv2]!
  for (let cu = 0; cu < U; cu++) for (let v = 0; v < W; v++) {
    const g = cells[cu * W + v]!
    if (g === 0) continue
    const beach = coastSide !== undefined && (coastSide === 0 ? cu < U/2 : cu > U/2)
    if (beach && g === DEEP && !m.pieces.some(p => p.kind==='moat' && cu>=p.u0 && cu<p.u1 && v>=p.v0 && v<p.v1)) continue
    const x = cu * S, y = v * S
    if (g === SHALLOW || g === DEEP || g === FORD || g === RIVER) {
      const trench=g===DEEP&&m.pieces.some(p=>p.kind==='moat'&&p.hp>0&&cu>=p.u0&&cu<p.u1&&v>=p.v0&&v<p.v1)
      if (beach && g === SHALLOW) {
        // The art follows the surface waterline. This wash shows where units can wade.
        c.fillStyle = P.field.coastShallowsTint
        c.fillRect(x, y, S, S)
        const out = coastSide === 0 ? -1 : 1
        if (at(cu + out, v) === DEEP) {
          c.fillStyle = P.field.coastDepthEdge
          c.fillRect(x + (out > 0 ? S - 2 : 0), y, 2, S)
        }
        continue
      }
      c.fillStyle = trench?'rgba(43,59,49,0.9)':g === DEEP || g === RIVER ? WATER_DEEP : g === FORD ? WATER_FORD : m.monsoon ? WATER_FLOOD : WATER_SHALLOW
      c.fillRect(x, y, S, S)
      if (g === FORD) {
        c.fillStyle = 'rgba(218,213,166,0.18)'
        c.fillRect(x + ((cu + v) % 3), y + 2, S - 3, 1)
        c.fillStyle = 'rgba(224,244,234,0.22)'
        c.fillRect(x + ((cu * 3 + v) % 4), y + 5, S - 4, 1)
      }
      const wet = (a: number): boolean => a === SHALLOW || a === DEEP || a === FORD || a === RIVER
      const edge=trench?'rgba(91,61,31,0.95)':WATER_EDGE
      if (!wet(at(cu, v + 1))) { c.fillStyle = edge; c.fillRect(x, y + S - 2, S, 2) }
      if (!wet(at(cu, v - 1))) { c.fillStyle = edge; c.fillRect(x, y, S, 2) }
      if (!wet(at(cu - 1, v))) { c.fillStyle = edge; c.fillRect(x, y, 2, S) }
      if (!wet(at(cu + 1, v))) { c.fillStyle = edge; c.fillRect(x + S - 2, y, 2, S) }
    } else if (g === BLOCK) {
      // 막힌 칸(목책 밑 · 바위): 검게 메우지 않고 오른쪽 반 칸에 옅은 그늘만 (위에 선 말뚝이 주인공)
      c.fillStyle = SHADE; c.fillRect(x + S / 2, y, S / 2, S)
    } else if (g === MUD) {
      const tidal = beach && m.shore?.kind === 'mudflat'
      c.fillStyle = tidal ? P.field.coastMudTint : MUD_FILL
      c.fillRect(x, y, S, S)
      if (tidal && (cu + v * 3) % 4 === 0) {
        c.fillStyle = P.field.coastMudRill
        c.fillRect(x + 1, y + 2 + (v % 3), S - 2, 2)
      }
    } else if (g === ICE) {
      c.fillStyle = ICE_FILL; c.fillRect(x, y, S, S)
      if (at(cu - 1, v) !== ICE) { c.fillStyle = ICE_EDGE; c.fillRect(x, y, 2, S) }
      if (at(cu + 1, v) !== ICE) { c.fillStyle = ICE_EDGE; c.fillRect(x + S - 2, y, 2, S) }
    } else if (g === WOOD) {
      c.fillStyle = WOOD_FILL; c.fillRect(x, y, S, S)
    } else if (g === HIGH) {
      c.fillStyle = HIGH_SOIL; c.fillRect(x, y, S, S)
    }
  }
  // 높은 터의 그늘: 아래(v+) 가장자리와 앞(u 작은 쪽) 가장자리에 세 겹
  for (let cu = 0; cu < U; cu++) for (let v = 0; v < W; v++) {
    if (cells[cu * W + v] === HIGH) continue
    for (let n = 0; n < CLIFF.length; n++) {
      if (at(cu, v - 1 - n) === HIGH && at(cu, v - n) !== HIGH) { c.fillStyle = (soft ? CLIFF_LOW : CLIFF)[n]!; c.fillRect(cu * S, v * S, S, S) }
    }
    for (let n = 0; n < CLIFF.length; n++) {
      if (at(cu + 1 + n, v) === HIGH && at(cu + n, v) !== HIGH) { c.fillStyle = (soft ? CLIFF_LOW : CLIFF)[n]!; c.fillRect(cu * S, v * S, S, S) }
    }
  }
  return cv
}

/** 맵 바닥 종류를 판 px 크기(worldW × worldH)로 늘려 그린다 */
export function drawTerrain(ctx: CanvasRenderingContext2D, m: VModel, worldW: number, worldH: number, art: Art): void {
  const coast = !!(m.shore && riverFortImage(art,'shore'))
  const sig = signature(m) + (coast ? ':coast' : '')
  let e = cache.get(m.cells)
  const soft = m.deco.length > 0 || m.hills.length > 0
  if (e === undefined || e.sig !== sig) {
    // 들판(섞임): 판 위아래로 EDGE_ROWS 줄씩 넓힌 칸으로 굽는다 — 개울이 판 끝에서 네모로 잘리지 않고 판 밖 여백으로 흘러 나간다
    const x = soft ? extendTerrain(m) : m
    e = { sig, cv: isPlain(m.cells) ? null : soft ? floodLayer(soften(paint(x, true, coast)), x) : paint(m, false, coast) }
    cache.set(m.cells, e)
  }
  if (e.cv === null) return
  if (soft) { const pad = worldH / m.mapW * EDGE_ROWS; ctx.drawImage(e.cv, 0, -pad, worldW, worldH + 2 * pad) } else ctx.drawImage(e.cv, 0, 0, worldW, worldH)
  drawHills(ctx, m, art, worldH / m.mapW)
}

/**
 * 들판(섞임)의 바닥은 비스듬한 개울·둥근 언덕·숲이라 칸 계단이 그대로 보인다 — 칠해 둔 작은 캔버스를 한 번 흐려 가장자리를 둥글린다
 * (맵마다 한 번 · 움직이는 필터가 아니다 · filter 를 모르는 브라우저는 계단 그대로)
 */
const SOFT_PX = 3
function soften(src: HTMLCanvasElement): HTMLCanvasElement {
  const cv = document.createElement('canvas')
  cv.width = src.width; cv.height = src.height
  const c = cv.getContext('2d') as CanvasRenderingContext2D
  c.filter = `blur(${SOFT_PX}px)`
  c.drawImage(src, 0, 0)
  c.filter = 'none'
  return cv
}

// The long ridge and broad knoll each have their own native painting. Match its
// crest and grass apron to the same footprint that defines movement and bow range.
function drawHills(ctx: CanvasRenderingContext2D, map: VModel, art: Art, cell: number): void {
  if (map.elevations || map.tableland !== undefined) {
    drawTableland(ctx,map,cell)
    return
  }
  for (const hill of map.hills) {
    // Paint the smaller spur first so its edge does not cut across the main crest.
    for (let i = hill.lobes.length - 1; i >= 0; i--) {
      const lobe = hill.lobes[i]!
      const image = riverFortImage(art, lobe.ru < lobe.rv ? 'upland-long' : 'upland-wide')
      if (!image) continue
      const width = (lobe.ru + 2) * 2 * cell, height = (lobe.rv + 2) * 2 * cell
      const x = lobe.u * cell - width / 2, y = lobe.v * cell - height / 2
      ctx.save()
      if (map.seasonalFort) { // 성 앞의 외딴 언덕은 작아서 능선 그림만으로는 안 읽힌다. 아래쪽에 층진 그늘을 깐다
        ctx.fillStyle = HILL_FOOT
        for (const [k, drop] of HILL_STEPS) {
          ctx.beginPath(); ctx.ellipse(lobe.u * cell, (lobe.v + drop) * cell, lobe.ru * k * cell, lobe.rv * k * cell, 0, 0, Math.PI * 2); ctx.fill()
        }
        ctx.drawImage(image, x, y, width, height)
      }
      // Let the meadow grain continue through the summit; the ridgeline supplies the relief.
      ctx.globalAlpha = .58
      ctx.drawImage(image, x, y, width, height)
      ctx.globalAlpha = .55
      ctx.globalCompositeOperation = 'luminosity'
      ctx.drawImage(image, x, y, width, height)
      ctx.restore()
    }
  }
}

/**
 * 여름 장마의 불은 개울 (흐린 바닥 위에 얹어 또렷하게) — 줄마다 물 칸 덩이의 왼·오른 끝을 이어 매끈한 둘레(칸 계단 없음)로:
 * 밖에 옅은 둑 턱 → 짙은 흙탕 올리브 물 → 가운데 잿빛 푸른 물빛 띠(흐리게) → 짙은 젖은 물가 테. 여울로 넘어가는 자리에 흰 거품.
 * 흐르는 물결은 viewSeason drawFlood 가 매 장 움직여 그린다. 맵마다 한 번 굽는다
 */
const FLOOD_FORD = 'rgba(176,160,112,0.6)', FLOOD_LIP = 'rgba(206,186,134,0.6)', FLOOD_WATER = 'rgba(70,64,40,0.96)', FLOOD_SHEEN = 'rgba(132,152,160,0.5)', FLOOD_RIM = 'rgba(26,20,10,0.85)', FLOOD_FOAM = 'rgba(255,252,240,0.9)'
/** 점 줄을 두 번 깎아 둥글린다 (Chaikin · 끝점은 그대로) */
function chaikin(pts: readonly [number, number][]): [number, number][] {
  let p = pts.slice() as [number, number][]
  for (let it = 0; it < 2; it++) {
    if (p.length < 3) break
    const q: [number, number][] = [p[0]!]
    for (let i = 0; i < p.length - 1; i++) { const a = p[i]!, b = p[i + 1]!; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]) }
    q.push(p[p.length - 1]!); p = q
  }
  return p
}
function floodLayer(base: HTMLCanvasElement, m: VModel): HTMLCanvasElement {
  if (!m.monsoon) return base
  const S = PX_PER_CELL, U = m.mapU, W = m.mapW
  const c = base.getContext('2d') as CanvasRenderingContext2D
  const at = (cu: number, v: number): number => cu < 0 || v < 0 || cu >= U || v >= W ? -1 : m.cells[cu * W + v]!
  const flowing = (g: number): boolean => g === SHALLOW || g === FORD
  // 줄마다 물 덩이 (여울을 포함한 가장 긴 이어진 물 칸) · 물이 없으면 null
  const rows: ({ l: number; r: number } | null)[] = []
  for (let v = 0; v < W; v++) {
    let best: { l: number; r: number } | null = null
    for (let cu = 0; cu < U; cu++) {
      if (!flowing(at(cu, v))) continue
      let e = cu
      while (flowing(at(e + 1, v))) e++
      if (best === null || e - cu > best.r - best.l - 1) best = { l: cu, r: e + 1 }
      cu = e
    }
    rows.push(best)
  }
  // 이어진 줄 묶음마다 매끈한 둘레 하나
  const shapes: { left: [number, number][]; right: [number, number][] }[] = []
  for (let v = 0; v < W; v++) {
    if (rows[v] === null) continue
    let e = v
    while (e + 1 < W && rows[e + 1] !== null) e++
    const left: [number, number][] = [], right: [number, number][] = []
    left.push([rows[v]!.l, v]); right.push([rows[v]!.r, v])
    for (let k = v; k <= e; k++) { left.push([rows[k]!.l, k + 0.5]); right.push([rows[k]!.r, k + 0.5]) }
    left.push([rows[e]!.l, e + 1]); right.push([rows[e]!.r, e + 1])
    shapes.push({ left: chaikin(left), right: chaikin(right) })
    v = e
  }
  const outline = (sh: { left: [number, number][]; right: [number, number][] }, k: number): void => {
    // k: 가운데로 줄이는 몫 (0 = 둘레 그대로 · 0.7 = 가운데 30% 띠)
    c.beginPath()
    sh.left.forEach(([u, v], i) => { const r = sh.right[Math.min(i, sh.right.length - 1)]!, mid = (u + r[0]) / 2, x = (u + (mid - u) * k) * S; if (i === 0) c.moveTo(x, v * S); else c.lineTo(x, v * S) })
    for (let i = sh.right.length - 1; i >= 0; i--) { const [u, v] = sh.right[i]!, l = sh.left[Math.min(i, sh.left.length - 1)]!, mid = (u + l[0]) / 2; c.lineTo((u + (mid - u) * k) * S, v * S) }
    c.closePath()
  }
  c.lineJoin = 'round'
  for (const sh of shapes) { outline(sh, 0); c.strokeStyle = FLOOD_LIP; c.lineWidth = 4; c.stroke() }
  for (const sh of shapes) { outline(sh, 0); c.fillStyle = FLOOD_WATER; c.fill() }
  c.filter = 'blur(2px)'
  for (const sh of shapes) { outline(sh, 0.62); c.fillStyle = FLOOD_SHEEN; c.fill() }
  c.filter = 'none'
  // 여울 줄: 물 안에서 옅고 얕은 물빛 (둘레 안으로만)
  const fordRow = (v: number): boolean => { const r = rows[v]; return r !== null && r !== undefined && at(r.l + ((r.r - r.l) >> 1), v) === FORD }
  for (const sh of shapes) {
    c.save(); outline(sh, 0); c.clip()
    c.fillStyle = FLOOD_FORD
    for (let v = 0; v < W; v++) if (fordRow(v)) c.fillRect(0, v * S, U * S, S)
    c.restore()
  }
  for (const sh of shapes) { outline(sh, 0); c.strokeStyle = FLOOD_RIM; c.lineWidth = 1.5; c.stroke() }
  // 여울 거품: 불은 물이 여울 줄과 만나는 변을 따라 (물살이 얕은 데로 넘어가며 이는 거품)
  const hsh = (a: number, b: number): number => { let x = Math.imul(a * 73856093 ^ b * 19349663, 0x45d9f3b); x ^= x >>> 15; return (x >>> 0) % 997 }
  c.fillStyle = FLOOD_FOAM
  c.beginPath()
  for (let v = 0; v < W; v++) {
    const row = rows[v]
    if (row === null || row === undefined) continue
    for (const dv of [-1, 1]) {
      if (v + dv < 0 || v + dv >= W || fordRow(v) || !fordRow(v + dv)) continue
      const y = (dv < 0 ? v : v + 1) * S
      for (let x = row.l * S + 1; x < row.r * S - 1; x += 2.2) { const j = hsh(Math.round(x), v + dv), r = 0.9 + (j % 3) * 0.45; c.moveTo(x + r, y + (j % 3) - 1); c.arc(x, y + (j % 3) - 1, r, 0, Math.PI * 2) }
    }
  }
  c.fill()
  return base
}

/** 판 밖으로 넓히는 줄 수 (위·아래 각각) */
const EDGE_ROWS = 40
/** 물 같은 바닥 (판 밖으로 이어 그린다) */
const WETS: ReadonlySet<number> = new Set([SHALLOW, DEEP, MUD, ICE, FORD, RIVER])
/**
 * 판 위아래로 EDGE_ROWS 줄씩 넓힌 칸 (그리기 전용) — 끝 줄의 물 칸을 끝 여섯 줄의 기울기대로 비켜 이어 놓는다 · 물 아닌 칸은 평지 ·
 * 언덕 자리도 그만큼 내린다
 */
export function extendTerrain(m: VModel): VModel {
  const U = m.mapU, W = m.mapW, W2 = W + 2 * EDGE_ROWS
  const cells = new Uint8Array(U * W2)
  for (let cu = 0; cu < U; cu++) for (let v = 0; v < W; v++) cells[cu * W2 + v + EDGE_ROWS] = m.cells[cu * W + v]!
  const firstWet = (v: number): number => { for (let cu = 0; cu < U; cu++) if (WETS.has(m.cells[cu * W + v]!)) return cu; return -1 }
  for (const [edge, inner, dir] of [[0, 6, -1], [W - 1, W - 7, 1]] as const) {
    const a = firstWet(edge), b = firstWet(inner)
    if (a < 0) continue
    const slope = m.seasonalFort || b < 0 ? 0 : (a - b) / 6
    for (let k = 1; k <= EDGE_ROWS; k++) {
      const shift = Math.round(slope * k), v2 = EDGE_ROWS + edge + dir * k
      for (let cu = 0; cu < U; cu++) {
        const g = m.cells[cu * W + edge]!, to = cu + shift
        if (!WETS.has(g) || to < 0 || to >= U) continue
        cells[to * W2 + v2] = g === FORD ? SHALLOW : g
      }
    }
  }
  return { ...m, cells, mapW: W2, pieces:m.pieces.map(p=>({...p,v0:p.v0+EDGE_ROWS,v1:p.v1+EDGE_ROWS})), hills: m.hills.map(h => ({ lobes: h.lobes.map(l => ({ ...l, v: l.v + EDGE_ROWS })) })) }
}

const reliefLayers = new WeakMap<Readonly<Uint8Array>, HTMLCanvasElement | null>()
/** Light the same surface used by movement and archery. Cache per battlefield. */
export function drawRelief(ctx: CanvasRenderingContext2D, m: VModel, w: number, h: number): void {
  if (m.elevations) return
  let layer = reliefLayers.get(m.cells)
  if (layer === undefined) {
    layer = null
    if (m.cells.includes(4)) {
      layer = document.createElement('canvas')
      layer.width = m.mapU*2; layer.height = m.mapW*2
      const c = layer.getContext('2d')!, im = c.createImageData(layer.width,layer.height)
      const unit = P.field.unit
      const z = (u:number,v:number) => elevationAt(m.cells,m.mapW,u,v)
      for(let y=0;y<layer.height;y++) for(let x=0;x<layer.width;x++) {
        const u=x*unit/2,v=y*unit/2, i=4*(y*layer.width+x)
        const slope = z(u+unit,v+unit)-z(u-unit,v-unit)
        const color = [58,53,44]
        for(let k=0;k<3;k++) im.data[i+k]=color[k]!
        im.data[i+3]=Math.min(75, Math.abs(slope) * (slope < 0 ? .30 : .08))
      }
      c.putImageData(im,0,0)
    }
    reliefLayers.set(m.cells,layer)
  }
  if (layer) ctx.drawImage(layer,0,0,w,h)
}
