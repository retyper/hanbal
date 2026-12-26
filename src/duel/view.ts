import { drawFanGust, FAN_GUST, FAN_SWISH, usesFan } from '../fan-effects.ts'
import { drawShotTrail, drawWeaponTrail, hasWeaponTrail, trailFollows, trailStroke, type TrailCue } from './weapon-trail.ts'
import { basicTrail, drawPaintedSkillTrail } from './skill-trail.ts'
import { usesMainDuelStrip } from './sprite-source.ts'
import { landscapeBlocked, onGameRotation } from '../ui/landscape.ts'
/** 장수 겨루기: 등장·격투·결과를 시험판과 본편에서 함께 쓴다. */
import { type Outcome, tierOf } from './sim.ts'
import { kitOfSprite } from '../raid/hero-kit.ts'
import { COUNTER, opponent, isMaster, arenaRate, createArena, stepArena, type Fighter, type Side, type Strike } from './arena.ts'
import { duelRepresentative, duelRepresentatives } from './representative-roster.ts'
import { duelCastMember } from './cast-roster.ts'
import { CAST_ACTIONS, CAST_HZ, castContactRect, castLunge, castPose, castRect, castSwing, castWeapon, loadCast, type CastActor, type CastPose } from './cast-motion.ts'
import { cutHeroPath } from '../ui/cutin-band.ts'
import { drawVersus } from './versus.ts'
import { grabReaction } from './grab-reaction.ts'
import { basicEffectGeometry, grabEffectGeometry, type EffectView } from './weapon-effect-geometry.ts'
import { drawWeaponCue, drawWeaponGround, weaponCueExpired, type WeaponCue } from './weapon-effects.ts'
import { drawDuelImpact, duelImpact, type DuelImpact, type ImpactKind, type ImpactTrail } from './impact-effects.ts'
import { ARENA_FIELD_HEIGHT, arenaSpriteScale, FIGHTER_RADIUS, gaonBodyFrame, isDaggerSide, projectArenaPoint, usesDaggerContact, type ArenaGeometry } from './contact-geometry.ts'
import { grabSkillAction, loosedSwing, observeRepresentativeAttack, rangedRepresentative, representativeAttackCel, weaponGrab, type RepresentativeAttack } from './representative-motion.ts'
import { basicFile, basicRecoveryFrame } from '../raid/basic-motion.ts'
import { basicRootX, combatPlateScale, nativeCombatPlate, snapCelOrigin, walkRegistration } from '../raid/hero-registration.ts'
import { drawPaintedSkill, skillCel, skillCelFile } from '../raid/skill-cels.ts'
import { signatureCel, signatureKit } from '../raid/signature-moves.ts'
import { drawSignature } from '../raid/signature-view.ts'
import { arenaControls } from './arena-controls.ts'
import { duelGuide, duelKeys } from './guide.ts'
import { P } from '../tune/params.ts'
import { t as tr } from '../i18n/index.ts'
import { pn } from '../i18n/raid.ts'
import { makeRng } from '../core/rng.ts'
import { AWAKEN_ART, AWAKEN_LOOP, loopFile } from '../realm/data/awaken-art.ts'
import { SPRITE_PX } from '../realm/data/spritePx.ts'
import { DUEL_ATLASES, LEGACY_ATLAS, arenaAttackFrame, arenaWalkFrame, fighterMotion, pxAtlas, type FighterAtlas } from './fighter-motion.ts'
import { HAEBI_KO as KO, HAEBI_END as KO_END } from '../tune/params.ts'
import { fallCells, fallTime, koSkippable } from '../raid/ko.ts'
import { representativeReactionFile, representativeReactionPlate } from '../raid/representative-reaction.ts'
import { STRIP_CELLS, usesCompanion } from '../raid/hero-idle.ts'
import { companionPlace } from '../raid/strip-geom.ts'
import { HitClock, drawHitPortrait, hitArtKey, hitArtPath, hitFocusSlide, hitStrength, type HitForm } from '../ui/hit-portrait.ts'
import { playOnce, snd as realmSnd, soundVolume, warmOnce, type Slot } from '../ui/realm/sound.ts'

export interface DuelSide {
  readonly name: string
  readonly mu: number
  /** 전투 띠 이름 — public/realm/anim2/gen-<sprite>.png */
  readonly sprite: string
  /** 초상 id — awaken-hd/<id>.jpg (없으면 bust-hd) · 얼굴은 bust/<id>.jpg */
  readonly parryMaster?: boolean
  readonly portrait?: string
}
export interface DuelSetup {
  readonly me: DuelSide
  readonly foe: DuelSide
  /** 판의 세기 0 촌장 ~ 6 천손 */
  readonly tier: number
  readonly seed: number
  /** 전장 그림 — 본편은 그 싸움의 배경을 그대로 (형 11-09: 배경은 하나) · 없으면 들판 */
  readonly bg?: string
  /** 시험판 — 들판과 깃발부터 · 싸움 음악을 직접 튼다 · 끝나면 눌러서 한 판 더 */
  readonly standalone?: boolean
  /** 독립 시험판에서 대표 무기 평타·막기·앞잡기를 켠다. 본편은 장수에 맞춰 고른다. */
  readonly representative?: boolean
  /** 도트 띠 — 기본 켜짐: public/realm/anim-px/gen-<sprite>.png (tools/sprite-normalize.mjs 규격)를 정수 배율로 또렷이 그린다 (없으면 옛 anim2 띠) · false 나 주소 ?px=0 이면 옛 띠 */
  readonly px?: boolean
}
/** 본편으로 넘기는 끝 — 이김 · 짐 · 비김(undefined → 본편이 무예로 굴린다) */
export type DuelResult = 'win' | 'lose' | undefined
export const resultOf = (o: Outcome | null): DuelResult => (o === 'ko' || o === 'win' ? 'win' : o === 'kod' || o === 'lose' ? 'lose' : undefined)
/**
 * 「승리 · 패배 · 비김」 도장의 소리 — 판마다 한 번, 도장이 박히는 순간에 (그 전에 넘겨 닫으면 닫는 순간에).
 * 본편 소리 표의 소리라 겨루기 창이 닫힌 뒤에도 이어진다 — 돌아간 전장 · 나라 판에서 같은 소리를 또 내지 않는다.
 * age = 도장이 떨어지기 시작한 뒤 흐른 ms
 */
export function duelEndCue(play: (slot: Slot, vol: number) => void): { reset(): void; at(over: Outcome | null, age: number, closing?: boolean): void } {
  let done = false
  return {
    reset() { done = false },
    at(over, age, closing = false) {
      if (done || over === null || (age < P.duel.endStampMs && !closing)) return
      done = true
      const r = resultOf(over)
      if (r === 'win') play('horn_victory', P.duel.endWinVol)
      else if (r === 'lose') play('bad_big', P.duel.endLoseVol)
      else play('tap_bell', P.duel.endDrawVol)
    },
  }
}

const CSS = `
.duelx { position: fixed; inset: 0; z-index: 9000; background: #0b0806; touch-action: none; -webkit-user-select: none; user-select: none; }
.duelx canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.duelx .dflag { position: absolute; left: 50%; bottom: calc(22px + env(safe-area-inset-bottom)); transform: translateX(-50%); padding: 0 26px; height: 64px; border-radius: 16px;
  border: 2px solid #f0c66a; background: linear-gradient(#5a2a14, #2c140a); color: #ffe7b0; font-family: 'Gowun Batang', serif; font-weight: 800; font-size: 21px;
  box-shadow: 0 0 24px rgba(240,180,80,.45); animation: dpulse 1.4s ease-in-out infinite; }
.duelx .dflag.hide { display: none; }
.duelx .dskip { position: absolute; right: 16px; top: calc(16px + env(safe-area-inset-top)); min-height: 44px; padding: 0 18px;
  border: 0; border-radius: 0; background: transparent; color: #f7eedd; text-shadow: 0 1px 4px #100d09, 0 1px 8px #100d09; font: 500 13px sans-serif; cursor: var(--cur-ptr, pointer); }
.duelx .dskip[hidden] { display: none; }
@keyframes dpulse { 50% { box-shadow: 0 0 40px rgba(255,200,100,.8); } }
`
let cssIn = false

/** 겨루기를 띄운다 — 끝나면 저절로 닫히고 끝을 돌려준다 (시험판은 닫지 않고 되풀이) */
export function mountDuel(cfg: DuelSetup, root: HTMLElement = document.body): Promise<DuelResult> {
  cfg = { ...cfg, me: { ...cfg.me, name: pn(cfg.me.name) }, foe: { ...cfg.foe, name: pn(cfg.foe.name) } } // 이름은 영어 화면이면 로마자 (i18n/raid.ts)
  if (!cssIn) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); cssIn = true }
  const host = document.createElement('div')
  host.className = 'duelx'
  host.innerHTML = '<canvas></canvas><button class="dskip" hidden>' + tr('duel.skip') + '</button>' + (cfg.standalone === true ? '<button class="dflag">' + tr('duel.flag') + '</button>' : '')
  root.appendChild(host)
  // 겨루기가 뜨면 밑(나라 판·전투판)은 숨기고 멈춘다 — 폰에서 밑이 같이 그려져 버벅였다 (형 11-11 · appstyle 의 html.duel-open)
  document.documentElement.classList.add('duel-open')
  const heldVideos = [...document.querySelectorAll('video')].filter((v) => !v.paused && !host.contains(v))
  for (const v of heldVideos) v.pause()
  const canvas = host.querySelector('canvas') as HTMLCanvasElement
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const flagBtn = host.querySelector<HTMLButtonElement>('.dflag')
  const skipBtn = host.querySelector<HTMLButtonElement>('.dskip') as HTMLButtonElement
  const params = new URLSearchParams(location.search)
  const muMe = cfg.me.mu, muFoe = cfg.foe.mu, tier = Math.max(0, Math.min(6, Math.round(cfg.tier)))
  let seed = cfg.seed >>> 0
  let resolveDone: (r: DuelResult) => void = () => undefined
  const done = new Promise<DuelResult>((res) => { resolveDone = res })
  const cleanups: Array<() => void> = []
  const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void): void => { addEventListener(t, f); cleanups.push(() => removeEventListener(t, f)) }
  const onDoc = (t: 'visibilitychange', f: () => void): void => { document.addEventListener(t, f); cleanups.push(() => document.removeEventListener(t, f)) }

// ── 그림
const img = (src: string, fallback?: string): HTMLImageElement => {
  const i = new Image()
  if (fallback !== undefined) i.onerror = () => { i.onerror = null; i.src = fallback }
  i.src = src
  void i.decode().catch(() => undefined)
  return i
}
const weaponFxSheet = img('realm/duel/weapon-impact.png')
const bg = img(cfg.bg ?? 'realm/battle/battle-field.jpg')
/** 흥분한 군사 줄 (형 11-11: 전쟁통 한가운데니 군중은 군사 · 누끼로 바탕 위에) — 뒤쪽은 카메라를 보는 줄 · 앞줄은 등을 보이는 줄 */
const crowdBack = [1, 2, 3, 4, 5, 6].map((i) => [img(`realm/duel/crowd/f${i}.png`)]) // 정면(소리치는) 군사 낱장
/** 먼 줄 — 뒷줄 너머에 늘어선 창병·깃발·방패·북 (12-01 Codex UK-8b 옆모습 실루엣 · 한 명씩 자름 · 창병 키 128 기준 같은 배율) */
const crowdFar = [
  ...[1, 2, 3].flatMap((i) => [[img(`realm/duel/crowd/far-spear-${i}.png`)], [img(`realm/duel/crowd/far-banner-${i}.png`)], [img(`realm/duel/crowd/far-shield-${i}.png`)]]),
  [img('realm/duel/crowd/far-drummer.png'), img('realm/duel/crowd/far-drum.png')],
]
const FAR_REF_H = 128
const crowdReady = (set: readonly (readonly HTMLImageElement[])[]): boolean => set.every((u) => u.every((im) => im.complete && im.naturalWidth > 0))
/** 군사 빛깔 — 흰 옷이 하얀 도장처럼 떠 보였다 (12-01) · 먼 줄은 안개 낀 흙빛 · 뒷줄은 흙빛 그림자 · 앞줄은 더 어둡게 역광으로 */
const CROWD_SHADE_FAR = 'rgba(48,38,28,1)'
const CROWD_SHADE_BACK = `rgba(40,29,20,${P.duel.crowdShadeBack})`
const pxMode = cfg.px !== false && params.get('px') !== '0'
const DUEL_SIDES = ['me', 'foe'] as const
const artReady = (im: HTMLImageElement | null): im is HTMLImageElement => im !== null && im.complete && im.naturalWidth > 0
const representative = cfg.standalone !== true || cfg.representative === true
const representatives = {
  me: representative ? duelRepresentative(cfg.me.sprite) : undefined,
  foe: representative ? duelRepresentative(cfg.foe.sprite) : undefined,
}
const weapons = {
  me: kitOfSprite(cfg.me.sprite.replace(/^aw[12]-/, '')),
  foe: kitOfSprite(cfg.foe.sprite.replace(/^aw[12]-/, '')),
}
/** 여덟 동작을 새로 그린 장수 (cast-roster.ts). 자료가 안 오면 옛 띠로 싸운다 */
interface CastArt { actor: CastActor; sheets: ReadonlyMap<string, HTMLImageElement> }
const castMembers = {
  me: representative && pxMode ? duelCastMember(cfg.me.sprite) : undefined,
  foe: representative && pxMode ? duelCastMember(cfg.foe.sprite) : undefined,
}
const castArt: Record<Side, CastArt | undefined> = { me: undefined, foe: undefined }
const castWaiting: Record<Side, boolean> = { me: castMembers.me !== undefined, foe: castMembers.foe !== undefined }
for (const side of DUEL_SIDES) {
  const hero = castMembers[side]
  if (!hero) continue
  void loadCast(hero.sprite).then(actor => {
    castWaiting[side] = false
    if (!actor) return
    const sources = new Set(CAST_ACTIONS.flatMap(action => actor.actions[action].map(frame => frame.source)))
    castArt[side] = { actor, sheets: new Map([...sources].map(source => [source, img('realm/' + source)])) }
  })
}
const castReady = (side: Side): CastArt | null => {
  const art = castArt[side]
  return art && [...art.sheets.values()].every(artReady) ? art : null
}
const grabMoves = {
  me: representatives.me || castMembers.me ? weaponGrab(weapons.me) : null,
  foe: representatives.foe || castMembers.foe ? weaponGrab(weapons.foe) : null,
}
const repArt = (side: Side) => {
  const hero = representatives[side]
  const basic = hero && basicFile(hero.sprite, hero.kit)
  const skill = hero && skillCelFile('anim-px/gen-' + hero.sprite + '.png', hero.kit)
  return { basic: basic ? img('realm/' + basic) : null, skill: skill ? img('realm/' + skill) : null }
}
const representativeArt = { me: repArt('me'), foe: repArt('foe') }
const guardArt = representatives.me || representatives.foe ? img('realm/duel/representative-guards.webp') : null
/** 띠 그림 — 기본은 anim-px(도트 규격) 먼저, 없으면 옛 띠로 (img 의 onerror 가 갈아 끼운다) */
const strip = (s: string): HTMLImageElement => pxMode
  ? DUEL_ATLASES[s] !== undefined && !usesMainDuelStrip(s) && !(representative && duelRepresentative(s)) ? img(`realm/duel/sprites/gen-${s}.png`, `realm/anim-px/gen-${s}.png`)
    : img(`realm/anim-px/gen-${s}.png`, `realm/anim2/gen-${s}.png`)
  : img(`realm/anim2/gen-${s}.png`)
