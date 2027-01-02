/**
 * 궤적 밑자료(src/duel/trail-traces.ts) 굽기.
 *   node --experimental-strip-types tools/bake-weapon-trails.ts
 * 대표 8인은 이미 잰 자세표(sprite-kit/weapon-*-poses.json), 새 장수는 tools/new-cast-weapon-lines.json
 * (measure-weapon-lines.mjs 가 화소에서 잰 것)만 쓴다. 이 파일에서 좌표를 지어내지 않는다.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { SPRITE_PX } from '../src/realm/data/spritePx.ts'
import { nativeCombatPlate } from '../src/raid/hero-registration.ts'
import type { Kit } from '../src/raid/haebi.ts'

type Pixel = readonly number[]
type Trace = { j: readonly Pixel[]; w: readonly Pixel[]; arrowTip?: Pixel }
type Measured = { cel: number; body: number; pivot: Pixel; root?: Pixel; tip?: Pixel; path?: readonly Pixel[]; why?: string; shape?: Shape }
type Frame = { source: string; id: number; crop: readonly number[]; contact?: boolean }
type Pose = { pivot: Pixel; root: Pixel; tip: Pixel }
type Shape = 'arc' | 'thrust' | 'stab' | 'lash' | 'burst' | 'ring'

const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T
const output = new URL('../src/duel/trail-traces.ts', import.meta.url)
const ACTIONS = ['basicA', 'basicB', 'skill'] as const
const round = (p: Pixel) => p.map(n => Math.round(n * 10) / 10)
const turn = (a: Pose) => Math.atan2(a.tip[1]! - a.pivot[1]!, a.tip[0]! - a.pivot[0]!) * 180 / Math.PI

/** 때린 다음 칸에서 무기 끝이 간 자리. 되돌아가는 칸·활·채찍·방울은 이어 붙이지 않는다(그 칸에서는 궤적이 걷힌다). */
function after(made: ReturnType<typeof stroke>, cel: number, now: Pose, next: Pose | undefined) {
  if (!next || !['arc', 'thrust', 'stab'].includes(made.shape)) return made
  const on = Math.round((turn(next) - turn(now) + 540) % 360 - 180), sweeping = made.shape === 'arc'
  const still = Math.hypot(next.tip[0]! - now.tip[0]!, next.tip[1]! - now.tip[1]!) <= made.body * STILL
  if (sweeping && still) return { ...made, after: { cel, turn: 0, pose: made.poses.at(-1)! } }
  if (sweeping ? on * made.sense < 1 || Math.abs(on) > AFTER : Math.abs(on) > HELD) return made
  return { ...made, after: { cel, turn: on, pose: [...round(next.pivot), ...round(next.root), ...round(next.tip)] } }
}

/** 앞 칸 → 타격 칸에서 무기가 돈 각. 크게 돌면 A 는 머리 위로(+), B 는 발밑으로(−) 온다. */
function swing(before: Pose, now: Pose, action: typeof ACTIONS[number]): number {
  let delta = (turn(now) - turn(before) + 540) % 360 - 180
  if (action === 'basicA' && delta < -90) delta += 360
  if (action === 'basicB' && delta > 90) delta -= 360
  if (action === 'skill' && delta < -150) delta += 360
  return delta
}

const AFTER = 60    // 때린 뒤 이보다 더 돌면 휘두름이 아니라 거두는 칸이다
const STILL = .05   // 때린 뒤 칼끝이 키의 이 몫 안에 머물면 같은 자리로 본다
const HELD = 35     // 이보다 덜 돌았으면 베기가 아니라 찌르기로 본다(검 돌진)
const SLAM = 60     // 창도 이만큼 크게 돌면 찌르기가 아니라 내려찍기다
const LEVEL = 15    // 단검 날이 이만큼 안으로 누우면 긋기가 아니라 찌르기다
function shapeOf(kit: Kit, delta: number | null, total: number, now: Pose): Shape {
  if (kit === 'bow' || kit === 'sling') return 'burst'
  if (kit === 'magic') return 'ring'
  if (kit === 'whip') return 'lash'
  if (kit === 'dagger') return Math.abs(Math.atan2(now.tip[1]! - now.root[1]!, now.tip[0]! - now.root[0]!)) * 180 / Math.PI < LEVEL ? 'stab' : 'arc'
  if (kit === 'spear') return Math.abs(total) > SLAM ? 'arc' : 'thrust'
  return delta !== null && Math.abs(delta) < HELD ? 'thrust' : 'arc'
}

