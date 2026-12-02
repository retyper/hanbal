/**
 * 고지 맵 가림 가면 굽기 (12-02) — 풍경 그림에서 「윗면」 화소만 남긴 그림을 만든다.
 *   node tools/terrain-cover.mjs [--band=160] [--probe]
 *   고갯길(12-02): node tools/terrain-cover.mjs --map=pass-defend (또는 pass-attack) [--guide=…] — 뒤집은 판은 만들지 않는다(두 배치는 따로 그린 그림)
 *     도면 숲(#2f4a2a) 은 가면에 넣지 않는다 · 경계 옆이 숲 → 도면 그대로 · 길·비탈 → 줄이기만 · 벼랑 → 그림 색으로 양쪽
 *     terrain.json 의 그 맵 항목에 cover 만 넣는다 · 미리보기 <맵>-sheet.png · 두 배치가 다 있으면 pass-preview.png 로 쌓음
 * 게임은 「낮은 땅 병사 → 가림 가면 → 윗면 병사」 차례로 그려, 턱 뒤에 선 낮은 땅 병사를 윗면이 가리게 한다.
 * 하는 일 (반 크기 1920² 에서 찾고 → 판 크기 3840² 로 올려 깃을 단다)
 *   1. 도면(D:/에셋창고/tmp/guide/high-defend.png · 1920² = 판의 반)의 색으로 칸을 나눈다
 *      윗면(밝은 연두) · 낮은 땅 · 남쪽 벼랑 면 · 옆 벼랑 · 비탈(황토) · 화살·분홍 표시는 이웃 칸으로 메움
 *   2. 씨앗 = 도면 윗면. 도면 경계에서 ±BAND_MOVE(판 70 px) 띠 안에서만 그림의 색으로 경계를 옮긴다
 *      색 판정: 도면 경계 안팎(판 44~70 px)과 도면 벼랑 면의 그림 색으로 배운 로지스틱 회귀(두 흐림 크기 · 밝기·따뜻함)
 *      띠 밖은 도면을 그대로 믿는다 · 비탈 둘레(판 70 px)는 도면 그대로(가면은 비탈 윗끝에서 끝남)
 *      띠 안 윗면 덩어리는 도면 윗면 쪽에 닿아야 살고, 띠 안 구멍은 도면 바깥 쪽에 닿아야 산다(나무·그림자 섬 지움)
 *   3. 다수결 흐림으로 매끈하게 → 판 크기로 쌍선형 → 부호 거리 → 깃 FEATHER(판 4 px)
 *   4. 경계에서 안쪽으로 band 판 px 띠만 남김(그 안쪽은 투명 · 0 이면 다 남김)
 *   5. 출력 public/realm/field-high/high-defend-cover.webp (+@half) · 좌우 뒤집은 high-attack*.webp 넷 · terrain.json(maps 꼴)
 *   6. 미리보기 D:/에셋창고/tmp/terr/cover-preview.png (+ cover-edge-z*.png 낱장)
 * 헤드리스 크롬 캔버스로 처리한다(이미지 npm 패키지 없음 · 임시 프로필은 D 드라이브 · terrain-stitch.mjs 와 같은 틀).
 * 원본 high-defend.webp · @half · 도면은 읽기만 한다.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs'
import { tmpdir as osTmp } from 'node:os'
import { join, resolve, extname, basename } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const argv = process.argv.slice(2)
const PROBE = argv.includes('--probe')
const BAND = Number((argv.find((a) => a.startsWith('--band=')) ?? '--band=160').slice(7)) // 남길 띠 폭(판 px · 0 = 다)
const opt = (k, d) => { const a = argv.find((s) => s.startsWith(`--${k}=`)); return a === undefined ? d : a.slice(k.length + 3) }
// 맵 이름(12-02 고갯길부터): --map=pass-defend [--guide=…] · 인자 없으면 예전처럼 high-defend (+ 뒤집은 high-attack)
const MAP = opt('map', 'high-defend')
if (!/^(high-defend|pass-defend|pass-attack)$/.test(MAP)) throw new Error('모르는 맵: ' + MAP)
const KIND = MAP.split('-')[0] // high | pass
const HIGH = KIND === 'high'
const GUIDE = opt('guide', `D:/에셋창고/tmp/guide/${MAP}.png`)
const OUT = join(ROOT, 'public/realm/field-high')
const FULL = join(OUT, `${MAP}.webp`)
const HALF = join(OUT, `${MAP}@half.webp`)
const OWN = HIGH ? 'high-' : MAP // public 에 쓰는 파일은 이 앞머리만 (고갯길을 굽다가 high-* 를 덮지 않게)
const PREV_DIR = 'D:/에셋창고/tmp/terr'
const BOARD = 3840
const MOVE = 70 // 도면 경계에서 옮길 수 있는 띠(판 px)
const FEATHER = 4 // 깃(판 px)
const SLOPE_KEEP = 70 // 비탈 둘레 이만큼은 도면 그대로(판 px)
const BAR_W = 20, BAR_H = 41 // 미리보기 병사 막대(판 px)
const RISE = 61

// ── 헤드리스 크롬 (terrain-stitch.mjs 와 같은 틀) ───────────
const D_TMP = 'D:/에셋창고/tmp'
const tmpdir = () => (existsSync(D_TMP) ? D_TMP : osTmp())
const CHROMES = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function openChrome() {
  const exe = CHROMES.find((p) => existsSync(p))
  if (exe === undefined) throw new Error('크롬을 못 찾았다')
  const port = 9650 + Math.floor(Math.random() * 150)
  const prof = mkdtempSync(join(tmpdir(), 'cover-'))
  const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--mute-audio', '--js-flags=--max-old-space-size=4096', 'about:blank'], { stdio: 'ignore' })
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
  /** 그림을 캔버스로 (flip = 좌우 뒤집어 그림 · 캔버스 하나만 만든다) */
  const load = (name, path, flip = false) => {
    const b64 = readFileSync(path).toString('base64')
    const mime = extname(path) === '.webp' ? 'image/webp' : 'image/png'
    return ev(`new Promise((res, rej) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); if (${flip}) x.setTransform(-1, 0, 0, 1, im.width, 0); x.drawImage(im, 0, 0); (window.S ??= {})[${JSON.stringify(name)}] = c; res([im.width, im.height]) }; im.onerror = () => rej(new Error('그림 못 읽음 ${name}')); im.src = 'data:${mime};base64,${b64}' })`)
  }
  const PROTECT = [FULL, HALF, GUIDE].map((p) => resolve(p))
  const save = async (name, outPath, type = 'image/png', q) => {
    if (PROTECT.includes(resolve(outPath))) throw new Error('원본은 고치지 않는다: ' + outPath)
    if (resolve(outPath).startsWith(resolve(OUT)) && !basename(outPath).startsWith(OWN)) throw new Error('이 맵 파일이 아니다: ' + outPath)
    const url = await ev(`window.S[${JSON.stringify(name)}].toDataURL(${JSON.stringify(type)}${q === undefined ? '' : ', ' + q})`)
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
    if (buf.length === 0) throw new Error('0바이트 ' + outPath)
    writeFileSync(outPath, buf)
    return buf.length
  }
  return { run, load, save, close }
}

