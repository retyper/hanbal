import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

type Point = readonly [number, number]
type Side = 'left' | 'right'
type Pose = {
  joints: Record<string, Point>
  frontArm: Side
  frontLeg: Side
  soles?: Partial<Record<Side, readonly [Point, Point]>>
}
const rigs = JSON.parse(readFileSync(new URL('../public/realm/omake/rigs.json', import.meta.url), 'utf8')) as {
  actors: Record<string, Record<string, Record<string, Pose>>>
}
const motions = JSON.parse(readFileSync(new URL('../public/realm/omake/motions.json', import.meta.url), 'utf8')) as {
  actors: { sprite: string; actions: Record<string, { id: number; flip: boolean }[]> }[]
}

test('every projected pose preserves anatomical limb identities independently of the camera layer', () => {
  for (const [name, actions] of Object.entries(rigs.actors)) {
    for (const [action, frames] of Object.entries(actions)) {
      for (const [index, pose] of Object.entries(frames)) {
        for (const side of ['left','right']) {
          for (const joint of ['Shoulder','Elbow','Hand','Knee','Foot']) {
            assert.ok(pose.joints[side + joint], name+' '+action+' '+index+' lacks '+side+joint)
          }
        }
        assert.ok(['left','right'].includes(pose.frontLeg) && ['left','right'].includes(pose.frontArm))
      }
    }
  }
})

test('Jumong plants his right boot and lowers the left knee through aim, release and recoil', () => {
  const frames = motions.actors.find(actor => actor.sprite === 'jumong')!.actions.skill!
  const checked = new Set<number>()
  let ground: number | undefined
  for (const [index, frame] of frames.entries()) {
    if (frame.id < 7 || frame.id > 17) continue
    const label = 'Jumong bow cel ' + frame.id
    const { joints, soles, frontLeg } = rigs.actors.jumong!.skill![String(index)]!
    const { leftFoot, leftKnee, rightFoot, rightKnee } = joints
    const forward = frame.flip ? -1 : 1
    assert.ok(leftFoot && leftKnee && rightFoot && rightKnee, label + ' lacks named leg landmarks')
    // The right thigh emerges in front of the coat. The left shin folds back
    // behind it while the same right boot stays on the floor.
    assert.equal(frontLeg, 'right', label + ' puts the rear leg in the near drawing layer')
    assert.ok((rightFoot[0] - leftFoot[0]) * forward > 40, label + ' swaps the planted and trailing boots')
    assert.ok((leftKnee[0] - leftFoot[0]) * forward > 0, label + ' reverses the rear shin')
    assert.ok((rightKnee[0] - leftKnee[0]) * forward > 0, label + ' swaps the knees')

    assert.ok(soles?.right, label + ' lacks a traced right heel and toe')
    const [heel, toe] = soles.right
    assert.ok((toe[0] - heel[0]) * forward >= 10, label + ' reverses or collapses the planted sole')
    assert.ok(Math.hypot(heel[0] - rightFoot[0], heel[1] - rightFoot[1]) <= 14, label + ' detaches the planted heel')
    ground ??= heel[1]
    assert.ok(Math.abs(heel[1] - ground) <= 2 && Math.abs(toe[1] - ground) <= 2, label + ' lifts the planted right boot')

    // The entry and recovery poses raise the knee. Frames 8–15 retain the
    // low left kneecap throughout nock, draw, release, and recoil.
    const kneeHeight = ground - leftKnee[1]
    if (frame.id >= 8 && frame.id <= 15) {
      assert.ok(kneeHeight >= 0 && kneeHeight <= 9, label + ' lifts the left knee before recovery')
    } else {
      assert.ok(kneeHeight >= 11, label + ' loses the entry or recovery knee lift')
    }
    checked.add(frame.id)
  }
  assert.deepEqual([...checked], [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17])
})
