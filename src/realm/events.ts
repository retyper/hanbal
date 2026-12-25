/**
 * 사건 — 스토리텔러의 카드 (docs/realm/SYSTEMS.md §9 · 슬롯 ⑧ 사건 · ⑦ 점괘 · 림월드).
 *
 * 계절마다 우리 나라에 카드 한 장이 올 수 있다 (판의 `card`). 선택은 둘, 고르지 않으면 첫째(기본값).
 * 카드는 **한 계절 앞서 뽑아 둔다** (`cardNext`) — 그래서 점괘가 다음 계절 카드를 미리 볼 수 있다.
 * 점괘: 그 계절에 제사를 지냈거나 무당 핏줄 장수가 있으면 다음 계절 카드를 엿본다 — 맞을 때도, 틀릴 때도 있다 (omenRight).
 * 난세 단계가 높을수록 나쁜 카드가 잦다. 배우는 판은 카드가 없다. 남의 나라에는 카드가 오지 않는다 (판단은 우리 것).
 *
 * 순서: 1 명령 확정 때 이번 카드의 답을 건다 (resolveCard) → 7 가을걷이가 그해 배수(harvestMod)를 읽는다 → 11 계절을 넘긴 뒤 다음 카드를 편다 (stepCards).
 */
import { roll } from '../core/rng.ts'
import { isDry, monthly, perSeason, seasonIdx, seasonNo, seasonOf, seasons, yearOf } from './calendar.ts'
import { P } from '../tune/params.ts'
import { seatOmenMul } from './palace.ts'
import { festOpen, festSeatMul } from './festival.ts'
import { realmScale, wealthThreat } from './scale.ts'
import { CARDS, CARD_KINDS, QUARREL_WHYS, SEV_KINDS, cardFallback, type CardKind, type QuarrelWhy } from './data/cards.ts'
import { isRiverside } from './economy.ts'
import { HERO_POOL } from './data/heroes-pool.ts'
import { addFavor, favorOf } from './diplomacy.ts'
import { knownOf } from './discovery.ts'
import { addBond, addTie, canWed, hasTrait, homeOf, isRuler, poolPrice, postHero, tieOf, wed, wedCost } from './heroes.ts'
import { rivalOf } from './memory.ts'
import type { Card, GrowStat, Hero, Order, Realm, ReportLine } from './types.ts'

const byId = <T extends { id: string }>(xs: Iterable<T>): T[] => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

/** 우리 장수 가운데 다툴 수 있는 이 — 자유롭고 군주가 아니고 자리에 있는 이 */
const freeHeroes = (r: Realm, f: string): Hero[] =>
  byId(Object.values(r.heroes)).filter((h) => h.faction === f && h.status === 'free' && !isRuler(r, h.id) && !(h.awayUntil !== undefined && h.awayUntil >= r.season))
/** 산골 마을 — 산적이 노리는 우리 고을 (솔숲·높은 땅 표지가 있는 마을을 먼저 · 없으면 바다 아닌 아무 마을) */
const hillOf = (r: Realm, f: string): string | null => {
  const own = byId(Object.values(r.nodes)).filter((n) => n.owner === f && (n.kind === 'village' || n.kind === 'fort' || n.kind === 'ironMine'))
  return (own.find((n) => n.tags.includes('pines') || n.tags.includes('high')) ?? own[0])?.id ?? null
}
const portOf = (r: Realm, f: string): string | null => byId(Object.values(r.nodes)).find((n) => n.owner === f && n.kind === 'port')?.id ?? null
const bigNodes = (r: Realm, f: string): string[] =>
  byId(Object.values(r.nodes)).filter((n) => n.owner === f && n.kind !== 'sodo').sort((a, b) => b.hh - a.hh || (a.id < b.id ? -1 : 1)).map((n) => n.id)
const poolFree = (r: Realm): Hero[] => {
  const taken = new Set([...Object.keys(r.heroes), ...(r.wanderers ?? []).map((w) => w.hero.id), ...(r.expeditions ?? []).flatMap((e) => (e.got.kind === 'wanderer' ? [e.got.hero] : []))])
  return HERO_POOL.filter((h) => !taken.has(h.id))
}

/** 우리가 아는 이웃 나라 하나 (없으면 null) — 사건이 그 나라 이름으로 일어난다 */
function pickKnown(r: Realm, f: string, season: number, key: string): string | null {
  const known = knownOf(r, f).filter((x) => x !== f && r.factions[x] !== undefined).sort()
  return known.length > 0 ? known[Math.floor(roll(r.seed, season, key) * known.length)]! : null
}

/** 되풀이를 재는 열쇠 — 갈래 + 주인공 (둘이면 둘 · 순서 무관) */
function cardKey(c: Card): string {
  const who = [c.hero, c.hero2].filter((x): x is string => x !== undefined).sort().join('+')
  return who !== '' ? `${c.kind}:${who}` : c.kind
}

