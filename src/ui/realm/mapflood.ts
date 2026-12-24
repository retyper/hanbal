/**
 * 범람 — 장마에 막힌 나루에서 강이 둑을 넘은 물 (mapfx.ts 가 부른다 · 형 12-24 「진창·범람·눈보라가 지도 그 자리에」).
 *
 * 물은 바탕 그림의 강줄기(flood-rivers.ts · tools/bake-flood-rivers.py 가 한 번 뽑아 둔 것)를 따라 눕는다. 나루 곁에서 가장 넓고 위아래로 갈수록 제 폭으로 잦아들며,
 * 양쪽 물가가 따로 울퉁불퉁하다. 물 몸(젖은 흙 · 물거품 테 · 얕은 흙탕물 · 깊은 물길 · 잠긴 덤불)은 작은 그림판 둘(보통 물 · 부푼 물)에 배율마다 한 번 구워 두고,
 * 매 장에는 그 둘을 겹쳐 물이 들락날락하게 하고 물살 줄과 떠내려가는 나무만 긋는다. 판을 읽지 않는다 — 넘겨받은 자리만.
 */
import { P } from '../../tune/params.ts'
import type { RegionId } from '../../realm/types.ts'
import { FLOOD_RIVERS } from './flood-rivers.ts'

type Pt = readonly [number, number]

export interface FloodLine {
  readonly kind: 'flood'
  /** 강줄기 (지도 좌표) */
  readonly pts: readonly Pt[]
  /** 나루터 점의 차례 */
  readonly mid: number
  /** 점마다 강 반 너비 (지도 좌표) */
  readonly hw: readonly number[]
  /** 나루에서 위아래로 물이 닿는 길이 (지도 좌표) — 짧은 길이면 짧게 */
  readonly reach: number
}

/** 이 나루의 강줄기 — 구운 자료가 없으면(새 길) 길을 가로지르는 짧은 물줄기 하나 */
export function floodLine(region: RegionId, edge: string, at: Pt, road: readonly Pt[], W: number, H: number, unit: number): FloodLine {
  // 고을이 빽빽한 데(남부 판의 낙동강)서는 이웃 나루의 물이 겹쳐 땅을 다 덮었다 — 그 길의 길이만큼만 번진다
  const F = P.realmMap.wxFlood
  let roadLen = 0
  for (let i = 1; i < road.length; i++) roadLen += Math.hypot(road[i]![0] - road[i - 1]![0], road[i]![1] - road[i - 1]![1])
  const reach = Math.max(F.reachMin * unit, Math.min(F.reach * unit, roadLen * F.reachRoad))
  const baked = FLOOD_RIVERS[region]?.[edge]
  if (baked !== undefined) return { kind: 'flood', reach, mid: baked[0], pts: baked[1].map(([x, y]) => [x * W, y * H] as const), hw: baked[1].map((q) => q[2] * unit) }
  const a = road[0]!, b = road[road.length - 1]!
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L
  const pts = [-4, -2.6, -1.3, 0, 1.3, 2.6, 4].map((s, i) => [at[0] + (nx * s + ny * Math.sin(i * 1.9) * 0.5) * unit, at[1] + (ny * s - nx * Math.sin(i * 1.9) * 0.5) * unit] as const)
  return { kind: 'flood', reach, mid: 3, pts, hw: pts.map(() => 0) }
}

/** 물 몸의 모양 — 강줄기를 고르게 다시 찍은 점마다 자리 · 법선 · 왼쪽/오른쪽으로 번진 너비 */
interface Shape {
  readonly n: number
  readonly step: number
  readonly x: Float32Array
  readonly y: Float32Array
  readonly nx: Float32Array
  readonly ny: Float32Array
  /** 강 제 폭 */
  readonly bed: Float32Array
  readonly left: Float32Array
  readonly right: Float32Array
  /** 둑 너머로 고인 웅덩이 — [자리 x, y, 길이, 폭, 기울기, 씨앗] · 물 몸과 닿으면 한 덩이가 된다 */
  readonly pools: ReadonlyArray<readonly [number, number, number, number, number, number]>
  readonly box: readonly [number, number, number, number]
  readonly size: number
  readonly seed: number
}
interface Baked { readonly scale: number; readonly low: HTMLCanvasElement; readonly high: HTMLCanvasElement }

