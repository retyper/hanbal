/**
 * 한 군대가 이번 계절에 갈 수 있는 길마다의 셈 — 제 정보로만 (docs/realm/SYSTEMS.md §2-3 · §3 · §11)
 *
 * 화면(view.ts)과 AI(ai.ts)가 **같은 셈**을 쓴다. 둘이 따로 셈하면 플레이어가 보는 승률과 AI 가 믿는 승률이 갈라진다.
 * 승률은 범위로 낸다 — 모르는 입력(적 군세)을 끝에서 끝까지 넣는다. 범위가 좁혀지는 것이 정찰의 보상이다.
 */
import { P } from '../tune/params.ts'
import { ageSeasons, perSeason } from './calendar.ts'
import { hasRiverCrossing, settlementGround } from '../field/map.ts'
import { riverGuideMen } from './tactics.ts'
import {
  ambushChance, ambushSizePenalty, hides, counterMul, fightHead, fortVs, gearMul, headcount, leadMul, roleMul, strength, winChance, type Field, type Force, type UnitKind,
} from './battle.ts'
import { guardAdjust, guardWeights } from './council.ts'
import { passable } from './diplomacy.ts'
import { freeSite, militiaMen } from './economy.ts'
import { ambushTraitOf } from './heroes.ts'
import { alertRange, seenMix, visibleRange } from './intel.ts'
import {
  approachConceal, approachOptions, blockedWhy, cliffChance, conceal, concealOf, forceOf, fortMul, marchTurns, mergeForces, otherEnd, reliefReachOf, seasonOf, seenMarches, terrainCommandOf, tripTurns,
} from './season.ts'
import { concealBonus, siegeFort } from './hooks.ts'
import type { Approach, Army, EdgeKind, Realm, REdge } from './types.ts'

/** 들킨 길마다의 판세 — 밤길과 산기슭 · 여울 · 벼랑 */
export interface Noticed { readonly night: Range; readonly ford: Range; readonly cliff: Range }

export interface Move {
  readonly edge: REdge
  readonly to: string
  /** 길을 지나는 계절 수 */
  readonly seasons: number
  /** 이번 계절에 막혔으면 까닭 */
  readonly blocked: 'winterPass' | 'summerFord' | null
  /** 남이 쥔 땅인가 (싸움이 날 수 있다). 아무도 안 쥔 빈땅·소도는 아니다 */
  readonly hostile: boolean
  /** 정면으로 칠 때의 승률 범위 [최악, 최선] — 남의 땅인데 모르면 null, 제 땅이면 null */
  readonly win: readonly [number, number] | null
  /** 기습이 먹혔을 때 — 성·지형을 안 받고 장정이 없다. 모르면 null */
  readonly winAmbush: readonly [number, number] | null
  /** 벼랑을 타고 들었을 때 — 성은 건너뛰지만 밤이 아니라 장정이 맞선다. 모르면 null */
  readonly winClimb: readonly [number, number] | null
  /** 기습이 들켰을 때 — 기다리던 적에게 걸린다. 모르면 null (남의 나라 두뇌가 재는 값) */
  readonly winCaught: readonly [number, number] | null
  /** 들켰을 때 사람에게 보이는 값 — 맞붙기 전에 잃는 군사와 꺾인 사기까지 넣는다. 모르면 null */
  readonly winNoticed: Noticed | null
  /** 정보의 나이 (계절). 모르면 Infinity */
  readonly age: number
  /** 기습 확률 (모르는 것은 P.realm.aiAssume* 로 본다). 큰 군대는 낮다 */
  readonly ambushP: number
  /** 이 길로 이 군대가 숨기 좋은가 — 땅·계절·무리 크기만 (season.concealOf). 지도의 기습 길 표시 */
  readonly conceal: 'good' | 'fair' | 'poor'
  /** 무리가 커서 숨기 어렵다 (concealOf 의 bigArmy) — 지도 칩 "무리가 커 들킨다" */
  readonly bigArmy: boolean
  /** 들이칠 고을에 성·높은 터가 있나 — 기습이 성을 건너뛰는 값이 크다 */
  readonly walled: boolean
}

