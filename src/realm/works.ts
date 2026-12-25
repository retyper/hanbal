/**
 * 고을 일터 — 마을 내정의 첫 판 (형 11-03: "마을 먹고 할 게 없다" → "마을 내정도 해 보자 · 이거 하려면 다른 걸 해 둬야 하고
 * 나가서 채집해야 다음 콘텐츠를 즐길 수 있는, 콘텐츠 사이의 유기적임" · 위원회 DESIRE §10 「고을 결」).
 *
 * - 고을마다 터가 집 수만큼(작은 마을 1 → 큰 고을 workLotMax) — 터마다 일터 하나 · 그 땅에 맞는 것만 (바닷가 → 소금밭 · 쇠 나는 곳 → 쇠부리터 …)
 *   (형 11-05: "논을 지으면 다른 걸 아예 못 짓는 게 말이 안 돼") · **같은 일터를 여러 터에 지어도 된다** — 논 넷이면 넷의 몫이 더해진다
 *   (형 11-09: "논을 4개 지을 수도 있고 그런 거지 꼭 골고루 지어야 해?") · 터마다 제 단 (n.sites) · 옛 판의 n.lots·n.work 는 sitesOf 가 읽는다
 * - **둘째 줄 일터는 첫째 줄 일터가 우리 땅 어딘가에 있어야 열린다** — 대장간은 쇠부리터가, 젓갈 창고는 소금밭이.
 *   그래서 바닷가·쇠 나는 땅을 넓혀야 하고(개척단), 그 땅을 지켜야 한다. 일터는 고을과 함께 넘어간다 — 남이 지어 둔 대장간을 먹는 맛.
 * - 효과는 숫자 곱 하나씩이 나라 셈에 걸린다: 논(가을걷이) · 소금밭·쇠부리터·목수·목장(그 특산) · 장정 마을(징병) ·
 *   대장간(무장 올리는 쇠) · 젓갈 창고(밖에 나간 군사의 소금 — 군대가 더 오래 밖을 돈다)
 *
 * 판 상태만 읽고 쓴다 (A1) — 짓는 동안은 r.builds 에 목책과 같은 줄로 선다 (economy.stepBuilds 가 세운다).
 */
import { P } from '../tune/params.ts'
import { seatWorkMul } from './palace.ts'
import { postHero } from './heroes.ts'
import { goodOf, isCoast, isRiverside, isWoody, stockOf } from './economy.ts'
import type { Good, Realm, RNode } from './types.ts'
import { localized } from '../i18n/content.ts'
import { t } from '../i18n/index.ts'

export type WorkWhat = 'paddy' | 'saltpan' | 'smelter' | 'lumber' | 'ranch' | 'yard' | 'market' | 'smithy' | 'jeotgal' | 'housing' | 'office'

export interface WorkDef {
  readonly name: string
  /** 한 줄 — 무엇이 좋아지나 */
  readonly does: string
  /** 그림 (public/realm/icon) */
  readonly icon: string
  /** 이 땅에 지을 수 있나 */
  readonly land: (r: Realm, n: RNode) => boolean
  /** 먼저 우리 땅 어딘가에 있어야 하는 일터 */
  readonly needs?: WorkWhat
}

const village = (n: RNode): boolean => n.kind !== 'sodo' && !(n.kind === 'wild' && n.hh <= 0)

