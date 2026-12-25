/**
 * 지도의 움직이는 겹 하나 — 계절 덮개 · 구름 그림자 · 밥 짓는 연기 · 적과 맞닿은 둘레의 흐르는 붉은 점선
 * (아트 검토 12-01: 「겨울이 봄과 거의 같은 그림」 · 「아무것도 움직이지 않는다」 · tools/out/screens-1201/MEGAHIT-PLAN ③·5).
 *
 *  - mapview.mapHtml 이 그릴 것을 맡기고(registerMapFx) `<canvas class="mapfx" data-fxkey>` 자리만 낸다. 그림판은 지도 안(땅·길 그림판 위 · 고을·말 밑)에
 *    있되 **보이는 칸만큼만** 크다 — 크게 볼수록 커지는 지도 전체를 매 장 칠하지 않는다.
 *  - 움직임은 rAF 로 초당 fxFps 장. 멈추는 때: 탭이 숨었다(아예 안 그린다) · 판·상자·덮개 화면이 떴다 · 저사양 · 쉬는 때(q-rest) · 움직임 줄이기.
 *    멈춰도 계절 덮개와 전선은 남는다 — 가만한 한 장을 그려 둔다(밀거나 배율을 바꾸면 그 한 장만 다시).
 *  - 매 장 새 객체를 만들지 않는다: 구름·연기 그림은 처음 한 번 작은 그림판에 구워 두고, 연기 낱알은 시각으로 자리를 셈한다(죽고 나는 낱알 없이 고을마다 고정 칸).
 * 판을 읽지 않는다 — mapview 가 넘긴 자리만 (규칙 2). 결정론과 상관없다(그림만).
 */
import { P } from '../../tune/params.ts'
import type { SeasonOfYear } from '../../realm/types.ts'
import { drawFlood, type FloodLine } from './mapflood.ts'

export interface MapFxTown {
  /** 고을 자리 (지도 0~1) */
  readonly x: number
  readonly y: number
  /** 고을 그림 너비 (지도 너비에 대한 몫) */
  readonly w: number
}

export interface MapFxData {
  /** 지도 좌표 크기 (전선 패스의 좌표계) */
  readonly W: number
  readonly H: number
  readonly season: SeasonOfYear
  /** 적과 맞닿은 우리 땅 둘레 (지도 좌표 패스 · '' 면 없다) */
  readonly front: string
  /** 밥 짓는 연기가 오를 고을 */
  readonly towns: readonly MapFxTown[]
  /** 길 위의 날씨 (지도 좌표) — 진창 · 범람 · 눈보라 */
  readonly weather?: readonly MapFxWeather[]
  /** 고을 그림 반 너비 (지도 좌표) — 날씨 그림의 크기 잣대 */
  readonly unit?: number
  /** 장마 — 보이는 칸에 비가 내린다 */
  readonly rain?: boolean
}

/** 길 하나의 날씨 — mud·blizzard 는 그 길의 꺾은선을 따라, flood 는 나루를 지나는 강줄기를 따라 (mapflood.ts) */
export type MapFxWeather = { readonly kind: 'mud' | 'blizzard'; readonly pts: readonly (readonly [number, number])[] } | FloodLine

const reg = new Map<string, MapFxData>()

function hashStr(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return `${(h >>> 0).toString(36)}${s.length.toString(36)}`
}

/** mapHtml 이 그릴 것을 맡긴다 — 키를 돌려준다 (같은 것이면 같은 키) */
export function registerMapFx(d: MapFxData): string {
  const key = hashStr(`${d.W}|${d.H}|${d.season}|${d.front}|${d.towns.map((t) => `${t.x.toFixed(4)},${t.y.toFixed(4)},${t.w.toFixed(4)}`).join(';')}|${d.rain === true ? 'r' : ''}${(d.unit ?? 0).toFixed(1)}|${(d.weather ?? []).map((w) => `${w.kind[0]}${w.pts.length}@${w.pts[0]![0].toFixed(0)},${w.pts[0]![1].toFixed(0)}`).join(';')}`)
  if (!reg.has(key)) {
    if (reg.size >= 4) reg.delete(reg.keys().next().value!)
    reg.set(key, d)
  }
  // 지도가 깔린 뒤 한 번 가늠한다 — mapHtml 은 깔기 전에 부른다 (그리기마다 부르므로 판이 바뀌면 늘 다시 붙는다)
  if (typeof document !== 'undefined') { boot(); if (hookRaf === 0) hookRaf = requestAnimationFrame(() => { hookRaf = 0; hook() }) }
  return key
}

