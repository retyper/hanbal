/**
 * 지도 국경을 손으로 그린 선처럼 — 구운 고을 구역(realm/data/zones)의 곧은 변을 나라 땅 둘레의 고리로 잇고, 둥글게 편다
 * (아트 검토 12-01: 「수채 지도 위에 굵은 파란 직선 다각형」 · MEGAHIT-PLAN ③).
 *
 *  - 나라마다: 그 나라의 본 구역 가운데 한쪽만 그 나라인 변 = 땅 둘레. 끝점끼리 이어 닫힌 고리로 만든다.
 *  - 긴 변은 잘게 나눠 아주 조금 굽힌다(변 두 끝으로만 정하는 결 — 이웃 나라의 고리도 같은 변을 같은 꼴로 굽힌다).
 *  - 그다음 Chaikin 모서리 깎기 두 번. 땅 칠·안쪽 띠·선이 모두 이 고리 하나를 쓴다 (칠과 선이 어긋나지 않는다).
 *  - 변마다 꼬리표(예: 적과 맞닿은 변)를 붙여 두면 편 뒤에도 그 토막만 따로 꺼낼 수 있다 (흐르는 붉은 점선).
 * 고리가 닫히지 않는 나라(구운 구역의 드문 틈)는 null — 부르는 쪽이 옛 곧은 모양을 그대로 쓴다.
 * 순수 함수 · DOM 없음 (tests/realm/mapsmooth.test.ts). 판을 읽기만 한다.
 */

export type XY = readonly [number, number]

/** SVG 패스 글(M · L · Z 만)을 토막으로 */
export function parsePoly(d: string): Array<{ pts: XY[]; closed: boolean }> {
  const out: Array<{ pts: XY[]; closed: boolean }> = []
  let cur: { pts: XY[]; closed: boolean } | null = null
  const re = /([MLZmlz])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/g
  const nums: number[] = []
  const flush = (): void => {
    if (cur === null) return
    for (let i = 0; i + 1 < nums.length; i += 2) {
      const point: XY = [nums[i]!, nums[i + 1]!]
      const last = cur.pts.at(-1)
      if (last === undefined || last[0] !== point[0] || last[1] !== point[1]) cur.pts.push(point)
    }
    nums.length = 0
  }
  for (const m of d.matchAll(re)) {
    if (m[1] !== undefined) {
      const c = m[1].toUpperCase()
      flush()
      if (c === 'M') { cur = { pts: [], closed: false }; out.push(cur) }
      else if (c === 'Z' && cur !== null) cur.closed = true
    } else nums.push(Number(m[2]))
  }
  flush()
  return out.filter((p) => p.pts.length >= 2)
}

/** 끝이 같은 점인지 — 구운 좌표는 소수 한 자리 */
const keyOf = (p: XY): string => `${p[0].toFixed(1)},${p[1].toFixed(1)}`

/** 꼬리표 달린 점 줄 — lab[i] 는 점 i → i+1 토막의 꼬리표 (닫힌 고리면 마지막 → 처음 토막까지 n 개) */
export interface Run { pts: XY[]; lab: number[]; closed: boolean }

