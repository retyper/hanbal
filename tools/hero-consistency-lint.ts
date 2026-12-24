/**
 * 장수 한결같음 린트 — 그림 한 장이 아니라 「게임이 칸들을 어떻게 이어 쓰는가」를 잰다 (형 12-24 「돌개나 노을 같은 거 못 잡아냈다면 테스트가 쓰레기」).
 *   node --experimental-strip-types --no-warnings tools/hero-consistency-lint.ts            → 걸린 곳 N (기준선 밖이 있으면 exit 1)
 *   … --report      tools/out/hero-lint/report.md 와 확인 그림(*.png)을 쓴다
 *   … --all         기준선에 있는 것도 찍는다      … --update-baseline   지금 걸린 것을 기준선으로 적는다(사람이 보고 나서만)
 *   … --dump        잰 값을 JSON 으로 (기준 맞출 때)
 *
 * R1 같은 몸   서기 칸과 공격·맞음·버릇·일어남·쓰러짐 칸의 몸 색(옷)·머리 몫·몸 키가 같은 사람인가
 * R2 그린 몸만 열전 장수 그리는 코드가 코드로 지은 몸(mesh·rig)을 부르지 않는가
 * R3 무기 차례 창은 내지르는 칸이 앞으로 뻗고 머리 위로 치켜든 칸이 없는가 · 활은 쏘는 칸에 활이 앞에 있는가
 * R4 승리 차림 비각성 승리 그림이 평소 초상보다 각성 초상에 더 가깝지 않은가
 * 기준값은 맨 아래 LIMIT — 근거(옛 사례 값 대 통과 사례 값)는 그 곁 주석과 tests/hero-consistency.test.ts.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { inflateSync } from 'node:zlib'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { KIT_BY_SPRITE } from '../src/raid/kit-table.ts'
import { HAEBI_IDLE, HAEBI_ANIM } from '../src/tune/params.ts'
import { attackRole } from '../src/raid/hero-motion.ts'
import { fallCells } from '../src/raid/ko.ts'
import { STRIP_CELLS, type IdlePlan } from '../src/raid/hero-idle.ts'
import type { Kit } from '../src/raid/haebi.ts'

type Png = { w: number; h: number; px: Uint8Array }
const { decodePng, encodePng } = await import(new URL('./png.mjs', import.meta.url).href) as { decodePng(file: string): Png; encodePng(w: number, h: number, rgba: Uint8Array): Buffer }
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const GAME_STRIPS = ROOT + 'public/realm/anim-px/'
/** 띠 그림을 읽는 폴더 — 보통은 게임 폴더 · 후보 폴더 검사(lintStripDir) 동안만 그 폴더 */
let STRIPS = GAME_STRIPS
const OUT = ROOT + 'tools/out/hero-lint/'
const BASELINE = ROOT + 'tools/hero-consistency-baseline.json'

/* ───────────── 기준값 ───────────── */
export const LIMIT = {
  /** 불투명으로 치는 알파 · 무기처럼 가는 것을 걷어내는 열기 반지름(px · 칸 높이 160 기준 창대·활대·칼날이 빠진다) */
  alpha: 110, open: 4,
  /**
   * R1 옷 색: 서기 칸과 몸 색 분포의 겹침(0~1 · 1 이 같음)의 묶음 가운데 값이 이보다 낮으면 다른 옷.
   * 근거(12-24): 옛 아로(덧 띠 공격) .717 · 맞음 .738 · 일어남 .73 → 걸림 / 지금 아로 .927 · 소서노 .897 · 해솔 .865 · 해비 .88 · 주몽 .918 · 아라 .94 · 버들 .812 → 통과.
   * .74~.78 사이를 눈으로 본 여덟 가운데 뚜렷이 다른 옷은 셋이라(색만 바랜 판이 섞인다) 선을 .74 에 둔다
   */
  cloth: .74,
  /** R1 몸 키: 묶음의 몸 키 가운데 값이 서기 칸의 이 배를 넘으면 다른 몸 (해솔 공격 1.03 · 버릇 1.09 통과 · 사람이 공격하며 키가 12% 넘게 커지지 않는다) */
  tall: 1.12,
  /**
   * R3 창: 닿는 칸의 앞 끝이 서기 칸보다 몸 키의 spearReach 넘게 더 나가야 한다 · 예비·휘두름·닿는 칸에서 창이 머리 위로 몸 키의 spearRaise 넘게 솟으면 내려찍기.
   * 근거: 옛 돌개(기본 차례의 칸 13) 솟음 .084 → 걸림 / 지금 돌개 0 · 소서노 .007 · 해솔 .007 → 통과. 뻗음은 돌개 .19 · 소서노 .29 · 해솔 .20
   */
  spearReach: .12, spearRaise: .06,
  /** R3 활: 쏘는 칸에서 그림의 앞 끝이 몸 한가운데보다 몸 키의 이 몫 넘게 앞에 있어야 한다(활 든 팔이 앞에) — 활 장수 53 모두 .33 이상(노을 .44 · 주몽 .40)이라 지금은 아무도 안 걸린다 */
  bowFront: .25,
  /**
   * R4 승리 그림: (각성 초상과의 색 겹침 − 평소 초상과의 색 겹침)이 이보다 크면 각성 차림.
   * 근거: 눈으로 각성 차림인 혁거세 .29 · 선녀 .29 · 유화 .21 · 누리 .19 · 바리 .17 · 너울 .15 · 알평 .14 → 걸림 / 평소 차림인 지금 돌개 −.07 · 소서노 등 → 통과.
   * 한계: 색만 본다 — 옛 돌개 그림(각성 갑옷이지만 색이 평소와 같은 흙빛 · −.05)은 못 잡는다
   */
  victory: .12,
} as const