// ───────── 미리 구운 작은 그림 (처음 한 번)
let cloudImg: HTMLCanvasElement | null = null
const smokeImgs = new Map<string, HTMLCanvasElement>()
function softDot(rgb: string, a0: number, size: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')!
  const r = size / 2
  const grd = g.createRadialGradient(r, r, 0, r, r, r)
  grd.addColorStop(0, `rgba(${rgb},${a0})`)
  grd.addColorStop(0.55, `rgba(${rgb},${a0 * 0.55})`)
  grd.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = grd
  g.fillRect(0, 0, size, size)
  return c
}
const cloudSprite = (): HTMLCanvasElement => (cloudImg ??= softDot(P.realmMap.cloudRgb, P.realmMap.cloudA, 128))
function smokeSprite(winter: boolean): HTMLCanvasElement {
  const rgb = winter ? P.realmMap.smokeRgbWinter : P.realmMap.smokeRgb
  let c = smokeImgs.get(rgb)
  if (c === undefined) { c = softDot(rgb, 1, 32); smokeImgs.set(rgb, c) }
  return c
}

const TAU = Math.PI * 2
// ───────── 길 위의 날씨 (형 12-24) — 낱알은 시각으로 자리를 셈한다 (매 장 새 객체 없음)
interface WxStamp { kind: 'mud' | 'blizzard'; x: number; y: number; s: number; i: number; dx: number; dy: number }
const wxStamps = new WeakMap<MapFxData, WxStamp[]>()
const frac = (v: number): number => v - Math.floor(v)
function stampsOf(d: MapFxData): WxStamp[] {
  let out = wxStamps.get(d)
  if (out !== undefined) return out
  out = []
  const u = d.unit ?? 0
  let n = 0
  for (const w of d.weather ?? []) {
    if (w.kind === 'flood') continue
    const step = Math.max(1, u * (w.kind === 'mud' ? P.realmMap.wxMud.step : P.realmMap.wxBlizzard.step))
    let carry = step / 2
    for (let k = 1; k < w.pts.length; k++) {
      const a = w.pts[k - 1]!, b = w.pts[k]!
      const L = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (L <= 0) continue
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L
      while (carry <= L) { const s = frac(++n * 0.618); out.push({ kind: w.kind, x: a[0] + ux * carry - uy * (s - 0.5) * u * 0.18, y: a[1] + uy * carry + ux * (s - 0.5) * u * 0.18, s, i: n, dx: ux, dy: uy }); carry += step }
      carry -= L
    }
  }
  wxStamps.set(d, out)
  return out
}
/** 모양마다 셋씩 구워 둔 얼룩 (진창 · 웅덩이 · 눈안개) — 낱알마다 하나를 골라 같은 그림이 늘어선 사슬처럼 안 보이게 */
const blots = new Map<string, HTMLCanvasElement[]>()
const VARIANTS = 3
const rnd = (i: number, k: number): number => frac(Math.sin(i * 127.1 + k * 311.7) * 43758.5453)
function blot(name: string, w: number, h: number, paint: (g: CanvasRenderingContext2D, v: number) => void): HTMLCanvasElement[] {
  let out = blots.get(name)
  if (out !== undefined) return out
  out = []
  for (let v = 0; v < VARIANTS; v++) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    paint(c.getContext('2d')!, v)
    out.push(c)
  }
  blots.set(name, out)
  return out
}
/** 진창 얼룩 — 여러 덩이를 겹쳐 가장자리가 울퉁불퉁한 젖은 흙 · 둘레로 튄 흙 방울 */
const mudSprites = (): HTMLCanvasElement[] => blot(`mud${P.realmMap.wxMudRgb}`, 96, 72, (g, v) => {
  const dot = softDot(P.realmMap.wxMudRgb, 1, 48)
  for (let i = 0; i < 8; i++) {
    const r = 11 + 15 * rnd(i, v)
    g.drawImage(dot, 20 + 56 * rnd(i, v + 9) - r, 24 + 24 * rnd(i, v + 5) - r * 0.8, r * 2, r * 1.6)
  }
  g.fillStyle = `rgba(${P.realmMap.wxMudRgb},.7)`
  for (let i = 0; i < 9; i++) {
    const q = rnd(i, v + 21) * TAU, d = 0.72 + 0.26 * rnd(i, v + 25)
    g.beginPath(); g.ellipse(48 + Math.cos(q) * 44 * d, 36 + Math.sin(q) * 32 * d, 1.2 + 2 * rnd(i, v + 29), 1 + 1.4 * rnd(i, v + 29), 0, 0, TAU); g.fill()
  }
})
/** 웅덩이 — 길 방향으로 길쭉한 흙탕물. 짙은 테를 두르고 위를 밝히면 돌멩이로 보인다 → 가장자리는 스미고, 하늘빛은 물 위에 누운 가는 줄로 */
const puddleSprites = (): HTMLCanvasElement[] => blot(`pud${P.realmMap.wxPuddleRgb}`, 96, 40, (g, v) => {
  for (let k = 0; k < 6; k++) {
    g.beginPath()
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * TAU
      const m = (1 - k * 0.07) * (0.72 + 0.16 * Math.sin(a * 2 + v * 2.1) + 0.12 * Math.sin(a * 3 + v * 4.7))
      g.lineTo(48 + Math.cos(a) * 46 * m, 20 + Math.sin(a) * 19 * m)
    }
    g.closePath()
    g.fillStyle = `rgba(${P.realmMap.wxPuddleRgb},.34)`
    g.fill()
  }
  g.fillStyle = `rgba(${P.realmMap.wxPuddleSkyRgb},.8)`
  for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(36 + 22 * rnd(i, v + 41), 14 + i * 5, 7 + 9 * rnd(i, v + 45), 0.9, 0, 0, TAU); g.fill() }
})
/** 눈안개 — 뭉게뭉게 일어난 눈가루 (빛은 부르는 쪽이) */
const puffSprites = (rgb: string): HTMLCanvasElement[] => blot(`puff${rgb}`, 128, 72, (g, v) => {
  const dot = softDot(rgb, 0.55, 48)
  for (let i = 0; i < 11; i++) {
    const r = 10 + 14 * rnd(i, v + 3), q = rnd(i, v + 7)
    g.drawImage(dot, r + (128 - 2 * r) * q - r, 36 + 26 * (rnd(i, v + 11) - 0.5) * Math.sin(q * Math.PI) - r * 0.8, r * 2, r * 1.6)
  }
})
/** 지난 장에 보인 진창·눈보라 낱알 수 · 솎는 간격 (1 이면 안 솎음) — window.__mapfx 로 나간다 */
const wxStats = { shown: 0, every: 1 }
/** 획·점의 빛 문자열 — 낱알마다 새로 짓지 않는다 (조율로 바탕 값이 바뀌면 그때만 다시) */
const ink = { foamOf: '', foam: '', snowOf: '', snow: '', flake: '' }
const WX_RAIN = 'rgb(225,235,245)'