const sprMe = strip(cfg.me.sprite)
const sprFoe = strip(cfg.foe.sprite)
const reactionImages = new Map([...new Set([cfg.me.sprite, cfg.foe.sprite])].flatMap(sprite => {
  const path = pxMode ? representativeReactionFile(sprite) : undefined
  return path ? [[sprite, img('realm/' + path)] as const] : []
}))
const foePid = cfg.foe.portrait
const mePid = cfg.me.portrait
function entranceArt(side: DuelSide) {
  if (!side.portrait) return {portrait:null, cut:null}
  const id = side.portrait
  const form = side.sprite.startsWith('aw2-') ? 'awaken2-hd' : side.sprite.startsWith('aw1-') ? 'awaken-hd' : 'bust-hd'
  const art = cutHeroPath(form === 'bust-hd' ? id : '../' + form + '/' + id)
  const portrait = img('realm/' + form + '/' + id + '.jpg','realm/bust/' + id + '.jpg')
  return {portrait, cut:art?.cut ? img('realm/' + art.src) : null}
}
const {portrait:meArt,cut:meCut} = entranceArt(cfg.me)
const {portrait:foeArt,cut:foeCut} = entranceArt(cfg.foe)
void document.fonts.load('400 88px "East Sea Dokdo"',cfg.me.name+cfg.foe.name).catch(()=>{})
const meFace = mePid !== undefined ? img(`realm/bust/${mePid}.jpg`) : null
const foeFace = foePid !== undefined ? img(`realm/bust/${foePid}.jpg`) : null
/**
 * 맞은 초상 (11-17 형: 「맞았을 때 모습」 · ui/hit-portrait.ts) — 우리 얼굴(체력 막대 머리) · 적장 액자와 얼굴이 맞으면 붉게 번쩍 · 빛 빠짐 · 금.
 * 그리는 쪽 기억만 (판은 읽기만) · 피격 그림(realm/hit)은 있을 때만 부른다 · 피격 그림을 실어 그린 자리에는 금을 안 긋는다 (11-18 형).
 * 얼굴 자리 (11-18 형: 「얼굴이 바깥에 나가 있는 그림은 얼굴이 안 보인다」):
 *  - 적장 액자는 정사각 판에 정사각 그림을 통째로 그린다 → 안 잘리니 그대로.
 *  - 체력 막대 머리는 그림을 창 지름의 FACE_ZOOM 배로 키워 둥글게 오린다 → 잘리니, 피격 그림은 얼굴이 보이게 그 남는 몫 안에서만 민다
 *    (그림 끝을 넘지 않는다 · 얼굴 자료가 없으면 얼굴 그림과 같은 자리: 가로 가운데 · 위 끝). 셈은 창 크기와 무관한 몫이라 여기서 한 번만.
 */
const meHit = new HitClock(), foeHit = new HitClock()
const hitArt = (form: HitForm, pid: string | undefined): HTMLImageElement | null => { const p = hitArtPath(form, pid); return p === null ? null : img('realm/' + p) }
const meFaceHitArt = hitArt('bust', mePid), foeFaceHitArt = hitArt('bust', foePid)
/** 체력 막대 머리 — 얼굴 그림은 둥근 창 지름의 이 배수 (가로 가운데 · 위 끝 맞춤) */
const FACE_ZOOM = 1.15
/** 머리 창에서 피격 그림을 밀 몫 [가로, 세로] (0~1 · 남는 몫 가운데 얼마를 왼쪽·위로 넘길지) */
const faceHitSlide = (pid: string | undefined): readonly [number, number] => { const s = hitFocusSlide(hitArtKey('bust', pid), 1, 1, FACE_ZOOM, FACE_ZOOM); return [s?.[0] ?? 0.5, s?.[1] ?? 0] }
const meFaceHitSlide = faceHitSlide(mePid), foeFaceHitSlide = faceHitSlide(foePid)
const calmMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/**
 * 각성 영상은 전투 전의 짧은 등장 컷에서만, 원래 화면비 그대로 쓴다.
 * 정사각 초상에 세로 영상을 겹치면 얼굴이 두 겹으로 보이고 크기가 튄다.
 * 체간 붕괴·결판에는 평상시 미소/춤 영상을 재생하지 않고 전투 자세와 타격 반응을 유지한다.
 */
const foeLoop: HTMLVideoElement | null = (() => {
  if (calmMotion || !cfg.foe.sprite.startsWith('aw1-') || foePid === undefined || !AWAKEN_ART.has(foePid) || !AWAKEN_LOOP.has(foePid)) return null
  const v = document.createElement('video')
  v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '')
  v.style.cssText = 'position:absolute;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none'
  v.src = `realm/${loopFile(foePid)}`
  host.appendChild(v)
  cleanups.push(() => { v.pause(); v.removeAttribute('src'); v.load() })
  onDoc('visibilitychange', () => { if (document.visibilityState !== 'visible') v.pause() })
  return v
})()

// ── 소리 (합성 · 누른 순간 반응만)
let ac: AudioContext | null = null
const audio = (): AudioContext | null => {
  if (ac === null) { try { ac = new AudioContext() } catch { ac = null } }
  if (ac !== null && ac.state === 'suspended') void ac.resume()
  return ac
}
function tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 1, delay = 0): void {
  const a = audio(); if (a === null) return
  const o = a.createOscillator(); const g = a.createGain(); const t = a.currentTime + delay
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur)
}
function noise(dur: number, vol: number, lp: number, delay = 0): void {
  const a = audio(); if (a === null) return
  const n = Math.floor(a.sampleRate * dur); const b = a.createBuffer(1, n, a.sampleRate); const ch = b.getChannelData(0)
  for (let i = 0; i < n; i++) ch[i] = (((i * 1103515245 + 12345) >>> 0) / 4294967296 * 2 - 1) * (1 - i / n)
  const s = a.createBufferSource(); s.buffer = b
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp
  const g = a.createGain(); g.gain.value = vol
  s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + delay)
}
/**
 * 진짜 효과음 — public/realm/sfx/duel/ (출처 sfx/CREDITS.txt · 고르는 곳 realm/duel-sounds.html).
 * 형 11-09 고름: 막음·정확·연타 튕김·연타 맞음 셋·내가 맞음·체간 무너짐·겨루기 시작 = 형이 받아 준 것(_h) · 치명 베기 = crit_a · 적장 휘두름 = swing_b.
 * 연타 맞음은 셋을 번갈아 (같은 소리가 연달아 나지 않게 · 촥촥촥이 다르게). 주소의 ?sfx=good:b 로 후보(a·b·c)를 바꿔 듣는다.
 */
type SndSlot = 'fanSwish' | 'fanGust' | 'good' | 'hurt' | 'swing' | 'rushHit' | 'intro' | 'parry' | 'heavy' | 'break' | 'evade'
const SND_FILES: Record<SndSlot, readonly string[]> = {
  fanSwish: ['../raid/' + FAN_SWISH.split('/').at(-1)!],
  fanGust: ['../raid/' + FAN_GUST.split('/').at(-1)!],
  evade: ['evade.wav'], break: ['break_h.mp3'], parry: ['perfect_h1.mp3', 'perfect_h2.mp3'], heavy: ['crit_a.ogg'],
  good: ['good_h.mp3'], hurt: ['hurt_h.mp3'], swing: ['swing_b.ogg'],
  rushHit: ['rushHit_h1.mp3', 'rushHit_h2.mp3', 'rushHit_h3.mp3'], intro: ['intro_h.wav'],
}
for (const kv of (params.get('sfx') ?? '').split(',')) { const [k, v] = kv.split(':'); if (k !== undefined && v !== undefined && k in SND_FILES) SND_FILES[k as SndSlot] = [`${k}_${v}.ogg`] }
const SND_BUF = new Map<SndSlot, AudioBuffer[]>()
let sndLoading = false
function loadSounds(): void {
  const a = audio()
  if (a === null || sndLoading) return
  sndLoading = true
  for (const slot of Object.keys(SND_FILES) as SndSlot[]) {
    void Promise.all(SND_FILES[slot].map((f) => fetch(`realm/sfx/duel/${f}`).then((r) => r.arrayBuffer()).then((b) => a.decodeAudioData(b))))
      .then((bufs) => { SND_BUF.set(slot, bufs) }).catch(() => undefined)
  }
}
let rushTurn = 0, rushLast = -1
/** 받은 소리를 낸다 — 없으면 false (합성으로 대신) */
function snd(slot: SndSlot, vol = 1, delay = 0): boolean {
  const a = audio(), bufs = SND_BUF.get(slot)
  if (a === null || bufs === undefined || bufs.length === 0) return false
  let i = 0
  if (bufs.length > 1) { // 셋을 섞어 돌린다 — 바로 앞 소리는 피한다
    rushTurn = (rushTurn * 1103515245 + 12345) >>> 0
    i = (rushTurn >>> 16) % bufs.length
    if (i === rushLast) i = (i + 1) % bufs.length
    rushLast = i
  }
  play1(a, bufs[i] as AudioBuffer, vol, delay, slot === 'break' ? 3.5 : undefined)
  return true
}
function play1(a: AudioContext, buf: AudioBuffer, vol: number, delay: number, cut?:number): void {
  const src = a.createBufferSource(); src.buffer = buf
  const g = a.createGain(); g.gain.value = vol
  src.connect(g).connect(a.destination)
  const at = a.currentTime + delay
  if (cut !== undefined && buf.duration > cut) {
    g.gain.setValueAtTime(vol, at + cut * .6)
    g.gain.linearRampToValueAtTime(.0001, at + cut)
    src.start(at, 0, cut)
  } else src.start(at)
}
const bgm = cfg.standalone ? new Audio('realm/sfx/bgm_war_c7v.ogg') : null
if (bgm) { bgm.loop = true; bgm.volume = 0.3 }
function startBgm(): void { if (bgm !== null && bgm.paused) void bgm.play().catch(() => undefined) }
onDoc('visibilitychange', () => { if (document.hidden) bgm?.pause(); else if (bgmStarted) startBgm() })
let bgmStarted = false
const SFX = {
  evade: () => {
    let gain = 1
    if (params.has('silent')) return
    try {
      if (localStorage.getItem('hanbal.realm.mute') === '1') return
      const set = Number(localStorage.getItem('hanbal.realm.volume.sfx') ?? 1)
      if (Number.isFinite(set)) gain = Math.max(0, Math.min(1, set))
    } catch { /* Storage is optional in embedded play. */ }
    if (gain > 0 && !snd('evade', .84 * gain)) {
      noise(.09, .23 * gain, 3200)
      noise(.07, .18 * gain, 620, .11)
    }
  },
  good: (swing = true) => { if (swing) snd('swing', 0.5); if (!snd('good')) { tone(1150, 0.2, 'triangle', 0.2); noise(0.05, 0.3, 6000) } },
  miss: (swing = true) => { if (swing) snd('swing', 0.6); if (!snd('hurt')) { noise(0.25, 0.75, 650); tone(110, 0.25, 'sine', 0.45, 0.5) } },
  rushHit: () => { if (!snd('rushHit', 0.8)) { noise(0.08, 0.45, 2200); tone(260, 0.07, 'square', 0.08, 0.6) } },
  fan: (strong: boolean) => { if (!snd(strong ? 'fanGust' : 'fanSwish', strong ? .72 : .58)) noise(strong ? .23 : .10, .18, 1800) },
  flag: () => { bgmStarted = true; startBgm(); if (!snd('intro')) { tone(220, 0.5, 'sawtooth', 0.12, 2); noise(0.6, 0.25, 900) } },
}
loadSounds() // 처음부터 받아 둔다 (소리판은 첫 손짓에 깨어난다)
/** 끝 도장 소리는 본편 소리 표에서 — 본편의 음소거와 효과음 크기를 따른다 */
const realmSfx = (slot: Slot): string => (import.meta.env?.BASE_URL ?? '/') + realmSnd(slot)
const realmMuted = (): boolean => { if (params.has('silent')) return true; try { return localStorage.getItem('hanbal.realm.mute') === '1' } catch { return false } }
const endCue = duelEndCue((slot, vol) => { if (!realmMuted()) playOnce(realmSfx(slot), vol * soundVolume('sfx'), 1, P.duel.endCueS) })
if (!realmMuted()) for (const slot of ['horn_victory', 'bad_big', 'tap_bell'] as const) warmOnce(realmSfx(slot)) // 도장이 박히는 순간에 늦지 않게

// ── 판
type Mode = 'field' | 'zoom' | 'intro' | 'guide' | 'ready' | 'duel' | 'end'
let mode: Mode = cfg.standalone === true ? 'field' : 'duel'
let modeAt = 0
let entranceSource: HTMLVideoElement | HTMLImageElement | null = null
let entrancePending = false
/** 등장 컷을 넘기려 한 때 — 그림이 오기를 기다리는 중이면 그 시각 (-1 = 아님) · 매 틀 다시 넘겨 본다 */
let fightWantAt = -1
const loaded = (im: HTMLImageElement | null): boolean => im === null || (im.complete && im.naturalWidth > 0)
const fightArtReady = (): boolean => loaded(sprMe) && loaded(sprFoe) && loaded(foeArt) &&
  loaded(guardArt) && DUEL_SIDES.every(side => loaded(representativeArt[side].basic) && loaded(representativeArt[side].skill) &&
    !castWaiting[side] && (castArt[side] === undefined || castReady(side) !== null))

const geometry: ArenaGeometry = { sprites: { me: cfg.me.sprite, foe: cfg.foe.sprite }, representative, px: pxMode,
  viewport: { width: 0, height: 0 }, calm: calmMotion }
const fitted = usesDaggerContact(geometry)
let duel = createArena({ seed, muMe, muFoe, tier, weapons, foeParryMaster:cfg.foe.parryMaster === true }, undefined, grabMoves, geometry)
const contactTick: Record<Side, number> = { me: -1, foe: -1 }
const representativeAttacks: Record<Side, RepresentativeAttack | undefined> = { me: undefined, foe: undefined }
const representativePose: Record<Side, { name: string; cel: number; face: number } | null> = { me: null, foe: null }
type RangedKit = 'bow' | 'sling' | 'magic'
type Point = { x: number; y: number }
interface DuelShot { kit: RangedKit; from: Point; to: Point; started: number; connected: boolean; fan?: 'swish' | 'gust' }
/** 날아가는 평타 한 발 — 판의 틱으로 센다 (멈칫 · 느린 동작에 같이 느려진다) */
interface Flight { side: Side; kit: RangedKit; from: Point; to: Point; since: number; loosed: number; hitAt: number; done: 'flying' | 'hit' | 'miss' }
const flights: Flight[] = []
const arrowArt = img('realm/raid/arrow.png')
const shots: DuelShot[] = []
const controls = arenaControls(host, advanceScreen, () => { if (mode !== 'duel' && mode !== 'ready') return; mode = 'guide'; controls.reset(); duelKeys(host, getReady) })
cleanups.push(controls.close)
let acc = 0
let last = 0
let shake = 0
interface Pop { x: number; y: number; vx: number; vy: number; text: string; color: string; t0: number; size: number }
interface Spark { x: number; y: number; vx: number; vy: number; t0: number; life: number; color: string }
const pops: Pop[] = []
const sparks: Spark[] = []
const impacts: DuelImpact[] = []
const weaponCues: WeaponCue[] = []
let hurtAt = -1e9
let foeHurtAt = -1e9

// ── 크기 · 자리
let W = 0, H = 0, dpr = 1
/**
 * 자리 셈은 틀마다 한 번 (11-22 · 열전 기법) — play()·panel() 이 한 틀에 수십 번 불려 그때마다 새 물건을 만들고
 * 노치 높이(safeProbe.offsetHeight · 화면 배치 읽기)를 다시 쟀다. 노치 높이는 크기가 바뀔 때만 다시 잰다 (-1 = 아직)
 */
let safeTopPx = -1
/** 크기·DPR 이 바뀌어 구운 판을 다 버렸다 — 다음 틀에 미리 굽기(warmNow)를 다시 돈다 */
let rewarm = false
/** 폰(손가락 화면)은 DPR 1.5 에서 시작 · 프레임 간격 가운데값이 22ms 를 넘으면 0.5 씩 1 까지 (형 11-10: 폰으로 겨루기할 때 렉이 엄청 · render/scene watchLoad 와 같은 셈) */
/** ?prof=1 일 때만 도는 구간 재기 — 기본 길엔 비용이 없다 */
const PROF = params.get('prof') === '1'
const prof: Record<string, number> = {}
let pt = 0
const pm = (k: string): void => { if (!PROF) return; if (params.get('sync') === '1') ctx.getImageData(0, 0, 1, 1); const t = performance.now(); prof[k] = (prof[k] ?? 0) + t - pt; pt = t }
const profGaps: number[] = []
let profAt = 0, profFrames = 0
/**
 * 큰 그림을 쓰는 크기로 한 번만 줄여 둔 판 — 900px 그림을 매 프레임 300px 로 줄여 그리던 것 (폰에서 가장 무거웠다 · 형 11-11)
 * 크기·DPR 이 바뀌면 새 키로 다시 굽는다.
 */
