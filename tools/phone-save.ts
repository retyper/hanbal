/**
 * 폰 폭 확인용 판 — 변한 작은 판을 한 계절 돌려 보고까지 만든 뒤, 이번 계절 카드를 바꿔 끼운다 (tools/phone-shot.ts 와 함께).
 *   node --experimental-strip-types tools/phone-save.ts <나갈 json> <카드: quarrel-town|quarrel-feast|romance|exile|fugitive|none|captive|woo> [시드]
 *   captive — 카드 없이 적장 하나를 우리 옥에 (회유 화면) · woo — 그 적장을 이미 달래는 중 (진행 줄) · woo0 — 벽이 막 무너졌다 (담판이 저절로 뜬다)
 *   my-<갈래> — 내 판이 부르는 카드 (boardcards.ts · 형 12-26) · 그 까닭을 판에 세운 뒤 끼운다: my-captiveKin · my-veterans · my-elders · my-refugees · my-lostEnvoy · my-oldFlag · my-granaryRats · my-vassalPlea · my-tiredBuilders · my-awakenCrowd · my-omenCalf · my-sworn
 *   lost — 카드 없이, 이번 보고에 우리가 쳐서 진 싸움 한 판 (적이 셋 배 · 온 쇠 · 깃발에 밀림 · 정찰 없음) — 보고를 닫으면 「이기는 법」 띠 (howwin.ts)
 */
import { writeFileSync } from 'node:fs'
import { startRegion } from '../src/realm/data/regions/index.ts'
import { HERO_POOL } from '../src/realm/data/heroes-pool.ts'
import { bustOf } from '../src/realm/data/art.ts'
import { AWAKEN_LOOP } from '../src/realm/data/awaken-art.ts'
import { gainXp } from '../src/realm/heroes.ts'
import { advance } from '../src/realm/season.ts'
import { festCard } from '../src/realm/festival.ts'
import { stepCourt } from '../src/realm/court.ts'
import { withSite } from '../src/realm/works.ts'
import { partyMoves } from '../src/realm/parties.ts'
import { answerMoves, cardValid } from '../src/realm/events.ts'
import { cardPicks } from '../src/realm/data/cards.ts'
import type { Card, ReportLine } from '../src/realm/types.ts'
import { P } from '../src/tune/params.ts'

