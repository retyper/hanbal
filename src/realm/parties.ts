/**
 * 개척단 — 문명의 개척자처럼 (형 10-23: "백성 배치는 지금 여전히 이해가 안 돼" → 개척단 말).
 *
 * 우리 고을에서 개척단을 꾸리면 그 고을 백성 몇 가구가 곡식·나무를 지고 떠난다 — 지도에 말 하나가 선다.
 * 군대처럼 길을 하나씩 골라 옮기고, 빈땅(아무도 안 쥐었거나 우리가 일구는 중인 땅)에 닿으면 그 자리에 마을이 선다.
 * 우리 땅은 지나갈 수 있고 남의 땅으로는 못 간다. 적 군대가 머무는 곳에 서면 흩어진다(사람을 잃는다).
 * 이주도 같은 말로 한다 — 개척단을 다른 우리 고을로 데려가 「여기 자리 잡기」를 누르면 그 고을 백성이 된다 (형 10-23: "이주는 어떻게 하게 해야 하는 거지").
 * 붐비면 저절로 이웃으로도 넘친다 (economy.autoFlows).
 *
 * AI 는 예전처럼 맞닿은 빈땅에 곧바로 보낸다 (settle 명령) — 판의 결정론은 이 모듈도 같은 길을 밟는다 (A1).
 */
import { P } from '../tune/params.ts'
import { foundCost, freeSite, goodOf, homeRoom, stockOf } from './economy.ts'
import { blockedWhy } from './calendar.ts'
import { passable } from './diplomacy.ts'
import { marchTurns } from './season.ts'
import type { Order, Party, Realm, ReportLine } from './types.ts'

/** 고을에서 꾸릴 수 있는 개척단의 가구 수 — 안 되면 0 (도읍 · 곡식·나무·가구·개척단 수) */
/** `site` — 주인 없는 철광·포구로 가는 개척단이면 편입 값(economy.foundCost site)을 떠날 때 함께 치른다 */
export function partySize(r: Realm, faction: string, from: string, site = false): number {
  const R = P.realm
  const a = r.nodes[from]
  if (a === undefined || a.owner !== faction || a.kind === 'sodo' || a.kind === 'wild') return 0
  // 개척단은 도읍에서만 꾸린다 (형 10-31)
  if (r.factions[faction]?.capital !== from) return 0
  if (Object.values(r.parties ?? {}).filter((p) => p.faction === faction).length >= R.partyMax) return 0
  const want = Math.floor(a.hh * R.partyShare)
  // 새 마을 값(economy.foundCost)을 먼저 치르고 남는 곡식·나무로 가구 몫을 셈한다
  const fc = foundCost(r, faction, site)
  const st = stockOf(r, faction)
  const grainLeft = st.grain - fc.grain
  const woodLeft = goodOf(st, 'wood') - fc.wood
  if (grainLeft < 0 || woodLeft < 0) return 0
  const grain = R.settleGrain > 0 ? Math.floor(grainLeft / R.settleGrain) : Infinity
  const wood = R.settleWood > 0 ? Math.floor(woodLeft / R.settleWood) : Infinity
  const n = Math.min(want, grain, wood)
  return n >= R.partyMin ? n : 0
}

/** 꾸리는 데 드는 것 — 새 마을 값(economy.foundCost) + 가구 하나에 곡식·나무 */
export function partyCost(r: Realm, faction: string, n: number, site = false): { grain: number; wood: number } {
  const fc = foundCost(r, faction, site)
  return { grain: fc.grain + Math.ceil(n * P.realm.settleGrain), wood: fc.wood + Math.ceil(n * P.realm.settleWood) }
}

/** 마을을 열 수 있는 땅인가 — 빈땅이고 아무도 안 쥐었거나 제 땅이며 품이 남았거나 · 주인 없는 철광·포구 (개척으로 편입 · 형 11-05) */
export function foundable(r: Realm, faction: string, node: string): boolean {
  const n = r.nodes[node]
  return n !== undefined && (freeSite(n) || (n.kind === 'wild' && (n.owner === null || n.owner === faction) && homeRoom(n) - n.hh > 0))
}

/** 남의 군대가 머문다 — 개척단이 서면 흩어진다. 지켜 달라고 부른 동맹과 조공하는 사이의 군대는 아니다 (검수 12-27) */
function hostileHere(r: Realm, faction: string, node: string): boolean {
  return Object.values(r.armies).some((x) => x.at === node && x.march === null && x.faction !== faction && !passable(r, faction, x.faction))
}