// 건물이 여는 병종(장정 마을 = 장창병 · 돌팔매병 / 대장간 = 투석기, 2단 = 불화살병 / 목수 마을 2단 = 도끼병 / 말 목장 2단 = 척후)은 글이 아니라 economy.UNIT_NEEDS 가 정하고 화면이 그 병종 그림을 단다 (does 를 늘리면 좁은 칸에서 넘친다)
const WORKS_KO: Readonly<Record<WorkWhat, WorkDef>> = {
  // 사람이 사는 들(개척한 wild)도 논은 풀 수 있다 — 전엔 개척 마을 57곳이 지을 일터가 하나도 없어 마을 안조차 못 열었다 (형 11-09: "웬만한 마을도 최소 건물 1개는")
  paddy: { name: '논', does: '이 고을 가을걷이가 는다', icon: 'settle-farm-village', land: (r, n) => village(n) && (isRiverside(r, n.id) || n.kind === 'village' || n.kind === 'capital' || n.kind === 'wild') },
  saltpan: { name: '소금밭', does: '이 고을 소금이 곱절로 난다', icon: 'settle-salt-town', land: (r, n) => village(n) && isCoast(r, n.id) },
  smelter: { name: '쇠부리터', does: '이 고을 쇠가 더 난다', icon: 'settle-iron-town', land: (_r, n) => village(n) && (n.kind === 'ironMine' || n.kind === 'port') },
  lumber: { name: '목수 마을', does: '이 고을 나무가 곱절로 난다 · 나무가 있어야 수군을 뽑는다', icon: 'settle-lumber', land: (r, n) => village(n) && isWoody(r, n.id) },
  // 너른벌(pasture)이면 말이 곱절 · 아니어도 들판 마을(숲·바닷가 아님)이면 목장을 열어 말을 기른다 — 너른벌이 드물어 판마다 말이 0이었다 (위원회 11-04 림월드)
  ranch: { name: '말 목장', does: '이 고을에서 말이 난다 (너른벌이면 곱절) · 말이 있어야 기병을 뽑는다', icon: 'settle-horse-ranch', land: (r, n) => village(n) && (n.tags.includes('pasture') || (n.kind !== 'wild' && !isWoody(r, n.id) && !isCoast(r, n.id))) },
  market: { name: '장터', does: '떠돌이 상단이 더 자주 오고 물건이 한 가지 더 (단마다)', icon: 'settle-market', land: (_r, n) => village(n) && n.kind !== 'wild' && n.hh >= P.realm.workMarketHH },
  yard: { name: '장정 마을', does: '이 고을에서 군사를 더 뽑는다', icon: 'settle-yard', land: (_r, n) => village(n) && n.kind !== 'wild' },
  smithy: { name: '대장간', does: '나라 전체 무장 올리기에 쇠가 덜 든다', icon: 'settle-forge', land: (_r, n) => village(n) && n.kind !== 'wild', needs: 'smelter' },
  jeotgal: { name: '젓갈 창고', does: '밖에 나간 군사의 소금이 반만 든다 · 군대가 더 오래 밖을 돈다', icon: 'settle-jeotgal', land: (r, n) => village(n) && isCoast(r, n.id), needs: 'saltpan' },
  // 움집 마을 — 고을이 품는 집(economy.homeRoom)을 늘린다 (형 12-01: "고을이 꽉차는 경우가 많은데 주거시설 늘리는 건물도 추가해줘") ·
  // 플레이어만 짓는다: AI 가 지으면 옛 판·같은 씨앗의 흐름(골든)이 달라진다 (ai.builds 가 거른다) · 그림은 임시로 개척 마을 그림
  housing: { name: '움집 마을', does: '이 고을이 품는 집이 는다 (단마다)', icon: 'settle-housing', land: (_r, n) => village(n) },
  // 관아 — 도읍 밖 고을의 관청. 일손이 오르고 세(가을걷이)가 더 걷힌다 (형 12-15 「문명처럼 고을마다 생산력·세금」 · 도읍은 궁궐이 맡는다) · 플레이어만 짓는다(ai.builds)
  office: { name: '관아', does: '이 고을 일손이 오르고 가을걷이 세가 더 걷힌다 (단마다)', icon: 'settle-office', land: (r, n) => village(n) && n.kind !== 'wild' && (n.owner === null || r.factions[n.owner]?.capital !== n.id) },
}

/**
 * 곡식으로 서두르기 (형 12-15 「돈이 있으면 건너뛰어 사버림」 · civ-rim/30 가9) — 짓는 일터를 이번 달 끝에 세운다.
 * 값 = 줄이는 달 × rushGrainPerTurn (단이 오르면 곱). 나라의 첫 일터에는 안 건다 (첫 일터는 이미 한 달).
 */