/**
 * 길 위의 날씨를 그린다 — k 지도 좌표 → 화면 px · 보이는 칸 밖은 건너뛴다.
 * live 가 아니면(멈춘 한 장 · 밀기·배율마다 다시 그린다) 움직이는 획(빗방울 고리 · 물살 · 눈발)은 빼고 바탕 그림만.
 * 보이는 진창·눈보라 낱알이 wxMax(보통 단계는 반)를 넘으면 간격을 넓혀 고르게 솎는다.
 */
function drawWeather(g: CanvasRenderingContext2D, data: MapFxData, vw: number, vh: number, vx0: number, vy0: number, k: number, dpr: number, t: number, live: boolean, mid: boolean): void {
  const R = P.realmMap
  if (ink.foamOf !== R.wxFoam) { ink.foamOf = R.wxFoam; ink.foam = `${R.wxFoam}1)` }
  if (ink.snowOf !== R.wxSnow) { ink.snowOf = R.wxSnow; ink.snow = `${R.wxSnow}1)`; ink.flake = `${R.wxSnow}.8)` }
  const u = (data.unit ?? 0) * k
  const st = stampsOf(data)
  if (u > 0 && st.length > 0) {
    const M = R.wxMud, B = R.wxBlizzard
    const pad = u * 2.2
    // 솎기 — 보이는 낱알이 상한을 넘으면 n 번째마다 하나만.
    const cap = Math.max(1, mid ? Math.ceil(R.wxMax / 2) : R.wxMax)
    let shown = 0
    for (let n = 0; n < st.length; n++) {
      const s = st[n]!
      const x = s.x * k - vx0, y = s.y * k - vy0
      if (x >= -pad && x <= vw + pad && y >= -pad && y <= vh + pad) shown++
    }
    const every = shown > cap ? Math.ceil(shown / cap) : 1
    wxStats.shown = shown
    wxStats.every = every
    const mudI = mudSprites(), pudI = puddleSprites(), shadeI = puffSprites(R.wxStormRgb), puffI = puffSprites(R.wxPuffRgb)
    /** 지금 잡힌 획 (0 없음 · 1 빗방울 고리 · 2 눈발) — 같은 획이 이어지면 빛·굵기를 다시 쓰지 않는다 */
    let pen = 0
    g.lineCap = 'round'
    for (let n = 0; n < st.length; n++) {
      const s = st[n]!
      const x = s.x * k - vx0, y = s.y * k - vy0
      if (x < -pad || x > vw + pad || y < -pad || y > vh + pad) continue
      if (every > 1 && n % every !== 0) continue
      if (s.kind === 'mud') {
        // 진창 — 젖은 흙 얼룩이 길을 덮고, 군데군데 웅덩이가 길을 따라 누워 하늘이 번들거린다. 빗방울 고리는 웅덩이 안에서만
        const v = s.i % VARIANTS
        const r = u * M.r * (0.75 + 0.6 * s.s)
        g.globalAlpha = M.a
        g.drawImage(mudI[v]!, x - r * 1.3, y - r * 0.95, r * 2.6, r * 1.9)
        const pick = rnd(s.i, 1)
        if (pick < M.wet) {
          const pr = u * M.puddle * (0.6 + 0.8 * rnd(s.i, 2))
          const px = x - s.dy * (rnd(s.i, 3) - 0.5) * u * 0.3, py = y + s.dx * (rnd(s.i, 3) - 0.5) * u * 0.3
          const co = s.dx < 0 ? -s.dx : s.dx, si = s.dx < 0 ? -s.dy : s.dy
          g.save()
          // 길 방향으로 눕히되 위에서 비스듬히 본 땅이라 세로는 눌린다
          g.transform(co, si, -si * 0.75, co, px, py)
          g.globalAlpha = 0.86 + 0.14 * Math.sin(t * 1.3 + s.s * 40)
          g.drawImage(pudI[(s.i >> 1) % VARIANTS]!, -pr, -pr * 0.42, pr * 2, pr * 0.84)
          g.restore()
          if (live) {
            // 고리마다 짙기가 달라 한 획으로 묶지 못한다 — 빛·굵기만 한 번
            const f = frac(t / M.ringS + s.s * 7), n1 = Math.floor(t / M.ringS + s.s * 7)
            const ox = (rnd(n1, s.i) - 0.5) * pr * 0.9 * co, oy = (rnd(n1, s.i) - 0.5) * pr * 0.9 * si
            g.globalAlpha = (1 - f) * 0.7
            if (pen !== 1) { pen = 1; g.strokeStyle = ink.foam; g.lineWidth = 0.9 }
            g.beginPath()
            g.ellipse(px + ox, py + oy, pr * M.ring * f + 0.6, pr * M.ring * 0.5 * f + 0.3, 0, 0, TAU)
            g.stroke()
          }
        }
      } else {
        // 눈보라 — 눈가루 구름이 바람에 밀려 고개를 덮고(밑에 푸른 그늘을 깔아 흰 땅에서도 보인다) 눈발이 길고 짧게 휘몰아친다
        const v = s.i % VARIANTS
        const r = u * B.r * (0.75 + 0.5 * s.s)
        const drift = frac(t * B.drift + s.s * 5)
        const fx = x + (drift - 0.5) * r * 1.4, fy = y + (drift - 0.5) * r * 0.3
        const puff = Math.sin(drift * Math.PI)
        g.globalAlpha = B.shade * (0.5 + 0.5 * puff)
        g.drawImage(shadeI[v]!, x - r * 1.2, y - r * 0.5, r * 2.4, r * 1.3)
        g.globalAlpha = B.a * puff
        g.drawImage(puffI[(v + 1) % VARIANTS]!, fx - r * 1.2, fy - r * 0.8, r * 2.4, r * 1.35)
        if (!live) continue
        const span = u * B.span
        if (pen !== 2) { pen = 2; g.strokeStyle = ink.snow }
        for (let j = 0; j < B.gusts; j++) {
          const e = rnd(s.i, j + 50), h = rnd(j, s.i + 70)
          const f = frac((t * B.speed * (0.7 + 0.7 * e)) / (2 * span) + h)
          const gx = x + (f * 2 - 1) * span
          const gy = y + (rnd(j, s.i + 90) * 2 - 1) * span * 0.42 + (f * 2 - 1) * span * 0.26 + Math.sin(t * 2.3 + s.i) * u * 0.08
          const len = B.len * (0.3 + 1.7 * e * e)
          g.globalAlpha = Math.sin(f * Math.PI) * (0.95 - 0.45 * e)
          g.lineWidth = 2 - 1.1 * e
          g.beginPath()
          g.moveTo(gx, gy)
          g.quadraticCurveTo(gx + len * 0.55, gy + len * (0.02 + 0.2 * h), gx + len, gy + len * (0.2 + 0.2 * h))
          g.stroke()
        }
      }
    }
    g.globalAlpha = 1
  }
  // 범람 — 진창 위에 얹는다 (물에 잠긴 길) · 몇 안 되고 뜻이 커서 솎지 않는다
  if (u > 0) for (const w of data.weather ?? []) if (w.kind === 'flood') drawFlood(g, w, data.unit ?? 0, vw, vh, vx0, vy0, k, dpr, t, live, mid)
  // 하늘 — 장마의 빗줄기 · 겨울의 눈송이 (보이는 칸에만 · 한 번의 획 / 작은 네모들)
  const S = R.wxSky
  if (data.rain === true) {
    g.globalAlpha = S.a
    g.strokeStyle = WX_RAIN
    g.lineWidth = 1.2
    g.beginPath()
    for (let i = 0; i < S.n; i++) {
      const y = ((frac(i * 0.754877) * (vh + S.len) + t * S.speed * (0.8 + 0.4 * frac(i * 0.37))) % (vh + S.len)) - S.len
      const x = frac(i * 0.6180339) * (vw + 80) - y * 0.2
      g.moveTo(x, y)
      g.lineTo(x - S.len * 0.2, y + S.len)
    }
    g.stroke()
    g.globalAlpha = 1
  } else if (data.season === 'winter') {
    g.fillStyle = ink.flake
    for (let i = 0; i < S.snowN; i++) {
      const y = (frac(i * 0.754877) * vh + t * S.snowSpeed * (0.6 + 0.8 * frac(i * 0.37))) % vh
      const x = frac(i * 0.6180339) * vw + Math.sin(t * 0.9 + i) * 6
      const z = 1.5 + frac(i * 0.13) * 1.5
      g.fillRect(x, y, z, z)
    }
  }
}

