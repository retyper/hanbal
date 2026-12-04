/**
 * 위쪽 띠(단추 · 사기 막대 둘)와 끝 상자 — DOM (docs/realm/battle-study/42-feel-lens-f3.md 의 1 · 2 · 9 · 18 · 화면 2차)
 * 사기 막대는 편마다 하나: 우리(파랑)는 왼쪽 끝에서 · 적(붉음)은 오른쪽 끝에서 각자 줄어든다.
 * 막대 길이 = (편 사기 − 무너짐 문턱) ÷ (1 − 문턱) — 막대가 다 비면 그 편이 무너진다(진다). 막대 바깥 끝에 편 사기 %를 작게 적는다.
 * 문턱 위 standAbovePermille 안으로 들어오면 우리 막대는 붉게 뛰고 · 적 막대는 희게 번쩍이며 떤다(북은 소리 쪽).
 * 깎인 몫은 밝은 잔상으로 hudGhostMs 남았다가 줄고 · 한 번에 chunkPermille 넘게 깎이면 그 몫이 덩어리째 떨어진다.
 * 판 상태는 VModel 로만 읽는다. 시간이 지나 바뀌는 것(잔상 · 다시 누름 대기)은 타이머를 예약하지 않고 frame(now) 이 챙긴다.
 */
import { t, type Key } from '../i18n/index.ts'
import { P } from '../tune/params.ts'
import type { VModel } from './viewRead.ts'
import { flagIcon } from '../realm/data/art.ts'
import { fieldNations } from './viewLivery.ts'
import { winFxHtml, WINFX_CSS, warmWinLogos } from '../ui/realm/winfx.ts'
import { fieldGrade } from '../realm/field-grade.ts'
import { lineSvg } from './mainFlags.ts'
import { cmdIcon } from './mainCmdIcons.ts'

export interface HudHandlers { onZoom(): void; onPause(): void; onAgain(): void; onCapture(): void; onHelp(): void; /** 결과 한 장에서 우리 진(0~2)을 눌렀다: 그 진으로 곧바로 다음 판 */ onNext(line: number): void; /** 시험판(?mvp)의 빠르기 단추: 0 멈춤 · 1 보통 · 2 두 배 */ onSpeed?(n: 0 | 1 | 2): void }
/** 결과 한 장의 다음 판 미리보기: 다음 적의 진 · 우리 비기가 큰 외침인가 */
export interface EndNext { foe: number; shout: boolean }
/** 막대에 적는 숫자(%): 막대 길이와 같은 셈 — 0 이면 무너짐 · 막대 위 숫자와 끝 상자가 같은 식을 쓴다 */
export const barPct = (morale: number): number => Math.floor(barOf(morale) / 10)
/**
 * 아깝다 환산: 진 판에서 적 무너짐까지 남은 몫(천분율 · 막대의 %p 와 같은 사기 단위 ×10)을 우리 한 수의 몫으로 나눠
 * 가장 적게 드는 수와 그 번수를 낸다 (한도 nearMissMaxUses 를 넘으면 null · 몫이 0 이면 그 수는 뺀다)
 */
export function nearMissOf(gapPermille: number, shout: boolean): { move: 'charge' | 'flank' | 'shout'; n: number } | null {
  const F = P.field
  const opts: { move: 'charge' | 'flank' | 'shout'; w: number }[] = [{ move: 'charge', w: F.nearMissChargePermille }, { move: 'flank', w: F.nearMissFlankPermille }]
  if (shout) opts.push({ move: 'shout', w: F.nearMissSkillPermille })
  let best: { move: 'charge' | 'flank' | 'shout'; n: number } | null = null
  for (const o of opts) {
    if (o.w <= 0) continue
    const n = Math.max(1, Math.ceil(gapPermille / o.w))
    if (best === null || n < best.n) best = { move: o.move, n }
  }
  return best !== null && best.n <= F.nearMissMaxUses ? best : null
}
/** 이번에 판이 보인 큰 부딪힘 — gold 상성이 맞음(막대 테두리가 금빛으로 번쩍) · blocked 막힘 · breakSide 무너진 편(-1 없음) */
export interface HudFx { gold: boolean; blocked: boolean; breakSide: number }
/** 사기를 깎는 까닭 여섯 (stats.moraleBy 의 열쇠) 과 그 그림 */
const CAUSES = ['arrows', 'melee', 'flank', 'hero', 'domino', 'push'] as const
type Cause = typeof CAUSES[number]
const CAUSE_ICON: Readonly<Record<Cause, string>> = { arrows: 'icon/unit-archer.png', melee: 'icon/unit-spear.png', flank: 'icon/unit-buyeo-cavalry.png', hero: 'icon/unit-general.png', domino: cmdIcon('feint'), push: cmdIcon('charge') } // 무너져 달아남 · 밀려남 (둥근 명령 그림 · mainCmdIcons.ts)
/** 그 편이 입은 몫이 가장 큰 까닭 (모두 0 이면 null) */
export function topCause(by: Readonly<Record<Cause, number>>): Cause | null {
  let best: Cause | null = null, bv = 0
  for (const c of CAUSES) if (by[c] > bv) { bv = by[c]; best = c }
  return best
}
/** 편 사기(천분율) → 막대 길이(천분율) — 무너짐 문턱이 0 · 처음 사기가 1000 */
export function barOf(morale: number): number {
  const thr = P.realm.tacBreakMorale
  return Math.round(Math.max(0, Math.min(1, (morale / 1000 - thr) / (1 - thr))) * 1000)
}
/**
 * 칼 든 대(앞줄·기병)가 다 달아난 편이 무너지기까지 남은 초 — 다 달아난 지 bladeShowSec 이 안 됐거나 · 엔진 규칙이 꺼졌거나 · 이미 무너졌으면 -1.
 * 엔진(judge)과 같은 셈: 지금 틱 − bladeTick 이 breakNoBladesSec 에 닿으면 그 편이 무너진다
 */