const SCALED = new Map<string, HTMLCanvasElement>()
function scaled(im: HTMLImageElement, w: number, h: number, tint: string | null = null): HTMLCanvasElement {
  const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr))
  const key = `${im.src}|${pw}x${ph}|${tint ?? ''}`
  let cv = SCALED.get(key)
  if (cv === undefined) {
    cv = document.createElement('canvas'); cv.width = pw; cv.height = ph
    const c = cv.getContext('2d') as CanvasRenderingContext2D
    c.imageSmoothingQuality = 'high'
    c.drawImage(im, 0, 0, pw, ph)
    if (tint !== null) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = tint; c.fillRect(0, 0, pw, ph) }
    SCALED.set(key, cv)
  }
  return cv
}
const BAR_CV = new Map<string, { cv: HTMLCanvasElement; dh: number }>()
/** 번지는 빛 — 한 번 구운 동그란 그라디언트 (세기는 globalAlpha 로) */
const GLOWS = new Map<string, HTMLCanvasElement>()
function glow(rgb: string, r: number): HTMLCanvasElement {
  const pr = Math.max(2, Math.round(r * dpr))
  const key = `${rgb}|${pr}`
  let cv = GLOWS.get(key)
  if (cv === undefined) {
    cv = document.createElement('canvas'); cv.width = pr * 2; cv.height = pr * 2
    const c = cv.getContext('2d') as CanvasRenderingContext2D
    const g = c.createRadialGradient(pr, pr, 0, pr, pr, pr); g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(1, `rgba(${rgb},0)`)
    c.fillStyle = g; c.fillRect(0, 0, pr * 2, pr * 2)
    GLOWS.set(key, cv)
  }
  return cv
}
/**
 * 글자를 바뀔 때만 작은 판에 굽는다 — strokeText 는 글자 윤곽을 매번 선으로 다시 그려 폰에서 무거웠다 (형 11-11).
 * 그릴 땐 drawImage 한 번 · 크기 변화(톡 튀는 효과)는 배율로.
 */
/** final: 제 글꼴로 구웠다 (false 면 글꼴 조각이 오는 중이라 대신 글꼴 — 오면 다시 굽는다) */
interface TextSprite { cv: HTMLCanvasElement; w: number; h: number; tw: number; pad: number; by: number; final: boolean }
const TXT = new Map<string, TextSprite>()
function textSprite(text: string, px: number, weight: number, top: string, bottom: string | null, stroke: string, lw: number, mid: boolean): TextSprite {
  px = Math.max(4, Math.round(px))
  const key = `${text}|${px}|${weight}|${top}|${bottom ?? ''}|${stroke}|${lw}|${mid ? 1 : 0}|${dpr}`
  let t = TXT.get(key)
  if (t === undefined) {
    const font = `${weight} ${px}px "Gowun Batang", serif`
    txtCx.font = font
    const tw = Math.ceil(txtCx.measureText(text).width)
    const pad = Math.ceil(lw) + 2, w = tw + pad * 2, h = Math.ceil(px * 1.5) + pad * 2
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr)
    const c = cv.getContext('2d') as CanvasRenderingContext2D
    c.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0)
    c.font = font; c.textAlign = 'left'; c.textBaseline = mid ? 'middle' : 'alphabetic'
    const by = mid ? h / 2 : pad + px * 1.1
    c.lineWidth = lw; c.strokeStyle = stroke; c.strokeText(text, pad, by)
    if (bottom !== null) { const g = c.createLinearGradient(0, by - px / 2, 0, by + px / 2); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g } else c.fillStyle = top
    c.fillText(text, pad, by)
    const final = fontReady(font, text)
    t = { cv, w, h, tw, pad, by, final }
    TXT.set(key, t)
    // 글꼴 조각(unicode-range)이 아직 안 온 글자는 대신 글꼴로 구워졌다 — 다 오면 버려 다음에 제 글꼴로 다시 굽는다 (예전엔 대신 글꼴이 그대로 남았다 · 11-22)
    // 받다 실패하면(오프라인 등) 대신 글꼴 판을 그대로 쓴다 — 틀마다 다시 굽지 않게
    if (!final) { const mine = t; void document.fonts.load(font, text).then(() => { if (TXT.get(key) === mine && fontReady(font, text)) TXT.delete(key); else mine.final = true }, () => { mine.final = true }) }
  }
  return t
}
/** 이 글자들에 맞는 글꼴 조각이 다 와 있나 — 고운바탕은 글자 범위마다 조각 파일이라 처음 쓰는 글자는 그때 받는다 */
function fontReady(font: string, text: string): boolean {
  try { return document.fonts.check(font, text) } catch { return true }
}
const txtCx = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D
/** 구운 글자를 (x, y) 에 — y 는 글자 기준선(또는 middle 이면 가운데) · align 은 x 가 글자의 어느 쪽인가 */
function putText(t: TextSprite, x: number, y: number, align: 'left' | 'center' | 'right', sc = 1): void {
  const ox = align === 'left' ? -t.pad : align === 'right' ? -(t.tw + t.pad) : -t.w / 2
  ctx.drawImage(t.cv, x + ox * sc, y - t.by * sc, t.w * sc, t.h * sc)
}
/** 기기 화소대로 시작(형 11-12: 빨라졌으니 해상도 올려 — 폰 1.5 에서 시작하면 도트가 뿌옇게 두 번 늘어난다) · 버거우면 0.5 씩 내린다 */
let dprCap = P.duel.dprCap
const gaps: number[] = []
function watchLoad(dt: number): void {
  if (dprCap <= 1 || dt <= 0 || dt > 500) return
  gaps.push(dt)
  if (gaps.length < 60) return
  const mid = gaps.sort((a, b) => a - b)[30]!
  gaps.length = 0
  if (mid > P.duel.dprDropMs) { dprCap = Math.max(1, dprCap - 0.5); resize() }
}
/**
 * 군사 한 줄 — 낱장 군사(누끼)를 시드 고정 난수로 한 명씩 세운다 (형 11-11: 통짜 그림은 몸이 붙고 목이 돌아갔다).
 * 사람마다 그림·좌우 뒤집기·키(±crowdHeightPx)·짙기(crowdAlphaMin~Max)·들썩임 위상을 한 번 정해 두고,
 * 매 틀 한 명씩 찍는다 — 같은 도장을 줄줄이 찍은 꼴이었다 (12-01 아트 판정: 한 줄이 통째로 같은 박자로 들썩였다).
 * 한 칸(unit)은 그림 하나 또는 붙어 서는 둘(북잡이 + 북 · 북은 들썩이지 않는다).
 * refH 가 있으면 그림 높이를 그 기준으로 맞춰 줄인다(먼 줄 — 깃발·방패·북이 사람과 제 크기 비율) · 없으면 모두 soldierH.
 * faceCenter 면 화면 가운데(두 장수)를 바라보게 뒤집는다(먼 줄은 옆모습) · 아니면 반반.
 * 그림은 크기·빛깔(shade)마다 한 번 줄여 구운 판(scaled)을 쓴다. 발은 바닥선(feet)에 닿는다.
 */
interface Soldier { readonly tile: HTMLCanvasElement; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly flip: boolean; readonly alpha: number; readonly phase: number; readonly bob: number }
interface CrowdOpts { readonly refH?: number; readonly faceCenter?: boolean }
const ROWS = new Map<string, Soldier[]>()
function crowdRow(units: readonly (readonly HTMLImageElement[])[], x0: number, w: number, feet: number, soldierH: number, salt: number, shade: string, o: CrowdOpts = {}): Soldier[] {
  const R = P.duel
  const key = `${salt}|${Math.round(x0)},${Math.round(w)},${Math.round(feet)}x${Math.round(soldierH)}@${dpr}|${shade}`
  let row = ROWS.get(key)
  if (row === undefined) {
    row = []
    const rng = makeRng((cfg.seed ^ Math.imul(salt, 0x9e3779b1)) >>> 0)
    let prev = -1
    for (let x = x0 - soldierH * 0.15; x < x0 + w; ) {
      let i = rng.int(0, units.length - 1)
      if (i === prev) i = (i + 1) % units.length
      prev = i
      const unit = units[i] as readonly HTMLImageElement[]
      const s = 1 + rng.range(-R.crowdHeightPx, R.crowdHeightPx) / soldierH
      const y0 = feet - rng.range(0, soldierH * R.crowdJitterY)
      const flip = o.faceCenter === true ? x > W / 2 : rng.chance(0.5)
      const alpha = rng.range(R.crowdAlphaMin, R.crowdAlphaMax), phase = rng.range(0, Math.PI * 2)
      const members = flip ? [...unit].reverse() : unit
      let ux = x
      for (const im of members) {
        const dh = Math.max(4, Math.round((o.refH !== undefined ? soldierH * im.naturalHeight / o.refH : soldierH) * s))
        const dw = Math.max(1, Math.round(dh * im.naturalWidth / im.naturalHeight))
        row.push({ tile: scaled(im, dw, dh, shade), x: ux, y: y0 - dh, w: dw, h: dh, flip, alpha, phase, bob: im === unit[0] ? 1 : 0 })
        ux += dw * 0.9
      }
      x += (ux - x) * rng.range(R.crowdStepMin, R.crowdStepMax)
    }
    ROWS.set(key, row)
  }
  return row
}
/** 한 줄을 이 틀에 찍는다 — 사람마다 다른 위상으로 crowdBobMs 마다 한 번 뛰어오른다 (amp px) · 짙기는 사람마다 × mul */
function drawCrowd(row: readonly Soldier[], now: number, amp: number, mul: number): void {
  const k = Math.PI / P.duel.crowdBobMs
  for (const s of row) {
    const dy = calmMotion ? 0 : -Math.abs(Math.sin(now * k + s.phase)) * amp * s.bob
    ctx.globalAlpha = s.alpha * mul
    if (s.flip) { ctx.save(); ctx.translate(s.x + s.w, s.y + dy); ctx.scale(-1, 1); ctx.drawImage(s.tile, 0, 0, s.w, s.h); ctx.restore() }
    else ctx.drawImage(s.tile, s.x, s.y + dy, s.w, s.h)
  }
  ctx.globalAlpha = 1
}
/** 땅이 시작되는 화면 높이 — 장수가 가장 뒤로 물러선 자리 바로 위 (배경 그림의 땅 선과 군중의 발을 여기 맞춘다) */
const groundLine = (): number => projectArenaPoint({ x: 50, y: 0 }, geometry.viewport, fitted).y - H * P.duel.bgGroundRoom
/** 바탕(전장 그림 + 어둡게 덮는 그라디언트)은 크기가 바뀔 때만 한 번 굽는다 — 화면 가득 큰 그림을 매 프레임 늘려 그리던 것 */
let bgBaked: HTMLCanvasElement | null = null
let bgKey = ''
function bakedBg(): HTMLCanvasElement | null {
  if (!bg.complete || bg.naturalWidth === 0) return null
  const key = `${W}x${H}@${dpr}`
  if (bgBaked !== null && bgKey === key) return bgBaked
  const cv = bgBaked ?? document.createElement('canvas')
  if (cv.parentNode === null) host.insertBefore(cv, canvas) // 바탕은 밑 판에 — 위 판은 투명으로 비워 두고 매 프레임 바탕을 다시 그리지 않는다
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
  const c = cv.getContext('2d') as CanvasRenderingContext2D
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  // 그림의 땅 선을 장수가 서는 자리에 맞춘다 — 위로 당기고, 아래가 모자라면 그만큼 키운다
  const g = P.duel.bgGround[/battle-([a-z-]+)\.jpg/.exec(bg.src)?.[1] ?? ''] ?? P.duel.bgGroundElse, line = groundLine()
  const s = Math.max(W / bg.naturalWidth, H / bg.naturalHeight, (H - line) / ((1 - g) * bg.naturalHeight))
  const top = Math.min(0, Math.max(H - bg.naturalHeight * s, line - g * bg.naturalHeight * s))
  c.drawImage(bg, (W - bg.naturalWidth * s) / 2, top, bg.naturalWidth * s, bg.naturalHeight * s)
  // 뒷줄 군사는 여기 굽지 않는다 — 사람마다 따로 들썩이게 위 판에 매 틀 (drawDuel · 12-01)
  const shade = c.createLinearGradient(0, 0, 0, H)
  shade.addColorStop(0, 'rgba(8,5,3,.7)'); shade.addColorStop(0.55, 'rgba(8,5,3,.5)'); shade.addColorStop(0.82, 'rgba(8,5,3,.2)'); shade.addColorStop(1, 'rgba(8,5,3,.35)')
  c.fillStyle = shade; c.fillRect(0, 0, W, H)
  bgBaked = cv; bgKey = key
  return cv
}
function resize(): void {
  TXT.clear(); SCALED.clear(); GLOWS.clear(); BAR_CV.clear()

  safeTopPx = -1; rewarm = true
  dpr = Math.min(dprCap, devicePixelRatio || 1)
  W = innerWidth; H = innerHeight
  geometry.viewport = { width: W, height: H }
  impacts.length = 0; weaponCues.length = 0
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
}
on('resize', resize)
resize()
/** 위 띠(시간 판) 크기 — 폰은 그대로, 넓은 화면은 키운다 (PC 에서 너무 가늘고 작았다) */
const hudTw = (): number => Math.min(150, Math.max(90, Math.min(W * 0.24, H * 0.16)))
/** 폰 노치(카메라) 높이 — env(safe-area-inset-top) 을 한 번 재 둔다 (형 11-11: 시간 판이 카메라에 걸림) */
const safeProbe = document.createElement('div')
safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:env(safe-area-inset-top, 0px);pointer-events:none;visibility:hidden'
host.appendChild(safeProbe)
const safeTop = (): number => safeTopPx >= 0 ? safeTopPx : (safeTopPx = safeProbe.offsetHeight)
/** 폰(좁은 화면)은 체력 막대를 시간 판 아래 한 줄에 길게 — 시간 판 옆에 두면 너무 짧았다 (형 11-11) */
const narrowHud = (): boolean => W < 560
const hudBarH = (): number => Math.round(Math.max(10, Math.min(20, hudTw() * 0.13)))

// ── 손
function advanceScreen(): boolean {
  if (mode === 'field' && flagBtn) { flagBtn.click(); return true }
  if (mode === 'zoom' || mode === 'guide' || mode === 'ready') return true
  if (mode === 'intro') { fight(); return true }
  if (mode !== 'end') return false
  const age = performance.now() - endAt
  if (age > 900 && koSkippable(age / 1000)) {
    if (cfg.standalone) { seed = (seed + 1) >>> 0; begin() }
    else close()
  }
  return true
}
canvas.addEventListener('pointerdown', e => {
  e.preventDefault()
  if (mode === 'intro' || mode === 'end') advanceScreen()
})
flagBtn?.addEventListener('click', () => {
  audio(); SFX.flag()
  flagBtn.classList.add('hide')
  mode = 'zoom'; modeAt = performance.now()
})
skipBtn.addEventListener('click', fight)

function begin(): void {
  duel = createArena({ seed, muMe, muFoe, tier, weapons, foeParryMaster:cfg.foe.parryMaster === true, opening: { gap: P.duel.openGap, holdSec: P.duel.openHoldSec } }, undefined, grabMoves, geometry)
  contactTick.me = contactTick.foe = -1
  representativeAttacks.me = representativeAttacks.foe = undefined
  representativePose.me = representativePose.foe = null
  shots.length = 0; flights.length = 0
  controls.show(false)
  pops.length = 0; sparks.length = 0; impacts.length = 0; weaponCues.length = 0
  acc = 0; last = 0; shake = 0
  hurtAt = -1e9; foeHurtAt = -1e9; meHit.reset(); foeHit.reset()
  mode = 'intro'; modeAt = performance.now(); endAt = 0; fightWantAt = -1
  endCue.reset()
  entranceSource = foeArt
  entrancePending = foeLoop !== null
  skipBtn.hidden = false
  if (foeLoop !== null && document.visibilityState === 'visible') {
    try { foeLoop.currentTime = 0 } catch { /* 아직 안 받았다 */ }
    void foeLoop.play().catch(() => undefined)
  }
  if (P.duel.loopIntroMs <= 0) fight()
}

