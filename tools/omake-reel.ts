/**
 * 감상실을 화면 없는 크롬으로 실제 재생하며 캔버스를 칸마다 받아 낸다 — 「검사 통과」가 아니라 「재생한 것을 봤다」를 남기려고.
 * 움직이는 그림은 낱장이 아니라 재생으로 판정한다 (형 11-24 「니가 보고 말하는 거 맞아?」).
 *
 *   node --experimental-strip-types tools/omake-reel.ts <나갈 폴더> <장수> <동작> [주소 http://localhost:5391/omake.html]
 *
 * 나가는 것: 0000.png ... (칸이 바뀔 때마다 한 장) · reel.json (칸 이름표와 시각 · 콘솔 오류)
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from './tmp-root.ts'

const [OUT, ACTOR, ACTION] = process.argv.slice(2)
if (OUT === undefined || ACTOR === undefined || ACTION === undefined) throw new Error('쓰는 법: omake-reel.ts <폴더> <장수> <동작> [주소]')
const BASE = process.argv[5] ?? 'http://localhost:5391/omake.html'
const PORT = 9460 + Math.floor(Math.random() * 40)
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => existsSync(p))
if (exe === undefined) throw new Error('크롬을 못 찾았다')
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
mkdirSync(OUT, { recursive: true })
const prof = mkdtempSync(join(tmpdir(), 'reel-'))
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--window-size=1000,700', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
try {
  let tabs: any[] | null = null
  for (let i = 0; i < 50 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json() as any[] } catch { await sleep(200) } }
  const ws = new WebSocket((tabs ?? []).find((t) => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const waits = new Map<number, (v: any) => void>()
  const errors: string[] = []
  ws.onmessage = (ev) => {
    const m = JSON.parse(String(ev.data))
    if (m.id !== undefined) { waits.get(m.id)?.(m.result ?? m.error); waits.delete(m.id) }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text))
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`)
  }
  const call = (method: string, params: object = {}): Promise<any> => new Promise((r, no) => {
    // 재생하는 사이 누가 파일을 저장하면 페이지가 새로 열려 답이 영영 안 온다 (12-13) → 25초면 그만두고 다시 한다
    const k = ++id; const t = setTimeout(() => { waits.delete(k); no(new Error(`${method} 답이 없다 (재생 중에 파일이 바뀌었나)`)) }, 25_000)
    waits.set(k, (v) => { clearTimeout(t); r(v) }); ws.send(JSON.stringify({ id: k, method, params }))
  })
  await call('Runtime.enable'); await call('Log.enable'); await call('Page.enable')
  const play = async (): Promise<{ actor: string; action: string; frames: { at: number; label: string; png: string }[] }> => {
    await call('Page.navigate', { url: `${BASE}?sprite=${ACTOR}&action=${ACTION}` })
    const ready = await call('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `new Promise(r => { const t0 = Date.now(); const k = setInterval(() => { const b = document.getElementById('play'); if ((b && !b.disabled) || Date.now() - t0 > 15000) { clearInterval(k); r(!!b && !b.disabled) } }, 100) })` })
    if (ready.result?.value !== true) throw new Error(`감상실이 안 열렸다: ${errors.join(' / ')}`)
    // 멈춰 있으면 재생을 누르고, 칸 이름표가 바뀔 때마다 캔버스를 받는다 (두 바퀴 또는 6초)
    const got = await call('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `new Promise(done => {
      const c = document.getElementById('sprite'), f = document.getElementById('frame'), out = []; let last = null; const t0 = performance.now();
      const a = f.textContent; setTimeout(() => { if (f.textContent === a) document.getElementById('play').click() }, 400);
      const step = () => { const s = f.textContent; if (s !== last) { last = s; out.push({ at: Math.round(performance.now() - t0), label: s, png: c.toDataURL('image/png') }) }
        if (performance.now() - t0 > 6000 || out.length > 40) done({ actor: document.getElementById('actor').value, action: document.getElementById('action').value, frames: out }); else requestAnimationFrame(step) }
      requestAnimationFrame(step) })` })
    return got.result.value as { actor: string; action: string; frames: { at: number; label: string; png: string }[] }
  }
  let v = await play().catch(() => null)
  if (v === null) { errors.length = 0; v = await play() }
  v.frames.forEach((f, i) => writeFileSync(join(OUT, `${String(i).padStart(4, '0')}.png`), Buffer.from(f.png.split(',')[1]!, 'base64')))
  writeFileSync(join(OUT, 'reel.json'), JSON.stringify({ actor: v.actor, action: v.action, errors, frames: v.frames.map(({ at, label }) => ({ at, label })) }, null, 1))
  console.log(`${v.actor} ${v.action} · 받은 칸 ${v.frames.length} · 콘솔 오류 ${errors.length}`)
  ws.close()
} finally {
  // 크롬은 자식 프로세스까지 끈다 (부모만 끄면 화면 없는 크롬이 남는다)
  if (process.platform === 'win32' && chrome.pid !== undefined) spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' }); else chrome.kill()
  await sleep(500)
  for (let i = 0; i < 12 && existsSync(prof); i++) { try { rmSync(prof, { recursive: true, force: true }) } catch { await sleep(400) } }
}
