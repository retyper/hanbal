/**
 * 새 오프닝(v5)의 장면표 — docs/realm/OPENING-STORYBOARD.md 의 콘티 표를 그대로 옮긴 데이터.
 * 시간은 초가 아니라 **박**(1박 = 60/BPM 초 · 80 BPM 이면 0.75초)이다. 표의 「초」를 0.75 로 나눈 값.
 * 재생기(opening2.ts)가 이 표만 읽는다. 그림·소리·자막 키를 바꾸려면 여기만 고친다.
 *
 * 그림 자리: public/realm/opening/v5/<이름> — 들어온 파일은 HAVE 에 이름을 적는다(없는 파일을 더듬어 404 를 내지 않게).
 * HAVE 에 없으면 fb(있는 그림)로 돈다. 낭독은 public/realm/voice/opening2/<숏 id>.ogg (숏 시작에 튼다) · 들어오면 VOICE 에.
 * 이 파일은 DOM 을 만지지 않는다(시험이 node 에서 읽는다).
 */
import type { Key } from '../../i18n/ko.ts'
import { makeRng } from '../../core/rng.ts'
import { WORLD_GEO } from '../../realm/data/regions/world-geo.ts'

// ── 음악 재료 (판 바꾸기는 이 한 덩이) ─────────────────────────────────────────────

export type MusicPart = 'pad' | 'daegeum' | 'swell' | 'choir'
/**
 * 제미나이 「음악 만들기」로 만든 재료를 잘라 구운 것 (public/realm/sfx/<이름>.ogg · 출처 CREDITS.txt · 굽기 tools/out/opening2/music/cut/bake.ts).
 * 판 바꾸기: 값을 MUSIC_FILES 의 다른 이름으로 (…_alt = 안 고른 판) · 빼려면 null (그 재료 없이 돈다 · pad 가 null 이면 코드 드론이 제 크기로 돌아온다).
 */
export const MUSIC: Readonly<Record<MusicPart, string | null>> = {
  pad: 'op2_pad', // pad-a 12~42초 고리 · 다른 판 op2_pad_alt = pad-b
  daegeum: 'op2_daegeum', // daegeum-a 31~59초 · 다른 판 op2_daegeum_alt = daegeum-b
  swell: 'op2_swell', // swell-b 0~7초 · 다른 판 op2_swell_alt = swell-a
  choir: 'op2_choir', // choir-b 1.5~9.5초 · 다른 판 op2_choir_alt = choir-a
}
/** 구운 파일마다 — mark: 박에 맞출 자리(파일 안 초 · 스웰은 정점 · 합창은 들어옴 · 나머지는 0) · dur: 길이(초) */
export const MUSIC_FILES: Readonly<Record<string, { readonly mark: number; readonly dur: number }>> = {
  op2_pad: { mark: 0, dur: 30 }, op2_pad_alt: { mark: 0, dur: 30 },
  op2_daegeum: { mark: 0, dur: 28 }, op2_daegeum_alt: { mark: 0, dur: 28 },
  op2_swell: { mark: 4.0, dur: 7 }, op2_swell_alt: { mark: 6.0, dur: 9 },
  op2_choir: { mark: 0.035, dur: 8 }, op2_choir_alt: { mark: 0.02, dur: 8 },
}
const musicFile = (p: MusicPart): string | null => (MUSIC[p] === null ? null : `${MUSIC[p]}.ogg`)

/** public/realm/opening/v5/ 에 들어온 파일 — Codex 그림·Flow 영상이 오면 이름을 여기에 적는다 */
export const HAVE: ReadonlySet<string> = new Set<string>([
  // 11-30 밤: 주 담당이 원본 크기로 검수한 그림(D:/에셋창고/opening-v5/OP-*.png)을 굽고, 겹 둘(궤 · 신인)은 원래 그림(keyart)에서 오림 · a1.jpg·arrow.png 는 주 담당이 넣음 (a1 은 영상 없음)
  'a1.jpg', 'arrow.png', 'a2.jpg', 'a3.jpg', 'a4.jpg', 'a3-last.jpg', 'a2.mp4', 'a3.mp4', 'a4.mp4', 'n1.jpg', 'n1-night.jpg', 'm4b.jpg', 'gujibong-plate.jpg', 'samseong-plate.jpg',
  'cloud-l.png', 'cloud-r.png', 'shaft.png', 'flash.png', 'casket.png', 'sinin.png',
])
/** public/realm/voice/opening2/<숏 id>.ogg 로 들어온 낭독 — 숏 하나에 파일 하나 · 그 숏 시작 박에 튼다 (11-30 주 담당이 뽑은 열아홉 · 원본은 tools/out/opening2/voice/shot) */
export const VOICE: ReadonlySet<string> = new Set<string>(['M1', 'M2a', 'M2b', 'M3', 'M4a', 'M4b', 'M4c', 'M5a', 'M5b', 'M6', '7a', '7b', '7c', '8b', '8c', '9a', '9b', '9c', '10'])
/** 새 그림이 올 자리 (public/realm 아래) */
export const V5_DIR = 'opening/v5/'

// ── 그림 · 움직임 ─────────────────────────────────────────────

/** 틀(그림 한 장을 띠에 덮어 까는 칸)의 자세 — s: 배율 · x·y: 옮김(틀 크기의 %) */
export interface Xf { readonly s?: number; readonly x?: number; readonly y?: number }
export type Ease = 'lin' | 'out' | 'in' | 'inout'
/** from → to 로 b0~b1 박 사이에 (빼면 숏 처음~끝) */
export interface Move { readonly from: Xf; readonly to: Xf; readonly b0?: number; readonly b1?: number; readonly ease?: Ease }
/** 비침 from → to 를 b0~b1 박 사이에 (빼면 숏 처음~끝) */
export interface Fade { readonly from: number; readonly to: number; readonly b0?: number; readonly b1?: number; readonly ease?: Ease }
/**
 * 그림 한 장 — v5(새 그림)가 HAVE 에 있으면 그것, 없으면 fb(있는 그림).
 * ar: 그림 가로/세로 · fx·fy: 띠에 덮을 때 맞출 자리(0~1 · object-position 과 같은 뜻) · s: 가까이 자르는 배율(그 자리를 중심으로)
 */