/** 등장 컷을 보는 동안에는 셈이 멈춘다. 넘기는 탭이 첫 공격 입력으로 새지 않는다. */
function fight(): void {
  if (mode !== 'intro') return
  // 두 장수 띠·적장 초상이 아직 안 왔으면 등장 컷에 조금 더 머문다 — 판이 열렸는데 상대가 안 보이고 가운데 액자가 비었다 (12-01 아트 판정 · 느린 폰) · 셈은 아직 안 돈다
  const now = performance.now()
  if (!fightArtReady()) {
    if (fightWantAt < 0) fightWantAt = now
    if (now - fightWantAt < P.duel.artWaitMs) return
  }
  fightWantAt = -1
  foeLoop?.pause()
  skipBtn.hidden = true
  controls.show(true); acc = 0; last = 0
  modeAt = performance.now()
  // 첫 겨루기에서는 손잡이 설명부터 — 다 읽고 누를 때까지 기다린다 (형 12-14 「어떻게 싸우는지도 모르는데 너무 빠르게 시작」)
  if (cfg.standalone !== true && duelGuide(host, getReady, isMaster(duel.opts))) mode = 'guide'
  else getReady()
}
/** 마주 서서 「준비」 → 「시작!」 — 그동안 셈이 멈춰 있고 손잡이 자리를 볼 수 있다 */
function getReady(): void { mode = 'ready'; modeAt = performance.now(); controls.reset(); snd('evade', 0.5) }
function go(now: number): void { mode = 'duel'; modeAt = now; goAt = now; acc = 0; last = now; controls.reset(); snd('intro') }
let goAt = -1e9

/** Face-off uses the same entrants as the following battle, including campaign opponents with an entrance film. */
function drawEntrance(now: number): void {
  const age = now - modeAt
  if (entrancePending) {
    if (foeLoop && foeLoop.readyState >= 2 && foeLoop.videoWidth > 0) {
      entranceSource = foeLoop
      entrancePending = false
    } else if (age >= P.duel.loopWaitMs) {
      entrancePending = false
      foeLoop?.pause()
    }
  }
  const duration = Math.min(3200, P.duel.loopIntroMs)
  ctx.save()
  const fade = Math.min(220, P.duel.loopFadeMs)
  if (fade > 0 && !calmMotion && fightWantAt < 0) ctx.globalAlpha = Math.max(0, Math.min(1,(duration-age)/fade))
  drawVersus(ctx,W,H,bg,
    {name:cfg.me.name, cut:meCut, art:artReady(meArt)?meArt:meFace, facesLeft:cfg.me.sprite==='haebi', fallback:(x,y,h)=>sprite(sprMe,0,x,y,h,false,null)},
    {name:cfg.foe.name, cut:foeCut, art:entranceSource??foeFace, facesLeft:cfg.foe.sprite==='haebi', fallback:(x,y,h)=>sprite(sprFoe,0,x,y,h,true,null)},age,calmMotion)
  if (isMaster(duel.opts)) {
    const hint = textSprite(tr('duel.guideMaster'), Math.min(17,H*.034), 600, '#e3d4bd', null, '#171414', 2, false)
    putText(hint,W/2,H*.974,'center',Math.min(1,(W-40)/hint.w))
  }
  ctx.restore()
  if (age >= duration) fight()
}

/** 끝 — 「승리 · 패배 · 비김」만 크게 쾅 떴다가 저절로 닫힌다 (형 11-09: 체력·시간 숫자 · 확인 버튼 필요 없다) */
const RESULT: Record<string, { word: string; col: string }> = {
  ko: { word: tr('duel.win'), col: '#ffd98a' }, win: { word: tr('duel.win'), col: '#ffd98a' }, draw: { word: tr('duel.draw'), col: '#e9e1cf' },
  lose: { word: tr('duel.lose'), col: '#ff9a88' }, kod: { word: tr('duel.lose'), col: '#ff9a88' },
}
let endAt = 0
const END_MS = 1500
/** Show the result when all defeated fighters have finished falling. */
function koMs(): number {
  if (duel.over === null || (duel.me.hp > 0 && duel.foe.hp > 0)) return 0
  const duration = (im: HTMLImageElement): number => {
    const a = atlasOf(im)
    return (KO_END.defeat.freeze + fallTime(fallCells(a.fall, a.hit, a.dead)) + KO.hold) * 1000
  }
  return Math.max(duel.me.hp === 0 ? duration(sprMe) : 0, duel.foe.hp === 0 ? duration(sprFoe) : 0)
}
function drawEnd(now: number): void {
  const r = RESULT[duel.over ?? 'draw'] as { word: string; col: string }
  const age = now - endAt - koMs(), stamp = P.duel.endStampMs
  if (age < 0) return
  endCue.at(duel.over, age)
  const k = Math.min(1, age / stamp)
  // 하스스톤처럼 — 크게 떨어져 쾅 박히고(살짝 눌렸다 튐) 빛이 터진다
  const sc = age < stamp ? 2.4 - 1.4 * (1 - (1 - k) ** 3) : 1 + 0.06 * Math.max(0, Math.sin((age - stamp) / 60)) * Math.max(0, 1 - (age - stamp) / 400)
  ctx.save()
  ctx.fillStyle = `rgba(0,0,0,${0.5 * k})`; ctx.fillRect(0, 0, W, H)
  if (age > 200 && age < 700) {
    // 터지는 빛 — 구운 둥근 빛 한 장 (틀마다 그라디언트를 새로 지어 화면 가득 더해 칠하던 것 · 고른 빛이라 작게 구워 늘려도 같다)
    const gr = Math.min(W, H) * 0.6
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45 * (1 - (age - 200) / 500)
    ctx.drawImage(glow('255,230,160', gr * P.duel.endGlowRes), W / 2 - gr, H * 0.45 - gr, gr * 2, gr * 2)
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }
  ctx.translate(W / 2, H * 0.45); ctx.scale(sc, sc)
  ctx.globalAlpha = k
  // 글자는 구운 판 (틀마다 큰 글자 윤곽을 다시 긋던 것 · 11-22) — 쾅 떨어지는 동안(2.4배→1배)은 두 배로 구운 판을 줄여서
  const big = age < stamp
  putText(endSprite(r.word, r.col, big ? 2 : 1), 0, 0, 'center', big ? 0.5 : 1)
  ctx.restore()
  if (age > END_MS && cfg.standalone !== true) close()
}
/** 시작 — 두 이름판이 양쪽에서 미끄러져 들어와 가운데서 부딪힌다 (짧게 · 첫 고리 전) */
// ── 일이 났을 때
function burst(x: number, y: number, n: number, color: string, speed: number, now: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 3) * 0.37
    const v = speed * (0.45 + ((i * 37) % 10) / 10)
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now, life: 320 + (i % 5) * 70, color })
  }
}
function position(f: Point): Point {
  // 원근이 있는 들판. 위쪽 HUD와 아래 조작 영역 사이에 발을 놓는다.
  return projectArenaPoint(f, geometry.viewport, fitted)
}
const SHOT_MS: Record<RangedKit, number> = { bow: 140, sling: 175, magic: 240 }

function torso(point: Point): Point {
  const at = position(point)
  return { x: at.x, y: at.y - H * P.duel.impact.torsoH }
}

function nearSide(source: Side, target: Side): Point {
  const from = torso(duel[source]), to = torso(duel[target])
  const dx = from.x - to.x, dy = from.y - to.y
  const d = Math.hypot(dx, dy) || 1
  const offset = Math.min(H * P.duel.impact.nearSideH, d * .30) / d
  return { x: to.x + dx * offset, y: to.y + dy * offset }
}

function strikePoint(e: Strike): Point {
  return e.point ?? nearSide(opponent(e.target), e.target)
}

const fanSide = (side: Side): boolean => usesFan(cfg[side].sprite, weapons[side])

function weaponTrail(side: Side): ImpactTrail {
  const kit = weapons[side]
  if (rangedRepresentative(kit)) return 'none'
  return kit === 'spear' || kit === 'dagger' ? 'thrust' : 'swing'
}

function effectView(side: Side): EffectView {
  const frame = (who: Side) => ({
    sprite: cfg[who].sprite, foot: position(duel[who]), atlas: atlasOf(who==='me' ? sprMe : sprFoe),
    body: representativeBodyHeight(who==='me' ? sprMe : sprFoe, cfg[who].sprite),
  })
  return {attacker: frame(side), defender: frame(opponent(side)), reduced: calmMotion}
}

interface EffectOrigin { from: Point; weapon?: Point; to?: Point; aim?: Point; beat?: number | undefined }

/** 이번 휘두름에서 앞으로 내딛는 화소 (그림 화소 · 쏘는 무기는 없음) — 상대 몸통 앞까지, 멀면 무기가 닿는 끝까지만 */
function lungeOf(side: Side, actor: CastActor, at = duel.t): number {
  const swing = representativeAttacks[side]
  if (!swing || rangedRepresentative(weapons[side])) return 0
  const me = position(duel[side]), foe = position(duel[opponent(side)]), unit = position({ x: 1, y: 0 }).x - position({ x: 0, y: 0 }).x
  const reach = Math.min(Math.abs(foe.x - me.x), (duel.reach[side] + FIGHTER_RADIUS) * unit) / duelPixelScale(CAST_CELL)
  return castLunge(actor, swing, at, reach - P.duel.lungeBodyPx)
}

/** 새로 그린 장수: 때리는 칸에 그려진 무기 끝에서 타격과 화살이 나온다. */
function castOrigin(side: Side, strike?: Strike): EffectOrigin | null {
  const art = castReady(side), counter = duel.counter
  if (!art || strike?.contact === 'grapple') return null
  const grab = strike?.contact === 'counterHit' && counter?.kind === 'grapple'
  const beat = grab ? counter.lastBeat ?? 0 : 0
  const row = representativeAttacks[side]?.row
  const weapon = castWeapon(art.actor, grab ? 'skill' : row === 1 ? 'basicB' : 'basicA', beat)
  if (!weapon) return null
  const foot = position(duel[side]), face = duel[side].faceX < 0 ? -1 : 1, scale = duelPixelScale(CAST_CELL)
  const step = grab || !representativeAttacks[side] ? 0 : lungeOf(side, art.actor, representativeAttacks[side]!.hitAt)
  const tip = { x: foot.x + face * (weapon.tip.x + step) * scale, y: foot.y + weapon.tip.y * scale }
  return { from: tip, weapon: tip, beat, ...(strike || rangedRepresentative(weapons[side]) ? {} : { to: tip }) }
}

function effectOrigin(side:Side, strike?:Strike): EffectOrigin | null | undefined {
  if (castMembers[side]) return castOrigin(side, strike)
  if (!representatives[side]) return null
  const view=effectView(side)
  if (strike?.contact==='counterHit' && grabMoves[side]) return grabEffectGeometry(duel,side,view,strike)
  const swing=representativeAttacks[side]
  return swing ? basicEffectGeometry(duel,side,swing,view,strike) : null
}

// Damage, block and parry keep their simulation point. A whiff follows the drawn weapon only.
function impact(kind: ImpactKind, side: Side, fallback: Point, now: number, strike?: Strike): void {
  const visual=effectOrigin(side,strike)
  const from=visual?.from ?? torso(duel[side])
  const point=visual?.to ?? fallback
  const grab=strike?.contact==='counterHit'
  if (!fanSide(side) && !calmMotion && artReady(weaponFxSheet)) {
    const kit=weapons[side], defender=opponent(side)
    const painter=effectView(side).attacker
    const weapon=visual?.weapon ?? point
    const groundSource={x:weapon.x,y:Math.max(painter.foot.y-painter.body*.06,Math.min(painter.foot.y+painter.body*.08,weapon.y))}
    const dx=point.x-from.x, dy=point.y-from.y
    const length=Math.hypot(dx,dy)
    const aim=visual?.aim ?? (length ? {x:dx/length,y:dy/length} : {x:duel[side].faceX<0?-1:1,y:0})
    const beat=visual?.beat ?? 0
    const row=representativeAttacks[side]?.row ?? 0
    const reverse=grab ? (kit==='dagger'||kit==='whip') && beat%2===1 : row===1 && (kit==='sword'||kit==='axe'||kit==='whip')
    weaponCues.push({
      kit, mode:kind==='miss' ? 'miss' : grab ? 'grab' : 'basic',
      point:kind==='miss' && rangedRepresentative(kit) ? from : point, aim,
      foot:position(duel[defender]), groundSource, body:painter.body, reverse, start:now,
    })
    if (kind==='hit' || kind==='miss') return
  }
  impacts.push(duelImpact(kind,calmMotion || artReady(weaponFxSheet) || grab ? 'none' : weaponTrail(side),from,point,now))
}

function paintsTrail(side: Side): boolean {
  const hero = representatives[side] ?? castMembers[side]
  return !!hero && hasWeaponTrail(hero.sprite, weapons[side]) && (castMembers[side] ? castReady(side) !== null : artReady(representativeArt[side].basic))
}

function whiffImpact(side: Side, now: number): void {
  // The painted weapon's own trail already sweeps through the empty space.
  if (paintsTrail(side)) return
  if (weaponTrail(side) === 'none') return // The projectile already shows its complete path.
  const f = duel[side], reach = duel.reach[side]
  const dagger = duel.lastDaggerContact
  if (dagger?.tick === duel.t && dagger.side === side) {
    const blade = dagger.blades[0]!
    const tip = blade.reduce((end, p) => f.faceX * (p.x - end.x) > 0 ? p : end)
    impact('miss', side, tip, now)
    return
  }
  impact('miss', side, torso({
    x: Math.max(4, Math.min(96, f.x + f.faceX * reach)),
    y: Math.max(3, Math.min(49, f.y + f.faceY * reach)),
  }), now)
}

function addRepresentativeShot(kit: RangedKit, from: Point, to: Point, now: number, connected: boolean, fan?: DuelShot['fan']): void {
  shots.push({ kit, from, to, started: now, connected, ...(fan ? { fan } : {}) })
  if (fan) SFX.fan(fan === 'gust')
}

/** 놓는 순간 그려진 활끝 · 방울의 자리 — 그림은 규칙보다 앞선 시각이라 앞당긴 휘두름으로 잰다 */
function looseFrom(side: Side, kit: RangedKit, swing: RepresentativeAttack): Point | undefined {
  if (castMembers[side] || !representatives[side]) return effectOrigin(side)?.from
  return basicEffectGeometry(duel, side, loosedSwing(kit, swing), effectView(side))?.weapon
}

function updateRepresentativeAttacks(strikes: readonly Strike[], now: number): void {
  for (const side of DUEL_SIDES) {
    const kit = weapons[side]
    const f = duel[side], target = opponent(side)
    const swing = fitted ? duel.swings[side] : observeRepresentativeAttack(f, representativeAttacks[side])
    representativeAttacks[side] = swing
    if (!swing || !rangedRepresentative(kit)) continue
    // 떠나는 순간 — 그려진 활끝에서 놓는다. 맞는 순간까지 상대를 따라가 겨눈 곳이 어긋나 보이지 않는다
    if (!fanSide(side) && f.action === 'attack' && f.since === swing.since && loosedSwing(kit, swing).hitAt === duel.t && swing.hitAt > duel.t) {
      flights.push({ side, kit, from: looseFrom(side, kit, swing) ?? torso(f), to: torso(duel[target]), since: swing.since, loosed: duel.t, hitAt: swing.hitAt, done: 'flying' })
    }
    if (swing.hitAt !== duel.t) continue
    const connected = strikes.find(strike => strike.target === target &&
      (strike.contact === 'hit' || strike.contact === 'block' || strike.contact === 'parry'))
    if (!connected && (f.action !== 'attack' || f.since !== swing.since)) continue
    const to = connected ? strikePoint(connected) : torso({
      x: Math.max(4, Math.min(96, f.x + swing.aimX * duel.reach[side])),
      y: Math.max(3, Math.min(49, f.y + swing.aimY * duel.reach[side])),
    })
    const visual=effectOrigin(side,connected)
    const flight = flights.find(shot => shot.side === side && shot.since === swing.since && shot.done === 'flying')
    if (flight) { flight.done = connected ? 'hit' : 'miss'; flight.to = visual?.to ?? to }
    else addRepresentativeShot(kit, visual?.from ?? torso(f), visual?.to ?? to, now, connected !== undefined, fanSide(side) ? 'swish' : undefined)
    if (!connected && !paintsTrail(side)) impact('miss',side,to,now)
  }
}

