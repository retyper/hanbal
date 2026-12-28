import { approachBend } from './data/regions/field-approach.ts'
import { settlementGround } from '../field/map.ts'
import { applyTrap, spendTraps, trapFort } from './traps.ts'
import { armsOf, campaignMission, resolveField } from './field-command.ts'
import { raidDefenseAt } from './raid-bounty.ts'
import { canVanguard } from './vanguard.ts'
/**
 * 한 계절을 넘긴다 — advance(realm, orders, snipes) → { next, report } (docs/realm/SYSTEMS.md §12 · BUILD §1-2)
 *
 * 순수 함수다: 입력이 같으면 출력이 같고, 안에서 아무것도 밖을 읽지 않는다. 받은 realm 은 건드리지 않고 복사본을 돌려준다.
 * 굴림은 전부 이름이 있다 (core/rng.ts roll) — 판정 하나를 더해도 다른 판정이 밀리지 않는다.
 *
 * 도는 순서 (SYSTEMS §12 의 번호):
 *   1 명령 확정 (나누기·모으기·징병·해산·개척 — 명령 순서대로 → 출정) → 2 정찰 · 사신 · 공작 · 소도 제사 → 3 행군 → 4 기습 → 5 전투·생포
 *   → 7 생산·수확·군량·가호 (economy.ts) → 9 경계 감쇠 · 화친 만료 · 장터 · 동맹의 눈 나누기 · 첩자 → 끝 확인 (이김·짐) · 행군 목격 → 11 계절 +1
 * 6 회유 · 8 이주 · 10 사건은 R3~R4 에서 이 자리에 끼운다 — 번호를 지켜야 순서가 안 바뀐다.
 *
 * 정보의 틈 (R1 에 적어 둔 것) — FLOW §7 #2 로 정했다: **행군은 보인다.** 우리 고을에 맞닿은 길 위의 남의 군대는
 * seenMarches 로 보이고, 보고에 'sighted' 로 남는다. 승률 셈(estimate.ts)은 그 고을로 들어가는 보인 증원을 범위 위쪽에 더한다.
 * 맞닿지 않은 길로 들어온 증원은 여전히 못 본다 — 그건 정찰의 몫이다.
 */
import { roll } from '../core/rng.ts'
import { fewerSwords, resolveContests, scenarioOutcome } from './scenario.ts'
import { P } from '../tune/params.ts'
import {
  OPEN_FIELD, ambushChance, ambushSizePenalty, hides, headcount, power, strength, winChance, wholeCrew,
  type Equip, type Force, type Kit, type UnitKind,
} from './battle.ts'
import { BATTLE_STYLES, feastCost, fightRounds, groupOf, heroesOf, type BattleStyle, type FightResult, type Side, type Terrain } from './tactics.ts'
import {
  checkPledges, declareWar, driftFavor, expireRelations, friendly, holdMarkets, passable, makeAsks, onHostile, relationOf, resolveAnswers, resolveEnvoys,
  shareIntel, stationFriction, stepLent,
  stepTribute,
} from './diplomacy.ts'
import {
  addGood, applyArm, applyBuild, applyGuard, applyWork, applyClearLot, stepWorks, stepClears, draftIronCost, foundCost, draftLimit, draftNeeds, draftPay, upkeepOf, militiaMen, onTake, resolveRites, settleCost, settleLimit, stepBuilds, stepEconomy,
  applyCall, applyRush, applyTax, freeSite, haulAt, stepSites, migrateHouses, placeHouses, setMigrateAuto, spentThisSeason, stepInbound, stepMigration, stockOf, isolatedGarrison, supplyNetwork, stockRations,
  baggageSpoils, takeSpoils, leaveTownGrain, catapultCrew,
} from './economy.ts'
import { hasCustom, noteCustom, noteOnce } from './data/customs.ts'
import { asksFirst, concealBonus, passExtra, rescueCapital, riseState, siegeFort, stepCustoms } from './hooks.ts'
import { blockedWhy, isMonsoon, isSeasonEnd, isSeasonStart, monthly, perSeason, seasonNo, seasonOf, seasons } from './calendar.ts'
import { applyAfter, NO_AFTER, settleAfter, type AfterPaid } from './aftertake.ts'
import { applyBowUps, refreshSpies, resolvePlots } from './plots.ts'
import { noteTake } from './stance.ts'
import { stepDiscovery, stepMeet, stepSight } from './discovery.ts'
import { limitHands } from './hands.ts'
import { scoutCap, watchBorders } from './scouts.ts'
import { stepSuzerain, suzerainEnd } from './suzerain.ts'
import { pathsEnd, stepPaths } from './paths.ts'
import { stepCoalition } from './coalition.ts'
import { applyFeast, applyWonder, stepWonders, wonderFort, wonderMorale } from './wonders.ts'
import { applyAutoDraft, applyPalace, applySeat, autoDraftOn, palaceWall, stepPalace } from './palace.ts'
import { sendExpeditions, stepExpeditions } from './expedition.ts'
import { stepSpirit } from './spirit.ts'
import { stepMalgalRaid } from './malgal-raid.ts'
import { goalReach, goalSteps } from './goal.ts'
import { firstCardDue, resolveCard, stepCards, stepEchoes } from './events.ts'
import { stepFestival } from './festival.ts'
import { resolveCourt, stepCourt } from './court.ts'
import { guardAdjust, guardPick, pathKey } from './council.ts'
import { PEOPLE_SCALE, migrate } from './migrate.ts'
import { spreadRumors } from './rumor.ts'
import { addMen, giveMen, kitOf, newArmyId, scaleKinds, scaleMen, takeMen } from './kit.ts'
export { newArmyId } from './kit.ts'
import { formParty, joinParty, moveParty, stepParties } from './parties.ts'
import { battleMerit, seasonMerit } from './drill.ts'
import { applyTalks } from './woo.ts'
import { noteMemory, type Departure } from './memory.ts'
import { relicHas, relicHorseMulOf, relicLeft, relicMoraleOf, relicMul, relicSum, relicWith, spendRelic } from './relics.ts'
import { healWarDead, menByFaction, noteBeaten, noteWarDead } from './rout.ts'
import { freshSpared } from './grace.ts'
import {
  ambushTraitOf, applyHeroOrders, battleGrowth, burnWake, trueWakeOf, wakeOf, heroArt, bondMoraleOf, bowMulOf, commandOf, escapeOf, hasTrait, heroSeen, heroesAtNode, isRuler, ironhandAt, noteMet, oneJobPerHero, postHero, releaseCaptives, stepHeroes, stepServed, sweepHeroes,
} from './heroes.ts'
import { applyBuy, applyScale, applySell, applyWish, stepMarket } from './merchant.ts'
import type {
  Approach, Army, Art, BattleStart, Cmd, EdgeKind, Hero, Order, Ration, Realm, REdge, Report, ReportLine, RNode, SeasonOfYear, SnipeZone, Tactic,
} from './types.ts'

export { blockedWhy, seasonOf }

/** 저격 판 하나의 열쇠 — 고을과 공격 군대. 화면의 저격과 계절 처리가 같은 열쇠로 만난다 */
export function battleKey(node: string, army: string): string {
  return `${node}:${army}`
}

export function otherEnd(ed: REdge, from: string): string | null {
  if (ed.a === from) return ed.b
  if (ed.b === from) return ed.a
  return null
}

export function neighbors(r: Realm, node: string): string[] {
  const out = new Set<string>()
  for (const ed of Object.values(r.edges)) {
    const o = otherEnd(ed, node)
    if (o !== null) out.add(o)
  }
  return [...out].sort()
}

/** 길 하나를 지나는 계절 수 — 옛 판(한 턴 한 계절)의 셈 */
export function marchSeasons(kind: EdgeKind, season: SeasonOfYear): number {
  const base = kind === 'pass' || kind === 'mudflat' ? P.realm.marchSlow : 1
  return base + (season === 'summer' ? P.realm.marchSummerExtra : 0)
}

/**
 * 길 하나의 무게 — 한 달 길이(그 판 보통 길 × marchLongAt)에 대한 몫 (달 시계 · 옛 판은 1).
 * 1 밑이면 한 달 안에 다음 길까지 이어 걸을 수 있다 (형 11-05: "지도에서는 가까운데 2달씩 걸리는 데들 왤케 많냐" — 바로 잇는 길이 없어 두 길을 거쳤다)
 */
export function edgeLoad(r: Realm, ed: REdge): number {
  if (!monthly(r)) return 1
  const R = P.realm
  const mul = ed.kind === 'pass' || ed.kind === 'mudflat' ? R.marchMonthSlow : ed.kind === 'sea' ? R.marchMonthSea : 1
  const unit = monthKm(r.roadKm)
  return ((r.roadKm?.[ed.id] ?? unit) * mul) / unit / R.marchLongAt
}

/**
 * 이어 걷기의 몫 — 그 판 보통 길 길이에 대한 이 길의 몫 (길 길이를 모르는 판은 이어 걷지 않는다 · Infinity).
 * 한 달에 이어 걷는 길들의 합은 marchChainSpan 까지 — 지도에서 가까운 곳만 한 달에 (형 11-05: "지도에서는 가까운데 2달씩")
 */
export function chainFrac(r: Realm, ed: REdge): number {
  if (!monthly(r) || r.roadKm === undefined) return Infinity
  const R = P.realm
  const mul = ed.kind === 'pass' || ed.kind === 'mudflat' ? R.marchMonthSlow : ed.kind === 'sea' ? R.marchMonthSea : 1
  return ((r.roadKm[ed.id] ?? monthKm(r.roadKm)) * mul) / monthKm(r.roadKm)
}

/**
 * 길들을 차례로 걸을 때 몇 달 — 짧은 길은 한 달 안에 이어 걷는다 (남은 몫에 다음 길이 들어가면 그 달에) · 긴 길은 제 달 수.
 * 화면의 「n달 뒤 닿는다」와 판정(resolveMarches 의 이어 걷기)이 같은 셈을 쓴다. 장마철은 이어 걷지 않는다
 */
export function packMonths(r: Realm, eds: readonly REdge[], t: number = r.season): number {
  let months = 0
  let room = 0
  for (const ed of eds) {
    const f = chainFrac(r, ed)
    if (months > 0 && f <= room + 1e-9 && !isMonsoon(r, t + months - 1)) { room -= f; continue }
    const m = marchTurns(r, ed, t + months)
    months += m
    room = m === 1 && Number.isFinite(f) ? Math.max(0, P.realm.marchChainSpan - f) : 0
  }
  return months
}

/**
 * 길 하나를 지나는 턴 수 — `t` 턴에 떠나면.
 *  - 옛 판: marchSeasons (길 종류 · 여름)
 *  - 달 시계: 지도 위 길이 ÷ 한 달 행군 (형 10-31: "지도에서 가까우면 실제로도 가까워야 함") — 고갯길·갯벌은 길게 치고,
 *    장마(7·8월)에 떠나면 한 달 더. 자리 없는 판의 길은 한 달 길이로 친다.
 *  - 한 달 길이는 판마다 그 판 길의 가운데 길이에 맞춘다 (형 11-01: "가까운 건 바로 다음 달") — 넓은 판(주몽)의 이웃도 한 달.
 *    뱃길은 빠르다 (marchMonthSea · 형 11-01: "바닷길이 의미 있게 빠른 거라면 한 달").
 */
export function marchTurns(r: Realm, ed: REdge, t: number = r.season): number {
  if (!monthly(r)) return marchSeasons(ed.kind, seasonOf(r, t))
  const R = P.realm
  // 길 하나는 한 달 — 그 판 보통 길의 marchLongAt 배를 넘는 먼 길만 더 걸린다 (형 11-05: "존나 가까운데 왜 2달이나 걸리는지" · 마한 금현성 89km 고개가 넉 달이었다)
  const base = Math.max(1, Math.min(R.marchMonthMax, Math.round(edgeLoad(r, ed))))
  return base + (isMonsoon(r, t) ? R.marchSummerExtra : 0)
}

const MONTH_KM = new WeakMap<object, number>()
/** 그 판의 한 달 길이(km) — 뭍길(뱃길 빼고는 모르니 전부) 길이의 가운데 × marchMonthMid, 적어도 marchMonthKm. 판의 길은 안 바뀌니 한 번 센다 */
function monthKm(roadKm: Readonly<Record<string, number>> | undefined): number {
  const R = P.realm
  if (roadKm === undefined) return R.marchMonthKm
  const hit = MONTH_KM.get(roadKm)
  if (hit !== undefined) return hit
  const ks = Object.values(roadKm).sort((a, b) => a - b)
  const mid = ks.length === 0 ? 0 : ks[Math.floor(ks.length / 2)]!
  const v = Math.max(R.marchMonthKm, mid * R.marchMonthMid)
  MONTH_KM.set(roadKm, v)
  return v
}

/** 기습 은폐 — 길·고을 꼬리표·계절 (SYSTEMS §1-1 · §1-2 · §3) */
export function conceal(ed: REdge, node: RNode, season: SeasonOfYear): number {
  const R = P.realm
  const winter = season === 'winter'
  let c: number
  switch (ed.kind) {
    case 'field': c = R.concealField; break
    case 'pass': c = R.concealPass; break
    case 'forest': c = R.concealForest; break
    case 'reeds': c = winter ? R.concealReedsWinter : R.concealReeds; break
    case 'ford': c = R.concealFord; break
    case 'sea': c = R.concealSea; break
    case 'mudflat': c = R.concealMudflat; break
  }
  // 언 강 — 지키는 쪽이 강을 벽으로 믿는다. "겨울 = 기습의 계절"이 숫자로도 참이 되게
  if (winter && (ed.kind === 'ford' || ed.kind === 'reeds')) c += R.ambushWinterIce
  if ((season === 'spring' || season === 'autumn') && node.tags.includes('fog')) c += R.concealFog
  // 길과 때 (형이 고름: "길과 때의 싸움") — 길에 갈대·솔숲·안개가 붙으면 더 숨고, 겨울은 밤이 길다
  if (ed.tags.some((t) => t === 'reeds' || t === 'pines' || t === 'fog')) c += R.concealEdgeTag
  if (winter) c += R.concealWinterNight
  return c
}

/** 은폐의 까닭 열쇠 — 화면이 말로 바꾼다 (prose.CONCEAL_LINE) */
export type ConcealWhy =
  | 'forest' | 'reeds' | 'reedsWinter' | 'field' | 'pass' | 'ford' | 'sea' | 'mudflat'
  | 'edgeTag' | 'fog' | 'ice' | 'winterNight' | 'bigArmy' | 'smallArmy'

/**
 * 이 길로 기습하면 숨기 좋은가 — 지도가 기습 길을 표시한다 (형이 고름: "길과 때의 싸움" — 2026-10-18).
 * `to` 는 들이칠 고을(안개 꼬리표를 본다) — 없으면 두 끝 가운데 숨기 좋은 쪽. `armySize` 를 주면 무리 크기를 넣는다.
 * 경계·략은 넣지 않는다 (상대마다 다르다 — 그건 판세 칩의 몫). 땅과 계절과 무리 크기만.
 */
export function concealOf(r: Realm, edgeId: string, armySize?: number, to?: string): { tier: 'good' | 'fair' | 'poor'; value: number; why: ConcealWhy[] } {
  const R = P.realm
  const ed = r.edges[edgeId]
  if (ed === undefined) return { tier: 'poor', value: 0, why: [] }
  const season = seasonOf(r)
  const ends = to !== undefined ? [to] : [ed.a, ed.b]
  const nodes = ends.map((id) => r.nodes[id]).filter((n): n is RNode => n !== undefined)
  const best = nodes.map((n) => ({ n, c: conceal(ed, n, season) })).sort((x, y) => y.c - x.c)[0]
  let value = best?.c ?? 0
  const why: ConcealWhy[] = []
  const winter = season === 'winter'
  why.push(ed.kind === 'reeds' && winter ? 'reedsWinter' : ed.kind)
  if (ed.tags.some((t) => t === 'reeds' || t === 'pines' || t === 'fog')) why.push('edgeTag')
  if (best !== undefined && (season === 'spring' || season === 'autumn') && best.n.tags.includes('fog')) why.push('fog')
  if (winter && (ed.kind === 'ford' || ed.kind === 'reeds')) why.push('ice')
  if (winter) why.push('winterNight')
  if (armySize !== undefined) {
    const pen = ambushSizePenalty(armySize)
    value -= pen
    if (pen > 0) why.push('bigArmy')
    else if (armySize > 0) why.push('smallArmy')
  }
  const tier = value >= R.concealGood ? 'good' : value >= R.concealFair ? 'fair' : 'poor'
  return { tier, value, why }
}

/** 방어측 지형·성 배수 T (SYSTEMS §4-2 · §1-2) — 겹치면 곱한다 */
export function fortMul(node: RNode, season: SeasonOfYear): number {
  const R = P.realm
  let t = 1
  if (node.kind === 'fort') t *= R.fortSanseong
  if (node.tags.includes('palisade')) t *= R.fortPalisade
  t *= trapFort(node) // 성벽 밖에 놓아 둔 함정 (traps.ts)
  if (node.tags.includes('high')) t *= R.fortHigh
  if (node.tags.includes('moat') && season !== 'winter') t *= R.fortMoat
  if (node.tags.includes('earthwall')) t *= R.fortEarth // 달벌 흙성 (다벌 — data/customs.ts)
  t *= wonderFort(node) // 고인돌 큰 무덤이 선 고을 (wonders.ts)
  t *= palaceWall(node) // 4단 궁궐이 선 도읍 (palace.ts)
  return t
}

/** 이 군대를 지금 이끄는 장수 (다쳤거나 잡힌 장수는 못 이끈다 · 없으면 null) — 화면도 같은 잣대로 읽는다 */
export function heroOf(r: Realm, a: Army) {
  if (a.hero === null) return null
  const h = r.heroes[a.hero]
  // 다친 장수(암살이 먹혔다)는 군대를 이끌지 못한다 — 그 군대는 장수 없는 군대로 싸운다
  return h !== undefined && h.status === 'free' && (h.woundedUntil ?? -1) < r.season ? h : null
}

export function forceOf(r: Realm, a: Army): Force {
  const h = heroOf(r, a)
  // 지닌 유물 — 간두령 사기 · 천마도 말다래 기병 힘 (relics.ts)
  const horseMul = relicHorseMulOf(h)
  return { mix: a.mix, kit: kitOf(a), equip: a.equip, mu: commandOf(h), bowMul: bowMulOf(h), ...(horseMul !== 1 ? { horseMul } : {}), morale: a.morale + bondMoraleOf(r, h) + relicMoraleOf(h) }
}

/** 수레바퀴모양 토기 — 이 군대를 이끄는 장수가 지녔으면 길이 이만큼 짧다 (relics.ts · 행군 명령과 길 고르기 화면이 함께 쓴다) */
/**
 * 행군 단축 — 수레바퀴모양 토기(relics.ts) + 말 탄 군대 (형 11-05: "기병 부대는 이동 달도 짧아야 · 창원에서 대구까지 말 타면 하루" · 림월드 탈것).
 * 군대의 horseMarchShare 넘게가 기병(척후도)이면 뭍길에서 horseMarchCut 달 덜 걸린다 (그만큼이 척후면 scoutMarchCut 달) — 섞인 군대는 느린 보병에 맞춰 간다 · 뱃길은 배가 정한다
 */
export function marchCut(r: Realm, a: Army, ed?: REdge): number {
  const R = P.realm
  const men = Object.values(a.mix).reduce((s, n) => s + (n ?? 0), 0)
  const scouts = a.mix.scout ?? 0
  const horse = monthly(r) && ed?.kind !== 'sea' && men > 0 && ((a.mix.horse ?? 0) + scouts) / men >= R.horseMarchShare ? Math.round(scouts / men >= R.horseMarchShare ? R.scoutMarchCut : R.horseMarchCut) : 0
  return relicSum(heroOf(r, a), 'march') + horse
}

/** 떠나서 닿기까지의 턴 — 길에 고갯목 풍습(hooks.passExtra) · 산기슭 · 눈과 물에 막힌 길의 덤을 얹고 빨라진 걸음(marchCut)을 뺀다. 떠날 때의 판정과 화면이 이 셈 하나를 읽는다 */
export function tripTurns(r: Realm, a: Army, ed: REdge, approach: Approach = 'road'): number {
  const R = P.realm
  const slow = (approach === 'ridge' ? R.apRidgeExtra : 0) + (blockedWhy(ed, r) !== null ? R.hardExtra : 0)
  return Math.max(1, marchTurns(r, ed) + passExtra(r, a.faction, ed.kind) + slow - marchCut(r, a, ed))
}

/** 진묘수 — 이 나라(faction)가 그 고을에 쳐들어가면 싸움 없이 돌려보낼 고을지기 (남은 횟수가 있을 때 · relics.ts) */
function wardOf(r: Realm, node: string, faction: string): Hero | null {
  const owner = r.nodes[node]?.owner ?? null
  if (owner === null || allied(r, faction, owner)) return null
  const h = postHero(r, node)
  return h !== null && relicLeft(h, 'ward') > 0 ? h : null
}

/** 여러 군대를 한 판정 입력으로 — 병력과 병종마다 무장은 더하고, 지휘는 가장 센 장수의 것 */
export function mergeForces(r: Realm, armies: readonly Army[]): Force {
  const mix: Partial<Record<UnitKind, number>> = {}
  const kit: Kit = {}
  let biggest: Army | null = null
  let mu = 1
  let bowMul = 1
  let horseMul = 1
  let moraleSum = 0
  let n = 0
  for (const a of armies) {
    const c = headcount(forceOf(r, a))
    for (const [k, v] of Object.entries(a.mix) as Array<[UnitKind, number]>) mix[k] = (mix[k] ?? 0) + v
    for (const [k, t] of Object.entries(kitOf(a)) as Array<[UnitKind, Partial<Record<Equip, number>>]>) {
      const into = (kit[k] ??= {})
      for (const [e, m] of Object.entries(t) as Array<[Equip, number]>) into[e] = (into[e] ?? 0) + m
    }
    if (biggest === null || c > headcount(forceOf(r, biggest))) biggest = a
    mu = Math.max(mu, commandOf(heroOf(r, a)))
    bowMul = Math.max(bowMul, bowMulOf(heroOf(r, a)))
    horseMul = Math.max(horseMul, relicHorseMulOf(heroOf(r, a)))
    moraleSum += (a.morale + bondMoraleOf(r, heroOf(r, a)) + relicMoraleOf(heroOf(r, a))) * c // 믿는 장수의 덤 (HEROES §6) · 간두령 (relics.ts)
    n += c
  }
  return { mix, kit, equip: biggest?.equip ?? 'stone', mu, bowMul, ...(horseMul !== 1 ? { horseMul } : {}), morale: n > 0 ? moraleSum / n : 1 }
}

