import test from 'node:test'
import assert from 'node:assert/strict'
import { P } from '../../src/tune/params.ts'
import { fieldBowDistance } from '../../src/field/bowRange.ts'
import { fortMap } from '../../src/field/map.ts'
import { plainSetup, siteSeasons } from '../../src/field/scenario.ts'
import { createField } from '../../src/field/sim.ts'
import { readField } from '../../src/field/viewRead.ts'
import type { Clocked } from '../../src/realm/calendar.ts'
import type { FieldSeason } from '../../src/field/types.ts'

test('저장 고을의 이른 여름, 장마, 겨울, 옛 계절 시계, 명시적 철을 공성 판정과 화면에 일치시킨다', () => {
 const cases: [Clocked,FieldSeason,boolean,FieldSeason?][]=[
   [{clock:'month',season:3},'summer',false],[{clock:'month',season:4},'summer',true],
   [{clock:'month',season:5},'summer',true],[{clock:'month',season:9},'winter',false],
   [{season:1},'summer',true],[{season:3},'winter',false],[{clock:'month',season:3},'spring',false,'spring'],
 ]
 for(const [clock,visible,rain,override] of cases) for(const mvp of [true,false]){
   const setup={...plainSetup(7,1200,true,fortMap(1,true,true,true)),mvp,...siteSeasons(clock,override)}
   for(let game=0;game<2;game++){
     const s=createField(setup), view=readField(s)
     assert.equal(view.season,visible)
     assert.equal(view.monsoon,rain)
     assert.ok(view.seasonalFort && view.seasonalRiver)
     const flat={u:0,v:0}
     assert.equal(fieldBowDistance(s,flat,flat),Math.trunc(P.field.bowRangeCells*P.field.unit*(rain?P.field.mvpRainBowPermille:1000)/1000))
   }
 }
 assert.deepEqual(siteSeasons(undefined),{})
})
