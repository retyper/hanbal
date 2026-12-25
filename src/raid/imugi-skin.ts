/**
 * 이무기 몸 가죽 한 장 (형 12-25 「마디마디가 색종이 오려붙인 듯이 조각조각 비어있고」).
 * 예전엔 몸을 그림 조각 수십 장으로 겹쳐 붙여 굽은 곳마다 조각 모서리와 틈이 보였다. 여기서는 마디를 지나는 매끈한 줄 하나를 뽑고,
 * 그 줄을 따라 꼭짓점을 이웃과 나눠 갖는 그물에 가죽을 입혀 화소를 직접 채운다 — 이웃한 칸이 같은 모서리를 쓰니 틈도 겹침도 없다.
 * 그림 전용. 판의 뼈대·판정은 읽기만 한다.
 */
import { HAEBI_GIANT as G } from '../tune/params.ts'
import type { Point } from './giant-core.ts'

/** 가죽 줄의 한 마디 — 자리 · 굵기 · 짙기 0~1 · 번쩍 0~1 */
export interface SkinNode { readonly x: number; readonly y: number; readonly w: number; readonly alpha: number; readonly lit: number }
export interface SkinRow { readonly l: Point; readonly r: Point; /** 등 쪽 모서리가 그림 가로 어디인가 (0 = 그림 왼쪽 끝) */ readonly u: number; readonly v: number; readonly alpha: number; readonly lit: number }
/** 그림 화소 (구운 크기) — 한 주기 height 줄이 세로로 이어 붙는다 */
export interface SkinTexture { readonly data: Uint8ClampedArray; readonly width: number; readonly height: number }

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/** 마디를 고른 간격으로 다시 찍고 꺾인 곳을 둥글린다 (양 끝은 그 자리) */
export function skinLine(nodes: readonly SkinNode[]): SkinNode[] {
  const S = G.view.skin
  const out: SkinNode[] = []
  let left = 0
  for (let i = 0; i + 1 < nodes.length; i++) {
    const a = nodes[i]!, b = nodes[i + 1]!, len = Math.hypot(b.x - a.x, b.y - a.y)
    for (let d = left; d < len; d += S.step) { const t = d / len; out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), alpha: lerp(a.alpha, b.alpha, t), lit: lerp(a.lit, b.lit, t) }); left = d + S.step - len }
  }
  if (nodes.length > 0) out.push(nodes[nodes.length - 1]!)
  const n = out.length
  if (n < 3) return out
  const x = out.map(q => q.x), y = out.map(q => q.y), w = out.map(q => q.w)
  const soften = (v: number[]): void => { let prev = v[0]!; for (let i = 1; i + 1 < n; i++) { const now = v[i]!; v[i] = (prev + 2 * now + v[i + 1]!) / 4; prev = now } }
  for (let k = 0; k < S.smooth; k++) { soften(x); soften(y); soften(w) }
  for (let i = 1; i + 1 < n; i++) out[i] = { ...out[i]!, x: x[i]!, y: y[i]!, w: w[i]! }
  return out
}

