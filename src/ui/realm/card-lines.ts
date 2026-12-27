/**
 * 사람이 나오는 사건의 자막 — 누가 나오느냐에 따라 (형 10-29: "장수들마다 성별 나이 성격 다 다른데 그에 알맞게 짜여진거 맞지?").
 *   장수 다툼 · 쫓겨 온 사람 · 소도의 도망자 · 연정 소문 — 상황이 다 달라 짜임도 다르다.
 *
 * 이야기는 배경 → 까닭 → 맞섬 → 걸린 것 → 군장에게 온 물음 순서로 여덟아홉 장 (형 10-29: "3~4줄 가지고 무슨 스토리가 생기겠냐 ·
 * 개연성이랑 문량 챙겨서"). 한 장은 두 줄 안 (형 10-27 지인: "화면에 두 줄 넘어가면 안 돼").
 * 내세우는 까닭은 그 장수가 실제로 잘하는 것에서, 깎아내리는 말은 상대가 실제로 못하는 것에서 (능력치 · 특성) — 아무 말이나 하지 않는다
 * (형 10-29: "아이들이 자길 따른다고 고을의 주인이 될 자격이 있냐? 이게 장수들이 할 말이야?").
 * 말투는 목소리 결(voice.voiceKind)로 높임을 가른다 — 젊은이·밝은·약은 여인은 '합니다', 나머지는 '하오'.
 * 이름·고을·나라를 그 자리에서 넣고 조사는 josa() 로 (josa 규칙). 글만 고르고 판에는 손대지 않는다 — 효과는 events.cardPreview.
 */
import { seasonOf, seasons } from '../../realm/calendar.ts'
import { livingKnown } from '../../realm/discovery.ts'
import { foughtTogether, freeHeroes } from '../../realm/echoes.ts'
import { wonLately } from '../../realm/events.ts'
import type { QuarrelWhy } from '../../realm/data/cards.ts'
import { isOld } from '../../realm/age.ts'
import { heroAt, tieOf } from '../../realm/heroes.ts'
import { P } from '../../tune/params.ts'
import { josa } from '../../realm/data/prose.ts'
import type { Card, Hero, Realm } from '../../realm/types.ts'
import { voiceKind, type VoiceKind } from './voice.ts'

type Stat = 'mu' | 'tong' | 'ryak' | 'chi' | 'deok'
const STATS: readonly Stat[] = ['mu', 'tong', 'ryak', 'chi', 'deok']
/** 가장 잘하는 것 · 가장 못하는 것 (같으면 앞의 것) */
const bestOf = (h: Hero): Stat => STATS.reduce((x, y) => (h[y] > h[x] ? y : x))
const worstOf = (h: Hero): Stat => STATS.reduce((x, y) => (h[y] < h[x] ? y : x))
/** 높임 — 젊은이·밝은 여인·약은 여인은 '합니다'체 */
const polite = (h: Hero): boolean => { const k: VoiceKind = voiceKind(h); return k === 'm-young' || k === 'w-bright' || k === 'w-sly' || k === 'm-knight' || k === 'w-knight' }
const iga = (h: Hero): string => josa(h.name, '이', '가')

/** 두 사람 사이 — 부부 · 부모와 자식 · 한 핏줄 (없으면 null) */
function kin(a: Hero, b: Hero): string | null {
  if (a.spouse === b.id || b.spouse === a.id) return '부부 사이인데도 둘은 한 치도 물러서지 않는다. 보는 이들이 더 민망하다.'
  const pc = (p: Hero, c: Hero): string | null =>
    c.parents?.includes(p.id) === true ? `${p.look === 'w' ? '어머니와' : '아버지와'} ${c.look === 'w' ? '딸이' : '아들이'} 맞섰다. 집안 싸움이 군중의 일이 되었다.` : null
  const line = pc(a, b) ?? pc(b, a)
  if (line !== null) return line
  if (a.parents !== undefined && b.parents !== undefined && a.parents.some((p) => b.parents!.includes(p))) {
    const pair = a.look === b.look ? (a.look === 'w' ? '자매' : '형제') : '남매'
    return `한 핏줄 ${pair}인데도 서로 눈을 흘긴다. 부모가 보았다면 무어라 했을까.`
  }
  return null
}

/** 갓 자란 자식 장수: 혼인에서 난 아이가 자라 처음 맞는 다툼 (부모와 맞선 것은 kin 이 말한다). 장수가 된 지 몇 계절 안일 때만 (비평 12-27 · 열두 해가 지나도 「갓 자란」이었다) */
function fresh(r: Realm, why: QuarrelWhy, a: Hero, b: Hero): string | null {
  const young = (h: Hero): boolean => h.parents !== undefined && h.came !== undefined && r.season - h.came <= seasons(r, P.realm.cardGrownFresh)
  if (young(a) && !young(b)) return why === 'town' ? `갓 자라 장수가 된 ${a.name}, 처음 맡을 고을을 남에게 내줄 수 없다는 얼굴이다.` : `갓 자라 장수가 된 ${a.name}, 제 몫을 빼앗길 수 없다는 얼굴이다.`
  if (young(b) && !young(a)) return `갓 자라 장수가 된 ${b.name}, 어른들 앞에서도 지지 않는다.`
  return null
}

