/**
 * 내 판이 부르는 카드 (형 12-26 「이벤트들도 좀 싹 좀 더 업그레이드 하던지좀해」): 지금 이 판에서 벌어진 일이 있을 때만 오는 열두 갈래의 때와 사람.
 *
 * 하늘과 재해는 아무 판에나 와서 뒤로 갈수록 같은 것이 되돌아온다. 이 열둘은 까닭이 판에 있어야 온다:
 * 잡아 둔 적장 · 오래 싸운 군사 · 새로 얻은 고을 · 이웃의 전쟁 · 망한 나라의 도읍 · 넘치는 곳간 · 속국 · 큰 공사 · 각성한 장수 · 의형제
 *
 *  - 까닭은 두 번 본다: 뽑을 때(boardCards)와 펼 때(boardDue). 한 계절 앞서 뽑아 두므로 그새 전쟁이 끝났거나 곳간이 비었을 수 있다
 *  - 답을 거는 달에는 카드에 적힌 사람·고을·나라가 남아 있나만 본다(boardStands). 그 달에 곡식을 써 버렸다고 고른 답이 사라지지 않게
 *  - 사람·나라·짝마다 한 번뿐인 것은 본 카드 장부(cardSeen)에 「갈래:주인공」으로 적는다(onceKey)
 *  - 답이 하는 일은 다른 카드와 같이 events.cardPreview 한 곳에서 셈한다. 여기는 판 상태만 읽는다 (굴림은 roll · 결정론)
 */
import { roll } from '../core/rng.ts'
import { P } from '../tune/params.ts'
import { isOld } from './age.ts'
import { monthly, seasons } from './calendar.ts'
import { BOARD_KINDS, BOARD_ORDER, type BoardKind, type CardKind } from './data/cards.ts'
import { relationOf, waiveLeft } from './diplomacy.ts'
import { knownOf } from './discovery.ts'
import { bigNodes, freeHeroes, poolFree } from './echoes.ts'
import { menOf } from './economy.ts'
import { bloodPair, canWed, homeOf, isKin, tieOf, wooable } from './heroes.ts'
import { spyFresh } from './plots.ts'
import type { Card, Hero, Realm } from './types.ts'
import { wonderLeft, wonderWorkOf } from './wonders.ts'

type With = Partial<Card>

const byId = <T extends { id: string }>(xs: Iterable<T>): T[] => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

/** 땅이 하나라도 남은 나라인가 */
export const nationLives = (r: Realm, f: string | undefined): boolean => f !== undefined && r.factions[f] !== undefined && Object.values(r.nodes).some((n) => n.owner === f)
/** 우리가 아는 살아 있는 나라들 (id 차례) */
export const livingKnown = (r: Realm, f: string): string[] => knownOf(r, f).filter((x) => x !== f && nationLives(r, x)).sort()
/** 우리를 섬기는 나라인가 */
const servesUs = (r: Realm, f: string, x: string): boolean => { const v = relationOf(r, f, x).vassal; return v !== undefined && v.lord === f && v.until >= r.season }
/** 맺은 사이가 아닌 나라: 동맹도, 섬기고 섬김받는 사이도 아니다 */
const unbound = (r: Realm, f: string, x: string): boolean => { const rel = relationOf(r, f, x); return rel.state !== 'ally' && (rel.vassal === undefined || rel.vassal.until < r.season) }

/** 그 나라 땅에서 길로 가장 가까운 우리 고을 (소도 빼고 · 같으면 id 차례 · 길이 없으면 가장 큰 고을) */
function nearestTown(r: Realm, f: string, to: string): string | null {
  const next: Record<string, string[]> = {}
  for (const e of Object.values(r.edges)) { (next[e.a] ??= []).push(e.b); (next[e.b] ??= []).push(e.a) }
  let ring = Object.values(r.nodes).filter((n) => n.owner === to).map((n) => n.id)
  const seen = new Set(ring)
  while (ring.length > 0) {
    const hit = ring.filter((id) => r.nodes[id]?.owner === f && r.nodes[id]!.kind !== 'sodo').sort()[0]
    if (hit !== undefined) return hit
    ring = [...new Set(ring.flatMap((id) => next[id] ?? []))].filter((id) => !seen.has(id))
    for (const id of ring) seen.add(id)
  }
  return bigNodes(r, f)[0] ?? null
}

