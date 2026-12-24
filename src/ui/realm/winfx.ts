import { HAPTICS } from '../../tune/params.ts'
import { haptics } from '../haptics.ts'
import { lang, t as tr } from '../../i18n/index.ts'

/** 싸움 로고의 주소 — 대승은 다른 그림 · 영어 화면은 영어 그림. 판 끝 로고(game-win-*)는 영어 그림이 없어 null (글자로 쓴다) */
function winLogoSrc(logo: string, great: boolean): string | null {
  if (!logo.endsWith('/win-logo.png')) return lang() === 'en' ? null : logo
  return logo.replace('win-logo.png', `${great ? 'great-' : ''}win-logo${lang() === 'en' ? '-en' : ''}.png`)
}
/**
 * 이겼다 · 졌다 — 화면 가운데 큰 글자가 쾅 박히고 금빛 불티가 낱낱이 튄다 (형 10-23: "승리하면 햅틱이랑 로고가 막 파방 하는 거랑 이펙트 튀는 거")
 *
 * 싸움 하나를 이겼을 때(battlefield)와 판을 끝냈을 때(front 끝 화면)가 같이 쓴다. 불티는 한 알씩 따로 난다 — 덩어리 그림을 흔들지 않는다.
 * 빛살(햇살)·붉은 동그라미는 쓰지 않는다 — 일장기처럼 읽힌다.
 */

/** 폰 — 한꺼번에 움직이는 조각이 많으면 깜빡인다 (형 10-31) · 조각 수를 반 아래로 */
const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
/** 불티 수 — 한 번 터질 때 (두 번 터진다) */
const SPARKS = PHONE ? 24 : 56
/** 떨어지는 금박 수 */
const FLAKES = PHONE ? 12 : 26

/** 0..1 — 자리마다 늘 같은 값 (화면 꾸밈이라 판정과 상관없다) */
const hash = (i: number, k: number): number => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/**
 * 큰 글자 한 벌 — word 는 '승리' · '대승' · '패배' · '대패', sub 는 그 밑의 한 줄.
 * delay(초) 뒤에 터진다 (CSS 변수 --wd). 넷이 저마다 다르다 (형 10-23: "승리 패배 대승 대패 연출이 각각 다르겠지?"):
 *   승리 — 금빛 글자가 박히고 불티가 한 번 · 테 하나 · 금박 조금
 *   대승 — 화면이 쿵 흔들리고 불티가 세 번 · 테 둘 · 금박이 쏟아진다
 *   패배 — 글자가 무겁게 내려앉고 화면 빛이 잿빛으로 식는다 · 재가 날린다
 *   대패 — 글자가 박히자마자 쩍 갈라지고, 붉고 어둡게 가라앉는다 · 재가 많이
 */
/**
 * 로고 그림을 미리 받아 풀어 둔다 — 대승 그림(1MB 가까움)은 드물게 나와 늘 처음 받는 중에 쾅이 시작돼 한 번 깜빡였다 (형 11-03: "대승 나올 때 잠깐 깜빡")
 * 싸움 화면이 열릴 때 부른다. 한 주소에 한 번
 */
const warmed = new Map<string, HTMLImageElement>()
export function warmWinLogos(logo: string): void {
  for (const src of [winLogoSrc(logo, false), winLogoSrc(logo, true)]) {
    if (src === null || warmed.has(src)) continue
    const img = new Image()
    img.src = src
    img.decode?.().catch(() => { /* 못 풀면 그냥 늦게 뜬다 */ })
    warmed.set(src, img)
  }
}

