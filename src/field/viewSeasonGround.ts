import { P } from '../tune/params.ts'
import { riverFortImage, type Art } from './viewArt.ts'
import { drawFordBeds } from './viewFord.ts'
import type { VModel } from './viewRead.ts'
import { paintTrail } from './viewTrail.ts'

export const groundSeason = (season: VModel['season']): string | null =>
  season && season !== 'autumn' ? 'season-' + season : null

type Decoration = VModel['deco'][number]
const scenery = new WeakMap<Readonly<Uint8Array>, { season: VModel['season']; all: readonly Decoration[] }>()

// Small groves with open gaps let the soldiers move in front of and behind real tree sprites.
// Keep paths, both formations, water and built defenses clear.
export function seasonScenery(m: VModel): readonly Decoration[] {
  if (!groundSeason(m.season) || m.deco.some(p => p.k === 'oak')) return m.deco
  const cached = scenery.get(m.cells)
  if (cached?.season === m.season) return cached.all
  const all = [...m.deco]
  const anchors = [[.07,.16],[.13,.33],[.08,.69],[.12,.84],[.27,.08],[.34,.26],[.35,.75],
    [.29,.92],[.48,.11],[.49,.33],[.52,.71],[.54,.89],[.68,.09],[.71,.24],[.65,.79],
    [.73,.91],[.88,.16],[.93,.35],[.85,.74],[.91,.87]] as const
  const fort = m.seasonalFort
  const add = (k:string, u:number, v:number) => {
    const col=Math.floor(u), row=Math.floor(v)
    if (col < 3 || row < 3 || col >= m.mapU-3 || row >= m.mapW-3) return
    if (fort && (Math.abs(u-fort.wall)<7 || (Math.abs(u-fort.wall)<32 &&
        fort.sidePasses?.some(([a,b]) => v > a-8 && v < b+8)))) return
    for (let x=col-2; x<=col+2; x++) for (let y=row-2; y<=row+2; y++) {
      const tile = m.cells[x*m.mapW+y]
      if (tile !== 0 && tile !== 4) return
    }
    if (m.deco.some(p => Math.abs(p.u-u)<3 && Math.abs(p.v-v)<3)) return
    all.push({k,u,v})
  }
  anchors.forEach(([x,y],i) => {
    const u=x*m.mapU, v=y*m.mapW
    add(i%3 === 0 ? 'pine-big' : i%3 === 1 ? 'oak' : 'pine',u,v)
    if (i%3 !== 0) add(i%2 ? 'tree-autumn' : 'pine-small',u+2.8,v+1.9)
    add(m.season === 'spring' ? 'flowers' : m.season === 'winter' ? 'snow' : 'grass',u-2.1,v+1.4)
    add(i%4 === 0 ? 'rock-moss' : 'grass-small',u+2.2,v-1.5)
  })
  scenery.set(m.cells,{season:m.season,all})
  return all
}

type RoadPoint = {x:number; y:number}
// 열쇠는 내용 글 — 판 그림 복사가 틀마다 fort 를 새로 만들어 물건 열쇠는 틀마다 빗나갔다 (형 12-15 「바다싸움 렉」)
const gateTrails = new Map<string,{ tile:HTMLCanvasElement; x:number; y:number; winter:boolean }>()

/** The through road joins the map entrances, actual gate, gap in the trench and middle ford. */
export function seasonGatePath(m: VModel): RoadPoint[] {
  const fort=m.seasonalFort
  if (!fort) return []
  const gate=m.pieces.find(p=>p.kind==='gate')
  const gateY=gate ? (gate.v0+gate.v1)/2 : m.mapW/2
  const trench=m.pieces.find(p=>p.kind==='moat')
  const approach = [{ left:Math.min(fort.wall, trench?.u0 ?? fort.wall)-2,
    right:Math.max(fort.wall+1, trench?.u1 ?? fort.wall+1)+2, y:gateY }]
  const river=m.seasonalRiver
  if (river && river.fords.length) {
    const middle=river.fords[Math.floor(river.fords.length/2)]!
    approach.push({ left:river.lo, right:river.hi, y:(middle[0]+middle[1])/2 })
  }
  approach.sort((a,b)=>a.left-b.left)
  const entry=m.mapW/2
  const anchors:RoadPoint[]=[{x:-16,y:entry}]
  for(const a of approach) anchors.push({x:a.left,y:a.y},{x:a.right,y:a.y})
  anchors.push({x:m.mapU+16,y:entry})
  const path:RoadPoint[]=[]
  for(let i=1;i<anchors.length;i++) {
    const a=anchors[i-1]!,b=anchors[i]!,span=b.x-a.x
    if(span<=0)continue
    const samples=Math.ceil(span*2)
    for(let n=0;n<samples;n++) {
      const t=n/samples
      const blend=t*t*(3-2*t)
      const bend=i%2 ? Math.min(3,span*.056)*Math.sin(t*2*Math.PI)*Math.sin(t*Math.PI)**2 : 0
      path.push({x:a.x+t*span,y:a.y+(b.y-a.y)*blend+bend})
    }
  }
  path.push(anchors[anchors.length-1]!)
  return path
}

