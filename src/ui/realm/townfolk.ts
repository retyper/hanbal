/**
 * 마을 안 사람들 — 길 위를 걷고, 볼일 있는 곳에 닿으면 멈춰 섰다가 다음 곳으로 간다.
 * 형 12-24: 「마을에서 개발할때는 사람들이 너무 그림둥둥떠다님. 실제npc로 안느껴짐. 그리고 뭐 누를때마다 다 처음시작위치로 순간이동함.」
 *
 * 전엔 townViewHtml 이 사람을 글로 짓고 CSS keyframes 로 직선 위를 미끄러뜨렸다 — 무엇을 누를 때마다 판 글이 통째로 다시 들어가
 * 애니메이션이 0초부터 다시 돌아 모두 처음 자리로 튀었다. 이제 사람 층(.tvfolk)은 한 번만 만들어 이 모듈이 쥐고 있고,
 * 판 글이 다시 들어가면 새 판(.tvboard)에 같은 층을 옮겨 붙인다 — 자리·걸음·하던 일이 그대로 이어진다.
 *
 * 움직임: rAF 하나 · 사람마다 transform(옮김·크기) 한 줄과 띠 칸 넘김뿐 (넓은 칸의 filter·그라디언트 없음 · 메모리 mobile-gpu-layer-limit).
 * 탭이 가려지면 고리를 세운다(절대 규칙 4) · 사람 층이 화면에서 빠지면(마을을 나감·궁전 판) 고리도 선다.
 * 쉬는 때(q-rest)에도 그 자리에 선 채 고리를 세우고, 쉼이 풀리면 이어서 돈다. 초당 folkFps 장 · 지난 장과 같은 값은 style 에 다시 쓰지 않는다.
 * 판 상태는 읽지도 쓰지도 않는다 — 받은 것(고을 id · 집 수 · 터 꼴)만으로 정한다. 난수는 고을 id 씨앗.
 *
 * 그림: 주민 옆 걷기 8칸 + 서기 2칸 띠 셋, 앞·뒤 걷기 8칸씩(VILLAGER_ANIM · 위아래 길에서 쓴다), 일꾼 메질 8칸(BUILDER_ANIM).
 * 멈추면 옆모습 서기 칸으로 선다.
 */
import { BUILDER_ANIM, VILLAGER_ANIM } from '../../realm/data/art.ts'
import { P } from '../../tune/params.ts'
import { TOWN_LOTS, townHands, townZ, type TownSlot } from './townview.ts'

/** 수치는 전부 여기 — 자리 값은 바탕 그림(1376×768)의 화소 */
const F = {
  W: 1376,
  H: 768,
  /** 걷기 띠 한 바퀴(8칸)에 나아가는 거리 ÷ 칸 높이 — 발이 미끄러지지 않게 걸음 칸은 간 거리로만 넘긴다 */
  strideCell: 1.15,
  /** 1초에 걷기 띠 몇 바퀴 (사람마다 ±cadenceVar) */
  cadence: 0.62,
  cadenceVar: 0.15,
  /** 비스듬히 내려다본 그림 — 위아래로 가는 길은 화면에서 이만큼 눌려 보인다 (화면 세로 1 = 땅 isoY) */
  isoY: 1.7,
  /** 멀수록(위) 작게: 크기 = scaleTop + scaleGain × (세로 자리 0~1) */
  scaleTop: 0.8,
  scaleGain: 0.4,
  /** 사람마다 제 줄 — 길 가운데에서 이만큼 비켜 걷는다 (마주 오는 사람과 포개지지 않게) */
  laneX: 9,
  laneY: 5,
  /** 볼일 보며 서 있는 시간 (초) */
  dwellMin: 3.5,
  dwellMax: 9,
  /** 일꾼: 한 번 메질하는 시간 · 그 뒤 통나무를 가지러 갈 확률 · 가서 머무는 시간 */
  hammerMin: 9,
  hammerMax: 18,
  fetchChance: 0.25,
  fetchDwell: 2.5,
  /** 메질 한 번 (초) · 터를 톡톡 누른 동안(.cheer) */
  hammerS: 0.9,
  hammerCheerS: 0.45,
  /** 앞사람과 같은 쪽으로 걸을 때 이 거리(땅) 안이면 늦춘다 */
  followDist: 34,
  followSlow: 0.4,
  /** 거의 포개졌으면(이 거리 안) 뒤 차례 사람이 물러선다 */
  crowdDist: 18,
  /** 서 있을 때 숨 — 세로 크기가 이만큼 줄었다 는다 (발은 땅에 붙은 채) */
  breath: 0,
  breathHz: 0.38,
  /** 한 프레임에 넘길 수 있는 가장 긴 시간 (초) — 프레임이 끊겨도 사람이 건너뛰지 않는다 */
  dtMax: 0.1,
  /** 처음 열 때 걷는 중으로 시작하는 몫 */
  startWalking: 0.4,
  /** 터 안 마당의 일꾼 자리 (터 폭에 대한 몫 · 옛 자리 그대로) */
  yardRx: 0.3,
  yardUp: 0.3,
  yardRy: 0.1,
  /** 멈춘 자세로 쓰는 걷기 칸 (띠마다 · 두 발이 가장 모인 칸 · tools/out/town-npc/probe 로 잼) */
  /** 서 있다 걷기 시작할 때의 걷기 칸 (다리가 몸 밑에 모인 칸) */
  standFrame: [2, 2, 2] as readonly number[],
  /** 일꾼이 걸을 때 쓰는 주민 띠 (괭이 멘 농부 — 일꾼과 같은 차림) */
  builderWalk: 1,
  /** 가는 길이 이만큼 세로이면(가로 몫이 이 값 아래) 앞·뒤 걷기 띠 · 옆으로 돌아오는 문턱은 조금 높게(경계에서 깜빡이지 않게) */
  vertIn: 0.38,
  vertOut: 0.52,
} as const