function stroke(kit: Kit, action: typeof ACTIONS[number], cel: number, size: Pixel, body: number, foot: number, poses: Pose[]) {
  const now = poses.at(-1)!, before = poses.at(-2)
  const delta = before ? swing(before, now, action) : null
  const turns = poses.slice(1).map((pose, i) => Math.round(swing(poses[i]!, pose, action)))
  return {
    cel, size, body: Math.round(body), foot, shape: shapeOf(kit, delta, turns.reduce((a, b) => a + b, 0), now), sense: delta === null ? action === 'basicB' ? -1 : 1 : Math.sign(delta) || 1,
    turns, poses: poses.map(p => [...round(p.pivot), ...round(p.root), ...round(p.tip)]),
  }
}

function weaponPose(kit: Kit, trace: Trace, previous?: Trace, free = false): Pose {
  const a = trace.j[3]!, b = trace.j[6]!
  const pivot = [(a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2]
  const last = trace.w.at(-1)!
  if (kit === 'bow') {
    const tip = trace.arrowTip ?? previous?.arrowTip ?? trace.j[8]!
    return { pivot, root: trace.j[5]![0]! < tip[0]! ? trace.j[5]! : pivot, tip }
  }
  // 비기에서 물결을 내보내는 것은 방울을 쥐지 않은 앞손이다
  if (kit === 'magic' && free) return { pivot, root: trace.j[7]!, tip: trace.j[8]! }
  if (kit === 'sling') {
    const tip = trace.w.reduce((p, q) => p[0]! >= q[0]! ? p : q)
    return { pivot, root: trace.w[0]!, tip }
  }
  return { pivot, root: kit === 'spear' ? trace.w[Math.max(0, trace.w.length - 3)]! : trace.w[0]!, tip: last }
}

export function trailTracesText(): string {
  const basic = read<Record<string, Record<string, Trace>>>('./sprite-kit/weapon-basic-poses.json')
  const skill = read<Record<string, Record<string, Trace>>>('./sprite-kit/weapon-skill-poses.json')
  const gallery = read<{ actors: { sprite: string; kit: Kit; actions: Record<string, Frame[]> }[] }>('../public/realm/omake/motions.json')
  const measured = read<Record<string, { kit: Kit } & Record<typeof ACTIONS[number], { source: string; contact: Measured; prior: Measured; after?: Measured }[]>>>('./new-cast-weapon-lines.json')
  const lines: string[] = []
  for (const { sprite, kit, actions } of gallery.actors) {
    const entry: Record<string, unknown> = { kit }
    for (const action of ACTIONS) {
      const table = (action === 'skill' ? skill : basic)[sprite]!
      const frames = actions[action]!.filter((f, i, all) => f.id !== all[i - 1]?.id || f.contact && !all[i - 1]?.contact)
      entry[action] = frames.flatMap((frame, i) => {
        const trace = table[frame.id]
        if (!frame.contact || !trace) return []
        const earlier = frames.slice(0, i).filter(f => f.id !== frame.id)
        const now = weaponPose(kit, trace, table[earlier.at(-1)?.id ?? -1], action === 'skill')
        const poses = [now]
        // 같은 쪽으로 도는 앞 칸을 둘까지 거슬러 잇는다
        for (const { id } of earlier.reverse().slice(0, 2)) {
          const before = table[id] && weaponPose(kit, table[id]!, undefined, action === 'skill')
          if (!before) break
          const last = swing(before, poses[0]!, action), after = poses[1] && swing(poses[0]!, poses[1], action)
          if (after !== undefined && (Math.sign(last) !== Math.sign(after) || Math.abs(last) > 150)) break
          poses.unshift(before)
        }
        const [w, h] = [frame.crop[2]!, frame.crop[3]!]
        const body = action !== 'skill' ? nativeCombatPlate(sprite) ? SPRITE_PX['gen-' + sprite]!.bodyPx : 100
          : kit === 'whip' ? 169 : w === 344 ? 100 : 188
        const made = stroke(kit, action, frame.id, [w, h], body, action !== 'skill' ? 150 : w === 344 ? 254 : 242, poses)
        const next = frames.slice(i + 1).find(f => f.id !== frame.id)
        return [after(made, next?.id ?? -1, now, next && table[next.id] && weaponPose(kit, table[next.id]!, undefined, action === 'skill'))]
      })
    }
    lines.push(`  ${JSON.stringify(sprite)}: ${JSON.stringify(entry)},`)
  }
  for (const [sprite, actor] of Object.entries(measured)) {
    const entry: Record<string, unknown> = { kit: actor.kit }
    for (const action of ACTIONS) entry[action] = actor[action].flatMap(({ contact, prior, after: next }) => {
      const pose = (m: Measured): Pose => ({ pivot: m.pivot, root: m.root!, tip: m.tip! })
      if (!contact.tip) return []
      const size = contact.body && actor[action][0]!.source.includes('/') ? sizes(sprite, action, contact.cel) : [0, 0, 0]
      const trace = stroke(actor.kit, action, contact.cel, size.slice(0, 2), contact.body, size[2]!, [...(prior.tip ? [pose(prior)] : []), pose(contact)])
      // 칼날의 기울기만으로 구별할 수 없는 동작은 원본의 진행 방향을 보고 표시한다.
      const made = { ...trace, shape: contact.shape ?? trace.shape }
      return [after(made, next?.cel ?? -1, pose(contact), next?.tip ? pose(next) : undefined)]
    })
    lines.push(`  ${JSON.stringify(sprite)}: ${JSON.stringify(entry)},`)
  }
  return `// tools/bake-weapon-trails.ts 가 굽는다 — 손으로 고치지 않는다.
// poses: 앞 칸 → 타격 칸, 한 줄에 [어깨 x,y · 무기 뿌리 x,y · 무기 끝 x,y] (칸 안 화소) · turns: 사이에 돈 각(도)
export type TrailShape = 'arc' | 'thrust' | 'stab' | 'lash' | 'burst' | 'ring'
export interface TrailStroke {
  readonly cel: number
  readonly size: readonly number[]
  readonly body: number
  readonly foot: number
  readonly shape: TrailShape
  readonly sense: number
  readonly turns: readonly number[]
  readonly poses: readonly (readonly number[])[]
  /** 때린 다음 칸: 무기가 더 나아간 자리 (poses 와 같은 여섯 수) */
  readonly after?: { readonly cel: number; readonly turn: number; readonly pose: readonly number[] }
}
export type TrailAction = 'basicA' | 'basicB' | 'skill'
export type TrailActor = { readonly kit: string } & Readonly<Record<TrailAction, readonly TrailStroke[]>>
export const TRAIL_TRACES: Readonly<Record<string, TrailActor>> = {
${lines.join('\n')}
} as Readonly<Record<string, TrailActor>>
`
}

const cast = read<{ sprite: string; actions: Record<string, (Frame & { rect: readonly number[] })[]> }[]>('../public/realm/omake/new-cast/motions.json')
/** 칸 너비·높이·발바닥 줄 */
function sizes(sprite: string, action: string, cel: number): number[] {
  const frame = cast.find(a => a.sprite === sprite)!.actions[action]!.find(f => f.id === cel)!
  return [frame.crop[2]!, frame.crop[3]!, -frame.rect[1]!]
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  writeFileSync(output, trailTracesText())
}