/** 고을에 머무는(행군 중이 아닌) 군대 — id 순서로 (결정론) */
export function armiesAt(r: Realm, node: string): Army[] {
  return Object.values(r.armies)
    .filter((a) => a.at === node && a.march === null)
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
}

/**
 * 장정 (SYSTEMS §4-6 · FLOW §2) — 남의 땅인 고을은 군대가 없어도 그 고을 사람들이 지킨다. 가호에 비례한다 (economy.militiaMen).
 * 판정에만 끼는 군대 꼴이다 — r.armies 에 들지 않고, 손실·퇴각·생포를 받지 않는다. 지면 흩어졌다 다음 계절에 다시 선다.
 * 장수가 이끄는 제 군대가 없으면 성주(도읍은 군주)가 장정을 이끌고 나선다 — 겨루기·사로잡기도 받는다
 * (형 10-26: "장군이 없는 마을에 성주가 있다면 성주가 자동적으로 장군으로서 싸웠으면 · 장정이랑 같이 성주 장수랑 싸우면 되잖아")
 */
export function militiaOf(r: Realm, node: string): Army | null {
  const n = r.nodes[node]
  const men = militiaMen(r, node)
  if (n === undefined || n.owner === null || men <= 0) return null
  // 농사꾼이 돌창·몽둥이로 나와 막는다 — 수는 많아도 약하다 (militiaMorale)
  return { id: `~militia:${node}`, faction: n.owner, hero: governorLeads(r, node, n.owner), mix: { spear: men }, equip: 'stone', morale: P.realm.militiaMorale, at: node, march: null }
}

/** 장정을 이끌 성주 — 그 고을에 머물고, 다치지 않았고, 장수가 이끄는 제 나라 군대가 그 고을에 없을 때만 */
function governorLeads(r: Realm, node: string, owner: string): string | null {
  const g = postHero(r, node)
  if (g === null || g.at !== node || (g.woundedUntil ?? -1) >= r.season) return null
  for (const a of Object.values(r.armies)) {
    if (a.hero === g.id) return null
    if (a.at === node && a.march === null && a.faction === owner && heroOf(r, a) !== null) return null
  }
  return g.id
}

/** 동맹의 땅은 지나간다 (FLOW §4) — 그 고을의 주인과 머무는 군대가 전부 제 편이거나 동맹이면 싸움이 아니다 */
function allied(r: Realm, a: string, b: string | null): boolean {
  return passable(r, a, b) // 동맹 · 조공하는 사이(속국)
}

/** 이 나라가 그 고을에 닿으면 싸움이 나는가 — 남의 땅이거나(장정) 남의 군대가 머문다. 소도·동맹의 땅은 아니다 */
function contested(r: Realm, node: string, faction: string): boolean {
  const n = r.nodes[node]!
  if (n.kind === 'sodo') return false
  if (n.owner !== null && !allied(r, faction, n.owner) && militiaOf(r, node) !== null) return true
  return armiesAt(r, node).some((d) => !allied(r, faction, d.faction))
}

/**
 * 빈 땅에 먼저 와 선, 싸우지 않는 사이의 군대 — 그 나라 id. 들어서면 그 나라를 친 것이 되어 묻지도 않은 전쟁이 났다
 * (비평 12-27: 두 판에서 「할 일」을 따라가다 전쟁 · 남의 나라끼리도 전쟁 넷 가운데 하나가 이렇게 났다 · 형 10-20 「전쟁시도하지 않았는데 왜」).
 * 전쟁 중인 군대가 하나라도 섰으면 싸울 곳이다. 소도와 남의 땅은 여기서 보지 않는다 (null)
 */
export function heldBy(r: Realm, node: string, faction: string): string | null {
  const n = r.nodes[node]
  if (n === undefined || n.owner !== null || (n.kind !== 'wild' && !freeSite(n))) return null
  const there = armiesAt(r, node).filter((d) => !allied(r, faction, d.faction))
  if (there.length === 0 || there.some((d) => relationOf(r, faction, d.faction).state === 'war')) return null
  return there[0]!.faction
}

/** 최근 직접 정찰·첩자가 본 고을 — 빈땅이라도 길을 오가는 군대를 본다. */
export function scoutSeesNode(r: Realm, faction: string, node: string): boolean {
  const f = r.intel[faction]?.[node]?.force
  return f !== null && f !== undefined && (f.src === 'scout' || f.src === 'spy') && f.season >= r.season - 1
}

/** 행군은 보인다 (FLOW §7 #2) — 우리 고을에 맞닿거나 최근 직접 본 고을에 드나드는 남의 군대. id 순서 */
export function seenMarches(r: Realm, faction: string): Army[] {
  const mine = (id: string): boolean => r.nodes[id]?.owner === faction
  return Object.values(r.armies)
    .filter((a) => a.faction !== faction && a.march !== null && (mine(a.march.from) || mine(a.march.to) || scoutSeesNode(r, faction, a.march.from) || scoutSeesNode(r, faction, a.march.to)))
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
}

/** 정찰한 고을에 머무는 남의 군대도 지도에 보인다. */
export function seenScoutedStationary(r: Realm, faction: string): Army[] {
  return Object.values(r.armies)
    .filter((a) => a.faction !== faction && a.march === null && scoutSeesNode(r, faction, a.at))
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
}

/**
 * 그 고을의 군세로 세는 군대 — 임자 있는 땅은 임자의 군대, 빈땅은 와 있는 군대 모두. `seer` 는 보는 나라다: 빈땅에서 제 군대와 동맹은 뺀다.
 * 싸움이 나면 맞설 군대만 센다 (contested 와 같은 잣대 · 비평 12-27: 빈땅에 서 있던 우리 군사 4,000 을 척후가 적으로 셌다)
 */
function countedAt(r: Realm, node: string, owner: string | null, seer?: string): Army[] {
  return armiesAt(r, node).filter((a) => (owner !== null ? a.faction === owner : seer === undefined || !allied(r, seer, a.faction)))
}

/** 정보가 다루는 그 고을의 군세 — 머무는 군대와 장정 strength 의 합 (intel.ts 의 F) · 척후와 첩자는 보는 나라(`seer`)를 함께 묻는다 */
export function nodeStrength(r: Realm, node: string, owner: string | null, seer?: string): number {
  let f = 0
  for (const a of countedAt(r, node, owner, seer)) f += strength(forceOf(r, a))
  const m = militiaOf(r, node)
  if (m !== null && m.faction === owner) f += strength(forceOf(r, m))
  return f
}

/**
 * 정찰·첩자가 보는 병종의 몫 (형: "정찰하면 '궁수가 많다' 같은 구성이 보이게") — 그 고을 주인의 머무는 군대와 장정(창병).
 * 몫을 seenMixStep 눈금으로 둥글린다 (사람 수는 안 보인다). 아무도 없으면 빈 것 — intel force 에 펼쳐 넣는다.
 */
export function seenShares(r: Realm, node: string, owner: string | null, seer?: string): { mix?: Partial<Record<UnitKind, number>> } {
  const sum: Partial<Record<UnitKind, number>> = {}
  for (const a of countedAt(r, node, owner, seer)) {
    for (const [k, v] of Object.entries(a.mix) as Array<[UnitKind, number]>) sum[k] = (sum[k] ?? 0) + v
  }
  const m = militiaOf(r, node)
  if (m !== null && m.faction === owner) sum.spear = (sum.spear ?? 0) + (m.mix.spear ?? 0)
  const n = Object.values(sum).reduce((s, v) => s + (v ?? 0), 0)
  if (n <= 0) return {}
  const step = P.realm.seenMixStep
  const mix: Partial<Record<UnitKind, number>> = {}
  for (const [k, v] of Object.entries(sum) as Array<[UnitKind, number]>) {
    const s = Math.round(v / n / step) * step
    if (s > 0) mix[k] = Math.round(s * 100) / 100
  }
  return { mix }
}

function bestRyak(r: Realm, armies: readonly Army[]): number {
  let best = 1
  for (const a of armies) best = Math.max(best, heroOf(r, a)?.ryak ?? 1)
  return best
}

/**
 * 물러날 곳 — 먼저 `prefer`(떠나온 고을), 아니면 이웃 가운데 제 나라 땅. 어느 쪽이든 **적이 머물지 않는** 곳이어야 한다.
 * 떠나온 사이에 남이 쥔 고을로 돌아가면 한 고을에 두 나라가 함께 머문다 (시험이 잡았다). 없으면 null — 흩어진다.
 */
function retreatTo(r: Realm, a: Army, from: string, prefer: string | null): string | null {
  const safe = (n: string): boolean =>
    r.nodes[n]?.owner === a.faction && !armiesAt(r, n).some((x) => x.faction !== a.faction)
  if (prefer !== null && safe(prefer)) return prefer
  return neighbors(r, from).find(safe) ?? null
}

/** 진 군대가 흩어져 더 잃는 몫 — 무너져 졌으면 scatterRouted · 그냥 졌으면 scatterLose · 지지 않았으면 0 */
function scatterShare(lost: boolean, routed: boolean): number {
  return !lost ? 0 : routed ? P.realm.scatterRouted : P.realm.scatterLose
}

/**
 * 싸움 뒤 물러나기 — 달 시계 판이면 진 군대가 흩어진다 (FOCUS C · 형: "400, 300, 200 계속 옴, 섬멸 안 됨").
 *  - 싸움에서 잃은 것 말고도 `share` 몫이 달아난다 (도망병 · scatterShare)
 *  - 남은 사람이 scatterFloor 아래면 군대가 다 흩어진다 (장수는 혼자 돌아간다)
 *  - 물러날 곳(back)이 없으면 섬멸 — 장수는 wipeCapture 가늠으로 `captor` 에게 사로잡히고, 아니면 다쳐서 빠져나온다
 *    (오리모양 토기가 있으면 다쳐서 빠져나온다 · 플레이어의 군주는 사로잡히지 않는다 — battleFates 와 같다)
 * 옛 판은 예전 그대로: 물러날 곳이 있으면 물러나고, 없으면 말없이 흩어진다. 흩어짐 줄은 `out` 에 (싸움 줄 뒤에 붙인다)
 */
function fallBack(r: Realm, x: Army, back: string | null, share: number, captor: string, node: string, key: string, out: ReportLine[]): void {
  if (!monthly(r)) {
    if (back !== null) x.at = back
    else delete r.armies[x.id]
    return
  }
  const R = P.realm
  const n0 = headcount(forceOf(r, x))
  if (share > 0) scaleMix(x, 1 - Math.min(1, share))
  const left = headcount(forceOf(r, x))
  const cut = back === null
  if (!cut && (share <= 0 || left >= R.scatterFloor)) {
    x.at = back
    if (n0 - left > 0) out.push({ kind: 'scatter', faction: x.faction, army: x.id, node, lost: n0 - left, wiped: false, cut: false, by: captor })
    return
  }
  // 다 흩어졌다 — 퇴로가 끊겼으면 이끈 장수의 운명이 걸린다
  const h = x.hero !== null ? r.heroes[x.hero] : undefined
  let fate: { hero: string; fate: 'captive' | 'wounded' } | null = null
  if (cut && h !== undefined && h.status === 'free') {
    const self = h.faction === r.player && isRuler(r, h.id)
    const caught = !self && roll(r.seed, r.season, `${key}:wipe:${x.id}`) < R.wipeCapture
    if (caught && relicLeft(h, 'escape') <= 0) {
      h.status = 'captive'
      h.captor = captor
      fate = { hero: h.id, fate: 'captive' }
    } else {
      if (caught) {
        spendRelic(h, 'escape')
        out.push({ kind: 'relicSave', faction: h.faction, hero: h.id, relic: relicWith(h, 'escape') })
      }
      // 우리 장수는 싸움으로 눕지 않는다 — 빠져나왔을 뿐 (형 11-03: "뭐 했는데 갑자기 다쳐 쉬는 중 · 장수가 쉬는 건 암살당했을 때 말곤 없는 거 아냐?")
      if (h.faction !== r.player) {
        h.woundedUntil = Math.max(h.woundedUntil ?? -1, r.season + seasons(r, 1))
        fate = { hero: h.id, fate: 'wounded' }
      }
    }
  }
  x.hero = null
  delete r.armies[x.id]
  out.push({ kind: 'scatter', faction: x.faction, army: x.id, node, lost: n0, wiped: true, cut, by: captor, ...(fate ?? {}) })
}

/**
 * 남의 나라를 쳤다 — 전쟁이 된다 (diplomacy.onHostile). 플레이어가 친 나라에는 초반 유예도 끝난다 (ai.ts spared)
 */
function provoke(r: Realm, attacker: string, victim: string | null, lines: ReportLine[]): void {
  onHostile(r, attacker, victim, lines)
  fewerSwords(r, attacker, victim) // 3장 — 마을을 치면 다른 마을들의 마음이 식는다
  if (victim === null || victim === attacker || r.factions[attacker]?.mind !== 'player') return
  const p = (r.provoked ??= [])
  if (!p.includes(victim)) {
    p.push(victim)
    p.sort()
  }
}

function scaleMix(a: Army, keep: number): void {
  scaleMen(a, keep) // 병종마다 · 무장 단계마다 같은 비율로 (kit.ts)
}

function byId<T extends { id: string }>(xs: Iterable<T>): T[] {
  return [...xs].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
}

/**
 * 같은 계절에 같은 고을에 닿는 한 나라의 군대들 — 한 무리 (SYSTEMS §4-5 협공).
 * 무리 순서는 앞선 군대 id 순서, 무리 안도 id 순서다 (결정론).
 */
function arrivalGroups(armies: readonly Army[]): Army[][] {
  const groups: Army[][] = []
  for (const a of byId(armies)) {
    const g = groups.find((x) => x[0]!.faction === a.faction && x[0]!.march!.to === a.march!.to)
    if (g !== undefined) g.push(a)
    else groups.push([a])
  }
  return groups
}

/**
 * 미리 보기 — 이번 계절에 열리는 싸움 (SYSTEMS §12 가). 상태를 바꾸지 않는다.
 * 저격 화면은 여기서 나온 열쇠로 판을 열고, 결과를 advance 의 snipes 에 넣는다. 협공은 판 하나다.
 */
export function preview(realm: Realm, orders: readonly Order[]): string[] {
  const r = plainClone(realm)
  applyOrders(r, orders, [], applyAfter(r, orders, []))
  const keys: string[] = []
  const arriving = Object.values(r.armies).filter((a) => a.march !== null && a.march.left === 1)
  for (const g of arrivalGroups(arriving)) {
    const lead = g[0]!
    const to = lead.march!.to
    if (contested(r, to, lead.faction) && wardOf(r, to, lead.faction) === null) keys.push(battleKey(to, lead.id))
  }
  return keys
}

/** 나누기 (SYSTEMS §4-5) — 규칙에 안 맞으면 아무 일도 없다 */
function splitArmy(r: Realm, o: Extract<Order, { kind: 'split' }>, lines: ReportLine[]): void {
  const R = P.realm
  const a = r.armies[o.army]
  if (a === undefined || a.march !== null || r.armies[o.id] !== undefined) return
  if (Object.values(r.armies).filter((x) => x.faction === a.faction).length >= R.armyMax) return
  let taken = 0
  const take: Partial<Record<UnitKind, number>> = {}
  for (const [k, t0] of Object.entries(o.take) as Array<[UnitKind, number]>) {
    if (!Number.isInteger(t0) || t0 < 0 || t0 > (a.mix[k] ?? 0)) return
    // 투석기는 한 대씩만 뗀다 — 배수가 아닌 요청은 내림한 배수로 (한 대가 안 되면 투석기는 통째로 남는다 · battle.catapultsIn 의 불변식)
    const t = k === 'catapult' ? wholeCrew(t0) : t0
    if (t > 0) take[k] = t
    taken += t
  }
  const total = headcount(forceOf(r, a))
  if (taken < R.splitMin || total - taken < R.splitMin) return
  // 떼어 낸 무리는 병종마다 무장 단계를 같은 비율로 가져간다 (kit.takeMen)
  const part = takeMen(a, take)
  const hero = o.hero ? a.hero : null
  if (o.hero) a.hero = null
  // 떼어 낸 무리도 같은 군량·닿은 때를 진다
  const b: Army = {
    id: o.id, faction: a.faction, hero, mix: {}, equip: a.equip, morale: a.morale, at: a.at, march: null,
    ...(a.food !== undefined ? { food: a.food } : {}), ...(a.came !== undefined ? { came: a.came } : {}),
  }
  const value = Math.floor((a.foodValue ?? 0) * taken / total)
  b.foodValue = value
  a.foodValue = (a.foodValue ?? 0) - value
  giveMen(b, part)
  r.armies[o.id] = b
  lines.push({ kind: 'split', army: a.id, id: o.id })
}

/** 모으기 — 장수는 받는 쪽, 없으면 들어오는 쪽. 둘 다 장수가 있으면 안 모은다 (부장 자리는 R3) */
/** 합치기 — 장수 둘이 걸려 못 합친 것은 false (장수 명령 뒤에 한 번 더 해 본다) */
function mergeArmy(r: Realm, o: Extract<Order, { kind: 'merge' }>, lines: ReportLine[]): boolean {
  const a = r.armies[o.army]
  const b = r.armies[o.into]
  if (a === undefined || b === undefined || a.id === b.id) return true
  if (a.faction !== b.faction || a.at !== b.at || a.march !== null || b.march !== null) return true
  if (heroOf(r, a) !== null && heroOf(r, b) !== null) return false
  const na = headcount(forceOf(r, a))
  const nb = headcount(forceOf(r, b))
  giveMen(b, { mix: a.mix, kit: kitOf(a) }) // 병종마다 무장째 더한다
  if (na + nb > 0) b.morale = (a.morale * na + b.morale * nb) / (na + nb)
  if (heroOf(r, b) === null) b.hero = a.hero
  if (a.food !== undefined || b.food !== undefined) {
    b.food = Math.floor(((a.food ?? 0) * na + (b.food ?? 0) * nb) / Math.max(1, na + nb))
    b.foodValue = b.food > 0 ? (a.foodValue ?? 0) + (b.foodValue ?? 0) : 0
  }
  delete r.armies[a.id]
  lines.push({ kind: 'merge', army: a.id, into: b.id })
  return true
}

/**
 * 집결이 닿았다 — 그 고을에 선 같은 나라의 장수 없는 군대를 가장 큰 군대 하나로 합친다 (형 11-11: "집결해서 모은 군사들은 되도록 하나로 · 장수없는 병사들끼리는 전부").
 * 장수가 이끄는 군대는 그대로 둔다(장수 둘은 한 군대에 못 든다). 길 위 · 빌려준 · 칠 채비 · 다른 곳으로 가는 길인 군대는 빠진다.
 */
function rallyMerge(r: Realm, lines: ReportLine[]): void {
  const spots = new Map<string, { faction: string; node: string }>()
  for (const a of byId(Object.values(r.armies))) {
    if (a.rally !== true || a.march !== null || a.goal !== a.at) continue
    spots.set(`${a.faction}|${a.at}`, { faction: a.faction, node: a.at })
    delete a.goal
    delete a.goalAim
    delete a.rally
  }
  for (const { faction, node } of spots.values()) {
    const free = byId(Object.values(r.armies)).filter((x) => x.faction === faction && x.at === node && x.march === null
      && x.lent === undefined && x.strike === undefined && (x.goal === undefined || x.goal === node) && heroOf(r, x) === null)
    if (free.length < 2) continue
    const into = free.reduce((m, x) => (headcount(forceOf(r, x)) > headcount(forceOf(r, m)) ? x : m), free[0]!)
    for (const x of free) if (x.id !== into.id) mergeArmy(r, { kind: 'merge', army: x.id, into: into.id }, lines)
  }
}

/**
 * 먼저 해 볼 판의 사본 — 통째로 structuredClone 하면 영남 판에서 AI 셈의 절반이 복사에 든다 (2026-10-19 프로필: 46%).
 * applyArmyOrders 는 길·청 같은 칸(PLAN_SHARED)을 건드리지 않고, 정보(intel)는 칸을 **새로 넣기만** 한다(revealAround 의 ??=).
 * 그래서 그 칸들은 같이 쓰고 정보는 두 겹만 얕게 베낀다 — 나머지는 깊이 베낀다. 옛 눈금의 판(migrate 가 정보를 고쳐 쓴다)은 통째로.
 * 결과는 통째 복사와 같다 (시험: 같은 판이면 같은 명령 · 판 넘기기 결정론).
 */
/**
 * applyArmyOrders 가 손대지 않는 칸 — 사본도 같은 것을 같이 본다 (만난 장수·청·첩자·도발·제사·자객의 활).
 * 관계(relations)는 같이 쓰지 않는다: 사건 카드와 「차지한 뒤 고르기」가 이웃의 호감을 움직여, 미리 해 볼 때마다 진짜 판의 호감이 달라졌다 (12-27)
 */
const PLAN_SHARED = new Set(['edges', 'met', 'asks', 'spies', 'provoked', 'blessed', 'assassinBow'])

/**
 * 평범한 객체·배열의 깊은 사본 — 판은 JSON 같은 평범한 값뿐이라(types.ts) structuredClone 과 같은 것이 나온다.
 * 작은 객체가 많을 때 structuredClone 보다 몇 배 빠르다 (쉰 나라 판에서 사본 값이 AI 셈의 2할이었다).
 */
function plainClone<T>(v: T): T {
  if (typeof v !== 'object' || v === null) return v
  if (Array.isArray(v)) return v.map(plainClone) as T
  const out: Record<string, unknown> = {}
  for (const k in v) out[k] = plainClone((v as Record<string, unknown>)[k])
  return out as T
}

function cloneForPlan(realm: Realm): Realm {
  if ((realm.scale ?? 1) !== PEOPLE_SCALE) return structuredClone(realm)
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(realm)) {
    if (PLAN_SHARED.has(k)) out[k] = v
    else if (k === 'intel') {
      const intel: Record<string, unknown> = {}
      for (const [f, m] of Object.entries(v as Realm['intel'])) intel[f] = { ...m }
      out[k] = intel
    } else out[k] = plainClone(v)
  }
  return out as unknown as Realm
}

/**
 * 나누기·모으기·징병·해산만 먼저 해 본 판 — 화면이 "떼어 낸 별동대"·"새로 뽑은 군대"에게 길을 고르게 할 때 쓴다.
 * 받은 realm 은 건드리지 않는다. advance 의 1단계와 같은 함수를 지난다.
 * 큰 잔치는 부을 곡식만 뺀다: 굴린 결과가 미리 보이지 않게.
 * `screen` 은 화면이 부를 때: 길 위의 백성이 닿는 것까지 advance 와 같은 차례로 치르고(궁궐·큰 공사 값이 집 수를 따라 오른다), 치른 일의 줄을 여기에 담는다.
 * 남의 나라 두뇌는 제 사본에 여러 번 부르므로 넘기지 않는다 (부를 때마다 백성이 닿는다)
 */