type Pt = readonly [number, number]
/** 길목 — 십자 흙길 · 문 · 우물 앞 · 아래 터 앞 */
const NODES: Readonly<Record<string, Pt>> = {
  gN: [684, 104], n1: [684, 172], n2: [685, 275], c: [686, 384], n3: [688, 480], n4: [690, 585], gS: [692, 644],
  // 가로 길은 길 띠(363~393)의 아래쪽으로 — 위 터 이름표(터 아랫단 358)를 덜 가리게 · 아래 터 윗모서리(395)는 넘지 않게
  w1: [600, 388], w2: [525, 388], w3: [400, 388], w4: [290, 388], w5: [250, 388],
  e1: [770, 388], e2: [850, 388], e3: [960, 388], e4: [1040, 388], e5: [1118, 388],
  wl: [744, 192], s2: [590, 572], s3: [790, 572],
}
const EDGES: ReadonlyArray<readonly [string, string]> = [
  ['gN', 'n1'], ['n1', 'n2'], ['n2', 'c'], ['c', 'n3'], ['n3', 'n4'], ['n4', 'gS'],
  ['c', 'w1'], ['w1', 'w2'], ['w2', 'w3'], ['w3', 'w4'], ['w4', 'w5'],
  ['c', 'e1'], ['e1', 'e2'], ['e2', 'e3'], ['e3', 'e4'], ['e4', 'e5'],
  ['n1', 'wl'], ['n4', 's2'], ['n4', 's3'],
]
/** 터(그림 자리 0~3) 앞 길목 */
const LOT_GATE = ['w2', 'e2', 's2', 's3'] as const