// ───────── 상태
let booted = false
let ap: HTMLElement | null = null
let cv: HTMLCanvasElement | null = null
let raf = 0
let lastAt = 0
/** 움직인 시간 (초) — 멈춘 동안은 흐르지 않는다 */
let clock = 0
let pendingStatic = 0
const paths = new Map<string, Path2D>()
const dash = [6, 6]
/** 지난번에 단 그림판 크기·자리 (바뀔 때만 스타일을 쓴다) */
let cssW = -1
let cssH = -1
let cssX = Number.NaN
let cssY = Number.NaN
/** 그리기 시간 (ms) — 시험 도구가 읽는다 (window.__mapfx) */
export const mapFxStats = { frames: 0, sum: 0, max: 0, statics: 0, running: false, front: 0, towns: 0, wxShown: 0, wxEvery: 1 }

let rmq: MediaQueryList | null | undefined
const reduced = (): boolean => { if (rmq === undefined) { try { rmq = matchMedia('(prefers-reduced-motion: reduce)') } catch { rmq = null } } return rmq?.matches === true }
const OVERLAYS = ':scope > :is(.nightov, .wr, .cere, .stov, .townov, .dpov, .loadcov)'
const offByUrl = (): boolean => typeof location !== 'undefined' && /[?&]mapfx=0/.test(location.search)

