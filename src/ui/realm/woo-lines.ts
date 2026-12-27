/**
 * 옥중 담판의 대사 (docs/realm/WOO.md §5 · docs/realm/MEMORY.md §2) — 글만 (녹음은 반응을 본 뒤).
 * (형 10-29: "옥중담판 대사가 이어지지가 않는데... 루트마다 분기가 나뉘어야 하는 거 아냐?")
 * (형 10-30: 「누구를 섬기겠느냐 물었소?」 같은 되묻기가 어색 · 군주가 일반 장수처럼 말함 · 사람마다 제 사연으로)
 *
 * 한 판은 이어지는 말 한 줄기다. 앞말을 되받지 않는다. 이어짐은 같은 사람이 제 사연을 끝까지 붙잡는 것으로 낸다.
 *   - 열림: 갇힌 이의 첫마디가 단서다 (마디 0). 그 사람의 약한 곳(가장 맞는 거리)으로 속을 고른다
 *   - 우리 장수의 말: 사람마다 묶음(src/realm/data/woo-talk)이 있으면 그 사람의 말, 없으면 결 × 거리 × 갈래
 *       갈래: open 첫 마디 · press 앞 마디가 먹혔다 · recover 앞 마디가 막혔다 · again 같은 거리를 한 번 더
 *   - 갇힌 이의 반응: 사람마다 묶음 → 군주였던 이는 군주 묶음(RULER_HELD) → 결 × 거리 × 반응
 *       (같은 거리 · 같은 반응을 또 들으면 「또 그 말이오」 줄)
 *   - 손을 잡는 한마디: 앞 마디가 먹힌 뒤와, 방금 고개를 저어 놓고 넘어올 때가 다르다
 *   - 우리 장수 → 군주: 사극체, 부르는 말 없이 (cast-delegated) · 우리 장수 → 갇힌 이: 하오체(무게 있는 장수는 하게, 무녀는 해라)
 *   - 갇힌 이: 하오 · 해라(거친 사내 · 무녀) · 하게(무게 있는 장수). 늙음은 말하지 않는다(설정 나이를 모르는 결 틀이다 · 형 10-30). 어린애 끝(-요)은 어디에도 없다 (tests/realm/woo-lines.test.ts)
 *   - 판의 사실을 넣는다: 나라 이름 · 무너졌나 · 갇힌 계절 · 피붙이 이름 · 고향 · 건 곡식. 조사는 josa() 로
 * 글만 고르고 판에는 손대지 않는다. 같은 판 같은 말이면 같은 줄.
 */
import { ageSeasons } from '../../realm/calendar.ts'
import { josa } from '../../realm/data/prose.ts'
import { RULER_GOES, RULER_HELD, WOO_TALK, type WooHeld, type WooSpeak } from '../../realm/data/woo-talk/index.ts'
import { lang } from '../../i18n/lang.ts'
import { KIND_HELD_EN, KIND_SPEAK_EN, RULER_GOES_EN, RULER_HELD_EN, WOO_TALK_EN } from '../../i18n/woo-talk-en/index.ts'
import { rn } from '../../i18n/roman.ts'
import { isRuler } from '../../realm/heroes.ts'
import type { Hero, Realm, WooApproach, WooReact } from '../../realm/types.ts'
import { approachesOf, bondHookOf, bornOf, fitOf } from '../../realm/woo.ts'
import { P } from '../../tune/params.ts'
import { baseKind, voiceKind, type BaseKind } from './voice.ts'

/** 결을 손으로 박는다 — 대사 보기 도구(tools/woo-talk-dump.ts)와 시험만 쓴다 */
export const WOO_KIND_PIN = new Map<string, BaseKind>()
const kindOf = (h: Hero): BaseKind => WOO_KIND_PIN.get(h.id) ?? baseKind(voiceKind(h))
type Clue = 'long' | 'hurt' | 'greed' | 'fear' | 'pride'
/** 말씨 — 하오 · 하게 · 해라 */
export type Reg = 'hao' | 'hage' | 'hae'
/** 본말의 갈래 */
export type Mode = 'open' | 'press' | 'recover' | 'again'
type Ok = 'ok' | 'no'
type Line = (f: Facts) => string

/** 우리 장수가 갇힌 이에게 쓰는 말씨 */
export const SPEAK_REG: Readonly<Record<BaseKind, Reg>> = { 'm-young': 'hao', 'm-gruff': 'hao', 'm-sage': 'hao', 'm-elder': 'hage', 'm-charm': 'hao', 'w-bright': 'hao', 'w-cool': 'hao', 'w-sly': 'hao', 'w-shaman': 'hae' }
/** 갇힌 이가 쓰는 말씨 */
export const HEAR_REG: Readonly<Record<BaseKind, Reg>> = { 'm-young': 'hao', 'm-gruff': 'hae', 'm-sage': 'hao', 'm-elder': 'hage', 'm-charm': 'hao', 'w-bright': 'hao', 'w-cool': 'hao', 'w-sly': 'hao', 'w-shaman': 'hae' }
/** 겁줄 때 우리 장수가 드는 것 */
const BLADE: Readonly<Record<BaseKind, string>> = { 'm-young': '칼', 'm-gruff': '도끼', 'm-sage': '칼', 'm-elder': '칼', 'm-charm': '칼', 'w-bright': '화살', 'w-cool': '칼', 'w-sly': '비녀', 'w-shaman': '신칼' }
const BLADE_EN: Readonly<Record<BaseKind, string>> = { 'm-young': 'sword', 'm-gruff': 'axe', 'm-sage': 'sword', 'm-elder': 'sword', 'm-charm': 'sword', 'w-bright': 'arrows', 'w-cool': 'sword', 'w-sly': 'hairpin', 'w-shaman': 'spirit blade' }

/** 약한 곳 → 속. 맞는 것이 없으면(모두 0 이하) 자존심 */
function clueOf(r: Realm, hero: string, by: string | null): Clue | 'kin' {
  const order: readonly WooApproach[] = ['bond', 'cause', 'soothe', 'gain', 'fear']
  const have = approachesOf(r, hero, by)
  let best: WooApproach | null = null
  let fit = 0
  for (const a of order) {
    if (!have.includes(a)) continue
    const f = fitOf(r, hero, by, a).fit
    if (f > fit) { fit = f; best = a }
  }
  if (best === 'bond') { const k = bondHookOf(r, hero, by); return k !== null && k.kind !== 'kin' && k.kind !== 'home' ? 'kin' : 'pride' }
  return best === 'cause' ? 'hurt' : best === 'soothe' ? 'long' : best === 'gain' ? 'greed' : best === 'fear' ? 'fear' : 'pride'
}

/** 열림 — 결 × 속 (단서) */
const OPEN: Readonly<Record<BaseKind, Readonly<Record<Clue, string>>>> = {
  'm-young': {
    long: '고향 들녘엔 지금쯤 보리가 패었겠지. 어머니는 내가 살아 있는 줄이나 아실까.',
    hurt: '이만큼 기다렸으면 누구라도 왔어야 하오. 내 칼을 믿고 따르던 이들은 다 어디 갔소.',
    greed: '옥밥이 이래서야 말이 나오겠소? 배라도 불러야 입이 열릴 것 아니오.',
    fear: '나, 나를 어쩔 셈이오? 목을 칠 거면 차라리 빨리 치시오.',
    pride: '살려 달라고 빌 생각은 없소. 할 말이 있거든 해 보시오.',
  },
  'm-gruff': {
    long: '허, 이 옥은 춥기도 하구나. 우리 집 아궁이 불이 그립다.',
    hurt: '내가 바친 피가 몇 말인데, 데리러 오는 놈 하나 없구나. 허허.',
    greed: '죽이려면 죽여라. 대신 술이나 한 사발 다오. 맨입으론 말 못 한다.',
    fear: '이, 이놈들. 칼부터 치워라! 칼 앞에선 말도 제대로 안 나오는 법이다.',
    pride: '동정 따위 필요 없다. 칼을 들이대도 눈 하나 깜짝 안 한다.',
  },
  'm-sage': {
    long: '서책 몇 권을 두고 왔소. 그것만은 아직도 마음에 걸리오.',
    hurt: '셈은 끝났소. 내 주인은 나를 버렸고, 나는 그걸 알고 있소.',
    greed: '말은 값이 있어야 오가는 법이오. 그대는 무엇을 내놓겠소?',
    fear: '목숨을 두고 흥정할 마음은 없소만, 손이 떨리는 것까지 어찌 감추겠소.',
    pride: '그대가 무슨 말을 할지 이미 다 셈해 두었소. 어디 해 보시오.',
  },
  'm-elder': {
    long: '언젠가는 고향 흙을 밟고 싶었다네. 그것도 이제 어렵겠구먼.',
    hurt: '내 나라가 이리 되었으니, 내가 지킬 것이 무엇이 남았겠느냐.',
    greed: '지조도 배는 고프다네. 따뜻한 밥 한 그릇이면 이야기가 길어질 게야.',
    fear: '죽는 건 두렵지 않다만, 옥에서 칼 맞아 죽기는 싫구나.',
    pride: '칼을 들이대면 내가 겁먹을 줄 알았느냐. 내 수염이 그리 가볍지 않다.',
  },
  'm-charm': {
    long: '옥 안엔 꽃 한 송이가 없구려. 바깥 봄이 몹시 보고 싶소.',
    hurt: '나를 아끼던 주인이 이리 쉽게 잊을 줄이야. 서운한 건 서운한 거요.',
    greed: '좋은 술과 비단이 있다면 이 혀도 좀 부드러워질 텐데.',
    fear: '이 얼굴에 흉이라도 지면 곤란하오. 부디 험한 손은 쓰지 마시오.',
    pride: '나를 꺾으러 왔소? 웃음 하나로 넘어갈 사람은 아니오.',
  },
  'w-bright': {
    long: '동생들이 끼니나 거르지 않는지 모르겠소. 그 생각만 하면 잠이 오지 않소.',
    hurt: '다들 나를 구하러 올 줄 알았소. 그런데 아무도 오지 않았소.',
    greed: '배가 고파 말할 기운도 없소. 떡이라도 내주면 들어는 보겠소.',
    fear: '무, 무서운 짓을 하려거든 그만두시오. 나, 나는 정말 아무것도 모르오.',
    pride: '내가 울 줄 알았소? 나는 그리 약하지 않소.',
  },
  'w-cool': {
    long: '돌아갈 곳이 있었소. 이제는 그 길이 아득하게만 보이오.',
    hurt: '나를 버린 자들을 위해 입을 다물 까닭이 있겠소. 허나 그리 쉽게 입을 열 생각도 없소.',
    greed: '값을 부르시오. 들어 보고 정하겠소.',
    fear: '칼을 뽑으면 나도 가만있지 않소. 손이 묶여 있어도.',
    pride: '나를 꺾고 싶으면 칼보다 무거운 것을 가져오시오.',
  },
  'w-sly': {
    long: '여기는 너무 쓸쓸하구려. 누가 말동무라도 해 주면 좋으련만.',
    hurt: '나를 그리 아끼던 분이 한 번도 찾지 않는구려. 사람 마음이란 참 가볍소.',
    greed: '빈손으로 오셨소? 요즘은 말 한마디에도 값이 붙는 법이오.',
    fear: '어머, 그 칼은 좀 치워 주시오. 내가 겁이 많은 걸 알지 않소.',
    pride: '후후, 그게 겁주는 것이오? 나를 꺾으려면 그 정도로는 어림없소.',
  },
  'w-shaman': {
    long: '고향 당나무가 꿈에 자꾸 보이는구나. 나를 부르는 게지.',
    hurt: '하늘이 내 나라를 거두셨다. 이제 와 내가 다시 지킬 까닭이 있겠느냐.',
    greed: '신께 올릴 제물이 모자라다. 그것을 채워 주면 말이 열릴 게다.',
    fear: '방울이 떨린다. 칼날 냄새가 나는구나. 썩 물리거라.',
    pride: '사람의 칼로 신의 뜻을 꺾으려느냐. 어림없다.',
  },
}
/** 피붙이를 묻는 열림 */
const OPEN_KIN: Readonly<Record<BaseKind, (who: string, rel: string) => string>> = {
  'm-young': (w, rel) => `${rel} ${josa(w, '은', '는')} 무사하오? 그것만 알려 주시오.`,
  'm-gruff': (w, rel) => `${rel} ${josa(w, '은', '는')} 살아 있느냐. 그것부터 말해라.`,
  'm-sage': (w, rel) => `${rel} ${josa(w, '이', '가')} 그대들 손에 있다 들었소. 무사하오?`,
  'm-elder': (w, rel) => `${rel} ${josa(w, '은', '는')} 어찌 지내는가. 그것 하나만 묻겠네.`,
  'm-charm': (w, rel) => `${rel} ${josa(w, '은', '는')} 잘 있소? 그 얼굴이 자꾸 떠오르오.`,
  'w-bright': (w, rel) => `${rel} ${josa(w, '은', '는')} 무사하오? 다치지는 않았소?`,
  'w-cool': (w, rel) => `${rel} ${josa(w, '은', '는')} 무사하오? 거짓 없이 말해 주시오.`,
  'w-sly': (w, rel) => `${rel} ${josa(w, '은', '는')} 잘 지내오? 그 소식만은 듣고 싶구려.`,
  'w-shaman': (w, rel) => `${rel} ${josa(w, '의', '의')} 넋이 어디 있는지 알려 다오. 꿈에 자꾸 보인다.`,
}
/** 원한을 품은 이의 열림 — 지난 담판을 이어받는다 */
const OPEN_GRUDGE: Readonly<Record<BaseKind, string>> = {
  'm-young': '또 그 자요? 지난번 일은 아직 잊지 않았소.',
  'm-gruff': '또 왔느냐. 지난번에 들이댄 칼, 아직 기억한다.',
  'm-sage': '지난번 말을 아직 셈하고 있소. 같은 수는 두 번 안 먹히오.',
  'm-elder': '또 그 낯이구나. 나는 모욕을 쉬이 잊지 않느니라.',
  'm-charm': '또 오셨구려. 지난번 그 말, 제법 아프더이다.',
  'w-bright': '또 왔소? 지난번 일은 아직도 화가 풀리지 않았소.',
  'w-cool': '지난번 일은 아직 끝나지 않았소.',
  'w-sly': '후후, 또 오셨구려. 지난번 일은 잊지 않았소.',
  'w-shaman': '지난번 그 말이 아직 내 방울에 걸려 있다.',
}

