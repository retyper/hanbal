import {test} from 'node:test'
import assert from 'node:assert/strict'
import {combatPlateScale} from '../src/raid/hero-registration.ts'
import {SPRITE_PX} from '../src/realm/data/spritePx.ts'

test('four native combat plates preserve idle pixels at phone and desktop scale',()=>{
  for (const actor of ['jumong','base-g-38-chopal-palmae','gaon','malgalgi']) {
    for (const scale of [1,2]) {
      const body = SPRITE_PX['gen-'+actor]!.bodyPx * scale
      assert.equal(combatPlateScale(actor,scale,body),scale,actor)
    }
  }
  assert.equal(combatPlateScale('ara',1,135),1.35)
})