export function winFxHtml(word: string, sub: string, delay: number, lose = false, brief = false, big = false, logo = ''): string {
  let h = `<div class="winfx${lose ? ' lose' : ''}${big ? ' big' : ''}${brief ? ' brief' : ''}" style="--wd:${delay}s" aria-hidden="true"><i class="wf-flash"></i>`
  if (lose) {
    // 재 — 회색 낱알이 천천히 비껴 떨어진다
    h += '<div class="wf-rain ash">'
    for (let i = 0; i < (big ? FLAKES : FLAKES / 2); i++) {
      h += `<s style="--x:${(hash(i, 15) * 100).toFixed(1)}%;--t:${(0.4 + hash(i, 16) * 2.2).toFixed(2)}s;--z:${(0.5 + hash(i, 17) * 0.8).toFixed(2)};--sp:${(4 + hash(i, 18) * 3).toFixed(2)}s"></s>`
    }
    h += '</div>'
    // 대패 — 글자가 두 쪽으로 갈라진다 (같은 글자를 위아래로 잘라 어긋나게)
    if (big) return h + `<div class="wf-word crack"><b class="cu">${word}</b><b class="cd">${word}</b>${sub !== '' ? `<span>${sub}</span>` : ''}</div></div>`
  } else {
    h += big ? '<i class="wf-ring"></i><i class="wf-ring two"></i>' : '<i class="wf-ring"></i>'
    // 대승은 세 번 — 가운데에서 크게, 조금 뒤 양옆에서 한 번 더 (폭죽처럼). 승리는 가운데 한 번
    const bursts = big ? [[0, 50, 50, 0], [1, 22, 38, 0.38], [2, 78, 40, 0.5]] as const : [[0, 50, 50, 0]] as const
    for (const [k, x, y, at] of bursts) {
      h += `<div class="wf-burst" style="left:${x}%;top:${y}%">`
      const n = k === 0 ? SPARKS : SPARKS / 2
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 360 + hash(i + k * 97, 1) * 10
        const r = (k === 0 ? 160 : 90) + hash(i + k * 97, 2) * (k === 0 ? 300 : 160)
        const s = 5 + hash(i + k * 97, 3) * 8
        h += `<b style="--a:${a.toFixed(1)}deg;--r:${r.toFixed(0)}px;--s:${s.toFixed(1)}px;--t:${(at + hash(i + k * 97, 4) * 0.15).toFixed(2)}s"></b>`
      }
      h += '</div>'
    }
    h += '<div class="wf-rain">'
    for (let i = 0; i < (big ? FLAKES * 2 : FLAKES / 2); i++) {
      h += `<s style="--x:${(hash(i, 5) * 100).toFixed(1)}%;--t:${(0.3 + hash(i, 6) * 1.6).toFixed(2)}s;--z:${(0.6 + hash(i, 7) * 0.9).toFixed(2)};--sp:${(2.4 + hash(i, 8) * 2).toFixed(2)}s"></s>`
    }
    h += '</div>'
  }
  // 「승리」·「대승」 로고 그림이 있으면 글자 대신 — 금빛 붓글씨 + 청동 거울·맥궁 (형 10-23: "승리 로고 별도로")
  // 대승은 결이 전혀 다른 그림 — 찢긴 붉은 군기 위 먹빛 붓글씨 · 꽂힌 화살 · 북 (형 10-24: "메인 로고랑 전혀 달라야") · 같은 자리의 great-win-logo.png
  // 영어 화면은 영어 로고로 (결과 판 battletally 와 같은 그림) — 낱말이 「승리·대승」이 아니라고 글자만 뜨던 것
  const great = word === '대승' || word === tr('war.openwar.1'), plain = word === '승리' || word === tr('war.openwar.2')
  const src = winLogoSrc(logo, great)
  const face = logo !== '' && src !== null && (great || plain) ? `<img class="wf-logo${great ? ' great' : ''}" src="${src}" alt="${word}">` : `<b>${word}</b>`
  return h + `<div class="wf-word">${face}${sub !== '' ? `<span>${sub}</span>` : ''}</div></div>`
}