/** 줄 → 그물의 가로줄들. flip = 등이 반대쪽. 굽은 안쪽은 도는 반지름까지만 벌려 가죽이 접혀 뒤집히지 않는다 */
export function skinRows(line: readonly SkinNode[], flip: boolean): SkinRow[] {
  const S = G.view.skin, B = G.view.body, n = line.length
  const back = B.bodyX / B.bodyW + .5, belly = (B.size[0] - B.bodyX) / B.bodyW - .5
  const rows: SkinRow[] = []
  let v = 0
  for (let i = 0; i < n; i++) {
    const p = line[i]!, a = line[Math.max(0, i - 1)]!, b = line[Math.min(n - 1, i + 1)]!
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
    if (i > 0) { const q = line[i - 1]!; v += Math.hypot(p.x - q.x, p.y - q.y) * B.bodyW / ((p.w + q.w) / 2) }
    const turn = i > 0 && i + 1 < n ? ((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) / ((Math.hypot(p.x - a.x, p.y - a.y) || 1) * (Math.hypot(b.x - p.x, b.y - p.y) || 1)) : 0
    const room = Math.abs(turn) > 1e-6 ? S.inner * (len / 2) / Math.abs(turn) : Infinity
    // 진행 방향의 오른쪽(화면 · 아래로 갈수록 y+)이 (-dy, dx)
    const nx = -dy / len, ny = dx / len, side = flip ? -1 : 1
    const out = (want: number, sign: number): Point => { const inward = turn * sign > 0, d = inward ? Math.min(want, room) : want; return { x: p.x + nx * sign * d, y: p.y + ny * sign * d } }
    // 등 쪽이 안으로 접히면 그림의 빈 여백(깃이 삐져나오는 자리)이 몸 위로 끌려와 구멍이 된다 — 눌린 만큼 여백을 뺀다
    const squeeze = turn * side > 0 ? Math.min(1, room / (back * p.w)) : 1
    rows.push({ l: out(back * p.w, side), r: out(belly * p.w, -side), u: Math.min(1, (1 - squeeze) * G.view.skin.tuck) * (B.bodyX + B.bodyW * .06) / B.size[0], v, alpha: p.alpha, lit: p.lit })
  }
  return rows
}

/** 구운 그림을 화소 하나 = 정수 하나로 (투명 = 0). 그림마다 한 번만 바꾼다 */
const packed = new WeakMap<SkinTexture, Uint32Array>()
function texels(t: SkinTexture): Uint32Array {
  let p = packed.get(t)
  if (!p) {
    p = new Uint32Array(t.width * t.height)
    for (let i = 0; i < p.length; i++) p[i] = t.data[i * 4 + 3]! < 128 ? 0 : (0xff000000 | t.data[i * 4 + 2]! << 16 | t.data[i * 4 + 1]! << 8 | t.data[i * 4]!) >>> 0
    packed.set(t, p)
  }
  return p
}
const bright = (c: number, lit: number): number => { const k = 1 + G.view.skin.glow * lit, add = 64 * lit, f = (v: number): number => Math.min(255, v * k + add) | 0; return (0xff000000 | f(c >>> 16 & 255) << 16 | f(c >>> 8 & 255) << 8 | f(c & 255)) >>> 0 }

/**
 * 그물을 화소로 — 꼬리에서 머리 쪽으로 칠한다(머리 쪽이 위). pick(주기 번호) 이 그 주기의 그림. 찍은 화소 수를 돌려준다.
 * 가로줄마다 삼각형의 양 끝만 셈하고 그 사이는 더하기로만 간다 (한 화소씩 안팎을 재면 한 장에 15ms 였다 · 12-25).
 */
export function paintSkin(out: Uint32Array, w: number, h: number, ox: number, oy: number, rows: readonly SkinRow[], pick: (period: number) => SkinTexture): number {
  const TH = G.view.body.size[1]
  let painted = 0
  const tri = (a: Point, au: number, av: number, b: Point, bu: number, bv: number, c: Point, cu: number, cv: number, tex: Uint32Array, tw: number, th: number, alpha: number, lit: number): void => {
    const ax = a.x - ox, ay = a.y - oy, bx = b.x - ox, by = b.y - oy, cx = c.x - ox, cy = c.y - oy
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (Math.abs(area) < 1e-6) return
    // u·v 의 가로·세로 기울기 (그림 화소로)
    const ux = ((bu - au) * (cy - ay) - (cu - au) * (by - ay)) / area * tw, uy = ((cu - au) * (bx - ax) - (bu - au) * (cx - ax)) / area * tw
    const vx = ((bv - av) * (cy - ay) - (cv - av) * (by - ay)) / area * th, vy = ((cv - av) * (bx - ax) - (bv - av) * (cx - ax)) / area * th
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - .5))
    for (let y = y0; y <= y1; y++) {
      const py = y + .5
      let from = Infinity, to = -Infinity
      if ((ay <= py) !== (by <= py)) { const x = ax + (bx - ax) * (py - ay) / (by - ay); if (x < from) from = x; if (x > to) to = x }
      if ((by <= py) !== (cy <= py)) { const x = bx + (cx - bx) * (py - by) / (cy - by); if (x < from) from = x; if (x > to) to = x }
      if ((cy <= py) !== (ay <= py)) { const x = cx + (ax - cx) * (py - cy) / (ay - cy); if (x < from) from = x; if (x > to) to = x }
      const x0 = Math.max(0, Math.ceil(from - .5)), x1 = Math.min(w - 1, Math.ceil(to - .5) - 1)
      if (x1 < x0) continue
      let u = au * tw + ux * (x0 + .5 - ax) + uy * (py - ay), v = av * th + vx * (x0 + .5 - ax) + vy * (py - ay)
      for (let o = y * w + x0, end = y * w + x1; o <= end; o++, u += ux, v += vx) {
        const tx = u < 0 ? 0 : u >= tw ? tw - 1 : u | 0
        let ty = (v | 0) % th; if (ty < 0) ty += th
        const t = tex[ty * tw + tx]!
        if (t === 0) continue
        const lighted = lit > 0 ? bright(t, lit) : t
        out[o] = alpha >= 255 ? lighted : (lighted & 0xffffff | alpha << 24) >>> 0
        painted++
      }
    }
  }
  for (let i = rows.length - 2; i >= 0; i--) {
    const a = rows[i]!, b = rows[i + 1]!, alpha = Math.round((a.alpha + b.alpha) / 2 * 255), lit = (a.lit + b.lit) / 2
    if (alpha <= 2) continue
    const s = pick(Math.floor((a.v + b.v) / 2 / TH)), tex = texels(s), av = a.v / TH, bv = b.v / TH
    tri(a.l, a.u, av, a.r, 1, av, b.r, 1, bv, tex, s.width, s.height, alpha, lit)
    tri(a.l, a.u, av, b.r, 1, bv, b.l, b.u, bv, tex, s.width, s.height, alpha, lit)
  }
  return painted
}