export function planned(realm: Realm, orders0: readonly Order[], screen?: ReportLine[]): Realm {
  const r = cloneForPlan(realm)
  const orders = oneJobPerHero(r, orders0).map((o): Order => (o.kind === 'feast' ? { ...o, dry: true } : o))
  migrate(r)
  // 답하지 않은 사건 카드는 미리 치르지 않는다: 「안 고르면 걸리는 답」의 값이 곳간에서 미리 빠지고 호감이 움직였다 (12-27)
  if (!orders.some((o) => o.kind === 'card')) r.card = null
  const after = applyAfter(r, orders, [])
  // 받기로 한 청도 우리 명령보다 먼저 오간다 (advance 와 같은 차례) — 안 치면 넉넉한 줄 알고 시킨 일이 달을 넘길 때 말없이 빠진다 (12-27)
  const yes = new Set(orders.flatMap((o) => (o.kind === 'answer' && o.yes ? [o.ask] : [])))
  if (yes.size > 0) {
    const asks = r.asks ?? []
    r.asks = asks.filter((a) => yes.has(a.id))
    resolveAnswers(r, orders, [])
    r.asks = asks.filter((a) => !yes.has(a.id))
  }
  if (screen !== undefined) stepInbound(r)
  applyArmyOrders(r, orders, screen ?? [], after)
  return r
}

/**
 * 일부만 떼어 보낼 때 — 이번 달 그 군대에 건 「군량 채우기·비우기」(`orders` 가운데)를 나누기 앞에 세워, 두 무리가 화면이 보인 달수(`months`)를 똑같이 진다.
 * 나눈 뒤에 치르니 남는 무리만 채워져, 군막이 3달치라던 군대가 빈손으로 떠나 굶었다 (비평 12-27).
 * 앞의 것도 제자리의 것도 그 달수까지만 — 다 찰 때까지 채우면 빠듯한 달엔 함께 건 징병의 곡식까지 먹어 징병이 말없이 빠진다. [먼저 치를 명령, 고친 `orders`]
 */
export function splitFed(split: Extract<Order, { kind: 'split' }>, orders: readonly Order[], months: number): [Order[], Order[]] {
  const mine = (o: Order): boolean => o.kind === 'rationStock' && o.army === split.army
  const rest = orders.map((o): Order => (mine(o) ? { ...o, to: months } as Order : o))
  return [[...rest.filter(mine), split], rest]
}

/**
 * 먼저 해 본 판에 명령을 더 얹는다 — **planned() 가 돌려준 제 사본에만** 쓴다 (제자리에서 바꾼다).
 * AI 가 징병→개척→제사→경계를 차례로 정하며 판을 네 번 통째로 베끼던 것을 한 번으로 줄인다.
 * 나누기·모으기·장수 명령이 없는 명령(징병·개척·제사·경계)은 한꺼번에 얹은 것과 결과가 같다 (판 지문으로 확인).
 */
export function extendPlan(p: Realm, orders: readonly Order[]): void {
  if (orders.length > 0) applyArmyOrders(p, orders, [])
}

/** 뽑을 수 있는 병종 — 창병·궁수·방패병, 포구에서는 수군도 (FLOW §2) */
/** 뽑을 수 있는 병종 — 기병은 어디서나 (말이 있어야 한다 — economy.draftLimit), 수군은 포구에서 (배를 지을 나무가 든다) */
/** 쇠뇌(골벌) — 쇠뇌 틀이 있는 나라는 쇠뇌병도 (`r`·`faction` 을 주면 그 나라 풍습까지 · data/customs.ts) */
export function draftable(node: RNode, r?: Realm, faction?: string): readonly UnitKind[] {
  const base: readonly UnitKind[] = node.kind === 'port' ? ['spear', 'bow', 'shield', 'horse', 'boat'] : ['spear', 'bow', 'shield', 'horse']
  if (r === undefined || faction === undefined) return base
  // 말 장례(마한) — 말을 타지 않는다: 기병과 척후를 뽑지 못한다
  const afoot = hasCustom(r, faction, 'maljangrye')
  const walk = afoot ? base.filter((u) => u !== 'horse') : base
  // 건물이 여는 병종 (economy.UNIT_NEEDS) — 장창병·돌팔매병은 장정 마을, 도끼병은 목수 마을 2단, 척후는 말 목장 2단, 불화살병은 대장간 2단, 투석기는 대장간이 선 고을에서만 뽑힌다 (draftLimit 이 잠근다 · 화면은 잠긴 칸에 그 건물을 보인다)
  const R = P.realm
  const built: UnitKind[] = [...walk, ...(R.slingerYardLv > 0 ? ['slinger' as const] : []), ...(R.pikeYard > 0 ? ['pike' as const] : []), ...(R.axeLumberLv > 0 ? ['axe' as const] : []),
    ...(R.scoutRanchLv > 0 && !afoot ? ['scout' as const] : []), ...(R.firebowSmithyLv > 0 ? ['firebow' as const] : []), ...(R.catapultPerSmithy > 0 ? ['catapult' as const] : [])]
  return hasCustom(r, faction, 'sonoe') ? [...built, 'crossbow'] : built
}

/** 이번 턴에 떠날 군대인가 — 출정 · 서 있는 고을 치기 · 먼 갈 곳(goal.ts · 이번 턴에 거두면 머문다) */
function leaving(a: Army, orders: readonly Order[]): boolean {
  if (orders.some((o) => (o.kind === 'march' || o.kind === 'assault') && o.army === a.id)) return true
  const to = orders.reduce((g, o) => (o.kind === 'goal' && o.army === a.id ? o.node : g), a.goal ?? null)
  return to !== null && to !== a.at
}

/**
 * 새로 뽑은 군사가 들 군대 — 그 고을에 쉬는 제 군대(빌려준 것 빼고) 가운데 머무는 가장 큰 군대. 머무는 군대가 없으면 떠날 군대 가운데서, 아무도 없으면 없다.
 * 이름 차례로 첫 군대에 넣었더니 큰 군대가 서 있어도 곁의 작은 무리로 들거나 막 떠나는 군대를 따라갔다 (비평 12-27).
 * 손으로 뽑기 · 알아서 뽑기 · 대신 뽑기 · AI 징병이 모두 이 셈이다
 */
function draftInto(r: Realm, faction: string, node: string, orders: readonly Order[]): Army | undefined {
  const here = armiesAt(r, node).filter((a) => a.faction === faction && a.lent === undefined)
  if (here.length < 2) return here[0]
  const stay = here.filter((a) => !leaving(a, orders))
  const men = (a: Army): number => headcount(forceOf(r, a))
  return (stay.length > 0 ? stay : here).reduce((m, a) => (men(a) > men(m) ? a : m))
}

/** 징병 (FLOW §2) — 규칙에 안 맞으면 아무 일도 없다. 그 고을에 쉬는 제 군대가 있으면 거기 든다 (draftInto · `orders` 는 이번 턴의 명령 — 떠날 군대를 안다) */
function draftArmy(r: Realm, o0: Extract<Order, { kind: 'draft' }>, orders: readonly Order[], lines: ReportLine[]): void {
  const node = r.nodes[o0.node]
  if (node === undefined || node.owner !== o0.faction || r.factions[o0.faction] === undefined) return
  // 남의 나라는 달 처음 판으로 수를 정한다: 같은 달 우리 징병이 그 상한을 낮췄으면 넘친 만큼만 깎는다 (통째로 버렸다 · 검수 12-27). 우리 것은 화면이 한도를 보이니 그대로 거절한다
  const lim = draftLimit(r, o0.faction, o0.node, o0.unit)
  const cut = r.factions[o0.faction]!.mind !== 'player' && Number.isInteger(o0.n) && o0.n > lim
  const o = !cut ? o0 : { ...o0, n: o0.unit === 'catapult' ? Math.floor(lim / catapultCrew()) * catapultCrew() : Math.floor(lim) }
  if (!Number.isInteger(o.n) || o.n < 1 || o.n > lim) return
  if (!draftable(node, r, o.faction).includes(o.unit)) return
  if (o.unit === 'catapult' && o.n % catapultCrew() !== 0) return // 투석기는 한 대씩
  const need = draftNeeds(o.unit, o.n, r, o.faction) // 배의 나무 · 기병의 말 · 쇠뇌의 쇠
  if (need.iron > stockOf(r, o.faction).iron) return
  // 쇠 들려 징병 — 철을 들이면 **뽑힌 그 사람들만** 한 단계 위 무장을 든다 (철이 모자라면 그냥 뽑는다).
  // 쇠 다루는 장수가 맡은 고을에서는 모두 온 쇠 (heroes.ironhandAt)
  const ic = o.iron === true ? draftIronCost(r, o.faction, o.n, o.unit) : null
  const up = ic !== null && !ironhandAt(r, node.id) && stockOf(r, o.faction).iron - need.iron >= ic.iron ? ic : null
  // 채비 값 — 곡식, 덩이쇠(변한)는 몫을 쇠로 (쇠뇌·쇠 들리기에 쓸 쇠는 먼저 떼어 둔다 · data/customs.ts)
  const pay = draftPay(r, o.faction, o.n, need.iron + (up?.iron ?? 0), o.unit)
  const ironFixed = pay.iron + need.iron
  if (ironFixed + (up?.iron ?? 0) > stockOf(r, o.faction).iron || pay.grain > Math.max(0, stockOf(r, o.faction).grain)) return
  const tier: Equip = ironhandAt(r, node.id) ? 'iron' : (up?.to ?? r.factions[o.faction]!.equip)
  let army = draftInto(r, o.faction, node.id, orders)
  if (army === undefined) {
    if (Object.values(r.armies).filter((x) => x.faction === o.faction).length >= P.realm.armyMax) return
    const id = newArmyId(r, o.faction)
    army = { id, faction: o.faction, hero: null, mix: {}, equip: tier, morale: 1, at: node.id, march: null }
    r.armies[id] = army
  }
  const had = headcount(forceOf(r, army))
  if (up !== null) stockOf(r, o.faction).iron -= up.iron
  addMen(army, o.unit, o.n, tier)
  army.morale = Math.min(P.realm.moraleMax, (army.morale * had + o.n) / (had + o.n)) // 새로 든 사람은 사기 1
  const gone = Math.round(o.n * P.realm.draftHHPerMan)
  node.hh -= gone // 집이 사라지는 게 아니라 일손이 빠진다
  if (monthly(r)) { const was = spentThisSeason(r, node.drafted); node.drafted = { season: r.season, n: was + o.n, hh: (was > 0 ? node.drafted!.hh : 0) + gone } } // 계절 한도 장부
  stockOf(r, o.faction).grain -= pay.grain
  if (need.wood > 0) addGood(r, o.faction, 'wood', -need.wood)
  if (need.horse > 0) addGood(r, o.faction, 'horse', -need.horse)
  if (ironFixed > 0) stockOf(r, o.faction).iron -= ironFixed
  lines.push({ kind: 'draft', faction: o.faction, node: node.id, unit: o.unit, n: o.n, army: army.id })
  if (pay.iron > 0) noteOnce(r, lines, o.faction, 'deongisoe', { node: node.id, n: pay.iron, m: o.n })
  if (o.unit === 'crossbow') noteCustom(r, lines, o.faction, 'sonoe', { node: node.id, n: o.n })
  if (o.unit === 'boat' && hasCustom(r, o.faction, 'landPort')) noteOnce(r, lines, o.faction, 'landPort', { node: node.id, n: o.n })
}

/**
 * 대신 뽑기 (palace.ts · CAPITAL §1-2 대장군) — 켜 둔 나라는 계절마다 「알아서 뽑기」와 같은 셈으로 징병한다:
 * 고을마다(id 순) 뽑을 수 있는 병종에 몫(draftMix*)대로, 군량 autoDraftReserve 계절치는 남기고, 모자란 몫은 창병·방패병·궁병 차례로.
 * 봄 징병은 농사를 깎으므로 봄엔 쉰다 (AI 와 같다). 한 번에 몇 명을 뽑을지는 draftLimit 이 정한다 — 판 규칙 안에서만
 */
function applyAutoDrafts(r: Realm, orders: readonly Order[], lines: ReportLine[]): void {
  const R = P.realm
  if (seasonOf(r) === 'spring') return
  const MIX: Partial<Record<UnitKind, number>> = { spear: R.draftMixSpear, bow: R.draftMixBow, shield: R.draftMixShield, horse: R.draftMixHorse, boat: R.draftMixBoat, crossbow: R.draftMixBow,
    pike: R.draftMixPike, axe: R.draftMixAxe, slinger: R.draftMixSlinger, scout: R.draftMixScout, firebow: R.draftMixFirebow } // 건물이 연 병종도 섞는다 (형 12-25 · 안 열린 고을에서는 draftLimit 이 0)
  for (const f of Object.keys(r.factions).sort()) {
    if (!autoDraftOn(r, f)) continue
    let grain = stockOf(r, f).grain - R.autoDraftReserve * upkeepOf(r, f, true)
    for (const n of byId(Object.values(r.nodes)).filter((x) => x.owner === f)) {
      const lim = draftLimit(r, f, n.id)
      if (lim <= 0) continue
      const units = draftable(n, r, f).filter((u) => draftLimit(r, f, n.id, u) > 0)
      const w = (u: UnitKind): number => MIX[u] ?? 0
      const sum = units.reduce((s, u) => s + w(u), 0)
      const take = (unit: UnitKind, want: number): void => {
        let k = Math.min(want, draftLimit(r, f, n.id, unit), draftLimit(r, f, n.id))
        while (k > 0 && draftPay(r, f, k, 0, unit).grain > grain) k = Math.floor(k * 0.8)
        if (k <= 0) return
        const had = stockOf(r, f).grain
        draftArmy(r, { kind: 'draft', faction: f, node: n.id, unit, n: k }, orders, lines)
        grain -= had - stockOf(r, f).grain
      }
      if (sum > 0) for (const u of [...units].sort((a, b) => w(b) - w(a))) take(u, Math.floor((lim * w(u)) / sum))
      for (const u of ['spear', 'shield', 'bow'] as const) if (units.includes(u)) take(u, draftLimit(r, f, n.id, u))
    }
  }
}

/** 해산 — 제 땅에 쉬는 군대를 집으로. 사람은 그 고을 가호로 돌아간다. 장수는 남는다 */
/**
 * 회군 (형: "가는도중에 있는 군대는 회군할수 있게 해야하는거아님?") — 길 위의 군대가 떠난 고을로 돌아선다.
 * 이미 온 만큼 걸려 돌아간다 (적어도 한 계절). 기습은 풀린다. 빌려준 군대는 못 돌린다
 */
function turnBack(r: Realm, o: Extract<Order, { kind: 'turnBack' }>, lines: ReportLine[]): void {
  const a = r.armies[o.army]
  const m = a?.march
  if (a === undefined || m === null || m === undefined || a.lent !== undefined) return
  const ed = r.edges[m.edge]
  const total = ed !== undefined ? marchTurns(r, ed) : 1
  a.march = { from: m.to, to: m.from, edge: m.edge, left: Math.max(1, total - m.left), ambush: false, aim: r.nodes[m.from]?.owner ?? null }
  lines.push({ kind: 'recall', faction: a.faction, army: a.id, node: m.to, why: 'order' })
}

function disbandArmy(r: Realm, o: Extract<Order, { kind: 'disband' }>, lines: ReportLine[]): void {
  const a = r.armies[o.army]
  if (a === undefined || a.march !== null) return
  const node = r.nodes[a.at]
  if (node === undefined || node.owner !== a.faction) return
  const n = headcount(forceOf(r, a))
  node.hh += Math.round(n * P.realm.draftHHPerMan) // 빠졌던 일손이 돌아온다
  if (a.hero !== null && r.heroes[a.hero] !== undefined) r.heroes[a.hero]!.at = node.id // 장수는 그 고을에 혼자 남는다
  delete r.armies[a.id]
  lines.push({ kind: 'disband', army: a.id, node: node.id, n })
}

/** 남의 도읍을 빼앗으면 이름의 「도읍」을 「옛터」로 — 차지한 쪽의 도읍이 아니다 (형 10-31: "옛터를 먹었다고 도읍이라 이름 짓지 마") */
function ruinName(r: Realm, node: RNode): void {
  // 이름은 판을 짤 때만 정해 readonly 다 — 빼앗긴 도읍만 여기서 고쳐 쓴다 (부르는 곳이 이 node 를 계속 쓰므로 갈아 끼우지 않는다)
  if (node.owner !== null && r.factions[node.owner]?.capital !== node.id) (node as { name: string }).name = node.name.replace('도읍', '옛터')
}

/** 도읍이 떨어지면 그 나라가 잡아 두었던 빼앗은 쪽 장수들이 풀려난다 */
function freeAtCapital(r: Realm, node: string, prevOwner: string | null, taker: string, lines: ReportLine[]): void {
  if (prevOwner === null || r.factions[prevOwner]?.capital !== node) return
  releaseCaptives(r, prevOwner, taker, 'take', lines)
}

/** 개척 (FLOW §2) — 제 고을 사람을 길로 맞닿은 빈땅으로. 규칙에 안 맞으면 아무 일도 없다 (economy.settleLimit) */
function settleLand(r: Realm, o: Extract<Order, { kind: 'settle' }>, lines: ReportLine[]): void {
  if (r.factions[o.faction] === undefined) return
  if (!Number.isInteger(o.n) || o.n < 1 || o.n > settleLimit(r, o.faction, o.from, o.to)) return
  const from = r.nodes[o.from]!
  const to = r.nodes[o.to]!
  if (to.owner === null) { // 새 마을 값 (economy.foundCost)
    const fc = foundCost(r, o.faction, freeSite(to))
    stockOf(r, o.faction).grain -= fc.grain
    addGood(r, o.faction, 'wood', -fc.wood)
    to.foundedBy = o.faction // 새로 연 마을 — 새내기 유예가 묻는다 (grace.freshSpared)
  }
  from.hh -= o.n
  to.hh += o.n
  to.owner = o.faction
  to.takenAt = r.season
  stockOf(r, o.faction).grain -= settleCost(o.n).grain
  if (monthly(r)) from.settledOut = { season: r.season, n: spentThisSeason(r, from.settledOut) + o.n } // 계절 한도 장부
  addGood(r, o.faction, 'wood', -settleCost(o.n).wood)
  revealAround(r, o.faction, o.to)
  lines.push({ kind: 'settle', faction: o.faction, from: o.from, to: o.to, n: o.n })
}

/** 새로 쥔 땅에 서면 그 땅과 길로 맞닿은 이웃의 땅이 보인다 (판을 열 때 제 땅의 이웃을 아는 것과 같다). 군세는 아니다 */
function revealAround(r: Realm, faction: string, node: string): void {
  const known = (r.intel[faction] ??= {})
  known[node] ??= { land: true, force: null, alert: null }
  for (const nb of neighbors(r, node)) known[nb] ??= { land: true, force: null, alert: null }
}

function applyArmyOrders(r: Realm, orders: readonly Order[], lines: ReportLine[], after: AfterPaid = NO_AFTER): void {
  // 사건 카드의 값은 달 처음 곳간이 바탕 — 화면이 보인 값 그대로 나가게 미리 적어 둔다 (events.cardPreview base)
  const cardBase = r.player !== undefined && r.stock[r.player] !== undefined ? { grain: r.stock[r.player]!.grain - after.grain, iron: r.stock[r.player]!.iron - after.iron } : undefined
  const later: Array<Extract<Order, { kind: 'merge' }>> = []
  for (const o of orders) {
    if (o.kind === 'split') splitArmy(r, o, lines)
    else if (o.kind === 'merge') { if (!mergeArmy(r, o, lines)) later.push(o) }
    else if (o.kind === 'rationStock') { const a = r.armies[o.army]; if (a !== undefined && a.faction === r.player) stockRations(r, a, o.fill, false, undefined, o.to) }
    else if (o.kind === 'draft') draftArmy(r, o, orders, lines)
    else if (o.kind === 'disband') disbandArmy(r, o, lines)
    else if (o.kind === 'turnBack') turnBack(r, o, lines)
    else if (o.kind === 'settle') settleLand(r, o, lines)
    else if (o.kind === 'party') formParty(r, o, lines)
    else if (o.kind === 'partyGo') moveParty(r, o)
    else if (o.kind === 'partyJoin') joinParty(r, o, lines)
    else if (o.kind === 'migrate') migrateHouses(r, o, lines)
    else if (o.kind === 'place') placeHouses(r, o, lines)
    else if (o.kind === 'call') applyCall(r, o, lines)
    else if (o.kind === 'migrateAuto') setMigrateAuto(r, o)
    else if (o.kind === 'tax') applyTax(r, o)
    else if (o.kind === 'rush') applyRush(r, o)
    else if (o.kind === 'guard') applyGuard(r, o, lines)
    else if (o.kind === 'arm') applyArm(r, o, lines)
    else if (o.kind === 'build') applyBuild(r, o, lines)
    else if (o.kind === 'trap') applyTrap(r, o, lines)
    else if (o.kind === 'work') applyWork(r, o, lines)
    else if (o.kind === 'clearLot') applyClearLot(r, o, lines)
    else if (o.kind === 'wonder') applyWonder(r, o, lines)
    else if (o.kind === 'palace') applyPalace(r, o, lines)
    else if (o.kind === 'seat') applySeat(r, o, lines)
    else if (o.kind === 'autoDraft') applyAutoDraft(r, o)
    else if (o.kind === 'feast') applyFeast(r, o, lines)
    else if (o.kind === 'buy') applyBuy(r, o, lines)
    else if (o.kind === 'sell') applySell(r, o, lines)
    else if (o.kind === 'scale') applyScale(r, o, lines)
    else if (o.kind === 'wish') applyWish(r, o, lines)
  }
  applyHeroOrders(r, orders, lines) // 맡기기·이끌기·회유·들이기 — 나누기·해산 뒤 (떼어 낸 군대를 이끌 수 있게)
  applyTalks(r, orders, lines) // 옥중 담판 — 회유를 건 뒤 (처음 회유하는 계절에도 열린다 · woo.ts)
  // 장수를 빼낸 군대와 합치기 — 장수가 아직 이끄는 채라 못 합친 것을 장수 명령 뒤에 한 번 더 (형 10-26: "한 장수를 빼고 … 두 부대 합치기가 안 됨")
  for (const o of later) mergeArmy(r, o, lines)
  sendExpeditions(r, orders, lines) // 원정 — 장수 명령 뒤 (군대에서 빠진 장수도 보낼 수 있게)
  resolveCourt(r, orders, lines) // 조정 건의의 답 — 우리 다른 명령 뒤에 남은 곳간으로 (court.ts)
  resolveCard(r, orders, lines, cardBase) // 사건 카드의 답 — 가을걷이(7) 전에 (가뭄·풍년이 그해 배수를 건다)
  settleAfter(r, after) // 차지한 뒤 고른 것의 집 — 이달 명령을 다 치른 뒤에 떠나고 돌아온다
}

