/**
 * 유물 — 이긴 판의 껴묻거리를 장수가 지닌다 (docs/realm/HERO-GROWTH.md ★ 둘째 판 §B · 형 10-26: "획득한 유물은 장수가 장착 … 아티팩트 같은 느낌으로").
 *
 *   판 끝   이기면 「옛 무덤을 열었다」 — 판의 땅에서 상자 셋 (drawChests · 판의 시드로 정한다 → 다시 열어도 같은 셋). 하나를 고른다.
 *   단련터  장수마다 유물 한 칸 (단련 relicTwoAt 넘으면 두 칸). 다른 장수가 지녔으면 먼저 빼야 한다. 유물은 잃지 않는다.
 *   다음 판 판을 열 때 우리 장수(drillRealm 뒤)에 지닌 유물을 붙인다 (relicRealm) — `Hero.relics`. 판은 그 효과를 읽는다.
 *   강화  가진 것을 또 고르면 한 단계 (★ relicLvMax 까지 · 고른 횟수 n 으로 센다) — 단계는 `Hero.relicLv` 로 판에 들고 간다 (FOCUS F).
 *   드문 상자 판 끝 무덤에 relicRareChance 몫으로 넷째 상자 — 귀함·보배만 (drawRare).
 *
 * 표는 data/relics.ts. 순수한 셈만 한다 — 판 밖 기록(hanbal.realm.relics)을 이 기기에 두는 일은 화면(ui/realm/relics.ts)이 한다.
 * 굴림은 roll(시드) 뿐 (A1).
 */
import { roll } from '../core/rng.ts'
import { P } from '../tune/params.ts'
import { monthly, type ClockKind } from './calendar.ts'
import { lang } from '../i18n/lang.ts'
import { RELIC, RELICS, poolOf, type RelicDef, type RelicFx, type RelicNumKind, type RelicTier } from './data/relics.ts'
import type { GrowStat, Hero, Realm, RegionId } from './types.ts'

// ───────── 판 안 — 지닌 유물의 효과

/** 그 장수가 지닌 유물 (표에 없는 id 는 건너뛴다) */
export function relicDefs(h: Pick<Hero, 'relics'> | null | undefined): RelicDef[] {
  const out: RelicDef[] = []
  for (const id of h?.relics ?? []) { const d = RELIC[id]; if (d !== undefined) out.push(d) }
  return out
}

type NumKind = RelicNumKind
type Holder = Pick<Hero, 'relics' | 'relicLv'>

// ───────── 강화 — 가진 유물을 또 얻으면 한 단계 오른다 (FOCUS F · 형: "판 수만큼 하면 얻을 유물이 없음")

/**
 * 강화가 효과를 키우는 꼴 — 단계마다 세기(효과가 없을 때와의 차이)가 relicUpStep 만큼 는다.
 *   add  더하는 몫 × (사기 5% → 7.5% → 10%)
 *   mul  1 위로 곱하는 몫 (기병 ×1.25 → ×1.375 → ×1.5)
 *   cut  1 아래로 곱하는 몫 — 거듭제곱이라 0 에 닿지 않는다 (뿔잔 ×0.5 → ×0.35 → ×0.25)
 *   int  정수 + relicUpInt (능력치 +1 → +2 → +3)
 *   slow 길·큰 제사 줄임 — 판을 통째로 줄이니 느리게 (relicUpSlow 올림)
 */
type Grow = 'add' | 'mul' | 'cut' | 'int' | 'slow'
const GROW: Readonly<Record<RelicFx['kind'], Grow>> = {
  morale: 'add', farm: 'add', crown: 'add', envoy: 'add',
  horse: 'mul', bond: 'mul', chant: 'mul', woo: 'mul', blessing: 'mul',
  steady: 'cut', feast: 'cut', stealth: 'cut',
  stat: 'int', room: 'int', iron: 'int', duel: 'int', escape: 'int', ward: 'int',
  march: 'slow', altar: 'slow',
}

