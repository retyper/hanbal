/**
 * 지금 고를 수 있는 것과 맵에서 누른 곳 → 고른 것 (50-control-v2.md) — 순수 함수, 시험이 센다.
 * 고르기는 맵 위의 병사·깃·장수를 누르는 것이 으뜸이고, 아래 띠의 칸(앞줄 · 활 · 기병 · 장수)은 같은 일을 하는 지름길이다.
 * 아무것도 안 고른 상태는 없다: 처음부터 장수가 골라져 있고, 고른 것이 쓰러지면 장수(없으면 남은 무리)로 돌아온다.
 * 명령 단추는 고른 무리(앞줄 셋 · 활 둘 · 기병 넷)의 것만 뜬다 (한 번에 고를 칸 ≤ 4 · 단추 ≤ 4).
 */
import type { VModel } from './viewRead.ts'
import type { InputGroup } from './types.ts'

export type Phase = 'ready' | 'play' | 'end'
export interface UiState {
  phase: Phase
  /** 고른 무리·장수 (g 오름차순 · 늘 하나 이상) */
  sel: readonly InputGroup[]
  /** 고른 무리 가운데 이 덩어리(대 번호)들만 · 없으면 고른 무리 전부 (형 12-14 「덩어리들을 개별적으로」) */
  only?: readonly number[] | undefined
}
/** 칸이 못 눌리는 까닭 이름 (말은 화면이 붙인다) */
export type CellWhy = 'gone' | 'none'

export const GRP_OF: readonly string[] = ['front', 'bows', 'horse']
export const ALL_GROUPS: readonly InputGroup[] = [0, 1, 2, 3]

/** 우리 무리 g 의 부릴 수 있는 덩어리 번호 (달아나는 대는 뺀다) */
const blocksOf = (m: VModel, g: InputGroup): number[] => g === 3 ? [] : m.squads.filter(q => q.side === 0 && q.men > 0 && (!m.mvp || q.flee === 0) && inGroup(m, q, g)).map(q => q.id)
/** 고른 것 가운데 무리 g 의 덩어리 · 무리 전부면 undefined (명령에 붙이는 only) */
export function onlyOf(m: VModel, ui: Pick<UiState, 'only'>, g: InputGroup): readonly number[] | undefined {
  if (!ui.only || g === 3) return undefined
  const all = blocksOf(m, g), some = all.filter(id => ui.only!.includes(id)).sort((a, b) => a - b)
  return some.length === 0 || some.length === all.length ? undefined : some
}
/** 덩어리 번호들(과 장수) → 고른 것. 무리가 다 찼으면 무리 전부를 고른 것과 같다 */
export function pickBlocks(m: VModel, ids: readonly number[], hero: boolean): { sel: InputGroup[]; only: readonly number[] | undefined } {
  const sel: InputGroup[] = [], kept: number[] = []
  let part = false
  for (const g of MVP_GROUPS) {
    const all = blocksOf(m, g), mine = all.filter(id => ids.includes(id))
    if (mine.length === 0) continue
    sel.push(g); kept.push(...mine); part ||= mine.length < all.length
  }
  if (hero) sel.push(3)
  return { sel: sel.sort((a, b) => a - b), only: part ? kept.sort((a, b) => a - b) : undefined }
}
/** 지금 고른 덩어리 번호 모두 (무리째 고른 것도 풀어서) */
export const pickedIds = (m: VModel, ui: Pick<UiState, 'sel' | 'only'>): number[] => ui.sel.flatMap(g => onlyOf(m, ui, g) ?? blocksOf(m, g))
/** 덩어리를 누르면: 그 덩어리만 · 이미 그것만 골랐으면 무리 전부 · Shift 는 더하거나 뺀다 */
export function tapBlock(m: VModel, ui: Pick<UiState, 'sel' | 'only'>, g: InputGroup, id: number, add: boolean): { sel: InputGroup[]; only: readonly number[] | undefined } {
  const now = pickedIds(m, ui), hero = ui.sel.includes(3)
  if (add) return pickBlocks(m, now.includes(id) ? now.filter(x => x !== id) : [...now, id], hero)
  return now.length === 1 && now[0] === id && !hero ? { sel: [g], only: undefined } : pickBlocks(m, [id], false)
}

