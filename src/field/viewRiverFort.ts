import { drawEarthenBank } from './viewRampartSoil.ts'
import { drawOuterGround } from './viewGateRoad.ts'
import { moatRoute } from './viewMoatRoute.ts'
import { drawFordBeds, fordMouths } from './viewFord.ts'
import { paintTrail } from './viewTrail.ts'
import { groundOverlap } from './viewGroundPeriod.ts'
import { groundMaterial } from './viewGroundMaterial.ts'
import { P } from '../tune/params.ts'
import { riverFortImage, type Art } from './viewArt.ts'
import type { VModel } from './viewRead.ts'

type Bounds = { left: number; right: number; top: number; bottom: number }
type GroundSurface = ReturnType<typeof groundMaterial>
type RiverSlice = { left: number; right: number; height: number }
const apron = 16
const verticalApron = 32
type TrailStamps = Array<{ image: HTMLCanvasElement; x: number; y: number }>
// 판 그림 복사(snapshot)는 틀마다 fort 를 새로 만든다 — 물건을 열쇠로 쓰면 틀마다 길을 화소로 새로 구워 바닷가 판이 5fps 였다 (형 12-15 「바다싸움 렉」) · 내용 글을 열쇠로
const dryTrails = new Map<string, TrailStamps>()
const winterTrails = new Map<string, TrailStamps>()
const trailKey = (f: object, river: object | undefined): string => JSON.stringify([f, river ?? null])
const trailPx = 36

function reliefRuns(m: VModel): [number, number][] {
  const f = m.paintedFort!
  const gaps = [...(f.sidePasses ?? [])]
  const gate = m.pieces.find(p => p.kind === 'gate')
  if (gate) gaps.push([gate.v0, gate.v1])
  const end = f.v1 === m.mapW ? f.v1 + verticalApron : f.v1
  let start = f.v0 === 0 ? -verticalApron : f.v0
  const runs: [number, number][] = []
  for (const [a, b] of gaps.sort((a, b) => a[0] - b[0])) {
    if (start < a) runs.push([start, a])
    start = b
  }
  if (start < end) runs.push([start, end])
  return runs
}

function drawRelief(g: CanvasRenderingContext2D, m: VModel, px: number, earth: HTMLImageElement | null, hill: HTMLImageElement | null): void {
  const f = m.paintedFort
  if (!f) return
  const inward = f.side === 1 ? 1 : -1
  const edge = (f.wall + (inward === 1 ? 1 : 0)) * px
  g.save()
  g.translate(edge, 0)
  g.scale(inward, 1)
  if (hill && f.hill) {
    const deep = (inward === 1 ? m.mapU - f.wall - 1 : f.wall) * px
    const shade = g.createLinearGradient(0, 0, 8 * px, 0)
    shade.addColorStop(0, 'rgba(55,47,28,.18)'); shade.addColorStop(1, 'rgba(70,67,52,.03)')
    const from = f.v0 === 0 ? -verticalApron : f.v0, to = f.v1 === m.mapW ? f.v1 + verticalApron : f.v1
    g.fillStyle = shade; g.fillRect(0, from * px, deep, (to - from) * px)
  }
  for (const [a, b] of reliefRuns(m)) {
    if (earth && f.earth) drawEarthenBank(g, earth, m.season, -px*.45, (P.field.earthCrestCells + .9)*px, a, b, px)
    for (let v = a; v < b; v += 16) {
      const n = Math.min(16, b - v)
      if (hill && f.hill) g.drawImage(hill, 0, 0, hill.naturalWidth, hill.naturalHeight * n / 16, f.earth ? P.field.earthCrestCells * px : 0, v * px, 4 * px, n * px)
    }
  }
  g.restore()
}

