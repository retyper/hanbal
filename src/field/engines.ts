/**
 * 투석기 (battle-study/58 §4) — 성을 치는 편에 딸린 장치. LiveSetup.engines 가 없으면 이 파일은 아무것도 안 한다.
 * 스스로 성벽이 닿는 데까지 가서 자리를 잡고(움직이면 다시), 벽·문을 먼저, 그다음 서 있는 부대를 쏜다.
 * 돌이 떨어질 자리는 미리 정해지므로 그사이 비키면 안 맞는다. 적이 달라붙으면 다루는 사람이 줄고, 다 줄면 부서진다.
 * 적 머리의 대응 셋: 투석기를 지킨다(guard) · 떨어질 자리에서 비킨다(dodge) · 문을 열고 나와 친다(sally). 정수 셈만 (A1).
 */
import { P } from '../tune/params.ts'
import { LOSS_IMPACT, type Engine, type FieldMap, type FieldState, type Piece, type Point, type Squad } from './types.ts'
import { clamp, dist2, idiv, stepToward } from './num.ts'
import { addShock, emit } from './hero.ts'

const MILLI = 1000
const cells = (n: number): number => n * P.field.unit
const sq = (n: number): number => n * n
const ticks = (sec: number): number => Math.max(1, Math.round(sec * P.field.hz))
const up = (e: Engine): boolean => e.crew > 0
const liveOn = (s: FieldState, side: 0 | 1): Squad[] => s.squads.filter(q => q.side === side && q.men > 0 && q.flee === 0 && q.sleep <= 0)
const wallMid = (p: Piece): Point => ({ u: idiv((p.u0 + p.u1) * P.field.unit, 2), v: idiv((p.v0 + p.v1) * P.field.unit, 2) })

/** 성을 치는 편에만 놓는다 (수비 쪽 투석기는 아직 없다) */
export function placeEngines(map: FieldMap, n: readonly [number, number]): Engine[] {
  const F = P.field, out: Engine[] = []
  if (!map.fort) return out
  const side = (1 - map.fort.side) as 0 | 1, c = map.camps[side], count = clamp(Math.trunc(n[side]), 0, F.engineMax)
  for (let i = 0; i < count; i++) out.push({ id: i, side, u: cells(c.u - c.face * F.engineCampBackCells), v: cells(c.v) + (2 * i + 1 - count) * cells(F.engineGapCells),
    crew: F.engineCrew * MILLI, set: 0, cool: 0, fired: 0, shot: null })
  return out
}

const inRange = (e: Point, t: Point): boolean => { const d = dist2(e.u, e.v, t.u, t.v); return d <= sq(cells(P.field.engineRangeCells)) && d >= sq(cells(P.field.engineMinCells)) }
/** 서 있는 부대 — 갈 곳이 없거나 거의 다 왔거나 맞붙어 있다 */
const standing = (q: Squad): boolean => q.lock >= 0 || q.goal === null || dist2(q.u, q.v, q.goal.u, q.goal.v) <= sq(P.field.unit)

/** 지금 쏠 자리 — 문이 서 있으면 문 · 아니면 서 있는 부대 (우리 편이 곁이면 안 쏜다) · 그것도 없으면 남은 벽 */
function aimAt(s: FieldState, e: Engine): { at: Point; piece: number } | null {
  const near = (a: Point, b: Point): number => dist2(e.u, e.v, a.u, a.v) - dist2(e.u, e.v, b.u, b.v)
  const walls = s.map.pieces.filter(p => p.owner !== e.side && p.hp > 0 && p.kind !== 'moat' && !p.weak && inRange(e, wallMid(p)))
  const pick = (ps: Piece[]): { at: Point; piece: number } | null => {
    const p = ps.sort((a, b) => near(wallMid(a), wallMid(b)) || a.id - b.id)[0]
    return p ? { at: wallMid(p), piece: p.id } : null
  }
  const gate = pick(walls.filter(p => p.kind === 'gate'))
  if (gate) return gate
  const safe = sq(cells(P.field.engineBlastCells + 1)), ours = liveOn(s, e.side)
  const t = liveOn(s, (1 - e.side) as 0 | 1).filter(q => standing(q) && inRange(e, q) && !ours.some(o => dist2(o.u, o.v, q.u, q.v) <= safe)).sort((a, b) => b.men - a.men || near(a, b) || a.id - b.id)[0]
  return t ? { at: { u: t.u, v: t.v }, piece: -1 } : pick(walls)
}

/** 벽이 아직 안 뚫렸나 (치는 편이 투석기를 기다리는 동안) */
const sealed = (s: FieldState): boolean => !s.map.pieces.some(p => p.kind !== 'moat' && p.hp <= 0)

