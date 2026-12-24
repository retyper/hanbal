/**
 * 싸움 결과 — 차례대로 하나씩 (형 12-24: 「전투 승리는 유니콘 오버로드 같은 것처럼 · 차례대로 보여주는 연출(사람의 인지는 한 번에 담을 수 있는 정보가
 * 매우 제한적임) · 뭔가 뽀로로로록 올라가고 · 군자금 훈장 명성 이런 거 바바박 뜨고 실제로 획득하는 것같이 촤라락 올라가는 효과」)
 *
 *  tallyOf   — 보고 줄에서 우리가 낀 싸움마다 보여 줄 것을 뽑는다 (셈만 · 화면을 만지지 않는다)
 *  openTally — 항목이 하나씩 가운데로 쉭 들어와 숫자가 오르고, 옆 목록으로 빠진다 → 종합 평가 메달이 쾅 → 전리품이 국고로 낱낱이 날아든다
 *
 * 누르면 지금 항목을 바로 끝낸다. 다 끝나면 아래 「계속」. 가려진 탭에서는 멈춘다 (rAF 만 쓴다 · 규칙 4).
 * 판은 게임 그림(ui/frame-panel · ui/bar · ui/badge/won-*)을 쓴다 — CSS 로 지어낸 상자가 아니다
 */
import { P } from '../../tune/params.ts'
import { lang, t as tr } from '../../i18n/index.ts'
import { men as shownMen } from '../../i18n/heads.ts'
import { GOOD_ICON } from '../../realm/data/art.ts'
import type { Realm, ReportLine } from '../../realm/types.ts'

type Battle = Extract<ReportLine, { kind: 'battle' }>
type Spoils = Extract<ReportLine, { kind: 'spoils' }>

export type TallyRank = 'S' | 'A' | 'B' | 'C'
export interface TallyRow {
  readonly id: 'kills' | 'lost' | 'captives' | 'rounds' | 'take' | 'grain' | 'iron' | 'underdog' | 'robbed'
  readonly icon: string
  readonly label: string
  /** 오르는 숫자 — 없으면 text 만 */
  readonly value?: number
  readonly sign?: '+' | '-'
  readonly text?: string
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
  /** 국고 — 전리품을 넣기 전 → 넣은 뒤 */
  readonly grain: readonly [number, number]
  readonly iron: readonly [number, number]
  /** 이 싸움을 이끈 우리 장수 — 결과 판 왼쪽에 선다 (각성했으면 움직이는 영상 · 형 12-24 「각성했는데 움직이는 영상을 볼 기회가 별로 없다」) */
  readonly hero?: string
}

const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

