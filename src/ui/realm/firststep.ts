/**
 * 첫 싸움까지의 길잡이 (형 12-25 「뭘 해야 하는지 몰라서 그냥 꺼」): 목표 띠(goalband.ts)에 두 줄을 더한다.
 *  - 가장 가까운 적의 이름과 방향. 안개는 지킨다: 모르는 군세·방비는 말하지 않고, 이름·방향·걸음 수만
 *  - 지금 할 한 걸음: 적 쪽으로 다가가기 → 정찰 → (밀리면) 징병 → 출정 → 다음 달
 * 가장 가까운 적은 판이 끝날 때까지 남는다. 한 걸음은 남의 땅을 한 번 앗은 뒤로는 노는 군대가 있고 움직이는 군대가 없을 때만 말한다
 * (비평 12-27: 첫 고을을 차지한 뒤로 할 일이 영영 사라져 몇 달이 지나도 갈 곳을 몰랐다). 판을 읽기만 한다 (절대 규칙 2).
 */
import { nodePos } from '../../realm/data/art.ts'
import { friendly, relationOf } from '../../realm/diplomacy.ts'
import { headcount } from '../../realm/battle.ts'
import { foeHeads } from '../../realm/estimate.ts'
import { goalReach, goalRoute } from '../../realm/goal.ts'
import { forceOf, heldBy } from '../../realm/season.ts'
import type { Realm } from '../../realm/types.ts'
import { t } from '../../i18n/index.ts'
import { rn } from '../../i18n/roman.ts'

export type Dir8 = 'e' | 'se' | 's' | 'sw' | 'w' | 'nw' | 'n' | 'ne'
const DIRS: readonly Dir8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
export const DIR_MARK: Readonly<Record<Dir8, string>> = { e: '→', se: '↘', s: '↓', sw: '↙', w: '←', nw: '↖', n: '↑', ne: '↗' }

export interface NearFoe { readonly node: string; readonly faction: string; readonly steps: number; readonly dir: Dir8 }

/** 두 고을 사이의 방향: 지도(북쪽이 위)의 자리로. aspect = 지도 폭 ÷ 높이 */
export function dirOf(r: Realm, from: string, to: string, aspect: number): Dir8 {
  const a = nodePos(r.region, from), b = nodePos(r.region, to)
  if (a === undefined || b === undefined) return 'n'
  const k = Math.round(Math.atan2(b[1] - a[1], (b[0] - a[0]) * aspect) / (Math.PI / 4))
  return DIRS[(k + 8) % 8]!
}

/** 우리 땅(과 `also` 의 자리)에서 길로 가장 가까운, `want` 에 맞는 고을 · 걸음 수 · 떠나는 자리 (소도는 지나지 않는다) */
export function nearestNode(r: Realm, want: (id: string) => boolean, also: readonly string[] = []): { readonly node: string; readonly steps: number; readonly from: string } | null {
  const me = r.player
  const from = new Map<string, string>()
  let front = [...new Set([...Object.values(r.nodes).filter((n) => n.owner === me).map((n) => n.id), ...also.filter((id) => !want(id))])].sort()
  for (const id of front) from.set(id, id)
  const edges = Object.values(r.edges).sort((a, b) => (a.id < b.id ? -1 : 1))
  for (let steps = 1; front.length > 0; steps++) {
    const next = new Set<string>()
    for (const at of front) for (const e of edges) {
      const to = e.a === at ? e.b : e.b === at ? e.a : null
      if (to === null || from.has(to) || r.nodes[to] === undefined || r.nodes[to]!.kind === 'sodo') continue
      from.set(to, from.get(at)!)
      next.add(to)
    }
    front = [...next].sort()
    const hit = front.find(want)
    if (hit !== undefined) return { node: hit, steps, from: from.get(hit)! }
  }
  return null
}

/**
 * 우리 땅이나 밖에 나간 우리 군대에서 가장 가까운, 손잡지 않은 남의 고을 (길로 센 걸음 · only 를 주면 그 가운데서만).
 * 땅에서만 재면 군대가 세 걸음을 다가가도 「4걸음」 그대로였다 (비평 12-27). 길 위의 군대는 떠나온 고을에서 잰다: 닿으면 한 걸음 준다
 */
export function nearFoe(r: Realm, aspect: number, only?: ReadonlySet<string>): NearFoe | null {
  const me = r.player
  const x = nearestNode(r, (id) => {
    const o = r.nodes[id]!.owner
    return o !== null && o !== me && !friendly(r, me, o) && (only === undefined || only.has(id))
  }, Object.values(r.armies).filter((a) => a.faction === me && a.lent === undefined).map((a) => a.at))
  return x === null ? null : { node: x.node, faction: r.nodes[x.node]!.owner!, steps: x.steps, dir: dirOf(r, x.from, x.node, aspect) }
}

