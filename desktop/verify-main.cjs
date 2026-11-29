// 시험 전용 진입점: node verify.mjs 가 `electron verify-main.cjs <phase>` 로 부른다. 결과는 한 줄 JSON 으로 stdout 에.
const { app } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { createWindow, registerProtocol } = require('./main.cjs')
const phase = process.argv.find((a) => /^phase[12]$/.test(a))
const KEY = 'samhan.desktop.verify.test'
const OUT = process.env.SAMHAN_OUT || 'D:/tmp-node'
const res = { phase, checks: {} }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const finish = (code) => { console.log('VERIFY_RESULT ' + JSON.stringify(res)); app.exit(code) }

app.whenReady().then(async () => {
  registerProtocol()
  const win = createWindow({ show: false })
  const wc = win.webContents
  const ev = (code) => wc.executeJavaScript(code, true)
  try {
    await new Promise((r) => wc.once('did-finish-load', r))
    res.visibility = await ev('document.visibilityState')
    res.url = wc.getURL()
    // 타이틀 화면: 스플래시가 걷히고 캔버스가 그려질 때까지
    let splash = null
    for (let i = 0; i < 60; i++) {
      splash = await ev(`(()=>{const s=document.getElementById('splash');return s?getComputedStyle(s).visibility+'/'+s.className:'gone'})()`)
      if (splash === 'gone' || /hidden/.test(splash)) break
      await sleep(500)
    }
    await sleep(2500)
    res.splash = splash
    const img = await wc.capturePage()
    const png = img.toPNG()
    if (phase === 'phase1') fs.writeFileSync(path.join(OUT, 'desktop-title.png'), png)
    const size = img.getSize()
    res.checks.title = { bytes: png.length, size, canvases: await ev('document.querySelectorAll("canvas").length') }

    if (phase === 'phase1') {
      // 2) mp4 (H.264)
      res.checks.video = await ev(`new Promise((resolve) => {
        const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.loop = true
        v.src = 'realm/awaken-loop/w-31-dabeol-dalbit.mp4'
        document.body.appendChild(v)
        const t0 = Date.now()
        v.addEventListener('error', () => resolve({ ok: false, error: v.error && v.error.message, code: v.error && v.error.code }))
        v.play().catch((e) => resolve({ ok: false, error: String(e) }))
        const tick = setInterval(() => {
          if (v.readyState >= 3 && v.currentTime > 0.3) { clearInterval(tick); resolve({ ok: true, readyState: v.readyState, currentTime: v.currentTime, w: v.videoWidth, h: v.videoHeight, ms: Date.now() - t0 }) }
          else if (Date.now() - t0 > 15000) { clearInterval(tick); resolve({ ok: false, timeout: true, readyState: v.readyState, currentTime: v.currentTime }) }
        }, 100)
      })`)
      // 3) AudioContext
      res.checks.audio = await ev(`(async () => { const C = window.AudioContext || window.webkitAudioContext; const c = new C(); try { await c.resume() } catch(e){}; const r = { ok: !!c, state: c.state, sampleRate: c.sampleRate }; await c.close(); return r })()`)
      // 3-2) 실시간 전장 (11-29 · 본편 육상 싸움이 field.html 을 iframe 으로 연다) — app:// 에서 열리고 · 전투 개시가 눌리고 · 대가 실제로 움직이는가
      res.checks.field = await ev(`new Promise((resolve) => {
        const f = document.createElement('iframe'); f.id = 'verify-field'; f.src = 'field.html?mvp&seed=4&lang=ko'
        f.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999;border:0'
        const errs = [], t0 = Date.now(); document.body.appendChild(f)
        const snap = (w) => { try { return JSON.stringify(w.__fieldSquads()) } catch (e) { return 'x:' + e } }
        f.addEventListener('load', () => {
          const w = f.contentWindow, d = f.contentDocument
          w.addEventListener('error', (e) => errs.push(String(e.message)))
          const tick = setInterval(() => {
            const go = [...d.querySelectorAll('button')].find((b) => /전투 개시/.test(b.textContent) && b.getBoundingClientRect().width > 0)
            if (go) {
              clearInterval(tick); const before = snap(w); go.click()
              setTimeout(() => { const ff = [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === '▶▶'); if (ff) ff.click() }, 500)
              setTimeout(() => { const cv = d.querySelector('canvas'), after = snap(w); resolve({ ok: errs.length === 0 && !!cv && before !== after && !before.startsWith('x:'), canvas: cv ? cv.width + 'x' + cv.height : null, moved: before !== after, errs, ms: Date.now() - t0 }) }, 8000)
            } else if (Date.now() - t0 > 30000) { clearInterval(tick); resolve({ ok: false, timeout: true, errs }) }
          }, 300)
        })
      })`)
      fs.writeFileSync(path.join(OUT, 'desktop-field.png'), (await wc.capturePage()).toPNG())
      await ev(`document.getElementById('verify-field')?.remove()`)
      // 4) localStorage 쓰기
      res.checks.lsWrite = await ev(`(()=>{ localStorage.setItem(${JSON.stringify(KEY)}, 'persist-' + 42); return localStorage.getItem(${JSON.stringify(KEY)}) })()`)
    } else {
      res.checks.lsRead = await ev(`localStorage.getItem(${JSON.stringify(KEY)})`)
      await ev(`localStorage.removeItem(${JSON.stringify(KEY)})`)
      res.checks.lsAfterRemove = await ev(`localStorage.getItem(${JSON.stringify(KEY)})`)
    }
    finish(0)
  } catch (e) { res.error = String(e && e.stack || e); finish(1) }
})
