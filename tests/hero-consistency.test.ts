/**
 * 장수 한결같음 (형 12-24 「에셋은 검수를 한 상태여도 돌개나 노을 같은 거 못 잡아냈다면 테스트가 쓰레기」).
 * 그림 한 장이 아니라 「게임이 그 칸들을 어떻게 이어 쓰는가」를 잰다 — 재는 법·기준은 tools/hero-consistency-lint.ts.
 *  (1) 오늘 사람이 잡은 옛 사례가 걸린다 — 계획이 되돌아가면 깨진다
 *  (2) 재는 법의 함정(목에서 끊긴 머리 · 복사해 넣은 칸 · 기준선에만 남은 항목)이 되돌아가지 않는다
 * 전 장수를 도는 판정(기준선 밖 0 · 기준선에만 남은 것 0)은 npm run lint:assets 가 한다 — 여기서 또 돌리지 않는다
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { againstBaseline, cellOf, checkSameBody, inStripDir, checkVictory, checkWeaponOrder, measureCell, raidHeroes, sameBodyRows, usedCells, victoryRows, LIMIT, type Issue } from '../tools/hero-consistency-lint.ts'
import { HAEBI_ANIM, HAEBI_IDLE } from '../src/tune/params.ts'
import { attackRole } from '../src/raid/hero-motion.ts'
import { skillBodySource, skillStripFrame } from '../src/raid/haebi-view.ts'
import type { IdlePlan } from '../src/raid/hero-idle.ts'
import type { Kit } from '../src/raid/haebi.ts'

const plans = HAEBI_IDLE.plans as Readonly<Record<string, IdlePlan>>
const ARO = 'base-g-17-saro-isageum', DOLGAE = 'base-g-09-farmer-conscript'
/** 12-24 에 고치기 전 계획 (git show 0ab2c7fd7^:src/tune/params.ts) — 아로는 옷이 다른 덧 띠로 공격·버릇·맞음을 그렸고, 돌개는 기본 차례(12·13·14·15·16·17)였다 */
const OLD_ARO: IdlePlan = { cells: 38, base: [0, 1], hold: 2.4, fall: [18, 20, 21, 19], quirk: [22, 23, 24, 25], quirkTimes: [.3, .32, .4, .28], attack: { cells: [26, 27, 28, 29, 30, 31, 32, 33], times: [.09, .08, .11, .05, .15, .07, .08, .12], hit: 4 }, hurt: [34, 35], rise: [36, 37], xGeom: { h: 224, root: 92, foot: 216 } }
const OLD_DOLGAE: IdlePlan = { cells: 20, base: [0, 1], hold: 2.2 }

test('R1 같은 몸: 옷이 다른 덧 띠로 공격하던 옛 아로 계획이 걸리고 지금 계획은 안 걸린다', () => {
  // 옛 덧 띠(옷이 다른 그림)는 12-26 에 새로 그린 띠로 바뀌어 증거를 tests/fixtures/old-aro 에 남겼다
  const old = inStripDir('tests/fixtures/old-aro/', () => checkSameBody(ARO, OLD_ARO, 'sword'))
  assert.ok(old.some(i => i.what === '공격 옷 색' && i.value < LIMIT.cloth), `옛 아로 공격: ${JSON.stringify(old)}`)
  assert.ok(old.some(i => i.what === '맞음 옷 색'), '옛 아로 맞음')
  assert.deepEqual(checkSameBody(ARO, plans[ARO] ?? null, 'sword'), [], '지금 아로')
})

test('R1 같은 몸: 형이 합격시킨 대표 장수는 안 걸린다', () => {
  for (const [sprite, kit] of [['soseono', 'spear'], ['haebi', 'axe'], ['haesol', 'spear'], ['jumong', 'bow'], ['ara', 'sword'], ['bdanbi', 'dagger']] as const) {
    assert.deepEqual(checkSameBody(sprite, plans[sprite] ?? null, kit), [], sprite)
  }
})