/** 싸움터에 나가 본 이인가 (장수의 기억에서) */
const fought = (h: Hero): boolean => (h.mem ?? []).some((m) => m.k === 'battle')
/** 그 싸움에 없던 이가 내세울 만한 것: 싸움터 밖에서 거든 것 가운데 잘하는 것 (비평 12-27 · 나가지도 않은 이가 성문 빗장을 부쉈다고 했다) */
const helpOf = (h: Hero): Stat => (['ryak', 'chi', 'deok'] as const).reduce((x, y) => (h[y] > h[x] ? y : x))

// ── 장수 다툼 ─────────────────────────────────────────────

/** 지난 싸움에서 세운 공 — 그 장수가 가장 잘하는 것으로 (…것은) */
const DEED: Readonly<Record<Stat, string>> = {
  mu: '맨 앞에서 목책을 넘어 성문 빗장을 부순 것은',
  tong: '무너지던 대열을 다시 세워 버틴 것은',
  ryak: '적의 순라 길을 미리 알아내 빈틈을 짚은 것은',
  chi: '보름 치 군량을 끊기지 않게 대어 준 것은',
  deok: '마을 장정들을 달래 우리 편에 세운 것은',
}
/** 싸움에서 못한 것 — 상대가 가장 못하는 것으로 [하오, 합니다] */
const FAULT: Readonly<Record<Stat, readonly [string, string]>> = {
  mu: ['그쪽 군사는 칼끝 한 번 적에게 닿지 않았소', '그쪽 군사는 칼끝 한 번 적에게 닿지 않았습니다'],
  tong: ['그쪽 군사는 목책 앞에서 우왕좌왕하기만 했소', '그쪽 군사는 목책 앞에서 우왕좌왕하기만 했습니다'],
  ryak: ['그쪽은 꾀 없이 들이받기만 해서 우리 쪽 피만 흘리게 했소', '그쪽은 꾀 없이 들이받기만 해서 우리 쪽 피만 흘리게 했습니다'],
  chi: ['그쪽은 군량 수레를 반이나 길에 흘렸소', '그쪽은 군량 수레를 반이나 길에 흘렸습니다'],
  deok: ['장정들은 그쪽 깃발 아래로는 오지 않았소', '장정들은 그쪽 깃발 아래로는 오지 않았습니다'],
}
/** 그 싸움에 나서지도 않은 이에게 [하오, 합니다] */
const ABSENT: readonly [string, string] = ['그쪽은 그 싸움터에 서 보지도 않았소', '그쪽은 그 싸움터에 서 보지도 않으셨습니다']
/** 고을을 맡을 만한 까닭 — 다스리는 데 쓰이는 솜씨 (…사람) */
const CAN: Readonly<Record<Stat, string>> = {
  chi: '곳간과 물길을 셈할 줄 아는',
  tong: '군사를 두어 고을을 지켜 낼',
  ryak: '도적과 첩자를 가려낼 눈이 있는',
  deok: '고을 원로들과 말이 통하는',
  mu: '변방 도적 떼를 칼로 막아 낼',
}
/** 고을을 맡기면 안 되는 까닭 — 상대가 가장 못하는 것으로 [하오, 합니다] */
const UNFIT: Readonly<Record<Stat, readonly [string, string]>> = {
  chi: ['셈 한 줄 못 하는 사람에게 곳간을 맡기면 한 해 안에 바닥이 나오', '셈 한 줄 못 하는 사람에게 곳간을 맡기면 한 해 안에 바닥이 납니다'],
  tong: ['제 군사도 못 다스리는 사람이 고을 사람을 어찌 다스리겠소', '제 군사도 못 다스리는 사람이 고을 사람을 어찌 다스리겠습니까'],
  ryak: ['꾀가 없으면 첩자가 곳간을 털어 가도 모를 것이오', '꾀가 없으면 첩자가 곳간을 털어 가도 모를 겁니다'],
  deok: ['그 사람이 가면 원로들이 문을 걸어 잠글 것이오', '그 사람이 가면 원로들이 문을 걸어 잠글 겁니다'],
  mu: ['도적 한 무리만 와도 그 사람은 막지 못하오', '도적 한 무리만 와도 그 사람은 막지 못합니다'],
}
/** 술자리에서 거는 시비 — 상대가 가장 못하는 것으로 [하오, 합니다] · 겁쟁이 특성이면 그것부터 */
const TAUNT: Readonly<Record<Stat | 'coward', readonly [string, string]>> = {
  mu: ['그 활은 말로만 쏘는 거요? 지난번엔 한 발도 못 맞혔다던데.', '그 활은 말로만 쏘십니까? 지난번엔 한 발도 못 맞히셨다 들었습니다.'],
  tong: ['제 군사도 못 추스르면서 싸움 이야기는 잘도 하오.', '제 군사도 못 추스르시면서 싸움 이야기는 잘도 하십니다.'],
  ryak: ['남의 군사 피로 공을 세운 사람이 큰소리요?', '남의 군사 피로 공을 세우신 분이 큰소리를 치십니다.'],
  chi: ['곳간 셈도 못 하는 사람이 술 셈은 잘하는구려.', '곳간 셈도 못 하시면서 술 셈은 잘도 하십니다.'],
  deok: ['그쪽 깃발 아래엔 따르는 장정이 없다던데.', '그쪽 깃발 아래엔 따르는 장정이 없다 들었습니다.'],
  coward: ['싸움터에서 제일 먼저 등을 보인 사람이 누구더라.', '싸움터에서 제일 먼저 등을 보이신 분이 누구더라?'],
}
/** 싸움터에 나가 본 적 없는 이에게 거는 시비: 싸움 이야기를 꺼내지 않는다 (비평 12-27) */
const TAUNT_CALM: Readonly<Partial<Record<Stat, readonly [string, string]>>> = {
  tong: ['제 군사도 못 추스르면서 목소리만 크구려.', '제 군사도 못 추스르시면서 목소리만 크십니다.'],
  ryak: ['꾀는 없고 목청만 좋은 사람이 큰소리요?', '꾀는 없고 목청만 좋으신 분이 큰소리를 치십니다.'],
}
/** 시비를 받은 쪽이 어떻게 일어서나 (결마다) */
const RISE: Readonly<Record<VoiceKind, (n: string) => string>> = {
  'm-gruff': (n) => `${n}, 술상을 걷어차고 일어선다.`,
  'm-young': (n) => `${n}, 얼굴이 새빨개져 벌떡 일어선다.`,
  'm-sage': (n) => `${n}, 잔을 내려놓고 조용히 노려본다.`,
  'm-elder': (n) => `${n}, 상을 짚고 무겁게 일어선다.`,
  'm-charm': (n) => `${n}, 웃음을 거두고 칼자루를 쥔다.`,
  'w-bright': (n) => `${n}, 발끈해 술잔을 내던진다.`,
  'w-cool': (n) => `${n}, 말없이 활을 집어 든다.`,
  'w-sly': (n) => `${n}, 웃으며 그 술잔을 상 위에 쏟아 버린다.`,
  'w-shaman': (n) => `${n}, 방울을 흔들며 낮게 읊조린다.`,
  'm-knight': (n) => `${n}, 굳은 얼굴로 천천히 일어선다.`,
  'w-knight': (n) => `${n}, 입술을 깨물고 칼자루에 손을 얹는다.`,
  'm-veteran': (n) => `${n}, 술잔을 탁 내려놓고 눈을 가늘게 뜬다.`,
  'w-matron': (n) => `${n}, 옷매무새를 고치고 조용히 일어선다.`,
}
/** 늙은 장수(age.isOld)가 일어설 때 · 그 결이면서 정말 늙었을 때만 (형 10-30: "흰머리 나지 않은 이상 본인을 늙은이라고 하는 대사는 거의 쓰지 말아야") */
const OLD_RISE: Readonly<Partial<Record<VoiceKind, (n: string) => string>>> = {
  'm-elder': (n) => `${n}, 수염을 떨며 지팡이를 짚고 일어선다.`,
}
const riseOf = (h: Hero): string => ((isOld(h) ? OLD_RISE[voiceKind(h)] : undefined) ?? RISE[voiceKind(h)])(h.name)
/** 잔치의 때 — 계절마다 */
const FEAST_AT: Readonly<Record<'spring' | 'summer' | 'autumn' | 'winter', string>> = {
  spring: '긴 겨울을 난', summer: '모내기를 마친', autumn: '가을걷이를 마친', winter: '한 해를 보내는',
}

