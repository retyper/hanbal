/** 소식판의 머리 소식 — 무너진 나라 · 도읍 · 고을의 바뀜 차례로 맨 위 큰 칸에 (비평 12-27: 도읍을 빼앗은 달의 큰 칸이 떠돌이와 개척이었다) */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { t as tr } from '../../src/i18n/index.ts'
import { reportEnAll } from '../../src/i18n/report-en.ts'
import { reportText } from '../../src/realm/data/prose.ts'
import { startRegion } from '../../src/realm/data/regions/index.ts'
import { advance, otherEnd } from '../../src/realm/season.ts'
import type { Realm, ReportLine } from '../../src/realm/types.ts'
import { battleCard } from '../../src/ui/realm/battlecard.ts'
import { headlines, isCapital, tookFrom, type LandChange } from '../../src/ui/realm/headline.ts'

const ME = 'saro'
const start = (): Realm => startRegion('yeongnam', 1, ME)
const change = (node: string, won: boolean, other = 'x'): LandChange => ({ key: `1:${node}`, node, won, other })
/** 도읍이 아닌 고을 둘 */
const towns = (r: Realm): string[] => Object.values(r.nodes).filter((n) => n.kind !== 'capital' && n.kind !== 'sodo' && !isCapital(r, n.id)).map((n) => n.id).sort()