test('R1 같은 몸: 계획이 쓰는 칸을 게임과 같은 법으로 고른다', () => {
  const none = usedCells(null, 'sword')
  assert.deepEqual(none.base, [...HAEBI_ANIM.idle])
  assert.deepEqual(none.uses.filter(u => u.use === 'attack').map(u => u.frame), [12, 13, 14, 15, 16, 17])
  assert.deepEqual(none.uses.filter(u => u.use === 'fall').map(u => u.frame), [18, 19])
  const old = usedCells(OLD_ARO, 'sword')
  assert.deepEqual(old.uses.filter(u => u.use === 'attack').map(u => u.frame), [12, 26, 27, 28, 29, 30, 31, 32, 33])
  assert.deepEqual(old.uses.filter(u => u.use === 'hurt').map(u => u.frame), [34, 35])
})

test('R1 같은 몸: 가는 목에서 끊긴 머리를 몸에 합쳐 잰다 (서기 칸은 머리 없는 키 · 공격 칸은 머리 있는 키로 재던 것)', () => {
  // 부들 서기 칸 0: 그림은 y 17~154 인데 머리가 빠지면 몸 덩이가 y 51 에서 시작했다 → 공격 몸 키가 1.27 배로 나왔다
  const idle = measureCell(cellOf('budeul', 0)!)!
  assert.ok(idle.body.t - idle.box.t <= 4, `부들 서기 칸의 몸 덩이 꼭대기 ${idle.body.t} · 그림 꼭대기 ${idle.box.t}`)
  for (const sprite of ['budeul', 'aw1-base-w-17-mahan-pearl-diver']) {
    const attack = sameBodyRows(sprite, plans[sprite] ?? null, sprite === 'budeul' ? 'dagger' : 'spear').rows.filter(r => r.use === 'attack')
    for (const r of attack) assert.ok(r.tall > .8 && r.tall < LIMIT.tall, `${sprite} 칸 ${r.frame} 몸 키 ${r.tall}`)
  }
})

test('R1 같은 몸: 서기 칸을 복사해 넣은 칸은 빼고, 같은 그림을 두 번 쓴 칸은 한 번만 센다', () => {
  // 해솔 덧 띠: 버릇 칸 22·23 은 서기 칸 0·1 의 복사 · 공격 칸 27 은 본 띠 칸 12 와 같은 그림
  const { rows } = sameBodyRows('haesol', plans.haesol ?? null, 'spear'), at = (f: number) => rows.find(r => r.frame === f)!
  assert.equal(at(22).dup, true); assert.equal(at(23).dup, true)
  assert.equal(at(27).print, at(12).print); assert.ok(!at(27).dup, '본 띠 공격 칸을 옮겨 둔 것은 진짜 공격 그림이라 빼지 않는다')
  // 버릇 묶음이 서기 칸 복사뿐이면 판정하지 않는다 — 옷이 다른 서기 칸 0 을 흉내 낼 수 없으니, 복사 칸만 버릇으로 쓰는 계획에서 버릇 항목이 안 나오는지 본다
  const onlyCopies: IdlePlan = { cells: plans.haesol!.cells, base: [0, 1], hold: 2, quirk: [22, 23] }
  assert.ok(!checkSameBody('haesol', onlyCopies, 'spear').some(i => i.what.startsWith('버릇')))
})

test('R2 그린 몸만: 그린 비기 칸이 없는 장수도 자기 띠 칸으로 비기를 그린다', () => {
  const kits: Kit[] = ['axe', 'bow', 'spear', 'sword', 'dagger', 'magic', 'sling', 'whip']
  for (const kit of kits) {
    // 그린 기술 판이 없으면(또는 아직 안 왔으면) 제 기술 칸이 있으면 그것, 없으면 자기 띠 공격 칸
    assert.equal(skillBodySource(kit, false, false, false), 'strip', kit)
    assert.equal(skillBodySource(kit, false, true, false), 'strip', kit)
    assert.equal(skillBodySource(kit, false, false, true), 'cast', kit)
  }
  // 대표 장수: 창·단검은 그린 판 · 다른 무기는 대표 기술일 때만 그린 판 — 강화·각성 비기처럼 대표 기술이 아닐 때 예전에는 코드로 지은 몸이었다
  assert.equal(skillBodySource('spear', true, false, false), 'painted')
  assert.equal(skillBodySource('dagger', true, false, false), 'painted')
  assert.equal(skillBodySource('axe', true, true, false), 'painted')
  assert.equal(skillBodySource('axe', true, false, false), 'strip')
  assert.equal(skillBodySource('bow', true, false, true), 'cast')
  // 자기 띠 칸: 준비 → 예비 → 휘두름 → 맞힘 → 마무리. 모든 장수 띠에서 그 칸은 그 장수의 공격 칸 가운데 하나다
  for (const h of raidHeroes()) {
    const role = attackRole(h.kit, h.plan?.attack), mine = new Set([role.ready, ...role.antic, ...role.swing, role.contact, ...role.recover])
    for (const t of [0, .1, .3, .49, .5, .55, .8, 1.4]) assert.ok(mine.has(skillStripFrame(role, t, .5, .4)), `${h.sprite} t=${t}`)
    assert.equal(skillStripFrame(role, .5, .5, .4), role.contact, `${h.sprite}: 맞히는 때에는 맞힘 칸`)
    assert.equal(skillStripFrame(role, 0, .5, .4), role.ready, `${h.sprite}: 처음은 준비 칸`)
  }
})

