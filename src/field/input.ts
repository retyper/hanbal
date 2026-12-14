import { dist2 } from './num.ts'
/**
 * 고른 것 → 입력 줄 번역 (docs/realm/battle-study/50-control-v2.md · 「눌러서 고르고, 찍어서 보낸다」). 순수 함수 — 화면·DOM 을 모른다.
 * 보내기 = 고른 것마다 입력 하나(그 자리로) · 명령 단추 = 그 무리 입력 하나 · 같은 단추를 다시 누르면 「알아서」.
 * 대형 이동은 놓기 직전 미리보기의 도착 방향과 폭을 함께 기록한다.
 * 적 위를 찍어도 엔진에 「그 적을 쳐라」(OP_ATTACK)가 오기 전에는 그 적의 자리로 가는 입력(OP_MOVE)을 낸다.
 */
import { nearestDir } from './num.ts'
import { OP_AIM, OP_ATTACK, OP_AUTO, OP_DASH, OP_HERO_DIR, OP_MOVE, OP_RALLY, OP_SKILL, OP_STANCE, type FieldInput, type InputGroup, type MoveFormation } from './types.ts'

/**
 * 무리마다 제 명령 (본편 전투 화면의 그 명령들 · 이름·그림은 war.cmdName.* 와 flag/flag-<이름>.png). 순서가 곧 OP_STANCE 의 u 이다:
 * 앞줄 0 돌격 · 1 방진 · 2 길 트기 / 활 0 화살비 · 1 맞쏘기 / 기병 0 옆치기 · 1 돌파 · 2 추격 · 3 호위
 */
export const CMDS: readonly (readonly string[])[] = [['charge', 'hold', 'open'], ['volley', 'counter'], ['flank', 'punch', 'pursue', 'guard']]
export type CmdGroup = 0 | 1 | 2
/** 큰 수 넷 (화면 아래 고정 · Z X C V) — 돌격 · 방진은 바로 · 화살비 · 옆치기는 땅을 찍어 확정 */
export const BIG_ARTS = ['charge', 'hold', 'volley', 'flank'] as const
export const OPEN_PATH_ART = BIG_ARTS.length
/** 활의 직사 (앞이 열렸을 때만) */
export const DIRECT_ART = OPEN_PATH_ART + 1

export interface InputCtx {
  /** 이 입력이 들어갈 틱 (시작 화면에서는 0) */
  tick: number
  mapUUnits: number
  mapVUnits: number
}

const clampInt = (n: number, hi: number): number => Math.max(0, Math.min(hi, Math.round(n)))

/** 고른 것 모두를 (u, v)(sim 단위)로 보낸다 — 무리마다 입력 하나 · 맵 밖은 맵 안으로 붙는다 */
export function sendInputs(sel: readonly InputGroup[], u: number, v: number, ctx: InputCtx, formation?: MoveFormation): FieldInput[] {
  const pu = clampInt(u, ctx.mapUUnits), pv = clampInt(v, ctx.mapVUnits)
  return sel.map(g => ({ tick: ctx.tick, g, op: OP_MOVE, u: pu, v: pv, ...(formation && g !== 3 ? { formation } : {}) }))
}

/** 「그 적을 쳐라」 — 고른 것마다 입력 하나 (u = 적 대 id) */
export function attackInputs(sel: readonly InputGroup[], foeId: number, ctx: InputCtx): FieldInput[] {
  return sel.map(g => ({ tick: ctx.tick, g, op: OP_ATTACK, u: foeId, v: 0 }))
}

/** 장수 걷기: dir 0~15 면 그쪽으로 가는 중 · -1 이면 멈춤 (멈출 때 u 는 마지막 방향 그대로 보낸다 — 바뀔 때만 보낸다) */
export function heroDirInput(dir: number, lastDir: number, ctx: InputCtx): FieldInput {
  return dir >= 0 ? { tick: ctx.tick, g: 3, op: OP_HERO_DIR, u: dir, v: 1 } : { tick: ctx.tick, g: 3, op: OP_HERO_DIR, u: Math.max(0, lastDir), v: 0 }
}
/** 내닫기 (dir -1 이면 장수가 보는 쪽) · 비기 (겨눈 자리) */
export const dashInput = (dir: number, ctx: InputCtx): FieldInput => ({ tick: ctx.tick, g: 3, op: OP_DASH, u: dir, v: 0 })
export const skillInput = (u: number, v: number, ctx: InputCtx): FieldInput => ({ tick: ctx.tick, g: 3, op: OP_SKILL, u, v })

