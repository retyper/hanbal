// 게임(app://game)에 놓는 다리 — 전체 화면 · 게임 종료 (src/ui/shell.ts 가 쓴다). 나중에 steamworks.js (업적·오버레이) 다리도 여기에 놓는다.
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('frDesktop', {
  quit: () => ipcRenderer.send('fr:quit'),
  toggleFullscreen: () => ipcRenderer.send('fr:full'),
  isFullscreen: () => ipcRenderer.invoke('fr:is-full'),
  onFullscreen: (cb) => { ipcRenderer.on('fr:full-changed', (_e, on) => cb(on === true)) },
})
