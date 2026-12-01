/**
 * 예고편 녹화 — 헤드리스 크롬(CDP)으로 게임 화면을 **프레임 단위**로 찍어 mp4 클립을 만든다 (docs/realm/TRAILER.md · STEAM-STORE §6).
 *
 *   node --experimental-strip-types tools/trailer-rec.ts <장면,장면,..|all|list> [--sec 5] [--fps 30] [--size 1920x1080] [--lang en] [--out D:/에셋창고/trailer/clips] [--port 5174] [--keep] [--seek 34.2] [--who guya-3]
 *
 * 시계: 실시간 캡처가 아니라 **시간을 우리가 넘긴다.** 페이지가 열리기 전에 rAF · performance.now · Date.now · setTimeout/Interval ·
 *   CSS/웹 애니메이션 · <video> 를 「얼릴 수 있는 시계」(__rec)로 갈아 끼운다. 장면을 연 뒤 __rec.freeze() 로 얼리고,
 *   프레임마다 __rec.tick(1000/fps) 로 한 칸 밀고 Page.captureScreenshot 으로 찍는다 → 찍는 데 얼마가 걸려도 영상 속 시간은 정확하다.
 *   (Emulation.setVirtualTimePolicy 는 12-01 시험에서 rAF 가 예산마다 돌지 않아 30칸 중 5칸이 앞 칸 그대로였고, 게임 시계가 뒤로 튀었다 ·
 *    새 헤드리스(크롬 158)엔 HeadlessExperimental.beginFrame 이 없다.)
 * 영상(<video>)은 얼린 뒤 play() 를 먹고, 칸마다 currentTime 을 직접 넘겨 seeked 를 기다린다.
 * 찍은 칸은 디스크에 쌓지 않고 ffmpeg 에 바로 흘려 H.264 · yuv420p 로 굽는다 (--keep 이면 낱 칸도 D:/에셋창고/tmp/trailer-frames 에 남김).
 * 소리 없음(--mute-audio) · 개발 서버(5174)가 떠 있어야 한다(개발판 손잡이 __op2 · __raid · __ascend 를 쓴다) · 5173 금지.
 * 판 저장은 헤드리스 임시 프로필(D:/에셋창고/tmp)에만 넣고 끝나면 지운다. 바이트 HMR 새로 고침은 막는다(landscape-audit 와 같은 길).
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from './tmp-root.ts'

const argv = process.argv.slice(2)
const opt = (n: string): string | undefined => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined }
const flag = (n: string): boolean => argv.includes(`--${n}`)
const PORT_APP = opt('port') ?? '5174'
if (PORT_APP === '5173') throw new Error('5173 은 형이 플레이 중일 수 있다 — 5174 를 쓴다')
const BASE = `http://localhost:${PORT_APP}`
const FPS = Number(opt('fps') ?? 30)
const [W, H] = (opt('size') ?? '1920x1080').split('x').map(Number) as [number, number]
const LANG = opt('lang') ?? 'en'
const OUT = opt('out') ?? 'D:/에셋창고/trailer/clips'
export const FF = process.env['FFMPEG'] ?? 'C:/Users/my/AppData/Roaming/Python/Python39/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
const SAVE_DIR = 'D:/에셋창고/tmp/trailer-saves'
const CDP_PORT = 9800 + Math.floor(Math.random() * 60)
const CHROMES = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const say = (...a: unknown[]): void => { process.stdout.write(a.join(' ') + '\n') }

/** 얼릴 수 있는 시계 — 페이지 스크립트보다 먼저 깔린다. freeze() 전에는 진짜 시계 그대로 */
const CLOCK = `(() => {
  if (window.__rec) return
  const R = { raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window), now: performance.now.bind(performance), dnow: Date.now.bind(Date), st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window), si: window.setInterval.bind(window), ci: window.clearInterval.bind(window), play: HTMLMediaElement.prototype.play, pause: HTMLMediaElement.prototype.pause }
  let frozen = false, t = 0, dOff = 0, qid = 1, tid = 1e7
  const q = new Map(), timers = new Map(), want = new WeakMap(), ran = new WeakSet(), decoded = new WeakSet(), bgs = new Map()
  window.requestAnimationFrame = (cb) => { if (!frozen) return R.raf(cb); const k = qid++; q.set(k, cb); return k }
  window.cancelAnimationFrame = (k) => { if (q.has(k)) q.delete(k); else R.caf(k) }
  performance.now = () => (frozen ? t : R.now())
  Date.now = () => (frozen ? Math.round(dOff + t) : R.dnow())
  window.setTimeout = (fn, ms, ...a) => { if (!frozen) return R.st(fn, ms, ...a); const k = tid++; timers.set(k, { at: t + Math.max(0, Number(ms) || 0), fn, a, every: 0 }); return k }
  window.setInterval = (fn, ms, ...a) => { if (!frozen) return R.si(fn, ms, ...a); const k = tid++; const e = Math.max(1, Number(ms) || 0); timers.set(k, { at: t + e, fn, a, every: e }); return k }
  window.clearTimeout = (k) => { if (timers.has(k)) timers.delete(k); else R.ct(k) }
  window.clearInterval = (k) => { if (timers.has(k)) timers.delete(k); else R.ci(k) }
  const imgs = []; const sd = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src"); Object.defineProperty(HTMLImageElement.prototype, "src", { get() { return sd.get.call(this) }, set(v) { imgs.push(new WeakRef(this)); sd.set.call(this, v) }, configurable: true })
  HTMLMediaElement.prototype.play = function () { if (!frozen) return R.play.call(this); want.set(this, true); return Promise.resolve() }
  HTMLMediaElement.prototype.pause = function () { want.set(this, false); return R.pause.call(this) }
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
  const stepVideos = (ms) => {
    const seeks = []
    for (const v of document.querySelectorAll('video')) {
      if (!v.paused) { want.set(v, true); R.pause.call(v) }
      if (want.get(v) !== true || v.readyState < 1 || !Number.isFinite(v.duration)) continue
      let nt = v.currentTime + (ms / 1000) * (v.playbackRate || 1)
      if (nt >= v.duration - 0.001) { if (v.loop) nt = nt % v.duration; else { nt = v.duration; want.set(v, false); v.dispatchEvent(new Event('ended')) } }
      seeks.push(new Promise((r) => { const done = () => r(0); v.addEventListener('seeked', done, { once: true }); R.st(done, 1500) }))
      v.currentTime = nt
    }
    return seeks
  }
  window.__rec = {
    get frozen() { return frozen },
    now: () => t,
    /** 지금까지 src 를 받은 그림이 다 왔나 (안 온 수) */
    pending: () => imgs.map((r) => r.deref()).filter((i) => i && i.src && !i.complete).length,
    /** 화면의 그림이 다 왔나 — <img> 는 받고 디코드까지 · CSS 배경 그림은 같은 주소를 받아 둔다 · 안 왔으면 시계를 얼린 채 기다린다 (남은 수를 돌려준다)
     *  12-01: 등용 연출의 금빛 액자(연출이 뜬 뒤 innerHTML 로 붙는 그림)가 반만 뜬 채 찍혔다 — JS 로 넣은 그림만 세던 pending() 으로는 못 잡았다 */
    async ready(max = 15000) {
      const t0 = R.now()
      for (;;) {
        let pend = 0
        for (const im of document.images) {
          if (!im.getAttribute('src') && !im.currentSrc) continue
          if (!im.complete) { pend++; continue }
          if (im.naturalWidth === 0) continue
          if (!decoded.has(im)) { try { await im.decode() } catch {} decoded.add(im) }
        }
        for (const el of document.querySelectorAll('body *')) {
          const b = getComputedStyle(el).backgroundImage
          if (!b || b === 'none' || !b.includes('url(')) continue
          for (const m of b.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
            const u = m[1]
            if (u.startsWith('data:')) continue
            let im = bgs.get(u)
            if (!im) { im = new Image(); im.src = u; bgs.set(u, im); im.decode().catch(() => {}) }
            if (!im.complete) pend++
          }
        }
        if (pend === 0 || R.now() - t0 > max) return pend
        await new Promise((r) => R.st(r, 100))
      }
    },
    wait: (ms) => new Promise((r) => R.st(r, ms)),
    freeze() {
      if (frozen) return t
      t = R.now(); dOff = R.dnow() - t; frozen = true
      for (const v of document.querySelectorAll('video')) if (!v.paused) { want.set(v, true); R.pause.call(v) }
      return t
    },
    async tick(ms, n = 1, quick = false) {
      for (let i = 0; i < n; i++) {
        t += ms
        runTimers()
        stepAnims(ms)
        const cbs = [...q.values()]; q.clear()
        for (const cb of cbs) { try { cb(t) } catch (e) { console.error(e) } }
        stepAnims(0) // 이 칸에 새로 생긴 CSS 애니메이션도 곧바로 멈춰 둔다 (그림을 기다리는 동안 진짜 시간으로 흐르지 않게)
        const s = stepVideos(ms)
        if (s.length && !quick) await Promise.race([Promise.all(s), new Promise((r) => R.st(r, 1500))])
        await Promise.resolve()
      }
      return t
    },
  }
})()`