function drawFlights(): void {
  const F = P.duel.trail.flight, hz = P.duel.hz
  for (let i = flights.length - 1; i >= 0; i--) {
    const shot = flights[i]!, span = Math.max(1, shot.hitAt - shot.loosed), late = (duel.t - shot.hitAt) / hz
    // 쏜 뒤 맞아서 끊긴 화살은 빗나간 것으로 지나간다
    if (shot.done === 'flying' && duel.t > shot.hitAt) shot.done = 'miss'
    if (duel.t < shot.loosed || late > F.hold) { flights.splice(i, 1); continue }
    if (shot.done === 'flying') shot.to = torso(duel[opponent(shot.side)])
    const { from, to, kit } = shot
    // 맞으면 그 자리에 꽂혀 잠깐 남고 · 빗나가면 겨눈 쪽으로 더 날아간다
    const k = shot.done === 'hit' ? 1 : (duel.t - shot.loosed + 1) / (span + 1) * (shot.done === 'miss' ? 1 + F.over * Math.max(0, late) / F.hold : 1)
    const arc = kit === 'sling' ? H * .05 : 0
    const at = (u: number) => ({ x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u - Math.sin(Math.PI * Math.min(1, u)) * arc })
    const fade = shot.done === 'flying' ? 1 : Math.max(0, 1 - late / F.hold)
    const p = at(k), before = at(Math.max(0, k - .05)), body = H * P.duel.trail.shot.bodyH, size = body * F.size[kit]
    ctx.save()
    ctx.globalAlpha *= fade
    if (shot.done !== 'hit' && kit !== 'magic') drawShotTrail(ctx, kit, at, k, .2, body)
    ctx.translate(p.x, p.y)
    ctx.imageSmoothingEnabled = false
    if (kit === 'bow' && ready(arrowArt)) {
      ctx.rotate(k < .05 ? Math.atan2(to.y - from.y, to.x - from.x) : Math.atan2(p.y - before.y, p.x - before.x))
      // 촉이 맞는 점에 닿게 — 그림은 촉이 오른쪽
      ctx.drawImage(arrowArt, -size * .87, -size / 2, size, size)
    } else if (kit === 'sling') {
      ctx.fillStyle = '#17110b'; ctx.beginPath(); ctx.arc(0, 0, size * .62, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#a89f90'; ctx.beginPath(); ctx.arc(-size * .06, -size * .08, size * .46, 0, Math.PI * 2); ctx.fill()
    } else if (kit === 'magic') {
      // 방울 소리의 물결 — 나아갈수록 퍼진다
      ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x)); ctx.lineCap = 'round'
      for (const [n, color] of P.duel.trail.color.magic.slice(0, 2).entries()) {
        const r = size * (1 + Math.min(1, k)) * (1 - n * .34)
        ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, size * .16)
        ctx.beginPath(); ctx.arc(-r, 0, r, -.85, .85); ctx.stroke()
      }
    }
    ctx.restore()
  }
}

function drawRepresentativeShots(now: number): void {
  drawFlights()
  for (let i = shots.length - 1; i >= 0; i--) {
    const shot = shots[i]!
    const t = (now - shot.started) / (shot.fan === 'gust' ? 380 : SHOT_MS[shot.kit])
    if (t >= 1) { shots.splice(i, 1); continue }
    const { from, to, kit } = shot
    if (shot.fan) {
      const strong = shot.fan === 'gust'
      const direction = Math.sign(to.x - from.x) || 1
      const reach = direction * Math.max(H * .06, Math.abs(to.x - from.x))
      drawFanGust(ctx, from.x, from.y, reach, to.y - from.y - H * (strong ? .08 : .035), strong ? 3 : 1, t)
      continue
    }
    // Impact is in the current arena tick. Keep the last part of the flight
    // briefly visible, while a miss continues onward along the original aim.
    const k = shot.connected ? 1 : Math.min(1, .28 + t * 1.35)
    const arc = kit === 'sling' ? H * .05 : 0
    const at = (u: number) => ({ x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u - Math.sin(Math.PI * u) * arc })
    drawShotTrail(ctx, kit, at, k, t, H * P.duel.trail.shot.bodyH)
  }
}

function grabImpact(side:Side, kit:NonNullable<ReturnType<typeof weaponGrab>>['kit'], now:number, strike:Strike): void {
  const visual=effectOrigin(side,strike)
  const point=visual?.to ?? strikePoint(strike)
  if (rangedRepresentative(kit)) addRepresentativeShot(kit, visual?.from ?? torso(duel[side]), point, now, true, fanSide(side) ? 'gust' : undefined)
  impact('hit',side,point,now,strike)
  if (!calmMotion) shake = P.duel.shake * (kit === 'axe' || kit === 'spear' ? .75 : .40)
  if (kit === 'axe' || kit === 'spear') {
    if (!snd('heavy', .75)) SFX.rushHit()
  } else SFX.rushHit()
}

function contact(e: Strike, now: number): void {
  const ours = e.target === 'me', f = ours ? duel.me : duel.foe
  const attacker = opponent(e.target)
  if ((e.contact === 'hit' || e.contact === 'block') && duel[attacker].hitAt === duel.t) contactTick[attacker] = duel.t
  const p = position(f), y = p.y - H * .12
  const labelOffset = Math.sign(p.x - position(duel[attacker]).x) * H * P.duel.impact.labelSideH
  const labelY = y - H * P.duel.impact.labelLiftH
  if (e.contact === 'parry' || e.contact === 'grapple') {
    const parry = e.contact === 'parry'
    const counter = duel.counter
    const opened = parry && counter?.kind === 'opening' && counter.owner === e.target && counter.since === duel.t
    const postureBreak = !parry && counter?.kind === 'grapple' && counter.breaksPosture
    if (parry && !snd('parry')) tone(2050,.25,'triangle',.19)
    if ((opened || postureBreak) && !snd('break',.9)) tone(110,.35,'triangle',.38,.35)
    const color = parry ? '#effcff' : '#ffd57b'
    if (parry) impact('parry', attacker, strikePoint(e), now, e)
    else if (!calmMotion) {
      const caught = grabMoves[attacker] ? grabEffectGeometry(duel,attacker,effectView(attacker),e) : undefined
      const at = caught?.to ?? nearSide(attacker,e.target)
      burst(at.x,at.y,7,color,2.5,now)
    }
    if (parry) pops.push({ x:p.x + labelOffset,y:labelY,vx:0,vy:-H*.10,text:tr(ours ? 'duel.parry' : 'duel.enemyParry'),color,t0:now,size:Math.max(20,H*.06) })
    return
  }
  const grab = e.contact === 'counterHit' ? grabMoves[attacker] : null
  if (grab) {
    grabImpact(attacker, grab.kit, now, e)
    if (ours) { hurtAt = now; meHit.hit(now,hitStrength(e.damage,f.maxHp)) }
    else { foeHurtAt = now; foeHit.hit(now,hitStrength(e.damage,f.maxHp)) }
  } else if (e.contact === 'block') SFX.good(!fanSide(attacker))
  else {
    if (ours) { SFX.miss(!fanSide(attacker)); hurtAt = now; meHit.hit(now, hitStrength(e.damage, f.maxHp)) }
    else { SFX.rushHit(); foeHurtAt = now; foeHit.hit(now, hitStrength(e.damage, f.maxHp)) }
    shake = calmMotion ? 0 : P.duel.shake * .35
  }
  if (!grab && e.contact === 'counterHit' && duel.counter && duel.t - duel.counter.since === Math.round(COUNTER.beats[2] * P.duel.hz)) {
    tone(92, .20, 'triangle', .3, .35)
    if (!calmMotion) shake = P.duel.shake * .65
  }
  const blocked = e.contact === 'block'
  const color = blocked ? '#d2eaf7' : ours ? '#ff917c' : '#ffe0a0'
  if (!grab) impact(blocked ? 'block' : 'hit', attacker, strikePoint(e), now, e)
  pops.push({ x:p.x + labelOffset,y:labelY,vx:0,vy:-H*.11,
    text:blocked ? tr('duel.block') : e.damage > 0 ? '−'+e.damage : '',color,t0:now,size:Math.max(18,H*.053) })
}

function cover(im: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  if (!im.complete || im.naturalWidth === 0) return
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight)
  ctx.drawImage(im, x + (w - im.naturalWidth * s) / 2, y + (h - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s)
}
const PX_NAME = /\/(gen-[^/]+)\.png/
/** 띠 그림의 칸 표 · 도트인가 · 발 줄 — 그림 주소마다 한 번 (틀마다 주소에 정규식·includes 를 네 번씩 돌렸다) · 주소가 바뀌면(없는 그림 → 옛 띠) 다시 */
interface SprMeta { readonly src: string; readonly name: string; readonly atlas: FighterAtlas; readonly px: boolean; readonly feet: number | undefined }
const SPR_META = new WeakMap<HTMLImageElement, SprMeta>()
function sprMeta(im: HTMLImageElement): SprMeta {
  const src = im.src
  let m = SPR_META.get(im)
  if (m === undefined || m.src !== src) {
    const name = (PX_NAME.exec(src) ?? [])[1], sheet = src.includes('/duel/sprites/')
    const px = src.includes('/anim-px/')
    m = { src, name: name?.slice(4) ?? '', atlas: sheet ? DUEL_ATLASES[name?.slice(4) ?? ''] ?? LEGACY_ATLAS : px ? pxAtlas(name?.slice(4) ?? '') : LEGACY_ATLAS, px: sheet || px, feet: SPRITE_PX[name ?? '']?.feet }
    SPR_META.set(im, m)
  }
  return m
}
/**
 * 덧 띠 (anim-px/gen-X-x.png · 20 칸부터 · 열전과 같은 길) — 계획이 20 칸 넘게 쓰는 도트 띠만 한 번 받는다 · 못 받으면 null.
 * 아직 안 왔으면 그 칸을 쓰는 일(쓰러짐 넷 · 버릇)을 뺀 칸 표로 (빈 칸을 그리지 않는다)
 */
const COMPANIONS = new WeakMap<HTMLImageElement, HTMLImageElement | null>()
function companionImg(im: HTMLImageElement): HTMLImageElement | null {
  if (COMPANIONS.has(im)) return COMPANIONS.get(im) ?? null
  const m = sprMeta(im), name = (PX_NAME.exec(m.src) ?? [])[1]
  const c = m.px && name !== undefined && usesCompanion(m.atlas.plan ?? null) ? img(`realm/anim-px/${name}-x.png`) : null
  COMPANIONS.set(im, c)
  return c
}
const ready = (im: HTMLImageElement | null): im is HTMLImageElement => im !== null && im.complete && im.naturalWidth > 0
const LEAN = new WeakMap<FighterAtlas, Map<number, FighterAtlas>>()
/** Optional sheets join the active motion only once their textures are ready. */
function atlasOf(im: HTMLImageElement): FighterAtlas {
  const { atlas, name, px } = sprMeta(im)
  if (!px) return atlas
  const companion = !atlas.plan || !usesCompanion(atlas.plan) || ready(companionImg(im))
  const reaction = !reactionImages.has(name) || ready(reactionImages.get(name) ?? null)
  if (companion && reaction) return atlas
  const key = Number(companion) * 2 + Number(reaction)
  let layouts = LEAN.get(atlas)
  if (!layouts) { layouts = new Map(); LEAN.set(atlas, layouts) }
  let lean = layouts.get(key)
  if (!lean) { lean = pxAtlas(name, companion, reaction); layouts.set(key, lean) }
  return lean
}
/**
 * 띠를 폰 GPU 텍스처 한도 아래 폭으로 접어 둔 판 (11-22 · 열전 bakedStrip 기법) — 겨루기 띠는 넓이가 4600~5760px 라(251장 중 142장이 4096 넘음)
 * 한도를 넘으면 폰이 그릴 때마다 조각내 올리거나 줄여 올린다. 칸을 1:1 로 옮겨 여러 줄로 접을 뿐이라 도트는 그대로다.
 * 옮기는 판은 CPU 캔버스(willReadFrequently) — 넓은 원본을 GPU 로 읽다 줄어들지 않게 · 다 되면 ImageBitmap 으로 굳혀 쥔다.
 * 칸 폭이 정수가 아닌 띠(칸 수가 그림과 안 맞음)는 옮기면 화소가 번지니 원본 그대로 그린다.
 */
