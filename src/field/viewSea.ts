import { P } from '../tune/params.ts'
import { inView, type fieldView } from './viewCamera.ts'
import { heroStrip, battleBanner, combatImage, propImg, stripFor, sheetOf, ATTACK0, ATTACK_N, STAND0, type Art } from './viewArt.ts'
import { sideColors } from './viewLivery.ts'
import { groundOverlap } from './viewGroundPeriod.ts'
import { joinEdge } from './viewGroundRestore.ts'
import { fieldFacing, type VModel } from './viewRead.ts'

type View = ReturnType<typeof fieldView>
type Deck = { id: number; x: number; y: number; dir: number; side: 0 | 1; size: number; crew: number; bow: boolean; moving: boolean; aim: number; hero?: string; stun?: boolean; selected: boolean }
export const seaHullWidth = (group: string): number => P.field.cellPx * (group === 'hero' ? 6.3 : group === 'horse' ? 4.3 : group === 'bows' ? 4.8 : 5.4)
function hullTilt(dir: number): number {
  const [u, v] = fieldFacing(dir)
  return Math.atan2(v * .57, Math.abs(u) || 1) * (u > 0 ? 1 : -1)
}

/** Hit the painted hull and its crew with a small margin in screen pixels. */
export function seaHullHit(dx: number, dy: number, group: string, dir: number, zoom: number): boolean {
  const width = seaHullWidth(group) * zoom
  const tilt = hullTilt(dir), cos = Math.cos(tilt), sin = Math.sin(tilt)
  const along = dx * cos + dy * sin, across = -dx * sin + dy * cos
  return Math.abs(along) <= width / 2 + 6 && across >= -width * .32 - 6 && across <= width * .18 + 6
}

const waterPatterns = new WeakMap<CanvasRenderingContext2D, { pattern: CanvasPattern; width: number }>()

function water(ctx: CanvasRenderingContext2D, art: Art, view: View, time: number): void {
  const {left, top, right, bottom} = view
  ctx.fillStyle = '#173e50'
  ctx.fillRect(left, top, right - left, bottom - top)
  let tile = waterPatterns.get(ctx)
  if (!tile) {
    const image = combatImage(art, 'map-world/sea-filler.webp')
    if (image) {
      const material = document.createElement('canvas')
      material.width = image.naturalWidth
      material.height = image.naturalHeight
      const g = material.getContext('2d', { willReadFrequently: true })
      if (g) {
        g.drawImage(image, 0, 0)
        const pixels = g.getImageData(0, 0, material.width, material.height)
        joinEdge(pixels, true, groundOverlap)
        joinEdge(pixels, false, groundOverlap)
        const repeat = document.createElement('canvas')
        repeat.width = material.width - groundOverlap
        repeat.height = material.height - groundOverlap
        repeat.getContext('2d')?.putImageData(pixels, 0, 0)
        const pattern = ctx.createPattern(repeat, 'repeat')
        if (pattern) { tile = {pattern, width:repeat.width}; waterPatterns.set(ctx, tile) }
      }
    }
  }
  if (tile) {
    const offset = Math.floor(time / 240) % tile.width
    tile.pattern.setTransform(new DOMMatrix().translate(offset, 0))
    ctx.fillStyle = tile.pattern
    ctx.fillRect(left, top, right - left, bottom - top)
  }
}