// ── 페이지 안 도구 (window.K) ────────────────────────────────
function lib() {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  const ctx = (c) => c.getContext('2d', { willReadFrequently: true })
  const px = (c) => ctx(c).getImageData(0, 0, c.width, c.height)
  const scale = (src, w, h) => {
    let cur = src
    while (cur.width / 2 >= w && cur.height / 2 >= h) { const n = mk(Math.round(cur.width / 2), Math.round(cur.height / 2)); const x = ctx(n); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, n.width, n.height); cur = n }
    const o = mk(w, h); const x = ctx(o); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w, h); return o
  }
  /** 상자 흐림(누적합 · 반지름 r · 가장자리 붙잡음) */
  const boxBlur = (a, W, H, r) => {
    const t = new Float32Array(W * H), o = new Float32Array(W * H), n = 2 * r + 1
    for (let y = 0; y < H; y++) { const b = y * W; let s = 0; for (let k = -r; k <= r; k++) s += a[b + Math.min(W - 1, Math.max(0, k))]; for (let x = 0; x < W; x++) { t[b + x] = s / n; s += a[b + Math.min(W - 1, x + r + 1)] - a[b + Math.max(0, x - r)] } }
    for (let x = 0; x < W; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[Math.min(H - 1, Math.max(0, k)) * W + x]; for (let y = 0; y < H; y++) { o[y * W + x] = s / n; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x] } }
    return o
  }
  /** 유클리드 거리 변환(Felzenszwalb) — src[i] 가 참인 칸까지 거리 */
  const edt = (src, W, H) => {
    const INF = 1e20, g = new Float32Array(W * H), n = Math.max(W, H)
    const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1)
    const pass = (len) => {
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF
      for (let q = 1; q < len; q++) {
        let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
        while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]) }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF
      }
      k = 0
      for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]] }
    }
    for (let i = 0; i < W * H; i++) g[i] = src[i] ? 0 : INF
    for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = g[y * W + x]; pass(H); for (let y = 0; y < H; y++) g[y * W + x] = d[y] }
    for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = g[y * W + x]; pass(W); for (let x = 0; x < W; x++) g[y * W + x] = Math.sqrt(d[x]) }
    return g
  }
  /** 4-이웃 덩어리: val 칸 덩어리마다 keep(덩어리 칸들) 이 거짓이면 뒤집는다 */
  const comps = (m, W, H, val, keep) => {
    const N = W * H, lab = new Uint8Array(N), st = new Int32Array(N); let flipped = 0, nc = 0
    for (let i = 0; i < N; i++) {
      if (lab[i] || m[i] !== val) continue
      let sp = 0; st[sp++] = i; lab[i] = 1; const mem = [i]
      while (sp) { const p = st[--sp], x = p % W; const nb = [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p >= W ? p - W : -1, p + W < N ? p + W : -1]; for (const q of nb) if (q >= 0 && !lab[q] && m[q] === val) { lab[q] = 1; st[sp++] = q; mem.push(q) } }
      nc++
      if (!keep(mem)) { for (const p of mem) m[p] = 1 - val; flipped += mem.length }
    }
    return { nc, flipped }
  }
  /** 연립 일차 방정식 (가우스 소거 · 부분 피벗) */
  const solve = (A, b, n) => {
    const M = A.map((r, i) => [...r, b[i]])
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
      ;[M[c], M[p]] = [M[p], M[c]]
      for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k] }
    }
    return M.map((r, i) => r[n] / r[i])
  }
  const pct = (arr, q) => { if (!arr.length) return null; const s = Float64Array.from(arr).sort(); return s[Math.min(s.length - 1, Math.floor(s.length * q))] }
  window.K = { mk, ctx, px, scale, boxBlur, edt, comps, solve, pct }
  return true
}

