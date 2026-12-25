/**
 * 내용 데이터(장 · 나라 소개 · 사건 카드 머리 …)의 영어 — 한국어 글은 데이터 파일(src/realm/data)에 그대로 두고,
 * 영어 화면에서만 이 표의 글을 낸다. 없으면 한국어가 나간다. 키는 `무엇.id.칸` (ch.brothers.name).
 * ko.ts 처럼 한국어를 두 곳에 적지 않으려고 따로 둔다(데이터 글을 고쳐도 한국어 화면은 늘 데이터 그대로).
 * 낱말은 docs/realm/I18N-GLOSSARY.md · 긴 줄표 금지 (tests/i18n.test.ts).
 */
import { lang } from './lang.ts'
import { CONTENT_EN as BASE_EN } from './content-en.ts'
import { CARDS_EN } from './cards-en.ts'
import { CUSTOMS_EN } from './customs-en.ts'
import { RELICS_EN } from './relics-en.ts'
import { NATIONS_EN } from './nations-en.ts'

/** 내용 영어 한 표 — 첫 30분 길(content-en) + 사건 카드(cards-en) + 풍습(customs-en) + 유물(relics-en) · 12-24 */
const CONTENT_EN: Readonly<Record<string, string>> = { ...BASE_EN, ...CARDS_EN, ...CUSTOMS_EN, ...RELICS_EN, ...NATIONS_EN }

/** 영어 화면이면 표의 글, 아니면(또는 없으면) 한국어 글 그대로 */
export function tc(key: string, ko: string): string {
  return lang() === 'en' ? (CONTENT_EN[key] ?? ko) : ko
}

/** 데이터 한 덩이의 글 칸들을 말에 맞게 읽히게 — 같은 모양의 새 객체(칸은 getter) */
export function localized<T extends object>(o: T, prefix: string, fields: readonly (keyof T & string)[]): T {
  const c = { ...o }
  for (const f of fields) {
    const ko = o[f]
    if (typeof ko !== 'string') continue
    Object.defineProperty(c, f, { get: () => tc(`${prefix}.${f}`, ko), enumerable: true })
  }
  return c
}

export { CONTENT_EN }
