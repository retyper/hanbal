import { P } from '../tune/params.ts'

export type ImpactKind = 'hit' | 'block' | 'parry' | 'miss'
export type ImpactTrail = 'swing' | 'thrust' | 'none'
interface Point { x: number; y: number }
type ImpactCanvas = Pick<CanvasRenderingContext2D, 'save' | 'restore' | 'globalAlpha' | 'fillRect' | 'fillStyle'>

export interface DuelImpact {
  kind: ImpactKind
  trail: ImpactTrail
  point: Point
  aim: Point
  started: number
}

export function duelImpact(kind: ImpactKind, trail: ImpactTrail, from: Point, point: Point, started: number): DuelImpact {
  const dx = point.x - from.x, dy = point.y - from.y
  const length = Math.hypot(dx, dy)
  const aim = length ? { x: dx / length, y: dy / length } : { x: 1, y: 0 }
  return { kind, trail, point, aim, started }
}

// Transparencies are spaces. The three ink values are the stepped edge, the colored rim, and the hot center.
const FLASH = {
  hit: [
    '      1      ',
    '  2   1      ',
    '   21 12   2 ',
    '    112122   ',
    '   123332    ',
    '1122333332111',
    '   233321    ',
    '   1212112   ',
    '  2  22  12  ',
    '     1       ',
    '    2        ',
  ],
  block: [
    '     21      ',
    '   1211      ',
    '  2112  1    ',
    ' 1112 122    ',
    ' 112 1231    ',
    ' 112123311   ',
    ' 112 1231    ',
    ' 1112 122    ',
    '  2112  1    ',
    '   1211      ',
    '     21      ',
  ],
  parry: [
    '       2       ',
    '       1       ',
    '  2    1    2  ',
    '   2   2   2   ',
    '    2  3  2    ',
    '     22322     ',
    '    2333332    ',
    '211233333332112',
    '    2333332    ',
    '     22322     ',
    '    2  3  2    ',
    '   2   2   2   ',
    '  2    1    2  ',
    '       1       ',
    '       2       ',
  ],
} as const

const COLORS = {
  hit: { shadow: '#593244', edge: '#c96547', rim: '#ffc780', core: '#ffedd3' },
  block: { shadow: '#243b4f', edge: '#5a99b8', rim: '#a9e5fa', core: '#eefaff' },
  parry: { shadow: '#354053', edge: '#f4ac60', rim: '#ffe3a6', core: '#efffff' },
  miss: { shadow: '#605748', edge: '#9f9275', rim: '#e3d6af', core: '#e3d6af' },
} as const

/** Paint one short, local sprite in CSS pixels. False means it can be removed from the draw list. */
export function drawDuelImpact(ctx: ImpactCanvas, effect: DuelImpact, now: number, height: number, reduced: boolean): boolean {
  const tune = P.duel.impact
  const { kind, point, aim, trail } = effect
  const age = now - effect.started
  const lifetime = tune.life[kind]
  if (age < 0 || age >= lifetime || (reduced && kind === 'miss')) return false
  const pixel = Math.max(tune.minPixel, Math.round(height / tune.pixelHeight))
  const progress = age / lifetime
  const colors = COLORS[kind]
  const dot = (x: number, y: number, width = 1, rows = 1) => {
    ctx.fillRect(Math.round(point.x + x * pixel), Math.round(point.y + y * pixel), width * pixel, rows * pixel)
  }
  const directed = (along: number, across: number, width = 1, rows = 1) => {
    dot(aim.x * along - aim.y * across, aim.y * along + aim.x * across, width, rows)
  }

  ctx.save()
  if (!reduced && trail !== 'none') {
    // Fade from the leading edge backwards. The thin stepped line keeps the character silhouettes visible.
    const arc = trail === 'swing'
    ctx.globalAlpha = (1 - progress) * (kind === 'miss' ? .52 : .68)
    for (let i = 0; i <= tune.trailDots; i++) {
      const u = i / tune.trailDots
      const along = -tune.trailSpan * (1 - u)
      const across = arc ? -Math.sin(u * Math.PI * .72) * (1 - u) * tune.trailBend : (1 - u) * 1.5
      ctx.fillStyle = colors.shadow
      directed(along, across + .7, 2)
      ctx.fillStyle = i < tune.trailDots / 2 ? colors.edge : colors.rim
      directed(along, across, 2)
    }
  }

  if (kind !== 'miss') {
    const flash = FLASH[kind]
    const fade = Math.max(0, 1 - age / tune.flash[kind])
    if (fade > 0) {
      ctx.globalAlpha = Math.min(1, fade * 1.65) * (reduced ? .72 : 1)
      const flip = kind === 'block' && aim.x < 0 ? -1 : 1
      const cy = (flash.length - 1) / 2
      for (let row = 0; row < flash.length; row++) {
        const line = flash[row]!
        const cx = (line.length - 1) / 2
        for (let col = 0; col < line.length; col++) {
          const ink = line[col]
          if (ink === ' ') continue
          ctx.fillStyle = ink === '3' ? colors.core : ink === '2' ? colors.rim : colors.edge
          dot((col - cx) * flip, row - cy)
        }
      }
    }
    if (!reduced) {
      // The core goes dark while a few two-tone shards peel away in the direction of the strike.
      const travel = progress * (kind === 'parry' ? 11 : 8)
      ctx.globalAlpha = (1 - progress) * .85
      for (let i = 0; i < tune.shards[kind]; i++) {
        const side = i % 2 ? -1 : 1
        const along = kind === 'block' ? -3 - travel * (1 + i % 3) * .6 : (i % 3 - 1) * (4 + travel)
        const across = side * (4 + travel * (1 + (i % 3) * .29))
        ctx.fillStyle = colors.edge
        directed(along, across + .8, i % 3 ? 1 : 2)
        ctx.fillStyle = colors.rim
        directed(along + 1, across, 1)
      }
    }
  }
  ctx.restore()
  return true
}

