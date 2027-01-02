/**
 * 회유 화면 — 누구를 시킬지 얼굴로 고르기 · 마음의 벽 막대와 그 까닭 · 가망은 % · 곡식은 범위 (docs/realm/WOO.md §1).
 * (형 10-29: "회유를 권할 때 누구를 시킬지 장수 얼굴도 안 나오고, 뭐가 얼마나 되는지 구체적이지도 않음")
 * 숫자는 ODDS 원칙 1 — 우리 옥의 사람이라 %. 말 칩은 숫자 곁에 남긴다. 판은 읽기만 한다.
 */
import { STAT_NAME, turnsLabel } from '../../realm/data/prose.ts'
import { monthly, seasons } from '../../realm/calendar.ts'
import { deokOf, hasTrait, persuadeDropOf, persuadeSeasons, recruitChance, resistOf } from '../../realm/heroes.ts'
import { TRAIT } from '../../realm/data/traits.ts'
import type { Hero, Realm, WooApproach, WooReact } from '../../realm/types.ts'
import { approachesOf, chanceOf, shownRange, talkRun, wooEncounter, wallOf, wallParts, wooOutlook, WOO_BEATS, type WooTalk } from '../../realm/woo.ts'
import { P } from '../../tune/params.ts'
import { lang, lazyTable, t as tw } from '../../i18n/index.ts'
import { rn } from '../../i18n/roman.ts'
import { storyFigureHtml, storySkipHtml, storySpeechHtml } from './front.ts'

export interface WooKit {
  /** 그림 바탕 주소 (realm/) */
  readonly art: string
  readonly esc: (s: string) => string
  readonly bust: (h: Hero | undefined, cls?: string) => string
  readonly name: (n: string) => string
  readonly icon: (name: string, cls?: string) => string
  readonly cost: (g: { grain: number }, per?: string) => string
  /** 곡식 그림 이름 (icon 에 넘긴다) */
  readonly grainIcon: string
  /** 이번 계절 다른 일을 맡은 장수면 그 일 (없으면 null) */
  readonly jobOf: (id: string) => string | null
}

const pct = (p: number): string => `${Math.round(p * 100)}%`
const n1 = (x: number): string => (Math.round(x * 10) / 10).toFixed(1)
/** 넘어올 가망의 말 칩 (숫자 곁에 남긴다) */
export const oddsWord = (p: number): string => tw(p >= 0.6 ? 'woo.oddsHigh' : p >= 0.45 ? 'woo.oddsHalf' : p >= 0.15 ? 'woo.oddsLow' : 'woo.oddsRare')

const PARTS = ['base', 'uiri', 'loyal', 'ruler', 'steadfast'] as const
const PART_NAME = lazyTable('woo.part', PARTS)
const PART_TIP = lazyTable('woo.tip', PARTS)

/** 회유할 수 있는 우리 장수 — 한가한 이가 먼저, 그 안에서 빨리 될 사람부터 */
export function wooers(r: Realm, me: string, captive: string, jobOf: (id: string) => string | null): Array<{ x: Hero; job: string | null; seasons: number }> {
  return Object.values(r.heroes)
    .filter((y) => y.faction === me && y.status === 'free')
    .map((x) => ({ x, job: jobOf(x.id), seasons: persuadeSeasons(r, captive, x.id) }))
    .sort((a, b) => (a.job === null) !== (b.job === null) ? (a.job === null ? -1 : 1) : a.seasons - b.seasons || (a.x.id < b.x.id ? -1 : 1))
}
/** 추천 — 한가한 이 가운데 가장 빨리 될 사람 (매혹 · 유물이 셈에 든다) */
export function wooBest(r: Realm, me: string, captive: string, jobOf: (id: string) => string | null): Hero | null {
  return wooers(r, me, captive, jobOf).find((c) => c.job === null)?.x ?? null
}

/** 마음의 벽 — 막대 · 남은 값 · 무엇이 쌓았나 칩 (길게 누르면 풀이) */
export function wallHtml(k: WooKit, r: Realm, captive: string): string {
  const x = r.heroes[captive]
  if (x === undefined) return ''
  const full = Math.max(0.1, resistOf(r, captive))
  const now = Math.max(0, wallOf(r, captive))
  const w = Math.max(0, Math.min(100, (now / Math.max(full, now)) * 100))
  const chips = wallParts(r, captive).map((p) => `<i class="dp-chip" data-tip="${k.esc(PART_TIP[p.key])}">${PART_NAME[p.key]}${p.key === 'uiri' ? ` ${x.uiri}` : ''} <b>+${n1(p.n).replace(/\.0$/, '')}</b></i>`)
  if ((x.grudge ?? 0) > 0) chips.push(`<i class="dp-chip bad" data-tip="${k.esc(tw('woo.grudgeTip', { n: Math.round(P.realm.wooGrudgeRecruit * 100) }))}">${tw('woo.grudge')} <b>${x.grudge}</b></i>`)
  return `<div class="dp-wall"><div class="dp-wh"><b>${tw('woo.wall')}</b><span>${now <= 0 ? tw('woo.broken') : `${n1(now)} <small>/ ${n1(full)}</small>`}</span></div>`
    + `<div class="dp-bar"><i style="width:${w.toFixed(1)}%"></i></div><div class="dp-chips">${chips.join('')}</div></div>`
}

/** 회유하는 이 한 칸의 숫자 — 한 계절에 깎는 벽 · 넘어올 가망 */
function perHtml(r: Realm, captive: string, by: string): string {
  return `<small class="dp-n"><span>${tw('woo.perSeason')} <b>−${n1(persuadeDropOf(r, by))}</b></span><span>${tw('woo.joinOdds')} <b>${pct(recruitChance(r, captive, by))}</b></span></small>`
}
const statsHtml = (y: Hero): string => `<small class="dp-st"><span>${STAT_NAME.deok} ${deokOf(y)}</span><span>${STAT_NAME.ryak} ${y.ryak}</span></small>`

/** 지금 고른 회유하는 이 — 누르면 얼굴 고르기 상자 */
export function whoHtml(k: WooKit, r: Realm, captive: string, by: Hero | null, rec: boolean): string {
  if (by === null) return `<p class="mute">${tw('woo.noOne')}</p>`
  const tags = [hasTrait(by, 'charm') ? tw('woo.charm') : '', (by.relics ?? []).length > 0 ? tw('woo.relic') : ''].filter((s) => s !== '')
  return `<div class="dp-who"><span class="mute">${tw('woo.who')}</span><button class="dp-sel" data-act="dp-pick" data-id="${captive}">${k.bust(by, 'face')}`
    + `<span class="dp-sb"><b>${k.name(by.name)}${rec ? `<i class="recst">${tw('woo.rec')}</i>` : ''}</b>${statsHtml(by)}${perHtml(r, captive, by.id)}${tags.length > 0 ? `<small class="dp-tg">${tags.join(' · ')}</small>` : ''}</span><i class="dp-sw">${tw('woo.swap')}</i></button></div>`
}

