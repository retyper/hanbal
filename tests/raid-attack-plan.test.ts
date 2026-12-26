// 띠마다 공격 칸 계획 · 싸움 자세 (11-23 참고 연구: 기본 공격 그린 칸 9~11 장 · 적이 있으면 다른 서기) — 화면만 · 판 셈 그대로
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { HAEBI_ANIM as A, HAEBI_IDLE as I, P } from '../src/tune/params.ts'
import { planAttackCell, planLead, planLength, type AttackPlan } from '../src/raid/attack-plan.ts'
import { attackFrame, attackRole, heroPose } from '../src/raid/hero-motion.ts'
import { idlePlan, idleSeed, planFrame, idleEvents, type IdlePlan } from '../src/raid/hero-idle.ts'
import { fighterMotion, LEGACY_ATLAS, DUEL_ATLASES, pxAtlas } from '../src/duel/fighter-motion.ts'
import { createHaebi, stepHaebi, choose, spawnMob, KIT_RULES } from '../src/raid/haebi.ts'
import { botInput, botChoice } from '../src/raid/haebi-replay.ts'

/** 시험용 범 공격 계획 (지금 있는 12~17 칸 · 내보내는 값이 아니다) */
const six: AttackPlan = { cells: [12, 13, 14, 15, 16, 17], times: [.09, .07, .05, .05, .08, .12], hit: 2 }
const hash = (a: number[]) => createHash('sha256').update(a.join(',')).digest('hex')

test('계획 없는 열전 공격의 칸·런지 회귀와 기존 겨루기 칸', () => {
  // 숲 90초 봇 판. 공격 방향과 마무리를 실제 타격에 고정한 뒤 잰 칸·런지·늘임이다.
  const EXPECTED = { axe: '325aa87691f0e7df2b46d97324d15daef575177677a018959920d10064e42d51', bow: 'da72bb6be340c29bafab93348c0e74d60b04749a78675cbed1c4991bbbcb5c0d', spear: '48996350d0c65f65c149590406c99f83b264d0d3d8837d1876e9dc7d784bce28' }
  for (const kit of ['axe', 'bow', 'spear'] as const) {
    const s = createHaebi(11, 'stage', kit, { stage: 'forest', simRules: '56B', kitRules: KIT_RULES }), frames: number[] = []
    for (let i = 0; i < 90 * 120 && s.state === 'playing'; i++) {
      if (s.offers.length) choose(s, botChoice(s, 'storm')); else stepHaebi(s, botInput(s, .5), 1 / 120)
      const p = heroPose(s, { stride: 73, cells: 8 }); frames.push(p.frame, Math.round(p.dx * 100), Math.round(p.sx * 1000))
    }
    assert.equal(hash(frames), EXPECTED[kit], kit)
  }
  const d: number[] = []
  for (const atlas of [LEGACY_ATLAS, DUEL_ATLASES.aryeong!]) for (const kind of ['attack', 'windup', 'idle', 'hit', 'guard'] as const) for (let t = 0; t < 1500; t += 7) d.push(fighterMotion(atlas, { kind, t0: 0 }, t, false).frame)
  // 12-15 형 「큰돌은 공격할 때 준비 자세가 회피 자세」: 5번(내닫는 칸)은 공격에 다시 섞이지 않는다
  assert.ok(!DUEL_ATLASES.aryeong!.attack.includes(5))
  assert.equal(hash(d), 'a9a75b09807a6ca4d2cfbb202ca5123100fe0382141288a42bf61c87d22f61c6')
})

