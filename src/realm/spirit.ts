/**
 * 소도의 신령 — 시험판 (형 12-15 「소도에만 만들어지게 · 3마리 랜덤 · 각성한 캐릭터는 자동으로 열전 돌릴 수 있어서」).
 *
 *  - 소도에 신령 하나가 깃든다: 구미호(숲) · 이무기(여울) · 불가사리(목책). 잡을 때까지 그 자리에 있고, 잡으면 spiritBackMonths 달 뒤 다른 신령이 온다
 *  - 처음은 손으로: 장수 하나로 셋을 다 잡으면 그 장수가 각성한다 (raid/link.ts AWAKEN_STAGES — 있던 규칙 그대로)
 *  - 각성한 장수는 대신 보낼 수 있다: 그달은 판을 비우고(awayUntil) 다음 달에 보상의 일부를 들고 온다 (stepSpirit)
 *  - 소도는 아무도 차지하지 못하는 땅이라 판 끝까지 자리가 없어지지 않는다
 * 지금은 1장(마한 · 백제)에서만 켠다 (SPIRIT_REGIONS). 다른 나라가 먼저 잡는 겨룸은 아직 없다.
 */
import type { Realm, RNode, RegionId, ReportLine } from './types.ts'
import { P } from '../tune/params.ts'
import { DEMO } from './edition.ts'
import { realmScale } from './scale.ts'
import { armyOfHero, homeOf, isAway, isRuler } from './heroes.ts'
import { raidIntroOpen } from './raid-month.ts'

export type SpiritStage = 'forest' | 'ford' | 'palisade'
export const SPIRIT_STAGES: readonly SpiritStage[] = ['forest', 'ford', 'palisade']
const SPIRIT_REGIONS: readonly RegionId[] = ['mahan']

export interface Spirit { readonly node: string; readonly stage: SpiritStage }
export interface SpiritGot { readonly grain: number; readonly iron: number; readonly morale: boolean }

export const spiritOn = (r: Pick<Realm, 'region'>): boolean => !DEMO && SPIRIT_REGIONS.includes(r.region ?? 'byeonhan-mini')

const seats = (r: Realm): RNode[] => Object.values(r.nodes).filter((n) => n.kind === 'sodo').sort((a, b) => (a.id < b.id ? -1 : 1))
const pickAt = (r: Realm, salt: number, n: number): number => ((Math.imul((r.seed >>> 0) ^ 0x3c91b7e5, 2654435761) ^ Math.imul((r.spirits?.n ?? 0) + salt, 0x85ebca6b)) >>> 0) % n

/**
 * 지금 소도에 깃든 신령. open = 열전에서 열린 판(앞 판을 깨야 다음이 열린다 · raid/meta.ts stageOpen) — 안 열린 신령은 안 나온다.
 * 방금 잡은 신령은 다음 차례에 빠진다
 */
export function spiritOf(r: Realm, open: readonly SpiritStage[] = SPIRIT_STAGES): Spirit | null {
  if (!spiritOn(r) || !raidIntroOpen(r)) return null
  const s = r.spirits
  if (s !== undefined && (s.trip !== undefined || r.season - s.t < P.realm.spiritBackMonths)) return null
  const at = seats(r)
  const list = SPIRIT_STAGES.filter((x) => open.includes(x))
  const pool = list.length > 1 ? list.filter((x) => x !== s?.last) : list
  if (at.length === 0 || pool.length === 0) return null
  return { node: at[pickAt(r, 1, at.length)]!.id, stage: pool[pickAt(r, 7, pool.length)]! }
}

/** 잡으면 얻는 것 — 손으로 잡으면 온 군대의 사기도 가득 찬다. sent = 대신 보낸 장수 */
export function spiritReward(r: Realm, sent = false): SpiritGot {
  const s = realmScale(r, r.player) * (sent ? P.realm.spiritSentShare : 1)
  return { grain: Math.round(P.realm.spiritGrain * s), iron: Math.round(P.realm.spiritIron * s), morale: !sent }
}

function give(r: Realm, got: SpiritGot): void {
  const st = r.stock[r.player]
  if (st !== undefined) { st.grain += got.grain; st.iron += got.iron }
  if (got.morale) for (const a of Object.values(r.armies)) if (a.faction === r.player) a.morale = Math.max(a.morale, P.realm.moraleMax)
}

/** 손으로 잡았다 — 같은 신령을 두 번 세지 않는다 */
export function winSpirit(r: Realm, s: Spirit): SpiritGot | null {
  const now = r.spirits
  if (now !== undefined && now.n > 0 && now.t === r.season) return null
  const got = spiritReward(r)
  give(r, got)
  r.spirits = { n: (now?.n ?? 0) + 1, t: r.season, last: s.stage }
  return got
}

/** 대신 보낼 수 있나 — 안 되면 까닭 (화면이 글로 옮긴다) */
export function sendWhy(r: Realm, hero: string): 'awake' | 'ruler' | 'busy' | 'march' | null {
  const h = r.heroes[hero]
  if (h === undefined || h.faction !== r.player || h.status !== 'free' || h.ascended !== true) return 'awake'
  if (isRuler(r, hero)) return 'ruler'
  if (isAway(r, hero) || (h.woundedUntil !== undefined && h.woundedUntil > r.season)) return 'busy'
  const a = armyOfHero(r, hero)
  return a !== null && a.march !== null ? 'march' : null
}

/** 각성한 장수를 대신 보낸다 — 이끌던 군대는 그 자리에 남고, 돌아와 다시 맡는다 */
export function sendSpirit(r: Realm, hero: string, s: Spirit): boolean {
  if (sendWhy(r, hero) !== null) return false
  const h = r.heroes[hero]!, a = armyOfHero(r, hero)
  if (a !== null) { a.hero = null; h.at = a.at }
  h.awayUntil = r.season
  r.spirits = { n: r.spirits?.n ?? 0, t: r.spirits?.t ?? r.season, ...(r.spirits?.last !== undefined ? { last: r.spirits.last } : {}),
    trip: { hero, stage: s.stage, from: r.season, ...(a !== null ? { army: a.id } : {}) } }
  return true
}

/** 9 — 대신 간 장수가 돌아온다 (season.ts · 달이 넘어갈 때) */
export function stepSpirit(r: Realm, lines: ReportLine[]): void {
  const t = r.spirits?.trip
  if (t === undefined || r.spirits === undefined) return
  r.spirits = { n: r.spirits.n + 1, t: t.from, last: t.stage }
  const h = r.heroes[t.hero]
  if (h === undefined || h.faction !== r.player || h.status !== 'free') return
  const a = t.army !== undefined ? r.armies[t.army] : undefined
  if (a !== undefined && a.faction === r.player && a.hero === null) { a.hero = h.id; h.at = null } else h.at ??= homeOf(r, r.player)
  const got = spiritReward(r, true)
  give(r, got)
  lines.push({ kind: 'spirit', faction: r.player, hero: h.id, stage: t.stage, grain: got.grain, iron: got.iron })
}