const concealBits = (c: ReturnType<typeof concealOf>): { conceal: Move['conceal']; bigArmy: boolean } => ({ conceal: c.tier, bigArmy: c.why.includes('bigArmy') })

type Range = readonly [number, number]

function byId<T extends { id: string }>(xs: Iterable<T>): T[] {
  return [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** 함께 싸울 군대 (jointMove) — 다른 군대마다의 힘과 길 · 모두 합친 군사 · 지키는 쪽이 보는 길(판정처럼 먼저 닿고 id 가 앞선 군대의 길) · 길이 둘 이상이면 pincer */
interface Group { readonly mates: readonly { readonly force: Force; readonly edge: EdgeKind }[]; readonly all: Force; readonly lead: EdgeKind; readonly mul: number }

/**
 * 제 정보로 본 그 고을에 대한 승률 범위 셋 — 정면 · 기습이 먹힘 · 들킴. 모르면 셋 다 null. 도하는 넣지 않는다.
 * 기습이 먹히면 장정이 못 모인다 — 장정 몫은 가호로 셈한다 (땅·가호는 누구나 안다, 모르는 것은 군대뿐이다).
 */
function winVs(
  r: Realm, faction: string, to: string, myF: number, atk?: { force: Force; edge: EdgeKind; turns?: number; group?: Group },
): { win: Range | null; ambush: Range | null; climb: Range | null; caught: Range | null; noticed: Noticed | null; age: number } {
  const R = P.realm
  const node = r.nodes[to]!
  const k = (r.intel[faction] ?? {})[to]
  const none = { win: null, ambush: null, climb: null, caught: null, noticed: null }
  if (node.owner === faction || node.kind === 'sodo' || !k?.force) return { ...none, age: Infinity }
  const age = ageSeasons(r, k.force.season) // 본 지 몇 계절 (달 시계면 석 달이 1)
  const range = visibleRange({ f0: k.force.f0, src: k.force.src, u: k.force.u }, age)
  if (range === null) return { ...none, age }
  // 도읍 에우기(이서) — 남의 도읍은 성의 덤을 덜 받는다 (판정 season.fight 와 같은 셈)
  // 투석기 — 우리가 끌고 가면 성의 덤이 깎인다 (판정 battle.power 와 같은 셈)
  // 병종의 쓰임 — 우리 쪽은 안다(길·공수). 저쪽 구성은 정찰로 본 몫이 있을 때만 넣는다 (판정의 battle.power 와 같은 셈 · 정찰의 보상)
  const seen = seenMix(r, faction, to)?.mix
  const whole = atk?.group?.all ?? atk?.force // 성을 깎는 것과 저쪽의 상성에는 함께 온 군사 전부가 걸린다
  const t = fortVs(siegeFort(r, faction, node, fortMul(node, seasonOf(r))), whole?.mix ?? {}, seen)
  const foe: Force | null = seen !== undefined ? { mix: seen, equip: 'bronze', mu: 1, morale: 1 } : null
  const ground = (fort: number, ambushed: boolean): Field => ({ fort, crossing: false, ambush: 'none', snipeAtk: 1, snipeDef: 1, ...(atk !== undefined ? { edge: atk.edge } : {}), ambushed })
  const aMul = (g: Field): number => (atk === undefined ? 1 : roleMul(atk.force, g, 'atk') * (foe !== null ? counterMul(atk.force, foe) : 1))
  const dMul = (g: Field): number => (foe === null ? 1 : roleMul(foe, atk?.group !== undefined ? { ...g, edge: atk.group.lead } : g, 'def') * (whole !== undefined ? counterMul(foe, whole) : 1))
  const front = ground(t, false)
  const hit = ground(1, true)
  // 행군은 보인다 (FLOW §7 #2) — 그 고을 주인이 보내는 보인 증원은 범위 위쪽에 더한다 (언제 닿을지는 모른다)
  let extra = 0
  for (const a of seenMarches(r, faction)) if (a.faction === node.owner && a.march!.to === to) extra += strength(forceOf(r, a))
  const mil = strength({ mix: { spear: militiaMen(r, to) }, equip: 'stone', mu: 1, morale: P.realm.militiaMorale })
  const lo = range[0]
  // 사람이 보는 셈만: 가는 동안 불어날 몫과 대로 길목을 지킨 사기까지 위쪽에 넣는다. 출정 때는 압도인데 닿으니 아니던 것 (12-25)
  // turns 는 화면(movesSeen)만 준다. AI 와 대리 진행의 셈은 그대로다 (판의 흐름이 바뀌지 않게)
  const later = atk?.turns !== undefined
    ? Math.pow(1 + R.intelGrowMax, atk.turns / perSeason(r)) * (1 + R.cnRoadHold) : 1
  const hi = (range[1] + extra) * later
  const span = (f: number, dLo: number, dHi: number): Range => [winChance(f, dHi), winChance(f, dLo)]
  // 함께 닿는 군대의 힘 (jointMove) — 저마다 제 길·병종으로 정면에서. 숨어 드는 배수는 이 군대에만 (판정의 groupPower 와 같은 셈)
  // 강을 건너 치면 힘이 깎인다 (겨울에는 언 강이라 아니다 · 판정 groupPower 와 같다). 사람이 보는 셈에만 넣는다: 빼고 말해 여울 건너 싸움이 열 점 넘게 나빴다 (검수 12-27)
  const wade = (e: EdgeKind | undefined): number => (atk?.turns !== undefined && e === 'ford' && seasonOf(r, r.season + atk.turns - 1) !== 'winter' ? R.crossing : 1)
  const beside = (atk?.group?.mates ?? []).reduce((s, x) => s + strength(x.force) * roleMul(x.force, { ...front, edge: x.edge }, 'atk') * (foe !== null ? counterMul(x.force, foe) : 1) * wade(x.edge), 0)
  const ours = (mul: number, g: Field): number => (myF * mul * aMul(g) * wade(atk?.edge) + beside) * (atk?.group?.mul ?? 1)
  // 들킨 군대는 맞붙기 전에 군사를 잃고 사기가 꺾인다 (판정 fight 와 같은 차례). 이것을 빼고 말해 여울은 쉰 번 가운데 마흔일곱 번이 말한 것보다 나빴다 (검수 12-27)
  const mo = atk?.force.morale ?? 1
  const shaken = Math.max(R.moraleFloor, mo - R.ambushCaughtMorale) / mo
  const foul = (loss: number, mul: number): Range => span(ours(mul * (1 - Math.min(1, loss)) * shaken, front), lo * t * dMul(front), hi * t * dMul(front))
  const climbed = (f: number): number => Math.max(0, f - mil) * (1 - R.ambushFirstStrike) + Math.min(f, mil)
  return {
    win: span(ours(1, front), lo * t * dMul(front), hi * t * dMul(front)),
    // 먹힌 기습 — 성·장정이 없고, 첫 칼에 지키는 쪽이 먼저 잃는다 (판정의 fight 와 같다)
    ambush: span(ours(R.ambushSuccess, hit), Math.max(0, lo - mil) * (1 - R.ambushFirstStrike) * dMul(hit), Math.max(0, hi - mil) * (1 - R.ambushFirstStrike) * dMul(hit)),
    // 벼랑 — 자다 깬 군대는 먼저 잃지만 장정은 그대로 선다 (판정에서 장정이 못 모이는 것은 밤길과 여울뿐). 장정까지 빼고 말해 42~60% 라던 싸움이 26% 였다 (검수 12-27)
    climb: span(ours(R.ambushSuccess, hit), climbed(lo) * dMul(hit), climbed(hi) * dMul(hit)),
    caught: span(ours(R.ambushCaught, front), lo * t * dMul(front), hi * t * dMul(front)),
    noticed: { night: foul(R.ambushCaughtLoss, R.ambushCaught), ford: foul(R.ambushCaughtLoss + R.apFordCaughtLoss, R.ambushCaught), cliff: foul(R.apCliffFall, 1) },
    age,
  }
}

/**
 * 그 고을에서 맞설 사람 수의 범위 (군사 · 나와 막는 장정 · 둘을 더한 것) — 지도 이름표와 고을 판이 같이 쓴다 (12-25).
 * 정찰이 주는 것은 힘(F)이라 그대로 사람 수로 적었더니 887~1,089 라던 곳에서 2,100명이 나왔다: 장정은 한 사람 힘이 군사의 몇 분의 1 이다.
 * 장정 수는 집 수에서 나와 누구나 어림한다. 남의 속이라 앞뒤로 조금 벌린 범위로만 말한다. 못 본 곳·낡은 소식은 null
 */
export interface FoeHeads { readonly troops: Range; readonly militia: Range; readonly all: Range }
export function foeHeads(r: Realm, viewer: string, to: string): FoeHeads | null {
  const f = r.intel[viewer]?.[to]?.force
  const owner = r.nodes[to]?.owner
  if (f === undefined || f === null || owner === undefined) return null
  const v = visibleRange({ f0: f.f0, src: f.src, u: f.u }, ageSeasons(r, f.season))
  if (v === null) return null
  const m = owner === null || owner === viewer ? 0 : militiaMen(r, to)
  const milF = strength({ mix: { spear: m }, equip: 'stone', mu: 1, morale: P.realm.militiaMorale })
  // 군사 한 사람의 힘 — 그 나라 연장으로 셈한다 (장수의 통솔은 남의 속이라 가운데 값으로)
  const one = strength({ mix: { spear: 100 }, equip: (owner !== null ? r.factions[owner]?.equip : undefined) ?? 'bronze', mu: P.realm.foeHeadMu, morale: 1 }) / 100
  const w = P.realm.militiaSeen
  // 열 명 단위로 — 어림을 한 자리까지 적으면 센 것처럼 읽힌다
  const ten = (lo: number, hi: number): Range => [Math.floor(lo / 10) * 10, Math.ceil(hi / 10) * 10]
  const troops = ten(Math.max(0, v[0] - milF) / one, Math.max(0, v[1] - milF) / one)
  const militia = ten(m * (1 - w), m * (1 + w))
  return { troops, militia, all: [troops[0] + militia[0], troops[1] + militia[1]] }
}

/**
 * 이 길로 칠 때 병종·지형이 어떻게 걸리나 — 화면의 "칠까" 고르기에 한두 줄 (형: "창병 궁병 방패병 조합도, 지형에따라, 공격인지 방어인지에 따라").
 * 우리 구성(mix)·길·성은 안다. 저쪽 구성은 정찰로 본 몫이 있을 때만 말한다. 많아야 셋, 판정과 같은 규칙(battle.roleMul · counterMul)을 말로.
 */
export function matchupHints(r: Realm, viewer: string, mix: Readonly<Partial<Record<UnitKind, number>>>, targetNode: string, edge: EdgeKind): string[] {
  const n = Object.values(mix).reduce((s, v) => s + (v ?? 0), 0)
  if (n <= 0) return []
  const share = (k: UnitKind): number => (mix[k] ?? 0) / n
  const out: string[] = []
  if (edge === 'forest' && share('bow') >= 0.2) out.push('숲길이라 우리 궁수가 힘을 못 쓴다')
  if (edge === 'field' && share('spear') >= 0.3) out.push('들길이라 창병이 세다')
  if (edge === 'pass' && share('spear') >= 0.3) out.push('좁은 고갯길이라 창병이 창을 못 휘두른다')
  const node = r.nodes[targetNode]
  const walled = node !== undefined && fortMul(node, seasonOf(r)) > 1
  if (walled && share('axe') >= 0.2) out.push('도끼병이 목책과 성문을 찍어 낸다')
  if (walled && share('firebow') >= 0.2) out.push('불화살병이 목책과 성문을 태운다')
  const seen = seenMix(r, viewer, targetNode)?.mix
  if (seen !== undefined) {
    const top = (Object.entries(seen) as Array<[UnitKind, number]>).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]
    if (top !== undefined && top[1] >= 0.4) {
      if (top[0] === 'bow') out.push(walled ? '성 위에 궁수가 많다. 방패병이 화살을 막는다' : '적은 궁수가 많다. 방패병이 화살을 막는다')
      else if (top[0] === 'spear') out.push('적은 창병이 많다. 궁수가 멀리서 잘 맞힌다')
      else if (top[0] === 'shield') out.push('적은 방패병이 많다. 창병과 도끼병이 방패 벽을 뚫는다')
    }
  } else if (walled) out.push('성 위의 궁수는 지킬 때 세다. 정찰하면 구성이 보인다')
  return out.slice(0, 3)
}

/**
 * 협공의 셈 (SYSTEMS §4-5) — 같은 고을로 같은 계절에 닿는 군대들의 합친 승률 범위 (정면).
 * 서로 다른 길이 둘 이상이면 ×pincer. 닿는 계절이 다르면 협공이 아니다 — 부르는 쪽이 고른다.
 */
export function jointWin(r: Realm, faction: string, legs: readonly { army: Army; edge: REdge }[], to: string): Range | null {
  let f = 0
  // 병종의 쓰임은 군대마다 제 길로 (판정의 groupPower 와 같다) — 협공의 상성은 넣지 않는다
  for (const x of legs) {
    const fo = forceOf(r, x.army)
    f += strength(fo) * roleMul(fo, { fort: 1, crossing: false, ambush: 'none', snipeAtk: 1, snipeDef: 1, edge: x.edge.kind }, 'atk')
  }
  if (new Set(legs.map((x) => x.edge.id)).size >= 2) f *= P.realm.pincer
  return winVs(r, faction, to, f).win
}

/** 한 고을로 가는 군대 하나 — 길과 닿기까지 남은 턴 */
export interface Leg { readonly army: Army; readonly edge: REdge; readonly seasons: number }

/**
 * 한 싸움에 함께 설 무리들 (먼저 닿는 차례) — 첫 군대가 싸울 때 reliefReach 달 안에 닿을 군대까지 원군으로 붙는다 (판정 season.waveOf 와 같은 셈).
 * 한 달 뒤 닿는 군대는 「따로 싸운다」며 빼고 25~35% 라던 싸움에 그 군대도 서서 68% 였다 (비평 12-27). 무리의 첫째는 판정이 앞세우는 군대다 (가장 먼저 닿고 id 가 앞선)
 */
export function fightGroups(r: Realm, legs: readonly Leg[]): Leg[][] {
  const out: Leg[][] = []
  for (const x of [...legs].sort((p, q) => p.seasons - q.seasons || (p.army.id < q.army.id ? -1 : 1))) {
    const g = out[out.length - 1]
    if (g !== undefined && x.seasons - g[0]!.seasons <= reliefReachOf(r)) g.push(x)
    else out.push([x])
  }
  return out
}

/**
 * 한 싸움에 함께 설 우리 군대까지 더한 이 길의 판세 — 군막과 군대 판의 협공 띠가 같은 셈을 읽는다 (화면만 · AI 는 jointWin 그대로).
 * 군막은 이 군대 하나만 셈해서 35~45% 라던 싸움에 우리 4,395명이 함께 섰다 (비평 12-27). `group` 은 이 군대가 든 무리 (fightGroups).
 */
export function jointMove(r: Realm, faction: string, a: Army, m: Move, group: readonly Leg[]): Move {
  const mates = group.filter((x) => x.army.id !== a.id)
  if (m.win === null || mates.length === 0) return m
  const first = group[0]!
  const force = forceOf(r, a)
  const v = winVs(r, faction, m.to, strength(force), { force, edge: m.edge.kind, turns: first.seasons, group: {
    mates: mates.map((x) => ({ force: forceOf(r, x.army), edge: x.edge.kind })), all: mergeForces(r, group.map((x) => x.army)),
    lead: first.edge.kind, mul: new Set(group.map((x) => x.edge.id)).size >= 2 ? P.realm.pincer : 1,
  } })
  return { ...m, win: v.win, winAmbush: v.ambush, winClimb: v.climb, winCaught: v.caught, winNoticed: v.noticed }
}

/** 그 고을로 가는 우리 군대마다의 길과 닿기까지 남은 턴 — 이번 달 떠날 군대(`goes` · 고른 길)와 이미 길 위의 군대. 누가 함께 싸우는지는 fightGroups */
export function legsTo(
  r: Realm, faction: string, to: string, goes: Readonly<Record<string, { readonly edge: string; readonly approach?: Approach }>>,
): Leg[] {
  return byId(Object.values(r.armies)).flatMap((a) => {
    const go = goes[a.id]
    const edge = r.edges[a.march?.edge ?? go?.edge ?? '']
    if (a.faction !== faction || edge === undefined || (a.march?.to ?? otherEnd(edge, a.at)) !== to) return []
    return [{ army: a, edge, seasons: a.march?.left ?? tripTurns(r, a, edge, go?.approach) }]
  })
}

/** 숨어 닿을지 — 저들이 이 길목을 비웠을 때 · 지켰을 때 (주사위 말고 조건 · 형 11-05) · g 는 저들이 이 길목을 지킬 몫(길목 무게 · 남의 속이라 범위로만 말한다) */
export interface Hide {
  readonly free: boolean
  readonly guarded: boolean
  readonly g: number
}

/** 지키는 쪽의 장수 — 그 고을에 선 적 군대 가운데 지략이 가장 높은 이 (council-lines · season.fight 와 같은 셈) */
function guardCmd(r: Realm, to: string, def: string) {
  const hs = Object.values(r.armies).filter((x) => x.at === to && x.march === null && x.faction === def && x.hero !== null).map((x) => r.heroes[x.hero!]).filter((h) => h !== undefined)
  return hs.sort((x, y) => y.ryak - x.ryak || (x.id < y.id ? -1 : 1))[0] ?? null
}

/** 숨음 p 로 이 길(ap)을 갈 때 — 길목을 비웠으면/지켰으면 숨어 닿나, 지킬 몫은 얼마나 */
export function hideOf(r: Realm, faction: string, to: string, ap: Approach, p: number): Hide {
  const def = r.nodes[to]?.owner ?? null
  const ws = def === null || def === faction || r.nodes[to]?.kind === 'sodo' ? [] : guardWeights(r, to, def, faction, guardCmd(r, to, def))
  if (ws.length < 2) return { free: hides(p), guarded: hides(p), g: 0 }
  const sum = ws.reduce((s, x) => s + x.w, 0)
  const g = sum > 0 ? (ws.find((x) => x.ap === ap)?.w ?? 0) / sum : 0
  const other: Approach = ap === 'road' ? 'night' : 'road'
  return ap === 'cliff'
    ? { free: hides(Math.min(1, p + P.realm.cnWatchMiss)), guarded: hides(Math.max(0, p - P.realm.cnWatchHit)), g }
    : { free: hides(guardAdjust(p, ap, other)), guarded: hides(guardAdjust(p, ap, ap)), g }
}

/** 숨어 닿을 몫 — 비웠을 때 닿으면 (1 − g), 지켰을 때도 닿으면 g 를 더한다 (AI 가 정면과 견준다) */
export const hideShare = (h: Hide): number => (h.free ? 1 - h.g : 0) + (h.guarded ? h.g : 0)

/** 기습의 기대 승률 — 먹힐 확률로 기습·들킴 범위의 가운데를 섞는다. AI 가 정면과 견준다. 모르면 null */
export function ambushWorth(m: Move): number | null {
  if (m.winAmbush === null || m.winCaught === null) return null
  const mid = (x: Range): number => (x[0] + x[1]) / 2
  return m.ambushP * mid(m.winAmbush) + (1 - m.ambushP) * mid(m.winCaught)
}

export function movesOf(r: Realm, faction: string, a: Army, seen = false): Move[] {
  const R = P.realm
  const season = seasonOf(r)
  const known = r.intel[faction] ?? {}
  const myF = strength(forceOf(r, a))
  const myRyak = a.hero !== null ? (r.heroes[a.hero]?.ryak ?? 1) : 1
  const size = -ambushSizePenalty(headcount(forceOf(r, a)))
  const out: Move[] = []
  for (const ed of byId(Object.values(r.edges))) {
    const to = otherEnd(ed, a.at)
    if (to === null) continue
    const node = r.nodes[to]!
    // 아무도 안 쥔 빈땅은 칠 데가 아니다 — 장정이 없다. 개척(settle)이나 깃발 꽂기로 쥔다
    // 주인 없는 철광·포구는 군대로 쥐지 않는다 — 밟으면 쌓인 것을 거두고 편입은 개척으로 (형 11-05) · 싸울 곳이 아니다
    // 동맹·속국의 땅은 지나가는 길이다 — 치는 길이 아니니 전략 회의도 없다 (형 11-03 · season.allied 와 같은 셈)
    const hostile = node.owner !== faction && node.kind !== 'sodo' && (node.owner !== null || (node.kind !== 'wild' && !freeSite(node))) && !passable(r, faction, node.owner)
    const k = known[to]
    const v = winVs(r, faction, to, myF, { force: forceOf(r, a), edge: ed.kind, ...(seen ? { turns: marchTurns(r, ed) } : {}) })
    const al = k?.alert ? alertRange(k.alert.v, ageSeasons(r, k.alert.season)) : null
    const p0 = ambushChance(conceal(ed, node, season) + concealBonus(r, faction, ed.kind, ed.waterway), myRyak, R.aiAssumeRyak, size + ambushTraitOf(a.hero !== null ? (r.heroes[a.hero] ?? null) : null, ed.kind), 0, al === null ? R.aiAssumeAlert : al[1])
    // 숨어 닿을 몫 — 조건(숨음 ≥ 문턱)과 저들이 밤길을 지킬 몫으로 (형 11-05: 주사위 말고 조건)
    const ambushP = hideShare(hideOf(r, faction, to, 'night', p0))
    const shut = blockedWhy(ed, r)
    out.push({
      edge: ed, to, seasons: tripTurns(r, a, ed), blocked: shut, hostile,
      win: v.win, winAmbush: v.ambush, winClimb: v.climb, winCaught: v.caught, winNoticed: v.noticed, age: v.age, ambushP,
      ...concealBits(concealOf(r, ed.id, headcount(forceOf(r, a)), to)), walled: fortMul(node, season) > 1,
    })
  }
  return out
}

/** 화면이 보이는 길과 판세: 가는 동안 적이 불어날 몫까지 범위에 넣는다. 명령을 고르는 셈(ai.ts · 대리 진행)은 movesOf 를 쓴다 (골든이 지킨다) */
export const movesSeen = (r: Realm, faction: string, a: Army): Move[] => movesOf(r, faction, a, true)

/** 출정 편성에 표시할 물길잡이의 실제 발동 조건. */
export function riverGuideStatus(r: Realm, army: Army, move: Pick<Move, 'edge' | 'to' | 'hostile' | 'blocked'>): 'ford' | 'direct' | 'other' | 'needsFoot' | 'closed' | null {
  if (!move.hostile || army.hero === null) return null
  const hero = r.heroes[army.hero], node = r.nodes[move.to]
  if (!hero || !node) return null
  const command = terrainCommandOf(hero, army, move.edge.kind)
  if (command?.role !== 'river') return null
  if (!hasRiverCrossing(settlementGround(node, move.edge))) return 'other'
  const men = riverGuideMen(command.mix)
  if (men.front + men.bows <= 0) return 'needsFoot'
  if (move.blocked !== null) return 'closed'
  return command.approach === 'river' ? 'ford' : 'direct'
}

/** 진군 방식 하나의 셈 — 고르는 화면이 말·색으로 보인다 (확률은 숫자로 안 보인다) */
export interface ApproachMove {
  readonly ap: Approach
  /** 숨음 — 먹힐 확률이 아니라 조건의 값 (문턱 ambushPass 와 견준다 · 대로는 1 — 숨지 않는다) */
  readonly p: number
  /** 숨어 닿나 — 길목을 비웠을 때 · 지켰을 때 · 지킬 몫 (대로는 숨지 않는다) */
  readonly hide: Hide
  /** 먹혔을 때 · 들켰을 때의 판세 범위. 모르면 null */
  readonly hit: Range | null
  readonly miss: Range | null
  /** 길 계절 (산기슭은 더 걸린다) */
  readonly seasons: number
}

/**
 * 진군 방식마다의 셈 (형: "강을 도하해 기습 · 대로로 행군 · 산기슭 · 절벽" 2026-10-19) — 판정(season.fight)과 같은 규칙을 범위로.
 * 산기슭이 먹히면 성을 반쯤 비켜 친다 — 정면과 기습 범위의 가운데로 본다. 절벽은 사람이 적을수록 잘 된다.
 */
export function approachMoves(r: Realm, faction: string, a: Army, m: Move): ApproachMove[] {
  const R = P.realm
  const node = r.nodes[m.to]!
  const season = seasonOf(r)
  const myRyak = a.hero !== null ? (r.heroes[a.hero]?.ryak ?? 1) : 1
  const known = (r.intel[faction] ?? {})[m.to]
  const al = known?.alert ? alertRange(known.alert.v, ageSeasons(r, known.alert.season)) : null
  const size = -ambushSizePenalty(headcount(forceOf(r, a))) + ambushTraitOf(a.hero !== null ? (r.heroes[a.hero] ?? null) : null, m.edge.kind)
  const mid = (x: Range | null, y: Range | null): Range | null => (x === null || y === null ? null : [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2])
  const out: ApproachMove[] = []
  for (const ap of approachOptions(r, m.edge, m.to)) {
    const seasons = tripTurns(r, a, m.edge, ap)
    if (ap === 'road') {
      out.push({ ap, p: 1, hide: { free: false, guarded: false, g: 0 }, hit: m.win, miss: m.win, seasons })
      continue
    }
    const p = ap === 'cliff'
      ? cliffChance(r, a)
      : ambushChance(conceal(m.edge, node, season) + approachConceal(ap) + concealBonus(r, faction, m.edge.kind, m.edge.waterway), myRyak, R.aiAssumeRyak, size, 0, al === null ? R.aiAssumeAlert : al[1])
    const hit = ap === 'ridge' ? mid(m.win, m.winAmbush) : ap === 'cliff' ? m.winClimb : m.winAmbush
    out.push({ ap, p, hide: hideOf(r, faction, m.to, ap, p), hit, miss: m.winNoticed === null ? null : m.winNoticed[ap === 'ford' || ap === 'cliff' ? ap : 'night'], seasons })
  }
  return out
}

/**
 * 한 군대의 힘 — 화면의 힘 막대 (형: "부대마다 전투력은 어떻게 나오고. 숫자로만 판별불가하잖아").
 * total = 싸우는 머릿수 × 무장 × 지휘 × 사기 (battle.strength — 정찰이 보는 값과 같은 잣대). 상성·지형·성은 상대와 자리에 따라 붙어 여기엔 없다.
 */
export function armyPower(r: Realm, armyId: string): { total: number; parts: { men: number; gear: number; lead: number; morale: number } } | null {
  const a = r.armies[armyId]
  if (a === undefined) return null
  const f = forceOf(r, a)
  return { total: strength(f), parts: { men: fightHead(f), gear: gearMul(f), lead: leadMul(f.mu), morale: f.morale } }
}