/** 끌어서 친 네모(화면 px)에 닿은 것들 */
export function inBox<T extends { x: number; y: number; reach: number }>(cands: readonly T[], x0: number, y0: number, x1: number, y1: number): T[] {
  const l = Math.min(x0, x1), r = Math.max(x0, x1), t = Math.min(y0, y1), b = Math.max(y0, y1)
  return cands.filter(c => {
    const dx = c.x - Math.max(l, Math.min(r, c.x)), dy = c.y - Math.max(t, Math.min(b, c.y))
    return dx * dx + dy * dy <= (c.reach * c.reach) / 4
  })
}

/** 끌어서 친 네모(화면 px)에 닿은 무리들 — 대의 몸(reach)이 네모에 걸치면 든다 (형 12-14 「스타크래프트처럼 드래그해서 골라 선택」) */
export function groupsInBox(cands: readonly { g: InputGroup; x: number; y: number; reach: number }[], x0: number, y0: number, x1: number, y1: number): InputGroup[] {
  return [...new Set(inBox(cands, x0, y0, x1, y1).map(c => c.g))].sort((a, b) => a - b)
}

/** 대 q 가 무리 g 에 드나 (0 앞줄 · 1 활 · 2 기병 — 시험판은 위 날개만 · 4 아래 날개(시험판)) */
export function inGroup(m: VModel, q: VModel['squads'][number], g: InputGroup): boolean {
  // 원군은 무리 5 에만 든다 (sim members 와 같게)
  if (g === 5) return q.late === true
  if (q.late === true) return false
  if (g === 4) return m.mvp && q.grp === 'horse' && q.wing === 1
  if (g === 2 && m.mvp) return q.grp === 'horse' && q.wing === 0
  return q.grp === GRP_OF[g]
}
/** 시험판(?mvp)에서 고를 수 있는 무리 (화면 차례: 앞줄 · 활 · 위 날개 · 아래 날개 · 장수) */
export const MVP_GROUPS: readonly InputGroup[] = [0, 1, 2, 4, 3, 5]
export const MVP_ALL_KEY = 'Digit1'
export const mvpGroupKey = (g: InputGroup): string => String(MVP_GROUPS.indexOf(g) + 2)
export const mvpGroupOfKey = (code: string): InputGroup | undefined => /^Digit[2-7]$/.test(code) ? MVP_GROUPS[Number(code.slice(-1)) - 2] : undefined

/** 그 칸의 무리가 살아 있는가 (우리 편 · 사람 수 > 0) — 장수는 장수가 있으면 */
export function aliveCell(m: VModel, g: InputGroup): boolean {
  if (g === 3) return m.heroes.some(e => e.side === 0)
  // 시험판은 달아나는 대(흰 깃)를 빼고 센다 — 다 달아났으면 그 칸은 못 누른다
  return m.squads.some(q => q.side === 0 && inGroup(m, q, g) && q.men > 0 && (!m.mvp || q.flee === 0))
}

/** 눌러도 안 되는 칸의 까닭 · 되면 null. none = 처음부터 없는 무리 · gone = 있었는데 다 쓰러짐 */
export function cellWhy(m: VModel, g: InputGroup): CellWhy | null {
  if (aliveCell(m, g)) return null
  if (g === 3) return 'none'
  return m.squads.some(q => q.side === 0 && inGroup(m, q, g)) ? 'gone' : 'none'
}

/** 아래 띠에 보일 칸 (살아 있는 것만 · 끝난 판은 없음) */
export function pickables(m: VModel, ui: UiState): InputGroup[] {
  if (ui.phase === 'end' || m.end !== null) return []
  return (m.mvp ? MVP_GROUPS : ALL_GROUPS).filter(g => aliveCell(m, g))
}

/** 명령 단추를 보일 무리: 고른 것 가운데 살아 있는 첫 무리(앞줄 · 활 · 기병) — 장수만 골랐으면 없다 (단추의 뜻은 input.ts 의 CMDS) */
export function cmdGroup(m: VModel, ui: UiState): 0 | 1 | 2 | null {
  if (ui.phase === 'end' || m.end !== null) return null
  for (const g of ui.sel) if (g < 3 && aliveCell(m, g)) return g as 0 | 1 | 2
  return null
}

