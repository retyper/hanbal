import type { Arena, ArenaInput } from './arena.ts'
import { t } from '../i18n/index.ts'

export function arenaControls(host: HTMLElement) {
  const panel = document.createElement('div')
  panel.className = 'arena-controls'
  panel.hidden = true
  const pad = document.createElement('div')
  pad.className = 'arena-pad'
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
    element.textContent = t(action === 'attack' ? 'duel.attack' : 'duel.guard')
    const hint = document.createElement('kbd')
    hint.textContent = shortcut
    element.append(hint)
    actions.append(element)
    return element
  }
  const guard = makeButton('guard', 'K')
  const attack = makeButton('attack', 'J')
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
  const attacking = () => keys.has('KeyJ') || keys.has('Space') || pointerHeld(attack)
  const guarding = () => keys.has('KeyK') || pointerHeld(guard)
  function paint() {
    attack.classList.toggle('held', attacking())

  }
  function reset() {
    keys.clear()
    held.clear()
    queuedGuard = queuedAttack = false
    resetStick()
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
  const bindings = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'Space'])
  function keyboard(e: KeyboardEvent) {
    if (panel.hidden || !bindings.has(e.code) || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.type === 'keyup') keys.delete(e.code)
    else {
      if (!e.repeat && e.code === 'KeyK') queuedGuard = true
      keys.add(e.code)
      if (!e.repeat && (e.code === 'KeyJ' || e.code === 'Space')) queuedAttack = true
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
        attack.firstChild!.textContent = t(phase === 'opening' && owner === 'me' ? 'duel.riposte' : 'duel.attack')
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