export interface Pic {
  readonly v5?: string
  readonly v5ar?: number
  /** 새 그림을 띠에 덮을 때의 자리·배율 (빼면 가운데 · 1배) */
  readonly v5fit?: { readonly fx?: number; readonly fy?: number; readonly s?: number }
  readonly fb?: string
  readonly ar?: number
  readonly fx?: number
  readonly fy?: number
  readonly s?: number
}
/** 겹이 어느 그림일 때만 나오나 — 'v5': 새 그림이 들어왔을 때만(구름·궤·신인 겹) · 'fb': 자리 채움 그림일 때만(그 그림에 맞춘 빛 자리) */
export type Only = 'v5' | 'fb'
export type Layer =
  /** 그림 겹 — add 면 검은 바탕 그림을 화면에 더한다(screen) · half 면 같은 그림을 하늘/땅 둘로 나눠 서로 다르게 흐른다 */
  | { readonly k: 'pic'; readonly pic: Pic; readonly move?: Move; readonly add?: boolean; readonly half?: 'sky' | 'land'; readonly a?: Fade; readonly only?: Only; readonly box?: { readonly x: number; readonly y: number; readonly w: number } }
  /** 빛 — 틀 위 (x, y) 에 반지름 r(틀 높이의 몫) · pulse 박마다 한 번 숨 쉰다 · w 는 가로/세로 몫(빛기둥은 가늘고 길게) */
  | { readonly k: 'glow'; readonly x: number; readonly y: number; readonly r: number; readonly color: string; readonly a: Fade; readonly pulse?: number; readonly w?: number; readonly only?: Only }
  /** 화면 전체 막 — 밤빛(어둠이 걷힘) */
  | { readonly k: 'shade'; readonly color: string; readonly a: Fade; readonly only?: Only }
  /** 빛 띠가 왼쪽에서 오른쪽으로 훑음 */
  | { readonly k: 'sweep'; readonly color: string; readonly b0: number; readonly b1: number }
  /** 알갱이 — 작은 빛 점 n 개 (씨앗 고정) · vy: 1초에 틀 높이의 몫만큼 오름(음수면 내림) · 자리는 x0~x1 · y0~y1 안 */
  | { readonly k: 'motes'; readonly n: number; readonly seed: number; readonly color: string; readonly px: number; readonly vy: number; readonly vx: number; readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number; readonly a?: Fade; readonly only?: Only }
  /**
   * 활시위 — 세 점(활 위 끝 → 시위 손 → 활 아래 끝)을 잇는 꺾인 선 · 점은 그림 위 0~1 (끝점은 그림 밖이어도 된다) · 바탕 틀 안이라 밀기·확대와 같이 움직인다.
   * 굵기·떨림은 params opening2.string* · 가운데(시위 손) 점이 시계에 따라 아주 조금 떤다
   */
  | { readonly k: 'string'; readonly pts: readonly [Pt, Pt, Pt]; readonly only?: Only }
  /** 메긴 화살 — from(시위 손 · 오늬) → to(촉) · opening/v5/arrow.png(가로로 누운 화살 · 촉이 오른쪽)이 HAVE 에 있으면 그 그림을 그 길이로, 없으면 곧은 선 + 깃 세모 */
  | { readonly k: 'arrow'; readonly from: Pt; readonly to: Pt; readonly only?: Only }
/** 그림 위 자리 [가로, 세로] (0~1) */
export type Pt = readonly [number, number]

export type ShotKind = 'black' | 'film' | 'plate' | 'map' | 'cards' | 'tri' | 'arrow' | 'logo'
/** 영상 구간 — from~to 초(음수면 끝에서부터) · still 이면 from 의 한 장에 멈춤 · 속도는 안 바꾼다 */
export interface Film { readonly v5?: string; readonly fb?: string; readonly from: number; readonly to?: number; readonly still?: boolean }
/** 자막 한 구절 — 이 박에 켜고 다음 구절(또는 숏 끝)에 끈다 */
export interface Phrase { readonly key: Key; readonly at: number }

// ── 소리 ─────────────────────────────────────────────

/**
 * 소리 이름 → public/realm/sfx 아래 파일 (null = 아직 없는 소리 · 조용히 건너뛴다).
 * bus: 'music' 은 낭독이 나오는 동안 -6dB 로 줄어드는 쪽(북·징·박 · 음악), 'sfx' 는 그림의 소리
 */
