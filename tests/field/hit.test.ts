import { test } from 'node:test'
import assert from 'node:assert/strict'
import { P } from '../../src/tune/params.ts'
import { createField, stepField } from '../../src/field/sim.ts'
import { plainSetup } from '../../src/field/scenario.ts'
import { readField } from '../../src/field/viewRead.ts'
import { FLAG_FALLEN, clockSt, flagTilt, ingestHits, kickOf, pops, resetHit, scatterOf, sc, shake, shakeAt, viewClock } from '../../src/field/viewHit.ts'
import { menN } from '../../src/i18n/heads.ts'

function model() {
  const s = createField(plainSetup(3, 1200))
  for (let i = 0; i < 3; i++) stepField(s)
  return readField(s)
}
const horse = (m: ReturnType<typeof model>) => m.squads.find(q => q.side === 0 && q.grp === 'horse')!
const foe = (m: ReturnType<typeof model>) => m.squads.find(q => q.side === 1 && q.grp === 'bows')!

test('상성이 맞으면 깃이 꺾이고 점이 흩어지며 멈칫·흔들림·튕김이 걸린다 · 1.5초 안에는 다시 안 걸린다', () => {
  resetHit()
  const m = model(), a = horse(m), v = foe(m)
  const ev = { kind: 'impact', side: 0, id: a.id, u: 0, v: 0, n: 10, how: 1, to: v.id }
  ;(m as unknown as { events: unknown[] }).events = [ev]
  viewClock(1000)
  ingestHits(m, [], 1000, 1000)
  assert.ok(Math.abs(flagTilt(v.id, 1, -1, 1050, 0.55)) > 0.05, '깃이 기울었다')
  assert.ok(Math.abs(flagTilt(v.id, 1, -1, 1050, 0.55)) <= P.field.flagTiltDeg * Math.PI / 180 + 1e-9)
  assert.equal(flagTilt(v.id, 1, -1, 1000 + P.field.flagShakeMs + 10, 0.55), 0, '흔들림이 끝나면 곧게')
  assert.ok(kickOf(v.id, 1050) !== 0, '맞은 대가 튕긴다')
  let any = false
  for (let k = 0; k < 16; k++) { scatterOf(v.id, k, 1100); if (sc.x !== 0 || sc.turn) any = true }
  assert.ok(any, '점이 흩어진다')
  shakeAt(1030)
  assert.ok(shake.x !== 0 || shake.y !== 0, '화면이 흔들린다')
  // 멈칫: 시계가 멈춘다
  const c0 = viewClock(1040), c1 = viewClock(1100)
  assert.equal(c0, c1, '멈칫 동안 그리는 시계가 안 간다')
  assert.ok(viewClock(1000 + P.field.stopHorseMs + 100) > c1)
  // 같은 무리 1.5초 안 재충돌은 무시
  const stopAt = clockSt.stopUntil
  ingestHits(m, [], 1500, 1500)
  assert.equal(clockSt.stopUntil, stopAt)
})

test('깃은 사기가 낮으면 기운 채 · 문턱 아래면 떨어진다', () => {
  resetHit()
  assert.equal(flagTilt(1, 1, 1, 0, 0.55), 0)
  assert.ok(flagTilt(1, 0.65, 1, 0, 0.55) !== 0)
  assert.ok(Math.abs(flagTilt(1, 0.5, 1, 0, 0.55)) === FLAG_FALLEN)
})

test('사기 숫자는 상한 안이다', () => {
  resetHit()
  const m = model(), v = foe(m)
  for (let i = 0; i < 100; i++) {
    ;(m as unknown as { events: unknown[] }).events = [{ kind: 'artHit', side: 0, id: -1, u: 0, v: 0, n: 200, to: v.id }]
    ingestHits(m, [], i * 10, i * 10)
  }
  assert.ok(pops.length <= P.field.moralePopMax)
  assert.equal(pops[0]!.n, 20)
})

test('버팀(stand)은 범위 안 우리 대만 무기를 치켜들게 한다 (0.3초)', async () => {
  const { noteStand, raisedAt } = await import('../../src/field/viewHit.ts')
  resetHit()
  const m = model(), a = horse(m)
  noteStand(m, 0, a.u, a.v, P.field.heroAuraCells * P.field.unit, 1000)
  assert.equal(raisedAt(a.id, 1100), true)
  assert.equal(raisedAt(a.id, 1000 + P.field.standRaiseMs + 10), false)
  assert.equal(raisedAt(foe(m).id, 1100), false, '적 대는 아니다')
})

