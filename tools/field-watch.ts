/**
 * 전장 이어 찍기 — 헤드리스 크롬으로 전장(lab.html · field.html)을 열고 「전투 개시」를 누른 뒤 정한 때마다 한 장씩 찍는다 (12-21).
 * 고치기 전과 뒤를 같은 판·같은 때로 견주려고 만든다. 틀 사이 간격(rAF)도 같이 재서 끝에 적는다.
 *
 *   node --experimental-strip-types tools/field-watch.ts <이름> <주소 뒤쪽 예: lab.html?lang=ko&practice=flank> [--at 6,12,18,24] [--size 1600x900] [--dpr 1]
 *        [--js '개전 뒤 페이지에서 돌릴 식'] [--speed 2] [--cpu 1] [--port 5174] [--nostart]
 *
 * 출력: D:/에셋창고/tmp/field-watch/<이름>-<초>.jpg · 끝에 틀 간격 p50·p95·최장·평균 fps 한 줄.
 * 런타임 의존 없음(CDP + Node 내장 WebSocket · tools/phone-shot.ts 와 같은 길). 소리 끔. 임시 프로필은 tools/tmp-root.ts (D).
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from './tmp-root.ts'

const argv = process.argv.slice(2)
const opt = (n: string): string | undefined => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined }
const NAME = argv[0] ?? 'watch'
const PATH = argv[1] ?? 'lab.html?lang=ko&practice=meet'
const AT = (opt('at') ?? '6,12,18,24').split(',').map(Number)
const [W, H] = (opt('size') ?? '1600x900').split('x').map(Number) as [number, number]
const DPR = Number(opt('dpr') ?? 1)
const SPEED = Number(opt('speed') ?? 1)
const CPU = Number(opt('cpu') ?? 1)
const JS = opt('js')
const OUT = 'D:/에셋창고/tmp/field-watch'
const PORT = 9600 + Math.floor(Math.random() * 80)
const URL0 = `http://localhost:${opt('port') ?? '5174'}/${PATH}${PATH.includes('?') ? '&' : '?'}silent`
const CHROMES = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

const exe = CHROMES.find((p) => existsSync(p))
if (exe === undefined) throw new Error('크롬을 못 찾았다')
mkdirSync(OUT, { recursive: true })
const prof = mkdtempSync(join(tmpdir(), 'fwatch-'))
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, `--window-size=${W},${H}`, '--no-first-run', '--mute-audio', ...(argv.includes('--gpu') ? ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] : []), 'about:blank'], { stdio: 'ignore' })
try {
  let tabs: any = null
  for (let i = 0; i < 50 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json() } catch { await sleep(200) } }
  const page = tabs.find((t: any) => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const waits = new Map<number, (v: any) => void>()
  ws.onmessage = (ev) => { const m = JSON.parse(String(ev.data)); if (m.id !== undefined) { waits.get(m.id)?.(m.result ?? m.error); waits.delete(m.id) } }
  const call = (method: string, params: object = {}): Promise<any> => new Promise((r) => { const k = ++id; waits.set(k, r); ws.send(JSON.stringify({ id: k, method, params })) })
  const run = async (expression: string): Promise<any> => (await call('Runtime.evaluate', { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true })).result?.value
  await call('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: false })
  if (CPU > 1) await call('Emulation.setCPUThrottlingRate', { rate: CPU })
  await call('Page.enable')
  await call('Page.navigate', { url: URL0 })
  await sleep(5000)
  if (!argv.includes('--nostart')) await run(`for (let i = 0; i < 80; i++) { const b = [...document.querySelectorAll('button')].find(b => b.textContent.includes('전투 개시')); if (b && window.__fieldSquads) { await new Promise(r => setTimeout(r, 800)); b.click(); break } await new Promise(r => setTimeout(r, 250)) }`)
  await sleep(300)
  for (let i = 1; i < SPEED; i++) await run(`document.querySelector('[data-spd="2"]')?.click()`)
  if (JS !== undefined) await run(JS)
  // 틀 간격 재기
  await run(`window.__gaps = []; let last = performance.now(); const f = (t) => { window.__gaps.push(t - last); last = t; requestAnimationFrame(f) }; requestAnimationFrame(f)`)
  const PROF = argv.includes('--profile')
  if (PROF) { await call('Profiler.enable'); await call('Profiler.setSamplingInterval', { interval: 500 }); await call('Profiler.start') }
  const t0 = Date.now()
  for (const sec of AT) {
    const left = sec * 1000 - (Date.now() - t0)
    if (left > 0) await sleep(left)
    const shot = await call('Page.captureScreenshot', { format: 'jpeg', quality: 88 })
    writeFileSync(`${OUT}/${NAME}-${String(sec).padStart(2, '0')}.jpg`, Buffer.from(shot.data, 'base64'))
  }
  if (PROF) {
    const { profile } = await call('Profiler.stop')
    const self = new Map<number, number>(), byId = new Map<number, any>()
    for (const n of profile.nodes) byId.set(n.id, n)
    const dt = profile.timeDeltas as number[]
    profile.samples.forEach((sid: number, i: number) => self.set(sid, (self.get(sid) ?? 0) + (dt[i] ?? 0)))
    const agg = new Map<string, number>()
    let total = 0
    for (const [sid, us] of self) { const f = byId.get(sid).callFrame; const key = `${f.functionName || '(anon)'} ${String(f.url).split('/').slice(-1)[0]?.split('?')[0]}:${f.lineNumber + 1}`; agg.set(key, (agg.get(key) ?? 0) + us); total += us }
    const top = [...agg].sort((x, y) => y[1] - x[1]).slice(0, Number(opt('top') ?? 28))
    for (const [k, us] of top) process.stdout.write(`${(us / total * 100).toFixed(1).padStart(5)}%  ${(us / 1000).toFixed(0).padStart(6)}ms  ${k}\n`)
  }
  const stat = await run(`const g = window.__gaps.slice(5).sort((a, b) => a - b); const q = (p) => g[Math.min(g.length - 1, Math.floor(g.length * p))]; const sum = g.reduce((a, b) => a + b, 0); const s = window.__fieldSquads?.(); return JSON.stringify({ frames: g.length, p50: +q(.5).toFixed(1), p95: +q(.95).toFixed(1), p99: +q(.99).toFixed(1), max: +g[g.length - 1].toFixed(1), over33: g.filter(x => x > 33.4).length, fps: +(g.length * 1000 / sum).toFixed(1), tick: s?.tick, end: s?.end ?? null })`)
  const extra = await run(`return window.__out ?? ""`); if (extra) process.stdout.write(extra + "\n")
  // 페이지가 제 때에 찍어 둔 캔버스 그림(window.__shots = [{name, url}])도 받아 적는다 — 0.1초짜리 순간은 바깥 시계로 못 잡는다
  const nShots = Number(await run(`return (window.__shots ?? []).length`)) || 0
  for (let i = 0; i < nShots; i++) {
    const sh = JSON.parse(await run(`return JSON.stringify(window.__shots[${i}])`)) as { name: string; url: string }
    writeFileSync(`${OUT}/${NAME}-${sh.name}.jpg`, Buffer.from(sh.url.split(',')[1]!, 'base64'))
  }
  if (nShots > 0) process.stdout.write(`shots ${nShots}\n`)
  process.stdout.write(`${NAME} ${stat}\n`)
  ws.close()
} finally {
  chrome.kill()
  await sleep(500)
  for (let i = 0; i < 12 && existsSync(prof); i++) { try { rmSync(prof, { recursive: true, force: true }) } catch { await sleep(400) } }
}