test('planAttackCell: 맞힘 칸은 hitAt 에 서고 제 초를 지킨다 · 앞은 줄이거나 붙들고 · 뒤는 남은 시간 안에 · 끝나면 null', () => {
  const at = (age: number, hitAt = .2, end = .5) => planAttackCell(six, age, hitAt, end)
  assert.equal(at(.2), 14); assert.equal(at(.2 + .05 - 1e-9), 14, '맞힘 칸 제 초 그대로'); assert.equal(at(.25), 15)
  // 앞이 길면(.16 > .1) 줄인다 · 짧으면(.16 < .3) 첫 칸을 붙들었다 시작
  const seqShort = [0, .02, .04, .06, .08, .099].map(a => planAttackCell(six, a, .1, .5)); assert.deepEqual([...new Set(seqShort)], [12, 13])
  assert.equal(planAttackCell(six, 0, .3, .6), 12); assert.equal(planAttackCell(six, .1, .3, .6), 12, '붙든다'); assert.equal(planAttackCell(six, .3 - .03, .3, .6), 13)
  // 뒤가 길면 줄이고 · 짧으면 마지막 칸을 end 까지
  assert.equal(at(.499), 17); assert.equal(at(.5), null)
  assert.equal(planAttackCell(six, .9, .2, 1), 17, '모자라면 마지막 칸을 붙든다')
  // 차례는 되돌아가지 않는다
  let last = -1; for (let a = 0; a < .5; a += .001) { const c = at(a)!; assert.ok(six.cells.indexOf(c) >= six.cells.indexOf(last as number) || last === -1); last = c }
  // 맞은 멈춤(held) 동안은 맞힘 칸
  assert.equal(planAttackCell(six, .1, .2, .5, true), 14)
  assert.ok(Math.abs(planLength(six) - .46) < 1e-12 && Math.abs(planLead(six) - .16) < 1e-12)
})

test('열전: 계획이 있으면 맞힘 앞 마지막 칸이 휘두름 · 맞힘 칸은 예전 맞힘 때에 · 마무리는 공격 시계 안 · 그 앞 칸은 예비', () => {
  const role = attackRole('sword', six)
  assert.deepEqual(role.antic, [12]); assert.deepEqual(role.swing, [13]); assert.equal(role.contact, 14); assert.deepEqual(role.recover, [15, 16, 17])
  assert.equal(attackFrame(role, 0), 13); assert.equal(attackFrame(role, A.swing), 14); assert.equal(attackFrame(role, A.swing + .05 - 1e-9), 14)
  assert.equal(attackFrame(role, A.swing + .05), 15); assert.equal(attackFrame(role, A.window - 1e-6), 17); assert.equal(attackFrame(role, A.window), null)
  assert.equal(attackFrame(role, .01, false, true), 14, '맞은 멈춤')
  assert.ok((attackFrame(role, A.swing + .05 + A.moveRecover, true) ?? null) === null, '걷는 중이면 마무리를 짧게')
  // 계획 없는 역할은 예전 그대로
  assert.equal(attackRole('sword'), A.roles.strike); assert.equal(attackRole('bow'), A.roles.draw)
})

test('겨루기: 계획이 있으면 맞힘 칸이 예전 맞힘 칸(15)이 보이던 때에 선다 · 공격 길이 안', () => {
  const atlas = { ...pxAtlas('beom'), plan: { ...pxAtlas('beom').plan!, attack: six } }
  const ms = P.duel.fighterAttackMs, hitAt = LEGACY_ATLAS.attack.indexOf(15) / LEGACY_ATLAS.attack.length * ms
  assert.equal(fighterMotion(LEGACY_ATLAS, { kind: 'attack', t0: 0 }, hitAt + 1, false).frame, 15, '예전 맞힘 때')
  assert.equal(fighterMotion(atlas, { kind: 'attack', t0: 0 }, hitAt + 1, false).frame, 14, '계획의 맞힘 칸')
  assert.equal(fighterMotion(atlas, { kind: 'attack', t0: 0 }, 0, false).frame, 12)
  assert.equal(fighterMotion(atlas, { kind: 'attack', t0: 0 }, ms - 1, false).frame, 17)
})

