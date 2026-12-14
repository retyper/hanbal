/**
 * 새 장수 띠에서 무기 선분(뿌리→끝)을 화소로 잰다. 궤적(src/duel/weapon-trail.ts)의 밑자료.
 *
 *   node --experimental-strip-types tools/measure-weapon-lines.mjs [--sheet <폴더>]
 *
 * 무기마다 재는 길이 다르다. 화소로 못 잡은 각성 칸 몇은 눈으로 찍은 자리(tools/weapon-line-hand.json · 보기 order/linegrid.py)를 쓴다.
 *  - 칼·단검(타격 칸만)·창날: 몸에서 멀고 길쭉한, 색이 옅은 밝은 덩어리(쇠) → 주축의 두 끝
 *  - 창대: 창날에서 뒤로 물러나며 「가운데만 차고 양옆이 빈」 길이 가장 긴 각
 *  - 채찍: 몸을 열림(opening)으로 지우고 남은 가는 선 → 손에서 끝까지 화소를 밟아 간 길
 *  - 도끼·망치: 타격 칸의 머리를 도려내 돌려 가며 앞 칸에 맞춰 본다 (닮음이 낮으면 못 잼)
 *  - 활: 몸 앞 가는 선의 위아래 끝 → 활줄의 수직이 겨눔 · 손잡이가 놓는 자리
 *  - 방울: 몸에서 가장 먼 끝 둘레의 무게중심
 * 재지 못한 칸은 값 대신 까닭을 적고(`why`) 마지막에 목록으로 찍는다.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { decodePng, encodePng } from './png.mjs'

const root = new URL('../', import.meta.url)
const realm = new URL('public/realm/', root)
const output = new URL('tools/new-cast-weapon-lines.json', root)
const cast = JSON.parse(readFileSync(new URL('omake/new-cast/motions.json', realm), 'utf8'))
const sheetAt = process.argv.indexOf('--sheet')
const sheetDir = sheetAt > 0 ? process.argv[sheetAt + 1] : null

const sheets = new Map()
function cell(frame) {
  let png = sheets.get(frame.source)
  if (!png) sheets.set(frame.source, png = decodePng(new URL(frame.source, realm)))
  const [x0, y0, w, h] = frame.crop
  const px = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) px.set(png.px.subarray(((y0 + y) * png.w + x0) * 4, ((y0 + y) * png.w + x0 + w) * 4), y * w * 4)
  return { w, h, px }
}

const ink = c => Uint8Array.from({ length: c.w * c.h }, (_, i) => c.px[i * 4 + 3] >= 128 ? 1 : 0)
function near(mask, w, h, r, want) {
  // want=1 넓히기 · want=0 깎기 (원판 r)
  const out = new Uint8Array(mask.length), disc = []
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + .5) disc.push([x, y])
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let hit = false
    for (const [dx, dy] of disc) {
      const X = x + dx, Y = y + dy
      const v = X >= 0 && Y >= 0 && X < w && Y < h ? mask[Y * w + X] : 0
      if (v === want) { hit = true; break }
    }
    out[y * w + x] = hit ? want : 1 - want
  }
  return out
}
const open = (mask, w, h, r) => near(near(mask, w, h, r, 0), w, h, r, 1)

function blobs(mask, w, h, gap = 1) {
  const seen = new Uint8Array(mask.length), found = []
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue
    const stack = [start], points = []
    seen[start] = 1
    while (stack.length) {
      const at = stack.pop(), x = at % w, y = (at - x) / w
      points.push([x, y])
      for (let dy = -gap; dy <= gap; dy++) for (let dx = -gap; dx <= gap; dx++) {
        const X = x + dx, Y = y + dy, n = Y * w + X
        if (X >= 0 && Y >= 0 && X < w && Y < h && mask[n] && !seen[n]) { seen[n] = 1; stack.push(n) }
      }
    }
    found.push(points)
  }
  return found
}

function body(c) {
  const A = ink(c), big = blobs(open(A, c.w, c.h, 5), c.w, c.h).sort((a, b) => b.length - a.length)[0]
  let top = Infinity, bottom = 0
  for (const [, y] of big) { top = Math.min(top, y); bottom = Math.max(bottom, y) }
  const tall = bottom - top
  const torso = big.filter(([, y]) => y >= top + tall * .28 && y <= top + tall * .52)
  const x = torso.reduce((n, p) => n + p[0], 0) / torso.length
  const mask = new Uint8Array(A.length)
  for (const [px, py] of big) mask[py * c.w + px] = 1
  return { A, mask, top, bottom, tall, pivot: [x, top + tall * .36] }
}
const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

function axis(points) {
  const n = points.length
  const cx = points.reduce((s, p) => s + p[0], 0) / n, cy = points.reduce((s, p) => s + p[1], 0) / n
  let xx = 0, xy = 0, yy = 0
  for (const [x, y] of points) { xx += (x - cx) ** 2; xy += (x - cx) * (y - cy); yy += (y - cy) ** 2 }
  const angle = Math.atan2(2 * xy, xx - yy) / 2, ux = Math.cos(angle), uy = Math.sin(angle)
  let lo = [Infinity], hi = [-Infinity], left = Infinity, right = -Infinity
  for (const p of points) {
    const s = (p[0] - cx) * ux + (p[1] - cy) * uy, t = (p[1] - cy) * ux - (p[0] - cx) * uy
    if (s < lo[0]) lo = [s, p]
    if (s > hi[0]) hi = [s, p]
    left = Math.min(left, t); right = Math.max(right, t)
  }
  return { ends: [lo[1], hi[1]], length: hi[0] - lo[0], width: right - left + 1, u: [ux, uy] }
}

/** 쇠 = 밝고 색이 옅다. 살·천은 더 따뜻하고, 날은 길쭉하다. */
function metal(c, b, { reach, thick, minLength, sat = .34, bright = 118, minOutside = 0 }) {
  const M = new Uint8Array(b.A.length)
  for (let i = 0; i < M.length; i++) {
    if (!b.A[i]) continue
    const r = c.px[i * 4], g = c.px[i * 4 + 1], l = c.px[i * 4 + 2], hi = Math.max(r, g, l), lo = Math.min(r, g, l)
    if (hi >= bright && (hi - lo) / hi <= sat) M[i] = 1
  }
  let best = null
  for (const points of blobs(M, c.w, c.h)) {
    if (points.length < 8) continue
    const a = axis(points)
    const outside = points.filter(([x, y]) => !b.mask[y * c.w + x]).length / points.length
    if (outside < minOutside || a.length < b.tall * minLength || a.width > b.tall * thick || a.length < a.width * 2) continue
    const [near, far] = away(a.ends[0], b.pivot) < away(a.ends[1], b.pivot) ? a.ends : [a.ends[1], a.ends[0]]
    if (away(far, b.pivot) < b.tall * reach) continue
    // 몸(열린 실루엣) 밖으로 나온 몫이 큰 것 = 들고 있는 날 · 허리띠 장식과 천은 몸 안에 있다
    const score = a.length * (.25 + outside) * away(far, b.pivot)
    if (!best || score > best.score) best = { root: near, tip: far, score, length: a.length, outside }
  }
  return best
}

