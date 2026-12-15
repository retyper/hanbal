/**
 * 장수 열전은 장수마다 본편 한 달에 한 번 (형 11-19 「그래야 자연스럽게 한 달에 장수들 열전 다 하고 다음 달 할 거 같아」).
 * 11-22 형 「열전은 한 달에 한 캐릭터만 한 번」 → 장수 전체에서도 한 달에 raidMonthAll 번(1) · 그 한 번은 지도 위 열전 표적(raid-bounty.ts).
 *
 * 기록은 판(Realm.raidRuns)에 둔다: 장수 id → 나간 턴(t) · 그 턴에 나간 횟수(n). 판마다 따로다.
 *  - 출전 단추를 눌러 열전 판이 시작된 때 센다 (중간에 나가도 그 달은 쓴 것 · raid-main.ts → app.ts 'hanbal.raid.start')
 *  - 턴이 바뀌면(다음 달) 옛 기록은 저절로 안 맞아 풀린다. 옛 계절 시계 판은 한 턴 = 한 계절이라 한 계절에 한 번이다
 *  - 판의 셈(sim)은 이 기록을 읽지 않는다 (A1). 화면이 읽어 단추를 잠그고 추천에서 뺀다
 */
import type { Realm, ReportLine } from './types.ts'
import { P } from '../tune/params.ts'
import { seasons } from './calendar.ts'

/** 열전 한도를 보는 판 — 각성 쉼(raidRestLeft)은 장수·시계가 있을 때만 */
type RaidBook = Pick<Realm, 'season' | 'raidRuns'> & Partial<Pick<Realm, 'heroes' | 'clock'>>

/** 한 장수가 한 달에 나갈 수 있는 횟수 (params raidPerMonth · 적어도 1) */
export const raidCap = (): number => Math.max(1, Math.round(P.realm.raidPerMonth))

/** 이번 턴에 이 장수가 열전에 나간 횟수 — 옛 저장·깨진 칸은 0 */
export function raidUsed(r: Pick<Realm, 'season' | 'raidRuns'>, id: string): number {
  const book = r.raidRuns
  if (book === null || typeof book !== 'object') return 0
  const e = book[id]
  return e !== undefined && e !== null && e.t === r.season && typeof e.n === 'number' && e.n > 0 ? e.n : 0
}

/** 장수 전체가 한 달에 나갈 수 있는 횟수 (params raidMonthAll · 형 11-22 「한 달에 한 캐릭터만 한 번」) */
export const raidMonthCap = (): number => Math.max(1, Math.round(P.realm.raidMonthAll))
/** 이번 턴에 장수 전체가 열전에 나간 횟수 */
export function raidMonthUsed(r: Pick<Realm, 'season' | 'raidRuns'>): number {
  const book = r.raidRuns
  if (book === null || typeof book !== 'object') return 0
  let n = 0
  for (const e of Object.values(book)) if (e !== null && typeof e === 'object' && e.t === r.season && typeof e.n === 'number' && e.n > 0) n += e.n
  return n
}
/** 이번 달 열전이 아직 남았나 (장수 전체) */
export const raidMonthOpen = (r: Pick<Realm, 'season' | 'raidRuns'>): boolean => raidMonthUsed(r) < raidMonthCap()
/** 이번 달 열전에 나간 장수 (먼저 나간 차례 · 없으면 빈 칸) */
export function raidMonthHeroes(r: Pick<Realm, 'season' | 'raidRuns'>): string[] {
  const book = r.raidRuns
  if (book === null || typeof book !== 'object') return []
  return Object.entries(book).filter(([, e]) => e !== null && typeof e === 'object' && e.t === r.season && e.n > 0).map(([k]) => k)
}

/** 이번 턴에 이 장수로 열전에 더 나갈 수 있나 — 장수마다 한도와 장수 전체 한도를 둘 다 본다 */
export const raidOpen = (r: RaidBook, id: string): boolean => raidUsed(r, id) < raidCap() && raidMonthOpen(r) && raidRestLeft(r, id) === 0
/** 각성한 장수가 열전에 다녀온 뒤 다시 나가기까지 남은 턴 (형 12-15 「각성캐릭 보내고 나면 한달만에 오지말고 3개월로」) · 0 이면 나갈 수 있다 */
export function raidRestLeft(r: RaidBook, id: string): number {
  if (r.heroes?.[id]?.ascended !== true) return 0
  const e = r.raidRuns?.[id]
  if (e === undefined || e === null || typeof e.t !== 'number') return 0
  return Math.max(0, e.t + seasons(r, P.realm.awakenRaidRest) - r.season)
}

// 행군·외교 같은 첫 결과가 나왔을 때 연다. 조용한 시작과 옛 저장은 세 달 뒤에 연다.
export function raidIntroOpen(r: Pick<Realm, 'region' | 'season' | 'raidIntroReady'>): boolean {
  return r.region !== 'tutorial' && r.season > 0 && (r.raidIntroReady === true || r.season >= 3)
}
export const campaignRaidOpen = (r: Realm, id: string): boolean => raidIntroOpen(r) && raidOpen(r, id)

/** 우리 명령의 결과를 센다. 적의 일방 공격이나 아직 도착하지 않은 행군은 기다린다. */
export function noteRaidIntro(before: Realm, after: Realm, lines: readonly ReportLine[]): void {
  if (before.region === 'tutorial' || raidIntroOpen(after)) return
  const me = before.player
  if (lines.some(l => l.kind === 'arrive' ? before.armies[l.army]?.faction === me || after.armies[l.army]?.faction === me
    : l.kind === 'battle' ? l.atkFaction === me || l.defender === me && l.led === true
    : l.kind === 'take' || l.kind === 'contest' ? l.faction === me
    : l.kind === 'envoy' || l.kind === 'envoyHeld' ? l.from === me
    : false)) after.raidIntroReady = true
}

/** 이 장수가 이번 턴에 열전에 나갔다 — 지난 턴 기록은 걷어 낸다 (판이 끝없이 불지 않게) */
export function markRaid(r: Realm, id: string): void {
  const n = raidUsed(r, id) + 1
  const keep: Record<string, { t: number; n: number }> = {}
  const book = r.raidRuns !== null && typeof r.raidRuns === 'object' ? r.raidRuns : {}
  // 지난 턴 기록은 걷되, 각성 쉼(raidRestLeft)이 남은 장수의 기록은 둔다
  for (const [k, e] of Object.entries(book)) if (e !== null && typeof e === 'object' && (e.t === r.season || raidRestLeft(r, k) > 0)) keep[k] = { t: e.t, n: e.n }
  keep[id] = { t: r.season, n }
  r.raidRuns = keep
}
