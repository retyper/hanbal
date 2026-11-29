import assert from 'node:assert/strict'
import test from 'node:test'
import { phoneMiniOccludesEnemy } from '../../src/field/mainMini.ts'
import { toField } from '../../src/field/viewCamera.ts'
import { P } from '../../src/tune/params.ts'

const view = { w: 844, h: 390 }
const cam = { x: 1920, y: 2030, zoom: .32, level: 1 }
const mini = { left: 744, right: 836, top: 58, bottom: 150 }

function squad(x: number, y: number, side = 1 as 0 | 1, men = 40) {
  const p = toField(cam, view, x, y)
  const unit = P.field.unit / P.field.cellPx
  return { side, men, u: p.x * unit, v: p.y * unit, bd: P.field.unit * 2, bw: P.field.unit * 2 }
}

test('phone mini protects a visible enemy even when its centre is outside the map', () => {
  assert.equal(phoneMiniOccludesEnemy([squad(776,110)], cam, view, mini),true)
  assert.equal(phoneMiniOccludesEnemy([squad(739,156)], cam, view, mini),true)
  assert.equal(phoneMiniOccludesEnemy([squad(776,180)], cam, view, mini),false)
})

test('mini returns when enemy formations clear its edge and ignores dead or friendly troops', () => {
  assert.equal(phoneMiniOccludesEnemy([squad(771,110,0),squad(769,101,1,0)], cam, view, mini),false)
  assert.equal(phoneMiniOccludesEnemy([squad(600,100)], cam, view, mini),false)
  assert.equal(phoneMiniOccludesEnemy([squad(718,100)], cam, view, mini,6),true)
})
