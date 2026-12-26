/**
 * 활쏘기 겨루기 — 그리기. 활터 장면(render/scene.ts)에 갈고리로 끼운다 (막기 판 pirate/draw.ts 와 같은 길).
 *
 *  - 배경 한 장이 하늘부터 땅까지 깔린다: 비류수 언덕(biryu) · 잔치 마당(feast). 그림의 땅 줄을 궁수가 딛는 땅에 맞춘다
 *  - 과녁: 짚 과녁(static) · 매달린 사슴 판(moving) · 옥가락지(aerial). 매달린 둘은 나무 틀의 가로대에서 새끼줄로 늘어진다
 *
 * render 다 — 판(World)을 **읽기만** 한다 (A1). 그림이 아직 없으면 false 를 돌려 활터 그림이 선다.
 */
import { P } from '../tune/params.ts'
import { worldToScreenX, worldToScreenY, type Camera } from '../render/camera.ts'
import type { SceneHooks } from '../render/scene.ts'
import type { Target, World } from '../sim/types.ts'

const BASE = (import.meta.env?.BASE_URL ?? '/') + 'realm/'
const imgs = new Map<string, HTMLImageElement>()
function img(path: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null
  let im = imgs.get(path)
  if (im === undefined) {
    im = new Image()
    im.src = BASE + path
    imgs.set(path, im)
  }
  return im.complete && im.naturalWidth > 0 ? im : null
}

/** 그림 한 장 한 장의 좌표 — 손맛 노브가 아니다 (render/foeart.ts 머리말과 같은 규칙) */
const ART = {
  /** 배경 그림에서 사람이 딛고 서는 줄 (0~1) — 땅이 시작되는 줄(0.56)보다 아래라 풀밭·마당 한가운데 선다. 잔치 마당은 모닥불이 등 뒤로 물러나게 더 아래 */
  biryu: { file: 'contest/biryu.jpg', groundV: 0.66 },
  feast: { file: 'contest/feast.jpg', groundV: 0.7 },
  /** 과녁 — 그림 안에서 과녁 한가운데(u, v)와 반지름(그림 높이에 대한 몫) */
  straw: { file: 'contest/straw.png', u: 0.496, v: 0.31, r: 0.29 },
  deer: { file: 'contest/deer.png', u: 0.5, v: 0.56, r: 0.46 },
  ring: { file: 'contest/ring.png', u: 0.5, v: 0.694, r: 0.27 },
  /** 과녁을 거는 틀 — 가로대의 가운데 높이 (0~1 · 위에서) */
  low: { file: 'contest/hang-low.png', beamV: 0.082 },
  high: { file: 'contest/hang-high.png', beamV: 0.06 },
} as const
export type ContestScene = 'biryu' | 'feast'
/** 화면에 쓰는 그림 — 첫 카드가 뜬 동안 미리 받는다 */
export const contestFiles = (scene: ContestScene): string[] => [ART[scene].file, ART.straw.file, ART.deer.file, ART.ring.file, ART.low.file, ART.high.file].map((f) => BASE + f)

const LOOK = {
  shadow: 'rgba(12, 10, 6, 0.34)',
  rope: '#7a5c34', ropeLight: '#d8b988', cord: '#7d1a1e', cordLight: '#c8403f',
  /** 옥가락지 뒤의 옅은 빛 — 작은 가락지가 갈대와 강물에 묻히지 않게 (반지름은 가락지의 몇 배) */
  halo: 'rgba(255, 250, 226, 0.78)', haloOut: 'rgba(255, 250, 226, 0)', haloR: 2.3,
  /** 매단 줄의 굵기 (m) */
  ropeM: 0.055,
  /** 위아래로 살짝 눌러 글자와 점선이 읽히게 */
  topDim: 'rgba(8, 7, 6, 0.42)', footDim: 'rgba(12, 9, 6, 0.5)',
} as const