/** `at` 에서 개척단이 이번 계절 갈 수 있는 곳 — 길 하나씩. found 면 닿자마자 마을이 선다. `anySeason` 이면 이 철에 막힌 길도 열린 셈 친다 (stuckWhy) */
export function partyMoves(r: Realm, faction: string, at: string, anySeason = false): Array<{ edge: string; to: string; seasons: number; found: boolean }> {
  const out: Array<{ edge: string; to: string; seasons: number; found: boolean }> = []
  // 이 고을에 닿은 길만 추려 id 차례로 — 남은 달을 앞서 돌려 보느라(partyEta) 화면을 그릴 때마다 수백 번 묻는다
  for (const ed of Object.values(r.edges).filter((x) => x.a === at || x.b === at).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    const to = ed.a === at ? ed.b : ed.a
    if ((!anySeason && blockedWhy(ed, r) !== null) || hostileHere(r, faction, to)) continue
    const n = r.nodes[to]
    if (n === undefined || n.kind === 'sodo') continue
    const found = foundable(r, faction, to)
    if (!found && n.owner !== faction) continue
    out.push({ edge: ed.id, to, seasons: marchTurns(r, ed), found })
  }
  return out
}

/**
 * `from` 에서 빈땅 `goal` 까지 개척단이 갈 길 — 우리 고을만 거쳐서, 걸리는 턴이 가장 짧은 길 (같으면 길 id 차례 · A1).
 * 첫 길과 다 가는 데 드는 턴. 못 가면 null
 */
export function partyRoute(r: Realm, faction: string, from: string, goal: string, anySeason = false): { edge: string; turns: number } | null {
  const best = new Map<string, { turns: number; first: string }>([[from, { turns: 0, first: '' }]])
  const open = [from]
  while (open.length > 0) {
    open.sort((a, b) => best.get(a)!.turns - best.get(b)!.turns || (a < b ? -1 : a > b ? 1 : 0))
    const at = open.shift()!
    const cur = best.get(at)!
    if (at === goal) return { edge: cur.first, turns: cur.turns }
    // 빈땅에 닿으면 거기 마을이 서므로 지나가지 못한다 — 우리 고을만 거친다
    if (at !== from && r.nodes[at]?.owner !== faction) continue
    for (const m of partyMoves(r, faction, at, anySeason)) {
      if (m.to !== goal && r.nodes[m.to]?.owner !== faction) continue
      const t = cur.turns + m.seasons
      const had = best.get(m.to)
      if (had !== undefined && had.turns <= t) continue
      best.set(m.to, { turns: t, first: cur.first === '' ? m.edge : cur.first })
      if (!open.includes(m.to)) open.push(m.to)
    }
  }
  return null
}

/** 갈 곳이 있는 개척단이 왜 못 떠나나 — 철에 막힌 길만 열리면 갈 수 있으면 그 철의 까닭 · 갈 곳에 남의 군대가 머물면 foe · 나머지는 cut (길이 끊겼거나 가는 길에 군대가 섰다) */
function stuckWhy(r: Realm, p: Party, goal: string): NonNullable<Party['stuck']> {
  const shut = Object.values(r.edges).map((ed) => blockedWhy(ed, r)).find((w) => w !== null) ?? null // 고개는 겨울 · 나루는 장마 — 한 달에 막히는 까닭은 하나다
  if (shut !== null && partyRoute(r, p.faction, p.at, goal, true) !== null) return shut
  return hostileHere(r, p.faction, goal) ? 'foe' : 'cut'
}

/**
 * 갈 빈땅이 있으면 다음 길로 떠난다. 그 땅을 남이 먼저 일궜으면 목표를 내려놓고 선다.
 * 길이 이번 달만 막혔으면(겨울 고개 · 장마 나루 · 적 군대가 잠깐 머묾) 목표를 쥔 채 기다린다 — 한 번 막혔다고 버리면
 * 지나던 우리 빈 마을에 엉뚱하게 눌러앉았다 (리뷰 11-01). 막힌 그때 한 번 알린다 — 봄까지 달마다 같은 줄을 되풀이하지 않는다 (비평 12-27).
 * 까닭이 바뀌면 그때 또 알린다: 눈이 녹았는데 갈 곳에 군대가 서 있으면 「봄에 떠난다」가 틀린 말로 남고, 군대가 비켰는데 눈이 막고 있으면 막힌 줄도 몰랐다
 */
