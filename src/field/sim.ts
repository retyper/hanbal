/**
 * 전장 sim — 정수 격자 · 고정 걸음 (docs/realm/battle-study/40-cards.md F1a · F1b · F2b · F2c-1)
 *
 * 한 틱의 차례: 입력 받기 → 임시 AI 재목표 → 맞붙기(피해·사기) → 걷기 → 끝 판정.
 * 난수는 roll(seed, tick, 이름) 만. DOM·시계·삼각함수 없음 (tests/field/purity.test.ts 가 글자로 센다).
 *
 * 전투 수학 — src/realm/tactics.ts 의 방향을 옮긴 복제다 (원본: fightRounds :728~ · frontQ :287 · downOf :364).
 * 본편은 합(라운드) 단위 실수이고 여기는 틱 단위 정수라 수식을 글자 그대로 옮기지 않았다.
 * 같은 값은 P.realm.tac* 를 **읽는다** (세모 · 자세 배수 · 무리 세기 · 옆치기 · 화살비 · 끝 문턱). 복사 상수는 두지 않는다.
 * 어긋나는 것을 막는 안전망은 tests/field/parity.test.ts (방향만 견준다).
 *
 *   피해(백만분의 일 명/초) = 사람 수 × powerPerSec × 무리 세기 × 자세 × 세모 × 옆치기 × 화살비 ÷ 받는 쪽 자세  (각 곱은 ‰ 정수)
 *     → 틱마다 hz 로 나눠 체력(천분의 일 명)에서 깎고 나머지는 들고 간다 (hz 를 바꿔도 같은 피해 · 45 §1-4)
 *   사기 = 처음 사기 − 잃은 몫 × moraleLossLostShare − 누적 충격(옆구리 · 장수 쓰러짐 · 문 부서짐 · 진영 무너짐)
 *   끝 = 사기(편 평균)가 처음의 tacBreakMorale 아래 | 남은 사람이 처음의 tacBreakMen 아래 | 물러남 | 때를 다 씀
 *
 * 차례·거울 (45 §1-2·3·6): 고르기(가까운 적 · 돕기 · 겨눔 · 따라갈 앞줄)의 동점은 배열 차례가 아니라 자리와 시작 자리로 가른다.
 * u 를 L-1-u 로 뒤집고 편 이름표를 바꾼 판은 이긴 편이 정확히 뒤집힌다 (칸은 반열림 · 진영 점은 map.ts campPointU 한 규약).
 */
import {recoverCrossing,inWater,fortGoal,defenseTick,wallCover,objectiveTick,updateFortGates} from './terrainTactics.ts'
import { roll } from '../core/rng.ts'
import { armyFormationTargets, FORMATION_PRESETS, wedgeFallBack } from './army-formation.ts'
import { P } from '../tune/params.ts'
import { bindElevations, bowDistance, elevationAt, fieldBowDistance, kindReach } from './bowRange.ts'
import { clamp, dist2, idiv, isqrt, nearestDir, stepToward } from './num.ts'
import { campPointU, groundAt, walkable } from './map.ts'
import { G_BLOCK, G_DEEP, G_HIGH, G_PLAIN, G_SHALLOW, G_WOOD, G_MUD, G_FORD, G_RIVER, FIELD_SEASONS, GRPS, HERO_ART_DEFAULT, HERO_ARTS, HERO_DIR, HERO_DIRS, OP_ATTACK, OP_AUTO, OP_DASH, OP_HERO_DIR, OP_MOVE, OP_RETREAT, OP_SKILL, OP_STANCE, STANCE_CHARGE, STANCE_HOLD, STANCE_OPEN, WHY_NONE, CMD_COUNTER, CMD_HEIGHT, CMD_DIRECT, OP_AIM, OP_RALLY, ORD_HOLD, ORD_ATTACK, ORD_CHARGE, ORD_FLANK, ORD_MOVE, ORD_NONE, ORD_VOLLEY, ORD_DIRECT, HIT_PLAIN, HIT_GOOD, HIT_BLOCKED, LOSS_ARROW, LOSS_BLADE, KIND_BEATS } from './types.ts'
import { FAR_KITS, FORM_HOLD, KIND_GRP, LINES, LINE_SHIELD, LINE_WEDGE, LINE_WINGS, LOSS_ART, LOSS_HERO, LOSS_IMPACT, OP_BREACH, OP_SWEEP, OP_CALL, OP_CAPTURE_HERO, OP_DUEL, OP_FORMATION, STANCE_NONE, TARGET_FLAGSHIP } from './types.ts'
import type { FieldInput, FieldMap, FieldState, Grp, Hero, LiveSetup, MoraleBy, MoveFormation, OfficerTroops, Point, SideFormation, Squad, UnitKind } from './types.ts'
import { onCaltrops, trapStrike } from './traps.ts'
import { engineOrders, engineStrike, engineTick, placeEngines } from './engines.ts'
import { addShock, auraOf, emit, gritTick, heroInput, heroMove, heroStrike, heroTakeHits, hurtHero, pruneEvents, standOf } from './hero.ts'
import { armyInit, armyInput, armyTick, flankStep, follows, runMul, standing } from './army.ts'
import { routeGoal } from './route.ts'

const NO_INPUTS: readonly FieldInput[] = []
const ROW: Readonly<Record<Grp, number>> = { front: 0, bows: 1, horse: 2 }
const MILLI = 1000
const RESCUE_READY_SEC = 2
const DUEL_REACH_CELLS = 6
const DUEL_RELEASE_CELLS = DUEL_REACH_CELLS + 1
const sq = (x: number): number => x * x
const noCause = (): MoraleBy => ({ arrows: 0, melee: 0, flank: 0, hero: 0, domino: 0, push: 0 })
/**
 * 초당 값을 이 틱의 몫으로 — 누적 내림의 차라서 hz 틱을 모으면 정확히 perSec 이다 (틱마다 내리면 hz 30 에서 걸음이 2% 짧았다 · 45 §2-8).
 * 틱 번호만 보므로 상태가 늘지 않고 거울·차례에 안 기댄다.
 */
export const perTickAt = (perSec: number, tick: number): number => idiv(perSec * ((tick % P.field.hz) + 1), P.field.hz) - idiv(perSec * (tick % P.field.hz), P.field.hz)
export const ticksOf = (sec: number): number => sec * P.field.hz
/** 한 때의 틱 수 */
const timeTicks = (): number => ticksOf(P.field.timeSec)
/** 편의 앞쪽 (편 0 은 u 가 커지는 쪽) — 거울 판에서 편 이름표와 u 가 함께 뒤집히므로 이 값으로 가르면 거울이 맞다 */
export const fwd = (side: 0 | 1): number => side === 0 ? 1 : -1

/** 실수 상수(P.realm.tac*)를 ‰ 정수로 — 한 틱에 한 번만 센다 */
export const m = (x: number): number => Math.round(x * MILLI)
export const mul = (v: number, k: number): number => idiv(v * k, MILLI)

/** 방진 > 돌격 > 길 트기 > 방진 (battlefield.ts FRONT_COUNTER 와 같은 순환) */
const beats = (a: number, d: number): boolean => (a === STANCE_HOLD && d === STANCE_CHARGE) || (a === STANCE_CHARGE && d === STANCE_OPEN) || (a === STANCE_OPEN && d === STANCE_HOLD)

/**
 * 무리의 대 수 — 사람이 있으면 늘 squadsPerGroupMax (사람이 그보다 적으면 사람 수).
 * 예전에는 사람 수 ÷ 400 올림이라 사람 2% 차이로 대가 4 → 7 로 뛰고 승률이 계단으로 뛰었다 (44 §2-2). 대에 기대는 셈(장수 맞음 · 문 깎기 · 지킴 발동)도 사람 수로 바꿨다.
 */
export function squadCount(men: number): number {
  if (men <= 0) return 0
  return Math.min(men, P.field.squadsPerGroupMax)
}

/**
 * 대 몸 (단위) — 사람 수로 열(앞뒤 깊이)과 줄(폭)을 정한다 (검수: 「군사는 인원수에 따라 진 형태도 달라진다」) ·
 * 열 = √(사람 × 1000 ÷ bodyAspectPermille) 올림 (bodyMaxRanks 까지) · 줄 = 사람 ÷ 열 올림 · 폭 = 줄 × 한 사람 폭 · 깊이 = 열 × 한 사람 깊이 (방진은 holdDepthPermille 배).
 * 사람이 죽으면 다시 잰다 — 깎이는 대는 줄이 짧아지고 얇아진다. 큰 대는 열이 bodyMaxRanks 에 닿은 뒤 옆으로만 넓어진다 (큰 군의 줄이 적 날개를 넘는다).
 * 1200명 판의 처음 대(앞줄 150 · 활 75 · 기병 75)는 옛 고정 몸(3×2 · 3×2 · 3×3칸)과 같다. bodyByMen 0 이면 옛 고정 몸.
 */
/** 갓 선 대(사람 men 명 · 깎이지 않음)의 줄 방향 몸 폭 — fitBody 와 같은 셈 (처음 진의 폭을 사람 수에 맞추는 데 쓴다) */
export function freshBodyW(grp: Grp, men: number): number {
  const F = P.field, u = F.unit
  if (F.bodyByMen !== 1) return F.bodyWCells * u
  const n = Math.max(1, men)
  const asp = grp === 'horse' ? F.horseAspectPermille : F.bodyAspectPermille
  const x = idiv(n * MILLI, Math.max(1, asp)), r0 = isqrt(x)
  const ranks0 = clamp(r0 * r0 < x ? r0 + 1 : r0, 1, F.bodyMaxRanks), files0 = idiv(n + ranks0 - 1, ranks0)
  const files = Math.max(1, Math.min(files0, idiv(n + F.bodyThinRanks - 1, F.bodyThinRanks)))
  const mw = grp === 'horse' ? F.horseManWPermille : grp === 'bows' ? F.bowsManWPermille : F.manWPermille
  return Math.max(mul(u, F.bodyMinPermille), idiv(files * mw * u, MILLI))
}

export function fitBody(q: Squad): void {
  const F = P.field, u = F.unit
  const hold = q.grp === 'front' && q.form === FORM_HOLD
  if (F.bodyByMen !== 1) { q.bw = F.bodyWCells * u; q.bd = (q.grp === 'horse' ? F.horseBodyDCells : hold ? F.holdBodyDCells : F.bodyDCells) * u; return }
  const n = Math.max(1, q.men), n0 = Math.max(n, q.menMax)
  const asp = q.grp === 'horse' ? F.horseAspectPermille : F.bodyAspectPermille
  const x = idiv(n0 * MILLI, Math.max(1, asp)), r0 = isqrt(x)
  const ranks0 = clamp(r0 * r0 < x ? r0 + 1 : r0, 1, F.bodyMaxRanks), files0 = idiv(n0 + ranks0 - 1, ranks0)
  // 깎이면 먼저 얇아진다 (줄 폭은 그대로 · 열이 bodyThinRanks 아래로 갈 때부터 줄이 짧아진다 — 한 대가 먼저 좁아져 줄에 틈이 나 감싸이던 것)
  const files = Math.max(1, Math.min(files0, idiv(n + F.bodyThinRanks - 1, F.bodyThinRanks))), ranks = idiv(n + files - 1, files)
  const mw = q.grp === 'horse' ? F.horseManWPermille : q.grp === 'bows' ? F.bowsManWPermille : F.manWPermille
  const md = q.grp === 'horse' ? F.horseManDPermille : q.grp === 'bows' ? F.bowsManDPermille : F.manDPermille
  const min = mul(u, F.bodyMinPermille), d = Math.max(min, idiv(ranks * md * u, MILLI))
  q.bw = Math.max(min, idiv(files * mw * u, MILLI))
  q.bd = hold ? mul(d, F.holdDepthPermille) : d
  if (q.formation) {
    q.bw = Math.max(min, mul(q.bw, q.formation.width))
    q.bd = Math.max(min, idiv(q.bd * MILLI, q.formation.width))
  }
}

/** 무리의 걸음 (단위/초) */
export function speedPerSec(g: Grp): number {
  const cells = g === 'front' ? P.field.speedFrontCellsPerSec : g === 'bows' ? P.field.speedBowsCellsPerSec : P.field.speedHorseCellsPerSec
  return cells * P.field.unit
}

const menOf = (hp: number): number => hp > 0 ? idiv(hp + MILLI - 1, MILLI) : 0

/** 대 하나의 걸음 (단위/초) — 척후는 기병보다 빠르다 */
const squadSpeed = (q: Squad): number => q.kind === 'scout' ? mul(speedPerSec(q.grp), P.field.scoutSpeedPermille) : speedPerSec(q.grp)

/** 판 끝 (단위 · 판 안은 [0, 이것]) */
export const lastU = (map: FieldMap): number => map.u * P.field.unit - 1
export const lastV = (map: FieldMap): number => map.w * P.field.unit - 1
export const campU = (s: FieldState, side: 0 | 1): number => campPointU(s.map.camps[side].u, side)
export const campV = (s: FieldState, side: 0 | 1): number => s.map.camps[side].v * P.field.unit

/** 편성 배수는 정수 천분율 · 0 보다 크고 formMulMaxPermille 까지 */
function formationOk(f: SideFormation): boolean {
  return [f.shieldTaken, f.spearDeal, f.bowDeal, f.horseSpeed].every(n => Number.isInteger(n) && n > 0 && n <= P.field.formMulMaxPermille)
    && [f.wall, f.brace, f.slow, f.again].every(n => n === undefined || n === 1)
}
/** 군대 편성: 이 틱의 타격 v 에 치는 대의 결(창 · 활)과 맞는 대의 결(방패)을 곱한다 */
function formDamage(f: NonNullable<FieldState['formation']>, q: Squad, e: Squad, v: number): number {
  const mine = f[q.side], theirs = f[e.side]
  if (mine) v = mul(v, q.kind === 'spear' || q.kind === 'pike' ? mine.spearDeal : q.grp === 'bows' ? mine.bowDeal : MILLI)
  if (theirs && e.kind === 'shield') {
    v = mul(v, theirs.shieldTaken)
    if (theirs.wall === 1 && q.grp === 'bows') v = mul(v, P.field.formWallArrowPermille)
  }
  return v
}
/**
 * 무장 — 치는 쪽과 맞는 쪽의 장비 배수를 견준다. 두 편이 주고받는 피해의 비가 배수의 비와 같도록 제곱근씩 나눈다
 * (철갑 1.2 대 돌 0.8 이면 1.22 배로 치고 0.82 배로 맞는다 → 힘의 비 1.5 · 카드 전투의 F 와 같다). 두 쪽이 같으면 그대로라 싸움 길이가 안 바뀐다.
 */
function armDamage(arms: NonNullable<FieldState['arms']>, q: Squad, e: Squad, v: number): number {
  const mine = arms[q.side][q.kind] ?? MILLI, theirs = arms[e.side][e.kind] ?? MILLI
  return mine === theirs ? v : mul(v, isqrt(idiv(mine * MILLI * MILLI, theirs)))
}
/** 군대 편성: 이동 속도 배수 — 기병 자리의 덤 · 「활 둘」을 연 적의 화살에 막 맞았으면 느려진다 */
function formSpeed(f: NonNullable<FieldState['formation']>, s: FieldState, q: Squad): number {
  const own = q.grp === 'horse' ? f[q.side]?.horseSpeed ?? MILLI : MILLI
  return q.slowAt !== undefined && s.tick - q.slowAt <= ticksOf(P.field.formSlowSec) ? mul(own, P.field.formSlowSpeedPermille) : own
}
/** 화면용: 지금 느려져 있는 대인가 */
export const formSlowed = (s: FieldState, q: Squad): boolean => q.slowAt !== undefined && q.men > 0 && s.tick - q.slowAt <= ticksOf(P.field.formSlowSec)

function invalidSetup(s: LiveSetup): boolean {
  const mp = s.map
  if (!Number.isInteger(s.seed) || !Number.isInteger(mp.u) || !Number.isInteger(mp.w) || mp.u < 2 || mp.w < 1) return true
  if (mp.cells.length !== mp.u * mp.w || mp.camps.length !== 2) return true
  for (const c of mp.camps) if (![c.u, c.v, c.spread].every(Number.isInteger) || (c.asleep !== undefined && !Number.isInteger(c.asleep))) return true
  let bodies = 0
  for (const side of s.sides) {
    if (!Number.isInteger(side.morale) || side.morale < 0 || side.morale > MILLI) return true
    let total = 0
    for (const g of GRPS) {
      const n = side.men[g]
      if (!Number.isInteger(n) || n < 0) return true
      total += n
      bodies += squadCount(n)
    }
    if (total === 0) return true
    if (side.form !== undefined && !(Number.isInteger(side.form) && side.form >= 0 && side.form < LINES)) return true
    if (side.formation !== undefined && !formationOk(side.formation)) return true
    if (side.arms !== undefined && Object.values(side.arms).some(n => !Number.isInteger(n) || n <= 0 || n > P.field.formMulMaxPermille)) return true
    if (side.hero) {
      const hh = side.hero
      if (!Number.isInteger(hh.mu) || hh.mu < 0 || (hh.tong !== undefined && (!Number.isInteger(hh.tong) || hh.tong < 0)) || (hh.art !== undefined && !HERO_ARTS.includes(hh.art)) || (hh.far !== undefined && !FAR_KITS.includes(hh.far))) return true
      bodies++
    }
  }
  return bodies > P.field.bodiesMax
}

// Preserve each group's headcount while giving officers their army's share of squads.
type SquadPart = { kind: UnitKind; men: number; officer?: NonNullable<Squad['officer']> }

function attachOfficers(parts: readonly SquadPart[], group: Grp, officers: readonly OfficerTroops[] = []): readonly SquadPart[] {
  const allocations = officers.filter(o => o.group === group && Number.isInteger(o.men) && o.men > 0)
  if (allocations.length === 0) return parts
  let index = 0
  let remaining = allocations[0]?.men ?? 0
  return parts.flatMap(part => {
    const result: SquadPart[] = []
    let rest = part.men
    while (rest > 0 && allocations[index] && part.kind !== 'militia') {
      const { hero, role } = allocations[index]!
      const men = Math.min(rest, remaining)
      result.push({ kind: part.kind, men, officer: { hero, role } })
      rest -= men
      remaining -= men
      if (remaining === 0) remaining = allocations[++index]?.men ?? 0
    }
    if (rest > 0) result.push({ kind: part.kind, men: rest })
    return result
  })
}

function canSupport(s: FieldState, q: Squad, role: NonNullable<Squad['officer']>['role']): boolean {
  if (q.officer?.role !== role || q.flee) return false
  const used = s.supportUsed?.[`${q.side}:${role}`]
  return used === undefined || (used.squad === q.id && s.tick <= used.until)
}

function recordSupport(s: FieldState, q: Squad, until: number): void {
  const officer = q.officer!
  const used = s.supportUsed ??= {}
  const key = `${q.side}:${officer.role}` as const
  if (used[key] === undefined) emit(s, { kind: 'officerSupport', side: q.side, id: q.id, u: q.u, v: q.v, n: 0, officer })
  if (officer.role === 'mountain' || used[key] === undefined) used[key] = { squad: q.id, until }
}

