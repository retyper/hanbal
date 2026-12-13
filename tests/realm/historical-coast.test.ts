import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REGION_IDS, worldGeoOf } from '../../src/realm/data/regions/index.ts'
import { REGION_ART } from '../../src/realm/data/art.ts'
import type { RegionId } from '../../src/realm/types.ts'
import { boardTowns } from '../../src/ui/realm/roadlayout.ts'
import { readTerrain, wetPixel } from '../../tools/relief-ridges.ts'
import { canonicalRealm } from '../../tools/zonegeo.ts'

const westBoards = ['tutorial', 'mahan', 'south', 'world'] as const
const southernBoards = ['south', 'world'] as const
const airportBoards = ['tutorial', 'south', 'world'] as const
const samples: readonly {
  name: string
  lon: number
  lat: number
  wet: boolean
  boards: readonly RegionId[]
}[] = [
  { name: '송도 센트럴파크 서편 매립지', lon: 126.633, lat: 37.389, wet: true, boards: westBoards },
  { name: '영종도와 용유도 사이 공항 매립지', lon: 126.446, lat: 37.463, wet: true, boards: airportBoards },
  { name: '문학산', lon: 126.686, lat: 37.435, wet: false, boards: westBoards },
  { name: '영종도 백운산', lon: 126.5227, lat: 37.494, wet: false, boards: westBoards },
  { name: '월미산 육괴', lon: 126.60283, lat: 37.47297, wet: false, boards: westBoards },
  { name: '오이도 선사유적공원 전망대', lon: 126.693438, lat: 37.3472, wet: false, boards: westBoards },
  { name: '신시도 대각산', lon: 126.454616, lat: 35.825526, wet: false, boards: southernBoards },
  { name: '시화방조제 중간선착장 남쪽 제방', lon: 126.655, lat: 37.3251, wet: true, boards: westBoards },
  { name: '새만금 3호 방조제', lon: 126.479683, lat: 35.82597, wet: true, boards: southernBoards },
  { name: '시화 조력발전소 부지의 옛 작은가리섬', lon: 126.61261, lat: 37.31354, wet: false, boards: ['tutorial', 'mahan'] },
]

for (const { name, lon, lat, wet, boards } of samples) {
  test(`서해 옛 해안의 ${name} (${wet ? '수면' : '육지'})`, () => {
    for (const region of boards) {
      const geo = worldGeoOf(region)!
      const { water } = readTerrain(region)
      const [x, y] = geo.pos(lon, lat)
      assert.ok(x >= 0 && x < 1 && y >= 0 && y < 1, `${region} 검사점이 지도 안에 있다`)
      const value = wetPixel(water, Math.floor(x * water.w), Math.floor(y * water.h))
      assert.equal(Boolean(value), wet, `${region} 지형 수면 픽셀`)
      assert.equal(geo.onLand(lon, lat), !wet, `${region} 게임 뭍 윤곽`)
    }
  })
}

test('정본 고을 중심이 지도 원본과 게임 윤곽에서 뭍에 놓인다', () => {
  for (const region of REGION_IDS) {
    const geo = worldGeoOf(region)!
    const { lon0, lon1, lat0, lat1 } = geo.proj
    const { w, h } = REGION_ART[region]
    const { water } = readTerrain(region)
    for (const { id, p } of boardTowns(canonicalRealm(region)).towns) {
      const [x, y] = [p[0] / w, p[1] / h]
      const label = `${region} ${id}`
      assert.ok(x >= 0 && x < 1 && y >= 0 && y < 1, `${label} 지도 표시 범위`)
      assert.equal(wetPixel(water, Math.floor(x * water.w), Math.floor(y * water.h)), 0, `${label} 지형 수면 픽셀`)
      assert.ok(geo.onLand(lon0 + x * (lon1 - lon0), lat1 - y * (lat1 - lat0)), `${label} 게임 뭍 윤곽`)
    }
  }
})