/** 출발 전에 내정 명령, 사건 카드의 답, 자동 징병을 차례대로 처리한다. */
function readyForMarches(r: Realm, orders: readonly Order[], lines: ReportLine[], after: AfterPaid): void {
  // 칠 채비 — 이번 턴이 칠 턴이었던 채비는 걷는다 (AI 가 이번 턴 출정으로 냈거나 거뒀다). 옛 판엔 채비가 없다
  for (const a of Object.values(r.armies)) if (a.strike !== undefined && a.strike.at <= r.season) delete a.strike
  applyArmyOrders(r, orders, lines, after)
  applyAutoDrafts(r, orders, lines) // 대장군의 대신 뽑기 — 우리 징병 명령 뒤에 (palace.ts)
}

function applyOrders(r: Realm, orders: readonly Order[], lines: ReportLine[], after: AfterPaid): void {
  readyForMarches(r, orders, lines, after)
  applyMarchOrders(r, orders, lines)
}

/** 눈이나 장맛물 피해를 입고 출발할 병력. 군량은 이 병력으로 계산한다. */
export function marchWeather(r: Realm, a: Army, ed: REdge): { army: Army; why: ReturnType<typeof blockedWhy> } {
  const why = blockedWhy(ed, r)
  if (why === null) return { army: a, why }
  const army = plainClone(a)
  scaleMix(army, 1 - (why === 'winterPass' ? P.realm.hardFrostLoss : P.realm.hardFloodLoss))
  army.morale = Math.max(P.realm.moraleFloor, a.morale - P.realm.hardMorale)
  return { army, why }
}

/** 출정 명령을 적용하고 군량을 싣는다. */
function applyMarchOrders(r: Realm, orders: readonly Order[], lines: ReportLine[]): void {
  // 서 있는 고을을 친다 — 그 고을이 남의 땅이고 싸울 사이(동맹·화친이 아님)일 때만. 들어온 길로 한 계절에 닿은 것으로 친다
  for (const o of orders) {
    if (o.kind !== 'assault') continue
    const a = r.armies[o.army]
    const node = a !== undefined ? r.nodes[a.at] : undefined
    if (a === undefined || node === undefined || a.march !== null || node.owner === null || node.owner === a.faction || node.kind === 'sodo' || friendly(r, a.faction, node.owner)) continue
    const ed = byId(Object.values(r.edges)).find((e) => e.a === a.at || e.b === a.at)
    if (ed === undefined) continue
    a.food = Math.max(a.food ?? 0, 1)
    a.march = { from: a.at, to: a.at, edge: ed.id, left: 1, ambush: false, aim: node.owner }
  }
  // 여섯 마을의 뜻(사로) — 이번 계절에 물은 나라: 같은 계절 그 나라(사로)의 다른 군대도 그리로는 떠나지 않는다 (물은 나라와 물린 나라 둘로 적는다: 남의 출정까지 막았다 · 검수 12-27)
  const asked = new Set<string>()
  // 먼 갈 곳이 있는 군대 — 이번 걸음을 명령으로 (goal.ts)
  for (const o of [...orders, ...goalSteps(r, orders, lines)]) {
    if (o.kind !== 'march') continue
    const a = r.armies[o.army]
    const ed = r.edges[o.edge]
    if (a === undefined || ed === undefined || a.march !== null) continue
    const to = otherEnd(ed, a.at)
    if (to === null) continue
    // AI 의 명령은 계절 처음의 판으로 짰다 — 이번 계절 1 에서 화친을 맺은 나라 땅으로는 가지 않는다 (깨는 것은 플레이어만 고른다)
    const owner = r.nodes[to]?.owner ?? null
    if (r.factions[a.faction]?.mind !== 'player' && owner !== null && relationOf(r, a.faction, owner).state === 'truce') continue
    // 여섯 마을의 뜻(사로) — 사이가 무던한(중립) 나라는 불시에 치지 못한다. 이번 계절엔 묻고(싸움을 정하고) 다음 계절에 떠난다
    const askKey = `${a.faction}|${owner ?? ''}`
    if (owner !== null && owner !== a.faction && (asked.has(askKey) || asksFirst(r, a.faction, to))) {
      if (!asked.has(askKey)) {
        asked.add(askKey)
        declareWar(r, a.faction, owner, lines, 'council')
        noteCustom(r, lines, a.faction, 'yeoseotmaeul', { node: to, other: owner })
      }
      continue
    }
    // 진군 방식 — 그 길·고을에 맞지 않으면 대로/밤길로 (옛 명령은 ambush 하나뿐이다)
    const opts = approachOptions(r, ed, to)
    // 옛 명령 · AI 의 기습 — 강 있는 길이면 여울로 건넌다 (갈대에 더 숨는다)
    const want = o.approach ?? (o.ambush ? (opts.includes('ford') ? 'ford' : 'night') : 'road')
    const approach: Approach = opts.includes(want) ? want : o.ambush && opts.includes('night') ? 'night' : 'road'
    // 계절에 막힌 길 (형: "불가능하게 만들지 말고 패널티") — 더 걸리고, 얼거나 떠내려가 사람을 잃는다
    const weather = marchWeather(r, a, ed)
    const why = weather.why
    if (why !== null) {
      const before = headcount(forceOf(r, a))
      Object.assign(a, weather.army)
      lines.push({ kind: 'blocked', army: a.id, edge: ed.id, why, lost: Math.max(0, before - headcount(forceOf(r, a))) })
    }
    const left = tripTurns(r, a, ed, approach)
    // 군량 — 길 계절에 더해 몇 계절치를 챙기나. 더 챙길수록 곡식이 들고, 0 이면 닿자마자 바닥이다
    const extra = rationFor(r, a, o.ration, left)
    const local = isolatedGarrison(r, a)
    if (extra > 0) {
      const cost = rationCost(r, a, left, extra)
      if (local !== undefined) local.localGrain = (local.localGrain ?? 0) - cost
      else stockOf(r, a.faction).grain -= cost
    }
    a.foodValue = (a.foodValue ?? 0) + (extra > 0 ? rationCost(r, a, left, extra) : 0)
    a.food = rationTurns(r, a, left, extra) // 군량은 턴으로 센다 (달 시계면 계절치 하나가 석 달)
    a.march = { from: a.at, to, edge: ed.id, left, ambush: approach !== 'road', ...(approach !== 'road' && approach !== 'night' ? { approach } : {}), ...(why !== null ? { hard: why } : {}), ...(o.follow === true ? { follow: true } : {}), ...(o.adviser !== undefined && r.heroes[o.adviser]?.faction === a.faction ? { adviser: o.adviser } : {}), aim: owner, ...(o.force === true ? { force: true as const } : {}) }
  }
  // 칠 채비 — 떠나지 않고 제 자리에 모여 다음 턴에 그 길로 친다 (ai.ts poised · 지도가 「칠 채비」로 보여 준다). 달 시계에서만
  for (const o of orders) {
    if (o.kind !== 'poise' || !monthly(r)) continue
    const a = r.armies[o.army]
    const ed = r.edges[o.edge]
    if (a === undefined || ed === undefined || a.march !== null) continue
    const to = otherEnd(ed, a.at)
    if (to === null) continue
    a.strike = { node: to, edge: ed.id, at: r.season + 1, ambush: o.ambush, ...(o.est !== undefined ? { est: o.est } : {}) }
  }
}

/** 이 길로 이 고을을 칠 때 고를 수 있는 진군 방식 — 대로는 늘, 남의 땅이면 밤길, 강이면 여울, 산이면 산기슭, 산성·높은 터면 절벽 */
export function approachOptions(r: Realm, ed: REdge, to: string): Approach[] {
  const node = r.nodes[to]
  const out: Approach[] = ['road']
  if (node === undefined || node.owner === null || node.kind === 'sodo') return out
  out.push('night')
  if (ed.waterway === 'river') return out
  if (ed.kind === 'ford' || ed.kind === 'reeds' || ed.tags.includes('shallows')) out.push('ford')
  if (ed.kind === 'pass' || ed.kind === 'forest' || ed.tags.includes('pines') || node.kind === 'fort' || node.tags.includes('high')) out.push('ridge')
  if (node.kind === 'fort' || node.tags.includes('high')) out.push('cliff')
  return out
}

/** 행군의 진군 방식 — 옛 판은 ambush 하나뿐이었다 */
export function approachOf(m: { readonly ambush: boolean; readonly approach?: Approach }): Approach {
  return m.approach ?? (m.ambush ? 'night' : 'road')
}

/**
 * 길 계절에 더해 `extra` 계절치를 챙기는 곡식 — 사람 × 계절치 × (길 계절 + 기본 계절) × extra/기본.
 * extra 가 기본(rationReserve)이면 옛 "넉넉히"와 같은 값, 0 이면 들지 않는다(옛 "가볍게"). 사이는 곧게 나눈다.
 */
export function rationCost(r: Realm, a: Army, left: number, extra: number = P.realm.rationReserve): number {
  const R = P.realm
  if (extra <= 0) return 0
  const full = headcount(forceOf(r, a)) * R.rationPerSoldier * R.rationPack * (left / perSeason(r) + R.rationReserve) // 길 턴은 계절치로
  const wanted = left + seasons(r, extra)
  const share = monthly(r) && wanted > 0 ? Math.max(0, wanted - (a.food ?? 0)) / wanted : 1
  return Math.ceil((R.rationReserve > 0 ? (full * extra) / R.rationReserve : full) * share)
}

/** 명령의 군량 → 더 챙길 계절 수 (옛 'light' 0 · 'full' 기본) */
export function rationExtra(want: Ration | undefined): number | undefined {
  if (want === undefined) return undefined
  if (want === 'light') return 0
  if (want === 'full') return P.realm.rationReserve
  return Math.max(0, Math.min(P.realm.rationMaxExtra, Math.floor(want)))
}

/**
 * 실제로 챙길 계절 수 (길 계절에 더해).
 *  - 옛 'full': 기본만큼 — 곡식이 모자라면 0 (옛 규칙 그대로, 옛 판 다시 돌리기가 같게)
 *  - 수: 그 수까지 곡식이 대는 만큼
 *  - 고르지 않았으면(AI · 군량을 건드리지 않은 유저): 곡식이 군량 값의 aiRationRich 배 넘게 있어야 기본만큼 (나라 살림이 마르지 않게)
 * `grain` — 이 군대가 쓸 곡식. 화면은 이번 달 다른 데 쓰기로 한 몫을 뺀 것을 준다
 */
export function rationFor(r: Realm, a: Army, want: Ration | undefined, left: number, grain = rationGrainOf(r, a)): number {
  const R = P.realm
  if (want === undefined) return grain >= rationCost(r, a, left) * R.aiRationRich ? R.rationReserve : 0
  if (want === 'full') return grain >= rationCost(r, a, left) ? R.rationReserve : 0
  let n = rationExtra(want)!
  while (n > 0 && grain < rationCost(r, a, left, n)) n--
  return n
}

export function rationTurns(r: Realm, a: Army, travel: number, extra: number): number {
  const packed = a.food ?? 0
  const supplied = r.nodes[a.at]?.owner === a.faction
    && (extra > 0 || (!monthly(r) && isolatedGarrison(r, a) === undefined))
  return supplied ? Math.max(packed, travel + seasons(r, extra)) : packed
}

export function rationGrainOf(r: Realm, a: Army): number {
  const local = isolatedGarrison(r, a)
  if (local !== undefined) return local.localGrain ?? 0
  return r.nodes[a.at]?.owner === a.faction ? stockOf(r, a.faction).grain : 0
}

/**
 * 군량을 못 싣는 까닭 — 화면이 고르게 하기 전에 먼저 묻는다 (비평 12-27: 우리 땅 밖에서도 「군량을 더」를 팔고, 끊긴 고을에선 곳간 탓을 했다). 실을 수 있으면 null.
 * away 우리 고을이 아니다 · cut 도읍과 끊긴 고을이라 그 고을 곡식뿐인데 모자란다 · short 나라 곳간이 모자란다. `need` 는 한 몫의 값 · `grain` 은 이 군대가 쓸 곡식(rationGrainOf)
 */
export function rationStop(r: Realm, a: Army, need: number, grain = rationGrainOf(r, a)): 'away' | 'cut' | 'short' | null {
  if (a.march !== null || r.nodes[a.at]?.owner !== a.faction) return 'away'
  if (grain >= need) return null
  return isolatedGarrison(r, a) !== undefined ? 'cut' : 'short'
}

/** 절벽 타기가 될 확률 — 적을수록 · 무예 높을수록 · 산사람이면 */
export function cliffChance(r: Realm, a: Army): number {
  const R = P.realm
  const h = heroOf(r, a)
  const men = headcount(forceOf(r, a))
  let p = R.apCliffBase - Math.max(0, men - R.apCliffFreeMen) / 100 * R.apCliffPerHundred + R.apCliffPerMu * ((h?.mu ?? 3) - 5)
  if (hasTrait(h, 'mountain')) p += R.apCliffMountain
  return Math.min(R.ambushMax, Math.max(R.ambushMin, p))
}

/** 진군 방식마다 숨는 덤 — 밤길은 바탕 은폐 그대로 */
export function approachConceal(ap: Approach): number {
  return ap === 'ford' ? P.realm.apFordConceal : ap === 'ridge' ? P.realm.apRidgeConceal : 0
}

/** 불을 놓을 수 있는 싸움터 — 갈대·숲·솔숲, 장마철이 아니면 */
export function fireable(ed: REdge | undefined, node: RNode | undefined, season: SeasonOfYear): boolean {
  if (season === 'summer') return false
  if (ed !== undefined && (ed.kind === 'reeds' || ed.kind === 'forest' || ed.tags.includes('reeds') || ed.tags.includes('pines'))) return true
  return node !== undefined && (node.tags.includes('reeds') || node.tags.includes('pines'))
}

const WATER: ReadonlySet<EdgeKind> = new Set(['ford', 'reeds', 'sea', 'mudflat'])
export const isWater = (k: EdgeKind | undefined): boolean => k !== undefined && WATER.has(k)
// Fords, reed beds and ports reached overland can be fought on foot.
const navalApproach = (k: EdgeKind): boolean => k === 'sea' || k === 'mudflat'
/** 바닷길로 고을에 닿은 군은 물가에서 올라온다 — 바다는 여울 지도(물을 건넘), 갯벌은 갈대 지도로 싸운다. 뭍 길은 그대로. */
export { landingKind } from '../field/map.ts'

/** 2 — 정찰: 땅을 열고 군세를 a=0 으로 · 들키면 경계 + (SYSTEMS §2-4) · 나라마다 정찰꾼 수(scouts.scoutCap)까지, 같은 곳은 한 번 */
function resolveScouts(r: Realm, orders: readonly Order[], lines: ReportLine[]): void {
  const R = P.realm
  const sent = new Map<string, Set<string>>()
  for (const o of orders) {
    if (o.kind !== 'scout') continue
    const node = r.nodes[o.node]
    const known = r.intel[o.faction]
    if (node === undefined || known === undefined || node.owner === o.faction) continue
    const went = sent.get(o.faction) ?? sent.set(o.faction, new Set()).get(o.faction)!
    if (went.has(node.id) || went.size >= scoutCap(r, o.faction)) continue
    went.add(node.id)
    const scout = o.hero !== null ? r.heroes[o.hero] : undefined
    const ourRyak = scout !== undefined && scout.status === 'free' ? scout.ryak : R.scoutRyak
    const theirRyak = bestRyak(r, armiesAt(r, node.id).filter((a) => a.faction !== o.faction))
    // 길 비켜 주기(변한) — 길을 막지 않는 나라는 남의 척후도 잘 못 알아챈다 (data/customs.ts)
    const open = node.owner !== null && node.owner !== o.faction && hasCustom(r, node.owner, 'girbikyeo') ? 1 - R.girbiSpy : 1
    const pDetect = Math.min(1, Math.max(0, (R.scoutDetectBase + R.scoutDetectPerRyak * (theirRyak - ourRyak)) * open))
    const detected = roll(r.seed, r.season, `scout:${o.faction}:${node.id}`) < pDetect
    const w = r.watch[node.id]!
    if (detected) w.alert = Math.min(R.alertMax, w.alert + R.alertOnDetect)
    known[node.id] = {
      land: true,
      force: { f0: nodeStrength(r, node.id, node.owner, o.faction), src: 'scout', u: roll(r.seed, r.season, `scout-u:${o.faction}:${node.id}`), season: r.season, ...seenShares(r, node.id, node.owner, o.faction) },
      alert: { v: w.alert, season: r.season },
      // 그 고을 주인 나라의 곳간 — 척후가 곡식 수레·창고를 보고 온다 (회의의 「먼저 공작」 · 굴림 없음)
      ...(node.owner !== null && node.owner !== o.faction ? { grain: { v: stockOf(r, node.owner).grain, season: r.season } } : {}),
    }
    for (const nb of neighbors(r, node.id)) known[nb] ??= { land: true, force: null, alert: null }
    noteMet(r, o.faction, heroesAtNode(r, node.id))
    lines.push({ kind: 'scout', faction: o.faction, node: node.id, detected })
  }
}

/** 협공의 전투력 — 군대마다 제 길의 도하·기습으로 셈해 더하고, 길이 둘 이상이면 ×pincer (SYSTEMS §4-5) */
export function groupPower(
  r: Realm,
  atks: readonly { army: Army; edge: REdge; ambush: 'none' | 'success' | 'caught' }[],
  defF: Force,
  fort: number,
): number {
  const season = seasonOf(r)
  let f = 0
  for (const x of atks) {
    const field = { fort, crossing: x.edge.kind === 'ford' && season !== 'winter', ambush: x.ambush, snipeAtk: 1, snipeDef: 1, edge: x.edge.kind }
    f += power(forceOf(r, x.army), defF, field, 'atk')
  }
  return new Set(atks.map((x) => x.edge.id)).size >= 2 ? f * P.realm.pincer : f
}

/** 정면 승산과 전투가 같은 수비군 사기로 계산한다. 토벌의 효과는 전투 시작값에만 반영한다. */
function settlementDefense(r: Realm, armies: readonly Army[], attacker: string, defender: string | undefined, node: RNode): Force {
  const force = mergeForces(r, armies)
  if (attacker !== r.player || defender !== node.owner) return force
  const raid = raidDefenseAt(r, node)
  return raid === null ? force : { ...force, morale: force.morale * (1 - raid.drop) }
}
/**
 * 정면으로 치면 친 쪽이 이길 확률 — 판정(fight)의 맞붙기 전 승률과 같은 셈. 기습·저격·길목 지킴·원군 물결은 뺀다 · 판을 바꾸지 않는다.
 * 우리 고을로 오는 적의 예고(warn.ts)가 쓴다 — 화면의 「지킬 가망」과 판정이 같은 셈이어야 한다 (ODDS · 보정 시험).
 * `extra` — 이번 달 그 고을로 들일 우리 군대(같은 달 닿으면 지키는 쪽에 선다 · fight 의 원군) · `atkScale` — 친 쪽 힘의 배(범위의 끝)
 */
export function frontOdds(r: Realm, legs: readonly { army: Army; edge: REdge }[], to: string, extra: readonly Army[] = [], atkScale = 1): number {
  const node = r.nodes[to]
  const a = legs[0]?.army
  if (node === undefined || a === undefined) return 0
  const here = armiesAt(r, to).filter((d) => !allied(r, a.faction, d.faction))
  const defenders = [...here, ...extra.filter((x) => !here.some((d) => d.id === x.id))]
  const defFaction = node.owner !== null && !allied(r, a.faction, node.owner) ? node.owner : defenders[0]?.faction
  const militia = militiaOf(r, to)
  const standing = militia !== null && militia.faction === defFaction ? [...defenders, militia] : defenders
  if (standing.reduce((s, d) => s + headcount(forceOf(r, d)), 0) < 1) return 1
  const season = seasonOf(r)
  const atkF = mergeForces(r, legs.map((x) => x.army))
  const defF = settlementDefense(r, standing, a.faction, defFaction, node)
  const fort = siegeFort(r, a.faction, node, fortMul(node, season))
  const fa = groupPower(r, legs.map((x) => ({ army: x.army, edge: x.edge, ambush: 'none' as const })), defF, fort) * atkScale
  const fd = power(defF, atkF, { fort, crossing: false, ambush: 'none', snipeAtk: 1, snipeDef: 1, edge: legs[0]!.edge.kind, ambushed: false, port: node.kind === 'port' }, 'def')
  return winChance(fa, fd)
}

/**
 * 싸움에 함께 선 장수들 — 싸운 나라들이 서로의 장수를 본다 (heroes.heroSeen). 싸우기 전에 부른다 (지면 군대에서 빠지니까)
 */
function meet(r: Realm, sides: ReadonlyArray<{ readonly hero: string | null; readonly faction?: string }>): void {
  const heroes = sides.map((x) => x.hero).filter((h): h is string => h !== null)
  const factions = new Set(heroes.map((h) => r.heroes[h]?.faction).filter((f): f is string => f !== undefined))
  for (const s of sides) if (s.faction !== undefined) factions.add(s.faction)
  for (const f of [...factions].sort()) noteMet(r, f, heroes)
}

/**
 * 들판에서 마주칠 사이인가 — 다른 나라이고, 동맹·화친이 아니며, 전쟁 중이거나 한쪽이 다른 쪽 땅으로 가고 있다.
 * 중립끼리 그냥 엇갈려 지나가는 길은 싸움이 아니다.
 */
function meetHostile(r: Realm, a: Army, b: Army): boolean {
  if (a.faction === b.faction || allied(r, a.faction, b.faction) || friendly(r, a.faction, b.faction)) return false
  if (relationOf(r, a.faction, b.faction).state === 'war') return true
  return r.nodes[a.march!.to]?.owner === b.faction || r.nodes[b.march!.to]?.owner === a.faction
}

/**
 * 싸움 한쪽의 장수들 — 함께 친 군대마다의 장수 (다친 장수는 못 이끈다). 통솔이 가장 높은 이가 총대장, 나머지는 부장
 * (형 10-25: "장수 3 분대를 동시에 치러 보내면 장수가 한 명만 나오는데")
 */