interface Spot { readonly x: number; readonly y: number; /** 서서 보는 쪽 (1 오른쪽 · -1 왼쪽 · 0 오던 대로) */ readonly face: number }
/** 볼일 보는 곳 — anchor 길목까지 길로 가서 자리(slots)로 들어선다 · w 는 주민 띠(아낙·농부·물지게)마다 끌리는 정도 */
interface Dest { readonly key: string; readonly anchor: string; readonly slots: readonly Spot[]; readonly w: readonly [number, number, number]; /** 둘이 마주 서는 자리 — 한 사람이 서 있으면 더 끌린다 */ readonly meet?: boolean }
const sp = (x: number, y: number, face: number): Spot => ({ x, y, face })
const FIXED: readonly Dest[] = [
  { key: 'well', anchor: 'wl', slots: [sp(733, 181, 1), sp(774, 194, -1)], w: [2, 1, 4] },
  { key: 'hut3', anchor: 'n1', slots: [sp(616, 188, -1), sp(642, 197, -1)], w: [2, 2, 1] },
  { key: 'houseB', anchor: 'wl', slots: [sp(818, 197, 1)], w: [2, 1, 2] },
  { key: 'logs', anchor: 'w4', slots: [sp(300, 324, -1)], w: [0.3, 2, 0.5] },
  { key: 'hut1', anchor: 'w4', slots: [sp(384, 265, 1)], w: [2, 2, 1] },
  { key: 'houseD', anchor: 'e4', slots: [sp(1040, 358, 1), sp(1084, 362, -1)], w: [2, 1, 2] },
  { key: 'gateN', anchor: 'gN', slots: [sp(671, 106, -1), sp(699, 108, 1)], w: [0.5, 0.7, 0.7] },
  { key: 'gateS', anchor: 'gS', slots: [sp(678, 648, -1), sp(706, 652, 1)], w: [0.5, 0.7, 0.7] },
  { key: 'endW', anchor: 'w5', slots: [sp(244, 380, -1)], w: [0.4, 0.6, 0.4] },
  { key: 'endE', anchor: 'e5', slots: [sp(1124, 378, 1)], w: [0.4, 0.6, 0.4] },
  { key: 'meetA', anchor: 'c', slots: [sp(620, 400, 1), sp(660, 401, -1)], w: [2, 2, 2], meet: true },
  { key: 'meetB', anchor: 'c', slots: [sp(704, 414, 1), sp(744, 415, -1)], w: [2, 2, 2], meet: true },
  { key: 'meetC', anchor: 'n4', slots: [sp(630, 603, 1), sp(670, 604, -1)], w: [1, 1, 1], meet: true },
]
/** 선 일터 앞 — 이름표(터 아랫단 가운데 · 폰에선 그림 화소로 190 폭)를 가리지 않게 옆으로 · 아래 터는 터 그림보다 앞(아래)에 */
const LOT_SPOTS: ReadonlyArray<readonly Spot[]> = [
  [sp(398, 362, 1), sp(352, 365, 1)],
  [sp(976, 362, -1)],
  [sp(566, 573, -1), sp(608, 582, -1)],
  [sp(814, 573, 1), sp(772, 582, 1)],
]
/** 일터마다 누가 끌리나 (아낙 · 농부 · 물지게) */
const LOT_W: Readonly<Record<string, readonly [number, number, number]>> = {
  paddy: [1, 4, 1], ranch: [1, 4, 1], lumber: [1, 4, 1], saltpan: [1, 4, 2],
  market: [4, 1.5, 3], jeotgal: [4, 1.5, 3],
}
const LOT_W_DEFAULT: readonly [number, number, number] = [1.5, 1.5, 1.5]

/** 길 — 길목 사이 가장 짧은 길 (길목이 스물이라 그때그때 센다) */
const NEAR: Readonly<Record<string, readonly string[]>> = ((): Record<string, string[]> => {
  const m: Record<string, string[]> = {}
  for (const k of Object.keys(NODES)) m[k] = []
  for (const [a, b] of EDGES) { m[a]!.push(b); m[b]!.push(a) }
  return m
})()
const ground = (dx: number, dy: number): number => Math.hypot(dx, dy * F.isoY)
function route(from: string, to: string): string[] {
  if (from === to) return [from]
  const dist: Record<string, number> = { [from]: 0 }
  const prev: Record<string, string> = {}
  const open = [from]
  while (open.length > 0) {
    open.sort((a, b) => dist[a]! - dist[b]!)
    const at = open.shift()!
    if (at === to) break
    for (const nx of NEAR[at]!) {
      const d = dist[at]! + ground(NODES[nx]![0] - NODES[at]![0], NODES[nx]![1] - NODES[at]![1])
      if (dist[nx] === undefined || d < dist[nx]!) { dist[nx] = d; prev[nx] = at; if (!open.includes(nx)) open.push(nx) }
    }
  }
  const out = [to]
  while (out[0] !== from && prev[out[0]!] !== undefined) out.unshift(prev[out[0]!]!)
  return out
}

function seedOf(s: string): number {
  let h = 2166136261
  for (let j = 0; j < s.length; j++) h = Math.imul(h ^ s.charCodeAt(j), 16777619)
  return h >>> 0
}
/** 씨앗 있는 작은 난수 (mulberry32) */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Way { readonly x: number; readonly y: number; /** 이 점이 길목이면 그 이름 */ readonly node: string | null; /** 터 안 마당으로 드나드는 걸음 — 터 그림보다 위에 그린다 */ readonly yard: boolean }
interface Folk {
  readonly el: HTMLElement
  readonly pic: HTMLElement
  readonly dust: HTMLElement
  readonly i: number
  /** 주민 띠 (0 아낙 · 1 농부 · 2 물지게) */
  readonly v: number
  /** 짓는 터가 있으면 일꾼이 되는 사람 */
  readonly builder: boolean
  readonly laneX: number
  readonly laneY: number
  readonly cad: number
  x: number
  y: number
  face: number
  /** 걷는 모습 — 0 옆 · 1 앞(아래로 옴) · 2 뒤(위로 감) */
  dir: 0 | 1 | 2
  mode: 'walk' | 'stand' | 'work'
  path: Way[]
  /** 지금 있는(향하는) 길목 */
  at: string
  /** 걷기 띠 몇 바퀴째 (간 거리로만 는다) */
  phase: number
  /** 남은 머무는 시간 (초) */
  dwell: number
  /** 잡아 둔 자리 */
  hold: string | null
  /** 닿으면 설 자리 */
  goal: { readonly spot: Spot; readonly work: boolean; readonly dwell: number } | null
  /** 일꾼: 터로 가는 중·메질 중('site') · 통나무 가지러('fetch') */
  task: 'none' | 'site' | 'fetch'
  /** 터 안 마당에 있다 (그림 자리) — 터 그림보다 위에 */
  yard: boolean
  // 그린 값 (같으면 다시 쓰지 않는다)
  dFrame: number
  dZ: number
  dDir: number
  dWork: boolean
  dT: string
  dDustO: string
  dDustT: string
}