/** 맡겨 둘 때의 어림 — 벽이 무너질 때까지 · 그 뒤 계절마다 · 곡식 모두 */
export function outlookHtml(k: WooKit, r: Realm, captive: string, by: string | null): string {
  const o = wooOutlook(r, captive, by)
  const p = recruitChance(r, captive, by)
  const rng = (a: number, b: number): string => (a === b ? `${a}` : `${a}~${b}`)
  const wall = wallOf(r, captive) <= 0 ? `<span>${tw('woo.wallGone')}</span>` : `<span>${tw('woo.untilBreak')} <b>${monthly(r) ? tw('woo.months', { n: rng(seasons(r, o.wall[0]), seasons(r, o.wall[1])) }) : tw('woo.seasons', { n: rng(o.wall[0], o.wall[1]) })}</b></span>`
  return `<div class="dp-out">${wall}<span>${tw('woo.thenOdds')} <b>${pct(p)}</b> <i class="dp-word">${oddsWord(p)}</i></span>`
    + `<span>${tw('woo.grainAll')} ${k.icon(k.grainIcon, 'dp-ic')}<b>${rng(o.grain[0], o.grain[1])}</b>${lang() === 'en' ? ' ' : ''}${tw('woo.about')} <small>${tw('woo.grainEach', { n: P.realm.persuadeGrain })}</small></span></div>`
}

/** 회유 중 — 달래는 이의 얼굴과 남은 벽 */
export function progressHtml(k: WooKit, r: Realm, captive: string, talk = ''): string {
  const x = r.heroes[captive]
  const pz = x?.persuade
  if (x === undefined || pz === undefined) return ''
  const by = pz.by !== null ? r.heroes[pz.by] : undefined
  const head = by !== undefined
    ? `<div class="dp-pg">${k.bust(by, 'dp-pf')}<span><b>${k.esc(tw('woo.byNow', { name: by.name }))}</b>${perHtml(r, captive, by.id)}</span></div>`
    : `<div class="dp-pg"><span><b>${tw('woo.now')}</b></span></div>`
  return `<div class="dp-prog">${head}${pz.resist !== undefined ? wallHtml(k, r, captive) + outlookHtml(k, r, captive, pz.by) : ''}${talk}</div>`
}

/** 옥 목록 한 줄에 붙는 작은 진행 — 달래는 이 얼굴 · 남은 벽 막대 */
export function miniHtml(k: WooKit, r: Realm, captive: string): string {
  const pz = r.heroes[captive]?.persuade
  if (pz === undefined || pz.resist === undefined) return ''
  const by = pz.by !== null ? r.heroes[pz.by] : undefined
  const full = Math.max(0.1, resistOf(r, captive))
  const w = Math.max(0, Math.min(100, (pz.resist / Math.max(full, pz.resist)) * 100))
  return `<span class="dp-mini">${by !== undefined ? k.bust(by, 'dp-mf') : ''}<span class="dp-bar sm"><i style="width:${w.toFixed(1)}%"></i></span><small>${pz.resist <= 0 ? tw('woo.wallDown') : tw('woo.wallN', { n: n1(pz.resist) })}</small></span>`
}

/** 얼굴 고르기 상자 — 우리 장수를 모두, 한 줄에 셋. 일이 있는 이는 ⏳ 와 그 일을 보이고 흐리게 */
export function pickBoxHtml(k: WooKit, r: Realm, me: string, captive: string, sel: string | null): string {
  const x = r.heroes[captive]
  if (x === undefined) return ''
  const list = wooers(r, me, captive, k.jobOf)
  const best = list.find((c) => c.job === null)?.x.id ?? null
  let h = `<div class="dp-box" role="dialog" aria-label="${tw('woo.who')}"><button class="dp-x" data-act="dp-x" aria-label="${tw('woo.x')}">✕</button>`
  h += `<div class="dp-hd">${k.bust(x, 'dp-hf')}<span><b>${k.esc(tw('woo.whoFor', { name: x.name }))}</b><small>${tw('woo.pickHint', { n: n1(Math.max(0, wallOf(r, captive))) })}</small></span></div>`
  h += `<div class="dp-grid">`
  for (const { x: y, job } of list) {
    if (job !== null) {
      h += `<button class="dp-c busy" data-act="busy" aria-disabled="true" data-why="${k.esc(job)}" data-tip="${k.esc(job)}">${k.bust(y, 'face')}<b>${k.name(y.name)}</b>${statsHtml(y)}<small class="dp-job">⏳ ${k.esc(job)}</small></button>`
      continue
    }
    h += `<button class="dp-c${y.id === sel ? ' on' : ''}" data-act="dp-by" data-id="${captive}" data-by="${y.id}">${y.id === best ? `<i class="recst">${tw('woo.rec')}</i>` : ''}${k.bust(y, 'face')}<b>${k.name(y.name)}</b>${statsHtml(y)}${perHtml(r, captive, y.id)}</button>`
  }
  return h + `</div></div>`
}

