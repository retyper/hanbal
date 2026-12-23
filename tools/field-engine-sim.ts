/**
 * 투석기 합격선 재기 (58 §4) — node --experimental-strip-types --no-warnings tools/field-engine-sim.ts [판 수 60] [땅 stake] [적 배 천분율 1000] [작전 0~6 · 없으면 모두]
 * 우리(0)가 성을 친다: 투석기 없이 / 투석기만 앞세우고 안 지킴 / 앞줄이 곁을 지킴. 그다음 우리가 성을 지킨다(적이 투석기 둘): 안에서 버팀 / 기병이 나가 침.
 */
import { LAB_DEFAULT, labSetup, type LabConfig, type LabMap } from '../src/field/scenario.ts'
import { createField, stepField } from '../src/field/sim.ts'
import { OP_BREACH, OP_MOVE, OP_SWEEP, type FieldInput } from '../src/field/types.ts'
import { P } from '../src/tune/params.ts'

const N = Number(process.argv[2] ?? 60), ground = process.argv[3] ?? 'stake', foe = Number(process.argv[4] ?? 1000)
/** 문이 뚫린 뒤에도 이 초까지는 돌만 던지며 기다렸다가 들어간다 */
const waitSec = Number(process.env['WAIT'] ?? 0)
for (const kv of (process.env['SET'] ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (P.field as unknown as Record<string, number>)[k!] = Number(v) }
const U = P.field.unit, HZ = P.field.hz
type Play = '없이' | '방치' | '지킴' | '버팀' | '나가침'
function run(play: Play, seed: number, engines: number) {
  const def = play === '버팀' || play === '나가침'
  const cfg: LabConfig = { ...LAB_DEFAULT, map: (ground + (def ? 'Def' : '')) as LabMap, foe, spread: 100, seed, engines: def ? [0, engines] : [engines, 0] }
  const s = createField(labSetup(cfg, seed)), fort = s.map.fort!, camp = s.map.defense!, mid = s.map.w / 2
  let broke = -1, lostEngine = -1, stage = 0, since = 0
  while (s.end === null) {
    const inp: FieldInput[] = [], go = (g: FieldInput['g'], op: number, u: number, v: number): void => { inp.push({ tick: s.tick, g, op, u: Math.round(u * U), v: Math.round(v * U) }) }
    if (s.tick % HZ === 0 && !def) {
      const open = s.map.pieces.some(p => p.kind === 'gate' && p.hp <= 0), alive = s.engines?.some(e => e.crew > 0) ?? false
      if (stage === 0) { stage = 1; const u = play === '지킴' ? fort.wall - Number(process.env['BACK'] ?? 34) : fort.wall - (play === '방치' ? 45 : 18); for (const g of [0, 1, 2, 4] as const) go(g, OP_MOVE, u - (g === 1 ? 5 : 0), mid + (g === 2 ? -9 : g === 4 ? 9 : 0)) }
      if (stage === 1 && (open && (!alive || s.tick >= waitSec * HZ) || !alive && s.tick > (play === '없이' ? 25 : 40) * HZ || s.tick > Math.max(75, waitSec) * HZ)) { stage = 2; since = s.tick; if (open) for (const g of [0, 1, 2, 4] as const) go(g, OP_MOVE, fort.wall - (g === 1 ? 11 : 6), mid + (g === 2 ? -3 : g === 4 ? 3 : 0)); else { const p = s.map.pieces.find(p => p.kind === 'gate')!; for (const g of [0, 2, 4] as const) inp.push({ tick: s.tick, g, op: OP_BREACH, u: p.id, v: 0 }); go(1, OP_MOVE, fort.wall - 11, mid) } }
      if (stage === 2 && open && (play === '없이' || s.tick >= since + 8 * HZ)) { stage = 3; for (const g of [0, 1, 2, 4] as const) go(g, OP_SWEEP, camp.u, camp.v) }
    }
    if (play === '나가침' && s.tick % HZ === 0) {
      const e = s.engines?.find(e => e.crew > 0)
      if (e && e.fired > 0 && s.tick % (3 * HZ) === 0) { stage = 1; for (const g of [0, 2, 4] as const) go(g, OP_SWEEP, e.u / U, e.v / U) }
      else if (!e && stage === 1) { stage = 2; for (const g of [0, 2, 4] as const) go(g, OP_SWEEP, camp.u + 4, camp.v) }
    }
    if (process.env['TRACE'] && s.tick % (5 * HZ) === 0) console.log(s.tick / HZ, stage, '사기', [0, 1].map(k => Math.round(s.squads.filter(q => q.side === k && q.men > 0).reduce((n, q) => n + q.morale, 0) / 12)), s.engines?.map(e => `c${Math.ceil(e.crew / 1000)} f${e.fired}`).join(' '), s.squads.filter(q => q.men > 0).map(q => `${q.side}${q.grp[0]}${q.men}@${Math.round(q.u / U)},${Math.round(q.v / U)}${q.flee ? 'x' : ''}`).join(' '))
    stepField(s, inp)
    if (broke < 0 && s.map.pieces.some(p => p.kind === 'gate' && p.hp <= 0)) broke = s.tick / HZ
    if (lostEngine < 0 && s.engines && s.engines.every(e => e.crew <= 0)) lostEngine = s.tick / HZ
  }
  return { win: s.winner === 0, sec: s.tick / HZ, broke, lostEngine, lost: s.stats.lost[0], end: s.end }
}
const only = process.argv[5]
for (const [play, engines] of ([['없이', 0], ['방치', 2], ['지킴', 1], ['지킴', 2], ['버팀', 0], ['버팀', 2], ['나가침', 2]] as const).filter((_, i) => only === undefined || i === Number(only))) {
  const rs = Array.from({ length: N }, (_, i) => run(play, i + 1, engines)), avg = (xs: number[]): number => Math.round(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length))
  const ends: Record<string, number> = {}; for (const r of rs) ends[r.end!] = (ends[r.end!] ?? 0) + 1
  console.log(`${play} 투석기${engines} | 이김 ${Math.round(100 * rs.filter(r => r.win).length / N)}% | ${avg(rs.map(r => r.sec))}초 | 문 뚫림 ${rs.filter(r => r.broke >= 0).length}판 ${avg(rs.filter(r => r.broke >= 0).map(r => r.broke))}초 | 투석기 다 잃음 ${rs.filter(r => r.lostEngine >= 0).length}판 ${avg(rs.filter(r => r.lostEngine >= 0).map(r => r.lostEngine))}초 | 우리 잃음 ${avg(rs.map(r => r.lost))} | ${JSON.stringify(ends)}`)
}
