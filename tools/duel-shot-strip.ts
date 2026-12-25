/**
 * 대결에서 쏘는 장수의 투사체를 한 틱씩 이어 찍는다 (형 12-25 「활쓰는 애들도 투사체는 보여야」).
 *   node --experimental-strip-types tools/duel-shot-strip.ts [적 장수 jumong] [나 haebi] [844x390] [주소 http://localhost:5174]
 * 적이 스스로 쏘게 두고, 쏘기 시작한 틱부터 맞은 뒤까지 찍어 tools/out/duel-shot/<장수>-NN.png 로 남긴다.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from './tmp-root.ts'

const [foe = 'jumong', me = 'haebi', size = '844x390', root = 'http://localhost:5174'] = process.argv.slice(2)
const [W, H] = size.split('x').map(Number) as [number, number]
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => existsSync(p))
if (exe === undefined) throw new Error('크롬을 못 찾았다')
const OUT = 'tools/out/duel-shot', dir = mkdtempSync(join(tmpdir(), 'duelshot-'))
mkdirSync(OUT, { recursive: true })
const port = 9500 + process.pid % 400
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${W},${H}`, '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
try {
  let ws = ''
  for (let i = 0; i < 50 && !ws; i++) { await sleep(200); ws = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l: { type: string; webSocketDebuggerUrl: string }[]) => l.find((x) => x.type === 'page')?.webSocketDebuggerUrl ?? '').catch(() => '') }
  const sock = new WebSocket(ws); await new Promise((r) => { sock.onopen = r })
  let id = 0; const wait = new Map<number, (v: { result?: { result?: { value?: unknown }; data?: string; exceptionDetails?: unknown } }) => void>()
  sock.onmessage = (e) => { const m = JSON.parse(String(e.data)); wait.get(m.id)?.(m); wait.delete(m.id) }
  const send = (method: string, params: object = {}) => new Promise<{ result?: { result?: { value?: unknown }; data?: string; exceptionDetails?: unknown } }>((r) => { wait.set(++id, r); sock.send(JSON.stringify({ id, method, params })) })
  const ev = async (expression: string): Promise<unknown> => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value }
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })
  // 시계를 손으로 민다 — __step(n) 이 판을 n 틀 돌린다
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const raf = requestAnimationFrame.bind(window), now = performance.now.bind(performance); let on = false, t = 0, q = []; performance.now = () => on ? t : now(); window.requestAnimationFrame = (f) => { if (!on) return raf(f); q.push(f); return q.length }; window.__hold = () => { t = now(); on = true }; window.__step = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; const c = q; q = []; for (const f of c) f(t) } } })()` })
  await send('Page.navigate', { url: `${root}/duel.html?set=representative&me=${me}&foe=${foe}&muFoe=8&tier=3&seed=2` })
  await sleep(6000)
  await ev('window.__hold()'); await sleep(200)
  await ev('window.__step(2)')
  let shots = 0
  for (let i = 0; i < 1500 && shots === 0; i++) {
    if (i % 60 === 0) { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }) }
    if (i % 30 === 0) await ev(`(() => { if (window.__duelMode() === 'field') [...document.querySelectorAll('button')].find((b) => /겨루기|Duel/i.test(b.textContent) && b.offsetWidth > 0)?.click() })()`)
    await ev('window.__step(1)')
    const d = await ev('(() => { const d = window.__duel; const s = typeof d === "function" ? d() : d; return s ? { t: s.t, a: s.foe.action, since: s.foe.since, hit: s.foe.hitAt } : null })()') as { t: number; a: string; since: number; hit: number } | null
    if (d === null || d.a !== 'attack' || d.t < d.hit - 14 || d.t > d.hit) continue
    for (; shots < 14; shots++) {
      const p = await send('Page.captureScreenshot', { format: 'png' })
      writeFileSync(`${OUT}/${foe}-${String(shots).padStart(2, '0')}.png`, Buffer.from(p.result!.data!, 'base64'))
      await ev('window.__step(2)')
    }
  }
  if (shots === 0) {
    const p = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${foe}-none.png`, Buffer.from(p.result!.data!, 'base64'))
    console.log('못 찍음', await ev('JSON.stringify({ mode: window.__duelMode?.(), t: window.__duel?.().t, foe: window.__duel?.().foe })'))
  }
  console.log(foe, '찍은 장', shots)
  sock.close()
} finally { chrome.kill(); await sleep(500); try { rmSync(dir, { recursive: true, force: true }) } catch { /* 크롬이 아직 쥐고 있으면 남긴다 */ } }
