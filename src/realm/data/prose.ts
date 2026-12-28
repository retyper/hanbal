/**
 * 나라의 글 — 이름·문장은 코드가 아니라 데이터에 둔다 (docs/realm/BUILD.md §1-6)
 * 고증 검토(lore-lens)가 코드를 안 읽고 이 파일만 본다. 숫자는 여기 없다 (P.realm).
 */
import { homesN, menN } from '../../i18n/heads.ts'
import { CARDS, GRAND_FEST, RAID_KINDS, cardInfoKo, specOfLine } from './cards.ts'
import { DESTS } from './dests.ts'
import { P } from '../../tune/params.ts'
import type { Equip, Outcome, UnitKind } from '../battle.ts'
import type { Art, Ask, BuildWhat, Deed, Cmd, DiscoverHow, EdgeKind, Good, Grp, PlotOp, EnvoyAsk, NodeKind, TrapWhat, Realm, Relation, ReportLine, RoundLog, RoundOrder, SeasonOfYear, Tag, Why } from '../types.ts'
import { groupOf } from '../tactics.ts'
import { monthly, monthOf, seasonOf, seasons, shownYear, yearOf, type ClockKind, type Clocked } from '../calendar.ts'
import type { ConcealWhy } from '../season.ts'
import { lang, t } from '../../i18n/index.ts'
import { nameTable, nameTable2, tnFrom } from '../../i18n/names.ts'
import { rn } from '../../i18n/roman.ts'
import { askEn, reportEnAll, whyEn } from '../../i18n/report-en.ts'
import { deedEn, roundStoryEn } from '../../i18n/round-en.ts'
import { TRAIT } from './traits.ts'
import { RELIC } from './relics.ts'
import { WORKS } from '../works.ts'
import { WONDERS, wonderEffect, wonderRace, wonderWorkOf } from '../wonders.ts'
import { PALACE_NAME, SEAT_DEFS, type PalaceTier } from '../palace.ts'
import { knows } from '../discovery.ts'
import { HERO_POOL } from './heroes-pool.ts'
import { ascendNeed, hasTrait } from '../heroes.ts'
import { hasAwakeningTrial } from '../trial-rules.ts'

export const SEASON_NAME: Record<SeasonOfYear, string> = {
  spring: '봄', summer: '여름', autumn: '가을', winter: '겨울',
}

export const EDGE_NAME: Readonly<Record<EdgeKind, string>> = nameTable('edge', {
  field: '들길', pass: '고갯길', forest: '숲길', reeds: '갈대 물가', ford: '나루', sea: '뱃길', mudflat: '갯벌',
})

export const NODE_KIND_NAME: Readonly<Record<NodeKind, string>> = nameTable('nodeKind', {
  capital: '도읍', village: '마을', sodo: '소도 · 제사터', port: '항구', fort: '산성', ironMine: '철광', wild: '빈땅',
})

/** 지형 꼬리표의 문장 (SYSTEMS §1-2) — 화면에는 숫자가 아니라 이 문장이 나간다 */
export const TAG_LINE: Readonly<Record<Tag, string>> = nameTable('tagLine', {
  reeds: '갈대가 사람 키를 넘는다.',
  shallows: '물이 얕아 여울목이 보인다.',
  pines: '솔숲이 길을 덮었다. 말이 지나기 어렵다.',
  high: '언덕 위에 있다. 오르는 길이 하나다.',
  palisade: '통나무 울타리를 둘렀다.',
  moat: '울타리 앞에 물을 끌어 두었다.',
  fog: '새벽마다 골짜기에 안개가 찬다.',
  iron: '붉은 흙이 드러난 산이다.',
  sodo: '하늘에 제사 지내는 성스러운 터, 큰 나무에 방울과 북을 달았다. 칼을 들고 들어가지 않는다. (삼국지 동이전 마한조)',
  pasture: '풀이 너른 들이다. 사람이 살면 말을 칠 수 있다.',
  earthwall: '흙을 다져 높은 성을 쌓았다. 목책보다 훨씬 굳다.',
})

/**
 * 계절따라 달라지는 꼬리표 — 지금 계절에 규칙이 걸리면 한 줄 (지도의 안개·❄ 표와 같은 것, season.conceal · fortMul).
 * 형: "이렇게 하면 이렇게 될까? 오 이게 의도한대로 진행이 되네" — 계절이 바뀌면 땅의 말이 바뀐다
 */
export function tagNow(t: Tag, season: SeasonOfYear): string | null {
  if (t === 'fog' && (season === 'spring' || season === 'autumn')) return tnFrom('tagNow', 'fog', '지금은 안개철: 이리 드는 군대가 숨기 좋다.')
  if (t === 'moat' && season === 'winter') return tnFrom('tagNow', 'moat', '지금은 해자가 얼었다. 겨울엔 막아 주지 못한다.')
  return null
}

/** 창고의 것 다섯 — 화면 이름과 셈 단위 */
export const GOOD_NAME: Record<Good, string> = { grain: '곡식', iron: '철', salt: '소금', wood: '나무', horse: '말' }
export const GOOD_UNIT: Record<Good, string> = { grain: '섬', iron: '덩이', salt: '섬', wood: '짐', horse: '필' }

/** 몫을 글로 — "곡식 30 · 소금 10" (없는 것은 뺀다) */
export function goodsLine(g: Partial<Record<Good, number>>): string {
  return (['grain', 'iron', 'salt', 'wood', 'horse'] as const).filter((k) => (g[k] ?? 0) > 0).map((k) => `${lang() === 'en' ? t(`good.${k}` as const) : GOOD_NAME[k]} ${g[k]}`).join(' · ')
}

/** 지을 것의 이름 */
export const BUILD_NAME: Record<BuildWhat | TrapWhat, string> = { palisade: '목책', moat: '해자', earthwall: '흙성', pit: '함정 구덩이', caltrop: '마름쇠' }

export const UNIT_NAME: Record<UnitKind, string> = {
  spear: '창병', bow: '궁수', pike: '장창병', shield: '방패병', horse: '기병', crossbow: '쇠뇌병', boat: '수군', catapult: '투석기', axe: '도끼병', slinger: '돌팔매병', scout: '척후', firebow: '불화살병',
}

export const OUTCOME_NAME: Record<Outcome, string> = {
  rout: '대승', win: '승', draw: '교착', lose: '패', routed: '대패',
}

export const BLOCKED_LINE = {
  winterPass: '눈이 고개를 막았다',
  summerFord: '장마로 나루를 건널 수 없다',
} as const

/** 그 턴의 이름 — 옛 판 0 = "1년 봄" · 달 시계 0 = "1년 3월 · 봄" (calendar.ts) */
export function seasonLabel(c: Clocked, turn: number = c.season): string {
  const s = t(`season.${seasonOf(c, turn)}`)
  const y = shownYear(c, turn)
  return monthly(c) ? t('date.monthSeason', { y, m: monthOf(c, turn), s }) : t('date.seasonOnly', { y, s })
}

/** 위 띠의 날짜 — 달 시계는 「1년 3월」 (철은 곁의 그림이 말한다 · 형 11-01) · 옛 판은 seasonLabel 그대로 */
export function dateLabel(c: Clocked, turn: number = c.season): string {
  return monthly(c) ? t('date.month', { y: shownYear(c, turn), m: monthOf(c, turn) }) : seasonLabel(c, turn)
}

/** 턴 단위 이름 — 옛 판 「계절」 · 달 시계 「달」 */
export function turnWord(c: ClockKind): string {
  return t(monthly(c) ? 'turn.month' : 'turn.season')
}

/**
 * 계절 단위 기간을 화면 말로 — 옛 판 「n계절」 · 달 시계 「3n달」 (params 의 계절 수치를 그대로 받는다).
 * 숫자 뒤에 붙으니 조사는 받는 쪽이 josa 로 붙인다.
 */
export function spanLabel(c: ClockKind, n: number): string {
  return monthly(c) ? t('turns.month', { n: seasons(c, n) }) : t('turns.season', { n })
}

/** 턴 수를 화면 말로 — 옛 판 「n계절」 · 달 시계 「n달」 */
export function turnsLabel(c: ClockKind, n: number): string {
  return t(monthly(c) ? 'turns.month' : 'turns.season', { n })
}

/** 판 없이 쓰는 고정 글 속의 턴 말 자리 — `turnText` 가 그 판의 턴 이름으로 바꾼다 */
export const TURN = '{턴}'

/**
 * 고정 글(상수) 속 「{턴}」을 그 판의 턴 이름으로 — 달 시계 「달」 · 옛 판 「계절」.
 * 둘 다 끝 받침이 ㄹ 이라 뒤의 조사(을·이·로 …)는 글에 그대로 적어 둔다.
 */
export function turnText(c: ClockKind, s: string): string {
  return s.split(TURN).join(turnWord(c))
}

const COUNT_WORD = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟'] as const

/**
 * 언제 닿나 — 지금 턴에서 `k` 턴을 가면 (형: "다음계절 누를때 바로가는게 아니잖아. 그 턴이 다음턴인지 그다음인지 몰라가지고 헷갈림").
 * 턴을 한 번 넘기면 1 줄어든다 — k=1 이면 다음 턴 소식에 닿아 있다.
 *   "다음 계절(1년 겨울)에 닿는다" · "두 계절 뒤(2년 봄)에 닿는다" · 달 시계면 "다음 달(1년 4월 · 봄)에 닿는다". `short` 면 "에 닿는다" 를 뺀다.
 */
export function arriveWhen(c: Clocked, k: number, short = false): string {
  const n = Math.max(1, Math.round(k))
  if (lang() === 'en') return `${short ? '' : 'arrives '}${n === 1 ? `next ${turnWord(c)}` : `in ${turnsLabel(c, n)}`} (${seasonLabel(c, c.season + n)})`
  const w = turnWord(c)
  const when = n === 1 ? `다음 ${w}` : `${COUNT_WORD[n] ?? String(n)} ${w} 뒤`
  return `${when}(${seasonLabel(c, c.season + n)})${short ? '' : '에 닿는다'}`
}

/**
 * 계절이 넘어갈 때 뜨는 한 줄 (FLOW §1) — 그 계절에 걸리는 규칙만 짧게. 계절 이름은 위에 이미 있다
 * (형 10-23: "거둔다. 싸움철이다. 이딴 AI 말투 쓰지 말라니까" — 마침표로 끊는 짧은 선언을 버렸다)
 */
export const SEASON_LINE: Readonly<Record<SeasonOfYear, string>> = {
  get spring() { return t('sline.spring') }, get summer() { return t('sline.summer') }, get autumn() { return t('sline.autumn') }, get winter() { return t('sline.winter') },
}

/** 밟힌 함정 목록 — 「Pit traps ×3」 */
export const trapList = (l: { readonly pit: number; readonly caltrop: number }): string =>
  (['pit', 'caltrop'] as const).filter((k) => l[k] > 0).map((k) => t('rpt.trapN', { what: t(k === 'pit' ? 'trap.pit' : 'trap.caltrop'), n: l[k] })).join(' · ')

export const ASK_NAME: Record<EnvoyAsk, string> = {
  truce: '화친', trade: '교역', tribute: '속국 삼기', alliance: '동맹',
  gift: '선물', joint: '함께 치자', aid: '지원 요청', troops: '원군 청하기', break: '약조 깨기',
}

export const RELATION_NAME: Readonly<Record<Relation['state'], string>> = nameTable('rel', {
  war: '전쟁', neutral: '중립', truce: '화친', ally: '동맹',
})

/** 이 승산보다 낮은데 이기면(또는 높은데 지면) "뜻밖" — 글의 문턱이라 여기 둔다 */
const UPSET = 0.35

export { josa } from '../../core/josa.ts'
import { josa } from '../../core/josa.ts'
import type { RaidNewsChange } from '../raid-news.ts'

/** 물건마다 어디에 쓰나 — 위 띠의 말풍선 (형: "소금은 어디다쓰는거지?") */
export const GOOD_USE: Record<Good, string> = {
  grain: '군사가 먹고(군량), 징병·개척·공작에 든다. 여름이 끝날 때 봄에 심은 만큼 거둔다.',
  iron: '징병 때 들이면 한 단계 좋은 무기를 든다. 활을 고친다. 교역에서 값이 높다.',
  salt: `겨울에 곡식이 썩지 않게 지킨다(소금 하나에 곡식 ${P.realm.saltKeeps}). 우리 땅 밖에 나간 군대의 절인 양식이 되어 군량이 덜 든다.`,
  wood: '목책·해자를 두르고, 수군의 배를 짓고, 새 마을을 세울 때 든다.',
  horse: '기병을 뽑을 때 든다.',
}

/** 싸움에 걸어온 길 — "구야국 군대가 뱃길로 건너와 가락국을 쳐서…" (형: "옆나라가 아닌데 멀리서 돌섬으로 어떻게 쳐들어온거임") */
const VIA_LINE: Partial<Record<EdgeKind, string>> = {
  sea: '뱃길로 건너와 ', ford: '나루를 건너와 ', reeds: '갈대밭을 헤치고 ', pass: '고개를 넘어와 ', mudflat: '갯벌을 건너와 ', forest: '숲길로 와 ',
}

const OUTCOME_LINE: Record<Outcome, string> = {
  rout: '크게 이겼다', win: '이겼다', draw: '맞붙었다가 물러났다', lose: '졌다', routed: '크게 졌다',
}

function armyName(r: Realm, id: string): string {
  const a = r.armies[id]
  if (a === undefined) return '흩어진 군대'
  const h = a.hero !== null ? r.heroes[a.hero] : undefined
  const f = r.factions[a.faction]?.name ?? '?'
  if (h !== undefined) return `${f} ${h.name}의 군대`
  // 장수 없는 군대가 여럿일 수 있다 (나누기) — 사람 수로 가른다
  let n = 0
  for (const v of Object.values(a.mix)) n += v ?? 0
  return `${f}의 군대(${menN(n)}명)`
}

function nodeName(r: Realm, id: string): string {
  return rn(r.nodes[id]?.name ?? id)
}

export function raidNewsLines(r: Realm, effects: readonly RaidNewsChange[] = []): string[] {
  const signed = (n: number): string => n > 0 ? `+${n}` : `−${Math.abs(n)}`
  return effects.map(({ node, low, high }) => t(low > 0 ? 'rb.news.rise' : 'rb.news.fall', {
    place: nodeName(r, node),
    amount: low === high ? signed(low) : `${signed(low)}~${signed(high)}`,
  }))
}

/** 들판의 이름 — 길 양 끝 고을 사이 ("안개골 마을과 여울목 마을 사이 나루") */
export function fieldName(r: Realm, edge: string): string {
  const e = r.edges[edge]
  if (e === undefined) return lang() === 'en' ? 'Open field' : '들판'
  if (lang() === 'en') return `${e.waterway === 'river' ? t('road.riverName') : EDGE_NAME[e.kind]} between ${nodeName(r, e.a)} and ${nodeName(r, e.b)}`
  return `${josa(nodeName(r, e.a), '과', '와')} ${nodeName(r, e.b)} 사이 ${e.waterway === 'river' ? t('road.riverName') : EDGE_NAME[e.kind]}`
}

/** 남의 나라가 걸어온 청 한 줄 — 무엇을 주고 무엇을 바라나 */
export function askLine(a: Ask, from: string, place = '', c: ClockKind = {}): string {
  const goods = goodsLine
  if (lang() === 'en') return askEn(a, from, place, spanLabel(c, P.realm.pledgeSeasons))
  switch (a.kind) {
    case 'truce': return `${josa(from, '이', '가')} 화친하자고 한다. 서로 치지 않고 장터를 연다.`
    case 'alliance': return `${josa(from, '이', '가')} 동맹을 맺자고 한다. 같은 적을 함께 치자고 한다.`
    case 'trade': return `${josa(from, '이', '가')} ${josa(goods(a.give), '을', '를')} 줄 테니 ${josa(goods(a.take), '을', '를')} 달라고 한다.`
    case 'tribute': return `${josa(from, '이', '가')} 고개를 숙이고 ${josa(goods(a.give), '을', '를')} 바치겠다고 한다.`
    case 'demand': return `${josa(from, '이', '가')} ${josa(goods(a.take), '을', '를')} 바치라고 한다. 거절하면 전쟁이다.`
    case 'joint': return `${josa(from, '이', '가')} ${place !== '' ? `${josa(place, '을', '를')} ` : ''}${spanLabel(c, P.realm.pledgeSeasons)} 안에 함께 치자고 한다. 받으면 우리도 그곳을 쳐야 한다. 약속을 어기면 사이가 크게 틀어진다.`
    case 'aid': return `동맹 ${josa(from, '이', '가')} ${josa(goods(a.take), '을', '를')} 보태 달라고 한다. 거절하면 서운해한다.`
  }
}

/**
 * 속셈의 까닭을 말로 (stance.ts — 형: "근거가 있게 움직여야해"). `about` 은 까닭이 가리키는 나라 이름,
 * `them` 은 깨기·만만함의 상대 ("우리" 또는 나라 이름). 주어는 그 일을 꺼낸 나라다.
 */
export function whyLine(why: Why | undefined, about = '', them = '우리'): string {
  if (lang() === 'en') return whyEn(why, about, them)
  switch (why) {
    case undefined: return ''
    case 'losing': return '싸움에서 밀리고 있다.'
    case 'fronts': return about !== '' ? `여러 나라와 싸우느라 힘이 갈렸다. ${about} 쪽에 힘을 모으려 한다.` : '여러 나라와 싸우느라 힘이 갈렸다.'
    case 'hungry': return '곡식이 바닥나 싸움을 이어 가기 어렵다.'
    case 'leader': return `${josa(about, '이', '가')} 너무 커졌다. 함께 막지 않으면 그쪽이 이긴다고 본다.`
    case 'commonFoe': return `둘 다 ${josa(about, '과', '와')} 싸우고 있다.`
    case 'favor': return '그동안 사이가 가까워졌다.'
    case 'weak': return them === '우리' ? '우리 힘을 두려워한다.' : `${them}의 힘을 두려워한다.`
    case 'strong': return '제 힘을 믿는다.'
    case 'surplus': return '남는 것을 모자란 것과 바꾸고 싶어 한다.'
    case 'ally': return '동맹이라 기댄다.'
    case 'tooBig': return `${josa(them, '이', '가')} 너무 커졌다고 본다. 이대로 두면 ${them === '우리' ? '우리가' : '그쪽이'} 이긴다고 여긴다.`
    case 'prey': return `${josa(them, '을', '를')} 만만하게 본다.`
    case 'between': return '두 큰 나라 사이에서 줄을 탄다.'
  }
}

export const ASK_KIND_NAME: Record<Ask['kind'], string> = {
  truce: '화친', alliance: '동맹', trade: '교역', tribute: '속국 되기', demand: '속국 요구', joint: '함께 치자', aid: '지원 요청',
}

/**
 * 나라 사이에 있었던 일 하나를 글로 — 보는 나라(viewer)의 눈으로 (나라 카드 "우리 사이에 있었던 일").
 * tone: good 그쪽이 우리에게 잘한 일 · bad 그쪽이 우리에게 잘못한 일 · us 우리가 한 일
 */