export const SND = {
  boom: { f: 'duel/intro_a.ogg', bus: 'sfx', what: '저음 웅 (Very low frequency impact)' },
  creak: { f: 'op2_creak.ogg', bus: 'sfx', what: '시위 삐걱 (공유마당 「활시위당길때끼익1」 · 3.8초)' },
  breath: { f: 'raid/hurt_f_1.ogg', bus: 'sfx', what: '숨 (여자 들숨 Shock Gasp Female · 0.65초 · 후보)' },
  draw: { f: 'duel/riser_h.mp3', bus: 'sfx', what: '시위 긴장 (형이 고른 riser 를 끝이 놓는 박에 닿게)' },
  clap: { f: 'ui_order_b.ogg', bus: 'music', what: '박 (나무 딱따기 · Claves)' },
  wind: { f: 'amb_winter_b.ogg', bus: 'sfx', what: '바람 (Howling Wind)' },
  drone: { f: null, bus: 'music', what: '드론 (음악 바닥 · 파일 없이 opening2.ts 가 만든다 · 박은 DRONE)' },
  murmur: { f: 'capt_lock_g4.wav', bus: 'sfx', what: '군중 (웅성 대신 멀리서 남자 20명 환호 · 3.5초 · 후보)' },
  rope: { f: 'op2_creak.ogg', bus: 'sfx', what: '줄 삐걱 (시위 삐걱과 같은 파일 · 뒤쪽부터)' },
  gong: { f: 'war_bell_c5.ogg', bus: 'music', what: '징 (징소리B)' },
  snort: { f: 'envoy_b.ogg', bus: 'sfx', what: '콧김 대신 말 울음 (짧게)' },
  water: { f: 'cmd_ford_c5.ogg', bus: 'sfx', what: '물소리 (water splash)' },
  crack: { f: 'op2_crack.ogg', bus: 'sfx', what: '알 깨짐 (나무 부서지는 소리로 대신 · 1.5초)' },
  drum: { f: 'tap_drum_g1.wav', bus: 'music', what: '큰북 (북 치다 느린속도 · 한 번)' },
  waves: { f: null, bus: 'sfx', what: '파도 (없음 · 받아 둔 소리에 바다·파도 녹음이 없다)' },
  rumble: { f: 'raid/earth_1.ogg', bus: 'sfx', what: '땅울림 (Earth Magic)' },
  roll: { f: 'cmd_drum_c1.ogg', bus: 'music', what: '북 굴림 (북 치다 빠른속도)' },
  hit: { f: 'ax_flash_g3.mp3', bus: 'music', what: '터짐 · 섬광음 (Trailer Hit)' },
  anvil: { f: 'cmd_hold_h1.mp3', bus: 'sfx', what: '쇠 (쇠판 챙)' },
  cry: { f: 'war_cry_h1.mp3', bus: 'sfx', what: '함성' },
  steps: { f: 'field_step_run_many.ogg', bus: 'sfx', what: '발소리 (많이 뜀)' },
  tick: { f: 'ui_order_b.ogg', bus: 'music', what: '8분 테 (딱따기를 작게)' },
  twang: { f: 'op2_twang.ogg', bus: 'sfx', what: '시위 놓음 「탕」 (활터 shot_longbow · 0.3초)' },
  whoosh: { f: 'arrow_volley_c3.ogg', bus: 'sfx', what: '화살 「쉭」 (Arrow Flyby)' },
  // 음악 재료 (파일은 맨 위 MUSIC 이 정한다 · null 이면 건너뜀)
  pad: { f: musicFile('pad'), bus: 'music', what: '지속음 (아쟁 드론 · 30초 고리 · 코드 드론은 dronePadMul 배로 밑에)' },
  daegeum: { f: musicFile('daegeum'), bus: 'music', what: '대금 독주 (4.5~32.5초 · 끝 1.5초 페이드)' },
  swell: { f: musicFile('swell'), bus: 'music', what: '현 스웰 (정점이 박에 · 34.5 는 정점부터 · 58.5 는 3초 오르막)' },
  choir: { f: musicFile('choir'), bus: 'music', what: '남성 합창 한 음 (들어옴이 박에 · 8초)' },
} as const satisfies Readonly<Record<string, { readonly f: string | null; readonly bus: 'music' | 'sfx'; readonly what: string }>>
export type SndId = keyof typeof SND
/**
 * 소리 하나 — at 박(절대)에 · vol 크기 · len 박만큼만 울리고 끊음(at 부터 셈) · off 초부터(파일 앞을 건너뜀 · 음수면 끝에서부터) ·
 * 음악 재료만: pre = 박(at) 앞에 미리 낼 파일 머리(초 · 빼면 머리 전부 → 파일의 mark 가 at 에 온다) · loop = 고리로 돌림(len 까지)
 */
export interface Cue { readonly at: number; readonly snd: SndId; readonly vol?: number; readonly len?: number; readonly off?: number; readonly pre?: number; readonly loop?: boolean }
export const isMusic = (id: SndId): id is MusicPart => id === 'pad' || id === 'daegeum' || id === 'swell' || id === 'choir'
/**
 * 신호 하나가 실제로 울리는 자리 (초) — file: sfx 아래 파일(null = 없음 · 건너뜀) · start: 소리 시계에 거는 시각 ·
 * off: 파일 안 시작(음수면 끝에서부터) · dur: 울리는 길이(undefined = 파일 끝까지) · mark: 박에 맞는 시각(정점·들어옴) ·
 * end: 음악 재료만 · 끝나는 시각(늦게 받은 재료는 그 사이 어디서든 제자리로 끼어든다).
 * music 을 바꿔 넣으면 그 판으로 셈한다(시험 · 오프라인 그리기).
 */
export function cueTiming(c: Cue, bs: number, music: Readonly<Record<MusicPart, string | null>> = MUSIC): { readonly file: string | null; readonly start: number; readonly off?: number; readonly dur?: number; readonly mark: number; readonly end?: number } {
  const at = c.at * bs
  if (!isMusic(c.snd)) return { file: SND[c.snd].f, start: at, mark: at, ...(c.off !== undefined ? { off: c.off } : {}), ...(c.len !== undefined ? { dur: c.len * bs } : {}) }
  const id = music[c.snd]
  if (id === null) return { file: null, start: at, mark: at }
  const m = MUSIC_FILES[id]?.mark ?? 0
  const pre = Math.max(0, Math.min(m, c.pre ?? m))
  const len = c.len !== undefined ? c.len * bs + pre : (MUSIC_FILES[id]?.dur ?? 0) - (m - pre)
  return { file: `${id}.ogg`, start: at - pre, off: m - pre, mark: at, end: at - pre + len, ...(c.len !== undefined ? { dur: len } : {}) }
}

// ── 숏 ─────────────────────────────────────────────

export interface Shot {
  readonly id: string
  /** 시작·끝 박 — 끝은 다음 숏의 시작 */
  readonly b0: number
  readonly b1: number
  readonly kind: ShotKind
  /** 바탕 그림 (plate · film 의 정지 그림 · arrow 의 바탕) */
  readonly base?: Pic
  readonly film?: Film
  readonly move?: Move
  readonly layers?: readonly Layer[]
  /** 금빛 섬광을 터뜨릴 박(절대) */
  readonly flash?: readonly number[]
  /** 1.5% 밀기를 할 박(절대) */
  readonly push?: readonly number[]
  readonly cap?: readonly Phrase[]
  readonly cues?: readonly Cue[]
  /** cards: 초상(bust-hd) · tri: 각성 장수 id */
  readonly who?: readonly string[]
  /** cards · tri: 저마다 켜지는 박(절대) */
  readonly at?: readonly number[]
  /** map: 깃발이 켜지기 시작하는 박 · 화톳불 박 · 한 색으로 바뀌는 박 (allLit: 처음부터 78 이 다 켜진 채) */
  readonly lightAt?: number
  readonly fireAt?: number
  readonly unifyAt?: number
  readonly allLit?: boolean
}

const W = '#ffe7a3' // 금빛
/**
 * Flow 영상(a2·a3·a4 · 1280×720)과 그 포스터의 자리 — 오른쪽 아래 생성기 표시(✦ 중심 (1160,600) · 약 48px)를 지우지 않고 띠 밖으로 밀어낸다:
 * 왼쪽 끝을 축으로 1.16배라 표시 왼쪽 끝(1136)이 1318 로 가서 띠 오른쪽 밖 (띠는 늘 16:9 보다 넓거나 같아 가로가 다 보이는 틀이다)
 */
