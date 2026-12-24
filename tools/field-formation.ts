/**
 * 군대 편성 표 (docs/realm/battle-study/62-army-formation.md) — 상대 군 짜임마다 [안 끼움 · 고루 · 한 결에 몰아(결마다) · 두 쌍] 의 이긴 몫.
 *   node --experimental-strip-types --no-warnings tools/field-formation.ts [판 수 10] [--only even,foot] [--rows none,even,s4] [--jobs 2] [--seed 1000] [--bare] [--by-play] [--k even=1100,…] [--set formOffKindPermille=400,…]
 * 우리(0)는 「붙잡고 뒤치기」 손놀림 봇(labbots.ts duoBot 'hammer' · 앞줄이 붙든 적의 뒤로 두 날개가 돌아 친다) · 적(1)은 엔진 AI.
 * 우리 군은 늘 같은 군(방패 300 · 창 300 · 활 300 · 기병 300) · 적은 편성 없이 짜임만 바뀐다. 같은 씨앗 줄을 모든 편성 줄에 쓴다(짝 비교).
 * 적 사람 수는 「안 끼움」이 반쯤 이기게 맞춘 배(FOE_K)에서 판마다 ± SPREAD 로 흔든다 — 흔들지 않으면 판이 거의 같아 0% 아니면 100% 가 된다.
 * 합격선: 끼운 줄이 「안 끼움」보다 이기되 55~70% · 「고루」와 「몰아」가 상대에 따라 서로 이기고 진다.
 * 기본 10판(2분 안)은 훑어보기 · 판정은 20판 넘게. 씨앗은 --seed(1000)부터 — 값을 고칠 때 쓴 씨앗으로 판정하지 않는다.
 */
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { P } from '../src/tune/params.ts'
import { LAB_DEFAULT, type LabConfig } from '../src/field/scenario.ts'
import { formationOf, type FormPick } from '../src/field/formation.ts'
import { duoBot, type DuoPlay } from '../src/field/labbots.ts'

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1] }
const n = Math.max(1, Number(process.argv[2]) || 10), only = arg('--only')?.split(','), seed0 = Number(arg('--seed') ?? 1000), rows = process.argv.includes('--bare') ? ['none'] : arg('--rows')?.split(','), foeK = Number(arg('--foe') ?? 1000)
const plays = (arg('--plays')?.split(',') ?? ['hammer']) as DuoPlay[]
for (const kv of arg('--set')?.split(',') ?? []) { const [k, v] = kv.split('='); (P.field as unknown as Record<string, number>)[k!] = Number(v) }