export function deedText(r: Realm, viewer: string, other: string, d: Deed): { text: string; tone: 'good' | 'bad' | 'us' | 'plain' } {
  if (lang() === 'en') return deedEn(r, viewer, other, d)
  const o = r.factions[other]?.name ?? '?'
  const nn = (id: string | undefined): string => (id !== undefined ? (r.nodes[id]?.name ?? '?') : '?')
  const askName = (a: string | undefined): string => (a === undefined ? '청' : a.startsWith('a:') ? ASK_KIND_NAME[a.slice(2) as Ask['kind']] : ASK_NAME[a as EnvoyAsk]) ?? '청'
  const we = d.by === viewer
  switch (d.k) {
    case 'take': return we ? { text: `우리가 ${o}의 ${josa(nn(d.n), '을', '를')} 빼앗았다`, tone: 'us' } : { text: `${josa(o, '이', '가')} 우리 ${josa(nn(d.n), '을', '를')} 빼앗았다`, tone: 'bad' }
    case 'gift': return we ? { text: `우리가 ${o}에 선물을 보냈다`, tone: 'us' } : { text: `${josa(o, '이', '가')} 선물을 보내왔다`, tone: 'good' }
    case 'yes': return we ? { text: `${o}의 ${askName(d.ask)} 청을 우리가 들어줬다`, tone: 'us' } : { text: `${josa(o, '이', '가')} 우리 ${askName(d.ask)} 청을 들어줬다`, tone: 'good' }
    case 'no': return we ? { text: `${o}의 ${askName(d.ask)} 청을 우리가 물리쳤다`, tone: 'us' } : { text: `${josa(o, '이', '가')} 우리 ${askName(d.ask)} 청을 물리쳤다`, tone: 'bad' }
    case 'kept': return we ? { text: `함께 치자는 약속을 지켜 우리가 ${josa(nn(d.n), '을', '를')} 쳤다`, tone: 'us' } : { text: `${josa(o, '이', '가')} 약속대로 ${josa(nn(d.n), '을', '를')} 쳐 줬다`, tone: 'good' }
    case 'broke': return we ? { text: `우리가 ${josa(nn(d.n), '을', '를')} 치기로 한 약속을 저버렸다`, tone: 'us' } : { text: `${josa(o, '이', '가')} ${josa(nn(d.n), '을', '를')} 치기로 한 약속을 저버렸다`, tone: 'bad' }
    case 'plot': return we ? { text: `우리가 ${o}에 보낸 공작이 들켰다`, tone: 'us' } : { text: `${josa(o, '이', '가')} 우리에게 보낸 공작이 들켰다`, tone: 'bad' }
    case 'rel': {
      const st = d.st ?? 'neutral'
      if (st === 'ally') return { text: `${josa(o, '과', '와')} 동맹을 맺었다`, tone: 'good' }
      if (d.why === 'sow') return { text: `누군가의 이간으로 ${josa(o, '과', '와')} 틀어졌다: ${RELATION_NAME[st]}`, tone: 'plain' }
      if (st === 'war') {
        if (we && d.why === 'council') return { text: `우리가 여섯 마을에 묻고 ${josa(o, '과', '와')} 싸우기로 했다`, tone: 'us' }
        if (we && d.why === 'rescue') return { text: `우리가 동맹을 구하러 ${o}에 칼을 뽑았다`, tone: 'us' }
        if (d.by === other && d.why === 'council') return { text: `${josa(o, '이', '가')} 여섯 마을에 묻고 우리와 싸우기로 했다`, tone: 'bad' }
        if (d.by === other && d.why === 'rescue') return { text: `${josa(o, '이', '가')} 동맹을 구하러 우리에게 칼을 뽑았다`, tone: 'bad' }
        if (d.by === other && d.why === 'league') return { text: `${josa(o, '이', '가')} 연맹에 들어 우리에게 칼을 뽑았다`, tone: 'bad' }
        if (we) return { text: d.why === 'betray' ? `우리가 약조를 깨고 ${josa(o, '을', '를')} 쳤다` : d.why === 'tribute' || d.why === 'demand' ? `${josa(o, '이', '가')} 우리 요구를 거절해 전쟁이 됐다` : `우리가 ${josa(o, '을', '를')} 쳐서 전쟁이 됐다`, tone: 'us' }
        if (d.by === other) return { text: d.why === 'betray' ? `${josa(o, '이', '가')} 약조를 깨고 쳐들어왔다` : d.why === 'attack' ? `${josa(o, '이', '가')} 우리 땅에 쳐들어왔다` : d.why === 'tribute' || d.why === 'demand' ? `우리가 그 요구를 거절하자 ${josa(o, '이', '가')} 칼을 뽑았다` : d.why === 'plot' ? `우리 공작이 드러나 ${josa(o, '이', '가')} 칼을 뽑았다` : `${josa(o, '이', '가')} 전쟁을 걸어왔다`, tone: 'bad' }
        return { text: `${josa(o, '과', '와')} 전쟁이 났다`, tone: 'plain' }
      }
      if (st === 'truce') {
        if (d.why === 'distrust') return { text: `${josa(o, '이', '가')} 우리를 덜 믿어 동맹을 거두고 화친만 남겼다`, tone: 'bad' }
        if (d.why === 'expire') return { text: `${josa(o, '과', '와')} 동맹이 화친으로 물러났다`, tone: 'plain' }
        return { text: `${josa(o, '과', '와')} 화친을 맺었다`, tone: 'good' }
      }
      // 중립 — 맺은 사이가 끝났다
      if (d.why === 'break') return we ? { text: `우리가 ${josa(o, '과', '와')}의 약조를 깼다`, tone: 'us' } : { text: `${josa(o, '이', '가')} 우리와의 약조를 깼다`, tone: 'bad' }
      if (d.why === 'distrust') return { text: `${josa(o, '이', '가')} 우리를 믿지 못해 맺은 사이를 거뒀다`, tone: 'bad' }
      if (d.why === 'expire') return { text: `${josa(o, '과', '와')}의 화친이 끝났다`, tone: 'plain' }
      return { text: `${josa(o, '과', '와')} 사이가 중립이 됐다`, tone: 'plain' }
    }
  }
}

/**
 * 보고의 한 줄을 글로 — 보는 나라(viewer)의 눈으로. 남의 나라끼리의 일은 소문처럼 짧게.
 * `before` 는 넘기기 전 판 (사라진 군대의 이름을 찾으려고).
 */
/**
 * 풍습·나라 고리·땅 한 수가 걸린 줄 (data/customs.ts · hooks.ts) — 우리 것은 무엇이 됐고 무엇을 냈는지, 당한 쪽은 무엇을 겪었는지,
 * 남의 나라끼리는 소문 한 줄 (큰일만)
 */
function customText(line: Extract<ReportLine, { kind: 'custom' }>, viewer: string, fname: (id: string) => string, node: (id: string) => string, c: ClockKind): string | null {
  const ours = line.faction === viewer
  const f = fname(line.faction)
  const o = line.other !== undefined ? fname(line.other) : ''
  const w = line.with !== undefined ? fname(line.with) : ''
  const at = line.node !== undefined ? node(line.node) : ''
  const n = line.n ?? 0
  const m = line.m ?? 0
  switch (line.id) {
    case 'yeoseotmaeul':
      if (ours) return `여섯 마을에 물었다. ${josa(o, '과', '와')} 싸우기로 뜻을 모았다. 다음 ${turnWord(c)}부터 군대를 보낼 수 있다.` // 출정 명령은 달마다 비운다 — 그냥 넘기면 군대는 제자리다
      if (line.other === viewer) return `${josa(f, '이', '가')} 여섯 마을에 묻고 우리와 싸우기로 했다.` // 언제 오는지는 예고(warn.ts)가 말한다 — 남의 나라는 달마다 출정을 정하지 않고 한 달 모이기까지 해서 「다음 달」에는 오지 않는다 (검수 12-27)
      return `소문. ${josa(f, '이', '가')} 여섯 마을에 묻고 ${josa(o, '과', '와')} 싸우기로 했다.`
    case 'judge':
      if (ours) return `수로왕의 판결: ${o}의 판결로 ${josa(w, '과', '와')} 싸움을 멈췄다. 판결 값으로 곡식 ${n}섬을 바쳤다.`
      if (line.other === viewer) return `${josa(f, '이', '가')} 판결을 청해 왔다. 판결 값으로 곡식 ${n}섬을 받았다.`
      if (line.with === viewer) return `${o}의 판결이 붙어 ${josa(f, '과', '와')} 싸움을 멈췄다.`
      return null
    case 'dalcheon':
      return ours ? '달천 철광에서 쇠돌을 캔다. 쇠가 곱으로 난다. 광부는 군사로 뽑지 않는다.' : null
    case 'sonoe':
      return ours ? `${at}에서 쇠뇌병 ${menN(n)}명을 세웠다: 쇠뇌가 방패를 뚫는다.` : null
    case 'ireoseom':
      if (ours) return `${at} 사람들이 들고일어나 ${josa(o, '을', '를')} 몰아냈다! 도읍을 되찾았다: 다만 집이 크게 줄었다.`
      if (line.other === viewer) return `${at}에서 ${f} 사람들이 들고일어나 우리 지킴이를 몰아냈다. 도읍을 비워 둔 탓이다.`
      return `소문. ${at}에서 ${f} 사람들이 들고일어나 도읍을 되찾았다.`
    case 'dalbeol':
      return ours ? `${at}에 달벌 흙성이 섰다. 들 한가운데 굳은 성이다.` : null
    case 'geumseong':
      if (ours) return `${josa(at, '을', '를')} 곧장 에웠다.${n > 0 ? ` ${josa(o, '과', '와')} 손잡은 나라 ${n}곳이 구하러 나섰다.` : ''}`
      if (line.other === viewer) return `${josa(f, '이', '가')} 우리 도읍 ${josa(at, '을', '를')} 곧장 에웠다.`
      return null
    case 'julta':
      if (ours) return `${josa(o, '과', '와')} 손을 잡았다: 두 큰 나라 사이의 줄타기다.${w !== '' ? ` ${josa(w, '이', '가')} 언짢아한다.` : ''}`
      if (line.with === viewer) return `${josa(f, '이', '가')} ${josa(o, '과', '와')} 손을 잡았다: 우리를 두고 줄을 탄다.`
      return null
    case 'soebae':
      return ours ? `쇠 실은 배가 떴다. 쇠 ${n}덩이를 내고 곡식 ${m}섬을 사 왔다.` : null
    case 'posang':
      return ours ? `바닷가 여덟 나라. ${josa(o, '과', '와')} 손잡고 시작한다. 가락이 우리를 미워한다.` : null
    case 'chaekhwa':
      if (ours) return `${at}에 쳐들어온 ${josa(o, '이', '가')} 책화를 물어야 한다. 첫 합에 기세가 꺾였다.`
      if (line.other === viewer) return `${f} 땅을 밟았다: 책화를 물어야 해서 우리 군대의 기세가 꺾였다.`
      return null
    case 'maljangrye':
      if (!ours) return null
      return n > 0 ? `가을 장례: 소와 말 ${n}필을 바쳐 크게 묻었다. 장수들의 정이 깊어졌다.` : '가을 장례: 소를 바쳐 크게 묻었다. 장수들의 정이 깊어졌다.'
    case 'deongisoe':
      return ours ? `쇠 ${n}덩이로 징병값을 냈다. 쇠가 곧 돈이다.` : null
    case 'girbikyeo':
      return ours ? `길 비켜 주기: 우리 사신이 막힘없이 오가 ${josa(o, '이', '가')} 청을 받아 주었다.` : null
    case 'landIron':
      return ours ? '쇠 나는 땅: 무장을 올리는 데 쇠가 덜 들었다.' : null
    case 'landPort':
      if (!ours) return null
      return m > 0 ? `뱃길로 숨어 ${at}에 닿았다: 돛을 내리고 물결에 섞였다.` : `뱃길: ${at}에서 수군을 나무 반만 들여 뽑았다.`
    case 'landReeds':
      if (!ours) return null
      return m > 0 ? `갈대밭에 숨어 ${josa(at, '으로', '로')} 다가갔다.` : `여름 큰물: 강가 고을에서 집 ${homesN(n)}채가 떠내려갔다.`
    case 'landHigh':
      if (ours && m > 0) return `고갯목: ${josa(at, '을', '를')} 반값에 둘렀다. 고개 나라는 막는 데 익숙하다.`
      if (ours) return `${at} 고갯목에서 바위를 굴려 ${o}의 기세를 꺾었다.`
      if (line.other === viewer) return `${at}의 고갯목에서 바위가 굴러 우리 군대의 기세가 꺾였다.`
      return null
    case 'landPasture':
      return ours ? `너른 들에서 말 ${n}필을 쳤다: 말 먹이로 곡식 ${m}섬이 들었다.` : null
    case 'landSodo':
      if (!ours) return null
      return n > 0 ? '소도 곁: 제사를 반값에 지냈다.' : '봄 제사를 걸렀다. 소도 곁이라 그해 가을걷이가 준다.'
    default:
      return null
  }
}

/** 들킨 공작이 누가 보냈는지까지 드러났나 — 옛 줄(exposed 없음)은 들킴이 곧 드러남이었다 */
export const exposedOf = (l: { readonly caught: boolean; readonly exposed?: boolean }): boolean => l.caught && (l.exposed ?? true)