/** 바이트 HMR 새로 고침·갱신 소식을 버린다 — 찍는 도중 다른 일꾼이 src 를 고쳐도 판이 다시 읽히지 않게 (tools/landscape-audit.ts 와 같은 길) */
const NO_HMR = `(() => { const WS = window.WebSocket; window.WebSocket = function (url, proto) { const s = new WS(url, proto); const hmr = proto === 'vite-hmr' || (Array.isArray(proto) && proto.includes('vite-hmr')); if (hmr) { const add = s.addEventListener.bind(s); s.addEventListener = (type, fn, o) => add(type, type === 'message' ? (ev) => { try { const j = JSON.parse(ev.data); if (j && (j.type === 'full-reload' || j.type === 'update' || j.type === 'prune' || j.type === 'error')) return } catch {} fn(ev) } : fn, o) } return s }; window.WebSocket.prototype = WS.prototype; Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 }) })()`

/** 페이지 안 도우미 (얼리기 전 · 진짜 시계) */
const HELP = `
const w = (ms) => (window.__rec ? window.__rec.wait(ms) : new Promise((r) => setTimeout(r, ms)));
const until = async (f, n = 300, ms = 200) => { for (let i = 0; i < n; i++) { let v; try { v = f() } catch { v = 0 } if (v) return v; await w(ms) } throw new Error('기다림 끝 ' + String(f).slice(0, 120)) };
const q = (s) => document.querySelector(s);
const clk = async (sel, ms = 900) => { const e = await until(() => q(sel)); e.click(); await w(ms) };
`

/** 판 저장(tools/phone-save.ts) — 없으면 만든다. kind[@계절 더 넘기기] */
function ensureSave(kind: string, env: Record<string, string> = {}): string {
  mkdirSync(SAVE_DIR, { recursive: true })
  const tag = `${kind}${Object.keys(env).length > 0 ? '-' + Object.values(env).join('') : ''}`.replace('@', 'a')
  const f = `${SAVE_DIR}/${tag}.json`
  if (!existsSync(f)) {
    const [k0, adv] = kind.split('@')
    const r = spawnSync('node', ['--experimental-strip-types', 'tools/phone-save.ts', f, k0!], { encoding: 'utf8', env: { ...process.env, ADV: adv ?? '0', ...env } })
    if (!existsSync(f)) throw new Error(`판 저장을 못 만들었다 ${kind}: ${r.stderr}`)
  }
  return readFileSync(f, 'utf8')
}

