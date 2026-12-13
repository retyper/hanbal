/** Export the canonical graph, existing road shapes and ferry anchors for the offline road bake. */
import { writeFileSync } from 'node:fs'
import { REGION_ART } from '../src/realm/data/art.ts'
import { REGION_IDS, worldGeoOf } from '../src/realm/data/regions/index.ts'
import { ferryAt } from '../src/ui/realm/mapgeo.ts'
import { boardRoutes, boardTowns, layUnbakedRoads, roadScale } from '../src/ui/realm/roadlayout.ts'
import { canonicalRealm } from './zonegeo.ts'

const output = process.argv[2]
if (!output) throw Error('Usage: node --experimental-strip-types tools/export-road-input.ts <output.json> [--rendered]')
const boards = Object.fromEntries(REGION_IDS.map(region => {
  const realm = canonicalRealm(region)
  const { w, h } = REGION_ART[region]
  const projection = worldGeoOf(region)?.proj
  if (!projection) throw Error(`No map projection for ${region}`)
  const { towns } = boardTowns(realm)
  const routes = process.argv.includes('--rendered')
    ? boardRoutes(realm)
    : layUnbakedRoads(region, Object.values(realm.edges), towns, w, h)
  return [region, {
    w, h, projection, hub: roadScale(region).hub, clear: roadScale(region).clear,
    towns: Object.fromEntries(towns.map(town => [town.id, town.p])),
    roads: Object.values(realm.edges).sort((a, b) => a.id.localeCompare(b.id)).map(edge => ({
      id: edge.id, a: edge.a, b: edge.b, kind: edge.kind, waterway: edge.waterway, coastalEnd: edge.coastalEnd, base: routes.get(edge.id),
      ferry: ferryAt(region, edge, w, h),
    })),
  }]
}))
writeFileSync(output, JSON.stringify(boards) + '\n')