export function bladeLeftOf(m: VModel, side: 0 | 1): number {
  const F = P.field, gap = m.tick - m.bladeTick[side]
  if (F.breakNoBladesSec <= 0 || m.end !== null || m.breakTick[side] >= 0 || gap < F.bladeShowSec * F.hz) return -1
  return Math.max(0, Math.ceil((F.breakNoBladesSec * F.hz - gap) / F.hz))
}
/** 끝 상자의 숫자: 쓰러뜨린 적 · 잃은 우리 병사 · 먹힌 옆치기 · 비기로 깎은 사기 · 버팀 · 다시 선 대 · 투지 발동 · 밀침 (모두 지난 일) */
export interface EndStats { killed: number; lost: number; flank: number; art: number; stand?: number; regroup?: number; grit?: number; bash?: number }
/**
 * 본편 전장(틀)의 끝 상자 사로잡기 한 줄 (docs/realm/BATTLE-LIVE.md 「사로잡기」 · ODDS: 화면과 판정이 같은 셈 field-command.fieldCaptureOdds)
 * near — 이겼고 우리 칼이 적장 곁에 붙은 채 끝났다(pct = 사로잡을 확률 %) · sure — 배우는 판의 해비(이기면 반드시) ·
 * away — 이겼는데 적장 곁에 아무도 없었다(tip = 귀띔 한 줄을 붙인다 · 처음 몇 판만)
 */
export type EndCap = { kind: 'near' | 'sure'; pct: number } | { kind: 'away'; tip: boolean }
/** by = 까닭별 몫 · won = 이겼나 · morale = 판이 갈린 순간(먼저 무너진 틱)의 편 사기 둘(천분율) */
export interface EndWhy { by: Readonly<Record<Cause, number>>; won: boolean; morale: readonly [number, number] }
export interface Hud {
  setZoom(level: number): void
  setPaused(paused: boolean): void
  /** 시험판(?mvp)의 빠르기 단추 셋 가운데 켠 것 (0 멈춤 · 1 보통 · 2 두 배) */
  setSpeed(n: 0 | 1 | 2): void
  hide(hidden: boolean): void
  /** 위 띠를 지금 판으로 고친다 */
  sync(m: VModel, fx?: HudFx): void
  /** 다시 선 대의 「+N」: 화면 자리(x, y)에서 떠올랐다가 그 편 막대로 날아가 붙는다 */
  fly(x: number, y: number, n: number, side: 0 | 1): void
  /** 끝 상자 (null 이면 닫는다) */
  /** line: 시험판의 「무엇이 먹혔나 / 왜 졌나」 한 줄 (있으면 까닭 칸에) · cap: 본편 전장의 사로잡기 한 줄 (없으면 안 뜬다) */
  showEnd(m: VModel | null, stats?: EndStats, why?: EndWhy, next?: EndNext, line?: string, cap?: EndCap): void
  frame(nowMs: number): void
}