function sideHeroes(r: Realm, armies: readonly Army[]): Hero[] {
  const out: Hero[] = []
  for (const a of armies) {
    const h = heroOf(r, a)
    if (h !== null && !out.some((x) => x.id === h.id)) out.push(h)
  }
  return out.sort((x, y) => y.tong - x.tong || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
}

/** 싸움 한쪽의 총대장 */
function leadHero(r: Realm, armies: readonly Army[]): Hero | null {
  return sideHeroes(r, armies)[0] ?? null
}

/** 군량이 바닥인 채로 싸우나 — 한 군대라도 */
function hungryOf(armies: readonly Army[]): boolean {
  return armies.some((a) => a.food !== undefined && a.food <= 0)
}

/** 이 나라가 그 고을을 이번 계절(또는 지난 계절)에 정찰·첩자로 봤나 — 귀띔이 잘 맞는다 */
function freshSight(r: Realm, faction: string, node: string): boolean {
  const k = r.intel[faction]?.[node]?.force
  return k !== null && k !== undefined && k.src !== 'watch' && r.season - k.season <= seasons(r, 1) // 파수가 멀찍이 본 것은 귀띔이 아니다
}

/** tactics.Side 를 만든다 */
/** 상대 장수와 겨뤄 본 적이 있나 — 이 싸움에서 만나기(meet) **전에** 본다 (낌새 habit) */
function knewLead(r: Realm, faction: string, foes: readonly Army[]): boolean {
  const h = leadHero(r, foes)
  return h !== null && heroSeen(r, faction, h.id)
}
const knowFoe = (s: Side, knew: boolean): Side => (knew ? { ...s, knowsFoe: true } : s)

/** 맡긴 싸움의 지휘 버릇 — 장수 특성 가운데 싸움에 걸리는 첫 것 (tactics.BattleStyle) */
function styleOf(h: Hero): { style?: BattleStyle } {
  const s = BATTLE_STYLES.find((x) => hasTrait(h, x))
  return s !== undefined ? { style: s } : {}
}

/**
 * 장수 깃발을 「겨루기 → 사로잡기」 하나씩만 보이는 안내 싸움인가 — 배우는 판은 늘, 1장(마한)과 1:1 판(쇠의 바다)은 장수끼리 맞선 첫 싸움 한 번만
 * (첫 30분 깔때기 · docs/realm/FIRST-HOUR.md 지연 3 · 11-11: 1장에선 첫 겨루기를 23턴에야 썼다 ·
 *  FIRST-HOUR-20261122 TOP 2: 배우는 판 다음 판인 쇠의 바다는 60분 안 첫 생포가 열 판에 다섯뿐이었다)
 */
export function lessonOn(r: Realm, faction: string): boolean {
  if (r.factions[faction]?.mind !== 'player') return false
  if (r.region === 'tutorial' && r.heroes['tut-haebi']?.faction === faction && canVanguard(r.heroes['tut-haebi']!)) return false
  return r.region === 'tutorial' || ((r.scenario?.id === 'mahan' || r.region === 'byeonhan-mini') && r.lessonDone !== true)
}
/** 1장의 안내 싸움이 열렸다 — 장수끼리 맞섰으면 다음부터는 깃발을 다 보인다 */
function markLesson(r: Realm, a: Side, d: Side): void {
  if (r.region !== 'tutorial' && (a.lesson === true || d.lesson === true) && a.hero !== null && d.hero !== null) r.lessonDone = true
}

function lineArt(h: Hero): Art | undefined {
  return canVanguard(h) ? 'vanguard' : relicHas(h, 'chant') ? 'rite' : heroArt(h)
}

/** 실제로 군대를 이끄는 장수의 지형 특기와 그 군대가 밟는 길. */
export function terrainCommandOf(hero: Hero, army: Pick<Army, 'mix'>, via: EdgeKind | undefined, art = lineArt(hero)): NonNullable<Side['hero']>['terrainCommand'] {
  const role = hasTrait(hero, 'mountain') ? 'mountain' : hasTrait(hero, 'river') ? 'river' : undefined
  if (art !== 'ambush' || !role) return undefined
  const approach = via === 'pass' ? 'mountain' : via === 'ford' ? 'river' : null
  return { role, mix: army.mix, approach }
}

export function sideOf(
  r: Realm, armies: readonly Army[], f: Force, F: number, faction: string,
  o: { water: boolean; edge?: EdgeKind; fire: boolean; flank: boolean; seen: boolean; moraleBonus?: number; captureBonus?: number; terrain?: Terrain; routes?: ReadonlyMap<string, EdgeKind> },
): Side {
  const hs = sideHeroes(r, armies)
  const h = hs[0] ?? null
  const asSide = (x: Hero): NonNullable<Side['hero']> => {
    const duel = relicSum(x, 'duel') // 계림로 보검 · 비파형동검 — 겨루기에서만 (relics.ts)
    // 잔무늬거울 — 비기가 진중 굿이 되고 굿의 사기가 오른다 · 팔주령 — 지는 합에서 사기가 덜 꺾인다 (relics.ts)
    const chant = relicHas(x, 'chant')
    const breakthrough = x.faction === r.player && canVanguard(x)
    const art = lineArt(x)
    const army = armies.find(a => a.hero === x.id)
    const terrainCommand = army ? terrainCommandOf(x, army, o.routes?.get(army.id) ?? o.edge, art) : undefined
    const steady = relicMul(x, 'steady')
    const wake = wakeOf(r, x)
    return {
      ...(terrainCommand ? { terrainCommand } : {}),
      ...(breakthrough ? { breakthrough: true as const } : {}),
      id: x.id, mu: x.mu, ryak: x.ryak, coward: hasTrait(x, 'coward'), ...(art !== undefined ? { art } : {}), ...styleOf(x), ...(duel > 0 ? { duel } : {}),
      ...(chant ? { chant: relicMul(x, 'chant') } : {}), ...(steady !== 1 ? { steady } : {}), ...(wake !== null ? { wake } : {}), ...(wake !== null && trueWakeOf(r, x) ? { trueWake: true as const } : {}),
    }
  }
  const specials: Cmd[] = []
  if (o.fire) specials.push('fire')
  // 땅의 수 — 배 들이받기는 수군이 넉넉한 쪽만 (전체의 15%)
  const n = headcount(f)
  const boats = n > 0 && (f.mix.boat ?? 0) / n >= 0.15
  const terrain: Terrain = { ...(o.terrain ?? {}), ...(o.water && boats ? { ram: true } : {}), ...(o.flank ? { height: true } : {}) }
  // 쉬움(촌장) — 판 내내 우리 쪽이 세다 (형 10-26: "촌장급은 진짜 뭘 해도 승리할 정도로")
  const easy = (r.tier ?? 1) < 1 && r.region !== 'tutorial' && r.factions[faction]?.mind === 'player'
  // 소도 큰 제단 — 그 공사를 쥔 나라는 모든 싸움에서 사기가 높다 (wonders.ts)
  const altar = wonderMorale(r, faction)
  const mb = (o.moraleBonus ?? 0) + (easy ? P.realm.easyMorale : 0) + altar
  // 말머리 뿔잔 — 지닌 장수가 있는 쪽은 호궤 곡식이 덜 든다 (relics.ts)
  const feast = Math.max(1, Math.round(feastCost(n) * Math.min(1, ...hs.map((x) => relicMul(x, 'feast')))))
  return {
    F: easy ? F * P.realm.easyPower : F, mix: f.mix, ...(f.kit !== undefined ? { kit: f.kit } : {}), morale: f.morale, hero: h === null ? null : asSide(h),
    ...(hs.length > 1 ? { aides: hs.slice(1).map(asSide) } : {}),
    hungry: hungryOf(armies), specials, terrain, water: o.water, player: r.factions[faction]?.mind === 'player', seen: o.seen,
    ...(o.moraleBonus !== undefined || easy || altar > 0 ? { moraleBonus: mb } : {}),
    ...((o.captureBonus ?? 0) + (easy ? P.realm.easyCapture : 0) > 0 ? { captureBonus: (o.captureBonus ?? 0) + (easy ? P.realm.easyCapture : 0) } : {}),
    ...(easy ? { easy: true } : {}),
    // 배우는 판 — 우리 쪽 사로잡기는 반드시 되고, 상대는 우리 장수를 잡지 않는다 (형: "튜토리얼급이니 100% 성공하도록")
    ...(r.region === 'tutorial' ? { capture: r.factions[faction]?.mind === 'player' ? 'sure' as const : 'never' as const } : {}),
    // 배우는 판 — 장수 깃발은 겨루기 → 사로잡기 하나씩 (tactics.leadOptions · 형 11-09)
    ...(lessonOn(r, faction) ? { lesson: true as const } : {}),
    // 호궤 — 플레이어 쪽만, 곳간에 그만큼 있을 때 (곡식은 싸움이 끝나고 payFeast 가 뺀다)
    ...(r.factions[faction]?.mind === 'player' && (r.stock[faction]?.grain ?? 0) >= feast ? { feast } : {}),
    // 곳간 — 마지막 때에 「한 합 더」를 고르면 여기서 낸다 (호궤를 했으면 그만큼 뺀 뒤 · payPress)
    grain: Math.max(0, r.stock[faction]?.grain ?? 0),
  }
}

/** 호궤를 했으면 곳간에서 곡식을 뺀다 */
function payFeast(r: Realm, s: Side, fed: boolean, faction: string): void {
  if (!fed || s.feast === undefined) return
  const st = r.stock[faction]
  if (st !== undefined) st.grain = Math.max(0, st.grain - s.feast)
}

/** 한 합 더(밤싸움 · 날이 밝아도 밀어붙인다)에 낸 곡식을 곳간에서 뺀다 (해시계 · tactics.fightRounds) */
function payPress(r: Realm, grain: number, faction: string): void {
  if (grain <= 0) return
  const st = r.stock[faction]
  if (st !== undefined) st.grain = Math.max(0, st.grain - grain)
}

/**
 * 원군의 장수는 원군과 함께 늦게 선다 — 처음부터 총대장·부장으로 세우면 원군이 닿기도 전에 지휘하고 비기를 냈다
 * (형 11-03: "수성하는데 장수 없었는데 적이랑 같이 도착한 견지 버들이 이미 지휘관으로 뜨고 시작함"). 원군이 없는 싸움이면 그대로
 */
function lateHeroes(s: Side, late: readonly Army[]): Side {
  if (s.relief === undefined) return s
  const ids = new Set(late.flatMap((x) => (x.hero !== null ? [x.hero] : [])))
  const all = heroesOf(s)
  const come = all.filter((h) => ids.has(h.id))
  if (come.length === 0) return s
  const now = all.filter((h) => !ids.has(h.id))
  const { aides: _drop, ...rest } = s
  return { ...rest, hero: now[0] ?? null, ...(now.length > 1 ? { aides: now.slice(1) } : {}), relief: { ...s.relief, heroes: come } }
}

/** 싸움이 시작될 때의 사람 · 사기 · 장수 — 전장 화면의 막대 */
function startOf(a: Side, d: Side, af: Force, df: Force, militia = 0): BattleStart {
  const iron = [armsOf(a, 0).iron ?? [], armsOf(d, militia).iron ?? []] as const
  return {
    men: [headcount(af), headcount(df)],
    morale: [a.morale + (a.moraleBonus ?? 0), d.morale + (d.moraleBonus ?? 0)],
    // 무너지는 선 — 처음 사기(덤은 빼고) × tacBreakMorale (tactics.downOf 와 같은 셈)
    brk: [a.morale * P.realm.tacBreakMorale, d.morale * P.realm.tacBreakMorale],
    heroes: [a.hero?.id ?? null, d.hero?.id ?? null],
    ...((a.aides ?? []).length + (d.aides ?? []).length > 0 ? { aides: [(a.aides ?? []).map((x) => x.id), (d.aides ?? []).map((x) => x.id)] as const } : {}),
    mix: [{ ...af.mix }, { ...df.mix }],
    ...(iron[0].length + iron[1].length > 0 ? { iron } : {}),
    ...(a.relief !== undefined || d.relief !== undefined ? { late: [{ ...(a.relief?.mix ?? {}) }, { ...(d.relief?.mix ?? {}) }] as const } : {}),
  }
}

/** 무리마다 잃은 만큼 병종을 줄인다 (궁수가 맞았으면 궁수가 준다 — 전투 2판) */
function scaleByGroups(a: Army, keep: Readonly<Record<'front' | 'bows' | 'horse', number>>): void {
  scaleKinds(a, (k) => keep[groupOf(k)])
}

/** 싸움 끝의 사기 — 라운드에서 오간 만큼 (바닥·천장) */
function shiftMorale(armies: readonly Army[], d: number): void {
  const R = P.realm
  for (const x of armies) x.morale = Math.min(R.moraleMax, Math.max(R.moraleFloor, x.morale + d))
}

/**
 * 5 — 장수의 운명 (형: "그냥 싸우다가 운좋게 잡히는게 아니라") — 사로잡기는 라운드의 명령으로만 된다
 * (실시간 전장은 이겨 끝난 자리에서 적장 곁에 붙은 우리 칼로만 — field-command.fieldCaptureOdds 가 res.taken 을 채운다).
 * 장수 겨루기에서 진 장수는 쓰러지거나 다친다. 무너진 쪽 장수는 난전에 쓰러질 수 있다 (무예가 높으면 빠져나온다, 겁 많으면 먼저 달아난다).
 */
export function battleFates(
  r: Realm, res: FightResult, _a: Side, _d: Side, atkArmies: readonly Army[], defArmies: readonly Army[], atkFaction: string, defFaction: string, key: string, lines: ReportLine[],
): { captured: string | null; killed: string | null; captives: string[]; fallen: string[] } {
  const R = P.realm
  const captives: string[] = []
  const fallen: string[] = []
  const out = (id: string): void => {
    for (const x of [...atkArmies, ...defArmies]) if (x.hero === id) x.hero = null
  }
  // 오리모양 토기 — 잡히거나 쓰러질 장수가 다친 몸으로 빠져나온다 (판마다 relicDuckSaves 번 · relics.ts). 군대는 그대로 이끈다
  const slip = (h: Hero): boolean => {
    if (relicLeft(h, 'escape') <= 0) return false
    spendRelic(h, 'escape')
    hurt(h)
    lines.push({ kind: 'relicSave', faction: h.faction, hero: h.id, relic: relicWith(h, 'escape') })
    return true
  }
  // 사로잡힌 장수 — 싸움이 이어졌어도 (장수가 여럿이었다)
  // 플레이어의 군주(= 플레이어)는 싸움에서 사로잡히거나 쓰러지지 않는다 — 다친 몸으로 빠져나온다 (형 10-29)
  const self = (h: Hero): boolean => h.faction === r.player && isRuler(r, h.id)
  // 우리 장수는 싸움에서 죽지도 눕지도 않는다 — 쓰러질 자리에서 물러날 뿐. 눕는 건 자객에게 당했을 때뿐 (형 11-03: "암살당해도 비활되지 죽진 않게" · "장수가 쉬는 건 암살당했을 때 말곤 없는 거 아냐?")
  // 남의 장수는 예전대로 다쳐 한 계절 눕는다
  const hurt = (h: Hero): void => { if (h.faction !== r.player) h.woundedUntil = Math.max(h.woundedUntil ?? -1, r.season + seasons(r, 1)) }
  for (const t of res.taken) {
    const h = r.heroes[t.hero]
    if (h === undefined || h.status !== 'free') continue
    if (self(h)) continue // 플레이어의 군주 — 사로잡히지 않고 빠져나온다
    if (slip(h)) continue
    h.status = 'captive'
    h.captor = t.side === 'a' ? defFaction : atkFaction
    captives.push(h.id)
    out(h.id)
  }
  // 겨루기에서 진 장수 — 쓰러졌거나 다쳤다
  for (const f of res.fell) {
    const h = r.heroes[f.hero]
    if (h === undefined || h.status !== 'free') continue
    if (f.kill && h.faction === r.player) continue // 우리 장수 — 겨루기에서 져 물러났을 뿐
    if (f.kill && !slip(h)) {
      h.status = 'dead'
      fallen.push(h.id)
      out(h.id)
    } else hurt(h)
  }
  if (res.broke !== null) {
    // 무너진 쪽의 그때 총대장 (지휘가 넘어갔으면 넘겨받은 이)
    const h = r.heroes[(res.broke === 'a' ? res.chiefA : res.chiefD) ?? '']
    // 이 판에 이미 장수를 잃은 쪽(사로잡힘·쓰러짐)이 무너지면 지휘를 넘겨받은 이는 패잔병을 거두어 빠져나간다 — 또 쓰러지지 않는다
    // (형 10-26: "장수 둘이 한 고을을 치다 적장 잡기에 걸리니 둘 다 잃었다")
    const lostHere = res.taken.some((t) => t.side === res.broke) || res.fell.some((f) => f.side === res.broke)
    if (h !== undefined && h.status === 'free' && fallen.length === 0 && !lostHere) {
      const armies = res.broke === 'a' ? atkArmies : defArmies
      if (hasTrait(h, 'coward')) {
        // 겁 많음 — 먼저 달아나 안 쓰러지지만, 그 군대 사기가 더 꺾인다 (HEROES §2)
        for (const x of armies) if (x.hero === h.id) x.morale = Math.max(R.moraleFloor, x.morale - R.traitCowardMorale)
      } else {
        const p = R.tacDeathRout * Math.min(1.5, Math.max(0.3, 1 - escapeOf(h)))
        const falls = roll(r.seed, r.season, `${key}:fall`) < p
        if (falls && h.faction !== r.player && !slip(h)) {
          h.status = 'dead'
          fallen.push(h.id)
          out(h.id)
        }
      }
    }
  }
  return { captured: captives[0] ?? null, killed: fallen[0] ?? null, captives, fallen }
}

/**
 * 그 판의 플레이어 명령 — 열쇠가 없으면 '*' (전장 화면의 시험 돌림: 아직 안 본 우리 싸움은 모두 처음에서 멈춘다).
 * 플레이어가 안 낀 판에는 tactics.fightRounds 가 걸지 않는다
 */
export const ANY_BATTLE = '*'
function tacticFor(tactics: Readonly<Record<string, Tactic>>, key: string): Tactic | undefined {
  return tactics[key] ?? tactics[ANY_BATTLE]
}

/** 들판 싸움의 열쇠 — 길과 앞선 군대 */
export function fieldKey(edge: string, army: string): string {
  return `field:${edge}:${army}`
}

/**
 * 3 — 들판 싸움 (형: "군대가 항상 마을에서 싸우나? 야전에서 마주칠수도 있는거 아닌가?" — 2026-10-18).
 * 같은 길을 **마주 보고** 가는 적대 무리 둘이 이번 계절 그 길 위에 있으면 길 한가운데서 맞붙는다.
 * 성·장정·기습이 없다(둘 다 걷는 중). 지는 쪽은 떠난 고을로 물러나고, 이긴 쪽은 가던 길을 그대로 간다.
 * 교착이면 둘 다 물러난다. 길마다 id 순서로, 한 길에 무리가 여럿이면 앞선 짝부터 (결정론). 싸움은 라운드로 (tactics.ts).
 */
function fieldBattles(r: Realm, tactics: Readonly<Record<string, Tactic>>, lines: ReportLine[]): void {
  const season = seasonOf(r)
  const marching = byId(Object.values(r.armies).filter((a) => a.march !== null))
  for (const eid of [...new Set(marching.map((a) => a.march!.edge))].sort()) {
    for (;;) {
      const on = marching.filter((a) => r.armies[a.id] !== undefined && a.march !== null && a.march.edge === eid)
      const groups = arrivalGroups(on)
      let pair: [Army[], Army[]] | null = null
      for (let i = 0; i < groups.length && pair === null; i++) {
        for (let j = i + 1; j < groups.length && pair === null; j++) {
          const gi = groups[i]!
          const gj = groups[j]!
          if (gi[0]!.march!.to !== gj[0]!.march!.to && meetHostile(r, gi[0]!, gj[0]!)) pair = [gi, gj]
        }
      }
      if (pair === null) break
      // 남의 땅으로 가던 쪽이 공격 쪽 — 둘 다거나 아무도 아니면 앞선 군대 id 쪽
      const [g1, g2] = pair
      const into = (g: Army[], h: Army[]): boolean => r.nodes[g[0]!.march!.to]?.owner === h[0]!.faction
      const g1First = into(g1, g2) === into(g2, g1) ? g1[0]!.id < g2[0]!.id : into(g1, g2)
      const atks = g1First ? g1 : g2
      const defs = g1First ? g2 : g1
      const lead = atks[0]!
      const target = lead.march!.to
      const ed = r.edges[eid]!
      const key = fieldKey(eid, lead.id)
      provoke(r, lead.faction, defs[0]!.faction, lines)
      const knewA = knewLead(r, lead.faction, defs)
      const knewD = knewLead(r, defs[0]!.faction, atks)
      meet(r, [...atks, ...defs])
      const atkF = mergeForces(r, atks)
      const defF = mergeForces(r, defs)
      const ground = { ...OPEN_FIELD, edge: ed.kind } // 들판 싸움 — 그 길의 지형
      const fa = power(atkF, defF, ground, 'atk')
      const fd = power(defF, atkF, ground, 'def')
      const p = winChance(fa, fd)
      const common = { water: isWater(ed.kind), edge: ed.kind, fire: fireable(ed, undefined, season), flank: false }
      const defTerrain: Terrain = { ...(ed.kind === 'pass' || ed.kind === 'forest' ? { height: true } : {}), ...(ed.kind === 'ford' || ed.kind === 'reeds' ? { ford: true } : {}), ...(ed.kind === 'pass' ? { rocks: true } : {}) }
      const sa = knowFoe(sideOf(r, atks, atkF, fa, lead.faction, { ...common, seen: true }), knewA)
      const sd = knowFoe(sideOf(r, defs, defF, fd, defs[0]!.faction, { ...common, seen: true, terrain: defTerrain }), knewD)
      markLesson(r, sa, sd)
      const tactic = tacticFor(tactics,key)
      const mission = tactic && (tactic.open || tactic.fieldOrders !== undefined) ? campaignMission(r,key,sa,sd,{
        nodeKind:'field',edgeKind:ed.kind,tags:{highland:!!sd.terrain?.height},approach:'march',ambush:'none',water:navalApproach(ed.kind),field:true},0) : undefined
      const res = resolveField(mission,tactic,r.season) ?? fightRounds(sa, sd, key, r.seed, r.season, tactic)
      payFeast(r, sa, res.fedA, lead.faction)
      payFeast(r, sd, res.fedD, defs[0]!.faction)
      payPress(r, res.pressA, lead.faction)
      payPress(r, res.pressD, defs[0]!.faction)
      const outcome = res.outcome
      // 제 몫의 싸움 — 진 쪽이 이긴 쪽의 flameFairShare 넘게 있어야 불꽃이 붙는다 (위원회 11-04 던파 · 빈 고을 줍기로 각성하지 않게)
      const menA0 = atks.reduce((s, x) => s + Object.values(x.mix).reduce((t, v) => t + (v ?? 0), 0), 0)
      const menD0 = defs.reduce((s, x) => s + Object.values(x.mix).reduce((t, v) => t + (v ?? 0), 0), 0)
      for (const x of atks) scaleByGroups(x, res.ga)
      for (const x of defs) scaleByGroups(x, res.gd)
      shiftMorale(atks, res.dma)
      shiftMorale(defs, res.dmd)
      const atkWon = outcome === 'rout' || outcome === 'win'
      const atkLost = outcome === 'lose' || outcome === 'routed'
      const atkHeroes = atks.map((x) => x.hero)
      const defHeroes = defs.map((x) => x.hero)
      const fateOf = battleFates(r, res, sa, sd, atks, defs, lead.faction, defs[0]!.faction, key, lines)
      burnWake(r, res.wokeA, lines)
      burnWake(r, res.wokeD, lines)
      // 진각성은 한 판에 한 번 — 장부에 적는다 (DESIRE §17)
      for (const id of [res.trueA, res.trueD]) if (id !== undefined && !(r.trueWoke ?? []).includes(id)) (r.trueWoke ??= []).push(id)
      // 이끈 장수가 자란다 (HEROES §6) — 사로잡히거나 죽은 이는 빠진다
      if (atkWon) battleGrowth(r, atkHeroes, defHeroes, [], lines, menD0 >= P.realm.flameFairShare * menA0)
      else if (atkLost) battleGrowth(r, defHeroes, atkHeroes, [], lines, menA0 >= P.realm.flameFairShare * menD0)
      else battleGrowth(r, [], [], [...atkHeroes, ...defHeroes], lines)
      battleMerit(r, atkHeroes, defHeroes, atkWon ? 'a' : atkLost ? 'd' : null, res.duel?.winner, fateOf.captives) // 단련 공 (drill.ts)
      // 진 쪽(교착이면 둘 다)은 떠난 고을로 — 그새 남이 쥐었으면 이웃의 제 땅, 없으면 흩어진다 (달 시계: 진 쪽은 도망병도 · fallBack)
      const scattered: ReportLine[] = []
      const back = (g: Army[], share: number, captor: string): void => {
        for (const x of g) {
          const home = x.march!.from
          x.march = null
          fallBack(r, x, retreatTo(r, x, home, home), share, captor, target, key, scattered)
        }
      }
      // 전리품 — 물러나는 쪽의 군량 (싸움 줄 뒤에 적는다)
      const spoils: ReportLine[] = []
      // 격파·피해는 물러나기 앞에서 잰다 — 뒤에서 재면 도망병이 격파에 들고 항복병이 붙어 끝 수가 처음보다 커진다 (고을 싸움과 같게 · 12-25 검수)
      const menA1 = menNow(atks), menD1 = menNow(defs)
      if (atkWon) baggageSpoils(r, lead.faction, defs, target, spoils, p < P.realm.spoilsUnderdogP)
      else if (atkLost) baggageSpoils(r, defs[0]!.faction, atks, target, spoils, p > 1 - P.realm.spoilsUnderdogP)
      if (!atkWon) back(atks, scatterShare(atkLost, outcome === 'routed'), defs[0]!.faction)
      if (!atkLost) back(defs, scatterShare(atkWon, outcome === 'rout'), lead.faction)
      const yielded = takeYielded(r, res, atkWon ? 'a' : atkLost ? 'd' : null, atkWon ? r.armies[lead.id] : atkLost ? r.armies[defs[0]!.id] : undefined, atkWon ? defs : atks)
      lines.push({
        kind: 'battle', node: target, attacker: lead.id, allies: atks.slice(1).map((x) => x.id), pincer: false,
        defender: defs[0]!.faction, ambush: 'none', p, outcome, captured: fateOf.captured, killed: fateOf.killed,
        ...(fateOf.captives.length > 1 ? { captives: fateOf.captives } : {}), ...(fateOf.fallen.length > 1 ? { fallen: fateOf.fallen } : {}),
        ...(mission && tactic?.open ? {fieldMission:mission} : {}),
        militia: 0, field: true, edge: eid, atkFaction: lead.faction, rounds: res.rounds, key, start: startOf(sa, sd, atkF, defF), via: ed.kind, endWhy: res.endWhy,
        ...(yielded !== undefined ? { yielded } : {}),
        clock: res.clock, ...(res.dusk.length > 0 ? { dusk: res.dusk } : {}),
        ...(res.pending !== undefined ? { pending: res.pending } : {}), ...(res.led ? { led: true } : {}),
        men: { a0: menA0, d0: menD0, a1: menA1, d1: menD1 },
      })
      lines.push(...spoils)
      lines.push(...scattered)
    }
  }
  for (const a of Object.values(r.armies)) if (headcount(forceOf(r, a)) < 1) delete r.armies[a.id]
}

/** 군대들의 지금 사람 수 (결과 화면의 격파 수 · 싸움 줄 men) */
function menNow(g: readonly Army[]): number {
  let n = 0
  for (const x of g) for (const v of Object.values(x.mix)) n += v ?? 0
  return Math.round(n)
}

/**
 * 항복한 군사 — 싸움 가운데 항복 권유(비기 sway)로 무기를 버린 적은 싸움이 끝난 뒤 이긴 쪽이 거둔다.
 * swayJoin 몫은 이긴 군대에 든다(그 적의 병종·무장대로 · 사기는 낮게 섞인다), 나머지는 그 고을의 집으로.
 * 권유한 쪽이 졌거나 교착이면 항복한 이들은 도로 제 편으로 달아난다 (싸움에서 빠진 것으로 끝)
 * (형 10-29: "항복권유 스킬을 쓰면 아군이 늘어야 하는 거 아닌가 · 너무 사기적인가" → 싸우는 도중이 아니라 끝난 뒤에)
 */
function takeYielded(r: Realm, res: FightResult, win: 'a' | 'd' | null, winner: Army | undefined, losers: readonly Army[]): { side: 'a' | 'd'; n: number; join: number; hh: number } | undefined {
  if (win === null || winner === undefined || r.armies[winner.id] === undefined) return undefined
  let n = 0
  for (const rd of res.rounds) for (const x of rd.acts ?? []) if (x.s === win && x.c === 'art' && x.art === 'sway' && x.res === 'hit') n += x.tl ?? 0
  n = Math.round(n)
  if (n <= 0) return undefined
  const R = P.realm
  const join = Math.floor(n * R.swayJoin)
  const mix: Partial<Record<UnitKind, number>> = {}
  // 투석기를 다루던 사람은 창병으로 든다 — 비율로 나눈 몫은 한 대가 못 되고(배수 불변식), 대장간 자리도 거치지 않는다
  for (const l of losers) for (const [k0, v] of Object.entries(l.mix)) { const k: UnitKind = k0 === 'catapult' ? 'spear' : k0 as UnitKind; mix[k] = (mix[k] ?? 0) + (v ?? 0) }
  const kinds = (Object.keys(mix) as UnitKind[]).filter((k) => (mix[k] ?? 0) > 0).sort()
  const total = kinds.reduce((s, k) => s + (mix[k] ?? 0), 0)
  const before = Object.values(winner.mix).reduce((s, v) => s + (v ?? 0), 0)
  const tier = losers[0]?.equip ?? winner.equip
  let given = 0
  if (total > 0) kinds.forEach((k, i) => {
    const m = i === kinds.length - 1 ? join - given : Math.floor((join * (mix[k] ?? 0)) / total)
    if (m > 0) { addMen(winner, k, m, tier); given += m }
  })
  if (given > 0) winner.morale = (winner.morale * before + R.swayJoinMorale * given) / (before + given)
  const node = r.nodes[winner.at]
  const hh = node !== undefined && node.owner === winner.faction ? Math.round((n - given) * R.swayHomeHH) : 0
  if (node !== undefined && hh > 0) node.hh += hh
  return { side: win, n, join: given, hh }
}

/** 둘째 물결이 닿는 달 수 — 옛 판은 0 (같은 계절에 닿은 것만 · 예전 그대로) · 화면이 함께 싸울 군대를 고를 때도 이 수 (estimate.fightGroups) */
export function reliefReachOf(r: Realm): number {
  return monthly(r) ? Math.max(0, Math.round(P.realm.reliefReach)) : 0
}

/**
 * 둘째 물결 (달 시계 · loop 리뷰 #5) — 고을에 싸움이 붙을 때, 같은 나라의 다른 군대가 그 고을로 오는 길 위에 있고 reliefReach 달 안에 닿을 것이면
 * 이 싸움에 원군으로 늦게 붙는다. 달을 달리해 닿은 군대가 하나씩 따로 싸워 싸움 화면·보고가 겹치던 것을 한 싸움으로 (fight 의 lateA)
 */
function waveOf(r: Realm, node: string, faction: string, live: readonly Army[]): Army[] {
  const reach = reliefReachOf(r)
  if (reach <= 0) return []
  return byId(Object.values(r.armies)).filter((x) => x.faction === faction && x.march !== null && x.march.to === node && x.march.left > 0 && x.march.left <= reach && !live.includes(x))
}

/**
 * 4·5 — 한 나라의 군대들이 같은 계절에 적 고을에 닿았다: 진군 방식 → 맞붙음(라운드) → 장수의 운명. 하나여도 같은 길을 지난다.
 * 진군 방식 (형: "강을 도하해 기습 · 대로로 행군 · 산기슭 · 절벽") —
 *   대로: 숨지 않는다. 질서 있게 닿아 사기 덤
 *   밤길 · 여울: 먹히면 성·장정 없이 잠든 적을 친다. 들키면 기다리던 적에게 걸린다 (여울은 물 한가운데서 — 더 잃는다)
 *   산기슭: 먹히면 성을 반쯤 비켜 뒤를 치고 옆치기를 얻는다
 *   절벽: 먹히면 성을 넘는다. 실패하면 떨어져 잃는다
 */
function fight(
  r: Realm, atks: readonly Army[], snipes: Readonly<Record<string, SnipeZone>>, tactics: Readonly<Record<string, Tactic>>, lines: ReportLine[],
  wave: ReadonlySet<string> = new Set(),
): void {
  const R = P.realm
  const season = seasonOf(r)
  const a = atks[0]!
  const node = r.nodes[a.march!.to]!
  // 같은 계절 이 고을로 닿는 지키는 쪽 군대 — 먼저 들인다 (원군: 처음부터 섞지 않고 늦게 붙는다 · 아래 reliefD).
  // 달 시계면 reliefReach 달 안에 닿을 군대도 — 에워싸인 고을이 원군이 올 때까지 버틴다 (둘째 물결 · waveOf)
  const owner0 = node.owner
  const reach = reliefReachOf(r)
  if (owner0 !== null && !allied(r, a.faction, owner0)) {
    for (const x of byId(Object.values(r.armies))) {
      const m = x.march
      if (m === null || m.to !== node.id || m.left > reach || atks.includes(x) || !allied(r, x.faction, owner0)) continue
      x.march = null
      x.at = node.id
      x.came = r.season
      lines.push({ kind: 'arrive', army: x.id, node: node.id, ...arrivalRoute(r, m.edge) })
    }
  }
  const defenders = armiesAt(r, node.id).filter((d) => !allied(r, a.faction, d.faction))
  const defFaction = node.owner !== null && !allied(r, a.faction, node.owner) ? node.owner : defenders[0]!.faction
  const w = r.watch[node.id]!
  provoke(r, a.faction, defFaction, lines)
  rescueCapital(r, a.faction, node.id, defFaction, lines) // 도읍 에우기(이서) — 그 나라와 손잡은 나라들이 구하러 온다
  const knewA = knewLead(r, a.faction, defenders)
  const knewD = knewLead(r, defFaction, atks)
  meet(r, [...atks, ...defenders, ...heroesAtNode(r, node.id).map((h) => ({ hero: h }))])

  // 4 — 길목: 지키는 쪽이 지킬 길 하나를 이미 정해 두었다 (council.ts — 쳐들어오는 길은 보지 않고 같은 계절에 동시에)
  const cmd = defenders.map((d) => heroOf(r, d)).filter((h): h is Hero => h !== null).sort((x, y) => y.ryak - x.ryak || (x.id < y.id ? -1 : 1))[0] ?? null
  const guard = node.owner !== null && node.kind !== 'sodo' ? guardPick(r, node.id, defFaction, a.faction, cmd, r.season) : null
  // 진군 방식: 군대마다 제 길로 따로 굴린다. 큰 군대는 잘 안 숨는다 · 지킨 길목이면 깎이고 비켜 갔으면 조금 오른다
  const legs = atks.map((x) => {
    const m = x.march!
    const ed = r.edges[m.edge]!
    const ap = approachOf(m)
    let amb: 'none' | 'success' | 'caught' = 'none'
    if (ap === 'cliff') {
      const c = cliffChance(r, x)
      // 주사위 말고 조건 (형 11-05) — 오를 힘이 문턱을 넘으면 오른다 · 저들이 벼랑을 지키면 깎인다
      amb = hides(guard === null ? c : Math.min(1, Math.max(0, guard.ap === 'cliff' ? c - R.cnWatchHit : c + R.cnWatchMiss))) ? 'success' : 'caught'
    } else if (ap !== 'road') {
      const size = -ambushSizePenalty(headcount(forceOf(r, x))) + ambushTraitOf(heroOf(r, x), ed.kind)
      const p0 = ambushChance(conceal(ed, node, season) + approachConceal(ap) + concealBonus(r, x.faction, ed.kind, ed.waterway), heroOf(r, x)?.ryak ?? 1, bestRyak(r, defenders), size, w.lull, w.alert)
      const p = guard === null ? p0 : guardAdjust(p0, ap, guard.ap)
      amb = hides(p) ? 'success' : 'caught'
    }
    return { army: x, edge: ed, ambush: amb, ap }
  })
  const won = legs.filter((x) => x.ambush === 'success')
  // 갈대밭·뱃길(땅) — 숨기 덤을 받고 먹힌 기습 (hooks.concealBonus)
  const hid = won.find((x) => concealBonus(r, x.army.faction, x.edge.kind, x.edge.waterway) > 0)
  if (hid !== undefined) noteCustom(r, lines, hid.army.faction, hid.edge.kind === 'sea' ? 'landPort' : 'landReeds', { node: node.id, m: 1 })
  const ambush = won.length > 0 ? 'success' : legs.some((x) => x.ambush === 'caught') ? 'caught' : 'none'
  // 성문이 닫히기 전에 들이쳤나 — 밤길·여울·절벽이 먹히면 성을 건너뛴다. 산기슭만 먹혔으면 성을 반쯤 비켜 뒤를 친다
  const overWall = won.some((x) => x.ap !== 'ridge')
  const sleeping = won.some((x) => x.ap === 'night' || x.ap === 'ford')
  const fell = legs.some((x) => x.ap === 'cliff' && x.ambush === 'caught')
  // 장정은 판정에만 선다 — 지키는 쪽 주인이 고을 주인일 때. 잠든 고을은 장정이 모이지 못한다
  const militia = sleeping ? null : militiaOf(r, node.id)
  const standing = militia !== null && militia.faction === defFaction ? [...defenders, militia] : defenders
  const militiaN = standing.length > defenders.length ? headcount(forceOf(r, militia!)) : 0
  // 대로를 지켰는데 대로로 왔다 — 성문 앞에 진을 치고 기다렸다
  if (guard?.ap === 'road' && approachOf(a.march!) === 'road') for (const d of defenders) d.morale = Math.min(R.moraleMax, d.morale + R.cnRoadHold)
  // 길목의 기억 — 다음에 같은 나라를 같은 길로 치면 읽힌다
  if (owner0 !== null && defFaction !== a.faction) (r.pathMemo ??= {})[pathKey(a.faction, defFaction)] = approachOf(a.march!)
  if (ambush === 'success') {
    // 이웃 고을이 기습당했다 — 같은 나라의 이웃이 경계를 올린다 (SYSTEMS §3)
    for (const nb of neighbors(r, node.id)) {
      if (r.nodes[nb]?.owner === defFaction) r.watch[nb]!.alert = Math.min(R.alertMax, r.watch[nb]!.alert + R.alertOnAmbushed)
    }
  }
  // 지킬 사람이 아무도 없다 — 군대 없는 고을에 몰래 닿아 장정도 못 모였다. 싸움 없이 들어가 쥔다
  // (형 10-25: "적이 0명인데 내 군사가 왜 줄어들지? 기습하면 전투도 사실 필요 없는거 아님?" — 0명을 상대로 합을 치르며 우리만 잃었다)
  if (standing.reduce((s, d) => s + headcount(forceOf(r, d)), 0) < 1) {
    walkIn(r, atks, node, lines)
    return
  }
  // 잠든 적을 친다 — 맞붙기 전에 자다 깬 쪽이 먼저 잃는다 (밤길·여울·절벽이 먹혔을 때)
  if (overWall) for (const d of defenders) scaleMix(d, 1 - R.ambushFirstStrike)
  // 들킨 군대는 기다리던 적에게 걸렸다 — 맞붙기 전에 잃고 사기가 꺾인다. 여울은 물 한가운데서 더, 절벽은 떨어져서
  for (const l of legs) {
    if (l.ambush !== 'caught') continue
    const extra = l.ap === 'cliff' ? R.apCliffFall : R.ambushCaughtLoss + (l.ap === 'ford' ? R.apFordCaughtLoss : 0)
    scaleMix(l.army, 1 - Math.min(1, extra))
    l.army.morale = Math.max(R.moraleFloor, l.army.morale - R.ambushCaughtMorale)
  }

  // 저격 — 플레이어가 쏜 쪽은 상대 군대. 머리·몸통·북은 그 쪽 F 전체에 한 번, 다리·몸통은 사로잡기에 (SYSTEMS §4-2 · §5-3)
  const key = battleKey(node.id, a.id)
  const zone = snipes[key] ?? 'miss'
  const playerIsAtk = r.factions[a.faction]?.mind === 'player'
  const xMul = zone === 'head' ? R.snipeHead : zone === 'body' ? R.snipeBody : zone === 'drum' ? R.snipeDrum : 1
  const capShot = zone === 'leg' ? R.captureLegShot : zone === 'body' ? R.captureBodyShot : 0
  const atkF = mergeForces(r, atks)
  const defF = settlementDefense(r, standing, a.faction, defFaction, node)
  // 도읍 에우기(이서) — 남의 도읍을 칠 때 성의 덤을 덜 받는다 (hooks.siegeFort)
  const fort0 = siegeFort(r, a.faction, node, fortMul(node, season))
  const fort = overWall ? 1 : won.length > 0 ? Math.pow(fort0, R.apRidgeFort) : fort0
  // 북은 방어측만 (SYSTEMS §4-2)
  const snipeAtk = playerIsAtk || zone === 'drum' ? 1 : xMul
  const snipeDef = playerIsAtk ? xMul : 1
  // 절벽에서 떨어진 군대는 기습 배수 대신 떨어진 몫만 — 남은 이들은 정면으로 붙는다
  const fa = groupPower(r, legs.map((x) => (x.ap === 'cliff' && x.ambush === 'caught' ? { ...x, ambush: 'none' as const } : x)), defF, fort) * snipeAtk
  // 지키는 쪽의 지형 — 앞선 군대가 걸어온 길 · 기습을 당했으면 방패병이 버틴다 (battle.roleMul) · 포구면 수군이 세다
  const fd = power(defF, atkF, { fort, crossing: false, ambush: 'none', snipeAtk: 1, snipeDef, edge: legs[0]!.edge.kind, ambushed: ambush === 'success', port: node.kind === 'port' }, 'def')
  const p = winChance(fa, fd)

  // 맞붙음 — 라운드 (tactics.ts). 지키는 쪽은 다가오는 것을 봤다 (기습이 먹혔으면 못 봤다)
  const edgeKind = legs[0]!.edge.kind
  const water = isWater(edgeKind) || node.kind === 'port'
  const fire = fireable(legs[0]!.edge, node, season)
  const flankWon = won.some((x) => x.ap === 'ridge')
  const atkBonus = legs.every((x) => x.ap === 'road') ? R.apRoadMorale : 0
  const defBonus = -((won.some((x) => x.ap === 'ridge') ? R.apRidgeMorale : 0) + (won.some((x) => x.ap === 'cliff') ? R.apCliffMorale : 0))
  // 땅의 수 (형: "지형적으로 특별한경우에 다양하게 뭔가를 더 할수 있게") — 그 자리에서만, 한 번씩
  //   치는 쪽: 성벽·목책 앞이면 성문 깨기 (성을 넘었으면 없다)
  //   지키는 쪽: 강을 건너오면 여울 막기 · 고개·산성·높은 터면 바위 굴리기와 높은 곳 (잠든 채 들이쳐졌으면 없다)
  const surprised = ambush === 'success'
  const atkTerrain: Terrain = fort0 > 1.02 && !overWall ? { gate: true } : {}
  const highGround = node.kind === 'fort' || node.tags.includes('high')
  // 풍습의 사기 — 여섯 마을의 뜻(사로)은 치는 쪽 + · 고갯목(땅)은 고갯길·높은 터로 쳐들어온 쪽 − (잠든 채 들이쳐졌으면 없다)
  const rocks = !surprised && (edgeKind === 'pass' || highGround) && hasCustom(r, defFaction, 'landHigh')
  if (rocks) noteCustom(r, lines, defFaction, 'landHigh', { node: node.id, other: a.faction })
  // 책화(동예) — 우리 땅을 밟은 적은 물어내야 한다: 첫 합의 사기가 깎인다 (그 고을이 지키는 나라의 땅일 때)
  const fine = node.owner === defFaction && hasCustom(r, defFaction, 'chaekhwa')
  if (fine) noteCustom(r, lines, defFaction, 'chaekhwa', { node: node.id, other: a.faction })
  const atkCustom = (hasCustom(r, a.faction, 'yeoseotmaeul') ? R.saroMorale : 0) - (rocks ? R.landHighMorale : 0) - (fine ? R.chaekhwaMorale : 0)
  const defTerrain: Terrain = surprised ? {} : {
    ...(edgeKind === 'ford' || edgeKind === 'reeds' ? { ford: true } : {}),
    ...(edgeKind === 'pass' || highGround ? { rocks: true } : {}),
    ...(highGround || edgeKind === 'pass' || edgeKind === 'forest' ? { height: true } : {}),
  }
  // 원군 (형: "로한의 기병대 같은 쾌감") — 치는 쪽: 가장 많은 사람이 오는 길이 먼저 붙고, 다른 길로 온 군대는 늦게 옆구리를 친다.
  // 지키는 쪽: 이번 계절에 닿은 군대는 먼저 와 있던 이들(장정 포함)이 버티는 사이 늦게 붙는다. 먼저 와 있던 이가 없으면 원군이 아니다
  const menOf = (xs: readonly Army[]): number => xs.reduce((s, x) => s + headcount(forceOf(r, x)), 0)
  const byEdge = new Map<string, Army[]>()
  for (const l of legs) byEdge.set(l.edge.id, [...(byEdge.get(l.edge.id) ?? []), l.army])
  // 앞선 길은 이번 달에 닿은 군대로만 고른다 — 둘째 물결(wave)은 늘 늦게 붙는다
  const firstMen = (xs: readonly Army[]): number => menOf(xs.filter((v) => !wave.has(v.id)))
  const mainEdge = [...byEdge.entries()].sort((x, y) => firstMen(y[1]) - firstMen(x[1]) || (x[0] < y[0] ? -1 : 1))[0]![0]
  // 늦게 붙는 군대 — 다른 길로 온 군대 · 「뒤따른다」로 보낸 군대 (형 10-25: "원군으로도 안 오고 그냥 한 번에 합산"). 다 뒤따르면 뒤따름은 없는 셈
  const follows = legs.filter((l) => l.edge.id !== mainEdge || l.army.march?.follow === true || wave.has(l.army.id))
  const lateA = (follows.length < legs.length ? follows : legs.filter((l) => l.edge.id !== mainEdge || wave.has(l.army.id))).map((l) => l.army)
  const lateD = defenders.filter((d) => d.came === r.season)
  const reliefA = lateA.length > 0 ? { relief: { mix: mergeForces(r, lateA).mix, at: R.reliefRound } } : {}
  const reliefD = lateD.length > 0 && standing.length > lateD.length ? { relief: { mix: mergeForces(r, lateD).mix, at: R.reliefRound } } : {}
  const sa = knowFoe(lateHeroes({ ...sideOf(r, atks, atkF, fa, a.faction, {
    water, edge: edgeKind, fire, flank: flankWon, seen: freshSight(r, a.faction, node.id), moraleBonus: atkBonus + atkCustom,
    captureBonus: playerIsAtk ? capShot : 0, terrain: atkTerrain, routes: new Map(legs.map(leg => [leg.army.id, leg.edge.kind])),
  }), ...reliefA }, lateA), knewA)
  const sd = knowFoe(lateHeroes({ ...sideOf(r, standing, defF, fd, defFaction, {
    water, edge: edgeKind, fire, flank: false, seen: ambush !== 'success', moraleBonus: defBonus,
    captureBonus: playerIsAtk ? 0 : capShot, terrain: defTerrain,
  }), ...reliefD }, lateD), knewD)
  // 해시계 — 기습·야습으로 닿았으면 밤 싸움 (한밤 → 새벽). 먹힌 기습이면 치는 쪽이 첫 때에 세다 (형 10-26: "야습이나 야간전투 같은건 어떻게함?")
  markLesson(r, sa, sd)
  const tactic = tacticFor(tactics,key)
  const mainLeg = legs.find(leg=>leg.edge.id===mainEdge)!
  const mission = tactic && (tactic.open || tactic.fieldOrders !== undefined) ? campaignMission(r,key,sa,sd,settlementGround(
    node,mainLeg.edge,mainLeg.ap,ambush === 'caught' ? 'fail' : ambush,approachBend(r.region ?? 'byeonhan-mini',mainLeg.edge,node.id)),militiaN) : undefined
  const res = resolveField(mission,tactic,r.season) ?? fightRounds(sa, sd, key, r.seed, r.season, tactic, { night: ambush !== 'none', edge: ambush === 'success' })
  payFeast(r, sa, res.fedA, a.faction)
  payFeast(r, sd, res.fedD, defFaction)
  payPress(r, res.pressA, a.faction)
  payPress(r, res.pressD, defFaction)
  const outcome = res.outcome

  // 손실 · 사기 — 장정은 판정에만 선다 (r.armies 에 없다)
  // 제 몫의 싸움 — 진 쪽(지킨 쪽은 장정까지)이 이긴 쪽의 flameFairShare 넘게 있어야 불꽃이 붙는다 (빈 고을 줍기로 각성하지 않게 · sim-lens 11-04)
  const menOfMix = (m: Army['mix']): number => Object.values(m).reduce((t: number, v) => t + (v ?? 0), 0)
  const menA0 = legs.reduce((s, l) => s + menOfMix(l.army.mix), 0)
  const menD0 = defenders.reduce((s, d) => s + menOfMix(d.mix), 0) + militiaN // 장정까지 (빠뜨려 튜토리얼 오간이 갯골을 이기고도 각성하지 못했다 · 긴급 위원회 11-04 기록원)
  // 닿기 전에 싸움이 끝난 원군은 싸우지 않았다 — 손실은 와 있던 군대만 나눠 진다 (형 11-10: "원군이 장수랑 통째로 증발")
  const idle = new Set([...(res.unarrivedA !== undefined ? lateA : []), ...(res.unarrivedD !== undefined ? lateD : [])].map((x) => x.id))
  const fought = (g: Readonly<Record<'front' | 'bows' | 'horse', number>>, away: Readonly<Record<'front' | 'bows' | 'horse', number>> | undefined): Record<'front' | 'bows' | 'horse', number> => {
    const out = { ...g }
    if (away !== undefined) for (const k of ['front', 'bows', 'horse'] as const) out[k] = away[k] < 1 ? Math.min(1, Math.max(0, (g[k] - away[k]) / (1 - away[k]))) : 1
    return out
  }
  const keepA = fought(res.ga, res.unarrivedA)
  const keepD = fought(res.gd, res.unarrivedD)
  for (const l of legs) if (!idle.has(l.army.id)) scaleByGroups(l.army, keepA)
  for (const d of defenders) if (!idle.has(d.id)) scaleByGroups(d, keepD)
  shiftMorale(atks.filter((x) => !idle.has(x.id)), res.dma)
  shiftMorale(defenders.filter((x) => !idle.has(x.id)), res.dmd)
  // 막아냈다 — 지킨 쪽은 사기가 오르고(성벽 안이면 더) 물러난 쪽은 꺾인다 (형 10-31: "몇 번이고 외적을 막아낸 고을에서 사기가 늘어야")
  if (outcome !== 'rout' && outcome !== 'win') {
    shiftMorale(defenders, R.holdMorale + (fortMul(node, seasonOf(r)) > 1 ? R.wallHoldMorale : 0))
    shiftMorale(atks, -R.repelMorale)
  }

  // 5 — 장수의 운명 (사로잡기는 명령으로만 · 장수 겨루기 · 무너진 쪽의 난전)
  const atkWon = outcome === 'rout' || outcome === 'win'
  const atkLost = outcome === 'lose' || outcome === 'routed'
  const atkHeroes = atks.map((x) => x.hero)
  const defHeroes = defenders.map((x) => x.hero)
  const { captured, killed, captives, fallen } = battleFates(r, res, sa, sd, atks, defenders, a.faction, defFaction, key, lines)
  // 각성기를 쓴 장수는 불꽃 하나를 태운다 (heroes.burnWake · 마지막 불꽃은 남는다)
  burnWake(r, res.wokeA, lines)
  burnWake(r, res.wokeD, lines)
  for (const id of [res.trueA, res.trueD]) if (id !== undefined && !(r.trueWoke ?? []).includes(id)) (r.trueWoke ??= []).push(id) // 진각성은 한 판에 한 번
  // 이끈 장수가 자란다 (HEROES §6) — 사로잡히거나 죽은 이는 빠진다
  if (atkWon) battleGrowth(r, atkHeroes, defHeroes, [], lines, menD0 >= P.realm.flameFairShare * menA0)
  else if (atkLost) battleGrowth(r, defHeroes, atkHeroes, [], lines, menA0 >= P.realm.flameFairShare * menD0)
  else battleGrowth(r, [], [], [...atkHeroes, ...defHeroes], lines)
  battleMerit(r, atkHeroes, defHeroes, atkWon ? 'a' : atkLost ? 'd' : null, res.duel?.winner, captives) // 단련 공 (drill.ts)

  // 자리 — 이기면 다 함께 들어가 고을을 쥐고, 지거나 교착이면 저마다 떠난 고을로 돌아간다
  const from = new Map(atks.map((x) => [x.id, x.march!.from]))
  const lead = a.march!
  for (const x of atks) x.march = null
  // 진 군대는 물러나며 흩어진다 (달 시계 · fallBack) — 그 줄은 싸움 줄 뒤에
  const scattered: ReportLine[] = []
  // 전리품 — 물러나는 쪽의 군량 · 고을을 차지하면 곳간 몫 (싸움 줄 뒤에 적는다 · economy.takeSpoils)
  const spoils: ReportLine[] = []
  const underdogA = p < P.realm.spoilsUnderdogP, underdogD = p > 1 - P.realm.spoilsUnderdogP
  const menA1 = menNow(atks), menD1 = menNow(defenders) + Math.round(militiaN * keepD.front)
  // 닿기 전에 싸움이 끝난 원군(idle)은 군량도 뺏기지 않는다 — 도망병이 0 인 것과 같게 (12-25 검수)
  if (atkWon) baggageSpoils(r, a.faction, defenders.filter((x) => !idle.has(x.id)), node.id, spoils, underdogA)
  else if (atkLost) baggageSpoils(r, defFaction, atks.filter((x) => !idle.has(x.id)), node.id, spoils, underdogD)
  if (atkWon) {
    // 물러날 곳이 없으면 흩어진다 (달 시계: 섬멸)
    for (const d of defenders) fallBack(r, d, retreatTo(r, d, node.id, null), idle.has(d.id) ? 0 : scatterShare(true, outcome === 'rout'), a.faction, node.id, key, scattered)
    for (const x of atks) x.at = node.id
    // 주인 없는 철광·포구는 이겨도 쥐지 못한다 — 쌓인 것만 거둔다 (형 11-05)
    if (freeSite(node)) haulAt(r, a.faction, node.id, lines)
    else if (node.kind !== 'sodo' && node.owner !== a.faction && !allied(r, a.faction, node.owner)) {
      noteTake(r, a.faction, node.owner, node.id)
      takeSpoils(r, a.faction, node.owner, node.id, spoils, underdogA)
      onTake(r, node.id)
      freeAtCapital(r, node.id, node.owner, a.faction, lines)
      node.owner = a.faction
      leaveTownGrain(r, node.id) // 도읍과 끊긴 고을이면 지킬 군사가 먹을 곡식이 남는다
      ruinName(r, node)
      node.takenAt = r.season
      lines.push({ kind: 'take', faction: a.faction, node: node.id })
      revealAround(r, a.faction, node.id)
    }
    // 주인이 바뀐 고을의 옛 군세 정보는 뜻이 없다 — 지운다 (아는 척하지 않는다)
    for (const known of Object.values(r.intel)) {
      const k = known[node.id]
      if (k !== undefined) k.force = null
    }
  } else {
    // 지거나 교착 — 떠나온 고을로. 그새 남이 쥐었으면 이웃의 제 땅으로, 그것도 없으면 흩어진다 (졌으면 도망병도 · 교착이면 그냥 물러난다)
    for (const x of atks) {
      const home = from.get(x.id)!
      fallBack(r, x, retreatTo(r, x, home, home), idle.has(x.id) ? 0 : scatterShare(atkLost, outcome === 'routed'), defFaction, node.id, key, scattered)
    }
  }
  // 항복한 군사를 이긴 쪽이 거둔다 (takeYielded) — 자리를 정한 뒤에 (이긴 군대가 선 고을에 집이 든다)
  const yielded = takeYielded(r, res, atkWon ? 'a' : atkLost ? 'd' : null, atkWon ? r.armies[a.id] : atkLost ? defenders.find((d) => r.armies[d.id] !== undefined) : undefined, atkWon ? defenders : atks)
  lines.push({
    kind: 'battle', node: node.id, attacker: a.id, allies: atks.slice(1).map((x) => x.id),
    ...arrivalRoute(r, lead.edge),
    ...(legs.some(leg => arrivalRoute(r, leg.edge.id).edge) ? { arrivalEdges: Object.fromEntries(legs.map(leg => [leg.army.id, leg.edge.id])) } : {}),
    pincer: new Set(legs.map((x) => x.edge.id)).size >= 2, defender: defFaction, ambush, p, outcome, captured, killed,
    ...(captives.length > 1 ? { captives } : {}), ...(fallen.length > 1 ? { fallen } : {}),
    ...(mission && tactic?.open ? {fieldMission:mission} : {}),
    militia: militiaN, field: false, atkFaction: a.faction, rounds: res.rounds, key, approach: approachOf(lead), start: startOf(sa, sd, atkF, defF, militiaN),
    ...(guard !== null ? { guarded: guard.ap, gwhy: guard.why, ...(guard.ord === true ? { gord: true as const } : {}) } : {}), ...(lead.adviser !== undefined ? { adviser: lead.adviser } : {}),
    via: edgeKind, endWhy: res.endWhy, clock: res.clock, ...(res.dusk.length > 0 ? { dusk: res.dusk } : {}),
    ...(yielded !== undefined ? { yielded } : {}),
    ...(fell ? { fell: true } : {}), ...(res.pending !== undefined ? { pending: res.pending } : {}), ...(res.led ? { led: true } : {}),
    men: { a0: menA0, d0: menD0, a1: menA1, d1: menD1 },
  })
  lines.push(...spoils)
  lines.push(...scattered)
  const sprung = spendTraps(node, node.owner !== defFaction, res.traps)
  if (sprung !== null && node.owner === defFaction && sprung.pit + sprung.caltrop > 0) lines.push({ kind: 'trapUsed', faction: defFaction, node: node.id, ...sprung })
}


/**
 * 이어 걷기 — 먼 갈 곳으로 가는 군대가 짧은 길 끝에 닿았으면, 그 달에 남은 몫으로 다음 길까지 간다 (packMonths 와 같은 셈).
 * 싸울 곳 · 친하지 않은 남의 땅 · 막힌 길 · 장마철엔 이어 가지 않는다 — 다음 달에 제대로 닿는다 (형 11-05: "가까운데 2달씩")
 */
function chainOn(r: Realm, a: Army, room: number, lines: ReportLine[]): void {
  for (let i = 0; i < 8; i++) {
    if (r.armies[a.id] === undefined || a.march !== null || a.goal === undefined || a.goal === null || a.at === a.goal) return
    if (isMonsoon(r, r.season)) return
    const step = goalReach(r, a.faction, a.at).get(a.goal)
    const ed = step !== undefined ? r.edges[step.edge] : undefined
    if (ed === undefined || blockedWhy(ed, r) !== null) return
    const f = chainFrac(r, ed)
    if (f > room + 1e-9) return
    const to = otherEnd(ed, a.at)
    const n = to !== null ? r.nodes[to] : undefined
    if (to === null || n === undefined || n.kind === 'sodo' || contested(r, to, a.faction)) return
    if (n.owner !== null && n.owner !== a.faction && !friendly(r, a.faction, n.owner)) return
    room -= f
    a.at = to
    a.came = r.season
    lines.push({ kind: 'arrive', army: a.id, node: to, ...arrivalRoute(r, ed.id) })
    if (freeSite(n)) haulAt(r, a.faction, to, lines)
  }
}
/** 두 길이 같은 고을을 잇는 경우 보고에 실제로 밟은 길을 남긴다. */
function arrivalRoute(r: Realm, id: string): { edge?: string } {
  const ed = r.edges[id]
  if (ed && Object.values(r.edges).some(other => other.id !== id && otherEnd(other, ed.a) === ed.b)) return { edge: id }
  return {}
}

/** 싸움 없이 들어간다 — 군대가 고을에 닿고, 남의 땅이면 쥔다 (동맹의 땅은 지나갈 뿐) */
function walkIn(r: Realm, live: readonly Army[], node: RNode, lines: ReportLine[]): void {
  const lead = live[0]!
  for (const a of live) {
    const route = a.march ? arrivalRoute(r, a.march.edge) : {}
    a.march = null
    a.at = node.id
    a.came = r.season
    lines.push({ kind: 'arrive', army: a.id, node: node.id, ...route })
  }
  // 아무도 안 쥔 빈땅은 군대가 밟아도 우리 땅이 아니다 — 새 마을은 개척단만 연다 (형 11-03: "군사가 밟기만 하면 내 영토 · 몇 턴만 지나면 엄청 많은데 다 텅텅 빈 땅")
  if (node.kind === 'wild' && node.owner === null) return
  // 주인 없는 철광·포구 — 밟아도 우리 땅이 아니다 · 쌓인 것을 거둔다 (편입은 개척으로 · 형 11-05)
  if (freeSite(node)) { haulAt(r, lead.faction, node.id, lines); return }
  if (node.owner !== lead.faction && node.kind !== 'sodo' && !allied(r, lead.faction, node.owner)) {
    provoke(r, lead.faction, node.owner, lines)
    noteTake(r, lead.faction, node.owner, node.id)
    takeSpoils(r, lead.faction, node.owner, node.id, lines)
    if (node.owner !== null) onTake(r, node.id)
    freeAtCapital(r, node.id, node.owner, lead.faction, lines)
    node.owner = lead.faction
    leaveTownGrain(r, node.id)
    ruinName(r, node)
    node.takenAt = r.season
    lines.push({ kind: 'take', faction: lead.faction, node: node.id })
    revealAround(r, lead.faction, node.id)
    for (const known of Object.values(r.intel)) {
      const k = known[node.id]
      if (k !== undefined) k.force = null
    }
  }
}

/** 3·4·5 — 행군: 남은 계절을 줄이고, 닿은 군대를 무리(협공)로 처리한다. 싸움이 난 고을을 `fought` 에 적는다 */
function resolveMarches(
  r: Realm, snipes: Readonly<Record<string, SnipeZone>>, tactics: Readonly<Record<string, Tactic>>, lines: ReportLine[], fought: Set<string>,
): void {
  fieldBattles(r, tactics, lines) // 길 위에서 먼저 마주친다
  const marching = byId(Object.values(r.armies).filter((a) => a.march !== null))
  for (const a of marching) {
    a.march!.left -= 1
    if (a.food !== undefined) spendFieldFood(r, a, lines)
  }
  for (const g of arrivalGroups(marching.filter((a) => a.march!.left <= 0))) {
    // 앞의 싸움에서 흩어진 군대 · 지키는 원군으로 이미 들어간 군대는 빠진다
    const live = g.filter((a) => r.armies[a.id] !== undefined && a.march !== null)
    if (live.length === 0) continue
    const lead = live[0]!
    const node = r.nodes[lead.march!.to]!
    // 가는 사이 주인이 바뀌어 싸우지 않던 나라 땅이 됐다 — 들어가면 그 나라를 친 것이 된다. 들어가지 않고 떠난 고을로 돌아선다
    const now = node.owner
    const aim = lead.march!.aim
    if (aim !== undefined && now !== null && now !== aim && now !== lead.faction && !allied(r, lead.faction, now) && relationOf(r, lead.faction, now).state !== 'war') {
      for (const a of live) {
        const m = a.march!
        a.march = { from: m.to, to: m.from, edge: m.edge, left: 1, ambush: false, aim: r.nodes[m.from]?.owner ?? null }
        lines.push({ kind: 'recall', faction: a.faction, army: a.id, node: m.to, owner: now })
      }
      continue
    }
    // 빈 땅에 싸우지 않는 사이의 군대가 먼저 와 있다 — 알고 치러 온 것(force)도, 그 나라 고을로 가는 길도 아니면 들어가지 않고 떠난 고을에 선다.
    // 먼 갈 곳도 거두고(달마다 부딪히지 않게), 마주친 군대는 척후가 본 것처럼 지도에 남는다 — 다음 달에 보고 정하게
    const held = heldBy(r, node.id, lead.faction)
    if (held !== null && lead.march!.force !== true && (lead.goal === undefined || r.nodes[lead.goal]?.owner !== held)) {
      for (const a of live) {
        const m = a.march!
        const home = r.nodes[m.from]!
        const war = (f: string): boolean => relationOf(r, a.faction, f).state === 'war'
        // 떠난 고을을 그 사이 적이 차지했거나 적의 군대가 들었으면 걸어 돌아가 거기서 맞붙는다.
        // 이미 돌아오던 길(떠난 곳이 여기다)이면 다시 돌리지 않고 선다: 되돌리면 두 빈 땅 사이를 영영 오가며 굶거나, 거둔 출정이 되살아나 묻지도 않은 전쟁이 났다 (검수 12-27)
        const fightBack = a.at !== m.to && ((home.owner !== null && war(home.owner)) || armiesAt(r, m.from).some((d) => war(d.faction)))
        if (fightBack) a.march = { from: m.to, to: m.from, edge: m.edge, left: 1, ambush: false, aim: home.owner }
        else {
          a.march = null
          if (home.owner !== null && !allied(r, a.faction, home.owner)) a.at = m.to // 그 사이 남의 마을이 된 곳에는 못 선다. 닿은 빈 땅 한켠에 선다
        }
        delete a.goal
        delete a.goalAim
        delete a.rally
        lines.push({ kind: 'recall', faction: a.faction, army: a.id, node: node.id, owner: held, why: 'held' })
      }
      const known = r.intel[lead.faction]
      if (known !== undefined) known[node.id] = { land: true, alert: known[node.id]?.alert ?? null, force: { f0: nodeStrength(r, node.id, null, lead.faction), src: 'scout', u: roll(r.seed, r.season, `held-u:${lead.faction}:${node.id}`), season: r.season, ...seenShares(r, node.id, null, lead.faction) } }
      continue
    }
    // 새내기 유예 — 판 첫 해엔 우리 군대 없는 우리 고을을 치지 않는다 (grace.freshSpared · FIRST-HOUR-20261122 TOP 1).
    // 떠날 땐 우리 군대가 있었는데 가는 사이 비었으면 들어가지 않고 떠난 고을로 돌아선다 (먼 길로 오던 군대가 빈 마을을 쳤다) · 싸울 곳일 때만 (동맹은 지나간다)
    if (now !== null && now !== lead.faction && contested(r, node.id, lead.faction) && freshSpared(r, lead.faction, node.id)) {
      for (const a of live) {
        const m = a.march!
        a.march = { from: m.to, to: m.from, edge: m.edge, left: 1, ambush: false, aim: r.nodes[m.from]?.owner ?? null }
      }
      lines.push({ kind: 'recall', faction: lead.faction, army: lead.id, node: node.id })
      continue
    }
    // 진묘수 — 그 고을을 맡은 장수가 지녔으면 쳐들어온 군대가 싸움 없이 떠난 고을로 돌아선다 (판마다 relicGuardianWards 번 · relics.ts)
    const ward = contested(r, node.id, lead.faction) ? wardOf(r, node.id, lead.faction) : null
    if (ward !== null) {
      spendRelic(ward, 'ward')
      for (const a of live) {
        const m = a.march!
        a.march = { from: m.to, to: m.from, edge: m.edge, left: 1, ambush: false, aim: r.nodes[m.from]?.owner ?? null }
      }
      lines.push({ kind: 'relicSave', faction: ward.faction, hero: ward.id, relic: relicWith(ward, 'ward'), node: node.id, foe: lead.faction })
      continue
    }
    if (contested(r, node.id, lead.faction)) {
      fought.add(node.id)
      const wave = waveOf(r, node.id, lead.faction, live)
      fight(r, [...live, ...wave], snipes, tactics, lines, new Set(wave.map((x) => x.id)))
      continue
    }
    // 짧은 길이었으면 그 달에 남은 몫 (장마철이 아니고 한 달 안에 닿는 길) — 갈 곳이 남은 군대는 이어 걷는다
    const rooms = new Map(live.map((x) => { const f = chainFrac(r, r.edges[x.march!.edge]!); return [x.id, Number.isFinite(f) && !isMonsoon(r, r.season) ? Math.max(0, P.realm.marchChainSpan - f) : 0] as const }))
    walkIn(r, live, node, lines)
    for (const x of live) chainOn(r, x, rooms.get(x.id) ?? 0, lines)
  }
  // 병력이 바닥난 군대는 흩어진다
  for (const a of Object.values(r.armies)) if (headcount(forceOf(r, a)) < 1) delete r.armies[a.id]
}

/**
 * 군량 (형: "식량은 어떻게 챙겨가고 보급은 어떻게" 2026-10-19) — 제 땅·동맹 땅에 머무는 군대는 보급이 닿아 다시 찬다.
 * 남의 땅·빈땅에 머무는 군대는 계절마다 먹고, 떨어지면 사기가 꺾이고 사람이 빠진다. 길 위의 군대는 resolveMarches 가 먹인다.
 */
function spendFieldFood(r: Realm, a: Army, lines: ReportLine[]): void {
  const R = P.realm
  if ((a.food ?? 0) > 0) {
    const food = a.food!
    a.food = food - 1
    a.foodValue = Math.floor((a.foodValue ?? 0) * a.food / food)
    return
  }
  a.food = 0
  const before = headcount(forceOf(r, a))
  const morale = a.morale
  scaleMix(a, 1 - R.rationHungryLoss / perSeason(r))
  // 적어도 한 명은 떠난다: 병종마다 반올림해서 서른 명 아래 무리는 몇 해를 굶어도 줄지 않았다 (검수 12-27)
  if (headcount(forceOf(r, a)) >= before) {
    const big = (Object.entries(a.mix) as Array<[UnitKind, number]>).filter(([k, n]) => k !== 'catapult' && n > 0).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0]
    if (big !== undefined) takeMen(a, { [big[0]]: 1 })
  }
  a.morale = Math.max(Math.min(R.moraleFloor, morale), morale - R.rationHungryMorale / perSeason(r))
  lines.push({ kind: 'hungry', army: a.id, lost: Math.max(0, before - headcount(forceOf(r, a))), morale: Math.round((a.morale - morale) * 100), ...(r.nodes[a.at]?.owner === a.faction && a.march === null ? { node: a.at } : {}) })
}