const FLOW_FIT = { fx: 0, fy: 0.3, s: 1.16 } as const
const FB_N1: Pic = { v5: 'n1.jpg', fb: 'keyart/gujibong.jpg', ar: 16 / 9, fx: 0.36, fy: 0, s: 1.25 }
// a1: 여궁수 만작 정지 그림(시위·화살 없이 다시 그린 판 · 영상 없음) + 코드로 얹는 화살·시위. 구도는 그림 전체(확대 없음) · 아주 느린 밀기만
// ★ 그림을 바꾸면 고칠 곳: 아래 HAEDAL.v5fit(자리) 와 A1_* 좌표(1672×941 그림 px 기준 · a1px 가 0~1 로 바꾼다)
const HAEDAL: Pic = { v5: 'a1.jpg', v5fit: { fx: 0.5, fy: 0.4 }, fb: 'bust-hd/w-67-buyeo-haedal.jpg', ar: 1, fx: 0.52, fy: 0.24, s: 1.55 }
const a1px = (x: number, y: number): Pt => [x / 1672, y / 941]
/** 11-30 주 담당이 a1.jpg 를 보고 잰 값 — 시위 손(엄지 고리 · 시위와 오늬가 여기서 나옴) · 활 위/아래 끝(화면 밖) · 화살 오늬 → 촉(활 쥔 손을 조금 지남) */
const A1_STRING_HAND = a1px(425, 425), A1_BOW_TOP = a1px(1241, -157), A1_BOW_BOTTOM = a1px(1241, 1007) // 활 끝: 줌통에서 28cm 뒤 · 위아래 45cm 로 셈한 자리(활채가 화면을 나가는 x≈1300 과 이어진다) · 윗가닥은 눈 아래 광대를 지난다(실제 만작 옆모습이 그렇다)
const A1_NOCK = a1px(425, 428), A1_ARROW_TIP = a1px(1575, 405)
/** H2 · 9b 가 같이 쓰는 겹 — 그림 → 화살 → 시위(맨 위) · 만작으로 버티는 상태만 (놓는 동작 없음 · 9b 끝 54.0초가 곧 9c 로 컷) */
const A1_DRAWN: readonly Layer[] = [
  { k: 'arrow', from: A1_NOCK, to: A1_ARROW_TIP, only: 'v5' },
  { k: 'string', pts: [A1_BOW_TOP, A1_STRING_HAND, A1_BOW_BOTTOM], only: 'v5' },
]
const p = (key: Key, at: number): Phrase => ({ key, at })

