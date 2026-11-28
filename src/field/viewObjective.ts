import { t } from '../i18n/index.ts'
import { P } from '../tune/params.ts'
import type { VModel } from './viewRead.ts'

type Site = NonNullable<VModel['objective']>
const gold = '#ffdc88'

function ink(site: Site): string {
  if (site.status === 'contested') return '#ffa375'
  if (site.status === 'taking') return site.side === 0 ? '#ff8274' : '#8de7c7'
  return gold
}

/** The pennant has the same silhouette on the field and on the tactical map. */
export function siteFlag(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  ctx.save()
  ctx.translate(x,y); ctx.scale(size,size)
  ctx.lineJoin = 'round'; ctx.lineWidth = .21; ctx.strokeStyle = '#251e17'; ctx.fillStyle = color
  ctx.beginPath(); ctx.moveTo(-.4,.75); ctx.lineTo(-.4,-.78); ctx.lineTo(.65,-.61)
  ctx.lineTo(.37,-.23); ctx.lineTo(.62,-.05); ctx.lineTo(-.23,-.15); ctx.lineTo(-.23,.75)
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.restore()
}

export function drawSiteGround(ctx: CanvasRenderingContext2D, site: Site, zoom: number): void {
  const cell = P.field.cellPx, x = site.u*cell, y = site.v*cell, r = P.field.captureCells*cell
  ctx.save()
  ctx.lineWidth = 4/zoom; ctx.strokeStyle = '#23201ba8'
  ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.stroke()
  ctx.lineWidth = 1.8/zoom; ctx.strokeStyle = ink(site); ctx.stroke()
  if (site.progress > 0) {
    ctx.lineWidth = 5/zoom; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(x,y,r,-Math.PI/2,2*Math.PI*site.progress-Math.PI/2); ctx.stroke()
  }
  ctx.restore()
}

export function drawSiteName(ctx: CanvasRenderingContext2D, site: Site, zoom: number): void {
  const x = site.u*P.field.cellPx, y = (site.v-P.field.captureCells)*P.field.cellPx
  ctx.save(); ctx.translate(x,y); ctx.scale(1/zoom,1/zoom)
  const name = t('field.site.name')
  ctx.font = 'bold 13px system-ui,sans-serif'
  const width = ctx.measureText(name).width+28
  ctx.fillStyle = '#171913ed'; ctx.fillRect(-width/2,-21,width,21)
  siteFlag(ctx,-width/2+10,-11,8,ink(site))
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = ink(site)
  ctx.fillText(name,-width/2+21,-11)
  ctx.restore()
}

/** Show the trails through the actual breaks in the wall on an intercepted night raid. */
export function drawRaidPasses(ctx: CanvasRenderingContext2D, m: VModel, zoom: number): void {
  if (!m.raid || m.raid.success) return
  const fort = m.paintedFort ?? m.seasonalFort
  if (!fort?.sidePasses) return
  const cell = P.field.cellPx, x = (fort.wall+.5)*cell
  ctx.save()
  for (const [a,b] of fort.sidePasses) {
    const y = (a+b)*cell/2, bend = (a<m.mapW/2 ? 1 : -1)*cell
    ctx.beginPath(); ctx.moveTo(x-7*cell,y+bend); ctx.bezierCurveTo(x-3*cell,y,x+2*cell,y,x+6*cell,y+bend)
    ctx.lineWidth = Math.min((b-a)*cell*.52,cell*1.5); ctx.strokeStyle = '#d3bb8159'; ctx.stroke()
    ctx.font = `bold ${11/zoom}px system-ui,sans-serif`; ctx.textAlign = 'center'
    ctx.strokeStyle = '#242016'; ctx.lineWidth = 3/zoom; ctx.fillStyle = '#ebd6a5'
    const label = t('field.site.pass')
    ctx.strokeText(label,x,y-6/zoom); ctx.fillText(label,x,y-6/zoom)
  }
  ctx.restore()
}

/** Nearby quarters share one sleep mark at tactical zoom. Each mark disappears as its squads wake. */
export function drawRestingGuards(ctx: CanvasRenderingContext2D, m: VModel, zoom: number): void {
  if (!m.raid?.success) return
  const scale = P.field.cellPx / P.field.unit
  const placed: Array<{x:number; y:number}> = []
  ctx.save()
  ctx.font = `bold ${14/zoom}px system-ui,sans-serif`
  ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3/zoom
  ctx.strokeStyle = '#15202c'; ctx.fillStyle = '#cee5f1'
  for (const q of m.squads) {
    if (!q.sleeping || q.men <= 0 || q.side !== m.raid.defender) continue
    const x = q.u*scale, y = q.v*scale-P.field.soldierCells*P.field.cellPx
    if (placed.some(p => Math.abs(p.x-x)*zoom < 46 && Math.abs(p.y-y)*zoom < 27)) continue
    placed.push({x,y})
    ctx.strokeText('zZ',x,y); ctx.fillText('zZ',x,y)
  }
  ctx.restore()
}