export function createField(setup: LiveSetup): FieldState {
  // 목책이 부서지면 칸이 바뀌므로 판은 지도 사본(칸 · 조각)을 쥔다 — 같은 지도로 다시 시작해도 안 변한다
  const map: FieldMap = { ...setup.map, ...(setup.map.elevations ? {elevations:setup.map.elevations.slice()} : {}), cells: setup.map.cells.slice(), pieces: setup.map.pieces.map(p => ({ ...p, rem: 0 })), ...(setup.map.traps ? { traps: setup.map.traps.map(t => ({ ...t })) } : {}) }
  if (map.elevations) bindElevations(map.cells,map.elevations)
  const s: FieldState = { ...(setup.captureHero ? { heroCapture: { key: setup.key, guaranteed: setup.captureHero.guaranteed, result: null } } : {}), tick: 0, seed: setup.seed, map, squads: [], heroes: [], anchor: [], route: [[], [], [], [], [], []], grpWhy: [0, 0, 0], grpWhyTick: [-1, -1, -1], stats: { flankHits: [0, 0], artMorale: [0, 0], killed: [0, 0], lost: [0, 0], moraleBy: [noCause(), noCause()] }, lineup: [0, 0], breakTick: [-1, -1], breakWhy: [0, 0], stood: [0, 0], standTick: [-1, -1], bladeTick: [0, 0], planTick: [-1, -1], ai: [setup.sides?.[0]?.player ? 0 : 1, setup.sides?.[1]?.player ? 0 : 1], frontLockTick: [-1, -1], used: [0, 0, 0, 0], broken: [0, 0], end: null, winner: -1, log: { dropped: 0, accepted: [], events: [] } }
  if (invalidSetup(setup)) { s.end = 'invalid'; return s }
  if (setup.mvp === true) s.mvp = 1
  if (setup.mvp === true && setup.mvpTricks === true) s.tricks = 1
  if (setup.mvp === true && setup.mvpHillHold === true) s.hillHold = 1
  if (setup.mvp === true && setup.duo?.some(d => d !== null)) s.duo = [setup.duo[0], setup.duo[1]]
  if (setup.sides.some(x => x.formation !== undefined)) s.formation = [setup.sides[0].formation ? { ...setup.sides[0].formation } : null, setup.sides[1].formation ? { ...setup.sides[1].formation } : null]
  if (setup.sides.some(x => x.arms !== undefined)) s.arms = [{ ...setup.sides[0].arms }, { ...setup.sides[1].arms }]
  if (setup.sides.some(x => x.iron !== undefined)) s.iron = [setup.sides[0].iron ?? [], setup.sides[1].iron ?? []]
  if (setup.visualSeason !== undefined) s.visualSeason = FIELD_SEASONS.indexOf(setup.visualSeason) as 0 | 1 | 2 | 3
  if (setup.season !== undefined) s.season = FIELD_SEASONS.indexOf(setup.season) as 0 | 1 | 2 | 3
  // 원군 (실험실 L2 · 시험판만) — 정한 초에 오거나 부르면 온다
  if (setup.mvp && (setup.reinf || setup.waves)) {
    s.reinf = []
    const arrivals = setup.waves ?? setup.reinf!.flatMap((r,side)=>r ? [{...r,side:side as 0|1}] : [])
    for (const r of arrivals) {
      if (r.men <= 0) continue
      const campaign = setup.waves !== undefined
      const rally = campaign && still(s, r.side)
      const p = reinfAt(s, r.side, r.edge, rally ? 'spear' : r.kind)
      if (rally) {
        const inset = Math.min(12 * P.field.unit, idiv(lastV(map), 2))
        p.v = clamp(p.v, inset, lastV(map) - inset)
      }
      s.reinf.push({...(r.officers ? {officers:r.officers} : {}),...(campaign ? {morale0:setup.sides[r.side].morale} : {}),...(r.rescue ? {rescue:true} : {}),side:r.side,kind:r.kind,men:r.men,edge:r.edge,callSec:r.callSec,
        tick:r.sec >= 0 ? ticksOf(r.sec) : -1,done:0,u:p.u,v:p.v,call:r.sec >= 0 ? 0 : 1})
    }
  }
  const unit = P.field.unit
  const jit = P.field.spawnJitterCells * unit
  for (const side of [0, 1] as const) {
    const ls = setup.sides[side]
    // 진 (52 §6-1) — 받은 것 · 없으면 씨앗 (편마다 · 판을 만들 때 한 번 정해 상태에 둔다 — 거울 판이 편 이름표와 함께 뒤집는다)
    s.lineup[side] = ls.form ?? Math.floor(roll(s.seed, 0, `line:${side}`) * LINES)
    const cp = setup.map.camps[side]
    const bu = campU(s, side), bv = campV(s, side)
    // 진영: 줄은 spread 로 퍼지고 뒷줄(활·기병)은 face 반대쪽으로 rowGap 만큼씩 물러난다 (axis 0 은 u 쪽, axis 1 은 v 쪽)
    // 무리 폭: 진영 폭(cp.spread)이 위끝 · 사람이 적으면 대 몸 폭 × 사이 배만큼만 (9명 판이 수천 명 판과 같은 폭에 흩어지던 것 · 형 12-02)
    const spreadOf = (grp: Grp): number => {
      const men = ls.men[grp], n = squadCount(men)
      if (n <= 0) return cp.spread
      const need = idiv(n * freshBodyW(grp, idiv(men + n - 1, n)) * P.field.spreadGapPermille + MILLI * unit - 1, MILLI * unit)
      return clamp(need, Math.min(P.field.spreadMinCells, cp.spread), cp.spread)
    }
    const place = (grp: Grp, i: number, n: number): Point => {
      const along = idiv(((2 * i + 1) - n) * spreadOf(grp) * unit, 2 * n)
      if (map.raid?.success && side === map.raid.defender) {
        // Resting detachments occupy streets behind the gate, in scattered quarters.
        const lane = ROW[grp], offset = Math.floor(roll(s.seed, i, 'quarters:' + lane) * 8)
        return { u: bu - cp.face * (4 + offset + lane * 3) * unit,
          v: bv + along + (lane - 1) * 3 * unit }
      }
      const back = cp.face * ROW[grp] * P.field.rowGapCells * unit
      return cp.axis === 0 ? { u: bu - back, v: bv + along } : { u: bu + along, v: bv - back }
    }
    GRPS.forEach(grp => {
      const men = ls.men[grp]
      const parts = attachOfficers(groupKinds(ls, grp, squadCount(men), s.lineup[side]), grp, ls.officers)
      const n = parts.length
      const fresh = Math.min(men, Math.max(0, ls.fresh?.[grp] ?? 0))
      for (let i = 0; i < n; i++) {
        const id = s.squads.length
        const { men: cnt, officer } = parts[i]!
        const j = jit > 0 ? Math.floor(roll(s.seed, 0, `spawn:${id}`) * (2 * jit + 1)) - jit : 0
        const p = place(grp, i, n)
        const u = clamp(cp.axis === 1 ? p.u + j : p.u, 0, lastU(map)), v = clamp(cp.axis === 0 ? p.v + j : p.v, 0, lastV(map))
        const stance = (P.field.stanceStart === 1 ? STANCE_NONE : Math.floor(roll(s.seed, 0, `stance:${id}`) * 3)) as 0 | 1 | 2 | 3
        s.squads.push({ id, side, grp, kind: parts[i]!.kind, ...(officer ? { officer } : {}), men: cnt, menMax: cnt, fresh: men > 0 ? idiv(fresh * cnt, men) : 0, u, v, homeU: u, homeV: v, lock: -1, sleep: ticksOf(cp.asleep ?? 0), daze: 0, rem: 0, held: 0, flank: 0, stance, morale0: kindMorale(ls.morale, parts[i]!.kind), shock: 0, goal: null, manual: 0, target: -1, hp: cnt * MILLI, morale: kindMorale(ls.morale, parts[i]!.kind), foe: -1, calm: 0, form: 0, cmd: -1, reach: grp === 'bows' ? P.field.bowRangeCells * unit : 0, aim: -1,
          order: ORD_NONE, orderTick: -1, orderAt: null, ran: 0, bonus: 0, hitTick: -1, flee: 0,
          bw: 0, bd: 0, face: side === 0 ? 0 : HERO_DIRS / 2, pushed: 0, regrouped: 0, countered: 0, shoveU: 0, shoveV: 0, shoveN: 0, pressed: undefined, shot: undefined, direct: undefined })
        fitBody(s.squads[id]!)
      }
    })
    if (ls.hero) {
      const hp0 = place('front', 0, 1)
      const hero: Hero = { side, id: ls.hero.id, u: clamp(hp0.u, 0, lastU(map)), v: clamp(hp0.v, 0, lastV(map)), goal: null, manual: 0, grp: -1, stun: 0, hp: P.field.heroHp, rem: 0,
        mu: ls.hero.mu, tong: ls.hero.tong ?? ls.hero.mu, dir: -1, face: side === 0 ? 0 : HERO_DIRS / 2, foe: -1, atk: -1, dash: 0, dashDir: 0, dashCd: 0,
        art: ls.hero.art ?? HERO_ART_DEFAULT, artCd: 0, artOn: 0, why: WHY_NONE, whyTick: -1, hitIds: [], grit: 0, gritN: 0, bangTick: -1, runIn: 0, ...(ls.hero.far ? { far: ls.hero.far } : {}) }
      s.heroes.push(hero)
    }
  }
  // 무리 기준 점 — 처음은 대들의 가운데 (걸음 1.5 가 진 자리를 이 점 둘레로 놓는다)
  for (const side of [0, 1] as const) for (const g of GRPS) s.anchor.push(groupCenter(s, side, g))
  // 목책 체력은 치는 편(주인이 아닌 편) 사람 1,000명마다의 값 — 병력이 달라도 깨는 시간이 같다 (44 §2-3)
  const total = [0, 1].map(side => GRPS.reduce((a, g) => a + setup.sides[side]!.men[g], 0))
  // 시험판·실험실은 목책 체력을 mvpPiecePermille 배로 (문이 판 안에 깨질 만하게)
  for (const p of map.pieces) { p.hp = Math.max(1, idiv(idiv(p.hp * total[1 - p.owner]!, MILLI) * (s.mvp === 1 ? P.field.mvpPiecePermille : MILLI), MILLI)); p.maxHp=p.hp }
  if (setup.engines) { const es = placeEngines(map, setup.engines); if (es.length > 0) s.engines = es }
  armyInit(s)
  return s
}

/**
 * 동점 가르기 — 같은 편 대끼리 시작 자리로 늘 같은 차례를 준다: 시작 v → 무리 줄 → 진영에서 앞쪽으로 떨어진 깊이.
 * 배열 차례·편 이름표·u 거울에 안 기댄다 (같은 편의 두 대는 시작 자리가 다르다).
 */
export function rankCmp(s: FieldState, a: Squad, b: Squad): number {
  if (a.homeV !== b.homeV) return a.homeV - b.homeV
  if (ROW[a.grp] !== ROW[b.grp]) return ROW[a.grp] - ROW[b.grp]
  return (a.homeU - campU(s, a.side)) * fwd(a.side) - (b.homeU - campU(s, b.side)) * fwd(b.side)
}

/** (pu 에서 본) a 가 b 보다 고를 만한가 — 거리 → v 가 작은 쪽 → 고르는 편의 앞쪽 → 시작 자리 */
function better(s: FieldState, side: 0 | 1, pu: number, a: Squad, da: number, b: Squad | null, db: number): boolean {
  if (b === null) return true
  if (da !== db) return da < db
  if (a.v !== b.v) return a.v < b.v
  const fa = (a.u - pu) * fwd(side), fb = (b.u - pu) * fwd(side)
  if (fa !== fb) return fa > fb
  return rankCmp(s, a, b) < 0
}

/** 가장 가까운 산 적 대 (pick 이 거르는 것 빼고) */
export function nearestFoe(s: FieldState, q: Squad, ok: (t: Squad, d: number) => boolean): Squad | null {
  let best: Squad | null = null, bd = 0
  for (const t of s.squads) {
    if (t.side === q.side || t.men <= 0) continue
    const d = dist2(q.u, q.v, t.u, t.v)
    if (ok(t, d) && better(s, q.side, q.u, t, d, best, bd)) { best = t; bd = d }
  }
  return best
}

/** 기병 대의 날개 — 시작 자리가 판 폭 가운데보다 아래(v 큼)면 1 아래 날개 · 아니면 0 위 날개 (화면 위·아래) */
export const wingOf = (s: FieldState, q: Squad): 0 | 1 => q.homeV * 2 > lastV(s.map) ? 1 : 0
/** 입력의 무리 g 에 드는 side 편 대 — 0 앞줄 · 1 활 · 2 기병(시험판 mvp 는 위 날개만) · 4 아래 날개(시험판만) */
export function members(s: FieldState, side: 0 | 1, g: number): Squad[] {
  // 시험판의 사람 편: 원군(base 뒤 번호)은 제 무리 5 로만 부린다 — 본대 무리 명령에 딸려 가지 않는다 (형 11-30)
  if (g === 5) return s.squads.filter(q => q.side === side && lateSquad(s, q))
  const grp = GRPS[g === 4 ? 2 : g]
  return s.squads.filter(q => q.side === side && q.grp === grp && !lateSquad(s, q) && (q.grp !== 'horse' || s.mvp !== 1 || wingOf(s, q) === (g === 4 ? 1 : 0)))
}
/** 시험판에서 사람이 쥔 편의 원군 대인가 (무리 5) */
export const lateSquad = (s: FieldState, q: Squad): boolean => s.base !== undefined && q.id >= s.base && still(s, q.side)

/** 명령을 받는 우리 대 — 시험판(mvp)은 달아나는 대(흰 깃)를 빼고 (장수가 다시 세우기 전에는 못 부린다) */
type Only = readonly number[] | undefined
const ordered = (s: FieldState, g: number, only?: Only): Squad[] => members(s, 0, g).filter(q => (s.mvp !== 1 || q.flee === 0) && (!only || only.includes(q.id)))
/** 무리의 일부만 부리는 명령의 꼴 — 시험판에서, 그 무리의 대 번호가 겹치지 않고 오름차순으로 */
const ONLY_OPS: readonly number[] = [OP_MOVE, OP_SWEEP, OP_ATTACK, OP_AUTO, OP_BREACH, OP_STANCE]
function onlyOk(s: FieldState, i: FieldInput): boolean {
  if (!i.only) return true
  const ids = members(s, 0, i.g).map(q => q.id)
  return s.mvp === 1 && i.g !== 3 && i.only.length > 0 && ONLY_OPS.includes(i.op) && (i.op !== OP_STANCE || i.g === 0)
    && i.only.every((id, k) => ids.includes(id) && (k === 0 || i.only![k - 1]! < id))
}

export interface MoveTarget extends Point { id: number; men: number; bw: number; bd: number; dir: number; clear: boolean }
export const FORMATION_MIN_WIDTH = 600
export const FORMATION_MAX_WIDTH = 1800

/** 배치와 미리보기에 쓰는 같은 목표. 일반 탭은 시작 대형, 드래그는 주문한 폭과 향을 쓴다. */
export function moveTargets(s: FieldState, qs: readonly Squad[], tu: number, tv: number, formation?: MoveFormation): MoveTarget[] {
  if (formation) return formationTargets(s, qs, tu, tv, formation)
  const live = qs.filter(q => q.men > 0)
  const L = lastU(s.map), W = lastV(s.map)
  let su = 0, sv = 0
  for (const q of live) { su += q.homeU; sv += q.homeV }
  const n = Math.max(1, live.length)
  const cu = idiv(su, n), cv = idiv(sv, n)
  let loU = 0, hiU = L, loV = 0, hiV = W
  for (const q of live) {
    loU = Math.max(loU, cu - q.homeU); hiU = Math.min(hiU, L - (q.homeU - cu))
    loV = Math.max(loV, cv - q.homeV); hiV = Math.min(hiV, W - (q.homeV - cv))
  }
  const gu = live.length === 0 ? tu : loU <= hiU ? clamp(tu, loU, hiU) : idiv(loU + hiU, 2)
  const gv = live.length === 0 ? tv : loV <= hiV ? clamp(tv, loV, hiV) : idiv(loV + hiV, 2)
  const bank = banks(s)
  return qs.map(q => {
    const g = live.length === 0 ? { u: gu, v: gv } : { u: clamp(gu + q.homeU - cu, 0, L), v: clamp(gv + q.homeV - cv, 0, W) }
    const body = q.formation ? { ...q } : q
    if (body !== q) { delete body.formation; fitBody(body) }
    const target = leash(s, { ...q, manual: 1 }, g, bank)
    return { ...target, id: q.id, men: q.men, bw: body.bw, bd: body.bd, dir: fwd(q.side) > 0 ? 0 : 8, clear: walkable(groundAt(s.map, target.u, target.v)) }
  })
}

function formationTargets(s: FieldState, qs: readonly Squad[], tu: number, tv: number, formation: MoveFormation): MoveTarget[] {
  const [du, dv] = HERO_DIR[formation.dir]!
  const bank = banks(s), lastX = lastU(s.map), lastY = lastV(s.map)
  const lateral = (q: Squad): number => q.v * du - q.u * dv
  const bodies = qs.filter(q => q.men > 0).map(q => {
    const body = { ...q, formation, manual: 1 as const }
    fitBody(body)
    return body
  }).sort((a, b) => lateral(a) - lateral(b) || a.id - b.id)
  const gap = idiv(P.field.unit, 3)
  let edge = -idiv(bodies.reduce((sum, q) => sum + q.bw + gap, -gap), 2)
  let loU = 0, hiU = lastX, loV = 0, hiV = lastY
  const offsets = bodies.map(q => {
    const middle = edge + idiv(q.bw, 2)
    edge += q.bw + gap
    const fallBack = formation.wedge ? wedgeFallBack(middle) : 0
    const u = mul(middle, -dv) - mul(fallBack, du), v = mul(middle, du) - mul(fallBack, dv)
    const ru = idiv(Math.abs(du) * q.bd + Math.abs(dv) * q.bw, 2 * MILLI)
    const rv = idiv(Math.abs(dv) * q.bd + Math.abs(du) * q.bw, 2 * MILLI)
    loU = Math.max(loU, ru - u); hiU = Math.min(hiU, lastX - ru - u)
    loV = Math.max(loV, rv - v); hiV = Math.min(hiV, lastY - rv - v)
    return { q, u, v }
  })
  const cx = loU <= hiU ? clamp(tu, loU, hiU) : idiv(loU + hiU, 2)
  const cy = loV <= hiV ? clamp(tv, loV, hiV) : idiv(loV + hiV, 2)
  return offsets.map(({ q, u, v }) => {
    const target = leash(s, q, { u: clamp(cx + u, 0, lastX), v: clamp(cy + v, 0, lastY) }, bank)
    return { ...target, id: q.id, men: q.men, bw: q.bw, bd: q.bd, dir: formation.dir, clear: walkable(groundAt(s.map, target.u, target.v)) }
  })
}

/**
 * 가는 쪽을 보는 대형 — 무리들이 한가운데에서 찍은 곳을 볼 때의 향으로 줄을 세운다. 옆으로만 만들어진 판에서 위아래로 가면 게걸음이던 것 (형 12-14).
 * 앞(적 쪽)으로 가는 무리 하나는 null — 시작 줄 그대로.
 */
export function marchFormation(s: FieldState, groups: readonly (0 | 1 | 2 | 4 | 5)[], at: Point, line: number, only?: Only): { g: FieldInput['g']; u: number; v: number; formation: MoveFormation }[] | null {
  const live = groups.flatMap(g => ordered(s, g, only)).filter(q => q.men > 0)
  if (live.length === 0 || s.map.rule === 'sea') return null
  const u = idiv(live.reduce((n, q) => n + q.u, 0), live.length), v = idiv(live.reduce((n, q) => n + q.v, 0), live.length)
  const du = at.u - u, dv = at.v - v
  if (du * du + dv * dv < sq(P.field.turnMarchCells * P.field.unit)) return null
  const ahead = du > 0 && Math.abs(dv) <= Math.abs(du)
  if (ahead) return null
  return fieldArmyFormation(s, groups, at, nearestDir(du, dv), line, undefined, only)
}

export function groupMoveTargets(s: FieldState, g: number, u: number, v: number, formation?: MoveFormation, only?: Only): MoveTarget[] {
  return moveTargets(s, ordered(s, g, only), u, v, formation)
}

function moveGroup(s: FieldState, qs: readonly Squad[], tu: number, tv: number, formation?: MoveFormation): void {
  applyMoves(s, moveTargets(s, qs, tu, tv, formation), formation)
}

/** 사람이 보낸 자리를 지운다 (새 명령이 오면) */
export function clearPost(q: Squad): void { delete q.post; delete q.sweep; delete q.hunt }

/** how: march 찍은 대로 곧장 · sweep 가며 닿는 적과 싸운다(어택 땅) · reform 진형 바꾸기(맞물린 대는 싸우던 적을 마저 상대하고 제자리로) */
function applyMoves(s: FieldState, placements: readonly MoveTarget[], formation?: MoveFormation, deploy = false, how: 'march' | 'sweep' | 'reform' = 'march'): void {
  for (const { id, u, v, bw, bd } of placements) {
    const q = s.squads[id]!
    clearPost(q)
    const fights = how === 'sweep' || (how === 'reform' && q.lock >= 0)
    if (fights) { q.post = { u, v }; if (how === 'sweep') q.sweep = 1 }
    q.manual = fights ? 0 : 1
    q.order = fights ? ORD_NONE : ORD_MOVE
    q.orderAt = null
    q.orderTick = s.tick
    q.foe = -1
    q.target = -1
    if (formation) q.formation = formation
    else if (q.formation) delete q.formation
    q.bw = bw; q.bd = bd
    delete q.breach
    q.goal = { u, v }
    if (deploy) { q.u = u; q.v = v; q.face = formation!.dir }
  }
}

/** Use the same destinations for the card, movement preview and the recorded order. */
export function fieldArmyFormation(s: FieldState, groups: readonly (0 | 1 | 2 | 4 | 5)[], at: Point,
  dir: number, line: number, width: number | undefined = FORMATION_PRESETS[line]?.width, only?: Only) {
  const preset = FORMATION_PRESETS[line]
  if (!preset || width === undefined) return []
  const shape = { dir, width }
  const ranks = groups.flatMap(g => {
    const formation = g === 0 && preset.wedge ? { ...shape, wedge: true as const } : shape
    const squads = groupMoveTargets(s, g, at.u, at.v, formation, only)
    if (!squads.length) return []
    return [{ g, width: squads.reduce((sum, q) => sum + q.bw, 0) + (squads.length - 1) * idiv(P.field.unit, 3),
      depth: Math.max(...squads.map(q => q.bd)) }]
  })
  return armyFormationTargets(ranks, at, shape, preset, { u: lastU(s.map), v: lastV(s.map) })
}

/** 설 수 있는 가장 가까운 칸 가운데 (같은 거리면 칸 차례 · 하나도 없으면 그 자리 그대로) */
function standNear(s: FieldState, p: Point): Point {
  const unit = P.field.unit, half = idiv(unit, 2)
  let best: Point = { u: p.u, v: p.v }, bd = Infinity
  for (let cu = 0; cu < s.map.u; cu++) for (let cv = 0; cv < s.map.w; cv++) {
    if (!walkable(groundAt(s.map, cu * unit + half, cv * unit + half))) continue
    const u = cu * unit + half, v = cv * unit + half, d = dist2(p.u, p.v, u, v)
    if (d < bd) { bd = d; best = { u, v } }
  }
  return best
}

function formationOrder(s: FieldState, line: number, deploy: boolean) {
  if (s.mvp !== 1 || s.map.rule === 'sea') return []
  const groups = [0, 1, 2, 4, 5] as const
  const front = ordered(s, 0).filter(q => q.men > 0)
  const remaining = front.length > 0 ? front : groups.flatMap(g => ordered(s, g)).filter(q => q.men > 0)
  if (!remaining.length) return []
  const camp = s.map.camps[0]
  const at = deploy ? { u: campU(s, 0), v: campV(s, 0) } : {
    u: idiv(remaining.reduce((n, q) => n + q.u, 0), remaining.length),
    v: idiv(remaining.reduce((n, q) => n + q.v, 0), remaining.length),
  }
  const dir = camp.axis === 0 ? (camp.face > 0 ? 0 : 8) : (camp.face > 0 ? 4 : 12)
  const moves = fieldArmyFormation(s, groups, at, dir, line).map(p => ({
    ...p, targets: groupMoveTargets(s, p.g, p.u, p.v, p.formation),
  }))
  // 한 대의 자리가 물이나 벽에 걸려도 진형 전체를 물리지 않는다 — 그 대만 가장 가까운 설 수 있는 자리로 옮긴다
  return moves.map(p => ({ ...p, targets: p.targets.map(q => q.clear ? q : { ...q, ...standNear(s, q), clear: true }) }))
}

export function fieldFormationAvailable(s: FieldState, line: number): boolean {
  return formationOrder(s, line, false).length > 0
}

/** Deployment can be drawn before the start button. Replay applies it on tick zero. */
export function applyFieldFormation(s: FieldState, line: number, deploy: boolean): boolean {
  const moves = formationOrder(s, line, deploy)
  if (!moves.length) return false
  s.lineup[0] = line
  for (const p of moves) applyMoves(s, p.targets, p.formation, deploy, 'reform')
  return true
}

/** 병종의 처음 사기 — 장정(militia)은 편 사기의 militiaMoralePermille (다른 병종은 편 사기 그대로) */
const kindMorale = (morale: number, kind: string): number => kind === 'militia' ? mul(morale, P.field.militiaMoralePermille) : morale

/** 원군이 들어서는 자리 — 0 제 편 뒤 끝 · 1 위 가장자리 · 2 아래 가장자리 (위·아래는 제 진영보다 4칸 뒤) */
function reinfAt(s: FieldState, side: 0 | 1, edge: 0 | 1 | 2, kind: UnitKind): Point {
  const unit = P.field.unit, L = lastU(s.map), W = lastV(s.map)
  if (edge === 0) return { u: side === 0 ? unit : L - unit, v: idiv(W, 2) }
  // Flank arrivals use the closest natural crest along the chosen edge.
  if (KIND_GRP[kind] === 'horse') {
    let best: Point | undefined
    let distance = Infinity
    for (const hill of s.map.hills ?? []) for (const crest of hill.lobes) {
      const edgeDistance = edge === 1 ? crest.v : s.map.w - crest.v
      if (edgeDistance > s.map.w / 2) continue
      const u = crest.u * unit, v = crest.v * unit
      const d = Math.abs(u - campU(s, side))
      if (d < distance && groundAt(s.map, u, v) === G_HIGH && elevationAt(s.map.cells, s.map.w, u, v, s.map.tableland) >= 750) {
        best = { u, v }
        distance = d
      }
    }
    if (best) return best
  }
  return { u: clamp(campU(s, side) - fwd(side) * 4 * unit, 0, L), v: edge === 1 ? 2 * unit : W - 2 * unit }
}

/** 원군 부르기 — 그 편의 「부르면 옴」 원군이 아직 안 불렸으면 callSec 초 뒤로 (판에 한 번) */
function callReinf(s: FieldState, side: 0 | 1): void {
  for (const r of s.reinf ?? []) if (r.side === side && r.call === 1 && r.done === 0 && r.tick < 0) r.tick = s.tick + ticksOf(r.callSec)
}

