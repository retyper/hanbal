/**
 * 외교 — 관계 넷과 사신 넷 (docs/realm/FLOW.md §4 · SYSTEMS §8 의 최소판)
 *
 * 관계: 전쟁 · 중립 · 화친(정한 계절까지) · 동맹. 판은 중립에서 시작하고, 먼저 치면 전쟁이 된다.
 * 화친·동맹을 깨고 치면 **모든 나라**와의 관계가 한 칸 내려간다 — 신의가 값이다.
 * 사신: 화친 · 교역(곡식↔철) · 조공 요구 · 동맹. 상대 나라마다 한 계절에 하나. 몰래 하는 일은 plots.ts(공작).
 *
 * 받아들일 확률은 정보의 계약을 따른다 — envoyChance 는 **묻는 쪽의 정보로** 범위를 낸다.
 * 판정은 참값으로 셈한 한 점(그 범위 안에 든다)에 이름 붙은 주사위 `envoy:<from>:<to>` 를 굴린다.
 * 남의 나라는 플레이어에게 사신 대신 **청**(Ask)을 건다 — 아래 makeAsks · resolveAnswers. AI 끼리는 사신을 주고받는다 (ai.ts envoys).
 */
import { roll } from '../core/rng.ts'
import { P } from '../tune/params.ts'
import { GOODS, canPayGoods, goodOf, goodsOne, goodsWorth, menOf, payGoods, stockOf, worthOf } from './economy.ts'
import { envoyBonus, releaseCaptives } from './heroes.ts'
import { visibleRange } from './intel.ts'
import { memoFor } from './memo.ts'
import { marchTurns, nodeStrength } from './season.ts'
import { ageSeasons, seasonOf, seasons } from './calendar.ts'
import { allianceWhy, truceWhy, winningAgainst, type Motive } from './stance.ts'
import { knows, nationLives } from './discovery.ts'
import { noteIron } from './paths.ts'
import { hasCustom, noteCustom, noteOnce } from './data/customs.ts'
import type { Ask, AskKind, EnvoyAsk, Good, Goods, Order, Deed, Pledge, Realm, Relation, RelationWhy, ReportLine } from './types.ts'

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

const NEUTRAL: Relation = { state: 'neutral', until: null }

export function relationOf(r: Realm, a: string, b: string): Relation {
  return r.relations?.[pairKey(a, b)] ?? NEUTRAL
}

/**
 * 그 나라의 땅을 지나가도 되는 사이인가 — 같은 나라 · 동맹 · 조공하는 사이(속국·맹주, 어느 쪽이든).
 * 이 땅에 들어가도 싸움이 아니고 전략 회의도 열리지 않는다 (형 11-03: "동맹이나 속국을 대상으로 군사가 가거나 지나갈 땐 전략회의 필요 없잖아 · 평범하게 이동되어야").
 * 속국은 화친(truce)에 vassal 표가 붙은 꼴이라, 전엔 속국 고을로 가면 장정과 싸웠다
 */
export function passable(r: Realm, a: string, b: string | null): boolean {
  if (b === null) return false
  if (a === b) return true
  const rel = relationOf(r, a, b)
  return rel.state === 'ally' || (rel.vassal !== undefined && rel.vassal.until >= r.season && rel.state !== 'war')
}

/** 친한 사이인가 — 화친·동맹. AI 는 이런 나라를 치지 않는다 */
export function friendly(r: Realm, a: string, b: string): boolean {
  const s = relationOf(r, a, b).state
  return s === 'truce' || s === 'ally'
}

/** 섬기는 사이가 끝났다는 보고 — 기한이 다함 · 깨짐 · 다른 나라를 섬김 */
function endVassal(vassal: string, lord: string, why: 'expire' | 'broke' | 'other', lines: ReportLine[]): void {
  lines.push({ kind: 'vassalEnd', vassal, lord, why })
}

/** 섬기는 기한이 이만큼 남으면 다시 묶을 수 있다 */
export function canRenewVassal(r: Realm, lord: string, vassal: string): boolean {
  const v = relationOf(r, lord, vassal).vassal
  return v !== undefined && v.lord === lord && v.until >= r.season && v.until - r.season <= seasons(r, P.realm.vassalRenewSeasons)
}

/**
 * 속국이 되라고 권할 수 있는 나라인가 — 이미 우리를 섬기면 기한이 가까울 때만(다시 묶기) · 우리가 섬기는 나라에는 못 한다.
 * 화친·동맹을 맺은 나라에도 권한다: 맹주의 길은 아는 나라를 모두 속국으로 삼는 길인데(형 10-30), 가장 친한 나라에게만 말을 꺼낼 수 없어 길이 막혔다
 * (12-26 봇: 선물로 마음을 산 나라가 화친·동맹에 머물러 16판 가운데 7판이 두 나라까지만 묶고 멈췄다)
 */
export function canAskVassal(r: Realm, from: string, to: string): boolean {
  const v = relationOf(r, from, to).vassal
  return v === undefined || v.until < r.season || canRenewVassal(r, from, to)
}

/** 관계를 바꾼다 — 호감은 남고, 동맹이 아니게 되면 함께 치자는 약속은 사라진다 */
function setRelation(r: Realm, a: string, b: string, state: Relation['state'], until: number | null, lines: ReportLine[], cause?: { by?: string; why: RelationWhy }): void {
  const prev = relationOf(r, a, b)
  const next: Relation = { state, until }
  if (prev.favor !== undefined) next.favor = prev.favor
  if (state === 'ally' && prev.pledges !== undefined && prev.pledges.length > 0) next.pledges = prev.pledges
  if (prev.took !== undefined) next.took = prev.took
  // 칼을 뽑거나 약조를 깨면 섬기는 사이도 끊긴다 (화친 기한이 다해 중립이 된 것은 그대로 — 섬기는 기한이 따로 있다)
  if (prev.vassal !== undefined) {
    if (state !== 'war' && !(state === 'neutral' && cause?.why !== 'expire')) next.vassal = prev.vassal
    else endVassal(a === prev.vassal.lord ? b : a, prev.vassal.lord, 'broke', lines)
  }
  if (prev.deeds !== undefined) next.deeds = prev.deeds
  ;(r.relations ??= {})[pairKey(a, b)] = next
  if (prev.state !== state && cause?.why !== 'plot') noteDeed(r, a, b, { by: cause?.by ?? '', k: 'rel', st: state, ...(cause !== undefined ? { why: cause.why } : {}) })
  if (prev.state !== state) lines.push({ kind: 'relation', a: a < b ? a : b, b: a < b ? b : a, state, ...(cause?.by !== undefined ? { by: cause.by } : {}), ...(cause !== undefined ? { why: cause.why } : {}) })
  if ((state === 'truce' || state === 'ally') && (prev.state === 'war' || prev.state === 'neutral')) {
    recall(r, a, b, lines)
    // 화친을 맺으면 서로 잡아 둔 장수를 돌려준다
    releaseCaptives(r, a, b, 'peace', lines)
    releaseCaptives(r, b, a, 'peace', lines)
  }
}

/** 싸움을 정한다 — `by` 가 `to` 와 전쟁을 연다 (사로 여섯 마을의 뜻 · 이서 도읍 에우기의 구원군 · 다시 일어남 — data/customs.ts) */
export function declareWar(r: Realm, by: string, to: string, lines: ReportLine[], why: RelationWhy): void {
  if (by === to || r.factions[by] === undefined || r.factions[to] === undefined || relationOf(r, by, to).state === 'war') return
  setRelation(r, by, to, 'war', null, lines, { by, why })
}

/**
 * 합종을 깬 뒤의 화친 (위원회 11-08b Q2) — 출정을 막아 낸 쪽(winner)과 진 연합 나라(loser)가 싸움을 그친다.
 * 여느 화친은 서로 잡은 장수를 다 돌려주지만, 여기선 진 쪽만 돌려준다 — 깨고도 사로잡은 적장을 잃지 않게 (design 자리가 짚은 함정)
 */
export function leaguePeace(r: Realm, winner: string, loser: string, lines: ReportLine[]): void {
  if (winner === loser || r.factions[winner] === undefined || r.factions[loser] === undefined || relationOf(r, winner, loser).state !== 'war') return
  // 우리가 잡아 둔 적장 — setRelation 이 돌려보내기 전에 적어 두었다가 되돌린다
  const kept = Object.values(r.heroes).filter((h) => h.status === 'captive' && h.captor === winner && h.faction === loser)
    .map((h) => ({ h, snap: { status: h.status, captor: h.captor, post: h.post, at: h.at, persuade: h.persuade } }))
  setRelation(r, winner, loser, 'truce', r.season + seasons(r, P.realm.truceSeasons), lines, { by: loser, why: 'league' })
  for (const { h, snap } of kept) {
    h.status = snap.status
    h.captor = snap.captor
    h.post = snap.post
    h.at = snap.at
    if (snap.persuade !== undefined) h.persuade = snap.persuade
  }
  // 돌려보냈다고 적힌 줄은 지운다 (우리가 쥐고 있다)
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i]!
    if (l.kind === 'freed' && l.from === winner && kept.some((k) => k.h.id === l.hero)) lines.splice(i, 1)
  }
}

