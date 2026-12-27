/**
 * 나라 살림 — 가호 · 곡식 · 철 · 징병 (docs/realm/FLOW.md §1·§2 · SYSTEMS §7-6 의 최소판)
 *
 * 한 해의 흐름이 숫자로 선다:
 *   봄   — 심는다. 봄이 끝날 때의 가호가 `sown` 이 된다 → 가을 수확을 정한다. 봄에 징병하면 그해 농사가 준다
 *   가을 — 거둔다. 여름이 끝나 가을로 들 때 sown × harvestPerHH 가 국읍 창고로 — 가을 소식에 가을걷이가 오고, 그 곡식을 가을에 쓴다
 *          (형 2026-10-20: "추수가 가을이아니라 겨울에 들어와버리는데" — 전에는 가을이 끝날 때 거둬 겨울 소식에 떴다)
 *   늘   — 군대는 곡식을 먹는다 (겨울 × winterRation). 바닥나면 사기가 떨어지고 가호가 준다
 *         곡식이 있고 싸움이 없던 고을은 가호가 조금씩 는다
 * 장정(군대 없는 고을을 지키는 사람)도 가호에 비례한다.
 * 개척 — 제 고을 사람을 맞닿은 빈땅으로 옮긴다 (settleLimit). 새 마을은 품(room)까지 settleGrow 로 빨리 큰다.
 *
 * 순수 함수만 — season.ts 가 부른다. 이 파일은 season.ts 를 부르지 않는다 (고리를 만들지 않는다).
 */
import { P } from '../tune/params.ts'
import { blockedWhy, monthly, perSeason, seasonEndTurn, seasonIdx, seasonOf, seasons, yearOf, type ClockKind } from './calendar.ts'
import { tierMul } from './tier.ts'
import { hasCustom, noteCustom, noteOnce } from './data/customs.ts'
import { passable } from './diplomacy.ts'
import { aiCapBonus } from './scale.ts'
import { draftCapBonus, gluttonMen, growMul, harvestMul, militiaMul, postHero, riteMul } from './heroes.ts'
import { guardOptions } from './council.ts'
import { relicSum } from './relics.ts'
import { catapultCrew, catapultsIn, gearMul, type Equip, type UnitKind } from './battle.ts'
import { TIERS, belowTier, kitOf, lowestTier, nextTier, raiseAll, scaleMen, upgradeKind } from './kit.ts'
import { ironYearMul, wonderHarvestMul, wonderIronMul } from './wonders.ts'
import type { Army, BuildWhat, Good, Goods, Order, ReportLine, Realm, RNode, SeasonOfYear, Stock } from './types.ts'
import type { WorkWhat } from './works.ts'
import { bestWorkLv, canClear, rushCost, rushWhy, canWork, clearCost, cutMul, houseRoomShare, lotCap, lotOf, lvOf, sitesOf, targetLv, withSite, workCost, workMulAt, workTurnsOf } from './works.ts'

function menIn(mix: Readonly<Partial<Record<string, number>>>): number {
  let n = 0
  for (const v of Object.values(mix)) n += v ?? 0
  return n
}

/** 한 나라의 군사 수 — 머무는 군대와 길 위의 군대 모두 */
export function menOf(r: Realm, faction: string): number {
  let n = 0
  for (const a of Object.values(r.armies)) if (a.faction === faction) n += menIn(a.mix)
  return n
}

/** 한 나라의 가호 합 */
export function hhOf(r: Realm, faction: string): number {
  let n = 0
  for (const node of Object.values(r.nodes)) if (node.owner === faction) n += node.hh
  return n
}

export function stockOf(r: Realm, faction: string): Stock {
  return (r.stock[faction] ??= { grain: 0, iron: 0 })
}

// ───────── 물건 다섯 (형: "자원들도 다각화해야할거같은데" — 2026-10-18)

/** 창고·몫의 것 — 셈하는 순서 (결정론) */
export const GOODS: readonly Good[] = ['grain', 'iron', 'salt', 'wood', 'horse']