/** 그 계절에 올 수 있는 카드와 무게 */
function candidates(r: Realm, f: string, season: number): Array<{ card: Card; w: number }> {
  const y = seasonNo(r, season)
  const out: Array<{ card: Card; w: number }> = []
  const port = portOf(r, f)
  const hill = hillOf(r, f)
  const big = bigNodes(r, f)
  const heroes = freeHeroes(r, f)
  // 재물이 부르는 재해 — 우리가 커질수록 나쁜 일이 잦다 (쉬움 빼고 · 림월드 · 위원회 11-08)
  const threat = wealthThreat(r)
  const badMul = ((r.tier ?? 1) < 1 ? P.realm.easyBad : 1 + P.realm.cardTierBad * (Math.max(1, r.tier ?? 1) - 1)) * (1 + P.realm.wealthBad * threat)
  const add = (kind: CardKind, w: number, more: Partial<Card> = {}): void => {
    // 재해는 세기를 굴린다 — 작게 · 보통 · 크게 (난세가 높을수록 크게가 잦다 · 형 11-05)
    const R = P.realm
    const strong = Math.min(0.8, R.cardSevStrong + R.cardSevStrongTier * Math.max(0, (r.tier ?? 1) - 1) + R.wealthSevStrong * threat)
    const u = roll(r.seed, season, `card-sev:${kind}`)
    const sev: 1 | 2 | 3 | undefined = SEV_KINDS.has(kind) ? (u < R.cardSevWeak ? 1 : u > 1 - strong ? 3 : 2) : undefined
    const card: Card = { kind, season, ...(sev !== undefined ? { sev } : {}), ...more }
    const seen = r.cardSeen?.[cardKey(card)]
    const fresh = seen === undefined || season - seen >= seasons(r, P.realm.cardSeenSeasons)
    out.push({ card, w: w * (CARDS[kind].bad ? badMul * seatOmenMul(r, f) : 1) * (fresh ? 1 : P.realm.cardSeenMul) })
  }
  // 가뭄 든 해에는 풍년 조짐도 범람도 안 온다 — 하늘은 한 해에 한 얼굴
  if ((y === 0 || y === 1) && !isDry(r, season)) { add('drought', 1); add('bounty', 0.8) }
  if (y === 1) add('locust', 0.6)
  if ((y === 1 || y === 2) && big.length > 0) add('plague', 0.7, { node: big[0]! })
  // 강 범람 — 여름 장마 · 강가 고을이 있을 때 (가장 큰 강가 고을)
  const river = big.filter((id) => isRiverside(r, id))
  if (y === 1 && river.length > 0 && !isDry(r, season)) add('flood', P.realm.cardFloodW, { node: river[0]! })
  add('halo', 0.6)
  if (heroes.length >= 2) {
    const i = Math.floor(roll(r.seed, season, 'card-q1') * heroes.length)
    let j = Math.floor(roll(r.seed, season, 'card-q2') * (heroes.length - 1))
    if (j >= i) j++
    // 까닭 — 고을 맡기는 도읍 말고 우리 고을이 있을 때만 (그 고을 이름이 글에 들어간다)
    const cap = r.factions[f]?.capital
    const town = big.find((id) => id !== cap)
    const whys = QUARREL_WHYS.filter((w) => w !== 'town' || town !== undefined)
    const why: QuarrelWhy = whys[Math.floor(roll(r.seed, season, 'card-qwhy') * whys.length)]!
    // 다툼은 반으로 — 장수끼리 싸우기만 했다 (형 10-31)
    add('quarrel', 0.3, { hero: heroes[i]!.id, hero2: heroes[j]!.id, why, ...(why === 'town' ? { node: town! } : {}) })
  }
  // ── 좋은 것 둘 가운데 하나 (형 10-31 · EVENTS-1031.md)
  const G = P.realm.cardGoodW
  const pickOf = <T>(xs: readonly T[], key: string): T | undefined => (xs.length > 0 ? xs[Math.floor(roll(r.seed, season, key) * xs.length)] : undefined)
  if (y === 1) add('sowfest', P.realm.cardFestW) // 씨 뿌린 뒤 — 마한의 5월 제사
  if (y === 2 && !festOpen(r, f)) add('skyfest', P.realm.cardFestW) // 가을걷이 뒤 — 고구려 동맹 · 동예 무천 (10월) · 궁궐 3단부터는 제천 대회가 달에 맞춰 대신 온다 (festival.ts)
  if (y === 3 && heroes.length >= 2) add('hunt', G)
  // 스승과 제자 — 무예가 cardMentorGap 넘게 앞선 장수가 뒤진 장수를
  const pairsM: Array<readonly [Hero, Hero]> = []
  for (const a of heroes) for (const b of heroes) if (a.mu - b.mu >= P.realm.cardMentorGap) pairsM.push([a, b])
  const pm = pickOf(pairsM, 'card-mentor')
  if (pm !== undefined) add('mentor', G, { hero: pm[0].id, hero2: pm[1].id })
  // 맞수 — 같은 적장과 rivalMeet 번 넘게 맞선 우리 장수 (위원회 11-04 역사 ①)
  const rv = rivalOf(r, f)
  if (rv !== null) add('rival', P.realm.cardRivalW, { hero: rv.hero, hero2: rv.foe })
  const mine = byId(Object.values(r.nodes)).find((n) => n.owner === f && n.kind === 'ironMine')
  if (mine !== undefined) add('smith', G, { node: mine.id })
  const kin = pickOf(heroes, 'card-home')
  const home = homeOf(r, f)
  if (kin !== undefined && home !== null) add('homenews', G, { hero: kin.id, node: home })
  // 노래꾼 — 덕 높은 셋 가운데 굴려서 (위원회 11-04 F8 · 늘 같은 사람이었다)
  const bard = pickOf([...heroes].sort((a, b) => b.deok - a.deok || (a.id < b.id ? -1 : 1)).slice(0, 3), 'card-bard')
  if (bard !== undefined) add('song', G, { hero: bard.id })
  const well = pickOf(big, 'card-spring')
  if (well !== undefined) add('spring', G, { node: well })
  const giver = pickKnown(r, f, season, 'card-gift')
  if (giver !== null) add('gift', G, { from: giver })
  if (port !== null) {
    add('waship', 0.8, { node: port })
    add('pirates', 0.6, { node: port })
    if (y === 0 || y === 3) add('whale', 0.4, { node: port })
  }
  if (hill !== null) add('bandits', 0.6, { node: hill })
  // 망명자 — 떠돌이처럼 장수가 모자란 나라로 (형 10-24: "32년 넘기기만 했는데 장수가 17명" — 늘어난 장수의 7할이 이 카드였다)
  if (poolFree(r).length > 0) {
    const towns = Object.values(r.nodes).filter((n) => n.owner === f && n.kind !== 'sodo').length
    const need = Math.max(P.realm.wandererNeedMin, Math.min(1, ((towns + 1) / (heroes.length + 1)) * P.realm.wandererNeedMul))
    // 누가 오나 — 뽑을 때 정한다 (받기 전에 얼굴·재주를 본다) · 어디서 쫓겨났나 — 우리가 아는 이웃 나라 하나
    const pool = poolFree(r)
    const guest = pool[Math.floor(roll(r.seed, season, 'card-exile-who') * pool.length)]!.id
    const from = pickKnown(r, f, season, 'card-exile-from')
    add('exile', P.realm.cardExileW * need, { guest, ...(from !== null ? { from } : {}) })
  }
  if (Object.values(r.nodes).some((n) => n.kind === 'sodo')) {
    const from = pickKnown(r, f, season, 'card-fug-from')
    add('fugitive', 0.5, from !== null ? { from } : {})
  }
  // 연정 소문 — 혼인 안 한 우리 남녀 장수 둘 (핏줄·부부 아님)
  // 정이 tieCrush 만큼은 쌓인 둘에게만 — 아무나 엮지 않는다 (형 11-11: "정 쌓이기도 전에 난다") · 가장 가까운 둘 · 가까울수록 소문이 잘 난다
  const pairs: Array<readonly [string, string, number]> = []
  for (const x of heroes) for (const y of heroes) if (x.look === 'g' && y.look === 'w' && canWed(r, f, x.id, y.id)) {
    const tie = tieOf(r, x.id, y.id)
    if (tie >= P.realm.tieCrush) pairs.push([x.id, y.id, tie])
  }
  if (pairs.length > 0) {
    pairs.sort((p, q) => q[2] - p[2] || (p[0] < q[0] ? -1 : 1))
    const [a, b, tie] = pairs[0]!
    // 먼저 나오는 이를 반반으로 — 늘 사내가 앞이지 않게
    const swap = roll(r.seed, season, 'card-love-swap') < 0.5
    add('romance', P.realm.cardRomanceW * Math.min(2, tie / P.realm.tieLove + 0.5), { hero: swap ? b : a, hero2: swap ? a : b })
  }
  return out
}

