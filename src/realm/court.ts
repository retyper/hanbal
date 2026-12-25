/**
 * 조정 건의 — 자리에 앉은 사람이 석 달에 한 번 일을 들고 온다 (형 12-25 「내정에 직위를 생성하는거랑 거기에 인물 배치하는거랑 어떤식으로 해야 재밌을까?」).
 *
 * 1. 자리마다 결이 둘 — 앉힌 사람이 타고난 능력치의 짝으로 갈린다 (styleOf · 굴림 없음). 같은 재상이라도 누구는 유민을 부르자 하고 누구는 공사를 끝내자 한다.
 * 2. 계절 둘째 달에 두 사람이 서로 다른 일을 권한다. 그달에 사건 카드가 있으면 셋째 달, 그때도 있으면 그 계절은 쉰다 (stepCourt).
 *    둘이 안 차면 자리 없는 장수가 맞은편에 선다. 할 데가 없거나 곳간이 모자란 사람은 말하지 않는다.
 * 3. 고른 일은 있는 명령을 싸게, 여러 곳에 한꺼번에 한다 (resolveCourt). 못 뽑힌 자리는 다음 몫이 하나 커진다. 안 골라도 잃는 것이 없다.
 * 4. 자리 없는 장수의 말이 세 번 뽑히면 자리를 청한다. 앉히면 밀려난 이만 서운하다.
 *
 * 화면과 엔진이 courtPlan 하나를 같이 읽는다 — 보인 값과 치른 값이 어긋날 수 없다. 우리가 모르는 적의 이야기는 하지 않는다 (knows).
 * 판 상태만 읽고 쓴다 · 굴림 없음 (결정론 A1).
 */
import { P } from '../tune/params.ts'
import { isSeasonStart, perSeason, seasonIdx, seasonOf } from './calendar.ts'
import { SEV_KINDS, type CardKind } from './data/cards.ts'
import { relationOf } from './diplomacy.ts'
import { knows } from './discovery.ts'
import { armCost, callPrice, callWhy, homeRoom, inboundOf, resolveRites, riteCost, riteWhy, stockOf, upkeepOf } from './economy.ts'
import { addBond, bondOf, isRuler } from './heroes.ts'
import { TIERS, upgradeKind } from './kit.ts'
import { SEATS, applySeat, heroSeat, openSeats, palaceTier, seatBlocked, seatFirst, seatHero, type Seat } from './palace.ts'
import type { Court, CourtAct, CourtVoice, GrowStat, Hero, Order, Realm, ReportLine } from './types.ts'
import type { UnitKind } from './battle.ts'
import { rushCost } from './works.ts'

const byId = <T extends { id: string }>(xs: Iterable<T>): T[] => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
/** 앞의 셈이 같을 때 id 차례 */
const lower = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

// ───────── 결

/** 자리마다의 두 결 — 앞이 왼쪽 칸 (화면) */
export const COURT_ACTS: Readonly<Record<Seat, readonly [CourtAct, CourtAct]>> = { chancellor: ['call', 'rush'], general: ['arm', 'guard'], priest: ['heaven', 'heart'] }
/** 일마다 몫을 재는 능력치 */
export const ACT_STAT: Readonly<Record<CourtAct, GrowStat>> = { call: 'chi', rush: 'chi', arm: 'mu', guard: 'tong', heaven: 'deok', heart: 'deok' }

/** 타고난 능력치 — 이 판에서 자란 몫과 각성 몫을 뺀다 (판 도중에 결이 뒤집히지 않게) */
const inborn = (h: Hero, s: GrowStat): number => h[s] - (h.grown?.[s] ?? 0) - (h.ascended === true ? P.realm.ascendBonus : 0)