// Put both cart tracks through the actual cuts, then turn them toward the corresponding ford.
function drawSideTrails(g: CanvasRenderingContext2D, m: VModel, px: number, trail: HTMLImageElement): void {
  const f = m.paintedFort!, river = m.riverFort
  const outward = f.side === 0 ? 1 : -1
  const smooth = (n: number) => { const t = Math.min(1, Math.max(0, n)); return t * t * (3 - 2 * t) }
  const near = river ? ((outward === 1 ? river.lo : river.hi) - f.wall) * outward : 16
  const far = river ? near + river.hi - river.lo : near
  const end = far + 16, start = -19
  const winter = m.season === 'winter'
  const trailCache = winter ? winterTrails : dryTrails
  const key = trailKey(f, river)
  let cached = trailCache.get(key)
  if (!cached) {
    cached = []
    for (const [index, [a, b]] of (f.sidePasses ?? []).entries()) {
      const center = (a + b) / 2, sign = index === 0 ? 1 : -1
      const ford = river?.fords[index === 0 ? 0 : river.fords.length - 1]
      const mouths = ford && river ? fordMouths(ford, river, f, [a, b]) : null
      const crossing = mouths ? (outward === 1 ? mouths.west : mouths.east) : center + sign * 4
      const bankSlope = (crossing - center) / Math.max(1, near)
      const gateSlope = Math.min(.75, Math.max(-.75, bankSlope))
      const landing = mouths ? (outward === 1 ? mouths.east : mouths.west) : crossing
      const exitSlope = far > near ? (landing - crossing) / (far - near) : bankSlope
      const causeway = f.moat == null ? null : moatRoute(f, f.moat, P.field.moatWidthCells,
        [a, b], near, far, crossing, landing, sign)
      const route = causeway?.route ?? []
      if (!causeway) {
        for (let n = 0; n <= (end - start) * 2; n++) {
          const t = start + n / 2
          let v: number
          if (t < 0) v = center + gateSlope * 8 * Math.expm1(t / 8)
          else if (t < near) {
            // Hermite bend through the opening, still descending diagonally on reaching the bank.
            const u = t / near
            v = center + (crossing - center) * u + near * (gateSlope - bankSlope) * u * (1 - u) ** 2
          } else if (t < far) v = crossing + exitSlope * (t - near)
          else v = landing - exitSlope * 8 * Math.expm1((far - t) / 8)
          route.push({ x: f.wall + t * outward, y: v })
        }
      }
      const x = Math.floor(Math.min(route[0]!.x, route[route.length - 1]!.x)) - 3
      const y = Math.floor(Math.min(...route.map(p => p.y))) - 3
      const image = document.createElement('canvas')
      image.width = Math.ceil((end - start + 6) * trailPx)
      image.height = Math.ceil((Math.max(...route.map(p => p.y)) - y + 3) * trailPx)
      const points = route.map(p => ({ x: (p.x - x) * trailPx, y: (p.y - y) * trailPx }))
      paintTrail(image, trail, points, (causeway?.width ?? (b - a) * .78) * trailPx, localX => {
        const t = (localX / trailPx + x - f.wall) * outward
        const shore = river ? smooth(Math.max(near - t, t - far) / .85) : 1
        return .91 * shore * smooth((t - start) / 5) * smooth((end - t) / 5)
      },winter)
      cached.push({image,x,y})
    }
    if (trailCache.size > 8) trailCache.clear()
    trailCache.set(key,cached)
  }
  for (const stamp of cached) g.drawImage(stamp.image, stamp.x*px, stamp.y*px,
    stamp.image.width*px/trailPx, stamp.image.height*px/trailPx)
}