interface Ctx {
  call: (m: string, p?: object) => Promise<any>
  ev: (e: string) => Promise<any>
  key: (k: string, down: boolean) => Promise<void>
}
interface Scene {
  name: string
  /** 한 줄 설명 (list) */
  note: string
  /** 주소 (lang 은 도구가 붙인다) */
  url: string
  /** 판 저장 (phone-save.ts 갈래) · 환경 */
  save?: string
  saveEnv?: Record<string, string>
  /** 판 저장을 고쳐 넣는다 (판 json 을 제자리에서 · 헤드리스 임시 프로필에만 들어간다) */
  patch?: (j: any) => void
  /** 저장 칸에 더 넣을 것 */
  ls?: Record<string, string>
  /** 판 저장을 넣었으면 이어하기를 눌러 들어간다 */
  cont?: boolean
  /** 얼리기 전 페이지 식 (진짜 시계 · HELP 를 쓸 수 있다) */
  setup: string
  /** 얼린 뒤 찍지 않고 밀 칸 수, 또는 이 식이 참이 될 때까지 (최대 칸) */
  preroll?: number
  prerollUntil?: { expr: string; max: number }
  /** 칸마다 찍기 전에 도는 식 (window.__f = 칸 번호) */
  perFrame?: string
  /** 손놀림 (칸 번호 → 키 누름 등) */
  act?: (c: Ctx, frame: number) => Promise<void>
  sec: number
  /** 화면을 이만큼 키워 찍는다 (뷰포트 W/z × H/z · 배율 z — 폰 가로에 맞춘 화면이 1920 에서 작을 때) */
  zoom?: number
  /** 찍기 전 숨길 것 (CSS) */
  hideCss?: string
}

// ── 열전(raid) 도우미: 검수 재생(실제 입력 재생)으로 판을 세우고 두목 구간으로 뛴다 (tools/out/boss-study/cap2.ts 와 같은 길) ──
const RAID_SETUP = (stage: string, big: boolean, extra = ''): string => `
  await until(() => window.__raid && q('.review-tools select[aria-label="검수 스테이지"]'), 600, 250)
  q('.review-tools select[aria-label="검수 스테이지"]').value = '${stage}'; q('button[data-until="0"]').click()
  await until(() => (q('.review-tools output')?.textContent || '').includes('격파'), 300, 300)
  const s = __raid()
  for (let i = 0; i < 5 && s.offers.length; i++) { const b = q('#overlay .choices button'); if (!b) break; b.click() }
  ${big ? `s.t = 1138; s.giantFlow.midSpawned = true; s.giantFlow.midDefeated = true; s.nextElite = 99999; for (const e of s.enemies) if (e.kind === 'boss' && !e.giant) e.hp = 0` : `s.t = 598; s.nextElite = 99999`}
  s.maxHp = 99999; s.hp = 99999
  { const st = document.createElement("style"); st.textContent = "#health { visibility: hidden !important }"; document.head.appendChild(st) }
  ${extra}
  for (let i = 0; i < 5; i++) { const b = q('#overlay .choices button'); if (b && !q('#overlay').hidden) b.click() }
  q('#resume')?.click(); const r = q('.review-tools'); if (r) r.hidden = true
  window.__keep = () => { const s = __raid(); const o = q('#overlay'); if (!o.hidden) { const b = o.querySelector('.choices button'); if (b) b.click(); q('#resume')?.click() } if (s.state === 'playing') s.hp = s.maxHp; if (s.t > 1320) s.t = 1200 }
  await w(4000)
`
const RAID_KEEP = `window.__keep && window.__keep()`

/** 열전 장수를 네모를 그리며 걷게 — 칸 번호로 방향키를 바꾼다 (WASD) */
function walkCircle(period = 45): (c: Ctx, f: number) => Promise<void> {
  const seq = ['d', 's', 'a', 'w']
  return async (c, f) => {
    if (f % period !== 0) return
    const i = Math.floor(f / period)
    if (f > 0) await c.key(seq[(i + seq.length - 1) % seq.length]!, false)
    await c.key(seq[i % seq.length]!, true)
  }
}


/** 옥의 적장을 바꾼다 — phone-save 의 woo/woo0 판에서 갇힌 장수 자리를 id 장수에게 넘긴다 (그 장수는 본디 나라 faction 의 장수로 되돌려 가둔다 · 원래 갇혔던 장수는 제 나라 도읍으로 풀어 준다) */
function captiveIs(id: string, faction: string): (j: any) => void {
  return (j) => {
    const r = j.realm, x = r.heroes[id]
    const old = Object.values<any>(r.heroes).find((h) => h.status === 'captive' && h.captor === r.player)
    if (x === undefined || old === undefined || old.id === id) throw new Error('옥 바꾸기 실패 ' + id)
    for (const a of Object.values<any>(r.armies)) if (a.hero === id) a.hero = null
    x.faction = faction
    for (const k of ['status', 'captor', 'at', 'post', 'caughtAt', 'persuade']) x[k] = old[k]
    old.status = 'free'; delete old.captor; delete old.persuade; delete old.caughtAt; old.at = r.factions[old.faction]?.capital ?? null
  }
}

/** 녹화용 커서 — 헤드리스는 마우스 커서를 안 찍으니 실제로 보낸 마우스 입력 좌표에 커서 그림을 얹는다(입력을 지어내지 않는다 · 누를 때 살짝 작아진다) */
const CURSOR = `(() => { if (document.getElementById('rec-cursor')) return; const d = document.createElement('div'); d.id = 'rec-cursor'
  d.style.cssText = 'position:fixed;left:0;top:0;width:50px;height:64px;z-index:2147483647;pointer-events:none;transform-origin:0 0;filter:drop-shadow(0 2px 3px #000a)'
  d.innerHTML = '<svg viewBox="0 0 34 44" width="50" height="64"><path d="M2 2 L2 36 L11 28 L17 42 L23 39 L17 25 L30 25 Z" fill="#fff" stroke="#111" stroke-width="2.2" stroke-linejoin="round"/></svg>'
  document.body.appendChild(d); window.__cur = (x, y, down) => { d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.transform = down ? 'scale(.86)' : 'none' } })()`