/** 장수의 말 한 마디 — 자막이 아니라 얼굴·이름·말로 그린다 (app.ts cardHtml · 형 10-29: "「"어쩌구" — 이름」은 명언집이지 대사가 아니다") */
const SAY = '\u0001'
const q = (h: Hero, s: string): string => `${SAY}${h.id}${SAY}${s}`
/** 자막 표(data/cards.ts)의 따옴표 줄을 그 사람의 말로 — 의형제의 맹세 · 옛 깃발을 든 이 (얼굴·이름·말로 그린다 · 형 12-26) */
export const saidBy = (h: Hero, beat: string): string => (beat.startsWith('"') && beat.endsWith('"') ? q(h, beat.slice(1, -1)) : beat)
/** 영어 자막 표의 「"말": {a}」 줄도 그 사람의 말로 — 영어 화면만 옛 꼴(명언집처럼 이름을 뒤에 단 글)로 남아 있었다 (12-27) */
export function saidByEither(beat: string, a: Hero, b: Hero): string {
  const m = /^"(.+)": \{([ab])\}$/.exec(beat)
  return m === null ? beat : q(m[2] === 'a' ? a : b, m[1]!)
}
/** 그 자막이 장수의 말이면 누구 · 무슨 말 */
export function sayOfBeat(beat: string): { hero: string; line: string } | null {
  if (!beat.startsWith(SAY)) return null
  const i = beat.indexOf(SAY, 1)
  return i < 0 ? null : { hero: beat.slice(1, i), line: beat.slice(i + 1) }
}

