/**
 * 개척단 (src/realm/parties.ts · 형 2026-10-23: "백성 배치 … 아직도 이해가 안 돼" → 문명의 개척자처럼 말 하나)
 *
 *  - 꾸리면 그 고을 가구·곡식·나무가 빠지고 개척단이 선다 · 길을 함께 주면 바로 떠난다
 *  - 빈땅에 닿으면 마을이 선다(settle 줄) · 우리 땅은 지나간다 · 남의 땅으로는 못 간다
 *  - 적 군대가 머무는 곳에 서면 흩어진다
 *  - 한 나라에 partyMax 까지 · 같은 판이면 같은 결과
 *  - 단추와 지도가 말한 달에 정말 마을이 선다 · 길이 막혀 못 떠나면 한 번, 까닭이 바뀌면 또 한 번 알린다 (비평 12-27)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { byeonhanMini } from '../../src/realm/data/regions/byeonhan-mini.ts'
import { joinable, partyCost, partyEta, partyMoves, partyRoute, partySize, partiesOf, stepParties } from '../../src/realm/parties.ts'
import { advance } from '../../src/realm/season.ts'
import { reportText } from '../../src/realm/data/prose.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { forceLang, tIn } from '../../src/i18n/index.ts'
import { reportEnAll } from '../../src/i18n/report-en.ts'
import { P } from '../../src/tune/params.ts'
import type { Realm, ReportLine } from '../../src/realm/types.ts'

/** 우리 고을 가운데 빈땅과 맞닿은 곳 하나 — (고을, 그 길, 빈땅) */
function frontier(r: Realm): { from: string; edge: string; to: string } {
  const me = r.player
  for (const n of Object.values(r.nodes).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (n.owner !== me || n.kind === 'wild' || n.kind === 'sodo') continue
    const m = partyMoves(r, me, n.id).find((x) => x.found)
    if (m !== undefined) return { from: n.id, edge: m.edge, to: m.to }
  }
  throw new Error('빈땅과 맞닿은 우리 고을이 없다')
}

const rich = (r: Realm): Realm => {
  r.stock[r.player]!.grain = 2000
  r.stock[r.player]!.wood = 200
  return r
}

