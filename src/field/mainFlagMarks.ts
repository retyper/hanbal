/**
 * 맵 위 표시 — 꽂은 자리의 깃발 · 고른 무리에서 그 자리까지 점선 · 고른 것 발밑 금빛 고리 · 끌어서 그리는 네모 (50-control-v2.md)
 * 그리는 쪽 전용: 넘겨 받은 값만 읽고 sim 은 모른다. 깃발 모양이 자세를 말한다 (색에만 기대지 않게):
 * 돌격 = 뾰족한 세모 · 방진 = 네모 · 길 트기 = 제비꼬리 · 이동 = 가는 세모. 고른 깃은 금빛 테두리에 더 크다.
 * 빨간 원이 든 흰 바탕은 쓰지 않는다 (일장기 결 금지) — 내 편은 MY_LAND 파랑.
 */
import { fieldView, toScreen, type Cam, type Viewport } from './viewCamera.ts'
import { compactCombatMarks, reserveCombatMark } from './viewCombatMarks.ts'
import { P } from '../tune/params.ts'
import { bowDistance, elevationAt, kindReach } from './bowRange.ts'
import { sideColors } from './viewLivery.ts'
import { fieldFacing } from './viewRead.ts'
import type { MoveTarget } from './sim.ts'

export type MarkShape = 'move' | 'charge' | 'hold' | 'open'
export interface Mark { g: number; x: number; y: number; shape: MarkShape; sel: boolean }
/** 끌어서 그리는 네모 (판 px) */
export interface Box { x0: number; y0: number; x1: number; y1: number }
/** 발밑 고리 (판 px · 반지름은 가로 rx · 세로 ry) — sel 은 고른 것(늘 떠 있다) · nudge 는 한 번 퍼지며 사라지는 「눌러 봐」 (phase 0~1) */
/** w·h 가 있으면 타원이 아니라 몸 네모를 감싸는 둥근 네모 테 (판 px · 가운데 x, y) */
export interface Ring { w?: number; h?: number; x: number; y: number; rx: number; ry: number; kind: 'sel' | 'dim' | 'hover' | 'duo' | 'nudge' | 'foe' | 'aura' | 'glow'; phase: number }

/** 활 사거리 띠: 활 한 대의 사거리 반원 (판 px) · lit 은 적 대가 그 안에 든 것 · sel 은 고른 것 · 겨눈 줄은 (x, y) → (tx, ty) */
export interface Band { x: number; y: number; r: number; face: 1 | -1; sel: boolean; lit: boolean; tx: number; ty: number; aim: boolean }

const GOLD = '#ffd27a'
const BAND_COLOR = '#cfe6ff'
const FULL_TURN = 6.2832
const SEL_POLE_SCALE = 1.35
const RING_FILL_ALPHA = 0.14
const NUDGE_GROW = 0.5
const BAND_ALPHA = 0.3
const HALF_TURN = 3.1416
const BAND_HALF = HALF_TURN / 3

function pennant(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, shape: MarkShape, sel: boolean, z: number): void {
  const w = h * 0.55, top = y - h
  ctx.lineWidth = Math.max(1, (sel ? 2.4 : 1.6) / z)
  ctx.strokeStyle = sel ? GOLD : '#f3ecd8'
  ctx.fillStyle = sideColors[0]
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, top); ctx.stroke()
  ctx.beginPath()
  if (shape === 'charge') { ctx.moveTo(x, top); ctx.lineTo(x + w * 1.2, top + h * 0.25); ctx.lineTo(x, top + h * 0.5) }
  else if (shape === 'hold') { ctx.moveTo(x, top); ctx.lineTo(x + w, top); ctx.lineTo(x + w, top + h * 0.5); ctx.lineTo(x, top + h * 0.5) }
  else if (shape === 'open') { ctx.moveTo(x, top); ctx.lineTo(x + w, top); ctx.lineTo(x + w * 0.7, top + h * 0.25); ctx.lineTo(x + w, top + h * 0.5); ctx.lineTo(x, top + h * 0.5) }
  else { ctx.moveTo(x, top); ctx.lineTo(x + w * 0.8, top + h * 0.2); ctx.lineTo(x, top + h * 0.4) }
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.fillStyle = sel ? GOLD : '#f3ecd8'
  ctx.fillRect(x - 1.5 / z, y - 1.5 / z, 3 / z, 3 / z)
}