function shaft(c, b, head) {
  // 날 끝에서 뒤로 — 가운데는 차고 양옆 5px 는 빈 줄이 가장 많은 각
  const solid = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < c.w && y < c.h ? b.A[y * c.w + x] : 0 }
  const guess = Math.atan2(head.root[1] - head.tip[1], head.root[0] - head.tip[0])
  let best = { score: -Infinity }
  for (let d = -42; d <= 42; d += .5) {
    const a = guess + d * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a)
    let score = 0
    for (let s = 3; s < b.tall * .46; s++) {
      const x = head.tip[0] + ux * s, y = head.tip[1] + uy * s
      if (!solid(x, y)) { score -= 1.5; continue }
      score += 1 - .45 * (solid(x - uy * 5, y + ux * 5) + solid(x + uy * 5, y - ux * 5))
    }
    if (score > best.score) best = { score, a }
  }
  const length = b.tall * .62
  return { root: [head.tip[0] + Math.cos(best.a) * length, head.tip[1] + Math.sin(best.a) * length], tip: head.tip, score: best.score / (b.tall * .46) }
}

/** 금빛·물들인 무기(각성)는 쇠 빛으로 못 찾는다 → 모양으로 찾는다: 몸 밖으로 가늘고 곧게 뻗은 것 가운데 끝이 가장 먼 것.
 * 끝에서 몸 쪽으로 「가운데는 차고 양옆은 빈」 줄이 이어지는 만큼이 날(창대)이다. 머리카락·띠는 곧지 않아 점수가 낮다 */