describe('개척단', () => {
  it('꾸리면 가구·곡식·나무가 빠지고 개척단이 선다', () => {
    const r = rich(byeonhanMini(1))
    const { from } = frontier(r)
    const n = partySize(r, r.player, from)
    assert.ok(n >= P.realm.partyMin)
    const hh0 = r.nodes[from]!.hh
    const g0 = r.stock[r.player]!.grain
    const { next, report } = advance(r, [{ kind: 'party', faction: r.player, node: from }])
    const ps = partiesOf(next, r.player)
    assert.equal(ps.length, 1)
    assert.equal(ps[0]!.hh, n)
    assert.ok(report.lines.some((l) => l.kind === 'party'))
    assert.ok(next.nodes[from]!.hh <= hh0 - n + hh0 * 0.2) // 꾸린 만큼 빠진다 (그 계절 늘어난 몫은 덤)
    assert.ok(next.stock[r.player]!.grain <= g0 - partyCost(r, r.player, n).grain + 1000)
  })

  it('길을 함께 주면 떠나고, 빈땅에 닿으면 마을이 선다', () => {
    let r = rich(byeonhanMini(1))
    const { from, edge, to } = frontier(r)
    const first = advance(r, [{ kind: 'party', faction: r.player, node: from, edge }])
    let settled = first.report.lines.some((l) => l.kind === 'settle' && l.to === to)
    r = first.next
    for (let i = 0; i < 4 && !settled; i++) {
      const s = advance(r, [])
      settled = s.report.lines.some((l) => l.kind === 'settle' && l.to === to && l.faction === r.player)
      r = s.next
    }
    assert.ok(settled, '닿으면 마을이 서야 한다')
    assert.equal(r.nodes[to]!.owner, r.player)
    assert.ok(r.nodes[to]!.hh > 0)
    assert.equal(partiesOf(r, r.player).length, 0)
  })

  it('적 군대가 머무는 곳에 서면 흩어진다', () => {
    let r = rich(byeonhanMini(1))
    const { from } = frontier(r)
    r = advance(r, [{ kind: 'party', faction: r.player, node: from }]).next
    const foe = Object.values(r.armies).find((a) => a.faction !== r.player)!
    foe.at = from
    foe.march = null
    const s = advance(r, [])
    assert.ok(s.report.lines.some((l) => l.kind === 'partyLost'))
    assert.equal(partiesOf(s.next, r.player).length, 0)
  })

  it('한 나라에 partyMax 까지', () => {
    let r = rich(byeonhanMini(1))
    const { from } = frontier(r)
    for (let i = 0; i < P.realm.partyMax; i++) r = rich(advance(r, [{ kind: 'party', faction: r.player, node: from }]).next)
    assert.equal(partiesOf(r, r.player).length, P.realm.partyMax)
    assert.equal(partySize(r, r.player, from), 0)
  })

  it('같은 판 · 같은 명령이면 같은 결과', () => {
    const run = (): string => {
      let r = rich(byeonhanMini(2))
      const { from, edge } = frontier(r)
      r = advance(r, [{ kind: 'party', faction: r.player, node: from, edge }]).next
      for (let i = 0; i < 3; i++) r = advance(r, []).next
      return JSON.stringify([r.parties, r.nodes])
    }
    assert.equal(run(), run())
  })

  it('우리 고을에 선 개척단은 「자리 잡기」로 그 고을 백성이 된다 (이주)', () => {
    let r = rich(byeonhanMini(1))
    const { from } = frontier(r)
    r = advance(r, [{ kind: 'party', faction: r.player, node: from }]).next
    const p = partiesOf(r, r.player)[0]!
    assert.ok(joinable(r, p))
    const hh0 = r.nodes[from]!.hh
    const s = advance(r, [{ kind: 'partyJoin', party: p.id }])
    assert.equal(partiesOf(s.next, r.player).length, 0)
    assert.ok(s.report.lines.some((l) => l.kind === 'migrate' && l.walk === true && l.n === p.hh))
    assert.ok(s.next.nodes[from]!.hh >= hh0 + p.hh - 1)
  })

  it('빈땅·남의 땅에서는 자리 잡기가 안 된다', () => {
    const r = rich(byeonhanMini(1))
    const { to } = frontier(r)
    assert.equal(joinable(r, { id: 'x', faction: r.player, home: to, at: to, hh: 5, march: null }), false)
    const foeNode = Object.values(r.nodes).find((n) => n.owner !== null && n.owner !== r.player && n.kind !== 'sodo')!
    assert.equal(joinable(r, { id: 'y', faction: r.player, home: foeNode.id, at: foeNode.id, hh: 5, march: null }), false)
  })
})

/** 같은 빈땅으로 한 계절 뒤 닿는 우리 개척단 하나와 남의 개척단 하나 (형 10-25: 겹치면 누가 · 가는 사이 먼저 일구면) */
function race(): { r: Realm; to: string; ours: string; theirs: string; foe: string; foeHome: string; from: string } {
  const r = rich(byeonhanMini(1))
  const { from, edge, to } = frontier(r)
  const foe = Object.keys(r.factions).sort().find((f) => f !== r.player)!
  const foeHome = r.factions[foe]!.capital
  // 남의 것이 id 로는 앞선다 — 그래도 우리가 먼저여야 한다
  r.parties = {
    'party-0-aaa': { id: 'party-0-aaa', faction: foe, home: foeHome, at: foeHome, hh: 40, march: { from: foeHome, to, edge, left: 1 } },
    'party-0-zzz': { id: 'party-0-zzz', faction: r.player, home: from, at: from, hh: 50, march: { from, to, edge, left: 1 } },
  }
  return { r, to, ours: 'party-0-zzz', theirs: 'party-0-aaa', foe, foeHome, from }
}

describe('개척단 — 겹치거나 먼저 일궈졌을 때', () => {
  it('같은 계절 같은 빈땅에 닿으면 우리가 먼저 자리 잡고, 남의 개척단은 흩어지지 않고 돌아간다', () => {
    const { r, to, theirs, foe, foeHome } = race()
    const lines: Parameters<typeof stepParties>[1] = []
    stepParties(r, lines)
    assert.equal(r.nodes[to]!.owner, r.player)
    assert.ok(lines.some((l) => l.kind === 'settle' && l.faction === r.player && l.to === to))
    const back = r.parties?.[theirs]
    assert.ok(back !== undefined, '남의 개척단도 흩어지지 않는다')
    assert.equal(back!.at, foeHome)
    assert.equal(back!.hh, 40)
    assert.ok(lines.some((l) => l.kind === 'partyBack' && l.faction === foe && l.by === r.player))
  })

  it('가는 사이 남이 먼저 일궜으면 떠나온 곳으로 돌아와 멈춰 선다 · 가구는 그대로', () => {
    const { r, to, ours, theirs, foe, from } = race()
    delete r.parties![theirs]
    r.nodes[to]!.owner = foe
    const lines: Parameters<typeof stepParties>[1] = []
    stepParties(r, lines)
    const p = r.parties?.[ours]
    assert.ok(p !== undefined)
    assert.equal(p!.at, from)
    assert.equal(p!.march, null)
    assert.equal(p!.hh, 50)
    assert.ok(lines.some((l) => l.kind === 'partyBack' && l.faction === r.player && l.by === foe && l.back === from))
    assert.ok(!lines.some((l) => l.kind === 'partyLost'))
  })
})

