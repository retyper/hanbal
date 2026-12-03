/** 전장 군기의 화면 크기 하한. 그림은 view.ts에서 나라별 원화를 찍는다. */
import { P } from '../tune/params.ts'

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
