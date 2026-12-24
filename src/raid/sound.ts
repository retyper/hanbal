import { FAN_GUST, FAN_SWISH } from '../fan-effects.ts'
import { slingTurnAt } from './signature-moves.ts'
/**
 * 열전 소리 (형 11-15: 「피격 시 신음·기합 소리도 필요」). 판 상태를 읽기만 한다 — 프레임마다 지난 값과 견주어 바뀐 것만 낸다.
 * 형 11-15 밤 지적 뒤 다시 지음:
 *  - 곧바로 난다: 파일은 화면이 열릴 때 미리 받고, 첫 손길에 한꺼번에 풀어 둔다. 앞의 빈 소리는 풀 때 재서 건너뛴다.
 *  - 겹쳐 난다: 한 프레임에 여럿이 쓰러지면 그 수만큼(많아야 hitVoices) 한꺼번에, 높낮이만 조금씩 달리. 줄 세워 차례로 내지 않는다.
 *  - 무기마다 다르다: 활은 시위 놓는 소리, 칼·창·도끼는 휘두르는 소리(창은 높게, 도끼는 낮게).
 * 목소리(기합·신음·포효)는 형이 고른 것 (11-15 밤 · raid-sounds.html 판정 + 형이 받아 준 Pixabay 소리). 여자 비기 외침도 고른 여자 기합.
 * 능력 소리(불·바람·번개·땅)는 새로 생긴 투사체·이펙트를 세어 낸다. 원본: assets_src/realm/sfx-in/raid/pixabay
 * 돌팔매 묶음(11-16): 놓는 소리 · 돌 떨어지는 소리 · 비기·바위 때 팔매 돌리는 바람 소리 — 후보 셋 중 1번 (sfx/cand/sling_* · tools/out/sling-sound-candidates.json · 형이 고르면 SLING 만 바꾼다)
 * 적이 맞는 「둑」·기세 알 줍는 「뽁」(11-19 형: 다이센카 · 버블 소리)은 파일 없이 WebAudio 로 합성 — 피해 숫자(fx hit·death)와 사라진 알을 세어 한 프레임 한 묶음, 소리 수 한도(maxVoices) 안에서.
 * 기술 계단(11-19 형: 「기술 쓸 때 사운드·햅틱 · 크리티컬은 핑 · 초반 사운드 너무 심하면 안 됨 · 진각성은 더 임팩트」): 비기 < 각성 비기 < 진각성 비기 · 크리티컬 「핑」 — HAEBI_FEEL_TIERS · 진동은 frame 이 돌려주는 사건으로 화면이 낸다.
 * 소리 끔·크기는 본편 설정(hanbal.realm.mute · hanbal.realm.volume.*)을 따른다. 출처: public/realm/sfx/CREDITS.txt · public/sfx/CREDITS.txt
 */
import { HAEBI_SOUND as V, HAEBI_IMPACT as IMPACT, HAEBI_FEEL_TIERS as F, HAEBI_ULT as U, HAEBI_AWAKEN_ULT as AC, HAEBI_JACKPOT as JP, HAEBI_KO as KO, HAEBI_BOSS_VOICE as BV, HAEBI_BOSS_BEAST as BB, type FeelTier , MARKET_KEEP as MK } from '../tune/params.ts'
import { SPEAR_WHIP_START } from './skill-motion.ts'
import { collectedOrbs, type HaebiRun, type Kit } from './haebi.ts'
import { slamWatcher } from './slam-watch.ts'
import { bossBeatWatcher } from './boss-beat.ts'
import { criticalFinishEvent } from './critical-finish.ts'
import { NO_GROAN, newVoiceMemory, voiceCalls, type VoiceBoss, beastKind } from './boss-voice.ts'

/** 한 프레임에 일어난 손맛 사건 — 화면이 진동에 쓴다 (판은 읽기만) · cast 비기를 누름 · skill 비기가 터짐 · crit 크리티컬이 났음 */
export interface FeelEvents { cast: FeelTier | null; skill: FeelTier | null; crit: boolean }
const NONE: FeelEvents = { cast: null, skill: null, crit: false }
/** 기술 계단 크기 — 한 번 쓸 때 나는 합성·파일 소리 크기의 합 (기합 목소리는 계단마다 같아 뺀다 · 시험·들어 보기) */
export const tierLoud = (tier: FeelTier) => { const t = F.tiers[tier]; return t.cast + t.rise + t.hit + t.boom + t.tail + t.thunder }
const RANK: Record<FeelTier, number> = { skill: 0, awake: 1, true: 2 }