describe('개척단 갈 곳(goal) — 도읍에 맞닿지 않은 빈땅 (형 11-01: "토함 산성 빈땅인데 왜 개척단이 안 보내지냐")', () => {
  /** 도읍 곁 빈땅 하나를 우리 마을로 만들고, 그 너머의 빈땅(도읍과 안 맞닿음)을 찾는다 */
  function twoHop(): { r: Realm; cap: string; far: string; via: string } {
    const r = rich(startRegion('yeongnam', 7, 'golbeol'))
    const me = r.player
    const cap = r.factions[me]!.capital
    const near = new Set(partyMoves(r, me, cap).map((m) => m.to))
    for (const m of partyMoves(r, me, cap).filter((x) => x.found)) {
      const v = r.nodes[m.to]!
      v.owner = me
      v.hh = 40
      const far = partyMoves(r, me, m.to).find((x) => x.found && !near.has(x.to) && x.to !== cap)
      if (far !== undefined) return { r, cap, far: far.to, via: m.to }
      v.owner = null
      v.hh = 0
    }
    throw new Error('두 칸 너머 빈땅이 없다')
  }

  it('partyRoute 는 우리 마을을 거쳐 닿는 길을 준다', () => {
    const { r, cap, far } = twoHop()
    const route = partyRoute(r, r.player, cap, far)
    assert.ok(route !== null && route.edge !== '' && route.turns >= 2)
  })

  it('도읍에서 goal 로 꾸리면 저절로 걸어가 마을을 세운다', () => {
    const t = twoHop()
    let r = t.r
    r = advance(r, [{ kind: 'party', faction: r.player, node: t.cap, goal: t.far }]).next
    for (let i = 0; i < 24 && r.nodes[t.far]!.owner !== r.player; i++) r = advance(r, []).next
    assert.equal(r.nodes[t.far]!.owner, r.player)
  })

  it('같은 판이면 같은 결과 (A1)', () => {
    const run = (): string => {
      const t = twoHop()
      let r = advance(t.r, [{ kind: 'party', faction: t.r.player, node: t.cap, goal: t.far }]).next
      for (let i = 0; i < 6; i++) r = advance(r, []).next
      return JSON.stringify(r.parties ?? {}) + r.nodes[t.far]!.owner
    }
    assert.equal(run(), run())
  })
})

