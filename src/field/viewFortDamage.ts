import { t } from '../i18n/index.ts'
import { P } from '../tune/params.ts'
import type { VModel, VPiece } from './viewRead.ts'

interface Mark {
  hp: number
  lastHit: number
  burst: number
  contactV: number
  direction: number
}

const marks = new Map<number, Mark>()
const striking = new Map<number, number>()
const impactMs = 290
const collapseMs = 1250

export function resetFortDamage(): void {
  marks.clear()
  striking.clear()
}

/** Maps only attackers in melee reach of a segment that actually lost HP this tick. */
export function noteFortDamage(m: VModel, now: number): void {
  striking.clear()
  const unit = P.field.unit
  const owner = m.paintedFort?.side ?? m.objective?.side
  for (const p of m.pieces) {
    if (p.kind === 'moat') continue
    let mark = marks.get(p.id)
    if (!mark) {
      mark = { hp: p.hp, lastHit: -Infinity, burst: -Infinity, contactV: (p.v0 + p.v1) / 2, direction: 1 }
      marks.set(p.id, mark)
    }
    const old = mark.hp
    mark.hp = p.hp
    if (old <= p.hp) continue
    mark.lastHit = now
    if (p.hp === 0 || now - mark.burst >= impactMs) mark.burst = now
    if (owner == null) continue
    let nearest = Infinity
    for (const q of m.squads) {
      if (q.side === owner || q.grp === 'bows' || q.men <= 0 || q.flee) continue
      const u = q.u / unit, v = q.v / unit
      const nearU = Math.max(p.u0, Math.min(u, p.u1 - 1 / unit))
      const nearV = Math.max(p.v0, Math.min(v, p.v1 - 1 / unit))
      const d2 = (u - nearU) ** 2 + (v - nearV) ** 2
      if (d2 > P.field.meleeRangeCells ** 2) continue
      const direction = u < (p.u0 + p.u1) / 2 ? 1 : -1
      if (p.hp > 0) striking.set(q.id, direction)
      if (d2 < nearest) {
        nearest = d2
        mark.contactV = nearV
        mark.direction = direction
      }
    }
  }
}

export const wallStrikeDirection = (id: number): number => striking.get(id) ?? 0

function splinters(g: CanvasRenderingContext2D, p: VPiece, mark: Mark, now: number, zoom: number): void {
  const broken = p.hp === 0
  const age = (now - mark.burst) / (broken ? collapseMs : impactMs)
  if (age < 0 || age >= 1) return
  const cell = P.field.cellPx, x = (p.u0 + p.u1) * cell / 2
  const count = broken ? 13 : 4
  g.save()
  g.globalAlpha = 1 - age * age
  for (let i = 0; i < count; i++) {
    const phase = ((i * 31 + p.id * 17) % 101) / 101
    const side = (i % 3 === 0 ? 1 : -1) * mark.direction
    const originV = broken ? p.v0 + (p.v1 - p.v0) * (i + .5) / count : mark.contactV
    const dx = side * cell * (.35 + phase) * age * (broken ? 2.5 : .8)
    const dy = cell * (age * age * 2 - (.9 + phase) * age) * (broken ? 1.3 : .55)
    const length = Math.max(2 / zoom, cell * (broken ? .46 : .21)) * (1 - .4 * age)
    g.lineWidth = Math.max(1 / zoom, cell * (broken ? .13 : .055))
    g.strokeStyle = i % 3 === 0 ? '#553422' : i % 3 === 1 ? '#d59c61' : '#f7dc9e'
    g.beginPath()
    g.moveTo(x + dx, (originV - .4) * cell + dy)
    g.lineTo(x + dx + side * length * Math.cos(phase * 5 + age * 4), (originV - .4) * cell + dy + length * Math.sin(phase * 5 + age * 4))
    g.stroke()
  }
  g.restore()
}

/** Paint last, in world coordinates but with screen-sized gauges. */
export function drawFortDamage(g: CanvasRenderingContext2D, m: VModel, now: number, zoom: number): void {
  const cell = P.field.cellPx
  g.save()
  for (const p of m.pieces) {
    const moat = p.kind === 'moat'
    const mark = marks.get(p.id)
    const recent = mark !== undefined && now - mark.lastHit < 380
    const x = (p.u0 + p.u1) * cell / 2
    const y = (p.v0 + (p.v1 - p.v0) * (moat ? .68 : .28)) * cell
    if (mark) splinters(g, p, mark, now, zoom)
    if (!p.hp) {
      if (!moat && mark && now - mark.burst < collapseMs) {
        g.save()
        g.globalAlpha = Math.min(1, (collapseMs - (now - mark.burst)) / 320)
        g.textAlign = 'center'
        g.font = `bold ${13 / zoom}px sans-serif`
        g.lineWidth = 3 / zoom; g.strokeStyle = '#362214'; g.fillStyle = '#ffe6aa'
        const label = t('war.cmdName.punch')
        g.strokeText(label, x, y); g.fillText(label, x, y)
        g.restore()
      }
      continue
    }
    if (moat && p.hp === p.maxHp) continue
    const fraction = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)))
    const width = (moat ? 24 : p.kind === 'gate' ? 74 : 34) / zoom
    const height = (recent || p.kind === 'gate' ? 5 : 3) / zoom
    const left = x - width / 2, top = y - height / 2
    // 숫자는 성문에 늘 · 목책은 깎이는 중이거나 깎인 칸에만 — 목책을 치는데 「성문 16/16」만 보여 안 깎이는 줄 알았다 (형 12-25)
    if (p.kind === 'gate' || (!moat && (recent || fraction < 1))) {
      g.textAlign = 'center'
      g.font = `bold ${12/zoom}px sans-serif`
      g.lineWidth = 3 / zoom
      g.strokeStyle = '#21190e'
      g.fillStyle = '#fff0c7'
      const label = `${t(p.kind === 'gate' ? 'field.gate.hp' : 'war.terrchips.10')} ${p.hp}/${p.maxHp}`
      g.strokeText(label, x, top - 4/zoom)
      g.fillText(label, x, top - 4/zoom)
    }
    g.globalAlpha = recent ? 1 : fraction < 1 ? .87 : .58
    g.fillStyle = '#271e17'; g.fillRect(left - 1 / zoom, top - 1 / zoom, width + 2 / zoom, height + 2 / zoom)
    g.fillStyle = moat ? '#d4ab67' : recent && now - mark!.burst < 100 ? '#fff1bc' : fraction < .3 ? '#eb7e55' : '#ddc591'
    g.fillRect(left, top, width * (moat ? 1 - fraction : fraction), height)
    g.globalAlpha = 1
  }
  g.restore()
}
