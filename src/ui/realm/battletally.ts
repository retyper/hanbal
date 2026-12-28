/**
 * 싸움 결과 — 차례대로 하나씩 (형 12-24: 「전투 승리는 유니콘 오버로드 같은 것처럼 · 차례대로 보여주는 연출(사람의 인지는 한 번에 담을 수 있는 정보가
 * 매우 제한적임) · 뭔가 뽀로로로록 올라가고 · 군자금 훈장 명성 이런 거 바바박 뜨고 실제로 획득하는 것같이 촤라락 올라가는 효과」)
 *
 *  tallyOf   — 보고 줄에서 우리가 낀 싸움마다 보여 줄 것을 뽑는다 (셈만 · 화면을 만지지 않는다)
 *  openTally — 항목이 하나씩 가운데로 쉭 들어와 숫자가 오르고, 옆 목록으로 빠진다 → 종합 평가 메달이 쾅 → 전리품이 국고로 낱낱이 날아든다
 *
 * 누르면 지금 항목을 바로 끝낸다 — 한 번 더 누르면(또는 Enter·Space·Esc) 남은 차례를 모두 끝 모습으로. 다 끝나면 아래 「계속」.
 * 가려진 탭에서는 멈춘다 (rAF 만 쓴다 · 규칙 4) · 차례가 다 끝나면 rAF 도 더 걸지 않는다.
 * 판은 게임 그림(ui/frame-panel · ui/bar · ui/badge/won-*)을 쓴다 — CSS 로 지어낸 상자가 아니다
 */
import { P } from '../../tune/params.ts'
import { lang, t as tr } from '../../i18n/index.ts'
import { homesN, men as shownMen, menN } from '../../i18n/heads.ts'
import { nm } from '../../i18n/roman.ts'
import { GOOD_ICON } from '../../realm/data/art.ts'
import { afterChoices, type AfterFx } from '../../realm/aftertake.ts'
import { nodeSpecials } from '../../realm/economy.ts'
import type { Realm, ReportLine } from '../../realm/types.ts'
import { awvFree } from './awv.ts'
import { lossBrief } from './howwin.ts'

type Battle = Extract<ReportLine, { kind: 'battle' }>
type Spoils = Extract<ReportLine, { kind: 'spoils' }>

export type TallyRank = 'S' | 'A' | 'B' | 'C'
export interface TallyRow {
  readonly id: 'kills' | 'lost' | 'captives' | 'rounds' | 'take' | 'specials' | 'grain' | 'iron' | 'underdog' | 'robbed' | 'robbedIron'
  readonly icon: string
  readonly label: string
  /** 오르는 숫자 — 없으면 text 만 */
  readonly value?: number
  readonly sign?: '+' | '-'
  readonly text?: string
  /** 얼굴로 보일 장수 id 들 (사로잡은 적장) — 있으면 그림 대신 둥근 얼굴이 선다 */
  readonly faces?: readonly string[]
  readonly tone: 'good' | 'bad' | 'plain'
}
export interface Tally {
  readonly key: string
  readonly good: boolean
  readonly great: boolean
  readonly word: string
  readonly place: string
  readonly rows: readonly TallyRow[]
  /** 이긴 판만 */
  readonly rank: TallyRank | null
  readonly score: number
  /** 가장 잘한 것 — 등급 밑의 첫 줄 (형 12-25 「칭찬 먼저」 · 이긴 판만) */
  readonly praise?: string
  /** 점수를 가장 많이 깎은 것 하나 — 등급을 누르면 보인다 (S 이거나 깎인 것이 적으면 없다) */
  readonly why?: string
  /** 진 판만: 가장 크게 밀린 까닭 하나와 할 일 (howwin.ts 의 「이기는 법」과 같은 셈 · 형 12-26 「나보고 어쩌라고」). 까닭이 안 짚이면 승률만 */
  readonly loss?: { readonly icon: string; readonly line: string; readonly todo?: string }
  /** 액자 안에 깔리는 그림 (그 싸움에 맞는 장면) */
  readonly scene: string
  /** 국고 — 전리품을 넣기 전 → 넣은 뒤 (끝 값은 달 끝 곳간 · 시작은 0 아래로도 끝 위로도 가지 않는다 · 진 판은 둘이 같다) */
  readonly grain: readonly [number, number]
  readonly iron: readonly [number, number]
  /** 고을을 차지한 판만 — 끝에 그림 카드로 고르는 것들 (aftertake.ts) */
  readonly after?: readonly AfterFx[]
  /** 이 싸움을 이끈 우리 장수 — 결과 판 왼쪽에 선다 (각성했으면 움직이는 영상 · 형 12-24 「각성했는데 움직이는 영상을 볼 기회가 별로 없다」) */
  readonly hero?: string
}

const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

