/**
 * 장수 열전은 장수마다 본편 한 달에 한 번 (realm/raid-month.ts · 형 11-19 「한 달에 장수들 열전 다 하고 다음 달」)
 *  - 11-22 형 「열전은 한 달에 한 캐릭터만 한 번」: 장수 전체에서도 한 달에 한 번 · 그 한 번은 지도 위 열전 표적(raid-bounty.ts)
 *  - 같은 달 두 번째 출전은 막힌다 · 다음 달에 풀린다 · 다른 장수는 따로 센다
 *  - 옛 저장(기록 없음 · 깨진 칸)은 깨지지 않고 열려 있다
 *  - 판의 셈은 이 기록을 읽지 않는다 (같은 명령이면 기록이 있든 없든 같은 다음 판)
 *  - 추천은 이번 달 나간 장수를 열전 카드로 권하지 않는다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { startMahan } from '../../src/realm/data/regions/mahan.ts'
import { startJumong } from '../../src/realm/data/regions/jumong.ts'
import { bustOf } from '../../src/realm/data/art.ts'
import { campaignRaidOpen, noteRaidIntro, markRaid, raidCap, raidMonthCap, raidMonthHeroes, raidMonthOpen, raidOpen, raidUsed } from '../../src/realm/raid-month.ts'
import { grantRaidBounty, mapRaidBounty, raidBounty, recentRaidWins, stageForNode, RAID_STAGES } from '../../src/realm/raid-bounty.ts'
import { advance, frontOdds } from '../../src/realm/season.ts'
import { JINWI_TALE, jinwiTaleOf, noteJinwiTale, winJinwiTale } from '../../src/realm/raid-tale.ts'
import { recHeroes, recsOf, type RecBook } from '../../src/ui/realm/recommend.ts'
import { getParam, setParam } from '../../src/tune/params.ts'
import type { Realm } from '../../src/realm/types.ts'

const book = (x: Partial<RecBook> = {}): RecBook => ({ quiet: {}, woke: [], ...x })

describe('열전 한 달에 한 번', () => {
  it('기본은 장수마다 한 번 · 장수 전체도 한 번', () => { assert.equal(raidCap(), 1); assert.equal(raidMonthCap(), 1) })

  it('같은 달 두 번째 출전은 막히고 다음 달에 풀린다', () => {
    const r = byeonhanMini(1)
    const [a, b] = recHeroes(r, r.player, bustOf)
    assert.ok(a && b)
    assert.equal(raidOpen(r, a.id), true)
    markRaid(r, a.id)
    assert.equal(raidUsed(r, a.id), 1)
    assert.equal(raidOpen(r, a.id), false, '같은 달 두 번째는 막힘')
    assert.equal(raidOpen(r, b.id), false, '11-22: 한 달에 장수 전체에서 한 번 — 다른 장수도 이번 달은 닫힘')
    assert.equal(raidMonthOpen(r), false)
    assert.deepEqual(raidMonthHeroes(r), [a.id])
    const next = advance(r, []).next
    assert.equal(next.season, r.season + 1)
    assert.equal(raidOpen(next, a.id), true, '다음 달 풀림')
    markRaid(next, b.id)
    assert.deepEqual(Object.keys(next.raidRuns ?? {}), [b.id], '지난 달 기록은 걷힌다')
  })

  it('옛 저장 · 깨진 칸은 열려 있다', () => {
    const r = byeonhanMini(1)
    const id = recHeroes(r, r.player, bustOf)[0]!.id
    delete r.raidRuns
    assert.equal(raidOpen(r, id), true)
    for (const bad of [null, 'x', 3, { [id]: null }, { [id]: { t: 'a', n: 1 } }, { [id]: { t: r.season } }]) {
      ;(r as unknown as { raidRuns: unknown }).raidRuns = bad
      assert.equal(raidOpen(r, id), true, JSON.stringify(bad))
    }
    ;(r as unknown as { raidRuns: unknown }).raidRuns = { [id]: null }
    markRaid(r, id)
    assert.equal(raidOpen(r, id), false)
  })

  it('한 달에 두 번으로 바꾸면 두 번째까지 열린다 (params)', () => {
    const was = getParam('realm.raidPerMonth')!, wasAll = getParam('realm.raidMonthAll')!
    setParam('realm.raidPerMonth', 2); setParam('realm.raidMonthAll', 3)
    try {
      const r = byeonhanMini(1), [a, b] = recHeroes(r, r.player, bustOf)
      markRaid(r, a!.id); assert.equal(raidOpen(r, a!.id), true)
      markRaid(r, a!.id); assert.equal(raidOpen(r, a!.id), false, '장수마다 두 번')
      assert.equal(raidOpen(r, b!.id), true, '전체 셋 중 둘 썼다')
      markRaid(r, b!.id); assert.equal(raidOpen(r, b!.id), false, '전체 셋을 다 썼다')
    } finally { setParam('realm.raidPerMonth', was); setParam('realm.raidMonthAll', wasAll) }
  })

  it('판의 셈은 기록을 읽지 않는다', () => {
    const a = byeonhanMini(3), b = byeonhanMini(3)
    for (const h of recHeroes(b, b.player, bustOf)) markRaid(b, h.id)
    const na = advance(a, []).next, nb = advance(b, []).next as Realm
    const strip = (x: Realm) => { const c = structuredClone(x); delete c.raidRuns; return JSON.stringify(c) }
    assert.equal(strip(na), strip(nb))
  })

  it('열전 표적: 같은 판 같은 달이면 늘 같다 · 우리 고을은 아니다 · 스테이지는 다섯 가운데', () => {
    const r = byeonhanMini(1)
    const b1 = raidBounty(r), b2 = raidBounty(structuredClone(r))
    assert.ok(b1 !== null)
    assert.deepEqual(b1, b2)
    assert.notEqual(r.nodes[b1.node]!.owner, r.player)
    assert.ok(RAID_STAGES.includes(b1.stage))
    assert.equal(b1.stage, stageForNode(r, r.nodes[b1.node]!))
    // 달이 바뀌어도 표적은 하나 · 판을 여러 달 넘겨도 늘 남의 고을
    let x: Realm = r
    for (let i = 0; i < 6; i++) { x = advance(x, []).next; const b = raidBounty(x); assert.ok(b === null || x.nodes[b.node]!.owner !== x.player) }
  })

  it('내정만 한 첫 달과 두 번째 달에는 열전을 권하지 않고 세 달을 마치면 연다', () => {
    let r = startJumong(17)
    const hero = recHeroes(r, r.player, bustOf)[0]!.id
    const building = { kind: 'build', faction: 'goguryeo', node: 'jm-jolbon-cap', what: 'moat' } as const
    for (let i = 0; i < 3; i++) {
      assert.ok(raidBounty(r))
      assert.equal(mapRaidBounty(r), null)
      assert.equal(campaignRaidOpen(r, hero), false)
      assert.deepEqual(recsOf(r, r.player, bustOf, {}, book()), [])
      const { next, report } = advance(r, i === 0 ? [building] : [])
      noteRaidIntro(r, next, report.lines)
      assert.equal(next.raidIntroReady, undefined)
      r = next
    }
    assert.equal(campaignRaidOpen(r, hero), true)
    assert.deepEqual(mapRaidBounty(r), raidBounty(r))
    assert.ok(mapRaidBounty(r))
  })

  it('한내 들 첫 행군은 본편 진척으로 수치만 남기고 무관한 열전을 띄우지 않는다', () => {
    const first = startMahan(17)
    const army = first.armies['a-mh-us2']!
    const road = Object.values(first.edges).find(e => (e.a === army.at && e.b === 'mh-handeul') || (e.b === army.at && e.a === 'mh-handeul'))
    assert.ok(road)
    const { next, report } = advance(first, [{ kind: 'march', army: army.id, edge: road.id, ambush: false }])
    noteRaidIntro(first, next, report.lines)
    assert.equal(next.armies[army.id]!.at, 'mh-handeul')
    assert.equal(next.raidIntroReady, true)
    assert.equal(mapRaidBounty(structuredClone(next)), null, '한내 들 첫 행군 뒤에는 무관한 토벌이 뜨지 않는다')
  })

  it('진위를 잡은 뒤 을음의 이야기만 열린다. 기록은 군량이나 성을 바꾸지 않는다', () => {
    const first = startMahan(2)
    const { hero, node, stage } = JINWI_TALE
    // 한내 들은 아직 우리 땅이 아니므로 진위로 가기 전에 군량을 챙긴다.
    const march = (army: string, edge: string) => ({ kind: 'march', army, edge, ambush: false, ration: 'full' } as const)
    assert.equal(jinwiTaleOf(first, hero), null)
    assert.equal(stage, 'ford')
    const gathered = advance(advance(first, [march('a-mh-us2', 'h04'), march('a-mh-us', 'h01')]).next, [march('a-mh-us', 'h05')]).next
    const beforeCapture = advance(gathered, []).next
    assert.equal(jinwiTaleOf(beforeCapture, hero), null)
    const { next, report } = advance(beforeCapture, [march('a-mh-us2', 'h06'), march('a-mh-us', 'h06')])
    assert.ok(report.lines.some(l => l.kind === 'take' && l.node === node && l.faction === next.player))
    noteJinwiTale(beforeCapture, next)
    assert.equal(jinwiTaleOf(next, hero), 'open')
    assert.equal(jinwiTaleOf(next, 'mh-onjo'), null)
    assert.equal(mapRaidBounty(next), null)
    const reread = JSON.parse(JSON.stringify(next)) as Realm
    reread.nodes[node]!.owner = 'mokji'
    assert.equal(jinwiTaleOf(reread, hero), 'open', '들었던 이야기는 고을을 다시 잃어도 남는다')
    const beforeWin = structuredClone(reread)
    assert.equal(winJinwiTale(reread, 'mh-onjo'), false)
    assert.equal(winJinwiTale(reread, hero), true)
    assert.deepEqual(reread, { ...beforeWin, jinwiTale: 'won' })
    assert.equal(winJinwiTale(reread, hero), false, '같은 설화의 중복 완수 없음')
  })

  it('잠긴 열전은 같은 고을에서 가장 가까운 열린 앞 단계로 표시한다', () => {
    const r = byeonhanMini(1)
    r.season = 3
    const bounty = mapRaidBounty(r)!
    assert.equal(bounty.stage, 'palisade')
    assert.deepEqual(mapRaidBounty(r, ['forest']), { ...bounty, stage: 'forest' })
    assert.deepEqual(mapRaidBounty(r, ['forest', 'ford']), { ...bounty, stage: 'ford' })
    assert.deepEqual(mapRaidBounty(r, ['forest', 'ford', 'palisade']), bounty)
  })
  it('지도에서 한 번 토벌하면 세 달 동안 새 표적이 떠오르지 않는다', () => {
    const r = byeonhanMini(1)
    r.season = 3
    const bounty = mapRaidBounty(r)!
    const hero = recHeroes(r, r.player, bustOf)[0]!.id
    assert.ok(grantRaidBounty(r, hero, bounty))
    for (const t of [3, 4, 5]) assert.equal(mapRaidBounty({ ...r, season: t }), null)
    assert.ok(mapRaidBounty({ ...r, season: 6 }))
  })

  it('열전 표적을 깨면 곡식·쇠가 들고 평정 깃발 · 같은 달 두 번은 안 준다 · 평정한 고을은 표적에서 빠진다', () => {
    const r = byeonhanMini(1)
    const b = raidBounty(r)!, hero = recHeroes(r, r.player, bustOf)[0]!.id
    const before = { ...r.stock[r.player]! }
    const got = grantRaidBounty(r, hero, b)
    assert.ok(got !== null && got.grain > 0 && got.iron > 0)
    assert.equal(r.stock[r.player]!.grain, before.grain + got.grain)
    assert.equal(r.stock[r.player]!.iron, before.iron + got.iron)
    assert.equal(grantRaidBounty(r, hero, b), null, '같은 달 같은 고을은 한 번')
    assert.deepEqual(recentRaidWins(r).map((w) => w.node), [b.node])
    const after = raidBounty(r)
    assert.ok(after === null || after.node !== b.node, '평정한 고을은 표적에서 빠진다')
  })

  it('토벌 뒤 같은 고을을 칠 때만 방어군의 시작 사기와 정면 승산이 바뀐다', () => {
    const base = startMahan(17)
    base.season = 3
    const a = base.armies['a-mh-us2']!
    a.at = 'mh-handeul'
    const node = 'mh-jinwi'
    const edge = base.edges['h06']!
    const bounty = { node, stage: stageForNode(base, base.nodes[node]!) }
    const cleared = structuredClone(base)
    assert.ok(grantRaidBounty(cleared, a.hero!, bounty))

    const odds = (r: Realm) => frontOdds(r, [{ army: r.armies[a.id]!, edge }], node)
    assert.ok(odds(cleared) > odds(base), '토벌한 쪽이 공격할 때 정면 승산이 올라간다')
    assert.equal(odds({ ...cleared, raidWins: [] }), odds(base))
    const saved = JSON.parse(JSON.stringify(cleared)) as Realm
    assert.equal(odds(saved), odds(cleared), '다시 불러와도 효과가 남는다')
    const expired = { ...saved, season: base.season + getParam('realm.raidPacifyMonths')! }
    assert.equal(odds(expired), odds({ ...expired, raidWins: [] }), '기간이 지나면 원래 승산이다')
    const legacy = structuredClone(saved)
    legacy.raidWins = legacy.raidWins!.map(({ defender: _defender, ...win }) => win)
    assert.equal(odds(legacy), odds(base), '예전 토벌 기록에는 방어군 효과를 소급하지 않는다')
    const thirdParty = structuredClone(cleared)
    thirdParty.nodes[node]!.owner = null
    assert.equal(odds(thirdParty), odds({ ...thirdParty, raidWins: [] }), '주인이 바뀌면 새 방어군에 붙지 않는다')

    const battle = (r: Realm) => {
      const order = { kind: 'march', army: a.id, edge: edge.id, ambush: false } as const
      const moved = advance(r, [order])
      const arrived = advance(moved.next, [])
      const l = [...moved.report.lines, ...arrived.report.lines].find(l => l.kind === 'battle' && l.node === node)
      assert.ok(l?.kind === 'battle' && l.start, '행군으로 실제 고을 전투를 연다')
      return l.start
    }
    const plain = battle(base), withRaid = battle(saved)
    assert.equal(withRaid.morale[0], plain.morale[0], '공격군 사기는 그대로')
    assert.ok(withRaid.morale[1] < plain.morale[1], '실제 전투에서도 방어군 사기가 낮다')
  })
  it('평정한 고을을 공격하지 않으면 토벌 기록은 달 진행에 영향을 주지 않는다', () => {
    const a = byeonhanMini(3), b = byeonhanMini(3)
    grantRaidBounty(b, recHeroes(b, b.player, bustOf)[0]!.id, raidBounty(b)!)
    const strip = (x: Realm) => { const c = structuredClone(x) as Partial<Realm>; delete c.raidWins; delete c.stock; return JSON.stringify(c) }
    assert.equal(strip(advance(a, []).next), strip(advance(b, []).next))
  })
})
