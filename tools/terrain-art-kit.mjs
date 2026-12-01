/**
 * 전장 땅 그림 굽기 (12-02 TERR) — 그림 담당이 그린 네 판을 게임이 쓰는 낱장으로 다듬는다.
 *   node tools/terrain-art-kit.mjs [입력 폴더=D:/에셋창고/terr-1202]
 * 하는 일
 *   SH1 바닷가 풍경 → public/realm/field-riverfort/shore.webp (river.webp 와 같은 3966×1586 · lanczos3 로 키움)
 *       + 물가 줄 두 개(모래→물 · 풀→모래)와 물속 바위 자리를 색으로 뽑는다
 *   SH2 배 넷(흰 바탕) → public/realm/field-props/boat-{beached,oars,long,wreck}.png (흰 바탕 걷어 내고 그림자는 반투명으로)
 *   CF1 벼랑 면 띠 → cliff-face.png (윗선 붉은·노란 키잉 잔색 지움 · 좌우 이음매 녹임 · 긴 변 1024 안팎)
 *   CF2 벼랑 조각 넷 → cliff-end-left/right · cliff-ramp · cliff-scree.png (잔색 지움 · CF1 과 벼랑 높이 맞춤)
 *   목록 → public/realm/field-props/terrain-art.json
 *   미리보기 → D:/에셋창고/tmp/terr/preview.png (+ zoom-*.png)
 * 헤드리스 크롬 캔버스로 처리한다(이미지 npm 패키지 없음 · 임시 프로필은 D 드라이브). 있는 파일은 덮어쓰지 않는다(새 이름만) — 다시 굽기는 --force.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs'
import { tmpdir as osTmp } from 'node:os'
import { join, resolve, extname } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const FORCE = process.argv.includes('--force')
const IN = args[0] ?? 'D:/에셋창고/terr-1202'
const FORT = join(ROOT, 'public/realm/field-riverfort')
const PROPS = join(ROOT, 'public/realm/field-props')
const PREV_DIR = 'D:/에셋창고/tmp/terr'

// ── 헤드리스 크롬 (field-marks-kit.mjs 와 같은 틀) ───────────
const D_TMP = 'D:/에셋창고/tmp'
const tmpdir = () => (existsSync(D_TMP) ? D_TMP : osTmp())
const CHROMES = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function openChrome() {
  const exe = CHROMES.find((p) => existsSync(p))
  if (exe === undefined) throw new Error('크롬을 못 찾았다')
  const port = 9650 + Math.floor(Math.random() * 150)
  const prof = mkdtempSync(join(tmpdir(), 'terr-'))
  const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
  const close = async () => {
    try { chrome.kill() } catch { /* 이미 꺼짐 */ }
    for (let i = 0; i < 12 && existsSync(prof); i++) { try { rmSync(prof, { recursive: true, force: true }) } catch { await sleep(400) } }
  }
  let tabs = null
  for (let i = 0; i < 80 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json() } catch { await sleep(250) } }
  const page = tabs.find((t) => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const waits = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id !== undefined) { waits.get(m.id)?.(m); waits.delete(m.id) } }
  const call = (method, params = {}) => new Promise((r) => { const k = ++id; waits.set(k, r); ws.send(JSON.stringify({ id: k, method, params })) })
  const ev = async (expression) => {
    const m = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (m.error) throw new Error(m.error.message)
    if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description ?? m.result.exceptionDetails.text)
    return m.result.result.value
  }
  const run = (fn, ...a) => ev(`(${fn.toString()})(...${JSON.stringify(a)})`)
  const load = (name, path) => {
    const b64 = readFileSync(path).toString('base64')
    const mime = extname(path) === '.webp' ? 'image/webp' : 'image/png'
    return ev(`new Promise((res, rej) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0); (window.S ??= {})[${JSON.stringify(name)}] = c; res([im.width, im.height]) }; im.onerror = () => rej(new Error('그림 못 읽음 ${name}')); im.src = 'data:${mime};base64,${b64}' })`)
  }
  const save = async (name, outPath, type = 'image/png', q) => {
    if (existsSync(outPath) && !FORCE && !outPath.startsWith(PREV_DIR)) throw new Error('이미 있다(덮어쓰지 않음 · --force): ' + outPath)
    const url = await ev(`window.S[${JSON.stringify(name)}].toDataURL(${JSON.stringify(type)}${q === undefined ? '' : ', ' + q})`)
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
    if (buf.length === 0) throw new Error('0바이트 ' + outPath)
    writeFileSync(outPath, buf)
    return buf.length
  }
  return { run, load, save, close }
}

