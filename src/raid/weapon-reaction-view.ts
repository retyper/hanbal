import { DAGGER_CUTS, type WeaponImpact } from './weapon-reaction.ts'

const TAU = Math.PI * 2
const RING_COLOR = '#ffdc76'
const PALE = '#fff3d5'

function stroke(ctx: CanvasRenderingContext2D, color: string, width: number) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function slash(ctx: CanvasRenderingContext2D, span: number, curve: number, width: number, color: string) {
  ctx.beginPath()
  ctx.moveTo(-span, curve * .5)
  ctx.quadraticCurveTo(-span * .15, -curve, span, -curve * .32)
  stroke(ctx, color, width)
  ctx.beginPath()
  ctx.moveTo(-span * .67, curve * .28)
  ctx.quadraticCurveTo(-span * .08, -curve * .84, span * .8, -curve * .36)
  stroke(ctx, '#fff8e9', Math.max(1, width * .31))
}

function outwardChips(ctx: CanvasRenderingContext2D, radius: number, age: number, color: string) {
  ctx.fillStyle = color
  const scale = 1 - age * .65
  for (let i = 0; i < 5; i++) {
    const angle = Math.PI + i * .79
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius * .54 - age * 3
    const size = (i % 3 + 2) * scale
    ctx.fillRect(x, y, size, size + 1)
  }
}

export function drawWeaponContact(ctx: CanvasRenderingContext2D, impact: WeaponImpact, elapsed: number): boolean {
  const lifetime = impact.weapon === 'bow' || impact.weapon === 'dagger' ? .12 : impact.weapon === 'whip' ? .15 : .21
  if (elapsed >= lifetime) return false
  const age = Math.max(0, elapsed) / lifetime
  const fade = (1 - age) ** 1.5
  const radius = 8 + age * 22
  const ground = impact.weapon === 'axe' || impact.weapon === 'sling'
  ctx.save()
  ctx.translate(impact.x, impact.y - (ground ? 4 : 22))
  ctx.globalAlpha *= fade
  ctx.lineCap = 'round'
  if (impact.weapon === 'axe') {
    ctx.beginPath()
    ctx.ellipse(0, 0, radius * 1.35, radius * .38, 0, 0, TAU)
    stroke(ctx, '#f7c877', 3 - age * 1.8)
    ctx.beginPath()
    ctx.moveTo(0, 1)
    ctx.lineTo(-7, -7)
    ctx.lineTo(-17, -6)
    ctx.moveTo(0, 1)
    ctx.lineTo(9, 5)
    ctx.lineTo(19, 3)
    stroke(ctx, '#ffe4a0', 2)
    outwardChips(ctx, radius, age, '#e1a55e')
  } else if (impact.weapon === 'sling') {
    ctx.beginPath()
    ctx.ellipse(0, 0, radius, radius * .36, 0, 0, TAU)
    stroke(ctx, '#c6b291', 2.6 - age * 1.5)
    outwardChips(ctx, radius * 1.04, age, '#e0c098')
  } else if (impact.weapon === 'bell') {
    for (let i = 0; i < 2; i++) {
      const r = radius * (1 - i * .35)
      ctx.beginPath()
      ctx.ellipse(0, 0, r, r * .69, 0, 0, TAU)
      stroke(ctx, i === 0 ? RING_COLOR : '#fff3be', 2.4 - age * 1.3)
    }
    ctx.fillStyle = '#fff1ae'
    ctx.fillRect(-1.5, -1.5, 3, 3)
  } else {
    ctx.rotate(impact.angle)
    if (impact.weapon === 'sword') {
      slash(ctx, 15 + age * 15, 12, 6 - age * 3, '#a9e0f3')
    } else if (impact.weapon === 'dagger') {
      const turn = DAGGER_CUTS[impact.beat ?? 0] ?? DAGGER_CUTS[0]
      ctx.rotate(turn)
      slash(ctx, 9 + age * 9, 5, 3.8 - age * 2, '#cea5ff')
      if (impact.beat === 4) {
        ctx.rotate(-turn - .72)
        slash(ctx, 10 + age * 8, 4, 2.5, '#b285ff')
      }
    } else if (impact.weapon === 'bow') {
      const width = 6 + age * 17
      ctx.fillStyle = PALE
      ctx.beginPath()
      ctx.moveTo(width, 0)
      ctx.lineTo(1, -3.7)
      ctx.lineTo(-width, 0)
      ctx.lineTo(1, 3.7)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(-2, -6 - age * 8)
      ctx.lineTo(1, 6 + age * 8)
      stroke(ctx, '#b5dfeb', 1.6)
    } else {
      if (impact.beat !== undefined) ctx.rotate(impact.beat % 2 ? -.26 : .26)
      ctx.beginPath()
      ctx.moveTo(-11, 6)
      ctx.quadraticCurveTo(5, -11, 10 + age * 12, 0)
      stroke(ctx, '#ffb76d', 3.3 - age * 1.7)
      ctx.beginPath()
      ctx.moveTo(0, -4)
      ctx.lineTo(-4, -9)
      ctx.moveTo(6, 0)
      ctx.lineTo(12, -5)
      stroke(ctx, PALE, 1.6)
    }
  }
  ctx.restore()
  return true
}