function rod(c, b, contact) {
  const wide = near(b.mask, c.w, c.h, 1, 1), T = new Uint8Array(b.A.length)
  for (let i = 0; i < T.length; i++) T[i] = b.A[i] && !wide[i] ? 1 : 0
  const solid = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < c.w && y < c.h ? b.A[y * c.w + x] : 0 }
  const shoe = y => y > b.bottom - b.tall * .09
  let best = null
  for (const points of blobs(T, c.w, c.h)) {
    if (points.length < b.tall * .2) continue
    const tips = [[1, 0], [.7, .7], [.7, -.7], [0, -1], [-.7, -.7], [-1, 0], [-.7, .7]].map(([ux, uy]) => points.reduce((a, p) => p[0] * ux + p[1] * uy > a[0] * ux + a[1] * uy ? p : a))
    for (const tip of tips) {
      if (shoe(tip[1]) || away(tip, b.pivot) < b.tall * .42 || contact && tip[0] < b.pivot[0] + b.tall * .25) continue
      const guess = Math.atan2(b.pivot[1] - tip[1], b.pivot[0] - tip[0])
      for (let d = -50; d <= 50; d++) {
        const a = guess + d * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a)
        let run = 0, gap = 0, side = 0
        for (let q = 2; q < b.tall * .62 && gap < 3; q++) {
          const x = tip[0] + ux * q, y = tip[1] + uy * q
          if (!solid(x, y)) { gap++; continue }
          const flank = solid(x - uy * 6, y + ux * 6) + solid(x + uy * 6, y - ux * 6)
          if (flank === 2) { gap++; continue }
          gap = 0; side += flank; run = q
        }
        const score = (run - side * .35) * away(tip, b.pivot)
        if (run > b.tall * .2 && side < run * .6 && (!best || score > best.score)) best = { tip, root: [tip[0] + ux * run, tip[1] + uy * run], score }
      }
    }
  }
  return best
}

function lash(c, b) {
  // 채찍: 몸통을 지운 가는 선 가운데 주황빛 · 손(몸 쪽 끝)에서 가장 먼 화소까지
  const wide = near(b.mask, c.w, c.h, 1, 1)
  const L = new Uint8Array(b.A.length)
  for (let i = 0; i < L.length; i++) {
    const r = c.px[i * 4], g = c.px[i * 4 + 1], l = c.px[i * 4 + 2]
    if (c.px[i * 4 + 3] >= 64 && !wide[i] && r > g * 1.18 && g > l * 1.05) L[i] = 1
  }
  const line = blobs(L, c.w, c.h, 2).map(points => ({ points, a: axis(points) }))
    .filter(p => p.a.length > b.tall * .18).sort((p, q) => q.points.length * q.a.length - p.points.length * p.a.length)[0]
  if (!line) return null
  const key = ([x, y]) => y * c.w + x, member = new Set(line.points.map(key))
  const walk = from => {
    const cost = new Map([[key(from), 0]]), back = new Map(), queue = [from]
    let last = from
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i]; last = p
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const q = [p[0] + dx, p[1] + dy], k = key(q)
        if (member.has(k) && !cost.has(k)) { cost.set(k, cost.get(key(p)) + 1); back.set(k, p); queue.push(q) }
      }
    }
    const path = [last]
    while (back.has(key(path.at(-1)))) path.push(back.get(key(path.at(-1))))
    return path.reverse()
  }
  const far = walk(line.points[0]).at(-1)
  const path = walk(far)
  // 두 끝 가운데 몸통에 가까운 쪽이 손
  const gapTo = p => { let m = Infinity; for (let i = 0; i < b.mask.length; i++) if (b.mask[i]) m = Math.min(m, Math.hypot(i % c.w - p[0], Math.floor(i / c.w) - p[1])); return m }
  if (gapTo(path[0]) > gapTo(path.at(-1))) path.reverse()
  const count = 8
  const points = Array.from({ length: count }, (_, i) => path[Math.round((path.length - 1) * i / (count - 1))])
  return { root: points[0], tip: points.at(-1), path: points }
}

