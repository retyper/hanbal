/**
 * 생포 연출 (12-01 · LAUNCH-PLAN 「할 일 2」 · 예고편 첫 3초) — 사로잡음이 **정해진 뒤에만** 초상 카드(쇠창살) 앞에 3초 남짓.
 * 사람 없는 그 싸움터 바탕 위에 맞아 휘청이는 적장(띠 맞음 칸)과 그 앞에 선 우리 장수(서기 칸).
 * 우리 장수 손에서 오랏줄이 날아가고(마디를 이은 줄 · 베를레) 카메라가 적장 쪽으로 당겨 든다 → 줄이 몸통을 세 번 가로로 두르며 조여 든다
 * (감길 때마다 움찔 · 먼지 낱알 · 작은 흔들림 · 옷이 파인 그림자) → 우리 장수가 뒤로 젖혀 당기고 줄이 팽팽해지며 「탁」(히트스톱 · 카메라 톡 · 가장자리 어둠이 조여 듦 · 짧은 번쩍)
 * → 적장이 발을 축으로 주저앉으며 윗몸을 숙인다 → 카드로 넘어간다.
 *
 * 그림은 모두 있는 것 — 띠(anim-px · 2배 띠가 승인된 장수는 그것) · 싸움터 바탕(battle/) · 먼지(fx/dust.png). 줄·어둠·번쩍은 코드가 그린다.
 * 띠에 무릎 꿇은 칸이 없다 — 쓰러짐 칸(19)은 송비·대소 모두 누운 칸이라 맞음 칸(18)을 눌러 주저앉힌다.
 * 판·정산은 읽지도 않는다 — 부르는 쪽(app.ts ceremonyFx)이 규칙이 사로잡았다고 한 장수만 넘긴다.
 * 시계는 rAF 가 주는 시각의 차이만 쓴다(모듈 위에서 시각을 잡아 두지 않는다 — 예고편 녹화기의 얼린 시계에서도 같은 그림). 숨은 탭에선 rAF 가 멎어 함께 멎는다(규칙 4).
 * 화면 가득한 것은 캔버스 하나(바탕도 캔버스에 그린다 — 넓은 칸을 transform 으로 키우지 않는다 · 폰 그래픽 한도). 숫자는 모두 P.realm.captureFx.
 */
import { P } from '../../tune/params.ts'
import { HERO_HD, HERO_HD_SHEETS } from '../../raid/hero-hd.ts'

/** 띠 한 장 — file 은 realm/ 아래 길(genArtOf().file) · body 는 칸 높이 가운데 몸 키 몫(genArtOf().body) */
export interface CapFxFig { readonly file: string; readonly body: number }
export interface CapFxCast {
  /** realm/ 그림 길 머리 */
  readonly art: string
  /** 바탕 그림 주소 (사람 없는 싸움터) */
  readonly bg: string
  readonly foe: CapFxFig
  /** 사로잡은 우리 장수 — 없으면(장수 없이 이긴 싸움) 적장만 · 줄은 화면 밖에서 */
  readonly us: CapFxFig | null
  /** 참이면 사로잡지 못한 판 — 적장이 버티다 줄을 끊고 뒤로 뛰어 물러난다 (형 12-14) */
  readonly escaped?: boolean
}
export type CapFxCue = 'throw' | 'wrap' | 'snap' | 'break'
export interface CapFxHooks {
  /** 소리 — i 는 감김 차례(0~2) */
  readonly sound: (cue: CapFxCue, i: number) => void
  readonly buzz: (pattern: readonly number[]) => void
  /** 저사양 — 먼지·짚 올 절반 · 흔들림 끔 · 화소 1배 */
  readonly low: boolean
}

export const CAPFX_CSS = `
.capfx { position: absolute; inset: 0; z-index: 76; overflow: hidden; background: #0d0f0c; cursor: var(--cur-ptr, pointer); animation: capfxIn .22s ease-out both; }
.capfx.out { animation: capfxOut var(--fo, .34s) ease-in forwards; pointer-events: none; }
.capfx canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
@keyframes capfxIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes capfxOut { to { opacity: 0; } }
`

interface Sheet { readonly img: HTMLImageElement; readonly cw: number; readonly ch: number; readonly cols: number }
/** 한 칸의 잰 값 (칸 화소) — 발(맨 아래 불투명 줄) · 몸통 가운데 x · 높이마다 몸통 좌우 끝 */
interface Measure { readonly feet: number; readonly cx: number; readonly run: (y: number) => readonly [number, number] }
interface XY { x: number; y: number }

const loadImg = (src: string): HTMLImageElement => { const im = new Image(); im.decoding = 'async'; im.src = src; return im }
const sheetGeo = (art: string, file: string): { src: string; cell?: readonly [number, number]; cols?: number } => {
  const hd = HERO_HD[file]
  const g = hd !== undefined ? HERO_HD_SHEETS[hd] : undefined
  return hd !== undefined && g !== undefined ? { src: art + hd, cell: g.cell, cols: g.cols } : { src: art + file }
}
const toSheet = (img: HTMLImageElement, geo: { cell?: readonly [number, number]; cols?: number }): Sheet =>
  geo.cell !== undefined && geo.cols !== undefined
    ? { img, cw: geo.cell[0], ch: geo.cell[1], cols: geo.cols }
    : { img, cw: img.naturalWidth / 20, ch: img.naturalHeight, cols: 20 }
