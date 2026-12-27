import { canVanguard } from './vanguard.ts'
/**
 * 장수 첫판 — 자리 · 군주 · 특성의 효과 · 고을 맡기기 · 회유 · 떠돌이 인재 · 본 장수 (docs/realm/HEROES.md)
 *
 * 장수는 **군대를 이끌거나**(army.hero) **혼자 고을에 머문다**(hero.at). 혼자 머무는 자리에 맡은 일(post)이 있으면
 * 그 고을에 내정·지략·매력과 특성이 걸린다. 군주(Faction.ruler)는 군대를 이끌지 않고 도읍에 머물며, 능력치가 나라 전체에 작게 걸린다.
 * 순수 함수만. season.ts · economy.ts · diplomacy.ts · plots.ts 가 부른다 — 이 파일은 그쪽을 부르지 않는다 (고리 없음).
 * 숫자는 P.realm.hero* · post* · trait* · ruler* · persuade* · wanderer*.
 */
import { roll } from '../core/rng.ts'
import { hasAwakeningTrial, legacyAwakeningOpen } from './trial-rules.ts'
import { addVow } from './drill.ts'
import { P } from '../tune/params.ts'
import { heroSeat } from './palace.ts'
import { seasonIdx, seasonNo, seasons } from './calendar.ts'
import { HERO_POOL } from './data/heroes-pool.ts'
import { TRAITS, TRAIT, type TraitGrade } from './data/traits.ts'
import type { Army, Art, EdgeKind, GrowStat, Hero, Order, Realm, ReportLine, RNode } from './types.ts'
import { migratePath } from './economy.ts'
import { relicBest, relicMul, relicSum } from './relics.ts'
import { TRUE_WAKE } from './data/awaken2.ts'
import { WAKE_ON, elemOf, type Elem } from './elem.ts'

const byId = <T extends { id: string }>(xs: Iterable<T>): T[] => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

/** id 순서로 처음 맞는 것 — byId(...).find(pred) 와 같은 답을 줄 세우지 않고 낸다 (영남 판에서 줄 세우기가 셈의 한 할이었다) */
function firstById<T extends { id: string }>(xs: Iterable<T>, pred: (x: T) => boolean): T | null {
  let best: T | null = null
  for (const x of xs) if (pred(x) && (best === null || x.id < best.id)) best = x
  return best
}

export const hasTrait = (h: Hero | null | undefined, t: string): boolean => h?.traits?.includes(t) ?? false

/** 매력 — 술꾼은 +1 (HEROES §2) */
export const deokOf = (h: Hero): number => Math.min(10, h.deok + (hasTrait(h, 'drinker') ? 1 : 0))

/**
 * 사로잡은 이를 회유할 수 있나 — 나라가 살아 있는 동안 그 군주는 꺾이지 않는다. 나라가 무너지면(땅이 하나도 없으면) 옛 군주도 달랠 수 있다 — 벽은 아주 높다(resistRuler)
 * (형 10-26: "적국 군주는 장수로 회유 못 하는 거임?" · 금관가야 구형왕이 신라에 항복해 귀족이 된 꼴)
 */
export function wooable(r: Realm, hero: string): boolean {
  const h = r.heroes[hero]
  if (h === undefined) return false
  if (!isRuler(r, hero)) return true
  return !Object.values(r.nodes).some((n) => n.owner === h.faction)
}

/** 이 장수가 어느 나라의 군주인가 */
export function isRuler(r: Realm, hero: string): boolean {
  // 회유해 데려온 옛 군주는 이제 우리 장수다 — 그 나라 사람일 때만 군주
  return Object.values(r.factions).some((f) => f.ruler === hero && (r.heroes[hero]?.faction ?? f.id) === f.id)
}

/** 판을 떠나 있나 — 원정 중이거나 자리를 비운(멀리 가는 길) 장수. 회의에 앉지도, 이번 계절 일을 맡지도 못한다 (oneJobPerHero · 화면 회의) */
export function isAway(r: Realm, hero: string): boolean {
  const h = r.heroes[hero]
  return (r.expeditions ?? []).some((x) => x.hero === hero) || (h?.awayUntil !== undefined && h.awayUntil >= r.season)
}

/**
 * 플레이어는 그 나라의 **군주**다 (형 10-23: "플레이어가 정확히 뭐여야 하는지 올바르게 정의해 봐" · HEROES.md §7).
 * 군주는 도읍에서 다스린다 — 능력치가 나라 전체에 작게 걸리고, 도읍은 따로 맡긴 장수가 없으면 군주가 맡는다(맡은 고을 특성이 도읍에 걸린다).
 * 군주도 친히 나선다 — 군대를 이끌고(친정) · 자객으로 간다. 도읍을 비우면 다스림이 rulerAwayMul 만큼으로 준다.
 */
/** 군주의 다스림이 걸리는 몫 — 도읍에 있으면 1, 친정·자객으로 비웠으면 rulerAwayMul */
export function rulerReach(r: Realm, faction: string): number {
  const h = rulerOf(r, faction)
  if (h === null) return 0
  const cap = r.factions[faction]?.capital
  const home = h.at === cap && armyOfHero(r, h.id) === null && !(h.awayUntil !== undefined && h.awayUntil >= r.season)
  return home ? 1 : P.realm.rulerAwayMul
}

/** 나라의 군주 — 살아서 제 나라에 있을 때만 (사로잡히면 효과가 없다) */
export function rulerOf(r: Realm, faction: string): Hero | null {
  const id = r.factions[faction]?.ruler
  const h = id !== undefined ? r.heroes[id] : undefined
  return h !== undefined && h.status === 'free' && h.faction === faction ? h : null
}

/** 장수가 이끄는 군대 */
export function armyOfHero(r: Realm, hero: string) {
  return firstById(Object.values(r.armies), (a) => a.hero === hero)
}

/** 장수가 지금 있는 고을 — 이끄는 군대의 자리, 아니면 혼자 머무는 자리 */
export function heroAt(r: Realm, hero: string): string | null {
  const a = armyOfHero(r, hero)
  if (a !== null) return a.at
  return r.heroes[hero]?.at ?? null
}

/** 그 고을을 맡은 장수 — 고을 주인의 장수여야 한다 */
export function postHero(r: Realm, node: string): Hero | null {
  const owner = r.nodes[node]?.owner
  if (owner === null || owner === undefined) return null
  // 도읍은 늘 군주가 다스린다 — 다른 장수는 앉지 못한다 (형 10-26: "내 나라 도읍은 항상 군주가 성주인 거 맞지? … 다른 장수들이 성주 못 하게 해야")
  // 군주가 친정·사신으로 자리를 비운 계절에는 도읍을 맡은 이가 없다 (rulerReach 가 다스림을 깎는다)
  if (r.factions[owner]?.capital === node) {
    const ruler = rulerOf(r, owner)
    return ruler !== null && ruler.at === node && armyOfHero(r, ruler.id) === null && !(ruler.awayUntil !== undefined && ruler.awayUntil >= r.season) ? ruler : null
  }
  // 사신을 따라 나간 계절에는 맡은 고을에 손이 안 간다
  const posted = firstById(Object.values(r.heroes), (h) => h.post === node && h.status === 'free' && h.faction === owner && !(h.awayUntil !== undefined && h.awayUntil >= r.season))
  return posted
}

/** 그 고을에 혼자 머무는(군대를 안 이끄는) 제 나라 장수들 — id 순서 */
export function heroesAlone(r: Realm, node: string, faction: string): Hero[] {
  return byId(Object.values(r.heroes)).filter((h) => h.status === 'free' && h.faction === faction && h.at === node && armyOfHero(r, h.id) === null)
}

// ───────── 싸움에 걸리는 것

/** 지휘 — 무예와 통솔을 반씩 (HEROES §1). 장수가 없으면 1 */
export const commandOf = (h: Hero | null): number => (h === null ? 1 : (h.mu + h.tong) / 2)

/** 이끄는 군대 궁수의 힘 배수 — 명궁이면 조금 (명궁의 몫은 자객 — plots.ts assassin) */
export function bowMulOf(h: Hero | null): number {
  return hasTrait(h, 'archer') ? P.realm.traitArcherBow : 1
}

/** 기습 특성 — 산사람(고개) · 물길잡이(나루·뱃길) · 밤눈(모든 길) */
export function ambushTraitOf(h: Hero | null, kind: EdgeKind): number {
  if (h === null) return 0
  const R = P.realm
  let t = 0
  if (hasTrait(h, 'nighteye')) t += R.traitAmbush
  if (hasTrait(h, 'mountain') && kind === 'pass') t += R.traitAmbush
  if (hasTrait(h, 'river') && (kind === 'ford' || kind === 'sea')) t += R.traitAmbush
  return t
}

/** 졌을 때 빠져나오기 — 무예가 높으면 생포·전사가 준다. 겁 많음은 아예 안 잡힌다 */
/**
 * 그 장수의 비기 — 특성이 먼저(명궁 · 무당 핏줄 · 매혹 · 백 사람의 이름 · 산사람/물길잡이/밤눈), 없으면 가장 높은 능력치가
 * tacArtMinStat 이상일 때 (무예 선봉 · 지략 거짓 퇴각 · 통솔 진을 다잡는다 · 매력 큰 외침). 둘 다 아니면 비기가 없다 — 그냥 북을 친다.
 */
export function heroArt(h: Hero): Art | undefined {
  if (canVanguard(h)) return 'vanguard'
  if (hasTrait(h, 'archer')) return 'snipe'
  if (hasTrait(h, 'shaman')) return 'rite'
  if (hasTrait(h, 'charm')) return 'sway'
  if (hasTrait(h, 'hundred')) return 'stand'
  if (hasTrait(h, 'mountain') || hasTrait(h, 'river') || hasTrait(h, 'nighteye')) return 'ambush'
  const best = ([['mu', 'vanguard'], ['ryak', 'feint'], ['tong', 'order'], ['deok', 'shout']] as const)
    .map(([k, a]) => ({ v: h[k], a })).sort((x, y) => y.v - x.v)[0]!
  return best.v >= P.realm.tacArtMinStat ? best.a : undefined
}

export function escapeOf(h: Hero): number {
  return P.realm.heroEscapePerMu * (h.mu - 5)
}

// ───────── 나라·고을에 걸리는 것

/** 사신 받아 줄 확률 가산 — 군주 매력 + 그 나라 장수의 매혹 · (교역이면) 장사꾼 */
/**
 * 사신 받아 줄 확률 가산 — 군주의 매력이 바탕이고, **사신을 따라간 장수**(escort)의 매력·매혹·장사꾼이 그 위에 (형: "장사꾼 장수는
 * 특별히 뭘 할 수 없잖아. 사신 보낼 때 같이 보내는 것도 아니고"). 따라간 장수가 없으면 군주의 몫뿐이다.
 */
