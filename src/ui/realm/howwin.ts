/**
 * 이기는 법 — 싸움에 지고 지도로 돌아오면 위에 띠 하나, 누르면 그림 넘기기 판 (형 10-29: "전투에서 패배하면 개빡치고 하기 싫어지니까
 * 지고 나서 게임 맵 돌아오면 상단에 알람 띄워 주자 · 설명 페이지들 이미지로 · 하나씩 넘겨 가면서 · 쉽게").
 *
 * 판 한 장 = 큰 그림 하나 + 짧은 말 한 줄 + 「해 보기」(그 탭을 연다). 글보다 그림 (메모리 show-not-read) · 굴리기 없음 (no-scroll-popups).
 * 방금 진 싸움에서 짐작되는 까닭(머릿수 · 무장 · 정찰 · 깃발 …)은 앞으로 당겨 붉은 딱지를 단다.
 * 그림은 지금 있는 것(병사·깃발·아이콘·사건 그림)으로 짠다 — 챗지피티 그림을 구우면 public/realm/howwin/<이름>.jpg 에 두고 HOWWIN_BAKED 에 이름을 넣는다
 * (docs/realm/ART-QUEUE.md 「이기는 법 여덟 장」).
 *
 * 화면의 일 — 판 상태는 읽기만 한다.
 */
import { fortVs, leadMul, type Equip } from '../../realm/battle.ts'
import { armyPower } from '../../realm/estimate.ts'
import { siegeFort } from '../../realm/hooks.ts'
import { fortMul, seasonOf } from '../../realm/season.ts'
import { PLOT_NAME, TIER_NAME } from '../../realm/data/prose.ts'
import { CMD_ICON } from '../../field/mainCmdIcons.ts'
import type { Army, Realm, Report, ReportLine } from '../../realm/types.ts'
import { P } from '../../tune/params.ts'
import { lazyTable, t as tr } from '../../i18n/index.ts'
import { nm } from '../../i18n/roman.ts'

export type LessonId = 'draft' | 'iron' | 'wall' | 'scout' | 'plot' | 'pincer' | 'ally' | 'flag' | 'hero' | 'few'
/**
 * 넘기는 차례 — 까닭으로 짚인 것이 앞으로 나온다.
 * 맨 끝 'few' 는 까닭으로 짚이지 않는 마무리 장 — 적은 군사로 대군을 이긴 좌원 싸움 (형 10-30: "맨 마지막 거에는 적은 군사로도 대군을 이기는 사례")
 */
export const LESSON_ORDER: readonly LessonId[] = ['draft', 'iron', 'wall', 'scout', 'plot', 'pincer', 'ally', 'flag', 'hero', 'few']
/** 「해 보기」가 여는 곳 — 탭 · 외교 탭이면 그 칸 */
export interface LessonGo { readonly tab: 'draft' | 'army' | 'diplo' | 'heroes'; readonly mode?: 'envoy' | 'plot' | 'scout' }
const GO: Readonly<Record<LessonId, LessonGo>> = {
  draft: { tab: 'draft' },
  iron: { tab: 'army' }, // 군대 판의 「철제 강화」
  wall: { tab: 'draft' }, // 도끼병 · 투석기 · 불화살병을 뽑는다
  scout: { tab: 'diplo', mode: 'scout' },
  plot: { tab: 'diplo', mode: 'plot' },
  pincer: { tab: 'army' },
  ally: { tab: 'diplo', mode: 'envoy' },
  flag: { tab: 'army' }, // 깃발은 싸움 안에서 고른다 — 출정부터
  hero: { tab: 'heroes' },
  few: { tab: 'army' }, // 성을 지키고 · 굶기고 · 흔들릴 때 쫓는다 — 출정부터
}
/**
 * 구운 그림이 들어온 장 — 이름이 있으면 위 그림이 public/realm/howwin/howwin-<id>.jpg, 없으면 사건 그림(BG)을 빌린다.
 * 어느 쪽이든 그 밑에 짠 그림(병사·깃발·숫자)이 붙는다 (형 10-30: "유닛이랑 깃발 들어간 거 … 이미지 밑에다가").
 * 'few' 는 좌원 싸움 그림 (docs/realm/ART-QUEUE.md 「이기는 법 아홉째」 · 10-30 받음)
 */
export const HOWWIN_BAKED: ReadonlySet<LessonId> = new Set<LessonId>(['draft', 'iron', 'scout', 'plot', 'pincer', 'ally', 'flag', 'hero', 'few', 'wall'])

/** 방금 진 싸움 한 판에서 읽은 것 */
export interface Loss {
  readonly season: number
  /** 고을을 잃었거나 군대가 무너졌다 */
  readonly big: boolean
  readonly foe: string | null
  /** [우리, 적] 판정에 선 사람 */
  readonly men: readonly [number, number] | null
  /** [우리, 적] 무장 배수 (사람 수로 가중) */
  readonly gear: readonly [number, number] | null
  /** 깃발 상성 [이긴 합, 진 합] */
  readonly flags: readonly [number, number]
  /** 지킴이었나 */
  readonly def: boolean
  /** 우리가 친 고을의 성벽 배수 (병종으로 깎인 뒤 · 성벽이 없거나 들판·지킴이면 1) */
  readonly fort: number
  /** 짐작되는 까닭 — 앞의 것이 더 큰 까닭 (셋까지) */
  readonly causes: readonly LessonId[]
}

type Battle = Extract<ReportLine, { kind: 'battle' }>

/** 무장 배수의 평균 (사람 수로 가중) — 군대가 없으면 null */
function gearOf(r: Realm, armies: readonly Army[]): number | null {
  let men = 0, sum = 0
  for (const a of armies) {
    const p = armyPower(r, a.id)
    if (p === null || !(p.parts.men > 0)) continue
    men += p.parts.men
    sum += p.parts.gear * p.parts.men
  }
  return men > 0 ? sum / men : null
}

/**
 * 이번 계절 우리가 진 싸움 — 없으면 null. 여럿이면 크게 진 것(고을·군대를 잃은 것), 그다음 머릿수 차가 큰 것.
 * prev 는 계절 앞의 판(군대·정찰이 그때 그대로) · next 는 뒤의 판(잃은 고을)
 */
export function lossOf(prev: Realm, next: Realm, rep: Report, me: string): Loss | null {
  const out: Loss[] = []
  for (const l of rep.lines) {
    if (l.kind !== 'battle' || l.pending !== undefined) continue
    const atkIds = [l.attacker, ...l.allies]
    const ourAtk = l.atkFaction === me || atkIds.some((id) => prev.armies[id]?.faction === me)
    const def = !ourAtk && l.defender === me
    if (!ourAtk && !def) continue
    const lost = ourAtk ? l.outcome === 'lose' || l.outcome === 'routed' : l.outcome === 'win' || l.outcome === 'rout'
    if (!lost) continue
    out.push(readLoss(prev, next, l, me, def))
  }
  if (out.length === 0) return null
  const gap = (x: Loss): number => (x.men !== null ? x.men[1] - x.men[0] : 0)
  return out.sort((a, b) => Number(b.big) - Number(a.big) || gap(b) - gap(a))[0]!
}