function goOn(r: Realm, p: Party, lines: ReportLine[]): void {
  if (p.goal === undefined || p.march !== null) return
  if (!foundable(r, p.faction, p.goal)) {
    lines.push({ kind: 'partyWait', faction: p.faction, party: p.id, from: p.at, to: p.goal, why: 'goalLost', n: p.hh })
    delete p.goal
    delete p.stuck
    return
  }
  const route = partyRoute(r, p.faction, p.at, p.goal)
  const why = route === null ? stuckWhy(r, p, p.goal) : undefined
  if (why !== undefined && why !== p.stuck) {
    p.stuck = why
    lines.push({ kind: 'partyWait', faction: p.faction, party: p.id, from: p.at, to: p.goal, why, n: p.hh })
  }
  if (route === null || route.edge === '') return
  startMarch(r, p, route.edge)
}

function startMarch(r: Realm, p: Party, edge: string): void {
  const m = partyMoves(r, p.faction, p.at).find((x) => x.edge === edge)
  if (m === undefined) return
  p.march = { from: p.at, to: m.to, edge, left: m.seasons }
  delete p.stuck // 떠났다 — 다음 고을에서 또 막히면 새로 알린다
}

/** 꾸리기 — 고을의 백성을 떼어 개척단을 세운다. 길을 함께 골랐으면 바로 떠난다 */
export function formParty(r: Realm, o: Extract<Order, { kind: 'party' }>, lines: ReportLine[]): void {
  if (r.factions[o.faction] === undefined) return
  // 갈 곳이 주인 없는 철광·포구면 편입 값까지 떠날 때 치른다 — 닿은 뒤 값이 모자라 말없이 서 있던 일 (형 11-05: "감포로 보낸 개척단이 영원히 도착을 안 해서 개척단을 못 보낸다")
  const target = o.edge !== undefined ? partyMoves(r, o.faction, o.node).find((m) => m.edge === o.edge)?.to : o.goal
  const site = target !== undefined && freeSite(r.nodes[target])
  const n = partySize(r, o.faction, o.node, site)
  if (n <= 0) return
  const c = partyCost(r, o.faction, n, site)
  const node = r.nodes[o.node]!
  node.hh -= n
  const st = stockOf(r, o.faction)
  st.grain -= c.grain
  st.wood = goodOf(st, 'wood') - c.wood
  const ps = (r.parties ??= {})
  let id = `party-${r.season}-${o.node}`
  for (let k = 2; ps[id] !== undefined; k++) id = `party-${r.season}-${o.node}-${k}`
  const p: Party = { id, faction: o.faction, home: o.node, at: o.node, hh: n, march: null, ...(site ? { paid: target } : {}) }
  ps[id] = p
  lines.push({ kind: 'party', faction: o.faction, party: id, node: o.node, n })
  // 채비 — 꾸린 뒤 partyPrepTurns 턴은 도읍에 서 있다가 떠난다 (형 11-03: "개척단을 꾸리는 데 비용이 매우 많이 들고" · 문명의 개척자 생산 턴).
  // 갈 곳은 지금 정해 두고, 다 되면 저절로 간다. 채비가 없으면 예전처럼 바로 떠난다
  const prep = Math.max(0, Math.round(P.realm.partyPrepTurns))
  if (prep > 0) p.readyAt = r.season + prep
  if (o.edge !== undefined) {
    const to = partyMoves(r, o.faction, o.node).find((m) => m.edge === o.edge)?.to
    if (prep === 0) startMarch(r, p, o.edge)
    else if (to !== undefined) p.goal = to
  } else if (o.goal !== undefined) { p.goal = o.goal; if (prep === 0) goOn(r, p, lines) }
}

/** 개척단이 지금 선 곳에 눌러앉을 수 있나 — 멈춰 선 채로 우리 고을(빈땅·소도 아닌)에 있다 */
export function joinable(r: Realm, p: Party): boolean {
  const n = r.nodes[p.at]
  return p.march === null && n !== undefined && n.owner === p.faction && n.kind !== 'wild' && n.kind !== 'sodo'
}

