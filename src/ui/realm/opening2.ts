/**
 * 새 오프닝 v5 — 박자 격자 위의 하드 컷 (콘티 docs/realm/OPENING-STORYBOARD.md · 장면표 opening-score.ts).
 * 주소에 ?op=2 가 있거나 저장 칸 hanbal.opening2 = '1' 일 때만 옛 오프닝(opening.ts) 대신 열린다.
 *
 * 시계 하나: 시작 시각 기준 · requestAnimationFrame. 탭이 숨으면 rAF 가 멈추고, 돌아오면 그 틈을 시계에서 빼고 이어 간다(규칙 4).
 * 모든 움직임은 그 시계의 함수다(CSS 애니 없음) — 그래서 어느 초로 옮겨도 같은 화면이 나온다(시험용 window.__op2.seek).
 * 화면은 transform 과 opacity 만 움직인다(폰 한도: 화면 가득한 filter·blur 없음 · 부드러운 linear-gradient 대신 radial).
 * 소리: AudioContext 하나 · 장면표의 소리 신호를 박에 맞춰 조금 앞서 걸어 둔다. 없는 소리는 조용히 건너뛴다.
 * 겉틀(누르면 건너뜀 · 걷히는 끝 처리 · 숨은 탭 처리)은 옛 오프닝의 makeStage 를 그대로 쓴다.
 */
import { t } from '../../i18n/index.ts'
import { lang } from '../../i18n/lang.ts'
import { AWAKEN_LOOP, loopFile } from '../../realm/data/awaken-art.ts'
import { makeRng } from '../../core/rng.ts'
import { P } from '../../tune/params.ts'
import { MY_LAND } from './mapview.ts'
import { soundVolume } from './sound.ts'
import { flagMap, flagMapHtml, makeStage, paintWorldBg, type FlagMap, type OpeningHooks } from './opening.ts'
import {
  DRONE, HAVE, LIGHTS_TOTAL, MUSIC, SHOTS, SILENT, SND, TOTAL_BEATS, V5_DIR, VARY, VOICE, beatSec, cueTiming, droneEdges, droneOn, fireSpots, hitBeats, shotAt, silentBeat, vary,
  type Ease, type MusicPart, type Fade, type Film, type Layer, type Move, type Pic, type Shot, type Xf,
} from './opening-score.ts'

const OP2_KEY = 'hanbal.opening2'
/** 새 오프닝을 틀까 — ?op=2 또는 저장 칸 hanbal.opening2 = '1' */
export function opening2Wanted(): boolean {
  try { if (new URLSearchParams(location.search).get('op') === '2') return true } catch { /* 주소를 못 읽는 곳 */ }
  try { return localStorage.getItem(OP2_KEY) === '1' } catch { return false }
}

// ── 작은 셈 ─────────────────────────────────────────────

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n))
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p
const EASE: Readonly<Record<Ease, (p: number) => number>> = {
  lin: (p) => p,
  out: (p) => 1 - (1 - p) ** 3,
  in: (p) => p * p,
  inout: (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2),
}
/** 숏 sh 의 b0~b1 사이에서 지금 박이 몇 할인가 (ease 를 먹인 뒤) */
const prog = (sh: Shot, beat: number, b0: number | undefined, b1: number | undefined, ease: Ease = 'lin'): number => {
  const a = b0 ?? sh.b0, b = b1 ?? sh.b1
  return EASE[ease](clamp01(b > a ? (beat - a) / (b - a) : 1))
}
const fadeAt = (sh: Shot, f: Fade, beat: number): number => lerp(f.from, f.to, prog(sh, beat, f.b0, f.b1, f.ease))
const xfAt = (sh: Shot, m: Move | undefined, beat: number): Required<Xf> => {
  if (m === undefined) return { s: 1, x: 0, y: 0 }
  const q = prog(sh, beat, m.b0, m.b1, m.ease)
  return { s: lerp(m.from.s ?? 1, m.to.s ?? 1, q), x: lerp(m.from.x ?? 0, m.to.x ?? 0, q), y: lerp(m.from.y ?? 0, m.to.y ?? 0, q) }
}
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** 장면표의 그림 → 실제 길과 덮는 법. 새 그림(HAVE)이 먼저, 없으면 자리 채움, 둘 다 없으면 null */
interface Resolved { readonly src: string; readonly ar: number; readonly fx: number; readonly fy: number; readonly s: number; readonly v5: boolean }
function resolve(base: string, pic: Pic | undefined): Resolved | null {
  if (pic === undefined) return null
  if (pic.v5 !== undefined && HAVE.has(pic.v5)) {
    const f = pic.v5fit ?? {}
    return { src: `${base}realm/${V5_DIR}${pic.v5}`, ar: pic.v5ar ?? 16 / 9, fx: f.fx ?? 0.5, fy: f.fy ?? 0.5, s: f.s ?? 1, v5: true }
  }
  if (pic.fb !== undefined) return { src: `${base}realm/${pic.fb}`, ar: pic.ar ?? 16 / 9, fx: pic.fx ?? 0.5, fy: pic.fy ?? 0.5, s: pic.s ?? 1, v5: false }
  return null
}
/** v5Still: 이 숏의 정지 그림이 새 그림이다 — 그러면 새 영상이 아직 없을 때 옛 영상(fb)이 새 그림을 덮지 않게 영상 없이 간다 (7b) */
function filmSrc(base: string, f: Film | undefined, v5Still = false): string | null {
  if (f === undefined) return null
  if (f.v5 !== undefined && HAVE.has(f.v5)) return `${base}realm/${V5_DIR}${f.v5}`
  if (v5Still && f.v5 !== undefined) return null
  if (f.fb !== undefined) return `${base}realm/${f.fb}`
  return null
}

// ── 겉모양 ─────────────────────────────────────────────

const CSS = `
#opening .op2 { position: absolute; inset: 0; background: #000; }
#opening .op2-band { position: absolute; left: 0; right: 0; top: 0; bottom: 0; margin: auto; width: 100%; height: min(100%, calc(100vw * 9 / 16)); overflow: hidden; background: #000; }
#opening .op2-shot { position: absolute; inset: 0; overflow: hidden; }
#opening .op2-fr { position: absolute; will-change: transform; }
#opening .op2-fr > img, #opening .op2-fr > video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
#opening .op2-fr > video { opacity: 0; }
#opening .op2-fr > video.op2-live { opacity: 1; }
#opening .op2-add { mix-blend-mode: screen; }
#opening .op2-sky { -webkit-mask-image: radial-gradient(160% 95% at 50% 0%, #000 52%, #0000 78%); mask-image: radial-gradient(160% 95% at 50% 0%, #000 52%, #0000 78%); }
#opening .op2-land { -webkit-mask-image: radial-gradient(220% 100% at 50% 100%, #000 60%, #0000 80%); mask-image: radial-gradient(220% 100% at 50% 100%, #000 60%, #0000 80%); }
#opening .op2-glow { position: absolute; border-radius: 50%; mix-blend-mode: screen; pointer-events: none; }
#opening .op2-shade { position: absolute; inset: 0; pointer-events: none; }
#opening .op2-sweep { position: absolute; top: -10%; bottom: -10%; left: 0; width: 30%; mix-blend-mode: screen; pointer-events: none; }
#opening .op2-mote { position: absolute; left: 0; top: 0; border-radius: 50%; pointer-events: none; }
#opening .op2-flash { position: absolute; left: -15%; top: -15%; width: 130%; height: 130%; pointer-events: none; opacity: 0; mix-blend-mode: screen; background: radial-gradient(circle closest-side, #fffdf0 0, #ffeeb8 22%, #f5c56acc 46%, #e8a83a00 100%); }
#opening img.op2-flash { background: none; object-fit: contain; }
#opening .op2-cap { position: absolute; left: 0; right: 0; bottom: 8%; padding: 0 6%; text-align: center; color: #f3e6c4; font: 600 clamp(12px, 1.9vw, 21px)/1.45 'Gowun Batang', 'Apple SD Gothic Neo', 'Malgun Gothic', serif; letter-spacing: .05em; text-shadow: 0 1px 6px #000, 0 0 2px #000; word-break: keep-all; pointer-events: none; z-index: 3; }
#opening .op2-cap:empty { display: none; }
#opening .op2-mapw { position: absolute; inset: 0; transform-origin: 50% 44%; }
#opening .op2-mapw .opfl { animation: none; opacity: var(--o, 0); transform: scale(var(--s, .3)); }
#opening .op2-mapw .opfl::after { animation: none; opacity: var(--ro, 0); transform: scale(var(--rs, .6)); }
#opening .op2-mapw .opmap { background: none; }
#opening .op2-mapw .opmap::before, #opening .op2-mapw .opmap::after { display: none; }
#opening .op2-mapw .opmap > .opmapbg { -webkit-mask-image: radial-gradient(ellipse 64% 60% at 50% 50%, #000 72%, #0000 100%); mask-image: radial-gradient(ellipse 64% 60% at 50% 50%, #000 72%, #0000 100%); }
#opening .op2-mapback { right: auto; bottom: auto; }
#opening .op2-mapdim { position: absolute; inset: -60%; background: #07080a; pointer-events: none; }
#opening .op2-bloom { position: absolute; left: -130%; top: -130%; width: 360%; height: 360%; border-radius: 50%; background: radial-gradient(circle closest-side, #ffe7a3d0, #ffd27a50 45%, #ffd27a00); opacity: 0; mix-blend-mode: screen; pointer-events: none; }
#opening .op2-u { position: absolute; left: -20%; top: -20%; width: 140%; height: 140%; border-radius: 50%; background: radial-gradient(circle closest-side, #dcebff 0, ${MY_LAND} 30%, ${MY_LAND}d0 62%, ${MY_LAND}00 100%); opacity: 0; z-index: 2; pointer-events: none; }
#opening .op2-fire { position: absolute; z-index: 1; width: var(--fpx); height: var(--fpx); margin: calc(var(--fpx) / -2) 0 0 calc(var(--fpx) / -2); }
#opening .op2-fire > i { position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle closest-side, #ffd890 0, #e07a2a 42%, #a8401400 100%); opacity: 0; }
#opening .op2-card { position: absolute; overflow: hidden; background: #0b0a08; box-shadow: 0 0 0 1px #d9b46a90, 0 0 0 2px #000; }
#opening .op2-card img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 16%; display: block; }
#opening .op2-cell { position: absolute; top: 0; overflow: hidden; background: #0b0a08; }
#opening .op2-cell > img, #opening .op2-cell > video { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 14%; }
#opening .op2-cell > video { height: 108%; object-position: 50% 0; opacity: 0; }
#opening .op2-cell > video.op2-live { opacity: 1; }
#opening .op2-str { position: absolute; transform-origin: 0 50%; border-radius: 9px; background: #d9cdb0; box-shadow: 0 1px 0 #241b12; pointer-events: none; }
#opening .op2-nock { position: absolute; height: 0; transform-origin: 0 0; pointer-events: none; }
#opening .op2-nock > img { position: absolute; left: 0; top: 0; width: 100%; height: auto; transform: translateY(-50%) scaleY(var(--sq, 1)); }
#opening .op2-shaft { position: absolute; left: 0; right: 2.5%; top: calc(var(--th) / -2); height: var(--th); background: #b48d5c; box-shadow: 0 1px 0 #241b12; }
#opening .op2-fletch { position: absolute; left: .6%; width: 7%; top: calc(var(--th) * -2.2); height: calc(var(--th) * 4.4); background: #ece3cf; clip-path: polygon(0 18%, 100% 46%, 100% 54%, 0 82%, 14% 50%); }
#opening .op2-head { position: absolute; right: 0; width: 3.2%; top: calc(var(--th) * -1.6); height: calc(var(--th) * 3.2); background: #9a9ca0; clip-path: polygon(0 0, 100% 50%, 0 100%); }
#opening .op2-arw { position: absolute; left: 0; top: 0; height: 2px; margin-top: -1px; transform-origin: 100% 50%; border-radius: 2px; background: #fff3cf; pointer-events: none; }
#opening .op2-logo { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 45%, #1d1812 0, #0a0907 70%); }
#opening .op2-logo img { position: absolute; left: 50%; top: 47%; transform-origin: 50% 50%; }
`