/**
 * 원군이 오는 틱 — 정한 가장자리(0 제 편 뒤 끝 · 1 위 · 2 아래)에서 대 몇으로 들어선다. 그 무리의 일원이 되어 진 자리로 간다 (시작 자리는 무리 가운데 뒤).
 * 대 수·몸·사기는 처음 판과 같은 규칙 (squadCount · fitBody · 그 편 처음 사기).
 */
function lineUnderPressure(s: FieldState, side: 0 | 1): boolean {
  if (s.stats.lost[side] === 0) return false
  const line = (team: number) => {
    let initial = 0, holding = 0
    for (const q of s.squads) {
      if (q.side !== team || q.grp !== 'front') continue
      initial += q.menMax
      if (!q.flee) holding += q.men
    }
    return initial > 0 ? idiv(1000 * holding, initial) : 1000
  }
  const own = line(side), enemy = line(1 - side)
  return own <= 850 && enemy - own >= 100
}

/** Assemble the player's reserve in dry, clear rows at its own entrance. */
function reservePosition(s: FieldState, q: Squad, lane: Point): Point {
  const unit = P.field.unit
  const insetU = idiv(q.bd + 1, 2), insetV = idiv(q.bw + 1, 2)
  const dry = (p: Point): boolean => {
    const ground = groundAt(s.map, p.u, p.v)
    return walkable(ground) && ground !== G_RIVER && ground !== G_SHALLOW && ground !== G_FORD
  }
  const clear = (p: Point): boolean => s.squads.every(o => o === q || !solid(o) || overlapAt(q, p.u, p.v, o) === 0)
  const place = (u: number, v: number): Point => ({
    u: clamp(u, insetU, Math.max(insetU, lastU(s.map) - insetU)),
    v: clamp(v, insetV, Math.max(insetV, lastV(s.map) - insetV)),
  })
  const facing = fwd(q.side)
  let dryFallback: Point | undefined
  for (let ring = 0; ring <= 18; ring++) {
    for (let du = -ring; du <= ring; du++) {
      const dv = ring - Math.abs(du)
      for (const off of dv === 0 ? [0] : [dv, -dv]) {
        const candidate = place(lane.u + facing * du * unit, lane.v + off * unit)
        if (!dry(candidate)) continue
        dryFallback ??= candidate
        if (clear(candidate)) return candidate
      }
    }
  }
  // Extremely wide units can fill the entrance. Keep a dry point in its lane so
  // normal separation can spread them on the first march.
  return dryFallback ?? place(lane.u, lane.v)
}

function arriveReinf(s: FieldState): void {
  for (const r of s.reinf ?? []) {
    if (r.done === 1 || r.tick < 0 || s.tick < r.tick) continue
    if (r.rescue) {
      if (!lineUnderPressure(s, r.side)) { delete r.pressureSince; continue }
      r.pressureSince ??= s.tick
      if (s.tick - r.pressureSince < ticksOf(RESCUE_READY_SEC)) continue
    }
    r.done = 1
    s.base ??= s.squads.length
    const grp = KIND_GRP[r.kind], size = squadCount(r.men), unit = P.field.unit, L = lastU(s.map), W = lastV(s.map), f = fwd(r.side)
    const parts = attachOfficers(Array.from({length:size}, (_, i) => ({kind:r.kind, men:idiv(r.men, size) + (i < r.men % size ? 1 : 0)})), grp, r.officers)
    const n = parts.length
    const top = s.squads.reduce((a, q) => q.side === r.side ? Math.max(a, q.morale0) : a, 0)
    const morale0 = kindMorale(r.morale0 ?? (top > 0 ? top : MILLI), r.kind)
    const rally = r.morale0 !== undefined && still(s, r.side)
    const camp = campU(s, r.side), base: Point = { u: r.u, v: r.v }
    const ridge = !rally && grp === 'horse' && elevationAt(s.map.cells, s.map.w, base.u, base.v, s.map.tableland) >= 750
    const first = s.squads.length
    const kin = s.squads.filter(q => q.side === r.side && q.grp === grp)
    const hu = kin.length ? idiv(kin.reduce((a, q) => a + q.homeU, 0), kin.length) : camp, hv = kin.length ? idiv(kin.reduce((a, q) => a + q.homeV, 0), kin.length) : idiv(W, 2)
    for (let i = 0; i < n; i++) {
      const { men: cnt, officer } = parts[i]!
      const along = idiv((2 * i + 1 - n) * 4 * unit, 2)
      const u = clamp(r.edge === 0 ? base.u : base.u + along, 0, L), v = clamp(r.edge === 0 ? base.v + along : base.v, 0, W)
      const id = s.squads.length
      s.squads.push({ id, side: r.side, grp, kind: r.kind, ...(officer ? {officer} : {}), men: cnt, menMax: cnt, fresh: 0, u, v, homeU: clamp(hu - f * 6 * unit, 0, L), homeV: clamp(hv + along, 0, W), lock: -1, sleep: 0, daze: 0, rem: 0, held: 0, flank: 0, stance: STANCE_NONE, morale0, shock: 0, goal: null, manual: 0, target: -1, hp: cnt * MILLI, morale: morale0, foe: -1, calm: 0, form: 0, cmd: -1, reach: grp === 'bows' ? P.field.bowRangeCells * unit : 0, aim: -1,
        order: ORD_NONE, orderTick: -1, orderAt: null, ran: 0, bonus: 0, hitTick: -1, flee: 0,
        bw: 0, bd: 0, face: r.side === 0 ? 0 : HERO_DIRS / 2, pushed: 0, regrouped: 0, countered: 0, shoveU: 0, shoveV: 0, shoveN: 0, pressed: undefined, shot: undefined, direct: undefined })
      const squad = s.squads[id]!
      fitBody(squad)
      if (rally) {
        const depth = ROW[grp] * P.field.rowGapCells * unit
        const step = Math.max(4 * unit, squad.bw + unit)
        const lane = { u: base.u - f * depth, v: base.v + idiv((2 * i + 1 - n) * step, 2) }
        const p = reservePosition(s, squad, lane)
        squad.u = squad.homeU = p.u
        squad.v = squad.homeV = p.v
        if (still(s, r.side)) squad.post = { ...p } // 기다리는 동안에도 다가온 적에게는 맞선다
        else { squad.manual = 1; squad.order = ORD_HOLD }
        squad.orderTick = s.tick
      } else if (ridge) {
        const foe = nearestFoe(s, squad, () => true)
        if (foe) attackGroup(s, [squad], foe.id)
      } else if (still(s, r.side)) {
        // 사람이 쥔 편의 원군은 본대 뒤 제 집결점으로 가서 무리 5 명령을 기다린다 (본대 진은 건드리지 않는다)
        squad.manual = 1; squad.order = ORD_MOVE; squad.orderTick = s.tick
        squad.goal = leash(s, squad, { u: squad.homeU, v: squad.homeV }, banks(s))
      }
    }
    emit(s, { kind: 'reinf', side: r.side, id: -1, u: base.u, v: base.v, n: r.men, ...(ridge && (r.rescue || lineUnderPressure(s, r.side)) ? { how: 1, to: first } : {}) })
  }
}

/** 산 적 대인가 (「적을 쳐라」의 u) */
const liveFoe = (s: FieldState, id: number): boolean => id >= 0 && id < s.squads.length && s.squads[id]!.side === 1 && s.squads[id]!.men > 0

/** 입력의 꼴이 맞나 — 맞지 않으면 버리고 센다 (판 상태로만 가르므로 기록 재생에서도 같다) */
function inputOk(s: FieldState, i: FieldInput): boolean {
  const unit = P.field.unit
  const inMap = i.u >= 0 && i.v >= 0 && i.u <= s.map.u * unit && i.v <= s.map.w * unit
  if (i.formation && i.op !== OP_MOVE && i.op !== OP_SWEEP) return false
  if (!onlyOk(s, i)) return false
  switch (i.op) {
    case OP_DUEL: return i.g === 3 && i.v === 0 && Math.abs(i.u) <= 1 && liveDuelPair(s) !== null
    case OP_FORMATION: return i.g === 0 && (i.v === 0 || (i.v === 1 && s.tick === 0)) && formationOrder(s, i.u, i.v === 1).length > 0
    case OP_CAPTURE_HERO: return i.g === 3 && i.u === 0 && i.v === 0 && liveCaptureChance(s) > 0
    case OP_BREACH: {
      const piece = s.map.pieces.find(p => p.id === i.u)
      return i.v === 0 && i.g !== 1 && !!piece && piece.owner === 1 && piece.hp > 0 && !piece.open && (piece.kind !== 'moat' || i.g === 0)
    }
    case OP_MOVE: return inMap && (!i.formation || (i.g !== 3 && Number.isInteger(i.formation.dir) && i.formation.dir >= 0 && i.formation.dir < HERO_DIRS
      && Number.isInteger(i.formation.width) && i.formation.width >= FORMATION_MIN_WIDTH && i.formation.width <= FORMATION_MAX_WIDTH
      && (!i.formation.wedge || i.g === 0)
      && groupMoveTargets(s, i.g, i.u, i.v, i.formation, i.only).every(p => p.clear)))
    case OP_SWEEP: return inMap && s.mvp === 1 && i.g !== 3 && (!i.formation || (Number.isInteger(i.formation.dir) && i.formation.dir >= 0 && i.formation.dir < HERO_DIRS
      && Number.isInteger(i.formation.width) && i.formation.width >= FORMATION_MIN_WIDTH && i.formation.width <= FORMATION_MAX_WIDTH))
    case OP_AUTO: return true
    // 앞줄은 0~2 (STANCE_*) · 활·기병은 0~3 (CMD_*) — 무리마다 뜻이 다르다 (types.ts OP_STANCE)
    case OP_STANCE: return i.g < 3 && i.u >= 0 && i.u <= (i.g === 0 ? STANCE_OPEN : i.g === 1 ? CMD_DIRECT : CMD_HEIGHT)
    case OP_ATTACK: return i.v === 0 && (liveFoe(s, i.u) ||
      (i.u === TARGET_FLAGSHIP && (i.g === 3 || s.mvp === 1) && s.heroes.some(h => h.side === 1 && h.stun === 0)))
    case OP_HERO_DIR: return i.g === 3 && i.u >= 0 && i.u < HERO_DIRS && (i.v === 0 || i.v === 1)
    case OP_DASH: return i.g === 3 && i.u >= -1 && i.u < HERO_DIRS
    case OP_SKILL: return i.g === 3 && inMap
    case OP_AIM: return (i.g === 1 || i.g === 2) && inMap
    case OP_RALLY: return true
    case OP_CALL: return i.g === 3 && s.mvp === 1
    default: return false
  }
}

/** Only two upright commanders within reach of a challenge can start a duel. */
export function liveDuelPair(s: FieldState): readonly [Hero, Hero] | null {
  if (s.mvp !== 1 || s.end !== null || s.duelLocked) return null
  const me = s.heroes.find(h => h.side === 0), foe = s.heroes.find(h => h.side === 1)
  if (!me || !foe || me.stun > 0 || foe.stun > 0) return null
  const reach = DUEL_REACH_CELLS * P.field.unit
  return dist2(me.u, me.v, foe.u, foe.v) <= reach * reach && bladeLine(s.map, me, foe) ? [me, foe] : null
}

/** Close contact must be made by a living melee formation or the allied commander. */
export function captureContact(s: FieldState, foe: Hero): 'horse' | 'front' | 'hero' | null {
  const reach = P.realm.fieldCapReachCells * P.field.unit
  const touching = (grp: Grp) => s.squads.some(q => q.side === 0 && q.grp === grp && q.men > 0 && !q.flee
    && heroGap2(foe, q) <= reach * reach && bladeLine(s.map, q, foe))
  if (touching('horse')) return 'horse'
  if (touching('front')) return 'front'
  const me = s.heroes.find(h => h.side === 0)
  const distance = reach + 2 * Math.round(P.field.unit * P.field.heroBoxPermille / MILLI)
  return me && !me.stun && dist2(me.u, me.v, foe.u, foe.v) <= distance * distance && bladeLine(s.map, me, foe) ? 'hero' : null
}

/** Exact displayed chance in thousandths. The same condition governs replay. */
export function liveCaptureChance(s: FieldState): number {
  if (!s.heroCapture || s.heroCapture.result || s.end !== null) return 0
  const foe = s.heroes.find(h => h.side === 1)
  if (!foe) return 0
  const R = P.realm
  const breaking = s.breakTick[1] >= 0
  const weakened = breaking || foe.stun > 0 || sideMorale(s, 1) < m(R.tacBreakMorale) + P.field.standAbovePermille
  if (!weakened) return 0
  const by = captureContact(s, foe)
  if (by === null) return 0
  if (s.heroCapture.guaranteed) return MILLI
  const me = s.heroes.find(h => h.side === 0)
  const bonus = (foe.stun > 0 ? m(R.fieldCapDownBonus) : 0) + (by === 'horse' ? m(R.fieldCapHorseBonus) : 0)
  const mu = idiv(m(R.tacCapPerMu) * ((me?.mu ?? 0) - foe.mu), 10)
  return clamp(m(breaking ? R.captureRout : R.captureLose) + bonus + mu, 0, m(R.captureMax))
}

/** 입력 하나를 받는다 — 명령 수 제한은 없다 (50 조작 v2 · C2). 한 틱에 받는 수의 상한만 stepField 가 지킨다 */
function applyInput(s: FieldState, i: FieldInput): void {
  // 물러남은 언제든 · op 만 본다 (무리 번호·자리는 상관없다 · 30 §6 규칙 3) — 기록에는 g 0 으로 남겨 기록 줄이 늘 읽힌다
  if (i.op === OP_RETREAT) {
    s.log.accepted.push({ tick: i.tick, g: 0, op: OP_RETREAT, u: 0, v: 0 })
    s.end = 'retreat'; s.winner = 1
    return
  }
  // 정수가 아닌 입력은 기록에 못 들어간다 (기록 전체가 안 읽히므로 받는 쪽에서 버린다)
  if (![i.g, i.op, i.u, i.v].every(Number.isInteger) || !(i.g >= 0 && i.g <= (s.mvp === 1 ? (s.base !== undefined ? 5 : 4) : 3)) || !inputOk(s, i)) { s.log.dropped++; return }
  s.log.accepted.push({ tick: i.tick, g: i.g, op: i.op, u: i.u, v: i.op === OP_DASH ? 0 : i.v, ...(i.formation ? { formation: i.formation } : {}), ...(i.only ? { only: i.only } : {}) })
  if (i.op === OP_DUEL) {
    const [me, foe] = liveDuelPair(s)!
    s.duel = { tick: s.tick, result: i.u as -1 | 0 | 1 }
    s.duelLocked = true
    const loser = i.u > 0 ? foe : i.u < 0 ? me : null
    if (loser) hurtHero(s, loser, loser.hp, true)
    return
  }
  if (i.op === OP_FORMATION) { applyFieldFormation(s, i.u, i.v === 1); return }
  if (i.op === OP_CAPTURE_HERO) {
    const capture = s.heroCapture!
    const caught = roll(s.seed, 0, capture.key + ':captureHero') * MILLI < liveCaptureChance(s)
    capture.result = caught ? 'caught' : 'escaped'
    if (caught) s.heroes = s.heroes.filter(h => h.side !== 1)
    return
  }
  if (i.op === OP_BREACH) {
    const p = s.map.pieces.find(piece => piece.id === i.u)!, unit = P.field.unit
    const contact = (q: Point): Point => ({
      u: q.u < (p.u0 + p.u1) * unit / 2 ? p.u0 * unit - unit : p.u1 * unit + unit - 1,
      v: clamp(q.v, p.v0 * unit + idiv(unit,2), p.v1 * unit - idiv(unit,2)),
    })
    if (i.g === 3) {
      const h = s.heroes.find(h => h.side === 0)
      if (h) { heroInput(s, { ...i, op: OP_MOVE, ...contact(h) }); h.breach = p.id }
    } else for (const q of ordered(s, i.g, i.only)) {
      clearPost(q)
      q.goal = contact(q); q.manual = 1; q.order = ORD_MOVE; q.orderTick = s.tick; q.breach = p.id
      if (q.formation) { delete q.formation; fitBody(q) }
      q.foe = -1; q.target = -1
    }
    return
  }
  if (i.op === OP_STANCE || i.op === OP_AIM || i.op === OP_RALLY) { armyInput(s, i); return }
  if (i.op === OP_CALL) { callReinf(s, 0); return }
  if (i.g === 3) { heroInput(s, i); return }
  if (i.op === OP_ATTACK) { attackGroup(s, ordered(s, i.g, i.only), i.u); return }
  // 판 끝 경계(칸 수 × unit)를 누른 것도 받되 판 안 마지막 단위로 붙인다
  const tu = clamp(i.u, 0, lastU(s.map)), tv = clamp(i.v, 0, lastV(s.map))
  if (i.op === OP_MOVE) { moveGroup(s, ordered(s, i.g, i.only), tu, tv, i.formation); return }
  if (i.op === OP_SWEEP) {
    applyMoves(s, moveTargets(s, ordered(s, i.g, i.only), tu, tv, i.formation).map(q => q.clear ? q : { ...q, ...standNear(s, q) }), i.formation, false, 'sweep')
    return
  }
  for (const q of members(s, 0, i.g).filter(q => !i.only || i.only.includes(q.id))) {
    clearPost(q)
    q.manual = 0
    q.foe = -1
    q.goal = null
    q.order = ORD_NONE
    q.orderAt = null
  }
}

/** 무리에 「적을 쳐라」 — 손을 떼되(manual 0) 그 적만 노린다 · 그 적이 사라지면 알아서로 (retarget 이 푼다) */
function attackGroup(s: FieldState, qs: readonly Squad[], foe: number): void {
  if (foe === TARGET_FLAGSHIP) {
    const h = s.heroes.find(h => h.side === 1)
    if (h) for (const q of qs) { clearPost(q); q.manual = 0; q.foe = -1; q.target = -1; q.hunt = 1; q.order = ORD_ATTACK; q.orderTick = s.tick; q.goal = q.men > 0 ? { u: h.u, v: h.v } : null }
    return
  }
  const e = s.squads[foe]!, bank = banks(s)
  for (const q of qs) {
    clearPost(q)
    q.manual = 0
    q.foe = foe
    q.order = ORD_ATTACK
    q.orderTick = s.tick
    q.target = foe
    q.goal = q.men > 0 ? leash(s, q, detour(s, q, e), bank) : null
  }
}

/** 시험판(mvp)에서 사람이 쥔 편인가 — 장수를 안 따라 제자리를 지킨다 (명령한 무리만 움직인다) */
export const still = (s: FieldState, side: 0 | 1): boolean => s.mvp === 1 && s.ai[side] === 0

/** 이 대가 지금 그 장수를 칠 수 있나 — 칼은 맞붙는 거리 · 활은 사거리 안이고 막힌 데가 없을 때 */
export function hitsHero(s: FieldState, q: Squad, h: Hero): boolean {
  if (h.side === q.side || q.men <= 0 || q.flee === 1 || q.sleep > 0) return false
  return q.grp === 'bows' ? inReach(s, q, h, dist2(q.u, q.v, h.u, h.v)) : heroGap2(h, q) <= sq(P.field.unit) && bladeLine(s.map, q, h)
}

/** 한 편의 산 대가 모두 자고 있나 (그 편 장수도 안 걷는다 · 45 §2-19) */
export const sideAsleep = (s: FieldState, side: 0 | 1): boolean => s.squads.every(q => q.side !== side || q.men <= 0 || q.sleep > 0)

/** 지키는 편이 깼나 — 지키는 편(hold)은 우리 대 하나에 적이 holdTriggerCells 안으로 들어야 나선다 (편 단위 · 44 §2-4) · 지키는 편이 아니면 늘 참 */
export const alarmed = (s: FieldState, side: 0 | 1): boolean => {
  if (!s.map.camps[side].hold) return true
  // 시험판의 「높은 곳을 지킴」: 높은 터를 가진 편은 적이 높은 터(비탈) 위에 올라와야 나선다 (거리가 아니라)
  if (s.hillHold === 1 && s.map.highOwner === side) return s.squads.some(q => q.side !== side && q.men > 0 && groundAt(s.map, q.u, q.v) === G_HIGH)
  return s.squads.some(q => q.side === side && q.men > 0 && near(s, q, P.field.holdTriggerCells))
}

/** 임시 AI — 가장 가까운 적 대를 목표로 · 장수는 제 편 앞줄 가장 앞 대 곁을 따른다. F6 의 정식 AI 가 대체한다 */
function retarget(s: FieldState): void {
  const bank = banks(s)
  // 지키는 편은 편 단위로 깬다 — 우리 대 하나에 적이 holdTriggerCells 안으로 들면 leash 안의 모두가 움직인다 (44 §2-4)
  const alarm = ([0, 1] as const).map(side => alarmed(s, side))
  for (const q of s.squads) {
    if (q.manual === 1 || q.men <= 0) continue
    // 무너져 달아나는 대 (장수를 안 따르는 편) — 제 진영 뒤로 (장수를 따르는 편은 army.ts place)
    if (q.flee === 1 && !follows(s, q.side)) { q.target = -1; q.goal = { u: clamp(campU(s, q.side) - fwd(q.side) * P.field.fleeBackCells * P.field.unit, 0, lastU(s.map)), v: q.v }; continue }
    // 「적장을 쳐라」 — 적장이 서 있는 동안 쫓아간다 · 닿으면(활은 쏠 수 있으면) 서서 친다 · 쓰러지면 알아서로
    if (q.hunt) {
      const h = s.heroes.find(h => h.side !== q.side)
      if (h && h.stun <= 0) { q.target = -1; q.goal = hitsHero(s, q, h) ? null : detour(s, q, h); continue }
      delete q.hunt
    }
    // 「적을 쳐라」 — 그 적이 살아 있으면 그 적만 (지키는 편의 경보도 안 본다 · 사람이 시킨 일이다) · 사라졌으면 알아서로
    if (q.foe >= 0 && s.squads[q.foe]!.men <= 0) q.foe = -1
    if (q.foe >= 0) { const f = s.squads[q.foe]!; q.target = f.id; q.goal = leash(s, q, detour(s, q, f), bank); continue }
    // 장수를 따르는 편은 army.ts 가 목표를 정한다 (기본 행동 · 큰 수)
    if (follows(s, q.side) || q.post) continue
    let e = nearestFoe(s, q, () => true)
    q.target = e ? e.id : -1
    // 돕기 — 같은 편 앞줄이 맞물려 있고 내가 supportCells 안에서 놀고 있으면 그 적에게 간다
    if (e && q.grp !== 'bows' && q.lock < 0) {
      const r2 = sq(P.field.supportCells * P.field.unit)
      let bd2 = 0, helped: Squad | null = null
      for (const f of s.squads) {
        if (f.side !== q.side || f.men <= 0 || f.lock < 0 || s.squads[f.lock]!.men <= 0) continue
        const d = dist2(q.u, q.v, f.u, f.v)
        if (d <= r2 && better(s, q.side, q.u, f, d, helped, bd2)) { helped = f; bd2 = d }
      }
      // 도우러 가는 적이 목표다 — 걸음은 그 적이 맞붙는 거리에 들면 멈춘다 (목표만 바꾸고 노리는 적을 두면 그 적 자리에 겹쳐 선다)
      if (helped) { e = s.squads[helped.lock]!; q.target = e.id }
    }
    if (e && !alarm[q.side]) e = null
    q.goal = e ? leash(s, q, detour(s, q, e), bank) : null
  }
  for (const h of s.heroes) {
    if (h.manual === 1) continue
    if (follows(s, h.side)) { h.goal = still(s, h.side) ? null : aiHeroGoal(s, h); continue }
    let best: Squad | null = null, bd = 0
    for (const q of s.squads) {
      if (q.side !== h.side || q.grp !== 'front' || q.men <= 0) continue
      const d = dist2(h.u, h.v, q.u, q.v)
      const fa = q.u * fwd(h.side), fb = best ? best.u * fwd(h.side) : 0
      // 가장 앞 앞줄 — 동점은 장수와의 거리 → 자리 (배열 차례가 아니다 · 45 §1-2)
      if (best === null || fa > fb || (fa === fb && better(s, h.side, h.u, q, d, best, bd))) { best = q; bd = d }
    }
    h.goal = best ? { u: best.u, v: best.v } : null
  }
}