/**
 * 2장 졸본만의 사건 — 정해진 계절에 반드시 온다 (점검 10-25: 장만의 이야기 사건이 없었다).
 * 엄리대수의 다리는 추격 때(둘째 계절) · 비류국의 고각은 송양이 아직 안 따를 때(다섯째 계절)
 */
function chapterCard(r: Realm, season: number): Card | null {
  const id = r.scenario?.id
  const at = (k: number): boolean => seasonIdx(r, season) === Math.round(k)
  const R = P.realm
  // 3장 주몽 — 엄리대수의 다리 · 비류국의 고각
  if (id === 'jumong' && r.player === 'goguryeo') {
    if (at(R.cardFishSeason)) return { kind: 'fishbridge', season }
    if (at(R.cardGogakSeason) && r.factions['biryuna'] !== undefined) return { kind: 'gogak', season }
  }
  // 1장 마한 · 2장 서라벌 · 4장 구지봉 · 5장 대무신왕 — 사서의 한 장면 (위원회 11-04 역사 ③)
  if (id === 'mahan' && r.player === 'baekje' && r.factions['mokji'] !== undefined) {
    if (at(R.cardMhScoldSeason)) return { kind: 'mhscold', season }
    if (at(R.cardMhHuntSeason)) return { kind: 'mhhunt', season }
  }
  if (id === 'seorabeol' && r.player === 'saro' && at(R.cardOpenGateSeason)) return { kind: 'opengate', season }
  if (id === 'gujibong' && r.player === 'garak' && at(R.cardRedSailSeason)) return { kind: 'redsail', season }
  if (id === 'daemusin' && r.player === 'goguryeo' && at(R.cardSelfPotSeason)) return { kind: 'selfpot', season }
  return null
}

/** 그 계절의 카드를 뽑는다 — 없을 수도 있다 (cardChance). 같은 판·같은 계절이면 같은 카드 */
export function drawCard(r: Realm, season: number): Card | null {
  const f = r.player
  if (f === undefined || r.region === 'tutorial') return null
  const ch = chapterCard(r, season)
  if (ch !== null) return ch
  if (roll(r.seed, season, 'card') >= P.realm.cardChance) return null
  const c = candidates(r, f, season)
  const sum = c.reduce((s, x) => s + x.w, 0)
  if (sum <= 0) return null
  let x = roll(r.seed, season, 'card-which') * sum
  for (const e of c) {
    if (x < e.w) return e.card
    x -= e.w
  }
  return c[c.length - 1]!.card
}

/** 카드를 펼 때 — 그새 장수가 떠났거나 포구를 잃었으면 그 카드는 오지 않는다 */
export function cardValid(r: Realm, c: Card): boolean {
  const f = r.player
  if (f === undefined) return false
  // 맞수는 둘째가 남의 장수 — 그 나라에서 아직 살아 있어야 한다 (위원회 11-04 역사 ①)
  for (const h of c.kind === 'rival' ? [c.hero] : c.grand === true ? [] : [c.hero, c.hero2]) {
    if (h === undefined) continue
    const x = r.heroes[h]
    if (x === undefined || x.faction !== f || x.status !== 'free') return false
  }
  if (c.kind === 'rival') { const y = c.hero2 !== undefined ? r.heroes[c.hero2] : undefined; if (y === undefined || y.faction === f || y.status !== 'free') return false }
  // 장 카드의 상대 나라가 그새 망했으면 안 편다 (sim-lens 11-04)
  if ((c.kind === 'mhscold' || c.kind === 'mhhunt') && r.factions['mokji'] === undefined) return false
  if (c.kind === 'gogak' && r.factions['biryuna'] === undefined) return false
  if (c.node !== undefined && r.nodes[c.node]?.owner !== f) return false
  if (c.kind === 'exile' && (poolFree(r).length === 0 || (c.guest !== undefined && !poolFree(r).some((h) => h.id === c.guest)))) return false
  if (c.kind === 'romance' && !canWed(r, f, c.hero ?? '', c.hero2 ?? '')) return false
  return true
}

const clampMorale = (v: number): number => Math.min(P.realm.moraleMax, v)

/**
 * 곡식 몫 — 창고에 비례하되 바닥이 있고, 사건마다 크기가 들쭉날쭉하다
 * (형: "적게요구하거나 약탈을 조금만 해가는놈들일수도 있겠지만 그것도 어느정도 크기가 다이나믹 했음")
 */
const grainCost = (r: Realm, have: number, share: number): number => {
  const R = P.realm
  const swing = R.cardSwingLo + (R.cardSwingHi - R.cardSwingLo) * roll(r.seed, r.season, 'card-amt')
  return Math.max(R.cardGrainMin, Math.round(have * share * swing))
}

/**
 * 다음에 거둘 해 — 가을걷이는 여름 끝에 거둔다. 거둔 뒤(가을·겨울)에 걸면 이듬해 몫이다
 * (12-25 조사: 가을·겨울에 고른 「가을걷이 +n%」 가 이미 지난 해에 걸려 0 이었다)
 */
export function harvestYear(r: Realm): number {
  const s = seasonOf(r)
  return yearOf(r) + (s === 'autumn' || s === 'winter' ? 1 : 0)
}

export function setHarvest(r: Realm, f: string, mul: number, year: number = harvestYear(r)): void {
  const had = r.harvestMod?.[f]
  ;(r.harvestMod ??= {})[f] = { year, mul: had !== undefined && had.year === year ? had.mul * mul : mul }
}

/**
 * 사건 답 하나가 하는 일 — 엔진(resolveCard)이 거는 것과 화면이 보이는 것이 **같은 셈**이다
 * (형 10-25: "이벤트들 발생할 때는 확률이랑 얻게 되거나 잃게 되는 거 이미지랑 숫자로 확실하게 보여줘야겠는데?" · ODDS.md 원칙 3).
 * 곡식·쇠는 + 들어온다 · − 나간다 (나갈 때는 창고에 있는 만큼만)
 */