export function envoyBonus(r: Realm, from: string, ask: string, escort?: string): number {
  const R = P.realm
  let b = 0
  const ruler = rulerOf(r, from)
  if (ruler !== null) b += R.rulerDeokEnvoy * (deokOf(ruler) - 5) * rulerReach(r, from)
  const h = escort !== undefined ? r.heroes[escort] : undefined
  const went = h !== undefined && h.faction === from && h.status === 'free' ? h : null
  if (went !== null) b += R.heroDeokEnvoy * (deokOf(went) - 5) + relicSum(went, 'envoy') // 호우명 그릇 · 다호리 붓 (relics.ts)
  // 특성은 군주 것과 따라간 장수 것 — 같은 특성은 한 번만
  const has = (t: string): boolean => (ruler !== null && hasTrait(ruler, t)) || (went !== null && hasTrait(went, t))
  if (has('charm')) b += R.traitCharm
  if (ask === 'trade' && has('trader')) b += R.traitTrader
  return b
}

/** 공작 성공 확률 가산 — 군주 지략 */
export function plotBonus(r: Realm, faction: string): number {
  const ruler = rulerOf(r, faction)
  return ruler === null ? 0 : P.realm.rulerRyakPlot * (ruler.ryak - 5) * rulerReach(r, faction)
}

/** 나라 군사 상한 가산 — 군주 통솔 */
export function draftCapBonus(r: Realm, faction: string): number {
  const ruler = rulerOf(r, faction)
  return ruler === null ? 0 : P.realm.rulerTongDraft * (ruler.tong - 5) * rulerReach(r, faction)
}

/** 고을 수확 배수 — 맡은 장수 내정 · 농사꾼 · 군주 내정 */
export function harvestMul(r: Realm, node: string): number {
  const R = P.realm
  let m = 1
  const owner = r.nodes[node]?.owner
  if (owner !== null && owner !== undefined) {
    const ruler = rulerOf(r, owner)
    if (ruler !== null) m += R.rulerChiHarvest * (ruler.chi - 5) * rulerReach(r, owner) + relicSum(ruler, 'crown') // 신라 금관 — 군주가 지니면 나라 모든 고을 (relics.ts)
  }
  const h = postHero(r, node)
  if (h !== null) {
    m += R.postChiHarvest * (h.chi - 5)
    if (hasTrait(h, 'farmer')) m += R.traitFarmer
    m += relicSum(h, 'farm') // 농경문 청동기 (relics.ts)
  }
  return Math.max(0.5, m)
}

/** 고을 가호·개척 성장 배수 — 맡은 장수 내정 */
export function growMul(r: Realm, node: string): number {
  const h = postHero(r, node)
  return h === null ? 1 : Math.max(0.3, 1 + P.realm.postChiGrow * (h.chi - 5))
}

/** 장정 배수 — 맡은 장수 매력 · 백 사람의 이름 */
export function militiaMul(r: Realm, node: string): number {
  const h = postHero(r, node)
  if (h === null) return 1
  const m = Math.max(0.5, 1 + P.realm.postDeokMilitia * (deokOf(h) - 5))
  return m * (hasTrait(h, 'hundred') ? P.realm.traitHundred : 1)
}

/** 경계 바닥값 — 맡은 장수 지략 · 신중 + · 술꾼 − */
export function alertFloor(r: Realm, node: string): number {
  const R = P.realm
  const h = postHero(r, node)
  if (h === null) return 0
  let f = R.postRyakAlert * h.ryak
  if (hasTrait(h, 'careful')) f += R.traitCareful
  if (hasTrait(h, 'drinker')) f -= R.traitDrinker
  return Math.max(0, Math.min(R.alertMax, f))
}

/** 이 고을에서 뽑는 군사가 철검을 드나 — 철의 손 */
export const ironhandAt = (r: Realm, node: string): boolean => hasTrait(postHero(r, node), 'ironhand')

/** 군량 가산 — 잔치꾼이 이끄는 군대의 사람 수 × traitGlutton */
export function gluttonMen(r: Realm, faction: string, include: (a: Army) => boolean = () => true): number {
  let n = 0
  for (const a of Object.values(r.armies)) {
    if (a.faction !== faction || a.hero === null || !hasTrait(r.heroes[a.hero], 'glutton') || !include(a)) continue
    for (const v of Object.values(a.mix)) n += v ?? 0
  }
  return n * P.realm.traitGlutton
}

/** 제사의 효과 배수 — 그 나라에 무당 핏줄이 있으면 두 배 · 금동대향로를 지닌 장수가 있어도 같다 (겹치지 않는다 · relics.ts) */
export function riteMul(r: Realm, faction: string): number {
  const shaman = Object.values(r.heroes).some((h) => h.faction === faction && h.status === 'free' && hasTrait(h, 'shaman')) ? 2 : 1
  return Math.max(shaman, relicBest(r, faction, 'blessing'))
}

// ───────── 본 장수 (정보의 계약, HEROES §5)

/** 이 나라가 그 장수들을 봤다 — 능력치가 보인다 */
export function noteMet(r: Realm, faction: string, heroes: Iterable<string | null>): void {
  const list = ((r.met ??= {})[faction] ??= [])
  for (const h of heroes) if (h !== null && !list.includes(h)) list.push(h)
  list.sort()
}

/** 그 고을에 있는 장수 — 머무는 군대의 장수와 혼자 머무는 장수 */
export function heroesAtNode(r: Realm, node: string): string[] {
  const out: string[] = []
  for (const a of byId(Object.values(r.armies))) if (a.at === node && a.march === null && a.hero !== null) out.push(a.hero)
  for (const h of byId(Object.values(r.heroes))) if (h.status === 'free' && h.at === node && armyOfHero(r, h.id) === null) out.push(h.id)
  return out
}

/**
 * 그 장수의 능력치가 이 나라에 보이나 — 우리 장수 · 우리 포로 · 싸워 봤거나 정찰·첩자로 본 장수.
 * 아니면 얼굴과 이름만 (화면이 정한다).
 */
export function heroSeen(r: Realm, faction: string, hero: string): boolean {
  const h = r.heroes[hero]
  if (h === undefined) return false
  if (h.faction === faction || (h.status === 'captive' && h.captor === faction)) return true
  return r.met?.[faction]?.includes(hero) ?? false
}

// ───────── 명령 (1 단계 — planned 에도 든다)

/**
 * 이 장수에게 그 고을을 맡길 수 있나 (명령 「맡긴다」와 사건 「고을 맡기 다툼」이 같이 묻는다).
 * 군주와 조정에 앉은 장수, 도읍과 소도는 안 된다. 군대를 이끌면 그 고을에 멈춰 서 있어야 하고, 멀리 있으면 우리 땅으로 이어져 있어야 한다
 */
export function canPost(r: Realm, hero: string, node: string): boolean {
  const h = r.heroes[hero]
  const n = r.nodes[node]
  if (h === undefined || n === undefined || h.status !== 'free' || isRuler(r, hero) || heroSeat(r, hero) !== null) return false // 조정에 앉은 장수는 도읍에 머문다 (palace.ts)
  if (n.owner !== h.faction || n.kind === 'sodo' || r.factions[h.faction]?.capital === node) return false // 도읍은 군주의 자리
  const a = armyOfHero(r, hero)
  if (a !== null) return a.at === node && a.march === null
  return h.at === node || (h.at !== null && !(h.awayUntil !== undefined && h.awayUntil >= r.season) && migratePath(r, h.faction, h.at, node) !== null)
}

/** 사건이 고을을 맡긴다 — 명령과 똑같이 (그달에 군대를 이끌고 떠났으면 맡지 못한다) */
export const postTo = (r: Realm, hero: string, node: string, lines: ReportLine[]): void => assignHero(r, { kind: 'assign', hero, node }, lines)

function assignHero(r: Realm, o: Extract<Order, { kind: 'assign' }>, lines: ReportLine[]): void {
  const h = r.heroes[o.hero]
  if (h === undefined || h.status !== 'free') return
  // 자리를 내려놓는다 — 맡은 고을도, 이끌던 군대도(멈춰 선 군대만 · 군대는 그 자리에 남는다). 군주도 친정에서 물러날 수 있다
  // (형 10-24: "고을 맡고 있거나 군대 맡고 있고 … 대기 상태로 만드는 버튼")
  if (o.node === null) {
    h.post = null
    const a = armyOfHero(r, h.id)
    if (a !== null && a.march === null) { a.hero = null; h.at = a.at }
    return
  }
  if (!canPost(r, h.id, o.node)) return
  const a = armyOfHero(r, h.id)
  if (a !== null) {
    a.hero = null
  } else if (h.at !== o.node) {
    // 멀리 맡기기 — 우리 땅으로 이어져 있으면 정예 호위를 거느리고 그 고을로 간다. 그 계절은 길에 있다
    // (형 10-23: "군사랑 같이 이동시켜야 다른 마을로 가서 맡길 수 있는 거야? … 장수들이 어딜 가면 항상 혼자 안 가잖아")
    // 재상이 보낸 것이면 재상의 한 줄이 길 떠난 것까지 말한다
    if (o.by !== 'chancellor') lines.push({ kind: 'heroGo', faction: h.faction, hero: h.id, from: h.at!, to: o.node })
    h.awayUntil = r.season
  }
  if (o.by === 'chancellor') lines.push({ kind: 'chancellor', faction: h.faction, hero: h.id, node: o.node, ...(a === null && h.at !== o.node ? { far: true } : {}) })
  // 한 고을에 맡은 장수는 하나 — 먼저 있던 장수는 자리만 내놓고 그 고을에 남는다
  for (const x of Object.values(r.heroes)) if (x.id !== h.id && x.post === o.node && x.faction === h.faction) x.post = null
  h.at = o.node
  h.post = o.node
}

function leadArmy(r: Realm, o: Extract<Order, { kind: 'lead' }>, lines: ReportLine[]): void {
  const h = r.heroes[o.hero]
  const a = r.armies[o.army]
  // 군주도 친히 이끈다(친정) — 도읍을 비우는 동안 다스림이 준다 (rulerReach)
  if (h === undefined || a === undefined || h.status !== 'free') return
  if (a.faction !== h.faction || a.hero !== null || a.march !== null) return
  if (armyOfHero(r, h.id) !== null || h.at === null || heroSeat(r, h.id) !== null) return
  // 멀리 서 있는 우리 군대 — 우리 땅으로 이어져 있으면 그리로 가서 이끈다 (그 계절은 길에 있다 · 맡기기의 멀리 가기와 같다)
  if (h.at !== a.at) {
    if ((h.awayUntil !== undefined && h.awayUntil >= r.season) || r.nodes[a.at]?.owner !== h.faction || migratePath(r, h.faction, h.at, a.at) === null) return
    h.awayUntil = r.season
  }
  if (o.by === 'chancellor') lines.push({ kind: 'chancellor', faction: h.faction, hero: h.id, army: a.id, men: Object.values(a.mix).reduce((s, n) => s + (n ?? 0), 0) })
  a.hero = h.id
  h.at = null
  h.post = null
}