/** 효과 한 조각의 숫자 — 그 강화 단계에서 (★ 하나면 손잡이 그대로 · 손잡이가 꺼져 있으면 강화해도 꺼진 채) */
export function relicValue(f: RelicFx, lv: number): number {
  const R = P.realm
  const v = R[f.by]
  const up = Math.max(0, Math.floor(lv) - 1)
  const g = GROW[f.kind]
  if (up === 0 || v === (g === 'mul' || g === 'cut' ? 1 : 0)) return v
  const m = 1 + up * R.relicUpStep
  switch (g) {
    case 'add': return v * m
    case 'mul': return 1 + (v - 1) * m
    case 'cut': return v ** m
    case 'int': return v + up * R.relicUpInt
    case 'slow': return v + Math.ceil(up * R.relicUpSlow)
  }
}

/** 그 유물이 오를 수 있는 끝 단계 — relicLvMax 까지, 다음 단계가 효과를 바꾸지 않으면 거기서 멈춘다 (빈 강화를 내밀지 않는다) */
export function relicTop(id: string): number {
  const d = RELIC[id]
  if (d === undefined) return 1
  const cap = Math.max(1, Math.floor(P.realm.relicLvMax))
  let top = 1
  for (let lv = 2; lv <= cap; lv++) {
    if (!d.fx.some((f) => relicValue(f, lv) !== relicValue(f, lv - 1))) break
    top = lv
  }
  return top
}

/** 단계를 그 유물의 1..끝 사이로 */
export const clampLv = (id: string, lv: number | undefined): number => Math.max(1, Math.min(relicTop(id), Math.floor(lv ?? 1)))

/** 판 안의 장수가 지닌 그 유물의 단계 (옛 저장 · 강화 안 한 것은 1) */
export const relicLvOf = (h: Holder | null | undefined, id: string): number => clampLv(id, h?.relicLv?.[id])

/** 그 효과의 숫자들 — 지닌 유물마다 (강화 단계까지) */
function knobs(h: Holder | null | undefined, kind: NumKind): number[] {
  const out: number[] = []
  for (const d of relicDefs(h)) for (const f of d.fx) if (f.kind === kind) out.push(relicValue(f, relicLvOf(h, d.id)))
  return out
}

/** 더하는 효과의 합 (사기 · 철 · 수확 · 사신 · 겨루기) — 없으면 0 */
export function relicSum(h: Holder | null | undefined, kind: NumKind): number {
  return knobs(h, kind).reduce((a, b) => a + b, 0)
}

/** 곱하는 효과의 곱 (기병 힘 · 정) — 없으면 1 */
export function relicMul(h: Holder | null | undefined, kind: NumKind): number {
  return knobs(h, kind).reduce((a, b) => a * b, 1)
}

/** 그 효과를 지닌 유물이 있나 (손잡이 값과 상관없이) */
export function relicHas(h: Pick<Hero, 'relics'> | null | undefined, kind: NumKind): boolean {
  return relicDefs(h).some((d) => d.fx.some((f) => f.kind === kind))
}

/** 그 효과를 지닌 첫 유물의 id — 보고에 이름을 적으려고 */
export function relicWith(h: Pick<Hero, 'relics'> | null | undefined, kind: NumKind): string {
  return relicDefs(h).find((d) => d.fx.some((f) => f.kind === kind))?.id ?? ''
}

/** 판마다 몇 번 쓰는 효과(오리모양 토기 escape · 진묘수 ward)의 남은 횟수 */
export function relicLeft(h: Pick<Hero, 'relics' | 'relicLv' | 'relicSpent'> | null | undefined, kind: 'escape' | 'ward'): number {
  return Math.max(0, Math.floor(relicSum(h, kind)) - (h?.relicSpent?.[kind] ?? 0))
}

/** 판마다 몇 번 쓰는 효과를 한 번 쓴다 — 판 안의 장수에 적는다 (다음 판은 새 몸이라 다시 찬다) */
export function spendRelic(h: Hero, kind: 'escape' | 'ward'): void {
  h.relicSpent = { ...(h.relicSpent ?? {}), [kind]: (h.relicSpent?.[kind] ?? 0) + 1 }
}

