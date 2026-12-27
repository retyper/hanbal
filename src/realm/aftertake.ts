/**
 * 고을을 차지한 뒤 고르는 하나 (형 12-24 「전투 이기거나 적 마을 차지하면 획득하는 게 전혀 없음」 · 조사 12-25 「이긴 뒤 30초에 고르는 것을 하나 둔다」)
 *
 *   haul  곳간을 모두 실어 온다 — 곡식과 철이 더 들어오고, 그 고을의 집이 떠난다
 *   calm  백성을 다독인다       — 곡식을 풀어 집이 돌아오고, 이웃 나라들이 좋게 본다
 *   chase 달아나는 적을 쫓는다  — 그 싸움에 져 물러난 적군이 더 잃고, 우리 군대는 지쳐 사기가 내린다
 *
 * 결과 판에서 고르면 명령(after)으로 적혀 다음 달 맨 앞에 치른다: 다른 나라의 청에 답하는 것보다도 먼저라 고른 순간 본 값이 그대로 걸린다.
 * 집만 다른 명령 뒤에 움직인다(settleAfter): 화면의 징병 · 이주 한도는 고르기 전 집으로 재므로, 집이 먼저 떠나면 화면이 받아 준 명령이 말없이 빠졌다 (12-27).
 * 한 고을에 하나 · 고르지 않아도 된다. AI 는 고르지 않는다 (판 지문이 그대로다).
 * 화면이 보이는 값과 엔진이 거는 값은 같은 셈(afterFx)이다.
 */
import { P } from '../tune/params.ts'
import { headcount } from './battle.ts'
import { addFavor, relationOf } from './diplomacy.ts'
import { homeRoom, inboundOf, stockOf } from './economy.ts'
import { scaleMen } from './kit.ts'
import type { AfterWhat, Army, Order, Realm, ReportLine } from './types.ts'

export interface AfterFx {
  readonly what: AfterWhat
  readonly node: string
  /** + 들어온다 · − 나간다 */
  readonly grain: number
  readonly iron: number
  /** 그 고을의 집 — + 돌아온다 · − 떠난다 */
  readonly homes: number
  /** 이웃 나라마다 오르는 호감과 그 나라들 */
  readonly favor: number
  readonly favorTo: readonly string[]
  /** 쫓는 적군과 그 군대가 잃는 사람 · 쫓기 전 사람 */
  readonly army?: string
  readonly foe?: string
  readonly foeMen: number
  readonly foeHad: number
  /** 그 고을에 든 우리 군대의 사기 (0.05 = 5%) */
  readonly morale: number
  /** 못 고르는 까닭 — 곡식이 모자란다 */
  readonly short?: true
}

const men = (a: Army): number => headcount({ mix: a.mix })

/** 차지한 바로 다음 달인가 — 우리 고을이고, 지난 턴에 빼앗았다 */
export const freshTake = (r: Realm, faction: string, node: string): boolean => {
  const n = r.nodes[node]
  return n !== undefined && n.owner === faction && n.takenAt === r.season - 1
}

/** 곡식 값의 자 — 그 고을이 한 해 거둘 몫. 나라가 크면 지난 가을걷이에 견줘 바닥이 있다 (큰 나라에서도 뜻이 있게) */
const ruler = (r: Realm, faction: string, node: string): number =>
  Math.max((r.nodes[node]?.hh ?? 0) * P.realm.harvestPerHH, faction === r.player ? (r.lastHarvest ?? 0) * P.realm.afterNation : 0)

/** 우리와 땅이 닿은 나라 — 싸우는 나라는 뺀다 */
function bordering(r: Realm, faction: string): string[] {
  const out = new Set<string>()
  for (const e of Object.values(r.edges)) {
    const a = r.nodes[e.a]?.owner ?? null, b = r.nodes[e.b]?.owner ?? null
    const other = a === faction ? b : b === faction ? a : null
    if (other !== null && other !== faction && r.factions[other] !== undefined && relationOf(r, faction, other).state !== 'war') out.add(other)
  }
  return [...out].sort()
}