interface State {
  readonly id: string
  readonly layer: HTMLElement
  readonly rand: () => number
  folk: Folk[]
  /** 볼일 보는 곳 (붙박이 + 선 일터 앞) */
  dests: Dest[]
  /** 짓는 터의 그림 자리 (없으면 -1) */
  busy: number
  /** 자리 → 잡은 사람 */
  held: Map<string, number>
  /** 판 폭 ÷ 1376 · 사람 칸 높이(화면 화소) */
  k: number
  ph: number
  still: boolean
  /** 쉬는 때(q-rest) — 그 자리에 선 채 고리만 세운다 (풀리면 이어서) */
  rest: boolean
  clock: number
}

let S: State | null = null
let raf = 0
let last = 0
let watch: ResizeObserver | null = null
let wired = false
/** 앱 뿌리(.ap)의 class 를 본다 — 쉼(q-rest)·저사양·움직임 줄이기가 켜지고 꺼질 때만 (타이머 없이) */
let mood: MutationObserver | null = null
let moodOf: Element | null = null
let rmq: MediaQueryList | null | undefined
const reduced = (): boolean => { if (rmq === undefined) { try { rmq = window.matchMedia('(prefers-reduced-motion: reduce)') } catch { rmq = null } } return rmq?.matches === true }

/** 마을 안 사람 층의 입력 — 판을 읽은 값 그대로 (townViewHtml 과 같은 것) */
export interface TownFolkIn {
  readonly id: string
  readonly hh: number
  readonly slots: readonly TownSlot[]
  /** 터마다 그림의 자리 (TOWN_LOTS 차례) */
  readonly places: readonly number[]
}

const lanePt = (f: Pick<Folk, 'laneX' | 'laneY'>, id: string): Way => ({ x: NODES[id]![0] + f.laneX, y: NODES[id]![1] + f.laneY, node: id, yard: false })

/** 터 안 마당의 일꾼 자리 — 돌 테두리 안쪽에 둥글게 (옛 자리 그대로) */
function yardSpot(place: number, k: number, m: number): Spot {
  const L = TOWN_LOTS[place]!
  const ang = Math.PI * (0.15 + 0.7 * (k + 0.5) / Math.max(1, m))
  const x = (L.x + Math.cos(ang) * L.w * F.yardRx) * F.W
  const y = (L.y - L.w * F.yardUp + Math.sin(ang) * L.w * F.yardRy) * F.H
  return { x, y, face: x > L.x * F.W ? -1 : 1 }
}

function buildersOf(n: number): number { return Math.max(2, Math.min(4, Math.round(n * 0.4))) }

function release(s: State, f: Folk): void {
  if (f.hold !== null && s.held.get(f.hold) === f.i) s.held.delete(f.hold)
  f.hold = null
}

/** 지금 자리에서 길목 anchor 를 거쳐 spot 까지 */
function headTo(s: State, f: Folk, anchor: string, spot: Spot, hold: string, work: boolean, dwell: number, yard: boolean): void {
  release(s, f)
  const leavingYard = f.yard
  // 걷는 중이면 향하던 길목부터 잇는다 (지나온 길목으로 되돌아가지 않게)
  const from = f.mode === 'walk' ? f.path.find((w) => w.node !== null)?.node ?? f.at : f.at
  const way: Way[] = route(from, anchor).map((id) => ({ ...lanePt(f, id), yard: false }))
  // 터 마당에서 나오는 첫 걸음은 터 그림보다 위에 그린 채로
  if (leavingYard && way.length > 0) way[0] = { ...way[0]!, yard: true }
  // 이미 그 길목 쪽에 서 있으면 첫 길목으로 되돌아가지 않는다
  while (way.length > 1 && ground(way[0]!.x - f.x, way[0]!.y - f.y) < 4) way.shift()
  way.push({ x: spot.x, y: spot.y, node: null, yard })
  f.path = way
  f.goal = { spot, work, dwell }
  f.hold = hold
  s.held.set(hold, f.i)
  // 서 있다 걷기 시작하면 서 있던 칸부터 넘긴다 (칸이 튀지 않게)
  if (f.mode !== 'walk') f.phase = F.standFrame[f.v]! / VILLAGER_ANIM[f.v]!.nf
  f.mode = 'walk'
}