interface Fold { src: CanvasImageSource; readonly cols: number }
const FOLDS = new WeakMap<HTMLImageElement, { readonly src: string; readonly fold: Fold | null }>()
function folded(im: HTMLImageElement, cells: number): Fold | null {
  const had = FOLDS.get(im)
  if (had !== undefined && had.src === im.src) return had.fold
  const max = P.duel.stripFoldPx, cw = im.naturalWidth / cells, ch = im.naturalHeight
  let fold: Fold | null = null
  if (im.naturalWidth > max && Number.isInteger(cw) && cw <= max) {
    const cols = Math.floor(max / cw)
    const cv = document.createElement('canvas'); cv.width = cols * cw; cv.height = Math.ceil(cells / cols) * ch
    const c = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
    c.imageSmoothingEnabled = false
    for (let i = 0; i < cells; i++) c.drawImage(im, i * cw, 0, cw, ch, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch)
    const f: Fold = { src: cv, cols }
    fold = f
    if (typeof createImageBitmap === 'function') void createImageBitmap(cv).then((bm) => { if (FOLDS.get(im)?.fold === f) f.src = bm; else bm.close() }, () => undefined)
  }
  FOLDS.set(im, { src: im.src, fold })
  return fold
}
function sprite(im: HTMLImageElement, frame: number, x: number, base: number, h: number, flip: boolean, tint: string | null, registration?: (height: number) => number): void {
  if (!im.complete || im.naturalWidth === 0) return
  const meta = sprMeta(im), isPx = meta.px
  const reaction = representativeReactionPlate(meta.name, frame)
  const reactionImage = reaction ? reactionImages.get(meta.name) ?? null : null
  if (reaction && ready(reactionImage)) {
    const scale = duelPixelScale(im.naturalHeight), [left, top, width, height] = reaction.rect
    const ox = left * scale, oy = top * scale
    ctx.save(); ctx.translate(Math.round(x), Math.round(base)); if (flip) ctx.scale(-1, 1)
    ctx.imageSmoothingEnabled = false
    snapCelOrigin(ctx, ox, oy)
    if (tint === null) ctx.drawImage(reactionImage, ...reaction.crop, ox, oy, width * scale, height * scale)
    else {
      if (tintCv.width < width || tintCv.height < height) { tintCv.width = Math.max(width, tintCv.width); tintCv.height = Math.max(height, tintCv.height) }
      tintCx.clearRect(0, 0, width, height); tintCx.imageSmoothingEnabled = false
      tintCx.globalCompositeOperation = 'source-over'; tintCx.drawImage(reactionImage, ...reaction.crop, 0, 0, width, height)
      tintCx.globalCompositeOperation = 'source-atop'; tintCx.fillStyle = tint; tintCx.fillRect(0, 0, width, height)
      ctx.drawImage(tintCv, 0, 0, width, height, ox, oy, width * scale, height * scale)
    }
    ctx.restore(); return
  }
  // 20 칸부터는 덧 띠에서 (발 줄·배율은 본 띠 그대로) · 아직 없으면 누운 칸
  let cells = meta.atlas.cells
  const mainCh0 = im.naturalHeight
  let xg = meta.atlas.plan?.xGeom
  if (frame >= STRIP_CELLS) {
    const c = companionImg(im)
    if (ready(c) && meta.atlas.plan) { im = c; cells = Math.max(1, meta.atlas.plan.cells - STRIP_CELLS); frame -= STRIP_CELLS } else { frame = meta.atlas.dead; xg = undefined }
  } else xg = undefined
  const cw = im.naturalWidth / cells, ch = im.naturalHeight
  const mainCh = xg !== undefined ? mainCh0 : ch   // 배율·발 줄은 본 띠 칸 높이로 (xGeom 덧 띠만 — 칸 높이가 달라도 몸 크기가 같게 · 없으면 예전 그대로)
  // 도트는 정수 배율 · 정수 자리 — 점이 네모로 또렷하게 (옛 띠는 매끄럽게 늘린다) · 발 줄(manifest)이 base 에 닿게 칸을 그만큼 내린다
  const sc = isPx ? duelPixelScale(mainCh) : 0
  const w = isPx ? cw * sc : h * (cw / ch)
  let ox = -w / 2, oy = -h
  if (isPx) {
    h = ch * sc; x = Math.round(x); base = Math.round(base) + (meta.feet !== undefined ? (mainCh - meta.feet) * sc : 0); oy = -h
    // 덧 띠 자기 규격(xGeom): (뿌리, 발 줄) 점을 본 띠 칸의 (한가운데, 발 줄) 점 자리에 (strip-geom.ts · base 는 이미 본 띠 발 줄 + (칸 높이 − 발 줄) · sc 아래)
    if (xg !== undefined && meta.feet !== undefined) { const p = companionPlace(cw, ch, sc, meta.feet, xg); ox = p.left; oy = p.top - (mainCh - meta.feet) * sc; h = p.h }
  }
  if (registration) ox += registration(h)
  const fold = folded(im, cells)
  const src = fold?.src ?? im, sx = fold !== null ? (frame % fold.cols) * cw : frame * cw, sy = fold !== null ? Math.floor(frame / fold.cols) * ch : 0
  ctx.save(); ctx.translate(x, base); if (flip) ctx.scale(-1, 1)
  ctx.imageSmoothingEnabled = !isPx
  if (isPx) snapCelOrigin(ctx, ox, oy)
  if (tint === null) ctx.drawImage(src, sx, sy, cw, ch, ox, oy, w, h)
  else {
    // 번쩍임은 장수 모양에만 — 따로 그린 판에서 물들여 옮긴다 (판 위에 바로 칠하면 칸 네모가 통째로 물든다)
    const tw = Math.ceil(cw), th = Math.ceil(ch)
    if (tintCv.width < tw || tintCv.height < th) { tintCv.width = tw; tintCv.height = th }
    tintCx.clearRect(0, 0, tintCv.width, tintCv.height)
    tintCx.imageSmoothingEnabled = !isPx
    tintCx.globalCompositeOperation = 'source-over'; tintCx.drawImage(src, sx, sy, cw, ch, 0, 0, cw, ch)
    tintCx.globalCompositeOperation = 'source-atop'; tintCx.fillStyle = tint; tintCx.fillRect(0, 0, cw, ch)
    ctx.drawImage(tintCv, 0, 0, cw, ch, ox, oy, w, h)
  }
  ctx.restore()
}
const tintCv = document.createElement('canvas')
const tintCx = tintCv.getContext('2d') as CanvasRenderingContext2D
/** 아래 들판의 작은 두 장수 (서기 0-3 · 걷기 4-11 · 공격 12-17 · 맞음 18 · 쓰러짐 19) */
/** Pair choreography uses each hero's own atlas and returns both actors to their field positions. */
function grapplePose(f: Fighter, atlas: FighterAtlas, owner: Side, phase: number) {
  const grappling = f === duel[owner]
  const start = position(f), target = position(duel[opponent(owner)])
  const side = duel[owner].faceX
  const ease = (n: number) => { const u = Math.min(1, Math.max(0, n)); return u * u * (3 - 2 * u) }
  const grip = ease(phase / .23) * (1 - ease((phase - .82) / .23))
  const beat = COUNTER.beats.reduce((sum, at) => {
    const dt = phase - at
    return sum + (dt >= 0 && dt < .16 ? Math.sin(Math.PI * dt / .16) : 0)
  }, 0)
  const wind = atlas.windup[atlas.windup.length - 1] ?? atlas.idle[0]!
  const [clasp, lift, slam] = COUNTER.beats
  // 잡아 당김 → 들어 올림 → 땅에 내린 뒤 놓기. 마지막 충격은 바닥에 닿는 틱과 맞춘다.
  const raised = ease((phase - lift + .06) / .19) * (1 - ease((phase - slam + .075) / .075))
  const lastBeat = phase >= slam ? slam : phase >= lift ? lift : clasp
  const followThrough = ease((phase - lastBeat + .055) / .18)
  const strike = atlas.attack[Math.round(followThrough * (atlas.attack.length - 1))] ?? wind
  const claspFrame = atlas.guard[atlas.guard.length - 1] ?? wind
  return {
    x: start.x + (grappling ? target.x - side * Math.min(W * .042, H * .09) - start.x : 0) * grip + side * beat * H * (grappling ? .012 : .024),
    y: start.y + (grappling ? (target.y + H * .009 - start.y) * grip : -H * (.012 * grip + .06 * raised + .012 * beat)),
    tilt: calmMotion ? 0 : side * (grappling ? .065 * grip - .08 * raised : .13 * grip + .53 * raised + .12 * beat),
    frame: grappling ? phase < clasp - .055 ? claspFrame : strike : phase < clasp ? atlas.idle[0]! : atlas.hit,
  }
}
function duelPixelScale(height: number): number {
  // 그림 배율은 자리 배율(기준 판을 화면에 맞춘 배율)을 따라간다 — 기준 판(폰 가로 1000×428)에서의 정수 배율은 옛 그대로
  return arenaSpriteScale(geometry.viewport) * (fitted ? 1 : Math.max(1, Math.round(ARENA_FIELD_HEIGHT * P.duel.pxFill / height)))
}

function representativeBodyHeight(im: HTMLImageElement, spriteId: string): number {
  const height = im.naturalHeight
  return height > 0 && sprMeta(im).px
    ? (SPRITE_PX['gen-' + spriteId]?.bodyPx ?? height * .7) * duelPixelScale(height)
    : H * .16
}

function drawRepresentativeCel(im: HTMLImageElement, col: number, row: number, rootX: number, spriteId: string, body: number, face: number, trail?: TrailCue): void {
  const nativeScale = body / (SPRITE_PX['gen-' + spriteId]?.bodyPx ?? 100)
  const scale = combatPlateScale(spriteId, nativeScale, body)
  const width = 208, height = 160
  ctx.scale(face, 1)
  ctx.imageSmoothingEnabled = false
  const left = -rootX * scale, top = -150 * scale
  snapCelOrigin(ctx, left, top)
  const crop = [col * width, row * height, width, height] as const
  const rect = [left, top, width * scale, height * scale] as const
  if (trail) drawWeaponTrail(ctx, 'back', trail, { rect }, calmMotion)
  ctx.drawImage(im, ...crop, ...rect)
  if (trail) drawWeaponTrail(ctx, 'front', trail, { rect }, calmMotion)
}

function drawRepresentativeFighter(side: Side, f: Fighter, im: HTMLImageElement): boolean {
  representativePose[side] = null
  const hero = representatives[side]
  if (!hero) return false
  const art = representativeArt[side], body = representativeBodyHeight(im, hero.sprite)
  const face = f.faceX < 0 ? -1 : 1
  const counter = duel.counter
  if (counter?.kind === 'grapple' && counter.owner === side && artReady(art.skill)) {
    const elapsed = (duel.t - counter.since) / P.duel.hz
    const kit = hero.kit
    // Jumong's crest is included in the bow pose, the whip artist used a 169px standing cel.
    const scale = body / 50 * (kit === 'bow' ? 138 / 124 : kit === 'whip' ? 188 / 169 : 1)
    ctx.scale(face * scale, scale)
    ctx.imageSmoothingEnabled = false
    if (signatureKit(kit)) {
      representativePose[side] = { name: 'grab', cel: signatureCel(kit, elapsed), face: face }
      drawSignature(ctx, art.skill, kit, elapsed, false, calmMotion)
    } else {
      const action = grabSkillAction(kit, elapsed)
      representativePose[side] = { name: 'grab', cel: skillCel(kit, action), face: face }
      drawPaintedSkillTrail(ctx, 'back', hero.sprite, kit, action, 0, 0, -1, calmMotion)
      drawPaintedSkill(ctx, art.skill, kit, action, 0, 0, -1, calmMotion)
      drawPaintedSkillTrail(ctx, 'front', hero.sprite, kit, action, 0, 0, -1, calmMotion)
    }
    return true
  }
  if (duel.over !== null || counter?.kind === 'grapple') return false
  const guarding = duel.counter?.kind === 'opening' ? duel.counter.owner === side : f.action === 'guard'
  if (guarding && artReady(guardArt)) {
    // Turn from the planted foot into the brace. Contact briefly pushes the shoulders back.
    const native = nativeCombatPlate(hero.sprite)
    if (!calmMotion && !native) {
      const parried = counter?.kind === 'opening'
      const age = (duel.t - (parried ? counter.since : f.since)) / P.duel.hz
      const lean = parried ? -.045 * Math.max(0, 1 - age / .12) : .025 * Math.max(0, 1 - age / .09)
      ctx.rotate(face * lean)
    }
    const col = duelRepresentatives.indexOf(hero)
    representativePose[side] = { name: 'guard', cel: col, face }
    drawRepresentativeCel(guardArt, col, 0, 83, hero.sprite, body, face)
    return true
  }
  const swing = representativeAttacks[side]
  if (duel.counter === null && f.action === 'attack' && swing && swing.since === f.since && artReady(art.basic)) {
    const loose = loosedSwing(hero.kit, swing), cel = representativeAttackCel(loose, duel.t)
    if (cel === null) return false
    representativePose[side] = { name: 'attack', cel, face: swing.face }
    const recovery = basicRecoveryFrame(hero.sprite, cel)
    if (recovery !== null && sprMeta(im).px && ready(im)) {
      sprite(im, recovery, 0, 0, H * .23, swing.face < 0, null)
    } else {
      const trail = basicTrail(hero.sprite, hero.kit, swing.row, (duel.t - loose.hitAt) / P.duel.hz, (swing.readyAt - loose.hitAt) / P.duel.hz)
      drawRepresentativeCel(art.basic, cel % 8, swing.row, basicRootX(hero.sprite), hero.sprite, body, swing.face, trail && { ...trail, cel })
    }
    return true
  }
  return false
}

/** 새 장수의 그림도 대표 장수 띠(칸 높이 160)와 같은 화소 크기로 그렸다. */
const CAST_CELL = 160

interface CastState { lost: boolean; now: number; frame: number; atlas: FighterAtlas; reaction: boolean; thrown: boolean }

function castNow(side: Side, f: Fighter, actor: CastActor, s: CastState): { pose: CastPose; face: number; trail?: TrailCue } {
  const face = f.faceX < 0 ? -1 : 1, counter = duel.counter
  const still = (): CastPose => castPose(actor, 'idle', calmMotion ? 0 : s.now * CAST_HZ / 1000, true)
  if (s.lost) return { face, pose: castPose(actor, 'fall', calmMotion ? Infinity : (s.now - endAt) * CAST_HZ / 1000) }
  if (duel.over !== null) return { face, pose: still() }
  if (counter?.kind === 'grapple') {
    if (counter.owner === side) {
      const elapsed = (duel.t - counter.since) / P.duel.hz, pose = castPose(actor, 'skill', elapsed * CAST_HZ)
      const beats = grabMoves[side]!.beats, strike = beats.filter(at => elapsed + 1e-9 >= at).length - 1
      return { face, pose, ...(strike < 0 || !hasWeaponTrail(actor.sprite, weapons[side]) ? {} :
        { trail: { sprite: actor.sprite, action: 'skill', strike, age: elapsed - beats[strike]! + 1e-9 } }) }
    }
    const hurt = s.atlas.plan?.hurt
    if (s.reaction ? s.frame === (s.atlas.idle[0] ?? 0) : !s.thrown) return { face, pose: still() }
    return { face, pose: { action: 'hit', index: s.reaction && s.frame === hurt?.[0] ? 0 : actor.actions.hit.length - 1, tick: 0 } }
  }
  if (counter?.kind === 'opening') return { face, pose: castPose(actor, counter.owner === side ? 'guard' : 'hit', Infinity) }
  const swing = representativeAttacks[side]
  if (f.action === 'attack' && swing?.since === f.since) {
    const loose = loosedSwing(weapons[side], swing)
    const trail = duel.t < loose.hitAt ? undefined :
      basicTrail(actor.sprite, weapons[side], swing.row, (duel.t - loose.hitAt) / P.duel.hz, (swing.readyAt - loose.hitAt) / P.duel.hz)
    return { face: swing.face, pose: castSwing(actor, loose, duel.t), ...(trail ? { trail } : {}) }
  }
  if (f.action === 'guard') return { face, pose: castPose(actor, 'guard', 0) }
  if (f.action === 'hit') return { face, pose: castPose(actor, 'hit', (duel.t - f.since) / P.duel.hz * CAST_HZ) }
  return { face, pose: f.walking ? castPose(actor, 'walk', duel.t / P.duel.hz * CAST_HZ, true) : still() }
}

function drawCastFighter(side: Side, f: Fighter, s: CastState, tint: string | null): boolean {
  const art = castReady(side)
  if (!art) return false
  const { actor, sheets } = art, { pose, face, trail } = castNow(side, f, actor, s)
  const frame = actor.actions[pose.action][pose.index]!, sheet = sheets.get(frame.source)!
  const scale = duelPixelScale(CAST_CELL), [left, top, width, height] = castRect(actor, pose)
  representativePose[side] = { name: pose.action, cel: pose.index, face }
  ctx.scale(face * scale, scale)
  ctx.imageSmoothingEnabled = false
  snapCelOrigin(ctx, left, top)
  const stroke = trail && trailStroke(actor.sprite, trail.action, trail.strike)
  const rect = !trail || !stroke ? null : trailFollows(stroke) ? [left, top, width, height] as const : castContactRect(actor, trail.action, trail.strike)
  const cue = trail && { ...trail, cel: frame.id }
  if (cue && rect) drawWeaponTrail(ctx, 'back', cue, { rect }, calmMotion)
  ctx.save()
  if (frame.flip) { ctx.translate(2 * left + width, 0); ctx.scale(-1, 1) }
  if (tint === null) ctx.drawImage(sheet, ...frame.crop, left, top, width, height)
  else {
    tintCv.width = Math.max(width, tintCv.width); tintCv.height = Math.max(height, tintCv.height)
    tintCx.clearRect(0, 0, width, height); tintCx.imageSmoothingEnabled = false
    tintCx.globalCompositeOperation = 'source-over'; tintCx.drawImage(sheet, ...frame.crop, 0, 0, width, height)
    tintCx.globalCompositeOperation = 'source-atop'; tintCx.fillStyle = tint; tintCx.fillRect(0, 0, width, height)
    ctx.drawImage(tintCv, 0, 0, width, height, left, top, width, height)
  }
  ctx.restore()
  if (cue && rect) drawWeaponTrail(ctx, 'front', cue, { rect }, calmMotion)
  return true
}