/**
 * 자막을 누름 한 번에 보일 묶음으로 — 이어진 짧은 해설 줄 둘은 한 묶음(글자 수 합이 join 이하), 장수의 말은 한 줄씩.
 * 두 사람이 주고받는 짧은 말 둘은 한 묶음 — 거는 말과 받는 말이 한눈에 보인다 (12-27)
 * 한 줄짜리 글 넷을 네 번 눌러야 고름이 나왔다 (비평 12-26 #24)
 */
export function beatSteps(beats: readonly string[], join: number): string[][] {
  const out: string[][] = []
  for (const b of beats) {
    const last = out[out.length - 1]
    const say = sayOfBeat(b), was = last === undefined ? null : sayOfBeat(last[0]!)
    const pair = say === null ? was === null : was !== null && was.hero !== say.hero
    const size = (was?.line ?? last?.[0] ?? '').length + (say?.line ?? b).length
    if (last !== undefined && last.length === 1 && pair && size <= join) last.push(b)
    else out.push([b])
  }
  return out
}

/** 장수 다툼의 자막 — 덩이쇠 몫 · 고을 맡기 · 술자리 시비 */
export function quarrelBeats(r: Realm, c: Card, a: Hero, b: Hero): string[] {
  const why: QuarrelWhy = c.why ?? 'spoils'
  const pa = polite(a) ? 1 : 0
  const pb = polite(b) ? 1 : 0
  const sa = bestOf(a)
  const sb = bestOf(b)
  const wa = worstOf(a)
  const wb = worstOf(b)
  const tie = kin(a, b) ?? (why === 'feast' ? null : fresh(r, why, a, b))
  const out: string[] = []
  if (why === 'spoils') {
    const inA = wonLately(r, a), inB = wonLately(r, b)
    out.push(
      '지난 싸움에서 거둬 온 덩이쇠가 창고 앞에 쌓였다.',
      '덩이쇠는 곧 창날이고 화살촉이다. 몫을 적게 받은 쪽은 오래 서운해한다.',
      `나누는 자리에서 ${iga(a)} 먼저 일어섰다.`,
      q(a, `${DEED[inA ? sa : helpOf(a)]} ${pa ? '저였습니다' : '나였소'}. 덩이쇠는 ${pa ? '제' : '내'} 군사들이 먼저 받아야 ${pa ? '합니다' : '하오'}.`),
      `${iga(b)} 곧바로 맞받았다.`,
      q(b, `${(inA ? FAULT[wa] : ABSENT)[pb]}. ${DEED[inB ? sb : helpOf(b)]} ${pb ? '저입니다' : '나요'}.`),
      q(a, `${pa ? '말씀이 지나치십니다' : '말이 지나치오'}. ${(inB ? FAULT[wb] : ABSENT)[pa]}.`),
    )
    if (tie !== null) out.push(tie)
    out.push('둘을 따르는 군사들까지 웅성대기 시작했다. 둘 다 칼자루에 손이 갔다.', '덩이쇠를 어떻게 나눌지는 군장이 정할 일이다.')
    return out
  }
  if (why === 'town') {
    const n = r.nodes[c.node ?? '']?.name ?? ''
    out.push(
      `${josa(n, '은', '는')} 아직 맡아 다스릴 장수가 없다.`,
      '세금을 걷고, 물길을 다스리고, 도적을 막을 사람이 있어야 고을이 굴러간다.',
      `${n} 원로들이 사람을 보내 누가 오느냐고 물어 왔다.`,
      `${iga(a)} 먼저 나섰다.`,
      q(a, `그 고을엔 ${CAN[sa]} 사람이 가야 ${pa ? '합니다. 제가 가겠습니다' : '하오. 내가 가겠소'}.`),
      q(b, `${UNFIT[wa][pb]}. ${CAN[sb]} 사람은 ${pb ? '저입니다' : '나요'}.`),
      q(a, `${pa ? '그 말씀 그대로 돌려 드리지요' : '그 말 그대로 돌려주겠소'}. ${UNFIT[wb][pa]}.`),
    )
    if (tie !== null) out.push(tie)
    out.push('원로들이 보낸 사람이 문밖에서 둘의 다툼을 다 듣고 있었다.', '이 일이 길어지면 고을 사람들이 우리를 우습게 볼 것이다. 누구에게 맡길지는 군장이 정해야 한다.')
    return out
  }
  // 술자리 시비 — b 가 a 의 약한 곳을 찌른다
  const at = FEAST_AT[seasonOf(r)]
  const war = fought(a) || fought(b)
  const sting = !fought(a) ? TAUNT_CALM[wa] ?? TAUNT[wa] : a.traits.includes('coward') ? TAUNT.coward : TAUNT[wa]
  out.push(
    `${at} 잔치 날 밤, 큰 집에 장수들이 모였다.`,
    war ? '술동이가 몇 번 돌자 지난 싸움 이야기가 나왔다.' : '술동이가 몇 번 돌자 목소리들이 커졌다.',
    `${iga(b)} 잔을 내려놓으며 ${a.name}에게 말을 던졌다.`,
    q(b, sting[pb]),
    '자리가 순간 조용해졌다.',
    riseOf(a),
    q(a, `${pa ? '말 다 하셨습니까' : '말 다 했소'}? ${(!war ? UNFIT[wb] : fought(b) ? FAULT[wb] : ABSENT)[pa]}.`),
    `${freeHeroes(r, a.faction).length >= 3 ? '곁의 장수들이' : '곁의 사람들이'} 둘을 뜯어말렸지만, 술잔 깨지는 소리가 밖까지 들렸다.`,
  )
  if (tie !== null) out.push(tie)
  out.push('날이 밝으면 이 일은 온 군중의 입에 오를 것이다. 군장이 누구 편을 들든 둘 사이에는 앙금이 남는다.')
  return out
}

