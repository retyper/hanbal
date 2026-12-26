/**
 * 사건 카드 재기 — 봇 판에서 카드가 무엇이 몇 장 오나 (docs/realm/EVENTS-1031.md 뒤 · 형 12-25 「이벤트들도 좀 싹 좀 더 업그레이드」)
 *   node --experimental-strip-types tools/card-stats.ts [--seeds 2] [--turns 96] [--bot planner] [--region world] [--as saro,guya,...] [--list]
 *   --list: 달마다 뜬 카드를 한 줄에 (* 는 그 판에서 이미 본 갈래 · + 는 내 판이 부르는 카드 BOARD_KINDS)
 * 재는 것: 판당 카드 · 판당 뒷일 · 판당 갈래 수 · 갈래마다의 몫 · 24달 안 같은 갈래 되풀이(뒷일은 빼고) · 가을걷이와 창고의 견줌
 *         · 되풀이 비율(그 판에서 이미 본 갈래가 다시 온 몫 · 판 전체와 60달째부터) · 하늘 갈래의 몫 (형 12-26 「내 판이 부르는 카드」 앞뒤를 재려고)
 * 답은 판·달에서 고르게 굴린다 (맞서기는 물결 셋을 막은 것으로 · 반은 흠 없이)
 */
import { roll } from '../src/core/rng.ts'
import { decide, aiOrders, type Brain } from '../src/realm/ai.ts'
import { CARDS } from '../src/realm/data/cards.ts'
import * as cards from '../src/realm/data/cards.ts'
import * as events from '../src/realm/events.ts'
import { startRegion } from '../src/realm/data/regions/index.ts'
import { advance } from '../src/realm/season.ts'
import type { Card, Order, RegionId } from '../src/realm/types.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string): string => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] ?? d : d }
const SEEDS = Number(opt('seeds', '2'))
const TURNS = Number(opt('turns', '96'))
const BOT = opt('bot', 'planner') as Brain
const REGION = opt('region', 'world') as RegionId
const AS = opt('as', 'saro,guya,baekje,goguryeo').split(',')
const picksOf = (c: Card): readonly number[] => (cards as unknown as { cardPicks?: (c: Card) => readonly number[] }).cardPicks?.(c) ?? CARDS[c.kind].opts.map((_, i) => i)
const echoes = (cards as unknown as { ECHO_KINDS?: ReadonlySet<string> }).ECHO_KINDS ?? new Set<string>()
const boards = (cards as unknown as { BOARD_KINDS?: ReadonlySet<string> }).BOARD_KINDS ?? new Set<string>()
const LIST = args.includes('--list')
/** 늦은 판 — 이 달부터 되풀이를 따로 센다 */
const LATE_AT = 60

const n: Record<string, number> = {}
let games = 0, turns = 0, all = 0, late = 0, again = 0, kinds = 0
const perGame: number[] = []
/** [모두, 되풀이, 하늘, 내 판 카드] — 판 전체 · LATE_AT 달째부터 */
const whole = [0, 0, 0, 0]
const tail = [0, 0, 0, 0]
const ratio: number[] = []
for (const as of AS) for (let seed = 1; seed <= SEEDS; seed++) {
  let r
  try { r = startRegion(REGION, seed, as, (x) => { x.tier = 3 }) } catch { continue }
  games++
  const seen: Record<string, number> = {}
  const mine = new Set<string>()
  let echo = 0
  const met = new Set<string>()
  const months: string[] = []
  for (let t = 0; t < TURNS && r.outcome == null; t++) {
    const os: Order[] = [...aiOrders(r), ...decide(r, r.player, BOT)]
    const c = r.card
    if (c != null && c.season === r.season) {
      all++
      n[c.kind] = (n[c.kind] ?? 0) + 1
      for (const row of r.season >= LATE_AT ? [whole, tail] : [whole]) {
        row[0]!++
        if (met.has(c.kind)) row[1]!++
        if (CARDS[c.kind].kind === 'sky') row[2]!++
        if (boards.has(c.kind)) row[3]!++
      }
      months.push(`${r.season}:${c.kind}${met.has(c.kind) ? '*' : ''}${boards.has(c.kind) ? '+' : ''}`)
      met.add(c.kind)
      if (echoes.has(c.kind)) { echo++; late++ } else {
        if (seen[c.kind] !== undefined && r.season - seen[c.kind]! < 24) again++
        seen[c.kind] = r.season
        mine.add(c.kind)
      }
      const ps = picksOf(c)
      const pick = ps[Math.floor(roll(r.seed, r.season, 'stat-pick') * ps.length)]! as 0 | 1 | 2
      const hand = events.cardPreview(r, c, pick)?.hand === true
      os.push({ kind: 'card', faction: r.player, pick, ...(hand ? { held: 3, perfect: roll(r.seed, r.season, 'stat-perfect') < 0.5 } : {}) })
    }
    const x = advance(r, os)
    r = x.next
    for (const l of x.report.lines) if (l.kind === 'harvest' && l.faction === r.player) ratio.push(l.grain / Math.max(1, r.stock[r.player]!.grain))
    turns++
  }
  kinds += mine.size
  perGame.push(echo)
  if (LIST) console.log(`${REGION} ${as} 씨앗 ${seed} · ${months.length}장 (${r.season}달${r.outcome != null ? ` · ${r.outcome.kind === 'win' ? '이김' : '짐'}` : ''})\n  ${months.join(' ')}`)
}
const y8 = (x: number): string => (x * 96 / Math.max(1, turns)).toFixed(2)
ratio.sort((a, b) => a - b)
console.log(`판 ${games} · 달 ${turns} · 8년에 카드 ${y8(all)} · 뒷일 ${y8(late)} (판마다 ${perGame.join(' ')}) · 갈래 ${(kinds / games).toFixed(1)}/판 · 24달 안 되풀이 ${again} · 걷이/거둔 뒤 창고 가운데 ${ratio[ratio.length >> 1]?.toFixed(2)}`)
const share = (row: readonly number[]): string => `카드 ${row[0]} · 되풀이 ${row[1]} (${(100 * row[1]! / Math.max(1, row[0]!)).toFixed(0)}%) · 하늘 ${row[2]} (${(100 * row[2]! / Math.max(1, row[0]!)).toFixed(0)}%) · 내 판 카드 ${row[3]}`
console.log(`판 전체: ${share(whole)}\n${LATE_AT}달째부터: ${share(tail)}`)
for (const [k, v] of Object.entries(n).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(12)} ${String(v).padStart(3)}  ${(100 * v / all).toFixed(1)}%${echoes.has(k) ? '  뒷일' : ''}`)