/** 변(꼬리표 달린 꺾은선)들을 끝점으로 이어 고리·줄로 — 갈래가 셋 이상인 점에서는 아무 쪽으로나 잇는다 */
export function chainEdges(edges: ReadonlyArray<{ pts: readonly XY[]; lab: number }>): Run[] {
  const at = new Map<string, number[]>()
  const ends = edges.map((e) => [keyOf(e.pts[0]!), keyOf(e.pts[e.pts.length - 1]!)] as const)
  edges.forEach((_, i) => { for (const k of new Set(ends[i]!)) at.set(k, [...(at.get(k) ?? []), i]) })
  const used = new Array<boolean>(edges.length).fill(false)
  const take = (k: string): number | undefined => {
    const i = (at.get(k) ?? []).find((j) => !used[j])
    if (i !== undefined) used[i] = true
    return i
  }
  const runs: Run[] = []
  for (let s = 0; s < edges.length; s++) {
    if (used[s]) continue
    used[s] = true
    const pts: XY[] = [...edges[s]!.pts]
    const lab: number[] = new Array<number>(pts.length - 1).fill(edges[s]!.lab)
    const shut = (): boolean => pts.length > 2 && keyOf(pts[0]!) === keyOf(pts[pts.length - 1]!)
    // 꼬리 쪽으로 잇는다
    while (!shut()) {
      const k = keyOf(pts[pts.length - 1]!)
      const i = take(k)
      if (i === undefined) break
      const e = edges[i]!
      const p = ends[i]![0] === k ? e.pts : [...e.pts].reverse()
      pts.push(...p.slice(1))
      for (let j = 1; j < p.length; j++) lab.push(e.lab)
    }
    // 안 닫혔으면 머리 쪽으로도
    while (!shut()) {
      const k = keyOf(pts[0]!)
      const i = take(k)
      if (i === undefined) break
      const e = edges[i]!
      const p = ends[i]![1] === k ? e.pts : [...e.pts].reverse()
      pts.unshift(...p.slice(0, -1))
      for (let j = 1; j < p.length; j++) lab.unshift(e.lab)
    }
    const closed = shut()
    if (closed) pts.pop() // 처음과 같은 끝점 — 고리는 n 점 n 토막
    runs.push({ pts, lab, closed })
  }
  return runs
}
/** 짧은 해시 — 0~1 (변 두 끝의 자리로만 정해진다 · 결정론) */
function h01(a: XY, b: XY): number {
  let h = 2166136261
  const s = `${a[0].toFixed(1)},${a[1].toFixed(1)}|${b[0].toFixed(1)},${b[1].toFixed(1)}`
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967296
}

/**
 * 긴 토막을 seg 길이쯤으로 나눠 수직으로 살짝 굽힌다 — 굽는 쪽·크기는 두 끝 자리로만 정해져(두 끝을 정렬해서) 이웃 나라 고리의 같은 변도 똑같이 굽는다
 */
export function wobble(run: Run, seg: number, amp: number): Run {
  if (amp <= 0 || seg <= 0) return run
  const n = run.pts.length
  const pts: XY[] = []
  const lab: number[] = []
  const last = run.closed ? n : n - 1
  for (let i = 0; i < last; i++) {
    const a = run.pts[i]!
    const b = run.pts[(i + 1) % n]!
    pts.push(a)
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const k = Math.floor(len / seg)
    if (k >= 1) {
      // 두 끝을 정렬한 방향으로 — 거꾸로 걸어도 같은 점이 나온다
      const swap = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])
      const [p, q] = swap ? [b, a] : [a, b]
      const r = h01(p, q)
      const sgn = r < 0.5 ? -1 : 1
      const mag = amp * (0.55 + 0.45 * ((r * 7.13) % 1))
      const nx = -(q[1] - p[1]) / len
      const ny = (q[0] - p[0]) / len
      const m = k + 1
      for (let j = 1; j < m; j++) {
        // u 는 a→b 차례(점을 넣는 순서) · t 는 정렬한 p→q 위의 자리(굽는 꼴) — 거꾸로 걸어도 같은 점
        const u = j / m
        const t = swap ? 1 - u : u
        // 첫째 결 + 작은 둘째 결 — 두 끝은 0
        const off = sgn * mag * Math.sin(Math.PI * t) * (1 + 0.35 * Math.sin(2 * Math.PI * t + r * 6.28))
        pts.push([a[0] + (b[0] - a[0]) * u + nx * off, a[1] + (b[1] - a[1]) * u + ny * off])
      }
      for (let j = 0; j < m; j++) lab.push(run.lab[i]!)
    } else lab.push(run.lab[i]!)
  }
  if (!run.closed) pts.push(run.pts[n - 1]!)
  return { pts, lab, closed: run.closed }
}