/* ───────────── 그림 읽기 ───────────── */
export interface Cell { w: number; h: number; px: Uint8Array }
interface Strip { w: number; h: number; px: Uint8Array; cw: number; ch: number; cols: number; n: number }
const stripCache = new Map<string, Strip | null>()
const manifest: Record<string, { cell: [number, number]; cells: number }> = JSON.parse(readFileSync(GAME_STRIPS + 'manifest.json', 'utf8'))
/** 8비트 RGBA PNG 를 빠르게 푼다(띠 650장을 읽어야 해서 · 필터마다 따로 돈다) — 다른 꼴은 tools/png.mjs 로 */
function readRgba(file: string): { w: number; h: number; px: Uint8Array } {
  const buf = readFileSync(file), idat: Buffer[] = []
  let at = 8, w = 0, h = 0, fast = false
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), kind = buf.toString('latin1', at + 4, at + 8), data = buf.subarray(at + 8, at + 8 + len)
    if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); fast = data[8] === 8 && data[9] === 6 && data[12] === 0 }
    else if (kind === 'IDAT') idat.push(data)
    else if (kind === 'IEND') break
    at += 12 + len
  }
  if (!fast) return decodePng(file)
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 4, px = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]!, src = y * (stride + 1) + 1, dst = y * stride, up = dst - stride
    if (f === 0) px.set(raw.subarray(src, src + stride), dst)
    else if (f === 1) { for (let i = 0; i < 4; i++) px[dst + i] = raw[src + i]!; for (let i = 4; i < stride; i++) px[dst + i] = raw[src + i]! + px[dst + i - 4]! }
    else if (f === 2) { if (y === 0) px.set(raw.subarray(src, src + stride), dst); else for (let i = 0; i < stride; i++) px[dst + i] = raw[src + i]! + px[up + i]! }
    else if (f === 3) for (let i = 0; i < stride; i++) px[dst + i] = raw[src + i]! + (((i >= 4 ? px[dst + i - 4]! : 0) + (y ? px[up + i]! : 0)) >> 1)
    else if (f === 4) for (let i = 0; i < stride; i++) {
      const a = i >= 4 ? px[dst + i - 4]! : 0, b = y ? px[up + i]! : 0, c = i >= 4 && y ? px[up + i - 4]! : 0
      const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c)
      px[dst + i] = raw[src + i]! + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
    }
    else throw new Error(`${file}: 줄 ${y} 필터 ${f}`)
  }
  return { w, h, px }
}
function loadStrip(file: string, cell: [number, number] | undefined, n: number): Strip | null {
  const had = stripCache.get(file); if (had !== undefined) return had
  let s: Strip | null = null
  if (existsSync(file)) {
    const img = readRgba(file)
    const cw = cell?.[0] ?? Math.round(img.w / n), ch = cell?.[1] ?? img.h
    s = { ...img, cw, ch, cols: Math.max(1, Math.round(img.w / cw)), n }
  }
  if (stripCache.size > 6) stripCache.clear()
  stripCache.set(file, s)
  return s
}
/** 게임과 같은 법으로 칸 하나를 꺼낸다 — 0~19 는 본 띠, 20 부터는 덧 띠(gen-X-x.png · 칸 n 은 n − 20 째) */
export function cellOf(sprite: string, frame: number, planCells = STRIP_CELLS): Cell | null {
  const main = frame < STRIP_CELLS
  const s = main ? loadStrip(`${STRIPS}gen-${sprite}.png`, manifest['gen-' + sprite]?.cell, STRIP_CELLS) : loadStrip(`${STRIPS}gen-${sprite}-x.png`, undefined, Math.max(1, planCells - STRIP_CELLS))
  if (!s) return null
  const i = main ? frame : frame - STRIP_CELLS
  if (i >= s.n) return null
  const sx = i % s.cols * s.cw, sy = Math.floor(i / s.cols) * s.ch
  if (sx + s.cw > s.w || sy + s.ch > s.h) return null
  const px = new Uint8Array(s.cw * s.ch * 4)
  for (let y = 0; y < s.ch; y++) px.set(s.px.subarray(((sy + y) * s.w + sx) * 4, ((sy + y) * s.w + sx + s.cw) * 4), y * s.cw * 4)
  return { w: s.cw, h: s.ch, px }
}

