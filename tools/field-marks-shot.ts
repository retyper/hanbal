/**
 * 전장 표지 전/후 사진 — 실시간 전장(field.html?mvp)의 「고른 부대 표시 · 부대 깃발 · 명령 표지(진격·목표·여러 마디 길) ·
 * 끌어 고르는 상자 · 마우스 올린 부대」를 똑같은 장면으로 찍어 고치기 전과 뒤를 견준다 (12-01).
 *
 *   node --experimental-strip-types tools/field-marks-shot.ts --tag before [--port 5174] [--seed 4] [--pre 90] [--size 844x390,1000x428,1920x1080] [--probe]
 *
 * 장면 (같은 씨앗 · 얼린 시계 · 시작 뒤 --pre 칸(60칸 = 1초)에서 멈춘 채 입력을 넣고 2칸 뒤 찍는다)
 *   1. 키 3 → 위 날개 기병(g2) 고름 → 앞에 선 적 대를 오른쪽 누름 = 진격(그 대를 쳐라)
 *   2. 키 4 → 아래 날개 기병(g4) 고름 → 땅을 오른쪽 누름 · Shift+오른쪽 두 번 = 여러 마디 길(마디 셋)
 *      (아래 날개가 없으면 키 5 장수로)
 *   3. 키 1 → 앞줄(g0) 고름 → 앞줄+활(g1) 둘레를 끌어 고르는 상자로 감싸고 놓음 (여러 부대 고름이 생기면 둘이 골라진다)
 *   4. 빈 땅에서 왼쪽 단추를 누른 채 끄는 도중(놓지 않음 · 포인터 7)
 *   5. 마우스(포인터 1)를 골라지지 않은 우리 부대(g2) 위에 올림
 * 입력은 캔버스에 합성 PointerEvent · KeyboardEvent (timeStamp 를 얼린 시계로 덮는다) — 판·카메라가 같으면 같은 그림이 나온다.
 *
 * 출력: D:/에셋창고/tmp/field-marks/<tag>-<너비>x<높이>.png (+ -zoom.png: 고른 부대·길 둘레를 키운 조각)
 *       같은 폴더 <tag>-<너비>x<높이>.json — 그때 고름·과녁 좌표 (전/후가 같은 자리를 눌렀는지 대조)
 * 픽셀 배율: 너비 1200 미만은 2배(폰), 그 위는 1배. 소리 끔(--mute-audio) · 헤드리스 · 임시 프로필은 tools/tmp-root.ts (D).
 * src 는 건드리지 않는다 — 손잡이는 __fieldSquads(읽기만)뿐.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from './tmp-root.ts'

const argv = process.argv.slice(2)
const opt = (n: string): string | undefined => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined }
const flag = (n: string): boolean => argv.includes(`--${n}`)
const TAG = opt('tag') ?? 'before'
const BASE = `http://localhost:${opt('port') ?? '5174'}`
const SEED = Number(opt('seed') ?? 4)
const PRE = Number(opt('pre') ?? 90)
const SIZES = (opt('size') ?? '844x390,1000x428,1920x1080').split(',').map((s) => s.split('x').map(Number) as [number, number])
const OUT = opt('out') ?? 'D:/에셋창고/tmp/field-marks'
const CDP_PORT = 9870 + Math.floor(Math.random() * 60)
const CHROMES = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
/** 얼린 시계가 서는 자리 (ms) — 진짜 시계와 상관없이 늘 같은 값에서 시작해야 깃 흔들림 같은 시간 그림이 같아진다 */
const T0 = 1_000_000
const FRAME = 1000 / 60
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const say = (...a: unknown[]): void => { process.stdout.write(a.join(' ') + '\n') }