/** 우리가 낀 싸움마다 결과 한 벌 — 비긴 판 · 아직 안 끝난 판은 뺀다 */
export function tallyOf(prev: Realm, next: Realm, lines: readonly ReportLine[], me: string): Tally[] {
  const R = P.realm
  const out: Tally[] = []
  const stock = next.stock[me] ?? { grain: 0, iron: 0 }
  // 뒤 싸움부터 거슬러 — 국고의 「넣기 전」을 싸움마다 맞춘다. 끝 값은 달 끝 곳간 그대로이고, 시작 = max(0, 끝 − 얻은 것)
  // (달 끝 곳간에는 그 사이 유지비가 빠져 있어, 그냥 빼면 음수가 됐다)
  let grainEnd = Math.max(0, Math.round(stock.grain)), ironEnd = Math.max(0, Math.round(stock.iron))
  // 싸움 줄의 자리 — 전리품 줄은 그것을 낳은 싸움 줄 바로 뒤에 온다 (season.ts 가 싸움 줄 뒤에 lines.push(...spoils)).
  // 같은 고을에서 한 달에 두 번 싸워도 겹치지 않게 「그 싸움 줄 뒤 ~ 다음 싸움 줄 앞」의 것만 붙인다
  const battleAt: number[] = []
  lines.forEach((l, k) => { if (l.kind === 'battle') battleAt.push(k) })
  const mine = battleAt.filter((k) => { const l = lines[k] as Battle; return l.pending === undefined && l.outcome !== 'draw' && (l.atkFaction === me || l.defender === me) })
  const asked = new Set<string>() // 한 달에 한 고을은 한 번만 「차지」 — 길에서 싸우고 그 고을까지 친 달에 두 번 묻고 뒤의 답이 앞의 답을 지웠다 (12-27)
  for (const at of [...mine].reverse()) {
    const b = lines[at] as Battle
    const weAtk = b.atkFaction === me
    const atkWon = b.outcome === 'rout' || b.outcome === 'win'
    const good = weAtk === atkWon
    const great = b.outcome === 'rout' || b.outcome === 'routed'
    const until = battleAt.find((k) => k > at) ?? lines.length
    const sp: Spoils[] = []
    for (let k = at + 1; k < until; k++) { const s = lines[k]!; if (s.kind === 'spoils' && s.node === b.node && (s.faction === me || s.from === me)) sp.push(s) }
    const gained = sp.filter((s) => s.faction === me), robbed = sp.filter((s) => s.from === me)
    const grain = gained.reduce((n, s) => n + s.grain, 0), iron = gained.reduce((n, s) => n + s.iron, 0)
    const lostGrain = robbed.reduce((n, s) => n + s.grain, 0), lostIron = robbed.reduce((n, s) => n + s.iron, 0)
    // 곳간에서 실제로 빠진 것 — 고을을 내주며(take) 뺏긴 몫만. 물러나며 뺏긴 군량(baggage)은 군대가 지고 있던 것이고,
    // 그 고을에 쌓여 있던 곡식(localGrain)도 곳간 것이 아니다
    const stockGrain = robbed.reduce((n, s) => n + (s.how === 'take' ? Math.max(0, s.grain - Math.floor(prev.nodes[s.node]?.localGrain ?? 0)) : 0), 0)
    const rows: TallyRow[] = []
    const m = b.men
    const ours = m === undefined ? null : weAtk ? [m.a0, m.a1] as const : [m.d0, m.d1] as const
    const theirs = m === undefined ? null : weAtk ? [m.d0, m.d1] as const : [m.a0, m.a1] as const
    // 병사 수는 다른 화면과 같은 눈금으로 낸다 (i18n/heads.ts men · 12-24 전장은 1,615명인데 결과 판이 26 이었다) · 평가 셈은 판의 수 그대로
    const kills = theirs === null ? 0 : Math.max(0, theirs[0] - theirs[1])
    const lost = ours === null ? 0 : Math.max(0, ours[0] - ours[1])
    if (theirs !== null) rows.push({ id: 'kills', icon: 'unit-spear', label: tr('bt.kills'), value: shownMen(kills), tone: 'good' })
    if (ours !== null) rows.push({ id: 'lost', icon: 'unit-militia', label: tr('bt.lost'), value: shownMen(lost), tone: lost > 0 ? 'bad' : 'plain' })
    const caught = [...new Set([...(b.captured !== null && b.captured !== undefined ? [b.captured] : []), ...(b.captives ?? [])])]
      .filter((id) => prev.heroes[id] !== undefined && prev.heroes[id]!.faction !== me)
    if (good && caught.length > 0) rows.push({ id: 'captives', icon: 'unit-general', label: tr('bt.captives'), text: caught.map((id) => nm(prev.heroes[id]!.name)).join(' · '), faces: caught, tone: 'good' })
    const rounds = (b.rounds ?? []).length
    if (rounds > 0) rows.push({ id: 'rounds', icon: 'unit-drummers', label: tr('bt.rounds'), value: rounds, tone: 'plain' })
    const took = good && weAtk && !asked.has(b.node) && lines.some((l) => l.kind === 'take' && l.faction === me && l.node === b.node)
    if (took) asked.add(b.node)
    const place = nm(prev.nodes[b.node]?.name ?? next.nodes[b.node]?.name ?? '') // 싸우던 그 이름 — 들머리·지도와 같게 (빼앗으면 「옛터」로 바뀐다)
    // 차지한 뒤 고를 것 — 쫓을 상대는 이 싸움에 져 곁으로 물러난 적군이다 (aftertake.ts). 배우는 판과 끝난 판에는 없다
    const fled: string[] = []
    for (let k = at + 1; k < until; k++) { const s = lines[k]!; if (s.kind === 'scatter' && s.node === b.node && s.by === me && !s.wiped) fled.push(s.army) }
    const after = took && (next.outcome == null || next.endless === true) && next.region !== 'tutorial' ? afterChoices(next, me, b.node, fled) : []
    if (took) rows.push({ id: 'take', icon: 'settle-farm-village', label: tr('bt.take'), text: place, tone: 'good' })
    // 그 고을에서 새로 나는 특산 — 결과 판이 뜬 달엔 「획득!」 판을 빼서 함께 사라졌던 줄 (형 12-25 「특산 얻은 달에는 특산 한 줄 넣어」)
    const specials = took && next.nodes[b.node]?.owner === me ? nodeSpecials(next, b.node) : []
    if (specials.length > 0) rows.push({ id: 'specials', icon: GOOD_ICON[specials[0]!], label: tr('bt.specials'), text: specials.map((g) => tr(`good.${g}`)).join(' · '), tone: 'good' })
    if (grain > 0) rows.push({ id: 'grain', icon: GOOD_ICON.grain, label: tr('bt.grain'), value: grain, sign: '+', tone: 'good' })
    if (iron > 0) rows.push({ id: 'iron', icon: GOOD_ICON.iron, label: tr('bt.iron'), value: iron, sign: '+', tone: 'good' })
    const underdog = gained.some((s) => s.underdog === true) || (good && (weAtk ? b.p < R.spoilsUnderdogP : b.p > 1 - R.spoilsUnderdogP))
    if (good && underdog) rows.push({ id: 'underdog', icon: 'crown-gold', label: tr('bt.underdog'), text: tr('bt.underdogWon'), tone: 'good' }) // 「전리품 +50%」는 실제 셈(고을 곡식엔 안 걸리고 상한이 있다)과 달라 숫자를 뺐다
    if (!good && lostGrain > 0) rows.push({ id: 'robbed', icon: GOOD_ICON.grain, label: tr('bt.robbed'), value: lostGrain, sign: '-', tone: 'bad' })
    if (!good && lostIron > 0) rows.push({ id: 'robbedIron', icon: GOOD_ICON.iron, label: tr('bt.robbedIron'), value: lostIron, sign: '-', tone: 'bad' })
    // 종합 평가 — 지킨 몫 · 꺾은 몫 · 빠르기 · 사로잡기 · 열세
    let score = 0
    // 꺾은 몫 — 적은 사기가 꺾이면 달아난다. 달아난 적은 유저가 어쩔 수 없으니 벌점이 아니다 (형 12-26 「2600명 도망간 건 나보고 어쩌라고 C」):
    // 적군을 무너뜨린 대승이거나 고을을 차지했으면 다 받고(백기를 든 도읍이 「쓰러뜨린 적이 적다」며 C 였다 · 비평 12-27), 그냥 이긴 판은 처음 적의 tallyKillFull 만큼 쓰러뜨리면 다 받는다.
    // 지킨 몫 — 우리 군사의 tallyKeepFull 을 잃으면 0 (항복병이 붙어 끝 수가 처음보다 클 수 있다)
    const killShare = theirs === null || theirs[0] <= 0 ? 0 : great || took ? 1 : Math.min(1, kills / Math.max(1, theirs[0] * R.tallyKillFull))
    const keepShare = ours === null || ours[0] <= 0 ? 0 : Math.max(0, Math.min(1, 1 - (1 - ours[1] / ours[0]) / Math.max(0.01, R.tallyKeepFull)))
    // 실시간 전장은 합을 세지 않는다 → 빨리 끝낸 몫을 꺾은 적·지킨 군사에 나눠 싣는다. 그대로 두면 만점이 S 기준에 못 미친다 (12-25)
    const noRounds = rounds > 0 ? 1 : (R.tallyKeep + R.tallyKill + R.tallyFast) / Math.max(1, R.tallyKeep + R.tallyKill)
    if (good) {
      if (ours !== null && ours[0] > 0) score += noRounds * R.tallyKeep * keepShare
      if (theirs !== null && theirs[0] > 0) score += noRounds * R.tallyKill * killShare
      if (rounds > 0) score += R.tallyFast * Math.min(1, Math.max(0, (R.tallySlowRounds - rounds) / Math.max(1, R.tallySlowRounds - R.tallyFastRounds)))
      score += R.tallyCapture * caught.length
      if (underdog) score += R.tallyUnderdog
    }
    score = Math.round(score)
    // 쓰러뜨린 적보다 우리가 더 많이 잃은 승리는 S 가 아니다 — 스물을 쓰러뜨리고 아흔다섯을 잃은 대승이 S 였다 (비평 12-27). A 까지만 낸다
    const costly = theirs !== null && ours !== null && lost > kills
    const raw = score >= R.tallyRankS ? 3 : score >= R.tallyRankA ? 2 : score >= R.tallyRankB ? 1 : 0
    const grade = costly ? Math.min(raw, 2) : raw
    // 열세를 뒤집은 승리는 등급이 한 칸 오른다 (형 12-25 · 등급은 화면의 메달일 뿐 전리품과 이어져 있지 않다)
    const rank: TallyRank | null = !good || m === undefined ? null : // 사람 수가 없는 옛 보고 줄은 잴 것이 없다 — 메달을 내지 않는다
      RANKS[Math.min(RANKS.length - 1, grade + (underdog ? Math.round(R.tallyUnderdogUp) : 0))]!
    // 등급의 까닭 — 못 받은 점수 가운데 가장 큰 것 하나만 말한다 (12-25 · C 가 왜 C 인지 안 보였다)
    const off: Array<readonly [number, string]> = []
    if (rank !== null && rank !== 'S') {
      if (theirs !== null && theirs[0] > 0) off.push([noRounds * R.tallyKill * (1 - killShare), tr('bt.whyKill', { n: kills })])
      if (ours !== null && ours[0] > 0) off.push([noRounds * R.tallyKeep * (1 - keepShare), tr('bt.whyKeep', { n: lost })])
      if (rounds > 0) off.push([R.tallyFast * Math.min(1, Math.max(0, (rounds - R.tallyFastRounds) / Math.max(1, R.tallySlowRounds - R.tallyFastRounds))), tr('bt.whyFast', { n: rounds })])
    }
    const worst = off.sort((x, y) => y[0] - x[0])[0]
    const why = grade < raw ? tr('bt.whyTrade') : worst !== undefined && worst[0] >= R.tallyWhyMin ? worst[1] : undefined
    // 잘한 것 — 열세 · 생포가 먼저, 없으면 차지한 고을, 그것도 없으면 꺾은 수
    const n = caught.length
    const praise = !good ? undefined
      : underdog && n > 0 ? tr('bt.praiseBoth', { n }) : underdog ? tr('bt.praiseUnderdog') : n > 0 ? tr('bt.praiseCaught', { n })
        : took ? tr('bt.praiseTook', { place }) : !weAtk ? tr('bt.praiseHeld', { place }) : tr('bt.praiseKill', { n: shownMen(kills) })
    const loss = good ? undefined : lossBrief(prev, next, b, me, !weAtk) ?? { icon: 'icon/war-broken-banner.png', line: tr('bt.lossOdds', { p: Math.round(100 * (weAtk ? b.p : 1 - b.p)) }) }
    const scene = !good ? 'end/end-lose.jpg' : `film/film-win-${b.via === 'sea' ? 'sea' : !weAtk ? 'defend' : great ? 'rout' : 'field'}.jpg`
    const word = good ? tr(great ? 'war.openwar.1' : 'war.openwar.2') : tr(great ? 'war.openwar.3' : 'war.openwar.4')
    // 그 싸움을 실제로 이끈 이가 먼저 — 이번 달 나눠 보낸 군대는 앞 판에 없어 얼굴 없이 빈 액자만 남았다 (12-25)
    const led = b.start?.heroes[weAtk ? 0 : 1] ?? null
    const lead = led !== null ? led : weAtk ? [b.attacker, ...b.allies].map((id) => prev.armies[id]?.hero).find((h) => h !== null && h !== undefined)
      : Object.values(prev.armies).filter((a) => a.faction === me && a.at === b.node && a.march === null && a.hero !== null).map((a) => a.hero).sort()[0]
    // 이긴 판만 곳간이 오른다 (「국고로」 차례) · 진 판은 뺏긴 것을 줄로만 보이고 곳간 숫자는 그대로 둔다
    const grain0 = good ? Math.max(0, grainEnd - grain) : grainEnd, iron0 = good ? Math.max(0, ironEnd - iron) : ironEnd
    out.unshift({
      ...(typeof lead === 'string' ? { hero: lead } : {}),
      key: b.key ?? b.node, good, great, word, place, rows, rank, score, scene, ...(praise !== undefined ? { praise } : {}), ...(why !== undefined ? { why } : {}), ...(loss !== undefined ? { loss } : {}),
      grain: [grain0, grainEnd], iron: [iron0, ironEnd], ...(after.length > 0 ? { after } : {}),
    })
    // 앞 싸움의 끝 값 — 이긴 판은 넣기 전 값, 진 판은 곳간에서 빠진 만큼 되돌린 값
    grainEnd = good ? grain0 : grainEnd + stockGrain
    ironEnd = good ? iron0 : ironEnd + lostIron
  }
  return out
}