/** 우리 장수가 군주에게 — 사극체 · 부르는 말 없이 (cast-delegated) */
const TO_LORD: Readonly<Record<BaseKind, string>> = {
  'm-young': '옥문을 열어 주시옵소서. 제가 직접 마주 앉아 설득하겠사옵니다.',
  'm-gruff': '말로 안 되면 술상이라도 차려 놓고 풀어 보겠사옵니다. 맡겨 주시옵소서.',
  'm-sage': '그 사람의 속을 먼저 읽어 보겠사옵니다. 말은 그다음이옵니다.',
  'm-elder': '무거운 말도 쓸 데가 있사옵니다. 차분히 달래 보겠사옵니다.',
  'm-charm': '닫힌 마음을 여는 일도 제법 재미있사옵니다. 다녀오겠사옵니다.',
  'w-bright': '제가 가서 반드시 마음을 돌려놓겠사옵니다. 믿어 주시옵소서.',
  'w-cool': '쉽지 않은 사람이옵니다. 그래도 해 보겠사옵니다.',
  'w-sly': '사람 마음을 여는 일이라면 제법 자신 있사옵니다. 지켜봐 주시옵소서.',
  'w-shaman': '그 사람의 넋이 무엇을 바라는지 들어 보겠사옵니다.',
}

// ───────────────────────── 사실 ─────────────────────────

/** 사실 — 말에 넣을 것 (판에서 읽는다) */
export interface Facts {
  /** 갇힌 이의 나라 */
  readonly nation: string
  /** 무너졌다 · 오래 아무도 안 왔다 · 아직 버틴다 */
  readonly sit: 'fallen' | 'alone' | 'alive'
  /** 갇힌 동안 — 「세 계절」 (아직 한 계절도 안 됐으면 null) */
  readonly jail: string | null
  /** 우리 손에 있는 피붙이 — rel 은 갇힌 이에게서 본 사이(짝 · 딸 · 아들 · 어머니 · 아버지) */
  readonly kin: { readonly name: string; readonly rel: string; readonly jailed: boolean } | null
  readonly blood: boolean
  readonly home: string | null
  /** 지금까지 「이익」으로 건 곡식 — 「스무 섬」 */
  readonly grain: string
  /** 우리 나라 */
  readonly ours: string
  /** 우리 장수가 겁줄 때 드는 것 */
  readonly blade: string
  /** 인연을 부를 때 갇힌 이가 되뇌는 낱말 (피붙이 이름 · 한 핏줄 · 고향 이름) */
  readonly tie: string
  /** 영어 화면의 자리표 값 (12-07 · 한국어 낱말 대신) */
  readonly en?: { readonly jail: string | null; readonly grain: string; readonly rel: string | null; readonly blade: string; readonly tie: string; readonly nation: string; readonly ours: string }
}
const NATIVE = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'] as const
const SEOM: Readonly<Record<number, string>> = { 10: '열', 20: '스무', 30: '서른', 40: '마흔', 50: '쉰', 60: '예순', 70: '일흔', 80: '여든', 90: '아흔', 100: '백' }
export const seasonsWord = (n: number): string | null => (n <= 0 ? null : n <= 10 ? `${NATIVE[n]} 계절` : `${n}계절`)
export const grainWord = (n: number): string => (SEOM[n] !== undefined ? `${SEOM[n]} 섬` : `${n}섬`)
const NUM_EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'] as const
export const seasonsWordEn = (n: number): string | null => (n <= 0 ? null : `${n <= 10 ? NUM_EN[n] : n} season${n === 1 ? '' : 's'}`)
export const grainWordEn = (n: number): string => `${n} sacks of grain`

/** 판의 사실 — gains 는 지금 마디까지 「이익」을 건 횟수 */
export function factsOf(r: Realm, x: Hero, by: Hero | null, gains = 1): Facts {
  const nation = r.factions[x.faction]?.name ?? '그대 나라'
  const fallen = !Object.values(r.nodes).some((n) => n.owner === x.faction)
  const age = x.caughtAt !== undefined ? Math.max(0, ageSeasons(r, x.caughtAt)) : 0 // 갇힌 계절 (달 시계면 석 달이 하나 · woo.ts 의 「명분」 셈과 같다)
  const seasons = Math.floor(age)
  const k = bondHookOf(r, x.id, by?.id ?? null)
  let kin: Facts['kin'] = null
  if (k !== null && k.who !== null && (k.kind === 'spouse' || k.kind === 'child' || k.kind === 'parent')) {
    const y = r.heroes[k.who]
    if (y !== undefined) kin = { name: y.name, rel: k.kind === 'spouse' ? '짝' : k.kind === 'child' ? (y.look === 'w' ? '딸' : '아들') : (y.look === 'w' ? '어머니' : '아버지'), jailed: y.status === 'captive' }
  }
  const home = k?.kind === 'home' ? (r.factions[bornOf(x)]?.name ?? null) : null
  const blood = k?.kind === 'kin'
  const bk = by !== null ? kindOf(by) : 'm-young'
  const relEn = k === null || kin === null ? null : k.kind === 'spouse' ? 'spouse' : k.kind === 'child' ? (r.heroes[k.who!]?.look === 'w' ? 'daughter' : 'son') : (r.heroes[k.who!]?.look === 'w' ? 'mother' : 'father')
  const grainN = Math.max(1, gains) * P.realm.wooGainGrain
  const en = {
    jail: seasonsWordEn(seasons), grain: grainWordEn(grainN), rel: relEn, blade: BLADE_EN[bk],
    // 판은 한글 이름을 쥔다: 영어 글에 넣을 때 로마자로 (비평 12-27 · 영어 대사 속에 「사로국」이 그대로 나왔다)
    tie: kin !== null ? rn(kin.name) : blood ? 'one blood' : home !== null ? rn(home) : 'that bond',
    nation: rn(r.factions[x.faction]?.name ?? 'your country'),
    ours: by !== null ? rn(r.factions[by.faction]?.name ?? 'our country') : 'our country',
  }
  return {
    en,
    nation,
    sit: fallen ? 'fallen' : age > P.realm.wooRescueSeasons ? 'alone' : 'alive',
    jail: seasonsWord(seasons),
    kin,
    blood,
    home,
    grain: grainWord(Math.max(1, gains) * P.realm.wooGainGrain),
    ours: by !== null ? (r.factions[by.faction]?.name ?? '우리 나라') : '우리 나라',
    blade: BLADE[bk],
    tie: kin !== null ? kin.name : blood ? '한 핏줄' : home !== null ? home : '그 끈',
  }
}