export function reportText(before: Realm, after: Realm, line: ReportLine, viewer: string): string | null {
  if (lang() === 'en') return reportEnAll(before, after, line, viewer)
  const nameArmy = (id: string): string => (before.armies[id] !== undefined ? armyName(before, id) : armyName(after, id))
  const fname = (id: string): string => rn(after.factions[id]?.name ?? '?')
  const node = (id: string): string => nodeName(after, id)
  /** 주인이 바뀌던 때의 이름 — 빼앗긴 도읍은 그 달에 「옛터」가 된다 (season.ruinName). 소식판의 큰 칸 · 싸움 카드와 같은 이름으로 (검수 12-27) */
  const was = (id: string): string => nodeName(before.nodes[id] !== undefined ? before : after, id)
  switch (line.kind) {
    case 'scout':
      if (line.faction !== viewer) return null
      return line.detected
        ? `정찰꾼이 ${josa(node(line.node), '을', '를')} 보고 왔다. 들켰다. 그 고을이 경계를 올린다.`
        : `정찰꾼이 ${josa(node(line.node), '을', '를')} 보고 왔다.`
    case 'blocked': {
      const a = before.armies[line.army]
      if (a?.faction !== viewer) return null
      if (line.lost === undefined) return `${BLOCKED_LINE[line.why]}. ${josa(nameArmy(line.army), '은', '는')} 떠나지 못했다.`
      return line.why === 'winterPass'
        ? `${josa(nameArmy(line.army), '이', '가')} 눈 덮인 고개를 넘는다. 얼어서 ${menN(line.lost)}명을 잃고 한 ${turnWord(after)} 더 걸린다.`
        : `${josa(nameArmy(line.army), '이', '가')} 불어난 나루를 건넌다. 물살에 ${menN(line.lost)}명이 떠내려갔고 한 ${turnWord(after)} 더 걸린다.`
    }
    case 'hungry': {
      const a = after.armies[line.army] ?? before.armies[line.army]
      if (a?.faction !== viewer) return null
      return `${josa(nameArmy(line.army), '은', '는')} ${line.node !== undefined ? `${node(line.node)}에서 군량을 채우지 못했다.` : '현지 보급이 없어 지참 군량이 떨어졌다.'}${line.lost > 0 ? ` 군사 ${menN(line.lost)}명이 이탈했다.` : ''}${line.morale !== undefined ? (line.morale < 0 ? ` 사기 ${line.morale}%p.` : '') : ' 사기가 꺾였다.'}`
    }
    case 'scatter': {
      // 진 군대가 흩어졌다 (season.fallBack · FOCUS C) — 우리 군대거나, 우리가 이긴 싸움의 적 군대만
      const ours = line.faction === viewer
      if (!ours && line.by !== viewer) return null
      const army = nameArmy(line.army)
      const hero = line.hero !== undefined ? (after.heroes[line.hero]?.name ?? '?') : null
      if (!line.wiped) return `${josa(army, '이', '가')} 지고 물러나는 길에 ${menN(line.lost)}명이 달아났다.`
      if (!line.cut) return `${josa(army, '은', '는')} 지고 남은 ${menN(line.lost)}명마저 흩어졌다.`
      const fate = hero === null ? ''
        : line.fate === 'captive' ? (ours ? ` ${josa(hero, '이', '가')} ${fname(line.by)}에 사로잡혔다.` : ` 이끌던 ${josa(hero, '을', '를')} 사로잡았다.`)
          : ` ${josa(hero, '은', '는')} 다친 몸으로 빠져나왔다.`
      return `${josa(army, '은', '는')} 물러날 길이 끊겨 ${menN(line.lost)}명이 모두 흩어졌다.${fate}`
    }
    case 'beaten':
      // 연달아 진 나라가 숨을 고른다 (rout.ts) — 언제까지 안 쳐들어오는지 숫자로 (보드게임처럼 예측할 수 있게)
      return line.faction === viewer ? null
        : `소문. ${josa(fname(line.faction), '이', '가')} 잇단 싸움에 지고 군사를 거두었다. ${turnsLabel(after, Math.max(1, line.until - after.season + 1))} 동안 새로 쳐들어오지 않는다.`
    case 'arrive': {
      const a = after.armies[line.army] ?? before.armies[line.army]
      if (a?.faction !== viewer) return null
      return `${josa(nameArmy(line.army), '이', '가')} ${node(line.node)}에 닿았다.`
    }
    case 'split': {
      const a = before.armies[line.army]
      if (a?.faction !== viewer) return null
      return `${nameArmy(line.army)}에서 별동대를 떼어 냈다.`
    }
    case 'merge': {
      const a = before.armies[line.army]
      if (a?.faction !== viewer) return null
      return `${josa(nameArmy(line.army), '이', '가')} ${nameArmy(line.into)}에 합쳤다.`
    }
    case 'take':
      // 남이 먼 빈 땅을 차지한 것은 우리 땅에 맞닿은 곳만 (loop-lens 11-01 · 위 settle 과 같다)
      if (line.faction !== viewer && !Object.values(after.edges).some((e) => (e.a === line.node && after.nodes[e.b]?.owner === viewer) || (e.b === line.node && after.nodes[e.a]?.owner === viewer))) return null
      return `${josa(fname(line.faction), '이', '가')} ${josa(was(line.node), '을', '를')} 차지했다.`
    case 'battle': {
      // 이번 달 나눠 보낸 군대는 넘기기 전 판(before)에 없다. 그래서 내 승리가 「소문」으로 나왔다 (12-25) → 줄에 적힌 친 나라로 본다
      const weAtk = (line.atkFaction ?? before.armies[line.attacker]?.faction) === viewer
      const ours = weAtk || line.defender === viewer
      // 기습은 정면과 다르게 들려야 한다 (형: "느껴지는게 없음") — 무엇을 건너뛰었는지, 무엇에 맞았는지
      const nd = after.nodes[line.node]
      const walled = nd !== undefined && (nd.kind === 'fort' || nd.tags.includes('palisade') || nd.tags.includes('high'))
      let amb = ''
      if (line.ambush === 'success') {
        amb = weAtk
          ? ` 몰래 닿아 적이 모른 채 들이쳤다.${walled ? ' 성문이 닫히기 전에 들이쳤다.' : ''} 장정이 모이지 못했다.`
          : ` 기습을 당했다.${walled ? ' 성문을 닫을 틈도 없었다.' : ''} 장정이 모이지 못했다.`
      } else if (line.ambush === 'caught') {
        amb = weAtk ? ' 기습이 들켰다. 적이 기다리고 있었다.' : ' 몰래 오는 적을 먼저 알아챘다.'
      }
      const side = line.allies.length === 0 ? '' : line.pincer ? ` 등 ${line.allies.length + 1}군이 두 길로` : ` 등 ${line.allies.length + 1}군이`
      const who = line.allies.length === 0 ? josa(nameArmy(line.attacker), '이', '가') : `${nameArmy(line.attacker)}${side}`
      // 들판 싸움 — 길 위에서 마주쳤다 (성·장정 없음)
      const fieldAt = line.field === true && line.edge !== undefined ? fieldName(after, line.edge) : null
      const head = fieldAt !== null
        ? `${fieldAt}에서 마주쳤다. ${who} ${josa(fname(line.defender), '과', '와')} 맞붙어 ${OUTCOME_LINE[line.outcome]}.`
        : `${was(line.node)} 싸움. ${who} ${line.via !== undefined ? (VIA_LINE[line.via] ?? '') : ''}${josa(fname(line.defender), '을', '를')} 쳐서 ${OUTCOME_LINE[line.outcome]}.`
      // 승산은 숫자로 안 나간다 (형: 숫자나오면 재미없다) — 판세를 뒤집었을 때만 한마디
      const atkWon = line.outcome === 'rout' || line.outcome === 'win'
      const atkLost = line.outcome === 'lose' || line.outcome === 'routed'
      const odds = (atkWon && line.p < UPSET) || (atkLost && line.p > 1 - UPSET) ? ' 뜻밖이다.' : ''
      const cap = line.captured !== null ? ` ${josa(after.heroes[line.captured]?.name ?? '?', '을', '를')} 사로잡았다.` : ''
      const dead = line.killed !== null ? ` ${josa(after.heroes[line.killed]?.name ?? '?', '이', '가')} 죽었다.` : ''
      // 싸움 소식은 퍼진다 (SYSTEMS §2-2) — 남의 싸움도 한 줄은 들린다
      // 항복한 군사를 거뒀다 (season.takeYielded)
      const y = line.yielded
      const yl = y !== undefined && y.join + y.hh > 0 ? ` 무기를 버린 ${menN(y.n)}명 가운데 ${menN(y.join)}명이 ${(y.side === 'a') === weAtk ? '우리' : '적의'} 군대에 들었다${y.hh > 0 ? `. ${homesN(y.hh)}집이 고을에 자리 잡았다` : ''}.` : ''
      return ours ? head + odds + amb + cap + dead + yl : `소문. ${head}`
    }
    case 'harvest':
      return line.faction === viewer ? `추수. 곡식 ${line.grain}섬이 창고에 들었다.` : null
    case 'draft':
      return line.faction === viewer ? `${node(line.node)}에서 ${UNIT_NAME[line.unit]} ${menN(line.n)}명을 뽑았다.` : null
    case 'disband': {
      const a = before.armies[line.army]
      if (a?.faction !== viewer) return null
      return `${josa(nameArmy(line.army), '을', '를')} 집으로 돌려보냈다. ${node(line.node)}에 ${homesN(line.n)}집이 돌아왔다.`
    }
    case 'relicSave': {
      // 지닌 유물이 살렸다 — 오리모양 토기(장수) · 진묘수(고을)
      const who = after.heroes[line.hero]?.name ?? ''
      const thing = RELIC[line.relic]?.name ?? '유물'
      if (line.node === undefined) return line.faction === viewer ? `${josa(who, '이', '가')} 쓰러질 뻔했으나 품에 지닌 ${thing} 덕에 다친 몸으로 빠져나왔다.` : null
      if (line.faction === viewer) return `${josa(fname(line.foe ?? ''), '이', '가')} ${josa(node(line.node), '을', '를')} 치러 왔으나 ${who}의 ${josa(thing, '이', '가')} 성문을 지켰다: 적이 싸우지도 못하고 돌아간다.`
      if (line.foe === viewer) return `${josa(node(line.node), '을', '를')} 치러 갔으나 ${thing}의 기운에 군사들이 질려 발길을 돌린다.`
      return null
    }
    case 'freed':
      if (line.faction !== viewer) return null
      return line.why === 'peace'
        ? `${josa(fname(line.from), '과', '와')} 화친을 맺자 사로잡혔던 ${josa(after.heroes[line.hero]?.name ?? '', '이', '가')} 풀려나 돌아왔다.`
        : `${fname(line.from)}의 도읍이 떨어져 갇혀 있던 ${josa(after.heroes[line.hero]?.name ?? '', '이', '가')} 풀려나 돌아왔다.`
    case 'heroGo':
      if (line.faction !== viewer) return null
      return `${josa(after.heroes[line.hero]?.name ?? '', '이', '가')} 정예 ${P.realm.escortMen}명을 거느리고 ${josa(node(line.to), '으로', '로')} 가서 그곳을 맡았다.`
    case 'chancellor': {
      // 쉬는 장수가 알아서 찾아 맡은 일 (heroes.idleHeroOrders · 형 10-26: "재상이 지시하는식으로 하는게 아니라 원래 자동으로 다 알아서")
      if (line.faction !== viewer) return null
      const who = josa(after.heroes[line.hero]?.name ?? '', '이', '가')
      if (line.army !== undefined) {
        const a = before.armies[line.army] ?? after.armies[line.army]
        if (a === undefined) return null
        let n = line.men ?? 0 // 맡은 그때의 수 (같은 달에 나눠 떠난 군사는 빠진다 · 12-25) · 옛 줄은 넘기기 전 판의 수
        if (line.men === undefined) for (const v of Object.values(a.mix)) n += v ?? 0
        return `${who} 알아서 ${node(a.at)}의 군사 ${menN(n)}명을 맡았다.`
      }
      if (line.node === undefined) return null
      return line.far === true
        ? `${who} 알아서 ${node(line.node)} 고을지기로 간다. 정예 ${P.realm.escortMen}명을 거느리고 간다.`
        : `${who} 알아서 ${node(line.node)} 고을지기를 맡았다.`
    }
    case 'party':
      if (line.faction !== viewer) return null
      // 꾸린 달엔 아직 도읍에서 채비한다 — 「떠났다」라고 하면 석 달 뒤의 「떠나지 못했다」와 어긋난다 (비평 12-27)
      return `${node(line.node)}에서 개척단 ${homesN(line.n)}가구를 꾸렸다. 빈땅에 닿으면 마을을 연다.`
    case 'partyWait': {
      if (line.faction !== viewer) return null
      const who = `개척단 ${homesN(line.n)}가구가`, to = josa(node(line.to), '으로', '로')
      if (line.why === 'goalLost') {
        const owner = after.nodes[line.to]?.owner
        const cause = owner != null && owner !== viewer
          ? `${josa(fname(owner), '이', '가')} ${josa(node(line.to), '을', '를')} 먼저 차지했다.`
          : `${node(line.to)}에 더는 마을을 세울 수 없다.`
        return `${cause} ${who} 새로 갈 곳을 기다린다.`
      }
      return line.why === 'winterPass' ? `눈이 고개를 막아 ${who} ${to} 떠나지 못했다. 봄에 길이 열리면 떠난다.`
        : line.why === 'summerFord' ? `장마로 나루를 건널 수 없어 ${who} ${to} 떠나지 못했다. 장마가 그치면 떠난다.`
          : line.why === 'foe' ? `${node(line.to)}에 다른 나라 군대가 머물러 ${who} 떠나지 못했다. 군대가 비키면 떠난다.`
            : `길이 막혀 ${who} ${to} 떠나지 못했다. 길이 열리면 떠난다.`
    }
    case 'partyLost':
      if (line.faction !== viewer) return null
      return `개척단 ${homesN(line.n)}가구가 ${josa(node(line.node), '에서', '에서')} 적을 만나 흩어졌다.`
    case 'partyBack':
      if (line.faction !== viewer) return null
      return `${josa(fname(line.by), '이', '가')} ${josa(node(line.node), '을', '를')} 먼저 일궜다. 개척단 ${homesN(line.n)}가구가 ${josa(node(line.back), '으로', '로')} 돌아와 다음 갈 곳을 기다린다.`
    case 'spoils': {
      // 전리품 — 우리가 거뒀거나 우리가 빼앗긴 것만 (형 12-24)
      const got = goodsLine({ ...(line.grain > 0 ? { grain: line.grain } : {}), ...(line.iron > 0 ? { iron: line.iron } : {}) })
      const more = line.underdog === true ? ' 열세를 뒤집어 더 많이 거뒀다.' : ''
      if (line.faction === viewer) return line.how === 'take' ? `${was(line.node)}의 곳간을 거뒀다: ${got}.${more}` : `물러난 적이 버린 군량을 거뒀다: ${got}.${more}`
      if (line.from === viewer) return line.how === 'take' ? `${was(line.node)}의 곳간을 빼앗겼다: ${got}.` : `물러나며 군량을 빼앗겼다: ${got}.`
      return null
    }
    case 'after': {
      // 고을을 차지한 뒤 고른 것 (aftertake.ts)
      if (line.faction !== viewer) return null
      if (line.what === 'haul') return `${node(line.node)}의 곳간을 모두 실어 왔다: ${goodsLine({ grain: line.grain, iron: line.iron })}.${line.homes < 0 ? ` ${homesN(-line.homes)}집이 짐을 싸서 떠났다.` : ''}`
      if (line.what === 'calm') return `${node(line.node)} 백성에게 곡식 ${-line.grain}섬을 풀었다.${line.homes > 0 ? ` 흩어졌던 ${homesN(line.homes)}집이 돌아왔다.` : ''}${(line.favor ?? 0) > 0 ? ` 이웃 나라들의 호감이 ${line.favor} 올랐다.` : ''}`
      return `달아나는 ${line.foe !== null ? `${fname(line.foe)} ` : ''}군대를 쫓아 ${menN(line.men)}명을 더 쓰러뜨렸다. 우리 군사의 사기가 내렸다.`
    }
    case 'vassalEnd': {
      const v = fname(line.vassal), l = fname(line.lord)
      if (line.lord === viewer) return line.why === 'other' ? `${josa(v, '이', '가')} 다른 나라를 섬기기로 했다. 이제 우리 속국이 아니다.` : line.why === 'expire' ? `${josa(v, '이', '가')} 섬기는 기한을 마치고 떠났다.` : `${josa(v, '은', '는')} 이제 우리 속국이 아니다.`
      if (line.vassal === viewer) return `우리는 이제 ${josa(l, '을', '를')} 섬기지 않는다. 공물도 끝났다.`
      return null
    }
    case 'tribute': {
      const got = goodsLine({ grain: line.grain, iron: line.iron })
      if (line.to === viewer) return `속국 ${josa(fname(line.from), '이', '가')} 공물을 바쳤다: ${got}.${line.left <= 1 ? ' 섬기는 기한이 얼마 안 남았다. 사신을 보내면 기한을 늘릴 수 있다.' : ''}`
      if (line.from === viewer) return `${fname(line.to)}에 공물을 바쳤다: ${got}.`
      return null
    }
    case 'haul':
      // 주인 없는 철광·포구에 쌓인 것을 거뒀다 (형 11-05) · 남의 것은 우리 땅에 맞닿은 곳만 소문으로
      if (line.faction === viewer) return `우리 군사가 ${node(line.node)}에 쌓인 것을 거둬 왔다: ${goodsLine(line.goods)}. 머물면 철마다 거두고, 비우면 다시 쌓인다.`
      if (!Object.values(after.edges).some((e) => (e.a === line.node && after.nodes[e.b]?.owner === viewer) || (e.b === line.node && after.nodes[e.a]?.owner === viewer))) return null
      return `소문. ${josa(fname(line.faction), '이', '가')} ${node(line.node)}에 쌓인 것을 거둬 갔다.`
    case 'settle':
      // 개척은 계절을 넘기면 바로 자리 잡는다 — 길 위에 머물지 않는다
      if (line.faction === viewer) return `${node(line.from)}의 백성 ${homesN(line.n)}가구가 ${josa(node(line.to), '에', '에')} 자리 잡았다. 새 마을이 섰다.`
      // 남의 개척은 우리 땅에 맞닿은 곳만 — 먼 곳 소문은 달마다 보고를 채워 조용한 달이 없었다 (loop-lens 11-01: 둘째 달 줄의 대부분)
      if (!Object.values(after.edges).some((e) => (e.a === line.to && after.nodes[e.b]?.owner === viewer) || (e.b === line.to && after.nodes[e.a]?.owner === viewer))) return null
      return `소문. ${josa(fname(line.faction), '이', '가')} ${josa(node(line.to), '에', '에')} 사람을 보냈다.`
    case 'cohabit':
      if (line.faction !== viewer) return null
      return `${josa(after.heroes[line.hero]?.name ?? '', '이', '가')} ${josa(node(line.to), '으로', '로')} 가서 ${josa(after.heroes[line.with]?.name ?? '', '과', '와')} 함께 지낸다.`
    case 'place':
      if (line.faction !== viewer) return null
      return `백성 ${homesN(line.n)}가구를 새로 나누어 살게 했다. ${line.to.map(node).join('·')}에 사람이 늘었다. 옮긴 고을은 자리 잡느라 한동안 집이 늘지 않는다.`
    case 'migrate':
      // 남의 나라 집 옮기기는 들리지 않는다
      if (line.faction !== viewer) return null
      if (line.walk === true && line.from === line.to) return `개척단 ${homesN(line.n)}가구가 ${josa(node(line.to), '으로', '로')} 돌아와 다시 자리 잡았다.`
      if (line.walk === true) return `${node(line.from)}의 백성 ${homesN(line.n)}가구가 ${josa(node(line.to), '으로', '로')} 옮겨 와 자리 잡았다.`
      if (line.auto === true) return `${josa(node(line.from), '이', '가')} 붐벼 집 ${josa(homesN(line.n), '이', '가')} ${josa(node(line.to), '으로', '로')} 옮겨 갔다.`
      return `${node(line.from)}의 집 ${josa(homesN(line.n), '을', '를')} ${josa(node(line.to), '으로', '로')} 옮겼다. 두 고을은 자리 잡느라 한동안 집이 늘지 않는다.`
    case 'contest':
      if (line.faction !== viewer) return null
      return line.won
        ? `${josa(fname(line.with), '의', '의')} 송양과 활 솜씨를 겨뤄 이겼다. 송양이 "그대는 하늘이 낸 사람이로다" 하며 마음이 크게 기울었다.`
        : `${josa(fname(line.with), '의', '의')} 송양과 활 솜씨를 겨뤘으나 졌다. 송양이 우리를 얕보기 시작했다.`
    case 'rite':
      if (line.faction === viewer) {
        return line.season === 'spring'
          ? '소도에서 봄 제사를 지냈다. 올가을 수확이 늘 것이다.'
          : '소도에서 가을 제사를 지냈다. 군사들 기운이 올랐다.'
      }
      return `소문. ${josa(fname(line.faction), '이', '가')} 소도에서 제사를 지냈다.`
    case 'market': {
      if (line.a !== viewer && line.b !== viewer) return null
      return `${josa(fname(line.a === viewer ? line.b : line.a), '과', '와')} 장터가 섰다. 곡식 ${line.grain}섬이 들어왔다.`
    }
    case 'ironMarket':
      if (line.from === viewer) return `${josa(fname(line.to), '이', '가')} 장터에서 우리 철 ${josa(String(line.iron), '을', '를')} 곡식 ${line.grain}섬에 사 갔다.`
      if (line.to === viewer) return `${fname(line.from)} 장터에서 철 ${josa(String(line.iron), '을', '를')} 곡식 ${line.grain}섬에 사 왔다.`
      return null
    case 'pathIron':
      // 철과 뱃길 — 우리 것이면 알림, 남의 것이면 소문
      if (line.faction === viewer) return `철광과 포구를 쥐고 창고에 덩이쇠가 ${line.iron} 쌓였다. ${line.need}에 닿으면 변진의 쇠가 우리 뱃길로 흐른다.`
      return `소문: ${fname(line.faction)} 창고에 덩이쇠가 산처럼 쌓인다. 철광이나 포구를 빼앗지 않으면 그 나라가 이긴다.`
    case 'pathRite':
      // 큰 제사 — 우리 것은 제사철마다 사슬, 남의 것은 소문
      if (line.faction === viewer) {
        const left = Math.max(0, line.need - line.chain)
        const hhLine = line.hh >= line.hhNeed ? '집도 넉넉하다.' : `집이 ${homesN(line.hhNeed - line.hh)}채 더 있어야 큰 제사를 열 수 있다.`
        return left > 0
          ? `제사 사슬 ${line.chain}/${line.need}: 한 번도 거르지 않았다. ${left}번 더 지내면 큰 제사를 연다. ${hhLine}`
          : `제사 사슬을 다 이었다. 가을에 집이 넉넉하면 큰 제사가 열린다. ${hhLine}`
      }
      return `소문: ${josa(fname(line.faction), '은', '는')} 해마다 빠짐없이 하늘에 제사한다. 큰 제사가 머지않았다. 소도 곁 땅을 흔들어야 한다.`
    case 'ask':
      if (line.ask.to !== viewer) return null
      return null // 보고 카드의 "사신이 왔다" 칸(받기·거절)이 대신 보인다
    case 'answered': {
      if (line.from === viewer) return null
      const who = fname(line.from)
      if (line.yes) return `${who}의 청을 받아들였다.`
      return line.askKind === 'demand' ? `${who}의 속국 요구를 거절했다. 전쟁이다.` : `${who}의 청을 물리쳤다.`
    }
    case 'plot': {
      const target = fname(line.target)
      const where = line.node !== undefined ? node(line.node) : target
      if (line.faction === viewer) {
        const did = PLOT_DONE[line.op](target, where, line.other !== undefined ? fname(line.other) : '', after)
        if ((line.op === 'assassin' || line.op === 'rescue') && line.hero !== undefined) {
          const who = after.heroes[line.hero]?.name ?? '?'
          // 들켰을 때 — 고용 자객은 값만 잃고, 우리 장수는 빠져나오거나 붙잡힌다 (자객 기본 · 장수는 도박)
          const agent = line.agent !== undefined ? (after.heroes[line.agent]?.name ?? '자객') : '고용 자객'
          const fateLine = !line.caught ? ''
            : line.agent === undefined ? ` ${josa(agent, '이', '가')} 붙잡혔다. 값만 날렸다.`
              : line.agentFate === 'escaped' ? ` 들켰지만 ${josa(agent, '이', '가')} 지붕을 타고 빠져나왔다.`
                : ` ${josa(agent, '이', '가')} 붙잡혔다.`
          const whoKnows = !line.caught ? '' : exposedOf(line)
            ? ` ${josa(target, '이', '가')} 우리가 보낸 줄 안다. 사이가 크게 틀어졌다.`
            : line.agentFate === 'captured' ? ` 아직 입을 다물고 있다. ${josa(target, '은', '는')} 누가 보냈는지 모른다.`
              : ` ${josa(target, '은', '는')} 누가 보냈는지 모른다.`
          // 구출 — 잡혀간 우리 장수를 옥에서 빼낸다 (형 10-26)
          if (line.op === 'rescue') {
            if (line.ok) return `${target} 옥에서 ${josa(who, '을', '를')} 구해 냈다. 우리 땅으로 돌아온다.${fateLine}${whoKnows}`
            return `구출이 틀어졌다. ${josa(who, '은', '는')} 아직 ${target}에 갇혀 있다.${line.caught ? fateLine + whoKnows : ` ${josa(agent, '은', '는')} 어둠 속으로 물러났다.`}`
          }
          if (line.ok) return `자객의 화살이 ${josa(who, '을', '를')} 꿰뚫었다. ${line.result === 'kill' ? `${josa(who, '이', '가')} 죽었다.` : `${josa(who, '은', '는')} ${turnsLabel(after, monthly(after) ? P.realm.plotWoundMonths : 1)} 동안 일어나지 못한다.`}${fateLine}${whoKnows}`
          return `암살이 틀어졌다.${line.caught ? fateLine + whoKnows : ` ${josa(agent, '은', '는')} 어둠 속으로 물러났다.`}`
        }
        const knew = exposedOf(line)
          ? ` ${josa(target, '이', '가')} 우리 짓인 줄 안다. 사이가 나빠졌다.`
          : ` ${josa(target, '이', '가')} 눈치챘지만 누가 했는지는 모른다.`
        if (line.ok) return `공작이 뜻대로 됐다. ${did}${line.caught ? knew : ''}`
        return `${PLOT_FAIL[line.op](target, where, line.other !== undefined ? fname(line.other) : '')}${line.caught ? knew : ''}`
      }
      // 우리가 당한 공작 — 들켰으면 일이 있었음을 안다. 누가 보냈는지는 드러났을 때만 (형: "어디서보낸 첩자인지 알기도 모르기도")
      if ((line.target === viewer || line.other === viewer) && line.caught) {
        const from = exposedOf(line) ? fname(line.faction) : null
        if (line.op === 'assassin' && line.target === viewer) {
          const v = line.hero !== undefined ? (after.heroes[line.hero]?.name ?? '장수') : '장수'
          const hit = !line.ok ? `${josa(v, '을', '를')} 노린 화살이 빗나갔다.`
            : line.result === 'kill' ? `${josa(v, '이', '가')} 자객의 화살에 죽었다.` : `${josa(v, '이', '가')} 자객의 화살에 맞았다.`
          const caughtAgent = line.agent === undefined || line.agentFate === 'captured'
          const catchLine = caughtAgent ? ' 자객을 붙잡았다.' : ' 자객은 지붕을 타고 달아났다.'
          if (from !== null) return `${hit}${catchLine} ${josa(from, '이', '가')} 보낸 자객이다.`
          return `${hit}${catchLine} ${caughtAgent ? '입을 열지 않는다. 어디서 왔는지 모른다.' : '어디서 왔는지 모른다.'}`
        }
        if (line.op === 'rescue' && line.target === viewer) {
          // 우리 옥을 누가 깨려 했다 — 빼 갔나 막았나
          const v = line.hero !== undefined ? (after.heroes[line.hero]?.name ?? '포로') : '포로'
          const what = line.ok ? `옥에 가둔 ${josa(v, '을', '를')} 누군가 밤에 빼내 갔다.` : `옥을 깨려던 자들을 막아 냈다. ${josa(v, '은', '는')} 그대로 갇혀 있다.`
          const caughtAgent = line.agent === undefined || line.agentFate === 'captured'
          const catchLine = caughtAgent ? ' 숨어든 자를 붙잡았다.' : ' 숨어든 자는 달아났다.'
          return from !== null ? `${what}${catchLine} ${josa(from, '이', '가')} 보낸 자들이다.` : `${what}${catchLine}`
        }
        if (from !== null) return `${from}의 ${PLOT_NAME[line.op]} 공작을 잡아냈다.${line.ok ? ' 그래도 일은 벌어졌다.' : ''}`
        if (line.other === viewer && line.target !== viewer) return null // 이간의 다른 쪽은 누가 했는지 모르면 알 길이 없다
        return `누군가 ${PLOT_NAME[line.op]} 공작을 벌이다 들켰다. 어디서 보냈는지는 모른다.${line.ok ? ' 그래도 일은 벌어졌다.' : ''}`
      }
      return null
    }
    case 'confess': {
      const name = after.heroes[line.hero]?.name ?? '자객'
      if (line.to === viewer) return `붙잡아 둔 자객 ${josa(name, '이', '가')} 입을 열었다. ${josa(fname(line.from), '이', '가')} 보냈다고 한다.`
      if (line.from === viewer) return `붙잡힌 ${josa(name, '이', '가')} 끝내 실토했다. ${josa(fname(line.to), '이', '가')} 우리가 보낸 줄 알게 됐다.`
      return null
    }
    case 'bowUp':
      return line.faction === viewer ? `자객의 활을 ${josa(BOW_NAME[line.tier] ?? '새 활', '으로', '로')} 바꿨다. 더 멀리, 더 세게 난다.` : null
    case 'mystery':
      if (line.faction !== viewer) return null
      switch (line.what) {
        case 'morale': return '진중에 흉흉한 소문이 돈다. 군사들 기운이 꺾였다. 누가 퍼뜨렸는지 모른다.'
        case 'grain': return '밤사이 창고에 불이 났다. 누가 놓았는지 모른다.'
        case 'militia': return `${line.node !== undefined ? node(line.node) : '어느 마을'} 장정들이 술렁인다. 누군가 손을 쓴 것 같다.`
        case 'wound': return `밤사이 ${josa(line.hero !== undefined ? (after.heroes[line.hero]?.name ?? '장수') : '장수', '이', '가')} 날아든 화살에 맞았다. 쏜 자는 사라졌다.`
        case 'death': return `밤사이 ${josa(line.hero !== undefined ? (after.heroes[line.hero]?.name ?? '장수') : '장수', '이', '가')} 화살에 맞아 죽었다. 쏜 자는 사라졌다.`
      }
      return null
    case 'pledge': {
      if (line.from !== viewer && line.to !== viewer) return null
      const place = node(line.node)
      if (line.from === viewer) {
        return line.kept ? `${josa(fname(line.to), '과', '와')} 한 약속대로 ${josa(place, '을', '를')} 쳤다. 믿음이 깊어졌다.` : `${josa(fname(line.to), '과', '와')} ${josa(place, '을', '를')} 치기로 한 약속을 어겼다. 사이가 틀어졌다.`
      }
      return line.kept ? `${josa(fname(line.from), '이', '가')} 약속대로 ${josa(place, '을', '를')} 쳤다.` : `${josa(fname(line.from), '이', '가')} ${josa(place, '을', '를')} 치겠다던 약속을 어겼다.`
    }
    case 'lent': {
      if (line.to !== viewer) return null
      const till = line.until !== undefined ? ` ${seasonLabel(after, line.until)}까지 머문다.` : ''
      if (line.back) return `${fname(line.from)}에서 빌려 온 군대가 돌아갔다.`
      if (line.arrived === true) return `${fname(line.from)} 군대가 ${josa(node(line.node), '에', '에')} 닿아 지키기 시작했다.${till}`
      if (line.eta === undefined || line.eta <= 0) return `${fname(line.from)} 군대가 ${josa(node(line.node), '을', '를')} 지킨다.${till}`
      return `${fname(line.from)} 군대가 ${josa(node(line.node), '을', '를')} 지키러 떠났다. ${arriveWhen(after, line.eta)}.${till}`
    }
    case 'arm': {
      if (line.faction !== viewer) return null
      if (line.unit !== undefined) {
        return `${nameArmy(line.army)}의 ${UNIT_NAME[line.unit]} ${menN(line.n ?? 0)}명이 철 ${josa(String(line.iron), '을', '를')} 들여 ${josa(GEAR_NAME[line.unit][line.equip], '을', '를')} 들었다.`
      }
      if (line.all !== undefined) {
        const men = `${nameArmy(line.army)} ${menN(line.n ?? 0)}명이 철 ${josa(String(line.iron), '을', '를')} 들여`
        return line.equip === 'iron' ? `${men} 철갑을 입었다.` : `${men} ${josa(EQUIP_NAME[line.equip], '을', '를')} 갖췄다.`
      }
      return `${josa(nameArmy(line.army), '이', '가')} 철 ${josa(String(line.iron), '을', '를')} 들여 무장을 한 단계씩 올렸다.`
    }
    case 'persuade': {
      if (line.faction !== viewer) return null
      const h = after.heroes[line.hero]
      const by = line.by != null ? after.heroes[line.by]?.name : undefined
      const d = Math.abs(line.d ?? 0).toFixed(1)
      if (line.step === 'drop') return `${h?.name ?? '?'}의 마음의 벽 −${d}${by !== undefined ? ` (${by})` : ''}`
      if (line.step === 'talk') {
        const how = line.broke === true ? '마음의 벽이 무너졌다' : (line.d ?? 0) > 0 ? `마음의 벽이 ${d} 도로 쌓였다` : (line.d ?? 0) < 0 ? `마음의 벽 −${d}` : '마음의 벽은 그대로다'
        return `${by !== undefined ? `${josa(by, '이', '가')} ` : ''}옥에서 ${josa(h?.name ?? '?', '과', '와')} 마주 앉았다. ${how}.`
      }
      return line.step === 'waver'
        ? `${josa(h?.name ?? '?', '의', '의')} 마음이 흔들린다. 이제부터는 넘어올 수도 있다.`
        : `${josa(h?.name ?? '?', '이', '가')} 또 고개를 저었다. 회유는 이어 간다.`
    }
    case 'recruit': {
      if (line.faction !== viewer) return null
      const h = after.heroes[line.hero]
      const by = line.by != null ? after.heroes[line.by]?.name : undefined
      if (line.how === 'persuade' && line.talk === true && by !== undefined) return `${josa(h?.name ?? '?', '이', '가')} 옥중 담판에서 ${josa(by, '의', '의')} 말에 무릎을 꿇었다. 우리 장수가 되었다.`
      return line.how === 'persuade'
        ? `${josa(h?.name ?? '?', '이', '가')} 마침내 무릎을 꿇었다. 우리 장수가 되었다.`
        : `${josa(h?.name ?? '?', '이', '가')} 우리 사람이 되었다.`
    }
    // 정과 성장 (HEROES §6) — 우리 장수만
    case 'grow': {
      const h = after.heroes[line.hero]
      if (h === undefined || h.faction !== viewer) return null
      return `${josa(h.name, '이', '가')} 레벨이 올랐다. ${STAT_NAME[line.stat]} +${line.n ?? 1}`
    }
    case 'bond': {
      const h = after.heroes[line.hero]
      if (h === undefined || h.faction !== viewer) return null
      if (line.tier === 'sworn') return `${josa(h.name, '이', '가')} 우리와 한마음이 됐다. 이끄는 군대의 사기가 크게 오르고, 공도 갑절로 쌓인다.`
      return `${josa(h.name, '이', '가')} 우리를 믿게 됐다. 이끄는 군대의 사기가 오르고, 꾀어도 잘 안 넘어간다.`
    }
    case 'awaken': {
      const h = after.heroes[line.hero]
      if (h === undefined || h.faction !== viewer) return null
      return `${josa(h.name, '이', '가')} 「${TRAIT[line.trait]?.name ?? line.trait}」에 눈떴다.`
    }
    case 'kindle': {
      const h = after.heroes[line.hero]
      if (h === undefined || h.faction !== viewer) return null
      // 지금 규칙 (heroes.kindle): 이기면 한 칸 켜지고 지면 한 칸 꺼진다(순증). 문턱은 ascendNeed 가 셈한다.
      // 시련이 있는 장수는 다 켜지면 시련이 열리고, 그 밖(배우는 판 · 각성 그림 없는 장수 · 시련 관문이 닫힌 판)은 다 켜지는 싸움에 곧바로 각성한다
      const trial = hasAwakeningTrial(h)
      // 시련이 열린 채 또 이겨도 같은 줄이 나온다 (불꽃은 문턱에서 멈춘다) — 처음에도 그 뒤에도 맞는 말로
      if (trial && line.n >= ascendNeed(h)) return `${h.name}의 불꽃이 다 켜졌다. 각성 시련에 도전할 수 있다.`
      return `${h.name}의 불꽃이 한 칸 켜졌다. 다 켜지면 ${trial ? '각성 시련이 열린다' : '각성한다'}. 지면 한 칸 꺼진다.`
    }
    case 'ascend': {
      const h = after.heroes[line.hero]
      if (h === undefined || h.faction !== viewer) return null
      return `${josa(h.name, '이', '가')} 각성했다! 능력치가 모두 ${P.realm.ascendBonus} 올랐다.`
    }
    case 'fade': {
      const h = after.heroes[line.hero]
      if (h === undefined || h.faction !== viewer) return null
      // 지금은 내보내는 곳이 없다 (11-04 뒤로 각성은 져도 안 풀린다 · 불꽃은 각성기의 연료). 옛 보고 줄이 남아 있어도 지금 규칙과 어긋나지 않는 말만 한다
      return `${h.name}의 불꽃이 모두 꺼졌다. 만만치 않은 싸움을 이기면 다시 켜진다.`
    }
    // 사건 카드 · 점괘 (SYSTEMS §9) — 우리 것만
    case 'card': {
      if (line.faction !== viewer) return null
      const c = cardInfoKo(specOfLine(line)) // 카드에 떠 있던 그 글의 답 이름 (내놓으라는 나라가 있는 도망자 · 둑과 보 · 싸우는 중의 마한왕)
      const guest = line.guest !== undefined ? HERO_POOL.find((h) => h.id === line.guest) : undefined
      const who = line.hero !== undefined ? (after.heroes[line.hero]?.name ?? '?') : ''
      const what = line.card === 'quarrel' ? (line.pick === 2 ? '두 장수의 다툼에 침묵했다' : line.why === 'town' ? `${who} 장수를 골랐다` : `${who} 편을 들었다`) : (c.opts[line.pick]?.name ?? '')
      const bits: string[] = []
      if (line.card === 'quarrel' && line.good !== undefined) bits.push(line.good ? '둘이 스스로 풀고 술잔을 나눴다' : '앙금이 남았다: 둘 다 서운해한다')
      else if (line.card === 'romance' && line.good !== undefined) bits.push(line.good ? '둘의 마음이 깊어졌다' : '소문은 잠잠해졌다')
      else if (line.card === 'redsail' && line.good !== undefined) bits.push(line.good ? '손님이 신하를 따라왔다' : '손님이 「가벼이 따라가지 않겠다」 했다: 배는 포구에 머문다')
      else if (line.grand === true && line.good !== undefined) bits.push(line.pick === 0 ? (!line.good ? '화살이 빗나갔다' : guest === undefined ? '과녁을 맞혔다: 구경 온 이들이 손뼉을 쳤다' : `과녁을 맞혔다: 이름난 ${hasTrait(guest, 'archer') ? '궁수' : '무사'} ${josa(guest.name, '이', '가')} 도읍을 찾아왔다`) : (line.good ? '겨루기를 이겼다: 그 장수의 마음이 우리 쪽으로 기울었다' : '겨루기에 졌다'))
      else if (line.good === true) bits.push(RAID_KINDS.has(line.card) ? (line.held !== undefined ? '물결 셋을 다 막았다: 도적을 물리쳤다' : '도적을 물리쳤다') : line.card === 'gogak' ? `${who !== '' ? josa(who, '이', '가') : '우리 장수가'} 비류국의 북과 뿔나팔을 가져왔다` : line.card === 'lostEnvoy' ? '뜯은 자국은 들키지 않았다' : line.card === 'oldFlag' ? `${who !== '' ? josa(who, '이', '가') : '우리 군사가'} 무리를 흩고 옛 깃발을 내렸다` : '다행히 그냥 지나갔다')
      else if (line.good === false) bits.push(RAID_KINDS.has(line.card) ? (line.held !== undefined ? `${['첫', '둘째', '셋째'][line.held] ?? '셋째'} 물결에 목책이 뚫렸다` : '도적에게 당했다') : line.card === 'gogak' ? '들켰다: 송양이 크게 노했다' : line.card === 'lostEnvoy' ? '뜯은 자국을 들켰다' : line.card === 'oldFlag' ? '무리가 먼저 알아채고 고을에 불을 놓았다' : '운이 나빴다')
      if (line.perfect === true) bits.push('두목을 사로잡았다')
      if (line.post !== undefined) bits.push(line.post ? '이제 그 고을의 고을지기다' : '그새 길을 떠나 고을을 맡지 못했다')
      if (line.short === true) bits.push('곡식이 모자라 혼례를 치르지 못했다')
      if (line.card === 'fishbridge' && line.pick === 0) bits.push('졸본의 정찰대가 강가에서 동부여군을 교란했다')
      if ((line.card === 'pirates' || line.card === 'bandits') && line.pick === 0) bits.push('두목이 고을 창고를 오래 바라보다 돌아섰다')
      if (line.card === 'feudPack' && line.pick === 1 && line.hero !== undefined) bits.push(`${line.name ?? who} 장수가 우리를 떠나 도읍에 머문다`)
      if (line.card === 'exile' && line.hero !== undefined) bits.push(`${josa(who, '이', '가')} 우리 장수가 됐다`)
      // 내 판이 부르는 카드 (형 12-26)
      if (line.freed !== undefined) bits.push(`${after.heroes[line.freed]?.name ?? '그'} 장수가 제 나라로 돌아갔다`)
      if (line.card === 'captiveKin' && line.pick === 1 && who !== '') bits.push(`${who} 장수의 마음이 크게 기울었다`)
      if (line.card === 'sworn' && line.pick === 0) bits.push(line.pair === 'ww' ? '두 장수가 의자매가 됐다' : line.pair === 'mw' ? '두 장수가 의남매가 됐다' : '두 장수가 의형제가 됐다')
      if (line.spied !== undefined) bits.push(`${fname(line.spied.faction)} 고을 ${line.spied.n}곳의 군사를 알아냈다`, `그 나라 곳간의 곡식 ${line.spied.grain}`)
      if (line.waived !== undefined) bits.push(`${turnsLabel(after, line.waived.turns)} 동안 ${fname(line.waived.faction)}의 공물을 받지 않는다`)
      if (line.haste !== undefined) bits.push(line.haste > 0 ? `큰 공사가 ${turnsLabel(after, line.haste)} 빨라졌다` : `큰 공사가 ${turnsLabel(after, -line.haste)} 늦어졌다`)
      if (line.grain !== undefined) bits.push(`곡식 ${line.grain > 0 ? '+' : ''}${line.grain}`)
      if (line.iron !== undefined) bits.push(`쇠 ${line.iron > 0 ? '+' : ''}${line.iron}`)
      if (line.hh !== undefined) bits.push(`집 ${homesN(line.hh)}`)
      const delta = (n: number) => n > 0 ? `+${n}` : String(n)
      if (line.morale !== undefined) bits.push(`아군 부대 사기 최대 ${delta(line.morale)}%p`)
      if (line.foeMorale !== undefined) bits.push(`적군 부대 사기 최대 ${delta(line.foeMorale)}%p`)
      if (line.favor !== undefined) bits.push(`호감 최대 ${delta(line.favor)}`)
      if (line.bond !== undefined) bits.push(`장수와의 정 최대 ${delta(line.bond)}`)
      if (line.watch !== undefined) bits.push(`고을 경계 최대 ${delta(line.watch)}%p`)
      if (line.joined !== undefined && line.card !== 'exile') bits.push(`${josa(after.heroes[line.joined]?.name ?? '새 장수', '이', '가')} 합류했다`)
      // 가을과 겨울에 고른 것은 이듬해 몫이다 (events.harvestYear)
      if (line.harvest !== undefined) bits.push(`${(after.harvestMod?.[viewer]?.year ?? 0) > yearOf(after, after.season - 1) ? '다음 가을' : '올가을'} 수확 전망 ${delta(line.harvest)}%`)
      return `「${c.name}」: ${what}.${bits.length > 0 ? ` ${bits.join(' · ')}.` : ''}`
    }
    case 'echoLost':
      return line.faction !== viewer ? null : line.dike === true ? `${after.nodes[line.node]?.name ?? '그 고을'}에 쌓은 둑 안의 논이 이제 남의 것이 됐다.` : `${after.nodes[line.node]?.name ?? '그 고을'}에 쌓은 보에서 이제 남의 논으로 물이 든다.`
    case 'omen': {
      if (line.faction !== viewer) return null
      const by = line.shaman ? '무당 핏줄 장수가 점을 쳤다' : '제사 끝에 점을 쳤다'
      return `${by}: 다음 계절, ${line.card !== null ? `「${line.grand === true ? GRAND_FEST.name : CARDS[line.card].name}」의 조짐이 보인다` : '조용한 계절이 보인다'}. 점괘는 틀릴 때도 있다.`
    }
    // 원정 (SYSTEMS §15-4) — 우리 것만
    case 'spirit':
      return line.faction === viewer
        ? [t('spirit.back', { hero: rn(after.heroes[line.hero]?.name ?? '?'), name: t(`spirit.name.${line.stage}`) }), t('rb.news.reward', { grain: line.grain, iron: line.iron }), ...raidNewsLines(after, line.effects)].join(' · ')
        : null
    case 'malgal-warning': {
      const raid = line.raid
      return raid.faction === viewer ? t('malgal.warning', {
        place: node(raid.node), date: dateLabel(after, raid.due + 1), need: raid.defenders,
        grain: raid.grain, iron: raid.iron, homes: raid.households,
      }) : null
    }
    case 'malgal-result': {
      if (line.faction !== viewer) return null
      const place = node(line.node)
      if (line.outcome === 'held') return t('malgal.held', { place, grain: line.grain, iron: line.iron })
      if (line.outcome === 'looted') return t('malgal.looted', { place, homes: line.households })
      return t('malgal.cancelled', { place })
    }
    case 'spirit-rival':
      return viewer === after.player
        ? [t('spirit.rivalWon', { faction: fname(line.faction), place: node(line.node), name: t(`spirit.name.${line.stage}`), grain: line.grain, iron: line.iron }), ...raidNewsLines(after, line.effects)].join(' · ')
        : null
    case 'expGo': {
      if (line.faction !== viewer) return null
      return `${josa(after.heroes[line.hero]?.name ?? '?', '이', '가')} ${josa(DESTS[line.dest].name, '으로', '로')} 원정을 떠났다. ${turnsLabel(after, line.back - after.season + 1)} 뒤 돌아온다.`
    }
    case 'expStay': {
      if (line.faction !== viewer) return null
      return `${josa(after.heroes[line.hero]?.name ?? '?', '은', '는')} ${josa(DESTS[line.dest].name, '으로', '로')} 떠나지 못했다: ${line.why}.`
    }
    case 'expBack': {
      if (line.faction !== viewer) return null
      const who = after.heroes[line.hero]?.name ?? '?'
      const g = line.got
      const what = g.kind === 'iron' ? `쇠 ${josa(String(g.n), '을', '를')} 싣고 왔다.`
        : g.kind === 'grain' ? `곡식 ${josa(String(g.n), '을', '를')} 싣고 왔다.`
        : g.kind === 'wanderer' ? `그곳에서 만난 ${josa(after.heroes[g.hero]?.name ?? '?', '이', '가')} 따라왔다. 우리 장수가 됐다!`
        : g.kind === 'skill' ? `그곳 사람들에게서 「${TRAIT[g.trait]?.name ?? g.trait}」의 재주를 배워 왔다.`
        : '빈손이다. 길만 멀었다.'
      return `${josa(who, '이', '가')} ${DESTS[line.dest].name}에서 돌아왔다. ${what}`
    }
    // 혈통 (SYSTEMS §5-10) — 우리 것만
    case 'wed': {
      if (line.faction !== viewer) return null
      const a = after.heroes[line.a]?.name ?? '?'
      const b = after.heroes[line.b]?.name ?? '?'
      return `${josa(a, '과', '와')} ${josa(b, '이', '가')} 혼인했다. 잔치를 열었다. ${turnsLabel(after, line.due - after.season + 1)}쯤 뒤 아이가 나선다.`
    }
    case 'birth': {
      if (line.faction !== viewer) return null
      const k = after.heroes[line.hero]
      const a = after.heroes[line.a]?.name ?? '?'
      const b = after.heroes[line.b]?.name ?? '?'
      const s = line.surprise !== undefined ? ` 부모 누구에게도 없던 「${TRAIT[line.surprise]?.name ?? line.surprise}」의 피가 터졌다!` : ''
      const kid = k ?? (after.growing ?? []).find((g) => g.hero.id === line.hero)?.hero
      const grow = (after.growing ?? []).find((g) => g.hero.id === line.hero)
      return `${josa(a, '과', '와')} ${b}의 아이 ${josa(kid?.name ?? '?', '이', '가')} 태어났다.${grow !== undefined ? ` ${turnsLabel(after, grow.grown - after.season)} 자라면 장수로 나선다.` : ''}${s}`
    }
    case 'grown': {
      if (line.faction !== viewer) return null
      return `${josa(after.heroes[line.hero]?.name ?? '?', '이', '가')} 다 자라 장수로 나섰다.`
    }
    case 'wanderer': {
      if (after.nodes[line.node]?.owner !== viewer) return null
      return null // 보고 카드의 "떠돌이 인재" 칸(들인다)이 대신 보인다
    }
    case 'heroMoved': {
      // 우리가 쥔 고을에서 적장을 붙잡았다
      if (line.faction !== viewer && line.captor === viewer) return `${fname(line.faction)}의 ${josa(after.heroes[line.hero]?.name ?? '장수', '을', '를')} 사로잡았다. 고을이 떨어질 때 빠져나가지 못했다.`
      if (line.faction !== viewer) return null
      const name = after.heroes[line.hero]?.name ?? '?'
      if (line.fate === 'fell') return `${josa(name, '이', '가')} 고을을 지키다 쓰러졌다.`
      if (line.fate === 'caught' && line.captor !== null) return `${josa(name, '이', '가')} ${line.to !== null ? josa(node(line.to), '으로', '로') : '이웃 고을로'} 물러나다 ${fname(line.captor)} 군사에게 붙잡혔다.`
      if (line.fate === 'slipped' && line.to !== null) return `${josa(name, '이', '가')} 고을을 잃었지만 적의 눈을 피해 ${josa(node(line.to), '으로', '로')} 빠져나왔다.`
      if (line.captor !== null) return `${josa(name, '이', '가')} 고을을 잃고 ${fname(line.captor)}에 사로잡혔다.`
      return `${josa(name, '이', '가')} 고을을 잃고 ${line.to !== null ? josa(node(line.to), '으로', '로') : '이웃 고을로'} 물러났다.`
    }
    case 'guard':
      return line.faction === viewer ? `${node(line.node)}에 횃불을 늘리고 망을 세웠다.` : null
    case 'build':
      if (line.faction !== viewer) return null
      // 해자는 서는 것이 아니라 파는 것이다 (12-27)
      if (line.what === 'moat') return line.done ? `${node(line.node)}의 해자를 다 팠다.` : `${node(line.node)}에 해자를 파기 시작했다. ${monthly(after) ? '석 달 뒤에' : '이 계절이 끝나면'} 다 판다.`
      return line.done
        ? `${node(line.node)}에 ${josa(BUILD_NAME[line.what], "이", "가")} 섰다.`
        : `${node(line.node)}에 ${josa(BUILD_NAME[line.what], '을', '를')} 짓기 시작했다. ${monthly(after) ? '석 달 뒤에' : '이 계절이 끝나면'} 선다.`
    case 'trap':
      return line.faction === viewer ? t('rpt.trap', { node: node(line.node), what: BUILD_NAME[line.what] }) : null
    case 'trapUsed':
      return line.faction === viewer ? t('rpt.trapUsed', { node: node(line.node), list: trapList(line) }) : null
    case 'merchant':
      if (line.faction !== viewer) return null
      return line.come ? `떠돌이 상단이 ${node(line.node)}에 들렀다. 물건이 몇 가지 있다.` : `상단이 ${josa(node(line.node), '을', '를')} 떠났다.`
    case 'buy':
      if (line.faction !== viewer) return null
      return line.what === 'merc' && line.unit !== undefined ? `상단에서 ${UNIT_NAME[line.unit]} 용병 ${menN(line.n)}명을 곡식 ${line.price}섬에 샀다.`
        : line.what === 'drum' ? `상단에서 큰 북을 곡식 ${line.price}섬에 샀다. 우리 군대의 사기가 올랐다.`
        : line.what === 'heal' ? `상단에서 약초와 꿀을 곡식 ${line.price}섬에 샀다. 다쳐 누웠던 장수들이 일어났다.`
        : line.what === 'seed' ? `상단에서 좋은 씨앗을 곡식 ${line.price}섬에 샀다. 다가오는 가을걷이가 늘겠다.`
        : line.what === 'silk' ? `상단에서 비단을 곡식 ${line.price}섬에 사서 이웃 나라들에 보냈다.`
          : `상단에서 ${line.good !== undefined ? GOOD_NAME[line.good] : ''} ${line.n}단을 곡식 ${line.price}섬에 샀다.`
    case 'call':
      return line.faction === viewer ? `${node(line.node)}에 곳간을 열었다. 곡식 ${line.grain}섬을 내자 떠도는 백성 ${homesN(line.n)}집이 길을 따라 들어온다.` : null
    case 'wish':
      return line.faction === viewer ? (line.reward === 'famed' ? '상단이 큰 주문을 받고 이름난 장수를 모셔 왔다. 값 없이 들일 수 있다.' : line.reward === 'hero' ? '상단이 주문을 받고 떠도는 장수 하나를 소개했다. 값 없이 들일 수 있다.' : '상단이 주문을 받고 먼 나라의 소문을 전했다.') : null
    case 'scale':
      return line.faction === viewer ? (line.buy ? `장터 저울에서 ${GOOD_NAME[line.good]} ${line.n}단을 곡식 ${line.grain}섬에 샀다.` : `장터 저울에 ${GOOD_NAME[line.good]} ${line.n}단을 달아 곡식 ${line.grain}섬을 받았다.`) : null
    case 'sell':
      return line.faction === viewer ? `상단에 ${GOOD_NAME[line.good]} ${line.n}단을 팔아 곡식 ${line.grain}섬을 받았다.` : null
    case 'work':
      if (line.faction !== viewer) return null
      // 한 달 만에 서는 일터는 같은 달 보고에 「짓기 시작했다」와 「섰다」가 함께 떴다 — 이미 선 것의 시작 줄은 뺀다 (비평 12-26 #21)
      if (!line.done && !(after.works ?? []).some((w) => w.node === line.node && w.what === line.what)) return null
      return line.done
        ? (line.lv !== undefined ? `${node(line.node)}의 ${WORKS[line.what].name}, ${line.lv}단으로 올랐다. ${WORKS[line.what].does}.` : `${node(line.node)}에 ${josa(WORKS[line.what].name, '이', '가')} 섰다. ${WORKS[line.what].does}.`)
        : (line.lv !== undefined ? `${node(line.node)}의 ${WORKS[line.what].name}, ${line.lv}단으로 올리기 시작했다.` : `${node(line.node)}에 ${josa(WORKS[line.what].name, '을', '를')} 짓기 시작했다.`)
    case 'wonder': {
      // 큰 공사 (wonders.ts · 위원회 11-08 ⑦) — 우리 것은 단마다 · 남의 것은 다 지었을 때만 (아는 나라)
      const wn = WONDERS[line.what].name
      if (line.faction !== viewer) {
        const race = wonderRace(after, viewer, line)
        if (race === 'close') return `소문. ${fname(line.faction)}의 ${josa(wn, '이', '가')} 곧 다 선다. 먼저 다 짓는 나라만 갖는다.`
        if (race === 'start') return wonderWorkOf(after, viewer)?.what === line.what ? `소문. ${fname(line.faction)}도 ${josa(wn, '을', '를')} 짓기 시작했다. 먼저 다 짓는 나라만 갖는다.` : `소문. ${josa(fname(line.faction), '이', '가')} ${josa(wn, '을', '를')} 짓기 시작했다.`
        if (line.ev !== 'done' || !knows(after, viewer, line.faction)) return null
        return `소문. ${josa(fname(line.faction), '이', '가')} ${node(line.node)}에 ${josa(wn, '을', '를')} 다 지었다. ${wonderEffect(line.what)}.`
      }
      switch (line.ev) {
        case 'pour': return `${node(line.node)}의 ${wn}, ${line.stage}단째를 쌓기 시작했다. 곡식 ${line.grain ?? 0}섬을 부었다.`
        case 'stage': return `${node(line.node)}의 ${wn}, ${line.stage}단이 섰다.`
        case 'done': return `${node(line.node)}에 ${josa(wn, '이', '가')} 섰다! ${wonderEffect(line.what)}.`
        case 'beaten': return `${josa(fname(line.by ?? ''), '이', '가')} ${josa(wn, '을', '를')} 먼저 지었다. 부은 곡식 가운데 ${line.grain ?? 0}섬을 돌려받았다.`
        case 'lost': return `${josa(node(line.node), '을', '를')} 잃어 ${wn} 비계가 무너졌다.`
      }
      return null
    }
    case 'palace': {
      // 궁궐 (palace.ts · CAPITAL §1-1) — 우리 것만
      if (line.faction !== viewer) return null
      const pn = PALACE_NAME[Math.max(1, Math.min(4, line.tier)) as PalaceTier]
      switch (line.ev) {
        case 'pour': return `궁궐을 ${josa(pn, '으로', '로')} 높이는 일, ${line.stage}번째를 쌓기 시작했다. 곡식 ${line.grain ?? 0}섬을 부었다.`
        case 'stage': return `궁궐 ${line.stage}번째가 섰다.`
        case 'done': return `궁궐이 ${josa(pn, '이', '가')} 되었다!`
        case 'fall': return `도읍을 잃어 궁궐이 ${josa(pn, '으로', '로')} 내려앉았다.`
      }
      return null
    }
    case 'seat': {
      if (line.faction !== viewer) return null
      const sn = SEAT_DEFS[line.seat].name
      if (line.hero !== undefined) return `${josa(after.heroes[line.hero]?.name ?? '?', '이', '가')} ${sn} 자리에 앉았다.`
      return `${sn} 자리가 비었다.`
    }
    case 'court': {
      // 조정 건의 (court.ts · 형 12-25) — 누구 말로 무엇을 했나
      if (line.faction !== viewer) return null
      const who = `${after.heroes[line.hero]?.name ?? '?'}의 말대로`
      const pay = line.grain !== undefined || line.iron !== undefined ? ` ${[line.grain !== undefined ? `곡식 ${line.grain}섬` : '', line.iron !== undefined ? `쇠 ${line.iron}` : ''].filter((x) => x !== '').join(' · ')}을 썼다.` : ''
      const at = (line.nodes ?? []).map(node).join(' · ')
      switch (line.act) {
        case 'call': return line.morale !== undefined ? `${who} 군사들의 솥을 채웠다. 부대 ${line.n}개의 사기 +${line.morale}%.${pay}` : `${who} 곳간을 열었다. 떠도는 백성 ${homesN(line.hh ?? 0)}집이 ${josa(at, '으로', '로')} 온다.${pay}`
        case 'rush': return line.levy !== undefined ? `${who} 새는 세를 바로잡았다. ${at}에서 곡식 ${line.levy}섬을 거두었다.` : `${who} ${at}의 공사를 이달에 끝냈다.${pay}`
        case 'arm': return `${who} 군사 ${menN(line.men ?? 0)}명의 무장을 한 단계 올렸다.${pay}`
        case 'guard': return `${who} ${at}의 횃불과 파수를 늘렸다.`
        case 'heaven': return line.rite === true ? `${who} 하늘에 제사를 올렸다.${pay}` : `${who} 하늘에 물었다. ${line.omen != null ? `다음 계절, 「${CARDS[line.omen].name}」의 조짐이 보인다.${line.eased === true ? ' 정성을 들여 화를 줄였다.' : ''}` : '다음 계절은 조용하다.'}`
        case 'heart': return line.wall !== undefined ? `${who} ${josa(after.heroes[line.heroes?.[0] ?? '']?.name ?? '?', '을', '를')} 만났다. 마음의 벽 −${line.wall.toFixed(1)}` : `${who} 장수들을 다독였다. ${(line.heroes ?? []).map((h) => after.heroes[h]?.name ?? '?').join(' · ')} 정 +${line.bond ?? 0}`
      }
      return null
    }
    case 'courtSeat': {
      if (line.faction !== viewer) return null
      const hn = after.heroes[line.hero]?.name ?? '?', sn = SEAT_DEFS[line.seat].name
      if (!line.yes) return `${josa(hn, '이', '가')} ${sn} 자리를 청했으나 때를 기다리기로 했다.`
      return `${josa(hn, '이', '가')} 청하던 ${sn} 자리에 앉았다.${line.over !== undefined ? ` 물러난 ${josa(after.heroes[line.over]?.name ?? '?', '은', '는')} 서운해한다.` : ''}`
    }
    case 'feast': {
      if (line.faction !== viewer) return null
      const odds = `(${Math.round(line.p * 100)}%)`
      if (line.got === 'guest') return `큰 잔치에 곡식 ${line.grain}섬을 부었다. 이름난 ${josa((HERO_POOL.find((h) => h.id === line.who)?.name ?? '손님'), '이', '가')} 손님으로 왔다. 값 없이 들일 수 있다. ${odds}`
      if (line.got === 'king') return `큰 잔치에 곡식 ${line.grain}섬을 부었다. ${fname(line.who ?? '')} 왕이 찾아와 사이가 가까워졌다. ${odds}`
      return `큰 잔치에 곡식 ${line.grain}섬을 부었다. 군사의 사기가 오르고 장수들이 공을 쌓았다. ${odds}`
    }
    case 'clearLot':
      if (line.faction !== viewer) return null
      return line.done ? `${node(line.node)}에 새 터를 닦았다. 일터를 하나 더 세울 수 있다.` : `${node(line.node)}에서 새 터를 닦기 시작했다.`
    case 'spoil':
      return line.faction === viewer ? `겨울 동안 곡식 ${line.grain}섬이 썩었다. 소금이 모자랐다.` : null
    case 'discover':
      return line.faction === viewer ? DISCOVER_LINE[line.how](fname(line.nation)) : null
    case 'rumor': {
      if (line.viewer !== viewer) return null
      const who = fname(line.about)
      const head = `첩보: ${who}:`
      switch (line.fact) {
        case 'hungry': return `${head} 곳간이 비어 간다고 한다.`
        case 'hoard': return `${head} ${josa(GOOD_NAME[line.good ?? 'iron'], '을', '를')} 잔뜩 쌓아 두었다고 한다.`
        case 'settled': return `${head} ${node(line.node ?? '')}에 새 마을을 일궜다고 한다.`
        case 'building': return `${head} ${node(line.node ?? '')}에 울타리를 친다고 한다.`
        case 'drafting': return `${head} 장정을 모아 군사로 뽑는다고 한다.`
        case 'armed': return `${head} 대장간에 불이 꺼지지 않는다. 무장을 올렸다고 한다.`
        case 'seekAlly': return `${head} ${line.other === viewer ? '우리' : fname(line.other ?? '')} 쪽으로 사신이 자주 간다고 한다.`
        case 'seekTruce': return `${head} 싸움을 그치고 싶어 한다는 말이 돈다${line.other !== undefined ? ` (${line.other === viewer ? '우리와' : josa(fname(line.other), '과', '와')})` : ''}.`
      }
      return null
    }
    case 'supply': {
      if (line.faction !== viewer) return null
      if (line.isolated !== true) return `도읍의 군량이 넉넉해 부대 사기가 최대 +${line.morale}%p 회복됐다.`
      const change = line.morale === 0 ? '' : ` 사기 최대 ${line.morale > 0 ? '+' : ''}${line.morale}%p.`
      // 길은 끊겼어도 실어 온 군량이 넉넉하면 사기가 돌아온다 — 「끊겼다 … 사기 +1%p」만 적어 앞뒤가 안 맞았다 (비평 12-26 #21)
      if (line.morale > 0 && line.lost === 0) return `${node(line.node)}의 보급로가 끊겼지만 실어 온 군량으로 버틴다. 현지 곡식 ${line.grain}섬.${change}`
      return `${node(line.node)}의 보급로가 끊겼다. 현지 곡식 ${line.grain}섬.${line.lost > 0 ? ` 군사 ${menN(line.lost)}명이 이탈했다.` : ''}${change}`
    }
    case 'hunger':
      return line.faction === viewer ? `도읍 군량이 부족해 부대 사기가 떨어졌다.${line.fled ? ` 군사 ${menN(line.fled)}명이 이탈했다.` : ''}` : null
    case 'envoy': {
      const about = line.about !== undefined ? fname(line.about) : ''
      // 남의 나라끼리 — 판이 움직이는 일(맺기·깨기)만 소문으로. 속셈은 그 나라에 첩자가 있거나 동맹일 때만 (형: "속셈은 아무에게나 드러내게 하지 말고")
      const knows = (f: string): boolean => after.relations?.[f < viewer ? `${f}|${viewer}` : `${viewer}|${f}`]?.state === 'ally'
        || (after.spies?.[viewer] ?? []).some((s) => s.until >= before.season && after.nodes[s.node]?.owner === f)
      const mind = (f: string, w: string): string => (knows(f) ? ` 첩자의 말로는: ${w}` : '')
      if (line.from !== viewer && line.to !== viewer) {
        if (!line.accepted || line.why === undefined) return null
        const a = fname(line.from)
        const b = fname(line.to)
        switch (line.ask) {
          case 'alliance': return `소문: ${josa(a, '과', '와')} ${josa(b, '이', '가')} 동맹을 맺었다.${mind(line.from, whyLine(line.why, about, b))}`
          case 'truce': return `소문: ${josa(a, '과', '와')} ${josa(b, '이', '가')} 화친했다.${mind(line.from, whyLine(line.why, about, b))}`
          case 'break': return `소문: ${josa(a, '이', '가')} ${josa(b, '과', '와')}의 약조를 깼다.${mind(line.from, whyLine(line.why, about, b))}`
          default: return null
        }
      }
      const other = line.from === viewer ? line.to : line.from
      // 어디를 함께 치나 · 빌린 군대가 어디를 지키나 (형: "어딜치자고 한건지도 좀 같이 말해줘라")
      const at = line.node !== undefined ? after.nodes[line.node] : undefined
      const atOwner = at?.owner !== null && at?.owner !== undefined ? fname(at.owner) : ''
      if (line.from === viewer) {
        if (line.ask === 'break') return `${josa(fname(other), '과', '와')}의 약조를 깼다.`
        if (line.ask === 'joint' && at !== undefined) {
          const place = `${atOwner !== '' ? `${atOwner}의 ` : ''}${at.name}`
          return line.accepted
            ? `${josa(fname(other), '이', '가')} ${josa(place, '을', '를')} 함께 치기로 했다. ${spanLabel(after, P.realm.pledgeSeasons)} 안에 그쪽 군대도 그리로 간다.`
            : `${josa(fname(other), '이', '가')} ${josa(place, '을', '를')} 함께 치자는 말을 거절했다.`
        }
        return line.accepted
          ? `${josa(fname(other), '이', '가')} ${josa(ASK_NAME[line.ask], '을', '를')} 받아들였다.`
          : `${josa(fname(other), '이', '가')} ${josa(ASK_NAME[line.ask], '을', '를')} 거절했다.`
      }
      if (line.ask === 'break') return `${josa(fname(other), '이', '가')} 우리와의 약조를 깼다.${mind(other, whyLine(line.why, about))} 이제 언제든 쳐들어올 수 있다.`
      return `${fname(other)}에서 ${ASK_NAME[line.ask]} 사신이 왔다.`
    }
    case 'custom':
      return customText(line, viewer, fname, node, after)
    case 'stationed': {
      if (line.faction === viewer) return `${josa(node(line.node), '에', '에')} 약속 없이 머무는 우리 군대를 ${fname(line.owner)}에서 언짢아한다: 호감이 내려간다.`
      if (line.owner === viewer) return `${fname(line.faction)} 군대가 약속 없이 ${josa(node(line.node), '에', '에')} 머문다.`
      return null
    }
    case 'recall': {
      if (line.faction === viewer && line.why === 'order') return `${josa(node(line.node), '으로', '로')} 가던 ${josa(nameArmy(line.army), '이', '가')} 발길을 돌린다: 떠난 고을로 돌아간다.`
      if (line.faction === viewer && line.owner !== undefined && line.why === 'halt') return `${josa(node(line.node), '이', '가')} 가는 사이 ${fname(line.owner)} 땅이 됐다: 싸우지 않는 사이라 ${josa(nameArmy(line.army), '이', '가')} 걸음을 멈춘다.`
      if (line.faction === viewer && line.owner !== undefined && line.why === 'held') return `${node(line.node)}에 ${fname(line.owner)} 군대가 먼저 와 있다: 싸우지 않는 사이라 ${josa(nameArmy(line.army), '은', '는')} 들어가지 않는다.`
      if (line.faction === viewer && line.owner !== undefined) return `${josa(node(line.node), '이', '가')} 가는 사이 ${fname(line.owner)} 땅이 됐다: 싸우지 않는 사이라 ${josa(nameArmy(line.army), '을', '를')} 돌린다.`
      if (line.faction === viewer) return `약조를 맺어 ${josa(node(line.node), '으로', '로')} 가던 ${josa(nameArmy(line.army), '을', '를')} 돌린다.`
      if (line.owner !== undefined) return null
      if (after.nodes[line.node]?.owner !== viewer) return null
      return `${josa(node(line.node), '으로', '로')} 오던 ${fname(line.faction)} 군대가 발길을 돌렸다.`
    }
    case 'relation': {
      const by = line.by
      const why = line.why
      // 남의 나라끼리 — 전쟁·동맹만 (누가 먼저 걸었나까지)
      if (line.a !== viewer && line.b !== viewer) {
        const [x, y] = by === line.b ? [line.b, line.a] : [line.a, line.b]
        if (line.state === 'war') {
          const how = why === 'betray' ? '약조를 깨고 쳐들어갔다' : why === 'tribute' ? '조공을 거절당하자 칼을 뽑았다' : why === 'sow' ? '이간에 넘어가 등을 돌렸다' : why === 'plot' ? '공작이 드러나 칼을 뽑았다'
            : why === 'council' ? '여섯 마을에 묻고 싸우기로 했다' : why === 'rescue' ? '동맹을 구하러 칼을 뽑았다' : '군대를 들였다'
          return by !== undefined ? `${josa(fname(x), '이', '가')} ${josa(fname(y), '과', '와')} 전쟁을 벌였다: ${how}.` : `${josa(fname(x), '과', '와')} ${fname(y)} 사이에 전쟁이 났다.`
        }
        if (line.state === 'ally') return `${josa(fname(x), '과', '와')} ${josa(fname(y), '이', '가')} 동맹을 맺었다.`
        return null
      }
      const other = line.a === viewer ? line.b : line.a
      const o = fname(other)
      switch (line.state) {
        case 'war':
          if (by === viewer) {
            if (why === 'council') return null // 풍습 줄(여섯 마을에 물었다)이 말한다
            if (why === 'rescue') return `${josa(o, '이', '가')} 우리 동맹의 도읍을 에웠다. 구하러 칼을 뽑는다. ${josa(o, '과', '와')} 전쟁이다.`
            if (why === 'tribute' || why === 'demand') return `${josa(o, '이', '가')} 우리 요구를 거절했다. ${josa(o, '과', '와')} 전쟁이다.`
            return why === 'betray' ? `우리가 약조를 깨고 ${josa(o, '을', '를')} 쳤다. 전쟁이다. 다른 나라들도 우리를 덜 믿는다.` : `우리가 ${josa(o, '을', '를')} 쳤다. 전쟁이다.`
          }
          if (by === other) {
            const how = why === 'betray' ? '약조를 깨고 쳐들어왔다' : why === 'attack' ? '우리를 쳤다'
              : why === 'tribute' ? '바치라는 요구를 우리가 거절하자 칼을 뽑았다' : why === 'demand' ? '우리가 그 요구를 거절하자 칼을 뽑았다'
                : why === 'plot' ? '우리가 보낸 공작이 드러나 노했다' : why === 'council' ? '여섯 마을에 묻고 싸우기로 뜻을 모았다'
                  : why === 'rescue' ? '우리가 그 동맹의 도읍을 에우자 구하러 나섰다' : '칼을 뽑았다'
            return `${josa(o, '이', '가')} 우리에게 전쟁을 걸어왔다. ${how}.`
          }
          return why === 'sow' ? `누군가의 이간으로 ${josa(o, '과', '와')} 틀어져 전쟁이 됐다.` : `${josa(o, '과', '와')} 전쟁이다.`
        case 'truce':
          // 동맹에서 한 칸 물러난 것 — 맺은 게 아니다
          if (why === 'distrust') return `${josa(o, '이', '가')} 우리를 덜 믿어 동맹을 거두고 화친만 남겼다.`
          if (why === 'plot' || why === 'sow') return `${josa(o, '과', '와')} 틀어져 동맹이 화친으로 물러났다.`
          return `${josa(o, '과', '와')} 화친을 맺었다.`
        case 'ally': return `${josa(o, '과', '와')} 동맹을 맺었다.`
        case 'neutral':
          if (why === 'break') return null // 사신 줄(약조를 깼다)이 이미 말한다
          if (why === 'distrust') return `${josa(o, '이', '가')} 우리를 믿지 못해 맺은 사이를 거뒀다.`
          if (why === 'plot') return `우리가 보낸 공작이 드러나 ${josa(o, '이', '가')} 등을 돌렸다.`
          if (why === 'tribute') return `섬기라는 말에 ${josa(o, '이', '가')} 노해 맺은 사이를 거뒀다.`
          return `${josa(o, '과', '와')}의 화친이 끝났다.`
      }
      return null
    }
    case 'exile': {
      if (line.faction !== viewer) return null
      const left = Math.max(1, line.until - after.season + 1)
      return line.moved === true
        ? `피해 있던 고을마저 빼앗겼다. 조정이 다시 ${josa(node(line.seat), '으로', '로')} 옮겼다. 도읍 ${josa(node(line.capital), '을', '를')} 되찾을 날이 ${turnsLabel(after, left)} 남았다.`
        : `도읍 ${josa(node(line.capital), '이', '가')} 무너졌다. 군장과 조정이 ${josa(node(line.seat), '으로', '로')} 피했다. ${turnsLabel(after, left)} 안에 도읍을 되찾지 못하면 나라가 끝난다.`
    }
    case 'retake':
      return line.faction === viewer ? `도읍 ${josa(node(line.capital), '을', '를')} 되찾았다! 조정이 돌아왔다.` : null
    case 'end':
      if (line.faction !== viewer) return null
      if (line.path === 'ironsea') {
        return line.outcome === 'win'
          ? '변진의 쇠가 우리 뱃길로 흘렀다. 이웃 나라들이 다 우리 철을 사 간다. 바다의 맹주가 되었다.'
          : `${josa(fname(line.by ?? ''), '이', '가')} 철과 뱃길을 쥐었다. 이웃이 다 그 철을 사 간다. 우리 판은 여기까지다.`
      }
      if (line.path === 'rite') {
        return line.outcome === 'win'
          ? '온 나라가 모여 하늘에 절했다. 큰 제사가 열리고, 군장들이 우리 소도 앞에 섰다.'
          : `${josa(fname(line.by ?? ''), '이', '가')} 큰 제사를 열었다. 온 나라가 그 소도 앞에 절했다. 우리 판은 여기까지다.`
      }
      if (line.path === 'suzerain') {
        return line.outcome === 'win'
          ? '여러 나라 군장이 모여 우리 군장을 진왕으로 받들었다. 맹주가 되었다.'
          : `${josa(fname(line.by ?? ''), '이', '가')} 진왕이 되었다. 여러 나라가 그 아래 섰다. 우리 판은 여기까지다.`
      }
      if (line.outcome === 'win') return '도읍을 넉넉히 차지했다. 이 판의 맹주가 되었다.'
      return after.nodes[after.factions[viewer]?.capital ?? '']?.owner === viewer
        ? '기한 안에 뜻을 이루지 못했다. 우리 판은 여기까지다.'
        : '도읍을 끝내 되찾지 못했다. 나라가 무너졌다.'
    case 'coalition': {
      // 합종 (coalition.ts) — 연합의 과녁이 본다. 이름은 깃발 줄이 먼저 보여 주니 글은 짧게
      if (line.against !== viewer) return null
      const names = line.members.map(fname).join('·')
      const left = (at: number | undefined): string => turnsLabel(after, Math.max(1, (at ?? after.season) - after.season))
      const who = line.who !== undefined ? fname(line.who) : ''
      switch (line.ev) {
        case 'form': return `연맹: ${josa(names, '이', '가')} 우리를 막으려 손을 잡았다. ${left(line.at)} 뒤 함께 쳐들어온다.`
        case 'strike': return `연맹군이 움직인다: ${josa(names, '이', '가')} 함께 칼을 뽑았다. ${left(line.at)} 동안 막아 내면 흩어진다.`
        case 'leave':
          return line.why === 'truce' ? `${josa(who, '이', '가')} 우리와 손잡고 연맹에서 빠졌다.`
            : line.why === 'beaten' ? `${josa(who, '은', '는')} 잇단 싸움에 져 연맹에서 물러났다.`
              : line.why === 'sow' ? `${josa(who, '이', '가')} 동맹과 틀어져 연맹에서 빠졌다.`
                : `${josa(who, '이', '가')} 무너져 연맹에서 사라졌다.`
        case 'broken': return `연맹이 와해되었다! ${josa(names, '이', '가')} 군사를 거두고 흩어진다.`
        case 'spent': return `연맹군이 우리 고을 ${line.took ?? 0}곳을 앗고 물러갔다.`
        case 'scatter': return '연맹이 와해되었다: 남은 나라가 모자라 더는 함께 치지 못한다.'
        case 'fade': return '연맹이 와해되었다: 우리를 두려워하던 마음이 걷혔다.'
      }
      return null
    }
    case 'suzerain': {
      // 맹주의 길 — 우리 것이면 맹약의 해, 남의 것이면 소문 (보고판이 모르는 나라 줄은 거른다)
      const left = Math.max(0, P.realm.suzerainSeasons - line.streak)
      if (line.faction === viewer) {
        return line.streak > 0
          ? `맹약의 해: 속국과 동맹의 셈 ${line.have}/${line.need}. 이대로 ${left}계절 더 버티면 진왕이 된다.`
          : `속국과 동맹의 셈 ${line.have}/${line.need}. 속국은 한 나라, 동맹은 반 나라로 센다. 다 채우면 맹약의 해가 시작된다.`
      }
      return line.streak > 0
        ? `소문: ${fname(line.faction)} 군장 곁에 군장들이 모였다. 이대로 ${left}계절이면 진왕이 된다. 그 맹약을 깨야 한다.`
        : `소문: ${fname(line.faction)} 군장 곁에 군장들이 모인다. 진왕을 바란다.`
    }
    case 'envoyHeld':
      if (line.from === viewer) return `${josa(fname(line.to), '이', '가')} 사신으로 간 ${josa(after.heroes[line.hero]?.name ?? '장수', '을', '를')} 붙잡았다.`
      if (line.to === viewer) return `${fname(line.from)}에서 온 사신 ${josa(after.heroes[line.hero]?.name ?? '장수', '을', '를')} 붙잡았다.`
      return null
    case 'sighted': {
      if (viewer !== before.player) return null
      const a = before.armies[line.army] ?? after.armies[line.army]
      let n = 0
      if (a !== undefined) for (const v of Object.values(a.mix)) n += v ?? 0
      const size = n > 0 ? ` ${menN(Math.max(10, Math.round(n / 10) * 10))}명 남짓.` : ''
      const hint = line.suspect === true ? ' 낌새가 수상하다. 몰래 치려는 것 같다.' : ''
      return `${fname(line.faction)} 군대가 ${node(line.from)}에서 ${josa(node(line.to), '으로', '로')} 가고 있다.${size}${hint}`
    }
  }
}