/** 얼릴 수 있는 시계 (tools/trailer-rec.ts 의 CLOCK 을 줄인 것 · freeze(at) 로 정한 시각에서 선다) */
const CLOCK = `(() => {
  if (window.__rec) return
  const R = { raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window), now: performance.now.bind(performance), dnow: Date.now.bind(Date), st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window), si: window.setInterval.bind(window), ci: window.clearInterval.bind(window) }
  let frozen = false, t = 0, qid = 1, tid = 1e7
  const q = new Map(), timers = new Map(), ran = new WeakSet()
  // JS 로 만든 그림(new Image · DOM 밖)도 센다 — 땅·병사 그림이 덜 온 채 찍히지 않게
  const imgs = []; const sd = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'); Object.defineProperty(HTMLImageElement.prototype, 'src', { get() { return sd.get.call(this) }, set(v) { imgs.push(new WeakRef(this)); sd.set.call(this, v) }, configurable: true })
  window.requestAnimationFrame = (cb) => { if (!frozen) return R.raf(cb); const k = qid++; q.set(k, cb); return k }
  window.cancelAnimationFrame = (k) => { if (q.has(k)) q.delete(k); else R.caf(k) }
  performance.now = () => (frozen ? t : R.now())
  Date.now = () => (frozen ? Math.round(1.7e12 + t) : R.dnow())
  window.setTimeout = (fn, ms, ...a) => { if (!frozen) return R.st(fn, ms, ...a); const k = tid++; timers.set(k, { at: t + Math.max(0, Number(ms) || 0), fn, a, every: 0 }); return k }
  window.setInterval = (fn, ms, ...a) => { if (!frozen) return R.si(fn, ms, ...a); const k = tid++; const e = Math.max(1, Number(ms) || 0); timers.set(k, { at: t + e, fn, a, every: e }); return k }
  window.clearTimeout = (k) => { if (timers.has(k)) timers.delete(k); else R.ct(k) }
  window.clearInterval = (k) => { if (timers.has(k)) timers.delete(k); else R.ci(k) }
  const runTimers = () => {
    for (let g = 0; g < 2000; g++) {
      let bk = null, bv = null
      for (const [k, v] of timers) if (v.at <= t && (bv === null || v.at < bv.at)) { bk = k; bv = v }
      if (bv === null) return
      if (bv.every > 0) bv.at += bv.every; else timers.delete(bk)
      try { if (typeof bv.fn === 'function') bv.fn(...bv.a) } catch (e) { console.error(e) }
    }
  }
  const stepAnims = (ms) => {
    for (const a of document.getAnimations()) {
      if (a.playState === 'running') { a.pause(); ran.add(a); continue }
      if (!ran.has(a) || a.playState !== 'paused') continue
      const end = a.effect ? a.effect.getComputedTiming().endTime : Infinity
      const next = (Number(a.currentTime) || 0) + ms * (a.playbackRate || 1)
      if (Number.isFinite(end) && next >= end) { try { a.finish() } catch { a.currentTime = end } ran.delete(a) } else a.currentTime = next
    }
  }
  window.__rec = {
    get frozen() { return frozen },
    wait: (ms) => new Promise((r) => R.st(r, ms)),
    async ready(max = 20000) {
      const t0 = R.now()
      for (;;) {
        let pend = 0
        for (const im of document.images) { if (!im.getAttribute('src') && !im.currentSrc) continue; if (!im.complete) pend++ }
        for (const r of imgs) { const im = r.deref(); if (im && im.src && !im.complete) pend++ }
        if (pend === 0 || R.now() - t0 > max) return pend
        await new Promise((r) => R.st(r, 100))
      }
    },
    freeze(at) { if (frozen) return t; t = at; frozen = true; return t },
    async tick(ms, n = 1) {
      for (let i = 0; i < n; i++) {
        t += ms
        runTimers(); stepAnims(ms)
        const cbs = [...q.values()]; q.clear()
        for (const cb of cbs) { try { cb(t) } catch (e) { console.error(e) } }
        stepAnims(0)
        await Promise.resolve()
      }
      return t
    },
  }
})()`