// ── 페이지 안에서 도는 도구 (window.K) ───────────────────────
function lib() {
  const cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  const ctx = (c) => c.getContext('2d', { willReadFrequently: true })
  const px = (c) => ctx(c).getImageData(0, 0, c.width, c.height)
  const crop = (src, x, y, w, h) => { const c = mk(w, h); ctx(c).drawImage(src, x, y, w, h, 0, 0, w, h); return c }
  const scale = (src, w, h) => {
    let cur = src
    while (cur.width / 2 >= w && cur.height / 2 >= h) { const n = mk(Math.round(cur.width / 2), Math.round(cur.height / 2)); const x = ctx(n); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, n.width, n.height); cur = n }
    const o = mk(w, h); const x = ctx(o); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w, h); return o
  }
  /** lanczos3 다시 뽑기 (불투명 그림용 · 가로 → 세로 두 번) */
  const lanczos = (c, OW, OH) => {
    const W = c.width, H = c.height, d = px(c).data, A = 3
    const sinc = (x) => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x))
    const L = (x) => (x > -A && x < A ? sinc(x) * sinc(x / A) : 0)
    const wts = (N, ON) => {
      const sc = N / ON, fs = Math.max(1, sc), r = A * fs, out = []
      for (let o = 0; o < ON; o++) {
        const cx = (o + 0.5) * sc - 0.5, i0 = Math.floor(cx - r) + 1, i1 = Math.floor(cx + r)
        const idx = [], w = []; let s = 0
        for (let i = i0; i <= i1; i++) { const ww = L((i - cx) / fs); idx.push(Math.min(N - 1, Math.max(0, i))); w.push(ww); s += ww }
        out.push([Int32Array.from(idx), Float32Array.from(w.map((v) => v / s))])
      }
      return out
    }
    const wx = wts(W, OW), wy = wts(H, OH)
    const tmp = new Float32Array(OW * H * 3)
    for (let y = 0; y < H; y++) for (let o = 0; o < OW; o++) {
      const [ix, w] = wx[o]; let r = 0, g = 0, b = 0
      for (let k = 0; k < ix.length; k++) { const p = (y * W + ix[k]) * 4; r += d[p] * w[k]; g += d[p + 1] * w[k]; b += d[p + 2] * w[k] }
      const q = (y * OW + o) * 3; tmp[q] = r; tmp[q + 1] = g; tmp[q + 2] = b
    }
    const out = mk(OW, OH), od = ctx(out).createImageData(OW, OH)
    for (let o = 0; o < OH; o++) {
      const [iy, w] = wy[o]
      for (let x = 0; x < OW; x++) {
        let r = 0, g = 0, b = 0
        for (let k = 0; k < iy.length; k++) { const q = (iy[k] * OW + x) * 3; r += tmp[q] * w[k]; g += tmp[q + 1] * w[k]; b += tmp[q + 2] * w[k] }
        const p = (o * OW + x) * 4; od.data[p] = r; od.data[p + 1] = g; od.data[p + 2] = b; od.data[p + 3] = 255
      }
    }
    ctx(out).putImageData(od, 0, 0); return out
  }
  const hsv = (r, g, b) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
    let h = 0
    if (d > 0) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360 }
    return [h, mx > 0 ? d / mx : 0, mx]
  }
  /** 날카로움: 평균 |라플라시안| (밝기) */
  const sharp = (c) => {
    const d = px(c).data, W = c.width, H = c.height, L = (x, y) => { const p = (y * W + x) * 4; return 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2] }
    let s = 0, n = 0
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { s += Math.abs(4 * L(x, y) - L(x - 1, y) - L(x + 1, y) - L(x, y - 1) - L(x, y + 1)); n++ }
    return s / n
  }
  /** 키잉 잔색 지우기 (투명 바탕 그림) */
  const residue = (r, g, b) => {
    const [h, s, v] = hsv(r, g, b)
    if ((h < 20 || h > 320) && s > 0.6 && v > 130) return true // 붉은 테
    if (h >= 44 && h <= 78 && s > 0.78 && v > 170) return true // 노란 테
    if (h >= 20 && h < 44 && s > 0.85 && v > 190) return true // 주황(둘이 섞인 테)
    return false
  }
  const cleanKey = (c) => {
    const W = c.width, H = c.height, id = px(c), d = id.data, N = W * H
    const st = { residue: 0, recolor: 0, faint: 0, specks: 0, speckComps: 0 }
    const edgeZone = () => {
      // 투명(<128)에서 6px 안쪽
      const R = 6, t = new Uint8Array(N), h1 = new Uint8Array(N), z = new Uint8Array(N)
      for (let i = 0; i < N; i++) t[i] = d[i * 4 + 3] < 128 ? 1 : 0
      for (let y = 0; y < H; y++) { let run = -1e9; for (let x = 0; x < W; x++) { if (t[y * W + x]) run = x; if (x - run <= R) h1[y * W + x] = 1 } run = 1e9; for (let x = W - 1; x >= 0; x--) { if (t[y * W + x]) run = x; if (run - x <= R) h1[y * W + x] = 1 } }
      for (let x = 0; x < W; x++) { let run = -1e9; for (let y = 0; y < H; y++) { if (h1[y * W + x]) run = y; if (y - run <= R) z[y * W + x] = 1 } run = 1e9; for (let y = H - 1; y >= 0; y--) { if (h1[y * W + x]) run = y; if (run - y <= R) z[y * W + x] = 1 } }
      return z
    }
    for (let it = 0; it < 4; it++) {
      const z = edgeZone(); let k = 0
      for (let i = 0; i < N; i++) if (z[i] && d[i * 4 + 3] > 0 && residue(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])) { d[i * 4 + 3] = 0; k++ }
      st.residue += k
      if (k === 0) break
    }
    // 반투명 가장자리: 둘레 불투명 화소의 평균색으로 (잔색 띤 반투명을 걷음)
    const z = edgeZone()
    const src = new Uint8ClampedArray(d)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = src[i * 4 + 3]
      if (!z[i] || a === 0 || a >= 250) continue
      let r = 0, g = 0, b = 0, n = 0
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue
        const j = (yy * W + xx) * 4; if (src[j + 3] >= 250) { r += src[j]; g += src[j + 1]; b += src[j + 2]; n++ }
      }
      if (n > 0) { d[i * 4] = r / n; d[i * 4 + 1] = g / n; d[i * 4 + 2] = b / n; st.recolor++ } else if (a < 160) { d[i * 4 + 3] = 0; st.faint++ }
    }
    for (let i = 0; i < N; i++) if (d[i * 4 + 3] > 0 && d[i * 4 + 3] < 24) { d[i * 4 + 3] = 0; st.faint++ }
    // 작은 섬 지우기
    const lab = new Int32Array(N), stack = new Int32Array(N)
    let nl = 0
    for (let i = 0; i < N; i++) {
      if (lab[i] || d[i * 4 + 3] === 0) continue
      nl++; let sp = 0, cnt = 0; stack[sp++] = i; lab[i] = nl; const mem = []
      while (sp) { const p = stack[--sp]; mem.push(p); cnt++; const x = p % W, y = (p / W) | 0
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (!lab[q] && d[q * 4 + 3] > 0) { lab[q] = nl; stack[sp++] = q } } }
      if (cnt < 400) { for (const p of mem) d[p * 4 + 3] = 0; st.specks += cnt; st.speckComps++ }
    }
    // 남은 잔색 세기 (검산)
    let left = 0; const z2 = edgeZone()
    for (let i = 0; i < N; i++) if (z2[i] && d[i * 4 + 3] > 0 && residue(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])) left++
    st.leftResidue = left
    ctx(c).putImageData(id, 0, 0)
    return st
  }
  /** 알파 상자 */
  const abox = (c, thr = 10) => {
    const d = px(c).data, W = c.width, H = c.height; let x0 = W, y0 = H, x1 = -1, y1 = -1
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    return [x0, y0, x1, y1]
  }
  /** 열마다 첫·끝 불투명(>128) y */
  const colSpan = (c) => {
    const d = px(c).data, W = c.width, H = c.height, top = new Int32Array(W).fill(-1), bot = new Int32Array(W).fill(-1)
    for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 128) { top[x] = y; break } for (let y = H - 1; y >= 0; y--) if (d[(y * W + x) * 4 + 3] > 128) { bot[x] = y; break } }
    return { top, bot }
  }
  const median = (a) => { const s = [...a].filter((v) => v >= 0).sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : -1 }
  /** 가로 이어 붙이기: 오른끝 K 를 왼끝에 녹인다 */
  const seamless = (c, K) => {
    const W = c.width, H = c.height, s = px(c).data, OW = W - K
    const o = mk(OW, H), od = ctx(o).createImageData(OW, H)
    for (let y = 0; y < H; y++) for (let x = 0; x < OW; x++) {
      const i = (y * W + x) * 4, j = (y * W + x + OW) * 4, t = x < K ? x / K : 1, k = (y * OW + x) * 4
      for (let ch = 0; ch < 4; ch++) od.data[k + ch] = Math.round(x < K ? s[j + ch] * (1 - t) + s[i + ch] * t : s[i + ch])
    }
    ctx(o).putImageData(od, 0, 0); return o
  }
  /** 이음매 재기: 오른끝→왼끝 이을 때 (RGB·알파) 차 ÷ 안쪽 이웃 열 차 평균 */
  const seamScore = (c) => {
    const W = c.width, H = c.height, d = px(c).data
    const diff = (x1, x2, y) => { const p = (y * W + x1) * 4, q = (y * W + x2) * 4; return (Math.abs(d[p] - d[q]) + Math.abs(d[p + 1] - d[q + 1]) + Math.abs(d[p + 2] - d[q + 2]) + Math.abs(d[p + 3] - d[q + 3])) / 4 }
    let wrap = 0; for (let y = 0; y < H; y++) wrap += diff(W - 1, 0, y)
    let inner = 0, n = 0; for (let x = 0; x < W - 1; x += 3) { for (let y = 0; y < H; y++) inner += diff(x, x + 1, y); n++ }
    return { wrap: Math.round((wrap / H) * 100) / 100, inner: Math.round((inner / H / n) * 100) / 100 }
  }
  window.K = { cl, mk, ctx, px, crop, scale, lanczos, hsv, sharp, residue, cleanKey, abox, colSpan, median, seamless, seamScore }
  return true
}

