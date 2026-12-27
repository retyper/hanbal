/**
 * 전략 회의의 안건 — 장수들이 저마다 제 생각을 펴고, 군주가 안건마다 하나를 고른다 (형 10-29: "장수 얼굴이 나오고 하나씩 대사 치듯 ·
 * 이 고을에 가까운 타국 고을이 있어 다 비우면 위험하니 7할만 · 적의 경계가 강해 기습은 위험하니 대로로 · ○○국은 호전적이니 먼저 치게 두고 ·
 * 저는 밤눈이 밝아 기습에 능하니 저를 믿고 맡겨 주십시오 · 충돌하지 않는 안건도, 충돌하는 안건도 · 마지막에 한 번 누르면 다 이루어지게").
 *
 * 안건 넷 — 때(지금 칠까 기다릴까) · 군사(다 데려갈까 남겨 둘까) · 길(어느 길로 · 누가 이끄나) · 군량. 판의 사정이 걸릴 때만 선다.
 * 한 안건 안의 말은 서로 갈린다(하나만 고른다). 안건끼리는 겹치지 않는다(때를 「기다린다」로 고르면 나머지는 쓰이지 않는다).
 *
 * 누가 어느 편에 서나 — 그 사람다워야 한다 (형 10-29: "장수 인물 특성과의 적절성"):
 *   밀어붙이는 쪽(지금 친다 · 모두 데려간다 · 우리가 세니 대로)은 거친 이(bold) — 겁쟁이·신중한 이는 그 편에 서지 않는다
 *   기다리자 · 적이 지킬 길목을 읽는 말은 지략이 cnReadRyak 넘는 이 · 남겨 지키자는 통솔 높고 신중한 이 · 군량은 내정 높은 이
 *   「우리가 더 세다」는 판세를 알 때만(m.win) — 모르면 그 말을 하지 않는다
 *   특성 길(밤눈·물길잡이·산사람)로 나서는 이는 겁쟁이가 아니고, 그 군대를 이끌거나 이끌 수 있을 때만 「맡겨 달라」
 *   군사를 나눌 수 없으면(양쪽 splitMin · 군대 armyMax) 「몇 할만」을 내놓지 않는다
 * 말은 council-says.ts (결마다 · 특성마다). 판에는 손대지 않는다(읽기만).
 */
import { guardAdjust, guardWeights, type GuardWhy } from '../../realm/council.ts'
import { headcount, wholeCrew, type UnitKind } from '../../realm/battle.ts'
import { turnsLabel, turnWord } from '../../realm/data/prose.ts'
import { blockedWhy, isMonsoon, seasonOf, seasons } from '../../realm/calendar.ts'
import { relationOf } from '../../realm/diplomacy.ts'
import { met } from '../../realm/discovery.ts'
import { movesSeen as movesOf, type ApproachMove, type Move } from '../../realm/estimate.ts'
import { hasTrait, isAway, isRuler } from '../../realm/heroes.ts'
import { foeAlliesWhenStruck, lastBattleVs } from '../../realm/memory.ts'
import { forceOf, marchTurns, otherEnd, rationTurns } from '../../realm/season.ts'
import type { Approach, Army, Hero, Order, Realm } from '../../realm/types.ts'
import { P } from '../../tune/params.ts'
import { councilFact, grainSeen, heroRouteFact, heroSplitFact, lostLast, nationRouteFacts, nationSplitFact, plotFact, whenSaid, type RouteFact } from './council-recall.ts'
import { schemeSay, type Scheme } from './council-schemes.ts'
import { fightSure } from './feel.ts'
import { askOf, fill, introOf, pickIdx, sageuk, sayOf, VOLUNTEER, type Move as SayMove } from './council-says.ts'
import { voiceKind } from './voice.ts'
import { lazyList, lazyTable, lazyTree, t as tr, type Key } from '../../i18n/index.ts'

/** 고르면 출정 판에 무엇이 걸리나 */
export type Choice =
  | { readonly k: 'take'; readonly share: number }
  | { readonly k: 'route'; readonly ap: Approach; readonly lead?: string }
  | { readonly k: 'ration'; readonly extra: number }
  | { readonly k: 'wait' }
  | { readonly k: 'go' }
  /** 치지 않는다 — 이번 출정을 거둔다 (먼 갈 곳도) */
  | { readonly k: 'hold' }
  /** 공작을 먼저 — 이번 계절은 떠나지 않고 그 공작을 건다 (방화 · 이간). agent 는 미리 고른 이(없으면 고용 밀정) · grain 은 그 값 */
  | { readonly k: 'plot'; readonly op: 'burn' | 'sow'; readonly target: string; readonly other?: string; readonly agent: string | null; readonly grain: number }
  /** 두 갈래로 — 다른 우리 군대(army)가 from 에서 edge 로 같은 계절에 닿는다 (협공) */
  | { readonly k: 'pincer'; readonly army: string; readonly edge: string; readonly from: string }

export interface Voice {
  /** 말한 장수 — null 이면 군주 스스로의 뜻(얼굴 없는 카드) */
  readonly hero: Hero | null
  /** 아뢰는 말 (두세 문장) */
  readonly line: string
  /** 고르면 붙는 짧은 이름 — 결정 카드 · 정리 */
  readonly label: string
  readonly opt: Choice
  /** 어느 처지의 말인가 (시험 · 말이 그 사람다운지 본다) · recall 은 지난 싸움의 길을 드는 말 */
  readonly move?: SayMove | Scheme | 'volunteer' | 'recall'
  /** 안의 종류 — 장수의 기억(council)에 적는 이름 (없으면 opt 로 셈한다 · howOf) */
  readonly how?: string
  /** 지난 회의에서 이 장수의 말을 따라 잘 됐다 — 얼굴에 금빛 테 */
  readonly proven?: boolean
  /** 지난 회의에서 이 장수의 말이 빗나갔다 — 머뭇거린다 */
  readonly doubt?: boolean
}

export type AgendaId = 'ally' | 'plot' | 'wait' | 'sky' | 'pincer' | 'keep' | 'route' | 'ration'
export interface Agenda {
  readonly id: AgendaId
  readonly title: string
  readonly voices: readonly Voice[]
}