/** 그림을 화면에 — 땅 줄(v)을 궁수가 딛는 땅에 맞추고 빈 데 없이 덮는다 */
function cover(cam: Camera, im: HTMLImageElement, v: number): { x: number; y: number; w: number; h: number } {
  const gy = worldToScreenY(cam, 0), iw = im.naturalWidth, ih = im.naturalHeight
  const s = Math.max(cam.w / iw, gy / (v * ih), (cam.h - gy) / ((1 - v) * ih))
  return { x: (cam.w - iw * s) / 2, y: gy - v * ih * s, w: iw * s, h: ih * s }
}

const MARGIN = 24
let bg: HTMLCanvasElement | null = null
let bgKey = ''
/** 배경을 한 번만 굽는다 — 화면 크기 · 확대 · 자리가 바뀔 때만 다시 */
function bake(cam: Camera, scene: ContestScene, im: HTMLImageElement): HTMLCanvasElement | null {
  const key = [scene, cam.w, cam.h, cam.dpr, Math.round(cam.scale * 100), Math.round(cam.x * 100), Math.round(cam.y * 100)].join(',')
  if (bg !== null && key === bgKey) return bg
  const c = bg ?? document.createElement('canvas')
  c.width = Math.round((cam.w + MARGIN * 2) * cam.dpr)
  c.height = Math.round((cam.h + MARGIN * 2) * cam.dpr)
  const g = c.getContext('2d')
  if (g === null) return null
  g.setTransform(cam.dpr, 0, 0, cam.dpr, MARGIN * cam.dpr, MARGIN * cam.dpr)
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  const q = cover({ ...cam, shakeX: 0, shakeY: 0 }, im, ART[scene].groundV)
  g.drawImage(im, q.x - MARGIN, q.y - MARGIN * (q.h / q.w), q.w + MARGIN * 2, q.h + MARGIN * 2 * (q.h / q.w))
  const top = g.createLinearGradient(0, -MARGIN, 0, cam.h * 0.3)
  top.addColorStop(0, LOOK.topDim)
  top.addColorStop(1, 'rgba(8, 7, 6, 0)')
  g.fillStyle = top
  g.fillRect(-MARGIN, -MARGIN, cam.w + MARGIN * 2, cam.h * 0.3 + MARGIN)
  const gy = worldToScreenY({ ...cam, shakeX: 0, shakeY: 0 }, 0), foot = gy + (cam.h - gy) * 0.35
  const low = g.createLinearGradient(0, foot, 0, cam.h + MARGIN)
  low.addColorStop(0, 'rgba(12, 9, 6, 0)')
  low.addColorStop(1, LOOK.footDim)
  g.fillStyle = low
  g.fillRect(-MARGIN, foot, cam.w + MARGIN * 2, cam.h + MARGIN - foot)
  bg = c
  bgKey = key
  return c
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
}
function shadowAt(ctx: CanvasRenderingContext2D, x: number, gy: number, halfW: number): void {
  ctx.fillStyle = LOOK.shadow
  ellipse(ctx, x, gy + 1, halfW, Math.max(2, halfW * 0.2))
  ctx.fill()
}
function rope(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, dark: string = LOOK.rope, light: string = LOOK.ropeLight): void {
  if (y1 <= y0) return
  ctx.lineCap = 'butt'
  ctx.strokeStyle = dark
  ctx.lineWidth = Math.max(2, w)
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
  ctx.strokeStyle = light
  ctx.lineWidth = Math.max(1, w * 0.4)
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
}

/** 매다는 틀의 가로대 높이 (m) — 과녁이 가장 높이 올라간 자리보다 위 */
export function beamY(t: Pick<Target, 'kind' | 'r'>, topM: number): number {
  return topM + t.r + P.realm.contestHangM
}
/** 이 과녁이 가장 높이 올라가는 한가운데 (m) */
const topOf = (t: Target): number => (t.kind === 'moving' ? P.realm.contestSwingY + P.realm.contestSwingAmp : t.baseY)

/** 과녁 그림 한 장 — 한가운데를 (x, y) 에, 반지름을 r 에 맞춘다 */
function put(ctx: CanvasRenderingContext2D, a: { file: string; u: number; v: number; r: number }, x: number, y: number, rx: number, ry: number): boolean {
  const im = img(a.file)
  if (im === null) return false
  const hPx = ry / a.r, wPx = (rx / a.r) * (im.naturalWidth / im.naturalHeight)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(im, x - wPx * a.u, y - hPx * a.v, wPx, hPx)
  return true
}

