/**
 * 고른 「내 길」의 다음 한 걸음 (형 12-15 「뭘로 승리하는지 늘 분명해야」 · 「선택지가 분명하고 효과가 알기쉽게」).
 * 목표 띠(goalband.ts)의 「할 일」은 싸움 길만 말했다(firststep.ts) — 맹주를 골라도 가장 가까운 적을 치라고 했다.
 * 맹주 · 철과 뱃길 · 큰 제사를 고르면 그 길에서 지금 할 일 하나를 말하고, 누르면 그 일이 열린다.
 * 판을 읽기만 한다 (절대 규칙 2). 남의 속은 우리가 아는 만큼만 (envoyChance 의 범위).
 */
import { seasonOf } from '../../realm/calendar.ts'
import { canRenewVassal, envoyChance, envoyOptions, favorOf } from '../../realm/diplomacy.ts'
import { met } from '../../realm/discovery.ts'
import { riteWhy, sodoNeighbors } from '../../realm/economy.ts'
import { ironOf, riteOf } from '../../realm/paths.ts'
import { isVassal, pactOf } from '../../realm/suzerain.ts'
import type { Realm } from '../../realm/types.ts'
import { P } from '../../tune/params.ts'
import { t } from '../../i18n/index.ts'
import { rn } from '../../i18n/roman.ts'
import { nearestNode } from './firststep.ts'

export type OtherPath = 'suzerain' | 'ironsea' | 'rite'
type RiteSeason = 'spring' | 'autumn'
export type PathStep =
  // 맹주
  | { readonly kind: 'find'; readonly node: string; readonly steps: number }
  | { readonly kind: 'renew' | 'power'; readonly to: string }
  | { readonly kind: 'ask'; readonly to: string; readonly lo: number; readonly hi: number }
  | { readonly kind: 'gift'; readonly to: string; readonly favor: number }
  | { readonly kind: 'hold'; readonly left: number }
  // 철과 뱃길 · 큰 제사
  | { readonly kind: 'take'; readonly what: 'ironMine' | 'port' | 'sodo'; readonly node: string; readonly steps: number }
  | { readonly kind: 'iron' | 'homes'; readonly a: number; readonly b: number }
  | { readonly kind: 'rite'; readonly node: string; readonly season: RiteSeason }
  | { readonly kind: 'riteWait'; readonly season: RiteSeason; readonly a: number; readonly b: number }
  | { readonly kind: 'next' }

/** 화면이 이번 달 고른 것들 */
export interface PathPlan {
  /** 이번 달 사신을 보내기로 한 나라 */
  readonly sent: ReadonlySet<string>
  /** 사신을 더 보낼 수 있다 */
  readonly hands: boolean
  /** 제사를 골랐다 */
  readonly rite: boolean
}

const alive = (r: Realm, f: string): boolean => Object.values(r.nodes).some((n) => n.owner === f)

function lordStep(r: Realm, me: string, p: PathPlan): PathStep | null {
  const all = Object.keys(r.factions).filter((f) => f !== me && alive(r, f) && met(r, me, f)).sort()
  const due = all.find((f) => canRenewVassal(r, me, f) && !p.sent.has(f))
  if (due !== undefined && p.hands) return { kind: 'renew', to: due }
  const free = all.filter((f) => !isVassal(r, f, me))
  if (free.length === 0) {
    const pact = pactOf(r, me)
    if (pact.need > 0 && pact.score >= pact.need) return { kind: 'hold', left: Math.max(1, P.realm.suzerainSeasons - (r.suzerain?.[me]?.streak ?? 0)) }
    const x = nearestNode(r, (id) => { const o = r.nodes[id]!.owner; return o !== null && o !== me && !met(r, me, o) })
    return x === null ? null : { kind: 'find', node: x.node, steps: x.steps }
  }
  const open = free.filter((f) => !p.sent.has(f))
  if (open.length === 0 || !p.hands) return { kind: 'next' }
  const rate = open.map((f) => ({ f, c: envoyChance(r, me, f, 'tribute') })).sort((x, y) => y.c[0] + y.c[1] - x.c[0] - x.c[1] || (x.f < y.f ? -1 : 1))
  const best = rate[0]!
  if ((best.c[0] + best.c[1]) / 2 >= P.realm.pathAskMid && envoyOptions(r, me, best.f).includes('tribute')) return { kind: 'ask', to: best.f, lo: best.c[0], hi: best.c[1] }
  const gift = rate.find((x) => favorOf(r, me, x.f) < 100)
  return gift !== undefined ? { kind: 'gift', to: gift.f, favor: Math.round(favorOf(r, me, gift.f)) } : { kind: 'power', to: best.f }
}

