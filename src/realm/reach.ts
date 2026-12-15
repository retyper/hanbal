/**
 * 나라 카드의 지름길 (형 12-15 「승리가 처음부터 보이게」 · civ-rim/30 가8) — 우리 땅에서 가장 가까운 철광 · 포구 · 소도까지 몇 걸음인가.
 * 걸음은 길(edge) 수로 잰다. 이미 쥐었으면 0. 길이 닿지 않으면 null. 판의 값만 읽는다 (A1).
 */
import type { Realm, RNode } from './types.ts'

export interface Reach { readonly iron: number | null; readonly port: number | null; readonly sodo: number | null }

export function reachOf(r: Realm, f: string): Reach {
  const steps = new Map<string, number>()
  let front = Object.values(r.nodes).filter((n) => n.owner === f).map((n) => n.id).sort()
  for (const id of front) steps.set(id, 0)
  const edges = Object.values(r.edges)
  for (let k = 1; front.length > 0; k++) {
    const next: string[] = []
    for (const e of edges) for (const [a, b] of [[e.a, e.b], [e.b, e.a]] as const) if (steps.get(a) === k - 1 && !steps.has(b)) { steps.set(b, k); next.push(b) }
    front = next
  }
  const near = (ok: (n: RNode) => boolean): number | null => {
    let best: number | null = null
    for (const n of Object.values(r.nodes)) { const s = steps.get(n.id); if (s !== undefined && ok(n) && (best === null || s < best)) best = s }
    return best
  }
  return { iron: near((n) => n.kind === 'ironMine'), port: near((n) => n.kind === 'port'), sodo: near((n) => n.kind === 'sodo') }
}