/** 바이트 HMR 새로 고침을 버린다 (찍는 도중 다른 일꾼이 src 를 고쳐도 판이 다시 읽히지 않게 · trailer-rec 와 같은 길) */
const NO_HMR = `(() => { const WS = window.WebSocket; window.WebSocket = function (url, proto) { const s = new WS(url, proto); const hmr = proto === 'vite-hmr' || (Array.isArray(proto) && proto.includes('vite-hmr')); if (hmr) { const add = s.addEventListener.bind(s); s.addEventListener = (type, fn, o) => add(type, type === 'message' ? (ev) => { try { const j = JSON.parse(ev.data); if (j && (j.type === 'full-reload' || j.type === 'update' || j.type === 'prune' || j.type === 'error')) return } catch {} fn(ev) } : fn, o) } return s }; window.WebSocket.prototype = WS.prototype; Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 }) })()`

/** 페이지 안 도우미 — 합성 입력 (timeStamp 는 얼린 시계) · 과녁 고르기 */
const HELP = `
const w = (ms) => window.__rec.wait(ms);
const until = async (f, n = 300, ms = 200) => { for (let i = 0; i < n; i++) { let v; try { v = f() } catch { v = 0 } if (v) return v; await w(ms) } throw new Error('기다림 끝 ' + String(f).slice(0, 120)) };
const cv = () => [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
const stamp = (e) => { Object.defineProperty(e, 'timeStamp', { value: performance.now() }); return e };
const ptr = (type, x, y, o = {}) => cv().dispatchEvent(stamp(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: o.id ?? 1, pointerType: 'mouse', isPrimary: (o.id ?? 1) === 1, button: o.button ?? 0, buttons: o.buttons ?? 0, shiftKey: !!o.shift })));
const key = (code, k, shift = false) => { window.dispatchEvent(stamp(new KeyboardEvent('keydown', { code, key: k, shiftKey: shift, bubbles: true, cancelable: true }))); window.dispatchEvent(stamp(new KeyboardEvent('keyup', { code, key: k, shiftKey: shift, bubbles: true, cancelable: true }))) };
const right = (x, y, shift = false) => { ptr('pointermove', x, y); ptr('pointerdown', x, y, { button: 2, buttons: 2, shift }); ptr('pointerup', x, y, { button: 2, buttons: 0, shift }) };
const S = () => window.__fieldSquads();
const gOf = (s) => s.grp === 'front' ? 0 : s.grp === 'bows' ? 1 : s.grp === 'horse' ? (s.wing === 1 ? 4 : 2) : -1;
const ours = (g) => S().squads.filter(s => s.side === 0 && s.men > 0 && gOf(s) === g);
const mid = (arr) => arr.length === 0 ? null : { x: arr.reduce((a, s) => a + s.x, 0) / arr.length, y: arr.reduce((a, s) => a + s.y, 0) / arr.length };
const tick = (n) => window.__rec.tick(${FRAME}, n);
`