export interface CouncilCtx {
  /** 이 장수가 이 군대를 이끌 수 있나 (그 고을에 있고 쉬는 중) */
  readonly canLead: (id: string) => boolean
  /** 지금 고른 군량의 더 챙김 · 그 군량값 · 이 군대가 쓸 수 있는 곡식 (끊긴 고을이면 그 고을 것 · 우리 땅 밖이면 0 · season.rationGrainOf) */
  readonly rationNow: number
  readonly rationCost: (extra: number) => number
  readonly grain: number
  /** 고른 길로 닿기까지의 턴 (산기슭이면 더 걸린다 · season.tripTurns) — 없으면 길 그대로 */
  readonly trip?: number
  /** 이번 계절 이 공작을 걸 수 있나 — 보낼 이(가장 솜씨 좋은 쉬는 장수 · 없으면 고용 밀정 null)와 값. 못 걸면 null (자리·곡식·사람) */
  readonly plotHand?: (op: 'burn' | 'sow', target: string, other?: string) => { readonly agent: string | null; readonly grain: number } | null
  /** 이 군대를 두 갈래의 다른 한쪽으로 부를 수 있나 (이번 계절 다른 곳으로 걸어 둔 군대는 빼고) */
  readonly armyFree?: (id: string) => boolean
  /** 이번 계절 떠나는 장수 (원정을 고른 이) — 회의에 앉지 않는다. 이미 떠나 있는 이는 판이 안다 (heroes.isAway) */
  readonly leaving?: (id: string) => boolean
  /** 회의를 열 때 머리에 보인 판세 — 군대 전부에 함께 싸울 우리 군대까지 더한 것 (모르면 null) · 비우면 이 군대 전부의 판세 */
  readonly openWin?: Move['win']
}

/** 안의 종류 — 장수의 기억에 적는 이름 (길 · keep · all · wait · go · hold · burn · sow · pincer · more · same) */
export function howOf(v: Voice): string {
  if (v.how !== undefined) return v.how
  const o = v.opt
  switch (o.k) {
    case 'take': return o.share >= 1 ? 'all' : 'keep'
    case 'route': return o.ap
    case 'ration': return 'ration'
    case 'plot': return o.op
    default: return o.k
  }
}

const AP_NAME: Readonly<Record<Approach, string>> = lazyTable('apName', ['road', 'night', 'ford', 'ridge', 'cliff'])
/** 결정 띠의 짧은 길 이름 */
export const APPROACH_SHORT = AP_NAME
/** 전략 회의의 바탕 그림 — 군막 안 (public/realm/event · 챗지피티 10-29) */
export const COUNCIL_ART = 'event-war-council'
/** 고른 안의 짧은 이름 */
const AP_LABEL: Readonly<Record<Approach, string>> = lazyTable('apLabel', ['road', 'night', 'ford', 'ridge', 'cliff'])
/** 적이 지킬 길목을 읽은 말 */
const GUARD_SAY: Readonly<Record<Approach, readonly string[]>> = lazyTree('guard', { road: 2, night: 2, ford: 2, ridge: 2, cliff: 2 })
/** 그 길목을 지킬 까닭 — 읽은 장수가 함께 말한다 */
const WHY_SAY: Readonly<Record<GuardWhy, (foe: string, cmd: string | null) => string>> = {
  repeat: () => tr('agenda.why.repeat'),
  trait: (_f, cmd) => (cmd !== null ? tr('agenda.why.traitCmd', { cmd }) : tr('agenda.why.trait')),
  mind: (foe) => tr('agenda.why.mind', { foe }),
  land: () => tr('agenda.why.land'),
}

/** 지키는 쪽의 장수 — 그 고을에 선 적 군대 가운데 지략이 가장 높은 이 (council-lines 와 같은 셈) */
function foeCmd(r: Realm, to: string, def: string): Hero | null {
  const hs = Object.values(r.armies).filter((x) => x.at === to && x.march === null && x.faction === def && x.hero !== null).map((x) => r.heroes[x.hero!]).filter((h): h is Hero => h !== undefined)
  return hs.sort((x, y) => y.ryak - x.ryak || (x.id < y.id ? -1 : 1))[0] ?? null
}

/**
 * 회의에 앉는 이 — 이 군대의 장수, 그 밖에 지략·통솔이 높은 우리 장수 (군주 빼고) · 넷까지.
 * 원정 가 있거나 이번 계절 떠나는 이는 없다 (형 11-02: "자꾸 원정 나간 장수가 군사회의에 등장")
 */
function members(r: Realm, me: string, a: Army, ctx: CouncilCtx): Hero[] {
  const here = (h: Hero): boolean => h.status === 'free' && !isAway(r, h.id) && ctx.leaving?.(h.id) !== true
  const lead0 = a.hero !== null ? r.heroes[a.hero] : undefined
  const lead = lead0 !== undefined && here(lead0) ? lead0 : undefined
  const others = Object.values(r.heroes)
    .filter((h) => h.faction === me && here(h) && h.id !== lead0?.id && !isRuler(r, h.id))
    .sort((x, y) => y.ryak + y.tong - (x.ryak + x.tong) || (x.id < y.id ? -1 : 1))
  return [...(lead !== undefined ? [lead] : []), ...others].slice(0, 4)
}

/** 겁쟁이 · 신중한 이 — 밀어붙이는 편에 서지 않는다 */
const timid = (h: Hero): boolean => hasTrait(h, 'coward') || hasTrait(h, 'careful')
/** 거친 이 — 밀어붙이자는 쪽 */
export const bold = (h: Hero): boolean => !timid(h)
  && (['m-gruff', 'm-young', 'w-bright', 'm-knight', 'm-veteran'].includes(voiceKind(h)) || hasTrait(h, 'drinker') || hasTrait(h, 'hundred') || hasTrait(h, 'ironhand') || h.mu >= 8)
/** 차분한 이 — 기다리자 · 남겨 두자는 쪽에 더 어울린다 */
const calm = (h: Hero): boolean => timid(h) || hasTrait(h, 'steadfast') || ['m-sage', 'm-elder', 'w-cool', 'w-shaman', 'w-knight', 'w-matron'].includes(voiceKind(h))
const best = (hs: readonly Hero[], f: (h: Hero) => number): Hero | undefined => [...hs].sort((x, y) => f(y) - f(x) || (x.id < y.id ? -1 : 1))[0]

/** 우리 땅 곁의 남의 군사 — 그 나라 · 고을 · 머릿수 (동맹·화친은 빼고 · skip 고을은 셈하지 않는다 — 칠 곳을 지키는 군사는 우리와 맞붙는다) */
function threatsNear(r: Realm, me: string, node: string, skip: string | null = null): Array<{ faction: string; at: string; men: number }> {
  const out: Array<{ faction: string; at: string; men: number }> = []
  for (const ed of Object.values(r.edges)) {
    const o = otherEnd(ed, node)
    if (o === null || o === skip) continue
    for (const x of Object.values(r.armies)) {
      if (x.at !== o || x.faction === me || x.lent !== undefined) continue
      const st = relationOf(r, me, x.faction).state
      if (st === 'ally' || st === 'truce') continue
      out.push({ faction: x.faction, at: o, men: headcount(forceOf(r, x)) })
    }
  }
  return out.sort((x, y) => y.men - x.men || (x.at < y.at ? -1 : 1))
}

/** 머릿수를 말로 — 남의 군사는 대강 (ODDS: 남의 속은 범위·말) */
const sizeWord = (theirs: number, ours: number): string => tr(theirs >= ours ? 'agenda.size.more' : theirs * 2 >= ours ? 'agenda.size.even' : 'agenda.size.some')