export const WINFX_CSS = `
.ap .winfx { position: absolute; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; pointer-events: none; overflow: hidden; }
/* 글자 뒤를 어둡게 — 밝은 그림 위에서도 금빛 글자가 읽히게 */
.ap .winfx::before { content: ''; position: absolute; inset: -60px; background: radial-gradient(ellipse 60% 45% at 50% 50%, #000d, #0006 60%, #0000 85%); opacity: 0; animation: wfdim .5s ease-out var(--wd) both; }
@keyframes wfdim { to { opacity: 1; } }
.ap .winfx .wf-flash { position: absolute; inset: -60px; background: radial-gradient(ellipse 70% 60% at 50% 50%, #fffbeef0, #f6d27a99 40%, #f0c86a22 75%); opacity: 0;
  animation: wfflash .9s ease-out calc(var(--wd) + .05s) both; }
.ap .winfx.lose .wf-flash { background: radial-gradient(ellipse 70% 50% at 50% 50%, #000c, #0000 80%); animation-duration: 1.8s; }
@keyframes wfflash { 0% { opacity: 0; } 12% { opacity: 1; } 100% { opacity: 0; } }
/* 둥근 물결 하나 — 글자가 박힐 때 땅이 울리듯 (빛살 없이 테만) */
.ap .winfx .wf-ring { position: absolute; left: 50%; top: 50%; width: 120px; height: 120px; margin: -60px 0 0 -60px; border-radius: 50%; border: 5px solid #ffe2a0; box-shadow: 0 0 18px #ffd27a; opacity: 0;
  animation: wfring .9s ease-out calc(var(--wd) + .12s) both; }
.ap .winfx .wf-ring.two { animation-delay: calc(var(--wd) + .32s); border-width: 3px; }
/* 0% 는 숨긴다 — 기다리는 동안(animation-delay) 첫 칸이 보이면 안 된다 */
/* 테 굵기는 움직이지 않는다 — border-width 를 바꾸면 틀마다 다시 그려 커지는 고리가 버벅였다 (형 11-03) */
@keyframes wfring { 0% { opacity: 0; transform: scale(.3); } 2% { opacity: .9; transform: scale(.3); } 100% { opacity: 0; transform: scale(4.2); } }
.ap .winfx .wf-burst { position: absolute; width: 0; height: 0; }
/* 불티 한 알 — 날아가는 쪽으로 길쭉한 낟알 (빛살처럼 붙박이로 서 있지 않고 날아가며 꺼진다) */
.ap .winfx .wf-burst b { position: absolute; left: 0; top: 0; width: calc(var(--s) * 2.6); height: var(--s); margin: calc(var(--s) / -2) 0 0 0; border-radius: 50%;
  background: radial-gradient(ellipse, #fffef4, #ffe08a 40%, #e09a30 80%); box-shadow: 0 0 10px 3px #ffcf6acc; opacity: 0;
  animation: wfspark 1.3s cubic-bezier(.12, .75, .3, 1) calc(var(--wd) + .06s + var(--t)) both; }
@keyframes wfspark { 0% { opacity: 0; transform: rotate(var(--a)) translateX(0) scale(1.4); } 2% { opacity: 1; } 65% { opacity: 1; }
  100% { opacity: 0; transform: rotate(var(--a)) translateX(var(--r)) scale(.3); } }
/* 금박이 위에서 팔랑팔랑 */
.ap .winfx .wf-rain s { position: absolute; top: -6%; left: var(--x); width: calc(9px * var(--z)); height: calc(5px * var(--z)); border-radius: 2px; background: linear-gradient(135deg, #fff2c0, #d9a23e);
  opacity: 0; animation: wfrain var(--sp) linear calc(var(--wd) + var(--t)) both; }
@keyframes wfrain { 0% { opacity: 0; transform: translateY(0) rotate(0); } 10% { opacity: 1; } 100% { opacity: 0; transform: translateY(110vh) translateX(30px) rotate(540deg); } }
/* 큰 글자 — 위에서 쾅 박히고 한 번 흔들린다 */
.ap .winfx .wf-word { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; animation: wfslam .7s cubic-bezier(.2, 1.4, .35, 1) var(--wd) both; }
.ap .winfx .wf-word .wf-logo { width: min(82vw, 620px); height: auto; max-height: 58vh; object-fit: contain; filter: drop-shadow(0 8px 18px #000d) drop-shadow(0 0 26px #ffd27a77); }
.ap .winfx.brief .wf-word .wf-logo { width: min(70vw, 480px); }
.ap .winfx .wf-word .wf-logo.great { width: min(80vw, 560px); }
.ap .winfx.brief .wf-word .wf-logo.great { width: min(72vw, 460px); }
.ap .winfx .wf-word b { font-family: 'East Sea Dokdo', var(--display, 'Song Myung', serif); font-weight: 400; font-size: clamp(170px, 40vw, 380px); line-height: .8; letter-spacing: .06em;
  background: linear-gradient(#fffbe0 8%, #f6d27a 45%, #c08a30 78%, #7a4e18); -webkit-background-clip: text; background-clip: text; color: transparent;
  text-shadow: none; filter: drop-shadow(0 4px 0 #2a1606) drop-shadow(0 0 30px #f0c86acc) drop-shadow(0 10px 24px #000); }
.ap .winfx.brief .wf-word b { font-size: clamp(112px, min(39vw, 54dvh), 380px); line-height: .92; }
.ap .winfx .wf-word span { font-family: 'Gowun Batang', serif; font-size: clamp(16px, 4.4vw, 24px); color: #f3e2b8; text-shadow: 0 2px 8px #000; letter-spacing: .08em; }
@keyframes wfslam { 0% { opacity: 0; transform: scale(2.8); } 55% { opacity: 1; transform: scale(.92); } 70% { transform: scale(1.04) rotate(-1deg); } 85% { transform: scale(.99) rotate(.6deg); } 100% { opacity: 1; transform: none; } }
.ap .winfx.lose .wf-word b { background: linear-gradient(#e8e2d6, #9a9080 60%, #5a5248); -webkit-background-clip: text; background-clip: text; filter: drop-shadow(0 3px 0 #111) drop-shadow(0 8px 20px #000); }
.ap .winfx.lose .wf-word { animation: wfsink 1.4s ease-out var(--wd) both; }
@keyframes wfsink { 0% { opacity: 0; transform: translateY(-30px); } 100% { opacity: 1; transform: none; } }
/* 대승 — 글자가 박힐 때 쿵 흔들린다. 화면 가득한 칸 말고 로고만 흔든다 — 온 화면을 흔들면 불티·금박 백여 알이 한꺼번에 다시 그려져 깜빡였다 (형 11-03 · 폰 그래픽 한도) */
.ap .winfx.big:not(.lose) .wf-word > :first-child { animation: wfquake .6s ease-out calc(var(--wd) + .3s) both; }
@keyframes wfquake { 0%, 100% { transform: none; } 18% { transform: translate(-10px, 6px); } 32% { transform: translate(9px, -7px); } 46% { transform: translate(-6px, 4px); } 62% { transform: translate(4px, -3px); } 80% { transform: translate(-2px, 1px); } }
.ap .winfx.big:not(.lose, .brief) .wf-word b { font-size: clamp(190px, 46vw, 440px); }
/* 패배 — 밑의 화면 빛이 잿빛으로 식는다 */
.ap .winfx.lose::after { content: ''; position: absolute; inset: -60px; z-index: -1; backdrop-filter: grayscale(.85) brightness(.75); -webkit-backdrop-filter: grayscale(.85) brightness(.75);
  opacity: 0; animation: wfdim 1.6s ease-out var(--wd) both; }
.ap .winfx.lose.big::before { background: radial-gradient(ellipse 75% 60% at 50% 50%, #1a0402ee, #3a0a0499 60%, #12020288 100%); }
/* 재 */
.ap .winfx .wf-rain.ash s { background: radial-gradient(circle, #cfc8bc, #6a645a); border-radius: 50%; width: calc(6px * var(--z)); height: calc(6px * var(--z));
  animation-name: wfash; }
@keyframes wfash { 0% { opacity: 0; transform: translate(0, 0); } 15% { opacity: .8; } 100% { opacity: 0; transform: translate(-60px, 105vh) rotate(200deg); } }
/* 대패 — 박히고 나서 쩍 갈라진다 */
.ap .winfx .wf-word.crack { display: grid; animation: wfslam .55s cubic-bezier(.2, 1.4, .35, 1) var(--wd) both; }
.ap .winfx .wf-word.crack b { grid-area: 1 / 1; }
.ap .winfx .wf-word.crack span { grid-area: 2 / 1; }
.ap .winfx .wf-word.crack b.cu { clip-path: polygon(0 0, 100% 0, 100% 44%, 62% 50%, 38% 41%, 0 52%); animation: wfsplit1 1.2s ease-out calc(var(--wd) + .6s) both; }
.ap .winfx .wf-word.crack b.cd { clip-path: polygon(0 52%, 38% 41%, 62% 50%, 100% 44%, 100% 100%, 0 100%); animation: wfsplit2 1.2s ease-out calc(var(--wd) + .6s) both; }
.ap .winfx.lose .wf-word.crack b { background: linear-gradient(#e8d6d0, #9a6a60 55%, #4a2420); -webkit-background-clip: text; background-clip: text; }
@keyframes wfsplit1 { 0% { transform: none; } 12% { transform: translate(-3px, -2px); } 100% { transform: translate(-12px, -10px) rotate(-2.5deg); } }
@keyframes wfsplit2 { 0% { transform: none; } 12% { transform: translate(3px, 2px); } 100% { transform: translate(10px, 14px) rotate(2deg); opacity: .85; } }
@media (prefers-reduced-motion: reduce) { .ap .winfx.big .wf-word > :first-child, .ap .winfx .wf-word.crack b { animation: none !important; } }
/* 싸움 하나 — 잠깐 크게 보이고 걷힌다 (밑의 결과 글을 읽게) */
.ap .winfx.brief { animation: wfout .6s ease-in calc(var(--wd) + 2.3s) forwards; }
@keyframes wfout { to { opacity: 0; visibility: hidden; } }
.ap .winfx.big.brief { animation: wfout .6s ease-in calc(var(--wd) + 2.6s) forwards; }
@media (prefers-reduced-motion: reduce) { .ap .winfx .wf-burst, .ap .winfx .wf-rain, .ap .winfx .wf-ring { display: none; } .ap .winfx .wf-word { animation-duration: .3s; } }
/* 폰 — 화면 가득한 칸의 흔들기 · 화면 전체 backdrop-filter · 커졌다 줄어드는 글자의 drop-shadow 가 한꺼번에 돌면 깜빡인다
   (형 10-31: "핸드폰으로 할 때 승리나 패배하면 엄청 깜빡거림" · 폰 그래픽 한도) — 흔들기는 빼고, 흑백은 어두운 막으로, 그림자는 끈다 */
@media (pointer: coarse) {
  .ap .winfx.lose::after { backdrop-filter: none; -webkit-backdrop-filter: none; background: #0008; }
  .ap .winfx .wf-word .wf-logo, .ap .winfx .wf-word b, .ap .winfx.lose .wf-word b { filter: none; }
}
/* 고사양이 아니면 (폰 · 형 11-03: "대승이나 대패 나올 때도 깜빡") — 크롬은 커졌다 줄어드는 층을 가장 클 때 크기로 굽는다.
   로고가 2.8배에서 내려앉으면 화면 몇 장 크기의 그림이 한꺼번에 구워져 그래픽 한도를 넘고 화면이 통째로 빠졌다 (메모리 mobile-gpu-layer-limit).
   1.35배에서 박히게 · 화면보다 큰 빛 막은 화면 크기로 · 불티 빛무리(box-shadow)는 빼고 낟알 그러데이션만 · 흑백 막은 검은 막으로 */
.ap:not(.q-high) .winfx .wf-word, .ap:not(.q-high) .winfx .wf-word.crack { animation-name: wfslamlite; }
@keyframes wfslamlite { 0% { opacity: 0; transform: scale(1.35); } 60% { opacity: 1; transform: scale(.97); } 100% { opacity: 1; transform: none; } }
.ap:not(.q-high) .winfx.lose .wf-word { animation-name: wfsink; } .ap:not(.q-high) .winfx.lose .wf-word.crack { animation-name: wfslamlite; }
.ap:not(.q-high) .winfx::before, .ap:not(.q-high) .winfx .wf-flash, .ap:not(.q-high) .winfx.lose::after { inset: 0; }
.ap:not(.q-high) .winfx .wf-burst b, .ap:not(.q-high) .winfx .wf-ring { box-shadow: none; }
.ap:not(.q-high) .winfx.lose::after { backdrop-filter: none; -webkit-backdrop-filter: none; background: #0008; }
.ap:not(.q-high) .winfx .wf-word .wf-logo, .ap:not(.q-high) .winfx .wf-word b, .ap:not(.q-high) .winfx.lose .wf-word b { filter: none; }
`

/** 폰 떨림 — 이겼을 때 다다닥 (듀오링고 · 11-19 형) · 안드로이드만(아이폰 사파리는 진동이 없다) · 끄기·가려진 탭은 ui/haptics.ts 가 지킨다 */
export const WIN_BUZZ: readonly number[] = HAPTICS.win
export function buzz(pattern: readonly number[]): void { haptics().buzz(pattern) }
