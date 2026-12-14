/**
 * 고을의 터마다 어느 길로 들어가야 이기나 (docs/realm/battle-study/57 합격선: 한 길이 이긴 몫의 60% 아래).
 *   node --experimental-strip-types --no-warnings tools/field-site-sim.ts [터마다 판 수 200] [목책|해자|토성] [들|산|물가]
 * 치는 편은 길을 정해 둔 봇, 지키는 편은 게임의 적 머리 1000명. 치는 편 머릿수는 판마다 1000~1500명.
 * 정문·샛길 = 전 부대가 그 길로 · 나눠 = 기병만 샛길로 · 언덕 = 나눠에 더해 활을 벽 앞 언덕(없으면 문 앞)에 세운다
 */
import { fieldMapForSite } from '../src/field/map.ts'
import { createField, members, stepField } from '../src/field/sim.ts'
import { OP_MOVE, OP_SWEEP, type FieldInput, type LiveSetup, type LiveSide } from '../src/field/types.ts'
import { P } from '../src/tune/params.ts'
import type { RNode, Tag } from '../src/realm/types.ts'

const U = P.field.unit, HZ = P.field.hz, N = Number(process.argv[2] ?? 200)
const built: Tag[] = process.argv[3] === '해자' ? ['palisade', 'moat'] : process.argv[3] === '토성' ? ['earthwall'] : ['palisade']
const SITES: Record<string, Pick<RNode, 'kind' | 'tags'>> = { 들: { kind: 'village', tags: [] }, 산: { kind: 'fort', tags: [] }, 물가: { kind: 'port', tags: [] } }
const side = (men: number, player: boolean): LiveSide => {
  const front = Math.round(men / 2), bow = Math.round(men / 4), horse = men - front - bow
  return { men: { front, bows: bow, horse }, kinds: { spear: front, bow, horse }, F: 0, form: 0, morale: 700, hero: { id: player ? 'a' : 'b', mu: 50 }, player, seen: true }
}

for (const [name, node] of Object.entries(SITES)) {
  if (process.argv[4] && process.argv[4] !== name) continue
  const routes = name === '산' ? ['정문', '뒷길', '나눠', '언덕'] : ['정문', '샛길 하나', '샛길 둘', '나눠', '언덕']
  const tally = routes.map(() => ({ n: 0, win: 0, lost: 0, sec: 0 }))
  for (let seed = 0; seed < N; seed++) {
    const r = seed % routes.length, route = routes[r]!, men = 1000 + 500 * Math.floor(seed / routes.length) / Math.max(1, Math.floor(N / routes.length) - 1)
    const map = fieldMapForSite({ id: `sim-${Math.floor(seed / routes.length) % 2}`, ...node, tags: [...node.tags, ...built] }, undefined, 1)!
    const f = map.fort!, gate = map.pieces.find(p => p.kind === 'gate')!, gv = (gate.v0 + gate.v1) / 2
    const s = createField({ v: 1, key: 'site', seed, map, sides: [side(Math.round(men), true), side(1000, false)], night: false, mvp: true } as LiveSetup)
    // 터가 위아래로 뒤집힌 고을에서도 같은 샛길을 같은 이름으로 부른다: 하나 = 언덕/갯벌 쪽
    const mark = map.hills?.[0]?.lobes[0]?.v ?? map.w, mid = (p: readonly [number, number]): number => (p[0] + p[1]) / 2
    const passes = [...f.sidePasses!].sort((a, b) => Math.abs(mid(a) - mark) - Math.abs(mid(b) - mark))
    if (name === '물가') passes.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))
    const near = passes[0]!, far = passes[passes.length - 1]!, stage: Record<number, number> = {}
    while (s.end === null && s.tick < 200 * HZ) {
      const inputs: FieldInput[] = []
      if (s.tick % HZ === 0) for (const g of [0, 1, 2, 4] as const) {
        const qs = members(s, 0, g).filter(q => q.men > 0 && q.flee === 0)
        if (!qs.length) continue
        const u = qs.reduce((n, q) => n + q.u, 0) / qs.length / U, v = qs.reduce((n, q) => n + q.v, 0) / qs.length / U
        const split = (route === '나눠' || route === '언덕') && (g === 2 || g === 4)
        const lane = route === '샛길 둘' ? mid(far) : route === '샛길 하나' || route === '뒷길' ? mid(near) : split ? mid(g === 2 ? near : far) : gv
        const go = (op: number, x: number, y: number): void => { inputs.push({ tick: s.tick, g, op, u: Math.round(x * U), v: Math.round(y * U) } as FieldInput) }
        const at = stage[g] ?? 0
        if (route === '언덕' && g === 1) {
          const h = map.hills?.[0]?.lobes[0]
          if (at === 0) { go(OP_MOVE, h ? h.u + 3 : f.wall - 14, h ? h.v : gv); stage[g] = 1 }
        } else if (at === 0) { go(OP_MOVE, f.wall - 16, lane); stage[g] = 1 }
        else if (at === 1 && (u > f.wall - 20 && Math.abs(v - lane) < 8 || s.tick > 45 * HZ)) { go(OP_SWEEP, f.wall + 6, lane); stage[g] = 2 }
        else if (at === 2 && u > f.wall + 2) { go(OP_SWEEP, map.defense!.u, map.defense!.v); stage[g] = 3 }
      }
      stepField(s, inputs)
    }
    const t = tally[r]!
    t.n++; t.win += s.winner === 0 ? 1 : 0; t.lost += s.stats.lost[0]; t.sec += s.tick / HZ
  }
  const wins = tally.reduce((n, t) => n + t.win, 0)
  console.log(`${name} (${built.join('+')}) 이긴 판 ${wins}/${N} | ` + routes.map((r, i) => {
    const t = tally[i]!
    return `${r} ${t.win}/${t.n} 몫 ${Math.round(100 * t.win / Math.max(1, wins))}% 잃음 ${Math.round(t.lost / t.n)} ${Math.round(t.sec / t.n)}초`
  }).join(' | '))
}