/** 이 사람이 그 자리에서 권하는 일 */
export function styleOf(h: Hero, seat: Seat): CourtAct {
  const R = P.realm
  switch (seat) {
    case 'chancellor': return inborn(h, 'deok') - inborn(h, 'ryak') >= R.courtGiveGap ? 'call' : 'rush'
    case 'general': return inborn(h, 'mu') - inborn(h, 'tong') >= R.courtStrikeGap ? 'arm' : 'guard'
    case 'priest': return h.uiri - inborn(h, 'ryak') >= R.courtHeavenGap ? 'heaven' : 'heart'
  }
}

/** 능력치만의 몫 — 1 ~ 3 */
export function statSize(h: Hero, act: CourtAct): number {
  const v = h[ACT_STAT[act]]
  return v >= P.realm.courtStat3 ? 3 : v >= P.realm.courtStat2 ? 2 : 1
}

/** 이 사람이 그 자리에 앉아 말하면 몇 곳 — 첫 자리 +1 · 지난번에 밀렸으면 +1 · 끝 courtMax. 자리 없는 사람은 늘 1 */
export function sizeOf(r: Realm, f: string, h: Hero, seat: Seat, out = false): number {
  if (out) return 1
  const wait = r.factions[f]?.seats?.[seat] === h.id && r.factions[f]?.seatWait?.[seat] === 1 ? 1 : 0
  return Math.min(P.realm.courtMax, statSize(h, styleOf(h, seat)) + (seatFirst(r, f, seat) ? 1 : 0) + wait)
}

// ───────── 일 (화면과 엔진이 같이 읽는 하나뿐인 셈)

export interface CourtPlan {
  readonly act: CourtAct
  readonly grain: number
  readonly iron: number
  /** 닿는 고을 · 군대 · 사람 */
  readonly nodes: readonly string[]
  readonly armies: readonly string[]
  readonly heroes: readonly string[]
  /** 고을마다 부르는 집 (call · nodes 와 같은 차례) */
  readonly homes: readonly number[]
  /** 무장을 올리는 사람 수 (arm) · 줄이는 달 (rush) */
  readonly men: number
  readonly turns: number
  /** 부를 빈 집이 없을 때 군사들이 얻는 사기 (call) */
  readonly morale?: number
  /** 짓는 것이 없을 때 거두는 곡식 (rush) */
  readonly levy?: number
  /** 하늘 — 제사를 지낸다 · 아니면 다음 계절 일을 미리 본다. ease 는 재해가 약해지는 칸 */
  readonly rite?: true
  readonly ease?: number
  /** 마음 — 깎는 벽 · 없으면 정 */
  readonly wall?: number
  readonly bond?: number
  /** 전쟁하는 나라와 맞닿았다 — 먼저 말한다 (guard) */
  readonly urgent?: true
}

const base = { grain: 0, iron: 0, nodes: [], armies: [], heroes: [], homes: [], men: 0, turns: 0 } as const

/** 이웃한 고을들 (id 차례) */
function around(r: Realm, node: string): string[] {
  const out = new Set<string>()
  for (const e of Object.values(r.edges)) if (e.a === node) out.add(e.b); else if (e.b === node) out.add(e.a)
  return [...out].sort()
}

/** 우리 고을이 남의 나라와 맞닿은 정도 — 2 전쟁하는 나라 · 1 화친도 동맹도 아닌 나라 · 0 없음. 아는 나라만 센다 */
function edgeHeat(r: Realm, f: string, node: string): 0 | 1 | 2 {
  let hot: 0 | 1 | 2 = 0
  for (const id of around(r, node)) {
    const o = r.nodes[id]?.owner
    if (o === null || o === undefined || o === f || !knows(r, f, o)) continue
    const s = relationOf(r, f, o).state
    if (s === 'war') return 2
    if (s === 'neutral') hot = 1
  }
  return hot
}

