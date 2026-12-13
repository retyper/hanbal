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

  // 형 12-14 「이거 국경들 제대로 그려진거 맞아?」 — 호수·강 조각마다 작은 고리가 떴고, 남은 쐐기 틈 때문에 국경이 두 줄로 갈라졌다
  it('땅 안의 호수와 좁은 강은 이웃이 나눠 갖고 고리를 남기지 않으며, 넓은 바다는 비워 둔다', () => {
    const sq = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    const inp = (holes: Array<Array<[number, number]>>) => ({
      seeds: [{ x: 80, y: 100, size: 1 }, { x: 240, y: 100, size: 1 }], rivers: [], rough: [], land: [sq(0, 0, 320, 200), ...holes], landParity: true as const,
    })
    const dry = territory(320, 200, 400, inp([]), 40)
    const lakes = territory(320, 200, 400, inp([sq(60, 40, 80, 60), sq(150, 90, 170, 110)]), 40) // 땅 속 호수 · 경계 위 호수
    for (const t of [dry, lakes]) {
      assert.ok(t.fills.every((d) => parsePoly(d).length === 1), '고을마다 고리 하나')
      assert.equal(t.edges.filter((e) => e.j === -1 && e.d.endsWith('Z')).length, 0, '물 조각의 닫힌 고리가 없다')
      assert.equal(t.edges.filter((e) => e.j !== -1).length, 1, '두 땅의 금은 한 줄')
    }
    const strait = territory(320, 200, 400, inp([sq(120, 0, 200, 200)]), 40)
    assert.equal(strait.edges.filter((e) => e.j !== -1).length, 0, '넓은 바다 너머와는 맞닿지 않는다')
  })

  it('열 판 모두 이웃한 두 고을이 같은 금을 쓰고, 땅 안에 뜬 고리가 없다', () => {
    for (const region of REGION_IDS) {
      const z = ZONES[region]!
      const rings = Object.entries(z.fill).map(([id, d]) => [id, parsePoly(d).map((p) => p.pts)] as const)
      const joined = new Map(rings.map(([id, ps]) => [id, ps.map((pts) => [...pts, ...pts].map((q) => q.join(',')).join(';')).join('|')]))
      const inside = (pts: ReadonlyArray<readonly [number, number]>, x: number, y: number): boolean => {
        let odd = false
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [ax, ay] = pts[i]!
          const [bx, by] = pts[j]!
          if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd
        }
        return odd
      }
      for (const [a, b, d] of z.edge) {
        const pts = parsePoly(d)[0]!.pts
        if (b !== '') {
          const one = pts.map((q) => q.join(',')).join(';')
          const two = [...pts].reverse().map((q) => q.join(',')).join(';')
          for (const id of [a, b]) assert.ok(joined.get(id)!.includes(one) || joined.get(id)!.includes(two), `${region} ${a}–${b}: ${id} 의 둘레가 이 금을 안 쓴다`)
        } else if (d.endsWith('Z')) {
          // 닫힌 바깥 고리는 섬이나 홀로 선 땅의 둘레뿐 — 제 땅이나 남의 땅에 둘러싸인 고리는 호수 찌꺼기다
          const [x, y] = pts[0]!
          const own = pts.map((q) => q.join(',')).sort().join(';')
          for (const [id, ps] of rings) for (const ring of ps) {
            if (ring.map((q) => q.join(',')).sort().join(';') === own) continue
            assert.ok(!inside(ring, x, y), `${region} ${a}: ${id} 땅 안에 뜬 고리 (${x}, ${y})`)
          }
        }
      }
    }
  })

  // 형이 처음 여는 변한 판의 국경이 자로 그은 사다리꼴이었다 (12-14)
  it('열 판 모두 폰 기본 배율에서 100px 넘게 곧은 국경이 없다', () => {
    // 폰 가로(1000×428) 기본 배율에서 잰 지도 폭(px)
    const shown: Record<string, number> = {
      tutorial: 1076, mahan: 956, jumong: 1039, seorabeol: 1443, gujibong: 956, daemusin: 956, 'byeonhan-mini': 956, yeongnam: 1658, south: 1533, world: 2002,
    }
    const ruled: string[] = []
    for (const region of REGION_IDS) {
      const z = ZONES[region]!
      const px = shown[region]! / z.w
      assert.ok(px > 0, `${region} 의 화면 폭을 적어 둔다`)
      const off = ([x, y]: readonly [number, number]): boolean => x <= 0 || y <= 0 || x >= z.w || y >= z.h // 그림 밖은 화면에 없다
      for (const [a, b, d] of z.edge) {
        const p = parsePoly(d)[0]!.pts
        for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
          const dx = p[j]![0] - p[i]![0]
          const dy = p[j]![1] - p[i]![1]
          const len = Math.hypot(dx, dy)
          if (len * px <= 100 || (off(p[i]!) && off(p[j]!))) continue
          let bow = 0
          for (let k = i + 1; k < j; k++) bow = Math.max(bow, Math.abs((p[k]![0] - p[i]![0]) * dy - (p[k]![1] - p[i]![1]) * dx) / len)
          if (bow * px < 1.5) ruled.push(`${region} ${a}|${b} ${(len * px).toFixed(0)}px`)
        }
      }
    }
    assert.deepEqual([...new Set(ruled)], [])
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
    const brokenLine: string[] = [] // 금은 뭍으로 자르지 않는다 — 강 위와 바닷가에서 조각나지 않게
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
        const clippedStrokes: string[] = []
        const clips: string[][] = [[]]
        const context = {
          fillStyle: '', clearRect: noOp, setTransform: noOp, setLineDash: noOp, drawImage: noOp,
          fill(path: TestPath) { if (this.fillStyle === MY_LAND) ownFill = path.d },
          save() { clips.push([...clips.at(-1)!]) },
          restore() { if (clips.length > 1) clips.pop() },
          clip(path: TestPath, rule?: string) { clips.at(-1)!.push(path.d); if (land === undefined) { land = path.d; landRule = rule } },
          stroke(path: TestPath) { strokes.push(path.d); if (clips.at(-1)!.includes(land ?? '')) clippedStrokes.push(path.d) },
        }
        const map = { dataset: { region, zl: 'near' } }
        const cv = { dataset: { cvkey: key }, clientWidth: 1000, closest: (sel: string) => sel === '.map' ? map : null, getContext: () => context }
        const wrap = { addEventListener: noOp, querySelector: () => cv }
        paintMapCanvas(wrap as unknown as HTMLElement)
        const owned = new Set(Object.keys(r.nodes).sort().filter((id) => r.nodes[id]!.owner === r.player))
        const expectedFill = [...owned].map((id) => z.fill[id]).join('')
        const expectedBorder = z.edge.filter(([a, b]) => owned.has(a) !== owned.has(b)).map(([, , d]) => d).join('')
        if (ownFill !== expectedFill || !strokes.includes(expectedBorder)) wrongBorders.push(region)
        if (clippedStrokes.includes(expectedBorder)) brokenLine.push(region)
        if (land !== landClipD(region, z.w, z.h) || landRule !== 'evenodd') wrongClip.push(region)
      }
    } finally {
      for (const [key, descriptor] of prior) {
        if (descriptor === undefined) Reflect.deleteProperty(globalThis, key)
        else Object.defineProperty(globalThis, key, descriptor)
      }
    }
    assert.deepEqual({ wrongBorders, wrongClip }, { wrongBorders: [], wrongClip: [] })
    assert.deepEqual(brokenLine, [])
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
