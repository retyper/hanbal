import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { startMahan } from '../../src/realm/data/regions/mahan.ts'
import { grantRaidBounty } from '../../src/realm/raid-bounty.ts'
import { raidNewsLines } from '../../src/realm/data/prose.ts'

test('토벌 소식은 길로 이웃한 주둔군에 한 번만 퍼진다', () => {
  const r = startMahan(17)
  r.season = 3
  const own = r.armies['a-mh-us']!
  const far = r.armies['a-mh-us2']!
  const foe = r.armies['a-mh-front']!
  own.at = 'mh-namhan'
  own.morale = 1
  far.at = 'mh-wirye-cap'
  far.morale = 0.8
  foe.at = 'mh-jinwi'
  foe.morale = 1
  const bounty = { node: 'mh-handeul', stage: 'forest' } as const

  const result = grantRaidBounty(r, own.hero!, bounty)
  assert.ok(result)
  assert.deepEqual(result.effects, [
    { node: 'mh-jinwi', low: -8, high: -8 },
    { node: 'mh-namhan', low: 8, high: 8 },
  ])
  const lines = raidNewsLines(r, result.effects)
  assert.match(lines[0]!, /진위 마을 주둔군 사기 −8%p · 적의 토벌 소식에 동요/)
  assert.match(lines[1]!, /남한산 마을 주둔군 사기 \+8%p · 아군의 토벌 소식에 힘을 얻음/)
  assert.equal(own.morale, 1.08)
  assert.equal(foe.morale, 0.92)
  assert.equal(far.morale, 0.8)
  assert.equal(grantRaidBounty(r, own.hero!, bounty), null)
  assert.equal(own.morale, 1.08)
  assert.equal(foe.morale, 0.92)
})