/** 두 장수가 함께 나오는 카드 — 그림이 사내 둘 · 남녀 · 여인 둘로 나뉜다 (12-27: 의자매가 맺어지는데 그림은 사내 둘이었다) */
export const PAIR_CARDS: ReadonlySet<string> = new Set(['quarrel', 'sworn', 'rival', 'mentor', 'feudMend'])
/** 한 사람이 앞에 서거나 가르치는 그림 — 뒤집어도 누가 앞인지는 안 바뀌니, a 가 여인인 -wm 이 따로 있다 */
const LED: ReadonlySet<string> = new Set(['event-rivals', 'event-master-pupil'])

/** 그림 — 사내 둘은 기본, 남녀는 -mw(사내가 왼쪽 · a 가 여인이면 좌우를 뒤집는다), 여인 둘은 -ww */
export function pairArt(base: string, a: Hero, b: Hero): { art: string; flip: boolean } {
  if (a.look === 'g' && b.look === 'g') return { art: base, flip: false }
  if (a.look === 'w' && b.look === 'w') return { art: `${base}-ww`, flip: false }
  if (LED.has(base)) return { art: `${base}-${a.look === 'w' ? 'wm' : 'mw'}`, flip: false }
  return { art: `${base}-mw`, flip: a.look === 'w' }
}

/**
 * 한 사람이 크게 나오는 그림 — 그 사람의 성별에 맞는 판 (12-27: 여장수를 사로잡았는데 묶인 사내가, 남장수가 돌아왔는데 뛰어내리는 여인이 보였다).
 * 맨이름 그림이 어느 쪽인지는 그림마다 다르니 따로 있는 판만 적는다
 */
const HERO_ART: Readonly<Record<string, { readonly g?: string; readonly w?: string }>> = {
  'event-wanderer-arrives': { g: '-g' }, 'event-expedition-return': { g: '-g' }, 'event-court-priest': { g: '-g' },
  'event-capture': { w: '-w' }, 'event-captured-ours': { w: '-w' }, 'event-captive-persuade': { w: '-w' }, 'event-war-song': { w: '-w' },
  'event-hometown-folk': { w: '-w' }, 'event-packed-saddle': { w: '-w' }, 'event-ritual-drums': { w: '-w' }, 'event-sodo-return': { w: '-w' },
  'event-court-chancellor': { w: '-w' }, 'event-court-general': { w: '-w' },
}
export const heroArt = (base: string, h: Hero | undefined): string => base + (h === undefined ? '' : HERO_ART[base]?.[h.look] ?? '')
/** 사로잡은 장면 — 맨이름 그림에는 여인 군장이 앉아 있다. 우리 군장이 사내면 군장이 등을 돌린 판(-g) */
export const captureArt = (cap: Hero, ruler: Hero | undefined): string => cap.look === 'g' && ruler?.look === 'g' ? 'event-capture-g' : heroArt('event-capture', cap)