/** 명분 — 판의 사실을 내세운다. first 처음 꺼낸다 · more 이미 꺼낸 것을 더 민다 · soft 막힌 뒤 누그러뜨려 다시 */
type CauseStage = 'first' | 'more' | 'soft'
const CAUSE: Readonly<Record<Reg, Readonly<Record<Facts['sit'], Readonly<Record<CauseStage, Line>>>>>> = {
  hao: {
    fallen: {
      first: (f) => `${josa(f.nation, '은', '는')} 이미 무너졌소. 지킬 나라도 없는데 누구를 위해 버티시오?`,
      more: () => '무너진 나라에 남은 것은 이름뿐이오. 그 이름 하나에 목숨까지 걸 셈이오?',
      soft: (f) => `${f.nation} 사람들도 살 길을 찾아야 하오. 그대가 그 길을 열어 준다면 옛 주인을 향한 의리도 헛되지 않소.`,
    },
    alone: {
      first: (f) => `${josa(f.jail ?? '여러 계절', '이', '가')} 지나도록 ${f.nation}에서는 아무도 오지 않았소. 누구를 위해 버티시오?`,
      more: (f) => `${josa(f.jail ?? '여러 계절', '을', '를')} 기다렸으면 옛 주인에게 진 빚은 다 갚았소.`,
      soft: (f) => `${f.nation}의 허물은 묻지 않겠소. 그대가 앞으로 섬길 사람을 고르자는 것이오.`,
    },
    alive: {
      first: (f) => `${f.nation}의 군장이 그대 하나를 구하러 싸움을 걸 것 같소? 기다려도 오지 않소.`,
      more: (f) => `${f.nation}의 군장은 지금도 제 성만 지키고 있소. 그대는 이미 잊힌 사람이오.`,
      soft: (f) => `${josa(f.nation, '을', '를')} 등지라 하지 않겠소. 그대 같은 장수가 옥에서 썩는 것이 아까울 뿐이오.`,
    },
  },
  hage: {
    fallen: {
      first: (f) => `${josa(f.nation, '은', '는')} 이미 무너졌네. 지킬 나라도 없는데 누구를 위해 버티는가?`,
      more: () => '무너진 나라엔 이름만 남는 법일세. 그 이름 하나에 목숨까지 걸 텐가?',
      soft: (f) => `${f.nation} 사람들도 살 길을 찾아야 하네. 자네가 그 길을 열어 준다면 옛 주인을 향한 의리도 헛되지 않네.`,
    },
    alone: {
      first: (f) => `${josa(f.jail ?? '여러 계절', '이', '가')} 지나도록 ${f.nation}에서는 아무도 오지 않았네. 누구를 위해 버티는가?`,
      more: (f) => `${josa(f.jail ?? '여러 계절', '을', '를')} 기다렸으면 옛 주인에게 진 빚은 다 갚았네.`,
      soft: (f) => `${f.nation}의 허물은 묻지 않겠네. 자네가 앞으로 섬길 사람을 고르자는 걸세.`,
    },
    alive: {
      first: (f) => `${f.nation}의 군장이 자네 하나 구하자고 싸움을 걸 성싶은가? 기다려도 오지 않네.`,
      more: (f) => `${f.nation}의 군장은 지금도 제 성만 지키고 있네. 자네는 벌써 잊힌 사람일세.`,
      soft: (f) => `${josa(f.nation, '을', '를')} 등지라곤 않겠네. 자네 같은 장수가 옥에서 썩는 게 아까울 뿐일세.`,
    },
  },
  hae: {
    fallen: {
      first: (f) => `${josa(f.nation, '은', '는')} 이미 무너졌다. 지킬 나라도 없는데 누구를 위해 버티느냐?`,
      more: () => '무너진 나라에는 이름만 남는다. 그 이름 하나에 목숨까지 걸겠느냐?',
      soft: (f) => `${f.nation} 사람들도 살 길을 찾아야 한다. 네가 그 길을 열어 준다면 옛 주인을 향한 의리도 헛되지 않으리라.`,
    },
    alone: {
      first: (f) => `${josa(f.jail ?? '여러 계절', '이', '가')} 지나도록 ${f.nation}에서는 아무도 오지 않았다. 누구를 위해 버티느냐?`,
      more: (f) => `${josa(f.jail ?? '여러 계절', '을', '를')} 기다렸으면 옛 주인에게 진 빚은 다 갚았다.`,
      soft: (f) => `${f.nation}의 허물은 묻지 않겠다. 네가 앞으로 섬길 이를 고르자는 것이다.`,
    },
    alive: {
      first: (f) => `${f.nation}의 군장이 너 하나 구하자고 싸움을 걸 것 같으냐? 기다려도 오지 않는다.`,
      more: (f) => `${f.nation}의 군장은 지금도 제 성만 지킨다. 너는 벌써 잊혔다.`,
      soft: (f) => `${josa(f.nation, '을', '를')} 등지라 하지 않겠다. 너 같은 장수가 옥에서 썩는 것이 아깝다.`,
    },
  },
}
/** 인연 — 피붙이 · 한 핏줄 · 같은 고향 (판에 한 번이라 늘 처음 꺼낸다) */
const BOND: Readonly<Record<Reg, Line>> = {
  hao: (f) => f.kin !== null
    ? (f.kin.jailed ? `그대 ${f.kin.rel} ${f.kin.name}도 우리 손에 있소. 둘이 함께 나갈 길은 하나뿐이오.` : `그대 ${f.kin.rel} ${josa(f.kin.name, '은', '는')} 우리 ${f.ours}에서 잘 지내고 있소. 그 사람도 그대가 오기를 기다리고 있소.`)
    : f.blood ? '그대와 나는 한 핏줄이오. 피를 나눈 사이끼리 칼을 겨눌 수는 없소.'
      : f.home !== null ? `우리 둘 다 ${f.home}에서 났소. 같은 물을 마시고 자란 사이 아니오?` : '그대와 나 사이엔 끊을 수 없는 끈이 있소.',
  hage: (f) => f.kin !== null
    ? (f.kin.jailed ? `자네 ${f.kin.rel} ${f.kin.name}도 우리 손에 있네. 둘이 함께 나갈 길은 하나뿐일세.` : `자네 ${f.kin.rel} ${josa(f.kin.name, '은', '는')} 우리 ${f.ours}에서 잘 지내고 있네. 그 사람도 자네를 기다리고 있네.`)
    : f.blood ? '자네와 나는 한 핏줄일세. 피를 나눈 사이끼리 칼을 겨눌 수는 없네.'
      : f.home !== null ? `우리 둘 다 ${f.home}에서 났네. 같은 물을 마시고 자란 사이 아닌가?` : '자네와 나 사이엔 끊을 수 없는 끈이 있네.',
  hae: (f) => f.kin !== null
    ? (f.kin.jailed ? `네 ${f.kin.rel} ${f.kin.name}도 우리 손에 있다. 둘이 함께 나갈 길은 하나뿐이다.` : `네 ${f.kin.rel} ${josa(f.kin.name, '은', '는')} 우리 ${f.ours}에서 잘 지낸다. 그 사람도 네가 오기를 기다린다.`)
    : f.blood ? '너와 나는 한 핏줄이다. 피를 나눈 사이끼리 칼을 겨눌 수는 없다.'
      : f.home !== null ? `우리 둘 다 ${f.home}에서 났다. 같은 물을 마시고 자란 사이 아니냐?` : '너와 나 사이엔 끊을 수 없는 끈이 있다.',
}

// ───────────────────────── 우리 장수의 본말 ─────────────────────────