/**
 * 나라에 걸리는 효과 — 그 나라의 쉬는(잡히지 않은) 장수 가운데 가장 큰 것. 금동대향로의 제사 배수(blessing · 없으면 1)와 큰 제사 길(altar · 없으면 0).
 * 하나는 한 사람만 지니니 겹치지 않는다
 */
export function relicBest(r: Realm, faction: string, kind: 'blessing' | 'altar'): number {
  let best = kind === 'blessing' ? 1 : 0
  for (const h of Object.values(r.heroes)) {
    if (h.faction !== faction || h.status !== 'free' || h.relics === undefined) continue
    best = Math.max(best, kind === 'blessing' ? relicMul(h, kind) : relicSum(h, kind))
  }
  return best
}

/** 간두령 — 이끄는 군대 사기 덤 */
export const relicMoraleOf = (h: Holder | null): number => relicSum(h, 'morale')
/** 천마도 말다래 · 기마인물형 토기 — 이끄는 기병의 힘 배수 */
export const relicHorseMulOf = (h: Holder | null): number => relicMul(h, 'horse')

/** 유물 id → 강화 단계 (판 밖 기록의 relicLevels · 판 안 Hero.relicLv) — 없는 id 는 1 */
export type RelicLv = Readonly<Record<string, number>>

/** 지닌 유물이 넓힌 단련 그릇 — 능력치마다 (stat 유물은 그릇을 먹지 않으니 여기 안 든다) */
export function relicRoom(ids: readonly string[], lv: RelicLv = {}): Partial<Record<GrowStat, number>> {
  const out: Partial<Record<GrowStat, number>> = {}
  for (const id of ids) for (const f of RELIC[id]?.fx ?? []) if (f.kind === 'room') out[f.stat] = (out[f.stat] ?? 0) + relicValue(f, clampLv(id, lv[id]))
  return out
}

/** 지닌 유물이 판을 열 때 더하는 능력치 */
export function relicStats(ids: readonly string[], lv: RelicLv = {}): Partial<Record<GrowStat, number>> {
  const out: Partial<Record<GrowStat, number>> = {}
  for (const id of ids) for (const f of RELIC[id]?.fx ?? []) if (f.kind === 'stat') out[f.stat] = (out[f.stat] ?? 0) + relicValue(f, clampLv(id, lv[id]))
  return out
}

/** 장수 하나가 지니는 유물 수 — 단련 단계로 */
export function slotsFor(level: number): number {
  return level >= P.realm.relicTwoAt ? P.realm.relicSlotsHigh : P.realm.relicSlots
}

// ───────── 다음 판 — 유물을 지니고 온다

/** 유물을 지닌 몸 — 능력치 유물은 10 에 막힌 몫을 뺀 만큼 더한다 (relicAdd). 강화한 것은 relicLv 에 단계를 적는다. 지닌 것이 없으면 받은 그대로 */
export function applyRelics(hero: Hero, ids: readonly string[], lv: RelicLv = {}): Hero {
  const keep = ids.filter((id) => RELIC[id] !== undefined)
  if (keep.length === 0) return hero
  const out: Hero = { ...hero, relics: keep }
  const up: Record<string, number> = {}
  for (const id of keep) { const n = clampLv(id, lv[id]); if (n > 1) up[id] = n }
  if (Object.keys(up).length > 0) out.relicLv = up
  const add: Partial<Record<GrowStat, number>> = {}
  for (const [s, n] of Object.entries(relicStats(keep, up)) as Array<[GrowStat, number]>) {
    const v = Math.min(10, hero[s] + n)
    if (v > hero[s]) add[s] = v - hero[s]
    out[s] = v
  }
  if (Object.keys(add).length > 0) out.relicAdd = add
  return out
}

/**
 * 판을 열 때 — 우리 장수(처음 장수 · 군주 · 데려온 동행)에 지닌 유물을. 남의 나라 장수 · 배우는 판은 안 붙인다.
 * 칸 수는 판을 열 때의 단련 단계로 (drillRealm 뒤에 부른다). lv 는 판 밖 기록의 강화 단계 (relicLevels). 붙인 장수 id 를 돌려준다
 */
