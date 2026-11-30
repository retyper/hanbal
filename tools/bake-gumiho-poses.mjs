/**
 * 구미호 새 자세 굽기 (12-01 · 보스전 개편 DESIGN §3) — 검은 바탕 2×2 판 다섯(GP-1~5 · 1236×1272 · 꼬리 없음)을 판에 쓸 크기로.
 *
 *   node tools/bake-gumiho-poses.mjs [나갈 폴더 = public/realm/raid/giants/gumiho]
 *
 * 원본: D:/에셋창고/gumiho-poses/GP-*.png (원본은 그대로 둔다)
 * tools/bake-gumiho.mjs(옛 여덟 장)와 같은 길: 원본 0.8 몫 · 칸마다 무게중심이 든 가장 큰 덩어리 하나 · 여백 PAD · 발 = 맨 아래 띠의 불투명 가로 가운데.
 * 다른 점: 바탕이 검다 → 판 가장자리에서 이어진 거의 검은 칸만 투명으로 (안쪽의 어두운 머리칼·띠는 남긴다) · 바탕에 닿은 테두리 한 겹은 밝기만큼 반투명.
 * 마지막에 { 키: { crop, size, feet } } 를 찍는다 — src/raid/gumiho-art.ts 의 GUMIHO_NEW 에 그대로 옮긴다.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { decodePng, encodePng } from './png.mjs'

const OUT = process.argv[2] ?? 'public/realm/raid/giants/gumiho'
const SRC = 'D:/에셋창고/gumiho-poses/'
/** 판마다 칸 차례(왼위 · 오른위 · 왼아래 · 오른아래)의 자세 키 */
const SHEETS = {
  'GP-1.png': ['w1-gale-end', 'w2-veil', 'w3-crouch', 'w4-air'],
  'GP-2.png': ['w5-land', 'w6-hit', 'w-laugh', 'w-raise'],
  'GP-3.png': ['f1-gale-end', 'f2-veil', 'f3-crouch', 'f4-air'],
  'GP-4.png': ['f5-land', 'f6-hit', 'f7-tailsweep', 'f8-gather'],
  'GP-5.png': ['f9-burst', 'f-slash', 'f-clawup', 'f-point'],
}
const FACTOR = 0.8, BG = 26, EDGE = 70, PAD = 4

