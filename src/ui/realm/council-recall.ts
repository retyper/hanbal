/**
 * 회의의 까닭 — 장수의 기억 · 나라의 전례 장부에서 사실을 골라 한 마디로 (docs/realm/MEMORY.md §3-2 1 · 형 10-30:
 * "지난번 '~~ 싸움'에서 승리한 대로 대로로 가자 · 지난번 패배를 통해 알게 된 바 3할 정도는 군대를 남겨 놓고 가는 게 좋겠다 아니면 오히려 전부 출정").
 *
 *  - 그 일을 겪은 장수가 먼저다(Hero.mem) — 없으면 나라의 장부(r.lessons)로 「우리가 …」.
 *  - 사실이 없으면 빈 말('') — 회의는 지금 말 그대로.
 *  - cnMemAge 계절보다 오래된 일은 말하지 않는다.
 *  - 말은 '합니다'로 끝난다 (회의 말과 함께 sageuk 이 사극 말투로 바꾼다). 바뀌는 낱말 뒤 조사는 josa 로만.
 * 판을 읽기만 한다.
 */
import { isOld } from '../../realm/age.ts'
import { seasonIdx, seasonOf, seasons, shownYear, type Clocked } from '../../realm/calendar.ts'
import { bestRouteVs, councilRecord, heroBattlesVs, heroPlotVs, heroSplit, lastBattleVs, plotBeforeWin, splitLesson, worstRouteVs } from '../../realm/memory.ts'
import type { Approach, Hero, Realm } from '../../realm/types.ts'
import { P } from '../../tune/params.ts'
import { voiceKind } from './voice.ts'
import { lazyTable, t as tr, type Key } from '../../i18n/index.ts'

const AP_NAME: Readonly<Record<Approach, string>> = lazyTable('apName', ['road', 'night', 'ford', 'ridge', 'cliff'])
const isAp = (x: string): x is Approach => x in AP_NAME

/** 그 계절을 지금에서 본 말 — 「지난 봄」 · 「지난해 가을」 · 「두 해 전 겨울」 (`s` 는 그 일의 턴) */
export function whenSaid(r: Clocked, s: number): string {
  // 기억은 그 일이 풀린 턴(달이 넘어가기 전)으로 적히고, 유저는 그 일을 넘어간 달의 보고에서 봤다 —
  // 6월(여름) 보고에 뜬 싸움을 회의가 「지난 봄」이라 했다 (비평 12-26 #21). 보고에 적힌 달로 말한다
  const shown = Math.min(r.season, s + 1)
  const name = tr(`season.${seasonOf(r, shown)}` as Key)
  const d = seasonIdx(r) - seasonIdx(r, shown)
  if (d <= 0) return tr('rc.when.now', { name })
  // 해는 화면에 적힌 해로 센다 — 「3년 1월」에 「1년 6월」 일을 「지난해 여름」이라 하면 어긋난다
  const y = shownYear(r) - shownYear(r, shown)
  if (d < 4 || y <= 0) return tr('rc.when.last', { name })
  if (y === 1) return tr('rc.when.lastYear', { name })
  return tr('rc.when.ago', { y: y <= 4 ? tr(`agenda.count.${y}` as Key) : String(y), name })
}

const fresh = (r: Realm, s: number): boolean => r.season - s <= seasons(r, P.realm.cnMemAge)
const nodeName = (r: Realm, id: string | undefined): string => (id !== undefined ? r.nodes[id]?.name ?? '' : '')

/** 길의 까닭 — 이 길로 가자는 말 앞에. 이긴 길이면 「그 길로 가 이겼다」, 진 다른 길이 있으면 「그 길로 갔다가 졌다」 */
export interface RouteFact {
  /** 사실이 가리키는 길 */
  readonly ap: Approach
  readonly won: boolean
  /** 그 장수가 겪은 일인가 (아니면 나라의 장부) */
  readonly own: boolean
  readonly line: string
}

