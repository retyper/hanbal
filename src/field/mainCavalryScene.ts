import { lang, t } from '../i18n/index.ts'
import { soundVolume } from '../ui/realm/sound.ts'
import { fieldMuted, type FieldSound } from './mainSound.ts'
import './mainCavalryScene.css'

/** The simulation keeps running under the arrival shot. Any order gives the player the camera back. */
export function mountCavalryScene(root: HTMLElement, sound: FieldSound) {
  const scene = document.createElement('aside')
  scene.className = 'fd-cavalry-scene'
  scene.hidden = true
  scene.setAttribute('role', 'status')
  const image = document.createElement('img'), line = document.createElement('strong')
  image.alt = ''
  const base = import.meta.env.BASE_URL + 'realm/field-riverfort/'
  scene.append(image, line)
  root.append(scene)
  const voiceUrl = () => import.meta.env.BASE_URL + 'realm/voice/cavalry-' + lang() + '.ogg'
  let rider = -1, firstRider = -1, struck = false, elapsed = 0, shotMs = 0, stopVoice: (() => void) | undefined, running = true
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  function reset() {
    scene.hidden = true
    rider = firstRider = -1
    struck = false
    stopVoice?.()
    stopVoice = undefined
  }
  addEventListener('pointerdown', reset, true)
  addEventListener('wheel', reset, { capture: true, passive: true })
  addEventListener('keydown', reset, true)
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset() })
  return {
    reset,
    prepare() {
      if (!image.src) image.src = base + 'cavalry-relief.webp'
      if (!fieldMuted() && soundVolume('voice') > 0) sound.warmVoice(voiceUrl())
    },
    start(id: number) {
      reset()
      const locale = lang()
      elapsed = 0
      rider = firstRider = id
      running = true
      shotMs = locale === 'ko' ? 2100 : 1650
      line.textContent = t('war.cavalry.chargeCry')
      scene.style.opacity = '0'
      image.src = base + 'cavalry-relief.webp'
      scene.hidden = false
      if (!fieldMuted() && soundVolume('voice') > 0) {
        stopVoice = sound.voice(voiceUrl(), 0)
      }
    },
    impact(id: number) {
      if (firstRider < 0 || id < firstRider || struck) return
      struck = true
      rider = id
      scene.hidden = true
    },
    clockRate: () => !scene.hidden ? 0.25 : 1,
    focus: () => motion.matches ? -1 : rider,
    advance(ms: number, playing: boolean, advancing: boolean) {
      if (rider < 0) return
      if (!playing) { reset(); return }
      if (stopVoice && fieldMuted()) { stopVoice(); stopVoice = undefined }
      if (running !== advancing) {
        running = advancing
        stopVoice?.()
        stopVoice = advancing && !fieldMuted() ? sound.voice(voiceUrl(), elapsed / 1000) : undefined
      }
      if (!advancing) return
      elapsed += ms
      scene.hidden = struck || elapsed >= shotMs
      if (!scene.hidden) {
        const t = elapsed / (shotMs)
        scene.style.opacity = String(Math.min(1, (1 - t) * 5, (t + 0.035) * 9))
        image.style.transform = motion.matches ? 'none' : 'scale(' + (1 + t * 0.055) + ')'
      }
      if (elapsed >= shotMs + 4500) reset()
    },
  }
}