/** 적 대가 이 대 곁 cells 칸 안에 있나 */
function near(s: FieldState, q: Squad, cells: number): boolean {
  const r2 = sq(cells * P.field.unit)
  return s.squads.some(e => e.side !== q.side && e.men > 0 && dist2(q.u, q.v, e.u, e.v) <= r2)
}

/**
 * 지키는 편의 물가 — 진영 앞쪽으로 leashCells 안에서 처음 만나는 얕은 물 칸 줄 앞의 경계 (단위) · 없으면 null.
 * 지키는 편은 이 너머로 안 나간다 (물에 들어가 싸우는 쪽이 진다 · 44 §2-6). face 가 -1 이면 u ≥ 이것, +1 이면 u ≤ 이것.
 */
export function banks(s: FieldState): [number | null, number | null] {
  const out: [number | null, number | null] = [null, null]
  const unit = P.field.unit, mp = s.map
  for (const side of [0, 1] as const) {
    const cp = mp.camps[side]
    if (!cp.hold || cp.axis !== 0) continue
    const c0 = idiv(campU(s, side), unit)
    for (let k = 0; k <= P.field.leashCells; k++) {
      const cu = c0 + cp.face * k
      if (cu < 0 || cu >= mp.u) break
      let wet = false
      for (let cv = 0; cv < mp.w && !wet; cv++) wet = [G_SHALLOW, G_FORD, G_RIVER].includes(mp.cells[cu * mp.w + cv]!)
      if (wet) { out[side] = cp.face > 0 ? cu * unit - 1 : (cu + 1) * unit; break }
    }
  }
  return out
}

/** 지키는 편(hold)의 목표를 물가 안쪽으로, 시작 자리에서 leashCells 안으로 자른다 (활도 같다 · 정수 제곱근으로 줄여 가까운 점) */
export function leash(s: FieldState, q: Squad, goal: Point, bank: readonly [number | null, number | null]): Point {
  const cp = s.map.camps[q.side]
  if (s.map.defense && s.ai[q.side] === 0 && (q.manual === 1 || q.foe >= 0 || q.hunt || q.post)) return goal
  if (!cp.hold) return goal
  const b = bank[q.side]
  const g = b === null ? goal : { u: cp.face > 0 ? Math.min(goal.u, b) : Math.max(goal.u, b), v: goal.v }
  const r = P.field.leashCells * P.field.unit
  const dx = g.u - q.homeU, dy = g.v - q.homeV
  const d2 = dx * dx + dy * dy
  if (d2 <= r * r) return g
  const root = isqrt(d2)
  const len = root * root === d2 ? root : root + 1
  return { u: q.homeU + idiv(dx * r, len), v: q.homeV + idiv(dy * r, len) }
}

/** 지키는 편이 이 자리로 가도 되나 — 한계(leash)·물가를 넘지 않거나, 넘었어도 더 나가지 않을 때만 (밀어내기·미끄러짐도 이것으로 자른다 · 45 §2-17) */
export function holdOk(s: FieldState, q: Squad, x: number, y: number, bank: readonly [number | null, number | null]): boolean {
  const cp = s.map.camps[q.side]
  if (s.map.defense && s.ai[q.side] === 0 && (q.manual === 1 || q.foe >= 0 || q.hunt || q.post)) return true
  if (!cp.hold || q.sally) return true
  const r2 = sq(P.field.leashCells * P.field.unit)
  const d = dist2(x, y, q.homeU, q.homeV)
  if (d > r2 && d > dist2(q.u, q.v, q.homeU, q.homeV)) return false
  const b = bank[q.side]
  if (b === null) return true
  return cp.face > 0 ? x <= b || x <= q.u : x >= b || x >= q.u
}

/**
 * 목책 줄이 둘 사이에 있으면 문으로 돌아간다 (간단한 길 찾기). 줄 칸은 [u0, u1) — 문 바로 너머의 단위 점을 목표로 삼고,
 * v 는 내 자리를 문 폭 안으로 붙여 무리가 한 점에 모이지 않게 한다 (45 §1-3 · 1-6).
 */
export function detour(s: FieldState, q: Squad, e: Point): Point {
  const river = s.map.river, unit = P.field.unit
  // 적 AI만 자기 줄에서 가까운 여울을 쓴다. 사람이 찍은 이동/공격 경로는 바꾸지 않는다.
  if (river && s.ai[q.side] === 1 && q.manual === 0 && q.foe < 0 && !q.hunt) {
    const lo = river.lo * unit, hi = river.hi * unit
    const left = q.u < lo, right = q.u >= hi
    if ((left && e.u >= hi) || (right && e.u < lo) || (!left && !right)) {
      let v = q.v, distance = Infinity
      for (const [a,b] of river.fords) {
        const lane = clamp(q.v, a * unit, b * unit - 1), d = Math.abs(lane - q.v)
        if (d < distance) { distance = d; v = lane }
      }
      // 물에 들어가기 전에 제 여울 줄을 맞춘 뒤 반대 둑으로 건넌다.
      if ((left || right) && q.v !== v) return {u:left ? lo-unit : hi+unit,v}
      return {u:e.u >= hi ? hi+unit : lo-unit,v}
    }
  }
  const gate = !s.map.fort && s.map.pieces.find(p => p.kind === 'gate')
  if (gate) {
    const unit = P.field.unit
    const lo = gate.u0 * unit, hi = gate.u1 * unit
    const sideOf = (u: number): number => u < lo ? -1 : u >= hi ? 1 : 0
    const a = sideOf(q.u), b = sideOf(e.u)
    if (a !== 0 && b !== 0 && a !== b) {
      const v0 = gate.v0 * unit + unit, v1 = gate.v1 * unit - 1 - unit
      return { u: a < 0 ? hi : lo - 1, v: v0 <= v1 ? clamp(q.v, v0, v1) : idiv(v0 + v1, 2) }
    }
  }
  return { u: e.u, v: e.v }
}

/** 사람이 여울을 찍으면 부대가 통로 폭으로 좁혀 건넌 뒤 원래 상대 자리로 펼쳐진다.
 * 본 물줄기를 찍은 명령이나 적을 직접 찍은 공격은 돌려 보내지 않는다. */
export function riverMoveGoal(s: FieldState, q: Squad, goal: Point): Point {
  const r = s.map.river, U = P.field.unit
  const sent = (p: Squad): boolean => (p.manual === 1 && p.order === ORD_MOVE) || (p.post !== undefined && p.target < 0)
  if (!r || s.ai[q.side] !== 0 || !sent(q)) return goal
  const peers = s.squads.filter(p => p.side === q.side && p.grp === q.grp && (q.grp !== 'horse' || wingOf(s,p) === wingOf(s,q)) && p.men > 0 && p.goal !== null && (p.order === ORD_MOVE || sent(p)))
  const v = idiv(peers.reduce((n,p)=>n+p.goal!.v,0),Math.max(1,peers.length))
  const ford = r.fords.find(([a,b])=>v>=a*U&&v<b*U)
  if (!ford) return goal
  const lo = r.lo*U, hi = r.hi*U, pad = idiv(q.bd,2)
  const right = goal.u >= hi && q.u < hi+pad, left = goal.u < lo && q.u >= lo-pad
  if (!right && !left) return goal
  const half = Math.min(idiv(q.bw,2),idiv((ford[1]-ford[0])*U-1,2))
  const lane = clamp(q.v,ford[0]*U+half,ford[1]*U-1-half)
  if ((right && q.u<lo && q.v!==lane) || (left && q.u>=hi && q.v!==lane)) return {u:right?lo-U:hi+U,v:lane}
  return {u:right?hi+pad:lo-pad-1,v:lane}
}

/** 한 걸음 (1칸 이하) — 얕은 물과 올라가는 높은 터는 느리고, 깊은 물·막힘 칸에는 못 들어간다 (막히면 한 축으로 미끄러진다) */
function stepOnce(s: FieldState, K: Kit, _side: 0 | 1, u: number, v: number, goal: Point, speed: number, horse = false, climbSupport?: () => void, guideCrossing = false): Point {
  const climb = s.mvp === 1 ? P.field.mvpClimbPermille : K.climb
  const slow = (g: number): number => g === G_SHALLOW ? (s.mvp === 1 ? (s.season === 1 ? P.field.mvpRainWaterPermille : P.field.mvpWaterSpeedPermille) : K.water) : g === G_RIVER ? (guideCrossing ? MILLI : P.field.riverWaterSpeedPermille) : g === G_FORD ? (guideCrossing ? MILLI : s.map.river ? P.field.riverFordSpeedPermille : P.field.mvpWaterSpeedPermille) : g === G_WOOD && horse ? P.field.mvpWoodHorsePermille : g === G_MUD ? P.field.mvpMudPermille : MILLI
  const full = stepToward(u, v, goal.u, goal.v, speed)
  const here = groundAt(s.map, u, v), ahead = groundAt(s.map, full.u, full.v)
  let f = Math.min(slow(here), slow(ahead))
  const unit = P.field.unit
  const probe = stepToward(u,v,goal.u,goal.v,unit)
  const terrain = s.map.tableland
  const z = (x:number,y:number) => elevationAt(s.map.cells,s.map.w,x,y,terrain)
  const rise = z(probe.u,probe.v) - z(u,v)
  const natural = terrain !== undefined || s.map.elevations !== undefined
  const grade = natural ? Math.abs(rise)/(Math.abs(rise)+P.field.slopeHalfGrade) : Math.min(1,Math.abs(rise)/200)
  const penalty = rise > 0 ? Math.round((MILLI - climb) * grade) : 0
  if (penalty > 0) {
    if (climbSupport) climbSupport()
    else f = mul(f, MILLI - penalty)
  }
  if (rise < 0 && !horse) f = mul(f,MILLI+Math.round((P.field.mvpDownhillPermille-MILLI)*grade))
  // 철: 장마는 어디서나 느리고(mvpRainSpeedPermille) · 겨울은 눈에 조금 느리다(mvpSnowSpeedPermille)
  if (s.season === 1) f = mul(f, P.field.mvpRainSpeedPermille)
  else if (s.season === 3) f = mul(f, P.field.mvpSnowSpeedPermille)
  const stride = mul(speed,f)
  const direct = stepToward(u,v,goal.u,goal.v,stride)
  if (natural && rise && walkable(here) && slow(here) === MILLI && slow(ahead) === MILLI) {
    const dx = goal.u-u, dy = goal.v-v, distance = isqrt(dx*dx+dy*dy)
    const gx = z(u+unit,v)-z(u-unit,v), gy = z(u,v+unit)-z(u,v-unit)
    const norm = isqrt(gx*gx+gy*gy)
    if (norm && distance > 2*unit) {
      // Reverse the traverse when retracing a slope. Fade out near the order marker.
      const hand = s.map.tableland === 0 ? -1 : 1
      const drift = hand*Math.sign(rise)*grade*Math.min(1,(distance/unit-2)/4)*P.field.slopeTraversePermille/1000
      const tx = goal.u-Math.round(gy/norm*distance*drift), ty = goal.v+Math.round(gx/norm*distance*drift)
      const turn = stepToward(u,v,tx,ty,stride)
      if (walkable(groundAt(s.map,turn.u,turn.v)) && walkable(groundAt(s.map,direct.u,direct.v))) return turn
    }
  }
  const p = direct
  if (walkable(groundAt(s.map,p.u,p.v))) return p
  const alongU = { u: p.u, v }, alongV = { u, v: p.v }
  const first = Math.abs(p.u - u) >= Math.abs(p.v - v) ? [alongU, alongV] : [alongV, alongU]
  for (const c of first) if ((c.u !== u || c.v !== v) && walkable(groundAt(s.map, c.u, c.v))) return c
  // 들판(섞임): 바위에 정면으로 막히면 옆으로 비켜 돌아간다 (목표 쪽 옆 먼저 · 막혔으면 반대 옆) — 곧게 바위로 걷던 대가 그 앞에 서 버리던 것
  if (s.map.sidestep === true) {
    const len = Math.max(1, Math.max(Math.abs(p.u - u), Math.abs(p.v - v)))
    const along = Math.abs(goal.u - u) >= Math.abs(goal.v - v)
    const sg = along ? (goal.v >= v ? 1 : -1) : (goal.u >= u ? 1 : -1)
    for (const d of [sg, -sg]) {
      const c = along ? { u, v: v + d * len } : { u: u + d * len, v }
      if (walkable(groundAt(s.map, c.u, c.v))) return c
    }
  }
  return { u, v }
}

/** 땅을 보고 걷는다 — 틱당 걸음이 1칸을 넘으면 1칸 이하로 나눠 찍어 벽을 건너뛰지 않는다 (돌격 달리기가 걸음을 키운다 · 45 §2-11) */
export function walk(s: FieldState, K: Kit, side: 0 | 1, u: number, v: number, goal: Point, speed: number, horse = false, climbSupport?: () => void, guideCrossing = false): Point {
  const unit = P.field.unit
  const n = Math.max(1, idiv(speed + unit - 1, unit))
  let p: Point = { u, v }
  for (let k = 0; k < n; k++) {
    const nx = stepOnce(s, K, side, p.u, p.v, goal, idiv(speed * (k + 1), n) - idiv(speed * k, n), horse, climbSupport, guideCrossing)
    if (nx.u === p.u && nx.v === p.v) break
    p = nx
  }
  return p
}

/**
 * 진영 닿음은 막힘 칸(목책)을 가로지르지 못한다 — 두 점 사이를 반 칸 이하 간격으로 찍어 본다 (화살은 넘는다 · 45 §2-12).
 * gate 가 참이면(칼날 · 장수 맞음) 서 있는 문 칸은 막지 않는다 — 칼날은 문 앞에서만 닿는다: 문을 사이에 두고 양쪽이 맞붙고, 마디 너머로는 안 닿는다 (44 §2-1)
 */
/** 막힘 칸이 하나라도 있는 지도인가 (막힘 칸은 늘지 않는다 — 목책이 부서지면 줄 뿐 · 없으면 clearLine 이 늘 참이라 건너뛴다) */
const blockless = new WeakMap<Uint8Array, boolean>()
function noBlock(map: FieldMap): boolean {
  if(map.fort)return false // 출성 뒤 성문이 다시 닫힐 수 있다.
  let v = blockless.get(map.cells)
  if (v === undefined) { v = !map.cells.includes(G_BLOCK) && !map.cells.includes(G_DEEP); blockless.set(map.cells, v) }
  return v
}
function clearLine(map: FieldMap, a: Point, b: Point, gate = false): boolean {
  if (noBlock(map)) return true
  const unit = P.field.unit
  const span = Math.max(Math.abs(b.u - a.u), Math.abs(b.v - a.v))
  const n = Math.max(4, idiv(2 * span + unit - 1, unit))
  for (let k = 1; k < n; k++) {
    const u = a.u + idiv((b.u - a.u) * k, n), v = a.v + idiv((b.v - a.v) * k, n)
    const ground=groundAt(map,u,v)
    if (ground !== G_BLOCK && ground !== G_DEEP) continue
    if (gate && !map.fort && map.pieces.some(p => p.kind === 'gate' && p.hp > 0 && u >= p.u0 * unit && u < p.u1 * unit && v >= p.v0 * unit && v < p.v1 * unit)) continue
    return false
  }
  return true
}
/** 칼날이 닿는 줄 (문은 사이에 두고 닿는다) */
export const bladeLine = (map: FieldMap, a: Point, b: Point): boolean => clearLine(map, a, b, true)

/** 한 틱의 값표 (P.realm.tac* · P.field 를 ‰ 정수로 — 튜닝 콘솔이 값을 바꿔도 바로 따른다) */
function kit() {
  const R = P.realm, F = P.field
  return {
    grp: { front: m(R.tacGrpFront), bows: m(R.tacGrpBows), horse: m(R.tacGrpHorse) } as Record<Grp, number>,
    charge: m(R.tacChargeMul), hold: m(R.tacHoldMul), open: m(R.tacOpenFront), openVolley: m(R.tacOpenVolley),
    up: m(R.tacTriUp), down: m(R.tacTriDown), flank: m(R.tacFlankMul),
    takenCharge: m(R.tacTakenCharge), takenHold: m(R.tacTakenHold), takenVolley: m(R.tacTakenVolley),
    triTakeWin: m(R.tacTriTakeWin), triTakeLose: m(R.tacTriTakeLose),
    volleyHold: m(R.tacVolleyHold), volleyCharge: m(R.tacVolleyCharge),
    height: m(R.tacHeight), ford: m(R.tacFordCharge), counterCut: m(R.tacCounterCut), kindUp: m(R.counterUp), kindDown: m(R.counterDown), axeShield: m(R.axeShieldUp), pikeHorse: m(R.pikeHorseUp), pikeOther: m(R.pikeOtherMul), slingerShield: m(R.slingerShieldDown), slinger: m(R.slingerPower), scout: m(R.scoutPower), firebow: m(R.firebowPower), punchHold: m(R.tacPunchHoldTake), horseBows: m(R.tacFlank2), edge: F.edgeMulPermille, water: F.waterSpeedPermille, climb: F.highClimbPermille,
    meleeR2: sq(F.meleeRangeCells * F.unit), flankV: F.flankVCells * F.unit,
    /** 틱 나눔: 초당 백만분의 일 → 틱당 천분의 일 */
    perTickDen: MILLI * F.hz,
  }
}
export type Kit = ReturnType<typeof kit>

/** 잃은 몫 (사기 셈의 바탕 · 천분율) */
const lostOf = (q: Squad): number => q.menMax > 0 ? idiv((q.menMax * MILLI - q.hp) * P.field.moraleLossLostShare, q.menMax * MILLI) : 0
/** 목책 문이 서 있는 동안의 잃은 몫 (tacWallSteady 만큼 덜 꺾인다) */
const steadied = (lost0: number): number => mul(lost0, MILLI - m(P.realm.tacWallSteady))

/**
 * 목책 마디·문 — 곁(맞붙는 거리)에 선 깬 적 앞줄·기병의 사람 수를 조각마다 먼저 더하고 한 번 나눈다 (나머지는 들고 간다 · 45 §1-4).
 * 체력이 다하면 그 칸이 열리고, 문이면 지키는 편에 문 부서짐 충격 하나 (문이 주던 위안은 그 틱 값으로 굳혀 한꺼번에 사라지지 않는다 · 45 §2-10)
 */
function hitPieces(s: FieldState, K: Kit): void {
  const unit = P.field.unit
  const axeReach2 = sq(P.field.meleeRangeCells * unit + idiv(unit, 2))
  for (const p of s.map.pieces) {
    if (p.hp <= 0 || p.open) continue
    // 칸은 반열림 [u0, u1) — 닫힌 끝은 u1 × unit - 1 (거울이 맞게)
    const loU = p.u0 * unit, hiU = p.u1 * unit - 1, loV = p.v0 * unit, hiV = p.v1 * unit - 1
    const fortGate = p.kind === 'gate' && s.map.fort !== undefined
    let melee = 0, siege = 0
    for (const q of s.squads) {
      if (q.side === p.owner || q.men <= 0 || q.grp === 'bows' || q.sleep > 0 || q.flee === 1) continue
      if (still(s, q.side) && (q.breach !== p.id || q.manual !== 1 || q.order !== ORD_MOVE)) continue
      if (p.kind === 'moat' && (q.grp !== 'front' || !q.goal || q.order === ORD_HOLD || !clearLine(s.map,q,{u:clamp(q.u,loU,hiU),v:clamp(q.v,loV,hiV)}))) continue
      // 정문을 지시받은 도끼병은 대형의 선두에서 문을 친다. 대형 중심은 엄호 병력에 밀릴 수 있다.
      const orderedAxes = fortGate && q.kind === 'axe' && q.breach === p.id
      const nearU = clamp(q.u, loU, hiU), nearV = clamp(q.v, loV, hiV)
      const halfDepth = orderedAxes ? idiv(groundBodyU(q), 2) : 0
      const atU = q.u + clamp(nearU - q.u, -halfDepth, halfDepth)
      if (dist2(atU, q.v, nearU, nearV) > (orderedAxes ? axeReach2 : K.meleeR2)) continue
      if (q.kind === 'axe') siege += mul(q.men, P.field.axePiecePermille)
      else melee += q.men
    }
    for (const q of s.squads) if (q.burn?.piece === p.id) siege += mul(q.men, P.field.firebowPiecePermille)
    for (const h of s.heroes) {
      if (h.breach === p.id && h.side !== p.owner && h.hp > 0 && !h.stun && dist2(h.u,h.v,clamp(h.u,loU,hiU),clamp(h.v,loV,hiV)) <= K.meleeR2) melee += Math.max(1,h.mu)
    }
    const power = P.field.pieceHitPerManPerSec
    const meleeHit = fortGate ? mul(melee * power, P.field.fortGateMeleePermille) : melee * power
    const num = siege * power + meleeHit + (p.rem ?? 0)
    const dmg = idiv(num, K.perTickDen)
    p.rem = num - dmg * K.perTickDen
    p.hp = Math.max(0, p.hp - dmg)
    if (p.hp > 0) continue
    for (let cu = p.u0; cu < p.u1; cu++) for (let cv = p.v0; cv < p.v1; cv++) s.map.cells[cu * s.map.w + cv] = p.kind === 'moat' ? G_MUD : G_PLAIN
    if (p.kind !== 'gate') continue
    const stillWalled = s.map.pieces.some(o => o.owner === p.owner && o.kind === 'gate' && o.hp > 0)
    for (const q of s.squads) {
      if (q.side !== p.owner) continue
      addShock(s, q, P.field.gateBreakMoraleLoss, 'melee')
      if (!stillWalled) { const l0 = lostOf(q); q.held = l0 - steadied(l0) }
    }
  }
}

/**
 * 진영이 무너짐 — 적 대가 그 편 진영 앞줄 선을 넘어(진영 쪽으로) campBreakCells 안까지 실제로 들어오면 한 번, 그 편 대마다 사기가 꺾인다.
 * 목책 너머에 서 있다가 문이 열린 틱에 같이 터지지 않는다 (45 §2-10).
 */