/** 한 숏의 화면 — 지을 때 한 번, 그 뒤엔 update(박, 초)만 */
interface View {
  update(beat: number, sec: number): void
  readonly el: HTMLElement
  /** 이 숏에서 자막을 둘 자리(띠 안 px) — 없으면 아래 가운데 */
  readonly cap?: { readonly left: number; readonly width: number } | null
}
interface Ctx { readonly base: string; readonly bw: number; readonly bh: number; readonly bs: number; readonly vids: Vids }

// ── 금빛 섬광 (M4c · 9a · L2 가 똑같이 쓴다) ─────────────────

/** 섬광 하나 — opening/v5/flash.png 가 있으면 그 그림(화면에 더함), 없으면 둥근 금빛 */
function goldFlash(base: string): HTMLElement {
  if (HAVE.has('flash.png')) {
    const im = document.createElement('img')
    im.className = 'op2-flash'
    im.src = `${base}realm/${V5_DIR}flash.png`
    im.alt = ''
    return im
  }
  const d = document.createElement('div')
  d.className = 'op2-flash'
  return d
}
/** 섬광이 터지고 dt 초 뒤의 모습 — 박에 단번에 가장 밝고(몇 프레임 머묾) flashSec 동안 잦아든다 */
function flashAt(el: HTMLElement, dt: number): void {
  const rise = P.opening2.flashHoldFrames / P.opening2.fps
  if (dt < 0 || dt > rise + P.opening2.flashSec) { el.style.opacity = '0'; return }
  const o = dt < rise ? 1 : (1 - (dt - rise) / P.opening2.flashSec) ** 1.5
  const s = lerp(0.6, P.opening2.flashGrow, EASE.out(clamp01(dt / (rise + P.opening2.flashSec))))
  el.style.opacity = o.toFixed(3)
  el.style.transform = `scale(${s.toFixed(3)})`
}
/** 박에 맞춘 밀기 — 밀기마다 pct% 를 pushFrames 프레임에 걸쳐 더한다(되돌아가지 않는다) */
function pushAt(beats: readonly number[] | undefined, beat: number, bs: number, pct: number): number {
  if (beats === undefined) return 1
  const dur = P.opening2.pushFrames / P.opening2.fps
  let s = 1
  for (const b of beats) if (beat >= b) s += (pct / 100) * EASE.out(clamp01(((beat - b) * bs) / dur))
  return s
}

// ── 영상 ─────────────────────────────────────────────

/** 미리 받아 둔 영상 — 길 하나에 하나. 숏이 바뀌면 그 숏의 틀로 옮겨 붙인다 */
type Vids = Map<string, HTMLVideoElement>
function videoFor(vids: Vids, src: string): HTMLVideoElement {
  let v = vids.get(src)
  if (v === undefined) {
    v = document.createElement('video')
    v.muted = true; v.playsInline = true; v.preload = 'auto'
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '')
    v.src = src
    v.addEventListener('error', () => { v!.dataset['bad'] = '1' })
    vids.set(src, v)
  }
  return v
}
/** 영상을 시계에 맞춘다 — local: 그 구간에 들어선 지 몇 초 · 속도는 안 바꾸고, 어긋나면 그 자리로 옮긴다 */
function syncFilm(v: HTMLVideoElement, f: Film, local: number, held: boolean): void {
  v.classList.toggle('op2-live', v.readyState >= 2 && v.dataset['bad'] !== '1')
  if (v.readyState < 1 || !Number.isFinite(v.duration)) return
  const d = v.duration
  const from = f.from < 0 ? Math.max(0, d + f.from) : Math.min(f.from, d)
  const to = Math.min(f.to ?? d, d)
  const want = Math.min(f.still === true ? from : from + local, Math.max(from, to - 0.04))
  const stop = f.still === true || held || from + local >= to
  if (stop) {
    if (!v.paused) v.pause()
    if (Math.abs(v.currentTime - want) > 0.04) v.currentTime = want
  } else {
    if (Math.abs(v.currentTime - want) > 0.3) v.currentTime = want
    if (v.paused) void v.play().catch(() => { /* 손대기 전이면 정지 그림이 남는다 */ })
  }
}

// ── 그림 틀 ─────────────────────────────────────────────

/** 그림 한 장을 띠에 덮어 까는 틀 (object-fit: cover 를 손으로 · 그 위 겹이 그림 좌표로 붙게) */
function frame(ctx: Ctx, r: { ar: number; fx: number; fy: number }, cls = ''): HTMLElement {
  const { bw, bh } = ctx
  let w: number, h: number
  if (bw / bh > r.ar) { w = bw; h = bw / r.ar } else { h = bh; w = bh * r.ar }
  const el = document.createElement('div')
  el.className = `op2-fr ${cls}`.trim()
  el.style.cssText = `left:${((bw - w) * r.fx).toFixed(1)}px;top:${((bh - h) * r.fy).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;transform-origin:${(r.fx * 100).toFixed(1)}% ${(r.fy * 100).toFixed(1)}%`
  return el
}
const xf = (x: Required<Xf>, s = 1): string => `translate3d(${x.x.toFixed(3)}%,${x.y.toFixed(3)}%,0) scale(${(x.s * s).toFixed(4)})`