/** 본말 — c 는 명분 · 인연의 사실 한 줄 (다른 거리에는 빈 글) */
type Body = (f: Facts, c: string) => string
type Bodies = Readonly<Record<Exclude<WooApproach, 'bond'>, Readonly<Record<Mode, Body>>> & { bond: Readonly<Record<Exclude<Mode, 'again'>, Body>> }>
const g = (f: Facts, a: string, b: string): string => josa(f.grain, a, b)
export const BODY: Readonly<Record<BaseKind, Bodies>> = {
  'm-young': {
    soothe: {
      open: (f) => `${f.jail !== null ? `옥에서 ${f.jail}, 고생이 많았소. ` : ''}이 옥에선 아무도 그대를 해치지 못하오. 밥부터 드시오.`,
      press: () => '나도 칼을 쥔 사내이니 그대 마음을 아오. 그대를 욕보일 생각은 없소.',
      recover: () => '내 말이 서툴렀소. 꾸밀 줄을 몰라 그렇소. 그대를 살리고 싶은 마음만은 참이오.',
      again: () => '한 번 더 말하겠소. 그대가 다치는 것을 나는 바라지 않소.',
    },
    cause: {
      open: (_, c) => `${c} 그대 같은 장수가 여기서 썩어서야 되겠소?`,
      press: (_, c) => `하나 더 말하리다. ${c}`,
      recover: (_, c) => `허나 내게는 그보다 먼저 할 말이 있소. ${c}`,
      again: (_, c) => `한 걸음 더 들어가겠소. ${c}`,
    },
    gain: {
      open: (f) => `곡식 ${g(f, '을', '를')} 그대 집안에 보내리다. 빈말이 아니오.`,
      press: (f) => `말로만 그치지 않겠소. 곡식 ${g(f, '을', '를')} 그대 집에 보내겠소. 그대가 다시 칼을 잡을 자리도 마련하리다.`,
      recover: (f) => `그대를 사려는 것이 아니오. 그대 식구들 겨울 걱정이나 덜자는 것이오. 곡식 ${f.grain}이오.`,
      again: (f) => `한 번 더 얹겠소. 곡식을 ${g(f, '으로', '로')} 늘리리다.`,
    },
    fear: {
      open: () => '(칼을 반쯤 뽑으며) 이 칼이 언제까지 칼집에만 있을 것 같소?',
      press: () => '(칼날을 옥 창살에 댄다) 나는 두 번 묻지 않소. 이번이 마지막이오.',
      recover: () => '(칼을 탁자에 눕힌다) 이 칼이 내 손에만 있는 줄 아시오? 우리 군장의 칼은 나보다 모질소.',
      again: () => '(칼을 끝까지 뽑는다) 다시 말하오. 칼은 기다려 주지 않소.',
    },
    bond: {
      open: (_, c) => `${c} 나는 그 끈을 믿고 왔소.`,
      press: (_, c) => `하나 더 말하리다. ${c}`,
      recover: (_, c) => `내 말이 모자랐소. 그럼 이것만은 들으시오. ${c}`,
    },
  },
  'm-gruff': {
    soothe: {
      open: () => '허허, 겁먹지 마시오. 술과 떡부터 내오리다. 속을 채우고 이야기합시다.',
      press: () => '자, 한 사발 더 받으시오. 칼 든 사내끼리 속을 터놓아 봅시다.',
      recover: () => '허, 내가 말재주가 없소. 그래도 그대를 해칠 마음은 손톱만큼도 없소.',
      again: () => '거참, 한 번 더 말하리다. 여기선 아무도 그대 털끝 하나 못 건드리오.',
    },
    cause: {
      open: (_, c) => `이보시오, 들어 보시오. ${c}`,
      press: (_, c) => `허, 그 얼굴 보니 짐작은 했구려. ${c}`,
      recover: (_, c) => `${c} 거칠게 말했다면 미안하오.`,
      again: (_, c) => `거 한 번 더 따져 봅시다. ${c}`,
    },
    gain: {
      open: (f) => `곡식 ${f.grain}이면 그대 식구들 한 해는 거뜬하오. 받으시오.`,
      press: (f) => `곡식 ${f.grain}에 술독까지 얹어 드리리다. 사내끼리 셈은 시원하게 합시다.`,
      recover: (f) => `그대를 사겠다는 게 아니오. 굶는 식구는 없어야 할 것 아니오. 곡식 ${f.grain}이오.`,
      again: (f) => `에라, 더 얹겠소. 곡식 ${f.grain}! 이래도 싫소?`,
    },
    fear: {
      open: () => '(도끼날을 탁자에 쿵 내려놓는다) 두 번 말하게 하지 마시오.',
      press: () => '(도끼 자루를 움켜쥔다) 허나 내 손을 거스르는 자에게는 나도 자비가 없소.',
      recover: () => '(도끼를 등 뒤로 돌린다) 도끼로 할 이야기는 아니었소. 허나 우리 군장은 나만큼 순하지 않소.',
      again: () => '(도끼날로 탁자 모서리를 쪼갠다) 다음엔 탁자가 아닐 것이오.',
    },
    bond: {
      open: (_, c) => `${c} 허허, 이런 사이에 무슨 칼이오.`,
      press: (_, c) => `거 하나 더 있소. ${c}`,
      recover: (_, c) => `내 말이 투박했소. 그럼 이건 어떻소. ${c}`,
    },
  },
  'm-sage': {
    soothe: {
      open: () => '그대를 탓하려는 게 아니오. 그대 처지를 들으러 왔소.',
      press: () => '그대가 지켜 온 것을 나는 헤아리오. 그 값을 아는 사람이 여기 있소.',
      recover: () => '내 말이 메말랐구려. 셈은 접고 사람으로 말하겠소. 그대가 살기를 바라오.',
      again: () => '거듭 말하오. 여기서 그대를 해치는 수는 없소.',
    },
    cause: {
      open: (_, c) => `셈을 해 봅시다. ${c}`,
      press: (_, c) => `그대도 셈을 마쳤구려. 그럼 끝까지 따져 봅시다. ${c}`,
      recover: (_, c) => `셈은 그대가 직접 하시오. 나는 사실만 말하리다. ${c}`,
      again: (_, c) => `한 수 더 두겠소. ${c}`,
    },
    gain: {
      open: (f) => `곡식 ${josa(f.grain, '이', '가')} 그대 집안에 닿도록 하겠소. 셈은 정확하오.`,
      press: (f) => `곡식 ${f.grain}에 그대 이름으로 땅 한 뙈기를 얹겠소. 셈을 해 보시오.`,
      recover: (f) => `값을 잘못 불렀구려. 곡식 ${g(f, '은', '는')} 대접일 뿐, 내가 바라는 것은 그대의 앞날이오.`,
      again: (f) => `값을 올리겠소. 곡식 ${f.grain}이오. 이보다 나은 값은 어디에도 없소.`,
    },
    fear: {
      open: () => '(칼끝으로 촛불 심지를 자른다) 다음엔 무엇이 잘려 나갈지 헤아려 보시오.',
      press: () => '(촛불을 손으로 가린다) 불은 한순간에 꺼지오. 사람 목숨도 그렇소.',
      recover: () => '(칼을 칼집에 넣는다) 겁을 주는 수는 그대에게 맞지 않구려. 허나 이 옥에서 나갈 문은 하나뿐이오.',
      again: () => '(칼끝을 다시 촛불에 댄다) 헤아려 보았소? 남은 수가 많지 않소.',
    },
    bond: {
      open: (_, c) => `${c} 셈으로 끊을 수 없는 것도 있는 법이오.`,
      press: (_, c) => `한 수가 더 남았소. ${c}`,
      recover: (_, c) => `셈은 그만두겠소. 이것만은 셈이 아니오. ${c}`,
    },
  },
  'm-elder': {
    soothe: {
      open: () => '자네, 옥살이가 고되겠구먼. 나도 젊어서 갇혀 본 적이 있다네.',
      press: () => '내 말 한마디 더 듣게. 살아 있어야 지킬 것도 지키는 법일세.',
      recover: () => '허허, 말이 헛나갔구먼. 다시 하지. 자네를 살리고 싶을 뿐일세.',
      again: () => '다시 말하지만, 내가 있는 한 자네를 해칠 자는 없네.',
    },
    cause: {
      open: (_, c) => `${c} 헛된 기다림으로 세월을 버리지 말게.`,
      press: (_, c) => `옳지, 알아듣는구먼. ${c}`,
      recover: (_, c) => `${c} 모진 말인 줄 아네. 허나 누군가는 해야 할 말일세.`,
      again: (_, c) => `한 마디만 더 하지. ${c}`,
    },
    gain: {
      open: (f) => `곡식 ${g(f, '을', '를')} 자네 집에 보내겠네. 내 이름을 건 약조일세.`,
      press: (f) => `곡식 ${f.grain}에 내 땅 한 귀퉁이도 떼어 주지. 자네가 다시 설 터전은 내가 마련하겠네.`,
      recover: (f) => `곡식으로 자네를 사려는 게 아닐세. 자네 식구들 굶기지 말자는 걸세. 곡식 ${f.grain}일세.`,
      again: (f) => `더 얹지. 곡식 ${f.grain}일세. 내 곳간이 비어도 좋네.`,
    },
    fear: {
      open: () => '(칼집에서 칼을 살짝 드러낸다) 말이 느리다고 손까지 무딘 건 아니라네.',
      press: () => '(칼을 자네 발치에 꽂는다) 나는 오래 기다려 주지 않는다네.',
      recover: () => '(칼을 칼집에 다시 넣는다) 칼로 할 말은 아니었네. 허나 자네가 이 옥에서 썩어 가는 꼴은 보고 싶지 않네.',
      again: () => '(칼을 끝까지 뽑는다) 한 번 더 묻겠네. 이 칼을 다시 넣게 해 주겠나?',
    },
    bond: {
      open: (_, c) => `${c} 나는 그런 끈을 가볍게 보지 않네.`,
      press: (_, c) => `하나 더 있네. ${c}`,
      recover: (_, c) => `내 말이 모자랐구먼. 허면 옛 인연 하나만 더 일러 주겠네. ${c}`,
    },
  },
  'm-charm': {
    soothe: {
      open: () => '그리 굳은 얼굴은 그대에게 어울리지 않소. 마음을 좀 놓으시오.',
      press: () => '보시오, 얼굴이 풀리니 훨씬 낫지 않소. 그대 같은 인물은 웃는 얼굴이 어울리오.',
      recover: () => '내 말이 너무 가벼웠구려. 진심을 담아 다시 말하리다. 그대를 잃기엔 아깝소.',
      again: () => '몇 번이고 말하리다. 그대 같은 사람이 있을 곳은 옥이 아니오.',
    },
    cause: {
      open: (_, c) => `${c} 그대 같은 인물을 그리 버려두다니, 내가 다 아깝소.`,
      press: (_, c) => `그대도 알고 있었구려. ${c}`,
      recover: (_, c) => `${c} 듣기 거북했다면 용서하시오. 그대가 아까워 하는 말이오.`,
      again: (_, c) => `조금 더 들어 보시오. ${c}`,
    },
    gain: {
      open: (f) => `곡식 ${f.grain}에 비단까지 얹어 드리리다. 그대라면 그만한 대접을 받아 마땅하오.`,
      press: (f) => `곡식 ${g(f, '은', '는')} 인사일 뿐이오. 우리 쪽에 오면 그대 자리는 따로 있소.`,
      recover: (f) => `값으로 그대를 재려던 게 아니오. 곡식 ${g(f, '은', '는')} 그대에게 걸맞은 대접의 정표일 뿐이오.`,
      again: (f) => `아낌없이 드리리다. 곡식을 ${g(f, '으로', '로')} 올리겠소.`,
    },
    fear: {
      open: () => '(웃으며 칼을 뽑아 든다) 나도 웃음만 있는 사람은 아니오.',
      press: () => '(웃음을 거둔다) 내 웃음이 다 떨어지기 전에 마음을 정하시오.',
      recover: () => '(칼을 내려놓고 웃는다) 무서운 얼굴은 내게 어울리지 않는구려. 허나 그대 앞날이 어두운 것은 참이오.',
      again: () => '(칼끝으로 그대 턱을 든다) 이 얼굴에 흉이 지면 아깝지 않겠소?',
    },
    bond: {
      open: (_, c) => `${c} 이런 인연을 칼로 끊을 수야 없지 않소.`,
      press: (_, c) => `하나 더 있소. ${c}`,
      recover: (_, c) => `가벼운 말은 거두겠소. 이건 진심이오. ${c}`,
    },
  },
  'w-bright': {
    soothe: {
      open: () => '걱정 마시오! 여기서는 아무도 그대를 해치지 않소.',
      press: () => '우선 따뜻한 국부터 드시오. 빈속으로는 셈도 제대로 서지 않는 법이오.',
      recover: () => '내가 너무 들떠 말했구려. 천천히 다시 하겠소. 그대가 무사하길 바랄 뿐이오.',
      again: () => '몇 번이라도 말하겠소. 그대는 여기서 안전하오!',
    },
    cause: {
      open: (_, c) => `잘 들으시오. ${c}`,
      press: (_, c) => `그대도 알고 있었구려! ${c}`,
      recover: (_, c) => `${c} 아프게 들렸다면 미안하오. 그래도 거짓은 하나도 없소.`,
      again: (_, c) => `한 번만 더 들어 보시오. ${c}`,
    },
    gain: {
      open: (f) => `곡식 ${g(f, '을', '를')} 그대 집에 보내겠소. 내 이름을 걸고 약조하리다!`,
      press: (f) => `곡식 ${f.grain}에 새 옷 한 벌까지 얹겠소. 그대 식구들이 웃을 것이오.`,
      recover: (f) => `그대를 사려는 게 아니오! 식구들 배라도 부르게 하자는 것이오. 곡식 ${f.grain}이오.`,
      again: (f) => `그대가 바란다면 곡식도 더 얹겠소. 곡식 ${f.grain}이오!`,
    },
    fear: {
      open: () => '(활에 살을 먹여 겨눈다) 나 이래 봬도 백 보 밖 과녁을 맞히오.',
      press: () => '(시위를 끝까지 당긴다) 내 손가락이 오래 버티지 못하오.',
      recover: () => '(활을 내린다) 겁주는 건 내 성미에 안 맞소. 허나 그대가 갈 길이 하나뿐인 건 참이오.',
      again: () => '(화살을 그대 발치에 꽂는다) 이번엔 일부러 빗맞혔소.',
    },
    bond: {
      open: (_, c) => `${c} 그러니 이제 그만 고집을 꺾으시오!`,
      press: (_, c) => `아, 하나 더 있소! ${c}`,
      recover: (_, c) => `그럼 이 말은 꼭 들으시오. ${c}`,
    },
  },
  'w-cool': {
    soothe: {
      open: () => '그대를 욕보일 생각은 없소. 그대가 지켜 온 것을 듣고 싶소.',
      press: () => '그대 말을 끝까지 듣겠소. 여기서는 서두를 것 없소.',
      recover: () => '말을 꾸밀 줄 모르오. 다만 그대를 해치지 않겠다는 것만은 지키오.',
      again: () => '거듭 말하오. 그대를 해칠 사람은 여기 없소.',
    },
    cause: {
      open: (_, c) => c,
      press: (_, c) => `그대도 알 것이오. ${c}`,
      recover: (_, c) => `${c} 듣기 싫은 말인 줄 아오. 그래도 사실이오.`,
      again: (_, c) => `하나 더. ${c}`,
    },
    gain: {
      open: (f) => `곡식 ${g(f, '을', '를')} 그대 집안에 보내겠소. 거래는 깔끔하게 하오.`,
      press: (f) => `곡식 ${f.grain}, 그리고 그대 몫의 군사. 그 이상은 없소.`,
      recover: (f) => `값을 흥정하자는 것이 아니오. 곡식 ${g(f, '은', '는')} 그대 식구들 몫이오.`,
      again: (f) => `곡식 ${f.grain}. 이것이 마지막 값이오.`,
    },
    fear: {
      open: () => '(말없이 칼을 뽑아 무릎 위에 올려 둔다) 오래 기다리지 않소.',
      press: () => '(칼날을 천천히 닦는다) 마음을 정하시오.',
      recover: () => '(칼을 칼집에 넣는다) 칼은 거두겠소. 그대가 고를 길만 남았소.',
      again: () => '(칼끝을 창살 사이로 들이민다) 두 번은 말하지 않소.',
    },
    bond: {
      open: (_, c) => c,
      press: (_, c) => `하나 더 있소. ${c}`,
      recover: (_, c) => `이 말만은 들으시오. ${c}`,
    },
  },
  'w-sly': {
    soothe: {
      open: () => '그리 떨지 마시오. 나는 그리 무서운 사람이 아니오.',
      press: () => '후후, 얼굴이 한결 풀렸구려. 그 얼굴이 훨씬 보기 좋소.',
      recover: () => '어머, 내 말이 가시처럼 들렸소? 그럴 뜻은 없었소. 그대를 아끼는 마음뿐이오.',
      again: () => '몇 번이고 속삭여 드리리다. 여기서 그대는 안전하오.',
    },
    cause: {
      open: (_, c) => `후후, 슬픈 이야기를 하나 해 드리리다. ${c}`,
      press: (_, c) => `그대도 눈치챘구려. ${c}`,
      recover: (_, c) => `${c} 어머, 너무 아프게 찔렀소? 그래도 사실은 사실이오.`,
      again: (_, c) => `조금 더 들려 드리리다. ${c}`,
    },
    gain: {
      open: (f) => `곡식 ${g(f, '을', '를')} 그대 식구들에게 보내 드리리다. 이만하면 마음이 움직이지 않겠소?`,
      press: (f) => `곡식 ${f.grain}에 내가 아끼는 비단도 한 필 얹겠소. 후후, 아깝지만.`,
      recover: (f) => `어머, 값을 부른다고 노하셨소? 그대 같은 사람은 값을 매길 수 없는 줄 아오. 그래도 곡식 ${g(f, '은', '는')} 받아 두시오.`,
      again: (f) => `후후, 욕심도 많으시구려. 좋소, 곡식 ${f.grain}이오.`,
    },
    fear: {
      open: () => '(비녀를 빼어 칼처럼 쥔다) 이 작은 비녀도 목에 닿으면 끝이오.',
      press: () => '(비녀 끝으로 그대 목덜미를 쓸어내린다) 후후, 떨리는구려.',
      recover: () => '(비녀를 다시 꽂는다) 겁만 주러 온 것은 아니오. 허나 이 옥은 그대에게 너무 춥지 않소?',
      again: () => '(비녀를 그대 손등에 댄다) 내 손이 떨리기 전에 마음을 정하시오.',
    },
    bond: {
      open: (_, c) => `${c} 후후, 이런 인연을 그냥 두기는 아깝지 않소?`,
      press: (_, c) => `하나 더 귀띔해 드리리다. ${c}`,
      recover: (_, c) => `농은 그만두겠소. 이건 참말이오. ${c}`,
    },
  },
  'w-shaman': {
    soothe: {
      open: () => '네 넋이 지쳤구나. 내가 달래 주마.',
      press: () => '바람이 잦아드는구나. 네 넋도 조금씩 쉬고 있다.',
      recover: () => '내 말이 거칠었구나. 다시 달래 주마. 너를 해치려는 신은 여기 없다.',
      again: () => '한 번 더 방울을 흔들어 주마. 여기서 너는 안전하다.',
    },
    cause: {
      open: (_, c) => `신께서 이미 보여 주셨다. ${c}`,
      press: (_, c) => `신께서 하나를 더 보여 주셨다. ${c}`,
      recover: (_, c) => `${c} 모진 말로 들렸느냐. 허나 하늘의 뜻은 숨길 수 없다.`,
      again: (_, c) => `허면 신의 뜻을 다시 헤아려 보마. ${c}`,
    },
    gain: {
      open: (f) => `곡식 ${g(f, '을', '를')} 네 집 당나무 아래 바치겠다.`,
      press: (f) => `곡식 ${f.grain}에 굿 한 판까지 올려 주마. 네 조상들도 기뻐하리라.`,
      recover: (f) => `곡식으로 너를 사려는 것이 아니다. 네 집안 신께 올리는 정성이다. 곡식 ${g(f, '이다', '다')}.`,
      again: (f) => `더 바치마. 곡식 ${g(f, '이다', '다')}.`,
    },
    fear: {
      open: () => '(방울을 흔들다 신칼 끝을 네 목에 멈춘다) 신께서 노하시면 네 목숨도 무사하지 못하리라.',
      press: () => '(방울 소리가 거칠어진다) 신의 노여움이 가까이 왔다.',
      recover: () => '(신칼을 거둔다) 칼로 할 말이 아니었구나. 허나 이 옥에 너를 묶어 둔 것도 하늘의 뜻이다.',
      again: () => '(신칼을 다시 든다) 신께서는 두 번 경고하지 않으신다.',
    },
    bond: {
      open: (_, c) => `${c} 그 인연을 신께서도 잊지 않으셨다.`,
      press: (_, c) => `하나 더 보이는구나. ${c}`,
      recover: (_, c) => `그럼 이것만은 들어라. ${c}`,
    },
  },
}

