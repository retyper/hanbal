import { G_HIGH, G_WOOD } from '../../src/field/types.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {worldGeoOf,lonLatOf,placeOf,regionNations,startRegion,REGION_IDS} from '../../src/realm/data/regions/index.ts'
import {fieldMapForSite,mapFor} from '../../src/field/map.ts'
import {CHAPTER_FERRIES,CHAPTER_ROUTES} from '../../src/realm/data/regions/chapter-routes.ts'

test('the two free maps share the geographic renderer and their sites are inside the map', () => {
  for (const region of REGION_IDS) assert.ok(worldGeoOf(region)?.base,region)
  for (const region of ['byeonhan-mini','yeongnam'] as const) {
    const geo = worldGeoOf(region)
    assert.ok(geo?.base)
    const realm = startRegion(region, 7, regionNations(region)[0]!)
    for (const node of Object.values(realm.nodes)) {
      const point = placeOf(region,node.id)
      assert.ok(point,node.id)
      assert.ok(geo.pos(...point).every(ratio=>ratio>=0&&ratio<=1),node.id)
    }
  }
  assert.equal(lonLatOf('byeonhan-mini','our-cap'),undefined,'legacy travel time retains its original scale')
})

test('a coastal assault uses the same land approach in site practice as in a campaign', () => {
  for (const defender of [0,1] as const) {
    const target = {id:'test-port',kind:'port',tags:['palisade']} as const
    const sea = fieldMapForSite(target,{kind:'sea',tags:[]},defender)
    const mud = fieldMapForSite(target,{kind:'mudflat',tags:[]},defender)
    assert.ok(sea?.fort&&sea.shore?.kind==='sea')
    assert.ok(mud?.fort&&mud.shore?.kind==='mudflat')
    assert.equal(sea.river,undefined)
    assert.equal(sea.shore.side,1-defender)
    assert.equal(sea.cells[(defender===1?0:sea.u-1)*sea.w+3],2)
    assert.equal(sea.cells[80*sea.w+80],0)
    assert.ok(sea.deco?.some(piece=>piece.k==='boat-beached'))
    assert.ok(mud.cells.includes(6))
    assert.equal(sea.fort.side,defender)
    assert.equal(mud.fort.side,defender)
  }
})

test('small Byeonhan has a geographic route for each road and keeps its ferry', () => {
  const region = 'byeonhan-mini'
  const realm = startRegion(region,7,regionNations(region)[0]!)
  assert.deepEqual(Object.keys(CHAPTER_ROUTES[region]!).sort(),Object.keys(realm.edges).sort())
  assert.ok(Object.keys(CHAPTER_FERRIES[region]!).every(key=>realm.edges[key]?.kind==='ford'))
  assert.ok(Object.keys(CHAPTER_FERRIES[region]!).length>0)
})

test('site ground follows terrain on the approach and retains the open sea encounter', () => {
  const village = {kind:'village',tags:[]} as const
  assert.equal(fieldMapForSite(village,{kind:'forest',tags:[]},1)?.rule,'meet')
  assert.equal(fieldMapForSite(village,{kind:'pass',tags:[]},1)?.rule,'high')
  assert.ok(fieldMapForSite(village,{kind:'field',tags:['shallows']},1)?.river)
  const fort = {kind:'fort',tags:['earthwall','moat','palisade']} as const
  const night = fieldMapForSite(fort,{kind:'field',tags:[]},0,'night','success')
  assert.equal(night?.rule,'ambush')
  assert.ok(night.fort?.earth&&night.fort.moat!==null)
  assert.equal(mapFor({edgeKind:'sea',nodeKind:'field',tags:{},approach:'march',ambush:'none',water:true,field:true})?.rule,'sea')
})

test('site scenery distinguishes a mine and ritual grove with an open approach', () => {
  const edge = {kind:'field',tags:[]} as const
  const grove = fieldMapForSite({id:'test-grove',kind:'sodo',tags:[]},edge,1)
  const mine = fieldMapForSite({id:'test-mine',kind:'ironMine',tags:['iron']},edge,1)
  assert.ok(mine && grove)
  assert.equal(mine.rule,'high')
  assert.ok(mine.cells.includes(G_HIGH)) // Upper bench is part of the battlefield.
  assert.ok(grove.cells.includes(G_WOOD)) // The shrine is surrounded by woods.
  assert.ok(mine.deco?.some(piece=>piece.k==='town-smithy'))
  assert.ok(grove?.deco?.some(piece=>piece.k==='sotdae'))
  assert.equal(grove.cells[80*grove.w+80],0)
  assert.equal(mine.cells[80*mine.w+80],0)
})