// ── 고갯길 미리보기 자리 (판 px · 480² 칸 왼위) ─────────────────
const PASS_PV = {
  'pass-defend': {
    seams: [['세로 이음 x≈1312 · 숲', 1072, 300], ['세로 이음 x≈1312 · 고갯길', 1072, 1700], ['가로 이음 y≈1312 · 동쪽 벼랑', 800, 1072], ['네 조각 모서리 (2528,2528) · 숲', 2288, 2288]],
    bars: [['고갯마루 북쪽 턱', 600, 820], ['왼 팔 북쪽 턱', 60, 1460], ['왼 팔 남쪽 벼랑', 60, 1900], ['마루 남쪽 벼랑', 560, 2500], ['마루 동쪽 벼랑·비탈', 820, 1500]],
  },
  'pass-attack': {
    seams: [['세로 이음 x≈2528 · 숲', 2288, 300], ['세로 이음 x≈2528 · 고갯길', 2288, 1700], ['가로 이음 y≈1312 · 서쪽 벼랑', 2600, 1072], ['네 조각 모서리 (1312,2528) · 숲', 1072, 2288]],
    bars: [['고갯마루 북쪽 턱', 2780, 840], ['오른 팔 북쪽 턱', 3300, 1460], ['오른 팔 남쪽 벼랑', 3300, 1900], ['마루 남쪽 벼랑', 2760, 2480], ['마루 서쪽 벼랑·비탈', 2540, 1500]],
  },
}
/** 고갯길 한 배치 시트: (가) 전체 (나) 도면 경계 덧그림 (다) 이음 1:1 넷 (라) 가면 빨강 + 병사 막대 · 두 배치가 다 있으면 pass-preview.png 로 쌓는다 */
async function passPreview(box) {
  const PV = PASS_PV[MAP]
  const res = await c.run((box, PV, BW_, BH_, MAP) => {
    const S = window.S, K = window.K, BW = 3840, A = S.A, G = S.G
    const label = (x, t, X, Y, sz = 18) => { x.font = `bold ${sz}px sans-serif`; x.fillStyle = '#000c'; x.fillText(t, X + 1, Y + 1); x.fillStyle = '#fff'; x.fillText(t, X, Y) }
    const red = (src) => { const o = K.mk(src.width, src.height), x = K.ctx(o); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ff2020'; x.fillRect(0, 0, o.width, o.height); return o }
    const coverR = red(S.cover)
    const SW = 2880, SH = 44 + 960 + 40 + 480 + 34 + 480 + 10
    const sheet = K.mk(SW, SH), sx = K.ctx(sheet)
    sx.fillStyle = '#111'; sx.fillRect(0, 0, SW, SH)
    const T0 = 44
    label(sx, `${MAP}`, 8, 22, 22)
    // (가)
    const small = K.scale(S.full, 960, 960)
    sx.drawImage(small, 0, T0); label(sx, '(가) 전체', 8, T0 + 22)
    // (나) 1/4 크기에서 경계: 노랑 = 도면 숲 경계 · 하늘 = 도면 윗면 경계 · 빨강 = 가면 경계(최종)
    const Q = 960, ov = K.mk(Q, Q), ox = K.ctx(ov); ox.drawImage(small, 0, 0)
    const id = ox.getImageData(0, 0, Q, Q), d = id.data
    const gw = new Uint8Array(Q * Q), gu = new Uint8Array(Q * Q), bm = new Uint8Array(Q * Q)
    for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) { const i = y * Q + x, g = G[(2 * y + 1) * 1920 + 2 * x + 1]; gw[i] = g === 6 ? 1 : 0; gu[i] = g === 1 ? 1 : 0; bm[i] = S.Bm[(4 * y + 2) * BW + 4 * x + 2] }
    const paint = (m, r, g, b) => { for (let y = 1; y < Q - 1; y++) for (let x = 1; x < Q - 1; x++) { const i = y * Q + x; if (m[i] !== m[i + 1] || m[i] !== m[i + Q] || m[i] !== m[i - 1] || m[i] !== m[i - Q]) { d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b } } }
    paint(gw, 255, 225, 40); paint(gu, 40, 230, 255); paint(bm, 255, 40, 40)
    ox.putImageData(id, 0, 0)
    sx.drawImage(ov, 960, T0); label(sx, '(나) 노랑 = 도면 숲 경계 · 하늘 = 도면 윗면 경계 · 빨강 = 가면 경계', 968, T0 + 22, 16)
    // (다) 이음 1:1 넷 (2×2)
    PV.seams.forEach(([t, X, Y], k) => { const cx = 1920 + (k % 2) * 480, cy = T0 + Math.floor(k / 2) * 480; sx.drawImage(S.full, X, Y, 480, 480, cx, cy, 480, 480); label(sx, `(다${k + 1}) ${t}`, cx + 6, cy + 20, 15) })
    // 그림이 도면에서 통째로 밀렸나: 1/4 크기 「숲 아님」 대 「밝은 풀」 이 가장 잘 겹치는 밀림
    const sd = K.px(small).data, L = new Float32Array(Q * Q)
    for (let i = 0; i < Q * Q; i++) L[i] = 0.299 * sd[i * 4] + 0.587 * sd[i * 4 + 1] + 0.114 * sd[i * 4 + 2]
    const Lb = K.boxBlur(K.boxBlur(L, Q, Q, 3), Q, Q, 3)
    const hist = new Float64Array(256); for (const v of Lb) hist[Math.min(255, Math.max(0, Math.round(v)))]++
    let sum = 0, tot = Q * Q; for (let i = 0; i < 256; i++) sum += i * hist[i]
    let sB = 0, wB = 0, best = 0, thr = 128
    for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += t * hist[t]; const v = wB * wF * (sB / wB - (sum - sB) / wF) ** 2; if (v > best) { best = v; thr = t } }
    const art = new Uint8Array(Q * Q); for (let i = 0; i < Q * Q; i++) art[i] = Lb[i] > thr ? 1 : 0
    let bs = [0, 0, -1]
    for (let dy = -30; dy <= 30; dy++) for (let dx = -30; dx <= 30; dx++) {
      let inter = 0, uni = 0
      for (let y = 40; y < Q - 40; y += 2) for (let x = 40; x < Q - 40; x += 2) { const a = art[(y + dy) * Q + x + dx], g = 1 - gw[y * Q + x]; if (a && g) inter++; if (a || g) uni++ }
      const iou = inter / uni; if (iou > bs[2]) bs = [dx, dy, iou]
    }
    let i0 = 0, u0 = 0; for (let y = 40; y < Q - 40; y += 2) for (let x = 40; x < Q - 40; x += 2) { const a = art[y * Q + x], g = 1 - gw[y * Q + x]; if (a && g) i0++; if (a || g) u0++ }
    // (라) 막대
    const aAt = (x, y) => (x < 0 || y < 0 || x >= BW || y >= BW ? 0 : A[y * BW + x])
    const inB = (x, y) => (x < 0 || y < 0 || x >= BW || y >= BW ? 0 : S.Bm[y * BW + x])
    const info = []
    const Y1 = T0 + 960 + 40, Y2 = Y1 + 480 + 34
    PV.bars.forEach(([t, X, Y], k) => {
      const bl = []
      let j = 0
      for (let x = X + 24; x < X + 470; x += 34) for (let y = Y + 50; y < Y + 440; y++) if (!inB(x, y - 1) && inB(x, y) && inB(x, y + 12) && !inB(x, y - 30)) { const off = [8, 16, 24, 32][j++ % 4]; bl.push({ x, foot: y + off, kind: 'N', off }); break }
      let m = 0
      for (let x = X + 41; x < X + 470; x += 68) for (let y = Y + 30; y < Y + 380; y++) if (inB(x, y - 1) && !inB(x, y) && !inB(x, y + 20) && inB(x, y - 20)) { const off = [50, 80][m++ % 2]; bl.push({ x, foot: y + off, kind: 'S', off }); break }
      const drawBars = (cx) => { for (const b of bl) { cx.fillStyle = b.kind === 'N' ? '#2a62ff' : '#21b8ff'; cx.fillRect(b.x - X - BW_ / 2, b.foot - Y - BH_, BW_, BH_); cx.strokeStyle = '#06123a'; cx.lineWidth = 1; cx.strokeRect(b.x - X - BW_ / 2 + 0.5, b.foot - Y - BH_ + 0.5, BW_ - 1, BH_ - 1) } }
      const a = K.mk(480, 480), ax = K.ctx(a)
      ax.drawImage(S.full, X, Y, 480, 480, 0, 0, 480, 480); drawBars(ax); ax.drawImage(S.cover, box.x - X, box.y - Y)
      sx.drawImage(a, k * 480, Y1); label(sx, `(라${k + 1}) ${t} (${X},${Y}) · 풍경→막대→가면`, k * 480 + 6, Y1 - 10, 15)
      const b = K.mk(480, 480), bx2 = K.ctx(b)
      bx2.drawImage(S.full, X, Y, 480, 480, 0, 0, 480, 480); drawBars(bx2); bx2.globalAlpha = 0.45; bx2.drawImage(coverR, box.x - X, box.y - Y); bx2.globalAlpha = 1
      sx.drawImage(b, k * 480, Y2); label(sx, '같은 자리 · 가면 빨강 반투명', k * 480 + 6, Y2 - 10, 15)
      for (const q of bl) { let hid = 0; for (let yy = q.foot - BH_; yy < q.foot; yy++) if (aAt(q.x, yy) >= 128) hid++; q.hidden = hid }
      info.push({ t, X, Y, bars: bl.map((q) => `${q.kind}${q.off}@${q.x},${q.foot}:${q.hidden}`), nOk: bl.filter((q) => (q.kind === 'N' ? Math.abs(q.hidden - q.off) <= 2 : q.hidden === 0)).length, n: bl.length })
    })
    // 막대 설명
    label(sx, '막대: 진파랑 N = 북쪽 턱 바로 뒤 낮은 땅 병사(발이 턱 선 아래 8~32 · 그만큼 가려져야 함) · 하늘 S = 벼랑 앞 병사(안 가려져야 함)', 2400 + 6 - 2400, SH - 2, 14)
    S.sheet = sheet
    return { info, shift: { dxBoard: bs[0] * 4, dyBoard: bs[1] * 4, iou: Math.round(bs[2] * 1000) / 1000, iouNoShift: Math.round((i0 / u0) * 1000) / 1000, thr } }
  }, box, PV, BAR_W, BAR_H, MAP)
  for (const b of res.info) say(`막대 ${b.t}: 맞음 ${b.nOk}/${b.n} · ${b.bars.join(' ')}`)
  say(`그림 대 도면 통째 밀림(숲 아님 ↔ 밝은 풀 · 1/4 크기에서 잼 · 판 px): dx ${res.shift.dxBoard} dy ${res.shift.dyBoard} · 겹침 IoU ${res.shift.iou} (안 밀면 ${res.shift.iouNoShift})`)
  await c.save('sheet', join(PREV_DIR, `${MAP}-sheet.png`))
  const both = ['pass-defend', 'pass-attack'].map((m) => join(PREV_DIR, `${m}-sheet.png`))
  if (both.every((p) => existsSync(p))) {
    await c.run(() => { const S = window.S; for (const k of Object.keys(S)) if (k !== 'guide') delete S[k]; return true })
    await c.load('s0', both[0]); await c.load('s1', both[1])
    await c.run(() => { const S = window.S, K = window.K, w = S.s0.width, o = K.mk(w, S.s0.height + S.s1.height + 12), x = K.ctx(o); x.fillStyle = '#000'; x.fillRect(0, 0, o.width, o.height); x.drawImage(S.s0, 0, 0); x.drawImage(S.s1, 0, S.s0.height + 12); S.stack = o; return true })
    await c.save('stack', join(PREV_DIR, 'pass-preview.png'))
    say('pass-preview.png 씀 (두 배치 쌓음)')
  }
}

