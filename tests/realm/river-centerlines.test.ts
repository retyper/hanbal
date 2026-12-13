import { test } from 'node:test'
import assert from 'node:assert/strict'
import { worldGeoOf } from '../../src/realm/data/regions/index.ts'
import type { RegionId } from '../../src/realm/types.ts'

// Modern Natural Earth bends and Korean flood-control station coordinates. A 1 km tolerance at
// these bends permits resampling while detecting the former hand-drawn chords.
const bends: [RegionId,string,number,number][] = [
  ['gujibong','낙동강',129.02565,35.26321],
  ['tutorial','한강',127.01710,37.53974],
  ['jumong','압록강',126.88681,41.78518],
  ['seorabeol','형산강',129.26361,35.98111],
  ['seorabeol','태화강',129.23528,35.57778],
  ['world','두만강',129.67091,42.43818],
]
for (const [region,river,lon,lat] of bends) {
  test(region + ' ' + river + ' 본류 굽이를 실제 경위도에 둔다', () => {
    const lines = worldGeoOf(region)!.rivers.filter(r => r.name === river)
    const east = 111.2 * Math.cos(lat * Math.PI / 180)
    let km = Infinity
    for (const line of lines) for (let i=1;i<line.pts.length;i++) {
      const [u,v] = line.pts[i-1]!, [x,y] = line.pts[i]!
      const ax=(u-lon)*east, ay=(v-lat)*111.2, dx=(x-u)*east, dy=(y-v)*111.2
      const fraction=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy || 1)))
      km=Math.min(km,Math.hypot(ax+fraction*dx,ay+fraction*dy))
    }
    assert.ok(km<1,river+' '+km.toFixed(2)+' km')
  })
}

test('남부 여섯 지류의 끝점이 본류 경계 비용선에 이어진다', () => {
  const rivers = worldGeoOf('south')!.rivers
  for (const tributary of ['위천', '금호강', '황강', '남강', '밀양강', '북한강']) {
    const mainName = tributary === '북한강' ? '한강' : '낙동강'
    const [lon, lat] = rivers.find(r => r.name === tributary)!.pts.at(-1)!
    const main = rivers.find(r => r.name === mainName)!
    assert.ok(main.pts.some(([x,y]) => x === lon && y === lat), tributary + ' → ' + mainName)
  }
})

test('세계판의 음마하와 두 판의 휘발하가 송화강에 합류한다', () => {
  const outlets: readonly [RegionId, string][] = [
    ['world', '음마하'], ['world', '휘발하'], ['daemusin', '휘발하'],
  ]
  for (const [region, name] of outlets) {
    const rivers = worldGeoOf(region)!.rivers
    const mouth = rivers.find(r => r.name === name)!.pts.at(-1)!
    const songhua = rivers.find(r => r.name === '송화강')!
    assert.ok(songhua.pts.some(([x, y]) => x === mouth[0] && y === mouth[1]), region + ' ' + name)
  }
})
