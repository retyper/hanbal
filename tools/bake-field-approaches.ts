import { readFileSync, writeFileSync } from 'node:fs'
import { placeOf, regionNations, REGION_IDS, startRegion, worldGeoOf } from '../src/realm/data/regions/index.ts'
import { ferryAt, routePoints } from '../src/ui/realm/mapgeo.ts'
import type { RegionId } from '../src/realm/types.ts'

const bends: Partial<Record<RegionId, Record<string, number>>> = {}
for (const region of REGION_IDS) {
  const geo = worldGeoOf(region)!
  const realm = startRegion(region, 7, regionNations(region)[0]!)
  const values: Record<string, number> = {}
  for (const edge of Object.values(realm.edges)) {
    const from = placeOf(region,edge.a), to = placeOf(region,edge.b)
    if (!from || !to) throw new Error(region+': '+edge.id+' has no geographic endpoints')
    const a = geo.pos(...from), b = geo.pos(...to)
    const dx = b[0]-a[0], dy = b[1]-a[1], lengthSquared = dx*dx+dy*dy
    if (lengthSquared <= 1e-10) continue
    const ferry = edge.kind==='ford' ? ferryAt(region,edge,1,1) : null
    const anchors = ferry ? [ferry] : routePoints(region,edge,a,b,1,1).slice(1,-1)
    let largest = 0
    for (const [x,y] of anchors) {
      const side = ((x-a[0])*dy-(y-a[1])*dx)/lengthSquared
      if (Math.abs(side) > Math.abs(largest)) largest = side
    }
    const bend = Math.round(Math.max(-8,Math.min(8,largest*35)))
    if(bend) values[edge.id] = bend
  }
  bends[region] = values
}
const header = "// Geographic route and ferry data. Regenerate using tools/bake-field-approaches.ts.\nimport type { RegionId } from '../../types.ts'\n\n"
const lines = Object.entries(bends).map(([region,data])=>`  ${JSON.stringify(region)}: ${JSON.stringify(data)},`)
const source = header+"export const FIELD_BENDS: Partial<Record<RegionId, Readonly<Record<string, number>>>> = {\n"+lines.join('\n')+"\n}\n"
const dest = new URL('../src/realm/data/regions/field-bends.generated.ts',import.meta.url)
if(process.argv.includes('--check')) {
  if(readFileSync(dest,'utf8') !== source) throw new Error('Field approach geography is stale')
} else writeFileSync(dest,source)
console.log(Object.values(bends).map(row=>Object.keys(row).length).reduce((a,b)=>a+b,0)+' distinct route offsets')
