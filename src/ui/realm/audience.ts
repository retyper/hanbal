/**
 * 알현 — 남의 나라 군장이 화면 가득 들어와 제 입으로 말한다 (형 10-25: "동맹이나 화친, 조공 이벤트 발생 시 문명에서는
 * 애니메이션이나 대사 이런 것들이 다이나믹하게 오거든? 우리도 그런 거 필요하지 않을까?").
 *
 * 두 자리:
 *   청이 왔다 — 그 나라 대청을 배경으로 군장이 미끄러져 들어오고, 탈(마음)이 붙고, 말이 한 자씩 찍힌다 → 받는다·거절한다 (얻고 잃는 것은 아이콘+숫자)
 *   맺었다·틀어졌다 — 두 군장이 마주 보고 깃발이 부딪힌 뒤 한마디 (화친 · 동맹 · 조공 · 거절)
 * 말은 군장의 목소리 결(voice.ts voiceKind) × 나라 성향 — 욕심 많은 나라는 적극, 조심스런 나라는 소극 (chief-lines.ts · 216줄).
 * 말이 찍히기 시작할 때 그 군장이 제 목소리로 말한다 (형 10-26: "타국에서 걸어오는 말 대사들도 전체화면 이벤트 뜰 때 목소리로").
 */
import { CHIEF_LINE_EN } from '../../i18n/chief-en.ts'
import { lang } from '../../i18n/index.ts'
import type { AskKind, Mind } from '../../realm/types.ts'
import { CHIEF_LINE, type ChiefMood, type ChiefSit } from './chief-lines.ts'
import { CHIEF_LINE_B } from './chief-lines-b.ts'
import { baseKind, LOW_CHIEF, type VoiceKind } from './voice.ts'

/** 맺거나 틀어진 뒤의 한마디 */
export type PactKind = 'truce' | 'ally' | 'vassal' | 'refused' | 'gift' | 'cooled' | 'broken'
/** 군장이 말하는 갈래 — 식은 동맹(cooled) · 깬 약조(broken)는 받아 둔 목소리가 없어 말 없이 돌아선다 */
type PactSaid = Exclude<PactKind, 'cooled' | 'broken'>
const PACT_SIT: Readonly<Record<PactSaid, ChiefSit>> = { truce: 'peace', ally: 'ally', vassal: 'vassal', refused: 'refused', gift: 'gift' }

/** 군장의 한마디 — 화면 글과 그 군장 목소리 (없는 소리는 조용히) */
export interface ChiefSay { readonly text: string; readonly voice: string }

/** 욕심 많은 나라는 적극(a) · 조심스런 나라는 소극(p) */
const moodOf = (m: Mind | undefined): ChiefMood => (m === 'greedy' ? 'a' : 'p')

/** cast b — 성우진 B 의 군장(얼굴로 반씩 · voice.ts castOf)은 다른 말·다른 목소리 (chief-lines-b.ts · 형 10-29) */
function chiefSay(k: VoiceKind, sit: ChiefSit, mind: Mind | undefined, castIn: 'a' | 'b'): ChiefSay {
  const md = moodOf(mind)
  // 새 결 넷(청년 무장 등)은 군장 말이 없어 가까운 옛 결의 말 · 목소리로 (voice.ts BASE_OF)
  // 남자 쪽으로 처진 여자 목소리는 다른 성우진·결로 갈아 끼운다 (voice.ts LOW_CHIEF · 형 10-30)
  const swap = LOW_CHIEF[`${castIn}:${baseKind(k)}`]
  const vk = swap?.kind ?? baseKind(k)
  const cast = swap?.cast ?? castIn
  const [a, p] = (lang() === 'en' ? CHIEF_LINE_EN : cast === 'b' ? CHIEF_LINE_B : CHIEF_LINE)[vk][sit]
  return { text: md === 'a' ? a : p, voice: `realm/voice/${cast === 'b' ? 'b/' : ''}chief/${vk}-${sit}-${md}.ogg` }
}

/** 청을 건 군장의 첫마디 — 갈래 × 군장 목소리 결 × 나라 성향 */
export function askSay(kind: AskKind, mind: Mind | undefined, vk: VoiceKind, cast: 'a' | 'b' = 'a'): ChiefSay {
  return chiefSay(vk, kind, mind, cast)
}
/** 맺거나 틀어진 뒤 저쪽 군장의 한마디 */
export function pactSay(kind: PactSaid, mind: Mind | undefined, vk: VoiceKind, cast: 'a' | 'b' = 'a'): ChiefSay {
  return chiefSay(vk, PACT_SIT[kind], mind, cast)
}