/** froms[g]: 고른 무리의 자리(있으면 그 무리 깃까지 점선이 거기서 시작) */
export function drawMarks(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, marks: readonly Mark[], froms: readonly ({ x: number; y: number } | null)[], rings: readonly Ring[], box: Box | null, bands: readonly Band[], foes: readonly { x: number; y: number }[]): void {
  if (marks.length === 0 && rings.length === 0 && box === null && bands.length === 0 && foes.length === 0) return
  const z = cam.zoom
  const poleH = P.field.markPoleCells * P.field.cellPx
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2)
  ctx.scale(z, z)
  ctx.translate(-cam.x, -cam.y)
  ctx.lineJoin = 'round'
  // 사거리: 무리 하나에 호 하나 (가는 흰 선 · 편의 앞쪽 120° 만) — 찍는 동안과 활 무리를 고른 동안에만 나온다
  if (bands.length > 0) {
    ctx.strokeStyle = BAND_COLOR; ctx.lineWidth = Math.max(1.5, 2 / z); ctx.globalAlpha = BAND_ALPHA
    ctx.beginPath()
    for (const b of bands) {
      const a0 = b.face === 1 ? -BAND_HALF : HALF_TURN - BAND_HALF
      ctx.moveTo(b.x + Math.cos(a0) * b.r, b.y + Math.sin(a0) * b.r)
      ctx.arc(b.x, b.y, b.r, a0, a0 + BAND_HALF * 2, false)
    }
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  for (const r of rings) {
    const grow = r.kind === 'nudge' ? 1 + r.phase * NUDGE_GROW : r.kind === 'foe' ? 1.3 - r.phase * 0.3 : 1
    ctx.beginPath()
    if (r.w !== undefined && r.h !== undefined) {
      const hx = r.w * grow / 2, hy = r.h * grow / 2
      const leg = Math.min(hx, hy) * 0.42
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
        const x = r.x + hx * dx, y = r.y + hy * dy
        ctx.moveTo(x - leg * dx, y)
        ctx.lineTo(x, y)
        ctx.lineTo(x, y - leg * dy)
      }
    } else ctx.ellipse(r.x, r.y, r.rx * grow, r.ry * grow, 0, 0, FULL_TURN)
    ctx.strokeStyle = GOLD
    if (r.kind === 'foe') { ctx.strokeStyle = sideColors[1]; ctx.globalAlpha = 1 - r.phase; ctx.lineWidth = Math.max(2, 3.6 / z) }
    else if (r.kind === 'dim') { ctx.strokeStyle = sideColors[0]; ctx.globalAlpha = 0.7; ctx.lineWidth = Math.max(1.5, 2.4 / z) }
    else if (r.kind === 'hover') { ctx.strokeStyle = '#f3ecd8'; ctx.globalAlpha = 0.8; ctx.lineWidth = Math.max(1, 1.5 / z) }
    else if (r.kind === 'aura') { ctx.strokeStyle = '#9cc8ff'; ctx.globalAlpha = r.phase > 0 ? 0.85 : 0.28; ctx.lineWidth = Math.max(1, (r.phase > 0 ? 3 : 2) / z) }
    else if (r.kind === 'glow') { ctx.fillStyle = GOLD; ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(1, 1.6 / z) }
    else if (r.kind === 'duo') { ctx.globalAlpha = 0.65 + 0.35 * r.phase; ctx.lineWidth = Math.max(2.5, 4 / z) }
    else if (r.kind === 'sel' && r.w !== undefined) { ctx.globalAlpha = 0.7; ctx.lineWidth = Math.max(1.5, 1.5 / z) }
    else if (r.kind === 'sel') {
      ctx.globalAlpha = RING_FILL_ALPHA; ctx.fillStyle = GOLD; ctx.fill()
      ctx.globalAlpha = 0.9; ctx.lineWidth = Math.max(1.5, 2.6 / z)
    } else { ctx.globalAlpha = 1 - r.phase; ctx.lineWidth = Math.max(1.5, 3.4 / z) }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  for (const k of marks) {
    const from = froms[k.g]
    if (k.sel && from !== null && from !== undefined) {
      ctx.save()
      ctx.setLineDash([6 / z, 5 / z]); ctx.lineWidth = 2 / z; ctx.strokeStyle = GOLD; ctx.globalAlpha = 0.85
      ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(k.x, k.y); ctx.stroke()
      ctx.restore()
    }
  }
  for (const k of marks) pennant(ctx, k.x, k.y, k.sel ? poleH * SEL_POLE_SCALE : poleH, k.shape, k.sel, z)
  if (foes.length > 0) {
    const h = P.field.foeMarkCells * P.field.cellPx
    ctx.fillStyle = '#d9372c'; ctx.strokeStyle = '#2a0805'; ctx.lineWidth = Math.max(1, 1.5 / z)
    ctx.beginPath()
    for (const f of foes) { ctx.moveTo(f.x - h * 0.6, f.y - h * 1.4); ctx.lineTo(f.x + h * 0.6, f.y - h * 1.4); ctx.lineTo(f.x, f.y - h * 0.4); ctx.closePath() }
    ctx.fill(); ctx.stroke()
  }
  if (box !== null) {
    ctx.fillStyle = GOLD; ctx.strokeStyle = GOLD
    ctx.globalAlpha = RING_FILL_ALPHA; ctx.fillRect(Math.min(box.x0, box.x1), Math.min(box.y0, box.y1), Math.abs(box.x1 - box.x0), Math.abs(box.y1 - box.y0))
    ctx.globalAlpha = 0.9; ctx.lineWidth = 2 / z
    ctx.strokeRect(Math.min(box.x0, box.x1), Math.min(box.y0, box.y1), Math.abs(box.x1 - box.x0), Math.abs(box.y1 - box.y0))
  }
  ctx.restore()
}