/* ───────────── 칸 하나 재기 ───────────── */
export interface Measure {
  /** 불투명 화소 전체 상자(무기 포함) */
  box: { l: number; t: number; r: number; b: number }
  /** 몸 덩이(가는 것을 걷어낸 가장 큰 덩이) 상자 · 키 · 가로 한가운데 */
  body: { l: number; t: number; r: number; b: number }; bodyH: number; bodyW: number; cx: number
  /** 머리 몫 = (정수리~턱) ÷ 몸 키 — 턱은 윗몸에서 가장 큰 살색 덩이(얼굴)의 아래 끝 · 얼굴을 못 찾으면 0 */
  head: number
  /** 머리 폭 몫 = 몸 덩이 꼭대기 22% 안에서 가장 넓은 줄 ÷ 몸 키 */
  headW: number
  /** 몸 덩이 색 분포(512 칸 · 합 1) · 몸통 띠(키의 30~65%)만의 색 분포 */
  hist: Float32Array; torso: Float32Array
  /** 무기가 머리 위로 솟은 px(몸 덩이 꼭대기 − 전체 상자 꼭대기) · 앞(오른쪽) 끝이 몸 한가운데에서 나간 px */
  raise: number; reach: number
}
const BINS = 8
function boxFilter(src: Uint8Array, w: number, h: number, r: number, all: boolean): Uint8Array {
  // 가로·세로로 나눠 (2r+1) 창 안이 모두 1(깎기) 또는 하나라도 1(불리기)
  const need = all ? 2 * r + 1 : 1, tmp = new Uint8Array(w * h), out = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    let run = 0
    for (let x = -r; x < w + r; x++) {
      const add = x + r, drop = x - r - 1
      if (add < w) run += src[y * w + add]!
      if (drop >= 0) run -= src[y * w + drop]!
      if (x >= 0 && x < w) tmp[y * w + x] = run >= need ? 1 : 0
    }
  }
  for (let x = 0; x < w; x++) {
    let run = 0
    for (let y = -r; y < h + r; y++) {
      const add = y + r, drop = y - r - 1
      if (add < h) run += tmp[add * w + x]!
      if (drop >= 0) run -= tmp[drop * w + x]!
      if (y >= 0 && y < h) out[y * w + x] = run >= need ? 1 : 0
    }
  }
  return out
}
function largestBlob(mask: Uint8Array, w: number, h: number): Uint8Array {
  const label = new Int32Array(w * h), stack: number[] = []
  let best = 0, bestN = 0, next = 0
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || label[i]) continue
    let n = 0; label[i] = ++next; stack.push(i)
    while (stack.length) {
      const p = stack.pop()!, x = p % w, y = (p - x) / w; n++
      if (x > 0 && mask[p - 1] && !label[p - 1]) { label[p - 1] = next; stack.push(p - 1) }
      if (x < w - 1 && mask[p + 1] && !label[p + 1]) { label[p + 1] = next; stack.push(p + 1) }
      if (y > 0 && mask[p - w] && !label[p - w]) { label[p - w] = next; stack.push(p - w) }
      if (y < h - 1 && mask[p + w] && !label[p + w]) { label[p + w] = next; stack.push(p + w) }
    }
    if (n > bestN) { bestN = n; best = next }
  }
  const out = new Uint8Array(w * h)
  if (best) for (let i = 0; i < w * h; i++) if (label[i] === best) out[i] = 1
  return out
}
export function measureCell(c: Cell): Measure | null {
  // 불투명 상자만 잘라 잰다(칸의 대부분은 빈 곳) — 값은 칸 좌표로 되돌린다
  const full = { l: c.w, t: c.h, r: -1, b: -1 }
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (c.px[(y * c.w + x) * 4 + 3]! > LIMIT.alpha) { if (x < full.l) full.l = x; if (x > full.r) full.r = x; if (y < full.t) full.t = y; if (y > full.b) full.b = y }
  if (full.r < 0) return null
  if (full.l > 0 || full.t > 0 || full.r < c.w - 1 || full.b < c.h - 1) {
    const cw = full.r - full.l + 1, ch = full.b - full.t + 1, px = new Uint8Array(cw * ch * 4)
    for (let y = 0; y < ch; y++) px.set(c.px.subarray(((full.t + y) * c.w + full.l) * 4, ((full.t + y) * c.w + full.r + 1) * 4), y * cw * 4)
    const m = measureCell({ w: cw, h: ch, px }); if (!m) return null
    const shift = (b: { l: number; t: number; r: number; b: number }) => ({ l: b.l + full.l, t: b.t + full.t, r: b.r + full.l, b: b.b + full.t })
    return { ...m, box: shift(m.box), body: shift(m.body), cx: m.cx + full.l }
  }
  const { w, h, px } = c, mask = new Uint8Array(w * h)
  const box = { l: w, t: h, r: -1, b: -1 }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3]! > LIMIT.alpha) {
    mask[y * w + x] = 1
    if (x < box.l) box.l = x; if (x > box.r) box.r = x; if (y < box.t) box.t = y; if (y > box.b) box.b = y
  }
  if (box.r < 0) return null
  const opened = boxFilter(boxFilter(mask, w, h, LIMIT.open, true), w, h, LIMIT.open, false)
  const blob = largestBlob(opened, w, h)
  const body = { l: w, t: h, r: -1, b: -1 }, rowW = new Int32Array(h)
  let sumX = 0, n = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (blob[y * w + x] && mask[y * w + x]) {
    rowW[y]!++; sumX += x; n++
    if (x < body.l) body.l = x; if (x > body.r) body.r = x; if (y < body.t) body.t = y; if (y > body.b) body.b = y
  }
  if (!n) return null
  const bodyH = body.b - body.t + 1
  let headW = 0
  for (let y = body.t; y <= body.t + Math.round(bodyH * .22); y++) if (rowW[y]! > headW) headW = rowW[y]!
  // 얼굴: 몸 덩이 윗 55% 안의 살색 화소 가운데 가장 큰 덩이
  const skin = new Uint8Array(w * h), lim = body.t + Math.round(bodyH * .55)
  for (let y = body.t; y <= lim; y++) for (let x = body.l; x <= body.r; x++) {
    const i = y * w + x; if (!blob[i] || !mask[i]) continue
    const r = px[i * 4]!, g = px[i * 4 + 1]!, b = px[i * 4 + 2]!
    if (r > 150 && g > 90 && r >= g + 18 && g > b && r - b >= 45 && r - b < 140) skin[i] = 1
  }
  const face = largestBlob(skin, w, h)
  // 턱: 얼굴 덩이에서 가장 넓은 줄 아래로 폭이 그 절반 밑으로 잘록해지는 첫 줄(목) — 맨살 가슴·손이 이어져도 얼굴에서 끊는다
  const faceW = new Int32Array(h)
  let faceN = 0, faceTop = -1, faceBot = -1, wide = 0, wideY = -1
  for (let y = body.t; y <= lim; y++) for (let x = body.l; x <= body.r; x++) if (face[y * w + x]) { faceW[y]!++; faceN++; if (faceTop < 0) faceTop = y; faceBot = y }
  for (let y = faceTop; y >= 0 && y <= faceBot; y++) if (faceW[y]! > wide) { wide = faceW[y]!; wideY = y }
  let chin = faceBot
  for (let y = wideY + 1; wideY >= 0 && y <= faceBot; y++) if (faceW[y]! * 2 < wide) { chin = y - 1; break }
  const head = faceN >= bodyH * bodyH * .004 ? (chin - body.t + 1) / bodyH : 0
  const hist = new Float32Array(BINS ** 3), torso = new Float32Array(BINS ** 3)
  const t0 = body.t + bodyH * .3, t1 = body.t + bodyH * .65
  let tn = 0
  for (let y = body.t; y <= body.b; y++) for (let x = body.l; x <= body.r; x++) {
    const i = y * w + x; if (!blob[i] || !mask[i]) continue
    const k = (px[i * 4]! >> 5) * BINS * BINS + (px[i * 4 + 1]! >> 5) * BINS + (px[i * 4 + 2]! >> 5)
    hist[k]!++
    if (y >= t0 && y <= t1) { torso[k]!++; tn++ }
  }
  for (let k = 0; k < hist.length; k++) { hist[k]! /= n; if (tn) torso[k]! /= tn }
  const cx = sumX / n
  return { box, body, bodyH, bodyW: body.r - body.l + 1, cx, head, headW: headW / bodyH, hist, torso, raise: body.t - box.t, reach: box.r - cx }
}
/** 두 색 분포의 겹침 (0~1) — 이웃 밝기 칸으로 번진 것까지 치려고 한 번 부드럽게 한 뒤 겹친다 */
export function overlap(a: Float32Array, b: Float32Array): number {
  let s = 0
  for (let k = 0; k < a.length; k++) s += Math.min(a[k]!, b[k]!)
  return s
}
/** 색 분포를 이웃 칸으로 조금 퍼뜨린다 (그늘 한 단 차이를 다른 색으로 치지 않게) */
export function soften(h: Float32Array): Float32Array {
  const out = new Float32Array(h.length), B = BINS
  for (let r = 0; r < B; r++) for (let g = 0; g < B; g++) for (let b = 0; b < B; b++) {
    const v = h[r * B * B + g * B + b]!; if (!v) continue
    out[r * B * B + g * B + b]! += v * .4
    const nb: number[] = []
    for (const [dr, dg, db] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
      const R = r + dr, G = g + dg, Bq = b + db
      if (R >= 0 && R < B && G >= 0 && G < B && Bq >= 0 && Bq < B) nb.push(R * B * B + G * B + Bq)
    }
    for (const k of nb) out[k]! += v * .6 / nb.length
  }
  return out
}

