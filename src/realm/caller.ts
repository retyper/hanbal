/**
 * 첫 손님 (형 12-25) — 자유 판에서 가장 가까운 이웃 나라가 별동대를 우리 쪽으로 보낸다.
 *
 * 자유 판은 나라마다 도읍 하나로 시작하고 사이가 빈 땅 네댓 길이라, 유예를 줄여도 세 해 동안 아무도 오지 않았다
 * (봇 24판 × 36달: 유예 8 · 4 · 3 · 2 계절 모두 쳐들어온 적 0). 그래서 유예와 함께 「누가 온다」를 둔다.
 * 본대는 제 도읍을 지키고 aiCallerShare 만큼만 떠난다. 우리 땅 바로 앞까지만 걷고, 칠지 말지는 다른 군대와 똑같이 정한다 (ai.moves · poised · 예고 warn.ts).
 */
import { P } from '../tune/params.ts'
import { wholeCrew, type UnitKind } from './battle.ts'
import { blockedWhy, seasonIdx } from './calendar.ts'
import { friendly } from './diplomacy.ts'
import { freeBoard } from './grace.ts'
import { beatenResting } from './rout.ts'
import { heldBy, newArmyId, otherEnd } from './season.ts'
import type { Order, REdge, Realm } from './types.ts'

/** 우리 도읍에서 빈 땅과 우리 땅만 밟아 닿는 자리마다 [우리 쪽으로 한 걸음의 길 · 몇 길] */
function roadsHome(r: Realm, faction: string | null): Map<string, { edge: REdge | null; hops: number }> {
  const cap = r.factions[r.player]!.capital
  const edges = Object.values(r.edges).sort((a, b) => (a.id < b.id ? -1 : 1))
  const seen = new Map<string, { edge: REdge | null; hops: number }>([[cap, { edge: null, hops: 0 }]])
  let queue = [cap]
  while (queue.length > 0) {
    const next: string[] = []
    for (const at of queue) {
      const n = r.nodes[at]!
      if (n.owner !== null && n.owner !== r.player && n.owner !== faction) continue // 남의 땅에 닿으면 거기서 멈춘다
      for (const ed of edges) {
        const to = otherEnd(ed, at)
        const t = to === null ? undefined : r.nodes[to]
        if (to === null || t === undefined || seen.has(to) || t.kind === 'sodo' || (t.owner === null && t.kind !== 'wild')) continue
        seen.set(to, { edge: ed, hops: seen.get(at)!.hops + 1 })
        next.push(to)
      }
    }
    queue = next
  }
  return seen
}

/** 이번 달 우리를 찾아올 나라 — 우리 도읍에서 가장 가까운 나라 하나. 때가 아니면 null */
export function callerOf(r: Realm): string | null {
  const s = seasonIdx(r), R = P.realm
  if (!freeBoard(r) || s < R.aiCallerFrom || s >= R.aiCallerUntil || r.nodes[r.factions[r.player]!.capital]?.owner !== r.player) return null
  const roads = roadsHome(r, null)
  const near = Object.values(r.factions)
    .filter((f) => f.id !== r.player && r.nodes[f.capital]?.owner === f.id && roads.has(f.capital))
    .sort((a, b) => roads.get(a.capital)!.hops - roads.get(b.capital)!.hops || (a.id < b.id ? -1 : 1))[0]
  return near === undefined || friendly(r, near.id, r.player) ? null : near.id
}

/** 첫 손님의 이번 달 걸음 — 도읍의 군대에서 별동대를 떼거나, 이미 나선 별동대를 우리 쪽으로 한 길. `busy` 는 이미 다른 명령을 받은 군대 */
export function callerOrders(r: Realm, faction: string, busy: ReadonlySet<string>): Order[] {
  const R = P.realm
  if (beatenResting(r, faction)) return []
  const cap = r.factions[faction]!.capital
  const mine = Object.values(r.armies).filter((a) => a.faction === faction && a.lent === undefined).sort((a, b) => (a.id < b.id ? -1 : 1))
  const roads = roadsHome(r, faction)
  /** 우리 땅 앞까지의 한 걸음 — 다음 자리가 이미 우리 땅이거나 싸우지 않는 군대가 선 빈 땅이면 멈춘다 */
  const step = (at: string): REdge | null => {
    const ed = roads.get(at)?.edge ?? null
    const to = ed === null ? null : otherEnd(ed, at)
    return ed === null || to === null || r.nodes[to]?.owner === r.player || heldBy(r, to, faction) !== null || blockedWhy(ed, r) !== null ? null : ed
  }
  const out = mine.filter((a) => a.march !== null || a.at !== cap)
  const moves: Order[] = out.filter((x) => x.march === null && !busy.has(x.id) && x.strike === undefined && step(x.at) !== null)
    .map((a) => ({ kind: 'march', army: a.id, edge: step(a.at)!.id, ambush: false }))
  // 앞선 별동대가 우리 땅 앞에 닿아 있어야 다음 별동대가 떠난다 — aiCallerBands 까지
  if (out.length >= R.aiCallerBands || out.some((a) => a.march !== null || step(a.at) !== null)) return moves
  const main = mine.find((a) => !busy.has(a.id) && a.strike === undefined)
  const ed = step(cap)
  if (main === undefined || ed === null || mine.length >= R.armyMax - 1) return moves
  const take: Partial<Record<UnitKind, number>> = {}
  let all = 0, went = 0
  for (const [k, v] of Object.entries(main.mix) as Array<[UnitKind, number]>) {
    const n = k === 'catapult' ? wholeCrew(v * R.aiCallerShare) : Math.floor(v * R.aiCallerShare)
    all += v
    if (n > 0) { take[k] = n; went += n }
  }
  if (went < R.splitMin || all - went < R.aiGuardMin) return moves
  const id = newArmyId(r, faction)
  return [...moves, { kind: 'split', army: main.id, id, take, hero: false }, { kind: 'march', army: id, edge: ed.id, ambush: false }]
}