// A wet ditch has a scooped head and foot only at real openings. Across adjacent
// pieces and the map boundary its central water channel continues in the same phase.
function drawMoat(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, width: number,
  a: number, b: number, cell: number, topEnd: boolean, bottomEnd: boolean, wet: boolean): void {
  const upper = wet ? .35 : 0, lower = wet ? .60 : 1
  const h = image.naturalHeight, w = image.naturalWidth
  const cap = Math.min(2.65, (b - a) / (topEnd && bottomEnd ? 2 : 1))
  const head = wet && topEnd ? cap : 0
  const foot = wet && bottomEnd ? cap : 0
  // Only the curved last few metres form a terminal. Squeezing a third of
  // the entire trench into a unit's length flattened its wet lip into a line.
  if (head) ctx.drawImage(image, 0, 0, w, .17 * h, x, a * cell, width, head * cell)
  if (foot) ctx.drawImage(image, 0, .81 * h, w, .19 * h, x, (b - foot) * cell, width, foot * cell)
  const period = wet ? 4 : 12
  for (let v = a + head; v < b - foot;) {
    const cycle = Math.floor(v / period), phase = v - cycle * period
    const end = Math.min((cycle + 1) * period, b - foot), length = end - v
    const reverse = Math.abs(cycle % 2) === 1
    const source = reverse ? period - phase - length : phase
    ctx.save()
    ctx.translate(x, (reverse ? end : v) * cell)
    ctx.scale(1, reverse ? -1 : 1)
    ctx.drawImage(image, 0, (upper + (lower - upper) * source / period) * h, w,
      (lower - upper) * length / period * h, 0, 0, width, length * cell)
    ctx.restore()
    v = end
  }
}

function drawApron(g: CanvasRenderingContext2D, m: VModel, px: number, wall: HTMLImageElement | null, ditch: HTMLImageElement | null): void {
  const f = m.paintedFort
  if (!f) return
  for (const [start, end] of [[-verticalApron, 0], [m.mapW, m.mapW + verticalApron]] as const) {
    if (end === 0 ? f.v0 !== 0 : f.v1 !== m.mapW) continue
    g.save()
    g.beginPath(); g.rect(-apron * px, start * px, (m.mapU + 2 * apron) * px, (end - start) * px); g.clip()
    if (ditch && f.moat != null) {
      drawMoat(g, ditch, (f.moat - .55) * px, (P.field.moatWidthCells + 1.1) * px,
        start, end, px, false, false, true)
    }
    if (wall) {
      const step = P.field.fortSegmentCells, h = (step + .7) * px, w = h * wall.naturalWidth / wall.naturalHeight
      const origin = end === 0 ? 0 : m.mapW
      for (let v = origin + step * Math.floor((start - origin) / step); v < end; v += step)
        g.drawImage(wall, (f.wall + .5) * px - w / 2, (v + step) * px - h, w, h)
    }
    g.restore()
  }
}

/** Seasonal terrain supplies its own ground and water; the fort keeps its two roads and ramparts. */
export function drawSeasonFort(ctx: CanvasRenderingContext2D, art: Art, m: VModel): void {
  const f = m.seasonalFort
  if (!f) return
  const cp=P.field.cellPx
  const trail=riverFortImage(art,'side-trail')
  const wall=m.pieces.some(p=>p.kind==='stake') ? riverFortImage(art,'wall') : null
  const ditch=f.moat != null ? riverFortImage(art,'moat-bank') : null
  const earth=f.earth ? riverFortImage(art,'earth') : null
  const hill=f.hill ? riverFortImage(art,'hill') : null
  const model={...m,paintedFort:f,...(m.seasonalRiver ? {riverFort:m.seasonalRiver} : {})}
  if (trail) drawSideTrails(ctx,model,cp,trail)
  if (earth || hill) drawRelief(ctx,model,cp,earth,hill)
  drawApron(ctx,model,cp,wall,ditch)
  drawDamagedFort(ctx, art, m, f.moat != null ? riverFortImage(art, 'moat-bank') : null,
    f.moat != null ? riverFortImage(art, 'filled') : null, null, 0)
}