/** 이 몫으로 나누면 몇 명이 떠나나 — 화면(app.applyVoice)과 같은 셈 */
export const takeCount = (a: Army, share: number): number => (Object.entries(a.mix) as Array<[UnitKind, number]>).reduce((s, [k, n]) => s + takeOf(k, n, share), 0)
/** 한 병종에서 이 몫으로 떼는 사람 — 투석기는 한 대씩 (엔진 season.splitArmy 가 내림한 대 수로 떼는 것과 같은 셈) */
export const takeOf = (k: UnitKind, n: number, share: number): number => (share >= 1 ? n : k === 'catapult' ? wholeCrew(n * share) : Math.round(n * share))
/** 그 나라와 손잡은 나라들 — 살아 있고 우리가 아는 나라 · 우리와도 손잡은 나라는 뺀다 · 땅이 큰 차례 */
function alliesOf(r: Realm, me: string, def: string): string[] {
  const size = (f: string): number => Object.values(r.nodes).filter((n) => n.owner === f).length
  return Object.keys(r.factions).sort()
    .filter((f) => f !== me && f !== def && size(f) > 0 && met(r, me, f) && relationOf(r, def, f).state === 'ally' && relationOf(r, me, f).state !== 'ally')
    .sort((x, y) => size(y) - size(x) || (x < y ? -1 : 1))
}

/** 그 나라가 우리와 땅을 맞댔나 */
function bordersUs(r: Realm, me: string, f: string): boolean {
  return Object.values(r.edges).some((ed) => {
    const a = r.nodes[ed.a]?.owner
    const b = r.nodes[ed.b]?.owner
    return (a === me && b === f) || (a === f && b === me)
  })
}

/** 두 갈래의 다른 한쪽 — 이 군대 말고 쉬는 우리 군대 가운데 다른 길로 같은 계절에 칠 곳에 닿는 가장 큰 군대 */
function pincerArmy(r: Realm, me: string, a: Army, m: Move, ctx: CouncilCtx): { army: Army; edge: string; from: string } | null {
  let top: { army: Army; edge: string; from: string; men: number } | null = null
  for (const b of Object.values(r.armies).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    if (b.faction !== me || b.id === a.id || b.march !== null || b.lent !== undefined) continue
    if (ctx.armyFree !== undefined && !ctx.armyFree(b.id)) continue
    const men = headcount(forceOf(r, b))
    if (men < P.realm.splitMin) continue
    const mv = movesOf(r, me, b).find((x) => x.to === m.to && x.edge.id !== m.edge.id && x.seasons === m.seasons && x.blocked === null && x.hostile)
    if (mv === undefined) continue
    if (top === null || men > top.men) top = { army: b, edge: mv.edge.id, from: b.at, men }
  }
  return top === null ? null : { army: top.army, edge: top.edge, from: top.from }
}

/** 나라 수를 말로 — 두 나라 · 세 나라 */
const countWord = (n: number): string => (n >= 1 && n <= 5 ? tr(`agenda.count.${n}` as Key) : String(n))

/** 지난 길의 말을 맺는 한 마디 — 그 길로 이겼으니 이번에도 */
const RECALL_ASK: readonly string[] = lazyList('recallAsk', 2)
/** 지난 떠남으로 남기자는 말 — 이웃에 보이는 적이 없어도. 털린 일 뒤엔 되풀이하지 말자고, 남기고도 이긴 일 뒤엔 이번에도 그리하자고 (비평 12-27) */
const KEEP_RECALL: readonly string[] = lazyList('keepRecall', 2)
const KEEP_RECALL_WON: readonly string[] = lazyList('keepRecallWon', 2)
/** 사실 한 마디를 말 앞에 — 사극 말투로 */
const withWhy = (why: string, line: string): string => (why !== '' ? `${sageuk(why)} ${line}` : line)

/**
 * 이 출정의 안건들 — 적 고을을 칠 때만. 안건마다 말이 둘 이상(장수 둘, 또는 장수 하나와 군주의 뜻)일 때만 선다.
 * a 는 군대 전부 · m · moves 는 출정할 무리의 힘으로 셈한 것 (app.sortieProbe)
 *
 * 차례: 동맹(치지 말자 · 기다리자 · 이간) → 먼저 공작 → 때(기다릴까 · 동맹 안건이 서면 뺀다) → 두 갈래 → 군사 → 길 → 군량.
 * 앞의 셋(동맹 · 공작 · 때)에서 떠나지 않기로 고르면 나머지는 쓰이지 않는다.
 * 까닭은 기억에서 (council-recall) — 그 일을 겪은 장수가 먼저 말하고, 없으면 나라의 장부로. 사실이 없으면 지금 말 그대로.
 * 판세가 「압도」로 보이면 이기는 길(공작 · 때 · 두 갈래 · 길 · 군량)은 묻지 않는다. 이겨도 달라지는 것 하나만 남긴다: 그 나라의 동맹까지 적이 되나,
 * 아니면 비운 고을을 곁의 적이 노리나 (비평 12-27: 「압도」인 마지막 고을에 안건 셋 · 형 11-11: 압도적이면 군사회의 없이)
 */