// ───────── 쉬는 장수에게 일 맡기기 — AI 와 플레이어의 재상이 같은 셈을 쓴다

/** 특성이 그 고을과 맞나 — 농사꾼은 마을, 대장장이는 철광, 신중은 산성 */
const TRAIT_FIT: ReadonlyArray<readonly [string, ReadonlyArray<RNode['kind']>]> = [
  ['farmer', ['village', 'wild']], ['smith', ['ironMine']], ['careful', ['fort']],
]

/**
 * 쉬는 장수에게 맡길 일 (HEROES §3·§4) — 순수 함수 · id 순서라 같은 판이면 같은 답이다.
 *
 * 혼자 머무는 장수는 같은 고을의 장수 없는 군대를 이끌거나(싸움꾼: 무예+통솔 ≥ 내정+매력) 그 고을을 맡는다 (AI 의 셈 그대로).
 * `far` (플레이어의 재상 · 형 10-26: "쉬는 장수들 일일이 뭐 시키기가 너무 귀찮은데") — 제자리에 맡을 것이 없으면 더 멀리 본다:
 *   1. 싸움꾼은 같은 고을의 장수 없는 군대를 이끈다
 *   2. 남은 싸움꾼은 우리 땅으로 이어진 다른 고을의 장수 없는 군대에 간다 (무예+통솔이 높은 이부터)
 *   3. 남은 장수는 고을지기가 없는 우리 고을에 앉는다 — 내정 + 특성이 맞는 몫 + 이미 거기 있는 몫이 가장 큰 짝부터.
 *      도읍은 군주의 자리라 안 간다
 *   4. 그래도 남은 장수는 남은 장수 없는 군대를 이끈다 (아무 장수라도 없는 것보다 낫다)
 * `skip` 의 장수는 건드리지 않는다 (직접 부리는 장수 · 이번 계절 벌써 일을 받은 장수).
 */
export function idleHeroOrders(r: Realm, faction: string, skip: ReadonlySet<string> = new Set(), far = false): Order[] {
  const out: Order[] = []
  const taken = new Set<string>()
  const cap = r.factions[faction]?.capital
  const leaderless = byId(Object.values(r.armies)).filter((a) => a.faction === faction && a.march === null && a.hero === null)
  const rest: Hero[] = []
  for (const h of byId(Object.values(r.heroes))) {
    if (h.faction !== faction || h.status !== 'free' || skip.has(h.id)) continue
    if (h.at === null || isRuler(r, h.id) || armyOfHero(r, h.id) !== null || heroSeat(r, h.id) !== null) continue
    if (far && ((h.awayUntil !== undefined && h.awayUntil >= r.season) || (h.woundedUntil !== undefined && h.woundedUntil > r.season) || h.post != null)) continue
    const army = leaderless.find((a) => a.at === h.at && !taken.has(a.id))
    if (army !== undefined && h.mu + h.tong >= h.chi + h.deok) {
      taken.add(army.id)
      out.push({ kind: 'lead', hero: h.id, army: army.id })
    } else if (far) rest.push(h)
    else if (h.post !== h.at && cap !== h.at && postHero(r, h.at)?.id === undefined) out.push({ kind: 'assign', hero: h.id, node: h.at })
  }
  if (!far) return out
  const R = P.realm
  const reach = (h: Hero, to: string): boolean => h.at === to || migratePath(r, faction, h.at!, to) !== null
  const lead = (h: Hero, armyId: string): void => {
    taken.add(armyId)
    rest.splice(rest.indexOf(h), 1)
    out.push({ kind: 'lead', hero: h.id, army: armyId })
  }
  // 2 — 다른 고을의 장수 없는 군대 (우리 땅에 선 것만 — 남의 땅으로는 못 간다)
  for (const a of leaderless) {
    if (taken.has(a.id) || r.nodes[a.at]?.owner !== faction) continue
    const h = rest.filter((x) => x.mu + x.tong >= x.chi + x.deok && reach(x, a.at))
      .sort((x, y) => y.mu + y.tong - (x.mu + x.tong) || (x.id < y.id ? -1 : 1))[0]
    if (h !== undefined) lead(h, a.id)
  }
  // 3 — 고을지기가 없는 우리 고을
  const open = byId(Object.values(r.nodes)).filter((n) => n.owner === faction && n.kind !== 'sodo' && n.id !== cap && postHero(r, n.id) === null)
  const fit = (h: Hero, n: RNode): number => h.chi + (TRAIT_FIT.some(([t, ks]) => hasTrait(h, t) && ks.includes(n.kind)) ? R.chancellorTraitFit : 0) + (h.at === n.id ? R.chancellorHere : 0)
  const pairs: Array<{ h: Hero; n: RNode; s: number }> = []
  for (const h of rest) for (const n of open) if (reach(h, n.id)) pairs.push({ h, n, s: fit(h, n) })
  // 가장 맞는 짝부터 — 같으면 큰 고을 · 장수 id · 고을 id
  pairs.sort((x, y) => y.s - x.s || y.n.hh - x.n.hh || (x.h.id < y.h.id ? -1 : x.h.id > y.h.id ? 1 : x.n.id < y.n.id ? -1 : 1))
  const usedH = new Set<string>()
  const usedN = new Set<string>()
  for (const p of pairs) {
    if (usedH.has(p.h.id) || usedN.has(p.n.id)) continue
    usedH.add(p.h.id)
    usedN.add(p.n.id)
    out.push({ kind: 'assign', hero: p.h.id, node: p.n.id })
  }
  for (let i = rest.length - 1; i >= 0; i--) if (usedH.has(rest[i]!.id)) rest.splice(i, 1)
  // 4 — 남은 장수 없는 군대
  for (const a of leaderless) {
    if (taken.has(a.id) || r.nodes[a.at]?.owner !== faction) continue
    const h = rest.find((x) => reach(x, a.at))
    if (h !== undefined) lead(h, a.id)
  }
  return out
}

/**
 * 회유 — 마음의 벽 (림월드의 저항 · 형: "매 시도마다 확률적이어야 하는거 아닌가 림월드처럼"):
 * 바탕 + 의리 + 옛 주인을 믿었나 + 군주였나 + 일편단심
 */
export function resistOf(r: Realm, hero: string): number {
  const R = P.realm
  const him = r.heroes[hero]
  if (him === undefined) return 0
  const loyal = (bondOf(r, him) ?? 0) >= R.bondTrust ? R.resistLoyal : 0
  return Math.max(0, R.resistBase + Math.max(0, him.uiri - 5) * R.resistPerUiri + loyal + (isRuler(r, hero) ? R.resistRuler : 0)
    + (hasTrait(him, 'steadfast') ? R.resistSteadfast : 0) - (him.lean ?? 0)) // 마음이 기욺 — 제천 대회 장수 겨루기 (festival.ts)
}

/** 한 계절에 깎는 벽의 평균 — 회유하는 이의 매력·매혹 (없으면 매력 3) */
export function persuadeDropOf(r: Realm, by: string | null): number {
  const R = P.realm
  const b = by !== null ? r.heroes[by] : undefined
  const d = b !== undefined ? deokOf(b) : 3
  // 굵은고리 금귀걸이 — 지닌 이가 회유하면 벽이 빨리 깎인다 (relics.ts)
  return Math.max(0.2, R.persuadeDrop * (1 + (d - 5) * R.persuadeDropPerDeok) * (hasTrait(b, 'charm') ? R.persuadeCharm : 1) * relicMul(b, 'woo'))
}

/** 벽이 무너진 뒤 계절마다 넘어올 확률 */
export function recruitChance(r: Realm, hero: string, by: string | null): number {
  const R = P.realm
  const b = by !== null ? r.heroes[by] : undefined
  const him = r.heroes[hero]
  if (him === undefined) return 0
  const p = R.recruitBase + ((b !== undefined ? deokOf(b) : 3) - him.uiri) * R.recruitPer + (hasTrait(b, 'charm') ? R.recruitCharm : 0)
    + (hasTrait(him, 'traitor') ? R.recruitTraitor : 0) - (hasTrait(him, 'steadfast') ? R.recruitSteadfast : 0)
    - (him.grudge ?? 0) * R.wooGrudgeRecruit // 담판에서 노엽게 한 원한 (woo.ts)
  return Math.min(R.recruitMax, Math.max(R.recruitMin, p))
}

/**
 * 회유에 드는 계절의 어림 — 벽을 깎는 계절 + 넘어올 때까지 기다리는 계절의 평균 (AI 의 곡식 셈 · 화면의 "몇 계절쯤").
 * 정해진 값이 아니다 — 굴림이라 더 걸리기도 덜 걸리기도 한다
 */
export function persuadeSeasons(r: Realm, hero: string, by: string | null): number {
  const resist = r.heroes[hero]?.persuade?.resist ?? resistOf(r, hero)
  return Math.max(1, Math.ceil(Math.max(0, resist) / persuadeDropOf(r, by)) + Math.round(1 / Math.max(0.01, recruitChance(r, hero, by))))
}

/**
 * 사로잡힌 장수가 풀려난다 — `captor` 가 잡아 둔 `of` 나라 장수들이 제 나라 도읍으로 (화친·동맹을 맺을 때 · 잡아 둔 나라의 도읍이 떨어질 때).
 * (형 10-23: "주몽을 뺏겨 버렸네… 주몽 없이 고구려를 어떻게 끌지" — 예전엔 돌아오는 길이 없었다)
 */
export function releaseCaptives(r: Realm, captor: string, of: string, why: 'peace' | 'take', lines: ReportLine[]): void {
  for (const h of byId(Object.values(r.heroes))) if (h.captor === captor && h.faction === of) releaseHero(r, h, why, lines)
}

/** 사로잡힌 한 사람이 풀려난다 — 제 나라 도읍으로 (화친·도읍이 떨어질 때는 모두 · 사건 「포로의 어버이」는 그 한 사람만) */
export function releaseHero(r: Realm, h: Hero, why: 'peace' | 'take' | 'kin', lines: ReportLine[]): void {
  const captor = h.captor
  if (h.status !== 'captive' || captor === null) return
  if (h.faction === r.player) addVow(r, h.id, 'hold') // 잡혀서도 넘어가지 않고 돌아왔다 — 의리가 오른다 (UIRI)
  h.status = 'free'
  h.captor = null
  h.post = null
  delete h.persuade
  h.at = homeOf(r, h.faction)
  lines.push({ kind: 'freed', hero: h.id, faction: h.faction, from: captor, why })
}