test('싸움 자세: 가까이 적이 있으면 stance 칸 · 떠난 뒤 stanceLinger 초까지 · 그동안 깜빡임만 · 쓰는 띠는 아직 없다', () => {
  const plan: IdlePlan = { cells: 26, base: [0, 1], hold: 2.4, blink: 2, breath: [3], quirk: [22, 23, 24, 25], stance: [5, 6] }
  for (const name of ['beom', 'maehwa']) assert.equal(idlePlan(`anim-px/gen-${name}.png`)!.stance, undefined)
  const seed = idleSeed('beom'), seen = new Set<number>()
  for (let t = 0; t < 120; t += .02) seen.add(planFrame(plan, seed, t, false, true))
  assert.deepEqual([...seen].sort((a, b) => a - b), [2, 5, 6], 'stance 칸과 깜빡임만')
  assert.ok(idleEvents(plan, seed, 0).some(e => e.kind !== 'blink'), '자세가 아닐 땐 숨·버릇도 온다')
  // 판 위 — 적이 가까이 오면 자세 · 떠나면 stanceLinger 뒤 base
  const s = createHaebi(5, 'stage', 'axe', { stage: 'forest', simRules: '56B', kitRules: KIT_RULES })
  s.spawn = 1e9; s.nextElite = 1e9; s.nextBarrage = 1e9
  const o = { stride: 120, cells: 8, idle: { plan, seed } }
  for (let i = 0; i < 240; i++) { stepHaebi(s, { x: 0, y: 0 }, 1 / 120); heroPose(s, o) }
  assert.ok([0, 1, 2, 3, 22, 23, 24, 25].includes(heroPose(s, o).frame), '적이 없으면 base')
  spawnMob(s, 'club', undefined, true); const e = s.enemies[s.enemies.length - 1]!; e.x = s.x + I.stanceR - 20; e.y = s.y; e.cd = 99; e.hp = e.max = 1e9
  s.ranks[KIT_RULES ? 'axe' : 'axe'] = 1; s.cool.axe = 99
  heroPose(s, o); assert.ok([5, 6, 2].includes(heroPose(s, o).frame), `가까이 적 → 자세 (${heroPose(s, o).frame})`)
  e.x = s.x + I.stanceR * 4
  for (let i = 0; i < Math.round((I.stanceLinger - .3) * 120); i++) { s.t += 1 / 120; heroPose(s, o) }
  assert.ok([5, 6, 2].includes(heroPose(s, o).frame), '떠난 뒤 잠깐은 자세')
  for (let i = 0; i < Math.round(.6 * 120); i++) { s.t += 1 / 120; heroPose(s, o) }
  assert.ok(![5, 6].includes(heroPose(s, o).frame), 'stanceLinger 뒤 base')
})

test('매화 계획과 덧 띠 · 겨루기도 도트 띠', () => {
  const m = idlePlan('anim-px/gen-maehwa.png')!
  // 12-14 새로 그린 매화: 덧 띠는 쓰러짐 넷 · 활 쏘기 다섯 · 맞음 둘 · 12-26 에 같은 사람으로 그린 버릇 넷·일어남 둘을 뒤에 이었다
  assert.equal(m.cells, 37); assert.deepEqual(m.fall, [20, 21, 22, 23]); assert.deepEqual(m.attack!.cells, [24, 25, 26, 27, 28]); assert.equal(m.attack!.hit, 2); assert.deepEqual(m.hurt, [29, 30]); assert.deepEqual(m.quirk, [31, 32, 33, 34]); assert.deepEqual(m.rise, [35, 36])
  const png = readFileSync(new URL('../public/realm/anim-px/gen-maehwa-x.png', import.meta.url)), main = readFileSync(new URL('../public/realm/anim-px/gen-maehwa.png', import.meta.url))
  assert.equal(png.readUInt32BE(16), main.readUInt32BE(16) / 20 * (m.cells - 20)); assert.equal(png.readUInt32BE(20), m.xGeom!.h)
  assert.deepEqual(pxAtlas('maehwa').fall, [20, 21, 22, 23])
  // 달빛 (덧 띠 「머리카락 넘기기」)
  const d = idlePlan('anim-px/gen-base-w-31-dabeol-dalbit.png')!
  assert.ok(d.cells >= 30); assert.deepEqual(d.hurt, [26, 27]); assert.deepEqual(d.quirk, [22, 23, 24, 25]); assert.deepEqual(d.quirkTimes, [.28, .42, .3, .25]); assert.deepEqual(d.fall, [18, 20, 21, 19])
  const dx = readFileSync(new URL('../public/realm/anim-px/gen-base-w-31-dabeol-dalbit-x.png', import.meta.url)), dm = readFileSync(new URL('../public/realm/anim-px/gen-base-w-31-dabeol-dalbit.png', import.meta.url))
  assert.equal(dx.readUInt32BE(16), dm.readUInt32BE(16) / 20 * (d.cells - 20)); assert.equal(dx.readUInt32BE(20), dm.readUInt32BE(20))
})