/** Continue the panorama beyond the original frontage without magnifying its road, trees or riverbed. */
function groundStrip(g: CanvasRenderingContext2D, ground: GroundSurface, sx: number, sw: number, x: number, w: number, height: number, mid: number, margin: number, moated: boolean): void {
  const top = mid - height / 2
  const sh=ground.height-groundOverlap, period=height*sh/ground.height
  const first=Math.floor((-margin-top)/period), last=Math.ceil((mid*2+margin-top)/period)
  for (let i = first; i < last; i++) {
    if (i !== 0 && moated) drawOuterGround(g,ground,sx,0,sw,sh,x,top+i*period,w,period)
    else g.drawImage(ground,sx,0,sw,sh,x,top+i*period,w,period)
  }
}

function drawLandscape(g: CanvasRenderingContext2D, m: VModel, ground: GroundSurface): RiverSlice | null {
  const px=P.field.cellPx
  const moated = m.paintedFort?.moat != null
  let slice: RiverSlice | null = null
  const r = m.riverFort
  if (r) {
    // Pan the same continuous panorama to the river in either deployment.
    // Keep crowns, trunks and their shadows together at the same scale on both banks.
    const center = (r.lo + r.hi) / 2
    const artCenter = .496
    const width = Math.max((center + apron) / artCenter, (m.mapU + apron - center) / (1 - artCenter),
      (P.field.mvpMapWidthCells + 2 * apron) * ground.width / ground.height)
    // Register both banks to the real river, then scale each dry bank uniformly.
    // Trees keep their aspect ratio right through the edge of the playable area.
    const sourceX = (u: number) => ground.width * (artCenter + (u - center) / width)
    const left = sourceX(r.lo), right = sourceX(r.hi)
    const period = ground.width - groundOverlap
    const dryWidth = period - (right - left)
    const scale = Math.max(1, (r.lo + apron) * px / dryWidth, (m.mapU + apron - r.hi) * px / dryWidth)
    const height = ground.height * scale, mid = m.mapW * px / 2
    const westEdge = r.lo * px - left * scale
    const eastEdge = r.hi * px + (period - right) * scale
    slice = { left, right, height }
    // Where an outer edge extends beyond the painting, continue with the dry bank across
    // its quilted edge. Both banks keep native texel density and the map has just one river.
    groundStrip(g,ground,0,left,westEdge,left*scale,height,mid,verticalApron*px,moated)
    groundStrip(g,ground,left,right-left,r.lo*px,(r.hi-r.lo)*px,height,mid,verticalApron*px,moated)
    groundStrip(g,ground,right,period-right,r.hi*px,(period-right)*scale,height,mid,verticalApron*px,moated)
    const west = Math.max(0, westEdge + apron*px) / scale
    if (west > 0) groundStrip(g,ground,period-west,west,-apron*px,west*scale,height,mid,verticalApron*px,moated)
    const east = Math.max(0, (m.mapU+apron)*px-eastEdge) / scale
    if (east > 0) groundStrip(g,ground,0,east,eastEdge,east*scale,height,mid,verticalApron*px,moated)
  } else {
    // 한 장(왼쪽 끝 반쪽 천막 줄은 잘라 냄)을 카메라가 갈 수 있는 폭(판 + 좌우 여유)에 같은 비율로 늘려 깐다 — 이음매는 카메라 한계선(어둡게 덮인 판 밖)에만 생긴다.
    // 그 바깥(apron)은 같은 띠를 이어 붙여 채운다 (형 12-03 「천막 잘리고 세계 균열난 것 같다」 · 예전엔 3264px 마다 반복해 판 안 10칸·14칸 자리에 이음매가 났다)
    const cut = Math.min(P.field.meadowCutPx, ground.width / 4), sw = ground.width - groundOverlap - cut
    const margin = P.field.camMarginSideCells * px, span = m.mapU * px + 2 * margin
    const scale = Math.max(1, span / sw), height = ground.height * scale, mid = m.mapW * px / 2
    for (let x = -margin - span; x < (m.mapU + apron) * px; x += span) if (x + span > -apron * px) groundStrip(g,ground,cut,sw,x,span,height,mid,verticalApron*px,moated)
  }
  return slice
}