/** 겹 하나를 짓고 움직임을 돌려준다 (틀 fr 의 좌표 · 숏 바탕이 새 그림인지 v5) */
function layer(ctx: Ctx, sh: Shot, ly: Layer, fr: HTMLElement, host: HTMLElement, v5: boolean): ((beat: number, sec: number) => void) | null {
  if ('only' in ly && ly.only !== undefined && (ly.only === 'v5') !== v5) return null
  const frW = parseFloat(fr.style.width), frH = parseFloat(fr.style.height)
  switch (ly.k) {
    case 'pic': {
      const r = resolve(ctx.base, ly.pic)
      if (r === null) return null
      const im = document.createElement('img')
      im.src = r.src; im.alt = ''; im.decoding = 'async'
      let el: HTMLElement
      if (ly.box !== undefined) {
        // 틀 위의 한 자리에 얹는 그림 (궤 · 신인) — 옮김은 제 크기의 %
        im.style.cssText = `position:absolute;left:${(ly.box.x * 100).toFixed(2)}%;top:${(ly.box.y * 100).toFixed(2)}%;width:${(ly.box.w * 100).toFixed(2)}%;height:auto`
        if (ly.add === true) im.classList.add('op2-add')
        fr.appendChild(im)
        el = im
      } else {
        el = frame(ctx, r, `${ly.add === true ? 'op2-add' : ''} ${ly.half !== undefined ? `op2-${ly.half}` : ''}`)
        el.appendChild(im)
        host.appendChild(el)
      }
      const crop = ly.box !== undefined ? 1 : r.s
      const drift = ly.half !== undefined ? P.opening2.driftPct / 2 : 1
      return (beat) => {
        const x = xfAt(sh, ly.move, beat)
        el.style.transform = xf({ s: x.s, x: x.x * drift, y: x.y * drift }, crop)
        if (ly.a !== undefined) el.style.opacity = clamp01(fadeAt(sh, ly.a, beat)).toFixed(3)
      }
    }
    case 'glow': {
      const g = document.createElement('i')
      g.className = 'op2-glow'
      const hh = ly.r * 2 * frH, ww = hh * (ly.w ?? 1)
      g.style.cssText = `left:${(ly.x * frW - ww / 2).toFixed(1)}px;top:${(ly.y * frH - hh / 2).toFixed(1)}px;width:${ww.toFixed(1)}px;height:${hh.toFixed(1)}px;background:radial-gradient(ellipse closest-side, ${ly.color}, ${ly.color}00);opacity:0`
      fr.appendChild(g)
      return (beat) => {
        const breathe = ly.pulse !== undefined ? 0.78 + 0.22 * Math.cos(((beat - sh.b0) / ly.pulse) * Math.PI * 2) : 1
        g.style.opacity = clamp01(fadeAt(sh, ly.a, beat) * breathe).toFixed(3)
      }
    }
    case 'shade': {
      const d = document.createElement('i')
      d.className = 'op2-shade'
      d.style.background = ly.color
      host.appendChild(d)
      return (beat) => { d.style.opacity = clamp01(fadeAt(sh, ly.a, beat)).toFixed(3) }
    }
    case 'sweep': {
      const d = document.createElement('i')
      d.className = 'op2-sweep'
      d.style.background = `radial-gradient(ellipse closest-side, ${ly.color}70, ${ly.color}00)`
      host.appendChild(d)
      return (beat) => {
        const q = (beat - ly.b0) / (ly.b1 - ly.b0)
        d.style.opacity = q < 0 || q > 1 ? '0' : (Math.sin(q * Math.PI) * 0.9).toFixed(3)
        d.style.transform = `translate3d(${lerp(-0.35 * ctx.bw, 1.05 * ctx.bw, EASE.inout(clamp01(q))).toFixed(1)}px,0,0)`
      }
    }
    case 'motes': {
      // 알갱이 — 같은 빛 점 하나를 n 번 · 자리만 바꾼다 (씨앗 고정이라 어느 초로 옮겨도 같은 자리)
      let s = ly.seed >>> 0
      const rnd = (): number => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
      const dots = Array.from({ length: ly.n }, () => {
        const m = document.createElement('i')
        m.className = 'op2-mote'
        const px = ly.px * (0.6 + rnd() * 0.9)
        m.style.cssText = `width:${px.toFixed(1)}px;height:${px.toFixed(1)}px;background:radial-gradient(circle closest-side, ${ly.color}, ${ly.color}00)`
        fr.appendChild(m)
        return { m, x: rnd(), y: rnd(), ph: rnd() * Math.PI * 2, sp: 0.6 + rnd() * 0.8 }
      })
      return (beat, sec) => {
        const local = (beat - sh.b0) * ctx.bs
        const fade = ly.a !== undefined ? fadeAt(sh, ly.a, beat) : 1
        void sec
        for (const d of dots) {
          // 범위 안에서 돈다 — 위로 벗어나면 아래에서 다시
          const yy = ((d.y - (ly.vy * d.sp * local) / (ly.y1 - ly.y0)) % 1 + 1) % 1
          const xx = ((d.x + (ly.vx * d.sp * local) / Math.max(0.01, ly.x1 - ly.x0) + 0.02 * Math.sin(local * 1.3 + d.ph)) % 1 + 1) % 1
          const X = (ly.x0 + xx * (ly.x1 - ly.x0)) * frW, Y = (ly.y0 + yy * (ly.y1 - ly.y0)) * frH
          d.m.style.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0)`
          d.m.style.opacity = clamp01(fade * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(local * 2.4 * d.sp + d.ph)))).toFixed(3)
        }
      }
    }
    case 'string': {
      // 활시위 — 활 끝 둘에서 시위 손으로 가는 두 토막. 토막마다 활 끝을 축으로 아주 조금 돌려 시위 손 점만 떨게 한다 (transform 만)
      const [top, hand, bot] = ly.pts.map(([x, y]) => [x * frW, y * frH] as const) as [readonly [number, number], readonly [number, number], readonly [number, number]]
      const th = Math.max(1, ctx.bh * P.opening2.stringPxH)
      const segs = [top, bot].map((a) => {
        const dx = hand[0] - a[0], dy = hand[1] - a[1]
        const len = Math.max(1, Math.hypot(dx, dy)), ang = Math.atan2(dy, dx)
        const d = document.createElement('i')
        d.className = 'op2-str'
        d.style.cssText = `left:${a[0].toFixed(1)}px;top:${(a[1] - th / 2).toFixed(1)}px;width:${len.toFixed(1)}px;height:${th.toFixed(2)}px;transform:rotate(${ang.toFixed(5)}rad)`
        fr.appendChild(d)
        return { d, len, ang }
      })
      const amp = ctx.bh * P.opening2.stringJitterH
      const w = Math.PI * 2 * P.opening2.stringJitterHz
      return (_beat, sec) => {
        // 시위 손이 당기는 쪽(가로)으로 j px 흔들림 — 그 토막에 수직인 몫만큼 돌린다
        const j = amp * (0.6 * Math.sin(sec * w) + 0.4 * Math.sin(sec * w * 2.37 + 1))
        for (const s of segs) s.d.style.transform = `rotate(${(s.ang - (j * Math.sin(s.ang)) / s.len).toFixed(5)}rad)`
      }
    }
    case 'arrow': {
      // 메긴 화살 — 오늬(시위 손)에서 촉까지 · 그림이 있으면 그 그림을 이 길이로, 없으면 곧은 선 + 깃 세모 + 촉
      const ax = ly.from[0] * frW, ay = ly.from[1] * frH
      const len = Math.hypot(ly.to[0] * frW - ax, ly.to[1] * frH - ay), ang = Math.atan2(ly.to[1] * frH - ay, ly.to[0] * frW - ax)
      const box = document.createElement('div')
      box.className = 'op2-nock'
      box.style.cssText = `left:${ax.toFixed(1)}px;top:${ay.toFixed(1)}px;width:${len.toFixed(1)}px;transform:rotate(${ang.toFixed(5)}rad)`
      if (HAVE.has('arrow.png')) {
        box.innerHTML = `<img src="${ctx.base}realm/${V5_DIR}arrow.png" alt="" decoding="async">`
        box.style.setProperty('--sq', String(P.opening2.arrowImgSq))
      } else {
        const th = Math.max(1.5, ctx.bh * P.opening2.arrowPxH)
        box.style.setProperty('--th', `${th.toFixed(2)}px`)
        box.innerHTML = '<i class="op2-shaft"></i><i class="op2-fletch"></i><i class="op2-head"></i>'
      }
      fr.appendChild(box)
      return () => { /* 움직이지 않는다 — 바탕 틀과 같이 밀린다 */ }
    }
  }
}

// ── 숏 짓기 ─────────────────────────────────────────────

/** plate · film · arrow 의 바탕 — 정지 그림 틀(+ 영상) · 겹 · 섬광 */
function buildPlate(ctx: Ctx, sh: Shot, held: () => boolean): View {
  const el = document.createElement('div')
  el.className = 'op2-shot'
  const r = resolve(ctx.base, sh.base) ?? { src: '', ar: 16 / 9, fx: 0.5, fy: 0.5, s: 1, v5: false }
  const fr = frame(ctx, r)
  if (r.src !== '') fr.insertAdjacentHTML('beforeend', `<img src="${r.src}" alt="" decoding="async">`)
  // 영상 — 받아 둔 것을 이 틀에 붙인다. 못 받으면(또는 아직) 밑의 정지 그림이 보인다
  const fsrc = filmSrc(ctx.base, sh.film, r.v5)
  const vid = fsrc !== null ? videoFor(ctx.vids, fsrc) : null
  if (vid !== null) { vid.classList.remove('op2-live'); fr.appendChild(vid) }
  el.appendChild(fr)
  const ups = (sh.layers ?? []).map((ly) => layer(ctx, sh, ly, fr, el, r.v5)).filter((u): u is (b: number, s: number) => void => u !== null)
  const flashes = (sh.flash ?? []).map((at) => { const f = goldFlash(ctx.base); el.appendChild(f); return { f, at } })
  const arrow = sh.kind === 'arrow' ? buildArrow(ctx, sh, el) : null
  return {
    el,
    update(beat, sec) {
      const x = xfAt(sh, sh.move, beat)
      fr.style.transform = xf(x, r.s * pushAt(sh.push, beat, ctx.bs, P.opening2.pushPct))
      if (vid !== null && sh.film !== undefined) syncFilm(vid, sh.film, (beat - sh.b0) * ctx.bs, held())
      for (const u of ups) u(beat, sec)
      for (const { f, at } of flashes) flashAt(f, (beat - at) * ctx.bs)
      arrow?.(beat)
    },
  }
}

/** 9c 화살 — 선 하나 + 잔상 넷이 왼쪽에서 끝점(arrowEndX·Y)으로 · 닿으면 작은 빛이 남는다 */
function buildArrow(ctx: Ctx, sh: Shot, host: HTMLElement): (beat: number) => void {
  const { bw, bh } = ctx
  const L = bw * 0.14
  const ex = P.opening2.arrowEndX * bw, ey = P.opening2.arrowEndY * bh
  const sx = -0.1 * bw, sy = ey + 0.2 * bh
  const ang = Math.atan2(ey - sy, ex - sx)
  const parts = [1, 0.5, 0.3, 0.18, 0.1].map((o, k) => {
    const a = document.createElement('i')
    a.className = 'op2-arw'
    a.style.width = `${(L * (1 + k * 0.45)).toFixed(1)}px`
    a.style.opacity = '0'
    if (k > 0) a.style.background = '#ffe7a3'
    else a.style.boxShadow = '0 0 6px #ffd98a'
    host.appendChild(a)
    return { a, o, lag: k * 0.07 }
  })
  const glint = document.createElement('i')
  glint.className = 'op2-glow'
  const gr = bh * 0.22
  glint.style.cssText = `left:${(ex - gr / 2).toFixed(1)}px;top:${(ey - gr / 2).toFixed(1)}px;width:${gr.toFixed(1)}px;height:${gr.toFixed(1)}px;background:radial-gradient(circle closest-side, #fff6d8, #ffd27a00);opacity:0`
  host.appendChild(glint)
  return (beat) => {
    const q = (beat - sh.b0) / P.opening2.arrowBeats
    for (const { a, o, lag } of parts) {
      const p = clamp01(q - lag)
      const head = EASE.out(p)
      const hx = lerp(sx, ex, head), hy = lerp(sy, ey, head)
      const stuck = q >= 1 + lag
      a.style.opacity = q < lag ? '0' : stuck ? (lag === 0 ? '0.95' : '0') : o.toFixed(3)
      a.style.transform = `translate3d(${(hx - parseFloat(a.style.width)).toFixed(1)}px,${hy.toFixed(1)}px,0) rotate(${ang.toFixed(4)}rad)`
    }
    const dt = (q - 1) * P.opening2.arrowBeats
    glint.style.opacity = dt < 0 ? '0' : (0.35 + 0.65 * Math.max(0, 1 - dt)).toFixed(3)
  }
}

/** 화톳불 자리는 한 번 셈해 둔다 — M6 과 10 이 같은 자리를 쓰고, 컷 순간에 셈하느라 멈칫하지 않게 (판 비율은 창 크기와 무관) */
let fireMemo: { key: string; spots: Array<{ x: number; y: number }> } | null = null
function firesOf(flags: ReadonlyArray<{ readonly x: number; readonly y: number }>, n: number, aspect: number, gap: number): Array<{ x: number; y: number }> {
  const key = `${n}:${aspect.toFixed(4)}:${gap.toFixed(4)}:${P.opening2.fireSeed}:${P.opening2.fireLatMax}`
  if (fireMemo === null || fireMemo.key !== key) fireMemo = { key, spots: fireSpots(flags, n, P.opening2.fireSeed, gap, aspect, P.opening2.fireLatMax) }
  return fireMemo.spots
}
/**
 * 지도 짜임 — 옛 오프닝의 깃발 지도(판 그림 + 깃발 자리)를 깃발이 띠 높이 가득(위아래 mapMargin · 다가가기·밀기를 더해도 띠 안) 차게 키우고,
 * 깃발 무리 가운데를 가로 mapCx 자리에 둔다. 판 그림은 띠보다 조금 커져도 된다(가장자리가 스며들고 둘레엔 같은 지도를 깐다).
 * 깃발은 띠 높이에 맞춰 줄이고, 화톳불은 깃발 사이 빈 뭍에. 깃발 무리 왼쪽 빈 곳은 자막 자리(cap) · o 는 다가가기의 축(깃발 무리 가운데)
 */
function mapLayout(bw: number, bh: number): { m: FlagMap; flpx: number; fires: Array<{ x: number; y: number }>; cap: { left: number; width: number } | null; ox: number; oy: number } {
  const m0 = flagMap(bw, bh)
  const flpx = Math.round(Math.max(14, Math.min(P.realm.openingFlagPx, bh * P.opening2.flagPxH)))
  const ys = m0.flags.map((f) => f.y), xs = m0.flags.map((f) => f.x)
  const fy0 = Math.min(...ys), fy1 = Math.max(...ys), fx0 = Math.min(...xs), fx1 = Math.max(...xs)
  // 깃발 무리 위아래 끝(깃발 반 폭 + 튀어 오름 여유)이 다가가기·밀기 뒤에도 띠 안에 남는 높이
  const grow = P.opening2.mapDrift * (1 + P.opening2.pushPct / 100)
  const span = (2 * (bh * (0.5 - P.opening2.mapMargin) - flpx * 0.7)) / grow
  const h = span / Math.max(0.05, fy1 - fy0)
  const w = (m0.w / m0.h) * h
  const ox = bw * P.opening2.mapCx, oy = bh / 2
  const left = ox - ((fx0 + fx1) / 2) * w
  const top = oy - ((fy0 + fy1) / 2) * h
  const m: FlagMap = { ...m0, w, h, left, top }
  // 깃발 무리 왼쪽이 넉넉하면 자막을 그 가운데로 (아래 가운데에 두면 남녘 깃발과 겹친다) · 좁은 화면이면 늘 자리
  const capW = left + fx0 * w - flpx - bw * 0.04
  const cap = capW >= bw * P.opening2.mapCapMinW ? { left: bw * 0.02, width: capW } : null
  // 깃발 반지름 + 불 반지름만큼은 떨어져야 불이 깃발 밑에 숨지 않는다 (판 가로 몫으로) · 그래도 자리가 없으면 fireSpots 가 스스로 줄인다
  const gap = Math.max(P.opening2.fireGap, (flpx * 0.55 + P.opening2.firePx * 0.6) / m.w)
  return { m, flpx, fires: firesOf(m.flags, Math.max(0, LIGHTS_TOTAL - m.flags.length), m.h / m.w, gap), cap, ox, oy }
}
/** 빛 78 (깃발 + 화톳불) — M6 은 켜지고, 10 은 다 켜진 채 화살 끝점부터 한 색으로 */
function buildMap(ctx: Ctx, sh: Shot): View {
  const { base, bw, bh, bs } = ctx
  const el = document.createElement('div')
  el.className = 'op2-shot'
  const { m, flpx, fires, cap, ox: zx, oy: zy } = mapLayout(bw, bh)
  const fireHtml = fires.map((f) => `<b class="op2-fire" style="left:${(f.x * 100).toFixed(2)}%;top:${(f.y * 100).toFixed(2)}%"><i></i><b class="op2-u"></b></b>`).join('')
  // 판 둘레의 빈 곳 — 같은 판 그림을 판 가운데를 축으로 크게 늘려 어둡게 깐다(검은 띠 없이) · 판 가장자리는 둥글게 스며든다
  const cx = m.left + m.w / 2, cy = m.top + m.h / 2
  const kb = 1.08 * Math.max((2 * Math.max(cx, bw - cx)) / m.w, (2 * Math.max(cy, bh - cy)) / m.h, P.opening2.mapBackMin)
  const back = `<i class="opmapbg op2-mapback" style="left:${(cx - (m.w * kb) / 2).toFixed(1)}px;top:${(cy - (m.h * kb) / 2).toFixed(1)}px;width:${(m.w * kb).toFixed(1)}px;height:${(m.h * kb).toFixed(1)}px"></i><i class="op2-mapdim" style="opacity:${P.opening2.mapBackDim}"></i>`
  el.innerHTML = `<div class="op2-mapw" style="transform-origin:${zx.toFixed(1)}px ${zy.toFixed(1)}px">${back}${flagMapHtml(base, m, () => 0, fireHtml)}</div><div class="opmapshade"></div>`
  const mapw = el.querySelector<HTMLElement>('.op2-mapw')!
  const mapEl = mapw.querySelector<HTMLElement>('.opmap')!
  mapEl.style.setProperty('--fpx', `${P.opening2.firePx}px`)
  mapEl.style.setProperty('--flpx', `${flpx}px`)
  paintWorldBg(base, el)
  const flagEls = [...mapw.querySelectorAll<HTMLElement>('.opfl')]
  flagEls.forEach((f) => f.insertAdjacentHTML('afterbegin', '<b class="op2-bloom"></b><b class="op2-u"></b>'))
  const fireEls = [...mapw.querySelectorAll<HTMLElement>('.op2-fire')]
  // 깃발이 켜지는 때(초) — 남쪽부터 물결로 · 물결 안에서 조금씩 엇갈려
  const nf = flagEls.length
  const waves = P.opening2.flagWaves
  const flagAt = m.flags.map((_, i) => ((sh.lightAt ?? sh.b0) + (Math.floor((i * waves) / nf) / waves) * P.opening2.flagSpanBeats) * bs + (i % 4) * 0.05)
  const fireAt = fires.map((_, j) => ((sh.fireAt ?? sh.b0) + ((j * 7) % Math.max(1, fires.length)) / Math.max(1, fires.length) * P.opening2.fireBeats) * bs)
  // 「하나로」 물결 — 화살 끝점(띠 위 화면 자리)에서 빛마다 거리
  const ox = P.opening2.arrowEndX * bw, oy = P.opening2.arrowEndY * bh
  const pts = [...m.flags.map((f) => [m.left + f.x * m.w, m.top + f.y * m.h] as const), ...fires.map((f) => [m.left + f.x * m.w, m.top + f.y * m.h] as const)]
  const dist = pts.map(([x, y]) => Math.hypot(x - ox, y - oy))
  const far = Math.max(1, ...dist)
  const uAt = dist.map((d) => (sh.unifyAt ?? Infinity) * bs + (d / far) * P.opening2.waveSec)
  const us = [...flagEls, ...fireEls].map((e) => e.querySelector<HTMLElement>('.op2-u')!)
  const lit = sh.allLit === true
  return {
    el,
    cap,
    update(beat, sec) {
      const local = (beat - sh.b0) / (sh.b1 - sh.b0)
      mapw.style.transform = `scale(${(lerp(1, P.opening2.mapDrift, local) * pushAt(sh.push, beat, bs, P.opening2.pushPct)).toFixed(4)})`
      flagEls.forEach((f, i) => {
        const dt = lit ? 99 : sec - flagAt[i]!
        const p = clamp01(dt / P.opening2.flagPopSec)
        // 옛 오프닝의 깃발 튀어 오름과 같은 곡선 (0.3 → 1.45 → 1)
        const s = dt < 0 ? 0.3 : p < 0.45 ? lerp(0.3, 1.45, EASE.out(p / 0.45)) : lerp(1.45, 1, EASE.out((p - 0.45) / 0.55))
        f.style.setProperty('--o', dt < 0 ? '0' : clamp01(p / 0.3).toFixed(3))
        f.style.setProperty('--s', s.toFixed(3))
        const g = clamp01(dt / P.opening2.bloomSec)
        f.style.setProperty('--ro', dt < 0 || g >= 1 ? '0' : (0.95 * (1 - g)).toFixed(3))
        f.style.setProperty('--rs', lerp(0.7, 2.3, g).toFixed(3))
        const bl = f.firstElementChild as HTMLElement
        bl.style.opacity = dt < 0 || g >= 1 ? '0' : (0.9 * (1 - g) ** 1.4).toFixed(3)
      })
      fireEls.forEach((f, j) => {
        const dt = lit ? 99 : sec - fireAt[j]!
        const flick = 0.72 + 0.18 * Math.sin(sec * 9.1 + j * 1.7) + 0.1 * Math.sin(sec * 23 + j)
        ;(f.firstElementChild as HTMLElement).style.opacity = dt < 0 ? '0' : (clamp01(dt / 0.3) * flick).toFixed(3)
      })
      us.forEach((u, k) => {
        const dt = sec - uAt[k]!
        u.style.opacity = dt < 0 ? '0' : (0.92 * clamp01(dt / 0.18)).toFixed(3)
        u.style.transform = `scale(${dt < 0 ? 1 : lerp(1.5, 1, EASE.out(clamp01(dt / 0.3))).toFixed(3)})`
      })
    },
  }
}

/** 8c 초상 넷 — 반 박마다 하나씩 꽂힌다 · 꽂힐 때마다 줄 전체를 1.5% 민다 */
function buildCards(ctx: Ctx, sh: Shot): View {
  const { base, bw, bh, bs } = ctx
  const el = document.createElement('div')
  el.className = 'op2-shot'
  const row = document.createElement('div')
  row.style.cssText = 'position:absolute;inset:0;transform-origin:50% 50%'
  el.appendChild(row)
  const who = sh.who ?? []
  const gap = bw * 0.012
  // 세로로 긴 살(띠 높이 가득) — 작은 카드 넷이 검은 바탕에 떠 보이던 것(11-30)을 9a 세 칸과 같은 키로
  const ch = bh * P.opening2.cardsH
  const cw = Math.min((bw * 0.92 - gap * (who.length - 1)) / Math.max(1, who.length), ch * P.opening2.cardsWMax)
  const x0 = (bw - (cw * who.length + gap * (who.length - 1))) / 2
  const cards = who.map((id, k) => {
    const c = document.createElement('div')
    c.className = 'op2-card'
    c.style.cssText = `left:${(x0 + k * (cw + gap)).toFixed(1)}px;top:${((bh - ch) / 2).toFixed(1)}px;width:${cw.toFixed(1)}px;height:${ch.toFixed(1)}px;opacity:0`
    c.innerHTML = `<img src="${base}realm/bust-hd/${id}.jpg" alt="" decoding="async">`
    row.appendChild(c)
    return c
  })
  return {
    el,
    update(beat) {
      row.style.transform = `scale(${pushAt(sh.push, beat, bs, P.opening2.pushPct).toFixed(4)})`
      cards.forEach((c, k) => {
        const dt = (beat - (sh.at?.[k] ?? sh.b0)) * bs
        c.style.opacity = dt < 0 ? '0' : '1' // 컷으로 켠다
        c.style.transform = `scale(${dt < 0 ? 1 : lerp(1.08, 1, EASE.out(clamp01(dt / (3 / P.opening2.fps)))).toFixed(4)})`
      })
    },
  }
}

/** 9a 세 칸 — 9:16 칸을 띠 높이 가득 나란히 · 칸마다 보통 초상 → 박에 섬광 → 각성 영상 */
function buildTri(ctx: Ctx, sh: Shot, held: () => boolean): View {
  const { base, bw, bh, bs } = ctx
  const el = document.createElement('div')
  el.className = 'op2-shot'
  const who = sh.who ?? []
  const cw = (bh * 9) / 16
  const gap = Math.max(2, bw * 0.006)
  const x0 = (bw - (cw * who.length + gap * (who.length - 1))) / 2
  const cells = who.map((id, k) => {
    const c = document.createElement('div')
    c.className = 'op2-cell'
    c.style.cssText = `left:${(x0 + k * (cw + gap)).toFixed(1)}px;width:${cw.toFixed(1)}px;height:${bh.toFixed(1)}px`
    const still = document.createElement('img')
    still.src = `${base}realm/bust-hd/${id}.jpg`; still.alt = ''; still.decoding = 'async'
    c.appendChild(still)
    const awake = document.createElement('img')
    awake.src = `${base}realm/awaken-hd/${id}.jpg`; awake.alt = ''; awake.decoding = 'async'; awake.style.opacity = '0'
    c.appendChild(awake)
    const v = AWAKEN_LOOP.has(id) ? videoFor(ctx.vids, `${base}realm/${loopFile(id)}`) : null
    if (v !== null) { v.classList.remove('op2-live'); c.appendChild(v) }
    const f = goldFlash(base)
    c.appendChild(f)
    el.appendChild(c)
    return { awake, v, f, at: sh.at?.[k] ?? sh.b0 }
  })
  const film: Film = { from: 0 }
  return {
    el,
    update(beat) {
      for (const c of cells) {
        const dt = (beat - c.at) * bs
        flashAt(c.f, dt)
        c.awake.style.opacity = dt < 0 ? '0' : '1'
        if (c.v === null) continue
        if (dt < 0) { c.v.classList.remove('op2-live'); if (!c.v.paused) c.v.pause(); continue }
        syncFilm(c.v, film, dt, held())
      }
    },
  }
}

/** L2 제목 로고 — 같은 금빛 섬광 → 로고 · 0.5% 밀기 */
function buildLogo(ctx: Ctx, sh: Shot): View {
  const { base, bw, bh, bs } = ctx
  const el = document.createElement('div')
  el.className = 'op2-shot'
  const src = `${base}realm/logo/${lang() === 'en' ? 'title-en' : 'title'}.png`
  el.innerHTML = `<div class="op2-logo"><img src="${src}" alt="${esc(t('boot.logoAlt'))}" decoding="async"></div>`
  const img = el.querySelector<HTMLImageElement>('img')!
  const w = Math.min(bw * 0.6, 560), maxH = bh * 0.46
  const fit = (): void => {
    const ar = img.naturalWidth > 0 ? img.naturalWidth / img.naturalHeight : 2.4
    const ww = Math.min(w, maxH * ar)
    img.style.width = `${ww.toFixed(1)}px`
    img.style.marginLeft = `${(-ww / 2).toFixed(1)}px`
    img.style.marginTop = `${(-ww / ar / 2).toFixed(1)}px`
  }
  fit()
  img.addEventListener('load', fit)
  const flashes = (sh.flash ?? []).map((at) => { const f = goldFlash(base); el.appendChild(f); return { f, at } })
  return {
    el,
    update(beat) {
      img.style.transform = `scale(${pushAt(sh.flash, beat, bs, P.opening2.logoPushPct).toFixed(4)})`
      for (const { f, at } of flashes) flashAt(f, (beat - at) * bs)
    },
  }
}

function buildShot(ctx: Ctx, sh: Shot, held: () => boolean): View {
  switch (sh.kind) {
    case 'black': { const el = document.createElement('div'); el.className = 'op2-shot'; return { el, update() { /* 검정 */ } } }
    case 'map': return buildMap(ctx, sh)
    case 'cards': return buildCards(ctx, sh)
    case 'tri': return buildTri(ctx, sh, held)
    case 'logo': return buildLogo(ctx, sh)
    default: return buildPlate(ctx, sh, held)
  }
}

// ── 소리 격자 ─────────────────────────────────────────────

interface Grid {
  /** 지금 초 — 앞 lookAhead 초 안의 소리를 소리 시계에 건다 */
  pump(sec: number): void
  /** 시계를 옮겼다 — 울리던 소리를 끊고 그 앞의 신호는 지난 것으로 */
  reset(sec: number): void
  suspend(): void
  resume(): void
  close(): void
  readonly ready: Promise<unknown>
}
/**
 * 소리 사건 — cue(그림·음악 소리) · voice(낭독) · mute/unmute(무음 구간) ·
 * drone(드론 켜고 끔 · on) · fourth(드론 4도 위로) · octave(드론 옥타브 겹) · dip(큰 타격에 드론이 비켜 줌)
 */
type EvKind = 'cue' | 'voice' | 'mute' | 'unmute' | 'drone' | 'fourth' | 'octave' | 'dip'
interface Ev {
  readonly t: number; readonly kind: EvKind; readonly name: string
  readonly file?: string; readonly vol?: number; readonly off?: number; readonly rate?: number
  /** 울리는 길이(초 · 빼면 파일 끝까지) · loop: 고리로 돌림(dur 까지) · fadeIn: 차오르는 시간(초) */
  readonly dur?: number; readonly loop?: boolean; readonly fadeIn?: number
  /** 박에 맞는 시각(초 · 스웰 정점 · 합창 들어옴 · 그 밖엔 t 와 같다) */
  readonly mark?: number
  /** 음악 재료 — 파일을 늦게 받았거나 시계를 옮겼으면 버리지 않고 end 전까지 제자리(그만큼 뒤)에서 끼어든다 */
  readonly late?: boolean; readonly end?: number
  readonly bus?: 'music' | 'sfx' | 'voice'; readonly on?: boolean
}
type MusicMap = Readonly<Record<MusicPart, string | null>>
/** 늦게 와도 버리지 않고 곧바로 적용하는 상태 사건 (놓치면 그 뒤가 내내 틀린다 — 무음이 안 풀리는 등) */
const STATE_EV: ReadonlySet<EvKind> = new Set<EvKind>(['mute', 'unmute', 'drone', 'fourth', 'octave'])
/** 장면표의 소리 신호를 초 단위 사건 목록으로 (없는 소리는 뺀다 · 음악 재료는 music 판으로 · 스웰·합창은 정점/들어옴이 박에 오게 앞당겨 건다) */
function gridEvents(base: string, bs: number, music: MusicMap = MUSIC): Ev[] {
  const O = P.opening2
  const ev: Ev[] = []
  for (const sh of SHOTS) {
    for (const c of sh.cues ?? []) {
      const s = SND[c.snd]
      const tm = cueTiming(c, bs, music)
      if (tm.file === null) continue
      let vol = c.vol ?? 1
      let rate = 1
      if (VARY.has(c.snd)) { const v = vary(c.at, O.varyDb, O.varyCents, O.varySeed); vol *= 10 ** (v.db / 20); rate = 2 ** (v.cents / 1200) }
      ev.push({
        t: tm.start, mark: tm.mark, kind: 'cue', name: c.snd, file: `${base}realm/sfx/${tm.file}`, vol, rate, bus: s.bus,
        ...(tm.dur !== undefined ? { dur: tm.dur } : {}), ...(tm.off !== undefined ? { off: tm.off } : {}),
        ...(c.loop === true ? { loop: true, fadeIn: O.musicFadeSec } : {}),
        ...(tm.end !== undefined ? { late: true, end: tm.end } : {}),
      })
    }
    // 낭독 — 숏 하나에 파일 하나 · 숏 시작 박에
    if (VOICE.has(sh.id)) ev.push({ t: sh.b0 * bs, kind: 'voice', name: `voice ${sh.id}`, file: `${base}realm/voice/opening2/${sh.id}.ogg`, vol: 1, bus: 'voice' })
  }
  for (const [a, b] of SILENT) { ev.push({ t: a * bs, kind: 'mute', name: 'mute' }); ev.push({ t: b * bs, kind: 'unmute', name: 'unmute' }) }
  for (const e of droneEdges()) ev.push({ t: e.at * bs, kind: 'drone', name: e.on ? 'drone on' : 'drone off', on: e.on })
  ev.push({ t: DRONE.fourthAt * bs, kind: 'fourth', name: 'drone 4th' })
  ev.push({ t: DRONE.octaveAt * bs, kind: 'octave', name: 'drone octave' })
  for (const at of hitBeats()) if (droneOn(at)) ev.push({ t: at * bs, kind: 'dip', name: 'drone dip' })
  return ev.sort((x, y) => x.t - y.t)
}

/** 코드로 만든 방 울림 — 잡음 × 지수 감쇠 (끝에서 -60dB) · 씨앗이 같으면 같은 울림 */
function roomIR(ac: BaseAudioContext, sec: number, seed: number): AudioBuffer {
  const n = Math.max(1, Math.round(ac.sampleRate * sec))
  const buf = ac.createBuffer(2, n, ac.sampleRate)
  const r = makeRng(seed)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < n; i++) d[i] = (r.next() * 2 - 1) * Math.exp(-6.91 * i / n)
  }
  return buf
}

interface Drone {
  /** 켜고 끔 — 켤 때는 droneFadeSec 에 걸쳐 차오르고 끌 때는 곧바로 0 */
  set(on: boolean, when: number): void
  fourth(when: number): void
  octave(when: number): void
  dip(when: number): void
  /** 박 하나의 상태로 곧바로 (시계를 옮겼을 때) */
  jump(beat: number, now: number): void
}
/**
 * 드론 — 으뜸음 두 겹(±droneDetuneCents) + 5도 위 옅게 + (octaveAt 부터) 옥타브 위 → 저역 통과 → 아주 느린 음량 숨 → 비킴 → 켜고 끔 → 음악 버스.
 * 톱니파를 저역 통과로 눌러 낮고 둥글게. 파일 없음.
 */
function makeDrone(ac: BaseAudioContext, out: AudioNode, vol: number): Drone {
  const O = P.opening2
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = O.droneLpHz; lp.Q.value = 0.7
  const breath = ac.createGain(); breath.gain.value = 1
  const dipG = ac.createGain(); dipG.gain.value = 1
  const level = ac.createGain(); level.gain.value = 0
  lp.connect(breath).connect(dipG).connect(level).connect(out)
  const lfo = ac.createOscillator(); lfo.frequency.value = O.droneBreathHz
  const lfoAmt = ac.createGain(); lfoAmt.gain.value = O.droneBreathDepth
  lfo.connect(lfoAmt).connect(breath.gain)
  const oscs: Array<{ o: OscillatorNode; mult: number }> = []
  const add = (mult: number, cents: number, g: number): GainNode => {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = O.droneHz * mult; o.detune.value = cents
    const gg = ac.createGain(); gg.gain.value = g
    o.connect(gg).connect(lp)
    oscs.push({ o, mult })
    return gg
  }
  add(1, O.droneDetuneCents, 0.5); add(1, -O.droneDetuneCents, 0.5); add(1.5, 0, O.droneFifth)
  const oct = add(2, 0, 0)
  const t0 = ac.currentTime
  lfo.start(t0); for (const { o } of oscs) o.start(t0)
  const freqs = (k: number, when: number, tau: number): void => { for (const { o, mult } of oscs) o.frequency.setTargetAtTime(O.droneHz * mult * k, when, tau) }
  const dipLin = 10 ** (-O.droneDipDb / 20)
  return {
    set(on, when) { level.gain.setTargetAtTime(on ? vol : 0, when, on ? O.droneFadeSec / 3 : 0.008) },
    fourth(when) { freqs(4 / 3, when, O.droneShiftSec / 3) },
    octave(when) { oct.gain.setTargetAtTime(O.droneOctave, when, 0.1) },
    dip(when) { dipG.gain.setTargetAtTime(dipLin, when, 0.01); dipG.gain.setTargetAtTime(1, when + O.droneDipSec / 3, O.droneDipSec / 6) },
    jump(beat, now) {
      const ps = [level.gain, oct.gain, dipG.gain, ...oscs.map(({ o }) => o.frequency)]
      for (const p of ps) p.cancelScheduledValues(now)
      level.gain.setValueAtTime(droneOn(beat) ? vol : 0, now)
      oct.gain.setValueAtTime(beat >= DRONE.octaveAt ? O.droneOctave : 0, now)
      dipG.gain.setValueAtTime(1, now)
      const k = beat >= DRONE.fourthAt ? 4 / 3 : 1
      for (const { o, mult } of oscs) o.frequency.setValueAtTime(O.droneHz * mult * k, now)
    },
  }
}

/** 오프라인으로 그릴 때(개발 시험) — 한 버스만 듣기 · 낭독 때 음악 줄이기 끄기 */
/** music: 음악 재료 판을 바꿔 그림(전후 비교 · null = 그 재료 없이) · droneMul: 드론 크기 곱을 바꿔 그림 · keep: 그린 소리를 남겨 __op2.wavPart 로 꺼냄 */
interface OfflineOpt { readonly solo?: 'music' | 'sfx' | 'voice' | 'novoice'; readonly noDuck?: boolean; readonly music?: Partial<MusicMap>; readonly droneMul?: number; readonly keep?: boolean }
interface GridCore extends Grid {
  /** 모든 사건을 제 시각에 한꺼번에 건다 (OfflineAudioContext 용) */
  scheduleAll(): void
}
function makeGrid(base: string, bs: number, muted: boolean, given?: { readonly ac: BaseAudioContext; readonly opt: OfflineOpt }): GridCore | null {
  const O = P.opening2
  let ac: BaseAudioContext
  if (given !== undefined) ac = given.ac
  else {
    type Ctor = new () => AudioContext
    const g = globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor }
    const C = g.AudioContext ?? g.webkitAudioContext
    try { if (C === undefined) return null; ac = new C() } catch { return null }
  }
  const offline = given !== undefined
  const rt = ac as AudioContext // 실시간일 때만 resume·suspend·close 를 부른다
  const solo = given?.opt.solo
  const lvl = muted ? 0 : O.masterTrim
  const master = ac.createGain(); master.gain.value = lvl; master.connect(ac.destination)
  // 낭독은 무음 구간을 건너간다 — 「하늘 아래,」는 터지기 전 고요 위에 말로만 (무음은 음악·그림 소리에만)
  const vout = ac.createGain(); vout.gain.value = lvl; vout.connect(ac.destination)
  const duck = ac.createGain(); duck.connect(master)
  const bus = {
    music: ac.createGain(), sfx: ac.createGain(), voice: ac.createGain(),
  }
  const only = (b: 'music' | 'sfx' | 'voice'): number => (solo === undefined || solo === b || (solo === 'novoice' && b !== 'voice') ? 1 : 0)
  bus.music.gain.value = soundVolume('bgm') * O.musicVol * only('music')
  bus.sfx.gain.value = soundVolume('sfx') * O.sfxVol * only('sfx')
  bus.voice.gain.value = soundVolume('voice') * O.voiceVol * only('voice')
  bus.music.connect(duck); bus.sfx.connect(master); bus.voice.connect(vout)
  // 한 방 울림 — 음악(줄인 뒤)·그림 소리는 무음을 따르는 쪽으로, 낭독은 낭독 쪽으로 (같은 울림 두 벌)
  const ir = roomIR(ac, O.verbSec, O.verbSeed)
  const room = ac.createConvolver(); room.buffer = ir; room.connect(master)
  const roomV = ac.createConvolver(); roomV.buffer = ir; roomV.connect(vout)
  const send = (from: AudioNode, to: AudioNode, amt: number): void => { if (amt <= 0) return; const s = ac.createGain(); s.gain.value = amt; from.connect(s).connect(to) }
  send(duck, room, O.verbMusic); send(bus.sfx, room, O.verbSfx); send(bus.voice, roomV, O.verbVoice)
  const duckTo = given?.opt.noDuck === true ? 1 : O.duck
  // 드론 — 소리를 끈 판이나 음악 크기 0 이면 만들지 않는다
  const music: MusicMap = { ...MUSIC, ...given?.opt.music }
  // 재료 pad 가 있으면 드론은 dronePadMul 배로 밑에 깐다 (둘을 합친 저역이 넘치지 않게)
  const drone = !muted && bus.music.gain.value > 0 ? makeDrone(ac, bus.music, O.droneVol * (given?.opt.droneMul ?? (music.pad === null ? 1 : O.dronePadMul))) : null
  const events = gridEvents(base, bs, music)
  const bufs = new Map<string, AudioBuffer | null>()
  const files = [...new Set(events.map((e) => e.file).filter((f): f is string => f !== undefined))]
  const ready = Promise.all(files.map((f) => fetch(f).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => ac.decodeAudioData(b)).then((b) => { bufs.set(f, b) }, () => { bufs.set(f, null) })))
  const done = new Set<number>()
  const live = new Set<AudioBufferSourceNode>()
  let duckEnd = 0 // 낭독이 겹치면 앞 낭독의 「되돌림」이 뒤 낭독 도중에 음악을 올리지 않게
  if (!offline) void rt.resume().catch(() => { /* 손을 대기 전이면 조용히 */ })
  /** 사건 하나를 소리 시계 when 에 건다 — 소리 파일을 아직 받는 중이면 false (다음에 다시) */
  const fire = (e: Ev, when: number, sec: number): boolean => {
    if (e.kind === 'mute') master.gain.setTargetAtTime(0, when, 0.008)
    else if (e.kind === 'unmute') master.gain.setTargetAtTime(lvl, when, 0.004)
    else if (e.kind === 'drone') drone?.set(e.on === true, when)
    else if (e.kind === 'fourth') drone?.fourth(when)
    else if (e.kind === 'octave') drone?.octave(when)
    else if (e.kind === 'dip') drone?.dip(when)
    else {
      const buf = bufs.get(e.file!)
      if (buf === undefined) return false
      if (buf === null) return true
      // 늦게 끼어드는 음악 재료 — 늦은 만큼 파일 안으로 더 들어가 시작하고 그만큼 짧게 (고리는 한 바퀴 안으로 접음)
      const lateBy = e.late === true ? Math.max(0, sec - e.t) : 0
      const off0 = e.off === undefined ? 0 : e.off < 0 ? Math.max(0, buf.duration + e.off) : Math.min(e.off, buf.duration)
      const off = e.loop === true ? (off0 + lateBy) % buf.duration : off0 + lateBy
      const dur = (e.dur ?? (buf.duration - off0) / (e.rate ?? 1)) - lateBy
      if (lateBy > 0 && (off >= buf.duration || dur <= 0.05)) return true
      const src = ac.createBufferSource()
      const gain = ac.createGain()
      gain.gain.value = e.vol ?? 1
      if (e.fadeIn !== undefined) { gain.gain.setValueAtTime(0, when); gain.gain.setTargetAtTime(e.vol ?? 1, when, e.fadeIn / 3) }
      src.buffer = buf
      src.playbackRate.value = e.rate ?? 1
      src.loop = e.loop === true
      src.connect(gain).connect(bus[e.bus ?? 'sfx'])
      src.start(when, off)
      if (e.dur !== undefined) { gain.gain.setTargetAtTime(0, when + dur - 0.06, 0.02); src.stop(when + dur) }
      if (e.kind === 'voice') {
        if (when < duckEnd) duck.gain.cancelScheduledValues(when)
        duck.gain.setTargetAtTime(duckTo, when, 0.05)
        duckEnd = Math.max(duckEnd, when + dur)
        duck.gain.setTargetAtTime(1, duckEnd, 0.2)
        if (import.meta.env.DEV && !offline) VOICE_LOG.push({ file: e.file!.split('/').pop()!, beatSec: +e.t.toFixed(3), clockSec: +sec.toFixed(3), ctxNow: +ac.currentTime.toFixed(3), ctxWhen: +when.toFixed(3), dur: +dur.toFixed(2) })
      }
      live.add(src)
      src.onended = () => { live.delete(src); src.disconnect(); gain.disconnect() }
    }
    if (import.meta.env.DEV) {
      const beat = e.t / bs
      SCHED_LOG.push({ name: e.name, sec: +e.t.toFixed(3), ...(e.mark !== undefined && e.mark !== e.t ? { mark: +e.mark.toFixed(3), markWhen: +(when + e.mark - e.t).toFixed(3) } : {}), beat: +beat.toFixed(2), shot: SHOTS[shotAt(beat)]?.id ?? '-', clock: +sec.toFixed(3), ctxWhen: +when.toFixed(3), ctxNow: +ac.currentTime.toFixed(3), offline: offline ? 1 : 0 })
    }
    return true
  }
  return {
    ready,
    scheduleAll() { events.forEach((e, i) => { if (fire(e, e.t, 0)) done.add(i) }) },
    pump(sec) {
      if (muted) return
      const ahead = O.lookAheadSec
      events.forEach((e, i) => {
        if (done.has(i) || e.t - sec > ahead) return
        const state = STATE_EV.has(e.kind)
        const bed = e.late === true && (e.end ?? 0) > sec // 음악 재료는 끝나기 전이면 풀린 뒤·받은 뒤 제자리로 끼어든다
        if (ac.state !== 'running') { if (!state && !bed) done.add(i); return } // 소리를 못 내는 때 — 몰아서 내지 않는다 (상태 사건은 풀린 뒤 곧바로)
        if (e.t - sec < -0.08 && !state && !bed) { done.add(i); return } // 늦었다 — 버린다
        if (fire(e, ac.currentTime + Math.max(0, e.t - sec), sec)) done.add(i)
      })
    },
    reset(sec) {
      for (const s of live) { try { s.stop() } catch { /* 이미 멈춤 */ } }
      live.clear()
      done.clear()
      events.forEach((e, i) => { if (e.t < sec && !(e.late === true && (e.end ?? 0) > sec)) done.add(i) })
      const now = ac.currentTime
      for (const gn of [master.gain, duck.gain]) gn.cancelScheduledValues(now)
      master.gain.setValueAtTime(silentBeat(sec / bs) ? 0 : lvl, now)
      duck.gain.setValueAtTime(1, now)
      duckEnd = 0
      drone?.jump(sec / bs, now)
    },
    suspend() { if (!offline) void rt.suspend().catch(() => {}) },
    resume() { if (!offline) void rt.resume().catch(() => {}) },
    close() {
      if (offline) return
      // 건너뛰어도 뚝 끊지 않고 덮개가 걷히는 동안 잦아든다
      try { for (const gn of [master.gain, vout.gain]) { gn.cancelScheduledValues(ac.currentTime); gn.setTargetAtTime(0, ac.currentTime, 0.12) } } catch { /* 닫힌 뒤 */ }
      window.setTimeout(() => { void rt.close().catch(() => {}) }, 600)
    },
  }
}

