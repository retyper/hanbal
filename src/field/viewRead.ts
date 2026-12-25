/**
 * 그리는 쪽이 sim 상태를 읽는 단 한 곳. 다른 view*.ts 는 FieldState 를 모르고 이 모양(VModel)만 안다.
 * sim 의 타입이 바뀌면 이 파일만 고친다. 읽기만 한다 — 상태에 대입·push 하지 않는다 (tests/field/view-readonly.test.ts).
 * 좌표는 sim 단위 그대로(unit 당 1칸) — 판 px 로 바꾸는 것은 view.ts. 조각(Piece)의 좌표는 칸 단위다.
 */
import { P } from '../tune/params.ts'
import { HERO_DIR, type Deco, type FieldSeason, type FieldState, type Hill } from './types.ts'
export const fieldFacing = (dir: number): readonly [number, number] => HERO_DIR[dir] ?? HERO_DIR[0]!
/** FieldState.season 번호 → 철 (types.ts FIELD_SEASONS 차례) */
const SEASON_NAMES: readonly FieldSeason[] = ['spring', 'summer', 'autumn', 'winter']
import { captureStatus, inWater, type CaptureStatus } from './terrainTactics.ts'
import { sideTotals, sideMorale, wingOf, lateSquad, duoLive } from './sim.ts'