/** 고른 것 하나가 하는 일 — 못 고르는 것이면 null (고을을 안 빼앗았다 · 쫓을 적이 없다) */
export function afterFx(r: Realm, faction: string, node: string, what: AfterWhat, army?: string): AfterFx | null {
  if (!freshTake(r, faction, node)) return null
  const R = P.realm
  const n = r.nodes[node]!
  const base = { what, node, grain: 0, iron: 0, homes: 0, favor: 0, favorTo: [] as string[], foeMen: 0, foeHad: 0, morale: 0 }
  const rule = ruler(r, faction, node)
  switch (what) {
    case 'haul':
      if (Math.round(n.hh * R.afterHaulHomes) <= 0) return null // 집이 없는 고을은 싣고 올 것도 치를 값도 없다 — 큰 나라에서는 거저 곡식이 들어왔다 (12-27)
      return { ...base, grain: Math.max(1, Math.round(rule * R.afterHaulGrain)), iron: Math.max(1, Math.round(rule * R.afterHaulIron)), homes: -Math.round(n.hh * R.afterHaulHomes) }
    case 'calm': {
      const favorTo = bordering(r, faction)
      const homes = Math.min(Math.max(0, homeRoom(n) - n.hh), Math.round(n.hh * R.afterCalmHomes))
      // 돌아올 집도 좋게 볼 이웃도 없으면 고를 뜻이 없다
      if (homes <= 0 && favorTo.length === 0) return null
      // 값은 얻는 것만큼 — 돌아오는 집과 이웃의 호감. 나라 바닥(afterNation)으로 치면 큰 나라에서 집 아홉에 곡식 일흔여섯을 달라 했고, 고을 몫으로만 치면 집 열넷이 곡식 하나였다 (12-27)
      const cost = Math.max(1, Math.round(homes * R.afterCalmHome + favorTo.length * R.afterCalmFavor * R.afterCalmGrain))
      return { ...base, grain: -cost, homes, favor: favorTo.length > 0 ? R.afterCalmFavor : 0, favorTo, ...(stockOf(r, faction).grain < cost ? { short: true as const } : {}) }
    }
    case 'chase': {
      const a = army !== undefined ? r.armies[army] : undefined
      if (a === undefined || a.faction === faction || relationOf(r, faction, a.faction).state === 'truce' || relationOf(r, faction, a.faction).state === 'ally') return null
      // 그 고을 바로 옆으로 물러난 군대만 — 멀리 간 군대는 못 쫓는다
      if (!Object.values(r.edges).some((e) => (e.a === node && e.b === a.at) || (e.b === node && e.a === a.at))) return null
      const had = men(a), lost = Math.round(had * R.afterChase)
      return lost > 0 ? { ...base, army: a.id, foe: a.faction, foeMen: lost, foeHad: had, morale: -R.afterChaseMorale } : null
    }
  }
}

/** 결과 판에 놓을 것 — fled 는 그 싸움에 져 물러난 적군들 (가장 큰 군대 하나를 쫓는다) */
export function afterChoices(r: Realm, faction: string, node: string, fled: readonly string[]): AfterFx[] {
  const big = [...fled].filter((id) => r.armies[id] !== undefined).sort((x, y) => men(r.armies[y]!) - men(r.armies[x]!) || (x < y ? -1 : 1))[0]
  return [afterFx(r, faction, node, 'haul'), afterFx(r, faction, node, 'calm'), afterFx(r, faction, node, 'chase', big)].filter((x): x is AfterFx => x !== null)
}

type AfterLine = Extract<ReportLine, { kind: 'after' }>
/** 먼저 치른 것 — 우리 곳간에 들고 난 것(사건 카드의 값은 이것을 뺀 곳간이 바탕이다)과 다른 명령 뒤에 움직일 집 */
export interface AfterPaid { readonly grain: number; readonly iron: number; readonly homes: ReadonlyArray<{ readonly faction: string; readonly line: AfterLine }> }
export const NO_AFTER: AfterPaid = { grain: 0, iron: 0, homes: [] }

/** 고른 것을 치른다 — 청의 답과 다른 명령보다 먼저. 한 고을에 하나 (먼저 적힌 것) · 집은 settleAfter 가 옮긴다 */
export function applyAfter(r: Realm, orders: readonly Order[], lines: ReportLine[]): AfterPaid {
  const done = new Set<string>()
  const paid = { grain: 0, iron: 0, homes: [] as Array<{ faction: string; line: AfterLine }> }
  for (const o of orders) {
    if (o.kind !== 'after' || done.has(o.node)) continue
    const fx = afterFx(r, o.faction, o.node, o.what, o.army)
    if (fx === null || fx.short === true) continue
    done.add(o.node)
    const st = stockOf(r, o.faction)
    st.grain += fx.grain
    st.iron += fx.iron
    if (o.faction === r.player) { paid.grain += fx.grain; paid.iron += fx.iron }
    for (const f of fx.favorTo) addFavor(r, o.faction, f, fx.favor)
    if (fx.army !== undefined) {
      scaleMen(r.armies[fx.army]!, 1 - fx.foeMen / Math.max(1, fx.foeHad))
      for (const a of Object.values(r.armies)) if (a.faction === o.faction && a.at === o.node && a.march === null) a.morale = Math.max(P.realm.moraleFloor, a.morale + fx.morale)
    }
    const line: AfterLine = { kind: 'after', faction: o.faction, node: o.node, what: o.what, grain: fx.grain, iron: fx.iron, homes: fx.homes, foe: fx.foe ?? null, men: fx.foeMen, ...(fx.favor > 0 ? { favor: fx.favor } : {}) }
    lines.push(line)
    if (fx.homes !== 0) paid.homes.push({ faction: o.faction, line })
  }
  return paid
}

/** 고른 것의 집을 옮긴다 — 다른 명령을 다 치른 뒤. 돌아오는 집은 그때 남은 자리만큼 · 보고 줄에는 실제로 움직인 수가 남는다 */
export function settleAfter(r: Realm, paid: AfterPaid): void {
  for (const { faction, line } of paid.homes) {
    const n = r.nodes[line.node]
    if (n === undefined) continue
    const d = line.homes > 0 ? Math.max(0, Math.min(line.homes, homeRoom(n) - n.hh - inboundOf(n, faction))) : -Math.min(n.hh, -line.homes)
    n.hh += d
    ;(line as { homes: number }).homes = d
  }
}
