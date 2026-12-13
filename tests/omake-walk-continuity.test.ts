import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

type Point = readonly [number, number]
type Sole = readonly [Point, Point]
type Side = 'right' | 'left'
type Joints = readonly [
  Point, Point, Point,
  Point, Point, Point, Point, Point, Point,
  Point, Point, Point, Point,
]
type Pose = { j: Joints; w: Point[]; soles?: Partial<Record<Side, Sole>> }

const walkIds = ['4', '5', '6', '7', '8', '9', '10', '11'] as const
type WalkId = typeof walkIds[number]
type ActorPoses = { walk: Record<WalkId, Pose> }
type BodyTable = Record<string, ActorPoses> & Record<'ara' | 'haebi', ActorPoses>

const body = JSON.parse(readFileSync(new URL('../tools/sprite-kit/weapon-body-poses.json', import.meta.url), 'utf8')) as BodyTable

function move(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function leadingFoot({ j }: Pose) {
  return Math.sign(j[10][0] - j[12][0])
}

test('walk cels alternate the leading anatomical foot and retain each shoulder-to-wrist chain', () => {
  for (const [sprite, { walk }] of Object.entries(body)) {
    // These sheets begin each half of the stride with the contact pose.
    const contact = sprite === 'ara' || sprite === 'jumong' || sprite === 'base-g-38-chopal-palmae' || sprite === 'malgalgi'
      ? (['4', '8'] as const)
      : (['6', '10'] as const)
    const [first, second] = [leadingFoot(walk[contact[0]]), leadingFoot(walk[contact[1]])]
    assert.equal(Math.abs(first - second), 2, sprite + ' repeats the same leading foot')
    const maxArmStep = sprite === 'base-g-38-chopal-palmae' ? 32 : 24
    for (const [frame, cel] of walkIds.entries()) {
      const current = walk[cel].j
      const next = walk[walkIds[frame + 1] ?? walkIds[0]].j
      for (const joint of [3, 4, 5, 6, 7, 8] as const) {
        assert.ok(move(current[joint], next[joint]) < maxArmStep, sprite + ' arm jumps at cel ' + cel)
      }
      for (const joint of [10, 12] as const) {
        assert.ok(move(current[joint], next[joint]) < 41, sprite + ' ankle jumps at cel ' + cel)
      }
    }
  }
})

test('sword and axe carry their weapon in the same hand through the walk and mark visible heel and toe', async () => {
  const { decodePng } = await import(new URL('../tools/png.mjs', import.meta.url).href) as {
    decodePng(file: URL): { w: number; h: number; px: Uint8Array }
  }
  const axe = decodePng(new URL('../public/realm/anim-px/gen-haebi.png', import.meta.url))
  const cellWidth = axe.w / 20
  for (const sprite of ['ara', 'haebi'] as const) {
    const { walk } = body[sprite]
    for (const cel of walkIds) {
      const pose = walk[cel]
      assert.ok(pose.w.some(point => move(point, pose.j[5]) <= 2), sprite + ' right hand leaves the grip')
      if (sprite === 'haebi') {
        assert.ok(pose.w.some(point => move(point, pose.j[8]) <= 2), 'axe left hand leaves the grip')
      }
      for (const [side, ankle] of [['right', 10], ['left', 12]] as const) {
        const sole = pose.soles?.[side]
        assert.ok(sole, sprite + ' misses sole at cel ' + cel + ' ' + side)
        // The broadside axe boot exposes a 25-pixel heel-to-toe outline at full extension.
        const maxLength = sprite === 'haebi' ? 25 : 24
        if (sprite === 'haebi') {
          for (const [x, y] of sole) {
            const px = (y * axe.w + Number(cel) * cellWidth + x) * 4
            assert.ok((axe.px[px + 3] ?? 0) > 100, 'axe sole misses the painted boot at cel ' + cel + ' ' + side)
          }
        }
        assert.ok(move(sole[0], sole[1]) >= 8 && move(sole[0], sole[1]) <= maxLength, sprite + ' sole has the wrong length')
        assert.ok(move(sole[0], pose.j[ankle]) <= 15, sprite + ' sole was attributed to a different ankle')
      }
    }
  }
})


test('Ara carries the blade in her right hand while the free left hand swings beside the hip', () => {
  const poses = Object.values(body.ara.walk)
  for (const { j } of poses) {
    const hand = j[8]
    const hip = j[2]
    assert.ok(hand[1] >= hip[1] - 15 && hand[1] <= hip[1] + 6, 'raised free hand')
  }
  const xs = poses.map(({ j }) => j[8][0])
  assert.ok(Math.max(...xs) - Math.min(...xs) >= 6, 'frozen free hand')
  // The empty left arm comes forward at right-foot contact and back at left-foot contact.
  assert.ok(poses[0]!.j[8][0] >= poses[4]!.j[8][0] + 5, 'left arm swings with the left leg')
  assert.ok(move(poses[7]!.j[8], poses[0]!.j[8]) < 6, 'free wrist snaps at the walk loop')
})