/** 한 판에 한 번(사람·나라·짝마다)뿐인 카드의 열쇠. 아니면 null */
export function onceKey(c: { readonly kind: CardKind } & With): string | null {
  switch (c.kind) {
    case 'captiveKin': case 'awakenCrowd': return `${c.kind}:${c.hero ?? ''}`
    case 'sworn': return `${c.kind}:${[c.hero ?? '', c.hero2 ?? ''].sort().join('|')}`
    case 'oldFlag': return `${c.kind}:${c.from ?? ''}`
    default: return null
  }
}

/** 이 카드를 부른 것: 곁에 붙는 이(가르칠 젊은 장수 · 가장 가까운 고을)는 바뀌어도 같은 까닭이다 */
function causeOf(c: { readonly kind: CardKind } & With): string {
  switch (c.kind) {
    case 'elders': case 'tiredBuilders': return c.node ?? ''
    case 'refugees': return `${c.from ?? ''}|${c.to ?? ''}`
    case 'lostEnvoy': case 'vassalPlea': return c.from ?? ''
    default: return onceKey(c) ?? ''
  }
}

/** 그 턴(season)에 이 갈래를 부를 수 있는 것 전부: 카드에 붙일 사람·고을·나라. 없으면 빈 목록 */
function causes(r: Realm, f: string, kind: BoardKind, season: number): With[] {
  const R = P.realm
  const big = bigNodes(r, f)
  const cap = r.factions[f]?.capital
  const fresh = (c: With): boolean => { const k = onceKey({ kind, ...c }); return k === null || r.cardSeen?.[k] === undefined }
  const one = <T>(xs: readonly T[], key: string): T | undefined => xs[Math.floor(roll(r.seed, season, `card-${kind}-${key}`) * xs.length)]
  switch (kind) {
    case 'captiveKin': // 늙은 장수나 이 판에서 난 아이의 어버이는 찾아오지 않는다
      return byId(Object.values(r.heroes))
        .filter((h) => h.status === 'captive' && h.captor === f && nationLives(r, h.faction) && wooable(r, h.id) && !isOld(h) && h.parents === undefined)
        .map((h) => ({ hero: h.id, from: h.faction })).filter(fresh)
    case 'veterans':
      return season >= seasons(r, R.vetAfter) && menOf(r, f) >= R.vetMin && big.length > 0 ? [{ node: big[0]! }] : []
    case 'elders': // 우리가 처음 연 마을과 우리 도읍에는 옛 법이 없다 (빈땅은 남이 열었던 마을만)
      return byId(Object.values(r.nodes))
        .filter((n) => n.owner === f && n.id !== cap && n.kind !== 'sodo' && n.takenAt !== undefined && season - n.takenAt < seasons(r, R.elderWithin)
          && n.foundedBy !== f && (n.kind !== 'wild' || n.foundedBy !== undefined))
        .map((n) => ({ node: n.id }))
    case 'refugees': {
      const known = new Set(livingKnown(r, f))
      return [...known].flatMap((from) => {
        const foes = Object.keys(r.factions).filter((x) => x !== f && x !== from && nationLives(r, x) && relationOf(r, from, x).state === 'war').sort()
        const node = foes.length > 0 ? nearestTown(r, f, from) : null
        if (node === null) return []
        const named = foes.filter((x) => known.has(x)) // 모르는 나라의 이름은 말하지 않는다
        return named.length > 0 ? named.map((to) => ({ from, to, node })) : [{ from, node }]
      })
    }
    case 'lostEnvoy': {
      const known = livingKnown(r, f)
      return known.filter((from) => unbound(r, f, from) && spyFresh(r, f, from).length > 0).flatMap((from) => {
        const to = one(known.filter((x) => x !== from), `to:${from}`)
        return to !== undefined ? [{ from, to }] : []
      })
    }
    case 'oldFlag': {
      const pool = poolFree(r), men = pool.filter((h) => h.look === 'g')
      const guest = one(men.length > 0 ? men : pool, 'who') // 그림에서 깃발을 든 이가 남자다
      if (guest === undefined || homeOf(r, f) === null) return []
      return byId(Object.values(r.factions)).filter((x) => x.id !== f && !nationLives(r, x.id) && r.nodes[x.capital]?.owner === f)
        .map((x) => ({ from: x.id, node: x.capital, guest: guest.id })).filter(fresh)
    }
    case 'granaryRats':
      return (r.lastHarvest ?? 0) > 0 && (r.stock[f]?.grain ?? 0) >= r.lastHarvest! * R.ratsFull ? [{}] : []
    case 'vassalPlea':
      return livingKnown(r, f).filter((x) => {
        const rel = relationOf(r, f, x)
        return servesUs(r, f, x) && rel.state !== 'war' && rel.vassal!.until - season > seasons(r, R.pleaLeft) && waiveLeft(r, rel.vassal) <= season - r.season
      }).map((from) => ({ from }))
    case 'tiredBuilders': { // 한 달을 늦추고 당기는 일이라 달 시계에서만
      const w = wonderWorkOf(r, f)
      return w !== null && monthly(r) && r.nodes[w.node]?.owner === f && wonderLeft(r, f) - (season - r.season) > R.tiredLeft ? [{ node: w.node }] : []
    }
    case 'awakenCrowd': {
      const free = freeHeroes(r, f)
      const node = cap !== undefined && r.nodes[cap]?.owner === f ? cap : big[0]
      if (node === undefined) return []
      return byId(Object.values(r.heroes))
        .filter((h) => h.faction === f && h.status === 'free' && h.ascended === true && !(h.awayUntil !== undefined && h.awayUntil >= season))
        .flatMap((h) => {
          const least = (xs: readonly Hero[]): Hero | undefined => xs.filter((x) => x.id !== h.id).sort((a, b) => a.mu - b.mu || (a.id < b.id ? -1 : 1))[0]
          const pupil = least(free.filter((x) => !isOld(x))) ?? least(free)
          return pupil !== undefined ? [{ hero: h.id, hero2: pupil.id, node }] : []
        }).filter(fresh)
    }
    case 'omenCalf':
      return r.cardSeen?.['omenCalf'] === undefined && season >= seasons(r, R.omenAfter) && livingKnown(r, f).some((x) => unbound(r, f, x)) ? [{}] : []
    case 'sworn': {
      const free = freeHeroes(r, f)
      return free.flatMap((a, i) => free.slice(i + 1)
        .filter((b) => tieOf(r, a.id, b.id) >= R.swornTie && a.spouse !== b.id && !isKin(a, b) && !bloodPair(a.id, b.id) && !canWed(r, f, a.id, b.id))
        .map((b) => ({ hero: a.id, hero2: b.id, ...(a.look === 'g' && b.look === 'g' ? {} : { pair: a.look === b.look ? 'ww' as const : 'mw' as const }) }))).filter(fresh)
    }
  }
}