/** 이 일을 n 곳까지 하면 — 할 데가 없거나 곳간이 모자라면 null (그 사람은 말하지 않는다) */
export function courtPlan(r: Realm, f: string, act: CourtAct, n: number): CourtPlan | null {
  const R = P.realm
  const st = stockOf(r, f)
  switch (act) {
    case 'call': {
      // 유민 부르기 — 빈 집이 많은 고을부터. 한 계절 군량을 남기고, 곳간의 courtPurse 까지만
      const price = callPrice(r, f) * R.courtHalf
      let purse = Math.floor(Math.min(Math.max(0, st.grain - upkeepOf(r, f, false)), st.grain * R.courtPurse))
      const spots = byId(Object.values(r.nodes)).filter((x) => x.owner === f && callWhy(r, f, x.id) === null).map((x) => {
        const cap = homeRoom(x)
        return { id: x.id, k: Math.min(cap - x.hh - inboundOf(x, f), Math.max(Math.round(R.callMin), Math.floor(cap * R.callRoomShare))) }
      }).map((x) => ({ ...x, k: Math.floor(x.k) })).filter((x) => x.k > 0).sort((a, b) => b.k - a.k || lower(a.id, b.id))
      const nodes: string[] = [], homes: number[] = []
      let grain = 0
      for (const s of spots) {
        if (nodes.length >= n) break
        const k = Math.min(s.k, price > 0 ? Math.floor(purse / price) : s.k)
        if (k < 1) break
        const g = Math.ceil(k * price)
        nodes.push(s.id); homes.push(k); grain += g; purse -= g
      }
      if (nodes.length > 0) return { ...base, act, grain, nodes, homes }
      // 부를 빈 집이 없으면 군사들의 솥을 채운다 — 우리 땅에 쉬는, 사기가 낮은 군대부터
      const armies: string[] = []
      let men = 0, cost = 0
      purse = Math.floor(st.grain * R.courtPurse)
      for (const a of byId(Object.values(r.armies)).filter((x) => x.faction === f && x.march === null && r.nodes[x.at]?.owner === f && x.morale < R.moraleMax).sort((a, b) => a.morale - b.morale || lower(a.id, b.id))) {
        if (armies.length >= n) break
        const m = Object.values(a.mix).reduce<number>((s, k) => s + (k ?? 0), 0), g = Math.ceil(m * R.courtFeedGrain)
        if (m < 1 || cost + g > purse) continue
        armies.push(a.id); men += m; cost += g
      }
      return armies.length > 0 ? { ...base, act, grain: cost, armies, men, morale: R.courtFeedMorale } : null
    }
    case 'rush': {
      // 짓는 일터를 이번 달에 끝낸다 — 남은 달이 긴 것부터. 이달에 저절로 서는 것은 뺀다
      const list = (r.works ?? []).filter((w) => w.faction === f).map((w) => ({ id: w.node, c: rushCost(r, f, w.node) }))
        .filter((x): x is { id: string; c: NonNullable<ReturnType<typeof rushCost>> } => x.c !== null).sort((a, b) => b.c.turns - a.c.turns || lower(a.id, b.id))
      const nodes: string[] = []
      let grain = 0, turns = 0
      for (const x of list) {
        if (nodes.length >= n) break
        const g = Math.ceil(x.c.grain * R.courtHalf)
        if (grain + g > st.grain) continue
        nodes.push(x.id); grain += g; turns += x.c.turns
      }
      if (nodes.length > 0) return { ...base, act, grain, nodes, turns }
      // 짓는 것이 없으면 새는 세를 거둔다 — 집 많은 고을부터 (봇 판에서 셈하는 재상이 열에 아홉 계절 말이 없었다 · 12-25)
      const towns = byId(Object.values(r.nodes)).filter((x) => x.owner === f && x.kind !== 'sodo' && x.hh > 0).sort((a, b) => b.hh - a.hh || lower(a.id, b.id)).slice(0, n)
      const levy = Math.round(towns.reduce((s, x) => s + x.hh, 0) * R.harvestPerHH * R.courtLevy)
      return levy > 0 ? { ...base, act, nodes: towns.map((x) => x.id), levy } : null
    }
    case 'arm': {
      // 무장 올리기 — 가장 낮은 무장을 든 군대부터
      const list = byId(Object.values(r.armies)).filter((a) => a.faction === f).map((a) => ({ id: a.id, c: armCost(r, a.id) }))
        .filter((x): x is { id: string; c: NonNullable<ReturnType<typeof armCost>> } => x.c !== null).sort((a, b) => TIERS.indexOf(a.c.from) - TIERS.indexOf(b.c.from) || b.c.n - a.c.n || lower(a.id, b.id))
      const armies: string[] = []
      let grain = 0, iron = 0, men = 0
      for (const x of list) {
        if (armies.length >= n) break
        const g = Math.ceil(x.c.grain * R.courtHalf), i = Math.ceil(x.c.iron * R.courtHalf)
        if (grain + g > st.grain || iron + i > st.iron) continue
        armies.push(x.id); grain += g; iron += i; men += x.c.n
      }
      return armies.length > 0 ? { ...base, act, grain, iron, armies, men } : null
    }
    case 'guard': {
      // 국경 지키기 — 값이 없다. 전쟁하는 나라와 맞닿은 고을부터 · 이번 계절에 안 지킨 곳만
      const list = byId(Object.values(r.nodes)).filter((x) => x.owner === f && x.kind !== 'sodo' && (r.watch[x.id]?.alert ?? 0) < R.alertMax
        && !(r.watch[x.id]?.guarded !== undefined && seasonIdx(r, r.watch[x.id]!.guarded!) === seasonIdx(r)))
        .map((x) => ({ id: x.id, hot: edgeHeat(r, f, x.id), a: r.watch[x.id]?.alert ?? 0 })).filter((x) => x.hot > 0)
        .sort((a, b) => b.hot - a.hot || a.a - b.a || lower(a.id, b.id)).slice(0, n)
      return list.length > 0 ? { ...base, act, nodes: list.map((x) => x.id), ...(list[0]!.hot === 2 ? { urgent: true as const } : {}) } : null
    }
    case 'heaven': {
      // 봄·가을에 제사를 지낼 수 있으면 싸게. 아니면 다음 계절 일을 미리 보고, 재해면 몫만큼 약하게
      if (riteWhy(r, f) === null) {
        const c = riteCost(r, f, seasonOf(r)), mul = Math.max(R.courtRiteFloor, R.courtHalf - R.courtRiteStep * (n - 1))
        const grain = Math.ceil(c.grain * mul), iron = Math.ceil(c.iron * mul)
        if (st.grain >= grain && st.iron >= iron) return { ...base, act, grain, iron, rite: true }
      }
      return { ...base, act, ease: n }
    }
    case 'heart': {
      // 회유 중인 포로 하나의 마음의 벽 — 가장 낮은 이부터. 없으면 정이 옅은 장수들의 정
      const jailed = byId(Object.values(r.heroes)).filter((h) => h.status === 'captive' && h.captor === f && (h.persuade?.resist ?? 0) > 0)
        .sort((a, b) => a.persuade!.resist! - b.persuade!.resist! || lower(a.id, b.id))[0]
      if (jailed !== undefined) return { ...base, act, heroes: [jailed.id], wall: Math.min(jailed.persuade!.resist!, n * R.courtHeart) }
      const own = mine(r, f).filter((h) => (bondOf(r, h) ?? 100) < 100).sort((a, b) => (bondOf(r, a) ?? 0) - (bondOf(r, b) ?? 0) || lower(a.id, b.id)).slice(0, n)
      return own.length > 0 ? { ...base, act, heroes: own.map((h) => h.id), bond: R.courtBond } : null
    }
  }
}