// ── 굽기 ─────────────────────────────────────────────────────
const c = await openChrome()
const meta = {
  version: 1,
  made: '2026-12-02 tools/terrain-art-kit.mjs (원본 D:/에셋창고/terr-1202 SH1·SH2·CF1·CF2)',
  units: 'px · 각 그림 자체 좌표(왼위 0,0) · shore 는 3966×1586 지도 좌표(= river.webp 와 같다)',
  shore: {}, boats: {}, cliff: {},
}
const sizes = {}
const log = []
try {
  mkdirSync(PROPS, { recursive: true }); mkdirSync(PREV_DIR, { recursive: true })
  for (const n of ['SH1', 'SH2', 'CF1', 'CF2']) log.push(n + ' ' + (await c.load(n, join(IN, n + '.png'))).join('x'))
  log.push('river ' + (await c.load('river', join(FORT, 'river.webp'))).join('x'))
  await c.run(lib)

  // ── SH1 → shore.webp ───────────────────────────────────────
  const sh = await c.run(() => {
    const S = window.S, K = window.K
    const RW = S.river.width, RH = S.river.height, W = S.SH1.width, H = S.SH1.height
    // 가로세로 비가 다르면 가운데를 맞춰 자른다(늘이지 않는다)
    const ar = RW / RH
    let cx = 0, cy = 0, cw = W, ch = H
    if (W / H > ar + 1e-4) { cw = Math.round(H * ar); cx = Math.floor((W - cw) / 2) } else if (W / H < ar - 1e-4) { ch = Math.round(W / ar); cy = Math.floor((H - ch) / 2) }
    const src = cw === W && ch === H ? S.SH1 : K.crop(S.SH1, cx, cy, cw, ch)
    const t0 = performance.now()
    S.shore = K.lanczos(src, RW, RH)
    const ms = Math.round(performance.now() - t0)
    const f = RW / cw // 원본 → 지도 배율
    // 물가 줄: 원본 해상도에서 띠(±6줄) 평균으로
    const d = K.px(src).data, Wc = cw, Hc = ch
    const P = (x, y) => (y * Wc + x) * 4
    const cool = new Float32Array(Wc * Hc), sand = new Float32Array(Wc * Hc)
    for (let y = 0; y < Hc; y++) for (let x = 0; x < Wc; x++) {
      const p = P(x, y), r = d[p], g = d[p + 1], b = d[p + 2]
      // 1 = 물(청록) · 2 = 거품(밝고 채도 낮은 흰 줄 · 젖은 모래 위 첫 물결 포함) · 0 = 모래·풀
      // (찍어 본 색: 마른 모래 g-r≈-45 · 젖은 모래 -30~-40 · 얕은 물·거품 -5~+10 · 청록 물 b-r>0)
      cool[y * Wc + x] = b - r > -12 ? 1 : g - r > -12 ? 2 : 0
      const [, s, v] = K.hsv(r, g, b)
      // 모래다움 점수: 밝고 채도 낮을수록 크다 (모래 ≈ 160 · 누런 풀 ≈ 70)
      sand[y * Wc + x] = (0.299 * r + 0.587 * g + 0.114 * b) - 150 * s
    }
    const band = (m, y, x) => { let s = 0, n = 0; for (let yy = Math.max(0, y - 6); yy <= Math.min(Hc - 1, y + 6); yy++) { s += m[yy * Wc + x]; n++ } return s / n }
    const rows = []
    const N = 22
    for (let k = 0; k < N; k++) {
      const y = Math.round(8 + ((Hc - 17) * k) / (N - 1))
      const cb = new Float32Array(Wc), sb = new Float32Array(Wc)
      for (let x = 0; x < Wc; x++) { cb[x] = band(cool, y, x); sb[x] = band(sand, y, x) }
      // 물 시작: x=0.55W 부터 오른쪽으로, [x, x+12] 평균이 0.6 넘는 첫 x
      // deep = 청록 물이 띠로 시작하는 x · water = 그보다 왼쪽에서 거품·물이 시작하는 x (모래가 끝나는 곳)
      const cw2 = new Float32Array(Wc), wet = new Float32Array(Wc)
      for (let x = 0; x < Wc; x++) { let a = 0, b2 = 0, n = 0; for (let yy = Math.max(0, y - 6); yy <= Math.min(Hc - 1, y + 6); yy++) { const v = cool[yy * Wc + x]; if (v === 1) a++; if (v > 0) b2++; n++ } cw2[x] = a / n; wet[x] = b2 / n }
      let deep = -1
      for (let x = Math.round(Wc * 0.55); x < Wc - 13; x++) { let s = 0; for (let i = 0; i < 12; i++) s += cw2[x + i]; if (s / 12 >= 0.6) { deep = x; break } }
      let water = deep
      // deep 왼쪽 140px 안에서 왼쪽부터: 16px 창의 물·거품 비율이 0.5 를 넘는 첫 x
      for (let x = Math.max(0, deep - 140); x < deep; x++) { let s = 0; for (let i = 0; i < 16; i++) s += wet[x + i]; if (s / 16 >= 0.5) { water = x; break } }
      // 모래 시작: 물가에서 왼쪽으로, [x-20, x] 모래 평균이 0.35 밑으로 떨어지는 첫 x
      let sandX = -1
      // 모래 기준 = 물가 왼쪽 250px 안 열 점수의 80% 분위 · 풀 기준 = 물가 왼쪽 500~900px 중앙값 · 그 가운데를 30px 창 평균이 밑돌면 풀
      const q = (a, b, f) => { const v = Array.from(sb.slice(Math.max(0, a), Math.max(0, b))).sort((m, n) => m - n); return v[Math.floor(v.length * f)] }
      const sRef = q(water - 250, water - 10, 0.8), gRef = q(water - 900, water - 500, 0.5), mid = (sRef + gRef) / 2
      // 왼쪽(풀)에서 오른쪽으로: 30px 창이 mid 를 넘고 그 뒤 80px 창도 넘는 첫 x (물가의 젖은 모래·풀 섬 밝은 포기에 속지 않게)
      const wm = (a, n) => { let s = 0; for (let i = 0; i < n; i++) s += sb[a + i]; return s / n }
      for (let x = Math.max(0, water - 500); x < water - 110; x++) if (wm(x, 30) >= mid && wm(x + 30, 80) >= mid) { sandX = x + 4; break }
      rows.push({ y, water, deep, sand: sandX })
    }
    // 길(가로 흙길)이 지나는 줄은 모래로 잘못 잡힐 수 있다 → 이웃 중앙값에서 크게 벗어나면 표시
    rows.forEach((r, i) => { const nb = rows.slice(Math.max(0, i - 2), i + 3).map((q) => q.sand).sort((a, b) => a - b); const md = nb[Math.floor(nb.length / 2)]; r.sandOdd = Math.abs(r.sand - md) > 60 })
    // 물속 바위
    const edgeAt = (y) => { let best = rows[0]; for (const r of rows) if (Math.abs(r.y - y) < Math.abs(best.y - y)) best = r; return best.deep }
    const rock = new Uint8Array(Wc * Hc)
    for (let y = 0; y < Hc; y++) { const e = edgeAt(y); for (let x = e + 25; x < Wc; x++) { const p = P(x, y), r = d[p], g = d[p + 1], b = d[p + 2]; const L = 0.299 * r + 0.587 * g + 0.114 * b; if (r - b > 4 && L < 135) rock[y * Wc + x] = 1 } }
    const lab = new Int32Array(Wc * Hc), rocks = []
    for (let i = 0; i < Wc * Hc; i++) {
      if (!rock[i] || lab[i]) continue
      const st = [i]; lab[i] = 1; let n = 0, sx = 0, sy = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1
      while (st.length) { const p = st.pop(); const x = p % Wc, y = (p / Wc) | 0; n++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
        for (const q of [p - 1, p + 1, p - Wc, p + Wc]) if (q >= 0 && q < Wc * Hc && rock[q] && !lab[q]) { lab[q] = 1; st.push(q) } }
      if (n >= 450) rocks.push({ c: [Math.round((sx / n + 0.5) * f), Math.round((sy / n + 0.5) * f)], box: [Math.round(x0 * f), Math.round(y0 * f), Math.round((x1 + 1) * f), Math.round((y1 + 1) * f)], area: Math.round(n * f * f) })
    }
    // 길이 지나는 줄(이웃에서 크게 벗어난 sand)은 위아래 이웃의 평균으로 메운다
    rows.forEach((r, i) => { if (r.sandOdd) { const a = rows[i - 1], b = rows[i + 1]; r.sand = Math.round(((a && !a.sandOdd ? a.sand : b.sand) + (b && !b.sandOdd ? b.sand : a.sand)) / 2) } })
    return { cut: [cx, cy, cw, ch], f, ms, rows: rows.map((r) => ({ y: Math.round((r.y + 0.5) * f), water: Math.round((r.water + 0.5) * f), deep: Math.round((r.deep + 0.5) * f), sand: Math.round((r.sand + 0.5) * f), sandOdd: r.sandOdd })), rocks }
  })
  log.push(`SH1 cut=${sh.cut} f=${sh.f} lanczos ${sh.ms}ms`)
  for (const r of sh.rows) log.push(`  y=${r.y} sand=${r.sand}${r.sandOdd ? '(길 · 이웃 보간)' : ''} water=${r.water} deep=${r.deep}`)
  log.push('  rocks ' + JSON.stringify(sh.rocks))
  // webp 품질: river.webp 크기에 가깝게
  const riverBytes = statSync(join(FORT, 'river.webp')).size
  const qs = await c.run(async () => {
    const out = []
    for (const q of [0.9, 0.93, 0.95, 0.97]) { const b = await new Promise((r) => window.S.shore.toBlob(r, 'image/webp', q)); out.push([q, b.size]) }
    return out
  })
  let pick = qs[0]
  for (const e of qs) if (Math.abs(e[1] - riverBytes) < Math.abs(pick[1] - riverBytes)) pick = e
  log.push(`webp q 후보 ${JSON.stringify(qs)} river=${riverBytes} → q=${pick[0]}`)
  sizes['shore.webp'] = await c.save('shore', join(FORT, 'shore.webp'), 'image/webp', pick[0])
  const sharp = await c.run(() => {
    const S = window.S, K = window.K
    const X = 520, Y = 520, W = 700, H = 440
    S.cmpRiver = K.crop(S.river, X, Y, W, H); S.cmpShore = K.crop(S.shore, X, Y, W, H)
    // 원본끼리 같은 배율로: river 를 반으로 줄인 것 vs SH1 원본 (같은 자리)
    const rHalf = K.scale(K.crop(S.river, X, Y, W, H), W / 2, H / 2), sNat = K.crop(S.SH1, X / 2, Y / 2, W / 2, H / 2)
    const R2 = (v) => Math.round(v * 100) / 100
    return { at: [X, Y, W, H], river: R2(K.sharp(S.cmpRiver)), shore: R2(K.sharp(S.cmpShore)), riverHalf: R2(K.sharp(rHalf)), sh1Native: R2(K.sharp(sNat)) }
  })
  log.push('풀밭 날카로움(평균 |라플라시안|) ' + JSON.stringify(sharp))
  meta.shore = {
    file: 'field-riverfort/shore.webp', w: 3966, h: 1586, webpQ: pick[0],
    use: 'river.webp 대신 까는 한 장 풍경(바닷길 수성전). 왼쪽 풀밭 · 가운데 세로 모래사장 · 오른쪽 바다. 지도 좌표 = 그림 좌표',
    from: `SH1 ${sh.cut[2]}×${sh.cut[3]} 을 lanczos3 로 ×${sh.f} (자르기 ${sh.cut[0]},${sh.cut[1]})`,
    shoreline: { note: 'y 마다 x (위→아래) · sand = 풀밭이 끝나고 모래가 시작하는 x · water = 모래가 끝나고 물(첫 거품 줄)이 시작하는 x · deep = 거품 띠가 끝나고 청록 물이 띠로 시작하는 x · 사이 y 는 직선 보간 · pathFilled = 흙길이 지나는 줄이라 sand 를 이웃으로 메움', points: sh.rows.map((r) => ({ y: r.y, sand: r.sand, water: r.water, deep: r.deep, ...(r.sandOdd ? { pathFilled: true } : {}) })) },
    rocks: sh.rocks.map((r) => ({ center: r.c, box: r.box })),
    path: { note: '가로 흙길 · 원본에서 y 약 370~410 (지도 y 약 740~820) 왼끝 → 모래까지', yApprox: 780 },
  }

  // ── SH2 → 배 넷 ────────────────────────────────────────────
  const bt = await c.run(() => {
    const S = window.S, K = window.K, src = S.SH2, W = src.width, H = src.height
    const names = ['beached', 'oars', 'long', 'wreck']
    const out = []
    const pieces = []
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const inset = 12
      const X = Math.round((i * W) / 2) + inset, Y = Math.round((j * H) / 2) + inset, CW = Math.round(W / 2) - 2 * inset, CH = Math.round(H / 2) - 2 * inset
      const cc = K.crop(src, X, Y, CW, CH), id = K.px(cc), d = id.data, N = CW * CH
      // SH2 는 바탕이 반투명 흰색(알파 180~250)이다 → 흰 바탕에 먼저 얹어 불투명으로 만든 뒤 가면을 다시 뽑는다
      for (let k = 0; k < N; k++) { const a0 = d[k * 4 + 3] / 255; for (let c3 = 0; c3 < 3; c3++) d[k * 4 + c3] = d[k * 4 + c3] * a0 + 255 * (1 - a0); d[k * 4 + 3] = 255 }
      // 흰 바탕 기준: 테두리 화소 밝기 99% 분위
      const bl = []
      for (let x = 0; x < CW; x++) for (const y of [0, CH - 1]) { const p = (y * CW + x) * 4; bl.push(0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) }
      bl.sort((a, b) => a - b); const Wref = Math.max(235, bl[Math.floor(bl.length * 0.5)])
      const core = new Uint8Array(N)
      let coreN = 0
      for (let k = 0; k < N; k++) {
        const r = d[k * 4], g = d[k * 4 + 1], b = d[k * 4 + 2], L = 0.299 * r + 0.587 * g + 0.114 * b
        const ch = (Math.max(r, g, b) - Math.min(r, g, b)) / 255
        // 몸통: 어둡거나(나무) 채도 있는 밝은 화소 · 배 밑의 밝은 베이지 띠(원본의 땅 닿는 자리)도 여기 든다
        if (L < 165 || (ch > 0.22 && L < 215)) { core[k] = 1; coreN++ }
      }
      // 배 몸통 = 가장 큰 덩어리 (그림자 속 점은 떼어 낸다)
      const lab = new Int32Array(N); let best = 0, bestL = 0, nl = 0; const sz = [0]
      for (let k = 0; k < N; k++) { if (!core[k] || lab[k]) continue; nl++; let n = 0; const st = [k]; lab[k] = nl; while (st.length) { const p = st.pop(); n++; const x = p % CW; for (const q of [x > 0 ? p - 1 : -1, x < CW - 1 ? p + 1 : -1, p - CW, p + CW]) if (q >= 0 && q < N && core[q] && !lab[q]) { lab[q] = nl; st.push(q) } } sz.push(n); if (n > best) { best = n; bestL = nl } }
      const keep = (l) => l > 0 && sz[l] >= best * 0.02
      // 몸통 상자 (배 밑 = 몸통의 가장 낮은 줄)
      let hx0 = CW, hy0 = CH, hx1 = -1, hy1 = -1
      const LS = 40 // 그림자색 밝기
      for (let k = 0; k < N; k++) {
        const r = d[k * 4], g = d[k * 4 + 1], b = d[k * 4 + 2], L = 0.299 * r + 0.587 * g + 0.114 * b
        if (keep(lab[k])) { d[k * 4 + 3] = 255; const x = k % CW, y = (k / CW) | 0; if (x < hx0) hx0 = x; if (x > hx1) hx1 = x; if (y < hy0) hy0 = y; if (y > hy1) hy1 = y; continue }
        // 바탕·그림자: 흰 바탕 위에 얹힌 어두운 반투명으로 되돌림(unmultiply)
        let a = K.cl((Wref - L) / (Wref - LS))
        if (a < 0.045) a = 0
        // 원본 그림자는 모래색 점무늬라 되돌리면 밝은 베이지 테가 된다(물·어두운 땅 위에서 튐) → 어두운 갈색 반투명 그림자로
        d[k * 4] = 38; d[k * 4 + 1] = 30; d[k * 4 + 2] = 22
        d[k * 4 + 3] = Math.round(a * 255)
      }
      K.ctx(cc).putImageData(id, 0, 0)
      // 몸통 밑줄의 가운데: 맨 아래 3% 높이 안 화소의 x 평균
      let sx = 0, n = 0; const yb = hy1 - Math.max(3, Math.round((hy1 - hy0) * 0.03))
      for (let y = yb; y <= hy1; y++) for (let x = hx0; x <= hx1; x++) if (keep(lab[y * CW + x])) { sx += x; n++ }
      const box = K.abox(cc, 10)
      pieces.push({ name: names[out.length], cc, box, hull: [hx0, hy0, hx1, hy1], footX: sx / n, footY: hy1 + 1, Wref, coreN })
      out.push(names[out.length])
    }
    // 공통 배율: 첫 배(뭍에 댄 배)의 긴 변이 256 이 되게 · 넷 모두 같은 배율(크기 차이를 살린다)
    const pad = 6
    const ref = pieces[0], refLong = Math.max(ref.box[2] - ref.box[0] + 1, ref.box[3] - ref.box[1] + 1) + 2 * pad
    const s = 256 / refLong
    const res = []
    for (const p of pieces) {
      const [x0, y0, x1, y1] = p.box
      const X = Math.max(0, x0 - pad), Y = Math.max(0, y0 - pad), w = Math.min(p.cc.width, x1 + pad + 1) - X, h = Math.min(p.cc.height, y1 + pad + 1) - Y
      const cr = K.crop(p.cc, X, Y, w, h)
      const ow = Math.round(w * s), oh = Math.round(h * s)
      S['boat-' + p.name] = K.scale(cr, ow, oh)
      const R = (v) => Math.round(v * 10) / 10
      res.push({ name: p.name, w: ow, h: oh, s, foot: [R((p.footX - X) * s), R((p.footY - Y) * s)], hull: [R((p.hull[0] - X) * s), R((p.hull[1] - Y) * s), R((p.hull[2] + 1 - X) * s), R((p.hull[3] + 1 - Y) * s)], Wref: p.Wref })
    }
    return res
  })
  for (const b of bt) {
    sizes[`boat-${b.name}.png`] = await c.save('boat-' + b.name, join(PROPS, `boat-${b.name}.png`))
    meta.boats[b.name] = { file: `field-props/boat-${b.name}.png`, w: b.w, h: b.h, foot: b.foot, hullBox: b.hull, use: '기준점 foot = 배 밑(몸통 맨 아래 줄) 가운데 · 물가(water 줄) 바로 왼쪽 모래에 foot 을 둔다 · 뱃머리는 왼쪽 · 그림자 반투명 포함 · 넷 다 같은 배율(원본 대비 ' + b.s.toFixed(3) + ')' }
    log.push(`boat ${b.name} ${b.w}x${b.h} foot=${b.foot} hull=${b.hull} white=${b.Wref}`)
  }

  // ── CF1 → cliff-face.png ───────────────────────────────────
  const cf = await c.run(() => {
    const S = window.S, K = window.K
    const raw = K.crop(S.CF1, 0, 0, S.CF1.width, S.CF1.height)
    const st = K.cleanKey(raw)
    const box = K.abox(raw, 0)
    const W = raw.width, H = raw.height
    // 주기 찾기: 밝기×알파 띠의 자기 상관
    const d = K.px(raw).data
    const { top, bot } = K.colSpan(raw)
    const topM = K.median(top), botM = K.median(bot)
    const ys = []; for (let y = topM + 30; y < botM - 20; y += 4) ys.push(y)
    const Lm = (x, y) => { const p = (y * W + x) * 4; return (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) * (d[p + 3] / 255) }
    const Lc = new Float32Array(W * ys.length); ys.forEach((y, j) => { for (let x = 0; x < W; x++) Lc[j * W + x] = Lm(x, y) })
    const ac = []
    for (let s = 300; s <= W - 300; s += 1) { let sum = 0, n = 0; for (let j = 0; j < ys.length; j++) for (let x = 0; x < W - s; x += 2) { sum += Math.abs(Lc[j * W + x] - Lc[j * W + x + s]); n++ } ac.push([s, sum / n]) }
    const sorted = ac.map((a) => a[1]).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)]
    let bestS = ac[0]; for (const a of ac) if (a[1] < bestS[1]) bestS = a
    const periodic = bestS[1] < med * 0.6
    // 이음: 주기가 있으면 한 주기 + 녹임 폭으로 자른다 · 없으면 통째
    let tileSrc, K2, x0
    if (periodic) { const P = bestS[0]; K2 = Math.round(P * 0.18); x0 = Math.max(0, Math.min(W - P - K2, Math.round((W - P - K2) / 2))); tileSrc = K.crop(raw, x0, 0, P + K2, H) } else { K2 = Math.round(W * 0.14); x0 = 0; tileSrc = raw }
    const before = K.seamScore(K.crop(tileSrc, 0, 0, tileSrc.width - K2, H)) // 녹이기 전: 같은 폭을 그냥 잘랐을 때
    const beforeFull = K.seamScore(raw) // 원본 통째 양끝
    const tile = K.seamless(tileSrc, K2)
    const after = K.seamScore(tile)
    // 위아래 여백 잘라 내기
    const tb = K.abox(tile, 0)
    const vy0 = Math.max(0, tb[1] - 2), vy1 = Math.min(H - 1, tb[3] + 2)
    const trimmed = K.crop(tile, 0, vy0, tile.width, vy1 - vy0 + 1)
    const s = 1024 / trimmed.width
    const ow = 1024, oh = Math.round(trimmed.height * s)
    S.face = K.scale(trimmed, ow, oh)
    const fin = K.seamScore(S.face)
    // 줄 좌표 (최종 그림)
    const sp = K.colSpan(S.face)
    const topY = K.median(sp.top), footY = K.median(sp.bot)
    // 풀 입술: 위에서부터 줄마다 풀색 비율이 0.5 밑으로 떨어지는 줄
    const fd = K.px(S.face).data, FW = S.face.width, FH = S.face.height
    const prof = []
    for (let y = 0; y < FH; y++) { let g = 0, n = 0; for (let x = 0; x < FW; x++) { const p = (y * FW + x) * 4; if (fd[p + 3] < 200) continue; n++; const [h, sa, v] = K.hsv(fd[p], fd[p + 1], fd[p + 2]); if (h >= 30 && h <= 62 && sa > 0.4 && v > 100) g++ } prof.push(n > FW * 0.5 ? g / n : -1) }
    let lipY = -1; for (let y = topY; y < FH; y++) if (prof[y] >= 0 && prof[y] < 0.45) { lipY = y; break }
    const profS = prof.map((v, y) => (y % 6 === 0 ? y + ':' + (v < 0 ? '-' : v.toFixed(2)) : null)).filter(Boolean).join(' ')
    return { st, box, srcTop: topM, srcBot: botM, period: bestS, medAc: med, periodic, x0, K2, before, beforeFull, after, fin, w: ow, h: oh, s, vy0, topY, footY, lipY, topMax: Math.max(...sp.top), topMin: Math.min(...sp.top.filter((v) => v >= 0)), botMin: Math.min(...sp.bot.filter((v) => v >= 0)), botMax: Math.max(...sp.bot), profS, srcFaceH: botM - topM }
  })
  log.push('CF1 ' + JSON.stringify(cf))
  sizes['cliff-face.png'] = await c.save('face', join(PROPS, 'cliff-face.png'))

  // ── CF2 → 끝·비탈길·돌무더기 ───────────────────────────────
  const c2 = await c.run((cf) => {
    const S = window.S, K = window.K
    const raw = K.crop(S.CF2, 0, 0, S.CF2.width, S.CF2.height)
    const st = K.cleanKey(raw)
    const W = raw.width, H = raw.height, d = K.px(raw).data
    // 칸 나누기: 알파 열·행 합이 가장 작은 줄을 가운데 근처에서
    const cp = new Float32Array(W), rp = new Float32Array(H)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) { cp[x]++; rp[y]++ }
    const cut = (prof, L) => { let best = Infinity, bi = L >> 1; for (let i = Math.round(L * 0.35); i <= Math.round(L * 0.65); i++) { const v = prof[i] + Math.abs(i - L / 2) * 1e-3; if (v < best) { best = v; bi = i } } return bi }
    // 위 줄과 아래 줄을 따로 (위 두 조각은 아주 가깝다)
    const yc = cut(rp, H)
    const colProf = (y0, y1) => { const p = new Float32Array(W); for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) p[x]++; return p }
    const xcT = cut(colProf(0, yc), W), xcB = cut(colProf(yc, H), W)
    const cells = [['end-left', 0, 0, xcT, yc], ['end-right', xcT, 0, W, yc], ['ramp', 0, yc, xcB, H], ['scree', xcB, yc, W, H]]
    const pieces = []
    for (const [name, X0, Y0, X1, Y1] of cells) {
      const cc = K.crop(raw, X0, Y0, X1 - X0, Y1 - Y0)
      const b = K.abox(cc, 0)
      const pad = 3, X = Math.max(0, b[0] - pad), Y = Math.max(0, b[1] - pad), w = Math.min(cc.width, b[2] + pad + 1) - X, h = Math.min(cc.height, b[3] + pad + 1) - Y
      const pc = K.crop(cc, X, Y, w, h)
      const sp = K.colSpan(pc)
      const hs = []; for (let x = 0; x < w; x++) if (sp.top[x] >= 0) hs.push(sp.bot[x] - sp.top[x])
      hs.sort((a, b) => b - a)
      const tall = hs.slice(0, Math.max(1, Math.round(hs.length * 0.15)))
      const hTall = tall[Math.floor(tall.length / 2)]
      pieces.push({ name, pc, w, h, hTall, srcBox: [X0 + X, Y0 + Y, w, h] })
    }
    // 축척: 끝 조각 둘의 벼랑 높이(가장 높은 열들의 첫~끝 불투명)를 CF1 원본 벼랑 높이(첫~끝 불투명 중앙값)에 맞춘다
    const hEnds = (pieces[0].hTall + pieces[1].hTall) / 2
    const ratio = cf.srcFaceH / hEnds // CF2 원본 → CF1 원본 높이 배율
    const s = ratio * cf.s // 최종 배율 (CF1 은 ×cf.s 로 줄였다)
    const res = { st, cuts: { yc, xcT, xcB }, hEnds, ratio, s, pieces: [] }
    for (const p of pieces) {
      const ow = Math.round(p.w * s), oh = Math.round(p.h * s)
      const o = K.scale(p.pc, ow, oh)
      // 옆 가장자리 녹이기: 칼로 자른 세로 변이 띠 위에서 튀지 않게 알파를 FE px 에 걸쳐 0 으로 (끝 조각은 이음 쪽만 · 비탈길·돌무더기는 양쪽)
      const FE = 20, sides = p.name === 'end-left' ? ['R'] : p.name === 'end-right' ? ['L'] : ['L', 'R']
      { const id = K.px(o), dd = id.data
        for (let y = 0; y < oh; y++) for (let k = 0; k < FE; k++) { const t = (k + 0.5) / FE; for (const sd of sides) { const x = sd === 'L' ? k : ow - 1 - k; const pi = (y * ow + x) * 4 + 3; dd[pi] = Math.round(dd[pi] * t) } }
        K.ctx(o).putImageData(id, 0, 0) }
      S['cf2-' + p.name] = o
      const sp = K.colSpan(o)
      const R = (v) => Math.round(v * 10) / 10
      // 이음 열: end-left 는 오른끝 열들, end-right 는 왼끝 열들
      // 이음 열: 이음 쪽 바깥 40 열 가운데 벼랑이 가장 높은 열(풀 입술이 몇 px 삐져나온 열은 건너뛴다)
      let join = null
      if (p.name === 'end-left' || p.name === 'end-right') {
        let bx = -1, bh = -1
        for (let k = 0; k < 40; k++) { const x = p.name === 'end-left' ? ow - 1 - k : k; if (sp.top[x] >= 0 && sp.bot[x] - sp.top[x] > bh + 2) { bh = sp.bot[x] - sp.top[x]; bx = x } }
        const tt = [], bb = []; for (let x = Math.max(0, bx - 2); x <= Math.min(ow - 1, bx + 2); x++) if (sp.top[x] >= 0) { tt.push(sp.top[x]); bb.push(sp.bot[x]) }
        join = { x: bx, topY: K.median(tt), footY: K.median(bb), edgeX: p.name === 'end-left' ? ow : 0 }
      }
      const hs = []; for (let x = 0; x < ow; x++) if (sp.top[x] >= 0) hs.push(sp.bot[x] - sp.top[x])
      res.pieces.push({ name: p.name, w: ow, h: oh, srcBox: p.srcBox, hTallSrc: p.hTall, hTallOut: R(p.hTall * s), topY: Math.min(...sp.top.filter((v) => v >= 0)), footY: Math.max(...sp.bot), join })
    }
    return res
  }, cf)
  log.push('CF2 ' + JSON.stringify({ st: c2.st, cuts: c2.cuts, hEnds: c2.hEnds, ratio: c2.ratio, s: c2.s }))
  for (const p of c2.pieces) {
    sizes[`cliff-${p.name}.png`] = await c.save('cf2-' + p.name, join(PROPS, `cliff-${p.name}.png`))
    log.push(`  ${p.name} ${p.w}x${p.h} src=${p.srcBox} hTall src=${p.hTallSrc} → ${p.hTallOut} top=${p.topY} foot=${p.footY} join=${JSON.stringify(p.join)}`)
  }
  const faceH = cf.footY - cf.topY
  meta.cliff = {
    recipe: '2.5D 턱: 높은 땅(윗면)은 같은 땅 그림을 벼랑 높이(face.footY - face.topY)만큼 위로 올려 그리고, 턱(화면 아래쪽을 보는 쪽)에 face 띠를 가로로 이어 붙인다 · face 의 topY 줄을 윗면 가장자리에, footY 줄을 아래 땅에 맞춘다 · 양끝에 end-left/right 를 join 점끼리 맞춰 붙이고, 오르내리는 길은 ramp 를 띠 위에 얹는다 · scree 는 발치에 흩는다',
    face: { file: 'field-props/cliff-face.png', w: cf.w, h: cf.h, repeatX: true, period: cf.w, topY: cf.topY, lipY: cf.lipY, footY: cf.footY, faceH, use: '가로로 이어 붙이는 벼랑 면 띠(이음매 녹임) · topY = 윗면 풀과 맞닿는 줄(띠의 윗선 · 열마다 ' + cf.topMin + '~' + cf.topMax + ') · lipY = 풀 입술 아래끝(바위가 드러나는 줄) · footY = 벼랑 발(아래 땅과 맞닿는 줄 · 열마다 ' + cf.botMin + '~' + cf.botMax + ')' },
  }
  const useOf = { 'end-left': '벼랑 왼끝 · 왼쪽으로 비탈져 평지로 사라짐 · join(오른끝)을 face 띠의 왼끝(topY·footY)에 맞춘다', 'end-right': '벼랑 오른끝 · 오른쪽으로 비탈져 평지로 사라짐 · join(왼끝)을 face 띠의 오른끝에 맞춘다', ramp: '비탈길 낀 벼랑 조각(왼아래 → 오른위) · topY 를 face 의 topY 줄에 맞춰 띠 위에 덮는다 · 오르내리는 길 자리', scree: '바위 더미가 굴러 내린 벼랑 조각(뒤에 벼랑 면이 그려져 있다 · 더미만 따로가 아니다) · ramp 처럼 topY 를 face 의 topY 줄에 맞춰 띠 위에 덮는다 · 더미가 발 아래로 조금 흘러나온다' }
  for (const k of ['end-left', 'end-right']) useOf[k] += ' · 이음 쪽 20px 은 알파가 0 으로 녹아 있으니 face 위로 20px 겹쳐 놓는다'
  for (const k of ['ramp', 'scree']) useOf[k] += ' · 좌우 20px 은 알파가 0 으로 녹아 있다(띠 위에 겹쳐 덮는 조각)'
  for (const p of c2.pieces) meta.cliff[p.name] = { file: `field-props/cliff-${p.name}.png`, w: p.w, h: p.h, topY: p.topY, footY: p.footY, cliffH: p.hTallOut, ...(p.join ? { join: p.join } : {}), use: useOf[p.name] }
  meta.cliff.scaleNote = `CF2 원본 벼랑 높이 ${Math.round(c2.hEnds)} px ↔ CF1 원본 ${cf.srcFaceH} px (비 ${c2.ratio.toFixed(3)}) · 끝 조각은 CF1 과 같은 벼랑 높이가 되게 ×${c2.s.toFixed(3)} · face 는 ×${cf.s.toFixed(3)}`
  writeFileSync(join(PROPS, 'terrain-art.json'), JSON.stringify(meta, null, 1) + '\n')
  sizes['terrain-art.json'] = statSync(join(PROPS, 'terrain-art.json')).size

  // ── 미리보기 ───────────────────────────────────────────────
  await c.run((meta) => {
    const S = window.S, K = window.K
    const CW = 1800
    const parts = []
    const label = (x, t, X, Y) => { x.font = 'bold 20px sans-serif'; x.fillStyle = '#000c'; x.fillText(t, X + 1, Y + 1); x.fillStyle = '#fff'; x.fillText(t, X, Y) }
    // (가) 물가 줄 + 배
    {
      const sc = CW / 3966, h = Math.round(1586 * sc)
      const cv = K.mk(CW, h + 30), x = K.ctx(cv)
      x.fillStyle = '#222'; x.fillRect(0, 0, CW, h + 30)
      x.drawImage(K.scale(S.shore, CW, h), 0, 30)
      label(x, '(가) shore.webp 전체 · 노랑 = 풀→모래 · 하늘색 = 모래→물(첫 거품) · 파랑 = 거품→청록 물 · 빨강 동그라미 = 물속 바위 · 배 넷 (1 그림 px = 1 지도 px 로 둠)', 8, 22)
      const pts = meta.shore.shoreline.points
      for (const [key, col] of [['sand', '#ffe600'], ['water', '#00e5ff'], ['deep', '#3060ff']]) {
        x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); pts.forEach((p, i) => { const X = p[key] * sc, Y = 30 + p.y * sc; if (i) x.lineTo(X, Y); else x.moveTo(X, Y) }); x.stroke()
        x.fillStyle = col; for (const p of pts) x.fillRect(p[key] * sc - 3, 30 + p.y * sc - 3, 6, 6)
      }
      x.strokeStyle = '#ff2a2a'; x.lineWidth = 2
      for (const r of meta.shore.rocks) { x.beginPath(); x.arc(r.center[0] * sc, 30 + r.center[1] * sc, Math.max(8, ((r.box[2] - r.box[0]) / 2) * sc + 4), 0, 7); x.stroke() }
      const at = (y) => { let b = pts[0]; for (const p of pts) if (Math.abs(p.y - y) < Math.abs(b.y - y)) b = p; return b }
      ;[['beached', 260], ['oars', 600], ['long', 1050], ['wreck', 1380]].forEach(([n, y]) => {
        const b = meta.boats[n], im = S['boat-' + n], p = at(y)
        const fx = p.water - 30, X = (fx - b.foot[0]) * sc, Y = 30 + (y - b.foot[1]) * sc
        x.drawImage(im, X, Y, im.width * sc, im.height * sc)
      })
      parts.push(cv)
    }
    // (가2) 물가 확대: 지도 x 2300~3300 · y 300~900 를 0.9배
    {
      const X0 = 2300, Y0 = 250, w = 1000, h = 700, sc = 0.9
      const cv = K.mk(Math.round(w * sc) * 2 + 20, Math.round(h * sc) + 30), x = K.ctx(cv)
      x.fillStyle = '#222'; x.fillRect(0, 0, cv.width, cv.height)
      x.drawImage(S.shore, X0, Y0, w, h, 0, 30, w * sc, h * sc)
      const pts = meta.shore.shoreline.points
      for (const [key, col] of [['sand', '#ffe600'], ['water', '#00e5ff'], ['deep', '#3060ff']]) { x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); pts.forEach((p, i) => { const X = (p[key] - X0) * sc, Y = 30 + (p.y - Y0) * sc; if (i) x.lineTo(X, Y); else x.moveTo(X, Y) }); x.stroke() }
      // 배 넷 원래 크기로 모래 위에
      const X1 = Math.round(w * sc) + 20
      x.drawImage(S.shore, X0, Y0, w, h, X1, 30, w * sc, h * sc)
      ;[['beached', 320], ['oars', 520], ['long', 720], ['wreck', 870]].forEach(([n, y]) => {
        const b = meta.boats[n], im = S['boat-' + n]
        let p = pts[0]; for (const q of pts) if (Math.abs(q.y - y) < Math.abs(p.y - y)) p = q
        const fx = p.water - 20
        x.drawImage(im, X1 + (fx - b.foot[0] - X0) * sc, 30 + (y - b.foot[1] - Y0) * sc, im.width * sc, im.height * sc)
      })
      label(x, '(가2) 물가 확대 (지도 2300~3300 × 250~950 · ×0.9) · 왼: 줄 · 오른: 배를 실제 크기로', 8, 22)
      parts.push(cv)
    }
    // (나) 같은 풀밭 1:1
    {
      const a = S.cmpRiver, b = S.cmpShore
      const cv = K.mk(a.width + b.width + 20, a.height + 30), x = K.ctx(cv)
      x.fillStyle = '#222'; x.fillRect(0, 0, cv.width, cv.height)
      x.drawImage(a, 0, 30); x.drawImage(b, a.width + 20, 30)
      label(x, '(나) 같은 자리 풀밭 1:1 · 왼 river.webp · 오른 shore.webp (지도 520,520 700×440)', 8, 22)
      parts.push(cv)
    }
    // (다) 단으로 올린 땅
    {
      const f = meta.cliff.face, P = 0.42 // 그림 px → 미리보기 px
      const tileW = f.w * P, faceTop = f.topY * P, faceFoot = f.footY * P, rise = faceFoot - faceTop
      const el = meta.cliff['end-left'], er = meta.cliff['end-right']
      const elW = el.w * P, erW = er.w * P
      const totalW = Math.ceil(elW + 3 * tileW + erW) + 80
      const H = 760
      const cv = K.mk(Math.max(CW, totalW), H + 30), x = K.ctx(cv)
      const W = cv.width
      // 아래 땅: river 풀밭을 1:1 로
      x.drawImage(S.river, 60, 380, W, H, 0, 30, W, H)
      const lineY = 30 + 300 // 띠 윗선(윗면 가장자리)이 지나는 화면 y
      const X0 = 40 + elW
      // 윗면: 같은 풀밭을 rise 만큼 위로 올려 띠 윗선 위쪽에 (끝 조각 안쪽까지)
      x.save(); x.beginPath(); x.rect(X0 - elW * 0.35, 30, 3 * tileW + (elW + erW) * 0.35, lineY - 30 + 4); x.clip()
      x.drawImage(S.river, 60, 380 - 0, W, H, 0, 30 - rise, W, H)
      x.restore()
      // 띠 셋
      const ty = lineY - faceTop
      for (let i = 0; i < 3; i++) x.drawImage(S.face, X0 + i * tileW, ty, tileW, f.h * P)
      // 끝 조각: join 점을 띠 끝 윗선·발에 맞춘다 (윗선 기준)
      const imL = S['cf2-end-left'], imR = S['cf2-end-right']
      x.drawImage(imL, X0 - elW + 20 * P, lineY - el.join.topY * P, elW, el.h * P)
      x.drawImage(imR, X0 + 3 * tileW - 20 * P, lineY - er.join.topY * P, erW, er.h * P)
      // 비탈길: 가운데 · 윗선 맞춤
      const rp = meta.cliff.ramp, imP = S['cf2-ramp']
      x.drawImage(imP, X0 + 1.5 * tileW - (rp.w * P) / 2, lineY - rp.topY * P, rp.w * P, rp.h * P)
      // 돌무더기: 발치(왼쪽 1/4)
      const sr = meta.cliff.scree, imS = S['cf2-scree']
      x.drawImage(imS, X0 + 0.45 * tileW - (sr.w * P) / 2, lineY - sr.topY * P, sr.w * P, sr.h * P)
      // 기준선
      x.strokeStyle = '#ff2a2a88'; x.setLineDash([6, 6]); x.lineWidth = 1
      x.beginPath(); x.moveTo(0, lineY); x.lineTo(W, lineY); x.moveTo(0, lineY + rise); x.lineTo(W, lineY + rise); x.stroke(); x.setLineDash([])
      label(x, `(다) 단으로 올린 땅 · river 풀밭 위 · face ×3 + end-left/right + ramp(가운데) + scree(왼쪽 발치) · 미리보기 배율 ${P} · 빨간 점선 = topY · footY`, 8, 22)
      parts.push(cv)
    }
    const TW = Math.max(...parts.map((p) => p.width)), TH = parts.reduce((a, p) => a + p.height + 10, 0)
    const sheet = K.mk(TW, TH), sx = K.ctx(sheet)
    sx.fillStyle = '#111'; sx.fillRect(0, 0, TW, TH)
    let y = 0; for (const p of parts) { sx.drawImage(p, 0, y); y += p.height + 10 }
    S.preview = sheet
    S.p1 = parts[0]; S.p2 = parts[1]; S.p3 = parts[2]; S.p4 = parts[3]
    // 확대: 벼랑 이음매(띠 둘 붙인 자리 · 1:1) 와 찌꺼기 확인용(어두운 판·밝은 판 위)
    const f = S.face, z = K.mk(f.width, f.height * 2 + 10), zx = K.ctx(z)
    zx.fillStyle = '#1c2129'; zx.fillRect(0, 0, z.width, f.height); zx.fillStyle = '#e8e8e8'; zx.fillRect(0, f.height + 10, z.width, f.height)
    const half = Math.round(f.width / 2)
    for (const yy of [0, f.height + 10]) { zx.drawImage(f, half, 0, f.width - half, f.height, 0, yy, f.width - half, f.height); zx.drawImage(f, 0, 0, half, f.height, f.width - half, yy, half, f.height) }
    zx.strokeStyle = '#ff2a2a'; zx.beginPath(); zx.moveTo(f.width - half, 0); zx.lineTo(f.width - half, 6); zx.stroke()
    S.zseam = z
    const pc = ['end-left', 'end-right', 'ramp', 'scree'].map((n) => S['cf2-' + n])
    const zw = pc.reduce((a, p) => a + p.width + 10, 10), zh = Math.max(...pc.map((p) => p.height)) * 2 + 30
    const z2 = K.mk(zw, zh), z2x = K.ctx(z2)
    z2x.fillStyle = '#1c2129'; z2x.fillRect(0, 0, zw, zh / 2); z2x.fillStyle = '#e8e8e8'; z2x.fillRect(0, zh / 2, zw, zh / 2)
    let X = 10; for (const p of pc) { z2x.drawImage(p, X, 10); z2x.drawImage(p, X, zh / 2 + 10); X += p.width + 10 }
    S.zpieces = z2
    const bo = ['beached', 'oars', 'long', 'wreck'].map((n) => S['boat-' + n])
    const bw = bo.reduce((a, p) => a + p.width + 10, 10), bh = Math.max(...bo.map((p) => p.height)) * 2 + 30
    const z3 = K.mk(bw, bh), z3x = K.ctx(z3)
    z3x.fillStyle = '#1c2129'; z3x.fillRect(0, 0, bw, bh / 2); z3x.drawImage(S.shore, 2700, 600, bw, bh / 2, 0, bh / 2, bw, bh / 2)
    X = 10; for (const p of bo) { z3x.drawImage(p, X, 10); z3x.drawImage(p, X, bh / 2 + 10); X += p.width + 10 }
    S.zboats = z3
    return [TW, TH]
  }, meta)
  await c.save('preview', join(PREV_DIR, 'preview.png'))
  for (const k of ['p1', 'p2', 'p3', 'p4', 'zseam', 'zpieces', 'zboats']) await c.save(k, join(PREV_DIR, `zoom-${k}.png`))
  console.log(log.join('\n'))
  console.log('sizes', JSON.stringify(sizes))
} finally { await c.close() }