/** 상성 표 하나 (판 px · 적 대 머리 위) — up 이면 고른 무리가 이 적을 이긴다(초록 ▲) · 아니면 이 적이 고른 무리를 이긴다(빨강 ▼) · big 은 마우스를 올린 적·겨눈 적 */
/** up: 고른 무리가 이긴다(▲) · 진다(▼) · null 이면 상성은 비기고 비탈 눈금만 · slope: 1 그 적이 높은 터 위(오르막 · 우리에게 불리) · -1 우리가 높은 터 위(내리막) · 0 같은 높이 */
export interface Odds { x: number; y: number; up: boolean | null; big: boolean; slope: -1 | 0 | 1 }
const SLOPE_UP = '#ffb08a', SLOPE_DOWN = '#9fe0a6'
const ODDS_UP = '#5fd068', ODDS_DOWN = '#e0473a', ODDS_BIG = 1.8

/** 시험판(?mvp): 고른 무리와 적 대 사이의 상성 표 (글 없이 세모만 · 엔진 상성 표 그대로를 넘겨 받는다) */
export function drawOdds(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, odds: readonly Odds[]): void {
  if (odds.length === 0) return
  const z = cam.zoom
  // 화면에서 같은 크기 (멀리 봐도 읽히게)
  const F = P.field, compact = compactCombatMarks(vp)
  const view = compact ? fieldView(cam, vp) : null
  const base = F.oddsMarkPx * (view ? F.compactMarksScalePermille / 1000 : 1) / z
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2)
  ctx.scale(z, z)
  ctx.translate(-cam.x, -cam.y)
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(1, 1.5 / z)
  ctx.strokeStyle = '#0b0f08'
  const distance = (o: Odds): number => (o.x - cam.x) ** 2 + (o.y - cam.y) ** 2
  const marks = view ? [...odds].sort((a, b) => Number(b.big) - Number(a.big) || distance(a) - distance(b)) : odds
  let count = 0
  for (const o of marks) {
    const h = o.big ? base * ODDS_BIG : base, w = h * 0.62
    if (view) {
      if (count >= F.compactOddsMax) break
      if (!reserveCombatMark({ left: o.x - w, right: o.x + w + (o.slope ? h : 0), top: o.y - h, bottom: o.y }, view, z)) continue
      count++
    }
    if (o.up !== null) {
      ctx.fillStyle = o.up ? ODDS_UP : ODDS_DOWN
      ctx.beginPath()
      if (o.up) { ctx.moveTo(o.x, o.y - h); ctx.lineTo(o.x + w, o.y); ctx.lineTo(o.x - w, o.y) }
      else { ctx.moveTo(o.x - w, o.y - h); ctx.lineTo(o.x + w, o.y - h); ctx.lineTo(o.x, o.y) }
      ctx.closePath(); ctx.fill(); ctx.stroke()
    }
    // 비탈 눈금: 세모 오른쪽에 비스듬한 막대 — 오르는 비탈(/ 주황)이면 우리에게 불리 · 내리는 비탈(\ 초록)이면 유리
    if (o.slope !== 0) {
      const x0 = o.x + w + h * 0.25, x1 = x0 + h * 0.7
      ctx.save(); ctx.lineWidth = Math.max(2, 3 / z); ctx.strokeStyle = o.slope > 0 ? SLOPE_UP : SLOPE_DOWN
      ctx.beginPath()
      if (o.slope > 0) { ctx.moveTo(x0, o.y); ctx.lineTo(x1, o.y - h) } else { ctx.moveTo(x0, o.y - h); ctx.lineTo(x1, o.y) }
      ctx.stroke(); ctx.restore()
    }
  }
  ctx.restore()
}