export function rushCost(r: Realm, faction: string, node: string): { readonly grain: number; readonly turns: number } | null {
  const w = (r.works ?? []).find((x) => x.faction === faction && x.node === node)
  if (w === undefined) return null
  const turns = w.done - r.season
  if (turns <= 0) return null
  return { grain: Math.round(turns * P.realm.rushGrainPerTurn * Math.pow(P.realm.workLvCostMul, Math.max(0, (w.lv ?? 1) - 1))), turns }
}
/** 서두를 수 없는 까닭 — 되면 null */
export function rushWhy(r: Realm, faction: string, node: string): string | null {
  const c = rushCost(r, faction, node)
  if (c === null) return t('rush.none')
  if (!Object.values(r.nodes).some((n) => n.owner === faction && sitesOf(n).length > 0)) return t('rush.first')
  if (goodOf(stockOf(r, faction), 'grain') < c.grain) return t('rush.grain', { n: c.grain })
  return null
}

/**
 * 일터가 보태는 이기는 길 (형 12-15 「선택지가 분명하고 효과가 알기쉽게」 · civ-rim/30 가6) — 일터 카드에 그 길의 그림표 + 를 단다.
 * 철과 뱃길: 쇠가 더 남 · 큰 제사: 집과 곡식 · 맹주: 상단과 장터 · 정복: 군사·말·소금·무장
 */
export const WORK_PATH: Readonly<Record<WorkWhat, 'conquest' | 'suzerain' | 'ironsea' | 'rite'>> = {
  paddy: 'rite', housing: 'rite', office: 'rite',
  smelter: 'ironsea', market: 'suzerain',
  saltpan: 'conquest', lumber: 'conquest', ranch: 'conquest', yard: 'conquest', smithy: 'conquest', jeotgal: 'conquest',
}

/** 영어 화면이면 이름·효과 글만 영어 (content-en.ts work.<id>.name · .does · 12-07) */
export const WORKS: Readonly<Record<WorkWhat, WorkDef>> = Object.fromEntries(Object.entries(WORKS_KO).map(([k, v]) => [k, localized(v, `work.${k}`, ['name', 'does'])])) as Record<WorkWhat, WorkDef>

export const WORK_ORDER: readonly WorkWhat[] = ['paddy', 'saltpan', 'smelter', 'lumber', 'ranch', 'yard', 'market', 'smithy', 'jeotgal', 'housing', 'office']

/** 움집 마을이 품(homeRoom)에 더하는 몫 — 터마다 단의 몫(lvGain)을 더해 workHouseRoom 배, 한 고을 끝 workHouseRoomMax */
export function houseRoomShare(n: RNode | undefined): number {
  const g = gainOf(n, 'housing')
  return g > 0 ? Math.min(P.realm.workHouseRoomMax, P.realm.workHouseRoom * g) : 0
}

/**
 * 짓는 값 — 곡식·나무 + 그 일터가 쓰는 특산 (둘째 줄은 첫째 줄의 열매를 먹는다: 대장간은 쇠, 젓갈 창고는 소금).
 * `lv` 는 지으려는 단 — 2단·3단은 workLvCostMul 의 거듭제곱으로 비싸진다 (불어나는 투자 · 형 11-03 "1 사면 나중에 2가 되고 5가 돼")
 */
export function workCost(what: WorkWhat, lv = 1): Partial<Record<Good, number>> {
  const R = P.realm
  const k = Math.pow(R.workLvCostMul, Math.max(0, lv - 1))
  const scale = (c: Partial<Record<Good, number>>): Partial<Record<Good, number>> =>
    Object.fromEntries(Object.entries(c).map(([g, v]) => [g, Math.round((v ?? 0) * k)])) as Partial<Record<Good, number>>
  // 논·장정 마을은 곡식만 (나무 없는 들판 나라도 지을 수 있게 · 시뮬: 목지가 곡식 782에 나무 1로 막혔다)
  if (what === 'paddy' || what === 'yard') return scale({ grain: R.workGrain })
  const base: Partial<Record<Good, number>> = { grain: R.workGrain, wood: R.workWood }
  if (what === 'market') return scale({ grain: R.workMarketGrain, wood: R.workWood })
  if (what === 'smithy') return scale({ ...base, iron: R.workSmithyIron })
  if (what === 'jeotgal') return scale({ ...base, salt: R.workJeotgalSalt })
  // 움집 마을 — 나무는 workHouseWood (0 이면 곡식만 · 나무가 늘 모자란 들판 나라도 꽉 찬 고을을 풀 수 있게)
  if (what === 'housing') return scale(R.workHouseWood > 0 ? { grain: R.workGrain, wood: R.workHouseWood } : { grain: R.workGrain })
  return scale(base)
}

