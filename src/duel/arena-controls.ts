import type { Arena, ArenaInput } from './arena.ts'
import { t } from '../i18n/index.ts'

export function arenaControls(host: HTMLElement, advanceScreen?: () => boolean) {
  const panel = document.createElement('div')
  panel.className = 'arena-controls'
  panel.hidden = true
  const pad = document.createElement('div')
  pad.className = 'arena-pad'
  pad.title = t('duel.guide')
  pad.setAttribute('aria-label', t('duel.move'))
  const knob = document.createElement('i')
  const moveHint = document.createElement('kbd')
  moveHint.textContent = 'WASD / ↑↓←→'
  pad.append(knob, moveHint)
  const actions = document.createElement('div')
  actions.className = 'arena-actions'
  function makeButton(action: 'attack' | 'guard', shortcut: string): HTMLButtonElement {
    const element = document.createElement('button')
    element.type = 'button'
    element.dataset.action = action
    element.setAttribute('aria-label', t(action === 'attack' ? 'duel.attack' : 'duel.guard'))
    element.setAttribute('aria-keyshortcuts', shortcut)
    if (action === 'guard') {
      element.title = t('duel.guideHeavy')
      element.setAttribute('aria-description', element.title)
    }
    const ns = 'http://www.w3.org/2000/svg'
    const icon = document.createElementNS(ns, 'svg')
    icon.setAttribute('class', 'arena-action-icon')
    icon.setAttribute('viewBox', '0 0 32 32')
    icon.setAttribute('aria-hidden', 'true')
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', action === 'attack'
      ? 'M25 4l3-1-1 5-12 12m-3-3L25 4M10 16l7 7m-5-2-5 6-3-3 6-5'
      : 'M16 3l10 4v8c0 6-5 11-10 14C11 26 6 21 6 15V7l10-4zm0 5v15m-5-9h10')
    icon.append(path)
    const hint = document.createElement('kbd')
    hint.textContent = shortcut
    element.append(icon, hint)
    actions.append(element)
    return element
  }
  const guard = makeButton('guard', 'X')
  const attack = makeButton('attack', 'Z')
  panel.append(pad, actions)
  host.append(panel)

  const keys = new Set<string>()
  const held = new Map<number, HTMLButtonElement>()
  let stick: number | null = null
  let x = 0, y = 0
  let queuedGuard = false
  let queuedAttack = false
  function resetStick() {
    stick = null
    x = y = 0
    knob.style.transform = ''
  }
  function pointerHeld(button: HTMLButtonElement) {
    for (const owner of held.values()) if (owner === button) return true
    return false
  }
  const attackKeys = new Set(['KeyZ', 'KeyJ', 'Space'])
  const guardKeys = new Set(['KeyX', 'KeyK'])
  const down = (binding: Set<string>) => [...binding].some(key => keys.has(key))
  const attacking = () => down(attackKeys) || pointerHeld(attack)
  const guarding = () => down(guardKeys) || pointerHeld(guard)
  function paint() {
    attack.classList.toggle('held', attacking())
  }
  function reset() {
    keys.clear()
    held.clear()
    queuedGuard = queuedAttack = false
    resetStick()
    guard.classList.remove('held')
    paint()
  }
  function aim(e: PointerEvent) {
    const r = pad.getBoundingClientRect()
    const dx = (e.clientX - r.left - r.width / 2) / (r.width * .35)
    const dy = (e.clientY - r.top - r.height / 2) / (r.height * .35)
    const length = Math.max(1, Math.hypot(dx, dy))
    x = dx / length
    y = dy / length
    knob.style.transform = `translate(${x * r.width * .27}px, ${y * r.height * .27}px)`
  }
  pad.onpointerdown = e => {
    if (stick !== null || e.button !== 0) return
    e.preventDefault()
    stick = e.pointerId
    pad.setPointerCapture(stick)
    aim(e)
  }
  pad.onpointermove = e => { if (stick === e.pointerId) aim(e) }
  pad.onlostpointercapture = pad.onpointercancel = pad.onpointerup = e => {
    if (stick === e.pointerId) resetStick()
  }
  for (const button of [guard, attack]) {
    button.onpointerdown = (e: PointerEvent) => {
      if (e.button !== 0) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      held.set(e.pointerId, button)
      if (button === attack) queuedAttack = true
      else queuedGuard = true
      paint()
    }
    button.onlostpointercapture = button.onpointerup = button.onpointercancel = (e: PointerEvent) => {
      held.delete(e.pointerId)
      paint()
    }
    button.onclick = (e: MouseEvent) => {
      if (e.detail !== 0) return
      if (button === attack) queuedAttack = true
      else queuedGuard = true
    }
  }
  const bindings = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD', ...attackKeys, ...guardKeys])
  function keyboard(e: KeyboardEvent) {
    if (!bindings.has(e.code) || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    if (panel.hidden) {
      if (e.type === 'keydown' && !e.repeat && (e.code === 'KeyZ' || e.code === 'KeyX') && advanceScreen?.()) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
      return
    }
    // A key held through the entrance must be released before it can attack or guard.
    if (e.type === 'keydown' && e.repeat && !keys.has(e.code)) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.type === 'keyup') keys.delete(e.code)
    else {
      if (!e.repeat && guardKeys.has(e.code)) queuedGuard = true
      keys.add(e.code)
      if (!e.repeat && attackKeys.has(e.code)) queuedAttack = true
    }
    paint()
  }
  const controller = new AbortController()
  const { signal } = controller
  for (const event of ['keydown', 'keyup'] as const) {
    window.addEventListener(event, keyboard, { capture: true, signal })
  }
  window.addEventListener('blur', reset, { signal })
  document.addEventListener('visibilitychange', reset, { signal })
  const axis = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  return {
    reset,
    state(guardingNow: boolean, counter: Arena['counter']) {
      guard.classList.toggle('held', guardingNow)
      const phase = counter?.kind ?? 'normal'
      const owner = counter?.owner ?? ''
      if (panel.dataset.phase !== phase || panel.dataset.owner !== owner) {
        panel.dataset.owner = owner
        panel.dataset.phase = phase
        attack.setAttribute('aria-label', t(phase === 'opening' && owner === 'me' ? 'duel.riposte' : 'duel.attack'))
      }
    },
    show(on: boolean) {
      panel.hidden = !on
      if (!on) reset()
    },
    read(): ArenaInput {
      const input = {
        x: x + axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft'),
        y: y + axis('KeyS', 'ArrowDown') - axis('KeyW', 'ArrowUp'),
        attack: queuedAttack || attacking(), guard: guarding(),
        attackPressed: queuedAttack, guardPressed: queuedGuard,
      }
      queuedGuard = queuedAttack = false
      return input
    },
    close() { controller.abort(); reset() },
  }
}