/** {a} 가 그림에 크게 나오는 카드 · {b} 가 나오는 카드 · 찾아온 이가 나오는 카드 */
const SOLO_A: ReadonlySet<string> = new Set(['gogak', 'homenews', 'song'])
const SOLO_B: ReadonlySet<string> = new Set(['feudPack'])
const SOLO_GUEST: ReadonlySet<string> = new Set(['exile', 'sodoThanks'])
/** 사건 카드의 그림 — 나오는 사람들의 성별에 맞춘다. flip 은 좌우를 뒤집어 a 를 왼쪽에 둘 때 */
export function cardArt(kind: string, base: string, a: Hero | undefined, b: Hero | undefined, guest?: Hero): { art: string; flip: boolean } {
  if (PAIR_CARDS.has(kind)) return a !== undefined && b !== undefined ? pairArt(base, a, b) : { art: base, flip: false }
  if (kind === 'romance') return { art: base, flip: a !== undefined && romanceFlip(a) }
  return { art: heroArt(base, SOLO_A.has(kind) ? a : SOLO_B.has(kind) ? b : SOLO_GUEST.has(kind) ? guest : undefined), flip: false }
}

// ── 쫓겨 온 사람 — 받기 전에 누구인지 · 왜 쫓겨났나 · 어떤 사람인지 ─────────

/** 왜 쫓겨났나 — 그 사람의 특성으로 (배신 기질이 맨 먼저 · 받을지 가늠하라고) */
const EXILE_WHY: Readonly<Record<string, string>> = {
  traitor: '옛 주인을 팔아넘겼다는 소문이 따라다닌다.',
  shaman: '새 군장이 무당을 내치자 방울 하나만 들고 쫓겨났다고 한다.',
  coward: '싸움터에서 달아났다가 쫓겨났다고 한다.',
  charm: '군장 집안의 미움을 사서 쫓겨났다고 한다.',
  smith: '군장이 탐낸 칼을 끝내 만들어 주지 않다가 쫓겨났다고 한다.',
  ironhand: '군장이 탐낸 칼을 끝내 만들어 주지 않다가 쫓겨났다고 한다.',
  farmer: '흉년에 곳간을 열어 백성을 먹였다가 쫓겨났다고 한다.',
  trader: '셈이 꼬여 큰 빚을 지고 쫓겨났다고 한다.',
  archer: '군장의 사냥에서 군장보다 큰 짐승을 잡았다가 미움을 샀다고 한다.',
  nighteye: '군장의 사냥에서 군장보다 큰 짐승을 잡았다가 미움을 샀다고 한다.',
  mountain: '군장의 사냥에서 군장보다 큰 짐승을 잡았다가 미움을 샀다고 한다.',
  river: '물길을 두고 군장과 다투다 쫓겨났다고 한다.',
  careful: '군장에게 바른말을 했다가 쫓겨났다고 한다.',
  hundred: '군장에게 바른말을 했다가 쫓겨났다고 한다.',
  steadfast: '군장에게 바른말을 했다가 쫓겨났다고 한다.',
  glutton: '잔치에서 취해 군장 앞에서 큰소리를 쳤다가 쫓겨났다고 한다.',
  drinker: '잔치에서 취해 군장 앞에서 큰소리를 쳤다가 쫓겨났다고 한다.',
}
/** 문 앞에 섰을 때의 모습 — 그 사람이 가장 잘하는 것이 드러난다 */
const LOOK: Readonly<Record<Stat, string>> = {
  mu: '해진 옷에 봇짐 하나였지만, 허리에 찬 칼은 손질이 잘 돼 있었다.',
  tong: '지친 몸으로도 허리가 꼿꼿했다.',
  ryak: '눈빛이 날카로워 문지기가 저도 모르게 비켜섰다.',
  chi: '봇짐 속에서 셈 막대와 씨앗 자루가 나왔다.',
  deok: '지나온 마을마다 사람들이 길을 일러 주었다고 한다.',
}
/** 군장 앞에서 하는 첫마디 (결마다) */
const EXILE_SAY: Readonly<Record<VoiceKind, string>> = {
  'm-gruff': '칼 한 자루면 밥값은 하겠소.',
  'm-young': '무엇이든 시켜만 주십시오!',
  'm-sage': '내 꾀를 쓸 곳을 찾고 있소.',
  'm-elder': '겪어 본 일이 많소. 쓸모는 있을 것이오.',
  'm-charm': '날 들이면 손해 볼 일은 없을 거요.',
  'w-bright': '받아만 주시면 목숨을 다해 섬기겠습니다!',
  'w-cool': '쓸 데가 있으면 쓰고, 없으면 가겠다.',
  'w-sly': '제가 아는 것을 다 일러 드리지요. 값만 맞으면 말입니다.',
  'w-shaman': '신령께서 이 고을로 가라 하셨소.',
  'm-knight': '받아 주신다면 이 칼을 바치겠습니다.',
  'w-knight': '쓸모를 보여 드리겠습니다. 받아 주십시오.',
  'm-veteran': '싸움터를 스무 해 굴렀소. 써 보시오.',
  'w-matron': '살림이든 싸움이든, 맡기면 해내겠소.',
}
/** 늙은 사람(age.isOld)의 첫마디 · 그 결이면서 정말 늙었을 때만 */
const OLD_EXILE_SAY: Readonly<Partial<Record<VoiceKind, string>>> = {
  'm-elder': '늙었어도 아직 쓸모는 있소.',
}

