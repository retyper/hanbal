// 82-HARD 「험」 값 재기 (12-08) — 상점 0 / 가득 × 험 끔 / 켬 × 스테이지 × 무기 × 씨앗. 봇(botInput REACT .5 · storm 고름)으로 끝까지.
// 잰 것: 이김 % · 첫 5분 가장 낮은 체력 % · 판 전체 가장 낮은 체력 % · 끝난 초.
// 합격선(meta-progression-survivors-20261207 · 33-decisions): 상점 가득 + 험이 「상점 가득 + 보통」보다 확실히 어렵고(5분 최저 체력 90% 아래), 상점 0 + 보통보다는 쉽지 않을 것.
//   node --experimental-strip-types tools/raid-hard-balance.ts            (환경 STAGES=forest,ford,palisade KITS=axe,bow,dagger,sword SEEDS=7,11,13 OUT=tools/out/raid-hard.jsonl)
//   AGG=tools/out/raid-hard.jsonl 이면 모아 표만
import { createHaebi, choose, stepHaebi, runDuration, NO_BONUS, THORN_RULES, type Kit, type StageId, type Bonus } from '../src/raid/haebi.ts'
import { botChoice, botInput } from '../src/raid/haebi-replay.ts'
import { SHOP, shopMax } from '../src/raid/meta.ts'
import { stageToolOpts } from './raid-stage-balance.ts'
import { appendFileSync, readFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

type Stg = Exclude<StageId, 'trial'>
const REACT = .5
const full = (): Bonus => { const b = { ...NO_BONUS }; for (const { key } of SHOP) b[key] = shopMax(key); return b }

export function hardRun(stage: Stg, kit: Kit, seed: number, shop: 'none' | 'full', hard: boolean) {
  const opts = stageToolOpts(stage, shop === 'full' ? full() : { ...NO_BONUS }, undefined, false, true, true, true, true, true, true, true, true, true, true, true) as Record<string, unknown>
  Object.assign(opts, { bossHitRules: '72-BOSSHIT', shortRun: true, thornRules: THORN_RULES, ...(hard ? { hard: true } : {}) })
  const s = createHaebi(seed, 'stage', kit, opts), duration = runDuration(s)
  let guard = 0, min5 = 1, minAll = 1
  while (s.state === 'playing' && s.t <= duration + 30 && guard++ < 400000) {
    if (s.offers.length) choose(s, botChoice(s, 'storm'))
    else stepHaebi(s, botInput(s, REACT), 1 / 60)
    const f = Math.max(0, s.hp / s.maxHp)
    if (f < minAll) minAll = f
    if (s.t <= 300 && f < min5) min5 = f
  }
  return { stage, kit, seed, shop, hard, won: s.state === 'won', seconds: Math.round(s.t), min5: Math.round(min5 * 100), minAll: Math.round(minAll * 100) }
}

type Row = ReturnType<typeof hardRun>
function table(rows: Row[]) {
  const key = (r: Row) => `${r.stage} · 상점 ${r.shop === 'full' ? '가득' : '0'} · ${r.hard ? '험' : '보통'}`
  const groups = new Map<string, Row[]>()
  for (const r of rows) groups.set(key(r), [...groups.get(key(r)) ?? [], r])
  const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)
  console.log('| 칸 | 판 | 이김 | 5분 최저 체력(평균) | 판 최저 체력(평균) | 진 판 끝난 초(평균) |\n|---|---|---|---|---|---|')
  for (const [k, g] of [...groups].sort()) {
    const lost = g.filter(r => !r.won)
    console.log(`| ${k} | ${g.length} | ${Math.round(100 * g.filter(r => r.won).length / g.length)}% | ${avg(g.map(r => r.min5))}% | ${avg(g.map(r => r.minAll))}% | ${lost.length ? avg(lost.map(r => r.seconds)) : '-'} |`)
  }
}

if (process.argv[1]?.endsWith('raid-hard-balance.ts')) {
  const env = process.env
  if (env['AGG']) table(readFileSync(env['AGG'], 'utf8').trim().split('\n').map(l => JSON.parse(l) as Row))
  else {
    const out = env['OUT'] ?? 'tools/out/raid-hard.jsonl'; mkdirSync(dirname(out), { recursive: true })
    const stages = (env['STAGES'] ?? 'forest,ford,palisade').split(',') as Stg[], kits = (env['KITS'] ?? 'axe,bow,dagger,sword').split(',') as Kit[]
    const seeds = (env['SEEDS'] ?? '7,11,13').split(',').map(Number), shops = (env['SHOPS'] ?? 'none,full').split(',') as Array<'none' | 'full'>, hards = (env['HARDS'] ?? '0,1').split(',').map(x => x === '1')
    const rows: Row[] = []
    for (const stage of stages) for (const shop of shops) for (const hard of hards) for (const kit of kits) for (const seed of seeds) {
      const r = hardRun(stage, kit, seed, shop, hard); rows.push(r); appendFileSync(out, JSON.stringify(r) + '\n')
      console.error(JSON.stringify(r))
    }
    table(rows)
  }
}