const BASE: string = import.meta.env?.BASE_URL ?? '/'
const R = 'realm/sfx/', X = R + 'raid/', G = R + 'cand/raid/raid_'
/** 돌팔매 소리 — 후보 번호만 바꾸면 된다 (sfx/cand/sling_<자리>_<번호>.ogg · CC0 · 출처 CREDITS.txt) */
const SLING = { whirl: R + 'cand/sling_whirl_1.ogg', release: R + 'cand/sling_release_1.ogg', impact: R + 'cand/sling_impact_1.ogg' } as const
/** 주 무기 소리 — [파일들, 빠르기(=높낮이)] */
const WEAPON: Record<Kit, readonly [readonly string[], number]> = {
  bow: [['sfx/shot_longbow.ogg', 'sfx/shot_loose.ogg', 'sfx/shot_flecha.ogg'], 1],
  sword: [[X + 'swing_1.ogg', X + 'swing_3.ogg', X + 'swing_4.ogg'], 1.1],
  spear: [[X + 'swing_3.ogg', X + 'swing_4.ogg'], 1.3],
  axe: [[X + 'swing_1.ogg', X + 'swing_2.ogg'], .85],
  dagger: [[X + 'swing_3.ogg', X + 'swing_4.ogg'], 1.6],
  magic: [[R + 'tap_bell_g1.wav', R + 'tap_bell_g2.wav', R + 'tap_bell_g3.wav'], 1],
  sling: [[SLING.release], 1],
  // 채찍 소리 후보는 형이 고른다 (카드 W8) — 그때까지는 칼 휘두름을 높게 빌린다
  whip: [[X + 'swing_3.ogg', X + 'swing_4.ogg'], 1.4],
}
const FILES = {
  hit: [R + 'duel/rushHit_h1.mp3', R + 'duel/rushHit_h2.mp3', R + 'duel/rushHit_h3.mp3'],
  hurt: [R + 'duel/hurt_h.mp3'],
  arrows: [R + 'arrow_volley_c3.ogg'],
  level: [X + 'level.ogg'], pick: [R + 'ui_order_b.ogg'],
  /** 판 밖 상점에서 살 때 (11-23 형 「상점 구매할 때도 제대로 사는 기분」) — 동전 쏟는 소리 · 칸에 박히는 「짤랑」 */
  coins: [R + 'coins_a.ogg', R + 'coins_b.ogg', R + 'coins_c.ogg'], coinTap: [R + 'tap_coin_g1.wav', R + 'tap_coin_g2.wav', R + 'tap_coin_g3.wav'],
  elite: [R + 'war_cry_h1.mp3'], win: [X + 'victory-cue.ogg'], lose: [X + 'defeat.ogg'],
  fire: [X + 'fire_1.ogg', X + 'fire_2.ogg', X + 'fire_3.ogg'], wind: [X + 'wind_1.ogg', X + 'wind_2.ogg', X + 'wind_3.ogg'],
  bolt: [X + 'bolt_1.ogg', X + 'bolt_2.ogg'], light: [X + 'light_1.ogg', X + 'light_2.ogg'], earth: [X + 'earth_1.ogg', X + 'earth_2.ogg'], skillHit: [X + 'skill_hit.ogg'],
  hitN: [X + 'hit_n1.ogg', X + 'hit_n2.ogg'], hitC: [X + 'hit_c1.ogg', X + 'hit_c2.ogg', X + 'hit_c3.ogg'],
  down: [X + 'down_1.ogg', X + 'down_2.ogg', X + 'down_3.ogg'], fall: [X + 'fall_1.ogg'], popClip: [X + 'pop_1.ogg'],
  crack: [X+'whip-crack.wav'], slingBreak: [X+'sling-break.wav'],
  whirl: [SLING.whirl], stone: [SLING.impact],
  /** 불의 무녀 장군의 방울 (포효 대신) — 방울 묶음과 같은 소리 */
  bell: [R + 'tap_bell_g1.wav', R + 'tap_bell_g2.wav', R + 'tap_bell_g3.wav'],
  /**
   * 보물 상자 연출 (60-JACKPOT · raid/chest-show.ts) — 단계마다 곡 자리 하나: chest1 · chest3 · chest5 · chest8 · 대박이 멎는 순간 chestFreeze.
   * ★ 지금은 있는 소리를 빌린 임시 값이다 (소리는 형이 고른다). 고른 파일이 오면 이 다섯 줄의 파일만 바꾼다. chestDrum = 들썩임·룬이 박힐 때의 북
   */
  // 11-22 Claude(형 「알아서 결정해 봐」): 단계가 오를수록 북이 커지고, 대박이 멎는 순간 징 (war_bell_c5 공유마당 「징소리B」 CC BY · 출처 CREDITS) — 형 귀에 별로면 이 줄만 바꾼다
  chest1: [R + 'war_drum_c4.ogg'], chest3: [R + 'war_drums_c.ogg'], chest5: [R + 'war_drums_a.ogg'], chest8: [R + 'war_drums_b.ogg'], chestFreeze: [R + 'war_bell_c5.ogg'],
  chestDrum: [R + 'tap_drum_g1.wav'],
} as const
const CHEST_JINGLE = ['chest1', 'chest3', 'chest5', 'chest8'] as const
/** 목소리 — 자리마다 돌려 쓰는 묶음. 기합은 비기 때만 (평타엔 목소리 없음) */
const VOICE = {
  hurt_m: [G + 'hurt_m_g2.ogg'], hurt_f: [G + 'hurt_f_g1.ogg', X + 'hurt_f_1.ogg', X + 'hurt_f_2.ogg',
    // 11-24 형: 「(구미호 후보의) 맞는 소리는 한 음원에 2번 있는 건 잘라 쓰면서 다른 여자 장수 피격 소리로」 — tools/boss-voice-pick.py 가 덩어리마다 자른 것(b6 은 숨소리뿐이라 뺌)
    ...[1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13].map(n => `${X}hurt_f_b${n}.ogg`)],
  skill_m: [G + 'skill_m_g2.ogg'], skill_f: [X + 'kiai_f_2.ogg'],   // 형 11-16: 여자 비명 후보는 쓸데없음 · 고른 여자 기합으로
  die: [G + 'die_m_g3.ogg'], roar: [G + 'boss_roar_g1.ogg'],
  /**
   * 여자 보스 목소리 (11-24 형 「여자 보스 웃음소리랑 피격소리」) — 파일은 다른 작업자가 뽑는 중이라 아직 없다.
   * 켜는 법: 파일을 public/realm/sfx/raid/ 에 넣고 params.ts HAEBI_BOSS_VOICE.on 을 true 로. 꺼져 있으면 파일을 부르지 않고(404 없음) 소리도 없다.
   */
  boss_f_laugh: [1, 2, 3, 4, 5, 6].map(n => `${X}boss_f_laugh_${n}.ogg`),   // 1~3 루미 · 4~6 레다 (11-24 형 「어떤 건 루미 어떤 건 레다」)
  boss_f_hurt: [] as string[],   // 11-24 형 「여자 보스는 맞을 때마다 신음할 필요가 없어」 — 파일을 두지 않는다(who 의 hurt 도 꺼 둠)
  boss_f_scream: [X + 'boss_f_scream_1.ogg', X + 'boss_f_scream_2.ogg'],   // 레다 (11-24 형 「꼬리만 레다로」)
  /** 장터 상인 (형 12-15) — 안 산 손님이 건드리면 「흡!」 · 산 뒤엔 좋아하는 소리. 파일이 없으면 빈 묶음이라 소리도 404 도 없다 */
  keep_hup: [1, 2, 3].map(n => `${X}keep_hup_${n}.ogg`),   // 레다 「흡!」 셋 (AI 스튜디오 TTS · 형 12-15 고름)
  keep_like: [1, 2, 3].map(n => `${X}keep_like_${n}.ogg`),   // 대사 없는 소리만 (형 12-15 고름): 레다 a · 루미 a · 레다 c 앞 웃음(대사 「좋아라」 앞 1.35초)
} as const
type Voice = keyof typeof VOICE
const BOSS_F: ReadonlySet<Voice> = new Set(['boss_f_laugh', 'boss_f_hurt', 'boss_f_scream'])
/** 짐승·괴물 보스의 고유 소리 파일 (HAEBI_BOSS_BEAST.who 에 켜진 칸만) — boss_<종류>_<칸>.ogg */
const beastFile = (kind: string | null, slot: 'roar' | 'attack' | 'hurt') => kind && BB.who[kind]?.[slot] ? `${X}boss_${kind}_${slot}.ogg` : null
const BEAST_FILES = Object.keys(BB.who).flatMap(k => (['roar', 'attack', 'hurt'] as const).map(sl => beastFile(k, sl))).filter((f): f is string => f !== null)
/** 그 자리의 파일 묶음 — 여자 보스 자리는 params 가 꺼 두면 비어 있다 */
const voiceFiles = (slot: Voice): readonly string[] => BOSS_F.has(slot) && !BV.on ? [] : VOICE[slot]
/** 열전 전투 음악 — 형이 고른 곡 (11-15) */
const BGM = R + 'bgm_raid_d1.ogg'
/**
 * 스테이지마다 곡 · 거대 두목이 나오면 두목 곡 (형 11-22 「보스 등장 시에는 보스 음악도 틀어 줘야」).
 * 제미나이 「음악 만들기」 후보를 형이 고르면 여기 파일 이름만 바꾼다 — 고르기 전에는 모두 지금 곡(BGM)이라 소리가 그대로다.
 * 스테이지 곡으로 돌아오면 멈춘 자리부터 이어 튼다 (곡마다 오디오 하나).
 */