/**
 * 싸움 한 판을 차례로 (형: "확률에 따라 답이 정해져있긴 하지만 진행되는걸 실시간으로 되는듯 하게") — ui/realm/battlecard.ts 가 쓴다.
 * 판정은 이미 났다. 이 글은 그 결과를 한 줄씩 풀어 보여 줄 뿐이다.
 */
export const BATTLE_APPROACH: Readonly<Record<EdgeKind, string>> = nameTable('bApproach', {
  field: '들판을 가로질러 다가선다.',
  pass: '고갯길을 넘어 내려온다.',
  forest: '숲길을 헤치고 나온다.',
  reeds: '갈대숲에 몸을 숨기고 다가선다.',
  ford: '나루를 건너 물을 차고 오른다.',
  sea: '배를 대고 뭍에 오른다.',
  mudflat: '갯벌을 건너 발이 빠지며 다가선다.',
})

export const BATTLE_AMBUSH: Readonly<Record<'success' | 'caught' | 'none', string>> = nameTable('bAmbush', {
  success: '밤이 깊었다. 적은 아직 잠들어 있다.',
  caught: '어둠 속에서 북이 울린다. 들켰다. 적이 기다리고 있었다.',
  none: '해가 뜨자 두 진이 마주 선다.',
} as const)

/** 맞붙은 뒤 — 결과마다 두 줄 (공격하는 쪽의 눈) */
export const battleClash = (o: Outcome): readonly [string, string] => (lang() === 'en' ? CLASH_EN : BATTLE_CLASH)[o]
const CLASH_EN: Record<Outcome, readonly [string, string]> = {
  rout: ['Arrows rain down.', 'The enemy line collapses at the first clash.'],
  win: ['Spear meets spear. The lines push back and forth.', 'After a long struggle, the enemy starts to fall back.'],
  draw: ['Spear meets spear. The lines push back and forth.', 'The sun sets with no winner.'],
  lose: ['Enemy arrows rain down.', 'The line cannot hold and is pushed back.'],
  routed: ['Enemy arrows rain down.', 'The line breaks and scatters.'],
}
const BATTLE_CLASH: Record<Outcome, readonly [string, string]> = {
  rout: ['화살이 한 차례 쏟아진다.', '첫 부딪힘에 적진이 무너진다.'],
  win: ['창끝이 맞부딪힌다. 밀고 밀린다.', '한참 만에 적이 물러서기 시작한다.'],
  draw: ['창끝이 맞부딪힌다. 밀고 밀린다.', '해가 지도록 승부가 나지 않는다.'],
  lose: ['적의 화살이 쏟아진다.', '버티지 못하고 뒤로 밀린다.'],
  routed: ['적의 화살이 쏟아진다.', '진이 무너져 뿔뿔이 흩어진다.'],
}

