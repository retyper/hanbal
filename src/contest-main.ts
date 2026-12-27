/// <reference types="vite/client" />
/**
 * 2장 송양과의 활쏘기 겨루기 — 활터의 낮 과녁판 (contest.html)
 *
 * 형 10-25: "송양이 활솜씨를 겨루자 라고 떴는데 이거 암살 스테이지면 안 되는 거 아님??" — 전엔 밤의 암살판(지붕·보초·창호지)을
 * 글만 바꿔 썼다. 겨루기는 낮의 과녁이다: 동명왕편의 그 겨루기 — 백 보 밖 과녁(사서엔 사슴 그림), 그리고 매단 옥가락지.
 *
 * 활의 손맛·탄도·소리는 활터 것을 그대로 쓴다 (sim/world · audio/sfx). 배경과 과녁 그림은 contest/draw.ts, 틀은 ui/framekit.ts.
 * 겨누는 손짓은 밤 판 · 막기 판과 같다: 아무 데나 누르고 뒤로 끌어 겨눈다 (12-26 · 이 판만 반대라 손이 꼬였다 · 형 11-11 「쏘는 방식이 정반대라 짜증」).
 * 화면 위에는 두 사람의 얼굴과 맞힌 수가 마주 선다 — 맞수의 것은 먼저 쏜 결과라 처음부터 차 있다.
 * 활의 단계는 밤 판과 같은 몫 (night/sim tierBow) — 칠십팔국이 `bow=` 로 넘긴다.
 * 결과는 밤 판과 같은 말로 부모(칠십팔국)에 보낸다: `hanbal.night.result` · id · dead(이김) / fled(짐) / skip(안 겨룸).
 */
import { landscapeBlocked, onGameRotation } from './ui/landscape.ts'
import { startGfxSafe } from './ui/gfxsafe.ts'
// 갤럭시 크롬은 부드러운 그러데이션을 못 그린다 — 하늘·언덕이 깨졌다 (형 10-28: "그래픽도 깨져 있고") · 그림판을 만들기 전에 켠다
startGfxSafe()
import { createWorld, isSettled, step } from './sim/world.ts'
import type { StageDef, TargetSpec, World } from './sim/types.ts'
import { createNightInput } from './night/input.ts'
import { drawPull } from './night/draw.ts'
import { setAlwaysPreview } from './render/stickman.ts'
import { createRenderer, getHitStopMs, setSceneHooks } from './render/scene.ts'
import { BOOST } from './render/boost.ts'
import { setHeroSkin } from './render/foeart.ts'
import { sprite } from './render/sprites.ts'
import { contestFiles, contestHooks } from './contest/draw.ts'
import { KIT, KIT_ART, kitCss, kitImg, stampImg } from './ui/framekit.ts'
import type { HudState } from './render/hud.ts'
import { createSfx, pumpSfx, unlockSfx, updateSfx } from './audio/sfx.ts'
import { playOnce, snd, soundVolume, warmOnce, type Slot } from './ui/realm/sound.ts'
import { breathBack, pullCap, tierBow, tierOf } from './night/sim.ts'
import { P } from './tune/params.ts'
import { t as tr } from './i18n/index.ts'
import { guardMedia } from './ui/media-guard.ts'
import { watchMarks } from './ui/marks.ts'
guardMedia() // 그림 길게 누름 메뉴·끌기 막기 (11-19)
watchMarks(document.body, `${import.meta.env.BASE_URL}realm/`) // 글 속 이모지를 게임 표식 그림으로 (12-27)