/** 마우스 길 — [칸, x, y, 할 일('left'|'right'|'wheel'|'')] · 칸 사이는 부드럽게 옮기며 칸마다 실제 mouseMoved 를 보낸다 */
type Step = readonly [number, number, number, '' | 'left' | 'right' | 'wheel']
function mousePath(steps: readonly Step[]): (c: Ctx, f: number) => Promise<void> {
  let down = -1
  return async (c, f) => {
    let i = steps.findIndex((s) => s[0] > f); if (i < 0) i = steps.length
    const a = steps[Math.max(0, i - 1)]!, b = steps[Math.min(steps.length - 1, i)]!
    const p = b[0] === a[0] ? 1 : Math.min(1, (f - a[0]) / (b[0] - a[0])), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2
    const x = Math.round(a[1] + (b[1] - a[1]) * e), y = Math.round(a[2] + (b[2] - a[2]) * e)
    await c.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    const hit = steps.find((s) => s[0] === f && s[3] !== '')
    if (hit !== undefined) {
      if (hit[3] === 'wheel') for (let k = 0; k < 6; k++) await c.call('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: -400 })
      else { await c.call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: hit[3], buttons: hit[3] === 'left' ? 1 : 2, clickCount: 1 }); down = f }
    }
    if (down >= 0 && f === down + 3) { const s = steps.find((q) => q[0] === down)!; await c.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: s[3], buttons: 0, clickCount: 1 }); down = -1 }
    await c.ev(`window.__cur && window.__cur(${x}, ${y}, ${down >= 0})`)
  }
}
const SPLASH = `new Promise((res) => { const t0 = Date.now(); const f = () => { const sp = document.getElementById('splash'); const lc = document.querySelector('.loadcov'); if (lc) lc.click(); if (((!sp || sp.classList.contains('out') || getComputedStyle(sp).visibility === 'hidden') && !lc) || Date.now() - t0 > 60000) setTimeout(res, 600); else setTimeout(f, 200) }; f() })`