export function contestHooks(scene: ContestScene): SceneHooks {
  return {
    noThreat: true,
    ownStand: true,
    get ownGround(): boolean { return img(ART[scene].file) !== null },
    backdrop(ctx, cam): boolean {
      const im = img(ART[scene].file)
      if (im === null) return false
      const c = bake(cam, scene, im)
      if (c === null) return false
      ctx.drawImage(c, cam.shakeX - MARGIN, cam.shakeY - MARGIN, cam.w + MARGIN * 2, cam.h + MARGIN * 2)
      return true
    },
    ground(ctx, cam, w): void {
      const gy = worldToScreenY(cam, 0)
      shadowAt(ctx, worldToScreenX(cam, w.archer.x), gy, 0.5 * cam.scale)
      // 거는 틀은 과녁이 맞아 사라진 뒤에도 서 있다
      for (const t of w.targets) if (t.kind === 'moving' || t.kind === 'aerial') hang(ctx, cam, w, t, gy)
    },
    target(ctx, cam, _w, t, x, y, rx, ry): boolean {
      if (t.kind === 'static') {
        const im = img(ART.straw.file)
        if (im === null) return false
        // 받침까지 그림에 있다 — 과녁 한가운데와 땅 사이가 그림보다 길면 아래만 늘인다
        const a = ART.straw, h0 = ry / a.r, feet = worldToScreenY(cam, 0) - y, below = h0 * (1 - a.v)
        const wPx = (rx / a.r) * (im.naturalWidth / im.naturalHeight)
        shadowAt(ctx, x, worldToScreenY(cam, 0), wPx * 0.34)
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        const cut = Math.round(im.naturalHeight * (a.v + a.r)), upH = h0 * (a.v + a.r)
        ctx.drawImage(im, 0, 0, im.naturalWidth, cut, x - wPx * a.u, y - h0 * a.v, wPx, upH)
        ctx.drawImage(im, 0, cut, im.naturalWidth, im.naturalHeight - cut, x - wPx * a.u, y - h0 * a.v + upH - 0.5, wPx, Math.max(2, feet - h0 * a.r + 1))
        return below > 0
      }
      if (t.kind === 'moving') return put(ctx, ART.deer, x, y, rx, ry)
      if (t.kind === 'aerial') {
        const g = ctx.createRadialGradient(x, y, ry * 0.3, x, y, ry * LOOK.haloR)
        g.addColorStop(0, LOOK.halo)
        g.addColorStop(1, LOOK.haloOut)
        ctx.fillStyle = g
        ellipse(ctx, x, y, ry * LOOK.haloR, ry * LOOK.haloR)
        ctx.fill()
        return put(ctx, ART.ring, x, y, rx, ry)
      }
      return false
    },
  }
}

/** 틀 하나와 거기 매인 새끼줄 — 줄은 살아 있는 과녁의 꼭대기까지 */
function hang(ctx: CanvasRenderingContext2D, cam: Camera, _w: World, t: Target, gy: number): void {
  const a = t.kind === 'moving' ? ART.low : ART.high
  const im = img(a.file)
  if (im === null) return
  const x = worldToScreenX(cam, t.baseX), by = worldToScreenY(cam, beamY(t, topOf(t)))
  const h = (gy - by) / (1 - a.beamV), wPx = h * (im.naturalWidth / im.naturalHeight)
  shadowAt(ctx, x, gy, wPx * 0.5)
  if (t.alive && !t.falling) {
    const tx = worldToScreenX(cam, t.x), r = t.r * cam.scale, ty = worldToScreenY(cam, t.y) - r * 0.9, rw = LOOK.ropeM * cam.scale
    if (t.kind === 'moving') { rope(ctx, x - r * 0.76, by, tx - r * 0.76, ty, rw); rope(ctx, x + r * 0.76, by, tx + r * 0.76, ty, rw) }
    else rope(ctx, x, by, tx, ty, rw * 0.7, LOOK.cord, LOOK.cordLight)
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(im, x - wPx / 2, gy - h + h * 0.01, wPx, h)
}
