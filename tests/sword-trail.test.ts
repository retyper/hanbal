import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  basicSwordTrailProgress, drawSwordTrail, signatureSwordTrailProgress, swordTrailGeometry,
  type SwordTrailFrame,
} from '../src/duel/sword-trail.ts'
import { basicFrame } from '../src/raid/basic-motion.ts'
import { classicSignature, releaseCel, signatureCel, signatureMoves } from '../src/raid/signature-moves.ts'

function frame(id: number, kind: 'basic' | 'skill' = 'basic', flip = false): SwordTrailFrame {
  const [w, h, cols] = kind === 'basic' ? [208, 160, 8] : [256, 256, 4]
  return {
    id, flip, source: kind === 'basic' ? 'raid/basic-ara.webp' : '/realm/raid/ult-ara.webp',
    crop: [id % cols * w, Math.floor(id / cols) * h, w, h],
    rect: [-w / 2, -h, w, h],
  }
}

test('slash trails lead with the blade in the actual A and B contact cels', () => {
  const poses = JSON.parse(readFileSync(new URL('../tools/sprite-kit/weapon-basic-poses.json', import.meta.url), 'utf8'))
  for (const id of [4, 12]) {
    const current = frame(id)
    const trail = swordTrailGeometry(current, .22)
    assert.ok(trail && trail.sections.length >= 5)
    const origin = current.rect
    const [root, tip] = poses.ara[id].w.slice(-2)
    assert.deepEqual(trail.blade, {
      root: [origin[0] + root[0] + .5, origin[1] + root[1] + .5],
      tip: [origin[0] + tip[0] + .5, origin[1] + tip[1] + .5],
    })
    assert.deepEqual(trail.sections.at(-1), trail.blade)
    const previous = trail.sections.at(-2)!
    const opening = trail.sections[0]!
    assert.ok(opening.tip[0] < trail.blade.tip[0], 'both advance over the full sweep')
    if (id === 4) {
      assert.ok(trail.blade.tip[1] > opening.tip[1] + 25, 'A descends throughout the main cut')
      assert.ok(previous.tip[1] - trail.blade.tip[1] < 5, 'A follows through just past its lowest point')
    } else {
      assert.ok(opening.tip[0] > opening.root[0] && opening.tip[1] > opening.root[1], 'B begins low and forward')
      assert.ok(trail.sections.every((section, i) => i === 0 || section.tip[1] < trail.sections[i - 1]!.tip[1]),
        'B tip continuously rises until contact')
      assert.ok(trail.blade.tip[0] >= previous.tip[0] && trail.blade.tip[0] - previous.tip[0] < 1, 'B finishes almost vertically')
    }
  }
})

test('mirroring reflects all of the blade sweep inside the actual draw rectangle', () => {
  const rightFrame = { ...frame(12), rect: [13, -90, 104, 80] as const }
  const leftFrame = { ...rightFrame, flip: true }
  const right = swordTrailGeometry(rightFrame, .4)!
  const left = swordTrailGeometry(leftFrame, .4)!
  assert.equal(right.sections.length, left.sections.length)
  for (const [n, blade] of right.sections.entries()) {
    assert.ok(Math.abs(left.sections[n]!.tip[0] - (130 - blade.tip[0])) < 1e-9)
    assert.ok(Math.abs(left.sections[n]!.root[0] - (130 - blade.root[0])) < 1e-9)
    assert.equal(left.sections[n]!.tip[1], blade.tip[1])
    assert.equal(left.sections[n]!.root[1], blade.root[1])
  }
})

test('trail ignores neutral, preparation, tucked recovery, stale poses and a mismatched crop', () => {
  for (const id of [0, 1, 2, 3, 6, 7, 8, 9, 10, 14, 15]) assert.equal(swordTrailGeometry(frame(id)), null)
  for (const id of [0, 4, 10, 14, 16, 17, 18, 23]) assert.equal(swordTrailGeometry(frame(id, 'skill')), null)
  assert.equal(swordTrailGeometry(frame(4), 1), null)
  assert.equal(swordTrailGeometry({ ...frame(4), source: 'raid/basic-daeso.webp' }), null)
  assert.equal(swordTrailGeometry({ ...frame(4), crop: frame(12).crop }), null)
  const early = swordTrailGeometry(frame(4), .05)!
  const late = swordTrailGeometry(frame(4), .8)!
  assert.deepEqual(early.blade, late.blade)
  assert.ok(late.alpha < early.alpha)
  assert.notDeepEqual(early.sections[0], late.sections[0], 'the last sliver still touches the blade')
})