/** 시험판(?mvp)의 길 하나 — 무리 g 의 가운데에서 마디들까지 (판 px) · sel 이면 굵게 */
export interface Path { g: number; pts: readonly { x: number; y: number }[]; sel: boolean }
/** 무리마다 길 색 (g 0 앞줄 · 1 활 · 2 위 날개 · 3 장수 · 4 아래 날개) — 땅 위에서 서로 갈린다 */
const PATH_COLORS = ['#9fc4ff', '#b7f08a', '#ffb35c', GOLD, '#f08ad8']

/** 땅에 그리는 길 (멈춘 동안에도 보인다) — 무리 색 점선 · 마디마다 작은 점 */
export function drawPaths(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, paths: readonly Path[]): void {
  if (paths.length === 0) return
  const z = cam.zoom
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2)
  ctx.scale(z, z)
  ctx.translate(-cam.x, -cam.y)
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  for (const p of paths) {
    const color = PATH_COLORS[p.g] ?? GOLD
    ctx.strokeStyle = color; ctx.fillStyle = color
    ctx.globalAlpha = p.sel ? 0.95 : 0.6
    ctx.lineWidth = (p.sel ? 3 : 2) / z
    ctx.setLineDash([8 / z, 6 / z])
    ctx.beginPath()
    p.pts.forEach((q, i) => { if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y) })
    ctx.stroke()
    ctx.setLineDash([])
    for (let i = 1; i < p.pts.length; i++) { ctx.beginPath(); ctx.arc(p.pts[i]!.x, p.pts[i]!.y, 4 / z, 0, FULL_TURN); ctx.fill() }
  }
  ctx.restore()
}

/** 시험판(?mvp)의 화살비 자리 (판 px) — 찍기 전(placed false)은 마우스를 따라가고 · ok 아니면(활이 닿는 거리 밖 · 다가간 뒤 쏜다) 점선 · 찍은 뒤는 frac(남은 몫)만큼 줄어드는 안쪽 고리 */
/** 활이 걸어갈 길 (판 px · 가장 가까운 활 대 → 닿기 시작하는 자리) */
export interface VolleyPath { x0: number; y0: number; x1: number; y1: number }
/** ok 닿는 땅 안(초록) · 아니면 붉은 고리와 X · path 가 있으면 활이 걸어갈 점선 */
export interface Volley { x: number; y: number; r: number; ok: boolean; placed: boolean; frac: number; path?: VolleyPath | null }
const VOLLEY_COLOR = '#7fe07a', VOLLEY_FAR = '#ff6a4a', VOLLEY_PLACED = '#cfe6ff'
export interface Reach { x: number; y: number; height: number; mvp: boolean; rain: boolean; volley: boolean; /** 병종 — 돌팔매병은 짧다 */ kind?: string }

export function reachRadius(c: Reach, targetHeight: number): number {
  return kindReach(c.kind, bowDistance(c.height, targetHeight, c.mvp, c.rain, c.volley)) * P.field.cellPx / P.field.unit
}

const samplesPerCell = 3
let zone: { canvas: HTMLCanvasElement; cells: Readonly<Uint8Array>; key: string; x: number; y: number; width: number; height: number } | null = null

/** Sample the union in world space, including disconnected patches beyond a ridge. The
 * camera can pan and zoom without rebuilding this texture. Its feather straddles the true cutoff. */
