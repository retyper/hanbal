/**
 * 활을 쏘는 판(산적·해적 막기 · 활쏘기 겨루기)의 틀 한 벌 — 본편 카드 틀과 단추, 열전 알림 띠와 셈 띠, 성공·실패 도장.
 * 막기 판에만 입혀 두었더니(형 11-17 「UI만 에셋 씌우고 체력창 제대로」) 겨루기 판이 다른 게임처럼 보였다 (12-26).
 * 규칙은 모두 #night-ui 안에만 걸린다. 판마다 다른 것(체력창 · 고르기)은 그 판의 파일에 둔다.
 */
import { lang } from '../i18n/index.ts'

export const KIT_ART = (import.meta.env?.BASE_URL ?? '/') + 'realm/'
export const KIT = {
  frame: `${KIT_ART}ui/frame-panel.png?v=3`,
  btn: `${KIT_ART}ui/btn-dark.png?v=2`,
  btnOn: `${KIT_ART}ui/btn-gold.png?v=2`,
  banner: `${KIT_ART}raid/ui/banner.png`,
  badge: `${KIT_ART}raid/ui/badge-bronze.png`,
  ring: `${KIT_ART}ui/ring-portrait.png`,
  arrows: `${KIT_ART}icon/good-arrow-bundle.png`,
} as const
/** 성공 · 실패 도장 — 영어 화면에서는 영어 글자 도장 */
export const stampImg = (ok: boolean): string => `${KIT_ART}fx/stamp-${ok ? 'ok' : 'fail'}${lang() === 'en' ? '-en' : ''}.png`
export const kitImg = (src: string, cls = ''): string => `<img${cls === '' ? '' : ` class="${cls}"`} src="${src}" alt="" draggable="false">`

