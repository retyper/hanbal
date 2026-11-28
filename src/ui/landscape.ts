import { lang } from '../i18n/lang.ts'

// Same-origin minigames follow the campaign window, even if their iframe has a fixed size.
function gameWindow(): Window {
  try {
    if (window.top?.document) return window.top
  } catch { /* A game embedded on another origin controls its own viewport. */ }
  return window
}

let orientation: MediaQueryList | undefined
function portrait(): MediaQueryList {
  return orientation ??= gameWindow().matchMedia('(orientation: portrait)')
}

export function landscapeBlocked(): boolean {
  return typeof window !== 'undefined' && portrait().matches
}

export function onGameRotation(change: () => void): () => void {
  const media = portrait()
  const remove = () => media.removeEventListener('change', change)
  const leave = (event: PageTransitionEvent) => { if (!event.persisted) remove() }
  // The parent window outlives a campaign encounter's iframe.
  if (gameWindow() !== window) window.addEventListener('pagehide', leave)
  media.addEventListener('change', change)
  return () => { remove(); window.removeEventListener('pagehide', leave) }
}

function requestNativeLandscape(): void {
  if (window !== gameWindow() || !matchMedia('(any-pointer: coarse)').matches) return
  const device = screen.orientation as (ScreenOrientation & {lock?: (direction: 'landscape') => Promise<void>}) | undefined
  if (!device?.lock) return
  const lock = () => device.lock!('landscape').catch(() => {})
  const installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches
  if (installed || document.fullscreenElement) void lock()
  let tried = false
  window.addEventListener('click', () => {
    if (landscapeBlocked() && !installed && document.fullscreenEnabled && !document.fullscreenElement) {
      // Only consume the rotation screen's tap. Gameplay clicks may need activation for audio or file selection.
      void document.documentElement.requestFullscreen().catch(() => {})
    } else if (!tried) { tried = true; void lock() }
  }, {capture:true})
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) void lock() })
}

export function startInLandscape(start: () => Promise<unknown>): void {
  const gate = document.createElement('dialog')
  gate.id = 'landscape-required'
  gate.setAttribute('aria-labelledby', 'landscape-instruction')
  const instruction = document.createElement('h2')
  instruction.id = 'landscape-instruction'
  instruction.textContent = lang() === 'ko' ? '가로 화면으로 돌려 주세요' : 'Turn to landscape'
  const hint = document.createElement('p')
  hint.textContent = lang() === 'ko' ? '기기를 돌리거나 창을 가로로 넓히면 게임이 이어집니다.' : 'Rotate your device or widen the window to continue.'
  const icon = document.createElement('span')
  icon.className = 'landscape-device'
  icon.setAttribute('aria-hidden', 'true')
  gate.append(icon, instruction, hint)
  gate.addEventListener('cancel', event => event.preventDefault())
  document.body.append(gate)
  let started = false
  const sync = () => {
    if (landscapeBlocked()) {
      if (!gate.open) gate.showModal()
    } else {
      if (gate.open) gate.close()
      if (!started) { started = true; void start() }
    }
    document.documentElement.dataset['landscapeReady'] = 'true'
  }
  // Games also have window-level shortcuts. Native modal focus alone does not stop those.
  requestNativeLandscape()
  for (const type of ['keydown','keyup','pointerdown','pointermove','pointerup','click','dblclick','contextmenu','wheel']) {
    window.addEventListener(type, event => {
      if (!landscapeBlocked()) return
      if (type === 'keydown' || type === 'keyup' || type === 'contextmenu' || type === 'wheel') event.preventDefault()
      event.stopImmediatePropagation()
    }, {capture:true, passive:false})
  }
  onGameRotation(sync)
  sync()
}
