/**
 * 뒷일: 사건 카드에서 고른 답이 몇 달 뒤 같은 사람·같은 고을로 돌아온다 (형 12-25 「이벤트들도 좀 싹 좀 더 업그레이드」).
 *
 * 답을 걸 때 적고(noteEcho) → 달마다 조건을 다시 보고(pruneEchoes) → 때가 되고 자리가 비면 카드로 편다(openEcho).
 *  - 무작위 카드의 자리를 대신한다: 뒷일이 온 계절과 다음 계절에는 무작위 카드가 쉰다 (echoRest)
 *  - 갈래(EchoId)마다 한 판에 한 번 · 기다리는 것은 echoMax 까지
 *  - 장수를 빼앗지 않는다: 떠나보내는 답은 유저가 고를 때만 (feudPack 의 둘째)
 *  - 효과는 다른 카드와 같이 events.cardPreview 한 곳에서 셈한다
 */
import { roll } from '../core/rng.ts'
import { P } from '../tune/params.ts'
import { isSeasonStart, monthly, seasonIdx, seasonNo } from './calendar.ts'
import { knownOf, nationLives } from './discovery.ts'
import { relationOf } from './diplomacy.ts'
import { heroSeat } from './palace.ts'
import { bondOf, isRuler, tieOf } from './heroes.ts'
import { HERO_POOL } from './data/heroes-pool.ts'
import type { Card, Echo, EchoId, Hero, Realm, ReportLine } from './types.ts'

const byId = <T extends { id: string }>(xs: Iterable<T>): T[] => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

// ── 사건이 고르는 고을과 사람 (events.ts 와 함께 쓴다)

/** 우리 장수 가운데 자유롭고 군주가 아니고 자리에 있는 이 */
export const freeHeroes = (r: Realm, f: string): Hero[] =>
  byId(Object.values(r.heroes)).filter((h) => h.faction === f && h.status === 'free' && !isRuler(r, h.id) && !(h.awayUntil !== undefined && h.awayUntil >= r.season))
/** 산골 마을: 산적이 노리는 우리 고을 (솔숲·높은 땅 표지가 있는 마을을 먼저 · 없으면 아무 마을 · 뱃길로만 닿는 섬에는 산적이 안 온다) */
export const hillOf = (r: Realm, f: string): string | null => {
  const byLand = new Set(Object.values(r.edges).flatMap((e) => (e.kind === 'sea' ? [] : [e.a, e.b])))
  const own = byId(Object.values(r.nodes)).filter((n) => n.owner === f && (n.kind === 'village' || n.kind === 'fort' || n.kind === 'ironMine') && byLand.has(n.id))
  return (own.find((n) => n.tags.includes('pines') || n.tags.includes('high')) ?? own[0])?.id ?? null
}
/** 우리 고을을 큰 것부터 */
export const bigNodes = (r: Realm, f: string): string[] =>
  byId(Object.values(r.nodes)).filter((n) => n.owner === f && n.kind !== 'sodo').sort((a, b) => b.hh - a.hh || (a.id < b.id ? -1 : 1)).map((n) => n.id)
/** 아직 아무 데도 안 나온 명단의 사람 */
export const poolFree = (r: Realm): Hero[] => {
  const taken = new Set([...Object.keys(r.heroes), ...(r.wanderers ?? []).map((w) => w.hero.id), ...(r.expeditions ?? []).flatMap((e) => (e.got.kind === 'wanderer' ? [e.got.hero] : []))])
  return HERO_POOL.filter((h) => !taken.has(h.id))
}

/** 달로 적힌 기한을 턴으로 (옛 계절 시계는 석 달이 한 턴) */
const months = (r: Realm, n: number): number => (monthly(r) ? Math.round(n) : Math.max(1, Math.round(n / 3)))

/** 어느 답이 뒷일을 부르나. 화면의 모래시계와 적는 손이 같은 것을 본다 */
export function echoIdOf(r: Realm, c: Card, pick: 0 | 1 | 2): EchoId | null {
  const id: EchoId | null =
    c.kind === 'fugitive' && c.from !== undefined ? 'sodo'
      : c.kind === 'quarrel' && pick !== 2 ? 'feud'
        : (c.kind === 'pirates' || c.kind === 'bandits') && pick !== 2 ? 'raid'
          : (c.kind === 'drought' && pick === 1) || (c.kind === 'flood' && pick === 0) ? 'weir'
            : c.kind === 'bounty' && pick === 2 && c.from !== undefined ? 'loan' : null
  if (id === null || (r.echoSeen ?? []).includes(id) || (r.echoes ?? []).some((e) => e.id === id) || (r.echoes ?? []).length >= P.realm.echoMax) return null
  return id
}

