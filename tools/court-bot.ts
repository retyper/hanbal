/**
 * 조정 건의 재기 (court.ts · 형 12-25) — 봇이 궁궐을 올리고 자리를 채우며 판을 돌려 센다.
 *   node --experimental-strip-types tools/court-bot.ts [--src ../out/old/src] [--seeds 4] [--months 120] [--region mahan --nation baekje] [--seat chancellor] [--no-court]
 * 건의가 열린 계절의 몫 · 두 얼굴의 몫 · 결마다 말한 수와 말 없던 수 · 나라 크기(집·곡식·사람·고을)를 찍는다.
 */
import type { Order, Realm } from '../src/realm/types.ts'
import type { Seat } from '../src/realm/palace.ts'

const args = process.argv.slice(2)
const opt = (k: string, d: string): string => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1]! : d }
const src = opt('src', '../src')
const [{ startRegion }, { decide, aiOrders }, { advance }, pal] = await Promise.all([
  import(`${src}/realm/data/regions/index.ts`), import(`${src}/realm/ai.ts`), import(`${src}/realm/season.ts`), import(`${src}/realm/palace.ts`),
])
const court = await import(`${src}/realm/court.ts`).catch(() => null)
const region = opt('region', 'south'), nation = opt('nation', 'saro'), months = Number(opt('months', '120')), nSeeds = Number(opt('seeds', '4'))
const first = opt('seat', ''), off = args.includes('--no-court'), t0 = Date.now()
const { P } = await import(`${src}/tune/params.ts`)
args.forEach((a, i) => { if (a === '--set') { const [k, v] = args[i + 1]!.split('='); P.realm[k!] = Number(v) } }) // --set courtLevy=0.03
const act: Record<string, { spoke: number; quiet: number; picked: number; out: number }> = {}
const row = (a: string): (typeof act)[string] => (act[a] ??= { spoke: 0, quiet: 0, picked: 0, out: 0 })
let seasonsSeated = 0, opened = 0, two = 0, wants = 0, runs = 0
const size = { hh: 0, grain: 0, iron: 0, men: 0, towns: 0, tier: 0, win: 0, lose: 0 }
for (let seed = 1; seed <= nSeeds; seed++) {
  let r: Realm = startRegion(region as never, seed, nation)
  let last = -1
  for (let m = 0; m < months && r.outcome == null; m++) {
    const f = r.player!, idx = Math.floor(r.season / 3)
    const seats = r.factions[f]!.seats ?? {}
    if (court !== null && !off && Object.keys(seats).length > 0 && r.season % 3 === 2 && idx !== last) {
      last = idx
      seasonsSeated++
      if (r.courtAt === idx) opened++
      for (const s of pal.openSeats(r, f) as Seat[]) { const h = pal.seatHero(r, f, s); if (h !== null) { const a = court.styleOf(h, s); if (court.courtPlan(r, f, a, 1) === null) { row(a).quiet++; if (args.includes('--why')) console.log(a, Math.round(r.stock[f]!.grain), Object.values(r.armies).filter((x) => x.faction === f).map((x) => [x.at, x.march !== null, x.morale.toFixed(2)].join())) } else row(a).spoke++ } }
    }
    const mine: Order[] = (decide(r, f, 'cautious') as Order[]).filter((o) => o.kind !== 'court')
    if (pal.canPalace(r, f)) mine.push({ kind: 'palace', faction: f })
    const order: Seat[] = first !== '' ? [first as Seat, ...pal.SEATS.filter((s: Seat) => s !== first)] : [...pal.SEATS]
    for (const s of order) {
      if (pal.seatHero(r, f, s) !== null || (!pal.seatOpen(r, f, s) && pal.seatRoom(r, f) <= 0)) continue
      const h = Object.values(r.heroes).filter((x) => pal.seatBlocked(r, f, s, x.id) === null && pal.heroSeat(r, x.id) === null).sort((a, b) => b[pal.SEAT_DEFS[s].stat as 'chi'] - a[pal.SEAT_DEFS[s].stat as 'chi'] || (a.id < b.id ? -1 : 1))[0]
      if (h !== undefined) { mine.push({ kind: 'seat', faction: f, seat: s, hero: h.id }); break }
    }
    if (court !== null && !off && r.court !== undefined) {
      if (r.court.want !== undefined) wants++
      if (r.court.voices.length === 2) two++
      const k = r.court.voices.length === 2 ? ((r.season / 3) | 0) % 2 : 0
      const v = r.court.voices[k]
      if (v !== undefined) { row(v.act).picked++; if (v.out) row(v.act).out++ }
      mine.push({ kind: 'court', faction: f, pick: k as 0 | 1 })
    }
    r = advance(r, [...mine, ...(aiOrders(r) as Order[])]).next
  }
  const f = r.player!
  runs++
  size.hh += Object.values(r.nodes).reduce((a, n) => a + (n.owner === f ? n.hh : 0), 0)
  size.towns += Object.values(r.nodes).filter((n) => n.owner === f).length
  size.grain += r.stock[f]?.grain ?? 0
  size.iron += r.stock[f]?.iron ?? 0
  size.men += Object.values(r.armies).filter((a) => a.faction === f).reduce((a, x) => a + Object.values(x.mix).reduce<number>((p, q) => p + (q ?? 0), 0), 0)
  size.tier += r.factions[f] !== undefined ? pal.palaceTier(r, f) : 0
  if (r.outcome?.kind === 'win') size.win++
  if (r.outcome?.kind === 'lose') size.lose++
}
const avg = Object.fromEntries(Object.entries(size).map(([k, v]) => [k, k === 'win' || k === 'lose' ? v : Math.round((v / runs) * 10) / 10]))
console.log(`${region}/${nation} ${runs}판 × ${months}달 · ${((Date.now() - t0) / 1000).toFixed(0)}초`)
console.log('나라', JSON.stringify(avg))
if (court !== null && !off) {
  console.log(`앉은 계절 ${seasonsSeated} · 열림 ${opened} (${Math.round((opened / Math.max(1, seasonsSeated)) * 100)}%) · 두 얼굴 ${two} · 자리 청 ${wants}`)
  for (const [k, v] of Object.entries(act)) console.log(`  ${k}: 할 말 있음 ${v.spoke} · 없음 ${v.quiet} · 뽑힘 ${v.picked} (자리 없는 이 ${v.out})`)
}