describe('개척단 갈 곳 — 길이 잠깐 막히면 기다린다 (리뷰 11-01)', () => {
  it('채비 중 다른 나라가 목적지를 차지하면 이유를 한 번 알리고 다시 보낼 수 있다', () => {
    const r = rich(startRegion('jumong', 11, 'goguryeo'))
    const home = r.factions[r.player]!.capital
    const goal = 'jm-gaema'
    const made = advance(r, [{ kind: 'party', faction: r.player, node: home, goal }]).next
    const party = partiesOf(made, r.player)[0]!
    assert.equal(party.goal, goal)
    made.nodes[goal]!.owner = 'haengin'
    made.nodes[goal]!.hh = 41
    made.season = party.readyAt!
    const { next, report } = advance(made, [])
    const stopped = next.parties![party.id]!
    assert.equal(stopped.goal, undefined)
    assert.equal(stopped.at, home)
    assert.equal(stopped.hh, party.hh)
    const line = report.lines.find((l) => l.kind === 'partyWait' && l.party === party.id)
    assert.ok(line?.kind === 'partyWait')
    assert.equal(line.why, 'goalLost')
    assert.match(reportText(made, next, line, r.player) ?? '', /새로 갈 곳/)
    assert.match(reportEnAll(made, next, line, r.player) ?? '', /new destination/)
    assert.ok(joinable(next, stopped))
    assert.ok(!advance(next, []).report.lines.some((l) => l.kind === 'partyWait' && l.party === party.id))
  })

  it('지나갈 우리 마을에 적 군대가 머물면 목표를 쥔 채 서 있다가, 비키면 다시 간다', () => {
    const r = rich(startRegion('yeongnam', 7, 'golbeol'))
    const me = r.player
    const cap = r.factions[me]!.capital
    const near = new Set(partyMoves(r, me, cap).map((m) => m.to))
    let via = '', far = ''
    for (const m of partyMoves(r, me, cap).filter((x) => x.found)) {
      const v = r.nodes[m.to]!
      v.owner = me
      v.hh = 40
      const f = partyMoves(r, me, m.to).find((x) => x.found && !near.has(x.to) && x.to !== cap)
      if (f !== undefined) { via = m.to; far = f.to; break }
      v.owner = null
      v.hh = 0
    }
    assert.ok(far !== '')
    // 지나갈 마을에만 길이 있게 — 다른 길로 돌아가면 시험이 안 된다
    assert.ok(partyRoute(r, me, cap, far) !== null)
    const foe = Object.keys(r.factions).find((f) => f !== me)!
    const any = Object.values(r.armies).find((a) => a.faction === foe)!
    const blocker = { ...structuredClone(any), id: 'test-block', at: via, march: null }
    r.armies['test-block'] = blocker
    r.parties = { pz: { id: 'pz', faction: me, home: cap, at: cap, hh: 30, march: null, goal: far } }
    stepParties(r, [])
    const p = r.parties['pz']!
    assert.equal(partyRoute(r, me, cap, far), null, "적 군대가 지나갈 마을을 막아야 한다")
    {
      assert.equal(p.goal, far) // 막혔어도 목표는 그대로
      assert.equal(p.march, null)
      delete r.armies['test-block']
      stepParties(r, [])
      assert.ok(r.parties['pz']?.march !== null || r.nodes[far]!.owner === me) // 비키면 떠난다
    }
  })
})

/** 도읍 곁 빈땅 둘을 우리 마을로 삼아 고개와 나루 너머까지 걸어가는 판 — `month` 달째(0 = 3월)에 */
function wide(month: number): { r: Realm; me: string; cap: string; goals: string[] } {
  const r = rich(startRegion('yeongnam', 7, 'daegaya'))
  const me = r.player, cap = r.factions[me]!.capital
  r.season = month
  r.card = null
  for (const m of partyMoves(r, me, cap, true).filter((x) => x.found).slice(0, 2)) {
    r.nodes[m.to]!.owner = me
    r.nodes[m.to]!.hh = 40
  }
  return { r, me, cap, goals: Object.values(r.nodes).filter((n) => n.owner === null && partyRoute(r, me, cap, n.id) !== null).map((n) => n.id).sort() }
}
/** 가는 길에 `why` 로 막히는 첫 개척단 */
function shut(why: 'winterPass' | 'summerFord'): { r: Realm; me: string; cap: string; goal: string; months: number } {
  for (let month = 0; month < 12; month++) {
    const w = wide(month)
    for (const goal of w.goals) {
      const e = partyEta(w.r, { kind: 'party', faction: w.me, node: w.cap, goal })
      if (e?.wait === why) return { ...w, goal, months: e.months }
    }
  }
  throw new Error(`${why} 로 막히는 길이 없다`)
}

