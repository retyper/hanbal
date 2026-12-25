/**
 * 도읍 — 궁궐 네 단 · 조정 세 자리 (docs/realm/CAPITAL.md §1-1 · §1-2 · 카드 P1)
 *
 * 1. 궁궐: 1 군장의 큰 집 → 2 큰 마루 집 → 3 목책 궁 → 4 토성 궁성. 단 하나를 올리려면 palaceStages 번 나눠 붓는다
 *    (곡식 + 나무 · 3단부터 쇠). 값은 나라의 그릇(realmScale)을 따라 커진다 — 후반의 곡식이 들어갈 곳.
 *    도읍을 잃으면 한 단 내려온다 (불탄 궁). 4단 도읍은 지킴이 한 단 더 든든하다 (RNode.walled).
 * 2. 조정: 재상 · 대장군 · 천군 — 궁궐 2단부터 한 단에 자리 하나씩, 어느 자리를 먼저 열지는 고른다 (형 12-25). 장수 하나를 앉히면 그 장수는 도읍에 머물고(출정·맡기기에서 빠진다)
 *    계절마다 한 번 제 결대로 일을 들고 온다 (court.ts 조정 건의 · 형 12-25). 계절마다 앉은 장수와 군주의 정이 오른다.
 *
 * 판 상태만 읽고 쓴다 · 굴림 없음 (결정론 A1). AI 나라는 아직 안 쓴다.
 */
import { P } from '../tune/params.ts'
import { seasons } from './calendar.ts'
import { addGood, goodOf, stockOf } from './economy.ts'
import { addBond } from './heroes.ts'
import { realmScale } from './scale.ts'
import type { Hero, Order, Realm, ReportLine } from './types.ts'

export type Seat = 'chancellor' | 'general' | 'priest'
export const SEATS: readonly Seat[] = ['chancellor', 'general', 'priest']
export type PalaceTier = 1 | 2 | 3 | 4

export const PALACE_NAME: Readonly<Record<PalaceTier, string>> = { 1: '군장의 큰 집', 2: '큰 마루 집', 3: '목책 궁', 4: '토성 궁성' }

export interface SeatDef {
  readonly name: string
  /** 셈하는 능력치 */
  readonly stat: 'chi' | 'mu' | 'deok'
  /** 화면 아이콘 (그림 오기 전엔 이모지) */
  readonly emoji: string
  readonly icon: string
}

export const SEAT_DEFS: Readonly<Record<Seat, SeatDef>> = {
  chancellor: { name: '재상', stat: 'chi', emoji: '📜', icon: 'seat-chancellor' },
  general: { name: '대장군', stat: 'mu', emoji: '🪓', icon: 'seat-general' },
  priest: { name: '천군', stat: 'deok', emoji: '🔔', icon: 'seat-priest' },
}

// ───────── 궁궐

export const palaceTier = (r: Realm, f: string): PalaceTier => r.factions[f]?.palace?.tier ?? 1

/** 이 단으로 올리는 값 — 한 번 붓는 몫 (합계를 palaceStages 로 나눈다 · 나라의 그릇만큼) */
export function palaceCost(r: Realm, f: string, to: PalaceTier = (palaceTier(r, f) + 1) as PalaceTier): { grain: number; wood: number; iron: number } {
  const R = P.realm
  const s = realmScale(r, f)
  const stages = Math.max(1, Math.round(R.palaceStages))
  const grain = to === 2 ? R.palaceGrain2 : to === 3 ? R.palaceGrain3 : R.palaceGrain4
  const iron = to === 3 ? R.palaceIron3 : to === 4 ? R.palaceIron4 : 0
  return { grain: Math.round((grain * s) / stages), wood: Math.round((grain * R.palaceWoodShare * s) / stages), iron: Math.round((iron * s) / stages) }
}

/** 지금 한 번을 붓지 못하는 까닭 — 되면 null (곳간은 따로 · canPalace) */
export function palaceBlocked(r: Realm, f: string): string | null {
  const fac = r.factions[f]
  if (fac === undefined) return '나라가 없습니다'
  if (r.region === 'tutorial') return '배우는 판에서는 짓지 않습니다'
  const tier = palaceTier(r, f)
  if (tier >= 4) return '이미 토성 궁성입니다'
  if (r.scenario !== undefined && tier >= 2) return '이 이야기에서는 큰 마루 집까지 짓습니다'
  if (r.nodes[fac.capital]?.owner !== f) return '도읍이 있어야 합니다'
  if (fac.palace?.busy !== undefined) return '한 번을 쌓는 중입니다'
  return null
}

export function canPalace(r: Realm, f: string): boolean {
  if (palaceBlocked(r, f) !== null) return false
  const c = palaceCost(r, f)
  const s = stockOf(r, f)
  return s.grain >= c.grain && goodOf(s, 'wood') >= c.wood && s.iron >= c.iron
}