/** 우리 장수 — 자유롭고 군주가 아니다 */
const mine = (r: Realm, f: string): Hero[] => byId(Object.values(r.heroes)).filter((h) => h.faction === f && h.status === 'free' && !isRuler(r, h.id))
/** 조정에 나와 말할 수 있는 몸 */
const present = (r: Realm, h: Hero): boolean => !(h.awayUntil !== undefined && h.awayUntil >= r.season) && !(h.woundedUntil !== undefined && h.woundedUntil > r.season)
  && !(r.expeditions ?? []).some((x) => x.hero === h.id)

/** 치른다 — 판을 바꾼다. 하늘이면 미리 본 일을 돌려준다 */
function apply(r: Realm, f: string, p: CourtPlan, lines: ReportLine[]): { omen?: CardKind | null; eased?: true } {
  const R = P.realm
  const st = stockOf(r, f)
  if (p.rite === true) {
    // 제사의 효과는 resolveRites 하나뿐이다 — 깎아 준 몫을 먼저 돌려 두고 제값을 치르게 한다
    const c = riteCost(r, f, seasonOf(r))
    st.grain += c.grain - p.grain
    st.iron += c.iron - p.iron
    resolveRites(r, [{ kind: 'rite', faction: f }], lines)
    return {}
  }
  st.grain -= p.grain
  st.iron -= p.iron
  switch (p.act) {
    case 'call':
      for (const id of p.armies) { const a = r.armies[id]!; a.morale = Math.min(R.moraleMax, a.morale + (p.morale ?? 0)) }
      p.nodes.forEach((id, i) => {
        const n = r.nodes[id]!
        n.inbound = { faction: f, n: inboundOf(n, f) + p.homes[i]! }
        n.calledAt = r.season
      })
      break
    case 'rush':
      if (p.levy !== undefined) { st.grain += p.levy; break }
      r.works = (r.works ?? []).map((w) => (w.faction === f && p.nodes.includes(w.node) ? { ...w, done: r.season } : w))
      break
    case 'arm':
      for (const id of p.armies) {
        const a = r.armies[id]!
        for (const k of (Object.keys(a.mix) as UnitKind[]).sort()) upgradeKind(a, k)
      }
      break
    case 'guard':
      for (const id of p.nodes) {
        const w = (r.watch[id] ??= { alert: 0, lull: 0 })
        w.alert = Math.min(R.alertMax, w.alert + R.guardAlert)
        w.lull = 0
        w.guarded = r.season
        delete w.path
      }
      break
    case 'heaven': {
      const c = r.cardNext ?? null
      if (c === null) return { omen: null }
      if (!SEV_KINDS.has(c.kind)) return { omen: c.kind }
      // 작은 재해보다 더 약해지면 오지 않는다
      const sev = (c.sev ?? 2) - (p.ease ?? 1)
      r.cardNext = sev >= 1 ? { ...c, sev: sev as 1 | 2 } : null
      return { omen: c.kind, eased: true }
    }
    case 'heart':
      for (const id of p.heroes) {
        const h = r.heroes[id]!
        if (p.wall !== undefined && h.persuade !== undefined) h.persuade.resist = Math.max(0, (h.persuade.resist ?? 0) - p.wall)
        else if (p.bond !== undefined) addBond(r, h, p.bond, lines)
      }
      break
  }
  return {}
}