export const WOO_CSS = `
.ap .dp-wall { display: flex; flex-direction: column; gap: 4px; padding: 8px 10px; border: 1px solid #5a4630; border-radius: 10px; background: #1c150e; }
.ap .dp-wh { display: flex; justify-content: space-between; align-items: baseline; font-size: 13px; } .ap .dp-wh b { color: #e0bd78; } .ap .dp-wh span { color: #f3e3c0; font-weight: 700; } .ap .dp-wh small { color: var(--mute); font-weight: 400; }
.ap .dp-bar { position: relative; height: 12px; border-radius: 6px; background: #3a2c1e; border: 1px solid #6a5236; overflow: hidden; }
.ap .dp-bar > i { position: absolute; inset: 0 auto 0 0; background: repeating-linear-gradient(90deg, #8a6a4a 0 10px, #75583c 10px 12px); transition: width .5s ease; }
.ap .dp-bar.sm { height: 7px; width: 70px; flex: none; }
.ap .dp-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.ap .dp-chip { font-style: normal; font-size: 11.5px; padding: 1px 7px; border-radius: 9px; background: #2e2418; border: 1px solid #5a4630; color: #d9c69a; white-space: nowrap; } .ap .dp-chip b { color: #f3d38a; }
.ap .dp-chip.bad { border-color: #a03a2a; color: #ffb4a0; background: #3a1812; } .ap .dp-chip.bad b { color: #ff8a70; }
.ap .dp-who { display: flex; flex-direction: column; gap: 4px; }
.ap .dp-sel { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; padding: 8px 10px; border-radius: 10px; border: 1px solid #e0bd78; background: #2a1f14; color: inherit; text-align: left; cursor: var(--cur-ptr, pointer); }
.ap .dp-sel .face { width: 56px; height: 56px; }
.ap .dp-sb { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; } .ap .dp-sb > b { position: relative; font-size: 14px; display: flex; align-items: center; gap: 6px; }
.ap .dp-sb > b > .recst, .ap .dp-c > .recst { position: static; padding: 0 5px; border-radius: 6px; background: #f2c94c; color: #2a1a06; font-size: 10px; font-weight: 800; font-style: normal; line-height: 1.5; }
.ap .dp-c > .recst { position: absolute; top: -6px; right: -3px; box-shadow: 0 1px 3px #000a; z-index: 1; }
.ap .dp-sw { flex: none; font-style: normal; font-size: 12px; color: #e0bd78; }
.ap .dp-st, .ap .dp-n { display: flex; flex-wrap: wrap; gap: 0 8px; font-size: 11.5px; color: var(--mute); } .ap .dp-n b { color: #f3d38a; } .ap .dp-tg { font-size: 11px; color: #e8a0d0; }
.ap .dp-out { display: flex; flex-direction: column; gap: 2px; font-size: 12.5px; color: #d9c69a; padding: 0 2px; } .ap .dp-out b { color: #f3e3c0; } .ap .dp-out small { color: var(--mute); }
.ap .dp-word { font-style: normal; font-size: 11px; padding: 0 6px; border-radius: 8px; background: #2e2418; border: 1px solid #5a4630; color: #e0bd78; }
.ap .dp-ic { width: 16px; height: 16px; vertical-align: -3px; }
.ap .dp-prog { display: flex; flex-direction: column; gap: 6px; }
.ap .dp-pg { display: flex; align-items: center; gap: 8px; } .ap .dp-pg > span { display: flex; flex-direction: column; min-width: 0; } .ap .dp-pg b { font-size: 13.5px; color: #e0bd78; }
.ap .dp-pf { flex: none; width: 44px; height: 44px; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid #c9a45a; }
.ap .dp-mini { display: flex; align-items: center; gap: 5px; min-width: 0; } .ap .dp-mini small { font-size: 11px; color: var(--mute); white-space: nowrap; }
.ap .dp-mf { flex: none; width: 22px; height: 22px; border-radius: 50%; object-fit: cover; object-position: top; border: 1px solid #c9a45a; }
.ap .dpov { position: absolute; inset: 0; z-index: 85; display: flex; align-items: center; justify-content: center; padding: 12px; background: #000b; }
.ap .dp-box { position: relative; width: 100%; max-width: 430px; max-height: calc(100% - 8px); overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 14px 12px 12px; border-radius: 14px; border: 1px solid #8a6a3a; background: #1a130c; box-shadow: 0 10px 30px #000c; box-sizing: border-box; }
.ap .dp-x { position: absolute; top: 6px; right: 6px; width: 36px; height: 36px; border-radius: 50%; border: 1px solid #5a4630; background: #2a1f14; color: #e0bd78; font-size: 15px; cursor: var(--cur-ptr, pointer); }
.ap .dp-hd { display: flex; align-items: center; gap: 10px; padding-right: 34px; } .ap .dp-hd > span { display: flex; flex-direction: column; gap: 2px; min-width: 0; } .ap .dp-hd b { font-size: 15px; color: #f3e3c0; } .ap .dp-hd small { font-size: 11.5px; color: var(--mute); }
.ap .dp-hf { flex: none; width: 46px; height: 46px; border-radius: 8px; object-fit: cover; object-position: top; border: 2px solid #6a6a6a; }
.ap .dp-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.ap .dp-c { position: relative; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 7px 3px 6px; border-radius: 10px; border: 1px solid #5a4630; background: #241a10; color: inherit; cursor: var(--cur-ptr, pointer); }
.ap .dp-c .face { width: 50px; height: 50px; } .ap .dp-c > b { font-size: 12.5px; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .dp-c .dp-st, .ap .dp-c .dp-n { justify-content: center; font-size: 10.5px; gap: 0 5px; } .ap .dp-c .dp-n { flex-direction: column; align-items: center; }
.ap .dp-c.on { border-color: #e0bd78; box-shadow: 0 0 0 2px #e0bd78, 0 0 10px #e0bd7866; }
.ap .dp-c.busy { opacity: .45; cursor: var(--cur-def, default); } .ap .dp-job { font-size: 10.5px; color: #f0d090; text-align: center; line-height: 1.2; word-break: keep-all; }
`

// ── 옥중 담판 상자 (WOO §2 · §4) ─────────────────────────────

const APP_NAME: Readonly<Record<WooApproach, string>> = lazyTable('wooApp', ['soothe', 'cause', 'gain', 'fear', 'bond'] as const)
const APP_STAT: Readonly<Record<WooApproach, string>> = lazyTable('wooStat', ['soothe', 'cause', 'gain', 'fear', 'bond'] as const)
/** 그 말할 거리에 쓰는 우리 장수의 능력치 (woo.ts 와 같은 것) */
const APP_KEY: Readonly<Partial<Record<WooApproach, 'deok' | 'ryak' | 'mu'>>> = { soothe: 'deok', cause: 'ryak', gain: 'deok', fear: 'mu' }

/** 담판 상자가 그릴 것 — 지금까지 한 마디 · 고른 거리 · 손을 내밀었나 */
export interface TalkState {
  readonly id: string
  readonly by: Hero
  readonly talk: readonly WooApproach[]
  readonly sel: WooApproach | null
  readonly hand: boolean
  /** 지금 쓸 수 있는 곡식 (이익을 걸 수 있나) */
  readonly grain: number
  /** 처음 앉은 자리의 안내 한 줄 (본 적 있으면 '') */
  readonly first?: string
}
export interface TalkLines {
  readonly open: (r: Realm, x: Hero, by: string | null) => string
  readonly lord: (by: Hero, r: Realm) => string
  /** i 번째 마디에 우리 장수가 할 말 (talk[i] 가 그 거리 · reacts 는 앞 마디들의 반응) */
  readonly pitch: (r: Realm, by: Hero, x: Hero, talk: readonly WooApproach[], i: number, reacts: readonly WooReact[]) => string
  /** i 번째 마디의 대답 (앞말을 되받지 않는다 · 형 10-30) */
  readonly react: (r: Realm, by: Hero, x: Hero, talk: readonly WooApproach[], i: number, reacts: readonly WooReact[]) => string
  readonly notYet: (r: Realm, x: Hero) => string
  /** 손을 잡는 한마디 — 마지막 마디에 고개를 저었으면 그 거절을 짚는다 */
  readonly kneel: (r: Realm, by: Hero, x: Hero, talk: readonly WooApproach[], reacts: readonly WooReact[]) => string
  readonly won: (r: Realm, by: Hero, x: Hero, talk: readonly WooApproach[], reacts: readonly WooReact[]) => string
  /** 넘어온 이의 등용 첫마디 (hire-lines · 녹음이 함께 울린다) */
  readonly hire: (x: Hero) => string | null
}

/** 담판이 끝났나 — 노여움 · 벽이 무너짐 · 세 마디 */
export const talkOver = (t: WooTalk, n: number): boolean => t.end !== 'done' || n >= WOO_BEATS

/** 말하는 사람 한 줄 — 작은 둥근 얼굴과 그 밑 이름, 오른쪽에 말 (형 10-29: 「"말" — 이름」 금지) */
const say = (k: WooKit, h: Hero, line: string, cls = ''): string =>
  `<div class="dp-say${cls}"><span class="dp-who2">${k.bust(h, 'dp-sf')}<small>${k.esc(h.name)}</small></span><span class="dp-line">${k.esc(line)}</span></div>`