/** 화면이 이번 달 고른 것들 */
export interface StepPlan {
  /** 지도에 보이는 고을 (mapview.visibleNodes) */
  readonly vis: ReadonlySet<string>
  /** 출정을 고른 군대나 길 위의 군대가 있다 */
  readonly moving: boolean
  readonly scoutable: readonly string[]
  readonly scouts: readonly string[]
  readonly canDraft: boolean
  readonly drafted: boolean
  /** 백성 탭이 열렸다 (첫 몇 달은 잠겨 있다) */
  readonly canGrow: boolean
}
export type FirstStep =
  | { readonly kind: 'approach' | 'march'; readonly army: string; readonly to: string; readonly dir: Dir8; /** 다가가는 걸음이면: 그 뒤 적까지 남는 걸음 수와 그 적 (한 걸음씩 다른 곳을 가리켜도 같은 길임을 말한다 · 비평 12-26 #4) */ readonly left?: number; readonly foe?: string }
  | { readonly kind: 'scout'; readonly to: string }
  | { readonly kind: 'draft' } | { readonly kind: 'grow' } | { readonly kind: 'wait' } | { readonly kind: 'next' }

/** 다음 한 걸음 · 할 말이 없으면 null */
export function firstStep(r: Realm, foe: NearFoe | null, p: StepPlan, aspect: number): FirstStep | null {
  const me = r.player
  if (foe === null || r.outcome) return null
  // 남의 땅을 한 번 앗아 봤으면 노는 군대가 갈 곳만 말한다 — 밀릴 때의 「징병하세요」·「기다리세요」는 달마다 되풀이될 뿐이라 접는다
  const won = Object.keys(r.factions).some((f) => f !== me && relationOf(r, me, f).took?.[me] !== undefined)
  if (p.moving) return won ? null : { kind: 'next' }
  const men = (id: string): number => headcount(forceOf(r, r.armies[id]!))
  const mine = Object.values(r.armies).filter((a) => a.faction === me && a.march === null && a.lent === undefined && goalReach(r, me, a.at).has(foe.node))
    .sort((a, b) => men(b.id) - men(a.id) || (a.id < b.id ? -1 : 1))[0]
  if (mine === undefined) return won ? null : p.drafted ? { kind: 'next' } : p.canDraft ? { kind: 'draft' } : null
  // 적이 안개 속이다. 그쪽 길에서 지금 보이는 가장 먼 곳까지 다가간다. 닿으면 이웃이 보이고 정찰도 열린다
  if (!p.vis.has(foe.node)) {
    const seen: string[] = []
    const route = goalRoute(r, me, mine.at, foe.node)
    for (const [, to] of route) { if (!p.vis.has(to) || heldBy(r, to, me) !== null) break; seen.push(to) } // 싸우지 않는 군대가 선 빈 땅으로는 이끌지 않는다
    const to = seen[seen.length - 1]
    return to === undefined ? null : { kind: 'approach', army: mine.id, to, dir: dirOf(r, mine.at, to, aspect), left: route.length - seen.length, foe: foe.faction }
  }
  const range = foeHeads(r, me, foe.node)?.all ?? null // 소식으로 어림한 사람 수 · 모르면 null
  if (range === null && p.scoutable.includes(foe.node)) {
    if (p.scouts.includes(foe.node)) return { kind: 'next' }
    if (p.scouts.length === 0) return { kind: 'scout', to: foe.node }
  }
  if (range !== null && men(mine.id) < range[1]) return won ? null : p.drafted ? { kind: 'next' } : p.canDraft ? { kind: 'draft' } : { kind: p.canGrow ? 'grow' : 'wait' }
  return { kind: 'march', army: mine.id, to: foe.node, dir: foe.dir }
}

/** 가장 가까운 적 한 줄. 누르면 지도가 그쪽으로 간다 */
export function nearFoeHtml(r: Realm, foe: NearFoe | null, icon: string, esc: (s: string) => string): string {
  if (foe === null) return ''
  const name = rn(r.factions[foe.faction]?.name ?? '')
  return `<div class="gnear" data-tip="${esc(t('gf.near'))}"><img src="${icon}" alt="${esc(t('gf.near'))}"><button class="gnr" data-act="foe-at" data-to="${foe.node}">${DIR_MARK[foe.dir]} ${esc(name)} <small>${t(`dir8.${foe.dir}`)} · ${t('gb.steps', { n: foe.steps })}</small></button></div>`
}

/** 다음 할 일 한 줄. 누르면 그 자리에서 그 일이 열린다 */
export function firstStepHtml(r: Realm, s: FirstStep | null, turn: string, esc: (s: string) => string): string {
  if (s === null) return ''
  const name = 'to' in s ? r.nodes[s.to]?.name ?? '' : ''
  const toward = s.kind === 'approach' && s.foe !== undefined && s.left !== undefined && s.left > 0 ? t('ff.toward', { foe: rn(r.factions[s.foe]?.name ?? ''), n: s.left }) : ''
  const [act, line] = s.kind === 'approach' ? [`send-army" data-army="${s.army}" data-node="${s.to}`, t('ff.approach', { dir: t(`dir8.${s.dir}`), name }) + toward]
    : s.kind === 'march' ? [`send-army" data-army="${s.army}" data-node="${s.to}`, t('ff.march', { name })]
      : s.kind === 'scout' ? [`scout" data-node="${s.to}`, t('ff.scout', { name })]
        : s.kind === 'draft' ? ['tab" data-tab="draft', t('ff.draft')]
          : s.kind === 'grow' ? ['tab" data-tab="people', t('ff.grow')]
            : ['', t(s.kind === 'wait' ? 'ff.wait' : 'ff.next', { turn })]
  const body = `<b>${t('ff.label')}</b> ${esc(line)}`
  return act === '' ? `<div class="gfstep">${body}</div>` : `<button class="gfstep" data-act="${act}">${body}</button>`
}