/** 몫 하나의 그 물건 — 없으면 0 (옛 저장에는 소금·나무·말이 없다) */
export function goodOf(x: Partial<Record<Good, number>> | undefined, g: Good): number {
  const v = x?.[g]
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

/** 그 물건 하나가 곡식 몇의 값인가 */
export function worthOf(g: Good): number {
  const R = P.realm
  switch (g) {
    case 'grain': return 1
    case 'iron': return R.envoyIronWorth
    case 'salt': return R.worthSalt
    case 'wood': return R.worthWood
    case 'horse': return R.worthHorse
  }
}

/** 몫의 값 (곡식으로 친) — `faction` 을 주면 그 나라에 없는 것은 worthLackMul 배로 친다 (뭍의 나라가 소금을 탐낸다) */
export function goodsWorth(x: Partial<Record<Good, number>>, r?: Realm, faction?: string): number {
  let w = 0
  for (const g of GOODS) {
    const n = goodOf(x, g)
    if (n === 0) continue
    const lack = r !== undefined && faction !== undefined && g !== 'grain' && goodOf(stockOf(r, faction), g) <= 0
    // 구슬(마한) — 금·은·쇠를 귀히 여기지 않는다: 쇠를 싸게 친다 (CUSTOMS §7)
    const plain = g === 'iron' && r !== undefined && faction !== undefined && hasCustom(r, faction, 'guseul') ? P.realm.guseulIron : 1
    w += n * worthOf(g) * (lack ? P.realm.worthLackMul : 1) * plain
  }
  return w
}

/** 한 가지만 담은 몫 */
export function goodsOne(g: Good, n: number): Goods {
  return g === 'grain' ? { grain: n, iron: 0 } : g === 'iron' ? { grain: 0, iron: n } : { grain: 0, iron: 0, [g]: n }
}

/** 이 나라 창고가 그 몫을 낼 수 있나 */
export function canPayGoods(r: Realm, faction: string, x: Partial<Record<Good, number>>): boolean {
  const s = stockOf(r, faction)
  return GOODS.every((g) => goodOf(x, g) >= 0 && goodOf(s, g) >= goodOf(x, g))
}

/** 몫을 옮긴다 (모자라도 그대로 — 먼저 canPayGoods 로 본다) */
export function payGoods(r: Realm, from: string, to: string, x: Partial<Record<Good, number>>): void {
  const a = stockOf(r, from)
  const b = stockOf(r, to)
  for (const g of GOODS) {
    const n = goodOf(x, g)
    if (n === 0) continue
    a[g] = goodOf(a, g) - n
    b[g] = goodOf(b, g) + n
  }
}

/** 창고에 더한다 (빼려면 음수) */
export function addGood(r: Realm, faction: string, g: Good, n: number): void {
  const s = stockOf(r, faction)
  s[g] = goodOf(s, g) + n
}

/** 바닷가 고을 — 항구이거나 뱃길·갯벌이 닿는다. 소금과 물고기가 난다 */
export function isCoast(r: Realm, node: string): boolean {
  const n = r.nodes[node]
  if (n === undefined || n.kind === 'sodo') return false
  if (n.kind === 'port') return true
  return Object.values(r.edges).some((e) => (e.a === node || e.b === node) && ((e.kind === 'sea' && e.waterway !== 'river' && (!e.coastalEnd || e.coastalEnd === node)) || e.kind === 'mudflat'))
}

/** 강가 고을 — 여울·갈대 꼬리표가 있거나 나루(여울목)·갈대 길이 닿는다. 논이 좋아 쌀이 더 난다 */
export function isRiverside(r: Realm, node: string): boolean {
  const n = r.nodes[node]
  if (n === undefined || n.kind === 'sodo') return false
  if (n.tags.includes('reeds') || n.tags.includes('shallows')) return true
  return Object.values(r.edges).some((e) => (e.a === node || e.b === node) && (e.waterway === 'river' || e.kind === 'ford' || e.kind === 'reeds'))
}

/** 땅의 결 — 가을걷이 배수. 강가는 논이 좋고, 높은 터·산성은 밭이 척박하다 (둘 다면 강가가 이긴다) */
export function landMul(r: Realm, node: string): number {
  const n = r.nodes[node]
  if (n === undefined) return 1
  if (isRiverside(r, node)) return 1 + P.realm.riverRice
  if (n.tags.includes('high') || n.kind === 'fort') return 1 - P.realm.hillRice
  return 1
}

/** 가을걷이 배수 — 다스림(군장·맡은 장수) × 땅의 결 */
export const fieldMul = (r: Realm, node: string): number => harvestMul(r, node) * landMul(r, node) * workMulAt(r, node, 'harvest') * taxHarvest(r.nodes[node]) // 논 (works.ts) · 세율

/** 고을 세율 (형 12-15) — 가볍게: 덜 거두고 집이 빨리 는다 · 무겁게: 더 거두고 집이 덜 는다 · 보통은 1 */
export const taxHarvest = (n: { tax?: 0 | 2 } | undefined): number => n?.tax === 0 ? P.realm.taxLightHarvest : n?.tax === 2 ? P.realm.taxHeavyHarvest : 1
export const taxGrow = (n: { tax?: 0 | 2 } | undefined): number => n?.tax === 0 ? P.realm.taxLightGrow : n?.tax === 2 ? P.realm.taxHeavyGrow : 1
/** 세율을 매길 수 있는 고을 — 제 고을이고 빈땅·소도가 아니다 */
export function canTax(r: Realm, faction: string, node: string): boolean {
  const n = r.nodes[node]
  return n !== undefined && n.owner === faction && n.kind !== 'wild' && n.kind !== 'sodo'
}
/** 곡식으로 서두르기 — 값을 치르고 그 일터가 이번 달 끝에 선다 (works.rushCost) */
export function applyRush(r: Realm, o: Extract<Order, { kind: 'rush' }>): void {
  if (rushWhy(r, o.faction, o.node) !== null) return
  const c = rushCost(r, o.faction, o.node)!
  stockOf(r, o.faction).grain -= c.grain
  r.works = (r.works ?? []).map((w) => (w.faction === o.faction && w.node === o.node ? { ...w, done: r.season } : w))
}
export function applyTax(r: Realm, o: Extract<Order, { kind: 'tax' }>): void {
  if (!canTax(r, o.faction, o.node)) return
  const n = r.nodes[o.node]!
  if (o.level === 1) delete n.tax
  else n.tax = o.level
}

/** 일손 배수 — 철·나무·소금·말은 사는 집이 많을수록 더 난다 (workMin ~ workMax) */
export function workMul(hh: number): number {
  const R = P.realm
  return Math.min(R.workMax, Math.max(R.workMin, hh / R.workHH))
}

/** 나무가 나는 고을 — 솔숲·높은 터·산성이거나 숲길이 닿는다 */
export function isWoody(r: Realm, node: string): boolean {
  const n = r.nodes[node]
  if (n === undefined || n.kind === 'sodo') return false
  if (n.tags.includes('pines') || n.tags.includes('high') || n.kind === 'fort') return true
  return Object.values(r.edges).some((e) => (e.a === node || e.b === node) && e.kind === 'forest')
}

/**
 * 땅의 결 — 같은 특산이라도 땅마다 잘 나고 덜 난다 (형 11-05: "쌀만 +30% 인 데가 있는 것뿐만 아니라 어떤 땅은 나무도 잘 자라고 철도 묻혀 있어야").
 * 쌀: 강가 논 + · 높은 터 − (landMul) · 나무: 솔숲 + · 숲길 없이 언덕·산성뿐이면 − · 철: 붉은 흙(iron 꼬리표) 마을은 철광이 아니어도 조금 ·
 * 소금: 갯벌이 닿는 바닷가 +. 지도·고을 카드·개척 카드가 이것 하나로 보여 준다 (메모리 rules-visible-on-map)
 */
export interface SoilMark { readonly good: Good; readonly up: boolean; readonly name: string; readonly pct: number }

const hasEdge = (r: Realm, node: string, kind: string): boolean => Object.values(r.edges).some((e) => (e.a === node || e.b === node) && e.kind === kind)

/** 나무 배수 — 솔숲은 울창하고, 숲길 없이 언덕·산성뿐인 터는 성기다 */
export function woodMul(r: Realm, node: string): number {
  const n = r.nodes[node]
  if (n === undefined || !isWoody(r, node)) return 1
  if (n.tags.includes('pines')) return 1 + P.realm.soilWoodRich
  if (!hasEdge(r, node, 'forest')) return 1 - P.realm.soilWoodPoor
  return 1
}

/** 소금 배수 — 갯벌이 닿는 바닷가는 소금밭이 넓다 */
export const saltMul = (r: Realm, node: string): number => (isCoast(r, node) && hasEdge(r, node, 'mudflat') ? 1 + P.realm.soilSaltRich : 1)

/** 쇠가 묻힌 땅 — 붉은 흙(iron 꼬리표)이 드러난 마을 · 철광·포구가 아니어도 철이 조금 난다 */
export const buriedIron = (n: RNode | undefined): boolean => n !== undefined && n.tags.includes('iron') && n.kind !== 'ironMine' && n.kind !== 'port' && n.kind !== 'sodo'

/** 그 땅의 결 — 좋고 나쁨이 있는 것만 (화면이 같이 쓴다) */
export function soilOf(r: Realm, node: string): SoilMark[] {
  const n = r.nodes[node]
  if (n === undefined || n.kind === 'sodo') return []
  const R = P.realm
  const out: SoilMark[] = []
  const lm = landMul(r, node)
  if (lm > 1) out.push({ good: 'grain', up: true, name: '기름진 논', pct: Math.round((lm - 1) * 100) })
  else if (lm < 1) out.push({ good: 'grain', up: false, name: '척박한 밭', pct: Math.round((1 - lm) * 100) })
  const wm = woodMul(r, node)
  if (wm > 1) out.push({ good: 'wood', up: true, name: '울창한 숲', pct: Math.round((wm - 1) * 100) })
  else if (wm < 1) out.push({ good: 'wood', up: false, name: '성긴 숲', pct: Math.round((1 - wm) * 100) })
  if (buriedIron(n)) out.push({ good: 'iron', up: true, name: '쇠가 묻힌 땅', pct: Math.round(R.soilIronBuried * 100) })
  const sm = saltMul(r, node)
  if (sm > 1) out.push({ good: 'salt', up: true, name: '너른 갯벌', pct: Math.round((sm - 1) * 100) })
  return out
}

/**
 * 그 땅의 특산 — 사람이 살면 나는 것 (곡식 말고). 주인이 없어도 정해져 있다 — 지도가 고을마다 그림으로 보이고,
 * 빈땅을 일구기 전에 "여기 말이 난다"를 알 수 있다. nodeYield 와 같은 규칙 (형: "마을마다 특산품이 다른거라면 이미지마다 명확히")
 */
export function nodeSpecials(r: Realm, node: string): Good[] {
  const n = r.nodes[node]
  if (n === undefined || n.kind === 'sodo') return []
  const out: Good[] = []
  if (n.kind === 'ironMine' || n.kind === 'port' || buriedIron(n)) out.push('iron')
  if (isCoast(r, node)) out.push('salt')
  if (isWoody(r, node)) out.push('wood')
  if (n.tags.includes('pasture')) out.push('horse')
  return out
}

/** 그 고을이 계절마다 내는 것 — 화면·첩보·AI 가 함께 쓴다. 사람이 안 사는 빈땅은 아무것도 안 낸다 */
export function nodeYield(r: Realm, node: string, season = seasonOf(r)): Partial<Record<Good, number>> {
  const R = P.realm
  const n = r.nodes[node]
  // 주인 없는 철광·포구도 사람이 남아 일한다 — 난 것은 그 터에 쌓인다 (stepSites · 형 11-05)
  if (n === undefined || (n.owner === null && !freeSite(n)) || n.kind === 'sodo' || (n.kind === 'wild' && n.hh <= 0)) return {}
  const out: Partial<Record<Good, number>> = {}
  // 일손 — 사람이 많을수록 더 캐고 더 벤다 (곡식·물고기는 원래 가호에 비례)
  const w = workMul(n.hh)
  // 달천 철광(우시산) — 그 나라가 쥔 철광은 쇠가 곱으로 난다 (data/customs.ts)
  if (n.kind === 'ironMine') out.iron = Math.round(R.ironPerMine * w * (hasCustom(r, n.owner, 'dalcheon') ? R.dalcheonMul : 1))
  if (n.kind === 'port') out.iron = (out.iron ?? 0) + Math.round(R.ironPerPort * w)
  // 쇠가 묻힌 땅 — 철광이 아니어도 붉은 흙에서 철이 조금 (soilIronBuried · 형 11-05)
  if (buriedIron(n)) out.iron = (out.iron ?? 0) + Math.round(R.ironPerMine * R.soilIronBuried * w)
  // 덩이쇠 묶음 — 지닌 장수가 맡은 고을은 철이 더 난다 (relics.ts · 유물은 우리 장수만 지니니 우리 고을만 본다)
  const ingot = n.owner === r.player ? relicSum(postHero(r, node), 'iron') : 0
  if (ingot > 0) out.iron = (out.iron ?? 0) + ingot
  if (isCoast(r, node)) {
    out.salt = Math.round(R.saltPerCoast * w * saltMul(r, node))
    if (season !== 'winter') out.grain = Math.round(n.hh * R.fishPerHH)
  }
  if (isWoody(r, node)) out.wood = Math.round(R.woodPerNode * w * woodMul(r, node))
  if (n.tags.includes('pasture')) out.horse = Math.round(R.horsePerPasture * w)
  // 들판에 연 말 목장 — 너른벌의 몫만큼 (works.ts · 위원회 11-04 림월드)
  else if (lvOf(n, 'ranch') > 0) out.horse = Math.round(R.horsePerPasture * w * R.ranchPlainShare)
  // 일터 — 그 고을 특산 곱 (works.ts · 소금밭·쇠부리터·목수 마을·말 목장)
  for (const g of ['salt', 'iron', 'wood', 'horse'] as const) if (out[g] !== undefined) out[g] = Math.round(out[g]! * workMulAt(r, node, g))
  // 큰 쇠부리 가마 — 그 공사를 쥔 나라는 모든 고을의 쇠가 더 난다 (wonders.ts)
  if (out.iron !== undefined && out.iron > 0) out.iron = Math.round(out.iron * wonderIronMul(r, n.owner) * ironYearMul(r, n.owner))
  return out
}

/**
 * 고을 하나의 다음 가을걷이 짐작 — 봄에 심은 만큼(여름이 끝날 때 거둔다). 가을·겨울엔 다음 봄에 심을 집으로 짐작한다.
 * 난세 단계·그해 사건·제사는 빼고 (화면의 "약")
 */
export function nodeHarvest(r: Realm, node: string): number {
  const n = r.nodes[node]
  if (n === undefined || n.owner === null || n.kind === 'sodo') return 0
  const season = seasonOf(r)
  const sown = season === 'autumn' || season === 'winter' ? n.hh : n.sown
  return Math.round(sown * P.realm.harvestPerHH * fieldMul(r, node))
}

/** 제 땅 밖에 나가 있는 군사 — 길 위이거나 남의 땅에 머문다 (절인 양식이 든다) */
export function awayMen(r: Realm, faction: string): number {
  let n = 0
  for (const a of Object.values(r.armies)) {
    if (a.faction !== faction) continue
    if (a.march !== null || r.nodes[a.at]?.owner !== faction) n += menIn(a.mix)
  }
  return n
}

/** 밖에 나간 군사의 소금 — 이만큼 있으면 군량이 늘지 않는다 */
export function awaySalt(r: Realm, faction: string): number {
  return Math.ceil(awayMen(r, faction) * P.realm.saltPerAway * cutMul(P.realm.workJeotgalSalt2, bestWorkLv(r, faction, 'jeotgal'))) // 젓갈 창고 (works.ts)
}

/** 장정 (SYSTEMS §4-6 · FLOW §2) — 그 고을 가호에 비례. 산성은 사람은 적어도 성이 높다 */
export function militiaMen(r: Realm, node: string): number {
  const R = P.realm
  const n = r.nodes[node]
  if (n === undefined || n.owner === null || n.kind === 'sodo') return 0
  // 매수당한 고을 — 장정이 서지 않는다 (plots.ts bribe)
  const bribed = r.watch[node]?.bribedUntil
  if (bribed !== undefined && bribed >= r.season) return 0
  // 그 나라의 국읍이면 다 나와 막는다 (판이 끝나는 자리)
  const capital = r.factions[n.owner]?.capital === n.id
  // 뱃길(땅) — 포구 나라의 포구는 사내들이 바다에 나가 장정이 적다 (data/customs.ts)
  const sea = n.kind === 'port' && hasCustom(r, n.owner, 'landPort') ? R.landPortMilitia : 1
  return Math.round(n.hh * R.militiaPerHH * (n.kind === 'fort' ? R.militiaFortMul : 1) * (capital ? R.militiaCapitalMul : 1) * militiaMul(r, node) * sea)
}

/** 그 병종의 채비 곡식 몫 — 돌팔매병은 돌과 끈뿐이라 싸다 (slingerGrain) */
export const unitGrain = (unit?: UnitKind): number => (unit === 'slinger' ? P.realm.slingerGrain : 1)

export function draftCost(n: number, mul = 1): { grain: number } {
  return { grain: Math.ceil(n * P.realm.draftGrain * mul) }
}

/**
 * 이번 계절에 이미 쓴 한도 — 징병·개척·이주·배치의 「한 계절 몫」 장부 (TIME-TABLE §1-G).
 * 달 시계면 석 달이 한 장부라 몫을 나눠 써도 넘지 않는다. 옛 판은 그 턴만 (한 턴이 곧 한 계절).
 */
export function spentThisSeason(r: Realm, x: { readonly season: number; readonly n: number } | undefined): number {
  return x !== undefined && seasonIdx(r, x.season) === seasonIdx(r) ? x.n : 0
}

/**
 * 이번 계절 몫 가운데 지금까지 열린 몫 — 달 시계면 달마다 1/3씩 차오른다 (첫 달 1/3 · 둘째 달 2/3 · 끝 달 다).
 * 첫 달에 한 계절 몫을 다 쓰면 남은 두 달은 할 일이 없었다 (loop 리뷰 · 「한 달만 더」). 옛 판은 늘 다
 */
export function shareOpen(r: Realm): number {
  if (!monthly(r) || P.realm.monthShareStep < 1) return 1
  const k = perSeason(r)
  return ((((r.season % k) + k) % k) + 1) / k
}

/** 징병 한도의 세 몫 — 한도(draftLimit)와 까닭(draftWhy · draftBlock)이 같은 셈을 쓴다 */
function draftParts(r: Realm, faction: string, node: string, unit?: UnitKind): { sent: number; back: number; per: number; men: number; capShare: number; cap: number; grain: number } {
  const R = P.realm
  const n = r.nodes[node]!
  const sent = spentThisSeason(r, n.drafted)
  const back = sent > 0 ? n.drafted!.hh : 0 // 뽑느라 빠진 가호
  const per = Math.floor((n.hh + back) * R.draftPerSeason * shareOpen(r) * workMulAt(r, node, 'draft')) - sent // 장정 마을 (works.ts)
  const men = menOf(r, faction)
  const capShare = R.draftCap + draftCapBonus(r, faction) + aiCapBonus(r, faction) - (hasCustom(r, faction, 'dalcheon') ? R.dalcheonCap : 0)
  const cap = Math.floor(capShare * (hhOf(r, faction) + men)) - men
  // 채비 곡식 — 덩이쇠(변한)는 모자란 몫을 쇠로 낸다
  const grain = (R.draftGrain > 0 ? Math.floor(stockOf(r, faction).grain / (R.draftGrain * unitGrain(unit))) : Infinity) + (unit === 'slinger' ? 0 : deongiMen(r, faction))
  return { sent, back, per, men, capShare, cap, grain }
}

/**
 * 이 고을에서 이번 계절에 뽑을 수 있는 수 — 셋 가운데 작은 것:
 * 고을 가호의 draftPerSeason · 나라 상한(가호+군사의 draftCap)까지 남은 몫 · 창고가 대는 채비
 */
export function draftLimit(r: Realm, faction: string, node: string, unit?: UnitKind): number {
  const R = P.realm
  const n = r.nodes[node]
  if (n === undefined || n.owner !== faction || n.kind === 'sodo') return 0
  // 달천 철광 — 쇠돌 캐는 일손은 뽑지 않는다 · 달벌 흙성 — 쌓는 계절엔 그 고을에서 못 뽑는다 (data/customs.ts)
  if (n.kind === 'ironMine' && hasCustom(r, faction, 'dalcheon')) return 0
  if ((r.builds ?? []).some((b) => b.node === node && b.what === 'earthwall')) return 0
  // 한 계절 몫 — 달 시계면 석 달이 한 장부: 이번 계절에 이미 뽑은 만큼 빼고, 계절 처음의 가호로 센다 (옛 판은 장부가 없다)
  // 건물이 여는 병종 — 그 건물이 이 고을에 서 있어야 뽑는다 (unitNeeds)
  if (unit !== undefined && unitLock(r, node, unit) !== null) return 0
  const { sent, back, per, cap, grain } = draftParts(r, faction, node, unit)
  // 배와 말 — 수군은 나무로 배를 짓고, 기병은 말이 있어야 한다 · 쇠뇌는 틀과 쇠가 있어야 한다
  const s = stockOf(r, faction)
  const need = draftNeeds(unit ?? 'spear', 1, r, faction)
  const goods = unit === 'boat' && need.wood > 0 ? Math.floor(goodOf(s, 'wood') / (R.boatWood * boatWoodMul(r, faction)))
    : unit === 'horse' && R.horsePerRider > 0 ? Math.floor(goodOf(s, 'horse') / R.horsePerRider)
      : unit === 'crossbow' ? Math.min(sonoeRoom(r, faction), R.sonoeIron > 0 ? Math.floor(s.iron / R.sonoeIron) : Infinity)
        : unit === 'pike' && R.pikeWood > 0 ? Math.floor(goodOf(s, 'wood') / R.pikeWood)
          : unit === 'axe' ? axeRoom(r, faction)
            : unit === 'scout' && R.scoutHorse > 0 ? Math.floor(goodOf(s, 'horse') / R.scoutHorse)
              : unit === 'firebow' && R.firebowWood > 0 ? Math.floor(goodOf(s, 'wood') / R.firebowWood) : Infinity
  // 투석기 — 한 대씩 (다루는 사람 engineCrew 명 묶음) · 대장간 단만큼 · 나무와 쇠가 든다
  if (unit === 'catapult') {
    const crew = catapultCrew()
    const made = Math.min(catapultRoom(r, faction), R.catapultWood > 0 ? Math.floor(goodOf(s, 'wood') / R.catapultWood) : Infinity, R.catapultIron > 0 ? Math.floor(s.iron / R.catapultIron) : Infinity)
    // 한 대는 한 묶음이라 달마다 차오르는 몫(shareOpen)을 기다리지 않고 그 계절 몫 전체에서 뗀다 (작은 고을도 계절 첫 달에 한 대를 만들 수 있게)
    const perSeasonAll = Math.floor((n.hh + back) * R.draftPerSeason * workMulAt(r, node, 'draft')) - sent
    return Math.max(0, Math.min(Math.floor(Math.min(perSeasonAll, cap, grain) / crew), made)) * crew
  }
  return Math.max(0, Math.min(per, cap, grain, goods))
}

/**
 * 건물이 여는 병종 (형 12-23 「새 건물 지을 때 거기서 다른 유닛 뽑듯이 … 특수 유닛들도 그런 건물들 만들어질 때만」) ·
 * 그 건물이 **그 고을에** 서 있어야 뽑는다. 창·활·방패는 잠그지 않는다 (첫 판에 할 일이 없어진다).
 * 기병(말 목장의 말)·수군(나무)은 건물이 아니라 그 물건이 잠근다 (draftLimit 의 goods)
 */
export const UNIT_NEEDS: Readonly<Partial<Record<UnitKind, WorkWhat>>> = { catapult: 'smithy', pike: 'yard', axe: 'lumber', slinger: 'yard', scout: 'ranch', firebow: 'smithy' }

/** 그 병종을 여는 건물의 단 — 도끼병 목수 마을 2단 · 척후 말 목장 2단 · 불화살병 대장간 2단, 나머지는 서 있기만 하면 된다 */
export function unitNeedLv(unit: UnitKind): number {
  const R = P.realm
  const lv = unit === 'axe' ? R.axeLumberLv : unit === 'slinger' ? R.slingerYardLv : unit === 'scout' ? R.scoutRanchLv : unit === 'firebow' ? R.firebowSmithyLv : 1
  return Math.max(1, Math.round(lv))
}

/** 이 고을에서 이 병종을 잠근 건물 — 그 단까지 서 있으면(또는 잠그지 않는 병종이면) null */
export function unitLock(r: Realm, node: string, unit: UnitKind): WorkWhat | null {
  const w = UNIT_NEEDS[unit]
  if (w === undefined) return null
  return lvOf(r.nodes[node], w) >= unitNeedLv(unit) ? null : w
}

/** 건물이 여는 병종들 — 일터 칸이 「여는 병종」 그림을 단다 */
export function unitsOpenedBy(what: WorkWhat): UnitKind[] {
  return (Object.keys(UNIT_NEEDS) as UnitKind[]).filter((u) => UNIT_NEEDS[u] === what).sort()
}

/**
 * 창고의 나무와 쇠로 만들 수 있는 도끼 수. 덩이쇠(변한)는 징병값도 쇠로 내므로, 곡식이 모자라 쇠로 낼 몫까지 함께 셈한다
 * (따로 세면 쇠가 모자라 명령이 통째로 버려진다 · season.draftArmy)
 */
function axeRoom(r: Realm, faction: string): number {
  const R = P.realm
  const s = stockOf(r, faction)
  const fits = (n: number): boolean => {
    const need = draftNeeds('axe', n, r, faction)
    return need.wood <= goodOf(s, 'wood') && need.iron <= s.iron && draftPay(r, faction, n, need.iron).iron + need.iron <= s.iron
  }
  let n = Math.floor(Math.min(R.axeWood > 0 ? goodOf(s, 'wood') / R.axeWood : Infinity, R.axeIron > 0 ? s.iron / R.axeIron : Infinity))
  if (!Number.isFinite(n) || n <= 0 || fits(n)) return n
  let lo = 0
  while (lo < n) { const mid = Math.ceil((lo + n) / 2); if (fits(mid)) lo = mid; else n = mid - 1 }
  return lo
}

export { catapultCrew } // 투석기 한 대를 다루는 사람 — 셈은 battle.ts 한 곳 (catapultCrew · catapultsIn)

/** 나라가 더 둘 수 있는 투석기 수 — 대장간 단의 합 × catapultPerSmithy − 이미 있는 것 */
export function catapultRoom(r: Realm, faction: string): number {
  let lv = 0
  for (const n of Object.values(r.nodes)) if (n.owner === faction) for (const s of sitesOf(n)) if (s.what === 'smithy') lv += s.lv
  let have = 0
  for (const a of Object.values(r.armies)) if (a.faction === faction) have += catapultsIn(a.mix) // 내림 — 싸움의 enginesOf 와 같은 셈 (올림이던 때는 38명이 「0대인데 자리는 찬」 투석기였다)
  return Math.max(0, Math.round(lv * P.realm.catapultPerSmithy) - have)
}

/** 징병 한도를 막는 것 — 넷 가운데 가장 작은 것 (화면이 「최대 n」 곁에 그림으로 · 위원회 11-04 UX ⑫ · 「장정 40」인데 「최대 5」라 버그로 읽혔다) */
export function draftWhy(r: Realm, faction: string, node: string, unit?: UnitKind): 'season' | 'cap' | 'grain' | 'goods' {
  const lim = draftLimit(r, faction, node, unit)
  // 병종 탓(말·나무·쇠)이면 그것 — 창병으로 셈한 한도보다 작다
  if (unit !== undefined && unit !== 'spear' && lim < draftLimit(r, faction, node)) return 'goods'
  if (r.nodes[node] === undefined) return 'season'
  const { cap, grain } = draftParts(r, faction, node, unit)
  if (lim >= grain) return 'grain'
  if (lim >= cap) return 'cap'
  return 'season'
}

/**
 * 더 못 뽑는 까닭과 그 숫자 (판의 수 그대로 · 화면이 키운다) · 뽑을 수 있으면 null. queued = 이번 달 이 고을에서 이미 뽑기로 한 수.
 *  - cap    나라가 먹일 군사가 다 찼다: 지금 군사 men · 한도 max · 다시 뽑으려면 더 있어야 할 집 homes
 *  - grain  채비 곡식이 모자란다: 있는 것 have · 군사 lot 명에 드는 것 need
 *  - season 이 고을의 이번 달 몫 n 을 다 썼다 (0 이면 집이 적어 나올 장정이 없다)
 *  - wall · mine  흙성을 쌓는 중 · 달천 철광의 일손
 */
export type DraftBlock =
  | { readonly why: 'cap'; readonly men: number; readonly max: number; readonly homes: number }
  | { readonly why: 'grain'; readonly have: number; readonly lot: number; readonly need: number }
  | { readonly why: 'season'; readonly n: number }
  | { readonly why: 'wall' } | { readonly why: 'mine' }
export function draftBlock(r: Realm, faction: string, node: string, queued = 0): DraftBlock | null {
  const R = P.realm
  const n = r.nodes[node]
  if (n === undefined || n.owner !== faction || n.kind === 'sodo') return null
  if (draftLimit(r, faction, node) - queued > 0) return null
  if (n.kind === 'ironMine' && hasCustom(r, faction, 'dalcheon')) return { why: 'mine' }
  if ((r.builds ?? []).some((b) => b.node === node && b.what === 'earthwall')) return { why: 'wall' }
  const { sent, per, men, capShare, cap, grain } = draftParts(r, faction, node)
  const least = Math.min(per, cap, grain)
  if (cap <= least) {
    const max = Math.max(0, cap + men)
    return { why: 'cap', men: men + queued, max, homes: capShare > 0 ? Math.max(1, Math.ceil((men + queued + 1) / capShare - men - hhOf(r, faction))) : 1 }
  }
  if (grain <= least) {
    const lot = Math.max(1, Math.round(R.draftMinLot))
    return { why: 'grain', have: Math.floor(stockOf(r, faction).grain), lot, need: draftCost(queued + lot).grain }
  }
  return { why: 'season', n: per + sent }
}

/** 덩이쇠(변한) — 곡식이 모자랄 때 창고의 쇠로 더 뽑을 수 있는 사람 (쇠를 돈처럼). 덩이쇠가 없으면 0 */
export function deongiMen(r: Realm, faction: string): number {
  if (!hasCustom(r, faction, 'deongisoe') || P.realm.deongiIron <= 0) return 0
  return Math.floor(Math.max(0, stockOf(r, faction).iron) / P.realm.deongiIron)
}

/**
 * n 명을 뽑는 채비 값 (화면과 판정 season.draftArmy 가 같은 셈). 덩이쇠(변한)면 쇠가 돈이다:
 *   ① 늘 징병값의 deongiShare 몫은 쇠로 낸다 (쇠가 있는 만큼)
 *   ② 나머지는 곡식으로, 곡식이 모자라면 그 몫도 쇠로
 * 돌팔매병은 쇠가 안 든다 — 늘 곡식으로만 (unitGrain)
 */
export function draftPay(r: Realm, faction: string, n: number, ironHeld = 0, unit?: UnitKind): { grain: number; iron: number } {
  if (unit === 'slinger' || !hasCustom(r, faction, 'deongisoe') || P.realm.draftGrain <= 0 || P.realm.deongiIron <= 0) return { grain: draftCost(n, unitGrain(unit)).grain, iron: 0 }
  const s = stockOf(r, faction)
  const split = deongiSplit(Math.max(0, s.grain), Math.max(0, s.iron - ironHeld), n)
  return { grain: draftCost(split.grainMen).grain, iron: Math.ceil(split.ironMen * P.realm.deongiIron) }
}

/** 덩이쇠의 나눔 — 곡식 grain · 쇠 iron 이 있을 때 n 명 가운데 몇을 쇠로, 몇을 곡식으로 내나 (AI 의 셈과 판정이 같은 함수) */
export function deongiSplit(grain: number, iron: number, n: number): { grainMen: number; ironMen: number } {
  const R = P.realm
  const ironCan = Math.floor(iron / R.deongiIron)
  const share = Math.min(Math.ceil(n * R.deongiShare), ironCan)
  const grainMen = Math.min(n - share, Math.floor(grain / R.draftGrain))
  return { grainMen, ironMen: n - grainMen }
}

/** 뱃길(땅) — 포구 나라는 수군의 배 나무가 덜 든다 */
function boatWoodMul(r: Realm, faction: string | undefined): number {
  return faction !== undefined && r !== undefined && hasCustom(r, faction, 'landPort') ? P.realm.landPortBoat : 1
}

/** 쇠뇌(골벌) — 쇠뇌 틀 수. 쇠뇌가 없는 나라는 0 */
export function framesOf(r: Realm, faction: string): number {
  if (!hasCustom(r, faction, 'sonoe')) return 0
  return r.frames?.[faction] ?? P.realm.sonoeFrames
}

/** 쇠뇌 — 판 위에 더 세울 수 있는 쇠뇌병 (틀 × 한 틀 사람 − 이미 선 쇠뇌병) */
export function sonoeRoom(r: Realm, faction: string): number {
  const cap = framesOf(r, faction) * P.realm.sonoePerFrame
  if (cap <= 0) return 0
  let have = 0
  for (const a of Object.values(r.armies)) if (a.faction === faction) have += a.mix.crossbow ?? 0
  return Math.max(0, cap - have)
}

/** 그 병종 n 명을 뽑는 데 곡식 말고 드는 것 — 수군은 나무(배), 기병은 말, 쇠뇌는 쇠 (`r`·`faction` 을 주면 그 나라 풍습까지) */
export function draftNeeds(unit: UnitKind, n: number, r?: Realm, faction?: string): { wood: number; horse: number; iron: number } {
  const R = P.realm
  const wood = unit === 'boat' ? Math.ceil(n * R.boatWood * (r !== undefined ? boatWoodMul(r, faction) : 1)) : unit === 'pike' ? Math.ceil(n * R.pikeWood) : unit === 'axe' ? Math.ceil(n * R.axeWood) : unit === 'firebow' ? Math.ceil(n * R.firebowWood) : 0
  if (unit === 'catapult') { const made = Math.ceil(n / catapultCrew()); return { wood: Math.ceil(made * R.catapultWood), horse: 0, iron: Math.ceil(made * R.catapultIron) } }
  return { wood, horse: unit === 'horse' ? Math.ceil(n * R.horsePerRider) : unit === 'scout' ? Math.ceil(n * R.scoutHorse) : 0, iron: unit === 'crossbow' ? Math.ceil(n * R.sonoeIron) : unit === 'axe' ? Math.ceil(n * R.axeIron) : 0 }
}

export function settleCost(n: number): { grain: number; wood: number } {
  return { grain: Math.ceil(n * P.realm.settleGrain), wood: Math.ceil(n * P.realm.settleWood) }
}

// ───────── 짓기 (나무의 쓰임)

/** 목책·해자의 값 */
export function buildCost(what: BuildWhat, r?: Realm, faction?: string): { wood: number; grain: number } {
  const R = P.realm
  const c = what === 'palisade' ? { wood: R.buildPalisadeWood, grain: R.buildPalisadeGrain }
    : what === 'earthwall' ? { wood: R.buildEarthWood, grain: R.buildEarthGrain } : { wood: R.buildMoatWood, grain: R.buildMoatGrain }
  // 고갯목(땅) — 고갯마루 나라는 목책·해자를 반값에 두른다 (흙성은 그대로)
  if (r !== undefined && faction !== undefined && what !== 'earthwall' && hasCustom(r, faction, 'landHigh')) return { wood: Math.round(c.wood * R.landHighBuild), grain: Math.round(c.grain * R.landHighBuild) }
  return c
}

/** 흙성을 쌓을 수 있는 고을인가 — 달벌 흙성(다벌)을 가진 나라의 도읍만, 목책이 먼저 (data/customs.ts) */
function earthOk(r: Realm, n: RNode): boolean {
  return n.owner !== null && r.factions[n.owner]?.capital === n.id && hasCustom(r, n.owner, 'dalbeol')
}

/** 여기에 지금 지을 수 있나 — 제 고을 · 아직 없는 것 · 해자는 목책이 먼저 · 짓는 중이 아니다 · 창고가 댄다 */
export function canBuild(r: Realm, faction: string, node: string, what: BuildWhat): boolean {
  const n = r.nodes[node]
  if (n === undefined || n.owner !== faction || n.kind === 'sodo' || (n.kind === 'wild' && n.hh <= 0)) return false
  if (n.tags.includes(what)) return false
  if ((what === 'moat' || what === 'earthwall') && !n.tags.includes('palisade')) return false
  if (what === 'earthwall' && !earthOk(r, n)) return false
  if ((r.builds ?? []).some((b) => b.node === node)) return false
  const c = buildCost(what, r, faction)
  const s = stockOf(r, faction)
  return goodOf(s, 'wood') >= c.wood && s.grain >= c.grain
}

/** 지을 수 있는 것 — 목책이 없으면 목책, 있으면 해자 */
export function nextBuild(r: Realm, node: string): BuildWhat | null {
  const n = r.nodes[node]
  if (n === undefined) return null
  if (!n.tags.includes('palisade')) return 'palisade'
  // 다벌의 도읍은 해자보다 흙성이 먼저 (달벌 흙성)
  if (!n.tags.includes('earthwall') && earthOk(r, n)) return 'earthwall'
  if (!n.tags.includes('moat')) return 'moat'
  return null
}

/** 1 — 짓기를 시작한다. 이 계절 끝에 선다 (stepBuilds) */
export function applyBuild(r: Realm, o: Extract<Order, { kind: 'build' }>, lines: ReportLine[]): void {
  if (!canBuild(r, o.faction, o.node, o.what)) return
  const c = buildCost(o.what, r, o.faction)
  if (o.what !== 'earthwall' && hasCustom(r, o.faction, 'landHigh')) noteOnce(r, lines, o.faction, 'landHigh', { node: o.node, n: 0, m: 1 })
  addGood(r, o.faction, 'wood', -c.wood)
  stockOf(r, o.faction).grain -= c.grain
  ;(r.builds ??= []).push({ faction: o.faction, node: o.node, what: o.what, done: r.season + seasons(r, 1) - 1 }) // 한 계절 걸린다
  lines.push({ kind: 'build', faction: o.faction, node: o.node, what: o.what, done: false })
}

/** 9 — 다 지은 것이 선다. 그 사이 고을을 잃었으면 무너진다 */
export function stepBuilds(r: Realm, lines: ReportLine[]): void {
  const keep: NonNullable<Realm['builds']> = []
  for (const b of r.builds ?? []) {
    if (b.done > r.season) {
      keep.push(b)
      continue
    }
    const n = r.nodes[b.node]
    if (n === undefined || n.owner !== b.faction || n.tags.includes(b.what)) continue
    r.nodes[b.node] = { ...n, tags: [...n.tags, b.what] }
    lines.push({ kind: 'build', faction: b.faction, node: b.node, what: b.what, done: true })
    if (b.what === 'earthwall') noteCustom(r, lines, b.faction, 'dalbeol', { node: b.node })
  }
  r.builds = keep
}

/** 터 닦기를 시작한다 — 값을 치르고 workClearTurns 턴 뒤 터가 하나 는다 (works.ts) */
export function applyClearLot(r: Realm, o: Extract<Order, { kind: 'clearLot' }>, lines: ReportLine[]): void {
  if (!canClear(r, o.faction, o.node)) return
  const c = clearCost(r.nodes[o.node])
  stockOf(r, o.faction).grain -= c.grain
  addGood(r, o.faction, 'wood', -c.wood)
  ;(r.clears ??= []).push({ faction: o.faction, node: o.node, done: r.season + Math.max(1, Math.round(P.realm.workClearTurns)) - 1 })
  lines.push({ kind: 'clearLot', faction: o.faction, node: o.node, done: false })
}

/** 다 닦은 터가 열린다 — 그 사이 고을을 잃었으면 없던 일 */
export function stepClears(r: Realm, lines: ReportLine[]): void {
  const keep: NonNullable<Realm['clears']> = []
  for (const c of r.clears ?? []) {
    if (c.done > r.season) { keep.push(c); continue }
    const n = r.nodes[c.node]
    if (n === undefined || n.owner !== c.faction) continue
    r.nodes[c.node] = { ...n, lotsOpen: (n.lotsOpen ?? 0) + 1 }
    lines.push({ kind: 'clearLot', faction: c.faction, node: c.node, done: true })
  }
  r.clears = keep
}

/** 고을 일터 짓기를 시작한다 — 값을 치르고 workTurns 턴 뒤 선다 (works.ts · stepWorks) */
export function applyWork(r: Realm, o: Extract<Order, { kind: 'work' }>, lines: ReportLine[]): void {
  if (!canWork(r, o.faction, o.node, o.what, o.lot) || (r.works ?? []).some((w) => w.node === o.node)) return
  const lv = targetLv(r, o.node, o.what, o.lot)
  const lot = lotOf(r.nodes[o.node], o.what, o.lot)
  for (const [g, v] of Object.entries(workCost(o.what, lv)) as Array<[Good, number]>) {
    if (g === 'grain') stockOf(r, o.faction).grain -= v
    else addGood(r, o.faction, g, -v)
  }
  ;(r.works ??= []).push({ faction: o.faction, node: o.node, what: o.what, done: r.season + workTurnsOf(r, o.faction, lv, false, o.node) - 1, ...(lv > 1 ? { lv } : {}), lot, ...(lv === 1 && o.at !== undefined ? { at: o.at } : {}) })
  lines.push({ kind: 'work', faction: o.faction, node: o.node, what: o.what, done: false, ...(lv > 1 ? { lv } : {}) })
}

/** 다 지은 일터가 선다 (올린 것은 단이 오른다) — 그 사이 고을을 잃었거나 일터가 바뀌었으면 무너진다 */
export function stepWorks(r: Realm, lines: ReportLine[]): void {
  const keep: NonNullable<Realm['works']> = []
  for (const w of r.works ?? []) {
    if (w.done > r.season) { keep.push(w); continue }
    const n = r.nodes[w.node]
    const lv = w.lv ?? 1
    if (n === undefined || n.owner !== w.faction) continue
    // 터마다 일터 — 그 터가 바로 아랫단이어야 오르고, 새로 세우려면 빈 터가 있어야 한다
    const sites = sitesOf(n)
    const i = lv === 1 ? sites.length : lotOf(n, w.what, w.lot)
    if (lv === 1 ? sites.length >= lotCap(n) : sites[i]?.what !== w.what || sites[i]?.lv !== lv - 1) continue
    r.nodes[w.node] = withSite(n, i, w.what, lv, w.at)
    lines.push({ kind: 'work', faction: w.faction, node: w.node, what: w.what, done: true, ...(lv > 1 ? { lv } : {}) })
  }
  r.works = keep
}

function openConnection(r: Realm, from: string, to: string): boolean {
  return Object.values(r.edges).some(ed => ((ed.a === from && ed.b === to) || (ed.a === to && ed.b === from)) && blockedWhy(ed, r) === null)
}

/**
 * 개척 (FLOW §2) — `from` 에서 빈땅 `to` 로 이번 계절에 보낼 수 있는 가호 수. 안 되면 0.
 * 셋 가운데 작은 것: from 가호의 settleShare · to 에 남은 품(room − hh) · 창고가 대는 곡식.
 * 길로 맞닿고 그 길이 이번 계절에 열려 있어야 하고, to 는 아무도 안 쥐었거나 제 땅이며 남의 군대가 머물지 않아야 한다.
 */
/**
 * 새 마을을 여는 값 — 개척단을 꾸리든(플레이어) 곁 빈땅에 바로 보내든(AI 개척) 한 번에 같은 덩이가 든다.
 * 이미 가진 고을이 많을수록 비싸다 (문명의 개척자 값처럼 · 형 11-03: "개척단을 꾸리는 데 비용이 매우 많이 들고")
 */
export function foundCost(r: Realm, faction: string, site = false): { grain: number; wood: number } {
  const R = P.realm
  const towns = Object.values(r.nodes).filter((n) => n.owner === faction && n.kind !== 'sodo').length
  // 주인 없는 철광·포구를 편입하면 siteAnnexMul 배 — 사람과 광산이 이미 있다 (형 11-05 · 싸게 쥐면 그 길로 철과 뱃길이 너무 빨랐다)
  // AI 나라는 제 배수(aiSiteAnnexMul)를 쓴다 (형 12-25 「플레이어 6배는 건드리지 마」) — 플레이어의 화면 값과 판정은 모두 이 함수 하나라 어긋나지 않는다
  const m = !site ? 1 : r.factions[faction]?.mind === 'player' ? R.siteAnnexMul : R.aiSiteAnnexMul
  return { grain: Math.round((R.foundGrain + R.foundGrainPerTown * towns) * m), wood: Math.round(R.foundWood * m) }
}

/** 새 마을 값을 치르고 남는 곡식·나무로 몇 가구를 더 보낼 수 있나 — 값도 못 치르면 0 */
function afterFound(r: Realm, faction: string, site = false): number {
  const R = P.realm
  const st = stockOf(r, faction)
  const c = foundCost(r, faction, site)
  const grain = st.grain - c.grain
  const wood = goodOf(st, 'wood') - c.wood
  if (grain < 0 || wood < 0) return 0
  return Math.min(R.settleGrain > 0 ? Math.floor(grain / R.settleGrain) : Infinity, R.settleWood > 0 ? Math.floor(wood / R.settleWood) : Infinity)
}

export function settleLimit(r: Realm, faction: string, from: string, to: string): number {
  const R = P.realm
  const a = r.nodes[from]
  const b = r.nodes[to]
  if (a === undefined || b === undefined || a.owner !== faction || a.kind === 'sodo') return 0
  // 빈땅 · 주인 없는 철광·포구(군대로는 못 쥔다 · 개척으로 편입 · 형 11-05)
  if ((b.kind !== 'wild' && !freeSite(b)) || (b.owner !== null && b.owner !== faction)) return 0
  if (!openConnection(r, from, to)) return 0
  if (Object.values(r.armies).some((x) => x.at === to && x.march === null && x.faction !== faction && !passable(r, faction, x.faction))) return 0
  const sent = spentThisSeason(r, a.settledOut) // 달 시계 — 이번 계절에 이미 떠나보낸 집
  const share = Math.floor((a.hh + sent) * R.settleShare * shareOpen(r)) - sent
  const room = Math.max(0, homeRoom(b) - b.hh)
  // 새 마을이면(아직 아무도 안 쥔 빈땅) 새 마을 값을 먼저 치르고 남는 것으로 — 이미 연 우리 마을에 더 보내는 건 가구 몫만
  const left = b.owner === null ? afterFound(r, faction, freeSite(b)) : Infinity
  const grain = Math.min(left, R.settleGrain > 0 ? Math.floor(stockOf(r, faction).grain / R.settleGrain) : Infinity)
  const wood = R.settleWood > 0 ? Math.floor(goodOf(stockOf(r, faction), 'wood') / R.settleWood) : Infinity
  return Math.max(0, Math.min(share, room, grain, wood))
}

// ───────── 이주 (형: "집 분배하는거 자동으로 분배하기 · 그게 디폴트이고 자동안하면 본인이 직접 이주 · 전방에 강제이주시키거나 수도에 집중")

/** 고을이 편히 품는 집 — 빈땅은 품(room), 그 밖은 고을 종류마다. 소도는 0 · 움집 마을이 서 있으면 그 몫만큼 더 (works.houseRoomShare) */
export function homeRoom(n: RNode): number {
  const base = baseRoom(n)
  const add = houseRoomShare(n)
  return add > 0 ? Math.round(base * (1 + add)) : base
}

/** 일터 없이 땅이 품는 집 */
function baseRoom(n: RNode): number {
  const R = P.realm
  switch (n.kind) {
    case 'wild': return n.room ?? 0
    case 'capital': return R.roomCapital
    case 'port': return R.roomPort
    case 'village': return R.roomVillage
    case 'ironMine': return R.roomIronMine
    case 'fort': return R.roomFort
    case 'sodo': return 0
  }
}

/** 붐빔 — 집 ÷ 품. 1 을 넘으면 붐빈다 (집이 덜 는다) */
export function crowdOf(n: RNode): number {
  const room = homeRoom(n)
  return room > 0 ? n.hh / room : 0
}

/** 적이 이 고을로 오고 있다 — 자동 분배는 여기로 안 보낸다 */
function threatened(r: Realm, node: string, faction: string): boolean {
  return Object.values(r.armies).some((a) => a.faction !== faction && a.march !== null && a.march.to === node)
}

/**
 * 억지 이주 길 — 제 땅만 밟고, 이번 계절 열린 길로 `from` 에서 `to` 까지 이어지나 (BFS · id 순서).
 * 소도는 누구의 땅도 아니지만 사람이 지나갈 수는 있다 — 소도 너머 고을로도 옮긴다 (머물 수는 없다)
 * (2026-10-21 형: "빈 곰골에 군대를 투입해 내땅으로만들었는데 가구 이동을 못하네" — 곰골은 가지산 소도로만 우리 땅과 이어졌다).
 * 이어지면 지나는 고을들, 아니면 null.
 */
export function migratePath(r: Realm, faction: string, from: string, to: string, anySeason = false): string[] | null {
  if (from === to) return null
  const prev = new Map<string, string>([[from, '']])
  const q = [from]
  const edges = Object.keys(r.edges).sort().map((id) => r.edges[id]!)
  while (q.length > 0) {
    const cur = q.shift()!
    if (cur === to) break
    for (const ed of edges) {
      const nx = ed.a === cur ? ed.b : ed.b === cur ? ed.a : null
      if (nx === null || prev.has(nx)) continue
      const n = r.nodes[nx]
      if (n === undefined || (n.kind === 'sodo' ? nx === to : n.owner !== faction)) continue
      if (!anySeason && blockedWhy(ed, r) !== null) continue
      prev.set(nx, cur)
      q.push(nx)
    }
  }
  if (!prev.has(to)) return null
  const path = [to]
  for (let c = prev.get(to)!; c !== ''; c = prev.get(c)!) path.unshift(c)
  return path
}

/** 억지 이주로 `from` 에서 이번 계절 보낼 수 있는 집 — 몫 · 곡식 · 이어진 길. 안 되면 0 */
export function migrateLimit(r: Realm, faction: string, from: string, to: string): number {
  const R = P.realm
  const a = r.nodes[from]
  const b = r.nodes[to]
  if (a === undefined || b === undefined || a.owner !== faction || b.owner !== faction || a.kind === 'sodo' || b.kind === 'sodo') return 0
  // 길로 맞닿은 이웃 고을끼리만 — 멀리 한 번에 옮기는 지름길이 개척단을 앞질렀다 (형 11-03: "이주시켜서 개척단보다 빠르게 인구 분배")
  if (!openConnection(r, from, to)) return 0
  // 한 계절 몫은 계절 처음의 집 기준 — 이미 내보낸 만큼 뺀다 (형: "최대로 해서 옮기기 적용했는데 왜 더 옮겨지는거임? 2개씩 계속 쌓임")
  const sent = spentThisSeason(r, a.movedOut)
  const share = Math.floor((a.hh + sent) * R.migrateShare * shareOpen(r)) - sent
  const grain = R.migrateGrain > 0 ? Math.floor(stockOf(r, faction).grain / R.migrateGrain) : Infinity
  return Math.max(0, Math.min(share, grain))
}

export function migrateCost(n: number): { grain: number } {
  return { grain: Math.ceil(n * P.realm.migrateGrain) }
}

/** 억지 이주 — 집을 옮기고 곡식을 내고, 두 고을은 한동안 집이 안 는다 (뿌리 뽑힌 사람들이 자리 잡는 동안) */
export function migrateHouses(r: Realm, o: Extract<Order, { kind: 'migrate' }>, lines: ReportLine[]): void {
  if (!Number.isInteger(o.n) || o.n < 1 || o.n > migrateLimit(r, o.faction, o.from, o.to)) return
  const a = r.nodes[o.from]!
  const b = r.nodes[o.to]!
  a.hh -= o.n
  b.hh += o.n
  a.movedOut = { season: r.season, n: spentThisSeason(r, a.movedOut) + o.n }
  stockOf(r, o.faction).grain -= migrateCost(o.n).grain
  const until = seasonEndTurn(r) + seasons(r, P.realm.migrateCalm) // 이 계절 끝과 그 뒤 migrateCalm 계절
  a.uprooted = Math.max(a.uprooted ?? -1, until)
  b.uprooted = Math.max(b.uprooted ?? -1, until)
  lines.push({ kind: 'migrate', faction: o.faction, from: o.from, to: o.to, n: o.n })
}

/** 백성 배치 — 이번 계절 옮길 수 있는 집 (나라 전체 가호 × placeShare · 곡식으로도 막힌다) */
export function placeLimit(r: Realm, faction: string): number {
  const R = P.realm
  const grain = R.migrateGrain > 0 ? Math.floor(stockOf(r, faction).grain / R.migrateGrain) : Infinity
  const spent = spentThisSeason(r, r.factions[faction]?.placed) // 달 시계 — 이번 계절에 이미 옮긴 집
  return Math.max(0, Math.min(Math.floor(hhOf(r, faction) * R.placeShare * shareOpen(r)) - spent, grain))
}

/** 백성 배치에 넣을 수 있는 고을 — 우리 고을(소도 아님) 가운데 도읍과 우리 땅으로 이어진 곳 · 사람이 사는 빈땅도 */
export function placeNodes(r: Realm, faction: string): string[] {
  const cap = r.factions[faction]?.capital
  return Object.values(r.nodes)
    .filter((n) => n.owner === faction && n.kind !== 'sodo' && (n.id === cap || (cap !== undefined && migratePath(r, faction, cap, n.id) !== null)))
    .filter((n) => n.kind !== 'wild' || n.hh > 0) // 사람 없는 빈땅은 개척단만 연다 (형 11-03)
    .map((n) => n.id).sort()
}

/**
 * 백성 배치 (사민) — 고을마다 더하고 빼는 몫. 합이 0 이어야 하고(모아 둔 백성이 남지 않게), 옮기는 집이 placeLimit 안,
 * 고을마다 남는 집은 1 이상 · 받는 고을은 품(homeRoom)까지(길 위에 오는 집까지 셈). 옮긴 만큼 곡식이 들고 손댄 고을은 한동안 집이 안 는다.
 * 떼는 고을은 바로 줄고, 받는 고을에는 길 위의 집(inbound)으로 쌓였다가 다음 계절부터 조금씩 닿는다 (stepInbound · 형 10-31).
 */
export function placeHouses(r: Realm, o: Extract<Order, { kind: 'place' }>, lines: ReportLine[]): void {
  const ok = new Set(placeNodes(r, o.faction))
  const ids = Object.keys(o.delta).sort()
  let sum = 0
  let moved = 0
  for (const id of ids) {
    const d = o.delta[id]!
    if (!Number.isInteger(d) || !ok.has(id)) return
    const n = r.nodes[id]!
    if (d < 0 && n.hh + d < 1) return
    if (d > 0 && n.hh + inboundOf(n, o.faction) + d > homeRoom(n)) return
    sum += d
    if (d > 0) moved += d
  }
  if (sum !== 0 || moved === 0 || moved > placeLimit(r, o.faction)) return
  const until = seasonEndTurn(r) + seasons(r, P.realm.migrateCalm) // 이 계절 끝과 그 뒤 migrateCalm 계절
  for (const id of ids) {
    const d = o.delta[id]!
    if (d === 0) continue
    const n = r.nodes[id]!
    if (d < 0) n.hh += d
    else n.inbound = { faction: o.faction, n: inboundOf(n, o.faction) + d }
    n.uprooted = Math.max(n.uprooted ?? -1, until)
  }
  stockOf(r, o.faction).grain -= migrateCost(moved).grain
  const fac = r.factions[o.faction]
  if (monthly(r) && fac !== undefined) fac.placed = { season: r.season, n: spentThisSeason(r, fac.placed) + moved } // 계절 한도 장부
  lines.push({ kind: 'place', faction: o.faction, n: moved, to: ids.filter((id) => o.delta[id]! > 0) })
}


/**
 * 곳간 열기 · 유민 부르기 (위원회 11-04 림월드 자리 ① · 형: "곡식이 쓸모없다 · 넣으면 불어나는 것") —
 * 곡식을 내면 난세를 떠도는 유민 몇 집이 길을 따라 걸어 들어와(inbound · stepInbound) 그 고을 백성이 된다.
 * 집이 늘면 일손(workMul) · 특산 · 징병 한도 · 이듬해 가을걷이가 함께 는다. 「어디에 부를까」가 곧 「무엇이 모자라나」다.
 * 고을마다 한 계절에 한 번 · 한 번에 품의 callRoomShare 까지 · 나라 집이 많을수록 비싸다 · 남의 군대가 머무는 고을·굶는 나라는 못 연다.
 */
export function callPrice(r: Realm, faction: string): number {
  const R = P.realm
  const all = Object.values(r.nodes).reduce((s, n) => s + (n.owner === faction ? n.hh : 0), 0)
  return R.callGrainPerHH * (1 + all / Math.max(1, R.callNationHH))
}

/** 이 고을에 이번에 부를 수 있는 집 — 안 되면 0 (까닭은 callWhy) */
export function callLimit(r: Realm, faction: string, node: string): number {
  return callWhy(r, faction, node) === null ? callRoom(r, faction, node) : 0
}

function callRoom(r: Realm, faction: string, node: string): number {
  const R = P.realm
  const n = r.nodes[node]
  if (n === undefined) return 0
  const room = homeRoom(n) - n.hh - inboundOf(n, faction)
  const once = Math.max(Math.round(R.callMin), Math.floor(homeRoom(n) * R.callRoomShare))
  const price = callPrice(r, faction)
  // 한 계절 군량은 남긴다 — 곳간을 다 비워 계절 끝에 굶지 않게 (sim-lens 11-04)
  const grain = price > 0 ? Math.floor(Math.max(0, stockOf(r, faction).grain - upkeepOf(r, faction, false)) / price) : Infinity
  return Math.max(0, Math.min(room, once, grain))
}

/** 못 여는 까닭 — 되면 null */
export function callWhy(r: Realm, faction: string, node: string): string | null {
  const n = r.nodes[node]
  if (n === undefined || n.owner !== faction || n.kind === 'sodo' || n.hh <= 0) return '우리 고을이 아닙니다'
  if (n.calledAt !== undefined && n.calledAt + seasons(r, 1) > r.season) return '이번 계절엔 이미 불렀습니다'
  if (Object.values(r.armies).some((a) => a.at === node && a.faction !== faction)) return '남의 군대가 머물러 백성이 오지 않습니다'
  if (stockOf(r, faction).grain < upkeepOf(r, faction, false)) return '곳간이 비어 백성을 먹일 수 없습니다'
  if (homeRoom(n) - n.hh - inboundOf(n, faction) <= 0) return '이 고을은 집이 꽉 찼습니다'
  if (callRoom(r, faction, node) <= 0) return '곡식이 모자랍니다'
  return null
}

export function callCost(r: Realm, faction: string, n: number): { grain: number } {
  return { grain: Math.ceil(n * callPrice(r, faction)) }
}

export function applyCall(r: Realm, o: Extract<Order, { kind: 'call' }>, lines: ReportLine[]): void {
  // 한도를 넘으면 한도까지만 — 앞선 명령이 곡식을 써서 줄었어도 조용히 사라지지 않게 (검토 11-04)
  if (!Number.isInteger(o.n) || o.n < 1) return
  const k = Math.min(o.n, callLimit(r, o.faction, o.node))
  if (k < 1) return
  const n = r.nodes[o.node]!
  const g = callCost(r, o.faction, k).grain
  stockOf(r, o.faction).grain -= g
  n.inbound = { faction: o.faction, n: inboundOf(n, o.faction) + k }
  n.calledAt = r.season
  lines.push({ kind: 'call', faction: o.faction, node: o.node, n: k, grain: g })
}
/** 이 고을로 오는 길 위의 집 — 그 나라 몫만 */
export function inboundOf(n: RNode, faction: string): number {
  return n.inbound !== undefined && n.inbound.faction === faction ? n.inbound.n : 0
}

/** 한 계절에 이 고을에 닿는 집 — 품의 몇 할, 바닥 placeRateMin */
export function inboundRate(n: RNode, c: ClockKind = {}): number {
  return Math.max(Math.ceil(P.realm.placeRateMin / perSeason(c)), Math.ceil((homeRoom(n) * P.realm.placeRateRoom) / perSeason(c)))
}

/**
 * 계절 처음 — 길 위의 백성이 조금씩 닿는다. 그 사이 고을을 잃었으면 남은 집은 그 나라 도읍으로 돌아가고,
 * 도읍도 없으면 흩어진다. 고을 id 차례 (결정론 A1)
 */
export function stepInbound(r: Realm): void {
  for (const id of Object.keys(r.nodes).sort()) {
    const n = r.nodes[id]!
    const ib = n.inbound
    if (ib === undefined) continue
    if (n.owner === ib.faction) {
      const k = Math.min(ib.n, inboundRate(n, r))
      n.hh += k
      if (ib.n - k > 0) n.inbound = { faction: ib.faction, n: ib.n - k }
      else delete n.inbound
      continue
    }
    const cap = r.factions[ib.faction]?.capital
    const home = cap !== undefined ? r.nodes[cap] : undefined
    if (home !== undefined && home.owner === ib.faction) home.hh += ib.n
    delete n.inbound
  }
}

/** 자동 분배 켜기·끄기 */
export function setMigrateAuto(r: Realm, o: Extract<Order, { kind: 'migrateAuto' }>): void {
  const f = r.factions[o.faction]
  if (f === undefined) return
  if (o.on) delete f.migrateOff
  else f.migrateOff = true
}

/** 이만큼 옮기면 두 고을 붐빔이 같다 — 보내는 고을 집 `a`·품 `ra`, 받는 고을 집 `b`·품 `rb` (자동 분배와 「집 보내기」의 알맞은 양) */
export function evenShare(a: number, b: number, ra: number, rb: number): number {
  return a - ((a + b) / (ra + rb)) * ra
}

/**
 * 이번 계절 저절로 옮겨 갈 집 — 붐비는(품을 넘긴) 제 고을에서 길로 맞닿은 한산한 제 고을로.
 * 받는 고을: 적이 안 오고 · 싸움이 안 났고 · 붐빔이 떠나는 고을보다 migrateAutoGap 넘게 낮다. 그 가운데 가장 한산한 곳 (같으면 id).
 * 양: 두 고을 붐빔을 같게 만드는 몫의 반과 migrateAutoShare 가운데 작은 것. 결정론 — 굴림이 없다.
 * 화면이 미리보기로, 엔진이 계절 끝에 같은 함수를 부른다.
 */
export function autoFlows(r: Realm, faction: string, fought: ReadonlySet<string> = new Set()): Array<{ from: string; to: string; n: number }> {
  const R = P.realm
  const fac = r.factions[faction]
  if (fac === undefined || fac.migrateOff === true) return []
  const mine = Object.values(r.nodes).filter((n) => n.owner === faction && n.kind !== 'sodo').sort((x, y) => (x.id < y.id ? -1 : 1))
  const hh = new Map(mine.map((n) => [n.id, n.hh]))
  const crowd = (id: string): number => {
    const room = homeRoom(r.nodes[id]!)
    return room > 0 ? hh.get(id)! / room : Infinity
  }
  const out: Array<{ from: string; to: string; n: number }> = []
  const edges = Object.keys(r.edges).sort().map((id) => r.edges[id]!)
  for (const src of mine) {
    if (src.hh <= 0 || crowd(src.id) <= 1) continue
    // 이번 계절 억지로 옮긴 고을은 저절로 다시 건드리지 않는다
    if ((src.uprooted ?? -1) >= r.season) continue
    let best: string | null = null
    for (const ed of edges) {
      const nx = ed.a === src.id ? ed.b : ed.b === src.id ? ed.a : null
      if (nx === null || !hh.has(nx) || blockedWhy(ed, r) !== null) continue
      if (homeRoom(r.nodes[nx]!) <= 0 || fought.has(nx) || threatened(r, nx, faction)) continue
      if ((r.nodes[nx]!.uprooted ?? -1) >= r.season) continue
      if (crowd(nx) > crowd(src.id) - R.migrateAutoGap) continue
      if (best === null || crowd(nx) < crowd(best) || (crowd(nx) === crowd(best) && nx < best)) best = nx
    }
    if (best === null) continue
    const ra = homeRoom(src)
    const rb = homeRoom(r.nodes[best]!)
    const a = hh.get(src.id)!
    const b = hh.get(best)!
    const even = evenShare(a, b, ra, rb)
    const n = Math.floor(Math.min(a * R.migrateAutoShare, even / 2))
    if (n < 1) continue
    hh.set(src.id, a - n)
    hh.set(best, b + n)
    out.push({ from: src.id, to: best, n })
  }
  return out
}

/** 9 — 계절 끝, 자동 분배를 켠 나라마다 붐비는 고을의 집이 한산한 고을로 옮겨 간다. 굶는 나라는 안 옮긴다 */
export function stepMigration(r: Realm, fought: ReadonlySet<string>, lines: ReportLine[]): void {
  const hungry = new Set(lines.filter((l): l is Extract<ReportLine, { kind: 'hunger' }> => l.kind === 'hunger').map((l) => l.faction))
  for (const f of Object.keys(r.factions).sort()) {
    if (hungry.has(f)) continue
    for (const fl of autoFlows(r, f, fought)) {
      r.nodes[fl.from]!.hh -= fl.n
      r.nodes[fl.to]!.hh += fl.n
      lines.push({ kind: 'migrate', faction: f, from: fl.from, to: fl.to, n: fl.n, auto: true })
    }
  }
}

/** 지금 개척할 수 있는 짝 — 빈땅 id, 떠나는 고을 id 순서 (결정론) */
/**
 * 개척에 집을 내보낼 고을의 기본값 — 도읍이 아닌, 그 빈땅과 길로 맞닿은 고을 가운데 가장 붐비는 곳 (자리 대비).
 * 도읍밖에 없으면 도읍. 보낼 데가 없으면 null.
 * (형: "골포 도읍에서 빼오는건지 몰랐는데 저런식으로 도읍을 default로 빼와도 되는거야?")
 */
export function settleSource(r: Realm, faction: string, to: string): string | null {
  const froms = settleTargets(r, faction).filter((t) => t.to === to).map((t) => t.from)
  if (froms.length === 0) return null
  const caps = new Set(Object.values(r.factions).map((f) => f.capital))
  const pool = froms.some((f) => !caps.has(f)) ? froms.filter((f) => !caps.has(f)) : froms
  return pool.slice().sort((a, b) => crowdOf(r.nodes[b]!) - crowdOf(r.nodes[a]!) || (a < b ? -1 : a > b ? 1 : 0))[0]!
}

export function settleTargets(r: Realm, faction: string): Array<{ from: string; to: string; edge: string }> {
  const out: Array<{ from: string; to: string; edge: string }> = []
  for (const id of Object.keys(r.edges).sort()) {
    const ed = r.edges[id]!
    for (const [from, to] of [[ed.a, ed.b], [ed.b, ed.a]] as const) {
      if (settleLimit(r, faction, from, to) > 0) out.push({ from, to, edge: ed.id })
    }
  }
  return out.sort((x, y) => (x.to < y.to ? -1 : x.to > y.to ? 1 : x.from < y.from ? -1 : x.from > y.from ? 1 : 0))
}

/**
 * 제사의 값 (형: "어느정도 이득이 있는 것엔 대가가 필요한데" — 2026-10-18) — 이득에 맞게:
 *   봄 — 올가을 거둘 것(지금 가호 × 수확)의 riteSpringShare 몫, 적어도 riteGrain. 큰 나라일수록 크게 바친다
 *   가을 — 곡식 riteAutumnGrain + 철기 제물 riteAutumnIron
 * `season` 을 안 주면 지금 계절. 봄·가을이 아니면 봄 값.
 */
export function riteCost(r: Realm, faction: string, season = seasonOf(r)): { grain: number; iron: number } {
  const R = P.realm
  // 소도 곁(땅) — 제사가 반값 (data/customs.ts)
  const half = hasCustom(r, faction, 'landSodo') ? R.landSodoRite : 1
  if (season === 'autumn') return { grain: Math.round(R.riteAutumnGrain * half), iron: Math.round(R.riteAutumnIron * half) }
  return { grain: Math.round(Math.max(R.riteGrain, Math.round(hhOf(r, faction) * R.harvestPerHH * R.riteSpringShare)) * half), iron: 0 }
}

/** 소도와 길로 맞닿은 고을 가운데 이 나라가 쥔 것 — id 순서 */
export function sodoNeighbors(r: Realm, faction: string): string[] {
  const out = new Set<string>()
  for (const ed of Object.values(r.edges)) {
    const a = r.nodes[ed.a]
    const b = r.nodes[ed.b]
    if (a?.kind === 'sodo' && b?.owner === faction) out.add(b.id)
    if (b?.kind === 'sodo' && a?.owner === faction) out.add(a.id)
  }
  return [...out].sort()
}

/**
 * 소도 제사 (「常以五月下種訖祭鬼神…十月農功畢亦復如之」) — 봄·가을에만, 소도와 길로 맞닿은 고을을 쥐고,
 * 곡식이 riteCost 이상이면. 봄 제사는 그해에 한 번만 (이미 지냈으면 안 된다).
 */
export function riteAllowed(r: Realm, faction: string): boolean {
  if (riteWhy(r, faction) !== null) return false
  const c = riteCost(r, faction)
  const s = stockOf(r, faction)
  return s.grain >= c.grain && s.iron >= c.iron
}

/** 곳간 말고 제사를 막는 것: 계절이 아니다 · 소도 곁 고을이 없다 · 이번에 이미 지냈다. 없으면 null (화면은 곳간을 「이번 달 고른 것까지 치른 몫」으로 따로 본다) */
export function riteWhy(r: Realm, faction: string): 'season' | 'near' | 'done' | null {
  const season = seasonOf(r)
  if (season !== 'spring' && season !== 'autumn') return 'season'
  if (r.factions[faction] === undefined || sodoNeighbors(r, faction).length === 0) return 'near'
  if (season === 'spring' && r.blessed?.[faction] === yearOf(r)) return 'done'
  // 달 시계 — 제사는 그 계절에 한 번 (석 달 내내 지낼 수 있으면 가을 사기가 세 번 오른다)
  return monthly(r) && r.riteSeason?.[faction] === seasonIdx(r) ? 'done' : null
}

/** 2 — 제사: 나라마다 첫 명령 하나만. 봄은 그해 수확에 축복, 가을은 모든 군대 사기 + */
export function resolveRites(r: Realm, orders: readonly Order[], lines: ReportLine[]): void {
  const R = P.realm
  const done = new Set<string>()
  const season = seasonOf(r)
  for (const o of orders) {
    if (o.kind !== 'rite' || done.has(o.faction)) continue
    const f = o.faction
    if (!riteAllowed(r, f)) continue
    done.add(f)
    const c = riteCost(r, f, season)
    stockOf(r, f).grain -= c.grain
    stockOf(r, f).iron -= c.iron
    if (monthly(r)) (r.riteSeason ??= {})[f] = seasonIdx(r)
    if (season === 'spring') (r.blessed ??= {})[f] = yearOf(r)
    else for (const a of Object.values(r.armies)) if (a.faction === f) a.morale = Math.min(R.moraleMax, a.morale + R.riteMorale * riteMul(r, f))
    lines.push({ kind: 'rite', faction: f, season: season === 'spring' ? 'spring' : 'autumn' })
    if (hasCustom(r, f, 'landSodo')) noteOnce(r, lines, f, 'landSodo', { n: 1 })
  }
}

/** 경계 강화 (형: "우리가 경계를 강화하거나" — 2026-10-18) — 곡식을 내고 그 고을의 경계를 올린다 */
export function guardCost(): { grain: number } {
  return { grain: P.realm.guardGrain }
}

/** 이 고을의 경계를 이번 계절에 강화할 수 있나 — 제 고을 · 이번 계절(달 시계면 그 석 달)에 아직 안 함 · 곡식이 있다 */
export function canGuard(r: Realm, faction: string, node: string): boolean {
  const n = r.nodes[node]
  if (n === undefined || n.owner !== faction || n.kind === 'sodo') return false
  // 한 계절에 한 번 — 달 시계면 석 달에 한 번 (riteSeason 처럼 계절 번호로 견준다 · 옛 판은 턴이 곧 계절이라 그대로)
  const g = r.watch[node]?.guarded
  if (g !== undefined && seasonIdx(r, g) === seasonIdx(r)) return false
  return stockOf(r, faction).grain >= guardCost().grain
}

/** 1 — 경계 강화. 규칙에 안 맞으면 아무 일도 없다 */
export function applyGuard(r: Realm, o: Extract<Order, { kind: 'guard' }>, lines: ReportLine[]): void {
  if (!canGuard(r, o.faction, o.node)) return
  const w = (r.watch[o.node] ??= { alert: 0, lull: 0 })
  w.alert = Math.min(P.realm.alertMax, w.alert + P.realm.guardAlert)
  w.lull = 0 // 방심도 걷힌다
  w.guarded = r.season
  // 지킬 길 — 그 고을로 드는 길에 열린 것만 (council.guardOptions)
  if (o.ap !== undefined && guardOptions(r, o.node).includes(o.ap)) w.path = o.ap
  else delete w.path
  stockOf(r, o.faction).grain -= guardCost().grain
  lines.push({ kind: 'guard', faction: o.faction, node: o.node })
}

// ───────── 철의 쓰임 (형: "철은 언제 어떻게 사용하는건지 모르겠네" — 2026-10-18)

/** 장비의 다음 단계 — 돌 → 청동 → 쇠날 → 온 쇠. 가죽은 청동 단계라 쇠날로, 온 쇠·고리칼 위는 없다 (kit.nextTier) */
export function nextEquip(e: Equip): Equip | null {
  return nextTier(e)
}

/** 그 단계로 올리는 데 한 사람당 드는 철 */
function ironPer(to: Equip): number {
  const R = P.realm
  return to === 'bronze' ? R.armIronBronze : to === 'ironTip' ? R.armIronTip : to === 'iron' ? R.armIronIron : Infinity
}

/** 그 단계로 올리는 채비 곡식 (한 사람당) — 단계가 높을수록 많이 든다 (형 12-26 「수천 명 철제 강화에 드는 것이 너무 적다」) */
function grainPer(to: Equip): number {
  const R = P.realm
  return to === 'bronze' ? R.armGrainBronze : to === 'ironTip' ? R.armGrainTip : to === 'iron' ? R.armGrainIron : 0
}

/** 군대를 한 번에 올릴 수 있는 단계 — 낮은 것부터 */
const RAISE_TO = ['bronze', 'ironTip', 'iron'] as const

/** 쇠 드는 값의 배 — 쇠 다루기(땅)와 대장간이 줄인다 */
function armCut(r: Realm, faction: string): number {
  return (hasCustom(r, faction, 'landIron') ? P.realm.landIronArm : 1) * cutMul(P.realm.workSmithyArm, bestWorkLv(r, faction, 'smithy'))
}

/**
 * 군대 전부를 `to` 단계까지 한 번에 올리는 값 (형 12-25 「철제강화 … 찾기 어려운데다가 이게 업그레이드야?」) — 거치는 단계마다의 철을 더한다(한 단계씩 올린 것과 같은 철 · 곡식은 한 번).
 * 제 고을에 쉬는 군대만. 이미 다 그 단계 위면 null.
 */
export function raiseCost(r: Realm, army: string, to: Equip): { iron: number; grain: number; to: Equip; n: number } | null {
  const a = r.armies[army]
  if (a === undefined || a.march !== null || r.nodes[a.at]?.owner !== a.faction || !(RAISE_TO as readonly Equip[]).includes(to)) return null
  let iron = 0
  let grain = 0
  let n = 0
  for (const x of belowTier(a, to)) {
    for (const t of RAISE_TO) if (TIERS.indexOf(t) > TIERS.indexOf(x.from) && TIERS.indexOf(t) <= TIERS.indexOf(to)) { iron += x.n * ironPer(t); grain += x.n * grainPer(t) }
    n += x.n
  }
  if (n <= 0) return null
  return { iron: Math.ceil(iron * armCut(r, a.faction)), grain: Math.ceil(grain), to, n }
}

/** 지금 창고로 올릴 수 있는 가장 높은 단계 — 없으면 null (군대 판의 단추 하나가 이것을 고른다) */
export function raiseBest(r: Realm, army: string, have: { iron: number; grain: number }): ReturnType<typeof raiseCost> {
  for (const to of [...RAISE_TO].reverse()) {
    const c = raiseCost(r, army, to)
    if (c !== null && c.iron <= have.iron && c.grain <= have.grain) return c
  }
  return null
}

/** 병종 하나를 올리는 몫 — 그 병종 가운데 가장 낮은 무장의 사람들이 한 단계 */
function kindStep(a: Army, kind: UnitKind): { from: Equip; to: Equip; n: number } | null {
  const from = lowestTier(a, kind)
  const to = from !== null ? nextTier(from) : null
  if (from === null || to === null) return null
  return { from, to, n: kitOf(a)[kind]?.[from] ?? 0 }
}

/**
 * 무장 올리기의 값 — 제 고을에 쉬는 군대만 (형: "창병 궁수 방패병 다르지 않나").
 *   unit 을 주면: 그 병종 가운데 가장 낮은 무장을 든 사람들만 한 단계. `n` 은 그 사람 수, `from`→`to`.
 *   unit 이 없으면: 병종마다 그렇게 (옛 단추). `to` 는 가장 낮은 무장이 오를 단계.
 * 철 = 사람 × 오를 단계의 철, 곡식 = 사람 × 오를 단계의 채비 곡식. 올릴 것이 없거나 행군 중이거나 남의 땅이면 null.
 * 창고가 모자라도 값은 낸다 (화면이 회색으로 보인다)
 */
export function armCost(r: Realm, army: string, unit?: UnitKind): { iron: number; grain: number; to: Equip; from: Equip; n: number; unit?: UnitKind } | null {
  const a = r.armies[army]
  if (a === undefined || a.march !== null || r.nodes[a.at]?.owner !== a.faction) return null
  const kinds = unit !== undefined ? [unit] : (Object.keys(a.mix) as UnitKind[]).filter((k) => (a.mix[k] ?? 0) > 0).sort()
  let iron = 0
  let grain = 0
  let n = 0
  let low: { from: Equip; to: Equip } | null = null
  for (const k of kinds) {
    const s = kindStep(a, k)
    if (s === null || s.n <= 0) continue
    iron += s.n * ironPer(s.to)
    grain += s.n * grainPer(s.to)
    n += s.n
    if (low === null || TIERS.indexOf(s.from) < TIERS.indexOf(low.from)) low = { from: s.from, to: s.to }
  }
  if (low === null || n <= 0) return null
  // 쇠 다루기(땅) · 대장간(works.ts) — 무장을 올리는 쇠가 덜 든다
  iron *= armCut(r, a.faction)
  const out = { iron: Math.ceil(iron), grain: Math.ceil(grain), to: low.to, from: low.from, n }
  return unit !== undefined ? { ...out, unit } : out
}

/** 1 — 무장 올리기. 규칙에 안 맞거나 창고가 모자라면 아무 일도 없다 */
export function applyArm(r: Realm, o: Extract<Order, { kind: 'arm' }>, lines: ReportLine[]): void {
  const a = r.armies[o.army]
  const c = o.to !== undefined ? raiseCost(r, o.army, o.to) : armCost(r, o.army, o.unit)
  if (a === undefined || c === null) return
  const s = stockOf(r, a.faction)
  if (s.iron < c.iron || s.grain < c.grain) return
  s.iron -= c.iron
  s.grain -= c.grain
  const was = gearMul(a)
  if (o.to !== undefined) raiseAll(a, o.to)
  else for (const k of o.unit !== undefined ? [o.unit] : (Object.keys(a.mix) as UnitKind[]).sort()) upgradeKind(a, k)
  lines.push({ kind: 'arm', faction: a.faction, army: a.id, equip: c.to, iron: c.iron, n: c.n, ...(o.to !== undefined ? { all: [was, gearMul(a)] as const } : o.unit !== undefined ? { unit: o.unit } : {}) })
  if (hasCustom(r, a.faction, 'landIron')) noteOnce(r, lines, a.faction, 'landIron', { node: a.at, n: c.iron })
}

/**
 * 쇠 들려 징병 — n 명을 그 나라 기본 장비보다 한 단계 위로 뽑는 데 드는 철. **뽑힌 그 사람들만** 그 단계를 든다.
 * 올릴 단계가 없으면 null. 값은 병종과 상관없이 단계로 정해진다 (unit 은 화면 말을 고르려고 받는다)
 */
export function draftIronCost(r: Realm, faction: string, n: number, _unit?: UnitKind): { iron: number; to: Equip } | null {
  const base = r.factions[faction]?.equip
  const to = base !== undefined ? nextTier(base) : null
  if (to === null || n <= 0) return null
  return { iron: Math.ceil(n * ironPer(to)), to }
}

// ───────── 집이 느는 길 (형: "집은 어떻게 늘리고")

/**
 * 이번 계절 끝에 그 고을 집이 몇 늘(줄)지와 까닭 — 화면의 고을 판이 쓴다. stepEconomy 와 같은 셈의 짐작이다
 * (싸움이 날지는 모르므로 넣지 않는다 — 대신 다가오는 적이 보이면 'threat').
 * 까닭 열쇠: fed(먹고 평화) · hunger(곡식이 바닥) · post(내정 장수가 맡았다) · settle(새 마을이 빨리 큰다) · full(품이 찼다) · threat(적이 온다)
 */
export function hhGrowth(r: Realm, node: string): { per: number; why: string[] } {
  const R = P.realm
  const n = r.nodes[node]
  if (n === undefined || n.owner === null || n.kind === 'sodo') return { per: 0, why: [] }
  const f = n.owner
  const season = seasonOf(r)
  // 굶나 — 이번 계절 끝의 가을걷이(여름이 끝날 때)를 더하고 군량을 뺀다
  let grain = stockOf(r, f).grain
  if (season === 'summer') {
    for (const x of Object.values(r.nodes)) if (x.owner === f) grain += x.sown * R.harvestPerHH * fieldMul(r, x.id)
  }
  const why: string[] = []
  const threat = Object.values(r.armies).some((a) => a.faction !== f && a.march !== null && a.march.to === node)
  if (threat) why.push('threat')
  if (grain < upkeepOf(r, f, season === 'winter')) return { per: -Math.round(n.hh * R.hhHunger), why: [...why, 'hunger'] }
  if ((n.uprooted ?? -1) >= r.season) return { per: 0, why: [...why, 'uprooted'] }
  const crowded = n.kind !== 'wild' && crowdOf(n) > 1
  const g = growMul(r, node) * taxGrow(n) * (crowded ? R.crowdGrowMul : 1)
  if (growMul(r, node) > 1) why.push('post')
  if (n.tax !== undefined) why.push(n.tax === 0 ? 'taxLight' : 'taxHeavy')
  if (crowded) why.push('crowded')
  if (n.kind === 'wild') {
    const room = homeRoom(n) // 품 (움집 마을이 서면 더)
    if (n.hh <= 0) return { per: 0, why }
    if (n.hh >= room) return { per: 0, why: [...why, 'full'] }
    const next = Math.min(room, Math.max(n.hh + 1, Math.round(n.hh * (1 + R.settleGrow * g))))
    return { per: next - n.hh, why: [...why, 'settle'] }
  }
  return { per: Math.round(n.hh * (1 + R.hhGrowth * g)) - n.hh, why: [...why, 'fed'] }
}

/** 국경 안에서 군량을 실어 나를 수 있는 길. 닫힌 나루와 고갯길은 끊긴다 (open 이면 열린 셈). */
export function supplyNetwork(r: Realm, faction: string, open = false): Set<string> {
  const capital = r.factions[faction]?.capital
  if (capital === undefined || r.nodes[capital]?.owner !== faction) return new Set()
  const links = new Map<string, string[]>()
  for (const ed of Object.values(r.edges)) {
    if (r.nodes[ed.a]?.owner !== faction || r.nodes[ed.b]?.owner !== faction || (!open && blockedWhy(ed, r) !== null)) continue
    links.set(ed.a, [...(links.get(ed.a) ?? []), ed.b])
    links.set(ed.b, [...(links.get(ed.b) ?? []), ed.a])
  }
  const connected = new Set([capital])
  for (const n of connected) for (const next of links.get(n) ?? []) connected.add(next)
  return connected
}

export function isolatedGarrison(r: Realm, a: Army, connected = supplyNetwork(r, a.faction)): RNode | undefined {
  const n = r.nodes[a.at]
  return a.march === null && n?.owner === a.faction && !connected.has(n.id) ? n : undefined
}

/** 이 계절에 도읍 곳간에서 군대를 먹이는 데 드는 곡식 */

export function upkeepOf(r: Realm, faction: string, winter: boolean, connected = supplyNetwork(r, faction)): number {
  if (monthly(r)) return monthSupplyDraw(r, faction) * perSeason(r)
  // 제 땅 밖에 나간 군사는 더 먹는다 — 절인 양식(소금)이 있으면 그대로
  const away = (goodOf(stockOf(r, faction), 'salt') >= awaySalt(r, faction) ? 0 : awayMen(r, faction) * (P.realm.awayRation - 1))
    // 책화(동예) — 남의 땅을 밟으면 물어내야 한다: 밖에 나간 군사는 군량이 곱으로 든다 (data/customs.ts)
    + (hasCustom(r, faction, 'chaekhwa') ? awayMen(r, faction) * P.realm.chaekhwaAway : 0)
  const local = Object.values(r.armies).filter(a => a.faction === faction && isolatedGarrison(r, a, connected) !== undefined)
  const localMen = local.reduce((sum, a) => sum + menIn(a.mix), 0)
  const localIds = new Set(local.map(a => a.id))
  return Math.ceil((menOf(r, faction) - localMen + gluttonMen(r, faction, a => !localIds.has(a.id)) + away) * P.realm.rationPerSoldier * (winter ? P.realm.winterRation : 1))
}

/** 고을을 뺏겼다 — 사람이 흩어진다 */
export function onTake(r: Realm, node: string): void {
  const n = r.nodes[node]
  if (n === undefined) return
  const keep = 1 - P.realm.hhLossOnTake
  n.hh = Math.round(n.hh * keep)
  n.sown = Math.round(n.sown * keep)
}

/**
 * 이번 계절이 끝날 때 곳간에 드나들 곡식 (난 것 + 바깥 교역 + 가을걷이 − 군량) — stepEconomy 의 곡식 셈을 읽기만 한다.
 * 「다음 달」 단추가 계절 끝 달에 보인다 (형 11-04: "다음 달에 들어올 곡식도 그 버튼에"). 겨울 썩음은 빼고 셈한다
 */
function localGrainReserve(r: Realm, n: RNode, grown: number, pile: number): number {
  if (!monthly(r) || n.owner === null || r.factions[n.owner]?.capital === n.id) return 0
  return Math.min(pile, Math.floor(grown / perSeason(r)))
}

export function grainAtSeasonEnd(r: Realm, f: string): number {
  const R = P.realm
  const sname = seasonOf(r)
  const connected = supplyNetwork(r, f)
  const nodes = Object.values(r.nodes).filter((n) => connected.has(n.id))
  let g = 0
  for (const n of nodes) {
    const grown = goodOf(nodeYield(r, n.id, sname), 'grain')
    const pile = (n.localGrain ?? 0) + grown
    g += pile - localGrainReserve(r, n, grown, pile)
  }
  g += r.factions[f]?.income?.grain ?? 0
  if (sname === 'summer') {
    let sown = 0
    for (const n of nodes) sown += n.sown * fieldMul(r, n.id)
    const tm = tierMul(r.tier ?? 1)
    const base = Math.round(sown * R.harvestPerHH * (f !== r.player ? tm.income : tm.ours) * harvestModOf(r, f) * wonderHarvestMul(r, f))
    g += base + (r.blessed?.[f] === yearOf(r) ? Math.round(base * R.riteHarvest * riteMul(r, f)) : 0)
  }
  return monthly(r) ? g : g - upkeepOf(r, f, sname === 'winter')
}

/**
 * 7 — 생산 · 수확 · 소모 (SYSTEMS §12). `season` 은 0 봄 · 1 여름 · 2 가을 · 3 겨울.
 * `fought` 는 이번 계절에 싸움이 난 고을 — 그 고을의 가호는 늘지 않는다.
 */
export function stepEconomy(r: Realm, season: number, fought: ReadonlySet<string>, lines: ReportLine[]): void {
  const R = P.realm
  const winter = season === 3
  for (const f of Object.keys(r.factions).sort()) {
    const s = stockOf(r, f)
    const fac = r.factions[f]!
    const nodes = Object.values(r.nodes).filter((n) => n.owner === f).sort((x, y) => (x.id < y.id ? -1 : 1))
    const connected = supplyNetwork(r, f)
    // 땅마다 나는 것 — 철산·포구의 철 · 바닷가의 소금·물고기 · 숲의 나무 · 목장의 말 (nodeYield) · 바깥 교역
    const sname = season === 0 ? 'spring' : season === 1 ? 'summer' : season === 2 ? 'autumn' : 'winter'
    for (const n of nodes) {
      const y = nodeYield(r, n.id, sname)
      const grown = goodOf(y, 'grain')
      const pile = (n.localGrain ?? 0) + grown
      if (connected.has(n.id)) {
        const reserve = localGrainReserve(r, n, grown, pile)
        s.grain += pile - reserve
        if (reserve > 0) n.localGrain = reserve
        else delete n.localGrain
      } else n.localGrain = pile
      for (const g of GOODS) {
        if (g === 'grain') continue
        if (goodOf(y, g) !== 0) s[g] = goodOf(s, g) + goodOf(y, g)
      }
    }
    if (fac.income !== undefined) {
      s.grain += fac.income.grain
      s.iron += fac.income.iron
    }
    // 가을걷이 — 여름이 끝나 가을로 들 때, 봄에 심은 만큼 거둔다 (가을 소식에 뜬다)
    if (season === 1) {
      let sown = 0
      for (const n of nodes) sown += n.sown * fieldMul(r, n.id)
      // 난세 단계 — 이웃 나라는 단계만큼 더 거둔다 (tier.ts) · 그해의 사건(가뭄·풍년·메뚜기 — events.ts)
      const tm = tierMul(r.tier ?? 1)
      const base = Math.round(sown * R.harvestPerHH * (f !== r.player ? tm.income : tm.ours) * harvestModOf(r, f) * wonderHarvestMul(r, f))
      // 봄 제사를 지낸 해면 더 든다
      const blessed = r.blessed?.[f] === yearOf(r) ? Math.round(base * R.riteHarvest * riteMul(r, f)) : 0
      const grain = base + blessed
      if (grain > 0) {
        // 같은 수확을 심은 몫에 따라 나눈다. 나머지는 도읍 몫에 보탠다.
        let localGrain = 0
        for (const n of nodes) if (!connected.has(n.id)) {
          const share = Math.floor(grain * n.sown * fieldMul(r, n.id) / sown)
          n.localGrain = (n.localGrain ?? 0) + share
          localGrain += share
        }
        s.grain += grain - localGrain
        if (f === r.player) r.lastHarvest = grain // 사건 카드의 곡식 값을 재는 자 (events.ts)
        lines.push(blessed > 0 ? { kind: 'harvest', faction: f, grain, blessed } : { kind: 'harvest', faction: f, grain })
      }
    }
    // 군량 — 밖에 나간 군사는 절인 양식(소금)을 쓰거나, 없으면 더 먹는다 (upkeepOf 가 같은 셈을 한다)
    const need = monthly(r) ? 0 : upkeepOf(r, f, winter, connected)
    const salted = awaySalt(r, f)
    if (!monthly(r) && salted > 0 && goodOf(s, 'salt') >= salted) s.salt = goodOf(s, 'salt') - salted
    let hungry = false
    if (s.grain >= need) s.grain -= need
    else {
      s.grain = 0
      hungry = need > 0
    }
    // 겨울 — 소금으로 못 덮은 곡식은 썩는다. 소금은 덮은 만큼 쓴다
    if (winter && s.grain > 0) {
      const salt = goodOf(s, 'salt')
      const covered = Math.min(s.grain, salt * R.saltKeeps)
      const used = R.saltKeeps > 0 ? Math.min(salt, Math.ceil(covered / R.saltKeeps)) : 0
      if (used > 0) s.salt = salt - used
      const rot = Math.floor((s.grain - covered) * R.spoilShare)
      if (rot > 0) {
        s.grain -= rot
        lines.push({ kind: 'spoil', faction: f, grain: rot })
      }
    }
    const localHungry = new Set<string>()
    for (const n of nodes) if (!monthly(r) && !connected.has(n.id) && feedGarrison(r, n, f, winter, lines)) localHungry.add(n.id)
    if (hungry) {
      // 굶은 군대는 흩어진다 — 사기만 깎여서는 곡식이 0 으로 떨어져도 벌이 안 보였다 (건마 201턴 기록 · 카드 A 11-11)
      let fled = 0
      for (const a of Object.values(r.armies)) {
        const n0 = menIn(a.mix)
        if (a.faction !== f || n0 < R.hungerFleeMin || isolatedGarrison(r, a, connected) !== undefined) continue
        scaleMen(a, 1 - R.hungerFlee)
        fled += n0 - menIn(a.mix)
      }
      lines.push(fled > 0 ? { kind: 'hunger', faction: f, fled } : { kind: 'hunger', faction: f })
      for (const a of Object.values(r.armies)) {
        if (a.faction === f && isolatedGarrison(r, a, connected) === undefined) a.morale = Math.max(Math.min(R.moraleFloor, a.morale), a.morale - R.hungerMorale)
      }
    } else if (need > 0 && s.grain >= R.fedMoraleStock * need) {
      // 창고가 넉넉하다 — 꺾인 사기가 조금씩 돌아온다 (1 까지 · 그 위는 제사·막아낸 싸움으로) (형 10-31: "군량으로 인한 사기")
      let morale = 0
      for (const a of Object.values(r.armies)) if (a.faction === f && a.morale < 1 && isolatedGarrison(r, a, connected) === undefined) {
        const before = a.morale
        a.morale = Math.min(1, a.morale + R.fedMorale)
        morale = Math.max(morale, a.morale - before)
      }
      if (morale > 0) lines.push({ kind: 'supply', faction: f, node: fac.capital, grain: s.grain, lost: 0, morale: Math.round(morale * 100) })
    }
    // 가호 — 굶으면 줄고, 먹고 싸움이 없으면 는다. 개척한 빈땅은 품(room)까지 빨리 큰다
    for (const n of nodes) {
      if (connected.has(n.id) ? hungry : localHungry.has(n.id)) n.hh = Math.round(n.hh * (1 - R.hhHunger))
      else if (fought.has(n.id)) continue
      else if ((n.uprooted ?? -1) >= r.season) continue // 억지로 옮긴 고을 — 자리 잡는 동안 안 는다
      else if (n.kind === 'wild') {
        const room = homeRoom(n) // 품 (움집 마을이 서면 더)
        if (n.hh > 0 && n.hh < room) n.hh = Math.min(room, Math.max(n.hh + 1, Math.round(n.hh * (1 + R.settleGrow * growMul(r, n.id)))))
      } else n.hh = Math.round(n.hh * (1 + R.hhGrowth * growMul(r, n.id) * taxGrow(n) * (crowdOf(n) > 1 ? R.crowdGrowMul : 1))) // 붐비면 덜 는다 · 세율
    }
  }
  // 봄이 끝날 때 심는다 — 봄 징병(1단계)이 지난 뒤의 가호
  if (season === 0) for (const n of Object.values(r.nodes)) n.sown = n.hh
}

/** 고립된 고을에는 그곳 수확만 남고, 거기에 머무는 병사만 그 곡식을 먹는다. */
function feedGarrison(r: Realm, n: RNode, f: string, winter: boolean, lines: ReportLine[]): boolean {
  const garrison = Object.values(r.armies).filter(a => a.faction === f && a.march === null && a.at === n.id)
  const soldiers = garrison.reduce((sum, a) => sum + menIn(a.mix), 0)
  const gluttons = gluttonMen(r, f, a => a.march === null && a.at === n.id)
  const R = P.realm
  const need = Math.ceil((soldiers + gluttons) * R.rationPerSoldier * (winter ? R.winterRation : 1))
  const grain = n.localGrain ?? 0
  const hungry = grain < need
  const rest = Math.max(0, grain - need)
  n.localGrain = winter ? rest - Math.floor(rest * R.spoilShare) : rest
  let lost = 0
  let morale = 0
  for (const a of garrison) {
    const before = a.morale
    if (hungry) {
      const men = menIn(a.mix)
      if (men >= R.hungerFleeMin) scaleMen(a, 1 - R.hungerFlee)
      lost += men - menIn(a.mix)
      a.morale = Math.max(Math.min(R.moraleFloor, before), before - R.hungerMorale)
    } else if (n.localGrain >= R.fedMoraleStock * need && before < 1) a.morale = Math.min(1, before + R.fedMorale)
    if (Math.abs(a.morale - before) > Math.abs(morale)) morale = a.morale - before
  }
  if (need > 0) lines.push({ kind: 'supply', faction: f, node: n.id, isolated: true, grain: n.localGrain, lost, morale: Math.round(morale * 100) })
  return hungry
}

/** 주둔 중 지참 군량은 한 계절치를 목표로 채운다. */
export const homeFoodTarget = (r: Realm): number => perSeason(r)

export function turnRationPrice(r: Realm, a: Army): number {
  const R = P.realm
  const men = menIn(a.mix) + gluttonMen(r, a.faction, b => b.id === a.id)
  return Math.ceil(men * R.rationPerSoldier * (seasonOf(r) === 'winter' ? R.winterRation : 1) / perSeason(r))
}

/** 끊긴 고을의 군량 형편 — 화면이 읽는 셈 (형 12-23 「식량이 얼마 남았는지도 얼마나 채워지는지도 모른다」) */
export interface TownFood {
  /** 그 고을에 쌓인 곡식 */ readonly grain: number
  /** 머무는 병사가 한 달(턴)에 먹는 곡식 */ readonly eat: number
  /** 병사들이 버티는 달(턴) — 든 군량까지 · 군대가 여럿이면 가장 먼저 떨어지는 군대 (foodMonths) · Infinity 면 먹을 군사가 없다 */ readonly left: number
  /** 다음에 들어올 곡식(약) 과 그때까지 남은 달(턴) · 한 해 안에 없으면 null */ readonly next: { readonly n: number; readonly turns: number } | null
  /** 눈·물이 길을 막아서만 끊겼다 (풀리면 이어진다) */ readonly road: boolean
}
export function townFood(r: Realm, node: string, connected?: Set<string>): TownFood | null {
  const n = r.nodes[node]
  if (n === undefined || n.owner === null) return null
  const net = connected ?? supplyNetwork(r, n.owner)
  if (net.has(node)) return null
  const men = Object.values(r.armies).filter((a) => a.faction === n.owner && a.march === null && a.at === node)
  const eat = men.reduce((s, a) => s + turnRationPrice(r, a), 0)
  const grain = n.localGrain ?? 0
  const step = perSeason(r)
  const first = seasonEndTurn(r) - r.season + 1
  let next: TownFood['next'] = null
  for (let i = 0; i < 4 && next === null; i++) {
    const s = seasonOf(r, r.season + i * step)
    const got = goodOf(nodeYield(r, node, s), 'grain') + (s === 'summer' ? nodeHarvest(r, node) : 0)
    if (got > 0) next = { n: got, turns: first + i * step }
  }
  return { grain, eat, left: Math.min(Infinity, ...men.map((a) => foodMonths(r, a, net))), next, road: supplyNetwork(r, n.owner, true).has(node) }
}

/**
 * 이 군대가 먹을 것이 몇 달(턴)치 남았나 — 지도의 쌀 표 · 군대 띠 · 고을 판 · 「다음 일까지」가 모두 이 셈 하나를 읽는다
 * (비평 12-27: 같은 달 같은 군대를 화면마다 0 · 0 · 1 달이라고 했다).
 * 도읍과 끊긴 우리 고을에 섰으면 그 고을 곡식까지 — 그 고을의 군대가 이름 차례로 채우고 먹는 달 보급(season.advance)을 그대로 앞당겨 센다. 새로 들어올 곡식은 넣지 않는다.
 * 길 위나 우리 땅 밖이면 든 군량뿐 (군량을 적지 않은 군대는 밖에 서는 달에 기본만큼 찬다 — season.stepFood). 도읍과 이어진 고을에서는 곳간이 한 달 치를 대는 한 떨어지지 않는다 (Infinity).
 */
export function foodMonths(r: Realm, a: Army, connected: Set<string> = supplyNetwork(r, a.faction)): number {
  const town = isolatedGarrison(r, a, connected)
  if (town === undefined) {
    if (a.march !== null || r.nodes[a.at]?.owner !== a.faction) return a.food ?? seasons(r, P.realm.rationReserve)
    return stockOf(r, a.faction).grain >= turnRationPrice(r, a) ? Infinity : a.food ?? 0
  }
  if (turnRationPrice(r, a) <= 0) return Infinity
  const here = [a, ...Object.values(r.armies).filter((x) => x.id !== a.id && x.faction === a.faction && x.march === null && x.at === a.at)]
    .map((x) => ({ ...x })).sort((x, y) => (x.id < y.id ? -1 : 1))
  let grain = town.localGrain ?? 0
  for (let m = 0; ; m++) {
    const then = { ...r, season: r.season + m } // 겨울 달은 더 먹는다
    for (const x of here) {
      const { add, paid } = rationBuy(then, x, grain, true)
      grain -= paid
      x.food = (x.food ?? 0) + add
      if (x.food > 0) x.food--
      else if (x.id === a.id) return m
    }
  }
}

function rationBuy(r: Realm, a: Army, grain: number, eat: boolean, to = Infinity): { add: number; paid: number } {
  const unit = turnRationPrice(r, a)
  const target = Math.min(to, homeFoodTarget(r) + Number(eat))
  const add = Math.max(0, Math.min(target - (a.food ?? 0), unit > 0 ? Math.floor(grain / unit) : target))
  return { add, paid: add * unit }
}

/** 곡식을 산 곳간 또는 현지 창고로 남은 유상 군량만 돌려준다. `to` 를 주면 그 달수까지만 채운다 */
export function stockRations(r: Realm, a: Army, fill: boolean, eat = false, connected?: Set<string>, to?: number): number {
  if (a.march !== null || r.nodes[a.at]?.owner !== a.faction) return 0
  const local = isolatedGarrison(r, a, connected)
  const stock = stockOf(r, a.faction)
  const grain = local === undefined ? stock.grain : local.localGrain ?? 0
  const { add, paid } = fill ? rationBuy(r, a, grain, eat, to) : { add: -(a.food ?? 0), paid: (a.food ?? 0) > 0 ? -(a.foodValue ?? 0) : 0 }
  a.food = (a.food ?? 0) + add
  a.foodValue = (a.foodValue ?? 0) + paid
  if (local === undefined) stock.grain -= paid
  else local.localGrain = grain - paid
  return paid
}

/** 도읍 곳간에서 먹는 우리 군대가 한 달(턴)에 먹는 곡식 — 곳간이 비어도 먹는 양 그대로. monthSupplyDraw 는 있는 만큼만 세어, 빈 곳간을 「안 먹는다」로 읽게 한다 */
export function monthEat(r: Realm, f: string): number {
  const net = supplyNetwork(r, f)
  return Object.values(r.armies).reduce((s, a) => s + (a.faction === f && a.march === null && net.has(a.at) ? turnRationPrice(r, a) : 0), 0)
}

/** 도읍과 연결되고 다음 달에도 서 있을 군대의 자동 보충 비용. */
export function monthSupplyDraw(r: Realm, f: string, departing: ReadonlySet<string> = new Set(), available = r.stock[f]?.grain ?? 0): number {
  const connected = supplyNetwork(r, f)
  let left = Math.max(0, available)
  for (const a of Object.values(r.armies).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
    if (a.faction !== f || a.march !== null || departing.has(a.id) || !connected.has(a.at)) continue
    left -= rationBuy(r, a, left, true).paid
  }
  return Math.max(0, available) - left
}

/**
 * 다음 달에 닿는 우리 군대가 곳간에서 다시 채울 군량 — 화면의 곡식 예보용 (판정은 season.ts 의 stockRations).
 * 주둔군 보충만 세고 닿는 군대를 빠뜨려 −36 이라던 달에 92 섬이 나갔다 (12-25). own 은 우리 고을로, won 은 치러 가서 그 고을을 얻었을 때만.
 * leaving 은 이번에 떠나 다음 달 바로 닿는 군대: 챙겨 갈 군량(달)과 가는 곳
 */
export function arrivalSupply(r: Realm, f: string, leaving: readonly { readonly army: string; readonly to: string; readonly food: number }[] = []): { own: number; won: number } {
  const net = supplyNetwork(r, f)
  const near = (to: string): boolean => net.has(to) || Object.values(r.edges).some((e) => (e.a === to && net.has(e.b)) || (e.b === to && net.has(e.a)))
  const go = [...leaving]
  for (const a of Object.values(r.armies)) if (a.faction === f && a.march !== null && a.march.left <= 1) go.push({ army: a.id, to: a.march.to, food: a.food ?? 0 })
  let own = 0, won = 0
  for (const x of go) {
    const a = r.armies[x.army]
    if (a === undefined || !near(x.to)) continue
    const need = Math.max(0, homeFoodTarget(r) + 1 - x.food) * turnRationPrice(r, a)
    if (r.nodes[x.to]?.owner === f) own += net.has(x.to) ? need : 0
    else won += need
  }
  return { own, won }
}

/** 그해 가을걷이에 걸린 사건의 배수 (가뭄·풍년·메뚜기 — events.ts). 그해가 아니면 1 */
export function harvestModOf(r: Realm, f: string): number {
  const m = r.harvestMod?.[f]
  return m !== undefined && m.year === yearOf(r) ? m.mul : 1
}

// ───────── 주인 없는 자원 터 (형 11-05: "철광 같은 데는 점령하자마자 내 땅이 되면 안 된다 · 철광이 매 턴 철을 내고 밟은 군사의 나라가 얻는다 ·
// 주둔하면 계속 얻고, 비우면 또 쌓이다가 다시 밟으면 또 얻는다 · 편입하려면 개척")

/** 주인 없는 철광·포구 — 군대로는 쥐지 못한다(개척으로 편입) · 난 것이 쌓였다가 밟은 군대의 나라가 거둔다 */
export const freeSite = (n: RNode | undefined): boolean => n !== undefined && n.owner === null && (n.kind === 'ironMine' || n.kind === 'port')

/** 그 터에 쌓인 것을 이 나라가 거둔다 — 다 찬 몫만 가져가고 덜 찬 몫(소수)은 남겨 두어 다음 달에 이어 찬다 · 거둔 게 있으면 보고 한 줄 */
/**
 * 전리품 — 고을을 차지한다 (형 12-24: 「그 마을 식량이나 이런 건 우리가 챙겨져야」).
 * 그 고을에 쌓인 곡식은 모두, 진 나라 곳간(곡식·철)에서는 그 고을 가호 몫 × spoilsShare (위로 spoilsCap · 도읍이면 spoilsCapital).
 * 주인이 바뀌기 **전에** 부른다 (가호 몫을 옛 주인 기준으로 센다). 열세로 이겼으면 몫이 spoilsUnderdog 만큼 더.
 */
export function takeSpoils(r: Realm, winner: string, loser: string | null, node: string, lines: ReportLine[], underdog = false): void {
  const n = r.nodes[node]
  if (n === undefined || r.factions[winner] === undefined || winner === loser) return
  const R = P.realm
  let grain = Math.floor(n.localGrain ?? 0)
  let iron = 0
  delete n.localGrain
  if (loser !== null && r.factions[loser] !== undefined) {
    const all = hhOf(r, loser)
    const capital = r.factions[loser]!.capital === node
    // 열세 곱을 먼저 얹고 그 위에 한도를 건다 — spoilsCap 이 정말 위 끝이게 (12-25 검수: 한도가 곱 앞에 걸려 0.4 → 0.6 까지 넘었다 · 도읍은 spoilsCapital 에 곱 그대로)
    const up = underdog ? 1 + R.spoilsUnderdog : 1
    const share = Math.min(1, capital ? R.spoilsCapital * up : Math.min(R.spoilsCap, (all > 0 ? (n.hh / all) * R.spoilsShare : 0) * up))
    const from = stockOf(r, loser)
    const g = Math.max(0, Math.floor(from.grain * share)), i = Math.max(0, Math.floor(from.iron * share))
    from.grain -= g
    from.iron -= i
    grain += g
    iron += i
  }
  if (grain <= 0 && iron <= 0) return
  const to = stockOf(r, winner)
  to.grain += grain
  to.iron += iron
  lines.push({ kind: 'spoils', faction: winner, from: loser, node, how: 'take', grain, iron, ...(underdog ? { underdog: true as const } : {}) })
}

/** 다음 가을걷이까지 남은 턴 — 여름이 끝나는 턴에 거둔다 (stepEconomy). 바로 그 턴이면 0 */
function toHarvest(r: Realm): number {
  let t = seasonEndTurn(r)
  while (seasonOf(r, t) !== 'summer') t += perSeason(r)
  return t - r.season
}

/**
 * 차지한 고을에 남는 곡식 — 한 해 거둔 것 가운데 다음 가을걷이까지 먹을 몫 (비평 12-27: 갓 빼앗은 고을은 사이 땅이 비어 거의 늘 도읍과 끊기고 그 고을 곳간도 비어서,
 * 나라 곡식이 넉넉해도 한두 달 뒤부터 지키는 군사가 빠져나갔다). 도읍과 이어진 고을은 나라 곳간이 먹이니 두지 않고, 이미 더 있으면 줄이지 않는다.
 * 나라 곳간으로 가는 전리품(takeSpoils)과는 따로다. 주인이 바뀐 **뒤에** 부른다 — 새 주인의 도읍에서 끊겼는지를 본다. 어느 나라나 같다.
 */
export function leaveTownGrain(r: Realm, node: string): void {
  const n = r.nodes[node]
  if (n === undefined || n.owner === null || supplyNetwork(r, n.owner).has(node)) return
  const kept = Math.floor((nodeHarvest(r, node) * toHarvest(r) * P.realm.takenGrain) / seasons(r, 4))
  if (kept > (n.localGrain ?? 0)) n.localGrain = kept
}

/**
 * 전리품 — 싸움에 이겨 물러나는 적의 군량을 거둔다 (곡식 값으로 · 진 군대의 군량은 그만큼 준다).
 * 진 군대가 물러나기(fallBack) **전에** 부른다. 군량을 지고 오지 않은 군대(제 땅에서 지킨 쪽 · 옛 판)는 내놓을 것이 없다.
 * losers 에는 그 싸움에 **낀** 군대만 넘긴다 (닿기 전에 끝난 원군은 부르는 쪽이 뺀다 · season.ts)
 */
export function baggageSpoils(r: Realm, winner: string, losers: readonly Army[], node: string, lines: ReportLine[], underdog = false): void {
  if (r.factions[winner] === undefined) return
  const R = P.realm
  const share = Math.min(1, R.spoilsBaggage * (underdog ? 1 + R.spoilsUnderdog : 1))
  let grain = 0
  let from: string | null = null
  for (const a of losers) {
    const value = a.foodValue ?? 0
    if (a.faction === winner || value <= 0 || (a.food ?? 0) <= 0) continue
    const got = Math.floor(value * share)
    if (got <= 0) continue
    // 다 뺏긴 것이 아니면 군량 한 달치는 남는다 (12-25 검수: 1달치 × 0.5 가 내림으로 0 이 되어 남은 절반이 사라지고 진 군대가 그 자리에서 굶었다)
    a.food = Math.max(got < value ? 1 : 0, Math.floor((a.food ?? 0) * (1 - got / value)))
    a.foodValue = a.food > 0 ? value - got : 0
    grain += got
    from = a.faction
  }
  if (grain <= 0) return
  stockOf(r, winner).grain += grain
  lines.push({ kind: 'spoils', faction: winner, from, node, how: 'baggage', grain, iron: 0, ...(underdog ? { underdog: true as const } : {}) })
}

export function haulAt(r: Realm, faction: string, node: string, lines: ReportLine[]): void {
  const n = r.nodes[node]
  if (!freeSite(n) || r.factions[faction] === undefined) return
  const got: Partial<Record<Good, number>> = {}
  const left: Partial<Record<Good, number>> = {}
  for (const [g, v] of Object.entries(n!.stash ?? {}) as Array<[Good, number]>) {
    const k = Math.floor(v + 1e-9)
    if (v - k > 1e-9) left[g] = v - k
    if (k <= 0) continue
    got[g] = k
    if (g === 'grain') stockOf(r, faction).grain += k
    else addGood(r, faction, g, k)
  }
  n!.stash = left
  if (Object.keys(got).length > 0) lines.push({ kind: 'haul', faction, node, goods: got })
}

/**
 * 턴마다 — 주인 없는 터는 그 턴에 난 것(곡식 빼고 · 철치 소출을 `per` 턴으로 나눈 몫)을 쌓는다 · 위 끝은 siteStashSeasons 철치.
 * 그 터에 머무는 군대가 한 나라뿐이면 그 나라가 다 찬 몫을 거둔다 (여러 나라가 버티면 아무도 못 거둔다)
 * (형 11-05: "군대 보내 놓고 있으면 내 땅이 아니어도 철 매 턴 수급되는 거 아니었어?" — 전엔 계절 끝에만 돌고 덜 찬 몫을 버려 군대가 있으면 영영 0이었다)
 */
export function stepSites(r: Realm, sname: SeasonOfYear, lines: ReportLine[], per = 1): void {
  const R = P.realm
  for (const n of Object.values(r.nodes).filter((x) => freeSite(x)).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    const y = nodeYield(r, n.id, sname)
    const st: Partial<Record<Good, number>> = { ...(n.stash ?? {}) }
    for (const g of GOODS) {
      if (g === 'grain') continue
      const v = goodOf(y, g)
      if (v <= 0) continue
      const add = v * R.siteYieldMul
      st[g] = Math.min(add * R.siteStashSeasons, (st[g] ?? 0) + add / per)
    }
    n.stash = st
    const holders = new Set(Object.values(r.armies).filter((a) => a.at === n.id && a.march === null).map((a) => a.faction))
    if (holders.size === 1) haulAt(r, [...holders][0]!, n.id, lines)
  }
}