export interface CardFx {
  readonly grain?: number
  readonly iron?: number
  /** 그해 가을걷이 배수 (0.85 = 15% 덜 거둔다) */
  readonly harvest?: number
  /** 한 해 동안 쇠부리터 산출 배수 (대장장이의 새 틀) */
  readonly ironYear?: number
  /** 우리 군대 사기 + */
  readonly morale?: number
  /** 우리 장수 모두의 정 ± */
  readonly bond?: number
  /** 장수 하나하나의 정 — 다툼 */
  readonly bonds?: ReadonlyArray<readonly [hero: string, d: number]>
  /** 고을마다 잃는 집 */
  readonly hurt?: ReadonlyArray<readonly [node: string, hh: number]>
  /** 우리 고을마다 경계 + */
  readonly watch?: number
  /** 그 나라들의 호감 ± — 갈래마다 (내놓으라는 나라는 오르고 다른 나라는 내린다) */
  readonly favor?: ReadonlyArray<{ readonly to: readonly string[]; readonly d: number }>
  /** 두 장수를 혼인시킨다 (연정 소문 · heroes.wed — 혼례 곡식이 든다) */
  readonly wed?: readonly [string, string]
  /** 그 나라 군대의 사기가 꺾인다 */
  readonly foe?: { readonly faction: string; readonly d: number }
  /** 새로 오는 장수 */
  readonly join?: string
  /** 고을마다 느는 집 (고향 소식 · 새 샘) */
  readonly gain?: ReadonlyArray<readonly [node: string, hh: number]>
  /** 한 장수의 능력치가 오른다 (스승과 제자) — 판 안에서 자란 몫(grown)으로 센다 */
  readonly stat?: readonly [hero: string, stat: GrowStat, n: number]
  /** 남의 장수의 원한이 한 겹 풀린다 (맞수에게 술 한 동이 · 담판·회유가 쉬워진다) */
  readonly soothe?: string
  /** 두 장수 사이의 친밀 ± (heroes.ties · 스승과 제자 · 다툼의 앙금 · 위원회 11-04 F7·F12) */
  readonly ties?: ReadonlyArray<readonly [a: string, b: string, d: number]>
  /** 이름난 궁수가 떠돌이로 도읍을 찾아온다 (제천 대회 활쏘기) — 떠돌이 명단의 그 사람 */
  readonly wander?: string
  /** 남의 장수의 마음이 기운다 — 마음의 벽(resistOf)이 깎인다 (제천 대회 장수 겨루기) */
  readonly lean?: readonly [hero: string, n: number]
}

export interface CardPlan {
  /** 틀림없이 일어나는 것 */
  readonly sure: CardFx
  /** 굴리는 답이면 이룰 확률 — 판정은 roll(card-res:{kind}:{die}) < chance. 굴리지 않으면 없다 */
  readonly chance?: number
  readonly die?: string
  readonly win?: CardFx
  readonly lose?: CardFx
  /** 보고 줄에 남길 장수 — 다툼에서 편든 이 · 들어온 망명자 */
  readonly hero?: string
  /**
   * 손으로 쏘는 답이다 (바다도적 막기 · SNIPE §0-9) — 아직 안 쐈으면 win(다 막으면)·lose(첫 물결에서 지면)만 보인다.
   * 쏜 뒤(held 를 넘기면)에는 sure 에 그 결과가 들고 good 이 정해진다. 굴림이 없다
   */
  readonly hand?: true
  readonly good?: boolean
}

/** 바다도적 막기 — 다 막으면 도적의 쇠 × cardPirateWinMul · 못 막으면 막은 물결마다 잃는 몫이 cardPirateHoldCut 씩 준다 */
export function pirateLossMul(held: number): number {
  return Math.max(0, 1 - Math.max(0, Math.floor(held)) * P.realm.cardPirateHoldCut)
}

/** 바다도적 막기에 넘길 것 — 시드(계절·포구) · 포구 장수의 무예 · 포구 경계 · 세기 (판 쪽 src/pirate/waves.ts 가 목책·근력으로 바꾼다) */
export function pirateMission(r: Realm, c: Card): { seed: number; mu: number; watch: number; sev: number } {
  const node = c.node ?? ''
  let seed = (r.seed ^ Math.imul(c.season + 1, 2654435761) ^ (c.kind === 'bandits' ? 0x51ed270b : 0x9e3779b9)) >>> 0
  for (const ch of node) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0
  return { seed, mu: postHero(r, node)?.mu ?? 0, watch: r.watch[node]?.alert ?? 0, sev: c.sev ?? 2 }
}

/**
 * 이 답을 고르면 무엇이 되나 — 화면은 이것을 아이콘·숫자로, 엔진은 이것을 그대로 건다 (어긋날 수 없게 한 셈).
 * have — 카드가 걸릴 때의 창고 (화면은 이번 계절 명령을 뺀 남은 것을 넘긴다 · 카드는 명령 뒤에 걸린다)
 */