/** 다음 볼일 — 띠마다 끌리는 곳 · 빈 자리가 있는 곳 · 방금 있던 곳은 빼고 */
function pickDest(s: State, f: Folk): { d: Dest; slot: number } | null {
  const here = f.hold?.split(':')[0] ?? ''
  const opts: Array<{ d: Dest; slot: number; w: number }> = []
  for (const d of s.dests) {
    if (d.key === here) continue
    const free = d.slots.findIndex((_, j) => !s.held.has(`${d.key}:${j}`))
    if (free < 0) continue
    const taken = d.slots.length - d.slots.filter((_, j) => !s.held.has(`${d.key}:${j}`)).length
    opts.push({ d, slot: free, w: d.w[f.v]! * (d.meet === true && taken === 1 ? 3 : 1) })
  }
  let sum = 0
  for (const o of opts) sum += o.w
  if (sum <= 0) return null
  let r = s.rand() * sum
  for (const o of opts) { r -= o.w; if (r <= 0) return o }
  return opts[opts.length - 1]!
}

function next(s: State, f: Folk): void {
  if (f.builder && s.busy >= 0) {
    const m = s.folk.filter((x) => x.builder).length
    if (f.task === 'site' && f.mode === 'work' && s.rand() < F.fetchChance) {
      // 통나무 더미(자리가 찼으면 우물)에 다녀온다
      const d = s.dests.find((x) => (x.key === 'logs' || x.key === 'well') && x.slots.some((_, j) => !s.held.has(`${x.key}:${j}`)))
      if (d !== undefined) {
        const j = d.slots.findIndex((_, q) => !s.held.has(`${d.key}:${q}`))
        f.task = 'fetch'
        headTo(s, f, d.anchor, d.slots[j]!, `${d.key}:${j}`, false, F.fetchDwell, false)
        return
      }
    }
    if (f.task === 'site' && f.mode === 'work') { f.dwell = F.hammerMin + s.rand() * (F.hammerMax - F.hammerMin); return }
    f.task = 'site'
    headTo(s, f, LOT_GATE[s.busy]!, yardSpot(s.busy, f.i, m), `yard:${f.i}`, true, F.hammerMin + s.rand() * (F.hammerMax - F.hammerMin), true)
    return
  }
  f.task = 'none'
  const o = pickDest(s, f)
  if (o === null) { f.mode = 'stand'; f.dwell = F.dwellMin; return }
  headTo(s, f, o.d.anchor, o.d.slots[o.slot]!, `${o.d.key}:${o.slot}`, false, F.dwellMin + s.rand() * (F.dwellMax - F.dwellMin), false)
}

function step(s: State, dt: number): void {
  const cheer = s.layer.parentElement?.classList.contains('cheer') === true
  for (const f of s.folk) {
    if (f.mode !== 'walk') {
      if (f.mode === 'work') f.phase += dt / (cheer ? F.hammerCheerS : F.hammerS)
      f.dwell -= dt
      if (f.dwell <= 0) next(s, f)
      continue
    }
    const to = f.path[0]
    if (to === undefined) { arrive(f); continue }
    const dx = to.x - f.x
    const dy = to.y - f.y
    const g = ground(dx, dy)
    // 같은 쪽으로 걷는 앞사람에게 바싹 붙으면 늦춘다 (포개져 한 덩이로 걷지 않게)
    let slow = 1
    if (g > 0.01) {
      for (const o of s.folk) {
        if (o === f || o.mode !== 'walk' || o.path[0] === undefined) continue
        const ox = o.x - f.x
        const oy = (o.y - f.y) * F.isoY
        const od = Math.hypot(ox, oy)
        if (od > F.followDist || od < 0.01) continue
        const ahead = (ox * dx + oy * dy * F.isoY) / (od * g)
        const odx = o.path[0].x - o.x
        const ody = (o.path[0].y - o.y) * F.isoY
        const same = (odx * dx + ody * dy * F.isoY) / (Math.max(0.01, Math.hypot(odx, ody)) * g)
        if (same > 0.5 && (ahead > 0.3 || (od < F.crowdDist && o.i < f.i))) { slow = F.followSlow; break }
      }
    }
    // 걸음 한 바퀴에 가는 땅 거리 (그림 화소) — 화면에서 칸 높이 × strideCell × 크기
    const sc = F.scaleTop + F.scaleGain * (f.y / F.H)
    const stride = Math.max(1, (F.strideCell * s.ph * sc) / Math.max(0.01, s.k))
    const go = f.cad * slow * dt * stride
    if (Math.abs(dx) > g * 0.25) f.face = dx > 0 ? 1 : -1
    if (g > 0.5) { const side = Math.abs(dx) / g; if (side < F.vertIn) f.dir = dy > 0 ? 1 : 2; else if (side > F.vertOut) f.dir = 0 }
    if (go >= g) {
      f.x = to.x; f.y = to.y
      f.phase += g / stride
      f.yard = to.yard && to.node === null // 마당 자리에 들어섰을 때만 남는다 · 길목에 나오면 여느 앞뒤로
      if (to.node !== null) f.at = to.node
      f.path.shift()
      if (f.path.length === 0) arrive(f)
    } else {
      f.x += (dx / g) * go
      f.y += (dy / g) * go
      f.phase += go / stride
      if (to.yard) f.yard = true
    }
  }
}

