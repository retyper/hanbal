import { titleAsset } from './title-film.ts'
/**
 * 칠십팔국 — 판의 앞과 끝 (형 2026-10-19: "게임 시작과 자동저장과 종료도 시스테믹하게 잘 만들어야 할텐디.
 * 특히 시작할때는 이 게임 드디어 시작하는구나! 하는 기대감이 들게 … 처음하는사람한테는 오 이런게임이라니 하는 이해과 기대")
 *
 *   첫 화면 — 그림 한 장 · 이어 하기(어느 나라 · 몇 해 · 도읍 몇) · 새 판
 *   판 고르기 — 지도 한 조각을 얹은 큰 카드 넷
 *   나라 고르기 → 자세히 (군장 얼굴 · 사료 · 강약) → "이 나라로 시작"
 *   서막 세 장 — 시대 · 우리 나라 · 할 일. 그다음 한지가 걷히며 지도가 열린다 (app.ts 의 opening)
 *   끝 — 연대기: 이 판의 큰일과 숫자 · 같은 나라로 다시 · 새 판 · 지도 둘러보기
 *
 * 글을 만들기만 한다 — 상태는 app.ts 가 쥐고, 누름은 data-act 로 app.ts 가 받는다.
 */
import { titleOf } from '../../realm/title.ts'
import type { NationInfo } from '../../realm/data/nations.ts'
import { badgeRank, lockWhy } from './unlock.ts'
import { CHAPTERS, chapterOfRegion, chapterTag, type Chapter } from '../../realm/data/campaign.ts'
import { introLine, introOf, openingHint, type CampaignIntro } from '../../realm/data/campaign-intros.ts'
import { rn } from '../../i18n/roman.ts'
import { DEMO, demoLocked } from '../../realm/edition.ts'
import { placeOf } from '../../realm/data/regions/index.ts'
import { seasonOf, shownYear } from '../../realm/calendar.ts'
import { lazyTable, t, t as tr, tk } from '../../i18n/index.ts'
import { lang } from '../../i18n/lang.ts'
import { UNIT_NAME as UNIT_NAME_KO, battleName, dateLabel, josa, seasonLabel } from '../../realm/data/prose.ts'
import { nameTable, tnFrom } from '../../i18n/names.ts'
import type { Realm, RegionId, ReportLine } from '../../realm/types.ts'
import { P } from '../../tune/params.ts'
import { suzerainOpen } from '../../realm/suzerain.ts'
import { ironOf, riteOf } from '../../realm/paths.ts'
import { winFxHtml } from './winfx.ts'
import { levelName as levelNameKo, clampTier } from '../../realm/tier.ts'
import { tc } from '../../i18n/content.ts'

const levelName = (n: number): string => tc(`lvl.name.${clampTier(n)}`, levelNameKo(n))
import { KYEOL_INFO, customDef, kyeolOf, nativeCustoms, type CustomId, type CustomTier } from '../../realm/data/customs.ts'
import { KYEOL_MIX, NATION_MIX, mixOf } from '../../realm/data/armymix.ts'
import { CUSTOM_ICON, UNIT_ICON } from '../../realm/data/art.ts'
import { nationKit } from './kitcolor.ts'
import { riseGraphHtml } from './risegraph.ts'

/** 층의 이름 (CUSTOMS §8-1) — 결에 속한 모두 · 그 나라 이야기 · 그 나라 땅 */
const UNIT_NAME = nameTable('unit', UNIT_NAME_KO)
/** 난이도 동그라미 빛 — 촌장의 흙빛에서 천손의 붉은 금빛으로 (난이도 단추 · 이름 옆 이긴 표가 같은 빛·같은 숫자) */
export const TIER_TINT: readonly string[] = ['#a98a5c', '#c2a064', '#d9b56a', '#e8c55e', '#f0b04a', '#f08a3e', '#ff5a4a']
const tierLabel = (tier: CustomTier): string => t(tier === 'kyeol' ? 'fr.tierKyeol' : tier === 'nation' ? 'fr.tierNation' : 'fr.tierLand')

/**
 * 나라의 개성 카드 (CUSTOMS.md §7 · §8-1 층 셋) — 결의 사서 한 문장(동사로) · 걸린 풍습마다 무엇이 되나(+)와 무엇을 내주나(−),
 * 층(결 풍습 · 나라 고리 · 땅이 준 한 수)과 확신 표기(문헌 · 고고학 · 전승 · 땅) · 군대의 결(armymix — 병종 비).
 * 사서 한 줄은 누르면 뜬다(data-tip). 나라 고르기 · 서막 둘째 장 · 나라 판이 이 하나를 함께 쓴다. ids 를 주지 않으면 제 것(nativeCustoms)
 */
export function customsHtml(k: Pick<FrontKit, 'esc'> & Partial<Pick<FrontKit, 'icon'>>, nation: string, ids?: readonly CustomId[]): string {
  const kyeol = kyeolOf(nation)
  const ky = KYEOL_INFO[kyeol]
  const list = [...(ids ?? nativeCustoms(nation))].filter((id) => customDef(id).live)
  // 결 풍습 → 나라 고리 → 땅 한 수 차례로
  const order: Readonly<Record<CustomTier, number>> = { kyeol: 0, nation: 1, land: 2 }
  list.sort((a, b) => order[customDef(a).tier] - order[customDef(b).tier])
  const mix = mixOf(nation, (id) => list.includes(id))
  const army = kyeol === 'other' ? '' : tk(`kyarmy.${kyeol}`)
  if (ky.name === '' && list.length === 0 && army === '') return ''
  let h = `<div class="kyeol">${ky.name !== '' ? `<p class="kl"><b>${k.esc(ky.name)}</b> ${k.esc(ky.line)}</p>` : ''}`
  // 풍습은 그림과 이름만 — 무엇이 되고 무엇을 내주는지는 누르면 뜬다 (형 11-04: "국가 설정 설명 텍스트 너무 많음 · 덩이쇠 뱃길 설명도 터치할 때 튀어나오게")
  if (list.length > 0) {
    h += '<div class="custs">'
    for (const id of list) {
      const c = customDef(id)
      const tip = c.verb !== '' ? `${c.source}: ${c.verb}` : c.source
      const ic = CUSTOM_ICON[id] !== undefined && k.icon !== undefined ? k.icon(CUSTOM_ICON[id]!, 'cuic') : ''
      const peek = `<small>${tierLabel(c.tier)} · ${c.sure}</small><b>${k.esc(c.name)}</b><span class="pd">+ ${k.esc(c.does)}</span><span class="pc">− ${k.esc(c.cost)}</span>${tip !== '' ? `<span class="pp">${k.esc(tip)}</span>` : ''}`
      h += `<div class="cust t-${c.tier}" data-peek>${ic}<b>${k.esc(c.name)}</b><span class="peek">${peek}</span></div>`
    }
    h += '</div>'
  }
  // 군대의 결 — 무엇을 많이 뽑나 (남의 나라도 이 비로 뽑는다) · 병종은 그림으로, 풀이는 누르면
  const own = NATION_MIX[nation]
  const src = tc(`army.${own !== undefined ? nation : kyeol}.source`, own?.source ?? KYEOL_MIX[kyeol].source)
  const shares = mix.filter(([, w]) => w > 0).map(([u, w]) => `<i>${k.icon !== undefined ? k.icon(UNIT_ICON[u], 'cmi') : ''}${k.esc(UNIT_NAME[u])} ${Math.round(w * 100)}%</i>`).join('')
  const armyTip = [army, t('fr.armyTip'), src].filter((s) => s !== '').join(' · ')
  if (shares !== '') h += `<div class="carmy" data-tip="${k.esc(armyTip)}"><b>${t('fr.army')}</b><span class="cmix">${shares}</span></div>`
  return h + '</div>'
}

/** app.ts 가 넘기는 그림 손 */
export interface FrontKit {
  readonly art: string
  readonly esc: (s: string) => string
  readonly icon: (name: string, cls?: string) => string
  readonly emblem: (nation: string, cls?: string) => string
  /** 나라의 군장 얼굴 (명치판) */
  readonly face: (nation: string, cls?: string, ruler?: string) => string
  /** 그 판에서 그 나라의 군주 id (판마다 다르다 — 2장 고구려는 주몽) */
  readonly boardRuler?: (region: RegionId, nation: string) => string | undefined
  readonly nations: (region: RegionId) => readonly NationInfo[]
  /** 장수 명치판 그림의 주소 — 없으면 null (끝 화면의 콜라주) */
  readonly bust?: (hero: string) => string | null
  /** 나라 군주의 초상(bust/…jpg) — 나라 정하기 화면에 크게 세운다 */
  readonly rulerBust?: (nation: string, ruler?: string) => string | null
  /** 그 나라로 시작하는 도읍 자리 [경도, 위도] 와 이 판의 모든 도읍 */
  /** 나라 카드의 지름길 — 가장 가까운 철광·포구·소도까지 걸음 (realm/reach.ts · 가8) · 장 판·한 나라 판은 null */
  readonly reach?: (region: RegionId, nation: string) => { readonly iron: number | null; readonly port: number | null; readonly sodo: number | null } | null
  readonly seats?: (region: RegionId, nation: string) => { readonly mine: readonly [number, number] | undefined; readonly all: ReadonlyArray<readonly [number, number]> }
  /** 그 나라로 이긴 가장 높은 난세 단계 — 휘장 (unlock.nationWon). 없으면 0 */
  readonly won?: (region: RegionId, nation: string) => number
}

/** 지난 계절들의 보고 — 판 기록에서 (realm-main) */
export type History = ReadonlyArray<{ readonly s: number; readonly lines: readonly ReportLine[]
  /** 그 계절 넘긴 뒤 우리 살림 · 모든 나라 [고을, 집, 군사] (흥망 그래프 · 옛 기록엔 all 이 없다) */
  readonly me?: { readonly nodes: number; readonly hh: number; readonly men: number; readonly grain?: number; readonly iron?: number }
  readonly all?: Readonly<Record<string, readonly number[]>> }>

/**
 * 판 — 해 보고 싶은 이야기 묶음 (형 2026-10-22: "지도가 작냐 크냐가 중요한게 아님 … 게임 패키지처럼 정말 이거 해보고싶다라는 마음이 들게
 * 각각 이미지랑 제목 제대로"). 제목 · 때와 곳 · 한 줄 이야기 · 무엇을 하나 · 그림(keyart — 제미나이). 나라 수·길이는 아래 작은 표로.
 */
export const BOARDS: ReadonlyArray<{ id: RegionId; name: string; era: string; hook: string; play: string; art: string; length: string; badge?: string }> = [
  {
    id: 'tutorial',
    get name() { return t('board.tutorial.name') },
    get era() { return t('board.tutorial.era') },
    art: 'keyart/tutorial.jpg',
    get length() { return t('board.tutorial.length') },
    get badge() { return t('board.tutorial.badge') },
    get hook() { return t('board.tutorial.hook') },
    get play() { return t('board.tutorial.play') },
  },
  {
    id: 'byeonhan-mini',
    get name() { return t('board.byeonhan-mini.name') },
    get era() { return t('board.byeonhan-mini.era') },
    art: 'keyart/byeonhan.jpg',
    get length() { return t('board.byeonhan-mini.length') },
    get hook() { return t('board.byeonhan-mini.hook') },
    get play() { return t('board.byeonhan-mini.play', { n: P.realm.miniRivals }) },
  },
  {
    id: 'yeongnam',
    get name() { return t('board.yeongnam.name') },
    get era() { return t('board.yeongnam.era') },
    art: 'keyart/yeongnam.jpg',
    get length() { return t('board.yeongnam.length') },
    get hook() { return t('board.yeongnam.hook') },
    get play() { return t('board.yeongnam.play', { n: P.realm.yeongnamRivals }) },
  },
  {
    id: 'south',
    get name() { return t('board.south.name') },
    get era() { return t('board.south.era') },
    art: 'keyart/south.jpg',
    get length() { return t('board.south.length') },
    get hook() { return t('board.south.hook') },
    get play() { return t('board.south.play', { n: P.realm.southRivals }) },
  },
  {
    id: 'world',
    get name() { return t('board.world.name') },
    get era() { return t('board.world.era') },
    art: 'keyart/world.jpg',
    get length() { return t('board.world.length') },
    get hook() { return t('board.world.hook') },
    get play() { return t('board.world.play', { n: P.realm.worldRivals }) },
  },
]

/** 판에 나오는 나라 수 — 우리까지 (자유 판 카드 우하단 · 형 11-04: "전체 국가 수 표시해줘. 1:1은 2겠지") */
export function boardNations(region: RegionId): number {
  const R = P.realm
  return region === 'tutorial' ? 2 : region === 'yeongnam' ? R.yeongnamRivals + 1 : region === 'south' ? R.southRivals + 1 : region === 'world' ? R.worldRivals + 1 : R.miniRivals + 1
}

/** 이기려면 쥘 도읍 수 (season.ts checkOutcome 과 같은 값) */
export function winNeed(region: RegionId): number {
  if (region === 'tutorial') return 2 // 배우는 판 — 미추홀 도읍 하나 (제 도읍 포함 둘)
  // 판에 있는 나라 수(타국 + 우리)보다 많이는 못 쥔다 (season.checkOutcome 과 같다)
  const R = P.realm
  return region === 'yeongnam' ? Math.min(R.winCapitalsYeongnam, R.yeongnamRivals + 1) : region === 'south' ? Math.min(R.winCapitalsSouth, R.southRivals + 1) : region === 'world' ? Math.min(R.winCapitalsWorld, R.worldRivals + 1) : Math.min(R.winCapitals, R.miniRivals + 1)
}

const capsHeld = (r: Realm, f: string): number => Object.values(r.factions).filter((x) => r.nodes[x.capital]?.owner === f).length

// ───────── 첫 화면

/** 선반에 남은 다른 판 하나 (realm-main 의 shelve) — 첫 화면 「다른 판」 */
export interface SlotInfo {
  readonly seed: number
  readonly nation: string
  readonly name: string
  readonly region: RegionId
  readonly season: number
  readonly clock?: 'month'
  /** 마지막으로 둔 때 (ISO) */
  readonly at: string
}

/** 판 이름 — 캠페인의 장이면 「n장 이름」 */
export function boardLabel(region: RegionId): string {
  const ch = chapterOfRegion(region)
  return ch !== undefined ? `${chapterTag(ch.n)} ${ch.name}` : BOARDS.find((b) => b.id === region)?.name ?? ''
}

/**
 * 끝나지 않은 판들 — 「불러오기」 창 맨 위에 최근 것부터. ✕ 는 두 번 눌러야 지운다 (armed = 한 번 누른 판).
 * 첫 화면에 늘어놓았더니 판이 쌓이면 단추가 화면 밖으로 밀려났다 (형 10-28) — 문명·토탈 워처럼 첫 화면엔 「이어 하기」 하나, 나머지는 불러오기 안에
 */
export function slotsHtml(k: FrontKit, slots: readonly SlotInfo[], armed: number | null): string {
  if (slots.length === 0) return ''
  let h = `<div class="slots"><small class="slh">${t('title.unfinished')}</small>`
  for (const x of [...slots].sort((a, b) => (a.at < b.at ? 1 : -1))) {
    h += `<div class="slot"><button class="slotgo" data-act="slot-go" data-v="${x.seed}">${k.emblem(x.nation, 'cem')}<span><b>${k.esc(x.name)}</b><small>${k.esc(boardLabel(x.region))} · ${k.esc(seasonLabel(x))} · ${k.esc(agoText(x.at))}</small></span></button>`
      + `<button class="slotx${armed === x.seed ? ' armed' : ''}" data-act="slot-drop" data-v="${x.seed}" aria-label="${t('title.dropSlot')}">${armed === x.seed ? t('title.dropConfirm') : '✕'}</button></div>`
  }
  return h + `</div>`
}

export function titleHtml(k: FrontKit, r: Realm | null, savedAt: string | null, links = '', firstTime = false, more = '', hook = ''): string {
  // 로비 — 산마루에서 내려다본 일흔여덟 나라의 땅 · 로고는 청동 거울과 맥궁의 문장 + 붓글씨 (형: "게임 로고랑 파비콘, 로비 배경은 좀 제대로")
  let h = `<div class="front title nx"><div class="kv" style="background-image:url('${titleAsset(k.art+'title/', 'start-16x9.jpg')}')"></div>`
  // 로고는 차림표 칸 밖 — 그림 위 왼쪽 위에 크게 (11-30 다시 그림). 차림표 칸(.tv)은 들어올 때 움직여서(transform) 그 안에 두면 자리가 그 칸에 묶인다
  // 로고 밑엔 단추만 — 설명 글은 걷었다 (형 10-23: "로고 밑에 텍스트 설명 너무 많음. 다른 명작 게임들에서는 그런 거 없잖아")
  h += `<div class="logo nxl"><h1><img class="ltitle${lang() === 'en' ? ' en' : ''}" src="${k.art}logo/${lang() === 'en' ? 'title-en' : 'title'}.png" alt="${t('title.logoAlt')}"></h1></div><div class="tv">`
  h += `<div class="fbtns">`
  if (r !== null && (!r.outcome || (r.endless === true && r.outcome.kind === 'win'))) {
    const me = r.player
    const region = r.region ?? 'byeonhan-mini'
    const name = r.factions[me]?.name ?? ''
    h += `<button class="cont" data-act="continue">${k.face(me, 'cface', r.factions[me]?.ruler ?? undefined)}<span class="ct"><b>${k.emblem(me, 'cem')}${t('title.continue', { name: k.esc(name) })}</b>`
    h += `<span>${k.esc(seasonLabel(r))} · ${t('title.progress', { caps: capsHeld(r, me), need: winNeed(region) })}${r.known !== undefined ? ` · ${t('title.known', { n: (r.known[me]?.length ?? 0) - (r.meet?.wait.length ?? 0) + 1, total: Object.keys(r.factions).length })}` : ''}</span>`
    // 걸려 있는 일 한 줄 — 다음에 열 까닭 (loop B7)
    if (hook !== '') h += `<em class="chook">${k.esc(hook)}</em>`
    h += `${savedAt !== null ? `<small>${t('title.savedAgo', { ago: k.esc(agoText(savedAt)) })}</small>` : ''}</span></button>`
  }
  // 처음 켠 사람은 배우는 판으로 (형: "맨 위 첫번째 할 게임은 1:1수준으로 여러 기능 익혀가며 쉽게")
  if (firstTime) h += `<button class="btn pri big" data-act="fr-tutorial">${t('title.learnFirst')}</button><button class="btn big" data-act="fr-new">${t('title.new')}</button>${more}</div>`
  else h += `<button class="btn pri big" data-act="fr-new">${t('title.new')}</button>${more}</div>`
  return h + `${links}</div></div>`
}

function agoText(iso: string): string {
  const ms = Date.now() - Date.parse(iso)
  if (!Number.isFinite(ms) || ms < 0) return ''
  const m = Math.round(ms / 60000)
  return m < 1 ? t('ago.now') : m < 60 ? t('ago.min', { n: m }) : m < 60 * 24 ? t('ago.hour', { n: Math.round(m / 60) }) : t('ago.day', { n: Math.round(m / 1440) })
}

// ───────── 판 고르기

/**
 * 판 고르기 — 위에서부터 배우는 판 → 작은 판 → … 차례로 열린다 (unlock.ts). 잠긴 판은 자물쇠와 여는 길.
 * `unlocked` 가 없으면 다 열린 것으로 (시험)
 */