const t0 = Date.now()
const el = () => ((Date.now() - t0) / 1000).toFixed(1) + 's'
const log = []
const say = (s) => { log.push(s); console.log(s + '  (' + el() + ')') }
const c = await openChrome()
try {
  mkdirSync(PREV_DIR, { recursive: true })
  await c.run(lib)
  await c.load('guide', GUIDE)
  if (PROBE) {
    const h = await c.run(() => {
      const d = window.K.px(window.S.guide).data, m = new Map()
      for (let i = 0; i < d.length; i += 4) { const k = `${d[i] >> 2 << 2},${d[i + 1] >> 2 << 2},${d[i + 2] >> 2 << 2}`; m.set(k, (m.get(k) ?? 0) + 1) }
      return [...m].sort((a, b) => b[1] - a[1]).slice(0, 40)
    })
    console.log(h.map((e) => e.join(' : ')).join('\n'))
    await c.close()
    process.exit(0)
  }

  // ── 1. 도면 칸 (반 크기) ─────────────────────────────────────
  const g1 = await c.run((MOVE, SLOPE_KEEP, HIGH) => {
    const S = window.S, K = window.K, W = 1920, N = W * W
    const d = K.px(S.guide).data
    // 칸: 0 미정 · 1 윗면 · 2 낮은 땅(고갯길 바닥) · 3 남쪽 벼랑 면 · 4 옆 벼랑 · 5 비탈 · 6 숲(고갯길 맵 · 못 지나감)
    const PAL = [[1, 142, 178, 106], [2, 94, 126, 82], [3, 58, 42, 30], [4, 90, 66, 50], [5, 214, 166, 90]]
    if (!HIGH) PAL.push([6, 47, 74, 42])
    const G = new Uint8Array(N), cnt = [0, 0, 0, 0, 0, 0, 0]
    for (let i = 0; i < N; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2]
      let best = 0, bd = 40
      for (const [k, pr, pg, pb] of PAL) { const e = Math.abs(r - pr) + Math.abs(gg - pg) + Math.abs(b - pb); if (e < bd) { bd = e; best = k } }
      G[i] = best; cnt[best]++
    }
    // 판 맨 아래 띠(도면 테두리 · 왼쪽 윗면까지 낮은 땅 색) — 그 위 줄을 이어 씀
    let BOT = W
    if (HIGH) for (let y = 1800; y < W && BOT === W; y++) { let u = 0; for (let x = 20; x < 500; x++) if (G[y * W + x] === 1) u++; if (u < 240) BOT = y }
    for (let y = BOT; y < W; y++) for (let x = 0; x < W; x++) G[y * W + x] = G[(BOT - 1) * W + x]
    // 미정(화살·분홍·글자) → 가까운 정해진 칸으로 (너비 우선)
    let q = []; for (let i = 0; i < N; i++) if (G[i]) q.push(i)
    let filled = 0
    while (q.length) { const nq = []; for (const p of q) { const x = p % W; for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < N && !G[n]) { G[n] = G[p]; nq.push(n); filled++ } } q = nq }
    S.G = G
    // 부호 거리(반 px): 윗면 안 + · 밖 −
    const U = new Uint8Array(N), nU = new Uint8Array(N), O = new Uint8Array(N)
    for (let i = 0; i < N; i++) { U[i] = G[i] === 1 ? 1 : 0; nU[i] = 1 - U[i]; O[i] = G[i] === 5 ? 1 : 0 }
    const dIn = K.edt(nU, W, W), dOut = K.edt(U, W, W), dO = K.edt(O, W, W)
    const sd = new Float32Array(N); for (let i = 0; i < N; i++) sd[i] = U[i] ? dIn[i] : -dOut[i]
    S.sd = sd; S.dO = dO; S.U = U
    // 윗면 칸마다 「가장 가까운 바깥 칸」의 종류(너비 우선 · 바깥 칸은 제 종류) — 고갯길 맵에서 경계 옆이 숲·길·벼랑인지 가른다
    const NC = new Uint8Array(N); let fr = []
    for (let i = 0; i < N; i++) if (!U[i]) { NC[i] = G[i]; const x = i % W; if ((x > 0 && U[i - 1]) || (x < W - 1 && U[i + 1]) || (i >= W && U[i - W]) || (i + W < N && U[i + W])) fr.push(i) }
    while (fr.length) { const nf = []; for (const p of fr) { const x = p % W; for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < N && U[n] && !NC[n]) { NC[n] = NC[p]; nf.push(n) } } fr = nf }
    S.NC = NC
    const ncCnt = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < N; i++) if (U[i] && dIn[i] <= 1.5) ncCnt[NC[i]]++
    return { cnt, filled, BOT, ncCnt }
  }, MOVE, SLOPE_KEEP, HIGH)
  say(`윗면 경계 칸의 바깥 이웃 종류(미정·윗면·길·남벼랑·옆벼랑·비탈·숲) ${g1.ncCnt}`)
  say(`도면 칸 수(미정·윗면·낮은땅·남벼랑·옆벼랑·비탈·숲) ${g1.cnt} · 메운 칸 ${g1.filled} · 아래 테두리 줄 ${g1.BOT}~ 은 윗줄로 이음`)

  // ── 2. 그림 색 판정 (반 크기) ─────────────────────────────────
  await c.load('art', HALF)
  const fit = await c.run((MOVE, SLOPE_KEEP, HIGH) => {
    const S = window.S, K = window.K, W = 1920, N = W * W
    const d = K.px(S.art).data; delete S.art
    const R = new Float32Array(N), Gc = new Float32Array(N), B = new Float32Array(N)
    for (let i = 0; i < N; i++) { R[i] = d[i * 4]; Gc[i] = d[i * 4 + 1]; B[i] = d[i * 4 + 2] }
    const bl = (a, r) => K.boxBlur(K.boxBlur(a, W, W, r), W, W, r)
    // 흐림은 좁게(반 px 1·3) — 넓으면 좁은 옆 벼랑·돌기둥 면이 둘레 풀과 섞여 윗면으로 잡힌다(첫 굽기 20~30 px 넘침)
    const planes = [1, 3].map((r) => [bl(R, r), bl(Gc, r), bl(B, r)])
    const base = (i) => { const o = []; for (const [r, g, b] of planes) { o.push((0.299 * r[i] + 0.587 * g[i] + 0.114 * b[i]) / 255, (r[i] - b[i]) / 255, (g[i] - b[i]) / 255) } return o }
    const phi = (i) => { const v = base(i); return [1, ...v, ...v.map((x) => x * x), v[0] * v[1], v[0] * v[2], v[1] * v[2], v[3] * v[4], v[3] * v[5], v[4] * v[5]] }
    const sd = S.sd, dO = S.dO, G = S.G, m = MOVE / 2, keep = SLOPE_KEEP / 2
    // 배울 칸: 도면 윗면 안 (판 44~70) = 1 · 도면 밖 (판 −44~−70) = 0 · 도면 벼랑 면 = 0 · 비탈 둘레는 뺌
    const X = [], Y = []
    let ni = 0, no = 0, nr = 0
    const NC = S.NC
    for (let i = 0; i < N; i += 7) {
      if (dO[i] <= keep + 5) continue
      const s = sd[i]
      if (HIGH) {
        if (G[i] === 1 && s >= 22 && s <= m) { X.push(phi(i)); Y.push(1); ni++ }
        else if (G[i] !== 1 && G[i] !== 5 && s <= -22 && s >= -m) { X.push(phi(i)); Y.push(0); no++ }
        else if ((G[i] === 3 || G[i] === 4) && s <= -4 && s >= -26) { X.push(phi(i)); Y.push(0); nr++ }
        continue
      }
      // 고갯길: 윗면 = 벼랑·길 옆 윗면 안쪽 · 아님 = 벼랑 면 + 숲 (길 바닥 풀은 윗면 풀과 같은 색이라 배우지 않는다)
      if (G[i] === 1 && s >= 22 && s <= m && NC[i] !== 6) { X.push(phi(i)); Y.push(1); ni++ }
      else if (G[i] === 6 && s <= -22 && s >= -m) { X.push(phi(i)); Y.push(0); no++ }
      else if ((G[i] === 3 || G[i] === 4) && s <= -4 && s >= -26) { X.push(phi(i)); Y.push(0); nr++ }
    }
    const F = X[0].length, n = X.length
    const mu = new Array(F).fill(0), sg = new Array(F).fill(1)
    for (let f = 1; f < F; f++) { let s = 0, s2 = 0; for (const x of X) { s += x[f]; s2 += x[f] * x[f] } mu[f] = s / n; sg[f] = Math.sqrt(Math.max(1e-9, s2 / n - mu[f] * mu[f])) }
    const Z = X.map((x) => x.map((v, f) => (f === 0 ? 1 : (v - mu[f]) / sg[f])))
    const n1 = Y.filter((y) => y === 1).length, wt = Y.map((y) => (y === 1 ? n / (2 * n1) : n / (2 * (n - n1))))
    let w = new Array(F).fill(0)
    const sig = (z) => 1 / (1 + Math.exp(-z))
    for (let it = 0; it < 12; it++) {
      const H = Array.from({ length: F }, () => new Array(F).fill(0)), gr = new Array(F).fill(0)
      for (let k = 0; k < n; k++) {
        const z = Z[k]; let s = 0; for (let f = 0; f < F; f++) s += w[f] * z[f]
        const p = sig(s), a = wt[k] * p * (1 - p), e = wt[k] * (Y[k] - p)
        for (let f = 0; f < F; f++) { gr[f] += e * z[f]; const az = a * z[f]; for (let h = f; h < F; h++) H[f][h] += az * z[h] }
      }
      for (let f = 0; f < F; f++) { H[f][f] += 1; for (let h = 0; h < f; h++) H[f][h] = H[h][f] }
      const step = K.solve(H, gr, F); w = w.map((v, f) => v + step[f])
    }
    let ok = 0; const okBy = [0, 0]; const nBy = [0, 0]
    for (let k = 0; k < n; k++) { let s = 0; for (let f = 0; f < F; f++) s += w[f] * Z[k][f]; const yhat = s > 0 ? 1 : 0; nBy[Y[k]]++; if (yhat === Y[k]) { ok++; okBy[Y[k]]++ } }
    // 띠 안 확률
    const P = new Float32Array(N).fill(-1)
    for (let i = 0; i < N; i++) {
      if (Math.abs(sd[i]) > m) continue
      const x = phi(i); let s = 0; for (let f = 0; f < F; f++) s += w[f] * (f === 0 ? 1 : (x[f] - mu[f]) / sg[f])
      P[i] = sig(s)
    }
    S.P = P
    return { ni, no, nr, F, acc: ok / n, acc1: okBy[1] / nBy[1], acc0: okBy[0] / nBy[0] }
  }, MOVE, SLOPE_KEEP, HIGH)
  say(`색 판정 배움: 윗면 ${fit.ni} · 바깥 ${fit.no} · 벼랑 면 ${fit.nr} · 특징 ${fit.F} · 맞힘 ${(fit.acc * 100).toFixed(1)}% (윗면 ${(fit.acc1 * 100).toFixed(1)} · 아님 ${(fit.acc0 * 100).toFixed(1)})`)

  // ── 3. 가면 (반 크기) → 매끈하게 ─────────────────────────────
  const mk3 = await c.run((MOVE, SLOPE_KEEP, HIGH) => {
    const S = window.S, K = window.K, W = 1920, N = W * W, m = MOVE / 2, keep = SLOPE_KEEP / 2
    const sd = S.sd, dO = S.dO, U = S.U, P = S.P
    const M = new Uint8Array(N)
    let slopeCells = 0
    const NC = S.NC, ncRule = [0, 0, 0, 0, 0, 0, 0]
    for (let i = 0; i < N; i++) {
      if (!HIGH && Math.abs(sd[i]) <= m && dO[i] > keep) {
        // 고갯길: 바깥 이웃이 숲 → 도면 그대로(나무 꼭대기가 윗면 위로 걸쳐 그려짐 · 숲엔 병사가 없어 가릴 일도 없음)
        //         길·비탈 → 도면 윗면 안에서 그림이 「아니다」 할 때만 줄임(길 풀은 윗면 풀과 같은 색이라 늘리지 않음)
        //         벼랑 → 그림 색으로 양쪽
        const k = NC[i]; ncRule[k]++
        if (k === 6) M[i] = U[i]
        else if (k === 3 || k === 4) M[i] = P[i] > 0.5 ? 1 : 0
        else M[i] = U[i] && P[i] > 0.5 ? 1 : 0
        continue
      }
      if (sd[i] > m) M[i] = 1
      else if (sd[i] < -m) M[i] = 0
      // 비탈 둘레: 도면 윗면 안에서만 · 그림이 바위라 하면 뺀다(늘리지는 않음 — 비탈 풀이 윗면으로 잡히지 않게)
      else if (dO[i] <= keep) { M[i] = U[i] && P[i] > 0.5 ? 1 : 0; slopeCells++ }
      else M[i] = P[i] > 0.5 ? 1 : 0
    }
    const r1 = K.comps(M, W, W, 1, (mem) => mem.some((p) => sd[p] > 10) && mem.length >= 150)
    const r0 = K.comps(M, W, W, 0, (mem) => mem.some((p) => sd[p] < -10) && mem.length >= 150)
    // 다수결 흐림 두 번 (판 반지름 6) — 풀결 들쭉날쭉을 다듬는다
    let f = new Float32Array(N); for (let i = 0; i < N; i++) f[i] = M[i]
    for (let k = 0; k < 2; k++) { f = K.boxBlur(f, W, W, 3); for (let i = 0; i < N; i++) f[i] = f[i] > 0.5 ? 1 : 0 }
    // 띠 밖은 도면 그대로 다시 못 박음 · 비탈 칸은 늘 0
    for (let i = 0; i < N; i++) { if (sd[i] > m) f[i] = 1; else if (sd[i] < -m || S.G[i] === 5) f[i] = 0; else if (!HIGH && NC[i] === 6) f[i] = U[i] }
    const M2 = new Uint8Array(N); for (let i = 0; i < N; i++) M2[i] = f[i]
    const r1b = K.comps(M2, W, W, 1, (mem) => mem.some((p) => sd[p] > 10) && mem.length >= 150)
    const r0b = K.comps(M2, W, W, 0, (mem) => mem.some((p) => sd[p] < -10) && mem.length >= 150)
    for (let i = 0; i < N; i++) f[i] = M2[i]
    S.F = K.boxBlur(f, W, W, 1)
    // 경계가 도면 경계에서 얼마나 옮겨졌나(판 px) · 구역별
    const zones = [['위 y<1280', 0, 640], ['가운데', 640, 1280], ['아래 y≥2560', 1280, W]]
    const out = {}
    let changed = 0; for (let i = 0; i < N; i++) if (M2[i] !== U[i]) changed++
    for (const [nm, y0, y1] of zones) {
      const v = [], vs = []
      for (let y = Math.max(1, y0); y < Math.min(W - 1, y1); y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (M2[i] && (!M2[i - 1] || !M2[i + 1] || !M2[i - W] || !M2[i + W])) { v.push(Math.abs(sd[i]) * 2); vs.push(sd[i] * 2) } }
      out[nm] = { n: v.length, med: K.pct(v, 0.5), p90: K.pct(v, 0.9), max: v.length ? Math.max(...v) : null, signedMed: K.pct(vs, 0.5) }
    }
    S.M2 = M2
    delete S.P
    // 벼랑 옆에서 옮길 수 있는 끝(±70)에 닿은 경계 칸 수 — 많으면 그림과 도면이 70 넘게 어긋난 것
    let capHit = 0, capAll = 0
    for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (M2[i] && (!M2[i - 1] || !M2[i + 1] || !M2[i - W] || !M2[i + W]) && (HIGH || NC[i] === 3 || NC[i] === 4)) { capAll++; if (Math.abs(sd[i]) >= m - 2) capHit++ } }
    return { slopeCells, r1, r0, r1b, r0b, changedBoardPx: changed * 4, moved: out, ncRule, capHit, capAll }
  }, MOVE, SLOPE_KEEP, HIGH)
  say(`가면(반 크기): 비탈 둘레 도면 그대로 ${mk3.slopeCells} 칸 · 섬 지움 윗면 ${JSON.stringify(mk3.r1)} 구멍 ${JSON.stringify(mk3.r0)} · 다듬은 뒤 ${JSON.stringify(mk3.r1b)} ${JSON.stringify(mk3.r0b)} · 도면과 다른 넓이 ${mk3.changedBoardPx} 판px²`)
  if (!HIGH) say(`띠 안 칸의 규칙(바깥 이웃 · 미정·윗면·길·남벼랑·옆벼랑·비탈·숲) ${mk3.ncRule} · 벼랑 옆 경계 ${mk3.capAll} 칸 중 ±70 끝에 닿음 ${mk3.capHit}`)
  say(`경계가 도면 경계에서 옮겨진 거리(판 px · + 는 도면 윗면 안쪽으로 물러남) ${JSON.stringify(mk3.moved)}`)

  // ── 4. 판 크기로 · 깃 · 띠만 남김 · 자르기 ─────────────────────
  const box = await c.run((BOARD, FEATHER, BAND) => {
    const S = window.S, K = window.K, W = 1920, BW = BOARD, N = BW * BW, F = S.F
    const Bm = new Uint8Array(N), nB = new Uint8Array(N)
    for (let y = 0; y < BW; y++) {
      const fy = Math.min(W - 1, Math.max(0, (y + 0.5) / 2 - 0.5)), y0 = Math.floor(fy), y1 = Math.min(W - 1, y0 + 1), ty = fy - y0
      for (let x = 0; x < BW; x++) {
        const fx = Math.min(W - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), x0 = Math.floor(fx), x1 = Math.min(W - 1, x0 + 1), tx = fx - x0
        const v = (F[y0 * W + x0] * (1 - tx) + F[y0 * W + x1] * tx) * (1 - ty) + (F[y1 * W + x0] * (1 - tx) + F[y1 * W + x1] * tx) * ty
        const i = y * BW + x; Bm[i] = v > 0.5 ? 1 : 0; nB[i] = 1 - Bm[i]
      }
    }
    delete S.F
    const dIn = K.edt(nB, BW, BW)
    const A = new Uint8Array(N)
    let x0 = BW, y0 = BW, x1 = -1, y1 = -1
    // 안쪽: 깃 반쪽(밖으로 2 px 은 아래에서) · 띠 밖은 0
    for (let i = 0; i < N; i++) {
      if (!Bm[i]) continue
      const din = dIn[i] - 0.5
      if (BAND > 0 && din > BAND) continue
      A[i] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + din / FEATHER)))
    }
    const dOut = K.edt(Bm, BW, BW)
    for (let i = 0; i < N; i++) {
      if (Bm[i]) continue
      const dout = dOut[i] - 0.5
      A[i] = Math.round(255 * Math.min(1, Math.max(0, 0.5 - dout / FEATHER)))
    }
    for (let y = 0; y < BW; y++) for (let x = 0; x < BW; x++) if (A[y * BW + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    x0 -= x0 % 2; y0 -= y0 % 2; x1 += 1; y1 += 1; if ((x1 - x0) % 2) x1++; if ((y1 - y0) % 2) y1++
    x1 = Math.min(BW, x1); y1 = Math.min(BW, y1)
    S.A = A; S.Bm = Bm
    let n = 0, part = 0; for (let i = 0; i < N; i++) if (A[i]) { n++; if (A[i] < 255) part++ }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, nonzero: n, partial: part }
  }, BOARD, FEATHER, BAND)
  say(`가면(판 크기): 상자 x ${box.x} y ${box.y} w ${box.w} h ${box.h} · 알파>0 ${box.nonzero} 칸 · 깃(0<알파<255) ${box.partial} 칸 · 띠 ${BAND}`)

  await c.load('full', FULL)
  await c.run((bx) => {
    const S = window.S, K = window.K, BW = 3840
    const id = K.ctx(S.full).getImageData(bx.x, bx.y, bx.w, bx.h); delete S.full
    const d = id.data, CA = new Uint8Array(bx.w * bx.h)
    for (let y = 0; y < bx.h; y++) for (let x = 0; x < bx.w; x++) { const a = S.A[(bx.y + y) * BW + bx.x + x], k = y * bx.w + x; d[k * 4 + 3] = a; CA[k] = a; if (!a) { d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = 0 } }
    const cv = K.mk(bx.w, bx.h); K.ctx(cv).putImageData(id, 0, 0)
    S.cover = cv; S.CA = CA
    S.coverHalf = K.scale(cv, bx.w / 2, bx.h / 2)
    return true
  }, box)
  const LIMIT = 2.5 * 1024 * 1024
  const qs = await c.run(async () => {
    const out = []
    for (const q of [0.85, 0.9, 0.95]) { const a = await new Promise((r) => window.S.cover.toBlob(r, 'image/webp', q)), b = await new Promise((r) => window.S.coverHalf.toBlob(r, 'image/webp', q)); out.push([q, a.size, b.size]) }
    return out
  })
  let pick = qs[0]
  for (const e of qs) if (e[1] + e[2] <= LIMIT) pick = e
  const Q = pick[0]
  say(`가면 webp q 후보 [q, 판, 반] ${JSON.stringify(qs)} → q=${Q} (둘 합 ${pick[1] + pick[2]} ≤ ${LIMIT})`)
  const sizes = {}
  const COVER = join(OUT, `${MAP}-cover.webp`), COVER_H = join(OUT, `${MAP}-cover@half.webp`)
  sizes.cover = await c.save('cover', COVER, 'image/webp', Q)
  sizes.coverHalf = await c.save('coverHalf', COVER_H, 'image/webp', Q)
  // 알파가 살았나: 저장한 것을 다시 읽어 견줌
  await c.load('chk', COVER)
  const chk = await c.run(() => {
    const S = window.S, K = window.K, d = K.px(S.chk).data, CA = S.CA, src = K.px(S.cover).data
    let mx = 0, sum = 0, n = 0, rgb = 0, nr = 0, edgeBad = 0
    for (let i = 0; i < CA.length; i++) { const e = Math.abs(d[i * 4 + 3] - CA[i]); mx = Math.max(mx, e); sum += e; n++; if (e > 8) edgeBad++; if (CA[i] === 255) { rgb += (Math.abs(d[i * 4] - src[i * 4]) + Math.abs(d[i * 4 + 1] - src[i * 4 + 1]) + Math.abs(d[i * 4 + 2] - src[i * 4 + 2])) / 3; nr++ } }
    delete S.chk
    return { alphaMax: mx, alphaMean: sum / n, alphaOver8: edgeBad, rgbMean: rgb / nr }
  })
  say(`다시 읽은 가면: 알파 차 최대 ${chk.alphaMax} · 평균 ${chk.alphaMean.toFixed(3)} · 8 넘게 다른 칸 ${chk.alphaOver8} · 불투명 칸 RGB 평균 차 ${chk.rgbMean.toFixed(2)}`)

  const ATK = join(OUT, 'high-attack.webp'), ATK_H = join(OUT, 'high-attack@half.webp'), ATK_C = join(OUT, 'high-attack-cover.webp'), ATK_CH = join(OUT, 'high-attack-cover@half.webp')
  if (!HIGH) {
    // ── 고갯길: terrain.json 의 이 맵 항목에 cover 만 넣는다(다른 항목은 그대로) ──
    const jp = join(OUT, 'terrain.json'), doc = JSON.parse(readFileSync(jp, 'utf8'))
    const ent = doc.maps?.find((m) => m.id === MAP)
    if (ent === undefined) throw new Error(`terrain.json 에 ${MAP} 항목이 없다 — terrain-stitch.mjs --map=${MAP} 먼저`)
    ent.cover = {
      file: `field-high/${MAP}-cover.webp`, half: `field-high/${MAP}-cover@half.webp`, x: box.x, y: box.y, w: box.w, h: box.h, band: BAND,
      feather: FEATHER, webpQ: Q, bytes: sizes.cover, halfBytes: sizes.coverHalf,
      note: '판 px 상자 · 반 크기 그림은 x,y,w,h ×0.5 자리 · 윗면(밝은 연두) 화소만 — 숲·고갯길 바닥·벼랑 면·비탈 뺌 · 경계에서 안쪽 band px 띠만 남김(그 안쪽은 투명) · 그리는 차례: 낮은 땅 병사 → cover → 윗면 병사',
      edgeRule: '도면 경계 ±70 판px 띠 안에서만 그림 색으로 옮김 · 바깥 이웃이 숲이면 도면 그대로 · 길·비탈이면 줄이기만 · 벼랑이면 양쪽',
      made: '2026-12-02 tools/terrain-cover.mjs',
    }
    writeFileSync(jp, JSON.stringify(doc, null, 1) + '\n')
    say(`terrain.json: ${MAP} 에 cover 넣음`)
  } else {
  // ── 5. 좌우 뒤집은 판 (적이 위) ──────────────────────────────
  const oldMeta = JSON.parse(readFileSync(join(OUT, 'terrain.json'), 'utf8'))
  const imgQ = oldMeta.image?.webpQ ?? oldMeta.maps?.[0]?.image?.webpQ ?? 0.9
  await c.load('flip', FULL, true)
  sizes.attack = await c.save('flip', ATK, 'image/webp', imgQ)
  await c.run(() => { delete window.S.flip; return true })
  await c.load('flip', HALF, true)
  sizes.attackHalf = await c.save('flip', ATK_H, 'image/webp', imgQ)
  await c.run(() => {
    const S = window.S, K = window.K
    delete S.flip
    const fl = (src) => { const o = K.mk(src.width, src.height), x = K.ctx(o); x.setTransform(-1, 0, 0, 1, src.width, 0); x.drawImage(src, 0, 0); return o }
    S.coverF = fl(S.cover); S.coverHalfF = fl(S.coverHalf)
    return true
  })
  sizes.attackCover = await c.save('coverF', ATK_C, 'image/webp', Q)
  sizes.attackCoverHalf = await c.save('coverHalfF', ATK_CH, 'image/webp', Q)
  const mbox = { x: BOARD - box.x - box.w, y: box.y, w: box.w, h: box.h }
  say(`뒤집은 판: 그림 q=${imgQ} · 가면 상자 x ${mbox.x} y ${mbox.y} · 크기 ${JSON.stringify(sizes)}`)

  // ── terrain.json (maps 꼴) ──────────────────────────────────
  const prev = oldMeta.maps ? oldMeta.maps.find((m) => m.id === 'high-defend') : oldMeta
  const base0 = { ...prev }
  delete base0.cover
  const coverMeta = (file, half, b, bytes, halfBytes) => ({
    file, half, x: b.x, y: b.y, w: b.w, h: b.h, band: BAND,
    feather: FEATHER, webpQ: Q, bytes, halfBytes,
    note: '판 px 상자 · 반 크기 그림은 x,y,w,h ×0.5 자리 · 윗면 화소만(벼랑 면·비탈 뺌) · 경계에서 안쪽 band px 띠만 남김(그 안쪽은 투명) · 그리는 차례: 낮은 땅 병사 → cover → 윗면 병사',
    made: '2026-12-02 tools/terrain-cover.mjs',
  })
  const defend = { id: 'high-defend', ...base0, cover: coverMeta('field-high/high-defend-cover.webp', 'field-high/high-defend-cover@half.webp', box, sizes.cover, sizes.coverHalf) }
  const attack = {
    id: 'high-attack', mirrorOf: 'high-defend', mirror: 'x', map: 'high', side: 'attack',
    sideNote: '공격 쪽 = 적이 위(오른쪽 높은 땅) · high-defend 를 좌우로 뒤집은 그림(판 x → 3840 − x)',
    lightNote: '빛 방향도 함께 뒤집혀 그림자가 반대로 진다(감수)',
    board: BOARD,
    image: { file: 'field-high/high-attack.webp', w: BOARD, h: BOARD, webpQ: imgQ, bytes: sizes.attack },
    half: { file: 'field-high/high-attack@half.webp', w: BOARD / 2, h: BOARD / 2, scale: 0.5, bytes: sizes.attackHalf, use: '폰용 · 그림 px = 판 px × 0.5' },
    fit: { note: '그림 px = 판 px · 왼위 (0,0) · 반 크기는 ×0.5', originX: 0, originY: 0, pxPerBoard: 1 },
    riseBoardPx: base0.riseBoardPx ?? RISE,
    made: '2026-12-02 tools/terrain-cover.mjs (high-defend 좌우 뒤집음 · 다시 webp)',
    cover: coverMeta('field-high/high-attack-cover.webp', 'field-high/high-attack-cover@half.webp', mbox, sizes.attackCover, sizes.attackCoverHalf),
  }
  // 다른 맵(고갯길 등) 항목은 그대로 둔다
  const others = (oldMeta.maps ?? []).filter((m) => m.id !== 'high-defend' && m.id !== 'high-attack')
  const meta = { version: 2, board: BOARD, note: oldMeta.note ?? 'maps[] = 맵·배치마다 한 항목 · id 로 찾는다 · mirrorOf 는 그 항목을 좌우로 뒤집은 판', maps: [defend, attack, ...others] }
  writeFileSync(join(OUT, 'terrain.json'), JSON.stringify(meta, null, 1) + '\n')
  say('terrain.json 씀 (high 둘 + 다른 맵 ' + others.length + ')')
  }

  // ── 6. 미리보기 ─────────────────────────────────────────────
  await c.load('full', FULL)
  if (!HIGH) { await passPreview(box) } else {
  const crops = [
    ['북쪽 턱 A (곶 북면)', 1660, 720],
    ['북쪽 턱 D (골 바닥)', 1080, 2020],
    ['북쪽 턱 B', 1370, 2700],
    ['북쪽 턱 C (아래)', 1400, 3360],
    ['비탈 1', 1610, 960],
    ['비탈 2', 1260, 1420],
  ]
  const bars = await c.run((box, crops, BW_, BH_) => {
    const S = window.S, K = window.K, BW = 3840, A = S.A
    const label = (x, t, X, Y, sz = 18) => { x.font = `bold ${sz}px sans-serif`; x.fillStyle = '#000c'; x.fillText(t, X + 1, Y + 1); x.fillStyle = '#fff'; x.fillText(t, X, Y) }
    const red = (src) => { const o = K.mk(src.width, src.height), x = K.ctx(o); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ff2020'; x.fillRect(0, 0, o.width, o.height); return o }
    const coverR = red(S.cover)
    const SW = 2880, SH = 30 + 960 + 40 + 480 + 34 + 480 + 10
    const sheet = K.mk(SW, SH), sx = K.ctx(sheet)
    sx.fillStyle = '#111'; sx.fillRect(0, 0, SW, SH)
    const sc = 960 / BW
    // (가)
    sx.drawImage(K.scale(S.full, 960, 960), 0, 30)
    sx.globalAlpha = 0.55; sx.drawImage(coverR, box.x * sc, 30 + box.y * sc, box.w * sc, box.h * sc); sx.globalAlpha = 1
    label(sx, '(가) 풍경 + 가면(빨강 반투명)', 8, 22)
    // (나) 체크무늬 위 가면만
    for (let y = 0; y < 960; y += 16) for (let x = 0; x < 960; x += 16) { sx.fillStyle = ((x + y) / 16) % 2 ? '#bbb' : '#eee'; sx.fillRect(960 + x, 30 + y, 16, 16) }
    sx.drawImage(S.coverHalf, 960 + box.x * sc, 30 + box.y * sc, box.w * sc, box.h * sc)
    label(sx, '(나) 가면만 (체크무늬 = 투명)', 968, 22)
    // (라) 뒤집은 판 + 뒤집은 가면
    const fl = K.mk(960, 960), fx = K.ctx(fl); fx.setTransform(-1, 0, 0, 1, 960, 0); fx.drawImage(K.scale(S.full, 960, 960), 0, 0)
    sx.drawImage(fl, 1920, 30)
    const cf = K.mk(coverR.width, coverR.height), cfx = K.ctx(cf); cfx.setTransform(-1, 0, 0, 1, cf.width, 0); cfx.drawImage(coverR, 0, 0)
    sx.globalAlpha = 0.55; sx.drawImage(cf, 1920 + (BW - box.x - box.w) * sc, 30 + box.y * sc, box.w * sc, box.h * sc); sx.globalAlpha = 1
    label(sx, '(라) 뒤집은 판 high-attack + 뒤집은 가면(빨강)', 1928, 22)
    // (다) 조각들
    const aAt = (x, y) => (x < 0 || y < 0 || x >= BW || y >= BW ? 0 : A[y * BW + x])
    const inB = (x, y) => (x < 0 || y < 0 || x >= BW || y >= BW ? 0 : S.Bm[y * BW + x])
    const info = []
    const Y1 = 30 + 960 + 40, Y2 = Y1 + 480 + 34
    crops.forEach(([t, X, Y], k) => {
      const bl = []
      // 북쪽 턱: 위가 가면 밖 · 아래가 가면 안 → 발을 턱 선 아래 8~32 에 (아랫부분이 가려져야 함)
      let j = 0
      for (let x = X + 24; x < X + 470; x += 34) {
        for (let y = Y + 50; y < Y + 440; y++) if (!inB(x, y - 1) && inB(x, y) && inB(x, y + 12) && !inB(x, y - 30)) { const off = [8, 16, 24, 32][j++ % 4]; bl.push({ x, foot: y + off, kind: 'N', off }); break }
      }
      // 남쪽 턱(벼랑 앞): 위가 가면 안 · 아래가 밖 → 발을 턱 선 아래 50·80 (벼랑 앞 낮은 땅 · 가려지면 안 됨)
      let m = 0
      for (let x = X + 41; x < X + 470; x += 68) {
        for (let y = Y + 30; y < Y + 380; y++) if (inB(x, y - 1) && !inB(x, y) && !inB(x, y + 20) && inB(x, y - 20)) { const off = [50, 80][m++ % 2]; bl.push({ x, foot: y + off, kind: 'S', off }); break }
      }
      const drawBars = (cx) => { for (const b of bl) { cx.fillStyle = b.kind === 'N' ? '#2a62ff' : '#21b8ff'; cx.fillRect(b.x - X - BW_ / 2, b.foot - Y - BH_, BW_, BH_); cx.strokeStyle = '#06123a'; cx.lineWidth = 1; cx.strokeRect(b.x - X - BW_ / 2 + 0.5, b.foot - Y - BH_ + 0.5, BW_ - 1, BH_ - 1) } }
      // 위: 풍경 → 막대 → 가면
      const a = K.mk(480, 480), ax = K.ctx(a)
      ax.drawImage(S.full, X, Y, 480, 480, 0, 0, 480, 480); drawBars(ax); ax.drawImage(S.cover, box.x - X, box.y - Y)
      sx.drawImage(a, k * 480, Y1)
      label(sx, `(다${k + 1}) ${t} (${X},${Y})`, k * 480 + 6, Y1 - 10, 16)
      // 아래: 풍경 + 막대 + 가면 빨강 반투명
      const b = K.mk(480, 480), bx2 = K.ctx(b)
      bx2.drawImage(S.full, X, Y, 480, 480, 0, 0, 480, 480); drawBars(bx2); bx2.globalAlpha = 0.45; bx2.drawImage(coverR, box.x - X, box.y - Y); bx2.globalAlpha = 1
      sx.drawImage(b, k * 480, Y2)
      label(sx, `위와 같은 자리 · 가면 빨강`, k * 480 + 6, Y2 - 10, 16)
      // 막대마다 가려진 비율(아랫부분부터)
      for (const q of bl) { let hid = 0; for (let yy = q.foot - BH_; yy < q.foot; yy++) if (aAt(q.x, yy) >= 128) hid++; q.hidden = hid }
      info.push({ t, X, Y, bars: bl.map((q) => `${q.kind}${q.off}@${q.x},${q.foot}:${q.hidden}`) })
    })
    S.sheet = sheet
    // 낱장: 벼랑 줄 세 토막(1400×1300 1:1) · 가면 빨강 35% + 가면 0.5 선(빨강) + 도면 경계(하늘)
    const G = S.G
    const zs = [[900, 0], [900, 1270], [900, 2540]]
    zs.forEach(([X, Y], k) => {
      const z = K.mk(1400, 1300), zx = K.ctx(z)
      zx.drawImage(S.full, X, Y, 1400, 1300, 0, 0, 1400, 1300)
      zx.globalAlpha = 0.3; zx.drawImage(coverR, box.x - X, box.y - Y); zx.globalAlpha = 1
      const id = zx.getImageData(0, 0, 1400, 1300), d = id.data
      for (let y = 1; y < 1299; y++) for (let x = 1; x < 1399; x++) {
        const gx = X + x, gy = Y + y, i = (y * 1400 + x) * 4
        const b0 = inB(gx, gy)
        if (b0 && (!inB(gx - 1, gy) || !inB(gx + 1, gy) || !inB(gx, gy - 1) || !inB(gx, gy + 1))) { d[i] = 255; d[i + 1] = 30; d[i + 2] = 30 }
        const hx = gx >> 1, hy = gy >> 1, u = G[hy * 1920 + hx] === 1
        if ((gx % 2 === 0) && (gy % 2 === 0) && u && hx > 0 && hy > 0 && hx < 1919 && hy < 1919 && (G[hy * 1920 + hx - 1] !== 1 || G[hy * 1920 + hx + 1] !== 1 || G[(hy - 1) * 1920 + hx] !== 1 || G[(hy + 1) * 1920 + hx] !== 1)) { d[i] = 40; d[i + 1] = 230; d[i + 2] = 255 }
      }
      zx.putImageData(id, 0, 0)
      S['z' + k] = z
    })
    return info
  }, box, crops, BAR_W, BAR_H)
  for (const b of bars) say(`막대 ${b.t}: ${b.bars.join(' ')}`)
  await c.save('sheet', join(PREV_DIR, 'cover-preview.png'))
  for (const k of [0, 1, 2]) await c.save('z' + k, join(PREV_DIR, `cover-edge-z${k + 1}.png`))
  for (const [k, p] of Object.entries({ attack: ATK, attackHalf: ATK_H, attackCover: ATK_C, attackCoverHalf: ATK_CH })) sizes[k] = statSync(p).size
  }
  for (const [k, p] of Object.entries({ cover: COVER, coverHalf: COVER_H })) sizes[k] = statSync(p).size
  say('크기 ' + JSON.stringify(sizes))
  writeFileSync(join(PREV_DIR, HIGH ? 'cover-log.txt' : `${MAP}-cover-log.txt`), log.join('\n') + '\n')
} finally { await c.close() }
