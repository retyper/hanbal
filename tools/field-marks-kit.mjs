/**
 * 전장 표시 부품 굽기 (12-01 TRUI) — 그림 담당이 그린 여덟 판을 게임이 쓰는 낱장으로 다듬는다.
 *   node tools/field-marks-kit.mjs [입력 폴더=D:/에셋창고/trui-1201] [출력 폴더=public/realm/field/marks]
 * 하는 일
 *   B1·B3 깃 → <이름>-base.png(천은 회색조 · 나머지는 그대로) + <이름>-cloth.png(천 자리 흰색 · 알파=천)
 *     천은 파랑 색상(hue 195~255 · 채도·밝기 문턱)으로 뽑고, B2(검붉음)의 붉은 천과 겹침(IoU)으로 검산한다.
 *     게임은 base 위에 [편 색을 cloth 로 오려 낸 층]을 multiply 로 얹는다 (marks.json 의 recipe).
 *   M1·M2·M3 먹 가면 → 흰색 + 알파(밝기) · M2 띠는 양끝을 겹쳐 녹여 가로로 이어 붙여도 이음매가 없게.
 *   T1 병종 표식 → 원 밖 알파 0.
 *   W1 「AWAKEN」 → public/realm/fx/awaken/word-en.png (word.png 와 같은 900×503 캔버스·같은 가운데).
 *   미리보기 → D:/에셋창고/tmp/field-marks/kit-preview.png
 * 헤드리스 크롬 캔버스로 처리한다(이미지 npm 패키지 없음 · 임시 프로필은 D 드라이브).
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs'
import { tmpdir as osTmp } from 'node:os'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const IN = process.argv[2] ?? 'D:/에셋창고/trui-1201'
const OUT = process.argv[3] ?? join(ROOT, 'public/realm/field/marks')
const WORD_DIR = join(ROOT, 'public/realm/fx/awaken')
const PREV_DIR = 'D:/에셋창고/tmp/field-marks'
const GROUND = join(PREV_DIR, 'before-1920x1080.png')

// ── 헤드리스 크롬 ────────────────────────────────────────────
const D_TMP = 'D:/에셋창고/tmp'
const tmpdir = () => (existsSync(D_TMP) ? D_TMP : osTmp())
const CHROMES = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function openChrome() {
  const exe = CHROMES.find((p) => existsSync(p))
  if (exe === undefined) throw new Error('크롬을 못 찾았다')
  const port = 9500 + Math.floor(Math.random() * 150)
  const prof = mkdtempSync(join(tmpdir(), 'marks-'))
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
  const run = (fn, ...args) => ev(`(${fn.toString()})(...${JSON.stringify(args)})`)
  const load = (name, path) => {
    const b64 = readFileSync(path).toString('base64')
    return ev(`new Promise((res, rej) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0); (window.S ??= {})[${JSON.stringify(name)}] = c; res([im.width, im.height]) }; im.onerror = () => rej(new Error('그림 못 읽음 ${name}')); im.src = 'data:image/png;base64,${b64}' })`)
  }
  const save = async (name, outPath) => {
    const url = await ev(`window.S[${JSON.stringify(name)}].toDataURL('image/png')`)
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
  /** 반씩 줄여 가다 마지막에 high 로 (고품질 축소) */
  const scale = (src, w, h) => {
    let cur = src
    while (cur.width / 2 >= w && cur.height / 2 >= h) { const n = mk(Math.round(cur.width / 2), Math.round(cur.height / 2)); const x = ctx(n); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, n.width, n.height); cur = n }
    const o = mk(w, h); const x = ctx(o); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w, h); return o
  }
  /** 칸 나누기: 무게 그림(weight[x,y] 0~1)의 세로·가로 합이 가장 작은 줄을 칸 경계 근처에서 찾는다 */
  const splits = (prof, n) => {
    const L = prof.length, cuts = [0]
    for (let k = 1; k < n; k++) {
      const c = Math.round((k * L) / n), r = Math.round(L * 0.15)
      let best = Infinity, bi = c
      for (let i = c - r; i <= c + r; i++) { const v = prof[i] + Math.abs(i - c) * 1e-3; if (v < best) { best = v; bi = i } }
      // 같은 값이 이어진 빈 구간이면 그 가운데
      let a = bi, b = bi
      while (a > c - r && prof[a - 1] <= prof[bi]) a--
      while (b < c + r && prof[b + 1] <= prof[bi]) b++
      cuts.push(Math.round((a + b) / 2))
    }
    cuts.push(L)
    return cuts
  }
  /** weight 함수(r,g,b,a)→0~1 로 무게판 */
  const weightMap = (c, f) => { const d = px(c).data, W = c.width, H = c.height, m = new Float32Array(W * H); for (let i = 0; i < W * H; i++) m[i] = f(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]); return { m, W, H } }
  /** 칸 안의 실제 그림 상자: 문턱 넘는 화소가 줄마다 cnt 개 이상인 줄의 범위 */
  const boxIn = (wm, x0, y0, x1, y1, thr, cnt) => {
    let bx0 = Infinity, by0 = Infinity, bx1 = -1, by1 = -1
    const cols = new Int32Array(x1 - x0), rows = new Int32Array(y1 - y0)
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (wm.m[y * wm.W + x] > thr) { cols[x - x0]++; rows[y - y0]++ }
    cols.forEach((v, i) => { if (v >= cnt) { bx0 = Math.min(bx0, i + x0); bx1 = Math.max(bx1, i + x0) } })
    rows.forEach((v, i) => { if (v >= cnt) { by0 = Math.min(by0, i + y0); by1 = Math.max(by1, i + y0) } })
    return [bx0, by0, bx1, by1]
  }
  const grid = (c, cols, rows, f, thr, cnt) => {
    const wm = weightMap(c, f)
    const cp = new Float32Array(wm.W), rp = new Float32Array(wm.H)
    for (let y = 0; y < wm.H; y++) for (let x = 0; x < wm.W; x++) { const v = wm.m[y * wm.W + x] > thr ? 1 : 0; cp[x] += v; rp[y] += v }
    const xs = splits(cp, cols), ys = splits(rp, rows), out = []
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out.push(boxIn(wm, xs[i], ys[j], xs[i + 1], ys[j + 1], thr, cnt))
    return { boxes: out, xs, ys }
  }
  const hsv = (r, g, b) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
    let h = 0
    if (d > 0) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360 }
    return [h, mx > 0 ? d / mx : 0, mx]
  }
  const ramp = (v, a, b) => cl((v - a) / (b - a))
  /** 천 무게: 파랑 색상 + 채도 + 밝기 */
  const blueW = (r, g, b, a) => { if (a < 8) return 0; const [h, s, v] = hsv(r, g, b); const hw = h < 175 || h > 275 ? 0 : h < 195 ? (h - 175) / 20 : h > 255 ? (275 - h) / 20 : 1; return hw * ramp(s, 0.22, 0.42) * ramp(v, 30, 70) }
  const redW = (r, g, b, a) => { if (a < 8) return 0; const [h, s, v] = hsv(r, g, b); const dh = Math.min(Math.abs(h - 355), 360 - Math.abs(h - 355)); const hw = dh < 22 ? 1 : dh < 40 ? (40 - dh) / 18 : 0; return hw * ramp(s, 0.25, 0.45) * ramp(v, 30, 70) }
  const alphaW = (r, g, b, a) => a / 255
  const lumW = (r, g, b) => (r + g + b) / 765

  /** 깃 하나: 원본 칸 상자 → base·cloth (원본 크기) + 기준점 */
  const flag = (src, box, pad, mound, other, otherBox) => {
    const [x0, y0, x1, y1] = box
    const X = Math.max(0, x0 - pad), Y = Math.max(0, y0 - pad), W = Math.min(src.width, x1 + pad + 1) - X, H = Math.min(src.height, y1 + pad + 1) - Y
    const c = crop(src, X, Y, W, H)
    const id = px(c), d = id.data, n = W * H
    const w = new Float32Array(n)
    const vs = []
    for (let i = 0; i < n; i++) { w[i] = blueW(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]); if (w[i] > 0.9) vs.push(Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])) }
    vs.sort((a, b) => a - b)
    const vref = vs[Math.floor(vs.length * 0.95)] || 255
    const base = mk(W, H), cloth = mk(W, H)
    const bd = ctx(base).createImageData(W, H), cd = ctx(cloth).createImageData(W, H)
    let leftBlue = 0
    for (let i = 0; i < n; i++) {
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], a = d[i * 4 + 3]
      const v = Math.max(r, g, b)
      const gray = Math.min(255, Math.round((v / vref) * 255))
      const wd = cl(w[i] * 2.5) // 색 빼기는 천 가면보다 넓게 — 윤곽에 걸친 파랑까지 회색으로
      // 가면 밖에서도 파랑이 감도는 화소(윤곽 반 걸침)는 그 밝기 그대로 회색으로
      const [h, s] = hsv(r, g, b)
      const bluish = h > 180 && h < 270 && s > 0.12 ? cl((s - 0.12) / 0.15) : 0
      const wd2 = Math.max(wd, bluish)
      const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
      const gfr = wd >= bluish ? gray : lum
      bd.data[i * 4] = Math.round(r * (1 - wd2) + gfr * wd2)
      bd.data[i * 4 + 1] = Math.round(g * (1 - wd2) + gfr * wd2)
      bd.data[i * 4 + 2] = Math.round(b * (1 - wd2) + gfr * wd2)
      bd.data[i * 4 + 3] = a
      cd.data[i * 4] = cd.data[i * 4 + 1] = cd.data[i * 4 + 2] = 255
      cd.data[i * 4 + 3] = Math.round(w[i] * a)
      const [h2, s2] = hsv(bd.data[i * 4], bd.data[i * 4 + 1], bd.data[i * 4 + 2])
      if (a > 64 && h2 > 190 && h2 < 260 && s2 > 0.2) leftBlue++
    }
    ctx(base).putImageData(bd, 0, 0); ctx(cloth).putImageData(cd, 0, 0)
    // 기준점: 장대 발끝
    const A = (x, y) => d[(y * W + x) * 4 + 3]
    let bottom = H - 1
    while (bottom > 0) { let k = 0; for (let x = 0; x < W; x++) if (A(x, bottom) > 128) k++; if (k >= 2) break; bottom-- }
    let top = 0
    while (top < H) { let k = 0; for (let x = 0; x < W; x++) if (A(x, top) > 128) k++; if (k >= 1) break; top++ }
    const span = (y) => { let a = -1, b = -1; for (let x = 0; x < W; x++) if (A(x, y) > 128) { if (a < 0) a = x; b = x } return [a, b] }
    // 장대: 맨 아래 쪽 18% 높이 위치 줄(흙더미 위·천 아래)의 가장 좁은 불투명 구간
    const yPole = Math.round(bottom - (bottom - top) * (mound ? 0.2 : 0.04))
    const [pa, pb] = span(yPole)
    const poleX = (pa + pb) / 2, poleW = pb - pa + 1
    let footY = bottom, moundTop = bottom
    if (mound) {
      // 흙더미(풀 포함): 아래 20% 안에서 가장 넓은 줄부터 위로, 장대 굵기로 좁아지는 줄까지
      let yw = bottom, best = 0
      for (let y = bottom; y > bottom - (bottom - top) * 0.2; y--) { const [a, b] = span(y); if (b - a > best) { best = b - a; yw = y } }
      let y = yw; while (y > top) { const [a, b] = span(y); if (b - a + 1 <= poleW * 1.6) break; y-- }
      moundTop = y; footY = Math.round(bottom - (bottom - moundTop) * 0.45)
    }
    // 천 상자
    let cx0 = W, cy0 = H, cx1 = -1, cy1 = -1, area = 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (w[y * W + x] > 0.5) { area++; if (x < cx0) cx0 = x; if (x > cx1) cx1 = x; if (y < cy0) cy0 = y; if (y > cy1) cy1 = y }
    // 검산: B2 같은 칸의 붉은 천과 겹침 (칸 상자 왼위를 맞춤)
    let iou = null
    if (other) {
      const ox = otherBox[0] - x0, oy = otherBox[1] - y0
      const oc = crop(other, X + ox, Y + oy, W, H), od = px(oc).data
      let inter = 0, uni = 0
      for (let i = 0; i < n; i++) { const p = w[i] > 0.5, q = redW(od[i * 4], od[i * 4 + 1], od[i * 4 + 2], od[i * 4 + 3]) > 0.5; if (p && q) inter++; if (p || q) uni++ }
      iou = uni ? inter / uni : 0
    }
    return { base, cloth, W, H, foot: [poleX, footY], bottom, tip: [poleX, top], poleW, moundTop, clothBox: [cx0, cy0, cx1, cy1], clothArea: area, vref, leftBlue, iou, srcBox: [X, Y, W, H] }
  }

  /** 검은 바탕 먹 → 흰색+알파 */
  const inkToAlpha = (src, lo, hi) => {
    const c = mk(src.width, src.height), s = px(src), o = ctx(c).createImageData(src.width, src.height)
    for (let i = 0; i < s.data.length; i += 4) { const L = (s.data[i] + s.data[i + 1] + s.data[i + 2]) / 3; o.data[i] = o.data[i + 1] = o.data[i + 2] = 255; o.data[i + 3] = Math.round(255 * cl((L - lo) / (hi - lo))) }
    ctx(c).putImageData(o, 0, 0); return c
  }
  /** 띠: 가로로 이어 붙일 수 있게 — 오른끝 K 를 왼끝에 녹인다 */
  const seamless = (c, K) => {
    const W = c.width, H = c.height, s = px(c).data, OW = W - K
    const o = mk(OW, H), od = ctx(o).createImageData(OW, H)
    for (let y = 0; y < H; y++) for (let x = 0; x < OW; x++) {
      const i = (y * W + x) * 4, j = (y * W + x + OW) * 4, t = x < K ? x / K : 1, k = (y * OW + x) * 4
      for (let ch = 0; ch < 4; ch++) od.data[k + ch] = Math.round(x < K ? s[j + ch] * (1 - t) + s[i + ch] * t : s[i + ch])
    }
    ctx(o).putImageData(od, 0, 0); return o
  }
  /** 이음매 재기: 오른끝→왼끝 이을 때의 알파 차 ÷ 안쪽 이웃 줄 알파 차 평균 */
  const seamScore = (c) => {
    const W = c.width, H = c.height, d = px(c).data, a = (x, y) => d[(y * W + x) * 4 + 3]
    let wrap = 0; for (let y = 0; y < H; y++) wrap += Math.abs(a(W - 1, y) - a(0, y))
    let inner = 0; for (let x = 0; x < W - 1; x++) for (let y = 0; y < H; y++) inner += Math.abs(a(x + 1, y) - a(x, y))
    return { wrap: wrap / H, inner: inner / H / (W - 1) }
  }
  const centroid = (c) => { const d = px(c).data, W = c.width; let sx = 0, sy = 0, s = 0; for (let i = 0; i < d.length / 4; i++) { const a = d[i * 4 + 3]; sx += (i % W) * a; sy += Math.floor(i / W) * a; s += a } return [sx / s, sy / s] }
  /** 오른쪽 끝 열의 알파 무게중심 y (화살촉 끝) */
  const tipRight = (c) => { const d = px(c).data, W = c.width, H = c.height; for (let x = W - 1; x >= 0; x--) { let s = 0, sy = 0; for (let y = 0; y < H; y++) { const a = d[(y * W + x) * 4 + 3]; if (a > 100) { s += a; sy += y * a } } if (s > 255 * 2) return [x, sy / s] } return [W - 1, H / 2] }
  const leftMid = (c) => { const d = px(c).data, W = c.width, H = c.height; for (let x = 0; x < W; x++) { let s = 0, sy = 0; for (let y = 0; y < H; y++) { const a = d[(y * W + x) * 4 + 3]; if (a > 100) { s += a; sy += y * a } } if (s > 255 * 2) return [x, sy / s] } return [0, H / 2] }
  /** 표식: 원 찾아 원 밖 알파 0 */
  const badge = (src, box) => {
    const [x0, y0, x1, y1] = box
    const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, r = (x1 - x0 + y1 - y0 + 2) / 4
    const R = Math.ceil(r) + 2, X = Math.round(cx - R), Y = Math.round(cy - R), S = 2 * R
    const c = crop(src, X, Y, S, S), id = px(c), d = id.data
    const re = r - 1.2
    let stray = 0
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, dd = Math.hypot(x + 0.5 - (cx - X), y + 0.5 - (cy - Y))
      const t = cl(re - dd + 0.5) // 1px 띠로 부드럽게 (축소하면 1~2px)
      if (t === 0 && d[i + 3] > 0) stray++
      d[i + 3] = Math.round(255 * t * (d[i + 3] > 40 ? 1 : d[i + 3] / 40))
    }
    ctx(c).putImageData(id, 0, 0)
    return { c, r, stray }
  }
  window.K = { cl, mk, ctx, px, crop, scale, grid, weightMap, boxIn, flag, inkToAlpha, seamless, seamScore, centroid, tipRight, leftMid, badge, alphaW, lumW, blueW, redW }
  return true
}