type Battle = Extract<ReportLine, { kind: 'battle' }>

/** 이름의 첫 마디 — "삼랑 나루 마을" → "삼랑" */
/** 땅을 이르는 흔한 낱말 — 싸움 이름의 뿌리로는 뜻이 없다 */
const GENERIC_ROOT = new Set(['갯벌', '바다', '나루', '들', '벌', '섬', '고개', '마을', '포구', '항구', '산성', '도읍', '빈땅', '새'])
function rootName(name: string): string {
  return name.split(' ')[0] ?? name
}
/** 끝이 이미 그 말이면 또 붙이지 않는다 — "너른벌" + "벌" → "너른벌" */
function withTail(root: string, tail: string): string {
  return root.endsWith(tail) ? root : `${root}${tail}`
}

/**
 * 싸움의 이름 — 싸운 땅에서 딴다 (형: "황산벌전투 옥포해전 칠천량전투 이런것들 … 그지역들을따서").
 * 바다로 왔으면 "○○ 바다 싸움", 나루·갈대 물가면 "○○나루 싸움", 고개면 "○○재 싸움", 갯벌이면 "○○ 갯벌 싸움",
 * 숲이면 "○○숲 싸움", 성(도읍·산성·목책) 앞이면 "○○성 싸움", 그 밖은 "○○벌 싸움". ○○ 은 그 고을 이름의 첫 마디.
 */