const frac = (v: number): number => v - Math.floor(v)
const rnd = (i: number, seed: number): number => frac(Math.sin(i * 127.1 + seed * 311.7) * 43758.5453)
/** 매끈한 값 잡음 (0~1) */
function noise(v: number, seed: number): number {
  const i = Math.floor(v), f = v - i, s = f * f * (3 - 2 * f)
  return rnd(i, seed) * (1 - s) + rnd(i + 1, seed) * s
}

function shapeOf(line: FloodLine, unit: number): Shape {
  const F = P.realmMap.wxFlood
  const { pts, hw } = line
  // 물은 넓어지는 쪽으로 흐른다 — 아래로 갈수록 좁으면 뒤집는다
  let up = 0, down = 0
  for (let i = 0; i < hw.length; i++) { if (i < line.mid) up += hw[i]!; else if (i > line.mid) down += hw[i]! }
  const flip = up > down
  const at = (i: number): Pt => pts[Math.max(0, Math.min(pts.length - 1, flip ? pts.length - 1 - i : i))]!
  const bedAt = (i: number): number => hw[Math.max(0, Math.min(hw.length - 1, flip ? hw.length - 1 - i : i))]!
  const mid = flip ? pts.length - 1 - line.mid : line.mid
  // 캣멀-롬으로 매끈하게 잇고 고른 간격으로 찍는다
  const fine: Array<[number, number, number, number]> = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2)
    for (let j = 0; j < 6; j++) {
      const t = j / 6, t2 = t * t, t3 = t2 * t
      const q = (m: 0 | 1): number => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3)
      fine.push([q(0), q(1), bedAt(i) * (1 - t) + bedAt(i + 1) * t, i + t])
    }
  }
  const e = at(pts.length - 1)
  fine.push([e[0], e[1], bedAt(pts.length - 1), pts.length - 1])
  const cum = [0]
  let midS = 0
  for (let i = 1; i < fine.length; i++) {
    cum.push(cum[i - 1]! + Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]))
    if (fine[i]![3] <= mid) midS = cum[i]!
  }
  const step = unit * 0.14
  /** 짧은 물은 폭·웅덩이·스러짐도 그만큼 작게 */
  const size = Math.sqrt(line.reach / (F.reach * unit))
  const s0 = Math.max(0, midS - line.reach), s1 = Math.min(cum[cum.length - 1]!, midS + line.reach)
  const n = Math.max(3, Math.floor((s1 - s0) / step) + 1)
  const mk = (): Float32Array => new Float32Array(n)
  const x = mk(), y = mk(), nx = mk(), ny = mk(), bed = mk(), left = mk(), right = mk()
  const seed = frac((at(mid)[0] * 0.137 + at(mid)[1] * 0.071)) * 97
  for (let i = 0, j = 1; i < n; i++) {
    const s = s0 + ((s1 - s0) * i) / (n - 1)
    while (j < cum.length - 1 && cum[j]! < s) j++
    const d = cum[j]! - cum[j - 1]!, t = d > 0 ? (s - cum[j - 1]!) / d : 0
    x[i] = fine[j - 1]![0] * (1 - t) + fine[j]![0] * t
    y[i] = fine[j - 1]![1] * (1 - t) + fine[j]![1] * t
    // 나루에서 1, 끝에서 0
    const far = Math.min(1, Math.abs(s - midS) / Math.max(1, s < midS ? midS - s0 : s1 - midS))
    const near = (1 - far * far) ** 1.7
    const v = s / unit
    bed[i] = (fine[j - 1]![2] * (1 - t) + fine[j]![2] * t + unit * F.bed) * (0.35 + 0.65 * Math.min(1, (1 - far) * 2.5))
    // 물가 — 큰 굽이(넓게 고인 들)와 잔 굽이를 섞고, 두 쪽을 따로
    const spread = (o: number): number => unit * F.r * size * near * (0.1 + 1.3 * noise(v * 0.8, seed + o) ** 2 + 0.75 * noise(v * 2.1, seed + o + 5) ** 2 + 0.2 * noise(v * 5, seed + o + 9))
    left[i] = bed[i]! + spread(1)
    right[i] = bed[i]! + spread(2)
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3)
    const dx = x[b]! - x[a]!, dy = y[b]! - y[a]!, L = Math.hypot(dx, dy) || 1
    nx[i] = -dy / L
    ny[i] = dx / L
  }
  const pools: Array<readonly [number, number, number, number, number, number]> = []
  for (let i = 0; i < F.pools; i++) {
    const a = Math.floor(n * (0.16 + (0.68 * (i + rnd(i, seed + 31))) / F.pools))
    const side = i % 2 === 0 ? 1 : -1
    const near = 1 - Math.abs(a / n - 0.5) * 1.5
    const q = side * ((side > 0 ? left[a]! : right[a]!) + unit * (0.32 * rnd(i, seed + 32) - 0.12))
    const len = unit * (0.2 + 0.62 * rnd(i, seed + 33) ** 1.5) * near * size
    pools.push([x[a]! + nx[a]! * q, y[a]! + ny[a]! * q, len, len * (0.34 + 0.25 * rnd(i, seed + 34)), Math.atan2(-nx[a]!, ny[a]!) + (rnd(i, seed + 35) - 0.5) * 0.9, i])
  }
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity
  for (let i = 0; i < n; i++) {
    const w = Math.max(left[i]!, right[i]!) * (1 + F.swell) + unit * F.pad
    bx0 = Math.min(bx0, x[i]! - w); by0 = Math.min(by0, y[i]! - w); bx1 = Math.max(bx1, x[i]! + w); by1 = Math.max(by1, y[i]! + w)
  }
  return { n, step: (s1 - s0) / (n - 1), x, y, nx, ny, bed, left, right, pools, box: [bx0, by0, bx1, by1], size, seed }
}