/** 판을 열 때 화친으로 시작한다 (바닷가 여덟 나라 — hooks.startCustoms). 보고 없이 · 화친은 truceSeasons 뒤에 끝난다 */
export function makeTruce(r: Realm, a: string, b: string): void {
  if (a === b || r.factions[a] === undefined || r.factions[b] === undefined) return
  setRelation(r, a, b, 'truce', r.season + seasons(r, P.realm.truceSeasons), [])
}

/**
 * 합종이 묶는다 (coalition.ts) — 싸우던 사이는 화친, 중립·화친은 동맹으로. 보고는 연합 줄 하나가 대신한다 (사이 줄을 늘어놓지 않는다).
 * 동맹으로 올렸으면 true (연합이 흩어질 때 그 동맹만 화친으로 내린다 — unbindLeague)
 */
export function bindLeague(r: Realm, a: string, b: string): boolean {
  const s = relationOf(r, a, b).state
  if (a === b || s === 'ally' || r.factions[a] === undefined || r.factions[b] === undefined) return false
  if (s === 'war') {
    setRelation(r, a, b, 'truce', r.season + seasons(r, P.realm.truceSeasons), [], { why: 'league' })
    return false
  }
  setRelation(r, a, b, 'ally', null, [], { why: 'league' })
  return true
}

/** 합종이 흩어진다 — 연합이 맺어 준 동맹이 아직 남았으면 화친으로 물러난다 */
export function unbindLeague(r: Realm, a: string, b: string): void {
  if (relationOf(r, a, b).state === 'ally') setRelation(r, a, b, 'truce', r.season + seasons(r, P.realm.truceSeasons), [], { why: 'league' })
}

/**
 * 가장 센 두 나라 — `f` 를 빼고, 고을이 있는 나라 가운데 (참값 · 줄타기의 셈). 같으면 id 순서
 */
export function bigTwo(r: Realm, f: string): string[] {
  return Object.keys(r.factions).filter((x) => x !== f && Object.values(r.nodes).some((n) => n.owner === x))
    .sort((a, b) => nationPower(r, b) - nationPower(r, a) || (a < b ? -1 : 1)).slice(0, 2)
}

/** 판결해 줄 큰 나라 — 가락(수로왕)이 있으면 가락, 없으면 둘 말고 가장 센 나라. 없으면 null */
export function judgeOf(r: Realm, from: string, to: string): string | null {
  const alive = (x: string): boolean => r.factions[x] !== undefined && Object.values(r.nodes).some((n) => n.owner === x)
  if (from !== 'guya' && to !== 'guya' && alive('guya')) return 'guya'
  return Object.keys(r.factions).filter((x) => x !== from && x !== to && alive(x))
    .sort((a, b) => nationPower(r, b) - nationPower(r, a) || (a < b ? -1 : 1))[0] ?? null
}

/**
 * 풍습이 거는 받아들일 확률 덤 (data/customs.ts) — 길 비켜 주기 · 수로왕의 판결 · 줄타기 · 바닷가 여덟 나라.
 * 화면의 범위(envoyChance)와 판정(envoyTrueChance)이 같은 셈을 지난다 (chanceAt)
 */
function customsChance(r: Realm, from: string, to: string, ask: EnvoyAsk): number {
  const R = P.realm
  let p = 0
  // 교역과 지원 요청은 같은 셈이라 둘 다 (형: "교역으로 쌀 120 달라고 할때랑 지원요청으로 달라고 할때랑 확률이 같아야")
  if ((ask === 'truce' || ask === 'alliance' || ask === 'trade' || ask === 'aid') && hasCustom(r, from, 'girbikyeo')) p += R.girbiEnvoy
  if (ask === 'truce' && relationOf(r, from, to).state === 'war' && hasCustom(r, from, 'judge') && judgeOf(r, from, to) !== null) p += R.judgeTruce
  if ((ask === 'truce' || ask === 'alliance') && hasCustom(r, from, 'julta') && bigTwo(r, from).includes(to)) p += R.jultaPact
  if ((ask === 'truce' || ask === 'alliance' || ask === 'joint') && hasCustom(r, from, 'posang') && hasCustom(r, to, 'posang')) p += R.posangPact
  return p
}

/**
 * 화친·동맹을 맺으면 서로의 땅으로 가던 군대가 발길을 돌린다 — 다음 계절에 떠난 고을로 돌아간다
 * (형: "화친 받았는데 다음계절에 목록에서 또 뜨네" — 오던 군대가 그대로 닿아 싸우는 바람에 맺자마자 다시 전쟁이 됐었다)
 */
function recall(r: Realm, a: string, b: string, lines: ReportLine[]): void {
  for (const x of Object.values(r.armies).sort((p, q) => (p.id < q.id ? -1 : 1))) {
    const m = x.march
    if (m === null || x.lent !== undefined) continue
    const other = x.faction === a ? b : x.faction === b ? a : null
    if (other === null || r.nodes[m.to]?.owner !== other) continue
    x.march = { from: m.to, to: m.from, edge: m.edge, left: 1, ambush: false }
    lines.push({ kind: 'recall', faction: x.faction, army: x.id, node: m.to })
  }
}

// ───────── 호감 (외교 둘째판 — 형: "외교가 좀 재미없음")

/** 두 나라 사이에 있었던 일을 적는다 — 나라 카드에 언제 무엇이 있었는지 보인다. 오래된 것부터 걷는다 */
export function noteDeed(r: Realm, a: string, b: string, d: Omit<Deed, 's'>): void {
  if (a === b || r.factions[a] === undefined || r.factions[b] === undefined || r.region === 'tutorial') return
  const rel = ((r.relations ??= {})[pairKey(a, b)] ??= { state: 'neutral', until: null })
  const list = (rel.deeds ??= [])
  list.push({ s: r.season, ...d })
  if (list.length > P.realm.deedsKeep) list.splice(0, list.length - P.realm.deedsKeep)
}

/** 두 나라 사이의 호감 −100..100 (없으면 0) */
export function favorOf(r: Realm, a: string, b: string): number {
  return relationOf(r, a, b).favor ?? 0
}

/** 호감을 더한다 (−100..100 으로 자른다). 관계가 없으면 중립으로 만든다 */
export function addFavor(r: Realm, a: string, b: string, d: number): void {
  if (a === b || d === 0 || r.factions[a] === undefined || r.factions[b] === undefined) return
  const key = pairKey(a, b)
  const rel = ((r.relations ??= {})[key] ??= { state: 'neutral', until: null })
  rel.favor = Math.max(-100, Math.min(100, Math.round(((rel.favor ?? 0) + d) * 10) / 10))
}

/**
 * 관계마다 보낼 수 있는 사신 (화면은 이것만 보인다):
 *   전쟁 — 화친 · 조공 요구 · 선물      중립 — 화친 · 교역 · 선물 · 조공 요구
 *   화친 — 동맹 · 교역 · 선물 · 깨기    동맹 — 함께 치자 · 지원 요청 · 군대 빌리기 · 교역 · 선물 · 깨기
 *   조공 요구(속국 삼기)는 어느 사이에서나 — 다만 이미 섬기는 나라에는 기한이 가까울 때만 (canAskVassal)
 */
export function envoyOptions(r: Realm, from: string, to: string): EnvoyAsk[] {
  const serve: EnvoyAsk[] = canAskVassal(r, from, to) ? ['tribute'] : []
  // 다시 묶기는 때가 있는 일이라 맨 앞에, 처음 권하는 것은 끊기 바로 앞에
  const first = canRenewVassal(r, from, to) ? serve : []
  const last = first.length > 0 ? [] : serve
  switch (relationOf(r, from, to).state) {
    case 'war': return ['truce', ...serve, 'gift']
    case 'neutral': return ['truce', 'trade', 'gift', ...serve]
    case 'truce': return [...first, 'alliance', 'trade', 'gift', ...last, 'break']
    case 'ally': return [...first, 'joint', 'aid', 'troops', 'trade', 'gift', ...last, 'break']
  }
}

/** 이 나라에게 지금 걸린 함께 치자는 약속 — 칠 고을 id 들 (AI 가 그 고을을 더 쳐 볼 만하게 본다) */
export function pledgedNodes(r: Realm, faction: string): string[] {
  const out: string[] = []
  for (const rel of Object.values(r.relations ?? {})) for (const p of rel.pledges ?? []) if (p.by === faction && p.until >= r.season) out.push(p.node)
  return [...new Set(out)].sort()
}

/** 함께 칠 수 있는 고을 — 동맹 `ally` 가 닿고(제 땅과 길로 맞닿고), 둘 다와 친하지 않은 세 번째 나라의 땅. id 순서 */
export function jointTargets(r: Realm, asker: string, ally: string): string[] {
  const out = new Set<string>()
  for (const ed of Object.values(r.edges)) {
    for (const [x, y] of [[ed.a, ed.b], [ed.b, ed.a]] as const) {
      if (r.nodes[x]?.owner !== ally) continue
      const n = r.nodes[y]
      const o = n?.owner
      if (n === undefined || o === null || o === undefined || o === asker || o === ally || n.kind === 'sodo') continue
      if (friendly(r, ally, o) || friendly(r, asker, o)) continue
      out.add(y)
    }
  }
  return [...out].sort()
}