export function battleName(r: Realm, l: Pick<Battle, 'node' | 'field' | 'edge' | 'via' | 'approach'>): string {
  const node = r.nodes[l.node]
  let root = rootName(node?.name ?? l.node)
  // 고을 이름의 첫 마디가 땅 낱말뿐이면("갯벌 마을" → 갯벌) 그 땅 주인 나라 이름으로 — "갯벌 바다 싸움" 대신 "가락 바다 싸움"
  if (GENERIC_ROOT.has(root) && node?.owner != null) root = (r.factions[node.owner]?.name ?? root).replace(/(국|부)$/, '')
  if (l.edge && r.edges[l.edge]?.waterway === 'river') return lang() === 'en' ? t('bn.river', { root: rn(root) }) : `${root} 강 싸움`
  const kind = l.field === true && l.edge !== undefined ? r.edges[l.edge]?.kind : l.via
  if (lang() === 'en') return battleNameEn(rn(root), kind, l.field !== true && node !== undefined && (node.kind === 'capital' || node.kind === 'fort' || node.tags.includes('palisade') || l.approach === 'cliff'))
  switch (kind) {
    case 'sea': return `${root} 바다 싸움`
    case 'ford': case 'reeds': return `${withTail(root, '나루')} 싸움`
    case 'pass': return `${withTail(root, '재')} 싸움`
    case 'mudflat': return `${root} 갯벌 싸움`
    case 'forest': if (l.field === true) return `${withTail(root, '숲')} 싸움`; break
    default: break
  }
  const walled = node !== undefined && (node.kind === 'capital' || node.kind === 'fort' || node.tags.includes('palisade') || l.approach === 'cliff')
  if (l.field !== true && walled) return `${withTail(root, '성')} 싸움`
  return `${withTail(root, '벌')} 싸움`
}

/** 영어 화면의 싸움 이름 (첫 30분 · 12-01) — 바다 · 나루 · 고개 · 갯벌 · 숲 · 성 · 벌 */
function battleNameEn(root: string, kind: string | undefined, walled: boolean): string {
  if (kind === 'sea') return t('bn.sea', { root })
  if (kind === 'ford' || kind === 'reeds') return t('bn.ford', { root })
  if (kind === 'pass') return t('bn.pass', { root })
  if (kind === 'mudflat') return t('bn.mudflat', { root })
  if (kind === 'forest') return t('bn.forest', { root })
  return walled ? t('bn.siege', { root }) : t('bn.field', { root })
}

/** 무리를 부르는 이름 — 그 무리에 든 병종 (많은 차례로 둘까지): "창병·방패병" · "궁수" · "기병" */
export function groupLabel(mix: Readonly<Partial<Record<UnitKind, number>>>, g: Grp): string {
  const ks = (Object.keys(mix) as UnitKind[]).filter((k) => (mix[k] ?? 0) > 0 && groupOf(k) === g).sort((p, q) => (mix[q] ?? 0) - (mix[p] ?? 0))
  if (ks.length === 0) return GROUP_NAME[g]
  return ks.slice(0, 2).map((k) => tnFrom('unit', k, UNIT_NAME[k])).join('·')
}
export const GROUP_NAME: Readonly<Record<Grp, string>> = nameTable('grp', { front: '앞줄', bows: '활', horse: '기병' })

/** 명령마다 그 무리가 한 일 — 끝이 '-다' (잇는 꼴은 '-고') */
const DID: Readonly<Partial<Record<Cmd, string>>> = {
  charge: '창끝을 낮추고 돌격했다', hold: '방패를 겹쳐 방진을 쳤다', open: '앞줄을 벌려 활에 길을 텄다',
  ford: '여울목을 막아섰다', rocks: '비탈 위에서 바위를 굴렸다', gate: '성문을 들이쳤다', ram: '뱃머리로 들이받았다',
  volley: '화살비를 퍼부었다', counter: '맞은편 궁수를 겨눠 맞쏘았다', fire: '불화살을 날렸다', height: '높은 곳에서 내리쏘았다',
  flank: '옆으로 돌아 들어갔다', punch: '앞줄 사이로 내달았다', pursue: '흔들리는 맞은편을 쫓았다', guard: '장수 곁을 지켰다',
}
const did = (c: Cmd): string => DID[c] ?? '맞섰다'
const didAnd = (c: Cmd): string => did(c).replace(/다$/, '고')

/** 싸움 이야기를 짓는 데 쓰는 것 — [공격 쪽, 지킴 쪽] */
export interface StoryCtx {
  /** 쪽을 부르는 말 — 우리 쪽은 '우리', 맞은편은 '적' */
  readonly side: readonly [string, string]
  /** 장수 이름 — 없으면 null */
  readonly hero: readonly [string | null, string | null]
  /** 처음 병종 */
  readonly mix: readonly [Readonly<Partial<Record<UnitKind, number>>>, Readonly<Partial<Record<UnitKind, number>>>]
  /** 처음 사기 · 처음 사람 */
  readonly m0: readonly [number, number]
  readonly men0: readonly [number, number]
  /** 장수 id → 이름 — 장수가 여럿인 싸움에서 나선 이·잡힌 이를 부른다 */
  readonly names?: Readonly<Record<string, string>>
}

/** 그 판의 이야기 틀 — 보는 나라가 낀 쪽이 '우리', 맞은편이 '적' (안 꼈으면 나라 이름). 판 기록(start)이 없으면 null */
export function storyCtx(r: Realm, l: { readonly start?: Battle['start'] | undefined; readonly atkFaction?: string | undefined; readonly defender: string }, viewer: string): StoryCtx | null {
  const st = l.start
  if (st === undefined) return null
  const fname = (f: string | undefined): string => (f !== undefined ? (r.factions[f]?.name ?? '?') : '?')
  const side: [string, string] = l.atkFaction === viewer ? ['우리', '적'] : l.defender === viewer ? ['적', '우리'] : [fname(l.atkFaction), fname(l.defender)]
  const hn = (id: string | null): string | null => (id !== null ? (r.heroes[id]?.name ?? null) : null)
  return {
    side, hero: [hn(st.heroes[0]), hn(st.heroes[1])], mix: st.mix ?? [{}, {}], m0: [st.morale[0], st.morale[1]], men0: [st.men[0], st.men[1]],
    names: Object.fromEntries([st.heroes[0], st.heroes[1], ...(st.aides?.[0] ?? []), ...(st.aides?.[1] ?? [])].flatMap((id) => (id !== null && r.heroes[id] !== undefined ? [[id, r.heroes[id]!.name]] : []))),
  }
}

