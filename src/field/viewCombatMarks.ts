import { P } from '../tune/params.ts'
import type { Rect, Viewport } from './viewCamera.ts'

const coarseInput = globalThis.matchMedia?.('(pointer: coarse)')

/** 전장의 작은 터치 화면에서만 숫자와 상성 표지에 같은 자리를 내어 준다. */
export function compactCombatMarks(vp: Viewport, coarse = coarseInput?.matches ?? false): boolean {
  return coarse && vp.h <= P.field.compactMarksHeightPx
}

const occupied: Rect[] = []
export function resetCombatMarkSpace(): void { occupied.length = 0 }

/** 같은 장에서 피해·사기·상성 표지가 겹칠 때 나중 표지는 덜어 낸다. 모두 판 좌표. */
export function reserveCombatMark(box: Rect, view: Rect, zoom: number): boolean {
  if (box.left < view.left || box.right > view.right || box.top < view.top || box.bottom > view.bottom) return false
  const gap = P.field.compactMarksGapPx / zoom
  if (occupied.some(other => box.left < other.right + gap && box.right > other.left - gap && box.top < other.bottom + gap && box.bottom > other.top - gap)) return false
  occupied.push(box)
  return true
}
