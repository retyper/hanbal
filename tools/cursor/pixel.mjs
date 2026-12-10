/**
 * 전용 커서 — 한 칸씩 찍는 도트 (형 12-10 「전용 마우스 커서 · 감각적으로」 · 잣대: 도트를 장인처럼 깎은 게임)
 *   node tools/cursor/pixel.mjs            → public/realm/cursor/<갈래>.png(32) · <갈래>@2x.png(64, 칸 두 배)
 *   node tools/cursor/pixel.mjs --sheet F  → 검수 시트(밝은/어두운 바탕 · 8배 확대 + 실제 크기)
 * 모양: 세형동검(게임 로고 칼)을 정확히 45도로 — 끝이 (1,1) · 계단이 깨끗하게 선다.
 *   a = x+y-2 (칼끝에서 잰 거리, 대각 한 칸 = 2) · d = x-y (날 가로, + 는 오른쪽 위 = 빛 받는 면)
 * 갈래(스타크래프트처럼 겨눈 것에 따라 빛이 바뀐다): def 청동 · ptr 누를 수 있음(금빛 + 칼끝 반짝) · act 누르는 순간(한 칸 찌름 + 흰 섬광)
 *   atk 적을 겨눔(달군 붉은 쇠) · no 못 누름(식은 잿빛)
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const S = 32
// 칼 옆모습 — a 마다 반폭(d) · 끝은 가늘게, 3분의 2 지점에 세형동검의 돌기(마디)와 홈 · 그 아래 넓은 아랫날
const BLADE = [0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 1, 1, 2, 2, 3, 3, 3, 3, 3, 2] // a 0..25 · 14·15 돌기 · 16·17 홈(허리)
const GUARD = [4, 4] // a 26,27 — 검코(가로막이)
const GRIP = 8 // a 28..35 — 감은 자루
const POMMEL = [2, 2, 2, 1] // a 36..39 — 자루 끝 장식

const PAL = {
  def: { o: '#120b05', k: ['#3b240f', '#7a4c22', '#b07a36', '#dca454', '#ffe6a8'], g: ['#2a1c10', '#5c4126', '#8e6a3e'], glow: null, spark: false },
  ptr: { o: '#160c02', k: ['#5a3608', '#9c6512', '#dba22a', '#ffd35c', '#fffbe0'], g: ['#2a1c10', '#6b4a22', '#a37a40'], glow: null, spark: false },
  act: { o: '#160c02', k: ['#7a4c10', '#c48a26', '#f4c24a', '#ffe9a0', '#ffffff'], g: ['#2a1c10', '#6b4a22', '#a37a40'], glow: '#fff6d0', spark: false },
  atk: { o: '#1a0402', k: ['#5a0e04', '#a8240a', '#e8521a', '#ffa040', '#fff0b0'], g: ['#2a1410', '#5c2a1e', '#8e4a34'], glow: '#ff5a2a', spark: false },
  no: { o: '#0c0c0c', k: ['#2a2a2a', '#474747', '#6a6a6a', '#8c8c8c', '#b4b4b4'], g: ['#1c1c1c', '#383838', '#545454'], glow: null, spark: false },
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255]

const SHAPE = process.argv.includes('--shape') ? process.argv[process.argv.indexOf('--shape') + 1] : 'arrow'
// 화살: 가시 달린 세모 쇠촉(가장자리는 1:2 도트 선 — 가장 깨끗하게 서는 계단) · 감은 목 · 가는 대 · 꿩깃(줄무늬) · 오늬
//   촉 반폭 w(a) = floor((a+2)/3) · a 11·12 의 안쪽을 비워 가시가 뒤로 선다
const FLETCH = [1, 1, 2, 2, 3, 3, 3, 3, 3] // a 26..34 · 앞은 비스듬히, 뒤는 잘라서
const FL = { def: ['#6a4420', '#c4a070', '#f4e6c4'], no: ['#3a3a3a', '#6a6a6a', '#9a9a9a'] } // 깃살 줄 · 그늘 깃 · 빛 깃
function drawArrow(kind) {
  const p = PAL[kind], fl = FL[kind] ?? FL.def
  const px = new Array(S * S).fill(null)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = x + y - 2, d = x - y, ad = Math.abs(d)
    if (a < 0) continue
    let c = null
    if (a <= 12) {
      const w = Math.floor((a + 2) / 3)
      if (ad <= w && !(a === 11 && ad === 1) && !(a === 12 && ad === 2)) {
        // 날 두 면: 오른쪽 위(빛) 밝게 · 왼쪽 아래(그늘)는 중간 — 테에 묻히지 않게 · 가운데 등대 가장 밝게 · 빛 쪽 날끝 한 줄 번쩍
        if (d === 0) c = p.k[4]
        else if (d > 0) c = ad === w ? p.k[4] : p.k[3]
        else c = ad === w ? p.k[1] : p.k[2]
      }
    } else if (a <= 15) {
      if (ad <= 1) c = a === 14 ? p.g[0] : d >= 0 ? p.g[2] : p.g[1] // 감은 목(가운데 한 줄 짙게)
    } else if (a < 26) {
      if (ad === 0) c = p.g[2] // 대
    } else if (a < 26 + FLETCH.length) {
      const w = FLETCH[a - 26]
      if (ad <= w) {
        if (d === 0) c = p.g[1]
        else c = (a - ad) % 3 === 0 ? fl[0] : d > 0 ? fl[2] : fl[1] // 꿩깃 — 깃살 줄이 뒤로 비스듬히
      }
    } else if (a <= 36) {
      if (ad <= 1) c = p.g[0] // 오늬
    }
    if (c !== null) px[y * S + x] = c
  }
  return px
}
function draw(kind) {
  const px0 = SHAPE === 'arrow' ? drawArrow(kind) : null
  if (px0 !== null) return finish(kind, px0)
  const p = PAL[kind]
  const px = new Array(S * S).fill(null)
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S) px[y * S + x] = c }
  const off = kind === 'act' ? 1 : 0 // 누르는 순간 칼이 한 칸 앞으로(끝은 그대로 (1,1) · 몸만 따라 붙음)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = x + y - 2 - off * 0, d = x - y
    if (a < 0) continue
    const ad = Math.abs(d)
    if (a < BLADE.length) {
      const w = BLADE[a]
      if (ad > w) continue
      // 청동 날: 가운데 등대(d=0) 가장 밝게 · 빛 받는 면(d>0)은 밝게, 그늘 면(d<0)은 어둡게 · 빛 받는 날 끝선 한 줄 밝게
      let c
      if (d === 0) c = p.k[4]
      else if (d > 0) c = ad === w ? p.k[3] : p.k[3]
      else c = ad === w ? p.k[1] : p.k[2]
      if (d > 0 && ad === w && w >= 2) c = p.k[4] // 벼린 날 끝
      if (d < 0 && ad === w) c = p.k[0] === undefined ? p.k[1] : p.k[1]
      // 돌기 마디 자리 그늘 한 칸
      if ((a === 14 || a === 15) && ad === w) c = d > 0 ? p.k[4] : p.k[0] // 돌기 끝: 빛 쪽은 번쩍, 그늘 쪽은 짙게
      set(x, y, c)
    } else if (a < 26 + GUARD.length) {
      if (ad > GUARD[a - 26]) continue
      set(x, y, d >= 0 ? p.g[2] : p.g[1])
    } else if (a < 28 + GRIP) {
      if (ad > 1) continue
      // 감은 끈: 두 칸마다 밝고 어둡게
      const band = Math.floor((a - 28) / 2) % 2 === 0
      set(x, y, band ? (d >= 0 ? p.g[2] : p.g[1]) : p.g[0])
    } else if (a < 36 + POMMEL.length) {
      if (ad > POMMEL[a - 36]) continue
      set(x, y, d > 0 ? p.k[3] : d === 0 ? p.k[2] : p.k[1])
    }
  }
  return finish(kind, px)
}
function finish(kind, px) {
  const p = PAL[kind]
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S) px[y * S + x] = c }
  // 테: 8방향 한 칸 짙은 테
  const body = px.slice()
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (body[y * S + x] !== null) continue
    let near = false
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < S && Y < S && body[Y * S + X] !== null) { near = true; break } }
    if (near) px[y * S + x] = p.o
  }
  // 빛 테: 누를 수 있는 것·적 — 짙은 테 바깥 한 칸(4방향만 · 얇게)
  if (p.glow !== null) {
    const ring = px.slice()
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (ring[y * S + x] !== null) continue
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < S && Y < S && ring[Y * S + X] === p.o })) px[y * S + x] = p.glow + (kind === 'act' ? 'e8' : 'b0')
    }
  }
  // 칼끝 반짝 — 네 갈래 별 한 개 (끝 바로 아래 오른쪽, 겨눈 자리를 가리지 않게)
  if (p.spark) { const cx = 5, cy = 1; set(cx, cy, '#ffffff'); set(cx - 1, cy, p.glow + 'c0'); set(cx + 1, cy, p.glow + 'c0'); set(cx, cy + 1, p.glow + 'c0') }
  return px
}

const rgba = (c) => { if (c === null) return [0, 0, 0, 0]; const v = hex(c.slice(0, 7)); if (c.length === 9) v[3] = parseInt(c.slice(7, 9), 16); return v }

function png(w, h, getter) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; for (let x = 0; x < w; x++) { const v = getter(x, y); raw.set(v, y * (w * 4 + 1) + 1 + x * 4) } }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0 }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

const kinds = Object.keys(PAL)
const all = Object.fromEntries(kinds.map((k) => [k, draw(k)]))
const si = process.argv.indexOf('--sheet')
if (si >= 0) {
  // 시트: 위 어두운 판 · 아래 밝은 지도색 · 갈래마다 8배 + 실제 크기 두 개
  const Z = 8, cellW = S * Z + 60, W = cellW * kinds.length, H = (S * Z + 8) * 2
  const bg = [[26, 21, 16, 255], [216, 196, 154, 255]]
  writeFileSync(process.argv[si + 1], png(W, H, (x, y) => {
    const row = y < H / 2 ? 0 : 1, yy = y - row * (H / 2), col = Math.floor(x / cellW), xx = x - col * cellW
    const k = kinds[col]
    let v = null
    if (xx < S * Z && yy < S * Z) v = rgba(all[k][Math.floor(yy / Z) * S + Math.floor(xx / Z)])
    else if (xx >= S * Z + 14 && xx < S * Z + 14 + S && yy >= 20 && yy < 20 + S) v = rgba(all[k][(yy - 20) * S + xx - S * Z - 14])
    const b = bg[row]
    if (v === null || v[3] === 0) return b
    const a = v[3] / 255
    return [Math.round(v[0] * a + b[0] * (1 - a)), Math.round(v[1] * a + b[1] * (1 - a)), Math.round(v[2] * a + b[2] * (1 - a)), 255]
  }))
  console.log('시트', process.argv[si + 1])
} else {
  const OUT = 'public/realm/cursor'
  mkdirSync(OUT, { recursive: true })
  for (const k of kinds) {
    writeFileSync(`${OUT}/${k}.png`, png(S, S, (x, y) => rgba(all[k][y * S + x])))
    writeFileSync(`${OUT}/${k}@2x.png`, png(S * 2, S * 2, (x, y) => rgba(all[k][(y >> 1) * S + (x >> 1)])))
  }
  console.log('커서 →', OUT, kinds.join(' '))
}