// 11-23 형 「니가 다 만들고」: 제미나이 「음악 만들기」 곡을 -18 LUFS ogg 로 구워 넣음 (원본 assets_src/realm/sfx-in/gemini · 목책 11-23 Palisade Breach)
const STAGE_BGM: Partial<Record<HaebiRun['stage'], string>> = { forest: R + 'bgm_raid_forest.ogg', ford: R + 'bgm_raid_ford.ogg', snow: R + 'bgm_raid_snow.ogg', fortress: R + 'bgm_raid_fortress.ogg', palisade: R + 'bgm_raid_palisade.ogg' }
const BOSS_BGM: string | null = R + 'bgm_raid_boss.ogg'
/** 장터 음악 (형 12-24 「장터상인은 배경음이 전혀 없던데」) — 전용 곡이 오기 전까지 가야금 민요(꼭두각시 · 국립국악원 · 출처 CREDITS). 형이 고른 곡이 오면 이 줄만 바꾼다 */
const MARKET_BGM = R + 'bgm_market.ogg'
const trackFor = (s: HaebiRun) => (BOSS_BGM !== null && s.enemies.some(e => e.kind === 'boss' && e.hp > 0)) ? BOSS_BGM : STAGE_BGM[s.stage] ?? BGM

const stored = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
const muted = () => stored('hanbal.realm.mute') === '1' || new URLSearchParams(location.search).has('silent')
const volume = (channel: 'bgm' | 'sfx' | 'voice') => { const n = Number(stored('hanbal.realm.volume.' + channel) ?? 1); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1 }
type Clip = { buf: AudioBuffer; from: number }
/** 「둑」 모양 — 한 묶음 맞은 수 · 그 묶음 피해 합 · 흔들기(-1~1) → 길이(초) · 높이(Hz) · 크기 몫(0~). 피해가 클수록 조금 낮고 크게 */
export function thudShape(count: number, damage: number, wobble = 0) {
  const big = damage > 0 ? damage / (damage + V.thudRef) : 0, stack = 1 + Math.min(Math.max(0, count - 1), V.thudStackMax) * V.thudStack
  return { s: (V.thudMs[0] + (V.thudMs[1] - V.thudMs[0]) * big) / 1000, hz: (V.thudHz[0] + (V.thudHz[1] - V.thudHz[0]) * big) * (1 + wobble * V.thudJitter), vol: V.thud * stack * (.8 + .4 * big) }
}
/** 「뽁」 높이 — 연달아 먹은 칸(0~popSteps) */
export const popHz = (step: number) => V.popHz * V.popStep ** Math.min(V.popSteps, Math.max(0, step))

/**
 * trueWake: 이 장수가 진각성했나 (DLC · 화면이 판 밖 기록을 읽어 넘김) — 맞으면 판 안 각성 중 「진」 비기가 진각성 계단으로 난다
 * 기술 계단(HAEBI_FEEL_TIERS): 누름엔 기합 + 「탁」 · 터짐엔 skill_hit + 낮은 울림(각성부터) + 높은 종 꼬리(진각성) · 크리티컬은 맑은 「핑」(한 프레임 한 번 · crit.gap 틈)
 */
