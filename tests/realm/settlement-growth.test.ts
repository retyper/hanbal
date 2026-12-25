import assert from 'node:assert/strict'
import test from 'node:test'
import { startMahan } from '../../src/realm/data/regions/mahan.ts'
import type { Realm } from '../../src/realm/types.ts'
import { withWork, workEffect } from '../../src/realm/works.ts'
import { mapHtml } from '../../src/ui/realm/mapview.ts'

function marker(r: Realm, id: string): string {
  const html = mapHtml(r, r.player, '/', [], '')
  const start = html.indexOf('data-node="' + id + '"')
  assert.notEqual(start, -1, id)
  return html.slice(start, html.indexOf('</div>', start))
}

test('도읍 그림이 완공된 궁궐 단을 따라 바뀌고 사진을 덧대지 않는다', () => {
  const r = startMahan(21)
  const id = r.factions[r.player]!.capital
  r.factions[r.player]!.palace = { tier: 1, stage: 2, busy: 6 }
  assert.match(marker(r, id), /capital-\w+-1w?\.png/)
  assert.doesNotMatch(marker(r, id), /capital-\w+-2|palace-hall|stgrowth/)

  r.factions[r.player]!.palace = { tier: 2, stage: 0 }
  assert.match(marker(r, id), /capital-\w+-2w?\.png/)
  assert.match(marker(r, id), /큰 마루 집/)
  assert.doesNotMatch(marker(r, id), /재상|대장군|천군/, '자리는 유저가 골라 앉혀야 열린다 (형 12-25)')
  r.factions[r.player]!.seatOrder = ['chancellor']
  assert.match(marker(r, id), /재상/)
  assert.doesNotMatch(marker(r, id), /대장군/)
})

test('마을 표식은 완료된 일터 또는 넓힌 터를 쓰고 공사 중인 단을 앞당기지 않는다', () => {
  const r = startMahan(21), id = 'mh-hannaru'
  const initial = r.nodes[id]!
  assert.doesNotMatch(marker(r, id), /stgrowth/)
  r.nodes[id] = { ...initial, lotsOpen: 1 }
  assert.match(marker(r, id), /icon\/settle-clearing\.png/)
  r.nodes[id] = { ...initial, work: 'paddy', workLv: 1 }
  r.works = [{ faction: r.player, node: id, what: 'paddy', lv: 2, done: 6 }]
  assert.match(marker(r, id), /work-paddy-1\.png/)
  assert.ok(marker(r, id).includes(workEffect('paddy', 1)))
  assert.doesNotMatch(marker(r, id), /work-paddy-2\.png/)
  r.nodes[id] = withWork(r.nodes[id]!, 'paddy', 2)
  r.works = []
  assert.match(marker(r, id), /work-paddy-2\.png/)
  assert.ok(marker(r, id).includes(workEffect('paddy', 2)))
})

test('미발견·기억만 있는 적 고을의 현재 단계와 효능은 표시하지 않는다', () => {
  const r = startMahan(21)
  const enemy = 'mokji'
  const id = r.factions[enemy]!.capital
  const fort = Object.values(r.nodes).find(n => n.owner === enemy && n.kind === 'fort')!
  r.known = { [r.player]: [enemy], [enemy]: [r.player] }
  r.factions[enemy]!.palace = { tier: 3, stage: 0 }
  r.nodes[fort.id] = withWork(fort, 'yard', 3)

  delete r.intel[r.player]![id]
  delete r.intel[r.player]![fort.id]
  const unseen = mapHtml(r, r.player, '/', [], '')
  assert.ok(!unseen.includes('data-node="' + id + '"'))
  assert.ok(!unseen.includes('data-node="' + fort.id + '"'))

  r.intel[r.player]![id] = { land: true, force: null, alert: null }
  r.intel[r.player]![fort.id] = { land: true, force: null, alert: null }
  assert.doesNotMatch(marker(r, id), /capital-\w+-3|목책 궁/)
  assert.doesNotMatch(marker(r, fort.id), /work-yard-3/)
  assert.ok(!mapHtml(r, r.player, '/', [], '').includes(workEffect('yard', 3)))
})