export function relicRealm(r: Realm, wear: Readonly<Record<string, readonly string[]>>, lv: RelicLv = {}): string[] {
  if (r.region === 'tutorial') return []
  const out: string[] = []
  for (const id of Object.keys(r.heroes).sort()) {
    const h = r.heroes[id]!
    const ids = wear[id]
    if (h.faction !== r.player || h.relics !== undefined || ids === undefined || ids.length === 0) continue
    const next = applyRelics(h, ids.slice(0, slotsFor(h.drill?.lv ?? 0)), lv)
    if (next === h) continue
    r.heroes[id] = next
    out.push(id)
  }
  return out
}

// ───────── 판 밖 기록 — 모은 유물 · 지닌 장수 · 연 무덤

export interface RelicOwn {
  /** 고른 횟수 (같은 것을 또 고르면 는다) — 강화 단계는 이것으로 센다 (relicLevel · 끝 단계에서 멈춘다) */
  n: number
  /** 처음 찾은 판의 시드 · 땅 */
  seed: number
  region?: RegionId
}

/** 연 무덤 — 놓인 상자 셋(드문 상자가 놓이면 넷) · 고른 것 (아직 안 골랐으면 null) */
export interface RelicTomb {
  ids: string[]
  pick: string | null
  /** 드문 상자 — 판 끝에만 놓이는 넷째 상자의 유물 (ids 맨 뒤에도 있다 · 옛 기록 · 안 놓인 판은 없다) */
  rare?: string
  /** 고른 유물을 이미 가졌을 때 고르기 전의 단계 — 강화를 보여 준다 (새로 얻었으면 없다) */
  was?: number
}

/** 가진 유물의 강화 단계 — 고른 횟수로 센다 (옛 기록도 n 이 있으니 그대로 · n 이 깨졌으면 1). 없으면 0 */
export function relicLevel(own: { readonly n?: number } | undefined, id: string): number {
  if (own === undefined) return 0
  return clampLv(id, typeof own.n === 'number' && Number.isFinite(own.n) ? own.n : 1)
}

/** 가진 유물 가운데 ★ 둘 이상인 것의 단계 — 판을 열 때 relicRealm 에, 단련터 그릇 셈에 넘긴다 */
export function relicLevels(own: Readonly<Record<string, { readonly n?: number }>>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const id of Object.keys(own)) { const lv = relicLevel(own[id], id); if (lv > 1) out[id] = lv }
  return out
}

/** 더 오를 수 있나 — 가졌고 끝 단계 아래 */
const canUp = (owned: Readonly<Record<string, { readonly n?: number }>>, id: string): boolean => owned[id] !== undefined && relicLevel(owned[id], id) < relicTop(id)

export interface RelicStore {
  v: 1
  own: Record<string, RelicOwn>
  /** 장수 id → 지닌 유물 (칸 차례) */
  wear: Record<string, string[]>
  /** 판(시드) → 연 무덤 — 같은 판은 한 번만 고른다 */
  tombs: Record<string, RelicTomb>
  /** tombs 의 판 차례 — 오래된 것부터 덜어 낸다 */
  order: string[]
  /** 끼운 것을 마지막으로 바꾼 때 (기기 시계 ms · 판에는 안 쓴다) — 두 기기를 맞출 때 나중 것을 따른다 (net/bundle mergeRelics) */
  wearAt?: number
}

export function emptyRelics(): RelicStore {
  return { v: 1, own: {}, wear: {}, tombs: {}, order: [] }
}

const tierWeight = (t: RelicTier): number =>
  Math.max(0, t === 'legend' ? P.realm.relicWeightLegend : t === 'rare' ? P.realm.relicWeightRare : P.realm.relicWeightCommon)

type Owned = Readonly<Record<string, { readonly n?: number }>>