/** 우리가 낀 싸움마다 결과 한 벌 — 비긴 판 · 아직 안 끝난 판은 뺀다 */
export function tallyOf(prev: Realm, next: Realm, lines: readonly ReportLine[], me: string): Tally[] {
  const R = P.realm
  const out: Tally[] = []
  const stock = next.stock[me] ?? { grain: 0, iron: 0 }
  const spoilsAll = lines.filter((l): l is Spoils => l.kind === 'spoils')
  // 뒤 싸움부터 거슬러 — 국고의 「넣기 전」을 싸움마다 맞춘다
  let grainEnd = Math.round(stock.grain), ironEnd = Math.round(stock.iron)
  const battles = lines.filter((l): l is Battle => l.kind === 'battle' && l.pending === undefined && l.outcome !== 'draw' && (l.atkFaction === me || l.defender === me))
  for (const b of [...battles].reverse()) {
    const weAtk = b.atkFaction === me
    const atkWon = b.outcome === 'rout' || b.outcome === 'win'
    const good = weAtk === atkWon
    const great = b.outcome === 'rout' || b.outcome === 'routed'
    const sp = spoilsAll.filter((s) => s.node === b.node && (s.faction === me || s.from === me))
    const gained = sp.filter((s) => s.faction === me), robbed = sp.filter((s) => s.from === me)
    const grain = gained.reduce((n, s) => n + s.grain, 0), iron = gained.reduce((n, s) => n + s.iron, 0)
    const lostGrain = robbed.reduce((n, s) => n + s.grain, 0)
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
    if (good && caught.length > 0) rows.push({ id: 'captives', icon: 'unit-general', label: tr('bt.captives'), text: caught.map((id) => prev.heroes[id]!.name).join(' · '), tone: 'good' })
    const rounds = (b.rounds ?? []).length
    if (rounds > 0) rows.push({ id: 'rounds', icon: 'unit-drummers', label: tr('bt.rounds'), value: rounds, tone: 'plain' })
    const took = good && weAtk && lines.some((l) => l.kind === 'take' && l.faction === me && l.node === b.node)
    const place = next.nodes[b.node]?.name ?? prev.nodes[b.node]?.name ?? ''
    if (took) rows.push({ id: 'take', icon: 'settle-farm-village', label: tr('bt.take'), text: place, tone: 'good' })
    if (grain > 0) rows.push({ id: 'grain', icon: GOOD_ICON.grain, label: tr('bt.grain'), value: grain, sign: '+', tone: 'good' })
    if (iron > 0) rows.push({ id: 'iron', icon: GOOD_ICON.iron, label: tr('bt.iron'), value: iron, sign: '+', tone: 'good' })
    const underdog = gained.some((s) => s.underdog === true) || (good && (weAtk ? b.p < R.spoilsUnderdogP : b.p > 1 - R.spoilsUnderdogP))
    if (good && underdog) rows.push({ id: 'underdog', icon: 'crown-gold', label: tr('bt.underdog'), text: grain + iron > 0 ? tr('bt.underdogMore', { n: Math.round(R.spoilsUnderdog * 100) }) : tr('bt.underdogWon'), tone: 'good' })
    if (!good && lostGrain > 0) rows.push({ id: 'robbed', icon: GOOD_ICON.grain, label: tr('bt.robbed'), value: lostGrain, sign: '-', tone: 'bad' })
    // 종합 평가 — 지킨 몫 · 꺾은 몫 · 빠르기 · 사로잡기 · 열세
    let score = 0
    if (good) {
      if (ours !== null && ours[0] > 0) score += R.tallyKeep * (ours[1] / ours[0])
      if (theirs !== null && theirs[0] > 0) score += R.tallyKill * (kills / theirs[0])
      if (rounds > 0) score += R.tallyFast * Math.min(1, Math.max(0, (R.tallySlowRounds - rounds) / Math.max(1, R.tallySlowRounds - R.tallyFastRounds)))
      score += R.tallyCapture * caught.length
      if (underdog) score += R.tallyUnderdog
    }
    score = Math.round(score)
    const rank: TallyRank | null = !good ? null : score >= R.tallyRankS ? 'S' : score >= R.tallyRankA ? 'A' : score >= R.tallyRankB ? 'B' : 'C'
    const word = good ? tr(great ? 'war.openwar.1' : 'war.openwar.2') : tr(great ? 'war.openwar.3' : 'war.openwar.4')
    const lead = weAtk ? [b.attacker, ...b.allies].map((id) => prev.armies[id]?.hero).find((h) => h !== null && h !== undefined)
      : Object.values(prev.armies).filter((a) => a.faction === me && a.at === b.node && a.march === null && a.hero !== null).map((a) => a.hero).sort()[0]
    out.unshift({
      ...(typeof lead === 'string' ? { hero: lead } : {}),
      key: b.key ?? b.node, good, great, word, place, rows, rank, score,
      grain: [grainEnd - grain + lostGrain, grainEnd], iron: [ironEnd - iron, ironEnd],
    })
    grainEnd = grainEnd - grain + lostGrain
    ironEnd -= iron
  }
  return out
}