const canvas = document.getElementById('night') as HTMLCanvasElement
const ui = document.getElementById('night-ui') as HTMLDivElement
setAlwaysPreview(true) // 겨루기 — 숨 참기 없이 당기는 동안 늘 사선 (형 10-27)
const params = new URLSearchParams(location.search)
const missionId = params.get('id') ?? 'contest-archery'
const back = params.get('back') ?? 'realm.html'
const tier = tierOf(Number(params.get('bow') ?? 0) || 0)
const seed = Number(params.get('seed') ?? 1) >>> 0
const RESULT = 'hanbal.night.result'
/** 제천 대회(&mode=fest) — 송양 대신 이웃 나라 궁수(&foe=이름) · 궁궐 앞마당 (docs/realm/CAPITAL §1-3) */
const FEST = params.get('mode') === 'fest'
const FOE = (params.get('foe') ?? '').trim() || tr(FEST ? 'ct.fest.foe' : 'ct.songyang')
/** 활의 이름 — 밤 판과 같은 글 */
const BOW = tr(`night.bow${tier as 0 | 1 | 2 | 3}`)
/** 두 사람 — 이름과 얼굴은 칠십팔국이 넘긴다 (me · meArt · foe · foeArt). 얼굴이 없으면 활 그림 */
const face = (k: string, own: string): string => { const v = params.get(k) ?? (FEST ? '' : own); return /^[\w-]+$/.test(v) ? `${KIT_ART}bust/${v}.jpg` : `${KIT_ART}icon/emblem-bow.png` }
const US = { name: (params.get('me') ?? '').trim() || tr(FEST ? 'ct.us' : 'ct.jumong'), art: face('meArt', 'g-64-jumong') }
const RIVAL = { name: FOE, art: face('foeArt', 'g-91-biryu-songyang') }
/** 맞수가 판마다 먼저 맞힌 수 — 글(ct.r*.foe)과 같은 수 */
const RIVAL_HITS = [2, 1, 0] as const

BOOST.on = true // 밤 판 · 막기 판과 같은 살과 점선 (render/boost.ts)
setSceneHooks(contestHooks(FEST ? 'feast' : 'biryu'))
for (const u of contestFiles(FEST ? 'feast' : 'biryu')) new Image().src = u
// 쏘는 이 — 송양과의 겨루기는 주몽, 잔치에서는 우리 장수(look=w 여장수 · g 막기 판의 찰갑 장군)
const FORM = { jawU: 0.59, jawV: 0.2, bowU: 0.735, strU: 0.262, shV: 0.26, footV: 0.993 }
const SHOOTER = !FEST ? { body: 'jumong-archer', arm: 'limb-jumong', art: FORM, sleeve: '#7a1f26', skin: '#d8a27c' }
  : params.get('look') === 'w' ? { body: 'woman-archer', arm: 'limb-woman', art: FORM, sleeve: '#1f2a4a', skin: '#e2b08c' }
    : { body: 'general-archer', arm: 'limb-general', art: { jawU: 0.594, jawV: 0.203, bowU: 0.735, strU: 0.265, shV: 0.268, footV: 0.99 }, sleeve: '#3a3532', skin: '#c98f68' }
setHeroSkin({ body: SHOOTER.body, art: SHOOTER.art, sleeve: SHOOTER.sleeve, skin: SHOOTER.skin, arm: { art: SHOOTER.arm, skip: 0.06, upperCut: 0.74, w: 1.15 } })
sprite(SHOOTER.body)
sprite(SHOOTER.arm)
const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
const renderer = createRenderer(canvas, { dprCap: coarse ? P.pirate.dprTouchCap : P.pirate.dprCap, slowMs: P.pirate.dprDropMs, dprFloor: P.pirate.dprFloor, slowRuns: P.pirate.dprSlowRuns })
const input = createNightInput(canvas, { cancelShoots: true })
const ctx2 = canvas.getContext('2d')!
const sfx = createSfx()
const hud: HudState = { training: 0, canLevelUp: false, muted: false, silent: false, toast: '', arrow: '', stars: -1, endReason: '', arrowRule: false, time: 0, bestTime: 0, record: false, bare: true, breathCorner: true }

/**
 * 세 판 — 과녁 하나는 너무 싱거웠다 (형 10-28: "제대로 만들어라 · 과녁도 너무 한 개뿐")
 *  1. 백 보 과녁 셋 — 가까운 것부터 먼 것까지 높이도 제각각
 *  2. 매단 사슴 과녁 둘 — 줄에 매달려 위아래로 흔들린다
 *  3. 옥가락지 둘 — 높이 매단 작은 가락지(맞으면 떨어진다)
 * 판마다 송양이 먼저 쏘고(맞힌 수가 글로 뜬다) 우리는 다 맞혀야 다음 판. 하늘은 판 id 의 장 번호로 — 3장 「안개 아침」이 가장 밝다
 */