/** 콘티 표 스물네 숏 (★ = 예고편 판에서 플레이 화면으로 갈아 끼울 숏) */
export const SHOTS: readonly Shot[] = [
  { id: 'H1', b0: 0, b1: 1, kind: 'black', cues: [{ at: 0, snd: 'boom', vol: 0.9 }, { at: 0, snd: 'creak', vol: 0.7 }] },
  // ★ 여궁수(해달) 옆얼굴 초근접 · 만작 — 정지 그림(a1.jpg) + 코드 시위·화살 · 아주 느린 숨(0.4%)만
  {
    id: 'H2', b0: 1, b1: 5, kind: 'plate', base: HAEDAL, layers: A1_DRAWN,
    move: { from: { s: 1 }, to: { s: 1.004 }, ease: 'lin' },
    cues: [{ at: 1, snd: 'breath', vol: 0.5 }, { at: 1, snd: 'draw', vol: 0.55, off: 1.9, len: 4 }],
  },
  { id: 'H3', b0: 5, b1: 6, kind: 'black' },
  // 1 아득한 옛날, 하늘이 열렸다 — 구름 두 덩이가 벌어지고 「열렸다」에 빛기둥
  {
    id: 'M1', b0: 6, b1: 11, kind: 'plate', base: { ...FB_N1, v5: 'n1-night.jpg', v5fit: { fy: 0, s: 1.2 } },
    move: { from: { s: 1.0 }, to: { s: 1.03, y: 0.6 }, ease: 'out' },
    layers: [
      { k: 'shade', color: '#060b1c', a: { from: 0.55, to: 0.42 }, only: 'fb' },
      // 구름 두 덩이(검은 바탕 · 화면에 더함)가 좌우로 벌어진다 · 구름 몸이 그림 바깥 가장자리에서 잘려 있어 안쪽으로 당기면 세로 금이 보인다 → 제자리(0)에서 바깥으로만
      { k: 'pic', pic: { v5: 'cloud-l.png' }, add: true, only: 'v5', move: { from: { x: 0 }, to: { x: -14 }, ease: 'out' } },
      { k: 'pic', pic: { v5: 'cloud-r.png' }, add: true, only: 'v5', move: { from: { x: 0 }, to: { x: 14 }, ease: 'out' } },
      // 「열렸다」(9박) — 빛기둥이 신단수(그림 가로 0.62 · 바탕 1.2배라 화면 0.64) 위로 내려온다
      { k: 'pic', pic: { v5: 'shaft.png' }, add: true, only: 'v5', a: { from: 0, to: 1, b0: 9, b1: 9.5 }, move: { from: { x: 14, y: -30 }, to: { x: 14, y: 0 }, b0: 9, b1: 10, ease: 'out' } },
      { k: 'glow', x: 0.36, y: 0.12, r: 0.5, w: 0.22, color: '#fff3c8', a: { from: 0, to: 0.9, b0: 9, b1: 9.5 }, only: 'fb' },
    ],
    cap: [p('opening2.M1', 6)],
    cues: [{ at: 6, snd: 'clap' }, { at: 6, snd: 'wind', vol: 0.45, len: 8 }, { at: 6, snd: 'boom', vol: 0.5 }, { at: 6, snd: 'daegeum', vol: 1.2 }],
  },
  // 2 하늘의 자손이 신단수 아래로 내려와 — 빛기둥 자리부터 밤 → 새벽 · 빛 띠가 훑음 · 하늘·땅 두 겹
  {
    id: 'M2a', b0: 11, b1: 15, kind: 'plate', base: { ...FB_N1, s: 1.08, fy: 0.2, v5fit: { fy: 0.3 } },
    move: { from: { x: 0 }, to: { x: -2 }, ease: 'out' },
    layers: [
      // 하늘 = 바탕 틀이 흐르고(-2%), 땅 = 같은 그림을 아래 둥근 가림으로 한 겹 더 얹어 덜 흐른다(-1%) · 그 차이가 깊이 · 이음매는 높게(사람 머리 위)
      { k: 'pic', pic: { ...FB_N1, s: 1.08, fy: 0.2, v5fit: { fy: 0.3 } }, half: 'land', move: { from: { x: 0 }, to: { x: -1 }, ease: 'out' } },
      { k: 'shade', color: '#060b1c', a: { from: 0.7, to: 0, b0: 11, b1: 14, ease: 'inout' } },
      { k: 'glow', x: 0.36, y: 0.12, r: 0.42, color: '#ffe9b8', a: { from: 0.8, to: 0.35 }, only: 'fb' },
      // 새 그림: 빛기둥이 닿았던 신단수 우듬지에서 새벽빛이 남는다
      { k: 'glow', x: 0.62, y: 0.16, r: 0.36, color: '#ffe9b8', a: { from: 0.75, to: 0.3 }, only: 'v5' },
      { k: 'sweep', color: '#fff0c8', b0: 11.5, b1: 14.5 },
    ],
    cap: [p('opening2.M2a', 11)],
    cues: [{ at: 11, snd: 'drone' }, { at: 11, snd: 'pad', vol: 1, loop: true, len: 70 }],
  },
  // 아사달에 첫 나라를 열었다 — 가까이(사람들 뒷모습) · 테두리빛 차오름
  {
    id: 'M2b', b0: 15, b1: 19, kind: 'plate', base: { v5: 'n1.jpg', v5fit: { fx: 0.5, fy: 0.97, s: 1.9 }, fb: 'keyart/gujibong.jpg', ar: 16 / 9, fx: 0.36, fy: 0.62, s: 1.6 },
    move: { from: { s: 1 }, to: { s: 1.025 }, ease: 'lin' },
    layers: [
      { k: 'glow', x: 0.4, y: 0.32, r: 0.55, color: '#ffd88a', a: { from: 0.1, to: 0.65, ease: 'in' }, only: 'fb' },
      { k: 'motes', n: 14, seed: 214, color: '#ffe2a0', px: 3, vy: 0.03, vx: 0.01, x0: 0.15, x1: 0.7, y0: 0.2, y1: 0.7, only: 'fb' },
      // 새 그림: 사람들 머리 너머(산마루 · 신단수 쪽)에서 테두리빛이 차오른다
      { k: 'glow', x: 0.52, y: 0.58, r: 0.4, w: 1.8, color: '#ffd88a', a: { from: 0.1, to: 0.6, ease: 'in' }, only: 'v5' },
      { k: 'motes', n: 14, seed: 214, color: '#ffe2a0', px: 3, vy: 0.02, vx: 0.01, x0: 0.25, x1: 0.75, y0: 0.55, y1: 0.85, only: 'v5' },
    ],
    cap: [p('opening2.M2b', 15)],
    cues: [{ at: 15, snd: 'murmur', vol: 0.35, len: 4 }],
  },
  // 3 자줏빛 줄이 드리우고, / 금빛 알 여섯이 내려왔다 — 궤가 감속하며 내려와 18.0(24박) 멈춤 · 징
  {
    id: 'M3', b0: 19, b1: 25, kind: 'plate', base: { v5: 'gujibong-plate.jpg', v5fit: { fx: 0.4, fy: 0.3 }, fb: 'event/event-golden-egg.jpg', ar: 3 / 2, fx: 0.55, fy: 0.25 },
    move: { from: { s: 1.06, y: -1.2 }, to: { s: 1.0, y: 0 }, b0: 19, b1: 24, ease: 'out' },
    layers: [
      // 궤 겹(casket.png 120×755 · 원래 구지봉 그림 자리에서 오림 · 줄은 위로 길게 이어 붙임) — 원래 자리(가로 0.335 · 세로 0.2)에 1.3배로.
      // 처음엔 궤 밑까지 틀 위로 숨었다가(제 높이의 -30%) 감속하며 내려와 24박(18.0초)에 멈춘다
      { k: 'pic', pic: { v5: 'casket.png' }, only: 'v5', box: { x: 0.2883, y: -0.751, w: 0.0933 }, move: { from: { y: -30 }, to: { y: 0 }, b0: 19, b1: 24, ease: 'out' } },
      { k: 'glow', x: 0.58, y: 0.25, r: 0.32, color: W, a: { from: 0.35, to: 0.8, b0: 19, b1: 24 }, pulse: 2, only: 'fb' },
      { k: 'glow', x: 0.335, y: 0.2, r: 0.14, color: W, a: { from: 0, to: 0.55, b0: 22, b1: 24 }, pulse: 2, only: 'v5' },
      { k: 'motes', n: 18, seed: 318, color: '#ffe6a8', px: 3, vy: -0.05, vx: 0, x0: 0.45, x1: 0.72, y0: 0.05, y1: 0.6, only: 'fb' },
      { k: 'motes', n: 16, seed: 318, color: '#ffe6a8', px: 3, vy: -0.05, vx: 0, x0: 0.24, x1: 0.44, y0: 0.05, y1: 0.45, only: 'v5' },
    ],
    cap: [p('opening2.M3', 19), p('opening2.M3.2', 22)],
    cues: [{ at: 19, snd: 'rope', vol: 0.6, off: 1.1, len: 4 }, { at: 24, snd: 'gong', vol: 0.8 }],
  },
  // 4 흰 말이 지키던 자줏빛 알에서 — 알 빛 맥동 · 안개
  {
    id: 'M4a', b0: 25, b1: 29, kind: 'plate', base: { fb: 'keyart/seorabeol.jpg', ar: 16 / 9, fx: 0.3, fy: 0.62, s: 1.35 },
    move: { from: { s: 1 }, to: { s: 1.03 }, ease: 'lin' },
    layers: [
      { k: 'glow', x: 0.39, y: 0.69, r: 0.16, color: '#e9b8ff', a: { from: 0.55, to: 0.85 }, pulse: 2 },
      { k: 'motes', n: 12, seed: 424, color: '#f4ecff', px: 6, vy: 0.01, vx: 0.02, x0: 0.05, x1: 0.6, y0: 0.55, y1: 0.85 },
    ],
    cap: [p('opening2.M4a', 25)],
    cues: [{ at: 25, snd: 'snort', vol: 0.4 }],
  },
  // 강가의 여인이 품은 큰 알에서 — 새 그림 · 물빛 반짝 (자리 채움은 강가 그림)
  {
    id: 'M4b', b0: 29, b1: 33, kind: 'plate', base: { v5: 'm4b.jpg', v5fit: { fx: 0.55, fy: 0.4 }, fb: 'keyart/jumong.jpg', ar: 16 / 9, fx: 0.25, fy: 0.55, s: 1.3 },
    move: { from: { s: 1 }, to: { s: 1.025, x: -0.5 }, ease: 'lin' },
    layers: [
      { k: 'motes', n: 22, seed: 428, color: '#fff6d8', px: 3, vy: 0, vx: 0.015, x0: 0, x1: 0.6, y0: 0.42, y1: 0.75, only: 'fb' },
      // 새 그림: 오른쪽 강물 반짝 · 품은 알의 빛이 숨 쉰다
      { k: 'motes', n: 22, seed: 428, color: '#fff6d8', px: 3, vy: 0, vx: 0.015, x0: 0.64, x1: 1, y0: 0.3, y1: 0.5, only: 'v5' },
      { k: 'glow', x: 0.58, y: 0.66, r: 0.2, color: '#ffe3a0', a: { from: 0.3, to: 0.55 }, pulse: 2, only: 'v5' },
    ],
    cap: [p('opening2.M4b', 29)],
    cues: [{ at: 29, snd: 'water', vol: 0.6 }],
  },
  // 임금들이 태어났다 — 금 감 → 26.25(35박) 금빛 섬광
  {
    id: 'M4c', b0: 33, b1: 36, kind: 'plate', base: { fb: 'event/event-egg-birth.jpg', ar: 3 / 2, fx: 0.42, fy: 0.5, s: 1.2 },
    move: { from: { s: 1 }, to: { s: 1.05 }, b0: 33, b1: 35, ease: 'in' },
    layers: [
      { k: 'glow', x: 0.45, y: 0.47, r: 0.3, color: W, a: { from: 0.25, to: 1, b0: 33, b1: 35, ease: 'in' } },
    ],
    flash: [35],
    push: [35],
    cap: [p('opening2.M4c', 33)],
    cues: [{ at: 35, snd: 'crack', vol: 0.9 }, { at: 35, snd: 'drum' }, { at: 35, snd: 'hit', vol: 0.85 }],
  },
  // 5 바다를 건너온 궤짝에서도 — 파도 물빛 · 틈새빛 (자리 채움: 삼성혈 그림 왼쪽의 바닷가 궤짝)
  {
    id: 'M5a', b0: 36, b1: 39, kind: 'plate', base: { fb: 'keyart/samseonghyeol.jpg', ar: 16 / 9, fx: 0.12, fy: 0.72, s: 1.7 },
    move: { from: { s: 1 }, to: { s: 1.03, x: 0.5 }, ease: 'lin' },
    layers: [
      { k: 'glow', x: 0.14, y: 0.6, r: 0.14, color: W, a: { from: 0.4, to: 0.75 }, pulse: 1.5 },
      { k: 'motes', n: 16, seed: 535, color: '#e8f4ff', px: 3, vy: 0, vx: -0.01, x0: 0, x1: 0.12, y0: 0.5, y1: 0.85 },
    ],
    cap: [p('opening2.M5a', 36)],
    cues: [{ at: 36, snd: 'waves' }],
  },
  // 땅을 가르고 솟은 세 신인에게서도 — 신인 겹이 솟음 · 땅빛 · 흙먼지 · 31.5(42박) 북 굴림
  {
    id: 'M5b', b0: 39, b1: 44, kind: 'plate', base: { v5: 'samseong-plate.jpg', v5fit: { fx: 0.72, fy: 0.4, s: 1.12 }, fb: 'keyart/samseonghyeol.jpg', ar: 16 / 9, fx: 0.72, fy: 0.4, s: 1.12 },
    move: { from: { s: 1.0, y: 0.6 }, to: { s: 1.04, y: 0 }, ease: 'out' },
    layers: [
      // 신인 겹(sinin.png 900×360 · 원래 삼성혈 그림의 같은 자리에서 오림 · 아래는 땅에 묻히듯 사라짐) — 제 높이의 5.2% = 틀 높이 2% 아래에서 솟는다
      { k: 'pic', pic: { v5: 'sinin.png' }, only: 'v5', box: { x: 0.4366, y: 0.1169, w: 0.5383 }, move: { from: { y: 5.2 }, to: { y: 0 }, b0: 39, b1: 43, ease: 'out' } },
      { k: 'glow', x: 0.72, y: 0.5, r: 0.38, w: 2.2, color: '#ffcf8a', a: { from: 0.15, to: 0.7, ease: 'in' } },
      { k: 'motes', n: 26, seed: 538, color: '#d9c3a0', px: 4, vy: 0.04, vx: 0.005, x0: 0.45, x1: 0.98, y0: 0.4, y1: 0.62 },
    ],
    cap: [p('opening2.M5b', 39)],
    cues: [{ at: 39, snd: 'rumble', vol: 0.7 }, { at: 41, snd: 'rumble', vol: 0.5 }, { at: 42, snd: 'roll', vol: 0.8, len: 2 }],
  },
  // 6 하늘 아래, / 일흔여덟 나라가 일어섰다 — 33.0~34.5 완전 무음 → 34.5(46박) 첫 터짐 · 깃발 52 남→북 · 37.5(50박) 화톳불 26
  {
    id: 'M6', b0: 44, b1: 52, kind: 'map', lightAt: 46, fireAt: 50, push: [46],
    cap: [p('opening2.M6', 44), p('opening2.M6.2', 46)],
    // 첫 터짐: 스웰은 정점 0.2초 앞부터(33.0~34.5 무음 문 뒤라 들리는 건 34.5 정점부터) · 합창은 들어옴이 박에
    cues: [{ at: 46, snd: 'hit' }, { at: 46, snd: 'gong', vol: 0.8 }, { at: 46, snd: 'drum' }, { at: 50, snd: 'drum', vol: 0.6 }, { at: 46, snd: 'swell', vol: 1.2, pre: 0.2 }, { at: 46, snd: 'choir', vol: 1.2 }],
  },
  // 7 쇠 두드리는 소리와 — 망치가 39.0(52박)에 닿음
  {
    id: '7a', b0: 52, b1: 54, kind: 'film', film: { fb: 'opening/film/op4-forge.mp4', from: 0, to: 1.5 }, base: { fb: 'opening/op-forge.jpg', ar: 16 / 9, fx: 0.3, fy: 0.3, s: 1.18 }, // 오른쪽 아래 생성기 표시를 틀 밖으로
    cap: [p('opening2.7a', 52)],
    cues: [{ at: 52, snd: 'anvil', vol: 0.8 }, { at: 52, snd: 'drum', vol: 0.7 }],
  },
  // 싸움의 북소리는 — 큰 북과 고수(낮은 각도) · 그림의 북 = 격자 큰북
  {
    id: '7b', b0: 54, b1: 56, kind: 'film', film: { v5: 'a2.mp4', fb: 'opening/film/op5-drums.mp4', from: 0, to: 1.5 }, base: { v5: 'a2.jpg', v5fit: FLOW_FIT, fb: 'opening/op-drums.jpg', ar: 16 / 9, fx: 0.3, fy: 0.3, s: 1.18 },
    push: [54], // 영상의 첫 내려침(영상 0.083초 · 숏 머리 = 40.5초)에 맞춘 1.5% 밀기 한 번
    cap: [p('opening2.7b', 54)],
    cues: [{ at: 54, snd: 'drum' }, { at: 55, snd: 'drum' }],
  },
  // 그칠 날이 없었다 — 역광 먼지 속 돌격 · 왼→오 (A3 · 자리 채움은 들판 싸움 그림)
  {
    id: '7c', b0: 56, b1: 59, kind: 'film', film: { v5: 'a3.mp4', from: 0, to: 2.25 }, base: { v5: 'a3.jpg', v5fit: FLOW_FIT, fb: 'film/film-win-field.jpg', ar: 16 / 9 },
    move: { from: { s: 1.02, x: -1 }, to: { s: 1.06, x: 1 }, ease: 'lin' },
    cap: [p('opening2.7c', 56)],
    cues: [{ at: 56, snd: 'cry', vol: 0.8 }, { at: 56, snd: 'steps', vol: 0.7, len: 3 }, { at: 56, snd: 'drum' }],
  },
  // ★ 8 큰 뜻을 품은 군주의 명 아래, / 영웅들이 모여들었다 — 군주 어깨 너머 · 두 손에 얹은 각궁 · 무릎 꿇은 해달 · 46.5(62박) 한 박 비움
  {
    id: '8b', b0: 59, b1: 65, kind: 'film', film: { v5: 'a4.mp4', from: 0, to: 4.5 }, base: { v5: 'a4.jpg', v5fit: { fx: 0, fy: 0.4, s: 1.14 }, fb: 'event/event-capture.jpg', ar: 3 / 2, fx: 0.5, fy: 0.45 },
    move: { from: { s: 1 }, to: { s: 1.02 }, ease: 'lin' }, // 해달 얼굴이 오른쪽 끝에 있어 다가가기는 2%만 (생성기 표시를 오른쪽 밖으로 미느라 1.14배 · 표시 왼쪽 끝 1136 → 1295)
    cap: [p('opening2.8b', 59), p('opening2.8b.2', 62)],
    cues: [{ at: 59, snd: 'drum', vol: 0.5 }],
  },
  // 9 그대의 권속들이 — 장수 초상 넷 · 0.375초(반 박)마다 꽂힘 · 꽂힐 때 1.5% 밀기 · 8분 테
  {
    id: '8c', b0: 65, b1: 67, kind: 'cards', who: ['l-L3-heo-hwangok', 'g-64-jumong', 'l-L4-bari-gongju', 'w-67-buyeo-haedal'], at: [65, 65.5, 66, 66.5], push: [65, 65.5, 66, 66.5],
    cap: [p('opening2.8c', 65)],
    cues: [{ at: 65, snd: 'tick', vol: 0.7 }, { at: 65.5, snd: 'tick', vol: 0.7 }, { at: 66, snd: 'tick', vol: 0.7 }, { at: 66.5, snd: 'tick', vol: 0.7 }, { at: 65, snd: 'drum', vol: 0.6 }],
  },
  // 깨어나 — 9:16 세 칸: 초상 → 섬광 → 각성 영상 · 50.25 / 51.0 / 51.75 (67 · 68 · 69박)
  {
    id: '9a', b0: 67, b1: 70, kind: 'tri', who: ['w-30-guya-soebi', 'l-L2-soseono', 'w-102-garak-dana'], at: [67, 68, 69],
    cap: [p('opening2.9a', 67)],
    cues: [{ at: 67, snd: 'hit', vol: 0.5, len: 1 }, { at: 68, snd: 'hit', vol: 0.55, len: 1 }, { at: 69, snd: 'hit', vol: 0.6, len: 1 }],
  },
  // 그대의 이름으로 — H2 와 같은 숏 · 54.0(72박)에 놓음 (A1 뒤 구간)
  {
    id: '9b', b0: 70, b1: 72, kind: 'plate', base: HAEDAL, layers: A1_DRAWN,
    move: { from: { s: 1.004 }, to: { s: 1.006 }, ease: 'lin' },
    cap: [p('opening2.9b', 70)],
    cues: [{ at: 70, snd: 'draw', vol: 0.7, off: -1.5 }],
  },
  // ★ 싸우리라 — 7c 마지막 프레임 + 화살 궤적 왼→오 · 궤적 끝점 = 10 의 물결 시작점
  {
    id: '9c', b0: 72, b1: 74, kind: 'arrow', base: { v5: 'a3-last.jpg', v5fit: FLOW_FIT, fb: 'film/film-win-field.jpg', ar: 16 / 9 },
    move: { from: { s: 1.06, x: 1 }, to: { s: 1.06, x: 1 } },
    cap: [p('opening2.9c', 72)],
    cues: [{ at: 72, snd: 'twang' }, { at: 72, snd: 'whoosh', vol: 0.9 }],
  },
  // ★ 10 이 고요한 아침의 나라들을, / 하나로 이끄리라 — M6 과 같은 틀 · 빛 78 · 58.5(78박) 「하나로」 화살 끝점부터 한 색으로
  {
    id: '10', b0: 74, b1: 81, kind: 'map', allLit: true, unifyAt: 78, push: [78],
    cap: [p('opening2.10', 74), p('opening2.10.2', 78)],
    // 둘째 최고조: 스웰 3초 오르막(55.5~)이 58.5 정점에 · 합창 들어옴도 58.5 · 둘 다 로고 전 무음(60.75)에서 끊음
    cues: [{ at: 74, snd: 'drum', vol: 0.6 }, { at: 78, snd: 'hit' }, { at: 78, snd: 'drum' }, { at: 78, snd: 'swell', vol: 1.2, pre: 3, len: 3 }, { at: 78, snd: 'choir', vol: 1.2, len: 3 }],
  },
  { id: 'L1', b0: 81, b1: 82, kind: 'black' },
  // 제목 로고 — 같은 금빛 섬광 → 로고 · 0.5% 밀기 · 박 + 큰북 잔향
  { id: 'L2', b0: 82, b1: 85, kind: 'logo', flash: [82], cues: [{ at: 82, snd: 'clap' }, { at: 82, snd: 'drum' }, { at: 82, snd: 'hit', vol: 0.6 }] },
]