/** 9 — 함께 치자는 약속을 셈한다: 이번 계절에 그 고을을 쳤거나 쥐었으면 지킨 것, 말미가 지났으면 저버린 것 */
export function checkPledges(r: Realm, lines: ReportLine[]): void {
  const R = P.realm
  const hit = new Set<string>()
  for (const l of lines) if (l.kind === 'battle' && l.atkFaction !== undefined) hit.add(`${l.atkFaction}>${l.node}`)
  for (const key of Object.keys(r.relations ?? {}).sort()) {
    const rel = r.relations[key]!
    if (rel.pledges === undefined || rel.pledges.length === 0) continue
    const [a, b] = key.split('|') as [string, string]
    const keep: Pledge[] = []
    for (const p of rel.pledges) {
      const other = p.by === a ? b : a
      const kept = hit.has(`${p.by}>${p.node}`) || r.nodes[p.node]?.owner === p.by
      if (kept) {
        addFavor(r, p.by, other, R.favorPledgeKept)
        noteDeed(r, p.by, other, { by: p.by, k: 'kept', n: p.node })
        lines.push({ kind: 'pledge', from: p.by, to: other, node: p.node, kept: true })
      } else if (p.until <= r.season) {
        addFavor(r, p.by, other, -R.favorPledgeBroken)
        noteDeed(r, p.by, other, { by: p.by, k: 'broke', n: p.node })
        lines.push({ kind: 'pledge', from: p.by, to: other, node: p.node, kept: false })
      } else keep.push(p)
    }
    rel.pledges = keep
  }
}

/** 약속을 건다 — `by` 가 `node` 를 pledgeSeasons 안에 친다 */
function pledge(r: Realm, by: string, other: string, node: string): void {
  const rel = ((r.relations ??= {})[pairKey(by, other)] ??= { state: 'neutral', until: null })
  ;(rel.pledges ??= []).push({ by, node, until: r.season + seasons(r, P.realm.pledgeSeasons) })
}

/** 9 — 사이가 저절로 움직인다: 같은 적과 싸우는 두 나라는 가까워진다 (장터의 호감은 holdMarkets) */
export function driftFavor(r: Realm): void {
  const fs = Object.keys(r.factions).sort()
  for (let i = 0; i < fs.length; i++) {
    for (let j = i + 1; j < fs.length; j++) {
      if (atWarWithSame(r, fs[i]!, fs[j]!)) addFavor(r, fs[i]!, fs[j]!, P.realm.favorCommonFoe)
    }
  }
}

/** 빌린 군대가 갈 길 — 빌려주는 나라 · 빌리는 나라 · 동맹의 땅만 지나 `to` 고을까지. 없으면 null. 다음 고을 id 를 낸다 */
export function lentStep(r: Realm, army: string): { edge: string; next: string } | null {
  const a = r.armies[army]
  if (a === undefined || a.lent === undefined || a.at === a.lent.node) return null
  return lentPath(r, army, a.at)[0] ?? null
}

/** 빌린 군대가 `from` 에서 지킬 고을까지 지나갈 길 — 한 길씩. 길이 없거나 이미 닿았으면 [] */
function lentPath(r: Realm, army: string, from: string): Array<{ edge: string; next: string }> {
  const a = r.armies[army]
  if (a === undefined || a.lent === undefined) return []
  const goal = a.lent.node
  if (from === goal) return []
  const ok = (n: string): boolean => {
    const o = r.nodes[n]?.owner
    return o === a.faction || o === a.lent!.to || (o !== null && o !== undefined && relationOf(r, a.faction, o).state === 'ally')
  }
  // 너비 우선 — id 순서로 (결정론)
  const prev = new Map<string, { from: string; edge: string }>()
  const queue = [from]
  const seen = new Set([from])
  const edges = Object.values(r.edges).sort((x, y) => (x.id < y.id ? -1 : 1))
  while (queue.length > 0) {
    const cur = queue.shift()!
    if (cur === goal) break
    for (const ed of edges) {
      const nx = ed.a === cur ? ed.b : ed.b === cur ? ed.a : null
      if (nx === null || seen.has(nx) || !ok(nx)) continue
      seen.add(nx)
      prev.set(nx, { from: cur, edge: ed.id })
      queue.push(nx)
    }
  }
  if (!prev.has(goal)) return []
  const out: Array<{ edge: string; next: string }> = []
  for (let n = goal; n !== from; n = prev.get(n)!.from) out.unshift({ edge: prev.get(n)!.edge, next: n })
  return out
}

/**
 * 빌린 군대가 지킬 고을에 몇 계절 뒤 닿나 — 0 이면 이미 지키고 있다, null 이면 길이 막혔다.
 * 화면이 쓴다 (형: "지켜주는 군대를 요청하면 언제 어디로 오는지 … 안보이는데?")
 */
export function lentEta(r: Realm, army: string): number | null {
  const a = r.armies[army]
  if (a === undefined || a.lent === undefined) return null
  let k = a.march !== null ? a.march.left : 0
  const from = a.march !== null ? a.march.to : a.at
  if (from === a.lent.node) return k
  const path = lentPath(r, army, from)
  if (path.length === 0) return null
  for (const s of path) k += marchTurns(r, r.edges[s.edge]!, r.season + k)
  return k
}

/** 9 — 빌려준 군대: 말미가 지나면 돌아간다 (빌림 표만 거둔다 — 그 뒤엔 제 나라 AI 가 움직인다) */
export function stepLent(r: Realm, lines: ReportLine[]): void {
  for (const a of Object.values(r.armies).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    const l = a.lent
    if (l === undefined) continue
    // 빌린 나라와 사이가 틀어졌거나, 지킬 고을이 그 나라 땅이 아니게 됐거나, 말미가 지났으면
    if (l.until < r.season || relationOf(r, a.faction, l.to).state !== 'ally' || r.nodes[l.node]?.owner !== l.to) {
      delete a.lent
      lines.push({ kind: 'lent', from: a.faction, to: l.to, node: l.node, army: a.id, back: true })
    } else if (l.arrived !== true && a.at === l.node && a.march === null) {
      // 닿았다 — 한 번만 알린다
      a.lent = { ...l, arrived: true }
      lines.push({ kind: 'lent', from: a.faction, to: l.to, node: l.node, army: a.id, back: false, arrived: true, until: l.until })
    }
  }
}

/** 빌려줄 군대 — 빌려주는 나라의 쉬는 군대 가운데 국읍의 마지막 군대가 아니고, 그 고을까지 갈 길이 있는 가장 큰 것 */
function lenderArmy(r: Realm, lender: string, to: string, node: string): string | null {
  const cap = r.factions[lender]?.capital
  const mine = Object.values(r.armies).filter((a) => a.faction === lender && a.march === null && a.lent === undefined)
    .sort((x, y) => (x.id < y.id ? -1 : 1))
  let best: { id: string; n: number } | null = null
  for (const a of mine) {
    if (a.at === cap && mine.filter((x) => x.at === cap).length <= 1) continue
    let n = 0
    for (const v of Object.values(a.mix)) n += v ?? 0
    if (n < P.realm.splitMin) continue
    // 길이 있나 — 빌림 표를 잠시 달아 보고 거둔다
    a.lent = { to, node, until: r.season }
    const can = a.at === node || lentStep(r, a.id) !== null
    delete a.lent
    if (can && (best === null || n > best.n)) best = { id: a.id, n }
  }
  return best?.id ?? null
}

const STEP: Readonly<Record<Relation['state'], Relation['state']>> = { ally: 'truce', truce: 'neutral', neutral: 'war', war: 'war' }

/** `vassal` 이 `lord` 에게 tributeSeasons 동안 조공하는 사이가 된다 (맹주의 길 — suzerain.ts) */
export function makeVassal(r: Realm, vassal: string, lord: string, lines: ReportLine[]): void {
  if (vassal === lord || r.factions[vassal] === undefined || r.factions[lord] === undefined) return
  // 주인은 하나다 — 섬기던 나라가 따로 있으면 그쪽은 끝난다
  for (const k of Object.keys(r.relations ?? {}).sort()) {
    const o = r.relations![k]!, v = o.vassal
    if (v === undefined || v.lord === lord || v.lord === vassal || !k.split('|').includes(vassal)) continue
    delete o.vassal
    if (v.until >= r.season) endVassal(vassal, v.lord, 'other', lines)
  }
  const key = pairKey(vassal, lord)
  const rel = ((r.relations ??= {})[key] ??= { state: 'neutral', until: null })
  // 기한을 이어 붙여도 덜어 준 공물의 약속은 남는다
  const waive = rel.vassal?.lord === lord ? rel.vassal.waive : undefined
  rel.vassal = { lord, until: r.season + seasons(r, P.realm.tributeSeasons), ...(waive !== undefined && waive > r.season ? { waive } : {}) }
}