/** 답을 건 바로 뒤: 뒷일을 적는다. paid 낸 곡식 · caught 두목을 잡았다 · tie 답하기 전 둘의 친밀 */
export function noteEcho(r: Realm, c: Card, pick: 0 | 1 | 2, got: { readonly paid: number; readonly caught: boolean; readonly tie: number }): void {
  const f = r.player
  const id = echoIdOf(r, c, pick)
  if (id === null) return
  const R = P.realm
  const span = (lo: number, hi: number): number => r.season + months(r, lo + Math.floor(roll(r.seed, r.season, `echo:${id}`) * (hi - lo + 1)))
  let due = 0
  let more: Partial<Echo> = {}
  if (id === 'sodo') {
    due = pick === 0 ? span(R.echoSodoKeptLo, R.echoSodoKeptHi) : span(R.echoSodoGaveLo, R.echoSodoGaveHi)
    const hill = hillOf(r, f) ?? bigNodes(r, f)[0] // 마을이 아직 없으면 가장 큰 고을 앞으로 온다
    if (pick === 1 && hill === undefined) return
    more = { from: c.from!, ...(pick === 1 ? { node: hill! } : {}) }
  } else if (id === 'feud') {
    due = span(R.echoFeudLo, R.echoFeudHi)
    // 앞은 편을 받은 이 · 뒤는 외면당한 이
    more = { hero: pick === 0 ? c.hero! : c.hero2!, hero2: pick === 0 ? c.hero2! : c.hero!, n: got.tie, ...(c.why !== undefined ? { why: c.why } : {}) }
  } else if (id === 'raid') {
    if (pick === 1 && !got.caught) return
    if (pick === 0 && got.paid <= 0) return
    due = pick === 0 ? span(R.echoPaidLo, R.echoPaidHi) : span(R.echoCaughtLo, R.echoCaughtHi)
    more = { node: c.node!, n: got.paid, sev: c.sev ?? 2 }
  } else if (id === 'weir') {
    const node = c.kind === 'flood' ? c.node : bigNodes(r, f)[0]
    if (node === undefined) return
    // 한 해를 지난 뒤 처음 오는 봄의 첫 달
    due = r.season + months(r, R.echoWeirMin)
    while (!(isSeasonStart(r, due) && seasonNo(r, due) === 0)) due++
    more = { node }
  } else {
    if (got.paid <= 0) return
    due = span(R.echoLoanLo, R.echoLoanHi)
    more = { from: c.from!, n: got.paid }
  }
  ;(r.echoes ??= []).push({ id, kind: c.kind, pick, made: r.season, due, ...more })
}

/** 둘이 같은 싸움을 치렀나 (장수의 기억에서). only 를 주면 그 결과만 · since 턴부터 */
export function foughtTogether(r: Realm, a: string, b: string, since = 0, only?: 'won'): boolean {
  const fights = (id: string): Set<string> => new Set((r.heroes[id]?.mem ?? []).flatMap((m) => (m.k === 'battle' && (only === undefined || m.res === only) && m.s >= since ? [`${m.s}|${m.at ?? ''}`] : [])))
  const x = fights(a)
  return [...fights(b)].some((k) => x.has(k))
}
/** 다툰 뒤 둘이 같은 싸움을 이겼나 */
const wonTogether = (r: Realm, a: string, b: string, since: number): boolean => foughtTogether(r, a, b, since, 'won')

/** 땅 위에서 맞닿은 나라 가운데 우리가 아는 나라 (전쟁 중은 빼고 · id 차례 첫째) */
function neighborOf(r: Realm, f: string): string | null {
  const near = new Set<string>()
  for (const e of Object.values(r.edges)) {
    const a = r.nodes[e.a]?.owner, b = r.nodes[e.b]?.owner
    if (a === f && b != null && b !== f) near.add(b)
    if (b === f && a != null && a !== f) near.add(a)
  }
  const known = new Set(knownOf(r, f))
  return [...near].filter((x) => known.has(x) && nationLives(r, x) && relationOf(r, f, x).state !== 'war').sort()[0] ?? null
}

/** 깨진 뒷일인가: 나라가 망했거나 고을을 잃었거나 사람이 떠났다 */
function broken(r: Realm, e: Echo): boolean {
  const f = r.player
  if (e.from !== undefined && !nationLives(r, e.from)) return true
  if (e.node !== undefined && r.nodes[e.node]?.owner !== f) return true
  for (const id of [e.hero, e.hero2]) if (id !== undefined && r.heroes[id]?.faction !== f) return true
  return false
}