/** The bed stays in place. Refract narrow bands of its image and advect reflected light downstream. */
function riverSurface(g: CanvasRenderingContext2D, m: VModel, ground: GroundSurface, slice: RiverSlice, flow: HTMLImageElement, gravel: HTMLImageElement, pool: HTMLImageElement, bounds: Bounds, time: number): void {
  const r = m.riverFort
  if (!r) return
  const cp = P.field.cellPx, left = (r.lo + .45) * cp, w = (r.hi - r.lo - .9) * cp
  if (left > bounds.right || left + w < bounds.left) return
  const from = Math.max(-verticalApron * cp, bounds.top), to = Math.min((m.mapW + verticalApron) * cp, bounds.bottom)
  const t = time / 1000
  const syScale=ground.height/slice.height, sxScale=(slice.right-slice.left)/((r.hi-r.lo)*cp)
  const top=(m.mapW*cp-slice.height)/2
  const step = cp / 4
  g.save()
  g.beginPath(); g.rect(left, from, w, to - from); g.clip()
  g.globalAlpha = .86
  for (let y = Math.floor(from / step) * step; y < to; y += step) {
    const v = y / cp
    const shallow = r.fords.some(([a,b]) => v >= a && v < b)
    const bend = Math.sin(v * 1.43 - t * 2.25) + .52 * Math.sin(v * 2.71 - t * 3.6)
    const dx = bend * (shallow ? 1.15 : 2.1), dy = Math.cos(v * .83 - t * 2) * (shallow ? .8 : 1.65)
    // Sample the native riverbed directly. Leave the painted shallows visible under the moving light.
    if (shallow) continue
    const rows=ground.height-groundOverlap
    const row=(y+dy-top)*syScale
    const band=Math.floor(row/rows)
    const sh=step*syScale, sy=Math.max(0,Math.min(rows-sh,row-band*rows))
    const sx = slice.left + (.45*cp + dx)*sxScale
    if (band !== 0 && m.paintedFort?.moat != null) drawOuterGround(g,ground,sx,sy,w*sxScale,sh,left,y,w,step+.2)
    else g.drawImage(ground,sx,sy,w*sxScale,sh,left,y,w,step+.2)
  }
  g.restore()
  drawFordBeds(g, r, m.paintedFort, gravel, pool, cp, from, to)
  g.save()
  g.beginPath(); g.rect(left, from, w, to - from); g.clip()
  const tileH = cp * 9, tileW = flow.naturalWidth / 8, tilePxH = flow.naturalHeight / 4
  const frame = Math.floor(t * 14) % 32
  for (let y = Math.floor(from / tileH) * tileH; y < to; y += tileH) {
    const tileEnd = Math.min(y + tileH, to)
    for (let start = Math.max(from, y); start < tileEnd;) {
      let end = tileEnd, shallow = false
      for (const [a, b] of r.fords) {
        if (a * cp > start) end = Math.min(end, a * cp)
        if (start >= a * cp && start < b * cp) { shallow = true; end = Math.min(end, b * cp) }
      }
      const scale = tilePxH / tileH
      g.globalAlpha = shallow ? .24 : .76
      g.drawImage(flow, frame % 8 * tileW, Math.floor(frame / 8) * tilePxH + (start - y) * scale,
        tileW, (end - start) * scale, left, start, w, end - start)
      start = end
    }
  }
  g.restore()
}