const CSS = `
#fd-hud{position:absolute;left:calc(8px + env(safe-area-inset-left));right:calc(8px + env(safe-area-inset-right));top:calc(6px + env(safe-area-inset-top));display:flex;gap:10px;align-items:flex-start;font-size:14px;pointer-events:none}
#fd-hud[hidden]{display:none}
#fd-hud>*{pointer-events:auto}
#fd-hud button[hidden]{display:none}
#fd-hud button,#fd-end button{font:inherit;color:inherit;background:#0009;border:1px solid #fff4;border-radius:8px;padding:12px 14px;min-height:44px;min-width:44px;transition:transform .08s}
#fd-hud button:active,#fd-end button:active{transform:scale(.94)}
#fd-hud button.on{border-color:#ffd27a;color:#ffd27a}
#fd-hud button.arm{border-color:#ffd27a;color:#1a1305;background:#ffd27a}
#fd-edge{position:absolute;left:50%;top:calc(8px + env(safe-area-inset-top));transform:translateX(-50%);display:flex;align-items:center;gap:6px;pointer-events:none;font-size:13px;font-weight:700;text-shadow:0 1px 3px #000;z-index:5}
#fd-edge[hidden]{display:none}
#fd-edge .fd-mor{width:24px;height:24px;object-fit:contain}
#fd-hud .fd-spd{display:flex;gap:2px}
#fd-hud .fd-spd button{min-width:40px;padding:12px 8px;font-size:13px;letter-spacing:-2px}
#fd-edge>b{min-width:34px;font-size:13px;color:#f3ecd8}
#fd-edge>b.fd-p0{text-align:right}
#fd-edge .fd-vs{font-size:12px;color:#ffe8b4;white-space:nowrap;text-shadow:0 1px 3px #000}
#fd-edge .fd-side{position:relative;width:min(19vw,180px);height:16px;background:#1a1f2b;border:1px solid #fff4;border-radius:8px;overflow:hidden}
#fd-edge .fd-side i{position:absolute;top:0;bottom:0;display:block}
#fd-edge .fd-s0 i{left:0}
#fd-edge .fd-s1 i{right:0}
#fd-edge .fd-side i.gh{background:#fff;opacity:.75;transition:width .35s ease-in}
#fd-edge .fd-s0 i.fill{background:var(--fd-side-0);box-shadow:inset 0 -2px var(--fd-trim-0)}
#fd-edge .fd-s1 i.fill{background:var(--fd-side-1);box-shadow:inset 0 -2px var(--fd-trim-1)}
#fd-edge .fd-bl{position:absolute;left:50%;top:0;bottom:0;transform:translateX(-50%);display:flex;align-items:center;gap:3px;padding:0 6px;background:#000c;border-radius:8px;font-size:13px;font-weight:800;line-height:1;color:#fff;z-index:1}
#fd-edge .fd-s0 .fd-bl{color:#ff8a7a}
#fd-edge .fd-bl[hidden]{display:none}
#fd-edge .fd-bl svg{width:13px;height:13px;filter:drop-shadow(0 0 1px #000)}
#fd-edge .fd-side.blade{animation:fd-danger .5s ease-in-out infinite;border-color:#ff5a4a}
#fd-edge .fd-side.danger{animation:fd-danger .6s ease-in-out infinite;border-color:#ff5a4a}
@keyframes fd-danger{50%{box-shadow:0 0 0 3px #ff3b2b,0 0 10px #ff3b2b}}
#fd-edge .fd-side.near{animation:fd-near .42s linear}
@keyframes fd-near{0%{background:#fff}20%{transform:translateX(-2px)}40%{transform:translateX(2px)}60%{transform:translateX(-2px)}80%{transform:translateX(2px)}}
#fd-edge .fd-side.sh{animation:fd-sh .15s linear}
@keyframes fd-sh{25%{transform:translateX(-2px)}75%{transform:translateX(2px)}}
#fd-edge .fd-side.sh2{animation:fd-sh2 .32s linear}
@keyframes fd-sh2{20%{transform:translateX(-6px)}40%{transform:translateX(5px)}60%{transform:translateX(-4px)}80%{transform:translateX(2px)}}
#fd-edge .fd-side.gold{box-shadow:0 0 0 2px #ffd27a}
#fd-edge .fd-side.up{box-shadow:0 0 0 2px #a8dcff}
#fd-edge .chip{position:absolute;top:8px;width:9px;height:9px;pointer-events:none;animation:fd-fall .3s ease-in forwards}
#fd-edge .chip.a{background:var(--fd-side-0)}
#fd-edge .chip.b{background:var(--fd-side-1)}
#fd-edge .chip.big{width:14px;height:14px}
#fd-edge .chip.pic{width:auto;height:auto;background:none}
#fd-edge .chip.pic img{width:18px;height:18px;object-fit:contain;display:block}
@keyframes fd-fall{to{transform:translateY(26px) rotate(40deg);opacity:0}}
#fd-edge .chunk{position:absolute;height:16px;pointer-events:none;border-radius:2px;transform-origin:50% 0;animation:fd-chunk .8s cubic-bezier(.5,0,1,1) forwards}
#fd-edge .chunk.a{background:var(--fd-side-0)}
#fd-edge .chunk.b{background:var(--fd-side-1)}
@keyframes fd-chunk{to{transform:translateY(52px) rotate(var(--r,16deg));opacity:0}}
.fd-fly{position:absolute;left:0;top:0;z-index:6;pointer-events:none;font-size:20px;font-weight:800;color:color-mix(in srgb,var(--fd-side-0) 60%,white);text-shadow:0 0 3px #000,0 1px 3px #000;transition:transform .45s cubic-bezier(.5,0,.8,1),opacity .45s}
.fd-fly.b{color:color-mix(in srgb,var(--fd-side-1) 60%,white)}
#fd-end{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(10,7,4,.62);pointer-events:auto;animation:fdendin .25s ease-out var(--fd-ed,0ms) both}
#fd-end[hidden]{display:none}
body.fd-campend :is(#fd-edge,#fd-hud,#fd-mini,#fd-strip,#fd-orders,#fd-selname,#fd-objective,#fd-say,#fd-tip,#fd-big,#fd-hint,#fd-lines,#fd-foeline,#fd-stick,#fd-goal,#fd-step){display:none!important}
body.fd-campend::after{content:'';position:fixed;inset:0;background:radial-gradient(ellipse at 50% 45%,#0006,#000c);z-index:4;pointer-events:none;animation:fdveil 3.6s ease-out both}
/* 어두워졌다가 승패가 보이는 동안 머물고 다시 밝아진다 — 계속 어두우면 끝난 판을 못 본다 (형 11-30) */
@keyframes fdveil{0%{opacity:0}15%{opacity:1}60%{opacity:1}100%{opacity:0}}
body.fd-campend #fd-end>div{background:none;border:0;padding:0}
body.fd-campend #fd-end :is(#fd-endtext,.l1,.l2,.st,.cz){display:none}
body.fd-campend #fd-end button{font-size:18px;padding:12px 40px;background:#e8c374;color:#2a1a08;border-color:#ffe2a0;font-weight:800}
#fd-end>div{display:flex;flex-direction:column;align-items:center;text-align:center;pointer-events:auto;max-width:calc(100vw - 24px);box-sizing:border-box;padding:8px 16px}
#fd-end h2{margin:0;font-family:'Song Myung','Gowun Batang','Batang',serif;font-weight:400;font-size:clamp(54px,17vh,96px);line-height:1.05;letter-spacing:.04em;color:#f0d394;text-shadow:2px 0 #3a250e,-2px 0 #3a250e,0 2px #3a250e,0 -2px #3a250e,0 4px 10px #000c,0 0 22px #f0d39466;animation:fdpop var(--fd-pop,320ms) cubic-bezier(.34,1.56,.64,1) var(--fd-ed,0ms) both}
#fd-end:not(.draw) h2{font-family:'East Sea Dokdo','Song Myung','Gowun Batang',serif;font-size:clamp(64px,22vh,120px)}
#fd-end.lose h2{color:#c4523f;text-shadow:2px 0 #2a0f0a,-2px 0 #2a0f0a,0 2px #2a0f0a,0 -2px #2a0f0a,0 4px 10px #000c}
@keyframes fdpop{from{opacity:0;transform:scale(1.35)}to{opacity:1;transform:none}}
#fd-end .l1{margin:2px 0 8px;font-size:15px;font-weight:700;color:#f3ecd8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:min(560px,90vw)}
#fd-end .l1:empty,#fd-end .cz:empty{display:none}
#fd-end .l2{display:none}
#fd-end .fd-big3{display:flex;gap:clamp(18px,5vw,44px);justify-content:center;margin:0 0 6px}
#fd-end .fd-big3[hidden]{display:none}
#fd-end .fd-n{display:flex;flex-direction:column;align-items:center;gap:0;min-width:72px}
#fd-end .fd-n i{font-style:normal;font-size:12px;color:#c9b996;letter-spacing:.02em}
#fd-end .fd-n b{font:700 32px/1.1 'Barlow Condensed','Gowun Dodum',system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#fff4dc;text-shadow:0 2px 4px #000a}
#fd-end .fd-n b small{font-size:13px;font-weight:600;color:#c9b996;margin-left:2px}
#fd-end .fd-n b.fd-cnt::before{content:counter(fdn);counter-reset:fdn var(--fd-n);animation:fdcount var(--fd-cms,700ms) cubic-bezier(.2,.7,.3,1) var(--fd-cd,0ms) both}
@keyframes fdcount{from{--fd-n:0}to{--fd-n:var(--fd-to)}}
#fd-end .st{display:flex;flex-wrap:wrap;gap:2px 12px;justify-content:center;margin:0 0 6px;font-size:12px;color:#f3ecd8aa}
#fd-end .st:empty{display:none}
#fd-end .cz{margin:2px 0 10px;font-size:15px;font-weight:700;color:#f3ecd8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:min(560px,90vw)}
#fd-end .fd-end-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;align-items:stretch;margin-top:8px}
#fd-end #fd-cap-try{display:inline-flex;align-items:center;justify-content:center;gap:8px;font-weight:700;color:#ffe6ad;background:linear-gradient(#594325,#252016);border-color:#bd9956;min-height:48px}
#fd-end #fd-cap-try[hidden]{display:none}
#fd-end #fd-cap-try svg{width:20px;height:20px}
#fd-end #fd-again2{min-width:180px;min-height:48px;font-size:19px;font-weight:700;border:1px solid #f4dfa6;color:#2b1a09;background:linear-gradient(180deg,#e7c47d,#c08a3e 55%,#8d5f26);box-shadow:0 3px 0 #5a3a14,0 6px 14px #0008}
#fd-end.lose{background:rgba(32,16,12,.7)}
@keyframes fdendin{from{opacity:0}to{opacity:1}}
body.fd-campend #fd-end{background:none;align-items:flex-end;padding-bottom:calc(14px + env(safe-area-inset-bottom));box-sizing:border-box;pointer-events:none;animation:none}
body.fd-campend #fd-end .fd-big3{display:none}
#fd-end .fd-nx{display:flex;align-items:center;justify-content:center;gap:8px;margin:0 0 8px}
#fd-end .fd-nxfoe{display:flex;flex-direction:column;align-items:center;font-size:12px;color:#ff8a7a;line-height:1.1}
#fd-end .fd-nxfoe svg{width:48px;height:34px;display:block}
#fd-end .fd-nxl{min-width:84px;min-height:52px;padding:2px 6px;font-size:13px;display:flex;flex-direction:column;align-items:center;gap:1px;border:1px solid color-mix(in srgb,var(--fd-side-0) 55%,transparent);color:#f3ecd8;background:#0b1a2ecc}
#fd-end .fd-nxl svg{width:44px;height:30px;display:block}
#fd-end .fd-cap{display:flex;align-items:center;justify-content:center;gap:6px;margin:0 0 10px;padding:4px 14px;border-radius:18px;background:#000a;font-size:16px;font-weight:800;color:#ffe2a0;text-shadow:0 1px 3px #000;white-space:nowrap;max-width:calc(100vw - 32px);box-sizing:border-box;overflow:hidden;text-overflow:ellipsis}
#fd-end .fd-cap[hidden],#fd-end .fd-captip[hidden]{display:none}
#fd-end .fd-cap svg{width:22px;height:22px;flex:none}
#fd-end .fd-cap.away{color:#e9dcc0;font-weight:700}
#fd-end .fd-captip{margin:-4px 0 10px;padding:2px 10px;border-radius:12px;background:#0008;font-size:13px;color:#f3ecd8;text-shadow:0 1px 3px #000;white-space:nowrap;max-width:calc(100vw - 32px);box-sizing:border-box;overflow:hidden;text-overflow:ellipsis}
`
/** 감은 밧줄 한 다발 (금빛 · 매듭 · 엇갈린 고리 둘 · 늘어진 끝) — 끝 상자의 사로잡기 줄 · 전장의 적장 머리 위 표지(mainFlagMarks drawCapMark)와 같은 꼴·같은 수 */
const ROPE_D = 'M12 1 Q10 4 12 6.5 M19 13.5 A8 5 0 1 1 3 13.5 A8 5 0 1 1 19 13.5 M20.5 15.5 A7.5 4.6 0 1 1 5.5 15.5 A7.5 4.6 0 1 1 20.5 15.5 M18 18.5 Q20 21 18.5 23'
const ROPE = `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${ROPE_D}" stroke="#2a1a08" stroke-width="4"/><path d="${ROPE_D}" stroke="#ffd27a" stroke-width="2.2"/><path d="${ROPE_D}" stroke="#a8742a" stroke-width=".9" stroke-dasharray="2.2 1.1"/><rect x="10" y="6" width="4" height="3" fill="#8a5a22" stroke="#2a1a08"/></svg>`