/** 그 나라의 공물을 `until` 턴 앞까지 덜어 준다 (사건 「속국의 하소연」) — 우리를 섬기는 나라가 아니면 아무 일도 없다 */
export function waiveTribute(r: Realm, vassal: string, lord: string, until: number): void {
  const rel = r.relations?.[pairKey(vassal, lord)], v = rel?.vassal
  if (rel === undefined || v === undefined || v.lord !== lord || v.until < r.season) return
  rel.vassal = { ...v, waive: Math.max(v.waive ?? 0, until) }
}

/** 덜어 준 공물이 이번 턴에도 걸려 있나 — 남은 턴 수 (0 이면 공물이 온다) */
export const waiveLeft = (r: Realm, v: Relation['vassal']): number => Math.max(0, (v?.waive ?? 0) - r.season)

/** 속국이 이번 계절 바칠 공물 — 가진 것의 몫 (가을에는 곱). 화면의 「다음 공물」도 이 셈을 쓴다 */
export function tributeOf(r: Realm, vassal: string, t: number = r.season): { grain: number; iron: number } {
  const s = stockOf(r, vassal), mul = seasonOf(r, t) === 'autumn' ? P.realm.tributeAutumnMul : 1
  const part = (have: number, share: number): number => Math.max(0, Math.min(Math.floor(have), Math.floor(have * share * mul)))
  return { grain: part(s.grain, P.realm.tributeGrainShare), iron: part(s.iron, P.realm.tributeIronShare) }
}

/** 계절 끝 — 속국마다 섬기는 나라에 공물을 바친다. 우리가 속국이면 우리도 바친다 (형 12-25 「속국들은 계절마다던 공물바치는거 해야하는거 아님?」) */
export function stepTribute(r: Realm, lines: ReportLine[]): void {
  for (const key of Object.keys(r.relations ?? {}).sort()) {
    const rel = r.relations![key]!, v = rel.vassal
    if (v === undefined || rel.state === 'war') continue
    const from = key.split('|').find((x) => x !== v.lord)
    if (v.until < r.season) {
      delete rel.vassal
      if (from !== undefined && r.factions[from] !== undefined && r.factions[v.lord] !== undefined) endVassal(from, v.lord, 'expire', lines)
      continue
    }
    if (v.until - r.season > seasons(r, P.realm.tributeSeasons - 1)) continue // 이번 계절에 막 섬기기로 했다 — 첫 몫은 그때 바쳤다
    if (waiveLeft(r, v) > 0) continue // 올해 공물을 덜어 줬다 (사건 「속국의 하소연」)
    if (from === undefined || !nationLives(r, from) || !nationLives(r, v.lord)) continue // 땅을 다 잃은 나라는 바칠 것도 받을 곳도 없다
    const give = tributeOf(r, from)
    if (give.grain <= 0 && give.iron <= 0) continue
    pay(r, from, v.lord, give)
    lines.push({ kind: 'tribute', from, to: v.lord, ...give, left: Math.max(0, Math.floor((v.until - r.season) / seasons(r, 1))) })
  }
}

/** 두 나라 사이가 한 칸 나빠진다 (동맹→화친→중립→전쟁) — 공작이 들키거나 이간이 먹힐 때 (plots.ts) */
export function worsen(r: Realm, a: string, b: string, lines: ReportLine[], cause?: { by?: string; why: RelationWhy }): void {
  if (a === b || r.factions[a] === undefined || r.factions[b] === undefined) return
  const down = STEP[relationOf(r, a, b).state]
  setRelation(r, a, b, down, down === 'truce' ? r.season + seasons(r, P.realm.truceSeasons) : null, lines, cause)
}

/**
 * `attacker` 가 `victim` 을 쳤다 (싸움이든, 장정 없는 땅을 걸어 들어가든). 전쟁이 된다.
 * 화친·동맹을 깨고 쳤으면 남은 모든 나라와의 관계가 한 칸 내려간다.
 */
export function onHostile(r: Realm, attacker: string, victim: string | null, lines: ReportLine[]): void {
  if (victim === null || victim === attacker || r.factions[victim] === undefined) return
  const prev = relationOf(r, attacker, victim).state
  if (prev === 'war') return
  const betray = prev === 'truce' || prev === 'ally'
  setRelation(r, attacker, victim, 'war', null, lines, { by: attacker, why: betray ? 'betray' : 'attack' })
  if (!betray) return
  for (const x of Object.keys(r.factions).sort()) {
    if (x === attacker || x === victim) continue
    const s = relationOf(r, attacker, x).state
    // 맺은 사이만 한 칸 물러난다 (동맹→화친→중립). 중립인 나라가 덩달아 전쟁을 걸지는 않는다 — 호감이 깎일 뿐
    // (형: "그냥무작정 전쟁이다라 그러면 어떡하냐" — 약조를 깬 한 번에 판의 모든 나라와 전쟁이 나던 것)
    if (s !== 'truce' && s !== 'ally') { addFavor(r, attacker, x, -P.realm.favorBreakOthers); continue }
    const down = STEP[s]
    setRelation(r, attacker, x, down, down === 'truce' ? r.season + seasons(r, P.realm.truceSeasons) : null, lines, { by: x, why: 'distrust' })
  }
}

/** 9 — 화친이 끝날 때가 됐다 */
export function expireRelations(r: Realm, lines: ReportLine[]): void {
  for (const key of Object.keys(r.relations ?? {}).sort()) {
    const rel = r.relations[key]!
    if (rel.state === 'truce' && rel.until !== null && rel.until <= r.season) {
      const [a, b] = key.split('|') as [string, string]
      setRelation(r, a, b, 'neutral', null, lines, { why: 'expire' })
    }
  }
}

/**
 * 화친·동맹을 맺으면 무엇을 얻나 (형: "화친이랑 동맹도 되면 뭐가 되는건지 모르겠네" — 2026-10-18)
 *   화친 — 서로 안 친다 + **장터**: 계절마다 둘 다 곡식 truceTrade 씩 (holdMarkets)
 *   동맹 — 땅을 지나간다 + **본 것을 나눈다** (shareIntel) + 동맹 AI 는 같은 적을 먼저 친다 (allyFoe)
 */

/** 9 — 장터: 화친 중인 두 나라가 계절마다 곡식을 조금씩 얻는다. 동맹도 화친의 위라 장터가 선다 */
export function holdMarkets(r: Realm, lines: ReportLine[]): void {
  const g = P.realm.truceTrade
  if (g <= 0) return
  for (const key of Object.keys(r.relations ?? {}).sort()) {
    const rel = r.relations[key]!
    if (rel.state !== 'truce' && rel.state !== 'ally') continue
    const [a, b] = key.split('|') as [string, string]
    if (!nationLives(r, a) || !nationLives(r, b)) continue // 망한 나라와는 장이 서지 않는다 — 땅 없는 나라와 달마다 곡식을 주고받았다 (12-27)
    stockOf(r, a).grain += g
    stockOf(r, b).grain += g
    lines.push({ kind: 'market', a, b, grain: g })
    addFavor(r, a, b, P.realm.favorMarket)
    // 철 장터 — 철광을 쥔 쪽이 없는 쪽에 판다 (변진의 철을 이웃이 사 간다)
    const mineA = Object.values(r.nodes).some((n) => n.owner === a && n.kind === 'ironMine')
    const mineB = Object.values(r.nodes).some((n) => n.owner === b && n.kind === 'ironMine')
    if (mineA !== mineB) {
      const [seller, buyer] = mineA ? [a, b] : [b, a]
      const price = P.realm.marketIronPrice
      const n = Math.min(P.realm.marketIron, Math.floor(stockOf(r, seller).iron), price > 0 ? Math.floor(stockOf(r, buyer).grain / price) : Infinity)
      if (n > 0) {
        pay(r, seller, buyer, { iron: n })
        payGoods(r, buyer, seller, { grain: n * price })
        lines.push({ kind: 'ironMarket', from: seller, to: buyer, iron: n, grain: n * price })
      }
    }
  }
}

/** 9 — 동맹끼리 본 것을 나눈다: 고을마다 더 새로 본 군세·경계를 서로 가진다. 땅은 하나라도 알면 둘 다 안다 */
export function shareIntel(r: Realm): void {
  for (const key of Object.keys(r.relations ?? {}).sort()) {
    if (r.relations[key]!.state !== 'ally') continue
    const [a, b] = key.split('|') as [string, string]
    const ia = r.intel[a]
    const ib = r.intel[b]
    if (ia === undefined || ib === undefined) continue
    for (const node of [...new Set([...Object.keys(ia), ...Object.keys(ib)])].sort()) {
      const x = ia[node]
      const y = ib[node]
      const force = !x?.force ? (y?.force ?? null) : !y?.force ? x.force : x.force.season >= y.force.season ? x.force : y.force
      const alert = !x?.alert ? (y?.alert ?? null) : !y?.alert ? x.alert : x.alert.season >= y.alert.season ? x.alert : y.alert
      ia[node] = { land: true, force: force === null ? null : { ...force }, alert: alert === null ? null : { ...alert } }
      ib[node] = { land: true, force: force === null ? null : { ...force }, alert: alert === null ? null : { ...alert } }
    }
  }
}