/** 마음이 기운다 — 마음의 벽이 n 만큼 깎인다. 앞으로의 회유(resistOf)에도 · 이미 회유하는 중이면 남은 벽에도 (제천 대회 겨루기 · 포로의 어버이) */
export function leanHero(h: Hero, n: number): void {
  h.lean = (h.lean ?? 0) + n
  if (h.persuade?.resist !== undefined) h.persuade.resist = Math.max(0, h.persuade.resist - n)
}

/**
 * 회유가 먹혔다 — 사로잡힌 장수가 우리 사람이 된다. 계절 끝 굴림(stepHeroes)과, 담판에서 내민 손을 잡은 그 턴(woo.applyTalks)이 함께 쓴다
 * (형 11-09: "회유를 이미 성공한 거 같은데 계절이 바뀌어야 합류하도록 해 놨나?" — 달 시계면 계절 끝까지 두 달을 더 기다렸다)
 */
export function turnCaptive(r: Realm, h: Hero, byTalk: boolean, lines: ReportLine[]): void {
  const R = P.realm
  const to = h.captor
  if (to === null || h.persuade === undefined) return
  const by = h.persuade.by
  delete h.persuade
  if (h.faction === r.player) addVow(r, h.id, 'turned') // 우리 장수가 넘어갔다 — 의리가 내린다 (UIRI)
  h.born ??= h.faction // 처음 섬긴 나라 (담판의 「같은 고향」 · woo.ts)
  h.faction = to
  h.status = 'free'
  h.captor = null
  h.post = null
  h.at = homeOf(r, to)
  // 새 주인과는 낯설다 — 정은 처음부터 다시
  // 담판으로 넘어오면 정이 더 높게 · 원한이 있으면 낮게 (WOO §2-4 · 형 대신 정함 10-29)
  h.bond = Math.max(0, R.bondPersuaded + (byTalk ? R.wooBondTalk : 0) - ((h.grudge ?? 0) > 0 ? R.wooGrudgeBond : 0))
  h.served = 0
  lines.push({ kind: 'recruit', hero: h.id, faction: to, how: 'persuade', by, ...(byTalk ? { talk: true } : {}) })
  const pb = by !== null ? r.heroes[by] : undefined
  if (pb !== undefined) gainXp(pb, 'deok', R.xpPersuade, lines)
}

function startPersuade(r: Realm, o: Extract<Order, { kind: 'persuade' }>): void {
  const h = r.heroes[o.hero]
  if (h === undefined || h.status !== 'captive' || h.captor === null) return
  if (!wooable(r, h.id)) return // 나라가 살아 있는 동안 군주는 꺾이지 않는다
  const by = o.by !== null ? r.heroes[o.by] : undefined
  if (o.by !== null && (by === undefined || by.status !== 'free' || by.faction !== h.captor)) return
  const left = persuadeSeasons(r, h.id, o.by)
  // 회유하는 이를 바꿔도 깎인 벽은 남는다
  h.persuade = h.persuade === undefined ? { by: o.by, left, resist: resistOf(r, h.id), tries: 0, since: r.season } : { ...h.persuade, by: o.by }
}

function hire(r: Realm, o: Extract<Order, { kind: 'hire' }>, lines: ReportLine[]): void {
  const list = r.wanderers ?? []
  const i = list.findIndex((w) => w.hero.id === o.hero)
  const w = list[i]
  if (w === undefined || r.nodes[w.node]?.owner !== o.faction) return
  const st = (r.stock[o.faction] ??= { grain: 0, iron: 0 })
  if (st.grain < w.price) return
  st.grain -= w.price
  r.heroes[w.hero.id] = { ...structuredClone(w.hero), faction: o.faction, status: 'free', captor: null, at: w.node, post: null, bond: P.realm.bondHired }
  list.splice(i, 1)
  lines.push({ kind: 'recruit', hero: w.hero.id, faction: o.faction, how: 'wanderer' })
}

/**
 * 한 장수 한 계절 한 가지 일 (형 10-23: "원정 보냈는데 조공 요구에 협보를 보낼 수도 있잖아 · 장수 하나가 여러 가지 일을 전부 할 수 있게 … 논리에 맞지 않아").
 * 장수를 쓰는 명령 — 맡기기(고을)·이끌기·원정·회유(설득하는 이)·사신 동행·자객·정찰. 같은 장수의 두 번째 일은 버린다(먼저 온 것이 이긴다).
 * 원정 중이거나 자리를 비운(멀리 가는 길) 장수의 일도 버린다. 화면은 같은 규칙으로 고를 거리에서 미리 막는다 (app.ts heroBusy).
 */
export function heroJobOf(o: Order): string | null {
  switch (o.kind) {
    case 'assign': return o.node !== null ? o.hero : null
    case 'lead': case 'expedition': case 'cohabit': return o.hero
    case 'persuade': return o.by
    case 'envoy': return o.hero ?? null
    case 'plot': return o.agent ?? null
    case 'scout': return o.hero
    default: return null
  }
}
export function oneJobPerHero(r: Realm, orders: readonly Order[]): Order[] {
  const seen = new Set<string>()
  return orders.filter((o) => {
    const id = heroJobOf(o)
    if (id === null) return true
    const h = r.heroes[id]
    if (h === undefined) return true
    const away = isAway(r, id) || heroSeat(r, id) !== null // 조정에 앉은 장수는 다른 일에 안 나간다
    if (away || seen.has(id)) return false
    seen.add(id)
    return true
  })
}

/** 1 — 장수 명령. 규칙에 안 맞으면 아무 일도 없다 */
export function applyHeroOrders(r: Realm, orders: readonly Order[], lines: ReportLine[]): void {
  // 들이기를 먼저 — 같은 계절에 들인 떠돌이와 혼인·맡기기를 해도 순서 때문에 버려지지 않게 (형 10-23: "혼인시켰는데 다음 계절에 또 혼인할 수 있게")
  for (const o of orders) if (o.kind === 'hire') hire(r, o, lines)
  for (const o of orders) {
    if (o.kind === 'hire') continue
    if (o.kind === 'assign') assignHero(r, o, lines)
    else if (o.kind === 'lead') leadArmy(r, o, lines)
    else if (o.kind === 'persuade') startPersuade(r, o)
    else if (o.kind === 'wed') wed(r, o, lines)
    else if (o.kind === 'cohabit') cohabit(r, o, lines)
  }
  // 예전 판에서 도읍에 앉혀 둔 장수 — 자리만 내놓고 도읍에 남는다
  for (const h of Object.values(r.heroes)) if (h.post != null && r.factions[h.faction]?.capital === h.post) h.post = null
  placeOrphans(r)
}

// ───────── 자리 정리

function neighborsOf(r: Realm, node: string): string[] {
  const out = new Set<string>()
  for (const e of Object.values(r.edges)) {
    if (e.a === node) out.add(e.b)
    else if (e.b === node) out.add(e.a)
  }
  return [...out].sort()
}

/** 나라의 아무 제 고을 — 도읍이 먼저, 없으면 id 순서 첫 고을 */
export function homeOf(r: Realm, faction: string): string | null {
  const cap = r.factions[faction]?.capital
  if (cap !== undefined && r.nodes[cap]?.owner === faction) return cap
  // 도읍을 잃고 피한 조정이 있는 곳
  const seat = r.factions[faction]?.exile?.seat
  if (seat !== undefined && r.nodes[seat]?.owner === faction) return seat
  return byId(Object.values(r.nodes)).find((n) => n.owner === faction && n.kind !== 'sodo')?.id ?? null
}

/**
 * 이끌던 군대가 흩어지거나 해산한 장수는 갈 곳이 없다 — 그 나라 도읍(없으면 아무 제 고을)에 혼자 머문다.
 * 사로잡히거나 죽은 장수는 자리가 없다.
 */
function placeOrphans(r: Realm): void {
  const leading = ledHeroes(r)
  for (const h of byId(Object.values(r.heroes))) {
    if (h.status !== 'free') {
      h.at = null
      h.post = null
      continue
    }
    // 원정 간 장수는 판에 없다 (expedition.ts)
    if (h.at === null && !leading.has(h.id) && !(h.awayUntil !== undefined && h.awayUntil >= r.season)) h.at = homeOf(r, h.faction)
  }
}

/** 군대를 이끄는 장수들 — 군대를 하나하나 다시 훑지 않게 한 번에 (쉰 나라 판에서 장수×군대가 크다) */
function ledHeroes(r: Realm): Set<string> {
  const out = new Set<string>()
  for (const a of Object.values(r.armies)) if (a.hero !== null) out.add(a.hero)
  return out
}

/**
 * 고을을 잃었다 — 거기 혼자 머물던 장수의 운명은 능력치로 갈린다 (형: "수성에서 지면 장수가 무조건 사로잡혀?"):
 *   지키다 쓰러진다(무예가 낮을수록) · 이웃 제 고을로 물러난다(가다 붙잡히기도 — 무예·지략이 높으면 덜) ·
 *   물러날 이웃이 없으면 적의 눈을 피해 도읍으로 빠져나가거나(무예·지략 · 겁 많으면 먼저 달아난다) 그 고을을 쥔 나라에 사로잡힌다.
 * 군주가 도읍에서 사로잡히면 군주의 효과도 끝난다. 행군이 끝난 뒤(3·4·5) 부른다.
 */