function bowRelease(c, b) {
  // 활대는 굵어도 몸통보다 가늘다 · 앞으로 뻗은 덩어리 가운데 맨 앞의 것들 (손이 위아래 활대를 가른다)
  const thin = new Uint8Array(b.A.length)
  for (let i = 0; i < thin.length; i++) thin[i] = b.A[i] && !b.mask[i] && i % c.w > b.pivot[0] + b.tall * .2 ? 1 : 0
  const rise = points => Math.max(...points.map(p => p[1])) - Math.min(...points.map(p => p[1]))
  const parts = blobs(thin, c.w, c.h, 2).filter(p => p.length > 12 && rise(p) > b.tall * .08)
  const front = Math.max(0, ...parts.flat().map(p => p[0]))
  const limbs = parts.filter(p => Math.max(...p.map(q => q[0])) > front - b.tall * .22).flat()
  if (limbs.length < 40) return null
  const top = limbs.reduce((a, p) => p[1] < a[1] ? p : a), low = limbs.reduce((a, p) => p[1] > a[1] ? p : a)
  const chord = away(top, low)
  if (chord < b.tall * .32) return null
  let aim = [(low[1] - top[1]) / chord, -(low[0] - top[0]) / chord]
  if (aim[0] < 0) aim = [-aim[0], -aim[1]]
  // 겨눔 쪽으로 가장 나온 화소 = 활 배 · 걸린 화살촉
  const mid = [(top[0] + low[0]) / 2, (top[1] + low[1]) / 2]
  let tip = null, reach = -Infinity
  for (let i = 0; i < b.A.length; i++) {
    if (!b.A[i]) continue
    const x = i % c.w, y = Math.floor(i / c.w), s = (x - mid[0]) * aim[0] + (y - mid[1]) * aim[1], t = Math.abs((y - mid[1]) * aim[0] - (x - mid[0]) * aim[1])
    if (t < chord * .09 && s > reach) { reach = s; tip = [x, y] }
  }
  return { root: [tip[0] - aim[0] * b.tall * .3, tip[1] - aim[1] * b.tall * .3], tip }
}

function bellPoint(c, b) {
  const wide = near(b.mask, c.w, c.h, 2, 1)
  const off = []
  for (let i = 0; i < b.A.length; i++) if (b.A[i] && !wide[i]) off.push([i % c.w, Math.floor(i / c.w)])
  const tip = off.filter(p => p[1] < b.pivot[1] + b.tall * .2).reduce((a, p) => !a || away(p, b.pivot) > away(a, b.pivot) ? p : a, null)
  if (!tip) return null
  const around = off.filter(p => away(p, tip) < b.tall * .16)
  const at = [0, 1].map(k => around.reduce((n, p) => n + p[k], 0) / around.length)
  return { root: at, tip: at }
}

