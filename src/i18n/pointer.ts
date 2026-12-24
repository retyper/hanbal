/**
 * 영어 글의 Tap → Click — 마우스 기기(스팀 PC)에서만. 한글 글은 건드리지 않는다.
 * 판별은 전장(field-main)·열전(raid-main)과 같은 `(pointer: coarse)` 이고, 이 모듈이 한 번만 잰다.
 * matchMedia 가 없는 곳(노드 시험)은 터치로 본다 — 글이 적힌 그대로 나간다.
 */
let mouse: boolean | null = null

function detect(): boolean {
  try {
    const mm = (globalThis as { matchMedia?: (q: string) => { matches: boolean } }).matchMedia
    return typeof mm === 'function' && !mm('(pointer: coarse)').matches
  } catch { return false }
}

export function mousePointer(): boolean {
  if (mouse === null) mouse = detect()
  return mouse
}

/** 시험용 — 직접 정한다. null 이면 다음에 다시 잰다 */
export function forcePointer(v: 'mouse' | 'touch' | null): void { mouse = v === null ? null : v === 'mouse' }

const TAP = /\b([Tt])ap(ping|ped|s)?\b/g
const TAIL: Readonly<Record<string, string>> = { ping: 'ing', ped: 'ed', s: 's' }

/** 낱말 경계로만 바꾼다(Tapestry 는 그대로) · 첫 글자 대소문자는 지킨다 */
export function clickWords(s: string): string {
  if (!mousePointer() || !/[Tt]ap/.test(s)) return s
  return s.replace(TAP, (_w, c: string, tail: string | undefined) => `${c === 'T' ? 'C' : 'c'}lick${tail === undefined ? '' : TAIL[tail]}`)
}

/** 터치 전용 글(`….touch` · `…Touch` · `field.help.t.…`)은 터치 조작일 때만 뜨니 그대로 둔다 */
const TOUCH_KEY = /(\.touch|Touch)$|\.help\.t\./
export const clickFor = (key: string, s: string): string => (TOUCH_KEY.test(key) ? s : clickWords(s))