export function sweepHeroes(r: Realm, lines: ReportLine[]): void {
  placeOrphans(r)
  const leading = ledHeroes(r)
  for (const h of byId(Object.values(r.heroes))) {
    if (h.status !== 'free' || h.at === null || leading.has(h.id)) continue
    const node = r.nodes[h.at]
    if (node === undefined || node.owner === h.faction) continue
    h.post = null
    const R = P.realm
    const lost = h.at
    const safe = neighborsOf(r, h.at).find((n) => r.nodes[n]?.owner === h.faction && r.nodes[n]?.kind !== 'sodo') ?? null
    if (node.owner === null) {
      h.at = homeOf(r, h.faction)
      continue
    }
    // 플레이어의 군주 = 플레이어 자신 — 도읍을 빼앗겨도 사로잡히거나 쓰러지지 않고 남은 제 고을로 물러난다 (형 10-29: "내 군주는 도읍을 빼앗겨도 사로잡히는 일은 없어야")
    if (h.faction === r.player && isRuler(r, h.id)) {
      const to = safe ?? homeOf(r, h.faction) ?? byId(Object.values(r.nodes)).find((n) => n.owner === h.faction && n.kind !== 'sodo')?.id ?? null
      if (to !== null && to !== lost) {
        h.at = to
        lines.push({ kind: 'heroMoved', hero: h.id, faction: h.faction, to, captor: null, fate: 'slipped' })
        continue
      }
    }
    const wit = escapeOf(h) + R.heroFallPerRyak * (h.ryak - 5) + (hasTrait(h, 'coward') ? R.heroFallCoward : 0)
    const roll1 = roll(r.seed, r.season, `fall:${h.id}:${lost}`)
    // 우리 장수는 죽지 않는다 (형 11-03) — 지키다 쓰러질 자리면 물러나거나 붙잡히는 갈래로 넘어간다
    const pDie = hasTrait(h, 'coward') || h.faction === r.player ? 0 : Math.max(0, R.heroFallDeath - escapeOf(h))
    if (roll1 < pDie) {
      h.status = 'dead'
      h.at = null
      lines.push({ kind: 'heroMoved', hero: h.id, faction: h.faction, to: null, captor: null, fate: 'fell' })
      continue
    }
    const roll2 = roll(r.seed, r.season, `flee:${h.id}:${lost}`)
    const home = homeOf(r, h.faction)
    if (safe !== null && roll2 >= Math.max(0, R.heroFallCaught - wit)) {
      h.at = safe
      lines.push({ kind: 'heroMoved', hero: h.id, faction: h.faction, to: safe, captor: null })
    } else if (safe === null && home !== null && roll2 < Math.min(0.95, R.heroFallSlip + wit)) {
      h.at = home
      lines.push({ kind: 'heroMoved', hero: h.id, faction: h.faction, to: home, captor: null, fate: 'slipped' })
    } else {
      h.status = 'captive'
      h.captor = node.owner
      h.at = null
      lines.push({ kind: 'heroMoved', hero: h.id, faction: h.faction, to: safe, captor: node.owner, ...(safe !== null ? { fate: 'caught' as const } : {}) })
    }
  }
}

// ───────── 계절 끝 (9 자리)

export function poolPrice(h: Hero): number {
  return (h.mu + h.tong + h.ryak + h.chi + h.deok + h.uiri) * P.realm.wandererPricePer
}

/**
 * 9 — 회유가 나아가고 · 떠돌이가 오가고 · 맡은 고을의 경계 바닥과 대장장이 철.
 * 경계 감쇠(decayWatch) 뒤에 부른다.
 */
export function stepHeroes(r: Realm, lines: ReportLine[]): void {
  const R = P.realm
  // 회유 — 사로잡은 나라가 곡식을 대는 계절만 나아간다
  for (const h of byId(Object.values(r.heroes))) {
    // 옥에 갇힌 계절을 적어 둔다 (담판의 「아무도 구하러 오지 않았다」 · woo.ts) · 풀려나면 지운다
    if (h.status === 'captive' && h.caughtAt === undefined) h.caughtAt = r.season
    else if (h.status !== 'captive' && h.caughtAt !== undefined) delete h.caughtAt
    if (h.persuade === undefined) continue
    if (h.status !== 'captive' || h.captor === null) {
      delete h.persuade
      continue
    }
    const st = (r.stock[h.captor] ??= { grain: 0, iron: 0 })
    if (st.grain < R.persuadeGrain) continue
    const pz = h.persuade
    // 담판을 연 계절 — 벽은 계절 처음에 이미 바뀌었다 (woo.applyTalks). 이익으로 건 곡식을 더 받고, 손을 내민 것이 먹혔으면 들인다
    const talked = pz.talkAt !== undefined && seasonIdx(r, pz.talkAt) === seasonIdx(r) // 이번 계절(달 시계면 석 달 가운데 어느 달이든)
    st.grain -= R.persuadeGrain + (talked ? Math.min(st.grain - R.persuadeGrain, pz.talkGrain ?? 0) : 0)
    if (talked) {
      delete pz.talkGrain
      if (pz.handAt === undefined || seasonIdx(r, pz.handAt) !== seasonIdx(r)) continue
    } else if (pz.resist === undefined) {
      // 옛 판 — 남은 계절을 센다
      pz.left -= 1
      if (pz.left > 0) continue
    } else if (pz.resist > 0) {
      // 벽을 깎는다 — 매력만큼, 흔들림 있게
      const sway = 1 + (roll(r.seed, r.season, `woo-drop:${h.id}`) * 2 - 1) * R.persuadeSway
      const was = pz.resist
      pz.resist = Math.max(0, pz.resist - persuadeDropOf(r, pz.by) * sway)
      pz.left = persuadeSeasons(r, h.id, pz.by)
      if (pz.resist > 0) {
        lines.push({ kind: 'persuade', hero: h.id, faction: h.captor, step: 'drop', by: pz.by, d: pz.resist - was })
        continue
      }
      lines.push({ kind: 'persuade', hero: h.id, faction: h.captor, step: 'waver' })
      continue // 무너진 계절엔 아직 — 다음 계절부터 굴린다
    } else {
      pz.tries = (pz.tries ?? 0) + 1
      if (roll(r.seed, r.season, `woo-try:${h.id}`) >= recruitChance(r, h.id, pz.by)) {
        lines.push({ kind: 'persuade', hero: h.id, faction: h.captor, step: 'refuse' })
        continue
      }
    }
    turnCaptive(r, h, h.persuade.handAt !== undefined && seasonIdx(r, h.persuade.handAt) === seasonIdx(r), lines)
  }
  // 혼인의 열매 — 때가 된 아이가 나선다
  stepBirths(r, lines)
  // 맡은 고을 — 경계 바닥 · 대장장이
  for (const node of Object.keys(r.nodes).sort()) {
    const h = postHero(r, node)
    if (h === null) continue
    const w = (r.watch[node] ??= { alert: 0, lull: 0 })
    w.alert = Math.max(w.alert, alertFloor(r, node))
    if (hasTrait(h, 'smith')) (r.stock[h.faction] ??= { grain: 0, iron: 0 }).iron += R.traitSmith
  }
  // 떠돌이 — 머물 기한이 지나면 떠난다. 봄 끝에 새 사람이 온다
  r.wanderers = (r.wanderers ?? []).filter((w) => w.until > r.season)
  // 배우는 판엔 떠돌이가 오지 않는다 — 배우는 차례 한가운데 사건 카드가 끼어들어 안내가 갇혔다 (10-27)
  if (r.region !== 'tutorial' && seasonNo(r) === 0 && roll(r.seed, r.season, 'wanderer') < R.wandererChance) {
    const used = new Set(r.poolUsed ?? [])
    const pool = HERO_POOL.filter((x) => !used.has(x.id) && r.heroes[x.id] === undefined)
    const places = byId(Object.values(r.nodes)).filter((n) => n.owner !== null && n.kind !== 'sodo')
    if (pool.length > 0 && places.length > 0) {
      const who = pool[Math.floor(roll(r.seed, r.season, 'wanderer-who') * pool.length)]!
      const at = places[Math.floor(roll(r.seed, r.season, 'wanderer-at') * places.length)]!
      // 장수가 넉넉한 나라엔 덜 머문다 — 고을에 견준 장수 수로 (떠돌이도 일할 자리를 찾아간다)
      const f = at.owner!
      const towns = places.filter((n) => n.owner === f).length
      const heroes = Object.values(r.heroes).filter((h) => h.faction === f && h.status === 'free').length
      const stay = Math.max(R.wandererNeedMin, Math.min(1, ((towns + 1) / (heroes + 1)) * R.wandererNeedMul))
      if (roll(r.seed, r.season, 'wanderer-need') >= stay) { stepGrowth(r, lines); return }
      const until = r.season + seasons(r, R.wandererStay)
      const price = poolPrice(who)
      ;(r.poolUsed ??= []).push(who.id)
      r.wanderers.push({ hero: structuredClone(who), node: at.id, until, price })
      lines.push({ kind: 'wanderer', hero: who.id, node: at.id, until, price })
    }
  }
  stepGrowth(r, lines)
}

/** 이 나라가 지금 들일 수 있는 떠돌이 — 제 고을에 머무는 이 */
export function wanderersFor(r: Realm, faction: string) {
  return (r.wanderers ?? []).filter((w) => r.nodes[w.node]?.owner === faction)
}

// ───────── 정과 성장 (HEROES §6, 형: "장수를 오래쓰면 친밀도? 호감도? 이런게 올라야 하지 않을까? 장수 키우는 맛도 있어야할듯")
//
// 정(bond) — 섬긴 계절·이긴 싸움으로 오르고 진 싸움으로 준다. 70 이면 믿는 장수(사기 + · 남의 회유에 버틴다), 100 이면 특성 하나에 눈뜬다.
// 공(xp) — 하는 일마다 그 능력치에 쌓인다: 싸움은 무예·통솔, 맡은 고을은 내정·매력, 암살은 지략, 회유는 매력. 차면 한 단계 (최대 10).

const GROW: readonly GrowStat[] = ['mu', 'tong', 'ryak', 'chi', 'deok']

/** 정이 다 차면 눈뜨는 특성 — 가장 많이 자란 능력치에 어울리는 것 (id 순서로 첫 빈 것) */
const AWAKEN: Readonly<Record<GrowStat, readonly string[]>> = {
  mu: ['archer', 'mountain', 'nighteye'],
  tong: ['careful', 'hundred', 'river'],
  ryak: ['archer', 'careful', 'nighteye'],
  chi: ['farmer', 'ironhand', 'smith'],
  deok: ['charm', 'shaman', 'trader'],
}

/** 이 장수의 정 — 군주는 없다(null). 적어 두지 않았으면 처음부터 섬긴 장군 */
export function bondOf(r: Realm, h: Hero): number | null {
  if (isRuler(r, h.id)) return null
  return h.bond ?? P.realm.bondStart
}

/** 정의 단계 — 낯섦 0~29 · 정듦 30~69 · 믿음 70~99 · 한마음 100 */
export function bondTier(r: Realm, h: Hero): 'new' | 'warm' | 'trust' | 'sworn' | null {
  const b = bondOf(r, h)
  if (b === null) return null
  return b >= 100 ? 'sworn' : b >= P.realm.bondTrust ? 'trust' : b >= 30 ? 'warm' : 'new'
}

/** 믿는 장수가 이끄는 군대의 사기 덤 */
export function bondMoraleOf(r: Realm, h: Hero | null): number {
  if (h === null) return 0
  const b = bondOf(r, h)
  if (b === null || b < P.realm.bondTrust) return 0
  return b >= 100 ? P.realm.bondMorale * P.realm.bondMoraleSworn : P.realm.bondMorale
}