export function cardPreview(r: Realm, c: Card, pick: 0 | 1 | 2, have?: { readonly grain: number; readonly iron: number }, held?: number, perfect?: boolean): CardPlan | null {
  const f = r.player
  if (f === undefined) return null
  const R = P.realm
  const st = have ?? r.stock[f] ?? { grain: 0, iron: 0 }
  const cost = (share: number): number => -Math.min(st.grain, grainCost(r, st.grain, share))
  // 들어오는 몫은 나라 크기만큼 바닥이 오른다 — 창고가 비어 있어도 큰 나라에 푼돈이 오지 않게 (형 12-25 「누구 코에 붙임」)
  const earn = (share: number): number => Math.max(grainCost(r, st.grain, share), Math.round(R.cardGainMin * realmScale(r, f)))
  const hurt = (nodes: readonly string[], share: number): Array<readonly [string, number]> =>
    nodes.flatMap((id) => (r.nodes[id] !== undefined ? [[id, Math.round(r.nodes[id]!.hh * share)] as const] : []))
  const cheer: CardFx = { morale: R.cardMorale, bond: R.cardBond }
  // 재해의 세기 — 작으면 피해가 줄고 맞서기·빌기가 쉽다 · 크면 거꾸로 (형 11-05) · 세기 없는 카드(옛 저장)는 보통
  const m = c.sev === 1 ? R.cardSevWeakMul : c.sev === 3 ? R.cardSevStrongMul : 1
  const less = (mul: number): number => 1 - (1 - mul) * m // 가을걷이 곱(1 아래)의 모자람을 세기만큼
  const ok = (p: number): number => Math.max(0.05, Math.min(0.95, p - (((c.sev ?? 2) - 2) * R.cardSevOkShift)))
  switch (c.kind) {
    case 'drought':
      return { sure: pick === 0 ? { grain: cost(R.cardDroughtPray * m), harvest: less(R.cardDroughtPrayMul) } : { grain: cost(R.cardDroughtDam * m), harvest: less(R.cardDroughtDamMul) } }
    case 'bounty':
      // 크게 잔치한다 — 풍년 몫을 먹는다: 곡식은 안 들고 가을걷이가 조금 · 사기와 정이 크게 (위원회 11-04 F3 · 창고에 늘 밀렸다)
      return { sure: pick === 0 ? { harvest: R.cardBountyMul } : { harvest: R.cardBountyFeastMul, morale: R.cardSkyMorale, bond: R.cardBountyFeastBond } }
    case 'locust':
      if (pick === 0) return { sure: { harvest: less(R.cardLocustBurnMul) } }
      // 산천에 빈다 — 『삼국사기』 파사이사금 30년 「王遍祭山川，以祈禳之，蝗滅」 · 곡식을 조금 바치고, 흔히 메뚜기가 사라진다 (형 10-24)
      return { sure: { grain: cost(R.cardLocustPray) }, chance: ok(R.cardLocustOk), die: 'wait', win: {}, lose: { harvest: less(R.cardLocustFailMul) } }
    case 'plague':
      if (pick === 0) return { sure: { hurt: hurt([c.node!], R.cardPlagueShut * m), grain: cost(R.cardPlagueShutGrain * m) } }
      return { sure: {}, chance: ok(R.cardPlagueOk), die: 'spread', win: {}, lose: { hurt: hurt(bigNodes(r, f).slice(0, 2), R.cardPlagueHit * m) } }
    case 'flood': {
      // 둑을 쌓는다 — 곡식이 들고 집은 조금만 잃는다 · 기다린다 — 강가 고을마다 집을 잃지만 물이 빠진 들에 새 흙이 앉아 그해 가을걷이가 는다 (클수록 둘 다 크다 · 문명의 범람원)
      if (pick === 0) return { sure: { grain: cost(R.cardFloodDam * m), hurt: hurt([c.node!], R.cardFloodDamHurt * m) } }
      const banks = bigNodes(r, f).filter((id) => isRiverside(r, id))
      return { sure: { hurt: hurt(banks, R.cardFloodHit * m), harvest: 1 + R.cardFloodRich * m } }
    }
    case 'halo':
      // 길조라 외친다 — 밖에 군대가 없으면 사기 대신 장수들 정 (위원회 11-04 F9 · 군대가 없으면 0 이었다)
      return { sure: pick === 0 ? (Object.values(r.armies).some((a) => a.faction === f) ? { morale: R.cardMorale } : { bond: R.cardBond }) : { watch: R.cardHaloWatch } }
    case 'quarrel': {
      // 침묵 — 둘이 스스로 풀면 아무 일 없고, 앙금이 남으면 둘 다 군장이 외면했다고 서운해한다 (형 10-29: "침묵하는데 정이 오를 일이 뭐가 있지")
      if (pick === 2) {
        const both = (d: number): CardFx => ({ bonds: [[c.hero!, d], [c.hero2!, d]] })
        return { sure: {}, chance: R.cardQuarrelHushOk, die: 'hush', win: { ties: [[c.hero!, c.hero2!, R.cardQuarrelMendTie]] }, lose: both(-R.cardQuarrelHush) } // 풀리면 스스로 가까워진다 (위원회 11-04 F12)
      }
      const [win, lose] = pick === 0 ? [c.hero!, c.hero2!] : [c.hero2!, c.hero!]
      // 편들면 둘 사이에 앙금이 남는다 (위원회 11-04 F12)
      return { sure: { bonds: [[win, R.cardQuarrel], [lose, -R.cardQuarrel]], ties: [[win, lose, -R.cardQuarrelGrudge]] }, hero: win }
    }
    case 'waship':
      if (pick === 0) {
        const n = Math.min(Math.floor(st.iron), Math.max(R.cardIronSellMin, Math.round(st.iron * R.cardIronSellShare)))
        return { sure: { iron: -n, grain: n * R.cardIronSell } }
      } else {
        const g = -cost(R.cardIronBuyShare)
        return { sure: { grain: -g, iron: Math.round(g / R.cardIronBuy) } }
      }
    case 'pirates':
    case 'bandits':
      if (pick === 0) return { sure: { grain: cost(R.cardPirateRansom * m) } }
      // 맞선다 — 바다도적 막기 판에서 직접 쏜다 (SNIPE §0-9 · 형 11-08). 굴림 없이 막은 물결 수로 정해진다
      if (pick === 1) {
        const win: CardFx = { iron: Math.round(R.cardPirateIron * m * R.cardPirateWinMul * realmScale(r, f)) }
        // 흠 없이 막으면 두목을 사로잡는다 — 보통 배수 대신 곱절 (cardPiratePerfectMul)
        const grand: CardFx = { iron: Math.round(R.cardPirateIron * m * R.cardPiratePerfectMul * realmScale(r, f)) }
        const lose = (h: number): CardFx => ({ hurt: hurt([c.node!], R.cardPirateHit * pirateLossMul(h)), grain: cost(R.cardPirateLoss * pirateLossMul(h)) })
        if (held === undefined) return { sure: {}, hand: true, win, lose: lose(0) }
        return held >= 3 ? { sure: perfect === true ? grand : win, good: true } : { sure: lose(held), good: false }
      }
      // 장수에게 맡긴다 — 옛 굴림 그대로: 포구를 맡은 장수와 경계가 이길 가망을 올린다 (위원회 11-04 F10 · 통제 원칙)
      return { sure: {}, chance: Math.min(R.cardPirateMax, ok(R.cardPirateOk) + (postHero(r, c.node!) !== null ? R.cardPirateChief : 0) + (r.watch[c.node!]?.alert ?? 0) * R.cardPirateWatch), die: 'fight', win: { iron: Math.round(R.cardPirateIron * m * realmScale(r, f)) }, lose: { hurt: hurt([c.node!], R.cardPirateHit), grain: cost(R.cardPirateLoss) } }
    case 'exile': {
      // 돌려보낸다 — 쫓아낸 나라가 우리를 좋게 본다 · 받으면 그 나라가 노한다 (위원회 11-04 F5 · 돌려보내기가 아무 일 없어 늘 밀렸다)
      if (pick === 1) return { sure: c.from !== undefined ? { favor: [{ to: [c.from], d: R.cardExileReturnFavor }] } : {} }
      const pool = poolFree(r)
      const p = c.guest !== undefined ? pool.find((h) => h.id === c.guest) : pool[Math.floor(roll(r.seed, r.season, `card-res:${c.kind}:who`) * pool.length)]
      return p !== undefined && homeOf(r, f) !== null ? { sure: { grain: cost(R.cardExileCost), join: p.id, ...(c.from !== undefined ? { favor: [{ to: [c.from], d: -R.cardFavorDown }] } : {}) }, hero: p.id } : { sure: {} }
    }
    case 'fugitive': {
      // 내놓으라는 나라가 있으면 — 법을 지키면 그 나라만 노하고, 넘겨주면 그 나라는 반기고 다른 나라들이 법을 깼다고 본다
      if (c.from !== undefined) {
        const others = knownOf(r, f).filter((x) => x !== c.from)
        return pick === 0
          ? { sure: { favor: [{ to: [c.from], d: -R.cardFavorDown }], bond: R.cardFugitiveBond } }
          : { sure: { grain: earn(R.cardFugitiveGrain), favor: [{ to: [c.from], d: R.cardFavorUp }, ...(others.length > 0 ? [{ to: others, d: -R.cardFavorDown }] : [])] } }
      }
      return pick === 0
        ? { sure: { favor: [{ to: knownOf(r, f), d: R.cardFavorUp }], bond: R.cardFugitiveBond } }
        : { sure: { grain: earn(R.cardFugitiveGrain), favor: [{ to: knownOf(r, f), d: -R.cardFavorDown }] } }
    }
    case 'romance': {
      const both = (d: number): CardFx => ({ bonds: [[c.hero!, d], [c.hero2!, d]] })
      if (pick === 0) return { sure: { grain: -Math.min(st.grain, wedCost(r, c.hero!, c.hero2!)), wed: [c.hero!, c.hero2!] }, hero: c.hero! }
      if (pick === 1) return { sure: {}, chance: R.cardRomanceOk, die: 'love', win: both(R.cardRomanceBond), lose: {} }
      // 떼어 놓는다 — 군기가 선다 (위원회 11-04 F1 · does 에 적어 놓고 셈에 없었다)
      return { sure: { ...both(-R.cardRomanceSplit), morale: R.cardRomanceDrill } }
    }
    case 'whale':
      return { sure: pick === 0 ? { grain: Math.max(Math.round(R.cardWhaleMin * realmScale(r, f)), earn(R.cardWhaleShare)) } : cheer }
    // ── 좋은 것 둘 가운데 하나 (형 10-31)
    case 'sowfest':
      return { sure: pick === 0 ? cheer : { harvest: R.cardSowMul } }
    case 'skyfest':
      if (c.grand === true) return grandFest(r, f, c, pick, held)
      // 이웃을 부른다 — 잔치를 여니 곡식이 든다 (위원회 11-04 F4 · 공짜였다)
      return { sure: pick === 0 ? { grain: cost(R.cardFeastGrain), favor: [{ to: knownOf(r, f).filter((x) => x !== f), d: R.cardSkyGuestFavor }] } : { morale: R.cardSkyMorale } }
    case 'hunt':
      return { sure: pick === 0 ? cheer : { grain: earn(R.cardGoodGrain) } }
    // ── 장마다 사서의 한 장면 (위원회 11-04 역사 ③)
    case 'mhscold':
      return { sure: pick === 0 ? { favor: [{ to: ['mokji'], d: R.cardChapFavor }] } : { watch: R.cardHaloWatch, favor: [{ to: ['mokji'], d: -R.cardFavorDown }] } }
    case 'mhhunt':
      return { sure: pick === 0 ? { foe: { faction: 'mokji', d: R.cardChapFoeMorale } } : cheer }
    case 'opengate':
      return { sure: pick === 0 ? { favor: [{ to: knownOf(r, f).filter((x) => x !== f), d: R.cardSkyFavor }], bond: R.cardBond } : { watch: R.cardHaloWatch } }
    case 'redsail':
      if (pick === 0) return { sure: {}, chance: R.cardRedSailOk, die: 'greet', win: { bond: R.cardChapBond, morale: R.cardSkyMorale }, lose: {} }
      return { sure: { grain: cost(R.cardFeastGrain), bond: R.cardChapBond, morale: R.cardSkyMorale } }
    case 'selfpot': {
      if (pick === 0) return { sure: { grain: earn(R.cardChapGrain) } }
      const pool = poolFree(r)
      const p = pool[Math.floor(roll(r.seed, r.season, 'card-res:selfpot:who') * pool.length)]
      return p !== undefined && homeOf(r, f) !== null ? { sure: { join: p.id }, hero: p.id } : { sure: { bond: R.cardBond } }
    }
    case 'rival': {
      // 도전장 — 다음에 만나면 결판 · 그 장수가 칼을 간다(무예 +) · 술 한 동이 — 곡식을 내어 원한을 풀고 그 나라 호감 (뒤에 데려오기 쉽게)
      if (pick === 0) return { sure: { stat: [c.hero!, 'mu', R.cardMentorStat], bonds: [[c.hero!, R.cardRivalBond]] }, hero: c.hero! }
      const foeF = r.heroes[c.hero2!]?.faction
      return { sure: { grain: cost(R.cardRivalWine), soothe: c.hero2!, ...(foeF !== undefined ? { favor: [{ to: [foeF], d: R.cardRivalFavor }] } : {}) } }
    }
    case 'mentor':
      return pick === 0
        ? { sure: { stat: [c.hero2!, 'mu', R.cardMentorStat] }, hero: c.hero2! }
        // 함께 다니게 한다 — 두 장수 사이가 가까워진다(친밀 ties) · 군장과의 정도 조금 (위원회 11-04 F7 · 「두 장수의 정」이라 써 놓고 군장 정에 적었다)
        : { sure: { ties: [[c.hero!, c.hero2!, R.cardMentorTie]], bonds: [[c.hero!, R.cardMentorBond], [c.hero2!, R.cardMentorBond]] } }
    case 'smith':
      // 둘 다 나라와 함께 커지는 몫으로 — 한 해 쇠 산출 · 그해 가을걷이 (형 12-25)
      return { sure: pick === 0 ? { iron: Math.round(R.cardSmithIron * realmScale(r, f)), ironYear: R.cardSmithIronMul } : { harvest: R.cardSmithHarvestMul } }
    case 'homenews': {
      const n = r.nodes[c.node!]
      const add = n !== undefined ? Math.max(R.cardHomeMin, Math.round(n.hh * R.cardHomeShare)) : 0
      // 받아들인다 — 사람을 먹이니 곡식이 든다 (위원회 11-04 F6)
      return pick === 0 ? { sure: { gain: [[c.node!, add]], grain: cost(R.cardExileCost) } } : { sure: { bonds: [[c.hero!, R.cardHomeBond]] }, hero: c.hero! }
    }
    case 'song':
      return { sure: pick === 0 ? { morale: R.cardMorale } : { favor: [{ to: knownOf(r, f).filter((x) => x !== f), d: R.cardSkyFavor }] }, hero: c.hero! }
    case 'spring': {
      const n = r.nodes[c.node!]
      const add = n !== undefined ? Math.max(R.cardHomeMin, Math.round(n.hh * R.cardHomeShare)) : 0
      return { sure: pick === 0 ? { gain: [[c.node!, add]] } : { harvest: R.cardSowMul } }
    }
    case 'gift':
      // 크게 답례하면 곡식이 나간다 — 받은 선물보다 크게 (형 11-04: "후하게 대접한다에 돈 쓰는 게 없이 친해지기만 함")
      return { sure: pick === 0 ? { grain: earn(R.cardGoodGrain) } : { grain: cost(R.cardGiftReturn), favor: [{ to: c.from !== undefined ? [c.from] : [], d: R.cardGiftFavor }] } }
    case 'fishbridge':
      // 나루를 끊는다 — 쫓던 동부여 군대의 기가 꺾인다 · 알린다 — 우리 기운이 오른다
      return { sure: pick === 0 ? { foe: { faction: 'buyeo', d: R.cardFishMorale } } : cheer }
    case 'gogak':
      // 『삼국사기』 동명성왕 2년 — 부분노가 비류국의 고각을 가져와 송양이 감히 다투지 못했다 · 들키면 노한다
      if (pick === 1) return { sure: { favor: [{ to: ['biryuna'], d: R.cardGogakFavor }] } }
      return { sure: {}, chance: R.cardGogakOk, die: 'steal', win: { foe: { faction: 'biryuna', d: R.cardGogakMorale } }, lose: { favor: [{ to: ['biryuna'], d: -R.cardGogakAngry }] } }
  }
}

