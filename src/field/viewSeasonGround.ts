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
const gateTrails = new WeakMap<object,{ tile:HTMLCanvasElement; x:number; y:number; winter:boolean }>()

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
  const f=m.seasonalFort
  if (!f) return
  const trail=riverFortImage(art,'side-trail')
  if (!trail) return
  const cell=P.field.cellPx, winter=m.season==='winter'
  let cached=gateTrails.get(f)
  if (!cached || cached.winter!==winter) {
    const path=seasonGatePath(m)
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
    cached={tile,x,y,winter}; gateTrails.set(f,cached)
  }
  g.drawImage(cached.tile,cached.x*cell,cached.y*cell)
}

export function drawSeasonRiver(ctx:CanvasRenderingContext2D, art:Art, m:VModel,
    view:{left:number;right:number;top:number;bottom:number}, time:number):void {
  const river=m.seasonalRiver
  if (!river) return
  const cp=P.field.cellPx, x=river.lo*cp, w=(river.hi-river.lo)*cp
  if (x >= view.right || x+w <= view.left) return
  const flow=riverFortImage(art,'flow'), gravel=riverFortImage(art,'ford-gravel'), pool=riverFortImage(art,'ford-pool')
  if (!flow || !gravel || !pool) return
  const monsoon=m.monsoon, winter=m.season==='winter'
  const frame=Math.floor(time/(monsoon ? 62 : winter ? 120 : 84))%32
  const sw=flow.naturalWidth/8, sh=flow.naturalHeight/4, step=cp*8
  const top=Math.max(-32*cp,view.top), bottom=Math.min((m.mapW+32)*cp,view.bottom)
  ctx.save()
  ctx.beginPath();ctx.rect(x,top,w,bottom-top);ctx.clip()
  const wash=ctx.createLinearGradient(x,0,x+w,0)
  wash.addColorStop(0,winter ? '#bdd2d7' : monsoon ? '#998260' : '#94ab8a')
  wash.addColorStop(.24,monsoon ? '#756548' : winter ? '#435e65' : '#52766d')
  wash.addColorStop(.65,monsoon ? '#695d46' : winter ? '#324f59' : '#385e58')
  wash.addColorStop(1,winter ? '#c5d8dc' : monsoon ? '#a48d69' : '#9ba78b')
  ctx.fillStyle=wash; ctx.fillRect(x,top,w,bottom-top)
  ctx.globalAlpha=monsoon ? .66 : .93
  drawFordBeds(ctx,river,m.seasonalFort,gravel,pool,cp,top,bottom)
  ctx.globalAlpha=monsoon ? .62 : winter ? .42 : .56
  for (let y=Math.floor(top/step)*step; y<bottom; y+=step)
    ctx.drawImage(flow,frame%8*sw,Math.floor(frame/8)*sh,sw,sh,x,y,w,step)
  ctx.restore()
}