function canvas(): HTMLCanvasElement | null {
  if (cv !== null && cv.isConnected) return cv
  cv = document.querySelector<HTMLCanvasElement>('canvas.mapfx')
  if (cv !== null) { cssW = -1; cssH = -1; cssX = Number.NaN; cssY = Number.NaN; underTick = -1 }
  return cv
}

/** 움직여도 되는 때인가 (보여 줄 수는 있는가는 따로) */
function moving(): boolean {
  if (offByUrl() || reduced() || ap === null) return false
  if (ap.matches('.sheet-open, .modal-open, .q-low, .q-rest, .q-calm, .opening, .frame-open')) return false
  return ap.querySelector(OVERLAYS) === null
}

let hookRaf = 0
let mo: MutationObserver | null = null
const hooked = new WeakSet<HTMLElement>()
function boot(): void {
  if (booted) return
  booted = true
  document.addEventListener('visibilitychange', kick)
  window.addEventListener('resize', staticSoon)
  // 판·상자·단계가 바뀌면(.ap 의 class · 덮개 화면) 다시 가늠한다 — 타이머 없이 바뀔 때만
  mo = new MutationObserver(kick)
}
/** 그림판이 놓인 앱 뿌리·지도 칸에 귀를 단다 (한 번씩) · 그리고 가늠 */
function hook(): void {
  const c = canvas()
  const a = c?.closest<HTMLElement>('.ap') ?? null
  if (a !== null && a !== ap) {
    ap = a
    mo?.disconnect()
    mo?.observe(a, { attributes: true, attributeFilter: ['class'], childList: true })
  }
  const wrap = c?.closest<HTMLElement>('.mapwrap') ?? null
  if (wrap !== null && !hooked.has(wrap)) {
    hooked.add(wrap)
    wrap.addEventListener('scroll', staticSoon, { passive: true })
    wrap.addEventListener('mapzoomed', staticSoon)
  }
  kick()
}