/** 물 몸의 둘레 — f 0 이면 강 제 폭, 1 이면 다 번진 물가 */
function outline(g: CanvasRenderingContext2D, S: Shape, f: number, pools = true): void {
  g.beginPath()
  for (let i = 0; i < S.n; i++) {
    const w = S.bed[i]! + (S.left[i]! - S.bed[i]!) * f
    g.lineTo(S.x[i]! + S.nx[i]! * w, S.y[i]! + S.ny[i]! * w)
  }
  for (let i = S.n - 1; i >= 0; i--) {
    const w = S.bed[i]! + (S.right[i]! - S.bed[i]!) * f
    g.lineTo(S.x[i]! - S.nx[i]! * w, S.y[i]! - S.ny[i]! * w)
  }
  g.closePath()
  // 웅덩이도 같은 패스에 — 닿은 데는 이음매 없이 한 덩이다 (물 몸과 같은 쪽으로 감는다)
  if (!pools || f < 0.35) return
  for (const [px, py, len, wid, turn, id] of S.pools) {
    const co = Math.cos(turn), si = Math.sin(turn)
    for (let j = 0; j <= 14; j++) {
      const a = (-j / 14) * Math.PI * 2
      const m = f * (0.72 + 0.5 * noise(((j % 14) / 14) * 5, S.seed + 40 + id))
      const ex = Math.cos(a) * len * m, ey = Math.sin(a) * wid * m
      if (j === 0) g.moveTo(px + ex * co - ey * si, py + ex * si + ey * co)
      else g.lineTo(px + ex * co - ey * si, py + ex * si + ey * co)
    }
    g.closePath()
  }
}

const mix = (a: string, b: string, t: number): string => {
  const p = a.split(',').map(Number), q = b.split(',').map(Number)
  return `rgb(${p.map((v, i) => Math.round(v + (q[i]! - v) * t)).join(',')})`
}