export function raidSound(female: boolean, kit: Kit, trueWake: () => boolean = () => false, fan = false) {
  const [weaponFiles, weaponRate] = fan ? [[FAN_SWISH], 1.15] : WEAPON[kit]
  const ouch: Voice = female ? 'hurt_f' : 'hurt_m', shout: Voice = female ? 'skill_f' : 'skill_m'
  const mine = [...new Set([...weaponFiles, ...Object.values(FILES).flat(), ...[ouch, shout, 'die' as const, 'roar' as const, 'keep_hup' as const, 'keep_like' as const].flatMap(k => voiceFiles(k)), ...[...BOSS_F].flatMap(k => voiceFiles(k)), ...BEAST_FILES])]
  // 화면이 열리자마자 받아 둔다 (풀기는 손길 뒤 — 브라우저 규칙)
  const raw = new Map(mine.map(f => [f, fetch(BASE + f).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)] as const))
  const clips = new Map<string, Clip>(), last = new Map<string, number>()
  let ctx: AudioContext | null = null, music: HTMLAudioElement | null = null, n = 0, voices = 0, hitAt = -9
  const tracks = new Map<string, HTMLAudioElement>()
  /** 그 곡의 오디오 (처음이면 만든다 · 돌아오면 멈춘 자리부터) */
  const track = (path: string) => { let a = tracks.get(path); if (!a) { a = new Audio(BASE + path); a.loop = true; a.preload = 'auto'; tracks.set(path, a) } return a }
  /** 합성 소리 — 노이즈 한 조각(풀 때 한 번) · 「둑」 모아 둔 수·피해 · 「뽁」 연달음 */
  let noise: AudioBuffer | null = null, thudAt = -9, thudN = 0, thudD = 0, popAt = -9, popN = 0, championAt = -9
  /** 기술 소리 묶음 — 울림·종·skill_hit 이 겹쳐도 찢어지지 않게 한 번 눌러 준다 (없는 브라우저는 바로 내보냄) · 크리티컬 「핑」 마지막 때 · 다 풀렸나 */
  let bus: AudioNode | null = null, critAt = -9, ready: Promise<void> = Promise.resolve()
  /** 보물 상자 연출 동안 — 배경음을 멈추고, 그사이 뜬 레벨업 카드의 소리는 연출이 끝난 뒤에 낸다 */
  let chestHeld = false
  /** 풀면서 앞의 빈 소리를 잰다 (mp3 는 앞에 0.03~0.06초가 비어 있다) */
  async function decode(c: AudioContext, file: string) {
    const bytes = await raw.get(file); if (!bytes) return
    try {
      const buf = await c.decodeAudioData(bytes.slice(0)), d = buf.getChannelData(0)
      let i = 0; while (i < d.length && Math.abs(d[i]!) < V.silence) i++
      clips.set(file, { buf, from: Math.min(i / buf.sampleRate, Math.max(0, buf.duration - .05)) })
    } catch { /* 못 푸는 파일은 조용히 */ }
  }
  let heroVoiceFile: string | null = null, voiceRevision = 0
  let pendingHeroVoice: { cast: NonNullable<HaebiRun['cast']>; file: string } | null = null
  /** An optional authored hero line. Preparation never plays or mutates the run. */
  async function setAwakeningVoice(url: string | null): Promise<boolean> {
    const rev = ++voiceRevision; heroVoiceFile = null; pendingHeroVoice = null
    if (!url) return false
    if (!raw.has(url)) raw.set(url, fetch(url).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null))
    if (!await raw.get(url) || rev !== voiceRevision) return false
    if (ctx && !clips.has(url)) await decode(ctx, url)
    if (rev !== voiceRevision || ctx && !clips.has(url)) return false
    heroVoiceFile = url; return true
  }
  /** 곧바로 낸다 (at 초가 있으면 소리 시계로 그만큼 뒤에). gap 은 같은 자리 소리가 한 프레임 안에서 수십 번 겹쳐 터지지 않게 하는 아주 짧은 틈 */
  function play(slot: string, file: string, vol: number, gap = 0, rate = 1, cap = 0, dest: AudioNode | null = null, at = 0) {
    if (!ctx || muted() || document.hidden || cap && voices >= cap) return
    const clip = clips.get(file); if (!clip) return
    const now = ctx.currentTime; if (gap && now - (last.get(slot) ?? -9) < gap) return
    last.set(slot, now)
    const src = ctx.createBufferSource(), gain = ctx.createGain()
    gain.gain.value = vol; src.buffer = clip.buf; src.playbackRate.value = rate
    src.connect(gain).connect(dest ?? ctx.destination); voices++; src.onended = () => { voices--; src.disconnect(); gain.disconnect() }; src.start(at > 0 ? ctx.currentTime + at : 0, clip.from)
    return src
  }
  /** 합성 소리를 낼 수 있나 — 꺼짐 · 가려진 탭 · 소리 수 한도면 못 낸다 */
  const room = (extra = 0) => !!ctx && !muted() && !document.hidden && voices < V.maxVoices + extra
  /** 짧은 소리 한 번 — 노드들을 이어 out 에 모으고, 끝나면 풀어 소리 수에서 뺀다 */
  function voice(c: AudioContext, len: number, vol: number, build: (out: GainNode, t: number, nodes: AudioNode[]) => AudioScheduledSourceNode[], dest: AudioNode | null = null, delay = 0, swell = false) {
    const t = c.currentTime + delay, out = c.createGain(), nodes: AudioNode[] = [out]
    // swell: 차오르다 끝에서 뚝 (비기 상승음) · 아니면 바로 올라 사라짐
    if (swell) { out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(vol, t + len); out.gain.exponentialRampToValueAtTime(.001, t + len + .05) }
    else { out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(vol, t + .004); out.gain.exponentialRampToValueAtTime(.001, t + len) }
    out.connect(dest ?? c.destination)
    const srcs = build(out, t, nodes); voices++
    srcs[0]!.onended = () => { voices--; for (const x of [...srcs, ...nodes]) x.disconnect() }
    for (const x of srcs) { x.start(t); x.stop(t + len + (swell ? .06 : .01)) }
  }
  /** 치명타 마무리 「홈런」 — 「둑」(짧고 굵은 저음) → 멈춤(hold) 뒤 「팡」(비기 터짐 소리를 높게) + 맑은 종 꼬리 「~~」 (11-23 형 · 클라우드 메도우) */
  let finishAt = -9
  function finish(big = false) {
    const c = ctx!; if (c.currentTime - finishAt < V.finishGap) return
    finishAt = c.currentTime
    const hold = big ? IMPACT.criticalFinish.bigHold : IMPACT.criticalFinish.hold   // 큰 마무리는 얼어 있는 만큼 뒤에 「팡」
    voice(c, V.finishThudS, V.finishThud * volume('sfx'), (out, t, nodes) => {
      const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(V.finishThudHz[0], t); osc.frequency.exponentialRampToValueAtTime(V.finishThudHz[1], t + V.finishThudS); osc.connect(out)
      if (!noise) return [osc]
      const nz = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain()
      nz.buffer = noise; lp.type = 'lowpass'; lp.frequency.value = V.thudCut; ng.gain.value = V.thudNoise; nz.connect(lp).connect(ng).connect(out)
      nodes.push(lp, ng)
      return [osc, nz]
    })
    play('finishPop', any(FILES.skillHit), V.finishPop * volume('sfx'), 0, V.finishPopRate, V.maxVoices + 2, null, hold)
    chime(F.tailHz, F.tailRatios, V.finishTailS, V.finishTail * volume('sfx'), null, hold)
  }
  /** 보스 「쿵」 — 배를 울리는 낮은 사인이 더 낮게 꺼지고 땅 노이즈가 길게 · 땅 소리를 낮게 얹는다 (big=false 는 장수급 적 내려찍기) */
  let quakeAt = -9
  function quake(big: boolean) {
    const c = ctx!; if (c.currentTime - quakeAt < V.quakeGap) return
    quakeAt = c.currentTime
    const k = big ? 1 : V.slamSmall, len = V.quakeS * (big ? 1 : .6)
    voice(c, len, V.quake * k * volume('sfx'), (out, t, nodes) => {
      const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(V.quakeHz[0], t); osc.frequency.exponentialRampToValueAtTime(V.quakeHz[1], t + len); osc.connect(out)
      if (!noise) return [osc]
      const nz = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain()
      nz.buffer = noise; nz.loop = true; lp.type = 'lowpass'; lp.frequency.value = V.quakeCut; ng.gain.value = V.quakeNoise; nz.connect(lp).connect(ng).connect(out)
      nodes.push(lp, ng)
      return [osc, nz]
    })
    play('quakeClip', any(FILES.earth), V.quakeClip * k * volume('sfx'), 0, V.quakeClipRate * (big ? 1 : 1.3), V.maxVoices + 2)
  }
  /** 「둑」 — 낮은 사인이 아래로 떨어지고 거친 노이즈가 한 번 (적이 맞음) */
  function thud(count: number, damage: number) {
    const c = ctx!, k = thudShape(count, damage, Math.random() * 2 - 1)
    voice(c, k.s, k.vol * volume('sfx'), (out, t, nodes) => {
      const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(k.hz, t); osc.frequency.exponentialRampToValueAtTime(k.hz * V.thudDrop, t + k.s); osc.connect(out)
      if (!noise) return [osc]
      const nz = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain()
      nz.buffer = noise; lp.type = 'lowpass'; lp.frequency.value = V.thudCut; ng.gain.value = V.thudNoise; nz.connect(lp).connect(ng).connect(out)
      nodes.push(lp, ng)
      return [osc, nz]
    })
    // 형이 고른 타격 소리를 얹는다 — 「둑」과 같은 크기 몫 · 큰 피해일수록 조금 낮게
    const mid = (V.thudHz[0] + V.thudHz[1]) / 2
    play('hitN', any(FILES.hitN), Math.min(1, V.hitClip * k.vol / V.thud) * volume('sfx'), 0, 1 + (k.hz / mid - 1) * V.clipRate, V.maxVoices)
  }
  /** 「뽁」 — 위로 짧게 미끄러지는 사인 · 연달아 먹으면 한 칸씩 올라간다 (듀오링고 콤보) */
  function pop(count: number) {
    const c = ctx!, now = c.currentTime
    popN = now - popAt < V.popCombo ? Math.min(V.popSteps, popN + count) : count - 1; popAt = now
    const hz = popHz(popN), len = V.popMs / 1000
    voice(c, len, V.pop * volume('sfx'), (out, t) => {
      const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(hz, t); osc.frequency.exponentialRampToValueAtTime(hz * V.popRise, t + len * .8); osc.connect(out)
      return [osc]
    })
    play('popClip', any(FILES.popClip), V.popClip * volume('sfx'), 0, (hz / V.popHz) ** V.popRate, V.maxVoices)
  }
  /** 비기를 누를 때 「탁」 — 아래로 꺾이는 세모파 + 띠 노이즈 한 번 (짧고 단단하게) */
  function castTick(tier: FeelTier) {
    const c = ctx!, len = F.castMs / 1000
    voice(c, len, F.tiers[tier].cast * volume('sfx'), (out, t, nodes) => {
      const osc = c.createOscillator(); osc.type = 'triangle'; osc.frequency.setValueAtTime(F.castHz, t); osc.frequency.exponentialRampToValueAtTime(F.castHz / 2, t + len); osc.connect(out)
      if (!noise) return [osc]
      const nz = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain()
      nz.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = F.castCut; ng.gain.value = F.castNoise; nz.connect(bp).connect(ng).connect(out)
      nodes.push(bp, ng)
      return [osc, nz]
    }, bus)
  }
  /** 비기 상승음 — 누른 뒤 터질 때까지 띠 노이즈와 톱니파가 올라가며 차오른다 (12-16 형 「웅장하고 도파민」) */
  function riser(tier: FeelTier, sec: number) {
    const c = ctx!, len = Math.max(.08, Math.min(F.riserMaxS, sec)), [lo, hi] = F.riserHz, [t0, t1] = F.riserTone
    voice(c, len, F.tiers[tier].rise * volume('sfx'), (out, t, nodes) => {
      const saw = c.createOscillator(), sg = c.createGain()
      saw.type = 'sawtooth'; saw.frequency.setValueAtTime(t0, t); saw.frequency.exponentialRampToValueAtTime(t1, t + len); sg.gain.value = F.riserToneMix
      saw.connect(sg).connect(out); nodes.push(sg)
      if (!noise) return [saw]
      const nz = c.createBufferSource(), bp = c.createBiquadFilter()
      nz.buffer = noise; nz.loop = true; bp.type = 'bandpass'; bp.Q.value = F.riserQ
      bp.frequency.setValueAtTime(lo, t); bp.frequency.exponentialRampToValueAtTime(hi, t + len)
      nz.connect(bp).connect(out); nodes.push(bp)
      return [saw, nz]
    }, bus, 0, true)
  }
  /** 터진 뒤 「우르르」 — 낮게 닫혀 가는 노이즈 꼬리 (천둥·무너짐) */
  function thunder(tier: FeelTier) {
    const c = ctx!, k = F.tiers[tier], len = k.thunderMs / 1000, [hi, lo] = F.thunderCut
    if (!noise) return
    voice(c, len, k.thunder * volume('sfx'), (out, t, nodes) => {
      const nz = c.createBufferSource(), lp = c.createBiquadFilter()
      nz.buffer = noise; nz.loop = true; lp.type = 'lowpass'
      lp.frequency.setValueAtTime(hi, t); lp.frequency.exponentialRampToValueAtTime(lo, t + len)
      nz.connect(lp).connect(out); nodes.push(lp)
      return [nz]
    }, bus)
  }
  /** 낮은 울림 — 아래로 가라앉는 사인 + 둘째 배음(폰 스피커는 아주 낮은 소리를 못 낸다) */
  function boom(tier: FeelTier) {
    const c = ctx!, k = F.tiers[tier], len = k.boomMs / 1000, [hi, lo] = F.boomHz
    voice(c, len, k.boom * volume('sfx'), (out, t, nodes) => {
      const a = c.createOscillator(), b = c.createOscillator(), over = c.createGain()
      a.type = b.type = 'sine'; over.gain.value = F.boomOver
      a.frequency.setValueAtTime(hi, t); a.frequency.exponentialRampToValueAtTime(lo, t + len)
      b.frequency.setValueAtTime(hi * 2, t); b.frequency.exponentialRampToValueAtTime(lo * 2, t + len)
      a.connect(out); b.connect(over).connect(out); nodes.push(over)
      return [a, b]
    }, bus)
  }
  /** 쇳소리 — 어긋난 배음 몇 개를 겹친 사인 · 높은 배음일수록 작고 빨리 사라진다 (진각성 종 꼬리 · 크리티컬 핑) */
  function chime(base: number, ratios: readonly number[], len: number, vol: number, dest: AudioNode | null, delay = 0) {
    const c = ctx!
    voice(c, len, vol, (out, t, nodes) => ratios.map((r, i) => {
      const o = c.createOscillator(), g = c.createGain(), w = 1 / (1 + i * F.chimeFall)
      o.type = 'sine'; o.frequency.setValueAtTime(base * r, t)
      g.gain.value = w; g.gain.exponentialRampToValueAtTime(.001, t + len / (1 + i))
      o.connect(g).connect(out); nodes.push(g)
      return o
    }), dest, delay)
  }
  /** 비기가 터짐 — 계단마다 skill_hit 크기 · 울림 · 종 꼬리 (기술 소리는 maxVoices 위로 reserve 개까지) */
  function impact(tier: FeelTier) {
    const k = F.tiers[tier]
    play('skillHit', any(FILES.skillHit), k.hit * volume('sfx'), 0, 1, V.maxVoices + F.reserve, bus)
    if (k.boom > 0 && room(F.reserve)) boom(tier)
    if (k.tail > 0 && room(F.reserve)) chime(F.tailHz, F.tailRatios, k.tailMs / 1000, k.tail * volume('sfx'), bus)
    if (k.thunder > 0 && room(F.reserve)) thunder(tier)
  }
  /** 누름부터 터짐까지 (판·들어 보기 같은 길이 · HAEBI_ULT cast·trueCast ÷ slow) */
  const castSec = (tier: FeelTier) => (tier === 'skill' ? U.cast : U.trueCast) / U.slow
  /** 판 안 각성 중 「진」 비기 — 진각성한 장수면 진각성 계단 */
  const tierOf = (tru: boolean): FeelTier => tru ? trueWake() ? 'true' : 'awake' : 'skill'
  const any = (list: readonly string[]) => list[n++ % list.length]!
  const sfx = (slot: keyof typeof FILES, vol: number, gap = 0, rate = 1, at = 0) => play(slot, any(FILES[slot]), vol * volume('sfx'), gap, rate, V.maxVoices, null, at)
  const say = (slot: Voice, vol: number, gap = 0) => { const list = voiceFiles(slot); if (list.length) play(slot, any(list), vol * volume('voice'), gap) }
  const voiceMem = newVoiceMemory()
  /** 크리티컬 — 「핑」 + 형이 고른 치명 타격 소리 */
  const critHit = (at = 0) => { chime(F.crit.hz, F.pingRatios, F.crit.ms / 1000, F.crit.ping * volume('sfx'), null, at); sfx('hitC', V.critClip, 0, 1, at) }
  /** 이미 소리를 낸 투사체·이펙트 (새로 생긴 것만 낸다) */
  const seen = new WeakSet<object>()
  const whirlPhase = new WeakMap<object,number>()
  const slams = slamWatcher()
  /** 12-01 보스 박자 (boss-beat.ts): 준비 상승음 · 큰 보스 땅 치는 수의 「쿵」 · 돌 튐(30ms 늦게) — 이미 있는 소리만 겹친다 */
  const beats = bossBeatWatcher()
  /** 지난 프레임에 판에 있던 기세 알 (사라진 수 = 주운 수 · 새 판이면 비운다) */
  let pickedWere = 0, chestsWere = 0
  const prev = { attack: 0, hurt: 0, kills: 0, skillCd: 0, offers: 0, level: 1, wakes: 0, barrage: 0, elites: 0, boss: false, state: 'playing' as HaebiRun['state'], run: null as HaebiRun | null }
  /** 첫 손길(출전 단추)에서 부른다 — 브라우저는 손길 뒤에만 소리를 연다. 여기서 전부 풀어 둔다 */
  function unlock() {
    if (ctx) { void ctx.resume().catch(() => undefined); return }
    try { ctx = new AudioContext({ latencyHint: 'interactive' }) } catch { return }
    const c = ctx
    ready = Promise.all([...raw.keys()].map(f => decode(c, f))).then(() => undefined)
    // 「둑」·「탁」의 거친 결 — 흰 노이즈 한 조각을 한 번 만들어 돌려 쓴다
    try { const len = Math.ceil(ctx.sampleRate * Math.max(V.thudMs[1], F.castMs, 1000) / 1000), d = (noise = ctx.createBuffer(1, len, ctx.sampleRate)).getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1 } catch { noise = null }
    try { const k = ctx.createDynamicsCompressor(); k.threshold.value = F.busDb; k.ratio.value = F.busRatio; k.connect(ctx.destination); bus = k } catch { bus = null }
    music = track(BGM)
  }
  /** 첫 손길에 부른 소리 — 소리판을 열고 파일이 다 풀린 뒤에 낸다 (예전엔 첫 손길의 소리가 풀리기 전이라 안 났다) */
  const soon = (fn: () => void) => { unlock(); void ready.then(fn) }
  let marketOpen = false
  /** 장터 음악 — 장터가 열려 있고 탭이 보일 때만 (규칙 4) */
  function marketMusic() {
    const a = track(MARKET_BGM), on = marketOpen && !muted() && !document.hidden
    a.volume = V.bgm * MK.bgm * volume('bgm')
    if (on) { if (music && !music.paused) music.pause(); if (a.paused) void a.play().catch(() => undefined) } else if (!a.paused) a.pause()
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', () => { if (marketOpen || !track(MARKET_BGM).paused) marketMusic() })
  let endingSource: AudioBufferSourceNode | undefined
  function stopEnding() {
    endingSource?.stop()
    endingSource = undefined
  }
  function ending(won: boolean) {
    stopEnding()
    const slot = won ? 'win' : 'lose'
    endingSource = play(slot, FILES[slot][0], V.end * volume('sfx'))
  }

  return {
    unlock,
    setAwakeningVoice,
    /** 막 내림의 도장이 찍히는 박자. 음소거·음량은 기존 sfx 경로를 따른다. */
    ending,
    stopEnding,
    /** 쓰러짐 KO — 땅에 닿는 낮은 「쿵」(맞음 소리를 HAEBI_KO.thudRate 배로 낮춰 · at 초 뒤) */
    knockdown: (at = 0) => sfx('hurt', V.hurt, 0, KO.thudRate, at),
    /** 고른 카드(레벨업 · 보물 상자)의 룬이 HUD 칸에 박히는 그 순간 — 화면(raid/pick-fly.ts)이 날기 시작에 남은 초(at)를 넘겨 소리 시계로 건다 (A1 · 예전엔 고른 다음 프레임) */
    pick: (at = 0) => sfx('pick', V.ui, 0, 1, at),
    /** 상점 구매 — 동전 쏟음 · 날아간 동전이 칸에 박히는 짤랑(at 초 뒤) · 다 올렸으면 레벨 종 + 징 */
    buy: (arrive: number, maxed: boolean) => {
      sfx('coins', V.buy)
      for (let i = 0; i < 3; i++) sfx('coinTap', V.buy * .7, 0, 1 + i * .08, arrive + i * .06)
      sfx('level', V.buy, 0, 1, arrive + .1)
      if (maxed) sfx('chestFreeze', V.buy, 0, 1, arrive + .25)
    },
    /** 보물 상자 연출 (화면이 부른다 · raid/chest-show.ts) — hold 연출 동안 배경음 멈춤(끝나면 그 자리에서 이어진다) · drum 북(step 만큼 높게 · at 초 뒤) · burst 그 단계의 곡 · freeze 대박이 멎는 순간 */
    chest: {
      hold(on: boolean) { chestHeld = on; if (on && music && !music.paused) music.pause() },
      drum: (step: number, at = 0, base: number = 1) => play('chestDrum', any(FILES.chestDrum), JP.view.drumVol * volume('sfx'), 0, base * JP.view.drumRate ** step, 0, null, at),
      burst: (tier: number) => { sfx(CHEST_JINGLE[Math.max(0, Math.min(CHEST_JINGLE.length - 1, tier))]!, JP.view.jingleVol); if (tier >= CHEST_JINGLE.length - 1) sfx('skillHit', JP.view.jingleVol) },
      freeze: () => sfx('chestFreeze', JP.view.freezeVol),
    },
    /** 장터 상인을 건드렸다 — 안 산 손님 「흡!」 · 산 뒤 좋아하는 소리 (raid-main keepTouch) · 첫 손길이면 파일이 풀린 뒤에 낸다 */
    keep: (warm: boolean) => soon(() => say(warm ? 'keep_like' : 'keep_hup', MK.voice)),
    /**
     * 장터 (형 12-24 「들어갈 때는 식당 들어가듯 딸랑딸랑 종소리 · 터치할 때나 상인 반응할 때 소리 하나도 안 들림」):
     * enter 문 풍경이 딸랑딸랑 + 장터 음악 · leave 음악 멈춤 · tap 물건을 집음(엽전 한 닢) · no 안 되는 손길(낮은 엽전) · talk 상인이 말을 꺼냄(작은 방울)
     */
    market: {
      enter() {
        marketOpen = true
        soon(() => { MK.door.forEach(([file, at, rate], i) => play('door' + i, FILES.bell[file]!, MK.doorVol * volume('sfx'), 0, rate, 0, null, at)); marketMusic() })
      },
      leave() { marketOpen = false; marketMusic() },
      tap: () => soon(() => sfx('coinTap', MK.tapVol, .05)),
      no: () => soon(() => sfx('coinTap', MK.tapVol, .05, MK.noRate)),
      talk: () => soon(() => play('keepTalk', FILES.bell[1]!, MK.talkVol * volume('sfx'), .25, MK.talkRate)),
    },
    /** 파일을 다 풀었나 (들어 보기 · 시험) */
    ready: () => ready,
    /**
     * 들어 보기 (public/realm/raid-sounds.html · 형이 귀로 판정) — 판과 같은 소리를 같은 차례로:
     * 계단이면 누름(기합 + 「탁」) → 시전 길이(HAEBI_ULT cast·trueCast ÷ slow) 뒤 터짐 · crit 이면 「핑」 하나. 터지는 순간을 돌려준다(ms)
     */
    async preview(kind: FeelTier | 'crit', onHit?: () => void): Promise<number> {
      unlock(); await ready
      if (!ctx) return 0
      if (kind === 'crit') { if (room()) critHit(); onHit?.(); return 0 }
      say(shout, V.skill); if (room(F.reserve)) castTick(kind); if (room(F.reserve)) riser(kind, castSec(kind))
      const wait = castSec(kind) * 1000
      setTimeout(() => { impact(kind); onHit?.() }, wait)
      return wait
    },
    /** isBig: 얼었다가 펑 하는 큰 마무리인가 (RaidFeel.isBig) — 큰 마무리의 치명 소리는 얼음이 풀리는 순간으로 미룬다 */
    frame(s: HaebiRun, live: boolean, paused: boolean, deferEnding = false, isBig?: (e: object) => boolean): FeelEvents {
      // Keep an already-started line at the same sample while paused/hidden.
      // Terminal-state SFX use this context too, so state !== playing does not mute endings.
      if (ctx) {
        const audible = !paused && !document.hidden && !muted()
        if (!audible && ctx.state === 'running') void ctx.suspend().catch(() => undefined)
        else if (audible && ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
      }
      const on = live && !paused && s.state === 'playing' && !document.hidden && !muted()
      if (music && live) { const want = track(trackFor(s)); if (want !== music) { if (!music.paused) music.pause(); music = want } }
      if (music) { music.volume = V.bgm * volume('bgm'); if (on && !s.offers.length && !chestHeld) { if (music.paused) void music.play().catch(() => undefined) } else if (!music.paused) music.pause() }
      if (!live) { prev.run = null; pendingHeroVoice = null; return NONE }
      // 판이 바뀐 것은 씨앗이 아니라 판 그 자체로 가린다 (씨앗이 NaN 이면 매 프레임 처음으로 돌아가 비기 외침·신음이 프레임마다 다시 났다 · 형 11-16)
      if (prev.run !== s) { pendingHeroVoice = null; pickedWere = collectedOrbs(s); popAt = -9; popN = 0; chestsWere = s.chests?.length ?? 0; thudN = thudD = 0; championAt = -9; Object.assign(voiceMem, newVoiceMemory()) }
      if (prev.run !== s) Object.assign(prev, { attack: 0, hurt: 0, kills: s.kills, skillCd: 0, offers: 0, level: s.level, wakes: s.wakes, barrage: 0, elites: 0, boss: s.boss, state: 'playing', run: s })
      const barrage = s.shots.reduce((k, b) => k + Number(b.kind === 'barrage'), 0), elites = s.enemies.reduce((k, e) => k + Number(e.kind === 'elite'), 0)
      const swing = s.finishSpearCast && !(s.skillAction?.cast.awakened ?? s.skillAction?.cast.tru) && s.skillAction
      if (on && swing && !swing.released && swing.elapsed >= (swing.weightedSpear ? SPEAR_WHIP_START : .505) && !seen.has(swing)) {
        seen.add(swing)
        play('weapon', WEAPON.spear[0][0]!, V.swing * volume('sfx'), 0, .88, V.maxVoices)
      }
      const windup=s.skillAction
      if(kit==='sling' && windup?.extendedPose && !windup.released){
        const phase=slingTurnAt(windup.elapsed)
        if(on && phase>(whirlPhase.get(windup)??0)){
          const sweep=play('slingOrbit',SLING.whirl,V.whirl*(.38+.095*phase)*volume('sfx'),0,.88+.16*phase,V.maxVoices+F.reserve,bus)
          if(sweep)whirlPhase.set(windup,phase)
        }
      }
      if (s.attack > prev.attack && !swing && !(windup?.extendedPose && windup.released)) { play('weapon', any(weaponFiles), V.swing * volume('sfx'), 0, weaponRate * (.95 + (n % 5) * .025), V.maxVoices) }  // 평타엔 목소리 없음 (형 11-16: 「기합은 스킬 쓸 때만」)
      if (s.hurt > prev.hurt) { sfx('hurt', V.hurt); say(ouch, V.groan, V.groanGap) }
      // 쓰러진 수만큼 한꺼번에 — 줄 세우지 않는다 (형: 「겹쳐서도 들려야 하는데 … 순서대로 들림」)
      // 묶음은 hitGap 초에 한 번 (늑대 떼에 프레임마다 넷씩 새로 틀어 동시에 수십 개 · 11-18) · 그 사이 쓰러진 것은 다음 묶음 수에 든다
      const fell = ctx && ctx.currentTime - hitAt >= V.hitGap ? Math.min(V.hitVoices, s.kills - prev.kills) : 0
      if (fell > 0) hitAt = ctx!.currentTime
      for (let i = 0; i < fell; i++) sfx('hit', V.hit * (1 - i * .18), 0, .86 + ((n + i * 3) % 7) * .05)
      // 비기를 누름 — 기합(그대로) + 계단마다 「탁」
      let cast: FeelTier | null = null, skill: FeelTier | null = null, crits = 0, bigFinish = false
      if (s.skillCd > prev.skillCd) {
        cast = tierOf(s.cast?.kind === 'ult' && (s.cast.awakened ?? s.cast.tru))
        if (s.cast?.kind === 'ult' && s.cast.awakened && s.cast.seq !== undefined && heroVoiceFile && clips.has(heroVoiceFile)) pendingHeroVoice = { cast: s.cast, file: heroVoiceFile }
        else say(shout, V.skill)
        if (room(F.reserve)) castTick(cast); if (room(F.reserve)) riser(cast, castSec(cast)); if (kit === 'sling' && !s.extendedPose) sfx('whirl', V.whirl)
      }
      if (pendingHeroVoice) {
        if (s.cast !== pendingHeroVoice.cast || s.state !== 'playing') pendingHeroVoice = null
        else if (on && 1 - s.cast.t / s.cast.total >= AC.enterFraction) { play('hero-awakening', pendingHeroVoice.file, V.skill * volume('voice')); pendingHeroVoice = null }
      }
      for (const b of s.shots) if (!seen.has(b)) { seen.add(b); if (b.kind === 'ember') sfx('fire', V.magic, V.magicGap); else if (b.kind === 'gale' || b.kind === 'wave' || b.kind === 'knife') sfx('wind', V.magic, V.magicGap); else if (b.kind === 'soul') sfx('light', V.magic, V.magicGap); else if (b.kind === 'boulder') sfx('whirl', V.whirl * .7, V.magicGap, .8) }
      let hitN = 0, hitD = 0
      // 불의 무녀 장군은 포효 대신 방울을 울린다 (등장 · 막 전환 · 부위 파괴)
      const bells = s.giantFlow?.finalOwner?.giant?.kind === 'shaman' && !s.giantFlow.finalDefeated
      let finishes = 0   // 치명타 마무리(홈런)로 날아가는 적 수
      let humanDown = 0   // 11-22 형 「개나 짐승 유닛이 죽는데도 사람 죽는 목소리」 — 신음은 사람 적이 쓰러질 때만 (짐승·거대 두목은 빼고)
      const fresh: typeof s.fx = []
      for (const e of s.fx) if (!seen.has(e)) { seen.add(e); fresh.push(e); if (e.kind === 'death' && e.mob !== undefined && !NO_GROAN.has(e.mob)) humanDown++; if (e.kind === 'hit' || e.kind === 'death') { hitN++; hitD += e.n ?? 0; if (e.crit) { if (e.kind === 'death' && isBig?.(e)) bigFinish = true; else crits++ } } if (e.kind === 'death' && criticalFinishEvent(e)) finishes++; 
        if (e.recoveryHit && ctx && ctx.currentTime - championAt >= IMPACT.cooldown) { championAt = ctx.currentTime; const t = tierOf(false); if (!skill || RANK[t] > RANK[skill]) skill = t }
        if (e.kind === 'bolt') sfx('bolt', V.magic, V.magicGap); else if (e.kind === 'spike') sfx('earth', V.magic, V.magicGap); else if (e.kind === 'skill' && fan && e.ult === 'magic') { play('fanGust', FAN_GUST, V.swing * volume('sfx'), 0, .85, V.maxVoices + F.reserve, bus) } else if (e.kind === 'skill') { const t = tierOf((e.awakened ?? e.tru) === true); if (!skill || RANK[t] > RANK[skill]) skill = t } else if (e.kind === 'thud' || e.kind === 'ult' && e.ult === 'sling') sfx('stone', V.stone, V.stoneGap, .9 + (n % 5) * .05) }
      // 목소리 고르기 (boss-voice.ts) — 남자 비명은 사람 적이 쓰러질 때만 · 여자 보스는 웃음·피격·비명 · 포효는 방울 무녀면 방울로
      const gboss = s.enemies.find(e => e.kind === 'boss' && e.giant && e.hp > 0)
      const boss: VoiceBoss | null = gboss?.giant ? { kind: gboss.giant.kind, state: gboss.giant.state, hp: gboss.hp, max: gboss.max } : null
      for (const c of voiceCalls(voiceMem, { fx: fresh, fell, boss, bossStart: s.boss && !prev.boss, now: ctx?.currentTime ?? 0, filesOn: BV.on })) {
        if (c === 'die') say('die', V.die, V.dieGap)
        else if (c === 'roar') { if (bells) sfx('bell', V.roar, .15); else say('roar', V.roar) }
        else if (c === 'beast_roar' || c === 'beast_attack' || c === 'beast_hurt') {
          const slot = c === 'beast_roar' ? 'roar' : c === 'beast_attack' ? 'attack' : 'hurt', f = beastFile(beastKind(voiceMem, boss), slot)
          if (f) play(c as never, f, BB[slot] * volume('voice'), 0); else if (c !== 'beast_attack') say('roar', V.roar)
        }
        else say(c, c === 'boss_f_laugh' ? BV.laugh : c === 'boss_f_hurt' ? BV.hurt : BV.scream)
      }
      if (humanDown > 0) sfx('down', V.down, V.downGap, .92 + (n % 5) * .04)
      if (finishes > 0 && room(3)) finish(bigFinish)
      if (bigFinish && ctx && room()) critHit(IMPACT.criticalFinish.bigHold)   // 치명 「핑」+ 형이 고른 치명 소리는 풀리는 순간에
      const slam = slams(s); if (slam.length && room(2)) quake(slam.some(q => q.boss))
      for (const b of beats(s)) {
        if (b.kind === 'tell') { if (b.heavy && room()) sfx('whirl', V.whirl * .5, .3, 1.35) }
        else if (room()) { if (b.heavy && !b.champion && !slam.length && room(2)) quake(true); sfx(b.heavy ? 'stone' : 'wind', b.heavy ? V.stone : V.magic * .7, V.stoneGap, b.heavy ? .8 : .9, .03) }
      }
      // 비기가 터짐(한 프레임에 하나 · 가장 높은 계단) · 크리티컬 「핑」은 한 프레임 한 번 · crit.gap 틈 · 소리 수 한도면 버린다
      let volley = -1
      for (const f of fresh) if (f.whipBeat === 0 || f.whipBeat === 3 || f.whipBeat === 5) volley = Math.max(volley,f.whipBeat)
      if (volley >= 0) {
        // Short accents on release, reversal and finish; one voice per render even on fast playback.
        play('whip-volley',FILES.crack[0],(volley===5?.80:.55)*volume('sfx'),.15,volley===5?1:1.45,V.maxVoices+F.reserve,bus)
      }
      if(skill && volley < 0){
        const snap=s.skillAction?.extendedPose && s.skillAction.signature && fresh.some(f=>f.kind==='skill') &&
          (kit==='whip'?'crack':kit==='sling'?'slingBreak':null)
        if(snap)play(snap,FILES[snap][0],.82*volume('sfx'),0,1,V.maxVoices+F.reserve,bus)
        else impact(skill)
      }
      if (crits > 0 && ctx && ctx.currentTime - critAt >= F.crit.gap && room()) { critAt = ctx.currentTime; critHit() }
      // 적이 맞는 「둑」 — 이 프레임에 맞은 것을 한 묶음으로 (여럿이면 조금 크게) · thudGap 안이면 다음 묶음에 더한다 · 한도면 버린다
      thudN += hitN; thudD += hitD
      if (thudN > 0 && (!ctx || ctx.currentTime - thudAt >= V.thudGap)) { if (room()) { thudAt = ctx!.currentTime; thud(thudN, thudD / thudN) } thudN = thudD = 0 }
      // Only actual collections make a sound. Banked XP may feed the HUD for seconds.
      const pickedTotal = collectedOrbs(s)
      const picked = pickedTotal - pickedWere
      pickedWere = pickedTotal
      const chests = s.chests?.length ?? 0; if (chests > chestsWere) sfx('fall', V.fall); chestsWere = chests
      if (on && picked > 0 && ctx && ctx.currentTime - popAt >= V.popGap && room()) pop(picked)
      // 판 안 각성(투지) — 외침 + 터짐 (RAID-LINK §1)
      if (s.wakes > prev.wakes) { say(shout, V.skill); sfx('skillHit', V.skillHit) }
      // 상자 연출 중에 뜬 카드는 연출이 끝난 틀에 소리를 낸다 (chestHeld 동안은 못 본 것으로 둔다)
      const offers = chestHeld ? 0 : s.offers.length
      if (offers && !prev.offers) sfx('level', V.ui)
      // 「고름」 소리는 여기서 내지 않는다 — 고른 카드의 룬이 HUD 칸에 박히는 순간 화면이 pick() 을 부른다 (A1 소리 박자 · raid/pick-fly.ts)
      if (barrage < prev.barrage) sfx('arrows', V.arrows, .15)
      if (elites > prev.elites) sfx('elite', V.cry)
      if (!deferEnding && s.state !== prev.state) ending(s.state === 'won')
      Object.assign(prev, { attack: s.attack, hurt: s.hurt, kills: fell > 0 || !ctx || ctx.currentTime - hitAt >= V.hitGap ? s.kills : prev.kills, skillCd: s.skillCd, offers, level: s.level, wakes: s.wakes, barrage, elites, boss: s.boss, state: s.state })
      return cast || skill || crits ? { cast, skill, crit: crits > 0 } : NONE
    },
  }
}