/** 적 머리의 목표를 투석기 때문에 고친다 — 사람이 쥔 편은 안 건드린다 */
export function engineOrders(s: FieldState): void {
  if (!s.engines) return
  const F = P.field, live = s.engines.filter(up)
  for (const q of s.squads) if (q.sally) delete q.sally
  for (const side of [0, 1] as const) {
    if (s.ai[side] !== 1 || s.breakTick[side] >= 0) continue
    const mine = live.filter(e => e.side === side), theirs = live.filter(e => e.side !== side)
    const free = liveOn(s, side).filter(q => q.manual === 0 && q.lock < 0)
    const foes = liveOn(s, (1 - side) as 0 | 1)
    if (mine.length > 0) {
      const f = side === 0 ? 1 : -1
      // 벽이 뚫릴 때까지 군대가 투석기보다 앞서지 않는다
      if (sealed(s) && s.tick < ticks(F.engineWaitSec)) {
        const line = f > 0 ? Math.min(...mine.map(e => e.u)) + cells(F.engineLeadCells) : Math.max(...mine.map(e => e.u)) - cells(F.engineLeadCells)
        for (const q of free) if (!foes.some(t => dist2(t.u, t.v, q.u, q.v) <= sq(cells(F.engineGuardCells)))) {
          q.target = -1; q.goal = { u: f > 0 ? Math.min(q.goal?.u ?? line, line) : Math.max(q.goal?.u ?? line, line), v: q.homeV }
        }
      }
      guard(mine, free.filter(q => q.grp === 'front'), foes, f)
    }
    for (const e of theirs) if (e.fired > 0) sally(e, free.filter(q => q.grp !== 'bows'), foes, !sealed(s))
    for (const e of theirs) if (e.shot && e.shot.piece < 0) dodge(s, e.shot, free)
  }
}

/** 투석기를 지킨다 — 앞줄 하나가 투석기들 앞에 남고, 다가온 적을 막는다 */
function guard(mine: readonly Engine[], front: Squad[], foes: readonly Squad[], f: number): void {
  const q = front.sort((a, b) => Math.abs(a.homeV - mine[0]!.v) - Math.abs(b.homeV - mine[0]!.v) || a.id - b.id)[0]
  if (!q) return
  const e = { u: idiv(mine.reduce((n, e) => n + e.u, 0), mine.length), v: idiv(mine.reduce((n, e) => n + e.v, 0), mine.length) }
  const t = foes.filter(t => t.grp !== 'bows' && dist2(t.u, t.v, e.u, e.v) <= sq(cells(P.field.engineGuardCells))).sort((a, b) => dist2(a.u, a.v, e.u, e.v) - dist2(b.u, b.v, e.u, e.v) || a.id - b.id)[0]
  q.target = t?.id ?? -1
  q.goal = t ? { u: t.u, v: t.v } : { u: e.u + f * cells(P.field.engineLeadCells), v: e.v }
}

/** 문을 열고 나와 친다 — 곁이 허술하면 기병만 · 벽이 이미 뚫렸으면 앉아서 맞지 않고 앞줄까지 모두 */
function sally(e: Engine, blades: Squad[], foes: readonly Squad[], open: boolean): void {
  const horse = blades.filter(q => q.grp === 'horse')
  const held = foes.filter(t => t.grp !== 'bows' && dist2(t.u, t.v, e.u, e.v) <= sq(cells(P.field.engineGuardCells))).reduce((n, t) => n + t.men, 0)
  if (!open && held * MILLI > horse.reduce((n, q) => n + q.men, 0) * P.field.engineSallyPermille) return
  // 모두 나갈 때 기병은 앞줄을 앞지르지 않는다 (먼저 닿아 따로 깨지지 않게)
  const front = open ? Math.min(...blades.filter(q => q.grp === 'front').map(q => Math.abs(q.u - e.u))) : -1
  for (const q of open ? blades : horse) {
    q.sally = 1; q.target = -1
    q.goal = q.grp === 'horse' && Number.isFinite(front) && Math.abs(q.u - e.u) < front ? { u: q.u, v: q.v } : { u: e.u, v: e.v }
  }
}

/** 떨어질 자리에서 비킨다 — 가까운 옆으로 */
function dodge(s: FieldState, at: Point, free: readonly Squad[]): void {
  const r = cells(P.field.engineBlastCells + 1)
  for (const q of free) {
    if (dist2(q.u, q.v, at.u, at.v) > r * r) continue
    const to = q.v >= at.v ? at.v + r : at.v - r, max = s.map.w * P.field.unit - 1
    q.target = -1; q.goal = { u: q.u, v: clamp(to < 0 || to > max ? 2 * at.v - to : to, 0, max) }
  }
}

