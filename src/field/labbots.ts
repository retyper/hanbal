/**
 * 실험실의 봇 셋 (56-lab.md §2) — 같은 판 짜임을 가만히 · 뒤로 돌아 치기 · 정면 돌격으로 끝까지 돌린다. 순수 함수 (tools/field-lab.ts 와 실험실 일꾼이 같이 쓴다).
 * 뒤로 돌아 치기: 위 날개가 적 활의 처음 깊이 · 판 위 끝 3칸의 바깥 길로 간 뒤 맨 위 적 활을 친다.
 * 정면 돌격: 위 날개가 처음에 맨 위 적 앞줄을 곧게 친다.
 */
import { labSetup, type LabConfig } from './scenario.ts'
import { createField, members, stepField } from './sim.ts'
import { P } from '../tune/params.ts'
import { OP_ATTACK, OP_MOVE, type DuoId, type FieldInput, type FieldState, type Squad } from './types.ts'

export type LabBot = 'idle' | 'rear' | 'front'
export const LAB_BOTS: readonly LabBot[] = ['idle', 'rear', 'front']
export interface LabBotRun { win: number; sec: number; hit: boolean; kills: number; lost: number }

export function labBot(cfg: LabConfig, seed: number, bot: LabBot): LabBotRun {
  const s = createField(labSetup(cfg, seed))
  const U = P.field.unit
  const wing = members(s, 0, 2), ids = new Set(wing.map(q => q.id)), men0 = wing.reduce((a, q) => a + q.men, 0)
  const byV = (grp: string) => s.squads.filter(q => q.side === 1 && q.grp === grp).sort((a, b) => a.v - b.v)
  const bow = byV('bows')[0], front = byV('front')[0]
  const lane = bow === undefined ? null : { u: bow.u, v: 3 * U }
  let stage = 0, hit = false, kills = 0
  while (s.end === null) {
    const inp: FieldInput[] = []
    if (bot === 'front' && s.tick === 0 && front !== undefined && wing.length > 0) inp.push({ tick: 0, g: 2, op: OP_ATTACK, u: front.id, v: 0 })
    if (bot === 'rear' && lane !== null && bow !== undefined && wing.length > 0) {
      if (stage === 0) { inp.push({ tick: s.tick, g: 2, op: OP_MOVE, u: lane.u, v: lane.v }); stage = 1 }
      else if (stage === 1) {
        const w = wing.filter(q => q.men > 0)
        let cu = 0, cv = 0
        for (const q of w) { cu += q.u; cv += q.v }
        const n = Math.max(1, w.length), r = P.field.arriveCells * U
        if ((cu / n - lane.u) * (cu / n - lane.u) + (cv / n - lane.v) * (cv / n - lane.v) <= r * r && bow.men > 0 && bow.flee === 0) { inp.push({ tick: s.tick, g: 2, op: OP_ATTACK, u: bow.id, v: 0 }); stage = 2 }
      }
    }
    stepField(s, inp)
    for (const e of s.log.events) {
      if (e.tick !== s.tick - 1) continue
      if (e.kind === 'loss' && e.id >= 0 && ids.has(e.id)) kills += e.n
      if (e.kind === 'flankHit' && ids.has(e.id)) hit = true
    }
  }
  return { win: s.winner, sec: s.tick / P.field.hz, hit, kills, lost: men0 - wing.reduce((a, q) => a + q.men, 0) }
}

/** 봇 하나의 n 판 묶음 */
export interface LabBotSum { games: number; wins: number; draws: number; sec: number; hits: number; kills: number; lost: number }
export const emptySum = (): LabBotSum => ({ games: 0, wins: 0, draws: 0, sec: 0, hits: 0, kills: 0, lost: 0 })
export function addRun(a: LabBotSum, r: LabBotRun): void {
  a.games++; if (r.win === 0) a.wins++; else if (r.win === -1) a.draws++
  a.sec += r.sec; if (r.hit) a.hits++; a.kills += r.kills; a.lost += r.lost
}