/** 스틱·WASD 의 (dx, dy)(판 좌표 방향 · 아래가 +) → 16방위 번호 · 죽은 구간 안이면 -1 (정수 비교만) */
export function stickDir(dx: number, dy: number, dead: number): number {
  if (dx * dx + dy * dy < dead * dead) return -1
  return nearestDir(Math.round(dx * 16), Math.round(dy * 16))
}
/** WASD 넷 → 16방위 번호 (대각선은 여덟 방향 가운데 하나 · 아무것도 없거나 마주 누르면 -1) */
export function keysDir(up: boolean, down: boolean, left: boolean, right: boolean): number {
  return nearestDir((right ? 1 : 0) - (left ? 1 : 0), (down ? 1 : 0) - (up ? 1 : 0))
}

/** 명령 단추 (g 무리의 idx 번째): 지금 그 명령(고른 채)이면 「알아서」 (OP_AUTO) · 아니면 그 명령 (OP_STANCE · u = idx) */
export function cmdInput(g: CmdGroup, idx: number, current: number, ctx: InputCtx): FieldInput {
  if (current === idx) return { tick: ctx.tick, g, op: OP_AUTO, u: 0, v: 0 }
  return { tick: ctx.tick, g, op: OP_STANCE, u: idx, v: 0 }
}

/** 찍은 자리에 가장 가까운 산 적 대 (sim 단위 · 없으면 -1) — 화살비·옆치기를 「찍은 자리의 적」에게 보낸다 */
export function nearestFoe(squads: readonly { id: number; side: number; men: number; u: number; v: number }[], u: number, v: number): number {
  let best = -1, bd = Infinity
  for (const q of squads) {
    if (q.side !== 1 || q.men <= 0) continue
    const d = (q.u - u) * (q.u - u) + (q.v - v) * (q.v - v)
    if (d < bd) { bd = d; best = q.id }
  }
  return best
}

/** Attack-move retains a live target in range, otherwise selects the nearest reachable foe. */
export function attackMoveTarget(
  squads: readonly { id: number; side: number; men: number; flee: number; u: number; v: number }[],
  u: number, v: number, radius: number, active = -1,
): number {
  const near = squads.filter(q => q.side === 1 && q.men > 0 && q.flee === 0 &&
    dist2(u, v, q.u, q.v) <= radius * radius)
  return near.some(q => q.id === active) ? active : nearestFoe(near, u, v)
}

/** 찍는 큰 수 (C 화살비 g1 · V 옆치기 g2) — 찍은 땅 (u, v) · 엔진이 가장 가까운 적 대를 고른다 */
export const aimInput = (g: 1 | 2, u: number, v: number, ctx: InputCtx): FieldInput => ({ tick: ctx.tick, g, op: OP_AIM, u: clampInt(u, ctx.mapUUnits), v: clampInt(v, ctx.mapVUnits) })
/** 앞줄 큰 수 (Z 돌격 u0 · X 방진 u1) — 같은 것을 한 번 더 보내면 엔진이 푼다 */
export const frontInput = (u: 0 | 1, ctx: InputCtx): FieldInput => ({ tick: ctx.tick, g: 0, op: OP_STANCE, u, v: 0 })
/** F: 전부 장수 곁으로 */
export const rallyInput = (ctx: InputCtx): FieldInput => ({ tick: ctx.tick, g: 3, op: OP_RALLY, u: 0, v: 0 })

/** 입력 줄에서 같은 무리의 같은 갈래를 새 입력으로 바꾼다 (시작 화면에서 꽂아 둔 것 · 알아서는 그 무리의 자리·자세를 비운다) */
export function mergePlan(plan: readonly FieldInput[], add: readonly FieldInput[]): FieldInput[] {
  let out = plan.slice()
  for (const i of add) {
    // 덩어리 몇에게만 내린 것은 같은 덩어리들의 것만 갈아 끼운다 (다른 덩어리에게 꽂아 둔 것은 남는다)
    out = out.filter(x => !(x.g === i.g && (x.op === i.op || i.op === OP_AUTO) && (!i.only || x.only?.join() === i.only.join())))
    out.push(i)
  }
  return out
}

/** Returns true when the group should start the order immediately. */
export function queueGroupOrder<T extends object>(queue:T[], order:T, append:boolean, limit:number):boolean {
  if (append && queue.length >= limit) return false
  const start = !append || queue.length === 0
  if (!append) queue.length = 0
  queue.push({...order})
  return start
}