function arrive(f: Folk): void {
  const g = f.goal
  f.mode = g?.work === true ? 'work' : 'stand'
  f.dwell = g?.dwell ?? F.dwellMin
  if (g !== null && g.spot.face !== 0) f.face = g.spot.face
  if (f.mode === 'work') f.phase = f.phase % 1
}

function draw(s: State): void {
  const n = s.folk.length
  for (const f of s.folk) {
    const yf = f.y / F.H
    const sc = F.scaleTop + F.scaleGain * yf
    const work = f.mode === 'work'
    const breath = f.mode === 'stand' && !s.still ? 1 - F.breath * (0.5 + 0.5 * Math.sin(s.clock * Math.PI * 2 * F.breathHz + f.i * 1.7)) : 1
    const tf = `translate3d(${(f.x * s.k).toFixed(1)}px,${(f.y * s.k).toFixed(1)}px,0) scale(${(sc * f.face).toFixed(3)},${(sc * breath).toFixed(3)})`
    if (tf !== f.dT) { f.dT = tf; f.el.style.transform = tf }
    if (work !== f.dWork) { f.dWork = work; f.el.classList.toggle('work', work); f.dFrame = -1 }
    const art = VILLAGER_ANIM[f.v]!
    // 앞·뒤 띠는 걸을 때만 — 서면 옆모습 서기 칸
    const dir = f.mode === 'walk' ? f.dir : 0
    if (dir !== f.dDir) { f.dDir = dir; f.el.classList.toggle('tvf-fr', dir === 1); f.el.classList.toggle('tvf-bk', dir === 2); f.dFrame = -1 }
    const nf = work ? BUILDER_ANIM.nf : art.nf, cells = work || dir !== 0 ? nf : art.cells
    const frac = f.phase - Math.floor(f.phase)
    // 서 있을 땐 서기 두 칸(숨)을 느리게 오간다
    const frame = f.mode === 'stand' ? art.stand[s.still ? 0 : Math.sin(s.clock * Math.PI * 2 * F.breathHz + f.i * 1.7) > 0.3 ? 1 : 0]! : Math.min(nf - 1, Math.floor(frac * nf))
    if (frame !== f.dFrame) { f.dFrame = frame; f.pic.style.backgroundPositionX = `${((frame / (cells - 1)) * 100).toFixed(2)}%` }
    // 앞뒤 — 발이 아래일수록 앞 · 터 마당 안에선 그 터 그림보다 위
    let z = townZ(yf) + 1
    if (f.yard && s.busy >= 0) z = Math.max(z, townZ(TOWN_LOTS[s.busy]!.y) + 1 + Math.round((f.i / Math.max(1, n)) * 5))
    if (z !== f.dZ) { f.dZ = z; f.el.style.zIndex = String(z) }
    // 메가 말뚝을 치는 칸부터 흙먼지 한 점이 피었다 사라진다
    if (work) {
      const t = frac >= BUILDER_ANIM.hitAt ? (frac - BUILDER_ANIM.hitAt) / (1 - BUILDER_ANIM.hitAt) : -1
      const o = t < 0 ? '0' : (0.9 * (1 - t)).toFixed(2)
      if (o !== f.dDustO) { f.dDustO = o; f.dust.style.opacity = o }
      if (t >= 0) {
        const dt = `translateY(${(-6 * t).toFixed(1)}px) scale(${(0.3 + 1.5 * t).toFixed(2)})`
        if (dt !== f.dDustT) { f.dDustT = dt; f.dust.style.transform = dt }
      }
    } else if (f.dDustO !== '0') { f.dDustO = '0'; f.dust.style.opacity = '0' }
  }
}