// ── 굽기 ─────────────────────────────────────────────────────
const c = await openChrome()
const meta = { version: 1, made: '2026-12-01 tools/field-marks-kit.mjs', units: 'px · 낱장 그림 좌표(왼위 0,0)', recipe: {}, flags: {}, masks: {}, badges: {} }
const sizes = {}
try {
  mkdirSync(OUT, { recursive: true })
  for (const n of ['B1', 'B2', 'B3', 'M1', 'M2', 'M3', 'T1', 'W1']) await c.load(n, join(IN, n + '.png'))
  await c.load('word', join(WORD_DIR, 'word.png'))
  await c.load('ground', GROUND)
  await c.run(lib)
  const save = async (key, file) => { const b = await c.save(key, join(OUT, file)); sizes[file] = b; return b }

  // 깃 ─ B1(우리 깃 넷) · B3(목표 깃 넷)
  const FLAG_SETS = [
    { src: 'B1', other: 'B2', names: ['spear', 'bow', 'horse', 'lead'], mound: false, long: { lead: 320 }, longDef: 256 },
    { src: 'B3', other: null, names: ['pennant', 'square', 'swallow', 'tongue'], mound: true, long: {}, longDef: 256 },
  ]
  const report = []
  for (const set of FLAG_SETS) {
    const r = await c.run((set) => {
      const S = window.S, K = window.K
      const g = K.grid(S[set.src], 2, 2, K.alphaW, 0.1, 3)
      const go = set.other ? K.grid(S[set.other], 2, 2, K.alphaW, 0.1, 3) : null
      const out = []
      g.boxes.forEach((box, i) => {
        const name = set.names[i]
        const f = K.flag(S[set.src], box, 3, set.mound, set.other ? S[set.other] : null, go ? go.boxes[i] : null)
        const long = set.long[name] ?? set.longDef
        const s = long / Math.max(f.W, f.H)
        const w = Math.round(f.W * s), h = Math.round(f.H * s)
        S['f-' + name + '-base'] = K.scale(f.base, w, h)
        S['f-' + name + '-cloth'] = K.scale(f.cloth, w, h)
        const R = (v) => Math.round(v * s * 10) / 10
        out.push({ name, w, h, s, srcBox: f.srcBox, otherBox: go ? go.boxes[i] : null, foot: [R(f.foot[0]), R(f.foot[1])], tip: [R(f.tip[0]), R(f.tip[1])], poleW: R(f.poleW), clothBox: f.clothBox.map(R), clothFrac: Math.round((f.clothArea / (f.W * f.H)) * 1000) / 1000, vref: f.vref, leftBlue: f.leftBlue, iou: f.iou === null ? null : Math.round(f.iou * 1000) / 1000, mound: set.mound ? R(f.bottom - f.moundTop) : 0, bottom: R(f.bottom) })
      })
      return { out, xs: g.xs, ys: g.ys }
    }, set)
    for (const f of r.out) {
      await save('f-' + f.name + '-base', `flag-${f.name}-base.png`)
      await save('f-' + f.name + '-cloth', `flag-${f.name}-cloth.png`)
      meta.flags[f.name] = { set: set.src === 'B1' ? 'unit' : 'goal', base: `flag-${f.name}-base.png`, cloth: `flag-${f.name}-cloth.png`, w: f.w, h: f.h, foot: f.foot, tip: f.tip, poleW: f.poleW, clothBox: f.clothBox, ...(set.mound ? { moundH: f.mound } : {}) }
      report.push(`${set.src} ${f.name} ${f.w}x${f.h} s=${f.s.toFixed(3)} srcBox=${f.srcBox} other=${f.otherBox} foot=${f.foot} tip=${f.tip} poleW=${f.poleW} cloth=${f.clothBox} frac=${f.clothFrac} vref=${f.vref} leftBlue=${f.leftBlue} iouB2=${f.iou} mound=${f.mound} bottom=${f.bottom}`)
    }
    report.push(`${set.src} cuts x=${r.xs} y=${r.ys}`)
  }
  meta.recipe.flag = '1) base 를 그린다 2) 같은 크기 빈 캔버스에 편 색을 칠하고 destination-in 으로 cloth 를 얹어 천 모양 색 층을 만든다 3) 그 층을 base 위에 globalCompositeOperation=multiply 로 그린다(천 회색조 × 편 색 = 주름 명암이 산 편 색 천). foot 이 땅에 닿는 점(부대 자리), tip 은 장대 꼭지. clothBox=[x0,y0,x1,y1] 은 천(리본 포함) 상자 · 펄럭임은 이 상자 안을 코드가 흔든다'

  // 먹 가면 ─ M1 고리 셋 · M2 화살 부품 넷 · M3 넷
  const inks = await c.run(() => {
    const S = window.S, K = window.K, out = {}
    for (const k of ['M1', 'M2', 'M3']) S[k + 'a'] = K.inkToAlpha(S[k], 10, 235)
    const g1 = K.grid(S.M1a, 3, 1, K.alphaW, 0.08, 2)
    const g2 = K.grid(S.M2a, 4, 1, K.alphaW, 0.08, 2)
    const g3 = K.grid(S.M3a, 2, 2, K.alphaW, 0.08, 2)
    out.cuts = { M1: g1.xs, M2: g2.xs, M3: [g3.xs, g3.ys] }
    const fit = (src, box, pad, long, key) => {
      const [x0, y0, x1, y1] = box
      const X = Math.max(0, x0 - pad), Y = Math.max(0, y0 - pad), W = x1 - x0 + 1 + 2 * pad, H = y1 - y0 + 1 + 2 * pad
      const cc = K.crop(src, X, Y, W, H)
      const s = Math.min(1, long / Math.max(W, H))
      S[key] = s < 1 ? K.scale(cc, Math.round(W * s), Math.round(H * s)) : cc
      return { w: S[key].width, h: S[key].height, s, box }
    }
    // 고리
    ;['ring-bold', 'ring-thin', 'ring-mist'].forEach((n, i) => { const f = fit(S.M1a, g1.boxes[i], 4, 512, n); const cen = K.centroid(S[n]); out[n] = { ...f, center: [S[n].width / 2, S[n].height / 2], centroid: cen } })
    // 화살촉·갈매기표
    ;['arrow-head', 'arrow-chevron'].forEach((n, i) => { const f = fit(S.M2a, g2.boxes[i], 4, 256, n); out[n] = { ...f, root: K.leftMid(S[n]), tip: K.tipRight(S[n]) } })
    // 띠: 띠 몸통만(끝 마무리 몇 px 잘라) → 양끝 녹이기
    {
      const [x0, y0, x1, y1] = g2.boxes[2]
      const trim = 6
      const raw = K.crop(S.M2a, x0 + trim, y0 - 4, x1 - x0 + 1 - 2 * trim, y1 - y0 + 1 + 8)
      const before = K.seamScore(raw)
      const K2 = Math.round(raw.width * 0.25)
      const tile = K.seamless(raw, K2)
      const after = K.seamScore(tile)
      const s = Math.min(1, 512 / Math.max(tile.width, tile.height))
      S['arrow-band'] = s < 1 ? K.scale(tile, Math.round(tile.width * s), Math.round(tile.height * s)) : tile
      const fin = K.seamScore(S['arrow-band'])
      out['arrow-band'] = { w: S['arrow-band'].width, h: S['arrow-band'].height, s, box: g2.boxes[2], centroid: K.centroid(S['arrow-band']), seam: { before, after, fin }, blend: K2 }
    }
    { const f = fit(S.M2a, g2.boxes[3], 4, 256, 'goal-ring'); out['goal-ring'] = { ...f, center: [S['goal-ring'].width / 2, S['goal-ring'].height / 2], centroid: K.centroid(S['goal-ring']) } }
    // M3: 꺾쇠 · 끊긴 줄 · 먼지 · 마름모
    { const f = fit(S.M3a, g3.boxes[0], 3, 256, 'corner'); out.corner = { ...f } }
    {
      // 끊긴 줄: 점마다 시작 x 를 찾아 한 주기 × 5 로 잘라 이어 붙이면 간격이 고르게
      const [x0, y0, x1, y1] = g3.boxes[1]
      const src = S.M3a, d = K.px(src).data, W = src.width
      const on = []
      for (let x = x0; x <= x1; x++) { let k = 0; for (let y = y0; y <= y1; y++) if (d[(y * W + x) * 4 + 3] > 60) k++; on.push(k > 1) }
      const starts = []; for (let i = 0; i < on.length; i++) if (on[i] && (i === 0 || !on[i - 1])) starts.push(i + x0)
      const P = (starts[starts.length - 1] - starts[0]) / (starts.length - 1)
      // 첫 점 시작에서 간격 반만큼 앞에서 자른다
      const ends = []; for (let i = 0; i < on.length; i++) if (on[i] && (i === on.length - 1 || !on[i + 1])) ends.push(i + x0)
      const gap = P - (ends[0] - starts[0] + 1)
      const X = Math.round(starts[0] - gap / 2), Wd = Math.round(P * starts.length)
      const cc = K.crop(src, X, y0 - 3, Wd, y1 - y0 + 7)
      S.dash = cc
      out.dash = { w: cc.width, h: cc.height, s: 1, box: g3.boxes[1], period: Math.round(P * 10) / 10, dashes: starts.length, gap: Math.round(gap * 10) / 10, centroid: K.centroid(cc) }
    }
    { const f = fit(S.M3a, g3.boxes[2], 6, 256, 'dust'); out.dust = { ...f, center: [S.dust.width / 2, S.dust.height / 2], centroid: K.centroid(S.dust) } }
    { const f = fit(S.M3a, g3.boxes[3], 3, 256, 'spark'); out.spark = { ...f, center: [S.spark.width / 2, S.spark.height / 2], centroid: K.centroid(S.spark) } }
    return out
  })
  const R1 = (v) => Math.round(v * 10) / 10
  const pt = (p) => [R1(p[0]), R1(p[1])]
  for (const n of ['ring-bold', 'ring-thin', 'ring-mist', 'arrow-head', 'arrow-chevron', 'arrow-band', 'goal-ring', 'corner', 'dash', 'dust', 'spark']) await save(n, `${n}.png`)
  const mm = (n, extra) => ({ file: `${n}.png`, w: inks[n].w, h: inks[n].h, ...extra })
  meta.masks = {
    'ring-bold': mm('ring-bold', { center: pt(inks['ring-bold'].center), use: '고른 부대 땅 띠 (굵은 고리)' }),
    'ring-thin': mm('ring-thin', { center: pt(inks['ring-thin'].center), use: '가는 고리 (마우스를 올린 부대 등)' }),
    'ring-mist': mm('ring-mist', { center: pt(inks['ring-mist'].center), use: '안개 고리 (가장자리가 밝고 가운데로 옅어짐)' }),
    'arrow-head': mm('arrow-head', { root: pt(inks['arrow-head'].root), tip: pt(inks['arrow-head'].tip), use: '명령 화살 끝 (오른쪽을 가리킴 · tip 을 목표에 · root 쪽에 띠가 닿는다)' }),
    'arrow-chevron': mm('arrow-chevron', { root: pt(inks['arrow-chevron'].root), tip: pt(inks['arrow-chevron'].tip), use: '갈매기표 > (띠 위로 흐르게)' }),
    'arrow-band': mm('arrow-band', { axisY: R1(inks['arrow-band'].centroid[1]), repeatX: true, period: inks['arrow-band'].w, use: '화살 몸통 띠 · 가로로 이어 붙인다(이음매 녹임) · axisY 가 화살 줄' }),
    'goal-ring': mm('goal-ring', { center: pt(inks['goal-ring'].center), use: '목표 고리 (가운데 십자)' }),
    corner: mm('corner', { corner: [0, 0], armX: inks.corner.w, armY: inks.corner.h, use: '끌어 고르는 상자 왼위 꺾쇠 · 나머지 세 모서리는 뒤집어(scale -1) 쓴다 · corner 가 상자 꼭짓점' }),
    dash: mm('dash', { axisY: R1(inks.dash.centroid[1]), repeatX: true, period: inks.dash.w, dashes: inks.dash.dashes, use: '끊긴 줄 · 가로로 이어 붙인다(점 다섯 = 한 주기)' }),
    dust: mm('dust', { center: pt(inks.dust.center), use: '먼지 한 뭉치' }),
    spark: mm('spark', { center: pt(inks.spark.center), use: '마름모 점 + 불티 넷' }),
  }
  meta.recipe.mask = '흰색 + 알파 가면. 색을 입히려면 편 색을 칠한 뒤 destination-in 으로 가면을 얹거나, 가면을 그린 뒤 source-atop 으로 색을 칠한다. 고리는 center 를 부대 자리에 · 위에서 본 납작한 타원이라 그대로 쓴다'

  // 표식 ─ T1
  const bad = await c.run(() => {
    const S = window.S, K = window.K, out = []
    const g = K.grid(S.T1, 3, 2, (r, g, b, a) => (a > 200 ? 1 : 0), 0.5, 3)
    ;['spear', 'bow', 'horse', 'sword', 'shield', 'siege'].forEach((n, i) => { const b = K.badge(S.T1, g.boxes[i]); S['b-' + n] = K.scale(b.c, 128, 128); out.push({ n, r: b.r, stray: b.stray, box: g.boxes[i] }) })
    return out
  })
  for (const b of bad) { await save('b-' + b.n, `badge-${b.n}.png`); meta.badges[b.n] = { file: `badge-${b.n}.png`, w: 128, h: 128, center: [64, 64], r: 63 } }
  report.push('T1 ' + bad.map((b) => `${b.n} r=${b.r.toFixed(1)} stray=${b.stray} box=${b.box}`).join(' | '))

  // AWAKEN
  const wd = await c.run(() => {
    const S = window.S, K = window.K
    const wb = K.boxIn(K.weightMap(S.word, K.alphaW), 0, 0, S.word.width, S.word.height, 60 / 255, 2)
    const eb = K.boxIn(K.weightMap(S.W1, K.alphaW), 0, 0, S.W1.width, S.W1.height, 60 / 255, 2)
    const ww = wb[2] - wb[0] + 1, wh = wb[3] - wb[1] + 1, ew = eb[2] - eb[0] + 1, eh = eb[3] - eb[1] + 1
    const CW = S.word.width, CH = S.word.height
    const s = Math.min(Math.sqrt((ww * wh) / (ew * eh)), (CW - 40) / ew, (CH - 30) / eh)
    // 글자 상자를 word.png 글자 상자의 가운데에 (여백 포함 원본을 통째로 줄여 놓는다)
    const full = K.scale(S.W1, Math.round(S.W1.width * s), Math.round(S.W1.height * s))
    const o = K.mk(CW, CH)
    const cxw = (wb[0] + wb[2] + 1) / 2, cyw = (wb[1] + wb[3] + 1) / 2, cxe = ((eb[0] + eb[2] + 1) / 2) * s, cye = ((eb[1] + eb[3] + 1) / 2) * s
    K.ctx(o).drawImage(full, Math.round(cxw - cxe), Math.round(cyw - cye))
    S.wordEn = o
    const ob = K.boxIn(K.weightMap(o, K.alphaW), 0, 0, CW, CH, 60 / 255, 2)
    return { wb, eb, s, ob, CW, CH }
  })
  sizes['word-en.png'] = await c.save('wordEn', join(WORD_DIR, 'word-en.png'))
  report.push(`AWAKEN word.png box=${wd.wb} W1 box=${wd.eb} s=${wd.s.toFixed(3)} → word-en box=${wd.ob} canvas ${wd.CW}x${wd.CH}`)

  writeFileSync(join(OUT, 'marks.json'), JSON.stringify(meta, null, 1) + '\n')
  sizes['marks.json'] = statSync(join(OUT, 'marks.json')).size

  // 미리보기
  mkdirSync(PREV_DIR, { recursive: true })
  await c.run((meta) => {
    const S = window.S, K = window.K
    const CW = 1800, CH = 1500
    const cv = K.mk(CW, CH), x = K.ctx(cv)
    // 땅: 부대 없는 한 조각(580×340)을 거울로 이어 깐다
    const gx = 300, gy = 365, gw = 580, gh = 330
    for (let ty = 0; ty < CH; ty += gh) for (let tx = 0; tx < CW; tx += gw) {
      x.save(); const fx = (tx / gw) % 2 === 1, fy = (ty / gh) % 2 === 1
      x.translate(tx + (fx ? gw : 0), ty + (fy ? gh : 0)); x.scale(fx ? -1 : 1, fy ? -1 : 1)
      x.drawImage(S.ground, gx, gy, gw, gh, 0, 0, gw, gh); x.restore()
    }
    const tint = (name, col, h) => {
      const b = S['f-' + name + '-base'], cl = S['f-' + name + '-cloth']
      const t = K.mk(b.width, b.height), tx = K.ctx(t)
      tx.drawImage(b, 0, 0)
      const lay = K.mk(b.width, b.height), lx = K.ctx(lay)
      lx.fillStyle = col; lx.fillRect(0, 0, b.width, b.height); lx.globalCompositeOperation = 'destination-in'; lx.drawImage(cl, 0, 0)
      tx.globalCompositeOperation = 'multiply'; tx.drawImage(lay, 0, 0)
      tx.globalCompositeOperation = 'destination-in'; tx.drawImage(b, 0, 0) // multiply 는 알파 밖으로 번지지 않게
      const s = h / b.height
      return { c: K.scale(t, Math.max(1, Math.round(b.width * s)), h), s }
    }
    const COLS = ['#c0392b', '#1f3f8f', '#2f8cff', '#2e7d4f', '#d9a520']
    const label = (t, X, Y) => { x.font = 'bold 15px sans-serif'; x.fillStyle = '#000a'; x.fillText(t, X + 1, Y + 1); x.fillStyle = '#fff'; x.fillText(t, X, Y) }
    // 깃 여덟: 64px 다섯 색 + 128px 다섯 색 · foot 에 빨간 점
    const flags = Object.keys(meta.flags)
    flags.forEach((n, i) => {
      const col = i < 4 ? 0 : 1, row = i % 4
      const X0 = 20 + col * 900, Y0 = 20 + row * 175
      label(n, X0, Y0 + 14)
      let X = X0
      for (const h of [64, 128]) {
        for (const c of COLS) {
          const { c: im, s } = tint(n, c, h)
          const f = meta.flags[n].foot
          const baseY = Y0 + 165
          const fx = X + f[0] * s, fy = baseY
          x.drawImage(im, Math.round(fx - f[0] * s), Math.round(fy - f[1] * s))
          x.fillStyle = '#ff2a2a'; x.fillRect(Math.round(fx) - 1, Math.round(fy) - 1, 3, 3)
          X += im.width + (h === 64 ? 8 : 10)
        }
        X += 14
      }
    })
    // 붉게 입힌 lead·bow 를 4배(원본 크기)로 — 윤곽에 파랑이 남는지 보는 확대
    let Y = 730
    label('확대(낱장 원본 크기): lead 붉음 · bow 초록 · horse 금 · swallow 붉음', 20, Y + 14)
    {
      let X = 20
      for (const [n, c] of [['lead', '#c0392b'], ['bow', '#2e7d4f'], ['horse', '#d9a520'], ['swallow', '#c0392b']]) { const b = S['f-' + n + '-base']; const { c: im } = tint(n, c, b.height); x.drawImage(im, X, Y + 24); X += im.width + 20 }
      // 바탕 회색조 그대로 + 가면
      const b = S['f-bow-base']; x.drawImage(b, X, Y + 24); X += b.width + 10
      x.fillStyle = '#000'; x.fillRect(X, Y + 24, b.width, b.height); x.drawImage(S['f-bow-cloth'], X, Y + 24); X += b.width + 20
      label('bow base / cloth', X - 2 * b.width - 30, Y + 300)
    }
    // 고리: 파랑·금
    Y = 1080
    const tintMask = (key, col, w) => { const m = S[key], s = w / m.width, o = K.mk(Math.round(m.width * s), Math.round(m.height * s)), ox = K.ctx(o); ox.fillStyle = col; ox.fillRect(0, 0, o.width, o.height); ox.globalCompositeOperation = 'destination-in'; ox.drawImage(m, 0, 0, o.width, o.height); return o }
    label('땅 고리 (파랑 · 금)', 1270, 745)
    {
      let YY = 770
      for (const r of ['ring-bold', 'ring-thin', 'ring-mist']) { let X = 1270; for (const col of ['#2f8cff', '#ffd25a']) { const o = tintMask(r, col, 250); x.drawImage(o, X, YY); X += 265 } YY += 100 }
    }
    // 화살: 띠를 길게 이어 붙이고 끝에 촉 · 위에 갈매기표
    label('명령 화살: 띠 이어 붙임 + 촉 (이음매 확인) · 갈매기표 · 목표 고리', 20, Y + 14)
    {
      const band = S['arrow-band'], bh = 36, s = bh / band.height, bw = band.width * s
      const ay = Y + 80
      const L = 1000
      for (const col of ['#ffffff', '#2f8cff']) {
        const yy = col === '#ffffff' ? ay : ay + 90
        const strip = K.mk(L, bh), sx = K.ctx(strip)
        for (let X = 0; X < L; X += bw) sx.drawImage(band, X, 0, bw, bh)
        sx.globalCompositeOperation = 'source-in'; sx.fillStyle = col; sx.fillRect(0, 0, L, bh)
        x.drawImage(strip, 30, yy - bh * (meta.masks['arrow-band'].axisY / band.height))
        // 촉: root 를 띠 끝에
        const hd = S['arrow-head'], hs = 70 / hd.height, hm = tintMask('arrow-head', col, hd.width * hs)
        const r = meta.masks['arrow-head'].root
        x.drawImage(hm, 30 + L - r[0] * hs - 6, yy - r[1] * hs)
        // 갈매기표 셋
        for (let k = 0; k < 3; k++) { const cm = tintMask('arrow-chevron', col === '#ffffff' ? '#ffe9a8' : '#ffffff', 34); x.drawImage(cm, 200 + k * 260, yy - cm.height / 2) }
        // 끊긴 줄
        const ds = S.dash, dsS = 14 / ds.height
        const dstrip = K.mk(600, 14), dx = K.ctx(dstrip)
        for (let X = 0; X < 600; X += ds.width * dsS) dx.drawImage(ds, X, 0, ds.width * dsS, 14)
        x.drawImage(dstrip, 30, yy + 40)
      }
      const gr = tintMask('goal-ring', '#ffd25a', 130); x.drawImage(gr, 1150, ay - 20)
    }
    // M3 · 표식
    Y = 1330
    label('꺾쇠 상자 · 먼지 · 마름모 · 병종 표식(64 · 128)', 20, Y - 10)
    {
      const cm = tintMask('corner', '#ffffff', 50)
      const bx = 30, by = Y, bw = 220, bh = 140
      const put = (fx, fy, X, Y2) => { x.save(); x.translate(X, Y2); x.scale(fx, fy); x.drawImage(cm, 0, 0); x.restore() }
      put(1, 1, bx, by); put(-1, 1, bx + bw, by); put(1, -1, bx, by + bh); put(-1, -1, bx + bw, by + bh)
      const du = tintMask('dust', '#e8d6b0', 120); x.globalAlpha = 0.8; x.drawImage(du, 280, Y + 10); x.globalAlpha = 1
      const sp = tintMask('spark', '#ffffff', 90); x.drawImage(sp, 410, Y + 30)
      let X = 530
      for (const n of Object.keys(meta.badges)) { x.drawImage(S['b-' + n], X, Y + 70, 64, 64); X += 70 }
      X += 10
      for (const n of Object.keys(meta.badges)) { x.drawImage(S['b-' + n], X, Y + 6); X += 134 }
    }
    S.preview = cv
    // 확대 검사판: 낱장 원본 크기로 색 입힌 것을 2배(화소 그대로)로 — 윤곽에 파랑이 남는지
    const zs = [['lead', '#c0392b'], ['spear', '#d9a520'], ['horse', '#2e7d4f'], ['tongue', '#c0392b']].map(([n, col]) => tint(n, col, S['f-' + n + '-base'].height).c)
    const zw = zs.reduce((a, im) => a + im.width * 2 + 10, 10), zh = Math.max(...zs.map((im) => im.height * 2)) + 20
    const z = K.mk(zw, zh), zx = K.ctx(z)
    zx.drawImage(S.ground, gx, gy, Math.min(gw, zw / 2), Math.min(gh, zh / 2), 0, 0, zw, zh)
    zx.imageSmoothingEnabled = false
    let ZX = 10
    for (const im of zs) { zx.drawImage(im, ZX, 10, im.width * 2, im.height * 2); ZX += im.width * 2 + 10 }
    S.zoom = z
    return true
  }, meta)
  const pb = await c.save('preview', join(PREV_DIR, 'kit-preview.png'))
  await c.save('zoom', join(PREV_DIR, 'kit-zoom.png'))
  // 확대 검사용: AWAKEN 견줌
  await c.run(() => { const S = window.S, K = window.K; const o = K.mk(1800, 503), x = K.ctx(o); x.fillStyle = '#3a2a18'; x.fillRect(0, 0, 1800, 503); x.drawImage(S.word, 0, 0); x.drawImage(S.wordEn, 900, 0); x.strokeStyle = '#fff4'; x.strokeRect(0.5, 0.5, 899, 502); x.strokeRect(900.5, 0.5, 899, 502); S.wcmp = o; return true })
  await c.save('wcmp', join(PREV_DIR, 'word-compare.png'))
  console.log(report.join('\n'))
  console.log('masks', JSON.stringify(inks.cuts), 'band seam', JSON.stringify(inks['arrow-band'].seam), 'dash', JSON.stringify({ P: inks.dash.period, n: inks.dash.dashes, gap: inks.dash.gap }))
  const total = Object.values(sizes).reduce((a, b) => a + b, 0)
  console.log('files', Object.keys(sizes).length, 'total', total, 'marks(excl word-en)', total - sizes['word-en.png'], 'preview', pb)
} finally { await c.close() }