/** 지난 말 — 한 마디를 한 줄로 접는다 (작은 얼굴 + 말 앞머리 · 폰에서 굴리지 않게) */
const oldHalf = (k: WooKit, h: Hero, line: string, cls = ''): string =>
  `<span class="dp-oh${cls}">${k.bust(h, 'dp-of')}<i>${k.esc(line)}</i></span>`

/** 나뭇조각·먼지 — 문을 두드리면 문 가운데서 낱낱이 튄다 (메모리: 이펙트는 낱낱이) · 자리는 마디 수로 정해 다시 그려도 같다 */
const splinters = (n: number, seed: number): string => Array.from({ length: n }, (_, i) => {
  const a = -Math.PI / 2 + ((i / n) - 0.5) * Math.PI * 1.6 + seed * 0.37
  const dist = 30 + ((i * 37 + seed * 11) % 40)
  const dust = i % 3 === 2
  return `<i class="dp-sp${dust ? ' dust' : ''}" style="--x:${Math.round(Math.cos(a) * dist * 1.6)}px;--y:${Math.round(Math.sin(a) * dist)}px;--r:${(i * 83 + seed * 29) % 360}deg;--d:${((i % 4) * 0.03).toFixed(2)}s"></i>`
}).join('')

/** 담판 상자 한 장 — 굴리지 않는다 · 아래 붙박이 띠 */
export function talkBoxHtml(k: WooKit, L: TalkLines, r: Realm, s: TalkState): string {
  const x = r.heroes[s.id]
  if (x === undefined) return ''
  const by = s.by
  const t = talkRun(r, s.id, by.id, s.talk, false)
  const over = talkOver(t, s.talk.length)
  const last = t.beats[t.beats.length - 1]
  const full = Math.max(0.1, resistOf(r, s.id), t.from, t.resist)
  const won = over && s.hand && t.hand?.ok === true
  const lost = over && s.hand && t.hand !== null && !t.hand.ok
  const rage = last?.react === 'rage'
  let h = `<div class="dp-tk${rage ? ' rage' : ''}${won ? ' won' : ''}${t.beats.length > 0 ? ' deep' : ''}" role="dialog" aria-label="${tw('woo.title')}" style="--bg:url('${k.art}event/event-captive-persuade.jpg')">`
  const dot = (i: number): string => { const b = t.beats[i]; return b === undefined ? '' : b.react === 'big' || b.react === 'sway' ? 'ok' : b.react === 'rage' ? 'bad' : 'no' }
  h += `<div class="dp-th"><b>${tw('woo.title')}</b><i class="dp-dots">${Array.from({ length: WOO_BEATS }, (_, i) => `<b class="${dot(i)}"></b>`).join('')}</i><span>${over ? tw('woo.end') : tw('woo.beat', { i: s.talk.length + 1, n: WOO_BEATS })}</span></div>`
  // 얼굴 둘. 갇힌 이는 사로잡기 장면과 같은 옥문 틀(fx/jail-frame.png)과 쇠창살(fx/jail-bars.png), 우리 장수는 청동 얼굴 테(ui/frame-portrait.png).
  // 넘어오면 창살이 들보 속으로 올라가고 옥문 틀이 걷히고 청동 테가 씌워진 채 우리 쪽으로 건너온다 (형 10-29: "감옥 틀이랑 철창 어따 팔아먹고 회색 svg")
  h += `<div class="dp-fr"><span class="dp-fx jail"><span class="dp-cell">${k.bust(x, 'dp-ff')}<i class="dp-bars"><b></b></i><i class="dp-jail"></i><i class="dp-gold"></i></span><small>${k.name(x.name)}</small></span><span class="dp-vs">${won ? '' : '⇄'}</span><span class="dp-fx ours"><span class="dp-cell">${k.bust(by, 'dp-ff')}<i class="dp-gold on"></i></span><small>${k.name(by.name)}</small><small class="dp-st3">${STAT_NAME.deok} <b>${deokOf(by)}</b>${tw('woo.sep')}${STAT_NAME.ryak} <b>${by.ryak}</b>${tw('woo.sep')}${STAT_NAME.mu} <b>${by.mu}</b></small></span></div>`
  // 말 — 한 줄기로 쌓인다 (형 10-29: "대사가 이어지지가 않는데 · 루트마다 분기가 나뉘어야"). 위가 먼저 한 말.
  // 지난 마디는 한 줄로 접고(얼굴 둘 + 말 앞머리), 지금 마디만 펼쳐 밝힌다. 첫마디(단서)는 마디 0
  const n = t.beats.length
  const said = s.talk.slice(0, n)
  const reacts = t.beats.map((b) => b.react)
  const pitch = (i: number, tk: readonly WooApproach[] = said): string => L.pitch(r, by, x, tk, i, reacts)
  const react = (i: number): string => L.react(r, by, x, said, i, reacts)
  const rows: string[] = []
  const fold = (upto: number): void => {
    rows.push(`<div class="dp-old">${oldHalf(k, x, L.open(r, x, by.id))}</div>`)
    for (let i = 0; i < upto; i++) rows.push(`<div class="dp-old">${oldHalf(k, by, pitch(i))}${oldHalf(k, x, react(i), ` r-${reacts[i]}`)}</div>`)
  }
  if (n === 0) {
    if (s.sel !== null) rows.push(say(k, x, L.open(r, x, by.id)), say(k, by, pitch(0, [s.sel]), ' pre now'))
    else rows.push(say(k, by, L.lord(by, r), ' lord'), say(k, x, L.open(r, x, by.id), ' now'))
  } else if (won || lost) {
    // 등용 첫마디는 다음 계절 등용 장면에서 한다 · 여기서는 고개를 숙이는 한마디만 (형 10-29: "여기서 바로 옥을 열고 나와선 안 돼 · 다음 판에 등용 뜨잖아")
    fold(n - 1)
    // 판을 가른 말은 아래 큰 글이 인용한다 · 마지막 마디도 접어 두고 고개 숙이는 한마디만 펼친다 (폰에서 넘치지 않게)
    rows.push(`<div class="dp-old">${oldHalf(k, by, pitch(n - 1))}${oldHalf(k, x, react(n - 1), ` r-${reacts[n - 1]}`)}</div>`)
    rows.push(won ? say(k, x, L.kneel(r, by, x, said, reacts), ' hire now') : say(k, x, L.notYet(r, x), ' now'))
  } else if (s.sel !== null && !over) {
    fold(n - 1)
    rows.push(`<div class="dp-old">${oldHalf(k, by, pitch(n - 1))}</div>`)
    rows.push(say(k, x, react(n - 1), ` r-${reacts[n - 1]}`), say(k, by, pitch(n, [...said, s.sel]), ' pre now'))
  } else {
    fold(n - 1)
    rows.push(say(k, by, pitch(n - 1)), say(k, x, react(n - 1), ` r-${reacts[n - 1]} now`))
  }
  // 말은 아래 단추 바로 위에 (형 11-10: "대사를 아래쪽에 가게" · 슬라이드 없이 어느 기기에서도) — 넘치면 오래된 줄부터 위로 잘린다
  const talkBox = `<div class="dp-talk">${rows.join('')}</div>`
  // 벽 — 막대와 조각 · 노여움이면 붉게 두꺼워진다
  const w = Math.max(0, Math.min(100, (t.resist / full) * 100))
  const cut = last !== undefined && (last.react === 'big' || last.react === 'sway') && !s.hand
  const d = t.resist - t.from
  // 마음의 벽 = 옥문 그림 (형 11-10: "실제 벽이나 문 이미지를 쿵쿵 두드리는 느낌 · css 로 대충 만들어 보기 나쁨") — 형이 구운 fx/woo-gate-0·1·2.
  // 깎인 만큼 금 간 문(1)이 비치고 · 말이 먹힌 마디엔 문이 쿵 흔들리며 나뭇조각·먼지가 낱낱이 튀고 · 노여움이면 쇠띠가 붉게 달아오르고 · 무너지면 부서진 문(2)이 쾅
  const broke = won || t.resist <= 0
  const crack = Math.max(0, Math.min(1, 1 - w / 100))
  const hitK = cut ? (n % 2 === 0 ? ' hita' : ' hitb') : '' // 마디마다 이름을 바꿔야 흔들림이 다시 돈다
  const gate = `<div class="dp-gate${hitK}${rage ? ' rage' : ''}${broke ? ' broke' : ''}" style="--crack:${crack.toFixed(2)}">`
    + [0, 1, 2].map((i) => `<img class="g${i}" src="${k.art}fx/woo-gate-${i}.png" alt="">`).join('')
    + (cut || broke ? splinters(broke ? 14 : last!.react === 'big' ? 10 : 6, n) : '') + '</div>'
  h += `<div class="dp-tw${rage ? ' up' : ''}"><div class="dp-wh"><b>${tw('woo.wall')}</b><span>${t.resist <= 0 ? tw('woo.broken') : n1(t.resist)}${Math.abs(d) >= 0.05 ? ` <small class="${d < 0 ? 'dn' : 'upn'}">${d < 0 ? '−' : '+'}${n1(Math.abs(d))}</small>` : ''}</span></div>`
    + gate + `<div class="dp-bar thin${won ? ' gone' : ''}"><i style="width:${w.toFixed(1)}%"></i></div>`
  // 칩 — 됨됨이의 사실 (단서)
  const chips: string[] = [`${STAT_NAME.uiri} ${x.uiri}`]
  const fallen = !Object.values(r.nodes).some((n) => n.owner === x.faction)
  chips.push(`${rn(r.factions[x.faction]?.name ?? '')} ${fallen ? tw('woo.fallen') : tw('woo.stands')}`)
  if (x.caughtAt !== undefined && r.season - x.caughtAt > 0) chips.push(tw('woo.jailed', { t: turnsLabel(r, r.season - x.caughtAt) }))
  for (const tr of x.traits.slice(0, 2)) { const td = TRAIT[tr]; if (td !== undefined) chips.push(td.name) }
  // 도장 — 노여움이 터지면 붉은 네모 「원한」이 결과 위에 쿵 (둥근 것 · 해 동그라미 금지)
  h += `<div class="dp-chips">${chips.map((c) => `<i class="dp-chip">${k.esc(c)}</i>`).join('')}${(x.grudge ?? 0) > 0 ? `<i class="dp-chip bad">${tw('woo.grudge')} ${x.grudge}</i>` : ''}</div></div>`
  // 가운데 — 말할 거리 단추 · 끝났으면 결과
  if (won) {
    h += `<div class="dp-end won"><b class="dp-big">${k.esc(L.won(r, by, x, said, reacts))}</b><small>${monthly(r) ? tw('woo.wonMonth') : tw('woo.wonSeason')}</small></div>`
  } else if (lost) {
    const pc = Math.round(t.hand!.p * 100)
    h += `<div class="dp-end"><b>${pc >= 50 ? tw('woo.close', { pc }) : tw('woo.refused', { pc })}</b><small>${tw('woo.lostNote')}</small></div>`
  } else if (over && t.hand !== null) {
    h += `<div class="dp-end hand"><b>${tw('woo.wallDown')}</b><small>${tw('woo.handNow')} <b>${Math.round(t.hand.p * 100)}%</b>${last?.react === 'big' ? tw('woo.weakEnd') : ''}</small></div>`
  } else if (over) {
    h += `<div class="dp-end${rage ? ' bad' : ''}">${rage ? `<i class="dp-stamp">${tw('woo.grudge')}</i>` : ''}<b>${rage ? tw('woo.rage') : tw('woo.done')}</b><small>${tw('woo.wall')} ${d <= 0 ? '−' : '+'}${n1(Math.abs(d))} · ${tw('woo.left')} ${n1(t.resist)}${rage ? tw('woo.grudgeLeft') : ''}</small></div>`
  } else {
    const mom = last === undefined ? 0 : last.react === 'big' || last.react === 'sway' ? 1 : -1
    const gains = s.talk.filter((a) => a === 'gain').length
    h += `<div class="dp-apps">${s.first !== undefined && s.first !== '' && n === 0 ? `<p class="dp-first">${k.esc(s.first)}</p>` : ''}`
    for (const a of approachesOf(r, s.id, by.id)) {
      const sh = shownRange(r, by.id, chanceOf(r, s.id, by.id, a, mom))
      // 못 고르는 까닭 — 의형제 말은 한 번뿐 · 이익은 줄 곡식이 있어야
      const no = a === 'bond' && s.talk.includes('bond') ? tw('woo.noBond') : a === 'gain' && s.grain < P.realm.persuadeGrain + P.realm.wooGainGrain * (gains + 1) ? tw('woo.noGain', { n: P.realm.wooGainGrain }) : ''
      h += `<button class="dp-ap${a === 'bond' ? ' gold' : ''}${s.sel === a ? ' on' : ''}" data-act="dp-sel" data-a="${a}"${no !== '' ? ` aria-disabled="true" data-why="${k.esc(no)}"` : ''}>`
        + `<b>${APP_NAME[a]}</b><span class="dp-p">${sh.lo === sh.hi ? `${sh.lo}%` : `${sh.lo}~${sh.hi}%`}</span><small>${APP_STAT[a]}${APP_KEY[a] !== undefined ? ` <b>${APP_KEY[a] === 'deok' ? deokOf(by) : by[APP_KEY[a]!]}</b>` : ''}${a === 'gain' ? k.cost({ grain: P.realm.wooGainGrain }) : ''}${sh.dim ? tw('woo.unsure') : ''}</small></button>`
    }
    h += `</div>`
  }
  h += talkBox
  // 아래 붙박이 띠 (메모리 confirm-bar-bottom)
  h += `<div class="dp-go">`
  if (won || lost || (over && t.hand === null)) h += `<button class="btn pri" data-act="dp-ok">${tw('woo.ok')}</button>`
  else if (over && t.hand !== null) h += `<button class="btn pri" data-act="dp-hand">${tw('woo.hand')} <b>${Math.round(t.hand.p * 100)}%</b></button>`
  else h += `<button class="btn ghost" data-act="dp-leave">${tw('woo.leave')}</button><button class="btn pri" data-act="dp-say"${s.sel === null ? ` aria-disabled="true" data-why="${k.esc(tw('woo.pick'))}"` : ''}>${s.sel === null ? tw('woo.pick') : tw('woo.say')}</button>`
  return h + `</div></div>`
}

