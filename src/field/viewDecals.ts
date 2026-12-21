/**
 * 땅 꾸밈 — 장식 데칼(풀 무더기·돌·부러진 창·흩어진 화살)과 화면 가장자리 어둠(비네트).
 * 그리는 쪽 전용: 자리는 전투 씨앗 + 판 크기로 한 번 정해 두고(판 상태를 쓰지 않는다) 프레임마다 다시 만들지 않는다.
 * 그림: public/realm/ui/kit/decals.png (1200×800 · 투명 · 3행 4열 · 자홍 바탕을 tools/out/field-look/key.ts 로 뺀 것).
 * 그림이 아직 안 왔거나 못 받았으면 풀 무더기만 붓 자국 몇 개로 코드가 그린다.
 */
import { P } from '../tune/params.ts'
import { hash2 } from './viewDots.ts'
import type { Rect } from './viewCamera.ts'
import type { VModel } from './viewRead.ts'

/** 데칼 판 (art.base 아래) */
export const DECAL_SHEET = 'ui/kit/decals.png'
/** 전장 땅 타일 (1024 · 이음매 없음 · 2×2 로 깔아 확인함) — 기준 들판(meadow)의 바닥으로 깐다 */
export const GROUND_TILE = 'ui/kit/ground.jpg'
/** 판 안 칸 자리 [x, y, w, h] (1200×800 기준 · 잰 값) · 종류 0 풀 · 1 돌 · 2 바퀴 자국 · 3 부러진 창 · 4 화살 */
const CELLS: readonly (readonly [number, number, number, number, number])[] = [
  [51, 63, 228, 175, 0], [372, 82, 156, 139, 0], [629, 112, 233, 108, 0], [969, 101, 144, 109, 1],
  [99, 350, 126, 86, 1], [395, 364, 82, 64, 1], [596, 282, 264, 220, 2], [902, 292, 268, 210, 2],
  [49, 564, 210, 163, 3], [322, 563, 225, 161, 3], [636, 555, 164, 175, 4], [923, 555, 215, 180, 4],
]
/** 종류마다 그림 폭 (칸) */
const KIND_CELLS = (k: number): number => { const F = P.field; return k === 0 ? F.decalGrassCells : k === 1 ? F.decalStoneCells : k === 2 ? F.decalRutCells : k === 3 ? F.decalSpearCells : F.decalArrowCells }
/** 종류 고르기 몫 (천분율 · 차례대로 풀 · 돌 · 바퀴 자국 · 창 · 화살) */
const KIND_SHARE = [530, 250, 0, 100, 120]
/** 놓을 수 있는 바닥 (0 평지 · 4 높은 터) — 물·막힘 위에는 안 놓는다 */
const OK_GROUND = (c: number): boolean => c === 0 || c === 4

interface Sheet { img: HTMLImageElement; flip: HTMLCanvasElement | null }
let sheet: Sheet | null = null
let tile: HTMLImageElement | null = null

/** 데칼 판과 땅 타일 — 처음 부를 때 받기 시작한다 */
function sheetOf(base: string): Sheet | null {
  if (typeof Image === 'undefined') return null // 그림 없는 곳(시험)
  if (sheet === null) { const img = new Image(); img.decoding = 'async'; img.src = base + DECAL_SHEET; sheet = { img, flip: null } }
  const s = sheet
  if (!(s.img.complete && s.img.naturalWidth > 0)) return null
  if (s.flip === null) {
    // 좌우 뒤집은 판을 한 번 구워 둔다 (프레임마다 save·scale 하지 않게)
    const c = document.createElement('canvas'); c.width = s.img.naturalWidth; c.height = s.img.naturalHeight
    const g = c.getContext('2d')
    if (g !== null) { g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(s.img, 0, 0) }
    s.flip = c
  }
  return s
}
/** 땅 타일 그림 (받기 전이면 null) */
function groundTile(base: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null
  if (tile === null) { tile = new Image(); tile.decoding = 'async'; tile.src = base + GROUND_TILE }
  return tile.complete && tile.naturalWidth > 0 ? tile : null
}
/**
 * 이음매 없는 그림을 화면에 든 만큼 바둑판으로 그린다 (무늬 채우기 대신 · 한 화면에 몇 장) — 겹침 1px 은 확대했을 때 실금이 안 보이게.
 * ox, oy 는 흐르는 물처럼 판을 미는 몫 (판 px)
 */
export function tileGrid(ctx: CanvasRenderingContext2D, img: CanvasImageSource, w: number, h: number, view: Readonly<Rect>, ox: number, oy: number): void {
  const x0 = Math.floor((view.left - ox) / w), x1 = Math.ceil((view.right - ox) / w)
  const y0 = Math.floor((view.top - oy) / h), y1 = Math.ceil((view.bottom - oy) / h)
  for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) ctx.drawImage(img, ox + tx * w, oy + ty * h, w + 1, h + 1)
}
/** 땅 타일을 받는 중인가 (실패했으면 false) */
export const groundTilePending = (): boolean => tile !== null && !tile.complete
/** 땅 타일을 판 칸 tileCells 크기로 깐다 (화면에 든 만큼) — 못 깔았으면 false */
export function drawGroundTile(ctx: CanvasRenderingContext2D, base: string, view: Readonly<Rect>): boolean {
  const t = groundTile(base)
  if (t === null) return false
  // 무늬 채우기(createPattern + fillRect)는 화면 가득 깔 때 프레임을 초당 10장까지 떨어뜨렸다 (12-21 재 봄 · 빼면 60장) — 타일 몇 장을 그냥 그린다
  tileGrid(ctx, t, P.field.groundTileCells * P.field.cellPx, P.field.groundTileCells * P.field.cellPx, view, 0, 0)
  return true
}