// ───────────────────────── 갇힌 이의 반응 ─────────────────────────

/** 반응 — 결 × 방금 들은 거리 × 크게 흔들림 · 흔들림 · 버팀 · 노여움 */
export const REACT: Readonly<Record<BaseKind, Readonly<Record<WooApproach, Readonly<Record<WooReact, Line>>>>>> = {
  'm-young': {
    soothe: { big: () => '……잡히고 나서 이리 따뜻한 말은 처음 듣소. 목이 메는구려.', sway: () => '밥은 고맙게 먹겠소. 말씨가 모질지 않구려.', hold: () => '달콤한 말로 사내 마음을 녹이려 들지 마시오.', rage: () => '나를 어린애 달래듯 하는 것이오? 그 입 다무시오!' },
    cause: { big: (f) => `……${josa(f.nation, '을', '를')} 위해 버틴 날들이 다 헛것이었구려.`, sway: (f) => `${f.nation} 이야기를 그리 하니 할 말이 없구려.`, hold: (f) => `그래도 나는 ${josa(f.nation, '을', '를')} 등지지 않소.`, rage: (f) => `감히 ${josa(f.nation, '을', '를')} 입에 올리시오? 내 나라를 욕보이지 마시오!` },
    gain: { big: (f) => `${f.grain}이면 어머니가 겨울을 나시겠구려. ……고맙소.`, sway: () => '곡식이라. 굶고 있을 식구들 생각이 나는구려.', hold: () => '곡식으로 사내의 칼을 살 수는 없소.', rage: () => '나를 곡식 몇 섬에 팔릴 사람으로 보았소? 모욕이오!' },
    fear: { big: (f) => `(${f.blade} 끝을 보다 고개를 떨군다) ……알았소. 그만 거두시오.`, sway: (f) => `그 ${f.blade} 앞에서 떨리지 않는다면 거짓말이오.`, hold: (f) => `${josa(f.blade, '을', '를')} 들이대도 눈 하나 깜짝 않소.`, rage: (f) => `${josa(f.blade, '으로', '로')} 사내를 꺾겠다? 차라리 나를 베시오!` },
    bond: { big: (f) => `${f.tie}…… 그 말 앞에서는 더 버틸 힘이 없소.`, sway: (f) => `${f.tie} 이야기는 그만하시오. 마음이 약해지오.`, hold: () => '그런 이야기로 나를 흔들 생각은 마시오.', rage: () => '사람의 정까지 끌어다 쓰는 것이오? 비겁하오!' },
  },
  'm-gruff': {
    soothe: { big: () => '크흠…… 이리 따뜻한 말을 들을 줄은 몰랐다. 속이 다 풀리는구나.', sway: () => '허, 말은 곱게 하는구나.', hold: () => '흥, 사내를 아이 달래듯 하느냐. 어림없다.', rage: () => '그 간드러진 말 집어치워라! 사내를 놀리느냐!' },
    cause: { big: (f) => `……${josa(f.nation, '은', '는')} 나를 버렸다. 내가 바친 피가 몇 말인데.`, sway: (f) => `허, ${f.nation} 꼴이 그렇단 말이냐. 듣고 보니 씁쓸하구나.`, hold: (f) => `흥, ${josa(f.nation, '이', '가')} 어찌 되든 내 칼은 내 주인 것이다.`, rage: () => '내 나라를 두고 그따위 소리를 지껄이느냐!' },
    gain: { big: (f) => `${f.grain}이라! 하하, 사내끼리 셈은 이래야지. 마음에 든다.`, sway: () => '곡식이라. 식구들 배는 채우겠구나.', hold: () => '곡식 몇 섬에 내 칼을 팔 줄 아느냐.', rage: () => '나를 장사치로 보느냐! 그 곡식 네 입에나 처넣어라!' },
    fear: { big: (f) => `(${josa(f.blade, '을', '를')} 노려보다 끝내 숨을 내쉰다) ……됐다. 그만 치워라.`, sway: (f) => `${f.blade} 끝이 제법 매섭구나.`, hold: () => '흥, 그런 것으로는 눈 하나 깜짝하지 않는다.', rage: (f) => `${josa(f.blade, '으로', '로')} 나를 겁주겠다? 이 손이 풀리면 네 목부터 꺾는다!` },
    bond: { big: (f) => `${f.tie}…… 크흠, 그 말엔 할 말이 없구나.`, sway: (f) => `${f.tie} 이야기는 꺼내지 마라. 속이 쓰리다.`, hold: () => '정에 기대는 수작은 안 통한다.', rage: () => '남의 정을 팔아 사람을 꾀느냐! 더러운 수작이다!' },
  },
  'm-sage': {
    soothe: { big: () => '……내 셈에 그대 같은 사람은 없었소. 마음이 놓이는구려.', sway: () => '말씨가 부드럽구려. 들어는 보겠소.', hold: () => '부드러운 말은 값이 싸오. 그것으로는 셈이 맞지 않소.', rage: () => '나를 달래면 넘어갈 어리석은 자로 보았소? 그만두시오.' },
    cause: { big: (f) => `……${f.nation}의 셈은 이미 끝났구려. 그 수를 나만 못 보았소.`, sway: (f) => `${f.nation} 이야기는 일리가 있소. 따져 보리다.`, hold: () => '그대 말엔 빈틈이 있소. 의리는 셈으로 재는 것이 아니오.', rage: (f) => `${josa(f.nation, '을', '를')} 그리 깎아내리시오? 말을 아끼시오.` },
    gain: { big: (f) => `${f.grain}이라…… 넉넉한 셈이오.`, sway: () => '값을 들어 보니 아주 헛된 이야기는 아니구려.', hold: () => '그 값으로는 내 이름을 팔 수 없소.', rage: () => '글 읽는 사람을 곡식으로 사려 하오? 무례하오.' },
    fear: { big: (f) => `(${f.blade} 끝에서 눈을 떼지 못한다) ……내 셈에 목숨 값은 넣지 않았구려. 그대 말이 맞소.`, sway: () => '손이 떨리는 것까지는 감추지 못하겠소.', hold: (f) => `${josa(f.blade, '은', '는')} 사람 몸을 꺾을 뿐, 뜻은 못 꺾소.`, rage: () => '칼로 말을 대신하는 자와는 셈할 것이 없소!' },
    bond: { big: (f) => `${f.tie}…… 그것은 셈에 넣을 수 없는 것이구려.`, sway: (f) => `${f.tie} 이야기는 내 셈을 흐트러뜨리오.`, hold: () => '정을 내세우는 것도 하나의 수일 뿐이오.', rage: () => '사람의 정을 수로 쓰다니, 그대 셈이 더럽소.' },
  },
  'm-elder': {
    soothe: { big: () => '허허, 사내 눈시울을 붉히는구먼. 자네 마음은 알겠네.', sway: () => '허, 말은 곱구먼.', hold: () => '나를 아이 달래듯 하는가. 그리 쉽지 않네.', rage: () => '나를 어린애 취급하느냐! 썩 물러가라!' },
    cause: { big: (f) => `……${josa(f.nation, '이', '가')} 그리 되었으니, 내가 지킬 것이 무엇이 남았겠나.`, sway: (f) => `${f.nation} 이야기를 들으니 가슴이 시리구먼.`, hold: (f) => `${f.nation}의 녹을 먹은 세월이 얼만데. 내 고집은 쉬이 꺾이지 않네.`, rage: (f) => `감히 ${josa(f.nation, '을', '를')} 욕보이느냐! 갇힌 몸이라고 얕보지 마라!` },
    gain: { big: (f) => `${f.grain}이라…… 식구들이 굶지는 않겠구먼. 고맙네.`, sway: () => '곡식이라. 식구들 배는 채워야지.', hold: () => '내 지조를 곡식으로 사려는가. 어림없네.', rage: () => '내 수염 앞에서 곡식 흥정이냐! 무엄하다!' },
    fear: { big: (f) => `(${f.blade} 끝을 한참 보다가 눈을 감는다) ……옥에서 ${f.blade}에 죽기는 싫구먼.`, sway: () => '허, 손이 제법 매섭구먼.', hold: (f) => `${josa(f.blade, '을', '를')} 들이대면 내가 겁먹을 줄 알았느냐. 내 수염이 그리 가볍지 않다.`, rage: () => '묶인 사람에게 날붙이를 들이대느냐! 하늘이 무섭지 않으냐!' },
    bond: { big: (f) => `${f.tie}…… 이 가슴이 무너지는구먼.`, sway: (f) => `${f.tie} 이야기는 그만하게. 마음이 약해지네.`, hold: () => '정에 기댄 말로 나를 흔들 수는 없네.', rage: () => '사람의 정을 흥정에 쓰느냐! 고얀 사람이로고!' },
  },
  'm-charm': {
    soothe: { big: () => '……이런, 내가 먼저 마음을 들키다니.', sway: () => '그 말, 싫지는 않소.', hold: () => '달콤한 말이라면 나도 할 줄 아오. 그것으로는 모자라오.', rage: () => '나를 꾀려 드는 것이오? 그 수는 내가 먼저 썼소. 그만두시오.' },
    cause: { big: (f) => `……${f.nation}의 주인은 나를 아끼는 척만 했구려. 이제야 알겠소.`, sway: (f) => `${f.nation} 이야기가 자꾸 마음에 걸리는구려.`, hold: () => '그래도 나를 아껴 준 주인이오. 쉽게 등질 수는 없소.', rage: (f) => `${josa(f.nation, '을', '를')} 그리 말하다니, 듣기 거북하오. 그만두시오.` },
    gain: { big: (f) => `${f.grain}에 그만한 대접이라. 그대 손이 크구려. 마음이 기우오.`, sway: () => '대접이라면 싫지 않소.', hold: () => '나를 곡식으로 재려 하오? 내 값은 그보다 비싸오.', rage: () => '감히 나를 곡식 몇 섬과 견주시오? 모욕이오.' },
    fear: { big: (f) => `(${f.blade} 앞에서 웃음이 굳는다) ……알겠소. 이 얼굴에 흉을 낼 수는 없는 노릇이오.`, sway: () => '그대도 웃음만 있는 사람은 아니었구려.', hold: (f) => `${josa(f.blade, '을', '를')} 들이대도 내 웃음은 지지 않소.`, rage: (f) => `이 얼굴에 ${josa(f.blade, '을', '를')} 들이대다니! 다시는 그대와 말하지 않겠소!` },
    bond: { big: (f) => `${f.tie}…… 그 말을 들으니 능청도 떨 수 없구려.`, sway: (f) => `${f.tie} 이야기는 마음을 간지럽히는구려.`, hold: () => '정에 기대는 말은 나도 많이 해 보았소.', rage: () => '사람의 정까지 셈에 넣다니, 그대는 나보다 한 수 더 고약하구려. 그만두시오.' },
  },
  'w-bright': {
    soothe: { big: () => '……그 말을 들으니 눈물이 날 것 같소.', sway: () => '음, 그대는 나쁜 사람 같지는 않구려.', hold: () => '흥, 달콤한 말로는 어림없소.', rage: () => '지금 나를 어린애 취급하는 것이오? 다시는 말 걸지 마시오!' },
    cause: { big: (f) => `……${f.nation}에서는 정말 아무도 안 오는구려. 기다린 내가 바보였소.`, sway: (f) => `${f.nation} 이야기는 맞는 말 같구려.`, hold: (f) => `그래도 ${josa(f.nation, '은', '는')} 내 나라란 말이오!`, rage: (f) => `${josa(f.nation, '을', '를')} 놀리는 것이오? 용서 못 하오!` },
    gain: { big: (f) => `${f.grain}이면 동생들이 한 해는 배불리 먹겠소! ……고맙소.`, sway: () => '곡식이라니, 동생들 얼굴이 떠오르는구려.', hold: () => '곡식으로 내 마음을 살 수는 없소!', rage: () => '나를 곡식에 팔려 갈 사람으로 보았소? 분하오!' },
    fear: { big: (f) => `(${f.blade} 앞에서 몸을 움츠린다) ……아, 알았소. 그만하시오.`, sway: (f) => `그, 그 ${f.blade} 좀 치우시오. 무섭단 말이오.`, hold: (f) => `${josa(f.blade, '을', '를')} 들이대도 나는 안 무섭소!`, rage: () => '감히 묶인 사람에게 그런 짓을! 비겁하오!' },
    bond: { big: (f) => `${f.tie}…… 그 말을 들으니 더는 못 버티겠소.`, sway: (f) => `${f.tie} 이야기는…… 그만하시오. 눈물이 나오.`, hold: () => '그런 이야기로 나를 흔들지 마시오.', rage: () => '사람의 정을 그리 쓰다니, 너무하오!' },
  },
  'w-cool': {
    soothe: { big: () => '……그대 말이 옳소. 부정하지 않겠소.', sway: () => '들을 만은 하오.', hold: () => '다정한 말은 필요 없소.', rage: () => '나를 그리 약하게 보았소? 더 할 말 없소.' },
    cause: { big: (f) => `${josa(f.nation, '은', '는')} 나를 지키지 않았소. ……끝까지 지킬 것은 의리뿐이라 여겼건만.`, sway: (f) => `${f.nation} 이야기는 틀린 데가 없소.`, hold: () => '알고 있소. 그래도 등지지 않소.', rage: (f) => `${f.nation}의 이름을 함부로 입에 올리지 마시오.` },
    gain: { big: (f) => `${f.grain}. ……그 값이면 내 식구들이 살겠소. 받겠소.`, sway: () => '값은 나쁘지 않소.', hold: () => '값으로 움직일 사람은 따로 찾으시오.', rage: () => '나를 사고팔 물건으로 보았소? 그만두시오.' },
    fear: { big: (f) => `(${f.blade} 끝을 말없이 보다 눈을 내리깐다) ……알겠소.`, sway: () => '손이 빠르구려.', hold: (f) => `${josa(f.blade, '은', '는')} 거두시오. 손이 묶여 있어도 나는 안 꺾이오.`, rage: () => '묶인 사람에게 날을 드는 자와는 말하지 않소.' },
    bond: { big: (f) => `${f.tie}…… 그 말이면 할 말이 없소.`, sway: (f) => `${f.tie} 이야기는 무겁구려.`, hold: () => '정으로 나를 묶을 수는 없소.', rage: () => '정을 볼모로 쓰다니. 더 들을 것 없소.' },
  },
  'w-sly': {
    soothe: { big: () => '어머, 그리 다정하면 내가 곤란하오. 마음이 녹는구려.', sway: () => '흐응, 제법 다정하구려.', hold: () => '후후, 그런 말은 내가 더 잘하오.', rage: () => '나를 어린애로 아시오? 후후, 참으로 실망했소.' },
    cause: { big: (f) => `……${f.nation}의 그분이 나를 잊은 게로구려. 후후, 사람 마음이란 참 가볍소.`, sway: (f) => `${f.nation} 이야기는 아프게 찌르는구려.`, hold: () => '옳은 말이 늘 이기는 건 아니오, 후후.', rage: (f) => `${josa(f.nation, '을', '를')} 비웃는 것이오? 그 입이 참으로 고약하구려.` },
    gain: { big: (f) => `${f.grain}이라. 어머, 손이 크시구려. 그 정도면 마음이 움직이오.`, sway: () => '흐응, 값을 아는 분이구려.', hold: () => '후후, 그 값이면 내 웃음 한 번도 못 사오.', rage: () => '나를 장터 물건 보듯 하시오? 후후, 값을 잘못 매겼구려.' },
    fear: { big: (f) => `어머, 그 ${f.blade} 끝이 참 차갑구려. ……알았소, 알았소.`, sway: (f) => `${f.blade} 끝이 제법 매섭구려. 무서운 분이시구려.`, hold: (f) => `후후, 그 ${josa(f.blade, '으로', '로')} 겁을 주는 것이오? 어림없소.`, rage: (f) => `${josa(f.blade, '을', '를')} 들이대다니, 참으로 멋없는 분이구려. 말을 섞고 싶지 않소.` },
    bond: { big: (f) => `${f.tie}…… 어머, 그건 반칙이오. 마음이 무너지는구려.`, sway: (f) => `${f.tie} 이야기는 좀 아프구려.`, hold: () => '후후, 정에 약한 여인인 줄 아셨소?', rage: () => '사람의 정을 미끼로 쓰다니, 나보다 고약하구려. 그만두시오.' },
  },
  'w-shaman': {
    soothe: { big: () => '방울이 멎었다. 신께서 네 말에 고개를 끄덕이신다.', sway: () => '바람결이 조금 바뀌었구나.', hold: () => '달콤한 말에는 신이 귀를 열지 않는다.', rage: () => '감히 무녀를 어린애 달래듯 하느냐! 이 방울이 너를 잊지 않으리라.' },
    cause: { big: (f) => `${josa(f.nation, '은', '는')} 이미 하늘의 버림을 받았구나. 신께서 그리 이르신다.`, sway: (f) => `${f.nation}의 별이 흐려지는 것은 나도 보았다.`, hold: () => '하늘의 뜻을 어찌 사람의 셈으로 헤아리겠느냐.', rage: (f) => `감히 ${josa(f.nation, '을', '를')} 두고 함부로 지껄이느냐! 신이 노하신다!` },
    gain: { big: (f) => `${f.grain}이라. 당나무 아래 신께서 흡족해하시는구나.`, sway: () => '이 정성이 신께 닿는다면, 신께서도 귀를 기울이시리라.', hold: () => '신을 곡식으로 달랠 수는 없다.', rage: () => '신께 올릴 정성을 장사꾼 셈으로 하느냐! 부정 탄다!' },
    fear: { big: (f) => `(${f.blade} 끝을 보고 방울을 내려놓는다) ……신께서 물러서라 하시는구나.`, sway: (f) => `${f.blade}에서 피 냄새가 난다. 썩 물리거라.`, hold: () => '사람의 칼로 신의 뜻을 꺾으려느냐. 어림없다.', rage: (f) => `${josa(f.blade, '을', '를')} 무녀에게 들이대느냐! 네 집안에 살이 끼리라!` },
    bond: { big: (f) => `${f.tie}…… 끊어진 줄 알았던 인연이 아직 남아 있었구나.`, sway: () => '그 말에 방울이 떨린다.', hold: () => '그 끈은 신께서 이미 거두셨다.', rage: () => '정을 미끼로 삼다니, 신께서 너를 벌하시리라!' },
  },
}
/** 같은 거리로 같은 반응을 또 낼 때 — n 은 그 거리의 이름(「그 다정한 말」 · 「곡식 이야기」 · 「그 으름장」). [0] 두 번째 · [1] 세 번째 */
type Again = readonly [(n: string) => string, (n: string) => string]
export const REPEAT: Readonly<Record<BaseKind, Readonly<{ ok: Again; hold: Again }>>> = {
  'm-young': {
    ok: [(n) => `${n}…… 거듭 들으니 마음이 더 흔들리는구려.`, (n) => `또 ${josa(n, '이', '가')} 나오는구려. 이제는 귀를 막을 수가 없소.`],
    hold: [(n) => `${josa(n, '은', '는')} 아까도 들었소. 내 대답은 같소.`, (n) => `${josa(n, '을', '를')} 또 꺼내시오? 사내는 두말하지 않소.`],
  },
  'm-gruff': {
    ok: [(n) => `${n}…… 거듭 들으니 속이 흔들리는구나.`, (n) => `또 ${josa(n, '이', '가')} 나오느냐. 허, 이제 듣기 싫지가 않구나.`],
    hold: [(n) => `${josa(n, '은', '는')} 아까 들었다. 대답은 같다.`, (n) => `${josa(n, '을', '를')} 몇 번이나 우려먹을 셈이냐.`],
  },
  'm-sage': {
    ok: [(n) => `${josa(n, '을', '를')} 거듭 들으니 셈이 자꾸 그대 쪽으로 기우는구려.`, (n) => `${josa(n, '이', '가')} 다시 나오는구려. 이번에는 반박할 말이 없소.`],
    hold: [(n) => `${josa(n, '은', '는')} 이미 따져 보았소. 셈은 같소.`, () => '같은 수를 두 번 두어도 답은 같소.'],
  },
  'm-elder': {
    ok: [(n) => `${n}…… 거듭 들으니 내 마음도 흔들리는구먼.`, (n) => `또 ${josa(n, '이', '가')} 나오는구먼. 이제는 고개를 젓기도 힘드네.`],
    hold: [(n) => `${josa(n, '은', '는')} 아까도 들었네. 내 대답은 같네.`, (n) => `${josa(n, '을', '를')} 또 하는가. 내 귀가 어둡다고 얕보는가.`],
  },
  'm-charm': {
    ok: [(n) => `${josa(n, '을', '를')} 또 들으니 마음이 간지럽구려.`, (n) => `${josa(n, '이', '가')} 다시 오는구려. 이번엔 웃음이 절로 나오.`],
    hold: [(n) => `${josa(n, '은', '는')} 아까 들었소. 내 대답은 바뀌지 않았소.`, (n) => `${josa(n, '을', '를')} 또 하시오? 같은 노래는 두 번 들으면 지루하오.`],
  },
  'w-bright': {
    ok: [(n) => `${n}…… 또 들으니 정말 마음이 흔들리는구려.`, (n) => `${josa(n, '이', '가')} 또 나오는구려! 이러다 넘어가겠소.`],
    hold: [(n) => `${josa(n, '은', '는')} 아까 들었소. 대답은 같소!`, (n) => `${josa(n, '을', '를')} 또 하시오? 몇 번을 해도 똑같소.`],
  },
  'w-cool': {
    ok: [(n) => `${n}. 두 번 들으니 무겁구려.`, (n) => `${josa(n, '이', '가')} 또. ……부정하기 어렵소.`],
    hold: [(n) => `${josa(n, '은', '는')} 들었소. 대답은 같소.`, () => '같은 말은 소용없소.'],
  },
  'w-sly': {
    ok: [(n) => `후후, ${josa(n, '을', '를')} 또. 이번엔 정말 흔들리는구려.`, (n) => `어머, ${josa(n, '이', '가')} 또 나오는구려. 질리지도 않으시오? ……싫지는 않소.`],
    hold: [(n) => `${josa(n, '은', '는')} 아까 들었소, 후후.`, (n) => `${josa(n, '을', '를')} 또 하시오? 같은 수는 두 번 안 통하오.`],
  },
  'w-shaman': {
    ok: [(n) => `${n}…… 거듭 들으니 방울이 다시 운다.`, (n) => `또 ${josa(n, '이', '가')} 나오는구나. 신께서 이번에도 귀를 기울이신다.`],
    hold: [(n) => `${josa(n, '은', '는')} 아까 들었다. 신의 대답은 같다.`, () => '같은 말을 거듭해도 신은 움직이지 않는다.'],
  },
}
/** 거리의 이름 — 또 들었을 때 갇힌 이가 되뇐다 */
const NOUN: Readonly<Record<WooApproach, Line>> = {
  soothe: () => '그 다정한 말',
  cause: () => '옛 주인 이야기',
  gain: () => '곡식 이야기',
  fear: () => '그 말',
  bond: () => '그 끈 이야기',
}
/** 손을 내밀었는데 아직은 — 고개를 돌린다 */
const NOT_YET: Readonly<Record<BaseKind, string>> = {
  'm-young': '……아직은 아니오. 조금만 더 시간을 주시오.',
  'm-gruff': '손은 거둬라. 아직 마음이 덜 풀렸다.',
  'm-sage': '그 손을 잡기엔 아직 셈이 덜 끝났소.',
  'm-elder': '내 마음은 천천히 움직이는 법이라네.',
  'm-charm': '그 손은 다음에 잡아 드리리다.',
  'w-bright': '……아직은 아니오. 조금만 더 생각해 보겠소.',
  'w-cool': '아직 그 손을 잡을 때가 아니오.',
  'w-sly': '후후, 성급하시구려. 다음에 봅시다.',
  'w-shaman': '아직 신의 허락이 내리지 않았다.',
}
/** 손을 잡았다 — 옥에서 바로 나오지는 않는다 (다음 계절 등용 장면에서 옥문이 열린다) */
export const KNEEL: Readonly<Record<BaseKind, string>> = {
  'm-young': '……졌소. 그대 손을 잡겠소. 옥문이 열리는 날 그대를 따르리다.',
  'm-gruff': '허, 끝내 내 마음을 꺾는구나. 옥문이 열리면 네 편에서 칼을 들마.',
  'm-sage': '이제 셈은 끝났소. 옥문이 열리면 내 꾀를 그대의 군사에 보태겠소.',
  'm-elder': '허허, 내가 졌네. 옥문이 열리거든 자네 편에 서겠네.',
  'm-charm': '허, 끝내 내 마음을 돌려놓는구려. 옥문이 열리면 그대 곁에 서리다.',
  'w-bright': '……알았소. 옥문이 열리면 그대들 편에서 싸우겠소!',
  'w-cool': '……그대 손을 잡겠소. 옥문이 열리는 날까지 이 마음은 바뀌지 않소.',
  'w-sly': '후후, 내가 졌구려. 옥문이 열리면 그대 곁에 있겠소.',
  'w-shaman': '신께서 허락하셨다. 옥문이 열리는 날 너희 편에 서겠노라.',
}

