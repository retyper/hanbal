// 고른 「내 길」의 할 일 한 줄 (12-26): 맹주 · 철과 뱃길 · 큰 제사 — 싸움 길만 말하던 띠
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REGION_IDS, regionNations, startRegion } from '../../src/realm/data/regions/index.ts'
import { addFavor, canAskVassal, envoyOptions, favorOf, makeVassal, pairKey, relationOf, resolveEnvoys } from '../../src/realm/diplomacy.ts'
import { pactOf, stepSuzerain, suzerainEnd, suzerainOpen } from '../../src/realm/suzerain.ts'
import { setLang } from '../../src/i18n/index.ts'
import type { Order, Realm, ReportLine } from '../../src/realm/types.ts'
import { P } from '../../src/tune/params.ts'
import { pathStep, pathStepHtml, type OtherPath, type PathPlan } from '../../src/ui/realm/pathstep.ts'

const plan = (o: Partial<PathPlan> = {}): PathPlan => ({ sent: new Set(), hands: true, rite: false, ...o })
const esc = (s: string): string => s.replace(/[&<>"]/g, '')
/** 낙동강 판 — 맞설 나라가 셋인 자유 판, 모두 아는 채로 */
const open = (seed = 5): Realm => {
  const r = startRegion('yeongnam', seed, 'guya')
  r.known = Object.fromEntries(Object.keys(r.factions).map((f) => [f, Object.keys(r.factions).filter((x) => x !== f)]))
  delete r.meet
  return r
}
const others = (r: Realm): string[] => Object.keys(r.factions).filter((f) => f !== r.player).sort()
const ask = (r: Realm, to: string): Order => ({ kind: 'envoy', from: r.player!, to, ask: 'tribute', give: { grain: 0, iron: 0 }, take: { grain: 0, iron: 0 } })

test('모든 자유 판 · 모든 나라: 세 길의 할 일이 두 말로 다 써지고 빈칸이 남지 않는다', () => {
  for (const g of REGION_IDS) for (const f of regionNations(g)) {
    if (g === 'tutorial') continue
    const r = startRegion(g, 7, f)
    if (r.scenario !== undefined) continue
    for (const path of ['suzerain', 'ironsea', 'rite'] as OtherPath[]) for (const lang of ['ko', 'en'] as const) {
      setLang(lang)
      const h = pathStepHtml(r, pathStep(r, r.player!, path, plan()), '달', esc)
      assert.ok(!/[{}]|undefined|NaN/.test(h), `${g} ${f} ${path} ${lang}: ${h}`)
    }
  }
  setLang('ko')
})

test('맹주: 마음이 낮으면 선물 · 받아 줄 만하면 속국 삼기 · 기한이 가까우면 다시 묶기 · 다 묶으면 버티기', () => {
  assert.equal(pathStep(open(), 'guya', 'suzerain', plan())?.kind, 'gift')
  // 나라의 힘은 한 판 안에서 한 번 셈해 둔다(diplomacy memoFor) — 군사를 바꾸는 시험은 새 판에서
  const r = open()
  const me = r.player!
  const [a, b, c] = others(r) as [string, string, string]
  // 우리 군사가 훨씬 세고 마음도 얻었다
  for (const x of [a, b, c]) addFavor(r, me, x, 100)
  for (const x of Object.values(r.armies)) if (x.faction === me) { x.mix = { spear: 40000 }; delete x.kit }
  assert.equal(pathStep(r, me, 'suzerain', plan())?.kind, 'ask')
  // 이번 달 다 보냈으면 다음 달로
  assert.equal(pathStep(r, me, 'suzerain', plan({ sent: new Set([a, b, c]) }))?.kind, 'next')
  assert.equal(pathStep(r, me, 'suzerain', plan({ hands: false }))?.kind, 'next')
  for (const x of [a, b, c]) makeVassal(r, x, me, [])
  assert.deepEqual(pathStep(r, me, 'suzerain', plan()), { kind: 'hold', left: P.realm.suzerainSeasons })
  r.season = relationOf(r, me, a).vassal!.until
  assert.equal(pathStep(r, me, 'suzerain', plan())?.kind, 'renew')
})

test('손잡은 나라에도 속국을 권한다 — 거절하면 전쟁이 아니라 사이가 끝나고 호감이 크게 준다', () => {
  let refused = 0
  for (let seed = 1; seed < 60 && refused === 0; seed++) {
    const r = open(seed)
    const me = r.player!
    const to = others(r)[0]!
    r.relations[pairKey(me, to)] = { state: 'ally', until: null, favor: 50 }
    assert.ok(canAskVassal(r, me, to))
    assert.deepEqual(envoyOptions(r, me, to).slice(-2), ['tribute', 'break'])
    const lines: ReportLine[] = []
    resolveEnvoys(r, [ask(r, to)], lines)
    const l = lines.find((x) => x.kind === 'envoy')
    if (l === undefined || l.kind !== 'envoy' || l.accepted) continue
    refused++
    assert.equal(relationOf(r, me, to).state, 'neutral')
    assert.equal(favorOf(r, me, to), 50 - P.realm.favorServeRefused)
  }
  assert.equal(refused, 1)
  // 이미 섬기는 나라에는 기한이 가까울 때만 · 우리가 섬기는 나라에는 못 한다
  const r = open()
  const me = r.player!
  const to = others(r)[0]!
  makeVassal(r, to, me, [])
  assert.equal(canAskVassal(r, me, to), false)
  assert.equal(canAskVassal(r, to, me), false)
})

test('맹주: 셋 가운데 한 나라가 망해도 남은 나라를 다 묶으면 이긴다 · 하나만 알 때는 그 하나로 안 끝난다', () => {
  const r = open()
  const me = r.player!
  const [a, b, c] = others(r) as [string, string, string]
  assert.ok(suzerainOpen(r))
  for (const n of Object.values(r.nodes)) if (n.owner === c) n.owner = null
  for (const x of [a, b]) makeVassal(r, x, me, [])
  assert.deepEqual([pactOf(r, me).score, pactOf(r, me).need], [2, 2])
  for (let i = 0; i < P.realm.suzerainSeasons; i++) { assert.equal(suzerainEnd(r), null); stepSuzerain(r, []) }
  assert.deepEqual(suzerainEnd(r), { kind: 'win', by: me })
  const s = open()
  s.known![me] = [a]
  makeVassal(s, a, me, [])
  assert.deepEqual([pactOf(s, me).score, pactOf(s, me).need], [1, 3])
  stepSuzerain(s, [])
  assert.equal(s.suzerain?.[me]?.streak, 0)
})

test('철과 뱃길: 철광이 없으면 철광, 포구가 없으면 포구, 둘 다 있으면 모으기', () => {
  const r = open()
  const me = r.player!
  // 구야국의 도읍은 포구다 — 처음엔 철광부터
  const s = pathStep(r, me, 'ironsea', plan())
  assert.ok(s?.kind === 'take' && s.what === 'ironMine' && r.nodes[s.node]!.kind === 'ironMine')
  const mine = s.node
  r.nodes[mine]!.owner = me
  assert.equal(pathStep(r, me, 'ironsea', plan())?.kind, 'iron')
  // 포구를 잃으면 포구
  for (const n of Object.values(r.nodes)) if (n.kind === 'port' && n.owner === me) n.owner = others(r)[0]!
  const q = pathStep(r, me, 'ironsea', plan())
  assert.ok(q?.kind === 'take' && q.what === 'port' && r.nodes[q.node]!.kind === 'port')
})

test('큰 제사: 소도 곁 고을부터 · 봄가을이면 제사 · 이미 골랐으면 다음 달', () => {
  const r = open()
  const me = r.player!
  const beside = Object.values(r.edges).flatMap((e) => [[e.a, e.b], [e.b, e.a]] as const).filter(([s]) => r.nodes[s]?.kind === 'sodo').map(([, n]) => n)
  assert.ok(beside.length > 0)
  for (const id of beside) if (r.nodes[id]!.owner === me) r.nodes[id]!.owner = null
  const s = pathStep(r, me, 'rite', plan())
  assert.ok(s?.kind === 'take' && s.what === 'sodo' && beside.includes(s.node))
  r.nodes[beside[0]!]!.owner = me
  const got = pathStep(r, me, 'rite', plan())
  assert.ok(got !== null && ['rite', 'homes', 'riteWait'].includes(got.kind))
  assert.equal(pathStep(r, me, 'rite', plan({ rite: true }))?.kind, 'next')
})
