import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import test from 'node:test'

const realm = new URL('../public/realm/', import.meta.url)
const read = (p: string) => JSON.parse(readFileSync(new URL(p, realm), 'utf8'))
type Frame = { id: number; source: string; crop: number[]; rect: number[]; ticks: number; contact?: boolean }
type Point = [number, number]
type Pose = {
  joints: Record<string, Point>; weapon: Point[]
  headShape?: { crown: Point; chin: Point; width: number }
  support?: { head: Point; shoulder: Point; hip: Point }
  headOutline?: Point[]; trunkOutline?: Point[]
  frontArm: 'right' | 'left'; frontLeg: 'right' | 'left'
}
const motions = read('omake/motions.json') as {actors: {sprite:string;actions:Record<string, Frame[]>}[]}
const rig = read('omake/rigs.json') as {
  textures:Record<string,string>; actors:Record<string,Record<string,Record<string,Pose>>>
  actorBounds:Record<string,number[]>
}

test('the gallery uses one measured set of visible bounds across all poses of each hero', () => {
  for (const {sprite} of motions.actors) {
    const box = rig.actorBounds[sprite]
    assert.ok(box && box.length === 4 && box.every(Number.isFinite), sprite)
    assert.ok(box[0]! < 0 && box[2]! > 0 && box[1]! < -75 && box[3]! >= -4, sprite)
  }
})

test('every reviewed weapon rig remains tied to its source artwork and displayed atlas cell', () => {
  const seen = new Set<string>()
  const extra = read('omake/motions.json').additionalActors as typeof motions.actors
  for (const actor of [...motions.actors, ...extra]) {
    for (const [action, frames] of Object.entries(actor.actions)) {
      if (extra.includes(actor) && !rig.actors[actor.sprite]?.[action]) continue
      const poses = rig.actors[actor.sprite]![action]!
      for (const [index, frame] of frames.entries()) {
        if (!seen.has(frame.source)) {
          const bytes = readFileSync(new URL(frame.source,realm))
          assert.equal(createHash('sha256').update(bytes).digest('hex'),rig.textures[frame.source],frame.source)
          seen.add(frame.source)
        }
        const pose = poses[String(index)]
        if (!pose) {
          assert.fail(`${actor.sprite} ${action} frame ${index} lacks traced joints`)
        }
        assert.equal(Object.keys(pose.joints).length,13)
        const [x,y,w,h]=frame.rect
        const headPoints = pose.headShape ? [pose.headShape.crown, pose.headShape.chin] : []
        const support = pose.support ? Object.values(pose.support) : []
        for (const [px,py] of [...Object.values(pose.joints), ...pose.weapon, ...headPoints, ...support,
          ...pose.headOutline ?? [], ...pose.trunkOutline ?? []]) {
          assert.ok(px>=x!-.01 && px<=x!+w!+.01 && py>=y!-.01 && py<=y!+h!+.01,`${actor.sprite} ${action} ${index}`)
        }
        if (action === 'fall' && frame.source.startsWith('raid/reaction-')) {
          assert.ok(pose.headShape, actor.sprite + ' reaction ' + frame.id)
          assert.ok(pose.frontArm && pose.frontLeg, actor.sprite + ' anatomical order ' + frame.id)
          if (frame.id === 107) assert.ok(pose.support && pose.headOutline && pose.trunkOutline, actor.sprite)
        }
      }
    }
  }
  assert.equal(seen.size,Object.keys(rig.textures).length)
})

test('마네킹 팔은 늘어나지 않고, 걷는 동안 손은 무기의 같은 자리를 쥔다 (형 12-14)', () => {
  const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const arm = (pose: Pose, side: 'right' | 'left') => apart(pose.joints[side + 'Shoulder']!, pose.joints[side + 'Elbow']!) + apart(pose.joints[side + 'Elbow']!, pose.joints[side + 'Hand']!)
  for (const { sprite, actions } of motions.actors) {
    const rest = rig.actors[sprite]!.idle!['0']!, length = Math.max(arm(rest, 'right'), arm(rest, 'left'))
    // 활을 쭉 편 팔(주몽 1.64배)이 가장 길다
    for (const action of Object.keys(actions)) if (action !== 'fall') for (const [index, pose] of Object.entries(rig.actors[sprite]![action]!)) {
      for (const side of ['right', 'left'] as const) assert.ok(arm(pose, side) <= length * 1.7, `${sprite} ${action} ${index} ${side}: ${(arm(pose, side) / length).toFixed(2)}배`)
    }
    const grip = Object.values(rig.actors[sprite]!.walk!).filter(pose => pose.weapon.length).map(pose => apart(pose.weapon.at(-1)!, pose.joints[sprite === 'jumong' ? 'leftHand' : 'rightHand']!))
    if (grip.length) assert.ok(Math.max(...grip) - Math.min(...grip) <= 4, `${sprite}: 손~무기 끝 ${grip.map(n => n.toFixed(0))}`)
  }
})