function ironStep(r: Realm, me: string): PathStep | null {
  const io = ironOf(r, me)
  for (const what of ['ironMine', 'port'] as const) {
    if (what === 'ironMine' ? io.mine : io.port) continue
    const x = nearestNode(r, (id) => r.nodes[id]!.kind === what && r.nodes[id]!.owner !== me)
    return x === null ? null : { kind: 'take', what, node: x.node, steps: x.steps }
  }
  return { kind: 'iron', a: Math.floor(io.iron), b: io.need }
}

/** 소도와 길로 맞닿은 곳 — [소도, 그 곁 고을] */
const besideSodo = (r: Realm): Array<readonly [string, string]> => Object.values(r.edges).flatMap((e) =>
  ([[e.a, e.b], [e.b, e.a]] as const).filter(([s, n]) => r.nodes[s]?.kind === 'sodo' && r.nodes[n] !== undefined && r.nodes[n]!.kind !== 'sodo'))

function riteStep(r: Realm, me: string, p: PathPlan): PathStep | null {
  const beside = besideSodo(r)
  if (sodoNeighbors(r, me).length === 0) {
    const want = new Set(beside.map(([, n]) => n))
    const x = nearestNode(r, (id) => want.has(id))
    return x === null ? null : { kind: 'take', what: 'sodo', node: x.node, steps: x.steps }
  }
  if (p.rite) return { kind: 'next' }
  const now = seasonOf(r)
  if (riteWhy(r, me) === null && (now === 'spring' || now === 'autumn')) {
    const at = beside.filter(([, n]) => r.nodes[n]!.owner === me).map(([s]) => s).sort()[0]!
    return { kind: 'rite', node: at, season: now }
  }
  const ri = riteOf(r, me)
  if (ri.hh < ri.hhNeed) return { kind: 'homes', a: ri.hh, b: ri.hhNeed }
  return { kind: 'riteWait', season: now === 'spring' || now === 'summer' ? 'autumn' : 'spring', a: ri.chain, b: ri.need }
}

/** 고른 길에서 지금 할 일 하나 · 할 말이 없으면 null */
export function pathStep(r: Realm, me: string, path: OtherPath, p: PathPlan): PathStep | null {
  if (r.outcome || r.region === 'tutorial') return null
  return path === 'suzerain' ? lordStep(r, me, p) : path === 'ironsea' ? ironStep(r, me) : riteStep(r, me, p)
}

/** 다음 할 일 한 줄 — 누르면 그 일이 열린다 (firststep.firstStepHtml 과 같은 모양) */
export function pathStepHtml(r: Realm, s: PathStep | null, turn: string, esc: (s: string) => string): string {
  if (s === null) return ''
  const n = (x: number): string => x.toLocaleString('ko-KR')
  const nation = 'to' in s ? rn(r.factions[s.to]?.name ?? '') : ''
  const place = 'node' in s ? rn(r.nodes[s.node]?.name ?? '') : ''
  const pc = (x: number): number => Math.round(x * 100)
  const dip = 'to' in s ? `nr-diplo" data-to="${s.to}` : ''
  let act = '', line = ''
  switch (s.kind) {
    case 'find': act = `foe-at" data-to="${s.node}`; line = t('ps.find', { n: s.steps }); break
    case 'renew': act = dip; line = t('ps.renew', { name: nation }); break
    case 'ask': act = dip; line = t('ps.ask', { name: nation, p: pc(s.lo) === pc(s.hi) ? `${pc(s.lo)}%` : `${pc(s.lo)}~${pc(s.hi)}%` }); break
    case 'gift': act = dip; line = t('ps.gift', { name: nation, n: s.favor }); break
    case 'power': act = 'tab" data-tab="draft'; line = t('ps.power', { name: nation }); break
    case 'hold': line = t('ps.hold', { n: s.left }); break
    case 'take': act = `foe-at" data-to="${s.node}`; line = t(`ps.take.${s.what}`, { name: place, n: s.steps }); break
    case 'iron': act = 'tab" data-tab="diplo'; line = t('ps.iron', { a: n(s.a), b: n(s.b) }); break
    case 'homes': act = 'tab" data-tab="people'; line = t('ps.homes', { a: n(s.a), b: n(s.b) }); break
    case 'rite': act = `nr-more" data-node="${s.node}`; line = t(`ps.rite.${s.season}`); break
    case 'riteWait': line = t(`ps.riteWait.${s.season}`, { a: s.a, b: s.b }); break
    case 'next': line = t('ff.next', { turn })
  }
  const body = `<b>${t('ff.label')}</b> ${esc(line)}`
  return act === '' ? `<div class="gfstep">${body}</div>` : `<button class="gfstep" data-act="${act}">${body}</button>`
}