export interface TallyHost {
  readonly art: string
  readonly ding: (name: string, vol?: number, rate?: number) => void
  readonly buzz: (pattern: readonly number[]) => void
  /** 소리 자리 → 주소 */
  readonly snd: (slot: 'tap_coin' | 'coins' | 'dex_new' | 'tap_drum' | 'bad_small' | 'woo_break' | 'horses') => string
  /** 장수의 얼굴 — 멈춘 그림과 (각성했으면) 움직이는 영상의 속성(src · loop …). 그림이 없으면 null */
  readonly portrait?: (hero: string) => { readonly still: string; readonly video: string | null } | null
  /** 차지한 뒤 고른 것 — 누른 그 순간 불린다. 없으면 고르기를 내지 않는다 */
  readonly pick?: (fx: AfterFx) => void
  /** 「그대로 둔다」 — 그 고을은 다시 묻지 않는다 */
  readonly pass?: (node: string) => void
  readonly done: () => void
}

/** 낮은 등급부터 */
const RANKS: readonly TallyRank[] = ['C', 'B', 'A', 'S']
const MEDAL: Readonly<Record<TallyRank, number>> = { C: 1, B: 2, A: 3, S: 4 }
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const num = (n: number): string => Math.round(n).toLocaleString('ko-KR')

