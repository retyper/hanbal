/**
 * 고지 맵 풍경 이어 붙이기 (12-02) — 그림 담당이 세밀하게 다시 그린 아홉 조각을 3840×3840 한 장으로 잇는다.
 *   node tools/terrain-stitch.mjs [조각 폴더=D:/에셋창고/terr-1202/tiles] [--probe] [--force]
 *   고갯길(12-02): node tools/terrain-stitch.mjs --map=pass-defend --tiles=D:/에셋창고/terr-1202/tiles-PS1 --whole=D:/에셋창고/terr-1202/PS1.png --guide=D:/에셋창고/tmp/guide/pass-defend.png --shift-y=88
 *     (pass-attack 은 tiles-PS2 · PS2.png · pass-attack.png) · 출력 <맵>.webp · <맵>@half.webp · terrain.json maps[] 의 그 항목만 · 미리보기 <맵>-preview.png · <맵>-q-check.png
 *     --shift-y: 원본 그림이 도면보다 위로 밀려 그려졌을 때 아래로 미는 판 px (PS1·PS2 둘 다 88 · 맨 위 숲 띠를 늘려 메움)
 * 조각 자리: 조각 r,c 는 판 (c×1216, r×1216) 에서 1408×1408 을 덮는다 (이웃끼리 192 겹침 · 1216×2+1408 = 3840).
 * 하는 일
 *   1. hi-r<r>c<c>.png 를 1408² 로 (lanczos3) · 같은 자리 흐린 원본 lo-r<r>c<c>.png 와 어긋남을 잰다
 *   2. 색 맞추기: 조각의 저주파 색(1/8 로 줄여 흐린 것)을 원본의 저주파 색으로 바꾼다(차를 더함) · 세밀한 결은 조각 것
 *   3. 겹친 192 띠: 두 그림 차가 가장 작은 길(동적 계획)을 이음 선으로 고르고 좁은 코사인 깃(FEATHER)으로 섞는다
 *      한 줄(가로 셋)을 먼저 잇고 → 세 줄을 세로로 잇는다(네 조각 모서리도 이 두 번에 섞인다)
 *   4. 출력 public/realm/field-high/high-defend.webp (3840²) · high-defend@half.webp (1920²) · terrain.json
 *   5. 도면(D:/에셋창고/tmp/guide/high-defend.png · 1920² = 판의 반)의 턱 선과 그림의 윗면 경계를 견준다
 *   6. 미리보기 D:/에셋창고/tmp/terr/high-preview.png (+ high-*.png 낱장)
 * 헤드리스 크롬 캔버스로 처리한다(이미지 npm 패키지 없음 · 임시 프로필은 D 드라이브). 있는 출력은 덮어쓰지 않는다(--force).
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs'
import { tmpdir as osTmp } from 'node:os'
import { join, resolve, extname, basename } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const opt = (k, d) => { const a = process.argv.find((s) => s.startsWith(`--${k}=`)); return a === undefined ? d : a.slice(k.length + 3) }
const FORCE = process.argv.includes('--force')
const PROBE = process.argv.includes('--probe')
// 맵 이름(12-02 고갯길부터): --map=pass-defend --tiles=… --whole=… --guide=… · 인자 없으면 예전처럼 high-defend
const MAP = opt('map', 'high-defend')
const KIND = MAP.split('-')[0] // high | pass
const SIDE = MAP.split('-')[1] ?? 'defend'
const IN = opt('tiles', args[0] ?? 'D:/에셋창고/terr-1202/tiles')
const GUIDE = opt('guide', MAP === 'high-defend' ? 'D:/에셋창고/tmp/guide/high-defend.png' : `D:/에셋창고/tmp/guide/${MAP}.png`)
const HG1 = opt('whole', 'D:/에셋창고/terr-1202/HG1.png')
const OUT = join(ROOT, 'public/realm/field-high')
const RIVER = join(ROOT, 'public/realm/field-riverfort/river.webp')
const PREV_DIR = 'D:/에셋창고/tmp/terr'
const PFX = MAP === 'high-defend' ? 'high' : MAP // 미리보기·기록 파일 앞머리
// --shift-y=88: 그림이 도면보다 위로 밀려 그려졌을 때 아래로 미는 판 px (12-02 고갯길 PS1·PS2 둘 다 −88 · 기본 0 = 고지 그대로)
const SHIFT_Y = Math.round(Number(opt('shift-y', '0')))
const SHIFT_TOP = 700 // 늘려 메울 맨 위 띠(판 px) — 고갯길 두 판 다 이 위는 숲뿐
if (!/^(high|pass)-(defend|attack)$/.test(MAP)) throw new Error('모르는 맵: ' + MAP)

const BOARD = 3840, TILE = 1408, STEP = 1216, OV = TILE - STEP // 192
const FEATHER = 24 // 이음 선 둘레 깃 폭(px)
const LP_DOWN = 8, LP_R = 5 // 저주파: 1/8 로 줄여 상자 흐림 반지름 5 세 번(판 px 로 약 ±70)
const RISE = 61 // 한 단 올림(판 px) — 그림 담당 기준

// 미리보기 자리 (판 px · 480² 칸의 왼위) — 맵마다 · (다) 이음 1:1 다섯 · (라)(마) 결 견줌 넷
const PREVIEW = {
  'high-defend': {
    ovLabel: '(나) 분홍 = 도면 턱 선 · 하늘 = 그림에서 찾은 윗면 경계',
    cuts: [['세로 이음 x≈1312 · 윗면', 1072, 500], ['세로 이음 x≈2528 · 낮은 땅', 2288, 2300], ['가로 이음 y≈1312 · 벼랑 가로지름', 1500, 1072], ['가로 이음 y≈2528 · 낮은 땅', 2900, 2288], ['네 조각 모서리 (1312,2528)', 1072, 2288]],
    extra: [['(라) 이 그림 낮은 땅', 3000, 1700], ['(라) 이 그림 윗면', 300, 300], ['(마) 벼랑', 1560, 900], ['(마) 벼랑', 1250, 3050]],
  },
  'pass-defend': {
    ovLabel: '(나) 분홍 = 도면 숲 경계 · 하늘 = 그림에서 찾은 숲 경계(밝은 풀 대 짙은 숲)',
    cuts: [['세로 이음 x≈1312 · 숲', 1072, 300], ['세로 이음 x≈1312 · 고갯길', 1072, 1700], ['가로 이음 y≈1312 · 고갯마루 동쪽 벼랑', 800, 1072], ['가로 이음 y≈2528 · 숲', 2900, 2288], ['네 조각 모서리 (2528,2528) · 숲', 2288, 2288]],
    extra: [['(라) 고갯길', 2000, 1800], ['(라) 윗면', 500, 1700], ['(마) 남쪽 벼랑(왼 팔)', 150, 1900], ['(마) 남쪽 벼랑(마루 끝)', 650, 2500]],
  },
  'pass-attack': {
    ovLabel: '(나) 분홍 = 도면 숲 경계 · 하늘 = 그림에서 찾은 숲 경계(밝은 풀 대 짙은 숲)',
    cuts: [['세로 이음 x≈2528 · 숲', 2288, 300], ['세로 이음 x≈2528 · 고갯길', 2288, 1700], ['가로 이음 y≈1312 · 고갯마루 서쪽 벼랑', 2600, 1072], ['가로 이음 y≈2528 · 숲', 500, 2288], ['네 조각 모서리 (1312,2528) · 숲', 1072, 2288]],
    extra: [['(라) 고갯길', 1000, 1800], ['(라) 윗면', 3000, 1700], ['(마) 남쪽 벼랑(오른 팔)', 3340, 1900], ['(마) 남쪽 벼랑(마루 끝)', 2800, 2480]],
  },
}

// ── 헤드리스 크롬 (terrain-art-kit.mjs 와 같은 틀) ───────────
const D_TMP = 'D:/에셋창고/tmp'
const tmpdir = () => (existsSync(D_TMP) ? D_TMP : osTmp())
const CHROMES = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function openChrome() {
  const exe = CHROMES.find((p) => existsSync(p))
  if (exe === undefined) throw new Error('크롬을 못 찾았다')
  const port = 9650 + Math.floor(Math.random() * 150)
  const prof = mkdtempSync(join(tmpdir(), 'stitch-'))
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
  const load = (name, path) => {
    const b64 = readFileSync(path).toString('base64')
    const mime = extname(path) === '.webp' ? 'image/webp' : 'image/png'
    return ev(`new Promise((res, rej) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0); (window.S ??= {})[${JSON.stringify(name)}] = c; res([im.width, im.height]) }; im.onerror = () => rej(new Error('그림 못 읽음 ${name}')); im.src = 'data:${mime};base64,${b64}' })`)
  }
  const save = async (name, outPath, type = 'image/png', q) => {
    if (existsSync(outPath) && !FORCE && !outPath.startsWith(PREV_DIR)) throw new Error('이미 있다(덮어쓰지 않음 · --force): ' + outPath)
    // 다른 맵의 출력은 --force 로도 덮지 않는다 (고갯길을 굽다가 high-* 를 건드리지 않게)
    if (resolve(outPath).startsWith(resolve(OUT)) && !basename(outPath).startsWith(MAP)) throw new Error('이 맵 파일이 아니다: ' + outPath)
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
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  const ctx = (c) => c.getContext('2d', { willReadFrequently: true })
  const px = (c) => ctx(c).getImageData(0, 0, c.width, c.height)
  const crop = (src, x, y, w, h) => { const c = mk(w, h); ctx(c).drawImage(src, x, y, w, h, 0, 0, w, h); return c }
  const scale = (src, w, h) => {
    let cur = src
    while (cur.width / 2 >= w && cur.height / 2 >= h) { const n = mk(Math.round(cur.width / 2), Math.round(cur.height / 2)); const x = ctx(n); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, n.width, n.height); cur = n }
    const o = mk(w, h); const x = ctx(o); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w, h); return o
  }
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
  /** 한 채널 평면(Float32 n×n)을 상자 흐림 (반지름 r · 가장자리 붙잡음) */
  const boxBlur = (a, W, H, r) => {
    const t = new Float32Array(W * H), o = new Float32Array(W * H)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let k = -r; k <= r; k++) s += a[y * W + Math.min(W - 1, Math.max(0, x + k))]; t[y * W + x] = s / (2 * r + 1) }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[Math.min(H - 1, Math.max(0, y + k)) * W + x]; o[y * W + x] = s / (2 * r + 1) }
    return o
  }
  /** RGBA 바이트 → 저주파 평면 셋 (1/f 상자 평균 → 상자 흐림 세 번) */
  const lowpass = (d, W, f, r) => {
    const n = W / f, planes = [0, 1, 2].map(() => new Float32Array(n * n))
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = (y * W + x) * 4, q = ((y / f) | 0) * n + ((x / f) | 0); planes[0][q] += d[p]; planes[1][q] += d[p + 1]; planes[2][q] += d[p + 2] }
    return planes.map((pl) => { for (let i = 0; i < pl.length; i++) pl[i] /= f * f; let b = pl; for (let k = 0; k < 3; k++) b = boxBlur(b, n, n, r); return b })
  }
  /** n×n 평면을 W×W 로 쌍선형 */
  const upAt = (pl, n, f, x, y) => {
    const fx = Math.min(n - 1, Math.max(0, (x + 0.5) / f - 0.5)), fy = Math.min(n - 1, Math.max(0, (y + 0.5) / f - 0.5))
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(n - 1, x0 + 1), y1 = Math.min(n - 1, y0 + 1), tx = fx - x0, ty = fy - y0
    return (pl[y0 * n + x0] * (1 - tx) + pl[y0 * n + x1] * tx) * (1 - ty) + (pl[y1 * n + x0] * (1 - tx) + pl[y1 * n + x1] * tx) * ty
  }
  const lum = (c) => { const d = px(c).data, N = c.width * c.height, o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; return o }
  /** 어긋남: b 를 (dx,dy) 만큼 밀어 a 와 견준 평균 |차| 가 가장 작은 정수 밀림 */
  const bestShift = (a, b, W, R, m, cx0 = 0, cy0 = 0, R0 = 0) => {
    let best = [0, 0, Infinity]
    for (let dy = cy0 - R; dy <= cy0 + R; dy++) for (let dx = cx0 - R; dx <= cx0 + R; dx++) {
      let s = 0, n = 0
      for (let y = m; y < W - m; y += 2) for (let x = m; x < W - m; x += 2) { s += Math.abs(a[y * W + x] - b[(y + dy) * W + x + dx]); n++ }
      s /= n; if (s < best[2]) best = [dx, dy, s]
    }
    return best
  }
  const stats = (d, N) => {
    const m = [0, 0, 0], v = [0, 0, 0]
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) m[c] += d[i * 4 + c]
    for (let c = 0; c < 3; c++) m[c] /= N
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) v[c] += (d[i * 4 + c] - m[c]) ** 2
    return { mean: m.map((x) => Math.round(x * 10) / 10), std: v.map((x) => Math.round(Math.sqrt(x / N) * 10) / 10) }
  }
  /** 띠 평균 RGB (x0..x1, y0..y1) */
  const bandMean = (d, W, x0, y0, x1, y1) => {
    const m = [0, 0, 0]; let n = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const p = (y * W + x) * 4; m[0] += d[p]; m[1] += d[p + 1]; m[2] += d[p + 2]; n++ }
    return m.map((v) => v / n)
  }
  /** 이음 선: cost[i*K + k] (i = 길이 방향 · k = 띠 안 0..K-1) · k 는 [lo, hi] 안 · 한 칸에 ±1 */
  const seamDP = (cost, N, K, lo, hi) => {
    const acc = new Float32Array(N * K).fill(Infinity), from = new Int8Array(N * K)
    for (let k = lo; k <= hi; k++) acc[k] = cost[k]
    for (let i = 1; i < N; i++) for (let k = lo; k <= hi; k++) {
      let b = acc[(i - 1) * K + k], f = 0
      if (k > lo && acc[(i - 1) * K + k - 1] < b) { b = acc[(i - 1) * K + k - 1]; f = -1 }
      if (k < hi && acc[(i - 1) * K + k + 1] < b) { b = acc[(i - 1) * K + k + 1]; f = 1 }
      acc[i * K + k] = b + cost[i * K + k]; from[i * K + k] = f
    }
    let k = lo; for (let j = lo; j <= hi; j++) if (acc[(N - 1) * K + j] < acc[(N - 1) * K + k]) k = j
    const seam = new Float32Array(N)
    for (let i = N - 1; i >= 0; i--) { seam[i] = k; k += from[i * K + k] }
    // 부드럽게(9칸 이동 평균) — 계단이 깃 안에서 지그재그로 보이지 않게
    const sm = new Float32Array(N)
    for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let j = -4; j <= 4; j++) { const t = i + j; if (t >= 0 && t < N) { s += seam[t]; n++ } } sm[i] = s / n }
    let onSeam = 0, all = 0
    for (let i = 0; i < N; i++) { onSeam += cost[i * K + Math.round(sm[i])]; for (let j = lo; j <= hi; j++) all += cost[i * K + j] }
    return { seam: sm, onSeam: onSeam / N, bandMean: all / (N * (hi - lo + 1)), min: Math.min(...sm), max: Math.max(...sm) }
  }
  const pct = (arr, q) => { if (!arr.length) return null; const s = Float64Array.from(arr).sort(); return s[Math.min(s.length - 1, Math.floor(s.length * q))] }
  window.K = { mk, ctx, px, crop, scale, lanczos, boxBlur, lowpass, upAt, lum, bestShift, stats, bandMean, seamDP, pct }
  return true
}