export interface TallyHost {
  readonly art: string
  readonly ding: (name: string, vol?: number, rate?: number) => void
  readonly buzz: (pattern: readonly number[]) => void
  /** 소리 자리 → 주소 */
  readonly snd: (slot: 'tap_coin' | 'coins' | 'dex_new' | 'tap_drum') => string
  /** 장수의 얼굴 — 멈춘 그림과 (각성했으면) 움직이는 영상의 속성(src · loop …). 그림이 없으면 null */
  readonly portrait?: (hero: string) => { readonly still: string; readonly video: string | null } | null
  readonly done: () => void
}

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

  const show = (T: Tally): void => {
    stop?.()
    el.classList.toggle('lose', !T.good)
    const face = T.hero !== undefined ? host.portrait?.(T.hero) ?? null : null
    el.classList.toggle('btl-lead', face !== null)
    const ic = (name: string): string => `<img src="${host.art}icon/${name}.png" alt="">`
    el.innerHTML = `<div class="btl-in">`
      + `<div class="btl-hd">${T.good ? `<img src="${host.art}ui/${T.great ? 'great-win-logo' : 'win-logo'}${lang() === 'en' ? '-en' : ''}.png" alt="${esc(T.word)}">` : `<b>${esc(T.word)}</b>`}<span>${esc(T.place)}</span></div>`
      + (face === null ? '' : `<div class="btl-face">${face.video !== null ? `<video ${face.video} poster="${face.still}" autoplay muted playsinline preload="auto"></video>` : `<img src="${face.still}" alt="">`}</div>`)
      + `<div class="btl-stage"></div>`
      + `<div class="btl-list"></div>`
      + `<div class="btl-bank"><span class="btl-bk" data-g="grain">${ic(GOOD_ICON.grain)}<b>${num(T.grain[0])}</b></span><span class="btl-bk" data-g="iron">${ic(GOOD_ICON.iron)}<b>${num(T.iron[0])}</b></span></div>`
      + `<button class="btl-go" hidden>${tr(page + 1 < tallies.length ? 'bt.next' : 'bt.go')}</button>`
      + `</div>`
    const stage = el.querySelector<HTMLElement>('.btl-stage')!
    const list = el.querySelector<HTMLElement>('.btl-list')!
    const go = el.querySelector<HTMLButtonElement>('.btl-go')!
    const bank = (g: 'grain' | 'iron'): HTMLElement => el.querySelector<HTMLElement>(`.btl-bk[data-g="${g}"]`)!

    // 차례 — 항목들 → (이긴 판) 메달 → 국고
    type Step = { readonly kind: 'row'; readonly row: TallyRow } | { readonly kind: 'rank' } | { readonly kind: 'bank' }
    const steps: Step[] = [...T.rows.map((row) => ({ kind: 'row' as const, row })), ...(T.rank !== null ? [{ kind: 'rank' as const }] : []), ...(T.grain[0] !== T.grain[1] || T.iron[0] !== T.iron[1] ? [{ kind: 'bank' as const }] : [])]
    let i = -1, t0 = 0, raf = 0, ticked = 0, alive = true, phase: 'in' | 'count' | 'hold' = 'in'
    const sound = (name: string, vol: number, rate = 1): void => { if (document.visibilityState === 'visible') host.ding(name, vol, rate) }

    const rowHtml = (r: TallyRow, v: number | null): string => {
      const val = r.value !== undefined ? `${r.sign ?? ''}${num(v ?? r.value)}` : esc(r.text ?? '')
      return `${ic(r.icon)}<span>${esc(r.label)}</span><b>${val}</b>`
    }
    const settleRow = (r: TallyRow): void => {
      const chip = document.createElement('div')
      chip.className = `btl-row t-${r.tone}${r.value === undefined ? ' tx' : ''}`
      chip.innerHTML = rowHtml(r, null)
      list.append(chip)
    }
    const fly = (g: 'grain' | 'iron', n: number): void => {
      if (n <= 0 || typeof el.animate !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const to = bank(g).getBoundingClientRect(), from = stage.getBoundingClientRect()
      const count = Math.max(4, Math.round((PHONE ? 0.5 : 1) * R.tallyCoins))
      for (let c = 0; c < count; c++) {
        const p = document.createElement('img')
        p.className = 'btl-coin'
        p.alt = ''
        p.src = `${host.art}icon/${GOOD_ICON[g]}.png`
        el.append(p)
        const x0 = from.left + from.width * (0.3 + 0.4 * ((c * 37) % 100) / 100), y0 = from.top + from.height * (0.35 + 0.3 * ((c * 61) % 100) / 100)
        const x1 = to.left + to.width * 0.2, y1 = to.top + to.height * 0.5
        const lift = 40 + ((c * 53) % 60)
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
        stage.replaceChildren()
        stage.classList.add('done')
        if (T.rank !== null) stage.innerHTML = `<div class="btl-rank fin"><img src="${host.art}ui/badge/won-${MEDAL[T.rank]}.png" alt=""><b>${T.rank}</b><span>${tr('bt.rank')}</span></div>`
        else stage.innerHTML = `<div class="btl-word">${esc(T.word)}</div>` // 진 판 — 빈 틀로 끝나지 않게 결과 글자가 내려앉는다
        go.hidden = false
        return
      }
      if (s.kind === 'row') {
        stage.innerHTML = `<div class="btl-now t-${s.row.tone}${s.row.value === undefined ? ' tx' : ''}">${rowHtml(s.row, s.row.value !== undefined ? 0 : null)}</div>`
        sound(host.snd('tap_drum'), 0.3, 1 + i * 0.04)
      } else if (s.kind === 'rank') {
        stage.innerHTML = `<div class="btl-rank"><img src="${host.art}ui/badge/won-${MEDAL[T.rank!]}.png" alt=""><b>${T.rank}</b><span>${tr('bt.rank')}</span></div>`
        sound(host.snd('dex_new'), 0.5)
        host.buzz(T.rank === 'S' ? [30, 40, 30, 40, 80] : [30, 40, 60])
      } else {
        stage.innerHTML = `<div class="btl-now t-good">${ic(GOOD_ICON.grain)}<span>${tr('bt.bank')}</span></div>`
        sound(host.snd('coins'), 0.55)
        fly('grain', T.grain[1] - T.grain[0])
        fly('iron', T.iron[1] - T.iron[0])
        for (const g of ['grain', 'iron'] as const) if ((g === 'grain' ? T.grain : T.iron)[0] !== (g === 'grain' ? T.grain : T.iron)[1]) bank(g).classList.add('up')
      }
    }
    /** 지금 차례를 끝 모습으로 */
    const finishStep = (): void => {
      const s = steps[i]
      if (s === undefined) return
      if (s.kind === 'row') settleRow(s.row)
      else if (s.kind === 'bank') { bank('grain').querySelector('b')!.textContent = num(T.grain[1]); bank('iron').querySelector('b')!.textContent = num(T.iron[1]) }
    }
    const frame = (now: number): void => {
      if (!alive || !el.isConnected) return
      raf = requestAnimationFrame(frame)
      if (i < 0) { enter(now); return }
      const s = steps[i]
      if (s === undefined) return
      const dt = now - t0
      const counts = (s.kind === 'row' && s.row.value !== undefined) || s.kind === 'bank'
      const span = counts ? R.tallyCountMs : 0
      if (phase === 'in' && dt >= R.tallyInMs) { phase = 'count'; t0 = now; return }
      if (phase === 'count') {
        const k = span <= 0 ? 1 : Math.min(1, dt / span)
        const ease = 1 - (1 - k) * (1 - k)
        if (s.kind === 'row' && s.row.value !== undefined) {
          const b = stage.querySelector('b')
          if (b !== null) b.textContent = `${s.row.sign ?? ''}${num(s.row.value * ease)}`
        } else if (s.kind === 'bank') {
          bank('grain').querySelector('b')!.textContent = num(T.grain[0] + (T.grain[1] - T.grain[0]) * ease)
          bank('iron').querySelector('b')!.textContent = num(T.iron[0] + (T.iron[1] - T.iron[0]) * ease)
        }
        // 뽀로로록 — 오르는 동안 높아지는 딸깍
        if (counts && (s.kind === 'bank' || (s.row.value ?? 0) > 0)) {
          const want = Math.floor(k * R.tallyTicks)
          if (want > ticked) { ticked = want; sound(host.snd('tap_coin'), 0.22, 0.9 + 0.7 * k) }
        }
        if (k >= 1) { phase = 'hold'; t0 = now; stage.firstElementChild?.classList.add('pop') }
        return
      }
      if (phase === 'hold' && dt >= R.tallyHoldMs * (s.kind === 'rank' ? 2 : 1)) { finishStep(); enter(now) }
    }
    raf = requestAnimationFrame(frame)
    const skip = (): void => {
      if (i < 0 || steps[i] === undefined) return
      finishStep()
      enter(performance.now())
    }
    const onTap = (e: Event): void => {
      if ((e.target as HTMLElement).closest('.btl-go') !== null) return
      skip()
    }
    el.addEventListener('click', onTap)
    go.addEventListener('click', (e) => {
      e.stopPropagation()
      page++
      if (page < tallies.length) { show(tallies[page]!); return }
      stop?.()
      el.remove()
      host.done()
    })
    stop = () => { alive = false; cancelAnimationFrame(raf); el.removeEventListener('click', onTap) }
  }
  show(tallies[0]!)
}