/** 제천 대회의 답 — 활쏘기(0)·장수 겨루기(1)는 놀이 결과(held 1 이김 · 0 짐)로 · 노래와 춤(2)은 놀이 없이. 천군이 앉았으면 몫이 커진다 */
function grandFest(r: Realm, f: string, c: Card, pick: 0 | 1 | 2, held?: number): CardPlan {
  const R = P.realm
  const mul = festSeatMul(r, f)
  const cap = r.factions[f]?.capital
  const song: CardFx = { bond: Math.round(R.festSongBond * mul), ...(cap !== undefined && r.nodes[cap] !== undefined ? { gain: [[cap, Math.max(R.cardHomeMin, Math.round(r.nodes[cap]!.hh * R.festSongGain * mul))]] } : {}) }
  const me = c.hero !== undefined ? r.heroes[c.hero] : undefined
  const foe = c.hero2 !== undefined ? r.heroes[c.hero2] : undefined
  const duelOk = me !== undefined && me.faction === f && me.status === 'free' && foe !== undefined && foe.faction !== f && foe.status === 'free'
  if (pick === 0) {
    const favor = (d: number): Array<{ readonly to: readonly string[]; readonly d: number }> => (c.from !== undefined ? [{ to: [c.from], d: Math.round(d * mul) }] : [])
    const win: CardFx = { ...(c.guest !== undefined ? { wander: c.guest } : {}), favor: favor(R.festArcherFavor) }
    const lose: CardFx = { favor: favor(R.festArcherFavor / 2) }
    if (held === undefined) return { sure: {}, hand: true, win, lose }
    return held >= 1 ? { sure: win, good: true } : { sure: lose, good: false }
  }
  if (pick === 1 && duelOk) {
    const win: CardFx = { lean: [c.hero2!, R.festDuelLean * mul], morale: R.festDuelMorale * mul }
    const lose: CardFx = { morale: -R.festDuelLoseMorale }
    if (held === undefined) return { sure: {}, hand: true, win, lose }
    return held >= 1 ? { sure: win, good: true } : { sure: lose, good: false }
  }
  return { sure: song }
}