const cellXY = (s: Sheet, n: number): readonly [number, number] => [(n % s.cols) * s.cw, Math.floor(n / s.cols) * s.ch]

/** 칸의 불투명 화소를 재서 발·몸통 너비를 안다 — 못 재면(그림이 막힘) 칸 가운데·바닥으로 */
function measure(s: Sheet, n: number, body: number): Measure {
  const w = Math.max(1, Math.round(s.cw)), h = Math.max(1, Math.round(s.ch))
  const fallback: Measure = { feet: h - 1, cx: w / 2, run: () => [w / 2 - h * body * 0.11, w / 2 + h * body * 0.11] }
  try {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })
    if (g === null) return fallback
    const [sx, sy] = cellXY(s, n)
    g.drawImage(s.img, sx, sy, s.cw, s.ch, 0, 0, w, h)
    const a = g.getImageData(0, 0, w, h).data
    const on = (x: number, y: number): boolean => x >= 0 && x < w && y >= 0 && y < h && a[(y * w + x) * 4 + 3]! > 60
    let feet = -1
    for (let y = h - 1; y >= 0 && feet < 0; y--) for (let x = 0; x < w; x++) if (on(x, y)) { feet = y; break }
    if (feet < 0) return fallback
    const bh = h * body
    // 몸통 가운데 — 발 위 30~70% 띠의 불투명 화소 무게 중심 (무기 끝은 띠 밖이라 덜 끌린다)
    let sx2 = 0, n2 = 0
    for (let y = Math.round(feet - bh * 0.7); y <= feet - bh * 0.3; y++) for (let x = 0; x < w; x++) if (on(x, y)) { sx2 += x; n2++ }
    const cx = n2 > 0 ? sx2 / n2 : w / 2
    const lo = bh * 0.07, hi = bh * 0.19
    const run = (yy: number): readonly [number, number] => {
      const y = Math.round(yy)
      let x0 = Math.round(cx)
      if (!on(x0, y)) { let k = 1; while (k < w * 0.12 && !on(x0 - k, y) && !on(x0 + k, y)) k++; x0 = on(x0 - k, y) ? x0 - k : x0 + k }
      if (!on(x0, y)) return [cx - bh * 0.11, cx + bh * 0.11]
      // 두 화소까지의 틈은 건너 이어진 몸으로 본다
      const reach = (d: number): number => { let x = x0, gap = 0; while (x + d >= 0 && x + d < w && gap <= 2) { x += d; gap = on(x, y) ? 0 : gap + 1 } return x - d * gap }
      const l = reach(-1), r = reach(1)
      // 가운데는 몸통 가운데에 묶는다 — 팔을 벌린 칸에서 고리마다 옆으로 어긋나 X 자로 엇갈렸다 (대소 · 둘째 손질)
      const mid = cx + Math.max(-bh * 0.03, Math.min(bh * 0.03, (l + r) / 2 - cx)), half = Math.min(hi, Math.max(lo, (r - l) / 2))
      return [mid - half, mid + half]
    }
    return { feet, cx, run }
  } catch {
    return fallback
  }
}

/** 정해진 수열 (0~1) — 같은 연출은 늘 같은 먼지 */
const hash = (i: number, k: number): number => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }
const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) * (1 - u) * (1 - u))
const inOut = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u))
const clamp01 = (u: number): number => Math.max(0, Math.min(1, u))
const DEG = Math.PI / 180

interface Pt { x: number; y: number; px: number; py: number }
interface Mote { x: number; y: number; vx: number; vy: number; r: number; born: number; life: number; spin: number; fiber: boolean }

/** 오랏줄 — 그림자 한 겹 · 짙은 삼 빛 · 밝은 올을 비스듬히 번갈아(꼬임) */
function drawRope(g: CanvasRenderingContext2D, pts: readonly XY[], w: number): void {
  if (pts.length < 2) return
  const path = (dx: number, dy: number): void => { g.beginPath(); g.moveTo(pts[0]!.x + dx, pts[0]!.y + dy); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]!.x + dx, pts[i]!.y + dy) }
  g.lineCap = 'round'; g.lineJoin = 'round'
  path(0, w * 0.7); g.strokeStyle = 'rgba(0,0,0,.38)'; g.lineWidth = w; g.stroke()
  path(0, 0); g.strokeStyle = '#5b3c1f'; g.lineWidth = w; g.stroke()
  g.strokeStyle = '#8c6434'; g.lineWidth = w * 0.5; g.stroke()
  // 꼬임 — 줄을 따라 고르게 비스듬한 올 (두 색이 번갈아 보이게)
  const step = w * 1.05
  let carry = 0
  g.strokeStyle = '#d2ae6c'; g.lineWidth = Math.max(0.8, w * 0.3)
  g.beginPath()
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy)
    if (len < 1e-3) continue
    const tx = dx / len, ty = dy / len, nx = -ty, ny = tx
    let s = step - carry
    while (s <= len) {
      const x = a.x + tx * s, y = a.y + ty * s
      g.moveTo(x + nx * w * 0.42 - tx * w * 0.32, y + ny * w * 0.42 - ty * w * 0.32)
      g.lineTo(x - nx * w * 0.42 + tx * w * 0.32, y - ny * w * 0.42 + ty * w * 0.32)
      s += step
    }
    carry = len - (s - step)
  }
  g.stroke()
}

