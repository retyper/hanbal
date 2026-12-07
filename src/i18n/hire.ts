/**
 * 등용 대사 한 줄 — 한국어는 src/realm/data/hire-lines.ts 그대로, 영어 화면이면 hire-en.ts (docs/realm/I18N.md 길 3).
 * 장수 id → 없으면 첫 특성 → 없으면 평범한 한 줄.
 */
import { lang } from './lang.ts'
import { HIRE_BY_TRAIT, HIRE_LINE, HIRE_PLAIN } from '../realm/data/hire-lines.ts'
import { HIRE_BY_TRAIT_EN, HIRE_LINE_EN, HIRE_PLAIN_EN } from './hire-en.ts'

export function hireLine(id: string, trait: string | undefined): string {
  const en = lang() === 'en'
  const byId = en ? HIRE_LINE_EN[id] : HIRE_LINE[id]
  const byTrait = en ? HIRE_BY_TRAIT_EN[trait ?? ''] : HIRE_BY_TRAIT[trait ?? '']
  return byId ?? byTrait ?? (en ? HIRE_PLAIN_EN : HIRE_PLAIN)
}
