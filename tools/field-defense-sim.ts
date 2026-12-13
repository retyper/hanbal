/**
 * 거점 방어전에서 우리 부대를 어떻게 두면 얼마나 이기나 (형 12-14 「수성전이었는데 진짜 질 뻔했음」).
 *   node --experimental-strip-types --no-warnings tools/field-defense-sim.ts [판 수 20]
 * 가만히 = 명령 없음 · 진형만 = 12초마다 진형 카드 · 이동만 = 12초마다 무리마다 제자리 곁으로 이동 명령 · 어택 땅 = 12초마다 무리마다 적 진영 쪽으로 공격하며 이동
 */
import { createField, stepField } from '../src/field/sim.ts'
import { riverMap } from '../src/field/map.ts'
import { OP_FORMATION, OP_MOVE, OP_SWEEP, type FieldInput, type LiveSetup, type LiveSide } from '../src/field/types.ts'
import { members } from '../src/field/sim.ts'
import { P } from '../src/tune/params.ts'
const N = Number(process.argv[2] ?? 20)
const side = (f: number, b: number, h: number, player: boolean): LiveSide => ({ men: { front: f, bows: b, horse: h }, kinds: { spear: f, bow: b, horse: h }, F: 0, form: 0, morale: 700, hero: { id: player ? 'a' : 'b', mu: 50 }, player, seen: true }) as LiveSide
for (const foe of [.6, .8, 1]) for (const bot of ['가만히', '진형만', '이동만', '어택 땅'] as const) {
  let win = 0, capture = 0, lost = 0, sec = 0, peak = 0
  for (let seed = 1; seed <= N; seed++) {
    const setup = { v: 1, key: 'defense', seed, map: riverMap(0), sides: [side(644, 434, 86, true), side(Math.round(580 * foe), Math.round(290 * foe), Math.round(290 * foe), false)], night: false, mvp: true } as LiveSetup
    const s = createField(setup)
    while (s.end === null && s.tick < 300 * P.field.hz) {
      const inputs: FieldInput[] = []
      if (bot === '진형만' && s.tick % (12 * P.field.hz) === 1) inputs.push({ tick: s.tick, g: 0, op: OP_FORMATION, u: (s.tick / (12 * P.field.hz) | 0) % 3, v: 0 } as FieldInput)
      if ((bot === '이동만' || bot === '어택 땅') && s.tick % (12 * P.field.hz) === 1) for (const g of [0, 1, 2, 4] as const) {
        const q = members(s, 0, g).filter(x => x.men > 0 && x.flee === 0); if (!q.length) continue
        const u = Math.round(q.reduce((a, x) => a + x.u, 0) / q.length), v = Math.round(q.reduce((a, x) => a + x.v, 0) / q.length)
        inputs.push({ tick: s.tick, g, op: bot === '이동만' ? OP_MOVE : OP_SWEEP, u: bot === '이동만' ? u : Math.min(s.map.u * P.field.unit, u + 30 * P.field.unit), v } as FieldInput)
      }
      stepField(s, inputs); peak = Math.max(peak, s.capture ?? 0)
    }
    win += s.winner === 0 ? 1 : 0; capture += s.end === 'capture' ? 1 : 0; lost += s.stats.lost[0]; sec += s.tick / P.field.hz
  }
  console.log(`적 ${Math.round(1160 * foe)}명 · ${bot}: 이김 ${win}/${N} · 거점 뺏김 ${capture} · 잃은 병사 ${Math.round(lost / N)} · ${Math.round(sec / N)}초`)
}