/**
 * 결과 판 숫자가 0 에서 차오르게: 정수 CSS 변수(--fd-n)를 등록해 CSS 애니메이션으로만 센다 (타이머·rAF 없음 · 숨은 탭에서는 안 돈다).
 * 등록을 못 하는 브라우저는 숫자를 그대로 쓴다.
 */
const COUNT_OK = ((): boolean => {
  try { globalThis.CSS.registerProperty({ name: '--fd-n', syntax: '<integer>', inherits: false, initialValue: '0' }); return true }
  catch { const css = globalThis.CSS; return typeof css !== 'undefined' && typeof css.registerProperty === 'function' && css.supports('counter-reset', 'fdn var(--fd-n)') }
})()

/** 작은 칼 (곧은 날 · 코등이 · 자루) — 칼 든 대가 없다는 표시 */
const SWORD = '<svg viewBox="0 0 16 16"><path d="M8 1 L9.2 3 V10 H6.8 V3 Z" fill="#f3ecd8" stroke="#1a1208" stroke-width=".8"/><rect x="4.5" y="10" width="7" height="1.6" fill="#c9a24a" stroke="#1a1208" stroke-width=".6"/><rect x="7.2" y="11.6" width="1.6" height="3.2" fill="#6b4a2a" stroke="#1a1208" stroke-width=".5"/></svg>'