/** 한 번을 붓는다 */
export function applyPalace(r: Realm, o: Extract<Order, { kind: 'palace' }>, lines: ReportLine[]): void {
  if (!canPalace(r, o.faction)) return
  const fac = r.factions[o.faction]!
  const c = palaceCost(r, o.faction)
  stockOf(r, o.faction).grain -= c.grain
  stockOf(r, o.faction).iron -= c.iron
  addGood(r, o.faction, 'wood', -c.wood)
  const p = (fac.palace ??= { tier: 1, stage: 0 })
  p.busy = r.season + Math.max(1, seasons(r, P.realm.palaceStageSeasons)) - 1
  lines.push({ kind: 'palace', faction: o.faction, ev: 'pour', tier: p.tier + 1, stage: p.stage + 1, grain: c.grain })
}

/** 4단 도읍 표시 — 성벽 한 단 (season.fortMul 이 읽는다) */
function setWall(r: Realm, f: string, on: boolean): void {
  const cap = r.factions[f]?.capital
  const n = cap !== undefined ? r.nodes[cap] : undefined
  if (n === undefined) return
  if (on) n.walled = true
  else delete n.walled
}

/** 연 자리 — 연 차례대로. 옛 저장은 앉아 있는 자리를 연 것으로 친다 */
export function openSeats(r: Realm, f: string): readonly Seat[] {
  const fac = r.factions[f]
  if (fac === undefined || palaceTier(r, f) < 2) return []
  // 궁궐이 내려앉으면 나중에 연 자리부터 닫힌다 (차례는 남아 다시 높이면 도로 열린다)
  return fac.seatOrder?.slice(0, palaceTier(r, f) - 1) ?? SEATS.filter((s) => fac.seats?.[s] !== undefined)
}
export const seatOpen = (r: Realm, f: string, seat: Seat): boolean => openSeats(r, f).includes(seat)
/** 지금 새로 열 수 있는 자리 수 — 궁궐 2단부터 한 단에 하나 */
export const seatRoom = (r: Realm, f: string): number => Math.max(0, Math.min(SEATS.length, palaceTier(r, f) - 1) - openSeats(r, f).length)
/** 첫 자리인가 — 나라의 얼굴이라 건의의 몫이 하나 크다 (court.sizeOf). 아직 하나도 안 열었으면 지금 여는 것이 첫 자리다 */
export const seatFirst = (r: Realm, f: string, seat: Seat): boolean => { const o = openSeats(r, f); return o.length === 0 ? seatRoom(r, f) > 0 : r.factions[f]?.seatOrder !== undefined && o[0] === seat }

// ───────── 조정

/** 이 장수가 앉은 자리 — 없으면 null (출정·맡기기에서 빠진다) */
export function heroSeat(r: Realm, id: string): Seat | null {
  const h = r.heroes[id]
  const seats = h !== undefined ? r.factions[h.faction]?.seats : undefined
  if (seats === undefined) return null
  for (const s of SEATS) if (seats[s] === id) return s
  return null
}

/** 그 자리에 앉아 일하는 장수 — 비었거나 앉을 수 없는 몸이면 null */
export function seatHero(r: Realm, f: string, seat: Seat): Hero | null {
  const id = r.factions[f]?.seats?.[seat]
  const h = id !== undefined ? r.heroes[id] : undefined
  return h !== undefined && h.faction === f && h.status === 'free' && seatOpen(r, f, seat) ? h : null
}

/** 앉힐 수 없는 까닭 — 되면 null. hero null 은 비우기 (늘 된다) */
export function seatBlocked(r: Realm, f: string, seat: Seat, hero: string | null): string | null {
  if (r.factions[f] === undefined) return '나라가 없습니다'
  if (hero === null) return r.factions[f]?.seats?.[seat] === undefined ? '비어 있습니다' : null
  if (!seatOpen(r, f, seat) && seatRoom(r, f) <= 0) return palaceTier(r, f) >= 4 ? '자리를 모두 열었습니다' : `궁궐을 ${palaceTier(r, f) + 1}단으로 높이면 자리를 하나 더 엽니다`
  const h = r.heroes[hero]
  if (h === undefined || h.faction !== f) return '우리 장수가 아닙니다'
  if (h.status !== 'free') return '앉을 수 없는 몸입니다'
  if (r.factions[f]!.ruler === h.id) return '군주는 앉지 않습니다'
  if (Object.values(r.armies).some((a) => a.hero === h.id)) return '군대를 이끌고 있습니다'
  if ((r.expeditions ?? []).some((x) => x.hero === h.id) || (h.awayUntil !== undefined && h.awayUntil >= r.season)) return '길 위에 있습니다'
  if (h.woundedUntil !== undefined && h.woundedUntil > r.season) return '다쳐 누웠습니다'
  const cap = r.factions[f]!.capital
  if (r.nodes[cap]?.owner !== f) return '도읍이 있어야 합니다'
  return null
}

