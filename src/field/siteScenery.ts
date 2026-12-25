import { roll } from '../core/rng.ts'
import type { NodeKind, Tag } from '../realm/types.ts'
import { G_HIGH, G_MUD, G_PLAIN, G_WOOD, type Deco, type FieldMap } from './types.ts'

type Prop = readonly [key: string, height: number]
const HUT: Prop = ['village-hut.webp',5.6]
const JARS: Prop = ['village-jars.webp',2.8]
const STORE: Prop = ['village-granary.webp',5.2]
const TOWER: Prop = ['watchtower',5]
const PINE: Prop = ['pine',5]
const ROCK: Prop = ['rock-moss',3]
const POST: Prop = ['sotdae',4.2]
const KINDS: Record<NodeKind, readonly Prop[]> = {
  capital:[HUT,STORE,JARS,TOWER,HUT],
  village:[HUT,STORE,JARS],
  port:[HUT,STORE,JARS],
  fort:[TOWER,STORE,ROCK],
  ironMine:[['town-smithy',5.3],ROCK,STORE],
  sodo:[POST,PINE,['oak',6],PINE],
  wild:[ROCK,PINE],
}

/** Site landmarks sit out of the middle approach and never change the simulation cells. */
export function placeSiteScenery(map: FieldMap, site: {id:string;kind:NodeKind;tags:readonly Tag[]}, defender: 0|1): void {
  const camp = map.camps[defender]
  const props = [...KINDS[site.kind]]
  if (site.tags.includes('pines')) props.push(PINE,PINE)
  if (site.tags.includes('reeds') && map.river) props.push(['reeds-big',3])
  const deco: Deco[] = []
  const flip = roll(116,0,site.id) > .5 ? 1 : -1
  for (const [n,[k,heightCells]] of props.entries()) {
    const f = roll(n,1,site.id)
    const landmark = k === 'sotdae' || k === 'town-smithy'
    const distance = landmark ? 8+3*f : -(5+6*(n%3)+3*f)
    const u = Math.round(camp.u+camp.face*distance)
    const flank = flip*(n<3?1:-1)
    const inset = landmark ? .09 : .16
    const v = Math.round(map.w*(.5+flank*(inset+.046*(n%3)+.035*f)))
    const ground = map.cells[u*map.w+v]
    if (u>2&&u<map.u-3&&v>2&&v<map.w-3&&(ground===G_PLAIN||ground===G_HIGH)) {
      deco.push({k,u:u+.5,v:v+.5,heightCells})
    }
  }
  map.deco = [...(map.deco ?? []),...deco]
}

/** 쳐들어온 쪽의 진: [소품, 키(칸), 진 뒤로 몇 칸, 옆으로 몇 칸] — 등 뒤에 북·불·창걸이·군량, 두 날개 바깥에 막사와 말막이 (처음 화면에 들어오는 거리) */
const CAMP_PROPS: readonly (readonly [key: string, height: number, back: number, side: number])[] = [
  ['spear-rack',3.8,11,-8],['drum-stand',4.2,11,-2],['campfire',1.6,11,3],['supply-cart',3.4,11,9],
  ['camp-tent',4.4,10,-15],['camp-tent',4.4,10,15],['camp-tent',4.4,3,18],
  ['barricade',2.3,-9,-15],['barricade',2.3,-9,15],
]

/** 멀리서 온 군대가 친 진 (형 12-25) — 군대 뒤에만 놓고 칸은 안 바꾼다. 물·숲·벽 앞 터에는 안 놓는다 */
export function placeCampProps(map: FieldMap, attacker: 0|1): void {
  const camp = map.camps[attacker]
  if (camp.axis === 1 || map.fort?.side === attacker) return // 숨어 있던 군대는 진을 안 친다
  const deco: Deco[] = []
  for (const [k,heightCells,back,side] of CAMP_PROPS) {
    const u = Math.round(camp.u-camp.face*back), v = Math.round(camp.v+side)
    const ground = map.cells[u*map.w+v]
    if (u>3&&u<map.u-4&&v>1&&v<map.w-1&&(ground===G_PLAIN||ground===G_HIGH)&&!(map.deco??[]).some(d=>Math.abs(d.u-u)<4&&Math.abs(d.v-v)<3)) deco.push({k,u:u+.5,v:v+.5,heightCells})
  }
  if (deco.length>0) map.deco = [...(map.deco ?? []),...deco]
}