/* ───────────── 게임이 쓰는 칸 ───────────── */
export type Use = 'idle' | 'attack' | 'hurt' | 'quirk' | 'rise' | 'stance' | 'fall'
export interface UsedCells { base: number[]; uses: { use: Use; role?: string; frame: number }[]; cells: number }
/** 열전이 이 계획·무기로 실제로 그리는 칸 — hero-idle.ts planFrame · hero-motion.ts attackRole/heroPoseOf · ko.ts fallCells 와 같은 법 */
export function usedCells(plan: IdlePlan | null, kit: Kit): UsedCells {
  const role = attackRole(kit, plan?.attack), base = [...(plan?.base ?? HAEBI_ANIM.idle)]
  const uses: UsedCells['uses'] = []
  const add = (use: Use, frames: readonly number[] | undefined, r?: string) => { for (const frame of frames ?? []) uses.push({ use, frame, ...(r ? { role: r } : {}) }) }
  add('idle', [...(plan?.blink !== undefined ? [plan.blink] : []), ...(plan?.breath ?? [])])
  add('stance', plan?.stance); add('quirk', plan?.quirk); add('rise', plan?.rise)
  add('attack', [role.ready], 'ready'); add('attack', role.antic, 'antic'); add('attack', role.swing, 'swing'); add('attack', [role.contact], 'contact'); add('attack', role.recover, 'recover')
  add('hurt', plan?.hurt ?? [HAEBI_ANIM.hurtCell])
  add('fall', fallCells(plan?.fall))
  return { base, uses, cells: plan?.cells ?? STRIP_CELLS }
}

/* ───────────── 규칙 ───────────── */
export interface Issue { hero: string; rule: 'R1' | 'R2' | 'R3' | 'R4'; what: string; value: number; limit: number; frame?: number; note: string }
const round = (v: number) => Math.round(v * 1000) / 1000
const measureCache = new Map<string, Measure | null>()
function measured(sprite: string, frame: number, cells: number): Measure | null {
  const key = `${sprite}:${frame}:${frame < STRIP_CELLS ? 0 : cells}`
  if (!measureCache.has(key)) { const c = cellOf(sprite, frame, cells); measureCache.set(key, c ? measureCell(c) : null) }
  return measureCache.get(key)!
}
/**
 * 잰 값 기억 (tools/out/hero-lint/cache.json) — 띠 650장을 풀어 재는 데 수십 초가 걸려, 그림 파일(크기·고친 때)·계획·무기가 같으면 지난 값을 쓴다.
 * 재는 법을 고치면 CACHE_VER 를 올린다. 없어도 된다(처음엔 다 잰다)
 */
