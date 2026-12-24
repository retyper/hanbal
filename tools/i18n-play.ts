/**
 * 영어로 판을 두며 나오는 글에서 한글을 찾는다 — 화면만 열어 보는 landscape-audit --text 가 못 만나는 글
 * (계절 보고 · 소문 · 속셈 · 나라 사이의 일 · 싸움 이야기). 봇이 판을 두고 글 함수를 그대로 부른다.
 *   node --experimental-strip-types tools/i18n-play.ts [--boards tutorial,mahan] [--seeds 4] [--turns 40]
 * 종류마다 한글이 든 줄 수와 보기 하나 · 끝에 「한글이 남은 종류 N」 · 있으면 나가는 값 1. 기본 판 = 체험판 범위.
 */
import { forceLang } from '../src/i18n/index.ts'
import { endStoryL } from '../src/i18n/story-en.ts'
import { learnRealmNames } from '../src/i18n/roman.ts'
import { aiOrders, decide } from '../src/realm/ai.ts'
import { openAsks } from '../src/realm/diplomacy.ts'
import { startRegion } from '../src/realm/data/regions/index.ts'
import { askLine, battleName, deedText, reportText, roundStory, storyCtx, whyLine } from '../src/realm/data/prose.ts'
import { advance } from '../src/realm/season.ts'
import type { Realm, RegionId } from '../src/realm/types.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string): string => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] ?? d : d }
const tally = new Map<string, { all: number; ko: number; eg: string; first: string }>()
const put = (kind: string, text: string | null | undefined): void => {
  if (text === null || text === undefined || text === '') return
  const row = tally.get(kind) ?? { all: 0, ko: 0, eg: '', first: text }
  row.all++
  if (/[가-힣]/.test(text)) { row.ko++; if (row.eg === '') row.eg = text }
  tally.set(kind, row)
}

forceLang('en')
for (const board of opt('boards', 'tutorial,mahan').split(',') as RegionId[]) for (let seed = 0; seed < Number(opt('seeds', '4')); seed++) {
  const me = 'baekje'
  let r: Realm = startRegion(board, 1000 + seed, me)
  if (r.factions[me] === undefined) throw new Error(`${board} 에 백제가 없다`)
  for (let t = 0; t < Number(opt('turns', '40')) && r.outcome == null; t++) {
    learnRealmNames(r)
    for (const a of openAsks(r, me)) {
      put('청', askLine(a, r.factions[a.from]?.name ?? '', a.node !== undefined ? r.nodes[a.node]?.name ?? '' : '', r))
      put('속셈', whyLine(a.why, a.about !== undefined ? r.factions[a.about]?.name ?? '' : ''))
    }
    const { next, report } = advance(r, [...decide(r, me, 'cautious'), ...aiOrders(r)])
    learnRealmNames(next)
    for (const line of report.lines) {
      put(`보고 ${line.kind}`, reportText(r, next, line, me))
      if (line.kind !== 'battle') continue
      put('싸움 이름', battleName(next, line))
      const ctx = storyCtx(next, line, me)
      if (ctx === null) continue
      const rounds = line.rounds ?? []
      rounds.forEach((rd, i) => { for (const s of roundStory(rd, rounds[i - 1], ctx)) put('싸움 이야기', s) })
      put('싸움 끝', endStoryL(line, ctx))
    }
    r = next
  }
  for (const [key, rel] of Object.entries(r.relations)) {
    const pair = key.split('|')
    const other = pair.find((x) => x !== me)
    if (pair.includes(me) && other !== undefined) for (const d of rel.deeds ?? []) put(`나라 사이 ${d.k}`, deedText(r, me, other, d).text)
  }
}
const rows = [...tally].sort((a, b) => b[1].ko - a[1].ko)
for (const [kind, x] of rows) if (x.ko > 0) console.log(`${String(x.ko).padStart(5)}/${String(x.all).padEnd(5)} ${kind}: ${x.eg.slice(0, 170)}`)
const left = rows.filter(([, x]) => x.ko > 0).length
if (args.includes('--eg')) for (const [kind, x] of rows) console.log(`      ${kind}: ${x.first}`)
console.log(`글 종류 ${rows.length} · 줄 ${rows.reduce((n, [, x]) => n + x.all, 0)} · 한글이 남은 종류 ${left}`)
process.exitCode = left > 0 ? 1 : 0