/**
 * 장수 짝을 써 보는 봇 (61-hero-duo.md) — 짝이 없어도 같은 손놀림을 한다 (짝의 몫만 갈라 재려고).
 * mark: 우리 화살에 맞은 적 앞줄에 두 날개를 정면으로 · hammer: 앞줄이 붙든 적의 뒤로 돌아 두 날개로 · pin: 앞줄이 붙든 적에 활을 몰아 쏜다
 */
export type DuoPlay = 'mark' | 'hammer' | 'pin'
export const DUO_PLAYS: readonly DuoPlay[] = ['mark', 'hammer', 'pin']
export const DUO_PLAY_OF: Readonly<Record<DuoId, DuoPlay>> = { arrowHorse: 'mark', anvil: 'hammer', pinned: 'pin' }
export interface DuoRun { win: number; sec: number; fired: number }

export function duoBot(cfg: LabConfig, seed: number, play: DuoPlay): DuoRun {
  const s = createField(labSetup(cfg, seed))
  const U = P.field.unit, every = Math.max(1, Math.trunc(P.field.hz / 2)), fresh = 3 * P.field.hz
  const shot = new Map<number, number>()
  const goal: Record<number, { id: number; stage: number }> = {}
  let fired = 0
  while (s.end === null) {
    const inp: FieldInput[] = []
    if (s.tick % every === 0) {
      const foes = s.squads.filter(q => q.side === 1 && q.grp === 'front' && q.men > 0 && q.flee === 0)
      if (play === 'pin') {
        const t = foes.filter(q => q.lock >= 0).sort((a, b) => a.men - b.men || a.id - b.id)[0]
        if (t !== undefined && goal[1]?.id !== t.id) { inp.push({ tick: s.tick, g: 1, op: OP_ATTACK, u: t.id, v: 0 }); goal[1] = { id: t.id, stage: 1 } }
      } else for (const g of [2, 4] as const) wing(s, play, g, foes, inp)
    }
    stepField(s, inp)
    for (const e of s.log.events) {
      if (e.tick !== s.tick - 1 || e.side !== 0) continue
      if (e.kind === 'volley' && e.to !== undefined) shot.set(e.to, s.tick)
      if (e.kind === 'duo') fired++
    }
  }
  return { win: s.winner, sec: s.tick / P.field.hz, fired }

  function wing(s: FieldState, play: DuoPlay, g: 2 | 4, foes: readonly Squad[], inp: FieldInput[]): void {
    const w = members(s, 0, g).filter(q => q.men > 0 && q.flee === 0)
    if (w.length === 0) return
    const cu = w.reduce((a, q) => a + q.u, 0) / w.length, cv = w.reduce((a, q) => a + q.v, 0) / w.length
    const cur = goal[g], alive = cur !== undefined && foes.some(q => q.id === cur.id)
    const far = (q: Squad): number => (q.u - cu) * (q.u - cu) + (q.v - cv) * (q.v - cv)
    if (!alive) {
      const ok = play === 'mark' ? foes.filter(q => s.tick - (shot.get(q.id) ?? -1e9) <= fresh) : foes.filter(q => q.lock >= 0)
      const t = [...ok].sort((a, b) => far(a) - far(b) || a.id - b.id)[0]
      if (t === undefined) return
      goal[g] = { id: t.id, stage: play === 'mark' ? 2 : 1 }
      if (play === 'mark') inp.push({ tick: s.tick, g, op: OP_ATTACK, u: t.id, v: 0 })
      else inp.push({ tick: s.tick, g, op: OP_MOVE, ...behind(s, t, g) })
      return
    }
    if (cur!.stage === 1) {
      const t = s.squads[cur!.id]!, at = behind(s, t, g), r = 3 * U
      if ((cu - at.u) * (cu - at.u) + (cv - at.v) * (cv - at.v) <= r * r || cu >= at.u - r) { inp.push({ tick: s.tick, g, op: OP_ATTACK, u: t.id, v: 0 }); cur!.stage = 2 }
    }
  }
  function behind(s: FieldState, t: Squad, g: 2 | 4): { u: number; v: number } {
    const W = s.map.w * U
    return { u: Math.min(s.map.u * U - 1, t.u + 9 * U), v: g === 2 ? Math.max(3 * U, t.v - 12 * U) : Math.min(W - 3 * U, t.v + 12 * U) }
  }
}
