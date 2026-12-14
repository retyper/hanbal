/**
 * 열전에서 장수가 실제로 어떤 그림으로 움직이는지 찍는다 (서기 · 걷기 · 대시 · 공격). 소리는 끈다.
 *   node --experimental-strip-types tools/battle-look.ts <나갈 폴더> <뿌리 주소> 장수...
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from './tmp-root.ts'
import { KIT_BY_SPRITE } from '../src/raid/kit-table.ts'
const [DIR, ROOT, ...WHO] = process.argv.slice(2) as [string, string, ...string[]]
mkdirSync(DIR, { recursive: true })
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(p => existsSync(p))!
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), PORT = 9700 + Math.floor(Math.random() * 90), prof = mkdtempSync(join(tmpdir(), 'look-'))
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--window-size=1280,720', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
try {
  let tabs: any = null
  for (let i = 0; i < 50 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json() } catch { await sleep(200) } }
  const ws = new WebSocket(tabs.find((t: any) => t.type === 'page').webSocketDebuggerUrl), waits = new Map<number, (v: any) => void>(); let id = 0
  await new Promise(r => { ws.onopen = r }); ws.onmessage = m => { const o = JSON.parse(String(m.data)); if (o.id !== undefined) { waits.get(o.id)?.(o.result ?? o.error); waits.delete(o.id) } }
  const call = (method: string, params: object = {}): Promise<any> => new Promise(r => { waits.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async (expression: string): Promise<any> => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) console.log('  스크립트 오류', r.exceptionDetails.exception?.description?.slice(0, 200)); return r.result?.value }
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false }); await call('Emulation.setFocusEmulationEnabled', { enabled: true }); await call('Page.enable')
  const key = (type: string, k: string) => ev(`window.dispatchEvent(new KeyboardEvent('${type}', { key: '${k}' }))`)
  for (const who of WHO) {
    const q = new URLSearchParams({ hero: 'probe-' + who, name: who, home: 'probe', sprite: who, kit: KIT_BY_SPRITE[who] ?? 'sword', video: '0' })
    await call('Page.navigate', { url: `${ROOT}/raid.html?review&background&${q}` }); await sleep(2500)
    for (let i = 0; i < 80 && await ev(`document.getElementById('start')?.disabled`) !== false; i++) await sleep(250)
    await ev(`document.getElementById('start').click()`); await sleep(1200)
    await ev(`[...document.querySelectorAll('.review-tools button')].find(b => b.textContent === '검수 도구 닫기')?.click()`); await ev(`document.querySelector('#overlay:not([hidden]) .choices button')?.click()`); await sleep(400)
    await ev(`window.__raid().inv = 999`)
    const shot = async (name: string) => { const clip = await ev(`(() => { const r = window.__raid(), c = document.getElementById('field'), b = c.getBoundingClientRect(); return { x: 0, y: 0, width: 1280, height: 720, scale: 1 } })()`); const r = await call('Page.captureScreenshot', { format: 'jpeg', quality: 88, clip }); writeFileSync(join(DIR, `${who}-${name}.jpg`), Buffer.from(r.data, 'base64')) }
    await shot('1-서기'); await key('keydown', 'd'); await sleep(420); await shot('2-걷기'); await key('keydown', 'Shift'); await sleep(90); await shot('4-대시'); await key('keyup', 'Shift'); await key('keyup', 'd')
    let got = 0
    for (let i = 0; i < 400 && got < 2; i++) { await ev(`document.querySelector('#overlay:not([hidden]) .choices button')?.click()`); if (await ev(`(window.__raid().attack ?? 0) > 0`)) { await shot(`3-공격${++got}`); await sleep(350) } else await sleep(40) }
    console.log(who, '찍음', got)
  }
  await call('Page.navigate', { url: 'about:blank' }); ws.close()
} finally { chrome.kill(); await sleep(500); for (let i = 0; i < 12 && existsSync(prof); i++) { try { rmSync(prof, { recursive: true, force: true }) } catch { await sleep(400) } } }