/** 방금 고개를 저어 놓고 손을 잡는다 — 그 거절을 짚는다 (형 10-30: 「듣기 싫다」 하고 곧바로 「끝내 내 마음을 꺾는구나」가 어색) */
export const KNEEL_AFTER_NO: Readonly<Record<BaseKind, string>> = {
  'm-young': '……방금은 아니라 했으나, 그대 말이 귀에서 떠나지 않소. 옥문이 열리면 따르리다.',
  'm-gruff': '흥, 싫다고 해 놓고 이러니 우습구나. 허나 네 말이 자꾸 걸린다. 옥문이 열리면 네 편에 서마.',
  'm-sage': '방금은 셈이 안 맞는다 했소만, 다시 셈하니 답이 바뀌었소. 옥문이 열리면 그대를 돕겠소.',
  'm-elder': '허허, 고개를 저은 지 얼마나 됐다고. 내 고집도 이만 꺾이는구먼. 옥문이 열리거든 자네 편에 서겠네.',
  'm-charm': '아니라고 해 놓고 이리 되니 낯이 뜨겁구려. 그래도 마음은 거짓말을 못 하오. 옥문이 열리면 그대 곁에 서리다.',
  'w-bright': '아까는 싫다고 했지만…… 그대 말이 자꾸 생각나오. 옥문이 열리면 그대들 편에서 싸우겠소!',
  'w-cool': '방금은 거절했소. 허나 그 말은 거두겠소. 옥문이 열리는 날 그대를 따르겠소.',
  'w-sly': '후후, 싫다 해 놓고 손을 잡으니 나도 참 알 수 없는 여인이구려. 옥문이 열리면 그대 곁에 있겠소.',
  'w-shaman': '방금 신께서 고개를 저으셨는데, 방울이 다시 운다. 옥문이 열리는 날 너희 편에 서겠노라.',
}