/** 완전 무음 구간 [시작 박, 끝 박) — H3 · 터지기 전 · 「한 박 비움」 · 로고 전 */
export const SILENT: readonly (readonly [number, number])[] = [[5, 6], [44, 46], [62, 63], [81, 82]]
/** 이 박이 완전 무음 구간 안인가 */
export const silentBeat = (beat: number): boolean => SILENT.some(([a, b]) => beat >= a && beat < b)

/**
 * 드론(음악 바닥의 낮은 지속음 · 파일 없이 opening2.ts 가 WebAudio 로 만든다)의 박.
 * from(M2a 8.25초)에 켜고 · fourthAt(37.5초 · 음악 최고조 뒤)에 4도 위로 · octaveAt(58.5초 「하나로」)에 으뜸음 한 옥타브 위 겹을 더하고 ·
 * to(L1 60.75초)부터 끝까지 0. 무음 구간(SILENT)에서도 0.
 */
export const DRONE = { from: 11, fourthAt: 50, octaveAt: 78, to: 81 } as const
/** 이 박에 드론이 울리나 */
export const droneOn = (beat: number): boolean => beat >= DRONE.from && beat < DRONE.to && !silentBeat(beat)
/** 드론이 켜지고 꺼지는 박 (무음 구간 끝에서 다시 켠다) */
export function droneEdges(): Array<{ readonly at: number; readonly on: boolean }> {
  const pts = new Set<number>([DRONE.from, DRONE.to])
  for (const [a, b] of SILENT) { pts.add(a); pts.add(b) }
  const out: Array<{ at: number; on: boolean }> = []
  let prev = false
  for (const at of [...pts].sort((x, y) => x - y)) { const on = droneOn(at); if (on !== prev) out.push({ at, on }); prev = on }
  return out
}
/** 큰 타격 박 — 큰북·징·섬광음 신호와 금빛 섬광 (드론이 그 순간 잠깐 비켜 준다) */
export function hitBeats(): number[] {
  const s = new Set<number>()
  for (const sh of SHOTS) {
    for (const c of sh.cues ?? []) if (c.snd === 'drum' || c.snd === 'gong' || c.snd === 'hit') s.add(c.at)
    for (const f of sh.flash ?? []) s.add(f)
  }
  return [...s].sort((a, b) => a - b)
}
/** 같은 샘플이 되풀이되는 소리 — 칠 때마다 음량·음높이를 조금씩 흔든다 */
export const VARY: ReadonlySet<SndId> = new Set<SndId>(['drum', 'tick'])
/** 박 번호에서 나온 흔들림 — 음량 ±db · 음높이 ±cents (같은 박이면 늘 같은 값 · 다시 틀어도 같다) */
export function vary(at: number, db: number, cents: number, seed: number): { readonly db: number; readonly cents: number } {
  const r = makeRng(seed + Math.round(at * 2) * 7919)
  return { db: (r.next() * 2 - 1) * db, cents: (r.next() * 2 - 1) * cents }
}
/** 오프닝 전체 박 수 (85박 = 63.75초) */
export const TOTAL_BEATS = SHOTS[SHOTS.length - 1]!.b1

