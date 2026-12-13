import {test} from 'node:test'
import assert from 'node:assert/strict'
import {startRegion, worldGeoOf} from '../../src/realm/data/regions/index.ts'
import {REGION_ART} from '../../src/realm/data/art.ts'
import {boardRoutes} from '../../src/ui/realm/roadlayout.ts'
import {curvePts} from '../../src/ui/realm/mapgeo.ts'
import {P} from '../../src/tune/params.ts'

test('구지봉 망산도 뱃길의 행군 거리가 화면에 그린 항로를 따른다', () => {
  const region = 'gujibong'
  const state = startRegion(region, 1, 'garak')
  const {w, h} = REGION_ART[region]
  const {proj} = worldGeoOf(region)!
  const points = curvePts(boardRoutes(state).get('g21')!).map(([x,y]) => [
    proj.lon0 + x/w*(proj.lon1-proj.lon0),
    proj.lat1 - y/h*(proj.lat1-proj.lat0),
  ] as const)
  let km = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1]!, b = points[i]!
    const latitude = (a[1]+b[1])*Math.PI/360
    km += Math.hypot((b[0]-a[0])*P.realm.kmPerLon*Math.cos(latitude), (b[1]-a[1])*P.realm.kmPerLat)
  }
  assert.ok(Math.abs(km - state.roadKm!['g21']!) < .1, `지도 항로 ${km}km, 행군 ${state.roadKm!['g21']}km`)
})