function make(layer: HTMLElement, i: number, v: number, builder: boolean, rand: () => number): Folk {
  const el = document.createElement('i')
  el.className = `tvf v${v}`
  const pic = document.createElement('u')
  const dust = document.createElement('s')
  dust.style.opacity = '0'
  el.append(pic, dust)
  layer.appendChild(el)
  return {
    el, pic, dust, i, v, builder,
    laneX: (rand() * 2 - 1) * F.laneX, laneY: (rand() * 2 - 1) * F.laneY, cad: F.cadence * (1 + (rand() * 2 - 1) * F.cadenceVar),
    x: NODES['c']![0], y: NODES['c']![1], face: rand() < 0.5 ? 1 : -1, dir: 0, mode: 'stand', path: [], at: 'c', phase: rand(), dwell: 0, hold: null, goal: null, task: 'none', yard: false,
    dFrame: -1, dZ: -1, dDir: 0, dWork: false, dT: '', dDustO: '0', dDustT: '',
  }
}

/** 처음 자리 — 일꾼은 터 마당에서 메질 중 · 나머지는 볼일 보는 곳에 서 있거나 길목에서 걸어가는 중 */
function seat(s: State, f: Folk): void {
  if (f.builder && s.busy >= 0) {
    const m = s.folk.filter((x) => x.builder).length
    const y = yardSpot(s.busy, f.i, m)
    f.x = y.x; f.y = y.y; f.face = y.face; f.at = LOT_GATE[s.busy]!; f.yard = true
    f.mode = 'work'; f.task = 'site'; f.dwell = F.hammerMin + s.rand() * (F.hammerMax - F.hammerMin)
    f.hold = `yard:${f.i}`; s.held.set(f.hold, f.i)
    f.goal = { spot: y, work: true, dwell: f.dwell }
    return
  }
  const o = pickDest(s, f)
  if (o === null) return
  const spot = o.d.slots[o.slot]!
  const key = `${o.d.key}:${o.slot}`
  if (s.rand() < F.startWalking) {
    const ids = Object.keys(NODES)
    f.at = ids[Math.floor(s.rand() * ids.length)]!
    const p = lanePt(f, f.at)
    f.x = p.x; f.y = p.y
    headTo(s, f, o.d.anchor, spot, key, false, F.dwellMin + s.rand() * (F.dwellMax - F.dwellMin), false)
    return
  }
  f.x = spot.x; f.y = spot.y; f.at = o.d.anchor; f.mode = 'stand'
  if (spot.face !== 0) f.face = spot.face
  f.dwell = s.rand() * F.dwellMax
  f.hold = key; s.held.set(key, f.i)
  f.goal = { spot, work: false, dwell: f.dwell }
}

function measure(s: State): void {
  const board = s.layer.parentElement
  if (board === null) return
  const w = board.offsetWidth
  if (w > 0) s.k = w / F.W
  const h = s.folk[0]?.el.offsetHeight ?? 0
  if (h > 0) s.ph = h
}

function tick(t: number): void {
  raf = 0
  const s = S
  if (s === null || !s.layer.isConnected || document.hidden || s.still || s.rest) return
  // 초당 folkFps 장까지만 (120Hz 화면에서 네 배로 돌지 않는다)
  if (last !== 0 && t - last < 1000 / Math.max(1, P.realmMap.folkFps) - 2) { raf = requestAnimationFrame(tick); return }
  const dt = last === 0 ? 0 : Math.min(F.dtMax, Math.max(0, (t - last) / 1000))
  last = t
  s.clock += dt
  step(s, dt)
  draw(s)
  raf = requestAnimationFrame(tick)
}
function wake(): void {
  if (raf !== 0 || S === null || !S.layer.isConnected || document.hidden || S.still || S.rest) return
  last = 0
  raf = requestAnimationFrame(tick)
}

/** 마을 안 사람 고리를 세운다 — 마을을 나갈 때 (사람들의 자리는 남는다 · 같은 고을에 다시 들어가면 이어진다) */
export function townFolkStop(): void {
  if (raf !== 0) cancelAnimationFrame(raf)
  raf = 0
  watch?.disconnect()
  mood?.disconnect()
  moodOf = null
}

