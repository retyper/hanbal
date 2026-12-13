/**
 * 고을 구역 (FOCUS H · 형: "국경이 줌마다 꼬이고 작으면 사라짐") — src/realm/data/zones 에 구워 둔 고을마다의 다각형.
 *  - 판마다 고을 자리·종류·길이 구운 때와 같다 (다르면 `node --experimental-strip-types tools/bake-zones.ts` 로 다시 굽는다)
 *  - 고을마다 구역이 있고, 맞닿은 변의 두 끝은 그 판의 고을이다
 *  - 지도는 구역을 주인 색으로 칠하고, 국경 굵기는 화면 px 고정(non-scaling-stroke)이다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

import { REGION_ART } from '../../src/realm/data/art.ts'
import { REGION_IDS, placeOf, regionNations, startRegion, worldGeoOf } from '../../src/realm/data/regions/index.ts'
import { startYeongnam } from '../../src/realm/data/regions/yeongnam.ts'
import { ZONES } from '../../src/realm/data/zones/index.ts'
import { mapHtml, MY_LAND } from '../../src/ui/realm/mapview.ts'
import { paintMapCanvas } from '../../src/ui/realm/mapcanvas.ts'
import { bakeRegion, canonicalRealm, naturalLines, territory, zoneHash } from '../../tools/zonegeo.ts'
import { ferryAt, landClipD, landClipSvg } from '../../src/ui/realm/mapgeo.ts'
import { parsePoly } from '../../src/ui/realm/mapsmooth.ts'

describe('고을 구역', () => {
  for (const region of REGION_IDS) {
    it(`${region} — 구운 구역이 지금 판과 맞고, 고을마다 구역이 있다`, () => {
      const z = ZONES[region]
      assert.ok(z !== undefined, '구역 데이터 없음')
      const r = canonicalRealm(region)
      assert.equal(z.hash, zoneHash(region, r), '구역 굽기 입력이 바뀌었다 — tools/bake-zones.ts 로 다시 굽는다')
      assert.equal(z.w, REGION_ART[region].w)
      assert.equal(z.h, REGION_ART[region].h)
      for (const id of Object.keys(r.nodes)) {
        assert.ok((z.fill[id] ?? '').startsWith('M'), `${id} 의 구역이 없다`)
        assert.ok(z.size[id] !== undefined, `${id} 의 크기 배수가 없다`)
      }
      const pairs = new Set<string>()
      for (const [a, b, d] of z.edge) {
        assert.ok(r.nodes[a] !== undefined && (b === '' || r.nodes[b] !== undefined), `${a}–${b} 가 판에 없는 고을`)
        assert.ok(a !== b && d.startsWith('M'))
        if (b !== '') pairs.add(a < b ? `${a}|${b}` : `${b}|${a}`)
      }
      // 길로 이어진 두 고을은 대개 구역이 맞닿는다 (뱃길 · 먼 길은 바다·빈 데를 사이에 둘 수 있다)
      const land = Object.values(r.edges).filter((e) => e.kind !== 'sea')
      const touch = land.filter((e) => pairs.has(e.a < e.b ? `${e.a}|${e.b}` : `${e.b}|${e.a}`)).length
      assert.ok(touch >= land.length * 0.6, `길로 이어진 고을 ${land.length} 쌍 가운데 구역이 맞닿은 것이 ${touch} 쌍뿐`)
    })
  }

  for (const board of REGION_IDS) {
    it(`${board} — 공통 지형과 고을 위치를 보존한다`, () => {
      const geo = worldGeoOf(board)!
      const { w, h } = REGION_ART[board]
      const realm = canonicalRealm(board)
      const terrain = naturalLines(board, w, h)
      assert.ok(geo.reliefLand !== undefined, board)
      assert.equal(terrain.rough.length, 0, board)
      assert.ok(terrain.ridges !== undefined, board)
      for (const node of Object.values(realm.nodes)) {
        const ll = placeOf(board, node.id)
        assert.ok(ll !== undefined && geo.onLand(...ll), node.id)
      }
    })
  }

  it('구지봉 구역과 SVG·캔버스가 같은 뭍 윤곽을 쓴다', () => {
    const region = 'gujibong'
    const { w, h } = REGION_ART[region]
    const terrain = naturalLines(region, w, h)
    for (const board of ['gujibong', 'tutorial', 'seorabeol'] as const) {
      const size = REGION_ART[board]
      const { rough, ridges } = naturalLines(board, size.w, size.h)
      assert.deepEqual(rough, [])
      assert.ok(ridges !== undefined, board)
      assert.equal(Buffer.from(ridges.base64, 'base64').length, ridges.w * ridges.h)
    }
    const rings = terrain.land!
    assert.ok(rings.length > 100, '같은 바탕에서 뽑은 섬·해안·내륙 수면 윤곽이 필요하다')
    const d = landClipD(region, w, h)
    assert.equal((d.match(/M/g) ?? []).length, rings.length)
    assert.ok(landClipSvg(region, w, h).includes(`d="${d}"`))

    const realm = canonicalRealm(region)
    const { data, cells } = bakeRegion(region)
    assert.ok(Object.values(cells).every((count) => count > 0))
    const key = (a: string, b: string): string => [a, b].sort().join('|')
    const adjacent = new Set(data.edge.filter(([, b]) => b !== '').map(([a, b]) => key(a, b)))
    for (const road of Object.values(realm.edges)) {
      if (road.kind !== 'sea') assert.ok(adjacent.has(key(road.a, road.b)), road.id)
    }
  })

  it('전체 지도 임진강 나루는 출발 고을이 아닌 강 위에 있다', () => {
    const region = 'world'
    const geo = worldGeoOf(region)!
    const road = canonicalRealm(region).edges.k01!
    const crossing = ferryAt(region, road, 1, 1)!
    const { lon0, lon1, lat0, lat1 } = geo.proj
    const ll = [lon0 + crossing[0] * (lon1 - lon0), lat1 - crossing[1] * (lat1 - lat0)] as const
    assert.equal(road.kind, 'ford')
    assert.ok(!geo.onLand(...ll), '임진강 나루는 지금 바탕의 수면 위에 있어야 한다')
  })

  it('뭍 좌표와 굽기 해상도가 바뀌면 낡은 구역을 알아본다', () => {
    const region = 'gujibong'
    const realm = canonicalRealm(region)
    const coast = worldGeoOf(region)!.reliefLand!.rings[0] as Array<readonly [number, number]>
    const first = coast[0]!
    const original = zoneHash(region, realm)
    try {
      coast[0] = [first[0] + 0.01, first[1]]
      assert.notEqual(zoneHash(region, realm), original)
    } finally {
      coast[0] = first
    }
    assert.equal(zoneHash(region, realm), original)
    const coarse = bakeRegion('byeonhan-mini', 10).data
    const fine = bakeRegion('byeonhan-mini', 14).data
    assert.notDeepEqual(coarse.fill, fine.fill)
    assert.notEqual(coarse.hash, fine.hash)
  })

  it('자유판(빈 땅이 섞인 판)도 고을마다 구운 구역을 쓴다', () => {
    for (const region of ['yeongnam', 'south'] as const) {
      const r = startRegion(region, 3, regionNations(region)[0]!)
      for (const id of Object.keys(r.nodes)) assert.ok(ZONES[region]!.fill[id] !== undefined, `${region} ${id}`)
    }
  })

  it('긴 뭍 경계는 접점을 고정하고 양쪽 고을이 같은 굽이를 쓰며 도곽을 유지한다', () => {
    const area = territory(160, 96, 160, {
      seeds: [{ x: 35, y: 48, size: 1 }, { x: 125, y: 48, size: 1 }],
      rivers: [], rough: [], land: null,
    }, 20)
    const common = area.edges.filter(({ j }) => j !== -1)
    assert.equal(common.length, 1)
    const border = parsePoly(common[0]!.d)[0]!.pts
    assert.deepEqual([border[0], border.at(-1)].sort((a, b) => a![1] - b![1]), [[80, 0], [80, 96]])
    assert.ok(border.some(([x]) => x !== 80), '긴 변 중간에 굽이가 생겨야 한다')
    assert.ok(border.every(([x]) => Math.abs(x - 80) <= 2), '굽이는 격자 1/4칸 안에 있다')
    const joined = (points: readonly (readonly [number, number])[]) => points.map((point) => point.join(',')).join(';')
    for (const path of area.fills) {
      const points = parsePoly(path)[0]!.pts
      const ring = joined([...points, ...points])
      assert.ok(ring.includes(joined(border)) || ring.includes(joined([...border].reverse())))
    }
    for (const { d } of area.edges.filter(({ j }) => j === -1)) {
      assert.ok(parsePoly(d)[0]!.pts.some(([x]) => x === 0 || x === 160))
    }
  })

  it('열 판의 캔버스는 구운 바깥선과 같은 나라 경계선을 그리며 물 고리를 비운다', () => {
    class TestPath {
      readonly d: string
      constructor(d: string) { this.d = d }
    }
    const globals = {
      document: { createElement: () => ({ getContext: () => null }) },
      window: { devicePixelRatio: 1, clearTimeout: () => {} },
      location: { search: '?mapfx=0' },
      Path2D: TestPath,
    }
    const prior = Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const)
    for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true })
    const wrongBorders: string[] = []
    const wrongClip: string[] = []
    try {
      for (const region of REGION_IDS) {
        const r = canonicalRealm(region)
        delete r.known
        const z = ZONES[region]!
        const key = /data-cvkey="([^"]+)"/.exec(mapHtml(r, r.player, '/', [], ''))?.[1]
        assert.ok(key, region)
        const noOp = () => {}
        let ownFill = ''
        let land: string | undefined
        let landRule: string | undefined
        const strokes: string[] = []
        const context = {
          fillStyle: '', clearRect: noOp, setTransform: noOp, save: noOp, restore: noOp, setLineDash: noOp, drawImage: noOp,
          fill(path: TestPath) { if (this.fillStyle === MY_LAND) ownFill = path.d },
          clip(path: TestPath, rule?: string) { if (land === undefined) { land = path.d; landRule = rule } },
          stroke(path: TestPath) { strokes.push(path.d) },
        }
        const map = { dataset: { region, zl: 'near' } }
        const cv = { dataset: { cvkey: key }, clientWidth: 1000, closest: (sel: string) => sel === '.map' ? map : null, getContext: () => context }
        const wrap = { addEventListener: noOp, querySelector: () => cv }
        paintMapCanvas(wrap as unknown as HTMLElement)
        const owned = new Set(Object.keys(r.nodes).sort().filter((id) => r.nodes[id]!.owner === r.player))
        const expectedFill = [...owned].map((id) => z.fill[id]).join('')
        const expectedBorder = z.edge.filter(([a, b]) => owned.has(a) !== owned.has(b)).map(([, , d]) => d).join('')
        if (ownFill !== expectedFill || !strokes.includes(expectedBorder)) wrongBorders.push(region)
        if (land !== landClipD(region, z.w, z.h) || landRule !== 'evenodd') wrongClip.push(region)
      }
    } finally {
      for (const [key, descriptor] of prior) {
        if (descriptor === undefined) Reflect.deleteProperty(globalThis, key)
        else Object.defineProperty(globalThis, key, descriptor)
      }
    }
    assert.deepEqual({ wrongBorders, wrongClip }, { wrongBorders: [], wrongClip: [] })
  })

  it('국경 굽기 도구가 존재하지 않는 판을 다시 쓰기 전에 알려 준다', () => {
    const run = spawnSync(process.execPath, ['--experimental-strip-types', 'tools/bake-zones.ts', 'not-a-board', 'gujibong'], { encoding: 'utf8', windowsHide: true })
    assert.notEqual(run.status, 0)
    assert.match(run.stderr, /없는 판: not-a-board/)
    assert.equal(run.stdout, '')
  })

  it('지도 — 국경은 화면 px 굵기, 같은 나라 고을은 한 패스로 칠한다', () => {
    const r = startYeongnam(1, 'saro')
    delete (r as { known?: unknown }).known
    const h = mapHtml(r, 'saro', '/', [], '')
    assert.ok(/<path class="nb"[^>]*vector-effect="non-scaling-stroke"/.test(h), '나라 국경의 제 빛 선')
    assert.ok(/<g class="mine-edge"><path[^>]*vector-effect="non-scaling-stroke"/.test(h), '우리 땅 둘레')
    const terr = /<g class="terr"[^>]*>((?:<path d="[^"]*" fill="[^"]*" opacity="[^"]*"\/>)*)/.exec(h)
    assert.ok(terr !== null)
    const fills = terr[1]!.match(/<path /g) ?? []
    const owners = new Set(Object.values(r.nodes).map((n) => n.owner).filter((o) => o !== null))
    assert.equal(fills.length, owners.size, '나라마다 땅빛 패스 하나')
  })
})