export function applySeat(r: Realm, o: Extract<Order, { kind: 'seat' }>, lines: ReportLine[]): void {
  if (seatBlocked(r, o.faction, o.seat, o.hero) !== null) return
  const fac = r.factions[o.faction]!
  if (o.hero === null) {
    const was = fac.seats?.[o.seat]
    if (fac.seats !== undefined) delete fac.seats[o.seat]
    if (fac.seatWait !== undefined) delete fac.seatWait[o.seat]
    if (was !== undefined) lines.push({ kind: 'seat', faction: o.faction, seat: o.seat, left: was })
    return
  }
  if (!seatOpen(r, o.faction, o.seat)) fac.seatOrder = [...openSeats(r, o.faction), o.seat] // 처음 앉히면 그 자리가 열린다 · 한 번 연 차례는 안 바뀐다
  const seats = (fac.seats ??= {})
  // 새로 앉은 이는 다음 계절부터 말한다 · 사람이 바뀌면 밀려서 커진 몫은 사라진다 (court.ts)
  if (seats[o.seat] !== o.hero) {
    ;(fac.seatSince ??= {})[o.seat] = r.season
    if (fac.seatWait !== undefined) delete fac.seatWait[o.seat]
  }
  for (const s of SEATS) if (seats[s] === o.hero && s !== o.seat) { delete seats[s]; if (fac.seatWait !== undefined) delete fac.seatWait[s] } // 한 장수는 한 자리
  seats[o.seat] = o.hero
  const h = r.heroes[o.hero]!
  delete h.courtWins // 앉았으니 더 청하지 않는다
  h.post = null
  h.at = fac.capital // 도읍에 머문다
  lines.push({ kind: 'seat', faction: o.faction, seat: o.seat, hero: o.hero })
}

/** 대신 뽑기를 켜고 끈다 — 대장군이 앉아 있어야 켜진다 */
export function applyAutoDraft(r: Realm, o: Extract<Order, { kind: 'autoDraft' }>): void {
  const fac = r.factions[o.faction]
  if (fac === undefined) return
  if (o.on && seatHero(r, o.faction, 'general') === null) return
  if (o.on) fac.autoDraft = true
  else delete fac.autoDraft
}

/** 대신 뽑기가 돌고 있나 — 켜졌고 대장군이 앉아 있다 */
export const autoDraftOn = (r: Realm, f: string): boolean => r.factions[f]?.autoDraft === true && seatHero(r, f, 'general') !== null

/** 도읍 지킴 배수 — 4단 궁궐 (fortMul 이 노드 표시로 읽는다) */
export const palaceWall = (n: { readonly walled?: true }): number => (n.walled === true ? P.realm.palaceFort : 1)

// ───────── 턴마다

/**
 * 궁궐이 오르고 · 도읍을 잃으면 내려오고 · 조정이 정리되고 · 계절 끝에 앉은 장수와 정이 오른다 (턴마다 · stepWonders 곁)
 */
export function stepPalace(r: Realm, lines: ReportLine[], end: boolean): void {
  for (const f of Object.keys(r.factions).sort()) {
    const fac = r.factions[f]!
    const p = fac.palace
    if (p === undefined && fac.seats === undefined) continue
    const capOwned = r.nodes[fac.capital]?.owner === f
    if (p !== undefined) {
      if (!capOwned) {
        if (p.lost !== true) {
          p.lost = true
          delete p.busy
          p.stage = 0
          if (p.tier > 1) {
            p.tier = (p.tier - 1) as PalaceTier
            setWall(r, f, false)
            lines.push({ kind: 'palace', faction: f, ev: 'fall', tier: p.tier, stage: 0 })
          }
        }
      } else {
        if (p.lost === true) delete p.lost
        if (p.busy !== undefined && p.busy <= r.season) {
          p.stage += 1
          delete p.busy
          if (p.stage >= Math.round(P.realm.palaceStages)) {
            p.stage = 0
            p.tier = Math.min(4, p.tier + 1) as PalaceTier
            if (p.tier === 4) setWall(r, f, true)
            lines.push({ kind: 'palace', faction: f, ev: 'done', tier: p.tier, stage: 0 })
          } else lines.push({ kind: 'palace', faction: f, ev: 'stage', tier: p.tier + 1, stage: p.stage })
        }
      }
    }
    // 조정 정리 — 단이 내려왔거나 장수가 떠나거나 다쳐 못 앉으면 자리가 빈다 (다친 몸은 낫는 동안 자리만 지킨다)
    const seats = fac.seats
    if (seats !== undefined) {
      for (const s of SEATS) {
        const id = seats[s]
        if (id === undefined) continue
        const h = r.heroes[id]
        if (h === undefined || h.faction !== f || h.status !== 'free' || !seatOpen(r, f, s)) {
          delete seats[s]
          lines.push({ kind: 'seat', faction: f, seat: s, left: id })
          continue
        }
        // 도읍에 머문다 (도읍을 잃고 피한 조정이면 그 자리에서 버틴다 — 따로 옮기지 않는다)
        if (capOwned && h.at !== null && h.at !== fac.capital && !Object.values(r.armies).some((a) => a.hero === id)) h.at = fac.capital
        if (end && fac.ruler !== undefined && fac.ruler !== id) addBond(r, h, P.realm.seatBond, lines)
      }
      if (Object.keys(seats).length === 0) delete fac.seats
    }
    if (fac.autoDraft === true && seatHero(r, f, 'general') === null) delete fac.autoDraft
  }
}