/** 지금 움직여도 되는가 — kick 이 바뀔 때만(.ap 의 class · 덮개 · 탭 보임) 셈해 둔다. 매 장 다시 재지 않는다 */
let go = false
/** 지금 상태에 맞춰 돌리거나 멈춘다 */
function kick(): void {
  go = false
  if (document.visibilityState !== 'visible') { stop(); return }
  if (canvas() === null) { stop(); return }
  if (canvas()!.closest('.ap') !== ap) { hook(); return }
  go = moving()
  if (go) { if (raf === 0) { lastAt = 0; raf = requestAnimationFrame(frame) } mapFxStats.running = true }
  else { stop(); staticSoon() }
}

function stop(): void {
  if (raf !== 0) cancelAnimationFrame(raf)
  raf = 0
  mapFxStats.running = false
}

/** 멈춘 동안 한 장만 다시 (밀기 · 배율 · 크기) — 돌고 있으면 다음 장이 알아서 */
function staticSoon(): void {
  if (raf !== 0 || pendingStatic !== 0 || document.visibilityState !== 'visible') return
  pendingStatic = requestAnimationFrame(() => {
    pendingStatic = 0
    if (raf !== 0) return
    draw(false)
    mapFxStats.statics++
  })
}

function frame(now: number): void {
  raf = 0
  if (!go || document.visibilityState !== 'visible') { kick(); return }
  const step = 1000 / Math.max(1, P.realmMap.fxFps)
  if (lastAt !== 0 && now - lastAt < step - 2) { raf = requestAnimationFrame(frame); return }
  if (!cv?.isConnected) { kick(); return }
  // 한 번에 크게 건너뛰지 않는다 (탭이 잠깐 멎었다 돌아오면)
  clock += lastAt === 0 ? 0 : Math.min(0.25, (now - lastAt) / 1000)
  lastAt = now
  const t0 = performance.now()
  draw(true)
  const ms = performance.now() - t0
  mapFxStats.frames++
  mapFxStats.sum += ms
  if (ms > mapFxStats.max) mapFxStats.max = ms
  raf = requestAnimationFrame(frame)
}

const TINT: Readonly<Record<SeasonOfYear, () => string>> = {
  spring: () => P.realmMap.tintSpring,
  summer: () => P.realmMap.tintSummer,
  autumn: () => P.realmMap.tintAutumn,
  winter: () => P.realmMap.tintWinter,
}