/** 한 갈래의 일을 판에 건다 — 실제로 오간 곡식·쇠·집을 tally 에 */
function applyFx(r: Realm, f: string, fx: CardFx, tally: { grain: number; iron: number; hh: number }, lines: ReportLine[]): void {
  const R = P.realm
  const st = (r.stock[f] ??= { grain: 0, iron: 0 })
  if (fx.grain !== undefined) { const d = Math.max(-st.grain, fx.grain); st.grain += d; tally.grain += d }
  if (fx.iron !== undefined) { const d = Math.max(-st.iron, fx.iron); st.iron += d; tally.iron += d }
  for (const [id, d] of fx.hurt ?? []) { const n = r.nodes[id]; if (n !== undefined) { n.hh -= d; tally.hh -= d } }
  for (const [id, d] of fx.gain ?? []) { const n = r.nodes[id]; if (n !== undefined && n.owner === f) { n.hh += d; tally.hh += d } }
  if (fx.stat !== undefined) {
    const [id, s, d] = fx.stat
    const h = r.heroes[id]
    if (h !== undefined && h.status === 'free') {
      h[s] += d
      ;(h.grown ??= {})[s] = (h.grown[s] ?? 0) + d
      lines.push({ kind: 'grow', hero: id, stat: s })
    }
  }
  if (fx.harvest !== undefined) setHarvest(r, f, fx.harvest)
  if (fx.ironYear !== undefined) (r.ironYear ??= {})[f] = { until: r.season + seasons(r, 4), mul: fx.ironYear }
  if (fx.morale !== undefined) for (const a of Object.values(r.armies)) if (a.faction === f) a.morale = clampMorale(a.morale + fx.morale)
  if (fx.bond !== undefined) for (const h of freeHeroes(r, f)) addBond(r, h, fx.bond, lines)
  for (const [id, d] of fx.bonds ?? []) { const h = r.heroes[id]; if (h !== undefined) addBond(r, h, d, lines) }
  if (fx.watch !== undefined) for (const n of Object.values(r.nodes)) if (n.owner === f) { const w = (r.watch[n.id] ??= { alert: 0, lull: 0 }); w.alert = Math.min(1, w.alert + fx.watch) }
  for (const fv of fx.favor ?? []) for (const o of fv.to) addFavor(r, f, o, fv.d)
  for (const [a, b, d] of fx.ties ?? []) addTie(r, a, b, d)
  if (fx.soothe !== undefined) { const y = r.heroes[fx.soothe]; if (y !== undefined && (y.grudge ?? 0) > 0) y.grudge = Math.max(0, y.grudge! - 1) }
  if (fx.wed !== undefined) {
    const g0 = st.grain
    if (wed(r, { kind: 'wed', faction: f, a: fx.wed[0], b: fx.wed[1] }, lines)) tally.grain += st.grain - g0
  }
  if (fx.foe !== undefined) for (const a of Object.values(r.armies)) if (a.faction === fx.foe.faction) a.morale = Math.max(Math.min(a.morale, R.cardFishFloor), a.morale - fx.foe.d)
  if (fx.wander !== undefined) {
    const p = HERO_POOL.find((h) => h.id === fx.wander)
    const at = r.factions[f]?.capital
    if (p !== undefined && at !== undefined && r.heroes[p.id] === undefined && !(r.wanderers ?? []).some((w) => w.hero.id === p.id)) {
      ;(r.wanderers ??= []).push({ hero: structuredClone(p), node: at, until: r.season + seasons(r, R.wandererStay * R.festArcherStayMul), price: Math.round(poolPrice(p) * R.festArcherPriceMul) })
      ;(r.poolUsed ??= []).push(p.id)
    }
  }
  if (fx.lean !== undefined) { const y = r.heroes[fx.lean[0]]; if (y !== undefined) y.lean = (y.lean ?? 0) + fx.lean[1] }
  if (fx.join !== undefined) {
    const p = HERO_POOL.find((h) => h.id === fx.join)
    const at = homeOf(r, f)
    if (p !== undefined && at !== null) r.heroes[p.id] = { ...structuredClone(p), faction: f, status: 'free', captor: null, at, post: null, bond: R.bondHired }
  }
}