/** 원판으로 도려낸 무기 조각: 가운데·끝·뿌리를 조각 좌표로 들고 다닌다. */
function patchAt(c, center, r, tip, root) {
  const patch = []
  for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) {
    if (x * x + y * y > r * r) continue
    const X = Math.round(center[0] + x), Y = Math.round(center[1] + y)
    if (X < 0 || Y < 0 || X >= c.w || Y >= c.h) continue
    const i = (Y * c.w + X) * 4
    patch.push(c.px[i + 3] >= 128 ? [x, y, c.px[i], c.px[i + 1], c.px[i + 2]] : [x, y, -1])
  }
  return { tip, root, center, patch, r }
}
/** 도끼·망치 머리: 타격 칸에서 가장 앞으로 나온 덩이 (발보다 앞). */
function headPatch(c, b) {
  let front = 0
  for (let i = 0; i < b.A.length; i++) if (b.A[i]) front = Math.max(front, i % c.w)
  if (front < b.pivot[0] + b.tall * .3) return null
  const head = []
  for (let i = 0; i < b.A.length; i++) if (b.A[i] && i % c.w >= front - b.tall * .13) head.push([i % c.w, Math.floor(i / c.w)])
  // 앞으로 내디딘 신이 같은 세로 띠에 들면 신코가 머리로 읽힌다(마려 12-14) → 띠 안에서 이어진 덩이로 갈라, 바닥에 붙은 신은 다른 덩이가 있을 때 뺀다
  const at = new Map(head.map(p => [p[1] * c.w + p[0], p])), clumps = []
  for (const [k, p] of at) {
    at.delete(k); const one = [p]
    for (const [x, y] of one) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const j = (y + dy) * c.w + x + dx, q = at.get(j); if (q) { at.delete(j); one.push(q) } }
    clumps.push(one)
  }
  const shoe = k => Math.max(...k.map(p => p[1])) >= b.bottom - 2 && Math.min(...k.map(p => p[1])) > b.bottom - b.tall * .14
  const off = clumps.filter(k => !shoe(k)).flat(), blade = off.length > b.tall * .25 ? off : head
  const tip = blade.reduce((a, p) => away(p, b.pivot) > away(a, b.pivot) ? p : a)
  const d = away(tip, b.pivot), u = [(b.pivot[0] - tip[0]) / d, (b.pivot[1] - tip[1]) / d], r = b.tall * .15
  return patchAt(c, [tip[0] + u[0] * r * .85, tip[1] + u[1] * r * .85], r, tip, [tip[0] + u[0] * r * 2, tip[1] + u[1] * r * 2])
}
/** rise: 내려치기(1)의 앞 칸은 머리가 어깨 위, 올려베기(-1)는 어깨 아래에서 찾는다 (주문서 동작 차례 · 닮음만 보면 소비의 치켜든 망치가 무릎 아래로 읽혔다) */
function matchHead(c, b, head, rise = 0) {
  const score = (cx, cy, cos, sin, flip, step) => {
    let sum = 0, n = 0
    for (let i = 0; i < head.patch.length; i += step) {
      const [px, y, r, g, l] = head.patch[i], x = px * flip
      const X = Math.round(cx + x * cos - y * sin), Y = Math.round(cy + x * sin + y * cos)
      n++
      const out = X < 0 || Y < 0 || X >= c.w || Y >= c.h, k = (Y * c.w + X) * 4
      // 조각의 빈 자리는 앞 칸에서도 비어 있어야 한다 (몸 한가운데를 무기로 읽지 않게)
      if (r < 0) { if (!out && c.px[k + 3] >= 128) sum += EMPTY; continue }
      if (out) { sum += 1; continue }
      sum += c.px[k + 3] < 128 ? 1 : Math.min(1, (Math.abs(c.px[k] - r) + Math.abs(c.px[k + 1] - g) + Math.abs(c.px[k + 2] - l)) / 210)
    }
    return 1 - sum / n
  }
  let best = { like: -1 }
  const look = (xs, ys, as, flips, step) => {
    for (const flip of flips) for (const a of as) {
      const cos = Math.cos(a), sin = Math.sin(a)
      const ox = (head.tip[0] - head.center[0]) * flip, oy = head.tip[1] - head.center[1], out = Math.hypot(ox, oy)
      for (const y of ys) for (const x of xs) {
        if ((y - b.pivot[1]) * rise > 0) continue
        // 머리 끝은 몸에서 바깥을 본다 — 앞뒤가 닮은 망치가 거꾸로 맞지 않게
        const gx = x - b.pivot[0], gy = y - b.pivot[1]
        if ((ox * cos - oy * sin) * gx + (ox * sin + oy * cos) * gy < .2 * out * Math.hypot(gx, gy)) continue
        const like = score(x, y, cos, sin, flip, step); if (like > best.like) best = { like, x, y, a, flip } }
    }
  }
  const range = (lo, hi, step) => Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => lo + i * step)
  const R = b.tall * .95
  look(range(b.pivot[0] - R, b.pivot[0] + R, 3), range(Math.max(0, b.top - b.tall * .35), b.bottom, 3), range(0, Math.PI * 2 - .01, Math.PI / 12), [1, -1], 5)
  for (const [span, step, turn] of [[4, 1, .2], [1, 1, .06]]) {
    const { x, y, a, flip } = best
    look(range(x - span, x + span, step), range(y - span, y + span, step), range(a - turn, a + turn, turn / 4), [flip], 1)
  }
  const local = [(head.tip[0] - head.center[0]) * best.flip, head.tip[1] - head.center[1]]
  const tip = [best.x + local[0] * Math.cos(best.a) - local[1] * Math.sin(best.a), best.y + local[0] * Math.sin(best.a) + local[1] * Math.cos(best.a)]
  const back = [(head.root[0] - head.center[0]) * best.flip, head.root[1] - head.center[1]]
  const root = [best.x + back[0] * Math.cos(best.a) - back[1] * Math.sin(best.a), best.y + back[0] * Math.sin(best.a) + back[1] * Math.cos(best.a)]
  return { tip, root, like: best.like }
}