function readLoss(prev: Realm, next: Realm, l: Battle, me: string, def: boolean): Loss {
  const s: 0 | 1 = def ? 1 : 0
  const o: 0 | 1 = def ? 0 : 1
  const atkIds = new Set([l.attacker, ...l.allies])
  const near = (a: Army): boolean => (a.march === null && a.at === l.node) || (l.edge !== undefined && a.march?.edge === l.edge) || a.march?.to === l.node
  const atk = Object.values(prev.armies).filter((a) => atkIds.has(a.id))
  const dfd = Object.values(prev.armies).filter((a) => !atkIds.has(a.id) && near(a) && a.faction === (def ? me : l.defender))
  const ours = def ? dfd : atk.filter((a) => a.faction === me)
  const theirs = def ? atk : dfd
  const foe = def ? (l.atkFaction ?? prev.armies[l.attacker]?.faction ?? null) : l.defender
  const men = l.start !== undefined ? ([l.start.men[s], l.start.men[o]] as const) : null
  const go = gearOf(prev, ours), gt = gearOf(prev, theirs)
  const gear = gt !== null ? ([go ?? P.realm.equipStone, gt] as const) : null
  const mine = def ? 'd' : 'a'
  let won = 0, lostN = 0
  for (const rd of l.rounds ?? []) {
    if (rd.beat === mine) won++
    else if (rd.beat !== null) lostN++
  }
  // 크게 졌다 — 지키던 고을을 잃었거나 · 무너져 달아났거나 · 싸운 우리 군대가 흩어졌다
  const townLost = def && prev.nodes[l.node]?.owner === me && next.nodes[l.node]?.owner !== me
  const broke = (def ? l.outcome === 'rout' : l.outcome === 'routed') || ours.some((a) => next.armies[a.id] === undefined)
  // 성벽 — 판정(season.fight)과 같은 셈: 도읍 에우기 · 우리 도끼병·투석기·불화살병이 깎은 뒤의 배수. 기습이 먹혔으면 성을 넘은 것
  const node = prev.nodes[l.node]
  const fort = def || l.field === true || l.ambush === 'success' || node === undefined ? 1
    : fortVs(siegeFort(prev, me, node, fortMul(node, seasonOf(prev))), l.start?.mix?.[s] ?? {}, l.start?.mix?.[o] ?? {})
  // 까닭 — 판정에서 적이 우리보다 몇 배 유리했나(by)로 큰 것부터 (형 12-26 「나보고 어쩌라고」: 가장 크게 진 것 하나를 먼저 말한다). 같으면 적은 차례
  const R = P.realm
  const found: Array<{ readonly c: LessonId; readonly by: number }> = []
  const add = (c: LessonId, on: boolean, by: number): void => { if (on) found.push({ c, by }) }
  const more = men !== null && men[1] > men[0] * 1.15
  const crowd = men === null ? 1 : men[1] / Math.max(1, men[0])
  const lead = (side: 0 | 1): number => { const id = l.start?.heroes[side]; return leadMul(id != null ? prev.heroes[id]?.mu ?? 1 : 1) }
  add('draft', more, crowd)
  add('iron', gear !== null && gear[1] - gear[0] > 0.04, gear === null ? 1 : gear[1] / Math.max(0.01, gear[0]))
  add('wall', fort > 1.1, fort)
  const intel = prev.intel[me]?.[l.node]?.force
  add('scout', def ? l.ambush === 'success' : l.field !== true && (intel === null || intel === undefined || intel.season < prev.season - 1), def ? R.ambushSuccess : 1)
  add('flag', lostN > won, 1 + R.howWinFlagBy * (lostN - won))
  add('plot', l.start !== undefined && l.start.morale[o] > l.start.morale[s] * 1.1, l.start === undefined ? 1 : l.start.morale[o] / Math.max(0.01, l.start.morale[s]))
  add('hero', l.start !== undefined && l.start.heroes[s] === null, lead(o) / Math.max(0.01, lead(s)))
  // 협공·동맹은 머릿수가 밀린 까닭의 풀이 — 머릿수 바로 뒤에 선다
  add('pincer', !def && !l.pincer && l.allies.length === 0 && more, Math.min(R.pincer, crowd * 0.99))
  add('ally', (def && l.pincer) || crowd > 1.6, def && l.pincer ? R.pincer : crowd * 0.98)
  const causes = found.sort((x, y) => y.by - x.by).map((x) => x.c)
  return { season: next.season, big: townLost || broke, foe, men, gear, flags: [won, lostN], def, fort, causes: causes.slice(0, 3) }
}

/** 진 싸움 한 줄의 까닭 하나와 할 일 — 싸움 결과 판(battletally.ts)이 쓴다. 까닭이 안 짚이면 null */
export function lossBrief(prev: Realm, next: Realm, l: Battle, me: string, def: boolean): { readonly icon: string; readonly line: string; readonly todo: string } | null {
  const loss = readLoss(prev, next, l, me, def)
  const c = loss.causes[0]
  return c === undefined ? null : { icon: CAUSE_IC[c], line: lineOf(c, loss), todo: TITLE[c] }
}

// ───────── 몇 번 띄웠나 — 판(시드)마다 · 같은 계절엔 한 번 · 세 번 넘게 띄운 뒤로는 크게 졌을 때만
const SEEN_KEY = 'hanbal.realm.howwin'
interface Seen { seed: number; n: number; last: number }
function readSeen(seed: number): Seen {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? 'null') as Seen | null
    if (v !== null && v.seed === seed && Number.isFinite(v.n) && Number.isFinite(v.last)) return v
  } catch { /* 처음 · 저장이 막힌 곳 */ }
  return { seed, n: 0, last: -1 }
}
export function howWinDue(seed: number, loss: Loss): boolean {
  const s = readSeen(seed)
  if (s.last === loss.season) return false
  const free = Number(P.realm.howWinFreeShows)
  return s.n < (Number.isFinite(free) ? free : 3) || loss.big
}
export function howWinMark(seed: number, season: number): void {
  const s = readSeen(seed)
  try { localStorage.setItem(SEEN_KEY, JSON.stringify({ seed, n: s.n + 1, last: season })) } catch { /* 저장 못 하는 곳 */ }
}

// ───────── 그림
export interface HowKit {
  readonly art: string
  /** 그 나라 깃발 그림 (icon 폴더 이름) — 없으면 null */
  readonly flag: (f: string | null) => string | null
  /** 그 탭이 열리기까지 남은 계절 (0 이면 열림) */
  readonly wait: (tab: LessonGo['tab']) => number
  /** 턴 수를 화면 말로 — 옛 판 n계절 · 달 시계 n달 */
  readonly turns: (n: number) => string
}

