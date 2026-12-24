/**
 * 게임이 어디에서 도나 — 스팀 판(Electron · desktop/preload.cjs 가 frDesktop 다리를 놓는다) · PC 웹(마우스) · 폰 웹.
 * 스팀 판과 PC 화면에서는 「앱으로 설치」·「진동」을 감춘다. 전체 화면·게임 종료 단추는 스팀 판에만 (PC 점검 12-25).
 */
import { mousePointer } from '../i18n/pointer.ts'

interface DesktopBridge {
  quit(): void
  toggleFullscreen(): void
  isFullscreen(): Promise<boolean>
  onFullscreen(cb: (on: boolean) => void): void
}
const bridge = (): DesktopBridge | null => (globalThis as { frDesktop?: DesktopBridge }).frDesktop ?? null

/** 스팀 판인가 */
export const onDesktop = (): boolean => bridge() !== null
/** 폰·태블릿 웹인가 — 앱 설치와 진동은 여기서만 말한다 */
export const phoneWeb = (): boolean => bridge() === null && !mousePointer()

let deskFull = false
/** 전체 화면 단추는 스팀 판에만 — 웹에서는 크롬이 안내 띠를 늘 띄워 형이 「앱으로 설치」로만 정했다 (10-23 · app.ts) */
export const canFull = (): boolean => bridge() !== null
export const isFull = (): boolean => (bridge() !== null ? deskFull : document.fullscreenElement !== null)
export function toggleFull(): void {
  const b = bridge()
  if (b !== null) { b.toggleFullscreen(); return }
  void (document.fullscreenElement !== null ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => { /* 브라우저가 막은 곳 */ })
}
/** 전체 화면이 켜지고 꺼질 때 — F11 · Esc 로 바뀐 것도 */
export function onFull(cb: () => void): void {
  const b = bridge()
  if (b === null) { document.addEventListener('fullscreenchange', cb); return }
  const set = (on: boolean): void => { deskFull = on; cb() }
  b.onFullscreen(set)
  void b.isFullscreen().then(set)
}
export const quitGame = (): void => bridge()?.quit()
