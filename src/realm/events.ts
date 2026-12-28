/**
 * 사건 — 스토리텔러의 카드 (docs/realm/SYSTEMS.md §9 · 슬롯 ⑧ 사건 · ⑦ 점괘 · 림월드).
 *
 * 계절마다 우리 나라에 카드 한 장이 올 수 있다 (판의 `card`). 선택은 둘, 고르지 않으면 첫째(기본값).
 * 카드는 **한 계절 앞서 뽑아 둔다** (`cardNext`) — 그래서 점괘가 다음 계절 카드를 미리 볼 수 있다.
 * 점괘: 그 계절에 제사를 지냈거나 무당 핏줄 장수가 있으면 다음 계절 카드를 엿본다 — 맞을 때도, 틀릴 때도 있다 (omenRight).
 * 난세 단계가 높을수록 나쁜 카드가 잦다. 배우는 판은 카드가 없다. 남의 나라에는 카드가 오지 않는다 (판단은 우리 것).
 *
 * 빈 답은 없다 (형 12-25): 어느 답이든 고르면 판이 바뀌는 카드만 뽑는다 (cardWhole). 본 갈래는 cardSeenSeasons 동안 아예 안 온다.
 * 고른 답은 몇 달 뒤 돌아온다: echoes.ts 의 뒷일이 무작위 카드의 자리를 대신한다.
 * 지금 이 판에서 벌어진 일이 부르는 카드 열둘은 boardcards.ts 가 때와 사람을 정한다 (형 12-26).
 *
 * 순서: 1 명령 확정 때 이번 카드의 답을 건다 (resolveCard) → 7 가을걷이가 그해 배수(harvestMod)를 읽는다 → 11 계절을 넘긴 뒤 다음 카드를 편다 (stepCards).
 */
import { roll } from '../core/rng.ts'
import { isDry, isSeasonStart, monthly, perSeason, seasonIdx, seasonNo, seasonOf, seasons, yearOf } from './calendar.ts'
import { P } from '../tune/params.ts'
import { festDue, festOpen, festSeatMul, festWithin } from './festival.ts'
import { realmScale, wealthThreat } from './scale.ts'
import { BOARD_KINDS, CARDS, CARD_KINDS, QUARREL_WHYS, RETIRED, SEV_KINDS, cardFallback, cardPicks, isSeaRaid, type CardKind, type QuarrelWhy } from './data/cards.ts'
import { boardCards, boardDue, boardStands, onceKey } from './boardcards.ts'
import { bigNodes, echoResting, freeHeroes, hillOf, noteEcho, openEcho, peekEcho, poolFree } from './echoes.ts'
import { catapultCrew, catapultRoom, isRiverside, sodoNeighbors } from './economy.ts'
import { addMen, newArmyId } from './kit.ts'
import { sitesOf } from './works.ts'
import { HERO_POOL } from './data/heroes-pool.ts'
import { HEO_HWANGOK } from './data/heo.ts'
import { addFavor, favorOf, relationOf, waiveTribute } from './diplomacy.ts'
import { livingKnown, nationLives } from './discovery.ts'
import { addBond, addTie, armyOfHero, bondOf, canPost, canWed, hasTrait, homeOf, inOnePlace, isRuler, leanHero, poolPrice, postHero, postTo, releaseHero, tieOf, wed, wedCost } from './heroes.ts'
import { rivalOf } from './memory.ts'
import { runOver } from './over.ts'
import { spyFresh, spyNation } from './plots.ts'
import { isVassal } from './suzerain.ts'
import { shiftWonder, wonderWorkOf } from './wonders.ts'
import type { Card, GrowStat, Hero, Order, Realm, ReportLine, Stock } from './types.ts'

const byId = <T extends { id: string }>(xs: Iterable<T>): T[] => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

const portOf = (r: Realm, f: string): string | null => byId(Object.values(r.nodes)).find((n) => n.owner === f && n.kind === 'port')?.id ?? null
/** 투석기를 곧장 놓을 대장간 고을: 놓을 자리(대장간 단 × catapultPerSmithy)가 남았고 거기 군대가 있거나 새 군대를 세울 수 있을 때 */
export function engineSpot(r: Realm, f: string): string | null {
  if (catapultRoom(r, f) <= 0) return null
  const ours = Object.values(r.armies).filter((a) => a.faction === f)
  const smithies = byId(Object.values(r.nodes)).filter((n) => n.owner === f && sitesOf(n).some((x) => x.what === 'smithy' && x.lv > 0))
  const stood = smithies.find((n) => ours.some((a) => a.at === n.id && a.march === null && a.lent === undefined))
  return (stood ?? (ours.length < P.realm.armyMax ? smithies[0] : undefined))?.id ?? null
}

/** 우리가 아는 나라 가운데 지금 싸우지 않는 나라 — 손님으로 부르고 노래를 퍼뜨릴 이들. 싸우는 적에게 우리 군대를 기리는 노래를 들려주고 호감을 얻었다 (비평 12-27) */
const peaceKnown = (r: Realm, f: string): string[] => livingKnown(r, f).filter((x) => relationOf(r, f, x).state !== 'war')
const grainOf = (r: Realm, f: string): number => r.stock[f]?.grain ?? 0
/** 곡식을 꾸러 올 만한 나라: 사이가 나쁘지 않고 곳간이 우리보다 빈 나라 (「씨앗이 모자란」 나라가 우리보다 부자였다) */
const needsSeed = (r: Realm, f: string, x: string): boolean => nationLives(r, x) && relationOf(r, f, x).state !== 'war' && grainOf(r, x) < grainOf(r, f)
/** 그 고을을 맡은 우리 장수가 없나 (잠깐 자리를 비운 태수도 맡은 이로 친다) */
const unkept = (r: Realm, f: string, node: string): boolean => !Object.values(r.heroes).some((h) => h.faction === f && h.status === 'free' && h.post === node)
/** 요즘(네 계절 안) 이긴 싸움에 나섰던 이인가 — 전리품 몫을 다툴 만한가 */
export const wonLately = (r: Realm, h: Hero): boolean => (h.mem ?? []).some((m) => m.k === 'battle' && m.res === 'won' && r.season - m.s <= seasons(r, P.realm.cardSpoilsFresh))

/**
 * 우리가 아는 이웃 나라 하나 (없으면 null) — 사건이 그 나라 이름으로 일어난다.
 * 망한 나라와 지금 우리와 싸우는 나라는 뺀다: 고을을 뺏긴 바로 그 달에 선물을 들고 오고, 망한 나라가 곡식을 꾸러 왔다 (비평 12-27)
 */
function pickKnown(r: Realm, f: string, season: number, key: string, ok: (x: string) => boolean = () => true): string | null {
  const known = peaceKnown(r, f).filter(ok)
  return known.length > 0 ? known[Math.floor(roll(r.seed, season, key) * known.length)]! : null
}