function stepFood(r: Realm, lines: ReportLine[], fedOnRoad: ReadonlySet<string>): void {
  const networks = new Map<string, Set<string>>()
  for (const a of byId(Object.values(r.armies))) {
    if (a.march !== null) continue
    const owner = r.nodes[a.at]?.owner ?? null
    if (owner === a.faction || (!monthly(r) && allied(r, a.faction, owner))) {
      if (!networks.has(a.faction)) networks.set(a.faction, supplyNetwork(r, a.faction))
      if (!monthly(r) && isolatedGarrison(r, a, networks.get(a.faction)) === undefined) { delete a.food; delete a.foodValue }
      continue
    }
    if (fedOnRoad.has(a.id)) continue
    if (a.food === undefined) a.food = seasons(r, P.realm.rationReserve)
    spendFieldFood(r, a, lines)
  }
  for (const a of Object.values(r.armies)) if (headcount(forceOf(r, a)) < 1) delete r.armies[a.id]
}
/**
 * 기습 낌새 (형: "기습에 대비하거나" — 2026-10-18) — 우리 고을로 기습해 오는 보인 행군을 알아챘나.
 * 그 고을의 경계가 높을수록, 기습하는 장수의 략이 낮을수록 잘 챈다. 못 채면 그냥 행군으로 보인다.
 * 굴림은 군대마다 `suspect:<army>` — 같은 계절 같은 군대는 늘 같다.
 */