export function drawVolleyZone(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, cs: readonly Reach[], cells: Readonly<Uint8Array>, rows: number, tableland?: 0 | 1): void {
  if (!cs.length) return
  const f = P.field, step = f.cellPx / samplesPerCell, unit = f.unit
  const key = [rows, unit, f.cellPx, f.bowRangeCells, f.bowHighReachPermille, f.mvpBowHighReachPermille,
    f.mvpBowUpReachPermille, f.mvpRainBowPermille, f.volleyReachPermille, f.slingerReachPermille, f.mvpZoneEdgePx,
    ...cs.flatMap(c => [c.x, c.y, c.height, +c.mvp, +c.rain, +c.volley, c.kind === 'slinger' ? 1 : 0])].join(',')
  if (!zone || zone.cells !== cells || zone.key !== key) {
    const feather = f.cellPx / 2 + f.mvpZoneEdgePx * 2
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
    const profiles = new Map<string, Float32Array>()
    const radii = cs.map(c => {
      const max = reachRadius(c, 0) + feather
      left = Math.min(left, c.x - max); right = Math.max(right, c.x + max)
      top = Math.min(top, c.y - max); bottom = Math.max(bottom, c.y + max)
      const pk = `${c.height}${c.kind === 'slinger' ? 's' : ''}`
      let profile = profiles.get(pk)
      if (!profile) {
        profile = Float32Array.from({length: 1001}, (_, h) => reachRadius(c, h))
        profiles.set(pk, profile)
      }
      return profile
    })
    const x0 = Math.max(0, Math.floor(left / step)), y0 = Math.max(0, Math.floor(top / step))
    const x1 = Math.min(cells.length / rows * samplesPerCell, Math.ceil(right / step))
    const y1 = Math.min(rows * samplesPerCell, Math.ceil(bottom / step))
    const w = x1 - x0, h = y1 - y0
    if (w <= 0 || h <= 0) return
    const canvas = zone?.canvas ?? document.createElement('canvas')
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    const g = canvas.getContext('2d')
    if (!g) return
    const img = g.createImageData(w, h)
    for (let iy = 0; iy < h; iy++) for (let ix = 0; ix < w; ix++) {
      const col = (x0 + ix + .5) / samplesPerCell, row = (y0 + iy + .5) / samplesPerCell
      const targetHeight = elevationAt(cells, rows, Math.round(col * unit), Math.round(row * unit), tableland)
      const px = col * f.cellPx, py = row * f.cellPx
      let depth = -Infinity
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i]!, dx = px - c.x, dy = py - c.y
        depth = Math.max(depth, radii[i]![targetHeight]! - Math.sqrt(dx * dx + dy * dy))
        if (depth >= feather) break
      }
      if (depth <= -feather) continue
      const rim = Math.max(0, 1 - Math.abs(depth) / feather)
      const j = 4 * (iy * w + ix)
      img.data[j] = 159 + 58 * rim; img.data[j+1] = 208 + 31 * rim; img.data[j+2] = 255
      img.data[j+3] = 50 * rim*rim
    }
    g.putImageData(img, 0, 0)
    zone = {canvas, cells, key, x:x0*step, y:y0*step, width:w*step, height:h*step}
  }
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2)
  ctx.scale(cam.zoom, cam.zoom)
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(zone.canvas, zone.x - cam.x, zone.y - cam.y, zone.width, zone.height)
  ctx.restore()
}
export function drawVolley(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, vs: readonly Volley[]): void {
  if (vs.length === 0) return
  const z = cam.zoom
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2)
  ctx.scale(z, z)
  ctx.translate(-cam.x, -cam.y)
  for (const v of vs) {
    const color = v.placed ? VOLLEY_PLACED : v.ok ? VOLLEY_COLOR : VOLLEY_FAR
    // 걸어갈 길: 가장 가까운 활 대에서 닿기 시작하는 자리까지 점선 · 끝에 작은 점
    if (v.path) {
      const p = v.path
      ctx.globalAlpha = 0.9; ctx.strokeStyle = VOLLEY_FAR; ctx.lineWidth = Math.max(1.5, 2.5 / z)
      ctx.setLineDash([6 / z, 6 / z]); ctx.beginPath(); ctx.moveTo(p.x0, p.y0); ctx.lineTo(p.x1, p.y1); ctx.stroke(); ctx.setLineDash([])
      ctx.beginPath(); ctx.arc(p.x1, p.y1, 4 / z, 0, FULL_TURN); ctx.fillStyle = VOLLEY_FAR; ctx.fill()
    }
    if (!v.ok && !v.placed) {
      // 닿지 않는 자리: 고리 안에 X
      const s = v.r * 0.45
      ctx.globalAlpha = 0.95; ctx.strokeStyle = VOLLEY_FAR; ctx.lineWidth = Math.max(2, 3.5 / z)
      ctx.beginPath(); ctx.moveTo(v.x - s, v.y - s); ctx.lineTo(v.x + s, v.y + s); ctx.moveTo(v.x + s, v.y - s); ctx.lineTo(v.x - s, v.y + s); ctx.stroke()
    }
    ctx.beginPath(); ctx.arc(v.x, v.y, v.r, 0, FULL_TURN)
    ctx.fillStyle = color; ctx.globalAlpha = v.placed ? 0.16 : v.ok ? 0.22 : 0.1; ctx.fill()
    ctx.globalAlpha = 0.95; ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, (v.placed ? 2.5 : 3.5) / z)
    ctx.setLineDash(v.ok || v.placed ? [] : [10 / z, 7 / z]); ctx.stroke(); ctx.setLineDash([])
    if (v.placed && v.frac > 0) {
      ctx.beginPath(); ctx.arc(v.x, v.y, v.r * v.frac, 0, FULL_TURN)
      ctx.globalAlpha = 0.75; ctx.lineWidth = Math.max(1, 1.8 / z); ctx.stroke()
    }
  }
  ctx.restore()
}

