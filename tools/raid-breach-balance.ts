// 83-BREACH 목책 돌파 큰 판 — 봇으로 끝까지 돌려 이김·끝난 초·최저 체력과 진척(바깥 줄 · 본진 · 성주 · 불가사리)을 잰다.
// 판 규칙은 raid-main 의 runOpts(스테이지 판) 그대로 + breachRules. 상점 0 / 가득을 견준다.
//   node --experimental-strip-types tools/raid-breach-balance.ts [kits] [seeds] [shops]
//   예: node --experimental-strip-types tools/raid-breach-balance.ts axe,bow,dagger,sword 7,11,23 0,1
// OUTJSON=경로 를 주면 줄마다의 기록을 JSON 으로도 쓴다 (tools/out/ 아래에).
import { HAEBI_SHOP } from '../src/tune/params.ts'
import { createHaebi, choose, stepHaebi, runDuration, maxLevel, BREACH_RULES, KIT_RULES, THORN_RULES, CHEST_RULES, MAP_RULES, SOLID_RULES, ANCHOR_RULES, PHANTOM_RULES, BUFF_RULES, BREAK_RULES, BUILD_RULES, BUILD2_RULES, CAP_RULES, BOSSCHEST_RULES, BUILDUP_RULES, AWAKECAP_RULES, BOSSDUEL_RULES, BOSSHIT_RULES, WALL_RULES, PACE_RULES, GAP_RULES, FIRM_RULES, FENCE5_RULES, TOTEM_RULES, type Bonus, type HaebiOpts, type HaebiRun, type Kit } from '../src/raid/haebi.ts'
import { botChoice, botInput } from '../src/raid/haebi-replay.ts'
import { lineOpen, type Palisade } from '../src/raid/palisade.ts'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

/** raid-main runOpts 의 스테이지 판 (목책) + 83-BREACH */
export function breachOpts(bonus: Partial<Bonus>, breach = true): HaebiOpts {
  return { stage: 'palisade', shortRun: true, bonus, permanentAwake: false, appearanceAwake: true, simRules: '57-BULGASARI', mastery: false, kitRules: KIT_RULES, thornRules: THORN_RULES,
    chestRules: CHEST_RULES, mapRules: MAP_RULES, blockRules: SOLID_RULES, anchorRules: ANCHOR_RULES, phantomRules: PHANTOM_RULES, buffRules: BUFF_RULES, breakRules: BREAK_RULES, buildRules: BUILD_RULES, build2Rules: BUILD2_RULES,
    capRules: CAP_RULES, bossChestRules: BOSSCHEST_RULES, buildUpRules: BUILDUP_RULES, awakeCapRules: AWAKECAP_RULES, bossDuelRules: BOSSDUEL_RULES, bossHitRules: BOSSHIT_RULES, wallRules: WALL_RULES, paceRules: PACE_RULES,
    gapRules: GAP_RULES, firmRules: FIRM_RULES, fenceRules: FENCE5_RULES, autoRebuild: true, smoothGiantSteps: true, ...(breach ? { breachRules: BREACH_RULES, ...(process.env['TOTEM'] !== 'off' ? { totemRules: TOTEM_RULES } : {}) } : {}), ...(process.env['HARD'] ? { hard: true as const } : {}) }
}
export const shopBonus = (share: number) => Object.fromEntries(Object.entries(HAEBI_SHOP).filter(([k]) => k !== 'growth').map(([k, v]) => [k, Math.round((v as { max: number }).max * share)])) as Bonus