/**
 * 개발 시험 — OfflineAudioContext 로 0~끝을 그려 win 초마다 RMS(dBFS) · 가장 큰 표본(dBFS)을 잰다 (스피커로 내지 않는다).
 * opt.solo 로 한 버스만 · opt.noDuck 으로 낭독 때 음악 줄이기를 끈다 (둘을 빼 보면 줄이기가 실제로 걸렸는지 숫자로 본다)
 */
async function renderOffline(base: string, opt: OfflineOpt & { readonly win?: number }): Promise<{ rms: number[]; peakDb: number; peakAt: number; win: number }> {
  const bs = beatSec(P.opening2.bpm)
  const total = TOTAL_BEATS * bs
  const rate = 48000
  const ac = new OfflineAudioContext(2, Math.ceil(rate * (total + 0.5)), rate)
  const grid = makeGrid(base, bs, false, { ac, opt })!
  await grid.ready
  grid.scheduleAll()
  const out = await ac.startRendering()
  if (opt.keep === true) lastRender = out
  const L = out.getChannelData(0), R = out.getChannelData(1)
  const win = opt.win ?? 0.5
  const step = Math.round(rate * win)
  const rms: number[] = []
  let peak = 0, peakI = 0
  for (let s = 0; s < out.length; s += step) {
    let acc = 0
    const e = Math.min(out.length, s + step)
    for (let i = s; i < e; i++) {
      const a = L[i]!, b = R[i]!
      acc += (a * a + b * b) / 2
      const m = Math.max(Math.abs(a), Math.abs(b))
      if (m > peak) { peak = m; peakI = i }
    }
    const v = Math.sqrt(acc / Math.max(1, e - s))
    rms.push(v > 0 ? +(20 * Math.log10(v)).toFixed(1) : -200)
  }
  return { rms, peakDb: peak > 0 ? +(20 * Math.log10(peak)).toFixed(2) : -200, peakAt: +(peakI / rate).toFixed(3), win }
}
/** 개발 시험 — renderOffline({ keep: true }) 로 남긴 소리 (wav 로 내보내 ffmpeg 로 통합 음량을 잴 때) */
let lastRender: AudioBuffer | null = null
/** 남긴 소리를 n 조각으로 나눈 i 번째 — 16비트 두 채널 섞어 담은 PCM 의 base64 (rate·length 는 맨 앞 조각에서 같이) */
function wavPart(i: number, n: number): { rate: number; frames: number; b64: string } | null {
  const b = lastRender
  if (b === null) return null
  const L = b.getChannelData(0), R = b.getChannelData(1)
  const per = Math.ceil(b.length / n), s = i * per, e = Math.min(b.length, s + per)
  const u8 = new Uint8Array(Math.max(0, e - s) * 4)
  const dv = new DataView(u8.buffer)
  const q = (v: number): number => Math.max(-32768, Math.min(32767, Math.round(v * 32767)))
  for (let k = s; k < e; k++) { dv.setInt16((k - s) * 4, q(L[k]!), true); dv.setInt16((k - s) * 4 + 2, q(R[k]!), true) }
  let bin = ''
  for (let k = 0; k < u8.length; k += 0x8000) bin += String.fromCharCode(...u8.subarray(k, k + 0x8000))
  return { rate: b.sampleRate, frames: b.length, b64: btoa(bin) }
}