/** 박 → 초 */
export const beatSec = (bpm: number): number => 60 / bpm
/** 지금 초가 어느 숏인가 (끝을 넘으면 -1) */
export function shotAt(beat: number): number {
  for (let i = 0; i < SHOTS.length; i++) if (beat >= SHOTS[i]!.b0 && beat < SHOTS[i]!.b1) return i
  return -1
}

// ── 빛 78 ─────────────────────────────────────────────

/** 일흔여덟 = 깃발(도읍이 전하는 나라) + 화톳불(도읍이 전하지 않는 나라) */
export const LIGHTS_TOTAL = 78
/**
 * 화톳불 자리 — 도읍 깃발이 없는 나라는 자리 데이터가 없다(삼한과 북녘 판의 52국만 도읍이 있다).
 * 그래서 깃발 사이 빈 뭍에 씨앗 고정으로 흩는다: 깃발들의 둘레 가운데 latMax 위도 아래(일흔여덟은 삼한이라 남녘)에서
 * 뭍 위이고 깃발·다른 불과 gap(판 가로 몫) 이상 떨어진 자리만 받는다. 판 위 비율 [x, y] 를 n 개.
 * flags: 깃발 자리(판 위 비율) · aspect: 판의 세로/가로 (거리를 화면 비로 재려고)
 */