export function councilAgendas(r: Realm, me: string, a: Army, m: Move, moves: readonly ApproachMove[], ctx: CouncilCtx): Agenda[] {
  const node = r.nodes[m.to]
  const def = node?.owner ?? null
  if (node === undefined || def === null || def === me || !m.hostile) return []
  const foe = r.factions[def]?.name ?? ''
  const here = r.nodes[a.at]?.name ?? ''
  const there = node.name
  const ours = headcount(forceOf(r, a))
  const seats = members(r, me, a, ctx)
  if (seats.length === 0) return []
  const out: Agenda[] = []
  const used = new Set<string>()
  const pickSeat = (f: (h: Hero) => number, ok: (h: Hero) => boolean = () => true, from: Set<string> = used): Hero | undefined => {
    const h = best(seats.filter((x) => !from.has(x.id) && ok(x)), f)
    if (h !== undefined) from.add(h.id)
    return h
  }
  const base = { foe, here, there, turn: turnWord(r), seasons: turnsLabel(r, m.seasons), all: tr('chr.men', { n: ours.toLocaleString('ko-KR') }) }
  // 맞서는 이 — 겁쟁이·신중한 이가 아니면 누구든, 거친 이가 먼저 (한 사람만 말하면 회의가 아니다 · 형 10-29: "대사가 한 줄밖에 안 뜬다")
  const counter = (from: Set<string> = used): Hero | undefined => pickSeat((h) => h.mu + (bold(h) ? 5 : 0), (h) => !timid(h), from)
  const say = (h: Hero, move: SayMove, v: Readonly<Record<string, string>> = {}): string => sayOf(h, move, { ...base, ...v }, r.season)
  const sly = (h: Hero): number => (voiceKind(h) === 'w-sly' ? 3 : 0)
  // 무엇을 물을지는 군대 전부의 판세로 정한다 — 회의를 열 때 보인 그 판세다. 떠날 무리(m)로 재면 「7할만」을 고른 뒤 판세가 내려앉아
  // 숨긴 안건이 앞에 끼어들고 「군사를 얼마나」를 두 번 물었다 (검수 12-27)
  const win = ctx.openWin !== undefined ? ctx.openWin : movesOf(r, me, a).find((x) => x.edge.id === m.edge.id)?.win ?? null
  const sure = win !== null && fightSure(win[0], win[1])

  // ⓪-1 동맹 — 칠 나라가 튼튼한 동맹을 끼고 있으면: 치지 말자 · 때를 기다리자 · 이간하자 (거친 이는 그래도 치자)
  const allies = alliesOf(r, me, def)
  const struck = foeAlliesWhenStruck(r, me, def)
  const lastB = lastBattleVs(r, { faction: me }, def)
  const near = allies.filter((f) => bordersUs(r, me, f))
  const burned = struck !== null && struck >= 1 && lastB !== null && !lastB.on && lastB.res === 'lost' && r.season - lastB.s <= seasons(r, P.realm.cnMemAge)
  if (allies.length > 0 && (near.length > 0 || allies.length >= 2 || burned)) {
    const ally = near[0] ?? allies[0]!
    const allyName = r.factions[ally]?.name ?? ''
    const v = { ...base, ally: allyName }
    const why = burned ? tr('agenda.why.burned', { when: whenSaid(r, lastB!.s), foe, n: countWord(struck!) })
      : near.length > 0 ? tr('agenda.why.near', { ally: allyName })
        : tr('agenda.why.allied', { foe, n: countWord(allies.length) })
    const mine = new Set<string>()
    const voices: Voice[] = []
    let said = false
    const line = (h: Hero, sc: Scheme): string => { const t = schemeSay(h, sc, v, r.season, said ? '' : why); said = true; return t }
    // 세 카드(치지 않는다 · 때를 기다린다 · 이간)는 늘 — 그 편에 설 장수가 없으면 군주의 뜻(얼굴 없는 카드)으로. 거친 이가 남으면 「그래도 친다」
    const holder = pickSeat((h) => h.ryak + (calm(h) ? 3 : 0) + (timid(h) ? 2 : 0) - (bold(h) ? 4 : 0), (h) => !bold(h), mine)
    voices.push(holder !== undefined
      ? { hero: holder, label: tr('agenda.l.hold'), move: 'allyHold', line: line(holder, 'allyHold'), opt: { k: 'hold' } }
      : { hero: null, label: tr('agenda.l.hold'), line: tr('agenda.s.hold'), opt: { k: 'hold' } })
    const waiter = pickSeat((h) => h.ryak + (calm(h) ? 2 : 0) - (bold(h) ? 3 : 0), (h) => !bold(h) || h.ryak >= P.realm.cnReadRyak, mine)
    voices.push(waiter !== undefined
      ? { hero: waiter, label: tr('agenda.l.wait'), move: 'allyWait', line: line(waiter, 'allyWait'), opt: { k: 'wait' } }
      : { hero: null, label: tr('agenda.l.wait'), line: tr('agenda.s.wait', { turn: turnWord(r) }), opt: { k: 'wait' } })
    const [x, y] = def < ally ? [def, ally] : [ally, def]
    const hand = ctx.plotHand?.('sow', x, y) ?? null
    if (hand !== null) {
      const sower = pickSeat((h) => h.ryak + sly(h), (h) => h.ryak >= P.realm.cnReadRyak || sly(h) > 0, mine)
      const opt: Choice = { k: 'plot', op: 'sow', target: x, other: y, agent: hand.agent, grain: hand.grain }
      voices.push(sower !== undefined
        ? { hero: sower, label: tr('agenda.l.sow'), move: 'allySow', line: line(sower, 'allySow'), opt }
        : { hero: null, label: tr('agenda.l.sow'), line: tr('agenda.s.sow', { foe, ally: allyName }), opt })
    }
    const hot = counter(mine)
    // 「그래도 친다」는 늘 — 거친 이가 없으면 군주의 뜻(얼굴 없는 카드)으로 (형 11-10: "치지 않는다·때를 기다린다·이간밖에 없어 강행할 수가 없음")
    voices.push(hot !== undefined && bold(hot)
      ? { hero: hot, label: tr('agenda.l.go'), move: 'allyGo', line: line(hot, 'allyGo'), opt: { k: 'go' } }
      : { hero: null, label: tr('agenda.l.go'), line: tr('agenda.s.go', { ally: allyName }), opt: { k: 'go' } })
    // 장수가 아무도 말하지 않으면 회의가 아니다
    if (voices.some((x2) => x2.hero !== null)) {
      out.push({ id: 'ally', title: tr('agenda.t.ally', { ally: allyName, foe }), voices })
    }
  }

  // ⓪-2 먼저 공작 — 저들의 곳간이 그득한 것을 보았거나(정찰) 공작 뒤에 친 싸움이 잘 됐으면: 이번 계절은 곳간에 불을 놓고 다음에 치자
  const seen = grainSeen(r, me, def)
  const rich = seen !== null && seen.v >= P.realm.cnPlotRich
  const burnHand = ctx.plotHand?.('burn', def) ?? null
  if (!sure && burnHand !== null && met(r, me, def)) {
    const nationPlot = plotFact(r, me, def, null)
    if (rich || nationPlot !== '') {
      const mine = new Set<string>()
      // 그 나라에 공작을 먹여 본 이가 먼저 — 없으면 지략 높은 이 (꾀돌이 · 차분한 이가 앞)
      const did = seats.find((h) => plotFact(r, me, def, h.id) !== nationPlot)
      const plotter = did ?? pickSeat((h) => h.ryak + sly(h) + (calm(h) ? 1 : 0) - (bold(h) ? 3 : 0), (h) => h.ryak >= P.realm.cnReadRyak, mine)
      if (plotter !== undefined) {
        mine.add(plotter.id)
        const own = plotFact(r, me, def, plotter.id)
        const why = rich ? `${tr('agenda.why.rich', { when: whenSaid(r, seen!.s), foe })}${own !== nationPlot ? ` ${own}` : ''}` : own
        const voices: Voice[] = [{ hero: plotter, label: tr('agenda.l.burn'), move: 'plotAdvise', line: schemeSay(plotter, 'plotAdvise', base, r.season, why), opt: { k: 'plot', op: 'burn', target: def, agent: burnHand.agent, grain: burnHand.grain } }]
        const hot = counter(mine)
        voices.push(hot !== undefined
          ? { hero: hot, label: tr('agenda.l.strike'), move: 'plotAgainst', line: schemeSay(hot, 'plotAgainst', base, r.season), opt: { k: 'go' } }
          : { hero: null, label: tr('agenda.l.strike'), line: tr('agenda.s.noFire'), opt: { k: 'go' } })
        out.push({ id: 'plot', title: tr('agenda.t.burn'), voices })
      }
    }
  }

  // ① 때 — 호전적인 나라가 우리 땅 곁에 큰 군사를 두었으면, 먼저 치게 두고 성에서 맞아 힘을 뺀 뒤에 치자 (동맹 안건이 섰으면 거기에 기다림이 있다)
  const nearFoe = new Map<string, number>()
  for (const n of Object.values(r.nodes)) {
    if (n.owner !== me) continue
    for (const t of threatsNear(r, me, n.id)) if (t.faction === def) nearFoe.set(t.at, Math.max(nearFoe.get(t.at) ?? 0, t.men))
  }
  const foeMen = [...nearFoe.values()].reduce((s, n) => s + n, 0)
  if (!sure && !out.some((x) => x.id === 'ally') && r.factions[def]?.mind === 'greedy' && foeMen >= ours * P.realm.cnWaitFoe) {
    const wise = pickSeat((h) => h.ryak + (calm(h) ? 2 : 0) - (bold(h) ? 2 : 0), (h) => h.ryak >= P.realm.cnReadRyak)
    if (wise !== undefined) {
      const voices: Voice[] = [{ hero: wise, label: tr('agenda.l.waitS'), move: 'waitAdvise', line: say(wise, 'waitAdvise', { size: sizeWord(foeMen, ours) }), opt: { k: 'wait' } }]
      const hot = counter()
      voices.push(hot !== undefined
        ? { hero: hot, label: tr('agenda.l.now'), move: 'waitAgainst', line: say(hot, 'waitAgainst'), opt: { k: 'go' } }
        : { hero: null, label: tr('agenda.l.now'), line: tr('agenda.s.noWait', { turn: turnWord(r) }), opt: { k: 'go' } })
      out.push({ id: 'wait', title: tr('agenda.t.wait'), voices })
    }
  }

  // ①-3 하늘 — 한 번 기다리면 날씨가 돕는다 (형 11-05: "군사회의도 더 다양한 제안 · 쌓이는 게 아니라 다양성"):
  //   장마 끝물(지금 떠나면 길이 늘고 다음 턴엔 아니다) · 해자를 두른 고을에 기다리면 해자가 언 겨울에 닿는다 (fortMoat 는 겨울에 안 걸린다)
  //   지금 떠나도 다음에 떠나도 길이 막히지 않을 때만 · 다른 「때」 안건(동맹 · 기다림)이 섰으면 그쪽에 기다림이 있다
  if (!sure && !out.some((x) => x.id === 'ally' || x.id === 'wait') && blockedWhy(m.edge, r, r.season + 1) === null) {
    const t1 = r.season + 1
    const now = marchTurns(r, m.edge)
    const later = marchTurns(r, m.edge, t1)
    const mud = isMonsoon(r) && later < now
    const ice = !mud && node.tags.includes('moat') && seasonOf(r, r.season + now) !== 'winter' && seasonOf(r, t1 + later) === 'winter'
    if (mud || ice) {
      const why = mud ? tr('agenda.why.mud', { there, span: turnsLabel(r, now - later) }) : tr('agenda.why.ice', { there, turn: turnWord(r) })
      const mine = new Set<string>()
      const sage = pickSeat((h) => h.ryak + (calm(h) ? 2 : 0) + (hasTrait(h, 'farmer') ? 2 : 0) - (bold(h) ? 3 : 0), (h) => !bold(h) || h.ryak >= P.realm.cnReadRyak, mine)
      if (sage !== undefined) {
        used.add(sage.id)
        const voices: Voice[] = [{ hero: sage, label: tr(mud ? 'agenda.l.mud' : 'agenda.l.ice'), move: 'skyWait', line: schemeSay(sage, 'skyWait', base, r.season, why), opt: { k: 'wait' } }]
        const hot = counter(mine)
        voices.push(hot !== undefined
          ? { hero: hot, label: tr('agenda.l.now'), move: 'skyGo', line: schemeSay(hot, 'skyGo', base, r.season), opt: { k: 'go' } }
          : { hero: null, label: tr('agenda.l.now'), line: tr('agenda.s.noWait', { turn: turnWord(r) }), opt: { k: 'go' } })
        out.push({ id: 'sky', title: tr(mud ? 'agenda.t.mud' : 'agenda.t.ice'), voices })
      }
    }
  }

  // ①-2 두 갈래 — 다른 우리 군대가 다른 길로 같은 계절에 닿을 수 있고, 성이 굳거나 · 지난번에 졌거나 · 승산이 빠듯하면
  const pin = pincerArmy(r, me, a, m, ctx)
  const lost = lostLast(r, me, def)
  if (!sure && pin !== null && (m.walled || lost !== '' || win === null || win[0] < P.realm.cnCloseOdds)) {
    const mine = new Set<string>()
    const bLead = pin.army.hero !== null ? r.heroes[pin.army.hero] : undefined
    // 그쪽 군대를 이끄는 이가 먼저 나선다 (겁쟁이·신중한 이가 아니면) — 아니면 자리의 통솔 높은 이
    const fromB = bLead !== undefined && bLead.status === 'free' && ctx.leaving?.(bLead.id) !== true && !timid(bLead)
    const adv = fromB ? bLead : pickSeat((h) => h.tong + (bold(h) ? 2 : 0), (h) => !timid(h), mine)
    if (adv !== undefined) {
      mine.add(adv.id)
      const aLead = a.hero !== null ? r.heroes[a.hero] : undefined
      const pv = fromB
        ? { ...base, via: here, with: aLead !== undefined && aLead.id !== adv.id ? aLead.name : tr('agenda.army', { name: here }) }
        : { ...base, via: r.nodes[pin.from]?.name ?? '', with: bLead?.name ?? tr('agenda.army', { name: r.nodes[pin.from]?.name ?? '' }) }
      const why = lost !== '' ? lost : m.walled ? tr('agenda.why.walled', { there }) : ''
      const voices: Voice[] = [{ hero: adv, label: tr('agenda.l.pincer'), move: 'pincerAdvise', line: schemeSay(adv, 'pincerAdvise', pv, r.season, why), opt: { k: 'pincer', army: pin.army.id, edge: pin.edge, from: pin.from } }]
      const careful = pickSeat((h) => h.ryak + (calm(h) ? 3 : 0) - (bold(h) ? 4 : 0), (h) => !bold(h), mine)
      voices.push(careful !== undefined
        ? { hero: careful, label: tr('agenda.l.one'), move: 'pincerAgainst', how: 'one', line: schemeSay(careful, 'pincerAgainst', base, r.season), opt: { k: 'go' } }
        : { hero: null, label: tr('agenda.l.one'), how: 'one', line: tr('agenda.s.noSplit'), opt: { k: 'go' } })
      out.push({ id: 'pincer', title: tr('agenda.t.pincer'), voices })
    }
  }

  // ② 군사 — 이 고을 곁에 남의 군사가 있으면 다 비우지 말자 (같은 고을에 남는 우리 군대가 있으면 걱정 없다 · 나눌 수 없으면 안 낸다)
  //   지난 떠남에 털린 일이 있으면 곁에 보이는 적이 없어도 선다 — 그 일을 겪은 장수가 먼저 말한다
  //   조공국·동맹의 고을에 서 있던 군대면 안 낸다 — 우리가 비우고 말고 할 고을이 아니다 (비평 12-27: 벽진국 성주를 두고 「성주를 비우면」)
  const stay = r.nodes[a.at]?.owner !== me || Object.values(r.armies).some((x) => x.faction === me && x.id !== a.id && x.at === a.at && x.march === null)
  const go = takeCount(a, P.realm.cnKeepTake)
  const canSplit = go >= P.realm.splitMin && ours - go >= P.realm.splitMin && Object.values(r.armies).filter((x) => x.faction === me).length < P.realm.armyMax
  const th = stay || !canSplit ? [] : threatsNear(r, me, a.at, m.to)
  const nSplit = nationSplitFact(r, me)
  const wasThere = stay || !canSplit ? undefined : seats.find((h) => !used.has(h.id) && heroSplitFact(r, h.id) !== null)
  const keepFact = wasThere !== undefined ? heroSplitFact(r, wasThere.id) : nSplit?.side === 'keep' ? nSplit : null
  const keepWhy = keepFact?.line ?? ''
  const recall = keepFact?.won === true ? KEEP_RECALL_WON : KEEP_RECALL
  const firstGarrison = r.region === 'tutorial' && r.season === 0 && a.at === 'tut-galdae' && m.to === 'tut-gaetgol'
  if (th.length > 0 || (!stay && canSplit && ((keepWhy !== '' && !sure) || firstGarrison))) {
    const t = th[0]
    const keepPct = Math.round((1 - P.realm.cnKeepTake) * 10)
    if (wasThere !== undefined) used.add(wasThere.id)
    const careful = wasThere ?? pickSeat((h) => h.tong + (calm(h) ? 3 : 0) - (bold(h) ? 5 : 0) - (hasTrait(h, 'drinker') ? 3 : 0))
    if (careful !== undefined) {
      const v = { tf: t !== undefined ? r.factions[t.faction]?.name ?? '' : '', tn: t !== undefined ? r.nodes[t.at]?.name ?? '' : '', size: t !== undefined ? sizeWord(t.men, ours) : '', go: tr('chr.men', { n: go.toLocaleString('ko-KR') }), stay: tr('chr.men', { n: (ours - go).toLocaleString('ko-KR') }) }
      const kline = t !== undefined ? say(careful, 'keepAdvise', v) : firstGarrison ? tr('agenda.s.galdae', { here, there, stay: v.stay }) : sageuk(fill(recall[pickIdx(`${careful.id}:keepRecall:${r.season}`, recall.length)]!, { ...base, ...v }))
      const voices: Voice[] = [{ hero: careful, label: tr('agenda.l.take', { n: 10 - keepPct }), move: 'keepAdvise', line: withWhy(keepWhy, kline), opt: { k: 'take', share: P.realm.cnKeepTake } }]
      // 맞서는 말 — 승산이 빠듯하면 「수비가 단단하니 다 데려가자」, 넉넉하면 「빨리 끝내고 돌아오자」 · 지난 떠남이 받치면 그 일을 든다
      const close = m.win === null || m.win[0] < P.realm.cnCloseOdds
      const hot = counter()
      const mv: SayMove = close ? 'keepAgainst' : 'keepAllSafe'
      const allWhy = nSplit?.side === 'all' ? nSplit.line : ''
      voices.push(hot !== undefined
        ? { hero: hot, label: tr('agenda.l.all'), move: mv, line: withWhy(allWhy, say(hot, mv)), opt: { k: 'take', share: 1 } }
        : { hero: null, label: tr('agenda.l.all'), line: tr('agenda.s.noKeep'), opt: { k: 'take', share: 1 } })
      out.push({ id: 'keep', title: tr('agenda.t.keep'), voices })
    }
  }

  // ③ 길 — 저마다 제 길. 지난번 이 나라를 쳐서 이긴 길을 기억하는 이가 먼저 · 읽은 장수는 적이 지킬 길목과 그 까닭을, 특성이 있는 장수는 그 길을 맡겠다고 나선다
  if (!sure && moves.length >= 2) {
    const fc = foeCmd(r, m.to, def)
    const ws = guardWeights(r, m.to, def, me, fc)
    const topW = ws.length > 1 ? [...ws].sort((x, y) => y.w - x.w)[0]! : null
    const q = (ap: Approach, read: Approach | null): number => {
      const x = moves.find((y) => y.ap === ap)
      return x === undefined || ap === 'road' ? 0 : read === null ? x.p : guardAdjust(x.p, ap, read)
    }
    const has = (ap: Approach): boolean => moves.some((x) => x.ap === ap)
    // 이번에 반드시 들킬 숨는 길은 권하지 않는다 (형 11-05: 주사위 말고 조건 — 그 길 단추는 막혀 있다)
    const open = (ap: Approach): boolean => moves.some((x) => x.ap === ap && (ap === 'road' || x.hide.free))
    const voices: Voice[] = []
    const said = new Set<Approach>()
    const add = (v: Voice, ap: Approach): void => { if (!said.has(ap)) { said.add(ap); voices.push(v) } }
    // 길은 모두가 말할 수 있다 — 아직 말하지 않은 이가 먼저, 앞 안건에서 말한 이는 뒤에 (한 회의에서 두 번 말하는 것은 자연스럽다)
    const rseats = [...seats.filter((h) => !used.has(h.id)), ...seats.filter((h) => used.has(h.id))]
    const readOf = (h: Hero): { ap: Approach | null; line: string } => {
      if (h.ryak < P.realm.cnReadRyak || topW === null) return { ap: null, line: '' }
      const gs = GUARD_SAY[topW.ap]
      return { ap: topW.ap, line: `${gs[pickIdx(`${h.id}:guard:${r.season}`, gs.length)]} ${WHY_SAY[topW.why](foe, fc?.name ?? null)} ` }
    }
    // 지난 싸움의 길 — 그 싸움을 겪은 이가 먼저(그 길로 이겼다), 없으면 나라의 장부로 (형 10-30: "지난번 ~~ 싸움에서 승리한 대로 대로로 가자")
    const nf = nationRouteFacts(r, me, def)
    let recall: { h: Hero; f: RouteFact } | null = null
    for (const h of rseats) {
      const f = heroRouteFact(r, h.id, def)
      if (f !== null && f.won && open(f.ap) && !(timid(h) && f.ap === 'cliff')) { recall = { h, f }; break }
    }
    if (recall === null && nf.best !== null && open(nf.best.ap)) {
      const nb = nf.best
      const h = rseats.find((x) => !(timid(x) && nb.ap === 'cliff'))
      if (h !== undefined) recall = { h, f: nb }
    }
    if (recall !== null) {
      const ask = RECALL_ASK[pickIdx(`${recall.h.id}:recall:${r.season}`, RECALL_ASK.length)]!
      add({ hero: recall.h, label: AP_LABEL[recall.f.ap], move: 'recall', line: sageuk(`${recall.f.line} ${fill(ask, { ap: AP_NAME[recall.f.ap], there })}`), opt: { k: 'route', ap: recall.f.ap } }, recall.f.ap)
    }
    // 특성으로 나서는 이 — 겁쟁이가 아니고, 그 길이 열려 있고, 읽은 대로 해 볼 만하고, 이끌거나 이끌 수 있을 때 (앞서 말했어도 나선다)
    for (const h of seats) {
      if (hasTrait(h, 'coward')) continue
      const vol = VOLUNTEER.find((v) => hasTrait(h, v.trait) && has(v.ap))
      if (vol === undefined) continue
      if (q(vol.ap, readOf(h).ap) < P.realm.ambushPass) continue
      const leads = h.id === a.hero
      if (!leads && !ctx.canLead(h.id)) continue
      const ask = askOf(h)[leads ? 'leads' : 'lead']
      const intro = introOf(vol)
      const line = sageuk(`${intro[pickIdx(`${h.id}:vol:${r.season}`, intro.length)]} ${fill(ask[pickIdx(`${h.id}:ask:${r.season}`, ask.length)]!, { ap: AP_NAME[vol.ap], there })}`)
      add({ hero: h, label: `${AP_LABEL[vol.ap]}${leads ? '' : tr('agenda.l.leads', { h: h.name })}`, move: 'volunteer', line, opt: { k: 'route', ap: vol.ap, ...(leads ? {} : { lead: h.id }) } }, vol.ap)
      break
    }
    for (const h of rseats) {
      if (voices.length >= 3) break
      if (voices.some((v) => v.hero?.id === h.id)) continue
      const rd = readOf(h)
      // 숨는 길 가운데 읽은 대로 가장 잘 숨는 것
      let sneak: Approach | null = null
      let sp = -1
      for (const x of moves) if (x.ap !== 'road' && q(x.ap, rd.ap) > sp) { sp = q(x.ap, rd.ap); sneak = x.ap }
      const sneakOk = sneak !== null && sp >= P.realm.ambushPass
      const strong = m.win !== null && m.win[0] >= 0.5
      if (bold(h) && has('road') && (strong || m.win === null)) {
        // 거친 이는 대로 — 판세를 알면 「우리가 세다」, 모르면 「모르니 정면」
        add({ hero: h, label: AP_LABEL.road, move: strong ? 'roadStrong' : 'roadBlind', line: say(h, strong ? 'roadStrong' : 'roadBlind'), opt: { k: 'route', ap: 'road' } }, 'road')
      } else if (!sneakOk) {
        if (has('road')) add({ hero: h, label: AP_LABEL.road, move: 'roadSafe', line: say(h, 'roadSafe', { read: rd.line }), opt: { k: 'route', ap: 'road' } }, 'road')
      } else {
        const mv: SayMove = rd.ap === null ? 'sneakBlind' : rd.ap === sneak ? 'sneakSame' : 'sneakRead'
        add({ hero: h, label: AP_LABEL[sneak!], move: mv, line: say(h, mv, { read: rd.line, ap: AP_NAME[sneak!] }), opt: { k: 'route', ap: sneak! } }, sneak!)
      }
    }
    // 진 길의 까닭 — 다른 길을 권하는 이가 그 일을 든다: 제가 겪었으면 제 일로, 아니면 나라의 장부로 한 번
    let nationLossSaid = false
    let citedLoss: Approach | null = null
    for (let i = 0; i < voices.length; i++) {
      const v = voices[i]!
      if (v.hero === null || v.move === 'recall' || v.opt.k !== 'route') continue
      const ap = v.opt.ap
      const own = heroRouteFact(r, v.hero.id, def)
      const f = own !== null && !own.won && own.ap !== ap ? own : !nationLossSaid && nf.worst !== null && nf.worst.ap !== ap ? nf.worst : null
      if (f === null) continue
      if (!f.own) nationLossSaid = true
      citedLoss ??= f.ap
      voices[i] = { ...v, line: withWhy(f.line, v.line) }
    }
    // 모두 한 길을 권하는데 진 길을 들었으면 — 군주가 그래도 그 길로 갈 수 있게 곁에 (진 일이 보여야 고를 거리가 된다)
    if (voices.length === 1 && citedLoss !== null && open(citedLoss) && voices[0]!.opt.k === 'route' && voices[0]!.opt.ap !== citedLoss) {
      voices.push({ hero: null, label: AP_LABEL[citedLoss], line: tr('agenda.s.still', { ap: AP_NAME[citedLoss] }), opt: { k: 'route', ap: citedLoss } })
    }
    // 말이 하나뿐이고 숨는 길이면 — 군주의 대로를 곁에 (갈리지 않으면 회의가 아니다)
    if (voices.length === 1 && voices[0]!.opt.k === 'route' && voices[0]!.opt.ap !== 'road' && has('road')) voices.push({ hero: null, label: AP_LABEL.road, line: tr('agenda.s.noHide'), opt: { k: 'route', ap: 'road' } })
    if (voices.length >= 2) out.push({ id: 'route', title: tr('agenda.t.route'), voices })
  }

  // ④ 군량 — 성이 굳거나 길이 멀면 더 챙기자 · 국고가 빠듯하면 그대로
  // 정말 더 실리는 때만 묻는다 — 우리 땅 밖에서도 「4달치 · 곡식 17」을 팔고 아무것도 바뀌지 않았다 (비평 12-27). 달수는 떠날 때 정말 드는 것 (season.rationTurns)
  const now = ctx.rationNow
  const more = Math.min(P.realm.rationMaxExtra, now + 1)
  const trip = ctx.trip ?? m.seasons
  const have = (extra: number): number => rationTurns(r, a, trip, extra)
  if (!sure && (m.walled || m.seasons >= 2) && have(more) > have(now) && ctx.rationCost(more) <= ctx.grain) {
    // 아직 말하지 않은 이 가운데 내정이 가장 높은 이 — 다 말했으면 모두 가운데
    const steward = best(seats.filter((h) => !used.has(h.id)), (h) => h.chi) ?? best(seats, (h) => h.chi)
    if (steward !== undefined) {
      const mv: SayMove = m.walled ? 'rationWall' : 'rationFar'
      const tight = ctx.grain - ctx.rationCost(more) < ctx.rationCost(more)
      const rv = { rnow: tr('agenda.worth', { span: turnsLabel(r, have(now)) }), rmore: tr('agenda.worth', { span: turnsLabel(r, have(more)) }), rcost: `${Math.max(0, ctx.rationCost(more) - ctx.rationCost(now)).toLocaleString('ko-KR')}` }
      used.add(steward.id)
      const voices: Voice[] = [{ hero: steward, label: tr('agenda.l.rationMore'), move: mv, how: 'more', line: say(steward, mv, rv), opt: { k: 'ration', extra: more } }]
      // 맞서는 말 — 국고가 빠듯하면 「곳간을 아끼자」, 아니면 「이 길이면 지금 것으로 넉넉하다」(아직 말하지 않은 이 먼저)
      const others = seats.filter((h) => h.id !== steward.id)
      const fresh = others.filter((h) => !used.has(h.id))
      const frugal = best(fresh.length > 0 ? fresh : others, (h) => h.chi + (hasTrait(h, 'farmer') || hasTrait(h, 'trader') ? 3 : 0))
      const fmv: SayMove = tight ? 'rationFrugal' : 'rationEnough'
      // 지금 것이면 된다는 말은 닿고도 남을 때만 — 0달치를 지고 떠나 굶을 군대에게 「0달치면 남사옵니다」라 했다 (비평 12-27). 모자라면 군주의 뜻으로만 둔다
      voices.push(frugal !== undefined && have(now) > trip
        ? { hero: frugal, label: tr('agenda.l.rationSame'), move: fmv, how: 'same', line: say(frugal, fmv, rv), opt: { k: 'ration', extra: now } }
        : { hero: null, label: tr('agenda.l.rationSame'), how: 'same', line: tr('agenda.s.rationSame'), opt: { k: 'ration', extra: now } })
      out.push({ id: 'ration', title: tr('agenda.t.ration'), voices })
    }
  }
  return recallCouncil(r, sure ? out.slice(0, 1) : fewer(out))
}