/** 1 — 이번 계절 카드의 답을 건다. 고르지 않았으면 cardFallback (첫째 · 망명자는 돌려보낸다 · 장수 다툼은 침묵) */
export function resolveCard(r: Realm, orders: readonly Order[], lines: ReportLine[]): void {
  const c = r.card
  const f = r.player
  if (c === undefined || c === null || f === undefined) return
  r.card = null
  if (c.season !== r.season || !cardValid(r, c)) return
  // 본 카드 — 같은 갈래·같은 사람은 한동안 덜 온다 (위원회 11-04 F13 · 같은 연정·같은 고향 소식이 열 판에 넷꼴로 되풀이)
  ;(r.cardSeen ??= {})[cardKey(c)] = r.season
  const o = orders.find((x): x is Extract<Order, { kind: 'card' }> => x.kind === 'card' && x.faction === f)
  // 고르지 않으면 첫째 — 다만 망명자는 돌려보낸다 (가만히 있는데 장수가 느는 일이 없게 · 받으려면 눌러서) · 장수 다툼은 침묵
  const n = CARDS[c.kind].opts.length
  const grand = c.kind === 'skyfest' && c.grand === true
  let pick: 0 | 1 | 2 = o !== undefined && o.pick < (grand ? 3 : n) ? o.pick : o !== undefined ? 0 : cardFallback(c.kind, grand)
  // 손으로 쏘는 답(바다도적 막기)을 골랐는데 판을 안 쐈으면(옛 초안 · 쏘지 않고 닫음) 장수에게 맡긴다 (굴림)
  const perfect = o?.perfect === true
  const held = o !== undefined && typeof o.held === 'number' && Number.isFinite(o.held) ? Math.max(0, Math.min(3, Math.floor(o.held))) : undefined
  if (held === undefined && cardPreview(r, c, pick)?.hand === true) pick = 2
  const plan = cardPreview(r, c, pick, undefined, held, perfect)!
  const tally = { grain: 0, iron: 0, hh: 0 }
  const armies = Object.values(r.armies).map(a => ({ army: a, morale: a.morale }))
  const favorBefore = Object.keys(r.factions).filter(o => o !== f).map(o => [o, favorOf(r, f, o)] as const)
  const bondBefore = freeHeroes(r, f).map(h => ({ hero: h, bond: h.bond ?? 0 }))
  const harvestBefore = r.harvestMod?.[f]
  const watchBefore = Object.values(r.nodes).filter(n => n.owner === f).map(n => [n.id, r.watch[n.id]?.alert ?? 0] as const)
  const newHero = plan.sure.join
  const wasRecruited = newHero !== undefined && r.heroes[newHero] !== undefined
  applyFx(r, f, plan.sure, tally, lines)
  let good: boolean | undefined = plan.good
  if (plan.chance !== undefined) {
    good = roll(r.seed, r.season, `card-res:${c.kind}:${plan.die}`) < plan.chance
    const fx = good ? plan.win : plan.lose
    if (fx !== undefined) applyFx(r, f, fx, tally, lines)
  }
  const { grain, iron, hh } = tally
  const hero = plan.hero
  const largest = (values: readonly number[]) => values.reduce((max, d) => Math.abs(d) > Math.abs(max) ? d : max, 0)
  const morale = Math.round(100 * largest(armies.filter(x => x.army.faction === f).map(x => x.army.morale - x.morale)))
  const foeMorale = Math.round(100 * largest(armies.filter(x => x.army.faction !== f).map(x => x.army.morale - x.morale)))
  const favor = Math.round(largest(favorBefore.map(([o, was]) => favorOf(r, f, o) - was)))
  const bond = Math.round(largest(bondBefore.map(x => (x.hero.bond ?? 0) - x.bond)))
  const watch = Math.round(100 * largest(watchBefore.map(([id, alert]) => (r.watch[id]?.alert ?? 0) - alert)))
  const joined = newHero !== undefined && !wasRecruited && r.heroes[newHero] !== undefined ? newHero : undefined
  const harvestNow = r.harvestMod?.[f]
  const harvest = harvestNow !== undefined ? Math.round((harvestNow.mul - 1) * 100) : 0
  lines.push({
    kind: 'card', faction: f, card: c.kind, pick, ...(grand ? { grand: true as const } : {}), ...(c.why !== undefined ? { why: c.why } : {}),
    ...(plan.good !== undefined && held !== undefined ? { held } : {}),
    ...(plan.good === true && perfect && held === 3 ? { perfect: true } : {}),
    ...(grain !== 0 ? { grain } : {}), ...(iron !== 0 ? { iron } : {}), ...(hh !== 0 ? { hh } : {}),
    ...(morale !== 0 ? { morale } : {}), ...(foeMorale !== 0 ? { foeMorale } : {}), ...(favor !== 0 ? { favor } : {}), ...(bond !== 0 ? { bond } : {}),
    ...(harvestNow !== harvestBefore ? { harvest } : {}), ...(watch !== 0 ? { watch } : {}), ...(joined !== undefined ? { joined } : {}),
    ...(good !== undefined ? { good } : {}), ...(hero !== undefined ? { hero } : {}), ...(c.node !== undefined ? { node: c.node } : {}),
  })
}

/** 점괘를 볼 수 있나 — 이번 계절에 제사를 지냈거나 무당 핏줄 장수가 있다 */
function canDivine(r: Realm, f: string, lines: readonly ReportLine[]): { ok: boolean; shaman: boolean } {
  const shaman = freeHeroes(r, f).some((h) => hasTrait(h, 'shaman')) || Object.values(r.heroes).some((h) => h.faction === f && h.status === 'free' && hasTrait(h, 'shaman'))
  // 달 시계 — 막 지난 계절의 어느 달이든 제사를 지냈으면 (stepCards 는 새 계절 첫 턴에 돈다)
  const rite = monthly(r) ? r.riteSeason?.[f] === seasonIdx(r) - 1 : lines.some((l) => l.kind === 'rite' && l.faction === f)
  return { ok: shaman || rite, shaman }
}

/**
 * 11 — 계절을 넘긴 뒤: 미리 뽑아 둔 카드를 펴고, 그다음 계절 카드를 뽑아 둔다. 점괘가 되면 그 카드를 엿본다.
 * (계절이 이미 하나 올라간 뒤에 부른다 — r.season 은 새 계절)
 */
export function stepCards(r: Realm, lines: ReportLine[]): void {
  const f = r.player
  if (f === undefined || r.region === 'tutorial' || (r.outcome != null && r.endless !== true)) {
    r.card = null
    r.cardNext = null
    return
  }
  const next = r.cardNext
  r.card = next !== undefined && next !== null && next.season === r.season && cardValid(r, next) ? next : next === undefined ? drawCard(r, r.season) : null
  // 편 카드는 바로 「본 것」 — 다음 계절 카드를 미리 뽑기 전에 적어야 바로 다음 칸에 같은 것이 안 온다 (sim-lens 11-04 · F13)
  if (r.card !== null && r.card !== undefined) (r.cardSeen ??= {})[cardKey(r.card)] = r.card.season
  r.cardNext = drawCard(r, r.season + perSeason(r)) // 다음 계절의 첫 턴
  const dv = canDivine(r, f, lines)
  if (!dv.ok) return
  const acc = Math.min(0.95, P.realm.omenRight + (dv.shaman ? P.realm.omenShaman : 0))
  const truth = r.cardNext?.kind ?? null
  const right = roll(r.seed, r.season, 'omen') < acc
  let shown: CardKind | null = truth
  if (!right) {
    const other: Array<CardKind | null> = [null, ...CARD_KINDS].filter((x) => x !== truth)
    shown = other[Math.floor(roll(r.seed, r.season, 'omen-wrong') * other.length)] ?? null
  }
  lines.push({ kind: 'omen', faction: f, card: shown, right, shaman: dv.shaman })
}