const ROUNDS = [
  { title: tr('ct.r0.title'), line: tr('ct.r0.line', { foe: FOE }), foe: tr('ct.r0.foe', { foe: FOE }), won: tr('ct.r0.won') },
  { title: tr('ct.r1.title'), line: tr('ct.r1.line', { foe: FOE }), foe: tr('ct.r1.foe', { foe: FOE }), won: tr('ct.r1.won') },
  { title: tr('ct.r2.title'), line: tr('ct.r2.line', { foe: FOE }), foe: tr('ct.r2.foe', { foe: FOE }), won: '' },
] as const

function roundTargets(i: number): TargetSpec[] {
  const R = P.realm
  const g = R.contestGapX
  if (i === 0) return [0, 1, 2].map((k) => ({ kind: 'static', x: R.contestDeerX - g * (2 - k), y: R.contestDeerY + (k === 1 ? R.contestDeerR * 1.5 : 0), r: R.contestDeerR }))
  if (i === 1) return [0, 1].map((k) => ({ kind: 'moving', x: R.contestSwingX + g * k, y: R.contestSwingY, r: R.contestDeerR, ampX: 0, ampY: R.contestSwingAmp, freq: R.contestSwingFreq * (k === 0 ? 1 : 1.3) }))
  return [0, 1].map((k) => ({ kind: 'aerial', x: R.contestRingX - g * (1 - k), y: R.contestRingY + R.contestRingR * 2 * k, r: R.contestRingR }))
}

function roundDef(i: number): StageDef {
  const targets = roundTargets(i)
  const arrows = targets.length + P.realm.contestArrows + P.night.tierArrows * tier
  return { id: `3-c${i + 1}`, pair: tr('ct.pair', { n: i + 1 }), title: ROUNDS[i]!.title, seed: seed + i, arrows, targetScore: 0, wind: 0, targets }
}

const lv = P.night.stat + P.night.tierStat * tier
const newWorld = (i: number): World => createWorld(roundDef(i), { str: lv, steady: lv, stamina: lv, focus: lv }, 'basic', tierBow(tier))

let round = 0
let w: World = newWorld(0)
/** 판이 도는 중인가 — 첫 화면·사이·끝 화면에서는 sim 을 세운다 */
let live = false
let shot = false
let sent = false

function send(result: 'dead' | 'fled' | 'skip'): void {
  if (sent) return
  sent = true
  if (window.parent !== window) window.parent.postMessage({ type: RESULT, id: missionId, seed, result, alarm: false, seen: true, at: new Date().toISOString() }, location.origin)
}

// ───────────────────────── 소리 — 단추 · 도장은 칠십팔국 소리 표에서 (활 소리는 활터 sfx 그대로) ─────────────────────────

const BASE: string = import.meta.env?.BASE_URL ?? '/'
/** 칠십팔국 소리 표의 소리 한 번 — 그쪽 음소거와 효과음 크기를 따른다 · at 초 뒤에 */
function cue(slot: Slot, vol: number, at = 0): void {
  if (params.has('silent')) return
  try { if (localStorage.getItem('hanbal.realm.mute') === '1') return } catch { /* 저장이 막힌 창 */ }
  playOnce(BASE + snd(slot), vol * soundVolume('sfx'), 1, 0, at)
}
/** 손가락이 닿자마자 소리와 도장 그림을 미리 받아 둔다 — 누르는 순간 · 박히는 순간에 늦지 않게 */
addEventListener('pointerdown', () => {
  for (const slot of ['tap_arms', 'tap_cancel', 'tap_drum', 'horn_victory', 'bad_big'] as const) warmOnce(BASE + snd(slot))
  for (const ok of [true, false]) new Image().src = stampImg(ok)
}, { once: true, capture: true, passive: true })

// ───────────────────────── 화면 위 판 (DOM) ─────────────────────────