test('화살을 맞은 대의 일부만 움찔하고 실제 인원 손실은 대마다 숫자 하나로 표시한다 (편은 색 · 글 없음)', async () => {
  const { drawPops, arrowRecoil } = await import('../../src/field/viewHit.ts')
  const { forceLang } = await import('../../src/i18n/index.ts')
  forceLang('ko')
  resetHit()
  const m = model(), a = horse(m), b = foe(m)
  const hits = [{ from:a.id, to:b.id, n:2, how:1 }, { from:b.id, to:a.id, n:1, how:1 }]
  ingestHits(m, hits, 1000, 1000)
  const moved = Array.from({length:12}, (_, slot) => arrowRecoil(b.id,slot,1060))
  assert.ok(moved.some(Boolean) && moved.some(n=>n===0))
  assert.equal(arrowRecoil(b.id,0,2000),0)
  const labels: string[] = []
  const brush = {save(){}, restore(){}, strokeText(){}, fillText(s: string){labels.push(s)}, measureText(s: string){return {width:s.length*9}}}
  drawPops(brush as unknown as CanvasRenderingContext2D,1060,1,20,{ pieces:new Map() } as Parameters<typeof drawPops>[4])
  assert.deepEqual(labels.sort(), ['−' + menN(1), '−' + menN(2)].sort(), '판의 1·2 명은 보이는 눈금으로 (i18n/heads.ts)')
})


const smallScreen = { left: -1000, top: -1000, right: 2000, bottom: 2000 }
const visibleLabels = async () => {
  const { drawPops } = await import('../../src/field/viewHit.ts')
  const { forceLang } = await import('../../src/i18n/index.ts')
  forceLang('ko')
  const labels: { text: string; x: number; y: number }[] = []
  const brush = {
    save() {}, restore() {}, strokeText() {},
    fillText(text: string, x: number, y: number) { labels.push({ text, x, y }) },
    measureText(text: string) { return { width: text.length * 9 } },
  } as unknown as CanvasRenderingContext2D
  return (clk: number, compact = true) => {
    labels.length = 0
    drawPops(brush, clk, 1, 20, { pieces: new Map() } as Parameters<typeof drawPops>[4], compact ? smallScreen : null)
    return labels.slice()
  }
}

test('같은 대 피해는 떠 있는 동안 한 숫자로 더하고 · 작은 터치 전장은 더 적게 띄운다', async () => {
  const { compactCombatMarks, reserveCombatMark } = await import('../../src/field/viewCombatMarks.ts')
  assert.equal(compactCombatMarks({ w: 844, h: 390 }, true), true)
  assert.equal(compactCombatMarks({ w: 844, h: 390 }, false), false)
  assert.equal(compactCombatMarks({ w: 1280, h: 720 }, true), false)
  const draw = await visibleLabels()
  resetHit()
  let m = model()
  const target = foe(m)
  target.u = 20 * P.field.unit
  target.v = 10 * P.field.unit
  const foeId = target.id
  ingestHits(m, [{ from: -1, to: foeId, n: 2, how: 1 }], 1000, 1000, null, true)
  ingestHits(m, [{ from: -1, to: foeId, n: 3, how: 1 }], 1330, 1330, null, true)
  assert.equal(draw(1380)[0]?.text, '−' + menN(5))
  assert.equal(draw(1380, false)[0]?.text, '−' + menN(5), '큰 화면도 같은 숫자 하나다')
  assert.deepEqual(draw(1330 + P.field.lossMs + 20), [], '노출 시간이 지나면 걷힌다')

  resetHit()
  m = model()
  const hits = m.squads.slice(0, 8).map((q, i) => {
    q.u = (i + 1) * P.field.unit * 7
    q.v = P.field.unit * 5
    return { from: -1, to: q.id, n: 1, how: 1 }
  })
  assert.ok(hits.length > P.field.compactLossMax)
  ingestHits(m, hits, 2000, 2000, null, true)
  const labels = draw(2020)
  assert.equal(labels.length, Math.min(P.field.compactLossMax, P.field.lossMax))
  const { x, y } = labels[0]!
  assert.equal(reserveCombatMark({ left: x - 4, right: x + 4, top: y - 6, bottom: y + 6 }, smallScreen, 1), false, '상성 표지는 피해 숫자 위에 겹치지 않는다')
  assert.equal(draw(2020, false).length, Math.min(hits.length, P.field.lossMax), '큰 화면도 상한을 지킨다')
})

test('같은 대의 사기 숫자는 최신 한 건만 그리고 다른 대와 합해 작은 화면 상한을 지킨다', async () => {
  const draw = await visibleLabels()
  resetHit()
  for (const [squad, time, n] of [[0, 1000, 1], [2, 1025, 4], [1, 1050, 2], [0, 1100, 3]] as const) {
    pops.push({ squad, at: time, n, side: 0, x: squad * 200, y: 300, gold: false })
  }
  const labels = draw(1150).map(mark => mark.text)
  assert.equal(labels.length, P.field.compactMoraleMax)
  assert.ok(labels.some(text => text.includes('−3')))
  assert.ok(labels.every(text => !text.includes('−1')))
  assert.equal(draw(1150, false).length, 4)
  assert.deepEqual(draw(1700), [])
  assert.equal(draw(1700, false).length, 4)
})
