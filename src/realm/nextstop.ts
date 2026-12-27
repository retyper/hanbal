/**
 * 「다음 일까지」 (형 12-25) — 여러 달을 넘기다 어느 달에 멈추나. 순수한 셈만 (화면은 ui/realm/skipto.ts).
 * 한 달을 넘긴 앞뒤의 판과 그 달의 보고를 보고, 유저가 정하거나 알아야 할 일이 있으면 그 까닭을 돌려준다.
 * 판은 고치지 않는다 — 넘기는 일은 「다음 달」과 같은 advance 를 그대로 쓰니 하나씩 넘긴 것과 결과가 같다.
 */
import { P } from '../tune/params.ts'
import { openAsks } from './diplomacy.ts'
import { isSeasonStart, monthly, perSeason } from './calendar.ts'
import { foodMonths, monthEat, stockOf, supplyNetwork, upkeepOf } from './economy.ts'
import { wanderersFor } from './heroes.ts'
import { runOver } from './over.ts'
import { autoDraftOn } from './palace.ts'
import { threatsTo } from './warn.ts'
import { wonderRace, wonderWorkOf } from './wonders.ts'
import { reportText } from './data/prose.ts'
import type { Army, Realm, ReportLine } from './types.ts'

/** 멈춘 까닭 — 앞에 있는 것이 먼저다. fight·tap 은 화면이 낸다 (다음 달에 우리 싸움이 난다 · 유저가 눌렀다) */
export type StopWhy = 'end' | 'card' | 'ask' | 'hire' | 'fight' | 'threat' | 'war' | 'land' | 'village' | 'stuck' | 'captive' | 'food' | 'done' | 'arrive' | 'back' | 'draft' | 'news' | 'season' | 'tap'
export interface Stop { readonly why: StopWhy; /** 그 고을 */ readonly node?: string }

/** 그 줄이 우리가 낀 싸움인가 */
export const ourFight = (l: ReportLine, me: string): boolean => l.kind === 'battle' && (l.atkFaction === me || l.defender === me)

/** 제 연출이나 소식이 있는 우리 일 — 달을 휙 넘기는 사이에 지나가 버리지 않게 멈춘다. 상단은 거의 달마다 오가고 카드 결과는 묶은 보고에 그대로 있어 뺐다 */
const NEWS: ReadonlySet<ReportLine['kind']> = new Set<ReportLine['kind']>([
  'envoy', 'answered', 'recruit', 'freed', 'ascend', 'awaken', 'birth', 'grown', 'wed', 'plot', 'custom', 'coalition', 'vassalEnd', 'exile', 'retake',
  'seat', 'feast', 'wish', 'discover', 'malgal-warning', 'malgal-result', 'spirit', 'confess', 'mystery', 'partyLost', 'partyBack', 'relicSave', 'bond', 'suzerain',
])
/** 그 줄에 우리 나라나 우리 장수의 이름이 적혀 있나 */
const names = (r: Realm, l: ReportLine, me: string): boolean =>
  l.kind === 'malgal-warning' || Object.values(l).some((v) => v === me || (typeof v === 'string' && r.heroes[v]?.faction === me))

/** 곳간에서 한 달에 먹는 곡식 — 빈 곳간에서도 먹을 만큼 (있는 만큼만 세면 0 섬이 「넉넉하다」가 된다 · 12-27) */
const eats = (r: Realm, me: string): number => (monthly(r) ? monthEat(r, me) : upkeepOf(r, me, true) / perSeason(r))
/** 곳간 곡식이 군대 몇 달 먹을 것인가 (안 먹는 나라는 Infinity) — 멈춘 까닭에 숫자로 적는다 */
export const granaryMonths = (r: Realm, me: string): number => {
  const eat = eats(r, me)
  return eat <= 0 ? Infinity : Math.floor(stockOf(r, me).grain / eat)
}
/** 곳간이 바닥나 간다 — 남은 곡식이 foodWarnTurns 달 먹을 것에 못 미친다 */
const short = (r: Realm, me: string): boolean => stockOf(r, me).grain < eats(r, me) * P.realm.foodWarnTurns

/**
 * 먹을 것이 이 달에 떨어진 우리 군대 — 다음 달부터 사람이 빠진다. 0 이 된 달을 지나쳐 마흔이 떠난 뒤에야 멈췄다 (비평 12-27).
 * 지난달에도 0 이던 군대는 이미 멈춰 알렸으니 다시 세지 않는다. 화면의 남은 달과 같은 셈 (economy.foodMonths)
 */
function ranDry(prev: Realm, next: Realm, me: string): Army | undefined {
  const was = supplyNetwork(prev, me), now = supplyNetwork(next, me)
  return Object.values(next.armies).find((a) => {
    const before = prev.armies[a.id]
    return a.faction === me && before?.faction === me && foodMonths(next, a, now) <= 0 && foodMonths(prev, before, was) > 0
  })
}