/** 구름 하나의 처음 자리 (지도 가로·세로 몫) · 크기 몫 — 고정 값으로 흩어 둔다 */
const CLOUD_SEED: ReadonlyArray<readonly [number, number, number]> = [[0.12, 0.28, 0.2], [0.55, 0.7, 0.85], [0.86, 0.18, 0.5], [0.33, 0.9, 0.35], [0.7, 0.45, 0.65], [0.02, 0.62, 0.1]]

let over: HTMLCanvasElement | null = null
let lastData: MapFxData | null = null
let underTick = -1

/** 밑 겹 — 계절 덮개와 구름 그림자 (국경·길·안개 그림판 밑이라 덮개가 국경을 흐리지 않는다) */
function drawUnder(c: HTMLCanvasElement, data: MapFxData, R: typeof P.realmMap, dpr: number, bw: number, bh: number, vw: number, vh: number, vx0: number, vy0: number, mw: number, mh: number, t: number, winter: boolean): void {
  const g = c.getContext('2d')
  if (g === null) return
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
  g.clearRect(0, 0, bw, bh)
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  // 1. 계절 덮개 — 반투명 한 겹 (multiply·soft-light 는 폰에서 비싸다). 겨울은 옅은 흰 덮개를 한 번 더
  g.fillStyle = TINT[data.season]()
  g.fillRect(0, 0, vw, vh)
  if (winter) { g.fillStyle = R.tintWinterVeil; g.fillRect(0, 0, vw, vh) }
  // 2. 구름 그림자 — 지도 위를 동쪽으로 흐른다 (지도와 함께 밀린다) · 나가면 서쪽에서 다시
  const n = Math.min(CLOUD_SEED.length, Math.round(R.cloudN))
  if (n <= 0) return
  const img = cloudSprite()
  for (let i = 0; i < n; i++) {
    const [sx, sy, sr] = CLOUD_SEED[i]!
    const r = R.cloudRMin + (R.cloudRMax - R.cloudRMin) * sr
    const span = mw + 2 * r
    const x = ((((sx * span + R.cloudSpeed * t) % span) + span) % span) - r
    const y = sy * mh
    const rx = x - vx0
    const ry = y - vy0
    if (rx + r < 0 || rx - r > vw || ry + r * 0.65 < 0 || ry - r * 0.65 > vh) continue
    g.drawImage(img, rx - r, ry - r * 0.65, r * 2, r * 1.3)
  }
}

