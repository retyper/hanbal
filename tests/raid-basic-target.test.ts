import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHaebi, spawnMob, stepHaebi, type HaebiRun, type Kit, type RunInput } from '../src/raid/haebi.ts'
import { HAEBI_RUN as C } from '../src/tune/params.ts'

const dt = 1 / 120
const idle = { x: 0, y: 0 }

function arena(kit: Kit, painted = true) {
  const run = createHaebi(7, 'stage', kit, {
    kitRules: '58-KITS', anchorRules: '62-ANCHOR', ...(painted ? { basicMotion: true } : {}),
  })
  run.spawn = run.nextElite = run.nextBarrage = 1e8
  return run
}

function target(run: HaebiRun, dx: number, dy: number) {
  spawnMob(run, 'club')
  const mob = run.enemies.at(-1)!
  Object.assign(mob, { x: run.x + dx, y: run.y + dy, hp: 10000, max: 10000, daze: 10 })
  return mob
}

function windup(run: HaebiRun) {
  stepHaebi(run, idle, dt)
  assert.ok(run.basicSwing && !run.basicSwing.released)
  return run.basicSwing
}

function reachContact(run: HaebiRun, input: RunInput) {
  for (let i = 0; i < 100; i++) {
    stepHaebi(run, input, dt)
    if (run.basicSwing?.released) return
  }
  assert.fail('준비를 시작한 평타가 접촉 시각에 이르지 않았다')
}

test('검은 첫 표적이 벗어나도 칼의 부채꼴에 남은 다른 적을 벤다', () => {
  const run = arena('sword'), first = target(run, 90, 0), second = target(run, 0, -97)
  const initialSecond = {x:second.x, y:second.y}
  const swing = windup(run)
  assert.equal(swing.target, first.id)
  assert.equal(swing.angle, 0)
  reachContact(run, { x: -1, y: 0 })
  const reach = C.swordRange + C.swordRankRange * run.ranks.sword
  assert.ok(Math.hypot(first.x - run.x, first.y - run.y) > reach)
  // The second target is knocked back by the cut, so check its pre-hit position.
  assert.ok(Math.hypot(initialSecond.x - run.x, initialSecond.y - run.y) < reach)
  assert.equal(first.hp, first.max)
  assert.ok(second.hp < second.max)
  assert.equal(run.fx.filter(effect => effect.kind === 'slash').length, 1)
})

test('표식 단검이 준비한 방향을 지나치면 반대편에 피해를 주거나 표식을 지우지 않는다', () => {
  const run = arena('dagger'), marked = target(run, 8, -50), other = target(run, -60, 40)
  run.kits!.mark = marked.id
  const swing = windup(run)
  assert.equal(swing.target, marked.id)
  assert.equal(swing.face, 1)
  reachContact(run, { x: 1, y: 0 })
  assert.ok(marked.x < run.x)
  assert.equal(marked.hp, marked.max)
  assert.equal(other.hp, other.max)
  assert.equal(run.kits!.mark, marked.id)
  assert.equal(run.fx.filter(effect => effect.kind === 'slash').length, 0)
})

test('표식이 준비한 쪽에 남아 있으면 단검은 실제로 맞히고 표식을 소모한다', () => {
  const run = arena('dagger'), marked = target(run, 56, 0)
  target(run, -36, 0)
  run.kits!.mark = marked.id
  assert.equal(windup(run).target, marked.id)
  reachContact(run, idle)
  assert.ok(marked.hp < marked.max)
  assert.equal(run.kits!.mark, 0)
})

for (const painted of [false, true]) {
  test('팔매는 앞의 가까운 적보다 뒤쪽의 선호 거리 적에게 첫 돌을 던진다 · ' + (painted ? '새 동작' : '옛 기록'), () => {
    const run = arena('sling', painted)
    target(run, 55, 0)
    const preferred = target(run, -205, 0)
    if (painted) {
      const swing = windup(run)
      assert.equal(swing.target, preferred.id)
      assert.equal(swing.face, -1)
      assert.equal(run.shots.filter(shot => shot.kind === 'pebble').length, 0)
      reachContact(run, idle)
    } else {
      stepHaebi(run, idle, dt)
    }
    const stones = run.shots.filter(shot => shot.kind === 'pebble')
    assert.equal(stones.length, 1)
    assert.ok(Math.abs(stones[0]!.vx - (preferred.x-run.x)/C.slingFlight) < .001)
  })
}

test('팔매 표적이 준비 도중 손 반대편으로 넘어가면 돌을 역방향으로 쏘지 않는다', () => {
  const run = arena('sling'), foe = target(run, 18, -52)
  const swing = windup(run)
  assert.equal(swing.target, foe.id)
  assert.equal(swing.face, 1)
  reachContact(run, { x: 1, y: 0 })
  assert.ok(foe.x < run.x)
  assert.equal(run.shots.filter(shot => shot.kind === 'pebble').length, 0)
})

