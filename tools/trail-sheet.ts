/**
 * 무기 궤적 확인 시트 — 실제 감상실 화면(omake.html)을 헤드리스 크롬으로 띄워 타격 앞뒤 칸을 한 장에 모은다.
 *
 *   node --experimental-strip-types tools/trail-sheet.ts --out <png> [--who ara,haebi] [--act basicA,basicB] [--ref HEAD] [--port 5392]
 *
 * --ref 를 주면 같은 화면의 윗줄에 그 커밋의 코드를 함께 찍는다(파일을 되돌리지 않고 vite 가 git 에서 읽는다).
 * 끝나면 띄운 크롬과 서버를 끈다.
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer, type Plugin } from 'vite'
import { tmpdir } from './tmp-root.ts'

type Png = { w: number; h: number; px: Uint8Array }
const { decodePng, encodePng } = await import(new URL('./png.mjs', import.meta.url).href) as {
  decodePng: (file: string) => Png; encodePng: (w: number, h: number, px: Uint8Array) => Buffer
}
const arg = (name: string, fallback: string) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1]! : fallback }
const root = fileURLToPath(new URL('../', import.meta.url)).replaceAll('\\', '/')
const REPS = 'ara,haebi,sori,haesol,jumong,base-g-38-chopal-palmae,gaon,malgalgi'
const out = resolve(arg('out', 'tools/out/trail-sheet.png')), who = arg('who', REPS).split(','), acts = arg('act', 'basicA,basicB').split(',')
const ref = arg('ref', ''), port = Number(arg('port', '5392')), shots = Number(arg('steps', '5'))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

/** src/ 의 글을 작업 폴더 대신 커밋에서 읽는다 */
function fromCommit(commit: string): Plugin {
  const files = new Set(execFileSync('git', ['ls-tree', '-r', '--name-only', commit, 'src'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n'))
  return {
    name: 'from-commit', enforce: 'pre',
    resolveId(id, from) {
      if (!id.startsWith('.') || !from) return null
      const path = resolve(from.split('?')[0]!, '..', id).replaceAll('\\', '/')
      return path.startsWith(root) && files.has(path.slice(root.length)) ? path : null
    },
    load(id) {
      const path = id.split('?')[0]!.replaceAll('\\', '/')
      if (!path.startsWith(root) || !path.endsWith('.ts') || !files.has(path.slice(root.length))) return null
      return execFileSync('git', ['show', commit + ':' + path.slice(root.length)], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })
    },
  }
}

const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(p => existsSync(p))
if (!exe) throw new Error('크롬을 못 찾았다')
const profile = mkdtempSync(join(tmpdir(), 'trail-')), cdp = 9900 + Math.floor(Math.random() * 60)
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${profile}`, '--window-size=1400,900', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' })

async function shoot(commit: string): Promise<Map<string, Png[]>> {
  const server = await createServer({ root, logLevel: 'error', server: { port, strictPort: true, hmr: false, watch: null },
    cacheDir: join(tmpdir(), 'trail-vite-cache'), plugins: commit ? [fromCommit(commit)] : [] })
  await server.listen()
  try {
    let tabs: { type: string; webSocketDebuggerUrl: string }[] = []
    for (let i = 0; i < 60 && !tabs.length; i++) try { tabs = await (await fetch(`http://127.0.0.1:${cdp}/json/list`)).json() } catch { await sleep(250) }
    const ws = new WebSocket(tabs.find(t => t.type === 'page')!.webSocketDebuggerUrl)
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
    let id = 0
    const waits = new Map<number, (v: any) => void>()
    ws.onmessage = e => { const m = JSON.parse(String(e.data)); waits.get(m.id)?.(m.result ?? m.error); waits.delete(m.id) }
    const call = (method: string, params: object = {}): Promise<any> => new Promise(r => { waits.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
    const run = async (expression: string) => { const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result?.value }
    await call('Page.enable')
    await call('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 2, mobile: false })
    const result = new Map<string, Png[]>()
    for (const sprite of who) for (const action of acts) {
      await call('Page.navigate', { url: `http://localhost:${port}/omake.html?sprite=${sprite}&action=${action}` })
      const urls = await run(`(async () => {
        const wait = ms => new Promise(r => setTimeout(r, ms)), label = () => document.querySelector('#frame').textContent
        for (let i = 0; i < 400 && !(/\\/ \\d+/.test(label()) && document.querySelector('#sprite-status').textContent === ''); i++) await wait(50)
        const next = document.querySelector('#next'), total = Number(label().match(/\\/ (\\d+)/)[1])
        for (let i = 0; i < total && !label().includes('타격'); i++) next.click()
        document.querySelector('#previous').click()
        await wait(150)
        const shots = []
        for (let i = 0; i < ${shots}; i++) {
          for (let n = 0; n < 40 && document.querySelector('#sprite-status').textContent !== ''; n++) await wait(50)
          shots.push(document.querySelector('#sprite').toDataURL())
          next.click()
          if (i === 1 && ${JSON.stringify(REPS)}.includes(${JSON.stringify(sprite)})) next.click() // 타격 칸이 두 줄로 나뉜 것은 한 번 건너뛴다
        }
        return shots
      })()`) as string[]
      result.set(sprite + ' ' + action, urls.map((url, i) => {
        const file = join(profile, `s${i}.png`)
        writeFileSync(file, Buffer.from(url.split(',')[1]!, 'base64'))
        return decodePng(file)
      }))
    }
    ws.close()
    return result
  } finally { await server.close() }
}

try {
  const sets: Map<string, Png[]>[] = []
  if (ref) sets.push(await shoot(ref))
  sets.push(await shoot(''))
  // 같은 장수·같은 동작은 앞뒤가 같은 자리에서 잘리도록 한 네모로 자른다
  const rows = [...sets[0]!.keys()].flatMap(key => {
    const all = sets.flatMap(set => set.get(key)!)
    let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0
    for (const { w, h, px } of all) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3]! > 90) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    }
    return sets.map((set, i) => ({ box: [Math.max(0, x0 - 8), Math.max(0, y0 - 8), x1 + 8, y1 + 8] as const, cells: set.get(key)!, after: i === sets.length - 1 }))
  })
  const cw = Math.max(...rows.map(r => r.box[2] - r.box[0])), tops: number[] = []
  let height = 0
  for (const r of rows) { tops.push(height); height += r.box[3] - r.box[1] + (r.after ? 10 : 2) }
  const width = cw * shots, sheet = new Uint8Array(width * height * 4)
  for (let i = 0; i < sheet.length; i += 4) sheet.set([44, 35, 27, 255], i)
  rows.forEach(({ box, cells }, j) => cells.forEach(({ w, h, px }, i) => {
    const ox = i * cw + Math.floor((cw - (box[2] - box[0])) / 2)
    for (let y = box[1]; y < Math.min(h, box[3]); y++) for (let x = box[0]; x < Math.min(w, box[2]); x++) {
      const s = (y * w + x) * 4, a = px[s + 3]! / 255, d = ((tops[j]! + y - box[1]) * width + ox + x - box[0]) * 4
      if (a) for (let k = 0; k < 3; k++) sheet[d + k] = Math.round(px[s + k]! * a + sheet[d + k]! * (1 - a))
    }
  }))
  writeFileSync(out, encodePng(width, height, sheet))
  console.log(`${out} ${width}×${height} · ${rows.length}줄`)
} finally {
  chrome.kill()
  for (let i = 0; i < 12 && existsSync(profile); i++) try { rmSync(profile, { recursive: true, force: true }) } catch { await sleep(400) }
}
process.exit(0)