// ── 재생 ─────────────────────────────────────────────

/** 개발 빌드만 — 낭독을 소리 시계에 건 기록 (박의 초 · 그때 시계 · 소리 시계의 지금/건 시각) */
const VOICE_LOG: Array<Record<string, string | number>> = []
/** 개발 빌드만 — 소리 격자가 건 모든 사건 (이름 · 박의 초 · 박 · 숏 · 그때 시계 · 소리 시계의 건 시각/지금 · 오프라인 그리기면 1) */
const SCHED_LOG: Array<Record<string, string | number>> = []
interface Player { kill(): void; seek(sec: number): Promise<void>; run(): void; readonly sec: () => number }
let current: Player | null = null

/** 새 오프닝을 튼다 — 부르는 쪽은 옛 playOpening (숨은 탭 확인 · 본 표시는 거기서) */
export function playOpening2(base: string, onDone?: () => void, hooks?: OpeningHooks): boolean {
  current?.kill()
  hooks?.hush?.(true)
  const bs = beatSec(P.opening2.bpm)
  const total = TOTAL_BEATS * bs
  const silent = hooks?.muted?.() === true
  const grid = makeGrid(base, bs, silent)
  const vids: Vids = new Map()
  let raf = 0
  let killed = false
  const onVis = (): void => { if (document.hidden) grid?.suspend(); else grid?.resume() }
  const stop = (): void => {
    killed = true
    cancelAnimationFrame(raf)
    document.removeEventListener('visibilitychange', onVis)
    grid?.close()
    for (const v of vids.values()) { v.pause(); v.removeAttribute('src'); v.load() } // 알림창에 「재생 중」으로 남지 않게 떼어 낸다
    if (current === me) current = null
  }
  const stage = makeStage(stop, () => { hooks?.hush?.(false); onDone?.() })
  document.addEventListener('visibilitychange', onVis)
  const root = document.createElement('div')
  root.className = 'op2'
  root.innerHTML = `<style>${CSS}</style><div class="op2-band"><div class="op2-shot"></div><div class="op2-cap"></div></div>`
  stage.el.insertBefore(root, stage.el.querySelector('.opskip'))
  const band = root.querySelector<HTMLElement>('.op2-band')!
  const capEl = root.querySelector<HTMLElement>('.op2-cap')!
  mapLayout(band.clientWidth || 1, band.clientHeight || 1) // 화톳불 자리를 검정(H1) 동안 미리
  // 그림·영상은 미리 받아 둔다 (H1 의 검정 동안)
  const pre: HTMLImageElement[] = []
  const want = (src: string): void => { const im = new Image(); im.src = src; pre.push(im) }
  for (const sh of SHOTS) {
    const r = resolve(base, sh.base)
    if (r !== null) want(r.src)
    for (const ly of sh.layers ?? []) if (ly.k === 'pic') { const lr = resolve(base, ly.pic); if (lr !== null) want(lr.src) }
    for (const id of sh.who ?? []) { want(`${base}realm/bust-hd/${id}.jpg`); if (sh.kind === 'tri') { want(`${base}realm/awaken-hd/${id}.jpg`); if (AWAKEN_LOOP.has(id)) videoFor(vids, `${base}realm/${loopFile(id)}`) } }
    const fs = filmSrc(base, sh.film, r?.v5 === true)
    if (fs !== null) videoFor(vids, fs)
  }
  let cur = -1
  let view: View | null = null
  let held = false
  let heldSec = 0
  let t0 = 0
  let last = 0
  let started = false
  let capKey = ''
  const isHeld = (): boolean => held
  const ctxOf = (): Ctx => ({ base, bw: band.clientWidth || window.innerWidth, bh: band.clientHeight || window.innerHeight, bs, vids })
  const enter = (i: number): void => {
    cur = i
    const old = band.querySelector('.op2-shot')
    view = buildShot(ctxOf(), SHOTS[i]!, isHeld)
    if (old !== null) band.replaceChild(view.el, old) // 하드 컷 — 디졸브 없음
    else band.insertBefore(view.el, capEl)
    const cb = view.cap ?? null
    capEl.style.cssText = cb === null ? '' : `left:${cb.left.toFixed(1)}px;right:auto;width:${cb.width.toFixed(1)}px;padding:0`
  }
  const render = (sec: number): void => {
    const beat = sec / bs
    const i = shotAt(beat)
    if (i < 0) return
    if (i !== cur) enter(i)
    view?.update(beat, sec)
    // 자막 — 그 숏에서 가장 늦게 켜진 구절 하나 · 컷으로 켜고 끈다
    const sh = SHOTS[i]!
    const ph = [...(sh.cap ?? [])].reverse().find((p) => beat >= p.at)
    const key = ph?.key ?? ''
    if (key !== capKey) { capKey = key; capEl.textContent = key === '' ? '' : t(key) }
  }
  const tick = (now: number): void => {
    if (killed) return
    if (last !== 0 && now - last > 250) t0 += now - last - 1000 / 60 // 숨었다 돌아왔거나 멈칫했으면 그 틈은 시계에서 뺀다
    last = now
    const sec = held ? heldSec : (now - t0) / 1000
    if (sec >= total) { stage.end(); return }
    render(sec)
    if (!held) grid?.pump(sec)
    raf = requestAnimationFrame(tick)
  }
  const go = (): void => {
    if (started || killed) return
    started = true
    t0 = performance.now()
    raf = requestAnimationFrame(tick)
  }
  // 소리와 첫 그림을 기다린다 — 정해 둔 시간이 지나면 못 받았어도 시작
  void Promise.race([
    Promise.all([grid?.ready, ...pre.slice(0, 2).map((im) => im.decode().catch(() => {}))]),
    new Promise((r) => window.setTimeout(r, P.opening2.startWaitMs)),
  ]).then(go)
  // 크기가 바뀌면 지금 숏을 다시 짓는다 (띠 크기에 맞춘 자리라)
  const onResize = (): void => { cur = -1 }
  addEventListener('resize', onResize)
  const me: Player = {
    kill() { removeEventListener('resize', onResize); stage.end() },
    sec: () => (held ? heldSec : started ? (performance.now() - t0) / 1000 : 0),
    async seek(sec) {
      held = true
      heldSec = Math.max(0, Math.min(total - 0.01, sec))
      go()
      grid?.reset(heldSec)
      cur = -1
      render(heldSec)
      // 그 숏의 그림·영상이 다 들어올 때까지 (시험 찍기용 · 길어야 5초)
      const el = view?.el
      if (el === undefined) return
      const imgs = [...el.querySelectorAll('img')].map((im) => im.decode().catch(() => {}))
      const vs = [...el.querySelectorAll('video')].map((v) => new Promise<void>((r) => { if (v.readyState >= 2 || v.dataset['bad'] === '1') r(); else { v.addEventListener('loadeddata', () => r(), { once: true }); v.addEventListener('error', () => r(), { once: true }) } }))
      await Promise.race([Promise.all([...imgs, ...vs]), new Promise((r) => window.setTimeout(r, 5000))])
      render(heldSec)
      await new Promise((r) => window.setTimeout(r, 120)) // 영상이 옮긴 자리의 그림을 내도록
      render(heldSec)
    },
    run() {
      if (!held) return
      held = false
      t0 = performance.now() - heldSec * 1000
      last = 0
      grid?.reset(heldSec)
    },
  }
  current = me
  return true
}

// 시험용 손잡이 (개발 빌드만) — 헤드리스로 숏마다 찍을 때: await __op2.open(); await __op2.seek(31)
if (import.meta.env.DEV) {
  ;(window as unknown as { __op2: unknown }).__op2 = {
    open: (): boolean => playOpening2(import.meta.env.BASE_URL),
    seek: (sec: number): Promise<void> => (current ?? (playOpening2(import.meta.env.BASE_URL), current!)).seek(sec),
    run: (): void => current?.run(),
    sec: (): number => current?.sec() ?? -1,
    voiceLog: VOICE_LOG,
    schedLog: SCHED_LOG,
    renderOffline: (opt: OfflineOpt & { win?: number } = {}) => renderOffline(import.meta.env.BASE_URL, opt),
    wavPart,
    shots: SHOTS.map((s) => s.id),
  }
}