describe('마을이 서기까지 몇 달 (partyEta · 비평 12-27: 「2달」이라던 개척단이 아홉 달 만에 마을을 열었다)', () => {
  it('어느 달에 보내도 말한 달에 마을이 선다 · 지도의 남은 달은 달마다 하나씩 준다 · 철에 막히는 길이면 까닭도 댄다', () => {
    const waits = new Set<string>()
    let trips = 0, short = 0
    for (let month = 0; month < 12; month++) {
      const { r, me, cap, goals } = wide(month)
      for (const goal of goals) {
        const o = { kind: 'party', faction: me, node: cap, goal } as const, e = partyEta(r, o)
        assert.ok(e !== null, `${month}: ${goal}`)
        trips++
        if (e.wait !== undefined) waits.add(e.wait)
        assert.ok(e.months > partyRoute(r, me, cap, goal)!.turns, '채비하는 달이 든다')
        if (e.months > partyRoute(r, me, cap, goal)!.turns + P.realm.partyPrepTurns) short++
        let s = advance(r, [o])
        for (let left = e.months - 1; left > 0; left--) {
          const p = partiesOf(s.next, me)[0]
          assert.ok(p !== undefined, `${month}: ${goal} 이(가) ${left}달 일찍 섰다`)
          assert.equal(partyEta(s.next, p.id)?.months, left, `${month}: ${goal} 지도의 남은 달`)
          s = advance(s.next, [])
        }
        assert.ok(s.report.lines.some((l) => l.kind === 'settle' && l.faction === me && l.to === goal), `${month}: ${goal} 이(가) ${e.months}달에 안 섰다`)
      }
    }
    assert.ok(trips >= 30 && short > 0, '막혀서 기다리는 길이 섞여 있어야 한다')
    assert.deepEqual([...waits].sort(), ['summerFord', 'winterPass'])
  })

  it('맞닿은 빈땅으로 보내는 단추(edge)도 같은 셈이고, 묻는 것은 판을 고치지 않는다', () => {
    const r = rich(startRegion('yeongnam', 7, 'daegaya'))
    const { from, edge, to } = frontier(r)
    const was = JSON.stringify(r)
    const e = partyEta(r, { kind: 'party', faction: r.player, node: from, edge })!
    assert.equal(JSON.stringify(r), was)
    let s = advance(r, [{ kind: 'party', faction: r.player, node: from, edge }])
    for (let i = 1; i < e.months; i++) s = advance(s.next, [])
    assert.ok(s.report.lines.some((l) => l.kind === 'settle' && l.to === to))
  })

  it('채비하는 동안 갈 곳을 바꾸면(partyGo) 바꾼 곳까지로 셈한다', () => {
    const { r, me, cap } = wide(0)
    const at = partyMoves(r, me, cap).find((m) => m.found && r.nodes[m.to]!.owner === null)!
    const s = advance(r, [{ kind: 'party', faction: me, node: cap }]).next
    const p = partiesOf(s, me)[0]!
    assert.equal(partyEta(s, p.id), null, '갈 곳이 없으면 달도 없다')
    const e = partyEta(s, { kind: 'partyGo', party: p.id, edge: at.edge })!
    let q = advance(s, [{ kind: 'partyGo', party: p.id, edge: at.edge }])
    for (let i = 1; i < e.months; i++) q = advance(q.next, [])
    assert.ok(q.report.lines.some((l) => l.kind === 'settle' && l.to === at.to))
  })

  it('갈 곳에 남의 군대가 머물면 언제 설지 말하지 않는다', () => {
    const { r, me, cap, goals } = wide(0)
    const o = { kind: 'party', faction: me, node: cap, goal: goals[0]! } as const
    const foe = Object.values(r.armies).find((a) => a.faction !== me)!
    foe.at = goals[0]!
    foe.march = null
    assert.equal(partyEta(r, o), null)
  })
})

