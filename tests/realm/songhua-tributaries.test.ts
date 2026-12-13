import assert from 'node:assert/strict'
import { test } from 'node:test'
import { worldGeoOf } from '../../src/realm/data/regions/index.ts'

type LL = readonly [number, number]
const earthDegreeKm = 111.32
const world = () => worldGeoOf('world')!.rivers
const river = (name: string) => world().find(r => r.name === name)!.pts

function kmFromLine([lon, lat]: LL, line: readonly LL[]): number {
  const eastKm = earthDegreeKm * Math.cos(lat * Math.PI / 180)
  let minimum = Infinity
  for (let index = 1; index < line.length; index++) {
    const [aLon, aLat] = line[index - 1]!, [bLon, bLat] = line[index]!
    const x = (aLon - lon) * eastKm, y = (aLat - lat) * earthDegreeKm
    const dx = (bLon - aLon) * eastKm, dy = (bLat - aLat) * earthDegreeKm
    const lengthSquared = dx * dx + dy * dy
    const fraction = lengthSquared ? Math.max(0, Math.min(1, -(x * dx + y * dy) / lengthSquared)) : 0
    minimum = Math.min(minimum, Math.hypot(x + fraction * dx, y + fraction * dy))
  }
  return minimum
}

for (const [name, mouth] of [
  ['휘발하', [126.96444, 43.12611]],
  ['음마하', [125.75639, 44.88389]],
] as const) {
  test(name + ' lower outlet reaches the source-confirmed Songhua confluence', () => {
    const point = river(name).at(-1)!
    const distance = earthDegreeKm * Math.hypot(
      (point[0] - mouth[0]) * Math.cos(mouth[1] * Math.PI / 180),
      point[1] - mouth[1],
    )
    assert.ok(distance < 1, name + ' confluence offset ' + distance.toFixed(2) + ' km')
    assert.ok(river('송화강').some(([lon, lat]) => lon === point[0] && lat === point[1]),
      name + ' and the Songhua must share one vertex')
  })
}

test('음마하 하류는 류전툰과 카오산난러우 관측 구간을 지난다', () => {
  // The Jilin government lists both sites. Their published coordinates are
  // in the case study of environmental water discharge, CN114331787A.
  const line = river('음마하')
  for (const [name, point] of [
    ['류전툰', [125.7233, 44.68736]],
    ['카오산난러우', [125.75595, 44.86689]],
  ] as const) {
    const distance = kmFromLine(point, line)
    assert.ok(distance < .15, name + ' reach offset ' + distance.toFixed(3) + ' km')
  }
})