const esc = (s: string): string => nm(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const pct = (x: number): number => Math.round(x * 100)

/** 무장 배수에서 가장 가까운 단계 */
function tierOf(g: number): Equip {
  const R = P.realm
  const all: Array<[Equip, number]> = [['stone', R.equipStone], ['bronze', R.equipBronze], ['ironTip', R.equipIronTip], ['iron', R.equipIron], ['ringSword', R.equipRingSword]]
  return all.sort((a, b) => Math.abs(a[1] - g) - Math.abs(b[1] - g))[0]![0]
}
export const TIER_IC: Readonly<Record<Equip, string>> = {
  stone: 'good-wood', leather: 'treasure-mandolin-dagger', bronze: 'treasure-mandolin-dagger', ironTip: 'gear-spearhead', iron: 'treasure-iron-helmet', ringSword: 'treasure-ring-sword',
}
/** 띠에 뜨는 까닭 그림 */
const CAUSE_IC: Readonly<Record<LessonId, string>> = {
  draft: 'icon/sol-spear.png', iron: 'icon/treasure-iron-helmet.png', wall: 'icon/settle-hill-fort.png', scout: 'icon/unit-scouts.png', plot: 'icon/plot-schemes.png',
  pincer: 'icon/war-melee.png', ally: 'icon/ask-joint.png', flag: CMD_ICON.hold, hero: 'icon/unit-general.png', few: CMD_ICON.pursue,
}
/** 구운 그림이 아직 없을 때 빌리는 사건 그림 (event 폴더) */
const BG: Readonly<Record<LessonId, string>> = {
  draft: 'event-invade-field', iron: 'event-bow-forge', wall: 'event-invade-siege', scout: 'event-spy-rumor', plot: 'event-plot-burn',
  pincer: 'event-relief-cavalry', ally: 'event-alliance-oath', flag: 'event-war-council', hero: 'event-sniped-commander',
  few: 'event-invade-siege', // 목책 뒤 몇 사람과 밀려오는 대군
}
const TITLE: Readonly<Record<LessonId, string>> = lazyTable('hwTitle', LESSON_ORDER)

/** 위 띠 — 그림 · 「⚔ 이기는 법」 · 짚인 까닭 그림 (셋까지) */
export function bannerHtml(k: HowKit, loss: Loss): string {
  const cs = loss.causes.map((c) => `<img class="lsn-bcz" src="${k.art}${CAUSE_IC[c]}" alt="">`).join('')
  return `<div class="lsn-bn${loss.big ? ' big' : ''}" role="button" aria-label="${tr('hw.aria')}"><img class="lsn-bni" src="${k.art}icon/war-broken-banner.png" alt="">`
    + `<b>⚔ ${tr('hw.banner')}</b>${cs !== '' ? `<span class="lsn-bcs">${cs}</span>` : ''}<i class="lsn-bgo">▶</i></div>`
}

export interface Lesson { readonly id: LessonId; readonly cause: boolean; readonly html: string }

/** 넘길 판들 — 까닭으로 짚인 것이 먼저, 나머지는 정한 차례 */
export function lessons(k: HowKit, loss: Loss | null): Lesson[] {
  const causes = loss?.causes ?? []
  const ids = [...causes, ...LESSON_ORDER.filter((x) => !causes.includes(x))]
  return ids.map((id) => ({ id, cause: causes.includes(id), html: pageHtml(k, id, causes.includes(id) ? loss : null) }))
}

function pageHtml(k: HowKit, id: LessonId, loss: Loss | null): string {
  const g = GO[id]
  const w = k.wait(g.tab)
  // 위는 그림(구운 것 · 없으면 사건 그림) · 밑은 짠 그림(병사·깃발·숫자 — 이번 싸움의 숫자도 여기에)
  const src = HOWWIN_BAKED.has(id) ? `howwin/howwin-${id}.jpg` : `event/${BG[id]}.jpg`
  const pic = `<div class="lsn-pic" style="background-image:url('${k.art}${src}')"></div><div class="lsn-dg${id === 'few' ? ' few' : ''}">${picHtml(k, id, loss)}</div>`
  const go = w > 0 ? `<button class="lsn-go" aria-disabled="true" data-why="${tr('hw.opensIn', { span: k.turns(w) })}">🔒 ${tr('hw.opensIn', { span: k.turns(w) })}</button>` : `<button class="lsn-go" data-lsn="go" data-id="${id}">${tr('hw.try')}</button>`
  return `<div class="lsn-pg" data-id="${id}">${loss !== null ? `<i class="lsn-why">${tr('hw.thisBattle')}</i>` : ''}${pic}<h4 class="lsn-h">${esc(TITLE[id])}</h4><p class="lsn-ln${loss !== null ? ' why' : ''}">${esc(lineOf(id, loss))}</p>${id === 'few' ? histHtml() : ''}${go}</div>`
}

/**
 * 좌원 싸움 (172 · 고구려 신대왕 8년) — 대군이 오자 명림답부는 맞서 나가지 않고 성을 지키며 들을 비웠다(청야).
 * 굶주린 대군이 물러나자 수천 기병으로 쫓아 좌원에서 크게 깨뜨렸고, 말 한 필도 돌아가지 못했다(匹馬不反).
 * 『삼국사기』 고구려본기 신대왕 8년 · 명림답부 열전. 대군의 머릿수는 기록에 없어 적지 않는다 (「大兵」 · 「數千騎」만).
 * 후대에도 같은 길 — 을지문덕의 살수 싸움(612)도 지치게 하고 굶긴 뒤 물러날 때 쳤다.
 */
const histHtml = (): string => `<p class="lsn-hist"><b>${tr('hw.histTitle')}</b> ${tr('hw.histBody')}<small>${tr('hw.histSrc')}</small></p>`

/** 한 줄 — 까닭이면 방금 싸움의 숫자로, 아니면 늘 맞는 말로 (합니다체 · 메모리 system-text-honorific) */
function lineOf(id: LessonId, loss: Loss | null): string {
  const R = P.realm
  switch (id) {
    case 'draft': return loss?.men != null ? tr('hw.l.draftLoss', { n: Math.round(loss.men[1] - loss.men[0]) }) : tr('hw.l.draft')
    case 'iron': return loss !== null ? tr('hw.l.ironLoss') : tr('hw.l.iron', { p: pct(R.equipIron / R.equipBronze - 1) })
    case 'wall': return loss !== null ? tr('hw.l.wallLoss', { x: loss.fort.toFixed(1) }) : tr('hw.l.wall')
    case 'scout': return loss === null ? tr('hw.l.scout') : loss.def ? tr('hw.l.scoutDef') : tr('hw.l.scoutBlind')
    case 'plot': return loss !== null ? tr('hw.l.plotLoss') : tr('hw.l.plot', { p: pct(R.plotRumorMorale) })
    case 'pincer': return loss !== null ? tr('hw.l.pincerLoss') : tr('hw.l.pincer', { p: pct(R.pincer - 1) })
    case 'ally': return loss !== null && loss.men !== null && loss.men[1] > loss.men[0] * 1.6 ? tr('hw.l.allyMany', { x: (loss.men[1] / Math.max(1, loss.men[0])).toFixed(1) }) : loss !== null ? tr('hw.l.allyPincer') : tr('hw.l.ally')
    case 'flag': return loss !== null ? tr('hw.l.flagLoss', { n: loss.flags[1] }) : tr('hw.l.flag')
    case 'hero': return loss !== null ? tr('hw.l.heroLoss') : tr('hw.l.hero')
    case 'few': return tr('hw.l.few')
  }
}

/** 병사 n 명 그림 — 적이면 붉은 테에 마주 본다 */
function crowd(k: HowKit, n: number, foe: boolean, unit = 'sol-spear'): string {
  let h = ''
  for (let i = 0; i < n; i++) h += `<img src="${k.art}icon/${unit}.png" alt="" style="--i:${i}">`
  return `<span class="lsn-crowd${foe ? ' foe' : ''}">${h}</span>`
}
const big = (k: HowKit, name: string, cls = ''): string => `<img class="lsn-big${cls !== '' ? ` ${cls}` : ''}" src="${k.art}icon/${name}.png" alt="">`
const tag = (t: string, cls = ''): string => `<b class="lsn-tag${cls !== '' ? ` ${cls}` : ''}">${esc(t)}</b>`
const col = (inner: string, under: string, cls = ''): string => `<span class="lsn-col${cls !== '' ? ` ${cls}` : ''}">${inner}${under}</span>`

function picHtml(k: HowKit, id: LessonId, loss: Loss | null): string {
  const R = P.realm
  const foeFlag = k.flag(loss?.foe ?? null)
  const foeMark = foeFlag !== null ? `<img class="lsn-em" src="${k.art}icon/${foeFlag}.png" alt="">` : ''
  switch (id) {
    case 'draft': {
      if (loss?.men != null) {
        const [o, t] = loss.men
        const top = Math.max(1, o, t)
        const n = (x: number): number => Math.max(1, Math.min(5, Math.round((5 * x) / top)))
        return col(crowd(k, n(o), false), tag(tr('hw.us', { n: Math.round(o) }), 'bad'))
          + '<i class="lsn-vs">⚔</i>'
          + col(foeMark + crowd(k, n(t), true), tag(tr('hw.foeN', { n: Math.round(t) }), 'foe'))
          + `<span class="lsn-plus">＋ ${crowd(k, 2, false)}</span>`
      }
      return col(crowd(k, 5, false), tag(tr('hw.usOk'), 'good')) + '<i class="lsn-vs">⚔</i>' + col(crowd(k, 2, true), tag(tr('hw.foe'), 'foe'))
    }
    case 'iron': {
      if (loss?.gear != null) {
        const [o, t] = loss.gear.map(tierOf) as [Equip, Equip]
        return col(big(k, TIER_IC[o]), tag(tr('hw.usTier', { name: TIER_NAME[o] }), 'bad')) + '<i class="lsn-vs">⚔</i>' + col(big(k, TIER_IC[t], 'foe'), tag(tr('hw.foeTier', { name: TIER_NAME[t] }), 'foe'))
      }
      return col(big(k, 'treasure-mandolin-dagger'), tag(tr('hw.bronze', { n: R.equipBronze }))) + '<i class="lsn-ar">▶</i>'
        + col(big(k, 'treasure-iron-helmet') + big(k, 'treasure-iron-ingots', 'sm'), tag(tr('hw.ironN', { n: R.equipIron }), 'good'))
    }
    case 'wall': {
      return col(crowd(k, 2, false, 'unit-axemen') + big(k, 'unit-catapult', 'mid'), tag(tr('hw.wallUs'), 'good')) + '<i class="lsn-ar">▶</i>'
        + col(big(k, 'settle-palisade', 'town'), tag(tr('hw.wallFoe', { x: (loss?.fort ?? R.fortPalisade).toFixed(1) }), 'bad'))
    }
    case 'scout': {
      const seen = loss === null
      return col(big(k, 'unit-scouts'), tag(tr('hw.scout'), 'good')) + '<i class="lsn-ar">▶</i>'
        + col(`<span class="lsn-fog${seen ? ' clear' : ''}">${crowd(k, 3, true)}${seen ? '' : '<i class="lsn-q">?</i>'}</span>`, tag(tr(seen ? 'hw.seen' : 'hw.unseen'), seen ? 'good' : 'bad'))
    }
    case 'plot': {
      const ops = (['burn', 'rumor', 'sow'] as const).map((op) => col(big(k, `plot-${op}`, 'mid'), tag(PLOT_NAME[op])))
      return `<span class="lsn-row3">${ops.join('')}</span><span class="lsn-sub">${tag(tr('hw.grainDown', { p: pct(R.plotBurnShare) }), 'bad')}${tag(tr('hw.moraleDown', { p: pct(R.plotRumorMorale) }), 'bad')}</span>`
    }
    case 'pincer': {
      return col(crowd(k, 2, false), '<i class="lsn-arr r">➜</i>', 'side')
        + col(big(k, 'settle-hill-fort', 'town'), tag(`×${R.pincer}`, 'good'))
        + col(crowd(k, 2, false, 'sol-bow'), '<i class="lsn-arr l">➜</i>', 'side flip')
    }
    case 'ally': {
      return col(big(k, 'ask-joint'), tag(tr('hw.joint'), 'good')) + '<i class="lsn-vs">＋</i>' + col(big(k, 'ask-troops'), tag(tr('hw.askTroops'), 'good'))
    }
    case 'flag': {
      const f = (c: 'hold' | 'charge' | 'open', name: string, cls: string): string => `<span class="lsn-fl ${cls}"><img src="${k.art}${CMD_ICON[c]}" alt=""><b>${name}</b></span>`
      // 세모 — 방진 ▶ 돌격 ▶ 길 트기 ▶ 방진 (화살표가 이기는 쪽에서 지는 쪽으로)
      const arrow = (d: string): string => `<path d="${d}" marker-end="url(#lsnHead)"/>`
      return `<span class="lsn-tri"><svg class="lsn-tsv" viewBox="0 0 230 176" aria-hidden="true"><defs><marker id="lsnHead" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#ffd27a"/></marker></defs>`
        + `${arrow('M146 42 Q182 52 192 88')}${arrow('M170 122 Q115 138 62 122')}${arrow('M38 88 Q48 52 84 42')}</svg>`
        + `${f('hold', tr('hw.fHold'), 't')}${f('charge', tr('hw.fCharge'), 'r')}${f('open', tr('hw.fOpen'), 'l')}</span>`
    }
    case 'hero': {
      return col(big(k, 'unit-general'), tag(tr('hw.heroTag'), 'good')) + '<i class="lsn-ar">▶</i>' + col(crowd(k, 3, false), tag(tr('hw.stronger'), 'good'))
    }
    case 'few': {
      // 위: 성에 든 우리 몇 ⚔ 밀려오는 대군 · 아래: 버티기 ▶ 곡식에 불 ▶ 굶주려 사기 ▼ ▶ 흔들릴 때 추격
      const fl = (c: 'hold' | 'pursue'): string => `<img class="lsn-big mid" src="${k.art}${CMD_ICON[c]}" alt="">`
      const step = (pic: string, t: string, cls = ''): string => `<span class="lsn-stp">${pic}${tag(t, cls)}</span>`
      const ar = '<i class="lsn-sa">▶</i>'
      return `<span class="lsn-few">${col(`<span class="lsn-fort">${big(k, 'settle-hill-fort', 'town')}${crowd(k, 2, false, 'sol-bow')}</span>`, tag(tr('hw.usShort'), 'good'))}`
        + `<i class="lsn-vs">⚔</i>${col(crowd(k, 7, true), tag(tr('hw.horde'), 'foe'))}</span>`
        + `<span class="lsn-steps">${step(fl('hold'), tr('hw.holdOn'))}${ar}`
        + step(`<span class="lsn-burn">${big(k, 'good-rice', 'mid')}${big(k, 'plot-burn', 'sm')}</span>`, tr('hw.foeGrain'), 'bad') + ar
        + step(big(k, 'status-morale-down', 'mid'), tr('hw.moraleDown', { p: pct(R.tacHungry) }), 'bad') + ar
        + step(fl('pursue'), tr('hw.pursue', { n: R.tacPursueMul }), 'good') + '</span>'
    }
  }
}

/**
 * 판을 연다 — 넘기기(밀기 · 그림 누르기 · ‹ ›) · 점 · ✕ · 바탕 누르기로 닫힘. 「해 보기」는 닫고 go 를 부른다.
 * 굴리기 없음 — 한 장이 한 화면에 든다
 */
export function openLessons(root: HTMLElement, pages: readonly Lesson[], go: (g: LessonGo) => void): void {
  root.querySelector('.lsn-box')?.remove()
  if (pages.length === 0) return
  const box = document.createElement('dialog')
  box.className = 'lsn-box'
  box.setAttribute('aria-label', tr('hw.dlgAria'))
  box.innerHTML = `<div class="lsn-card"><button class="lsn-x" data-lsn="x" aria-label="${tr('more.closeAria')}">✕</button><div class="lsn-view"></div>`
    + `<div class="lsn-nav"><button class="lsn-pv" data-lsn="prev" aria-label="${tr('hw.prevAria')}">‹</button><span class="lsn-dots">${pages.map((p, i) => `<button type="button" data-lsn="dot" data-i="${i}" aria-label="${esc(TITLE[p.id])}" class="${p.cause ? 'why' : ''}"></button>`).join('')}</span><button class="lsn-nx" data-lsn="next" aria-label="${tr('hw.nextAria')}">›</button></div></div>`
  root.append(box)
  const view = box.querySelector<HTMLElement>('.lsn-view')!
  let at = -1
  const show = (i: number): void => {
    const j = Math.max(0, Math.min(pages.length - 1, i))
    if (j === at) return
    const dir = j > at ? 'in-r' : 'in-l'
    at = j
    view.innerHTML = pages[j]!.html
    view.firstElementChild?.classList.add(at === 0 && dir === 'in-r' ? 'in-0' : dir)
    box.querySelectorAll('.lsn-dots button').forEach((button, index) => {
      if (index === j) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    })
    box.querySelector('.lsn-pv')!.toggleAttribute('disabled', j === 0)
    box.querySelector('.lsn-nx')!.toggleAttribute('disabled', j === pages.length - 1)
  }
  const close = (): void => { box.close(); box.remove() }
  box.addEventListener('cancel', (event) => { event.preventDefault(); close() })
  box.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    event.stopPropagation()
    show(at + (event.key === 'ArrowRight' ? 1 : -1))
    box.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus()
  })
  box.addEventListener('click', (ev) => {
    ev.stopPropagation() // 판 밑의 지도·단추가 같이 눌리지 않게
    const t = ev.target as HTMLElement
    if (t === box) { close(); return }
    const b = t.closest<HTMLElement>('[data-lsn]')
    const a = b?.dataset['lsn']
    if (a === 'x') close()
    else if (a === 'prev') show(at - 1)
    else if (a === 'next') show(at + 1)
    else if (a === 'dot') show(Number(b!.dataset['i']))
    else if (a === 'go') { const id = b!.dataset['id'] as LessonId; close(); go(GO[id]) }
    else if (t.closest('.lsn-pic') !== null) show(at + 1 >= pages.length ? 0 : at + 1) // 그림을 누르면 다음 장
  })
  // 밀어 넘기기
  let x0: number | null = null
  box.addEventListener('pointerdown', (ev) => { x0 = ev.clientX })
  box.addEventListener('pointerup', (ev) => {
    if (x0 === null) return
    const dx = ev.clientX - x0
    x0 = null
    if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1))
  })
  show(0)
  box.showModal()
}