/** 한 갈래로 치는 카드: 산적과 바다 도적은 같은 일이다 · 씨 뿌린 뒤 잔치(옛 판)는 풍년 조짐에 합쳤다 */
const familyOf = (kind: string): string => (kind === 'pirates' || kind === 'bandits' ? 'raid' : kind === 'sowfest' ? 'bounty' : kind)
/** 이 갈래를 마지막으로 본 턴. 옛 저장의 「갈래:주인공」 열쇠도 읽는다 */
function seenAt(r: Realm, kind: CardKind): number | undefined {
  const fam = familyOf(kind)
  let last: number | undefined
  for (const [k, t] of Object.entries(r.cardSeen ?? {})) if (familyOf(k.split(':')[0]!) === fam && (last === undefined || t > last)) last = t
  return last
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
    const seen = seenAt(r, kind)
    if (seen !== undefined && season - seen < seasons(r, P.realm.cardSeenSeasons)) return
    // 보를 쌓아 둔 나라의 가뭄은 한 단 약하다 (뒷일 「그해 쌓은 보」)
    const eased = kind === 'drought' && sev !== undefined && r.echoSeen?.includes('weir') === true ? (Math.max(1, sev - 1) as 1 | 2 | 3) : sev
    const card: Card = { kind, season, ...(eased !== undefined ? { sev: eased } : {}), ...more }
    if (!cardWhole(r, card)) return
    out.push({ card, w: w * (CARDS[kind].bad ? badMul : 1) })
  }
  // 가뭄 든 해에는 풍년 조짐도 범람도 안 온다 — 하늘은 한 해에 한 얼굴
  if ((y === 0 || y === 1) && !isDry(r, season)) {
    // 「올해는 풍년이 들겠다」 한 해에는 가뭄도 안 온다 (비평 12-27 · 3월에 풍년 조짐, 6월에 가뭄이 왔다)
    const good = seenAt(r, 'bounty')
    if (good === undefined || yearOf(r, good) !== yearOf(r, season)) add('drought', P.realm.cardDroughtW)
    // 풍년 조짐: 아는 나라가 있으면 곡식을 꿔 줄 수도 있다 (씨 뿌린 뒤 잔치와 하나로 · 형 12-25)
    const poor = pickKnown(r, f, season, 'card-lend', (x) => needsSeed(r, f, x))
    add('bounty', P.realm.cardBountyW, { ...(poor !== null ? { from: poor } : {}), ...(y === 0 ? { early: true as const } : {}) })
  }
  if (y === 1) add('locust', 0.6)
  if ((y === 1 || y === 2) && big.length > 0) add('plague', 0.7, { node: big[0]! })
  // 강 범람 — 여름 장마 · 강가 고을이 있을 때 (가장 큰 강가 고을)
  const river = big.filter((id) => isRiverside(r, id))
  if (y === 1 && river.length > 0 && !isDry(r, season)) add('flood', P.realm.cardFloodW, { node: river[0]! })
  const pickOf = <T>(xs: readonly T[], key: string): T | undefined => (xs.length > 0 ? xs[Math.floor(roll(r.seed, season, key) * xs.length)] : undefined)
  // 다툼은 같은 고을에 있는 둘 사이에서 난다 (비평 12-27 · 며칠 길 떨어진 두 장수가 한 상에서 술잔을 던졌다)
  const duo = pickOf(heroes.flatMap((a) => heroes.filter((b) => b.id !== a.id && inOnePlace(r, a.id, b.id)).map((b) => [a, b] as const)), 'card-q1')
  if (duo !== undefined) {
    // 까닭 — 고을 맡기는 맡은 이가 없고 둘 다 맡으러 갈 수 있는 고을이 있을 때만 · 덩이쇠 몫은 요즘 이긴 싸움이 있고 창고에 쇠가 있을 때만
    const cap = r.factions[f]?.capital
    const town = big.find((id) => id !== cap && unkept(r, f, id) && duo.every((h) => canPost(r, h.id, id)))
    const whys = QUARREL_WHYS.filter((w) => (w === 'town' ? town !== undefined : w !== 'spoils' || ((r.stock[f]?.iron ?? 0) >= 1 && duo.some((h) => wonLately(r, h)))))
    const why: QuarrelWhy = whys[Math.floor(roll(r.seed, season, 'card-qwhy') * whys.length)]!
    // 다툼은 반으로 — 장수끼리 싸우기만 했다 (형 10-31)
    add('quarrel', 0.3, { hero: duo[0].id, hero2: duo[1].id, why, ...(why === 'town' ? { node: town! } : {}) })
  }
  // ── 좋은 것 둘 가운데 하나 (형 10-31 · EVENTS-1031.md)
  const G = P.realm.cardGoodW
  if (y === 2 && !festOpen(r, f) && peaceKnown(r, f).length > 0) add('skyfest', P.realm.cardFestW) // 가을걷이 뒤 — 고구려 동맹 · 동예 무천 (10월) · 궁궐 3단부터는 제천 대회가 달에 맞춰 대신 온다 (festival.ts)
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
  if (mine !== undefined) {
    const spot = engineSpot(r, f)
    add('smith', G, { node: mine.id, ...(spot !== null ? { engine: spot } : {}) })
  }
  const kin = pickOf(heroes.filter((h) => h.parents === undefined), 'card-home') // 우리 도읍에서 난 아이의 고향은 우리 도읍이다
  const home = homeOf(r, f)
  if (kin !== undefined && home !== null) add('homenews', P.realm.cardHomeW, { hero: kin.id, node: home })
  // 노래꾼 — 덕 높은 셋 가운데 굴려서 (위원회 11-04 F8 · 늘 같은 사람이었다)
  const bard = pickOf([...heroes].sort((a, b) => b.deok - a.deok || (a.id < b.id ? -1 : 1)).slice(0, 3), 'card-bard')
  if (bard !== undefined) add('song', G, { hero: bard.id })
  const giver = pickKnown(r, f, season, 'card-gift')
  if (giver !== null) add('gift', G, { from: giver })
  if (port !== null) {
    add('waship', 0.8, { node: port })
    if (y === 0 || y === 3) add('whale', 0.4, { node: port })
  }
  // 도적: 산적과 바다 도적은 셈 하나, 글과 그림만 땅에 따라 둘 (형 12-25). 두목의 다짐을 받았으면 한동안 안 온다
  if ((r.quietUntil ?? 0) <= season) {
    const sea = port !== null && (hill === null || roll(r.seed, season, 'card-raid-sea') < 0.5)
    if (sea) add('pirates', P.realm.cardRaidW, { node: port! })
    else if (hill !== null) add('bandits', P.realm.cardRaidW, { node: hill })
  }
  // 망명자 — 떠돌이처럼 장수가 모자란 나라로 (형 10-24: "32년 넘기기만 했는데 장수가 17명" — 늘어난 장수의 7할이 이 카드였다)
  if (poolFree(r).length > 0) {
    const towns = Object.values(r.nodes).filter((n) => n.owner === f && n.kind !== 'sodo').length
    const need = Math.max(P.realm.wandererNeedMin, Math.min(1, ((towns + 1) / (heroes.length + 1)) * P.realm.wandererNeedMul))
    // 누가 오나 — 뽑을 때 정한다 (받기 전에 얼굴·재주를 본다) · 어디서 쫓겨났나 — 우리가 아는 이웃 나라 하나
    const pool = poolFree(r)
    const guest = pool[Math.floor(roll(r.seed, season, 'card-exile-who') * pool.length)]!.id
    const from = pickKnown(r, f, season, 'card-exile-from')
    if (from !== null) add('exile', P.realm.cardExileW * need, { guest, from }) // 쫓아낸 나라가 없으면 돌려보내도 아무 일이 없다
  }
  if (sodoNeighbors(r, f).length > 0) { // 「우리 쪽 소도」 — 우리 고을과 맞닿은 소도가 있을 때
    const from = pickKnown(r, f, season, 'card-fug-from')
    if (from !== null) add('fugitive', P.realm.cardFugitiveW, { from })
  }
  // 연정 소문 — 혼인 안 한 우리 남녀 장수 둘 (핏줄·부부 아님)
  // 정이 tieCrush 만큼은 쌓인 둘에게만 — 아무나 엮지 않는다 (형 11-11: "정 쌓이기도 전에 난다") · 가장 가까운 둘 · 가까울수록 소문이 잘 난다
  const pairs: Array<readonly [string, string, number]> = []
  for (const x of heroes) for (const y of heroes) if (x.look === 'g' && y.look === 'w' && canWed(r, f, x.id, y.id) && inOnePlace(r, x.id, y.id)) {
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
  // 내 판이 부르는 카드: 지금 까닭이 선 갈래마다 하나 (boardcards.ts · 형 12-26) · 이 판에서 처음 보는 갈래가 먼저 온다
  if (P.realm.cardBoardW > 0) for (const b of boardCards(r, f, season)) add(b.kind, seenAt(r, b.kind) === undefined ? P.realm.cardBoardW : P.realm.cardBoardAgainW, b.more)
  return out
}

/** 비류국의 북과 뿔나팔을 두고 다툴 때인가: 비류국이 남아 있고, 아직 우리를 따르지 않고(동맹·속국), 송양이 제 나라에 있다 */
const biryuProud = (r: Realm): boolean => {
  const yang = r.heroes['jm-songyang']
  return nationLives(r, 'biryuna') && relationOf(r, r.player, 'biryuna').state !== 'ally' && !isVassal(r, 'biryuna', r.player)
    && yang !== undefined && yang.faction === 'biryuna' && yang.status === 'free'
}
const RED_SAIL_PORT = 'gj-mangsan' // 망산도 포구
/** 붉은 돛 배가 아직 안 왔고, 배를 댈 포구가 우리 것인가 (옛 저장은 허황옥이 처음부터 포구에 와 있다 — 카드는 안 온다) */
const redSailDue = (r: Realm): boolean =>
  r.heroes[HEO_HWANGOK.id] === undefined && !(r.wanderers ?? []).some((w) => w.hero.id === HEO_HWANGOK.id) && r.nodes[RED_SAIL_PORT]?.owner === r.player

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
    // 북과 뿔나팔을 가지러 나서는 이는 우리 장수 가운데 지략이 가장 높은 이 (비평 12-27 · 사서의 부분노는 이 판에 없는 사람이었다)
    const thief = [...freeHeroes(r, r.player)].sort((a, b) => b.ryak - a.ryak || (a.id < b.id ? -1 : 1))[0]
    if (at(R.cardGogakSeason) && biryuProud(r) && thief !== undefined) return { kind: 'gogak', season, hero: thief.id }
  }
  // 1장 마한 · 2장 서라벌 · 4장 구지봉 · 5장 대무신왕 — 사서의 한 장면 (위원회 11-04 역사 ③)
  if (id === 'mahan' && r.player === 'baekje' && nationLives(r, 'mokji')) {
    // 이 장은 마한과 싸우며 시작한다 — 싸우는 사이면 글이 다르다 (비평 12-27)
    const war = relationOf(r, r.player, 'mokji').state === 'war' ? { war: true as const } : {}
    if (at(R.cardMhScoldSeason)) return { kind: 'mhscold', season, ...war }
    if (at(R.cardMhHuntSeason)) return { kind: 'mhhunt', season, ...war }
  }
  if (id === 'seorabeol' && r.player === 'saro' && at(R.cardOpenGateSeason)) return { kind: 'opengate', season }
  if (id === 'gujibong' && r.player === 'garak' && at(R.cardRedSailSeason) && redSailDue(r)) return { kind: 'redsail', season, node: RED_SAIL_PORT, guest: HEO_HWANGOK.id }
  if (id === 'daemusin' && r.player === 'goguryeo' && at(R.cardSelfPotSeason)) return { kind: 'selfpot', season }
  return null
}

/** 그 계절에 올 수 있는 무작위 카드 전부 (시험이 빈 답을 샅샅이 본다) */
export const possibleCards = (r: Realm, season: number = r.season): Card[] => candidates(r, r.player, season).map((x) => x.card)

/** 카드를 보장하는 판 — 이야기(장)도 배우는 판도 아닌 판. 1:1 판(쇠의 바다)도 든다: 처음 사는 사람이 먼저 하는 판인데 한 해 내내 카드가 없는 판이 있었다 (비평 12-26 #8 · 12판 중 2판) */
const openBoard = (r: Realm): boolean => r.scenario === undefined && r.region !== undefined && r.region !== 'tutorial'

