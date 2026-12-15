import { G_FORD, G_HIGH, G_MUD, G_PLAIN, G_SHALLOW, G_WOOD } from '../../src/field/types.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {worldGeoOf,lonLatOf,placeOf,regionNations,startRegion,REGION_IDS} from '../../src/realm/data/regions/index.ts'
import {fieldMapForSite,mapFor} from '../../src/field/map.ts'
import { drawTerrain } from '../../src/field/viewTerrain.ts'
import { approachBend } from '../../src/realm/data/regions/field-approach.ts'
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

test('the painted landing shows the real shallow-water width on either shore', () => {
  const shoreline = { complete:true, naturalWidth:128 }
  const art = { pieces:new Map([['riverfort:shore',shoreline]]) } as unknown as Parameters<typeof drawTerrain>[4]
  const target = { kind:'port', tags:['palisade'] } as const
  for (const kind of ['sea','mudflat'] as const) for (const defender of [0,1] as const) {
    const map = fieldMapForSite(target,{kind,tags:[]},defender)!
    const fills: [number,number,number,number][] = []
    const layer = { width:0, height:0, getContext: () => ({
      fillStyle:'', fillRect:(x:number,y:number,w:number,h:number) => fills.push([x,y,w,h]),
      drawImage:() => {},
    }) }
    const prior = Object.getOwnPropertyDescriptor(globalThis, 'document')
    Object.defineProperty(globalThis, 'document', { value:{ createElement:()=>layer }, configurable:true })
    try {
      const movie = { ...map, mapU:map.u, mapW:map.w, hills:[], deco:[], monsoon:false }
      drawTerrain({drawImage() {}} as unknown as CanvasRenderingContext2D,
        movie as unknown as Parameters<typeof drawTerrain>[1], map.u*8, map.w*8, art)
    } finally {
      if (prior) Object.defineProperty(globalThis, 'document', prior)
      else Reflect.deleteProperty(globalThis, 'document')
    }
    const row = Math.floor(map.w/3)
    const actual = fills.filter(([x,y,w,h]) => w===8 && h===8 && y===row*8 && map.cells[x/8*map.w+row]===G_SHALLOW)
    assert.equal(actual.length, kind==='sea' ? 4 : 9, kind+': '+defender)
    const mid = map.u*4
    assert.ok(actual.every(([x])=>defender===0 ? x>mid : x<mid), kind+': mirrored landing')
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

test('a forest approach retains outlying woodland at a fortified settlement', () => {
  const node = {id:'fort-in-the-woods',kind:'fort',tags:['palisade','pines']} as const
  const edge = {id:'wooded-road',kind:'forest',tags:[],a:'from',b:node.id} as const
  const map = fieldMapForSite(node,edge,1)!
  assert.ok(map.cells.includes(G_WOOD))
  const fort = map.fort!
  assert.ok(map.pieces.some(p=>p.kind==='gate'))
  for (const [from,to] of fort.sidePasses ?? []) {
    for (let v=from; v<to; v++) assert.ok(map.pieces.some(p=>p.weak===true&&p.u0===fort.wall&&v>=p.v0&&v<p.v1),'샛길은 숲이 아니라 얕은 목책 (12-15)')
  }
})

test('site woods follow the chosen route and leave both deployments and a connecting corridor open', () => {
  const node = {id:'woods',kind:'village',tags:[]} as const
  const from = {id:'route-west',kind:'forest',tags:[],a:'west',b:node.id} as const
  const other = {...from,id:'route-south',a:'south'}
  const a = fieldMapForSite(node,from,1)!
  const a2 = fieldMapForSite(node,from,1)!
  const b = fieldMapForSite(node,other,1)!
  assert.deepEqual(a.cells,a2.cells)
  assert.notDeepEqual(a.cells,b.cells)
  for (const camp of a.camps) {
    for(let v=camp.v-camp.spread/2; v<camp.v+camp.spread/2; v++) assert.equal(a.cells[camp.u*a.w+v],G_PLAIN)
  }
  for(let u=a.camps[0].u; u<=a.camps[1].u; u++) assert.equal(a.cells[u*a.w+a.camps[0].v],G_PLAIN)
})

test('wetland follows a real crossing without filling fords or camp space', () => {
  const node = {id:'wet-village',kind:'village',tags:['reeds','shallows']} as const
  const edge = {id:'ford-road',kind:'ford',tags:['reeds']} as const
  for (const side of [0,1] as const) {
    const map = fieldMapForSite(node,edge,side,'road','none',5)!
    assert.ok(map.cells.includes(G_MUD))
    assert.ok(map.river?.fords.some(([a,b])=>a<=map.w/2+5 && b>=map.w/2+5))
    const river = map.river!
    for (const [a,b] of river.fords) {
      for (let v=a; v<b; v++) assert.equal(map.cells[river.lo*map.w+v],G_FORD)
    }
    for (const camp of map.camps) assert.equal(map.cells[camp.u*map.w+camp.v],G_PLAIN)
  }
})

test('the authored approach bends the tactical road in the same direction', () => {
  const region = 'byeonhan-mini'
  const realm = startRegion(region,7,regionNations(region)[0]!)
  const edge = realm.edges.e07!
  const bend = approachBend(region,edge,edge.b)
  assert.equal(bend,-4)
  assert.equal(approachBend(region,edge,edge.a),-bend)
  const map = fieldMapForSite(realm.nodes[edge.b]!,edge,1,'road','none',bend)!
  const u = Math.floor((map.camps[0].u+map.camps[1].u)/2)
  const road = map.approachTrail?.[u]
  assert.ok(road && road.y < map.w/2-3)
  assert.equal(map.cells[u*map.w+Math.round(road.y)],G_PLAIN)
})