const CACHE_FILE = OUT + 'cache.json', CACHE_VER = 'm5'
let rowCache: Record<string, unknown> | null = null, cacheDirty = false
const fileSig = (f: string) => { try { const st = statSync(f); return `${st.size}.${Math.round(st.mtimeMs)}` } catch { return '-' } }
function remembered<T>(what: string, sprite: string, plan: IdlePlan | null, kit: Kit, make: () => T): T {
  if (!rowCache) {
    try { const j = JSON.parse(readFileSync(CACHE_FILE, 'utf8')); rowCache = j.ver === CACHE_VER ? j.rows : {} } catch { rowCache = {} }
    process.on('exit', () => { if (cacheDirty) try { mkdirSync(OUT, { recursive: true }); writeFileSync(CACHE_FILE, JSON.stringify({ ver: CACHE_VER, rows: rowCache })) } catch { /* 기억은 없어도 된다 */ } })
  }
  const key = [what, STRIPS === GAME_STRIPS ? '' : STRIPS, sprite, kit, fileSig(`${STRIPS}gen-${sprite}.png`), fileSig(`${STRIPS}gen-${sprite}-x.png`), LIMIT.alpha, LIMIT.open, JSON.stringify(plan)].join('|')
  if (key in rowCache!) return rowCache![key] as T
  const v = make(); rowCache![key] = v; cacheDirty = true
  return v
}
export interface BodyRow { use: Use; role?: string; frame: number; cloth: number; torso: number; head: number; headW: number; tall: number; px: number; headRaw: number }
/** R1 재기 — 쓰는 칸마다 서기 칸(base 첫 칸)과의 차이 */
export const sameBodyRows = (sprite: string, plan: IdlePlan | null, kit: Kit) => remembered('body', sprite, plan, kit, () => sameBodyRowsNow(sprite, plan, kit))
function sameBodyRowsNow(sprite: string, plan: IdlePlan | null, kit: Kit): { rows: BodyRow[]; missing: number[] } {
  const u = usedCells(plan, kit), ref = measured(sprite, u.base[0]!, u.cells), rows: BodyRow[] = [], missing: number[] = []
  if (!ref) return { rows, missing: [u.base[0]!] }
  const refH = soften(ref.hist), refT = soften(ref.torso), seen = new Set<number>()
  for (const x of u.uses) {
    if (seen.has(x.frame) || u.base.includes(x.frame)) continue
    seen.add(x.frame)
    const m = measured(sprite, x.frame, u.cells)
    if (!m) { missing.push(x.frame); continue }
    rows.push({ use: x.use, ...(x.role ? { role: x.role } : {}), frame: x.frame, cloth: round(overlap(refH, soften(m.hist))), torso: round(overlap(refT, soften(m.torso))), head: ref.head && m.head ? round(m.head / ref.head) : 0, headW: round(m.headW / ref.headW), tall: round(m.bodyH / ref.bodyH), px: m.bodyH, headRaw: round(m.head) })
  }
  return { rows, missing }
}
/** 덧 띠 그림 폭이 계획의 칸 수(cells − 20)로 나누어떨어지나 — 게임은 (그림 폭 ÷ 칸 수)로 칸을 자르므로 안 맞으면 칸이 어긋나 잘린 몸이 그려진다. 맞으면 0, 아니면 남는 px */
export function companionMisfit(sprite: string, plan: IdlePlan | null): number {
  const file = `${STRIPS}gen-${sprite}-x.png`
  if (!plan || plan.cells <= STRIP_CELLS || !existsSync(file)) return 0
  return readFileSync(file).readUInt32BE(16) % (plan.cells - STRIP_CELLS)
}
export function checkSameBody(sprite: string, plan: IdlePlan | null, kit: Kit): Issue[] {
  const { rows, missing } = sameBodyRows(sprite, plan, kit), out: Issue[] = []
  const misfit = companionMisfit(sprite, plan)
  if (misfit) return [{ hero: sprite, rule: 'R1', what: '덧 띠 칸 수', value: misfit, limit: 0, note: `덧 띠 그림 폭이 계획의 칸 수 ${plan!.cells - STRIP_CELLS} 로 안 나뉜다(${misfit}px 남음) — 게임이 칸을 어긋나게 잘라 그린다` }]
  for (const f of missing) out.push({ hero: sprite, rule: 'R1', what: '빈 칸', value: f, limit: 0, frame: f, note: `계획이 쓰는 칸 ${f} 의 그림이 없다` })
  const group = (name: string, list: BodyRow[]) => {
    if (!list.length) return
    // 한 묶음(공격·맞음…)의 가운데 값으로 판정한다 — 한 칸의 큰 자세 때문에 걸리지 않게
    const mid = (k: 'cloth' | 'tall') => { const v = list.map(r => r[k]).sort((a, b) => a - b); return v[Math.floor((v.length - 1) / 2)]! }
    const frames = list.map(r => r.frame).join(',')
    const cloth = mid('cloth'), tall = mid('tall')
    if (cloth < LIMIT.cloth) out.push({ hero: sprite, rule: 'R1', what: `${name} 옷 색`, value: cloth, limit: LIMIT.cloth, frame: list[0]!.frame, note: `서기 칸과 몸 색 겹침 ${cloth} (칸 ${frames})` })
    if (name !== '쓰러짐' && tall > LIMIT.tall) out.push({ hero: sprite, rule: 'R1', what: `${name} 몸 키`, value: tall, limit: LIMIT.tall, frame: list[0]!.frame, note: `몸 키가 서기 칸의 ${tall} 배 (칸 ${frames})` })
  }
  group('공격', rows.filter(r => r.use === 'attack')); group('맞음', rows.filter(r => r.use === 'hurt'))
  group('버릇', rows.filter(r => r.use === 'quirk' || r.use === 'stance' || r.use === 'idle')); group('일어남', rows.filter(r => r.use === 'rise'))
  group('쓰러짐', rows.filter(r => r.use === 'fall'))
  return out
}

/**
 * 머리 몫 참고 값 (판정하지 않는다) — 선 자세 칸(몸 키가 서기의 .94~1.08)만 골라 (정수리~턱 ÷ 몸 키)가 서기 칸의 몇 배인가의 가운데 값.
 * 얼굴을 살색 덩이로 찾기 때문에 밝은 옷·맨살·수염에서 틀린다(해솔 .92 · 노을 .85 · 대가야 왕 .42 가 뒤섞인다) — 보고서에 낮은 차례로만 적는다
 */
export function headShare(rows: BodyRow[]): number | null {
  const up = rows.filter(r => r.use !== 'fall' && r.tall >= .94 && r.tall <= 1.08 && r.head > 0 && r.headRaw >= .12 && r.headRaw <= .5).map(r => r.head).sort((a, b) => a - b)
  return up.length >= 2 ? up[Math.floor((up.length - 1) / 2)]! : null
}
export interface OrderRow { kit: Kit; measured: boolean; reach?: number; front?: number; raise?: number; raiseFrame?: number; contact?: number }
/** R3 재기 — 창: 내지르는 칸이 서기보다 앞으로 나간 몫 · 예비·휘두름 칸에서 무기가 머리 위로 솟은 몫 / 활: 쏘는 칸이 앞으로 나간 몫 · 다른 무기는 안 잼 */
export const weaponOrderRow = (sprite: string, plan: IdlePlan | null, kit: Kit) => remembered('order', sprite, plan, kit, () => weaponOrderRowNow(sprite, plan, kit))
function weaponOrderRowNow(sprite: string, plan: IdlePlan | null, kit: Kit): OrderRow {
  if (kit !== 'spear' && kit !== 'bow') return { kit, measured: false }
  const u = usedCells(plan, kit), role = attackRole(kit, plan?.attack), ref = measured(sprite, u.base[0]!, u.cells), hit = measured(sprite, role.contact, u.cells)
  if (!ref || !hit) return { kit, measured: false }
  // 덧 띠는 칸 폭·뿌리가 달라 몸 한가운데에서 잰다 · 화소 눈금은 본 띠와 같다(strip-geom.ts)
  const row: OrderRow = { kit, measured: true, contact: role.contact, reach: round((hit.reach - ref.reach) / ref.bodyH), front: round(hit.reach / ref.bodyH) }
  if (kit === 'spear') {
    let raise = -Infinity, at = -1
    // 두 가지로 재서 작은 쪽: ① 그 칸 안에서 무기가 몸 덩이 꼭대기 위로 솟은 몫 ② 발에서 그림 꼭대기까지가 서기 키보다 높은 몫.
    // ①만 쓰면 몸 덩이가 창대에 갈린 칸에서 틀리고(물새 .59), ②만 쓰면 서기 그림이 작게 그려진 장수에서 틀린다(해솔 .12)
    for (const f of [...role.antic, ...role.swing, role.contact]) { const m = measured(sprite, f, u.cells); if (!m) continue; const v = Math.min(m.raise / m.bodyH, (m.body.b - m.box.t + 1) / ref.bodyH - 1); if (v > raise) { raise = v; at = f } }
    if (at >= 0) { row.raise = round(raise); row.raiseFrame = at }
  }
  return row
}
export function checkWeaponOrder(sprite: string, plan: IdlePlan | null, kit: Kit): Issue[] {
  const r = weaponOrderRow(sprite, plan, kit), out: Issue[] = []
  if (!r.measured) return out
  if (kit === 'spear' && r.reach! < LIMIT.spearReach) out.push({ hero: sprite, rule: 'R3', what: '창 뻗음', value: r.reach!, limit: LIMIT.spearReach, frame: r.contact!, note: `닿는 칸 ${r.contact} 의 앞 끝이 서기보다 몸 키의 ${r.reach} 만 나간다` })
  if (kit === 'bow' && r.front! < LIMIT.bowFront) out.push({ hero: sprite, rule: 'R3', what: '활 뻗음', value: r.front!, limit: LIMIT.bowFront, frame: r.contact!, note: `쏘는 칸 ${r.contact} 의 앞 끝이 몸 한가운데에서 몸 키의 ${r.front} 만 나간다` })
  if (kit === 'spear' && r.raise !== undefined && r.raise > LIMIT.spearRaise) out.push({ hero: sprite, rule: 'R3', what: '창 치켜듦', value: r.raise, limit: LIMIT.spearRaise, frame: r.raiseFrame!, note: `칸 ${r.raiseFrame} 에서 창이 머리 위로 몸 키의 ${r.raise} 솟는다 (찌르기가 아니라 내려찍기로 보인다)` })
  return out
}