export function exileBeats(r: Realm, c: Card, g: Hero): string[] {
  const f = c.from !== undefined ? r.factions[c.from]?.name : undefined
  const from = f !== undefined ? `${f} 땅에서` : '이웃 나라에서'
  const one = g.look === 'w' ? '여인 하나가' : '사내 하나가'
  const why = g.traits.includes('traitor') ? EXILE_WHY['traitor']! : (g.traits.map((t) => EXILE_WHY[t]).find((s) => s !== undefined) ?? '군장이 바뀌자 옛 사람이라며 내쳐졌다고 한다.')
  return [
    `${from} 쫓겨난 ${one} 우리 고을 문 앞에 섰다.`,
    LOOK[bestOf(g)],
    '문지기가 데려와 군장 앞에 엎드리게 했다.',
    `이름은 ${josa(g.name, '이라', '라')} 했다. ${why}`,
    q(g, (isOld(g) ? OLD_EXILE_SAY[voiceKind(g)] : undefined) ?? EXILE_SAY[voiceKind(g)]),
    g.traits.includes('traitor') ? '받아들였다가 언젠가 등에 칼이 꽂힐지도 모른다.' : '받아 주면 먹이고 입힐 곡식이 들지만, 쓸 만한 사람 하나를 얻는다.',
    '군장의 말 한마디에 이 사람의 앞날이 걸렸다.',
  ]
}

// ── 소도의 도망자 — 어느 나라에서 무슨 죄를 짓고 왔나 (그 나라가 내놓으라 한다) ─────

const CRIME: readonly string[] = ['사람을 해치고', '곳간을 털고', '군장의 말을 훔쳐']
const CRIME_MORE: readonly string[] = ['죽은 이는 그 나라 군장의 먼 친척이라고 한다.', '털린 곳간은 그 나라 사람들이 겨울을 날 곡식이었다.', '훔친 말은 그 나라 군장이 아끼던 흰 말이었다.']

/** 그 나라가 우리 땅과 뱃길로만 닿나: 밖으로 나가는 길이 모두 바다 (왜인 섬 사신이 말을 달려왔다 · 비평 12-27) */
function overSea(r: Realm, f: string): boolean {
  const out = Object.values(r.edges).filter((e) => (r.nodes[e.a]?.owner === f) !== (r.nodes[e.b]?.owner === f))
  return out.length > 0 && out.every((e) => e.kind === 'sea')
}
/** 내놓으라는 나라 말고도 우리를 지켜볼 나라가 있나 */
export const fugitiveSeen = (r: Realm, c: Card): boolean => r.player !== undefined && livingKnown(r, r.player).some((x) => x !== c.from)

export function fugitiveBeats(r: Realm, c: Card): string[] | null {
  const f = c.from !== undefined ? r.factions[c.from]?.name : undefined
  if (f === undefined) return null
  const i = c.season % CRIME.length
  return [
    `${f} 땅에서 ${CRIME[i]!} 달아난 자가 우리 쪽 소도로 숨어들었다.`,
    '소도는 큰 나무에 방울과 북을 단 신성한 숲이다. 그 안에 든 사람은 누구도 잡아가지 못한다.',
    CRIME_MORE[i]!,
    `${f} 사신이 ${overSea(r, c.from!) ? '배를 타고' : '말을 달려'} 와 그자를 내놓으라 한다.`,
    '"넘겨주지 않으면 이 일을 잊지 않겠소.": 사신',
    '소도를 지키는 천군은 고개를 저었다. "신성한 땅에서 사람을 끌어내면 하늘이 노합니다."',
    ...(fugitiveSeen(r, c) ? ['이웃 나라들도 우리가 어찌하는지 지켜보고 있다.'] : []),
  ]
}

// ── 연정 소문 — 혼인 안 한 남녀 장수 둘 ──────────────────────

