import { HAEBI_AWAKEN_ULT as A, HAEBI_AWAKEN_STAMP as ST } from '../tune/params.ts'
import { aw1SkillBody } from '../realm/data/skill-body-aw1.ts'
import { hasSkillBody } from '../realm/data/skill-body.ts'
import { prepareCutinPlate } from './cutin-plate.ts'
import type { HaebiRun } from './haebi.ts'
import { drawWarp } from './awakening-warp.ts'
import { cutBgSrc, type CutBg } from '../ui/cutin-band.ts'

/** 결마다 빛 줄기 색 (cutin-band 의 --cc 와 같다) */
const WARP_COLOR: Record<CutBg, string> = { fire: '#ff9a4a', water: '#6fe6d8', wind: '#a8f2cf', bolt: '#c49bff', earth: '#f3c063', war: '#ff6a48', spirit: '#ffe8a0', shadow: '#c3c6ff', arrow: '#ffd98a' }

export function awakeningCutinArt(bust: string, awakeLook: boolean): { src: string; fullBody: boolean } {
 const full = awakeLook ? aw1SkillBody('../awaken-hd/' + bust) : hasSkillBody(bust) ? `skill-body/${bust}.jpg` : null
 return { src: full ?? `${awakeLook ? 'awaken-hd' : 'bust-hd'}/${bust}.jpg`, fullBody: full !== null }
}
/** 기술 이름 글자 i(n 개 가운데)가 진행도 p 에서 어떻게 박혀 있나 — k 0 안 보임 · 1 박힘 · scale 떨어지는 크기 (순수 셈 · 시험이 잰다) */
export function stampPose(p: number, i: number, n: number) {
 const at = ST.from + (n > 1 ? i * ST.span / (n - 1) : 0), k = Math.min(1, Math.max(0, (p - at) / ST.dur))
 return { k, scale: 1 + (ST.scale - 1) * (1 - k) ** 2, opacity: k > 0 ? Math.min(1, k * 2.5) : 0, landedAt: at + ST.dur }
}
/** 가장 최근에 박힌 글자가 남긴 흔들림 (px · 좌우로 번갈아) */
export function stampShake(p: number, n: number) {
 for (let i = n - 1; i >= 0; i--) { const q = (p - stampPose(p, i, n).landedAt) / ST.shakeDur; if (q >= 0) return q < 1 ? (1 - q) * ST.shakePx * (i % 2 ? -1 : 1) : 0 }
 return 0
}
/** No wall clock: pause, hidden tabs, and hit-stop retain the exact same image pose. */
export function awakeningCutinPose(progress: number) {
 const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0
 const enter = Math.min(1, p / A.enterFraction), ease = 1 - (1 - enter) ** 3
 return { x: ease === 1 ? 0 : -A.slideX * (1 - ease), y: A.slideY * (1 - ease), scale: A.startScale + (1 - A.startScale) * ease, opacity: ease }
}
export class RaidAwakeningCutin {
 private current: { run: HaebiRun; cast: NonNullable<HaebiRun['cast']>; end: number; body: HTMLElement; art: HTMLImageElement | HTMLCanvasElement; title: HTMLElement; chars: HTMLElement[]; warp: HTMLCanvasElement } | null = null
 private plate: HTMLImageElement | null = null
 private last = ''
 private host: HTMLElement
 private base: string
 private bust: string
 private skill: string
 private name: string
 private bg: CutBg
 private low: () => boolean
 constructor(host: HTMLElement, base: string, bust: string, skill: string, name: string, bg: CutBg = 'spirit', low: () => boolean = () => false) { this.host = host; this.base = base; this.bust = bust; this.skill = skill; this.name = name; this.bg = bg; this.low = low }
 get active() { return this.current !== null }
 prewarm(awakeLook: boolean) { const art = awakeningCutinArt(this.bust, awakeLook); if (art.fullBody) return prepareCutinPlate(this.base + art.src).then(() => true, () => false); const img = new Image(); img.src = this.base + art.src; return img.decode().then(() => true, () => false) }
 show(run: HaebiRun, awakeLook: boolean) {
  this.clear()
  const cast = run.cast; if (!cast || cast.kind !== 'ult' || !cast.awakened) return
  const body = document.createElement('div'); body.className = 'awakening-cutin'
  const img = new Image(), art = awakeningCutinArt(this.bust, awakeLook); img.className = 'awakening-cutin-art'; img.alt = ''; img.draggable = false
  const title = document.createElement('div'); title.className = 'awakening-cutin-title'
  const strong = document.createElement('b'), name = document.createElement('span'); strong.setAttribute('aria-label', this.skill); name.textContent = this.name; title.append(strong, name)
  // 12-15 글자마다 따로 박힌다 (공백은 자리만)
  const chars = [...this.skill].map(ch => { const i = document.createElement('i'); i.className = 'aw-stamp'; i.textContent = ch; i.setAttribute('aria-hidden', 'true'); strong.append(i); return i })
  // 12-15 배경: 소실점에서 날아오는 빛 줄기 (캔버스 한 장 · 장수 그림 뒤)
  const warp = document.createElement('canvas'); warp.className = 'aw-warp'
  if (!this.plate) { this.plate = new Image(); this.plate.decoding = 'async'; this.plate.src = cutBgSrc(this.base, this.bg) }
  body.append(warp, img, title); this.host.replaceChildren(body); this.host.hidden = false
  const dpr = Math.min(1.5, globalThis.devicePixelRatio || 1); warp.width = Math.max(1, Math.round(this.host.clientWidth * dpr)); warp.height = Math.max(1, Math.round(this.host.clientHeight * dpr))
  const entry: NonNullable<RaidAwakeningCutin['current']> = { run, cast, end: run.t + cast.t, body, art: img, title, chars, warp }; this.current = entry; this.last = ''
  let fellBack = false
  const fallback = () => {
   if (this.current !== entry || fellBack) return
   fellBack = true
   img.onerror = () => { if (this.current === entry) img.hidden = true }
   img.src = this.base + `${awakeLook ? 'awaken-hd' : 'bust-hd'}/${this.bust}.jpg`
   body.classList.add('portrait-fallback')
  }
  img.onerror = fallback
  body.classList.toggle('portrait-fallback', !art.fullBody); img.src = this.base + art.src; this.update(run)
  if (art.fullBody) void prepareCutinPlate(this.base + art.src).then(canvas => {
   if (this.current !== entry || fellBack) return
   canvas.className = 'awakening-cutin-art'; canvas.dataset['source'] = this.base + art.src
   img.onerror = null; body.replaceChild(canvas, img); entry.art = canvas; this.last = ''; this.update(run)
  }).catch(fallback)
 }
 update(run: HaebiRun) {
  const c = this.current; if (!c) return
  if (c.run !== run) { this.clear(); return }
  const casting = run.cast === c.cast
  const exit = casting ? 0 : Math.max(0, (run.t - c.end) / A.exitSeconds)
  if (exit >= 1) { this.clear(); return }
  const pose = awakeningCutinPose(casting ? 1 - c.cast.t / c.cast.total : 1)
  const x = pose.x + A.slideX * exit, y = pose.y - A.slideY * exit, opacity = pose.opacity * (1 - exit)
  const p = casting ? 1 - c.cast.t / c.cast.total : 1, n = c.chars.length, shake = exit > 0 ? 0 : stampShake(p, n)
  const key = `${x}:${y}:${pose.scale}:${opacity}:${p}`; if (key === this.last) return; this.last = key
  c.art.style.transform = `translate(${x * 100}%,${y * 100}%) scale(${pose.scale})`; c.art.style.opacity = String(opacity)
  c.title.style.opacity = String(1 - exit); c.title.style.transform = shake ? `translate(${shake}px,${-Math.abs(shake) * .4}px)` : ''
  const g = c.warp.getContext('2d'); if (g) drawWarp(g, c.warp.width, c.warp.height, p, WARP_COLOR[this.bg], this.plate, this.low(), 1 - exit)
  c.chars.forEach((el, i) => { const s = stampPose(p, i, n); el.style.opacity = String(s.opacity); el.style.transform = s.scale === 1 ? '' : `scale(${s.scale})`; el.classList.toggle('landed', s.k >= 1) })
 }
 clear() { if (!this.current) return; this.current.art.onerror = null; this.current = null; this.last = ''; this.host.replaceChildren(); this.host.hidden = true }
}