export const SCENES: Scene[] = [
  {
    name: 'op-map', note: '0~3 새 오프닝 M6 — 지도 위에 일흔여덟 나라 깃발이 남→북으로 선다 (?op=2 · __op2 · --seek 로 시작 초)',
    url: '/realm.html?op=2', setup: `await until(() => typeof window.__op2 === 'object', 600, 250); __op2.open(); await __op2.seek(window.__seek ?? 34.2); await w(1500)`,
    perFrame: `if (window.__f === 0) __op2.run()`, sec: 3.5, hideCss: '#opening .opskip, #opening .op2-cap { display: none !important }',
  },
  {
    name: 'raid-boss', note: '20~25 열전 숲 — 거대 두목 구미호와 싸움 (검수 재생 → 1138초로 뛰기)',
    url: '/raid.html?review&stage=forest&silent', setup: RAID_SETUP('forest', true, `q('#zoom')?.click()`),
    prerollUntil: { expr: `(() => { ${RAID_KEEP}; const g = __raid().giantFlow?.finalOwner?.giant; return !!g && g.state !== 'entry' && g.state !== 'roar' })()`, max: 60 * 60 },
    perFrame: RAID_KEEP, act: walkCircle(40), sec: 6, zoom: 1.5,
  },
  {
    name: 'raid-entry', note: '20~25 열전 숲 — 구미호 등장 (거대 두목이 막 들어서는 순간)',
    url: '/raid.html?review&stage=forest&silent', setup: RAID_SETUP('forest', true),
    prerollUntil: { expr: `(() => { ${RAID_KEEP}; return !!__raid().giantFlow?.finalOwner })()`, max: 60 * 60 },
    perFrame: RAID_KEEP, sec: 5, zoom: 1.5,
  },
  {
    name: 'raid-mid', note: '열전 숲 — 대두목 땅금(중간 두목)',
    url: '/raid.html?review&stage=forest&silent', setup: RAID_SETUP('forest', false),
    prerollUntil: { expr: `(() => { ${RAID_KEEP}; return !!__raid().enemies.find((x) => x.kind === 'boss' && x.champion) })()`, max: 60 * 120 },
    perFrame: RAID_KEEP, act: walkCircle(30), sec: 5, zoom: 1.5,
  },
  {
    name: 'raid-wake', note: '13~20 열전 — 비기(Space) 각성 컷인 → 각성한 장수가 싸운다',
    url: '/raid.html?review&stage=forest&silent', setup: RAID_SETUP('forest', false, `s.permanentAwake = true; s.appearanceAwake = true; s.skillCd = 0`),
    preroll: 20, perFrame: `${RAID_KEEP}; if (window.__f < 9) __raid().skillCd = 0`,
    act: async (c, f) => { if (f === 8) { await c.key(' ', true); await c.key(' ', false) } await walkCircle(40)(c, f) }, sec: 6, zoom: 1.5,
  },
  {
    name: 'awaken', note: '13~20 본편 각성 연출 — __ascend(장수) (판 저장 none@2 · 변한 구야 · --who 로 장수)',
    url: '/realm.html', save: 'none@2', saveEnv: { REGION: 'byeonhan-mini', NATION: 'guya' }, cont: true,
    setup: `await until(() => typeof window.__ascend === 'function', 300, 250); window.__ascend(window.__who ?? 'guya-3'); await w(300)`, sec: 7,
  },
  {
    name: 'duel', note: '20~25 장수 겨루기 — 깃발을 눌러 맞붙음 (duel.html)',
    url: '/duel.html?me=aryeong&foe=haebi&muMe=5&muFoe=5&tier=1&seed=1',
    setup: `await until(() => typeof window.__duelMode === 'function' && q('.dflag'), 300, 250); await w(1500); q('.dflag').click(); await w(200)
      window.__bot = { ev: 0, lastRush: -99, tapped: new Set() }
      window.__duelBot = () => { const S = window.__bot, mode = window.__duelMode(); if (mode === 'intro') { q('.dskip')?.click(); return } if (mode !== 'duel') return; const d = window.__duel(); if (d.over !== null) return
        if (d.phase === 'rush') { if (d.t - S.lastRush >= 6) { S.lastRush = d.t; const i = (d.t / 6) | 0; window.__duelTap(0.3 + 0.4 * ((i * 37) % 10) / 10, 0.25 + 0.5 * ((i * 61) % 10) / 10) } return }
        for (const c of d.cues) { if (c.done !== null || d.t < c.t0 || S.tapped.has(c.id)) continue; if (d.t >= c.hitAt - 1) { S.tapped.add(c.id); window.__duelTap(c.x, c.y) } } }`,
    prerollUntil: { expr: `(() => { window.__duelBot(); return window.__duelMode() === 'duel' })()`, max: 30 * 20 },
    perFrame: `window.__duelBot()`, sec: 10,
  },
  {
    name: 'persuade', note: '8~13 회유 담판 — 옥의 적장을 설득 (판 저장 woo0)',
    url: '/realm.html', save: 'woo0', saveEnv: { REGION: 'byeonhan-mini', NATION: 'guya' }, cont: true,
    setup: `const t = q('[data-act="dp-talk"]'); if (t) { t.click(); await w(2500) }`,
    perFrame: `const F = window.__f; if (F === 12 || F === 80 || F === 150) { const s = document.querySelectorAll('[data-act="dp-sel"]'); (s[2] ?? s[0])?.click() } if (F === 40 || F === 100 || F === 170) document.querySelector('[data-act="dp-say"]')?.click(); if (F === 230) document.querySelector('[data-act="dp-hand"]')?.click()`, sec: 16,
  },
  {
    name: 'battle', note: '3~8 본편 연습 싸움 — 맡김(자동)으로 풀리는 실제 전투 (첫 화면 「더 보기」 · tools/war-perf.ts 와 같은 길 · --seed N 으로 연습 판을 고정 · 연습 판은 Math.random 으로 고른다)',
    url: '/realm.html',
    setup: `if (window.__sparDuelOn) window.__sparDuel = true; if (window.__seed) { let a = window.__seed; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } } await clk('.fmore summary', 600); await clk('[data-act=spar-open]', 900); await until(() => q('.wopen')); await w(500); q('.wopen')?.click(); await w(1500); await clk('[data-war=auto]', 300); q('[data-war=auto-yes]')?.click(); await w(300); q('[data-war=speed][data-speed="2"]')?.click(); await w(50)`,
    sec: 20,
  },
  {
    name: 'joined', note: '회유가 끝난 다음 달 — 적장이 우리 장수가 되는 등용 연출(hireSceneHtml · persuade) (판 저장 woo0 · 담판 세 마디 → 손 → 확인 → 달 넘김은 찍지 않고 진짜 시간으로)',
    url: '/realm.html', save: 'woo0', saveEnv: { REGION: 'byeonhan-mini', NATION: 'guya' }, cont: true,
    setup: `const t = q('[data-act="dp-talk"]'); if (t) { t.click(); await w(2500) }
      for (let i = 0; i < 3; i++) { const s = document.querySelectorAll('[data-act="dp-sel"]'); (s[2] ?? s[0])?.click(); await w(700); q('[data-act="dp-say"]')?.click(); await w(2600) }
      q('[data-act="dp-hand"]')?.click(); await w(3500); q('[data-act="dp-ok"]')?.click(); await w(1500)
      q('[data-act="next"]')?.click(); await w(1300); if (!q('.cere') && !q('[data-act="rep-close"]')) q('[data-act="next"]')?.click(); await w(60)`,
    sec: 9,
  },
  {
    name: 'raid-wake2', note: '13~20 열전 — 판 확대(#zoom) 하고 비기 → 각성한 장수가 떼를 쓸어 버림 (컷인 뒤를 쓴다)',
    url: '/raid.html?review&stage=forest&silent', setup: RAID_SETUP('forest', false, `s.permanentAwake = true; s.appearanceAwake = true; s.skillCd = 0; q('#zoom')?.click()`),
    preroll: 20, perFrame: `${RAID_KEEP}; if (window.__f < 9) __raid().skillCd = 0`,
    act: async (c, f) => { if (f === 8 || f === 120) { await c.key(' ', true); await c.key(' ', false) } await walkCircle(40)(c, f) }, sec: 8, zoom: 1.5,
  },
  {
    name: 'raid-ninetail', note: '20~25 열전 숲 — 판 확대 · 구미호 아홉 꼬리 (체력 25% 로 내려 그 수를 부른다 · cap2 와 같은 길)',
    url: '/raid.html?review&stage=forest&silent', setup: RAID_SETUP('forest', true, `q('#zoom')?.click()`),
    prerollUntil: { expr: `(() => { ${RAID_KEEP}; const e = __raid().giantFlow?.finalOwner; if (e && e.giant.state !== 'entry' && !window.__hpDone) { window.__hpDone = 1; e.hp = e.max * 0.25 } const g = e?.giant; return !!g && g.state === 'body' && g.attack?.move === 'ninetail' })()`, max: 60 * 90 },
    perFrame: RAID_KEEP, sec: 5, zoom: 1.5,
  },
  {
    name: 'raid-slam', note: '20~25 열전 숲 — 판 확대 · 대두목 땅금 내려찍기 (예고부터)',
    url: '/raid.html?review&stage=forest&silent', setup: RAID_SETUP('forest', false, `q('#zoom')?.click()`),
    prerollUntil: { expr: `(() => { ${RAID_KEEP}; const e = __raid().enemies.find((x) => x.kind === 'boss' && x.champion); return !!e && e.champion.mode === 'tell' && e.pattern === 'slam' })()`, max: 60 * 150 },
    perFrame: RAID_KEEP, sec: 4, zoom: 1.5,
  },
  {
    name: 'awaken-b', note: '13~20 본편 각성 연출 둘째 판 — 송비(비류나) · 15세 선에서 더 무난한 그림 (판 저장 none@2 · 주몽 판 고구려)',
    url: '/realm.html', save: 'none@2', saveEnv: { REGION: 'jumong', NATION: 'goguryeo' }, cont: true,
    setup: `await until(() => typeof window.__ascend === 'function', 300, 250); window.__ascend(window.__who ?? 'jm-songbi'); await w(300)`, sec: 7,
  },
  {
    name: 'field-cav', note: '0~9 실시간 전장(토탈워형) — 시드 4 · 예비 기병 원군 · 무입력이면 29초 무렵 「To the King!」 컷 (HANDOFF 11-27 · field.html?mvp&seed=4&reinforcements=cavalry)',
    url: '/field.html?mvp&seed=4&reinforcements=cavalry',
    setup: `const go = await until(() => q('.fd-go:not([hidden])'), 300, 250); await w(2500); go.click(); await w(30)`,
    sec: 36,
  },
  {
    name: 'joined-f', note: '여장수 등용 — 주몽 판(고구려)에서 비류나의 송비를 옥에 두고(woo0 판을 고침) 담판 → 손 → 다음 달 → 등용 연출 Recruited',
    url: '/realm.html', save: 'woo0', saveEnv: { REGION: 'jumong', NATION: 'goguryeo' }, patch: captiveIs('jm-songbi', 'biryuna'), cont: true,
    setup: `const t = q('[data-act="dp-talk"]'); if (t) { t.click(); await w(2500) }
      for (let i = 0; i < 3; i++) { const s = document.querySelectorAll('[data-act="dp-sel"]'); (s[2] ?? s[0])?.click(); await w(700); q('[data-act="dp-say"]')?.click(); await w(2600) }
      q('[data-act="dp-hand"]')?.click(); await w(3500); q('[data-act="dp-ok"]')?.click(); await w(1500)
      q('[data-act="next"]')?.click(); await w(1300); if (!q('.cere') && !q('[data-act="rep-close"]')) q('[data-act="next"]')?.click(); await w(60)`,
    sec: 9,
  },
  {
    name: 'jail-f', note: '여장수 사로잡힘 — 같은 판의 옥중 담판 첫 화면(쇠창살 속 송비) · 담판을 열고 3초',
    url: '/realm.html', save: 'woo0', saveEnv: { REGION: 'jumong', NATION: 'goguryeo' }, patch: captiveIs('jm-songbi', 'biryuna'), cont: true,
    setup: `await until(() => q('[data-act="dp-talk"]'), 300, 250); await w(1500)`, perFrame: `if (window.__f === 15) document.querySelector('[data-act="dp-talk"]')?.click()`,
    sec: 5,
  },
  {
    name: 'capture-f', note: '여장수 사로잡음 — 본편 사로잡음 장면(쇠창살이 내려와 닫힘 · ceremonyFx 와 같은 그림)을 개발 손잡이 __capScene 으로 · 송비 · 비류 도읍',
    url: '/realm.html', save: 'none@2', saveEnv: { REGION: 'jumong', NATION: 'goguryeo' }, cont: true,
    setup: `await until(() => typeof window.__capScene === 'function', 300, 250); await w(800); window.__capScene(window.__who ?? 'jm-songbi', 'jm-biryu-cap'); await w(30)`,
    sec: 6,
  },
  {
    name: 'field-cav2', note: 'v2.1 실시간 전장 — 적 대장을 송비로(foehero=songbi) · 1.5초 넓은 샷 뒤 게임 카메라를 휠로 끝까지 당김(병사 키 60px 넘게) · 기병 컷은 wheel 에 닫히니 컷 전에 당긴다',
    url: '/field.html?mvp&seed=4&reinforcements=cavalry&foehero=songbi',
    setup: `const go = await until(() => q('.fd-go:not([hidden])'), 300, 250); await w(2500); go.click(); await w(30)`,
    perFrame: `if (window.__f === (window.__zoomAt ?? 45)) { const cv = document.querySelector('canvas'); for (let i = 0; i < 6; i++) cv.dispatchEvent(new WheelEvent('wheel', { deltaY: -400, bubbles: true, cancelable: true, clientX: innerWidth / 2, clientY: innerHeight / 2 })) }`,
    sec: 50,
  },
  {
    name: 'field-cmd', note: 'v3 실시간 전장 — 내가 지휘한다: 커서로 부대 카드 고름 → 오른쪽 눌러 진격 → 활 → 휠로 게임 카메라 당김 (적 대장 송비 · 커서는 실제 입력 좌표에 얹은 그림)',
    url: '/field.html?mvp&seed=4&reinforcements=cavalry&foehero=songbi',
    setup: `const go = await until(() => q('.fd-go:not([hidden])'), 300, 250); await w(2500); go.click(); await w(30); ${CURSOR}`,
    act: mousePath([[0, 960, 620, ''], [14, 55, 1040, ''], [18, 55, 1040, 'left'], [34, 1180, 560, ''], [38, 1180, 560, 'right'], [52, 140, 1040, ''], [56, 140, 1040, 'left'], [72, 1150, 380, ''], [76, 1150, 380, 'right'], [90, 1000, 560, ''], [94, 1000, 560, 'wheel'], [120, 1500, 860, '']]),
    sec: 50,
  },
  {
    name: 'nation', note: 'v3 나라 — 본편 지도에서 고을을 눌러 병사를 뽑고(+ 두 번 → Draft) 「다음 달」 (커서는 실제로 누른 요소의 가운데 · 주몽 판 고구려 · 영어 UI)',
    url: '/realm.html', save: 'none@2', saveEnv: { REGION: 'jumong', NATION: 'goguryeo' }, cont: true,
    setup: `await until(() => typeof window.__ascend === 'function', 300, 250); await w(1500); for (let k = 0; k < 3 && !q('.nd'); k++) { const ks = q('#kstart'); if (ks) { ks.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ks.click(); await w(1500) } const c = q('[data-act="continue"], [data-act="fr-continue"], [data-act="slot-go"]'); if (c) { c.click(); await w(3500) } const rc = q('[data-act="rep-close"]'); if (rc) { rc.click(); await w(900) } }
      window.__nat = 0
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); q('[data-act="close"]')?.click(); await w(900); ${CURSOR}`,
    perFrame: `const F = window.__f; const at = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] }
      const plus = () => document.querySelector('[data-act="dn"]:not([data-d^="-"])'); const plan = [[14, () => document.querySelectorAll('.nd')[window.__nat]], [32, () => document.querySelector('[data-act="nr-more"]')], [50, plus], [62, plus], [76, () => document.querySelector('[data-act="draft"]')], [104, () => document.querySelector('[data-act="next"]')]]
      window.__curPos ??= [960, 700]
      for (const [k, get] of plan) { if (F >= k - 12 && F <= k) { const p = at(get()); if (p) { const s = (F - (k - 12)) / 12, e = s < .5 ? 2 * s * s : 1 - (-2 * s + 2) ** 2 / 2; const x = window.__curPos[0] + (p[0] - window.__curPos[0]) * e, y = window.__curPos[1] + (p[1] - window.__curPos[1]) * e; window.__cur(x, y, F === k); if (F === k) { window.__curPos = p; get().click() } } } }`,
    sec: 6,
  },
  {
    name: 'raid-level', note: 'v3 열전 — 레벨 카드가 뜨면 커서가 둘째 카드로 가서 실제로 누른다(CDP 마우스) · 판 확대 · 각성 해비',
    url: '/raid.html?review&stage=forest&silent',
    setup: RAID_SETUP('forest', false, `s.permanentAwake = true; s.appearanceAwake = true; q('#zoom')?.click()`) + `window.__keep = () => { const s = __raid(); if (s.state === 'playing') s.hp = s.maxHp; if (s.t > 1320) s.t = 1200 }; ${CURSOR}`,
    perFrame: RAID_KEEP,
    act: (() => { let f0 = -1, done = 0, tgt: number[] | null = null, cur = [640, 520]
      return async (c: Ctx, f: number) => {
        if (f0 < 0) { const b = await c.ev(`(() => { const o = document.querySelector('#overlay'); if (!o || o.hidden) return null; const bs = o.querySelectorAll('.choices button'); const x = bs[1] ?? bs[0]; if (!x) return null; const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.6] })()`); if (b) { f0 = f; tgt = b } }
        if (f0 >= 0 && tgt && done < 2) {
          const p = Math.min(1, (f - f0) / 18), e = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2
          const x = cur[0]! + (tgt[0]! - cur[0]!) * e, y = cur[1]! + (tgt[1]! - cur[1]!) * e
          await c.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
          if (f === f0 + 26) { await c.call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 }); done = 1 }
          if (f === f0 + 29) { await c.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 }); done = 2; cur = [x, y]; await c.ev(`(() => { const o = document.querySelector('#overlay'); if (o && !o.hidden) { const bs = o.querySelectorAll('.choices button'); (bs[1] ?? bs[0])?.click() } })()`) }
          await c.ev(`window.__cur(${x}, ${y}, ${f >= f0 + 26 && f < f0 + 29})`)
        } else await c.ev(`window.__cur(${cur[0]}, ${cur[1]}, false)`)
      } })(),
    sec: 8, zoom: 1.5,
  },
  {
    name: 'capture', note: '3~8 옛 오프닝 6번 장면 — 생포 · 포승줄 떨림 (판 오프닝 열기)',
    url: '/realm.html', setup: `await clk('.fmore summary', 600); await clk('[data-act="opening-open"]', 100); await w(26500)`,
    hideCss: '#opening .opskip { display: none !important }', sec: 5,
  },
]