/**
 * 판의 첫 카드 — 달 시계의 열린 판은 cardFirstMonth 째 달(둘째 달)에 한 장이 반드시 온다 (비평 12-26 #8 「다음 달만 누르는 게임」).
 * 카드는 본래 계절의 첫 달에만 펴서 첫 카드가 넉 달째에야 왔다. season.advance 가 이 달에도 stepCards 를 부른다
 */
export function firstCardDue(r: Realm): boolean {
  return r.clock === 'month' && openBoard(r) && P.realm.cardFirstMonth > 0 && r.season === P.realm.cardFirstMonth && r.card == null && Object.keys(r.cardSeen ?? {}).length === 0
}

/** 열린 판에서 카드가 밀렸나 — 아직 한 장도 안 왔거나, cardDrySeasons 계절 내내 비었다 (형 12-25 「조용한 달」 · 확률만으로는 스무 달을 비우는 판이 있었다) */
function cardOwed(r: Realm, season: number): boolean {
  if (P.realm.cardDrySeasons <= 0 || !openBoard(r)) return false
  const seen = Object.values(r.cardSeen ?? {})
  return seen.length === 0 || season - Math.max(...seen) >= seasons(r, P.realm.cardDrySeasons)
}

/** 그 계절의 카드를 뽑는다 — 없을 수도 있다 (cardChance). 같은 판·같은 계절이면 같은 카드 */
export function drawCard(r: Realm, season: number): Card | null {
  const f = r.player
  if (f === undefined || r.region === 'tutorial') return null
  const ch = chapterCard(r, season)
  if (ch !== null) return ch
  if (!cardOwed(r, season) && roll(r.seed, season, 'card') >= P.realm.cardChance) return null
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

/** 사이가 나쁘지 않아야 말이 되는 카드 — 선물 · 쫓겨 온 사람과 달아난 죄인을 돌려보내는 일 (미리 뽑아 둔 사이에 전쟁이 났으면 다른 카드로) */
const FROM_PEACE: ReadonlySet<CardKind> = new Set<CardKind>(['gift', 'exile', 'fugitive'])
/**
 * 카드를 펼 때만 보는 것: 글이 지금 판과 맞나 — 카드는 석 달 앞서 뽑아 두니 그새 원정을 떠난 이가 술상을 걷어차기도 했다 (비평 12-27).
 * 답을 걸 때(resolveCard)는 묻지 않는다: 그달의 다른 명령이 먼저 걸린 뒤라, 물으면 고른 답이 말없이 사라진다
 */
export function cardFits(r: Realm, c: Card): boolean {
  const f = r.player
  if (c.hero !== undefined && c.hero === c.hero2) return false // 한 사람이 저와 다투지는 않는다 (한때 그렇게 뽑힌 카드가 저장에 남아 있을 수 있다 · 검수 12-27)
  for (const id of c.kind === 'rival' ? [c.hero] : c.grand === true || c.kind === 'captiveKin' ? [] : [c.hero, c.hero2]) {
    if (id !== undefined && (r.heroes[id]?.awayUntil ?? -1) >= r.season) return false
  }
  if (c.from !== undefined && FROM_PEACE.has(c.kind) && relationOf(r, f, c.from).state === 'war') return false
  if (c.kind === 'romance') return inOnePlace(r, c.hero!, c.hero2!)
  if (c.kind === 'skyfest') return c.grand === true || peaceKnown(r, f).length > 0
  if (c.kind !== 'quarrel') return true
  if (!inOnePlace(r, c.hero!, c.hero2!)) return false
  if (c.why === 'town') return unkept(r, f, c.node!) && canPost(r, c.hero!, c.node!) && canPost(r, c.hero2!, c.node!)
  return c.why === 'feast' || (r.stock[f]?.iron ?? 0) >= 1
}

/** 카드에 적힌 사람·고을·나라가 그대로인가 (펼 때와 답을 걸 때) — 그새 장수가 떠났거나 포구를 잃었으면 그 카드는 오지 않는다 */
export function cardValid(r: Realm, c: Card): boolean {
  const f = r.player
  if (f === undefined) return false
  if (BOARD_KINDS.has(c.kind)) return boardStands(r, c) // 내 판이 부르는 카드는 갈래마다 볼 것이 달라 따로 본다 (포로의 어버이는 주인공이 남의 장수다)
  // 맞수는 둘째가 남의 장수 — 그 나라에서 아직 살아 있어야 한다 (위원회 11-04 역사 ①)
  for (const h of c.kind === 'rival' ? [c.hero] : c.grand === true ? [] : [c.hero, c.hero2]) {
    if (h === undefined) continue
    const x = r.heroes[h]
    if (x === undefined || x.faction !== f || x.status !== 'free') return false
  }
  if (c.kind === 'rival') { const y = c.hero2 !== undefined ? r.heroes[c.hero2] : undefined; if (y === undefined || y.faction === f || y.status !== 'free') return false }
  // 장 카드의 상대 나라가 그새 망했으면 안 편다 (sim-lens 11-04)
  if ((c.kind === 'mhscold' || c.kind === 'mhhunt') && !nationLives(r, 'mokji')) return false
  if (c.kind === 'gogak' && !biryuProud(r)) return false
  if (c.kind === 'redsail' && !redSailDue(r)) return false
  if (c.node !== undefined && r.nodes[c.node]?.owner !== f) return false
  if (c.from !== undefined && !nationLives(r, c.from)) return false
  if (c.kind === 'sodoThanks' && !poolFree(r).some((h) => h.id === c.guest)) return false
  if (c.kind === 'exile' && (poolFree(r).length === 0 || (c.guest !== undefined && !poolFree(r).some((h) => h.id === c.guest)))) return false
  if (c.kind === 'romance' && !canWed(r, f, c.hero ?? '', c.hero2 ?? '')) return false
  return true
}

const clampMorale = (v: number): number => Math.min(P.realm.moraleMax, v)

/**
 * 사건의 곡식 값을 재는 자: 지난 가을걷이 (없으면 지금 창고). 창고로 재면 먼저 써 버린 사람이 싸게 넘어갔다
 * (12-25 조사: 같은 카드가 누른 달에 따라 26 과 577). 내는 값은 창고에 있는 만큼까지다
 */
const grainRuler = (r: Realm, have: number): number => r.lastHarvest ?? have

/**
 * 곡식 몫 — 지난 가을걷이에 비례하되 바닥이 있고, 사건마다 크기가 들쭉날쭉하다
 * (형: "적게요구하거나 약탈을 조금만 해가는놈들일수도 있겠지만 그것도 어느정도 크기가 다이나믹 했음")
 */
const grainCost = (r: Realm, have: number, share: number): number => {
  const R = P.realm
  const swing = R.cardSwingLo + (R.cardSwingHi - R.cardSwingLo) * roll(r.seed, r.season, 'card-amt')
  return Math.max(R.cardGrainMin, Math.round(grainRuler(r, have) * share * swing))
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
  /** 두 장수를 혼인시킨다 (연정 소문). 혼례 곡식은 heroes.wed 가 치른다: 이 갈래의 grain 은 화면에 보이는 값이고 따로 걸지 않는다 */
  readonly wed?: readonly [string, string]
  /** 그 나라 군대의 사기가 꺾인다 */
  readonly foe?: { readonly faction: string; readonly d: number }
  /** 새로 오는 장수 */
  readonly join?: string
  /** 그 고을을 이 장수에게 맡긴다 (장수 다툼 「고을 맡기」 · heroes.postTo) */
  readonly post?: readonly [hero: string, node: string]
  /** 타고 온 배를 대고 그 고을에 떠돌이로 머문다: 곡식을 들여 맞을 수 있다 (붉은 돛) */
  readonly moor?: readonly [hero: string, node: string]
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
  /** 남의 장수의 마음이 기운다 — 마음의 벽(resistOf)이 깎인다 (제천 대회 장수 겨루기 · 포로의 어버이) */
  readonly lean?: readonly [hero: string, n: number]
  /** 우리 장수가 떠돌이로 나가 도읍에 머문다 (다시 들일 수 있다 · 뒷일 「묶어 둔 짐」에서 유저가 고를 때만) */
  readonly leave?: string
  /** 이만큼의 계절 동안 산적·바다 도적이 안 온다 */
  readonly quiet?: number
  /** 그 고을에 투석기 한 대와 다룰 사람이 곧바로 선다 */
  readonly engine?: string
  /** 잡아 둔 남의 장수 하나를 풀어 제 나라로 보낸다 (heroes.releaseHero) */
  readonly free?: string
  /** 그 나라 고을 전부의 군사와 곳간을 지금 값으로 안다 (plots.spyNation) */
  readonly spy?: string
  /** 그 속국의 공물이 이만큼의 턴 동안 안 온다 (diplomacy.waiveTribute) */
  readonly waive?: { readonly faction: string; readonly turns: number }
  /** 짓고 있는 큰 공사가 이만큼 빨라진다(+) · 늦어진다(−) — 턴 수 (wonders.shiftWonder) */
  readonly haste?: number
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

/**
 * 도적을 맡길 때 나서는 장수 — 우리 장수 가운데 무예가 가장 높은 이 (형 12-26 「가장 확률 높은 장수 보내야」).
 * 사로잡혔거나, 자리를 비웠거나(사신·원정), 자객에게 다쳐 누웠거나, 군대를 이끌고 길 위에 있는 이는 못 나선다.
 * 군주는 다른 장수가 하나도 없을 때만 (군주가 몸소 나서는 것은 「맞선다」다). 같으면 id 차례 (결정론)
 */
export function raidSender(r: Realm): Hero | null {
  const f = r.player
  if (f === undefined) return null
  const able = Object.values(r.heroes)
    .filter((h) => h.faction === f && h.status === 'free' && (h.awayUntil ?? -1) < r.season && (h.woundedUntil ?? -1) <= r.season && (armyOfHero(r, h.id)?.march ?? null) === null)
    .sort((a, b) => b.mu - a.mu || (a.id < b.id ? -1 : 1))
  return able.find((h) => !isRuler(r, h.id)) ?? able[0] ?? null
}

/** 바다도적 막기에 넘길 것 — 시드(계절·포구) · 포구 장수의 무예 · 포구 경계 · 세기 (판 쪽 src/pirate/waves.ts 가 목책·근력으로 바꾼다) */
export function pirateMission(r: Realm, c: Card): { seed: number; mu: number; watch: number; sev: number } {
  const node = c.node ?? ''
  let seed = (r.seed ^ Math.imul(c.season + 1, 2654435761) ^ (isSeaRaid(c) ? 0x9e3779b9 : 0x51ed270b)) >>> 0
  for (const ch of node) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0
  return { seed, mu: postHero(r, node)?.mu ?? 0, watch: r.watch[node]?.alert ?? 0, sev: c.sev ?? 2 }
}

/**
 * 이 답을 고르면 무엇이 되나 — 화면은 이것을 아이콘·숫자로, 엔진은 이것을 그대로 건다 (어긋날 수 없게 한 셈).
 * have — 카드가 걸릴 때의 창고 (화면은 이번 계절 명령을 뺀 남은 것을 넘긴다 · 카드는 명령 뒤에 걸린다)
 */
export function cardPreview(r: Realm, c: Card, pick: 0 | 1 | 2, have?: { readonly grain: number; readonly iron: number }, held?: number, perfect?: boolean, base?: { readonly grain: number; readonly iron: number }): CardPlan | null {
  const f = r.player
  if (f === undefined) return null
  const R = P.realm
  const st = have ?? r.stock[f] ?? { grain: 0, iron: 0 }
  // 몫의 바탕은 달 처음의 곳간(base) — 카드를 본 뒤 다른 명령으로 곳간이 움직여도 적힌 값 그대로 나간다. 낼 수 있는 만큼만(st) (비평 12-26 #11 「74 라더니 85」)
  const b0 = base ?? st
  const cost = (share: number): number => -Math.min(st.grain, grainCost(r, b0.grain, share))
  // 들어오는 몫은 나라 크기만큼 바닥이 오른다 — 창고가 비어 있어도 큰 나라에 푼돈이 오지 않게 (형 12-25 「누구 코에 붙임」)
  const earn = (share: number): number => Math.max(grainCost(r, b0.grain, share), Math.round(R.cardGainMin * realmScale(r, f)))
  const hurt = (nodes: readonly string[], share: number): Array<readonly [string, number]> =>
    nodes.flatMap((id) => (r.nodes[id] !== undefined ? [[id, Math.round(r.nodes[id]!.hh * share)] as const] : []))
  const cheer: CardFx = { morale: R.cardMorale, bond: R.cardBond }
  // 재해의 세기 — 작으면 피해가 줄고 맞서기·빌기가 쉽다 · 크면 거꾸로 (형 11-05) · 세기 없는 카드(옛 저장)는 보통
  const m = c.sev === 1 ? R.cardSevWeakMul : c.sev === 3 ? R.cardSevStrongMul : 1
  const less = (mul: number): number => 1 - (1 - mul) * m // 가을걷이 곱(1 아래)의 모자람을 세기만큼
  const ok = (p: number): number => Math.max(0.05, Math.min(0.95, p - (((c.sev ?? 2) - 2) * R.cardSevOkShift)))
  // 그 나라 군대의 기를 꺾는다 — 아직 나선 군대가 없으면 우리 고을의 경계가 오른다 (빈 답이 되지 않게)
  const scare = (faction: string, d: number): CardFx => (Object.values(r.armies).some((a) => a.faction === faction) ? { foe: { faction, d } } : { watch: R.cardHaloWatch })
  const grow = (id: string, share: number): Array<readonly [string, number]> => (r.nodes[id] !== undefined ? [[id, Math.max(R.cardHomeMin, Math.round(r.nodes[id]!.hh * share))]] : [])
  /** 우리 군대의 사기. 사기가 오를 군대가 없으면 대신 오는 것 (빈 답이 되지 않게) */
  const drill = (morale: number, or: CardFx): CardFx => (fxMoves(r, f, { morale }) ? { morale } : or)
  /** 장수에게 맡긴다 — 무예가 가장 높은 우리 장수가 나선다: 그 무예와 고을의 경계가 이길 확률을 올린다 (형 12-26 · 옛: 그 고을을 맡은 장수가 있으면 +15%p 뿐이라 늘 45% 언저리였다) */
  const sent = (node: string): { readonly chance: number; readonly die: string; readonly hero?: string } => {
    const sender = raidSender(r)
    const byMu = sender === null ? 0 : Math.max(0, sender.mu - R.cardPirateMuBase) * R.cardPirateMuStep
    return { chance: Math.min(R.cardPirateMax, ok(R.cardPirateOk) + byMu + (r.watch[node]?.alert ?? 0) * R.cardPirateWatch), die: 'fight', ...(sender !== null ? { hero: sender.id } : {}) }
  }
  /** 도적이 온 카드의 셈 하나 (산적 · 바다 도적 · 다시 온 도적 · 넘겨준 이의 아우): 값을 준다 · 맞선다 · 장수에게 맡긴다. back 은 막으면 되찾는 것 */
  const raid = (pay: CardFx, back: CardFx = {}): CardPlan => {
    if (pick === 0) return { sure: pay }
    const loot = (mul: number): CardFx => ({ ...back, iron: Math.round(R.cardPirateIron * m * mul * realmScale(r, f)) })
    // 맞선다 — 바다도적 막기 판에서 직접 쏜다 (SNIPE §0-9 · 형 11-08). 굴림 없이 막은 물결 수로 정해진다
    if (pick === 1) {
      const win = loot(R.cardPirateWinMul)
      // 흠 없이 막으면 두목을 사로잡는다 — 보통 배수 대신 곱절 (cardPiratePerfectMul)
      const grand = loot(R.cardPiratePerfectMul)
      const lose = (h: number): CardFx => ({ hurt: hurt([c.node!], R.cardPirateHit * pirateLossMul(h)), grain: cost(R.cardPirateLoss * pirateLossMul(h)) })
      if (held === undefined) return { sure: {}, hand: true, win, lose: lose(0) }
      return held >= 3 ? { sure: perfect === true ? grand : win, good: true } : { sure: lose(held), good: false }
    }
    return { sure: {}, ...sent(c.node!), win: loot(1), lose: { hurt: hurt([c.node!], R.cardPirateHit), grain: cost(R.cardPirateLoss) } }
  }
  switch (c.kind) {
    case 'drought':
      return { sure: pick === 0 ? { grain: cost(R.cardDroughtPray * m), harvest: less(R.cardDroughtPrayMul) } : { grain: cost(R.cardDroughtDam * m), harvest: less(R.cardDroughtDamMul) } }
    case 'bounty':
      // 크게 잔치한다 — 풍년 몫을 먹는다: 곡식은 안 들고 가을걷이가 조금 · 사기와 정이 크게 (위원회 11-04 F3 · 창고에 늘 밀렸다)
      // 이웃에 꿔 준다 — 곡식을 내주고 호감 · 이듬해 이자를 얹어 돌아온다 (뒷일 loan)
      if (pick === 2 && c.from !== undefined) return { sure: { grain: cost(R.cardLendShare), favor: [{ to: [c.from], d: R.cardLendFavor }] } }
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
      // 편들면 둘 사이에 앙금이 남는다 (위원회 11-04 F12) · 고을을 두고 다퉜으면 고른 이가 정말 그 고을을 맡는다 (비평 12-27 · 정만 오르고 고을은 빈 채였다)
      return { sure: { bonds: [[win, R.cardQuarrel], [lose, -R.cardQuarrel]], ties: [[win, lose, -R.cardQuarrelGrudge]], ...(c.why === 'town' && c.node !== undefined ? { post: [win, c.node] as const } : {}) }, hero: win }
    }
    case 'waship':
      if (pick === 0) {
        const n = Math.min(Math.floor(st.iron), Math.max(R.cardIronSellMin, Math.round(b0.iron * R.cardIronSellShare)))
        return { sure: { iron: -n, grain: n * R.cardIronSell } }
      } else {
        const g = -cost(R.cardIronBuyShare)
        return { sure: { grain: -g, iron: Math.round(g / R.cardIronBuy) } }
      }
    case 'pirates':
    case 'bandits':
      return raid({ grain: cost(R.cardPirateRansom * m) })
    case 'raidAgain': {
      // 길값을 준 무리가 다시 왔다: 두 배를 부른다 (지난 가을걷이의 echoAgainCap 까지) · 막으면 처음 준 곡식을 되찾는다
      const paid = c.paid ?? 0
      const ask = Math.max(R.cardGrainMin, paid, Math.min(Math.round(paid * R.echoAgainMul), Math.round(grainRuler(r, b0.grain) * R.echoAgainCap)))
      return raid({ grain: -Math.min(st.grain, ask) }, paid > 0 ? { grain: paid } : {})
    }
    case 'sodoBrother':
      // 그 나라와 싸우는 중이면 몸값을 보내는 것이 아니라 몰래 빼 온다 — 호감이 오를 일이 없다
      return raid({ grain: cost(R.echoBrotherPay), ...(relationOf(r, f, c.from!).state !== 'war' ? { favor: [{ to: [c.from!], d: R.echoBrotherFavor }] } : {}), gain: grow(c.node!, R.echoHome) })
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
        const others = livingKnown(r, f).filter((x) => x !== c.from)
        return pick === 0
          ? { sure: { favor: [{ to: [c.from], d: -R.cardFavorDown }], bond: R.cardFugitiveBond } }
          : { sure: { grain: earn(R.cardFugitiveGrain), favor: [{ to: [c.from], d: R.cardFavorUp }, ...(others.length > 0 ? [{ to: others, d: -R.cardFavorDown }] : [])] } }
      }
      return pick === 0
        ? { sure: { favor: [{ to: peaceKnown(r, f), d: R.cardFavorUp }], bond: R.cardFugitiveBond } }
        : { sure: { grain: earn(R.cardFugitiveGrain), favor: [{ to: livingKnown(r, f), d: -R.cardFavorDown }] } }
    }
    case 'romance': {
      const both = (d: number): CardFx => ({ bonds: [[c.hero!, d], [c.hero2!, d]] })
      if (pick === 0) return { sure: { grain: -wedCost(r, c.hero!, c.hero2!), wed: [c.hero!, c.hero2!] }, hero: c.hero! }
      if (pick === 1) return { sure: {}, chance: R.cardRomanceOk, die: 'love', win: both(R.cardRomanceBond), lose: { ties: [[c.hero!, c.hero2!, -R.cardRomanceCool]] } }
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
      return { sure: pick === 0 ? { grain: cost(R.cardFeastGrain), favor: [{ to: peaceKnown(r, f), d: R.cardSkyGuestFavor }] } : { morale: R.cardSkyMorale } }
    case 'hunt':
      return { sure: pick === 0 ? cheer : { grain: earn(R.cardGoodGrain) } }
    // ── 장마다 사서의 한 장면 (위원회 11-04 역사 ③)
    case 'mhscold':
      return { sure: pick === 0 ? { favor: [{ to: ['mokji'], d: R.cardChapFavor }] } : { watch: R.cardHaloWatch, favor: [{ to: ['mokji'], d: -R.cardFavorDown }] } }
    case 'mhhunt':
      return { sure: pick === 0 ? scare('mokji', R.cardChapFoeMorale) : cheer }
    case 'opengate':
      return { sure: pick === 0 ? { favor: [{ to: peaceKnown(r, f), d: R.cardSkyFavor }], bond: R.cardBond } : { watch: R.cardHaloWatch } }
    case 'redsail': {
      // 『삼국유사』 가락국기: 아홉 간을 보내 모시려 하니 「내가 그대들을 모르는데 어찌 가벼이 따라가겠는가」 했고, 왕이 산 밑에 장막을 치고 몸소 기다렸다
      const come: CardFx = { join: HEO_HWANGOK.id, bond: R.cardChapBond, morale: R.cardSkyMorale }
      if (pick === 0) return { sure: {}, chance: R.cardRedSailOk, die: 'greet', win: come, lose: { moor: [HEO_HWANGOK.id, c.node ?? RED_SAIL_PORT], bond: -R.cardRedSailSnub } }
      return { sure: { grain: cost(R.cardFeastGrain), ...come } }
    }
    case 'selfpot': {
      if (pick === 0) return { sure: { grain: earn(R.cardChapGrain) } }
      const pool = poolFree(r).filter((h) => h.look === 'g') // 솥을 지고 온 이는 사내다 (글과 그림)
      const p = pool[Math.floor(roll(r.seed, r.season, 'card-res:selfpot:who') * pool.length)]
      return p !== undefined && homeOf(r, f) !== null ? { sure: { join: p.id }, hero: p.id } : { sure: { bond: R.cardBond } }
    }
    case 'rival': {
      // 도전장 — 다음에 만나면 결판 · 그 장수가 칼을 간다(무예 +) · 술 한 동이 — 곡식을 내어 원한을 풀고 그 나라 호감 (뒤에 데려오기 쉽게)
      if (pick === 0) return { sure: { stat: [c.hero!, 'mu', R.cardMentorStat], bonds: [[c.hero!, R.cardRivalBond]] }, hero: c.hero! }
      const foeF = r.heroes[c.hero2!]?.faction
      // 원한은 옥에서 노엽게 했던 이에게만 있다 — 없는 원한을 푼다고 적지 않는다
      return { sure: { grain: cost(R.cardRivalWine), ...((r.heroes[c.hero2!]?.grudge ?? 0) > 0 ? { soothe: c.hero2! } : {}), ...(foeF !== undefined ? { favor: [{ to: [foeF], d: R.cardRivalFavor }] } : {}) } }
    }
    case 'mentor':
      return pick === 0
        ? { sure: { stat: [c.hero2!, 'mu', R.cardMentorStat] }, hero: c.hero2! }
        // 함께 다니게 한다 — 두 장수 사이가 가까워진다(친밀 ties) · 군장과의 정도 조금 (위원회 11-04 F7 · 「두 장수의 정」이라 써 놓고 군장 정에 적었다)
        : { sure: { ties: [[c.hero!, c.hero2!, R.cardMentorTie]], bonds: [[c.hero!, R.cardMentorBond], [c.hero2!, R.cardMentorBond]] } }
    case 'smith':
      // 둘 다 나라와 함께 커지는 몫으로 — 한 해 쇠 산출 · 그해 가을걷이 (형 12-25)
      // 투석기를 짓는다 — 대장간이 서 있고 놓을 자리가 있을 때만 (놓을 곳은 뽑을 때 정한다)
      if (pick === 2 && c.engine !== undefined) return { sure: { engine: c.engine } }
      return { sure: pick === 0 ? { iron: Math.round(R.cardSmithIron * realmScale(r, f)), ironYear: R.cardSmithIronMul } : { harvest: R.cardSmithHarvestMul } }
    case 'homenews': {
      const n = r.nodes[c.node!]
      const add = n !== undefined ? Math.max(R.cardHomeMin, Math.round(n.hh * R.cardHomeShare)) : 0
      // 받아들인다 — 사람을 먹이니 곡식이 든다 (위원회 11-04 F6)
      return pick === 0 ? { sure: { gain: [[c.node!, add]], grain: cost(R.cardExileCost) } } : { sure: { bonds: [[c.hero!, R.cardHomeBond]] }, hero: c.hero! }
    }
    case 'song':
      return { sure: pick === 0 ? { morale: R.cardMorale } : { favor: [{ to: peaceKnown(r, f), d: R.cardSkyFavor }] }, hero: c.hero! }
    case 'spring': {
      const n = r.nodes[c.node!]
      const add = n !== undefined ? Math.max(R.cardHomeMin, Math.round(n.hh * R.cardHomeShare)) : 0
      return { sure: pick === 0 ? { gain: [[c.node!, add]] } : { harvest: R.cardSowMul } }
    }
    case 'gift':
      // 크게 답례하면 곡식이 나간다 — 받은 선물보다 크게 (형 11-04: "후하게 대접한다에 돈 쓰는 게 없이 친해지기만 함")
      return { sure: pick === 0 ? { grain: earn(R.cardGoodGrain) } : { grain: cost(R.cardGiftReturn), favor: [{ to: c.from !== undefined ? [c.from] : [], d: R.cardGiftFavor }] } }
    // ── 뒷일 (echoes.ts · 형 12-25)
    case 'sodoThanks':
      return pick === 0
        ? { sure: { join: c.guest!, favor: [{ to: [c.from!], d: -R.echoGuestFavor }] }, hero: c.guest! }
        : { sure: { ...scare(c.from!, R.echoPathMorale), watch: R.echoWatch } }
    case 'feudMend':
      return { sure: pick === 0
        ? { ties: [[c.hero!, c.hero2!, R.echoMendTie]], bonds: [[c.hero!, R.echoMendBond], [c.hero2!, R.echoMendBond]] }
        : { grain: cost(R.echoDrinkPay), ties: [[c.hero!, c.hero2!, R.echoDrinkTie]], bonds: [[c.hero!, R.echoDrinkBond], [c.hero2!, R.echoDrinkBond]] } }
    case 'feudPack':
      return { sure: pick === 0
        ? { bonds: [[c.hero2!, R.echoSorryBond], [c.hero!, -R.echoSorryOther]] }
        : { grain: cost(R.echoDrinkPay), leave: c.hero2!, bond: R.echoLeaveBond }, hero: c.hero2! }
    case 'raidChief':
      return { sure: pick === 0 ? { grain: cost(R.echoChiefPay), gain: grow(c.node!, R.echoHome), watch: R.echoWatch } : { quiet: R.echoQuiet } }
    case 'weirFull':
      return { sure: pick === 0 ? { harvest: R.echoWeirMul, gain: grow(c.node!, R.echoWeirHome) }
        : pick === 1 && c.from !== undefined ? { favor: [{ to: [c.from], d: R.echoWeirFavor }], bond: R.echoWeirBond }
          : { grain: earn(R.echoWeirFish) } }
    case 'loanBack':
      return { sure: pick === 0 ? { grain: Math.max(1, Math.round((c.paid ?? 0) * R.echoLoanMul)) } : { favor: [{ to: [c.from!], d: R.echoLoanFavor }] } }
    // ── 내 판이 부르는 카드 (boardcards.ts · 형 12-26)
    case 'captiveKin':
      return { sure: pick === 0
        ? { free: c.hero!, grain: earn(R.cardKinGrain), favor: [{ to: [c.from!], d: R.cardKinFavor }] }
        : { grain: cost(R.cardKinCost), lean: [c.hero!, R.cardKinLean] }, hero: c.hero! }
    case 'veterans':
      return { sure: pick === 0
        ? { grain: cost(R.cardVetLand), gain: grow(c.node!, R.cardVetHome), bond: R.cardVetBond }
        : drill(R.cardVetMorale, { watch: R.cardHaloWatch }) }
    case 'elders':
      return { sure: pick === 0
        ? { gain: grow(c.node!, R.cardElderHome) }
        : { grain: earn(R.cardElderGrain), watch: R.cardHaloWatch, hurt: hurt([c.node!], R.cardElderHurt) } }
    case 'refugees':
      return { sure: pick === 0
        ? { grain: cost(R.cardRefugeeCost), gain: grow(c.node!, R.cardRefugeeHome), favor: [{ to: [c.from!], d: -R.cardFavorDown }] }
        : { grain: cost(R.cardRefugeeCost / 2), favor: [{ to: [c.from!], d: R.cardRefugeeFavor }], bond: R.cardBond } }
    case 'lostEnvoy':
      if (pick === 1) return { sure: { favor: [{ to: [c.from!], d: R.cardLetterFavor }] } }
      return { sure: { spy: c.from! }, chance: 1 - R.cardLetterCaught, die: 'seal', win: {}, lose: { favor: [{ to: [c.from!], d: -R.cardLetterAngry }] } }
    case 'oldFlag':
      if (pick === 0) return { sure: { grain: cost(R.cardFlagCost), join: c.guest!, bond: -R.cardFlagBond }, hero: c.guest! }
      // 밤에 에워싼다 — 도적을 장수에게 맡길 때와 같은 셈
      return { sure: {}, ...sent(c.node!), win: { iron: Math.round(R.cardFlagIron * realmScale(r, f)), watch: R.cardHaloWatch }, lose: { hurt: hurt([c.node!], R.cardPirateHit) } }
    case 'granaryRats': {
      // 푼다 — 지금 곳간의 몫이라 큰 나라일수록 크다 · 짓는다 — 조금 들이고 이듬해 더 거둔다
      if (pick === 0) return { sure: { grain: -Math.min(st.grain, Math.round(b0.grain * R.cardRatsGive)), gain: bigNodes(r, f).flatMap((id) => grow(id, R.cardRatsHome)), bond: R.cardRatsBond } }
      const nails = Math.min(Math.floor(st.iron), Math.round(R.cardRatsIron * realmScale(r, f)))
      return { sure: { grain: cost(R.cardRatsBuild), ...(nails > 0 ? { iron: -nails } : {}), harvest: R.cardRatsMul } }
    }
    case 'vassalPlea':
      return { sure: pick === 0
        ? { waive: { faction: c.from!, turns: seasons(r, R.cardPleaWaive) }, favor: [{ to: [c.from!], d: R.cardPleaFavor }] }
        : { grain: earn(R.cardPleaGrain), favor: [{ to: [c.from!], d: -R.cardFavorDown }] } }
    case 'tiredBuilders':
      return { sure: pick === 0 ? { haste: -R.cardTiredTurn, gain: grow(c.node!, R.cardTiredHome), bond: R.cardTiredBond }
        : pick === 1 ? { grain: cost(R.cardTiredMeal), ...drill(R.cardMorale, { bond: R.cardBond }) }
          : { haste: R.cardTiredTurn, hurt: hurt([c.node!], R.cardTiredHurt), bond: -R.cardTiredBond } }
    case 'awakenCrowd':
      return pick === 0
        ? { sure: { gain: grow(c.node!, R.cardCrowdHome), favor: [{ to: peaceKnown(r, f), d: R.cardSkyFavor }] }, hero: c.hero! }
        : { sure: { stat: [c.hero2!, 'mu', R.cardCrowdStat], ties: [[c.hero!, c.hero2!, R.cardCrowdTie]] }, hero: c.hero2! }
    case 'omenCalf':
      // 『삼국사기』 온조왕 25년: 왕이 듣고 기뻐하여 이웃을 아우를 마음을 먹었다. 이웃은 그 말을 달가워하지 않는다
      return { sure: pick === 0
        ? { ...drill(R.cardSkyMorale, {}), bond: R.cardCalfBond, favor: [{ to: livingKnown(r, f), d: -R.cardFavorDown }] }
        : { grain: cost(R.cardCalfRite), harvest: R.cardCalfMul } }
    case 'sworn': {
      const both = (d: number): Array<readonly [string, number]> => [[c.hero!, d], [c.hero2!, d]]
      return { sure: pick === 0
        ? { grain: cost(R.cardSwornPay), ties: [[c.hero!, c.hero2!, R.cardSwornTie]], bonds: both(R.cardSwornBond) }
        : { ...drill(R.cardMorale, { watch: R.cardHaloWatch }), bonds: both(-R.cardSwornCold) } }
    }
    case 'fishbridge':
      // 나루를 끊는다 — 쫓던 동부여 군대의 기가 꺾인다 · 알린다 — 우리 기운이 오른다
      return { sure: pick === 0 ? scare('buyeo', R.cardFishMorale) : cheer }
    case 'gogak':
      // 『삼국사기』 동명성왕 2년 — 부분노가 비류국의 고각을 가져와 송양이 감히 다투지 못했다 · 들키면 노한다
      if (pick === 1) return { sure: { favor: [{ to: ['biryuna'], d: R.cardGogakFavor }] } }
      return { sure: {}, chance: R.cardGogakOk, die: 'steal', win: scare('biryuna', R.cardGogakMorale), lose: { favor: [{ to: ['biryuna'], d: -R.cardGogakAngry }] }, ...(c.hero !== undefined ? { hero: c.hero } : {}) }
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

/** 이 갈래를 걸면 판이 바뀌나: 받을 나라가 없거나 이미 끝까지 찬 값뿐이면 아니다 (applyFx 와 짝) */
export function fxMoves(r: Realm, f: string, fx: CardFx): boolean {
  const R = P.realm
  const st = r.stock[f] ?? { grain: 0, iron: 0 }
  const flows = (d: number | undefined, have: number): boolean => d !== undefined && Math.max(-have, d) !== 0
  if (flows(fx.grain, st.grain) || flows(fx.iron, st.iron)) return true
  if ((fx.hurt ?? []).some(([, n]) => n > 0) || (fx.gain ?? []).some(([id, n]) => n > 0 && r.nodes[id]?.owner === f)) return true
  if ((fx.harvest ?? 1) !== 1 || (fx.ironYear ?? 1) !== 1) return true
  const armies = Object.values(r.armies)
  if (fx.morale !== undefined && armies.some((a) => a.faction === f && clampMorale(a.morale + fx.morale!) !== a.morale)) return true
  const bondMoves = (h: Hero | undefined, d: number): boolean => { const b = h !== undefined ? bondOf(r, h) : null; return b !== null && (d > 0 ? b < 100 : d < 0 && b > 0) }
  if (fx.bond !== undefined && freeHeroes(r, f).some((h) => bondMoves(h, fx.bond!))) return true
  if ((fx.bonds ?? []).some(([id, d]) => bondMoves(r.heroes[id], d))) return true
  if ((fx.watch ?? 0) > 0 && Object.values(r.nodes).some((n) => n.owner === f && (r.watch[n.id]?.alert ?? 0) < 1)) return true
  if ((fx.favor ?? []).some((v) => v.to.some((o) => o !== f && r.factions[o] !== undefined && (v.d > 0 ? favorOf(r, f, o) < 100 : v.d < 0 && favorOf(r, f, o) > -100)))) return true
  if ((fx.ties ?? []).some(([a, b, d]) => (d > 0 ? tieOf(r, a, b) < R.tieMax : d < 0 && tieOf(r, a, b) > 0))) return true
  if (fx.soothe !== undefined && (r.heroes[fx.soothe]?.grudge ?? 0) > 0) return true
  if (fx.foe !== undefined && armies.some((a) => a.faction === fx.foe!.faction && a.morale > R.cardFishFloor)) return true
  if (fx.spy !== undefined && spyFresh(r, f, fx.spy).length > 0) return true
  if ((fx.haste ?? 0) !== 0 && wonderWorkOf(r, f) !== null) return true
  if (fx.post !== undefined && r.heroes[fx.post[0]]?.post !== fx.post[1] && canPost(r, fx.post[0], fx.post[1])) return true
  return fx.stat !== undefined || fx.wed !== undefined || fx.moor !== undefined || fx.wander !== undefined || fx.lean !== undefined || fx.join !== undefined || fx.leave !== undefined || (fx.quiet ?? 0) > 0 || fx.engine !== undefined || fx.free !== undefined || fx.waive !== undefined
}

/** 이 답을 고르면 무슨 일이든 일어날 수 있나 (굴리거나 쏘는 답은 어느 한쪽이라도) */
export function answerMoves(r: Realm, c: Card, pick: 0 | 1 | 2): boolean {
  const p = cardPreview(r, c, pick)
  return p !== null && [p.sure, p.win ?? {}, p.lose ?? {}].some((fx) => fxMoves(r, r.player, fx))
}

/** 빈 답이 하나도 없는 카드인가 (형 12-25 · 「고를 게 없는」 카드는 뽑지 않는다) */
export const cardWhole = (r: Realm, c: Card): boolean => cardPicks(c).every((p) => answerMoves(r, c, p))

/**
 * 이 답의 값을 못 치르나: 곡식이 값의 cardPayLeast 만큼도 없다 (혼례는 온 값을 다 내야 치른다).
 * 곡식 한 톨 없이 둑을 쌓고, 도적이 곡식 1 을 받고 돌아섰다 (비평 12-27). 쇠를 사고파는 것처럼 낸 만큼 받는 답도 같은 자로 잰다
 */
export function cardCant(r: Realm, c: Card, pick: 0 | 1 | 2, have: Pick<Stock, 'grain' | 'iron'> = r.stock[r.player] ?? { grain: 0, iron: 0 }, base: Pick<Stock, 'grain' | 'iron'> = have): boolean {
  const sure = cardPreview(r, c, pick, { grain: Infinity, iron: Infinity }, undefined, undefined, base)?.sure
  const price = -(sure?.grain ?? 0)
  return price > 0 && have.grain < price * (sure!.wed !== undefined ? 1 : P.realm.cardPayLeast)
}

/** 고르지 않으면 걸리는 답 — cardFallback 의 답. 그 값을 못 치르면 치를 수 있는 다른 답 (손으로 쏘는 답은 빼고 · 하나도 없으면 본래 답) */
export function cardDefault(r: Realm, c: Card, have?: Pick<Stock, 'grain' | 'iron'>, base?: Pick<Stock, 'grain' | 'iron'>): 0 | 1 | 2 {
  const first = cardFallback(c.kind, c.kind === 'skyfest' && c.grand === true)
  if (!cardCant(r, c, first, have, base)) return first
  return cardPicks(c).find((p) => p !== first && cardPreview(r, c, p)?.hand !== true && !cardCant(r, c, p, have, base)) ?? first
}

/** 아직 우리 판에 없는 손님의 사람됨: 떠돌이 명단의 사람 · 붉은 돛 배의 허황옥 */
export const guestOf = (id: string | undefined): Hero | undefined => HERO_POOL.find((h) => h.id === id) ?? (id === HEO_HWANGOK.id ? HEO_HWANGOK : undefined)

/** 한 갈래의 일을 판에 건다 — 실제로 오간 곡식·쇠·집을 tally 에 */
function applyFx(r: Realm, f: string, fx: CardFx, tally: { grain: number; iron: number; hh: number }, lines: ReportLine[]): void {
  const R = P.realm
  const st = (r.stock[f] ??= { grain: 0, iron: 0 })
  if (fx.grain !== undefined && fx.wed === undefined) { const d = Math.max(-st.grain, fx.grain); st.grain += d; tally.grain += d } // 혼례 값은 아래 wed 가 치른다 (두 번 냈다 · 비평 12-27)
  if (fx.iron !== undefined) { const d = Math.max(-st.iron, fx.iron); st.iron += d; tally.iron += d }
  for (const [id, d] of fx.hurt ?? []) { const n = r.nodes[id]; if (n !== undefined) { n.hh -= d; tally.hh -= d } }
  for (const [id, d] of fx.gain ?? []) { const n = r.nodes[id]; if (n !== undefined && n.owner === f) { n.hh += d; tally.hh += d } }
  if (fx.stat !== undefined) {
    const [id, s, d] = fx.stat
    const h = r.heroes[id]
    if (h !== undefined && h.status === 'free') {
      h[s] += d
      ;(h.grown ??= {})[s] = (h.grown[s] ?? 0) + d
      lines.push({ kind: 'grow', hero: id, stat: s, ...(d !== 1 ? { n: d } : {}) })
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
  if (fx.post !== undefined) postTo(r, fx.post[0], fx.post[1], lines)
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
  if (fx.moor !== undefined) {
    const p = guestOf(fx.moor[0])
    if (p !== undefined && r.heroes[p.id] === undefined && !(r.wanderers ?? []).some((w) => w.hero.id === p.id)) {
      ;(r.wanderers ??= []).push({ hero: structuredClone(p), node: fx.moor[1], until: r.season + seasons(r, R.cardMoorStay), price: R.cardMoorPrice })
      if (!(r.poolUsed ?? []).includes(p.id)) (r.poolUsed ??= []).push(p.id)
    }
  }
  if (fx.quiet !== undefined) r.quietUntil = Math.max(r.quietUntil ?? 0, r.season + seasons(r, fx.quiet))
  if (fx.engine !== undefined && r.nodes[fx.engine]?.owner === f && r.factions[f] !== undefined) {
    // 투석기 한 대 · 다룰 사람 catapultCrew 명 (값은 안 든다). 거기 선 군대에 붙고, 없으면 새 군대로 선다
    const equip = r.factions[f]!.equip
    let army = byId(Object.values(r.armies)).find((a) => a.faction === f && a.at === fx.engine && a.march === null && a.lent === undefined)
    if (army === undefined) {
      const id = newArmyId(r, f)
      army = { id, faction: f, hero: null, mix: {}, equip, morale: 1, at: fx.engine, march: null }
      r.armies[id] = army
    }
    addMen(army, 'catapult', catapultCrew(), equip)
  }
  if (fx.leave !== undefined) {
    const h = r.heroes[fx.leave]
    const at = homeOf(r, f)
    if (h !== undefined && h.faction === f && at !== null) {
      const led = armyOfHero(r, h.id)
      if (led !== null) led.hero = null // 이끌던 군대는 그 자리에 남는다
      const { bond: _b, awayUntil: _a, ...rest } = h
      delete r.heroes[h.id]
      ;(r.wanderers ??= []).push({ hero: { ...rest, at: null, post: null }, node: at, until: r.season + seasons(r, R.echoLeaveStay), price: poolPrice(h) })
      if (!(r.poolUsed ?? []).includes(h.id)) (r.poolUsed ??= []).push(h.id)
    }
  }
  if (fx.lean !== undefined) { const y = r.heroes[fx.lean[0]]; if (y !== undefined) leanHero(y, fx.lean[1]) }
  if (fx.free !== undefined) { const y = r.heroes[fx.free]; if (y !== undefined && y.captor === f) releaseHero(r, y, 'kin', lines) }
  if (fx.spy !== undefined) spyNation(r, f, fx.spy)
  if (fx.waive !== undefined) waiveTribute(r, fx.waive.faction, f, r.season + fx.waive.turns)
  if (fx.haste !== undefined) shiftWonder(r, f, fx.haste)
  if (fx.join !== undefined) {
    const p = guestOf(fx.join)
    const at = homeOf(r, f)
    if (p !== undefined && at !== null) r.heroes[p.id] = { ...structuredClone(p), faction: f, status: 'free', captor: null, at, post: null, bond: R.bondHired }
  }
}

/** 1 — 이번 계절 카드의 답을 건다. 고르지 않았으면 cardFallback (첫째 · 망명자는 돌려보낸다 · 장수 다툼은 침묵) */
export function resolveCard(r: Realm, orders: readonly Order[], lines: ReportLine[], base?: { readonly grain: number; readonly iron: number }): void {
  const c = r.card
  const f = r.player
  if (c === undefined || c === null || f === undefined) return
  r.card = null
  if (c.season !== r.season || !cardValid(r, c)) return
  noteSeen(r, c)
  const o = orders.find((x): x is Extract<Order, { kind: 'card' }> => x.kind === 'card' && x.faction === f)
  // 고르지 않으면 첫째 — 다만 망명자는 돌려보낸다 (가만히 있는데 장수가 느는 일이 없게 · 받으려면 눌러서) · 장수 다툼은 침묵
  const picks = cardPicks(c)
  const grand = c.kind === 'skyfest' && c.grand === true
  let pick: 0 | 1 | 2 = o !== undefined && picks.includes(o.pick) ? o.pick : o !== undefined ? 0 : cardDefault(r, c, undefined, base)
  // 손으로 쏘는 답(바다도적 막기)을 골랐는데 판을 안 쐈으면(옛 초안 · 쏘지 않고 닫음) 장수에게 맡긴다 (굴림)
  const perfect = o?.perfect === true
  const held = o !== undefined && typeof o.held === 'number' && Number.isFinite(o.held) ? Math.max(0, Math.min(3, Math.floor(o.held))) : undefined
  if (held === undefined && cardPreview(r, c, pick)?.hand === true) pick = 2
  const plan = cardPreview(r, c, pick, undefined, held, perfect, base)!
  const tally = { grain: 0, iron: 0, hh: 0 }
  const armies = Object.values(r.armies).map(a => ({ army: a, morale: a.morale }))
  const favorBefore = Object.keys(r.factions).filter(o => o !== f).map(o => [o, favorOf(r, f, o)] as const)
  const bondBefore = freeHeroes(r, f).map(h => ({ hero: h, bond: bondOf(r, h) ?? 0 }))
  const harvestBefore = r.harvestMod?.[f]
  const watchBefore = Object.values(r.nodes).filter(n => n.owner === f).map(n => [n.id, r.watch[n.id]?.alert ?? 0] as const)
  const known = new Set(Object.keys(r.heroes))
  const leaver = plan.sure.leave !== undefined ? r.heroes[plan.sure.leave]?.name : undefined
  const tie0 = c.hero !== undefined && c.hero2 !== undefined ? tieOf(r, c.hero, c.hero2) : 0
  const { free, spy, waive, haste } = plan.sure
  const read = spy !== undefined ? spyFresh(r, f, spy).length : 0
  applyFx(r, f, plan.sure, tally, lines)
  let good: boolean | undefined = plan.good
  if (plan.chance !== undefined) {
    good = roll(r.seed, r.season, `card-res:${c.kind}:${plan.die}`) < plan.chance
    const fx = good ? plan.win : plan.lose
    if (fx !== undefined) applyFx(r, f, fx, tally, lines)
  }
  const { grain, iron, hh } = tally
  noteEcho(r, c, pick, { paid: Math.max(0, -grain), caught: plan.good === true && perfect && held === 3, tie: tie0 }) // 이 답이 몇 달 뒤 돌아온다
  const hero = plan.hero
  const largest = (values: readonly number[]) => values.reduce((max, d) => Math.abs(d) > Math.abs(max) ? d : max, 0)
  const morale = Math.round(100 * largest(armies.filter(x => x.army.faction === f).map(x => x.army.morale - x.morale)))
  const foeMorale = Math.round(100 * largest(armies.filter(x => x.army.faction !== f).map(x => x.army.morale - x.morale)))
  const favor = Math.round(largest(favorBefore.map(([o, was]) => favorOf(r, f, o) - was)))
  const bond = Math.round(largest(bondBefore.map(x => (bondOf(r, x.hero) ?? 0) - x.bond)))
  const watch = Math.round(100 * largest(watchBefore.map(([id, alert]) => (r.watch[id]?.alert ?? 0) - alert)))
  const joined = [plan.sure.join, plan.win?.join, plan.lose?.join].find((id) => id !== undefined && !known.has(id) && r.heroes[id] !== undefined)
  const { post, wed: pair } = plan.sure
  const harvestNow = r.harvestMod?.[f]
  const harvest = harvestNow !== undefined ? Math.round((harvestNow.mul - 1) * 100) : 0
  lines.push({
    kind: 'card', faction: f, card: c.kind, pick, ...(grand ? { grand: true as const } : {}), ...(c.why !== undefined ? { why: c.why } : {}), ...(c.pair !== undefined ? { pair: c.pair } : {}),
    // 답의 이름은 카드에 떠 있던 그대로 적는다 (내놓으라는 나라가 있는 도망자 · 둑과 보 · 싸우는 중의 마한왕)
    ...(c.from !== undefined ? { from: c.from } : {}), ...(c.was !== undefined ? { was: c.was.kind } : {}), ...(c.war === true ? { war: true as const } : {}), ...(c.guest !== undefined ? { guest: c.guest } : {}),
    ...(post !== undefined ? { post: r.heroes[post[0]]?.post === post[1] } : {}),
    ...(pair !== undefined && r.heroes[pair[0]]?.spouse !== pair[1] ? { short: true as const } : {}),
    ...(plan.good !== undefined && held !== undefined ? { held } : {}),
    ...(plan.good === true && perfect && held === 3 ? { perfect: true } : {}),
    ...(grain !== 0 ? { grain } : {}), ...(iron !== 0 ? { iron } : {}), ...(hh !== 0 ? { hh } : {}),
    ...(morale !== 0 ? { morale } : {}), ...(foeMorale !== 0 ? { foeMorale } : {}), ...(favor !== 0 ? { favor } : {}), ...(bond !== 0 ? { bond } : {}),
    ...(harvestNow !== harvestBefore ? { harvest } : {}), ...(watch !== 0 ? { watch } : {}), ...(joined !== undefined ? { joined } : {}), ...(leaver !== undefined ? { name: leaver } : {}),
    ...(good !== undefined ? { good } : {}), ...(hero !== undefined ? { hero } : {}), ...(c.node !== undefined ? { node: c.node } : {}),
    ...(free !== undefined && r.heroes[free]?.status === 'free' ? { freed: free } : {}),
    ...(spy !== undefined && read > 0 ? { spied: { faction: spy, n: read, grain: Math.round(r.stock[spy]?.grain ?? 0) } } : {}),
    ...(waive !== undefined ? { waived: waive } : {}), ...(haste !== undefined ? { haste } : {}),
  })
}

/** 본 카드로 적는다: 갈래는 한동안 안 온다 (형 12-25 · 옛 셈은 주인공이 바뀌면 새 카드로 쳤다) · 사람이나 나라마다 한 번뿐인 카드는 그 열쇠도 (boardcards.onceKey) */
function noteSeen(r: Realm, c: Card): void {
  const seen = (r.cardSeen ??= {})
  seen[c.kind] = c.season
  const once = onceKey(c)
  if (once !== null) seen[once] = c.season
}

/** 점괘를 볼 수 있나 — 이번 계절에 제사를 지냈거나 무당 핏줄 장수가 있다 */
function canDivine(r: Realm, f: string, lines: readonly ReportLine[]): { ok: boolean; shaman: boolean } {
  const shaman = freeHeroes(r, f).some((h) => hasTrait(h, 'shaman')) || Object.values(r.heroes).some((h) => h.faction === f && h.status === 'free' && hasTrait(h, 'shaman'))
  // 달 시계 — 막 지난 계절의 어느 달이든 제사를 지냈으면 (stepCards 는 새 계절 첫 턴에 돈다)
  const rite = monthly(r) ? r.riteSeason?.[f] === seasonIdx(r) - 1 : lines.some((l) => l.kind === 'rite' && l.faction === f)
  return { ok: shaman || rite, shaman }
}

/** 펼 때 다시 맞춘다: 그새 대장간이나 놓을 자리가 사라졌으면 투석기 답을, 꾸러 올 나라와 싸우게 됐거나 그 곳간이 찼으면 꿔 주는 답을 뺀다 */
function fitCard(r: Realm, c: Card): Card {
  if (c.kind === 'bounty' && c.from !== undefined && !needsSeed(r, r.player, c.from)) {
    const { from: _f, ...rest } = c
    return rest
  }
  if (c.kind !== 'smith') return c
  const { engine: _e, ...rest } = c
  const spot = engineSpot(r, r.player)
  return spot !== null ? { ...rest, engine: spot } : rest
}

/** 카드를 안 펴는 판인가: 배우는 판 · 끝난 판 */
const cardsOff = (r: Realm): boolean => r.player === undefined || r.region === 'tutorial' || runOver(r)

/** 이 계절의 카드: 장 카드 → 뒷일 → (뒷일이 온 다음 계절은 쉰다) → 미리 뽑아 둔 카드. 미리 뽑은 것이 그새 못 쓰게 됐으면 지금 사정으로 다시 뽑는다 */
function cardNow(r: Realm, lines: ReportLine[]): Card | null {
  const ch = chapterCard(r, r.season)
  if (ch !== null) return cardValid(r, ch) ? ch : null
  const late = festDue(r) ? null : openEcho(r, lines, (c) => cardWhole(r, c)) // 제천 달의 자리는 제천 대회 것
  if (late !== null) return late
  if (echoResting(r)) return null
  const next = r.cardNext
  if (next === null) return null // 조용한 계절로 정해졌다
  const open = (x: Card | null | undefined): Card | null => {
    if (x == null || x.season !== r.season || RETIRED.has(x.kind)) return null
    const c = fitCard(r, x)
    return cardValid(r, c) && cardFits(r, c) && boardDue(r, c) && cardWhole(r, c) ? c : null
  }
  return open(next) ?? open(drawCard(r, r.season))
}

/**
 * 11 — 계절을 넘긴 뒤: 미리 뽑아 둔 카드를 펴고, 그다음 계절 카드를 뽑아 둔다. 점괘가 되면 그 카드를 엿본다.
 * (계절이 이미 하나 올라간 뒤에 부른다 — r.season 은 새 계절)
 */
export function stepCards(r: Realm, lines: ReportLine[]): void {
  const f = r.player
  if (cardsOff(r)) {
    r.card = null
    r.cardNext = null
    return
  }
  r.card = cardNow(r, lines)
  // 편 카드는 바로 「본 것」 — 다음 계절 카드를 미리 뽑기 전에 적어야 바로 다음 칸에 같은 것이 안 온다 (sim-lens 11-04 · F13)
  if (r.card !== null) noteSeen(r, r.card)
  const soon = (seasonIdx(r) + 1) * perSeason(r) // 다음 계절의 첫 턴 (첫 카드는 계절 가운데 달에 펴므로 계절 번호로 센다)
  r.cardNext = drawCard(r, soon)
  const dv = canDivine(r, f, lines)
  if (!dv.ok) return
  const acc = Math.min(0.95, P.realm.omenRight + (dv.shaman ? P.realm.omenShaman : 0))
  // 다음 계절에 펴질 것: 장 카드 → 뒷일 → 쉬는 계절이면 없음 → 뽑아 둔 카드 (cardNow 와 같은 차례).
  // 첫 달이 비었으면 그 계절 둘째 · 셋째 달에 올 것까지: 제천 대회 → 뒷일 (맞는 점괘가 「조용한 계절」이라 한 가을에 나라에서 가장 큰 잔치가 열렸다 · 비평 12-27)
  const whole = (c: Card): boolean => cardWhole(r, c)
  const last = soon + perSeason(r) - 1
  const first = (chapterCard(r, soon) ?? peekEcho(r, soon, whole))?.kind ?? (echoResting(r, soon) ? null : r.cardNext?.kind ?? null)
  const fest = first === null && festWithin(r, soon, last)
  const truth: CardKind | null = first ?? (fest ? 'skyfest' : peekEcho(r, last, whole)?.kind ?? null)
  // 헛점괘도 이 판의 그 계절에 정말 올 수 있는 일만 본다 (자유 판에 「붉은 돛」이, 봄을 앞두고 「사냥 대회」가 보였다)
  const may = new Set<CardKind>(candidates(r, f, soon).map((x) => x.card.kind))
  const other: Array<CardKind | null> = [null, ...CARD_KINDS.filter((k) => may.has(k))].filter((x) => x !== truth)
  const right = other.length === 0 || roll(r.seed, r.season, 'omen') < acc
  const shown = right ? truth : other[Math.floor(roll(r.seed, r.season, 'omen-wrong') * other.length)]!
  lines.push({ kind: 'omen', faction: f, card: shown, right, shaman: dv.shaman, ...(right && fest ? { grand: true as const } : {}) })
}

/** 달마다 (제천 대회까지 편 뒤): 이번 달 카드 자리가 비었으면 때가 된 뒷일을 편다 (echoes.ts) */
export function stepEchoes(r: Realm, lines: ReportLine[]): void {
  if (cardsOff(r) || isSeasonStart(r) || (r.card != null && r.card.season === r.season)) return
  const c = openEcho(r, lines, (x) => cardWhole(r, x))
  if (c !== null) r.card = c
}