/** 이 능력치를 한 단계 올리는 데 드는 공 */
export function growNeed(h: Hero, stat: GrowStat): number {
  return P.realm.growXp + P.realm.growXpPer * Math.max(0, h[stat] - 5)
}

/** 정을 더한다 (0~100). 70 을 넘으면 믿는 장수, 100 이 차면 특성 하나에 눈뜬다 */
export function addBond(r: Realm, h: Hero, d: number, lines: ReportLine[]): void {
  const was = bondOf(r, h)
  if (was === null || d === 0 || h.status !== 'free') return
  if (d > 0) d *= relicMul(h, 'bond') // 굽은옥 — 정이 빨리 찬다 (relics.ts · 깎일 때는 그대로)
  const now = Math.max(0, Math.min(100, was + d))
  h.bond = now
  if (was < P.realm.bondTrust && now >= P.realm.bondTrust) lines.push({ kind: 'bond', hero: h.id, tier: 'trust' })
  if (was < 100 && now >= 100) lines.push({ kind: 'bond', hero: h.id, tier: 'sworn' })
  if (was < 100 && now >= 100 && h.faction === r.player) addVow(r, h.id, 'heart') // 정이 가득 — 의리가 오른다 (UIRI)
  // 옛 판의 장수는 특성 줄이 없다 (형의 9년 가을 막힘 — "reading 'length'") — 없으면 빈 줄로 친다
  const traits = h.traits ?? []
  if (now >= 100 && h.awoken === undefined && traits.length < 3) {
    // 가장 많이 자란 능력치 — 같으면 GROW 순서, 하나도 안 자랐으면 가장 높은 능력치
    const by = (f: (s: GrowStat) => number): GrowStat => GROW.reduce((a, s) => (f(s) > f(a) ? s : a), GROW[0]!)
    const grownAny = GROW.some((s) => (h.grown?.[s] ?? 0) > 0)
    const stat = grownAny ? by((s) => h.grown?.[s] ?? 0) : by((s) => h[s])
    const t = AWAKEN[stat].find((x) => !traits.includes(x))
    if (t !== undefined) {
      ;(h as { traits: readonly string[] }).traits = [...traits, t]
      h.awoken = t
      lines.push({ kind: 'awaken', hero: h.id, trait: t })
    }
  }
}

/** 정이 깊을수록 공이 빨리 찬다 — 오래 데리고 다닌 장수가 가장 빨리 큰다 (정이 없는 군주·낯선 장수는 1) */
function bondXpMul(h: Hero): number {
  const b = h.bond ?? 0
  return b >= 100 ? P.realm.bondXpSworn : b >= P.realm.bondTrust ? P.realm.bondXpTrust : b >= 30 ? P.realm.bondXpWarm : 1
}

// ───────── 레벨 (형 12-23: "장수들은 레벨 넣어주고 레벨 올리는식 · 전투 경험치 올라가는식")
// 경험치는 한 통이다. 하는 일마다 그 일의 능력치 몫으로 적어 두고(h.xp), 다 합쳐 차면 레벨이 오르며 가장 많이 한 일의 능력치가 저절로 +1.
// 예전엔 능력치마다 통이 따로라 싸워도 무엇이 자라는지 안 보였다. 레벨 하나에 드는 양은 예전 한 단계와 같다.

/** 바탕 능력치 — 각성 몫(ascendBonus)은 빼고 센다 (각성 중에 9→10 이 막히고 공이 지워졌다 · sim-lens 11-04) */
const baseStat = (h: Hero, s: GrowStat): number => h[s] - (h.ascended === true ? P.realm.ascendBonus : 0)

/** 레벨 — 1 + 판 밖에서 올린 레벨(단련터) + 이 판에서 오른 레벨 */
export function levelOf(h: Hero): number {
  return 1 + (h.drill?.lv ?? 0) + GROW.reduce((n, s) => n + Math.max(0, h.grown?.[s] ?? 0), 0)
}

/** 다음 레벨에 오를 능력치 — 가장 많이 한 일의 것 (아직 없으면 타고난 가장 높은 것). 다 10 이면 null */
export function levelStat(h: Hero): GrowStat | null {
  let best: GrowStat | null = null
  for (const s of GROW) {
    if (baseStat(h, s) >= 10) continue
    if (best === null) { best = s; continue }
    const d = (h.xp?.[s] ?? 0) - (h.xp?.[best] ?? 0)
    if (d > 0 || (d === 0 && h[s] > h[best])) best = s
  }
  return best
}

/** 지금 쌓인 경험치 · 다음 레벨까지 드는 경험치 (다 자랐으면 need 0) */
export function levelXp(h: Hero): { have: number; need: number } {
  const s = levelStat(h)
  return { have: GROW.reduce((n, k) => n + (h.xp?.[k] ?? 0), 0), need: s === null ? 0 : growNeed(h, s) }
}

/** 경험치를 쌓는다 — 차면 레벨이 오르고 능력치 하나가 +1 (10 까지). 정이 깊으면 더 붙는다 */
export function gainXp(h: Hero, stat: GrowStat, n: number, lines: ReportLine[]): void {
  if (n <= 0 || h.status !== 'free') return
  n *= bondXpMul(h)
  const xp = (h.xp ??= {})
  // 그 일의 능력치가 이미 10 이면 다음으로 자랄 것에 (싸웠는데 경험치가 안 오르는 일이 없게)
  const into = baseStat(h, stat) < 10 ? stat : levelStat(h)
  if (into === null) { h.xp = {}; return }
  xp[into] = (xp[into] ?? 0) + n
  for (let up = levelStat(h); up !== null && levelXp(h).have >= growNeed(h, up); up = levelStat(h)) {
    // 치르는 차례 — 오르는 능력치의 몫부터, 모자라면 다음으로 많이 쌓인 것에서
    let cost = growNeed(h, up)
    for (const s of [up, ...GROW.filter((x) => x !== up).sort((a, b) => (xp[b] ?? 0) - (xp[a] ?? 0))]) {
      const pay = Math.min(cost, xp[s] ?? 0)
      if (pay <= 0) continue
      xp[s] = (xp[s] ?? 0) - pay
      cost -= pay
    }
    h[up] += 1
    const g = (h.grown ??= {})
    g[up] = (g[up] ?? 0) + 1
    // 10 이 됐으면 남은 몫을 다음으로 자랄 것에 넘긴다
    const next = baseStat(h, up) >= 10 ? levelStat(h) : null
    if (next !== null) xp[next] = (xp[next] ?? 0) + (xp[up] ?? 0)
    if (baseStat(h, up) >= 10) xp[up] = 0
    lines.push({ kind: 'grow', hero: h.id, stat: up })
  }
}

/** 싸움이 끝났다 — 이끈 장수들 (사로잡히거나 죽은 이는 빠진다). won·lost 는 군대의 장수 id, 교착이면 drawn */
export function battleGrowth(r: Realm, won: readonly (string | null)[], lost: readonly (string | null)[], drawn: readonly (string | null)[], lines: ReportLine[], fair = true): void {
  const R = P.realm
  const each = (ids: readonly (string | null)[], f: (h: Hero) => void): void => {
    for (const id of [...new Set(ids)].sort()) {
      const h = id !== null ? r.heroes[id] : undefined
      if (h !== undefined && h.status === 'free') f(h)
    }
  }
  each(won, (h) => { gainXp(h, 'mu', R.xpWin, lines); gainXp(h, 'tong', R.xpWin, lines); addBond(r, h, R.bondWin, lines) })
  each(lost, (h) => { gainXp(h, 'mu', R.xpLose, lines); gainXp(h, 'tong', R.xpLose, lines); addBond(r, h, -R.bondLose, lines) })
  each(drawn, (h) => { gainXp(h, 'mu', R.xpLose, lines); gainXp(h, 'tong', R.xpLose, lines) })
  // 각성 — 우리(플레이어) 장수만. 제 몫의 싸움(fair)을 이기면 불꽃 하나 · 지거나 비기면 하나 꺼진다 (위원회 11-04 던파 · 예전엔 지면 다 꺼졌다)
  const ours = (h: Hero): boolean => h.faction === r.player && h.ascended !== true
  each(won, (h) => { if (ours(h) && fair) kindle(h, lines, r.region === 'tutorial' && h.id === 'tut-malgalgi') })
  // 각성은 영구 유지. 불꽃은 각성기의 연료만 나타내며 승리로 회복한다.
  const woke = (h: Hero): boolean => h.faction === r.player && h.ascended === true
  each(won, (h) => { if (woke(h) && fair) h.flames = Math.min(Math.round(R.ascendWins), (h.flames ?? 0) + 1) }) // 연료도 제 몫의 싸움으로만
  each([...lost, ...drawn], (h) => { if (woke(h)) dimFlame(h, lines) })
  // 함께 이긴 우리 장수끼리 가까워진다 (친밀)
  const mates = [...new Set(won)].filter((id): id is string => id !== null && r.heroes[id]?.faction === r.player && r.heroes[id]?.status === 'free').sort()
  for (let i = 0; i < mates.length; i++) for (let j = i + 1; j < mates.length; j++) addTie(r, mates[i]!, mates[j]!, R.tieWin)
  each([...lost, ...drawn], (h) => { if (ours(h)) { const n = (h.flames ?? 0) - 1; if (n > 0) h.flames = n; else delete h.flames } })
}

/**
 * 불꽃 문턱 — 불꽃이 이만큼 켜지면 다 찬 것이다. 내리 이길 필요는 없다: 이기면 한 칸 켜지고 지거나 비기면 한 칸 꺼진다 (순증 · 11-04).
 * 처음 깨어날 때만 firstAscendEase 만큼 덜 (첫 칸은 켜진 채 시작 · docs/realm/FIRST-HOUR.md · 11-11). 깨어난 뒤 연료 칸 수(ascendWins)는 그대로다
 */
export function ascendNeed(h: Pick<Hero, 'ascents'>): number {
  const R = P.realm
  return Math.max(1, Math.round(R.ascendWins) - ((h.ascents ?? 0) === 0 ? Math.round(R.firstAscendEase) : 0))
}

/**
 * 불꽃 하나 — 시련이 있는 장수(trial-rules.hasAwakeningTrial)는 다 켜지면 시련이 열리기만 한다(trialReady · 힘은 시련을 넘어야 · awakening-trial.completeTrial).
 * 그 밖은 예전 길: 다 켜지는 싸움 끝에 곧바로 붙는다. 능력치가 모두 ascendBonus 오른다 (10 을 넘을 수 있다 · 그 판에서만).
 * 본편의 시련 관문을 닫으면(P.realm.ascendTrialOpen 0 · 각성 v2) 본편 장수가 모두 예전 길로 온다. 시련이 열린 채 멈춘 옛 저장의 장수도 다음에 이기는 제 몫의 싸움에서 이 길을 탄다
 */