export interface BreachRow { kit: Kit; seed: number; shop: number; won: boolean; state: HaebiRun['state']; time: number; minHp: number; maxHp: number; level: number; outer: number | null; main: number | null; mid: number | null; midDown: number | null; giant: number | null; forced: boolean; tentsDown: number; maxAt: number | null }
/** 한 판 — react 는 봇이 붉은 예고를 알아채는 초 */
export function breachRun(kit: Kit, seed: number, shop: number, react = .5, step = 1 / 60): BreachRow {
  const s = createHaebi(seed, 'stage', kit, breachOpts(shopBonus(shop))), cap = runDuration(s) + 30
  const lines: Palisade[] = []
  for (let L: Palisade | undefined = s.palisade; L; L = L.next) lines.push(L)
  let low = s.hp, outer: number | null = null, main: number | null = null, mid: number | null = null, midDown: number | null = null, giant: number | null = null, maxAt: number | null = null
  while (s.state === 'playing' && s.t < cap) {
    if (s.offers.length) choose(s, botChoice(s, 'storm'))
    else stepHaebi(s, botInput(s, react), step)
    low = Math.min(low, s.hp)
    if (maxAt === null && s.level >= maxLevel(s)) maxAt = s.t // 레벨이 끝까지 찬 초 (12-09 형 「레벨업이 너무 빨라」)
    if (outer === null && lines[1] && lineOpen(lines[1])) outer = s.t
    if (main === null && lines[0] && lineOpen(lines[0])) main = s.t
    if (mid === null && s.giantFlow?.midSpawned) mid = s.t
    if (midDown === null && s.giantFlow?.midDefeated) midDown = s.t
    if (giant === null && s.giantFlow?.finalSpawned) giant = s.t
  }
  return { kit, seed, shop, won: s.state === 'won', state: s.state, time: s.t, minHp: low, maxHp: s.maxHp, level: s.level, outer, main, mid, midDown, giant, forced: !!s.breach?.forced, tentsDown: s.breach?.tents.filter(t => t.burntAt !== undefined).length ?? 0, maxAt }
}
const clock = (t: number | null) => t === null ? '-' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
function main() {
  const kits = (process.argv[2] ?? 'axe,bow,dagger,sword').split(',') as Kit[], seeds = (process.argv[3] ?? '7,11,23').split(',').map(Number), shops = (process.argv[4] ?? '0,1').split(',').map(Number)
  const rows: BreachRow[] = []
  for (const shop of shops) {
    console.log(`\n상점 ${shop === 0 ? '0' : shop === 1 ? '가득' : shop}`)
    console.log('무기   씨앗 결과 끝      최저체력  레벨 바깥줄 본진  성주  성주쓰러짐 불가사리 막사 레벨끝 늦은문')
    for (const kit of kits) for (const seed of seeds) {
      const r = breachRun(kit, seed, shop); rows.push(r)
      console.log(`${kit.padEnd(6)} ${String(seed).padStart(4)} ${r.won ? '승 ' : r.state === 'lost' ? '패 ' : '미완'} ${clock(r.time).padStart(6)} ${String(Math.round(r.minHp)).padStart(5)}/${Math.round(r.maxHp)} ${String(r.level).padStart(4)} ${clock(r.outer).padStart(6)} ${clock(r.main).padStart(5)} ${clock(r.mid).padStart(5)} ${clock(r.midDown).padStart(9)} ${clock(r.giant).padStart(8)} ${String(r.tentsDown).padStart(4)} ${clock(r.maxAt).padStart(6)} ${r.forced ? '예' : ''}`)
    }
    const mine = rows.filter(r => r.shop === shop), wins = mine.filter(r => r.won)
    const mean = (v: number[]) => v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN
    console.log(`→ 이김 ${wins.length}/${mine.length} (${Math.round(100 * wins.length / mine.length)}%) · 이긴 판 평균 ${clock(mean(wins.map(r => r.time)))} · 이긴 판 최저 체력 평균 ${Math.round(mean(wins.map(r => r.minHp / r.maxHp * 100)))}% · 전체 최저 ${Math.round(Math.min(...mine.map(r => r.minHp)))}`)
  }
  if (process.env['OUTJSON']) writeFileSync(process.env['OUTJSON'], JSON.stringify(rows, null, 1))
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
