/**
 * 먼 곳으로 — 군대에 갈 곳(Army.goal)을 두면 닿을 때까지 계절마다 한 걸음씩 저절로 간다
 * (형 10-25: "군대들 먼 곳으로도 이동시킬 수 있어야 하는 거 아님? 매번 옆 고을을 선택해 줘야 하는 게 귀찮어").
 *
 *  - 지나는 고을은 우리 땅 · 친한 나라(화친·동맹) 땅 · 주인 없는 땅만 — 적 땅을 지나며 싸우지 않는다. 소도는 지나지 않는다.
 *  - 마지막 고을은 어디든 — 적 고을이면 거기 닿는 걸음이 곧 출정이다.
 *  - 길은 길 계절이 가장 짧은 것 (막힌 길은 더 걸리는 만큼). 같으면 고을 id 순 — 결정론 (A1).
 *  - 길이 끊기면(지날 땅을 잃었다) 갈 곳을 지운다. 그 계절에 이 군대에 다른 명령이 있으면 그 명령이 먼저다.
 */
import { friendly, relationOf } from './diplomacy.ts'
import { blockedWhy } from './calendar.ts'
import { heldBy, marchTurns, otherEnd, packMonths, scoutSeesNode } from './season.ts'
import { P } from '../tune/params.ts'
import type { Order, Realm, ReportLine } from './types.ts'

/** 닿을 수 있는 곳마다 — 걸리는 계절 · 첫 걸음의 길 · 걸음 수 */
export interface Reach {
  readonly seasons: number
  readonly edge: string
  readonly hops: number
}

