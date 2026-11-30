/**
 * 고을이 꽉 차는가 (형 12-01: 「고을이 꽉차는 경우가 많은데 주거시설 늘리는 건물도 추가해줘」) — 봇을 플레이어 자리에 앉혀
 * N년 돌리고, 해마다 「집이 품(homeRoom)에 닿은 고을」의 몫을 낸다.
 *
 *   node --experimental-strip-types tools/realm-housing.ts [--games 4] [--years 20] [--region mahan] [--as baekje] [--bot planner] [--house 0|1] [--clear 1] [--houseAt 0.9] [--set k=v,..]
 *
 * 닿음 = 집 ≥ 품 (도읍·마을·포구 … 은 붐빈다 = 집이 더디게 늘고 이주가 막힘 · 개척 마을은 더 안 는다).
 * --house 1: 사람처럼 집터(housing)를 짓는다 — 품의 houseAt 몫 넘게 찬 우리 고을 가운데 가장 붐비는 곳에, 지을 수 있으면 한 달에 하나.
 *            (AI 나라는 집터를 짓지 않는다 — 옛 판의 같은 씨앗 흐름을 지키려고 · works.ts)
 * 표: 해 · 우리 고을 수 · 닿은 몫 · 붐빔 평균 · 우리 집 · 곳간 곡식 · 빈 터 있는 고을 몫 · 굶은 달 · (house) 지은 집터
 */
import { aiOrders, decide, type Brain } from '../src/realm/ai.ts'
import { startRegion } from '../src/realm/data/regions/index.ts'
import { applyTier } from '../src/realm/tier.ts'
import { advance } from '../src/realm/season.ts'
import { perSeason } from '../src/realm/calendar.ts'
import { homeRoom, stockOf } from '../src/realm/economy.ts'
import { canClear, canWork, lotCap, sitesOf, WORKS, type WorkWhat } from '../src/realm/works.ts'
import type { Order, Realm, RegionId, RNode } from '../src/realm/types.ts'
import { P } from '../src/tune/params.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string): string => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] !== undefined ? args[i + 1]! : d }
const GAMES = Number(opt('games', '4'))
const YEARS = Number(opt('years', '20'))
const REGION = opt('region', 'mahan') as RegionId
const AS = opt('as', 'baekje')
const BOT = opt('bot', 'planner') as Brain
const HOUSE = Number(opt('house', '0'))
const HOUSE_AT = Number(opt('houseAt', '0.9'))
const CLEAR = Number(opt('clear', '1'))
const TIER = Number(opt('tier', '1'))
for (const kv of opt('set', '').split(',').filter((x) => x !== '')) {
  const [k, v] = kv.split('=')
  ;(P.realm as unknown as Record<string, number>)[k!] = Number(v)
}
const HOUSING = 'housing' as WorkWhat
const hasHousing = (WORKS as Record<string, unknown>)[HOUSING] !== undefined

const lived = (n: RNode): boolean => n.kind !== 'sodo' && !(n.kind === 'wild' && n.hh <= 0)
const full = (n: RNode): boolean => { const room = homeRoom(n); return room > 0 && n.hh >= room }

/** 사람처럼 집터를 짓는다 — 가장 붐비는 우리 고을부터 (값·터가 되면) */
function houseOrders(r: Realm): Order[] {
  if (HOUSE <= 0 || !hasHousing) return []
  const mine = Object.values(r.nodes).filter((n) => n.owner === AS && lived(n) && homeRoom(n) > 0 && n.hh >= homeRoom(n) * HOUSE_AT)
    .sort((a, b) => b.hh / homeRoom(b) - a.hh / homeRoom(a) || (a.id < b.id ? -1 : 1))
  for (const n of mine) {
    if (canWork(r, AS, n.id, HOUSING)) return [{ kind: 'work', faction: AS, node: n.id, what: HOUSING }]
    // 빈 터가 없으면 서 있는 집터를 올린다
    const i = sitesOf(n).findIndex((s) => s.what === HOUSING)
    if (i >= 0 && canWork(r, AS, n.id, HOUSING, i)) return [{ kind: 'work', faction: AS, node: n.id, what: HOUSING, lot: i }]
    // 터가 다 찼고 움집 마을이 없으면 터를 닦는다 (--clear 1 · 사람이 하는 길)
    if (CLEAR > 0 && i < 0 && sitesOf(n).length >= lotCap(n) && canClear(r, AS, n.id)) return [{ kind: 'clearLot', faction: AS, node: n.id }]
  }
  return []
}

interface Row { nodes: number; fullShare: number; crowd: number; hh: number; grain: number; freeLot: number; hungry: number; built: number; fullAll: number }
const rows: Row[][] = []
for (let g = 0; g < GAMES; g++) {
  let r: Realm = startRegion(REGION, 1000 + g, AS)
  applyTier(r, TIER)
  const per = perSeason(r) * 4
  let hungry = 0
  let built = 0
  for (let y = 0; y < YEARS; y++) {
    for (let m = 0; m < per; m++) {
      const mine = HOUSE > 0 ? houseOrders(r) : []
      const { next, report } = advance(r, [...mine, ...decide(r, AS, BOT), ...aiOrders(r)])
      for (const l of report.lines) {
        if (l.kind === 'hunger' && l.faction === AS) hungry++
        if (l.kind === 'work' && l.faction === AS && l.done && l.what === HOUSING) built++
      }
      r = next
      if (r.outcome !== null) break
    }
    const mine = Object.values(r.nodes).filter((n) => n.owner === AS && lived(n) && homeRoom(n) > 0)
    const all = Object.values(r.nodes).filter((n) => n.owner !== null && lived(n) && homeRoom(n) > 0)
    const row: Row = {
      nodes: mine.length,
      fullShare: mine.length > 0 ? mine.filter(full).length / mine.length : 0,
      crowd: mine.length > 0 ? mine.reduce((a, n) => a + n.hh / homeRoom(n), 0) / mine.length : 0,
      hh: mine.reduce((a, n) => a + n.hh, 0),
      grain: Math.round(stockOf(r, AS).grain),
      freeLot: mine.length > 0 ? mine.filter((n) => sitesOf(n).length < lotCap(n)).length / mine.length : 0,
      hungry, built,
      fullAll: all.length > 0 ? all.filter(full).length / all.length : 0,
    }
    ;(rows[y] ??= []).push(row)
    if (r.outcome !== null) break
  }
}
const avg = (xs: number[]): number => (xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const pct = (x: number): string => `${Math.round(x * 100)}%`
console.log(`${REGION} ${AS} bot=${BOT} games=${GAMES} house=${HOUSE}${hasHousing ? '' : '(집터 없음)'}`)
console.log('해  판  고을  닿음(우리)  닿음(모든나라)  붐빔  집      곡식   빈터  굶은달  집터')
for (let y = 0; y < rows.length; y++) {
  const rs = rows[y]!
  const f = (k: keyof Row): number => avg(rs.map((x) => x[k]))
  console.log(`${String(y + 1).padStart(2)}  ${rs.length}  ${f('nodes').toFixed(1).padStart(4)}  ${pct(f('fullShare')).padStart(8)}  ${pct(f('fullAll')).padStart(12)}  ${f('crowd').toFixed(2)}  ${String(Math.round(f('hh'))).padStart(6)}  ${String(Math.round(f('grain'))).padStart(5)}  ${pct(f('freeLot')).padStart(4)}  ${f('hungry').toFixed(1).padStart(5)}  ${f('built').toFixed(1)}`)
}
