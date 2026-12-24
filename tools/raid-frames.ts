/**
 * 열전 거대 보스(여울 이무기) 연속 프레임 시트 (12-25 형 「공격과 모션도 엄청 어색해서 AI슬롭」 · docs/realm/raid-study/IMUGI-FEEL-REVIEW-20261225.md).
 * 헤드리스 크롬으로 실제 열전 화면(raid.html?review)을 띄우고, rAF 를 손으로 한 틀씩(1/60초) 밀며 판 캔버스를 그대로 타일로 붙인다 — 실시간이 아니라 틀 단위라 몇 번을 찍어도 같은 차례다.
 * 장면: idle · jaw-dash · tail-sweep · water-fan · neck-slam · failed-rise · emerge · turn(돌아서는 돌진) · hit(장수가 때림) · roar(막 전환) · death(처치)
 *   node --experimental-strip-types tools/raid-frames.ts <나갈 폴더> [장면,장면… | all] [--tag=이름] [--pick=strike,recover(그 상태 칸만)] [--max=칸 수] [--crop=0.7] [--cols=6] [--low] [--count] [--wide=1280x720]
 * --crop 은 보스 뿌리를 가운데로 판의 그 몫만 잘라 붙인다(1 = 판 전체) · --low 는 저사양 그리기 · --count 는 장면마다 틀당 그리기 수(drawImage·fill·stroke)를 센다.
 * 판 상태는 이 도구가 직접 고친다(장수 자리·체력 · 보스 수 고르기) — 검수 도구일 뿐 판 기록과는 상관없다. 개발 서버는 5174.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from './tmp-root.ts'
import { join, resolve } from 'node:path'

const args = process.argv.slice(2), flags = new Map(args.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k!, v ?? '1'] as const })), plain = args.filter(a => !a.startsWith('--'))
const OUT = resolve(plain[0] ?? 'tools/out/raid-frames'), ALL = ['idle', 'jaw-dash', 'tail-sweep', 'water-fan', 'neck-slam', 'failed-rise', 'emerge', 'turn', 'hit', 'roar', 'death']
const SCENES = !plain[1] || plain[1] === 'all' ? ALL : plain[1].split(','), TAG = flags.get('tag') ?? 'shot', CROP = Number(flags.get('crop') ?? .7), COLS = Number(flags.get('cols') ?? 6), LOW = flags.has('low'), COUNT = flags.has('count')
const [W, H] = (flags.get('wide') ?? '1280x720').split('x').map(Number) as [number, number]
const URL0 = `http://localhost:5174/raid.html?mode=stage&review&background&stage=ford&maxshop&silent${LOW ? "&gfx=low" : ""}`
const PORT = 9600 + Math.floor(Math.random() * 40)
const CHROMES = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
const sleep = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms))
const exe = CHROMES.find(p => existsSync(p))!
mkdirSync(OUT, { recursive: true })
const prof = mkdtempSync(join(tmpdir(), 'rframes-'))
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, `--window-size=${W},${H}`, '--no-first-run', '--mute-audio', '--enable-gpu-rasterization', 'about:blank'], { stdio: 'ignore' })

/** rAF 를 손으로 민다 — __manual 이 꺼져 있는 동안(불러오기)은 16ms 마다 저절로 */
const PUMP = `(() => { let q = [], id = 0, now = 1000; window.__manual = false
  window.requestAnimationFrame = cb => { q.push([++id, cb]); return id }
  window.cancelAnimationFrame = i => { q = q.filter(x => x[0] !== i) }
  window.__pump = (ms = 1000 / 60) => { now += ms; const run = q; q = []; for (const x of run) x[1](now) }
  setInterval(() => { if (!window.__manual) window.__pump() }, 16)
  ${COUNT ? `window.__dc = { drawImage: 0, fill: 0, stroke: 0, save: 0, on: false }; const P = CanvasRenderingContext2D.prototype
  for (const m of ['drawImage', 'fill', 'stroke', 'save']) { const o = P[m]; P[m] = function (...a) { if (window.__dc.on && this.canvas && this.canvas.id === 'field') window.__dc[m]++; return o.apply(this, a) } }` : ''}
})()`
/** 판에 이무기를 세우고 장면을 찍는 쪽 (페이지 안) */
const PICKS = (flags.get('pick') ?? '').split(',').filter(Boolean), MAXN = Number(flags.get('max') ?? 96)
const KIT = `(async () => {
  const PICK = ${JSON.stringify(PICKS)}, MAX = ${MAXN}
  const H = await import('/src/raid/haebi.ts'), I = await import('/src/raid/imugi.ts'), V = await import('/src/raid/imugi-view.ts')
  const r = window.__raid()
  r.spawn = 1e9; r.nextElite = 1e9; r.nextBarrage = 1e9; r.enemies.length = 0
  if (!r.giantFlow) return 'no-giant-flow'
  r.giantFlow.finalSpawned = false
  r.x = 420; r.y = 420; const e = H.spawnGiant(r); if (!e || !e.giant) return 'no-giant'
  const g = e.giant, field = document.getElementById('field')
  window.__manual = true
  const keep = () => { while (r.offers.length && r.state === 'playing') H.choose(r, r.offers[0]); r.hp = r.maxHp; r.spawn = 1e9; r.nextElite = 1e9; r.nextBarrage = 1e9 }
  const step = () => { keep(); if (window.__dc) window.__dc.on = true; window.__pump(); if (window.__dc) window.__dc.on = false }
  const info = () => g.state + (g.attack && g.attack.sub ? '2' : '') + ' ' + g.timer.toFixed(2)
  /** 장수를 보스 앞(ahead>0)·뒤에 세운다 */
  const place = (ahead, dy = 40) => { const f = g.motion.current.facing; r.x = Math.max(60, Math.min(1060, e.x + f * ahead)); r.y = Math.max(60, Math.min(660, e.y + dy)) }
  const untilState = (st, cap = 900) => { for (let i = 0; i < cap && g.state !== st; i++) step() }
  const calm = () => { for (let i = 0; i < 2400 && !(g.state === 'recover' && g.timer < .6); i++) { place(-9999 * 0 + 520, 200); step() } }
  window.__scene = async (name, crop, cols, tile) => {
    const shots = [], counts = []
    const snap = label => {
      if (PICK.length && !PICK.some(k => label.startsWith(k))) return
      if (shots.length >= MAX) return
      const c = document.createElement('canvas'), sw = field.width * crop, sh = field.height * crop
      c.width = tile; c.height = Math.round(tile * sh / sw)
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'
      // 보스 뿌리가 화면 어디에 있는지는 카메라를 몰라 가운데 기준으로 자른다 (카메라는 장수와 보스를 함께 담는다)
      // 보스 뿌리와 장수의 가운데를 타일 가운데로 (카메라는 개발 손잡이 __raidCam 에서 읽는다)
      const cam = window.__raidCam ? window.__raidCam() : { zoom: 1, x: 560, y: 360 }, k = field.width / 1120
      const fx = (560 + ((e.x * 2 + r.x) / 3 - cam.x) * cam.zoom) * k, fy = (360 + ((e.y * 2 + r.y) / 3 - 40 - cam.y) * cam.zoom) * k
      x.drawImage(field, Math.max(0, Math.min(field.width - sw, fx - sw / 2)), Math.max(0, Math.min(field.height - sh, fy - sh / 2)), sw, sh, 0, 0, c.width, c.height)
      x.font = '700 15px monospace'; x.fillStyle = '#000b'; x.fillRect(0, 0, 150, 20); x.fillStyle = '#fff'; x.fillText(label, 4, 15)
      shots.push(c)
    }
    let kk = 0; const rec = (n, every, tag) => { for (let i = 0; i < n; i++) { if (window.__dc) Object.assign(window.__dc, { drawImage: 0, fill: 0, stroke: 0, save: 0 }); step(); if (window.__dc) counts.push({ ...window.__dc }); if (kk++ % every === 0) snap((tag || '') + info()) } }
    const move = (m, ahead, dy) => {
      calm(); place(ahead, dy); step()
      if (!I.beginImugiMove(g, e, { x: r.x, y: r.y }, m, Math.round(r.t * 120), 185)) return false
      g.phase = Math.max(g.phase, m === 'failed-rise' ? 3 : m === 'neck-slam' ? 2 : 1)
      let guard = 0
      while (g.state !== 'tell' && guard++ < 200) rec(1, 3)
      const red = g.timer; let t = 0
      while (g.state === 'tell' && guard++ < 900) { rec(1, g.timer < .3 ? 2 : Math.max(4, Math.round(red * 60 / 6))); t++ }
      while (g.state === 'strike' && guard++ < 900) rec(1, 1)
      if (g.state === 'tell') { while (g.state === 'tell' && guard++ < 900) rec(1, g.timer < .3 ? 2 : 8); while (g.state === 'strike' && guard++ < 900) rec(1, 1) }
      rec(14, 1); rec(30, 4)
      return true
    }
    let ok = true
    if (name === 'idle') { calm(); place(420, 160); rec(96, 8) }
    else if (name === 'jaw-dash') ok = move('jaw-dash', 380, 60)
    else if (name === 'water-fan') ok = move('water-fan', 400, 90)
    else if (name === 'neck-slam') ok = move('neck-slam', 260, 120)
    else if (name === 'failed-rise') ok = move('failed-rise', 240, 140)
    else if (name === 'emerge') ok = move('emerge', 420, 200)
    else if (name === 'tail-sweep') ok = move('tail-sweep', -300, 30)
    else if (name === 'turn') ok = move('jaw-dash', -420, 80)
    else if (name === 'hit') { calm(); const neck = g.pose.parts.find(p => p.id === 'body1'); r.x = neck.end.x; r.y = neck.end.y + 70; rec(72, 2) }
    else if (name === 'roar') { calm(); place(420, 160); e.hp = e.max * .69; g.timer = .05; rec(60, 3) }
    else if (name === 'death') { calm(); place(300, 120); rec(6, 3); e.hp = 1; e.poison = 1; e.pdps = 1e9; rec(16, 1); rec(120, 5) }
    else ok = false
    if (!ok || !shots.length) return { ok: false }
    const tw = shots[0].width, th = shots[0].height, rows = Math.ceil(shots.length / cols), sheet = document.createElement('canvas')
    sheet.width = tw * cols; sheet.height = th * rows
    const sx = sheet.getContext('2d'); sx.fillStyle = '#111'; sx.fillRect(0, 0, sheet.width, sheet.height)
    shots.forEach((c, i) => sx.drawImage(c, (i % cols) * tw, Math.floor(i / cols) * th))
    const sum = k => counts.reduce((a, c) => a + c[k], 0) / (counts.length || 1), max = k => counts.reduce((a, c) => Math.max(a, c[k]), 0)
    return { ok: true, frames: shots.length, png: sheet.toDataURL('image/png'), counts: counts.length ? { n: counts.length, drawImage: [Math.round(sum('drawImage')), max('drawImage')], fill: [Math.round(sum('fill')), max('fill')], stroke: [Math.round(sum('stroke')), max('stroke')], save: [Math.round(sum('save')), max('save')] } : null }
  }
  return 'ready ' + field.width + 'x' + field.height + ' vis=' + document.visibilityState
})()`
try {
  let tabs: any = null
  for (let i = 0; i < 50 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json() } catch { await sleep(200) } }
  const ws = new WebSocket(tabs.find((t: any) => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const waits = new Map<number, (v: any) => void>(), errors: string[] = []
  ws.onmessage = ev => { const m = JSON.parse(String(ev.data)); if (m.id !== undefined) { waits.get(m.id)?.(m.result ?? m.error); waits.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text ?? '?') }
  const call = (method: string, params: object = {}): Promise<any> => new Promise(r => { const k = ++id; waits.set(k, r); ws.send(JSON.stringify({ id: k, method, params })) })
  const ev = async (expression: string): Promise<any> => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value }
  await call('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })
  await call('Emulation.setFocusEmulationEnabled', { enabled: true })
  await call('Page.enable'); await call('Runtime.enable')
  await call('Page.addScriptToEvaluateOnNewDocument', { source: PUMP })
  /** 판을 열고 이무기를 세운다 — 장면마다 새 판 (다른 사람이 파일을 고치면 vite 가 화면을 새로 열어 앞 장면의 판이 사라진다) */
  const setup = async (): Promise<string> => {
    await call('Page.navigate', { url: URL0 })
    for (let i = 0; i < 120 && !(await ev(`!!document.querySelector('button[data-until="60"]')`).catch(() => false)); i++) await sleep(250)
    for (let i = 0; i < 120 && !(await ev(`typeof window.__raid === 'function'`)); i++) await sleep(250)
    await ev(`document.querySelector('button[data-until="60"]').click()`)
    for (let i = 0; i < 400 && await ev(`document.querySelector('button[data-until="60"]').disabled`); i++) await sleep(250)
    await ev(`document.querySelector('.review-tools').hidden = true; document.querySelector('#resume')?.click()`)
    // 이무기 그림이 다 실릴 때까지 (prewarmImugiArt)
    for (let i = 0; i < 80 && (await ev(`performance.getEntriesByType('resource').filter(r => r.name.includes('giants/imugi') && r.responseEnd > 0).length`)) < 5; i++) await sleep(250)
    await sleep(1200)
    return await ev(KIT)
  }
  for (const name of SCENES) {
    let r: any = null
    for (let n = 0; n < 3 && !r?.ok; n++) {
      try { const ready = await setup(); if (name === SCENES[0] && n === 0) console.log(ready); r = await ev(`window.__scene(${JSON.stringify(name)}, ${CROP}, ${COLS}, ${Math.round(2400 / COLS)})`) } catch (err) { console.log(name, '다시', String(err).slice(0, 120)); await sleep(1500) }
    }
    if (!r?.ok) { console.log(name, '실패'); continue }
    const file = join(OUT, `${TAG}-${name}.png`)
    writeFileSync(file, Buffer.from(String(r.png).split(',')[1]!, 'base64'))
    console.log(name, r.frames + '칸', file, r.counts ? JSON.stringify(r.counts) : '')
  }
  if (errors.length) console.log('페이지 오류', errors.slice(0, 5))
  ws.close()
} finally {
  chrome.kill(); await sleep(400)
  try { rmSync(prof, { recursive: true, force: true }) } catch { /* 크롬이 아직 쥐고 있으면 둔다 */ }
}
