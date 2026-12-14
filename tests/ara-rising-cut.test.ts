import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

type Pixel=readonly [number,number]
type Pose={j:Pixel[];w:Pixel[]}
const poses=JSON.parse(readFileSync(new URL('../tools/sprite-kit/weapon-basic-poses.json',import.meta.url),'utf8')).ara as Record<number, Pose>

test('Ara brings B through knee height, then finishes beside the face and settles the wrist', () => {
  const draw=poses[10]!, low=poses[11]!, hit=poses[12]!, finish=poses[13]!, recover=poses[14]!
  const tip=(pose:Pose)=>pose.w.at(-1)!
  const frontKnee = low.j[11]!
  assert.ok(tip(draw)[0] < draw.j[2]![0]-40 && tip(draw)[1] > draw.j[9]![1]+8, 'blade draws back below the rear knee')
  assert.ok(tip(low)[0] > low.j[2]![0]+40 && Math.abs(tip(low)[1]-frontKnee[1]) <= 5, 'blade passes the forward knee')
  assert.ok(draw.j[5]![1] > low.j[5]![1] && low.j[5]![1] > hit.j[5]![1], 'the same wrist rises through both phases')
  // 12-14 다시 그린 B: 때리는 칸은 칼이 거의 눕고 다음 칸에서 마저 솟는다 (54 + 34px · 옛 그림은 61 + 13px)
  assert.ok(tip(low)[1]-tip(hit)[1] > 50 && tip(hit)[1]-tip(finish)[1] > 30, 'two rising positions')
  assert.ok(finish.j[5]![0] > finish.j[0]![0]+22 && finish.j[5]![1] > finish.j[0]![1], 'wrist clear of the face')
  assert.ok(tip(recover)[1] > recover.j[2]![1], 'blade settles back into low guard')
  assert.ok(Math.abs(tip(hit)[0]-tip(poses[4]!)[0])<=10,'both attacks retain forward reach')
})