/** 이 장수가 이 나라를 치며 겪은 길의 일 — 가장 최근 것 (이긴 일 · 진 일) */
export function heroRouteFact(r: Realm, hero: string, foe: string): RouteFact | null {
  const xs = heroBattlesVs(r, hero, foe).filter((x) => fresh(r, x.s) && isAp(x.how) && (x.res === 'won' || x.res === 'lost'))
  const x = xs[xs.length - 1]
  if (x === undefined) return null
  const ap = x.how as Approach
  const v = { when: whenSaid(r, x.s), node: nodeName(r, x.at), ap: AP_NAME[ap] }
  return x.res === 'won'
    ? { ap, won: true, own: true, line: tr('rc.hWon', v) }
    : { ap, won: false, own: true, line: tr('rc.hLost', v) }
}

/** 나라의 장부 — 그 나라를 칠 때 이긴 길 · 진 길 */
export function nationRouteFacts(r: Realm, me: string, foe: string): { best: RouteFact | null; worst: RouteFact | null } {
  const last = (how: string, res: 'won' | 'lost'): { s: number; at?: string } | null => {
    const xs = r.lessons?.[me]?.[foe] ?? []
    for (let i = xs.length - 1; i >= 0; i--) {
      const l = xs[i]!
      if (l.k === 'b' && l.on !== 1 && l.how === how && l.res === res) return { s: l.s, ...(l.at !== undefined ? { at: l.at } : {}) }
    }
    return null
  }
  const mk = (how: string | undefined, won: boolean): RouteFact | null => {
    if (how === undefined || !isAp(how)) return null
    const l = last(how, won ? 'won' : 'lost')
    if (l === null || !fresh(r, l.s)) return null
    const v = { when: whenSaid(r, l.s), node: nodeName(r, l.at), ap: AP_NAME[how] }
    return { ap: how, won, own: false, line: tr(won ? 'rc.nWon' : 'rc.nLost', v) }
  }
  return { best: mk(bestRouteVs(r, me, foe)?.how, true), worst: mk(worstRouteVs(r, me, foe)?.how, false) }
}

/** 나눠 떠난 일의 까닭 — keep: 남기자는 쪽을 받치나 · all: 다 데려가자는 쪽을 받치나 */
export interface SplitFact {
  readonly side: 'keep' | 'all'
  /** 이긴 일인가 — 이긴 일은 이번에도 그리하자고, 털리거나 진 일은 되풀이하지 말자고 말한다 (비평 12-27: 이긴 일 뒤에 「같은 일을 또 겪습니다」) */
  readonly won: boolean
  readonly own: boolean
  readonly line: string
}

/** 남긴 몫을 할로 — 반 할이 안 되면 0 이라 다 데려간 것으로 말한다 (「0할을 남기고」는 없다) */
const partOf = (keep: number): number => Math.round(keep / 10)
/** 떠난 사이 털린 일의 말 — 다 데려갔나 몇 할 남겼나 */
const raidLine = (when: string, keep: number, node: string): string => (partOf(keep) <= 0 ? tr('rc.raidAll', { when, node }) : tr('rc.raidPart', { when, n: partOf(keep), node }))

/** 이 장수가 겪은 나눠 떠남 — 떠난 사이 고을이 털렸으면 「남기자」의 까닭 */
export function heroSplitFact(r: Realm, hero: string): SplitFact | null {
  const x = heroSplit(r, hero)
  if (x === null || !x.raid || !fresh(r, x.s)) return null
  return { side: 'keep', won: false, own: true, line: raidLine(whenSaid(r, x.s), x.keep, nodeName(r, x.at)) }
}