// ───────── 여는 달

/** 자리를 청할 사람 — 자리 없이 courtAskWins 번 뽑혔고, 앉을 수 있는 몸이고, 지난 청에서 courtAskRest 계절이 지났다 */
function wantOf(r: Realm, f: string): NonNullable<Court['want']> | null {
  const fac = r.factions[f]!, now = seasonIdx(r)
  if (fac.wantAt !== undefined && now - fac.wantAt < P.realm.courtAskRest) return null
  for (const h of mine(r, f)) {
    if ((h.courtWins ?? 0) < P.realm.courtAskWins || heroSeat(r, h.id) !== null || !present(r, h)) continue
    const seats = openSeats(r, f).filter((s) => seatBlocked(r, f, s, h.id) === null)
      .sort((a, b) => Number(seatHero(r, f, a) !== null) - Number(seatHero(r, f, b) !== null) || h[ACT_STAT[styleOf(h, b)]] - h[ACT_STAT[styleOf(h, a)]] || SEATS.indexOf(a) - SEATS.indexOf(b))
    const seat = seats[0]
    if (seat === undefined) continue
    const over = seatHero(r, f, seat)
    return { hero: h.id, seat, ...(over !== null ? { over: over.id } : {}) }
  }
  return null
}

/** 이번 달 조정에 설 말들 — 앉은 이 둘까지, 모자라면 자리 없는 장수 하나 */
export function courtVoices(r: Realm, f: string): CourtVoice[] {
  const fac = r.factions[f]!, now = seasonIdx(r)
  const spoke = (s: Seat): number => fac.seatSpoke?.[s] ?? -1
  const open = openSeats(r, f)
  const seated = open.flatMap((seat) => {
    const h = seatHero(r, f, seat)
    if (h === null || !present(r, h) || (fac.seatSince?.[seat] !== undefined && seasonIdx(r, fac.seatSince[seat]!) === now)) return []
    const act = styleOf(h, seat), n = sizeOf(r, f, h, seat), p = courtPlan(r, f, act, n)
    return p === null ? [] : [{ v: { hero: h.id, seat, act, n } as CourtVoice, urgent: p.urgent === true }]
  }).sort((a, b) => Number(b.urgent) - Number(a.urgent) || spoke(a.v.seat) - spoke(b.v.seat) || open.indexOf(a.v.seat) - open.indexOf(b.v.seat)).slice(0, 2).map((x) => x.v)
  if (seated.length >= 2) return seated
  // 맞은편 — 오래 안 나온 자리의 일부터, 그 일을 가장 잘하는 이
  const rest = mine(r, f).filter((h) => heroSeat(r, h.id) === null && present(r, h))
  for (const seat of [...SEATS].sort((a, b) => spoke(a) - spoke(b) || SEATS.indexOf(a) - SEATS.indexOf(b))) {
    const cand = rest.map((h) => ({ h, act: styleOf(h, seat) })).filter((x) => seated.every((v) => v.act !== x.act))
      .sort((a, b) => b.h[ACT_STAT[b.act]] - a.h[ACT_STAT[a.act]] || lower(a.h.id, b.h.id))
    const one = cand.find((x) => courtPlan(r, f, x.act, 1) !== null)
    if (one !== undefined) return [...seated, { hero: one.h.id, seat, act: one.act, n: 1, out: true }]
  }
  return seated
}

