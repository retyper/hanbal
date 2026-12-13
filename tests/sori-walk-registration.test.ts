import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'

type Point = readonly [number, number]
type Frame = {source: string; crop: [number, number, number, number]}
type Pose = {joints: Record<string, Point>; soles?: {left: Point[]; right: Point[]}}
const {decodePng} = await import(new URL('../tools/png.mjs', import.meta.url).href) as {
  decodePng(file: URL): {w: number; h: number; px: Uint8Array}
}
const realm = new URL('../public/realm/', import.meta.url)
const read = (name: string) => JSON.parse(readFileSync(new URL(name, realm), 'utf8'))
const motions = read('omake/motions.json')
const frames: Frame[] = motions.actors.find((a: {sprite: string}) => a.sprite === 'sori').actions.walk
const poses: Record<string, Pose> = read('omake/rigs.json').actors.sori.walk

function greatestStep(xs: number[]) {
  return Math.max(...xs.map((x, i) => Math.abs(x - xs[(i+1) % xs.length]!)))
}

test('Sori walking keeps the face registered around one horizontal anchor through the loop', () => {
  assert.equal(frames.length, 8)
  const sheet = decodePng(new URL(frames[0]!.source, realm))
  const centers = frames.map(({source, crop: [left, top, width, height]}) => {
    assert.equal(source, frames[0]!.source)
    let sum = 0
    let count = 0
    // The upper 3/8 contains the face above the hands. Only opaque warm face pixels vote.
    for (let y = 0; y < Math.floor(height*3/8); ++y) {
      for (let x = 0; x < width; ++x) {
        const p = 4*((y+top)*sheet.w + x+left)
        const red = sheet.px[p]!
        if (sheet.px[p+3]! <= 150 || red <= 144 || red-sheet.px[p+2]! <= 30) continue
        sum += x
        ++count
      }
    }
    assert.ok(count > 50, 'face region has too few sampled pixels')
    return sum/count
  })
  assert.ok(greatestStep(centers) <= 3, 'face moved horizontally: ' + centers.map(x=>x.toFixed(1)))
})

test('Sori walking traces both feet and measures the head from the same part of the skull', () => {
  const heads = []
  for (let i = 0; i < frames.length; ++i) {
    const pose = poses[String(i)]!
    assert.equal(pose.soles?.left.length, 2, 'left heel and toe, frame ' + i)
    assert.equal(pose.soles?.right.length, 2, 'right heel and toe, frame ' + i)
    heads.push(pose.joints.head![0])
  }
  assert.ok(greatestStep(heads) <= 3, 'mannequin head jumped sideways')
})



test('Sori idle glance cels retain the same binary edge coverage as the standing strip', () => {
  const glance = motions.actors.find((a: {sprite: string}) => a.sprite === 'sori').actions.idle as Frame[]
  const checked = new Set<string>()
  for (const frame of glance) {
    const [left,top,width,height] = frame.crop
    const key = frame.source + ':' + left
    if (checked.has(key)) continue
    checked.add(key)
    const sheet = decodePng(new URL(frame.source, realm))
    for (let y=top; y<top+height; ++y) for (let x=left; x<left+width; ++x) {
      const alpha = sheet.px[4*(y*sheet.w+x)+3]
      assert.ok(alpha === 0 || alpha === 255, 'partial matte in Sori idle ' + key)
    }
  }
  assert.ok(checked.size >= 7)
})

test('Sori keeps the lit dagger-side shin in front through both passing poses', () => {
  const sheet = decodePng(new URL(frames[0]!.source, realm))
  const ankles: number[] = []
  for (const [index, frame] of frames.entries()) {
    const joints = poses[String(index)]!.joints
    const medianShin = (side: string) => {
      const knee = joints[side + 'Knee']!
      const ankle = joints[side + 'Foot']!
      const shades: number[] = []
      for (const weight of [0.35, 0.5, 0.65, 0.8]) {
        const x = Math.round(103.5 + knee[0] * (1-weight) + ankle[0] * weight)
        const y = Math.round(153.5 + knee[1] * (1-weight) + ankle[1] * weight)
        for (let dy = -2; dy <= 2; ++dy) {
          for (let dx = -2; dx <= 2; ++dx) {
            const off = ((frame.crop[1] + y + dy) * sheet.w + frame.crop[0] + x + dx) * 4
            if (sheet.px[off + 3]! > 128) {
              shades.push((sheet.px[off]! + sheet.px[off + 1]! + sheet.px[off + 2]!) / 3)
            }
          }
        }
      }
      assert.ok(shades.length >= 35, 'shin samples missed the painted leg in frame ' + (index+1))
      shades.sort((a,b) => a-b)
      return shades[Math.floor(shades.length/2)]!
    }
    assert.ok(medianShin('right') > medianShin('left') + 2, 'near and far legs switched in frame ' + (index+1))
    ankles.push(joints.rightFoot![0])
  }
  assert.ok(greatestStep(ankles) <= 30, 'swing ankle skips its passing pose')
  assert.ok(Math.abs(ankles.at(-1)! - ankles[0]!) <= 8, 'ankle jumps at the loop boundary')
})


test('Sori swings her empty arm from the shoulder and rolls her heel through the loop', () => {
  const before = poses['7']!
  const contact = poses['0']!
  const oppositeContact = poses['4']!
  const freeHandReach = contact.joints.leftHand![0] - oppositeContact.joints.leftHand![0]
  assert.ok(freeHandReach >= 18, 'empty hand remains parked at the same hip across the step')
  assert.ok(contact.joints.leftElbow![0] > oppositeContact.joints.leftElbow![0] + 5,
    'the elbow must swing with the empty hand')
  assert.ok(before.joints.leftHand![0] < contact.joints.leftHand![0], 'wrist has already stopped before contact')
  const soleDrop = contact.soles!.right[0]![1] - before.soles!.right[0]![1]
  assert.ok(soleDrop >= 3, 'heel is already down before the contact cel')
  const sheet = decodePng(new URL(frames[0]!.source, realm))
  for (const i of [0,1,2,7]) {
    const hand = poses[String(i)]!.joints.leftHand!
    const cx = Math.round(hand[0] + 103.5)
    const cy = Math.round(hand[1] + 153.5)
    const crop = frames[i]!.crop
    let skin = 0
    for (let y=cy-4; y<=cy+4; ++y) for (let x=cx-4; x<=cx+4; ++x) {
      const off = 4*((y+crop[1])*sheet.w + crop[0] + x)
      if (sheet.px[off+3]! > 128 && sheet.px[off]! > 125 && sheet.px[off]! - sheet.px[off+2]! > 22) ++skin
    }
    assert.ok(skin >= 3, 'empty hand guide missed the painted palm in cel ' + (i+1))
  }
})

