// 열국군웅전 데스크톱 껍데기 (Electron). 게임 본체는 건드리지 않고 빌드된 웹판을 app://game/ 으로 서빙한다.
// file:// 대신 표준·보안 프로토콜을 쓰는 이유: 상대/절대 경로, fetch, mp4 Range, localStorage 가 웹과 똑같이 동작하고 판이 재실행 뒤에도 남는다.
const { app, BrowserWindow, protocol, net, Menu, shell, ipcMain } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const demo = require('./package.json').samhanEdition === 'demo'

const SCHEME = 'app'
const HOST = 'game'
const START = `${SCHEME}://${HOST}/realm.html`

// 포장본은 resources/game, 개발 중에는 desktop/game
function gameRoot() {
  const packed = path.join(process.resourcesPath || '', 'game')
  return app.isPackaged ? packed : path.join(__dirname, 'game')
}

// 본편은 기존 Electron 저장 폴더를 계속 사용한다. 체험판은 저장과 단일 실행 잠금을 따로 둔다.
const testAppData = process.env.SAMHAN_VERIFY_PHASE && process.env.SAMHAN_VERIFY_APP_DATA
const profileDir = process.env.SAMHAN_USER_DATA || (app.isPackaged
  ? path.join(testAppData || app.getPath('appData'), demo ? 'samhan-desktop-demo' : 'samhan-desktop')
  : null)
if (profileDir) {
  fs.mkdirSync(profileDir, { recursive: true })
  app.setPath('userData', profileDir)
  app.setPath('sessionData', profileDir)
}
if (process.platform === 'win32' && app.isPackaged) {
  app.setAppUserModelId(demo ? 'kr.samhan.yeoljeon.demo' : 'kr.samhan.yeoljeon')
}

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
])

/** onMiss: 없는 파일을 부르면 알린다 (포장본 시험 verify-main.cjs) */
function registerProtocol(onMiss) {
  const root = path.resolve(gameRoot())
  protocol.handle(SCHEME, (request) => {
    const url = new URL(request.url)
    if (url.host !== HOST) return new Response('not found', { status: 404 })
    let rel = decodeURIComponent(url.pathname)
    if (rel === '/' || rel === '') rel = '/realm.html'
    const file = path.resolve(root, '.' + rel)
    if (file !== root && !file.startsWith(root + path.sep)) return new Response('forbidden', { status: 403 })
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { onMiss?.(rel); return new Response('not found', { status: 404 }) }
    // Range 헤더(영상 탐색)를 그대로 넘긴다
    return net.fetch(pathToFileURL(file).toString(), { headers: request.headers, bypassCustomProtocolHandlers: true })
  })
}

function toggleFullscreen(win) { win.setFullScreen(!win.isFullScreen()) }

// 게임 안 설정 판의 「전체 화면」·「게임 종료」 (preload.cjs frDesktop)
const senderWin = (e) => BrowserWindow.fromWebContents(e.sender)
ipcMain.on('fr:quit', () => app.quit())
ipcMain.on('fr:full', (e) => { const w = senderWin(e); if (w) toggleFullscreen(w) })
ipcMain.handle('fr:is-full', (e) => senderWin(e)?.isFullScreen() === true)

// 큰 화면에서는 화면 전체를 고르게 키운다 — UI 글이 1280 때 크기 그대로라 1920x1080 에서 작았다 (PC 점검 12-25).
// 게임이 보는 화면은 늘 1536x864 이상으로 남는다: 1920x1080 → 1.25배 · 2560x1440 → 1.67배. 높이 900 미만 창은 그대로.
const ZOOM_BASE = [1536, 864], ZOOM_FROM_H = 900
function uiZoom(w, h) { return h < ZOOM_FROM_H ? 1 : Math.max(1, Math.min(w / ZOOM_BASE[0], h / ZOOM_BASE[1])) }
function fitZoom(win) {
  if (win.isDestroyed() || win.isMinimized()) return
  const [w, h] = win.getContentSize()
  win.webContents.setZoomFactor(uiZoom(w, h))
}

function createWindow(opts = {}) {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 960, minHeight: 600,
    show: opts.show !== false,
    backgroundColor: '#14181e',
    title: '열국군웅전',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: opts.throttle === true, // 시험 때는 숨겨도 그리게
    },
  })
  win.setMenuBarVisibility(false)
  // F11 / Alt+Enter 전체화면. ESC 는 게임에 맡긴다 (여기서 가로채지 않음)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { e.preventDefault(); toggleFullscreen(win) }
  })
  for (const [ev, on] of [['enter-full-screen', true], ['leave-full-screen', false]]) win.on(ev, () => win.webContents.send('fr:full-changed', on))
  win.on('resize', () => fitZoom(win))
  win.webContents.on('did-finish-load', () => fitZoom(win))
  // 바깥 링크는 기본 브라우저로
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.loadURL(START)
  return win
}

module.exports = { createWindow, registerProtocol, START, uiZoom }

if (require.main === module && process.env.SAMHAN_VERIFY_PHASE) {
  // 포장본 시험: 같은 실행 파일이 시험 진입점으로 들어간다 (verify.mjs --packed)
  process.argv.push(process.env.SAMHAN_VERIFY_PHASE)
  require('./verify-main.cjs')
} else if (require.main === module) {
  if (!app.requestSingleInstanceLock()) { app.quit() }
  else {
    app.on('second-instance', () => {
      const w = BrowserWindow.getAllWindows()[0]
      if (w) { if (w.isMinimized()) w.restore(); w.focus() }
    })
    app.whenReady().then(() => {
      Menu.setApplicationMenu(null)
      registerProtocol()
      createWindow()
    })
    app.on('window-all-closed', () => app.quit())
  }
}