/** R2 — 열전 장수 그리는 코드가 코드로 지은 몸을 부르는 곳 (없어야 한다) */
export function codeBodyUses(root = ROOT): string[] {
  const hits: string[] = []
  const walk = (dir: string) => { for (const e of readdirSync(dir, { withFileTypes: true })) { if (e.isDirectory()) walk(dir + e.name + '/'); else if (/\.ts$/.test(e.name)) scan(dir + e.name) } }
  const scan = (file: string) => {
    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, i) => { if (/\b(drawSkillMesh|drawSkillRig|rigSkin)\b|skill-mesh(\.ts)?['"]/.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line)) hits.push(`${file.slice(root.length)}:${i + 1}`) })
  }
  walk(root + 'src/')
  return hits
}

/* ───────────── R4 승리 그림 ───────────── */
export interface VictoryRow { key: string; base: number; awake: number; lean: number }
/** jpg 색 분포는 PIL 로 (CI 에 python3-pil 이 있다 · asset-lint 와 같은 길) — 못 돌리면 null (안 잼) */
export function jpgHists(files: string[]): Record<string, number[]> | null {
  const launcher = !process.env.SPRITE_PYTHON && process.platform === 'win32'
  const python = process.env.SPRITE_PYTHON || (launcher ? 'py' : 'python3')
  const run = spawnSync(python, [...(launcher ? ['-3'] : []), '-X', 'utf8', '-I', ROOT + 'tools/hero-consistency-jpg.py'], { input: files.join('\n'), encoding: 'utf8', maxBuffer: 1 << 28 })
  if (run.status !== 0) return null
  try { return JSON.parse(run.stdout) } catch { return null }
}
/** jpg 색 분포도 파일(크기·고친 때)이 같으면 지난 값을 쓴다 (tools/out/hero-lint/cache-jpg.json) */
function rememberedHists(files: string[]): Record<string, number[]> | null {
  const file = OUT + 'cache-jpg.json'
  let had: Record<string, number[]> = {}
  try { const j = JSON.parse(readFileSync(file, 'utf8')); if (j.ver === CACHE_VER) had = j.rows } catch { /* 처음 */ }
  const key = (f: string) => f + '|' + fileSig(f), need = files.filter(f => !(key(f) in had))
  if (need.length) {
    const got = jpgHists(need); if (!got) return null
    for (const f of need) had[key(f)] = got[f]!
    try { mkdirSync(OUT, { recursive: true }); writeFileSync(file, JSON.stringify({ ver: CACHE_VER, rows: had })) } catch { /* 기억은 없어도 된다 */ }
  }
  return Object.fromEntries(files.map(f => [f, had[key(f)]!]))
}
const ovl = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.min(v, b[i]!), 0)
/** 승리 그림마다 평소 초상·각성 초상과의 색 겹침(0~1) · only 를 주면 그 그림을 승리 그림으로 잰다(시험) */
export function victoryRows(only?: Record<string, string>): VictoryRow[] | null {
  const dir = ROOT + 'public/realm/raid/ending/', bust = ROOT + 'public/realm/bust/', awaken = ROOT + 'public/realm/awaken/'
  const keys = only ? Object.keys(only) : readdirSync(dir).filter(f => /^victory_.+\.jpg$/.test(f)).map(f => f.slice(8, -4))
  const todo = keys.filter(k => existsSync(bust + k + '.jpg') && existsSync(awaken + k + '.jpg'))
  const files = todo.flatMap(k => [only?.[k] ?? dir + `victory_${k}.jpg`, bust + k + '.jpg', awaken + k + '.jpg'])
  const h = rememberedHists(files); if (!h) return null
  return todo.map((k, i) => { const v = h[files[i * 3]!]!, b = h[files[i * 3 + 1]!]!, a = h[files[i * 3 + 2]!]!; const base = round(ovl(v, b)), awake = round(ovl(v, a)); return { key: k, base, awake, lean: round(awake - base) } })
}
export const checkVictory = (rows: VictoryRow[]): Issue[] => rows.filter(r => r.lean > LIMIT.victory).map(r => ({ hero: r.key, rule: 'R4' as const, what: '승리 그림 차림', value: r.lean, limit: LIMIT.victory, note: `각성 초상과 색 겹침 ${r.awake} · 평소 초상과 색 겹침 ${r.base}` }))

/* ───────────── 전 장수 ───────────── */
export interface Hero { sprite: string; kit: Kit; plan: IdlePlan | null }
/** 열전에 설 수 있는 장수 띠 — 무기 표(kit-table) + 서기 계획이 있는 띠(각성 aw1- 는 본 장수의 무기) 가운데 그림이 있는 것 */
export function raidHeroes(): Hero[] {
  const plans = HAEBI_IDLE.plans as Readonly<Record<string, IdlePlan>>, kits = KIT_BY_SPRITE as Readonly<Record<string, Kit>>
  const names = [...new Set([...Object.keys(kits), ...Object.keys(plans)])]
  const out: Hero[] = []
  for (const sprite of names) {
    const kit = kits[sprite] ?? kits[sprite.replace(/^aw[12]-/, '')]
    if (!kit || !existsSync(`${STRIPS}gen-${sprite}.png`)) continue
    out.push({ sprite, kit, plan: plans[sprite] ?? null })
  }
  return out
}
/** 계획이 덧 띠 칸을 쓰는데 덧 띠가 없으면 게임은 그 칸을 뺀다(usablePlan) — 린트도 같은 계획으로 잰다 */
export function playablePlan(sprite: string, plan: IdlePlan | null): IdlePlan | null {
  if (!plan || plan.cells <= STRIP_CELLS || existsSync(`${STRIPS}gen-${sprite}-x.png`)) return plan
  const ok = (c: readonly number[] | undefined) => c !== undefined && c.every(n => n < STRIP_CELLS)
  const { attack, fall, quirk, breath, blink, hurt, rise, xGeom: _x, ...rest } = plan
  return { ...rest, cells: STRIP_CELLS, ...(attack && ok(attack.cells) ? { attack } : {}), ...(ok(fall) ? { fall: fall! } : {}), ...(ok(quirk) ? { quirk: quirk! } : {}), ...(ok(hurt) ? { hurt: hurt! } : {}), ...(ok(rise) ? { rise: rise! } : {}), ...(ok(breath) ? { breath: breath! } : {}), ...(blink !== undefined && blink < STRIP_CELLS ? { blink } : {}) }
}
export function lintAll(opts: { victory?: boolean } = {}): { issues: Issue[]; skipped: string[] } {
  const issues: Issue[] = [], skipped: string[] = []
  for (const h of raidHeroes()) {
    const plan = playablePlan(h.sprite, h.plan)
    issues.push(...checkSameBody(h.sprite, plan, h.kit), ...checkWeaponOrder(h.sprite, plan, h.kit))
  }
  for (const at of codeBodyUses()) issues.push({ hero: at, rule: 'R2', what: '코드로 지은 몸', value: 1, limit: 0, note: '열전 장수는 그린 칸으로만 그린다 (mesh·rig 호출이 남아 있다)' })
  if (opts.victory !== false) {
    const rows = victoryRows()
    if (rows) issues.push(...checkVictory(rows)); else skipped.push('R4 승리 그림: 파이썬(PIL)을 못 돌려 안 잼')
  }
  return { issues, skipped }
}
/**
 * 후보 띠 폴더(gen-<장수>.png · gen-<장수>-x.png)를 게임의 계획으로 잰다 — 넘기기 전 관문(tools/asset-check-dir.mjs)이 부른다.
 * 계획·무기는 게임 것(HAEBI_IDLE.plans · kit-table)을 쓰고, 표에 없는 새 장수는 기본 차례·칼로 R1 만 잰다. 기준선은 안 본다(새 그림은 깨끗해야 한다)
 */
export function lintStripDir(dir: string): Issue[] {
  const plans = HAEBI_IDLE.plans as Readonly<Record<string, IdlePlan>>, kits = KIT_BY_SPRITE as Readonly<Record<string, Kit>>
  const folder = dir.replace(/\\/g, '/').replace(/\/?$/, '/'), out: Issue[] = []
  const names = [...new Set(readdirSync(folder).map(f => /^gen-(.+?)(?:-x)?\.png$/.exec(f)).filter((m): m is RegExpExecArray => !!m && !m[0].includes('_hd')).map(m => m[1]!))]
  STRIPS = folder; stripCache.clear(); measureCache.clear()
  try {
    for (const sprite of names) {
      if (!existsSync(`${folder}gen-${sprite}.png`)) continue
      const kit = kits[sprite] ?? kits[sprite.replace(/^aw[12]-/, '')], plan = playablePlan(sprite, plans[sprite] ?? null)
      out.push(...checkSameBody(sprite, plan, kit ?? 'sword'), ...(kit ? checkWeaponOrder(sprite, plan, kit) : []))
    }
  } finally { STRIPS = GAME_STRIPS; stripCache.clear(); measureCache.clear() }
  return out
}
export const issueKey = (i: Issue) => `${i.rule}|${i.hero}|${i.what}`
export function loadBaseline(): Set<string> {
  if (!existsSync(BASELINE)) return new Set()
  const j = JSON.parse(readFileSync(BASELINE, 'utf8')) as { known: Record<string, string[]> }
  return new Set(Object.entries(j.known).flatMap(([rule, list]) => list.map(x => `${rule}|${x}`)))
}

/* ───────────── 확인 그림 ───────────── */
/** 칸들을 불투명 상자로 잘라 발 줄(몸 덩이 아래)에 맞춰 나란히 놓은 2배 그림 — 맨 왼쪽이 서기 칸 */
export function sideBySide(sprite: string, frames: number[], cells: number, file: string) {
  const got = frames.map(f => ({ c: cellOf(sprite, f, cells), m: measured(sprite, f, cells) })).filter((x): x is { c: Cell; m: Measure } => !!x.c && !!x.m)
  if (!got.length) return
  const pad = 8, Z = 2, up = Math.max(...got.map(x => x.m.body.b - x.m.box.t)), down = Math.max(...got.map(x => x.m.box.b - x.m.body.b))
  const W = got.reduce((s, x) => s + x.m.box.r - x.m.box.l + 1 + pad, pad), H = up + down + 1, out = new Uint8Array(W * Z * H * Z * 4)
  for (let i = 0; i < W * Z * H * Z; i++) { out[i * 4] = 58; out[i * 4 + 1] = 66; out[i * 4 + 2] = 78; out[i * 4 + 3] = 255 }
  let ox = pad
  for (const { c, m } of got) {
    const oy = up - (m.body.b - m.box.t)
    for (let y = m.box.t; y <= m.box.b; y++) for (let x = m.box.l; x <= m.box.r; x++) {
      const s = (y * c.w + x) * 4, a = c.px[s + 3]! / 255; if (!a) continue
      const X = ox + x - m.box.l, Y = oy + y - m.box.t
      for (let dy = 0; dy < Z; dy++) for (let dx = 0; dx < Z; dx++) { const o = ((Y * Z + dy) * W * Z + X * Z + dx) * 4; for (let k = 0; k < 3; k++) out[o + k] = Math.round(c.px[s + k]! * a + out[o + k]! * (1 - a)) }
    }
    ox += m.box.r - m.box.l + 1 + pad
  }
  writeFileSync(file, encodePng(W * Z, H * Z, out))
}

/* ───────────── 실행 ───────────── */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
function main() {
  const arg = new Set(process.argv.slice(2))
  mkdirSync(OUT, { recursive: true })
  if (arg.has('--dump')) {
    const rows = raidHeroes().map(h => { const plan = playablePlan(h.sprite, h.plan); return { sprite: h.sprite, kit: h.kit, body: sameBodyRows(h.sprite, plan, h.kit).rows, order: weaponOrderRow(h.sprite, plan, h.kit) } })
    writeFileSync(OUT + 'dump.json', JSON.stringify({ rows, victory: victoryRows() }))
    console.log('잰 값:', OUT + 'dump.json'); return
  }
  const { issues, skipped } = lintAll(), known = loadBaseline()
  const fresh = issues.filter(i => !known.has(issueKey(i)))
  if (arg.has('--update-baseline')) {
    const by: Record<string, string[]> = { R1: [], R2: [], R3: [], R4: [] }
    for (const i of issues) by[i.rule]!.push(`${i.hero}|${i.what}`)
    for (const k of Object.keys(by)) by[k] = [...new Set(by[k])].sort()
    writeFileSync(BASELINE, JSON.stringify({ note: '장수 한결같음 린트의 알려진 위반 — 새로 생기는 것만 막는다. 고친 장수는 여기서 지운다 (tools/hero-consistency-lint.ts --update-baseline)', known: by }, null, 1) + '\n')
    console.log(`기준선 적음: ${issues.length}`); return
  }
  const show = arg.has('--all') ? issues : fresh
  for (const i of show) console.log(`${i.hero} · ${i.rule} ${i.what} · ${i.value} · 기준 ${i.limit} · ${i.note}`)
  for (const s of skipped) console.log('안 잼 · ' + s)
  const stale = [...known].filter(k => !issues.some(i => issueKey(i) === k))
  if (stale.length) console.log(`기준선에만 있고 이제 안 걸리는 것 ${stale.length} (기준선에서 지울 것): ${stale.slice(0, 8).join(' , ')}${stale.length > 8 ? ' …' : ''}`)
  if (arg.has('--report')) writeReport(issues, known, skipped)
  console.log(`장수 ${raidHeroes().length} · 알려진 위반 ${issues.length - fresh.length} · 걸린 곳 ${fresh.length}`)
  if (fresh.length) process.exitCode = 1
}
function writeReport(issues: Issue[], known: Set<string>, skipped: string[]) {
  const lines: string[] = ['# 장수 한결같음 린트 결과', '', `장수 띠 ${raidHeroes().length} · 걸린 곳 ${issues.length} (기준선 밖 ${issues.filter(i => !known.has(issueKey(i))).length})`, '']
  for (const [rule, title] of [['R1', '같은 몸 (서기 칸과 다른 옷·등신·키)'], ['R2', '그린 몸만'], ['R3', '무기에 맞는 차례'], ['R4', '승리 그림 차림']] as const) {
    const list = issues.filter(i => i.rule === rule).sort((a, b) => Math.abs(b.value - b.limit) - Math.abs(a.value - a.limit))
    lines.push(`## ${rule} ${title} — ${list.length}곳 · 장수 ${new Set(list.map(i => i.hero)).size}`, '')
    if (list.length) { lines.push('| 장수 | 무엇 | 잰 값 | 기준 | 풀이 |', '|---|---|---|---|---|'); for (const i of list) lines.push(`| ${i.hero} | ${i.what} | ${i.value} | ${i.limit} | ${i.note} |`); lines.push('') }
  }
  if (skipped.length) lines.push('## 안 잰 것', '', ...skipped.map(s => '- ' + s), '')
  const heroes = raidHeroes(), unmeasured: Record<string, number> = {}
  for (const h of heroes) if (h.kit !== 'spear' && h.kit !== 'bow') unmeasured[h.kit] = (unmeasured[h.kit] ?? 0) + 1
  const heads = heroes.map(h => ({ h, v: headShare(sameBodyRows(h.sprite, playablePlan(h.sprite, h.plan), h.kit).rows) })).filter((x): x is { h: Hero; v: number } => x.v !== null && x.v < .87).sort((a, b) => a.v - b.v)
  lines.push('## 참고: 머리 몫 (판정 안 함 · 재는 법이 거칠다)', '', '선 자세 칸의 머리 몫이 서기 칸의 몇 배인가. 낮을수록 공격 칸의 머리가 작다(등신이 다르다). 밝은 옷·맨살·수염에서 틀리니 눈으로 볼 차례로만 쓴다.', '', heads.slice(0, 40).map(x => `${x.h.sprite} ${x.v}`).join(' · '), '')
  lines.push('## R3 안 잰 무기', '', Object.entries(unmeasured).map(([k, n]) => `${k} ${n}`).join(' · '), '')
  writeFileSync(OUT + 'report.md', lines.join('\n'))
  // 확인 그림: R1·R3 에서 심한 장수부터
  const worst = new Map<string, number>()
  for (const i of issues) if (i.rule === 'R1' || i.rule === 'R3') worst.set(i.hero, Math.max(worst.get(i.hero) ?? 0, Math.abs(i.value - i.limit) / (i.limit || 1)))
  for (const [sprite] of [...worst].sort((a, b) => b[1] - a[1]).slice(0, 16)) {
    const h = heroes.find(x => x.sprite === sprite); if (!h) continue
    const plan = playablePlan(h.sprite, h.plan), u = usedCells(plan, h.kit), role = attackRole(h.kit, plan?.attack)
    // 서기 칸 + 공격(준비·예비·닿음·마무리 끝) + 맞음 + 버릇 첫 칸 — 한눈에 들어오게 아홉 칸까지
    const pick = [u.base[0]!, role.ready, ...role.antic.slice(-1), ...role.swing.slice(-1), role.contact, ...role.recover.slice(-1), ...u.uses.filter(x => x.use === 'hurt').map(x => x.frame).slice(0, 1), ...u.uses.filter(x => x.use === 'quirk').map(x => x.frame).slice(0, 2)]
    sideBySide(sprite, [...new Set(pick)].slice(0, 9), u.cells, `${OUT}${sprite}.png`)
  }
  console.log('보고서:', OUT + 'report.md')
}