/** 소도의 신령 이름 (raid/giant.ts GIANT_NAMES 와 같은 이름) */

const ix = (s: 'a' | 'd'): 0 | 1 => (s === 'a' ? 0 : 1)
const opp = (s: 'a' | 'd'): 'a' | 'd' => (s === 'a' ? 'd' : 'a')
const ppl = (n: number): string => `${menN(n)}명`

/**
 * 한 합의 이야기 — 두세 문장 (형: "누가 얼마가 어떻게 공격한거고 그게 어떻게 된거고 몇명이 어떻게 침투해서 어떤작전으로 시도를 했고
 * 어떻게된 어느쪽 군사들이 어떻게 와해됐는지"). 장수의 일(사로잡기·겨루기·물러나기) → 앞줄 맞붙음 → 크게 잃게 한 일 차례로,
 * 그 합에 새로 흔들린 쪽이 있으면 끝에 한 줄.
 */
export function roundStory(rd: RoundLog, prev: RoundLog | undefined, c: StoryCtx): string[] {
  if (lang() === 'en') return roundStoryEn(rd, prev, c)
  const acts = rd.acts ?? []
  const who = (s: 'a' | 'd'): string => c.side[ix(s)]
  const grp = (s: 'a' | 'd', g: Grp | 'lead' | undefined): string => (g === undefined || g === 'lead' ? '장수' : groupLabel(c.mix[ix(s)], g))
  const heroOf = (s: 'a' | 'd'): string => c.hero[ix(s)] ?? `${who(s)} 장수`
  /** 나선 이 · 잡힌 이 — 그 이름이 있으면 (장수가 여럿인 싸움) */
  const named = (id: string | undefined, s: 'a' | 'd'): string => (id !== undefined ? c.names?.[id] : undefined) ?? heroOf(s)
  const orderOf = (s: 'a' | 'd'): RoundOrder | undefined => (s === 'a' ? rd.oa : rd.od)
  const out: string[] = []

  // 장수의 일
  for (const a of acts) {
    if (a.g !== 'lead') continue
    const x = a.s
    const y = opp(x)
    if (a.c === 'art' && a.art !== undefined) {
      // 장수의 비기 — 그 장수의 이름으로 (형: "싸우는 장수의 특별한 액티브 스킬")
      const hx = named(a.hero, x)
      const hy = heroOf(y)
      const line: Record<Art, string> = {
        snipe: `${josa(hx, '이', '가')} 몸소 활을 당겨 ${josa(hy, '을', '를')} 맞혔다: ${who(y)} 진이 술렁인다.`,
        rite: `${hx}의 진중에서 굿판이 벌어졌다. 북과 방울 소리에 ${who(x)} 군사들이 들끓는다.`,
        sway: a.res === 'hit' ? `${josa(hx, '이', '가')} 무기를 버리면 살려 준다고 외쳤다. 흔들리던 ${who(y)} 군사 ${josa(ppl(a.tl ?? 0), '이', '가')} 창을 내려놓았다.` : `${josa(hx, '이', '가')} 항복하라 외쳤지만 ${who(y)} 군사들은 꿈쩍도 않는다.`,
        stand: `${josa(hx, '이', '가')} 백 사람의 이름을 하나하나 부르며 버티라 했다. ${who(x)} 군사들이 이를 악문다.`,
        ambush: a.res === 'hit' ? `${hx}의 날랜 무리가 샛길로 돌아 먼저 덮쳤다. ${who(y)} ${grp(y, a.tg)} ${josa(ppl(a.tl ?? 0), '이', '가')} 쓰러졌다.` : `${hx}의 날랜 무리가 샛길로 돌았지만 칠 데가 없었다.`,
        vanguard: a.breakthrough !== undefined ? `${hx}의 선봉 돌파 · ${a.breakthrough}/3. ${a.breakthrough > 0 ? `적 앞줄 ${ppl(a.tl ?? 0)} 손실, 아군 앞줄이 열린 틈으로 진격한다.` : '돌파하지 못해 본대에 합류했다. 각성은 유지된다.'}` : `${josa(hx, '이', '가')} 칼을 뽑아 맨 앞에 섰다. ${who(x)} 앞줄이 함성을 지른다.`,
        feint: a.res === 'won' ? `${josa(hx, '이', '가')} 물러나는 척하자 ${who(y)} 군사가 우르르 달려들었다. 기다리던 옆구리 공격에 걸렸다.` : `${josa(hx, '이', '가')} 물러나는 척했지만 ${who(y)} 군사는 따라오지 않았다.`,
        order: `${josa(hx, '이', '가')} 흐트러진 진을 다잡았다. ${who(x)} 대열이 다시 선다.`,
        shout: `${josa(hx, '이', '가')} 크게 외쳐 군사를 일으켰다. ${who(x)} 군사들의 기세가 오른다.`,
      }
      out.push(line[a.art])
    } else if (a.c === 'wake' && a.wake !== undefined) {
      // 각성기 — 불꽃 하나를 태워 그 합의 규칙을 꺾는다 (tactics 'wake' · 위원회 11-04 던파 ①)
      const hx = named(a.hero, x)
      const line: Record<typeof a.wake, string> = {
        earth: `${josa(hx, '이', '가')} 불꽃 하나를 태웠다. 곰이 일어서듯 ${who(x)} 진이 땅에 뿌리를 내린다. 이 싸움에선 무너지지 않는다.`,
        wind: `${josa(hx, '이', '가')} 불꽃 하나를 태웠다. 학의 날개 같은 바람이 일어 ${who(y)} 화살이 허공에서 흩어진다.`,
        fire: `${josa(hx, '이', '가')} 불꽃 하나를 태웠다. 범이 포효하듯 ${who(x)} 군사가 밀려도 물러서지 않는다.`,
        water: `${josa(hx, '이', '가')} 불꽃 하나를 태웠다. 용이 물마루를 일으키자 쓰러졌던 ${who(x)} 군사가 하나둘 다시 일어선다.`,
        bolt: `${josa(hx, '이', '가')} 불꽃 하나를 태웠다. 매가 높이 떠 ${who(y)} 진을 내려다본다. 이 싸움에선 ${who(y)} 수가 먼저 보인다.`,
      }
      out.push(line[a.wake])
    } else if (a.c === 'retreat') {
      if (a.res === 'fail') out.push(`${josa(who(x), '이', '가')} 징을 쳐 군사를 물리려 했지만 ${who(y)} 군사가 따라붙었다. 등을 보인 채 ${josa(ppl(a.sl ?? 0), '을', '를')} 잃었다.`)
      else out.push(`${josa(who(x), '이', '가')} 징을 쳐 군사를 물렸다. 물러나며 ${josa(ppl(a.sl ?? 0), '을', '를')} 잃었다.`)
    } else if (a.c === 'duel') {
      const hx = named(a.hero, x)
      out.push(`${josa(hx, '이', '가')} 앞으로 나서 ${josa(heroOf(y), '과', '와')} 겨뤘다: `
        + (a.res === 'won' ? `${josa(heroOf(y), '이', '가')} 말에서 떨어졌다. ${who(y)} 군사들이 술렁인다.` : `${josa(hx, '이', '가')} 밀려 다쳤다. ${who(x)} 군사들이 술렁인다.`))
    } else if (a.c === 'capture') {
      const yo = orderOf(y)
      const where = (c.mix[ix(x)].horse ?? 0) + (c.mix[ix(x)].scout ?? 0) > 0 ? '말을 달려 적진 옆을 돌아' : yo?.front === 'open' ? '벌어진 앞줄 틈으로' : '앞줄 틈을 비집고'
      const guard = yo?.horse === 'guard' ? `기병이 둘러싼 호위 ${ppl(a.guard ?? 0)}` : `장수 곁 호위 ${ppl(a.guard ?? 0)}`
      out.push(a.res === 'ok'
        ? `${who(x)} 날랜 무리 ${josa(ppl(a.n), '이', '가')} ${where} 파고들어 ${josa(guard, '을', '를')} 뚫고 ${josa(named(a.hero, y), '을', '를')} 사로잡았다!`
        : `${who(x)} 날랜 무리 ${josa(ppl(a.n), '이', '가')} ${where} 파고들었으나 ${guard}에 막혔다: ${josa(ppl(a.sl ?? 0), '을', '를')} 잃고 돌아섰다.`)
    }
  }

  // 앞줄 맞붙음 — 두 쪽 앞줄을 한 문장으로
  const fr = acts.filter((a) => a.g === 'front' && a.tg === 'front')
  if (fr.length > 0) {
    const win = fr.find((a) => a.res === 'won')
    const lose = fr.find((a) => a.res === 'lost')
    const f0 = fr[0]!
    if (win !== undefined) {
      const x = win.s
      const y = opp(x)
      const yc = orderOf(y)?.front
      const lg = grp(y, 'front')
      let why: string
      if (win.c === 'hold' || win.c === 'ford' || win.c === 'rocks') why = `달려든 ${josa(`${who(y)} ${lg}`, '이', '가')} 방패 벽에 부딪혀 꺾였다`
      else if (win.c === 'open') why = `서 있는 ${who(y)} 방진이 화살받이가 됐다`
      else if (yc === 'open') why = `벌어진 ${who(y)} 앞줄을 뚫고 들어갔다`
      else if (lose !== undefined || yc === 'hold') why = `흔들리던 ${who(y)} 방진이 뚫렸다`
      else why = `${josa(`${who(y)} ${lg}`, '이', '가')} 밀렸다`
      out.push(`${who(x)} ${grp(x, 'front')} ${josa(ppl(win.n), '이', '가')} ${did(win.c)}: ${why}. ${who(y)} 앞줄 ${josa(ppl(win.tl ?? 0), '이', '가')} 쓰러지고 ${(win.sl ?? 0) > 0 ? `${josa(who(x), '은', '는')} ${josa(ppl(win.sl ?? 0), '을', '를')} 잃었다` : `${josa(who(x), '은', '는')} 하나도 잃지 않았다`}.`)
    } else if (f0.res === 'stall') {
      const [p, q] = fr.length > 1 ? [fr[0]!, fr[1]!] : [f0, undefined]
      out.push(q !== undefined
        ? `${who(p.s)} ${grp(p.s, 'front')} ${josa(ppl(p.n), '과', '와')} ${who(q.s)} ${grp(q.s, 'front')} ${josa(ppl(q.n), '이', '가')} 마주 섰으나 서로 버티며 크게 붙지 않았다.`
        : `${who(p.s)} ${grp(p.s, 'front')} ${josa(ppl(p.n), '이', '가')} ${did(p.c)}.`)
    } else if (fr.length > 1) {
      const [p, q] = [fr[0]!, fr[1]!]
      out.push(`${who(p.s)} ${grp(p.s, 'front')} ${josa(ppl(p.n), '이', '가')} ${didAnd(p.c)} ${who(q.s)} ${grp(q.s, 'front')} ${josa(ppl(q.n), '은', '는')} ${did(q.c)}: `
        + `${p.c === 'hold' && q.c === 'charge' || p.c === 'charge' && q.c === 'hold' ? '흔들리던 방진이라 돌격을 꺾지 못하고 ' : ''}맞붙어 ${who(p.s)} ${ppl(p.sl ?? 0)}, ${who(q.s)} ${josa(ppl(q.sl ?? 0), '이', '가')} 쓰러졌다.`)
    } else {
      out.push(`${who(f0.s)} ${grp(f0.s, 'front')} ${josa(ppl(f0.n), '이', '가')} ${did(f0.c)}: ${who(opp(f0.s))} ${josa(ppl(f0.tl ?? 0), '이', '가')} 쓰러졌다.`)
    }
  }

  // 그 밖의 일 — 크게 잃게 한 차례로 (헛걸음·막힘도 이야기다)
  const rest = acts.filter((a) => a.g !== 'lead' && !(a.g === 'front' && a.tg === 'front') && a.c !== 'guard' && !(a.c === 'punch' && a.res === 'hit'))
    .filter((a) => (a.tl ?? 0) > 0 || a.res === 'blocked' || a.res === 'wasted' || a.res === 'fail')
    .sort((p, q) => (q.tl ?? 0) - (p.tl ?? 0))
  for (const a of rest) {
    if (out.length >= 3) break
    const x = a.s
    const y = opp(x)
    const me = `${who(x)} ${grp(x, a.g)} ${josa(ppl(a.n), '이', '가')}`
    const them = `${who(y)} ${grp(y, a.tg)}`
    const tl = ppl(a.tl ?? 0)
    if (a.c === 'charge') out.push(`${who(x)} 돌격이 그대로 ${them}까지 덮쳐 ${josa(tl, '이', '가')} 쓰러졌다.`)
    else if (a.c === 'punch') out.push(`${me} 앞줄 사이로 내달았으나 ${who(y)} 방진에 부딪혀 크게 다쳤다.`)
    else if (a.c === 'fire') out.push(a.res === 'fail'
      ? `${me} 불화살을 날렸으나 바람이 돌아 불길이 ${who(x)} 쪽으로 왔다.`
      : `${me} 불화살을 날렸다: 불길이 ${who(y)} 진으로 번져 ${josa(tl, '이', '가')} 쓰러졌다.`)
    else if (a.res === 'wasted') out.push(a.c === 'pursue'
      ? `${me} 쫓으러 나섰으나 ${josa(who(y), '은', '는')} 아직 흔들리지 않았다. 헛걸음이었다.`
      : `${me} 맞쏠 적 궁수가 없어 화살만 버렸다.`)
    else if (a.c === 'flank' && a.res === 'blocked') out.push(`${me} 옆으로 돌았으나 ${who(y)} 기병이 막아섰다: 말끼리 맞붙어 ${who(y)} ${ppl(a.tl ?? 0)}, ${who(x)} ${josa(ppl(a.sl ?? 0), '이', '가')} 떨어졌다.`)
    else if (a.c === 'flank') out.push(`${me} 옆으로 돌아 ${them}의 옆구리를 쳤다. ${them} ${josa(tl, '이', '가')} 쓰러졌다.`)
    else if (a.res === 'won') out.push(`${me} 서 있는 ${them} 위로 화살비를 퍼부었다. 방패 벽 너머로 ${josa(tl, '이', '가')} 쓰러졌다.`)
    else out.push(`${me} ${did(a.c)}: ${them} ${josa(tl, '이', '가')} 쓰러졌다.`)
  }

  // 새로 흔들린 쪽
  for (const s of ['a', 'd'] as const) {
    const m = s === 'a' ? rd.ma : rd.md
    const was = prev === undefined ? c.m0[ix(s)] : s === 'a' ? prev.ma : prev.md
    const base = Math.max(0.05, c.m0[ix(s)])
    if (rd.ev !== 'capture-ok' && rd.ev !== 'retreat' && m / base < P.realm.tacHoldSteady && was / base >= P.realm.tacHoldSteady) out.push(`${who(s)} 진이 흔들린다: 깃발이 기울고 대열이 성기다.`)
  }
  return out
}

/** 싸움이 끝난 까닭 — 진 쪽이 왜 무너졌나 (한 줄) */
export function endStory(l: Pick<Battle, 'outcome' | 'endWhy' | 'rounds'> & Partial<Pick<Battle, 'clock' | 'dusk'>>, c: StoryCtx): string {
  const rds = l.rounds ?? []
  const last = rds[rds.length - 1]
  const atkLost = l.outcome === 'lose' || l.outcome === 'routed'
  let loser: 'a' | 'd' = atkLost ? 'a' : 'd'
  if (l.endWhy === 'retreat' && last?.by !== undefined) loser = last.by
  // 해시계 — 낮 싸움은 해가 지며, 밤 싸움(기습·야습)은 날이 밝으며 끝난다. 한 합 더 싸웠으면 그 너머
  const night = l.clock?.night === true
  const over = l.clock !== undefined && rds.length > l.clock.slots
  const dusk = l.dusk?.[l.dusk.length - 1]
  if (l.endWhy === 'withdraw' && dusk !== undefined && (dusk.a === 'retreat') !== (dusk.d === 'retreat')) loser = dusk.a === 'retreat' ? 'a' : 'd'
  const when = night ? (over ? '해가 높이 뜨자' : '날이 밝자') : over ? '밤이 깊자' : '해가 지자'
  const w = opp(loser)
  const L = c.side[ix(loser)]
  const now = (s: 'a' | 'd'): number => Math.round(c.men0[ix(s)] * (last === undefined ? 1 : s === 'a' ? last.na : last.nd))
  switch (l.endWhy) {
    case 'captured': return `${josa(c.hero[ix(loser)] ?? `${L} 장수`, '이', '가')} 사로잡히자 ${L} 군사들은 이끌 사람을 잃고 흩어졌다.`
    case 'men': return `${L} 군사가 ${ppl(c.men0[ix(loser)])}에서 ${josa(ppl(now(loser)), '으로', '로')} 줄자 더 버티지 못하고 무너졌다.`
    case 'morale': {
      // 가장 크게 꺾인 무리
      const g0 = c.mix[ix(loser)]
      const ga = last === undefined ? undefined : loser === 'a' ? last.ga : last.gd
      let worst: Grp | null = null
      let wf = 1
      for (const g of ['front', 'bows', 'horse'] as const) {
        let n0 = 0
        for (const k of Object.keys(g0) as UnitKind[]) if (groupOf(k) === g) n0 += g0[k] ?? 0
        if (n0 <= 0 || ga?.[g] === undefined) continue
        const f = ga[g]! / n0
        if (f < wf) { wf = f; worst = g }
      }
      const g = worst !== null ? `${josa(groupLabel(g0, worst), '이', '가')} 꺾이자 ` : ''
      return `${L} ${g}기세가 무너져 군사들이 등을 보이고 달아났다.`
    }
    case 'retreat': return `${josa(L, '이', '가')} 더 잃기 전에 징을 쳐 물러났다.`
    case 'withdraw':
      if (l.outcome === 'draw') return `${when} 두 쪽 다 진을 거두고 물러났다.`
      return night ? `${when} ${josa(L, '은', '는')} 더 버티지 않고 진을 거두어 물러났다.` : `${when} ${josa(L, '은', '는')} 어둠을 틈타 진을 거두어 물러났다.`
    case 'draw': return l.clock === undefined ? '어느 쪽도 무너지지 않아 날이 저물자 서로 물러났다.' : `어느 쪽도 무너지지 않은 채 ${when} 두 쪽 다 진을 쳤다. 승부가 나지 않았다.`
    default:
      if (l.outcome === 'draw') return l.clock === undefined ? '어느 쪽도 무너지지 않아 날이 저물자 서로 물러났다.' : `어느 쪽도 무너지지 않은 채 ${when} 두 쪽 다 진을 쳤다. 승부가 나지 않았다.`
      return `${l.clock === undefined ? '끝까지' : night ? (over ? '아침 해가 높이 뜰 때까지' : '날이 밝을 때까지') : over ? '밤늦게까지' : '해가 질 때까지'} 맞붙은 끝에 ${c.side[ix(w)]} 쪽이 더 많이 남아 싸움터를 차지했다.`
  }
}

/**
 * 장수 능력치 여섯의 이름 (docs/realm/HEROES.md §1) — 두 글자로 (형: "한글자로 하지말고 두글자로. 한자 하나로는 이해하기 힘들다고").
 * 열쇠는 Hero 의 칸 이름 (tong · uiri 는 장수 첫판에서 더한다). 순서가 육각형의 꼭짓점 순서다.
 * 궁술은 뺐다 — 형: "장군 특성에 궁술?? 암살자를 보내야지 장군 지혼자 왜 가냐?" 활은 자객(공작 암살 · 명궁 특성)의 몫.
 */
export const STAT_NAME = nameTable('stat', {
  mu: '무예', tong: '통솔', ryak: '지략', chi: '내정', deok: '매력', uiri: '의리',
} as const)

/** 공작 다섯 (plots.ts) — 화면의 이름 · 한 줄 · 먹혔을 때 보고 */
export const PLOT_NAME: Record<PlotOp, string> = {
  rumor: '소문', sow: '이간', bribe: '매수', burn: '방화', spy: '첩자', assassin: '암살', rescue: '구출',
}

