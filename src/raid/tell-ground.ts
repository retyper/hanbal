/**
 * 땅에 새긴 예고의 결 (12-01 형 「땅바닥 피격지역 너무 허접해보이니까 개선해서」 · tell-fill.ts 가 쓴다) — 그리기만 · 판의 모양은 읽기만.
 * tell-fill.ts 의 계약(바깥 테 = 실제 판정 · 안쪽 차오름 = 언제 · 다 차는 순간 = 타격)은 그대로 두고 그 위에 땅의 결만 입힌다:
 *  - stain: 모양 안 그을음 번짐 (가장자리 들쭉날쭉 · 땅 좌표에 붙어 카메라와 함께 움직인다)
 *  - vein: 달아오른 금 (짙은 홈 · 붉은 번짐 · 주황 · 노란 속) — 대두목. 결마다: 여우불 방울(구미호) · 물결(이무기) · 쇳물 금(불가사리·무녀) · 발톱 자국(호랑이)
 *  - hot: 같은 금이 희게 달아오른 판 (마지막 순간) · scar: 같은 금의 식은 판 (타격 뒤 자국)
 *  - 테 위 불씨 · 안에서 떠오르는 잔불 · 타격 때 테에서 튀는 흙·돌 조각 (낱 알 · 한 프레임 상한)
 * 무늬는 결마다 한 번 오프스크린 캔버스에 굽고 패턴으로 돌려 쓴다. 금은 씨앗에서 꺾이며 뻗고 갈라진다 (가운데에서 곧게 뻗는 방사 줄무늬 없음).
 * 시계는 그리기 시계(boss-feel · 판 멈춤과 함께 멈춘다) · 들쭉날쭉은 자리로 정하는 hash (난수 없음).
 */
import { RAID_BOSS_FEEL as BF } from '../tune/params.ts'
import type { Shape } from './giant-core.ts'

const GR = BF.ground, TAU = Math.PI * 2
export type GroundSkin = keyof typeof GR.skins
export type SkinColors = (typeof GR.skins)[GroundSkin]
export const skinOf = (skin: GroundSkin): SkinColors => GR.skins[skin] ?? GR.skins.earth
/** 자리로 정하는 들쭉날쭉 (0~1) */
export const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }

// ── 미리 굽는 무늬 (결마다 한 번 · 바둑판처럼 이어지게 가장자리를 넘는 것은 반대쪽에 한 번 더) ──
export type PatternKind = 'stain' | 'vein' | 'hot' | 'scar'
const baked = new Map<string, HTMLCanvasElement | null>()
const patterns = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern | null>>()
/** 결 무늬 패턴 — DOM 이 없으면(시험) null · 그리는 쪽은 null 이면 그 겹을 건너뛴다 */
export function groundPattern(ctx: CanvasRenderingContext2D, skin: GroundSkin, kind: PatternKind): CanvasPattern | null {
  let m = patterns.get(ctx); if (!m) { m = new Map(); patterns.set(ctx, m) }
  const key = skin + kind
  if (m.has(key)) return m.get(key)!
  const c = bake(skin, kind)
  const p = c && typeof ctx.createPattern === 'function' ? ctx.createPattern(c, 'repeat') ?? null : null
  m.set(key, p); return p
}
/** 화면 배율이 작으면(폰) 무늬를 키워 금 굵기가 화면에서 줄지 않게 — 패턴 크기 배수 */
/** 마지막으로 잰 배수 — 낱 알 크기에도 곱한다 (폰에서 불씨가 점 하나로 줄지 않게) */
let pxK = 1
export function patternScale(ctx: CanvasRenderingContext2D): number {
  const t = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null, a = t ? Math.hypot(t.a, t.b) : 1
  pxK = Math.max(1, Math.min(GR.veinMax.v, GR.veinPx.v / Math.max(1e-3, a)))
  return pxK
}
const scaleMat = new Map<number, DOMMatrix>()
/** 패턴에 배수를 건다 (DOMMatrix 가 없으면 그대로) */
export function scalePattern(p: CanvasPattern, s: number) {
  if (typeof DOMMatrix === 'undefined' || typeof p.setTransform !== 'function') return
  const q = Math.round(s * 20) / 20
  let m = scaleMat.get(q); if (!m) { m = new DOMMatrix([q, 0, 0, q, 0, 0]); scaleMat.set(q, m) }
  p.setTransform(m)
}
/** 한 결의 무늬 겹 — groove 짙은 홈 · halo 붉은 번짐 · mid 주황 · core 밝은 속 (null 은 건너뛴다) */
type Layer = readonly [string, number] | null
interface Palette { groove: Layer; halo: Layer; mid: Layer; core: Layer }
function paletteOf(S: SkinColors, kind: PatternKind): Palette {
  if (kind === 'hot') return { groove: null, halo: [S.hot, .55], mid: [S.hot, 1], core: ['#ffffff', 1] }
  if (kind === 'scar') return { groove: [S.stain, .9], halo: null, mid: [S.scar, .85], core: null }
  return { groove: [S.stain, .85], halo: [S.halo, .5], mid: [S.vein, .95], core: [S.veinCore, 1] }
}
function bake(skin: GroundSkin, kind: PatternKind): HTMLCanvasElement | null {
  const key = skin + kind
  if (baked.has(key)) return baked.get(key)!
  if (typeof document === 'undefined') { baked.set(key, null); return null }
  const N = GR.tile, c = document.createElement('canvas'); c.width = c.height = N
  const x = c.getContext('2d'); if (!x) { baked.set(key, null); return null }
  const S = skinOf(skin), seed = skin.length * 7
  const wrap = (draw: () => void) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { x.save(); x.translate(dx, dy); draw(); x.restore() } }
  if (kind === 'stain') {
    // 번짐 덩이 여럿 (짙기 제각각) + 잔 점 — 모양 안에서만 칠하니 테 가까이 들쭉날쭉하게 보인다
    for (let i = 0; i < 64; i++) {
      const px = hash(i, seed) * N, py = hash(seed, i + 3) * N, r = 10 + 34 * hash(i + 9, seed), a = .3 + .6 * hash(i, i + seed)
      wrap(() => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, rgba(S.stain, a)); g.addColorStop(1, rgba(S.stain, 0)); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill() })
    }
    x.fillStyle = rgba(S.stain, .55)
    for (let i = 0; i < 160; i++) { const px = hash(i + 40, seed) * N, py = hash(seed + 5, i) * N, r = .8 + 2.4 * hash(i, 77); x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill() }
    baked.set(key, c); return c
  }
  const P = paletteOf(S, kind)
  /** 줄 묶음을 겹마다 굵기를 바꿔 긋는다 (아래 → 위) */
  const strokes = (lines: readonly (readonly number[])[], widths: readonly [number, number, number, number], curve = false) => {
    x.lineCap = 'round'; x.lineJoin = 'round'
    const layers = [P.groove, P.halo, P.mid, P.core]
    layers.forEach((L, li) => {
      if (!L) return
      x.strokeStyle = rgba(L[0], L[1]); x.lineWidth = widths[li]!
      wrap(() => { for (const p of lines) { x.beginPath(); x.moveTo(p[0]!, p[1]!); if (curve && p.length === 6) x.quadraticCurveTo(p[2]!, p[3]!, p[4]!, p[5]!); else for (let i = 2; i < p.length; i += 2) x.lineTo(p[i]!, p[i + 1]!); x.stroke() } })
    })
  }
  if (skin === 'earth' || skin === 'iron') {
    // 금: 씨앗 여럿에서 꺾이며 뻗고 가끔 갈라진다
    // 12-01 낮 검수 「굵기가 고른 네온 선」 → 줄기(굵게)·가지(가늘게)마다 굵기가 다르고 끝이 뾰족하게 사그라든다 · 마디는 각지게(짧은 직선 토막 · 리본 다각형) ·
    // 빛 줄 아래로 1~1.5px 어긋난 어두운 틈(땅이 벌어진 그림자) 한 겹
    const cracks: { p: number[]; w: number }[] = []
    for (let c0 = 0; c0 < 13; c0++) {
      let px = hash(c0, seed) * N, py = hash(seed, c0 + 2) * N, ang = hash(c0 + 4, seed) * TAU
      const pts = [px, py], n = 8 + Math.floor(hash(c0, 31) * 10), trunk = 3.6 + 1.6 * hash(c0, 17)
      for (let i = 0; i < n; i++) {
        ang += (hash(c0 * 13 + i, seed) - .5) * 1.3; const len = 7 + 12 * hash(i, c0 + seed)
        px += Math.cos(ang) * len; py += Math.sin(ang) * len; pts.push(px, py)
        if (hash(i + 50, c0) < .24) {
          let b = ang + (hash(i, 91) < .5 ? 1 : -1) * (.6 + .6 * hash(i, c0)), bx = px, by = py; const br = [bx, by], m = 2 + Math.floor(hash(c0, i + 5) * 3)
          for (let j = 0; j < m; j++) { b += (hash(i * 7 + j, c0) - .5) * .9; const bl = 6 + 10 * hash(c0 + j, i); bx += Math.cos(b) * bl; by += Math.sin(b) * bl; br.push(bx, by) }
          cracks.push({ p: br, w: 1.6 + .8 * hash(i, c0 + 9) })
        }
      }
      cracks.push({ p: pts, w: trunk })
    }
    /** 금 하나를 리본 다각형으로 (굵기 w → 끝 0 · 마디마다 각진 꺾임) */
    const ribbon = (p: number[], w: number, dx: number, dy: number) => {
      const n = p.length / 2; if (n < 2) return
      const L: number[] = [], R: number[] = []
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2
        let tx = p[b]! - p[a]!, ty = p[b + 1]! - p[a + 1]!; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d
        const hw = w * (1 - .92 * i / (n - 1)) / 2, cx = p[i * 2]! + dx, cy = p[i * 2 + 1]! + dy
        L.push(cx - ty * hw, cy + tx * hw); R.push(cx + ty * hw, cy - tx * hw)
      }
      x.beginPath(); x.moveTo(L[0]!, L[1]!)
      for (let i = 1; i < n; i++) x.lineTo(L[i * 2]!, L[i * 2 + 1]!)
      for (let i = n - 1; i >= 0; i--) x.lineTo(R[i * 2]!, R[i * 2 + 1]!)
      x.closePath(); x.fill()
    }
    const layer = (L: Layer, k: number, add: number, dx = 0, dy = 0) => { if (!L) return; x.fillStyle = rgba(L[0], L[1]); wrap(() => { for (const c of cracks) ribbon(c.p, c.w * k + add, dx, dy) }) }
    layer(P.groove, 1.5, 1.6, 1, 1.5)   // 벌어진 틈의 그림자 (빛 줄 아래로 어긋남)
    layer(P.halo, 1.9, .8)
    layer(P.mid, 1, 0)
    layer(P.core, .4, 0)
    if (skin === 'iron' && kind !== 'scar') { x.fillStyle = rgba(P.core?.[0] ?? S.veinCore, .9); for (let i = 0; i < 40; i++) x.fillRect(Math.round(hash(i, 61) * N), Math.round(hash(62, i) * N), 2, 2) }
  } else if (skin === 'fox') {
    // 푸른 그을음 결: 휘감기는 가는 꼬리 줄 + 작은 불꽃 방울 (금 대신)
    const curls: number[][] = []
    for (let i = 0; i < 16; i++) { const px = hash(i, seed) * N, py = hash(seed, i + 7) * N, s = 14 + 22 * hash(i, 3), turn = (hash(i, 8) - .5) * 2; curls.push([px, py, px + s * turn, py - s * .9, px + s * .4 * turn, py - s * 1.9]) }
    strokes(curls, [6, 5, 2.6, 1.2], true)
    for (let i = 0; i < 30; i++) {
      const px = hash(i + 30, seed) * N, py = hash(seed, i + 40) * N, r = 4 + 5 * hash(i, 12)
      wrap(() => { if (P.mid) { x.fillStyle = rgba(P.mid[0], P.mid[1] * .9); tear(x, px, py, r) } if (P.core) { x.fillStyle = rgba(P.core[0], P.core[1]); tear(x, px, py + r * .2, r * .45) } })
    }
  } else if (skin === 'water') {
    // 물 젖은 땅: 겹 동그라미 물결 (두셋씩) — 원 하나하나가 짧은 호의 묶음
    const rings: number[][] = []
    for (let i = 0; i < 14; i++) {
      const px = hash(i, seed) * N, py = hash(seed, i + 7) * N, r0 = 6 + 14 * hash(i, 5), n = 2 + Math.floor(hash(i, 6) * 2)
      for (let j = 0; j < n; j++) { const r = r0 + j * 9, pts: number[] = []; for (let k = 0; k <= 20; k++) { const a = k / 20 * TAU; pts.push(px + Math.cos(a) * r, py + Math.sin(a) * r * .8) } rings.push(pts) }
    }
    strokes(rings, [4, 3.5, 1.8, .9])
  } else {
    // 호랑이: 세 줄 발톱 자국 (나란히 휜 줄)
    const slashes: number[][] = []
    for (let i = 0; i < 7; i++) {
      const px = hash(i, seed) * N, py = hash(seed, i + 7) * N, ang = hash(i, 4) * TAU, len = 46 + 34 * hash(i, 5), bend = (hash(i, 6) - .5) * 30, c = Math.cos(ang), s = Math.sin(ang)
      for (let j = -1; j <= 1; j++) { const ox = -s * j * 9, oy = c * j * 9, l = len * (1 - Math.abs(j) * .15); slashes.push([px + ox, py + oy, px + ox + c * l * .5 - s * bend, py + oy + s * l * .5 + c * bend, px + ox + c * l, py + oy + s * l]) }
    }
    strokes(slashes, [8, 7, 3.4, 1.4], true)
  }
  baked.set(key, c); return c
}
function tear(x: CanvasRenderingContext2D, px: number, py: number, r: number) {
  x.beginPath(); x.moveTo(px, py - r * 2.2); x.quadraticCurveTo(px + r * 1.1, py - r * .6, px + r, py); x.arc(px, py, r, 0, Math.PI); x.quadraticCurveTo(px - r * 1.1, py - r * .6, px, py - r * 2.2); x.fill()
}
/** '#rrggbb' + 짙기 → rgba() */
export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`
}

// ── 테 위의 자리 (낱 알 · 조각이 테를 따라 선다) ──
export interface RimPt { x: number; y: number; nx: number; ny: number }
/** 모양의 바깥 둘레 위 v(0~1) 자리와 바깥쪽 방향 — 못 정하면 false */
export function rimPoint(s: Shape, v: number, o: RimPt): boolean {
  v -= Math.floor(v)
  const at = (cx: number, cy: number, r: number, a: number) => { o.nx = Math.cos(a); o.ny = Math.sin(a); o.x = cx + o.nx * r; o.y = cy + o.ny * r; return r > 0 }
  switch (s.kind) {
    case 'union': { const n = s.shapes.length; if (!n) return false; const k = Math.min(n - 1, Math.floor(v * n)); return rimPoint(s.shapes[k]!, v * n - k, o) }
    case 'circle': return at(s.center.x, s.center.y, s.radius, v * TAU)
    case 'annulus': return at(s.center.x, s.center.y, s.outer, v * TAU)
    case 'cone': return at(s.center.x, s.center.y, s.radius, s.angle - s.halfAngle + v * s.halfAngle * 2)
    case 'arc': return at(s.center.x, s.center.y, s.outer, s.angle - s.halfAngle + v * s.halfAngle * 2)
    case 'diskCap': { if (s.radius <= 0) return false; const h = Math.acos(Math.max(-1, Math.min(1, s.minAlong / s.radius))); return at(s.center.x, s.center.y, s.radius, s.angle - h + v * h * 2) }
    case 'ellipse': {
      const a = v * TAU, c = Math.cos(s.angle), t = Math.sin(s.angle), lx = Math.cos(a) * s.rx, ly = Math.sin(a) * s.ry
      let nx = Math.cos(a) / Math.max(1e-6, s.rx), ny = Math.sin(a) / Math.max(1e-6, s.ry); const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d
      o.x = s.center.x + c * lx - t * ly; o.y = s.center.y + t * lx + c * ly; o.nx = c * nx - t * ny; o.ny = t * nx + c * ny; return true
    }
    case 'capsule': case 'line': {
      const r = s.kind === 'line' ? s.width / 2 : s.radius, dx = s.to.x - s.from.x, dy = s.to.y - s.from.y, len = Math.hypot(dx, dy) || 1, side = v < .5 ? 1 : -1, u = v < .5 ? v * 2 : (v - .5) * 2
      o.nx = -dy / len * side; o.ny = dx / len * side; o.x = s.from.x + dx * u + o.nx * r; o.y = s.from.y + dy * u + o.ny * r; return r > 0
    }
    case 'box': {
      const c = Math.cos(s.angle), t = Math.sin(s.angle), w = s.halfX * 2, h = s.halfY * 2, p = v * (w + h) * 2
      let lx: number, ly: number, nx: number, ny: number
      if (p < w) { lx = -s.halfX + p; ly = -s.halfY; nx = 0; ny = -1 } else if (p < w + h) { lx = s.halfX; ly = -s.halfY + p - w; nx = 1; ny = 0 } else if (p < w * 2 + h) { lx = s.halfX - (p - w - h); ly = s.halfY; nx = 0; ny = 1 } else { lx = -s.halfX; ly = s.halfY - (p - w * 2 - h); nx = -1; ny = 0 }
      o.x = s.center.x + c * lx - t * ly; o.y = s.center.y + t * lx + c * ly; o.nx = c * nx - t * ny; o.ny = t * nx + c * ny; return true
    }
  }
}
/** 모양의 안쪽 깊이 (테에서 안으로 들어갈 수 있는 거리 · 잔불 자리) */
function depthOf(s: Shape): number {
  switch (s.kind) {
    case 'circle': case 'cone': case 'diskCap': return s.radius
    case 'annulus': case 'arc': return s.outer - s.inner
    case 'ellipse': return Math.min(s.rx, s.ry)
    case 'capsule': return s.radius
    case 'line': return s.width / 2
    case 'box': return Math.min(s.halfX, s.halfY)
    default: return 0
  }
}
/** 가운데에서 차오르는 모양인가 (띠는 시작 → 끝) */
const lane = (s: Shape) => s.kind === 'capsule' || s.kind === 'line'

// ── 낱 알 (테 위 불씨 · 안에서 떠오르는 잔불) ──
const P: RimPt = { x: 0, y: 0, nx: 0, ny: 0 }
let moteBudget = GR.moteCap.v
/** 프레임마다 한 번 (tell-fill drawTellMarks) — 알 상한을 다시 채운다 */
export function resetMoteBudget(low: boolean) { moteBudget = GR.moteCap.v * (low ? .5 : 1) }
const take = (n: number) => { n = Math.min(n, Math.floor(moteBudget)); if (n > 0) moteBudget -= n; return n }
/** 알 하나 (결마다 꼴) */
function mote(ctx: CanvasRenderingContext2D, skin: GroundSkin, x: number, y: number, size: number, u: number) {
  if (skin === 'fox') { const r = size * .8; ctx.beginPath(); ctx.moveTo(x, y - r * 2.4); ctx.quadraticCurveTo(x + r * 1.1, y - r * .6, x + r, y); ctx.arc(x, y, r, 0, Math.PI); ctx.quadraticCurveTo(x - r * 1.1, y - r * .6, x, y - r * 2.4); ctx.fill('evenodd') }
  else if (skin === 'water') { ctx.beginPath(); ctx.ellipse(x, y, size * .7, size * .9, 0, 0, TAU); ctx.fill('evenodd') }
  else if (skin === 'claw') { const r = size * (.8 + 1.2 * u); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill('evenodd') }
  else { const r = size * (1 - u * .4); ctx.beginPath(); ctx.rect(Math.round(x - r / 2), Math.round(y - r / 2), r, r); ctx.fill('evenodd') }
}
/** 테 위 불씨 n 개 — 테를 따라 천천히 돌며 튀어 오른다 · t 그리기 시계 · seed 모양마다 다른 박자 */
export function drawMotes(ctx: CanvasRenderingContext2D, s: Shape, skin: GroundSkin, t: number, n: number, seed: number, alpha = 1) {
  n = take(n); if (n <= 0 || alpha <= 0) return
  const S = skinOf(skin), life = GR.moteLife.v, rise = GR.moteRise.v * pxK, size = GR.moteSize.v * pxK, a0 = ctx.globalAlpha
  ctx.save(); ctx.fillStyle = S.mote
  for (let i = 0; i < n; i++) {
    const h = hash(i, seed), u = (t / life + h) % 1, v = i / n + t * GR.moteSpin.v + h * .3 / n
    if (!rimPoint(s, v, P)) continue
    const hop = Math.sin(Math.PI * u) * rise * (.5 + .5 * h)
    ctx.globalAlpha = a0 * alpha * Math.sin(Math.PI * u)
    mote(ctx, skin, P.x - P.nx * size * 1.5, P.y - P.ny * size * 1.5 - hop, size * (.7 + .5 * h), u)
  }
  ctx.restore()
}
/** 안에서 떠오르는 잔불·먼지 — 차오른 몫(k) 안에서만 · 진행도만큼 늘어난다 */
export function drawRisers(ctx: CanvasRenderingContext2D, s: Shape, skin: GroundSkin, t: number, k: number, max: number, seed: number) {
  const n = take(Math.ceil(max * k)); if (n <= 0) return
  const S = skinOf(skin), life = GR.riseLife.v, size = GR.moteSize.v * .8 * pxK, a0 = ctx.globalAlpha, d = depthOf(s)
  ctx.save(); ctx.fillStyle = S.mote
  for (let i = 0; i < n; i++) {
    const h = hash(i + 17, seed), h2 = hash(seed, i + 29), u = (t / life + h) % 1
    // 띠는 시작 → 차오른 끝 사이 · 나머지는 가운데 쪽 차오른 몫 안
    const v = lane(s) ? (i % 2 ? .5 : 0) + h2 * k * .5 : h2
    if (!rimPoint(s, v, P)) continue
    const depth = lane(s) ? d * (.2 + 1.6 * h) : d * (1 - k * (.15 + .8 * h))
    const x = P.x - P.nx * depth, y = P.y - P.ny * depth - u * GR.riseHeight.v
    ctx.globalAlpha = a0 * Math.sin(Math.PI * u) * (.5 + .5 * k)
    mote(ctx, skin, x, y, size * (.6 + .6 * h2), u)
  }
  ctx.restore()
}
/** 타격 순간 테에서 바깥으로 튀는 흙·돌 조각 (age 초 · 포물선) */
export function drawChips(ctx: CanvasRenderingContext2D, s: Shape, skin: GroundSkin, age: number, n: number, seed: number) {
  const life = Math.min(.6, GR.mark.v * .7); if (age < 0 || age >= life || n <= 0) return
  const S = skinOf(skin), u = age / life, a0 = ctx.globalAlpha, sz = GR.chipSize.v * pxK
  ctx.save()
  for (let i = 0; i < n; i++) {
    const h = hash(i, seed); if (!rimPoint(s, i / n + h * .5 / n, P)) continue
    const sp = GR.chipSpeed.v * (.5 + .8 * h), d = sp * age, lift = GR.chipLift.v * (.5 + .8 * hash(seed, i)) * 4 * u * (1 - u)
    const x = P.x + P.nx * d, y = P.y + P.ny * d * .6 - lift, r = sz * (.6 + .8 * hash(i + 3, seed)) * (1 - u * .5)
    ctx.globalAlpha = a0 * (1 - u * u); ctx.fillStyle = i % 3 ? S.chip : S.chipLight
    ctx.beginPath(); ctx.rect(Math.round(x - r / 2), Math.round(y - r / 2), r, r); ctx.fill('evenodd')
  }
  ctx.restore()
}