export function boardHtml(k: FrontKit, hasGame: boolean, unlocked?: ReadonlySet<RegionId>, tierWon?: (r: RegionId) => number, mode: 'campaign' | 'free' | null = null): string {
  // 튜토리얼을 마치고 1장을 아직 못 이긴 사람에게 권할 곳은 캠페인 1장 (형 12-22 · 전에는 1:1 판)
  const campFirst = unlocked !== undefined && unlocked.has('mahan') && (tierWon?.('mahan') ?? 0) === 0
  // 12-15 형 「시나리오 하나하나 무게감이 없고 캠페인 · 자유게임 2개 먼저 선택」 · 「고서를 여는 느낌 · 유물로 연출」 — 첫 화면은 큰 갈래 둘
  if (mode === null) {
    const chaps = CHAPTERS.filter((c) => c.region !== null), won = chaps.filter((c) => (tierWon?.(c.region!) ?? 0) > 0).length
    const frees = BOARDS.filter((b) => !CHAPTERS.some((c) => c.region === b.id)).length
    const A = `${k.art}ui/front/`
    const card = (v: 'campaign' | 'free', shut: string, open: string, name: string, desc: string, meta: string, badge: string) =>
      `<button class="bmode ${v}" data-act="fr-mode" data-v="${v}"><span class="bmart"><img class="shut" src="${A}${shut}" alt="" draggable="false"><img class="open" src="${A}${open}" alt="" draggable="false"></span>`
      + `<span class="bmtx">${badge ? `<i>${k.esc(badge)}</i>` : ''}<b>${name}</b><span>${desc}</span><small>${meta}</small></span></button>`
    return `<div class="front boards modes"><div class="fhead"><button class="btn ghost" data-act="fr-back">${t('boards.back')}</button><h2>${t('boards.title')}</h2></div><div class="bmodes">`
      + card('campaign', 'book-closed.webp', 'book-open.webp', t('fr.campaign'), t('boards.modeCampDesc'), t('boards.modeCampMeta', { n: chaps.length, w: won }), campFirst ? t('fr.upNext') : '')
      + card('free', 'relic-free.webp', 'relic-free-lit.webp', t('boards.freeTitle'), t('boards.modeFreeDesc'), t('boards.modeFreeMeta', { n: frees }), '')
      + `</div>${hasGame ? `<p class="fine">${t('boards.warn')}</p>` : ''}</div>`
  }
  let h = `<div class="front boards"><div class="fhead"><button class="btn ghost" data-act="fr-back">${t('boards.backModes')}</button><h2>${mode === 'campaign' ? t('fr.campaign') : t('boards.freeTitle')}</h2></div>`
  const names = Object.fromEntries(BOARDS.map((b) => [b.id, b.name])) as Partial<Record<RegionId, string>>
  // 캠페인 — 사료의 사건 하나가 한 장 (CAMPAIGN.md · 형: "문명처럼 … 특수한 승리조건"). 장은 배우는 차례로 열린다
  const c0 = h.length
  h += `<div class="bcards chaps">`
  const upcoming: string[] = []
  CHAPTERS.forEach((c, i) => {
    const prev = CHAPTERS[i - 1]
    const peek = `<span class="peek"><small>${chapterTag(c.n)} · ${k.esc(c.era)}</small><b>${k.esc(c.name)}</b><span class="ph">${k.esc(c.hook)}</span>`
      + `<span class="pp">${k.esc(c.hero)}: ${k.esc(c.goal)}</span></span>`
    if (c.region === null) {
      upcoming.push(`<button class="future-chapter" data-act="fr-locked" data-peek><small>${chapterTag(c.n)}</small> ${k.esc(c.name)}${peek}</button>`)
      return
    }
    const open = unlocked === undefined || unlocked.has(c.region)
    const why = demoLocked(c.region) ? t('fr.demoLocked') : prev ? t('fr.prevWin', { name: chapterTag(prev.n) }) : lockWhy(c.region, names)
    const wins = tierWon?.(c.region) ?? 0
    const seal = wins > 0 ? `<img class="cleared" src="${k.art}ui/badge/won-${badgeRank(wins)}.png" alt="${t('fr.cleared')}">` : ''
    h += `<button class="bcard chap${open ? '' : ' locked'}" style="--i:${i}" ${open ? `data-act="fr-board" data-v="${c.region}"` : 'data-act="fr-locked"'} data-peek>
      <span class="bth" style="background-image:url('${k.art}${c.art}')">${seal}</span>
      <span class="btitle"><small>${chapterTag(c.n)} · ${campFirst && c.region === 'mahan' ? t('fr.upNext') : k.esc(c.hero)}</small><b>${k.esc(c.name)}</b><span>${k.esc(c.era)}</span>${open ? '' : `<em>${k.esc(why)}</em>`}</span>${peek}</button>`
  })
  // 캠페인 칸과 자유 판 칸을 따로 모은다
  const camp = h.slice(c0) + '</div>' + (upcoming.length ? `<div class="future-chapters"><strong>${t('fr.building')}</strong>${upcoming.join('')}</div>` : '')
  h = h.slice(0, c0)
  const f0 = h.length
  h += `<div class="bcards">`
  let fi = 0
  for (const b of BOARDS) {
    if (CHAPTERS.some((c) => c.region === b.id)) continue // 장으로 올라간 판
    const open = unlocked === undefined || unlocked.has(b.id)
    // 카드는 그림 · 때 · 제목만 — 이야기와 작은 표는 펼침(길게 누르기 · 마우스 올리기 — tips.ts)으로
    const goal = b.id === 'tutorial' ? t('fr.goalTut') : t('fr.goalWin', { n: winNeed(b.id) })
    const lv = levelName(tierWon?.(b.id) ?? 1)
    const won = b.id !== 'tutorial' && (tierWon?.(b.id) ?? 0) > 0 ? `<i>${t('fr.wonWith', { lv, suf: lang() === 'ko' ? josa(lv, '으로', '로').slice(lv.length) : '' })}</i>` : ''
    const badge = b.badge
    const nn = boardNations(b.id)
    const peek = `<span class="peek"><small>${k.esc(b.era)}</small><b>${k.esc(b.name)}</b><span class="ph">${k.esc(b.hook)}</span><span class="pp">${k.esc(b.play)}</span>`
      + `<span class="pm"><i>${t('fr.nationsPm', { n: nn })}</i><i>${goal}</i><i>${t('fr.runLen', { len: b.length })}</i>${won}</span></span>`
    h += `<button class="bcard${open ? '' : ' locked'}" style="--i:${fi++}" data-act="${open ? 'fr-board' : 'fr-locked'}" data-v="${b.id}" data-peek>
      <span class="bth" style="background-image:url('${k.art}${b.art}')"></span>
      <span class="btitle"><small>${nn}${t('fr.nationUnit')}${nn === 2 ? t('fr.oneOnOne') : ''}${badge && open ? ` · ${k.esc(badge)}` : ''}</small><b>${k.esc(b.name)}</b><span>${k.esc(b.era)}</span>${open ? '' : `<em>${k.esc(demoLocked(b.id) ? t('fr.demoLocked') : lockWhy(b.id, names))}</em>`}</span>${peek}</button>`
  }
  const free = h.slice(f0) + '</div>'
  h = h.slice(0, f0)
  h += mode === 'campaign' ? camp : free
  h += `${hasGame ? `<p class="fine">${t('boards.warn')}</p>` : ''}</div>`
  return h
}

// ───────── 나라 고르기 · 자세히

/** 이 판에서 고를 수 있는 나라 · 캠페인의 장은 그 장의 나라 하나만 */
export const pickable = (k: FrontKit, region: RegionId): readonly NationInfo[] => {
  const only = chapterOfRegion(region)?.nation
  return k.nations(region).filter((n) => only === undefined || n.id === only)
}
/** 처음 서 있을 나라 · 어렵다고 적히지 않은 첫 나라 */
export const firstNation = (k: FrontKit, region: RegionId): string => { const all = pickable(k, region); return (all.find((n) => n.hard !== true) ?? all[0]!).id }
/** 옆 나라 · 끝에서 처음으로 돈다 */
export const sideNation = (k: FrontKit, region: RegionId, id: string, step: number): string => {
  const all = pickable(k, region)
  const i = all.findIndex((n) => n.id === id)
  return all[(i + step + all.length) % all.length]!.id
}

/** 지름길 칩 셋 — 그림표 + 「쥐고 시작」 또는 「n걸음」 (그 판에서 잰 값만) */
function reachHtml(k: FrontKit, region: RegionId, id: string): string {
  const rc = k.reach?.(region, id)
  if (rc === null || rc === undefined) return ''
  const chip = (ic: string, name: string, v: number | null): string => v === null ? ''
    : `<span class="rchip${v === 0 ? ' own' : ''}" title="${k.esc(name)}">${k.icon(ic, 'rci')}<b>${k.esc(name)}</b><em>${v === 0 ? t('fr.reachOwn') : t('fr.reachSteps', { n: v })}</em></span>`
  const h = chip('settle-iron-town', t('fr.reachIron'), rc.iron) + chip('settle-port-town', t('fr.reachPort'), rc.port) + chip('settle-sodo-village', t('fr.reachSodo'), rc.sodo)
  return h === '' ? '' : `<div class="reach">${h}</div>`
}

function barsHtml(n: NationInfo): string {
  let h = `<div class="bars">`
  for (const [key, label] of [['army', t('fr.barArmy')], ['grain', t('fr.barGrain')], ['militia', t('fr.barMilitia')], ['terrain', t('fr.barTerrain')]] as const) {
    const v = n.bars[key]
    h += `<span class="bar"><i>${label}</i>${'<b></b>'.repeat(v)}${'<s></s>'.repeat(5 - v)}</span>`
  }
  return h + `</div>`
}

/** 서 있는 초상 — 큰 초상(bust-hd)의 둘레를 부드럽게 흐린다. 바탕을 오려 낸 그림은 머리카락·어깨가 잘려 걷었다 (형 12-15 「애매하게 자를거면 차라리 전처럼 주변배경 흐리게 해」) */
export const cutImg = (small: string): string => `<img class="nocut" src="${small.replace('/bust/', '/bust-hd/')}" alt="">`
/** 자리 글의 「(설)」 꼬리 — 학설이라는 표시는 사료 줄(src)이 맡는다 (12-07 형: 화면에 「(설)」 같은 말) */
const placeText = (s: string): string => s.replace(/\s*\((설|theory)\)/g, '')

/**
 * 어디서 시작하나 (형 12-14 「각 나라마다 지도에서 어디쯤에 시작하는지도 보여주고」). 옛 지도에서 한반도 남쪽을 늘 담고,
 * 이 판의 도읍이 더 북쪽에 있으면 그만큼 넓힌다. 우리 도읍은 파란 깃발 자리, 다른 나라 도읍은 작은 점.
 */
function seatMapHtml(k: FrontKit, region: RegionId, id: string): string {
  const seats = k.seats?.(region, id)
  if (seats?.mine === undefined) return ''
  const O = OLD_PROJ
  const at = ([lon, lat]: readonly [number, number]): readonly [number, number] => [(lon - O.lon0) / (O.lon1 - O.lon0), ((O.lat1 - lat) / (O.lat1 - O.lat0)) * OLD_HW]
  const dots = [seats.mine, ...seats.all].map(at)
  const [x0, y0] = at([125.3, 38.7]), [x1, y1] = at([130.1, 34.0])
  const pad = 0.035
  const l = Math.min(x0, ...dots.map((p) => p[0] - pad)), r = Math.max(x1, ...dots.map((p) => p[0] + pad))
  const t0 = Math.min(y0, ...dots.map((p) => p[1] - pad)), b = Math.max(y1, ...dots.map((p) => p[1] + pad))
  const w = Math.min(Math.max(r - l, b - t0), OLD_HW)
  const left = Math.min(Math.max((l + r - w) / 2, 0), 1 - w), top = Math.min(Math.max((t0 + b - w) / 2, 0), OLD_HW - w)
  const pos = ([x, y]: readonly [number, number]): string => `left:${(((x - left) / w) * 100).toFixed(1)}%;top:${(((y - top) / w) * 100).toFixed(1)}%`
  const mine = dots[0]!
  return `<div class="dmap" role="img" aria-label="${t('fr.seatAria')}"><img src="${k.art}map/oldmap.jpg" alt="" style="width:${(100 / w).toFixed(1)}%;left:${((-left / w) * 100).toFixed(1)}%;top:${((-top / w) * 100).toFixed(1)}%">`
    + dots.slice(1).filter((p) => Math.hypot(p[0] - mine[0], p[1] - mine[1]) > 1e-4).map((p) => `<s style="${pos(p)}"></s>`).join('')
    + `<b style="${pos(mine)}"><i></i>${k.emblem(id, 'dmf')}</b></div>`
}

/** 옆 나라로 넘기는 화살 · 상자 없이 금빛 꺾쇠만 */
const turnBtn = (d: -1 | 1): string => `<button class="dturn ${d < 0 ? 'l' : 'r'}" data-act="fr-turn" data-d="${d}" aria-label="${t(d < 0 ? 'fr.prevNation' : 'fr.nextNation')}"><svg viewBox="0 0 40 80" aria-hidden="true"><path d="${d < 0 ? 'M30 8 10 40l20 32' : 'M10 8l20 32-20 32'}"/></svg></button>`

/**
 * 나라 정하기 (12-07 형 「ui 진짜 이게 최선이야?」): 판 그림을 깔고 군주를 크게 세운다 · 오른쪽에 시작하는 자리, 나라의 결, 난세 칭호 · 아래 붙박이 시작 단추.
 * 12-14 형: 나라 목록 화면을 없애고 여기로 바로 들어와 화살로 나라를 바꾼다. 시작 단추는 칭호를 골랐을 때만 빛난다.
 */
export function detailHtml(k: FrontKit, region: RegionId, id: string, setup: { difficulty: string; ready: boolean; next: string }): string {
  const all = pickable(k, region)
  const i = Math.max(0, all.findIndex((x) => x.id === id))
  const n = all[i]!
  const board = BOARDS.find((b) => b.id === region)
  const bust = k.rulerBust?.(n.id, k.boardRuler?.(region, n.id)) ?? null
  const won = (x: NationInfo): number => k.won?.(region, x.id) ?? 0
  const crests = all.filter((x) => won(x) > 0).length
  let h = `<div class="front detail stage" style="--board-art:url('${k.art}${board?.art ?? 'keyart/tutorial.jpg'}')">`
  h += `<div class="fhead"><button class="btn ghost" data-act="fr-stories">${t('fr.backStories')}</button>${crests > 0 && all.length > 1 ? `<span class="wonc">${t('fr.crests', { a: crests, b: all.length })}</span>` : ''}</div>`
  if (bust !== null) h += `<figure class="dfig" data-nation="${n.id}" aria-hidden="true">${cutImg(bust)}</figure>`
  if (all.length > 1) h += turnBtn(-1) + turnBtn(1)
  // 나라 깃 그림은 뺐다 — 이름 곁에 뜻 없이 떠 있었다 (형 12-24 「왼쪽에 있는 휘장은 왜 있는지 · 의미도 없음」)
  h += `<div class="dname"><div><b>${k.esc(n.name)}</b><span>${k.esc(placeText(n.place))}${all.length > 1 ? `<em>${i + 1} / ${all.length}</em>` : ''}</span></div>`
    // 형 12-16 「난세인지 난이도인지 휘장이랑 뭐 일관성이 없음」 — 이긴 표는 난이도 단추와 같은 동그라미(같은 숫자·같은 빛) + 칭호 이름
    + `${won(n) > 0 ? `<span class="wonb" style="--tc:${TIER_TINT[clampTier(won(n))]}"><i>${clampTier(won(n)) + 1}</i><small>${t('fr.turmoil', { lv: levelName(won(n)) })}</small></span>` : ''}</div>`
  h += `<div class="dpanel"><div class="dtop">${seatMapHtml(k, region, n.id)}<div class="dabout"><p class="blurb">${k.esc(n.blurb)}</p>${n.hard ? `<p class="hard">${t('fr.hardWarn')}</p>` : ''}${barsHtml(n)}${reachHtml(k, region, n.id)}</div><div class="dextras">${customsHtml(k, n.id)}</div></div>${setup.difficulty}<p class="src">${k.esc(n.source)}</p></div>`
  h += `<div class="dstart"><button class="btn pri big${setup.ready ? ' ready' : ''}" data-act="fr-start"${setup.ready ? '' : ` aria-disabled="true" data-why="${k.esc(setup.next)}"`}>${setup.next}</button></div></div>`
  return h
}

// ───────── 서막 — 시대 · 우리 나라 · 할 일

const ERA: Readonly<Record<RegionId, string>> = lazyTable('era', ['tutorial', 'mahan', 'seorabeol', 'gujibong', 'daemusin', 'jumong', 'byeonhan-mini', 'yeongnam', 'south', 'world'])

export const PROLOGUE_STEPS = 3

/**
 * 서막 첫 장의 옛 지도 — 게임 지도의 실제 지형 틀(assets_src/realm/map-frame · 반도와 만주가 실제 모양)을 한지 빛으로 깔고,
 * 온 땅에서 이 판의 땅으로 천천히 다가가 고리로 짚는다 (형 10-25: "스토리는 텍스트만주지말고 이미지도 … 고조선 옛지도를 보여주던지").
 * fx·fy 는 그 그림에서의 비율 자리, z 는 다가간 배율, name 은 고리 곁 이름
 */
const OLDMAP_NAME: Readonly<Record<RegionId, string>> = lazyTable('oldmap', ['tutorial', 'mahan', 'jumong', 'seorabeol', 'gujibong', 'daemusin', 'byeonhan-mini', 'yeongnam', 'south', 'world'])
/**
 * 옛 지도 그림의 틀 — 삼한과 북녘 판과 같은 경위도(world-geo.ts WORLD_PROJ · 같은 높이 자료로 그렸다). 경위도가 그림 위 비율로 곧장 간다
 * (형 10-25: "게임마다 정확한 위치대로 확대 · 원 쳐지고 강조") — 손으로 짚던 자리는 한강이 4% 어긋나 있었다
 */
const OLD_PROJ = { lon0: 119.0, lon1: 132.9, lat0: 32.8, lat1: 45.3 } as const
/** 그림의 세로 ÷ 가로 (1600×1559) */
const OLD_HW = 1559 / 1600
/** 고을 자리가 따로 없는 판의 땅 [서, 남, 동, 북] — 큰 판은 고을 자리보다 손으로 잡은 틀이 낫다 */
const OLD_BOX: Partial<Record<RegionId, readonly [number, number, number, number]>> = {
  'byeonhan-mini': [127.9, 34.8, 129.1, 35.5],
  yeongnam: [127.8, 34.8, 129.6, 36.6],
  south: [125.9, 34.3, 129.6, 38.1],
  world: [119.5, 33.0, 132.5, 45.0],
}
/** 이 판의 땅 [서, 남, 동, 북] — 고을 자리(경위도)가 있는 판은 고을들을 두른 틀 */
function regionBox(r: Realm, region: RegionId): readonly [number, number, number, number] {
  const fixed = OLD_BOX[region]
  if (fixed !== undefined) return fixed
  const ll = Object.keys(r.nodes).map((id) => placeOf(region, id)).filter((x): x is readonly [number, number] => x !== undefined)
  if (ll.length === 0) return OLD_BOX.world!
  return [Math.min(...ll.map((x) => x[0])), Math.min(...ll.map((x) => x[1])), Math.max(...ll.map((x) => x[0])), Math.max(...ll.map((x) => x[1]))]
}
/** 옛 지도 한 칸 — 상자는 16:10, 그림은 가로를 꽉 채운 1600×1559. 판의 땅 가운데로 다가가 땅을 두르는 고리를 친다 */
function oldMapHtml(k: FrontKit, r: Realm, region: RegionId): string {
  const [w, s, e, n] = regionBox(r, region)
  const P = OLD_PROJ
  const fx = ((w + e) / 2 - P.lon0) / (P.lon1 - P.lon0)
  const fy = (P.lat1 - (s + n) / 2) / (P.lat1 - P.lat0)
  // 땅의 너비·높이를 그림 가로 몫으로 — 고리는 그 대각선을 조금 넉넉히 두른다
  const dx = (e - w) / (P.lon1 - P.lon0)
  const dy = ((n - s) / (P.lat1 - P.lat0)) * OLD_HW
  const diag = Math.max(Math.hypot(dx, dy), 0.02)
  // 땅이 상자 가로의 4할쯤 되게 다가간다 — 그림이 뭉개지지 않게 넷까지, 판이 넓으면 다가가지 않는다
  // 2배까지만 — 4배로 당기면 1600px 그림의 400px 이 폰 화면 가득 늘어 뭉개졌다 (형 11-01: "기원후 2세기 나올 때 지도 이미지가 왜 이렇게 흐리냐")
  const z = Math.min(2, Math.max(1, 0.4 / (diag * 1.1)))
  // 고리 지름(상자 가로의 몫) — 상자 높이(0.625)를 넘지 않게
  const ring = Math.min(0.58, Math.max(0.12, diag * z * 1.1))
  // 그림이 상자를 늘 다 덮게 가운데를 그림 안쪽으로 당기고, 당긴 만큼 고리를 옮긴다 (넓은 판에서 그림 끝이 비어 보였다)
  const hx = 0.5 / z
  const hy = 0.3125 / (OLD_HW * z)
  const cx = Math.min(Math.max(fx, hx), 1 - hx)
  const cy = Math.min(Math.max(fy, hy), 1 - hy)
  const rl = 50 + (fx - cx) * z * 100
  const rt = 50 + ((fy - cy) * OLD_HW * z * 100) / 0.625
  // 상자 가운데에 (fx, fy) 가 오게 — 왼쪽 위 기준으로 키운 뒤 옮긴다 (상자 높이의 반 = 그림 높이의 32.08%)
  const at = (x: number, y: number, zz: number): string => `translate(${(50 - x * zz * 100).toFixed(2)}%, ${(32.08 - y * zz * 100).toFixed(2)}%) scale(${zz})`
  const key = `pmz-${region.replace(/[^a-z]/g, '')}`
  return `<style>@keyframes ${key}{0%,18%{transform:${at(0.5, 0.5, 1)}}100%{transform:${at(cx, cy, z)}}}</style>`
    + `<div class="pmap"><div class="pmw" style="animation-name:${key}"><img src="${k.art}map/oldmap.jpg" alt=""><b class="pold" style="left:40%;top:36%">${t('fr.oldJoseon')}</b></div>`
    + `<i class="pring" style="width:${(ring * 100).toFixed(1)}%;left:${rl.toFixed(1)}%;top:${rt.toFixed(1)}%"></i><b class="pmname">${k.esc(OLDMAP_NAME[region])}</b></div>`
}

/** 지난 판에서 따라온 장수 (계승 가신 — legacy.ts) */
function carriedHtml(k: FrontKit, r: Realm): string {
  const ids = r.retainers ?? []
  if (ids.length === 0) return ''
  const faces = ids.map((id) => { const src = k.bust?.(id) ?? null; return src !== null ? `<img src="${src}" alt="">` : '' }).join('')
  const names = ids.map((id) => r.heroes[id]?.name ?? '').filter((x) => x !== '')
  return `<p class="carried">${faces}<span>${t('fr.carried', { names: k.esc(names.join(' · ')) })}</span></p>`
}

/** 서막 한 장면 안의 말 차례 수 — 장면마다 두 사람이 한 마디씩, 마지막 장면은 그 뒤에 지령 한 번 더 */
export const prologueBeats = (step: number): number => (step >= PROLOGUE_STEPS - 1 ? 3 : 2)

/** 서막과 옥중 담판에서 같은 인물 배치와 이름패를 쓴다. */
export function storyFigureHtml(side: 'l' | 'r', active: boolean, portrait: string): string {
  return `<figure class="sfig ${side}${active ? ' on' : ''}" aria-hidden="true">${portrait}</figure>`
}

export function storySpeechHtml(side: 'l' | 'r', name: string, line: string): string {
  return `<div class="sbox ${side}"><b class="sname">${name}</b><p>${line}</p><i class="snext" aria-hidden="true"></i></div>`
}

export const storySkipHtml = (action: 'pl-skip' | 'dp-parley-skip'): string =>
  `<button class="sskip" data-act="${action}">${lang() === 'ko' ? '건너뛰기' : 'Skip'}</button>`

/** 장의 서막 = 대화 (형 12-07 「이게 대화하는 느낌이라고 생각해?? 너무 심각하게 ai슬롭」 · 「임진록2 도 이거보단 낫겠다」).
 *  한 번에 한 사람만 말한다: 말하는 사람은 크게 밝게 · 듣는 사람은 어둡게 · 아래 이름패와 말 · 화면 어디를 눌러도 다음 말. */
function campaignPrologue(k: FrontKit, r: Realm, ch: Chapter, intro: CampaignIntro, step: number, beat: number): string {
  const korean = lang() === 'ko'
  const order = beat >= 2
  const who = order ? -1 : Math.min(beat, 1)
  const words = intro.scenes[Math.min(step, PROLOGUE_STEPS - 1)]!
  const figs = intro.cast.map((id, i) => {
    const hero = r.heroes[id]
    const small = k.bust?.(id) ?? null
    const img = small !== null ? cutImg(small) : k.face(hero?.faction ?? r.player, 'story-face')
    return storyFigureHtml(i === 0 ? 'l' : 'r', i === who, img)
  }).join('')
  const speaker = who >= 0 ? r.heroes[intro.cast[who]!] : undefined
  const title = `<header class="stitle${step === 0 && beat === 0 ? ' big' : ''}" aria-hidden="true"><small>${k.esc(ch.era)}</small><h2>${k.esc(ch.name)}</h2></header>`
  const bottom = order
    ? `<div class="sorder" data-opening-target="${intro.first.target}"><small>${t('fr.goalTag')}</small><strong>${k.esc(ch.goal)}</strong><p><em>${t('fr.firstMove')}</em> ${k.esc(openingHint(r, intro.first))}</p>`
      + `<button class="btn pri big" data-act="pl-next">${korean ? '지도 펼치기' : 'Open the map'}</button></div>`
    : storySpeechHtml(who === 0 ? 'l' : 'r', k.esc(rn(speaker?.name ?? '')), k.esc(introLine(words[who]!)))
  return `<div class="prologue cinematic talk s${step} b${beat}${order ? ' ord' : ''}"${order ? '' : ' data-act="pl-next"'} style="--story-art:url('${k.art}${ch.art}')" aria-label="${k.esc(ch.name)}">`
    + figs + title + bottom
    + (order ? '' : storySkipHtml('pl-skip'))
    + '</div>'
}