describe('소식판의 머리 소식', () => {
  it('바뀐 땅도 무너진 나라도 없으면 비어 있다 (그림은 예전처럼 sceneOf 가 고른다)', () => {
    assert.deepEqual(headlines(start(), [], []), [])
  })

  it('무너진 나라 → 도읍 → 고을 차례다 · 받은 차례와 상관없이', () => {
    const r = start(), [town] = towns(r)
    const foe = Object.keys(r.factions).sort().find((f) => f !== ME)!
    const cap = r.factions[foe]!.capital
    const all = headlines(r, [foe], [change(town!, true), change(cap, true)])
    assert.deepEqual(all.map((x) => (x.kind === 'fell' ? `나라 ${x.nation}` : x.land.node)), [`나라 ${foe}`, cap, town])
    // 나라가 안 무너진 달엔 도읍이, 도읍도 없으면 고을이 큰 칸
    assert.deepEqual(headlines(r, [], [change(town!, true), change(cap, true)])[0], { kind: 'land', land: change(cap, true) })
    assert.deepEqual(headlines(r, [], [change(town!, true)])[0], { kind: 'land', land: change(town!, true) })
  })

  it('같은 갈래에서는 잃은 땅이 얻은 땅보다 먼저 · 그래도 얻은 도읍이 잃은 고을보다 먼저', () => {
    const r = start(), [t1, t2] = towns(r)
    const foe = Object.keys(r.factions).sort().find((f) => f !== ME)!
    const cap = r.factions[foe]!.capital, home = r.factions[ME]!.capital
    const order = headlines(r, [], [change(t1!, true), change(t2!, false), change(cap, true), change(home, false)])
    assert.deepEqual(order.map((x) => (x.kind === 'land' ? x.land.node : '')), [home, cap, t2, t1])
  })

  it('무너진 나라가 둘이면 이번 달 우리가 그 땅을 쥔 나라가 먼저다 · 도읍만 예전에 쥔 나라는 우리가 무너뜨린 것이 아니다', () => {
    const r = start(), [f1, f2] = Object.keys(r.factions).sort().filter((f) => f !== ME) as [string, string]
    const land = [change(towns(r)[0]!, true, f2)]
    r.nodes[r.factions[f1]!.capital]!.owner = ME // 예전에 쥔 도읍 — 이번 달의 바뀜에는 없다
    assert.deepEqual(headlines(r, [f1, f2], land).slice(0, 2), [{ kind: 'fell', nation: f2 }, { kind: 'fell', nation: f1 }])
    assert.ok(tookFrom(land, f2))
    assert.ok(!tookFrom(land, f1))
    assert.ok(!tookFrom([change(towns(r)[0]!, false, f2)], f2), '빼앗긴 땅은 쥔 것이 아니다')
  })

  it('빼앗은 도읍은 주인과 이름이 바뀌어도 도읍으로 센다', () => {
    const r = start()
    const foe = Object.keys(r.factions).sort().find((f) => f !== ME)!
    const n = r.nodes[r.factions[foe]!.capital]!
    n.owner = ME
    ;(n as { name: string }).name = n.name.replace('도읍', '옛터')
    assert.ok(isCapital(r, n.id))
    assert.ok(!isCapital(r, towns(r)[0]!))
  })

  it('빼앗긴 도읍은 지난달까지 지도에 있던 이름으로 말한다 — 그 달에 바뀐 이름 「옛터」로 부르지 않는다 (검수 12-27)', () => {
    const r = start(), cap = r.factions[ME]!.capital, name = r.nodes[cap]!.name
    r.season = 12 // 자유 판의 첫 해에는 저들이 우리 도읍 앞에서 돌아선다 (grace.capSpared)
    // 저들의 큰 군대가 빈 도읍 앞까지 왔다
    const foe = Object.values(r.armies).find((a) => a.faction !== ME && a.hero !== null)!
    const ed = Object.values(r.edges).find((e) => otherEnd(e, cap) !== null)!, from = otherEnd(ed, cap)!
    foe.mix = { spear: 40000 }
    delete foe.kit
    foe.at = from
    foe.march = { from, to: cap, edge: ed.id, left: 1, ambush: false, aim: ME }
    for (const [k, v] of Object.entries(r.relations)) if (k.split('|').includes(ME)) (v as { state: string }).state = 'war'
    for (const a of Object.values(r.armies)) if (a.faction === ME) delete r.armies[a.id]
    const { next, report } = advance(r, [])
    assert.equal(next.nodes[cap]!.owner, foe.faction)
    assert.match(name, /도읍/)
    assert.match(next.nodes[cap]!.name, /옛터/)
    const l = report.lines.find((x): x is Extract<ReportLine, { kind: 'battle' }> => x.kind === 'battle' && x.node === cap)!
    const html = battleCard(r, next, l, ME, '', 0)
    assert.ok(html.includes(tr('bc.lost', { place: name })) && !html.includes('옛터'), html)
    // 그 달의 다른 줄(싸움 · 차지 · 곳간)도 같은 이름이다 — 한 화면에서 한 고을을 두 이름으로 부르지 않는다
    const said = report.lines.flatMap((x) => ((x.kind === 'battle' || x.kind === 'take' || x.kind === 'spoils') && x.node === cap ? [x] : []))
    assert.deepEqual(said.map((x) => x.kind).sort(), ['battle', 'spoils', 'take'])
    for (const who of [ME, foe.faction]) for (const x of said) for (const text of [reportText(r, next, x, who), reportEnAll(r, next, x, who)]) assert.ok(text === null || (text.includes(name) && !text.includes('옛터')), text ?? '')
    // 큰 칸과 큰 장의 제목도 같은 이름이다 (app.landBig)
    const src = readFileSync('src/ui/realm/app.ts', 'utf8')
    assert.ok(src.includes("title: tr(x.won ? 'rp.took' : 'rp.lostTown', { name: before?.nodes[x.node]?.name ?? n.name })"))
  })

  it('판에서도 맨 위다: 정한 것 · 전쟁 카드 · 작은 칸보다 먼저 그리고, 확인 단추 띠는 비치지 않는다', () => {
    const src = readFileSync('src/ui/realm/app.ts', 'utf8')
    const body = src.slice(src.indexOf('  function modalHtml('), src.indexOf('  function tallyHtml('))
    const at = (s: string): number => { const i = body.indexOf(s); assert.ok(i > 0, s); return i }
    const head = at('h += headTile(')
    for (const later of ["h += '<div class=\"lines raid-news\">'", 'h += `<div class="rdecide">', 'h += warCard(', 'h += endCard(', 'sceneOf(before, r, report, saidBig) // ', ': newsTiles(']) assert.ok(head < at(later), later)
    const foot = /\.ap \.mcard \.repfoot \{[^}]*background: ([^;]+);/.exec(readFileSync('src/ui/realm/appstyle.ts', 'utf8'))?.[1]
    assert.match(foot ?? '', /^#[0-9a-f]{6}$/)
  })
})