/** 결과 판의 모양 — 판은 게임 그림 (ui/frame-panel · ui/bar · ui/btn-gold) */
export const TALLY_CSS = `
.ap .btly { position: absolute; inset: 0; z-index: 60; display: grid; place-items: center; background: #06080bee; cursor: var(--cur-p, pointer); overflow: hidden; }
.ap .btly .btl-in { position: relative; isolation: isolate; width: min(94vw, 168dvh, 1500px); height: min(94dvh, 820px); display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; gap: 6px 14px; }
.ap .btly .btl-hd { grid-column: 1 / -1; display: flex; align-items: baseline; gap: 12px; padding: 0 4px; animation: btl-hd .35s cubic-bezier(.2,1.4,.4,1) both; }
.ap .btly .btl-hd b { font-family: var(--display); font-weight: 400; font-size: clamp(26px, 8dvh, 72px); color: var(--gold); letter-spacing: 3px; text-shadow: 0 2px 0 #000, 0 0 18px #c99a3a66; }
.ap .btly.lose .btl-hd b { color: #b9c0c8; text-shadow: 0 2px 0 #000; }
.ap .btly .btl-hd span { font-size: clamp(14px, 4dvh, 34px); color: #e6d6b4; }
.ap .btly .btl-stage { position: relative; grid-column: 1; grid-row: 2; display: grid; place-items: center; min-height: 0; background: url(__ART__ui/frame-panel.png) center / 100% 100% no-repeat, linear-gradient(#0b0906, #0b0906) center / 84% 78% no-repeat; padding: 9% 12%; }
.ap .btly:not(.lose)::before { content: ''; position: absolute; inset: 0; background: url(__ART__ui/kit/burst.jpg) center / cover no-repeat; mix-blend-mode: screen; opacity: .42; pointer-events: none; }
.ap .btly .btl-hd img { height: clamp(44px, 19dvh, 170px); width: auto; margin: -2% 0; }
.ap .btly .btl-now { display: grid; justify-items: center; gap: 2px; text-align: center; animation: btl-in var(--btl-in, .24s) cubic-bezier(.2,1.5,.4,1) both; }
.ap .btly .btl-now img { width: clamp(48px, 17dvh, 150px); height: clamp(48px, 17dvh, 150px); object-fit: contain; }
.ap .btly .btl-now span { font-size: clamp(14px, 4.4dvh, 36px); color: #e6d6b4; letter-spacing: .08em; }
.ap .btly .btl-now b { font-family: 'Bahnschrift', 'Barlow Condensed', system-ui, sans-serif; font-variant-numeric: tabular-nums; font-size: clamp(30px, 12dvh, 108px); line-height: 1; color: #fff3cf; text-shadow: 0 2px 0 #000; }
.ap .btly .btl-now.tx b { font-family: var(--serif); font-size: clamp(20px, 7dvh, 64px); line-height: 1.15; }
.ap .btly .btl-now.t-good b { color: #ffe08a; } .ap .btly .btl-now.t-bad b { color: #ff9a8a; }
.ap .btly .btl-now.pop b { animation: btl-pop .28s ease-out; }
.ap .btly .btl-rank { position: relative; display: grid; justify-items: center; animation: btl-slam .42s cubic-bezier(.2,1.6,.3,1) both; }
.ap .btly .btl-rank.fin { animation: none; }
.ap .btly .btl-rank img { width: clamp(84px, 34dvh, 300px); height: clamp(84px, 34dvh, 300px); object-fit: contain; }
.ap .btly .btl-rank b { position: absolute; top: 20%; font-family: var(--display); font-weight: 400; font-size: clamp(34px, 15dvh, 130px); line-height: 1; color: #fff7dc; text-shadow: 0 3px 0 #000, 0 0 14px #000; }
.ap .btly .btl-rank span { margin-top: -6%; font-size: clamp(12px, 3.6dvh, 28px); color: #e6d6b4; letter-spacing: .14em; }
.ap .btly .btl-word { font-family: var(--display); font-size: clamp(40px, 20dvh, 150px); line-height: 1; letter-spacing: .12em; color: #aab1b9; text-shadow: 0 3px 0 #000; animation: btl-sink .7s ease-out both; }
.ap .btly.btl-lead .btl-in { grid-template-columns: minmax(0, .62fr) minmax(0, 1.2fr) minmax(0, 1fr); }
.ap .btly.btl-lead .btl-stage, .ap .btly.btl-lead .btl-bank { grid-column: 2; } .ap .btly.btl-lead .btl-list, .ap .btly.btl-lead .btl-go { grid-column: 3; }
.ap .btly .btl-face { grid-column: 1; grid-row: 2 / 4; min-height: 0; overflow: hidden; border-radius: 6px; animation: btl-row .45s ease-out both; }
.ap .btly .btl-face > * { width: 100%; height: 100%; object-fit: cover; object-position: 50% 12%; display: block; }
.ap .btly.lose .btl-face > * { filter: grayscale(.7) brightness(.7); }
.ap .btly .btl-list { grid-column: 2; grid-row: 2; display: flex; flex-direction: column; justify-content: center; gap: 4px; min-height: 0; }
.ap .btly .btl-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px; height: clamp(28px, 9.2dvh, 76px); padding: 0 5% 0 3%; background: url(__ART__ui/bar.png) center / 100% 100% no-repeat; animation: btl-row .22s ease-out both; }
.ap .btly .btl-row img { width: clamp(20px, 7dvh, 58px); height: clamp(20px, 7dvh, 58px); object-fit: contain; }
.ap .btly .btl-row span { font-size: clamp(12px, 3.6dvh, 28px); color: #e6d6b4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .btly .btl-row b { font-family: 'Bahnschrift', 'Barlow Condensed', system-ui, sans-serif; font-variant-numeric: tabular-nums; font-size: clamp(14px, 4.6dvh, 36px); color: #fff3cf; white-space: nowrap; }
.ap .btly .btl-row.tx { grid-template-columns: auto auto minmax(0, 1fr); } .ap .btly .btl-row.tx b { font-family: var(--serif); font-size: clamp(12px, 3.9dvh, 30px); text-align: right; overflow: hidden; text-overflow: ellipsis; }
.ap .btly .btl-row.t-good b { color: #ffe08a; } .ap .btly .btl-row.t-bad b { color: #ff9a8a; }
.ap .btly .btl-bank { grid-column: 1; grid-row: 3; display: flex; align-items: center; gap: 4%; padding: 0 6px; min-height: clamp(44px, 9dvh, 80px); }
.ap .btly .btl-bk { display: inline-flex; align-items: center; gap: 6px; }
.ap .btly .btl-bk img { width: clamp(28px, 6dvh, 52px); height: clamp(28px, 6dvh, 52px); object-fit: contain; }
.ap .btly .btl-bk b { font-family: 'Bahnschrift', 'Barlow Condensed', system-ui, sans-serif; font-variant-numeric: tabular-nums; font-size: clamp(20px, 5dvh, 40px); color: #fff3cf; }
.ap .btly .btl-bk.up b { color: #ffe08a; animation: btl-pop .3s ease-out 3; }
.ap .btly .btl-go { grid-column: 2; grid-row: 3; justify-self: stretch; min-height: 44px; border: 0; background: url(__ART__ui/btn-gold.png) center / 100% 100% no-repeat; color: #2a1806; font: 700 clamp(15px, 4.6dvh, 32px) / 1 var(--serif); letter-spacing: .12em; cursor: var(--cur-p, pointer); animation: btl-in .25s cubic-bezier(.2,1.5,.4,1) both; }
.ap .btly .btl-go[hidden] { display: block; visibility: hidden; animation: none; }
.ap .btly .btl-coin { position: fixed; left: -18px; top: -18px; width: 36px; height: 36px; object-fit: contain; pointer-events: none; z-index: 2; }
@keyframes btl-hd { from { opacity: 0; transform: translateX(-40px); } }
@keyframes btl-in { from { opacity: 0; transform: translateX(60px) scale(.7); } }
@keyframes btl-row { from { opacity: 0; transform: translateX(-30px); } }
@keyframes btl-pop { 40% { transform: scale(1.22); } }
@keyframes btl-sink { from { opacity: 0; transform: translateY(-22%); } }
@keyframes btl-slam { 0% { opacity: 0; transform: scale(2.6) rotate(-14deg); } 70% { opacity: 1; transform: scale(.94) rotate(2deg); } }
@media (prefers-reduced-motion: reduce) { .ap .btly * { animation: none !important; } }
`