/** 걷기·자리 잡기·쏘기 — 피해는 engineStrike 가 떨어진 틱에 싣는다 */
export function engineTick(s: FieldState): void {
  const F = P.field
  for (const e of s.engines ?? []) {
    if (!up(e)) continue
    const gatePiece = s.map.pieces.find(p => p.owner !== e.side && p.kind === 'gate' && p.hp > 0)
    const gate = gatePiece && wallMid(gatePiece)
    // 정문이 사거리에 들어오면 더 다가가지 않고 그 자리에서 사격 준비를 한다.
    const approach = gate !== undefined && dist2(gate.u, gate.v, e.u, e.v) > sq(cells(F.engineRangeCells))
    const aim = approach ? null : aimAt(s, e)
    if (!aim) {
      e.set = 0
      const foes = liveOn(s, (1 - e.side) as 0 | 1)
      // 정문 중심에서 가로로 비켜 서되, 사정거리보다 옆으로 나간 장비는 가까운 사격 줄에 붙인다.
      const lane = cells(Math.min(F.engineStandCells, F.engineRangeCells - 1))
      const goal = gate ? { u: gate.u, v: clamp(e.v, gate.v - lane, gate.v + lane) } : foes.sort((a, b) => dist2(a.u, a.v, e.u, e.v) - dist2(b.u, b.v, e.u, e.v) || a.id - b.id)[0]
      if (goal && (gate ? approach : dist2(goal.u, goal.v, e.u, e.v) > sq(cells(F.engineStandCells)))) {
        const p = stepToward(e.u, e.v, goal.u, goal.v, idiv(F.engineSpeedPermille * F.unit, MILLI * F.hz))
        e.u = p.u; e.v = p.v
      }
      continue
    }
    if (e.set < ticks(F.engineSetSec)) { e.set++; continue }
    if (e.cool > 0) { e.cool--; continue }
    e.shot = { ...aim.at, piece: aim.piece, at: s.tick, land: s.tick + ticks(F.engineWarnSec) }
    e.cool = ticks(F.engineReloadSec); e.fired++
  }
}

/** 떨어진 돌과 투석기에 달라붙은 적 (sim.ts fight · 벽 피해는 뒤이은 hitPieces 가 깎는다) */
export function engineStrike(s: FieldState, dmg: number[], hits: number[][], perTickDen: number): void {
  const F = P.field
  for (const e of s.engines ?? []) {
    const shot = e.shot
    if (shot && s.tick >= shot.land) {
      e.shot = null
      const p = s.map.pieces.find(p => p.id === shot.piece)
      if (p && p.hp > 0) {
        const permille = p.kind === 'gate' ? F.engineGatePermille : F.engineWallPermille
        p.rem = (p.rem ?? 0) + Math.max(1, idiv((p.maxHp ?? p.hp) * permille, MILLI)) * perTickDen
      } else for (const q of s.squads) {
        if (q.men <= 0 || q.side === e.side || dist2(q.u, q.v, shot.u, shot.v) > sq(cells(F.engineBlastCells))) continue
        const lost = Math.min(F.engineHitMen * MILLI, idiv(q.hp * F.engineHitPermille, MILLI))
        dmg[q.id] = dmg[q.id]! + lost * perTickDen
        hits[q.id]!.push(-1 - e.side, LOSS_IMPACT, lost * perTickDen)
        addShock(s, q, F.engineShock, 'arrows')
      }
      emit(s, { kind: 'stone', side: e.side, id: e.id, u: shot.u, v: shot.v, n: p ? 0 : 1 })
    }
    if (!up(e)) continue
    // 불화살병 — 멀리서 다루는 사람을 쓰러뜨린다 (자리는 안 흔들린다 · sim.ts burnTarget)
    const fire = s.squads.reduce((n, q) => n + (q.side !== e.side && q.burn?.engine === e.id ? idiv(q.men * F.firebowEnginePermille, MILLI) : 0), 0)
    if (fire > 0) {
      e.crew = Math.max(0, e.crew - Math.max(1, idiv(fire * F.engineCrewLossPermille, F.hz)))
      if (e.crew === 0) { emit(s, { kind: 'stone', side: e.side, id: e.id, u: e.u, v: e.v, n: 2 }); continue }
    }
    const r2 = sq(cells(F.engineTouchCells))
    const men = s.squads.reduce((n, q) => n + (q.side !== e.side && q.grp !== 'bows' && q.men > 0 && q.flee === 0 && dist2(q.u, q.v, e.u, e.v) <= r2 ? q.men : 0), 0)
      + s.heroes.reduce((n, h) => n + (h.side !== e.side && h.stun === 0 && dist2(h.u, h.v, e.u, e.v) <= r2 ? F.engineHeroMen : 0), 0)
    if (men === 0) continue
    e.crew = Math.max(0, e.crew - Math.max(1, idiv(men * F.engineCrewLossPermille, F.hz)))
    e.set = 0
    if (e.crew === 0) emit(s, { kind: 'stone', side: e.side, id: e.id, u: e.u, v: e.v, n: 2 })
  }
}
