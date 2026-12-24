/**
 * 군대 편성 셈 (docs/realm/battle-study/62-army-formation.md · 시험판만) — 순수 함수. 판(sim)은 여기서 나온 SideFormation 만 읽는다.
 * 자리 넷(방패 · 창 · 활 · 기병 · 이 차례로 한 줄)에 장수를 하나씩 끼운다.
 *  - 끼운 자리의 병종이 %로 세진다: 방패 받는 피해 − · 창 주는 피해 + · 활 주는 피해 + · 기병 이동 속도 +.
 *    제 결(잘 맡는 병종)의 자리면 세기 그대로, 다른 자리면 formOffKindPermille 몫.
 *  - 같은 결의 장수 둘이 이웃한 자리에 앉으면 그 결의 시너지가 열린다 (외울 이름 없음 · 규칙 넷).
 */
import { P } from '../tune/params.ts'
import type { SideFormation } from './types.ts'

export type FormKind = 'shield' | 'spear' | 'bow' | 'horse'
/** 자리 차례 = 이웃 차례 (0 방패 · 1 창 · 2 활 · 3 기병) */
export const FORM_KINDS: readonly FormKind[] = ['shield', 'spear', 'bow', 'horse']
export const FORM_SLOTS = FORM_KINDS.length
/** 시너지가 열리는 같은 결 장수 수 */
export const FORM_NEED = 2
/** 결마다 열리는 SideFormation 의 칸 */
const OPEN_FLAG = { shield: 'wall', spear: 'brace', bow: 'slow', horse: 'again' } as const satisfies Record<FormKind, keyof SideFormation>

/** 편성에 끼울 장수 — kind 잘 맡는 병종(결) · pow 세기(%) · bust 둥근 초상 파일 (public/ 아래 · 이름을 통째로 적는다) */
export interface FormHero { readonly id: string; readonly kind: FormKind; readonly pow: number; readonly bust: string }
/**
 * 시험판의 장수 열둘 (결마다 셋 · 세기 12 · 10 · 8). 본편 장수에서 골랐고 결은 무기에서 왔다 (src/duel/cast-roster.ts · representative-roster.ts):
 * 검 → 방패(칼과 방패) · 창 → 창 · 활 → 활 · 말을 모는 채찍·부여 말 임자 → 기병.
 */
export const FORM_HEROES: readonly FormHero[] = [
  { id: 'gj-suro', kind: 'shield', pow: 12, bust: 'realm/bust/g-96-garak-suro.jpg' },
  { id: 'mh-onjo', kind: 'shield', pow: 10, bust: 'realm/bust/g-71-baekje-onjo.jpg' },
  { id: 'anya-1', kind: 'shield', pow: 8, bust: 'realm/bust/w-04-gaya-swordswoman.jpg' },
  { id: 'jm-oi', kind: 'spear', pow: 12, bust: 'realm/bust/g-16-goguryeo-gaema-commander.jpg' },
  { id: 'us-ruler', kind: 'spear', pow: 10, bust: 'realm/bust/w-63-us-haesol.jpg' },
  { id: 'gwanna-2', kind: 'spear', pow: 8, bust: 'realm/bust/w-42-gwanna-soenun.jpg' },
  { id: 'jm-jumong', kind: 'bow', pow: 12, bust: 'realm/bust/g-64-jumong.jpg' },
  { id: 'goguryeo-2', kind: 'bow', pow: 10, bust: 'realm/bust/w-65-goguryeo-hwalmi.jpg' },
  { id: 'saro-2', kind: 'bow', pow: 8, bust: 'realm/bust/w-66-saro-noeul.jpg' },
  { id: 'sabeol-1', kind: 'horse', pow: 12, bust: 'realm/bust/w-77-sabeol-malgalgi.jpg' },
  { id: 'dm-buyeo-1', kind: 'horse', pow: 10, bust: 'realm/bust/g-10-buyeo-horse-lord.jpg' },
  { id: 'maga-1', kind: 'horse', pow: 8, bust: 'realm/bust/g-44-maga-malgup.jpg' },
]

/** 자리 넷에 끼운 장수 id (빈 자리는 null) */
export type FormPick = readonly (string | null)[]
export const FORM_EMPTY: FormPick = [null, null, null, null]