/** 이주 — 개척단의 가구가 선 고을의 백성이 된다. 품을 넘으면 붐빔이 이웃으로 넘친다(autoFlows) */
export function joinParty(r: Realm, o: Extract<Order, { kind: 'partyJoin' }>, lines: ReportLine[]): void {
  const p = r.parties?.[o.party]
  if (p === undefined || !joinable(r, p)) return
  r.nodes[p.at]!.hh += p.hh
  delete r.parties![o.party]
  lines.push({ kind: 'migrate', faction: p.faction, from: p.home, to: p.at, n: p.hh, walk: true })
}

/** 개척단을 길 하나로 보낸다 — 멈춰 선 개척단만 */
export function moveParty(r: Realm, o: Extract<Order, { kind: 'partyGo' }>): void {
  const p = r.parties?.[o.party]
  if (p === undefined || p.march !== null) return
  if (p.readyAt !== undefined && r.season < p.readyAt) { const to = partyMoves(r, p.faction, p.at).find((m) => m.edge === o.edge)?.to; if (to !== undefined) p.goal = to; return } // 채비 중엔 갈 곳만 바꾼다
  delete p.goal // 손으로 길을 고르면 저절로 가기는 멈춘다
  startMarch(r, p, o.edge)
}

/**
 * 계절마다 — 길 위의 개척단이 한 계절 간다. 빈땅에 닿으면 마을이 서고, 적 군대 곁이면 흩어진다.
 * 같은 계절 같은 빈땅에 둘이 닿으면 **우리(플레이어) 개척단이 먼저** 자리 잡는다 — 남은 나라끼리는 개척단 id 차례 (결정론 A1).
 * 가는 사이 남이 먼저 일궜으면 흩어지지 않고 떠나온 곳으로 돌아와 멈춰 선다 (가구는 그대로 · 형 10-25: "내가 우선순위 있는 거 아님? · 이동 중에 적이 먼저 개척하면?")
 */
export function stepParties(r: Realm, lines: ReportLine[]): void {
  const ps = r.parties
  if (ps === undefined) return
  const order = Object.keys(ps).sort((a, b) => Number(ps[b]!.faction === r.player) - Number(ps[a]!.faction === r.player) || (a < b ? -1 : a > b ? 1 : 0))
  for (const id of order) {
    const p = ps[id]!
    if (p.march === null && p.readyAt !== undefined && r.season < p.readyAt && !hostileHere(r, p.faction, p.at)) continue // 아직 채비 중 (적이 도읍에 들면 흩어진다)
    let from: string | null = null
    if (p.march !== null) {
      p.march.left -= 1
      if (p.march.left > 0) continue
      from = p.march.from
      p.at = p.march.to
      p.march = null
    }
    const owner = r.nodes[p.at]?.owner ?? null
    // 남이 먼저 일군 땅 — 적 군대가 없으면 떠나온 곳으로 돌아간다 (그곳도 남의 땅이 됐거나 적이 있으면 흩어진다)
    if (!hostileHere(r, p.faction, p.at) && owner !== null && owner !== p.faction && from !== null) {
      const back = r.nodes[from]
      if (back !== undefined && (back.owner === null || back.owner === p.faction) && !hostileHere(r, p.faction, from)) {
        lines.push({ kind: 'partyBack', faction: p.faction, party: id, node: p.at, by: owner, back: from, n: p.hh })
        p.at = from
        continue
      }
    }
    if (hostileHere(r, p.faction, p.at) || (owner !== null && owner !== p.faction)) {
      lines.push({ kind: 'partyLost', faction: p.faction, party: id, node: p.at, n: p.hh })
      delete ps[id]
      continue
    }
    // 주인 없는 철광·포구는 편입 값이 더 든다 — 그곳을 갈 곳으로 꾸린 개척단은 떠날 때 이미 치렀다(paid).
    // 안 치르고 닿았으면(길을 바꿔 왔거나 옛 판) 있는 만큼 치르고 선다 · 모자라 말없이 서 있던 일은 없앤다 (형 11-05: "감포 개척단이 영원히 도착을 안 해")
    const site = freeSite(r.nodes[p.at])
    const extra = site && p.paid !== p.at ? ((a, b) => ({ grain: a.grain - b.grain, wood: a.wood - b.wood }))(foundCost(r, p.faction, true), foundCost(r, p.faction)) : { grain: 0, wood: 0 }
    if (foundable(r, p.faction, p.at) && (p.goal === undefined || p.goal === p.at)) { // 갈 곳이 따로 있으면 거쳐 가는 우리 마을엔 눌러앉지 않는다
      const s = stockOf(r, p.faction)
      s.grain -= Math.min(extra.grain, Math.max(0, s.grain))
      s.wood = goodOf(s, 'wood') - Math.min(extra.wood, Math.max(0, goodOf(s, 'wood')))
      const n = r.nodes[p.at]!
      const lived = owner === p.faction && n.hh > 0 // 이미 우리 백성이 사는 마을 — 새로 선 것이 아니라 옮겨 온 것이다 (joinParty 와 같은 줄)
      n.hh += p.hh
      if (n.owner === null) n.foundedBy = p.faction // 새로 연 마을 — 새내기 유예가 묻는다 (grace.freshSpared)
      n.owner = p.faction
      n.takenAt = r.season
      lines.push(lived ? { kind: 'migrate', faction: p.faction, from: p.home, to: p.at, n: p.hh, walk: true } : { kind: 'settle', faction: p.faction, from: p.home, to: p.at, n: p.hh })
      delete ps[id]
      continue
    }
    goOn(r, p, lines) // 우리 고을에 닿았거나 서 있으면 — 갈 빈땅이 있으면 다음 길로
  }
}