/** aim = 지금 싸우는 상대(대 id · 없으면 -1 · 손으로 몰았든 알아서든 같은 뜻) · foe = 「적을 쳐라」로 받은 적 · form = 앞줄 모양 FORM_* · cmd = 활·기병 명령 · lock = 맞물린 적 대 */
export interface VSquad { /** 철갑을 입었다 (그림만) */ iron?: 1; /** 우리 장수 짝이 지금 걸린 적 */ duo?: 1; crossingRecovery?: number; /** 적장을 치는 중 */ onHero?: 1; /** 불화살병이 태우는 자리 */ burn?: { u: number; v: number }; direct?: 1; /** 활에 근접병이 붙음 */ pressed?: 1; /** 곧게 쏠 수 있는 적 대 */ shot?: number; placed?: true; /** 보낸 자리에 닿아 그 자리를 지키는 중 */ posted?: true; sleeping?: boolean; id: number; side: 0 | 1; grp: string; kind: string; men: number; fresh: number; u: number; v: number; target: number; goal: { u: number; v: number } | null; stance: number; manual: number; aim: number; foe: number; form: number; cmd: number; lock: number; morale: number; morale0: number; order: number; orderTick: number; orderAt: { u: number; v: number } | null; ran: number; bonus: number; hitTick: number; flee: number; bw: number; bd: number; face: number; pushed: number; regrouped: number; menMax: number; /** 기병 날개 (0 왼 · 1 오른 · 기병이 아니면 -1) */ wing: number; /** 활이 닿는 거리 (sim 단위 · 활이 아니면 0) */ reach: number; /** 시험판 우리 원군(무리 5) */ late?: true }
/** dir 걷는 방향 · face 보는 쪽 · dash 내닫는 남은 틱 · dashCd/artCd 쿨타임 남은 틱 · artOn 비기 이어지는 틱 · why/whyTick 마지막으로 못 쓴 까닭 · atk 이번 틱에 친 것 · art 비기 이름 · mu/tong 능력치 */
export interface VHero { far?: import('./types.ts').FarKit; side: 0 | 1; id: string; u: number; v: number; stun: number; goal: { u: number; v: number } | null; dir: number; face: number; dash: number; dashDir: number; dashCd: number; art: string; artCd: number; artOn: number; why: number; whyTick: number; atk: number; mu: number; tong: number; grit: number; gritN: number; runIn: number; bangTick: number; /** 체력 (장수 체력 고리) */ hp: number }
/** 바닥에 놓인 조각 (목책 마디·문) — 칸 단위 · hp 0 이하면 부서진 것 */
export interface VPiece { owner?: 0 | 1; id: number; kind: 'stake' | 'gate' | 'moat'; u0: number; v0: number; u1: number; v1: number; hp: number; maxHp: number; open?: boolean; weak?: true }
/** 방금 돈 틱에 난 부딪힘·무너짐·활 한 번 (kind impact 처음 맞물림 · rout 사기가 꺾임 · volley 활이 쏨 · how 는 impact 의 상성 구분 · 0 보통 1 맞음 2 막힘 · 없으면 0) */
export interface VEvent { officer?: import('./types.ts').FieldOfficer; direct?: 1; downhill?: 1; kind: 'duo' | 'trap' | 'stone' | 'reinf' | 'impact' | 'rout' | 'volley' | 'omen' | 'flankHit' | 'artHit' | 'sideBreak' | 'stand' | 'regroup' | 'heroSkill' | 'heroDown' | 'heroBash' | 'officerSupport'; side: 0 | 1; id: number; u: number; v: number; n: number; how: number; to: number; pts: { u: number; v: number }[]; r: number }
/** 친 대 id(장수면 -1) · 맞은 대 id · 줄어든 사람 수 · 종류 */
export interface VLoss { from: number; to: number; n: number; how: number }
/** 편마다 깎인 사기의 까닭별 몫 (천분율 × 사람 · 그 편 menMax 합으로 나누면 깎인 사기 천분율) */
export interface VMoraleBy { arrows: number; melee: number; flank: number; hero: number; domino: number; push: number }
export interface VModel {
  riverFort?: { lo: number; hi: number; fords: readonly (readonly [number, number])[] }
  paintedFort?: NonNullable<FieldState['map']['fort']>
  seasonalFort?: NonNullable<FieldState['map']['fort']>
  seasonalRiver?: NonNullable<FieldState['map']['river']>
  approachTrail?: NonNullable<FieldState['map']['approachTrail']>
  shore?: NonNullable<FieldState['map']['shore']>
  objective?: {status: CaptureStatus; side: number; u: number; v: number; progress: number; left: number}
  tick: number
  /** 맵 길이·폭 (칸) */
  mapU: number; mapW: number
  /** 칸마다 바닥 종류 cells[cu * mapW + cv] (0 평지 · 1 얕은 물 · 2 깊은 물 · 3 막힘 · 4 높은 터) — 읽기만 한다 */
  elevations?: Uint16Array
  tableland?: 0 | 1
  cells: Readonly<Uint8Array>
  /** 그리는 소품 자리 (들판 섞임 · 칸) */
  deco: readonly Deco[]
  /** 언덕 모양 (들판 섞임 · 없으면 빈 배열) */
  hills: readonly Hill[]
  /** 시험판의 철 (없으면 null = 기준) */
  season: FieldSeason | null
  monsoon: boolean
  rule: string
  squads: VSquad[]
  heroes: VHero[]
  pieces: VPiece[]
  /** 놓인 함정 — share 는 남은 몫(0~1) */
  /** 투석기 — ready 자리 잡은 몫 · crew 남은 사람 몫 · shot 떨어질 자리와 날아간 몫(0~1) */
  engines?: { side: 0 | 1; u: number; v: number; ready: number; crew: number; shot: { u: number; v: number; at: number; land: number } | null }[]
  traps?: { kind: 'pit' | 'caltrop'; owner: 0 | 1; u: number; v: number; sprung: boolean; share: number }[]
  end: string | null
  winner: number
  /** 이번 때에 무리별(0~3)로 받은 입력 수 (때가 바뀌는 틱에는 0) */
  used: [number, number, number, number]
  /** 우리 편(0)이 적 쪽으로 가는 방향 (+1 이면 u 가 커지는 쪽) */
  face: 1 | -1
  /** 맵 끝 (sim 단위) */
  raid?: { defender: 0 | 1; success: boolean }
  mapUUnits: number; mapVUnits: number
  /** 고르고 오른쪽 누름 시험판(?mvp)인가 — 기병이 날개 둘(2 왼 · 4 오른)로 갈린다 */
  mvp: boolean
  /** 원군 (실험실 L2) — 오는 틱(-1 아직 안 부름) · 왔나 · 들어서는 자리 · 병종 · 사람 수 */
  reinf: { side: 0 | 1; kind: string; men: number; tick: number; done: boolean; u: number; v: number; callSec: number; call: boolean }[]
  /** 편마다(0 우리 · 1 적) 지기까지 남은 몫 0~1000 — 사기와 사람 수 가운데 문턱에 더 가까운 쪽 (끝 판정과 같은 식 · 그리는 쪽 전용) */
  edge: [number, number]
  /** 편마다 편 사기 — 처음 사기에 견준 천분율 (sim 의 sideMorale 그대로 · 끝 판정과 같은 셈 · 이것이 P.realm.tacBreakMorale 아래로 가면 그 편이 무너진다) */
  morale: [number, number]
  /** 편마다 칼 든 대(앞줄·기병)가 마지막으로 서 있던 틱 — 지금 틱과의 차가 P.field.breakNoBladesSec 에 닿으면 그 편이 무너진다 */
  bladeTick: [number, number]
  /** 방금 돈 틱에 누가 누구를 깎았나 (loss 사건 · how 0 칼 1 화살 2 장수 3 비기 4 부딪힘) · 기병이 도는 길 · 무리가 마지막으로 못 받은 명령의 까닭과 틱 */
  loss: VLoss[]
  events: VEvent[]
  /** 결과 통계 (편마다) · 적의 큰 수를 거는 틱 (편마다 · -1 없음) */
  stats: { flankHits: [number, number]; artMorale: [number, number]; killed: [number, number]; lost: [number, number]; moraleBy: [VMoraleBy, VMoraleBy] }
  /** 편마다 진 LINE_* (0 방패 벽 · 1 창 쐐기 · 2 넓은 날개) · 무너진 틱(-1 아직)과 까닭(1 사람 · 2 사기) · 달아났다 다시 선 적이 있는가 */
  lineup: [number, number]
  breakTick: [number, number]
  breakWhy: [number, number]
  stood: [number, number]
  /** 편마다 버팀이 선 틱 (-1 아직 · 이 틱부터 P.field.standSec 동안 장수 곁 대가 버틴다) */
  standTick: [number, number]
  planTick: [number, number]
  /** 편마다 앞줄이 마지막으로 맞물린 틱 (진 기준점이 얼어 있는가) */
  frontLockTick: [number, number]
  /** 무리 기준 점(깃발) [편 × 3 + 앞줄 0 · 활 1 · 기병 2] */
  anchor: { u: number; v: number }[]
  route: { u: number; v: number }[][]
  grpWhy: [number, number, number]
  grpWhyTick: [number, number, number]
}

