/**
 * 부대 깃발 한 장 — 장대 + 천 (코드로 그린다 · 그림 없음). 판 그림(view.ts)과 맵 위 표시(mainFlagMarks.ts)가 같이 쓴다.
 * 크기는 화면 하한(px)과 판 크기 가운데 큰 쪽: 멀리서 봐도 깃이 서 있고, 가까이 가면 병사 키에 맞춰 커진다.
 * 천은 그리기 시계로 sine 물결을 탄다 (판 상태와 상관없다 · 규칙 2). 우리 편 = 네모 천 · 적 = 끝이 갈라진 제비꼬리 (색을 못 가려도 모양으로 읽힌다).
 * 빨간 원·햇살 무늬는 쓰지 않는다.
 */
import { P } from '../tune/params.ts'

const FULL_TURN = 6.2832
/** 천 윗변·아랫변을 나누는 마디 수 (물결이 보일 만큼만) */
const CLOTH_SEG = 4

export interface FlagDims { pole: number; w: number; h: number }
const dims: FlagDims = { pole: 0, w: 0, h: 0 }
/**
 * 깃 크기 (판 px) — worldPole 은 판 기준 장대 길이 · big 은 장수가 이끄는 깃(조금 크다) · scale 은 고른 깃 같은 덧 배율.
 * 돌려주는 값은 같은 객체를 다시 쓴다 (프레임마다 새로 만들지 않는다) — 곧바로 읽어 쓴다.
 */
export function flagDims(zoom: number, worldPole: number, big: boolean, scale = 1): FlagDims {
  const F = P.field, k = (big ? F.heroFlagPermille / 1000 : 1) * scale
  const pole = Math.max(F.flagPolePx / zoom, worldPole)
  dims.pole = pole * k
  dims.w = Math.max(F.flagClothWPx / zoom, pole * F.flagClothWPx / F.flagPolePx) * k
  dims.h = Math.max(F.flagClothHPx / zoom, pole * F.flagClothHPx / F.flagPolePx) * k
  return dims
}

/** 천의 물결 (판 px) — i 번째 마디 (0 = 장대 쪽 · 마디 수 = 끝) */
function wave(i: number, h: number, nowMs: number, phase: number): number {
  const F = P.field
  return h * F.flagWavePermille / 1000 * (i / CLOTH_SEG) * Math.sin(nowMs / F.flagWaveMs * FULL_TURN + phase - i * 1.3)
}

/** 천 한 장을 지금 경로에 더한다 — 장대 꼭대기 (x, top) 에 붙어 오른쪽으로 · swallow 면 제비꼬리 */
export function addCloth(ctx: CanvasRenderingContext2D, x: number, top: number, w: number, h: number, swallow: boolean, nowMs: number, phase: number): void {
  ctx.moveTo(x, top)
  for (let i = 1; i <= CLOTH_SEG; i++) ctx.lineTo(x + w * i / CLOTH_SEG, top + wave(i, h, nowMs, phase))
  const tail = wave(CLOTH_SEG, h, nowMs, phase)
  if (swallow) ctx.lineTo(x + w * 0.66, top + h * 0.5 + tail * 0.8)
  for (let i = CLOTH_SEG; i >= 0; i--) ctx.lineTo(x + w * i / CLOTH_SEG, top + h + wave(i, h, nowMs, phase))
  ctx.closePath()
}

/** 천 가운데의 물결 높이 (천 위에 얹는 무늬가 천을 따라가게) */
export function clothMid(h: number, nowMs: number, phase: number): number { return wave(CLOTH_SEG / 2, h, nowMs, phase) }

/**
 * 깃 하나를 통째로 (장대 · 천 · 테) — 맵 위 표시처럼 깃이 몇 개뿐인 곳에서 쓴다 (판 그림은 편마다 한 경로로 모아 그린다).
 * 반환: 천 오른쪽 위 끝의 x · y (번호를 그 곁에 붙인다)
 */
export function drawFlagAt(ctx: CanvasRenderingContext2D, x: number, y: number, d: FlagDims, swallow: boolean, fill: string, edge: string, nowMs: number, phase: number, zoom: number, sel: boolean, out: { x: number; y: number }): void {
  const top = y - d.pole
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#f4ead0'; ctx.lineWidth = Math.max(1, 1.4 / zoom)
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, top); ctx.stroke()
  ctx.beginPath(); addCloth(ctx, x, top, d.w, d.h, swallow, nowMs, phase)
  if (sel) { ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = Math.max(4, 6 / zoom); ctx.stroke() }
  ctx.fillStyle = fill; ctx.fill()
  ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, 1.4 / zoom); ctx.stroke()
  out.x = x + d.w; out.y = top + wave(CLOTH_SEG, d.h, nowMs, phase)
}