const log = []
const t0 = Date.now()
const el = () => ((Date.now() - t0) / 1000).toFixed(1) + 's'
const c = await openChrome()
try {
  mkdirSync(PREV_DIR, { recursive: true })
  await c.run(lib)
  // ── 1·2. 조각마다: 크기 맞춤 · 어긋남 · 색 맞추기 ─────────────
  const tiles = []
  for (let r = 0; r < 3; r++) for (let cc = 0; cc < 3; cc++) {
    const n = `r${r}c${cc}`
    const hs = await c.load('hi', join(IN, `hi-${n}.png`)), ls = await c.load('lo', join(IN, `lo-${n}.png`))
    const res = await c.run((n, T, OV, F, R, PROBE) => {
      const S = window.S, K = window.K
      const H = K.lanczos(S.hi, T, T), L = K.scale(S.lo, T, T)
      delete S.hi; delete S.lo
      // 어긋남: 1/4 에서 ±10 → 1/2 에서 ±2 (판 px = 1/2 값 ×2)
      const q4 = T / 4, a4 = K.lum(K.scale(L, q4, q4)), b4 = K.lum(K.scale(H, q4, q4))
      const s4 = K.bestShift(a4, b4, q4, 10, 24)
      const q2 = T / 2, a2 = K.lum(K.scale(L, q2, q2)), b2 = K.lum(K.scale(H, q2, q2))
      const s2 = K.bestShift(a2, b2, q2, 2, 60, s4[0] * 2, s4[1] * 2)
      const sh0 = [s2[0] * 2, s2[1] * 2]
      // 2 px 이하는 재는 흔들림 안이라 밀지 않는다
      const shift = Math.max(Math.abs(sh0[0]), Math.abs(sh0[1])) >= 4 ? sh0 : [0, 0]
      const zero = K.bestShift(a2, b2, q2, 0, 60)[2]
      const hd = K.px(H), ld = K.px(L).data, d = hd.data, N = T * T
      const before = { hi: K.stats(d, N), lo: K.stats(ld, N) }
      const band = (dd) => ({ L: K.bandMean(dd, T, 0, 0, OV, T), R: K.bandMean(dd, T, T - OV, 0, T, T), T: K.bandMean(dd, T, 0, 0, T, OV), B: K.bandMean(dd, T, 0, T - OV, T, T) })
      const bandsBefore = band(d), bandsLo = band(ld)
      if (PROBE) return { shift, s4, s2: s2[2], zero, before, bandsBefore, bandsLo }
      // 저주파 색: 원본(lo) − 조각(hi) 의 흐린 차를 더한다 (lo 를 조각 쪽으로 밀어 맞춘 뒤)
      let ldA = ld
      if (shift[0] !== 0 || shift[1] !== 0) { const L2 = K.mk(T, T); const x = K.ctx(L2); x.drawImage(L, 0, 0); x.drawImage(L, shift[0], shift[1]); ldA = K.px(L2).data }
      const lpH = K.lowpass(d, T, F, R), lpL = K.lowpass(ldA, T, F, R), n8 = T / F
      const D = [0, 1, 2].map((ch) => { const o = new Float32Array(n8 * n8); for (let i = 0; i < o.length; i++) o[i] = lpL[ch][i] - lpH[ch][i]; return o })
      let dmax = 0; for (const pl of D) for (const v of pl) dmax = Math.max(dmax, Math.abs(v))
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const p = (y * T + x) * 4; for (let ch = 0; ch < 3; ch++) d[p + ch] = d[p + ch] + K.upAt(D[ch], n8, F, x, y) }
      // 조각이 원본보다 어긋나 있으면 조각을 밀어 원본 자리에 맞춘다 (빈 가장자리는 원본으로)
      const out = K.mk(T, T)
      if (shift[0] !== 0 || shift[1] !== 0) { const tmp = K.mk(T, T); K.ctx(tmp).putImageData(hd, 0, 0); const x = K.ctx(out); x.drawImage(L, 0, 0); x.drawImage(tmp, -shift[0], -shift[1]) } else K.ctx(out).putImageData(hd, 0, 0)
      S['t' + n] = out
      const od = K.px(out).data
      return { shift, s4, s2: s2[2], zero, before, after: { hi: K.stats(od, N) }, bandsBefore, bandsAfter: band(od), bandsLo, dmax: Math.round(dmax) }
    }, n, TILE, OV, LP_DOWN, LP_R, PROBE)
    tiles.push({ n, r, c: cc, hs, ls, ...res })
    log.push(`${n} hi ${hs.join('x')} lo ${ls.join('x')} · 어긋남(1408 px) ${res.shift} (차 ${res.s2.toFixed(2)} · 안 밀면 ${res.zero.toFixed(2)}) · 평균 hi ${res.before.hi.mean} lo ${res.before.lo.mean} → ${res.after?.hi.mean ?? '-'} · 표준편차 hi ${res.before.hi.std} lo ${res.before.lo.std} → ${res.after?.hi.std ?? '-'} · 저주파 보정 최대 ${res.dmax ?? '-'} (${el()})`)
    console.log(log[log.length - 1])
  }
  // 가장자리 평균 RGB 차: 이웃 조각끼리 같은 판 자리(겹친 192 띠) · 조각 대 원본
  const md = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) / 3
  const T = (r, cc) => tiles[r * 3 + cc]
  const nb = { before: [], after: [], lo: [] }, vsLo = { before: [], after: [] }
  for (let r = 0; r < 3; r++) for (let cc = 0; cc < 3; cc++) {
    const t = T(r, cc)
    for (const s of ['L', 'R', 'T', 'B']) { vsLo.before.push(md(t.bandsBefore[s], t.bandsLo[s])); if (!PROBE) vsLo.after.push(md(t.bandsAfter[s], t.bandsLo[s])) }
    const pairs = []
    if (cc < 2) pairs.push([t, T(r, cc + 1), 'R', 'L'])
    if (r < 2) pairs.push([t, T(r + 1, cc), 'B', 'T'])
    for (const [a, b, sa, sb] of pairs) { nb.before.push(md(a.bandsBefore[sa], b.bandsBefore[sb])); nb.lo.push(md(a.bandsLo[sa], b.bandsLo[sb])); if (!PROBE) nb.after.push(md(a.bandsAfter[sa], b.bandsAfter[sb])) }
  }
  const avg = (a) => (a.length ? Math.round((a.reduce((p, q) => p + q, 0) / a.length) * 100) / 100 : null)
  const mx = (a) => (a.length ? Math.round(Math.max(...a) * 100) / 100 : null)
  const colorReport = { neighborOverlap: { before: { mean: avg(nb.before), max: mx(nb.before) }, after: { mean: avg(nb.after), max: mx(nb.after) }, loItself: { mean: avg(nb.lo), max: mx(nb.lo) } }, tileEdgeVsOriginal: { before: { mean: avg(vsLo.before), max: mx(vsLo.before) }, after: { mean: avg(vsLo.after), max: mx(vsLo.after) } } }
  log.push('가장자리 평균 RGB 차 ' + JSON.stringify(colorReport))
  console.log(log[log.length - 1])
  if (PROBE) { console.log('probe 끝'); process.exit(0) }

  // ── 3. 잇기: 줄마다 가로 → 세 줄을 세로 ─────────────────────
  const seams = await c.run((T, STEP, OV, FE, BOARD, SHIFT_Y, SHIFT_TOP) => {
    const S = window.S, K = window.K
    const out = []
    const wgt = (k, s) => { const t = Math.min(1, Math.max(0, (k - s) / FE + 0.5)); return 0.5 - 0.5 * Math.cos(Math.PI * t) }
    // 비용: 두 그림 차(RGB 합)를 3×3 으로 다듬은 것
    const strips = []
    for (let r = 0; r < 3; r++) {
      const W = BOARD, st = new Uint8ClampedArray(W * T * 4)
      const t0 = K.px(S[`tr${r}c0`]).data
      for (let y = 0; y < T; y++) st.set(t0.subarray(y * T * 4, (y + 1) * T * 4), y * W * 4)
      for (let cc = 1; cc < 3; cc++) {
        const X0 = cc * STEP, b = K.px(S[`tr${r}c${cc}`]).data
        const raw = new Float32Array(T * OV)
        for (let y = 0; y < T; y++) for (let k = 0; k < OV; k++) { const p = (y * W + X0 + k) * 4, q = (y * T + k) * 4; raw[y * OV + k] = Math.abs(st[p] - b[q]) + Math.abs(st[p + 1] - b[q + 1]) + Math.abs(st[p + 2] - b[q + 2]) }
        const cost = new Float32Array(T * OV)
        for (let y = 0; y < T; y++) for (let k = 0; k < OV; k++) { let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dk = -1; dk <= 1; dk++) { const yy = y + dy, kk = k + dk; if (yy >= 0 && yy < T && kk >= 0 && kk < OV) { s += raw[yy * OV + kk]; n++ } } cost[y * OV + k] = s / n }
        const sd = K.seamDP(cost, T, OV, FE, OV - FE)
        for (let y = 0; y < T; y++) {
          for (let k = 0; k < OV; k++) { const w = wgt(k, sd.seam[y]), p = (y * W + X0 + k) * 4, q = (y * T + k) * 4; for (let ch = 0; ch < 3; ch++) st[p + ch] = st[p + ch] * (1 - w) + b[q + ch] * w; st[p + 3] = 255 }
          st.set(b.subarray((y * T + OV) * 4, (y + 1) * T * 4), (y * W + X0 + OV) * 4)
        }
        out.push({ kind: 'V', r, c: cc, x: X0, seam: Array.from(sd.seam.filter((_, i) => i % 32 === 0), (v) => Math.round(v)), onSeam: Math.round(sd.onSeam * 10) / 10, bandMean: Math.round(sd.bandMean * 10) / 10, range: [Math.round(sd.min), Math.round(sd.max)] })
      }
      strips.push(st)
      for (let cc = 0; cc < 3; cc++) delete S[`tr${r}c${cc}`]
    }
    const W = BOARD, full = new Uint8ClampedArray(W * W * 4)
    full.set(strips[0], 0)
    for (let r = 1; r < 3; r++) {
      const Y0 = r * STEP, b = strips[r]
      const raw = new Float32Array(W * OV)
      for (let x = 0; x < W; x++) for (let k = 0; k < OV; k++) { const p = ((Y0 + k) * W + x) * 4, q = (k * W + x) * 4; raw[x * OV + k] = Math.abs(full[p] - b[q]) + Math.abs(full[p + 1] - b[q + 1]) + Math.abs(full[p + 2] - b[q + 2]) }
      const cost = new Float32Array(W * OV)
      for (let x = 0; x < W; x++) for (let k = 0; k < OV; k++) { let s = 0, n = 0; for (let dx = -1; dx <= 1; dx++) for (let dk = -1; dk <= 1; dk++) { const xx = x + dx, kk = k + dk; if (xx >= 0 && xx < W && kk >= 0 && kk < OV) { s += raw[xx * OV + kk]; n++ } } cost[x * OV + k] = s / n }
      const sd = K.seamDP(cost, W, OV, FE, OV - FE)
      for (let k = 0; k < OV; k++) for (let x = 0; x < W; x++) { const w = wgt(k, sd.seam[x]), p = ((Y0 + k) * W + x) * 4, q = (k * W + x) * 4; for (let ch = 0; ch < 3; ch++) full[p + ch] = full[p + ch] * (1 - w) + b[q + ch] * w; full[p + 3] = 255 }
      full.set(b.subarray(OV * W * 4), (Y0 + OV) * W * 4)
      out.push({ kind: 'H', r, y: Y0, seam: Array.from(sd.seam.filter((_, i) => i % 64 === 0), (v) => Math.round(v)), onSeam: Math.round(sd.onSeam * 10) / 10, bandMean: Math.round(sd.bandMean * 10) / 10, range: [Math.round(sd.min), Math.round(sd.max)] })
    }
    strips.length = 0
    let cv = K.mk(W, W); const id = new ImageData(full, W, W)
    K.ctx(cv).putImageData(id, 0, 0)
    if (SHIFT_Y > 0) {
      // 그림 전체가 도면보다 SHIFT_Y 위에 그려졌다 → 아래로 민다. 위 빈칸은 맨 위 숲 띠(0..SHIFT_TOP)를 세로로 조금 늘려 메운다(뒤집기·되풀이 이음 없음) · 맨 아래 SHIFT_Y 줄은 버린다
      const o = K.mk(W, W), x = K.ctx(o); x.imageSmoothingQuality = 'high'
      x.drawImage(cv, 0, 0, W, SHIFT_TOP, 0, 0, W, SHIFT_TOP + SHIFT_Y)
      x.drawImage(cv, 0, SHIFT_TOP, W, W - SHIFT_TOP - SHIFT_Y, 0, SHIFT_TOP + SHIFT_Y, W, W - SHIFT_TOP - SHIFT_Y)
      cv = o
    }
    S.full = cv
    S.half = K.scale(cv, W / 2, W / 2)
    return out
  }, TILE, STEP, OV, FEATHER, BOARD, SHIFT_Y, SHIFT_TOP)
  for (const s of seams) log.push(`이음 ${s.kind} ${s.kind === 'V' ? `줄${s.r} x=${s.x}+` : `y=${s.y}+`} 선 위 차 ${s.onSeam} (띠 평균 ${s.bandMean}) · 선 자리 ${s.range[0]}~${s.range[1]}`)
  console.log(log.slice(-seams.length).join('\n'), el())

  // ── 4. 출력 ───────────────────────────────────────────────
  mkdirSync(OUT, { recursive: true })
  const riverBytes = statSync(RIVER).size
  const bpp = riverBytes / (3966 * 1586), target = bpp * BOARD * BOARD, LIMIT = 6 * 1024 * 1024
  // 고지는 예전 그대로(river 화소당 크기에 가장 가까운 q) · 고갯길은 숲 결이 많아 6MB 밑에서 가장 높은 q
  const QS = KIND === 'high' ? [0.8, 0.85, 0.88, 0.9] : [0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.88, 0.9]
  const qs = await c.run(async (QS) => {
    const out = []
    for (const q of QS) { const b = await new Promise((r) => window.S.full.toBlob(r, 'image/webp', q)); out.push([q, b.size]) }
    return out
  }, QS)
  let pick = null
  if (KIND === 'high') { for (const e of qs) if (e[1] <= LIMIT && (pick === null || Math.abs(e[1] - target) < Math.abs(pick[1] - target))) pick = e }
  else for (const e of qs) if (e[1] <= LIMIT) pick = e
  if (pick === null) pick = qs[0]
  log.push(`webp q 후보 ${JSON.stringify(qs)} · river 화소당 ${bpp.toFixed(3)} B → 목표 ${Math.round(target)} → q=${pick[0]}`)
  console.log(log[log.length - 1])
  const sizes = {}
  const F_FULL = `${MAP}.webp`, F_HALF = `${MAP}@half.webp`
  sizes[F_FULL] = await c.save('full', join(OUT, F_FULL), 'image/webp', pick[0])
  sizes[F_HALF] = await c.save('half', join(OUT, F_HALF), 'image/webp', pick[0])
  if (KIND !== 'high') {
    // q 확인: 숲 1:1 두 곳 · 위 = 무손실 · 아래 = 고른 q 로 저장한 것을 다시 읽음 · 오른쪽 = 한 단 낮은 q
    const lower = qs[Math.max(0, qs.findIndex((e) => e[0] === pick[0]) - 1)][0]
    await c.load('back', join(OUT, F_FULL))
    await c.run(async (lower) => {
      const S = window.S, K = window.K
      const lo = await new Promise((r) => S.full.toBlob(r, 'image/webp', lower))
      const im = await createImageBitmap(lo)
      const spots = [[300, 300], [2900, 3100], [1500, 200]]
      const z = K.mk(480 * 3, 480 * 3), zx = K.ctx(z)
      spots.forEach(([X, Y], i) => { zx.drawImage(S.full, X, Y, 480, 480, i * 480, 0, 480, 480); zx.drawImage(S.back, X, Y, 480, 480, i * 480, 480, 480, 480); zx.drawImage(im, X, Y, 480, 480, i * 480, 960, 480, 480) })
      zx.font = 'bold 18px sans-serif'; zx.fillStyle = '#fff'
      zx.fillText('무손실', 6, 22); zx.fillText('고른 q (저장본)', 6, 502); zx.fillText(`한 단 낮은 q=${lower}`, 6, 982)
      S.qchk = z; delete S.back; im.close()
      return true
    }, lower)
    await c.save('qchk', join(PREV_DIR, `${PFX}-q-check.png`))
    log.push(`q 확인 낱장 ${PFX}-q-check.png (고른 q=${pick[0]} · 낮은 q=${lower})`)
  }

  // ── 5. 도면과 견주기 (반 크기 1920 에서 · 판 px = ×2) ────────
  await c.load('guide', GUIDE)
  const cmp = await c.run((KIND) => {
    const S = window.S, K = window.K, W = 1920
    const g = K.px(S.guide).data, a = K.px(S.half).data, N = W * W
    const HIGH = KIND === 'high'
    // 도면 윗면(연두) 가면 · 고갯길은 「숲이 아닌 곳」(길·윗면·벼랑·비탈) — 그림의 밝은 풀 대 짙은 숲과 견준다
    const gU = new Uint8Array(N)
    if (HIGH) for (let i = 0; i < N; i++) { const r = g[i * 4], gg = g[i * 4 + 1], b = g[i * 4 + 2]; gU[i] = Math.abs(r - 142) + Math.abs(gg - 180) + Math.abs(b - 108) < 45 ? 1 : 0 }
    else for (let i = 0; i < N; i++) { const r = g[i * 4], gg = g[i * 4 + 1], b = g[i * 4 + 2]; const wood = Math.abs(r - 47) + Math.abs(gg - 74) + Math.abs(b - 42) < 30, pink = r > 180 && gg < 120 && b > 150; gU[i] = wood || pink ? 0 : 1 }
    const X0 = HIGH ? 300 : 16, X1 = HIGH ? 1400 : 1904, Y1 = HIGH ? 1880 : 1904
    // 그림 윗면: 흐린 밝기 + 오츠 문턱 (윗면 = 밝은 황금 풀 · 낮은 땅 = 짙은 올리브)
    let L = new Float32Array(N)
    for (let i = 0; i < N; i++) L[i] = 0.299 * a[i * 4] + 0.587 * a[i * 4 + 1] + 0.114 * a[i * 4 + 2]
    L = K.boxBlur(K.boxBlur(L, W, W, 6), W, W, 6)
    const hist = new Float64Array(256); let tot = 0
    for (let y = 0; y < Y1; y++) for (let x = X0; x < X1; x++) { hist[Math.min(255, Math.max(0, Math.round(L[y * W + x])))]++; tot++ }
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i]
    let sB = 0, wB = 0, best = 0, thr = 128
    for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; thr = t } }
    let aU = new Uint8Array(N); for (let i = 0; i < N; i++) aU[i] = L[i] > thr ? 1 : 0
    // 작은 덩어리(나무·덤불·그림자) 지우기: 양쪽 다 3000 px 밑 덩어리는 뒤집는다
    const flipSmall = (m, val, minA) => {
      const lab = new Int32Array(N), st = new Int32Array(N); let nl = 0
      for (let i = 0; i < N; i++) { if (lab[i] || m[i] !== val) continue; nl++; let sp = 0; st[sp++] = i; lab[i] = nl; const mem = [i]
        while (sp) { const p = st[--sp]; const x = p % W; for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < N && !lab[q] && m[q] === val) { lab[q] = nl; st[sp++] = q; mem.push(q) } }
        if (mem.length < minA) for (const p of mem) m[p] = 1 - val }
    }
    flipSmall(aU, 0, 3000); flipSmall(aU, 1, 3000)
    if (!HIGH) { flipSmall(gU, 0, 3000); flipSmall(gU, 1, 3000) } // 도면 눈금·글자 지움
    const inZone = (x, y) => x >= X0 && x < X1 && y >= (HIGH ? 8 : 16) && y < Y1
    const edge = (m) => { const e = new Uint8Array(N); for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (m[i] && (!m[i - 1] || !m[i + 1] || !m[i - W] || !m[i + W])) e[i] = 1 } return e }
    const gE = edge(gU), aE = edge(aU)
    // 도면 경계 점마다 가장 가까운 그림 경계 (반지름 120 반 px 안)
    const R = 120
    const near = (src, dst) => {
      const res = []
      for (let y = 0; y < W; y += 2) for (let x = 0; x < W; x += 2) {
        if (!src[y * W + x] || !inZone(x, y)) continue
        let bd = Infinity, bx = 0, by = 0, found = -1
        for (let r = 0; r <= R; r++) {
          if (found >= 0 && r > found * 1.42 + 1) break
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
            const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= W || !dst[yy * W + xx]) continue
            const d = dx * dx + dy * dy; if (d < bd) { bd = d; bx = dx; by = dy; if (found < 0) found = r }
          }
        }
        res.push(found < 0 ? { x, y, d: R * 2, dx: null, dy: null } : { x, y, d: Math.sqrt(bd), dx: bx, dy: by })
      }
      return res
    }
    const gToA = near(gE, aE), aToG = near(aE, gE)
    const summ = (arr, f = (p) => p.d) => { const v = arr.map(f).filter((q) => q !== null).map((q) => Math.abs(q) * 2); return { n: v.length, med: K.pct(v, 0.5), p90: K.pct(v, 0.9), max: v.length ? Math.max(...v) : null } }
    const zones = [['위', 0, 640], ['가운데', 640, 1280], ['아래', 1280, 1880]]
    const byZone = (arr) => Object.fromEntries(zones.map(([nm, y0, y1]) => { const s = arr.filter((p) => p.y >= y0 && p.y < y1); return [nm, { all: summ(s), dx: summ(s, (p) => p.dx), dy: summ(s, (p) => p.dy) }] }))
    // 줄마다 왼쪽에서 윗면이 처음 끝나는 x (가장 긴 턱 · 섬은 빼고)
    const rowEdge = (m, y) => { for (let x = 0; x < W; x++) if (!m[y * W + x]) return x; return W }
    const rowDx = []
    for (let y = 8; y < 1880; y += 4) rowDx.push({ y, g: rowEdge(gU, y), a: rowEdge(aU, y) })
    const rd = rowDx.map((p) => p.a - p.g)
    const rowSum = { n: rd.length, med: K.pct(rd.map(Math.abs), 0.5) * 2, p90: K.pct(rd.map(Math.abs), 0.9) * 2, max: Math.max(...rd.map(Math.abs)) * 2, signedMed: K.pct(rd, 0.5) * 2 }
    const worstRows = [...rowDx].sort((p, q) => Math.abs(q.a - q.g) - Math.abs(p.a - p.g)).slice(0, 8).map((p) => ({ yBoard: p.y * 2, guideX: p.g * 2, artX: p.a * 2 }))
    // 겹친 그림 (반 크기): 그림 위에 도면 경계(분홍) · 그림이 본 경계(하늘)
    const ov = K.mk(W, W), ox = K.ctx(ov); ox.drawImage(S.half, 0, 0)
    const id = ox.getImageData(0, 0, W, W), od = id.data
    const dil = (e, i) => e[i] || e[i + 1] || e[i - 1] || e[i + W] || e[i - W]
    for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (dil(aE, i)) { od[i * 4] = 40; od[i * 4 + 1] = 230; od[i * 4 + 2] = 255 } if (dil(gE, i)) { od[i * 4] = 255; od[i * 4 + 1] = 40; od[i * 4 + 2] = 200 } }
    ox.putImageData(id, 0, 0)
    S.overlay = ov
    S.gE = gE
    return { ...(HIGH ? {} : { what: '숲 / 숲 아닌 곳(길·윗면·벼랑·비탈) 경계 · 도면 숲 = #2f4a2a' }), thr, gToA: { all: summ(gToA), dx: summ(gToA, (p) => p.dx), dy: summ(gToA, (p) => p.dy), zones: byZone(gToA) }, aToG: { all: summ(aToG), zones: byZone(aToG) }, rowSum, worstRows }
  }, KIND)
  log.push('도면 견주기 ' + JSON.stringify(cmp))
  console.log(log[log.length - 1])

  // ── terrain.json ───────────────────────────────────────────
  const SIDE_NOTE = {
    'high-defend': '수비 쪽 = 우리 편이 위(왼쪽 높은 땅)',
    'pass-defend': '수비 쪽 = 우리 편이 왼쪽 높은 땅(고갯마루) · 오른쪽으로 고갯길이 열린다',
    'pass-attack': '공격 쪽 = 높은 땅이 오른쪽(적이 고갯마루) · 우리는 왼쪽 고갯길에서 오른다 · 좌우 뒤집은 그림이 아니라 따로 그린 판',
    'high-attack': '공격 쪽 = 적이 위(오른쪽 높은 땅)',
  }
  const meta = {
    version: 1,
    map: KIND,
    side: SIDE,
    sideNote: SIDE_NOTE[MAP],
    board: BOARD,
    image: { file: `field-high/${F_FULL}`, w: BOARD, h: BOARD, webpQ: pick[0], bytes: sizes[F_FULL] },
    half: { file: `field-high/${F_HALF}`, w: BOARD / 2, h: BOARD / 2, scale: 0.5, bytes: sizes[F_HALF], use: '폰용 · 그림 px = 판 px × 0.5' },
    fit: { note: '그림 px = 판 px · 왼위 (0,0) · 반 크기는 ×0.5', originX: 0, originY: 0, pxPerBoard: 1 },
    riseBoardPx: RISE,
    made: '2026-12-02 tools/terrain-stitch.mjs',
    source: { tiles: IN.replace(/\\/g, '/') + '/hi-r<줄>c<칸>.png (1254² → 1408² · 걸음 1216 · 겹침 192)', colorRef: IN.replace(/\\/g, '/') + `/lo-r<줄>c<칸>.png (${basename(HG1, '.png')} 의 그 자리)`, whole: HG1, guide: GUIDE },
    ...(SHIFT_Y > 0 ? { shiftY: { boardPx: SHIFT_Y, note: `원본 그림 전체가 도면보다 ${SHIFT_Y} 판px 위에 그려져 있어(숲 아님↔밝은 풀 겹침이 가장 큰 밀림) 이은 뒤 아래로 밂 · 맨 위 0..${SHIFT_TOP} 숲 띠를 ${SHIFT_TOP + SHIFT_Y} 로 세로 늘려 메움 · 맨 아래 ${SHIFT_Y} 줄 버림` } } : {}),
    stitch: { lowpass: `1/${LP_DOWN} 상자 평균 + 상자 흐림 반지름 ${LP_R} ×3 · 원본−조각 차를 더함`, seam: `겹친 ${OV} 띠 안 최소 차 길(동적 계획) · 코사인 깃 ${FEATHER}px`, color: colorReport },
    guideMatch: { note: '반 크기에서 잼 · 값은 판 px', ...cmp },
  }
  // 줄마다 왼쪽 첫 경계는 윗면의 나무·덤불 그림자에 걸려 틀린다(12-02 첫 굽기: 가운데값 762) → 목록에 싣지 않는다 · 경계 점 거리(gToA)를 쓴다
  delete meta.guideMatch.worstRows; delete meta.guideMatch.rowSum
  // terrain.json: version 2 (maps[]) 면 이 맵 항목만 넣거나 바꾼다(다른 맵 항목 · 이 항목의 cover 는 그대로) · 없으면 maps[] 로 새로
  const jp = join(OUT, 'terrain.json')
  let doc = existsSync(jp) ? JSON.parse(readFileSync(jp, 'utf8')) : null
  if (doc !== null && !Array.isArray(doc.maps)) { if (!FORCE) throw new Error('terrain.json 이 옛 꼴이다(--force 로 maps[] 로 바꿈): ' + jp); doc = { version: 2, board: BOARD, note: '', maps: [{ id: `${doc.map}-${doc.side}`, ...doc }] } }
  if (doc === null) doc = { version: 2, board: BOARD, note: 'maps[] = 맵·배치마다 한 항목 · id 로 찾는다 · mirrorOf 는 그 항목을 좌우로 뒤집은 판', maps: [] }
  const at = doc.maps.findIndex((m) => m.id === MAP)
  if (at >= 0 && !FORCE) throw new Error(`terrain.json 에 ${MAP} 이 이미 있다(--force)`)
  const entry = { id: MAP, ...meta }
  if (at >= 0) { if (doc.maps[at].cover) entry.cover = doc.maps[at].cover; doc.maps[at] = entry } else doc.maps.push(entry)
  doc.note = 'maps[] = 맵·배치마다 한 항목 · id 로 찾는다 · mirrorOf 는 그 항목을 좌우로 뒤집은 판'
  writeFileSync(jp, JSON.stringify(doc, null, 1) + '\n')
  sizes['terrain.json'] = statSync(jp).size

  // ── 6. 미리보기 ────────────────────────────────────────────
  await c.load('river', RIVER)
  const PV = PREVIEW[MAP]
  await c.run((STEP, OV, seams, PV) => {
    const S = window.S, K = window.K
    const label = (x, t, X, Y, sz = 20) => { x.font = `bold ${sz}px sans-serif`; x.fillStyle = '#000c'; x.fillText(t, X + 1, Y + 1); x.fillStyle = '#fff'; x.fillText(t, X, Y) }
    const SW = 2400, sheet = K.mk(SW, 30 + 960 + 40 + 480 + 40 + 480 + 10), sx = K.ctx(sheet)
    sx.fillStyle = '#111'; sx.fillRect(0, 0, sheet.width, sheet.height)
    // (가) (나)
    sx.drawImage(K.scale(S.full, 960, 960), 0, 30)
    sx.drawImage(K.scale(S.overlay, 960, 960), 980, 30)
    // 이음 띠 자리 표시 (가)
    sx.strokeStyle = '#ffffff55'; sx.lineWidth = 1
    for (const v of [STEP, STEP + OV, 2 * STEP, 2 * STEP + OV]) { const p = (v * 960) / 3840; sx.beginPath(); sx.moveTo(p, 30); sx.lineTo(p, 990); sx.moveTo(0, 30 + p); sx.lineTo(960, 30 + p); sx.stroke() }
    label(sx, '(가) 전체 (흰 줄 = 겹친 192 띠 가장자리)', 8, 22)
    label(sx, PV.ovLabel, 988, 22)
    // 이음 선 실제 자리
    const vS = seams.filter((s) => s.kind === 'V'), hS = seams.filter((s) => s.kind === 'H')
    // (다) 이음 1:1 다섯
    const cuts = PV.cuts
    let y = 30 + 960 + 40
    cuts.forEach(([t, X, Y], i) => { sx.drawImage(S.full, X, Y, 480, 480, i * 480, y, 480, 480); label(sx, `(다${i + 1}) ${t}`, i * 480 + 6, y - 10, 16) })
    S.cuts = cuts
    // (라) 풀밭 견줌 (마) 벼랑 둘
    y += 480 + 40
    sx.drawImage(S.river, 520, 520, 480, 480, 0, y, 480, 480); label(sx, '(라) river.webp 풀밭 1:1', 6, y - 10, 16)
    PV.extra.forEach(([t, X, Y], i) => { sx.drawImage(S.full, X, Y, 480, 480, 480 * (i + 1), y, 480, 480); label(sx, `${t} 1:1 (${X},${Y})`, 480 * (i + 1) + 6, y - 10, 16) })
    S.sheet = sheet
    // 낱장(눈으로 볼 것): 이음 다섯을 크게, 겹친 그림 반 크기
    const z = K.mk(480 * 3, 480 * 2), zx = K.ctx(z); zx.fillStyle = '#111'; zx.fillRect(0, 0, z.width, z.height)
    cuts.forEach(([t, X, Y], i) => { zx.drawImage(S.full, X, Y, 480, 480, (i % 3) * 480, Math.floor(i / 3) * 480, 480, 480); label(zx, `${i + 1}`, (i % 3) * 480 + 6, Math.floor(i / 3) * 480 + 22) })
    S.zcuts = z
    return true
  }, STEP, OV, seams, PV)
  await c.save('sheet', join(PREV_DIR, `${PFX}-preview.png`))
  await c.save('zcuts', join(PREV_DIR, `${PFX}-seams-1to1.png`))
  await c.save('overlay', join(PREV_DIR, `${PFX}-overlay-half.png`))
  if (KIND === 'high') {
  // 벼랑 줄 확대(반 크기에서 x 500~1150 · 판 1000~2300)
  await c.run(() => { const S = window.S, K = window.K; S.ovz = K.crop(S.overlay, 450, 0, 700, 1920); S.fz1 = K.crop(S.full, 900, 0, 1400, 1300); S.fz2 = K.crop(S.full, 900, 1270, 1400, 1300); S.fz3 = K.crop(S.full, 900, 2540, 1400, 1300); return true })
  await c.save('ovz', join(PREV_DIR, 'high-overlay-cliffband.png'))
  for (const k of ['fz1', 'fz2', 'fz3']) await c.save(k, join(PREV_DIR, `high-cliff-${k}.png`))
  }
  console.log('sizes', JSON.stringify(sizes), el())
  writeFileSync(join(PREV_DIR, `${PFX}-stitch-log.txt`), log.join('\n') + '\nsizes ' + JSON.stringify(sizes) + '\n')
} finally { await c.close() }