/** 끝 판정(sim 의 judge)과 같은 식으로 문턱까지 남은 몫을 센다. 문턱은 본편 값을 읽기만 한다 */
function edgeOf(s: FieldState, side: 0 | 1): number {
  const { men, menMax, morale, morale0 } = sideTotals(s, side)
  if (menMax <= 0 || morale0 <= 0) return 0
  const byMorale = (morale / morale0 - P.realm.tacBreakMorale) / (1 - P.realm.tacBreakMorale)
  const byMen = (men / menMax - P.realm.tacBreakMen) / (1 - P.realm.tacBreakMen)
  return Math.round(Math.max(0, Math.min(1, byMorale, byMen)) * 1000)
}

/** 방금 돈 틱에 난 깎임 (사건의 틱은 돌기 전 틱 번호 · 줄은 틱 순서라 끝에서부터 읽는다) */
function tickLoss(s: FieldState): VLoss[] {
  const out: VLoss[] = []
  const ev = s.log.events
  for (let i = ev.length - 1; i >= 0 && ev[i]!.tick >= s.tick - 1; i--) {
    const e = ev[i]!
    if (e.kind === 'loss' && e.to !== undefined) out.push({ from: e.id, to: e.to, n: e.n, how: e.how ?? 0 })
  }
  return out.reverse()
}