// ───────────────────────── 사람마다의 묶음 ─────────────────────────

/** 군주였던 이 — 지금 군주이거나 군주로 났다 (-ruler) */
const rulerish = (r: Realm, x: Hero): boolean => isRuler(r, x.id) || x.id.endsWith('-ruler')
/** 갇힌 이의 묶음 — 사람마다 것 · 없으면 군주 묶음 · 그것도 아니면 null(결 틀). 결을 박은 사람(시험 · 대사 보기)은 늘 결 틀 */
export function heldOf(r: Realm, x: Hero): WooHeld | null {
  const en = lang() === 'en'
  const kind = en ? KIND_HELD_EN[kindOf(x)] : null // 영어 화면은 결 틀 대신 성격 묶음 (틀은 조사까지 짜 넣은 한국어다 · 12-27)
  if (WOO_KIND_PIN.has(x.id)) return kind
  return (en ? WOO_TALK_EN : WOO_TALK)[x.id]?.held ?? (rulerish(r, x) ? (en ? RULER_HELD_EN : RULER_HELD) : kind)
}
/** 회유하는 이의 자기 묶음 (영어 화면이면 영어 표 · 12-07) */
const ownSpeak = (by: Hero): WooSpeak | null => (WOO_KIND_PIN.has(by.id) ? null : (lang() === 'en' ? WOO_TALK_EN : WOO_TALK)[by.id]?.speak ?? null)
/** 회유하는 이의 묶음. 자기 것이 없으면 영어 화면은 성격 묶음 · 한국어 화면은 null(결 틀) */
export const speakOf = (by: Hero): WooSpeak | null => ownSpeak(by) ?? (lang() === 'en' ? KIND_SPEAK_EN[kindOf(by)] : null)