/** 터 하나에 선 일터와 그 단 */
export interface Site {
  readonly what: WorkWhat
  readonly lv: number
  /** 마을 그림에서 선 자리(0~3) · 없으면 앞에서부터 빈 자리 (plotsOf) */
  readonly at?: number
}

/** 이 고을의 터들 — 터 차례대로 (같은 일터가 여럿일 수 있다) · 옛 판은 n.lots(일터 → 단) · 그 전 판은 n.work·workLv 하나 */
export function sitesOf(n: RNode | undefined): Site[] {
  if (n === undefined) return []
  if (n.sites !== undefined) return [...n.sites]
  const old = (w: WorkWhat): number => n.lots?.[w] ?? (n.work === w ? n.workLv ?? 1 : 0)
  return WORK_ORDER.map((w) => ({ what: w, lv: old(w) })).filter((s) => s.lv > 0)
}

/** 터마다 마을 그림의 어느 자리인가. 고른 자리에 선다 (형 12-14 「다른 터 누르면 설치가 다른터로 바뀌는데」) · 옛 판은 앞에서부터 */
export function plotsOf(sites: readonly Site[]): number[] {
  const used = new Set(sites.flatMap((s) => (s.at !== undefined ? [s.at] : [])))
  const seen = new Set<number>()
  let next = 0
  return sites.map((s) => {
    let at = s.at
    if (at === undefined || seen.has(at)) { while (used.has(next)) next++; at = next }
    used.add(at); seen.add(at)
    return at
  })
}

/** 이 고을의 이 일터 가운데 가장 높은 단 (없으면 0) */
export function lvOf(n: RNode | undefined, what: WorkWhat): number {
  return Math.max(0, ...sitesOf(n).filter((s) => s.what === what).map((s) => s.lv))
}

/** 이 고을의 이 일터 몫을 다 더한 것 — 같은 일터가 여러 터면 더해진다 (단마다 lvGain) */
export function gainOf(n: RNode | undefined, what: WorkWhat): number {
  return sitesOf(n).filter((s) => s.what === what).reduce((a, s) => a + lvGain(s.lv), 0)
}

/** 이 고을에 선 일터들 — [일터, 단] 터 차례대로 */
export function worksOf(n: RNode | undefined): Array<[WorkWhat, number]> {
  return sitesOf(n).map((s): [WorkWhat, number] => [s.what, s.lv])
}

/** 주문이 손댈 터 — lot 을 주면 그 터(빈 터 차례면 새 터), 안 주면(옛 주문·AI) 같은 일터의 첫 터, 없으면 새 터 */
export function lotOf(n: RNode | undefined, what: WorkWhat, lot?: number): number {
  const s = sitesOf(n)
  if (lot !== undefined) return Math.min(Math.max(0, lot), s.length)
  const i = s.findIndex((x) => x.what === what)
  return i >= 0 ? i : s.length
}

/**
 * 이 고을의 터 수 — 땅 크기대로 (형 11-05: "도읍 땅이 제일 크고 작은 덴 작고 · 이런 차별성이 있어야 땅도 넓힐 맛") ·
 * 도읍 workLotCapital · 마을·포구 workLotTown · 산성·철광 workLotSmall · 개척한 빈 땅 1(품이 workLotWildRoom 넘는 너른 벌이면 2) · 소도 0
 */
export function lotCap(n: RNode | undefined): number {
  if (n === undefined || n.kind === 'sodo') return 0
  const R = P.realm
  const v0 = n.kind === 'capital' ? R.workLotCapital : n.kind === 'village' || n.kind === 'port' ? R.workLotTown : n.kind === 'fort' || n.kind === 'ironMine' ? R.workLotSmall : 1 + ((n.room ?? 0) >= R.workLotWildRoom ? 1 : 0)
  const base = Math.max(1, Math.round(v0))
  return Math.min(Math.max(base, Math.round(R.workLotOpenMax)), base + (n.lotsOpen ?? 0))
}

/** 공사로 닦기 전 이 땅의 터 수 */
export function lotBase(n: RNode | undefined): number {
  return n === undefined ? 0 : lotCap({ ...n, lotsOpen: 0 })
}