/** 「때」를 묻는 안건 — 한 회의에 하나만 (먼저 선 것이 가장 급한 것) */
const WHEN: ReadonlySet<AgendaId> = new Set(['ally', 'plot', 'wait', 'sky'])
/**
 * 안건은 적게, 결은 여럿 (형 11-05: "한번에 너무 많은 제안이 5개 넘어가고 쌓이는 게 아니라 제안의 다양성") —
 * 「때」 안건은 하나만, 모두 합쳐 cnAgendaMax 까지. 선 차례(급한 것 먼저)를 지킨다. 빠진 안건은 고르지 않은 채(기본값)로 간다
 */
function fewer(ags: readonly Agenda[]): Agenda[] {
  const out: Agenda[] = []
  let when = false
  for (const ag of ags) {
    if (out.length >= Math.round(P.realm.cnAgendaMax)) break
    if (WHEN.has(ag.id)) { if (when) continue; when = true }
    out.push(ag)
  }
  return out
}
/**
 * 지난 회의 — 장수마다 처음 말할 때 한 번: 지난번 그 장수의 말을 따라 잘 됐으면 「지난번 소장의 말대로 …」(금빛 테),
 * 빗나갔으면 머뭇거리는 말을 앞에 붙인다 (형 10-30: "캐릭터가 사람처럼 기억하는 듯")
 */
