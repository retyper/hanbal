/**
 * 싸움 결과 판의 셈 (ui/realm/battletally.tallyOf) — 독립 검수(12-25)가 찾은 다섯 가지.
 *
 *  - 진 판: 뺏긴 군량(baggage)은 군대가 지고 있던 것 — 곳간 숫자를 움직이지 않는다 (「국고로」 차례 없음 · 나쁜 빛깔 줄로만)
 *  - 같은 고을에서 한 달에 두 번 싸워도 전리품이 두 판에 겹치지 않는다 (싸움 줄 뒤 ~ 다음 싸움 줄 앞의 것만)
 *  - 곳간 「넣기 전」 값은 0 아래로 가지 않는다 (달 끝 곳간에는 유지비가 빠져 있다)
 *  - 끝 수가 처음보다 큰 들판 싸움(항복병)에서도 지킨 몫은 1 을 넘지 않는다
 *  - 사람 수가 없는 옛 보고 줄은 메달을 내지 않는다
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { tallyOf } from '../../src/ui/realm/battletally.ts'
import { nodeSpecials } from '../../src/realm/economy.ts'
import { P } from '../../src/tune/params.ts'
import type { Realm, ReportLine } from '../../src/realm/types.ts'

type Battle = Extract<ReportLine, { kind: 'battle' }>
type Spoils = Extract<ReportLine, { kind: 'spoils' }>

function setup(grain: number, iron: number): { prev: Realm; next: Realm; me: string; foe: string; node: string } {
  const prev = byeonhanMini(1)
  const me = prev.armies['a-us']!.faction
  const foe = Object.keys(prev.factions).find((f) => f !== me)!
  const node = Object.keys(prev.nodes)[0]!
  const next = structuredClone(prev)
  next.stock[me] = { ...(next.stock[me] ?? { grain: 0, iron: 0 }), grain, iron }
  return { prev, next, me, foe, node }
}

const battle = (o: Partial<Battle> & Pick<Battle, 'node' | 'outcome' | 'defender' | 'atkFaction'>): Battle => ({
  kind: 'battle', attacker: 'a-us', allies: [], pincer: false, ambush: 'none', p: 0.5, captured: null, killed: null, militia: 0, ...o,
})
const spoils = (o: Omit<Spoils, 'kind'>): Spoils => ({ kind: 'spoils', ...o })

describe('싸움 결과 판의 셈 — 검수 지적 다섯', () => {
  it('합을 세지 않는 실시간 전장에서도 거의 잃지 않고 다 꺾으면 S 가 나온다', () => {
    const { prev, next, me, foe, node } = setup(500, 40)
    const one = (men: NonNullable<Battle['men']>): string | null =>
      tallyOf(prev, next, [battle({ node, outcome: 'win', atkFaction: me, defender: foe, men })], me)[0]!.rank
    assert.equal(one({ a0: 100, a1: 95, d0: 100, d1: 0 }), 'S')
    assert.notEqual(one({ a0: 100, a1: 40, d0: 100, d1: 60 }), 'S', '반 넘게 잃고 놓치면 S 가 아니다')
  })

  it('열세를 뒤집으면 등급이 한 칸 오르고, 첫 줄은 잘한 것이다 (형 12-25)', () => {
    const { prev, next, me, foe, node } = setup(500, 40)
    const men = { a0: 100, a1: 20, d0: 100, d1: 40 }
    const one = (p: number): ReturnType<typeof tallyOf>[number] => tallyOf(prev, next, [battle({ node, outcome: 'win', atkFaction: me, defender: foe, men, p })], me)[0]!
    const RANKS = ['C', 'B', 'A', 'S'], plain = one(0.5), won = one(0.05)
    const byScore = won.score >= P.realm.tallyRankS ? 3 : won.score >= P.realm.tallyRankA ? 2 : won.score >= P.realm.tallyRankB ? 1 : 0
    assert.equal(won.rank, RANKS[Math.min(3, byScore + 1)])
    assert.equal(won.praise, '열세를 뒤집고 이겼습니다')
    assert.notEqual(plain.praise, undefined)
    assert.notEqual(plain.praise, plain.why)
  })

  it('특산이 나는 고을을 차지한 달엔 특산 줄이 하나 뜬다 · 안 나는 고을이나 진 판엔 없다', () => {
    const { prev, next, me, foe } = setup(500, 40)
    const ids = Object.keys(next.nodes)
    const rich = ids.find((n) => nodeSpecials(next, n).length > 0)!, bare = ids.find((n) => nodeSpecials(next, n).length === 0)
    const run = (node: string, won: boolean): (string | undefined)[] => {
      const nx = structuredClone(next)
      if (won) nx.nodes[node]!.owner = me
      return tallyOf(prev, nx, [battle({ node, outcome: won ? 'win' : 'lose', atkFaction: me, defender: foe }), ...(won ? [{ kind: 'take', faction: me, node, from: foe } as unknown as ReportLine] : [])], me)[0]!
        .rows.filter((x) => x.id === 'specials').map((x) => x.text)
    }
    assert.equal(run(rich, true).length, 1)
    assert.equal(run(rich, true)[0]!.split(' · ').length, nodeSpecials(next, rich).length)
    assert.deepEqual(run(rich, false), [])
    if (bare !== undefined) assert.deepEqual(run(bare, true), [])
  })

  it('진 판 · 물러나며 뺏긴 군량(baggage)은 곳간 숫자를 움직이지 않는다', () => {
    const { prev, next, me, foe, node } = setup(500, 40)
    const lines: ReportLine[] = [
      battle({ node, outcome: 'lose', atkFaction: me, defender: foe, men: { a0: 100, a1: 60, d0: 80, d1: 70 } }),
      spoils({ faction: foe, from: me, node, how: 'baggage', grain: 45, iron: 0 }),
    ]
    const ts = tallyOf(prev, next, lines, me)
    assert.equal(ts.length, 1)
    const T = ts[0]!
    assert.equal(T.good, false)
    assert.equal(T.rank, null)
    assert.deepEqual(T.grain, [500, 500], '진 판은 곳간이 그대로 (전엔 [545,500])')
    assert.deepEqual(T.iron, [40, 40])
    const robbed = T.rows.find((x) => x.id === 'robbed')
    assert.ok(robbed !== undefined && robbed.value === 45 && robbed.tone === 'bad' && robbed.sign === '-')
    assert.equal(T.rows.some((x) => x.id === 'grain' || x.id === 'iron'), false)
  })

  it('진 판 · 고을을 내주며 뺏긴 곡식·철도 나쁜 빛깔 줄로 보이고 곳간 숫자는 꾸미지 않는다', () => {
    const { prev, next, me, foe, node } = setup(500, 40)
    prev.nodes[node]!.localGrain = 30
    const lines: ReportLine[] = [
      battle({ node, outcome: 'win', atkFaction: foe, defender: me, attacker: 'a-foe', men: { a0: 100, a1: 80, d0: 60, d1: 20 } }),
      spoils({ faction: foe, from: me, node, how: 'take', grain: 80, iron: 12 }),
    ]
    const T = tallyOf(prev, next, lines, me)[0]!
    assert.equal(T.good, false)
    assert.deepEqual(T.grain, [500, 500])
    assert.deepEqual(T.iron, [40, 40])
    assert.equal(T.rows.find((x) => x.id === 'robbed')?.value, 80)
    const ri = T.rows.find((x) => x.id === 'robbedIron')
    assert.ok(ri !== undefined && ri.value === 12 && ri.tone === 'bad' && ri.sign === '-')
  })

  it('한 달에 같은 고을에서 두 번 싸워도 전리품이 두 판에 겹치지 않는다', () => {
    const { prev, next, me, foe, node } = setup(300, 50)
    const men = { a0: 100, a1: 90, d0: 80, d1: 10 }
    const lines: ReportLine[] = [
      battle({ node, outcome: 'win', atkFaction: me, defender: foe, key: 'k1', men }),
      spoils({ faction: me, from: foe, node, how: 'baggage', grain: 40, iron: 0 }),
      battle({ node, outcome: 'win', atkFaction: me, defender: foe, key: 'k2', men }),
      spoils({ faction: me, from: foe, node, how: 'baggage', grain: 25, iron: 0 }),
      spoils({ faction: me, from: foe, node, how: 'take', grain: 0, iron: 5 }),
    ]
    const ts = tallyOf(prev, next, lines, me)
    assert.equal(ts.length, 2)
    const [a, b] = [ts[0]!, ts[1]!]
    assert.equal(a.key, 'k1')
    assert.equal(a.rows.find((x) => x.id === 'grain')?.value, 40, '첫 싸움은 제 전리품만 (전엔 65)')
    assert.equal(a.rows.some((x) => x.id === 'iron'), false)
    assert.equal(b.rows.find((x) => x.id === 'grain')?.value, 25)
    assert.equal(b.rows.find((x) => x.id === 'iron')?.value, 5)
    assert.deepEqual(b.grain, [275, 300])
    assert.deepEqual(b.iron, [45, 50])
    assert.deepEqual(a.grain, [235, 275])
    assert.deepEqual(a.iron, [45, 45])
  })

  it('곳간 「넣기 전」 값은 0 아래로도, 끝 값 위로도 가지 않는다', () => {
    const { prev, next, me, foe, node } = setup(20, 3)
    const lines: ReportLine[] = [
      battle({ node, outcome: 'rout', atkFaction: me, defender: foe, men: { a0: 100, a1: 90, d0: 80, d1: 10 } }),
      spoils({ faction: me, from: foe, node, how: 'take', grain: 50, iron: 9 }),
    ]
    const T = tallyOf(prev, next, lines, me)[0]!
    assert.deepEqual(T.grain, [0, 20], '전엔 [-30,20]')
    assert.deepEqual(T.iron, [0, 3])
    for (const v of [T.grain, T.iron]) assert.ok(v[0] >= 0 && v[0] <= v[1])
  })

  it('끝 수가 처음보다 큰 들판 싸움 — 지킨 몫은 1 을 넘지 않고 피해는 0', () => {
    const { prev, next, me, foe, node } = setup(100, 10)
    const lines: ReportLine[] = [
      battle({ node, outcome: 'rout', atkFaction: me, defender: foe, field: true, men: { a0: 100, a1: 130, d0: 100, d1: 0 } }),
    ]
    const T = tallyOf(prev, next, lines, me)[0]!
    assert.equal(T.score, Math.round(P.realm.tallyKeep + P.realm.tallyKill + P.realm.tallyFast), '지킨 몫 1 + 꺾은 몫 1 · 합이 없어 빠르기 몫까지 (전엔 지킨 몫이 1.3)')
    assert.equal(T.rows.find((x) => x.id === 'lost')?.value, 0)
    assert.equal(T.rows.find((x) => x.id === 'lost')?.tone, 'plain')
  })

  it('사람 수가 없는 옛 보고 줄 — 이겨도 메달을 내지 않는다', () => {
    const { prev, next, me, foe, node } = setup(100, 10)
    const T = tallyOf(prev, next, [battle({ node, outcome: 'win', atkFaction: me, defender: foe })], me)[0]!
    assert.equal(T.good, true)
    assert.equal(T.rank, null)
    assert.equal(T.rows.some((x) => x.id === 'kills' || x.id === 'lost'), false)
  })
})

describe('달아난 적은 벌점이 아니다 (형 12-26 「2600명 도망간 건 나보고 어쩌라고 C」)', () => {
  const rank = (outcome: Battle['outcome'], men: NonNullable<Battle['men']>): { rank: string | null; why?: string } => {
    const { prev, next, me, foe, node } = setup(500, 40)
    const t = tallyOf(prev, next, [battle({ node, outcome, defender: foe, atkFaction: me, men })], me)[0]!
    return { rank: t.rank, ...(t.why !== undefined ? { why: t.why } : {}) }
  }
  it('대승: 적의 열에 하나만 쓰러뜨리고 나머지가 달아나도, 우리가 거의 안 잃었으면 S', () => {
    const r = rank('rout', { a0: 1200, a1: 1160, d0: 3000, d1: 2695 })
    assert.equal(r.rank, 'S')
    assert.equal(r.why, undefined)
  })
  it('대승이라도 우리 군사를 많이 잃으면 한 칸 내려간다', () => {
    assert.equal(rank('rout', { a0: 1200, a1: 780, d0: 3000, d1: 2695 }).rank, 'A')
  })
  it('그냥 이긴 판은 쓰러뜨린 몫으로 갈린다', () => {
    const few = rank('win', { a0: 1200, a1: 1160, d0: 3000, d1: 2850 }), many = rank('win', { a0: 1200, a1: 1160, d0: 3000, d1: 2000 })
    assert.equal(few.rank, 'C')
    assert.ok(few.why !== undefined && /\d/.test(few.why), few.why ?? "")
    assert.equal(many.rank, 'S')
  })
  it('까닭에 적는 수는 결과 줄의 수와 같다 — 두 번 키우지 않는다 (격파 235 를 1,175 로 적었다 · 비평 12-27)', () => {
    const few = rank('win', { a0: 1200, a1: 1160, d0: 3000, d1: 2850 })
    assert.ok(few.why?.includes((150 * P.realm.menShown).toLocaleString('ko-KR')), few.why ?? '')
    assert.ok(!few.why?.includes((150 * P.realm.menShown * P.realm.menShown).toLocaleString('ko-KR')), few.why ?? '')
  })
  it('고을을 차지했으면 쓰러뜨린 수가 적어도 깎지 않는다 — 백기를 든 도읍이 C 였다 (비평 12-27)', () => {
    const { prev, next, me, foe, node } = setup(500, 40)
    const men = { a0: 443, a1: 429, d0: 920, d1: 873 }
    const one = (take: boolean): ReturnType<typeof tallyOf>[number] => tallyOf(prev, next, [battle({ node, outcome: 'win', atkFaction: me, defender: foe, men }),
      ...(take ? [{ kind: 'take', faction: me, node, from: foe } as unknown as ReportLine] : [])], me)[0]!
    assert.equal(one(true).rank, 'S')
    assert.equal(one(true).why, undefined)
    assert.notEqual(one(false).rank, 'S')
  })
  it('쓰러뜨린 적보다 우리가 더 많이 잃었으면 대승이어도 A 까지 — 까닭도 그렇게 적는다', () => {
    const r = rank('rout', { a0: 440, a1: 421, d0: 60, d1: 56 })
    assert.equal(r.rank, 'A')
    assert.match(r.why ?? '', /우리가 더 많이 잃었습니다/)
  })
})