/** 차례대로 — 그 땅의 새 것 · 그 땅의 오를 것 · 다른 땅의 새 것 · 다른 땅의 오를 것 · (다 오른 뒤에야) 그 땅의 것 · 아무것 */
function chestTiers(region: RegionId, owned: Owned, only: (d: RelicDef) => boolean, full: boolean): RelicDef[][] {
  const pool = poolOf(region).filter(only)
  const rest = RELICS.filter((x) => only(x) && !pool.includes(x))
  const fresh = (xs: RelicDef[]): RelicDef[] => xs.filter((x) => owned[x.id] === undefined)
  const up = (xs: RelicDef[]): RelicDef[] => xs.filter((x) => canUp(owned, x.id))
  const tiers = [fresh(pool), up(pool), fresh(rest), up(rest)]
  return full ? [...tiers, pool, rest] : tiers
}

/** 그 묶음에서 귀함 무게로 하나 — 판의 시드로 */
function drawOne(from: readonly RelicDef[], seed: number, i: number, key: string): RelicDef {
  const total = from.reduce((s, x) => s + tierWeight(x.tier), 0)
  let at = roll(seed, i, key) * (total > 0 ? total : from.length)
  for (const x of from) {
    at -= total > 0 ? tierWeight(x.tier) : 1
    if (at < 0) return x
  }
  return from[from.length - 1]!
}

/**
 * 옛 무덤의 상자 — 판의 땅에서 relicChests 개 (판의 시드로 정한다). 아직 없는 것부터, 모자라면 더 오를 것 · 그래도 모자라면 다른 땅의 것.
 * 다 오른 유물(★ 끝)은 모든 유물이 다 오른 뒤에야 놓인다. 귀함마다 무게(흔함 6 · 귀함 3 · 보배 1)로 뽑는다. 같은 것은 두 번 안 놓인다
 */
export function drawChests(seed: number, region: RegionId, owned: Owned): string[] {
  const n = Math.max(1, Math.floor(P.realm.relicChests))
  const tiers = chestTiers(region, owned, () => true, true)
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    const from = tiers.map((t) => t.filter((x) => !out.includes(x.id))).find((t) => t.length > 0)
    if (from === undefined) break
    out.push(drawOne(from, seed, i, `relic-chest:${region}`).id)
  }
  return out
}

/**
 * 드문 상자 — 판 끝 무덤에만, relicRareChance 몫으로 넷째 상자가 놓인다 (판의 시드로 정한다). 귀함·보배만 든다:
 * 아직 없는 것 · 없으면 더 오를 것 (다 올랐으면 안 놓인다). 이미 놓인 셋(taken)과는 겹치지 않는다
 */
export function drawRare(seed: number, region: RegionId, owned: Owned, taken: readonly string[]): string | null {
  if (roll(seed, 0, `relic-rare:${region}`) >= P.realm.relicRareChance) return null
  const from = chestTiers(region, owned, (d) => d.tier !== 'common', false).map((t) => t.filter((x) => !taken.includes(x.id))).find((t) => t.length > 0)
  return from === undefined ? null : drawOne(from, seed, 0, `relic-rare-pick:${region}`).id
}

/** 이 판의 무덤 — 상자 셋 (+ 드문 상자) · 아직 안 골랐다 */
export function drawTomb(seed: number, region: RegionId, owned: Owned): RelicTomb {
  const ids = drawChests(seed, region, owned)
  const rare = drawRare(seed, region, owned, ids)
  return rare === null ? { ids, pick: null } : { ids: [...ids, rare], pick: null, rare }
}

/** 판의 열쇠 — 시드 (같은 판은 몇 번을 열어도 한 번만 고른다) */
export const tombKey = (seed: number): string => String(seed)

/** 무덤을 연다 — 이미 연 판이면 그 무덤 그대로, 아니면 새로 상자를 놓은 새 기록 */
export function openTomb(store: RelicStore, seed: number, region: RegionId): RelicStore {
  const key = tombKey(seed)
  if (store.tombs[key] !== undefined) return store
  const order = [...store.order.filter((x) => x !== key), key]
  const tombs = { ...store.tombs, [key]: drawTomb(seed, region, store.own) }
  while (order.length > Math.max(1, P.realm.relicKeepRuns)) delete tombs[order.shift()!]
  return { ...store, tombs, order }
}

