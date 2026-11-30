/**
 * 보스의 박자 찾기 (12-01 · tools/out/boss-study/DESIGN.md §6) — 화면·소리 전용 · 판은 읽기만 한다 (slam-watch.ts 와 같은 길).
 * 한 프레임에 새로 생긴 것만 돌려준다:
 *  - tell: 붉은 예고가 막 섰다 (준비 상승음)
 *  - impact: 타격 순간 — 큰 보스는 strike 의 판정 몫(impactAt)을 넘은 첫 프레임 · 중간 보스(champion)는 내려찍기 예고가 끝난 순간 · 돌진은 출발
 * 보는 쪽(그림 · 소리)마다 watcher 하나씩 — 서로의 「본 것」을 나누지 않는다.
 */
import { RAID_BOSS_FEEL as BF } from '../tune/params.ts'
import type { Point, Shape } from './giant-core.ts'
import type { HaebiRun, Mob } from './haebi.ts'

export interface BossBeat {
  kind: 'tell' | 'impact'
  /** 땅을 치는 수(세로 흔들림 · 먼지 가득) · 아니면 내지르는 수(공격 방향 흔들림) */
  heavy: boolean
  x: number; y: number
  /** 공격 방향 (보스 → 타격점 · 길이 1) */
  dx: number; dy: number
  /** 누가 (같은 보스의 그림 멈춤에 쓴다) */
  who: object
  /** 판이 그 자리에 큰 고리(땅 울림)를 남기는 중간 보스 내려찍기인가 */
  champion: boolean
}
const LIGHT: ReadonlySet<string> = new Set(BF.hit.lightMoves)
/** 모양의 무게 중심 (원·고리는 가운데 · 부채꼴은 가운데에서 바깥 쪽 · 띠는 가운데) */
export function shapeFocus(s: Shape): Point | null {
  if (s.kind === 'union') { for (const c of s.shapes) { const p = shapeFocus(c); if (p) return p } return null }
  if (s.kind === 'capsule' || s.kind === 'line') return { x: (s.from.x + s.to.x) / 2, y: (s.from.y + s.to.y) / 2 }
  if (s.kind === 'cone') return { x: s.center.x + Math.cos(s.angle) * s.radius * .6, y: s.center.y + Math.sin(s.angle) * s.radius * .6 }
  if (s.kind === 'arc') { const r = (s.inner + s.outer) / 2; return { x: s.center.x + Math.cos(s.angle) * r, y: s.center.y + Math.sin(s.angle) * r } }
  return s.center
}
type GiantLike = { state: string; attack: { move: string; shapes: readonly Shape[]; impactAt?: number; step?: number; sub?: number; subs?: readonly { impactAt: number }[] } | null; motion?: { progress: number } }
const stepOf = (a: NonNullable<GiantLike['attack']>) => a.step ?? a.sub ?? 0
const impactOf = (a: NonNullable<GiantLike['attack']>) => (a.subs && a.sub !== undefined ? a.subs[a.sub]?.impactAt : undefined) ?? a.impactAt ?? 0

export function bossBeatWatcher() {
  let run: HaebiRun | null = null
  let told = new WeakMap<object, number>(), hit = new WeakMap<object, number>()
  let telling = new WeakMap<Mob, { x: number; y: number; slam: boolean; dx: number; dy: number }>()
  const out: BossBeat[] = []
  const push = (b: BossBeat) => { out.push(b) }
  return (s: HaebiRun): readonly BossBeat[] => {
    out.length = 0
    if (run !== s) { run = s; told = new WeakMap(); hit = new WeakMap(); telling = new WeakMap() }
    for (const e of s.enemies) {
      if (e.hp <= 0) continue
      const g = e.giant as unknown as GiantLike | undefined
      if (g) {
        const a = g.attack; if (!a) continue
        const step = stepOf(a)
        if (g.state === 'tell' && told.get(a) !== step) { told.set(a, step); const f = shapeFocus(a.shapes[0] ?? { kind: 'circle', center: { x: e.x, y: e.y }, radius: 0 }) ?? e; push(beat('tell', !LIGHT.has(a.move), e, f, false)) }
        if (g.state === 'strike' && (g.motion?.progress ?? 1) >= impactOf(a) && hit.get(a) !== step) {
          hit.set(a, step)
          const f = a.shapes.length ? shapeFocus(a.shapes[0]!) ?? e : e
          push(beat('impact', !LIGHT.has(a.move), e, f, false))
        }
        continue
      }
      const c = e.champion; if (!c || e.kind !== 'boss') continue
      const was = telling.get(e)
      if (c.mode === 'tell' && e.wind > 0 && (e.pattern === 'slam' || e.pattern === 'dash')) {
        if (!was) { const d = { x: e.aimX, y: e.aimY, slam: e.pattern === 'slam', dx: c.dx, dy: c.dy }; telling.set(e, d); push(beat('tell', d.slam, e, d, d.slam)) }
        continue
      }
      if (was) { telling.delete(e); push(was.slam ? beat('impact', true, e, was, true) : { kind: 'impact', heavy: false, x: e.x, y: e.y, dx: was.dx, dy: was.dy, who: e, champion: false }) }
    }
    return out
  }
}
function beat(kind: BossBeat['kind'], heavy: boolean, e: { x: number; y: number }, at: { x: number; y: number }, champion: boolean): BossBeat {
  const dx = at.x - e.x, dy = at.y - e.y, d = Math.hypot(dx, dy) || 1
  return { kind, heavy, x: at.x, y: at.y, dx: dx / d, dy: dy / d, who: e, champion }
}