/**
 * 위 띠를 띄운다 — 누르면 판 · 띠 밖을 누르면 걷힘 · 정한 시간이면 걷힘 (값이 깨져도 기본값 · 상한 30초) (메모리 notices-must-dismiss)
 * 걷히면 gone 을 부른다 — 작은 붙박이 단추(syncPin)로 접혀 들어간다
 */
export function showBanner(root: HTMLElement, html: string, open: () => void, onGone: () => void = () => {}): void {
  root.querySelector('.lsn-bn')?.remove()
  root.insertAdjacentHTML('beforeend', html)
  const el = root.querySelector<HTMLElement>('.lsn-bn')
  if (el === null) return
  const v = Number(P.realm.howWinToastMs)
  const life = Number.isFinite(v) && v > 0 ? Math.min(v, 30000) : 9000
  const gone = (): void => {
    root.removeEventListener('pointerdown', outside, true)
    if (!el.isConnected || el.classList.contains('out')) return
    el.classList.add('out')
    window.setTimeout(() => el.remove(), 350)
    onGone()
  }
  const outside = (ev: Event): void => { if (!el.contains(ev.target as Node)) gone() }
  root.addEventListener('pointerdown', outside, true)
  el.addEventListener('click', (ev) => { ev.stopPropagation(); gone(); open() })
  window.setTimeout(gone, life)
}

