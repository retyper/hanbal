// 바닷길로 고을을 치는 싸움도 실시간 전장으로 열린다 (형 12-02: 「아직도 수성전에서 이렇게 게임이 되고 있음」 · 화면은 「골포 바다 싸움」 카드 무대였다)
// 재현 판: 변한 축소판 씨앗 3 · 10계절째 — 거칠산국이 가덕도에서 바닷길로 우리 도읍(목책)을 친다.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { aiOrders, decide } from '../../src/realm/ai.ts'
import { advance, ANY_BATTLE, landingKind } from '../../src/realm/season.ts'
import { regionNations, startRegion } from '../../src/realm/data/regions/index.ts'
import { applyTier } from '../../src/realm/tier.ts'
import { missionSetup } from '../../src/realm/field-command.ts'
import type { Realm } from '../../src/realm/types.ts'

function seaSiege(): { r: Realm, me: string } {
  const nat = regionNations('byeonhan-mini')[0]!
  let r: Realm = startRegion('byeonhan-mini', 3, nat)
  applyTier(r, 1)
  while (r.season < 10 && !r.outcome) r = advance(r, [...decide(r, r.player, 'planner'), ...aiOrders(r)]).next
  return { r, me: r.player }
}

describe('바닷길 수성전 — 실시간 전장', () => {
  it('바다·갯벌 길은 물을 건너는 지도로 옮긴다 · 뭍 길은 그대로', () => {
    assert.equal(landingKind('sea'), 'ford')
    assert.equal(landingKind('mudflat'), 'reeds')
    assert.equal(landingKind('field'), 'field')
    assert.equal(landingKind('forest'), 'forest')
  })
  it('적이 바닷길로 우리 고을을 치면 보고 줄에 전장 임무가 생기고 지도가 열린다', () => {
    const { r, me } = seaSiege()
    const lines = advance(r, aiOrders(r), {}, { [ANY_BATTLE]: { cmds: [], open: true } }).report.lines
    const sea = lines.filter((l) => l.kind === 'battle' && l.defender === me && (l.via === 'sea' || l.via === 'mudflat'))
    assert.ok(sea.length > 0, '이 판에는 바닷길로 온 수성전이 있어야 한다(재현 판이 바뀌었으면 씨앗을 다시 고른다)')
    for (const l of sea) {
      if (l.kind !== 'battle') continue
      assert.ok(l.fieldMission, '바닷길 수성전에 전장 임무가 없다 → 옛 카드 무대로 열린다')
      assert.equal(l.fieldMission.ground.water, false)
      assert.equal(l.fieldMission.defender, 0, '우리가 지키는 쪽(편 0)이어야 한다')
      assert.ok(missionSetup(l.fieldMission), '임무에서 전장 지도가 만들어지지 않는다')
    }
  })
  it('맡기면(명령 기록 없음) 결과는 옛 셈 그대로다', () => {
    const { r } = seaSiege()
    const a = advance(r, aiOrders(r), {}, { [ANY_BATTLE]: { cmds: [], open: true } })
    const b = advance(r, aiOrders(r), {}, {})
    const pick = (x: typeof a): string => JSON.stringify(x.report.lines.filter((l) => l.kind === 'battle').map((l) => l.kind === 'battle' ? [l.key, l.outcome, l.captured, l.killed] : null))
    assert.equal(pick(a), pick(b))
  })
})
