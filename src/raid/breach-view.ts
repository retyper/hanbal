/**
 * 83-BREACH 목책 돌파 판을 그린다 — 그리기만 (판은 읽기만 한다 · 수치 HAEBI_BREACH.view).
 * 길 양옆 벼랑 · 줄 위 궁수(서기 · 당김 · 쏨 · 쓰러짐) · 막사(성함 · 불탐) · 다음 목표 화살표의 그림.
 * 그림은 Codex 86 (tools/sprite-kit/siege-art.py 로 분홍 바탕을 따서 public/realm/raid/breach-*.png).
 */
import { HAEBI_BREACH as HB, HAEBI_RUN as C } from '../tune/params.ts'
import type { HaebiRun } from './haebi.ts'
import type { Palisade } from './palisade.ts'
import type { Rect } from './wide.ts'

const V = HB.view, A = HB.archer
export const BREACH_ART = { archer: 'raid/breach-archer.png', tent: 'raid/breach-tent.png', burnt: 'raid/breach-tent-burn.png', cliffL: 'raid/breach-cliff-l.png', cliffR: 'raid/breach-cliff-r.png' } as const
export const BREACH_PATHS = Object.values(BREACH_ART)
type Images = Map<string, HTMLImageElement>

/** 땅 차례 — 길 양옆 벼랑(세로로 cliffStep 마다 · 바깥으로 cliffInset 만큼 걸치게) · 불탄 막사 (몸들이 그 위를 걷는다) */
export function drawBreachGround(ctx: CanvasRenderingContext2D, images: Images, s: HaebiRun, view: Readonly<Rect>) {
  const w = s.wide?.world, B = s.breach
  if (!w || !B) return
  const L = images.get(BREACH_ART.cliffL), R = images.get(BREACH_ART.cliffR), a = ctx.globalAlpha
  ctx.globalAlpha = a * V.cliffAlpha
  for (const [img, x] of [[L, w.left - V.cliffInset], [R, w.right + V.cliffInset - V.cliffWidth]] as const) {
    if (!img) continue
    const h = img.height * V.cliffWidth / img.width
    if (x > view.right || x + V.cliffWidth < view.left) continue
    for (let y = Math.floor((view.top - h) / V.cliffStep) * V.cliffStep; y < view.bottom; y += V.cliffStep) ctx.drawImage(img, x, y, V.cliffWidth, h)
  }
  ctx.globalAlpha = a
  const burnt = images.get(BREACH_ART.burnt)
  if (burnt) for (const t of B.tents) if (t.burntAt !== undefined) {
    const dw = V.tentWidth * V.burntScale, dh = burnt.height * dw / burnt.width
    ctx.drawImage(burnt, t.x - dw / 2, t.y + V.tentFoot - dh, dw, dh)
  }
}

/** 막사 하나 (판의 적 하나 · 걷지 않는다) — 맞으면 번쩍 · 깎이면 체력 막대 */
export function drawTent(ctx: CanvasRenderingContext2D, images: Images, e: { x: number; y: number; hp: number; max: number; flash: number }) {
  const img = images.get(BREACH_ART.tent); if (!img) return
  const dw = V.tentWidth, dh = img.height * dw / img.width, left = e.x - dw / 2, top = e.y + V.tentFoot - dh
  ctx.drawImage(img, left, top, dw, dh)
  if (e.flash > 0) { const op = ctx.globalCompositeOperation, a = ctx.globalAlpha; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * C.flashAdd * Math.min(1, e.flash * V.flashK); ctx.drawImage(img, left, top, dw, dh); ctx.globalCompositeOperation = op; ctx.globalAlpha = a }
  if (e.hp < e.max) {
    const bw = dw * V.barWidth, by = top - V.barLift
    ctx.fillStyle = '#111c'; ctx.fillRect(e.x - bw / 2, by, bw, V.barHeight)
    ctx.fillStyle = '#ef9873'; ctx.fillRect(e.x - bw / 2, by, bw * Math.max(0, e.hp) / e.max, V.barHeight)
  }
}

/**
 * 한 줄의 궁수 — 말뚝 뒤에 서서 상반신만 보인다(목책 마디보다 먼저 그린다). 장수 쪽을 본다.
 * 막 쏜 때 쏨 · 쏠 때가 가깝고 장수가 사정 안이면 당김 · 아니면 서기 · 마디가 부서지거나 큰 문이 부서지면 쓰러지며 archerFall 초에 사라진다.
 */
export function drawLineArchers(ctx: CanvasRenderingContext2D, images: Images, s: HaebiRun, L: Palisade) {
  const img = images.get(BREACH_ART.archer); if (!img || !s.breach) return
  const fw = img.width / 4, fh = img.height, h = V.archerHeight, w = fw * h / fh, ay = L.y - A.lift
  for (const p of L.pieces) {
    if (p.archer === undefined) continue
    const down = p.hp <= 0 ? p.brokenAt : L.gateBrokenAt
    let frame = 0, alpha = 1
    if (down !== undefined) { const k = (s.t - down) / V.archerFall; if (k >= 1 || k < 0) continue; frame = 3; alpha = 1 - k }
    else if (p.archer > A.every - V.shootShow) frame = 2
    else if (p.archer < V.drawShow && Math.hypot(s.x - (p.x0 + p.x1) / 2, s.y - ay) <= A.range) frame = 1
    const cx = (p.x0 + p.x1) / 2, feet = ay + h * V.archerChest, flip = s.x < cx
    const a = ctx.globalAlpha
    ctx.globalAlpha = a * alpha
    if (flip) { ctx.save(); ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.drawImage(img, frame * fw, 0, fw, fh, -w / 2, feet - h, w, h); ctx.restore() }
    else ctx.drawImage(img, frame * fw, 0, fw, fh, cx - w / 2, feet - h, w, h)
    ctx.globalAlpha = a
  }
}