/** 방금 돈 틱에 난 부딪힘·무너짐·활 */
function tickEvents(s: FieldState): VEvent[] {
  const out: VEvent[] = []
  const ev = s.log.events
  for (let i = ev.length - 1; i >= 0 && ev[i]!.tick >= s.tick - 1; i--) {
    const e = ev[i]!
    if (e.kind === 'trap' || e.kind === 'stone' || e.kind === 'impact' || e.kind === 'rout' || e.kind === 'volley' || e.kind === 'omen' || e.kind === 'flankHit' || e.kind === 'artHit' || e.kind === 'sideBreak' || e.kind === 'stand' || e.kind === 'regroup' || e.kind === 'heroSkill' || e.kind === 'heroDown' || e.kind === 'heroBash' || e.kind === 'reinf' || e.kind === 'officerSupport' || e.kind === 'duo') out.push({ ...(e.officer ? { officer: {...e.officer} } : {}), ...(e.direct ? { direct: e.direct } : {}), ...(e.downhill ? { downhill: e.downhill } : {}), kind: e.kind, side: e.side, id: e.id, u: e.u, v: e.v, n: e.n, how: e.how ?? 0, to: e.to ?? -1, pts: e.pts === undefined ? [] : e.pts.map(p => ({ u: p.u, v: p.v })), r: e.r ?? 0 })
  }
  return out.reverse()
}