/** 지금 펴면 어떤 카드인가. 그 사이의 일로 갈래가 갈린다 · 펼 것이 없으면 null */
function echoCard(r: Realm, e: Echo, season: number): Card | null {
  const f = r.player
  const base = { season, was: { kind: e.kind, pick: e.pick, season: e.made, ...(e.why !== undefined ? { why: e.why } : {}) } }
  switch (e.id) {
    case 'sodo': {
      if (e.pick === 1) return { ...base, kind: 'sodoBrother', from: e.from!, node: e.node!, sev: 2, ...(relationOf(r, f, e.from!).state === 'war' ? { war: true as const } : {}) }
      const pool = poolFree(r)
      const g = pool[Math.floor(roll(r.seed, e.made, 'echo-guest') * pool.length)]
      return g !== undefined ? { ...base, kind: 'sodoThanks', from: e.from!, guest: g.id } : null
    }
    case 'feud': {
      const free = new Set(freeHeroes(r, f).map((h) => h.id))
      if (!free.has(e.hero!) || !free.has(e.hero2!)) return null
      const who = { hero: e.hero!, hero2: e.hero2! }
      if (wonTogether(r, e.hero!, e.hero2!, e.made)) return { ...base, kind: 'feudMend', ...who }
      // 함께 이긴 싸움 없이 한 고을에서 지내며 풀린 사이면 글이 다르다 (비평 12-27 · 싸움이 한 번도 없던 판에서 「내 등을 지켰으니」)
      if (tieOf(r, e.hero!, e.hero2!) > (e.n ?? 0)) return { ...base, kind: 'feudMend', ...who, calm: true }
      const b = r.heroes[e.hero2!]!
      // 혼인했거나 조정에 앉은 장수는 짐을 싸지 않는다 (떠나보내면 남은 짝과 빈자리가 어긋난다)
      if (b.spouse !== undefined || heroSeat(r, b.id) !== null || (bondOf(r, b) ?? 100) >= P.realm.echoPackBond) return null
      return { ...base, kind: 'feudPack', ...who }
    }
    case 'raid':
      return e.pick === 0
        ? { ...base, kind: 'raidAgain', node: e.node!, paid: e.n ?? 0, sev: Math.min(3, (e.sev ?? 2) + 1) as 1 | 2 | 3 }
        : { ...base, kind: 'raidChief', node: e.node! }
    case 'weir': {
      const near = neighborOf(r, f)
      return { ...base, kind: 'weirFull', node: e.node!, ...(near !== null ? { from: near } : {}) }
    }
    case 'loan':
      return relationOf(r, f, e.from!).state === 'war' ? null : { ...base, kind: 'loanBack', from: e.from!, paid: e.n ?? 0 }
  }
}

/** 달마다: 깨진 것과 너무 오래 기다린 것을 지운다. 쌓은 보를 고을째 빼앗겼으면 한 줄 남긴다 */
function pruneEchoes(r: Realm, lines: ReportLine[]): void {
  if (r.echoes === undefined || r.echoes.length === 0) return
  r.echoes = r.echoes.filter((e) => {
    if (broken(r, e)) {
      if (e.id === 'weir' && e.node !== undefined && r.nodes[e.node] !== undefined) lines.push({ kind: 'echoLost', faction: r.player, node: e.node, ...(e.kind === 'flood' ? { dike: true as const } : {}) })
      return false
    }
    return r.season <= e.due + months(r, P.realm.echoWait)
  })
}

/** 때가 된 뒷일 가운데 가장 이른 것을 카드로. 펼 것이 없거나 빈 답이 있는(whole · events.cardWhole) 뒷일은 조용히 지운다 */
export function openEcho(r: Realm, lines: ReportLine[], whole: (c: Card) => boolean): Card | null {
  pruneEchoes(r, lines)
  const due = (r.echoes ?? []).filter((e) => e.due <= r.season).sort((a, b) => a.due - b.due || a.made - b.made || (a.id < b.id ? -1 : 1))
  for (const e of due) {
    r.echoes = r.echoes!.filter((x) => x !== e)
    const c = echoCard(r, e, r.season)
    if (c === null || !whole(c)) continue
    ;(r.echoSeen ??= []).push(e.id)
    r.echoRest = seasonIdx(r) + 1
    return c
  }
  return null
}

/** 점괘가 엿보는 것: 그 턴까지 때가 되는 뒷일 (판을 바꾸지 않는다) */
export function peekEcho(r: Realm, at: number, whole: (c: Card) => boolean): Card | null {
  const due = (r.echoes ?? []).filter((e) => e.due <= at && !broken(r, e)).sort((a, b) => a.due - b.due || a.made - b.made || (a.id < b.id ? -1 : 1))
  for (const e of due) { const c = echoCard(r, e, at); if (c !== null && whole(c)) return c }
  return null
}

/** 뒷일이 온 계절과 그 다음 계절에는 무작위 카드가 쉰다 */
export const echoResting = (r: Realm, season: number = r.season): boolean => r.echoRest !== undefined && seasonIdx(r, season) <= r.echoRest