/**
 * 연출을 띄운다. cardNow 는 카드를 깔 때(연출이 걷히기 시작할 때 · 건너뛸 때 · 그림이 안 올 때) 한 번 부른다.
 * 돌려주는 함수는 연출을 곧바로 걷는다(카드는 깔지 않는다).
 */
export function playCaptureFx(host: HTMLElement, cast: CapFxCast, hooks: CapFxHooks, cardNow: () => void): () => void {
  const C = P.realm.captureFx
  const el = document.createElement('div')
  el.className = 'capfx'
  el.setAttribute('role', 'presentation')
  el.style.setProperty('--fo', `${C.fadeS}s`)
  el.innerHTML = `<canvas></canvas>`
  host.appendChild(el)
  const cv = el.querySelector('canvas')!
  const g = cv.getContext('2d')
  const fg = sheetGeo(cast.art, cast.foe.file)
  const ug = cast.us !== null ? sheetGeo(cast.art, cast.us.file) : null
  const foeImg = loadImg(fg.src), usImg = ug !== null ? loadImg(ug.src) : null
  const bgImg = loadImg(cast.bg), dustImg = loadImg(`${cast.art}fx/dust.png`)

  let raf = 0, last = -1, waited = 0, t = 0, carded = false, gone = false
  const card = (): void => { if (!carded) { carded = true; cardNow() } }
  const remove = (): void => {
    if (gone) return
    gone = true
    cancelAnimationFrame(raf)
    el.remove()
  }
  // 누르면 건너뛴다 — click 으로 받아 그 누름이 뒤에 깔린 카드의 「확인」까지 가지 않게
  el.addEventListener('click', (e) => { e.stopPropagation(); remove(); card() })
  if (g === null) { remove(); card(); return remove }

  // ── 시간표 (초 · 보이는 시계) ──
  const wrapAt = (i: number): number => C.throwAt + C.throwS + i * (C.wrapS + C.wrapGapS)
  const nWrap = C.wrapHeights.length
  const wrapsEnd = wrapAt(nWrap - 1) + C.wrapS
  const tightAt = wrapsEnd + C.tightGapS
  const esc = cast.escaped === true, tightS = esc ? C.escTightS : C.tightS
  const snapAt = tightAt + tightS
  /** 진짜 시계에서 「탁」 멈춤이 끝나는 때 */
  const stopEnd = snapAt + C.hitstopS
  const cardAt = stopEnd + (esc ? C.escHopS : Math.max(C.droopS, C.crouchS)) + C.holdS
  /** 보이는 시계 — 「탁」 멈춤 동안 서 있다 */
  const vis = (x: number): number => (x < snapAt ? x : x < stopEnd ? snapAt : x - C.hitstopS)
  const hits: number[] = [...Array.from({ length: nWrap }, (_, i) => wrapAt(i) + C.wrapS), snapAt]
  const SNAP = hits.length - 1

  // ── 자리 (세계 = 당기기 전 화면 좌표 · 그림이 오면 잰다 · 화면 크기가 바뀌면 다시) ──
  let W = 0, H = 0, dpr = 1
  let foe: { s: Sheet; m: Measure; sc: number; x: number; y: number; bodyPx: number } | null = null
  let us: { s: Sheet; sc: number; x: number; y: number; feet: number; cx: number; bodyPx: number; bh: number } | null = null
  let foeMeasure: Measure | null = null, foeSheet: Sheet | null = null, usSheet: Sheet | null = null
  const layout = (): void => {
    W = Math.max(1, el.clientWidth); H = Math.max(1, el.clientHeight)
    dpr = Math.min(hooks.low ? 1 : 2, window.devicePixelRatio || 1)
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    coils.length = 0
    if (foeSheet !== null && foeMeasure !== null) {
      const bodyPx = Math.min(H * C.foeBodyH, W * C.maxBodyW)
      foe = { s: foeSheet, m: foeMeasure, sc: bodyPx / (foeSheet.ch * cast.foe.body), x: W * C.foeX, y: H * C.groundY, bodyPx }
    }
    if (usSheet !== null && cast.us !== null) {
      const bodyPx = Math.min(H * C.usBodyH, W * C.maxBodyW * (C.usBodyH / C.foeBodyH))
      const um = measure(usSheet, 0, cast.us.body)
      us = { s: usSheet, sc: bodyPx / (usSheet.ch * cast.us.body), x: W * C.usX, y: H * C.groundY, feet: um.feet, cx: um.cx, bodyPx, bh: usSheet.ch * cast.us.body }
    }
  }

  // ── 카메라 — 처음엔 넓게 · 줄이 날아가는 동안 적장 쪽으로 당겨 든다 · 「탁」 때 한 번 더 톡 ──
  const cam = (tv: number): { z: number; zb: number; F: XY; S: XY } => {
    const k = inOut((tv - C.camInAt) / C.camInS)
    const tok = tv >= snapAt ? Math.pow(1 - clamp01((tv - snapAt) / C.camTokS), 2) : 0
    const z = 1 + (C.camZoom - 1) * k + C.camTok * tok
    const F = { x: W * C.foeX, y: H * C.groundY }
    const S = { x: F.x + (W * C.camFoeX - F.x) * k, y: F.y + (H * C.camFoeY - F.y) * k }
    return { z, zb: 1 + (z - 1) * C.camBgShare, F, S }
  }

  // ── 줄 (베를레 마디) ──
  const N = Math.max(4, Math.round(C.ropeNodes))
  const rope: Pt[] = []
  let ropeLive = false, acc = 0, cutLen = 0
  const STEP = 1 / 120

  // ── 먼지·짚 올 ──
  const motes: Mote[] = []
  const spawned = new Set<number>()
  const spawn = (k: number, x: number, y: number, bodyPx: number, at: number): void => {
    const many = hooks.low ? 0.5 : 1, big = k === SNAP ? C.snapDust : 1
    const nd = Math.round(C.dustN * many * big), nf = k === SNAP ? Math.round(C.fiberN * many) : 0
    for (let i = 0; i < nd; i++) {
      const a = Math.PI * (1.05 + hash(k, i) * 0.9) // 위쪽 반원 (왼·오른쪽으로 퍼짐)
      const sp = bodyPx * (0.25 + hash(k, i + 40) * 0.45) * (k === SNAP ? 1.3 : 1)
      motes.push({ x: x + (hash(k, i + 9) - 0.5) * bodyPx * 0.3, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.45, r: bodyPx * (0.05 + hash(k, i + 70) * 0.06) * big, born: at, life: C.dustS * (0.7 + hash(k, i + 3) * 0.6) * (k === SNAP ? 1.3 : 1), spin: hash(k, i + 5) * 6.28, fiber: false })
    }
    for (let i = 0; i < nf; i++) {
      const a = Math.PI * (1 + hash(k + 9, i) * 1)
      const sp = bodyPx * (0.5 + hash(k + 9, i + 40) * 0.7)
      motes.push({ x, y: y - bodyPx * 0.55, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: bodyPx * (0.018 + hash(k + 9, i + 7) * 0.02), born: at, life: 0.45, spin: hash(k + 9, i + 2) * 6.28, fiber: true })
    }
  }

  /** 발이 축 — rot 은 돌림(우리 장수가 젖힘) · shear 는 발은 땅에 둔 채 윗몸만 옆으로 미는 기울임(적장이 숙임 · 돌리면 벌린 발 하나가 땅 밑으로 꺼졌다) */
  type Pose = { dx: number; dy: number; rot: number; sy: number; shear: number }
  /** 적장 몸 — 감길 때 움찔·눌림 · 조일 때 우리 쪽으로 끌림 · 「탁」 뒤 주저앉음과 숙임 (발이 축) */
  const foePose = (tv: number): Pose => {
    const f = foe!
    let dx = 0, sq = 0
    for (let k = 0; k < hits.length; k++) {
      const h = hits[k]!, big = k === SNAP
      if (tv < h) continue
      const u = tv - h, env = Math.exp(-C.joltDecay * u)
      dx += (big ? -1 : 1) * C.joltPx * f.bodyPx * env * Math.cos(2 * Math.PI * C.joltHz * u) * (big ? 0.6 : 1)
      sq += C.squash * env
    }
    // 들어올 때 한 번 휘청
    const enter = Math.exp(-C.joltDecay * tv) * Math.sin(2 * Math.PI * C.joltHz * 0.5 * tv) * C.joltPx * f.bodyPx * 1.4
    if (esc && tv >= tightAt) {
      const u = clamp01((tv - tightAt) / tightS), hop = clamp01((tv - snapAt) / C.escHopS), free = tv >= snapAt
      // 묶인 채 버틴다 — 점점 크게 비틀다가, 끊기면 뒤로 뛰어 물러난다
      const strain = free ? 0 : Math.sin((tv - tightAt) * 2 * Math.PI * C.joltHz * 1.4) * C.escStrain * u * f.bodyPx
      return { dx: strain + ease(hop) * C.escHop * f.bodyPx, dy: -4 * hop * (1 - hop) * C.escHopH * f.bodyPx, rot: 0, sy: free ? 1 - 0.1 * Math.exp(-C.joltDecay * (tv - snapAt - C.escHopS)) * (hop >= 1 ? 1 : 0) : 1 - 0.05 * u, shear: free ? -Math.tan(8 * DEG) * (1 - ease(hop)) : Math.tan(Math.sin((tv - tightAt) * 21) * 5 * u * DEG) }
    }
    const pull = ease(clamp01((tv - tightAt) / tightS)) * C.pullPx * f.bodyPx
    const cr = ease((tv - snapAt) / C.crouchS)
    const dr = ease((tv - snapAt) / C.droopS)
    return { dx: dx + enter - pull, dy: cr * C.droopSink * f.bodyPx, rot: 0, sy: (1 - Math.min(0.12, sq)) * (1 - C.crouch * cr), shear: Math.tan(dr * C.droopDeg * DEG) }
  }
  /** 우리 장수 — 줄이 팽팽해지면 뒤로 젖히며 반 걸음 물러난다 */
  const usPose = (tv: number): Pose => {
    const u = us!
    const p = ease((tv - tightAt) / (tightS + C.hitstopS * 0.5))
    if (esc && tv >= snapAt) { const b = ease((tv - snapAt) / C.escHopS); return { dx: -(C.usStepBack + b * C.escUsBack) * u.bodyPx, dy: 0, rot: -C.usLeanDeg * 2 * (1 - b) * DEG, sy: 1, shear: 0 } }
    const recoil = tv >= snapAt ? Math.exp(-C.joltDecay * (tv - snapAt)) * 0.3 : 0
    return { dx: -(p + recoil) * C.usStepBack * u.bodyPx, dy: 0, rot: -(p + recoil) * C.usLeanDeg * DEG, sy: 1, shear: 0 }
  }
  /** 칸 안의 점(칸 화소) → 세계 — 발을 축으로 눌림·기울기 · mirror 면 왼쪽을 본다 */
  const toWorld = (px: number, py: number, cx: number, feet: number, sc: number, x0: number, y0: number, p: Pose, mirror: boolean): XY => {
    const ly = (py - feet) * sc * p.sy, lx = (mirror ? -1 : 1) * (px - cx) * sc + p.shear * ly
    const c = Math.cos(p.rot), s = Math.sin(p.rot)
    return { x: x0 + p.dx + lx * c - ly * s, y: y0 + p.dy + lx * s + ly * c }
  }
  const foeWorld = (px: number, py: number, p: Pose): XY => { const f = foe!; return toWorld(px, py, f.m.cx, f.m.feet, f.sc, f.x, f.y, p, true) }
  /** 줄을 쥔 우리 장수 손 (없으면 화면 밖 왼쪽 위) */
  const hand = (tv: number): XY => {
    const u = us
    if (u === null) return { x: -W * 0.05, y: H * 0.2 }
    return toWorld(u.cx + C.handX * u.bh, u.feet - C.handY * u.bh, u.cx, u.feet, u.sc, u.x, u.y, usPose(tv), false)
  }
  /** i 번째 고리 — 높이·기울기·가로(몸통 너비에 맞춤) · 칸 화소 */
  const coils: { cx: number; cy: number; rx: number; ry: number; tilt: number }[] = []
  const coil = (i: number): { cx: number; cy: number; rx: number; ry: number; tilt: number } => {
    const got = coils[i]
    if (got !== undefined) return got
    const f = foe!
    const bh = f.s.ch * cast.foe.body
    const cy = f.m.feet - bh * (C.wrapHeights[i] ?? 0.5)
    const [l, r] = f.m.run(cy)
    const rx = ((r - l) / 2) * C.coilWide
    return (coils[i] = { cx: (l + r) / 2, cy, rx, ry: rx * C.coilFlat, tilt: (C.wrapTilts[i] ?? 0) * DEG })
  }
  /** 고리 위의 점 θ (0 = 우리 쪽 끝 · 아래 반이 앞) · wide 는 조여 들기 전 너비 배수 → 세계 */
  const coilPt = (i: number, th: number, p: Pose, wide = 1): XY => {
    const c = coil(i)
    const ex = c.rx * wide * Math.cos(th), ey = c.ry * wide * Math.sin(th)
    const ct = Math.cos(c.tilt), st = Math.sin(c.tilt)
    return foeWorld(c.cx + ex * ct - ey * st, c.cy + ex * st + ey * ct, p)
  }
  /** 감기는 i 번째 고리의 조임 — 감기기 시작할 땐 넓고, 앞 반이 돌아 나오며 몸에 붙는다 */
  const cinch = (i: number, tv: number): number => 1 + (C.coilCinch - 1) * (1 - ease((tv - wrapAt(i)) / C.wrapS))
  const NEAR = 0

  const draw = (tv: number, real: number): void => {
    const f = foe!
    const { z, zb, F, S } = cam(tv)
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, W, H)
    // 흔들림 — 감김 · 「탁」
    let shx = 0, shy = 0
    if (!hooks.low) for (let k = 0; k < hits.length; k++) {
      const u = tv - hits[k]!
      if (u < 0 || u > C.shakeS) continue
      const amp = (k === SNAP ? C.snapShakePx : C.shakePx) * (H / 1080) * (1 - u / C.shakeS)
      shx += amp * Math.sin(u * 93 + k * 1.7); shy += amp * Math.cos(u * 71 + k * 2.3) * 0.7
    }
    g.imageSmoothingEnabled = true
    g.imageSmoothingQuality = 'high'
    // 바탕 — 멀리 있는 땅은 카메라 배율의 일부만 (깊이)
    if (bgImg.naturalWidth > 0) {
      g.setTransform(dpr * zb, 0, 0, dpr * zb, dpr * (S.x + shx * 0.6 - F.x * zb), dpr * (S.y + shy * 0.6 - F.y * zb))
      const s = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight) * 1.04
      const bw = bgImg.naturalWidth * s, bh = bgImg.naturalHeight * s
      g.drawImage(bgImg, (W - bw) / 2, (H - bh) / 2, bw, bh)
    }
    // 세계 — 당겨 든 카메라
    g.setTransform(dpr * z, 0, 0, dpr * z, dpr * (S.x + shx - F.x * z), dpr * (S.y + shy - F.y * z))
    const inA = C.inS > 0 ? clamp01(tv / C.inS) : 1
    const rw = Math.max(C.ropeW * f.bodyPx, C.ropeMinPx / z)
    const shadow = (x: number, y: number, rwid: number): void => {
      g.save(); g.globalAlpha = 0.45 * inA; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, rwid, rwid * 0.16, 0, 0, Math.PI * 2); g.fill(); g.restore()
    }
    const p = foePose(tv)
    shadow(f.x + p.dx * 0.5, f.y + 2, f.bodyPx * 0.22)
    if (us !== null) shadow(us.x + usPose(tv).dx, us.y + 2, us.bodyPx * 0.2)
    // 날아가는 줄 — 우리 장수 손에서 나간다: 장수 그림보다 먼저 그려 손 안으로 들어가게
    if (ropeLive) drawRope(g, rope, rw)
    // 우리 장수 — 서기 칸 0~3 · 오른쪽(적장)을 본다 · 당길 때 뒤로 젖힘
    if (us !== null) {
      const u = us, up = usPose(tv)
      const cell = Math.floor(tv / C.idleCellS) % 4
      const [sx, sy] = cellXY(u.s, cell)
      g.save(); g.globalAlpha = inA
      g.translate(u.x + up.dx - (1 - inA) * W * 0.04, u.y)
      g.rotate(up.rot)
      g.scale(u.sc, u.sc)
      g.drawImage(u.s.img, sx, sy, u.s.cw, u.s.ch, -u.cx, -u.feet, u.s.cw, u.s.ch)
      g.restore()
    }
    // 적장 — 맞음 칸 · 왼쪽(우리 쪽)을 본다 · 발을 축으로 움찔·눌림·주저앉음·숙임
    {
      // 줄을 끊고 나면 다시 선 자세 (서기 칸)
      const n = esc && tv >= snapAt + C.escHopS * 0.5 ? Math.floor(tv / C.idleCellS) % 4 : Math.round(C.foeCell)
      const [sx, sy] = cellXY(f.s, n)
      g.save()
      g.globalAlpha = inA
      g.translate(f.x + p.dx + (1 - inA) * W * 0.04, f.y + p.dy)
      g.transform(1, 0, p.shear, 1, 0, 0)
      g.scale(-f.sc, f.sc * p.sy)
      g.drawImage(f.s.img, sx, sy, f.s.cw, f.s.ch, -f.m.cx, -f.m.feet, f.s.cw, f.s.ch)
      g.restore()
    }
    // 감긴 고리 — 앞 반만(몸 뒤는 가려진다) · 몸통을 가로로 두르며 조여 들고, 밑에 옷이 파인 그림자
    const arc = (i: number, from: number, to: number, wide: number, dy = 0): XY[] => {
      const out: XY[] = []
      const n = Math.max(2, Math.ceil(Math.abs(to - from) / 0.1))
      for (let j = 0; j <= n; j++) { const q = coilPt(i, from + ((to - from) * j) / n, p, wide); out.push({ x: q.x, y: q.y + dy }) }
      return out
    }
    if (esc && tv >= snapAt) for (let i = 0; i < nWrap; i++) {
      // 끊긴 고리 — 토막이 나서 튀었다가 떨어진다
      const u = tv - snapAt
      for (let k = 0; k < 2; k++) {
        const side = k === 0 ? -1 : 1, c = coil(i), at = foeWorld(c.cx, c.cy, foePose(snapAt - 1e-3)), r = c.rx * f.sc
        const x = at.x + side * (r * 0.5 + u * f.bodyPx * (0.7 + 0.35 * hash(i, k))), y = Math.min(f.y + 2, at.y - u * f.bodyPx * (0.5 + 0.4 * hash(i, k + 5)) + u * u * f.bodyPx * 2.6), turn = side * u * (5 + 4 * hash(i, k + 9)) * (y >= f.y ? 0.4 : 1)
        const seg: XY[] = []
        for (let j = 0; j <= 6; j++) { const a = (j / 6 - 0.5) * 2.2, lx = Math.sin(a) * r * 0.6, ly = (Math.cos(a) - 0.7) * r * 0.5; seg.push({ x: x + lx * Math.cos(turn) - ly * Math.sin(turn), y: y + lx * Math.sin(turn) + ly * Math.cos(turn) }) }
        drawRope(g, seg, rw * 0.92)
      }
    }
    else for (let i = 0; i < nWrap; i++) {
      const u = (tv - wrapAt(i)) / C.wrapS
      if (u <= 0) continue
      const wide = cinch(i, tv)
      // 몸 뒤로 도는 몫(wrapBackShare)이 지나면 고리 앞 반이 θ=π(먼 쪽 끝)에서 θ=0(우리 쪽 끝)으로 돌아 나온다
      const front = clamp01((u - C.wrapBackShare) / (1 - C.wrapBackShare))
      if (front > 0) {
        const to = Math.PI * (1 - ease(front))
        // 옷이 파인 그림자 — 고리가 붙을수록 짙게
        const dent = C.coilDent * clamp01((C.coilCinch - wide) / Math.max(0.01, C.coilCinch - 1))
        if (dent > 0.01) { g.save(); g.globalAlpha = dent; g.strokeStyle = '#1c0f06'; g.lineCap = 'round'; g.lineWidth = rw * 2; g.beginPath(); const sh = arc(i, Math.PI, to, wide * 0.98, rw * 0.9); g.moveTo(sh[0]!.x, sh[0]!.y); for (const q of sh) g.lineTo(q.x, q.y); g.stroke(); g.restore() }
        drawRope(g, arc(i, Math.PI, to, wide), rw)
      }
      // 다음 고리로 내려가는 짧은 줄 (우리 쪽 끝에서 끝으로)
      if (i > 0) {
        const d = clamp01(u / C.wrapBackShare)
        const a = coilPt(i - 1, NEAR, p), b = coilPt(i, NEAR, p, wide)
        drawRope(g, [a, { x: a.x + (b.x - a.x) * d, y: a.y + (b.y - a.y) * d }], rw * 0.92)
      }
    }
    // 던진 고리 (올가미) — 날며 돈다
    if (ropeLive && tv < C.throwAt + C.throwS) {
      const tip = rope[rope.length - 1]!
      g.save(); g.translate(tip.x, tip.y); g.rotate(real * 14)
      const r0 = f.bodyPx * 0.08
      const ring: XY[] = []
      for (let j = 0; j <= 14; j++) { const a = (j / 14) * Math.PI * 2; ring.push({ x: Math.cos(a) * r0, y: Math.sin(a) * r0 * 0.55 }) }
      drawRope(g, ring, rw * 0.9)
      g.restore()
    }
    // 먼지 낱알 · 짚 올
    for (const m of motes) {
      const u = (tv - m.born) / m.life
      if (u < 0 || u > 1) continue
      const s = tv - m.born
      const x = m.x + m.vx * s, y = m.y + m.vy * s + (m.fiber ? 0.9 * H * s * s : -0.05 * H * s)
      g.save()
      g.globalAlpha = (1 - u) * (m.fiber ? 1 : 0.6)
      g.translate(x, y); g.rotate(m.spin + s * (m.fiber ? 9 : 1.5))
      if (m.fiber) { g.strokeStyle = '#d9b874'; g.lineWidth = Math.max(1, rw * 0.3); g.beginPath(); g.moveTo(-m.r * 2, 0); g.lineTo(m.r * 2, 0); g.stroke() }
      else if (dustImg.complete && dustImg.naturalWidth > 0) { const r = m.r * (1 + u * 1.6); g.drawImage(dustImg, -r, -r, r * 2, r * 2) }
      g.restore()
    }
    // 화면 — 가장자리 어둠(「탁」 때 조여 듦) · 짧은 번쩍
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const pulse = tv >= snapAt ? Math.exp(-3 * (tv - snapAt) / C.vigS) : 0
    const R = Math.hypot(W, H) / 2
    const vg = g.createRadialGradient(W * 0.55, H * 0.55, R * (0.55 - 0.3 * pulse), W * 0.55, H * 0.55, R * 1.05)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, `rgba(0,0,0,${Math.min(0.95, C.vigBase + C.vigPulse * pulse).toFixed(3)})`)
    g.fillStyle = vg
    g.fillRect(0, 0, W, H)
    if (real >= snapAt && real < snapAt + C.flashS) {
      g.fillStyle = `rgba(255,244,222,${(0.34 * (1 - (real - snapAt) / C.flashS)).toFixed(3)})`
      g.fillRect(0, 0, W, H)
    }
  }

  /** 줄 한 걸음 — 앞 끝은 우리 장수 손에 매이고, 끝은 던진 고리(날 때) · 첫 고리의 우리 쪽 끝(닿은 뒤)에 매인다 */
  const ropeStep = (tv: number, dt: number): void => {
    const p = foePose(tv)
    const A = hand(tv)
    const P1 = coilPt(0, NEAR, p)
    const u = clamp01((tv - C.throwAt) / C.throwS)
    const ctl = { x: (A.x + P1.x) / 2, y: Math.min(A.y, P1.y) - H * C.throwArc }
    const e = ease(u * 0.92 + u * u * 0.08)
    const E = u < 1 ? { x: (1 - e) * (1 - e) * A.x + 2 * (1 - e) * e * ctl.x + e * e * P1.x, y: (1 - e) * (1 - e) * A.y + 2 * (1 - e) * e * ctl.y + e * e * P1.y } : P1
    if (!ropeLive) {
      ropeLive = true
      for (let i = 0; i < N; i++) rope.push({ x: A.x, y: A.y + i, px: A.x, py: A.y + i })
    }
    const cut = esc && tv >= snapAt // 끊긴 뒤 — 끝이 풀려 우리 장수 손에서 늘어진다
    const straight = Math.hypot(E.x - A.x, E.y - A.y)
    const taut = cut ? 0 : clamp01((tv - tightAt) / tightS)
    if (cut && !cutLen) cutLen = Math.hypot(E.x - A.x, E.y - A.y) * 0.55 / (N - 1)
    const len = cut ? cutLen : Math.max(H * 0.03, straight * (C.ropeSlack + (0.995 - C.ropeSlack) * ease(taut))) / (N - 1)
    const gy = C.ropeGravity * H * dt * dt * (1 - taut)
    for (let i = 1; i < (cut ? N : N - 1); i++) {
      const q = rope[i]!
      const vx = (q.x - q.px) * C.ropeDamp, vy = (q.y - q.py) * C.ropeDamp
      q.px = q.x; q.py = q.y
      q.x += vx; q.y += vy + gy
    }
    const a0 = rope[0]!, an = rope[N - 1]!
    a0.px = a0.x; a0.py = a0.y; a0.x = A.x; a0.y = A.y
    if (!cut) { an.px = an.x; an.py = an.y; an.x = E.x; an.y = E.y }
    const floor = H * C.groundY
    for (let it = 0; it < 18; it++) {
      for (let i = 0; i < N - 1; i++) {
        const a = rope[i]!, b = rope[i + 1]!
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6
        // 줄은 늘어나지 않고 줄어들 수는 있다(느슨하면 처진다)
        if (d <= len) continue
        const k = (d - len) / d
        const wa = i === 0 ? 0 : i + 1 === N - 1 && !cut ? 1 : 0.5, wb = 1 - (i === 0 ? 0 : wa)
        a.x += dx * k * wa; a.y += dy * k * wa
        b.x -= dx * k * wb; b.y -= dy * k * wb
      }
      a0.x = A.x; a0.y = A.y
      if (cut) { for (const q of rope) if (q.y > floor) q.y = floor } else { an.x = E.x; an.y = E.y }
    }
  }

  const fire = new Set<number>()
  const cue = (key: number, at: number, f: () => void): void => { if (t >= at && !fire.has(key)) { fire.add(key); f() } }

  const frame = (now: number): void => {
    if (gone) return
    const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    // 그림을 기다린다 — 시계는 서 있고, 너무 오래면 연출 없이 카드로
    if (foe === null) {
      waited += dt
      const ok = (im: HTMLImageElement | null): boolean => im === null || (im.complete && im.naturalWidth > 0)
      if (ok(foeImg) && ok(usImg) && ok(bgImg)) {
        foeSheet = toSheet(foeImg, fg)
        foeMeasure = measure(foeSheet, Math.round(C.foeCell), cast.foe.body)
        usSheet = usImg !== null && ug !== null ? toSheet(usImg, ug) : null
        layout()
      } else if (waited > C.loadMaxS || (foeImg.complete && foeImg.naturalWidth === 0)) { remove(); card(); return }
      raf = requestAnimationFrame(frame)
      return
    }
    if (el.clientWidth !== W || el.clientHeight !== H) layout()
    t += dt
    const tv = vis(t)
    // 소리 · 떨림 — 던짐 · 감김 셋 · 「탁」
    cue(-1, C.throwAt, () => hooks.sound('throw', 0))
    for (let i = 0; i < nWrap; i++) cue(i, hits[i]!, () => { hooks.sound('wrap', i); hooks.buzz([18]) })
    cue(99, snapAt, () => { hooks.sound(esc ? 'break' : 'snap', 0); hooks.buzz(esc ? [60, 20, 20] : [30, 30, 60]) })
    // 맞을 때마다 먼지 (적장 발께)
    for (let k = 0; k < hits.length; k++) if (tv >= hits[k]! && !spawned.has(k)) {
      spawned.add(k)
      const p = foePose(hits[k]!)
      spawn(k, foe.x + p.dx, foe.y, foe.bodyPx, hits[k]!)
    }
    if (t >= C.throwAt && (t < snapAt || (esc && t >= stopEnd))) {
      acc += dt
      while (acc >= STEP) { acc -= STEP; ropeStep(vis(t - acc), STEP) }
    } else if (t >= stopEnd && ropeLive) {
      // 「탁」 뒤엔 팽팽한 채로 두 장수를 따라간다
      ropeStep(tv, STEP)
    }
    draw(tv, t)
    if (t >= cardAt && !carded) {
      card()
      el.classList.add('out')
    }
    if (t >= cardAt + C.fadeS + 0.05) { remove(); return }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return remove
}