/** 걷는다 — 뒤로가기 · 판을 새로 열 때 */
export function closeHowWin(root: HTMLElement): boolean {
  const box = root.querySelector('.lsn-box')
  if (box !== null) { box.remove(); return true }
  const bn = root.querySelector('.lsn-bn')
  if (bn !== null) { bn.remove(); return true }
  return false
}

/**
 * 진 계절 내내 지도 위에 붙는 작은 「⚔ 이기는 법」 (형 10-30: "한 번 끄면 없어져 버리잖아 · 패배한 계절에는 계속 떠 있게").
 * 알림이 아니라 단추라 저절로 걷히지 않는다 — 다음 계절이 되면(on=false) 걷힌다. 큰 띠가 떠 있는 동안은 숨는다.
 * 누르면 판의 「howwin」 손잡이가 판을 연다 (app.ts)
 */
export function syncPin(root: HTMLElement, on: boolean, art: string): void {
  const pin = root.querySelector('.lsn-pin')
  if (!on || root.querySelector('.lsn-bn:not(.out)') !== null) { pin?.remove(); return }
  if (pin !== null) return
  root.insertAdjacentHTML('beforeend', `<button class="lsn-pin" data-act="howwin" aria-label="${tr('hw.aria')}"><img src="${art}icon/war-broken-banner.png" alt=""><b>⚔ ${tr('hw.banner')}</b></button>`)
}