/** `from` 에서 갈 수 있는 모든 고을 (from 자신은 빼고) */
export function goalReach(r: Realm, faction: string, from: string): Map<string, Reach> {
  const through = (id: string): boolean => {
    const n = r.nodes[id]
    if (n === undefined || n.kind === 'sodo') return false
    return n.owner === null || n.owner === faction || friendly(r, faction, n.owner)
  }
  const adj = new Map<string, Array<{ to: string; edge: string; w: number }>>()
  for (const e of Object.values(r.edges)) {
    const w = marchTurns(r, e) + (blockedWhy(e, r) !== null ? P.realm.hardExtra : 0)
    ;(adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push({ to: e.b, edge: e.id, w })
    ;(adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push({ to: e.a, edge: e.id, w })
  }
  for (const xs of adj.values()) xs.sort((x, y) => (x.to < y.to ? -1 : x.to > y.to ? 1 : x.edge < y.edge ? -1 : 1))
  // 지나갈 수 있는 땅 위의 가장 짧은 길 (다익스트라 — 고을 수가 작아 줄 세우기로 충분하다)
  const best = new Map<string, Reach>()
  /** 가장 짧은 길로 그 고을에 닿는 마지막 걸음 — [앞 고을, 길] (이어 걷기 셈에 길 전체가 든다) */
  const prev = new Map<string, readonly [string, string]>()
  const done = new Set<string>([from])
  const open: Array<{ id: string; r: Reach }> = []
  const relax = (at: string, base: Reach | null): void => {
    for (const x of adj.get(at) ?? []) {
      if (x.to === from) continue
      const cand: Reach = { seasons: (base?.seasons ?? 0) + x.w, edge: base?.edge ?? x.edge, hops: (base?.hops ?? 0) + 1 }
      const old = best.get(x.to)
      if (old !== undefined && (old.seasons < cand.seasons || (old.seasons === cand.seasons && old.hops <= cand.hops))) continue
      best.set(x.to, cand)
      prev.set(x.to, [at, x.edge])
      // 끝 고을은 어디든 되지만, 그 너머로는 지나갈 수 있는 땅만 이어 간다
      if (through(x.to) && !done.has(x.to)) open.push({ id: x.to, r: cand })
    }
  }
  relax(from, null)
  while (open.length > 0) {
    open.sort((x, y) => x.r.seasons - y.r.seasons || x.r.hops - y.r.hops || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
    const cur = open.shift()!
    if (done.has(cur.id) || best.get(cur.id) !== cur.r) continue
    done.add(cur.id)
    relax(cur.id, cur.r)
  }
  // 달 수는 길 전체로 — 짧은 길은 한 달 안에 이어 걷는다 (season.packMonths · 판정의 이어 걷기와 같은 셈 · 형 11-05)
  const out = new Map<string, Reach>()
  for (const [id, b] of best) {
    const eds = []
    for (let at = id, i = 0; at !== from && i < 64; i++) { const p = prev.get(at); if (p === undefined) break; const e = r.edges[p[1]]; if (e !== undefined) eds.unshift(e); at = p[0] }
    out.set(id, { ...b, seasons: Math.max(1, packMonths(r, eds) + eds.filter((e) => blockedWhy(e, r) !== null).length * P.realm.hardExtra) })
  }
  return out
}

/** 갈 곳까지의 걸음들 — [떠나는 고을, 닿는 고을] (지도에 길 전체를 화살로) · 닿지 못하면 빈 줄 */
export function goalRoute(r: Realm, faction: string, from: string, goal: string): Array<readonly [string, string, string]> {
  const out: Array<readonly [string, string, string]> = []
  let at = from
  for (let i = 0; i < Object.keys(r.nodes).length && at !== goal; i++) {
    const step = goalReach(r, faction, at).get(goal)
    const e = step !== undefined ? r.edges[step.edge] : undefined
    if (e === undefined) return []
    const to = e.a === at ? e.b : e.a
    out.push([at, to, e.id])
    at = to
  }
  return at === goal ? out : []
}

/** 이 계절 군대에 걸린 플레이어의 명령이 있나 — 있으면 저절로 가는 걸음은 쉰다 */
function ordered(orders: readonly Order[], army: string): boolean {
  return orders.some((o) =>
    ((o.kind === 'march' || o.kind === 'assault' || o.kind === 'split' || o.kind === 'disband') && o.army === army)
    || (o.kind === 'merge' && (o.army === army || o.into === army)))
}

/**
 * 계절 처음 — 갈 곳 명령을 싣고(goal), 갈 곳이 있는 군대의 이번 걸음을 명령으로 낸다.
 * 갈 곳 없이 직접 보낸 군대는 갈 곳을 지운다(마음을 바꿨다). 닿았거나 길이 끊긴 군대도 지운다.
 * 가는 사이 갈 곳이 싸우지 않는 다른 나라 땅이 됐으면 걸음을 멈추고 알린다 — 걸음마다 새 명령이라 말없이 그 나라를 치게 됐다 (비평 12-26 #10).
 * 다음 걸음의 빈 땅에 싸우지 않는 사이의 군대가 선 것이 보여도 멈추고 알린다 (season.heldBy · 비평 12-27).
 */
export function goalSteps(r: Realm, orders: readonly Order[], lines?: ReportLine[]): Order[] {
  const drop = (a: { goal?: string; goalAim?: string | null; rally?: true }): void => { delete a.goal; delete a.goalAim; delete a.rally }
  const set = new Set<string>()
  for (const o of orders) {
    if (o.kind !== 'goal') continue
    const a = r.armies[o.army]
    if (a === undefined) continue
    set.add(a.id)
    if (o.node === null || o.node === a.at || r.nodes[o.node] === undefined) drop(a)
    else { a.goalAim = r.nodes[o.node]!.owner; a.goal = o.node; if (o.rally === true) a.rally = true; else delete a.rally }
  }
  const out: Order[] = []
  for (const a of Object.values(r.armies).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    if (a.goal === undefined) { delete a.rally; delete a.goalAim; continue }
    if (a.goal === a.at) { drop(a); continue }
    if (ordered(orders, a.id)) {
      // 이번 계절 직접 보냈다 — 갈 곳 명령을 같이 냈으면(첫 걸음) 그대로, 아니면 마음을 바꾼 것
      if (!set.has(a.id)) drop(a)
      continue
    }
    if (a.march !== null) continue
    const now = r.nodes[a.goal]?.owner ?? null
    if (a.goalAim !== undefined && now !== null && now !== a.goalAim && now !== a.faction && relationOf(r, a.faction, now).state !== 'war') {
      lines?.push({ kind: 'recall', faction: a.faction, army: a.id, node: a.goal, owner: now, why: 'halt' })
      drop(a)
      continue
    }
    const step = goalReach(r, a.faction, a.at).get(a.goal)
    if (step === undefined) { drop(a); continue }
    const next = otherEnd(r.edges[step.edge]!, a.at)
    const held = next !== null && scoutSeesNode(r, a.faction, next) ? heldBy(r, next, a.faction) : null
    if (held !== null && now !== held) {
      lines?.push({ kind: 'recall', faction: a.faction, army: a.id, node: next!, owner: held, why: 'held' })
      drop(a)
      continue
    }
    out.push({ kind: 'march', army: a.id, edge: step.edge, ambush: false })
  }
  return out
}

/**
 * 이번 달 갈 곳을 따라 정말 떠날 걸음들 — 판은 바꾸지 않고 미리 본다 (화면이 「함께 싸운다」고 부를 군대).
 * 길만 보고 셌더니 갈 곳이 싸우지 않는 나라 땅이 돼 멈춰 설 군대까지 함께 간다고 했다 (비평 12-27). `orders` 는 이번 달 명령 — 나누거나 합친 군대도 쉰다
 */
export function goalAhead(r: Realm, orders: readonly Order[]): { readonly army: string; readonly edge: string }[] {
  const armies = Object.fromEntries(Object.entries(r.armies).map(([id, a]) => [id, { ...a }])) // goalSteps 는 멈춘 군대의 갈 곳을 지운다
  return goalSteps({ ...r, armies }, orders).flatMap((o) => (o.kind === 'march' ? [{ army: o.army, edge: o.edge }] : []))
}