function arenaFighter(f: Fighter, im: HTMLImageElement, now: number): void {
  const isMe = f === duel.me, atlas = atlasOf(im)
  const side = isMe ? 'me' : 'foe'
  const lost = duel.over !== null && f.hp === 0
  const kind = !lost && duel.over !== null ? 'idle' : f.action
  const age = (duel.t - f.since) * 1000 / P.duel.hz
  let frame = !lost && kind === 'attack'
    ? arenaAttackFrame(atlas, duel.t, f.since, loosedSwing(weapons[isMe ? 'me' : 'foe'], f).hitAt, f.readyAt, rangedRepresentative(weapons[isMe ? 'me' : 'foe']) || duel.t < f.hitAt || contactTick[isMe ? 'me' : 'foe'] === f.hitAt)
    : fighterMotion(atlas, { kind, t0: now - age }, now, false, lost ? 'dead' : null, lost ? now - endAt : undefined, calmMotion, (f.readyAt - f.since) * 1000 / P.duel.hz).frame
  if (!lost && f.walking && kind === 'idle') {
    frame = arenaWalkFrame(atlas, duel.t)
  } else if (!lost && kind === 'guard') {
    frame = atlas.guard[atlas.guard.length - 1] ?? frame
  }
  if (fitted && !lost && duel.over === null && geometry.sprites[side] === 'gaon' &&
      (kind === 'idle' || kind === 'hit')) {
    frame = gaonBodyFrame(f, duel.t, geometry.companion, calmMotion)
  }
  const counter = duel.counter
  const phase = counter ? (duel.t - counter.since) / P.duel.hz : 0
  const move = counter?.kind === 'grapple' && side !== counter.owner ? grabMoves[counter.owner] : null
  const reaction = move && counter?.kind === 'grapple'
    ? grabReaction(move, atlas, duel.t - counter.since, counter.lastBeat, P.duel.hz, f.hp <= 0) : null
  if (reaction) frame = reaction.frame
  const paired = counter?.kind === 'grapple' && !grabMoves[counter.owner] ? grapplePose(f, atlas, counter.owner, phase) : null
  const deflected = counter !== null && f !== duel[counter.owner]
  const recoil = counter?.kind === 'opening' && !calmMotion
    ? Math.sin(Math.PI * Math.min(1, phase / COUNTER.opening)) : 0
  const at = paired ?? position(f)
  const x = at.x - f.faceX * recoil * H * (deflected ? .045 : .012), y = at.y
  if (counter?.kind === 'opening') frame = deflected ? atlas.hit : atlas.guard[atlas.guard.length - 1] ?? frame
  const body = reaction ? representativeBodyHeight(im, isMe ? cfg.me.sprite : cfg.foe.sprite) : 0
  const away = -f.faceX
  const slide = reaction ? (position({...f, x: Math.max(4, Math.min(96, f.x + away * 3))}).x - at.x) * reaction.slide : 0
  const lunger = f.action === 'attack' && duel.over === null && !counter ? castReady(side) : null
  const step = lunger ? (f.faceX < 0 ? -1 : 1) * lungeOf(side, lunger.actor) * duelPixelScale(CAST_CELL) : 0
  const groundX = x + slide + step + (calmMotion ? 0 : (reaction?.push ?? 0) * body * away)
  ctx.fillStyle='rgba(17,13,9,.4)'; ctx.beginPath(); ctx.ellipse(groundX,y,H*.055,H*.012,0,0,2*Math.PI);ctx.fill()
  ctx.save()
  ctx.translate(groundX, y - (calmMotion ? 0 : (reaction?.lift ?? 0) * body))
  if (reaction && !calmMotion) {
    ctx.rotate(away * reaction.lean)
    ctx.scale(1, 1 - reaction.crouch)
  }
  if (isMe && duel.evade && !lost && !calmMotion) {
    const remaining = Math.max(0, (f.readyAt - duel.t) / (f.readyAt - duel.evade.since))
    ctx.rotate(duel.evade.x * remaining * .16)
    ctx.scale(1, 1 - remaining * .15)
  }
  if (paired) ctx.rotate(paired.tilt)
  else if (recoil) ctx.rotate(-f.faceX * recoil * (deflected ? .18 : .035))
  const tint = !reaction && !lost && kind === 'hit' && age < 110 ? 'rgba(255,229,190,.55)' : null
  const cast = castMembers[side] !== undefined && drawCastFighter(side, f,
    { lost, now, frame, atlas, reaction: reaction !== null, thrown: paired !== null && paired.frame === atlas.hit }, tint)
  if (!cast && !drawRepresentativeFighter(side, f, im)) {
    const araWalk = representatives[side]?.sprite === 'ara' && !lost && f.walking && kind === 'idle'
    const walkPath = im.src.includes('/anim-px/') ? 'anim-px/gen-ara.png' : ''
    const registration = araWalk ? (height: number) => walkRegistration(walkPath, frame, height) : undefined
    sprite(im,paired?.frame ?? frame,0,0,H*.23,f.faceX<0,tint,registration)
  }
  ctx.restore()
}
function drawField(now: number, k: number): void {
  // 들판 — 깃발을 누르면 가운데로 다가가며 어두워진다 (k 0→1)
  ctx.save()
  const z = 1 + k * 1.6
  ctx.translate(W / 2, H * 0.62); ctx.scale(z, z); ctx.translate(-W / 2, -H * 0.62)
  cover(bg, 0, 0, W, H)
  const gr = ctx.createLinearGradient(0, 0, 0, H)
  gr.addColorStop(0, 'rgba(8,5,3,.4)'); gr.addColorStop(1, 'rgba(8,5,3,.6)')
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H)
  arenaFighter(duel.me, sprMe, now)
  arenaFighter(duel.foe, sprFoe, now)
  ctx.restore()
  if (k > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, k * 1.15)})`; ctx.fillRect(0, 0, W, H) }
  if (k === 0) {
    // 두 이름 — 등장 때와 같은 굵은 테 글(구운 판)로 · 기본 글꼴 18px 한 줄은 자리표시처럼 보였다 (12-01)
    const fs = introFs(), y = H * 0.22 // 장수 머리 위 (0.36 이면 도트 장수 머리와 겹쳤다)
    putText(introSprite(cfg.me.name, '#ffe9b8'), W / 2 - fs * 0.9, y, 'right')
    putText(introSprite(cfg.foe.name, '#ffb3a6'), W / 2 + fs * 0.9, y, 'left')
    putText(introSprite('⚔', '#ffd98a', Math.round(fs * 1.2)), W / 2, y, 'center')
  }
}

/** 에셋 — public/realm/duel/<이름>.png · 없으면 null (그리기가 대신 선으로) */
const ARTS = new Map<string, HTMLImageElement | null>()
function art(name: string): HTMLImageElement | null {
  let im = ARTS.get(name)
  if (im === undefined) {
    const i = new Image()
    ARTS.set(name, null)
    i.onload = () => ARTS.set(name, i)
    i.src = `realm/duel/${name}.png`
    void i.decode().catch(() => undefined)
    return null
  }
  return im
}
const ART_NAMES = ['hud-bar', 'hud-timer', 'hud-posture']
for (const n of ART_NAMES) art(n)
const namePx = (): number => Math.round(14 * Math.max(1, hudTw() / 100))
const nameSprite = (name: string): TextSprite => textSprite(name, namePx(), 700, '#f3e3c0', null, 'rgba(0,0,0,.7)', 4, false)
const timerSprite = (sec: number): TextSprite => textSprite(String(sec), hudTw() * 0.52 * 1.08, 900, sec <= 10 ? '#ff6a5a' : '#ffe2a0', null, 'rgba(0,0,0,.85)', 6, true)
/** 튀는 피해 숫자 — 크기·빛은 사건마다 (맞음 · 치명 · 연타) */
const popSprite = (text: string, size: number, color: string): TextSprite => textSprite(text, size * 1.7, 900, color, null, 'rgba(0,0,0,.8)', 6, false)
/** 시작 이름판 (형 11-09 · 양쪽에서 미끄러져 와 부딪힘) — 글자 크기 · ⚔ 는 쉴 때와 톡 커질 때(1.4배) 두 판 */
const introFs = (): number => Math.round(Math.min(W, H) * 0.075)
const introSprite = (text: string, color: string, px = introFs()): TextSprite => textSprite(text, px, 900, color, null, 'rgba(20,8,2,.9)', introFs() * 0.14, true)
/** 「준비」·「시작!」 — 크게 떨어져 앉았다가 걷힌다 */
function callout(word: string, color: string, age: number, life: number): void {
  const inK = Math.min(1, age / 130), out = Math.min(1, Math.max(0, (life - age) / 140))
  ctx.save(); ctx.globalAlpha = inK * out
  ctx.translate(W / 2, H * 0.36); const z = 1 + (1 - inK) * 0.9 + (1 - out) * 0.25; ctx.scale(z, z)
  putText(endSprite(word, color), 0, 0, 'center'); ctx.restore()
}
/** 끝 글 「승리 · 패배 · 비김」 — 쾅 떨어지는 동안(2.4배→1배)은 두 배로 구운 판을 줄여서 · 앉은 뒤는 제 크기 판 */
const endFs = (): number => Math.round(Math.min(W, H) * 0.2)
const endSprite = (word: string, col: string, k = 1): TextSprite => textSprite(word, endFs() * k, 900, '#fffaf0', col, 'rgba(30,12,4,.95)', endFs() * 0.12 * k, true)
/**
 * 막대 테두리 에셋의 안쪽 창 자리 (잘라 낸 그림의 몫) — public/realm/duel/<이름>.png 을 재서 적는다.
 * 왼쪽 머리·오른쪽 끝은 그대로 두고 가운데만 늘린다 (세 조각).
 */
const BAR_GEO: Readonly<Record<string, { x0: number; x1: number; y0: number; y1: number; capL: number; capR: number; mid?: readonly [number, number] }>> = {
  'hud-bar': { x0: 0.143, x1: 0.926, y0: 0.377, y1: 0.623, capL: 0.16, capR: 0.9 },
  // 체간 — 가운데 장식은 늘리지 않는다 (다섯 조각)
  'hud-posture': { x0: 0.079, x1: 0.92, y0: 0.326, y1: 0.841, capL: 0.1, capR: 0.9, mid: [0.44, 0.56] },
}
/** 막대 테두리를 이 크기로 한 번 이어 붙여 구운 판 (머리·끝·가운데를 매번 일곱 번 그리던 것) */

function barFrame(im: HTMLImageElement, geo: { capL: number; capR: number; y0: number; y1: number; mid?: readonly [number, number] }, frame: string, ow: number, h: number): { cv: HTMLCanvasElement; dh: number } {
  const key = `${frame}|${Math.round(ow * dpr)}|${Math.round(h * dpr)}|${im.naturalWidth}`
  let b = BAR_CV.get(key)
  if (b === undefined) {
    const iw = im.naturalWidth, ih = im.naturalHeight, sc = h / ((geo.y1 - geo.y0) * ih), dh = ih * sc
    const cv = document.createElement('canvas'); cv.width = Math.round(ow * dpr); cv.height = Math.max(1, Math.round(dh * dpr))
    const c = cv.getContext('2d') as CanvasRenderingContext2D
    c.imageSmoothingQuality = 'high'; c.setTransform(cv.width / ow, 0, 0, cv.height / dh, 0, 0)
    const x = 0, dy = 0
    const lw = geo.capL * iw, rw = (1 - geo.capR) * iw
    c.drawImage(im, 0, 0, lw, ih, x, dy, lw * sc, dh)
    c.drawImage(im, geo.capR * iw, 0, rw, ih, x + ow - rw * sc, dy, rw * sc, dh)
    if (geo.mid !== undefined) {
      const m0 = geo.mid[0] * iw, m1 = geo.mid[1] * iw, mw = (m1 - m0) * sc, cx = x + ow / 2
      c.drawImage(im, m0, 0, m1 - m0, ih, cx - mw / 2, dy, mw, dh)
      c.drawImage(im, lw, 0, m0 - lw, ih, x + lw * sc, dy, cx - mw / 2 - (x + lw * sc), dh)
      c.drawImage(im, m1, 0, geo.capR * iw - m1, ih, cx + mw / 2, dy, x + ow - rw * sc - (cx + mw / 2), dh)
    } else c.drawImage(im, lw, 0, geo.capR * iw - lw, ih, x + lw * sc, dy, ow - (lw + rw) * sc, dh)
    b = { cv, dh }
    BAR_CV.set(key, b)
  }
  return b
}
/** 막대 — (x, y) 부터 바깥 폭 ow · 채움 높이 h · from = 차오르는 쪽 (right 면 통째로 뒤집는다) */
function bar(x: number, y: number, ow: number, h: number, v: number, col: string, from: 'left' | 'right' | 'center', frame: string): { cx: number; cy: number; r: number } | null {
  const k = Math.max(0, Math.min(1, v))
  const im = art(frame)
  const geo = BAR_GEO[frame]
  ctx.save()
  if (from === 'right') { ctx.translate(x + ow / 2, 0); ctx.scale(-1, 1); ctx.translate(-(x + ow / 2), 0) }
  let fx0 = x, fx1 = x + ow, sc = 0
  if (im !== null && geo !== undefined) {
    sc = h / ((geo.y1 - geo.y0) * im.naturalHeight)
    fx0 = x + geo.x0 * im.naturalWidth * sc
    fx1 = x + ow - (1 - geo.x1) * im.naturalWidth * sc
  }
  const fw = fx1 - fx0
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(fx0, y, fw, h)
  const w = fw * k
  const wx = from === 'center' ? fx0 + (fw - w) / 2 : fx0
  ctx.fillStyle = col; ctx.fillRect(wx, y, w, h)
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)')
  ctx.fillStyle = g; ctx.fillRect(wx, y, w, h)
  if (im !== null && geo !== undefined) {
    const bf = barFrame(im, geo, frame, ow, h)
    ctx.drawImage(bf.cv, x, y - geo.y0 * im.naturalHeight * sc, ow, bf.dh)
  } else { ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(214,170,90,.9)'; ctx.strokeRect(fx0 - 1, y - 1, fw + 2, h + 2) }
  ctx.restore()
  if (im === null || geo === undefined) return null
  // 왼쪽 둥근 머리 — 얼굴을 넣을 자리 (뒤집힌 막대면 오른쪽)
  const r = 0.062 * im.naturalWidth * sc, cxl = x + 0.072 * im.naturalWidth * sc, cy = y + h / 2
  return { cx: from === 'right' ? x + ow - (cxl - x) : cxl, cy, r }
}

function drawDuel(now: number): void {
  const d = duel
  const R = P.duel
  const ft = groundLine()
  // 바탕 — 전장 그림 한 장 (형 11-09: 배경은 하나 · 아래서 싸우는 장수도 같은 배경 위)
  // 위는 어둡게(띠·숫자가 읽히게) · 아래 땅은 밝게(장수들이 보이게)
  pm('pre')
  ctx.save()
  if (d.counter?.kind === 'grapple' && !calmMotion) {
    const phase = (d.t - d.counter.since) / R.hz
    const zoom = 1 + .16 * Math.min(1, phase / .18, Math.max(0, ((grabMoves[d.counter.owner]?.duration ?? COUNTER.release) - phase) / .2))
    const focus = position(d[opponent(d.counter.owner)])
    ctx.translate(focus.x, focus.y - H * .12)
    ctx.scale(zoom,zoom)
    ctx.translate(-focus.x, -focus.y + H * .12)
  }
  const background = bakedBg()
  if (background) ctx.drawImage(background, 0, 0, W, H)
  else { ctx.fillStyle = '#372e20'; ctx.fillRect(0, 0, W, H) }
  pm('bg')
  // 뒷줄 — 장수 띠 바로 뒤에서 카메라를 보는 군사들이 소리친다 (먼 줄이라 흙빛으로 가라앉힌다 · 사람마다 따로 들썩임)
  const cheer = now - foeHurtAt < 400 ? 2 : 1
  // 먼 줄 — 그 너머에 늘어선 창병·깃발·방패·북 · 옆모습이라 두 장수 쪽(가운데)을 바라본다 · 안개 낀 흙빛으로 작게
  if (crowdReady(crowdFar)) drawCrowd(crowdRow(crowdFar, 0, W, ft - H * R.crowdFarLift, H * R.crowdFarH, 3, CROWD_SHADE_FAR, { refH: FAR_REF_H, faceCenter: true }), now, R.crowdBob * 0.4 * cheer, R.crowdFarAlpha)
  if (crowdReady(crowdBack)) drawCrowd(crowdRow(crowdBack, 0, W, ft + H * R.crowdBackFeet, H * R.crowdBackH, 1, CROWD_SHADE_BACK), now, R.crowdBob * 0.6 * cheer, R.crowdBackAlpha)
  pm('crowdBack')
  for (const cue of weaponCues) drawWeaponGround(ctx,cue,now)
  const fighters = duel.me.y <= duel.foe.y ? [duel.me,duel.foe] : [duel.foe,duel.me]
  for (const fighter of fighters) arenaFighter(fighter, fighter === duel.me ? sprMe : sprFoe, now)
  drawRepresentativeShots(now)
  for (let i=weaponCues.length-1;i>=0;i--) {
    const cue=weaponCues[i]!
    if (weaponCueExpired(cue,now)) weaponCues.splice(i,1)
    else drawWeaponCue(ctx,weaponFxSheet,cue,now)
  }
  for (let i = impacts.length - 1; i >= 0; i--) {
    if (!drawDuelImpact(ctx, impacts[i]!, now, H, calmMotion)) impacts.splice(i, 1)
  }
  // 잡기 불꽃
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i] as Spark; const age = now - s.t0
    if (age > s.life) { sparks.splice(i, 1); continue }
    const k = age / 16
    ctx.strokeStyle = s.color; ctx.globalAlpha = 1 - age / s.life; ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.moveTo(s.x + s.vx * k, s.y + s.vy * k + 0.05 * k * k); ctx.lineTo(s.x + s.vx * (k + 2.2), s.y + s.vy * (k + 2.2) + 0.05 * (k + 2.2) ** 2); ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.restore()
  pm('spark')
  // 위 — 격투 게임처럼: 우리(왼쪽) · 시간(가운데 크게) · 적장(오른쪽)
  // 위 띠 크기 — 폰은 그대로, 넓은 화면은 키운다 (PC 에서 너무 가늘고 작았다)
  const tw = hudTw()
  const bh = hudBarH(), hudS = tw / 100
  const plateW = tw * 0.98 * 1.32
  const top = safeTop(), narrow = narrowHud()
  // 넓은 화면: 시간 판 양옆 · 폰: 시간 판 아래 한 줄에 둘이 길게 (가운데 틈 12px)
  const bw = narrow ? Math.round(W / 2 - 6 - 6) : Math.min((W - plateW) / 2 - 6, W * 0.36)
  const by = Math.round(top + (narrow ? tw * 0.98 + 10 : tw * 0.36))
  const bxMe = narrow ? 6 : W / 2 - plateW / 2 - 6 - bw, bxFoe = narrow ? W - 6 - bw : W / 2 + plateW / 2 + 6
  // 맞은 쪽 막대만 떨린다 — 화면 전체(우리가 맞음)·적장 액자(적이 맞음)와 따로 (형 11-11)
  const jolt = (t0: number): readonly [number, number] => {
    const s = now - t0
    if (s < 0 || s >= R.barJoltMs) return [0, 0]
    const a = (1 - s / R.barJoltMs) * R.barJolt
    return [Math.sin(s / 9) * a, Math.cos(s / 13) * a * 0.6]
  }
  const [jmx, jmy] = jolt(hurtAt), [jfx, jfy] = jolt(foeHurtAt)
  const capMe = bar(bxMe + jmx, by + jmy, bw, bh, d.me.hp / R.hp, now - hurtAt < 200 ? '#ff5a4a' : '#e9c46a', 'left', 'hud-bar')
  const capFoe = bar(bxFoe + jfx, by + jfy, bw, bh, d.foe.hp / Math.round(R.hp * tierOf(d).foeHp), now - foeHurtAt < 200 ? '#ffffff' : '#e76f51', 'right', 'hud-bar')
  if (capMe !== null) faceCapR = capMe.r
  const postureWidth = bw * .44
  for (const side of ['me','foe'] as const) {
    const broken = d.counter?.kind === 'grapple' && d.counter.breaksPosture && d.counter.owner !== side
    const x = side === 'me' ? bxMe + bw * .92 - postureWidth : bxFoe + bw * .08
    bar(x, by + bh + 5, postureWidth, Math.max(4, bh * .38),
      broken ? 1 : d[side].posture / Math.max(1, R.posture), '#dfaf57', 'center', 'hud-posture')
  }
  pm('bars')
  // 둥근 머리 안에 얼굴
  // 맞으면 얼굴도 붉게 · 빛 빠짐 (흔들림은 막대 떨림이 이미 준다) · 피격 그림이 있으면 그 얼굴로 잠깐(얼굴이 보이게 밀어서) · 없으면 금
  for (const [cap, face, hc, hitIm, sl] of [[capMe, meFace, meHit, meFaceHitArt, meFaceHitSlide], [capFoe, foeFace, foeHit, foeFaceHitArt, foeFaceHitSlide]] as const) {
    if (cap === null || face === null || !face.complete || face.naturalWidth === 0) continue
    const hf = hc.at(now, true)
    ctx.save(); ctx.beginPath(); ctx.arc(cap.cx, cap.cy, cap.r, 0, Math.PI * 2); ctx.clip()
    ctx.drawImage(face, cap.cx - cap.r * 1.15, cap.cy - cap.r * 1.0, cap.r * 2.3, cap.r * 2.3)
    if (hf !== null && hf.art > 0.001 && artReady(hitIm)) { const d = cap.r * 2 * FACE_ZOOM, spare = d - cap.r * 2; ctx.globalAlpha = hf.art; ctx.drawImage(hitIm, cap.cx - cap.r - sl[0] * spare, cap.cy - cap.r - sl[1] * spare, d, d); ctx.globalAlpha = 1 }
    ctx.restore()
    if (hf !== null) drawHitPortrait(ctx, hf, cap.cx - cap.r, cap.cy - cap.r, cap.r * 2, cap.r * 2, 'circle', 0, artReady(hitIm))
  }
  const nameY = by + bh + Math.round(18 * Math.max(1, hudS))
  // 이름은 얼굴(둥근 머리) 옆 아래
  const nxMe = capMe !== null ? capMe.cx + capMe.r * 1.25 : 12, nxFoe = capFoe !== null ? capFoe.cx - capFoe.r * 1.25 : W - 12
  putText(nameSprite(cfg.me.name), nxMe, nameY, 'left')
  putText(nameSprite(cfg.foe.name), nxFoe, nameY, 'right')
  pm('faces+names')
  const sec = Math.max(0, Math.ceil((d.end - d.t) / R.hz))
  const plate = art('hud-timer')
  const tcx = W / 2, tcy = Math.round(top + tw * 0.42)
  if (plate !== null) { const ph2 = tw * 0.98, pw2 = ph2 * (plate.naturalWidth / plate.naturalHeight); ctx.drawImage(scaled(plate, pw2, ph2), tcx - pw2 / 2, tcy - ph2 / 2, pw2, ph2) }
  else { ctx.fillStyle = 'rgba(20,12,6,.85)'; ctx.beginPath(); ctx.arc(tcx, tcy, tw * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#c99a4a'; ctx.stroke() }
  const low = sec <= 10
  putText(timerSprite(sec), tcx, tcy + 2, 'center', (low ? 1 + 0.08 * Math.max(0, Math.sin(now / 80)) : 1) / 1.08)
  pm('timer')
  // 숫자 — 빠르고 멀리 튄다
  for (let i = pops.length - 1; i >= 0; i--) {
    const pp = pops[i] as Pop; const age = now - pp.t0
    if (age > 620) { pops.splice(i, 1); continue }
    const k = age / 620, e = 1 - (1 - Math.min(1, age / 260)) ** 3
    const x = pp.x + pp.vx * e, y = pp.y + pp.vy * e + 60 * Math.max(0, k - 0.4) ** 2
    ctx.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4
    putText(popSprite(pp.text, pp.size, pp.color), x, y, 'center', (1 + 0.7 * Math.max(0, 1 - age / 90)) / 1.7)
  }
  ctx.globalAlpha = 1
  pm('pops')
}

// ── 돌리기 (탭이 숨으면 멈춘다 · 절대 규칙 4)
let raf = 0
/**
 * 처음 쓰는 그림의 풀기·줄이기·굽기를 싸움 밖에서 한 번에 — 처음 베기·챙·고리가 뜰 때마다 끊기던 것 (그림 풀기는 처음 그릴 때 일어난다).
 * 그림이 다 오면(또는 4초 지나면) 첫 프레임 머리에서 한 번 · 이 프레임은 바로 위에 덮어 그리거나 비운다.
 */
let warmed = false
const warmCv = document.createElement('canvas')
warmCv.width = 256; warmCv.height = 256
const warmCx = warmCv.getContext('2d') as CanvasRenderingContext2D
const warmedIm = new Set<CanvasImageSource>()
/** 체력 막대 머리(얼굴 창) 반지름 — 그릴 때 적어 두면 warmImages 가 같은 크기로 미리 그린다 */
let faceCapR = 0
function warmImages(): boolean {
  let all = true
  const put = (im: CanvasImageSource | null, w: number, h: number): void => {
    if (im === null || warmedIm.has(im)) return
    if (im instanceof HTMLImageElement && !artReady(im)) { all = false; return }
    warmCx.setTransform(1, 0, 0, 1, 0, 0); warmCx.drawImage(im, 0, 0, Math.max(1, w * dpr), Math.max(1, h * dpr)); warmedIm.add(im)
  }
  if (faceCapR > 0) {
    put(meFace, faceCapR * 2.3, faceCapR * 2.3); put(foeFace, faceCapR * 2.3, faceCapR * 2.3)
    put(meFaceHitArt, faceCapR * 2 * FACE_ZOOM, faceCapR * 2 * FACE_ZOOM); put(foeFaceHitArt, faceCapR * 2 * FACE_ZOOM, faceCapR * 2 * FACE_ZOOM)
  } else all = false

  // 장수 띠 — 접은 띠는 ImageBitmap 으로 굳은 뒤에 (그 전 판은 곧 바뀐다) · 제 배율(1:1)로
  for (const im of [sprMe, sprFoe]) {
    if (!artReady(im)) { all = false; continue }
    const f = folded(im, atlasOf(im).cells)
    if (f === null) put(im, im.naturalWidth / dpr, im.naturalHeight / dpr)
    else if (typeof ImageBitmap !== 'undefined' && f.src instanceof ImageBitmap) put(f.src, f.src.width / dpr, f.src.height / dpr)
    else all = false
  }
  return all
}
function frame(now: number): void {
  raf = 0
  if (closed || document.hidden || landscapeBlocked()) return
  const dt = last === 0 ? 0 : Math.min(100, now - last)
  last = now
  if (!(PROF && params.get('nowatch') === '1')) watchLoad(dt)
  if (rewarm) { rewarm = false; warmed = false }
  if (!warmed) warmed = warmImages()
  if (PROF) pt = performance.now()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (mode === 'ready' && now - modeAt >= P.duel.readyMs) go(now)
  if (mode !== 'field' && mode !== 'zoom') ctx.clearRect(0, 0, W, H)
  const sx = shake > 0 ? (((now * 7) % 13) / 13 - 0.5) * shake : 0
  const sy = shake > 0 ? (((now * 11) % 17) / 17 - 0.5) * shake : 0
  shake = Math.max(0, shake - 0.7)
  ctx.save(); ctx.translate(sx, sy)
  if (mode === 'field') drawField(now, 0)
  else if (mode === 'zoom') {
    const k = Math.min(1, (now - modeAt) / 700)
    drawField(now, k * k)
    if (k >= 1) begin()
  } else if (mode === 'intro') {
    acc = 0
    drawEntrance(now)
    if (fightWantAt >= 0) fight()
  } else {
    if (mode === 'duel' && duel.over === null) {
      acc += dt
      while (duel.over === null) {
        const wallMs = 1000 / (P.duel.hz * arenaRate(duel))
        if (acc < wallMs) break
        acc -= wallMs
        const resolvingCounter = duel.counter !== null
        if (fitted) geometry.companion = ready(companionImg(geometry.sprites.me === 'gaon' ? sprMe : sprFoe))
        const strikes = stepArena(duel, controls.read())
        if (duel.evade?.since === duel.t) SFX.evade()
        updateRepresentativeAttacks(strikes, now)
        for (const strike of strikes) contact(strike, now)
        if (!resolvingCounter) {
          let whiffed = false
          for (const side of DUEL_SIDES) {
            if (duel[side].action !== 'attack' || strikes.some(strike => strike.target === opponent(side))) continue
            const dagger = duel.lastDaggerContact
            const finished = isDaggerSide(duel, side)
              ? dagger?.side === side && dagger.tick === duel.t && dagger.lastActiveTick
              : duel[side].hitAt === duel.t
            if (!finished) continue
            whiffImpact(side, now)
            if (!fanSide(side)) whiffed = true
          }
          if (whiffed) snd('swing', P.duel.whiffGain)
        }
      }
      controls.state(duel.me.action === 'guard' && duel.t < duel.me.readyAt, duel.counter, duel.evade ? 'active' : duel.t < duel.evadeReadyAt ? 'cooldown' : 'ready')
      if (duel.over !== null) {
        mode = 'end'; endAt = now; controls.show(false)
      }
    } else acc = 0
    drawDuel(now)

    if (mode === 'end') drawEnd(now)
    if (mode === 'ready') {
      const age = now - modeAt
      if (age < 300) { ctx.fillStyle = `rgba(0,0,0,${1 - age / 300})`; ctx.fillRect(-20, -20, W + 40, H + 40) }
      callout(tr('duel.ready'), '#e9d6a6', age, P.duel.readyMs)
    } else if (mode === 'duel' && now - goAt < P.duel.goMs) callout(tr('duel.go'), '#ffcf5e', now - goAt, P.duel.goMs)
  }
  ctx.restore()
  if (PROF) {
    pt = performance.now()
    if (params.get('sync') === '1') { ctx.getImageData(0, 0, 1, 1); pm('flush') }
    profFrames++; if (dt > 0) profGaps.push(dt)
    if (now - profAt > 1000) {
      if (profAt > 0) { const g = profGaps.slice().sort((a, b) => a - b); console.log('PROF ' + JSON.stringify({ n: profFrames, med: g[g.length >> 1], p95: g[Math.floor(g.length * 0.95)], over33: g.filter((x) => x > 33).length, len: g.length, dpr, mode, ms: Object.fromEntries(Object.entries(prof).map(([k, v]) => [k, +(v / Math.max(1, profFrames)).toFixed(2)])) })) }
      profAt = now; profFrames = 0; profGaps.length = 0; for (const k of Object.keys(prof)) prof[k] = 0
    }
  }
  if (!closed) raf = requestAnimationFrame(frame)
}
let entranceHiddenAt: number | null = null
function wake(): void {
  if (document.hidden || landscapeBlocked()) {
    controls.reset()
    if (mode === 'intro' && entranceHiddenAt === null) entranceHiddenAt = performance.now()
    return
  }
  if (entranceHiddenAt !== null) {
    if (mode === 'intro') {
      // Count the ten seconds that can actually be watched, not hidden-tab time.
      modeAt += performance.now() - entranceHiddenAt
      if (entranceSource === foeLoop || entrancePending) void foeLoop?.play().catch(() => undefined)
    }
    entranceHiddenAt = null
  }
  if (raf === 0 && !closed) { last = 0; raf = requestAnimationFrame(frame) }
}
onDoc('visibilitychange', wake)
cleanups.push(onGameRotation(wake))
let closed = false
function close(): void {
  if (closed) return
  closed = true
  if (mode === 'end') endCue.at(duel.over, 0, true) // 도장이 박히기 전에 넘겼으면 지금
  if (raf !== 0) cancelAnimationFrame(raf)
  for (const c of cleanups.splice(0)) c()
  bgm?.pause()
  if (ac) void ac.close().catch(() => undefined)
  host.remove()
  document.documentElement.classList.remove('duel-open')
  for (const v of heldVideos) if (v.isConnected) void v.play().catch(() => undefined)
  resolveDone(resultOf(duel.over))
}
if (mode === 'duel') begin()
wake()
if (import.meta.env.DEV) Object.assign(window, {
  __duelMode: () => mode, __duel: () => duel,
  __duelRepresentative: () => ({
    enabled: representative, tick: duel.t,
    poses: { me: representativePose.me, foe: representativePose.foe },
    shots: shots.map(({kit, connected}) => ({kit, connected})),
    grab: duel.counter?.kind === 'grapple' ? grabMoves[duel.counter.owner]?.kit : null,
  }),
})
return done
}
