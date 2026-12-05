import { HAEBI_RUN as C, P } from '../tune/params.ts'

/** Logical field coordinates never change; backing follows actual contain-content CSS pixels. */
export function fieldPixels(cssWidth: number, cssHeight: number, dpr: number, low = false, limit = 2) {
  const cssScale = Math.min(cssWidth / C.width, cssHeight / C.height)
  const ratio = low ? 1 : Math.min(limit, Math.max(1, Number.isFinite(dpr) ? dpr : 1))
  return { width: Math.max(1, Math.round(C.width * cssScale * ratio)), height: Math.max(1, Math.round(C.height * cssScale * ratio)), ratio }
}
export function fieldTransform(ctx: CanvasRenderingContext2D, zoom = 1, x = 0, y = 0) {
  const sx = (ctx.canvas?.width ?? C.width) / C.width, sy = (ctx.canvas?.height ?? C.height) / C.height
  ctx.setTransform(sx * zoom, 0, 0, sy * zoom, x * sx, y * sy)
}
/** Quantized, capped source pixels: no pre-shrinking a hero to94 before a1.8x camera. */
export const heroCacheHeight = (height: number, density: number, nativeHeight: number) => Math.min(nativeHeight, Math.max(1, Math.ceil(height * density / 16) * 16))
export const wantsHeroHd = (density: number) => density > 1.3
export function raidGraphicsPref() {
  if (typeof window === 'undefined') return 'auto'
  let pref: string | null = new URLSearchParams(location.search).get('gfx')
  try { pref ??= localStorage.getItem('hanbal.realm.gfx') } catch { /* automatic */ }
  return pref === 'low' || pref === 'mid' || pref === 'high' ? pref : 'auto'
}
export function raidLowGraphics(pref = raidGraphicsPref()): boolean {
  if (typeof window === 'undefined') return false
  try { if (document.querySelector('.q-low') || window.parent !== window && window.parent.document.querySelector('.q-low')) return true } catch { /* cross-origin host */ }
  if (pref === 'low') return true
  if (pref === 'mid' || pref === 'high') return false
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return typeof mem === 'number' && mem > 0 && mem <= P.realm.gfxMemLow
}

/** Match the canvas workload to sustained missed frames. One stall or a pause cannot change it. */
export class RaidResolution {
  private scale: 1 | 1.5 | 2 = 2
  private start: number | null = null
  private previous: number | null = null
  private frames = 0
  private late = 0

  get limit() { return this.scale }

  private clear(now: number | null = null) {
    this.start = this.previous = now
    this.frames = this.late = 0
  }

  reset() {
    this.scale = 2
    this.clear()
  }

  sample(now: number, active: boolean): boolean {
    if (!active || this.scale === 1) { this.clear(); return false }
    if (this.start === null || this.previous === null || now - this.previous > 1000) {
      this.clear(now)
      return false
    }
    const elapsed = now - this.previous, span = now - this.start
    this.previous = now
    if (span < 600 || elapsed <= 0) return false
    this.frames++
    if (elapsed > 24) this.late++
    if (span < 1950 || this.frames < 6) return false
    const sustained = this.late * 3 >= this.frames
    this.clear(now)
    if (!sustained) return false
    this.scale = this.scale === 2 ? 1.5 : 1
    return true
  }
}