const out = process.argv[2]!
const kind = process.argv[3] ?? 'quarrel-town'
const seed = Number(process.argv[4] ?? 7)
const r0 = startRegion((process.env.REGION ?? 'byeonhan-mini') as Parameters<typeof startRegion>[0], seed, process.env.NATION ?? 'us')
// ADV=n — 그만큼 더 넘긴 판 (달 시계에서 계절 끝 달을 찍을 때)
let r1 = r0
for (let i = 0; i < Number(process.env.ADV ?? 0); i++) r1 = advance(r1, []).next
const { next, report } = advance(r1, [])
const ours = Object.values(next.heroes).filter((h) => h.faction === next.player && h.status === 'free')
// 장수가 모자라면 남의 장수를 데려와 둘을 맞춘다 (남녀 하나씩)
for (const look of ['g', 'w'] as const) {
  if (ours.some((h) => h.look === look && !h.id.endsWith('-ruler'))) continue
  const x = Object.values(next.heroes).find((h) => h.faction !== next.player && h.look === look && !h.id.endsWith('-ruler'))
  if (x !== undefined) { x.faction = next.player; x.at = next.factions[next.player]!.capital; for (const a of Object.values(next.armies)) if (a.hero === x.id) a.hero = null; ours.push(x) }
}
const g = ours.find((h) => h.look === 'g' && !h.id.endsWith('-ruler'))!
const w = ours.find((h) => h.look === 'w' && !h.id.endsWith('-ruler'))!
const other = Object.keys(next.factions).find((f) => f !== next.player)!
let town = Object.values(next.nodes).find((n) => n.owner === next.player && n.id !== next.factions[next.player]!.capital)?.id
// 고을 다툼은 맡은 이 없는 고을이 있어야 온다: 고을이 도읍 하나뿐인 판이면 곁의 빈 마을을 우리 것으로
if (kind === 'quarrel-town' && town === undefined) {
  const cap = next.factions[next.player]!.capital
  town = Object.values(next.edges).flatMap((e) => (e.a === cap ? [e.b] : e.b === cap ? [e.a] : [])).find((id) => next.nodes[id]!.owner === null && next.nodes[id]!.kind !== 'sodo')
  if (town !== undefined) next.nodes[town]!.owner = next.player
}
const cards: Record<string, Card | null> = {
  'quarrel-town': { kind: 'quarrel', season: next.season, hero: g.id, hero2: w.id, why: 'town', ...(town !== undefined ? { node: town } : {}) },
  'quarrel-feast': { kind: 'quarrel', season: next.season, hero: g.id, hero2: w.id, why: 'feast' },
  romance: { kind: 'romance', season: next.season, hero: g.id, hero2: w.id },
  exile: { kind: 'exile', season: next.season, guest: HERO_POOL[3]!.id, from: other },
  fugitive: { kind: 'fugitive', season: next.season, from: other },
  // 뒷일 (echoes.ts · 형 12-25): 「그때」 한 줄 · 답 셋 · 대사
  sodothanks: { kind: 'sodoThanks', season: next.season, from: other, guest: HERO_POOL[3]!.id, was: { kind: 'fugitive', pick: 0, season: next.season - 11 } },
  feudpack: { kind: 'feudPack', season: next.season, hero: g.id, hero2: w.id, was: { kind: 'quarrel', pick: 0, season: next.season - 8, why: 'feast' } },
  raidagain: { kind: 'raidAgain', season: next.season, node: next.factions[next.player]!.capital, paid: 60, sev: 3, was: { kind: 'bandits', pick: 0, season: next.season - 7 } },
  weirfull: { kind: 'weirFull', season: next.season, node: next.factions[next.player]!.capital, from: other, was: { kind: 'drought', pick: 1, season: next.season - 13 } },
  smithbig: { kind: 'smith', season: next.season, node: next.factions[next.player]!.capital, engine: next.factions[next.player]!.capital },
  // 비평 12-27: 곡식이 모자라 못 고르는 답 · 막으러 갈 장수가 있는 도적 · 붉은 돛의 손님 · 이긴 뒤 이어 하는 판의 카드
  'romance-poor': { kind: 'romance', season: next.season, hero: g.id, hero2: w.id },
  bandits: { kind: 'bandits', season: next.season, node: next.factions[next.player]!.capital, sev: 2 },
  redsail: { kind: 'redsail', season: next.season, node: next.factions[next.player]!.capital, guest: 'gj-heo' },
  'romance-endless': { kind: 'romance', season: next.season, hero: g.id, hero2: w.id },
  bountylend: { kind: 'bounty', season: next.season, from: other },
  none: null,
}
next.card = cards[kind] ?? null
if (kind === 'romance-poor') next.stock[next.player]!.grain = 12
if (kind === 'romance-endless') { Object.assign(next.stock[next.player]!, { grain: 900 }); next.outcome = { kind: 'win', season: next.season } as unknown as typeof next.outcome; next.endless = true }
if (kind === 'redsail') next.stock[next.player]!.grain = 400
// 내 판이 부르는 카드 (형 12-26) — 까닭(잡아 둔 장수 · 이웃의 전쟁 · 망한 나라 · 속국 · 큰 공사 · 각성)을 세우고 그 카드를 끼운다
if (kind.startsWith('my-')) {
  const me = next.player
  const cap = next.factions[me]!.capital
  const [a, b = 'goja'] = Object.keys(next.factions).filter((f) => f !== me).sort() as [string, string?]
  if (next.factions[b] === undefined) { // 작은 판에는 이웃이 하나뿐이라 하나를 더 세운다 (사신 · 두 나라의 싸움)
    const spot = Object.values(next.nodes).find((n) => n.owner === null && n.kind !== 'sodo')!
    spot.owner = b
    next.factions[b] = { ...next.factions[a]!, id: b, name: '고자국', capital: spot.id }
    next.stock[b] = { grain: 100, iron: 0 }
  }
  const pal = ours.find((h) => h !== g && h.look === g.look && !h.id.endsWith('-ruler')) ?? w
  const s = { season: next.season }
  const relate = (x: string, y: string, v: NonNullable<typeof next.relations>[string]): void => { next.relations = { ...next.relations, [[x, y].sort().join('|')]: v } }
  next.known = { ...next.known, [me]: [a, b] }
  next.lastHarvest = 2200
  Object.assign(next.stock[me]!, { grain: 3000, iron: 60 })
  const board: Record<string, () => Card> = {
    'my-captiveKin': () => {
      const h = Object.values(next.heroes).filter((x) => x.faction === a && x.status === 'free' && !x.id.endsWith('-ruler')).sort((x, y) => (x.id < y.id ? -1 : 1))[0]!
      for (const x of Object.values(next.armies)) if (x.hero === h.id) x.hero = null
      Object.assign(h, { status: 'captive', captor: me, at: null, post: null })
      return { kind: 'captiveKin', ...s, hero: h.id, from: a }
    },
    'my-veterans': () => ({ kind: 'veterans', ...s, node: cap }),
    'my-elders': () => ({ kind: 'elders', ...s, node: town ?? cap }),
    'my-refugees': () => { relate(a, b, { state: 'war', until: null }); return { kind: 'refugees', ...s, node: cap, from: a, to: b } },
    'my-lostEnvoy': () => ({ kind: 'lostEnvoy', ...s, from: a, to: b }),
    'my-oldFlag': () => { for (const n of Object.values(next.nodes)) if (n.owner === a) n.owner = me; return { kind: 'oldFlag', ...s, from: a, node: next.factions[a]!.capital, guest: HERO_POOL[3]!.id } },
    'my-granaryRats': () => ({ kind: 'granaryRats', ...s }),
    'my-vassalPlea': () => { relate(a, me, { state: 'neutral', until: null, vassal: { lord: me, until: next.season + 20 } }); return { kind: 'vassalPlea', ...s, from: a } },
    'my-tiredBuilders': () => { next.wonderWorks = [{ faction: me, node: cap, what: 'dolmen', stage: 0, busy: next.season + 1, poured: { grain: 100, good: 10 } }]; return { kind: 'tiredBuilders', ...s, node: cap } },
    'my-awakenCrowd': () => { // 각성 영상이 있는 장수로 (그림 자리에 영상이 돈다)
      const star = ours.find((h) => AWAKEN_LOOP.has(bustOf(h.id) ?? '') && !h.id.endsWith('-ruler')) ?? g
      star.ascended = true
      return { kind: 'awakenCrowd', ...s, hero: star.id, hero2: (star === g ? pal : g).id, node: cap }
    },
    'my-omenCalf': () => ({ kind: 'omenCalf', ...s }),
    'my-sworn': () => ({ kind: 'sworn', ...s, hero: g.id, hero2: pal.id, ...(g.look === 'g' && pal.look === 'g' ? {} : { pair: g.look === pal.look ? 'ww' : 'mw' }) }),
  }
  next.card = board[kind]!()
  if (!cardValid(next, next.card) || cardPicks(next.card).some((i) => !answerMoves(next, next.card!, i))) throw new Error(`못 펴는 카드 ${kind}`)
}
// 옥에 가둔 적장 — 회유 화면을 찍는다 (docs/realm/WOO.md). 고를 장수가 넉넉하게 남의 장수 넷을 더 데려온다
if (kind === 'captive' || kind === 'woo' || kind === 'woo0') {
  const foes = Object.values(next.heroes).filter((h) => h.faction !== next.player && h.status === 'free' && !h.id.endsWith('-ruler')).sort((a, b) => (a.id < b.id ? -1 : 1))
  const cap = (kind === 'woo0' ? foes.find((h) => !h.traits.includes('steadfast')) : undefined) ?? foes[0]!
  for (const x of foes.filter((h) => h !== cap).slice(0, 4)) { x.faction = next.player; x.at = next.factions[next.player]!.capital; for (const a of Object.values(next.armies)) if (a.hero === x.id) a.hero = null }
  cap.status = 'captive'
  cap.captor = next.player
  cap.at = null
  cap.post = null
  cap.caughtAt = next.season - 1
  for (const a of Object.values(next.armies)) if (a.hero === cap.id) a.hero = null
  if (kind === 'woo') cap.persuade = { by: g.id, left: 4, resist: 3.2, tries: 0, since: next.season - 2, talkAt: next.season - 2 }
  if (kind === 'woo0') cap.persuade = { by: g.id, left: 2, resist: 0, tries: 0, since: next.season - 4, talkAt: next.season - 4 }
  next.stock[next.player]!.grain = Math.max(next.stock[next.player]!.grain, 300)
}
// 진 싸움 — 우리 군대 하나가 이웃 나라 고을을 쳤다가 졌다 (보고에 한 줄 · 적 군대는 쇠로)
if (kind === 'lost') {
  const ours = Object.values(r0.armies).find((a) => a.faction === r0.player)!
  const foeArmy = Object.values(r0.armies).find((a) => a.faction !== r0.player && a.march === null)!
  foeArmy.equip = 'iron'
  delete foeArmy.kit
  const R = (a: 'a' | 'd' | null, c1: string, c2: string): unknown => ({ a: c1, d: c2, beat: a, push: 0.3, na: 0, nd: 0, ma: 0, md: 0 })
  ;(report.lines as ReportLine[]).push({
    kind: 'battle', node: foeArmy.at, attacker: ours.id, allies: [], pincer: false, defender: foeArmy.faction, ambush: 'none', p: 0.3, outcome: 'lose',
    captured: null, killed: null, militia: 0, atkFaction: r0.player,
    start: { men: [80, 240], morale: [1, 1.2], heroes: [null, null] },
    rounds: [R('d', 'charge', 'hold'), R('a', 'hold', 'charge'), R('d', 'open', 'charge'), R('d', 'charge', 'hold')],
  } as unknown as ReportLine)
}
// 협공 — 우리 군대 둘이 같은 남의 고을에 같은 턴에 닿을 수 있게: 남의 고을 곁 우리 고을 둘에 군대를 하나씩 세운다 (형 11-05 협공 반짝임 확인)
if (kind === 'pincer') {
  const mine = new Set(Object.values(next.nodes).filter((n) => n.owner === next.player).map((n) => n.id))
  const nb = (id: string): string[] => Object.values(next.edges).flatMap((e) => (e.a === id ? [e.b] : e.b === id ? [e.a] : []))
  const foe = Object.values(next.nodes).filter((n) => n.owner !== null && n.owner !== next.player && n.kind !== 'sodo').sort((a, b) => (a.id < b.id ? -1 : 1))
  const base = Object.values(next.armies).find((a) => a.faction === next.player)!
  for (const f of foe) {
    const near = nb(f.id).filter((x) => x !== f.id)
    if (near.length < 2) continue
    // 남의 고을 곁 두 자리 — 우리 땅으로 바꿔 두고 군대를 하나씩
    const [p, q] = near.slice(0, 2) as [string, string]
    for (const x of [p, q]) { next.nodes[x]!.owner = next.player; mine.add(x) }
    base.at = p
    base.march = null
    const half = Object.fromEntries(Object.entries(base.mix).map(([k, n]) => [k, Math.floor((n as number) / 2)]))
    for (const [k, n] of Object.entries(half)) (base.mix as Record<string, number>)[k] = (base.mix as Record<string, number>)[k]! - (n as number)
    next.armies['pin-2'] = { ...base, id: 'pin-2', at: q, hero: null, mix: half }
    console.log('pincer', f.name, '<-', next.nodes[p]!.name, next.nodes[q]!.name)
    break
  }
}
// 마을 안 — 도읍에 선 일터 둘(논 2단 · 장정 마을 1단)과 짓는 중인 장터 하나, 곳간은 넉넉히 (townview 폰 폭 확인 · 11-08)
//   TOWN=done — 지난 달 막 완공된 것으로 (보고 줄을 남긴다 · 「완공!」 도장을 찍는다)
if (kind === 'town') {
  const cap = next.factions[next.player]!.capital
  const n = next.nodes[cap]!
  next.nodes[cap] = { ...n, lots: { paddy: 2, yard: 1 } }
  const mode = process.env.TOWN ?? 'build' // build — 장터 짓는 중 · idle — 아무것도 안 짓는 중(빈 터 타일) · done — 지난 달 논 2단 완공(보고 줄 · 도장)
  if (mode === 'build') next.works = [{ faction: next.player, node: cap, what: 'market', done: next.season + 1 }]
  if (mode === 'done') (report.lines as ReportLine[]).push({ kind: 'work', faction: next.player, node: cap, what: 'paddy', done: true, lv: 2 })
  const st = next.stock[next.player]!
  st.grain = Math.max(st.grain, 400); st.wood = Math.max(st.wood ?? 0, 60); st.iron = Math.max(st.iron, 40); st.salt = Math.max(st.salt ?? 0, 40)
  console.log('town', cap)
}
// 곳간을 부을 곳 (wonders.ts · 위원회 11-08 ⑦) — 도읍을 키워 큰 공사가 열린 판: 우리가 솟대 숲 2단 · 구야가 큰 쇠부리 가마 짓는 중 · 고인돌 큰 무덤은 남이 다 지음 · 곳간 넉넉
//   GREAT=done — 지난 달 솟대 숲이 섰고 큰 잔치에 손님이 왔다 (보고 줄 · 획득 팝)
if (kind === 'great') {
  const cap = next.factions[next.player]!.capital
  next.nodes[cap]!.hh = 9000
  const other2 = Object.keys(next.factions).filter((f) => f !== next.player)
  const st = next.stock[next.player]!
  st.grain = 30000; st.wood = 900; st.iron = 600
  if (process.env.GREAT === 'done') {
    next.nodes[cap] = { ...next.nodes[cap]!, wonder: 'sotdae' }
    ;(report.lines as ReportLine[]).push({ kind: 'wonder', faction: next.player, what: 'sotdae', node: cap, ev: 'done', stage: 4 })
    ;(report.lines as ReportLine[]).push({ kind: 'feast', faction: next.player, grain: 9000, got: 'guest', who: HERO_POOL[0]!.id, p: 0.35 })
  } else next.wonderWorks = [{ faction: next.player, node: cap, what: 'sotdae', stage: process.env.GREAT === 'next' ? 3 : 2, ...(process.env.GREAT === 'next' ? { busy: next.season } : {}), poured: { grain: 4000, good: 100 } }] // GREAT=next — 이번 달 끝에 다 선다 (다음 달을 누르면 획득 팝)
  if (next.known?.[next.player] !== undefined && !next.known[next.player]!.includes(other2[0]!)) next.known[next.player]!.push(other2[0]!) // 짓는 나라를 알아야 범위가 보인다
  next.wonderWorks = [...(next.wonderWorks ?? []), { faction: other2[0]!, node: next.factions[other2[0]!]!.capital, what: 'furnace', stage: 1, busy: next.season + 1, poured: { grain: 900, good: 30 } }]
  // 나라가 둘뿐인 판(규칙이 바뀌어 작은 판의 나라 수가 줄 수 있다)이면 남이 다 지은 큰 무덤은 건너뛴다
  if (other2[1] !== undefined) { const o2 = next.factions[other2[1]]!.capital; next.nodes[o2] = { ...next.nodes[o2]!, wonder: 'dolmen' } }
  console.log('great', cap)
}
// 도읍 궁궐·조정 (palace.ts · CAPITAL §2) — PALACE=1 처음(1단) · 2 큰 마루 집 + 재상 앉음 · build 3단 쌓는 중(비계) · 4 토성 궁성 + 세 자리 + 대신 뽑기 · done 지난 달 막 3단 완공(보고 줄 · 도장)
if (kind === 'palace') {
  const cap = next.factions[next.player]!.capital
  next.nodes[cap]!.hh = 9000
  const st = next.stock[next.player]!
  st.grain = 60000; st.wood = 3000; st.iron = 2000
  const fac = next.factions[next.player]!
  const mode = process.env.PALACE ?? '2'
  const mine = Object.values(next.heroes).filter((h) => h.faction === next.player && h.status === 'free' && h.id !== fac.ruler && !Object.values(next.armies).some((a) => a.hero === h.id))
  // 앉힐 장수가 넉넉하게 남의 장수를 데려온다
  const foes = Object.values(next.heroes).filter((h) => h.faction !== next.player && h.status === 'free' && !h.id.endsWith('-ruler')).sort((a, b) => (a.id < b.id ? -1 : 1))
  for (const x of foes.slice(0, 6)) { x.faction = next.player; x.at = cap; for (const a of Object.values(next.armies)) if (a.hero === x.id) a.hero = null; mine.push(x) }
  const tier = mode === '4' ? 4 : mode === 'build' || mode === 'done' ? 3 : mode === '2' || mode === 'pick' ? 2 : 1 // pick = 자리를 하나도 안 연 2단 (형 12-25)
  if (tier > 1 || mode === 'build') fac.palace = { tier: tier as 1 | 2 | 3 | 4, stage: mode === 'build' ? 2 : 0, ...(mode === 'build' ? { busy: next.season + 1 } : {}) }
  if (tier === 4) next.nodes[cap] = { ...next.nodes[cap]!, walled: true }
  const pick = [...mine].sort((a, b) => (a.id < b.id ? -1 : 1))
  if (tier >= 2 && mode !== 'pick') fac.seats = { chancellor: pick[0]!.id }
  if (tier === 4) { fac.seats = { chancellor: pick[0]!.id, general: pick[1]!.id, priest: pick[2]!.id }; fac.autoDraft = true }
  if (mode === 'done') (report.lines as ReportLine[]).push({ kind: 'palace', faction: next.player, ev: 'done', tier: 3, stage: 0 })
  console.log('palace', mode, cap, pick.map((h) => h.id).join(','))
}
// 제천 대회 (festival.ts · CAPITAL §1-3) — 궁궐 3단 + 천군 앉음 · FEST=card 카드 화면(보고에서) · now 도읍 판의 금빛 띠(카드가 떠 있다) · soon 「다음 제천 대회: N달 뒤」 띠 (ADV=1 로 시월이 되게 · soon 은 ADV 없이)
if (kind === 'fest') {
  const cap = next.factions[next.player]!.capital
  next.nodes[cap]!.hh = 9000
  const st = next.stock[next.player]!
  st.grain = 60000; st.wood = 3000; st.iron = 2000
  const fac = next.factions[next.player]!
  fac.palace = { tier: 3, stage: 0 }
  const foes = Object.values(next.heroes).filter((h) => h.faction !== next.player && h.status === 'free' && !h.id.endsWith('-ruler')).sort((a, b) => (a.id < b.id ? -1 : 1))
  const mine = Object.values(next.heroes).filter((h) => h.faction === next.player && h.status === 'free' && h.id !== fac.ruler && !Object.values(next.armies).some((a) => a.hero === h.id))
  if (mine.length < 2) for (const x of foes.slice(0, 2)) { x.faction = next.player; x.at = cap; for (const a of Object.values(next.armies)) if (a.hero === x.id) a.hero = null; mine.push(x) }
  mine.sort((a, b) => (a.id < b.id ? -1 : 1))
  fac.seats = { priest: mine[mine.length - 1]!.id }
  mine[mine.length - 1]!.deok = 8
  const mode = process.env.FEST ?? 'card'
  if (mode !== 'soon') next.card = festCard(next, next.player, next.season)
  console.log('fest', mode, next.season, next.card?.hero, next.card?.hero2, next.card?.guest)
}
// 조정 건의 (court.ts · 형 12-25) — COURT=two 앉은 두 사람 · out 앉은 이 하나와 자리 없는 이 · one 한 사람뿐 · want 자리를 청한다 (ADV=0 이면 둘째 달)
if (kind === 'court') {
  const mode = process.env.COURT ?? 'two'
  const fac = next.factions[next.player]!, cap = fac.capital
  next.nodes[cap]!.hh = 4000
  Object.assign(next.stock[next.player]!, { grain: 3000, iron: 200, wood: 300 })
  fac.palace = { tier: mode === 'two' ? 3 : 2, stage: 0 }
  const mine = Object.values(next.heroes).filter((h) => h.faction === next.player && h.status === 'free' && h.id !== fac.ruler).sort((a, b) => (a.id < b.id ? -1 : 1))
  const foes = Object.values(next.heroes).filter((h) => h.faction !== next.player && h.status === 'free' && !h.id.endsWith('-ruler')).sort((a, b) => (a.id < b.id ? -1 : 1))
  if (mode === 'one') for (const h of mine.slice(1)) h.faction = other
  else for (const x of foes.slice(0, 3)) { x.faction = next.player; x.at = cap; mine.push(x) }
  for (const a of Object.values(next.armies)) if (a.hero !== null && next.heroes[a.hero]?.faction === next.player && a.hero !== fac.ruler) a.hero = null
  Object.assign(mine[0]!, { chi: 9, deok: 9, ryak: 3 })
  fac.seats = { chancellor: mine[0]!.id }
  fac.seatOrder = ['chancellor']
  if (mode === 'two') { Object.assign(mine[1]!, { mu: 9, tong: 3 }); fac.seats.general = mine[1]!.id; fac.seatOrder = ['chancellor', 'general']; fac.seatWait = { general: 1 } }
  if (mode === 'want') mine[1]!.courtWins = 9
  delete next.courtAt
  next.card = null
  stepCourt(next)
  console.log('court', mode, next.season, JSON.stringify(next.court))
}
// 사신의 청 (형 12-09 스크린샷 「아직도 레이아웃 부적절하고 꼬이고」 · 윗줄 「사신의 청」과 나라 이름 줄이 겹쳤다) — 카드 없이 이웃의 청 하나 · ASK=tribute|demand|alliance…
if (kind === 'ask') {
  const ak = (process.env.ASK ?? 'tribute') as 'tribute'
  next.asks = [{ id: 'ask-audit-1', from: other, to: next.player, kind: ak, give: ak === 'tribute' ? { grain: 40, iron: 0 } : { grain: 0, iron: 0 }, take: ak === 'tribute' ? { grain: 0, iron: 0 } : { grain: 60, iron: 10 }, until: next.season + 1 }]
  console.log('ask', ak, other)
}
// 소식 많은 달 — 스무 달 치 소식을 한 보고에 모으고, 장수 하나는 레벨이 오르고 하나는 경험치만 찬다 (계절 보고 화면 · 형 12-23)
let r0news: typeof r0 | null = null
if (kind === 'news') {
  let p = next
  const all: ReportLine[] = [...report.lines]
  for (let i = 0; i < 20; i++) { const z = advance(p, []); all.push(...z.report.lines); p = z.next }
  Object.assign(next, p); next.card = null; next.asks = []; delete next.known
  r0news = r0
  gainXp(next.heroes[g.id]!, 'mu', 40, all); gainXp(next.heroes[w.id]!, 'chi', 3, all)
  Object.assign(report, { lines: all, season: next.season - 1 })
}
// 큰일이 하나 난 달 (12-26 · 화면 가득한 장 · 장면) — BIG=war 우리에게 전쟁 · cooled 동맹이 화친으로 식음 · broken 화친을 깸 · ended 화친 기한이 다함 · famine 굶주림
//   · burn 곳간이 탐 · wound 자객에게 맞음 · foil 공작을 막음 · palace 궁궐 한 단 · held 우리 장수가 붙잡힘 · lost 개척민이 흩어짐 · capital 우리 도읍을 빼앗김
if (kind === 'big') {
  const what = process.env.BIG ?? 'war', me = next.player, cap = next.factions[me]!.capital, k = [me, other].sort().join('|')
  const rel = (state: 'war' | 'truce' | 'neutral' | 'ally', until: number | null = null): void => { (next.relations as Record<string, unknown>)[k] = { state, until } }
  const L: Record<string, ReportLine[]> = {
    war: [{ kind: 'relation', a: me, b: other, state: 'war', by: other, why: 'attack' }],
    cooled: [{ kind: 'relation', a: me, b: other, state: 'truce', why: 'distrust' }],
    broken: [{ kind: 'relation', a: me, b: other, state: 'neutral', by: other, why: 'break' }],
    ended: [{ kind: 'relation', a: me, b: other, state: 'neutral', why: 'expire' }],
    famine: [{ kind: 'hunger', faction: me, fled: 128 }],
    burn: [{ kind: 'mystery', faction: me, what: 'grain', node: cap }],
    wound: [{ kind: 'mystery', faction: me, what: 'wound', hero: w.id }],
    foil: [{ kind: 'plot', faction: other, op: 'assassin', target: me, hero: g.id, ok: false, caught: true, exposed: true } as ReportLine],
    palace: [{ kind: 'palace', faction: me, ev: 'done', tier: 3, stage: 0 }],
    palnext: [], // 이번 달에 마지막 한 번을 쌓는 중 — 다음 달을 누르면 3단이 된다
    held: [{ kind: 'envoyHeld', from: me, to: other, hero: w.id }],
    lost: [{ kind: 'partyLost', faction: me, node: cap, hh: 40 } as unknown as ReportLine],
    capital: [], // 우리 도읍을 빼앗긴 달 — 남은 고을 하나에 임시로 앉는다 (season.stepExile · 12-28)
  }
  if (what === 'war') rel('war'); else if (what === 'cooled') rel('truce', next.season + 6); else if (what === 'broken' || what === 'ended') rel('neutral')
  if (what === 'held') Object.assign(next.heroes[w.id]!, { status: 'captive', captor: other, at: null })
  if (what === 'palace') next.factions[me]!.palace = { tier: 3, stage: 0 }
  if (what === 'palnext') { next.factions[me]!.palace = { tier: 2, stage: Math.round(P.realm.palaceStages) - 1, busy: next.season }; Object.assign(next.stock[me]!, { grain: 9000 }) }
  if (what === 'capital') {
    rel('war')
    const seat = Object.values(next.nodes).filter((n) => n.owner === me && n.id !== cap && n.kind !== 'wild').sort((a, b) => b.hh - a.hh || (a.id < b.id ? -1 : 1))[0]
      ?? Object.values(next.nodes).filter((n) => n.owner === null && n.kind !== 'wild' && n.kind !== 'sodo').sort((a, b) => (a.id < b.id ? -1 : 1))[0]!
    seat.owner = me; next.nodes[cap]!.owner = other
    for (const a of Object.values(next.armies)) if (a.faction === me && a.at === cap) a.at = seat.id
    next.factions[me]!.exile = { since: next.season, seat: seat.id }
    L.capital = [{ kind: 'exile', faction: me, capital: cap, seat: seat.id, until: next.season + 12 }]
  }
  next.card = null; next.asks = []; delete next.known
  Object.assign(report, { lines: [...report.lines.filter((l) => l.kind === 'harvest' || l.kind === 'xp' as never), ...L[what]!] })
  console.log('big', what, other, w.name, g.name)
}
// 끊긴 고을 — 도읍과 이어지지 않은 우리 고을에 군대가 서 있고 곡식이 얼마 없다 (쌀 표 · 군량 상자 · 형 12-23)
if (kind === 'cut') {
  const cap = next.factions[next.player]!.capital
  const at = Object.values(next.nodes).filter((n) => n.id !== cap && (n.owner === next.player || n.owner === null) && n.kind !== 'sodo' && n.kind !== 'wild').sort((a, b) => Number(b.owner !== null) - Number(a.owner !== null) || (a.id < b.id ? -1 : 1))[0]!
  at.owner = next.player
  for (const e of Object.values(next.edges)) if (e.a === at.id || e.b === at.id) delete next.edges[e.id]
  const base = Object.values(next.armies).find((a) => a.faction === next.player && a.hero !== null) ?? Object.values(next.armies).find((a) => a.faction === next.player)!
  next.armies['cut-1'] = { ...base, id: 'cut-1', at: at.id, march: null, hero: null, mix: { spear: 60, bow: 30 }, food: 0, foodValue: 0 }
  at.localGrain = 2
  console.log('cut', at.name)
}
const quiet = process.env.TRUCE !== undefined || kind === 'cut' || kind === 'fest' && process.env.FEST !== 'card' || kind === 'captive' || kind === 'woo' || kind === 'woo0' || kind === 'pincer' || (kind === 'town' && process.env.TOWN !== 'done') || (kind === 'great' && process.env.GREAT !== 'done') || (kind === 'palace' && process.env.PALACE !== 'done') // 보고 없이 판 위에서 연다
// FENCE=1 — 우리 고을마다 목책을 두르고 곳간을 채운다 (함정 단추)
if (process.env.FENCE !== undefined) {
  for (const n of Object.values(next.nodes)) if (n.owner === next.player && !n.tags.includes('palisade')) next.nodes[n.id] = { ...n, tags: [...n.tags, 'palisade'] }
  Object.assign(next.stock[next.player]!, { wood: 200, grain: 900, iron: 60 })
}
// UNITS=1 — 도읍에 대장간과 장정 마을, 목수 마을 2단을 세우고 곳간을 채운다 (건물이 여는 병종: 투석기 · 장창병 · 도끼병 · 형 12-24) · UNITS=2 면 대장간도 2단이고 말 목장 2단까지 (불화살병 · 척후 · 형 12-25)
if (process.env.UNITS !== undefined) {
  const cap = next.factions[next.player]!.capital
  const all = process.env.UNITS === '2'
  next.nodes[cap] = withSite(withSite(withSite({ ...next.nodes[cap]!, hh: 4000 }, 99, 'smithy', all ? 2 : 1), 99, 'yard', 1), 99, 'lumber', 2)
  if (all) next.nodes[cap] = withSite(next.nodes[cap]!, 99, 'ranch', 2)
  Object.assign(next.stock[next.player]!, { wood: 200, grain: 9000, iron: 200, ...(all ? { horse: 200 } : {}) })
}
// IRON=1 — 쇠가 넉넉하고 우리 군대에 병종이 여럿 (군대 판의 철제 강화 · 형 12-25)
if (process.env.IRON !== undefined) {
  Object.assign(next.stock[next.player]!, { grain: 9000, iron: 900 })
  const a = Object.values(next.armies).find((x) => x.faction === next.player && x.march === null)!
  a.mix = { spear: 420, shield: 160, bow: 240, horse: 80 }
  a.kit = { spear: { stone: 300, bronze: 120 }, shield: { ironTip: 160 }, bow: { stone: 240 }, horse: { iron: 80 } }
  if (process.env.IRON === '2') { a.hero = null; a.mix = { spear: 420 }; a.kit = { spear: { iron: 420 } } } // 장수 없는 철갑 군대 — 지도에 병졸로 선다
  if (process.env.IRON === '3') { a.mix = { spear: 300, slinger: 200, scout: 80, firebow: 120 }; a.kit = { spear: { stone: 300 }, slinger: { stone: 200 }, scout: { ironTip: 80 }, firebow: { bronze: 120 } } } // 철갑 그림이 없는 새 병종이 섞인 군대
}
// TRUCE=1 — 아는 이웃과 화친을 맺었다 (손잡은 나라에도 속국 삼기 · 12-26)
if (process.env.TRUCE !== undefined) {
  const me = next.player!
  for (const f of next.known?.[me] ?? Object.keys(next.factions).filter((x) => x !== me)) next.relations[[me, f].sort().join('|')] = { state: 'truce', until: next.season + 12, favor: 45 }
}
// PARTY=1 — 도읍에 우리 군대와 채비하는 개척단이 나란히 선다 (수와 「채비 N달」이 겹치던 자리 · 12-26)
if (process.env.PARTY !== undefined) {
  const cap = next.factions[next.player]!.capital
  for (const a of Object.values(next.armies)) if (a.faction === next.player && a.march === null) a.at = cap
  // 갈 곳이 정해져야 「몇 달 뒤 마을」 꼬리표가 붙는다 (partyEta · 12-28)
  const goal = partyMoves(next, next.player, cap).find((m) => m.found)?.to
  next.parties = { ...next.parties, pt1: { id: 'pt1', faction: next.player, home: cap, at: cap, hh: 45, march: null, readyAt: next.season + 2, ...(goal !== undefined ? { goal } : {}) } }
}
writeFileSync(out, JSON.stringify({ v: 2, nation: process.env.NATION ?? 'us', seed, log: [], realm: next, before: quiet ? null : r0news ?? r0, report: quiet ? null : report }))
console.log('ok', kind, g.name, w.name)