export function fireSpots(flags: ReadonlyArray<{ readonly x: number; readonly y: number }>, n: number, seed: number, gap: number, aspect: number, latMax: number): Array<{ x: number; y: number }> {
  const P = WORLD_GEO.proj
  const xs = flags.map((f) => f.x), ys = flags.map((f) => f.y)
  const yTop = (P.lat1 - latMax) / (P.lat1 - P.lat0)
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.max(yTop, Math.min(...ys)), y1 = Math.max(...ys)
  const rng = makeRng(seed)
  const out: Array<{ x: number; y: number }> = []
  const far = (x: number, y: number, g: number): boolean =>
    flags.every((f) => Math.hypot(f.x - x, (f.y - y) * aspect) >= g) && out.every((f) => Math.hypot(f.x - x, (f.y - y) * aspect) >= g)
  // 촘촘해서 못 놓으면 틈을 조금씩 줄여 가며 — 그래도 늘 정확히 n 개
  for (let g = gap, round = 0; out.length < n && round < 12; g *= 0.8, round++) {
    for (let tries = 0; tries < 4000 && out.length < n; tries++) {
      const x = x0 + rng.next() * (x1 - x0)
      const y = y0 + rng.next() * (y1 - y0)
      const lon = P.lon0 + x * (P.lon1 - P.lon0)
      const lat = P.lat1 - y * (P.lat1 - P.lat0)
      if (!far(x, y, g)) continue // 거리부터 (값싼 셈) · 뭍인지는 그 뒤에
      if (WORLD_GEO.onLand(lon, lat)) out.push({ x, y })
    }
  }
  return out
}