type Side = LabConfig['sides'][0]
/** 우리 군 — 자리 넷이 다 쓰이게 앞줄 반은 방패 */
const OURS: Side = { front: { kind: 'spear', men: 600 }, bows: { kind: 'bow', men: 300 }, horse: 300, shield: 300 }
/** 상대 군 짜임 (모두 1,200명 · 편성 없음) */
const FOES: Record<string, Side> = {
  even: OURS,
  foot: { front: { kind: 'spear', men: 800 }, bows: { kind: 'bow', men: 200 }, horse: 200, shield: 400 },
  horse: { front: { kind: 'spear', men: 400 }, bows: { kind: 'bow', men: 300 }, horse: 500, shield: 200 },
  bows: { front: { kind: 'spear', men: 500 }, bows: { kind: 'bow', men: 500 }, horse: 200, shield: 250 },
}
/** 상대 사람 수 배(천분율) — 「안 끼움」이 반쯤 이기게 맞춘 값 (hammer 봇 · --bare 로 다시 잰다) · 판마다 ± SPREAD 로 흔든다 */
const FOE_K: Record<string, number> = { even: 1100, foot: 1200, horse: 880, bows: 1045 }
const SPREAD = 150
for (const kv of arg('--k')?.split(',') ?? []) { const [k, v] = kv.split('='); FOE_K[k!] = Number(v) }
const FOE_NAME: Record<string, string> = { even: '고른 군', foot: '보병 많은 군', horse: '기병 많은 군', bows: '활 많은 군' }
/** 편성 줄 — 자리 차례는 방패 · 창 · 활 · 기병 */
const PICKS: Record<string, FormPick | null> = {
  none: null,
  even: ['gj-suro', 'jm-oi', 'jm-jumong', 'sabeol-1'],
  shield: ['gj-suro', 'mh-onjo', 'jm-jumong', 'sabeol-1'],
  spear: ['us-ruler', 'jm-oi', 'jm-jumong', 'sabeol-1'],
  bow: ['gj-suro', 'goguryeo-2', 'jm-jumong', 'sabeol-1'],
  horse: ['gj-suro', 'jm-oi', 'dm-buyeo-1', 'sabeol-1'],
  pairs: ['gj-suro', 'mh-onjo', 'dm-buyeo-1', 'sabeol-1'],
  // 한 자리씩만 (--rows s1,s2,s3,s4 · 자리마다의 몫을 갈라 볼 때)
  s1: ['gj-suro', null, null, null], s2: [null, 'jm-oi', null, null], s3: [null, null, 'jm-jumong', null], s4: [null, null, null, 'sabeol-1'],
}
const EXTRA = ['s1', 's2', 's3', 's4']
const PICK_NAME: Record<string, string> = { none: '안 끼움', even: '고루', shield: '몰아 방패', spear: '몰아 창', bow: '몰아 활', horse: '몰아 기병', pairs: '두 쌍(방패+기병)', s1: '방패만', s2: '창만', s3: '활만', s4: '기병만' }
type Job = { foe: string; pick: string; play: DuoPlay; i: number }
type Out = Job & { win: number; sec: number }
const run = (j: Job): Out => {
  const r = duoBot({ ...LAB_DEFAULT, map: 'meet', foe: Math.round(FOE_K[j.foe]! * foeK / 1000), spread: SPREAD, sides: [OURS, FOES[j.foe]!], formation: [PICKS[j.pick] ?? null, null] }, seed0 + j.i, j.play)
  return { ...j, win: r.win, sec: r.sec }
}
if (!isMainThread) {
  parentPort!.on('message', (j: Job | null) => { if (j === null) process.exit(0); parentPort!.postMessage(run(j)) })
} else {
  const foes = Object.keys(FOES).filter(id => !only || only.includes(id)), picks = Object.keys(PICKS).filter(id => rows ? rows.includes(id) : !EXTRA.includes(id))
  const jobs: Job[] = foes.flatMap(foe => picks.flatMap(pick => plays.flatMap(play => Array.from({ length: n }, (_, i) => ({ foe, pick, play, i })))))
  const outs: Out[] = [], t0 = Date.now()
  let next = 0
  await Promise.all(Array.from({ length: Math.min(Number(arg('--jobs') ?? 2), jobs.length) }, () => new Promise<void>((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), execArgv: process.execArgv })
    const give = (): void => { const j = jobs[next++]; w.postMessage(j ?? null) }
    w.on('message', (o: Out) => { outs.push(o); give() }); w.on('error', no); w.on('exit', () => ok()); give()
  })))
  const cell = (foe: string, pick: string): { pct: number; d: number; sec: number } => {
    const g = outs.filter(o => o.foe === foe && o.pick === pick)
    // 비긴 판은 반으로 센다
    const m = Math.max(1, g.length)
    if (process.argv.includes('--by-play')) console.log(`    ${foe} ${pick}: ${plays.map(p => { const gg = g.filter(o => o.play === p); return `${p} ${Math.round(100 * gg.filter(o => o.win === 0).length / Math.max(1, gg.length))}%` }).join(' · ')}`)
    return { pct: Math.round(100 * g.reduce((a, o) => a + (o.win === 0 ? 1 : o.win === -1 ? 0.5 : 0), 0) / m), d: g.filter(o => o.win === -1).length, sec: Math.round(g.reduce((a, o) => a + o.sec, 0) / m) }
  }
  console.log(`군대 편성 · ${n}판씩 · 씨앗 ${seed0}~ · 이긴 몫 % (비긴 판은 반)`)
  for (const pick of picks) {
    const f = PICKS[pick] ? formationOf(PICKS[pick]!) : null
    console.log(`  ${PICK_NAME[pick]!.padEnd(10)} ${f === null ? '' : `자리 +${f.pct.join('/')}% · 열림 ${f.open.join(',') || '없음'}`}`)
  }
  console.log(`\n${'상대'.padEnd(10)} ${picks.map(p => PICK_NAME[p]!.padStart(9)).join(' ')}`)
  const avg: number[] = picks.map(() => 0)
  for (const foe of foes) {
    const row = picks.map(p => cell(foe, p))
    row.forEach((c, i) => { avg[i]! += c.pct / foes.length })
    console.log(`${FOE_NAME[foe]!.padEnd(10)} ${row.map(c => `${String(c.pct).padStart(7)}%${c.d ? '*' : ' '}`).join(' ')}   (평균 ${Math.round(row.reduce((a, c) => a + c.sec, 0) / row.length)}초)`)
  }
  console.log(`${'평균'.padEnd(10)} ${avg.map(v => `${String(Math.round(v)).padStart(7)}% `).join(' ')}`)
  console.log(`\n${jobs.length}판 ${Math.round((Date.now() - t0) / 1000)}초 · * 비긴 판 있음`)
}