/** 장면 — 입력을 넣고 과녁 좌표를 돌려준다 */
const SCENE = `(async () => {
  const vw = innerWidth, vh = innerHeight
  const inView = (p) => p && p.x > 8 && p.x < vw - 8 && p.y > 8 && p.y < vh - 8
  const log = {}
  // 1. 위 날개 기병(g2) → 우리 쪽에 가장 가까운 적 대를 친다
  const horse = mid(ours(2))
  // 미니맵·단추에 가린 적 대는 빼고 (그 자리의 맨 위가 판 캔버스인 것만)
  const foes = S().squads.filter(s => s.side === 1 && s.men > 0 && inView(s) && document.elementFromPoint(s.x, s.y) === cv())
  const foe = horse && foes.length ? foes.slice().sort((a, b) => ((a.x - horse.x) ** 2 + (a.y - horse.y) ** 2) - ((b.x - horse.x) ** 2 + (b.y - horse.y) ** 2))[0] : null
  key('Digit3', '3'); await tick(1)
  if (foe) right(foe.x, foe.y)
  log.attack = { from: horse, foe: foe && { id: foe.id, x: foe.x, y: foe.y }, selAfter: S().sel.slice() }
  await tick(1)
  // 2. 아래 날개 기병(g4 · 없으면 장수) → 땅에 마디 셋 (앞으로 · 위로 · 앞으로)
  const low = ours(4)
  const pathG = low.length ? 4 : 3
  const from = low.length ? mid(low) : (() => { const h = S().heroes.find(h => h.side === 0); return h && { x: h.x, y: h.y } })()
  if (pathG === 4) key('Digit4', '4'); else key('Digit5', '5')
  await tick(1)
  const fx = foe ? foe.x : vw * 0.7
  const dir = fx >= (from?.x ?? vw / 2) ? 1 : -1
  const clampX = (x) => Math.max(vw * 0.06, Math.min(vw * 0.94, x)), clampY = (y) => Math.max(vh * 0.16, Math.min(vh * 0.78, y))
  const p1 = { x: clampX(from.x + dir * vw * 0.10), y: clampY(from.y + vh * 0.06) }
  const p2 = { x: clampX(from.x + dir * vw * 0.20), y: clampY(from.y + vh * 0.16) }
  const p3 = { x: clampX(from.x + dir * vw * 0.30), y: clampY(from.y + vh * 0.08) }
  right(p1.x, p1.y); right(p2.x, p2.y, true); right(p3.x, p3.y, true)
  log.path = { g: pathG, from, pts: [p1, p2, p3], selAfter: S().sel.slice() }
  await tick(1)
  // 3. 앞줄(키 1) 고름 → 앞줄 + 활 둘레를 끌어 고르는 상자로 감싸고 놓음
  key('Digit1', '1'); await tick(1)
  const two = [...ours(0), ...ours(1)]
  const pad = Math.max(18, vh * 0.06)
  const bx0 = Math.min(...two.map(s => s.x)) - pad, by0 = Math.min(...two.map(s => s.y)) - pad
  const bx1 = Math.max(...two.map(s => s.x)) + pad, by1 = Math.max(...two.map(s => s.y)) + pad
  ptr('pointerdown', bx0, by0, { id: 1, buttons: 1 })
  for (let i = 1; i <= 6; i++) { ptr('pointermove', bx0 + (bx1 - bx0) * i / 6, by0 + (by1 - by0) * i / 6, { id: 1, buttons: 1 }); await tick(1) }
  ptr('pointerup', bx1, by1, { id: 1 })
  log.boxSelect = { box: [bx0, by0, bx1, by1], selAfter: S().sel.slice() }
  await tick(1)
  // 4. 빈 땅에서 끌어 고르는 상자를 그리는 도중 (포인터 7 · 놓지 않는다) — 우리 진 앞 빈 땅(진격 줄과 길 사이)
  const ourMid = mid(S().squads.filter(s => s.side === 0 && s.men > 0))
  const dx0 = clampX(ourMid.x + dir * vw * 0.16), dy0 = vh * 0.40
  const dx1 = clampX(dx0 + dir * vw * 0.14), dy1 = vh * 0.62
  ptr('pointerdown', dx0, dy0, { id: 7, buttons: 1 })
  for (let i = 1; i <= 4; i++) { ptr('pointermove', dx0 + (dx1 - dx0) * i / 4, dy0 + (dy1 - dy0) * i / 4, { id: 7, buttons: 1 }); await tick(1) }
  log.dragging = { box: [dx0, dy0, dx1, dy1] }
  // 5. 마우스(포인터 1)를 위 날개 기병(g2 · 골라지지 않음) 위에
  const hv = mid(ours(2)) ?? mid(ours(4))
  if (hv) ptr('pointermove', hv.x, hv.y, { id: 1 })
  log.hover = hv
  await tick(2)
  log.final = { tick: S().tick, sel: S().sel.slice(), phase: S().phase }
  return log
})()`