/** `owner` 가 이 나라의 동맹과 전쟁 중인가 — 동맹 AI 는 같은 적을 먼저 친다 (P.realm.aiAllyFocus) */
export function allyFoe(r: Realm, faction: string, owner: string | null): boolean {
  if (owner === null || owner === faction) return false
  for (const x of Object.keys(r.factions).sort()) {
    if (x === faction || x === owner) continue
    if (relationOf(r, faction, x).state === 'ally' && relationOf(r, x, owner).state === 'war') return true
  }
  return false
}

/** 한 나라의 힘 — 제 고을마다 머무는 군대와 장정 (정보가 다루는 F 와 같은 잣대) */
export function nationPower(r: Realm, faction: string): number {
  const m = memoFor(r)
  const hit = m?.power.get(faction)
  if (hit !== undefined) return hit
  let f = 0
  for (const n of Object.values(r.nodes)) if (n.owner === faction) f += nodeStrength(r, n.id, faction)
  m?.power.set(faction, f)
  return f
}

/** `asker` 의 정보로 본 `faction` 의 힘 — 본 고을은 범위, 못 본 고을은 0~envoyUnknownNode */
export function powerRange(r: Realm, asker: string, faction: string): [number, number] {
  const m = memoFor(r)
  const key = `${asker}>${faction}`
  const hit = m?.range.get(key)
  if (hit !== undefined) return [hit[0], hit[1]]
  const known = r.intel[asker] ?? {}
  let lo = 0
  let hi = 0
  for (const n of Object.values(r.nodes)) {
    if (n.owner !== faction) continue
    const k = known[n.id]?.force
    const v = k ? visibleRange({ f0: k.f0, src: k.src, u: k.u }, ageSeasons(r, k.season)) : null
    if (v !== null) {
      lo += v[0]
      hi += v[1]
    } else hi += P.realm.envoyUnknownNode
  }
  m?.range.set(key, [lo, hi])
  return [lo, hi]
}

/** 몫의 값 (곡식으로 친) — 물건 다섯 (economy.goodsWorth) */
function worth(x: Goods): number {
  return goodsWorth(x)
}

function atWarWithSame(r: Realm, a: string, b: string): boolean {
  for (const x of Object.keys(r.factions)) {
    if (x === a || x === b) continue
    if (relationOf(r, a, x).state === 'war' && relationOf(r, b, x).state === 'war' && nationLives(r, x)) return true // 망한 나라와의 전쟁 표는 지워지지 않는다
  }
  return false
}

/** 받아들일 확률 — 힘의 비 `ratio`(묻는 쪽 / 받는 쪽)에 대해 줄지 않는다 (범위를 끝점 둘로 셀 수 있게) */
function chanceAt(
  r: Realm,
  from: string,
  to: string,
  ask: EnvoyAsk,
  ratio: number,
  give: Goods,
  take: Goods,
  hero?: string,
): number {
  const R = P.realm
  const rel = relationOf(r, from, to).state
  const mind = r.factions[to]?.mind
  const pw = (x: number): number => R.envoyPower * Math.max(-1, Math.min(R.envoyPowerCap - 1, x))
  let p: number
  switch (ask) {
    // 받는 쪽도 제 속셈으로 본다 — 제게도 멈출 까닭이 있으면 더 받고, 이기고 있는 싸움이면 잘 안 받는다 (stance.ts)
    case 'truce':
      p = R.envoyTruce + pw(ratio - 1) + (mind === 'cautious' ? R.envoyCautious : mind === 'greedy' ? R.envoyGreedy : 0)
        + (truceWhy(r, to, from) !== null ? R.envoyMotive : 0) + (winningAgainst(r, to, from) ? R.envoyWinning : 0)
      break
    // 교역과 지원 요청은 같은 셈 — 그들이 내주는 값과 받는 값 · 내줄 여유 (형: "교역으로 쌀 120 달라고 할때랑 지원요청으로 달라고 할때랑
    // 확률이 같아야하는거 아닌가?"). 지원 요청은 아무것도 안 주는 교역이다. 사이(동맹·화친)와 호감은 아래에서 둘 다에 똑같이 붙는다
    case 'trade':
    case 'aid': {
      const st = stockOf(r, to)
      // 창고에 없는 것은 못 내준다 (형: "상대 자원이 부족해서 거래가 성립이 안되면 … 알아서 받을확률 0")
      if (GOODS.some((g) => goodOf(take, g) > goodOf(st, g))) return R.envoyMin
      // 받는 쪽은 제게 없는 것을 더 쳐 준다 (뭍의 나라가 소금을 · 골포가 철을)
      p = R.envoyTrade + R.envoyGain * ((goodsWorth(ask === 'aid' ? NONE : give, r, to) - worth(take)) / Math.max(1, worth(take)))
      // 내줄 여유가 적을수록 덜 준다 — 바라는 것이 그 나라 창고의 aidMaxShare 를 넘으면 그만큼 깎인다
      const spare = Math.max(1, worth(st) * R.aidMaxShare)
      p -= Math.max(0, worth(take) / spare - 1) * R.envoySpareCut
      break
    }
    case 'tribute':
      p = R.envoyTribute + pw(ratio - R.envoyTributePower) + (canRenewVassal(r, from, to) ? R.vassalRenewBonus : 0)
      break
    case 'alliance':
    {
      const w = allianceWhy(r, to, from)?.why
      p = R.envoyAlliance + pw(ratio - 1) / 2 + (atWarWithSame(r, from, to) ? R.envoyCommonFoe : 0)
        + (mind === 'cautious' ? R.envoyCautious : mind === 'greedy' ? R.envoyGreedy : 0)
        + (w !== undefined && w !== 'commonFoe' ? R.envoyMotive : 0)
      break
    }
    // 선물·깨기는 늘 된다 — 받는 쪽이 고르는 일이 아니다
    case 'gift':
      if (R.envoyGiftAlways >= 1) return 1
      p = R.envoyMax
      break
    case 'break':
      return 1
    case 'joint':
      p = R.envoyJoint + pw(ratio - 1) / 2
      break
    case 'troops':
      p = R.envoyTroops + pw(ratio - 1) / 2
      break
  }
  p += envoyBonus(r, from, ask, hero) // 군주 매력 + 따라간 장수의 매력 · 매혹 · 장사꾼 (heroes.ts)
  p += R.envoyFavor * favorOf(r, from, to) // 호감
  p += customsChance(r, from, to, ask) // 풍습 (data/customs.ts)
  // 합종 — 연합에 든 나라는 그 과녁과 쉽게 손잡지 않는다 (흩을 수는 있다 · coalition.ts)
  const lg = r.coalition
  if ((ask === 'truce' || ask === 'alliance') && lg != null && lg.against === from && lg.members.includes(to)) p += R.envoyLeague
  if (rel === 'war') p += R.envoyWar
  else if (rel === 'truce' || rel === 'ally') p += R.envoyFriend
  return Math.min(R.envoyMax, Math.max(R.envoyMin, p))
}

const NONE = { grain: 0, iron: 0 }

/**
 * 받아들일 확률의 범위 — **묻는 쪽(from)의 정보로** (FLOW §4 · 정보의 계약).
 * 우리 힘은 안다. 그들의 힘은 본 고을의 범위 + 못 본 고을 0~envoyUnknownNode.
 * 교역의 몫은 기본(빈 손)으로 셈한다 — 몫까지 넣은 값은 envoyChanceFor.
 */
export function envoyChance(r: Realm, from: string, to: string, ask: EnvoyAsk): readonly [number, number] {
  return envoyChanceFor(r, from, to, ask, NONE, NONE)
}

export function envoyChanceFor(
  r: Realm,
  from: string,
  to: string,
  ask: EnvoyAsk,
  give: Goods,
  take: Goods,
  hero?: string,
): readonly [number, number] {
  const mine = nationPower(r, from)
  const [lo, hi] = powerRange(r, from, to)
  const a = chanceAt(r, from, to, ask, mine / Math.max(1, hi), give, take, hero)
  const b = chanceAt(r, from, to, ask, mine / Math.max(1, lo), give, take, hero)
  return [Math.min(a, b), Math.max(a, b)]
}

/** 참값의 한 점 — 판정에 쓴다 (envoyChance 의 범위 안에 든다) */
export function envoyTrueChance(
  r: Realm,
  from: string,
  to: string,
  ask: EnvoyAsk,
  give: Goods,
  take: Goods,
  hero?: string,
): number {
  return chanceAt(r, from, to, ask, nationPower(r, from) / Math.max(1, nationPower(r, to)), give, take, hero)
}

const canPay = canPayGoods
/** 몫을 옮기고, 철이 오갔으면 두 나라 교역 장부에 적는다 (철과 뱃길 — paths.ts) */
const pay = (r: Realm, from: string, to: string, x: Partial<Record<Good, number>>): void => {
  payGoods(r, from, to, x)
  noteIron(r, from, to, goodOf(x, 'iron'))
}

/**
 * 사신을 따라갈 수 있는 장수인가 — 우리 장수 · 자유 · 군대를 이끌지 않는다 · 군주가 아니다 · 다치지 않았다.
 * (형: "장사꾼 장수는 특별히 뭘 할 수 없잖아. 사신 보낼 때 같이 보내는 것도 아니고")
 */
