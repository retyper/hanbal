import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mapSquad } from '../../src/ui/realm/map-unit.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { mapHtml } from '../../src/ui/realm/mapview.ts'
import { menN } from '../../src/i18n/heads.ts'
test('unit tokens omit portrait and flag but retain army selection and count',()=>{
 const r=startRegion('byeonhan-mini',7,'us'),a=Object.values(r.armies)[0]!
 const html=mapHtml(r,r.player,'/realm/',[],'',null,[{army:a.id,node:a.at,men:321,sel:false,going:false,img:'portrait-to-remove.jpg',squad:mapSquad(['spear'],undefined,'/realm/')}])
 const token=html.match(/<button class="tok[\s\S]*?<\/button>/)![0]
 assert.ok(token.includes('data-army="'+a.id+'"'));assert.ok(token.includes(menN(321)), '병사 수는 보이는 눈금으로 (i18n/heads.ts)')
 assert.ok(!token.includes('portrait-to-remove'));assert.ok(!token.includes('class="flag"'))
})
test('지도 군대의 사기 막대는 사기 100%부터 가득 찬다', () => {
  const r = startRegion('byeonhan-mini', 7, 'us')
  const a = Object.values(r.armies)[0]!
  for (const [morale, fill] of [[0.65, '0.65'], [1, '1.00'], [1.18, '1.00']] as const) {
    const html = mapHtml(r, r.player, '/realm/', [], '', null, [
      { army:a.id, node:a.at, men:321, sel:false, going:false, img:'unit.png', morale },
    ])
    const token = html.match(/<button class="tok[\s\S]*?<\/button>/)?.[0]
    assert.ok(token?.includes(`style="--p:${fill}"`), `사기 ${morale * 100}%일 때 채움 ${fill}`)
  }
})
test('map army uses one commander, awakening variant, or a single ordinary soldier',()=>{
 const base=Object.values(startRegion('byeonhan-mini',7,'us').heroes)[0]!
 assert.equal(mapSquad(['spear','bow'],undefined,'/realm/').length,1)
 assert.equal(mapSquad(['spear'],{...base,id:'tut-haebi'},'/realm/')[0]!.src,'/realm/anim-px/gen-haebi.png')
 assert.equal(mapSquad(['spear'],{...base,id:'tut-haebi',ascended:true},'/realm/')[0]!.src,'/realm/anim-px/gen-aw1-haebi.png')
 assert.ok(mapSquad([],undefined,'/realm/')[0]!.src.endsWith('/spear.png'))
 assert.ok(mapSquad(['boat'],undefined,'/realm/')[0]!.src.endsWith('/marine.png'))
})
