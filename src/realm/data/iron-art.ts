/**
 * 무장에 따른 병졸 그림 고르기 — 전장 · 지도 · 카드 전투 · 군대 판이 모두 이 파일 하나로 고른다 (형 12-25 「에셋도 별도로 · 철제 강화한 병졸들은」).
 * 철갑(온 쇠)을 입은 사람이 가장 많은 병종은 철갑 그림(iron-<병종>)을 쓴다. 칸 차례·크기는 본 병종과 같다. 그림이 없는 병종은 본 그림 그대로.
 * 굽는 법: tools/sprite-kit/iron-soldiers.py · map-soldiers.py
 */
import { TIERS, kitOf } from '../kit.ts'
import type { Equip, Kit, UnitKind } from '../battle.ts'

/** 철갑 그림이 있는 병종 */
export const IRON_ART: ReadonlySet<string> = new Set(['spear', 'shield', 'axe', 'bow', 'horse', 'slinger', 'scout', 'firebow', 'crossbow', 'pike', 'marine'])
/** 철갑으로 보이는 단계 (고리칼은 철갑 위의 정예) */
const CLAD: ReadonlySet<Equip> = new Set(['iron', 'ringSword'])

/** 이 병종이 철갑을 입었나 — 가장 많은 사람이 든 단계로 (같으면 좋은 쪽) */
export function ironClad(a: { mix: Partial<Record<UnitKind, number>>; equip: Equip; kit?: Kit }, kind: UnitKind): boolean {
  const t = kitOf(a)[kind]
  if (t === undefined) return false
  let best: Equip | null = null
  for (const e of TIERS) if ((t[e] ?? 0) > 0 && (best === null || (t[e] ?? 0) >= (t[best] ?? 0))) best = e
  return best !== null && CLAD.has(best)
}

/** 병종의 그림 이름 */
export const soldierArt = (kind: string, iron: boolean): string => (iron && IRON_ART.has(kind) ? `iron-${kind}` : kind)
/** 그림 이름 → 본 병종 (크기 표 · 옛 그림으로 되돌아갈 때) */
export const plainKind = (art: string): string => art.replace(/^iron-/, '')
