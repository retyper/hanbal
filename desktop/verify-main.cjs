// 시험 전용 진입점: node verify.mjs 가 `electron verify-main.cjs <phase>` 로 부른다. 결과는 한 줄 JSON 으로 stdout 에.
const { app, session } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { createWindow, registerProtocol } = require('./main.cjs')
const phase = process.argv.find((a) => /^phase[123]$/.test(a))
const KEY = 'samhan.desktop.verify.test'
const OUT = process.env.SAMHAN_OUT || 'D:/tmp-node'
const res = { phase, checks: {} }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const finish = (code) => { console.log('VERIFY_RESULT ' + JSON.stringify(res)); app.exit(code) }

app.whenReady().then(async () => {
  // 게임이 부른 파일 가운데 포장에 없는 것 (체험판에서 뺀 그림을 부르면 여기 걸린다)
  const miss = (res.miss = [])
  res.profile = path.basename(app.getPath('userData'))
  registerProtocol((rel) => { if (!miss.includes(rel) && !/favicon|\.map$/.test(rel)) miss.push(rel) })
  let blockedRequests = 0
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_request, callback) => {
    blockedRequests++
    callback({ cancel: true })
  })
  const win = createWindow({ show: false })
  const wc = win.webContents
  const ev = (code) => wc.executeJavaScript(code, true)
  const slot = () => ev(`({
    date: document.querySelector('.top .tl b')?.textContent ?? '',
    grain: document.querySelector('.top [data-g="grain"] b')?.textContent ?? '',
  })`)
  async function readyClick(selector) {
    const query = JSON.stringify(selector)
    for (let i = 0; i < 40; i++) {
      const clicked = await ev(`(() => {
        const button = document.querySelector(${query})
        if (!button || button.disabled) return false
        const r = button.getBoundingClientRect()
        if (!button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) return false
        button.click()
        return true
      })()`)
      if (clicked) return
      await sleep(250)
    }
    throw new Error('누를 수 없음 ' + selector)
  }
  async function leaveSplash() {
    for (let i = 0; i < 10; i++) {
      if (await ev(`(() => {
        const b = document.querySelector('[data-act="fr-new"]')
        if (!b) return false
        const r = b.getBoundingClientRect()
        return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      })()`)) return
      for (const type of ['keyDown', 'keyUp']) wc.sendInputEvent({ type, keyCode: 'Space' })
      await sleep(700)
    }
    throw new Error('첫 화면을 열 수 없음')
  }
  try {
    await new Promise((r) => wc.once('did-finish-load', r))
    res.visibility = await ev('document.visibilityState')
    res.url = wc.getURL()
    // 타이틀 화면: 스플래시가 걷히고 캔버스가 그려질 때까지
    let splash = null
    for (let i = 0; i < 60; i++) {
      splash = await ev(`(()=>{const s=document.getElementById('splash');return s?getComputedStyle(s).visibility+'/'+s.className:'gone'})()`)
      if (splash === 'gone' || /hidden/.test(splash)) break
      // 첫 실행에는 예고편이 먼저 돈다 — 아무 데나 누르면 넘어간다
      for (const type of ['mouseDown', 'mouseUp']) wc.sendInputEvent({ type, x: 30, y: 30, button: 'left', clickCount: 1 })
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
        v.src = 'realm/awaken-loop/l-L2-soseono.mp4'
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
      await leaveSplash()
      res.checks.cleanStart = await ev(`document.querySelector('[data-act="continue"]') === null`)
      await readyClick('.title .fmore summary')
      res.checks.noLogin = await ev(`(() => {
        const menu = document.querySelector('.title .fmore')
        return menu?.open === true && !menu.querySelector('[data-act="acct-in"], .acctl')
      })()`)
      await readyClick('.fmore .fmx')
      await readyClick('[data-act="fr-tutorial"]')
      // The prologue overlays the tutorial map while its new game is being saved.
      for (let i = 0; i < 40; i++) {
        res.checks.saved = await slot()
        if (res.checks.saved.date && res.checks.saved.grain) break
        await sleep(500)
      }
      wc.session.flushStorageData()
      fs.writeFileSync(path.join(OUT, 'desktop-first-run.png'), (await wc.capturePage()).toPNG())
    } else if (phase === 'phase2') {
      res.checks.lsRead = await ev(`localStorage.getItem(${JSON.stringify(KEY)})`)
      await ev(`localStorage.removeItem(${JSON.stringify(KEY)})`)
      res.checks.lsAfterRemove = await ev(`localStorage.getItem(${JSON.stringify(KEY)})`)
      await leaveSplash()
      await readyClick('[data-act="continue"]')
      await sleep(1500)
      res.checks.resumed = await slot()
      fs.writeFileSync(path.join(OUT, 'desktop-resumed.png'), (await wc.capturePage()).toPNG())
    } else {
      // Campaign coverage uses a separate unlocked test fixture.
      await leaveSplash()
      res.checks.play = await ev(`(async () => {
        const W = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s)
        const clk = async (s, ms) => { for (let i = 0; !$(s) && i < 40; i++) await W(200); if (!$(s)) throw new Error('없음 ' + s); $(s).click(); await W(ms) }
        const errs = []; window.addEventListener('error', (e) => errs.push(String(e.message)))
        const seen = [], date = () => ($('.top')?.textContent ?? '').match(/\\d+년 ?\\d+월|Year \\d+[^0-9]*/)?.[0] ?? ''
        try {
          localStorage.setItem('hanbal.realm.unlock', JSON.stringify({ won: [], tutorial: 'done' }))
          await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="campaign"]', 1200)
          await clk('[data-act="fr-board"][data-v="mahan"]', 2000); await clk('[data-act="tier-pick"][data-v="1"]', 600); await clk('[data-act="fr-start"]', 2500)
          if ($('[data-act="bring-go"]')) await clk('[data-act="bring-go"]', 2500)
          for (let i = 0; i < 12 && $('[data-act="pl-next"]'); i++) await clk('[data-act="pl-next"]', 900)
          for (let i = 0; i < 40 && seen.length < 7; i++) {
            const d = date(); if (d && seen.at(-1) !== d) seen.push(d)
            const c = $('.card-default-yes') ?? $('[data-act="rep-close"]') ?? $('.next'); if (c) c.click()
            await W(1800)
          }
        } catch (e) { errs.push(String(e)) }
        return { ok: errs.length === 0 && seen.length >= 4, seen, errs }
      })()`)
      fs.writeFileSync(path.join(OUT, 'desktop-play.png'), (await wc.capturePage()).toPNG())
    }
    res.offline = { blockedRequests }
    finish(0)
  } catch (e) { res.error = String(e && e.stack || e); finish(1) }
})