/** 멈출 때인가를 다시 본다 — 저사양·움직임 줄이기면 걷던 사람도 세운 한 장(still) · 쉬는 때면 그대로 선 채(rest) */
function gauge(s: State, ap: Element | null): void {
  const was = s.still
  s.still = reduced() || ap?.matches('.q-low, .q-calm') === true
  s.rest = ap?.classList.contains('q-rest') === true
  if (s.still && !was) for (const f of s.folk) { if (f.mode === 'walk') { f.mode = 'stand' } }
}
function onMood(): void {
  const s = S
  if (s === null || !s.layer.isConnected || moodOf === null) return
  const was = s.still
  gauge(s, moodOf)
  if (s.still !== was) draw(s)
  wake()
}

/**
 * 판을 그린 뒤마다 부른다 — 사람 층을 (다시 깔린) 판에 붙이고, 터의 꼴(선 일터 · 짓는 터)이 바뀌었으면 볼일을 고친다.
 * 사람들의 자리·걸음은 건드리지 않는다. 판(.tvboard)이 없으면(궁전 판) 고리만 세운다.
 */
export function townFolkSync(ov: HTMLElement | null, t: TownFolkIn): void {
  const board = ov?.querySelector<HTMLElement>('.tvboard') ?? null
  if (board === null) { townFolkStop(); return }
  const slots = t.slots.slice(0, TOWN_LOTS.length)
  const busyAt = slots.findIndex((x) => x.k === 'going' || (x.k === 'work' && x.going !== null))
  const busy = busyAt >= 0 ? t.places[busyAt] ?? -1 : -1
  const n = townHands(t.hh)
  if (S === null || S.id !== t.id) {
    S?.layer.remove()
    const layer = document.createElement('div')
    layer.className = 'tvfolk'
    S = { id: t.id, layer, rand: rng(seedOf(t.id)), folk: [], dests: [], busy, held: new Map(), k: 1, ph: 40, still: false, rest: false, clock: 0 }
  }
  const s = S
  const moved = s.busy !== busy
  s.busy = busy
  s.dests = [...FIXED]
  slots.forEach((x, i) => {
    const place = t.places[i]
    if (x.k !== 'work' || x.going !== null || place === undefined || LOT_SPOTS[place] === undefined) return
    s.dests.push({ key: `lot${place}`, anchor: LOT_GATE[place]!, slots: LOT_SPOTS[place]!, w: LOT_W[x.what] ?? LOT_W_DEFAULT })
  })
  if (s.layer.parentElement !== board) board.appendChild(s.layer)
  // 사람 수 — 집 수가 바뀌면 뒤에서 더하거나 뺀다 (있던 사람은 그대로)
  const fresh: Folk[] = []
  while (s.folk.length < n) {
    const i = s.folk.length
    const builder = i < buildersOf(n)
    const f = make(s.layer, i, builder ? F.builderWalk : Math.floor(s.rand() * VILLAGER_ANIM.length) % VILLAGER_ANIM.length, builder, s.rand)
    s.folk.push(f)
    fresh.push(f)
  }
  while (s.folk.length > n) { const f = s.folk.pop()!; release(s, f); f.el.remove() }
  for (const f of fresh) seat(s, f)
  // 짓는 터가 생겼거나 옮겨졌으면 일꾼이 그리로 걸어간다 · 끝났으면 흩어진다 · 없어진 일터 앞에 선 사람도 떠난다
  for (const f of s.folk) {
    if (fresh.includes(f)) continue
    if (f.builder && moved) { f.task = 'none'; if (f.mode === 'work') f.mode = 'stand'; next(s, f) }
    else if (f.hold !== null && f.hold.startsWith('lot') && !s.dests.some((d) => d.key === f.hold!.split(':')[0])) next(s, f)
  }
  const ap = board.closest('.ap')
  s.still = false // 새로 들어온 사람도 세우게 처음부터 다시 잰다
  gauge(s, ap)
  if (ap !== moodOf) {
    mood?.disconnect()
    moodOf = ap
    if (ap !== null && typeof MutationObserver !== 'undefined') { mood ??= new MutationObserver(onMood); mood.observe(ap, { attributes: true, attributeFilter: ['class'] }) }
  }
  measure(s)
  draw(s)
  watch?.disconnect()
  if (typeof ResizeObserver !== 'undefined') {
    watch = new ResizeObserver(() => { if (S !== null && S.layer.isConnected) { measure(S); draw(S) } })
    watch.observe(board)
  }
  if (!wired) { wired = true; document.addEventListener('visibilitychange', () => { if (document.hidden) { if (raf !== 0) cancelAnimationFrame(raf); raf = 0 } else wake() }) }
  wake()
}
