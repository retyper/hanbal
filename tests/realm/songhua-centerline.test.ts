import assert from 'node:assert/strict'
import { test } from 'node:test'
import { worldGeoOf } from '../../src/realm/data/regions/index.ts'

test('송화강은 이도백하에서 방향을 이어 대무신왕 판의 실제 굽이를 지난다', () => {
  const songhua = (region: 'daemusin' | 'world') =>
    worldGeoOf(region)!.rivers.find(river => river.name === '송화강')!.pts
  const course = songhua('daemusin')
  assert.deepEqual(songhua('world'), course)

  const bends = [
    [128.111095, 42.170722],
    [127.878347, 42.667914],
    [127.376069, 42.56745],
    [126.983897, 43.071967],
    [126.90504, 43.51081],
    [126.791433, 43.650458],
    [126.678803, 43.703803],
    [126.679698, 43.702582],
    [126.160655, 44.730414],
    [124.651296, 45.447943],
  ]
  const indices = bends.map(([lon, lat]) => course.findIndex(([x, y]) => x === lon && y === lat))
  assert.ok(indices.every((index, i) => index > (indices[i - 1] ?? -1)),
    'Natural Earth 구간 순서와 확인한 굽이 ' + JSON.stringify(indices))
  assert.equal(indices[0], 0)
  assert.equal(indices[7], indices[6]! + 1, '풍만저수지 출구의 지정한 연결만 허용')
  assert.equal(indices.at(-1), course.length - 1, '다른 지류나 판 밖 이어지는 물줄기 제외')
})