test('R3 무기 차례: 창을 머리 위로 치켜드는 옛 돌개 차례가 걸리고 지금 찌르기 차례는 안 걸린다', () => {
  const old = checkWeaponOrder(DOLGAE, OLD_DOLGAE, 'spear')
  assert.ok(old.some(i => i.what === '창 치켜듦' && i.frame === 13), `옛 돌개: ${JSON.stringify(old)}`)
  assert.deepEqual(plans[DOLGAE]?.attack?.cells, [12, 14, 15, 14, 17], '지금 돌개 차례')
  assert.deepEqual(checkWeaponOrder(DOLGAE, plans[DOLGAE] ?? null, 'spear'), [])
  for (const sprite of ['soseono', 'haesol']) assert.deepEqual(checkWeaponOrder(sprite, plans[sprite] ?? null, 'spear'), [], sprite)
  for (const sprite of ['noeul', 'jumong']) assert.deepEqual(checkWeaponOrder(sprite, plans[sprite] ?? null, 'bow'), [], sprite)
  // 못 재는 무기는 지어내지 않는다
  assert.deepEqual(checkWeaponOrder('haebi', plans.haebi ?? null, 'axe'), [])
})

test('R4 승리 그림 차림: 각성 초상을 승리 그림 자리에 놓으면 걸리고 평소 초상을 놓으면 안 걸린다', t => {
  const root = new URL('../public/realm/', import.meta.url), key = 'g-09-farmer-conscript'
  const path = (dir: string) => decodeURIComponent(new URL(`${dir}/${key}.jpg`, root).pathname).replace(/^\/([A-Za-z]:)/, '$1')
  const awake = victoryRows({ [key]: path('awaken') })
  if (!awake) { t.skip('파이썬(PIL)을 못 돌려 안 잼'); return }
  assert.equal(checkVictory(awake).length, 1, `각성 초상: ${JSON.stringify(awake)}`)
  assert.equal(checkVictory(victoryRows({ [key]: path('bust') })!).length, 0, '평소 초상')
  // 지금 돌개 승리 그림(삼베 옷)은 안 걸린다
  assert.equal(checkVictory(victoryRows()!.filter(r => r.key === key)).length, 0, '지금 돌개 승리 그림')
})

test('기준선: 새로 걸린 것도, 고쳐져서 기준선에만 남은 것도 실패로 친다', () => {
  const issue = (hero: string, rule: Issue['rule'] = 'R1'): Issue => ({ hero, rule, what: '공격 옷 색', value: .5, limit: LIMIT.cloth, note: '' })
  const known = new Set(['R1|가|공격 옷 색', 'R1|나|공격 옷 색', 'R4|다|공격 옷 색'])
  const r = againstBaseline([issue('가'), issue('라')], known)
  assert.deepEqual(r.fresh.map(i => i.hero), ['라'])
  // 「나」는 고쳐졌다 — 기준선에 남겨 두면 다시 망가져도 알려진 위반으로 지나가므로 지우라고 실패시킨다
  assert.deepEqual(r.stale, ['R1|나|공격 옷 색', 'R4|다|공격 옷 색'])
  // 못 잰 규칙(파이썬이 없어 R4 를 안 잰 판)의 항목은 고쳐진 것으로 치지 않는다
  assert.deepEqual(againstBaseline([issue('가'), issue('나')], known, ['R4']), { fresh: [], stale: [] })
  assert.ok(raidHeroes().length >= 300, '열전 장수 띠를 다 돈다')
})