/** 나라의 장부 — 가장 최근의 나눠 떠남과 그 결과 */
export function nationSplitFact(r: Realm, me: string): SplitFact | null {
  const x = splitLesson(r, me)
  if (x === null || !fresh(r, x.s)) return null
  const when = whenSaid(r, x.s)
  const foe = r.factions[x.foe]?.name ?? ''
  const part = partOf(x.keep)
  if (x.raid) return { side: 'keep', won: false, own: false, line: raidLine(when, x.keep, nodeName(r, x.at)) }
  if (x.res === 'lost' && part > 0) return { side: 'all', won: false, own: false, line: tr('rc.splitLost', { when, foe }) }
  if (x.res === 'won' && part <= 0) return { side: 'all', won: true, own: false, line: tr('rc.allWon', { when, foe }) }
  if (x.res === 'won') return { side: 'keep', won: true, own: false, line: tr('rc.keepWon', { when, n: part, foe }) }
  return null
}

/** 먼저 공작의 까닭 — 이 장수가 그 나라에 공작을 먹였거나, 공작 뒤에 친 싸움이 더 잘 됐거나 */
export function plotFact(r: Realm, me: string, foe: string, hero: string | null): string {
  const name = r.factions[foe]?.name ?? ''
  const own = hero !== null ? heroPlotVs(r, hero, foe) : null
  if (own !== null && fresh(r, own.s)) return tr('rc.plotOwn', { when: whenSaid(r, own.s), name })
  const pb = plotBeforeWin(r, me, foe)
  if (pb !== null && pb.won > 0 && pb.won > pb.lost) return tr('rc.plotWin', { name })
  return ''
}

/** 곳간의 까닭 — 정찰로 본 그 나라의 곡식 (cnGrainAge 안 · cnPlotRich 넘게) */
export function grainSeen(r: Realm, me: string, foe: string): { v: number; s: number } | null {
  let best: { v: number; s: number } | null = null
  for (const [node, k] of Object.entries(r.intel[me] ?? {}).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const g = k.grain
    if (g === undefined || r.nodes[node]?.owner !== foe || r.season - g.season > seasons(r, P.realm.cnGrainAge)) continue
    if (best === null || g.season > best.s) best = { v: g.v, s: g.season }
  }
  return best
}

/** 지난번 싸움 — 그 나라에 졌나 (두 갈래의 까닭) */
export function lostLast(r: Realm, me: string, foe: string): string {
  const b = lastBattleVs(r, { faction: me }, foe)
  if (b === null || b.on || b.res !== 'lost' || !fresh(r, b.s)) return ''
  return tr('rc.lostLast', { when: whenSaid(r, b.s), node: nodeName(r, b.at) })
}

/** 장수가 스스로를 낮춰 부르는 말 · 「이 늙은이」는 쉰이 넘었거나 머리가 센 장수만 (형 10-30) */
function selfWord(h: Hero): string {
  switch (voiceKind(h)) {
    case 'm-sage': return tr('rc.self.sage')
    case 'w-shaman': return tr('rc.self.shaman')
    case 'm-elder': return isOld(h) ? tr('rc.self.old') : tr('rc.self.default')
    case 'w-matron': return tr('rc.self.matron')
    default: return tr('rc.self.default')
  }
}

/**
 * 지난 회의 — 그 장수가 낸 안을 들어 주었고 결과가 났다. 맞았으면 「지난번 소장의 말대로 하시어 이겼습니다」(금빛 테),
 * 빗나갔으면 머뭇거리며 「지난번에는 소장의 말이 빗나갔습니다」.
 */
export function councilFact(r: Realm, h: Hero): { proven: boolean; line: string } | null {
  const rec = councilRecord(r, h.id, r.season - seasons(r, P.realm.cnMemAge))
  if (rec === null || rec.res === 'draw') return null
  const me = selfWord(h)
  if (rec.res === 'lost' || rec.res === 'fail') return { proven: false, line: tr('rc.missed', { me }) }
  const did = rec.how === 'wait' || rec.how === 'hold' ? tr(rec.res === 'won' ? 'rc.did.waitWon' : 'rc.did.waitOk')
    : rec.how === 'burn' && rec.res === 'ok' ? tr('rc.did.burn')
      : rec.how === 'sow' ? tr('rc.did.sow')
        : tr('rc.did.won')
  return { proven: true, line: tr('rc.proven', { me, did }) }
}
