import type { Pt } from './route-geometry.ts'

/** smoothPath 가 그리는 곡선 위의 점들 — 구간마다 n 등분 (길이 서로·금과 엇갈리는지 잴 때 · roadlayout · tools/realm-tangle.ts) */
export function curvePts(p: readonly Pt[], n = 6): Pt[] {
  if (p.length <= 2) return p.slice()
  const out: Pt[] = [p[0]!]
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)]!
    const p1 = p[i]!
    const p2 = p[i + 1]!
    const p3 = p[Math.min(p.length - 1, i + 2)]!
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const u = 1 - t
      const a = u * u * u
      const b = 3 * u * u * t
      const c = 3 * u * t * t
      const d = t * t * t
      out.push([a * p1[0] + b * c1[0] + c * c2[0] + d * p2[0], a * p1[1] + b * c1[1] + c * c2[1] + d * p2[1]])
    }
  }
  return out
}