export interface ParleyState {
  readonly id: string
  readonly by: string
  readonly picks: readonly WooApproach[]
  readonly shown: number
  readonly committed: boolean
}

function encounterLine(r: Realm, by: Hero, x: Hero): string | null {
  const event = wooEncounter(r, x.id, by.id)
  if (event === null || x.persuade?.talkAt !== undefined) return null
  const place = event.at !== undefined ? r.nodes[event.at]?.name : undefined
  const kind = event.k === 'duel' ? (event.res === 'won' ? 'duelWon' : event.res === 'lost' ? 'duelLost' : 'duel')
    : event.k === 'captured' ? 'captured' : 'battle'
  return tw(`parley.${kind}${place === undefined ? '' : 'At'}`, { where: lang() === 'en' && place !== undefined ? rn(place) : place ?? '' })
}

/** 포로의 첫마디부터 나머지 설득과 대답을 한 사람씩 보여 준다. */
export const parleyLineCount = (picks: readonly WooApproach[]): number => 1 + picks.length * 2

export function parleyBoxHtml(k: WooKit, L: TalkLines, r: Realm, scene: ParleyState, portrait: (h: Hero) => string): string {
  const x = r.heroes[scene.id]
  const by = r.heroes[scene.by]
  if (x === undefined || by === undefined) return ''
  const t = talkRun(r, x.id, by.id, scene.picks, false)
  const final = scene.shown >= parleyLineCount(scene.picks)
  const left = scene.shown % 2 === 1
  const title = tw('woo.title')
  const figures = storyFigureHtml('l', !final && left, portrait(by)) + storyFigureHtml('r', !final && !left, portrait(x))
  const heading = `<header class="stitle"><h2>${title}</h2></header>`
  const frame = `<div class="prologue cinematic talk parley b${scene.shown}${final ? ' ord' : ''}"${final ? '' : ' data-act="dp-parley-next"'} role="dialog" aria-modal="true" aria-label="${title}" style="--story-art:url('${k.art}event/event-court-hall.jpg')">`
  if (!final) {
    const i = Math.floor((scene.shown - 1) / 2)
    const reacts = t.beats.slice(0, i + 1).map((b) => b.react)
    const line = i < 0 ? encounterLine(r, by, x) ?? L.open(r, x, by.id)
      : left ? L.pitch(r, by, x, scene.picks, i, reacts) : L.react(r, by, x, scene.picks, i, reacts)
    return frame + figures + heading + storySpeechHtml(left ? 'l' : 'r', k.name(left ? by.name : x.name), k.esc(line))
      + storySkipHtml('dp-parley-skip') + '</div>'
  }
  const result = t.hand !== null ? tw('parley.offer')
    : t.end === 'rage' ? tw('parley.angered')
    : t.resist < t.from ? tw('parley.opened') : tw('parley.withstood')
  const turn = monthly(r) ? 'month' : 'season'
  const cost = k.cost({ grain: P.realm.persuadeGrain + t.grain }, tw(`parley.${turn}`))
  const confirm = scene.committed ? ''
    : `<button class="btn pri" data-act="dp-parley-commit">${tw(t.end === 'rage' ? 'parley.confirmAnyway' : 'parley.confirm')}</button>`
  return frame + figures + heading + `<div class="sorder parley-terms"><strong>${result}</strong><div>${cost}</div>
    <div class="parley-actions"><button class="btn ghost" data-act="dp-parley-close">${tw(scene.committed ? 'more.close' : 'parley.wait')}</button>${confirm}</div></div></div>`
}