/**
 * 상자 하나를 고른다 — 그 판에서 한 번만 · 놓인 상자 가운데서만. 못 고르면 받은 그대로.
 * 이미 가진 것이면 한 단계 오른다(n + 1 · 끝 단계에서 멈춘다) — 무덤에 고르기 전 단계(was)를 적어 강화를 보여 준다
 */
export function pickTomb(store: RelicStore, seed: number, id: string, region?: RegionId): RelicStore {
  const key = tombKey(seed)
  const t = store.tombs[key]
  if (t === undefined || t.pick !== null || !t.ids.includes(id) || RELIC[id] === undefined) return store
  const had = store.own[id]
  const own: Record<string, RelicOwn> = { ...store.own, [id]: had !== undefined ? { ...had, n: Math.max(1, Math.floor(had.n || 1)) + 1 } : { n: 1, seed, ...(region !== undefined ? { region } : {}) } }
  const tomb: RelicTomb = { ...t, pick: id, ...(had !== undefined ? { was: relicLevel(had, id) } : {}) }
  return { ...store, own, tombs: { ...store.tombs, [key]: tomb } }
}

/** 그 유물을 지닌 장수 — 없으면 null */
export function holderOf(store: RelicStore, relic: string): string | null {
  for (const hid of Object.keys(store.wear).sort()) if (store.wear[hid]!.includes(relic)) return hid
  return null
}

/**
 * 장수의 칸에 유물을 끼운다 — 가진 것만 · 칸은 slotsFor(단련). 다른 장수가 지닌 것은 먼저 빼야 한다.
 * 같은 장수의 다른 칸에 있었으면 자리만 바꾼다. 못 끼우면 받은 그대로
 */
export function equip(store: RelicStore, hero: string, slot: number, relic: string, level: number): RelicStore {
  if (store.own[relic] === undefined || RELIC[relic] === undefined) return store
  const slots = slotsFor(level)
  if (slot < 0 || slot >= slots) return store
  const holder = holderOf(store, relic)
  if (holder !== null && holder !== hero) return store
  const wear: Record<string, string[]> = {}
  for (const [hid, ids] of Object.entries(store.wear)) {
    const left = ids.filter((x) => x !== relic)
    if (left.length > 0) wear[hid] = left
  }
  const mine = (wear[hero] ?? []).slice(0, slots)
  if (slot < mine.length) mine[slot] = relic
  else mine.push(relic)
  wear[hero] = mine
  return { ...store, wear }
}

/** 장수의 칸을 비운다 */
export function unequip(store: RelicStore, hero: string, slot: number): RelicStore {
  const ids = store.wear[hero]
  if (ids === undefined || slot < 0 || slot >= ids.length) return store
  const left = ids.filter((_, i) => i !== slot)
  const wear = { ...store.wear }
  if (left.length > 0) wear[hero] = left
  else delete wear[hero]
  return { ...store, wear }
}

// ───────── 글 — 효과 한 줄

const STAT_WORD: Readonly<Record<GrowStat, string>> = { mu: '무예', tong: '통솔', ryak: '지략', chi: '내정', deok: '매력' }
const pct = (v: number): string => `${Math.round(v * 100)}%`
const times = (v: number): string => String(Math.round(v * 100) / 100)
/** 유물은 다음 판에 들고 간다 — 새 판은 달 시계라 판 밖 화면(무덤·단련터)의 글은 달로 (marchCut 은 턴을 깎는다) */
const NEW_CLOCK: ClockKind = { clock: 'month' }
const turnOf = (c: ClockKind): string => (monthly(c) ? '달' : '계절')