export function canEscort(r: Realm, faction: string, hero: string): boolean {
  const h = r.heroes[hero]
  if (h === undefined || h.faction !== faction || h.status !== 'free') return false
  if (r.factions[faction]?.ruler === hero) return false
  if (h.woundedUntil !== undefined && h.woundedUntil >= r.season) return false
  if (h.awayUntil !== undefined && h.awayUntil >= r.season) return false
  return !Object.values(r.armies).some((a) => a.hero === hero)
}

/** 사이를 바꾸는 사신 — 한 나라에 한 계절 하나만 */
const SHIFT_ASKS: ReadonlySet<EnvoyAsk> = new Set<EnvoyAsk>(['truce', 'alliance', 'tribute'])

/**
 * 같은 나라에 한 계절 함께 보낼 수 없는 두 사신인가 (형: "동맹과 교역은 동시에 못하는거야?") —
 * 같은 사신 둘 · 사이를 바꾸는 사신 둘(화친·동맹·조공) · 약조 깨기와 다른 것은 안 된다. 동맹 + 교역 · 함께 치자 + 선물은 된다
 */
export function envoyClash(a: EnvoyAsk, b: EnvoyAsk): boolean {
  if (a === b || a === 'break' || b === 'break') return true
  return SHIFT_ASKS.has(a) && SHIFT_ASKS.has(b)
}

/**
 * 2 — 사신. 한 계절에 상대 나라마다 — 서로 부딪히지 않는 것이면 여럿 (envoyClash · 사신마다 보낼 사람 하나).
 * 부딪히는 것은 첫 것만. 받는 쪽이 플레이어면 아무 일도 없다 (플레이어에게는 청 — makeAsks)
 */
export function resolveEnvoys(r: Realm, orders: readonly Order[], lines: ReportLine[]): void {
  const R = P.realm
  const sent = new Map<string, EnvoyAsk[]>()
  for (const o of orders) {
    if (o.kind !== 'envoy') continue
    const pair = `${o.from}>${o.to}`
    const before = sent.get(pair) ?? []
    if (before.some((x) => envoyClash(x, o.ask)) || o.from === o.to) continue
    if (!nationLives(r, o.from) || !nationLives(r, o.to)) continue // 땅을 다 잃은 나라는 사신을 보내지도 받지도 않는다 (남은 군대가 고을을 되찾으면 다시)
    // 플레이어에게는 사신 대신 청이 간다 — 다만 약조를 깨는 것은 청이 아니라 통보다
    if (r.factions[o.to]!.mind === 'player' && o.ask !== 'break') continue
    // 그 사이에서 할 수 없는 사신은 안 간다 (전쟁 중에 동맹을 청할 수는 없다 — envoyOptions)
    if (!envoyOptions(r, o.from, o.to).includes(o.ask)) continue
    // 함께 치자 — 칠 고을이 있어야 하고 · 군대 빌리기 — 지킬 우리 고을이 있어야 한다
    if (o.ask === 'joint' && (o.target === undefined || !jointTargets(r, o.from, o.to).includes(o.target))) continue
    if (o.ask === 'troops' && (o.target === undefined || r.nodes[o.target]?.owner !== o.from)) continue
    sent.set(pair, [...before, o.ask])
    // 그 나라에 둘째 사신부터는 굴림 열쇠에 무엇을 청했는지를 붙인다 (첫 사신은 옛 열쇠 그대로 — 결정론)
    const rk = before.length === 0 ? `${o.from}:${o.to}` : `${o.from}:${o.to}:${o.ask}`
    const give = o.ask === 'tribute' || o.ask === 'aid' || o.ask === 'joint' || o.ask === 'troops' || o.ask === 'break' ? NONE : o.give
    const take = o.ask === 'trade' || o.ask === 'tribute' || o.ask === 'aid' ? o.take : NONE
    if (!canPay(r, o.from, give)) continue
    // 따라가는 장수 — 그 장수의 매력·특성이 걸리고, 이 계절엔 자리를 비운다
    const escort = o.hero !== undefined && canEscort(r, o.from, o.hero) ? o.hero : undefined
    if (escort !== undefined) r.heroes[escort]!.awayUntil = r.season
    // 싸우는 나라에 이름난 장수를 보내면 붙잡힐 수 있다 (VICTORY §2-2 — 외교관 하나가 너무 중요해지지 않게)
    if (escort !== undefined && relationOf(r, o.from, o.to).state === 'war' && roll(r.seed, r.season, `envoyHeld:${rk}`) < R.envoyHeldWar) {
      const h = r.heroes[escort]!
      h.status = 'captive'
      h.captor = o.to
      h.at = null
      h.post = null
      lines.push({ kind: 'envoyHeld', from: o.from, to: o.to, hero: escort })
      continue
    }
    const p = envoyTrueChance(r, o.from, o.to, o.ask, give, take, escort)
    let accepted = p >= 1 || roll(r.seed, r.season, `envoy:${rk}`) < p
    if (accepted && o.ask === 'trade' && !canPay(r, o.to, take)) accepted = false // 받는 쪽이 내놓을 것이 없으면 안 선다
    // 군대 빌리기 — 내줄 군대가 없으면(국읍의 마지막 군대뿐이거나 길이 없으면) 못 빌려준다
    const lend = accepted && o.ask === 'troops' ? lenderArmy(r, o.to, o.from, o.target!) : null
    if (o.ask === 'troops' && lend === null) accepted = false
    lines.push({
      kind: 'envoy', from: o.from, to: o.to, ask: o.ask, accepted, ...(o.why !== undefined ? { why: o.why } : {}), ...(o.about !== undefined ? { about: o.about } : {}),
      ...(escort !== undefined ? { hero: escort } : {}),
      // 함께 칠 고을 · 빌린 군대가 지킬 고을 — 보고에 어디인지 (형: "어딜치자고 한건지도 좀 같이 말해줘라")
      ...((o.ask === 'joint' || o.ask === 'troops') && o.target !== undefined ? { node: o.target } : {}),
    })
    if (o.ask === 'gift') { if (accepted) noteDeed(r, o.from, o.to, { by: o.from, k: 'gift' }) }
    else if (o.ask !== 'break') noteDeed(r, o.from, o.to, { by: o.to, k: accepted ? 'yes' : 'no', ask: o.ask })
    if (!accepted) {
      // 조공 요구를 거절당하면 그 자리에서 전쟁이다
      // (이미 섬기던 나라가 기한을 늘리지 않겠다는 것은 그냥 기한대로 끝난다)
      if (o.ask === 'tribute' && !canRenewVassal(r, o.from, o.to)) {
        const st = relationOf(r, o.from, o.to).state
        // 손잡은 나라에게 섬기라 했다가 퇴짜 — 칼까지는 안 뽑아도 맺은 사이가 끝나고 마음이 크게 상한다 (달마다 거저 찔러 보지 못하게)
        if (st === 'truce' || st === 'ally') {
          setRelation(r, o.from, o.to, 'neutral', null, lines, { by: o.to, why: 'tribute' })
          addFavor(r, o.from, o.to, -R.favorServeRefused)
        } else setRelation(r, o.from, o.to, 'war', null, lines, { by: o.from, why: 'tribute' })
      }
      continue
    }
    pay(r, o.from, o.to, give)
    const wasWar = relationOf(r, o.from, o.to).state === 'war'
    if ((o.ask === 'truce' || o.ask === 'alliance' || o.ask === 'trade') && hasCustom(r, o.from, 'girbikyeo')) noteOnce(r, lines, o.from, 'girbikyeo', { other: o.to })
    switch (o.ask) {
      case 'truce':
        setRelation(r, o.from, o.to, 'truce', r.season + seasons(r, R.truceSeasons), lines)
        addFavor(r, o.from, o.to, R.favorAccept)
        if (wasWar) judgeFee(r, o.from, o.to, lines)
        swayBig(r, o.from, o.to, lines)
        break
      case 'alliance':
        setRelation(r, o.from, o.to, 'ally', null, lines)
        addFavor(r, o.from, o.to, R.favorAccept)
        swayBig(r, o.from, o.to, lines)
        break
      case 'trade':
        pay(r, o.to, o.from, take)
        addFavor(r, o.from, o.to, R.favorTrade)
        break
      case 'tribute': {
        const s = stockOf(r, o.to)
        pay(r, o.to, o.from, { grain: Math.min(take.grain, s.grain), iron: Math.min(take.iron, s.iron) })
        // 바치기로 했으니 조공국이다 — 칼을 거두고 화친한다
        makeVassal(r, o.to, o.from, lines)
        if (relationOf(r, o.from, o.to).state !== 'ally') setRelation(r, o.from, o.to, 'truce', r.season + seasons(r, R.truceSeasons), lines, { by: o.to, why: 'envoy' })
        break
      }
      case 'gift': {
        // 구슬(마한) — 구슬을 보배로 여기는 나라의 선물은 더 크게 먹힌다 (CUSTOMS §7)
        const bead = hasCustom(r, o.from, 'guseul') ? 1 + R.guseulGift : 1
        addFavor(r, o.from, o.to, Math.min(R.favorGiftMax * bead, worth(give) * R.favorGift * bead))
        break
      }
      case 'break':
        breakPact(r, o.from, o.to, lines)
        break
      case 'joint':
        // 그쪽이 약속한다 — pledgeSeasons 안에 그 고을을 친다
        pledge(r, o.to, o.from, o.target!)
        addFavor(r, o.from, o.to, R.favorAccept / 2)
        break
      case 'aid': {
        const s = stockOf(r, o.to)
        const cap = R.aidMaxShare
        pay(r, o.to, o.from, { grain: Math.min(take.grain, Math.floor(s.grain * cap)), iron: Math.min(take.iron, Math.floor(s.iron * cap)) })
        break
      }
      case 'troops': {
        const a = r.armies[lend!]!
        a.lent = { to: o.from, node: o.target!, until: r.season + seasons(r, R.troopsSeasons), ...(a.at === o.target ? { arrived: true } : {}) }
        const eta = lentEta(r, a.id)
        lines.push({ kind: 'lent', from: o.to, to: o.from, node: o.target!, army: a.id, back: false, until: a.lent.until, ...(eta !== null ? { eta } : {}) })
        break
      }
    }
  }
}

