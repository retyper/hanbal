import assert from 'node:assert/strict'
import { test } from 'node:test'
import { drawDuelImpact, duelImpact, type ImpactKind } from '../src/duel/impact-effects.ts'

interface Rect { x: number; y: number; w: number; h: number; color: string; alpha: number }

function canvas() {
  const rects: Rect[] = []
  let saved = 1
  return {
    rects,
    globalAlpha: 1,
    fillStyle: '',
    save() { saved = this.globalAlpha },
    restore() { this.globalAlpha = saved },
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ x, y, w, h, color: this.fillStyle, alpha: this.globalAlpha })
    },
  }
}

const from = { x: 104, y: 220 }, point = { x: 164.4, y: 205.2 }, start = 500
const flashes = { hit: '#ffedd3', block: '#eefaff', parry: '#efffff' } as const

test('hit, block and parry use distinct, compact stamps anchored on the contact', () => {
  for (const kind of Object.keys(flashes) as Array<keyof typeof flashes>) {
    const ctx = canvas()
    const effect = duelImpact(kind, 'none', from, point, start)
    assert.equal(drawDuelImpact(ctx, effect, start, 390, false), true)
    const core = ctx.rects.filter(rect => rect.color === flashes[kind])
    assert.ok(core.length > 3, kind)
    assert.ok(core.some(rect => Math.hypot(rect.x - point.x, rect.y - point.y) < 1))
    assert.ok(core.every(rect => rect.w === 2 && rect.h === 2 && rect.alpha === 1))
    assert.ok(ctx.rects.every(rect => Number.isInteger(rect.x) && Number.isInteger(rect.y)))
  }
})

test('miss paints a directional, dim trail without a contact stamp', () => {
  const ctx = canvas()
  const effect = duelImpact('miss', 'thrust', { x: 56, y: 100 }, { x: 128, y: 100 }, start)
  assert.equal(drawDuelImpact(ctx, effect, start, 390, false), true)
  assert.ok(ctx.rects.some(rect => rect.x < 100))
  assert.ok(ctx.rects.every(rect => rect.x <= 128 && rect.alpha < .6))
  assert.ok(ctx.rects.every(rect => !Object.values(flashes).some(color => color === rect.color)))
})

test('the impact frame fades before its short afterimage is removed', () => {
  const effect = duelImpact('hit', 'swing', from, point, start)
  const ctx = canvas()
  assert.equal(drawDuelImpact(ctx, effect, start + 100, 390, false), true)
  assert.ok(ctx.rects.length > 0)
  assert.ok(ctx.rects.every(rect => rect.color !== flashes.hit && rect.alpha < .5))
  ctx.rects.length = 0
  assert.equal(drawDuelImpact(ctx, effect, start + 230, 390, false), false)
  assert.deepEqual(ctx.rects, [])
})

test('reduced motion leaves only a subdued contact mark', () => {
  for (const kind of ['hit', 'block', 'parry', 'miss'] satisfies ImpactKind[]) {
    const ctx = canvas()
    const effect = duelImpact(kind, 'swing', from, point, start)
    drawDuelImpact(ctx, effect, start, 390, true)
    if (kind === 'miss') assert.equal(ctx.rects.length, 0)
    else {
      assert.ok(ctx.rects.some(rect => rect.color === flashes[kind]))
      assert.ok(ctx.rects.every(rect => rect.alpha <= .72 && Math.abs(rect.x - point.x) <= 15))
    }
    assert.equal(ctx.globalAlpha, 1)
  }
})