export function suspects(r: Realm, a: Army): boolean {
  const R = P.realm
  const m = a.march
  if (m === null || !m.ambush || r.nodes[m.to]?.owner !== r.player) return false
  const alert = r.watch[m.to]?.alert ?? 0
  const p = R.suspectBase + R.suspectPerAlert * alert - R.suspectPerRyak * ((heroOf(r, a)?.ryak ?? 1) - 1)
  return roll(r.seed, r.season, `suspect:${a.id}`) < Math.min(1, Math.max(0, p))
}

/** 9 — 경계는 계절마다 0 으로 돌아간다 */
function decayWatch(r: Realm): void {
  for (const w of Object.values(r.watch)) w.alert = Math.max(0, w.alert - P.realm.alertDecay)
}

/**
 * 판의 끝 (FLOW §7 #1) — 이김: 국읍(나라마다의 capital) winCapitals 곳을 쥔다 (제 국읍 포함).
 * 짐: 제 국읍을 잃는다. 한 번 정해지면 바뀌지 않는다.
 */
/**
 * 도읍을 잃은 조정 (형: "내도읍 뺏기자마자 지는건 좀 오바") — 우리 나라만. 도읍이 넘어가면 가장 큰 제 고을로 피하고,
 * exileSeasons 안에 되찾으면 돌아온다. 피한 고을도 잃으면 다음으로 큰 고을로 옮긴다. checkOutcome 앞에 부른다.
 */
