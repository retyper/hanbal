/**
 * 장수 짝 표 (docs/realm/battle-study/61-hero-duo.md) — 판 짜임마다 [짝 없음 · 짝 셋] × [손놀림 셋] 의 이긴 몫.
 *   node --experimental-strip-types tools/field-duo.ts [판 수 40] [--only even,foot] [--foe 1000] [--bare] [--set duoMarkSec=8,…]
 * 판을 일꾼 여섯(--jobs)으로 나눠 돈다.
 * 「좋은 짝 − 아무 짝」 = 짝마다 가장 잘 맞는 손놀림의 승률을 내고, 으뜸 − 짝 셋의 평균. 씨앗은 --seed(1000)부터 — 값을 고칠 때 쓴 씨앗으로 판정하지 않는다.
 */
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { P } from '../src/tune/params.ts'
import { LAB_DEFAULT, LAB_PRESETS, type LabConfig } from '../src/field/scenario.ts'
import { DUOS, type DuoId } from '../src/field/types.ts'
import { DUO_PLAYS, duoBot, type DuoPlay } from '../src/field/labbots.ts'

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1] }
const n = Math.max(1, Number(process.argv[2]) || 40), only = arg('--only')?.split(','), foe = Number(arg('--foe') ?? 1000), seed0 = Number(arg('--seed') ?? 1000), bare = process.argv.includes('--bare')
for (const kv of arg('--set')?.split(',') ?? []) { const [k, v] = kv.split('='); (P.field as unknown as Record<string, number>)[k!] = Number(v) }
const E = LAB_PRESETS.even, F = LAB_PRESETS.foot, H = LAB_PRESETS.horse
const B: LabConfig['sides'][0] = { front: { kind: 'spear', men: 500 }, bows: { kind: 'bow', men: 500 }, horse: 200 }
const CASES: Record<string, Partial<LabConfig>> = {
  even: { sides: [E, E] }, foot: { sides: [F, E] }, horse: { sides: [H, E] }, bows: { sides: [B, E] },
}
const NAME: Record<DuoId | 'none', string> = { none: '짝 없음', arrowHorse: '쏘고 들이치기', anvil: '붙잡고 뒤치기', pinned: '붙잡고 쏘기' }
/** --bare: 짝 없는 줄만 (적 규모 맞추기) */
const PAIRS: readonly (DuoId | null)[] = bare ? [null] : [null, ...DUOS]
type Job = { id: string; duo: DuoId | null; play: DuoPlay; i: number }
type Out = Job & { win: boolean; draw: boolean; fired: number; sec: number }
const run = (j: Job): Out => {
  const r = duoBot({ ...LAB_DEFAULT, map: 'meet', foe, spread: 40, ...CASES[j.id], duo: [j.duo, null] }, seed0 + j.i, j.play)
  return { ...j, win: r.win === 0, draw: r.win === -1, fired: r.fired, sec: r.sec }
}
if (!isMainThread) {
  parentPort!.on('message', (j: Job | null) => { if (j === null) process.exit(0); parentPort!.postMessage(run(j)) })
} else {
  const ids = Object.keys(CASES).filter(id => !only || only.includes(id))
  const jobs: Job[] = ids.flatMap(id => PAIRS.flatMap(duo => DUO_PLAYS.flatMap(play => Array.from({ length: n }, (_, i) => ({ id, duo, play, i })))))
  const outs: Out[] = [], t0 = Date.now()
  let next = 0
  await Promise.all(Array.from({ length: Math.min(Number(arg('--jobs') ?? 6), jobs.length) }, () => new Promise<void>((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), execArgv: process.execArgv })
    const give = (): void => { const j = jobs[next++]; w.postMessage(j ?? null) }
    w.on('message', (o: Out) => { outs.push(o); give() }); w.on('error', no); w.on('exit', () => ok()); give()
  })))
  for (const id of ids) {
    const best: Partial<Record<DuoId | 'none', number>> = {}
    console.log(`\n[${id}] 적 ${foe}‰ · ${n}판 · 이김 % (짝이 터진 횟수/판)`)
    for (const duo of PAIRS) {
      const row = DUO_PLAYS.map(play => {
        const g = outs.filter(o => o.id === id && o.duo === duo && o.play === play), sum = (f: (o: Out) => number): number => g.reduce((a, o) => a + f(o), 0)
        return { play, pct: Math.round(100 * sum(o => o.win ? 1 : 0) / n), f: (sum(o => o.fired) / n).toFixed(1), d: sum(o => o.draw ? 1 : 0), sec: Math.round(sum(o => o.sec) / n) }
      })
      best[duo ?? 'none'] = Math.max(...row.map(r => r.pct))
      console.log(`  ${NAME[duo ?? 'none'].padEnd(8)} ${row.map(r => `${r.play} ${String(r.pct).padStart(3)}% (${r.f}${r.d ? ` 비김${r.d}` : ''} ${r.sec}초)`).join(' · ')}`)
    }
    if (bare) continue
    const v = DUOS.map(d => best[d]!), top = Math.max(...v), avg = Math.round(v.reduce((a, b) => a + b, 0) / 3)
    console.log(`  으뜸 ${NAME[DUOS[v.indexOf(top)]!]} ${top}% · 짝 평균 ${avg}% · 차 ${top - avg}%p · 짝 없음 ${best.none}%`)
  }
  console.log(`\n${jobs.length}판 ${Math.round((Date.now() - t0) / 1000)}초`)
}