/** 턴을 넘긴 뒤 — 이번 달에 조정이 열리나 (우리 나라만 · 계절에 한 번 · 사건 카드가 있는 달은 비킨다) */
export function stepCourt(r: Realm): void {
  const f = r.player
  delete r.court
  if (f === undefined || r.region === 'tutorial' || (r.outcome != null && r.endless !== true)) return
  const fac = r.factions[f]
  const now = seasonIdx(r)
  if (fac === undefined || palaceTier(r, f) < 2 || r.courtAt === now) return
  if (perSeason(r) > 1 && isSeasonStart(r)) return
  if (r.card != null && r.card.season === r.season) return
  // 막 앉은 이뿐이면 다음 계절부터
  if (!openSeats(r, f).some((s) => seatHero(r, f, s) !== null && !(fac.seatSince?.[s] !== undefined && seasonIdx(r, fac.seatSince[s]!) === now))) return
  const want = wantOf(r, f)
  const voices = want === null ? courtVoices(r, f) : []
  if (want === null && voices.length === 0) return
  r.courtAt = now
  for (const v of voices) (fac.seatSpoke ??= {})[v.seat] = now
  r.court = { season: r.season, voices, ...(want !== null ? { want } : {}) }
}

/** 우리 장수가 아직 그 자리에서 말할 수 있나 */
export const voiceHero = (r: Realm, v: { readonly hero: string }): Hero | null => {
  const h = r.heroes[v.hero]
  return h !== undefined && h.faction === r.player && h.status === 'free' ? h : null
}

