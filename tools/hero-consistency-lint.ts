/**
 * 장수 한결같음 린트 — 그림 한 장이 아니라 「게임이 칸들을 어떻게 이어 쓰는가」를 잰다 (형 12-24 「돌개나 노을 같은 거 못 잡아냈다면 테스트가 쓰레기」).
 *   node --experimental-strip-types --no-warnings tools/hero-consistency-lint.ts            → 걸린 곳 N (기준선 밖이 있으면 exit 1)
 *   … --report      tools/out/hero-lint/report.md 와 확인 그림(*.png)을 쓴다
 *   … --all         기준선에 있는 것도 찍는다      … --update-baseline   지금 걸린 것을 기준선으로 적는다(사람이 보고 나서만)
 *   … --dump        잰 값을 JSON 으로 (기준 맞출 때)
 *
 * R1 같은 몸   서기 칸과 공격·맞음·버릇·일어남·쓰러짐 칸의 몸 색(옷)·몸 키가 같은 사람인가
 * (R2 그린 몸만 — 코드로 지은 몸은 12-24 에 걷어냈다. 그리는 길은 tests/hero-consistency.test.ts 가 skillBodySource 로 지킨다 · 린트에는 규칙이 없다)
 * R3 무기 차례 창은 내지르는 칸이 앞으로 뻗고 머리 위로 치켜든 칸이 없는가 · 활은 쏘는 칸에 활이 앞에 있는가
 * R4 승리 차림 비각성 승리 그림이 평소 초상보다 각성 초상에 더 가깝지 않은가
 * 기준값은 맨 아래 LIMIT — 근거(옛 사례 값 대 통과 사례 값)는 그 곁 주석과 tests/hero-consistency.test.ts.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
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
   * 열기가 가는 목을 끊어 머리가 몸 덩이에서 떨어진 칸: 가장 큰 덩이 바로 위의 덩이를 몸에 합친다 —
   * 크기가 몸 덩이의 joinShare 이상 · 세로 틈 joinGap px 이하 · 가로로 몸 덩이 한가운데를 덮을 때만(머리 위로 든 무기 날은 대개 옆으로 비껴 있다).
   * 근거(12-25): 부들 칸 0 몸 덩이 y 51~154 → 17~154 · 공격 몸 키 1.269 → .971
   */
  joinShare: .1, joinGap: 10,
  /**
   * R1 옷 색: 서기 칸과 몸 색 분포의 겹침(0~1 · 1 이 같음)의 묶음 가운데 값이 이보다 낮으면 다른 옷.
   * 근거(12-24): 옛 아로(덧 띠 공격) .717 · 맞음 .738 · 일어남 .73 → 걸림 / 지금 아로 .927 · 소서노 .897 · 해솔 .865 · 해비 .88 · 주몽 .918 · 아라 .94 · 버들 .812 → 통과.
   * .74~.78 사이를 눈으로 본 여덟 가운데 뚜렷이 다른 옷은 셋이라(색만 바랜 판이 섞인다) 선을 .74 에 둔다.
   * 한계(12-25 머리를 몸 덩이에 합친 뒤): 머리·살 몫이 자세마다 달라 같은 옷이 .70~.74 로 걸리는 장수가 있다(각성 소금 과부 .708 · 비라 .735 · 압독 여왕 .737)
   */
  cloth: .74,
  /**
   * R1 몸 키: 묶음의 몸 키 가운데 값이 서기 칸의 이 배를 넘으면 다른 몸 (사람이 공격하며 키가 12% 넘게 커지지 않는다).
   * 아래쪽(작게 그려진 몸)은 판정하지 않는다 — 12-25 에 재 보니 낮춘 자세와 숫자로 안 갈린다: 형이 지적한 옛 그림의 공격 가운데 값이 부들 .912 · 물새 .967 · 각성 넷 .81~.87 인데
   * 합격한 해비의 본 띠 공격 칸이 .72~.90(웅크려 찍는 자세) · 고쳐 그린 각성 무희 .932 다. 몸 넓이(√)로 재도 옛 부들 .87~.91 대 해비 .80~.92 로 겹친다. 작게 그려진 몸은 칸 그림 관문(asset-lint L8)과 눈 검수의 몫이다
   */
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
  /** 몸 덩이(가는 것을 걷어낸 가장 큰 덩이 + 바로 위에 떨어진 머리 덩이) 상자 · 키 · 가로 한가운데 */
  body: { l: number; t: number; r: number; b: number }; bodyH: number; cx: number
  /** 몸 덩이 색 분포(512 칸 · 합 1) */
  hist: Float32Array
  /** 무기가 머리 위로 솟은 px(몸 덩이 꼭대기 − 전체 상자 꼭대기) · 앞(오른쪽) 끝이 몸 한가운데에서 나간 px */
  raise: number; reach: number
  /** 칸 지문 — 불투명 상자로 자른 화소의 해시. 같은 그림을 복사해 넣은 칸을 알아본다(칸 안에서 옮겨 놓은 것도 같다) */
  print: string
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
/** 몸 덩이 — 가장 큰 덩이 + (있으면) 바로 위에 떨어진 머리 덩이 (LIMIT.joinShare · joinGap) */
function bodyBlob(mask: Uint8Array, w: number, h: number): Uint8Array {
  const label = new Int32Array(w * h), stack: number[] = []
  const blobs: { n: number; l: number; t: number; r: number; b: number }[] = [{ n: 0, l: 0, t: 0, r: 0, b: 0 }]
  let best = 0
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || label[i]) continue
    const id = blobs.length, g = { n: 0, l: w, t: h, r: -1, b: -1 }
    blobs.push(g); label[i] = id; stack.push(i)
    while (stack.length) {
      const p = stack.pop()!, x = p % w, y = (p - x) / w; g.n++
      if (x < g.l) g.l = x; if (x > g.r) g.r = x; if (y < g.t) g.t = y; if (y > g.b) g.b = y
      if (x > 0 && mask[p - 1] && !label[p - 1]) { label[p - 1] = id; stack.push(p - 1) }
      if (x < w - 1 && mask[p + 1] && !label[p + 1]) { label[p + 1] = id; stack.push(p + 1) }
      if (y > 0 && mask[p - w] && !label[p - w]) { label[p - w] = id; stack.push(p - w) }
      if (y < h - 1 && mask[p + w] && !label[p + w]) { label[p + w] = id; stack.push(p + w) }
    }
    if (g.n > blobs[best]!.n) best = id
  }
  const out = new Uint8Array(w * h)
  if (!best) return out
  const main = blobs[best]!, mid = (main.l + main.r) / 2
  let head = 0
  for (let id = 1; id < blobs.length; id++) {
    const g = blobs[id]!
    if (id === best || g.n < main.n * LIMIT.joinShare || g.t >= main.t || main.t - g.b - 1 > LIMIT.joinGap || g.b >= (main.t + main.b) / 2 || g.l > mid || g.r < mid) continue
    if (!head || g.n > blobs[head]!.n) head = id
  }
  for (let i = 0; i < w * h; i++) if (label[i] === best || (head && label[i] === head)) out[i] = 1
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
  const blob = bodyBlob(opened, w, h)
  const body = { l: w, t: h, r: -1, b: -1 }
  let sumX = 0, n = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (blob[y * w + x]) {
    sumX += x; n++
    if (x < body.l) body.l = x; if (x > body.r) body.r = x; if (y < body.t) body.t = y; if (y > body.b) body.b = y
  }
  if (!n) return null
  const bodyH = body.b - body.t + 1
  const hist = new Float32Array(BINS ** 3)
  for (let y = body.t; y <= body.b; y++) for (let x = body.l; x <= body.r; x++) {
    const i = y * w + x; if (!blob[i]) continue
    hist[(px[i * 4]! >> 5) * BINS * BINS + (px[i * 4 + 1]! >> 5) * BINS + (px[i * 4 + 2]! >> 5)]!++
  }
  for (let k = 0; k < hist.length; k++) hist[k]! /= n
  const cx = sumX / n
  const print = createHash('sha1').update(`${w}x${h}:`).update(px).digest('hex').slice(0, 16)
  return { box, body, bodyH, cx, hist, raise: body.t - box.t, reach: box.r - cx, print }
}
/** 두 색 분포(합 1)의 겹침 (0~1 · 1 이 같음) — 칸마다 작은 쪽을 더한다. 그늘 한 단 차이를 봐주려면 넘기기 전에 soften 으로 퍼뜨린다 */
export function overlap(a: ArrayLike<number>, b: ArrayLike<number>): number {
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
export type Rule = 'R1' | 'R3' | 'R4'
export interface Issue { hero: string; rule: Rule; what: string; value: number; limit: number; frame?: number; note: string }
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
const CACHE_FILE = OUT + 'cache.json', CACHE_VER = 'm7'
let rowCache: Record<string, unknown> | null = null, cacheDirty = false
const fileSig = (f: string) => { try { const st = statSync(f); return `${st.size}.${Math.round(st.mtimeMs)}` } catch { return '-' } }
function remembered<T>(what: string, sprite: string, plan: IdlePlan | null, kit: Kit, make: () => T): T {
  if (!rowCache) {
    try { const j = JSON.parse(readFileSync(CACHE_FILE, 'utf8')); rowCache = j.ver === CACHE_VER ? j.rows : {} } catch { rowCache = {} }
    process.on('exit', () => { if (cacheDirty) try { mkdirSync(OUT, { recursive: true }); writeFileSync(CACHE_FILE, JSON.stringify({ ver: CACHE_VER, rows: rowCache })) } catch { /* 기억은 없어도 된다 */ } })
  }
  const key = [what, STRIPS === GAME_STRIPS ? '' : STRIPS, sprite, kit, fileSig(`${STRIPS}gen-${sprite}.png`), fileSig(`${STRIPS}gen-${sprite}-x.png`), LIMIT.alpha, LIMIT.open, LIMIT.joinShare, LIMIT.joinGap, JSON.stringify(plan)].join('|')
  if (key in rowCache!) return rowCache![key] as T
  const v = make(); rowCache![key] = v; cacheDirty = true
  return v
}
/** print — 칸 지문(Measure.print) · dup — 서기 칸을 그대로 복사해 넣은 칸(자리 채움). 묶음의 가운데 값을 낼 때 dup 은 빼고, 지문이 같은 칸은 한 번만 센다 */
export interface BodyRow { use: Use; role?: string; frame: number; cloth: number; tall: number; px: number; print: string; dup?: true }
/** R1 재기 — 쓰는 칸마다 서기 칸(base 첫 칸)과의 차이 */
export const sameBodyRows = (sprite: string, plan: IdlePlan | null, kit: Kit) => remembered('body', sprite, plan, kit, () => sameBodyRowsNow(sprite, plan, kit))
function sameBodyRowsNow(sprite: string, plan: IdlePlan | null, kit: Kit): { rows: BodyRow[]; missing: number[] } {
  const u = usedCells(plan, kit), ref = measured(sprite, u.base[0]!, u.cells), rows: BodyRow[] = [], missing: number[] = []
  if (!ref) return { rows, missing: [u.base[0]!] }
  const refH = soften(ref.hist), seen = new Set<number>()
  const basePrints = new Set(u.base.map(f => measured(sprite, f, u.cells)?.print))
  for (const x of u.uses) {
    if (seen.has(x.frame) || u.base.includes(x.frame)) continue
    seen.add(x.frame)
    const m = measured(sprite, x.frame, u.cells)
    if (!m) { missing.push(x.frame); continue }
    rows.push({ use: x.use, ...(x.role ? { role: x.role } : {}), frame: x.frame, cloth: round(overlap(refH, soften(m.hist))), tall: round(m.bodyH / ref.bodyH), px: m.bodyH, print: m.print, ...(basePrints.has(m.print) ? { dup: true as const } : {}) })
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
  const group = (name: string, all: BodyRow[]) => {
    // 복사본은 빼고 잰다 — 서기 칸을 복사해 넣은 칸(옷 색 1 · 몸 키 1)과 같은 그림을 두 번 쓴 칸이 가운데 값을 끌어가 새로 그린 칸의 흠을 가린다. 남는 칸이 없으면 판정하지 않는다.
    // 덧 띠에 본 띠 공격 칸(12~17)을 그대로 옮겨 둔 것은 빼지 않는다 — 그 장수의 진짜 공격 그림이다(해솔·소서노·아라 · 전 장수 덧 띠 칸의 788)
    const once = new Set<string>()
    const list = all.filter(r => !r.dup && !once.has(r.print) && once.add(r.print))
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
/** 승리 그림마다 평소 초상·각성 초상과의 색 겹침(0~1) · only 를 주면 그 그림을 승리 그림으로 잰다(시험) */
export function victoryRows(only?: Record<string, string>): VictoryRow[] | null {
  const dir = ROOT + 'public/realm/raid/ending/', bust = ROOT + 'public/realm/bust/', awaken = ROOT + 'public/realm/awaken/'
  const keys = only ? Object.keys(only) : readdirSync(dir).filter(f => /^victory_.+\.jpg$/.test(f)).map(f => f.slice(8, -4))
  const todo = keys.filter(k => existsSync(bust + k + '.jpg') && existsSync(awaken + k + '.jpg'))
  const files = todo.flatMap(k => [only?.[k] ?? dir + `victory_${k}.jpg`, bust + k + '.jpg', awaken + k + '.jpg'])
  const h = rememberedHists(files); if (!h) return null
  return todo.map((k, i) => { const v = h[files[i * 3]!]!, b = h[files[i * 3 + 1]!]!, a = h[files[i * 3 + 2]!]!; const base = round(overlap(v, b)), awake = round(overlap(v, a)); return { key: k, base, awake, lean: round(awake - base) } })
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
export function lintAll(opts: { victory?: boolean } = {}): { issues: Issue[]; skipped: string[]; unmeasured: Rule[] } {
  const issues: Issue[] = [], skipped: string[] = [], unmeasured: Rule[] = []
  for (const h of raidHeroes()) {
    const plan = playablePlan(h.sprite, h.plan)
    issues.push(...checkSameBody(h.sprite, plan, h.kit), ...checkWeaponOrder(h.sprite, plan, h.kit))
  }
  if (opts.victory !== false) {
    const rows = victoryRows()
    if (rows) issues.push(...checkVictory(rows)); else { skipped.push('R4 승리 그림: 파이썬(PIL)을 못 돌려 안 잼'); unmeasured.push('R4') }
  } else unmeasured.push('R4')
  return { issues, skipped, unmeasured }
}
/**
 * 후보 띠 폴더(gen-<장수>.png · gen-<장수>-x.png)를 게임의 계획으로 잰다 — 넘기기 전 관문(tools/asset-check-dir.mjs)이 부른다.
 * 계획·무기는 게임 것(HAEBI_IDLE.plans · kit-table)을 쓰고, 표에 없는 새 장수는 기본 차례·칼로 R1 만 잰다. 기준선은 안 본다(새 그림은 깨끗해야 한다)
 */
export function lintStripDir(dir: string): Issue[] {
  const plans = HAEBI_IDLE.plans as Readonly<Record<string, IdlePlan>>, kits = KIT_BY_SPRITE as Readonly<Record<string, Kit>>
  const folder = dir.replace(/\\/g, '/').replace(/\/?$/, '/'), out: Issue[] = []
  const names = [...new Set(readdirSync(folder).map(f => /^gen-(.+?)(?:-x)?\.png$/.exec(f)).filter((m): m is RegExpExecArray => !!m && !m[0].includes('_hd')).map(m => m[1]!))]
  inStripDir(folder, () => {
    for (const sprite of names) {
      if (!existsSync(`${folder}gen-${sprite}.png`)) continue
      const kit = kits[sprite] ?? kits[sprite.replace(/^aw[12]-/, '')], plan = playablePlan(sprite, plans[sprite] ?? null)
      out.push(...checkSameBody(sprite, plan, kit ?? 'sword'), ...(kit ? checkWeaponOrder(sprite, plan, kit) : []))
    }
  })
  return out
}
/** 띠 그림을 다른 폴더(끝이 / )에서 읽으며 fn 을 돌린다 — 후보 폴더 검사 · 옛 그림으로 기준 맞추기 */
export function inStripDir<T>(folder: string, fn: () => T): T {
  STRIPS = folder; stripCache.clear(); measureCache.clear()
  try { return fn() } finally { STRIPS = GAME_STRIPS; stripCache.clear(); measureCache.clear() }
}
export const issueKey = (i: Issue) => `${i.rule}|${i.hero}|${i.what}`
export function loadBaseline(): Set<string> {
  if (!existsSync(BASELINE)) return new Set()
  const j = JSON.parse(readFileSync(BASELINE, 'utf8')) as { known: Record<string, string[]> }
  return new Set(Object.entries(j.known).flatMap(([rule, list]) => list.map(x => `${rule}|${x}`)))
}
/**
 * 기준선과 맞대기 — fresh: 기준선에 없는 새 위반 · stale: 기준선에만 남고 이제 안 걸리는 항목.
 * 둘 다 실패다: stale 을 그냥 두면 고친 장수가 되돌아가도(다시 걸려도) 「알려진 위반」으로 지나간다. 못 잰 규칙(unmeasured)의 항목은 stale 로 치지 않는다
 */
export function againstBaseline(issues: readonly Issue[], known: ReadonlySet<string>, unmeasured: readonly Rule[] = []): { fresh: Issue[]; stale: string[] } {
  const now = new Set(issues.map(issueKey))
  return { fresh: issues.filter(i => !known.has(issueKey(i))), stale: [...known].filter(k => !now.has(k) && !unmeasured.some(r => k.startsWith(r + '|'))) }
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
  const { issues, skipped, unmeasured } = lintAll(), known = loadBaseline()
  const { fresh, stale } = againstBaseline(issues, known, unmeasured)
  if (arg.has('--update-baseline')) {
    const by: Record<string, string[]> = { R1: [], R3: [], R4: [] }
    for (const i of issues) by[i.rule]!.push(`${i.hero}|${i.what}`)
    // 못 잰 규칙의 옛 항목은 그대로 둔다
    for (const k of known) { const [rule, ...rest] = k.split('|'); if (unmeasured.includes(rule as Rule)) by[rule!]!.push(rest.join('|')) }
    for (const k of Object.keys(by)) by[k] = [...new Set(by[k])].sort()
    writeFileSync(BASELINE, JSON.stringify({ note: '장수 한결같음 린트의 알려진 위반 — 새로 생기는 것만 막는다. 고친 장수는 여기서 지운다 (tools/hero-consistency-lint.ts --update-baseline)', known: by }, null, 1) + '\n')
    console.log(`기준선 적음: ${issues.length}`); return
  }
  const show = arg.has('--all') ? issues : fresh
  for (const i of show) console.log(`${i.hero} · ${i.rule} ${i.what} · ${i.value} · 기준 ${i.limit} · ${i.note}`)
  for (const s of skipped) console.log('안 잼 · ' + s)
  for (const k of stale) console.log(`${k.split('|').join(' · ')} · 고쳐졌으니 기준선에서 지워라 (tools/hero-consistency-baseline.json · 그대로 두면 되돌아가도 못 막는다)`)
  if (arg.has('--report')) writeReport(issues, known, skipped)
  console.log(`장수 ${raidHeroes().length} · 알려진 위반 ${issues.length - fresh.length} · 걸린 곳 ${fresh.length} · 기준선에서 지울 것 ${stale.length}`)
  if (fresh.length || stale.length) process.exitCode = 1
}
function writeReport(issues: Issue[], known: Set<string>, skipped: string[]) {
  const lines: string[] = ['# 장수 한결같음 린트 결과', '', `장수 띠 ${raidHeroes().length} · 걸린 곳 ${issues.length} (기준선 밖 ${issues.filter(i => !known.has(issueKey(i))).length})`, '']
  for (const [rule, title] of [['R1', '같은 몸 (서기 칸과 다른 옷·키)'], ['R3', '무기에 맞는 차례'], ['R4', '승리 그림 차림']] as const) {
    const list = issues.filter(i => i.rule === rule).sort((a, b) => Math.abs(b.value - b.limit) - Math.abs(a.value - a.limit))
    lines.push(`## ${rule} ${title} — ${list.length}곳 · 장수 ${new Set(list.map(i => i.hero)).size}`, '')
    if (list.length) { lines.push('| 장수 | 무엇 | 잰 값 | 기준 | 풀이 |', '|---|---|---|---|---|'); for (const i of list) lines.push(`| ${i.hero} | ${i.what} | ${i.value} | ${i.limit} | ${i.note} |`); lines.push('') }
  }
  if (skipped.length) lines.push('## 안 잰 것', '', ...skipped.map(s => '- ' + s), '')
  const heroes = raidHeroes(), unmeasured: Record<string, number> = {}
  for (const h of heroes) if (h.kit !== 'spear' && h.kit !== 'bow') unmeasured[h.kit] = (unmeasured[h.kit] ?? 0) + 1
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