async function main(): Promise<number> {
  const which = argv[0] ?? 'list'
  if (which === 'list') { for (const s of SCENES) say(s.name.padEnd(12), s.sec + '초', s.note); return 0 }
  const scenes = which === 'all' ? SCENES : which.split(',').map((n) => { const s = SCENES.find((x) => x.name === n); if (!s) throw new Error('모르는 장면 ' + n); return s })
  const exe = CHROMES.find((p) => existsSync(p))
  if (exe === undefined) throw new Error('크롬을 못 찾았다')
  if (!existsSync(FF)) throw new Error('ffmpeg 를 못 찾았다 — 환경 변수 FFMPEG 로 경로를 준다')
  mkdirSync(OUT, { recursive: true })
  const failed: string[] = []
  for (const sc of scenes) {
    const prof = mkdtempSync(join(tmpdir(), 'trailer-'))
    const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${prof}`, `--window-size=${W},${H}`, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' })
    const t0 = Date.now()
    try {
      let tabs: any = null
      for (let i = 0; i < 60 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json() } catch { await sleep(200) } }
      const ws = new WebSocket(tabs.find((t: any) => t.type === 'page').webSocketDebuggerUrl)
      await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
      let id = 0
      const waits = new Map<number, (v: any) => void>()
      const errs: string[] = []
      ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.method === 'Runtime.consoleAPICalled' && m.params.args?.[0]?.value === 'acts') say('페이지:', m.params.args.map((a: any) => a.value).join(' ').slice(0, 1500)); if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).slice(0, 200)); if (m.id !== undefined) { waits.get(m.id)?.(m.result ?? m.error); waits.delete(m.id) } }
      const call = (method: string, params: object = {}): Promise<any> => new Promise((r) => { const k = ++id; waits.set(k, r); ws.send(JSON.stringify({ id: k, method, params })) })
      const ev = async (expression: string, ms = 180000): Promise<any> => { const r = await Promise.race([call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }), sleep(ms).then(() => { throw new Error('페이지 식이 끝나지 않았다') })]); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value }
      const KC: Record<string, [string, number]> = { ' ': ['Space', 32], w: ['KeyW', 87], a: ['KeyA', 65], s: ['KeyS', 83], d: ['KeyD', 68], e: ['KeyE', 69], Shift: ['ShiftLeft', 16] }
      const key = async (k: string, down: boolean): Promise<void> => { const [code, vk] = KC[k] ?? [k, 0]; await call('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', key: k, code, windowsVirtualKeyCode: vk, ...(down && k.length === 1 ? { text: k } : {}) }) }
      await call('Page.enable'); await call('Runtime.enable')
      await call('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK })
      if (!flag('hmr')) await call('Page.addScriptToEvaluateOnNewDocument', { source: NO_HMR })
      const z = Number(opt('zoom') ?? sc.zoom ?? 1)
      await call('Emulation.setDeviceMetricsOverride', { width: Math.round(W / z), height: Math.round(H / z), deviceScaleFactor: z, mobile: false })
      const sep = (u: string): string => (u.includes('?') ? '&' : '?')
      // 저장 칸 — 같은 출처에서 먼저 넣는다 (임시 프로필이라 형의 진짜 판과 상관없다)
      await call('Page.navigate', { url: `${BASE}/realm.html?lang=${LANG}` })
      await sleep(1500)
      await ev(`localStorage.removeItem('hanbal.realm.v2'); localStorage.setItem('hanbal.realm.mute', '1'); 1`).catch(() => 0)
      if (sc.save !== undefined) { let txt = ensureSave(sc.save, sc.saveEnv); if (sc.patch !== undefined) { const j = JSON.parse(txt); sc.patch(j); txt = JSON.stringify(j) } await ev(`localStorage.setItem('hanbal.realm.v2', ${JSON.stringify(txt)}); 1`) }
      for (const [k, v] of Object.entries(sc.ls ?? {})) await ev(`localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)}); 1`)
      await call('Page.navigate', { url: `${BASE}${sc.url}${sep(sc.url)}lang=${LANG}${opt('q') !== undefined ? '&' + opt('q') : ''}` })
      await sleep(800)
      if (sc.url.startsWith('/realm.html')) await ev(SPLASH)
      if (sc.cont === true) await ev(`(async () => { ${HELP} const b = document.querySelector('[data-act="fr-continue"], [data-act="continue"], [data-act="resume"]'); if (b) { b.click(); await w(2500) } const rc = q('[data-act="rep-close"]'); if (rc) { rc.click(); await w(900) } })()`)
      if (sc.cont === true) { await sleep(500); await ev(SPLASH) }
      // 스크롤 막대는 늘 숨긴다 (판 오른쪽 끝에 회색 띠가 찍혔다)
      await ev(`(() => { const st = document.createElement('style'); st.textContent = ${JSON.stringify('html, body { scrollbar-width: none !important } ::-webkit-scrollbar { display: none !important } ' + (sc.hideCss ?? ''))}; document.head.appendChild(st); return 1 })()`)
      for (const [k, v] of Object.entries({ seek: opt('seek'), who: opt('who'), seed: opt('seed'), zoomAt: opt('zoomAt'), sparDuelOn: flag('duel') ? '1' : undefined })) if (v !== undefined) await ev(`window.__${k} = ${JSON.stringify(Number.isFinite(Number(v)) ? Number(v) : v)}; 1`)
      await ev(`(async () => { ${HELP} ${sc.setup} })()`, 300000)
      say(sc.name, '연 데 걸린 초', ((Date.now() - t0) / 1000).toFixed(1))
      // 얼린다 — 여기부터 영상 속 시간은 우리가 넘긴다 (그림을 기다리는 동안 판이 혼자 돌지 않게 먼저 얼린다)
      await ev('window.__rec.freeze()')
      // 그림이 다 올 때까지 (개발 서버는 띠 수백 장을 받는 데 수십 초 · 덜 오면 몸이 안 그려진다 · 받기는 얼려도 진짜 시간으로 돈다)
      for (let i = 0; i < 240; i++) { const p = await ev('window.__rec.pending()'); if (p === 0) break; if (i % 20 === 0) say(sc.name, '그림 기다림', p); await sleep(500) }
      const dt = 1000 / FPS
      // --find "<식>" : 찍지 않고 칸을 밀며 그 식이 처음 참이 되는 칸 번호를 알린다 (그 뒤 --pre 로 그 앞부터 찍는다)
      if (opt('find') !== undefined) {
        let k = 0, hit = -1
        for (; k < Number(opt('max') ?? 3600) && hit < 0; k += 15) hit = await ev(`(async () => { for (let i = 0; i < 15; i++) { if (${opt('find')}) return ${k} + i; await window.__rec.tick(${dt}, 1, true) } return -1 })()`)
        say(sc.name, '찾음', hit < 0 ? '못 찾음' : `${hit}칸 (${(hit / FPS).toFixed(2)}초)`)
        throw new Error('--find 끝 (찍지 않음)')
      }
      if (opt('pre') !== undefined) await ev(`window.__rec.tick(${dt}, ${Number(opt('pre'))}, true)`)
      if (sc.preroll) await ev(`window.__rec.tick(${dt}, ${sc.preroll}, true)`)
      if (sc.prerollUntil) {
        let ok = false
        for (let i = 0; i < sc.prerollUntil.max && !ok; i += 15) ok = await ev(`(async () => { for (let k = 0; k < 15; k++) { if (${sc.prerollUntil.expr}) return true; await window.__rec.tick(${dt}, 1, true) } return false })()`)
        if (!ok) say(sc.name, '앞 구간 조건이 끝내 안 섰다 — 그대로 찍는다')
      }
      for (let i = 0; i < 240; i++) { const p = await ev('window.__rec.pending()'); if (p === 0) break; if (i % 20 === 0) say(sc.name, '앞 구간 뒤 그림 기다림', p); await sleep(500) }
      const n = Math.round(Number(opt('sec') ?? sc.sec) * FPS)
      const file = `${OUT}/${sc.name}${LANG === 'en' ? '' : '-' + LANG}.mp4`
      const keepDir = flag('keep') ? `D:/에셋창고/tmp/trailer-frames/${sc.name}` : null
      if (keepDir) mkdirSync(keepDir, { recursive: true })
      const ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', `scale=${W}:${H}:flags=lanczos`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] })
      ff.stdin.on('error', () => { /* ffmpeg 가 먼저 끝났다 — 아래 나가는 값으로 알린다 */ })
      const ffDone = new Promise<number>((r) => ff.on('close', (c) => r(c ?? 1)))
      const t1 = Date.now()
      for (let f = 0; f < n; f++) {
        await ev(`window.__f = ${f}; (() => { ${sc.perFrame ?? ''} })(); 1`)
        if (sc.act) await sc.act({ call, ev, key }, f)
        await ev(`window.__rec.tick(${dt})`)
        const left = await ev('window.__rec.ready()', 60000); if (left > 0 && f % 30 === 0) say(sc.name, f, '칸 · 그림이 끝내 안 옴', left)
        const s = await call('Page.captureScreenshot', { format: 'jpeg', quality: 93 })
        const buf = Buffer.from(s.data, 'base64')
        if (keepDir) writeFileSync(`${keepDir}/${String(f).padStart(5, '0')}.jpg`, buf)
        if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r))
      }
      ff.stdin.end()
      const code = await ffDone
      if (code !== 0) throw new Error('ffmpeg 실패 ' + code)
      say('찍음', file, `${n}칸`, `찍는 데 ${((Date.now() - t1) / 1000).toFixed(1)}초`, errs.length ? `페이지 오류 ${errs.length}: ${errs[0]}` : '')
      ws.close()
    } catch (e) {
      failed.push(`${sc.name}: ${String((e as Error).message ?? e).slice(0, 300)}`)
    } finally {
      chrome.kill()
      await sleep(600)
      // 크롬이 꺼지며 한동안 파일을 쥐고 있다 — 넉넉히 다시 지운다 (12-01 · 남은 프로필이 몇백 MB)
      for (let i = 0; i < 40 && existsSync(prof); i++) { try { rmSync(prof, { recursive: true, force: true }) } catch { await sleep(500) } }
      if (existsSync(prof)) say("임시 프로필을 못 지웠다 — 손으로 지운다:", prof)
    }
  }
  if (failed.length > 0) say('\n실패한 장면\n' + failed.map((x) => ' - ' + x).join('\n'))
  return failed.length > 0 ? 1 : 0
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/trailer-rec.ts')) process.exit(await main())