export interface FormResult {
  /** 판에 넘길 값 — 아무도 안 끼웠으면 null (= 옛 판 그대로) */
  formation: SideFormation | null
  /** 자리마다 오르는 값 (% · 빈 자리 0) */
  pct: number[]
  /** 자리에 앉은 장수 (빈 자리 · 모르는 id · 두 번 끼운 id 는 null) */
  seats: (FormHero | null)[]
  /** 결마다 앉은 장수 수 (「기병 1/2」) */
  count: Record<FormKind, number>
  /** 열린 시너지의 결 (자리 차례) */
  open: FormKind[]
  /** 이어진 자리 쌍 [왼 자리, 오른 자리] — 빛줄이 흐르는 곳 */
  links: [number, number][]
}

const SCALE: Readonly<Record<FormKind, () => number>> = {
  shield: () => P.field.formShieldPermille, spear: () => P.field.formSpearPermille, bow: () => P.field.formBowPermille, horse: () => P.field.formHorsePermille,
}
const MILLI = 1000
const mul = (a: number, permille: number): number => Math.trunc(a * permille / MILLI)

/** 자리 slot 에 장수 h 를 끼우면 오르는 값 (%) */
export function formPct(slot: number, h: FormHero): number {
  const kind = FORM_KINDS[slot]!
  const own = h.kind === kind ? h.pow : mul(h.pow, P.field.formOffKindPermille)
  return Math.max(0, Math.min(P.field.formPctMax, mul(own, SCALE[kind]())))
}

export function formationOf(pick: FormPick, heroes: readonly FormHero[] = FORM_HEROES): FormResult {
  const used = new Set<string>()
  const seats: (FormHero | null)[] = FORM_KINDS.map((_, i) => {
    const id = pick[i] ?? null, h = id === null || used.has(id) ? undefined : heroes.find(x => x.id === id)
    if (h === undefined) return null
    used.add(h.id)
    return h
  })
  const pct = seats.map((h, i) => h === null ? 0 : formPct(i, h))
  const count: Record<FormKind, number> = { shield: 0, spear: 0, bow: 0, horse: 0 }
  for (const h of seats) if (h !== null) count[h.kind]++
  const links: [number, number][] = []
  for (let i = 0; i + 1 < FORM_SLOTS; i++) if (seats[i] !== null && seats[i]!.kind === seats[i + 1]?.kind) links.push([i, i + 1])
  const open = FORM_KINDS.filter(k => links.some(([a]) => seats[a]!.kind === k))
  if (seats.every(h => h === null)) return { formation: null, pct, seats, count, open, links }
  const formation: SideFormation = {
    shieldTaken: MILLI - pct[0]! * 10, spearDeal: MILLI + pct[1]! * 10, bowDeal: MILLI + pct[2]! * 10, horseSpeed: MILLI + pct[3]! * 10,
  }
  for (const k of open) formation[OPEN_FLAG[k]] = 1
  return { formation, pct, seats, count, open, links }
}

/** 장수를 누름: 앉아 있으면 뺀다 · 아니면 고른 자리 slot 에 끼운다 */
export function formToggle(pick: FormPick, id: string, slot: number): FormPick {
  return pick.includes(id) ? FORM_KINDS.map((_, i) => pick[i] === id ? null : pick[i] ?? null) : formSeat(pick, slot, id)
}
/** 다음에 끼울 자리 — from 부터 오른쪽으로 돌며 첫 빈 자리 (다 찼으면 -1) */
export function formNextFree(pick: FormPick, from = 0): number {
  for (let k = 0; k < FORM_SLOTS; k++) { const i = (from + k) % FORM_SLOTS; if ((pick[i] ?? null) === null) return i }
  return -1
}
/** 자리 slot 에 장수 id 를 끼운다 (다른 자리에 있었으면 옮긴다 · 그 자리에 있던 장수는 빠진다) */
export function formSeat(pick: FormPick, slot: number, id: string | null): FormPick {
  const out = FORM_KINDS.map((_, i) => { const cur = pick[i] ?? null; return cur === id ? null : cur })
  if (slot >= 0 && slot < FORM_SLOTS) out[slot] = id
  return out
}