function breakCamps(s: FieldState): void {
  const r2 = sq(P.field.campBreakCells * P.field.unit)
  for (const side of [0, 1] as const) {
    if (s.broken[side] === 1) continue
    const cp = s.map.camps[side]
    const cu = campU(s, side), cv = campV(s, side)
    const inside = (q: Squad): boolean => (cp.axis === 0 ? q.u - cu : q.v - cv) * cp.face <= 0
    if (!s.squads.some(q => q.side !== side && q.men > 0 && inside(q) && dist2(q.u, q.v, cu, cv) <= r2 && clearLine(s.map, q, { u: cu, v: cv }))) continue
    s.broken[side] = 1
    for (const q of s.squads) if (q.side === side) addShock(s, q, P.field.campBreakMoraleLoss, 'melee')
  }
}

/**
 * 목책이 지키는 쪽에게 주는 것 (44 §2-1): 문이 서 있는 동안 목책 너머(주인 진영 쪽)에 선 대는 밖에서 쏜 화살을 안 맞는다 —
 * 지키는 쪽 활만 넘겨 쏘고, 치는 쪽 칼날은 문 앞에서만(clearLine) 닿는다. 문이 부서지면 덮개도 없다.
 */
export function covered(s: FieldState, shooter: Point, t: Point & { readonly side: 0 | 1 }): boolean {
  if(s.map.fort)return false
  const unit = P.field.unit
  for (const g of s.map.pieces) {
    if (g.kind !== 'gate' || g.hp <= 0 || t.side !== g.owner) continue
    const lo = g.u0 * unit, hi = g.u1 * unit
    const sideOf = (u: number): number => u < lo ? -1 : u >= hi ? 1 : 0
    const inner = campU(s, g.owner) >= hi ? 1 : -1
    if (sideOf(t.u) === inner && sideOf(shooter.u) === -inner) return true
  }
  return false
}
/** 맞붙기 — 모든 대가 한꺼번에 치고 (순서에 안 따른다) 피해와 옆구리 맞음을 모았다가 한 번에 깎는다. 돌려주는 값: 편마다 칼날이 닿았나 (같이 닿기) */
/** 활 q 가 거리² d 의 적 t 에 닿나 — 시험판(mvp)은 낮은 데서 높은 터 위로 쏘면 mvpBowUpReachPermille 만큼 짧다 */
function inReach(s: FieldState, q: Squad, t: Point, d: number, volley = false, far = MILLI): boolean {
  if (groundAt(s.map, q.u, q.v) === G_RIVER) return false
  const r = mul(fieldBowDistance(s, q, t, volley), far)
  return d <= r * r && woodClear(s.map, q, t)
}
/**
 * 불화살병이 태울 것 — 닿는 거리(투석기는 firebowEngineReachPermille 배)의 적 투석기 먼저, 벽이 아직 안 뚫렸으면 가장 가까운 문·목책 (해자는 못 태운다).
 * 사람이 적·자리를 찍어 주었거나 칼날 든 적이 가까우면 여느 활처럼 사람만 쏜다.
 */
function burnTarget(s: FieldState, q: Squad): Squad['burn'] {
  if (q.men <= 0 || q.sleep > 0 || q.flee === 1 || q.foe >= 0 || q.hunt || q.order === ORD_VOLLEY || q.order === ORD_DIRECT) return undefined
  if (nearestFoe(s, q, (t, d) => t.grp !== 'bows' && t.flee === 0 && d <= sq(P.field.bowsBackoffCells * P.field.unit))) return undefined
  let best: Squad['burn'], bd = 0
  for (const e of s.engines ?? []) {
    const d = dist2(q.u, q.v, e.u, e.v)
    if (e.side !== q.side && e.crew > 0 && (best === undefined || d < bd) && inReach(s, q, e, d, false, P.field.firebowEngineReachPermille)) { best = { u: e.u, v: e.v, piece: -1, engine: e.id }; bd = d }
  }
  if (best) return best
  if (s.map.pieces.some(p => p.owner !== q.side && p.kind !== 'moat' && p.hp <= 0)) return undefined
  const unit = P.field.unit
  for (const p of s.map.pieces) {
    if (p.owner === q.side || p.kind === 'moat' || p.hp <= 0 || p.open) continue
    const at = { u: clamp(q.u, p.u0 * unit, p.u1 * unit - 1), v: clamp(q.v, p.v0 * unit, p.v1 * unit - 1) }
    const d = dist2(q.u, q.v, at.u, at.v)
    if ((best === undefined || d < bd) && inReach(s, q, at, d)) { best = { ...at, piece: p.id, engine: -1 }; bd = d }
  }
  return best
}
/** A garrison's called shot uses the same sight, cover and elevation limits as a player's. */
export function canVolleyAt(s: FieldState, bow: Squad, target: Squad): boolean {
  return inReach(s, bow, target, dist2(bow.u, bow.v, target.u, target.v), true) && !covered(s, bow, target)
}
/** 숲이 있는 지도인가 (숲 칸은 늘거나 줄지 않는다) */
const woodless = new WeakMap<Uint8Array, boolean>()
/**
 * 활 시선 — 쏘는 대 칸과 맞는 대 칸 사이에 숲 칸이 끼면 못 쏜다 (숲 가장자리 칸에 선 대는 내다 쏘고 맞는다 · 두 칸 안쪽은 숨는다).
 * 반 칸 간격으로 찍어 본다
 */
export function woodClear(map: FieldMap, a: Point, b: Point): boolean {
  let none = woodless.get(map.cells)
  if (none === undefined) { none = !map.cells.includes(G_WOOD); woodless.set(map.cells, none) }
  if (none) return true
  const unit = P.field.unit
  const ac = idiv(a.u, unit) * map.w + idiv(a.v, unit), bc = idiv(b.u, unit) * map.w + idiv(b.v, unit)
  const span = Math.max(Math.abs(b.u - a.u), Math.abs(b.v - a.v))
  const n = Math.max(2, idiv(2 * span + unit - 1, unit))
  for (let k = 1; k < n; k++) {
    const u = a.u + idiv((b.u - a.u) * k, n), v = a.v + idiv((b.v - a.v) * k, n)
    const c = idiv(u, unit) * map.w + idiv(v, unit)
    if (c !== ac && c !== bc && groundAt(map, u, v) === G_WOOD) return false
  }
  return true
}

/** Both wings must bracket the actual shot. An intervening friendly formation closes the lane. */
const directLane = (s: FieldState, bow: Squad, target: Squad): boolean => straightLane(s, bow, target) === 2
/** 곧은 길 — 0 막힘(우리 대·벽이 사이에 있다) · 1 비어 있음 · 2 앞줄이 벌려 준 틈 */
function straightLane(s: FieldState, bow: Squad, target: Squad): 0 | 1 | 2 {
  const du = target.u - bow.u, dv = target.v - bow.v
  const length2 = du * du + dv * dv
  if (length2 === 0) return 0
  const length = isqrt(length2), au = Math.abs(du), av = Math.abs(dv)
  const safety = idiv(P.field.unit, 3) * length
  const flankReach = (P.field.openGapCells + P.field.spreadVCells) * P.field.unit * length
  let left = false, right = false
  for (const ally of s.squads) {
    if (ally.id === bow.id || ally.side !== bow.side || ally.men <= 0 || ally.flee === 1) continue
    const u = ally.u - bow.u, v = ally.v - bow.v
    const along = u * du + v * dv
    const depth = idiv(au * ally.bd + av * ally.bw, 2)
    if (along + depth <= 0 || along - depth >= length2) continue
    const across = du * v - dv * u
    const width = idiv(av * ally.bd + au * ally.bw, 2)
    const edge = Math.abs(across) - width
    if (edge <= safety) return 0
    if (ally.grp !== 'front' || ally.stance !== STANCE_OPEN || along <= 0 || along >= length2 || edge > flankReach) continue
    if (across < 0) left = true
    else right = true
  }
  return !clearLine(s.map, bow, target) || wallCover(s, bow, target) ? 0 : left && right ? 2 : 1
}

/** 활에 적 근접병(앞줄·기병)이 붙어 있나 — 붙은 대는 화살비도 직사도 못 한다 (형 12-15 「눈앞에 적이있는데 화살비를 어떻게 쏘겠어」) */
const pressedBy = (s: FieldState, q: Squad): boolean => s.squads.some(e => e.side !== q.side && e.grp !== 'bows' && e.men > 0 && e.flee === 0 && e.sleep <= 0 && touching(e, q) && bladeLine(s.map, e, q))
/** 활마다 지금 붙잡혔는지 · 직사할 적이 있는지 (맞붙기 앞에 한 번 · 화면의 단추와 명령이 같은 것을 읽는다) */
function readBows(s: FieldState): void {
  const near = sq(P.field.directNearCells * P.field.unit)
  const open = [0, 1].map(side => s.squads.some(q => q.side === side && q.men > 0 && q.grp === 'front' && q.stance === STANCE_OPEN))
  for (const q of s.squads) {
    if (q.grp !== 'bows') continue
    const up = q.men > 0 && q.flee === 0 && q.sleep <= 0
    q.pressed = up && pressedBy(s, q) ? 1 : undefined
    const ok = (t: Squad, d: number): boolean => {
      // 값싼 것부터 거른다 — 벌린 앞줄이 없고 멀면 길을 잴 것도 없다 (틱마다 도는 자리)
      if (t.flee === 1 || (d > near && !open[q.side]) || !inReach(s, q, t, d)) return false
      const lane = straightLane(s, q, t)
      return (lane === 2 || (lane === 1 && d <= near)) && !covered(s, q, t)
    }
    const kept = q.shot !== undefined ? s.squads[q.shot]! : null
    q.shot = !up || q.pressed === 1 || s.map.rule === 'sea' ? undefined
      : kept !== null && kept.men > 0 && ok(kept, dist2(q.u, q.v, kept.u, kept.v)) ? kept.id : nearestFoe(s, q, ok)?.id
  }
}

/** 이 대를 상대 앞줄이 붙들고 있나 (장수 짝 anvil · pinned) */
const heldByFront = (s: FieldState, e: Squad): boolean => s.squads.some(q => q.side !== e.side && q.men > 0 && q.flee === 0 && q.grp === 'front' && (q.lock === e.id || e.lock === q.id))
/** 상대의 짝이 지금 이 대에 걸려 있나 — 화면의 금빛 표와 셈이 같은 답을 쓴다 */
export function duoLive(s: FieldState, e: Squad): boolean {
  const duo = s.duo?.[e.side === 0 ? 1 : 0] ?? null
  if (duo === null || e.men <= 0) return false
  return duo === 'arrowHorse' ? e.arrowAt !== undefined && s.tick - e.arrowAt <= ticksOf(P.field.duoMarkSec) : heldByFront(s, e)
}

function fight(s: FieldState, K: Kit): [boolean, boolean] {
  const n = s.squads.length
  const dmg = new Array<number>(n).fill(0)
  const flanked = new Array<number>(n).fill(0)
  // 옆·뒤에서 맞은 칼날 몫 (까닭별 사기 셈 · moraleBy.flank)
  const sideV = new Array<number>(n).fill(0)
  const contact: [boolean, boolean] = [false, false]
  const openFront: [boolean, boolean] = [false, false]
  for (const q of s.squads) if (q.men > 0 && q.grp === 'front' && q.stance === STANCE_OPEN) openFront[q.side] = true
  // 이 틱 앞의 값 (사기의 곁의 기운 몫 · 사건 줄 — 사건은 읽기용이다)
  const walled0 = [0, 1].map(side => s.map.pieces.some(p => p.owner === side && p.kind === 'gate' && p.hp > 0))
  const raw0 = s.squads.map(q => rawLoss(q, walled0[q.side]!))
  const lock0 = s.squads.map(q => q.lock)
  // loss 사건을 나눌 몫 — 맞은 대마다 [친 쪽 id(장수는 -1 - 편), 종류, 몫] 셋씩
  const hits: number[][] = s.squads.map(() => [])
  readBows(s)
  // 맞물림 — 앞줄은 맞붙는 거리 안의 가장 가까운 적 앞줄·기병과 맞물린다 (기병은 안 맞물려 옆으로 돌아간다)
  for (const q of s.squads) {
    q.lock = -1
    if (q.men <= 0 || q.grp !== 'front' || q.flee === 1) continue
    // 시험판(mvp)은 앞줄끼리만 맞물린다 — 기병 날개 하나가 적 앞줄 대 하나를 붙잡아 세워 적 줄을 토막 내던 것 (닿은 기병과는 서지 않고 치며 간다)
    const t = nearestFoe(s, q, (t) => (s.mvp === 1 ? t.grp === 'front' : t.grp !== 'bows') && touching(q, t) && bladeLine(s.map, q, t))
    if (t) q.lock = t.id
  }
  // 돌격의 쾅 — 도움닫기를 한 대가 겨눈 적에 닿은 순간 (51 §8): 맞은 대가 밀려나고 덤이 붙는다 · 방진에 막힌 기병은 튕겨 나고 사기를 잃는다
  const struck = runImpacts(s, dmg, hits, K.perTickDen)
  // 처음 맞물린 순간 (세기 = 붙은 사람 수 · 돌격의 쾅으로 이미 적은 대는 빼고)
  for (const q of s.squads) {
    if (q.lock < 0 || lock0[q.id]! >= 0 || struck[q.id]) continue
    const e = s.squads[q.lock]!
    emit(s, { kind: 'impact', side: q.side, id: q.id, u: idiv(q.u + e.u, 2), v: idiv(q.v + e.v, 2), n: q.men + e.men, to: e.id, how: beatsKind(q.kind, e.kind) ? HIT_GOOD : HIT_PLAIN })
    // 상성에 진 첫 맞물림 — 진 쪽 대 사기 kindFirstShock (대마다 한 번 · 금빛 숫자)
    if (beatsKind(q.kind, e.kind)) counterShock(s, e, 'melee')
  }
  // 활의 닿는 거리 (화면이 읽는 칸 · 높은 터 위면 bowHighReachPermille 배)
  for (const q of s.squads) if (q.grp === 'bows') q.reach = kindReach(q.kind, bowDistance(elevationAt(s.map.cells, s.map.w, q.u, q.v, s.map.tableland), 0, s.mvp === 1, s.season === 1, false))
  // 겨눔 — 사거리 안의 가장 가까운 적 (도망치는 대는 안 친다)
  const aim = new Array<number>(n).fill(-1)
  for (const q of s.squads) {
    if (q.men <= 0 || q.sleep > 0 || q.flee === 1) continue
    const t = q.grp === 'bows' ? nearestFoe(s, q, (t, d) => inReach(s, q, t, d) && !covered(s, q, t)) : nearestFoe(s, q, t => touching(q, t) && bladeLine(s.map, q, t))
    if (t) aim[q.id] = t.id
  }
  // 맞쏘기 — 활은 사거리 안의 적 활 가운데 우리 편을 쏘고 있는 것을 앞줄보다 먼저 겨눈다 (알아서) · 맞쏘기 명령이면 적 활부터 (쏘든 안 쏘든)
  // 화살비 명령이면 가장 가까운 적 앞줄에 몰아 쏜다 (찍은 적이 있으면 아래 「적을 쳐라」가 그 적으로 바꾼다)
  const first = aim.slice()
  // 화살비(찍은 자리) — 그 자리 둘레 volleyRadiusCells 안의 적 대 가운데 찍은 곳에 가장 가까운 것 (닿으면)
  const focus = new Array<boolean>(n).fill(false)
  for (const q of s.squads) {
    if (q.men <= 0 || q.sleep > 0 || q.grp !== 'bows' || q.flee === 1) continue
    const ok = (t: Squad, d: number): boolean => inReach(s, q, t, d) && !covered(s, q, t)
    let t = nearestFoe(s, q, (t, d) => t.grp === 'bows' && (q.cmd === CMD_COUNTER || first[t.id]! >= 0) && ok(t, d))
    const at = q.order === ORD_VOLLEY && q.pressed === undefined ? q.orderAt : null
    if (at && dist2(q.u, q.v, at.u, at.v) <= sq(fieldBowDistance(s, q, at, true))) {
      const r2 = sq(P.field.volleyRadiusCells * P.field.unit)
      let best: Squad | null = null, bd = 0
      for (const e of s.squads) {
        if (e.side === q.side || e.men <= 0) continue
        const d = dist2(at.u, at.v, e.u, e.v)
        if (d <= r2 && canVolleyAt(s, q, e) && (best === null || d < bd || (d === bd && rankCmp(s, e, best) < 0))) { best = e; bd = d }
      }
      if (best) { t = best; focus[q.id] = true }
    }
    if (t) aim[q.id] = t.id
  }
  // 적을 쳐라 — 받은 적이 닿는 거리에 있으면 그 적을 먼저 친다 (활은 맞쏘기보다 먼저)
  for (const q of s.squads) {
    if (q.men <= 0 || q.sleep > 0 || q.foe < 0 || q.flee === 1) continue
    const t = s.squads[q.foe]!
    if (t.men > 0 && (q.grp === 'bows' ? inReach(s, q, t, dist2(q.u, q.v, t.u, t.v)) && !covered(s, q, t) : touching(q, t) && bladeLine(s.map, q, t))) aim[q.id] = t.id
  }
  // 직사 명령 — 열린 길(또는 바로 앞)의 적에게 곧게 몰아 쏜다 (찍은 적이 그 길에 있으면 그 적이 먼저)
  const straight = new Array<boolean>(n).fill(false)
  for (const q of s.squads) if (q.grp === 'bows' && q.order === ORD_DIRECT && q.shot !== undefined && s.squads[q.shot]!.men > 0) { aim[q.id] = q.shot; straight[q.id] = true }
  // 적장을 쏘는 활 — 받은 대는 늘, 아닌 대는 쏠 적 대가 없을 때 (그 틱엔 다른 대를 안 쏜다)
  for (const q of s.squads) {
    const h = s.heroes.find(h => h.side !== q.side)
    q.onHero = h && h.stun <= 0 && h.dash <= 0 && (q.hunt === 1 || (q.grp === 'bows' && aim[q.id]! < 0)) && hitsHero(s, q, h) ? 1 : undefined
    if (q.onHero && q.grp === 'bows') aim[q.id] = -1
  }
  // 불화살병 — 사람을 쏘면서, 나무로 된 것이 닿으면 그것도 태운다 (깎는 셈은 hitPieces · engineStrike).
  // 나무만 태우게 하면 그동안 적 활에 거저 맞아 목책 앞에서 활보다 못했다 (봇 40판 0% · 활 55% · 12-25)
  for (const q of s.squads) {
    if (q.kind !== 'firebow') continue
    const b = burnTarget(s, q)
    if (b) q.burn = b; else if (q.burn) delete q.burn
  }
  // 맞물림 상한 (52 §1-2) — 한 적 대를 칼날로 치는 대는 foeCapPerSquad 까지 (맞물린 대 → 몸이 가까운 차례 → 시작 자리) · 남는 대는 기다린다
  capMelee(s, aim)
  for (const q of s.squads) {
    if (q.men <= 0 || q.sleep > 0 || aim[q.id]! < 0) continue
    const e = s.squads[aim[q.id]!]!
    if (q.grp !== 'bows') contact[q.side] = true
    let v = mul(q.men * P.field.powerPerSec, K.grp[q.grp])
    if (q.kind === 'militia') v = mul(v, P.field.militiaPowerPermille)
    else if (q.kind === 'slinger' || q.kind === 'scout' || q.kind === 'firebow') v = mul(v, K[q.kind])
    if (q.grp === 'front') v = mul(v, q.stance === STANCE_CHARGE && groundAt(s.map, q.u, q.v) !== G_RIVER ? K.charge : q.stance === STANCE_HOLD ? K.hold : q.stance === STANCE_OPEN ? K.open : MILLI)
    if (q.grp === 'bows' && openFront[q.side]) v = mul(v, K.openVolley)
    if (q.grp === 'bows' && groundAt(s.map, q.u, q.v) === G_HIGH) v = mul(v, K.height)
    // 시험판(mvp): 화살은 기병을 잘 잡는다 (말은 큰 과녁) — 활에 정면으로 달려드는 기병은 닿기 전에 깎인다
    if (s.mvp === 1 && q.grp === 'bows' && e.grp === 'horse') v = mul(v, P.field.mvpArrowHorsePermille)
    // 시험판(mvp): 칼날 — 높은 터를 가진 편이 위에서 치면 세고 · 남의 높은 터를 오르며 치면 약하다
    if (s.mvp === 1 && q.grp !== 'bows' && s.map.highOwner >= 0) {
      const high = groundAt(s.map, q.u, q.v) === G_HIGH
      if (s.map.fort?.earth || s.map.fort?.hill) {
        if (high !== (groundAt(s.map, e.u, e.v) === G_HIGH)) v = mul(v, high ? P.field.mvpHighMeleePermille : P.field.mvpClimbMeleePermille)
      } else if (high) v = mul(v, q.side === s.map.highOwner ? P.field.mvpHighMeleePermille : P.field.mvpClimbMeleePermille)
    }
    // 세모 — 이긴 쪽은 세고 진 쪽이 받는 손실은 크다 (본편 tacTriUp/Down · tacTriTakeLose/Win)
    if (q.grp === 'front' && e.grp === 'front') {
      if (beats(q.stance, e.stance)) v = mul(mul(v, K.up), K.triTakeLose)
      else if (beats(e.stance, q.stance)) v = mul(mul(v, K.down), K.triTakeWin)
    }
    // 받는 배수 — 맞붙는 칼날에만 (화살비에는 받는 배수가 없다 · 화살은 방진에 세고 돌격에 약하다)
    if (e.grp === 'front' && q.grp !== 'bows') v = mul(v, e.stance === STANCE_CHARGE ? K.takenCharge : e.stance === STANCE_HOLD ? K.takenHold : MILLI)
    // 방패 벽 진의 방진은 덜 받는다 (화살·칼날 둘 다 · 52 §6-1 「버팀에 덤」)
    if (e.grp === 'front' && e.stance === STANCE_HOLD && s.lineup[e.side] === LINE_SHIELD) v = mul(v, P.field.lineShieldTakenPermille)
    if (e.grp === 'front' && q.grp === 'bows') v = mul(v, e.stance === STANCE_HOLD ? K.volleyHold : e.stance === STANCE_CHARGE ? K.volleyCharge : MILLI)
    if (e.grp === 'bows') v = mul(v, K.takenVolley)
    // 맞쏘기 명령 — 우리 활을 쏘는 적 활은 그 세기가 tacCounterCut 으로 꺾인다
    if (q.grp === 'bows' && e.grp === 'bows' && e.cmd === CMD_COUNTER && aim[e.id] === q.id) v = mul(v, K.counterCut)
    // 불화살은 나무 벽이 못 막아 준다 (벽째 탄다)
    if (q.grp === 'bows' && q.kind !== 'firebow' && wallCover(s,q,e)) v = mul(v,P.field.fortCoverPermille)
    if ((q.wet ?? 0) > 0 && !inWater(s, q)) v = mul(v, P.field.riverRecoverAttack)
    if (groundAt(s.map, e.u, e.v) === G_RIVER) v = mul(v, P.field.riverTakenPermille)
    const gq = groundAt(s.map, q.u, q.v)
    if (gq === G_RIVER) v = mul(v, P.field.riverAttackPermille)
    if (gq === G_SHALLOW || gq === G_FORD) v = mul(v, s.mvp === 1 ? P.field.mvpFordPermille : K.ford)
    // 숲 — 나무 사이에 선 대는 화살을 덜 맞고, 숲 안에서 치는 대는 줄이 흩어져 약하다 (기병은 더)
    if (q.grp === 'bows' && groundAt(s.map, e.u, e.v) === G_WOOD) v = mul(v, P.field.woodArrowTakenPermille)
    if (gq === G_WOOD) v = mul(v, q.grp === 'horse' ? P.field.woodHorseAttackPermille : P.field.woodAttackPermille)
    // 병종 상성 (51 §3) — 창 방진 > 기병 (기병이 방진을 치면 약하고, 방진이 기병을 치면 tacPunchHoldTake 배) · 기병 > 활 (tacFlank2)
    // 도끼는 자루가 짧아 방진을 서도 기병을 못 받아 낸다 (아래 두 줄과 들이침 막기에서 빠진다)
    if (q.grp === 'horse' && e.grp === 'front' && e.stance === STANCE_HOLD && e.kind !== 'axe') v = mul(v, P.field.horseVsHoldPermille)
    if (q.grp === 'front' && q.stance === STANCE_HOLD && e.grp === 'horse' && q.kind !== 'axe') v = mul(v, K.punchHold)
    if (q.grp === 'horse' && e.grp === 'bows') v = mul(v, K.horseBows)
    // 본편 병종 상성 (battle.ts BEATS · 화살에도) — 이기면 ×counterUp · 지면 ×counterDown (방패는 화살을 덜 맞고 쇠뇌는 방패를 뚫고 활은 창을 잘 잡는다)
    v = mul(v, kindMul(K, q.kind, e.kind))
    // 군대 편성 — 창·활이 주는 피해 · 방패가 받는 피해 (없으면 옛 판 그대로)
    if (s.formation !== undefined) v = formDamage(s.formation, q, e, v)
    if (s.arms !== undefined) v = armDamage(s.arms, q, e, v)
    // 화살비(찍은 자리)에 몰아 쏨 · 돌격 덤 (부딪힌 순간 chargeImpactPermille → chargeBonusSec 에 걸쳐 1)
    if (focus[q.id]) v = mul(v, P.field.volleyFocusPermille)
    if (straight[q.id]) v = mul(v, P.field.directPermille)
    // 장수 짝 (실험실만) — 창+활: 앞줄이 붙든 적에게 화살이 세다 · 활+기병: 맞은 때를 적어 둔다
    if (s.duo !== undefined && q.grp === 'bows' && v > 0) {
      const duo = s.duo[q.side]
      if (duo === 'pinned' && duoLive(s, e)) {
        v = mul(v, P.field.duoPinnedArrowPermille)
        if (s.tick % ticksOf(P.field.volleyEventSec) === 0) emit(s, { kind: 'duo', side: q.side, id: q.id, u: e.u, v: e.v, n: q.men, to: e.id })
      }
      if (duo === 'arrowHorse') e.arrowAt = s.tick
    }
    if (q.bonus > 0) v = mul(v, MILLI + idiv((P.field.chargeImpactPermille - MILLI) * q.bonus, Math.max(1, ticksOf(P.field.chargeBonusSec))))
    // 첫 칼 — 자는 대 · 깬 뒤 edgeSec 동안
    if (e.sleep > 0 || e.daze > 0) v = mul(v, K.edge)
    // 향 (52 §1-1) — 맞는 대가 보는 쪽 기준 앞 90° 는 정면(×1) · 뒤 90° 는 rearHitPermille · 나머지 옆은 sideHitPermille (칼날만 · 옆·뒤면 옆구리를 센다)
    let fl = false
    if (q.grp !== 'bows') {
      const k = hitArc(e, q)
      if (k > 0) { v = mul(v, k === 2 ? P.field.rearHitPermille : P.field.sideHitPermille); flanked[e.id]!++; fl = true 
        // 진 (52 §6-1) — 창 쐐기의 앞줄은 옆이 약하고 · 넓은 날개의 기병은 옆·뒤를 더 세게 친다
        if (e.grp === 'front' && s.lineup[e.side] === LINE_WEDGE) v = mul(v, P.field.lineWedgeSidePermille)
        if (q.grp === 'horse' && s.lineup[q.side] === LINE_WINGS) v = mul(v, P.field.lineWingsFlankPermille)
      }
    }
    if (q.grp === 'bows' && v <= 0) { aim[q.id] = -1; continue }
    // 군대 편성 활 둘 — 맞은 때를 적어 둔다 (formSlowSec 동안 느리다)
    if (q.grp === 'bows' && s.formation?.[q.side]?.slow === 1) e.slowAt = s.tick
    dmg[e.id]! += v
    if (fl) sideV[e.id]! += v
    hits[e.id]!.push(q.id, q.grp === 'bows' ? LOSS_ARROW : LOSS_BLADE, v)
    // 상성에 진 첫 화살 (활 → 창 · 쇠뇌 → 방패)
    if (q.grp === 'bows' && v > 0 && beatsKind(q.kind, e.kind)) counterShock(s, e, 'arrows')
  }
  for (const q of s.squads) if (q.men > 0 && q.lock >= 0) contact[q.side] = true
  // 지금 싸우는 상대 (읽기용 · 화면의 「공격 중」) — 친 적 → 맞물린 적 → 없음
  for (const q of s.squads) {
    q.aim = q.men > 0 && q.sleep <= 0 && aim[q.id]! >= 0 ? aim[q.id]! : q.lock
    if (q.grp === 'bows') {
      const target = s.squads[q.aim]
      q.direct = straight[q.id] || (s.map.rule !== 'sea' && target !== undefined && q.order !== ORD_VOLLEY && openFront[q.side] && directLane(s, q, target)) ? 1 : undefined
    }
  }
  // 활이 쏜다 (읽기용 · volleyEventSec 마다 한 줄)
  if (s.tick % ticksOf(P.field.volleyEventSec) === 0) {
    for (const q of s.squads) if (q.grp === 'bows' && q.men > 0 && q.sleep <= 0 && aim[q.id]! >= 0) { const e = s.squads[aim[q.id]!]!; emit(s, { kind: 'volley', side: q.side, id: q.id, u: e.u, v: e.v, n: q.men, to: e.id, how: beatsKind(q.kind, e.kind) ? HIT_GOOD : HIT_PLAIN, ...(q.direct ? { direct: 1 } : {}) }) }
  }
  // 장수의 칼 (같은 틱에 한꺼번에) · 버텨라 (곁의 우리 대가 받는 피해 배수)
  const toHero = heroStrike(s, dmg, hits)
  trapStrike(s, dmg, hits, K.perTickDen)
  engineStrike(s, dmg, hits, K.perTickDen)
  for (const q of s.squads) if (dmg[q.id]! > 0) dmg[q.id] = mul(dmg[q.id]!, standOf(s, q))
  for (const q of s.squads) {
    if (q.men <= 0) continue
    const men0 = q.men
    const num = dmg[q.id]! + q.rem
    const d = idiv(num, K.perTickDen)
    q.rem = num - d * K.perTickDen
    q.hp = Math.max(0, q.hp - d)
    q.men = menOf(q.hp)
    if (q.men < men0 && q.men > 0) fitBody(q)
    if (flanked[q.id]! > 0) { q.flank++; s.stats.moraleBy[q.side].flank += (idiv(q.flank * P.field.moraleLossFlankPerSec, P.field.hz) - idiv((q.flank - 1) * P.field.moraleLossFlankPerSec, P.field.hz)) * q.menMax }
    if (d > 0) hitMorale(s, q, d, hits[q.id]!, sideV[q.id]!)
    if (dmg[q.id]! > 0 && q.sleep > 0) { q.sleep = 0; q.daze = ticksOf(P.field.edgeSec) }
    if (men0 > q.men) lossEvents(s, q, men0 - q.men, hits[q.id]!)
  }
  afterHits(s, K, aim)
  hitPieces(s, K)
  breakCamps(s)
  // 장수 — 곁의 적 앞줄·기병 사람 수와 적장의 칼에 깎인다 · 쓰러지면 몇 초 못 움직인다 (죽지 않는다 · hero.ts)
  heroTakeHits(s, toHero)
  // 죽은 대를 가리키는 맞물림·목표는 그 틱에 푼다 (45 §2-19)
  for (const q of s.squads) {
    if (q.lock >= 0 && s.squads[q.lock]!.men <= 0) q.lock = -1
    if (q.target >= 0 && s.squads[q.target]!.men <= 0) q.target = -1
    if (q.foe >= 0 && s.squads[q.foe]!.men <= 0) q.foe = -1
  }
  // 도미노 — 도망치는 대 곁의 우리 대 사기가 깎인다
  panic(s)
  // 목책 문이 안 부서진 동안 그 안의 편은 잃은 몫에 덜 꺾인다 (본편 tacWallSteady). 부서진 뒤는 그때까지 덜 꺾인 몫(held)을 그대로 둔다
  // 장수 곁의 기운 — 곁의 우리 대는 이 틱에 꺾인 몫의 auraOf 만큼 덜 꺾인다 (calm 에 쌓는다 · 본편 「격려」의 자리 · 30 §6 규칙 2)
  const walled = [0, 1].map(side => s.map.pieces.some(p => p.owner === side && p.kind === 'gate' && p.hp > 0))
  const breakLine = m(P.realm.tacBreakMorale)
  const routed: Squad[] = []
  for (const q of s.squads) {
    const raw = rawLoss(q, walled[q.side]!)
    const drop = raw - raw0[q.id]!
    // 버팀 (stand) 중인 장수 곁의 대는 standSteadyPermille 이 덜 꺾인다 (곁의 기운과 겹치면 큰 쪽)
    if (drop > 0 && q.men > 0) q.calm += drop * (standing(s, q) ? Math.max(auraOf(s, q), P.field.standSteadyPermille) : auraOf(s, q))
    const before = q.morale
    // 되오른 몫(곁의 기운·큰 외침·버팀)은 처음 사기의 moraleCapPermille 까지만 — 넘는 몫은 쌓아 두지 않는다 (둘 다 외치면 사기가 안 내려가 때를 다 쓰던 판)
    const top = Math.min(MILLI, mul(q.morale0, P.field.moraleCapPermille)), want = q.morale0 - raw + idiv(q.calm, MILLI)
    if (want > top) q.calm -= (want - top) * MILLI
    q.morale = clamp(q.morale0 - raw + idiv(q.calm, MILLI), 0, MILLI)
    if (q.men > 0 && before * MILLI >= q.morale0 * breakLine && q.morale * MILLI < q.morale0 * breakLine) { emit(s, { kind: 'rout', side: q.side, id: q.id, u: q.u, v: q.v, n: q.men }); routed.push(q) }
  }
  // Nearby units react once when multiple allies break in the same instant.
  const nr2 = sq(P.field.routNeighborCells * P.field.unit)
  if (routed.length) for (const q of s.squads) if (q.men > 0 && q.flee === 0 &&
    routed.some(r => q !== r && q.side === r.side && dist2(q.u, q.v, r.u, r.v) <= nr2)) {
    addShock(s, q, P.field.routNeighborShock, 'domino')
  }
  return contact
}