export function stepExile(r: Realm, lines: ReportLine[]): void {
  const me = r.player
  const fac = r.factions[me]
  if (fac === undefined) return
  const cap = fac.capital
  if (r.nodes[cap]?.owner === me) {
    if (fac.exile !== undefined) {
      delete fac.exile
      lines.push({ kind: 'retake', faction: me, capital: cap })
    }
    return
  }
  const seats = Object.values(r.nodes).filter((n) => n.owner === me && n.kind !== 'sodo').sort((a, b) => b.hh - a.hh || (a.id < b.id ? -1 : 1))
  const seat = seats[0]
  if (seat === undefined) return // 고을이 없다 — checkOutcome 이 끝낸다
  if (fac.exile === undefined) {
    fac.exile = { since: r.season, seat: seat.id }
    lines.push({ kind: 'exile', faction: me, capital: cap, seat: seat.id, until: r.season + seasons(r, P.realm.exileSeasons) })
  } else if (r.nodes[fac.exile.seat]?.owner !== me) {
    fac.exile.seat = seat.id
    lines.push({ kind: 'exile', faction: me, capital: cap, seat: seat.id, until: fac.exile.since + seasons(r, P.realm.exileSeasons), moved: true })
  }
}

/**
 * 이번 계절 남의 땅을 치러 제 고을을 떠난 군대 — 기억의 「나눠 떠남」(memory.ts · MEMORY §3-1). 명령을 적용한 직후에 잰다.
 * 고을마다 하나: 떠난 고을에 쉬는 같은 나라 군대가 남긴 몫(백분율) · 치러 가는 나라(가장 많이 가는 쪽) · 떠난 군대의 장수.
 * 도읍에서 떠났거나 이번 계절 군대를 나눠 떠난 것만 — 빼앗은 고을에서 다음 고을로 밀고 가는 걸음마다 적으면 기억이 그것으로 찬다.
 * `was` — 명령 앞에 이미 길 위에 있던 군대 (이어 가는 길은 떠남이 아니다)
 */
function departures(r: Realm, was: ReadonlySet<string>, lines: readonly ReportLine[]): Departure[] {
  const split = new Set<string>()
  for (const l of lines) if (l.kind === 'split') { split.add(l.army); split.add(l.id) }
  const groups = new Map<string, { faction: string; from: string; go: number; foes: Map<string, number>; heroes: string[] }>()
  for (const a of byId(Object.values(r.armies))) {
    const m = a.march
    if (m === null || was.has(a.id) || r.nodes[m.from]?.owner !== a.faction) continue
    if (m.from !== r.factions[a.faction]?.capital && !split.has(a.id)) continue
    const foe = m.aim !== undefined ? m.aim : r.nodes[m.to]?.owner ?? null
    if (foe === null || foe === a.faction || r.factions[foe] === undefined || allied(r, a.faction, foe)) continue
    const key = `${a.faction}|${m.from}`
    const g = groups.get(key) ?? { faction: a.faction, from: m.from, go: 0, foes: new Map<string, number>(), heroes: [] }
    const n = headcount(forceOf(r, a))
    g.go += n
    g.foes.set(foe, (g.foes.get(foe) ?? 0) + n)
    if (a.hero !== null) g.heroes.push(a.hero)
    groups.set(key, g)
  }
  const out: Departure[] = []
  for (const g of groups.values()) {
    const stay = Object.values(r.armies).filter((x) => x.faction === g.faction && x.march === null && x.at === g.from).reduce((s, x) => s + headcount(forceOf(r, x)), 0)
    const foe = [...g.foes.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]![0]
    out.push({ faction: g.faction, from: g.from, foe, keep: stay + g.go > 0 ? Math.round((100 * stay) / (stay + g.go)) : 0, heroes: g.heroes })
  }
  return out
}

export function checkOutcome(r: Realm): 'win' | 'lose' | null {
  const me = r.player
  const capital = r.factions[me]?.capital
  if (capital === undefined) return null
  if (r.nodes[capital]?.owner !== me) {
    // 다시 일어남(압독·실직) — 빼앗긴 도읍에 불씨가 살아 있으면 아직 안 졌다 (hooks.riseState)
    if (riseState(r, me) !== null) return null
    // 피한 조정이 버틸 고을이 있고 기한이 남았으면 아직 안 졌다
    const ex = r.factions[me]?.exile
    const any = Object.values(r.nodes).some((n) => n.owner === me && n.kind !== 'sodo')
    return ex !== undefined && any && r.season - ex.since < seasons(r, P.realm.exileSeasons) ? null : 'lose'
  }
  // 캠페인의 장 — 그 장의 목표로 (scenario.ts)
  if (r.scenario !== undefined) return scenarioOutcome(r)
  let held = 0
  for (const f of Object.values(r.factions)) if (r.nodes[f.capital]?.owner === me) held++
  // 배우는 판(옛 저장 — 장이 얹히기 전) — 상대 도읍 하나만 쥐면 (제 도읍 포함 둘)
  if (r.region === 'tutorial') return held >= 2 ? 'win' : null
  // 판마다 — 영남 판은 나라가 스물하나라 더 많이 쥐어야 한다
  const need = r.region === 'yeongnam' ? P.realm.winCapitalsYeongnam : r.region === 'south' ? P.realm.winCapitalsSouth : r.region === 'world' ? P.realm.winCapitalsWorld : P.realm.winCapitals
  // 타국이 적은 판(쇠의 바다 · rivals.ts) — 판에 있는 나라 수보다 많이는 못 쥔다
  return held >= Math.min(need, Object.keys(r.factions).length) ? 'win' : null
}

/** 달을 넘길 때 군량을 싣기 직전의 사본과 그때까지의 보고. 화면도 같은 처리 순서를 사용한다. */
export function prepareDepartures(realm: Realm, commands: readonly Order[]) {
  const r = plainClone(realm)
  migrate(r)
  const orders = oneJobPerHero(r, commands)
  const lines: ReportLine[] = []
  const after = applyAfter(r, orders, lines)
  resolveAnswers(r, orders, lines)
  const wasMarching = new Set(Object.values(r.armies).filter((a) => a.march !== null).map((a) => a.id))
  stepInbound(r)
  readyForMarches(r, orders, lines, after)
  return { r, orders, lines, wasMarching }
}

export function advance(
  realm: Realm,
  commands: readonly Order[],
  snipes: Readonly<Record<string, SnipeZone>> = {},
  tactics: Readonly<Record<string, Tactic>> = {},
): { next: Realm; report: Report } {
  const { r, orders, lines, wasMarching } = prepareDepartures(realm, commands)
  const fought = new Set<string>()
  const season = seasonNo(r)
  applyMarchOrders(r, orders, lines)
  const departs = departures(r, wasMarching, lines) // 기억의 「나눠 떠남」 — 판을 바꾸지 않는다
  resolveScouts(r, orders, lines) // 2
  // 사신·공작은 보낼 사람만큼 (hands.ts) — 맡기기·이끌기를 다 적용한 판으로 센다
  const handed = limitHands(r, orders)
  resolveEnvoys(r, handed, lines) // 2
  applyBowUps(r, orders, lines) // 2 — 자객의 활을 올린다 (이번 계절 공작부터 든다)
  resolvePlots(r, handed, lines) // 2 — 공작
  resolveRites(r, orders, lines) // 2 — 소도 제사
  resolveContests(r, orders, lines) // 장의 겨루기 (2장 송양의 활쏘기)
  // 전장에서 내린 명령은 명령 줄로도 온다 (판 기록에 남는다) — 따로 받은 tactics 가 먼저 (시험 돌림)
  const led: Record<string, Tactic> = { ...tactics }
  for (const o of orders) if (o.kind === 'command' && led[o.key] === undefined) led[o.key] = { cmds: o.cmds, ...(o.fieldOrders !== undefined ? {fieldOrders:o.fieldOrders, ...(o.fieldCapture !== undefined ? {fieldCapture:o.fieldCapture} : {})} : {}), ...(o.dusk !== undefined ? { dusk: o.dusk } : {}) }
  const menBefore = menByFaction(r)
  const fedOnRoad = new Set(Object.values(r.armies).filter(a => a.march !== null && a.food !== undefined).map(a => a.id))
  resolveMarches(r, snipes, led, lines, fought) // 3 · 4 · 5
  rallyMerge(r, lines) // 5 끝 — 집결이 닿은 고을의 장수 없는 군대를 하나로
  noteWarDead(r, menBefore) // 5 끝 — 달 시계: 싸움에서 잃은 사람 장부 (AI 징병 상한 · rout.ts)
  noteBeaten(r, lines) // 5 끝 — 달 시계: 연달아 진 AI 나라는 새 출정을 쉰다 (rout.ts)
  stepParties(r, lines) // 5 — 개척단이 한 턴 간다 · 빈땅에 닿으면 마을 · 적 곁이면 흩어진다
  stepFood(r, lines, fedOnRoad) // 5 끝 — 남의 땅에 머무는 군대가 군량을 먹는다
  stepSites(r, seasonOf(r), lines, perSeason(r)) // 5 끝 — 주인 없는 철광·포구: 달마다 쌓이고, 머무는 군대의 나라가 다 찬 몫을 거둔다 (형 11-05)
  sweepHeroes(r, lines) // 5 끝 — 잃은 고을에 혼자 있던 장수는 물러나거나 잡힌다
  // 계절마다 한 번 도는 일 — 달 시계면 그 계절의 마지막 달에만 (TIME-TABLE §3). 계절 단위 수치(params)를 그대로 쓴다.
  // 싸움이 난 고을은 석 달 내내 모아 둔다 (가호가 안 는다 · 자동 분배가 안 보낸다)
  const end = isSeasonEnd(r)
  if (monthly(r)) {
    const all = new Set([...(r.foughtSeason ?? []), ...fought])
    if (end) delete r.foughtSeason
    else if (all.size > 0) r.foughtSeason = [...all].sort()
    for (const id of all) fought.add(id)
  }
  if (end) {
    stepEconomy(r, season, fought, lines) // 7
    stepMigration(r, fought, lines) // 7 끝 — 붐비는 고을의 집이 한산한 제 고을로 (자동 분배)
    decayWatch(r) // 9
    healWarDead(r) // 9 — 잃은 사람 장부가 아문다 (달 시계 · rout.ts)
    stepHeroes(r, lines) // 9 — 회유 · 맡은 고을의 경계·철 · 떠돌이
  }
  if (monthly(r)) {
    const networks = new Map<string, Set<string>>()
    for (const a of byId(Object.values(r.armies))) {
      if (a.march !== null || r.nodes[a.at]?.owner !== a.faction) continue
      if (!networks.has(a.faction)) networks.set(a.faction, supplyNetwork(r, a.faction))
      const net = networks.get(a.faction)!
      const town = isolatedGarrison(r, a, net)
      stockRations(r, a, true, !fedOnRoad.has(a.id), net)
      if (!fedOnRoad.has(a.id)) spendFieldFood(r, a, lines)
      if (end && (a.food ?? 0) >= perSeason(r) && a.morale < 1) {
        const before = a.morale
        a.morale = Math.min(1, a.morale + P.realm.fedMorale)
        lines.push({ kind: 'supply', faction: a.faction, node: town?.id ?? r.factions[a.faction]!.capital, grain: town?.localGrain ?? stockOf(r, a.faction).grain, lost: 0, morale: Math.round((a.morale - before) * 100), ...(town !== undefined ? { isolated: true } : {}) })
      }
      if (headcount(forceOf(r, a)) < 1) delete r.armies[a.id]
    }
  }
  stepMalgalRaid(r, lines) // 9 — 행군으로 모인 병력과 예고했던 조건으로 국경 습격을 판정한다
  stepServed(r) // 9 — 함께한 턴 (정 칸의 「함께한 지 n달」)
  stepSpirit(r, lines) // 9 — 소도 토벌에서 돌아오거나, 시간이 지나면 다른 나라가 먼저 잡는다
  stepExpeditions(r, lines) // 9 — 돌아온 원정이 짐을 푼다
  expireRelations(r, lines) // 9
  if (end) {
    holdMarkets(r, lines) // 9 — 화친·동맹의 장터 (호감도 조금)
    driftFavor(r) // 9 — 같은 적과 싸우는 나라끼리 가까워진다
  }
  checkPledges(r, lines) // 9 — 함께 치자는 약속을 지켰나
  stepLent(r, lines) // 9 — 빌려준 군대가 돌아갈 때
  if (end) stationFriction(r, lines) // 9 — 동맹 땅에 약속 없이 머무는 군대 (형 10-24)
  shareIntel(r) // 9 — 동맹은 본 것을 나눈다
  stepBuilds(r, lines) // 9 — 다 지은 목책·해자가 선다
  stepWorks(r, lines) // 다 지은 고을 일터가 선다 (works.ts)
  stepClears(r, lines) // 다 닦은 터가 열린다 (works.ts · 터 닦기)
  stepPalace(r, lines, end) // 궁궐이 오르고 · 조정이 정리되고 · 앉은 장수와 정이 쌓인다 (palace.ts)
  stepWonders(r, lines) // 큰 공사의 단이 오르고 · 다 지으면 선다 · 늦은 나라는 몫을 돌려받는다 (wonders.ts · 위원회 11-08 ⑦)
  stepMarket(r, lines) // 떠돌이 상단이 오고 간다 (merchant.ts)
  stepCustoms(r, lines) // 9 — 풍습의 걸음: 다시 일어남 · 쇠 실은 배 · 말 치는 들 · 거른 봄 제사 (hooks.ts)
  refreshSpies(r) // 9 — 첩자가 본다
  for (const [f, spies] of Object.entries(r.spies ?? {})) for (const s of spies) noteMet(r, f, heroesAtNode(r, s.node))
  if (end) spreadRumors(r, lines) // 9 — 첩자가 들은 것 (간접 정보)
  stepDiscovery(r, lines, end) // 9 — 이번 턴의 일로 서로 알게 된다 (삼한 남부 판 · 발견) · 소문으로 아는 것은 계절 끝에만
  stepSight(r, lines) // 9 — 우리 군대·사신·장사꾼이 본 땅 (지도는 보고 다닌 만큼)
  if (end) {
    stepTribute(r, lines) // 9 — 속국의 공물 (기한을 걷기 전에)
    stepSuzerain(r, lines) // 9 — 맹약 시계 (맹주의 길)
    stepPaths(r, lines) // 9 — 교역 장부 · 제사 사슬 (철과 뱃길 · 큰 제사)
  }
  stepCoalition(r, lines, end) // 9 — 합종: 앞서가는 우리를 겁낸 나라들이 묶이고 · 함께 치고 · 흩어진다 (쉬움 빼고 · 위원회 11-08 ⑤)
  if (r.player !== undefined) {
    for (const a of seenMarches(r, r.player)) {
      const line = { kind: 'sighted', faction: a.faction, army: a.id, from: a.march!.from, to: a.march!.to } as const
      lines.push(suspects(r, a) ? { ...line, suspect: true } : line)
    }
    if (r.outcome === null || r.outcome === undefined) {
      stepExile(r, lines)
      const end = checkOutcome(r)
      // 장에서는 맹주 · 철과 뱃길 · 큰 제사의 끝이 닫힌다 — 그 장의 목표 하나뿐
      const pact = end === null && r.scenario === undefined ? suzerainEnd(r) : null
      const via = end === null && pact === null && r.scenario === undefined ? pathsEnd(r) : null
      if (end !== null) {
        r.outcome = { kind: end, season: r.season, path: 'conquest' }
        lines.push({ kind: 'end', outcome: end, faction: r.player, path: 'conquest' })
      } else if (pact !== null) {
        // 맹주의 길 — 우리가 진왕이 됐거나, 남이 됐다
        r.outcome = { kind: pact.kind, season: r.season, path: 'suzerain', by: pact.by }
        lines.push({ kind: 'end', outcome: pact.kind, faction: r.player, path: 'suzerain', by: pact.by })
      } else if (via !== null) {
        // 철과 뱃길 · 큰 제사 — 우리가 이뤘거나, 남이 이뤘다
        r.outcome = { kind: via.kind, season: r.season, path: via.path, by: via.by }
        lines.push({ kind: 'end', outcome: via.kind, faction: r.player, path: via.path, by: via.by })
      }
    }
    if (end) makeAsks(r, lines) // 9 — 남의 나라가 다음 턴에 답할 청을 건다
  }
  seasonMerit(r, lines, end) // 9 끝 — 단련 공: 맡은 고을 · 이끈 군대(계절 끝) · 먹힌 공작 · 받아들여진 청 (drill.ts)
  noteMemory(r, lines, orders, departs) // 9 끝 — 장수의 기억 · 나라의 전례 장부 (memory.ts — 판을 바꾸지 않는다)
  const report: Report = { season: r.season, lines }
  r.season += 1 // 11
  // 11 끝 — 새 계절의 사건 카드를 펴고 다음 카드를 뽑아 둔다 · 점괘 (events.ts). 달 시계면 계절의 첫 달에만 (카드는 계절마다 한 장)
  if (isSeasonStart(r) || firstCardDue(r)) stepCards(r, lines) // 열린 판의 첫 카드는 둘째 달에 (events.firstCardDue)
  stepFestival(r) // 11 끝 — 제천 달이면 이번 턴에 제천 대회 카드 (궁궐 3단부터 · 해마다 한 번 · festival.ts)
  stepEchoes(r, lines) // 11 끝 — 뒷일: 고른 답이 몇 달 뒤 돌아온다 (echoes.ts · 달마다 · 카드 자리가 비었을 때)
  stepCourt(r) // 11 끝 — 사건 카드가 없는 달이면 조정 건의 (계절에 한 번 · court.ts)
  watchBorders(r) // 11 끝 — 우리 고을 이웃은 늘 보인다: 새 턴의 군세를 범위로 (scouts.ts · FOCUS D)
  stepMeet(r, lines, report.season) // 11 끝 — 새 나라는 한 계절에 하나씩 화면에 (discovery.ts · 판의 셈은 그대로)
  return { next: r, report }
}