/** 시험판(?mvp): 달아나는 대 위의 흰 깃 (판 px · 못 고르는 대 · 장수가 곁에 가야 다시 선다) */
export function drawWhiteFlags(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, pts: readonly { x: number; y: number }[], flag: HTMLImageElement | null): void {
  if (pts.length === 0 || !flag) return
  const z = cam.zoom, h = Math.max(16 / z, P.field.markPoleCells * P.field.cellPx)
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y)
  const width = h * flag.naturalWidth / flag.naturalHeight
  for (const p of pts) ctx.drawImage(flag, p.x - width / 2, p.y - h, width, h)
  ctx.restore()
}

/** 시험판(?mvp): 장수 체력 고리 — 발밑 둘레에 남은 체력만큼 호 (그 편 색 · 3분의 1 아래면 붉게) */
export interface HeroHp { x: number; y: number; frac: number; side: 0 | 1 }
export function drawHeroHp(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, hs: readonly HeroHp[]): void {
  if (hs.length === 0) return
  const z = cam.zoom, r = P.field.ringHeroCells * P.field.cellPx * 0.9
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y)
  for (const hh of hs) {
    ctx.lineWidth = Math.max(1.55, 2.35 / z)
    ctx.strokeStyle = '#211b15c0'
    ctx.beginPath(); ctx.ellipse(hh.x, hh.y, r, r * 0.45, 0, 0, FULL_TURN); ctx.stroke()
    ctx.strokeStyle = hh.frac < 1 / 3 ? '#ff765f' : hh.side === 0 ? '#e8be79' : '#d37e72'
    ctx.beginPath(); ctx.ellipse(hh.x, hh.y, r, r * 0.45, 0, -HALF_TURN / 2, -HALF_TURN / 2 + FULL_TURN * Math.max(0, Math.min(1, hh.frac))); ctx.stroke()
  }
  ctx.restore()
}

/**
 * 시험판(?mvp): 우리 무리 깃 곁의 키 번호 (1~5 · 그 키로 고르는 무리가 판 어디 있는지 · 아래 명령 판 번호와 같다).
 * 깃은 판 그림(view.ts)이 세운다 — tip 이 그 깃 천 끝 자리 (판 px). 깃이 없는 무리(원군)는 여기서 같은 모양의 깃을 세운다.
 * 노란 숫자 딱지 대신 깃 곁에 작은 번호 (고른 무리는 금빛) — 12-01 아트 판정
 */