/** 마을이 서기까지 — months 는 「다음 달」을 누르는 횟수 (prose.arriveWhen 의 k) · wait 는 철에 막혀 기다리는 달이 끼면 그 까닭 */
export interface PartyEta { readonly months: number; readonly wait?: 'winterPass' | 'summerFord' }

/**
 * 개척단의 마을이 서기까지 몇 달인가 — 지도에 선 개척단은 id 로, 이제 내릴 명령이면 그 명령 그대로 묻는다 (보내기 단추 · 갈 곳 칩 · 지도의 남은 달이 같은 셈).
 * 따로 셈하지 않는다: 베낀 판에서 규칙(formParty · moveParty · stepParties)을 한 달씩 돌려 본다. 그래서 채비 · 가는 달 · 겨울 고개와 장마 나루 앞에서
 * 기다리는 달이 다 든다 (비평 12-27: 가는 달만 세어 「2달」이라던 개척단이 아홉 달 만에 마을을 열었다).
 * 남의 땅과 군대는 지금 그대로라고 본다. 갈 곳이 없거나 그대로면 못 닿는 곳은 null
 */
export function partyEta(r: Realm, what: string | Extract<Order, { kind: 'party' | 'partyGo' }>): PartyEta | null {
  const q: Realm = { ...r, nodes: structuredClone(r.nodes), stock: structuredClone(r.stock), parties: structuredClone(r.parties ?? {}) }
  let id = typeof what === 'string' ? what : what.kind === 'partyGo' ? what.party : ''
  if (typeof what !== 'string') {
    const made: ReportLine[] = []
    if (what.kind === 'partyGo') moveParty(q, what)
    else formParty(q, what, made)
    for (const l of made) if (l.kind === 'party') id = l.party
  }
  if (q.parties![id] === undefined) return null
  let wait: PartyEta['wait']
  for (let months = 1; months <= P.realm.partyEtaMax; months++) {
    const lines: ReportLine[] = []
    stepParties(q, lines)
    const p = q.parties![id]
    if (p === undefined) return lines.some((l) => l.kind === 'partyLost' && l.party === id) ? null : { months, ...(wait !== undefined ? { wait } : {}) }
    if (p.march === null && !(p.readyAt !== undefined && q.season < p.readyAt)) {
      // 채비가 끝났는데 서 있다 — 철이 풀리면 떠난다. 군대가 막았거나 길이 끊겼으면 언제 열릴지 아무도 모른다 (까닭은 방금 goOn 이 적었다)
      if (p.goal === undefined || p.stuck === 'foe' || p.stuck === 'cut') return null
      wait ??= p.stuck
    }
    q.season += 1
  }
  return null
}

/** 지금 지도에 선 개척단 — id 순서 */
export function partiesOf(r: Realm, faction: string): Party[] {
  return Object.values(r.parties ?? {}).filter((p) => p.faction === faction).sort((a, b) => (a.id < b.id ? -1 : 1))
}