/** 터 닦기 값 — 닦을수록 비싸진다 (몇째 닦기인가) */
export function clearCost(n: RNode | undefined): { grain: number; wood: number } {
  const R = P.realm
  const k = 1 + (n?.lotsOpen ?? 0) * R.workClearStep
  return { grain: Math.round(R.workClearGrain * k), wood: Math.round(R.workClearWood * k) }
}

/** 터를 닦을 수 없는 까닭 — 되면 null (값은 따로) */
export function clearBlocked(r: Realm, faction: string, node: string): string | null {
  const n = r.nodes[node]
  if (n === undefined || n.owner !== faction) return t('wk.notOurs')
  if (n.kind === 'sodo') return '소도에는 터를 닦지 않는다'
  if (lotCap(n) >= Math.round(P.realm.workLotOpenMax)) return '더 닦을 땅이 없다'
  if ((r.builds ?? []).some((b) => b.node === node) || (r.works ?? []).some((w) => w.node === node) || (r.clears ?? []).some((c) => c.node === node)) return t('wk.busy')
  return null
}

export function canClear(r: Realm, faction: string, node: string): boolean {
  if (clearBlocked(r, faction, node) !== null) return false
  const c = clearCost(r.nodes[node])
  const s = stockOf(r, faction)
  return s.grain >= c.grain && goodOf(s, 'wood') >= c.wood
}

/** 그 터에 일터를 세운다(단까지) — 터 차례가 끝이면 새 터 · 옛 n.work·workLv·lots 는 sites 로 옮겨 적는다 */
export function withSite(n: RNode, lot: number, what: WorkWhat, lv: number, at?: number): RNode {
  const sites = sitesOf(n)
  if (lot < sites.length) sites[lot] = { ...sites[lot], what, lv }
  else sites.push({ what, lv, ...(at !== undefined && !plotsOf(sites).includes(at) ? { at } : {}) })
  const { work: _w, workLv: _l, lots: _o, ...rest } = n
  return { ...rest, sites }
}
/** 옛 부름 — 같은 일터의 첫 터(없으면 새 터)에 세운다 */
export function withWork(n: RNode, what: WorkWhat, lv: number): RNode {
  return withSite(n, lotOf(n, what), what, lv)
}

/** 일터의 단 — 일터를 주면 그 일터, 안 주면 가장 높은 것 (없으면 0) */
export const workLv = (n: RNode | undefined, what?: WorkWhat): number => (what !== undefined ? lvOf(n, what) : Math.max(0, ...worksOf(n).map(([, lv]) => lv)))

/** 단마다 효과 몫 — 1단 1 · 2단 workLv2Gain · 3단 workLv3Gain (곱으로 붙는다) */
export function lvGain(lv: number): number {
  const R = P.realm
  return lv <= 0 ? 0 : lv === 1 ? 1 : lv === 2 ? R.workLv2Gain : R.workLv3Gain
}

/** 늘리는 곱 base(>1)를 단에 맞춰 — 1 + (base−1)·몫 */
const upMul = (base: number, lv: number): number => 1 + (base - 1) * lvGain(lv)
/** 늘리는 곱 base(>1)를 몫의 합에 맞춰 — 같은 일터 여러 터 (gainOf) */
const upMulG = (base: number, g: number): number => 1 + (base - 1) * g
/** 줄이는 곱 base(<1)를 단에 맞춰 — 1 − (1−base)·몫, 바닥 workCutFloor */
export const cutMul = (base: number, lv: number): number => Math.max(P.realm.workCutFloor, 1 - (1 - base) * lvGain(lv))

/**
 * 그 단의 효과를 숫자로 — 화면이 「가을걷이 +30%」처럼 보인다 (형 11-08: "뭘 보고 짓냐 · 수확 15% 이런 거처럼 보기 좋게")
 * 엔진이 쓰는 곱(workMulAt · cutMul · 상단 틈)과 같은 셈이다
 */
