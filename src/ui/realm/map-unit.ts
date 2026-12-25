import { genArtOf, generalSprite, SOL_ANIM2, SOL_ANIM_AR } from '../../realm/data/art.ts'
import type { Hero } from '../../realm/types.ts'
import type { UnitKind } from '../../realm/battle.ts'
import { ironClad, soldierArt } from '../../realm/data/iron-art.ts'
import type { Army } from '../../realm/types.ts'

/** 새 그림으로 구운 병종 (tools/sprite-kit/map-soldiers.py · realm/map-units) — 나머지(투석기)는 옛 띠 */
const FIELD_ART: ReadonlySet<string> = new Set(['spear', 'shield', 'bow', 'horse', 'crossbow', 'pike', 'axe', 'militia', 'marine', 'slinger', 'scout', 'firebow'])

/** One visible unit per army. `mine` — 우리 군대는 파란 옷, 남은 삼베 옷. Callers supply a hero only when intelligence permits it. `army` — 병종을 아는 군대만 넘긴다(철갑을 입었으면 철갑 그림). */
export function mapSquad(kinds: readonly UnitKind[], hero: Hero | undefined, art: string, mine: boolean, army?: Army) {
  if (hero) {
    const a = genArtOf(generalSprite(hero))
    return [{ src: `${art}${a.file}`, ar: .8, r: a.ar / .8, general: true }]
  }
  const kind = kinds[0] ?? 'spear', key = kind === 'boat' ? 'marine' : kind
  const ar = SOL_ANIM_AR[key] ?? 1, wide = SOL_ANIM2[key]
  return [wide !== undefined ? { src: FIELD_ART.has(key) ? `${art}map-units/${soldierArt(key, army !== undefined && ironClad(army, kind))}${mine ? '' : '-foe'}.png` : `${art}anim2/${key}.png`, ar, r: wide / ar }
    : { src: `${art}anim/${key}.png`, ar }]
}