/** 그 턴에 올 수 있는 「내 판」 카드: 갈래마다 하나 (부를 것이 여럿이면 굴려서) */
export function boardCards(r: Realm, f: string, season: number): Array<{ kind: BoardKind; more: With }> {
  return BOARD_ORDER.flatMap((kind) => {
    const xs = causes(r, f, kind, season)
    return xs.length > 0 ? [{ kind, more: xs[Math.floor(roll(r.seed, season, `card-board:${kind}`) * xs.length)]! }] : []
  })
}

const isBoard = (k: CardKind): k is BoardKind => BOARD_KINDS.has(k)

/** 펼 때: 카드를 부른 까닭이 아직 그대로인가 (「내 판」 카드가 아니면 늘 그렇다) */
export const boardDue = (r: Realm, c: Card): boolean => !isBoard(c.kind) || causes(r, r.player, c.kind, r.season).some((m) => causeOf({ kind: c.kind, ...m }) === causeOf(c))

/** 카드에 적힌 사람·고을·나라가 아직 그대로인가 (events.cardValid 가 펼 때와 답을 걸 때 묻는다) */
export function boardStands(r: Realm, c: Card): boolean {
  const f = r.player
  const h = c.hero !== undefined ? r.heroes[c.hero] : undefined
  if (c.kind === 'captiveKin') return h !== undefined && h.status === 'captive' && h.captor === f && h.faction === c.from && nationLives(r, c.from) // 남의 장수다
  for (const id of [c.hero, c.hero2]) if (id !== undefined && (r.heroes[id]?.faction !== f || r.heroes[id]?.status !== 'free')) return false
  if (c.node !== undefined && r.nodes[c.node]?.owner !== f) return false
  if (c.kind === 'oldFlag') return r.factions[c.from ?? ''] !== undefined && !nationLives(r, c.from) && poolFree(r).some((x) => x.id === c.guest) // 되살아난 나라에는 옛 깃발이 없다
  if (c.from !== undefined && !nationLives(r, c.from)) return false
  if (c.to !== undefined && !nationLives(r, c.to)) return false
  if (c.kind === 'vassalPlea') return servesUs(r, f, c.from ?? '')
  if (c.kind === 'tiredBuilders') return wonderWorkOf(r, f)?.node === c.node
  return true
}
