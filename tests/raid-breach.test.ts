// 83-BREACH 목책 돌파 큰 판 — 태그가 없으면 흔적이 없고 · 줄이 판 폭을 빈틈없이 막고 · 문을 부수면 지나가고 ·
// 본진 큰 문 → 성주 → 불가사리 차례 · 같은 씨앗 같은 입력은 같은 해시 · 부순 막사는 더 내보내지 않는다.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createHaebi, stepHaebi, choose, breachGoal, raidRulesForStage, BREACH_RULES, type HaebiRun, type RunInput } from '../src/raid/haebi.ts'
import { botChoice, botInput } from '../src/raid/haebi-replay.ts'
import { sweepWall, lineOpen, type Palisade } from '../src/raid/palisade.ts'
import { HAEBI_BREACH as HB, HAEBI_PALISADE as WL, HAEBI_RUN as C } from '../src/tune/params.ts'
import { breachOpts, shopBonus } from '../tools/raid-breach-balance.ts'

const sha = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const STILL: RunInput = { x: 0, y: 0 }
const breach = (seed = 7, kit: 'axe' | 'bow' | 'sword' | 'dagger' = 'axe', shop = 1) => createHaebi(seed, 'stage', kit, breachOpts(shopBonus(shop)))
const lines = (s: HaebiRun) => { const out: Palisade[] = []; for (let L = s.palisade; L; L = L.next) out.push(L); return out }
/** 레벨 카드가 뜨면 봇이 고르고 · 아니면 input 으로 한 틀 */
function step(s: HaebiRun, input: RunInput | ((s: HaebiRun) => RunInput), secs: number) {
  const end = s.t + secs
  while (s.state === 'playing' && s.t < end) { if (s.offers.length) choose(s, botChoice(s, 'storm')); else stepHaebi(s, typeof input === 'function' ? input(s) : input, 1 / 60) }
}
/** 독으로 쓰러뜨린다 (판의 hit 길을 그대로 탄다 — 막사·성주의 죽음 처리까지) */
const poison = (e: HaebiRun['enemies'][number]) => { e.hp = 1; e.poison = 1; e.pdps = 1e6 }