test('eligible signature cels use the metal base and tip, including the fast lunge', () => {
  const poses = JSON.parse(readFileSync(new URL('../tools/sprite-kit/weapon-skill-poses.json', import.meta.url), 'utf8'))
  for (const id of [11, 12, 13, 15]) {
    const current = frame(id, 'skill')
    const trail = swordTrailGeometry(current, .15)
    assert.ok(trail)
    const [base, tip] = poses.ara[id].w.slice(-2)
    const [x, y] = current.rect
    assert.deepEqual(trail.blade, {
      root: [x + base[0] + .5, y + base[1] + .5],
      tip: [x + tip[0] + .5, y + tip[1] + .5],
    })
  }
})

test('elapsed helpers match real frame windows during attack and classic signature playback', () => {
  const swing = { started: 8, duration: .55, contact: .55 * .43, angle: 0, target: 0, face: 1, row: 0, released: false }
  const expected = [0, .24 * swing.contact, .56 * swing.contact, .81 * swing.contact, swing.contact + 1e-8,
    swing.contact + .14 * (swing.duration - swing.contact) + 1e-8, swing.contact + .42 * (swing.duration - swing.contact) + 1e-8]
  for (const [cel, elapsed] of expected.entries()) {
    const time = swing.started + elapsed + 1e-8
    assert.equal(basicFrame(swing, time), cel)
    assert.ok(basicSwordTrailProgress(swing, time) < .00001)
  }
  assert.equal(basicSwordTrailProgress(swing, swing.started + swing.duration + 1), 1)

  const { frames, end } = signatureMoves.sword
  for (const classic of [false, true]) {
    const [oldContact, oldEnd] = classicSignature.sword
    const contact = frames[releaseCel]
    for (const id of [11, 12, 13, 14]) {
      const onset = frames[id]!
      const elapsed = !classic ? onset : onset <= contact ? onset * oldContact / contact :
        oldContact + (onset - contact) * (oldEnd - oldContact) / (end - contact)
      assert.equal(signatureCel('sword', elapsed, classic), id)
      assert.ok(signatureSwordTrailProgress(elapsed, classic) < .00001)
    }
  }
})

test('off-target drawing uses only the rendered attack, with no paint in reduced mode or neutral', () => {
  let stroke = 0
  let depth = 0
  const ctx = {
    globalAlpha: .8,
    save: () => { depth++ },
    restore: () => { depth-- },
    beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, closePath: () => {},
    fill: () => assert.fail("a slash should leave the inner space open"), stroke: () => { stroke++ },
  } as unknown as CanvasRenderingContext2D
  assert.equal(drawSwordTrail(ctx, frame(4), .3, true), false)
  assert.equal(drawSwordTrail(ctx, frame(0)), false)
  assert.equal(stroke, 0)
  assert.equal(drawSwordTrail(ctx, frame(4)), true)
  assert.ok(stroke > 0)
  assert.equal(depth, 0)
})

test('the low sweep of Ara B stays above her soles while the blade travels forward', () => {
  const pose = {...frame(11),rect:[0,0,208,160] as const}
  for (const progress of [0,.2,.48,.7]) {
    const trail=swordTrailGeometry(pose,progress)!
    assert.ok(trail.sections.every(cel=>cel.tip[1]<=148), 'low tip crosses the ground')
  }
})

test('Ara keeps the grip and blade on the same straight axis through her rising cut', () => {
  const poses = JSON.parse(readFileSync(new URL('../tools/sprite-kit/weapon-basic-poses.json', import.meta.url), 'utf8'))
  for (const id of [8, 9, 10, 11, 12, 13, 14, 15]) {
    const [grip, guard, tip] = poses.ara[id].w as [number, number][]
    const hiltX = guard![0] - grip![0], hiltY = guard![1] - grip![1]
    const bladeX = tip![0] - guard![0], bladeY = tip![1] - guard![1]
    const alignment = (hiltX * bladeX + hiltY * bladeY) / (Math.hypot(hiltX, hiltY) * Math.hypot(bladeX, bladeY))
    assert.ok(alignment > .95, `frame ${id}: grip bends away from the blade (${alignment})`)
  }
})