export type SiteRoute = { id: string; bend: number }

/** 고을의 터(벽 안과 벽 앞 ring 칸)는 들어온 길의 숲·갈대가 덮지 않는다 (field/sites.ts) */
const homeGround = (map: FieldMap, u: number): boolean =>
  map.fort?.ring !== undefined && (u-map.fort.wall)*(map.fort.side===0?1:-1) <= map.fort.ring

/** Plant terrain cover beyond the approach, deployments, and traversable gaps in the fort. */
export function plantApproachWood(map: FieldMap, key: string, defender: 0|1): void {
  const [a,b] = map.camps
  const lo = Math.min(a.u,b.u), hi = Math.max(a.u,b.u)
  const center = Math.floor(map.w/2)
  const deco: Deco[] = []
  for (const side of [-1,1]) {
    for (let n=0;n<3;n++) {
      const seed = key+':'+side+':'+n
      const t = .16 + .3*n + .12*roll(15,0,seed)
      const x = Math.round(lo+(hi-lo)*(defender===1?t:1-t))
      const y = Math.round(center+side*(.22+roll(16,0,seed)*.13)*map.w)
      const radius = 7+Math.round(7*roll(17,0,seed))
      for(let u=Math.max(2,x-radius);u<Math.min(map.u-2,x+radius);u++) {
        for(let v=Math.max(2,y-radius);v<Math.min(map.w-2,y+radius);v++) {
          if (Math.abs(v-center)<13 || (u-x)*(u-x)+(v-y)*(v-y)>radius*radius) continue
          if (map.camps.some(c=>Math.abs(u-c.u)<12&&Math.abs(v-c.v)<=c.spread/2+3)) continue
          if (map.fort && (Math.abs(u-map.fort.wall)<5 || map.fort.sidePasses?.some(([from,to])=>v>=from-3&&v<to+3))) continue
          if (homeGround(map,u)) continue
          const i=u*map.w+v
          if (map.cells[i]!==G_PLAIN) continue
          map.cells[i]=G_WOOD
          map.siteTerrain=true
          const noise=roll(u,v,seed)
          if(noise<.28) deco.push({k:noise<.08?'oak':'pine',u:u+.5,v:v+.5})
        }
      }
    }
  }
  if(deco.length) map.deco=[...(map.deco??[]),...deco]
}

/** Reedy river sites have a soft flood bank. The ford entries stay firm and clear. */
export function placeReedBeds(map: FieldMap, key: string): void {
  const river = map.river
  if (!river) return
  const deco: Deco[] = []
  const anchors = [-1,1].map(side=>({
    side, center:Math.round(map.w*(side===-1?.35:.66)+10*roll(side,4,key)),
  }))
  for (const {side,center} of anchors) {
    const edge = side===-1?river.lo-1:river.hi
    for(let v=Math.max(1,center-22);v<Math.min(map.w-1,center+22);v++) {
      if (river.fords.some(([a,b])=>v>=a-3&&v<b+3)) continue
      const shoulder = Math.abs(v-center)/22
      const depth = Math.round((1-shoulder*shoulder)*(3+2*roll(v,side,key)))
      for(let d=0;d<depth;d++) {
        const u=edge+side*d
        if(u<0||u>=map.u||map.cells[u*map.w+v]!==G_PLAIN||homeGround(map,u)) continue
        map.cells[u*map.w+v]=G_MUD
        map.siteTerrain=true
        if(d>0&&roll(v,d,key)<.20) deco.push({k:'reeds-big',u:u+.5,v:v+.5,heightCells:2.9})
      }
    }
  }
  if(deco.length) map.deco=[...(map.deco??[]),...deco]
}