export function drawSeasonGateRoad(g:CanvasRenderingContext2D, art:Art, m:VModel):void {
  const key=JSON.stringify(m.seasonalFort ?? m.approachTrail)
  if (!key) return
  const trail=riverFortImage(art,'side-trail')
  if (!trail) return
  const cell=P.field.cellPx, winter=m.season==='winter'
  let cached=gateTrails.get(key)
  if (!cached || cached.winter!==winter) {
    const path=m.seasonalFort ? seasonGatePath(m) : m.approachTrail!
    const x=path[0]!.x-2, y=Math.floor(Math.min(...path.map(p=>p.y)))-2
    const tile=document.createElement('canvas')
    tile.width=Math.ceil((path[path.length-1]!.x-x+2)*cell)
    tile.height=Math.ceil((Math.max(...path.map(p=>p.y))-y+2)*cell)
    const line=path.map(p=>({x:(p.x-x)*cell,y:(p.y-y)*cell}))
    const river=m.seasonalRiver
    paintTrail(tile,trail,line,2.8*cell,local=>{
      const u=x+local/cell
      return .88*(river ? Math.max(0,Math.min(1,Math.max(river.lo-u,u-river.hi))) : 1)
    },winter)
    cached={tile,x,y,winter}; if (gateTrails.size > 8) gateTrails.clear(); gateTrails.set(key,cached)
  }
  g.drawImage(cached.tile,cached.x*cell,cached.y*cell)
}

/**
 * 철 강의 물가 — 칸(lo~hi)은 곧지만 그림의 둑은 굽이친다 (사인 셋을 섞은 흔들림 · 칸 경계에서 한 칸 안쪽까지만).
 * 형 11-30: 「강 너무 어색하지 않냐... 초등학생이만든게임도 이거보단 자연스럽겠다」 — 전엔 자로 자른 띠 하나였다.
 * 둑 모양은 강마다 한 번 굽는다 (그리는 쪽 값 · 판은 안 읽는다)
 */
const banks = new WeakMap<object, { water: Path2D; left: Path2D; right: Path2D }>()
function bankPaths(river: NonNullable<VModel['seasonalRiver']>, mapW: number, cp: number): { water: Path2D; left: Path2D; right: Path2D } {
  const hit = banks.get(river)
  if (hit) return hit
  const wob = (v: number, k: number): number => .55 * Math.sin(v * .13 + k) + .3 * Math.sin(v * .31 + 2.1 * k) + .15 * Math.sin(v * .77 + 3.7 * k)
  const ford = (v: number): number => { let s = 0; for (const [a, b] of river.fords) s = Math.max(s, 1 - Math.min(1, Math.max(0, Math.max(a - v, v - b)) / 3)); return s }
  const pts: [number, number, number][] = []
  const half = (river.hi - river.lo) / 2
  for (let v = -34; v <= mapW + 34; v += .5) {
    const f = ford(v)
    // 물줄기 전체가 느리게 휘고(굽이) · 두 둑이 따로 들고 나며(폭이 바뀜) · 여울 자리는 넓게 벌어진다 (모래톱)
    // 굽이는 칸 폭의 1/3 안 — 물에 든 칸과 그림이 크게 어긋나지 않게
    const bend = Math.min(1.3, half * .38) * (Math.sin(v * .045 + .7) * .7 + Math.sin(v * .11 + 2) * .3)
    pts.push([v, (river.lo + .35 + bend + .8 * wob(v, .4) - .7 * f) * cp, (river.hi - .35 + bend - .8 * wob(v, 1.9) + .7 * f) * cp])
  }
  const water = new Path2D(), left = new Path2D(), right = new Path2D()
  pts.forEach(([v, l], i) => { const y = v * cp; if (i === 0) { water.moveTo(l, y); left.moveTo(l, y) } else { water.lineTo(l, y); left.lineTo(l, y) } })
  for (let i = pts.length - 1; i >= 0; i--) water.lineTo(pts[i]![2], pts[i]![0] * cp)
  water.closePath()
  pts.forEach(([v, , r], i) => { const y = v * cp; if (i === 0) right.moveTo(r, y); else right.lineTo(r, y) })
  const out = { water, left, right }
  banks.set(river, out)
  return out
}

