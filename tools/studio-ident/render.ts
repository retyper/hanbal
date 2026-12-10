/**
 * 제작사 영상 굽기 — tools/studio-ident/ident.html 을 헤드리스 크롬으로 열어 칸마다 PNG 를 받는다 (형 12-10 「hephaestosian 도 동영상으로」).
 *
 *   node --experimental-strip-types tools/studio-ident/render.ts [칸 번호들 예: 0,20,24,40 — 없으면 전부] [--root http://localhost:5174]
 *   칸은 D:/에셋창고/studio-ident/frames/f0000.png … · 소리·묶기는 tools/studio-ident/build.mjs
 * 런타임 의존성 없음 · 크롬 임시 프로필은 tmp-root(D) 에 두고 끝나면 지운다.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from '../tmp-root.ts'

const argv = process.argv.slice(2)
const ri = argv.indexOf('--root')
const ROOT = ri >= 0 ? argv[ri + 1]! : 'http://localhost:5174'
const pick = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--root')
const OUT = 'D:/에셋창고/studio-ident/frames'
mkdirSync(OUT, { recursive: true })
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => existsSync(p))
if (exe === undefined) throw new Error('크롬을 못 찾았다')
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const PORT = 9780 + Math.floor(Math.random() * 60)
const prof = mkdtempSync(join(tmpdir(), 'ident-'))
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--window-size=1920,1080', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
try {
  let tabs: any = null
  for (let i = 0; i < 50 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json() } catch { await sleep(200) } }
  const ws = new WebSocket(tabs.find((t: any) => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const waits = new Map<number, (v: any) => void>()
  ws.onmessage = (m) => { const o = JSON.parse(String(m.data)); if (o.id !== undefined) { waits.get(o.id)?.(o.result ?? o.error); waits.delete(o.id) } }
  const call = (method: string, params: object = {}): Promise<any> => new Promise((r) => { const k = ++id; waits.set(k, r); ws.send(JSON.stringify({ id: k, method, params })) })
  const ev = async (expression: string): Promise<any> => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result.value }
  await call('Page.enable'); await call('Runtime.enable')
  await call('Page.navigate', { url: `${ROOT}/tools/studio-ident/ident.html` })
  await sleep(1500)
  const info = await ev('window.ready')
  const list = pick !== undefined ? pick.split(',').map(Number) : Array.from({ length: info.frames }, (_, i) => i)
  for (const i of list) {
    const url: string = await ev(`frame(${i})`)
    writeFileSync(join(OUT, `f${String(i).padStart(4, '0')}.png`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'))
  }
  console.log(`칸 ${list.length}장 → ${OUT} (모두 ${info.frames}칸 · ${info.fps}fps)`)
  ws.close()
} finally {
  chrome.kill()
  await sleep(300)
  try { rmSync(prof, { recursive: true, force: true }) } catch { /* 크롬이 늦게 놓으면 다음에 */ }
}
