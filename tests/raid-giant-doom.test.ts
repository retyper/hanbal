import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHaebi, stepHaebi, bossTime, raidRulesForStage, BOSSFIX_RULES } from '../src/raid/haebi.ts'

test('숲 최종전의 즉사 예고는 입장 뒤 20초부터 45초마다 번갈아 나온다', () => {
  const s = createHaebi(7, 'stage', 'spear', { stage: 'forest', shortRun: true, simRules: raidRulesForStage('forest'), bossFixRules: BOSSFIX_RULES })
  // 다른 전투 요소는 멈추고 보스의 입장부터 세 번째 발동까지 실제 전투 틱으로 센다.
  s.spawn = s.nextElite = s.nextBarrage = s.inv = 1e6
  for (const k of Object.keys(s.cool) as (keyof typeof s.cool)[]) s.cool[k] = 1e6
  s.t = bossTime(s)
  s.giantFlow!.midSpawned = s.giantFlow!.midDefeated = true
  const warnings: Array<{ kind: string, start: number, tell: number }> = []
  let ready: number | undefined
  for (let i = 0; i < 120 * 120; i++) {
    const prev = s.doom
    stepHaebi(s, { x: 0, y: 0 }, 1 / 120)
    if (s.enemies.some(e => e.giant && e.giant.state !== 'entry')) ready ??= s.t
    if (s.doom && !prev) warnings.push({ kind: s.doom.kind, start: Math.round(s.t - ready!), tell: s.doom.at - s.t })
  }
  assert.deepEqual(warnings, [
    { kind: 'self', start: 20, tell: 3 },
    { kind: 'mark', start: 65, tell: 3 },
    { kind: 'self', start: 110, tell: 3 },
  ])
})