/**
 * 사람을 잃어 꺾인 사기의 까닭 (stats.moraleBy · 천분율 × 사람) — 이 틱에 깎인 체력 d 의 몫(moraleLossLostShare)을 친 쪽의 몫대로 화살 · 칼날(정면) · 옆·뒤 · 장수로 나눈다.
 * 읽기용이다 (셈에 되먹이지 않는다)
 */
function hitMorale(s: FieldState, q: Squad, d: number, hit: readonly number[], sideV: number): void {
  let arrows = 0, blade = 0, hero = 0
  for (let i = 0; i < hit.length; i += 3) { const how = hit[i + 1]!, v = hit[i + 2]!; if (how === LOSS_ARROW) arrows += v; else if (how === LOSS_HERO || how === LOSS_ART) hero += v; else blade += v }
  const all = arrows + blade + hero
  if (all <= 0) return
  const amt = idiv(d * P.field.moraleLossLostShare, MILLI)
  const by = s.stats.moraleBy[q.side]
  by.arrows += idiv(amt * arrows, all); by.hero += idiv(amt * hero, all)
  by.flank += idiv(amt * sideV, all); by.melee += idiv(amt * (blade - sideV), all)
}

/** 꺾인 사기의 바탕 (천분율) — 잃은 몫(목책 문이 서 있으면 덜) + 충격 + 옆구리 */
function rawLoss(q: Squad, walled: boolean): number {
  const lost0 = lostOf(q)
  const lost = walled ? steadied(lost0) : lost0 - q.held
  return lost + q.shock + idiv(q.flank * P.field.moraleLossFlankPerSec, P.field.hz)
}

/**
 * loss 사건 — 이 틱에 실제로 줄어든 사람 수(drop)를 친 쪽마다 몫대로 나눈다 (내림 뒤 남은 사람은 몫이 큰 차례 · 동점은 먼저 친 차례).
 * 읽기용이다 (셈에 되먹이지 않는다).
 */
function lossEvents(s: FieldState, q: Squad, drop: number, hit: readonly number[]): void {
  const k = hit.length / 3
  if (k === 0) return
  let total = 0
  for (let i = 0; i < k; i++) total += hit[i * 3 + 2]!
  if (total <= 0) return
  const share = new Array<number>(k), frac = new Array<number>(k)
  let given = 0
  for (let i = 0; i < k; i++) { const x = drop * hit[i * 3 + 2]!; share[i] = idiv(x, total); frac[i] = x - share[i]! * total; given += share[i]! }
  const order = Array.from({ length: k }, (_, i) => i).sort((a, b) => frac[b]! - frac[a]! || a - b)
  for (let j = 0; j < drop - given; j++) share[order[j % k]!]!++
  for (let i = 0; i < k; i++) {
    if (share[i]! <= 0) continue
    const src = hit[i * 3]!
    const by = src >= 0 ? s.squads[src]!.side : (-1 - src) as 0 | 1
    s.stats.killed[by] += share[i]!; s.stats.lost[q.side] += share[i]!
    emit(s, { kind: 'loss', side: src >= 0 ? s.squads[src]!.side : (-1 - src) as 0 | 1, id: src >= 0 ? src : -1, u: q.u, v: q.v, n: share[i]!, to: q.id, how: hit[i * 3 + 1]! })
  }
}

/** 편의 사람 수(남은) · 처음 · 사기(처음 사람 수 가중 평균 — 한 대가 몰살돼도 편 사기가 되오르지 않는다) */
export function sideTotals(s: FieldState, side: 0 | 1): { men: number; menMax: number; morale: number; morale0: number } {
  let men = 0, menMax = 0, mw = 0, m0 = 0
  for (const q of s.squads) {
    if (q.side !== side) continue
    menMax += q.menMax
    // 시험판은 편에서 가장 높은 처음 사기를 기준으로 (사기가 낮게 시작하는 장정·뒤에 온 원군이 기준을 흔들지 않게)
    m0 = s.mvp === 1 ? Math.max(m0, q.morale0) : q.morale0
    men += q.men
    // 달아나는 대는 싸움에서 빠진 몫이다 — 사기를 fleeCountPermille 만 센다 (달아난 대가 멀리서 편 사기를 받쳐 끝나지 않던 판 · 판의 법칙 묶음)
    // 시험판(mvp)은 달아나는 대를 mvpFleeCountPermille 만 센다 (뒤가 뚫려 달아난 활이 편 사기에서 빠진다)
    mw += q.menMax * (q.flee === 1 ? mul(q.morale, s.mvp === 1 ? P.field.mvpFleeCountPermille : P.field.fleeCountPermille) : q.morale)
  }
  return { men, menMax, morale: menMax > 0 ? idiv(mw, menMax) : 0, morale0: m0 }
}

/** 편 사기 — 처음 사기에 견준 천분율 (끝 판정과 같은 셈 · 달아나는 대는 fleeCountPermille 만 · 투지·적 AI 가 읽는다) */
export function sideMorale(s: FieldState, side: 0 | 1): number {
  const t = sideTotals(s, side)
  return t.morale0 > 0 ? idiv(t.morale * MILLI, t.morale0) : 0
}

/** A campaign reserve arriving before the rout would finish can still contest the field. */
function reserveImminent(s: FieldState, side: 0 | 1): boolean {
  const deadline = s.tick + ticksOf(P.field.sideBreakSec)
  return s.reinf?.some(r => {
    if (r.side !== side || r.morale0 === undefined || r.done || r.tick < 0 || r.tick > deadline) return false
    if (!r.rescue) return true
    return lineUnderPressure(s, side) &&
      Math.max(r.tick, (r.pressureSince ?? s.tick + 1) + ticksOf(RESCUE_READY_SEC)) <= deadline
  }) ?? false
}

/** 끝 판정 — 사기가 문턱 아래로 가거나 병력이 줄면 편이 무너진다. */
function judge(s: FieldState): void {
  const downs: [number, number] = [0, 0]   // 0 = 안 무너짐 · 1 = 사람 · 2 = 사기
  const tot = [sideTotals(s, 0), sideTotals(s, 1)]
  for (const side of [0, 1] as const) if (s.squads.some(q => q.side === side && q.men > 0 && q.flee === 0 && q.grp !== 'bows')) s.bladeTick[side] = s.tick
  for (const side of [0, 1] as const) {
    const t = tot[side]!
    if (t.morale0 > 0 && t.morale * MILLI < t.morale0 * m(P.realm.tacBreakMorale)) downs[side] = 2
    else if (t.men * MILLI < t.menMax * m(P.realm.tacBreakMen)) downs[side] = 1
    // 칼 든 대(앞줄·기병)가 breakNoBladesSec 내내 다 달아났거나 없으면 편이 무너진다 — 활만 남아 서로 쏘며 때를 다 쓰던 판 (2차)
    else if (P.field.breakNoBladesSec > 0 && s.tick - s.bladeTick[side] >= ticksOf(P.field.breakNoBladesSec)) downs[side] = 2
  }
  // 편이 무너짐 (검수 B5) — 문턱 아래로 간 틱에 sideBreak 하나 · 그 뒤 sideBreakSec 동안 그 편의 대가 모두 달아나고(armyTick) 나서 끝난다
  for (const side of [0, 1] as const) {
    if (downs[side] === 0 || s.breakTick[side] >= 0 || reserveImminent(s, side)) continue
    s.breakTick[side] = s.tick; s.breakWhy[side] = downs[side]
    const c = sideCenter(s, side)
    emit(s, { kind: 'sideBreak', side, id: -1, u: c.u, v: c.v, n: downs[side] })
  }
  const b0 = s.breakTick[0], b1 = s.breakTick[1]
  if (b0 < 0 && b1 < 0) return
  const first = b0 < 0 ? b1 : b1 < 0 ? b0 : Math.min(b0, b1)
  if (s.tick - first < ticksOf(P.field.sideBreakSec)) return
  // 그사이 다른 편도 무너졌으면 비김 — 두 막대가 다 0 인데 한 틱 먼저 무너졌다고 지던 것 (형 12-14 「동시에 사기 0 되면 무승부 아닌가?」)
  if (b0 >= 0 && b1 >= 0) { s.end = s.breakWhy[0] === 2 || s.breakWhy[1] === 2 ? 'morale' : 'men'; s.winner = -1; return }
  // 먼저 무너진 편이 진다 · 끝 까닭은 편 차례에 안 기댄다 — 먼저 무너진 어느 편이든 사기로 무너졌으면 사기
  const loser = b0 >= 0 ? 0 : 1
  s.end = s.breakWhy[loser] === 2 ? 'morale' : 'men'; s.winner = loser === 0 ? 1 : 0
}

/** 편의 산 대 가운데 (없으면 진영 자리 · u 는 편마다 반대로 반올림) */
function sideCenter(s: FieldState, side: 0 | 1): Point {
  let su = 0, sv = 0, n = 0
  for (const q of s.squads) if (q.side === side && q.men > 0) { su += q.u; sv += q.v; n++ }
  return n > 0 ? { u: avgU(su, n, side), v: idiv(sv, n) } : { u: campU(s, side), v: campV(s, side) }
}

/** 때를 다 썼을 때 — 남은 세기(사람 × 사기)의 몫이 tacWinShare 위인 쪽이 이긴다 (아래쪽은 1 - 이것) · 그 사이는 비김 */
function judgeTime(s: FieldState): void {
  const p = [0, 1].map(side => { const t = sideTotals(s, side as 0 | 1); return t.men * t.morale })
  const all = p[0]! + p[1]!
  s.winner = all <= 0 ? -1 : p[0]! * MILLI > all * m(P.realm.tacWinShare) ? 0 : p[1]! * MILLI > all * m(P.realm.tacWinShare) ? 1 : -1
}

/** 편의 행군 걸음 (단위/초) — 산 대 가운데 가장 느린 무리의 걸음 (칼날이 닿기 전에는 맡긴 대가 이 걸음으로 같이 간다 · 44 §2-5) */
function marchSpeed(s: FieldState, side: 0 | 1): number {
  let sp = Infinity
  for (const q of s.squads) if (q.side === side && q.men > 0) sp = Math.min(sp, squadSpeed(q))
  return sp
}

/** 관성은 진행 방향을 따른다. 직각 이상 틀면 지난 비탈에서 붙은 속도를 쓸 수 없다. */
function carriedMomentum(q: Squad, toward: Point): number {
  if (!q.slopeMomentum || q.slopeDir === undefined) return 0
  const dir = nearestDir(toward.u - q.u, toward.v - q.v)
  if (dir < 0) return 0
  const turn = Math.abs(dir - q.slopeDir)
  const steps = Math.min(turn, HERO_DIRS - turn)
  return idiv(q.slopeMomentum * Math.max(0, 4 - steps), 4)
}

function cavalryStep(s: FieldState, q: Squad, p: Point): void {
  const terrain = groundAt(s.map, p.u, p.v)
  if (q.flee || q.shoveN > 0 || q.wet || terrain === G_FORD || terrain === G_RIVER || terrain === G_SHALLOW || terrain === G_MUD) {
    q.slopeMomentum = 0
    return
  }
  const du = p.u - q.u, dv = p.v - q.v
  const distance = isqrt(du * du + dv * dv)
  if (!distance) { q.slopeMomentum = 0; return }
  const from = elevationAt(s.map.cells, s.map.w, q.u, q.v, s.map.tableland), to = elevationAt(s.map.cells, s.map.w, p.u, p.v, s.map.tableland)
  const previous = carriedMomentum(q, p)
  if (from === to && !previous) { q.slopeMomentum = 0; return }
  // On a sustained descent gravity continues to accelerate the horse. The
  // full coasting drag applies once it reaches level ground or counter-slope.
  const descending = from > to && (s.map.elevations || s.map.tableland !== undefined)
  const drag = Math.max(1, idiv(distance * MILLI, P.field.unit * P.field.horseCoastCells * (descending ? 4 : 1)))
  const remaining = Math.sign(previous) * Math.max(0, Math.abs(previous) - drag)
  q.slopeMomentum = clamp(remaining + 2 * (from - to), -MILLI, MILLI)
  q.slopeDir = nearestDir(du, dv)
}