export const plotDoes = (op: PlotOp, c: ClockKind): string => (lang() === 'en' ? PLOT_DOES_EN : PLOT_DOES)[op](c)
const PLOT_DOES_EN: Record<PlotOp, (c: ClockKind) => string> = {
  rumor: () => 'Spread ominous rumors in their camp to lower morale',
  sow: () => 'Drive two nations apart. Truces break, and war may follow',
  bribe: (c) => `Bribe the town militia. They will not fight for ${spanLabel(c, P.realm.plotBribeSeasons)}`,
  burn: () => 'Set fire to their storehouse and burn their grain',
  spy: (c) => `Place a spy in the town. See its strength at all times for ${spanLabel(c, P.realm.plotSpySeasons)}`,
  assassin: () => 'Send an assassin by night to shoot an enemy hero. A ruler deep in the capital cannot be targeted. A hit wounds or kills. If spotted, the assassin may be caught',
  rescue: () => 'Free our captured hero from prison by night. Take down every guard to bring them out. If spotted, whoever you sent may be captured too',
}
const PLOT_DOES: Record<PlotOp, (c: ClockKind) => string> = {
  rumor: () => '그 나라 진중에 흉흉한 소문을 퍼뜨려 군사들 기운을 꺾는다',
  sow: () => '두 나라 사이를 갈라놓는다. 화친이 깨지고, 전쟁이 붙기도 한다',
  bribe: (c) => `그 마을 장정들을 매수한다. ${spanLabel(c, P.realm.plotBribeSeasons)} 동안 싸우러 나오지 않는다`,
  burn: () => '그 나라 창고에 불을 놓아 곡식을 태운다',
  spy: (c) => `그 마을에 첩자를 심는다. ${spanLabel(c, P.realm.plotSpySeasons)} 동안 군세가 늘 보인다`,
  assassin: () => '밤에 자객을 보내 적장을 쏜다. 군주는 도읍 깊이 있어 못 노린다. 맞히면 다치거나 죽는다. 들키면 자객이 잡힌다',
  rescue: () => '잡혀간 우리 장수를 밤에 옥에서 빼낸다. 보초를 다 쓰러뜨리면 데려 나온다. 들키면 보낸 이도 잡힐 수 있다',
}

/** 공작이 안 됐을 때 — 무엇을 하려다 왜 안 됐는지 한 문장 (형 2026-10-20: "\"공작이 틀어졌다. 첩자.\" 이게 뭔말이야. 알아들을수있게 써라좀") */
const PLOT_FAIL: Record<PlotOp, (target: string, where: string, other: string) => string> = {
  rumor: (t) => `${t} 진중에 소문을 퍼뜨리려 했지만 아무도 믿지 않았다. 군사들 기운은 그대로다.`,
  sow: (t, _w, o) => `${josa(t, '과', '와')} ${josa(o, '을', '를')} 갈라놓으려 했지만 두 나라는 우리 말을 믿지 않았다.`,
  bribe: (_t, w) => `${w} 장정들을 매수하려 했지만 값을 받지 않았다. 그대로 싸우러 나온다.`,
  burn: (t) => `${t} 창고에 불을 놓으려 했지만 지키는 눈이 많아 다가가지 못했다.`,
  spy: (_t, w) => `${w}에 첩자를 심으려 했지만 마을에 섞여 들지 못했다. 군세는 여전히 안 보인다.`,
  assassin: (t) => `${t} 진중으로 자객을 보냈지만 활을 겨눌 틈이 없었다.`,
  rescue: (t) => `${t} 옥으로 사람을 보냈지만 보초를 뚫지 못했다.`,
}

const PLOT_DONE: Record<PlotOp, (target: string, where: string, other: string, c: ClockKind) => string> = {
  rumor: (t) => `${t} 진중에 소문이 돌아 군사들 기운이 꺾였다.`,
  sow: (t, _w, o) => `${josa(t, '과', '와')} ${o} 사이가 틀어졌다.`,
  bribe: (_t, w, _o, c) => `${w} 장정들이 ${spanLabel(c, P.realm.plotBribeSeasons)} 동안 나서지 않는다.`,
  burn: (t) => `${t} 창고가 불탔다.`,
  spy: (_t, w, _o, c) => `${w}에 첩자를 심었다. ${spanLabel(c, P.realm.plotSpySeasons)} 동안 군세가 보인다.`,
  assassin: (t) => `${t} 진중에 자객의 화살이 날아들었다.`,
  rescue: (t) => `${t} 옥에서 우리 장수를 빼냈다.`,
}

/**
 * 무장 단계의 이름 — 병종을 가리지 않는 말 (형: "쇠칼을 들려뽑는다? 이게 좀 말이안됨" — 궁수에게 쇠칼은 없다).
 * 병종마다의 이름은 GEAR_NAME. 철이 아니면 무엇으로 싸우나: 돌·나무·뼈, 그리고 청동.
 */
export const EQUIP_NAME: Readonly<Record<Equip, string>> = nameTable('equip', {
  stone: '돌·나무 무장', bronze: '청동 무장', ironTip: '철 무기 무장', iron: '철갑 무장', leather: '청동 무장', ringSword: '고리칼',
})

/** 단계의 짧은 이름 — 표의 머리 */
export const TIER_NAME: Readonly<Record<Equip, string>> = nameTable('tier', {
  stone: '돌·나무', bronze: '청동', ironTip: '철 무기', iron: '철갑', leather: '청동', ringSword: '고리칼',
})

/** 병종마다 단계마다 드는 것 — "쇠날 창" · "쇠촉 화살" · "쇠 테 방패" */
export const GEAR_NAME: Readonly<Record<UnitKind, Readonly<Record<Equip, string>>>> = nameTable2('gear', {
  spear: { stone: '돌창', bronze: '청동창', ironTip: '쇠날 창', iron: '쇠창과 쇠비늘 갑옷', leather: '청동창', ringSword: '고리칼과 쇠비늘 갑옷' },
  bow: { stone: '뼈촉 화살', bronze: '청동촉 화살', ironTip: '쇠촉 화살', iron: '쇠촉 화살과 쇠비늘 갑옷', leather: '청동촉 화살', ringSword: '쇠촉 화살과 고리칼' },
  shield: { stone: '나무 방패', bronze: '청동 장식 방패와 가죽 갑옷', ironTip: '쇠 테 방패', iron: '쇠 테 방패와 쇠비늘 갑옷', leather: '청동 장식 방패와 가죽 갑옷', ringSword: '쇠 방패와 고리칼' },
  pike: { stone: '나무 긴창', bronze: '청동 긴창', ironTip: '쇠날 긴창', iron: '쇠 긴창과 쇠비늘 갑옷', leather: '청동 긴창', ringSword: '쇠 긴창과 고리칼' },
  horse: { stone: '나무 창과 맨 말', bronze: '청동창과 가죽 말갖춤', ironTip: '쇠날 창과 가죽 말갖춤', iron: '쇠창과 쇠 말갖춤', leather: '청동창과 가죽 말갖춤', ringSword: '고리칼과 쇠 말갖춤' },
  crossbow: { stone: '나무 쇠뇌', bronze: '청동 방아쇠 쇠뇌', ironTip: '쇠촉 쇠뇌', iron: '쇠촉 쇠뇌와 쇠비늘 갑옷', leather: '청동 방아쇠 쇠뇌', ringSword: '쇠촉 쇠뇌와 고리칼' },
  boat: { stone: '돌창과 나무배', bronze: '청동창과 나무배', ironTip: '쇠날 창과 나무배', iron: '쇠창과 쇠 박은 배', leather: '청동창과 나무배', ringSword: '고리칼과 쇠 박은 배' },
  catapult: { stone: '돌메와 나무 투석기', bronze: '청동 도끼와 나무 투석기', ironTip: '쇠 도끼와 쇠 박은 투석기', iron: '쇠 도끼와 쇠 테 투석기', leather: '청동 도끼와 나무 투석기', ringSword: '고리칼과 쇠 테 투석기' },
  slinger: { stone: '무릿매와 냇돌', bronze: '무릿매와 다듬은 돌', ironTip: '무릿매와 쇠날 손칼', iron: '무릿매와 쇠비늘 갑옷', leather: '무릿매와 다듬은 돌', ringSword: '무릿매와 고리칼' },
  scout: { stone: '돌창과 조랑말', bronze: '청동창과 조랑말', ironTip: '쇠날창과 조랑말', iron: '쇠창과 쇠비늘 갑옷', leather: '청동창과 조랑말', ringSword: '쇠창과 고리칼' },
  firebow: { stone: '불화살과 뼈촉', bronze: '불화살과 청동 촉', ironTip: '불화살과 쇠촉', iron: '불화살과 쇠비늘 갑옷', leather: '불화살과 청동 촉', ringSword: '불화살과 고리칼' },
  axe: { stone: '돌도끼', bronze: '청동 도끼', ironTip: '쇠날 도끼', iron: '쇠도끼와 쇠비늘 갑옷', leather: '청동 도끼', ringSword: '쇠도끼와 고리칼' },
})

/**
 * 고을이 지금의 어디쯤인가 (형: "뭔뭔읍락 진짜 어딘지 감도 안옴. 차라리 현재 지명 비슷하게") — 지도 이름 밑과 고을 판에 작게.
 * 나라 자리는 우리 역사책과 학설(가락=김해 · 아라=함안 · 추화=밀양 · 고자=고성 · 거칠산=동래 · 골포=마산), 마을은 길로 이어진 모양에 맞춘 짐작이다.
 * 판의 데이터(RNode)가 아니라 여기 두어 옛 판에도 보인다.
 */
export const NODE_NOW: Readonly<Record<string, string>> = {
  'our-cap': '창원 마산', 'our-north': '창원 북면', 'our-east': '창원 동읍',
  'guya-cap': '김해', 'guya-iron': '양산 물금', 'guya-vil': '김해 진영',
  'anya-cap': '함안', 'anya-fort': '의령', 'anya-vil': '함안 군북',
  'miri-cap': '밀양', 'miri-vil': '밀양 삼랑진',
  'goja-cap': '고성', 'goja-vil': '통영',
  'dokro-cap': '부산 동래',
  sodo: '창녕',
  'wild-galmae': '함안 여항산', 'wild-beodeul': '남강 어귀', 'wild-gomgol': '양산 원동', 'wild-neoreun': '김해 대저',
  'wild-seobu': '마산 진동', 'wild-keunseom': '거제', 'wild-dolseom': '가덕도',
  // 영남 판 (data/regions/yeongnam.ts — 고을 자리는 실제 경위도)
  'y-saro-cap': '경주', 'y-saro-fort': '경주 토함산', 'y-saro-port': '경주 감포',
  'y-eumjeup-cap': '경주 안강', 'y-eumjeup-port': '포항',
  'y-usisan-cap': '울산', 'y-usisan-iron': '울산 달천',
  'y-dokro-cap': '부산 동래', 'y-dokro-v': '부산 기장',
  'y-guya-cap': '김해', 'y-guya-iron': '양산 물금', 'y-guya-v': '김해 진영',
  'y-us-cap': '창원 마산', 'y-us-v': '창원 동읍',
  'y-anya-cap': '함안', 'y-anya-fort': '의령',
  'y-goja-cap': '고성', 'y-goja-v': '통영',
  'y-samul-cap': '사천',
  'y-miri-cap': '밀양', 'y-miri-v': '밀양 삼랑진',
  'y-bihwa-cap': '창녕', 'y-chopal-cap': '합천 초계', 'y-iseo-cap': '청도', 'y-apdok-cap': '경산',
  'y-dabeol-cap': '대구', 'y-dabeol-v': '대구 팔공산', 'y-golbeol-cap': '영천',
  'y-daegaya-cap': '고령', 'y-daegaya-iron': '합천 야로', 'y-byeokjin-cap': '성주',
  'y-gammun-cap': '김천', 'y-sabeol-cap': '상주', 'y-sabeol-v': '상주 낙동', 'y-jomun-cap': '의성',
  'y-sodo-east': '청도 가지산', 'y-sodo-west': '합천 가야산',
  'y-w-geochang': '거창', 'y-w-jinju': '진주', 'y-w-sancheong': '산청', 'y-w-neoreun': '부산 강서',
  'y-w-gomgol': '양산 원동', 'y-w-gunwi': '군위', 'y-w-uiseong': '의성 단밀', 'y-w-cheongsong': '청송',
  'y-w-yeongdeok': '영덕', 'y-w-geoje': '거제', 'y-w-namhae': '남해',
  // 삼한 남부 판 (data/regions/south.ts)
  // 2장 졸본 — 자리(jumong.ts JUMONG_PLACES 경위도)에 맞춘 짐작. 강·산 이름은 우리 말로
  'jm-jolbon-cap': '랴오닝 환런 오녀산성', 'jm-heulgol': '환런 혼강 들', 'jm-eomri': '퉁화 남쪽 혼강 나루', 'jm-modun': '환런 동쪽 골짜기',
  'jm-gungnae': '지린 지안(집안)', 'jm-biryu-cap': '퉁화 혼강 윗줄기', 'jm-biryu-v': '지린 류허', 'jm-buyeo-camp': '지린 후이난',
  'jm-gaema': '자강도 강계', 'jm-haengin-cap': '백두산 서남 기슭', 'jm-haengin-v': '백두산 서쪽 기슭', 'jm-okjeo-cap': '함경북도 회령', 'jm-okjeo-port': '함경북도 어랑',
  'sr-najeong-cap': '경주 탑동 나정', 'sr-yangsan-cap': '경주 알천 가', 'sr-goheo-cap': '경주 남산 서남', 'sr-jinji-cap': '경주 토함산 아래',
  'sr-daesu-cap': '경주 서쪽 골', 'sr-gari-cap': '경주 북쪽 들', 'sr-goya-cap': '경주 명활산 동쪽', 'sr-aryeong': '경주 오릉 알영정',
  'sr-toham': '경주 토함산', 'sr-hyeongsan': '포항 형산강 하구', 'sr-wae-camp': '경주 동해 바닷가',
  'gj-garak-cap': '김해 구산동 구지봉', 'gj-ado-cap': '김해 생림 쪽', 'gj-yeodo-cap': '김해 상동 쪽', 'gj-pido-cap': '창원 진해 쪽', 'gj-odo-cap': '김해 장유',
  'gj-yusu-cap': '부산 북구 낙동강 동쪽', 'gj-yucheon-cap': '김해 한림·진영 북쪽', 'gj-sincheon-cap': '창원 북면 쪽', 'gj-ocheon-cap': '양산 원동 낙동강 굽이', 'gj-singwi-cap': '부산 강서 강어귀',
  'gj-soedun': '김해 상동 쪽 언덕', 'gj-reeds': '부산 강서 낙동강 어귀', 'gj-jinyeong': '김해 진영', 'gj-sineo': '김해 신어산', 'gj-mangsan': '창원 진해 용원 망산도',
  'gj-hwangsan': '양산 물금 황산강 나루', 'gj-tahae-camp': '거제도 북쪽',
  'dm-gungnae-cap': '지린 지안(집안)', 'dm-jolbon': '랴오닝 환런', 'dm-biryusu': '혼강 윗줄기', 'dm-imul': '지린 후이난 쪽 숲', 'dm-bukmyeong': '지린 화뎬 쪽',
  'dm-jeokgok': '지린 류허 쪽', 'dm-mire': '지린 남쪽 송화강 들', 'dm-buyeo-cap': '지린 동단산', 'dm-buyeo-west': '지린 서쪽 들', 'dm-buyeo-east': '지린 동쪽 송화강 가',
  'mh-wirye-cap': '서울 송파 풍납토성', 'mh-hannaru': '서울 한강', 'mh-namhan': '성남 남한산', 'mh-sodo': '남양주', 'mh-handeul': '수원·오산',
  'mh-jinwi': '평택 진위', 'mh-mokji-cap': '천안 직산', 'mh-asan': '아산', 'mh-wonsan': '예산', 'mh-geumhyeon': '세종 전의',
  'tut-wirye-cap': '서울 송파 풍납토성', 'tut-acha': '서울 광진 아차산', 'tut-galdae': '서울 마포', 'tut-sodo': '남양주', 'tut-solmoe': '성남 남한산', 'tut-gaetgol': '부천', 'tut-michuhol-cap': '인천 문학산',
  'm-baekje-cap': '서울 송파·하남', 'm-baekje-v': '서울 한강', 'm-michuhol-cap': '인천', 'n-maek-cap': '춘천',
  'm-mokji-cap': '천안 직산', 'm-mokji-v': '아산', 'm-ungcheon-cap': '공주', 'm-sangdang-cap': '청주', 'm-sangdang-iron': '충주',
  'm-sodo': '논산', 'm-geonma-cap': '익산', 'm-geonma-port': '군산', 'm-wansan-cap': '전주', 'm-gosaburi-cap': '정읍 고부',
  'm-balla-cap': '나주', 'm-balla-port': '목포', 'm-mujin-cap': '광주', 'm-gampyeong-cap': '순천', 'm-gampyeong-port': '여수',
  'm-goryong-cap': '남원', 'n-siljik-cap': '삼척', 'n-haseulla-cap': '강릉',
  'w-byeokgol': '김제', 'w-jinan': '진안', 'w-haenam': '해남', 'w-yeonggwang': '영광', 'w-seosan': '서산', 'w-hongseong': '홍성',
  'w-wonju': '원주', 'w-pyeongchang': '평창', 'w-uljin': '울진', 'w-yeongju': '영주',
  // 넓은 지도 북쪽 (11-03 · 이름을 지금 지명으로 바꾸며 채움 · 자리가 확실한 곳만 — 부여 네 가·요서·흥개호 쪽은 옛 이름 그대로)
  'g-jolbon': '환인', 'g-gwanna-iron': '강계', 'b-buyeo-cap': '지린', 'o-dong-cap': '함흥', 'o-dong-port': '북청', 'o-buk-cap': '청진', 'o-buk-port': '어랑',
  'd-goseong': '강원 고성', 't-tamna-v': '서귀포', 'w-yeseong': '개성', 'w-jaeryeong': '재령', 'w-daedong': '평양', 'w-cheongcheon': '안주', 'w-cheorwon': '철원',
  'w-baekdu': '백두산', 'w-haeran': '용정', 'w-mudan': '목단강', 'w-amnok-mouth': '신의주', 'w-honha': '심양', 'w-tumen-mouth': '나선',
}

/** 발견의 말 — 보는 나라가 그 나라를 어떻게 알게 됐나 (discovery.ts · 형: "발견국가가 많아지면 확장") */
const DISCOVER_LINE: Readonly<Record<DiscoverHow, (n: string) => string>> = {
  border: (n) => `땅이 맞닿아 ${josa(n, '을', '를')} 알게 됐다.`,
  envoy: (n) => `사신이 오가며 ${josa(n, '을', '를')} 알게 됐다.`,
  market: (n) => `장터에서 ${n} 사람들을 만났다.`,
  war: (n) => `싸움터에서 ${josa(n, '을', '를')} 처음 마주쳤다.`,
  spy: (n) => `첩자가 ${n} 이야기를 듣고 왔다.`,
  scout: (n) => `정찰꾼이 ${n} 땅을 보고 왔다.`,
  ally: (n) => `동맹이 ${n} 이야기를 전해 줬다.`,
  rumor: (n) => `상인에게서 ${n} 이야기를 들었다. 지도에 새 땅이 펼쳐진다.`,
}

/** 새 나라 소개 카드의 한 줄 — 어떻게 만났나 (app.ts meetBigs · discovery.stepMeet) */
export const MEET_HOW: Readonly<Record<DiscoverHow, string>> = nameTable('meetHow', {
  border: '땅이 맞닿은 이웃',
  envoy: '사신이 오가며 안 나라',
  market: '장터에서 만난 나라',
  war: '싸움터에서 마주친 나라',
  spy: '첩자가 이름을 듣고 온 나라',
  scout: '정찰꾼이 찾은 나라',
  ally: '동맹이 알려 준 나라',
  rumor: '상인에게서 들은 나라',
})

/** 자객의 활 단계 (plots.assassinBow · 밤 판 bow=) — 0 단궁 · 1 맥궁 · 2 각궁 · 3 신궁 */
export const BOW_NAME: Readonly<Record<number, string>> = nameTable('bow', { 0: '단궁', 1: '맥궁', 2: '각궁', 3: '신궁' })

/**
 * 기습 길의 까닭 (season.concealOf — 형이 고름: "길과 때의 싸움"). 지도·칠 곳 고르기에 한 줄씩.
 * 좋게 하는 것과 나쁘게 하는 것이 섞인다 — 말이 곧 까닭이다.
 */
export const CONCEAL_LINE: Readonly<Record<ConcealWhy, string>> = nameTable('conceal', {
  forest: '숲이 우거져 몸을 숨기기 좋다',
  reeds: '갈대가 사람 키를 넘는다',
  reedsWinter: '겨울이라 갈대가 누웠다',
  field: '트인 들길이라 멀리서 보인다',
  pass: '외길 고개라 지키는 눈이 몰려 있다',
  ford: '나루는 건너는 동안 훤히 보인다',
  sea: '돛이 멀리서 보인다',
  mudflat: '갯벌은 숨을 데가 없다',
  edgeTag: '길가에 숨을 데가 많다',
  fog: '안개가 낀다',
  ice: '강이 얼어 지키는 쪽이 방심한다',
  winterNight: '겨울밤이 길다',
  bigArmy: '무리가 커서 눈에 띈다',
  smallArmy: '무리가 작아 숨기 쉽다',
})