export function readField(s: FieldState): VModel {
  const visible = s.visualSeason ?? s.season
  const season = visible === undefined ? null : SEASON_NAMES[visible] ?? null
  const unit = P.field.unit, timeTicks = P.field.timeSec * P.field.hz
  const used: [number, number, number, number] = s.tick % timeTicks === 0 ? [0, 0, 0, 0] : [s.used[0], s.used[1], s.used[2], s.used[3]]
  return {
    used,
    edge: [edgeOf(s, 0), edgeOf(s, 1)],
    morale: [sideMorale(s, 0), sideMorale(s, 1)],
    bladeTick: [s.bladeTick[0], s.bladeTick[1]],
    face: s.map.camps[0].face,
    mapUUnits: s.map.u * unit, mapVUnits: s.map.w * unit, mvp: s.mvp === 1, reinf: (s.reinf ?? []).map(r => ({ side: r.side, kind: r.kind, men: r.men, tick: r.rescue && !r.done ? -1 : r.tick, done: r.done === 1, u: r.u, v: r.v, callSec: r.callSec, call: r.call === 1 })),
    tick: s.tick,
    mapU: s.map.u, mapW: s.map.w,
    ...(!s.map.siteTerrain && (season === null || season === 'autumn')
      ? { ...(s.map.river ? { riverFort: s.map.river } : {}), ...(s.map.fort ? { paintedFort: s.map.fort } : {}) }
      : { ...(s.map.fort?.sidePasses?.length ? { seasonalFort:s.map.fort } : {}), ...(s.map.river ? {seasonalRiver:s.map.river} : {}) }),
    ...(s.map.elevations ? { elevations:s.map.elevations } : {}),
    ...(s.map.tableland !== undefined ? { tableland:s.map.tableland } : {}),
    ...(s.map.shore ? {shore:s.map.shore} : {}),
    ...(s.map.approachTrail ? {approachTrail:s.map.approachTrail} : {}),
    cells: s.map.cells, deco: s.map.deco ?? [], hills: s.map.hills ?? [], season, monsoon: s.season === 1,
    rule: s.map.rule, ...(s.map.raid ? { raid:s.map.raid } : {}),
    squads: s.squads.map(q => ({ ...(s.iron?.[q.side].includes(q.kind) ? { iron: 1 as const } : {}), ...(q.side === 1 && q.flee === 0 && duoLive(s, q) ? { duo: 1 as const } : {}), ...(q.men > 0 && !q.flee && (q.wet ?? 0) > 0 && q.guidedCrossing !== 1 && q.guidedCrossing !== 2 && !inWater(s, q) && P.field.riverRecoverAttack < 1000 ? { crossingRecovery: q.wet! } : {}), ...(q.onHero ? { onHero: 1 as const } : {}), ...(q.burn ? { burn: { u: q.burn.u, v: q.burn.v } } : {}), ...(q.direct ? { direct: q.direct } : {}), ...(q.pressed ? { pressed: q.pressed } : {}), ...(q.shot !== undefined ? { shot: q.shot } : {}), ...(q.formation ? { placed: true as const } : {}), ...(q.post && !q.sweep ? { posted: true as const } : {}), ...(q.sleep > 0 ? { sleeping: true } : {}), id: q.id, side: q.side, grp: q.grp, kind: q.kind, men: q.men, fresh: q.fresh, u: q.u, v: q.v, target: q.target, goal: q.goal === null ? null : { u: q.goal.u, v: q.goal.v }, stance: q.stance, manual: q.manual, aim: q.aim, foe: q.foe, form: q.form, cmd: q.cmd, lock: q.lock, morale: q.morale, morale0: q.morale0, order: q.order, orderTick: q.orderTick, orderAt: q.orderAt === null ? null : { u: q.orderAt.u, v: q.orderAt.v }, ran: q.ran, bonus: q.bonus, hitTick: q.hitTick, flee: q.flee, bw: q.bw, bd: q.bd, face: q.face, pushed: q.pushed, regrouped: q.regrouped, menMax: q.menMax, wing: q.grp === 'horse' ? wingOf(s, q) : -1, reach: q.reach, ...(lateSquad(s, q) ? { late: true as const } : {}) })),
    heroes: s.heroes.map(e => ({ ...(e.far ? { far: e.far } : {}), side: e.side, id: e.id, u: e.u, v: e.v, stun: e.stun, goal: e.goal === null ? null : { u: e.goal.u, v: e.goal.v }, dir: e.dir, face: e.face, dash: e.dash, dashDir: e.dashDir, dashCd: e.dashCd, art: e.art, artCd: e.artCd, artOn: e.artOn, why: e.why, whyTick: e.whyTick, atk: e.atk, mu: e.mu, tong: e.tong, grit: e.grit, gritN: e.gritN, runIn: e.runIn, bangTick: e.bangTick, hp: e.hp })),
    loss: tickLoss(s),
    events: tickEvents(s),
    anchor: s.anchor.map(p => ({ u: p.u, v: p.v })),
    lineup: [s.lineup[0], s.lineup[1]], breakTick: [s.breakTick[0], s.breakTick[1]], breakWhy: [s.breakWhy[0], s.breakWhy[1]], stood: [s.stood[0], s.stood[1]], standTick: [s.standTick[0], s.standTick[1]],
    stats: { flankHits: [s.stats.flankHits[0], s.stats.flankHits[1]], artMorale: [s.stats.artMorale[0], s.stats.artMorale[1]], killed: [s.stats.killed[0], s.stats.killed[1]], lost: [s.stats.lost[0], s.stats.lost[1]], moraleBy: [{ ...s.stats.moraleBy[0] }, { ...s.stats.moraleBy[1] }] },
    planTick: [s.planTick[0], s.planTick[1]],
    frontLockTick: [s.frontLockTick[0], s.frontLockTick[1]],
    route: s.route.map(r => r.map(p => ({ u: p.u, v: p.v }))),
    grpWhy: [s.grpWhy[0], s.grpWhy[1], s.grpWhy[2]],
    grpWhyTick: [s.grpWhyTick[0], s.grpWhyTick[1], s.grpWhyTick[2]],
    ...(s.map.defense?{objective:{...s.map.defense,status:captureStatus(s),progress:(s.capture??0)/(P.field.captureSec*P.field.hz),left:Math.max(0,P.field.defenseLimitSec-s.tick/P.field.hz)}}:{}),
    pieces: s.map.pieces.map(p => ({ owner: p.owner, id: p.id, kind: p.kind, u0: p.u0, v0: p.v0, u1: p.u1, v1: p.v1, hp: p.hp, maxHp:p.maxHp??p.hp, open:p.open===true, ...(p.weak ? { weak: true as const } : {}) })),
    ...(s.engines ? { engines: s.engines.map(e => ({ side: e.side, u: e.u, v: e.v, ready: Math.min(1, e.set / Math.max(1, P.field.engineSetSec * P.field.hz)), crew: e.crew / (P.field.engineCrew * 1000), shot: e.shot ? { u: e.shot.u, v: e.shot.v, at: e.shot.at, land: e.shot.land } : null })) } : {}),
    ...(s.map.traps ? { traps: s.map.traps.map(t => ({ kind: t.kind, owner: t.owner, u: t.u, v: t.v, sprung: t.at !== undefined, share: t.kind === 'pit' ? t.left : t.left / (P.field.caltropMen * 1000) })) } : {}),
    end: s.end,
    winner: s.winner,
  }
}