function recallCouncil(r: Realm, ags: Agenda[]): Agenda[] {
  const seen = new Set<string>()
  return ags.map((ag) => ({
    ...ag,
    voices: ag.voices.map((v) => {
      if (v.hero === null) return v
      const f = councilFact(r, v.hero)
      if (f === null) return v
      const first = !seen.has(v.hero.id)
      seen.add(v.hero.id)
      return { ...v, ...(f.proven ? { proven: true } : { doubt: true }), ...(first ? { line: withWhy(f.line, v.line) } : {}) }
    }),
  }))
}

/** 회의가 건 것 — 떠나지 않음(기다림 · 거둠 · 공작 먼저) · 먼저 걸 공작과 보낼 이 · 두 갈래의 다른 군대 */
export interface CouncilPlan {
  readonly wait?: boolean
  readonly plot?: { readonly op: 'burn' | 'sow'; readonly target: string; readonly other?: string; readonly agent: string | null }
  readonly pincer?: { readonly army: string; readonly edge: string }
}

/** 한 번 누름 — 그 안건이 전에 건 것(공작 · 두 갈래)을 거두고 새로 건다. 군사 · 길 · 군량은 화면이 출정 판에 바로 건다 (app.applyVoice) */
export function planChoice(p: CouncilPlan, v: Voice, ag: AgendaId): CouncilPlan {
  const o = v.opt
  const { plot, pincer, wait } = p
  let next: CouncilPlan = {
    ...(wait !== undefined ? { wait } : {}),
    ...(plot !== undefined && ag !== 'ally' && ag !== 'plot' ? { plot } : {}),
    ...(pincer !== undefined && ag !== 'pincer' ? { pincer } : {}),
  }
  if (o.k === 'pincer') next = { ...next, pincer: { army: o.army, edge: o.edge } }
  else if (o.k === 'plot') next = { ...next, wait: true, plot: { op: o.op, target: o.target, ...(o.other !== undefined ? { other: o.other } : {}), agent: o.agent } }
  else if (o.k === 'wait' || o.k === 'hold' || o.k === 'go') next = { ...next, wait: o.k !== 'go' }
  return next
}