/**
 * 화친·동맹을 우리 쪽에서 깬다 — 중립이 되고, 깬 나라와의 호감이 크게 깎이고, **다른 나라들도 호감이 준다** (신의의 값).
 * 그 나라에 빌려준(빌린) 군대도 돌아간다 (stepLent).
 */
/**
 * 동맹·화친 땅에 약속 없이 머무는 군대 — 그 나라가 언짢아한다 (형 10-24: "아무 약속 없이 군사를 들이면 동맹도 안 좋아해야 하는 거 아닌가").
 * 빌려준 군대(lent)는 약속이 있으니 빼고, 지나가며 이번 계절에 닿은 군대도 한 계절은 봐준다.
 */
export function stationFriction(r: Realm, lines: ReportLine[]): void {
  for (const id of Object.keys(r.armies).sort()) {
    const a = r.armies[id]!
    if (a.march !== null || a.lent !== undefined || a.came === r.season) continue
    const owner = r.nodes[a.at]?.owner ?? null
    if (owner === null || owner === a.faction || !friendly(r, a.faction, owner)) continue
    addFavor(r, a.faction, owner, -P.realm.favorStation)
    lines.push({ kind: 'stationed', faction: a.faction, owner, node: a.at })
  }
}

/** 수로왕의 판결(음즙벌) — 싸움을 멈춘 화친에 판결해 준 큰 나라가 곡식을 받고, 그 나라와 가까워진다 */
function judgeFee(r: Realm, from: string, to: string, lines: ReportLine[]): void {
  if (!hasCustom(r, from, 'judge')) return
  const judge = judgeOf(r, from, to)
  if (judge === null) return
  const R = P.realm
  const s = stockOf(r, from)
  const fee = Math.max(0, Math.min(Math.floor(s.grain), Math.max(R.judgeFeeMin, Math.ceil(s.grain * R.judgeFeeShare))))
  if (fee > 0) payGoods(r, from, judge, { grain: fee })
  addFavor(r, from, judge, R.favorAccept)
  noteCustom(r, lines, from, 'judge', { other: judge, with: to, n: fee })
}

/** 줄타기(사벌) — 가장 센 두 나라 가운데 하나와 손잡으면 다른 하나가 언짢아한다 */
function swayBig(r: Realm, from: string, to: string, lines: ReportLine[]): void {
  if (!hasCustom(r, from, 'julta')) return
  const big = bigTwo(r, from)
  if (!big.includes(to)) return
  const other = big.find((x) => x !== to)
  if (other !== undefined) addFavor(r, from, other, -P.realm.jultaFavor)
  noteCustom(r, lines, from, 'julta', { other: to, ...(other !== undefined ? { with: other } : {}) })
}

function breakPact(r: Realm, from: string, to: string, lines: ReportLine[]): void {
  const R = P.realm
  const s = relationOf(r, from, to).state
  if (s !== 'truce' && s !== 'ally') return
  setRelation(r, from, to, 'neutral', null, lines, { by: from, why: 'break' })
  addFavor(r, from, to, -R.favorBreakSelf)
  for (const x of Object.keys(r.factions).sort()) if (x !== from && x !== to) addFavor(r, from, x, -R.favorBreakOthers)
}

/**
 * 청(請) — 남의 나라가 플레이어에게 거는 것 (형: "적이 뭔가 거래를 걸어온다거나 동맹요구하거나 그런거 없어?" — 2026-10-18).
 * 계절 끝에 AI 가 만들고(makeAsks), 플레이어는 다음 계절에 답한다(answer 명령 → resolveAnswers). 답이 없으면 거절.
 * 무엇을 청하나는 그 나라의 **속셈**이 정한다 (stance.ts) — 청마다 까닭(why)이 붙어 화면에 말로 보인다:
 *   화친 — 밀린다 · 두 쪽 싸움 · 굶주림 · 앞서가는 나라 (이기고 있는 싸움이면 안 청한다)
 *   동맹 — 같은 적 · 앞서가는 나라 · 가까워짐      맞바꿈 — 남는 것이 있다
 *   바침 — 훨씬 약하다      요구 — 훨씬 세다      함께 치자·보태 달라 — 동맹이라
 */

const NO_GOODS = { grain: 0, iron: 0 }

/** 지금 이 나라가 답할 수 있는 청 — id 순서 */
export function openAsks(r: Realm, faction: string): Ask[] {
  return (r.asks ?? []).filter((a) => a.to === faction && a.until >= r.season && nationLives(r, a.from)).sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
}

/** 청을 받으면 우리 곳간에 들고 나는 것 — 치를 수 없어 거절로 치는 청이면 null (resolveAnswers 와 같은 검사 · 받기로 한 청은 달을 넘길 때 우리 명령보다 먼저 오간다) */
export function answerSwap(r: Realm, a: Ask): Goods | null {
  const theirs = stockOf(r, a.from)
  switch (a.kind) {
    case 'trade': return canPay(r, a.from, a.give) && canPay(r, a.to, a.take) ? { grain: a.give.grain - a.take.grain, iron: a.give.iron - a.take.iron } : null
    case 'tribute': return { grain: Math.min(a.give.grain, theirs.grain), iron: Math.min(a.give.iron, theirs.iron) }
    case 'demand': case 'aid': return canPay(r, a.to, a.take) ? { grain: -a.take.grain, iron: -a.take.iron } : null
    default: return NONE
  }
}

/** 맞바꿈 제안 — 그쪽이 남는 것을 내고 모자란 것을 받는다. 서로 낼 것이 없으면 null */
export function tradeOffer(r: Realm, from: string, to: string): { give: Goods; take: Goods } | null {
  const R = P.realm
  const a = stockOf(r, from)
  const b = stockOf(r, to)
  // 한 몫의 크기 — 두 나라 가운데 작은 창고의 몫, 판마다 들쭉날쭉 (형: "나는 수백수천씩 갖고있는데 수십씩 교환하자고 하거나 … 크기가 다이나믹 했음")
  const swing = R.tradeLotSwingLo + (R.tradeLotSwingHi - R.tradeLotSwingLo) * roll(r.seed, r.season, `trade-lot:${from}:${to}`)
  const lotWorth = Math.max(R.tradeLot, Math.min(goodsWorth(a), goodsWorth(b)) * R.tradeLotShare * swing)
  // 물건 다섯 — 우리에게 모자라고 그쪽에 넉넉한 것을, 우리가 남는 것과 바꾼다 (형: "자원들도 다각화")
  const lot = (g: Good): number => Math.max(1, Math.round(lotWorth / worthOf(g)))
  const plenty = (s: typeof a, g: Good): boolean => goodOf(s, g) >= lot(g) * (g === 'grain' ? 4 : 2)
  const short = (s: typeof a, g: Good): boolean => goodOf(s, g) < lot(g)
  for (const want of TRADE_ORDER) {
    if (!short(a, want) || !plenty(b, want)) continue
    for (const give of TRADE_ORDER) {
      if (give === want || !plenty(a, give)) continue
      return { give: goodsOne(give, lot(give)), take: goodsOne(want, lot(want)) }
    }
  }
  // 모자란 것이 없으면 옛 맞바꿈 — 철과 곡식
  const iron = Math.max(R.askTradeIron, Math.round(lotWorth / R.envoyIronWorth))
  const grain = Math.round(iron * R.envoyIronWorth)
  if (a.iron >= iron * 2 && b.grain >= grain) return { give: { grain: 0, iron }, take: { grain, iron: 0 } }
  if (a.grain >= grain * 3 && b.iron >= iron) return { give: { grain, iron: 0 }, take: { grain: 0, iron } }
  return null
}

/** 맞바꿀 때 먼저 보는 순서 — 철 · 소금 · 말 · 나무 · 곡식 */
const TRADE_ORDER: readonly Good[] = ['iron', 'salt', 'horse', 'wood', 'grain']

