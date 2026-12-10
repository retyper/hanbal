import assert from 'node:assert/strict'
import { it } from 'node:test'
import { installTips } from '../../src/ui/realm/tips.ts'
import { P } from '../../src/tune/params.ts'

function touchIsBlocked(duration: number, runHoldTimer: boolean): boolean {
  const flags = new Set<string>()
  const bubble = {
    setAttribute() {},
    contains: () => false,
    isConnected: true,
    style: {},
    offsetWidth: 80,
    offsetHeight: 26,
    classList: {
      add: (...names: string[]) => names.forEach(name => flags.add(name)),
      remove: (...names: string[]) => names.forEach(name => flags.delete(name)),
      toggle: (name: string, on: boolean) => on ? flags.add(name) : flags.delete(name),
      contains: (name: string) => flags.has(name),
    },
  }
  const card = {
    dataset: { tip: '장 선택' },
    closest: (selector: string): unknown => selector === '.wcmd' ? null : card,
    matches: () => false,
    getBoundingClientRect: () => ({ left: 10, top: 70, bottom: 90, width: 60 }),
  }
  type TestEvent = {
    pointerType: 'touch'
    timeStamp: number
    target: typeof card
    clientX: number
    clientY: number
    button: number
    stopImmediatePropagation(): void
    preventDefault(): void
  }
  const listeners = new Map<string, (event: TestEvent) => void>()
  const root = {
    appendChild() {},
    contains: () => true,
    addEventListener: (kind: string, handler: (event: TestEvent) => void) => listeners.set(kind, handler),
  }
  const timers = new Map<number, { fire: () => void; delay: number }>()
  let timerId = 0
  const globals = globalThis as unknown as { window: unknown; document: unknown }
  const { window: oldWindow, document: oldDocument } = globals
  globals.window = {
    innerWidth: 667,
    innerHeight: 375,
    setTimeout: (fire: () => void, delay: number) => { timers.set(++timerId, { fire, delay }); return timerId },
    clearTimeout: (id: number) => timers.delete(id),
  }
  globals.document = { createElement: () => bubble }
  let blocked = false
  try {
    installTips(root as unknown as HTMLElement)
    const emit = (kind: string, timeStamp: number): void => {
      listeners.get(kind)?.({
        pointerType: 'touch', timeStamp, target: card, clientX: 40, clientY: 80, button: 0,
        stopImmediatePropagation() { blocked = true },
        preventDefault() {},
      })
    }
    emit('pointerdown', 100)
    if (runHoldTimer) {
      const hold = [...timers.values()].find(timer => timer.delay === P.realm.tipHold)
      assert.ok(hold)
      hold.fire()
    }
    emit('pointerup', 100 + duration)
    emit('click', 100 + duration)
    return blocked
  } finally {
    globals.window = oldWindow
    globals.document = oldDocument
  }
}

it('allows a short touch even when the hold timer runs before the release handler', () => {
  assert.equal(touchIsBlocked(39, true), false)
})
it('blocks a long touch even when the release handler runs before the hold timer', () => {
  assert.equal(touchIsBlocked(P.realm.tipHold + 40, false), true)
})
it('keeps ordinary short and long touches distinct', () => {
  assert.equal(touchIsBlocked(39, false), false)
  assert.equal(touchIsBlocked(P.realm.tipHold + 40, true), true)
})