/**
 * 「결정」 — 회의가 건 것을 명령으로: 떠나지 않으면 먼저 걸 공작, 떠나면 두 갈래의 다른 군대의 출정(같은 계절에 닿는 다른 길 · 대로).
 * 그리고 들은 안(said — 장수마다 안의 종류 · 따랐나)을 council 명령으로 — 장수의 기억에 적힌다 (memory.noteMemory).
 * 이 군대 자신의 출정(march)은 화면이 군사·길·군량과 함께 낸다.
 */
export function planOrders(r: Realm, me: string, a: Army, edge: string, p: CouncilPlan, said: ReadonlyArray<{ readonly hero: string; readonly how: string; readonly took: boolean }>): Order[] {
  const ed = r.edges[edge]
  const at = ed !== undefined ? otherEnd(ed, a.at) : null
  const foe = at !== null ? r.nodes[at]?.owner ?? null : null
  const out: Order[] = []
  if (p.wait === true && p.plot !== undefined) {
    const pl = p.plot
    out.push({ kind: 'plot', faction: me, op: pl.op, target: pl.target, ...(pl.other !== undefined ? { other: pl.other } : {}), ...(pl.agent !== null ? { agent: pl.agent } : {}) })
  }
  if (p.wait !== true && p.pincer !== undefined) {
    const b = r.armies[p.pincer.army]
    if (b !== undefined && b.faction === me && b.march === null && b.id !== a.id) out.push({ kind: 'march', army: b.id, edge: p.pincer.edge, ambush: false, approach: 'road' })
  }
  if (at !== null && foe !== null && foe !== me && said.length > 0) out.push({ kind: 'council', faction: me, foe, at, said: [...said] })
  return out
}
