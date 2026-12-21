/**
 * 키 묶음 한 곳 — 동작 이름 → 키(KeyboardEvent.code). 키 처리와 화면의 키 글자가 전부 이 표를 읽는다.
 * 사람이 키를 바꾸면(setBind) 저장하고 듣는 곳(onBindsChange)에 알려, 단추·조작법의 글자가 함께 바뀐다
 * (형 12-21 「하드코딩하지말고 엘든링이나 몬스터헌터처럼 키 바꾸면 다른데에서 표기 바뀌게」).
 * 첫 칸이 사람이 바꾸는 키 · 그 뒤 칸은 늘 같이 듣는 붙박이 키(방향키).
 */
import { keyLabel } from '../field/actions.ts'

export const BIND_DEFAULTS = {
  duel: {
    up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    // 이동이 왼손(WASD)이면 공격·막기·회피는 오른손 (형 12-21 「wasd면 공격이 어떻게 zxc냐 · jkl 이어야」)
    attack: ['KeyJ'], guard: ['KeyK'], evade: ['KeyL'],
  },
} as const
export type BindScope = keyof typeof BIND_DEFAULTS
export type BindAction<S extends BindScope> = keyof (typeof BIND_DEFAULTS)[S] & string

const STORE = 'hanbal.keys.v1'
type Saved = Partial<Record<BindScope, Record<string, string>>>
let saved: Saved | null = null
const listeners = new Set<() => void>()
/** 새 키를 받는 중 — 이동안 다른 키 처리는 손을 뗀다 (묶인 키도 새 키로 고를 수 있게) */
export const bindCapture = { on: false }

function load(): Saved {
  if (saved !== null) return saved
  saved = {}
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORE) ?? '{}')
    if (raw !== null && typeof raw === 'object') {
      for (const scope of Object.keys(BIND_DEFAULTS) as BindScope[]) {
        const got = (raw as Record<string, unknown>)[scope]
        if (got === null || typeof got !== 'object') continue
        const clean: Record<string, string> = {}
        for (const [action, code] of Object.entries(got as Record<string, unknown>)) if (action in BIND_DEFAULTS[scope] && typeof code === 'string' && code !== '') clean[action] = code
        saved[scope] = clean
      }
    }
  } catch { /* 저장이 막혔거나 깨진 값 — 기본 키로 */ }
  return saved
}
function store(): void {
  try { localStorage.setItem(STORE, JSON.stringify(saved ?? {})) } catch { /* 저장이 막힌 곳 */ }
  for (const fn of listeners) fn()
}

/** 이 동작이 듣는 키 전부 (첫 칸 = 사람이 고른 키 · 나머지 = 붙박이) */
export function bindCodes<S extends BindScope>(scope: S, action: BindAction<S>): readonly string[] {
  const base = (BIND_DEFAULTS[scope] as Record<string, readonly string[]>)[action]!
  const own = load()[scope]?.[action]
  return own === undefined ? base : [own, ...base.slice(1)]
}
/** 화면에 적을 키 글자 (사람이 고른 키) */
export function bindLabel<S extends BindScope>(scope: S, action: BindAction<S>): string { return keyLabel(bindCodes(scope, action)[0]!) }
/** 이 키가 어느 동작인가 · 없으면 null */
export function bindActionOf<S extends BindScope>(scope: S, code: string): BindAction<S> | null {
  for (const action of Object.keys(BIND_DEFAULTS[scope]) as BindAction<S>[]) if (bindCodes(scope, action).includes(code)) return action
  return null
}
/** 키를 바꾼다. 그 키를 다른 동작이 쓰고 있었으면 둘을 맞바꾼다 (붙박이 키는 못 고른다 → 거짓) */
export function setBind<S extends BindScope>(scope: S, action: BindAction<S>, code: string): boolean {
  const actions = Object.keys(BIND_DEFAULTS[scope]) as BindAction<S>[]
  if (actions.some(a => bindCodes(scope, a).slice(1).includes(code))) return false
  const before = bindCodes(scope, action)[0]!
  const all = load(), mine: Record<string, string> = all[scope] ?? {}
  all[scope] = mine
  const other = actions.find(a => a !== action && bindCodes(scope, a)[0] === code)
  if (other !== undefined) mine[other] = before
  mine[action] = code
  store()
  return true
}
export function resetBinds(scope: BindScope): void { delete load()[scope]; store() }
/** 키가 바뀔 때마다 부른다 · 돌려준 함수를 부르면 그만 듣는다 */
export function onBindsChange(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn) } }
/** 시험용: 읽어 둔 값을 버린다 */
export function forgetBinds(): void { saved = null }