export function stepField(s: FieldState, inputs: readonly FieldInput[] = NO_INPUTS): void {
  if (s.end !== null) return
  pruneEvents(s)
  // 한 틱에 받는 입력은 inputPerTickMax 까지 (도배 방지 · 눈에 안 보이는 하나뿐) — 받은 것만 세므로 기록 재생도 같은 것을 받는다
  const took = s.log.accepted.length
  for (const i of inputs) {
    if (i.tick !== s.tick) continue
    if (i.op !== OP_RETREAT && s.log.accepted.length - took >= P.field.inputPerTickMax) { s.log.dropped++; continue }
    applyInput(s, i)
    if (s.end !== null) return
  }
  arriveReinf(s)
  const retick = s.tick % Math.max(1, idiv(P.field.retargetMs * P.field.hz, MILLI)) === 0
  armyTick(s, retick || s.log.accepted.length > took)
  if (retick) retarget(s)
  defenseTick(s)
  engineTick(s)
  engineOrders(s)
  updateFortGates(s)
  shoves(s)
  const K = kit()
  if (s.map.river) {
    const middle = (s.map.river.lo + s.map.river.hi) * P.field.unit / 2
    for (const q of s.squads) {
      if (q.officer?.role !== 'river' || q.guidedCrossing === 3 || q.men <= 0 || q.flee) continue
      const bank = q.u < middle ? 1 : 2
      if (inWater(s, q)) {
        if (q.guidedCrossing !== undefined) continue
        recordSupport(s, q, s.tick)
        q.guidedCrossing = bank
      } else if (q.guidedCrossing !== undefined) {
        if (q.guidedCrossing === bank) delete q.guidedCrossing
        else { q.guidedCrossing = 3; q.wet = 0 }
      }
    }
  }
  recoverCrossing(s)
  const contact = fight(s, K)
  const bank = banks(s)
  const march = [marchSpeed(s, 0), marchSpeed(s, 1)]
  // 걸음은 모두 같은 틱 처음 자리에서 정하고 한꺼번에 옮긴다 (id 차례로 옮기면 먼저 도는 편이 뒤 편의 멈춤 판단을 바꿔 쏠린다)
  const run = new Array<boolean>(s.squads.length).fill(false)
  const moves: Array<Point | null> = s.squads.map(q => {
    if (!q.goal || q.men <= 0 || q.sleep > 0 || q.snag) return null
    if (q.lock >= 0 && q.manual === 0) return null
    if (q.manual === 0 && q.target >= 0) {
      const e = s.squads[q.target]!
      if ((q.grp === 'bows' ? inReach(s, q, e, dist2(q.u, q.v, e.u, e.v)) : touching(q, e)) && (q.grp === 'bows' || bladeLine(s.map, q, e))) return null
    }
    // 같이 닿기 — 맡긴 대는 제 편 칼날이 닿기 전까지 가장 느린 무리 걸음으로 간다 (기병 혼자 먼저 닿지 않게 · 「적을 쳐라」를 받은 대는 제 걸음)
    // 장수를 따르는 편은 진 자리로 제 걸음 · 돌격·옆치기 들이침은 달리고 무너진 대는 도망친다 (army.ts runMul)
    const fol = follows(s, q.side)
    const base = q.manual === 0 && q.foe < 0 && !q.hunt && !fol && !contact[q.side] ? Math.min(squadSpeed(q), march[q.side]!) : squadSpeed(q)
    const rm = inWater(s,q) || (q.wet??0)>0 ? MILLI : fol || mvpRider(s, q) ? runMul(s, q) : MILLI
    run[q.id] = rm > MILLI
    const raw = s.map.river ? riverMoveGoal(s, q, detour(s, q, q.goal)) : q.goal
    const goal = fortGoal(s,q,raw)
    const horse = q.grp === 'horse'
    const carry = horse && !q.flee && !q.wet && !q.shoveN ? carriedMomentum(q, goal) : 0
    const speed0 = mul(mul(mul(base, rm), MILLI + mul(carry, P.field.horseSlopeSpeedPermille)), onCaltrops(s, q) ? P.field.caltropSpeedPermille : MILLI)
    const speed = s.formation === undefined ? speed0 : mul(speed0, formSpeed(s.formation, s, q))
    // A mixed reserve's cavalry advances with its infantry until the front makes contact.
    const screen = horse && q.order === ORD_ATTACK && lateSquad(s, q) && s.reinf?.some(r => r.morale0 !== undefined) &&
      q.foe >= 0 && reserveScreen(s, q)
    if (screen) {
      run[q.id] = false
      const enemy = s.squads[q.foe]!
      if (boxGap2At(q, q.u, q.v, enemy) <= sq(P.field.unit * P.field.supportCells)) return null
    }
    let aided = false
    const climbSupport = q.grp === 'front' && canSupport(s, q, 'mountain') ? () => { aided = true } : undefined
    const guideCrossing = !!s.map.river && q.officer?.role === 'river' && q.guidedCrossing !== 3 && !q.flee
    const p = walk(s, K, q.side, q.u, q.v, routeGoal(s.map, q, goal), perTickAt(screen ? Math.min(speed, speedPerSec('front')) : speed, s.tick), horse, climbSupport, guideCrossing)
    // 몸 — 적 몸 앞 가장자리에서 멈추고 우리 몸과는 겹치지 않게 (틱 처음 자리 기준 · 차례에 안 기댄다)
    const moved = bodyStep(s, q, p)
    if (aided && moved && (moved.u !== q.u || moved.v !== q.v) && holdOk(s, q, moved.u, moved.v, bank)) {
      recordSupport(s, q, s.tick + 1)
    }
    return moved
  })
  for (const q of s.squads) {
    const p = moves[q.id]
    if (p && holdOk(s, q, p.u, p.v, bank)) {
      // 도움닫기 — 달리는 동안 간 거리 (부딪히면 fight 가 0 으로)
      if (run[q.id]) { const d2 = dist2(q.u, q.v, p.u, p.v); q.ran += isqrt(d2) } else if (q.order !== ORD_CHARGE && q.order !== ORD_FLANK) q.ran = 0
      if (q.grp === 'horse') cavalryStep(s, q, p)
      else if (run[q.id] && (s.map.fort?.earth || s.map.fort?.hill) && groundAt(s.map, q.u, q.v) !== G_HIGH && groundAt(s.map, p.u, p.v) === G_HIGH) q.ran = 0
      q.u = p.u; q.v = p.v
    } else if (q.slopeMomentum) q.slopeMomentum = 0
  }
  unstack(s, bank)
  for (const q of s.squads) if (q.formation && ((q.post === undefined && (q.manual !== 1 || q.order !== ORD_MOVE)) || q.flee === 1)) {
    delete q.formation
    if (q.men > 0) fitBody(q)
  }
  turnFaces(s)
  for (const q of s.squads) {
    if (q.sleep > 0) q.sleep--
    if(inWater(s,q))q.ran=0
    if (q.daze > 0) q.daze--
    if (q.snag && --q.snag <= 0) delete q.snag
  }
  heroMove(s, K, side => sideAsleep(s, side))
  if (s.duelLocked) {
    const [me, foe] = s.heroes
    if (!me || !foe || dist2(me.u, me.v, foe.u, foe.v) > sq(DUEL_RELEASE_CELLS * P.field.unit)) delete s.duelLocked
  }
  gritTick(s, side => sideMorale(s, side))
  s.tick++
  judge(s)
  objectiveTick(s)
  if (s.end === null && s.tick >= P.field.timesMax * timeTicks()) { s.end = 'time'; judgeTime(s) }
}

/** 입력 열로 끝까지 돌린다 — 기록 재생과 헤드리스 시험이 쓰는 길 */
export function runField(setup: LiveSetup, inputs: readonly FieldInput[] = NO_INPUTS, maxTicks = Infinity): FieldState {
  const s = createField(setup)
  // 틱이 정수가 아닌 입력은 어느 틱에도 안 걸리므로 먼저 버리고 센다 (정렬을 망가뜨려 뒤 입력이 사라지지 않게 · 45 §2-19)
  const good = inputs.filter(x => Number.isInteger(x.tick))
  s.log.dropped += inputs.length - good.length
  // 같은 틱 입력은 받은 차례를 지킨다 (정렬이 안정적이지 않은 엔진에서도 같게 둘째 열쇠로 원래 차례)
  const byTick = good.map((x, k) => ({ x, k })).sort((a, b) => a.x.tick - b.x.tick || a.k - b.k).map(o => o.x)
  let k = 0
  while (s.end === null && s.tick < maxTicks) {
    let j = k
    while (j < byTick.length && byTick[j]!.tick === s.tick) j++
    stepField(s, k === j ? NO_INPUTS : byTick.slice(k, j))
    while (k < byTick.length && byTick[k]!.tick < s.tick) k++
  }
  return s
}

/** 무리의 산 대 가운데 (없으면 진영 자리) */
export function groupCenter(s: FieldState, side: 0 | 1, g: Grp): Point {
  let su = 0, sv = 0, n = 0
  for (const q of s.squads) if (q.side === side && q.grp === g && q.men > 0) { su += q.u; sv += q.v; n++ }
  return n > 0 ? { u: avgU(su, n, side), v: idiv(sv, n) } : { u: campU(s, side), v: campV(s, side) }
}


/**
 * 입력 없는 장수 (장수를 따르는 편) — 가장 가까운 적 대 쪽으로 가되 aiHeroHoldCells 앞에서 선다 (앞줄이 장수 앞에 서서 맞붙는다).
 * 적이 없으면 제자리.
 */
function aiHeroGoal(s: FieldState, h: Hero): Point | null {
  // 적 앞줄(없으면 산 적 전부)의 가운데 쪽으로 — 앞뒤(u)로 aiHeroHoldCells 앞에서 선다 (적 줄의 틈으로 파고들지 않게 대 하나가 아니라 가운데를 본다)
  const foes = s.squads.filter(q => q.side !== h.side && q.men > 0 && q.flee === 0)
  const fr = foes.filter(q => q.grp === 'front')
  const use = fr.length > 0 ? fr : foes
  if (use.length === 0 || !alarmed(s, h.side)) return null
  const cu = avgU(use.reduce((a, q) => a + q.u, 0), use.length, h.side), cv = idiv(use.reduce((a, q) => a + q.v, 0), use.length)
  const r = P.field.aiHeroHoldCells * P.field.unit, f = fwd(h.side)
  // 제 앞줄을 앞지르지 않는다 — 진 기준점(앞줄 가운데)보다 (followFrontCells − anchorSlackCells − 1) 칸 뒤까지만 (기준점이 그만큼 앞서 장수를 끌어간다)
  const F = s.anchor[h.side * 3]!
  const cap = F.u - f * P.field.unit * Math.max(0, P.field.followFrontCells - P.field.anchorSlackCells - 1)
  const u = (cu - f * r - cap) * f > 0 ? cap : cu - f * r
  return (u - h.u) * f > 0 ? { u, v: cv } : null
}

/** 앞줄 돌격 · 기병 옆치기 들이침인가 (도움닫기 덤을 받는 대) */
const runner = (s: FieldState, q: Squad): boolean => (q.grp === 'front' && q.order === ORD_CHARGE) || (q.grp === 'horse' && q.order === ORD_FLANK && q.target >= 0 && flankStep(s, q, s.squads[q.target]!).strike) || mvpRider(s, q)
/** 적을 지정한 기병 돌격은 양쪽 원군과 사람이 내린 공격 명령에 같은 도움닫기를 쓴다. */
function reserveScreen(s: FieldState, horse: Squad): boolean {
  const target = s.squads[horse.foe]!
  const front = s.squads.filter(q => q.side === horse.side && q.id >= s.base! &&
    q.grp === 'front' && q.orderTick === horse.orderTick && q.foe === horse.foe && q.men > 0 && !q.flee)
  return front.length > 0 && !front.some(q =>
    touching(q, target) && bladeLine(s.map, q, target) ||
    q.lock >= 0 && boxGap2At(q, q.u, q.v, target) <= sq(P.field.unit * P.field.supportCells))
}

export const mvpRider = (s: FieldState, q: Squad): boolean => s.mvp === 1 && q.grp === 'horse' && q.order === ORD_ATTACK && q.foe >= 0

/**
 * 돌격의 쾅 (51 §8) — 도움닫기(chargeMinRunCells · flankMinRunCells)를 한 대가 겨눈 적의 맞붙는 거리에 들면 한 번:
 * 맞음 → 맞은 대가 pushFrontCells · pushHorseCells 밀려나고 친 대에 덤(chargeBonusSec) · impact how 1 /
 * 기병이 방진에 막힘 → 친 대가 bounceCells 튕겨 나고 사기 blockedShock · impact how 2. 돌려주는 값: 이 틱에 쾅을 적은 대.
 */
function runImpacts(s: FieldState, dmg: number[], hits: number[][], perTickDen: number): boolean[] {
  const out = new Array<boolean>(s.squads.length).fill(false)
  // 밀어내기는 모두 정한 뒤 한꺼번에 (판 차례에 안 기댄다 — 미는 대·친 대의 시작 자리 차례로)
  const shoves: Array<{ mover: Squad; from: Point; len: number; by: Squad }> = []
  const repulsed: Squad[] = []
  const bank = banks(s)
  for (const q of s.squads) {
    // 군대 편성 기병 둘 — 한 번 더 들이받을 때를 놓치면(그사이 떨어졌으면) 사라진다
    if (q.again !== undefined && s.tick > q.again + ticksOf(P.field.formAgainSec)) delete q.again
    if (inWater(s,q) || (q.wet??0)>0 || q.men <= 0 || q.flee === 1 || !runner(s, q) || q.target < 0) continue
    const e = s.squads[q.target]!
    if (e.men <= 0 || !touching(q, e) || !bladeLine(s.map, q, e)) continue
    const min = (q.grp === 'front' ? P.field.chargeMinRunCells : P.field.flankMinRunCells) * P.field.unit
    // 시험판(mvp): 오르막(남의 높은 터 위)에서는 도움닫기가 안 된다
    const uphill = q.grp !== 'horse' && s.mvp === 1 && s.map.highOwner >= 0 && (s.map.fort?.earth || s.map.fort?.hill
      ? groundAt(s.map, q.u, q.v) !== G_HIGH && groundAt(s.map, e.u, e.v) === G_HIGH
      : q.side !== s.map.highOwner && groundAt(s.map, q.u, q.v) === G_HIGH)
    const momentum = q.grp === 'horse' ? carriedMomentum(q, e) : 0
    q.slopeMomentum = 0
    // 군대 편성 기병 둘 — 들이받고 formAgainSec 뒤, 아직 붙어 있으면 도움닫기 없이 한 번 더
    const echo = q.again !== undefined && s.tick >= q.again
    if ((q.ran < min && !echo) || uphill || groundAt(s.map, q.u, q.v) === G_RIVER) { q.ran = 0; continue }
    if (q.again !== undefined) delete q.again
    q.ran = 0
    out[q.id] = true
    // 방진이거나 긴 창이면 기병 들이침이 막힌다 (긴 창은 방진이 아니어도 · C2 병종)
    // 시험판(mvp) 기병: 닿는 쪽(hitArc 0 앞 · 1 옆 · 2 뒤)으로 갈린다 — 기병을 이기는 병종(창)의 정면이면 막혀 튕긴다
    const rider = mvpRider(s, q), arc = rider ? hitArc(e, q) : 0
    // 장수 짝 (실험실만) — 활+기병: 화살에 흐트러진 적은 정면·방진에서도 못 막는다 · 창+기병: 앞줄이 붙든 적의 옆·뒤 (방진이어도 앞을 막느라 못 막는다)
    const loose = q.grp === 'horse' && s.duo?.[q.side] === 'arrowHorse' && duoLive(s, e)
    const anvil = q.grp === 'horse' && arc > 0 && s.duo?.[q.side] === 'anvil' && duoLive(s, e)
    // 군대 편성 창 둘 — 창병은 옆에서 오는 기병도 막아 낸다 (등은 못 막는다)
    const brace = q.grp === 'horse' && (e.kind === 'spear' || e.kind === 'pike') && s.formation?.[e.side]?.brace === 1 && hitArc(e, q) < 2
    const blocked = !loose && !anvil && ((q.grp === 'horse' && e.grp === 'front' && ((e.stance === STANCE_HOLD && e.kind !== 'axe') || e.kind === 'pike')) || (rider && arc === 0 && beatsKind(e.kind, q.kind)) || brace)
    if (!blocked && !echo && q.grp === 'horse' && s.formation?.[q.side]?.again === 1) q.again = s.tick + ticksOf(P.field.formAgainSec)
    const mover = blocked ? q : e
    const away = blocked ? e : q
    const downhill = !blocked && momentum >= 200
    const slopeGain = downhill ? mul(momentum, P.field.mvpDownhillShockPermille - MILLI) : 0
    const push = mul((blocked ? P.field.bounceCells : q.grp === 'horse' ? P.field.pushHorseCells : P.field.pushFrontCells) * P.field.unit, MILLI + slopeGain)
    shoves.push({ mover, from: { u: away.u, v: away.v }, len: push, by: q })
    if (blocked) {
      addShock(s, q, P.field.blockedShock, 'melee')
      if (rider) repulsed.push(q)
    } else { q.bonus = ticksOf(P.field.chargeBonusSec); const base = q.grp === 'horse' ? (rider && arc > 0 && e.grp === 'bows' ? P.field.mvpBowFlankShock : P.field.flankHitShock) : s.lineup[q.side] === LINE_WEDGE ? mul(P.field.chargeHitShock, P.field.lineWedgeShockPermille) : P.field.chargeHitShock
      // 시험판(mvp): 높은 터에서 낮은 데로 내리치면 쾅이 mvpDownhillShockPermille 배
      const down = q.grp !== 'horse' && s.mvp === 1 && groundAt(s.map, q.u, q.v) === G_HIGH && groundAt(s.map, e.u, e.v) !== G_HIGH
      addShock(s, e, mul(anvil ? mul(base, P.field.duoAnvilShockPermille) : base, down ? P.field.mvpDownhillShockPermille : MILLI + slopeGain), q.grp === 'horse' ? 'flank' : 'melee')
      if (downhill) {
        const extra = mul(Math.min(q.men, e.men) * P.field.horseImpactLossPermille, momentum) * perTickDen
        dmg[e.id]! += extra
        hits[e.id]!.push(q.id, LOSS_IMPACT, extra)
      }
    }
    // 들이받는 순간 그 자리에서 쓰러진다 (12-21): 막히면 들이받은 기병이 · 뚫리면 맞은 대가 — 작은 쪽 사람 수에 비례
    const kill0 = blocked ? (q.grp === 'horse' ? P.field.impactBlockedLossPermille : 0) : q.grp === 'horse' ? (arc > 0 ? P.field.impactHorseFlankLossPermille : P.field.impactHorseLossPermille) : P.field.impactFrontLossPermille
    const kill1 = blocked ? kill0 : loose ? mul(kill0, P.field.duoMarkLossPermille) : anvil ? mul(kill0, P.field.duoAnvilLossPermille) : kill0
    // 군대 편성 기병 자리 — 빨라진 만큼 뚫을 때 더 세게 들이받는다 (속도 배수 그대로)
    const kill = !blocked && q.grp === 'horse' && s.formation?.[q.side] ? mul(kill1, s.formation[q.side]!.horseSpeed) : kill1
    if (kill > 0) {
      // 척후의 들이침은 가볍다 (사람 하나의 세기만큼)
      const own = !blocked && q.kind === 'scout' ? m(P.realm.scoutPower) : MILLI
      const hurt = blocked ? q : e, by = blocked ? e : q
      // 기병이 뚫으면 들이받은 기병 수만큼 쓸어 간다 (맞은 대의 impactMaxSharePermille 까지) · 나머지는 두 대 가운데 작은 쪽 기준
      const extra = (!blocked && q.grp === 'horse' ? Math.min(mul(q.men * kill, own), e.men * P.field.impactMaxSharePermille) : Math.min(q.men, e.men) * kill) * perTickDen
      dmg[hurt.id]! += extra
      hits[hurt.id]!.push(by.id, LOSS_IMPACT, extra)
    }
    // 시험판(mvp): 기병이 활을 들이치면 그 둘레 mvpBowPanicCells 의 같은 편 활도 사기 mvpBowPanicShock 를 잃는다 (뒷줄이 통째로 흔들린다)
    if (!blocked && rider && arc > 0 && e.grp === 'bows') for (const o of s.squads) if (o !== e && o.side === e.side && o.grp === 'bows' && o.men > 0 && dist2(o.u, o.v, e.u, e.v) <= sq(P.field.mvpBowPanicCells * P.field.unit)) addShock(s, o, P.field.mvpBowPanicShock, 'domino')
    emit(s, { kind: 'impact', side: q.side, id: q.id, u: idiv(q.u + e.u, 2), v: idiv(q.v + e.v, 2), n: q.men + e.men, to: e.id, how: blocked ? HIT_BLOCKED : HIT_GOOD, ...(downhill ? { downhill: 1 } : {}) })
    if (loose || anvil) emit(s, { kind: 'duo', side: q.side, id: q.id, u: e.u, v: e.v, n: q.men, to: e.id })
    // 옆·뒤로 닿은 쾅은 있는 옆치기 표(flankHit)로 읽힌다
    if (!blocked && rider && arc > 0) { s.stats.flankHits[q.side]++; emit(s, { kind: 'flankHit', side: q.side, id: q.id, u: e.u, v: e.v, n: q.men, to: e.id }) }
  }
  // An ally only sees a charge repulsed nearby, once for simultaneous impacts.
  const shockRadius2 = sq(P.field.routPanicCells * P.field.unit)
  if (repulsed.length) for (const q of s.squads) if (q.men > 0 && q.flee === 0 &&
    repulsed.some(r => r !== q && r.side === q.side && dist2(r.u, r.v, q.u, q.v) <= shockRadius2)) {
    addShock(s, q, P.field.mvpRepulseShock, 'domino')
  }
  // 다른 대를 미는 것끼리는 서로 안 걸린다 — 같은 대를 여럿이 밀 때만 친 대의 시작 자리 차례 (같은 편끼리라 거울·차례에 안 기댄다)
  shoves.sort((a, b) => a.mover === b.mover ? rankCmp(s, a.by, b.by) : a.mover.id - b.mover.id)
  for (const x of shoves) shove(s, x.mover, x.from, x.len, bank)
  return out
}

/** mover 를 from 에서 멀어지는 쪽으로 len 만큼 민다 (막힘 칸·물가·지키는 한계는 지금 걸음 규칙 그대로 · 걸음을 나눠 찍는다) */
export function shove(s: FieldState, mover: Squad, from: Point, len: number, bank: readonly [number | null, number | null]): void {
  let du = mover.u - from.u, dv = mover.v - from.v
  if (du === 0 && dv === 0) du = -fwd(mover.side)
  const d2 = du * du + dv * dv, root = isqrt(d2), l = root * root === d2 ? root : root + 1
  // 밀림은 shoveTicks 틱에 나눠 옮긴다 (shoveStep · 3차) — 여기서는 남은 몫만 쌓는다
  mover.shoveU += idiv(du * len, Math.max(1, l)); mover.shoveV += idiv(dv * len, Math.max(1, l))
  mover.shoveN = Math.max(1, P.field.shoveTicks)
  if (P.field.shoveTicks <= 1) shoveStep(s, mover, bank)
}

