/**
 * 전장이 왜 느린지 — 그래픽 카드를 쓰는 크롬으로 전장을 돌려 틀 간격과 CPU 자리(함수별 몫)를 잰다 (형 12-14 「스타크래프트, 롤도 돌아가는데」).
 *   node --experimental-strip-types tools/field-trace.ts <주소> [초 10] [너비 1910] [높이 1006]
 * 주소가 realm.html 이면 연습 싸움을 열어 나라 판 위에 얹힌 전장(틀)을 잰다 — 형이 실제로 싸우는 자리.
 * 찍는 것: 틀 간격 p50·p95·최장 · 50ms 넘는 틀 · 가장 오래 쓴 함수 스물다섯(자기 몫) · 화면 한 장.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from './tmp-root.ts'
const [URL0, S = '10', W = '1910', H = '1006'] = process.argv.slice(2) as [string, ...string[]]
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(p => existsSync(p))!
/** 페이지 안에서 돈다 — 전장 그림판에 그리는 손잡이를 감싸 걸린 때를 잰다 */
function SPY(this: any): void {
  const w = window as any, M = w.__calls = new Map(), p = CanvasRenderingContext2D.prototype as any
  for (const k of ['drawImage', 'stroke', 'fill', 'fillRect', 'ellipse', 'putImageData', 'getImageData', 'fillText', 'strokeText']) {
    const f = p[k]
    p[k] = function (...a: any[]) {
      const t = performance.now(), r = f.apply(this, a), d = performance.now() - t, i = a[0]
      if (d > 1.5) {
        const st = (new Error().stack ?? '').split(String.fromCharCode(10)).slice(2, 4).map(x => x.trim().split('/').pop()!.replace(/[?].*?:/, ':').replace(/:[0-9]+[)]?$/, '')).join(' < ')
        const key = k + ' on ' + (this.canvas?.id || this.canvas?.width + 'x' + this.canvas?.height) + ' ' + (k === 'drawImage' ? i.constructor.name + ' ' + (i.naturalWidth ?? i.width) + 'x' + (i.naturalHeight ?? i.height) + ' ' : '') + st, m = M.get(key) ?? [0, 0]
        m[0] += d; m[1]++; M.set(key, m)
      }
      return r
    }
  }
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), PORT = 9800 + Math.floor(Math.random() * 90), prof = mkdtempSync(join(tmpdir(), 'trace-'))
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, `--window-size=${W},${H}`, '--no-first-run', '--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' })
try {
  let tabs: any = null
  for (let i = 0; i < 60 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json() } catch { await sleep(200) } }
  const ws = new WebSocket(tabs.find((t: any) => t.type === 'page').webSocketDebuggerUrl), waits = new Map<number, (v: any) => void>(); let id = 0
  await new Promise(r => { ws.onopen = r }); ws.onmessage = m => { const o = JSON.parse(String(m.data)); if (o.id !== undefined) { waits.get(o.id)?.(o.result ?? o.error); waits.delete(o.id) } }
  const call = (method: string, params: object = {}): Promise<any> => new Promise(r => { waits.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async (expression: string): Promise<any> => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) console.log('  스크립트', r.exceptionDetails.exception?.description?.slice(0, 200)); return r.result?.value }
  await call('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: false }); await call('Emulation.setFocusEmulationEnabled', { enabled: true })
  // 그리기 손잡이마다 걸린 때를 부른 줄과 그림 크기로 나눠 잰다 (--calls)
  if (process.argv.includes('--calls')) { await call('Page.enable'); await call('Page.addScriptToEvaluateOnNewDocument', { source: `(${String(SPY)})()` }) }
  await call('Page.navigate', { url: URL0 }); await sleep(6000)
  console.log('그래픽:', await ev(`(()=>{const g=document.createElement('canvas').getContext('webgl');const e=g&&g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'없음'})()`))
  if (URL0.includes('realm')) {
    await ev(`(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const until = async f => { for (let i = 0; i < 100; i++) { const v = f(); if (v) return v; await w(200) } throw new Error('timeout ' + f) }
      ;(await until(() => document.querySelector('[data-act=spar-open]'))).click(); await w(800)
      for (let i = 0; i < 60 && !document.querySelector('iframe[data-campaign][data-shown="1"]'); i++) { document.querySelector('.wopen')?.click(); await w(500) } await w(4000) })()`)
    console.log('밑에서 도는 것:', await ev(`JSON.stringify((() => { const a = document.getAnimations().filter(a => a.playState === 'running'), m = {}; for (const x of a) { const e = x.effect?.target, k = (typeof e?.className === 'string' ? e.className : e?.tagName ?? '?').split(' ')[0] + ':' + (x.animationName ?? ''); m[k] = (m[k] ?? 0) + 1 } return { 틀: !!document.querySelector('iframe[data-campaign]'), 수: a.length, 무엇: Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 14), 영상: [...document.querySelectorAll('video')].filter(v => !v.paused).length, 지도: window.__mapFx ?? null } })())`))
  } else { await ev(`[...document.querySelectorAll('button')].filter(b => !b.hidden && b.offsetParent && /개시|시작|싸우/.test(b.textContent)).slice(0,1).forEach(b => b.click())`); await sleep(1500) }
  await call('Profiler.enable'); await call('Profiler.setSamplingInterval', { interval: 500 }); await call('Profiler.start')
  const f = JSON.parse(await ev(`new Promise(res => { const d = []; let l = performance.now(); const t0 = l; const f = t => { d.push(t - l); l = t; t - t0 < ${+S * 1000} ? requestAnimationFrame(f) : res(JSON.stringify(d.slice(1))) }; requestAnimationFrame(f) })`)) as number[]
  const p = (await call('Profiler.stop')).profile, s = [...f].sort((a, b) => a - b), q = (k: number) => s[Math.min(s.length - 1, Math.floor(s.length * k))]!.toFixed(1)
  console.log(`틀 ${f.length} · 평균 ${(1000 * f.length / f.reduce((a, b) => a + b, 0)).toFixed(0)}fps · p50 ${q(.5)} · p95 ${q(.95)} · p99 ${q(.99)} · 최장 ${q(1)} · 50ms 넘음 ${f.filter(x => x > 50).length}`)
  const self = new Map<string, number>(), by = new Map<number, any>(p.nodes.map((n: any) => [n.id, n])); let all = 0
  p.samples.forEach((n: number, i: number) => { const c = by.get(n).callFrame, k = `${c.functionName || '(이름 없음)'} ${c.url.split('/').slice(-2).join('/').split('?')[0]}:${c.lineNumber + 1}`, d = p.timeDeltas[i]; all += d; self.set(k, (self.get(k) ?? 0) + d) })
  for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`${(100 * v / all).toFixed(1).padStart(5)}%  ${(v / 1000 / f.length).toFixed(2)}ms/틀  ${k}`)
  if (process.argv.includes('--calls')) console.log(await ev(`[...window.__calls].sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([k, [t, n]]) => Math.round(t) + 'ms ×' + n + '  ' + k).join(String.fromCharCode(10))`))
  writeFileSync('D:/에셋창고/tmp/look1214/trace.png', Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
  ws.close()
} finally { chrome.kill(); await sleep(600); try { rmSync(prof, { recursive: true, force: true }) } catch { /* 크롬이 늦게 놓는다 */ } }