export interface KeyTag { x: number; y: number; label: string; sel: boolean; tip?: { x: number; y: number; h: number } | undefined }
/** 앞줄 덩어리 머리 위의 명령 그림 (방진·돌격) — 화면에서 늘 같은 크기 · 고른 덩어리는 조금 크다 */
export function drawBlockOrders(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, marks: readonly { x: number; y: number; img: HTMLImageElement | null; sel: boolean }[]): void {
  if (marks.length === 0) return
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y)
  for (const m of marks) {
    if (!m.img) continue
    const s = P.field.blockOrderPx * (m.sel ? 1.2 : 1) / cam.zoom
    ctx.drawImage(m.img, m.x - s / 2, m.y - s, s, s)
  }
  ctx.restore()
}
export function drawKeyTags(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, tags: readonly KeyTag[]): void {
  if (tags.length === 0) return
  const z = cam.zoom, fs = P.field.flagNumPx / z
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y)
  for (const k of tags) {
    const x = k.tip?.x ?? k.x, y = k.tip ? k.tip.y + k.tip.h * 0.5 : k.y
    ctx.font = `800 ${fs}px system-ui,sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'; ctx.lineWidth = 3 / z; ctx.strokeStyle = '#140f08'
    ctx.strokeText(k.label, x + 3 / z, y)
    ctx.fillStyle = k.sel ? GOLD : '#fff7e6'; ctx.fillText(k.label, x + 3 / z, y)
  }
  ctx.restore()
}


/**
 * 감은 밧줄 한 다발 꼴 — 24칸 판(끝 상자 mainHud ROPE 그림과 같은 수) · 매단 꼭지(12, 1)에서 짧은 줄이 내려와 매듭 · 그 아래 엇갈린 고리 둘 · 늘어진 끝 하나.
 * 고리 하나에 비스듬한 꼬리를 붙이면 돋보기·숫자 6 으로 읽혀서(12-01 화면 판정) 고리 둘을 겹쳐 「감은 줄」로 읽히게 했다
 */
const ROPE_BOX = 24, ROPE_TOP_X = 12, ROPE_TOP_Y = 1
const ROPE_DROP = [10, 4, 12, 6.5] as const
const ROPE_KNOT = [10, 6, 4, 3] as const
const ROPE_COILS = [[11, 13.5, 8, 5], [13, 15.5, 7.5, 4.6]] as const
const ROPE_END = [18, 18.5, 20, 21, 18.5, 23] as const
const ROPE_DASH = 2.2, ROPE_GAP = 1.1
/**
 * 본편 전장: 사로잡을 수 있는 적장 머리 위 밧줄 다발 (글 없이 그림 · 금빛 · 살짝 흔들림 · BATTLE-LIVE 「사로잡기」).
 * 부르는 쪽(field-main capMarkAt)이 판정과 같은 셈(fieldCaptureOdds)으로 「우리 칼이 적장 곁에 붙었고 적이 무너지는 중」일 때만 자리를 넘긴다.
 * at = 매단 꼭지 자리(판 px) · 화면에서는 늘 capMarkPx 크기 · 꼭지를 축으로 capMarkSwayDeg 만큼 흔들린다 (nowMs = 그리는 시계)
 */
/** 도하 후 약해진 대는 피해 숫자가 없는 순간에도 부대 옆에 표시한다. */
export function drawCrossingRecovery(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, troops: readonly { x: number; y: number; frac: number }[], label: string): void {
  if (troops.length === 0) return
  ctx.save()
  ctx.font = 'bold 13px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const width = Math.ceil(ctx.measureText(label).width) + 14
  const drawn: { x: number; y: number }[] = []
  for (const troop of troops) {
    const at = toScreen(cam, vp, troop.x, troop.y)
    if (at.x < 0 || at.x > vp.w || at.y < 0 || at.y > vp.h) continue
    const x = Math.max(width / 2 + 2, Math.min(vp.w - width / 2 - 2, at.x))
    const y = Math.max(58, at.y - 16)
    const full = !drawn.some(p => Math.abs(p.x - x) < width + 3 && Math.abs(p.y - y) < 24)
    if (full) drawn.push({ x, y })
    const w = full ? width : 18
    const mid = full ? x : at.x
    const top = full ? y - 12 : at.y + 2
    ctx.fillStyle = '#2d160d'
    ctx.fillRect(mid - w / 2, top, w, 20)
    ctx.strokeStyle = '#ffbd78'
    ctx.lineWidth = 1
    ctx.strokeRect(mid - w / 2, top, w, 20)
    ctx.fillStyle = '#fff1d8'
    ctx.fillText(full ? label : '↓', mid, top + 9)
    ctx.fillStyle = '#ffb25f'
    ctx.fillRect(mid - w / 2 + 1, top + 17, Math.max(0, Math.min(1, troop.frac)) * (w - 2), 2)
  }
  ctx.restore()
}

export function drawCapMark(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, at: { x: number; y: number } | null, nowMs: number): void {
  if (at === null) return
  const z = cam.zoom, F = P.field, s = F.capMarkPx / ROPE_BOX / z
  const sway = F.capMarkSwayDeg / 180 * HALF_TURN * Math.sin(nowMs / F.capMarkSwayMs * FULL_TURN)
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y)
  ctx.translate(at.x, at.y); ctx.rotate(sway); ctx.scale(s, s); ctx.translate(-ROPE_TOP_X, -ROPE_TOP_Y)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const rope = (): void => {
    ctx.beginPath()
    ctx.moveTo(ROPE_TOP_X, ROPE_TOP_Y); ctx.quadraticCurveTo(ROPE_DROP[0], ROPE_DROP[1], ROPE_DROP[2], ROPE_DROP[3])
    for (const [x, y, rx, ry] of ROPE_COILS) { ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, ry, 0, 0, FULL_TURN) }
    ctx.moveTo(ROPE_END[0], ROPE_END[1]); ctx.quadraticCurveTo(ROPE_END[2], ROPE_END[3], ROPE_END[4], ROPE_END[5])
  }
  // 어두운 테 → 금빛 줄 → 꼬임(끊은 점선) → 매듭
  rope(); ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 4; ctx.stroke()
  rope(); ctx.strokeStyle = GOLD; ctx.lineWidth = 2.2; ctx.stroke()
  ctx.setLineDash([ROPE_DASH, ROPE_GAP]); rope(); ctx.strokeStyle = '#a8742a'; ctx.lineWidth = 0.9; ctx.stroke(); ctx.setLineDash([])
  ctx.fillStyle = '#8a5a22'; ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.rect(ROPE_KNOT[0], ROPE_KNOT[1], ROPE_KNOT[2], ROPE_KNOT[3]); ctx.fill(); ctx.stroke()
  ctx.restore()
}

/** 놓기 전에 전열의 실제 목표와 병사 자리·방향을 지면에 겹쳐 보인다. */
export function drawMovePreview(ctx: CanvasRenderingContext2D, vp: Viewport, cam: Cam, targets: readonly MoveTarget[]): void {
  if (!targets.length) return
  const z = cam.zoom, scale = P.field.cellPx / P.field.unit
  ctx.save()
  ctx.translate(vp.w / 2, vp.h / 2)
  ctx.scale(z, z)
  ctx.translate(-cam.x, -cam.y)
  const clear = targets.every(p => p.clear)
  for (const p of targets) {
    const [u, v] = fieldFacing(p.dir)
    const width = p.bw * scale, depth = p.bd * scale
    const slots = Math.max(4, Math.floor(width * depth * z * z / 24))
    const n = Math.min(p.men, 28, slots)
    const rows = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * depth / width))))
    const cols = Math.ceil(n / rows)
    const front = depth / 2
    const size = Math.max(0.65 / z, Math.min(1.65 / z, Math.min(depth / rows, width / cols) * 0.23))
    ctx.save()
    ctx.translate(p.u * scale, p.v * scale)
    ctx.rotate(Math.atan2(v, u))
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let i = 0; i < n; i++) {
      const x = front - (Math.floor(i / cols) + 0.5) * depth / rows
      const y = (i % cols + 0.5) * width / cols - width / 2
      ctx.moveTo(x - size, y - size)
      ctx.lineTo(x + size, y)
      ctx.lineTo(x - size, y + size)
    }
    const tip = front + 12 / z, wing = 4 / z
    ctx.moveTo(front, 0); ctx.lineTo(tip, 0)
    ctx.moveTo(tip - wing, -wing); ctx.lineTo(tip, 0); ctx.lineTo(tip - wing, wing)
    ctx.globalAlpha = 0.9
    ctx.strokeStyle = '#25261b'
    ctx.lineWidth = 3.3 / z
    ctx.stroke()
    ctx.strokeStyle = clear ? '#e5efbd' : '#ffbca6'
    ctx.lineWidth = 1.45 / z
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}