/** 고른 답을 건다 — 다른 명령 뒤에 (손으로 먼저 한 곳은 빠지고 다음 곳이 든다) */
export function resolveCourt(r: Realm, orders: readonly Order[], lines: ReportLine[]): void {
  const c = r.court, f = r.player
  if (c === undefined || f === undefined) return
  delete r.court
  const fac = r.factions[f]
  if (fac === undefined || c.season !== r.season) return
  const pick = orders.find((x): x is Extract<Order, { kind: 'court' }> => x.kind === 'court' && x.faction === f)?.pick ?? null
  if (c.want !== undefined) {
    const h = voiceHero(r, c.want)
    if (h === null) return
    if (pick === null) { h.courtWins = P.realm.courtAskWins - 1; return } // 답을 미뤘다 — 한 번 더 뽑히면 다시 청한다
    fac.wantAt = seasonIdx(r)
    delete h.courtWins
    const over = seatHero(r, f, c.want.seat)
    if (pick === 0) {
      if (seatBlocked(r, f, c.want.seat, h.id) !== null) return
      applySeat(r, { kind: 'seat', faction: f, seat: c.want.seat, hero: h.id }, [])
      if (over !== null && over.id !== h.id) addBond(r, over, -P.realm.courtOust, lines)
    }
    lines.push({ kind: 'courtSeat', faction: f, hero: h.id, seat: c.want.seat, yes: pick === 0, ...(pick === 0 && over !== null && over.id !== h.id ? { over: over.id } : {}) })
    return
  }
  c.voices.forEach((v, i) => {
    if (v.out === true || fac.seats?.[v.seat] !== v.hero) return
    if (pick === i) { if (fac.seatWait !== undefined) delete fac.seatWait[v.seat] } else (fac.seatWait ??= {})[v.seat] = 1
  })
  const v = pick !== null ? c.voices[pick] : undefined
  const h = v !== undefined ? voiceHero(r, v) : null
  if (v === undefined || h === null) return
  const p = courtPlan(r, f, v.act, v.n)
  if (p === null) { if (v.out !== true && fac.seats?.[v.seat] === v.hero) (fac.seatWait ??= {})[v.seat] = 1; return } // 그새 할 데가 없어졌다 — 몫은 남는다
  if (v.out === true) h.courtWins = (h.courtWins ?? 0) + 1
  const got = apply(r, f, p, lines)
  lines.push({
    kind: 'court', faction: f, hero: h.id, seat: v.seat, act: v.act, n: Math.max(p.nodes.length, p.armies.length, p.heroes.length),
    ...(p.grain > 0 ? { grain: p.grain } : {}), ...(p.iron > 0 ? { iron: p.iron } : {}), ...(p.nodes.length > 0 ? { nodes: p.nodes } : {}),
    ...(p.levy !== undefined ? { levy: p.levy } : {}), ...(p.morale !== undefined ? { morale: Math.round(p.morale * 100) } : {}), ...(p.men > 0 ? { men: p.men } : {}), ...(p.homes.length > 0 ? { hh: p.homes.reduce((a, b) => a + b, 0) } : {}),
    ...(p.heroes.length > 0 ? { heroes: p.heroes } : {}), ...(p.rite === true ? { rite: true as const } : {}), ...(p.wall !== undefined ? { wall: p.wall } : {}), ...(p.bond !== undefined ? { bond: p.bond } : {}),
    ...(got.omen !== undefined ? { omen: got.omen } : {}), ...(got.eased === true ? { eased: true as const } : {}),
  })
}

/** 스스로 고르기 (봇 · 맡겨 둔 나라) — 맨 앞의 말. 급한 일이 앞에 서 있다 */
export function courtAuto(r: Realm, f: string): Order[] {
  return r.court !== undefined && r.player === f && r.court.season === r.season ? [{ kind: 'court', faction: f, pick: 0 }] : []
}
