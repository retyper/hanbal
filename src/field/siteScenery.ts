import { roll } from '../core/rng.ts'
import type { NodeKind, Tag } from '../realm/types.ts'
import { G_HIGH, G_PLAIN, type Deco, type FieldMap } from './types.ts'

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