/** 정해 둔 데칼 (판 px) — x, y(밑동) · 폭 · 칸 번호 · 뒤집음 */
let laidKey = ''
const laid = { n: 0, x: new Float32Array(96), y: new Float32Array(96), w: new Float32Array(96), cell: new Uint8Array(96), flip: new Uint8Array(96) }
let seed = 7
/** 새 판의 전투 씨앗 (field-main 이 판을 열 때 부른다) */
export function setDecalSeed(s: number): void { if (s !== seed) { seed = s; laidKey = '' } }

function lay(m: VModel): void {
  const key = `${seed}|${m.mapU}|${m.mapW}|${m.season ?? ''}`
  if (key === laidKey) return
  laidKey = key
  const F = P.field, cp = F.cellPx
  const want = Math.max(F.decalMin, Math.min(F.decalMax, Math.round(m.mapU * m.mapW / F.decalCellsPer)))
  let n = 0
  for (let i = 0; n < want && n < laid.x.length && i < want * 4; i++) {
    const h0 = hash2(seed * 131 + 17, i), h1 = hash2(seed * 131 + 29, i), h2 = hash2(seed * 131 + 43, i)
    const u = (h0 % 10000) / 10000 * m.mapU, v = (h1 % 10000) / 10000 * m.mapW
    if (!OK_GROUND(m.cells[Math.floor(u) * m.mapW + Math.floor(v)] ?? 3)) continue
    let pick = h2 % 1000, kind = 0
    while (kind < KIND_SHARE.length - 1 && pick >= KIND_SHARE[kind]!) { pick -= KIND_SHARE[kind]!; kind++ }
    const choices = CELLS.filter(c => c[4] === kind)
    const cell = CELLS.indexOf(choices[(h2 >>> 10) % choices.length]!)
    const jitter = 1 + (((h0 >>> 14) % 1000) / 1000 * 2 - 1) * F.decalJitterPct / 100
    laid.x[n] = u * cp; laid.y[n] = v * cp; laid.w[n] = KIND_CELLS(kind) * cp * jitter; laid.cell[n] = cell; laid.flip[n] = (h1 >>> 20) & 1
    n++
  }
  laid.n = n
}

/** 데칼을 바닥에 그린다 (병사보다 먼저) */
export function drawDecals(ctx: CanvasRenderingContext2D, m: VModel, base: string, view: Readonly<Rect>, zoom: number): void {
  lay(m)
  const s = sheetOf(base)
  ctx.globalAlpha = P.field.decalAlphaPct / 100
  if (s !== null) {
    for (let i = 0; i < laid.n; i++) {
      const c = CELLS[laid.cell[i]!]!, w = laid.w[i]!, h = w * c[3] / c[2], x = laid.x[i]!, y = laid.y[i]!
      if (x + w < view.left || x - w > view.right || y - h > view.bottom || y + h < view.top) continue
      if (laid.flip[i] === 1 && s.flip !== null) ctx.drawImage(s.flip, s.img.naturalWidth - c[0] - c[2], c[1], c[2], c[3], x - w / 2, y - h, w, h)
      else ctx.drawImage(s.img, c[0], c[1], c[2], c[3], x - w / 2, y - h, w, h)
    }
  } else {
    // 그림이 오기 전: 풀 무더기만 붓 자국 몇 개로 (한 경로)
    ctx.beginPath()
    for (let i = 0; i < laid.n; i++) {
      if (CELLS[laid.cell[i]!]![4] !== 0) continue
      const x = laid.x[i]!, y = laid.y[i]!, w = laid.w[i]! * 0.6
      if (x + w < view.left || x - w > view.right || y - w > view.bottom || y + w < view.top) continue
      for (let j = -2; j <= 2; j++) { ctx.moveTo(x + j * w * 0.12, y); ctx.quadraticCurveTo(x + j * w * 0.2, y - w * 0.35, x + j * w * 0.32, y - w * (0.55 - Math.abs(j) * 0.08)) }
    }
    ctx.strokeStyle = '#3d4a22'; ctx.lineWidth = Math.max(1, 1.2 / zoom); ctx.lineCap = 'round'; ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** 화면 가장자리 어둠: 작은 판에 원형 그러데이션을 한 번 구워 두고 화면 크기로 늘려 한 번 그린다 (필터 없음) */
let vig: HTMLCanvasElement | null = null
let vigAlpha = -1
export function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const a = P.field.vignetteAlphaPct / 100
  if (a <= 0 || typeof document === 'undefined') return
  if (vig === null || vigAlpha !== a) {
    vig = document.createElement('canvas'); vig.width = 256; vig.height = 256; vigAlpha = a
    const g = vig.getContext('2d')
    if (g === null) return
    const grad = g.createRadialGradient(128, 128, 70, 128, 128, 182)
    grad.addColorStop(0, 'rgba(8,6,4,0)'); grad.addColorStop(0.55, `rgba(8,6,4,${(a * 0.45).toFixed(3)})`); grad.addColorStop(1, `rgba(8,6,4,${a.toFixed(3)})`)
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256)
  }
  ctx.drawImage(vig, 0, 0, w, h)
}