export function drawSeasonRiver(ctx:CanvasRenderingContext2D, art:Art, m:VModel,
    view:{left:number;right:number;top:number;bottom:number}, time:number):void {
  const river=m.seasonalRiver
  if (!river) return
  const cp=P.field.cellPx, x=(river.lo-2)*cp, w=(river.hi-river.lo+4)*cp
  if (x >= view.right || x+w <= view.left) return
  const flow=riverFortImage(art,'flow'), gravel=riverFortImage(art,'ford-gravel'), pool=riverFortImage(art,'ford-pool')
  if (!flow || !gravel || !pool) return
  const monsoon=m.monsoon, winter=m.season==='winter'
  const frame=Math.floor(time/(monsoon ? 62 : winter ? 120 : 84))%32
  const sw=flow.naturalWidth/8, sh=flow.naturalHeight/4, step=cp*8
  const top=Math.max(-32*cp,view.top), bottom=Math.min((m.mapW+32)*cp,view.bottom)
  const b=bankPaths(river,m.mapW,cp)
  ctx.save()
  // 물가: 마른 모래 → 젖은 흙 띠를 굵은 선 여러 겹으로 (흐리기 필터 없이 부드럽게)
  ctx.lineJoin='round'; ctx.lineCap='round'
  const shore: [string, number][] = winter ? [['rgba(236,242,244,.35)',3.4],['rgba(170,186,190,.45)',1.9],['rgba(92,104,106,.5)',.8]]
    : monsoon ? [['rgba(150,128,88,.28)',3.6],['rgba(104,84,52,.45)',2.1],['rgba(58,46,28,.6)',.9]]
    : [['rgba(178,164,118,.26)',3.4],['rgba(120,104,70,.38)',2],['rgba(62,54,36,.42)',.85]]
  for (const [c, wcell] of shore) { ctx.strokeStyle=c; ctx.lineWidth=wcell*cp; ctx.stroke(b.left); ctx.stroke(b.right) }
  ctx.clip(b.water)
  const wash=ctx.createLinearGradient(river.lo*cp,0,river.hi*cp,0)
  wash.addColorStop(0,winter ? '#bdd2d7' : monsoon ? '#998260' : '#7f9a7c')
  wash.addColorStop(.22,monsoon ? '#756548' : winter ? '#435e65' : '#4a6f68')
  wash.addColorStop(.6,monsoon ? '#695d46' : winter ? '#324f59' : '#2f5550')
  wash.addColorStop(1,winter ? '#c5d8dc' : monsoon ? '#a48d69' : '#86977c')
  ctx.fillStyle=wash; ctx.fillRect(x,top,w,bottom-top)
  // 장마 흙탕물 위의 여울은 푸른 바닥 그림이 따로 떠 보여 옅게
  ctx.globalAlpha=monsoon ? .38 : .93
  drawFordBeds(ctx,river,m.seasonalFort,gravel,pool,cp,top,bottom)
  ctx.globalAlpha=monsoon ? .62 : winter ? .42 : .56
  for (let y=Math.floor(top/step)*step; y<bottom; y+=step)
    ctx.drawImage(flow,frame%8*sw,Math.floor(frame/8)*sh,sw,sh,x,y,w,step)
  // 물 안쪽 가장자리 그늘과 물빛 한 줄 — 둑 밑이 깊어 보이게
  ctx.globalAlpha=1
  ctx.strokeStyle=winter ? 'rgba(40,60,70,.25)' : 'rgba(16,30,26,.24)'; ctx.lineWidth=.7*cp
  ctx.stroke(b.left); ctx.stroke(b.right)
  ctx.strokeStyle='rgba(226,238,228,.22)'; ctx.lineWidth=.12*cp
  ctx.translate(.55*cp,0); ctx.stroke(b.left); ctx.translate(-1.1*cp,0); ctx.stroke(b.right)
  ctx.restore()
}