function draw(live: boolean): void {
  const c = canvas()
  if (c === null) return
  const data = reg.get(c.dataset['fxkey'] ?? '')
  const map = c.parentElement
  const wrap = map?.parentElement
  if (data === undefined || map == null || wrap == null) return
  const c2 = map.querySelector<HTMLCanvasElement>(':scope > canvas.mapfx2')
  const mw = map.offsetWidth
  const mh = map.offsetHeight
  if (mw <= 0 || mh <= 0) return
  // 보이는 칸 (지도 안 px)
  const vx0 = Math.max(0, wrap.scrollLeft - map.offsetLeft)
  const vy0 = Math.max(0, wrap.scrollTop - map.offsetTop)
  const vx1 = Math.min(mw, wrap.scrollLeft - map.offsetLeft + wrap.clientWidth)
  const vy1 = Math.min(mh, wrap.scrollTop - map.offsetTop + wrap.clientHeight)
  const vw = Math.max(1, Math.round(vx1 - vx0))
  const vh = Math.max(1, Math.round(vy1 - vy0))
  const dpr = Math.min(P.realmMap.fxDprCap, window.devicePixelRatio || 1)
  const bw = Math.round(vw * dpr)
  const bh = Math.round(vh * dpr)
  const R = P.realmMap
  const t = clock
  const winter = data.season === 'winter'
  // 판이 바뀌었나 (크기·자리·그림판) — 안 바뀌었으면 밑 겹은 구름이 반 px 넘게 흘렀을 때만 다시 (위 겹은 매 장)
  // 화면을 새로 그리면(morph) 판의 style 이 지워진다 — 크기가 빠졌으면 다시 단다 (형 12-25 「장수 탭하거나 맵 이동하면 연출이 사라져」)
  const bare = c.style.width === '' || (c2 !== null && c2.style.width === '')
  const moved = bare || vw !== cssW || vh !== cssH || vx0 !== cssX || vy0 !== cssY || c2 !== over || c.width !== bw || c.height !== bh || data !== lastData
  for (const e of [c, c2]) {
    if (e === null) continue
    if (moved) { e.style.width = `${vw}px`; e.style.height = `${vh}px`; e.style.transform = `translate(${vx0}px, ${vy0}px)` }
    if (e.width !== bw || e.height !== bh) { e.width = bw; e.height = bh }
  }
  cssW = vw; cssH = vh; cssX = vx0; cssY = vy0
  over = c2
  lastData = data
  mapFxStats.front = data.front.length
  mapFxStats.towns = data.towns.length
  const tick = Math.floor(R.cloudSpeed * t)
  if (moved || tick !== underTick || !live) { underTick = tick; drawUnder(c, data, R, dpr, bw, bh, vw, vh, vx0, vy0, mw, mh, t, winter) }
  const g = c2?.getContext('2d') ?? null
  if (g === null) return
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = 1
  g.clearRect(0, 0, bw, bh)
  g.setTransform(dpr, 0, 0, dpr, 0, 0)

  // 3. 전선 — 전쟁 중인 나라와 맞닿은 우리 땅 둘레, 붉은 점선이 천천히 흐른다 (멈추면 그 자리에)
  if (data.front !== '') {
    let p = paths.get(data.front)
    if (p === undefined) { if (paths.size > 8) paths.clear(); p = new Path2D(data.front); paths.set(data.front, p) }
    const k = mw / data.W
    g.save()
    g.setTransform(dpr * k, 0, 0, dpr * k, -vx0 * dpr, -vy0 * dpr)
    g.strokeStyle = R.frontColor
    g.globalAlpha = 0.9
    g.lineWidth = R.frontPx / k
    g.lineCap = 'butt'
    g.lineJoin = 'round'
    dash[0] = R.frontDashPx / k
    dash[1] = R.frontDashPx / k
    g.setLineDash(dash)
    g.lineDashOffset = (-R.frontFlowPx * t) / k
    g.stroke(p)
    g.restore()
  }

  // 3-1. 길 위의 날씨 — 진창 · 범람 · 눈보라 · 비 (멈춘 한 장에도 남는다)
  const mid = ap?.classList.contains('q-mid') === true
  drawWeather(g, data, vw, vh, vx0, vy0, mw / data.W, dpr, t, live, mid)
  mapFxStats.wxShown = wxStats.shown
  mapFxStats.wxEvery = wxStats.every

  // 4. 밥 짓는 연기 — 보이는 고을만 · 고을마다 smokeMax 칸(여름 1 · 보통 단계는 반). 낱알의 나이는 시각으로 셈해 매 장 새로 만들지 않는다
  if (live) {
    const per = data.season === 'summer' ? Math.min(1, R.smokeMax) : mid ? Math.ceil(R.smokeMax / 2) : R.smokeMax
    if (per > 0 && data.towns.length > 0) {
      const img = smokeSprite(winter)
      const life = R.smokeLifeS
      const pad = R.smokeR1 * 2 + R.smokeRise * life
      for (let i = 0; i < data.towns.length; i++) {
        const tw = data.towns[i]!
        const iw = tw.w * mw
        // 굴뚝 자리 — 고을 그림(가운데 아래 62% 가 자리)의 지붕 위쯤 (옛 CSS 연기 .smk 와 같은 곳)
        const ox = tw.x * mw + iw * 0.08 - vx0
        const oy = tw.y * mh - iw * 0.45 - vy0
        if (ox < -pad || ox > vw + pad || oy < -pad || oy > vh + pad) continue
        const ph = ((i * 0.618) % 1) * life
        for (let j = 0; j < per; j++) {
          const age = (t + ph + (j * life) / per) % life
          const f = age / life
          const a = R.smokeA * (f < 0.12 ? f / 0.12 : 1 - (f - 0.12) / 0.88)
          if (a <= 0.005) continue
          const rr = R.smokeR0 + (R.smokeR1 - R.smokeR0) * f
          const x = ox + Math.sin(age * 1.7 + i) * 1.6 + f * 4
          const y = oy - R.smokeRise * age
          g.globalAlpha = a
          g.drawImage(img, x - rr, y - rr, rr * 2, rr * 2)
        }
      }
      g.globalAlpha = 1
    }
  }
}

if (typeof window !== 'undefined') (window as unknown as { __mapfx?: typeof mapFxStats }).__mapfx = mapFxStats