function drawVessel(ctx: CanvasRenderingContext2D, art: Art, d: Deck, time: number, zoom: number, pick: string | null): void {
  const hull = propImg(art, 'boat-long')
  const flag = battleBanner(art, d.side)
  const w = d.size, h = w * .34
  const [du, dv] = fieldFacing(d.dir)
  const direction = Math.atan2(dv, du)
  const flip = du > 0
  const incline = hullTilt(d.dir)
  const bob = Math.sin(time / 470 + d.id * .9) * w * .016
  ctx.save()
  ctx.translate(d.x, d.y + bob)
  if (d.moving) {
    ctx.save()
    ctx.rotate(direction)
    ctx.strokeStyle = 'rgba(214,246,243,.36)'
    ctx.lineWidth = Math.max(1 / zoom, w * .027)
    ctx.beginPath()
    for (const sign of [-1, 1]) {
      ctx.moveTo(-w * .25, sign * h * .16)
      ctx.quadraticCurveTo(-w * .43, sign * h * .26, -w * .79, sign * h * .62)
    }
    ctx.stroke()
    ctx.restore()
  }
  ctx.save()
  ctx.rotate(incline)
  if (d.selected) {
    ctx.strokeStyle = '#9de6ed'; ctx.lineWidth = 2 / zoom
    ctx.beginPath(); ctx.ellipse(0, h * .09, w * .55, h * .62, 0, 0, Math.PI * 2); ctx.stroke()
  }
  if (hull) {
    ctx.save(); if (flip) ctx.scale(-1, 1)
    ctx.drawImage(hull, -w / 2, -h * .60, w, h)
    ctx.restore()
  }
  ctx.restore()
  if (flag) {
    const fw = Math.max(w * .21, 13 / zoom)
    ctx.drawImage(flag, -fw * .55, -h * .91, fw, fw * flag.naturalHeight / flag.naturalWidth)
  }
  const sprite = d.hero ? heroStrip(art, d.hero, pick) : stripFor(art, d.bow ? 'bows' : 'front', d.bow ? 'bow' : 'spear')
  if (hull && sprite) {
    const size = h * (d.hero ? .96 : .69)
    const sw = size * sprite.cw / sprite.ch
    for (let i = 0; i < d.crew; i++) {
      const x = (i - (d.crew - 1) / 2) * w * .15
      const y = Math.sin(incline) * x - h * .08
      const frame = d.aim !== -1 && !d.stun ? ATTACK0 + Math.floor(time / 100 + i) % ATTACK_N : STAND0
      ctx.save()
      ctx.translate(x, y); if (!flip) ctx.scale(-1, 1)
      ctx.drawImage(sheetOf(sprite, d.hero ? -1 : d.side, false), frame % sprite.cols * sprite.cw, Math.floor(frame / sprite.cols) * sprite.ch,
        sprite.cw, sprite.ch, -sw / 2, -sprite.feet * size / sprite.ch, sw, size)
      ctx.restore()
    }
  }
  ctx.restore()
}

/** Existing squads and heroes stay authoritative for positions, targeting and replay. */
export function drawSea(ctx: CanvasRenderingContext2D, art: Art, view: View, cur: VModel, prev: VModel | null,
  alpha: number, time: number, zoom: number, selected: ReadonlySet<number>, heroSelected: boolean, pick: string | null, groundMarks?: () => void): number {
  water(ctx, art, view, time)
  groundMarks?.()
  const scale = P.field.cellPx / P.field.unit, cell = P.field.cellPx
  const decks: Deck[] = []
  for (const q of cur.squads) {
    if (q.men <= 0) continue
    const before = prev?.squads[q.id]
    const x = (before ? before.u + (q.u - before.u) * alpha : q.u) * scale
    const y = (before ? before.v + (q.v - before.v) * alpha : q.v) * scale
    const size = seaHullWidth(q.grp)
    if (!inView(view, x, y, size)) continue
    decks.push({id:q.id, x, y, dir:q.face, side:q.side, size, crew:Math.min(3, q.men), bow:q.grp === 'bows',
      moving:before !== undefined && (before.u !== q.u || before.v !== q.v), aim:cur.end === null ? q.aim : -1, selected:selected.has(q.id)})
  }
  for (const h of cur.heroes) {
    const before = prev?.heroes.find(p => p.side === h.side)
    const x = (before ? before.u + (h.u - before.u) * alpha : h.u) * scale
    const y = (before ? before.v + (h.v - before.v) * alpha : h.v) * scale
    const size = seaHullWidth('hero')
    if (!inView(view, x, y, size)) continue
    decks.push({id:-1-h.side, x, y, dir:h.face, side:h.side, size, crew:1, bow:false,
      moving:before !== undefined && (before.u !== h.u || before.v !== h.v), aim:cur.end === null ? h.atk : -1, hero:h.id, stun:h.stun > 0,
      selected:h.side === 0 && heroSelected})
  }
  decks.sort((a, b) => a.y - b.y)
  for (const deck of decks) drawVessel(ctx, art, deck, time, zoom, pick)
  for (const deck of decks) {
    if (!deck.bow || deck.aim < 0) continue
    const target = cur.squads[deck.aim]
    if (!target || target.men <= 0) continue
    const t = ((time + deck.id * 93) % 760) / 570
    if (t > 1) continue
    const dx = target.u * scale - deck.x, dy = target.v * scale - deck.y
    const step = .08
    ctx.beginPath()
    ctx.moveTo(deck.x + dx * (t-step), deck.y + dy * (t-step) - cell * .9)
    ctx.lineTo(deck.x + dx * t, deck.y + dy * t - cell * .9)
    ctx.strokeStyle = sideColors[deck.side]
    ctx.lineWidth = 2 / zoom
    ctx.stroke()
  }
  return decks.length
}
