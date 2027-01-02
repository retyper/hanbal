import type { Arena, ArenaInput } from './arena.ts'
import { t } from '../i18n/index.ts'
import { HAEBI_STICK as STICK } from '../tune/params.ts'
import { bindCapture, bindCodes, bindLabel, onBindsChange } from '../input/binds.ts'

export function arenaControls(host: HTMLElement, advanceScreen?: () => boolean, openKeys?: () => void) {
  const panel = document.createElement('div')
  panel.className = 'arena-controls'
  panel.hidden = true
  const zone = document.createElement('div')
  zone.className = 'arena-zone'
  const pad = document.createElement('div')
  pad.className = 'arena-pad'
  pad.title = t('duel.guide')
  pad.setAttribute('aria-label', t('duel.move'))
  const knob = document.createElement('i')
  const moveHint = document.createElement('kbd')
  const moveText = (): string => `${(['up', 'left', 'down', 'right'] as const).map(a => bindLabel('duel', a)).join('')} / ↑↓←→`
  moveHint.textContent = moveText()
  pad.append(knob, moveHint)
  const actions = document.createElement('div')
  actions.className = 'arena-actions'
  const icons = {
    attack: 'M25 4l3-1-1 5-12 12m-3-3L25 4M10 16l7 7m-5-2-5 6-3-3 6-5',
    guard: 'M16 3l10 4v8c0 6-5 11-10 14C11 26 6 21 6 15V7l10-4zm0 5v15m-5-9h10',
    evade: 'M2 11h7m-8 5h6m-5 5h4M11 7l8 9-8 9m8-18 8 9-8 9',
  }
  const keyHints: Array<{ action: keyof typeof icons; button: HTMLButtonElement; hint: HTMLElement }> = []
  function makeButton(action: keyof typeof icons): HTMLButtonElement {
    const shortcut = bindLabel('duel', action)
    const element = document.createElement('button')
    element.type = 'button'
    element.dataset.action = action
    const label = t(`duel.${action}`)
    element.setAttribute('aria-label', label)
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
    path.setAttribute('d', icons[action])
    icon.append(path)
    const hint = document.createElement('kbd')
    const keyHint = Object.assign(document.createElement('i'), { textContent: shortcut })
    hint.append(label, keyHint)
    keyHints.push({ action, button: element, hint: keyHint })
    element.append(icon, hint)
    actions.append(element)
    return element
  }
  const evade = makeButton('evade')
  const guard = makeButton('guard')
  const attack = makeButton('attack')
  panel.append(zone, pad, actions)
  // 키 설정 단추 (마우스·키보드로 할 때만 보인다) — 싸움을 멈추고 키를 바꾸는 판을 연다
  if (openKeys !== undefined) {
    const keysButton = document.createElement('button')
    keysButton.type = 'button'
    keysButton.className = 'arena-keys'
    keysButton.textContent = t('duel.keysBtn')
    keysButton.onclick = () => openKeys()
    panel.append(keysButton)
  }
  host.append(panel)

  const keys = new Set<string>()
  const held = new Map<number, HTMLButtonElement>()
  let stick: number | null = null
  let x = 0, y = 0
  /** 막대 받침의 가운데 · 쉬는 자리 (화면 px) */
  let ox = 0, oy = 0, homeX = 0, homeY = 0
  let queuedGuard = false
  let queuedAttack = false
  let queuedEvade = false
  function resetStick() {
    stick = null
    x = y = 0
    knob.style.transform = pad.style.transform = ''
  }
  function pointerHeld(button: HTMLButtonElement) {
    for (const owner of held.values()) if (owner === button) return true
    return false
  }
  // 키는 전부 키 묶음 표(input/binds.ts)에서 — 사람이 바꾸면 여기 묶음과 단추 글자를 다시 읽는다
  let attackKeys = new Set<string>(), guardKeys = new Set<string>(), evadeKeys = new Set<string>(), bindings = new Set<string>()
  const moveKeys = { up: [] as readonly string[], down: [] as readonly string[], left: [] as readonly string[], right: [] as readonly string[] }
  function readBinds() {
    attackKeys = new Set(bindCodes('duel', 'attack')); guardKeys = new Set(bindCodes('duel', 'guard')); evadeKeys = new Set(bindCodes('duel', 'evade'))
    for (const dir of ['up', 'down', 'left', 'right'] as const) moveKeys[dir] = bindCodes('duel', dir)
    bindings = new Set([...moveKeys.up, ...moveKeys.down, ...moveKeys.left, ...moveKeys.right, ...attackKeys, ...guardKeys, ...evadeKeys])
    moveHint.textContent = moveText()
    for (const k of keyHints) { const label = bindLabel('duel', k.action); k.hint.textContent = label; k.button.setAttribute('aria-keyshortcuts', label) }
  }
  readBinds()
  const down = (binding: Set<string>) => [...binding].some(key => keys.has(key))
  const attacking = () => down(attackKeys) || pointerHeld(attack)
  const guarding = () => down(guardKeys) || pointerHeld(guard)
  function paint() {
    attack.classList.toggle('held', attacking())
  }
  function reset() {
    keys.clear()
    held.clear()
    queuedGuard = queuedAttack = queuedEvade = false
    resetStick()
    guard.classList.remove('held')
    evade.dataset.status = 'ready'
    evade.removeAttribute('aria-disabled')
    paint()
  }
  /** 손가락을 끈 만큼 — 끝을 넘겨 끌면 받침이 따라온다 (열전과 같은 막대 · raid-main stickMove) */
  function aim(e: PointerEvent) {
    const over = Math.hypot(e.clientX - ox, e.clientY - oy) - STICK.radius
    if (over > 0) {
      const a = Math.atan2(e.clientY - oy, e.clientX - ox)
      ox += Math.cos(a) * over * STICK.follow
      oy += Math.sin(a) * over * STICK.follow
    }
    const dx = e.clientX - ox, dy = e.clientY - oy
    const length = Math.hypot(dx, dy), reach = Math.max(STICK.radius, length)
    const live = length >= STICK.dead
    x = live ? dx / reach : 0
    y = live ? dy / reach : 0
    pad.style.transform = `translate(${ox - homeX}px, ${oy - homeY}px)`
    knob.style.transform = `translate(${dx / reach * pad.offsetWidth * .27}px, ${dy / reach * pad.offsetWidth * .27}px)`
  }
  // 화면 어디를 눌러도 그 자리에 막대가 온다 (형 12-15 「화면 어딜 눌러도 열전때 처럼 컨트롤 가능해야지」) — 왼쪽 아래 막대는 쉬는 자리다
  zone.onpointerdown = e => {
    if (stick !== null || e.button !== 0) return
    e.preventDefault()
    stick = e.pointerId
    zone.setPointerCapture(stick)
    const r = pad.getBoundingClientRect()
    homeX = r.left + r.width / 2
    homeY = r.top + r.height / 2
    const onPad = Math.hypot(e.clientX - homeX, e.clientY - homeY) <= r.width / 2
    ox = onPad ? homeX : e.clientX
    oy = onPad ? homeY : e.clientY
    aim(e)
  }
  zone.onpointermove = e => { if (stick === e.pointerId) aim(e) }
  zone.onlostpointercapture = zone.onpointercancel = zone.onpointerup = e => {
    if (stick === e.pointerId) resetStick()
  }
  function queueButton(button: HTMLButtonElement) {
    if (button === evade) queuedEvade = evade.dataset.status !== 'cooldown' && evade.dataset.status !== 'active'
    else if (button === attack) queuedAttack = true
    else queuedGuard = true
  }
  for (const button of [evade, guard, attack]) {
    button.onpointerdown = (e: PointerEvent) => {
      if (e.button !== 0) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      held.set(e.pointerId, button)
      queueButton(button)
      paint()
    }
    button.onlostpointercapture = button.onpointerup = button.onpointercancel = (e: PointerEvent) => {
      held.delete(e.pointerId)
      paint()
    }
    button.onclick = (e: MouseEvent) => {
      if (e.detail !== 0) return
      queueButton(button)
    }
  }
  function keyboard(e: KeyboardEvent) {
    if (e.type === 'keydown' && document.querySelector('.duelhow')) return // 시작·재지정은 설명창이 받는다
    if (bindCapture.on || !bindings.has(e.code) || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    if (panel.hidden) {
      if (e.type === 'keydown' && !e.repeat && (attackKeys.has(e.code) || guardKeys.has(e.code)) && advanceScreen?.()) {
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
      if (evadeKeys.has(e.code) && !e.repeat && !keys.has(e.code)) queueButton(evade)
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
  const stopBinds = onBindsChange(() => { reset(); readBinds() })
  const axis = (codes: readonly string[]) => Number(codes.some(code => keys.has(code)))
  return {
    reset,
    state(guardingNow: boolean, counter: Arena['counter'], evadeStatus: 'ready' | 'active' | 'cooldown' = 'ready') {
      if (evade.dataset.status !== evadeStatus) {
        evade.dataset.status = evadeStatus
        evade.setAttribute('aria-disabled', String(evadeStatus !== 'ready'))
      }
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
        x: x + axis(moveKeys.right) - axis(moveKeys.left),
        y: y + axis(moveKeys.down) - axis(moveKeys.up),
        attack: queuedAttack || attacking(), guard: guarding(),
        attackPressed: queuedAttack, guardPressed: queuedGuard, evadePressed: queuedEvade,
      }
      queuedGuard = queuedAttack = queuedEvade = false
      return input
    },
    close() { controller.abort(); stopBinds(); reset() },
  }
}