// 폰 그래픽 한도 (메모리 mobile-gpu-layer-limit): 부드러운 linear-gradient · filter 밝기 금지 — 둥근 그러데이션과 drop-shadow 만
export const HOWWIN_CSS = `
.ap .lsn-bn { position: absolute; left: 50%; top: calc(var(--toph) + var(--legh) + 10px); z-index: 79; transform: translateX(-50%); display: flex; align-items: center; gap: 8px;
  max-width: calc(100vw - 32px); box-sizing: border-box; padding: 6px 14px 6px 6px; border-radius: 999px; background: #2a1208f2; border: 2px solid #ffd27a; color: #ffe8b0; cursor: var(--cur-ptr, pointer);
  box-shadow: 0 0 0 0 #ffd27a88, 0 8px 22px #000b; animation: lsnIn .55s cubic-bezier(.2,1.6,.4,1) both, lsnPulse 1.6s ease-in-out .6s infinite; white-space: nowrap; }
.ap .lsn-bn.big { border-color: #ff8a6a; background: radial-gradient(ellipse at top, #5a1a0cf5, #2a1208f5); }
.ap .lsn-bn.out { animation: lsnOut .35s ease-in forwards; }
.ap .lsn-bn > b { font-family: var(--display); font-size: 19px; letter-spacing: 1px; color: #ffe08a; text-shadow: 0 2px 0 #000; }
.ap .lsn-bn .lsn-bni { width: 34px; height: 34px; flex: none; border-radius: 50%; background: #0006; padding: 2px; animation: lsnWave 1.2s ease-in-out infinite; transform-origin: 30% 90%; }
.ap .lsn-bn .lsn-bcs { display: flex; gap: 2px; min-width: 0; }
.ap .lsn-bn .lsn-bcz { width: 26px; height: 26px; object-fit: contain; border-radius: 6px; background: #0005; border: 1px solid #e0705a; }
.ap .lsn-bn .lsn-bgo { font-style: normal; color: #ffd27a; font-size: 14px; }
@keyframes lsnIn { 0% { opacity: 0; translate: 0 -24px; scale: .8; } 100% { opacity: 1; translate: 0 0; scale: 1; } }
@keyframes lsnOut { to { opacity: 0; translate: 0 -14px; } }
@keyframes lsnPulse { 0%, 100% { box-shadow: 0 0 0 0 #ffd27a88, 0 8px 22px #000b; } 50% { box-shadow: 0 0 0 8px #ffd27a00, 0 8px 22px #000b; } }
@keyframes lsnWave { 0%, 100% { rotate: -6deg; } 50% { rotate: 6deg; } }

.ap .lsn-box::backdrop { background: transparent; }
.ap .lsn-box { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; border: 0; color: inherit; display: flex; align-items: center; justify-content: center; padding: 12px 16px; box-sizing: border-box; background: #000c; animation: lsnFade .2s ease-out both; touch-action: pan-y; }
@keyframes lsnFade { from { opacity: 0; } to { opacity: 1; } }
.ap .lsn-card { position: relative; width: min(100%, 420px); max-height: 100%; box-sizing: border-box; padding: 14px 14px 10px; border-radius: 16px; background: #1f1710; border: 2px solid #c9a45a; box-shadow: 0 12px 40px #000d; overflow: hidden; }
.ap .lsn-x { position: absolute; right: 8px; top: 8px; z-index: 3; width: 36px; height: 36px; border-radius: 50%; border: 1px solid #c9a45a; background: #000a; color: #f0e2c0; font-size: 17px; cursor: var(--cur-ptr, pointer); }
.ap .lsn-pg { position: relative; display: flex; flex-direction: column; align-items: stretch; gap: 6px; }
.ap .lsn-pg.in-r { animation: lsnR .28s ease-out both; } .ap .lsn-pg.in-l { animation: lsnL .28s ease-out both; } .ap .lsn-pg.in-0 { animation: lsnFade .3s ease-out both; }
@keyframes lsnR { from { opacity: 0; translate: 40px 0; } to { opacity: 1; translate: 0 0; } }
@keyframes lsnL { from { opacity: 0; translate: -40px 0; } to { opacity: 1; translate: 0 0; } }
.ap .lsn-why { position: absolute; left: 8px; top: 8px; z-index: 2; padding: 3px 10px; border-radius: 6px; background: #b8321e; color: #fff3e0; font-style: normal; font-weight: 800; font-size: 13px; box-shadow: 0 2px 6px #000a; rotate: -4deg; }
/* 위 그림은 16:9 로 잘라 낮게 — 밑의 짠 그림과 「해 보기」까지 360×640 한 화면에 (굴리기 없음) */
.ap .lsn-pic { position: relative; width: 100%; aspect-ratio: 16 / 9; max-height: 29vh; border-radius: 12px; overflow: hidden; background: #2a1f16 center / cover no-repeat; cursor: var(--cur-ptr, pointer); }
.ap .lsn-dg { position: relative; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; align-content: center; gap: 4px 8px; min-height: 92px; padding: 8px 6px 6px; box-sizing: border-box; border-radius: 10px; background: #0007; border: 1px solid #4a3a26; }
.ap .lsn-h { margin: 2px 0 0; text-align: center; font-family: var(--display); font-size: 24px; color: #ffe08a; letter-spacing: 1px; text-shadow: 0 2px 0 #000; }
.ap .lsn-ln { margin: 0; text-align: center; font-size: 15px; color: #ece2cf; min-height: 1.45em; }
.ap .lsn-ln.why { color: #ffb49c; font-weight: 700; }
.ap .lsn-go { align-self: center; min-width: 60%; padding: 11px 18px; border-radius: 12px; border: 2px solid #ffd27a; background: radial-gradient(ellipse at top, #7a5414, #3a260c); color: #fff2cc; font-size: 17px; font-weight: 800; cursor: var(--cur-ptr, pointer); box-shadow: 0 4px 12px #000a; }
.ap .lsn-go[aria-disabled="true"] { opacity: 1; border-color: #6a5a40; background: #2a2016; color: #a99a7c; font-size: 14px; }
.ap .lsn-nav { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 8px; }
.ap .lsn-nav button { width: 54px; height: 44px; border-radius: 10px; border: 1px solid #6a5232; background: #0005; color: #f0e2c0; font-size: 22px; line-height: 1; cursor: var(--cur-ptr, pointer); }
.ap .lsn-nav button:disabled { opacity: .3; }
.ap .lsn-dots { display: flex; align-items: center; justify-content: center; min-width: 0; }
.ap .lsn-dots button { display: grid; place-items: center; width: clamp(36px, 4.8vw, 40px); height: 44px; padding: 0; border: 0; background: transparent; }
.ap .lsn-dots button::after { content: ''; width: 9px; height: 9px; border-radius: 50%; background: #8b7959; }
.ap .lsn-dots button.why::after { background: #c35940; }
.ap .lsn-dots button[aria-current]::after { background: #ffd27a; transform: scale(1.35); }
.ap .lsn-dots button.why[aria-current]::after { background: #ff7a5a; }
.ap .lsn-nav button:focus-visible { outline: 2px solid #ffd27a; outline-offset: -2px; }

/* 그림 짜기 — 병사·물건·깃발을 늘어놓는다 */
.ap .lsn-col { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; }
.ap .lsn-crowd { display: flex; align-items: flex-end; }
.ap .lsn-crowd img { width: 46px; height: 46px; object-fit: contain; margin-left: -18px; filter: drop-shadow(0 2px 2px #000c); }
.ap .lsn-crowd img:first-child { margin-left: 0; }
.ap .lsn-crowd.foe img { transform: scaleX(-1); filter: drop-shadow(0 0 3px #ff5a3a) drop-shadow(0 2px 2px #000c); }
.ap .lsn-big { width: 74px; height: 74px; object-fit: contain; filter: drop-shadow(0 3px 4px #000c); }
.ap .lsn-big.sm { position: absolute; width: 40px; height: 40px; right: -14px; top: 30px; }
.ap .lsn-big.mid { width: 60px; height: 60px; }
.ap .lsn-big.foe { filter: drop-shadow(0 0 4px #ff5a3a) drop-shadow(0 3px 4px #000c); }
.ap .lsn-big.town { width: 86px; height: 86px; }
.ap .lsn-tag { padding: 2px 8px; border-radius: 6px; background: #000b; border: 1px solid #8a7450; color: #f0e2c0; font-size: 13px; white-space: nowrap; }
.ap .lsn-tag.good { border-color: #8fd07a; color: #c8f0b4; } .ap .lsn-tag.bad { border-color: #e08a74; color: #ffc2b0; } .ap .lsn-tag.foe { border-color: #ff7a5a; color: #ffd0c0; }
.ap .lsn-vs, .ap .lsn-ar { font-style: normal; font-size: 26px; color: #ffd27a; text-shadow: 0 2px 0 #000; }
.ap .lsn-ar { animation: lsnNudge 1s ease-in-out infinite; }
@keyframes lsnNudge { 0%, 100% { translate: 0 0; } 50% { translate: 5px 0; } }
.ap .lsn-em { position: absolute; top: -26px; width: 26px; height: 26px; }
.ap .lsn-plus { flex-basis: 100%; display: flex; align-items: center; justify-content: center; gap: 4px; color: #c8f0b4; font-size: 22px; font-weight: 800; }
.ap .lsn-plus .lsn-crowd img { width: 34px; height: 34px; margin-left: -12px; }
.ap .lsn-plus .lsn-crowd img:first-child { margin-left: 0; }
.ap .lsn-fog { position: relative; display: flex; padding: 4px 6px; border-radius: 10px; background: #8a8a8a55; }
.ap .lsn-fog:not(.clear) .lsn-crowd { opacity: .25; }
.ap .lsn-fog.clear { background: #8fd07a22; box-shadow: 0 0 0 1px #8fd07a; }
.ap .lsn-q { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: 34px; font-weight: 800; color: #ffd27a; text-shadow: 0 2px 0 #000; }
.ap .lsn-row3 { display: flex; gap: 12px; }
.ap .lsn-sub { flex-basis: 100%; display: flex; justify-content: center; gap: 8px; }
.ap .lsn-col.side .lsn-crowd img { width: 40px; height: 40px; margin-left: -16px; }
.ap .lsn-col.flip .lsn-crowd { transform: scaleX(-1); }
.ap .lsn-arr { font-style: normal; font-size: 26px; color: #ffd27a; text-shadow: 0 2px 0 #000; animation: lsnNudge 1s ease-in-out infinite; }
.ap .lsn-col.flip .lsn-arr { transform: scaleX(-1); }
.ap .lsn-tri { position: relative; width: 230px; height: 176px; }
.ap .lsn-fl { position: absolute; display: flex; flex-direction: column; align-items: center; gap: 2px; }
.ap .lsn-fl img { width: 52px; height: 52px; object-fit: contain; filter: drop-shadow(0 3px 4px #000c); }
.ap .lsn-fl b { padding: 1px 6px; border-radius: 6px; background: #000b; font-size: 12.5px; color: #f0e2c0; white-space: nowrap; }
.ap .lsn-fl.t { left: 50%; top: 0; translate: -50% 0; } .ap .lsn-fl.r { right: 0; bottom: 0; } .ap .lsn-fl.l { left: 0; bottom: 0; }
.ap .lsn-tsv { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.ap .lsn-tsv path:not([fill]) { fill: none; stroke: #ffd27a; stroke-width: 5; stroke-linecap: round; filter: drop-shadow(0 2px 1px #000); }

/* 짠 그림을 그림 밑에 작게 */
.ap .lsn-dg .lsn-crowd img { width: 34px; height: 34px; }
.ap .lsn-dg .lsn-crowd img:not(:first-child) { margin-left: -13px; }
.ap .lsn-dg .lsn-big { width: 52px; height: 52px; }
.ap .lsn-dg .lsn-big.mid { width: 40px; height: 40px; }
.ap .lsn-dg .lsn-big.town { width: 60px; height: 60px; }
.ap .lsn-dg .lsn-big.sm { width: 28px; height: 28px; right: -10px; top: 20px; }
.ap .lsn-dg .lsn-vs, .ap .lsn-dg .lsn-ar, .ap .lsn-dg .lsn-arr { font-size: 20px; }
.ap .lsn-dg .lsn-tag { padding: 1px 6px; font-size: 12px; }
.ap .lsn-dg .lsn-em { top: -8px; width: 20px; height: 20px; }
.ap .lsn-dg .lsn-plus { font-size: 17px; }
.ap .lsn-dg .lsn-plus .lsn-crowd img { width: 26px; height: 26px; }
.ap .lsn-dg .lsn-plus .lsn-crowd img:not(:first-child) { margin-left: -10px; }
.ap .lsn-dg .lsn-q { font-size: 26px; }
.ap .lsn-dg .lsn-col.side .lsn-crowd img { width: 30px; height: 30px; }
.ap .lsn-dg .lsn-col.side .lsn-crowd img:not(:first-child) { margin-left: -12px; }
.ap .lsn-dg .lsn-tri { width: 172px; height: 128px; }
.ap .lsn-dg .lsn-fl img { width: 36px; height: 36px; }
.ap .lsn-dg .lsn-fl b { font-size: 11px; }
/* 마지막 장 — 성에 든 몇 ⚔ 대군 · 버티기 ▶ 적 곡식 ▶ 사기 ▶ 추격 */
.ap .lsn-few { display: flex; align-items: center; gap: 6px; }
.ap .lsn-fort { position: relative; display: flex; }
.ap .lsn-dg .lsn-fort .lsn-crowd { position: absolute; left: 50%; bottom: 22px; translate: -50% 0; }
.ap .lsn-dg .lsn-fort .lsn-crowd img { width: 24px; height: 24px; }
.ap .lsn-dg .lsn-fort .lsn-crowd img:not(:first-child) { margin-left: -6px; }
.ap .lsn-dg.few .lsn-few .lsn-col .lsn-crowd img { width: 30px; height: 30px; }
.ap .lsn-dg.few .lsn-few .lsn-col .lsn-crowd img:not(:first-child) { margin-left: -14px; }
.ap .lsn-steps { flex-basis: 100%; display: flex; align-items: flex-end; justify-content: center; gap: 2px; }
.ap .lsn-stp { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0; }
.ap .lsn-dg.few .lsn-stp .lsn-big.mid { width: 36px; height: 36px; }
.ap .lsn-dg.few .lsn-tag { padding: 1px 4px; font-size: 11px; }
.ap .lsn-burn { position: relative; display: inline-flex; }
.ap .lsn-dg .lsn-burn .lsn-big.sm { width: 24px; height: 24px; right: -8px; top: 12px; }
.ap .lsn-sa { font-style: normal; font-size: 12px; color: #ffd27a; padding-bottom: 22px; animation: lsnNudge 1s ease-in-out infinite; }
.ap .lsn-pg[data-id="few"] .lsn-pic { aspect-ratio: 2 / 1; }
.ap .lsn-hist { margin: 0; padding: 5px 8px; border-radius: 8px; background: #2a1f16; border-left: 3px solid #c9a45a; font-size: 12.5px; line-height: 1.4; color: #e6d6b4; word-break: keep-all; }
.ap .lsn-hist b { display: block; color: #ffe08a; }
.ap .lsn-hist small { display: block; margin-top: 2px; font-size: 10.5px; color: #a99a7c; }

/* 진 계절 내내 붙는 작은 단추 — 「?」(길 보기) 밑 오른쪽 */
.ap .lsn-pin { position: absolute; right: 12px; top: calc(var(--toph) + var(--legh) + 56px); z-index: 5; display: flex; align-items: center; gap: 4px; padding: 3px 10px 3px 3px; border-radius: 999px;
  border: 1.5px solid #ffd27a; background: #2a1208eb; color: #ffe08a; font: inherit; font-size: 14px; white-space: nowrap; cursor: var(--cur-ptr, pointer); box-shadow: 0 4px 12px #000a;
  animation: lsnPinIn .5s cubic-bezier(.2,1.5,.4,1) both, lsnPinGlow 2.4s ease-in-out .6s infinite; }
.ap .lsn-pin img { width: 26px; height: 26px; border-radius: 50%; background: #0006; }
.ap .lsn-pin b { font-family: var(--display); letter-spacing: .5px; text-shadow: 0 1px 0 #000; }
.ap.choosing .lsn-pin, .ap.war-open .lsn-pin { display: none; }
@keyframes lsnPinIn { 0% { opacity: 0; scale: 1.7; translate: -28vw -10px; } 100% { opacity: 1; scale: 1; translate: 0 0; } }
@keyframes lsnPinGlow { 0%, 100% { box-shadow: 0 4px 12px #000a, 0 0 0 0 #ffd27a66; } 50% { box-shadow: 0 4px 12px #000a, 0 0 0 6px #ffd27a00; } }
/* 컴퓨터(마우스) — 오른쪽 구석에선 눈에 안 띈다 → 위 가운데에 크게 (형 10-30: "PC에서 할때 이기는 법이 우상단에 있어서 눈에 안띄어") */
@media (hover: hover) and (pointer: fine) and (min-width: 900px) {
  .ap .lsn-pin { right: auto; left: 50%; top: calc(var(--toph) + var(--legh) + 10px); transform: translateX(-50%); gap: 10px; padding: 6px 22px 6px 6px; border-width: 2px; font-size: 24px;
    animation: lsnPinDrop .55s cubic-bezier(.2,1.6,.4,1) both, lsnPinGlow 2.4s ease-in-out .6s infinite; }
  .ap .lsn-pin img { width: 48px; height: 48px; }
  .ap .lsn-pin b { letter-spacing: 1px; }
}
/* 가로폰은 일러스트와 도해를 나란히 보여 페이지 이동 줄까지 한 화면에 둔다. */
@media (orientation: landscape) and (max-height: 550px) {
  .ap .lsn-card { width: min(100%, 800px); padding: 10px 12px 6px; }
  .ap .lsn-pg { display: grid; grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr); grid-template-areas: "pic diagram" "pic title" "pic line" "pic action"; gap: 4px 12px; align-items: center; }
  .ap .lsn-pg[data-id="few"] { grid-template-areas: "pic diagram" "history title" "history line" "history action"; }
  .ap .lsn-pg .lsn-pic, .ap .lsn-pg[data-id="few"] .lsn-pic { grid-area: pic; align-self: stretch; aspect-ratio: auto; max-height: none; min-height: 80px; }
  .ap .lsn-dg { grid-area: diagram; }
  .ap .lsn-h { grid-area: title; font-size: 20px; }
  .ap .lsn-ln { grid-area: line; font-size: 14px; }
  .ap .lsn-go { grid-area: action; justify-self: center; padding: 7px 14px; }
  .ap .lsn-hist { grid-area: history; align-self: start; margin: 0; }
  .ap .lsn-x { left: 16px; right: auto; top: 14px; }
  .ap .lsn-why { left: auto; right: 54%; }
  .ap .lsn-nav { max-width: 540px; margin: 5px auto 0; }
}
@keyframes lsnPinDrop { 0% { opacity: 0; translate: 0 -24px; scale: .8; } 100% { opacity: 1; translate: 0 0; scale: 1; } }
@media (prefers-reduced-motion: reduce) { .ap .lsn-pin { animation: none; } }
`
