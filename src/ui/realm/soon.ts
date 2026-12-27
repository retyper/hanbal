/**
 * 곧 오는 것 셋 — 「다음 달」 위에 짧은 것 · 가운데 · 긴 것을 하나씩 그림과 달 수로 세운다
 * (형 12-15 「뭐하면 뭐가나오는게 예측이 되어야하는데」 · docs/realm/study/civ-rim/30 가5).
 * 우리가 시킨 일과 하늘이 정한 달만 말한다 — 남의 움직임은 여기 없다(그것은 정찰의 몫). 장의 남은 기한은 목표 띠가 말한다.
 * 판을 읽기만 한다 (절대 규칙 2).
 */
import { isSeasonEnd, isSeasonStart, monthly, seasonOf } from '../../realm/calendar.ts'
import { GOOD_ICON } from '../../realm/data/art.ts'
import { sodoNeighbors } from '../../realm/economy.ts'
import { runOver } from '../../realm/over.ts'
import type { Realm } from '../../realm/types.ts'
import { WORKS } from '../../realm/works.ts'
import { P } from '../../tune/params.ts'
import { t } from '../../i18n/index.ts'
import { nm, rn } from '../../i18n/roman.ts'

export interface Soon { readonly icon: string; readonly turns: number; readonly tip: string; /** 누르면 갈 고을 */ readonly node?: string }

/** 앞으로 그 조건이 맞는 첫 턴까지 — 1 이면 다음 달을 누르면 온다 */
function turnsTo(r: Realm, ok: (turn: number) => boolean): number {
  for (let k = 1; k <= 12; k++) if (ok(r.season + k)) return k
  return 0
}

/** 우리에게 올 일 모두 — 가까운 차례 */
export function comingOf(r: Realm, me: string): Soon[] {
  const out: Soon[] = []
  const at = (id: string): string => rn(r.nodes[id]?.name ?? '')
  for (const w of r.works ?? []) if (w.faction === me) out.push({ icon: WORKS[w.what].icon, turns: w.done - r.season + 1, node: w.node, tip: t('soon.work', { what: WORKS[w.what].name, place: at(w.node) }) })
  for (const b of r.builds ?? []) if (b.faction === me) out.push({ icon: 'settle-palisade', turns: b.done - r.season + 1, node: b.node, tip: t('soon.build', { place: at(b.node) }) })
  const pal = r.factions[me]?.palace?.busy, cap = r.factions[me]?.capital
  if (pal !== undefined && cap !== undefined) out.push({ icon: 'emblem-crown', turns: pal - r.season + 1, node: cap, tip: t('soon.palace') })
  for (const a of Object.values(r.armies)) if (a.faction === me && a.march !== null) out.push({ icon: 'route-column', turns: a.march.left, node: a.march.to, tip: t('soon.army', { place: at(a.march.to) }) })
  for (const b of r.births ?? []) if (b.faction === me) out.push({ icon: 'status-good-omen', turns: b.due - r.season, tip: t('soon.birth', { a: nm(r.heroes[b.a]?.name ?? ''), b: nm(r.heroes[b.b]?.name ?? '') }) })
  // 하늘의 달력: 가을걷이는 여름 끝 달을 넘길 때 들어오고(economy.ts), 제사는 봄과 가을 첫 달부터 올릴 수 있다. 소도와 맞닿은 고을이 없으면 제사를 못 올린다 (비평 12-27)
  out.push({ icon: GOOD_ICON.grain, turns: turnsTo(r, (x) => seasonOf(r, x - 1) === 'summer' && isSeasonEnd(r, x - 1)), tip: t('soon.harvest') })
  if (sodoNeighbors(r, me).length > 0) out.push({ icon: 'treasure-palju-bell', turns: turnsTo(r, (x) => isSeasonStart(r, x) && (seasonOf(r, x) === 'spring' || seasonOf(r, x) === 'autumn')), tip: t('soon.rite') })
  return out.filter((x) => x.turns >= 1).sort((a, b) => a.turns - b.turns)
}

/** 짧은 것(soonShort 달까지) · 가운데(soonMid 달까지) · 긴 것에서 하나씩 */
export function soonOf(r: Realm, me: string): Soon[] {
  const all = comingOf(r, me)
  const { soonShort: s, soonMid: m } = P.realm
  return [all.find((x) => x.turns <= s), all.find((x) => x.turns > s && x.turns <= m), all.find((x) => x.turns > m)].filter((x): x is Soon => x !== undefined)
}

export function soonHtml(r: Realm, me: string, art: string, esc: (s: string) => string): string {
  if (!monthly(r) || r.region === 'tutorial' || runOver(r)) return ''
  const three = soonOf(r, me)
  // 먼 달력 하나만 달랑 뜨면 뜻이 안 읽힌다 — 우리가 시킨 일이 하나라도 있거나 둘은 되어야 세운다
  if (three.length < 2 && three[0]?.node === undefined) return ''
  return three.map((x) => {
    const when = t('turns.month', { n: x.turns }), tip = esc(`${x.tip} · ${when}`)
    const body = `<img src="${art}icon/${x.icon}.png" alt=""><b>${when}</b>`
    return x.node !== undefined ? `<button class="snc" data-act="goal-at" data-to="${x.node}" data-tip="${tip}" aria-label="${tip}">${body}</button>` : `<span class="snc" data-tip="${tip}" aria-label="${tip}">${body}</span>`
  }).join('')
}

export const SOON_CSS = `
.ap .soonb { position: absolute; right: 14px; bottom: calc(var(--tabh) + 72px); z-index: 6; display: flex; gap: 4px; transition: opacity .2s ease; }
.ap .soonb:empty { display: none; }
.ap .soonb .snc { display: inline-flex; align-items: center; gap: 3px; min-height: 28px; box-sizing: border-box; padding: 2px 7px 2px 4px; border: 1px solid #6a5236; border-radius: 6px; background: #1f1710e6; color: #e9d9b4; font: inherit; }
.ap .soonb .snc img { width: 22px; height: 22px; object-fit: contain; } .ap .soonb .snc b { font-size: 12px; font-weight: 600; white-space: nowrap; }
.ap .soonb button.snc:active { background: #3a2a16; }
.ap:has(.soonb:not(:empty)) .todo { bottom: calc(var(--tabh) + 114px); }
/* 낮은 화면(667×375)에서는 올라간 할 일 띠가 고을 상자에 닿는다 — 상자가 떠 있는 동안 비킨다 (고르기 중 .sel-open 과 같은 결) */
.ap:has(.map .nring.card) .todo { opacity: 0; visibility: hidden; pointer-events: none; }
.ap.sheet-open .soonb, .ap.choosing .soonb, .ap.sel-open .soonb { display: none; }
.ap:has(> :is(.nightov, .wr, .cere, .stov, .townov, .dpov)) > .soonb { visibility: hidden; }
.ap:has(.mapwrap.panning) .soonb { opacity: .12; pointer-events: none; }
@media (orientation: landscape) {
  .ap:not(.choosing) .soonb { right: calc(var(--rail) + env(safe-area-inset-right) + 10px); bottom: calc(env(safe-area-inset-bottom) + 72px); }
  .ap:has(.soonb:not(:empty)):not(.choosing) .todo { bottom: calc(env(safe-area-inset-bottom) + 114px); }
}
`