export function prologueHtml(k: FrontKit, r: Realm, step: number, beat = 0): string {
  const region = r.region ?? 'byeonhan-mini'
  const chapter = chapterOfRegion(region), intro = introOf(r)
  if (chapter !== undefined && intro !== undefined) return campaignPrologue(k, r, chapter, intro, step, beat)
  const me = r.player
  const f = r.factions[me]
  const n = k.nations(region).find((x) => x.id === me)
  const ruler = f?.ruler !== undefined ? r.heroes[f.ruler] : undefined
  let body = ''
  if (step === 0) {
    // 배우는 판은 백제가 서던 해 — 『삼국사기』 온조왕 원년 (기원전 18)
    const wk = (['tutorial', 'mahan', 'seorabeol', 'gujibong', 'daemusin', 'jumong'] as const).find((x) => x === region) ?? 'other'
    const [when, age] = [tk(`pro.when.${wk}`), tk(`pro.age.${wk}`)]
    body = `<div class="pl pera">${oldMapHtml(k, r, region)}<div class="pcopy"><p class="l1">${when}</p><p class="l2">${age}</p>`
      + `<p class="l3">${k.esc(ERA[region])}</p>`
      + `<p class="l4">${r.known !== undefined ? t('fr.knownOnly') : t('fr.eachOwn')}</p></div></div>`
  } else if (step === 1) {
    body = `<div class="pl pyou">${k.face(me, 'pface')}<div class="pt">${k.emblem(me, 'pem')}<b>${k.esc(f?.name ?? '')}</b>`
      + `<span>${k.esc(n?.place ?? '')}</span>${ruler !== undefined ? `<p class="who">${t('fr.ruler', { name: k.esc(ruler.name) })}</p>` : ''}`
      // 나라의 결과 풍습 — 고르기 판과 같은 카드 (형 10-26: "게임시작할때 2페이지에 그나라 군주나올때 국가 개성 정보들 다 알려줘야할듯")
      + `<p>${k.esc(n?.blurb ?? '')}</p>${customsHtml(k, me, f?.customs)}${carriedHtml(k, r)}</div></div>`
  } else {
    // 세 갈래 — 갈래마다 할 수 있는 일을 게임 속 그림과 함께 (형 10-25: "첩자가 아니라 공작 · 화친 동맹 교역 첩자 … 아이콘들과 함께 설명")
    const ways: Array<[string, string, string, ReadonlyArray<readonly [string, string]>]> = [
      ['unit-spear', t('fr.g.army'), t('fr.g.armyLine'), [['unit-spear', t('fr.g.draft')], ['route-column', t('fr.g.march')], ['war-surrender', t('fr.g.capture')]]],
      ['good-tribute-bell', t('fr.g.envoy'), t('fr.g.envoyLine'), [['ask-truce', t('fr.g.truce')], ['ask-alliance', t('fr.g.alliance')], ['ask-trade', t('fr.g.trade')], ['ask-gift', t('fr.g.gift')]]],
      ['plot-schemes', t('fr.g.plot'), t('fr.g.plotLine'), [['status-spy', t('fr.g.spy')], ['status-morale-down', t('fr.g.rumor')], ['unit-archer', t('fr.g.assassin')], ['status-famine', t('fr.g.arson')],
        ...(r.known !== undefined ? [['unit-scouts', t('fr.g.scout')] as const] : [])]],
    ]
    // 형 12-16 「승리목표는 하나하나 임펙트있고 심플하게 · 이런 승리 저런승리 · 넘기는거 여러장이어도 되니까」 — 승리 길마다 한 장(큰 그림·이름·한 줄),
    // 마지막 장에 할 수 있는 일(군대·사신·공작)과 지는 조건
    const goals = goalCards(r)
    if (beat < goals.length) {
      const g = goals[beat]!
      const many = goals.length > 1
      body = `<div class="pl pwin" data-way="${g.key}">`
        + `<p class="wcount">${many ? t('fr.winOf', { i: beat + 1, n: goals.length }) : t('fr.goalTag')}</p>`
        + `<div class="vcard"><span class="wring"><i class="wstamp" aria-hidden="true"></i>${k.icon(g.ic, 'wbig')}</span>`
        + `<h3>${g.name}</h3><p class="wline">${g.line}</p>${g.flav !== '' ? `<p class="wflav">${g.flav}</p>` : ''}</div>`
        + `<p class="wany">${many ? t('fr.goalAny') : t('fr.goalLose')}</p></div>`
    } else body = `<div class="pl pgoal"><p class="glose big">${t('fr.goalLose')}</p><div class="ways">`
      + ways.map(([ic, t, d, subs]) => `<div class="way">${k.icon(ic, 'wic')}<b>${t}</b><span>${d}<span class="wsub">${subs.map(([si, sn]) => `<i>${k.icon(si, 'wsi')}${sn}</i>`).join('')}</span></span></div>`).join('')
      + `</div><p class="ptip">${r.clock === 'month' ? t('pro.tipMonth') : t('pro.tipSeason')} ${t('pro.tipAll')}</p></div>`
  }
  // 점 = 넘기는 장 전부 (서막 둘 + 승리 카드 + 할 일 한 장)
  const pages = PROLOGUE_STEPS - 1 + goalBeats(r)
  const at = step < PROLOGUE_STEPS - 1 ? step : PROLOGUE_STEPS - 1 + beat
  const dots = Array.from({ length: pages }, (_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('')
  const last = step >= PROLOGUE_STEPS - 1 && beat >= goalBeats(r) - 1
  return `<div class="prologue s${step} b${beat}"><div class="pin">${body}</div><div class="pnav"><span class="pdots">${dots}</span>`
    + `<button class="btn ghost" data-act="pl-skip">${t('pro.skip')}</button><button class="btn pri big" data-act="pl-next">${last ? t('pro.first') : t('pro.next')}</button></div></div>`
}

interface GoalCard { readonly key: string; readonly ic: string; readonly name: string; readonly line: string; readonly flav: string }
/**
 * 승리 카드 — 자유 판은 승리 길마다 한 장(아이콘 · 「OO 승리」 · 짧은 한 줄 · 결 한 줄), 장·배우는 판은 목표 한 장.
 * 숫자는 이 판의 실제 문턱이다 (자세한 것은 판 위 「?」 · app GUIDE.paths)
 */
function goalCards(r: Realm): readonly GoalCard[] {
  const region = r.region ?? 'byeonhan-mini'
  const ch = chapterOfRegion(region)
  if (ch !== undefined) return [{ key: 'chapter', ic: 'settle-capital', name: t('fr.goalTag'), line: esc(ch.goal), flav: `${chapterTag(ch.n)} · ${esc(ch.name)}` }]
  if (region === 'tutorial') return [{ key: 'tutorial', ic: 'settle-capital', name: t('fr.goalTag'), line: t('fr.goalTutWin'), flav: '' }]
  const iron = ironOf(r, r.player ?? ''), rite = riteOf(r, r.player ?? '')
  const homes = Object.values(r.nodes).reduce((s, n) => s + (n.owner !== null ? n.hh : 0), 0)
  return [
    { key: 'conquest', ic: 'settle-capital', name: t('fr.win.conquest'), line: t('fr.goalHold', { n: winNeed(region) }), flav: t('fr.wf.conquest') },
    ...(suzerainOpen(r) ? [{ key: 'suzerain', ic: 'ask-alliance', name: t('fr.win.suzerain'), line: t('fr.ws.suzerain'), flav: t('fr.wf.suzerain') }] : []),
    { key: 'iron', ic: 'settle-iron-town', name: t('fr.win.iron'), line: t('fr.ws.iron', { n: iron.need }), flav: t('fr.wf.iron') },
    { key: 'rite', ic: 'status-good-omen', name: t('fr.win.rite'), line: t('fr.ws.rite', { n: rite.need, p: Math.round((rite.hhNeed / Math.max(1, homes)) * 100) }), flav: t('fr.wf.rite') },
  ]
}
/** 서막 셋째 장 안의 넘김 수 — 승리 카드 + 할 일 한 장 (app 의 pl-next) */
export const goalBeats = (r: Realm): number => goalCards(r).length + 1
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

// ───────── 끝 — 연대기

const HEAD: Readonly<Record<RegionId, string>> = lazyTable('head', ['tutorial', 'mahan', 'jumong', 'seorabeol', 'gujibong', 'daemusin', 'byeonhan-mini', 'yeongnam', 'south', 'world'])

/** 이긴 뒤 계속 둬서 도읍을 모두 쥐었을 때 */
const HEAD_ALL: Readonly<Record<RegionId, string>> = lazyTable('headAll', ['tutorial', 'mahan', 'jumong', 'seorabeol', 'gujibong', 'daemusin', 'byeonhan-mini', 'yeongnam', 'south', 'world'])

/** 끝 화면 필름에 거는 장면 수 (마지막 제목 장 빼고) */
const SHOTS = 6
/** 필름 한 장이 머무는 때 (초) · 다음 장과 겹치는 때 · 첫 장이 뜨기까지 — FRONT_CSS 의 --film 과 같은 수 */
const FILM_S = 4.2
const FILM_OVERLAP_S = 0.9
const FILM_LEAD_S = 0.5
/**
 * 끝 화면 필름 장면 (public/realm/film · 1280×720 — 제미나이 2×2 장을 잘랐다, assets_src/realm/film).
 * 전엔 504px 사건 그림을 화면 가득 늘려 흐렸고, 「크게 이겼다」에 해변 원정 귀환 · 「도읍을 쥐었다」에 사냥 그림이 걸렸다 (형 10-25: "어색함 · 이상하고")
 */
const FILM = (k: FrontKit, name: string): string => `${k.art}film/${name}.jpg`

/**
 * 끝 화면 — 그 판의 큰 장면들이 **영화 필름처럼** 어두운 화면에 한 장씩 떠올랐다 사라지고, 마지막에 잔치 그림 위로 제목이 뜬다
 * (형: "사진콜라주 좀 별로인거같고 너무빨라서 읽을수가 없음. 영화 필름처럼 어두운 배경에서 페이드인아웃").
 * 한 장에 글을 읽을 만큼 머문다. 누르면 마지막 장으로 바로 간다.
 * 이겼으면 "계속하기 (무한 모드)" — 남은 나라까지 (형: "이어서 진행해서 전부 점령하고 싶은 마음도 드네").
 * 화면 전체를 덮고, 마지막 장에서 「승리」가 쾅 박히며 불티가 튄다 (형 10-23: "창이 화면 전체로 · 승리면 승리라고 제대로").
 * 다 돌고 나면 ‹ › 로 지나간 장면을 다시 넘겨 본다 (형: "방금 지나간 역사 슬라이드들도 버튼 눌러서 샥샥").
 */
/**
 * 판의 큰일 — 싸움(이긴 것 · 진 것) · 쥔 고을 · 동맹 · 들인 장수 (끝 화면 필름·연대기와 「나의 역사」 책이 같이 쓴다).
 * t 는 한 줄 머리(필름 자막) · d 는 책에 적을 자세한 말 (형 11-08: "크게 이겼다만 쓰지 말고 우리군 몇 적군 몇 · 이겼을 때 서로 몇 명 남았다 ·
 * 우리 장수가 됐다 하면 뭔 소린지 알아듣겠냐 · 정확히 누가 어떻게 됐다를"). lose 는 우리가 진 싸움 — 끝 화면 필름엔 안 건다.
 */
export function chronicleOf(k: FrontKit, r: Realm, history: History): { events: Array<{ s: number; t: string; d?: string; big: boolean; img: string; em?: string; lose?: boolean }>; won: number; lost: number; found: number; heroes: number; takes: number } {
  const me = r.player
  const name = (f: string): string => r.factions[f]?.name ?? ''
  const node = (id: string): string => r.nodes[id]?.name ?? ''
  const hero = (id: string | null | undefined): string | undefined => (id != null ? r.heroes[id]?.name : undefined)
  const men = (n: number): string => tr('chr.men', { n: Math.round(n).toLocaleString('ko-KR') })
  const capOf = new Map(Object.values(r.factions).map((f) => [f.capital, f.id]))
  const events: Array<{ s: number; t: string; d?: string; big: boolean; img: string; em?: string; lose?: boolean }> = []
  /** 사로잡은 장수 — 어느 싸움에서 · 어느 나라 사람이었나 (들인 장수의 말에 쓴다) */
  const caughtIn = new Map<string, { battle: string; from: string }>()
  /** 고을마다 마지막으로 그 고을을 지키던 나라 (쥔 고을의 말에 쓴다) */
  const heldBy = new Map<string, string>()
  let won = 0
  let lost = 0
  let found = 0
  let heroes = 0
  let takes = 0
  for (const { s, lines } of history) {
    for (const l of lines) {
      if (l.kind === 'battle') {
        const atkWon = l.outcome === 'rout' || l.outcome === 'win'
        const defWon = l.outcome === 'lose' || l.outcome === 'routed'
        const weAtk = l.atkFaction === me
        const mine = weAtk || l.defender === me
        if (l.defender !== '') heldBy.set(l.node, l.defender)
        if (!mine || r.nodes[l.node] === undefined) continue
        const ourWin = (weAtk && atkWon) || (!weAtk && defWon)
        const ourLoss = (weAtk && defWon) || (!weAtk && atkWon)
        if (ourWin) won++
        else if (ourLoss) lost++
        else continue
        const foe = weAtk ? l.defender : l.atkFaction
        const foeName = foe !== undefined && name(foe) !== '' ? name(foe) : tr('chr.foe')
        const bn = battleName(r, l)
        const big = l.outcome === 'rout' || l.outcome === 'routed'
        // 사로잡힌 이 — 우리가 이겼으면 적장, 졌으면 우리 장수 (우리 장수는 안 죽는다 · 다쳐 눕는다)
        const caps = [...new Set([...(l.captives ?? []), ...(l.captured !== null ? [l.captured] : [])])]
        if (ourWin) for (const id of caps) caughtIn.set(id, { battle: bn, from: foeName })
        const caught = ourWin ? caps.map((id) => hero(id)).filter((x): x is string => x !== undefined) : []
        // 자세한 말 — 누가 이끈 몇 명이 누구의 몇 명과 맞붙어, 끝났을 때 서로 몇 명이 남았나 · 사로잡힌 이 · 항복해 든 군사
        const st = l.start
        let d = ''
        if (st !== undefined) {
          const mi = weAtk ? 0 : 1
          const fi = weAtk ? 1 : 0
          const rs = l.rounds ?? []
          const last = rs[rs.length - 1]
          const left = (i: 0 | 1): number | undefined => (last === undefined ? undefined : st.men[i] * (i === 0 ? last.na : last.nd))
          const ourCmd = hero(st.heroes[mi])
          const foeCmd = hero(st.heroes[fi])
          d += tr(ourCmd !== undefined ? (foeCmd !== undefined ? 'chr.clash.both' : 'chr.clash.our') : (foeCmd !== undefined ? 'chr.clash.foe' : 'chr.clash.none'), { c1: ourCmd ?? '', c2: foeCmd ?? '', m1: men(st.men[mi]), m2: men(st.men[fi]), foe: foeName })
          const lm = left(mi)
          const lf = left(fi)
          if (lm !== undefined && lf !== undefined) d += ` ${tr('chr.left', { a: men(lm), b: men(lf), foe: foeName })}`
        }
        d += ` ${tr(ourWin ? (big ? 'chr.winBig' : 'chr.winSmall') : (big ? 'chr.loseBig' : 'chr.loseSmall'), { foe: foeName })}`
        if (caught.length > 0) d += ` ${tr('chr.caught', { foe: foeName, who: caught.join('·') })}`
        if (ourLoss) {
          const ours = caps.map((id) => hero(id)).filter((x): x is string => x !== undefined)
          if (ours.length > 0) d += ` ${tr('chr.ourCaught', { who: ours.join('·') })}`
        }
        const y = l.yielded
        if (y !== undefined && ourWin && y.n > 0) d += ` ${tr('chr.yielded', { foe: foeName, n: men(y.n), j: men(y.join) })}`
        if (ourWin) {
          const sneak = weAtk && l.ambush === 'success'
          const img = caught.length > 0 ? `${k.art}event/event-capture.jpg`
            // 배 싸움 그림은 배로 싸운 판에만 — 포구라도 뭍에서 목책을 친 판에 바다 그림이 떴다 (미추홀 · 12-25)
            : l.via === 'sea' ? FILM(k, 'film-win-sea')
            : sneak && l.approach === 'night' ? FILM(k, 'film-win-night')
            : l.via === 'ford' || l.via === 'reeds' || l.via === 'mudflat' ? FILM(k, 'film-win-ford')
            : seasonOf(r, s) === 'winter' ? FILM(k, 'film-win-winter')
            : !weAtk ? FILM(k, 'film-win-defend')
            : big ? FILM(k, 'film-win-rout')
            : FILM(k, 'film-win-field')
          const t = `${bn}: ${tr(big ? 'chr.resWinBig' : 'chr.resWin')}${caught.length > 0 ? tr('chr.resCap', { who: caught.join('·') }) : ''}`
          events.push({ s, t, d: d.trim(), big: big || caught.length > 0, img, ...(foe !== undefined ? { em: foe } : {}) })
        } else {
          events.push({ s, t: `${bn}: ${tr(big ? 'chr.resLoseBig' : 'chr.resLose')}`, d: d.trim(), big, img: `${k.art}end/end-lose.jpg`, lose: true, ...(foe !== undefined ? { em: foe } : {}) })
        }
      } else if (l.kind === 'take' && l.faction === me) {
        const was = capOf.get(l.node)
        const from = heldBy.get(l.node)
        // 도읍이면 큰 성문으로 들어가는 군대, 여느 고을이면 깃발을 꽂고 마을 사람들이 따르는 장면
        const img = FILM(k, was !== undefined ? 'film-take-capital' : r.nodes[l.node]?.kind === 'port' ? 'film-take-port' : 'film-take-town')
        takes++
        const whose = from !== undefined && from !== me && name(from) !== '' ? tr('chr.whose', { from: name(from), cap: was === from && !node(l.node).includes('도읍') ? tr('chr.cap') : '' }) : ''
        events.push({ s, t: tr('chr.take', { node: node(l.node) }), d: tr('chr.takeD', { whose, node: node(l.node) }), big: was !== undefined, img, ...(was !== undefined && was !== me ? { em: was } : {}) })
      } else if (l.kind === 'relation' && (l.a === me || l.b === me) && (l.state === 'ally' || l.state === 'truce')) {
        const other = l.a === me ? l.b : l.a
        const img = FILM(k, l.state === 'ally' ? 'film-ally' : 'film-truce')
        const t = tr(l.state === 'ally' ? 'chr.relAlly' : 'chr.relTruce', { o: name(other) })
        events.push({ s, t, d: tr(l.state === 'ally' ? 'chr.relAllyD' : 'chr.relTruceD', { o: name(other) }), big: l.state === 'ally', img, em: other })
      } else if (l.kind === 'recruit' && l.faction === me) {
        heroes++
        const nm = hero(l.hero) ?? tr('chr.hero')
        const by = hero(l.by ?? null)
        const c = caughtIn.get(l.hero)
        let t: string
        let d: string
        if (l.how === 'persuade') {
          t = c !== undefined ? tr('chr.joinedCap', { from: c.from, nm }) : tr('chr.joined', { nm })
          const where = c !== undefined ? tr('chr.whereCap', { battle: c.battle, from: c.from, nm }) : tr('chr.whereJail', { nm })
          const how = l.talk === true && by !== undefined ? tr('chr.howTalk', { by }) : by !== undefined ? tr('chr.howBy', { by }) : tr('chr.howNone')
          d = `${where} ${how} ${tr('chr.kneel')}`
        } else {
          t = tr('chr.wander', { nm })
          d = tr('chr.wanderD', { nm })
        }
        events.push({ s, t, d, big: false, img: k.bust?.(l.hero) ?? `${k.art}event/event-wanderer-arrives.jpg` })
      } else if (l.kind === 'discover' && l.faction === me) {
        found++
      }
    }
  }
  return { events, won, lost, found, heroes, takes }
}

export function endingHtml(k: FrontKit, r: Realm, history: History, keep = '', foot = ''): string {
  const win = r.outcome?.kind === 'win'
  const all = r.unified !== undefined
  const region = r.region ?? 'byeonhan-mini'
  const me = r.player
  const name = (f: string): string => r.factions[f]?.name ?? ''
  const { events: allEvents, won, lost, found, heroes } = chronicleOf(k, r, history)
  const events = allEvents.filter((e) => e.lose !== true)
  // 큰일 먼저 — 도읍과 동맹, 그다음 나머지. 계절 순으로
  const ranked = [...events.filter((e) => e.big), ...events.filter((e) => !e.big)]
  const pickd = ranked.slice(0, 9).sort((a, b) => a.s - b.s)
  const shots = ranked.slice(0, SHOTS).sort((a, b) => a.s - b.s)
  const years = shownYear(r, r.outcome?.season ?? r.season) // 곁에 적힌 날짜의 해와 같은 수
  // 어느 길로 끝났나 — 맹주(진왕)면 제목이 다르다 (VICTORY §1-2)
  const path = r.outcome?.path
  const by = name(r.outcome?.by ?? '')
  const PATH_WIN: Partial<Record<string, string>> = {
    suzerain: t('end.pw.suzerain'),
    ironsea: t('end.pw.ironsea'),
    rite: t('end.pw.rite'),
  }
  const PATH_LOSE: Partial<Record<string, string>> = {
    suzerain: t('end.pl.suzerain', { by }),
    ironsea: t('end.pl.ironsea', { by }),
    rite: t('end.pl.rite', { by }),
  }
  const title = win
    ? (all ? HEAD_ALL[region] : (path !== undefined ? PATH_WIN[path] : undefined) ?? HEAD[region])
    : (path !== undefined ? PATH_LOSE[path] : undefined) ?? t('end.fall')
  // 마지막 장 그림 — 이긴 길마다 한 장 (맹주·쇠의 바다·큰 제사·통일) · 지면 무너진 목책 (realm/end · 10-24 제미나이 Argon — 아래 30% 는 제목 자리로 어둡게)
  // 배우는 판·1장은 그 판의 끝 그림 (11-29 · 미추홀을 얻다 · 마한을 아우르다)
  const regionEnd = region === 'tutorial' || region === 'mahan' ? region : 'unify'
  const lastArt = win ? `end-${path === 'suzerain' || path === 'ironsea' || path === 'rite' ? path : regionEnd}` : 'end-lose'
  let h = `<div class="mcard end front-end" data-act="rep-fast"><div class="clg film${win ? '' : ' lose'}" style="--n:${shots.length + 1}">`
  shots.forEach((e, i) => {
    // 홀수 장은 반대로 천천히 민다 (켄 번스)
    h += `<figure class="cp${i % 2 === 1 ? ' odd' : ''}" style="--i:${i}"><span class="cpband"><img src="${e.img}" alt=""></span>`
    h += `<figcaption>${e.em !== undefined ? k.emblem(e.em, 'cpem') : ''}<i>${k.esc(seasonLabel(r, e.s))}</i><span>${k.esc(e.t)}</span></figcaption></figure>`
  })
  // 마지막 장 — 잔치(이김) · 가뭄(짐) 위로 제목
  h += `<figure class="cp last" style="--i:${shots.length}"><span class="cpband"><img src="${k.art}end/${lastArt}.jpg" alt=""></span><figcaption><b>${k.esc(title)}</b></figcaption></figure>`
  // 판을 이긴 그림은 싸움 승리와 따로 — 남색 군기 (형 11-04: "전투 승리랑 게임 승리는 다르게")
  // 이긴 길마다 군기 둘레가 다르다 (11-09 제미나이 · 같은 남색 군기 · 맹주 = 모인 여러 나라 깃발 · 쇠의 뱃길 = 배·노·덩이쇠 · 큰 제사 = 솟대·신단수·청동 거울) · 통일은 처음 군기
  const winLogo = path === 'suzerain' || path === 'ironsea' || path === 'rite' ? `game-win-${path}` : 'game-win-logo'
  h += winFxHtml(win ? t('end.win') : t('end.lose'), '', shots.length * (FILM_S - FILM_OVERLAP_S) + FILM_LEAD_S + 0.6, !win, false, false, `${k.art}ui/${winLogo}.png`)
  h += `<button class="fnav fprev" data-act="film-prev" aria-label="${t('end.prevAria')}">‹</button><button class="fnav fnext" data-act="film-next" aria-label="${t('end.nextAria')}">›</button></div>`
  h += `<div class="after" style="--n:${shots.length + 1}">`
  h += `<p class="mute">${k.emblem(me, 'cem')}${k.esc(name(me))} · ${k.esc(seasonLabel(r, r.outcome?.season ?? r.season))}${win ? '' : t('end.over')}</p>`
  // 칭호 도장 — 이긴 길마다 옛 임금 하나, 진 판은 비류 (회의 결정 META §7-1). 네모난 붉은 도장 — 둥근 것은 쓰지 않는다
  const tt = titleOf(r)
  if (tt !== null) h += `<div class="seal${win ? '' : ' lost'}"><b>${k.esc(tnFrom('endTitle', tt.name, tt.name))}</b><span>${k.esc(tnFrom('endTitleLine', tt.name, tt.line))}</span></div>`
  h += `<div class="stats"><span><b>${years}</b>${t('end.yearsU')}</span><span><b>${capsHeld(r, me)}</b>${t('end.capsU')}</span><span><b>${won}</b>${t('end.wonU')}</span><span><b>${lost}</b>${t('end.lostU')}</span>`
  // 0 은 안 보인다 — 꼭대기에서 「얻은 장수 0」이 바람을 뺐다 (긴급 위원회 11-04 · evidence c08-03)
  h += `${r.known !== undefined && found > 0 ? `<span><b>${found}</b>${t('end.foundU')}</span>` : ''}${heroes > 0 ? `<span><b>${heroes}</b>${t('end.heroesU')}</span>` : ''}</div>`
  // 흥망 그래프 — 군사 · 고을 · 백성, 우리는 파랑 굵게 · 남은 나라 깃발 빛 (DESIRE §9 · 형 11-05: "그래프 하나도 없는데?")
  h += riseGraphHtml(history, { me, mine: '#2f8cff', colorOf: (f) => nationKit(f).c, nameOf: name, esc: k.esc, dateOf: (s) => dateLabel(r, s) })
  // 얻은 것(세기·휘장·무덤·단련) 먼저, 연대기는 접어서 — 늘어놓았더니 난잡했다 (형 10-28: "결과 보는 부분이랑 그 아래 버튼들이 정리가 안 돼 있음")
  if (keep !== '') h += `<div class="gains">${keep}</div>`
  if (pickd.length > 0) h += `<details class="chron"><summary>${t('end.chron')} <small>${pickd.length}</small></summary>${pickd.map((e) => `<p class="${e.big ? 'big' : ''}"><i>${k.esc(seasonLabel(r, e.s))}</i>${k.esc(e.t)}</p>`).join('')}</details>`
  // 이야기 장을 이겼다 — 사서의 한 줄과 다음 장으로 가는 단추 (점검 10-25: 다음 장은 새 게임 → 판 고르기로만 갔다)
  const ch = chapterOfRegion(region)
  // 체험판: 0장 다음은 1장 · 1장 다음은 없다(체험판 끝 안내)
  const nextCh = win && ch !== undefined ? CHAPTERS.find((c) => c.n === ch.n + 1 && c.region !== null && !demoLocked(c.region)) : undefined
  if (win && ch !== undefined) h += `<blockquote class="srcline">${k.esc(ch.source)}</blockquote>`
  // 단추 — 큰 것(다음 장 · 새 게임) 한 줄씩, 작은 것은 두 칸씩 · 기록 내보내기 같은 것은 맨 밑에 작게
  // 큰 단추는 화면 아래에 붙박이로 — 굴려야 보였다 (12-25 · 하단 완료 단추)
  let main = ''
  // 튜토리얼 다음도 캠페인 1장이다 (형 12-22 허락 · 11-04 에는 1:1 판이었다: 쇠의 바다는 첫 한 시간에 생포가 거의 안 온다 · FIRST-HOUR-20261122 끝 절)
  if (DEMO && win && region !== 'tutorial') main += `<p class="demoend">${t('end.demo')}</p>`
  // 아직 안 고른 보상 상자가 있으면 그것이 맨 앞이고 금빛은 그것 하나 — 「새 게임」만 붙박이라 판을 이기고 받은 것을 모른 채 넘어갔다 (비평 12-26 #17)
  const chest = keep.includes('data-act="tomb-open"')
  if (chest) main += `<button class="btn pri chestgo" data-act="tomb-open">${t('end.chest')}</button>`
  if (nextCh !== undefined) main += `<button class="btn${chest ? '' : ' pri'} nextch" data-act="fr-board" data-v="${nextCh.region}">${t('end.nextCh', { tag: chapterTag(nextCh.n), name: k.esc(nextCh.name) })}</button>`
  // 새 게임이 맨 앞 — 무한 모드는 하고 싶은 사람만 고르는 곁길 (형 10-24: "무한모드를 1번 선택하게 되면 안 돼")
  main += `<button class="btn${nextCh !== undefined || chest ? '' : ' pri'}" data-act="fr-new">${t('title.new')}</button>`
  h += `<div class="btns endbtns"><div class="ebsub">`
  h += `<button class="btn" data-act="fr-again">${k.esc(t('end.again', { me: name(me) }))}</button><button class="btn" data-act="fr-look">${t('end.look')}</button>`
  if (win && !all) h += `<button class="btn wide2" data-act="fr-endless">${t('end.endless')}<small>${t('end.endlessSub')}</small></button>`
  return h + `</div></div>${foot !== '' ? `<div class="efoot">${foot}</div>` : ''}</div><div class="endbtns enddock" style="--n:${shots.length + 1}"><div class="ebmain">${main}</div></div></div>`
}

export const FRONT_CSS = `
.ap :is(.front, .front-end) .demoend { margin: 10px 0 4px; padding: 10px 14px; border: 1px solid #c9a45a88; border-radius: 6px; background: #1d150c; color: #f0dca8; font-size: 15px; line-height: 1.5; text-align: center; }
/* 장을 이긴 끝 화면 — 사서의 한 줄 · 다음 장 */
.ap :is(.front, .front-end) .srcline { max-width: 520px; margin: 10px auto 4px; padding: 8px 14px; border-left: 3px solid #c9a45a; color: #e8dcc0; font-family: var(--display); font-size: 15px; line-height: 1.6; background: #1a140ccc; border-radius: 0 10px 10px 0; text-align: left; }
.ap .front .btn.nextch { font-size: 16px; padding: 10px 18px; }
/* 깬 장 */
/* 깬 장 — 청동 휘장 그림 (형 11-01: "클리어한 휘장은 어설프게 css 로 만들지 말고 제대로 이미지로") · 단계따라 구리 → 은 → 금 → 붉은 금 (unlock.badgeRank) */
.ap .front .bcard .cleared { position: absolute; right: 6px; top: 4px; z-index: 2; width: clamp(54px, 14vw, 78px); height: auto; filter: drop-shadow(0 3px 6px #000c); animation: clrin .5s cubic-bezier(.2, 1.4, .4, 1) .2s both; }
@keyframes clrin { from { opacity: 0; transform: scale(1.6) rotate(-12deg); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .ap .front .bcard .cleared { animation: none; } }
/* 칭호 도장 — 붉은 네모 낙관 */
.ap :is(.front, .front-end) .seal { display: flex; align-items: center; gap: 12px; margin: 8px auto 6px; max-width: 460px; }
.ap :is(.front, .front-end) .seal b { flex: none; display: grid; place-items: center; min-width: 64px; height: 64px; padding: 0 8px; border: 3px solid #c0392b; border-radius: 6px; color: #e04a3a; font-family: var(--display); font-size: 26px; transform: rotate(-4deg); box-shadow: inset 0 0 0 2px #c0392b55; background: #2a0f0a66; }
.ap :is(.front, .front-end) .seal.lost b { filter: grayscale(.5); opacity: .85; }
.ap :is(.front, .front-end) .seal span { color: #e8dcc0; font-size: 13.5px; line-height: 1.5; text-align: left; }
.ap .front { position: absolute; inset: 0; overflow-y: auto; z-index: 5; background: #101318; color: var(--ink); }
/* 머리(‹ 돌아가기)는 위에 붙어 있다 — 영웅전처럼 긴 판을 한참 내리면 돌아갈 단추가 저 위에 있었다 (막무가내 로봇 10-27) · 바탕은 옆으로 끝까지 */
/* 띠는 화면 폭 그대로 깔고 안쪽만 980px 로 모은다 — 예전엔 100vmax 그림자 + clip-path 로 양옆을 칠했더니 폰에서 띠 위 단추(‹ 처음으로)가 안 보였다 (형 10-28) */
.ap .front .fhead { display: flex; align-items: center; gap: 10px; padding: calc(12px + env(safe-area-inset-top)) max(14px, calc(50% - 476px)) 4px; position: sticky; top: 0; z-index: 4; background: #101318; }
.ap .front .fhead h2 { margin: 0; font-family: 'Gowun Batang', serif; color: var(--gold); font-size: 20px; }
/* 나의 역사 — 둔 판들 (형 10-25) */
.ap .front.annals .ansum { max-width: 720px; margin: 4px auto 8px; padding: 0 14px; color: #cbbf9f; font-size: 13px; }
.ap .front.annals .anl { display: flex; flex-direction: column; gap: 6px; max-width: 720px; margin: 0 auto; padding: 0 14px 24px; }
.ap .front.annals .anr { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 12px; border: 1px solid var(--line); background: #1c1610; border-left-width: 4px; }
.ap .front.annals .anr.win { border-left-color: #e0bd78; } .ap .front.annals .anr.lose { border-left-color: #b04a3a; } .ap .front.annals .anr.quit { border-left-color: #5a5048; opacity: .8; } .ap .front.annals .anr.now { border-left-color: #6aa8c8; }
.ap .front.annals .anem { width: 34px; height: 34px; flex: none; }
.ap .front.annals .ant { flex: 1; min-width: 0; display: flex; flex-direction: column; } .ap .front.annals .ant b { color: #f0e2c0; } .ap .front.annals .ant small, .ap .front.annals .anx small { color: #a89c84; font-size: 12px; }
.ap .front.annals .anx { display: flex; flex-direction: column; align-items: flex-end; text-align: right; }
.ap .front.annals .anres { font-style: normal; font-weight: 700; } .ap .front.annals .win .anres { color: #ffd27a; } .ap .front.annals .lose .anres { color: #f08a7a; } .ap .front.annals .quit .anres { color: #a89c84; } .ap .front.annals .now .anres { color: #9fd0f0; }
.ap .front .fine { text-align: center; font-size: 12px; color: #8f8778; margin: 10px 16px 20px; }
.ap .front .btn.big { padding: 12px 26px; font-size: 16px; } .ap .front .btn .ldn { display: block; font-size: 11px; font-weight: 500; color: #e8d4a8; margin-top: 1px; }
/* 첫 화면 */
.ap .front.title { overflow: hidden; display: flex; align-items: flex-end; justify-content: center; }
.ap .front.title .kv { position: absolute; inset: 0; background: center 30% / cover no-repeat; animation: kv 18s ease-out both; }
@keyframes kv { from { transform: scale(1.08); } to { transform: scale(1); } }
.ap .front.title .kv:has(video) { animation:none; }
.ap .front.title .kv video { width:100%; height:100%; object-fit:cover; object-position:center 30%; pointer-events:none; }
/* 폰 세로 — 가로 그림을 세로로 잘라 쓰면 가운데 한 토막만 보인다. 그림을 제 비율대로 두고 왼쪽 끝에서 오른쪽 끝까지
   천천히 흘렀다가 되돌아온다 (형: "좌에서 우로 흘러가듯 · 천천히 · 우측끝 도달하면 돌아오고"). 어둡게 깔기는 세로 띠로만 — 그림과 함께 움직여도 티가 안 난다 */
/* 그림 칸은 화면 크기 그대로 두고 그림만 옆으로 민다 — 화면보다 두 배 가까이 넓은 칸을 transform 으로 밀었더니 폰(화소 셋 배)에선 칸이 그래픽 한도를 넘었다 */
@media (orientation: portrait) {
  .ap .front.title .kv { background-size: auto 100%; background-position: 0% 50%; animation: kvpan 75s ease-in-out infinite alternate; }
}
@keyframes kvpan { from { background-position: 0% 50%; } to { background-position: 100% 50%; } }
@media (orientation: portrait) and (prefers-reduced-motion: reduce) { .ap .front.title .kv { animation: none; background-position: 50% 50%; } }
/* 로고는 화면 위쪽 가운데에 크게, 단추는 아래에 널찍하게 (형 10-23: "로고랑 아이콘은 좀 더 크게, 화면 중상단 쯤 · UI 들이 너무 붙어 있음") */
.ap .front.title .tv { position: relative; align-self: stretch; display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center;
  padding: calc(9vh + env(safe-area-inset-top)) 18px calc(30px + env(safe-area-inset-bottom)); max-width: 640px; width: 100%; box-sizing: border-box; animation: tv 1.4s .3s ease-out backwards; } /* backwards — 끝난 뒤에도 움직임을 쥐고 있으면(both) 그 안의 「더 보기」 판이 화면이 아니라 이 칸에 묶이고 로고 밑에 깔렸다 (12-25) */
@keyframes tv { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
/* 로고 — 문장(청동 거울·맥궁) 위에 붓글씨 이름. 금빛 그러데이션 글자 + 어두운 테 · 문장은 숨 쉬듯 빛난다 */
.ap .front.title .logo { position: relative; display: flex; flex-direction: column; align-items: center; margin-bottom: 2px; }
.ap .front.title .lemb { width: clamp(120px, 30vw, 190px); aspect-ratio: 1; filter: drop-shadow(0 4px 14px #000d) drop-shadow(0 0 18px #e8b85a55); }
@keyframes lemb { 0%, 100% { filter: drop-shadow(0 4px 14px #000d) drop-shadow(0 0 14px #e8b85a40); } 50% { filter: drop-shadow(0 4px 14px #000d) drop-shadow(0 0 26px #f0c86a88); } }
.ap .front.title h1 { font-family: 'East Sea Dokdo', var(--display); font-weight: 400; font-size: clamp(96px, 24vw, 176px); line-height: .9; margin: -4px 0 0; letter-spacing: .04em;
  background: linear-gradient(#fff4cc 10%, #f0c86a 48%, #b07a2c 80%, #7a4e18); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 2px 0 #2a1606) drop-shadow(0 6px 16px #000e); }
/* 로고 한 장 (10-24 형: "로고도 좀 더 멋지게") — 금관·청동 거울·맥궁·오색 띠 위에 금빛 이름 · 숨 쉬듯 빛난다 */
.ap .front.title h1:has(.ltitle) { background: none; filter: none; margin: 0; line-height: 0; }
.ap .front.title .ltitle { width: min(760px, 94vw); height: auto; filter: drop-shadow(0 6px 16px #000d); } /* 빛이 숨 쉬던 것(filter 애니)을 뺐다 — 폰에서 로고 칸 바탕이 검었다 투명했다 했다 (형 10-29) */
.ap .front.title .ltitle.en { width: min(600px, 94vw); }
/* 영문 로고는 가로가 짧아 같은 키가 되도록 폭을 줄인다 */
@media (prefers-reduced-motion: reduce) { .ap .front.title .lemb, .ap .front.title .ltitle { animation: none; } }
.ap .front.title .sub { margin: 2px 0 8px; color: #e8dcc0; font-size: 14px; letter-spacing: .08em; }
.ap .front.title .hook { margin: 0 auto 16px; color: #cfc6b4; font-size: 13.5px; line-height: 1.6; max-width: 460px; }
.ap .front .fbtns { display: flex; flex-direction: column; align-items: center; gap: 14px; margin-top: auto; }
.ap .front.title .fine { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin: 22px 16px 0; }
/* 첫 화면이 한 화면에 안 들어가면 (app.fitTitle) — 한 단계씩 줄인다 (형 10-28: "어떤 기기에서도 꼬이지 않게") */
.ap .front.title .tv.tight { padding-top: calc(4.5vh + env(safe-area-inset-top)); padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
.ap .front.title .tv.tight .ltitle { max-height: 22vh; width: auto; max-width: min(760px, 94vw); }
.ap .front.title .tv.tight .fbtns { gap: 7px; } .ap .front.title .tv.tight .fbtns > .btn.big { padding-top: 3px; padding-bottom: 3px; }
.ap .front.title .tv.tight .cont { padding: 6px 12px; } .ap .front.title .tv.tight .cont .cface { width: 44px; height: 44px; }
.ap .front.title .tv.tight .fmore { margin-top: 8px; }
.ap .front.title .tv.tight2 .ltitle { max-height: 15vh; } .ap .front.title .tv.tight2 .fbtns { gap: 5px; } .ap .front.title .tv.tight2 .fbtns > .btn.big { font-size: 14px; padding-top: 1px; padding-bottom: 1px; }
.ap .front.title .tv.tight2 .cont small { display: none; }
.ap .front.title .tv.tight3 .ltitle { max-height: 10vh; } .ap .front.title .tv.tight3 .fbtns { gap: 4px; } .ap .front.title .tv.tight3 .cont { padding: 3px 10px; } .ap .front.title .tv.tight3 .cont .cface { width: 34px; height: 34px; } .ap .front.title .tv.tight3 .fmore { margin-top: 4px; }
/* 낮은 가로 화면(폰 눕힘) — 단추를 두 칸씩 나란히 · 이어 하기 카드가 있으면 한 줄로 쌓은 단추에 「더 보기」가 화면 아래로 잘렸다 (740×360 · 가로 화면 점검 11-22) */
@media (orientation: landscape) and (max-height: 500px) {
  .ap .front.title .tv .fbtns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: min(560px, 76vw); }
  .ap .front.title .tv .fbtns > .btn, .ap .front.title .tv .fbtns > .cont { width: 100%; }
  .ap .front.title .tv .fbtns > .cont { grid-column: 1 / -1; }
}
.ap .front .fmore { text-align: center; margin: 14px 0 0; } .ap .front .fmore > summary { list-style: none; display: inline-flex; cursor: var(--cur-ptr, pointer); font-size: 13px; }
.ap .front .fmore > summary::-webkit-details-marker { display: none; }
/* 「더 보기」는 첫 화면 위에 뜨는 판으로 — 아래로 펼쳤더니 폰에서 화면 밖으로 넘쳤다 (형 10-28: "시작 화면에 스크롤 쓰지 않은 건 잘했는데") */
.ap .front .fmore .fmbg { position: fixed; inset: 0; z-index: 40; border: 0; padding: 0; background: #000b; cursor: var(--cur-def, default); }
.ap .front .fmore .fmpan { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 41; width: min(84vw, 420px); max-height: 86vh; overflow-y: auto; box-sizing: border-box;
  display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 18px 16px 16px; border-radius: 16px; border: 1px solid #c9a45a; background: #1f1710f8; box-shadow: 0 10px 40px #000c; }
.ap .front .fmore .fmh { color: var(--gold); font-size: 17px; }
.ap .front .fmore .fmpan .fine { flex-direction: column; align-items: stretch; width: 100%; gap: 8px; margin: 0; }
.ap .front .fmore .fmpan .fine .btn, .ap .front .fmore .fmpan .fmx { justify-content: center; width: 100%; box-sizing: border-box; }
/* PC 창 — 「더 보기」를 넓게 펴고 단추를 두 줄로: 로그인·닫기가 굴려야 나오던 것 (12-25) · 폰 가로(높이 500 아래)는 그대로 */
@media (min-width: 1000px) and (min-height: 600px) {
  .ap .front .fmore .fmpan { width: 640px; max-height: 94vh; }
  .ap .front .fmore .fmpan .gfxq, .ap .front .fmore .fmpan .volumes { width: 100%; box-sizing: border-box; margin: 0; }
  .ap .front .fmore .fmpan .fine:not(.acctl) { display: grid; grid-template-columns: repeat(3, 1fr); }
  .ap .front .fmore .fmpan .volumes { gap: 2px; }
}
/* 첫 화면 단추는 모두 화면 폭의 3/5 로 같은 길이 (형 10-28) — 「더 보기」만 작게 */
.ap .front.title .fbtns > .btn, .ap .front.title .fbtns > .cont { width: min(60vw, 560px); box-sizing: border-box; justify-content: center; }
.ap .front.title .fbtns > .cont { justify-content: flex-start; }
.ap .front .cont { display: flex; align-items: center; gap: 12px; width: min(420px, 92vw); padding: 10px 14px; border-radius: 16px; background: #1f1710ee; border: 1px solid #c9a45a; color: var(--ink); font: inherit; text-align: left; cursor: var(--cur-ptr, pointer); animation: glow 2.6s ease-in-out infinite alternate; }
@keyframes glow { from { box-shadow: 0 0 0 #c9a45a00; } to { box-shadow: 0 0 22px #c9a45a55; } }
.ap .front .cont .cface { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid #c9a45a; }
.ap .front .cont .ct { display: flex; flex-direction: column; gap: 2px; } .ap .front .cont .ct b { font-size: 16px; color: #f3d48a; display: flex; align-items: center; gap: 6px; word-break: keep-all; }
.ap .front .cont .ct span { font-size: 13px; color: #d8d0c0; } .ap .front .cont small { font-size: 11px; color: #8f8778; }
.ap .front .cont .chook { font-style: normal; font-size: 13px; color: #f0b98a; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.ap .front img.cem { width: 22px; height: 22px; vertical-align: middle; }
/*
 * 첫 화면 다시 그림 (11-30 형 「저거 시작화면 ui 너무 올드하고 감각없지 않냐? 요즘 시작화면 ui 에도 힘준 게임들 얼마나 많은데」)
 * 상자 단추 두 줄 대신 — 그림 위에 큰 로고(왼쪽 위) · 오른쪽에 글자 목록(금빛 마름모 · 가는 금줄 · 고른 줄에 빛 띠).
 * 요즘 명작들(원신·명조·엘든 링·클레르 옵스퀴르)의 첫 화면처럼 그림이 주인공이고 차림표는 얇게.
 */
.ap .front.title.nx .fbtns { display: flex !important; flex-direction: column; align-items: stretch; gap: 0; width: 100%; max-width: 100%; }
.ap .front.title.nx .fbtns > .btn { position: relative; width: 100%; justify-content: flex-start; gap: 8px; margin: 0; padding: 10px 16px 10px 34px; border: 0; border-image: none; border-radius: 0;
  background: none; box-shadow: none; filter: none; color: #e6dcc6; font-size: 17px; font-weight: 600; letter-spacing: .16em; text-shadow: 0 2px 8px #000, 0 0 2px #000;
  transition: color .18s ease, padding-left .18s ease, background-color .18s ease; animation: nxin .5s cubic-bezier(.2,.7,.2,1) both; }
.ap .front.title.nx .fbtns > .btn::before { content: ''; position: absolute; left: 14px; top: 50%; width: 7px; height: 7px; margin-top: -4px; transform: rotate(45deg); border: 1px solid #c9a45aaa; background: transparent; transition: background-color .18s ease, box-shadow .18s ease; }
.ap .front.title.nx .fbtns > .btn::after { content: ''; position: absolute; left: 10px; right: 0; bottom: 0; height: 1px; background: linear-gradient(90deg, #c9a45a66, #c9a45a00 75%); pointer-events: none; }
.ap .front.title.nx .fbtns > .btn:is(:hover, :focus-visible) { color: #fff1cf; padding-left: 40px; background-color: #c9a45a1f; outline: none; }
.ap .front.title.nx .fbtns > .btn:is(:hover, :focus-visible)::before { background: #e8c374; box-shadow: 0 0 10px #e8c374; }
.ap .front.title.nx .fbtns > .btn.pri { color: #ffe1a0; font-size: 19px; background: linear-gradient(90deg, #c9a45a40, #c9a45a10 60%, #c9a45a00); }
.ap .front.title.nx .fbtns > .btn.pri::before { background: #e8c374; box-shadow: 0 0 10px #e8c374aa; }
.ap .front.title.nx .fbtns > .btn .ldn { display: inline; margin: 0 0 0 auto; font-size: 11px; font-weight: 500; letter-spacing: .04em; color: #bfae8a; }
.ap .front.title.nx .fbtns > .btn > .recst { position: static; margin-left: 6px; }
.ap .front.title.nx .fbtns > .cont { position: relative; width: 100%; margin: 0 0 6px; padding: 8px 12px; border: 0; border-image: none; border-left: 2px solid #e0bd78; border-radius: 0;
  background: linear-gradient(90deg, #0c0906e8, #0c0906b0 70%, #0c090600); box-shadow: none; animation: nxin .5s cubic-bezier(.2,.7,.2,1) both; }
.ap .front.title.nx .fbtns > .cont:is(:hover, :focus-visible) { background: linear-gradient(90deg, #2a1f10f0, #1a130cc0 70%, #1a130c00); outline: none; }
.ap .front.title.nx .fbtns > .cont .cface { width: 48px; height: 48px; border-width: 1px; box-shadow: 0 0 12px #c9a45a66; }
.ap .front.title.nx .fbtns > :nth-child(2) { animation-delay: .05s; } .ap .front.title.nx .fbtns > :nth-child(3) { animation-delay: .1s; } .ap .front.title.nx .fbtns > :nth-child(4) { animation-delay: .15s; }
.ap .front.title.nx .fbtns > :nth-child(5) { animation-delay: .2s; } .ap .front.title.nx .fbtns > :nth-child(6) { animation-delay: .25s; } .ap .front.title.nx .fbtns > :nth-child(n+7) { animation-delay: .3s; }
@keyframes nxlogo { from { opacity: 0; transform: scale(1.04); } to { opacity: 1; transform: none; } }
@keyframes nxin { from { opacity: 0; transform: translateX(18px); } to { opacity: 1; transform: none; } }
.ap .front.title.nx .fmore { margin: 8px 0 0; text-align: left; width: 100%; }
.ap .front.title.nx .fmore > summary { border: 0; border-image: none; background: none; padding: 6px 16px 6px 34px; color: #a99c82; font-size: 13px; letter-spacing: .14em; text-shadow: 0 1px 4px #000; }
.ap .front.title.nx .fmore > summary:hover { color: #e6dcc6; }
.ap .front.title.nx .tv.tight .fbtns > .btn { padding-top: 7px; padding-bottom: 7px; font-size: 16px; }
.ap .front.title.nx .tv.tight2 .fbtns > .btn { padding-top: 5px; padding-bottom: 5px; font-size: 15px; } .ap .front.title.nx .tv.tight2 .fbtns > .btn.pri { font-size: 16px; }
.ap .front.title.nx .tv.tight3 .fbtns > .btn { padding-top: 3px; padding-bottom: 3px; font-size: 14px; }
@media (orientation: landscape) {
  /* 로고는 그림 위 왼쪽 위로 — 차림표 칸에서 빼서 그림이 크게 보이게 */
  /* 메뉴는 로고 아래 왼쪽 (12-08 화면 눈 검수 「메뉴 글자가 여인의 팔·몸 뒤로 들어가 끝 글자가 가려진다」 · 시작 그림은 오른쪽에 사람이 선다) */
  .ap .front.title.nx { justify-content: flex-start; }
  /* 위에서부터 쌓는다 (12-08 형 「겹치잖아」 · 아래 붙임이면 이어 하기 칸이 늘 때 위로 자라 로고를 덮고 fitTitle 도 넘침을 못 쟀다) */
  .ap .front.title.nx .tv { position: static; justify-content: flex-start; width: min(36vw, 400px); margin-left: max(3vw, env(safe-area-inset-left)); padding-top: calc(5vh + min(26vh, 44vw * .22) + 10px); padding-bottom: max(10px, env(safe-area-inset-bottom)); box-sizing: border-box; }
  .ap .front.title.nx > .nxl { position: absolute; left: max(3.5vw, env(safe-area-inset-left)); top: max(5vh, env(safe-area-inset-top)); width: min(44vw, 620px); z-index: 2; pointer-events: none; margin: 0; animation: nxlogo 1.1s ease-out both; }
  .ap .front.title.nx > .nxl .ltitle { width: 100%; max-width: 100%; max-height: 26vh; object-fit: contain; object-position: left top; }
  /* 세 단계 줄여도 넘치면 로고도 한 단계 작게 (낮은 폰 가로 · 이어 하기 칸) */
  .ap .front.title.nx:has(.tv.tight3) > .nxl { width: min(32vw, 460px); top: max(3vh, env(safe-area-inset-top)); }
  .ap .front.title.nx:has(.tv.tight3) > .nxl .ltitle { max-height: 17vh; }
  .ap .front.title.nx .tv.tight3 { padding-top: calc(3vh + min(17vh, 32vw * .22) + 6px); }
  .ap .front.title.nx .kv::after { background: linear-gradient(90deg, #0b0d1066 0%, transparent 28%, transparent 48%, #0b0d10b0 70%, #0b0d10ee 100%), linear-gradient(to bottom, #0b0d1080, transparent 30%); }
  /* 단추마다 어두운 받침 (화면 가득한 그라데이션 대신 · 폰 그래픽 한도) · 「더 보기」도 읽히게 */
  .ap .front.title.nx .fbtns > .btn:not(.pri) { background: linear-gradient(90deg, #0b0d10c8, #0b0d1070 70%, #0b0d1000); text-shadow: 0 1px 4px #000; }
  .ap .front.title.nx .fmore > summary { font-size: 15px; color: #d8c9a6; background: linear-gradient(90deg, #0b0d10c8, #0b0d1000); }
}
@media (orientation: landscape) and (max-height: 500px) {
  .ap .front.title.nx .tv .fbtns { display: flex !important; width: 100%; }
}
/* 차림표는 그림(.kv) 위에 — 등장 움직임이 끝나면 제 층이 없어져 「더 보기」가 그림 밑에 깔린다. 판이 열리면 로고(z 2)보다도 위로 (12-25) */
.ap .front.title .tv { z-index: 1; } .ap .front.title .tv:has(.fmore[open], .instc) { z-index: 3; }
/* 1920x1080 PC — 차림표가 1280 때 크기 그대로라 구석에 작았다 (12-25) */
@media (min-width: 1600px) and (min-height: 900px) {
  .ap .front.title.nx > .nxl { width: min(44vw, 860px); }
  .ap .front.title.nx .tv { width: 580px; }
  .ap .front.title.nx .fbtns > .btn.btn { padding: 13px 20px 13px 44px; font-size: 24px; } /* .btn 두 번 — 표시 글꼴 규칙(uikit.ts)이 뒤에 온다 */
  .ap .front.title.nx .fbtns > .btn.btn:is(:hover, :focus-visible) { padding-left: 52px; }
  .ap .front.title.nx .fbtns > .btn::before { left: 18px; width: 10px; height: 10px; margin-top: -6px; }
  .ap .front.title.nx .fbtns > .btn.btn.pri { font-size: 27px; }
  .ap .front.title.nx .fbtns > .btn .ldn { font-size: 15px; }
  .ap .front.title.nx .fbtns > .cont { padding: 12px 18px; gap: 16px; } .ap .front.title.nx .fbtns > .cont .cface { width: 72px; height: 72px; }
  .ap .front .cont .ct b { font-size: 22px; } .ap .front .cont .ct :is(span, .chook) { font-size: 17px; } .ap .front .cont .ct small { font-size: 14px; } .ap .front .cont img.cem { width: 30px; height: 30px; }
  .ap .front.title.nx .fmore > summary { padding: 9px 20px 9px 44px; font-size: 20px; }
}
@media (orientation: portrait) {
  .ap .front.title.nx > .nxl { position: absolute; left: 0; right: 0; top: max(4vh, env(safe-area-inset-top)); display: flex; justify-content: center; pointer-events: none; z-index: 2; }
  .ap .front.title.nx > .nxl .ltitle { width: min(86vw, 560px); }
  .ap .front.title.nx .fbtns { width: min(82vw, 420px); margin: 0 auto; }
  .ap .front.title.nx .fmore { text-align: center; }
}
@media (prefers-reduced-motion: reduce) { .ap .front.title.nx .fbtns > * { animation: none; } }
/* 이야기 선택 화면 */
/* 바탕은 화면 끝까지 칠하고 속만 모은다 — 판 자체를 1180px 로 좁혔더니 PC 에서 양옆·아래로 뒤 바탕이 띠처럼 샜다 (12-24) */
.ap .front.boards { box-sizing: border-box; padding: 0 max(clamp(12px, 3vw, 40px), calc(50% - 760px)) 28px; }
.ap .boards .fhead { padding-inline: 0; }
.ap .boards .bmodes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:clamp(12px,3vw,40px); margin-top:clamp(8px,3vh,32px); }
.ap .boards .bmode { position:relative; display:flex; flex-direction:column; align-items:center; gap:clamp(4px,1.4vh,14px); padding:clamp(8px,2vh,24px) 12px; background:none; border:0; color:inherit; font:inherit; cursor:var(--cur-ptr,pointer); }
.ap .boards .bmart { position:relative; display:block; width:min(100%, 56vh, 480px); aspect-ratio:1; }
.ap .boards .bmart img { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; transition:opacity .35s ease, transform .35s ease; }
.ap .boards .bmart .open { opacity:0; }
.ap .boards .bmode:hover .open, .ap .boards .bmode:focus-visible .open, .ap .boards .bmode.go .open { opacity:1; }
.ap .boards .bmode:hover .shut, .ap .boards .bmode:focus-visible .shut, .ap .boards .bmode.go .shut { opacity:0; }
.ap .boards .bmode.go .bmart img { transform:scale(1.06); }
.ap .boards .bmode:active .bmart img { transform:scale(.97); }
.ap .boards .bmtx { display:flex; flex-direction:column; align-items:center; gap:4px; text-align:center; }
.ap .boards .bmtx b { font:400 clamp(22px,4.4vh,38px)/1.2 var(--display); color:#f0dfb6; }
.ap .boards .bmtx span { font-size:clamp(12px,2.2vh,16px); color:#c9b99a; word-break:keep-all; }
.ap .boards .bmtx small { font-size:clamp(11px,1.9vh,14px); color:#a8966f; }
.ap .boards .bmtx i { font-style:normal; font-size:clamp(11px,1.8vh,13px); color:#1d150b; background:#e8c46a; border-radius:999px; padding:1px 10px; }
@media (max-height:460px) { .ap .boards .bmart { width:min(100%, 56vh); } .ap .boards .bmodes { margin-top:0; } .ap .boards .bmode { padding-top:0; gap:2px; } }
.ap .boards .bsec { display:flex; align-items:center; gap:16px; margin:18px 0 10px; }
.ap .boards .bsec::after { content:''; flex:1; height:1px; background:#665644; }
.ap .boards .bsec b { font:400 clamp(18px,2vw,24px)/1.3 var(--display); color:#e4d2ad; }
.ap .boards .bcards { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 24px; }
.ap .boards .bcard { display:grid; grid-template-columns:36% minmax(0,1fr); align-items:center; gap:clamp(10px,1.5vw,20px); padding:10px 0; min-width:0; text-align:start; font:inherit; background:transparent; border:0; border-bottom:1px solid #463d32; cursor:var(--cur-ptr,pointer); }
.ap .boards .bcard:hover, .ap .boards .bcard:focus-visible { background:#2b2720; }
.ap .boards .bth { display:block; position:relative; width:100%; aspect-ratio:1.9; background:center / cover no-repeat; }
.ap .boards .bth::after { content:''; position:absolute; inset:0; pointer-events:none; border:8px solid transparent; border-image:url(__ART__ui/frame-card.png?v=1) 180 / 8px round; }
.ap .boards .bcard .cleared { width:28px; right:4px; top:4px; }
.ap .boards .btitle { display:grid; gap:4px; padding-block:2px; word-break:keep-all; overflow-wrap:anywhere; }
.ap .boards .btitle b { font:400 clamp(17px,2vw,25px)/1.25 var(--display); color:#f3ebd9; }
.ap .boards .btitle small { font-size:12px; color:#cfb078; }
.ap .boards .btitle > span, .ap .boards .btitle em { font:normal 12px/1.4 var(--serif); color:#bdb5a6; }
.ap .boards .btitle em { color:#d9bd91; }
.ap .boards .locked .bth { filter:saturate(.5); }
.ap .boards .future-chapters { display:flex; align-items:center; flex-wrap:wrap; gap:3px 16px; padding-block:7px; }
.ap .boards .future-chapters strong { color:#bdab8d; font-size:12px; }
.ap .boards .future-chapter { background:none; border:0; min-height:36px; padding:4px 0; font:inherit; color:#c1b9ab; }
.ap .boards .future-chapter small { color:#a79c89; }
@media (max-width:740px) {
  .ap .boards .bcards { column-gap:14px; }
  .ap .boards .bcard { grid-template-columns:30% minmax(0,1fr); gap:8px; }
}
@media (max-width:520px) { .ap .boards .bcards { grid-template-columns:1fr; } }
/* ── 형 12-16 「캠페인이랑 자유게임 선택하는거 너무 밋밋하게 등장함」: 두 유물이 어둠에서 차례로 떠오른다 · 뒤에 빛무리 · 고르면 다른 쪽은 물러나고 고른 쪽이 다가온다 */
.ap .front.boards.modes { isolation: isolate; }
/* 형 12-24 「뒤에 노란 큰 네모가 둥실 올라간다 · 까만 배경에 상단바는 또 포함 안 되면서」: 화면 가득한 빛무리 겹(::before)과 통째로 떠오르던 불티 겹(::after)을 뺐다 —
   넓은 겹이 띠 지며 네모로 보였고, 불투명한 위 띠만 따로 놀았다. 빛은 유물마다의 둥근 빛무리(.bmart::before)만 남긴다 · 위 띠는 바탕과 한 장 */
.ap .front.boards.modes .fhead { background: none; }
.ap .front.boards.modes .fhead h2 { animation: mtitle .9s cubic-bezier(.2, .9, .3, 1) both; }
.ap .boards .bmode { animation: mrise 1.1s cubic-bezier(.2, .9, .3, 1) .15s backwards; transition: opacity .4s ease, transform .5s cubic-bezier(.2, .9, .3, 1), filter .4s ease; }
.ap .boards .bmode.free { animation-delay: .45s; }
.ap .boards .bmart::before { content: ''; position: absolute; inset: 8%; z-index: -1; border-radius: 50%; background: radial-gradient(circle, #ffcf7a66, #c8822a22 45%, transparent 70%); filter: blur(10px); animation: mglow 3.6s ease-in-out 1.2s infinite alternate, mfade 1s ease-out .6s both; }
.ap .boards .bmode.free .bmart::before { background: radial-gradient(circle, #9fe0ff55, #3a7aa022 45%, transparent 70%); animation-delay: 1.5s, .9s; }
.ap .boards .bmode:hover .bmart::before, .ap .boards .bmode.go .bmart::before { inset: -2%; filter: blur(14px) brightness(1.4); }
.ap .boards .bmtx { animation: mfade .8s ease-out .9s both; }
.ap .boards .bmode.free .bmtx { animation-delay: 1.15s; }
.ap .boards .bmtx b { letter-spacing: .14em; }
.ap .boards .bmodes.pick-campaign .bmode.free, .ap .boards .bmodes.pick-free .bmode.campaign { opacity: 0; transform: scale(.88); filter: brightness(.3) blur(3px); }
.ap .boards .bmodes.pick-campaign .bmode.campaign { transform: translateX(25%) scale(1.08); }
.ap .boards .bmodes.pick-free .bmode.free { transform: translateX(-25%) scale(1.08); }
@keyframes mrise { 0% { opacity: 0; transform: translateY(46px) scale(.9); filter: brightness(0) blur(8px); } 55% { opacity: 1; filter: brightness(1.35) blur(0); } 100% { opacity: 1; transform: none; filter: none; } }
@keyframes mtitle { from { opacity: 0; letter-spacing: .5em; filter: blur(4px); } to { opacity: 1; filter: none; } }
@keyframes mglow { from { opacity: .55; transform: scale(.94); } to { opacity: 1; transform: scale(1.06); } }
@keyframes mfade { from { opacity: 0; } to { opacity: 1; } }
/* ── 형 12-16 「시나리오 고를때도 하나하나 연출 · 대충 웹페이지 처럼 리스트하지 말고」: 장마다 세로로 긴 그림 카드가 옆으로 늘어서 하나씩 올라온다 · 올리면 들리고 그림이 다가온다 */
.ap .boards:not(.modes) .bcards { display: flex; gap: clamp(10px, 1.6vw, 22px); overflow-x: auto; overflow-y: visible; scroll-snap-type: x proximity; padding: 14px 6px 22px; margin-top: clamp(4px, 1.5vh, 16px); scrollbar-width: thin; scrollbar-color: #8a6a3a transparent; }
.ap .boards:not(.modes) .bcard { position: relative; flex: 0 0 clamp(168px, 21vw, 260px); height: clamp(230px, 62vh, 460px); display: block; padding: 0; border: 0; border-radius: 4px; overflow: hidden; scroll-snap-align: start; background: #0c0a08;
  box-shadow: 0 12px 26px #000c, 0 0 0 1px #6b5432; animation: ccin .75s cubic-bezier(.2, .9, .3, 1) calc(var(--i, 0) * 110ms + 150ms) backwards; transition: transform .3s cubic-bezier(.2, .9, .3, 1.2), box-shadow .3s ease; }
.ap .boards:not(.modes) .bcard:hover, .ap .boards:not(.modes) .bcard:focus-visible { background: #0c0a08; transform: translateY(-8px); box-shadow: 0 18px 34px #000d, 0 0 0 2px #e8c46a, 0 0 26px #e8c46a55; outline: none; }
.ap .boards:not(.modes) .bcard .bth { position: absolute; inset: 0; width: auto; height: 100%; aspect-ratio: auto; transition: transform 1.2s cubic-bezier(.2, .8, .3, 1), filter .4s ease; filter: brightness(.82); }
.ap .boards:not(.modes) .bcard:hover .bth, .ap .boards:not(.modes) .bcard:focus-visible .bth { transform: scale(1.08); filter: brightness(1); }
.ap .boards:not(.modes) .bcard::before { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; background: linear-gradient(180deg, #0008 0%, transparent 22%, transparent 42%, #0b0906e8 78%, #0b0906 100%); }
.ap .boards:not(.modes) .bcard .btitle { position: absolute; left: 0; right: 0; bottom: 0; z-index: 2; padding: 0 clamp(10px, 1.2vw, 16px) clamp(12px, 2.4vh, 20px); text-align: center; justify-items: center; gap: clamp(2px, .8vh, 6px); }
.ap .boards:not(.modes) .bcard .btitle small { order: -1; font-size: clamp(11px, 1.9vh, 13px); letter-spacing: .28em; color: #e8c46a; text-shadow: 0 1px 3px #000; }
.ap .boards:not(.modes) .bcard .btitle b { font-size: clamp(18px, 4.4vh, 28px); line-height: 1.2; color: #fff3d8; text-shadow: 0 2px 8px #000, 0 0 18px #0009; }
.ap .boards:not(.modes) .bcard .btitle > span { font-size: clamp(11px, 1.9vh, 13px); color: #d7c8a8; text-shadow: 0 1px 3px #000; }
.ap .boards:not(.modes) .bcard .btitle > span::before { content: ''; display: block; width: 36px; height: 1px; margin: 0 auto clamp(3px, .8vh, 6px); background: linear-gradient(90deg, transparent, #e8c46a, transparent); }
.ap .boards:not(.modes) .bcard .btitle em { font-size: 11.5px; color: #e6c890; }
.ap .boards:not(.modes) .bcard .cleared { z-index: 3; width: clamp(34px, 7vh, 48px); right: 8px; top: 8px; }
.ap .boards:not(.modes) .bcard.locked .bth { filter: grayscale(.85) brightness(.4); }
.ap .boards:not(.modes) .bcard.locked .btitle b { color: #b9ad94; }
.ap .boards:not(.modes) .bcard.locked.lk-why .btitle em { color: #ffe2a0; text-shadow: 0 0 8px #e8b24a; }
.ap .boards:not(.modes) .bcard.locked::after { content: '🔒'; position: absolute; left: 50%; top: 38%; z-index: 2; transform: translate(-50%, -50%); font-size: clamp(22px, 5vh, 34px); opacity: .85; filter: grayscale(1) drop-shadow(0 2px 4px #000); }
.ap .boards:not(.modes) .future-chapters { margin-top: 2px; animation: mfade .8s ease-out 1s both; }
/* 큰 화면(PC · 스팀) — 카드를 키우고 위아래 가운데에 놓는다 */
@media (min-width: 1200px) and (min-height: 680px) {
  .ap .front.boards { display: flex; flex-direction: column; }
  .ap .front.boards > * { flex-shrink: 0; }
  .ap .boards .bmodes { margin-block: auto; }
  .ap .boards .bmart { width: min(100%, 58vh, 660px); }
  .ap .boards:not(.modes) .bcards { margin-block: auto; }
  .ap .boards:not(.modes) .bcard { flex-basis: clamp(260px, 19vw, 400px); height: clamp(440px, 68vh, 760px); }
  .ap .boards:not(.modes) .bcard .btitle small, .ap .boards:not(.modes) .bcard .btitle > span, .ap .boards:not(.modes) .bcard .btitle em { font-size: clamp(13px, 1.7vh, 17px); }
  .ap .boards:not(.modes) .bcard .btitle b { font-size: clamp(28px, 3.6vh, 40px); }
  .ap .boards .future-chapters strong, .ap .boards .future-chapter { font-size: 15px; }
}
@keyframes ccin { 0% { opacity: 0; transform: translateY(60px) rotateX(18deg); filter: brightness(0); } 60% { opacity: 1; filter: brightness(1.25); } 100% { opacity: 1; transform: none; filter: none; } }
@media (prefers-reduced-motion: reduce) {
  .ap .boards .bmart::before { animation: none; }
  .ap .boards .bmode, .ap .boards:not(.modes) .bcard { animation-duration: .01s; animation-delay: 0s; }
}
.ap .prologue .pgoal .gl .gch, .ap .front .pgoal .gl .gch { display: block; font-size: clamp(15px, 1.8vw, 18px); letter-spacing: .12em; color: #8a5a2a; margin-bottom: 10px; }
/* 나라 고르기 — 옛 .choose 와 같은 카드 · 휘장(이 나라로 이겼다)은 단계따라 구리 → 은 → 금 → 붉은 금 */
.ap .front .wonb { margin-left: auto; display: inline-flex; flex-direction: column; align-items: center; line-height: 1; }
.ap .front .wonb i { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; font: 700 17px / 1 'Gowun Batang', serif; font-style: normal; color: #1a120a; background: radial-gradient(circle at 35% 30%, #fff8, transparent 55%), var(--tc, #b08a52); box-shadow: 0 0 0 2px #0009, 0 0 10px var(--tc, #b08a52); }
.ap .front .wonb small { margin-top: 1px; font-size: 11px; font-weight: 700; color: #e8c070; white-space: nowrap; }
.ap .front .wonc { margin-left: auto; font-size: 13px; color: #e8c070; }
/* 자세히 */
.ap .front .dcard { display: grid; grid-template-columns: minmax(0,.8fr) minmax(0,1.4fr); gap: clamp(14px,3vw,36px); max-width: 900px; margin: 16px auto; padding: 0 16px 16px; }
.ap .front .dsummary, .ap .front .dsetup { min-width: 0; }
.ap .front .didentity { display: flex; flex-direction: column; gap: 10px; }
.ap .front .dsummary .blurb { margin: 10px 0; }
.ap .front .dsummary .dface { display: block; width: min(100%,230px); }
@media (orientation: landscape) and (max-height: 520px) {
  .ap .front.detail .dcard { margin: 6px auto; padding-inline: max(12px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right)); }
  .ap .front.detail .didentity { gap: 5px; }
  .ap .front.detail .dsummary .dface { width: auto; height: clamp(72px,29dvh,145px); max-width: 100%; }
  .ap .front.detail .dem { width: 28px; height: 28px; }
  .ap .front.detail .dn b { font-size: 19px; }
  .ap .front.detail .dn span, .ap .front.detail .blurb { font-size: 12px; }
  .ap .front.detail .dextras { display: none; }
}
@media (orientation: portrait) {
  .ap .front .dcard { grid-template-columns: 1fr; }
  .ap .front .didentity { flex-direction: row; align-items: center; }
  .ap .front .dsummary .dface { width: 90px; }
  .ap .front .dextras { display: none; }
}
.ap .front .dface { width: min(260px, 70vw); aspect-ratio: 1; object-fit: cover; object-position: top; border-radius: 18px; border: 1px solid var(--line); animation: tv .9s ease-out both; }
.ap .front .dn { display: flex; align-items: center; gap: 10px; }
.ap .front .dn b { display: block; font-family: 'Gowun Batang', serif; font-size: 26px; color: var(--gold); } .ap .front .dn span { font-size: 13px; color: #a89c84; }
.ap .front img.dem { width: 54px; height: 54px; } .ap .front .blurb { font-size: 14px; line-height: 1.6; }
.ap .front .src { font-size: 12px; color: #8f8778; } .ap .front .hard { color: #e0a080; font-size: 13px; }
/* 서막 */
/* 서막은 검은 화면에서 시작한다 — 한지가 깔리기 전에 지도가 비치지 않게 (형 10-23: "맵이 잠깐 보였다가 페이드인") */
.ap .plbox:has(> .prologue:not(.out))::before { content: ''; position: absolute; inset: 0; z-index: 69; background: #000; }
.ap .prologue { position: absolute; inset: 0; z-index: 70; display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 20px 18px;
  background: #e9dfc6 url('__ART__map-world/hanji.webp') center / 520px; color: #2a1d10; animation: plin 1.4s ease-in .3s both; }
/* 바탕은 첫 장에서만 서서히 — 다음 장은 바로 깔린다 (바꿀 때마다 판이 비쳐 보였다 — 형: "다음 누를때마다 자꾸 게임화면 잠깐 나옴"). 글자는 장마다 먹물처럼 번진다 */
.ap .prologue:not(.s0) { animation: none; }
.ap .prologue.out { animation: plout 1.1s ease-in forwards; pointer-events: none; }
@keyframes plin { from { opacity: 0; } to { opacity: 1; } } @keyframes plout { to { opacity: 0; transform: scale(1.04); filter: blur(4px); } }
.ap .prologue .pin { max-width: 680px; width: 100%; font-family: 'Gowun Batang', serif; word-break: keep-all; overflow-wrap: anywhere; } /* 낱말 가운데서 줄이 갈리지 않게 (북 / 옥저) */
.ap .prologue p { margin: 0 0 14px; line-height: 1.75; font-size: clamp(16px, 2.1vw, 21px); opacity: 0; animation: ink 1.2s ease-out forwards; }
.ap .prologue .pera .l1 { font-size: clamp(26px, 3.6vw, 40px); font-weight: 700; } .ap .prologue .pera .l2 { animation-delay: .9s; } .ap .prologue .pera .l3 { animation-delay: 2s; } .ap .prologue .pera .l4 { animation-delay: 3.4s; color: #7a1f10; }
@keyframes ink { from { opacity: 0; filter: blur(3px); transform: translateY(6px); } to { opacity: 1; filter: none; transform: none; } }
/* 서막 옛 지도 (oldMapHtml) — 한지 빛 · 가장자리 어둠 · 온 땅에서 이 판의 땅으로 */
/* 끝나지 않은 판 — 불러오기 창 맨 위 작은 줄들 (형 10-25 · 10-28 첫 화면에서 옮김) */
.ap .saveov .slots { display: flex; flex-direction: column; gap: 4px; width: 100%; margin: 0 0 12px; }
.ap .saveov .slh, .ap .saveov .svh { color: #e8d8b0; font-size: 12.5px; text-align: left; }
.ap .saveov .slot { display: flex; gap: 4px; }
.ap .saveov .slotgo { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px; border: 1px solid #6a5236; background: #1c1610d8; color: #f0e2c0; font: inherit; text-align: left; cursor: var(--cur-ptr, pointer); }
.ap .saveov .slotgo span { display: flex; flex-direction: column; min-width: 0; } .ap .saveov .slotgo small { color: #cbbf9f; font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .saveov .slotgo .cem { width: 26px; height: 26px; flex: none; }
.ap .saveov .slotx { flex: none; padding: 0 10px; border-radius: 10px; border: 1px solid #5a4630; background: #1c1610c0; color: #b8a888; font: inherit; font-size: 12px; cursor: var(--cur-ptr, pointer); }
.ap .saveov .slotx.armed { background: #5a1a12; border-color: #c05040; color: #ffd8c8; }
.ap .prologue .pmap { position: relative; width: min(100%, calc(42vh * 1.6)); aspect-ratio: 16 / 10; margin: 0 auto 16px; overflow: hidden; border-radius: 6px; box-shadow: 0 0 0 1px #6a4a2a88, 0 10px 30px #2a1d1066; background: #c8b088; animation: ink 1s ease-out both; }
.ap .prologue .pmw { position: absolute; left: 0; top: 0; width: 100%; aspect-ratio: 1600 / 1559; transform-origin: 0 0; animation: 7s cubic-bezier(.45, 0, .25, 1) .4s both; }
.ap .prologue .pmw img { display: block; width: 100%; height: auto; filter: sepia(.35) saturate(.9) contrast(1.08); }
.ap .prologue .pmap::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 50%, #0000 60%, #3a241066 100%), url(__ART__map-world/hanji.webp) center / cover; mix-blend-mode: multiply; opacity: .35; } /* 한지 결은 옅게 — .85 는 지도를 뿌옇게 덮었다 */
.ap .prologue .pold { position: absolute; transform: translate(-50%, -50%); font-family: var(--display); font-weight: 400; font-size: 2.4vw; letter-spacing: .5em; color: #5a2a10aa; text-shadow: 0 0 6px #f0e0c0; white-space: nowrap; pointer-events: none; }
.ap .prologue .pring { position: absolute; left: 50%; top: 50%; width: 22%; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; border: 3px solid #b0281a; box-shadow: 0 0 0 2px #f0d8a088, 0 0 22px #b0281a99, inset 0 0 18px #f0d8a055; opacity: 0; animation: pring 1.2s ease-out 6.6s both, pglow 2.4s ease-in-out 7.8s infinite; z-index: 2; }
@keyframes pglow { 50% { box-shadow: 0 0 0 3px #f0d8a0aa, 0 0 34px #d0402acc, inset 0 0 24px #f0d8a077; } }
@keyframes pring { from { opacity: 0; scale: 1.8; } to { opacity: 1; scale: 1; } }
.ap .prologue .pmname { position: absolute; left: 50%; top: calc(50% + 13%); transform: translateX(-50%); z-index: 2; padding: 2px 12px; border-radius: 4px; background: #f3e6c8e8; border: 1px solid #7a4a20; color: #4a1f0a; font-family: var(--display); font-weight: 400; font-size: clamp(14px, 2.2vw, 19px); white-space: nowrap; opacity: 0; animation: ink .8s ease-out 7s both; }
@media (prefers-reduced-motion: reduce) { .ap .prologue .pmw { animation-duration: .01s; animation-delay: 0s; } .ap .prologue .pring, .ap .prologue .pmname { animation-delay: 0s; } }
.ap .prologue .pyou { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; justify-content: center; }
.ap .prologue .pface { width: min(220px, 56vw); aspect-ratio: 1; object-fit: cover; object-position: top; border-radius: 50%; border: 3px solid #2a1d10; box-shadow: 0 6px 30px #2a1d1055; animation: ink 1s ease-out both; }
.ap .prologue .pt { flex: 1; min-width: 220px; } .ap .prologue .pt > b { font-size: 30px; display: inline-block; vertical-align: middle; margin-left: 6px; }
.ap .prologue img.pem { width: 48px; height: 48px; vertical-align: middle; } .ap .prologue .pt > span { display: block; color: #6a5634; margin: 2px 0 8px; }
.ap .prologue .pt p { animation-delay: .5s; font-size: 15px; } .ap .prologue .who { animation-delay: .3s !important; }
.ap .prologue .pgoal .gl { font-size: clamp(20px, 2.6vw, 28px); text-align: center; } .ap .prologue .pgoal .gl b { font-size: 1.6em; color: #7a1f10; } .ap .prologue .pgoal .gl small { font-size: 14px; color: #6a5634; }
.ap .prologue .ways { display: grid; gap: 10px; margin: 6px 0 14px; }
.ap .prologue .way { display: grid; grid-template-columns: 48px 56px 1fr; align-items: center; gap: 8px; opacity: 0; animation: ink 1s ease-out forwards; font-size: clamp(14px, 1.8vw, 17px); }
.ap .prologue .way:nth-child(1) { animation-delay: .6s; } .ap .prologue .way:nth-child(2) { animation-delay: 1.2s; } .ap .prologue .way:nth-child(3) { animation-delay: 1.8s; }
.ap .prologue .wic { width: 40px; height: 40px; } .ap .prologue .way b { font-size: 16px; }
.ap .prologue .wsub { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 4px; }
.ap .prologue .wsub i { display: inline-flex; align-items: center; gap: 4px; font-style: normal; font-size: 14px; color: #5a3a1a; }
.ap .prologue .wsi { width: 28px; height: 28px; }
.ap .prologue .ptip { font-size: 14px; text-align: center; animation-delay: 2.4s; color: #4a3a28; }
.ap .prologue .pnav { display: flex; align-items: center; gap: 10px; margin-top: 18px; }
.ap .prologue .pdots i { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #2a1d1033; margin: 0 3px; } .ap .prologue .pdots i.on { background: #7a1f10; }
/* 지도가 열린다 — 한지가 걷히고 본 땅이 번진다 */
.ap.opening .map { animation: mapin 2.4s cubic-bezier(.2, .8, .3, 1) both; }
@keyframes mapin { from { transform: scale(.82); filter: sepia(.6) brightness(1.15); } to { transform: none; filter: none; } }
.ap.opening .map svg mask g path { animation: rv 2.6s .3s ease-out both; }
/* 끝 */
/* 나라의 결 · 풍습 카드 */
.ap .kyeol { margin: 8px 0; display: flex; flex-direction: column; gap: 6px; }
.ap .kyeol .kl { margin: 0; font-size: 13px; color: #d8cfbd; } .ap .kyeol .kl b { color: var(--gold); margin-right: 4px; }
.ap .custs { display: flex; flex-wrap: wrap; gap: 6px; }
.ap .cust { position: relative; flex: 1 1 0; min-width: 76px; max-width: 140px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 7px 6px 6px; border-radius: 10px; background: #2a201599; border-bottom: 3px solid #c9a45a; cursor: var(--cur-ptr, pointer); -webkit-user-select: none; user-select: none; }
.ap .cust b { color: #f3d48a; font-size: 13px; line-height: 1.2; text-align: center; word-break: keep-all; }
.ap .cust .cuic { display: block; width: 36px; height: 36px; object-fit: contain; }
/* 누르면 뜬다는 표 — 귀퉁이 작은 물음 */
.ap .cust::after { content: '?'; position: absolute; top: 3px; right: 5px; font-size: 10px; font-weight: 800; color: #f3d48a99; }
.ap .cust:active { transform: scale(.96); }
.ap .cust.t-nation { border-bottom-color: #e0763a; background: #3a1f1299; } .ap .cust.t-nation b { color: #ffc28a; }
.ap .cust.t-land { border-bottom-color: #7fa86a; background: #1f2a1a99; } .ap .cust.t-land b { color: #cfe6a8; }
/* 풍습 말풍선 — 되는 것 초록 · 내주는 것 붉게 */
.ap .tipb.peekb .pd { color: #b4e6a0; margin-bottom: 4px; } .ap .tipb.peekb .pc { color: #ffab98; margin-bottom: 6px; } .ap .tipb.peekb .pp { font-size: 12px; color: #a89c84; margin: 0; }
.ap .carmy { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; padding: 5px 9px; border-radius: 10px; background: #1a1d2299; border-left: 3px solid #8a96a8; font-size: 12px; color: #c9cfd8; }
.ap .carmy b { color: #dfe5ee; } .ap .carmy .cmix { display: flex; flex-wrap: wrap; gap: 4px 10px; } .ap .carmy .cmix i { font-style: normal; display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; } .ap .carmy .cmi { width: 22px; height: 22px; object-fit: contain; }
/* 서막 둘째 장은 밝은 한지 위 — 결의 한 줄은 먹빛으로, 카드는 짙게 */
.ap .prologue .kyeol .kl { color: #4a3826; } .ap .prologue .kyeol .kl b { color: #7a1f10; }
.ap .prologue .cust { background-color: #2a2015ee; } .ap .prologue .carmy { text-align: left; } .ap .prologue .cust.t-nation { background-color: #3a1f12ee; } .ap .prologue .cust.t-land { background-color: #1f2a1aee; } .ap .prologue .carmy { background-color: #1a1d22ee; }
/* 서막이 화면보다 길면 — 가운데 맞춤이면 위(초상)와 아래(단추)가 같이 잘렸다. 넘치면 위에서부터 놓이고 굴러간다 (형 11-01: "정보가 너무 많을 때 화면 넘쳐버리는데") */
.ap .prologue { justify-content: safe center; overflow-y: auto; overscroll-behavior: contain; }
/* 서막은 폰 크기로 짜였다 — 큰 화면에서는 통째로 키운다 (12-24 · 1600×900 에서 가운데 조각만 남았다) */
@media (min-width: 1200px) and (min-height: 700px) { .ap .prologue > .pin, .ap .prologue > .pnav { zoom: 1.15; } }
@media (min-width: 1500px) and (min-height: 860px) { .ap .prologue > .pin, .ap .prologue > .pnav { zoom: 1.4; } }
@media (min-width: 1800px) and (min-height: 1000px) { .ap .prologue > .pin, .ap .prologue > .pnav { zoom: 1.65; } }
/* 폰 — 나라 소개 장을 촘촘히: 초상은 화면 높이 몫으로 · 글자·풍습 카드는 한 단계 작게 */
@media (max-width: 640px) {
  .ap .prologue { padding: 12px 14px; }
  .ap .prologue .pyou { gap: 6px; flex-direction: column; }
  .ap .prologue .pyou .pface { width: min(140px, 36vw, 16vh); }
  .ap .prologue .pt { min-width: 0; width: 100%; }
  .ap .prologue .pt > b { font-size: 24px; } .ap .prologue img.pem { width: 36px; height: 36px; }
  .ap .prologue .pt > span { margin: 0 0 4px; font-size: 13px; }
  .ap .prologue .pt p { font-size: 13.5px; line-height: 1.55; margin: 0 0 8px; }
  .ap .prologue .kyeol .kl { font-size: 13px; line-height: 1.5; }
  .ap .prologue .cust { padding: 6px 4px 5px; min-width: 70px; }
  .ap .prologue .cust b { font-size: 12.5px; } .ap .prologue .cust .cuic { width: 32px; height: 32px; }
  .ap .prologue .carmy { font-size: 11.5px; padding: 4px 8px; }
  .ap .prologue .pnav { margin-top: 10px; }
}
/* 승리 목표 — 도장 찍듯 내려앉는 판 · 붉은 띠 「승리 목표」 · 자유 판은 넷을 한 줄씩 (형 10-29: "무조건 읽게끔") */
.ap .prologue .pgoal .gbox { position: relative; box-sizing: border-box; width: min(100%, 640px); margin: 0 auto 16px; padding: 12px 14px 12px; border: 3px double #7a1f10; background: #f6ead0e6; box-shadow: 0 6px 18px #0005; text-align: center; animation: gstamp .55s cubic-bezier(.2,.9,.3,1.3) .1s both; }
.ap .prologue .pgoal .gtag { display: inline-block; padding: 3px 16px; background: #7a1f10; color: #fff3d6; font-weight: 800; letter-spacing: .3em; font-size: 14px; margin-bottom: 8px; }
.ap .prologue .pgoal .gch { display: block; font-size: 14px; letter-spacing: .1em; color: #8a5a2a; margin-bottom: 4px; }
.ap .prologue .pgoal .gone { margin: 2px 0 8px; font-size: clamp(18px, 2.4vw, 24px); font-weight: 800; color: #3a2412; word-break: keep-all; }
.ap .prologue .pgoal .gone.big { font-size: clamp(22px, 3.2vw, 32px); line-height: 1.35; } .ap .prologue .pgoal .gone b { color: #7a1f10; font-size: 1.3em; }
.ap .prologue .pgoal .gpaths { list-style: none; margin: 0 auto; padding: 0; display: grid; gap: 6px; text-align: left; }
.ap .prologue .pgoal .gpaths li { display: grid; grid-template-columns: 34px auto minmax(0, 1fr); align-items: center; gap: 8px; padding: 6px 8px; background: #fff8e6b3; border-left: 4px solid #7a1f10; animation: gin .4s ease-out var(--d, 0s) both; }
.ap .prologue .pgoal .gpaths .gpi { width: 32px; height: 32px; object-fit: contain; } .ap .prologue .pgoal .gpaths li > b { color: #7a1f10; font-size: 16px; white-space: nowrap; }
.ap .prologue .pgoal .gpaths li > span { font-size: 13.5px; line-height: 1.4; color: #3a2412; word-break: keep-all; overflow-wrap: anywhere; } .ap .prologue .pgoal .gpaths li > span b { color: #7a1f10; }
.ap .prologue .pgoal .glose { margin: 8px 0 0; font-size: 13.5px; font-weight: 700; color: #7a1f10; }
.ap .prologue .pgoal:not(:has(.gbox)) .ways { gap: clamp(10px, 6.6vh, 38px); margin: clamp(6px, 3.4vh, 20px) 0 clamp(8px, 4.4vh, 26px); }
.ap .prologue .pgoal:not(:has(.gbox)) .wsub { font-size: clamp(12px, 3.2vh, 15px); }
.ap .prologue .pgoal:not(:has(.gbox)) .wsi { width: clamp(16px, 4.4vh, 22px); height: clamp(16px, 4.4vh, 22px); }
.ap .prologue .pgoal:not(:has(.gbox)) .glose.big { font-size: clamp(18px, 5.4vh, 26px); }
.ap .prologue .pgoal:not(:has(.gbox)) .way { grid-template-columns: clamp(40px, 11vh, 60px) max-content minmax(0, 1fr); gap: clamp(8px, 1.4vw, 14px); font-size: clamp(14px, 3.9vh, 18px); }
.ap .prologue .pgoal:not(:has(.gbox)) .wic { width: clamp(38px, 10vh, 56px); height: clamp(38px, 10vh, 56px); }
.ap .prologue .pgoal:not(:has(.gbox)) .way b { font-size: clamp(17px, 5vh, 24px); color: #7a1f10; }
.ap .prologue .pgoal .glose.big { margin: 0 0 12px; text-align: center; font-size: clamp(16px, 2.2vw, 20px); letter-spacing: .08em; }
/* 승리 카드 한 장 (형 12-16 「하나하나 임펙트있고 심플하게」) — 큰 원 안의 그림 · 붉은 먹 이름 · 한 줄 · 결 한 줄. 장마다 도장이 찍히고 옅은 금빛 테두리가 번진다 */
.ap .prologue .pwin { display: flex; flex-direction: column; align-items: center; text-align: center; gap: clamp(4px, 1.4vh, 12px); }
.ap .prologue .pwin .wcount { margin: 0; font-size: 14px; letter-spacing: .35em; color: #8a5a2a; animation: wfade .5s ease-out both; }
.ap .prologue .pwin .vcard { display: flex; flex-direction: column; align-items: center; gap: clamp(2px, 1vh, 8px); animation: wdrop .62s cubic-bezier(.2, 1.3, .35, 1) .08s both; }
.ap .prologue .pwin .wring { position: relative; display: grid; place-items: center; width: clamp(96px, 26vh, 168px); aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(circle, #fff6dc 0 52%, #e9c77a 53% 56%, #7a1f10 57% 61%, #f3e2b8 62%); box-shadow: 0 8px 22px #5a2a0a55, inset 0 0 0 2px #7a1f1044; }
.ap .prologue .pwin .wstamp { position: absolute; inset: -8%; border-radius: 50%; z-index: -1; pointer-events: none;
  border: 2px solid #b98b37; box-shadow: 0 0 18px #c6944b66; opacity: 0; animation: wstamp .65s ease-out .27s both; }
.ap .prologue .pwin .wbig { width: 64%; height: 64%; object-fit: contain; filter: drop-shadow(0 3px 4px #0005); }
.ap .prologue .pwin h3 { margin: clamp(2px, 1vh, 8px) 0 0; font-family: var(--display, 'Gowun Batang'), serif; font-size: clamp(30px, 8.5vh, 54px); line-height: 1.1; letter-spacing: .06em; color: #7a1f10; text-shadow: 0 2px 0 #fff8, 0 4px 14px #7a1f1033; }
.ap .prologue .pwin .wline { margin: 0; font-size: clamp(16px, 4.2vh, 23px); font-weight: 700; color: #3a2412; word-break: keep-all; animation: wfade .5s ease-out .45s both; }
.ap .prologue .pwin .wline b { color: #7a1f10; font-size: 1.15em; }
.ap .prologue .pwin .wflav { margin: 0; font-size: clamp(13px, 3.2vh, 16px); color: #8a5a2a; letter-spacing: .12em; animation: wfade .6s ease-out .7s both; }
.ap .prologue .pwin .wany { margin: clamp(2px, 1vh, 8px) 0 0; font-size: 13.5px; color: #6a5634; animation: wfade .6s ease-out .9s both; }
.ap .prologue .pwin .wany b { color: #7a1f10; }
@keyframes wdrop { 0% { opacity: 0; transform: scale(1.5) translateY(-8%); filter: blur(4px); } 60% { opacity: 1; filter: none; } 100% { opacity: 1; transform: none; } }
@keyframes wfade { from { opacity: 0; } to { opacity: 1; } }
@keyframes wstamp { 0% { opacity: 0; transform: scale(.84); } 25% { opacity: .55; } 100% { opacity: 0; transform: scale(1.25); } }
@media (prefers-reduced-motion: reduce) { .ap .prologue .pwin .wstamp { animation: none; } }

/* Landscape has room across the page even when the available height is small. */
.ap .prologue .pnav { flex: none; }
.ap .prologue .pnav .btn { min-height: 44px; }
.ap .prologue .pmname { inset: auto 8px 8px; width: max-content; max-width: calc(100% - 16px); box-sizing: border-box;
  margin-inline: auto; padding: 3px 8px; text-align: center; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }
@media (orientation: landscape) {
  .ap .prologue { padding: max(12px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right))
    max(12px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); }
  .ap .prologue .pin { max-width: 1080px; }
  .ap .prologue .pnav { margin-top: clamp(8px, 2vh, 16px); }
  .ap .prologue .pera { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 5fr); gap: clamp(16px, 4vw, 48px); align-items: center; }
  .ap .prologue .pera .pmap { width: min(100%, 80vh); margin: 0; justify-self: end; }
  .ap .prologue .pera p { margin: 0 0 clamp(5px, 1.8vh, 14px); line-height: 1.55; font-size: clamp(14px, 3.6vh, 22px); }
  .ap .prologue .pera p:last-child { margin-bottom: 0; }
  .ap .prologue .pera .l1 { line-height: 1.2; font-size: clamp(26px, 6.3vh, 42px); }
  .ap .prologue .pmname { font-size: clamp(12px, 2.7vh, 17px); }
  .ap .prologue .pyou { flex-flow: row nowrap; gap: clamp(14px, 3vw, 36px); max-width: 880px; margin: auto; }
  .ap .prologue .pyou .pface { width: min(25vw, 43vh, 220px); flex: none; }
  .ap .prologue .pt { min-width: 0; }
  .ap .prologue .pt p { margin-bottom: 6px; line-height: 1.4; }
  .ap .prologue .custs { gap: 4px; }
  .ap .prologue .cust { min-width: 60px; }
  .ap .prologue .pgoal { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 5fr); gap: 10px clamp(12px, 3vw, 32px); align-items: center; }
  .ap .prologue .pgoal:not(:has(.gbox)) { grid-template-columns: minmax(0, 1fr); max-width: 760px; margin: 0 auto; }
  .ap .prologue .pgoal .glose.big { margin: 0; }
  .ap .prologue .pgoal .gbox { margin: 0; padding: 8px; }
  .ap .prologue .pgoal .gpaths { gap: 3px; }
  .ap .prologue .pgoal .gpaths li { grid-template-columns: 22px auto minmax(0, 1fr); gap: 5px; padding: 3px 5px; }
  .ap .prologue .pgoal .gpaths .gpi { width: 22px; height: 22px; }
  .ap .prologue .pgoal .gpaths li > b { font-size: 13px; }
  .ap .prologue .pgoal .gpaths li > span { font-size: 12px; }
  .ap .prologue .pgoal .gone.big { font-size: clamp(17px, 4.4vh, 28px); }
  .ap .prologue .pgoal .gtag { margin-bottom: 4px; }
  .ap .prologue .ways { gap: 5px; margin: 0; }
  .ap .prologue .way { grid-template-columns: 28px max-content minmax(0, 1fr); gap: 5px; font-size: clamp(12px, 3vh, 15px); }
  .ap .prologue .way b { font-size: 14px; }
  .ap .prologue .wic { width: 26px; height: 26px; }
  .ap .prologue .wsub { gap: 2px 6px; margin-top: 2px; }
  .ap .prologue .wsub i { font-size: 12px; gap: 2px; }
  .ap .prologue .wsi { width: 19px; height: 19px; }
  .ap .prologue .ptip { grid-column: 1 / -1; margin: 0; line-height: 1.4; }
}
@media (orientation: landscape) and (max-height: 520px) {
  .ap .prologue {
    display: grid; grid-template-rows: minmax(0, 1fr) auto; justify-content: stretch; justify-items: center;
    padding-block: max(8px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-bottom));
    overflow: hidden;
  }
  .ap .prologue .pin { min-height: 0; max-height: 100%; overflow-y: auto; overscroll-behavior: contain; }
  .ap .prologue .pera :is(.pmap, p) { animation-name: prologue-fade; }
  @keyframes prologue-fade { from { opacity: 0; } to { opacity: 1; } }
  .ap .prologue .pnav { margin-top: 6px; }
  .ap .prologue .pyou .pface { width: min(23vw, 40vh); }
  .ap .prologue .pt > b { font-size: 23px; }
  .ap .prologue img.pem { width: 35px; height: 35px; }
  .ap .prologue .pt > span { font-size: 13px; margin-block: 1px 4px; }
  .ap .prologue .pt p { font-size: 13px; line-height: 1.35; margin: 0 0 5px; }
  .ap .prologue .kyeol { margin: 4px 0; gap: 4px; }
  .ap .prologue .kyeol .kl { font-size: 12px; line-height: 1.28; }
  .ap .prologue .cust { padding: 3px 5px; }
  .ap .prologue .cust b { font-size: 11px; }
  .ap .prologue .cust .cuic { width: 25px; height: 25px; }
  .ap .prologue .carmy { line-height: 1.2; padding: 3px 6px; }
  .ap .prologue .carmy .cmi { width: 16px; height: 16px; }
  .ap .prologue .pt .carried { gap: 4px; margin-top: 4px; }
  .ap .prologue .pt .carried img { width: 26px; height: 26px; }
  .ap .prologue .pgoal { row-gap: 5px; }
  .ap .prologue .pgoal .gbox { padding: 6px; }
  .ap .prologue .pgoal .gtag { padding: 2px 9px; font-size: 12px; }
  .ap .prologue .pgoal :is(.gone,.glose) { font-size: 12px; line-height: 1.35; margin: 3px 0 5px; }
  .ap .prologue .pgoal .gone.big { font-size: clamp(16px, 3.9dvh, 22px); }
  .ap .prologue .pgoal .gpaths li { grid-template-columns: 18px auto minmax(0, 1fr); }
  .ap .prologue .pgoal .gpaths .gpi { width: 18px; height: 18px; }
  .ap .prologue .pgoal .gpaths li > b { font-size: 12px; }
  .ap .prologue .pgoal .gpaths li > span { font-size: 11px; line-height: 1.3; }
  .ap .prologue .pgoal .way { font-size: 12px; }
  .ap .prologue .pgoal .wsub i { font-size: 11px; }
  .ap .prologue .pgoal .wsi { width: 16px; height: 16px; }
  .ap .prologue .pgoal .ptip { font-size: 12px; line-height: 1.28; }
}
@media (orientation: portrait) {
  .ap .prologue .pera .pmap { width: min(100%, 41vh); margin-bottom: 10px; }
  .ap .prologue .pera p { line-height: 1.5; margin-bottom: 8px; }
}
/* 장의 서막 = 대화 (형 12-07 「대화하는 느낌이라고 생각해?? ai슬롭」 · 「임진록2 도 이거보단 낫겠다」)
   한 번에 한 사람 · 말하는 사람은 크게 밝게, 듣는 사람은 어둡게 뒤로 · 초상은 틀 없이 배경 위에 선다 · 아래 이름패와 말 · 어디를 눌러도 다음 */
.ap .prologue.cinematic.talk { display: block; padding: 0; overflow: hidden; color: #f1e5c9; font-family: 'Gowun Batang', serif; word-break: keep-all;
  /* 바탕 장 그림은 한 겹 더 어둡게 (12-08 눈 검수 「바탕 속 인물이 앞 두 사람과 겹친다」 · 폰 그래픽 한도로 흐림 필터는 안 씀) */
  background: linear-gradient(180deg, #0b0a0aaa 0%, #0b0a0a66 38%, #0b0a0add 100%), var(--story-art) center 43% / cover; }
.ap .prologue.talk:not(.b0) { animation: none; }
.ap .prologue.talk[data-act] { cursor: var(--cur-ptr, pointer); }
.ap .prologue.talk .sfig { --fw: min(50vw, 94dvh); position: absolute; bottom: 0; z-index: 2; margin: 0; width: var(--fw); aspect-ratio: 1; pointer-events: none;
  transition: transform .35s ease, filter .35s ease; filter: brightness(.3) saturate(.45); transform: scale(.9); }
.ap .prologue.talk .sfig.l { left: calc(25vw - var(--fw) / 2); transform-origin: 0 100%; }
.ap .prologue.talk .sfig.r { right: calc(25vw - var(--fw) / 2); transform-origin: 100% 100%; }
.ap .prologue.talk .sfig.r img { transform: scaleX(-1); }
.ap .prologue.talk .sfig.on { z-index: 3; filter: none; opacity: 1; transform: scale(1.04); }
/* 바탕을 지운 초상은 아래만 흐리게 · 못 지운 초상(nocut)은 네모 바탕을 둥글게 번져 지운다 */
.ap .prologue.talk .sfig img { display: block; width: 100%; height: 100%; object-fit: cover;
  -webkit-mask-image: linear-gradient(180deg, #000 78%, transparent); mask-image: linear-gradient(180deg, #000 78%, transparent); }
.ap .prologue.talk .sfig img.nocut { -webkit-mask: radial-gradient(ellipse 50% 62% at 50% 44%, #000 50%, transparent 100%), linear-gradient(#0000, #000 16%); -webkit-mask-composite: source-in; mask: radial-gradient(ellipse 50% 62% at 50% 44%, #000 50%, transparent 100%), linear-gradient(#0000, #000 16%); mask-composite: intersect; }
/* 마지막 지령: 두 사람은 그대로 서 있고(얼굴이 보이게) 지령 상자는 대사 자리(아래)에 · 12-08 눈 검수 「목표 상자가 세 인물 얼굴을 통째로 가린다」 */
.ap .prologue.talk.ord .sfig { filter: brightness(.55) saturate(.7); }
.ap .prologue.talk .stitle { position: absolute; z-index: 4; top: max(12px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); text-align: center; pointer-events: none; text-shadow: 0 2px 8px #000; }
.ap .prologue.talk .stitle small { display: block; color: #f0cf98; font-size: clamp(13px, 3.2vh, 16px); letter-spacing: .1em; }
.ap .prologue.talk .stitle h2 { margin: 0; font-family: var(--display); font-weight: 400; font-size: clamp(16px, 4.2vh, 24px); color: #f6e7c4; }
.ap .prologue.talk .stitle.big h2 { font-size: clamp(20px, 6vh, 32px); }
.ap .prologue.talk .stitle.big { animation: ink 1.4s ease-out both; }
.ap .prologue.talk .sbox { position: absolute; z-index: 5; left: 50%; bottom: max(10px, env(safe-area-inset-bottom)); transform: translateX(-50%); width: min(880px, 76vw); box-sizing: border-box; cursor: var(--cur-ptr, pointer);
  padding: clamp(16px, 4.2vh, 26px) clamp(16px, 3vw, 30px) clamp(12px, 3.4vh, 22px); border: 1px solid #b98d56; border-radius: 3px;
  background: linear-gradient(180deg, #1d1512f2, #120d0bf7); box-shadow: 0 0 0 3px #120d0bcc, 0 10px 30px #000a; }
.ap .prologue.talk .sname { position: absolute; top: 0; transform: translateY(-58%); padding: 3px 16px 4px; border: 1px solid #b98d56; border-radius: 2px;
  background: linear-gradient(180deg, #5a3a1f, #33200f); color: #ffe1a3; font-size: clamp(14px, 3.6vh, 18px); letter-spacing: .06em; box-shadow: 0 2px 6px #000a; }
.ap .prologue.talk .sbox.l .sname { left: clamp(14px, 2.4vw, 26px); }
.ap .prologue.talk .sbox.r .sname { right: clamp(14px, 2.4vw, 26px); }
.ap .prologue.talk .sbox p { margin: 0; color: #f6ecd6; font-size: clamp(15px, 4.4vh, 22px); line-height: 1.55; }
.ap .prologue.talk .snext { position: absolute; right: 14px; bottom: 8px; width: 0; height: 0; border: 6px solid transparent; border-top: 8px solid #e7b874; border-bottom: 0; animation: snext 1s ease-in-out infinite; }
@keyframes snext { 50% { transform: translateY(4px); opacity: .55; } }
.ap .prologue.talk .sskip { position: absolute; z-index: 6; top: max(10px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); min-height: 36px; padding: 0 14px;
  border: 1px solid #f0dcaf55; border-radius: 18px; background: #0d0a09b3; color: #e9d7b3; font: inherit; font-size: 13px; cursor: var(--cur-ptr, pointer); }
.ap .prologue.talk .sorder { position: absolute; z-index: 5; inset: auto 0 max(10px, env(safe-area-inset-bottom)); margin: 0 auto; height: fit-content; max-height: calc(100% - 90px); overflow: hidden; width: min(520px, 62vw); box-sizing: border-box; text-align: center;
  padding: clamp(14px, 4vh, 26px) clamp(16px, 3vw, 28px); border: 1px solid #b98d56; background: #160f0cf2; box-shadow: 0 0 0 3px #120d0bcc, 0 14px 40px #000c; animation: ink .8s ease-out both; }
.ap .prologue.talk .sorder small { color: #f0cf98; letter-spacing: .12em; font-size: clamp(13px, 3.2vh, 16px); }
.ap .prologue.talk .sorder strong { display: block; margin: 4px 0 6px; color: #ffdd9b; font-size: clamp(17px, 4.8vh, 25px); line-height: 1.3; word-break: keep-all; text-wrap: balance; font-weight: 400; font-family: var(--display); }
.ap .prologue.talk .sorder p em { margin-right: 4px; color: #f0cf98; font-style: normal; }
.ap .prologue.talk .sorder p { margin: 0 0 clamp(10px, 3vh, 18px); font-size: clamp(13px, 3.4vh, 16px); line-height: 1.5; color: #eadcc0; }
@media (orientation: portrait) {
  .ap .prologue.talk .sfig { --fw: 60vw; }
  .ap .prologue.talk .sbox { width: 92vw; }
}
@media (prefers-reduced-motion: reduce) { .ap .prologue.talk .snext { animation: none; } }
@keyframes gstamp { from { opacity: 0; transform: scale(1.25); } to { opacity: 1; transform: none; } }
@keyframes gin { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .ap .prologue .pgoal .gbox, .ap .prologue .pgoal .gpaths li { animation: none; } }
.ap .carmy b { color: #dfe6f0; font-size: 13px; } .ap .carmy .cmix { display: flex; flex-wrap: wrap; gap: 4px; } .ap .carmy .cmix i { font-style: normal; padding: 0 6px; border-radius: 8px; background: #ffffff12; }
.ap .front-end .stats { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin: 8px 0; }
.ap .front-end .stats span { min-width: 64px; padding: 6px 8px; border-radius: 10px; background: #ffffff0d; text-align: center; font-size: 12px; color: #a89c84; }
.ap .front-end .stats b { display: block; font-size: 20px; color: var(--gold); }
.ap .front-end .chron { text-align: left; margin: 10px 0; padding: 6px 12px; border-radius: 12px; background: #ffffff08; }
.ap .front-end .chron > summary { cursor: var(--cur-ptr, pointer); color: var(--gold); font-weight: 700; padding: 4px 0; } .ap .front-end .chron > summary small { color: var(--mute); font-weight: 500; }
.ap .front-end .gains { display: flex; flex-direction: column; gap: 6px; margin: 10px 0; }
.ap .front-end .gains > * { margin: 0; }
/* 큰 단추(다음 · 새 게임)는 화면 아래 붙박이 — 승리 화면에서 「다음: 1:1」이 화면 밖(y=918)이었다 (긴급 위원회 11-04) */
.ap .front-end .enddock { position: sticky; bottom: 0; z-index: 7; margin: 0 !important; padding: 8px 16px calc(8px + env(safe-area-inset-bottom, 0px)); background: linear-gradient(#0b0d1100, #0b0d11 26%); animation: bkin .7s ease-out calc(var(--n) * (4.2s - .9s) + 1.2s) both; }
.ap .front-end .enddock .ebmain { width: min(100%, 640px); margin: 0 auto; }
@media (orientation: landscape) { .ap .front-end .enddock .ebmain:has(> .btn + .btn) { grid-template-columns: 1.4fr 1fr; } .ap .front-end .enddock .ebmain:has(> .btn + .btn + .btn) { grid-template-columns: minmax(0, 1.25fr) minmax(0, 1.25fr) minmax(0, .8fr); } .ap .front-end .enddock .ebmain:has(> .btn + .btn + .btn) .btn { min-width: 0; white-space: normal; word-break: keep-all; font-size: 14px; line-height: 1.2; padding-left: 10px; padding-right: 10px; } .ap .front-end .enddock .demoend { grid-column: 1 / -1; } }
/* 나라 정하기 (12-07): 판 그림 위에 군주를 세우고 오른쪽에 결·칭호 · 시작 단추는 아래 붙박이 */
.ap .front.detail.stage { overflow: hidden; background: #0b0a0a; }
.ap .front.detail.stage::before { content: ''; position: absolute; inset: 0; background: var(--board-art) center 40% / cover; opacity: .85; }
.ap .front.detail.stage::after { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(90deg, #0b0a0a00 0%, #0b0a0a33 28%, #0b0a0a82 54%, #0b0a0ac7 100%), linear-gradient(0deg, #0b0a0aa0 0%, #0b0a0a00 32%); }
.ap .front.detail.stage .fhead { position: absolute; top: 0; left: 0; z-index: 4; background: none; padding: calc(10px + env(safe-area-inset-top)) max(14px, env(safe-area-inset-left)); }
.ap .front.detail.stage .dfig { --fw: min(50vw, 100dvh); position: absolute; z-index: 1; margin: 0; bottom: 0; left: max(0px, calc(25vw - var(--fw) / 2)); width: var(--fw); aspect-ratio: 1; animation: tv .9s ease-out both; }
.ap .front.detail.stage .dfig img { display: block; width: 100%; height: 100%; object-fit: cover; filter: drop-shadow(0 0 6px #0008);
  -webkit-mask: linear-gradient(180deg, #000 74%, transparent), linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent); -webkit-mask-composite: source-in; mask: linear-gradient(180deg, #000 74%, transparent), linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent); mask-composite: intersect; }
.ap .front.detail.stage .dfig img.nocut { -webkit-mask: radial-gradient(ellipse 50% 62% at 50% 44%, #000 50%, transparent 100%), linear-gradient(#0000, #000 16%); -webkit-mask-composite: source-in; mask: radial-gradient(ellipse 50% 62% at 50% 44%, #000 50%, transparent 100%), linear-gradient(#0000, #000 16%); mask-composite: intersect; }
.ap .front.detail.stage .dname { position: absolute; z-index: 2; left: max(14px, env(safe-area-inset-left)); bottom: calc(10px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 10px; text-shadow: 0 2px 10px #000, 0 0 3px #000; }
.ap .front.detail.stage .dname b { display: block; font-family: 'Gowun Batang', serif; font-size: clamp(26px, 8dvh, 52px); line-height: 1.05; color: var(--gold); }
.ap .front.detail.stage .dname span { display: block; font-size: clamp(12px, 3dvh, 15px); color: #e3d8c0; }
.ap .front.detail.stage .dname img.dem { width: clamp(38px, 11dvh, 70px); height: clamp(38px, 11dvh, 70px); filter: drop-shadow(0 2px 6px #000); }
.ap .front.detail.stage .dpanel { position: absolute; z-index: 2; right: max(14px, env(safe-area-inset-right)); top: calc(10px + env(safe-area-inset-top)); bottom: calc(clamp(62px, 13dvh + 14px, 80px) + 14px + env(safe-area-inset-bottom)); width: min(700px, 48vw);
  display: flex; flex-direction: column; justify-content: center; gap: clamp(4px, 1.4dvh, 10px); overflow: hidden; }
.ap .front.detail.stage .dpanel .blurb { margin: 0; font-size: clamp(13px, 3.3dvh, 18px); line-height: 1.55; color: #efe6d2; }
.ap .front.detail.stage .dtop { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: clamp(6px, 1.2dvh, 12px) clamp(12px, 1.4vw, 22px); }
.ap .front.detail.stage .dmap { grid-row: 1 / span 2; margin: 5px; } .ap .front.detail.stage .dtop > .dabout:first-child, .ap .front.detail.stage .dtop > .dabout:first-child + .dextras { grid-column: 1 / -1; }
.ap .front.detail.stage .dabout { min-width: 0; display: flex; flex-direction: column; gap: clamp(3px, 1dvh, 12px); }
.ap .front .reach { display: flex; flex-wrap: wrap; gap: 4px 10px; } .ap .front .reach .rchip { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: #d9ccb0; white-space: nowrap; } .ap .front .reach .rchip b { font-weight: 600; } .ap .front .reach .rchip em { font-style: normal; color: #ffd977; } .ap .front .reach .rchip.own em { color: #9fe08a; } .ap .front .reach .rci { width: 22px; height: 22px; object-fit: contain; } .ap .front.detail.stage .dextras { min-width: 0; }
.ap .front.detail.stage .dmap { position: relative; flex: none; width: clamp(104px, 31dvh, 300px); aspect-ratio: 1; overflow: hidden; border-radius: 6px; background: #c8b088; box-shadow: 0 0 0 1px #6a4a2a, 0 0 0 4px #17110c, 0 0 0 5px #a5824a, 0 10px 26px #000a; }
.ap .front.detail.stage .dmap > img { position: absolute; max-width: none; filter: sepia(.35) saturate(.9) contrast(1.08); }
.ap .front.detail.stage .dmap > s { position: absolute; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: #f6ead0; box-shadow: 0 0 0 1px #4a3018; }
.ap .front.detail.stage .dmap > b { position: absolute; z-index: 1; width: 0; height: 0; }
.ap .front.detail.stage .dmap > b > i { position: absolute; left: -7px; top: -7px; width: 14px; height: 14px; box-sizing: border-box; border-radius: 50%; background: #3f8fe0; border: 2px solid #fff; box-shadow: 0 0 0 1px #14304e, 0 1px 5px #000a; }
.ap .front.detail.stage .dmap > b > i::after { content: ''; position: absolute; inset: -9px; border-radius: 50%; border: 2px solid #3f8fe0; animation: dmping 1.9s ease-out infinite; }
.ap .front.detail.stage .dmap .dmf { position: absolute; left: 0; bottom: 8px; width: clamp(24px, 7dvh, 46px); height: clamp(24px, 7dvh, 46px); transform: translateX(-50%); filter: drop-shadow(0 2px 3px #000c); }
@keyframes dmping { from { transform: scale(.5); opacity: 1; } to { transform: scale(1.5); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .ap .front.detail.stage .dmap > b > i::after { animation: none; } }
/* 옆 나라 화살: 군주의 양옆 */
.ap .front.detail.stage .dturn { position: absolute; z-index: 3; top: 50%; width: clamp(44px, 5vw, 76px); height: clamp(84px, 26dvh, 190px); transform: translateY(-50%); display: grid; place-items: center; padding: 0; border: 0; background: none; color: #f3cf85; cursor: var(--cur-ptr, pointer); }
.ap .front.detail.stage .dturn.l { left: max(2px, env(safe-area-inset-left)); } .ap .front.detail.stage .dturn.r { left: calc(25vw + min(25vw, 50dvh) - clamp(40px, 4vw, 70px)); }
.ap .front.detail.stage .dturn svg { width: 44%; height: 56%; overflow: visible; fill: none; stroke: currentColor; stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 2px 2px #000) drop-shadow(0 0 7px #000c); transition: transform .14s, color .14s; }
.ap .front.detail.stage .dturn.l:is(:hover, :focus-visible) svg { transform: translateX(-5px); color: #fff0c4; } .ap .front.detail.stage .dturn.r:is(:hover, :focus-visible) svg { transform: translateX(5px); color: #fff0c4; }
.ap .front.detail.stage .dturn:active svg { transform: scale(.86); }
.ap .front.detail.stage .dname em { margin-left: 10px; font-style: normal; color: #f3cf85; }
.ap .front.detail.stage .fhead { display: flex; align-items: center; gap: 12px; }
.ap .front.detail.stage .bar { font-size: 13px; } .ap .front.detail.stage .bar i { color: #d9ccb0; } :root:lang(en) .ap .front.detail.stage .bar i { width: auto; min-width: 46px; padding-right: 5px; }
.ap .front.detail.stage .carmy { font-size: 13px; }
.ap .front.detail.stage .dpanel .src { margin: 0; font-size: 11px; color: #8f8778; }
.ap .front.detail.stage .dpanel .hard { margin: 0; }
.ap .front.detail.stage .dstart { position: absolute; z-index: 3; right: max(14px, env(safe-area-inset-right)); bottom: calc(10px + env(safe-area-inset-bottom)); width: min(700px, 48vw); padding: 0; }
.ap .front.detail.stage .dstart .btn { width: 100%; min-height: clamp(44px, 12dvh, 58px); justify-content: center; font-size: clamp(15px, 4dvh, 19px); letter-spacing: .08em; }
.ap .front.detail.stage .dstart .btn[disabled] { filter: grayscale(.85) brightness(.55); box-shadow: none; cursor: var(--cur-def, default); }
.ap .front.detail.stage .dstart .btn.ready { animation: dglow 2.4s ease-in-out infinite; }
@keyframes dglow { 50% { box-shadow: 0 0 0 1px #ffd27a, 0 0 22px #ffcc6a99; } }
/* 난세 칭호: 일곱 개를 한 줄 메달로 · 숫자 동그라미가 칭호마다 빛이 오른다 */
.ap .front.detail.stage .tierp { margin: 2px 0 0; gap: 3px; }
.ap .front.detail.stage .tierp > b { font-size: 13px; letter-spacing: .1em; }
.ap .front.detail.stage .tierp .tlist { grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; }
.ap .front.detail.stage .tierp .trow { align-items: center; text-align: center; min-height: 0; padding: 5px 2px 4px; border-radius: 10px; background: linear-gradient(180deg, #2a2218ee, #15110cee); }
.ap .front.detail.stage .tierp .trow .tierimg { width: clamp(22px, 6.4dvh, 56px); height: clamp(22px, 6.4dvh, 56px); object-fit: contain; margin-bottom: 1px; filter: drop-shadow(0 2px 2px #000a); }
.ap .front.detail.stage .tierp .trow.locked .tierimg { filter: grayscale(1) brightness(.55); }
.ap .front.detail.stage .tierp .trow b { font-size: clamp(12px, 3.3dvh, 15px); }
.ap .front.detail.stage .tierp .trow b span { font-size: 11px; }
.ap .front.detail.stage .tierp .trow small { font-size: 11.5px; color: #e6d6b4; }
.ap .front.detail.stage .tierp .trow.on { transform: translateY(-2px); }
/* 이 나라로 이긴 난이도 — 오른쪽 위 작은 ✓ (이름 옆 이긴 표와 같은 뜻) */
.ap .front.detail.stage .tierp .trow { position: relative; }
.ap .front.detail.stage .tierp .trow.won::after { content: '✓'; position: absolute; top: 2px; right: 4px; font: 700 12px / 1 sans-serif; color: #ffe39a; text-shadow: 0 1px 2px #000; }
.ap .front.detail.stage .tierp .texplain { min-height: 0; margin: 2px 0 0; }
.ap .front.detail.stage .dextras { display: block; }
@media (orientation: landscape) and (max-height: 440px) {
  .ap .front.detail.stage .dpanel .src, .ap .front.detail.stage .tierp .trow small { display: none; }
  .ap .front.detail.stage .dpanel .blurb { line-height: 1.35; }
  /* 폰: 고른 난이도의 풀이는 제목 옆에 · 자물쇠는 숫자 곁에 */
  .ap .front.detail.stage .tierp { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: baseline; gap: 2px 10px; } .ap .front.detail.stage .tierp .tlist { grid-row: 2; grid-column: 1 / -1; }
  .ap .front.detail.stage .tierp .texplain { grid-row: 1; grid-column: 2; margin: 0; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ap .front.detail.stage .tierp .trow { position: relative; padding: 4px 1px 3px; } .ap .front.detail.stage .tierp .trow b { white-space: nowrap; } .ap .front.detail.stage .tierp .trow .lk { position: absolute; top: 2px; right: 3px; font-size: 10px; } .ap .front.detail.stage .tierp .trow b span { white-space: normal; line-height: 1.15; }
  :root:lang(en) .ap .front.detail.stage .tierp .trow b { white-space: normal; font-size: 10.5px; line-height: 1.08; text-align: center; } :root:lang(en) .ap .front.detail.stage .tierp .trow { justify-content: flex-start; } :root:lang(en) .ap .front.detail.stage .tierp .trow b span { font-size: 10px; margin-top: 2px; }
  /* 폰: 지도 옆엔 결만, 풍습은 그 아래 한 줄 */
  .ap .front.detail.stage .dmap { grid-row: 1; width: clamp(88px, 27dvh, 118px); } .ap .front.detail.stage .dextras { grid-column: 1 / -1; }
  .ap .front.detail.stage .dextras :is(.carmy, .kl) { display: none; }
  .ap .front.detail.stage .custs { flex-wrap: nowrap; } .ap .front.detail.stage .cust { flex-direction: row; justify-content: center; max-width: none; gap: 5px; padding: 4px 6px 3px; } .ap .front.detail.stage .cust .cuic { width: 24px; height: 24px; } .ap .front.detail.stage .cust b { font-size: 12px; }
}
@media (orientation: portrait) {
  .ap .front.detail.stage { overflow-y: auto; display: flex; flex-direction: column; }
  .ap .front.detail.stage .fhead { position: relative; }
  .ap .front.detail.stage .dfig { --fw: min(70vw, 40dvh); position: relative; left: auto; margin: 0 auto; }
  .ap .front.detail.stage .dname { position: relative; left: auto; bottom: auto; margin: -40px 14px 6px; }
  .ap .front.detail.stage .dpanel { position: relative; inset: auto; width: auto; margin: 0 14px; overflow: visible; }
  .ap .front.detail.stage .tierp .tlist { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .ap .front.detail.stage .dstart { position: sticky; right: auto; bottom: 0; width: auto; margin: 10px 14px calc(10px + env(safe-area-inset-bottom)); }
}
.ap .front-end .endbtns { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
.ap .front-end .endbtns .ebmain { display: grid; gap: 8px; } .ap .front-end .endbtns .ebmain .btn { width: 100%; justify-content: center; font-size: 16px; padding-top: 6px; padding-bottom: 6px; }
.ap .front-end .endbtns .ebsub { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; } .ap .front-end .endbtns .ebsub .btn { width: 100%; justify-content: center; flex-direction: column; font-size: 13.5px; }
.ap .front-end .endbtns .ebsub .wide2 { grid-column: 1 / -1; }
.ap .front-end .efoot { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px 10px; margin-top: 14px; }
.ap .front-end .efoot .retainnote { margin: 0; font-size: 11.5px; text-align: center; }
/* 끝 화면 필름 — 검은 바탕에 한 장씩 떠올랐다 사라진다. 한 장 --film 초 (형: "너무빨라서 읽을수가 없음") */
/* 판 끝은 화면 전체 — 카드가 아니다 (형 10-23: "창이 화면 전체로 되어야 하는데 지금은 카드 팝업같이") */
.ap .modal:has(.front-end) { padding: 0; background: #000; }
.ap .mcard.front-end { width: 100%; max-width: none; height: 100%; max-height: none; border: 0; border-image: none; border-radius: 0; background: #0b0d10;
  padding: 0; }
.ap .front-end .after { max-width: 640px; margin: 0 auto; padding: 0 16px; }
.ap .front-end .btns .btn small { display: block; font-size: 11px; font-weight: 500; opacity: .85; }
.ap .front-end .clg.film { --film: ${FILM_S}s; position: relative; height: 74dvh; min-height: 300px; margin: 0 0 8px; overflow: hidden; background: #000; container-type: size;
  /* 그림이 도는 동안은 화면 끝까지 · 다 돌면 줄어 아래 글과 단추가 올라온다 (아래가 빈 검은 띠로 남았다 · 12-25) */
  animation: endfilm .8s cubic-bezier(.3, .7, .3, 1) calc(var(--n) * (4.2s - .9s) + 1.2s) backwards; }
@keyframes endfilm { from { height: 100dvh; } }
.ap .mcard.front-end { scrollbar-width: none; } .ap .mcard.front-end::-webkit-scrollbar { display: none; }
/* 영화관 띠 — 가로 그림을 16:9 띠 안에 통째로 · 세로 폰이면 위아래가 검고 자막은 아래 검은 띠에 (형 11-12) */
.ap .front-end .cp .cpband { position: absolute; inset: 0; margin: auto; width: min(100cqw, calc(100cqh * 16 / 9)); height: min(100cqh, calc(100cqw * 9 / 16)); overflow: hidden; }
@media (orientation: portrait) { .ap .front-end .clg.film { height: 62dvh; } }
/* 다 돈 뒤에 ‹ › — 지나간 장면을 다시 넘긴다 */
.ap .front-end .fnav { position: absolute; top: 50%; z-index: 6; width: 44px; height: 64px; margin-top: -32px; border: 1px solid #c9a45a88; border-radius: 12px; background: #0b0d10aa; color: #f3d48a;
  font-size: 34px; line-height: 1; cursor: var(--cur-ptr, pointer); opacity: 0; pointer-events: none; animation: fnav .5s ease-out calc(var(--n, 7) * (var(--film) - ${FILM_OVERLAP_S}s) + 2.4s) forwards; }
.ap .front-end .fnav.fprev { left: 10px; } .ap .front-end .fnav.fnext { right: 10px; }
@keyframes fnav { to { opacity: 1; pointer-events: auto; } }
.ap .modal.fast .front-end .fnav, .ap .front-end .clg.browse .fnav { animation: none; opacity: 1; pointer-events: auto; }
.ap .front-end .clg.browse .cp, .ap .front-end .clg.browse .cp img { animation: none !important; display: block !important; }
.ap .front-end .clg.browse .cp { opacity: 0; transition: opacity .35s ease; } .ap .front-end .clg.browse .cp.show { opacity: 1; z-index: 3; }
.ap .front-end .clg.browse .winfx { display: none; }
.ap .front-end .clg.browse .skip { display: block !important; top: 9%; right: 50%; transform: translateX(50%); color: #f3d48a; font-size: 13px; letter-spacing: .1em; }
.ap .modal.fast .front-end .winfx { --wd: 0s !important; }
.ap .front-end .clg.film::before, .ap .front-end .clg.film::after { content: ''; position: absolute; left: 0; right: 0; height: 7%; background: #000; z-index: 3; }
.ap .front-end .clg.film::before { top: 0; } .ap .front-end .clg.film::after { bottom: 0; }
.ap .front-end .clg.lose .cp img { filter: grayscale(.55) brightness(.8); }
.ap .front-end .cp { position: absolute; inset: 0; margin: 0; opacity: 0;
  animation: film var(--film) ease-in-out calc(var(--i) * (var(--film) - .9s) + .5s) both; }
.ap .front-end .cp img { display: block; width: 100%; height: 100%; object-fit: cover; animation: kenb var(--film) linear calc(var(--i) * (var(--film) - .9s) + .5s) both; }
.ap .front-end .cp.odd img { animation-name: kenb2; }
.ap .front-end .cp figcaption { position: absolute; left: 0; right: 0; bottom: 7%; padding: 40px 16px 14px; text-align: center; background: linear-gradient(#0000, #000d 60%);
  color: #f1e6cc; display: flex; flex-direction: column; align-items: center; gap: 3px; }
.ap .front-end .cp figcaption i { font-style: normal; color: #c9a45a; font-size: 12px; letter-spacing: .1em; }
.ap .front-end .cp figcaption span { font-family: 'Gowun Batang', serif; font-size: clamp(15px, 4vw, 21px); line-height: 1.4; text-shadow: 0 2px 6px #000; }
.ap .front-end .cp img.cpem { position: static; width: 34px; height: 34px; object-fit: contain; animation: none; filter: drop-shadow(0 2px 3px #000a); }
.ap .front-end .cp.last { z-index: 2; animation: cplast 1.8s ease-out calc(var(--i) * (var(--film) - .9s) + .5s) both; }
.ap .front-end .cp.last img { animation: none; }
.ap .front-end .cp.last b { font-family: 'Gowun Batang', serif; font-size: clamp(20px, min(5vw, 8cqh), 32px); line-height: 1.3; color: #f3d48a; text-shadow: 0 2px 8px #000; }
/* 자막은 그림 띠 폭 안에서 · 낱말 중간에서 안 끊고 줄을 고르게 (형 12-10 스크린샷: 마지막 장 제목이 그림 밖으로 나가고 「승리」 깃발 위를 지나갔다) */
.ap .front-end .cp figcaption { left: 50%; right: auto; width: min(100cqw, calc(100cqh * 16 / 9)); box-sizing: border-box; transform: translateX(-50%); word-break: keep-all; text-wrap: balance; }
.ap .front-end .cp figcaption :is(b, span) { max-width: 100%; }
/* 12-25 위쪽은 마지막 그림의 얼굴 자리였다 — 어둡게 비워 둔 아래 셋째 단, 제목 바로 위로 · 작게 */
.ap .front-end .clg .winfx { align-items: flex-end; padding-bottom: 30cqh; box-sizing: border-box; }
.ap .front-end .clg .winfx::before { background: radial-gradient(ellipse 42% 18% at 50% 60%, #0009, #0004 60%, #0000 85%); }
.ap .front-end .clg .winfx .wf-word .wf-logo { max-height: 26cqh; }
.ap .front-end .clg .winfx .wf-word b { font-size: min(20cqh, 18cqw); line-height: .9; }
.ap .front-end .after .mute img.cem { width: 26px; height: 26px; margin-right: 6px; vertical-align: middle; } /* 끝 화면은 .front 밖이라 .front img.cem(22px)이 안 걸려 문장이 그림 크기(100px)로 떠 글과 겹쳤다 */
.ap .front-end .clg .skip { position: absolute; right: 10px; top: 9%; z-index: 4; font-size: 11px; color: #ffffff80; }
.ap .front-end .after { animation: bkin .7s ease-out calc(var(--n) * (4.2s - .9s) + 1.2s) both; }
.ap .front-end .seal b { animation: sealin .42s cubic-bezier(.3, 1.5, .5, 1) calc(var(--n) * (4.2s - .9s) + 2.1s) both; } @keyframes sealin { 0% { opacity: 0; transform: scale(2.5) rotate(-9deg); } 55% { opacity: 1; } 100% { opacity: 1; transform: none; } }
.ap .modal.fast .front-end .seal b { animation-delay: .3s; } @media (prefers-reduced-motion: reduce) { .ap .front-end .seal b { animation: none; } }
@keyframes film { 0% { opacity: 0; } 18% { opacity: 1; } 80% { opacity: 1; } 100% { opacity: 0; } }
@keyframes kenb { from { transform: scale(1.12) translate(-2%, 1%); } to { transform: scale(1.02) translate(1%, -1%); } }
@keyframes kenb2 { from { transform: scale(1.02) translate(2%, -1%); } to { transform: scale(1.12) translate(-1%, 1%); } }
@keyframes cplast { from { opacity: 0; transform: scale(1.08); } to { opacity: 1; transform: none; } }
.ap .modal.fast .front-end .cp:not(.last) { display: none; }
.ap .modal.fast .front-end .clg .skip { display: none; }
.ap .modal.fast .front-end .cp, .ap .modal.fast .front-end .clg.film, .ap .modal.fast .front-end .enddock, .ap .modal.fast .front-end .after { animation-delay: 0s !important; animation-duration: .01s !important; }
@media (prefers-reduced-motion: reduce) { .ap .front-end .cp, .ap .front-end .clg.film, .ap .front-end .enddock, .ap .front-end .after { animation-delay: 0s !important; animation-duration: .01s !important; } }
.ap .front-end .chron p { margin: 3px 0; font-size: 13px; } .ap .front-end .chron p.big { color: #f3d48a; } .ap .front-end .chron i { font-style: normal; color: #8f8778; margin-right: 6px; }
.ap .lookbar { position: absolute; top: calc(8px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); z-index: 40; display: flex; gap: 8px; align-items: center;
  padding: 6px 10px; border-radius: 12px; background: #17110ce8; border: 1px solid #8a7040; font-size: 13px; }
@media (prefers-reduced-motion: reduce) { .ap .front.title .kv, .ap .prologue p, .ap .prologue .way, .ap.opening .map { animation-duration: .01s !important; animation-delay: 0s !important; } }
@media (orientation: landscape) {
  .ap .front.title { justify-content:flex-end; }
  .ap .front.title .tv { margin-right:max(2vw,env(safe-area-inset-right)); width:min(47vw,490px); padding:clamp(6px,3vh,28px) 12px max(8px,env(safe-area-inset-bottom)); }
  .ap .front.title .tv .logo { width:100%; min-height:0; flex-shrink:0; } /* 줄어들면 로고가 아래 이어하기 칸 위로 넘쳐 겹친다(형 11-30 폰 가로) · 안 줄게 두고 fitTitle 이 tight 로 줄인다 */
  .ap .front.title .tv .ltitle { width:100%; max-width:100%; max-height:22vh; object-fit:contain; }
  .ap .front.title .tv .fbtns { width:100%; max-width:100%; }
  .ap .front.title .tv .fbtns > :is(.btn,.cont) { width:100%; }
}

`