/** 이 달에 멈출 까닭 — 없으면 null. `sees` 는 화면이 보이는 고을인가 (warn.threatsTo 와 같은 물음) · `months` 는 이번에 넘긴 달 수 (한 달 만에 철로 멈추지 않게) */
export function stopOf(prev: Realm, next: Realm, lines: readonly ReportLine[], me: string, sees: (node: string) => boolean, months = Infinity): Stop | null {
  if (runOver(next)) return { why: 'end' }
  if (next.card != null && next.card.season === next.season) return { why: 'card' }
  if (openAsks(next, me).length > 0) return { why: 'ask' }
  const came = new Set(lines.flatMap((l) => (l.kind === 'wanderer' ? [l.hero] : [])))
  if (came.size > 0 && wanderersFor(next, me).some((w) => came.has(w.hero.id))) return { why: 'hire' }
  const fight = lines.find((l) => ourFight(l, me))
  if (fight !== undefined && fight.kind === 'battle') return { why: 'fight', node: fight.node }
  const foe = threatsTo(next, me, sees)[0]
  if (foe !== undefined) return { why: 'threat', node: foe.to }
  if (lines.some((l) => l.kind === 'relation' && l.state === 'war' && (l.a === me || l.b === me))) return { why: 'war' }
  // 우리 개척단이 세운 마을 — 땅이 는 것은 같아도 「주인이 바뀌었다」가 아니라 「새 마을」이다 (비평 12-27)
  const founded = lines.flatMap((l) => (l.kind === 'settle' && l.faction === me && next.nodes[l.to]?.owner === me ? [l.to] : []))
  const land = Object.values(next.nodes).find((n) => !founded.includes(n.id) && (n.owner === me) !== (prev.nodes[n.id]?.owner === me))
  if (land !== undefined) return { why: 'land', node: land.id }
  if (founded.length > 0) return { why: 'village', node: founded[0]! }
  // 채비를 마친 개척단이 길이 막혀 못 떠난다 — 그 줄은 막힌 달과 까닭이 바뀐 달에만 온다 (parties.goOn)
  const stuck = lines.find((l) => l.kind === 'partyWait' && l.faction === me)
  if (stuck !== undefined && stuck.kind === 'partyWait') return { why: 'stuck', node: stuck.to }
  if (Object.values(next.heroes).some((h) => (h.status === 'captive' && h.captor === me) !== (prev.heroes[h.id]?.status === 'captive' && prev.heroes[h.id]?.captor === me))) return { why: 'captive' }
  const starved = lines.flatMap((l) => (l.kind === 'hungry' ? [next.armies[l.army] ?? prev.armies[l.army]] : [])).find((a) => a?.faction === me)
  const dry = ranDry(prev, next, me) ?? starved
  if (dry !== undefined) return { why: 'food', node: dry.march?.to ?? dry.at }
  if ((short(next, me) && !short(prev, me)) || lines.some((l) => l.kind === 'hunger' && l.faction === me)) return { why: 'food' }
  const done = lines.find((l) => (l.kind === 'work' || l.kind === 'build' || l.kind === 'clearLot') && l.faction === me && l.done)
  if (done !== undefined && 'node' in done) return { why: 'done', node: done.node as string }
  if (lines.some((l) => (l.kind === 'palace' || l.kind === 'wonder') && l.faction === me && l.ev !== 'pour')) return { why: 'done' }
  const here = lines.find((l) => l.kind === 'arrive' && next.armies[l.army]?.faction === me && next.armies[l.army]?.march === null)
  if (here !== undefined && here.kind === 'arrive') return { why: 'arrive', node: here.node }
  // 맡긴 일을 마치고 돌아온 장수 — 원정 · 사신 길 · 다 나음
  if (lines.some((l) => l.kind === 'expBack' && l.faction === me)) return { why: 'back' }
  if (Object.values(next.heroes).some((h) => h.faction === me && ((prev.heroes[h.id]?.woundedUntil ?? -1) > prev.season) && !((h.woundedUntil ?? -1) > next.season))) return { why: 'back' }
  // 내가 시킨 징병 — 「알아서 뽑기」가 켜져 있으면 달마다 뽑으니 세지 않는다
  if (!autoDraftOn(next, me) && lines.some((l) => l.kind === 'draft' && l.faction === me)) return { why: 'draft' }
  // 보고가 우리에게 말하는 소식만 — 남이 우리 소문을 들은 달(discover)에 「새 소식이 있습니다」로 멈추고는 보여 줄 것이 없었다 (12-27)
  if (lines.some((l) => NEWS.has(l.kind) && names(next, l, me) && reportText(prev, next, l, me) !== null)) return { why: 'news' }
  // 남이 우리와 같은 큰 공사에 뛰어들었다 — 넘기는 사이에 지면 억울하다
  if (lines.some((l) => l.kind === 'wonder' && wonderRace(next, me, l) !== null && wonderWorkOf(next, me)?.what === l.what)) return { why: 'news' }
  if (P.realm.skipSeasonStop > 0 && months >= P.realm.skipSeasonStop && isSeasonStart(next)) return { why: 'season' }
  return null
}