/** 고른 것에서 쓰러진 것을 빼고, 비면 장수(없으면 살아 있는 첫 무리)로 돌아온다 — 같으면 같은 줄을 돌려준다 */
export function normalizeSel(m: VModel, sel: readonly InputGroup[]): readonly InputGroup[] {
  // 시험판: 빈 땅을 왼쪽으로 누르면 아무것도 안 고른 채로 둔다
  if (m.mvp && sel.length === 0) return sel
  const live = sel.filter(g => aliveCell(m, g))
  if (live.length === sel.length && live.length > 0) return sel
  if (live.length > 0) return live
  if (aliveCell(m, 3)) return [3]
  const first = (m.mvp ? MVP_GROUPS : ALL_GROUPS).find(g => aliveCell(m, g))
  return first === undefined ? [3] : [first]
}

/** 맵 위에서 눌러 잡을 수 있는 것 하나 — 화면 px 좌표 · reach 는 그것의 몸집(잡히는 반경에 더한다) */
export interface PickCand { g: InputGroup; x: number; y: number; reach: number; /** 덩어리(대) 번호 · 깃·장수는 없다 */ id?: number }

/**
 * 누른 점 (x, y)(화면 px)에서 가까운 것을 고른다. 반경 안(몸집 포함)에 든 것 가운데 가장 가까운 것 ·
 * 장수는 거리를 heroPermille 로 줄여 쳐서(겹쳐 서 있어도 장수가 먼저) 잡는다. 없으면 -1.
 * 거리는 제곱으로 비교한다 (제곱근을 안 쓴다).
 */
export function pickAt(cands: readonly PickCand[], x: number, y: number, radius: number, heroPermille: number): InputGroup | -1 {
  return candAt(cands, x, y, radius, heroPermille)?.g ?? -1
}
export function candAt(cands: readonly PickCand[], x: number, y: number, radius: number, heroPermille: number): PickCand | null {
  let best: PickCand | null = null, bestScore = Infinity
  for (const c of cands) {
    const dx = c.x - x, dy = c.y - y, d2 = dx * dx + dy * dy, r = radius + c.reach
    if (d2 > r * r) continue
    const score = c.g === 3 ? d2 * heroPermille * heroPermille / 1_000_000 : d2
    if (score < bestScore) { bestScore = score; best = c }
  }
  return best
}

/** 끌어서 그린 네모(화면 px) 안의 것: 무리가 하나라도 들면 그 무리들 · 없고 장수만 들면 장수 · 아무것도 없으면 빈 줄 */
export function boxPick(cands: readonly PickCand[], x0: number, y0: number, x1: number, y1: number): InputGroup[] {
  const lx = Math.min(x0, x1), hx = Math.max(x0, x1), ly = Math.min(y0, y1), hy = Math.max(y0, y1)
  const groups = new Set<InputGroup>()
  let hero = false
  for (const c of cands) {
    if (c.x < lx || c.x > hx || c.y < ly || c.y > hy) continue
    if (c.g === 3) hero = true
    else groups.add(c.g)
  }
  if (groups.size > 0) return [...groups].sort((a, b) => a - b)
  return hero ? [3] : []
}

/**
 * 찍는 큰 수의 상태 기계 (51 §2) — aiming: -1 아님 · 2 화살비 · 3 옆치기. 화면은 이 함수만 부른다.
 * 단추 누름 → 찍는 중 → 맵 누름 = 확정(왼쪽·터치) / 취소(오른쪽 · Esc) · 같은 단추 다시 = 취소 · 오래 두면 취소 · 확정하면 고름은 장수로.
 */
export type AimAct = 'direct' | 'start' | 'cancel' | 'confirm' | 'none'
/** 큰 수 단추 i(0 돌격 · 1 방진 · 2 화살비 · 3 옆치기)를 눌렀다 */
export function aimPress(aiming: number, i: number): { aiming: number; act: AimAct } {
  if (i < 2) return { aiming: -1, act: 'direct' }
  if (aiming === i) return { aiming: -1, act: 'cancel' }
  return { aiming: i, act: 'start' }
}
/** 찍는 중에 맵을 눌렀다 (confirm 왼쪽·터치 · cancel 오른쪽) — 찍는 중이 아니면 아무 일도 없다 */
export function aimTap(aiming: number, kind: 'confirm' | 'cancel'): { aiming: number; act: AimAct } {
  if (aiming < 2) return { aiming, act: 'none' }
  return { aiming: -1, act: kind }
}
/** 찍는 중으로 maxMs 가 지났는가 */
export const aimExpired = (aiming: number, since: number, now: number, maxMs: number): boolean => aiming >= 2 && now - since > maxMs
/** 확정한 뒤 고름 (명령 하나를 내리면 장수로 돌아온다) */
export const AFTER_ORDER: readonly InputGroup[] = [3]
