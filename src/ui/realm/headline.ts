/**
 * 소식판의 머리 소식 — 그 달 땅에 일어난 가장 큰 일을 맨 위 큰 칸에 세우는 차례 (비평 12-27).
 * 도읍을 빼앗은 달에 큰 칸은 떠돌이와 개척 이야기였고, 함락은 작은 칸이 확인 단추에 반쯤 가렸다.
 *
 * 차례: 무너진 나라 → 도읍의 바뀜 → 고을의 바뀜.
 * 같은 갈래에서는 이번 달 우리가 그 땅을 쥔 나라가 먼저, 땅은 잃은 것이 얻은 것보다 먼저, 그다음은 받은 차례 그대로.
 * 판을 읽기만 한다 (절대 규칙 2).
 */
import type { Realm } from '../../realm/types.ts'

/** 이번 달 주인이 바뀐 우리 땅 — won 이면 other 에게서 얻었고, 아니면 other 가 쥐었다 (app.landChanges) */
export interface LandChange { readonly key: string; readonly node: string; readonly won: boolean; readonly other: string | null }
export type Headline = { readonly kind: 'fell'; readonly nation: string } | { readonly kind: 'land'; readonly land: LandChange }

/** 도읍 땅인가 — 어느 나라든 도읍으로 삼은 고을 (빼앗겨 이름이 「옛터」가 돼도) */
export const isCapital = (r: Realm, node: string): boolean => Object.values(r.factions).some((f) => f.capital === node) || r.nodes[node]?.kind === 'capital'

/** 그 나라의 땅을 이번 달 우리가 쥐었나 — 무너진 나라의 도읍을 예전에 쥐었어도 마지막 고을은 남이 쥐었을 수 있다 */
export const tookFrom = (land: readonly LandChange[], nation: string): boolean => land.some((x) => x.won && x.other === nation)

/** 머리에 세울 차례 — 첫째가 큰 칸이다. `fell` 은 이번 달 무너진 나라(app.fallen), `land` 는 우리 땅의 바뀜 */
export function headlines(r: Realm, fell: readonly string[], land: readonly LandChange[]): Headline[] {
  const other = (f: string): number => (tookFrom(land, f) ? 0 : 1)
  const rank = (x: LandChange): number => (isCapital(r, x.node) ? 0 : 2) + (x.won ? 1 : 0)
  return [
    ...[...fell].sort((a, b) => other(a) - other(b)).map((nation): Headline => ({ kind: 'fell', nation })),
    ...[...land].sort((a, b) => rank(a) - rank(b)).map((x): Headline => ({ kind: 'land', land: x })),
  ]
}