/** 효과 한 조각의 글 — 판이 하는 그대로 */
export function fxText(f: RelicFx, lv = 1, c: ClockKind = NEW_CLOCK): string {
  const v = relicValue(f, lv)
  if (lang() === 'en') return fxTextEn(f, v, c)
  switch (f.kind) {
    case 'stat': return `${STAT_WORD[f.stat]} +${v}`
    case 'room': return `${STAT_WORD[f.stat]} 그릇 +${v}`
    case 'morale': return `이끄는 군대 사기 +${pct(v)}`
    case 'horse': return `이끄는 기병 힘 +${pct(v - 1)}`
    case 'bond': return `정이 ${times(v)}배 빨리 찬다`
    case 'iron': return `맡은 고을 철 +${v} (계절마다)`
    case 'farm': return `맡은 고을 수확 +${pct(v)}`
    case 'crown': return `군주가 지니면 나라 수확 +${pct(v)}`
    case 'envoy': return `따라간 사신이 받아들여질 몫 +${pct(v)}`
    case 'duel': return `겨루기 무예 +${v}`
    case 'chant': return `비기가 진중 굿이 된다 · 굿의 사기 +${pct(v - 1)}`
    case 'steady': return `함께 싸우는 군사가 지는 합에서 사기가 ${pct(1 - v)} 덜 꺾인다`
    case 'escape': return `싸움에서 잡히거나 쓰러질 때 다친 몸으로 빠져나온다 (판마다 ${v}번)`
    case 'march': return `이끄는 군대가 길에서 ${v}${turnOf(c)} 덜 걸린다 (적어도 한 ${turnOf(c)})`
    case 'feast': return `군사 잔치에 드는 곡식 −${pct(1 - v)}`
    case 'woo': return `회유할 때 마음의 벽이 ${times(v)}배 빨리 깎인다`
    case 'blessing': return `나라 제사 효과 ${times(v)}배 (무당 핏줄과 같다)`
    case 'altar': return `큰 제사 길에 내리 지낼 제사 −${v}`
    case 'ward': return `맡은 고을에 쳐들어온 적을 싸움 없이 돌려보낸다 (판마다 ${v}번)`
    case 'stealth': return `자객·구출로 보내면 들킬 몫 −${pct(1 - v)}`
  }
}

const STAT_EN: Readonly<Record<GrowStat, string>> = { mu: 'Might', tong: 'Command', ryak: 'Strategy', chi: 'Rule', deok: 'Charm' }
/** 효과 한 조각의 영어 글 (fxText 와 같은 값) */
function fxTextEn(f: RelicFx, v: number, c: ClockKind): string {
  const turn = (n: number): string => `${n} ${monthly(c) ? (n === 1 ? 'month' : 'months') : (n === 1 ? 'season' : 'seasons')}`
  switch (f.kind) {
    case 'stat': return `${STAT_EN[f.stat]} +${v}`
    case 'room': return `${STAT_EN[f.stat]} cap +${v}`
    case 'morale': return `Morale of the army led +${pct(v)}`
    case 'horse': return `Strength of cavalry led +${pct(v - 1)}`
    case 'bond': return `Bonds grow ${times(v)}× faster`
    case 'iron': return `Iron +${v} in the town held (each season)`
    case 'farm': return `Harvest +${pct(v)} in the town held`
    case 'crown': return `Realm harvest +${pct(v)} when the ruler carries it`
    case 'envoy': return `Envoys it travels with are accepted +${pct(v)} more often`
    case 'duel': return `Duel might +${v}`
    case 'chant': return `The special art becomes a war rite · Rite morale +${pct(v - 1)}`
    case 'steady': return `Troops fighting alongside lose ${pct(1 - v)} less morale in lost clashes`
    case 'escape': return `Escapes wounded instead of being captured or felled (${v} per game)`
    case 'march': return `The army led arrives ${turn(v)} sooner (at least ${turn(1)})`
    case 'feast': return `Army feasts cost −${pct(1 - v)} grain`
    case 'woo': return `Wears down resistance ${times(v)}× faster when winning someone over`
    case 'blessing': return `Realm rites ${times(v)}× as strong (like shaman blood)`
    case 'altar': return `Great Rite path needs ${v} fewer rites in a row`
    case 'ward': return `Turns back enemies attacking the town held without a fight (${v} per game)`
    case 'stealth': return `Assassins and rescuers sent are spotted −${pct(1 - v)} less`
  }
}

/** 유물 하나의 효과 한 줄 */
export function relicLine(id: string, lv = 1, c: ClockKind = NEW_CLOCK): string {
  const d = RELIC[id]
  if (d === undefined) return ''
  return d.fx.map((f) => fxText(f, lv, c)).join(' · ')
}