function kindle(h: Hero, lines: ReportLine[], borrowedTutorial = false): void {
  if (!legacyAwakeningOpen() && !borrowedTutorial) return // Borrowed tutorial experience stays local; awakening proofs exclude it.
  if (hasAwakeningTrial(h)) {
    h.flames = Math.min(ascendNeed(h), (h.flames ?? 0) + 1)
    if (h.flames >= ascendNeed(h)) h.trialReady = true
    lines.push({ kind: 'kindle', hero: h.id, n: h.flames })
    return
  }
  const n = (h.flames ?? 0) + 1
  if (n < ascendNeed(h)) {
    h.flames = n
    lines.push({ kind: 'kindle', hero: h.id, n })
    return
  }
  // 깨어나면 불꽃 셋이 그대로 연료가 된다 — 각성기 한 번에 하나씩 태운다 (burnWake)
  awardAwakening(h, lines)
}

/** One-time permanent campaign awakening; existing awakened saves never gain the bonus twice. */
export function awardAwakening(h: Hero, lines: ReportLine[]): boolean {
  if (h.ascended === true) return false
  const R = P.realm
  h.flames = Math.round(R.ascendWins)
  h.ascended = true
  h.ascents = (h.ascents ?? 0) + 1
  for (const s of GROW) h[s] += R.ascendBonus
  lines.push({ kind: 'ascend', hero: h.id, ...(h.ascents > 1 ? { again: true as const } : {}) })
  return true
}

/** 패배는 연료만 소모한다. 각성 외형과 능력치 보상은 유지한다. */
function dimFlame(h: Hero, _lines: ReportLine[]): void {
  h.flames = Math.max(0, (h.flames ?? 0) - 1)
}

/**
 * 각성기를 쥐었나 — 깨어난 **우리** 장수 · 불꽃이 wakeMinFlames 이상 · 켠 기운(WAKE_ON)이면 그 기운, 아니면 null.
 * 적에게는 주지 않는다 ("운에 졌다"가 된다 · 위원회 11-04 던파 ①)
 */
export function wakeOf(r: Realm, h: Hero): Elem | null {
  if (h.faction !== r.player || h.ascended !== true || (h.flames ?? 0) < Math.round(P.realm.wakeMinFlames)) return null
  const e = elemOf(h)
  return WAKE_ON.has(e) ? e : null
}

/**
 * 진각성할 수 있나 — 2차 초상이 있고 깨어났고 장수 열전에서 이 장수로 마지막 스테이지를 깼고(raidSeals) 이 판에서 아직 진각성하지 않았다
 * (DESIRE §17 · 던파처럼 한 판에 한 번 · 열전 잇기는 형 11-16 「그렇게해」 · raid/link.ts)
 */
export function trueWakeOf(r: Realm, h: Hero): boolean {
  return h.faction === r.player && h.ascended === true && TRUE_WAKE.has(h.id) && (r.raidSeals ?? []).includes(h.id) && !(r.trueWoke ?? []).includes(h.id)
}

/** 각성기를 쓴 장수 — 불꽃 하나를 태운다. 마지막 불꽃은 태우지 않는다 (지면 꺼질 몫은 남는다) */
export function burnWake(r: Realm, id: string | undefined, _lines: ReportLine[]): void {
  const h = id !== undefined ? r.heroes[id] : undefined
  if (h === undefined || h.ascended !== true) return
  h.flames = Math.max(1, (h.flames ?? 1) - 1)
}

/**
 * 함께한 턴 — 달 시계면 달마다 하나 (형 11-01: "한 달 지났는데 한 계절로 표시") · 옛 판은 계절마다. 정이 오르는 것은 계절 끝(stepGrowth) 그대로
 */
export function stepServed(r: Realm): void {
  for (const h of byId(Object.values(r.heroes))) {
    if (h.status !== 'free' || isRuler(r, h.id)) continue
    h.served = (h.served ?? 0) + 1
  }
}

/** 9 — 섬긴 계절: 정이 조금 오르고, 맡은 고을이 있으면 내정·매력에 공이 쌓인다. 군주는 정이 없다 */
function stepGrowth(r: Realm, lines: ReportLine[]): void {
  const R = P.realm
  for (const h of byId(Object.values(r.heroes))) {
    if (h.status !== 'free' || isRuler(r, h.id)) continue
    addBond(r, h, R.bondSeason, lines)
    if (h.post !== null) {
      gainXp(h, 'chi', R.xpPost, lines)
      gainXp(h, 'deok', R.xpPost, lines)
    }
  }
  stepTies(r)
}

// ───────── 친밀 — 장수 둘 사이 (형 10-31: "장수끼리의 서로 간의 친밀도 시스템")
// 같은 곳(고을·군대)에 머문 계절마다 · 함께 이긴 싸움마다 오른다. 혼인은 누구든 맺지만, 친하면 잔치가 싸고 낯설면(정략) 비싸고 서운해한다.

const tieKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`)

/** 두 장수 사이의 친밀 (없으면 0) */
export function tieOf(r: Realm, a: string, b: string): number {
  return r.ties?.[tieKey(a, b)] ?? 0
}

export function addTie(r: Realm, a: string, b: string, d: number): void {
  if (a === b || d === 0) return
  const k = tieKey(a, b)
  ;(r.ties ??= {})[k] = Math.max(0, Math.min(P.realm.tieMax, (r.ties[k] ?? 0) + d))
}

/** 이 둘의 혼인 잔치 곡식 — 아끼는 사이면 싸고, 정략이면 비싸다 */
export function wedCost(r: Realm, a: string, b: string): number {
  const R = P.realm
  const t = tieOf(r, a, b)
  return Math.round(R.wedGrain * (t >= R.tieLove ? R.wedLoveMul : t < R.tieCold ? R.wedColdMul : 1))
}

/** 9 — 우리 장수 가운데 같은 곳에 머문 둘은 가까워진다 (군대를 이끌면 그 군대가 선 곳) */
function stepTies(r: Realm): void {
  const f = r.player
  if (f === undefined) return
  const at = new Map<string, string[]>()
  for (const h of byId(Object.values(r.heroes))) {
    if (h.faction !== f || h.status !== 'free' || h.at === null) continue
    at.set(h.at, [...(at.get(h.at) ?? []), h.id])
  }
  for (const ids of at.values()) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) addTie(r, ids[i]!, ids[j]!, P.realm.tieSeason)
}

// ───────── 혈통 — 혼인과 자식 (SYSTEMS §5-10 · 슬롯 ⑨ · 팰 교배)
//
// 우리 장수 둘(남녀 · 한 사람은 한 번)을 혼인시킨다 → wedSeasons 뒤 자식 장수가 나선다 (판 안에서 몇은 자라게 줄였다 — 판타지).
// 물려받기: 부모 특성 하나하나가 wedTraitPass 로 내려온다 (셋까지) · wedSurprise 로 부모 누구에게도 없던 한 등급 위 특성이 터진다.
// 능력치는 부모 평균 ± wedSpread. 칭호는 부모 둘 중 하나의 것.

/**
 * 신혼 — 혼인한 뒤 wedHoney 계절. 부부는 무엇이든 할 수 있지만, 그동안 **떨어져 지낸 계절마다 아이가 한 계절씩 늦어진다**
 * (형 10-23: "결혼한 동안 아무것도 못 하게 하는 게 맞나? … 활동은 할 수 있잖아. 근데 패널티는 있어야 할 것 같은데"). 남은 계절 수 (0 이면 신혼이 아니다)
 */
export function honeyLeft(r: Realm, hero: string): number {
  const v = (r.births ?? []).find((x) => x.a === hero || x.b === hero)
  if (v === undefined) return 0
  const wedAt = v.wed ?? v.due - seasons(r, P.realm.wedSeasons)
  return Math.max(0, wedAt + seasons(r, P.realm.wedHoney) - r.season + 1)
}

/** 부부가 함께 있나 — 같은 고을에 둘 다 머문다 (원정·길 위의 군대·사로잡힘이면 떨어진 것) */
export function together(r: Realm, a: string, b: string): boolean {
  const x = r.heroes[a]
  const y = r.heroes[b]
  if (x === undefined || y === undefined || x.status !== 'free' || y.status !== 'free' || x.at === null || y.at === null) return false
  const away = (id: string): boolean => Object.values(r.armies).some((m) => m.hero === id && m.march !== null)
  return x.at === y.at && !away(a) && !away(b)
}

/**
 * 둘이 지금 한 고을에 있나 (사건 카드): 군대를 이끌고 서 있는 이도 친다. 길 위거나 자리를 비운 이는 아니다.
 * 부부의 together 는 아무도 이끌지 않는 이만 본다
 */
export function inOnePlace(r: Realm, a: string, b: string): boolean {
  const at = (id: string): string | null => {
    const h = r.heroes[id]
    if (h === undefined || h.status !== 'free' || (h.awayUntil !== undefined && h.awayUntil >= r.season) || (armyOfHero(r, id)?.march ?? null) !== null) return null
    return heroAt(r, id) ?? homeOf(r, h.faction)
  }
  const x = at(a)
  return x !== null && x === at(b)
}

/** 짝에게 갈 수 있나 — 짝이 있고 둘 다 판 위에 있고, 아직 떨어져 있으며, 우리 땅으로 이어져 있다. 짝이 길 위의 군대를 이끌면 못 간다 */
export function canCohabit(r: Realm, hero: string): boolean {
  const h = r.heroes[hero]
  if (h === undefined || h.status !== 'free' || h.spouse === undefined || h.at === null) return false
  const sp = r.heroes[h.spouse]
  if (sp === undefined || sp.status !== 'free' || sp.at === null || sp.at === h.at) return false
  if (Object.values(r.armies).some((m) => (m.hero === h.id || m.hero === sp.id) && m.march !== null)) return false
  if (h.awayUntil !== undefined && h.awayUntil >= r.season) return false
  return migratePath(r, h.faction, h.at, sp.at) !== null
}

/** 짝에게 간다 — 이끌던 군대·맡은 고을은 내려놓고 짝이 있는 고을로 (그 계절부터 함께 지낸다) */
function cohabit(r: Realm, o: Extract<Order, { kind: 'cohabit' }>, lines: ReportLine[]): void {
  if (!canCohabit(r, o.hero)) return
  const h = r.heroes[o.hero]!
  const sp = r.heroes[h.spouse!]!
  const a = armyOfHero(r, h.id)
  if (a !== null) a.hero = null
  h.at = sp.at
  if (h.post !== sp.at) h.post = null
  lines.push({ kind: 'cohabit', faction: h.faction, hero: h.id, with: sp.id, to: sp.at! })
}

/** 혼인할 수 있나 — 같은 나라 · 자유로운 몸 · 남녀 · 둘 다 짝 없음 */
/** 한 핏줄인가 — 부모와 자식 · 한 부모의 자식 (혼인 못 한다 · 사건 글이 그 사이를 말한다) */
export function isKin(x: Hero, y: Hero): boolean {
  if (x.parents?.includes(y.id) === true || y.parents?.includes(x.id) === true) return true
  return x.parents !== undefined && y.parents !== undefined && x.parents.some((p) => y.parents!.includes(p))
}

/**
 * 사서가 부모와 자식으로 적은 사이 — 혼인만 막는다 (11-18 형 「그래 막아줘」 · 온조와 소서노는 『삼국사기』에서 어머니와 아들).
 * Hero.parents 는 「이 판에서 태어난 아이」 표라(아이 얼굴·가문 도감·회유가 거기 걸려 있다) 여기에 쓰지 않는다. 시대가 안 맞는 것은 막지 않는다.
 */
const BLOOD_PAIRS: ReadonlyArray<readonly [string, string]> = [['mh-soseono', 'mh-onjo']]
export const bloodPair = (a: string, b: string): boolean => BLOOD_PAIRS.some(([p, c]) => (p === a && c === b) || (p === b && c === a))

/** 사서와 설화가 왕비로 적은 이와 그 왕: 왕이 살아 있으면 다른 이와는 맺지 않는다 (혁거세의 왕비 알영과 신하 호공의 연정 소문을 왕에게 물었다 · 비평 12-27) */
const QUEENS: ReadonlyArray<readonly [queen: string, king: string]> = [['sr-aryeong', 'sr-hyeokgeose'], ['gj-heo', 'gj-suro']]
const promised = (r: Realm, a: string, b: string): boolean =>
  QUEENS.some(([q, k]) => (q === a || q === b) && k !== a && k !== b && r.heroes[k] !== undefined && r.heroes[k]!.status !== 'dead')

export function canWed(r: Realm, faction: string, a: string, b: string): boolean {
  const x = r.heroes[a]
  const y = r.heroes[b]
  if (x === undefined || y === undefined || a === b || bloodPair(a, b) || promised(r, a, b)) return false
  if (x.faction !== faction || y.faction !== faction || x.status !== 'free' || y.status !== 'free') return false
  if (x.look === y.look || x.spouse !== undefined || y.spouse !== undefined || isKin(x, y)) return false
  return !(r.births ?? []).some((v) => v.a === a || v.b === a || v.a === b || v.b === b)
}

/** 혼인시킨다 — 명령과 사건(연정 소문)이 같이 쓴다. 곡식이 모자라거나 맺을 수 없으면 false */
export function wed(r: Realm, o: Extract<Order, { kind: 'wed' }>, lines: ReportLine[]): boolean {
  if (!canWed(r, o.faction, o.a, o.b)) return false
  const st = (r.stock[o.faction] ??= { grain: 0, iron: 0 })
  const cost = wedCost(r, o.a, o.b)
  if (st.grain < cost) return false
  st.grain -= cost
  // 정략혼인 — 서로 낯선 둘은 서운해한다 (형 10-31)
  if (tieOf(r, o.a, o.b) < P.realm.tieCold) for (const id of [o.a, o.b]) { const h = r.heroes[id]; if (h !== undefined) addBond(r, h, -P.realm.wedColdBond, lines) }
  const [a, b] = o.a < o.b ? [o.a, o.b] : [o.b, o.a]
  r.heroes[a]!.spouse = b
  r.heroes[b]!.spouse = a
  // 태어나는 때 — 혼인에서 장수로 나서기까지(wedSeasons) 가운데 마지막 kidGrowSeasons 는 자라는 동안이다
  const due = r.season + seasons(r, Math.max(1, P.realm.wedSeasons - P.realm.kidGrowSeasons))
  ;(r.births ??= []).push({ a, b, faction: o.faction, due, wed: r.season })
  lines.push({ kind: 'wed', faction: o.faction, a, b, due })
  return true
}

const GRADE_UP: Readonly<Record<TraitGrade, TraitGrade>> = { common: 'good', good: 'rare', rare: 'precious', precious: 'precious', legend: 'legend' }
const GRADE_RANK: Readonly<Record<TraitGrade, number>> = { common: 0, good: 1, rare: 2, precious: 3, legend: 4 }

/** 자식이 물려받을 수 있는 것 — 화면이 혼인 전에 다 보인다 (정보의 계약) */
export function inheritOf(r: Realm, a: string, b: string): { traits: string[]; surpriseGrade: TraitGrade } {
  const pa = r.heroes[a]?.traits ?? []
  const pb = r.heroes[b]?.traits ?? []
  const traits = [...new Set([...pa, ...pb])].filter((t) => TRAIT[t] !== undefined).sort()
  let best: TraitGrade = 'common'
  for (const t of traits) {
    const g = TRAIT[t]!.grade
    if (TRAIT[t]!.bad !== true && GRADE_RANK[g] > GRADE_RANK[best]) best = g
  }
  return { traits, surpriseGrade: GRADE_UP[best] }
}

/** 아이 이름 — 우리말 이름 (실존 인물은 쓰지 않는다 · BUILD §8 Q6). 판에 이미 있는 이름은 건너뛴다 */
const KID_NAMES: readonly string[] = [
  '가람', '나래', '솔매', '다물', '미르', '보람', '달구', '슬기', '여름', '모루', '하늬', '한별', '부루', '도담', '아름',
  '소미', '시루', '단비', '별이', '노을', '들메', '꽃님', '덕이', '여울', '가시', '새벽', '마루', '바람', '초롱', '누리',
]

function makeKid(r: Realm, v: { a: string; b: string; faction: string; due: number }, lines: ReportLine[]): void {
  const R = P.realm
  const pa = r.heroes[v.a]
  const pb = r.heroes[v.b]
  if (pa === undefined || pb === undefined) return
  const id = `kid-${v.a}-${v.b}`
  if (r.heroes[id] !== undefined || (r.growing ?? []).some((g) => g.hero.id === id)) return
  const home = homeOf(r, v.faction)
  if (home === null) return // 나라가 없어졌다 — 아이는 떠돌다 사라진다
  const k = (what: string): number => roll(r.seed, r.season, `kid:${id}:${what}`)
  const stat = (x: number, y: number, what: string): number => Math.max(1, Math.min(10, Math.round((x + y) / 2 + (k(what) * 2 - 1) * R.wedSpread)))
  // 물려받기 — 하나하나 반반, 셋까지
  const inh = inheritOf(r, v.a, v.b)
  const traits: string[] = inh.traits.filter((t) => k(`t:${t}`) < R.wedTraitPass).slice(0, 3)
  // 혈통의 대박 — 부모 누구에게도 없던 한 등급 위 특성
  let surprise: string | undefined
  if (traits.length < 3 && k('surprise') < R.wedSurprise) {
    const pool = TRAITS.filter((t) => t.bad !== true && t.grade !== 'legend' && !inh.traits.includes(t.id))
    const at = pool.filter((t) => GRADE_RANK[t.grade] >= GRADE_RANK[inh.surpriseGrade])
    const from = at.length > 0 ? at : pool
    if (from.length > 0) {
      surprise = from[Math.floor(k('surprise-who') * from.length)]!.id
      traits.push(surprise)
    }
  }
  const title = (k('title') < 0.5 ? pa : pb).name.split(' ')
  const used = new Set([...Object.values(r.heroes), ...(r.growing ?? []).map((g) => g.hero)].map((h) => h.name.split(' ').slice(-1)[0]))
  const free = KID_NAMES.filter((n) => !used.has(n))
  const given = free.length > 0 ? free[Math.floor(k('name') * free.length)]! : KID_NAMES[Math.floor(k('name') * KID_NAMES.length)]!
  const name = title.length > 1 ? `${title[0]} ${given}` : given
  // 갓난아이는 아직 장수가 아니다 — 자라는 아이 칸에 두었다가 kidGrowSeasons 뒤에 장수로 (stepGrowing)
  const kid: Hero = {
    id, name, faction: v.faction, look: k('look') < 0.5 ? 'g' : 'w',
    mu: stat(pa.mu, pb.mu, 'mu'), tong: stat(pa.tong, pb.tong, 'tong'), ryak: stat(pa.ryak, pb.ryak, 'ryak'),
    chi: stat(pa.chi, pb.chi, 'chi'), deok: stat(pa.deok, pb.deok, 'deok'), uiri: stat(pa.uiri, pb.uiri, 'uiri'),
    traits, status: 'free', captor: null, at: home, post: null, bond: R.wedBond, parents: [v.a, v.b],
  }
  if (R.kidGrowSeasons > 0) (r.growing ??= []).push({ hero: kid, grown: r.season + seasons(r, R.kidGrowSeasons) })
  else r.heroes[id] = kid
  lines.push({ kind: 'birth', faction: v.faction, hero: id, a: v.a, b: v.b, ...(surprise !== undefined ? { surprise } : {}) })
}

/** 다 자란 아이가 장수로 나선다 — 그 나라가 없어졌으면 떠돌다 사라진다 */
function stepGrowing(r: Realm, lines: ReportLine[]): void {
  if (r.growing === undefined || r.growing.length === 0) return
  const ready = r.growing.filter((g) => g.grown <= r.season)
  if (ready.length === 0) return
  r.growing = r.growing.filter((g) => g.grown > r.season)
  for (const g of ready) {
    const home = homeOf(r, g.hero.faction)
    if (home === null || r.heroes[g.hero.id] !== undefined) continue
    r.heroes[g.hero.id] = { ...g.hero, at: home, came: r.season }
    lines.push({ kind: 'grown', faction: g.hero.faction, hero: g.hero.id })
  }
}

/** 때가 된 혼인의 열매 — 계절마다 (stepHeroes) */
function stepBirths(r: Realm, lines: ReportLine[]): void {
  stepGrowing(r, lines) // 먼저 — 이번 계절에 난 아이가 곧장 나서지 않게
  if (r.births === undefined || r.births.length === 0) return
  // 신혼에 떨어져 지냈으면 아이가 한 계절 늦어진다
  for (const v of r.births) {
    if (honeyLeft(r, v.a) > 0 && !together(r, v.a, v.b)) {
      v.due += seasons(r, 1)
      v.late = (v.late ?? 0) + 1
    }
  }
  const due = r.births.filter((v) => v.due <= r.season)
  if (due.length === 0) return
  r.births = r.births.filter((v) => v.due > r.season)
  for (const v of due) makeKid(r, v, lines)
}