/** 물 몸 한 장 굽기 — level 은 물높이(1 보통 · 그 위 부푼 물) */
function bake(S: Shape, unit: number, scale: number, level: number): HTMLCanvasElement {
  const R = P.realmMap, F = R.wxFlood
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil((S.box[2] - S.box[0]) * scale))
  c.height = Math.max(1, Math.ceil((S.box[3] - S.box[1]) * scale))
  const g = c.getContext('2d')
  if (g === null) return c
  g.setTransform(scale, 0, 0, scale, -S.box[0] * scale, -S.box[1] * scale)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  // 젖은 흙 — 물가 바깥이 짙다
  outline(g, S, level)
  g.strokeStyle = `rgba(${R.wxFloodWetRgb},.13)`
  g.lineWidth = unit * 0.3
  g.stroke()
  g.lineWidth = unit * 0.16
  g.stroke()
  // 물거품 테 — 끊겼다 이어진다 (안쪽 반은 물이 덮는다)
  outline(g, S, level, false)
  g.strokeStyle = `${R.wxFoam}.7)`
  g.lineWidth = unit * 0.075
  g.setLineDash([0.5, 0.2, 0.16, 0.24, 0.8, 0.3, 0.28, 0.18].map((v) => v * unit))
  g.stroke()
  g.setLineDash([])
  // 얕은 흙탕물에서 깊은 물길로 — 몇 겹으로 짙어진다
  for (let i = 0; i < F.depth; i++) {
    const t = i / (F.depth - 1)
    outline(g, S, level * (1 - t) ** 0.7)
    g.fillStyle = mix(R.wxFloodRgb, R.wxFloodCoreRgb, t)
    g.fill()
  }
  // 물결 결 — 흐름을 따라 짧은 밝은 줄·어두운 줄
  const m = Math.round(S.n * 1.1)
  for (let i = 0; i < m; i++) {
    const a = Math.floor(rnd(i, S.seed + 11) * (S.n - 8))
    const q = rnd(i, S.seed + 12) * 1.7 - 0.85
    const len = 3 + Math.floor(rnd(i, S.seed + 13) * 5)
    stroke(g, S, a, a + len, q)
    g.strokeStyle = i % 3 === 0 ? `rgba(${R.wxFloodWetRgb},.22)` : `${R.wxFoam}.2)`
    g.lineWidth = unit * (0.02 + 0.03 * rnd(i, S.seed + 14))
    g.stroke()
  }
  // 잠긴 덤불 — 물가 얕은 데에 머리만 남았다 (밑에 물 고리)
  for (let i = 0; i < Math.round(F.bush * S.size ** 2); i++) {
    const a = Math.floor(S.n * (0.2 + (0.6 * (i + rnd(i, S.seed + 21))) / F.bush))
    const side = rnd(i, S.seed + 22) < 0.5 ? 1 : -1
    const w = side > 0 ? S.left[a]! : S.right[a]!
    if (w - S.bed[a]! < unit * 0.45) continue
    const q = side * (S.bed[a]! + (w - S.bed[a]!) * (0.45 + 0.35 * rnd(i, S.seed + 23)))
    const bx = S.x[a]! + S.nx[a]! * q, by = S.y[a]! + S.ny[a]! * q
    const r = unit * (0.07 + 0.05 * rnd(i, S.seed + 24))
    g.strokeStyle = `${R.wxFoam}.5)`
    g.lineWidth = unit * 0.03
    g.beginPath(); g.ellipse(bx, by + r * 0.5, r * 1.9, r * 0.9, 0, 0, Math.PI * 2); g.stroke()
    for (const [ox, oy, k, d] of [[-0.7, 0.1, 0.8, 0], [0.7, 0.15, 0.75, 0], [0, -0.45, 1, 0], [-0.15, -0.7, 0.55, 1]] as const) {
      g.fillStyle = d === 0 ? `rgb(${R.wxFloodBushRgb})` : mix(R.wxFloodBushRgb, '190,205,120', 0.5)
      g.beginPath(); g.arc(bx + ox * r, by + oy * r, r * k, 0, Math.PI * 2); g.fill()
    }
  }
  // 두 끝은 스러진다 — 뚝 잘린 물이 되지 않게 (부드러운 점으로 지운다 · 직선 그러데이션을 못 그리는 폰이 있다)
  g.globalCompositeOperation = 'destination-out'
  for (const i of [0, S.n - 1]) for (const f of [1, 0.7]) {
    const d = unit * F.fade * S.size ** 2 * f
    g.drawImage(eraser(), S.x[i]! - d, S.y[i]! - d, d * 2, d * 2)
  }
  return c
}

let eraserImg: HTMLCanvasElement | null = null
function eraser(): HTMLCanvasElement {
  if (eraserImg !== null) return eraserImg
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  d.addColorStop(0, 'rgba(0,0,0,1)')
  d.addColorStop(0.45, 'rgba(0,0,0,.8)')
  d.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = d
  g.fillRect(0, 0, 64, 64)
  return (eraserImg = c)
}

/** 물길을 따라가는 짧은 줄 — 점 a..b, q 는 물가까지의 몫(-1~1) */
function stroke(g: CanvasRenderingContext2D, S: Shape, a: number, b: number, q: number, k = 1, ox = 0, oy = 0): void {
  g.beginPath()
  const last = S.n - 1
  for (let s = Math.max(0, a); ; s = Math.min(b, s + 1.5)) {
    const i = Math.min(last - 1, Math.max(0, Math.floor(s))), t = Math.min(1, s - i)
    const w = q > 0 ? S.left[i]! * (1 - t) + S.left[i + 1]! * t : S.right[i]! * (1 - t) + S.right[i + 1]! * t
    g.lineTo((S.x[i]! * (1 - t) + S.x[i + 1]! * t + S.nx[i]! * w * q) * k - ox, (S.y[i]! * (1 - t) + S.y[i + 1]! * t + S.ny[i]! * w * q) * k - oy)
    if (s >= b || s >= last) break
  }
}

