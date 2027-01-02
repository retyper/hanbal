import { it } from 'node:test'
import assert from 'node:assert/strict'
import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { advance } from '../../src/realm/season.ts'
import { parleyPlan, talkRun, wooEncounter } from '../../src/realm/woo.ts'
import { P } from '../../src/tune/params.ts'

const captive = 'guya-2'
const speaker = 'us-ruler'

function jail(seed: number) {
  const r = structuredClone(byeonhanMini(seed))
  Object.assign(r.heroes[captive]!, { status: 'captive', captor: 'us', at: null })
  for (const army of Object.values(r.armies)) if (army.hero === captive) army.hero = null
  r.stock.us!.grain = 1000
  return r
}

it('같은 전장의 두 사람만 겨룬 기억을 꺼내고, 생포는 적장과 같은 편의 옥이어야 한다', () => {
  const r = jail(3)
  r.heroes[captive]!.mem = [
    { k: 'duel', s: 1, who: speaker, foe: 'us', at: 'guya-home', res: 'lost' },
    { k: 'captured', s: 2, who: speaker, foe: 'third', at: 'guya-home' },
  ]
  assert.equal(wooEncounter(r, captive, 'us-2'), null)
  assert.equal(wooEncounter(r, captive, speaker)?.k, 'duel')
  r.heroes[captive]!.mem.push({ k: 'captured', s: 2, who: speaker, foe: 'us' })
  assert.equal(wooEncounter(r, captive, speaker)?.k, 'captured')
})

it('대사를 고르기만 해서는 판이 바뀌지 않고, 확정한 길은 실제 다음 달 담판과 일치한다', () => {
  const r = jail(5)
  const before = structuredClone(r)
  const plan = parleyPlan(r, captive, speaker, P.realm.persuadeGrain)
  assert.deepEqual(r, before)
  assert.deepEqual(plan, parleyPlan(r, captive, speaker, P.realm.persuadeGrain))
  assert.ok(plan.length >= 1 && plan.length <= 3)
  assert.ok(!plan.includes('gain'))
  const pre = talkRun(r, captive, speaker, plan)
  const result = advance(r, [{ kind: 'persuade', hero: captive, by: speaker, talk: plan }])
  const line = result.report.lines.find((l) => l.kind === 'persuade' && l.step === 'talk')
  assert.ok(line?.kind === 'persuade')
  assert.deepEqual(line.reacts, pre.beats.map(({ react }) => react))
  assert.equal(line.d, pre.resist - pre.from)
})

it('같은 고향, 지략의 차이가 실제 설득 방법을 바꾼다', () => {
  const r = jail(4)
  const x = r.heroes[captive]!
  const by = r.heroes[speaker]!
  const grain = P.realm.persuadeGrain
  by.ryak = 10
  const foreign = parleyPlan(r, captive, speaker, grain)
  by.born = x.born ?? x.faction
  assert.equal(parleyPlan(r, captive, speaker, grain)[0], 'bond')
  assert.notDeepEqual(foreign, parleyPlan(r, captive, speaker, grain))
  delete by.born
  let changed = 0
  for (let seed = 1; seed <= 24; seed++) {
    const game = jail(seed)
    game.heroes[speaker]!.ryak = 10
    const veteran = parleyPlan(game, captive, speaker, grain)
    game.heroes[speaker]!.ryak = 2
    if (JSON.stringify(veteran) !== JSON.stringify(parleyPlan(game, captive, speaker, grain))) changed++
  }
  assert.ok(changed >= 6, String(changed))
})
