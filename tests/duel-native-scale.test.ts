import {test} from 'node:test'
import assert from 'node:assert/strict'
import {combatPlateScale, snapCelOrigin} from '../src/raid/hero-registration.ts'
import {basicFrame, basicRecoveryFrame} from '../src/raid/basic-motion.ts'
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

test('아라 평타의 두 회수 칸에서 원본 대기 칸으로 정착한다', () => {
  for (const row of [0, 1]) {
    const swing = { started: 0, duration: 100, contact: 40, angle: 0, target: 0, face: -1, row, released: true }
    const impact = basicFrame(swing, 40)
    const followThrough = basicFrame(swing, 75)
    const recovery = basicFrame(swing, 95)
    assert.equal(impact, row * 8 + 4)
    assert.equal(followThrough, row * 8 + 6)
    assert.equal(recovery, row * 8 + 7)
    assert.equal(basicRecoveryFrame('ara', impact), null)
    assert.equal(basicRecoveryFrame('ara', followThrough), null)
    assert.equal(basicRecoveryFrame('ara', recovery), 0)
    assert.equal(basicRecoveryFrame('sori', recovery), null)
    assert.equal(basicRecoveryFrame('gaon', recovery), null)
  }
})


test('pixel cels align their painted origin after DPR, mirroring and camera translation', () => {
  for (const facing of [-1, 1]) {
    for (const dpr of [1, 1.5, 2]) {
      const m = {a: facing * dpr, b: 0, c: 0, d: dpr, e: 290.245, f: 199.725}
      const x = -104 * 1.38, y = -150 * 1.38
      const left = m.a * x + m.e, top = m.d * y + m.f
      const canvas = {
        getTransform: () => m as DOMMatrix,
        translate(dx: number, dy: number) { m.e += m.a * dx; m.f += m.d * dy },
      }
      snapCelOrigin(canvas, x, y)
      assert.ok(Math.abs(m.a * x + m.e - Math.round(left)) < 1e-8)
      assert.ok(Math.abs(m.d * y + m.f - Math.round(top)) < 1e-8)
      m.b = 0.2
      const pivot = [m.e, m.f]
      snapCelOrigin(canvas, x + 0.35, y + 0.75)
      assert.deepEqual([m.e, m.f], pivot)
    }
  }
})
