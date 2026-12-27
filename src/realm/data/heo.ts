/**
 * 허황옥 — 『삼국유사』 가락국기의 왕비. 아유타국에서 붉은 돛 배로 온다 (4장 구지봉 · events 의 「붉은 돛」 카드).
 * 첫해 여름: 사서로는 수로왕 7년, 장의 짧은 때에 맞춰 앞당겼다. 맞아들이면 우리 사람이 된다.
 * 장의 판(regions/gujibong)·사건(events)·영웅전(dex)이 함께 읽으므로 아무것도 들여오지 않는 파일에 둔다
 */
import type { Hero } from '../types.ts'

export const HEO_HWANGOK: Hero = {
  id: 'gj-heo', name: '허황옥', faction: 'garak', look: 'w', mu: 3, tong: 5, ryak: 8, chi: 9, deok: 9, uiri: 10, traits: ['trader'],
  status: 'free', captor: null, at: null, post: null,
}
