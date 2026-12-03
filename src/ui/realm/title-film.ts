import { landscapeBlocked, onGameRotation } from '../landscape.ts'
import { quality } from './quality.ts'

const revision = 'soebi-veo-01'

export function titleAsset(base: string, name: string): string {
  return base + name + '?v=' + revision
}

export function titleFilmAllowed(): boolean {
  const connection = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection
  return !matchMedia('(prefers-reduced-motion: reduce)').matches && !connection?.saveData
}

export function titleFilmFile(): string {
  return quality() === 'low' || innerWidth <= 900 ? 'start-16x9-lite.mp4' : 'start-16x9.mp4'
}

/** The gate already brings its own player into the first lobby. Later visits need a player of their own. */
export function lobbyFilm(base: string): (host: HTMLElement | null) => void {
  let player: HTMLVideoElement | null = null
  let pending = 0
  let releaseRotation: (() => void) | undefined
  const sync = () => {
    if (!player?.isConnected) return
    if (document.hidden || landscapeBlocked()) player.pause()
    else void player.play().catch(() => { /* The poster remains available when autoplay is blocked. */ })
  }
  const stop = () => {
    if (!player) return
    document.removeEventListener('visibilitychange', sync)
    releaseRotation?.()
    player.removeEventListener('error', stop)
    player.pause()
    player.removeAttribute('src')
    player.load()
    player.remove()
    player = null
  }
  return host => {
    cancelAnimationFrame(pending)
    if (!host || !titleFilmAllowed()) { stop(); return }
    pending = requestAnimationFrame(() => {
      if (!host.isConnected || document.getElementById('kstart')) { stop(); return }
      if (!player) {
        player = document.createElement('video')
        player.muted = player.defaultMuted = player.loop = player.playsInline = true
        player.setAttribute('aria-hidden', 'true')
        player.disablePictureInPicture = true
        player.poster = titleAsset(base, 'start-16x9.jpg')
        player.src = titleAsset(base, titleFilmFile())
        player.addEventListener('error', stop, {once:true})
        document.addEventListener('visibilitychange', sync)
        releaseRotation = onGameRotation(sync)
      }
      host.prepend(player)
      sync()
    })
  }
}