/** Chaikin 모서리 깎기 한 번 — 열린 줄은 두 끝을 지킨다. 새 토막의 꼬리표는 그 토막이 나온 옛 토막의 것(모서리 토막은 두 쪽이 같을 때만 그 꼬리표, 아니면 0) */
export function chaikin(run: Run): Run {
  const n = run.pts.length
  if (n < 3) return run
  const pts: XY[] = []
  const lab: number[] = []
  const segs = run.closed ? n : n - 1
  if (!run.closed) pts.push(run.pts[0]!)
  for (let i = 0; i < segs; i++) {
    const a = run.pts[i]!
    const b = run.pts[(i + 1) % n]!
    const q: XY = [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]
    const r: XY = [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]
    const L = run.lab[i]!
    // 열린 줄의 첫 토막은 끝점 → q 토막도 이 꼬리표
    if (!run.closed && i === 0) lab.push(L)
    pts.push(q, r)
    lab.push(L) // q → r
    const hasNext = run.closed || i < segs - 1
    if (hasNext) { const L2 = run.lab[(i + 1) % segs]!; lab.push(L === L2 ? L : 0) } // r → 다음 q (모서리)
  }
  if (!run.closed) { pts.push(run.pts[n - 1]!); lab.push(run.lab[segs - 1]!) }
  // 열린 줄: 토막 수 = 점 수 - 1 이 되게 마지막 하나를 뺀다(끝점 앞 r→끝 토막은 위에서 넣었다)
  if (!run.closed) lab.length = pts.length - 1
  return { pts, lab, closed: run.closed }
}

const f1 = (v: number): string => v.toFixed(1)

/** 점 줄을 SVG 패스 글로 */
export function runPath(run: Run): string {
  if (run.pts.length < 2) return ''
  let s = `M${f1(run.pts[0]![0])} ${f1(run.pts[0]![1])}`
  for (let i = 1; i < run.pts.length; i++) s += `L${f1(run.pts[i]![0])} ${f1(run.pts[i]![1])}`
  return run.closed ? `${s}Z` : s
}

/** 꼬리표가 lab 인 토막만 이은 열린 줄들의 패스 글 */
export function labelledPath(run: Run, want: number): string {
  let s = ''
  let open = false
  const n = run.pts.length
  const segs = run.closed ? n : n - 1
  for (let i = 0; i < segs; i++) {
    const a = run.pts[i]!
    const b = run.pts[(i + 1) % n]!
    if (run.lab[i] === want) {
      if (!open) { s += `M${f1(a[0])} ${f1(a[1])}`; open = true }
      s += `L${f1(b[0])} ${f1(b[1])}`
    } else open = false
  }
  return s
}

export interface SmoothArea {
  /** 닫힌 고리들 — 칠·잘라 내기(evenodd)·둘레 선 모두 이것 */
  readonly ring: string
  /** 꼬리표마다 그 토막만 (꼬리표 0 은 없다) */
  readonly parts: ReadonlyMap<number, string>
}

/**
 * 한 나라 땅 둘레를 편다 — edges 는 그 나라 땅과 바깥(다른 주인 · 바다 · 안 본 곳) 사이의 변들(꼬리표 달림).
 * 고리가 하나라도 안 닫히면 null (부르는 쪽이 곧은 옛 모양으로)
 */
export function smoothArea(edges: ReadonlyArray<{ d: string; lab: number }>, opt: { seg: number; amp: number; passes: number }): SmoothArea | null {
  const segs: Array<{ pts: readonly XY[]; lab: number }> = []
  for (const e of edges) for (const p of parsePoly(e.d)) segs.push({ pts: p.closed ? [...p.pts, p.pts[0]!] : p.pts, lab: e.lab })
  if (segs.length === 0) return null
  const runs = chainEdges(segs)
  if (runs.some((r) => !r.closed)) return null
  let ring = ''
  const parts = new Map<number, string>()
  for (const r0 of runs) {
    let r = wobble(r0, opt.seg, opt.amp)
    for (let i = 0; i < opt.passes; i++) r = chaikin(r)
    ring += runPath(r)
    for (const l of new Set(r.lab)) if (l !== 0) parts.set(l, (parts.get(l) ?? '') + labelledPath(r, l))
  }
  return { ring, parts }
}

/** 꺾은선들을 이어 편다 (같은 나라 고을 사이 점선) — 닫히든 말든 · 나라 둘레와 같은 굽힘 */
export function smoothLines(d: string, opt: { seg: number; amp: number; passes: number }): string {
  const segs = parsePoly(d).map((p) => ({ pts: p.closed ? [...p.pts, p.pts[0]!] : p.pts, lab: 1 }))
  if (segs.length === 0) return ''
  let s = ''
  for (const r0 of chainEdges(segs)) {
    let r = wobble(r0, opt.seg, opt.amp)
    for (let i = 0; i < opt.passes; i++) r = chaikin(r)
    s += runPath(r)
  }
  return s
}