const CSS = `${kitCss()}
#night-ui .card { width: min(92%, 460px); animation: con-card 0.3s cubic-bezier(.2, .9, .3, 1.1) both; }
/* 도장 — 떨어져 박히고(contestStampS) 글이 그 뒤로 한 줄씩 올라온다 */
#night-ui .con-stamp { display: block; width: 128px; height: auto; margin: 0 auto 6px; animation: con-stamp ${(P.realm.contestStampS / 0.6).toFixed(3)}s linear both; }
#night-ui .con-stamped > :not(.con-stamp) { animation: con-line 0.3s ease-out both; animation-delay: calc(${P.realm.contestStampS}s + var(--i, 0) * ${P.realm.contestLineGapS}s); }
@keyframes con-card { from { opacity: 0; transform: translate(-50%, calc(-50% + 16px)) scale(.94) } to { opacity: 1; transform: translate(-50%, -50%) } }
@keyframes con-stamp { 0% { transform: scale(2.4) rotate(-8deg); opacity: 0; animation-timing-function: cubic-bezier(.5, 0, .9, .5) } 60% { transform: scale(.94) rotate(-3deg); opacity: 1; animation-timing-function: ease-out } 100% { transform: rotate(-3deg) } }
@keyframes con-line { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
@media (prefers-reduced-motion: reduce) { #night-ui .card, #night-ui .con-stamp, #night-ui .con-stamped > :not(.con-stamp) { animation: none } }
@media (max-height: 400px) { #night-ui .con-stamp { width: 104px } }
/* 두 사람 — 왼쪽 우리 · 오른쪽 맞수. 얼굴 고리와 맞힌 수 */
#night-ui .ct-side { position: absolute; top: max(4px, env(safe-area-inset-top)); display: flex; align-items: center; gap: 8px; }
#night-ui .ct-side.us { left: max(8px, env(safe-area-inset-left)); }
#night-ui .ct-side.foe { right: calc(max(8px, env(safe-area-inset-right)) + 82px); flex-direction: row-reverse; text-align: right; }
#night-ui .ct-face { position: relative; flex: none; display: block; width: 44px; height: 44px; border-radius: 50%; background: #2a2118 center 14% / 118% auto no-repeat; }
#night-ui .ct-face::after { content: ''; position: absolute; inset: -6px; background: url(${KIT.ring}) center / 100% 100% no-repeat; }
#night-ui .ct-who b { display: block; font-size: 14px; line-height: 1.2; color: #fff4dc; text-shadow: 0 1px 0 #000, 0 0 6px #000, 0 0 2px #000; white-space: nowrap; }
#night-ui .ct-pips { display: inline-flex; gap: 5px; margin-top: 4px; }
#night-ui .ct-pips i { width: 15px; height: 15px; box-sizing: border-box; border-radius: 50%; background: #120d08cc; border: 2px solid #c9a46a; box-shadow: 0 0 0 1px #000; }
#night-ui .ct-side.us .ct-pips i.hit, #night-ui .ct-score .us i.hit { background: radial-gradient(circle at 38% 32%, #fff4c8, #f0b84a 55%, #a8731c); }
#night-ui .ct-side.foe .ct-pips i.hit { background: radial-gradient(circle at 38% 32%, #ffd2c0, #d8573a 55%, #7a2412); }
#night-ui .ct-pips i.now { animation: pir-pop 0.4s cubic-bezier(.2, 1.6, .4, 1); }
#night-ui .ct-title { position: absolute; left: 50%; top: calc(max(4px, env(safe-area-inset-top)) + 47px); transform: translateX(-50%); font: 700 14px/1 'Gowun Batang', serif; color: #ffe9b8; text-shadow: 0 1px 0 #000, 0 0 8px #000, 0 0 3px #000; white-space: nowrap; }
#night-ui .ct-arrows { position: absolute; left: max(10px, env(safe-area-inset-left)); top: calc(max(4px, env(safe-area-inset-top)) + 56px); display: flex; align-items: center; gap: 4px; }
#night-ui .ct-arrows img { width: 30px; height: 30px; object-fit: contain; }
#night-ui .ct-arrows b { font: 800 20px/1 system-ui, sans-serif; color: #fff4dc; text-shadow: 0 1px 0 #000, 0 0 6px #000; font-variant-numeric: tabular-nums; }
#night-ui .ct-arrows.low b { color: #ff9a72; }
/* 카드 안에서 마주 선 두 사람 */
#night-ui .ct-score { display: flex; align-items: center; justify-content: center; gap: 14px; margin: 4px 0 8px; }
#night-ui .ct-score > span { display: flex; flex-direction: column; align-items: center; gap: 9px; min-width: 84px; font-size: 13px; font-weight: 700; color: #efe3c6; }
#night-ui .ct-score .ct-face { width: 58px; height: 58px; }
#night-ui .ct-score em { font: 800 30px/1 system-ui, sans-serif; font-style: normal; color: #ffd36a; text-shadow: 0 2px 0 #000; font-variant-numeric: tabular-nums; white-space: nowrap; }
#night-ui .ct-score em.vs { font: 800 22px/1 'Gowun Batang', serif; color: #d9a860; }
#night-ui .ct-rules img { width: 46px; height: 46px; }
@container (max-height: 400px) {
  #night-ui .ct-score { margin: 2px 0 4px; }
  #night-ui .ct-score > span { gap: 7px; font-size: 12px; }
  #night-ui .ct-score .ct-face { width: 40px; height: 40px; }
  #night-ui .ct-rules img { width: 36px; height: 36px; }
}
`
document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`)

const esc = (v: string): string => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const card = (h: string, cls = ''): void => { ui.innerHTML = `<div class="card${cls === '' ? '' : ` ${cls}`}">${h}</div>` }
/** 도장이 찍히는 카드 — 박히는 순간에 그 소리 */
function stampCard(ok: boolean, slot: Slot, vol: number, h: string): void {
  card(`<img class="con-stamp" src="${stampImg(ok)}" width="720" height="380" alt="" draggable="false">${h}`, 'con-stamped')
  ui.querySelectorAll<HTMLElement>('.con-stamped > :not(.con-stamp)').forEach((el, i) => el.style.setProperty('--i', String(i)))
  cue(slot, vol, P.realm.contestStampS)
}

/** 마주 선 두 사람 — 카드 안. mid 는 가운데 글(겨룬다 · 맞힌 수) */
const faceEl = (art: string): string => `<i class="ct-face" style="background-image:url(${art})"></i>`
const duo = (mid: string): string => `<div class="ct-score"><span class="us">${faceEl(US.art)}${esc(US.name)}</span>${mid}<span class="foe">${faceEl(RIVAL.art)}${esc(RIVAL.name)}</span></div>`

function showIntro(): void {
  live = false
  hudEl = null
  const tile = (i: 0 | 1 | 2, art: string): string => `<div><span>${kitImg(`${KIT_ART}contest/${art}.png`)}×${roundTargets(i).length}</span>${ROUNDS[i].title}</div>`
  card(`<h1>${tr(FEST ? 'ct.fest.h' : 'ct.h')}</h1>${duo(`<em class="vs">${tr('ct.vs')}</em>`)}<p>${tr(FEST ? 'ct.fest.p' : 'ct.p', { bow: BOW, foe: FOE })}</p>`
    + `<div class="rules ct-rules">${tile(0, 'straw')}${tile(1, 'deer')}${tile(2, 'ring')}</div>`
    + `<p class="mute">${tr('ct.rules', { n: P.realm.contestArrows + P.night.tierArrows * tier })} ${tr('ct.how')}</p>`
    + `<div class="btns"><button data-act="back">${tr('ct.leave')}</button><button class="on" data-act="go">${tr('ct.go')}</button></div>`)
}

/** 판 위의 표시 — 두 사람과 맞힌 수 · 몇째 판 · 남은 화살 */
let hudEl: { pips: HTMLElement[]; arrows: HTMLElement; box: HTMLElement; hits: number; left: number } | null = null
function playHud(): void {
  const n = roundTargets(round).length
  const pips = (hit: number): string => `<span class="ct-pips">${Array.from({ length: n }, (_, k) => `<i class="${k < hit ? 'hit' : ''}"></i>`).join('')}</span>`
  ui.innerHTML = `<div class="ct-side us">${faceEl(US.art)}<span class="ct-who"><b>${esc(US.name)}</b>${pips(0)}</span></div>`
    + `<div class="waves">${ROUNDS.map((_, k) => `<i class="${k < round ? 'done' : k === round ? 'now' : ''}">${k < round ? '✓' : k + 1}</i>`).join('')}</div>`
    + `<div class="ct-title">${ROUNDS[round]!.title}</div>`
    + `<div class="ct-side foe">${faceEl(RIVAL.art)}<span class="ct-who"><b>${esc(RIVAL.name)}</b>${pips(RIVAL_HITS[round] ?? 0)}</span></div>`
    + `<div class="ct-arrows">${kitImg(KIT.arrows)}<b></b></div>`
    + `<button class="quit" data-act="quit">${tr('ct.quit')}</button>`
  const box = ui.querySelector<HTMLElement>('.ct-arrows')!
  hudEl = { pips: [...ui.querySelectorAll<HTMLElement>('.ct-side.us .ct-pips i')], arrows: box.querySelector('b')!, box, hits: 0, left: -1 }
}
/** 맞힌 과녁 수 — 떨어지는 가락지도 맞힌 것이다 */
const hitCount = (): number => w.targets.reduce((n, t) => n + (!t.alive || t.falling ? 1 : 0), 0)
function updateHud(): void {
  if (hudEl === null) return
  const h = Math.min(hudEl.pips.length, hitCount())
  for (; hudEl.hits < h; hudEl.hits++) hudEl.pips[hudEl.hits]!.classList.add('hit', 'now')
  if (hudEl.left !== w.arrowsLeft) {
    hudEl.left = w.arrowsLeft
    hudEl.arrows.textContent = `×${w.arrowsLeft}`
    hudEl.box.classList.toggle('low', w.arrowsLeft <= 1)
  }
}
/** 판 이름이 크게 떴다 사라진다 */
function banner(text: string): void {
  const el = document.createElement('div')
  el.className = 'banner'
  el.textContent = text
  el.addEventListener('animationend', () => el.remove())
  ui.appendChild(el)
}

function startRound(i: number): void {
  round = i
  w = newWorld(i)
  live = true
  acc = 0
  playHud()
  updateHud()
  banner(ROUNDS[i]!.title)
}

function showBetween(): void {
  live = false
  const nx = ROUNDS[round + 1]!
  hudEl = null
  stampCard(true, 'tap_drum', P.realm.contestRoundVol, `<h1>${ROUNDS[round]!.won}</h1>${duo(`<em>${roundTargets(round).length} : ${RIVAL_HITS[round] ?? 0}</em>`)}<p>${nx.line}</p><p class="mute">${nx.foe}</p><div class="btns"><button class="on" data-act="next">${tr(round === 0 ? 'ct.next.0' : 'ct.next.1')}</button></div>`)
}

function showEnd(won: boolean): void {
  live = false
  const mine = Math.min(roundTargets(round).length, hitCount())
  hudEl = null
  send(won ? 'dead' : 'fled')
  const score = duo(`<em>${won ? roundTargets(round).length : mine} : ${RIVAL_HITS[round] ?? 0}</em>`)
  stampCard(won, won ? 'horn_victory' : 'bad_big', won ? P.realm.contestWinVol : P.realm.contestLoseVol, won
    ? `<h1>${tr('ct.win.h')}</h1>${score}<p>${tr('ct.win.p', { foe: FOE })}</p><div class="btns"><button class="on" data-act="back">${tr('ct.back')}</button></div>`
    : `<h1>${tr('ct.lose.h')}</h1>${score}<p>${tr((['ct.lose.0', 'ct.lose.1', 'ct.lose.2'] as const)[round] ?? 'ct.lose.0', { foe: FOE })}</p><div class="btns"><button class="on" data-act="back">${tr('ct.back')}</button></div>`)
}

/** 이 창이 닫히는 단추 — 누른 소리가 들릴 틈만 두고 한다 (본편이 창을 곧바로 치우면 소리도 같이 끊긴다) */
const later = (f: () => void): void => { setTimeout(f, P.realm.frameLeaveMs) }

ui.addEventListener('click', (ev) => {
  const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]')
  if (t === null) return
  unlock()
  const act = t.dataset['act']
  cue(act === 'quit' || act === 'back' ? 'tap_cancel' : 'tap_arms', P.realm.frameTapVol)
  switch (act) {
    case 'go': startRound(0); break
    case 'next': startRound(round + 1); break
    // 쏘고 나서 그만두면 진 것 — 한 발도 안 쐈으면 안 겨룬 것
    case 'quit': if (shot) showEnd(false); else later(() => { send('skip'); showIntro() }); break
    case 'back': later(() => { if (!shot) send('skip'); location.href = back }); break
    default: break
  }
})
let unlocked = false
function unlock(): void {
  if (unlocked) return
  unlocked = true
  unlockSfx(sfx)
}
canvas.addEventListener('pointerdown', unlock, { passive: true })

// ───────────────────────── 돌림 (활터 루프와 같다 · 숨은 탭에선 멈춘다) ─────────────────────────

let raf = 0
let last = 0
let acc = 0

function frame(now: number): void {
  raf = 0
  if (document.hidden || landscapeBlocked()) return
  raf = requestAnimationFrame(frame)
  const realDt = last === 0 ? 0 : (now - last) / 1000
  last = now
  if (live) {
    const ph = w.archer.phase
    const frozen = getHitStopMs(renderer) > 0 && ph !== 'drawing' && ph !== 'full'
    const maxFrame = w.dt * P.sim.maxCatchUpSteps
    if (!frozen) acc += realDt < maxFrame ? realDt : maxFrame
    let steps = 0
    while (acc >= w.dt && steps < P.sim.maxCatchUpSteps) {
      input.syncAim(w.archer.x, w.archer.y)
      pullCap(w, input.frame)
      const breath = w.archer.stamina, pulling = w.archer.phase === 'drawing' || w.archer.phase === 'full'
      step(w, input.frame)
      breathBack(w, breath, pulling)
      input.endStep()
      acc -= w.dt
      steps++
    }
    if (steps >= P.sim.maxCatchUpSteps) acc = 0
    if (w.events.some((e) => e.t === 'release')) shot = true
    updateHud()
  }
  try {
    pumpSfx(sfx, w)
    updateSfx(sfx, w, realDt)
  } catch {
    /* 이번 프레임 소리를 포기할 뿐이다 */
  }
  try {
    renderer.draw(w, live ? acc / w.dt : 0, realDt, hud)
    if (live) drawPull(ctx2, input.pull) // 당김 고리·호 (막기 판과 같다)
  } finally {
    w.events.length = 0
  }
  // 마지막 살과 떨어지는 가락지가 다 멎은 뒤에 판정한다 (활터 isSettled)
  if (live && w.status !== 'playing' && isSettled(w)) {
    if (w.status === 'cleared') {
      if (round < ROUNDS.length - 1) showBetween()
      else showEnd(true)
    } else showEnd(false)
  }
}

function wake(): void {
  if (raf === 0 && !document.hidden && !landscapeBlocked()) {
    last = 0
    raf = requestAnimationFrame(frame)
  }
}
document.addEventListener('visibilitychange', wake)
onGameRotation(wake)
// 세로 폰이면 판을 통째로 옆으로 눕힌다 — 활은 늘 가로로 쏜다 (형 11-12: 「제천대회 활쏘기가 세로로 과녁 맞히기 · 활쏘기는 다 가로로」)
// 해적 판(pirate-main.ts layoutStage)·밤 판과 같은 길: 판 점 (x, y) → 화면 (innerWidth − y, x) · 오른쪽으로 90°. 폰을 왼쪽으로 눕혀 쥔다.
const stageEl = document.getElementById('stage') as HTMLDivElement
const ROTATED_MSG = 'hanbal.night.rotated'
let rotatedNow: boolean | null = null
function layoutStage(): void {
  const rot = innerHeight > innerWidth
  const st = stageEl.style
  if (rot) {
    st.width = `${innerHeight}px`
    st.height = `${innerWidth}px`
    st.transform = `translate(${innerWidth}px, 0) rotate(90deg)`
  } else {
    st.width = '100%'
    st.height = '100%'
    st.transform = ''
  }
  if (rot !== rotatedNow) {
    rotatedNow = rot
    input.setRotated(rot)
  }
  if (window.parent !== window) window.parent.postMessage({ type: ROTATED_MSG, rot }, location.origin)
  renderer.resize()
}
addEventListener('resize', layoutStage, { passive: true })
addEventListener('orientationchange', layoutStage, { passive: true })
layoutStage()

showIntro()
wake()

// 개발 서버에서만 — 헤드리스 시험이 사이 카드 · 끝 카드를 바로 띄워 본다 (화면 확인용 · 빌드에는 안 들어간다 · 바다도적 판의 __pirate 와 같은 길)
if (import.meta.env.DEV) (window as unknown as { __contest: unknown }).__contest = { between: (i: number) => { round = i; showBetween() }, end: (won: boolean) => { showEnd(won) } }
