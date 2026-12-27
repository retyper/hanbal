/**
 * 「다음 일까지」의 화면 (형 12-25) — 여러 달을 넘기는 동안 모은 것 · 단추 · 달이 넘어가는 팻말.
 * 어느 달에 멈추는지는 realm/nextstop.ts, 한 달을 넘기는 일은 app.ts 의 endSeason 이 「다음 달」과 같은 길로 한다.
 */
import { t } from '../../i18n/index.ts'
import { rn } from '../../i18n/roman.ts'
import { monthly } from '../../realm/calendar.ts'
import { granaryMonths, type Stop } from '../../realm/nextstop.ts'
import type { Realm, Report, ReportLine } from '../../realm/types.ts'

export interface SkipRun<D, B> {
  /** 넘기기 시작한 판 — 묶은 보고의 「전」 */
  readonly from: Realm
  /** 넘긴 달들의 보고 줄 (차례대로) */
  readonly lines: ReportLine[]
  readonly dex: D[]
  readonly backs: B[]
  months: number
  /** 마지막으로 넘긴 달 — 지도 연출은 이 달만 펼친다 */
  last: { readonly prev: Realm; readonly report: Report } | null
  timer: number
}

export const skipHtml = (r: Realm): string =>
  !monthly(r) || r.region === 'tutorial' || (r.outcome != null && r.endless !== true) ? '' : `<button class="snc skpb" data-act="skip-to" data-tip="${t('skip.tip')}"><b>${t('skip.btn')}</b><i aria-hidden="true">»</i></button>`

/** 멈춘 까닭 한 줄 */
export function skipNoteOf(r: Realm, months: number, s: Stop): string {
  const place = s.node !== undefined ? rn(r.nodes[s.node]?.name ?? '') : ''
  const left = s.why === 'food' && place === '' ? granaryMonths(r, r.player) : 0
  const key = s.why === 'done' && place === '' ? 'doneAny' : s.why === 'food' && place !== '' ? 'foodAt' : s.why === 'food' && left < 1 ? 'food0' : s.why
  return `${t('skip.months', { n: months })} · ${t(`skip.${key}` as 'skip.end', { place, n: left })}`
}

/** 넘어가는 달 팻말 — 화면 아무 데나 누르면 멈춘다 */
export function skipBoard(root: HTMLElement, label: string, stop: () => void): void {
  let el = root.querySelector<HTMLElement>('.skpov')
  if (el === null) {
    el = document.createElement('div')
    el.className = 'skpov'
    el.addEventListener('click', (e) => { e.stopPropagation(); stop() })
    root.append(el)
  }
  el.innerHTML = `<div class="gotoast big skpnow"><span class="gtk">${label}</span>${t('skip.stop')}</div>`
}
export const skipBoardOff = (root: HTMLElement): void => root.querySelector('.skpov')?.remove()

export const SKIP_CSS = `
.ap .soonb .skpb { min-height: 36px; padding: 2px 10px; border-color: #c9a45a; color: #ffe6a8; cursor: var(--cur-ptr, pointer); order: 9; }
.ap .soonb .skpb b { font-size: 14px; } .ap .soonb .skpb i { font-style: normal; font-size: 18px; line-height: 1; }
.ap .soonb { align-items: flex-end; }
.ap .skpov { position: absolute; inset: 0; z-index: 82; cursor: var(--cur-ptr, pointer); }
.ap .skpov .gotoast.skpnow { min-width: 190px; box-sizing: border-box; animation: skp-in .18s ease-out both; }
@keyframes skp-in { from { opacity: .5; transform: translate(-50%, 8px); } }
@media (prefers-reduced-motion: reduce) { .ap .skpov .gotoast.skpnow { animation: none; } }
`