/** 한 나라가 플레이어에게 걸 청 하나 — 걸 거리가 없으면 null. 굴림은 `ask-kind:<season>:<from>` */
function pickAsk(r: Realm, from: string, to: string): Ask | null {
  const R = P.realm
  const rel = relationOf(r, from, to).state
  const ratio = nationPower(r, to) / Math.max(1, nationPower(r, from)) // 플레이어가 이 나라의 몇 배인가
  const mind = r.factions[from]?.mind
  const mine = stockOf(r, from)
  const theirs = stockOf(r, to)
  const round10 = (x: number): number => Math.max(10, Math.round(x / 10) * 10)
  const opts: Array<{ kind: AskKind; w: number; give: { grain: number; iron: number }; take: { grain: number; iron: number }; node?: string } & Motive> = []
  const strong = 1 / Math.max(1e-9, ratio) >= R.askDemandPower
  const fav = favorOf(r, from, to)
  // 호감이 아주 낮으면 화친도 동맹도 안 청하고 조공을 요구한다
  const hostile = fav <= R.favorHostile
  // 화친·동맹은 까닭이 있을 때만 (stance.ts) — 이기고 있는 나라가 갑자기 화친하자고 하지 않는다
  const tw = hostile ? null : truceWhy(r, from, to)
  if (tw !== null) opts.push({ kind: 'truce', w: tw.why === 'losing' || tw.why === 'hungry' ? 4 : 2, give: NO_GOODS, take: NO_GOODS, ...tw })
  const aw = allianceWhy(r, from, to)
  if (aw !== null) opts.push({ kind: 'alliance', w: aw.why === 'favor' ? 2 : 3, give: NO_GOODS, take: NO_GOODS, ...aw })
  if (rel !== 'war' && !hostile) {
    const t = tradeOffer(r, from, to)
    if (t !== null) opts.push({ kind: 'trade', w: 2, ...t, why: 'surplus' })
  }
  // 동맹의 부탁 — 함께 치자 (그쪽이 싸우는 적의 고을 가운데 우리가 닿는 곳) · 곡식이 모자라면 보태 달라
  if (rel === 'ally') {
    const foes = jointTargets(r, from, to).filter((n) => {
      const o = r.nodes[n]!.owner!
      return relationOf(r, from, o).state === 'war'
    })
    if (foes.length > 0) {
      const node = foes[Math.floor(roll(r.seed, r.season, `ask-joint:${from}`) * foes.length)]!
      opts.push({ kind: 'joint', w: R.askJointWeight, give: NO_GOODS, take: NO_GOODS, node, why: 'commonFoe', about: r.nodes[node]!.owner! })
    }
    const need = Math.ceil(menOf(r, from) * R.rationPerSoldier * 2)
    if (mine.grain < need && theirs.grain >= 40) {
      opts.push({ kind: 'aid', w: R.askAidWeight, give: NO_GOODS, take: { grain: round10(Math.min(theirs.grain * R.aidMaxShare, need - mine.grain)), iron: 0 }, why: 'hungry' })
    }
  }
  // 바침 — 훨씬 약한 나라가 우리를 두려워할 때 (싸우는 중이면 이기고 있지 않을 때)
  if ((rel === 'war' || rel === 'neutral') && ratio >= R.askTributePower && mine.grain >= 20 && !winningAgainst(r, from, to)) {
    opts.push({ kind: 'tribute', w: mind === 'cautious' ? 3 : 1, give: { grain: round10(mine.grain * R.askTributeShare), iron: 0 }, take: NO_GOODS, why: 'weak' })
  }
  if ((rel === 'war' || (rel === 'neutral' && (mind === 'greedy' || hostile))) && strong && theirs.grain >= 20) {
    opts.push({ kind: 'demand', w: hostile ? 4 : 2, give: NO_GOODS, take: { grain: round10(theirs.grain * R.askDemandShare), iron: 0 }, why: 'strong' })
  }
  const live = opts.filter((o) => o.w > 0)
  const total = live.reduce((s, o) => s + o.w, 0)
  if (total <= 0) return null
  let x = roll(r.seed, r.season, `ask-kind:${from}`) * total
  const o = live.find((c) => (x -= c.w) < 0) ?? live[live.length - 1]!
  const ask: Ask = {
    id: `ask:${r.season}:${from}`, from, to, kind: o.kind, give: o.give, take: o.take, until: r.season + 1, why: o.why,
    ...(o.about !== undefined ? { about: o.about } : {}),
  }
  return o.node !== undefined ? { ...ask, node: o.node } : ask
}

/** 9 — 계절 끝: AI 나라들이 플레이어에게 청을 건다. 나라마다 aiAskChance, 플레이어는 계절에 askMaxPerSeason 까지 */
export function makeAsks(r: Realm, lines: ReportLine[]): void {
  const R = P.realm
  const me = r.player
  // 배우는 판엔 남이 청을 걸지 않는다 — 배우는 차례 한가운데 교역 청이 끼어들었다 (형 10-27 지인: "한 번에 너무 많은 정보가 와서")
  if (me === undefined || r.factions[me] === undefined || r.outcome || r.region === 'tutorial') return
  const alive = (f: string): boolean => Object.values(r.nodes).some((n) => n.owner === f)
  if (!alive(me)) return
  let made = 0
  for (const f of Object.keys(r.factions).sort()) {
    if (made >= R.askMaxPerSeason) break
    if (f === me || r.factions[f]!.mind === 'player' || !alive(f) || !knows(r, f, me) || !knows(r, me, f)) continue // 서로 아는 사이만 청을 건다 — 우리가 모르는 나라가 화친을 청해 왔다 (형 10-25 비화가야 · 감문국)
    if (roll(r.seed, r.season, `ask:${f}`) >= R.aiAskChance) continue
    const ask = pickAsk(r, f, me)
    if (ask === null) continue
    ;(r.asks ??= []).push(ask)
    lines.push({ kind: 'ask', ask })
    made++
  }
}

/**
 * 1 — 청에 답한다. 이번 계절이 마감인 청은 모두 여기서 끝난다: 받기 명령이 있으면 받고, 없으면 거절.
 * 받았는데 낼 것이 모자라면 거절로 친다. 조공 요구를 거절하면 전쟁이다.
 */
export function resolveAnswers(r: Realm, orders: readonly Order[], lines: ReportLine[]): void {
  const R = P.realm
  const due = (r.asks ?? []).filter((a) => a.until <= r.season).sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
  if (due.length === 0) return
  r.asks = (r.asks ?? []).filter((a) => a.until > r.season)
  for (const a of due) {
    if (!nationLives(r, a.from) || !nationLives(r, a.to)) continue // 답을 기다리는 사이 그 나라가 망했다
    const ans = orders.find((o): o is Extract<Order, { kind: 'answer' }> => o.kind === 'answer' && o.ask === a.id)
    let yes = ans?.yes === true
    if (yes) {
      switch (a.kind) {
        case 'truce':
          setRelation(r, a.from, a.to, 'truce', r.season + seasons(r, R.truceSeasons), lines)
          break
        case 'alliance':
          setRelation(r, a.from, a.to, 'ally', null, lines)
          break
        case 'trade':
          if (canPay(r, a.from, a.give) && canPay(r, a.to, a.take)) {
            pay(r, a.from, a.to, a.give)
            pay(r, a.to, a.from, a.take)
          } else yes = false
          break
        case 'tribute': {
          const s = stockOf(r, a.from)
          pay(r, a.from, a.to, { grain: Math.min(a.give.grain, s.grain), iron: Math.min(a.give.iron, s.iron) })
          makeVassal(r, a.from, a.to, lines) // 바치겠다는 나라 — 받아 주면 우리 조공국
          if (relationOf(r, a.from, a.to).state !== 'ally') setRelation(r, a.from, a.to, 'truce', r.season + seasons(r, R.truceSeasons), lines)
          break
        }
        case 'demand':
          if (canPay(r, a.to, a.take)) {
            pay(r, a.to, a.from, a.take)
            makeVassal(r, a.to, a.from, lines) // 요구를 들어주면 그 나라의 조공국이 된다
            if (relationOf(r, a.from, a.to).state !== 'ally') setRelation(r, a.from, a.to, 'truce', r.season + seasons(r, R.truceSeasons), lines)
          } else yes = false
          break
        case 'joint':
          // 우리가 약속한다 — pledgeSeasons 안에 그 고을을 친다 (안 치면 checkPledges 가 호감을 크게 깎는다)
          if (a.node !== undefined && relationOf(r, a.from, a.to).state === 'ally') pledge(r, a.to, a.from, a.node)
          else yes = false
          break
        case 'aid':
          if (canPay(r, a.to, a.take)) pay(r, a.to, a.from, a.take)
          else yes = false
          break
      }
    }
    lines.push({ kind: 'answered', ask: a.id, yes, from: a.from, askKind: a.kind })
    noteDeed(r, a.from, a.to, { by: a.to, k: yes ? 'yes' : 'no', ask: `a:${a.kind}` })
    if (!yes && a.kind === 'demand') setRelation(r, a.from, a.to, 'war', null, lines, { by: a.from, why: 'demand' })
    // 호감 — 받아 주면 오르고, 거절하면 조금 · 동맹의 부탁을 저버리면 크게 내린다
    if (yes) addFavor(r, a.from, a.to, R.favorAccept)
    else addFavor(r, a.from, a.to, -(a.kind === 'joint' || a.kind === 'aid' ? R.favorRefuseAlly : R.favorReject))
  }
}
