/**
 * 각성 기술 컷신의 배경 (형 12-15 「각성에서는 더 애니메이션 있어서 차자자자자 하고 원근감 약간 가지고 이펙트 날아가듯 흘러가는 게 있어야」).
 * 장수 뒤 한 점(소실점)에서 무기 결 빛의 줄기와 불티가 화면 밖으로 날아온다 — 가까워질수록 빨라지고 굵어진다(원근).
 * 바탕은 비각성 띠와 같은 결 그림(fx/skill/bg/<결>.webp)을 같은 점으로 천천히 당겨 온다. 캔버스 한 장에 그린다(폰: 넓은 CSS transform·filter 애니를 안 쓴다).
 * 시계는 시전 진행도 p(0~1)뿐 — 멈춤·숨은 탭·히트스톱에서 같은 그림. 숫자는 src/tune/params.ts HAEBI_AWAKEN_WARP.
 */
import { HAEBI_AWAKEN_WARP as W } from '../tune/params.ts'

const hash = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

/** 줄기 i 가 진행도 p 에서 어디 있나 — z 0(소실점)~1(화면 밖) · 순수 셈 (시험이 잰다) */
export function warpStreak(i: number, p: number) {
  const speed = .6 + .8 * hash(i, 2), z = (hash(i, 3) + p * W.loops * speed) % 1
  return { angle: hash(i, 1) * Math.PI * 2, z, reach: z ** W.accel }
}

export function drawWarp(ctx: CanvasRenderingContext2D, w: number, h: number, p: number, color: string, plate: HTMLImageElement | null, low: boolean, fade = 1) {
  ctx.clearRect(0, 0, w, h)
  const vx = w * W.vanishX, vy = h * W.vanishY, far = Math.hypot(Math.max(vx, w - vx), Math.max(vy, h - vy))
  ctx.save(); ctx.globalAlpha = fade
  // 바탕: 결 그림을 소실점으로 당겨 온다
  ctx.fillStyle = '#07090c'; ctx.fillRect(0, 0, w, h)
  if (plate && plate.complete && plate.naturalWidth > 0) {
    const s = Math.max(w / plate.naturalWidth, h / plate.naturalHeight) * (1 + W.bgZoom * p)
    ctx.globalAlpha = fade * W.bgAlpha
    ctx.drawImage(plate, vx - plate.naturalWidth * s * W.vanishX, vy - plate.naturalHeight * s * .5, plate.naturalWidth * s, plate.naturalHeight * s)
  }
  const dark = ctx.createRadialGradient(vx, vy, far * .15, vx, vy, far)
  dark.addColorStop(0, 'rgba(0,0,0,0)'); dark.addColorStop(1, 'rgba(0,0,0,.72)')
  ctx.globalAlpha = fade; ctx.fillStyle = dark; ctx.fillRect(0, 0, w, h)
  // 빛 줄기: 멀면 가늘고 짧게, 가까우면 굵고 길게
  ctx.lineCap = 'round'
  const n = low ? W.lowStreaks : W.streaks
  for (let i = 0; i < n; i++) {
    const { angle, z, reach } = warpStreak(i, p), r = far * reach, len = r * W.trail + 4
    if (r < far * .04) continue
    const c = Math.cos(angle), sn = Math.sin(angle)
    ctx.globalAlpha = fade * Math.min(1, z * 4) * (.35 + .65 * z)
    ctx.strokeStyle = color; ctx.lineWidth = 1 + W.width * z
    ctx.beginPath(); ctx.moveTo(vx + c * (r - len), vy + sn * (r - len)); ctx.lineTo(vx + c * r, vy + sn * r); ctx.stroke()
    if (z > .55) { ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = Math.max(1, W.width * z * .35); ctx.beginPath(); ctx.moveTo(vx + c * (r - len * .5), vy + sn * (r - len * .5)); ctx.lineTo(vx + c * r, vy + sn * r); ctx.stroke() }
  }
  // 불티: 네모난 도트가 흘러온다 (낱낱이)
  const sparks = low ? Math.round(W.sparks / 3) : W.sparks
  ctx.fillStyle = color
  for (let i = 0; i < sparks; i++) {
    const { angle, z, reach } = warpStreak(i + 1000, p * .7), r = far * reach, size = 1 + W.spark * z
    ctx.globalAlpha = fade * Math.min(1, z * 3)
    ctx.fillRect(Math.round(vx + Math.cos(angle) * r - size / 2), Math.round(vy + Math.sin(angle) * r - size / 2), Math.round(size), Math.round(size))
  }
  ctx.restore()
}