export const kitCss = (): string => `
#night-ui { position: fixed; inset: 0; pointer-events: none; container-type: size; font: 15px/1.45 system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; color: #efe6d2; }
#night-ui [hidden] { display: none !important; }
#night-ui .card { pointer-events: auto; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(92%, 440px); max-height: 94%; overflow-y: auto; box-sizing: border-box; padding: 10px 14px 12px;
  border: 12px solid transparent; border-image: url(${KIT.frame}) 118 / 12px stretch; background: #1d1610f2 padding-box; box-shadow: 0 16px 40px #000c; text-align: center; }
#night-ui h1 { font-family: 'Gowun Batang', serif; font-size: 26px; line-height: 1.25; margin: 2px 0 6px; color: #f0c86a; text-shadow: 0 2px 0 #000; }
#night-ui p { margin: 6px 0; color: #d8ccb2; }
#night-ui .mute { color: #a39a88; font-size: 13px; }
#night-ui .rules { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin: 10px 0 4px; }
#night-ui .rules > div { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 4px 2px 6px; border: 8px solid transparent; border-image: url(${KIT.btn}) 30 33 fill / 8px 10px stretch; font-size: 13px; line-height: 1.3; color: #d8ccb2; }
#night-ui .rules span { display: flex; align-items: center; gap: 2px; font: 800 20px/1 system-ui, sans-serif; color: #fff4dc; text-shadow: 0 1px 0 #000; }
#night-ui .rules img { width: 40px; height: 40px; object-fit: contain; }
#night-ui .btns { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-top: 12px; }
#night-ui button { font: inherit; font-size: 16px; min-height: 48px; padding: 2px 22px; box-sizing: border-box; border: 9px solid transparent; border-image: url(${KIT.btn}) 30 33 fill / 9px 12px stretch;
  background: none; color: #efe3c6; text-shadow: 0 1px 2px #000c; cursor: var(--cur-ptr, pointer); -webkit-tap-highlight-color: transparent; }
#night-ui button.on { border-image: url(${KIT.btnOn}) 30 35 fill / 9px 12px stretch; color: #2a1606; font-weight: 800; text-shadow: 1px 1px 0 #f7dc9a; }
#night-ui button:active { transform: scale(0.94); }
#night-ui .quit { pointer-events: auto; position: absolute; right: max(8px, env(safe-area-inset-right)); top: max(6px, env(safe-area-inset-top)); min-height: 40px; padding: 0 14px; font-size: 14px; }
/* 물결 — 가운데 위 띠 (열전 알림 띠) */
#night-ui .waves { position: absolute; left: 50%; top: max(4px, env(safe-area-inset-top)); transform: translateX(-50%); height: 44px; box-sizing: border-box; display: flex; align-items: center; gap: 6px; padding: 0 4px;
  border-style: solid; border-color: transparent; border-width: 0 49px; border-image: url(${KIT.banner}) 0 115 fill / 0 49px stretch; }
#night-ui .waves i { width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-sizing: border-box; font: 800 14px/1 system-ui, sans-serif; font-style: normal;
  color: #ffffff80; background: #00000066; border: 2px solid #c9a46a77; }
#night-ui .waves i.done { background: linear-gradient(#ffe39a, #d9a640); border-color: #fff0c0; color: #2a1606; }
#night-ui .waves i.now { background: #fff4dc; border-color: #fff; color: #2a1606; animation: pir-blink 0.9s ease-in-out infinite alternate; }
/* 알림 — 열전 알림 띠 위 큰 글자 */
#night-ui .banner { position: absolute; left: 50%; top: 31%; width: min(84%, 480px); margin-left: calc(min(84%, 480px) / -2); box-sizing: border-box; padding: 4px 6px; text-align: center;
  border-style: solid; border-color: transparent; border-width: 0 58px; border-image: url(${KIT.banner}) 0 115 fill / 0 58px stretch;
  font-family: 'Gowun Batang', serif; font-size: 32px; line-height: 1.35; font-weight: 800; color: #fff4dc; text-shadow: 0 2px 0 #000, 0 0 12px #000; animation: pir-banner 1.6s ease-out forwards; }
#night-ui .banner.red { color: #ff8a6a; }
/* 끝 — 도장 · 셈 띠 (열전 결과 띠 badge) */
#night-ui .end .stamp { display: block; width: 128px; margin: 0 auto 2px; animation: pir-stamp 0.45s cubic-bezier(.3, 1.5, .5, 1) both; }
#night-ui .end.won h1 { color: #8fd07a; }
#night-ui .end.lost h1 { color: #e08a74; }
#night-ui .end.perfect h1 { color: #ffd36a; }
#night-ui .stats { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 8px 0 2px; }
#night-ui .stats span { display: inline-flex; align-items: center; gap: 6px; padding: 0 8px; border: 10px solid transparent; border-image: url(${KIT.badge}) 35 fill / 10px stretch; font-size: 13px; color: #e8dcc0; }
#night-ui .stats img { width: 24px; height: 24px; object-fit: contain; }
#night-ui .stats b { font: 800 16px/1 system-ui, sans-serif; color: #ffd36a; font-variant-numeric: tabular-nums; }
@keyframes pir-blink { from { opacity: 0.45 } to { opacity: 1 } }
@keyframes pir-pop { 0% { transform: scale(1.5) } 100% { transform: none } }
@keyframes pir-stamp { 0% { transform: scale(2.4) rotate(-8deg); opacity: 0 } 60% { transform: scale(0.94) rotate(-3deg); opacity: 1 } 100% { transform: rotate(-3deg) } }
@keyframes pir-banner { 0% { transform: scale(1.6); opacity: 0 } 15% { transform: scale(1); opacity: 1 } 75% { opacity: 1 } 100% { opacity: 0 } }
/* PC 큰 화면 — 폰에 맞춘 크기 그대로면 글과 얼굴이 작다. 스팀 판은 창을 키워 게임이 보는 높이가 864 다 (appstyle 의 PC 규칙과 같은 사정) */
@media (min-width: 1100px) and (min-height: 620px) { #night-ui > * { zoom: 1.25; } }
@media (min-width: 1400px) and (min-height: 800px) { #night-ui > * { zoom: 1.5; } }
@media (min-width: 1800px) and (min-height: 1000px) { #night-ui > * { zoom: 1.75; } }
/* 낮은 화면(눕힌 작은 폰 375px) — 카드의 단추가 아래로 잘리지 않게 */
@container (max-height: 400px) {
  #night-ui .card { padding: 2px 12px 6px; max-height: 98%; }
  #night-ui h1 { font-size: 22px; margin: 0 0 2px; }
  #night-ui p { margin: 3px 0; line-height: 1.35; }
  #night-ui .mute { font-size: 12px; line-height: 1.35; }
  #night-ui .rules { margin: 5px 0 2px; }
  #night-ui .rules > div { padding: 0 2px 2px; font-size: 12px; line-height: 1.2; }
  #night-ui .rules img { width: 32px; height: 32px; }
  #night-ui .btns { margin-top: 5px; }
  #night-ui button { min-height: 44px; }
  #night-ui .stats { gap: 4px; margin: 4px 0 0; }
  #night-ui .stats span { padding: 0 4px; border-width: 8px; gap: 4px; }
}
`