const knife = { reach: .42, thick: .08, minLength: .07, sat: .42, minOutside: .7 }
const EMPTY = .8
const MIN_LIKE = .74
const round = p => p.map(n => Math.round(n * 10) / 10)
function tracked(c, b, heads, rise) {
  const best = heads.map(head => matchHead(c, b, head, rise)).sort((p, q) => q.like - p.like)[0]
  return !best || best.like < MIN_LIKE ? [null, `무기 조각 닮음 ${(best?.like ?? 0).toFixed(2)} < ${MIN_LIKE}`] : [best, '']
}
function measure(kit, frame, contact, heads, rise, awake, mark) {
  const c = cell(frame), b = body(c)
  if (mark) return { cel: frame.id, body: b.tall, pivot: round(b.pivot), root: mark.slice(0, 2), tip: mark.slice(2) }
  let line = null, why = ''
  if (kit === 'sword') line = metal(c, b, { reach: .30, thick: .12, minLength: .17 }) ?? (awake && rod(c, b, contact))
  else if (kit === 'dagger') {
    // 앞 칸의 단검은 살·옷에 묻혀 색으로도 조각으로도 가려지지 않았다 → 재지 않고 비운다
    if (contact) line = metal(c, b, knife)
    else why = '칼날이 몸에 묻혀 앞 칸에서는 재지 않음'
  }
  else if (kit === 'spear') {
    const head = metal(c, b, { reach: .42, thick: .10, minLength: .06, sat: .30 })
    line = head && shaft(c, b, head)
    if (line && line.score < .3) { why = `창대 줄이 약함 ${line.score.toFixed(2)}`; line = null }
    if (awake && (!line || line.tip[1] > b.bottom - b.tall * .09)) { const thin = rod(c, b, contact); if (thin) { line = thin; why = '' } }  // 흰 신을 창날로 읽은 칸(알영)도 모양으로 다시 찾는다
  } else if (kit === 'whip') line = lash(c, b)
  else if (kit === 'bow') line = bowRelease(c, b)
  else if (kit === 'magic') line = bellPoint(c, b)
  else if (kit === 'axe') {
    if (contact) line = headPatch(c, b)
    else [line, why] = tracked(c, b, heads, rise)
  }
  const at = { cel: frame.id, body: b.tall, pivot: round(b.pivot) }
  return line ? { ...at, root: round(line.root), tip: round(line.tip), ...(line.path ? { path: line.path } : {}), ...(line.like ? { like: +line.like.toFixed(2) } : {}) }
    : { ...at, why: why || '무기 화소를 가려내지 못함' }
}