/** 결과 판을 띄운다 — 싸움이 여럿이면 하나씩 이어서. 끝나면 host.done() */
export function openTally(root: HTMLElement, tallies: readonly Tally[], host: TallyHost): void {
  if (tallies.length === 0) { host.done(); return }
  const R = P.realm
  const el = document.createElement('div')
  el.className = 'cere btly'
  root.append(el)
  let page = 0
  let stop: (() => void) | null = null
  /** 앞 쪽에서 고른 것으로 달라진 곳간 — 다음 싸움 쪽의 곳간 숫자에도 얹는다 */
  const carry = { grain: 0, iron: 0 }
  /** 앞 쪽에서 이미 쫓기로 한 적군 — 다음 쪽에서 또 묻지 않는다 */
  const chased = new Set<string>()

  const show = (T: Tally): void => {
    stop?.()
    el.classList.toggle('lose', !T.good)
    el.classList.remove('btl-dealt')
    const face = T.hero !== undefined ? host.portrait?.(T.hero) ?? null : null
    el.classList.toggle('btl-lead', face !== null)
    const ic = (name: string): string => `<img src="${host.art}icon/${name}.png" alt="">`
    const G = [T.grain[0] + carry.grain, T.grain[1] + carry.grain] as const, I = [T.iron[0] + carry.iron, T.iron[1] + carry.iron] as const
    const picks = host.pick !== undefined ? (T.after ?? []).filter((a) => a.army === undefined || !chased.has(a.army)) : []
    // 곡식이 모자란가 — 앞 쪽에서 고른 것까지 친 곳간으로. 보이는 곳간과 달 끝 곳간 가운데 적은 쪽 (곳간이 음수로 보이지 않게 · 12-27)
    const cant = (a: AfterFx): boolean => a.grain < 0 && Math.min(G[1], tallies[tallies.length - 1]!.grain[1] + carry.grain) + a.grain < 0
    const banked = T.good && (T.grain[0] !== T.grain[1] || T.iron[0] !== T.iron[1]) // 곳간에 들어온 것이 없으면 곳간 숫자도 안 보인다 (까닭 모를 숫자 둘만 남았다 · 12-26)
    el.innerHTML = `<div class="btl-in">`
      + `<div class="btl-hd">${T.good ? `<img src="${host.art}ui/${T.great ? 'great-win-logo' : 'win-logo'}${lang() === 'en' ? '-en' : ''}.png" alt="${esc(T.word)}">` : `<b>${esc(T.word)}</b>`}<span>${esc(T.place)}</span></div>`
      + (face === null ? '' : `<div class="btl-face${face.video !== null ? ' vid' : ''}">${face.video !== null ? `<video ${face.video} poster="${face.still}" autoplay muted playsinline preload="auto"></video>` : `<img src="${face.still}" alt="">`}</div>`)
      + `<div class="btl-stage" style="--sc:url('${host.art}${T.scene}')"><div class="btl-frame"><div class="btl-stage-body"></div></div></div>`
      + `<div class="btl-list"></div>`
      + `<div class="btl-bank"${banked ? '' : ' hidden'}><span class="btl-bk" data-g="grain">${ic(GOOD_ICON.grain)}<b>${num(G[0])}</b></span><span class="btl-bk" data-g="iron">${ic(GOOD_ICON.iron)}<b>${num(I[0])}</b></span></div>`
      + `<button class="btl-go" hidden>${tr(page + 1 < tallies.length ? 'bt.next' : 'bt.go')}</button>`
      + `</div>`
    const stage = el.querySelector<HTMLElement>('.btl-stage')!
    const body = stage.querySelector<HTMLElement>('.btl-stage-body')!
    const list = el.querySelector<HTMLElement>('.btl-list')!
    const go = el.querySelector<HTMLButtonElement>('.btl-go')!
    const bank = (g: 'grain' | 'iron'): HTMLElement => el.querySelector<HTMLElement>(`.btl-bk[data-g="${g}"]`)!

    // 차례 — 항목들 → (이긴 판) 메달 → 국고
    type Step = { readonly kind: 'row'; readonly row: TallyRow } | { readonly kind: 'rank' } | { readonly kind: 'bank' }
    const steps: Step[] = [...T.rows.map((row) => ({ kind: 'row' as const, row })), ...(T.rank !== null ? [{ kind: 'rank' as const }] : []), ...(banked ? [{ kind: 'bank' as const }] : [])]
    let i = -1, t0 = 0, raf = 0, ticked = 0, taps = 0, alive = true, phase: 'in' | 'count' | 'hold' = 'in'
    const sound = (name: string, vol: number, rate = 1): void => { if (document.visibilityState === 'visible') host.ding(name, vol, rate) }

    const rowHtml = (r: TallyRow, v: number | null): string => {
      const val = r.value !== undefined ? `${r.sign ?? ''}${num(v ?? r.value)}` : esc(r.text ?? '')
      const heads = (r.faces ?? []).map((id) => host.portrait?.(id)?.still).filter((x): x is string => x !== undefined).slice(0, 3)
      const pic = heads.length > 0 ? `<i class="btl-caps">${heads.map((src) => `<i><img src="${src}" alt=""></i>`).join('')}</i>` : ic(r.icon)
      return `${pic}<span>${esc(r.label)}</span><b>${val}</b>`
    }
    const settleRow = (r: TallyRow): void => {
      const chip = document.createElement('div')
      chip.className = `btl-row t-${r.tone}${r.value === undefined ? ' tx' : ''}`
      chip.innerHTML = rowHtml(r, null)
      list.append(chip)
    }
    const fly = (g: 'grain' | 'iron', n: number, source: HTMLElement = body): void => {
      const count = R.tallyCoins <= 0 ? 0 : Math.max(R.tallyCoinMin, Math.round((PHONE ? R.tallyCoinPhone : 1) * R.tallyCoins))
      if (n <= 0 || count <= 0 || typeof el.animate !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const to = bank(g).getBoundingClientRect(), from = source.getBoundingClientRect()
      const C = R.tallyCoinFrom, H = R.tallyCoinHash
      for (let c = 0; c < count; c++) {
        const p = document.createElement('img')
        p.className = 'btl-coin'
        p.alt = ''
        p.src = `${host.art}icon/${GOOD_ICON[g]}.png`
        el.append(p)
        const x0 = from.left + from.width * (C.x + C.w * ((c * H[0]) % 100) / 100), y0 = from.top + from.height * (C.y + C.h * ((c * H[1]) % 100) / 100)
        const x1 = to.left + to.width * 0.2, y1 = to.top + to.height * 0.5
        const lift = R.tallyCoinLift + ((c * H[2]) % Math.max(1, R.tallyCoinLiftVar))
        const a = p.animate([
          { transform: `translate(${x0}px, ${y0}px) scale(.4)`, opacity: 0 },
          { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - lift}px) scale(1)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${x1}px, ${y1}px) scale(.5)`, opacity: 0.9 },
        ], { duration: R.tallyCoinMs, delay: c * (R.tallyCountMs / count), easing: 'cubic-bezier(.3,.1,.4,1)', fill: 'both' })
        a.onfinish = () => p.remove()
      }
    }

    const enter = (now: number): void => {
      i++
      t0 = now
      ticked = 0
      phase = 'in'
      const s = steps[i]
      if (s === undefined) {
        body.replaceChildren()
        if (T.rank !== null) body.innerHTML = `<div class="btl-rank fin"><img src="${host.art}ui/badge/won-${MEDAL[T.rank]}.png" alt=""><b>${T.rank}</b><span class="btl-why">${esc(T.praise ?? tr('bt.rank'))}</span>${T.why !== undefined ? `<u class="btl-ask">${tr('bt.whyAsk', { rank: T.rank })} ›</u>` : ''}</div>`
        // 진 판: 「대패」는 머리에 이미 있다. 액자에는 가장 크게 밀린 까닭과 할 일 하나 (12-26 · 전에는 같은 글자가 두 번 떴다)
        else if (T.loss !== undefined) body.innerHTML = `<div class="btl-rank fin btl-loss"><img src="${host.art}${T.loss.icon}" alt=""><span class="btl-why">${esc(T.loss.line)}</span>${T.loss.todo !== undefined ? `<span class="btl-todo"><i>${tr('hw.banner')}</i>${esc(T.loss.todo)}</span>` : ''}</div>`
        if (T.loss !== undefined && T.rank === null) sound(host.snd('bad_small'), R.tallyVolRank)
        if (picks.length > 0) { deal(); return }
        go.hidden = false
        return
      }
      if (s.kind === 'row') {
        body.innerHTML = `<div class="btl-now t-${s.row.tone}${s.row.value === undefined ? ' tx' : ''}">${rowHtml(s.row, s.row.value !== undefined ? 0 : null)}</div>`
        sound(host.snd('tap_drum'), R.tallyVolRow, 1 + i * R.tallyRowPitch)
      } else if (s.kind === 'rank') {
        body.innerHTML = `<div class="btl-rank"><img src="${host.art}ui/badge/won-${MEDAL[T.rank!]}.png" alt=""><b>${T.rank}</b><span>${tr('bt.rank')}</span></div>`
        sound(host.snd('dex_new'), R.tallyVolRank)
        host.buzz(T.rank === 'S' ? R.tallyBuzzS : R.tallyBuzz)
      } else {
        body.innerHTML = `<div class="btl-now t-good">${ic(GOOD_ICON.grain)}<span>${tr('bt.bank')}</span></div>`
        sound(host.snd('coins'), R.tallyVolBank)
        fly('grain', T.grain[1] - T.grain[0])
        fly('iron', T.iron[1] - T.iron[0])
        for (const g of ['grain', 'iron'] as const) if ((g === 'grain' ? T.grain : T.iron)[0] !== (g === 'grain' ? T.grain : T.iron)[1]) bank(g).classList.add('up')
      }
    }
    /** j 번째 차례를 끝 모습으로 */
    const settle = (j: number): void => {
      const s = steps[j]
      if (s === undefined) return
      if (s.kind === 'row') settleRow(s.row)
      else if (s.kind === 'bank') {
        for (const g of ['grain', 'iron'] as const) {
          const v = g === 'grain' ? G : I
          bank(g).querySelector('b')!.textContent = num(v[1])
          if (v[0] !== v[1]) bank(g).classList.add('up')
        }
      }
    }
    /** 지금 차례를 끝 모습으로 */
    const finishStep = (): void => settle(i)
    /** 남은 차례를 모두 끝 모습으로 — 「계속」이 바로 뜬다 (소리·날아드는 낱알 없이) */
    const finishAll = (): void => {
      if (i >= steps.length) return
      for (let j = Math.max(0, i); j < steps.length; j++) settle(j)
      i = steps.length - 1
      enter(performance.now())
    }
    const frame = (now: number): void => {
      raf = 0
      if (!alive || !el.isConnected) return
      if (i < 0) { enter(now); raf = requestAnimationFrame(frame); return }
      const s = steps[i]
      // 차례가 다 끝났다 — 더 걸지 않는다 (다음 싸움으로 넘기면 show 가 새로 건다)
      if (s === undefined) return
      raf = requestAnimationFrame(frame)
      const dt = now - t0
      const counts = (s.kind === 'row' && s.row.value !== undefined) || s.kind === 'bank'
      const span = counts ? R.tallyCountMs : 0
      if (phase === 'in' && dt >= R.tallyInMs) { phase = 'count'; t0 = now; return }
      if (phase === 'count') {
        const k = span <= 0 ? 1 : Math.min(1, dt / span)
        const ease = 1 - (1 - k) * (1 - k)
        if (s.kind === 'row' && s.row.value !== undefined) {
          const b = body.querySelector('b')
          if (b !== null) b.textContent = `${s.row.sign ?? ''}${num(s.row.value * ease)}`
        } else if (s.kind === 'bank') {
          bank('grain').querySelector('b')!.textContent = num(G[0] + (G[1] - G[0]) * ease)
          bank('iron').querySelector('b')!.textContent = num(I[0] + (I[1] - I[0]) * ease)
        }
        // 뽀로로록 — 오르는 동안 높아지는 딸깍
        if (counts && (s.kind === 'bank' || (s.row.value ?? 0) > 0)) {
          const want = Math.floor(k * R.tallyTicks)
          if (want > ticked) { ticked = want; sound(host.snd('tap_coin'), R.tallyVolTick, R.tallyTickRate + R.tallyTickRateUp * k) }
        }
        if (k >= 1) { phase = 'hold'; t0 = now; body.firstElementChild?.classList.add('pop') }
        return
      }
      if (phase === 'hold' && dt >= R.tallyHoldMs * (s.kind === 'rank' ? R.tallyRankHold : s.kind === 'row' && s.row.faces !== undefined ? R.tallyFaceHold : 1)) { finishStep(); enter(now) }
    }
    raf = requestAnimationFrame(frame)
    /** 차례가 다 끝난 뒤의 짧은 움직임 — 가려진 탭에서는 멈춘다 (rAF 만) */
    const play = (ms: number, step: (k: number) => void, end: () => void): void => {
      let from = -1
      const tick = (now: number): void => {
        raf = 0
        if (!alive || !el.isConnected) return
        if (from < 0) from = now
        const k = ms <= 0 ? 1 : Math.min(1, (now - from) / ms)
        step(k)
        if (k < 1) raf = requestAnimationFrame(tick)
        else end()
      }
      raf = requestAnimationFrame(tick)
    }
    const leave = (): void => {
      page++
      if (page < tallies.length) { show(tallies[page]!); return }
      stop?.()
      el.remove()
      host.done()
    }
    // ── 차지한 고을을 어떻게 할지 — 그림 카드 셋 (형 12-24 「차지하면 획득하는 게 전혀 없음」 · aftertake.ts). 고르는 것이 곧 닫는 것이라 누르는 수가 늘지 않는다
    const pickHtml = (a: AfterFx, k: number): string => {
      const chip = (icon: string, label: string, n: string, up: boolean): string => `<span class="btl-fx ${up ? 'up' : 'dn'}">${ic(icon)}<i>${esc(label)}</i><b>${n}</b></span>`
      const signed = (n: number, s: string): string => `${n > 0 ? '+' : '−'}${s}`
      const fx = (a.grain !== 0 ? chip(GOOD_ICON.grain, tr('good.grain'), signed(a.grain, num(Math.abs(a.grain))), a.grain > 0) : '')
        + (a.iron !== 0 ? chip(GOOD_ICON.iron, tr('good.iron'), signed(a.iron, num(Math.abs(a.iron))), a.iron > 0) : '')
        + (a.homes !== 0 ? chip('settle-hamlet', tr('bt.fxHomes'), signed(a.homes, homesN(Math.abs(a.homes))), a.homes > 0) : '')
        + (a.favor !== 0 ? chip('mood-joy', tr('bt.fxFavor'), signed(a.favor, num(Math.abs(a.favor))), a.favor > 0) : '')
        + (a.foeMen > 0 ? chip('war-broken-banner', tr('bt.fxFoe'), `−${menN(a.foeMen)}`, true) : '')
        + (a.morale !== 0 ? chip('status-morale-down', tr('bt.fxMorale'), `−${Math.round(-a.morale * 100)}%`, false) : '')
      return `<button type="button" class="btl-pick" data-k="${k}"${cant(a) ? ` aria-disabled="true" data-why="${esc(tr('bt.shortGrain'))}"` : ''}><img src="${host.art}after/take-${a.what}.jpg" alt=""><strong>${tr(`bt.do_${a.what}`)}</strong><span class="btl-fxs">${a.short === true ? `<span class="btl-fx dn"><i>${tr('bt.shortGrain')}</i></span>` : ''}${fx}</span></button>`
    }
    let picked = false
    let ready = false // 카드가 다 놓이기 전의 누름은 받지 않는다 — 결과를 빨리 넘기던 누름이 보지도 않은 카드를 골랐다 (12-27)
    const deal = (): void => {
      el.classList.add('btl-dealt')
      const heading = el.querySelector<HTMLElement>('.btl-hd')!
      const portrait = el.querySelector<HTMLElement>('.btl-face')
      const video = portrait?.querySelector('video')
      if (video) awvFree(video)
      if (T.great && face !== null && portrait !== null) {
        if (video) {
          const still = new Image()
          still.src = face.still
          still.alt = ''
          portrait.replaceChildren(still)
          portrait.classList.remove('vid')
        }
        heading.firstElementChild!.after(portrait)
      }
      if (T.rank !== null) heading.insertAdjacentHTML('beforeend', `<span class="btl-mini"><img src="${host.art}ui/badge/won-${MEDAL[T.rank]}.png" alt=""><b>${T.rank}</b><i>${esc(T.praise ?? tr('bt.rank'))}${T.why !== undefined ? `<u>${tr('bt.whyAsk', { rank: T.rank })} ›</u>` : ''}</i></span>`)
      stage.insertAdjacentHTML('afterend', `<div class="btl-after"><b class="btl-q">${esc(tr('bt.after', { place: T.place }))}</b><div class="btl-picks">${picks.map(pickHtml).join('')}</div></div>`)
      el.querySelector<HTMLElement>('.btl-bank')!.hidden = false
      bank('grain').querySelector('b')!.textContent = num(G[1])
      bank('iron').querySelector('b')!.textContent = num(I[1])
      go.textContent = tr('bt.leave')
      go.classList.add('plain')
      sound(host.snd('tap_drum'), R.tallyVolRow)
      // 닫는 단추는 카드가 다 놓인 뒤에 — 결과를 넘기던 Enter 가 고르기까지 닫지 않게
      play(R.tallyPickWaitMs, () => {}, () => { ready = true; if (!picked) go.hidden = false })
    }
    const choose = (btn: HTMLElement, a: AfterFx): void => {
      if (!ready || picked || cant(a)) return
      picked = true
      if (a.army !== undefined) chased.add(a.army)
      cancelAnimationFrame(raf)
      host.pick!(a)
      carry.grain += a.grain
      carry.iron += a.iron
      go.hidden = true
      for (const b of el.querySelectorAll('.btl-pick')) b.classList.add(b === btn ? 'on' : 'off')
      host.buzz(R.tallyBuzz)
      if (a.what === 'haul') { sound(host.snd('coins'), R.tallyVolBank); fly('grain', a.grain, btn); fly('iron', a.iron, btn) }
      else sound(host.snd(a.what === 'calm' ? 'woo_break' : 'horses'), R.tallyVolPick)
      for (const g of ['grain', 'iron'] as const) if ((g === 'grain' ? a.grain : a.iron) > 0) bank(g).classList.add('up')
      play(R.tallyCountMs, (k) => {
        const ease = 1 - (1 - k) * (1 - k)
        bank('grain').querySelector('b')!.textContent = num(G[1] + a.grain * ease)
        bank('iron').querySelector('b')!.textContent = num(I[1] + a.iron * ease)
      }, () => play(R.tallyPickMs, () => {}, leave))
    }
    const skip = (): void => {
      if (i < 0 || steps[i] === undefined) return
      finishStep()
      enter(performance.now())
    }
    // 첫 누름은 지금 차례 하나 · 두 번째부터는 남은 것 전부 (8~10번 누르지 않게)
    const onTap = (e: Event): void => {
      if ((e.target as HTMLElement).closest('.btl-go') !== null) return
      const card = (e.target as HTMLElement).closest<HTMLElement>('.btl-pick')
      if (card !== null) { choose(card, picks[Number(card.dataset['k'])]!); return }
      // 등급(메달이나 그 아래 글)을 누르면 깎인 까닭 (형 12-25)
      const ask = body.querySelector<HTMLElement>('.btl-ask')
      if (ask !== null && T.why !== undefined && (e.target as HTMLElement).closest('.btl-rank') !== null) {
        const line = body.querySelector<HTMLElement>('.btl-why')!
        line.textContent = T.why
        line.classList.add('btl-off')
        ask.remove()
        return
      }
      const mini = (e.target as HTMLElement).closest<HTMLElement>('.btl-mini')
      if (mini !== null && T.why !== undefined) { mini.querySelector('i')!.textContent = T.why; return }
      if (++taps >= 2) finishAll()
      else skip()
    }
    // Enter·Space·Esc — 남은 차례를 모두 끝낸다. 다 끝난 뒤의 키는 건드리지 않는다
    const onKey = (e: KeyboardEvent): void => {
      if (!alive || !el.isConnected) { window.removeEventListener('keydown', onKey, true); return }
      if ((e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape') || i >= steps.length) return
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) finishAll()
    }
    el.addEventListener('click', onTap)
    window.addEventListener('keydown', onKey, true)
    go.addEventListener('click', (e) => {
      e.stopPropagation()
      if (picked) return
      if (picks.length > 0) host.pass?.(picks[0]!.node)
      leave()
    })
    stop = () => {
      alive = false
      cancelAnimationFrame(raf)
      raf = 0
      el.removeEventListener('click', onTap)
      window.removeEventListener('keydown', onKey, true)
      // 장수 영상 — 다음 쪽으로 넘기거나 닫을 때 쥔 것을 놓는다 (화면에서 빠져도 주소를 쥔 영상은 받던 것·디코더가 남는다)
      for (const v of el.querySelectorAll<HTMLVideoElement>('.btl-face video')) awvFree(v)
    }
  }
  show(tallies[0]!)
}

/** 결과 판의 모양 — 판은 게임 그림 (ui/frame-panel · ui/bar · ui/btn-gold) */
export const TALLY_CSS = `
.ap .btly { position: absolute; inset: 0; z-index: 60; display: grid; place-items: center; background: #06080bee; cursor: var(--cur-p, pointer); overflow: hidden; }
.ap .btly .btl-in { position: relative; isolation: isolate; width: min(94vw, 208dvh, 1500px); height: min(94dvh, 820px); display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; gap: 6px 14px; }
.ap .btly .btl-hd { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; padding: 0 4px; animation: btl-hd .35s cubic-bezier(.2,1.4,.4,1) both; }
.ap .btly .btl-hd b { font-family: var(--display); font-weight: 400; font-size: clamp(26px, 8dvh, 72px); color: var(--gold); letter-spacing: 3px; text-shadow: 0 2px 0 #000, 0 0 18px #c99a3a66; }
.ap .btly.lose .btl-hd b { color: #b9c0c8; text-shadow: 0 2px 0 #000; }
.ap .btly .btl-hd span { font-size: clamp(14px, 4dvh, 34px); color: #e6d6b4; }
.ap .btly .btl-stage { container-type: size; grid-column: 1; grid-row: 2; display: grid; place-items: center; min-width: 0; min-height: 0; }
.ap .btly .btl-frame { position: relative; width: min(100%, calc(100cqh * 900 / 472)); aspect-ratio: 900 / 472; background: url(__ART__ui/frame-panel.png) center / contain no-repeat; }
/* 액자 구멍(900×472 그림의 가로 92~809 · 세로 90~378)에 꼭 맞게 그 싸움의 장면을 어둡게: 작게 잡아 그림 둘레에 검은 띠가 남았다 (12-26) */
.ap .btly .btl-stage-body { position: absolute; inset: 19.4% 10.3% 20% 10.4%; display: grid; place-items: center; container-type: size; overflow: hidden; background: linear-gradient(#0b0906a6, #0b0906a6), var(--sc) center 35% / cover no-repeat, #0b0906; }
.ap .btly:not(.lose)::before { content: ''; position: absolute; inset: 0; background: url(__ART__ui/kit/burst.jpg) center / cover no-repeat; opacity: .42; pointer-events: none; } /* screen 섞기를 뺐다 — 바탕이 거의 검정(#06080b)이라 그냥 얹어도 빛 차이가 화소 값 5/255 아래다 (보통·저사양 단계는 원래 섞기 없이 그렸다) */
.ap .btly .btl-hd > img { height: clamp(44px, 17dvh, 156px); width: auto; margin: 0; }
.ap .btly .btl-now { display: grid; justify-items: center; gap: 2px; max-width: 96cqw; text-align: center; animation: btl-in var(--btl-in, .24s) cubic-bezier(.2,1.5,.4,1) both; }
.ap .btly .btl-now > img { width: min(42cqh, 25cqw); aspect-ratio: 1; object-fit: contain; }
.ap .btly .btl-now span { font-size: clamp(11px, min(13cqh, 6cqw), 32px); line-height: 1.15; color: #e6d6b4; letter-spacing: .08em; }
.ap .btly .btl-now b { font-family: 'Bahnschrift', 'Barlow Condensed', system-ui, sans-serif; font-variant-numeric: tabular-nums; font-size: clamp(16px, min(30cqh, 12cqw), 90px); line-height: 1; color: #fff3cf; text-shadow: 0 2px 0 #000; }
.ap .btly .btl-now.tx b { font-family: var(--serif); font-size: clamp(12px, min(17cqh, 7cqw), 52px); line-height: 1.1; text-wrap: balance; overflow-wrap: anywhere; }
.ap .btly .btl-now.t-good b { color: #ffe08a; } .ap .btly .btl-now.t-bad b { color: #ff9a8a; }
/* 사로잡은 적장 — 둥근 얼굴 (쇠 테) · 초상의 얼굴 자리를 당겨 그린다 */
.ap .btly .btl-caps { display: inline-flex; } .ap .btly .btl-caps i { display: block; flex: none; width: clamp(22px, 7.4dvh, 60px); aspect-ratio: 1; overflow: hidden; border-radius: 50%; border: 2px solid #9aa3ad; background: #10151d; box-shadow: 0 1px 4px #000; } .ap .btly .btl-caps i + i { margin-left: -9%; }
.ap .btly .btl-caps img { display: block; width: 100%; height: 100%; object-fit: cover; transform: scale(1.9); transform-origin: 50% 12%; } .ap .btly .btl-now .btl-caps i { width: min(40cqh, 24cqw); border-width: 3px; }
.ap .btly .btl-now.pop b { animation: btl-pop .28s ease-out; }
.ap .btly .btl-rank { position: relative; display: grid; justify-items: center; max-width: 94cqw; animation: btl-slam .42s cubic-bezier(.2,1.6,.3,1) both; }
.ap .btly .btl-rank.fin { animation: none; }
.ap .btly .btl-rank img { width: 60cqh; height: 60cqh; object-fit: contain; }
/* 다 끝난 모습 — 메달 · 칭찬 한 줄 · 까닭 단추가 액자 구멍(액자 높이의 60%) 안에 든다. 메달이 액자 위로 솟고 글이 테두리에 걸렸다 (형 12-26) */
.ap .btly .btl-rank.fin { align-content: center; gap: 0; }
.ap .btly .btl-rank.fin img { width: 42cqh; height: 42cqh; }
.ap .btly .btl-rank.fin b { top: 8cqh; font-size: 20cqh; }
.ap .btly .btl-rank.fin .btl-why { margin-top: -2cqh; font-size: clamp(12px, 5.6cqh, 30px); line-height: 1.2; max-width: 88cqw; }
.ap .btly .btl-rank.fin .btl-ask { min-height: 0; padding-top: 1cqh; font-size: clamp(11px, 4.8cqh, 25px); line-height: 1.2; }
.ap .btly .btl-rank b { position: absolute; top: 20%; font-family: var(--display); font-weight: 400; font-size: 30cqh; line-height: 1; color: #fff7dc; text-shadow: 0 3px 0 #000, 0 0 14px #000; }
.ap .btly .btl-rank span { margin-top: -3cqh; font-size: clamp(11px, 11cqh, 28px); color: #e6d6b4; letter-spacing: .14em; text-shadow: 0 1px 3px #000, 0 0 8px #000; }
.ap .btly .btl-rank .btl-why { font-size: clamp(12px, 3dvh, 24px); letter-spacing: 0; text-align: center; word-break: keep-all; text-wrap: balance; color: #ffe08a; }
.ap .btly .btl-rank .btl-off { color: #ffd9b0; }
.ap .btly .btl-rank.fin { cursor: var(--cur-p, pointer); }
.ap .btly .btl-rank .btl-ask { min-height: 36px; border: 0; background: none; padding: 0 12px; font: 400 clamp(12px, 3dvh, 24px) / 1.2 var(--serif); color: #cbbd9c; text-decoration: underline; text-underline-offset: 3px; text-shadow: 0 1px 3px #000; cursor: inherit; }
.ap .btly .btl-rank.btl-loss { animation: btl-sink .7s ease-out both; cursor: inherit; }
.ap .btly .btl-rank.btl-loss img { width: 34cqh; height: 34cqh; }
.ap .btly .btl-rank.btl-loss .btl-why { margin-top: 1cqh; font-size: clamp(14px, 7.4cqh, 34px); color: #ffd9b0; }
.ap .btly .btl-rank .btl-todo { display: inline-flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: .2em .5em; margin-top: 3cqh; font-size: clamp(12px, 6.2cqh, 28px); line-height: 1.25; letter-spacing: 0; color: #fff3cf; }
.ap .btly .btl-todo i { padding: .1em .5em; border-radius: 3px; background: #7a5a1e; color: #fff3cf; font-style: normal; font-size: .86em; }
.ap .btly.btl-lead .btl-in { grid-template-columns: minmax(0, .62fr) minmax(0, 1.2fr) minmax(0, 1fr); }
.ap .btly.btl-lead .btl-stage { grid-column: 2; } .ap .btly.btl-lead .btl-bank { grid-column: 1 / 3; justify-content: center; } .ap .btly.btl-lead .btl-list, .ap .btly.btl-lead .btl-go { grid-column: 3; }
.ap .btly .btl-face { position: relative; grid-column: 1; grid-row: 2; min-height: 0; overflow: hidden; border: clamp(8px, 1.9dvh, 16px) solid transparent; border-image: url(__ART__ui/frame-portrait.png) 60 / 1 stretch; animation: btl-row .45s ease-out both; }
.ap .btly .btl-face > * { width: 100%; height: 100%; object-fit: cover; object-position: 50% 12%; display: block; }
.ap .btly.lose .btl-face > img { filter: grayscale(.7) brightness(.7); }
.ap .btly.lose .btl-face.vid::after { content: ''; position: absolute; inset: 0; background: #2e3238; opacity: .55; pointer-events: none; } /* 도는 영상에는 filter 를 걸지 않는다 (매 장 다시 거른다) — 어두운 잿빛 덮개 한 겹으로 같은 느낌 */
.ap .btly .btl-list { grid-column: 2; grid-row: 2; display: flex; flex-direction: column; justify-content: center; gap: 4px; min-height: 0; }
.ap .btly .btl-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px; height: clamp(28px, 9.2dvh, 76px); padding: 0 5% 0 3%; background: #1d1814 url(__ART__ui/bar.png) center / auto 100% repeat-x; animation: btl-row .22s ease-out both; }
.ap .btly .btl-list:has(> .btl-row:nth-child(9)) { gap: 2px; } .ap .btly .btl-list:has(> .btl-row:nth-child(9)) .btl-row { height: clamp(24px, 7.7dvh, 66px); } .ap .btly .btl-list:has(> .btl-row:nth-child(9)) .btl-row.tx b { font-size: clamp(11px, 3dvh, 25px); }
.ap .btly .btl-row img { width: clamp(20px, 7dvh, 58px); height: clamp(20px, 7dvh, 58px); object-fit: contain; }
.ap .btly .btl-row span { font-size: clamp(12px, 3.6dvh, 28px); color: #e6d6b4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .btly .btl-row b { font-family: 'Bahnschrift', 'Barlow Condensed', system-ui, sans-serif; font-variant-numeric: tabular-nums; font-size: clamp(14px, 4.6dvh, 36px); color: #fff3cf; white-space: nowrap; }
.ap .btly .btl-row.tx { grid-template-columns: auto auto minmax(0, 1fr); } .ap .btly .btl-row.tx b { font-family: var(--serif); font-size: clamp(12px, 3.4dvh, 27px); line-height: 1.1; text-align: right; white-space: normal; text-wrap: balance; }
.ap .btly .btl-row.t-good b { color: #ffe08a; } .ap .btly .btl-row.t-bad b { color: #ff9a8a; }
.ap .btly .btl-bank[hidden] { display: flex; visibility: hidden; }
.ap .btly .btl-bank { grid-column: 1; grid-row: 3; display: flex; align-items: center; gap: 4%; padding: 0 6px; min-height: clamp(44px, 9dvh, 80px); }
.ap .btly .btl-bk { display: inline-flex; align-items: center; gap: 6px; }
.ap .btly .btl-bk img { width: clamp(28px, 6dvh, 52px); height: clamp(28px, 6dvh, 52px); object-fit: contain; }
.ap .btly .btl-bk b { font-family: 'Bahnschrift', 'Barlow Condensed', system-ui, sans-serif; font-variant-numeric: tabular-nums; font-size: clamp(20px, 5dvh, 40px); color: #fff3cf; }
.ap .btly .btl-bk.up b { color: #ffe08a; animation: btl-pop .3s ease-out 3; }
.ap .btly .btl-go { grid-column: 2; grid-row: 3; justify-self: stretch; min-height: 44px; border: 0; background: url(__ART__ui/btn-gold.png) center / 100% 100% no-repeat; color: #2a1806; font: 700 clamp(15px, 4.6dvh, 32px) / 1 var(--serif); letter-spacing: .12em; cursor: var(--cur-p, pointer); animation: btl-in .25s cubic-bezier(.2,1.5,.4,1) both; }
.ap .btly .btl-go[hidden] { display: block; visibility: hidden; animation: none; }
.ap .btly .btl-coin { position: fixed; left: -18px; top: -18px; width: 36px; height: 36px; object-fit: contain; pointer-events: none; z-index: 2; }
/* 차지한 고을을 어떻게 할지 — 장수와 액자가 있던 자리에 그림 카드 셋 · 등급은 머리로 올라간다 */
.ap .btly.btl-dealt .btl-stage, .ap .btly.btl-dealt .btl-in > .btl-face { display: none; }
.ap .btly .btl-hd > .btl-face { flex: none; box-sizing: border-box; width: clamp(44px, 14dvh, 104px); aspect-ratio: 1; background: #181710; }
.ap .btly .btl-after { grid-column: 1; grid-row: 2; min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 1.2dvh; }
.ap .btly.btl-lead .btl-after { grid-column: 1 / 3; }
.ap .btly .btl-q { text-align: center; font: 400 clamp(14px, 4.4dvh, 32px) / 1.15 var(--serif); color: #fff3cf; text-shadow: 0 2px 4px #000; word-break: keep-all; animation: btl-row .3s ease-out both; }
.ap .btly .btl-picks { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 33%); grid-template-rows: fit-content(100%); justify-content: center; align-content: center; gap: 1.4%; min-height: 0; }
.ap .btly .btl-pick { min-width: 0; min-height: 0; display: flex; flex-direction: column; margin: 0; padding: 0 0 .8dvh; border: 9px solid transparent; border-image: url(__ART__ui/card.png?v=1) 24 fill / 9px stretch; background: none; font: inherit; color: #f0e2c0; text-align: center; cursor: var(--cur-p, pointer); transition: transform .16s ease-out, opacity .2s; animation: btl-deal .36s cubic-bezier(.2,1.35,.4,1) both; }
.ap .btly .btl-pick:nth-child(2) { animation-delay: .09s; } .ap .btly .btl-pick:nth-child(3) { animation-delay: .18s; }
.ap .btly .btl-pick > img { flex: 0 1 auto; width: 100%; min-height: 0; aspect-ratio: 3 / 2; object-fit: cover; object-position: 50% 30%; }
.ap .btly .btl-pick strong { font: 700 clamp(13px, 3.8dvh, 28px) / 1.2 var(--serif); padding: .4em .2em .25em; color: #fff3cf; word-break: keep-all; text-wrap: balance; }
.ap .btly .btl-fxs { display: flex; flex-wrap: wrap; justify-content: center; gap: .15em .8em; font-size: clamp(12px, 3.2dvh, 23px); line-height: 1.2; }
.ap .btly .btl-fx { display: inline-flex; align-items: center; gap: .25em; white-space: nowrap; }
.ap .btly .btl-fx img { width: 1.55em; height: 1.55em; object-fit: contain; }
.ap .btly .btl-fx i { font-style: normal; color: #d8c9a4; }
.ap .btly .btl-fx b { font-family: 'Bahnschrift', 'Barlow Condensed', system-ui, sans-serif; font-variant-numeric: tabular-nums; }
.ap .btly .btl-fx.up b { color: #ffe08a; } .ap .btly .btl-fx.dn b, .ap .btly .btl-fx.dn:only-child i { color: #ff9a8a; }
@media (min-height: 520px) { .ap .btly .btl-fxs { flex-direction: column; align-items: center; } }
@media (hover: hover) { .ap .btly .btl-pick:not(.on, .off, [aria-disabled]):hover { transform: translateY(-2%) scale(1.02); } }
.ap .btly .btl-pick:not([aria-disabled]):active { transform: scale(.98); }
.ap .btly .btl-pick[aria-disabled] { opacity: .5; }
.ap .btly .btl-pick.on { transform: scale(1.05); outline: 3px solid #ffd75e; box-shadow: 0 0 30px #ffcc4d99; z-index: 1; }
.ap .btly .btl-pick.off { opacity: .28; }
.ap .btly .btl-go.plain { background-image: url(__ART__ui/btn-dark.png); color: #e6d6b4; font-weight: 400; font-size: clamp(14px, 3.8dvh, 26px); }
.ap .btly .btl-hd .btl-mini { margin-left: auto; position: relative; display: inline-flex; align-items: center; gap: 10px; font-size: clamp(13px, 3.8dvh, 28px); color: #ffe08a; animation: btl-slam .4s cubic-bezier(.2,1.6,.3,1) both; }
.ap .btly .btl-hd .btl-mini img { width: clamp(44px, 16dvh, 130px); height: clamp(44px, 16dvh, 130px); object-fit: contain; }
.ap .btly .btl-hd .btl-mini b { position: absolute; left: 0; width: clamp(44px, 16dvh, 130px); top: 17%; text-align: center; font-size: clamp(18px, 7dvh, 56px); line-height: 1; letter-spacing: 0; color: #fff7dc; text-shadow: 0 2px 0 #000, 0 0 8px #000; }
.ap .btly .btl-hd .btl-mini i { font-style: normal; max-width: 14em; word-break: keep-all; text-wrap: balance; text-shadow: 0 1px 3px #000; }
.ap .btly .btl-hd .btl-mini u { display: block; font-size: .78em; color: #cbbd9c; text-underline-offset: 3px; }
@keyframes btl-deal { from { opacity: 0; transform: translateY(26%) scale(.9); } }
@keyframes btl-hd { from { opacity: 0; transform: translateX(-40px); } }
@keyframes btl-in { from { opacity: 0; transform: translateX(60px) scale(.7); } }
@keyframes btl-row { from { opacity: 0; transform: translateX(-30px); } }
@keyframes btl-pop { 40% { transform: scale(1.22); } }
@keyframes btl-sink { from { opacity: 0; transform: translateY(-22%); } }
@keyframes btl-slam { 0% { opacity: 0; transform: scale(2.6) rotate(-14deg); } 70% { opacity: 1; transform: scale(.94) rotate(2deg); } }
@media (prefers-reduced-motion: reduce) { .ap .btly * { animation: none !important; } }
`
