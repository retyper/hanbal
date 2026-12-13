import assert from 'node:assert/strict'
import { test } from 'node:test'
import { refreshSavedRoutes, startRegion } from '../../src/realm/data/regions/index.ts'
import { isCoast, migrateLimit } from '../../src/realm/economy.ts'
import { advance, neighbors } from '../../src/realm/season.ts'
import { pathOf } from '../../src/ui/realm/turnplay.ts'

test('위례와 한강 나루 사이의 배와 들길은 별도 행군 명령이고 위례에는 천일염이 생기지 않는다', () => {
  const r = startRegion('mahan', 7, 'baekje')
  const land = r.edges.h01!
  const water = r.edges.h14
  assert.ok(water && water.kind === 'sea' && water.waterway === 'river')
  assert.deepEqual(new Set([land.a, land.b]), new Set([water.a, water.b]))
  assert.equal(isCoast(r, land.a), false)
  assert.equal(isCoast(r, land.b), false)
  assert.equal(isCoast(r, 'mh-asan'), true)
  assert.equal(neighbors(r, land.a).filter(id => id === land.b).length, 1)
  for (const edge of [land, water]) {
    const result = advance(r, [{kind:'march', army:'a-mh-us', edge:edge.id, ambush:false}])
    assert.ok(result.report.lines.some(l => l.kind === 'arrive' && l.army === 'a-mh-us' && l.node === land.b && l.edge === edge.id))
    assert.equal(result.next.armies['a-mh-us']?.at, land.b)
  }
})

test('같은 두 고을의 겨울 고개가 막혀도 열린 뱃길로 이주할 수 있다', () => {
  const r = startRegion('mahan', 7, 'baekje')
  r.season = 9
  const land = r.edges.h01!
  r.edges.h01 = { ...land, kind:'pass' }
  r.edges.h14 = { ...land, id:'h14', kind:'sea', waterway:'river' }
  assert.ok(migrateLimit(r, r.player, land.a, land.b) > 0)
})

test('두 고을 사이의 행군 연출은 고른 배의 항로를 따른다', () => {
  const pts = pathOf({
    pos: (id) => id === 'a' ? [0,0] : [1,0],
    route: (_a, _b, id) => id === 'water' ? [[0,0],[0.5,0.5],[1,0]] : [[0,0],[1,0]],
  }, {node:'a'}, {node:'b', edge:'water'})
  assert.ok(pts?.some(([,y]) => y >= 0.49))
})

test('옛 저장에 빠진 항로를 한 번만 연결하고 행군 중인 군대의 남은 달을 보존한다', () => {
  const r = startRegion('mahan', 7, 'baekje')
  delete r.edges.h14
  const { coastalEnd, ...original } = r.edges.h08!
  assert.equal(coastalEnd, 'mh-asan')
  r.edges.h08 = original
  const oldDistances = { ...r.roadKm }
  delete oldDistances.h14
  const army = r.armies['a-mh-us']!
  army.march = { from:'mh-wirye-cap', to:'mh-hannaru', edge:'h01', left:2, ambush:false }
  const refreshed = refreshSavedRoutes({ ...r, roadKm: oldDistances })
  assert.equal(refreshed.edges.h14?.waterway, 'river')
  assert.equal(refreshed.edges.h08?.coastalEnd, coastalEnd)
  assert.ok((refreshed.roadKm?.h14 ?? 0) > 0)
  assert.deepEqual(refreshed.armies['a-mh-us']?.march, army.march)
  assert.deepEqual(refreshSavedRoutes(refreshed), refreshed)
  assert.equal(r.edges.h14, undefined)
})

test('서로 반대쪽에서 배로 오면 수상에서 만나고 한쪽이 들길을 쓰면 지나친다', () => {
  const headOn = (second: string) => {
    const r = startRegion('mahan', 7, 'baekje')
    r.armies['a-mh-front']!.at = 'mh-hannaru'
    r.nodes['mh-hannaru']!.owner = 'mokji'
    return advance(r, [
      {kind:'march', army:'a-mh-us', edge:'h14', ambush:false},
      {kind:'march', army:'a-mh-front', edge:second, ambush:false},
    ]).report.lines.filter(line => line.kind === 'battle' && line.field)
  }
  assert.equal(headOn('h01').length, 0)
  assert.ok(headOn('h14').some(line => line.kind === 'battle' && line.edge === 'h14'))
})