/** 어디서 눈에 띄었나 — 계절마다 */
const LOVE_AT: Readonly<Record<'spring' | 'summer' | 'autumn' | 'winter', string>> = {
  spring: '강가 버드나무 아래', summer: '밤 냇가', autumn: '달 밝은 타작마당', winter: '화톳불 곁',
}
/** 소문을 들은 장수의 말 (결마다) */
// 말은 사극체 · 오늘 말투("에이 아니야")는 쓰지 않는다 (형 11-11: 대사가 별로고 시대가 안 맞는다)
const LOVE_SAY: Readonly<Record<VoiceKind, string>> = {
  'm-gruff': '그런 일 없소! 어느 입에서 나온 소리요!',
  'm-young': '소문이 벌써 군장의 귀에까지 닿았습니까…',
  'm-sage': '사람의 입은 성문으로도 막지 못하는 법이지요.',
  'm-elder': '허허, 바람이 그리 불었나 보오.',
  'm-charm': '소문이 참이라 한들, 군장께서 말리시겠소?',
  'w-bright': '그런 것 아니옵니다! …아주 조금은, 맞을지도요.',
  'w-cool': '부질없는 소리. …어째 귀가 뜨거운지.',
  'w-sly': '소문이란 본디 반은 참말이라 하지요.',
  'w-shaman': '신령께서 이미 실을 매어 두셨나 봅니다.',
  'm-knight': '…그런 말씀은 거두어 주십시오.',
  'w-knight': '터무니없는 말입니다. …정말 그리 보였습니까?',
  'm-veteran': '창칼만 알던 몸에 그런 소문이라니, 허허.',
  'w-matron': '남세스럽게 무슨 소문이오. …싫지는 않소만.',
}
/** 늙은 장수(age.isOld)가 소문을 들었을 때 · 그 결이면서 정말 늙었을 때만 */
const OLD_LOVE_SAY: Readonly<Partial<Record<VoiceKind, string>>> = {
  'm-elder': '늘그막에 이런 일이 생길 줄은 몰랐소.',
  'm-veteran': '이 나이에 그런 소문이라니, 허허.',
  'w-matron': '다 늙어 무슨 소문이오. …싫지는 않소만.',
}
const loveSayOf = (h: Hero): string => (isOld(h) ? OLD_LOVE_SAY[voiceKind(h)] : undefined) ?? LOVE_SAY[voiceKind(h)]

/** 둘이 어떻게 가까워졌나 — 쌓인 정(tieOf)에 따라 · 소문은 tieCrush 를 넘은 둘에게만 난다 (events.ts) */
export function romanceBeats(r: Realm, _c: Card, a: Hero, b: Hero): string[] {
  const ka = voiceKind(a)
  const kb = voiceKind(b)
  // 같은 결이면 둘째는 다른 말로 — 같은 말을 두 번 하지 않게
  const sb = kb === ka ? '…부디 모르는 척해 주십시오.' : loveSayOf(b)
  const at = heroAt(r, a.id)
  const place = at !== null && at === heroAt(r, b.id) ? r.nodes[at]?.name : undefined
  const tie = tieOf(r, a.id, b.id)
  const deep = tie >= P.realm.tieLove
  const names = `${josa(a.name, '과', '와')} ${b.name}`
  const war = foughtTogether(r, a.id, b.id) // 함께 싸운 적이 없는 둘에게 죽을 고비를 말하지 않는다 (비평 12-27)
  return [
    place !== undefined ? `${names}, 둘은 ${place}에서 여러 계절을 함께 났다.` : war ? `${names}, 둘은 같은 깃발 아래 싸움터를 함께 누볐다.` : `${names}, 둘은 여러 계절을 함께 났다.`,
    deep ? '진영에서 서로를 가장 믿는 사이라는 것은 모두가 안다.' : war ? '죽을 고비를 같이 넘기며 말수가 늘었다.' : '한솥밥을 먹으며 서로 말수가 늘었다.',
    `그런데 요즘 ${LOVE_AT[seasonOf(r)]}에서 둘이 함께 있는 것을 본 이가 여럿이다.`,
    '소문은 금세 진영에 퍼졌다.',
    q(a, loveSayOf(a)),
    q(b, sb),
    '혼례를 올리면 잔치에 곡식이 들지만, 둘 사이에서 난 아이는 언젠가 장수로 자랄 것이다.',
    '한편 군기가 흐트러진다며 못마땅해하는 이들도 있다.',
    '둘은 군장의 뜻을 기다린다.',
  ]
}

/** 연정 소문 그림 — 사내가 왼쪽 · 먼저 나오는 이(a)가 여인이면 뒤집는다 */
export const romanceFlip = (a: Hero): boolean => a.look === 'w'