/** 가장자리에서 이어진 어두운 칸(max(r,g,b) <= BG)을 바탕으로 · 바탕에 닿은 칸은 밝기만큼 반투명 */
function keyBlack(w, h, px) {
  const bg = new Uint8Array(w * h), stack = []
  const dark = i => Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) <= BG
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const i = y * w + x; if (!bg[i] && dark(i)) { bg[i] = 1; stack.push(i) } }
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { const i = y * w + x; if (!bg[i] && dark(i)) { bg[i] = 1; stack.push(i) } }
  while (stack.length) {
    const j = stack.pop(), x = j % w, y = (j - x) / w
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
      const k = ny * w + nx; if (!bg[k] && dark(k)) { bg[k] = 1; stack.push(k) }
    }
  }
  for (let i = 0; i < w * h; i++) {
    if (bg[i]) { px[i * 4 + 3] = 0; continue }
    const x = i % w, y = (i - x) / w
    const touch = (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (y > 0 && bg[i - w]) || (y < h - 1 && bg[i + w])
    if (!touch) { px[i * 4 + 3] = 255; continue }
    const m = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2])
    px[i * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, (m - BG) / (EDGE - BG))))
  }
}
function components(w, h, px) {
  const label = new Int32Array(w * h).fill(-1), comps = [], stack = []
  for (let i = 0; i < w * h; i++) {
    if (label[i] !== -1 || px[i * 4 + 3] === 0) continue
    const id = comps.length; let n = 0, sx = 0, sy = 0
    label[i] = id; stack.push(i)
    while (stack.length) {
      const j = stack.pop(); n++
      const x = j % w, y = (j - x) / w; sx += x; sy += y
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
        const k = ny * w + nx; if (label[k] === -1 && px[k * 4 + 3] > 0) { label[k] = id; stack.push(k) }
      }
    }
    comps.push({ n, cx: sx / n, cy: sy / n })
  }
  return { label, comps }
}
function shrink(w, h, px, sx, sy, sw, sh, factor) {
  const dw = Math.max(1, Math.round(sw * factor)), dh = Math.max(1, Math.round(sh * factor)), out = new Uint8Array(dw * dh * 4)
  for (let y = 0; y < dh; y++) {
    const y0 = sy + (y * sh) / dh, y1 = sy + ((y + 1) * sh) / dh
    for (let x = 0; x < dw; x++) {
      const x0 = sx + (x * sw) / dw, x1 = sx + ((x + 1) * sw) / dw
      let r = 0, g = 0, b = 0, a = 0, area = 0
      for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) {
        const wy = Math.min(yy + 1, y1) - Math.max(yy, y0); if (wy <= 0 || yy < 0 || yy >= h) continue
        for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) {
          const wx = Math.min(xx + 1, x1) - Math.max(xx, x0); if (wx <= 0 || xx < 0 || xx >= w) continue
          const k = wx * wy, i = (yy * w + xx) * 4, al = px[i + 3] * k
          r += px[i] * al; g += px[i + 1] * al; b += px[i + 2] * al; a += al; area += k
        }
      }
      const o = (y * dw + x) * 4
      if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a) }
      out[o + 3] = area > 0 ? Math.round(a / area) : 0
    }
  }
  for (let i = 0; i < dw * dh; i++) if (out[i * 4 + 3] === 0) out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 0
  return { dw, dh, out }
}
function feetOf(dw, dh, out, band = 0.04) {
  let bottom = -1
  for (let y = dh - 1; y >= 0 && bottom < 0; y--) for (let x = 0; x < dw; x++) if (out[(y * dw + x) * 4 + 3] > 128) { bottom = y; break }
  const top = Math.floor(bottom - dh * band)
  let left = dw, right = -1
  for (let y = top; y <= bottom; y++) for (let x = 0; x < dw; x++) if (out[(y * dw + x) * 4 + 3] > 128) { if (x < left) left = x; if (x > right) right = x }
  return [Math.round((left + right) / 2), bottom]
}

mkdirSync(OUT, { recursive: true })
const meta = {}
for (const [file, keys] of Object.entries(SHEETS)) {
  const { w, h, px } = decodePng(SRC + file)
  keyBlack(w, h, px)
  const { label, comps } = components(w, h, px)
  keys.forEach((key, q) => {
    const inQ = comps.map((c, id) => ({ c, id })).filter(({ c }) => (c.cx >= w / 2 ? 1 : 0) === q % 2 && (c.cy >= h / 2 ? 1 : 0) === Math.floor(q / 2)).sort((a, b) => b.c.n - a.c.n)
    const best = inQ[0]; if (!best) throw new Error(`${file} 칸 ${q}: 자세 없음`)
    // 큰 덩어리 몫(1%) 이상은 함께 (떨어져 나간 부채·머리칼 끝)
    const keep = new Set(inQ.filter(({ c }) => c.n >= best.c.n * .01).map(({ id }) => id))
    let x0 = w, y0 = h, x1 = -1, y1 = -1
    const own = new Uint8Array(px.length)
    for (let i = 0; i < w * h; i++) { if (!keep.has(label[i])) continue; own.set(px.subarray(i * 4, i * 4 + 4), i * 4); const x = i % w, y = (i - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD); x1 = Math.min(w - 1, x1 + PAD); y1 = Math.min(h - 1, y1 + PAD)
    const crop = [x0, y0, x1 - x0 + 1, y1 - y0 + 1], s = shrink(w, h, own, x0, y0, crop[2], crop[3], FACTOR)
    writeFileSync(join(OUT, `${key}.png`), encodePng(s.dw, s.dh, s.out))
    meta[key] = { crop, size: [s.dw, s.dh], feet: feetOf(s.dw, s.dh, s.out) }
    console.error(`${key}: ${file} 칸 ${q} → crop ${crop.join(',')} → ${s.dw}x${s.dh} · 발 ${meta[key].feet.join(',')} (덩어리 ${keep.size})`)
  })
}
console.log(JSON.stringify(meta))