export function workEffect(what: WorkWhat, lv: number): string {
  const R = P.realm
  const up = (base: number): string => `+${Math.round((upMul(base, lv) - 1) * 100)}%`
  const cut = (base: number): string => `−${Math.round((1 - cutMul(base, lv)) * 100)}%`
  switch (what) {
    case 'paddy': return t('eff.harvest', { v: up(R.workPaddyMul) })
    case 'office': return t('eff.office', { v: up(R.workOfficeTax), p: `+${(R.townPowerOffice * lvGain(lv)).toFixed(1)}` })
    case 'saltpan': return t('eff.salt', { v: up(R.workGoodMul) })
    case 'smelter': return t('eff.iron', { v: up(R.workSmelterMul) })
    case 'lumber': return t('eff.wood', { v: up(R.workGoodMul) })
    case 'ranch': return t('eff.horse', { v: up(R.workGoodMul) })
    case 'yard': return t('eff.draft', { v: up(R.workYardMul) })
    case 'market': return t('eff.market', { pct: Math.round((1 - Math.pow(R.workMarketEvery, lv)) * 100), n: lv })
    case 'smithy': return t('eff.smithy', { v: cut(R.workSmithyArm) })
    case 'jeotgal': return t('eff.jeotgal', { v: cut(R.workJeotgalSalt2) })
    case 'housing': return t('eff.housing', { v: `+${Math.round(Math.min(R.workHouseRoomMax, R.workHouseRoom * lvGain(lv)) * 100)}%` })
  }
}

/**
 * 일터가 서는 데 걸리는 달. 나라의 **첫 일터**만 workFirstTurns(한 달) — 첫 두 달은 서른 판 모두 끝나는 일이 없었다
 * (형 12-15 문명 글 「시작하면 할 일이 바쁨」 · civ-rim/30 가2-1). 남의 나라도 같다
 * queued = 이번 달에 이미 시킨 다른 일터가 있나 (화면이 두 곳을 다 한 달이라고 적지 않게)
 */
export function workTurnsOf(r: Realm, faction: string, lv = 1, queued = false, node?: string): number {
  const R = P.realm
  const first = lv === 1 && !queued && !(r.works ?? []).some((w) => w.faction === faction) && !Object.values(r.nodes).some((n) => n.owner === faction && sitesOf(n).length > 0)
  if (first) return Math.max(1, Math.round(R.workFirstTurns))
  const base = R.workTurns * (lv > 1 ? R.workLvTurnsMul : 1)
  // 고을 일손 — 고을이 주어지면 그 고을의 빠르기로 (형 12-15 문명의 생산력) · 안 주면 옛 셈
  const p = node === undefined ? 1 : townPower(r, node)
  return Math.min(Math.max(R.workTurnsMax, Math.round(base)), Math.max(1, Math.round(base / p)))
}

/** 고을 일손의 몫 — 무엇이 빠르기를 만드는가 (화면이 「사람 · 도읍 · 장수 · 일터」로 보인다) */
export interface TownPowerParts { readonly people: number; readonly capital: number; readonly post: number; readonly works: number; readonly wonder: number }

export function townPowerParts(r: Realm, node: string): TownPowerParts {
  const R = P.realm
  const n = r.nodes[node]
  if (n === undefined) return { people: 1, capital: 0, post: 0, works: 0, wonder: 0 }
  const people = Math.min(R.townPowerMax, Math.max(R.townPowerMin, n.hh / R.townPowerHH))
  const capital = n.owner !== null && r.factions[n.owner]?.capital === node ? R.townPowerCapital : 0
  // 맡은 이 — 도읍은 군주, 다른 고을은 맡긴 장수. 다스림(chi)이 높을수록 더 빠르다 (위인)
  const h = postHero(r, node)
  const post = h === null ? 0 : (capital === 0 ? R.townPowerPost : 0) + Math.max(0, (h.chi - 5) * R.townPowerChi)
  const works = Math.min(R.townPowerWorkMax, sitesOf(n).reduce((a, s) => a + s.lv, 0) * R.townPowerWork) + R.townPowerOffice * gainOf(n, 'office')
  const wonder = n.wonder !== undefined && n.wonder !== null ? R.townPowerWonder : 0
  return { people, capital, post, works, wonder }
}

/** 고을 일손 (문명의 생산력) — 사람이 많고 · 도읍이고 · 장수가 맡고 · 일터가 많이 선 고을일수록 빨리 짓는다 */
export function townPower(r: Realm, node: string): number {
  const p = townPowerParts(r, node)
  return p.people + p.capital + p.post + p.works + p.wonder
}