async function main(): Promise<number> {
  const exe = CHROMES.find((p) => existsSync(p))
  if (exe === undefined) throw new Error('크롬을 못 찾았다')
  const code = await fetch(`${BASE}/field.html`).then((r) => r.status).catch(() => 0)
  if (code !== 200) throw new Error(`시험 서버가 없다 (${BASE}/field.html → ${code}) — 다시 띄우지 않는다`)
  mkdirSync(OUT, { recursive: true })
  const prof = mkdtempSync(join(tmpdir(), 'field-marks-'))
  const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${prof}`, '--window-size=1920,1080', '--no-first-run', '--mute-audio', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
  let fails = 0
  try {
    let tabs: any = null
    for (let i = 0; i < 60 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json() } catch { await sleep(200) } }
    const ws = new WebSocket(tabs.find((t: any) => t.type === 'page').webSocketDebuggerUrl)
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
    let id = 0
    const waits = new Map<number, (v: any) => void>()
    const errs: string[] = []
    ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).slice(0, 200)); if (m.id !== undefined) { waits.get(m.id)?.(m.result ?? m.error); waits.delete(m.id) } }
    const call = (method: string, params: object = {}): Promise<any> => new Promise((r) => { const k = ++id; waits.set(k, r); ws.send(JSON.stringify({ id: k, method, params })) })
    const ev = async (expression: string, ms = 120000): Promise<any> => { const r = await Promise.race([call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }), sleep(ms).then(() => { throw new Error('페이지 식이 끝나지 않았다') })]); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value }
    await call('Page.enable'); await call('Runtime.enable')
    await call('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK })
    await call('Page.addScriptToEvaluateOnNewDocument', { source: NO_HMR })
    for (const [W, H] of SIZES) {
      const dpr = W < 1200 ? 2 : 1
      const name = `${TAG}-${W}x${H}`
      try {
        await call('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: false })
        await call('Page.navigate', { url: `${BASE}/field.html?mvp&seed=${SEED}&lang=ko` })
        await sleep(1200)
        // 새 크롬의 첫 열기는 개발 서버가 모듈을 굽느라 느리다 — 못 열면 한 번 다시 연다
        const open = `(async () => { ${HELP} await until(() => typeof window.__fieldSquads === 'function' && window.__fieldSquads().phase === 'ready' && document.querySelector('.fd-go:not([hidden])'), 450, 200); await window.__rec.ready(); await w(1500); return 1 })()`
        try { await ev(open) } catch { say(name, '첫 열기 실패 — 다시 연다'); await call('Page.navigate', { url: `${BASE}/field.html?mvp&seed=${SEED}&lang=ko` }); await sleep(1500); await ev(open) }
        // 얼린다 — 여기부터 시간은 우리가 넘긴다 (늘 같은 T0 에서)
        await ev(`window.__rec.freeze(${T0}); 1`)
        // 얼리기 전에 걸어 둔 진짜 rAF 하나가 진짜 시각으로 한 번 더 돈다 — 그것이 지나간 뒤에 판을 시작해야
        // 시작 뒤 프레임 간격이 음수가 되지 않는다 (12-01 · 같은 씨앗인데 틱이 6/13 으로 갈리던 것)
        await ev(`window.__rec.wait(400).then(() => 1)`)
        await ev(`(async () => { ${HELP} await tick(2); document.querySelector('.fd-go').click(); await tick(${PRE}); return 1 })()`)
        // 그림이 다 오고 땅 손질(일꾼 스레드)이 끝날 때까지 진짜 시간으로 기다린다 (판 시계는 언 채)
        const left = await ev(`window.__rec.ready()`)
        if (left > 0) say(name, '그림이 끝내 안 옴', left)
        // 땅 손질은 처음 그릴 때 시작되고, 끝나면 다음 그림부터 바뀐 땅이 나온다 — 한 칸 그려 손질을 걸고 넉넉히 기다린다
        await ev(`window.__rec.tick(${FRAME}, 1).then(() => window.__rec.wait(6000)).then(() => 1)`)
        if (flag('probe')) say(name, JSON.stringify(await ev(`(() => { const s = window.__fieldSquads(); return { tick: s.tick, phase: s.phase, sel: s.sel, squads: s.squads.map(q => [q.id, q.side, q.grp, q.wing, q.men, Math.round(q.x), Math.round(q.y)]), heroes: s.heroes.map(h => [h.side, h.id, Math.round(h.x), Math.round(h.y)]) } })()`)))
        const log = await ev(`(async () => { ${HELP} return await ${SCENE} })()`)
        // 첫 판 안내(아래 가운데 말풍선)는 표지가 아니다 — 걷어 낸다
        await ev(`document.querySelectorAll('[data-first-use]').forEach(e => e.remove()); 1`)
        await ev(`window.__rec.ready()`)
        const shot = await call('Page.captureScreenshot', { format: 'png' })
        writeFileSync(`${OUT}/${name}.png`, Buffer.from(shot.data, 'base64'))
        // 확대 조각: 고른 부대(앞줄·활) + 길 + 상자 둘레를 감싸는 네모를 2~3배
        const pts: { x: number; y: number }[] = []
        const b = log.boxSelect?.box as number[] | undefined
        if (b) pts.push({ x: b[0]!, y: b[1]! }, { x: b[2]!, y: b[3]! })
        const d = log.dragging?.box as number[] | undefined
        if (d) pts.push({ x: d[0]!, y: d[1]! }, { x: d[2]!, y: d[3]! })
        if (log.hover) pts.push(log.hover)
        const m = Math.max(40, H * 0.1)
        let x0 = Math.min(...pts.map((p) => p.x)) - m, y0 = Math.min(...pts.map((p) => p.y)) - m
        let x1 = Math.max(...pts.map((p) => p.x)) + m, y1 = Math.max(...pts.map((p) => p.y)) + m
        // 너무 넓으면 가운데에서 화면의 45% 폭으로 자른다
        const maxW = W * 0.45, maxH = H * 0.6
        if (x1 - x0 > maxW) { const c = (x0 + x1) / 2; x0 = c - maxW / 2; x1 = c + maxW / 2 }
        if (y1 - y0 > maxH) { const c = (y0 + y1) / 2; y0 = c - maxH / 2; y1 = c + maxH / 2 }
        x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1)
        const scale = Math.min(3, Math.max(2, 900 / Math.max(1, x1 - x0))) / dpr
        const z = await call('Page.captureScreenshot', { format: 'png', clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0, scale } })
        writeFileSync(`${OUT}/${name}-zoom.png`, Buffer.from(z.data, 'base64'))
        writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ size: [W, H], dpr, seed: SEED, pre: PRE, zoomClip: [x0, y0, x1, y1], log }, null, 1))
        say('찍음', `${OUT}/${name}.png`, `틱 ${log.final?.tick}`, `고름 [${log.final?.sel}]`, `진격 ${log.attack?.foe ? 'O' : 'X'}`, `길 g${log.path?.g}`, errs.length ? `페이지 오류 ${errs.length}: ${errs[0]}` : '')
        errs.length = 0
      } catch (e) {
        fails++
        say('실패', name, String((e as Error).message ?? e).slice(0, 300))
      }
    }
    ws.close()
  } finally {
    chrome.kill()
    await sleep(600)
    for (let i = 0; i < 40 && existsSync(prof); i++) { try { rmSync(prof, { recursive: true, force: true }) } catch { await sleep(500) } }
    if (existsSync(prof)) say('임시 프로필을 못 지웠다 — 손으로 지운다:', prof)
  }
  return fails > 0 ? 1 : 0
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/field-marks-shot.ts')) process.exit(await main())