export const PARLEY_CSS = `
.ap .dpov.parley-open { padding: 0; }
.ap .parley .sorder { width: min(520px, 90vw); }
.ap .parley .parley-actions { display: flex; justify-content: center; gap: 8px; margin-top: 8px; }
.ap .parley .parley-actions .btn { min-height: 36px; }
`

export const TALK_CSS = `
.ap .dp-tk { position: relative; width: 100%; max-width: 430px; height: 100%; max-height: 760px; display: flex; flex-direction: column; gap: clamp(4px, 1dvh, 8px); padding: clamp(6px, 1.2dvh, 10px) 12px 0; box-sizing: border-box; overflow: hidden;
  background: radial-gradient(ellipse at 50% 30%, #0a070588, #0a0705ee 75%), var(--bg) center / cover no-repeat, #120d08; border: 1px solid #6a5236; border-radius: 14px; }
.ap .dp-tk.rage { animation: dpshake .45s ease-out; } @keyframes dpshake { 20% { transform: translateX(-7px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(2px); } }
.ap .dp-th { flex: none; display: flex; align-items: center; gap: 8px; } .ap .dp-th > b { font-size: 15px; color: #e0bd78; letter-spacing: .05em; } .ap .dp-th > span { margin-left: auto; font-size: 12px; color: var(--mute); }
.ap .dp-dots { display: flex; gap: 4px; } .ap .dp-dots b { width: 9px; height: 9px; border-radius: 2px; border: 1px solid #8a6a3a; background: #2a1f14; } .ap .dp-dots b.ok { background: #e0bd78; } .ap .dp-dots b.no { background: #6a6a6a; } .ap .dp-dots b.bad { background: #c0392b; border-color: #ff7a60; }
.ap .dp-fr { flex: none; display: flex; align-items: flex-start; justify-content: space-between; padding: 0 6px; }
.ap .dp-fx { position: relative; display: flex; flex-direction: column; align-items: center; gap: 3px; width: 124px; } .ap .dp-fx small { font-size: 12.5px; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #f3e3c0; }
.ap .dp-ff { width: var(--dpf); height: var(--dpf); border-radius: 10px; object-fit: cover; object-position: top; display: block; box-sizing: border-box; }
/* 얼굴 칸 둘레에 옥문 틀이 30% 씩 나온다 (틀 그림의 빈 칸 62.5% · 사로잡기 장면 appstyle .cere.capt .jail 과 같은 셈) */
.ap .dp-tk { --dpf: clamp(44px, 9dvh, 78px); } .ap .dp-tk.deep { --dpf: clamp(40px, 7.5dvh, 62px); }
.ap .dp-cell { position: relative; width: var(--dpf); height: var(--dpf); margin: calc(var(--dpf) * .26) 0 calc(var(--dpf) * .2); }
.ap .dp-cell .dp-ff { border-radius: 2px; box-shadow: 0 6px 14px #000c; }
.ap .dp-bars { position: absolute; inset: 0; z-index: 2; overflow: hidden; pointer-events: none; }
.ap .dp-bars b { position: absolute; inset: 0; background: url(__ART__fx/jail-bars.png) center / 100% 100% no-repeat; filter: drop-shadow(2px 3px 3px #000c); }
.ap .dp-jail { position: absolute; left: -30%; top: -30%; width: 160%; height: 160%; z-index: 3; pointer-events: none; background: url(__ART__fx/jail-frame.png) center / 100% 100% no-repeat; filter: drop-shadow(0 6px 12px #000d); }
.ap .dp-gold { position: absolute; inset: -8px; z-index: 4; pointer-events: none; border: 10px solid transparent; border-image: url(__ART__ui/frame-portrait.png) 60 / 10px stretch; opacity: 0; filter: drop-shadow(0 4px 8px #000c); }
.ap .dp-gold.on { opacity: 1; }
.ap .dp-fx small.dp-st3 { font-size: 11px; color: #cbbf9f; } .ap .dp-fx small.dp-st3 b, .ap .dp-ap small b { color: #ffe0a0; }
.ap .dp-vs { align-self: center; font-size: 18px; color: #8a6a3a; }
/* 넘어와도 옥에 그대로 있다 · 창살 너머에서 고개를 숙인다 (풀려나는 것은 다음 계절 등용 장면) */
.ap .dp-tk.won .dp-fx.jail .dp-ff { animation: dpbow .6s .6s ease-out both; } @keyframes dpbow { to { transform: translateY(5px); filter: brightness(1.15); } }
.ap .dp-talk { flex: 0 1 auto; min-height: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; gap: clamp(3px, .7dvh, 6px); }
.ap .dp-talk > * { flex: none; }
.ap .dp-say { display: flex; align-items: center; gap: 10px; padding: clamp(4px, .8dvh, 7px) 10px clamp(4px, .8dvh, 7px) 7px; border-radius: 10px; background: #1c150ee6; border: 1px solid #4a3826; animation: dpin .3s ease-out both; }
.ap .dp-say.pre { border-style: dashed; border-color: #e0bd78; background: #2a1f14e6; } .ap .dp-say.lord .dp-line { color: #d9c69a; font-size: 13px; }
.ap .dp-say.r-big { border-color: #e0bd78; } .ap .dp-say.hire { border-color: #f2c94c; background: #3a2a10e6; animation-delay: 1.5s; } .ap .dp-say.hire .dp-sf { border-color: #f2c94c; } .ap .dp-say.r-rage { border-color: #c0392b; background: #2a0f0ae6; }
@keyframes dpin { from { opacity: 0; transform: translateY(6px); } }
.ap .dp-old { flex: none; display: flex; gap: 5px; min-width: 0; opacity: .66; }
.ap .dp-oh { flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 4px; height: 24px; padding: 0 7px 0 2px; border-radius: 12px; background: #1c150ecc; border: 1px solid #3a2c1e; box-sizing: border-box; }
.ap .dp-oh > i { flex: 1; min-width: 0; font-style: normal; font-size: 12px; color: #d9c69a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .dp-oh.r-big, .ap .dp-oh.r-sway { border-color: #8a6a3a; } .ap .dp-oh.r-rage { border-color: #a03a2a; }
.ap .dp-of { flex: none; width: 20px; height: 20px; border-radius: 50%; object-fit: cover; object-position: top; border: 1px solid #c9a45a; box-sizing: border-box; }
.ap .dp-say.now { box-shadow: 0 0 0 1px #e0bd7866, 0 0 12px #e0bd7833; }
.ap .dp-who2 { flex: none; width: 50px; display: flex; flex-direction: column; align-items: center; gap: 2px; } .ap .dp-who2 small { max-width: 52px; font-size: 10.5px; line-height: 1.15; color: #e8cf94; text-align: center; word-break: keep-all; }
.ap .dp-sf { width: clamp(30px, 5dvh, 40px); height: clamp(30px, 5dvh, 40px); border-radius: 50%; object-fit: cover; object-position: top; box-sizing: border-box; border: 2px solid #c9a45a; }
.ap .dp-line { flex: 1; min-width: 0; font-size: clamp(12px, 1.85dvh, 14px); line-height: 1.35; color: #f3e3c0; word-break: keep-all; overflow-wrap: anywhere; }
.ap .dp-tw { position: relative; flex: 1 1 0; min-height: clamp(96px, 19dvh, 190px); display: flex; flex-direction: column; gap: 4px; padding: clamp(4px, .8dvh, 7px) 10px; border-radius: 10px; background: #1c150ee6; border: 1px solid #5a4630; }
.ap .dp-tw .dp-wh small.dn { color: #8fd08f; } .ap .dp-tw .dp-wh small.upn { color: #ff8a70; }
.ap .dp-bar.big { height: 14px; overflow: visible; }
/* 옥문 — 마음의 벽 (fx/woo-gate-0 멀쩡 · 1 금 감 · 2 부서짐 · 같은 틀) · 그림 칸이 작아 흔들림·조각은 transform 으로 짧게 (폰 그래픽 한도) */
.ap .dp-gate { position: relative; flex: 1 1 0; min-height: 24px; width: 100%; max-width: 420px; margin: 0 auto; }
.ap .dp-gate img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
.ap .dp-gate .g1 { opacity: var(--crack, 0); transition: opacity .5s ease; }
.ap .dp-gate .g2 { opacity: 0; }
.ap .dp-gate.broke .g0, .ap .dp-gate.broke .g1 { opacity: 0; }
.ap .dp-gate.broke .g2 { opacity: 1; animation: dpgbreak .5s cubic-bezier(.2, 1.6, .4, 1) both; }
@keyframes dpgbreak { 0% { transform: scale(1.12); } 40% { transform: scale(.94) translateY(3px); } 100% { transform: none; } }
.ap .dp-gate.hita { animation: dpghita .38s ease-out; } .ap .dp-gate.hitb { animation: dpghitb .38s ease-out; }
@keyframes dpghita { 0% { transform: scale(1.04); } 25% { transform: translateX(-5px) rotate(-.8deg); } 50% { transform: translateX(4px) rotate(.6deg); } 75% { transform: translateX(-2px); } 100% { transform: none; } }
@keyframes dpghitb { 0% { transform: scale(1.04); } 25% { transform: translateX(5px) rotate(.8deg); } 50% { transform: translateX(-4px) rotate(-.6deg); } 75% { transform: translateX(2px); } 100% { transform: none; } }
/* 노여움 — 쇠띠가 달아오른다: 붉은 빛이 문 위에서 숨쉬듯 (흐리게 겹친 판 · filter 없이) */
.ap .dp-gate.rage::after { content: ''; position: absolute; inset: 6% 8%; border-radius: 8px; background: radial-gradient(closest-side, #ff4a1a55, #ff2a0a22 60%, #ff2a0a00); mix-blend-mode: screen; animation: dpgrage 1s ease-in-out infinite alternate; pointer-events: none; }
@keyframes dpgrage { from { opacity: .35; } to { opacity: 1; } }
.ap .dp-sp { position: absolute; left: 50%; top: 55%; width: 9px; height: 4px; margin: -2px 0 0 -4px; border-radius: 1px; background: #8a6440; box-shadow: 0 0 0 1px #2a1a0c; animation: dpspl .7s var(--d) cubic-bezier(.2, .7, .4, 1) both; pointer-events: none; z-index: 2; }
.ap .dp-sp.dust { width: 12px; height: 12px; border-radius: 50%; background: #b8a07a66; box-shadow: none; }
@keyframes dpspl { from { transform: translate(0, 0) rotate(0); opacity: 1; } to { transform: translate(var(--x), var(--y)) rotate(var(--r)); opacity: 0; } }
.ap .dp-bar.thin { height: 5px; margin-top: 2px; }
@media (prefers-reduced-motion: reduce) { .ap .dp-gate, .ap .dp-gate .g2, .ap .dp-gate::after, .ap .dp-sp { animation: none !important; } .ap .dp-sp { display: none; } }
.ap .dp-bar.big > i { border-radius: 6px; }
.ap .dp-tw.up .dp-bar > i { background: repeating-linear-gradient(90deg, #c0392b 0 10px, #8a2a1e 10px 12px); animation: dpthick .5s ease-out; } @keyframes dpthick { from { transform: scaleY(1.8); } }
.ap .dp-bar.gone > i { animation: dpgone .4s .2s both; } @keyframes dpgone { to { opacity: 0; } }
.ap .dp-pc { position: absolute; top: 2px; width: 8px; height: 8px; margin-left: -4px; background: #8a6a4a; border: 1px solid #c9a45a; animation: dpfly .8s var(--d) ease-out both; pointer-events: none; }
@keyframes dpfly { from { transform: translate(0, 0) rotate(0); opacity: 1; } to { transform: translate(var(--x), var(--y)) rotate(var(--r)); opacity: 0; } }
.ap .dp-stamp { display: inline-block; margin-bottom: 10px; padding: 4px 10px; border: 4px solid #c0392b; color: #e0402b; background: #2a0a06cc; font-style: normal; font-size: 30px; font-weight: 900; letter-spacing: .1em; transform: rotate(-12deg); animation: dpstamp .35s .25s cubic-bezier(.3, 1.6, .5, 1) both; pointer-events: none; }
@keyframes dpstamp { from { transform: rotate(-12deg) scale(2.6); opacity: 0; } }
.ap .dp-first { grid-column: 1 / -1; margin: 0; font-size: 13px; line-height: 1.35; color: #dfc99e; text-align: center; }
.ap .dp-apps { flex: none; display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: auto; align-content: start; gap: clamp(4px, .8dvh, 6px); }
.ap .dp-ap { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; padding: clamp(3px, .7dvh, 6px) 4px; line-height: 1.2; border-radius: 10px; border: 1px solid #6a5236; background: #241a10ee; color: #f3e3c0; cursor: var(--cur-ptr, pointer); min-width: 0; }
.ap .dp-ap b { font-size: clamp(12.5px, 1.9dvh, 15px); } .ap .dp-ap .dp-p { font-size: clamp(12.5px, 1.9dvh, 15px); font-weight: 800; color: #f3d38a; } .ap .dp-ap small { display: flex; align-items: center; gap: 4px; font-size: 11px; color: var(--mute); }
.ap .dp-ap.on { border-color: #e0bd78; box-shadow: 0 0 0 2px #e0bd78, 0 0 12px #e0bd7866; background: #3a2a16; }
.ap .dp-ap.gold { grid-column: 1 / -1; border-color: #f2c94c; background: #3a2a10ee; } .ap .dp-ap.gold b { color: #ffe08a; }
.ap .dp-ap[aria-disabled="true"] { opacity: .4; cursor: var(--cur-def, default); }
.ap .dp-end { flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; padding: 6px; } .ap .dp-end > b { font-size: 17px; color: #f3e3c0; } .ap .dp-end small { font-size: 12.5px; color: #d9c69a; word-break: keep-all; }
.ap .dp-end.bad > b { color: #ff8a70; } .ap .dp-end.hand > b { color: #ffe08a; }
.ap .dp-end.won .dp-big { font-size: 19px; line-height: 1.35; color: #ffe08a; text-shadow: 0 2px 8px #000; word-break: keep-all; animation: dpbig .6s 2.1s cubic-bezier(.3, 1.5, .5, 1) both; } .ap .dp-end.won small { animation: dpin .4s 2.7s both; }
@keyframes dpbig { from { opacity: 0; transform: scale(.6); } }
.ap .dp-go { flex: none; margin: 0 -12px; padding: clamp(6px, 1.2dvh, 10px) 12px calc(clamp(6px, 1.2dvh, 10px) + env(safe-area-inset-bottom)); display: flex; gap: 8px; background: #120d08f2; border-top: 1px solid #6a5236; }
.ap .dp-go .btn { flex: 1; min-height: clamp(40px, 6dvh, 48px); font-size: clamp(14px, 2dvh, 16px); } .ap .dp-go .btn.ghost { flex: 0 0 34%; }
.ap .dpov.talk { padding: 0; align-items: stretch; } @media (min-height: 780px) { .ap .dpov.talk { align-items: center; padding: 10px; } }
/* 12-01 가로 낮은 화면(형은 폰을 가로로 든다): 세로 한 줄로 쌓으면 「말할 거리를 고르세요」·「맡긴다」가 화면 아래로 잘렸다 →
   두 칸 — 왼쪽은 얼굴과 마음의 벽, 오른쪽은 주고받은 말과 말할 거리 · 단추 띠는 아래 붙박이로 두 칸에 걸쳐 */
@media (orientation: landscape) and (max-height: 560px) {
  .ap .dp-tk { max-width: min(880px, 100%); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); grid-template-rows: auto auto minmax(0, 1fr) auto auto;
    grid-template-areas: 'th th' 'fr talk' 'tw talk' 'tw apps' 'go go'; column-gap: 12px; row-gap: 6px; --dpf: clamp(40px, 11dvh, 56px); }
  .ap .dp-tk.deep { --dpf: clamp(38px, 10dvh, 50px); }
  .ap .dp-th { grid-area: th; } .ap .dp-fr { grid-area: fr; } .ap .dp-tw { grid-area: tw; min-height: 0; } .ap .dp-talk { grid-area: talk; align-self: end; max-height: 100%; }
  .ap .dp-tk > :is(.dp-apps, .dp-end) { grid-area: apps; } .ap .dp-go { grid-area: go; }
}
/* 가장 낮은 폰: 안내 한 줄을 머리줄 가운데로 올린다 (단추 위에 두면 첫 말풍선 윗줄이 잘렸다 · 12-27) */
@media (orientation: landscape) and (max-height: 380px) { .ap .dp-first { position: absolute; top: clamp(6px, 1.2dvh, 10px); left: 50%; width: max-content; max-width: 62%; transform: translateX(-50%); } }
`