describe('길이 막혀 못 떠나는 개척단은 까닭마다 한 번만 알린다 (비평 12-27)', () => {
  for (const why of ['winterPass', 'summerFord'] as const) it(why === 'winterPass' ? '겨울 고개' : '장마 나루', () => {
    const { r, me, cap, goal, months } = shut(why)
    const seen: Array<Extract<ReportLine, { kind: 'partyWait' }>> = []
    let s = advance(r, [{ kind: 'party', faction: me, node: cap, goal }]), prev = r, stuck = 0
    for (let i = 1; i <= months; i++) {
      for (const l of s.report.lines) if (l.kind === 'partyWait' && l.faction === me) {
        seen.push(l)
        assert.match(reportText(prev, s.next, l, me) ?? '', /떠나지 못했다/)
        assert.equal(reportText(prev, s.next, l, 'saro'), null, '남의 개척단은 모른다')
        forceLang('en')
        const en = reportEnAll(prev, s.next, l, me)
        forceLang('ko')
        assert.match(en ?? '', /cannot leave/)
        assert.doesNotMatch(en ?? '', /[가-힣]/)
      }
      const p = partiesOf(s.next, me)[0]
      if (p?.stuck !== undefined) { stuck++; assert.equal(p.stuck, why); assert.equal(p.march, null) }
      if (i < months) { prev = s.next; s = advance(s.next, []) }
    }
    assert.ok(stuck >= 1)
    assert.equal(seen.length, 1, '막힌 달마다 되풀이하지 않는다')
    assert.equal(seen[0]!.why, why)
    assert.equal(seen[0]!.to, goal)
    assert.ok(s.report.lines.some((l) => l.kind === 'settle' && l.to === goal), '길이 열리면 떠나 마을을 세운다')
  })

  it('갈 곳에 군대가 머물면 그 까닭으로 한 번 · 다시 떠나면 표가 지워져 다음에 막힐 때 또 알린다', () => {
    const { r, me, cap, goals } = wide(0)
    const goal = goals[0]!
    const foe = Object.values(r.armies).find((a) => a.faction !== me)!
    const home = foe.at
    foe.at = goal
    foe.march = null
    r.parties = { pz: { id: 'pz', faction: me, home: cap, at: cap, hh: 30, march: null, goal } }
    const step = (): ReportLine[] => { const lines: ReportLine[] = []; stepParties(r, lines); return lines.filter((l) => l.kind === 'partyWait') }
    assert.deepEqual(step().map((l) => l.kind === 'partyWait' && l.why), ['foe'])
    assert.deepEqual(step(), [])
    foe.at = home
    assert.deepEqual(step(), [])
    const p = r.parties['pz']
    assert.ok(p === undefined || (p.march !== null && p.stuck === undefined))
  })

  /** 겨울에만 막히는 빈땅 앞에 채비를 마치고 선 개척단을 `from` 달째부터 `to` 달째 앞까지 — 알린 달과 까닭. `army` 인 달에는 그 빈땅에 남의 군대가 선다 */
  function told(from: number, to: number, army: (season: number) => boolean, mark?: unknown): string[] {
    const { r, me, cap } = wide(9)
    const goal = Object.keys(r.nodes).sort().find((id) => r.nodes[id]!.owner === null && partyRoute(r, me, cap, id) === null && partyRoute(r, me, cap, id, true) !== null)!
    const foe = Object.values(r.armies).find((a) => a.faction !== me)!, home = foe.at, out: string[] = []
    foe.march = null
    r.parties = { pz: { id: 'pz', faction: me, home: cap, at: cap, hh: 30, march: null, goal, ...(mark !== undefined ? { stuck: mark as 'cut' } : {}) } }
    for (r.season = from; r.season < to; r.season++) {
      foe.at = army(r.season) ? goal : home
      const lines: ReportLine[] = []
      stepParties(r, lines)
      for (const l of lines) if (l.kind === 'partyWait') out.push(`${r.season}:${l.why}`)
    }
    return out
  }

  it('까닭이 바뀌면 그때 또 알린다 — 군대가 비켰는데 눈이 막고 있을 때 · 눈이 녹았는데 군대가 서 있을 때', () => {
    // 8 = 11월 · 9~11 = 겨울 · 12 = 3월
    assert.deepEqual(told(8, 12, (s) => s < 10), ['8:foe', '10:winterPass'])
    assert.deepEqual(told(9, 15, (s) => s >= 12), ['9:winterPass', '12:foe'])
  })

  it('까닭 없이 표만 있는 저장(true)은 한 번 더 알리고, 그 뒤로는 되풀이하지 않는다', () => {
    assert.deepEqual(told(9, 12, () => false, true), ['9:winterPass'])
    assert.deepEqual(told(9, 12, () => false, 'winterPass'), [])
  })
})

describe('마을이 선 달의 글 (비평 12-27: 그림 제목이 「일구러 떠났다」였다)', () => {
  it('보고 그림의 제목은 두 말 모두 마을이 섰다고 말하고, 꾸린 달의 줄은 떠났다고 하지 않는다', () => {
    assert.equal(tIn('ko', 'sn.settle', { node: '양산 원동' }), '양산 원동에 새 마을이 섰다')
    assert.equal(tIn('en', 'sn.settle', { node: 'Yangsan' }), 'A new village stands at Yangsan')
    const r = rich(startRegion('yeongnam', 7, 'daegaya'))
    const { from, edge } = frontier(r)
    const s = advance(r, [{ kind: 'party', faction: r.player, node: from, edge }])
    const l = s.report.lines.find((x) => x.kind === 'party')!
    assert.match(reportText(r, s.next, l, r.player) ?? '', /꾸렸다/)
    assert.doesNotMatch(reportText(r, s.next, l, r.player) ?? '', /떠났다/)
    assert.doesNotMatch(reportEnAll(r, s.next, l, r.player) ?? '', /set out|left/)
  })
})
