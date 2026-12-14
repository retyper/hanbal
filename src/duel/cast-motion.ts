/**
 * 새로 그린 장수의 동작을 겨루기 시간에 맞춘다.
 * 칸과 칸 시간은 감상실과 같은 자료(realm/omake/new-cast/motions.json)이고, 여기서는 지금 몇 번째 칸인지만 고른다.
 */
import { trailStroke, type TrailAction } from './weapon-trail.ts'

export interface CastFrame {
  source: string
  id: number
  crop: readonly [number, number, number, number]
  /** 발 뿌리를 (0, 0) 으로 둔 자리 */
  rect: readonly [x: number, y: number, width: number, height: number]
  flip: boolean
  ticks: number
  contact?: boolean
  /** 한 칸 안에서 몸이 움직이는 동작의 틱마다 자리 */
  positions?: readonly (readonly [number, number])[]
}
export const CAST_ACTIONS = ['idle', 'walk', 'basicA', 'basicB', 'guard', 'hit', 'skill', 'fall'] as const
export type CastAction = typeof CAST_ACTIONS[number]
export interface CastActor {
  sprite: string
  kit: string
  actions: Readonly<Record<CastAction, readonly CastFrame[]>>
}
export interface CastPose { action: CastAction; index: number; tick: number }

/** motions.json 의 칸 시간 단위 */
export const CAST_HZ = 60
const length = (frames: readonly CastFrame[]) => frames.reduce((sum, frame) => sum + frame.ticks, 0)

/** 동작 시작에서 흐른 틱 → 칸. 도는 동작이 아니면 마지막 칸에 머문다. */
export function castPose(actor: CastActor, action: CastAction, ticks: number, loop = false): CastPose {
  const frames = actor.actions[action], total = length(frames)
  let rest = Math.max(0, Math.floor(ticks + 1e-6))
  if (loop) rest %= total
  for (let index = 0; index < frames.length; index++) {
    if (rest < frames[index]!.ticks) return { action, index, tick: rest }
    rest -= frames[index]!.ticks
  }
  return { action, index: frames.length - 1, tick: frames.at(-1)!.ticks - 1 }
}

/** 평타는 무기마다 빠르기가 다르다. 때리는 칸이 hitAt 에 오도록 앞뒤를 따로 늘이고 줄인다. */
export function castSwing(actor: CastActor, swing: { row: number; since: number; hitAt: number; readyAt: number }, now: number): CastPose {
  const action = swing.row === 1 ? 'basicB' : 'basicA', frames = actor.actions[action]
  const contact = length(frames.slice(0, frames.findIndex(frame => frame.contact)))
  const ticks = now < swing.hitAt
    ? Math.min(contact - 1, (now - swing.since) / (swing.hitAt - swing.since) * contact)
    : contact + (now - swing.hitAt) / Math.max(1, swing.readyAt - swing.hitAt) * (length(frames) - contact)
  return castPose(actor, action, ticks)
}

export function castRect(actor: CastActor, pose: CastPose): readonly [number, number, number, number] {
  const frame = actor.actions[pose.action][pose.index]!, [x, y] = frame.positions?.[pose.tick] ?? frame.rect
  return [x, y, frame.rect[2], frame.rect[3]]
}

/** 때리는 칸이 놓이는 자리 — 화살·돌·방울 물결은 몸이 움직여도 여기 남는다. */
export function castContactRect(actor: CastActor, action: TrailAction, strike = 0): readonly [number, number, number, number] | null {
  const frames = actor.actions[action], index = frames.flatMap((frame, i) => frame.contact ? [i] : [])[strike]
  return index === undefined ? null : castRect(actor, { action, index, tick: 0 })
}

/**
 * 내딛기 — 그려진 무기 끝이 규칙의 닿는 거리에 못 미치는 만큼 때리는 순간 앞으로 내디딘다 (화소 · 발 기준).
 * 초기 장수들의 창·채찍 끝이 70~100화소 모자라 허공에서 맞는 것처럼 보였다 (형 12-14 「공격범위도 어이없었고」 · tools/duel-reach-check.ts).
 * want: 때리는 순간 무기 끝이 있어야 할 거리 · 앞 절반은 힘을 모으고 뒤 절반에 나간다. 거둘 때 제자리로 돌아온다.
 */
export function castLunge(actor: CastActor, swing: { row: number; since: number; hitAt: number; readyAt: number }, now: number, want: number): number {
  const tip = castWeapon(actor, swing.row === 1 ? 'basicB' : 'basicA')
  const short = tip ? Math.max(0, want - tip.tip.x) : 0
  if (short === 0) return 0
  if (now >= swing.hitAt) return Math.round(short * Math.max(0, 1 - Math.max(0, (now - swing.hitAt) / Math.max(1, swing.readyAt - swing.hitAt) - .3) / .7))
  const t = Math.max(0, (now - swing.since) / Math.max(1, swing.hitAt - swing.since) - .4) / .6
  return Math.round(short * t * t)
}

/** 때리는 순간 무기 뿌리와 끝 (발 뿌리 기준) — 화살이 떠나는 자리와 헛친 자리 */
export function castWeapon(actor: CastActor, action: TrailAction, strike = 0) {
  const pose = trailStroke(actor.sprite, action, strike)?.poses.at(-1), rect = castContactRect(actor, action, strike)
  if (!pose || !rect) return null
  return { grip: { x: rect[0] + pose[2]!, y: rect[1] + pose[3]! }, tip: { x: rect[0] + pose[4]!, y: rect[1] + pose[5]! } }
}

let book: Promise<readonly CastActor[]> | undefined
export async function loadCast(sprite: string): Promise<CastActor | undefined> {
  book ??= fetch('realm/omake/new-cast/motions.json').then(reply => {
    if (!reply.ok) throw new Error(`cast motions ${reply.status}`)
    return reply.json() as Promise<readonly CastActor[]>
  })
  try {
    return (await book).find(actor => actor.sprite === sprite)
  } catch (error) {
    book = undefined // 다음 판에서 다시 받는다. 이번 판은 옛 띠로 싸운다.
    console.warn(error)
    return undefined
  }
}