/** 말이 한 자씩 찍힌다 — 글자마다 늦춤(CSS). 다 찍히는 데 `per` 초씩 */
export function typed(text: string, esc: (s: string) => string, start = 0.6, per = 0.035): string {
  return [...text].map((ch, i) => `<i style="--d:${(start + i * per).toFixed(3)}s">${esc(ch)}</i>`).join('')
}

export const AUD_CSS = `
/* 알현 — 청이 왔다 (형 10-25: 문명처럼 군장이 들어와 말한다) */
.ap .aud { position: relative; overflow: hidden; border-radius: 16px; width: min(100%, 1080px); align-self: center; margin: 0 auto; height: clamp(220px, calc(100dvh - 124px), 560px); container-type: size; background: #120c08; box-shadow: 0 14px 40px #000c; } /* 12-09 형 「단추는 크고 인물은 구석에 작고 말이 떨어져 있다」 → 인물 왼쪽 크게 · 말풍선이 인물 입에서 · 단추 작게 */
.ap .aud .audbg { position: absolute; inset: 0; background-size: cover; background-position: center; filter: brightness(.62) saturate(.9); animation: audbg 2.4s ease-out both; }
.ap .aud.threat .audbg { filter: brightness(.5) saturate(1.1) sepia(.35) hue-rotate(-20deg); }
.ap .aud .audlord { position: absolute; left: 0; bottom: 0; height: 100%; width: min(100cqh, 42cqw); object-fit: cover; object-position: top; -webkit-mask: url(__ART__fx/mask-bust.png) center / 100% 100% no-repeat; mask: url(__ART__fx/mask-bust.png) center / 100% 100% no-repeat; animation: audinl .7s cubic-bezier(.2, 1.1, .4, 1) .15s both; }
.ap .aud .audcol { position: absolute; top: 0; bottom: 0; right: 0; left: calc(min(100cqh, 42cqw) - clamp(32px, 5cqw, 48px)); z-index: 2; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 8px; padding: 26px 16px 10px 0; } /* 12-09 형 「너무 ai 슬롭같음」 → 문명 6 외교 판 짜임(말하는 이 이름+대사+청 한 상자) · 게임 가죽 카드 판 · 상자와 단추 같은 폭 · 상자가 인물 어깨에 걸침 (독립 검수 A안) */
.ap .aud .audtalk { position: relative; box-sizing: border-box; width: min(560px, 100%); padding: 16px 18px 8px; border: 11px solid transparent; border-image: url(__ART__ui/card.png?v=1) 22 fill / 11px stretch; box-shadow: 0 8px 18px #0009; display: flex; flex-direction: column; gap: 5px; animation: audup .4s ease-out .4s both; }
.ap .aud.threat .audtalk { box-shadow: 0 8px 18px #0009, inset 0 0 0 2px #b0362acc; } .ap .aud.threat .audwhat { color: #e0745a; border-top-color: #b0362a80; }
.ap .mcard.fulld .rdecide.full:has(> .aud) + .fdnote { margin-top: 6px; font-family: var(--serif); font-size: 12px; color: #9c8a6c; }
.ap .aud .audtop { position: absolute; left: 8px; top: -24px; display: flex; align-items: center; gap: 6px; padding: 0 8px 0 4px; border: 6px solid transparent; border-image: url(__ART__ui/card.png?v=1) 22 fill / 6px stretch; animation: audup .4s ease-out .3s both; } /* 상자 위 끝에 붙은 꼬리표 */
.ap .aud .audtop .aqi { width: 20px; height: 20px; } .ap .aud .audtop b { font-family: var(--display); font-weight: 400; font-size: 13px; color: var(--gold); letter-spacing: .04em; }
.ap .aud .audname { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 10px; margin: 0; }
.ap .aud .audname > b { font-family: var(--display); font-weight: 400; font-size: 24px; line-height: 1.15; color: #e2c37a; } /* 크게는 말하는 사람 · 나라는 옆에 작게 */
.ap .aud .audfrom { display: inline-flex; align-items: center; gap: 4px; font-family: var(--serif); font-size: 13px; color: #b9a585; } .ap .aud .audfrom .fem { width: 16px; height: 16px; }
.ap .aud .audfrom span.rel { margin-left: 6px; padding: 0; border: 0; background: none; font-size: 12px; color: #9d917c; } .ap .aud .audfrom span.rel.war { color: #e0745a; } .ap .aud .audfrom span.rel.truce { color: #a9cf96; } .ap .aud .audfrom span.rel.ally { color: #9fc0e6; } /* 사이는 칩 말고 글자색 */
.ap .aud .audname img.mood { width: 22px; height: 22px; align-self: center; margin-left: -4px; animation: audpop .5s cubic-bezier(.3, 1.6, .5, 1) .9s both; }
.ap .aud .audsay { margin: 0; font-family: var(--serif); font-weight: 700; font-size: clamp(16px, 1.9vw, 19px); line-height: 1.45; color: #f3e8d2; word-break: keep-all; text-wrap: pretty; } .ap .aud.threat .audsay { color: #ffd6c8; }
.ap .aud .audsay i { font-style: normal; opacity: 0; animation: audch .01s linear var(--d) forwards; }
.ap .aud .audwhat { margin: 2px 0 0; padding: 6px 0 0; border-top: 1px solid #c9a86a4d; font-family: var(--serif); font-size: 13px; color: #cbb894; word-break: keep-all; animation: audup .4s ease-out 1.1s both; } /* 청은 상자 안 맨 아래 */
.ap .aud .audbtns { box-sizing: border-box; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: min(560px, 100%); animation: audup .4s ease-out 1.3s both; }
.ap .aud .audbtns .btn { display: flex; flex-direction: row; align-items: center; justify-content: center; gap: 8px; min-width: 0; padding: 8px 12px; font-size: 16px; white-space: nowrap; } .ap .aud.threat .audbtns .ghost small { color: #e0745a; }
.ap .aud .audbtns .btn.on { box-shadow: 0 0 0 2px var(--gold), 0 0 18px #ffd27a88; }
.ap .aud .audbtns small { display: inline-flex; flex-wrap: nowrap; white-space: nowrap; align-items: center; gap: 4px; font-size: 12px; color: #d9ccb4; font-weight: 500; }
.ap .aud .audbtns .cost, .ap .aud .audbtns .gain { display: inline-flex; flex-direction: row; flex-wrap: nowrap; gap: 4px; } /* 얻고 잃는 것 한 줄 */
.ap .gain { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.ap .gain .gg { display: inline-flex; align-items: center; gap: 1px; padding: 0 6px 0 3px; border-radius: 999px; background: #10301ad0; border: 1px solid #4ac87a99; color: #c8ffd8; font-size: 12.5px; font-weight: 700; line-height: 1.5; font-variant-numeric: tabular-nums; }
.ap .gain .gg i { font-style: normal; font-size: 9px; color: #5aff8a; margin-right: 1px; } .ap .gain .cgi { width: 16px; height: 16px; object-fit: contain; }
@keyframes audbg { from { transform: scale(1.12); } to { transform: none; } }
@keyframes audin { from { transform: translateX(40%); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes audinl { from { transform: translateX(-30%); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes audup { from { transform: translateY(14px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes audpop { 0% { transform: scale(0) rotate(-30deg); } 70% { transform: scale(1.25) rotate(8deg); } 100% { transform: none; } }
@keyframes audch { to { opacity: 1; } }

/* 맺었다 · 틀어졌다 — 두 군장이 마주 본다
 * 얼굴 가림막은 미리 구운 그림(fx/mask-bust.png) — CSS 그러데이션은 갤럭시 호환 모드에서 계단으로 층층이 보였고, 위쪽 끝(모자·머리가 잘린 자리)이 흐려지지 않아 머리가 뚝 잘려 보였다 (형 10-29) */
.ap .pact { position: relative; aspect-ratio: 16 / 9; width: min(100%, calc(62vh * 16 / 9)); align-self: center; border-radius: 16px; overflow: hidden; box-shadow: 0 14px 40px #000c; }
.ap .pact .pactbg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: brightness(.7); animation: audbg 2.4s ease-out both; }
.ap .pact .pl { position: absolute; bottom: 0; height: 82%; aspect-ratio: 1; object-fit: cover; object-position: top; -webkit-mask: url(__ART__fx/mask-bust.png) center / 100% 100% no-repeat; mask: url(__ART__fx/mask-bust.png) center / 100% 100% no-repeat; }
.ap .pact .pl.a { left: 2%; animation: pactl .7s cubic-bezier(.2, 1.1, .4, 1) .1s both; transform: scaleX(-1); }
.ap .pact .pl.b { right: 2%; animation: pactr .7s cubic-bezier(.2, 1.1, .4, 1) .1s both; }
.ap :is(.pact, .plotv) .pflags { position: absolute; left: 50%; top: 10%; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; z-index: 2; }
.ap :is(.pact, .plotv) .pflags .fem { width: 54px; height: 54px; } .ap :is(.pact, .plotv) .pflags .fem:first-child { animation: pflagl .6s cubic-bezier(.3, 1.4, .5, 1) .5s both; } .ap :is(.pact, .plotv) .pflags .fem:last-child { animation: pflagr .6s cubic-bezier(.3, 1.4, .5, 1) .5s both; }
.ap :is(.pact, .plotv) .pflags i { font-style: normal; font-size: 28px; color: var(--gold); text-shadow: 0 0 12px #000; animation: audpop .5s cubic-bezier(.3, 1.6, .5, 1) .95s both; }
.ap :is(.pact.bad, .plotv.rift) .pflags i { color: #ff6a4a; }
.ap .pact .psay { position: absolute; left: 0; right: 0; margin: 0 auto; bottom: 6%; width: min(560px, 60%); z-index: 2; padding: 10px 14px; border-radius: 14px; background: #f3ead6; color: #2a1d10; font-size: clamp(14px, 2vw, 18px); line-height: 1.5; text-align: center; word-break: keep-all; overflow-wrap: anywhere; text-wrap: balance; box-shadow: 0 6px 20px #000a; animation: audup .35s ease-out 1s both; }
.ap .pact.bad .psay { background: #2a0e0a; color: #ffd8cc; border: 1.5px solid #c8503a; }
.ap .pact .psay i { font-style: normal; opacity: 0; animation: audch .01s linear var(--d) forwards; }
/* 새 나라 소개 — 깃발 하나가 크게 튀어나오고, 왼쪽 아래에 도읍과 우리와의 사이 (discovery.stepMeet · FOCUS G) */
.ap .pact.meetv .pflags { top: auto; bottom: calc(8% + clamp(72px, 9.5vw, 84px)); left: 4%; transform: none; } /* 소식 그림 셋 모두 가운데에 사람 얼굴이 있다: 왼쪽 아래 도읍 표 위에 (12-27) */
.ap .pact.meetv .pflags .fem { width: clamp(52px, min(17vw, 19dvh), 104px); height: clamp(52px, min(17vw, 19dvh), 104px); animation: audpop .6s cubic-bezier(.3, 1.6, .5, 1) .45s both; }
.ap .pact .meetc { position: absolute; left: 4%; bottom: 8%; z-index: 2; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; animation: audup .4s ease-out 1s both; }
.ap .pact .meetc span { display: inline-flex; align-items: center; gap: 6px; margin: 0; padding: 4px 12px; border-radius: 14px; font-size: clamp(13px, 2vw, 16px); background: #1c2129d9; color: #efe6d2; box-shadow: 0 4px 12px #0008; }
.ap .pact .meetc .mcap { width: 22px; height: 22px; object-fit: contain; }
@keyframes pactl { from { transform: scaleX(-1) translateX(60%); opacity: 0; } to { transform: scaleX(-1); opacity: 1; } }
@keyframes pactr { from { transform: translateX(60%); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes pflagl { from { transform: translateX(-120px) rotate(-30deg); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes pflagr { from { transform: translateX(120px) rotate(30deg); opacity: 0; } to { transform: none; opacity: 1; } }
.ap .landc .pactt { display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; }
.ap .landc .pactt b { font-size: clamp(22px, 4.2vw, 32px); color: #ffd77a; text-shadow: 0 2px 8px #000; animation: bigslam .55s cubic-bezier(.3, 1.6, .5, 1) .35s both; }
.ap .landc.lost .pactt b { color: #ff8a70; } .ap .landc .pactt span { font-size: 15px; color: #efe6d2; animation: audup .4s ease-out .8s both; }
.ap .landc .pactt b, .ap .landc .pactt span { word-break: keep-all; text-wrap: balance; }
/* 큰 장의 단추 자리 — 우리 장수의 짐작과 바로 할 수 있는 일 */
.ap .landc .lacts { align-self: center; justify-self: center; display: flex; flex-direction: column; align-items: center; gap: 8px; animation: audup .4s ease-out 1.1s both; }
.ap .landc .lacts .btn { display: inline-flex; align-items: center; gap: 6px; margin: 0; }
.ap .landc .lacts .said { font-size: 14px; } .ap .landc .lacts .said .sface { width: 40px; height: 40px; }
/* 폰 가로 — 세로로 쌓으면 그림 판이 제목·단추에 눌려 납작한 띠(높이 118px)가 되고 말풍선이 깃발을 덮었다 (형 12-10 스크린샷) → 그림은 왼쪽에 16:9 그대로, 제목·확인은 오른쪽 */
@media (orientation: landscape) and (max-height: 600px) {
  .ap.ap .mcard.fulld.landc:has(> .pact, > .plotv) { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); grid-template-rows: auto 1fr auto auto auto auto 1fr; gap: 2px 22px; align-items: center; }
  .ap .landc:has(> .pact, > .plotv) > .mt { grid-column: 1 / -1; grid-row: 1; }
  .ap .landc > :is(.pact, .plotv) { grid-column: 1; grid-row: 2 / -1; width: 100%; max-height: calc(100dvh - 76px); align-self: center; justify-self: center; }
  .ap .landc:has(> .pact, > .plotv) > .pactt { grid-column: 2; grid-row: 3; }
  .ap .landc:has(> .pact, > .plotv) > .lacts { grid-column: 2; grid-row: 4; margin-top: 8px; }
  .ap .landc:has(> .pact, > .plotv) > .landok { grid-column: 2; grid-row: 5; margin-top: 14px; justify-self: center; }
  .ap .landc:has(> .pact, > .plotv) > .fdnote { grid-column: 2; grid-row: 6; justify-self: center; }
}
/* 낮은 폰(360~375) — 제목이 두세 줄이거나 단추까지 있는 장은 넘쳤다: 달 이름은 왼쪽 위 귀퉁이로 빼고 오른쪽 단을 끝까지 쓴다 */
@media (orientation: landscape) and (max-height: 400px) {
  .ap .landc:has(> .pact, > .plotv) > .mt { position: absolute; left: 14px; top: 12px; }
  .ap .landc:has(> .pact, > .plotv) > .pactt b { font-size: clamp(20px, 3.5vw, 26px); }
  .ap .landc .lacts { gap: 6px; } .ap .landc .lacts .said { font-size: 13px; line-height: 1.35; }
  .ap .landc:has(> .pact, > .plotv) > .landok { margin-top: 10px; padding: 9px; }
}
/* 공작 큰 화면 — 누가 · 어디에 · 무엇을 · 성공/실패 도장 (형 10-26) */
.ap .plotv { position: relative; aspect-ratio: 16 / 9; width: min(100%, calc(62vh * 16 / 9)); align-self: center; border-radius: 16px; overflow: hidden; box-shadow: 0 14px 40px #000c; }
.ap .plotv .pbg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: audbg 2.4s ease-out both; }
.ap .plotv.fail .pbg { filter: grayscale(.65) brightness(.55) sepia(.2); }
.ap .plotv .pred { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(transparent 45%, #000c); }
.ap .plotv.fail .pred { background: radial-gradient(circle at 50% 45%, #b3261e44, #3a0a06cc 75%), linear-gradient(transparent 45%, #000d); }
.ap .plotv .pagent { position: absolute; left: 3%; bottom: 5%; display: flex; flex-direction: column; align-items: center; gap: 2px; z-index: 2; animation: audup .4s ease-out .3s both; }
.ap .plotv .pagent .plf { width: clamp(84px, 18vw, 170px); aspect-ratio: 1; border-radius: 50%; object-fit: cover; object-position: top; border: 3px solid #e0b04a; box-shadow: 0 0 0 2px #000, 0 6px 20px #000c; background: #1c2129; }
.ap .plotv.fail .pagent .plf { border-color: #c8503a; filter: saturate(.7); }
.ap .plotv .pagent .plf.ic { padding: 14px; box-sizing: border-box; object-fit: contain; }
.ap .plotv .pagent b { font-size: clamp(15px, 2.4vw, 20px); color: #fff; text-shadow: 0 2px 6px #000; }
.ap .plotv .pagent small { font-size: 12px; color: #e8dcc0; text-shadow: 0 1px 4px #000; }
/* PC 큰 화면: 얼굴 아래 이름과 나라가 12px 로 묻히지 않게 */
@media (min-width: 1100px) and (min-height: 620px) { .ap .plotv .pagent b { font-size: 24px; } .ap .plotv .pagent small { font-size: 16px; } }
.ap .plotv .pstamp { position: absolute; right: 5%; top: 7%; z-index: 3; width: clamp(120px, 26%, 260px); height: auto; transform: rotate(-12deg); filter: drop-shadow(0 3px 8px #000a); animation: pstamp .5s cubic-bezier(.3, 1.6, .5, 1) .6s both; }
.ap .plotv.fail .pstamp { transform: rotate(8deg); animation-name: pstampf; filter: drop-shadow(0 3px 8px #000c) brightness(1.15); }
@keyframes pstampf { 0% { transform: rotate(8deg) scale(2.6); opacity: 0; } 60% { transform: rotate(8deg) scale(.92); opacity: 1; } 100% { transform: rotate(8deg) scale(1); } }
/* 우리가 당한(막아 낸) 공작 — 그림은 제 빛깔 그대로, 사람이 없으면 글이 왼쪽 끝부터 */
.ap .plotv.hit .pred { background: linear-gradient(transparent 55%, #000c); } .ap .plotv.hit .pagent .plf { width: clamp(64px, 11vw, 124px); }
.ap .plotv.hit .pinfo { left: auto; right: 4%; align-items: flex-end; } .ap .plotv.hit.noone .pinfo { left: 4%; right: auto; align-items: flex-start; }
/* 틀어진 장면(전쟁 · 식은 동맹 · 깬 약조) — 둥근 얼굴은 오른쪽 아래, 깃발 둘은 그 곁 (그림의 사람을 가리지 않게) */
.ap .plotv.rift .pagent { left: auto; right: 3%; } .ap .plotv.rift .pagent .plf { width: clamp(64px, 11vw, 124px); border-color: #c8503a; }
.ap .plotv.rift .pflags { left: auto; top: auto; bottom: 9%; right: calc(3% + clamp(64px, 11vw, 124px) + 20px); transform: none; }
.ap .plotv .pinfo { position: absolute; left: calc(3% + clamp(84px, 18vw, 170px) + 18px); right: 4%; bottom: 6%; z-index: 2; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; animation: audup .4s ease-out .9s both; }
.ap .plotv .pinfo .fem { width: 34px; height: 34px; } .ap .plotv .pinfo .sowf.big .fem { width: 32px; height: 32px; }
.ap .plotv .pinfo .pact2 { font-size: clamp(14px, 2.2vw, 19px); font-weight: 700; color: #fff; text-shadow: 0 2px 6px #000; }
.ap .plotv .pinfo .paft { font-size: 13px; color: #ffd0c0; background: #3a0a06b0; border: 1px solid #c8503a88; border-radius: 8px; padding: 1px 8px; }
@keyframes pstamp { 0% { transform: rotate(-12deg) scale(2.6); opacity: 0; } 60% { transform: rotate(-12deg) scale(.92); opacity: 1; } 100% { transform: rotate(-12deg) scale(1); } }
/* 낮은 가로 화면(폰 가로 360~430) — 한 화면에 굴림 없이 다 들어오게 줄 간격을 줄인다 */
@media (max-height: 440px) { .ap .aud .audcol { padding: 24px 14px 8px 0; gap: 6px; } .ap .aud .audtalk { padding: 13px 14px 6px; gap: 4px; } .ap .aud .audname > b { font-size: 21px; } .ap .aud .audsay { line-height: 1.4; } .ap .aud .audwhat { padding-top: 4px; } .ap .aud .audbtns .btn { padding: 6px 10px; } }
@media (max-width: 640px) { .ap .aud { height: auto; min-height: 62vh; container-type: normal; } .ap .aud .audlord { width: 70%; left: auto; right: -12%; opacity: .5; } .ap .aud .audcol { position: relative; inset: auto; min-height: 62vh; padding: 34px 14px 12px; } .ap .aud .audtalk, .ap .aud .audbtns { width: 100%; } .ap .pact .psay { width: 86%; } }
@media (prefers-reduced-motion: reduce) { .ap .aud *, .ap .pact * { animation: none !important; opacity: 1 !important; } }
`