/** 밀림 한 틱 몫 — 남은 거리를 남은 틱으로 나눠 대 모양째 옮긴다 (막힘 칸·물가·지키는 한계면 남은 몫을 버린다) */
function shoveStep(s: FieldState, q: Squad, bank: readonly [number | null, number | null]): void {
  if (q.shoveN <= 0) return
  const du = idiv(q.shoveU, q.shoveN), dv = idiv(q.shoveV, q.shoveN)
  q.shoveU -= du; q.shoveV -= dv; q.shoveN--
  const p = { u: clamp(q.u + du, 0, lastU(s.map)), v: clamp(q.v + dv, 0, lastV(s.map)) }
  if (!walkable(groundAt(s.map, p.u, p.v)) || !holdOk(s, q, p.u, p.v, bank)) { q.shoveU = 0; q.shoveV = 0; q.shoveN = 0; return }
  q.u = p.u; q.v = p.v
  if (q.shoveN === 0) { q.shoveU = 0; q.shoveV = 0 }
}

/** 이번 틱의 밀림 (fight 앞 · 틱마다 · 대마다 제 몫만 옮겨 차례에 안 기댄다) */
function shoves(s: FieldState): void {
  if (!s.squads.some(q => q.shoveN > 0)) return
  const bank = banks(s)
  for (const q of s.squads) if (q.shoveN > 0) shoveStep(s, q, bank)
}

/**
 * 맞은 뒤 (피해를 깎은 다음) — 돌격 덤 세기 · 옆치기가 먹힘(무리마다 한 번 · 통계) · 전선 밀림(맞물린 앞줄 가운데 더 깎인 쪽이 frontPushPerSec 로 밀린다).
 */
function afterHits(s: FieldState, K: Kit, aim: readonly number[]): void {
  for (const q of s.squads) if (q.bonus > 0) q.bonus--
  for (const q of s.squads) {
    if (q.men <= 0 || q.grp !== 'horse' || q.order !== ORD_FLANK || q.hitTick >= 0 || aim[q.id]! < 0) continue
    const e = s.squads[aim[q.id]!]!
    // 겨눈 대의 무리(찍은 적 무리)를 옆·뒤에서 친 것만 옆치기가 먹힌 것 (52 §1-1 · 가는 길에 스친 적 기병은 안 센다)
    if (hitArc(e, q) === 0 || q.target < 0 || e.grp !== s.squads[q.target]!.grp) continue
    const first = !s.squads.some(o => o.side === q.side && o.grp === 'horse' && o.hitTick >= 0)
    q.hitTick = s.tick
    if (!first) continue
    s.stats.flankHits[q.side]++
    emit(s, { kind: 'flankHit', side: q.side, id: q.id, u: e.u, v: e.v, n: q.men, to: e.id })
  }
  // 밀기 (52 §1-4) — 맞물린 앞줄 둘 가운데 약한 쪽이 pushCellsPerSec × (강 − 약)/(강 + 약) 로 밀린다 · pushShockCells 밀릴 때마다 사기 pushShock
  const bank = banks(s)
  const power = (q: Squad): number => mul(q.men * MILLI, K.grp[q.grp])
  const pushed: Array<Point | null> = s.squads.map(q => {
    if (q.men <= 0 || q.grp !== 'front' || q.lock < 0 || q.flee === 1) return null
    const e = s.squads[q.lock]!
    const a = power(q), b = power(e)
    if (e.grp !== 'front' || b <= a) return null
    const step = perTickAt(idiv(P.field.pushCellsPerSec * (b - a), a + b), s.tick)
    if (step <= 0) return null
    const p = { u: clamp(q.u - fwd(q.side) * step, 0, lastU(s.map)), v: q.v }
    return walkable(groundAt(s.map, p.u, p.v)) && holdOk(s, q, p.u, p.v, bank) ? p : null
  })
  const per = P.field.pushShockCells * P.field.unit
  for (const q of s.squads) {
    const p = pushed[q.id]
    if (!p) continue
    const before = idiv(q.pushed, per)
    q.pushed += Math.abs(p.u - q.u)
    if (idiv(q.pushed, per) > before) addShock(s, q, P.field.pushShock, 'push')
    q.u = p.u; q.v = p.v
  }
}

/** 도미노 (51 §7) — 도망치는 대 곁 routPanicCells 안의 우리 대는 1초에 routPanicPerSec 씩 사기를 잃는다 (곁의 기운이 덜어 준다 · calm) */
function panic(s: FieldState): void {
  const r2 = sq(P.field.routPanicCells * P.field.unit)
  const per = perTickAt(P.field.routPanicPerSec, s.tick)
  if (per <= 0) return
  const runs = s.squads.filter(f => f.flee === 1 && f.men > 0)
  if (runs.length === 0) return
  const hit = s.squads.map(q => q.men > 0 && q.flee === 0 && runs.some(f => f.side === q.side && dist2(f.u, f.v, q.u, q.v) <= r2))
  for (const q of s.squads) if (hit[q.id]) addShock(s, q, per, 'domino')
}

// ── 몸 (C2 묶음 3) — 대는 축에 맞춘 네모 (가운데 (u, v) · 폭 bw · 깊이 bd). 달아나는 대(flee)만 몸이 없다
/** 두 몸 사이 틈의 제곱 (겹치면 0) — a 를 (au, av) 에 둔 셈 */
function groundBodyU(q: Squad): number {
  if (!q.formation) return q.bd
  const [u, v] = HERO_DIR[q.face]!
  return idiv(Math.abs(u) * q.bd + Math.abs(v) * q.bw, MILLI)
}
function groundBodyV(q: Squad): number {
  if (!q.formation) return q.bw
  const [u, v] = HERO_DIR[q.face]!
  return idiv(Math.abs(v) * q.bd + Math.abs(u) * q.bw, MILLI)
}
export function boxGap2At(a: Squad, au: number, av: number, b: Squad): number {
  const du = Math.max(0, Math.abs(au - b.u) - idiv(groundBodyU(a) + groundBodyU(b), 2)), dv = Math.max(0, Math.abs(av - b.v) - idiv(groundBodyV(a) + groundBodyV(b), 2))
  return du * du + dv * dv
}
/** 두 몸이 겹친 넓이 (단위²) — a 를 (au, av) 에 둔 셈 */
export function overlapAt(a: Squad, au: number, av: number, b: Squad): number {
  const ou = idiv(groundBodyU(a) + groundBodyU(b), 2) - Math.abs(au - b.u), ov = idiv(groundBodyV(a) + groundBodyV(b), 2) - Math.abs(av - b.v)
  return ou > 0 && ov > 0 ? ou * ov : 0
}
/** 맞닿음 — 두 몸 사이 틈이 touchPermille 칸 안 (맞붙어 친다) */
export const touching = (a: Squad, b: Squad): boolean => boxGap2At(a, a.u, a.v, b) <= sq(mul(P.field.unit, P.field.touchPermille))
/** 장수(점 + 반 크기 heroBoxPermille)와 대 몸 사이 틈의 제곱 */
export function heroGap2(h: Point, q: Squad): number {
  const r = mul(P.field.unit, P.field.heroBoxPermille)
  const du = Math.max(0, Math.abs(h.u - q.u) - idiv(groundBodyU(q), 2) - r), dv = Math.max(0, Math.abs(h.v - q.v) - idiv(groundBodyV(q), 2) - r)
  return du * du + dv * dv
}
const solid = (q: Squad): boolean => q.men > 0 && q.flee === 0

/**
 * 몸에 막히나 (틱 처음 자리 기준 · 차례에 안 기댄다) — 적 대 몸이나 적장 몸과 더 겹치는 걸음 (우리 대 몸은 부드러워 막지 않는다 · unstack 이 천천히 벌린다).
 * 달아나는 대는 막히지 않는다.
 */
function bodyBlocked(s: FieldState, q: Squad, p: Point): boolean {
  if (q.flee === 1) return false

  for (const e of s.squads) {
    if (e === q || !solid(e)) continue
    const now = overlapAt(q, q.u, q.v, e), then = overlapAt(q, p.u, p.v, e)
    if (then <= now) continue
    if (e.side !== q.side) return true
  }
  const r = mul(P.field.unit, P.field.heroBoxPermille)
  for (const h of s.heroes) {
    if (h.side === q.side) continue
    const inside = (u: number, v: number): boolean => Math.abs(u - h.u) < idiv(groundBodyU(q), 2) + r && Math.abs(v - h.v) < idiv(groundBodyV(q), 2) + r
    if (inside(p.u, p.v) && !inside(q.u, q.v)) return true
  }
  return false
}

/** 막히면 걸음을 줄여(¾ · ½ · ¼) 보고, 그래도 막히면 한 축으로 미끄러진다 — 맞닿은 가장자리에서 멈추고 옆 대를 돌아 들어간다 */
function bodyStep(s: FieldState, q: Squad, p: Point): Point | null {
  if (!bodyBlocked(s, q, p)) return p
  const du = p.u - q.u, dv = p.v - q.v
  for (const k of [3, 2, 1]) { const c = { u: q.u + idiv(du * k, 4), v: q.v + idiv(dv * k, 4) }; if ((c.u !== q.u || c.v !== q.v) && !bodyBlocked(s, q, c)) return c }
  for (const c of [{ u: p.u, v: q.v }, { u: q.u, v: p.v }]) if ((c.u !== q.u || c.v !== q.v) && walkable(groundAt(s.map, c.u, c.v)) && !bodyBlocked(s, q, c)) return c
  return null
}

/**
 * 겹친 몸 풀기 (걸음 뒤 · 한꺼번에 셈해 차례에 안 기댄다) — 적끼리는 앞뒤(u)로, 우리끼리는 덜 겹친 축으로 서로 반씩 민다.
 * bodyPushPasses 번 되풀이한다 (사슬로 겹친 대). 막힘 칸·물가·지키는 한계는 걸음 규칙 그대로 (못 가면 그 몫은 남는다).
 */
function unstack(s: FieldState, bank: readonly [number | null, number | null]): void {
  const n = s.squads.length
  const soft = Math.max(1, idiv(perTickAt(P.field.allyPushCellsPerSec * P.field.unit, s.tick), 2))
  for (let pass = 0; pass < P.field.bodyPushPasses; pass++) {
    const du = new Array<number>(n).fill(0), dv = new Array<number>(n).fill(0)
    let any = false
    for (let i = 0; i < n; i++) {
      const a = s.squads[i]!
      if (!solid(a)) continue
      for (let j = i + 1; j < n; j++) {
        const b = s.squads[j]!
        if (!solid(b)) continue
        if (a.side === b.side && a.formation && b.formation && a.face === b.face) {
          const [u, v] = HERO_DIR[a.face]!
          const x = b.u - a.u, y = b.v - a.v
          // 돌려 놓은 같은 편의 줄은 실제 사각형이 닿을 때만 밀어낸다.
          if (Math.abs(x * u + y * v) * 2 >= (a.bd + b.bd) * MILLI ||
              Math.abs(y * u - x * v) * 2 >= (a.bw + b.bw) * MILLI) continue
        }
        const ou = idiv(groundBodyU(a) + groundBodyU(b), 2) - Math.abs(a.u - b.u), ov = idiv(groundBodyV(a) + groundBodyV(b), 2) - Math.abs(a.v - b.v)
        if (ou <= 0 || ov <= 0) continue
        any = true
        // 적끼리는 앞뒤로 · 우리끼리는 덜 겹친 축으로 · 같은 자리면 시작 자리 차례로 방향을 정한다
        const alongU = a.side !== b.side || ou < ov
        const sgn = alongU ? (a.u !== b.u ? (a.u < b.u ? -1 : 1) : a.side !== b.side ? -fwd(a.side) : (rankCmp(s, a, b) < 0 ? -1 : 1) * fwd(a.side))
          : (a.v !== b.v ? (a.v < b.v ? -1 : 1) : rankCmp(s, a, b) < 0 ? -1 : 1)
        // 적끼리는 겹친 만큼 반씩 (딱딱하다) · 우리끼리는 1초에 allyPushCellsPerSec 까지 (부드럽다 · 움직이는 동안 겹쳐도 된다 · 52 §1-1)
        const half = a.side !== b.side ? idiv((alongU ? ou : ov) + 1, 2) : Math.min(idiv((alongU ? ou : ov) + 1, 2), soft)
        if (alongU) { du[i]! += sgn * half; du[j]! -= sgn * half } else { dv[i]! += sgn * half; dv[j]! -= sgn * half }
      }
    }
    if (!any) return
    // 새 자리는 모두 정한 뒤 한꺼번에 — 우리끼리 벌어지느라 적 몸에 더 파고드는 몫은 버린다 (틱 처음 자리 기준)
    const to = s.squads.map(q => {
      const x = clamp(q.u + du[q.id]!, 0, lastU(s.map)), y = clamp(q.v + dv[q.id]!, 0, lastV(s.map))
      if (x === q.u && y === q.v) return null
      if (!walkable(groundAt(s.map, x, y)) || !holdOk(s, q, x, y, bank) || bodyBlocked(s, q, { u: x, v: y })) return null
      return { u: x, v: y }
    })
    for (const q of s.squads) { const p = to[q.id]; if (p) { q.u = p.u; q.v = p.v } }
  }
}

/** 칼날 겨눔 상한 — 적 대마다 따로 가른다 (판 차례에 안 기댄다) */
function capMelee(s: FieldState, aim: number[]): void {
  const by = new Map<number, Squad[]>()
  for (const q of s.squads) {
    if (q.men <= 0 || q.grp === 'bows' || aim[q.id]! < 0) continue
    const t = aim[q.id]!
    const l = by.get(t)
    if (l) l.push(q); else by.set(t, [q])
  }
  for (const [t, qs] of by) {
    if (qs.length <= P.field.foeCapPerSquad) continue
    const e = s.squads[t]!
    qs.sort((a, b) => (b.lock === t ? 1 : 0) - (a.lock === t ? 1 : 0) || boxGap2At(a, a.u, a.v, e) - boxGap2At(b, b.u, b.v, e) || rankCmp(s, a, b))
    for (const q of qs.slice(P.field.foeCapPerSquad)) aim[q.id] = -1
  }
}

/** 친 대 q 가 맞는 대 e 의 어디에 있나 — 0 앞(보는 쪽 ±45°) · 2 뒤(반대쪽 ±45°) · 1 옆 (정수 내적 · 삼각함수 없음) */
export function hitArc(e: Squad, q: Point): number {
  const du = q.u - e.u, dv = q.v - e.v
  const d2 = du * du + dv * dv
  if (d2 === 0) return 0
  const fd = HERO_DIR[e.face]!
  const dot = fd[0] * du + fd[1] * dv
  const root = isqrt(d2), len = root * root === d2 ? root : root + 1
  const c45 = HERO_DIR[2]![0]
  return dot >= c45 * len ? 0 : dot <= -c45 * len ? 2 : 1
}

/**
 * 향 돌리기 (52 §1-1) — 겨눈(친) 적 → 가는 목표 → 편의 앞 쪽으로, 보병·활은 turnFrontTicks · 기병은 turnHorseTicks 마다 한 눈금.
 * 정면으로 맞물린 대(맞물린 적이 앞 90° 안)는 돌지 못한다 · 달아나는 대는 달아나는 쪽을 본다.
 */
function turnFaces(s: FieldState): void {
  for (const q of s.squads) {
    if (q.men <= 0) continue
    // 틱 수는 10Hz 기준 — hz 가 바뀌어도 1초에 도는 각이 같게 (20Hz 에서 두 배로 돌아 판 길이가 갈렸다 · 2차)
    const every = idiv((q.grp === 'horse' ? P.field.turnHorseTicks : P.field.turnFrontTicks) * P.field.hz, 10)
    if (s.tick % Math.max(1, every) !== 0) continue
    if (q.lock >= 0 && q.flee === 0 && hitArc(q, s.squads[q.lock]!) === 0) continue
    // 칼날로 맞닿은 적이 있을 때만 그쪽으로 돈다 (활이 멀리서 쏘는 적이나 다가오는 기병 쪽으로 미리 돌면 옆치기가 서지 않는다 · 진의 향은 적 쪽)
    const t = q.aim >= 0 && touching(q, s.squads[q.aim]!) ? s.squads[q.aim]! : null
    const want = t ? nearestDir(t.u - q.u, t.v - q.v)
      : q.goal && dist2(q.u, q.v, q.goal.u, q.goal.v) > sq(P.field.unit) ? nearestDir(q.goal.u - q.u, q.goal.v - q.v)
      : q.formation?.dir ?? (fwd(q.side) > 0 ? 0 : HERO_DIRS / 2)
    if (want < 0 || want === q.face) continue
    const cw = (want - q.face + HERO_DIRS) % HERO_DIRS
    // 꼭 반대쪽이면 편 0 은 +v 쪽 · 편 1 은 −v 쪽으로 돈다 (거울 판이 정확히 뒤집히게)
    const up = cw < HERO_DIRS / 2 || (cw === HERO_DIRS / 2 && q.side === 0)
    q.face = (q.face + (up ? 1 : HERO_DIRS - 1)) % HERO_DIRS
  }
}

/**
 * u 의 평균 (양수 합) — 편 0 은 내림 · 편 1 은 올림. 거울(u → L−1−u · 편 바꿈)에서 내림의 짝은 올림이라,
 * 편마다 같은 쪽으로 내리면 가운데가 1 단위 어긋나 문턱(도는 길의 점 닿음 등)이 갈린다 (C2 · 거울 시험)
 */
export const avgU = (sum: number, n: number, side: 0 | 1): number => side === 0 ? idiv(sum, n) : idiv(sum + n - 1, n)

/** 무리 안의 줄 자리 차례 — 가운데부터 (n = 4 면 1 · 2 · 0 · 3) */
const centerOut = (n: number): number[] => Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(2 * a - (n - 1)) - Math.abs(2 * b - (n - 1)) || a - b)

/**
 * 무리의 대 n 개를 병종으로 가른다 (C2 병종 묶음) — 병종별 사람 수(LiveSide.kinds · 없거나 합이 안 맞으면 앞줄 방패·창 반반 · 활 4분의 3 활 · 4분의 1 쇠뇌).
 * 몫이 8분의 1 을 넘는 병종은 대 하나 이상 · 그 아래 병종의 사람은 가장 큰 병종에 붙인다.
 * 줄 자리: 앞줄은 방패가 가운데 · 창과 도끼가 그 옆 · 긴 창이 끝 / 활 줄은 활이 가운데 · 쇠뇌 · 돌팔매 · 불화살이 끝 / 말은 기병이 가운데 · 척후가 끝 (돌려주는 배열의 차례 = 시작 줄의 차례).
 */
export function groupKinds(ls: LiveSetup['sides'][number], grp: Grp, n: number, line: number = LINE_WINGS): Array<{ kind: UnitKind; men: number }> {
  const men = ls.men[grp]
  if (n <= 0) return []
  // 병종이 없으면 진이 앞줄을 정한다 (52 §6-1) — 방패 벽 = 방패 4분의 3(가운데) · 창 쐐기 = 창 4분의 3(가운데) · 넓은 날개 = 반반
  const wedge = grp === 'front' && line === LINE_WEDGE && ls.kinds === undefined
  // 장정(militia · 실험실)은 앞줄 맨 끝 차례 (병종을 받을 때만 · 없으면 0)
  const order: UnitKind[] = grp === 'front' ? (wedge ? ['spear', 'shield', 'axe', 'pike', 'militia'] : ['shield', 'spear', 'axe', 'pike', 'militia']) : grp === 'bows' ? ['bow', 'crossbow', 'slinger', 'firebow'] : ['horse', 'scout']
  let want = order.map(k => Math.max(0, ls.kinds?.[k] ?? 0))
  if (want.reduce((a, b) => a + b, 0) !== men) {
    const big = ls.kinds === undefined && line !== LINE_WINGS ? men - idiv(men, 4) : idiv(men, 2)
    want = grp === 'front' ? [big, men - big, 0, 0, 0] : grp === 'bows' ? [men - idiv(men, 4), idiv(men, 4), 0, 0] : [men, 0]
  }
  // 8분의 1 아래 병종은 가장 큰 병종에 붙인다
  const big = want.indexOf(Math.max(...want))
  for (let k = 0; k < want.length; k++) if (k !== big && want[k]! > 0 && want[k]! * 8 <= men) { want[big]! += want[k]!; want[k] = 0 }
  // 대 수 — 몫대로 (내림 뒤 남는 대는 나머지가 큰 차례 · 사람이 있는 병종은 하나 이상)
  const cnt = want.map(w => w > 0 ? Math.max(1, idiv(w * n, men)) : 0)
  let sum = cnt.reduce((a, b) => a + b, 0)
  const byRem = want.map((_w, k) => k).sort((a, b) => ((want[b]! * n) % men) - ((want[a]! * n) % men) || a - b)
  for (let j = 0; sum < n; j++) { const k = byRem[j % byRem.length]!; if (want[k]! > 0) { cnt[k]!++; sum++ } }
  for (let j = 0; sum > n; j++) { const k = cnt.indexOf(Math.max(...cnt)); cnt[k]!--; sum-- }
  // 가운데부터 앞 병종 차례로 채운다
  const slots = centerOut(n)
  const out = new Array<{ kind: UnitKind; men: number }>(n)
  let at = 0
  order.forEach((kind, k) => {
    const c = cnt[k]!
    for (let j = 0; j < c; j++) out[slots[at++]!] = { kind, men: idiv(want[k]!, c) + (j < want[k]! % c ? 1 : 0) }
  })
  return out
}

/** 병종 상성 (KIND_BEATS = 본편 battle.ts BEATS) — a 가 b 를 이기나 */
export const beatsKind = (a: string, b: string): boolean => (KIND_BEATS[a as UnitKind] ?? []).includes(b as UnitKind)
/** a 가 b 를 칠 때의 배수 (‰) — 이기면 counterUp · 지면 counterDown · 아니면 1 */
function kindMul(K: Kit, a: string, b: string): number {
  if (a === 'axe' && b === 'shield') return K.axeShield // 도끼는 방패를 쪼갠다 (본편 battle.pairMul 과 같은 값)
  if (a === 'pike' && b === 'horse') return K.pikeHorse // 장창병은 기병 막기 전담 (위와 같다)
  if (a === 'slinger' && b === 'shield') return K.slingerShield // 돌은 방패와 갑옷을 못 뚫는다 (위와 같다)
  const v = beatsKind(a, b) ? K.kindUp : beatsKind(b, a) ? K.kindDown : MILLI
  return a === 'pike' && b !== 'pike' ? mul(v, K.pikeOther) : v
}

/** 상성에 진 첫 맞물림·첫 화살 — 대마다 판에 한 번 사기 kindFirstShock (51 §3 · 읽히는 상성) */
function counterShock(s: FieldState, e: Squad, cause: 'melee' | 'arrows'): void {
  if (e.countered === 1 || e.men <= 0 || P.field.kindFirstShock <= 0) return
  e.countered = 1
  addShock(s, e, P.field.kindFirstShock, cause)
}