/** 그 나라가 가진 이 일터 가운데 가장 높은 단 (없으면 0) */
export function bestWorkLv(r: Realm, faction: string, what: WorkWhat): number {
  let best = 0
  for (const n of Object.values(r.nodes)) if (n.owner === faction) best = Math.max(best, lvOf(n, what))
  return best
}

/** 그 나라가 이 일터를 가진 고을이 있나 */
export function hasWork(r: Realm, faction: string, what: WorkWhat): boolean {
  return bestWorkLv(r, faction, what) > 0
}

/** 이 고을에서 일터를 짓거나(새로) 올릴(같은 것) 수 없는 까닭 — 되면 null (값은 따로 · canWork) */
export function workBlocked(r: Realm, faction: string, node: string, what: WorkWhat, lot?: number): string | null {
  const n = r.nodes[node]
  const d = WORKS[what]
  if (n === undefined || n.owner !== faction) return t('wk.notOurs')
  const sites = sitesOf(n)
  const i = lotOf(n, what, lot)
  const lv = i < sites.length ? sites[i]!.lv : 0
  if (i < sites.length && sites[i]!.what !== what) return t('wk.taken', { name: WORKS[sites[i]!.what].name })
  if (lv === 0 && sites.length >= lotCap(n)) return t(n.kind === 'capital' ? 'wk.fullCap' : 'wk.full', { n: lotCap(n) })
  if (lv >= Math.round(P.realm.workLvMax)) return t('wk.max')
  if ((r.builds ?? []).some((b) => b.node === node) || (r.works ?? []).some((w) => w.node === node) || (r.clears ?? []).some((c) => c.node === node)) return t('wk.busy')
  if (!d.land(r, n)) return t('wk.land')
  if (lv === 0 && d.needs !== undefined && !hasWork(r, faction, d.needs)) return t('wk.needs', { name: WORKS[d.needs].name })
  return null
}

/** 이 땅에 맞는 일터들 (지을 수 있든 없든) — 화면이 잠긴 것도 까닭과 함께 보인다 */
export function workOptions(r: Realm, node: string): WorkWhat[] {
  const n = r.nodes[node]
  if (n === undefined) return []
  return WORK_ORDER.filter((w) => WORKS[w].land(r, n))
}

/** 이번에 지으면 몇 단이 되나 — 새 터면 1, 있는 터를 올리면 다음 단 */
export function targetLv(r: Realm, node: string, what: WorkWhat, lot?: number): number {
  const n = r.nodes[node]
  const s = sitesOf(n)
  const i = lotOf(n, what, lot)
  return i < s.length ? s[i]!.lv + 1 : 1
}

export function canWork(r: Realm, faction: string, node: string, what: WorkWhat, lot?: number): boolean {
  if (workBlocked(r, faction, node, what, lot) !== null) return false
  const s = stockOf(r, faction)
  for (const [g, v] of Object.entries(workCost(what, targetLv(r, node, what, lot))) as Array<[Good, number]>) if (goodOf(s, g) < v) return false
  return true
}

/** 효과 곱 — 고을 하나 (특산·가을걷이·징병) · 단이 오를수록 곱으로 더 */
export function workMulAt(r: Realm, node: string, what: 'harvest' | 'draft' | Good): number {
  const n = r.nodes[node]
  if (n === undefined) return 1
  const R = P.realm
  // 터마다 일터 — 그 효과를 내는 일터들의 몫을 더해서 (같은 일터 여러 터면 더해진다 · 없으면 1)
  // 재상이 앉았으면 일터 소출이 더 난다 (palace.ts · 징병 일터는 빼고)
  const seat = what === 'draft' ? 1 : seatWorkMul(r, n.owner)
  if (what === 'harvest') return upMulG(R.workPaddyMul, gainOf(n, 'paddy')) * upMulG(R.workOfficeTax, gainOf(n, 'office')) * seat
  if (what === 'draft') return upMulG(R.workYardMul, gainOf(n, 'yard'))
  if (what === 'salt') return upMulG(R.workGoodMul, gainOf(n, 'saltpan')) * seat
  if (what === 'iron') return upMulG(R.workSmelterMul, gainOf(n, 'smelter')) * seat
  if (what === 'wood') return upMulG(R.workGoodMul, gainOf(n, 'lumber')) * seat
  if (what === 'horse') return upMulG(R.workGoodMul, gainOf(n, 'ranch')) * seat
  return 1
}