const shapes = new WeakMap<FloodLine, Shape>()
const bakes = new WeakMap<FloodLine, Baked>()

/**
 * 범람 하나를 그린다 — k 지도 좌표 → 화면 px · (vx0, vy0) 보이는 칸의 왼쪽 위(화면 px) · live 가 아니면 물 몸만 · mid 단계는 물살을 반으로.
 * 화면 밖이면 아무것도 안 한다.
 */
export function drawFlood(g: CanvasRenderingContext2D, line: FloodLine, unit: number, vw: number, vh: number, vx0: number, vy0: number, k: number, dpr: number, t: number, live: boolean, mid: boolean): void {
  const R = P.realmMap, F = R.wxFlood
  let S = shapes.get(line)
  if (S === undefined) { S = shapeOf(line, unit); shapes.set(line, S) }
  const bx = S.box[0] * k - vx0, by = S.box[1] * k - vy0
  const bw = (S.box[2] - S.box[0]) * k, bh = (S.box[3] - S.box[1]) * k
  if (bx > vw || by > vh || bx + bw < 0 || by + bh < 0) return
  // 배율은 계단으로 — 밀고 벌리는 동안 매 장 다시 굽지 않는다
  const want = Math.min(1.25 ** Math.ceil(Math.log(k * dpr) / Math.log(1.25)), F.maxPx / Math.max(S.box[2] - S.box[0], S.box[3] - S.box[1]))
  let B = bakes.get(line)
  if (B === undefined || Math.abs(B.scale - want) > want * 0.01) {
    B = { scale: want, low: bake(S, unit, want, 1), high: bake(S, unit, want, 1 + F.swell) }
    bakes.set(line, B)
  }
  g.globalAlpha = F.a
  g.drawImage(B.low, bx, by, bw, bh)
  if (!live) { g.globalAlpha = 1; return }
  // 물이 들락날락 — 부푼 물이 비쳤다 사라진다
  const lap = 0.5 + 0.5 * Math.sin(t * F.lap + S.seed)
  g.globalAlpha = F.a * lap * lap
  g.drawImage(B.high, bx, by, bw, bh)
  const u = unit * k
  // 물살 — 가운데일수록 빠르게, 물길의 굽이를 그대로 탄다
  const n = Math.ceil(F.streaks * S.size * (mid ? 0.5 : 1))
  g.strokeStyle = `${R.wxFoam}1)`
  g.lineCap = 'round'
  const span = S.n - 1
  for (let i = 0; i < n; i++) {
    const q = (frac(i * 0.618 + 0.13) * 2 - 1) * 0.8
    const f = frac((t * F.flow * unit * (1 - 0.55 * Math.abs(q))) / (span * S.step) + i * 0.7549)
    const len = ((0.35 + 0.6 * frac(i * 0.37)) * unit) / S.step
    g.globalAlpha = Math.sin(f * Math.PI) * (0.7 - 0.35 * Math.abs(q))
    g.lineWidth = Math.max(0.8, u * (0.018 + 0.022 * frac(i * 0.29)))
    stroke(g, S, f * (span - len), f * (span - len) + len, q + 0.05 * Math.sin(t * 1.6 + i), k, vx0, vy0)
    g.stroke()
  }
  // 떠내려가는 나무 — 가운데 물길을 타고 까딱인다
  g.strokeStyle = `rgb(${R.wxFloodLogRgb})`
  for (let i = 0; i < F.logs; i++) {
    const f = frac((t * F.flow * unit) / (span * S.step) + i / F.logs + S.seed)
    const s = (0.14 + 0.72 * f) * (span - 4)
    g.globalAlpha = Math.min(1, Math.sin(f * Math.PI) * 2.5)
    g.lineWidth = Math.max(1.2, u * 0.075)
    stroke(g, S, s, s + (unit * (0.2 + 0.12 * frac(i * 0.7))) / S.step, 0.22 * Math.sin(t * 0.7 + i * 2.4), k, vx0, vy0)
    g.stroke()
  }
  g.globalAlpha = 1
}