export function drawRiverFort(ctx: CanvasRenderingContext2D, art: Art, m: VModel, bounds: Bounds, time: number): boolean {
  const key = m.paintedFort ?? m.riverFort
  if (!key) return false
  const ground = riverFortImage(art, m.riverFort ? 'river' : 'meadow')
  const pool = m.riverFort ? riverFortImage(art, 'ford-pool') : null
  const gravel = m.riverFort ? riverFortImage(art, 'ford-gravel') : null
  const flow = riverFortImage(art, 'flow')
  const ditch = m.paintedFort?.moat != null ? riverFortImage(art, 'moat-bank') : null
  const fill = m.paintedFort?.moat != null ? riverFortImage(art, 'filled') : null
  const earth = m.paintedFort?.earth ? riverFortImage(art, 'earth') : null
  const hill = m.paintedFort?.hill ? riverFortImage(art, 'hill') : null
  const needsTrails = Boolean(m.paintedFort?.sidePasses?.length)
  const needsWall = needsTrails && m.pieces.some(p => p.kind === 'stake')
  const trail = needsTrails ? riverFortImage(art, 'side-trail') : null
  const wall = needsWall ? riverFortImage(art, 'wall') : null
  if ((needsTrails && !trail) || (needsWall && !wall)) return false
  if (!ground || !flow || (m.riverFort && (!gravel || !pool)) || (m.paintedFort?.moat != null && (!ditch || !fill)) || (m.paintedFort?.earth && !earth) || (m.paintedFort?.hill && !hill)) return false
  const cp=P.field.cellPx, native=groundMaterial(ground)
  ctx.fillStyle = '#403e2e'; ctx.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top)
  const slice=drawLandscape(ctx,m,native)
  if (slice && gravel && pool) riverSurface(ctx, m, native, slice, flow, gravel, pool, bounds, time)
  drawRelief(ctx,m,cp,earth,hill)
  if(trail) drawSideTrails(ctx,m,cp,trail)
  drawApron(ctx,m,cp,wall,ditch)
  drawDamagedFort(ctx, art, m, ditch, fill, flow, time)
  return true
}

function drawDamagedFort(ctx: CanvasRenderingContext2D, art: Art, m: VModel, ditch: HTMLImageElement | null, fill: HTMLImageElement | null, flow: HTMLImageElement | null, time: number): void {
  const cp = P.field.cellPx
  for (const p of m.pieces) {
    if (p.kind !== 'moat' && p.hp <= 0) {
      const debris = riverFortImage(art, 'breach')
      if (debris) {
        const height = (p.v1 - p.v0) * cp, width = height * debris.naturalWidth / debris.naturalHeight
        ctx.drawImage(debris, (p.u0 + p.u1) * cp / 2 - width / 2, p.v0 * cp, width, height)
      }
    }
    if (p.kind !== 'moat' || !ditch || !fill) continue
    const img = p.hp > 0 ? ditch : fill
    // Draw successive slices of the cut. Its dry approach and both bypasses remain open.
    const topEnd = p.v0 > 0 && !m.pieces.some(other => other.kind === 'moat' && other.v1 === p.v0)
    const bottomEnd = p.v1 < m.mapW && !m.pieces.some(other => other.kind === 'moat' && other.v0 === p.v1)
    const x = (p.u0 - 0.55) * cp, width = (p.u1 - p.u0 + 1.1) * cp
    drawMoat(ctx, img, x, width, p.v0, p.v1, cp, topEnd, bottomEnd, p.hp > 0)
    if (p.hp > 0 && flow) {
      const from = p.v0 + (topEnd ? 2.65 : 0), to = p.v1 - (bottomEnd ? 2.65 : 0)
      const frame = Math.floor(time / 190) % 32, sw = flow.naturalWidth / 8, sh = flow.naturalHeight / 4
      ctx.save()
      ctx.globalAlpha = .16
      for (let row = from; row < to;) {
        const phase = row % 4, end = Math.min(to, row - phase + 4)
        ctx.drawImage(flow, frame % 8 * sw, (Math.floor(frame / 8) + phase / 4) * sh,
          sw, (end - row) * sh / 4, x + width * .34, row * cp, width * .28, (end - row) * cp)
        row = end
      }
      ctx.restore()
    }
  }
}
