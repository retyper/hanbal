/**
 * 함정 — 지키는 고을이 성벽 밖에 미리 놓은 한 번 쓰는 방비 (형 12-14 「목책이후에 더 소모성으로 방어 강화할거 … 함정이라던가」).
 * 함정 구덩이: 처음 밟은 적 대가 사람을 잃고 빠져나올 때까지 선다 · 한 번이면 끝.
 * 마름쇠: 그 위를 지나는 적이 느려지고 다친다(말이 더) · 정한 사람 수를 다치게 하면 없어진다.
 * 안 밟힌 것은 싸움 뒤에도 남는다 (realm/traps.ts 가 센다). 정수 셈만 (A1).
 */
import { P } from '../tune/params.ts'
import { LOSS_IMPACT, G_HIGH, G_PLAIN, type FieldMap, type FieldState, type Squad, type Trap, type TrapKind } from './types.ts'
import { dist2, idiv } from './num.ts'
import { addShock, emit } from './hero.ts'

const MILLI = 1000
const sq = (n: number): number => n * n
export type TrapStock = Readonly<Partial<Record<TrapKind, number>>>

/** 성벽(해자) 바깥, 적 부대가 실제로 지나오는 폭에 고르게 놓는다 — 마름쇠가 성벽 쪽, 구덩이가 그 바깥 */
export function layTraps(map: FieldMap, defender: 0 | 1, stock: TrapStock): void {
  if (!map.fort || map.fort.side !== defender) return
  const F = P.field, unit = F.unit, camp = map.camps[defender]
  const edge = map.fort.moat === null ? map.fort.wall : camp.face > 0 ? map.fort.moat + F.moatWidthCells : map.fort.moat
  const traps: Trap[] = []
  for (const kind of ['caltrop', 'pit'] as const) {
    const n = Math.max(0, Math.min(F.trapSetMax, Math.trunc(stock[kind] ?? 0)))
    const out = kind === 'caltrop' ? F.caltropOutCells : F.pitOutCells
    for (let i = 0; i < n; i++) {
      const v = Math.max(2, Math.min(map.w - 3, camp.v + idiv(camp.spread * F.trapSpreadPermille * (2 * i + 1 - n), 2 * n * MILLI)))
      // 물·벽 위면 바깥으로 더 나가 마른 땅을 찾는다
      for (let d = out; d < out + F.trapSearchCells; d++) {
        const u = edge + camp.face * d
        if (u < 0 || u >= map.u) break
        const g = map.cells[u * map.w + v]
        if (g !== G_PLAIN && g !== G_HIGH) continue
        traps.push({ id: traps.length, kind, owner: defender, u: u * unit + idiv(unit, 2), v: v * unit + idiv(unit, 2), left: kind === 'pit' ? 1 : F.caltropMen * MILLI })
        break
      }
    }
  }
  if (traps.length > 0) map.traps = traps
}

const reachOf = (t: Trap): number => (t.kind === 'pit' ? P.field.pitCells : P.field.caltropCells) * P.field.unit

/** 이 대가 밟고 선 마름쇠가 있나 — 걸음이 느려진다 */
export function onCaltrops(s: FieldState, q: Squad): boolean {
  return (s.map.traps ?? []).some(t => t.kind === 'caltrop' && t.left > 0 && t.owner !== q.side && dist2(q.u, q.v, t.u, t.v) <= sq(reachOf(t)))
}

/** 밟은 함정의 피해를 이 틱의 피해(dmg)와 친 쪽 장부(hits)에 싣는다 — perTickDen 은 한 틱 나눗수 (sim.ts kit) */
export function trapStrike(s: FieldState, dmg: number[], hits: number[][], perTickDen: number): void {
  const F = P.field
  for (const t of s.map.traps ?? []) {
    if (t.left <= 0) continue
    const on = s.squads.filter(q => q.side !== t.owner && q.men > 0 && q.sleep <= 0 && dist2(q.u, q.v, t.u, t.v) <= sq(reachOf(t)))
    if (on.length === 0) continue
    if (t.kind === 'pit') {
      // 가장 가까운 대 하나가 빠진다 (거리 → 대 번호)
      const q = on.reduce((a, b) => dist2(b.u, b.v, t.u, t.v) < dist2(a.u, a.v, t.u, t.v) ? b : a)
      const lost = Math.min(F.pitMen * MILLI, idiv(q.hp * F.pitPermille, MILLI))
      t.left = 0; t.at = s.tick
      dmg[q.id] = dmg[q.id]! + lost * perTickDen
      hits[q.id]!.push(-1 - t.owner, LOSS_IMPACT, lost * perTickDen)
      q.snag = F.pitHoldSec * F.hz
      q.ran = 0
      addShock(s, q, F.pitShock, 'melee')
      emit(s, { kind: 'trap', side: q.side, id: t.id, u: t.u, v: t.v, n: idiv(lost, MILLI) })
      continue
    }
    for (const q of on) {
      const bite = Math.min(t.left, idiv(idiv(q.hp * F.caltropPermillePerSec, MILLI) * (q.grp === 'horse' ? F.caltropHorseMul : 1), F.hz))
      if (bite <= 0) continue
      t.left -= bite
      dmg[q.id] = dmg[q.id]! + bite * perTickDen
      hits[q.id]!.push(-1 - t.owner, LOSS_IMPACT, bite * perTickDen)
      if (t.at === undefined) { t.at = s.tick; emit(s, { kind: 'trap', side: q.side, id: t.id, u: t.u, v: t.v, n: 0 }) }
    }
  }
}

/** 싸움 뒤 남은 함정 — 구덩이는 안 밟힌 수 · 마름쇠는 반 넘게 남은 자리 수 */
export function trapsLeft(s: FieldState): Record<TrapKind, number> {
  const out: Record<TrapKind, number> = { pit: 0, caltrop: 0 }
  for (const t of s.map.traps ?? []) if (t.kind === 'pit' ? t.left > 0 : t.left * 2 >= P.field.caltropMen * MILLI) out[t.kind]++
  return out
}