const PAIR: Readonly<Record<string, readonly [string, string]>> = {
  은: ['은', '는'], 는: ['은', '는'], 이: ['이', '가'], 가: ['이', '가'], 을: ['을', '를'], 를: ['을', '를'],
  과: ['과', '와'], 와: ['과', '와'], 으로: ['으로', '로'], 로: ['으로', '로'],
}
/** 자리표에 넣을 값 */
export function talkVars(f: Facts): Readonly<Record<string, string>> {
  const e = f.en
  if (e !== undefined && lang() === 'en') {
    return {
      nation: e.nation, ours: e.ours, captor: e.ours, jail: e.jail ?? 'a few days', grain: e.grain,
      kin: f.kin !== null ? rn(f.kin.name) : e.tie, rel: e.rel ?? 'kin', home: f.home !== null ? rn(f.home) : e.ours, tie: e.tie, blade: e.blade,
    }
  }
  return {
    nation: f.nation, ours: f.ours, captor: f.ours, jail: f.jail ?? '며칠', grain: f.grain,
    kin: f.kin?.name ?? f.tie, rel: f.kin?.rel ?? '피붙이', home: f.home ?? f.ours, tie: f.tie, blade: f.blade,
  }
}
/** 묶음의 한 줄에 자리표를 채운다 — 자리표 바로 뒤의 조사는 받침대로 고친다 */
export function fillTalk(line: string, v: Readonly<Record<string, string>>): string {
  return line
    .replace(/\{(\w+)\}(으로|은|는|이|가|을|를|과|와|로)(?=[\s.,!?…」)]|$)/g, (m, k: string, p: string) => {
      const w = v[k]
      return w === undefined ? m : josa(w, PAIR[p]![0], PAIR[p]![1])
    })
    .replace(/\{(\w+)\}/g, (m, k: string, at: number, all: string) => {
      const w = v[k]
      if (w === undefined) return m
      // 영어: 문장 첫머리에 놓이면 큰 글자로 (「three seasons in this hole」)
      return at === 0 || /[.!?…)]\s+$/.test(all.slice(0, at)) ? w.charAt(0).toUpperCase() + w.slice(1) : w
    })
}

// ───────────────────────── 이어 붙이기 ─────────────────────────

const okOf = (re: WooReact): Ok => (re === 'big' || re === 'sway' ? 'ok' : 'no')
const gainsUpTo = (talk: readonly WooApproach[], i: number): number => talk.slice(0, i + 1).filter((a) => a === 'gain').length

/** 그 마디의 본말 갈래 — 같은 거리를 곧바로 또 쓰면 again (셋을 내리 쓰면 셋째는 다시 press · recover) */
export function modeOf(talk: readonly WooApproach[], i: number, reacts: readonly WooReact[]): Mode {
  if (i === 0) return 'open'
  const a = talk[i]!
  const pa = talk[i - 1]!
  const ok = okOf(reacts[i - 1] ?? 'hold') === 'ok'
  const twice = i >= 2 && talk[i - 2] === a
  if (a === pa && a !== 'bond' && !twice) return 'again'
  return ok ? 'press' : 'recover'
}

/**
 * 우리 장수의 한 마디 (형 10-30: 「~ 물었소?」 되묻기를 걷는다 · 앞말을 되받지 않고 바로 제 말을 한다).
 * 사람마다 묶음이 있으면 그 사람의 말 · 같은 거리를 거듭 쓰면 다음 줄. 없으면 결 틀 (fact 는 명분 · 인연이 내세운 사실 한 줄)
 */
export function pitchParts(r: Realm, by: Hero, x: Hero, talk: readonly WooApproach[], i: number, reacts: readonly WooReact[]): { body: string; fact: string } {
  const a = talk[i]!
  const f = factsOf(r, x, by, gainsUpTo(talk, i))
  const sp = speakOf(by)
  if (sp !== null) {
    const n = Math.min(2, talk.slice(0, i).filter((b) => b === a).length)
    const raw = a === 'cause' ? (n === 0 ? sp.cause[f.sit] : n === 1 ? sp.cause.again : sp.cause.third)
      : a === 'bond' ? sp.bond[f.kin !== null ? 'kin' : f.blood ? 'blood' : 'home']
        : sp[a][n]!
    return { body: fillTalk(raw, talkVars(f)), fact: '' }
  }
  const k = kindOf(by)
  const reg = SPEAK_REG[k]
  const mode = modeOf(talk, i, reacts)
  const prevOk = i > 0 && okOf(reacts[i - 1] ?? 'hold') === 'ok'
  const used = talk.slice(0, i).includes(a)
  const stage: CauseStage = i === 0 ? 'first' : !prevOk ? 'soft' : used ? 'more' : 'first'
  const c = a === 'cause' ? CAUSE[reg][f.sit][stage](f) : a === 'bond' ? BOND[reg](f) : ''
  const B = BODY[k]
  const body = a === 'bond' ? B.bond[mode === 'again' ? 'press' : mode](f, c) : B[a][mode](f, c)
  return { body, fact: c }
}

/** 갇힌 이의 반응 한 줄 — 같은 거리로 같은 쪽 반응을 이미 냈으면 「또 그 말이오」 줄 */
export function reactLineOf(r: Realm, by: Hero, x: Hero, talk: readonly WooApproach[], i: number, reacts: readonly WooReact[]): string {
  const a = talk[i]!
  const re = reacts[i]!
  const f = factsOf(r, x, by, gainsUpTo(talk, i))
  const cls = okOf(re)
  const seen = re === 'rage' ? 0 : talk.slice(0, i).filter((b, j) => b === a && reacts[j] !== 'rage' && okOf(reacts[j]!) === cls).length
  const held = heldOf(r, x)
  if (held !== null) {
    const raw = re === 'rage' ? held.rage[a === 'gain' || a === 'fear' ? 'insult' : 'slight']
      : seen > 0 ? (cls === 'ok' ? held.againHit : held.againMiss)[Math.min(1, seen - 1)]!
        : (cls === 'ok' ? held.hit : held.miss)[a]
    return fillTalk(raw, talkVars(f))
  }
  const k = kindOf(x)
  return seen > 0 ? REPEAT[k][cls === 'ok' ? 'ok' : 'hold'][Math.min(1, seen - 1)]!(NOUN[a](f)) : REACT[k][a][re](f)
}

/** 열림 — 단서 한 줄 (원한이 있으면 그것부터) */
export function wooOpenLine(r: Realm, x: Hero, by: string | null): string {
  const held = heldOf(r, x)
  const k = kindOf(x)
  const c = clueOf(r, x.id, by)
  const f = factsOf(r, x, by !== null ? (r.heroes[by] ?? null) : null)
  if (held !== null) {
    if ((x.grudge ?? 0) > 0) return fillTalk(held.grudge, talkVars(f))
    if (c === 'kin') return fillTalk(f.kin !== null ? held.kin : held.open.pride, talkVars(f))
    return fillTalk(held.open[c], talkVars(f))
  }
  if ((x.grudge ?? 0) > 0) return OPEN_GRUDGE[k]
  if (c === 'kin') return f.kin !== null ? OPEN_KIN[k](f.kin.name, `내 ${f.kin.rel}`) : OPEN[k].pride
  return OPEN[k][c]
}
/** 우리 장수가 군주에게 (군주 몸소 가면 신하들에게) */
export const wooLordLine = (by: Hero, r?: Realm): string => ownSpeak(by)?.lord ?? (r !== undefined && !WOO_KIND_PIN.has(by.id) && isRuler(r, by.id) ? (lang() === 'en' ? RULER_GOES_EN : RULER_GOES) : speakOf(by)?.lord ?? TO_LORD[kindOf(by)])
/** 우리 장수가 i 번째 마디에 할 말 (talk[i] 가 그 마디의 거리 · reacts 는 앞 마디들의 반응) */
export const wooPitchLine = (r: Realm, by: Hero, x: Hero, talk: readonly WooApproach[], i: number, reacts: readonly WooReact[]): string =>
  pitchParts(r, by, x, talk, i, reacts).body
/** 갇힌 이가 i 번째 마디에 한 대답 */
export const wooReactLine = reactLineOf
/** 손을 내밀었는데 아직은 */
export const wooNotYetLine = (r: Realm, x: Hero): string => heldOf(r, x)?.notYet ?? NOT_YET[kindOf(x)]
/** 손을 잡았다 — 마지막 마디에 고개를 저었으면(버팀 · 노여움) 그 거절을 짚는 줄 */
export function wooKneelLine(r: Realm, _by: Hero, x: Hero, _talk: readonly WooApproach[], reacts: readonly WooReact[]): string {
  const last = reacts[reacts.length - 1]
  const refused = last !== undefined && okOf(last) === 'no'
  const held = heldOf(r, x)
  if (held !== null) return held.yield[refused ? 'refused' : 'agreed']
  return (refused ? KNEEL_AFTER_NO : KNEEL)[kindOf(x)]
}

/** 본말의 첫 문장 (지문 괄호는 뺀다) — 넘어온 한 줄에 인용한다 */
const sentences = (s: string): string[] => s.replace(/\([^)]*\)\s*/g, '').trim().split(/(?<=[.!?…])\s+/).filter((y) => y !== '')
/** 인용할 한 문장 — 명분 · 인연은 내세운 사실의 첫 문장, 다른 거리는 본말에서 가장 긴 문장 (「좋소, 더 얹겠소!」 같은 잇는 말보다 알맹이) */
export function keySentence(p: { body: string; fact: string }): string {
  const pick = p.fact !== '' ? sentences(p.fact).slice(0, 1) : sentences(p.body)
  return pick.reduce((a, b) => (b.length >= a.length ? b : a), '').replace(/[.]$/, '')
}
/** 넘어왔다 — 판을 가른 말을 인용한다 (마지막으로 먹힌 마디, 없으면 마지막 마디) */
export function wooWonLine(r: Realm, by: Hero, x: Hero, talk: readonly WooApproach[], reacts: readonly WooReact[]): string {
  let i = reacts.length - 1
  for (let j = reacts.length - 1; j >= 0; j--) if (reacts[j] === 'big' || reacts[j] === 'sway') { i = j; break }
  const en = lang() === 'en'
  const tail = en ? `With these words from ${rn(by.name)}, ${rn(x.name)} kneels.` : `${josa(by.name, '의', '의')} 이 한마디에 ${josa(x.name, '이', '가')} 무릎을 꿇었다`
  if (i < 0 || talk[i] === undefined) return tail
  const key = keySentence(pitchParts(r, by, x, talk, i, reacts))
  return en ? `“${key}${/[!?…]$/.test(key) ? "" : "."}” ${tail}` : `「${key}」 ${tail}`
}