/** mvp: 시험판(?mvp) — 멈춤 곁에 빠르기 단추 셋(⏸ ▶ ▶▶) · 위 막대 둘 바깥에 사기 그림(북 깃) */
export function mountHud(root: HTMLElement, h: HudHandlers, base = '', mvp = false, campaign = false, endButton: Key = 'field.again'): Hud {
  const style = document.createElement('style')
  style.textContent = CSS + WINFX_CSS
  document.head.append(style)
  const hud = document.createElement('div')
  hud.id = 'fd-hud'
  hud.innerHTML = `<button id="fd-zoom" type="button"></button><button id="fd-pause" type="button"></button>${mvp ? `<span class="fd-spd">${['pause', 'play', 'fast'].map((g, i) => `<button type="button" data-spd="${i}" aria-pressed="false" aria-label="${t(`field.spd.${i}` as Key)}"><i class="fd-speed-icon ${g}" aria-hidden="true"></i></button>`).join('')}</span>` : ''}<button id="fd-helpbtn" type="button" aria-label="?">?</button><span style="flex:1"></span><button id="fd-again" type="button"></button>`
  const edge = document.createElement('div')
  edge.id = 'fd-edge'
  // 막대 둘: 우리는 왼쪽 끝에서 · 적은 오른쪽 끝에서 줄어든다 (잔상 gh 가 채움 fill 뒤에 있다) · 바깥 끝에 편 사기 %
  const standard = (side: 0 | 1): string => {
    if (!mvp) return ''
    const icon = flagIcon(fieldNations[side])
    const label = t(side === 0 ? 'lab.ours' : 'lab.foe')
    return `<img class="fd-mor" src="${base}${icon ? `icon/${icon}.png` : cmdIcon('rally')}" alt="${label}" title="${label}">`
  }
  edge.innerHTML = `${standard(0)}<b class="fd-p0"></b><span class="fd-side fd-s0"><i class="gh"></i><i class="fill"></i><b class="fd-bl" hidden>${SWORD}<span></span></b></span><span class="fd-vs">${t('field.mvp.morale')}</span><span class="fd-side fd-s1"><i class="gh"></i><i class="fill"></i><b class="fd-bl" hidden>${SWORD}<span></span></b></span><b class="fd-p1"></b>${standard(1)}`
  const end = document.createElement('div')
  end.id = 'fd-end'; end.hidden = true
  end.innerHTML = `<div><h2 id="fd-endtext"></h2><p class="l1" id="fd-l1"></p><p class="l2" id="fd-l2"></p><div class="fd-big3" id="fd-big3" hidden></div><div class="st" id="fd-endstats"></div><p class="cz" id="fd-why"></p><div class="fd-nx" id="fd-nx"></div><p class="fd-cap" id="fd-cap" hidden></p><p class="fd-captip" id="fd-captip" hidden></p><div class="fd-end-actions"><button id="fd-cap-try" type="button" hidden></button><button id="fd-again2" type="button"></button></div></div>`
  const objective=document.createElement('div')
  objective.id='fd-objective';objective.hidden=true

  const flourish = document.createElement('div')
  flourish.className = 'ap'
  flourish.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:5'
  end.style.zIndex = '6'
  const logo = base + 'ui/win-logo.png'
  warmWinLogos(logo)
  void document.fonts.load('400 100px "East Sea Dokdo"', '승리 대승 패배 대패').catch(() => {})
  root.append(edge, hud, flourish, end,objective)
  const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement
  const q = (sel: string): HTMLElement => edge.querySelector(sel) as HTMLElement
  const zoom = $('fd-zoom'), pause = $('fd-pause'), again = $('fd-again'), again2 = $('fd-again2')
  const bars = [q('.fd-s0'), q('.fd-s1')] as const
  const fills = [q('.fd-s0 .fill'), q('.fd-s1 .fill')] as const
  const ghosts = [q('.fd-s0 .gh'), q('.fd-s1 .gh')] as const
  const pcts = [q('.fd-p0'), q('.fd-p1')] as const
  /** 칼 그림 (칼 든 대가 다 달아난 편 막대 위 · 무너지기까지 남은 초) · 직전 남은 초(-1 안 뜸) */
  const blades = [q('.fd-s0 .fd-bl'), q('.fd-s1 .fd-bl')] as const
  const bladeLeft = [-1, -1]
  const endText = $('fd-endtext'), endL1 = $('fd-l1'), endL2 = $('fd-l2'), endWhy = $('fd-why'), endStats = $('fd-endstats'), endBig = $('fd-big3')
  const endCap = $('fd-cap'), endCapTip = $('fd-captip')
  const capTry = $('fd-cap-try')
  let capKey = ''
  zoom.hidden = true // 시제품: 확대 단추는 뺀다 (51 §2) · 장수 따라가기 한 가지 배율
  again.textContent = t('field.again')
  again.hidden = campaign
  again2.textContent = t(endButton)
  pause.hidden = mvp
  pause.textContent = t('field.pause')
  let armUntil = 0
  let goldUntil = 0
  let breakSeen = -1
  /** 편마다 직전 편 사기 · 잔상 길이 · 잔상이 줄기 시작할 때(0 = 안 기다림) · 문턱 곁에 있었나 */
  const prevMor = [-1, -1], ghostLen = [1000, 1000], ghostAt = [0, 0], wasNear = [false, false]
  /** 날아든 「+N」 이 닿아 막대가 옅은 파랑으로 빛나는 끝 시각 */
  const upUntil = [0, 0]
  const prevBy: Record<Cause, number>[] = [{ arrows: 0, melee: 0, flank: 0, hero: 0, domino: 0, push: 0 }, { arrows: 0, melee: 0, flank: 0, hero: 0, domino: 0, push: 0 }]
  /** 그 편에 이번에 가장 크게 더해진 까닭 (조각에 같이 떨어뜨린다) */
  const newCause = (m: VModel, side: 0 | 1): Cause | null => {
    const now = m.stats.moraleBy[side], was = prevBy[side]!
    let best: Cause | null = null, bv = 0
    for (const c of CAUSES) { const d = now[c] - was[c]; if (d > bv) { bv = d; best = c } }
    for (const c of CAUSES) was[c] = now[c]
    return best
  }
  /** 막대 안의 자리(천분율 · 그 편 막대가 차오르는 쪽 끝에서) → edge 안의 x */
  const xOf = (side: 0 | 1, len: number): number => {
    const r = bars[side].getBoundingClientRect(), o = edge.getBoundingClientRect()
    return r.left - o.left + (side === 0 ? r.width * len / 1000 : r.width * (1 - len / 1000))
  }
  const restart = (el: HTMLElement, cls: string): void => { el.classList.remove('sh', 'sh2', 'near'); void el.offsetWidth; el.classList.add(cls) }
  const chip = (side: 0 | 1, len: number, big: boolean, cause: Cause | null = null, delay = 0): void => {
    const c = document.createElement('i')
    c.className = `chip ${side === 0 ? 'a' : 'b'}${big ? ' big' : ''}${cause !== null ? ' pic' : ''}`
    if (cause !== null) c.innerHTML = `<img src="${base}${CAUSE_ICON[cause]}" alt="">`
    if (delay > 0) c.style.animationDelay = `${delay}ms`
    c.style.left = `${Math.round(xOf(side, len) - 4)}px`
    edge.append(c)
    c.addEventListener('animationend', () => c.remove())
    restart(bars[side], 'sh')
  }
  /** 한 번에 크게 깎이면 그 편 막대에서 깎인 몫(from → to)이 덩어리째 떨어진다 */
  const chunk = (side: 0 | 1, from: number, to: number): void => {
    const r = bars[side].getBoundingClientRect(), o = edge.getBoundingClientRect()
    const x0 = xOf(side, side === 0 ? to : from), w = Math.abs(from - to) * r.width / 1000
    const c = document.createElement('i')
    c.className = `chunk ${side === 0 ? 'a' : 'b'}`
    c.style.left = `${Math.round(x0)}px`
    c.style.top = `${Math.round(r.top - o.top)}px`
    c.style.width = `${Math.max(4, Math.round(w))}px`
    c.style.setProperty('--r', `${side === 0 ? -16 : 16}deg`)
    edge.append(c)
    c.addEventListener('animationend', () => c.remove())
    restart(bars[side], 'sh2')
  }
  zoom.addEventListener('click', () => h.onZoom())
  pause.addEventListener('pointerdown', e => { e.preventDefault(); h.onPause() })
  $('fd-helpbtn').addEventListener('click', () => h.onHelp())
  again.addEventListener('click', () => {
    h.onAgain() // 확인 상자 없이 곧바로 새 판
  })
  again2.addEventListener('click', () => h.onAgain())
  capTry.addEventListener('click', () => { if (!capTry.hidden) h.onCapture() })
  hud.addEventListener('click', e => { const b = (e.target as HTMLElement).closest('[data-spd]') as HTMLElement | null; if (b !== null) h.onSpeed?.(Number(b.dataset['spd']) as 0 | 1 | 2) })
  const nx = $('fd-nx')
  nx.addEventListener('click', e => { const el = (e.target as HTMLElement).closest('[data-nl]') as HTMLElement | null; if (el !== null) h.onNext(Number(el.dataset['nl'])) })
  let nxKey = ''
  let key = ''
  /** 결과 판 큰 숫자 칸 (같은 숫자면 다시 안 그린다 — 차오르는 움직임이 처음부터 다시 돌지 않게) */
  let bigKey = ''
  /** 큰 숫자 하나: 낱말은 숫자 문장(「쓰러뜨린 적 {n}명」)을 숫자 자리에서 갈라 위 이름 · 뒤 단위로 쓴다 (말뭉치는 그대로) */
  const bigNum = (k: Key, n: number, i: number): string => {
    const [head = '', tail = ''] = t(k, { n: '\u0001' }).split('\u0001')
    const unit = tail.trim() === '' ? '' : `<small>${tail.trim()}</small>`
    const delay = `--fd-cd:calc(var(--fd-ed,0ms) + var(--fd-pop,320ms) + ${i * P.field.endCountGapMs}ms);--fd-cms:${P.field.endCountMs}ms`
    return COUNT_OK
      ? `<span class="fd-n"><i>${head.trim()}</i><b class="fd-cnt" style="--fd-to:${Math.max(0, Math.round(n))};${delay}">${unit}</b></span>`
      : `<span class="fd-n"><i>${head.trim()}</i><b>${n.toLocaleString()}${unit}</b></span>`
  }

  return {
    setZoom(level) { zoom.textContent = t(`field.zoom.${level}` as Key); zoom.classList.toggle('on', level > 0) },
    setPaused(p) { pause.textContent = t(p ? 'field.resume' : 'field.pause'); pause.classList.toggle('on', p) },
    setSpeed(n) {
      for (const b of hud.querySelectorAll<HTMLElement>('[data-spd]')) {
        const on = Number(b.dataset['spd']) === n
        b.classList.toggle('on', on)
        b.setAttribute('aria-pressed', String(on))
      }
    },
    hide(hidden) { hud.hidden = hidden; edge.hidden = hidden; objective.style.display=hidden?'none':'' },
    sync(m, fx) {
      const site = m.objective
      objective.hidden = !site || m.end !== null
      if (site && !objective.hidden) {
        const role = site.side === 0 ? 'defend' : 'attack'
        const progress = Math.floor(site.progress*100)
        const action = t(`field.site.${role}.${site.status}`, { seconds:P.field.captureSec, p:progress })
        let opening = ''
        if (m.raid) {
          const sleeping = m.squads.filter(q => q.side === m.raid!.defender && q.sleeping && q.men > 0)
          opening = t(sleeping.length ? 'field.site.sleep' : 'field.site.alert', {n:sleeping.length}) + ' · '
        }
        const label = opening + action + ' · ' + t('field.site.clock',{s:Math.ceil(site.left)})
        if (objective.textContent !== label) objective.textContent = label
        objective.dataset.status = site.status
      }
      const thr = P.realm.tacBreakMorale * 1000
      for (const side of [0, 1] as const) {
        const mor = m.morale[side], len = barOf(mor), was = prevMor[side]!
        if (was >= 0) {
          const drop = was - mor
          // 한 번에 크게 깎이면 깎인 몫이 덩어리째 · 조금 깎이면 그 까닭 그림 조각 하나
          if (drop >= P.field.chunkPermille) chunk(side, barOf(was), len)
          if (drop > P.field.chipDropPermille) chip(side, len, drop >= P.field.chipDropPermille * 3, newCause(m, side))
        }
        prevMor[side] = mor
        if (len >= ghostLen[side]!) { ghostLen[side] = len; ghostAt[side] = 0 } else if (ghostAt[side] === 0) ghostAt[side] = performance.now()
        // 문턱 위 standAbovePermille 안: 우리 막대는 붉게 뛰고 · 적 막대는 들어오는 순간 희게 번쩍이며 떤다 (기회)
        const near = mor >= thr && mor < thr + P.field.standAbovePermille
        if (side === 0) bars[0].classList.toggle('danger', near)
        else if (near && !wasNear[1]) restart(bars[1], 'near')
        wasNear[side] = near
      }
      // 칼 든 대가 다 달아났다: 막대 위에 칼 그림과 남은 초 · 우리 편은 붉게 뛰고 · 적 편은 뜨는 순간과 bladeDrumSec 아래로 올 때 희게 번쩍 (다시 서면 걷힌다)
      for (const side of [0, 1] as const) {
        const left = bladeLeftOf(m, side), was = bladeLeft[side]!
        if (left === was) continue
        bladeLeft[side] = left
        blades[side].hidden = left < 0
        ;(blades[side].lastElementChild as HTMLElement).textContent = left < 0 ? '' : String(left)
        if (side === 0) bars[0].classList.toggle('blade', left >= 0)
        else if (left >= 0 && (was < 0 || (left < P.field.bladeDrumSec && was >= P.field.bladeDrumSec))) restart(bars[1], 'near')
      }
      // 편이 무너지면 그 편 막대에 조각 여럿이 차례로 떨어진다
      if (fx !== undefined && fx.breakSide >= 0 && breakSeen !== fx.breakSide) {
        breakSeen = fx.breakSide
        for (let i = 0; i < 8; i++) chip(fx.breakSide as 0 | 1, 980 - i * 120, true, null, i * 60)
      }
      if (fx !== undefined && fx.gold) { goldUntil = performance.now() + P.field.goldFlashMs; bars[0].classList.add('gold'); bars[1].classList.add('gold') }
      const k = `${m.morale[0]}|${m.morale[1]}|${ghostLen[0]}|${ghostLen[1]}`
      if (k === key) return
      key = k
      for (const side of [0, 1] as const) {
        pcts[side].textContent = `${barPct(m.morale[side])}%` // 막대가 빈 만큼 0 · 무너짐이 0
        fills[side].style.width = `${barOf(m.morale[side]) / 10}%`
        ghosts[side].style.width = `${ghostLen[side]! / 10}%`
      }
    },
    fly(x, y, n, side) {
      const el = document.createElement('b')
      el.className = `fd-fly${side === 1 ? ' b' : ''}`
      el.textContent = `+${n}`
      el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`
      root.append(el)
      const r = root.getBoundingClientRect(), b = bars[side].getBoundingClientRect()
      const len = barOf(Math.max(0, prevMor[side]!))
      const tx = b.left - r.left + (side === 0 ? b.width * len / 1000 : b.width * (1 - len / 1000)), ty = b.top - r.top - 4
      // 그 대 위에서 잠깐 떠 있다가 막대로 날아간다 · 닿으면 막대가 옅은 파랑으로 한 번 빛난다
      setTimeout(() => { el.style.transform = `translate(${Math.round(tx - 10)}px,${Math.round(ty)}px) scale(.7)`; el.style.opacity = '.4' }, P.field.flyHoldMs)
      el.addEventListener('transitionend', () => { if (el.isConnected) { el.remove(); restart(bars[side], 'sh'); bars[side].classList.add('up'); upUntil[side] = performance.now() + P.field.goldFlashMs } })
    },
    showEnd(m, stats, why, next, line, cap) {
      if (m === null || m.end === null) { if (!end.hidden) flourish.replaceChildren(); end.hidden = true; nxKey = ''; bigKey = ''; capKey = ''; endCap.hidden = true; capTry.hidden = true; endCapTip.hidden = true; return }
      // 사로잡기 한 줄 — 같은 값이면 다시 안 쓴다 (밧줄 그림 · 붙었으면 확률 % · 빠져나갔으면 귀띔)
      const ck = cap === undefined ? '' : cap.kind === 'away' ? `away${cap.tip ? 1 : 0}` : `${cap.kind}${cap.pct}`
      if (ck !== capKey) {
        capKey = ck
        capTry.hidden = cap?.kind !== 'near'
        capTry.innerHTML = cap?.kind === 'near' ? ROPE + '<span>' + t('field.cap.try', { n: cap.pct }) + '</span>' : ''
        again2.textContent = t(cap?.kind === 'near' ? 'field.cap.release' : endButton)
        endCap.hidden = cap === undefined || cap.kind === 'near'
        endCap.classList.toggle('away', cap?.kind === 'away')
        endCap.innerHTML = cap === undefined ? '' : ROPE + `<span>${t(cap.kind === 'away' ? 'field.cap.away' : cap.kind === 'sure' ? 'field.cap.sure' : 'field.cap.near', cap.kind === 'away' ? {} : { n: cap.pct })}</span>`
        endCapTip.hidden = cap?.kind !== 'away' || !cap.tip
        endCapTip.textContent = endCapTip.hidden ? '' : t('field.cap.tip')
      }
      if (end.hidden) {
        const grade = fieldGrade(m.winner,m.end,m.squads,m.morale)
        const keys = {rout:'war.openwar.1',win:'war.openwar.2',routed:'war.openwar.3',lose:'war.openwar.4',draw:'field.end.draw'} as const
        const title = t(keys[grade])
        endText.textContent = title
        // 큰 승리·패배 그림(winfx)이 걷힐 때 결과 판이 들어온다 (비김·전역 복귀는 곧바로) · 진 판은 붉은 글자에 빛 없음
        end.classList.toggle('lose', m.winner === 1)
        end.classList.toggle('draw', grade === 'draw')
        end.style.setProperty('--fd-ed', `${campaign || grade === 'draw' ? 0 : P.field.endCardDelayMs}ms`)
        end.style.setProperty('--fd-pop', `${P.field.endPopMs}ms`)
        end.hidden = false
        if (grade !== 'draw') flourish.innerHTML = winFxHtml(title,'',0,m.winner === 1,true,grade === 'rout' || grade === 'routed',logo)
      }
      // 1줄: 어떻게 갈렸나 · 두 편 사기 · 2줄: 아깝다(진 판: 적 무너짐까지) · 남은 몫(이긴 판: 우리 무너짐까지)
      const mor = why?.morale ?? m.morale
      const thr = P.realm.tacBreakMorale * 1000
      // 사기로 끝났는데 진 편 사기가 문턱 위였으면 칼 든 대가 다 달아나서 무너진 판이다 (엔진 breakNoBladesSec · sideBreak n 2)
      const loser = m.winner === 0 ? 1 : 0
      const kind = m.end === 'morale' && m.winner >= 0 && mor[loser] >= thr ? 'blades' : m.end
      const how = kind === 'capture' ? 'field.endwhy.capture' : kind === 'held' ? 'field.endwhy.held' : kind === 'morale' || kind === 'men' || kind === 'blades' ? `field.res.head.${m.winner === 0 ? 'win' : 'lose'}.${kind}` : 'field.endwhy.time'
      endL1.textContent = `${t(how as Key)} · ${t('field.res.pair', { a: barPct(m.morale[0]), b: barPct(m.morale[1]) })}`
      // 이긴 편의 막대에 남은 몫 (위 막대 숫자와 같은 식) · 환산은 그 편 사기가 문턱까지 남은 몫
      const g = Math.max(0, m.morale[m.winner === 0 ? 0 : 1] - thr), gap = barPct(m.morale[m.winner === 0 ? 0 : 1])
      // 진 판: 적 무너짐까지 N%p · 가장 적게 드는 수 (한도 안일 때만)
      const nm = m.winner === 1 ? nearMissOf(g, next?.shout ?? false) : null
      const mv = nm === null ? '' : ` · ${t('field.res.move', { name: t(nm.move === 'charge' ? 'field.i.charge' : nm.move === 'flank' ? 'war.cmdName.flank' : 'war.artName.shout'), n: nm.n })}`
      endL2.textContent = m.winner < 0 ? '' : t(m.winner === 0 ? 'field.res.gap.win' : 'field.res.gap.lose', { n: gap }) + mv
      // 다음 판: 다음 적의 진 그림 · 우리 진 셋 (누르면 곧바로 시작)
      const nk = next === undefined ? '' : String(next.foe)
      if (nk !== nxKey) {
        nxKey = nk
        nx.hidden = next === undefined
        nx.innerHTML = next === undefined ? '' : `<span class="fd-nxfoe">${lineSvg(next.foe, 'var(--fd-side-1)')}<span>${t('field.res.next')} ${t(`field.line.${next.foe}` as Key)}</span></span>` + [0, 1, 2].map(i => `<button class="fd-nxl" type="button" data-nl="${i}">${lineSvg(i)}<b>${t(`field.line.${i}` as Key)}</b></button>`).join('')
      }
      const sp = (k: Key, n: number): string => `<span>${t(k, { n: n.toLocaleString() })}</span>`
      // 큰 숫자 셋 (쓰러뜨린 적 · 잃은 병사 · 다시 선 대): 0 에서 차례로 차오른다 · 나머지는 작은 글로
      const big = stats === undefined ? '' : ([['field.res.killed', stats.killed], ['field.res.lost', stats.lost], ['field.res.regroup', stats.regroup ?? 0]] as const)
        .map(([k, n], i) => bigNum(k, n, i)).join('')
      if (big !== bigKey) { bigKey = big; endBig.innerHTML = big; endBig.hidden = big === '' }
      endStats.innerHTML = stats === undefined ? '' : (stats.flank > 0 ? sp('field.res.flank', stats.flank) : '') + (stats.art > 0 ? sp('field.res.art', stats.art) : '')
        + ((stats.stand ?? 0) > 0 ? sp('field.res.stand', stats.stand ?? 0) : '')
        + ((stats.grit ?? 0) > 0 ? sp('field.res.grit', stats.grit ?? 0) : '') + ((stats.bash ?? 0) > 0 ? sp('field.res.bash', stats.bash ?? 0) : '')
      const top = why === undefined ? null : topCause(why.by)
      endWhy.textContent = line !== undefined ? line : top === null || why === undefined ? '' : t(`field.cause.${why.won ? 'win' : 'lose'}.${top}` as Key)
      // 문장은 한 줄: 무엇이 먹혔나(있으면) · 없으면 어떻게 갈렸나
      endL1.hidden = endWhy.textContent !== ''
      // 본편(전역)에서 연 전장 — 끝나면 옛 전투처럼 큰 「승리·패배」 한 방 + 복귀 단추만. 사기·막대·쓰러뜨린 수 같은 시험장 정보와
      // 위 막대·미니맵·깃발 줄은 걷는다 (형 11-30: "ui 여전히 꼬이면서 불필요한 게임 종료정보들있음. 이거 기존전투에서 어떻게 잘 해결했던거같은데")
      if (campaign) {
        endText.textContent = ''; endL1.textContent = ''; endL2.textContent = ''; endStats.innerHTML = ''; endWhy.textContent = ''
        nx.hidden = true
        document.body.classList.add('fd-campend')
      }
    },
    frame(nowMs) {
      const now = performance.now()
      if (goldUntil > 0 && now >= goldUntil) { goldUntil = 0; bars[0].classList.remove('gold'); bars[1].classList.remove('gold') }
      for (const side of [0, 1] as const) {
        if (upUntil[side]! > 0 && now >= upUntil[side]!) { upUntil[side] = 0; bars[side].classList.remove('up') }
        // 잔상: 깎인 뒤 hudGhostMs 동안 그 자리에 남았다가 지금 길이로 줄어든다
        if (ghostAt[side]! > 0 && now - ghostAt[side]! >= P.field.hudGhostMs) { ghostAt[side] = 0; ghostLen[side] = barOf(prevMor[side]!); ghosts[side].style.width = `${ghostLen[side]! / 10}%` }
      }
      if (armUntil > 0 && nowMs >= armUntil) { armUntil = 0; again.className = ''; again.textContent = t('field.again') }
    },
  }
}