describe('83-BREACH 목책 돌파', () => {
  it('태그가 없으면 흔적이 없다 (옛 목책 판 · 다른 스테이지는 태그가 있어도 그대로)', () => {
    const old = createHaebi(7, 'stage', 'axe', breachOpts(shopBonus(1), false))
    step(old, s => botInput(s, .5), 30)
    const json = JSON.stringify(old)
    assert.equal(old.breach, undefined)
    assert.equal(old.palisade?.next, undefined)
    assert.equal(old.wide?.world, undefined)
    for (const key of ['"breach"', '"world"', '"next":{', '"archer"', '"tent"', '"from"']) assert.ok(!json.includes(key), `${key} 가 옛 판에 생겼다`)
    // 다른 스테이지는 태그를 켜도 글자 하나까지 같다
    const forestOpts = { ...breachOpts(shopBonus(1), false), stage: 'forest' as const, simRules: raidRulesForStage('forest') }
    const a = createHaebi(11, 'stage', 'sword', forestOpts), b = createHaebi(11, 'stage', 'sword', { ...forestOpts, breachRules: BREACH_RULES })
    step(a, s => botInput(s, .5), 20); step(b, s => botInput(s, .5), 20)
    assert.equal(sha(a), sha(b))
  })

  it('세로로 긴 길 · 줄 둘(본진이 맨 앞) · 장수는 아래에서 · 막사는 줄 뒤에', () => {
    const s = breach()
    const [main, outer] = lines(s)
    assert.ok(main && outer && lines(s).length === 2)
    assert.equal(main.y, WL.y, '본진은 원래 판의 줄 자리')
    assert.ok(outer.y > main.y && s.y > outer.y, '장수 · 바깥 줄 · 본진 차례로 위로')
    assert.deepEqual(s.wide?.world, { left: 0, top: HB.top, right: C.width, bottom: HB.bottom })
    assert.equal(s.breach!.tents.length, HB.tent.spots.flat().length)
    for (const t of s.breach!.tents) assert.ok(t.y < lines(s)[t.line]!.y, '막사는 그 줄 뒤(위)')
  })

  it('줄은 판 폭을 빈틈없이 막는다 — 장수도 적도 부수기 전엔 못 지나간다', () => {
    const s = breach()
    for (const L of lines(s)) {
      for (let x = 1; x < C.width; x += 4) assert.ok(sweepWall(L, x, L.y + 60, x, L.y - 60, WL.heroR), `x ${x} 에 빈틈 (줄 y ${L.y})`)
      assert.equal(lineOpen(L), false)
    }
    // 장수: 바깥 줄 바로 아래에서 위로 2초 밀어도 줄 아래에 있다 (미는 동안 마디가 깎이긴 한다)
    const outer = lines(s)[1]!
    s.x = 700; s.y = outer.y + 80
    step(s, { x: 0, y: -1 }, 2)
    assert.ok(s.y > outer.y, `장수가 줄을 넘었다 (${s.y})`)
    // 적: 줄 사이(바깥 줄 위)의 적은 장수 쪽으로 오지만 줄을 넘지 못한다
    const foe = s.enemies.find(e => e.tent === undefined && e.kind !== 'boss')!
    foe.x = 700; foe.y = outer.y - 120
    const id = foe.id
    step(s, STILL, 3)
    const after = s.enemies.find(e => e.id === id)
    if (after && after.hp > 0) assert.ok(after.y < outer.y, `적이 줄을 넘었다 (${after.y})`)
  })

  it('큰 문을 부수면 그 자리로 지나간다', () => {
    const s = breach()
    const outer = lines(s)[1]!, gate = outer.pieces.find(p => p.kind === 'g')!, gx = (gate.x0 + gate.x1) / 2
    gate.hp = 0; gate.brokenAt = s.t; outer.gateBrokenAt = s.t
    assert.equal(sweepWall(outer, gx, outer.y + 60, gx, outer.y - 60, WL.heroR), null, '부순 문 자리는 막지 않는다')
    s.x = gx; s.y = outer.y + 80
    step(s, { x: 0, y: -1 }, 1.5)
    assert.ok(s.y < outer.y, `장수가 문을 못 지나갔다 (${s.y})`)
  })

  it('본진 큰 문이 부서지면 성주 · 성주가 쓰러지면 불가사리 (시간이 아니라 진척)', () => {
    const s = breach()
    step(s, STILL, 2)
    assert.equal(s.giantFlow?.midSpawned, false, '문이 성하면 성주는 아직')
    const main = s.palisade!, gate = main.pieces.find(p => p.kind === 'g')!
    gate.hp = 0; gate.brokenAt = s.t; main.gateBrokenAt = s.t
    step(s, STILL, 1 / 30)
    assert.equal(s.giantFlow?.midSpawned, true, '문이 부서지면 곧 성주')
    assert.ok(s.t < HB.midAt)
    const mid = s.enemies.find(e => e.bossRole === 'midboss')!
    assert.ok(mid.y < main.y, '성주는 본진 안쪽에서 나온다')
    assert.ok(Math.abs(mid.x - (gate.x0 + gate.x1) / 2) < 1, '부서진 큰 문 자리')
    assert.equal(s.giantFlow?.finalSpawned, false, '성주가 살아 있으면 불가사리는 아직')
    step(s, STILL, 5)
    assert.equal(s.giantFlow?.finalSpawned, false)
    poison(s.enemies.find(e => e.bossRole === 'midboss')!)
    step(s, STILL, 1 / 30)
    assert.equal(s.giantFlow?.midDefeated, true)
    assert.equal(s.giantFlow?.finalSpawned, false, `giantDelay(${HB.giantDelay}초) 전`)
    step(s, STILL, HB.giantDelay + .1)
    assert.equal(s.giantFlow?.finalSpawned, true, '성주가 쓰러지고 불가사리')
    assert.ok(s.enemies.some(e => e.giant?.kind === 'bulgasari'))
  })

  it('늦으면(midAt) 성주가 본진 큰 문을 안에서 부수고 나온다 · 판 시간 상한', () => {
    const s = breach()
    assert.ok(HB.timeCap > HB.midAt)
    s.t = HB.midAt - .01
    step(s, STILL, .05)
    assert.equal(s.giantFlow?.midSpawned, true)
    assert.equal(s.breach?.forced, true)
    assert.ok(s.palisade!.pieces.find(p => p.kind === 'g')!.hp <= 0)
  })

  // 83-BREACH 를 넣기 전 HEAD(6209ca8ac) 사본에서 같은 판을 돌려 구운 값 — 옛 목책 판(태그 없음)과 태그를 켠 숲 판이 글자 하나 안 달라졌다
  it('옛 판 120초 해시가 83-BREACH 전과 같다 (봇 · 상점 절반)', () => {
    const half = shopBonus(.5)
    const opts = (stage: 'palisade' | 'forest', extra: object) => Object.assign({ stage, shortRun: true as const, bonus: half, permanentAwake: false, appearanceAwake: true, simRules: raidRulesForStage(stage), mastery: false }, breachOpts(half, false), extra, { stage, simRules: raidRulesForStage(stage) })
    const run = (stage: 'palisade' | 'forest', kit: 'axe' | 'bow' | 'sword', seed: number, extra: object = {}) => { const s = createHaebi(seed, 'stage', kit, opts(stage, extra)); step(s, x => botInput(x, .5), 120); return sha(s) }
    assert.equal(run('palisade', 'axe', 7), '1b6056cf6a86f9b2df0eb6b59a525bb6fed76e2da7dc3a4e827923cf3d7a260d')
    assert.equal(run('palisade', 'bow', 11), 'ad1b86c2c5159148ed78a6e96b24151c8832d258e6793246bc88ee1c05db2668')
    assert.equal(run('forest', 'sword', 3, { breachRules: BREACH_RULES }), '3a70484efa617ef11a9e6be6505dcc464b40523aa57c0c9a90e1ae142de4a26b')
  })

  it('같은 씨앗 · 같은 입력이면 같은 해시', () => {
    const run = () => { const s = breach(23, 'sword', 1); step(s, x => botInput(x, .5), 60); return sha(s) }
    assert.equal(run(), run())
  })

  it('부순 막사는 더 내보내지 않는다 · 성한 막사는 내보낸다', () => {
    const s = breach(7, 'axe', 1)
    // 바깥 줄 막사 둘 가까이 (wake 안) · 장수는 가만히 · 막사 하나만 부순다
    s.y = lines(s)[1]!.y + 60; s.x = C.width / 2
    const [a, b] = s.breach!.tents.map((t, i) => ({ t, i })).filter(x => x.t.line === 1)
    poison(s.enemies.find(e => e.tent === a!.i)!)
    step(s, STILL, 1 / 30)
    assert.notEqual(a!.t.burntAt, undefined)
    const born = (i: number) => s.enemies.filter(e => e.from === i).length
    const before = born(a!.i)
    // 장수가 죽지 않게 (내보내는지만 본다)
    for (let k = 0; k < 4; k++) { s.hp = s.maxHp; step(s, STILL, HB.tent.every) }
    assert.equal(born(a!.i), before, '부순 막사에서 또 나왔다')
    assert.ok(born(b!.i) > 0, '성한 막사가 내보내지 않았다')
  })

  it('봇은 목표(막사 · 마디 · 문)를 찾아가 바깥 줄을 뚫는다', () => {
    const s = breach(7, 'axe', 1)
    assert.ok(breachGoal(s))
    step(s, x => botInput(x, .5), 60)
    assert.ok(lineOpen(lines(s)[1]!), '60초 안에 바깥 줄이 안 뚫렸다')
  })
})
