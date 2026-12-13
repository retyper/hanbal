import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import test from 'node:test'

type Point = [number, number]
type Pose = {
  j: Point[]
  headShape?: [number, number, number, number, number]
  support?: { head: Point, shoulder: Point, hip: Point }
  headOutline?: Point[]
  trunkOutline?: Point[]
  sourceCell?: readonly [number, number]
}
type Frame = { id: number; source: string; crop: [number, number, number, number] }
type Reaction = 'hit' | 'fall'

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const traces = read('../tools/sprite-kit/weapon-reaction-poses.json') as Record<string, Record<Reaction, Record<string, Pose>>>
const { actors } = read('../public/realm/omake/motions.json') as {
  actors: { sprite: string; actions: Record<Reaction, Frame[]> }[]
}
const profiles = readFileSync(new URL('../tools/sprite-kit/hero-types.tsv', import.meta.url), 'utf8')
const sexBySprite = new Map(profiles.trim().split(/\r?\n/).slice(1).map(line => {
  const [,, sprite, sex] = line.split('\t')
  return [sprite, sex]
}))
const trace = (sprite: string, action: Reaction, frame: Frame) => {
  const poses = traces[sprite]![action]
  return poses[frame.source + ':' + frame.id] ?? poses[frame.id]!
}

test('each displayed hit or fall cel has its own measured head outline', () => {
  const failures: string[] = []
  for (const { sprite, actions } of actors) {
    for (const action of ['hit','fall'] as const) {
      for (const frame of actions[action]) {
        const label = sprite + ' ' + action + ' ' + frame.id
        const pose = trace(sprite, action, frame)
        const outline = pose?.headShape
        if (!outline) {
          failures.push(label)
          continue
        }
        const [topX, topY, chinX, chinY, width] = outline
        const [cellWidth, cellHeight] = pose.sourceCell ?? [frame.crop[2], frame.crop[3]]
        const height = Math.hypot(chinX - topX, chinY - topY)
        assert.ok(width >= 13 && width <= 34 && height >= 15 && height <= 44, label)
        assert.ok(topX >= 0 && chinX >= 0 && topX < cellWidth && chinX < cellWidth, label)
        assert.ok(topY >= 0 && chinY >= 0 && topY < cellHeight && chinY < cellHeight, label)
        const [headX, headY] = pose.j[0]!
        assert.ok(Math.hypot(headX - (topX + chinX) / 2, headY - (topY + chinY) / 2) <= 8, label)
      }
    }
  }
  assert.deepEqual(failures, [])
})

test('the held fallen pose records the skull and torso contours in the original resting orientation', () => {
  const layouts = { f: 0, m: 0 }
  for (const { sprite, actions } of actors) {
    const pose = trace(sprite, 'fall', actions.fall.at(-1)!)
    const sex = sexBySprite.get(sprite)
    assert.ok(sex === 'f' || sex === 'm', sprite)
    layouts[sex]++
    assert.ok(pose.support && pose.headShape, sprite)
    const [crownX, crownY, chinX, chinY, width] = pose.headShape
    const { head, shoulder, hip } = pose.support
    const [headJoint, neck, pelvis] = pose.j
    assert.ok(headJoint && neck && pelvis, sprite)
    const facing = Math.sign(pelvis[0] - neck[0])
    assert.equal(facing, sex === 'f' ? 1 : -1, sprite)
    assert.equal(Math.sign(chinX - crownX), facing, sprite)
    assert.ok(chinY > crownY + 8, sprite)
    assert.ok(Math.abs(head[0] - headJoint[0]) <= 17 && head[1] > headJoint[1] + 6, sprite)
    const headHeight = Math.hypot(chinX - crownX, chinY - crownY)
    const baseline = (crownY + chinY) / 2
    const outlineBottom = baseline + Math.hypot((chinY - crownY) / 2, width / 2 * (chinX - crownX) / headHeight)
    assert.ok(Math.abs(outlineBottom - head[1]) <= 7, sprite)
    assert.ok(shoulder[1] > neck[1] + 5 && hip[1] > pelvis[1] + 6, sprite)
    assert.ok(shoulder[1] >= head[1] + 5 && hip[1] >= head[1] - 1, sprite)
    const { headOutline, trunkOutline } = pose
    assert.ok(headOutline && headOutline.length >= 6 && trunkOutline && trunkOutline.length >= 8, sprite)
    const samePoint = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
    assert.ok(headOutline.some(point => samePoint(point, head)), sprite + ' head contact appears on the skull outline')
    assert.ok(trunkOutline.some(point => samePoint(point, shoulder)), sprite + ' shoulder contact appears on the torso outline')
    assert.ok(trunkOutline.some(point => samePoint(point, hip)), sprite + ' hip contact appears on the torso outline')
    assert.ok(trunkOutline.some(([x,y]) => (x - pelvis[0]) * facing >= 10 && y > pelvis[1] - 12),
      sprite + ' torso outline extends in front of the pelvis to join the thighs')
  }
  assert.deepEqual(layouts, { f: 6, m: 2 })
})