test('범 할퀴기(덧 띠 26~33): 26·27 예비 · 28 휘두름 · 29 맞힘이 예전 맞힘 때 · 코드 런지·늘임·잔상은 끈다 · 겨루기도', () => {
  const beom = idlePlan('anim-px/gen-beom.png')!
  assert.equal(beom.cells, 38); assert.deepEqual(beom.hurt, [34, 35]); assert.deepEqual(beom.attack!.cells, [26, 27, 28, 29, 30, 31, 32, 33]); assert.equal(beom.attack!.hit, 3)
  const role = attackRole('dagger', beom.attack)
  assert.deepEqual(role.antic, [26, 27]); assert.deepEqual(role.swing, [28]); assert.equal(role.contact, 29); assert.deepEqual(role.recover, [30, 31, 32, 33])
  assert.equal(attackFrame(role, 0), 28); assert.equal(attackFrame(role, A.swing), 29); assert.equal(attackFrame(role, A.swing + .07 - 1e-9), 29, '맞힘 칸 .07초 그대로')
  assert.deepEqual([...new Set(Array.from({ length: 300 }, (_, i) => attackFrame(role, i / 1000)))], [28, 29, 30, 31, 32, 33], '공격 시계 안에 차례대로 다 보인다')
  // 판 위 — 그린 공격 칸에는 코드 런지·늘임·잔상이 없다
  const s = createHaebi(5, 'stage', 'dagger', { stage: 'forest', simRules: '56B', kitRules: KIT_RULES })
  s.spawn = 1e9; s.nextElite = 1e9; s.nextBarrage = 1e9
  spawnMob(s, 'club', undefined, true); const e = s.enemies[s.enemies.length - 1]!; e.x = s.x + 40; e.y = s.y; e.hp = e.max = 1e9; e.cd = 99
  const o = { stride: 120, cells: 8, idle: { plan: beom, seed: idleSeed('beom') } }
  let seen = 0
  for (let i = 0; i < 4 * 120; i++) { stepHaebi(s, { x: 0, y: 0 }, 1 / 120); const p = heroPose(s, o); if (beom.attack!.cells.includes(p.frame)) { seen++; assert.equal(p.dx, 0); assert.equal(p.sx, 1); assert.equal(p.ghosts, 0) } }
  assert.ok(seen > 10, `공격 칸을 보였다 (${seen})`)
  // 겨루기: 맞힘 칸 29 가 예전 맞힘 때 · 코드 런지 없음
  const atlas = pxAtlas('beom'), ms = P.duel.fighterAttackMs, hitAt = LEGACY_ATLAS.attack.indexOf(15) / LEGACY_ATLAS.attack.length * ms
  assert.deepEqual(fighterMotion(atlas, { kind: 'attack', t0: 0 }, hitAt + 1, false), { frame: 29, dx: 0 })
})

test('새 길로 다시 그린 띠(범 · 매화 · 달빛)는 옛 2배 띠를 잇지 않고 · 발 줄·키는 새 그림 실측', async () => {
  const { HERO_HD } = await import('../src/raid/hero-hd.ts')
  const { SPRITE_PX } = await import('../src/realm/data/spritePx.ts')
  for (const k of ['beom', 'maehwa', 'base-w-31-dabeol-dalbit']) {
    // 달빛은 12-16 새 띠가 제 HD 판(같은 시트에서 구운 _hd)을 같이 갖고 들어왔다 · 옛 2배 띠가 아니다
    assert.equal(HERO_HD[`anim-px/gen-${k}.png`], k === 'base-w-31-dabeol-dalbit' ? `anim-px/gen-${k}_hd.png` : undefined, k)
    const px = SPRITE_PX[`gen-${k}`]!
    assert.deepEqual(px.cell, [k === 'beom' ? 240 : 208, 160]); assert.equal(px.feet, 154, k)
  }
  assert.equal(SPRITE_PX['gen-beom']!.bodyPx, 140) // 12-15 새 그림 (칸 240×160)
 ; assert.equal(SPRITE_PX['gen-base-w-31-dabeol-dalbit']!.bodyPx, 139)
  assert.equal(SPRITE_PX['gen-maehwa']!.bodyPx, 136, '매화 149 에서 두건 위로 솟은 깃털 13 (headgear.json) 을 뺀 키')
})