const hand = JSON.parse(readFileSync(new URL('tools/weapon-line-hand.json', root), 'utf8'))
const result = {}, missing = []
const marks = []
for (const actor of cast) {
  if (actor.sprite === 'goeun') { missing.push('고은: 부채 — 전용 바람 효과(src/fan-effects.ts)를 그대로 쓴다'); continue }
  // 한 장수의 모든 타격 칸에서 무기 조각을 떠 두고, 앞 칸에서는 그 조각을 찾는다
  const awake = actor.sprite.startsWith('aw1-')
  const cutter = { axe: headPatch }[actor.kit]
  const heads = cutter && ['basicA', 'basicB', 'skill'].flatMap(action => actor.actions[action].filter(f => f.contact))
    .map(f => { const c = cell(f); return cutter(c, body(c)) }).filter(Boolean)
  const strokes = result[actor.sprite] = { name: actor.name, kit: actor.kit }
  for (const action of ['basicA', 'basicB', 'skill']) {
    const frames = actor.actions[action], list = strokes[action] = [], at = f => hand[actor.sprite]?.[`${action}:${f.id}`]
    for (const [i, frame] of frames.entries()) {
      if (!frame.contact) continue
      const prior = frames[i - 1]
      const now = measure(actor.kit, frame, true, heads, 0, awake, at(frame)), before = measure(actor.kit, prior, false, heads, { basicA: 1, basicB: -1 }[action] ?? 0, awake, at(prior))
      marks.push([actor.name, action, prior, before], [actor.name, action, frame, now])
      if (now.why) missing.push(`${actor.name} ${action} 타격 칸 ${frame.id}: ${now.why}`)
      else if (before.why) missing.push(`${actor.name} ${action} 앞 칸 ${prior.id}: ${before.why}`)
      // 휘두른 뒤 칸: 궤적 머리가 칼끝을 따라가려면 다음 칸의 칼끝도 있어야 한다 (형 12-14 「공격이펙트 끝이 검이랑 약간어긋남」)
      const next = frames.slice(i + 1).find(f => f.id !== frame.id), after = next && measure(actor.kit, next, true, heads, 0, awake, at(next))
      if (after) marks.push([actor.name, action, next, after])
      if (after?.why) missing.push(`${actor.name} ${action} 뒤 칸 ${next.id}: ${after.why}`)
      list.push({ source: frame.source, contact: now, prior: before, ...(after ? { after } : {}) })
    }
  }
}
writeFileSync(output, JSON.stringify(result, null, 1) + '\n')
console.log(missing.length ? '못 잰 것\n  ' + missing.join('\n  ') : '모두 쟀다')

const onlyAt = process.argv.indexOf('--only')
if (onlyAt > 0) marks.splice(0, marks.length, ...marks.filter(m => process.argv[onlyAt + 1].split(',').includes(m[0])))
if (sheetDir) {
  mkdirSync(sheetDir, { recursive: true })
  const W = 360, H = 224, cols = 8, rows = Math.ceil(marks.length / cols), px = new Uint8Array(W * cols * H * rows * 4)
  const dot = (x, y, r, g, b) => { x = Math.round(x); y = Math.round(y); const i = (y * W * cols + x) * 4; if (x >= 0 && y >= 0 && x < W * cols && y < H * rows) px.set([r, g, b, 255], i) }
  marks.forEach(([, , frame, m], n) => {
    const c = cell(frame), sx = (c.w - W) >> 1, sy = c.h - H, ox0 = n % cols * W, oy0 = Math.floor(n / cols) * H, ox = ox0 - sx, oy = oy0 - sy
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = ((y + sy) * c.w + x + sx) * 4, a = x + sx >= 0 && x + sx < c.w && y + sy >= 0 ? c.px[i + 3] / 255 : 0, edge = x === 0 || y === 0
      const bg = edge ? 110 : 62
      dot(ox0 + x, oy0 + y, ...[0, 1, 2].map(k => a ? c.px[i + k] * a + bg * (1 - a) : bg))
    }
    const seg = (p, q, col) => { const d = Math.max(1, Math.ceil(away(p, q) * 2)); for (let k = 0; k <= d; k++) dot(ox + p[0] + (q[0] - p[0]) * k / d, oy + p[1] + (q[1] - p[1]) * k / d, ...col) }
    const box = (p, s, col) => { for (let dy = -s; dy <= s; dy++) for (let dx = -s; dx <= s; dx++) dot(ox + p[0] + dx, oy + p[1] + dy, ...col) }
    box(m.pivot, 1, [90, 170, 255])
    if (m.why) { seg([sx + 4, sy + 4], [sx + 30, sy + 30], [255, 40, 40]); seg([sx + 30, sy + 4], [sx + 4, sy + 30], [255, 40, 40]); return }
    if (m.path) m.path.slice(1).forEach((p, i) => seg(m.path[i], p, [60, 255, 120]))
    else seg(m.root, m.tip, [60, 255, 120])
    box(m.tip, 2, [255, 0, 255])
  })
  writeFileSync(sheetDir + '/new-cast-lines.png', encodePng(W * cols, H * rows, px))
}
