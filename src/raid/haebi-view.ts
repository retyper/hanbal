import { drawFanGust, usesFan } from '../fan-effects.ts'
import {drawLandingDust,landingBeat,landingSample,swordBrake} from './skill-travel.ts'
import {drawAxeEarth} from './axe-earth.ts'
import { drawDamageDigits } from './damage-digits.ts'
import { criticalFinishFrames, criticalFinishFocus, criticalFinishHandled, drawCriticalFinishFrames } from './critical-finish.ts'
import { enemyWeaponImpactPose } from './weapon-reaction.ts'
import { drawWeaponContact } from './weapon-reaction-view.ts'
import {drawImugiParent,drawImugiThreats,drawImugiWater,drawImugiFall,drawImugiGround,imugiMouth,imugiTell} from './imugi-view.ts'
import { drawTiger, drawTigerFall, drawTigerGround, drawTigerThreats } from './tiger-view.ts'
import { drawBulgasari, drawBulgasariFall, drawBulgasariGround, drawBulgasariThreats } from './bulgasari-view.ts'
import { drawGumiho, drawGumihoFall, drawGumihoGround, drawGumihoThreats } from './gumiho-view.ts'
import { drawShaman, drawShamanFall, drawShamanGround, drawShamanThreats } from './shaman-view.ts'
import { fieldTransform, heroCacheHeight, wantsHeroHd } from './surface.ts'
import { skillRigFrame, skillBeat, SPEAR_FLIGHT } from './skill-motion.ts'
import { brakeTravel } from './skill-space.ts'
import { launchPose } from './spear-launch.ts'
import { drawLaunchGround,drawSpearEarth } from './spear-impact-view.ts'
import {slingFlight,signatureKit} from './signature-moves.ts'
import {drawSignature} from './signature-view.ts'
import { basicRootX, hasRegisteredWalk, combatPlateScale, walkRegistration } from './hero-registration.ts'
import { drawPaintedSkillTrail } from '../duel/skill-trail.ts'
import { castPose, castRect, type CastActor } from '../duel/cast-motion.ts'
import { basicFile, basicFrame, basicRecoveryFrame } from './basic-motion.ts'
import { drawPaintedSkill, drawSoseonoSpear, skillCelFile, soseonoSpearFile, spearNumberLift, fitSpearNumberLift, HAESOL_SPEAR_ART, SPEAR_CEL_CONTACT } from './skill-cels.ts'
import { drawShadowAura } from './skill-rig-view.ts'
import { HERO_HD, HERO_HD_SHEETS } from './hero-hd.ts'
import { championLaneContains, championPose, championMotion, championRecovery, drawChampionTells, drawChampionOverlays, drawGroundChests, isWarlord, warlordLook, drawWarlordGlint, drawWarlordGround, drawWarlordCrack } from './champion-view.ts'
import { drawTellCircles, drawTellMarks, drawTellShapes } from './tell-fill.ts'
import { beginBossFeel, entryShift, bossShake, drawBossAir, drawBossGround, drawBossScreen, flinchOf, heldGiant, heroHitLook, landingActive, takeHeroBehind } from './boss-feel.ts'
import { RAID_BOSS_FEEL as BFEEL, HAEBI_DOOM_VIEW } from '../tune/params.ts'
import { HAEBI_RUN as C, HAEBI_MOBS as M, HAEBI_CHAMPION as B, HAEBI_STAGES as ST, HAEBI_ULT as U, HAEBI_FX as K, HAEBI_PALISADE as WL } from '../tune/params.ts'
import { genArtOf } from '../realm/data/art.ts'
import { bossTime, AXE_CRACK_COLOR, AXE_SWING_COLOR, areaScale, awakenedLook, barrageArcher, charge, missileLife, slamRadius, slamWindup, type HaebiRun, type Kit, type Missile, type Mob, type StageId } from './haebi.ts'
import { fieldView } from './camera.ts'
import { WALK_CYCLE } from './walk-cycle.ts'
import { attackFrame, attackRole, heroPose, idleFrame, type AttackRole, type HeroPose } from './hero-motion.ts'
import { companionPlace, companionScale } from './strip-geom.ts'
import { SPRITE_PX } from '../realm/data/spritePx.ts'
import { companionOf, idlePlan, idleSeed, isCompanion, planFrame, spriteName, stripCells, usablePlan, usesCompanion, STRIP_CELLS } from './hero-idle.ts'
import { fallCells, koFrame, koZoom } from './ko.ts'
import { representativeFall, representativeHit, representativeReactionFile, representativeReactionPlate } from './representative-reaction.ts'
import { HAEBI_KO as KO } from '../tune/params.ts'
import { rk } from '../i18n/raid.ts'
import { t as tr } from '../i18n/index.ts'
import { HAEBI_ANIM as ANIM } from '../tune/params.ts'
import { AURA_ART, drawAura, drawAuraBurst, drawAuraGround, type AuraArt, type AuraAt, type AuraKind } from './fx-aura.ts'
import { HAEBI_IMPACT as FEEL, HAEBI_END as END, HAEBI_KITS as KITS58, HAEBI_ROPE as RP, HAEBI_DASH as DASH } from '../tune/params.ts'
import { DASH_CELLS } from './dash-cells.ts'
import type { RaidFeel } from './impact.ts'
import type { RaidEnding } from './ending.ts'
import { FX_PATHS, drawFx } from './fx-art.ts'
import { drawImpactParticles } from './fx-particles.ts'
import { drawHitFlare } from './fx-flare.ts'
import { trackScorch, drawScorch } from './fx-scorch.ts'
import { trackBreaks, drawBreakText, drawGroggy } from './fx-break.ts'
import { trackCap, drawCap } from './fx-cap.ts'
import { BUILD_PATHS, drawBuildGround, drawStructure } from './fx-build.ts'
import { drawFoeStatus, drawHeroWater } from './fx-status.ts'
import { BUILD2_PATHS, drawBuild2Ground, drawSignal, drawLob, drawWellHeal } from './fx-build2.ts'
import { HAEBI_BUILD } from '../tune/params.ts'
const BUILD_VIEW = HAEBI_BUILD.view
import type { Structure } from './build.ts'
import { HAEBI_HIT_FLARE as HIT_FLARE } from '../tune/params.ts'
import { HAEBI_FX_ART as FX_ART } from '../tune/params.ts'
import { CARD_FRAME_PATHS } from './card-skins.ts'
import { awakeCastDim, drawAwakeCastDim, drawAwakeUlt } from './awake-ult-view.ts'
import { HAEBI_WIDE as WD } from '../tune/params.ts'
import { GROUND_PATHS, PROP_PATHS, drawWideGround, drawWideFog, edgeArrows, drawEdgeArrows, inView, wideProps, drawWideProp, type WideProp } from './wide-view.ts'
import { BREACH_ART, BREACH_PATHS, drawBreachGround, drawLineArchers, drawTent } from './breach-view.ts'
import type { Palisade } from './palisade.ts'

/** 돌팔매 묶음의 돌 · 바위 (전용 그림 H56~H58 이 오기 전엔 본편 바위 그림을 빌린다) */
const ROCK = 'fx/rock.png'
/** 창돌격꾼은 길 대신 마지막 순간 몸만 움찔·번쩍인다. 판 상태는 쓰지 않는다. */
export const chargeRecoil = (e: Mob) => e.kind === 'runner' && e.act > 0 && e.act <= FEEL.mobFlash ? 1 - e.act / FEEL.mobFlash : 0
export const chargeLane = (e: Mob) => e.act > 0 && (e.kind === 'tiger' || e.kind === 'hunter')
/** bandit-<종류> 가 아닌 적 그림 (11-16 H50~H53 · tools/sprite-kit/bake-raid-enemies.py) */
const MOB_ART: Record<string, string> = { tiger: 'beast-tiger', bear: 'beast-bear', hunter: 'snow-hunter', torch: 'torch-raider' }
/** 51-2 스테이지마다 새 적 그림 (HAEBI_STAGES.<스테이지>.art · 판 셈은 그대로 · 그리기만) */
type StageArt = { readonly file: string; readonly scale: number }
const stageArt = (mob: string, stage: StageId): StageArt | undefined => (ST[stage].art as Partial<Record<string, StageArt>>)[mob]
const STAGE_ART_PATHS = [...new Set(Object.values(ST).flatMap(st => Object.values(st.art as Partial<Record<string, StageArt>>).map(a => `anim-px/${a!.file}.png`)))]
export const imagePaths = [...CARD_FRAME_PATHS, genArtOf('haebi').file, genArtOf('aw1-haebi').file, 'anim-px/bandit-club.png', 'anim-px/bandit-archer.png',
  ...['runner', 'slinger', 'shield', 'dog', 'berserker', 'firearcher', 'iron', 'shaman'].map(k => `anim-px/bandit-${k}.png`), ...['ford.webp', 'palisade.webp', 'palisade-wall.png', 'palisade-broken.png', 'palisade-gate.png', 'palisade-gate-open.png', 'palisade-gate-broken.png', 'chest.png', 'digits.png', 'knife.png', 'soul.png', 'bell-ring.png', 'javelin.png','sword-wave.png','forest.webp','axe.png','impact-strip.png','slash-strip.png','death-strip.png','fire-strip.png','lightning-strip.png','talisman.png','wind-blade.png','arrow.png','hit.png','essence.png','essence-large.png',...['mark-slam','mark-move','mark-hero','mark-target','mark-arrow','bar-boss','plaque'].map(p=>`ui/${p}.png`)].map(p=>'raid/'+p), 'anim-px/bandit-warlord.png', ROCK, AURA_ART.flame, AURA_ART.ember,
  // 11-16 H45~H53: 스테이지 두목 둘 · 설원·산성 적 넷 · 넷째·다섯째 바닥
  // 11-22 53-B 스테이지 정예 다섯 (Codex 67 · tools/sprite-kit/bake-elite-strips.py)
  ...['boss-ford', 'boss-palisade', 'boss-snow', 'boss-fortress', ...Object.values(MOB_ART), 'elite-forest', 'elite-ford', 'elite-palisade', 'elite-snow', 'elite-fortress'].map(n => `anim-px/${n}.png`), 'raid/snow.webp', 'raid/fortress.webp', ...FX_PATHS,
  // 11-22 51-2 스테이지마다 새 적 (Codex 67 · tools/sprite-kit/bake-stage-enemies.py)
  ...STAGE_ART_PATHS,
  // 12-08 83-BREACH 목책 돌파: 궁수 · 막사 둘 · 벼랑 둘 (Codex 86 · tools/sprite-kit/siege-art.py)
  ...BREACH_PATHS,
  // 11-22 59-WIDE 넓은 맵: 이어 깔리는 바닥 다섯 (tools/sprite-kit/ground-tile.py) · 낱개 장식 34개 (Codex 80 · tools/sprite-kit/map-props.py)
  ...GROUND_PATHS, ...PROP_PATHS,
  // 65-BUILD 설치 갈래 — 항아리 그림 (망루·목책은 위 장식 그림을 빌린다)
  ...BUILD_PATHS, ...BUILD2_PATHS]
/** bar-boss.png 의 투명한 홈 [x0,y0,x1,y1] — tools/raid-ui-kit.py 가 public/realm/raid/ui/kit.json 에 적는 값 */
const BOSS_WIN = [104, 35, 626, 82] as const
/**
 * 구운 그림 띠 (11-18 형 플립7 「늑대 떼부터 초당 3프레임」) — 20칸 띠를 그리는 키(height) 그대로 한 번 줄여 캔버스에 굽는다.
 * 늑대 띠는 6400×128 인데 46px 로 판마다 90번 줄여 찍혔다 · 폰 GPU 텍스처 한도(4096)를 넘는 띠는 그릴 때마다 조각내 올릴 수 있다.
 * 구운 띠는 폭이 C.spriteBakeMax 를 넘지 않게 여러 줄로 접는다. 헤드리스 시험(node)에는 document 가 없어 그대로 그린다.
 */
type Baked = { c: CanvasImageSource; fw: number; fh: number; cols: number }
const bakedStrips = new Map<HTMLImageElement, Map<number, Baked | null>>()
function bakedStrip(img: HTMLImageElement, height: number, warmWhite = false, layout?: { cell: readonly [number, number]; cols: number }, cells = 20): Baked | null {
  // 찾기 먼저 (판마다 200번 불린다 — 그림의 width·height 읽기도 값이 든다)
  const fh = Math.max(1, Math.round(height)), per = bakedStrips.get(img), had = per?.get(fh)
  if (had !== undefined) return had
  if (typeof document === 'undefined' || !img.width || !img.height || !img.complete) return null
  if (!per) { bakedStrips.set(img, new Map()); return bakedStrip(img, height, warmWhite, layout, cells) }
  // cells 띠 칸 수 (hero-idle.ts stripCells · 20 칸 넘는 띠도)
  const nativeH = layout?.cell[1] ?? img.height, sourceCols = layout?.cols ?? cells
  const sw = layout?.cell[0] ?? img.width / cells, fw = Math.max(1, Math.round(sw * fh / nativeH))
  if (fh >= nativeH && img.width <= C.spriteBakeMax) { per.set(fh, null); return null }   // 키우는 그림(초상 판 등)은 굽지 않는다
  const cols = Math.max(1, Math.min(cells, Math.floor(C.spriteBakeMax / fw))), rows = Math.ceil(cells / cols)
  const c = document.createElement('canvas'); c.width = cols * fw; c.height = rows * fh
  const g = c.getContext('2d')!; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
  for (let i = 0; i < cells; i++) g.drawImage(img, (i % sourceCols) * sw, Math.floor(i / sourceCols) * nativeH, sw, nativeH, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh)
  const b: Baked = { c, fw, fh, cols }; per.set(fh, b)
  if (warmWhite) whiteStrip(c, c.width, c.height)
  while (per.size > 3) { const key = per.keys().next().value!; const old = per.get(key); if (old && 'close' in old.c) (old.c as ImageBitmap).close(); per.delete(key) }
  // 굳힌 그림(ImageBitmap)으로 바꿔 쥔다 — 캔버스를 원본으로 찍으면 찍을 때마다 사본을 뜰 수 있다
  if (typeof createImageBitmap === 'function') void createImageBitmap(c).then(bm => { if (per.get(fh) !== b) { bm.close(); return }; if (warmWhite) whiteStrip(bm, c.width, c.height); b.c = bm }, () => {})
  return b
}
const whiteStrips = new WeakMap<object, HTMLCanvasElement>()
const tintStrips = new Map<string, WeakMap<object, HTMLCanvasElement>>()
/** 그림 띠의 실루엣을 한 색으로 (테두리 빛 · 한 번 굽고 다시 씀) */
function tintStrip(src: CanvasImageSource, width: number, height: number, color: string) {
  let m = tintStrips.get(color); if (!m) { m = new WeakMap(); tintStrips.set(color, m) }
  let c = m.get(src as object)
  if (!c && typeof document !== 'undefined') {
    c = document.createElement('canvas'); c.width = width; c.height = height
    const g = c.getContext('2d')!; g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, width, height)
    m.set(src as object, c)
  }
  return c
}
function whiteStrip(src: CanvasImageSource, width: number, height: number) {
  let white = whiteStrips.get(src)
  if (!white && typeof document !== 'undefined') {
    white = document.createElement('canvas'); white.width = width; white.height = height
    const g = white.getContext('2d')!; g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, width, height)
    whiteStrips.set(src, white)
  }
  return white
}
/** 덧 띠 자리 계산(strip-geom.ts)에 쓰는 본 띠 정보 — 본 띠 칸 높이 · 발 줄 (SPRITE_PX) · 덧 띠 규격 (둘 다 있어야 · 없으면 예전 자리) */
function xGeomOf(path: string) { const xg = idlePlan(path)?.xGeom, main = SPRITE_PX[`gen-${spriteName(path)}`]; return xg && main ? { xg, ch: main.cell[1], feet: main.feet } : null }
export function sprite(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, path: string, x: number, y: number, height: number, frame: number, face = 1, flash: boolean | 'white' | 'sky' = false, density?: number, rim = 0, at?: { left: number; top: number }) {
  // 20 칸부터는 덧 띠(gen-X-x.png)에서 — 아직 없으면 누운 칸 19 (빈 칸을 그리지 않는다 · 부르는 쪽은 usablePlan 으로 미리 거른다)
  const actor = spriteName(path)
  const plate = representativeReactionPlate(actor, frame)
  const reactionImage = plate ? images.get(plate.source) : undefined
  const reaction = reactionImage && plate ? plate : undefined
  if (!reaction && frame >= STRIP_CELLS && !isCompanion(path)) {
    const cp = companionOf(path)
    if (companionReady(images, cp)) {
      const g = xGeomOf(path)
      if (!g) return sprite(ctx, images, cp, x, y, height, frame - STRIP_CELLS, face, flash, density, rim)
      // 덧 띠 자기 규격: 본 띠와 같은 배율 k 로 · (뿌리, 발 줄) 점이 본 띠 칸 (한가운데, 발 줄) 점 자리에 (본 띠는 칸 아래 모서리가 y — 발 줄은 그 위 (칸 높이 − 발 줄) · k)
      const k = height / g.ch, p = companionPlace(images.get(cp)!.width / stripCells(cp), g.xg.h, k, g.feet, g.xg)
      return sprite(ctx, images, cp, x, y, p.h, frame - STRIP_CELLS, face, flash, density, rim, { left: p.left, top: p.top - (g.ch - g.feet) * k })
    }
    frame = KO.fall[1]
  }
  const img = reactionImage ?? images.get(path); if (!img) return
  const layout = HERO_HD_SHEETS[path], nativeH = layout?.cell[1] ?? img.height, n = stripCells(path)
  const b = reaction ? null : bakedStrip(img, density === undefined ? height : heroCacheHeight(height, density, nativeH), density !== undefined, layout, n)
  let src: CanvasImageSource = img, sx: number, sy = 0, sw: number, sh: number, dw: number, dh: number
  if (reaction) {
    const main = SPRITE_PX['gen-' + actor]!
    const scale = height / main.cell[1]
    const [left, aboveGround, w, h] = reaction.rect
    ;[sx, sy, sw, sh] = reaction.crop
    dw = w * scale; dh = h * scale
    at = { left: left * scale, top: (aboveGround - main.cell[1] + main.feet) * scale }
  } else if (b) { src = b.c; sx = (frame % b.cols) * b.fw; sy = Math.floor(frame / b.cols) * b.fh; sw = b.fw; sh = b.fh; dh = density === undefined ? b.fh : height; dw = density === undefined ? b.fw : b.fw * height / b.fh }
  else { sw = layout?.cell[0] ?? img.width / n; sh = nativeH; sx = (frame % (layout?.cols ?? n)) * sw; sy = Math.floor(frame / (layout?.cols ?? n)) * sh; dh = height; dw = height * sw / sh }
  if (!reaction && density !== undefined) dw = Math.round(height * (layout?.cell[0] ?? img.width / n) / nativeH)
  // 폰 프레임 (11-17): save/restore 대신 옮긴 만큼 되돌린다 — 적 230 명마다 save 가 판 그리기의 8% 를 먹었다
  const tx = Math.round(x), ty = Math.round(y), dx = at ? Math.round(at.left) : -Math.round(dw / 2) + walkRegistration(path,frame,dh), top = at ? Math.round(at.top) : -dh
  const smooth = ctx.imageSmoothingEnabled
  ctx.translate(tx, ty); if (face !== 1) ctx.scale(face, 1); ctx.imageSmoothingEnabled = false
  if (rim > 0) {
    // 테두리 빛: 한 색 실루엣을 둘레로 몇 번 찍고 그 위에 본 그림 (GAP §15-2)
    const tinted = tintStrip(src, b ? b.cols * b.fw : img.width, b ? Math.ceil(n / b.cols) * b.fh : img.height, C.heroRimColor)
    if (tinted) {
      const a = ctx.globalAlpha; ctx.globalAlpha = a * C.heroRimAlpha
      for (let i = 0; i < C.heroRimDirs; i++) { const t = i * Math.PI * 2 / C.heroRimDirs; ctx.drawImage(tinted, sx, sy, sw, sh, dx + Math.round(Math.cos(t) * rim), top + Math.round(Math.sin(t) * rim), dw, dh) }
      ctx.globalAlpha = a
    }
  }
  // 'sky': 큰 몸 뒤에 든 장수 — 단색 하늘빛 실루엣만 (RAID_BOSS_FEEL.behind)
  if (flash === 'sky') { const sky = tintStrip(src, b ? b.cols * b.fw : img.width, b ? Math.ceil(n / b.cols) * b.fh : img.height, BFEEL.behind.color); if (sky) ctx.drawImage(sky, sx, sy, sw, sh, dx, top, dw, dh) }
  else ctx.drawImage(src, sx, sy, sw, sh, dx, top, dw, dh)
  if (flash === 'white') {
    const white = whiteStrip(src, b ? b.cols * b.fw : img.width, b ? Math.ceil(n / b.cols) * b.fh : img.height)
    if (white) ctx.drawImage(white, sx, sy, sw, sh, dx, top, dw, dh)
  }
  // 맞은 번쩍: 같은 그림을 한 번 더 빛으로 더한다 — ctx.filter 는 폰에서 그림마다 소프트웨어로 돌아 프레임을 크게 깎았다 (11-16 플립7 20프레임)
  if (flash === true) { const op = ctx.globalCompositeOperation, a = ctx.globalAlpha; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * C.flashAdd; ctx.drawImage(src, sx, sy, sw, sh, dx, top, dw, dh); ctx.globalCompositeOperation = op; ctx.globalAlpha = a }
  if (face !== 1) ctx.scale(face, 1); ctx.translate(-tx, -ty); ctx.imageSmoothingEnabled = smooth
}
/**
 * 영웅 대시 한 칸 (HAEBI_DASH · 화면만): 대시 칸 그림 경로 — 이 띠 장수에게 대시 칸이 없으면 null (그러면 예전 그대로)
 */
/** 부채 평타의 고리 빛깔(haebi.ts 방울 평타 둘)과 그 바람이 부는 쪽 */
const FAN_RINGS = new Set(['#f3dc8a', '#ffd36a']), fanAngles = new WeakMap<object, number>()
export const dashPathOf = (strip: string) => spriteName(strip) in DASH_CELLS ? `anim-px/dash/gen-${spriteName(strip)}.png` : null
/** 지금 그릴 수 있는 대시 칸 (그림이 읽혔고 서기 띠 규격이 있다) */
function dashReady(images: Map<string, HTMLImageElement> | null, strip: string) {
  const p = dashPathOf(strip), main = SPRITE_PX[`gen-${spriteName(strip)}`]
  return p && main && companionReady(images, p) ? { path: p, ch: main.cell[1], feet: main.feet, scale: DASH_CELLS[spriteName(strip)]! } : null
}
/** 대시 칸 한 장을 발 자리(x,y)에 — 서기와 같은 배율 · 뿌리를 축으로 face 쪽을 보고 · stretch 는 가로 늘임 */
function drawDashCell(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, d: NonNullable<ReturnType<typeof dashReady>>, x: number, y: number, height: number, face: number, stretch: number, hop = 0) {
  const img = images.get(d.path)!, k = height / d.ch * d.scale, p = companionPlace(img.width, DASH.geom.h, k, d.feet, DASH.geom)
  const tx = Math.round(x + face * DASH.shiftX), ty = Math.round(y + DASH.drop * k - hop)   // 그림 속 발끝이 너무 떠 있어 drop 만큼 내리고 · 시작엔 hop 만큼 더 뜬다
  const smooth = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false
  ctx.translate(tx, ty); ctx.scale(face * stretch, 1)
  ctx.drawImage(img, Math.round(p.left), Math.round(p.top), Math.round(p.w), Math.round(p.h))
  ctx.scale(face * stretch, 1); ctx.translate(-tx, -ty); ctx.imageSmoothingEnabled = smooth
}
type DashGhost = { x: number; y: number; face: number; t: number }
const dashGhosts: DashGhost[] = []
let dashGhostAt = -1
/** 대시 잔상: 지나온 자리마다 대시 칸 한 장을 남겨 점점 옅어진다 (회피 잔상과 같은 수·같은 때) · 새 판이면 비운다 */
function trackDashGhosts(s: HaebiRun) {
  if (dashGhosts.length && s.t < dashGhosts[dashGhosts.length - 1]!.t) { dashGhosts.length = 0; dashGhostAt = -1 }
  if (s.dash > 0 && s.t - dashGhostAt >= C.ghostEvery) { dashGhosts.push({ x: s.x, y: s.y, face: s.face, t: s.t }); dashGhostAt = s.t }
  while (dashGhosts.length && s.t - dashGhosts[0]!.t > C.ghostLife) dashGhosts.shift()
}
function drawDashGhosts(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, d: NonNullable<ReturnType<typeof dashReady>>, height: number) {
  const a = ctx.globalAlpha
  for (const g of dashGhosts) { const k = 1 - (s.t - g.t) / C.ghostLife; if (k <= 0) continue; ctx.globalAlpha = a * DASH.ghostAlpha * k * k; drawDashCell(ctx, images, d, g.x, g.y, height, g.face, 1) }
  ctx.globalAlpha = a
}
/** 발밑 흙먼지: 대시 동안 뒤로 흩어지는 낱낱 점 몇 개 (옅어지며) */
function drawDashDust(ctx: CanvasRenderingContext2D, s: HaebiRun) {
  const t = 1 - s.dash / C.dashTime, a = ctx.globalAlpha
  ctx.fillStyle = DASH.dustColor
  for (let i = 0; i < DASH.dust; i++) {
    const d = DASH.dustDist * (.35 + .65 * (i + 1) / DASH.dust) * (.5 + .5 * t), lift = Math.sin((i + 1) * 2.1) * 4
    ctx.globalAlpha = a * (1 - t) * (.8 - i * .15); ctx.beginPath(); ctx.arc(s.x - s.face * d, s.y - 2 + lift, DASH.dustSize * (1 + t), 0, TAU); ctx.fill()
  }
  ctx.globalAlpha = a
}
/**
 * 회피 잔상 — 화면 쪽에서만 들고 있는 그림 기록(판 상태는 읽기만). 지나온 자리마다 장수 실루엣을 남겨
 * 청록·자홍으로 살짝 갈라 빛으로 겹쳐 그리고 곧 사라진다.
 */
type Ghost = { x: number; y: number; frame: number; face: number; t: number; path: string }
const ghosts: Ghost[] = []
let ghostAt = -1, tint: HTMLCanvasElement | null = null
function trackGhosts(s: HaebiRun, path: string, frame: number) {
  if (ghosts.length && s.t < ghosts[ghosts.length - 1]!.t) { ghosts.length = 0; ghostAt = -1 }   // 새 판
  if (s.dash > 0 && s.t - ghostAt >= C.ghostEvery) { ghosts.push({ x: s.x, y: s.y, frame, face: s.face, t: s.t, path }); ghostAt = s.t }
  while (ghosts.length && s.t - ghosts[0]!.t > C.ghostLife) ghosts.shift()
}
/** 덧 띠를 받았나 (다 내려받고 크기가 있다) */
const companionReady = (images: Map<string, HTMLImageElement> | null, path: string) => { const im = images?.get(path); return !!im && im.complete && im.naturalWidth > 0 }
function drawGhosts(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, height: number) {
  if (!ghosts.length) return
  const img = images.get(ghosts[0]!.path); if (!img) return
  const layout = HERO_HD_SHEETS[ghosts[0]!.path], n = stripCells(ghosts[0]!.path), fw = layout?.cell[0] ?? img.width / n, fh = layout?.cell[1] ?? img.height
  tint ??= document.createElement('canvas')
  if (tint.width !== fw || tint.height !== fh) { tint.width = fw; tint.height = fh }
  const t = tint.getContext('2d')!; t.imageSmoothingEnabled = false
  const w = height * fw / fh
  ctx.save(); ctx.imageSmoothingEnabled = false   // 밝은 땅에서 하얗게 날지 않게 덧칠(lighter 아님)
  for (const g of ghosts) {
    const k = 1 - (s.t - g.t) / C.ghostLife; if (k <= 0 || g.frame >= n) continue   // 덧 띠 칸은 잔상을 남기지 않는다 (잔상은 회피 걸음뿐)
    for (const [color, dx, a] of [['#ff2bd6', C.ghostSplit, .55], ['#18e8ff', -C.ghostSplit * .5, 1]] as const) {
      t.globalCompositeOperation = 'copy'; t.drawImage(img, (g.frame % (layout?.cols ?? n)) * fw, Math.floor(g.frame / (layout?.cols ?? n)) * fh, fw, fh, 0, 0, fw, fh)
      t.globalCompositeOperation = 'source-in'; t.fillStyle = color; t.fillRect(0, 0, fw, fh)
      ctx.globalAlpha = C.ghostAlpha * a * k * k
      ctx.save(); ctx.translate(Math.round(g.x + dx * (2 - k)), Math.round(g.y)); ctx.scale(g.face, 1)
      ctx.drawImage(tint, -w / 2, -height, w, height); ctx.restore()
    }
  }
  ctx.restore()
}
/** 열전에 선 장수의 전투 그림 — 기본은 해비 · 각성 그림이 없으면 조합을 완성해도 기본 그림 그대로 (raid-main 이 장수마다 정함) */
const fitOf = (body: number) => Math.min(C.heroFit[1], Math.max(C.heroFit[0], C.heroBodyRef / body))
const heroArt = { base: genArtOf('haebi').file, awake: genArtOf('aw1-haebi').file, body: genArtOf('haebi').body, fit: fitOf(genArtOf('haebi').body), fitAwake: fitOf(genArtOf('aw1-haebi').body) }
export function setHeroArt(baseKey: string, awakeKey?: string) { const b = genArtOf(baseKey), a = awakeKey ? genArtOf(awakeKey) : b; heroArt.base = b.file; heroArt.awake = a.file; heroArt.body = b.body; heroArt.fit = fitOf(b.body); heroArt.fitAwake = fitOf(a.body) }
/**
 * 장수 그림 키 — 각성 그림은 큰 관·깃털 때문에 칸 안에 몸이 작게 그려진 판이 있다(칸 160 에 다 못 담음 · tools/sprite-kit/aw1-intake.py).
 * 그만큼 키워 몸 키(정수리~발)를 보통 모습과 같게 한다 — 본편 전장이 genArtOf().body 로 맞추는 것과 같은 법. 몸 비가 같으면 그대로다
 */
const heroH = (s: HaebiRun) => C.heroPx * (awakenedLook(s) ? heroArt.fitAwake : heroArt.fit)   // 11-22 정수리 기준 (각성 그림도 제 몸 비로 · 예전 grow 와 같은 뜻)
export const heroArtFiles = () => [...new Set([heroArt.base, heroArt.awake])]
export const heroSkillFiles = (kit: Kit) => heroArtFiles().flatMap(appearance => {
  const file = skillCelFile(appearance,kit)
  return file ? [file] : []
})
/**
 * 12-15 형 「기술 쓸 때 부채인지 네모인지 이상한 게 에셋을 가림」: 기술 그림을 따로 둔 대표 장수가 아니면 코드 인형(skill-rig · 조각난 몸 + 하늘색 날)이 그려졌다.
 * 그 장수가 겨루기·감상실에서 쓰는 제 기술 칸(new-cast motions.json 의 skill)이 있으면 그것을 튼다. 맞는 칸(contact)이 판의 맞는 때에 오게 앞뒤를 따로 늘이고 줄인다.
 */
const castSkills = new Map<string, CastActor>()
export function setCastSkill(actor: CastActor) { if (actor.actions.skill?.some(f => f.contact && !f.flip)) castSkills.set(actor.sprite, actor) }
export const heroCastSkillFiles = () => [...new Set([...castSkills.values()].flatMap(a => a.actions.skill.map(f => f.source)))]
function castSkillCel(appearance: string, action: NonNullable<HaebiRun['skillAction']>, beat: { contact: number; settle: number }) {
  const actor = castSkills.get(spriteName(appearance)); if (!actor) return undefined
  const frames = actor.actions.skill, ticks = (n: number) => frames.slice(0, n).reduce((t, f) => t + f.ticks, 0)
  const contact = ticks(frames.findIndex(f => f.contact)), total = ticks(frames.length), hitAt = action.landAt ?? beat.contact, t = action.elapsed
  const tick = t < hitAt ? Math.min(contact - 1, t / Math.max(hitAt, 1e-3) * contact) : contact + Math.min(1, (t - hitAt) / Math.max(beat.settle, 1e-3)) * (total - contact - 1)
  return { actor, pose: castPose(actor, 'skill', tick) }
}
/** 계획이 20 칸 넘게 쓰는 장수의 덧 띠 (없어도 판은 돈다 — 부르는 쪽이 실패를 삼킨다) */
/** 덧 띠를 굽는 키 배율 (그림 높이 ÷ 본 띠 칸 높이 · 규격 없으면 1) */
const xScale = (path: string) => { const g = xGeomOf(path); return g ? companionScale(g.ch, g.xg) : 1 }
/** 이 장수의 대시 칸 그림 (있으면 · 없어도 판은 돈다) */
export const heroDashFiles = () => heroArtFiles().map(dashPathOf).filter((p): p is string => !!p)
export const heroCompanionFiles = () => heroArtFiles().filter(p => usesCompanion(idlePlan(p))).map(companionOf)
export const heroReactionFiles = () => heroArtFiles().flatMap(p => {
  const source = representativeReactionFile(spriteName(p))
  return source ? [source] : []
})
/** 마지막으로 판을 그린 그림 묶음 — 덧 띠가 왔는지 보려고 (화면 쪽 기억) */
let viewImages: Map<string, HTMLImageElement> | null = null
/** 지금 그릴 수 있는 계획 — 덧 띠가 아직이면 20 칸 넘는 칸을 뺀다 (hero-idle.ts usablePlan) */
const planOf = (path: string) => { const plan = idlePlan(path); return plan ? usablePlan(plan, companionReady(viewImages, companionOf(path))) : null }
/** 판 안 각성(디지몬식) 동안만 각성 그림 — 조합을 열어도 모습은 그대로 (RAID-LINK §1) */
const heroSprite = (s: HaebiRun, images?: Map<string, HTMLImageElement>, density = 1) => {
  const normal = awakenedLook(s) ? heroArt.awake : heroArt.base, hd = HERO_HD[normal]
  return hd && wantsHeroHd(density) && images?.has(hd) ? hd : normal
}
/** 이 판 장수 띠의 쓰러지는 칸 차례 (raid/ko.ts · 계획에 없으면 18 → 19) */
const reactionReady = (path: string) => {
  const source = representativeReactionFile(spriteName(path))
  return source !== undefined && companionReady(viewImages, source)
}
const heroFallOf = (path: string) => fallCells((reactionReady(path) ? representativeFall(spriteName(path)) : undefined) ?? planOf(path)?.fall)
export const heroFallCells = (s: HaebiRun) => heroFallOf(heroSprite(s))
/** 장수를 그리는 키(판 px · 정수리~발) — 쓰러짐 KO 카메라가 누운 몸 폭을 셈한다 */
export const heroDrawHeight = (s: HaebiRun) => heroH(s)
export function heroHdFiles(density: number): string[] { return wantsHeroHd(density) ? [...new Set([heroArt.base, heroArt.awake].flatMap(p => HERO_HD[p] ? [HERO_HD[p]!] : []))] : [] }
/** Decode happens in the loader; masks are painted without pixel readback before first HIT. */
export function warmHeroSprites(images: Map<string, HTMLImageElement>, density: number) {
  viewImages = images
  for (const [path, height] of [[heroArt.base, C.heroPx * heroArt.fit], [heroArt.awake, C.heroPx * heroArt.fitAwake], ...heroCompanionFiles().map(p => [p, C.heroPx * heroArt.fit * xScale(p)] as const)] as const) {
    const hd = HERO_HD[path], use = hd && wantsHeroHd(density) && images.has(hd) ? hd : path, img = images.get(use)
    if (!img) continue
    const layout = HERO_HD_SHEETS[use]
    const b = bakedStrip(img, heroCacheHeight(height, density, layout?.cell[1] ?? img.height), true, layout, stripCells(use))
    if (!b) whiteStrip(img, img.width, img.height)
  }
}
/** 몸놀림(hero-motion.ts) 재료 — 걷기 칸은 실제로 움직인 거리 ÷ 한 바퀴 보폭(몸 키 비례)으로 넘긴다 · 띠마다 걷기 칸 수 */
/** 움직임 줄이기(기기 설정)면 몸 변형(런지·늘임·출렁·기울기·잔상)을 끈다 — 칸 박자는 그대로 · 서기는 base 칸만 */
const calmMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/** 띠의 서기 계획 (hero-idle.ts · 없으면 undefined — 예전 서기) */
const idleOf = (path: string) => { const plan = planOf(path); return plan ? { plan, seed: idleSeed(spriteName(path)) } : undefined }
/** 12-01 띠마다 그린 보폭 (params walkStrideBy · 없으면 1) */
const strideBy = (file: string) => C.walkStrideBy[/gen-(.+?)(?:_hd)?[.]png$/.exec(file)?.[1] ?? ""] ?? 1
const poseOptions = (s: HaebiRun) => {
  const path = heroSprite(s)
  return { stride: C.walkStride * C.heroPx * heroArt.body * strideBy(heroArt.base), cells: WALK_CYCLE[path] ?? 8,
    idle: idleOf(path), registeredWalk: hasRegisteredWalk(path), calm: calmMotion,
    paintedHit: reactionReady(path) ? representativeHit(spriteName(path)) : undefined }
}
/** 장수 칸 — 초상(portrait)은 판 상태만으로(걷지 않음 · 기억 없음) · 판 위는 heroPose 와 같다 */
export function heroFrame(s: HaebiRun, portrait = false, menuTime = 0) {
  if (!portrait) return heroPose(s, poseOptions(s)).frame
  if (s.hurt > 0) return ANIM.hurtCell
  if (s.cast?.kind === 'ult') return ANIM.castCell   // 비기 시전: 기를 모으는 자세
  const idle = idleOf(heroSprite(s)), rest = (t: number) => idle ? planFrame(idle.plan, idle.seed, t, calmMotion) : idleFrame(t)
  if (s.attack > 0) return attackFrame(attackRole(s.kit, idle?.plan.attack), ANIM.window - s.attack) ?? rest(menuTime || s.t)
  return rest(menuTime || s.t)
}
/**
 * 장수 몸 (62-A) — 몸놀림의 변형(런지 dx · 가로/세로 늘임 · 기울기)을 발 자리에 한 번 걸고 잔상 → 몸 → 각성 빛을 같은 변형으로 그린다.
 * 판 좌표·발밑 표식·그림자는 그대로 s.x/s.y. 변형이 없으면 예전처럼 곧바로 찍는다(save/restore 없이).
 */
/** 12-01 보스에게 맞은 순간 (boss-feel.ts) — 흰 섬광 · 히트스톱 동안 붙든 칸 */
/**
 * 비기 동안 장수 몸을 무엇으로 그리나 (형 12-24 「스킬 쓸 때 이상한 3D」 — 코드로 지은 몸(mesh·rig)은 없다 · tools/hero-consistency-lint.ts R2).
 *  painted 그린 기술 판(창·단검 대표 장수 · 다른 무기는 대표 기술(signature)일 때만) · cast 겨루기에서 쓰는 제 기술 칸 · strip 자기 띠의 공격 칸
 */
export type SkillBody = 'painted' | 'cast' | 'strip'
export function skillBodySource(kit: Kit, sheetReady: boolean, signature: boolean, castReady: boolean): SkillBody {
  if (sheetReady && (!signatureKit(kit) || signature)) return 'painted'
  return castReady ? 'cast' : 'strip'
}
/** 자기 띠 공격 칸으로 그리는 비기의 칸 — 맞힘까지의 앞 prep 몫은 준비 · 맞힘 직전 swing 초는 휘두름 · 맞힘 뒤 settle 의 hold 몫은 맞힘 칸 · 그 뒤 마무리 (HAEBI_ANIM.skillCells) */
export function skillStripFrame(role: Pick<AttackRole, 'ready' | 'antic' | 'swing' | 'contact' | 'recover'>, t: number, hitAt: number, settle: number): number {
  const K = ANIM.skillCells
  return t < hitAt * K.prep ? role.ready
    : t < hitAt ? (role.swing.length && t > hitAt - K.swing ? role.swing[role.swing.length - 1]! : role.antic[role.antic.length - 1] ?? role.ready)
    : t - hitAt < settle * K.hold ? role.contact : role.recover[role.recover.length - 1] ?? role.ready
}
function drawSkillActor(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, path: string, density: number) {
  const action = s.skillAction!, kit = s.kit, beat = skillBeat(kit,action)
  const h = heroH(s), face = ((action.signature || kit === 'spear' || kit === 'dagger') && action.castFace) || s.face || 1
  ctx.save()
  ctx.translate(Math.round(s.x),Math.round(s.y))
  const { pose, opacity } = skillRigFrame(kit, action)
  const recover = action.elapsed - (action.landAt ?? beat.contact)
  const native = Math.max(0, 1 - action.elapsed / .06,
    kit === 'dagger' && action.landAt === undefined ? 0 : (recover - beat.settle + .09) / .09)
  const scale = h * C.heroBodyRef / 50
  if(action.swordDash && !calmMotion){
    const travel=landingSample(action.swordDash,action.elapsed-action.swordDash.start,swordBrake)
    ctx.translate(0,-travel.lift*.36)
  }
  if(action.landingPath && action.landAt!==undefined){
    const path=action.landingPath,age=action.elapsed-action.landAt
    if(!calmMotion){
      const sample=landingSample(path,age)
      ctx.translate(0,-sample.lift)
      if(age<landingBeat.palm){
        const dx=path.fromX-path.x,dy=path.fromY-path.y,d=Math.hypot(dx,dy)
        if(d>3){
          ctx.save();ctx.strokeStyle='#ac91d0';ctx.lineWidth=2;ctx.globalAlpha*=.52
          for(const offset of [-.44,-.29]){
            ctx.beginPath();ctx.moveTo(dx/d*h*.12,offset*h);ctx.lineTo(dx/d*h*.83,offset*h+dy/d*h*.71);ctx.stroke()
          }
          ctx.restore()
        }
      }
    }
  }else if (action.returnFrom && action.landAt !== undefined && !calmMotion) {
    const dx=action.returnFrom.x-s.x, dy=action.returnFrom.y-s.y
    const travel=brakeTravel(dx,dy,action.elapsed-action.landAt,h,action.extendedPose)
    ctx.translate(travel.x,travel.y-travel.lift)
    if(action.extendedPose && (dx || dy)){
      const age=action.elapsed-action.landAt
      const ux=dx/Math.hypot(dx,dy),uy=dy/Math.hypot(dx,dy)
      if(age<.055){
        ctx.save();ctx.globalAlpha*=.55;ctx.strokeStyle='#ac91d0';ctx.lineWidth=2
        for(const offset of [-.48,-.32,-.20]){
          ctx.beginPath();ctx.moveTo(ux*h*.18,offset*h);ctx.lineTo(ux*h*.95,offset*h+uy*h*.77);ctx.stroke()
        }
        ctx.restore()
      }else if(age<.38){
        const t=(age-.055)/.325
        ctx.save();ctx.globalAlpha*=(1-t)*.67;ctx.fillStyle='#ba9a76'
        for(let i=0;i<5;i++){
          const dist=h*(.07+i*.055+t*.40)
          ctx.fillRect(ux*dist,uy*dist-2-Math.sin(t*Math.PI)*((i%3)+1)*2,2+i%2,2)
        }
        ctx.restore()
      }
    }
  }
  const appearance=awakenedLook(s)?heroArt.awake:heroArt.base
  const file=skillCelFile(appearance,kit)
  const sheet=file ? images.get(file) : undefined
  // 그린 기술 판은 창·단검이거나 대표 기술(signature)일 때만 — 그 밖(강화·각성 비기 등)은 자기 띠 칸으로 (예전에는 코드로 지은 몸이었다)
  const painting=skillBodySource(kit,!!sheet,!!action.signature,false)==='painted' ? sheet : undefined
  const soseonoSpear=kit === 'spear' && painting && file === soseonoSpearFile(appearance)
  const cel = painting ? undefined : castSkillCel(appearance, action, beat), celFrame = cel && cel.actor.actions.skill[cel.pose.index], celImg = celFrame && images.get(celFrame.source), main = cel && SPRITE_PX['gen-' + cel.actor.sprite]
  if (cel && celFrame && celImg && main) {
    // 본 띠와 같은 화소 눈금(to-battle.py 1:1) · 발 줄은 본 띠 칸 아래에서 (칸 높이 − 발 줄) 위 — sprite() 의 반응 판과 같은 법
    const k = h / main.cell[1], [x, y, w, hh] = castRect(cel.actor, cel.pose), [sx, sy, sw, sh] = celFrame.crop
    ctx.scale(face, 1); ctx.imageSmoothingEnabled = false
    ctx.drawImage(celImg, sx, sy, sw, sh, Math.round(x * k), Math.round((y + main.feet - main.cell[1]) * k), Math.round(w * k), Math.round(hh * k))
    ctx.restore(); return
  }
  if (!painting) {
    // 그린 비기 칸이 없는 장수는 자기 띠의 공격 칸으로 그린다 (형 12-24 「스킬 쓸 때 이상한 3D」 · 코드로 지은 몸을 쓰지 않는다)
    const hitAt = action.landAt ?? beat.contact, t = action.elapsed, K = ANIM.skillCells
    const frame = skillStripFrame(attackRole(kit, planOf(path)?.attack), t, hitAt, beat.settle)
    const air = kit === 'spear' && !calmMotion && action.landAt === undefined && t > SPEAR_FLIGHT.takeoff && t < SPEAR_FLIGHT.land
      ? Math.sin(Math.PI * (t - SPEAR_FLIGHT.takeoff) / (SPEAR_FLIGHT.land - SPEAR_FLIGHT.takeoff)) * h * K.leap : 0
    ctx.globalAlpha *= opacity
    sprite(ctx, images, path, 0, -Math.round(air), h, frame, face, false, density)
    ctx.restore(); return
  }
  const heelY=Math.max(pose.foot[1],pose.rearFoot[1])
  ctx.save(); ctx.translate(0,-h*.03); ctx.scale(face * scale,scale)
  if (calmMotion && kit === 'spear' && !soseonoSpear) ctx.translate(0,Math.max(0,-heelY-1)*.7)
  ctx.imageSmoothingEnabled = false
  if (kit === 'dagger' && !action.released && !calmMotion) drawShadowAura(ctx, action.elapsed)
  ctx.globalAlpha *= opacity * (1 - Math.min(1,native))
  if (signatureKit(kit)) drawSignature(ctx,painting,kit,action.elapsed,!action.extendedPose,calmMotion)
  else {
    if (soseonoSpear) drawSoseonoSpear(ctx,painting,action.elapsed,heelY,calmMotion)
    else {
      const landingFace=action.landingPath ? -action.landingPath.face*face : action.returnFrom && (action.returnFrom.x-s.x)*face<0 ? -1 : 1
      const hipX=action.landingPath?0:pose.hip[0], soleY=action.landingPath?0:heelY, actor=spriteName(appearance)
      drawPaintedSkillTrail(ctx,'back',actor,kit,action,hipX,soleY,landingFace,calmMotion)
      drawPaintedSkill(ctx,painting,kit,action,hipX,soleY,landingFace,calmMotion)
      drawPaintedSkillTrail(ctx,'front',actor,kit,action,hipX,soleY,landingFace,calmMotion)
    }
    const sinceHit=action.elapsed-beat.contact
    if (kit==='spear' && action.released && sinceHit>=0 && sinceHit<.12 && !calmMotion)
      impact(ctx,images,SPEAR_CEL_CONTACT[0],SPEAR_CEL_CONTACT[1],11,sinceHit/.12)
  }
  ctx.restore()
  if (native > 0) {
    ctx.globalAlpha *= Math.min(1,native)
    const idleFace=kit==='dagger' && action.extendedPose && action.landAt!==undefined ? s.face : face
    sprite(ctx, images, path, 0, 0, h, idleFrame(s.t), idleFace, false, density)
  }
  ctx.restore()
}
let heroWhite = false, heldHeroFrame = 0
function basicImage(images:Map<string,HTMLImageElement>,s:HaebiRun) {
  if (!s.basicMotion) return undefined
  const skin=awakenedLook(s)?heroArt.awake:heroArt.base
  if (skin!==heroArt.base) return undefined
  const file=basicFile(spriteName(skin),s.kit)
  return file ? images.get(file) : undefined
}

function drawBasic(ctx:CanvasRenderingContext2D,images:Map<string,HTMLImageElement>,s:HaebiRun,path:string,density:number,sky=false) {
  const swing=s.basicSwing
  if (!swing || s.state!=='playing' || s.dash || s.cast || s.skillAction || s.hurt>0) return false
  const sheet=basicImage(images,s)
  if (!sheet) return false
  const frame=basicFrame(swing,s.t)
  const actor=spriteName(heroArt.base)
  const height=heroH(s)
  const recovery = basicRecoveryFrame(actor, frame)
  if (recovery !== null && images.has(path)) {
    sprite(ctx, images, path, s.x, s.y, height, recovery, swing.face, sky ? 'sky' : heroWhite ? 'white' : false, density)
    return true
  }
  const rootX=basicRootX(actor)
  const geometry=SPRITE_PX['gen-'+actor]
  // Ara's neutral cels were sampled from the visible body and boot pixels.
  // The HD strip has slightly more padding above the head.
  const foot=actor==='ara' ? height*8/160 : geometry ? (geometry.cell[1]-geometry.feet)*height/geometry.cell[1] : 0
  const body=actor==='ara' ? (path.endsWith('_hd.png') ? 131 : 135)/160 : heroArt.body
  const scale=combatPlateScale(actor, height/160, height*body)
  const sx=(frame%8)*208, sy=Math.floor(frame/8)*160
  ctx.save()
  ctx.translate(Math.round(s.x),Math.round(s.y-foot))
  ctx.scale(swing.face*scale,scale)
  ctx.imageSmoothingEnabled=false
  const ink=sky ? tintStrip(sheet,sheet.width,sheet.height,BFEEL.behind.color) : sheet
  const crop = [sx, sy, 208, 160] as const
  const rect = [-rootX, -150, 208, 160] as const
  // 평타 궤적은 여기서 그리지 않는다: 열전은 위에서 본 판이라 조준 방향 초승달(fx 'slash')이 맞는 쪽을 보여 준다. 몸 옆 궤적을 더하면 둘로 엇갈린다 (12-13)
  ctx.drawImage(ink??sheet, ...crop, ...rect)
  if (heroWhite && !sky) {
    const white=tintStrip(sheet,sheet.width,sheet.height,'#ffffff')
    if (white) ctx.drawImage(white,sx,sy,208,160,-rootX,-150,208,160)
  }
  ctx.restore()
  return true
}
function drawHero(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, path: string, density: number, pose: HeroPose) {
  if (s.skillAction && s.state === 'playing') { drawSkillActor(ctx, images, s, path, density); return }
  if (drawBasic(ctx,images,s,path,density)) return
  const h = heroH(s), plain = pose.sx === 1 && pose.sy === 1 && !pose.lean
  const x = Math.round(s.x + pose.dx), y = Math.round(s.y), ox = plain ? x : 0, oy = plain ? y : 0
  if (!plain) { ctx.save(); ctx.translate(x, y); ctx.transform(pose.sx, 0, -pose.lean, pose.sy, 0, 0) }
  if (pose.ghosts > 0 && pose.ghostAlpha > 0) {
    const a = ctx.globalAlpha
    for (let i = pose.ghosts; i >= 1; i--) { ctx.globalAlpha = a * pose.ghostAlpha * (1 - (i - 1) / pose.ghosts); sprite(ctx, images, path, ox + pose.ghostStep * i, oy, h, pose.ghostFrame, pose.face, false, density) }
    ctx.globalAlpha = a
  }
  const dash = s.dash > 0 ? dashReady(images, path) : null   // 대시 칸이 있는 장수는 대시하는 동안 그 한 칸
  if (dash) { drawDashDust(ctx, s); drawDashCell(ctx, images, dash, ox, oy, h, s.face, 1 + (DASH.stretch - 1) * (s.dash / C.dashTime), DASH.hop * (s.dash / C.dashTime)) }
  else {
    const falling = s.state === 'lost' && representativeFall(spriteName(path))?.includes(pose.frame)
    const flash = falling ? false : heroWhite ? 'white' : s.hurt > 0
    const rim = !falling && s.inv > 0 ? C.heroRim : 0
    sprite(ctx, images, path, ox, oy, h, pose.frame, pose.face, flash, density, rim)
  }
  if (awakenedLook(s) && !dash) {
    // 각성: 몸이 금빛으로 맥박친다 (같은 그림을 빛으로 한 번 더)
    const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .16 + .12 * Math.sin(s.t * 7)
    sprite(ctx, images, path, ox, oy, h, pose.frame, pose.face, false, density); ctx.globalCompositeOperation = op; ctx.globalAlpha = 1
  }
  if (!plain) ctx.restore()
}
function axe(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, x: number, y: number, angle: number, size: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle)
  const img = images.get('raid/axe.png')
  ctx.imageSmoothingEnabled = false
  if (img) ctx.drawImage(img, -size, -size, size * 2, size * 2)
  ctx.restore()
}
function stamp(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, path: string, x: number, y: number, size: number, angle = 0) {
  const img = images.get(path); if (!img) return
  // 돌리지 않는 그림(기세 알 · 대부분)은 옮기지도 않는다 · 돌리면 돌린 만큼 되돌린다 (save/restore 없이 · 폰 프레임 11-17)
  if (!angle) { ctx.drawImage(img, x - size / 2, y - size / 2, size, size); return }
  ctx.translate(x, y); ctx.rotate(angle); ctx.drawImage(img, -size / 2, -size / 2, size, size); ctx.rotate(-angle); ctx.translate(-x, -y)
}
/** 바닥 표식(H23) — 그림이 있으면 w×h 로 깔고 true. 없으면 false 를 돌려 옛 선 그리기로 대신하게 한다 */
function decal(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, name: string, x: number, y: number, w: number, h: number, alpha = 1) {
  const img = images.get('raid/ui/' + name + '.png'); if (!img) return false
  ctx.save(); ctx.globalAlpha *= alpha; ctx.drawImage(img, x - w / 2, y - h / 2, w, h); ctx.restore(); return true
}
/** 적 그림 — 두목·정예는 스테이지마다(HAEBI_STAGES.boss · .elite) · 나머지는 스테이지 그림(.art) · 없으면 bandit-<종류> 또는 MOB_ART */
const warlord = (mob: string, stage: StageId) => 'anim-px/' + (mob === 'boss' ? ST[stage].boss : mob === 'elite' ? ST[stage].elite : stageArt(mob, stage)?.file ?? MOB_ART[mob] ?? 'bandit-' + mob) + '.png'
/** 산적 활잡이는 사거리 안에서 멈춰 서서 쏜다 — 메기기(13) → 당기기(14) → 놓기(16) · 걷는 그림으로 제자리걸음하지 않게 (H26) */
function archerFrame(s: HaebiRun, e: HaebiRun['enemies'][number]) {
  const d = Math.hypot(s.x - e.x, s.y - e.y)
  if (e.kind === 'archer') return d >= C.archerRange ? null : e.cd > C.archerCooldown - .35 ? 16 : e.cd < .7 ? 14 : 13
  // 적 단계 (11-16): 칸 12·13 준비 · 14·15 공격 · 16·17 마무리 (bake-raid-enemies.py)
  if (e.kind === 'runner') return e.act > 0 ? 12 : e.act < 0 ? 14 : null
  if (e.kind === 'slinger' || e.kind === 'firearcher') return d >= M.lobRange ? null : e.cd > M.lobCooldown - .4 ? 16 : e.cd < 1 ? 14 : 12
  if (e.kind === 'shaman') return d >= M.shamanRange ? null : e.cd > M.shamanEvery - .7 ? 14 : 12
  // 설원·산성 (11-16 H50~H53): 범 웅크림 12 → 덮침 14 → 내려앉음 16 · 곰 일어섬은 wind(13) → 내려침 14 · 투창 겨눔 12 → 던짐 14 → 새 창 16 · 방화꾼 단지 던짐 14
  if (e.kind === 'tiger') return e.act > 0 ? 12 : e.act < 0 ? 14 : e.cd > M.tigerCooldown - .3 ? 16 : null
  if (e.kind === 'bear') return e.cd > M.bearCooldown - M.bearWind - .35 && e.cd <= M.bearCooldown - M.bearWind ? 14 : null
  if (e.kind === 'hunter') return e.act > 0 ? 12 : e.cd > M.hunterCooldown - .35 ? 14 : e.cd > M.hunterCooldown - .8 ? 16 : null
  if (e.kind === 'torch') return e.cd > M.torchCooldown - .4 ? 14 : null
  if (d < 34 && e.cd > .6) return 14
  return null
}
const mobHeight = (mob: string) => mob === 'boss' ? 150 : mob === 'elite' ? B.view.eliteArtHeight : mob in M ? (M as unknown as Record<string, { height: number }>)[mob]!.height : 64
/** 그림을 그리는 키 — 스테이지 그림은 칸이 커서(144) scale 만큼 키운다 · 머리 위 표식·별·막대는 mobHeight 그대로(몸 키가 옛 그림과 같다) */
const artHeight = (mob: string, stage: StageId) => mobHeight(mob) * (stageArt(mob, stage)?.scale ?? 1)
/** 피해 숫자 — H32 글꼴 (위 줄 보통 · 아래 줄 급소·쓰러뜨림) · 그림이 없으면 글자로 */
function digits(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, text: string, x: number, y: number, h: number, hot: boolean) {
  const img = images.get('raid/digits.png'); if (!img) return false
  drawDamageDigits(ctx, img, text, x, y, h, hot)
  return true
}
export function impactFrame(age: number) { return Math.min(7, Math.max(0, Math.floor(age * 8))) }
/** Simulation positions are ground contacts; project missiles at hand/bow height. */
export function projectileAnchor(b: Missile) {
  const release = b.kind === 'shard' ? 0 : Math.max(0,1-(missileLife(b.kind)-b.life)/C.shotReleaseTime)
  return {x:b.x+Math.sign(b.vx)*C.shotHandLead*release,y:b.y-(b.kind==='enemy'||b.kind==='hurl'?C.enemyShotHeight:C.heroShotHeight)}
}
function impact(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, x: number, y: number, radius: number, age: number) {
  const img = images.get('raid/impact-strip.png'); if (!img) return
  // Size is fixed for the whole event: expansion is authored inside the eight frames.
  ctx.drawImage(img, impactFrame(age) * 256, 0, 256, 256, x - radius, y - radius, radius * 2, radius * 2)
}
function effectStrip(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, name: string, x: number, y: number, radius: number, age: number, angle = 0) {
  const img = images.get(`raid/${name}-strip.png`); if (!img) return
  ctx.save(); ctx.translate(x,y); ctx.rotate(angle)
  ctx.drawImage(img,impactFrame(age)*256,0,256,256,-radius,-radius,radius*2,radius*2);ctx.restore()
}
/** 비기 빛깔 — 묶음마다 (도끼 흙불 · 활 하늘 · 창 은빛 · 칼 번개 · 단검 그림자 · 방울 신령 금빛) */
const ULT_COLOR: Record<Kit, string> = { axe: '#ffb04a', bow: '#d4ecff', spear: '#eef3ff', sword: '#8fd0ff', dagger: '#b48cff', magic: '#ffe27a', sling: '#e6cfa2', whip: '#d9b27a' }
/** 진 비기(각성 중) 빛깔 — 묶음 빛에 금을 섞어 더 뜨겁게 (11-17 형: 「진 하늘굿처럼」) */
const TRUE_COLOR: Record<Kit, string> = { axe: '#ffd25a', bow: '#fff1b0', spear: '#ffe9a8', sword: '#ffe27a', dagger: '#ffc6f0', magic: '#fff3b8', sling: '#ffd98a', whip: '#f0d29a' }
/** 진 비기가 터지는 자리: 금빛 충격 고리 둘 + 사방으로 뻗는 빛살 (lighter · 그라디언트·필터 없이 선만) */
function trueFlare(ctx: CanvasRenderingContext2D, x: number, y: number, age: number) {
  const op = ctx.globalCompositeOperation, a = ctx.globalAlpha
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffd86a'
  for (const [k, w] of [[1, 7], [.62, 4]] as const) {
    const r = 40 + 330 * Math.min(1, age * 1.8) * k
    ctx.globalAlpha = a * Math.max(0, 1 - age * 1.4); ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.globalAlpha = a * Math.max(0, 1 - age * 2); ctx.lineWidth = 3; ctx.strokeStyle = '#fff2c0'; ctx.beginPath()
  for (let i = 0; i < 14; i++) { const ang = i * Math.PI / 7 + .2, r0 = 30 + age * 120, r1 = r0 + 70 + (i % 3) * 30; ctx.moveTo(x + Math.cos(ang) * r0, y - 40 + Math.sin(ang) * r0 * .6); ctx.lineTo(x + Math.cos(ang) * r1, y - 40 + Math.sin(ang) * r1 * .6) }
  ctx.stroke(); ctx.globalCompositeOperation = op; ctx.globalAlpha = a
}
/** 띠 그림의 한 칸을 (0,0)→(len,0) 으로 늘여 그린다 — 번개 띠(256×128 여덟 칸) */
function stripAlong(ctx: CanvasRenderingContext2D, img: HTMLImageElement | undefined, age: number, len: number, h: number) {
  if (img) ctx.drawImage(img, impactFrame(age) * 256, 0, 256, 128, 0, -h / 2, len, h)
}
/**
 * 채찍 줄 한 가닥 (HAEBI_ROPE · 읽기만): 손(x0,y0)에서 끝(x1,y1)까지 점 RP.points 개 사슬 — 점마다 늦게 따라와(delay) 끝이 가장 늦게 펴지고,
 * 아직 뻗는 중이면 줄이 처지고(wave = 옆으로 휘는 px · 위쪽이 양수) 다 뻗은 뒤엔 반동으로 흔들린다. reach 0~1 은 얼마나 뻗었나. 끝점 좌표를 돌려준다.
 */
export function ropePoint(x0: number, y0: number, x1: number, y1: number, reach: number, wave: number, i: number) {
  const u = i / (RP.points - 1), e = Math.max(0, Math.min(1, (reach - u * RP.delay) / (1 - RP.delay)))
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, off = wave * Math.sin(Math.PI * u)
  return { x: x0 + dx * u * e - dy / len * off, y: y0 + dy * u * e + dx / len * off }
}
function drawRope(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, reach: number, wave: number, color: string, width: number = RP.root) {
  // 줄은 손 쪽이 굵고 끝으로 갈수록 가늘다 (RP.root → RP.tip) · 마디마다 따로 긋는다 (먼저 어두운 테 → 색)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (const [pad, c] of [[RP.rimPad, RP.rim], [0, color]] as const) {
    ctx.strokeStyle = c; let px = x0, py = y0
    for (let i = 1; i < RP.points; i++) { const p = ropePoint(x0, y0, x1, y1, reach, wave, i), u = i / (RP.points - 1); ctx.lineWidth = width * (1 - u * (1 - RP.tip / RP.root)) + pad; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(p.x, p.y); ctx.stroke(); px = p.x; py = p.y }
  }
}
/** 말채찍 한 번 (이펙트 thrust · lash): 뻗고 → 끝에서 딱 (불똥 알갱이·테) → 반동으로 잦아든다 · 2 = 되감기로 줄이 거둬진다 */
function drawLash(ctx: CanvasRenderingContext2D, s: HaebiRun, f: HaebiRun['fx'][number], age: number) {
  const x0 = f.x, y0 = f.y - C.heroShotHeight, x1 = x0 + Math.cos(f.angle) * f.r, y1 = y0 + Math.sin(f.angle) * f.r
  const back = f.lash === 2, reach = back ? 1 - Math.min(1, age / RP.extend) : Math.min(1, age / RP.extend), q = Math.max(0, (age - RP.extend) / (1 - RP.extend))
  const wave = reach < 1 ? RP.sag * (1 - reach) * (back ? -1 : 1) : RP.recoil * Math.sin(q * RP.recoilHz * TAU) * (1 - q)
  ctx.globalAlpha *= age < RP.fade ? 1 : Math.max(0, (1 - age) / (1 - RP.fade))
  drawRope(ctx, x0, y0, x1, y1, reach, wave, ULT_COLOR[s.kit], RP.root)
  if (back || reach < 1) return
  // 끝에서 딱: 하얀 테 하나 + 낱낱 불똥 알갱이 (햇살 줄무늬 아님)
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = RP.spark; ctx.fillStyle = RP.spark
  ctx.globalAlpha *= 1 - q; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x1, y1, RP.tipRing * (.4 + .6 * q), 0, TAU); ctx.stroke()
  for (let i = 0; i < RP.tipDots; i++) { const a = f.angle + i * GOLDEN_TURN, d = RP.tipDotDist * q; ctx.beginPath(); ctx.arc(x1 + Math.cos(a) * d, y1 + Math.sin(a) * d, Math.max(.5, 3 * (1 - q)), 0, TAU); ctx.fill() }
}
/** 조임 고리(땅에 남는 줄 고리) — 땅 타원 테 + 천천히 도는 알갱이 (남은 시간이 짧으면 옅어진다) */
function drawSnares(ctx: CanvasRenderingContext2D, s: HaebiRun) {
  if (!s.kits) return
  const R = KITS58.whip.snare.radius * areaScale(s)
  for (const z of s.kits.zones) {
    if (z.kind !== 'snare') continue
    const k = Math.min(1, z.life / .6) * RP.snareAlpha
    ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = RP.rim; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(z.x, z.y, R, R * .6, 0, 0, TAU); ctx.stroke()
    ctx.strokeStyle = ULT_COLOR.whip; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(z.x, z.y, R, R * .6, 0, 0, TAU); ctx.stroke()
    ctx.fillStyle = ULT_COLOR.whip
    for (let i = 0; i < RP.snareDots; i++) { const a = i * TAU / RP.snareDots + z.life * RP.snareSpin; ctx.beginPath(); ctx.arc(z.x + Math.cos(a) * R, z.y + Math.sin(a) * R * .6, 3, 0, TAU); ctx.fill() }
    ctx.restore()
  }
}
/** 비기 그림 (판 상태는 읽기만) — f.ult 묶음마다 꼴이 다르다. 폰 프레임: filter·shadowBlur·그라디언트 없이 그림 띠와 선만 */
function drawRaidFan(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, age: number, skill: boolean, angle: number) {
  // The existing damage reaches around the caster, so the dust fans out on both sides.
  const direction = Math.cos(angle) < 0 ? -1 : 1
  const reach = radius * direction
  drawFanGust(ctx, x, y - C.heroShotHeight, reach, -radius * .38, skill ? 4 : 2, age)
  drawFanGust(ctx, x, y, -reach, -radius * .17, skill ? 3 : 1, age)
}

function drawUlt(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, f: HaebiRun['fx'][number], age: number) {
  const kit = f.ult!, color = (f.awakened ?? f.tru) ? TRUE_COLOR[kit] : ULT_COLOR[kit], len = Math.hypot(f.x2 - f.x, f.y2 - f.y), lead = f.kind === 'skill'
  if (kit === 'axe') return true
  if (usesFan(spriteName(heroArt.base), kit)) {
    if (lead) drawRaidFan(ctx, f.x, f.y, 260, age, true, s.face < 0 ? Math.PI : 0)
    else drawFanGust(ctx, f.x - 28, f.y - 12, 56, -18, 2, age)
    return true
  }
  if (drawAwakeUlt(ctx, images, f, age, 0, (x, y, alpha) => {
    ctx.save(); ctx.globalAlpha *= alpha; sprite(ctx, images, heroSprite(s), x, y, heroH(s), 12, Math.cos(f.angle) < 0 ? -1 : 1); ctx.restore()
  })) return true
  if ((f.awakened ?? f.tru) && lead) trueFlare(ctx, kit === 'sling' ? f.x2 : f.x, kit === 'sling' ? f.y2 : f.y, age)
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (kit === 'bow') {
    // 파천일섬: 큰 화살 한 대가 화면 끝까지 — 지나간 자리에 빛줄기가 남아 옅어진다
    const head = len * Math.min(1, age * 3.2)
    ctx.save(); ctx.translate(f.x, f.y - C.heroShotHeight); ctx.rotate(f.angle); ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha *= .45 * (1 - age); ctx.lineWidth = f.r * .9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(head, 0); ctx.stroke()
    ctx.globalAlpha = Math.min(1, (1 - age) * 2); ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(head, 0); ctx.stroke()
    ctx.restore()
    stamp(ctx, images, 'raid/arrow.png', f.x + Math.cos(f.angle) * head, f.y - C.heroShotHeight + Math.sin(f.angle) * head, 150, f.angle)
  } else if (kit === 'spear') {
    const art = skillCelFile(awakenedLook(s) ? heroArt.awake : heroArt.base,kit)
    if (f.face !== undefined && art === HAESOL_SPEAR_ART && images.has(art) && !(f.awakened ?? f.tru)) {
      const h = heroH(s)
      drawSpearEarth(ctx,images,f,age,h*C.heroBodyRef/50,h,calmMotion)
      return
    }
    // 용오름 창: 창날 여덟이 몸 둘레를 돌며 솟구친다 (솟음마다 고리가 넓어진다)
    const rr = f.r * (.55 + .45 * age)
    ctx.save(); ctx.globalAlpha *= 1 - age; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(f.x, f.y, rr, rr * .6, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4 + f.angle * .4 + age * 2.6
      stamp(ctx, images, 'raid/javelin.png', f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr * .6 - 30 - age * 80, 74, -Math.PI / 2 + Math.cos(a) * .35)
    }
  } else if (kit === 'sword') {
    // A narrow front travels along the actual dash vector and leaves a fading cut.
    const dash=s.skillAction?.swordDash
    const reach=dash && f.face!==undefined ? Math.min(len,Math.hypot(s.x-f.x,s.y-f.y)+10) : len*Math.min(1,.08+age*7)
    const tail=Math.max(0,reach-len*.55)
    ctx.save();ctx.translate(f.x,f.y-C.heroShotHeight);ctx.rotate(f.angle)
    ctx.globalCompositeOperation='lighter'
    ctx.fillStyle='#9bcfff';ctx.globalAlpha*=1-age
    ctx.beginPath();ctx.moveTo(0,1);ctx.lineTo(reach,-1);ctx.lineTo(tail,5);ctx.closePath();ctx.fill()
    if(reach>4){
      ctx.translate(tail,0)
      stripAlong(ctx,images.get('raid/lightning-strip.png'),age,Math.max(1,reach-tail),f.r*.36)
    }
    ctx.restore()
  } else if (kit === 'dagger') {
    if (!f.r) {
      // 사라짐(첫 조각)·돌아옴: 그림자 연기 · 돌아오는 줄
      if (lead) effectStrip(ctx, images, 'death', f.x, f.y - 20, 46, age)
      else { ctx.globalAlpha *= .6; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x2, f.y2 - 30); ctx.lineTo(f.x, f.y - 30); ctx.stroke() }
      return
    }
    if(s.skillAction?.landingPath)return
    // 환영난무: 앞 자리에서 그 적까지 보랏빛 줄 · 앞 자리에 잔상 · 적 위에 엇갈린 베기 둘
    ctx.save(); ctx.globalAlpha *= .7 * (1 - age); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x2, f.y2 - 30); ctx.lineTo(f.x, f.y - 30); ctx.stroke()
    ctx.globalAlpha *= .5; sprite(ctx, images, heroSprite(s), f.x2, f.y2, heroH(s), 14, f.x2 < f.x ? 1 : -1); ctx.restore()
    for (const turn of [0, 1.7]) effectStrip(ctx, images, 'slash', f.x, f.y - 30, f.r * 1.3, age, f.angle * 2.1 + turn)
    stamp(ctx, images, 'raid/knife.png', f.x, f.y - 30, 40, f.angle * 2.1 + age * 6)
  } else if (kit === 'whip') {
    if (f.whipBeat !== undefined) {
      const beat = f.whipBeat, side = f.face ?? 1, sweep = beat % 2 ? -1 : 1
      const end = f.angle + sweep * (age * 1.45 + .25), reach = f.r * (1 - age * .10)
      ctx.save()
      ctx.translate(f.x, f.y - C.heroShotHeight)
      ctx.scale(side,1)
      ctx.globalAlpha *= (1-age) ** 1.35
      for (const edge of [true,false]) {
        ctx.strokeStyle = edge ? '#4a302f' : (beat === 5 ? '#ffdb8d' : '#dfac70')
        ctx.lineWidth = (edge ? 4.5 : 2.2) * (1-age*.5)
        ctx.beginPath(); ctx.moveTo(12,-4)
        for (let i=1;i<=16;i++) {
          const u=i/16, a=end - sweep*(1-u)*(beat===5?4.4:3.5)
          const r=16+(reach-16)*u
          ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r*.78-10*Math.sin(Math.PI*u))
        }
        ctx.stroke()
      }
      ctx.restore()
      return
    }
    if (lead) {
      // 휘몰이 모으기: 끌어모을 점 둘레에 땅 고리가 짙어진다 (줄은 끌려오는 적마다 따로 · 장수 손에서)
      ctx.globalAlpha *= (1 - age) * .8; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (1 - age * .35), f.r * (1 - age * .35) * RP.swirlSquash, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([])
      return
    }
    // 휘몰이 후려치기: 모인 점 둘레를 줄 둘이 크게 돌며 후려친다 (장수는 안 움직인다 · 환영난무와 다르다) + 땅 테
    for (let k = 0; k < RP.swirlRopes; k++) {
      const head = f.angle * Math.PI + k * Math.PI + age * TAU * RP.swirlTurns
      ctx.beginPath(); ctx.lineWidth = RP.root + 2; ctx.strokeStyle = RP.rim; ctx.globalAlpha = 1 - age * .7
      for (let j = 0; j < 2; j++) {
        ctx.strokeStyle = j ? ULT_COLOR.whip : RP.rim; ctx.lineWidth = RP.root + 2 - j * 2; ctx.beginPath(); ctx.moveTo(f.x, f.y - 10)
        for (let i = 1; i < RP.points; i++) { const u = i / (RP.points - 1), a = head - (1 - u) * RP.swirlLag; ctx.lineTo(f.x + Math.cos(a) * f.r * u, f.y - 10 - Math.sin(Math.PI * u) * RP.swirlArc + Math.sin(a) * f.r * u * RP.swirlSquash) }
        ctx.stroke()
      }
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = RP.spark; ctx.globalAlpha = (1 - age) * RP.swirlRing; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (.5 + .5 * age), f.r * (.5 + .5 * age) * RP.swirlSquash, 0, 0, TAU); ctx.stroke()
  } else if (kit === 'sling') {
    if (lead) {
      // 돌벼락 예고: 떨어질 둘레에 짙어지는 그림자 · 하늘에서 쏟아지는 돌 줄기 · 장수 머리 위로 크게 도는 팔매
      ctx.save(); ctx.globalAlpha *= .35 * (1 - age * .6); ctx.fillStyle = '#1a120a'; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * .62, 0, 0, Math.PI * 2); ctx.fill()
      ctx.globalAlpha = Math.min(1, (1 - age) * 2); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * .62, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
      if(f.face!==undefined){
        const k=age*f.total/slingFlight
        if(k<1){
          const scale=heroH(s)*C.heroBodyRef/188
          const x0=f.x2+f.face*88*scale,y0=f.y2-105*scale
          const endX=f.x+f.r*Math.sqrt(.5/(U.sling.waves*U.sling.stones))
          const x=x0+(endX-x0)*k,y=y0+(f.y-y0)*k-4*k*(1-k)*128
          stamp(ctx,images,ROCK,x,y,14+7*k,k*8)
        }
      }else{
        for(let i=0;i<9;i++){
          const k=(age*3+i*.37)%1,a=i*2.4,rr=f.r*Math.sqrt((i+.5)/9)
          stamp(ctx,images,ROCK,f.x+Math.cos(a)*rr,f.y+Math.sin(a)*rr*.62-(1-k)*300,18+(i%3)*5,k*6+i)
        }
      }
      return
    }
    // 떨어진 돌 하나: 흙먼지 터짐 · 땅에 박혔다 튀어 오르는 돌
    impact(ctx, images, f.x, f.y - 6, f.r * 1.1, age)
    stamp(ctx, images, ROCK, f.x, f.y - 10 - Math.sin(Math.min(1, age * 1.6) * Math.PI) * 18, 22 + (f.angle % 3) * 4, f.angle)
  } else {
    if (lead) {
      // 천벌: 장수 둘레로 굿판 방울 소리가 크게 퍼진다
      const img = images.get('raid/bell-ring.png'), r = 260 * (.3 + .7 * age)
      if (img) { ctx.globalAlpha *= 1 - age * .7; ctx.drawImage(img, f.x - r, f.y - r * .6, r * 2, r * 1.2) }
      return
    }
    // 신령 번개: 적마다 하늘에서 곧게 내리꽂힘 · 자리마다 조금씩 늦게 (그리기만 · 맞는 건 한꺼번에)
    const late = ((f.x * 13 + f.y * 7) % 100) / 100 * .3, k = (age - late) / (1 - late)
    if (k < 0) return
    ctx.save(); ctx.translate(f.x, f.y - 330); ctx.rotate(Math.PI / 2); ctx.globalCompositeOperation = 'lighter'
    stripAlong(ctx, images.get('raid/lightning-strip.png'), k, 320, 44); ctx.restore()
    impact(ctx, images, f.x, f.y - 8, 34, k)
  }
}
/**
 * 피해 숫자 알갱이 (11-17 형: 「퍽 하고 테일즈위버처럼」) — 화면 쪽 기억(판 상태는 읽기만): 새로 생긴 숫자 표식(f.n)을 한 번씩 알갱이로 옮겨
 * 판 시각으로 날린다(멈추면 같이 멈추고 시전 동안은 같이 느려진다). 크게 찍혔다 줄며 포물선으로 옆·위로 튀고 살짝 흔들린다 ·
 * 겹쳐도 읽히게 좌우를 번갈아 다른 폭으로 · 치명타는 더 빠르고 크고 금·주황 + 작은 터짐 · 개수 한도 drawNumbers (새것만).
 */
type Num = { big?: true; x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; text: string; crit: boolean; kill: boolean; spin: number; sum: number; pop: number }
const nums: Num[] = [], seenNum = new WeakSet<object>()
let numT = -1, numFlip = 0
function trackNumbers(s: HaebiRun, isBig?: (f: object) => boolean) {
  if (s.t < numT) nums.length = 0   // 새 판
  numT = s.t
  for (const f of s.fx) {
    if (f.n === undefined || f.mob === 'boss' || seenNum.has(f)) continue
    seenNum.add(f)
    const crit = !!f.crit, kill = f.kind === 'death', sp = crit ? C.numCritSpeed : 1
    // 같은 자리 · 방금 난 숫자에 더한다 (11-18 · 무리를 한꺼번에 치면 한 덩이) — 더해지면 다시 크게 튄다
    const near = nums.find(p => s.t - p.t < C.numMergeTime && p.kill === kill && Math.abs(p.x - f.x) < C.numMerge && Math.abs(p.y - (f.y - (kill ? 30 : 16))) < C.numMerge)
    if (near) { near.sum += f.n; near.text = String(Math.round(near.sum)); near.pop = s.t; if (crit && !near.crit) { near.crit = true; near.life = C.numCritLife } continue }
    numFlip = (numFlip + 1) % 6
    const heldBig = kill && !!isBig?.(f)   // 큰 마무리의 숫자는 얼어 있는 동안 그놈을 가리지 않게 숨겼다가 풀리는 순간 띄운다
    const side = (numFlip % 2 ? 1 : -1) * (.45 + (numFlip >> 1) * .3)
    nums.push({ x: f.x, y: f.y - (kill ? 30 : 16), vx: side * C.numSpread * sp, vy: -C.numRise * sp, g: C.numGravity * sp * sp, t: s.t, life: crit ? C.numCritLife : C.numLife, text: String(Math.round(f.n)), crit, kill, spin: side * C.numWobble, sum: f.n, pop: s.t, ...(heldBig ? { big: true as const } : {}) })
    if (nums.length > C.drawNumbers) nums.shift()
  }
  for (let i = nums.length - 1; i >= 0; i--) if (s.t - nums[i]!.t >= nums[i]!.life) nums.splice(i, 1)
}
const belowCaster = new WeakMap<NonNullable<HaebiRun['skillAction']>,boolean>()
function drawNumbers(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, viewTime = s.t, frozen = false, top = 0, bottom:number = C.height) {
  const hit = images.get('raid/hit.png')
  const swing=s.skillAction?.weightedSpear ? s.skillAction : undefined
  const bodyScale=swing ? heroH(s)*C.heroBodyRef/50 : 1
  if (swing && !belowCaster.has(swing)) belowCaster.set(swing,s.y-top<150*bodyScale && bottom-s.y>s.y-top)
  const below=!!swing && belowCaster.get(swing)===true
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'
  for (const p of nums) {
    if (frozen && p.big) continue
    const age = viewTime - p.t, k = age / p.life; if (k < 0 || k >= 1) continue
    const x = p.x + p.vx * age, y = p.y + p.vy * age + p.g * age * age / 2
    const popT = FEEL.numberPopTime, pa = viewTime - p.pop, peak = p.crit ? FEEL.numberCriticalPop : FEEL.numberPop, scale = pa < popT ? peak - (peak - 1) * pa / popT : 1
    const size = p.crit ? C.numCritSize : p.kill ? C.numKill : C.numSize
    const lift = swing ? fitSpearNumberLift(spearNumberLift(x-s.x,y-s.y,bodyScale,swing.elapsed),y,size*scale,top,bottom,below) : 0
    ctx.save(); ctx.translate(x, y-lift); ctx.rotate(p.spin * Math.sin(age * 34) * (1 - k)); ctx.scale(scale, scale)
    ctx.globalAlpha = k < .72 ? 1 : (1 - k) / .28
    // 치명타: 숫자 뒤 작은 터짐 (빛으로 더함)
    if (p.crit && hit && age < .2) { ctx.globalCompositeOperation = 'lighter'; const r = C.numCritBurst * (.55 + age * 3); ctx.globalAlpha = 1 - age / .2; ctx.drawImage(hit, -r / 2, -r / 2, r, r); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 }
    if (!digits(ctx, images, p.text, 0, 0, size, p.crit)) {
      ctx.font = '900 ' + size + "px 'Barlow Condensed', system-ui, sans-serif"
      ctx.lineWidth = 5; ctx.strokeStyle = p.crit ? '#5a1408' : '#2a1d12'; ctx.strokeText(p.text, 0, 0)
      ctx.fillStyle = p.crit ? '#ffb43a' : '#fff6e2'; ctx.fillText(p.text, 0, 0)
    }
    ctx.restore()
  }
}
/**
 * 장수 오라 (11-18 형: 「투지 오라랑 각성 오라 이펙트도 필요」) — 영웅의 투지 = 하늘빛 가닥 · 각성 = 금빛 불기둥. 입자는 fx-aura.ts 가 낱낱이 그린다.
 * 켜진 순간(한 번 터지는 고리)은 화면 쪽 기억으로 잡는다 (판 상태는 읽기만): 투지는 켠 그때 · 각성은 시전(컷인)이 끝나 둘레를 치는 그때.
 * 각성 가닥에는 무기 묶음 빛(TRUE_COLOR · ULT_COLOR)이 섞여 장수마다 결이 다르다.
 */
const auraArt: AuraArt = {}, auraAt: AuraAt & { tints: string[] } = { x: 0, y: 0, t: 0, height: 0, tints: [], density: 1, gain: 1, art: auraArt }
const auraMem = { t: -1, form: 'normal' as HaebiRun['form'], casting: false, burst: -9 }
function heroAura(s: HaebiRun, images: Map<string, HTMLImageElement>): AuraKind | null {
  if (s.t < auraMem.t) { auraMem.form = 'normal'; auraMem.casting = false; auraMem.burst = -9 }   // 새 판
  const casting = s.cast?.kind === 'wake', form = s.form === 'grit' ? 'grit' : awakenedLook(s) ? 'awake' : 'normal'
  if (form === 'grit' ? auraMem.form !== 'grit' : form === 'awake' && !casting && (auraMem.casting || auraMem.form !== 'awake')) auraMem.burst = s.t
  auraMem.t = s.t; auraMem.form = form; auraMem.casting = casting
  if (form === 'normal') return null
  auraAt.x = s.x; auraAt.y = s.y; auraAt.t = s.t; auraAt.height = C.heroPx
  auraArt.flame = images.get(AURA_ART.flame); auraArt.ember = images.get(AURA_ART.ember); auraArt.ring = images.get(AURA_ART.ring)
  auraAt.tints[0] = TRUE_COLOR[s.kit]; auraAt.tints[1] = ULT_COLOR[s.kit]
  // 붐비는 장면(늑대 떼)에서는 입자를 덜 · 각성 시전 동안은 낮게 시작해 차오른다
  auraAt.density = s.enemies.length > K.aura.crowd ? K.aura.crowdDensity : 1
  auraAt.gain = casting && s.cast ? K.aura.castFrom + (1 - K.aura.castFrom) * (1 - Math.max(0, s.cast.t) / s.cast.total) : 1
  return form
}
// ── 누구 것인가 (11-18 형 플립: 「적 공격 이펙트랑 내 공격 이펙트가 헷갈림」) ── 붉은 것 = 적이 나를 때릴 자리 · 금빛·하늘빛 = 내 것 (빛·굵기는 HAEBI_FX)
const TAU = Math.PI * 2, GOLDEN_TURN = Math.PI * (3 - Math.sqrt(5))
/** 적이 나를 때릴 자리 하나 — k 0(막 뜸) → 1(떨어짐) · left 남은 초 · on 내가 그 안에 서 있나. 판마다 다시 쓰는 그릇 */
type Zone = { x: number; y: number; r: number; k: number; left: number; on: boolean }
const zones: Zone[] = [], flames: Missile[] = []
let zoneN = 0
function zone(s: HaebiRun, x: number, y: number, r: number, k: number, left: number) {
  const z = zones[zoneN] ??= { x: 0, y: 0, r: 0, k: 0, left: 0, on: false }; zoneN++
  z.x = x; z.y = y; z.r = r; z.k = Math.max(0, Math.min(1, k)); z.left = left; z.on = Math.hypot(s.x - x, s.y - y) < r
  return z.on
}
/** 적이 나를 때릴 자리를 모은다 (두목·정예·곰 내려찍기 · 돌·불 던지기 · 일제 사격) — 돌려주는 값: 내가 그런 자리나 불바닥 안에 서 있나 */
function collectThreats(s: HaebiRun) {
  let on = false; zoneN = 0; flames.length = 0
  for (const e of s.enemies) {
    if (e.giant) continue
    if (e.champion) {
      if (e.hp > 0 && e.champion.mode === 'tell' && e.wind > 0 && e.pattern === 'slam') on = zone(s, e.aimX, e.aimY, e.champion.radius, 1 - e.wind / B.slamWind, e.wind) || on
      else on = championLaneContains(e, s.x, s.y) || on
    } else if (e.wind > 0) on = zone(s, e.aimX, e.aimY, slamRadius(e.kind), 1 - e.wind / slamWindup(e.kind), e.wind) || on
  }
  for (const b of s.shots) {
    if (b.kind === 'stone') on = zone(s, b.x, b.y, b.radius, 1 - b.life / M.lobDelay, b.life) || on
    else if (b.kind === 'barrage') on = zone(s, b.x, b.y, C.barrageRadius, 1 - b.life / C.barrageDelay, b.life) || on
    else if (b.kind === 'flame') { flames.push(b); on = Math.hypot(s.x - b.x, s.y - b.y) < b.radius || on }
  }
  // 86-BOSS 즉사기 — 같은 예고 원으로 (안에 서 있으면 경고가 같이 뜬다)
  const d = s.doom; if (d) on = zone(s, d.x, d.y, d.r, (s.t - d.from) / (d.at - d.from), d.at - s.t) || on
  return on
}
/**
 * 겹친 원들의 겉 테만 길에 싣는다 — 원마다 둘레를 RIM_SLOTS 토막으로 나눠 다른 원 안에 든 토막은 빼고 남은 호만 긋는다.
 * 불바닥이 줄지어 겹칠 때(방화꾼이 달리며 떨어뜨린 줄) 테가 고리처럼 얽히지 않고 한 덩이의 둘레가 된다. 꼭 같은 자리의 원 둘은 하나만 남긴다.
 */
const RIM_SLOTS = 48, rimIn = new Uint8Array(RIM_SLOTS)
function unionRim(ctx: CanvasRenderingContext2D, list: readonly Missile[]) {
  const n = list.length, step = TAU / RIM_SLOTS
  for (let i = 0; i < n; i++) {
    const c = list[i]!, r = c.radius
    let whole = false, any = false
    rimIn.fill(0)
    for (let j = 0; j < n && !whole; j++) {
      if (j === i) continue
      const o = list[j]!, d = Math.hypot(o.x - c.x, o.y - c.y)
      if (d >= r + o.radius || d + o.radius <= r && d + r > o.radius) continue   // 안 닿음 · 저쪽이 이 안에 들어 있음
      if (d + r <= o.radius) { whole = d + r < o.radius || j < i; continue }     // 이 원이 통째로 저쪽 안
      const mid = Math.atan2(o.y - c.y, o.x - c.x), half = Math.acos((d * d + r * r - o.radius * o.radius) / (2 * d * r))
      for (let k = Math.ceil((mid - half) / step - .5), end = Math.floor((mid + half) / step - .5); k <= end; k++) rimIn[(k % RIM_SLOTS + RIM_SLOTS) % RIM_SLOTS] = 1
      any = true
    }
    if (whole) continue
    if (!any) { ctx.moveTo(c.x + r, c.y); ctx.arc(c.x, c.y, r, 0, TAU); continue }
    for (let k = 0; k < RIM_SLOTS; k++) {
      if (rimIn[k]) continue
      let end = k; while (end < RIM_SLOTS && !rimIn[end]) end++
      ctx.moveTo(c.x + Math.cos(k * step) * r, c.y + Math.sin(k * step) * r); ctx.arc(c.x, c.y, r, k * step, end * step); k = end
    }
  }
}
/**
 * 적이 나를 때릴 자리 — 12-01 「차오르는 원」 (tell-fill.ts · 형 「의미 없이 땅에 불이 붙는 기분」): 맞는 범위 그대로의 2px 붉은 테 ·
 * 가운데에서 진행도만큼 커지는 채움(옅게 → 짙게 · 다 차는 순간이 떨어지는 순간) · 마지막 0.15초 테가 희게 두 번 깜빡. 용암 테 그림·빗금·맥박은 없다.
 * 타는 불바닥은 그대로: 불 그림 둘레에 붉은 바닥과 겉 테 (지금 타는 중).
 */
function drawThreats(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun) {
  const F = K.foe, a = ctx.globalAlpha, beat = 1 - F.pulseDepth * (.5 + .5 * Math.sin(s.t * F.pulse))
  if (!zoneN && !flames.length) return
  if (flames.length) {
    // 타는 불바닥: 붉은 바닥(겹쳐도 한 번만 칠해진다) 위에 불 그림 · 겉 테
    ctx.beginPath()
    for (const b of flames) { ctx.moveTo(b.x + b.radius, b.y); ctx.arc(b.x, b.y, b.radius, 0, TAU) }
    ctx.fillStyle = F.fill; ctx.globalAlpha = a * F.flameFill * beat; ctx.fill(); ctx.globalAlpha = a
    const fire = images.get('raid/fire-strip.png')
    if (fire) for (const b of flames) { const r = b.radius * 1.1; ctx.drawImage(fire, impactFrame((s.t * 1.7 + b.x * .01) % 1) * 256, 0, 256, 256, b.x - r, b.y - 10 - r, r * 2, r * 2) }
    ctx.beginPath(); unionRim(ctx, flames)
    ctx.strokeStyle = F.rimDark; ctx.lineWidth = F.rimDarkWidth; ctx.stroke()
    ctx.strokeStyle = F.rim; ctx.lineWidth = F.rimWidth; ctx.stroke()
  }
  drawTellCircles(ctx, zones, zoneN)
  if (s.doom) drawDoom(ctx, s, s.doom)
  ctx.globalAlpha = a
}
/** 86-BOSS 즉사기 — 붉은 바닥이 가장자리까지 차오르면 터진다 · 테 맥박이 점점 빨라지고 마지막엔 흰 테 (몬헌·던파 즉사 예고) */
function drawDoom(ctx: CanvasRenderingContext2D, s: HaebiRun, d: NonNullable<HaebiRun['doom']>) {
  const V = HAEBI_DOOM_VIEW, a = ctx.globalAlpha, k = Math.max(0, Math.min(1, (s.t - d.from) / (d.at - d.from))), left = d.at - s.t
  const beat = .55 + .45 * Math.sin((s.t - d.from) * (V.pulse + V.pulseUp * k) * Math.PI)
  ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fillStyle = V.color; ctx.globalAlpha = a * V.base; ctx.fill()
  ctx.beginPath(); ctx.arc(d.x, d.y, d.r * k, 0, TAU); ctx.globalAlpha = a * V.fillMax * (.6 + .4 * k); ctx.fill()
  ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU)
  ctx.strokeStyle = V.dark; ctx.lineWidth = V.rimDarkWidth; ctx.globalAlpha = a * .8; ctx.stroke()
  ctx.strokeStyle = left < V.flash ? V.flashColor : V.color; ctx.lineWidth = V.rimWidth; ctx.globalAlpha = a * (left < V.flash ? 1 : beat); ctx.stroke()
  ctx.globalAlpha = a
}
/** 내 기술이 떨어질 자리 (화살비) — 가는 금빛 테와 안으로 모이는 빛 알뿐: 피할 필요가 없으니 적의 표식보다 덜 눈에 띄게 · 붉은빛은 쓰지 않는다. 길 둘로 모아 칠한다 */
function drawOwnZones(ctx: CanvasRenderingContext2D, s: HaebiRun) {
  const O = K.own, r = C.rainRadius * areaScale(s), a = ctx.globalAlpha
  let n = 0
  ctx.beginPath()
  for (const b of s.shots) if (b.kind === 'rain') { ctx.moveTo(b.x + r, b.y); ctx.arc(b.x, b.y, r, 0, TAU); n++ }
  if (!n) return
  ctx.strokeStyle = O.rim; ctx.lineWidth = O.rimWidth; ctx.globalAlpha = a * O.rimAlpha; ctx.stroke()
  ctx.beginPath()
  for (const b of s.shots) if (b.kind === 'rain') {
    const k = Math.max(0, Math.min(1, b.life / C.rainDelay))
    for (let j = 0; j < O.motes; j++) { const ang = j * GOLDEN_TURN + b.x * .05 + b.y * .03, d = r * k * (.55 + .45 * (j * .618 % 1)); ctx.rect(b.x + Math.cos(ang) * d - O.moteSize / 2, b.y + Math.sin(ang) * d - O.moteSize / 2, O.moteSize, O.moteSize) }
  }
  ctx.fillStyle = O.mote; ctx.globalAlpha = a * O.moteAlpha; ctx.fill(); ctx.globalAlpha = a
}
/** 꼬리를 다는 내 투사체 (곧게 나는 것) */
const OWN_TRAIL = new Set<Missile['kind']>(['arrow', 'tower', 'javelin', 'knife', 'shard', 'gale', 'ember', 'soul', 'wave'])
/** 날아가는 것의 꼬리 — 적의 화살·창은 검붉은 받침에 붉은 줄 · 내 것은 무기 묶음 빛 한 줄. 길 하나씩에 모아 한 번에 긋는다 (투사체가 몇이든 칠하기는 셋) */
function drawTrails(ctx: CanvasRenderingContext2D, s: HaebiRun) {
  const T = K.trail, a = ctx.globalAlpha
  let n = 0
  ctx.lineCap = 'round'; ctx.beginPath()
  for (const b of s.shots) if (b.kind === 'enemy' || b.kind === 'hurl') {
    const v = Math.hypot(b.vx, b.vy) || 1, y = b.y - C.enemyShotHeight
    ctx.moveTo(b.x, y); ctx.lineTo(b.x - b.vx / v * T.foeLen, y - b.vy / v * T.foeLen); n++
  }
  if (n) { ctx.strokeStyle = K.foe.rimDark; ctx.lineWidth = T.foeWidth + 3; ctx.stroke(); ctx.strokeStyle = K.foe.rim; ctx.lineWidth = T.foeWidth; ctx.stroke() }
  n = 0; ctx.beginPath()
  for (const b of s.shots) if (OWN_TRAIL.has(b.kind)) {
    const v = Math.hypot(b.vx, b.vy) || 1, y = b.y - C.heroShotHeight
    ctx.moveTo(b.x, y); ctx.lineTo(b.x - b.vx / v * T.ownLen, y - b.vy / v * T.ownLen); n++
  }
  if (n) { ctx.strokeStyle = ULT_COLOR[s.kit]; ctx.lineWidth = T.ownWidth; ctx.globalAlpha = a * T.ownAlpha; ctx.stroke(); ctx.globalAlpha = a }
  ctx.lineCap = 'butt'
}
/**
 * 터짐(blast)이 누구 것인가 — 화면 쪽 기억 (판 상태는 읽기만): 적이 떨어뜨릴 자리(돌·불·일제 사격)를 판마다 적어 두었다가,
 * 바로 그 자리에서 난 터짐을 적의 것으로 본다. 1 = 적의 돌·화살(흙먼지) · 2 = 적의 불 · 0 = 내 것
 */
const foeSpots: { x: number; y: number; fire: boolean }[] = [], blastOf = new WeakMap<object, 0 | 1 | 2>()
let spotN = 0, spotT = -1
function trackFoeBlasts(s: HaebiRun) {
  if (s.t < spotT) spotN = 0   // 새 판
  spotT = s.t
  for (const f of s.fx) if (f.kind === 'blast' && !blastOf.has(f)) {
    let who: 0 | 1 | 2 = 0
    for (let i = 0; i < spotN; i++) { const p = foeSpots[i]!; if (p.x === f.x && p.y === f.y) { who = p.fire ? 2 : 1; break } }
    blastOf.set(f, who)
  }
  spotN = 0
  for (const b of s.shots) if (b.kind === 'stone' || b.kind === 'barrage') { const p = foeSpots[spotN] ??= { x: 0, y: 0, fire: false }; spotN++; p.x = b.x; p.y = b.y; p.fire = b.kind === 'stone' && !!b.gen }
}
/** 따뜻한 빛인가 (붉은 쪽이 푸른 쪽보다 셈) — 내 터짐 가운데 불빛(부적·뇌화)과 찬 빛(화살비·혼불)을 가른다 */
const warmth = new Map<string, boolean>()
function warm(color: string) {
  let w = warmth.get(color)
  if (w === undefined) { w = parseInt(color.slice(1, 3), 16) > parseInt(color.slice(5, 7), 16); warmth.set(color, w) }
  return w
}
/* 11-19 형: 「투지 연출에서 물방울 보호막 캔버스로 만들던 거 필요 없을 듯」 → 몸 둘레 보호막(drawWard)을 지움 · 막는 힘(s.ward)은 그대로 · 체력 막대의 하늘빛 줄(#hp-ward)이 남은 양을 보인다 */
/** 비기·각성 시전: 기운이 장수에게 모여드는 고리 (남은 시간만큼 오므라든다) · 진 비기·각성은 금빛 겹고리 */
function drawCast(ctx: CanvasRenderingContext2D, s: HaebiRun) {
  const c = s.cast; if (!c) return
  const k = Math.max(0, c.t / c.total), gold = (c.awakened ?? c.tru) || c.kind === 'wake', op = ctx.globalCompositeOperation, a = ctx.globalAlpha
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = gold ? '#ffd66a' : ULT_COLOR[s.kit]
  for (const [m, w] of (gold ? [[1, 4], [1.5, 2]] : [[1, 3]]) as [number, number][]) {
    const r = (24 + 150 * k) * m; ctx.lineWidth = w; ctx.globalAlpha = a * (1 - k * .7) * .9
    ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * .4, 0, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.globalCompositeOperation = op; ctx.globalAlpha = a
}
/** 비기가 터지는 순간 판이 떤다 — 가장 새 비기 머리 조각의 나이로 (진 비기는 더 크게) · 그리기만 */
function shakeOf(s: HaebiRun) {
  let best: HaebiRun['fx'][number] | null = null
  for (const f of s.fx) if (f.kind === 'skill' && f.ult && (!best || f.life / f.total > best.life / best.total)) best = f
  if (!best) return 0
  const k = 1 - (best.total - best.life) / .3
  return k > 0 ? ((best.awakened ?? best.tru) ? 7 : 3.5) * k : 0
}
export function drawPortrait(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, menuTime = 0) {
  const { width: w, height: h } = ctx.canvas; ctx.clearRect(0, 0, w, h)
  const bg = ctx.createRadialGradient(w / 2, h * .46, 20, w / 2, h / 2, h * .65)
  bg.addColorStop(0, awakenedLook(s) ? '#6c5932' : '#394e46'); bg.addColorStop(1, '#111c20'); ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#d9bc6955'; ctx.lineWidth = 1
  for (const r of [90, 120, 145]) { ctx.beginPath(); ctx.arc(w / 2, h * .55, r, 0, Math.PI * 2); ctx.stroke() }
  sprite(ctx, images, heroSprite(s), w / 2, h - 24, h - 28, heroFrame(s, true, menuTime), 1, s.hurt > 0)
  if (s.hurt > 0) { ctx.fillStyle = '#f5654933'; ctx.fillRect(0, 0, w, h) }
}
/** 판 바탕 — 큰 그림을 판 크기로 줄이고 어둡게 덮은 것을 한 번만 구워 둔다 (판마다 큰 그림을 줄여 그리던 것 · 폰 프레임 11-17) */
let backdrop: { img: HTMLImageElement; canvas: HTMLCanvasElement } | null = null
function fieldBackdrop(bg: HTMLImageElement, W: number, H: number) {
  if (backdrop?.img === bg) return backdrop.canvas
  if (typeof document === 'undefined') return null   // 헤드리스 시험(node) — 그때그때 그린다
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H
  const c = canvas.getContext('2d')!, sw = bg.height * W / H
  c.fillStyle = '#273c35'; c.fillRect(0, 0, W, H)
  c.drawImage(bg, (bg.width - sw) / 2, 0, sw, bg.height, 0, 0, W, H)
  c.fillStyle = '#11281b25'; c.fillRect(0, 0, W, H)
  backdrop = { img: bg, canvas }; return canvas
}
// ── 56-C 목책 (그리기만 · 판의 palisade 를 읽기만 한다) ──
const PALISADE_ART = { wall: 'raid/palisade-wall.png', broken: 'raid/palisade-broken.png', gate: 'raid/palisade-gate.png', open: 'raid/palisade-gate-open.png', smashed: 'raid/palisade-gate-broken.png' } as const
/** 목책 발밑 그늘 — 땅 차례에 길 하나로 (열린 문은 기둥뿐이라 빼고) */
function drawPalisadeShadow(ctx: CanvasRenderingContext2D, s: HaebiRun) {
  const V = WL.view
  ctx.beginPath()
  // 83-BREACH 는 줄이 여럿 (next 로 잇는다) · 옛 판은 한 줄
  for (let P: Palisade | undefined = s.palisade; P; P = P.next) for (const p of P.pieces) if (p.kind !== 'o') { const cx = (p.x0 + p.x1) / 2, rx = (p.x1 - p.x0) * V.shadowWidth; ctx.moveTo(cx + rx, P.y + V.foot); ctx.ellipse(cx, P.y + V.foot, rx, V.shadowHeight, 0, 0, TAU) }
  const a = ctx.globalAlpha; ctx.fillStyle = '#0b0806'; ctx.globalAlpha = a * V.shadowAlpha; ctx.fill(); ctx.globalAlpha = a
}
/** 부서진 마디에서 나무 조각이 튀고 흙먼지가 인다 (부서진 때부터 debrisLife 초 · 마디 자리로 정한 각 · 난수 없음) */
function drawPalisadeDebris(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, cx: number, y: number, width: number, age: number) {
  const V = WL.view, t = age * V.debrisLife, dust = V.debrisSize * V.dustGrow * (1 + age)
  ctx.save(); ctx.globalAlpha *= 1 - age
  for (let j = -1; j <= 1; j++) drawFx(ctx, images, 'fx_dust_puff', cx + j * width * V.dustSpread, y - V.debrisFrom / 3 - t * V.dustRise, dust, dust)
  ctx.fillStyle = '#7a5434'
  for (let j = 0; j < V.debris; j++) {
    // 위쪽 반원으로 고르게 (마디 자리로 조금씩 어긋나게) · 빠르기와 크기는 조각마다 조금씩 다르게
    const ang = -Math.PI * (j + .5) / V.debris + Math.sin(j * 2.4 + cx) * .25, v = V.debrisSpeed * (.55 + .45 * ((j * .618) % 1))
    const x = cx + Math.cos(ang) * v * t, py = y - V.debrisFrom + Math.sin(ang) * v * t * (V.debrisLift / V.debrisSpeed) + V.debrisGravity * t * t / 2, size = V.debrisSize * (.35 + .25 * (j % 3))
    ctx.save(); ctx.translate(x, py); ctx.rotate(t * V.debrisSpin + j); ctx.fillRect(-size / 2, -size / 6, size, size / 3); ctx.restore()
  }
  ctx.restore()
}
/** 부서질 때 판이 떤다 — 가장 최근에 부서진 마디의 나이로 (큰 문은 두 배) */
function palisadeQuake(s: HaebiRun) {
  let q = 0
  for (let P: Palisade | undefined = s.palisade; P; P = P.next) for (const p of P.pieces) if (p.brokenAt !== undefined) { const k = 1 - (s.t - p.brokenAt) / WL.view.breakShakeLife; if (k > 0) q = Math.max(q, WL.view.breakShake * k * (p.kind === 'g' ? WL.view.gateShake : 1)) }
  return q
}
/**
 * 목책 마디들 — 몸들과 같은 위→아래 차례의 한 자리(발 y)에서 그린다: 뒤의 몸은 가리고 앞의 몸은 위에 선다.
 * 성한 말뚝 · 부서진 말뚝 · 큰 문(닫힘 · 부서지면 쪼개진 문짝) · 열린 문(기둥과 가로대). 맞으면 번쩍이며 흔들리고(판의 flash) · 깎인 체력 막대 ·
 * 장수가 마디 바로 뒤에 서면 그 마디를 옅게 (가려 안 보이지 않게).
 */
function drawPalisade(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, time: number, P: Palisade = s.palisade!) {
  const V = WL.view
  // 83-BREACH 줄 위 궁수 — 말뚝 뒤에 (마디보다 먼저)
  if (s.breach) drawLineArchers(ctx, images, s, P)
  for (let i = 0; i < P.pieces.length; i++) {
    const p = P.pieces[i]!, width = p.x1 - p.x0, cx = (p.x0 + p.x1) / 2, stake = p.kind === 'w' || p.kind === 'k'
    const img = images.get(PALISADE_ART[stake ? p.hp > 0 ? 'wall' : 'broken' : p.kind === 'o' ? 'open' : p.hp > 0 ? 'gate' : 'smashed'])
    if (!img) continue
    const dw = stake ? width * (p.hp > 0 ? V.wallDraw : V.brokenDraw) : width + V.gateOverhang * 2, dh = img.height * dw / img.width
    const k = p.flash > 0 ? p.flash / WL.flash : 0, top = P.y + V.foot - dh, left = cx - dw / 2 + (k ? Math.sin(time * V.shakeHz + i * 1.7) * V.shake * k : 0)
    const a = ctx.globalAlpha, fade = s.y < P.y && s.y > top && Math.abs(s.x - cx) < dw / 2 + V.behindPad ? V.behindAlpha : 1
    ctx.globalAlpha = a * fade; ctx.drawImage(img, left, top, dw, dh)
    // 83-BREACH 약한 마디: 금 간 자국 (코드로 · 그림 없이)
    if (p.kind === 'k' && p.hp > 0) { ctx.strokeStyle = WL.view.crackColor; ctx.lineWidth = WL.view.crackWidth; ctx.beginPath(); for (const [x0, y0, x1, y1] of WL.view.cracks) { ctx.moveTo(left + dw * x0, top + dh * y0); ctx.lineTo(left + dw * x1, top + dh * y1) } ctx.stroke() }
    // 맞은 번쩍: 같은 그림을 빛으로 한 번 더 (적이 맞을 때와 같은 결 · filter 없이)
    if (k) { const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * fade * C.flashAdd * k; ctx.drawImage(img, left, top, dw, dh); ctx.globalCompositeOperation = op }
    ctx.globalAlpha = a
    if (p.brokenAt !== undefined && s.t - p.brokenAt < V.debrisLife) drawPalisadeDebris(ctx, images, cx, P.y, width, (s.t - p.brokenAt) / V.debrisLife)
    // 깎인 체력 — 눈에 띄게(barFrom 아래로) 깎였을 때만 · 큰 문은 그 뒤로 늘 · 말뚝은 맞은 뒤 잠깐 (스친 공격의 작은 흠으로 막대가 줄줄이 뜨지 않게)
    if (p.hp > 0 && p.hp < p.max * V.barFrom && (p.kind === 'g' || p.hitAt !== undefined && s.t - p.hitAt < V.barShow)) {
      const bw = width * V.barWidth, by = top - V.barLift
      ctx.fillStyle = '#111c'; ctx.fillRect(cx - bw / 2, by, bw, V.barHeight)
      ctx.fillStyle = '#ef9873'; ctx.fillRect(cx - bw / 2, by, bw * p.hp / p.max, V.barHeight)
    }
  }
}
/** 그리는 차례 (위에서 아래로) — 판마다 다시 쓰는 배열 · Palisade = 목책 줄 하나 (56-C · 83-BREACH 는 줄마다) */
const order: (HaebiRun['enemies'][number] | WideProp | Structure | Palisade | null)[] = []
/** 이무기 그리기에 넘기는 보는 틀 — 프레임마다 새 물건을 만들지 않게 하나를 돌려 쓴다 */
const BOARD_VIEW: { left: number; top: number; right: number; bottom: number } = { left: 0, top: 0, right: C.width, bottom: C.height }
const IMUGI_VIEW: { bounds: { left: number; top: number; right: number; bottom: number }; density: number } = { bounds: BOARD_VIEW, density: 1 }
const imugiViewOf = (bounds: typeof BOARD_VIEW, density: number) => { IMUGI_VIEW.bounds = bounds; IMUGI_VIEW.density = density; return IMUGI_VIEW }
/** 59-WIDE 지금 화면 틀 — 틀마다 다시 쓰는 그릇 */
const WIDE_VIEW = { left: 0, top: 0, right: 0, bottom: 0 }
/**
 * cam: 확대 카메라 (raid/camera.ts · 11-19 돋보기 단추) — 화면 가운데의 판 좌표와 배율. 판 위의 것(땅·몸·효과·피해 숫자·오라)은 판과 함께 커지고,
 * 화면에 붙은 것(맞을 때 붉은 테 · 두목 막대)은 그대로 · 없으면 1배
 */
export function drawField(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, destination: { x: number; y: number } | null, cam?: { zoom: number; x: number; y: number }, feel?: RaidFeel, ending?: RaidEnding, criticalLow = false) {
  const W = C.width, H = C.height
  viewImages = images
  fieldTransform(ctx)   // 그림마다 옮겼다 되돌리는 셈의 작은 오차가 판마다 쌓이지 않게 (sprite·stamp 는 save/restore 없이 · 11-17)
  if (!s.wide) { ctx.fillStyle = '#273c35'; ctx.fillRect(0, 0, W, H) }   // 59-WIDE 는 바닥이 화면을 다 덮는다 (한 번 덜 칠한다)
  const endShake = ending?.active ? END.shake * Math.max(0, 1 - ending.elapsed / END.shakeLife) : 0
  const quake = Math.max(endShake, Math.min(FEEL.shakeMax, Math.max(shakeOf(s), feel?.shake ?? 0, s.palisade ? palisadeQuake(s) : 0))), time = ending?.active ? ending.elapsed : feel?.time ?? s.t
  // 12-01 보스 타격감 (boss-feel.ts · 그리기 시계) — 이미 있는 흔들림과 견주어 큰 쪽 하나만 (두 번 울리지 않게)
  beginBossFeel(s, feel?.time ?? s.t, criticalLow, cam ? fieldView(cam) : undefined)
  const bossQ = bossShake(), bossWins = bossQ.amp > quake
  const qx = bossWins ? Math.round(bossQ.x) : quake ? Math.round(Math.sin(time * FEEL.shakeXHz) * quake) : 0, qy = bossWins ? Math.round(bossQ.y) : quake ? Math.round(Math.cos(time * FEEL.shakeYHz) * quake * FEEL.shakeYShare) : 0
  const z = cam?.zoom ?? 1, density = z * Math.max((ctx.canvas?.width ?? W) / W, (ctx.canvas?.height ?? H) / H)
  // 카메라가 1배·판 가운데가 아니면 그 변환으로 그린다 — 확대 중 · 59-WIDE 넓은 맵은 1배에서도 장수를 따라간다 (한 장짜리 판의 1배는 예전 그대로 변환 없음)
  const camOn = !!cam && (z !== 1 || cam.x !== W / 2 || cam.y !== H / 2), bz0 = camOn ? z : 1
  // 넓은 맵은 옮김을 캔버스 화소에 맞춘다 (따라가는 동안 바닥·몸이 반 화소씩 번지지 않게)
  const px = (ctx.canvas?.width ?? W) / W, py = (ctx.canvas?.height ?? H) / H
  const ox = camOn ? s.wide ? Math.round((W / 2 - cam!.x * z) * px) / px : W / 2 - cam!.x * z : 0, oy = camOn ? s.wide ? Math.round((H / 2 - cam!.y * z) * py) / py : H / 2 - cam!.y * z : 0
  const bx0 = ox + qx, by0 = oy + qy
  // 큰 마무리(얼었다가 펑): 얼어 있는 동안 카메라가 맞은 놈 쪽으로 당겨 들어가고 풀리면 튕겨 돌아온다 (캔버스 변환 · 그놈이 화면 가장자리면 당김이 화면 안에 갇힌다)
  const finishFrames = criticalFinishFrames(s, s.fx, time, s.state === 'playing' && !ending?.active, criticalLow, FEEL.criticalFinish, feel?.isBig)
  const focus = criticalFinishFocus(finishFrames, FEEL.criticalFinish)
  let bz = bz0, bx = bx0, by = by0
  if (focus) {
    const sx = focus.x * bz0 + bx0, sy = focus.y * bz0 + by0
    bz = bz0 * focus.k; bx = sx - (sx - bx0) * focus.k; by = sy - (sy - by0) * focus.k
    if (!s.wide) { bx = Math.min(0, Math.max(W - W * bz, bx)); by = Math.min(0, Math.max(H - H * bz, by)) }
  }
  let heroRedraw: (() => void) | null = null, heroSilhouette: (() => void) | null = null
  if (camOn || quake || bossWins || focus) fieldTransform(ctx, bz, bx, by)
  const bg = images.get('raid/' + ST[s.stage].bg) ?? images.get('raid/forest.webp')
  // 59-WIDE: 지금 화면(판 좌표)에 걸친 것만 그린다 · 한 장짜리 판은 거르지 않는다(null)
  const view = s.wide ? WIDE_VIEW : null
  if (view) {
    // 흔들림까지 넣은 실제 화면 틀 (바닥을 이만큼 칠하고 · 이 밖은 거른다)
    view.left = -bx / bz; view.top = -by / bz; view.right = (W - bx) / bz; view.bottom = (H - by) / bz
    drawWideGround(ctx, images, s, bg, view); drawWideFog(ctx, s, view, time, criticalLow); if (s.breach) drawBreachGround(ctx, images, s, view)
  } else {
    const baked = bg && fieldBackdrop(bg, W, H)
    if (baked) ctx.drawImage(baked, 0, 0)
    else { if (bg) { const sw = bg.height * W / H; ctx.drawImage(bg, (bg.width - sw) / 2, 0, sw, bg.height, 0, 0, W, H) } ctx.fillStyle = '#11281b25'; ctx.fillRect(0, 0, W, H) }
  }
  // 진위 여울의 물길은 고정 배경의 오른쪽 물가에 놓인다. 배가 닿으면 이무기가 나온다.
  if (s.jinwiTale) {
    ctx.fillStyle = '#11294355'
    ctx.fillRect(0, 0, W, H)
  }
  if (s.jinwiTale && s.t < bossTime(s)) {
    const crossed = s.t / bossTime(s)
    stamp(ctx, images, 'icon/sol-boat.png', W * (.95 - .22 * crossed), H * (.265 - .12 * crossed), 104)
  }
  // ── 땅 표식 (모든 몸보다 먼저) ── 아래부터: 내 발밑 표식 · 내 오라 고리 · 내 기술이 떨어질 자리 → 적의 겨눔 줄 · 적이 나를 때릴 자리.
  //    적의 것이 늘 위에, 더 진하게 (예전엔 내 발밑 금빛 표식이 적이 던진 돌의 자리를 덮었다 · 11-18 형 플립)
  trackFoeBlasts(s)
  const aura = heroAura(s, images), danger = collectThreats(s)
  // 그을린 자국 (홍련 부적·뇌화 폭발 자리 · 11-23) — 땅에 먼저
  trackScorch(s, f => (blastOf.get(f) ?? 0) !== 0); drawScorch(ctx, s); drawBossGround(ctx)
  for(const f of s.fx){
    if(f.ult!=='axe' || (f.kind!=='skill' && f.kind!=='ult'))continue
    const age=1-(f.life-(ending?.effectTime??0))/f.total
    if(age<0 || age>=1)continue
    if((f.awakened??f.tru) && drawAwakeUlt(ctx,images,f,age,U.axe.burst*areaScale(s)))continue
    drawAxeEarth(ctx,f,age,(f.face??0)*heroH(s)*C.heroBodyRef*(207-128)/188)
  }
  // 내 발밑 표식 — 맞을 자리 안에 서 있으면 옅게 물러난다
  if (!decal(ctx, images, 'mark-hero', s.x, s.y, 72, 32, danger ? K.own.heroMarkDim : K.own.heroMark)) { ctx.strokeStyle = '#f9d89788'; ctx.fillStyle = '#ffd97726'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(s.x, s.y, 29, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke() }
  if (aura) drawAuraGround(ctx, aura, auraAt)
  drawOwnZones(ctx, s)
  drawBuildGround(ctx, s)   // 65-BUILD 항아리 둘레
  drawBuild2Ground(ctx, s)   // 67-BUILD2 솟대·우물 둘레 · 혼줄 · 봉수대 표식
  // 적이 나를 때릴 자리 · 거대 두목의 패턴 — 땅에 깐다 (몸·효과는 그 위에 선다 · 11-23)
  drawThreats(ctx, images, s); drawChampionTells(ctx, s)
  for (const e of s.enemies) if (isWarlord(e) && e.hp > 0) drawWarlordCrack(ctx, e)   // 12-01 땅금: 두목 발 → 붉은 원 가운데 (12-01 낮: 예고의 그을린 자국 위에 · 금이 덮이지 않게)
  for(const e of s.enemies)if(e.giant?.kind==='imugi'&&e.giant.attack&&(e.giant.state==='tell'||e.giant.state==='strike')){const t=imugiTell(e.giant);drawTellShapes(ctx,e.giant.attack.shapes,t.progress,t.left,'water',t.hit)}
  for(const e of s.enemies)if(e.giant?.kind==='imugi'&&e.giant.environment&&e.giant.state!=='entry'&&e.giant.state!=='dead')drawImugiThreats(ctx,e.giant.environment.shapes,'water')
  for(const e of s.enemies)if(e.giant?.kind==='tiger')drawTigerThreats(ctx,e.giant);else if(e.giant?.kind==='bulgasari')drawBulgasariThreats(ctx,e.giant);else if(e.giant?.kind==='gumiho')drawGumihoThreats(ctx,e.giant);else if(e.giant?.kind==='shaman')drawShamanThreats(ctx,images,e.giant)
  drawTellMarks(ctx, s)   // 12-01 낮 타격 자국 (테가 터지고 흙·돌이 튀고 잠깐 남는다 · tell-fill.ts)
  // 창돌격꾼·범 돌진 · 투창 사냥꾼 겨눔 예고: 겨눈 줄이 점점 진해진다 (투창은 가늘게)
  for (const e of s.enemies) if (chargeLane(e)) {
    const thin = e.kind === 'hunter', k = 1 - e.act / (thin ? M.hunterWind : charge(e.kind)!.wind)
    ctx.save(); ctx.globalAlpha = .25 + .55 * k; ctx.strokeStyle = K.foe.line; ctx.lineWidth = thin ? 3 + 4 * k : 6 + 10 * k; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.aimX, e.aimY); ctx.stroke(); ctx.restore()
  }
  // 두목·곰 내려찍기 · 돌·불 던지기 · 일제 사격이 떨어질 자리 · 타는 불바닥 — 모두 같은 붉은 말
  // 못 주운 기세는 마지막 1초에 옅어지며 사라진다 (dropLife)
  drawSnares(ctx, s)   // 채찍 조합 조임 고리 (땅 위 · 몸 아래)
  for (const d of s.drops) { if (view && !inView(view, d.x, d.y, 30)) continue; const fade = Math.min(1, C.dropLife - d.age); if (fade < 1) ctx.globalAlpha = Math.max(0, fade); stamp(ctx, images, d.value > 2 ? 'raid/essence-large.png' : 'raid/essence.png', d.x, d.y, d.value > 2 ? 23 : 15); if (fade < 1) ctx.globalAlpha = 1 }
  const landing=s.skillAction
  if(landing?.landingPath && landing.landAt!==undefined)
    drawLandingDust(ctx,landing.landingPath,landing.elapsed-landing.landAt,calmMotion)
  if(landing?.swordDash)drawLandingDust(ctx,landing.swordDash,landing.elapsed-landing.swordDash.start,calmMotion,swordBrake)
  drawGroundChests(ctx, images, s)
  if (destination) decal(ctx, images, 'mark-move', destination.x, destination.y, 30, 26, .85)
  // 발밑 그림자는 길 하나로 한 번에 칠한다 (적마다 fill 하던 것 · 폰 프레임 11-17) — 땅이라 모든 몸보다 먼저 그려도 된다
  ctx.fillStyle = '#07181655'; ctx.beginPath()
  for (const e of s.enemies) { if(e.giant||isWarlord(e)||e.tent!==undefined)continue; if (view && !inView(view, e.x, e.y, 30)) continue; const rx = e.kind === 'boss' || e.kind === 'elite' ? 24 : 16; ctx.moveTo(e.x + rx, e.y + 2); ctx.ellipse(e.x, e.y + 2, rx, 6, 0, 0, Math.PI * 2) }
  ctx.fill()
  // 12-01 대두목: 발밑 어두운 타원 + 얇은 붉은 고리 (정예 표식 · 낙하 중엔 작고 옅게)
  for (const e of s.enemies) if (isWarlord(e) && e.hp > 0) { const sh = entryShift(e); drawWarlordGround(ctx, sh.x || sh.y ? { ...e, x: e.x + sh.x, y: e.y + sh.y } : e, artHeight(e.kind, s.stage) * BFEEL.warlord.scale.v, warlordLook(e, s.stage).dy) }
  // 백두 대호의 큰 그림자 · 잠행 눈 더미 (땅 표식 차례) · 이긴 막 내림 동안 쓰러지는 몸 (판에서는 이미 사라졌다)
  for (const e of s.enemies) if (e.giant?.kind === 'tiger') drawTigerGround(ctx, images, e.giant); else if (e.giant?.kind === 'bulgasari') drawBulgasariGround(ctx, e.giant); else if (e.giant?.kind === 'gumiho') drawGumihoGround(ctx, images, e.giant); else if (e.giant?.kind === 'shaman') drawShamanGround(ctx, images, e.giant); else if (e.giant?.kind === 'imugi' && e.hp > 0) drawImugiGround(ctx, heldGiant(e.giant), e.flash)   // 12-25 이무기 그림자·물 고리
  const fallen = ending?.kind === 'victory' ? s.giantFlow?.finalOwner?.giant : undefined
  if (fallen?.kind === 'tiger') drawTigerFall(ctx, images, fallen, ending!.elapsed); else if (fallen?.kind === 'bulgasari') drawBulgasariFall(ctx, images, fallen, ending!.elapsed); else if (fallen?.kind === 'gumiho') drawGumihoFall(ctx, images, fallen, ending!.elapsed); else if (fallen?.kind === 'shaman') drawShamanFall(ctx, images, fallen, ending!.elapsed); else if (fallen?.kind === 'imugi') drawImugiFall(ctx, images, fallen, ending!.elapsed, imugiViewOf(cam ? fieldView(cam) : BOARD_VIEW, density))   // 12-25 이무기도 쓰러진다 (뚝 → 팡 → 꼬리부터 잠김)
  if (s.palisade) drawPalisadeShadow(ctx, s)
  // 위에서 아래로 그린다 (null = 장수 · Palisade = 목책 줄) — 판마다 새 배열을 만들지 않는다
  order.length = 0; for (const e of s.enemies) if (!view || e.giant || inView(view, e.x, e.y)) order.push(e); order.push(null); for (let L: Palisade | undefined = s.palisade; L; L = L.next) order.push(L)
  if (view && !s.breach) for (const p of wideProps(s)) if (inView(view, p.x, p.y, Math.max(p.height, p.width / 2))) order.push(p)
  if (s.build) for (const it of s.build.items) if (!view || inView(view, it.x, it.y)) order.push(it)
  // 쓰러짐 KO 동안 장수는 적보다 위에 (누운 몸을 가리지 않게) · 둘레 적은 옅게 (koNear)
  const ko = ending?.kind === 'defeat' ? Math.min(1, koZoom(ending.elapsed - END.defeat.freeze)) : 0, heroKey = ko ? Infinity : s.y
  order.sort((a, b) => (a ? a.y : heroKey) - (b ? b.y : heroKey))
  const archer = s.mode === 'stage' ? barrageArcher(s, cam ? fieldView(cam) : undefined) : undefined
  // 적 몸을 그린 뒤 판 변환(위에서 건 카메라·흔들림 그대로)으로 되돌린다 — 적마다 save/restore 하지 않는다
  // (11-22 · 11-17 sprite 와 같은 길: 목책 거대 두목 판은 적이 200명 넘어 save 가 틀마다 200번 넘었다)
  for (const e of order) {
    if (e && 'pieces' in e) { drawPalisade(ctx, images, s, time, e); if (takeHeroBehind()) heroSilhouette?.(); continue }
    if (e && 'sprite' in e) { drawWideProp(ctx, images, e, s.x, s.y); continue }
    if (e && 'push' in e) { drawStructure(ctx, images, s, e); continue }
    if (e) {
      if (e.tent !== undefined) { drawTent(ctx, images, e); continue }   // 83-BREACH 막사 (걷지 않는 적)
      if(e.giant){const g=heldGiant(e.giant);if(g.kind==='tiger')drawTiger(ctx,images,g,{heroX:s.x,heroY:s.y});else if(g.kind==='bulgasari')drawBulgasari(ctx,images,g,{heroX:s.x,heroY:s.y});else if(g.kind==='gumiho')drawGumiho(ctx,images,g,{heroX:s.x,heroY:s.y,daze:e.daze});else if(g.kind==='shaman')drawShaman(ctx,images,g,{heroX:s.x,heroY:s.y});else drawImugiParent(ctx,images,g,imugiViewOf(cam?fieldView(cam):BOARD_VIEW,density),e.flash);drawGroggy(ctx, s, e);if(takeHeroBehind())heroSilhouette?.();continue}   // 64-BREAK 그로기 별
      const big = e.kind === 'boss' || e.kind === 'elite', h = mobHeight(e.kind)
      const target = s.mode === 'vanguard' && e.kind === 'boss'
      const wave = ending?.kind === 'victory' && e.kind !== 'boss' ? (ending.elapsed - ending.freeze - Math.hypot(e.x - ending.boss.x, e.y - ending.boss.y) * END.waveDelay) / END.mobFallLife : -1
      if (wave >= 1) continue
      // 무당이 북돋운 적 · 성난 광전사: 발밑 붉은 기운
      if (e.buff > 0 || e.kind === 'berserker' && e.hp < e.max / 2) { ctx.save(); ctx.globalAlpha = .45 + .25 * Math.sin(s.t * 12 + e.id); ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 2, 22, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore() }
      if (target) decal(ctx, images, 'mark-target', e.x, e.y, 100, 45)
      const weaponReaction = s.representativeImpact ? enemyWeaponImpactPose(e, s.t) : null
      const warning = chargeRecoil(e), recoil = Math.max(warning, weaponReaction ? 0 : Math.max(0, Math.min(1, e.flash / FEEL.mobFlash)))
      const white = (weaponReaction?.white ?? e.flash > FEEL.mobFlash - FEEL.whiteTime) || warning > 1 - FEEL.whiteTime / FEEL.mobFlash
      const steady = !!e.champion || e.kind === 'boss' || e.kind === 'iron' || e.kind === 'bear'
      const airborne=e.launch && launchPose(e.launch,s.t)
      const lag = steady || airborne ? 0 : Math.sign(e.x - s.x) * C.knockback * recoil
      const jitter = recoil * FEEL.mobJitter * Math.sin(time * FEEL.mobJitterHz + e.id)
      const a0 = ctx.globalAlpha
      if (ko) ctx.globalAlpha = a0 * (1 - ko * KO.fadeNear * Math.max(0, 1 - Math.hypot(e.x - s.x, e.y - s.y) / KO.fadeR))
      const warlordOn = isWarlord(e), look = warlordOn ? warlordLook(e, s.stage) : null, flinch = !warlordOn && landingActive() ? flinchOf(e.x, e.y) : null, shift = warlordOn ? entryShift(e) : null
      if (airborne) drawLaunchGround(ctx,e.x,e.y,airborne.height,airborne.landing,h)
      const react = weaponReaction && !airborne && !calmMotion ? weaponReaction : null
      ctx.translate(e.x + jitter - lag + (flinch?.x ?? 0) + (shift?.x ?? 0) + (react?.x ?? 0), e.y + (look?.dy ?? 0) + (flinch?.y ?? 0) + (shift?.y ?? 0) + (react?.y ?? 0))
      if (react) { ctx.rotate(react.tilt); ctx.scale(react.sx, react.sy) }
      if (airborne) {
        ctx.translate(0,-airborne.height*(calmMotion ? .45 : 1));ctx.rotate(calmMotion?0:airborne.tilt)
        ctx.scale(1+.10*airborne.compression,1-.15*airborne.compression)
      }
      if (wave >= 0) { ctx.globalAlpha = a0 * (1 - wave); ctx.translate(Math.sign(e.x - ending!.boss.x) * wave * FEEL.deathDistance, -Math.sin(wave * Math.PI) * FEEL.deathLift); ctx.rotate(Math.sign(e.x - ending!.boss.x) * wave * FEEL.deathSpin) }
      const drawH = artHeight(e.kind, s.stage) * (warlordOn ? BFEEL.warlord.scale.v : 1)
      const motion = e.champion || e.kind === 'boss' ? championMotion(e, s.t, drawH, s.x) : null
      const face = look?.facing ?? motion?.face ?? (s.x < e.x ? -1 : 1)
      const recovery = championRecovery(e)
      if (recovery > 0 && !look?.slam) ctx.rotate(face * B.view.recoveryLean * recovery)
      ctx.scale(1 + (FEEL.squashX - 1) * recoil, 1 + (FEEL.squashY - 1) * recoil)
      const frame = look?.frame ?? championPose(e, motion?.frame) ?? (e.wind > 0 ? 13 : archerFrame(s, e) ?? 4 + Math.floor(s.t * 8 + e.id) % 8)
      sprite(ctx, images, warlord(e.kind, s.stage), 0, 0, drawH, wave >= 0 || white || airborne || weaponReaction?.hurt && !warlordOn && !e.champion && e.kind !== 'boss' ? 18 : frame, face, white ? 'white' : e.flash > 0)
      fieldTransform(ctx, bz, bx, by); ctx.globalAlpha = a0
      if (look && look.glint > 0) drawWarlordGlint(ctx, e, drawH, face, look.glint)
      if (e === archer) {
        // 적대 공격의 주체: 머리 위 붉은 화살촉. 원형 붉은 고리는 쓰지 않는다.
        const x = e.x, y = e.y - h - C.barrageMarkLift, w = C.barrageMarkWidth / 2, mh = C.barrageMarkHeight
        ctx.save(); ctx.fillStyle = K.foe.line; ctx.strokeStyle = '#241513'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(x - w, y - mh); ctx.lineTo(x + w, y - mh); ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore()
      }
      // 진탕격: 머리 위를 도는 별 둘
      if (e.daze > 0) for (let i = 0; i < 2; i++) { const a = s.t * 7 + i * Math.PI; stamp(ctx, images, 'raid/hit.png', e.x + Math.cos(a) * 14, e.y - h - 4 + Math.sin(a) * 4, 14, a) }
      if (target) decal(ctx, images, 'mark-arrow', e.x, e.y - h - 26 + Math.sin(s.t * 4) * 4, 22, 39)
      const hasBar = big && !(e.champion && e.kind === 'elite') && !warlordOn   // 12-01 대두목은 위쪽 띠 하나만 (머리 위 막대 없음)
      if (hasBar) { ctx.fillStyle = '#111c'; ctx.fillRect(e.x - 28, e.y - h, 56, 5); ctx.fillStyle = '#ef9873'; ctx.fillRect(e.x - 28, e.y - h, 56 * e.hp / e.max, 5) }
      if (s.buffs) drawFoeStatus(ctx, s, e, h, hasBar ? { left: e.x - 28 } : null)   // 74-BUFF 디버프 줄 (체력 띠 위 왼쪽 · 띠 없는 잡졸은 몸 위)
    } else {
      if (ending?.kind === 'victory' && ending.elapsed > ending.freeze) {
        ctx.save(); ctx.globalAlpha = FX_ART.rayAlpha * Math.min(1, (ending.elapsed - ending.freeze) / END.cameraTime)
        drawFx(ctx, images, 'fx_victory_rays', s.x, s.y - heroH(s) * FX_ART.heroRayLift, heroH(s) * FX_ART.heroRayWidth, heroH(s) * FX_ART.heroRayHeight)
        ctx.restore()
      }
      // 몸놀림은 한 프레임에 한 번만 묻는다 (회피 잔상·몸·각성 빛이 같은 칸) — 맞은 순간 멈춤 · 움직임 줄이기 · 판 끝 연출 · 저사양을 함께 넘긴다
      const heroPath = heroSprite(s, images, density), pose = heroPose(s, { ...poseOptions(s), paintedBasic:!!basicImage(images,s), stopped: feel?.stopped ?? false, still: calmMotion || !!ending?.active, low: criticalLow })
      // 쓰러짐 KO — 맞은 멈춤 뒤 띠의 쓰러지는 칸을 차례로 (raid/ko.ts · 끝 칸에 머문다) · 막이 끝나 결과 창 뒤에도 누운 채
      if (ending?.kind === 'defeat') { pose.frame = koFrame(heroFallOf(heroPath), ending.elapsed - END.defeat.freeze); pose.ghosts = 0 }
      { const dashStrip = dashReady(images, heroPath); if (dashStrip) { trackDashGhosts(s); drawDashGhosts(ctx, images, s, dashStrip, heroH(s)) } else { trackGhosts(s, heroPath, pose.frame); drawGhosts(ctx, images, s, heroH(s)) } }
      // 오라: 뒤 겹(몸 뒤 빛 · 뒤 가닥) → 몸 → 앞 겹(앞 가닥 · 불티) · 발밑 고리와 표식은 땅 표식 차례에 이미 그렸다
      if (aura) drawAura(ctx, aura, false, auraAt)
      drawCast(ctx, s)
      const hit = heroHitLook()
      // The defeat clock has its own freeze and advances every subsequent KO cel.
      if (hit.hold && !(ending?.kind === 'defeat' && reactionReady(heroPath))) pose.frame = heldHeroFrame
      else heldHeroFrame = pose.frame
      heroWhite = hit.white
      if (hit.dx || hit.dy) ctx.translate(hit.dx, hit.dy)
      drawHero(ctx, images, s, heroPath, density, pose)
      if (hit.dx || hit.dy) ctx.translate(-hit.dx, -hit.dy)
      heroWhite = false
      heroRedraw = () => drawHero(ctx, images, s, heroPath, density, pose)
      // 큰 몸·목책 뒤에 들어가면 그 몸을 그린 뒤 단색 하늘빛으로 한 번 더 (몸을 옅게 하지 않는다 · 12-01)
      heroSilhouette = () => { if (s.skillAction && s.state === 'playing') { ctx.save(); ctx.globalAlpha *= BFEEL.behind.alpha.v; drawSkillActor(ctx, images, s, heroPath, density); ctx.restore(); return }; const a = ctx.globalAlpha; ctx.globalAlpha = a * BFEEL.behind.alpha.v; if (!drawBasic(ctx,images,s,heroPath,density,true)) sprite(ctx, images, heroPath, Math.round(s.x + pose.dx), Math.round(s.y), heroH(s), pose.frame, pose.face, 'sky', density); ctx.globalAlpha = a }
      if (aura) { drawAura(ctx, aura, true, auraAt); drawAuraBurst(ctx, aura, auraAt, s.t - auraMem.burst) }
    }
  }
  // 날아가는 것의 꼬리 (적 = 붉은 줄 · 내 것 = 무기 묶음 빛) — 그림보다 먼저
  drawTrails(ctx, s)
  for (const b of s.shots) {
    if (view && !inView(view, b.x, b.y, WD.view.cull * 2.5)) continue   // 내리꽂히는 화살·포물선 돌은 땅 자리보다 높이 그린다
    if (b.kind === 'lash') continue   // 말채찍 되감기 자리표 (줄은 칸 그림 · 줄 그리기는 카드 W5)
    const p = projectileAnchor(b)
    // 58-KITS 질풍 도끼는 높이 던져 떨어진다 (날아가는 동안 포물선으로 떠 있다 · 박힌 뒤·돌아올 때는 땅 높이)
    if (b.kind === 'gale') { const up = s.kits && !b.landed && b.gen !== 1 && b.life > KITS58.gale.spin ? Math.sin(Math.min(1, 1 - (b.life - KITS58.gale.spin) / KITS58.gale.flight) * Math.PI) * KITS58.gale.arc : 0; axe(ctx, images, p.x, p.y - up, b.angle, b.landed ? KITS58.gale.landedSize : 30) }
    else if (b.kind === 'ember') {
      stamp(ctx, images, 'raid/talisman.png', p.x, p.y, 38, Math.atan2(b.vy,b.vx) + Math.PI / 4)
    } else if (b.kind === 'enemy' || b.kind === 'arrow' || b.kind === 'tower') {
      // 65-BUILD 망루 화살은 장수 화살보다 조금 작게
      stamp(ctx, images, 'raid/arrow.png', p.x, p.y, b.kind === 'arrow' ? b.big ? KITS58.bow.size : 42 : b.kind === 'tower' ? BUILD_VIEW.arrow : 48, Math.atan2(b.vy,b.vx))
    } else if (b.kind === 'javelin') {
      // 투창 전용 그림(H27)이 오기 전에는 화살 그림을 길게
      stamp(ctx, images, images.has('raid/javelin.png') ? 'raid/javelin.png' : 'raid/arrow.png', p.x, p.y, 76, Math.atan2(b.vy,b.vx))
    } else if (b.kind === 'hurl') {
      // 맥족 사냥꾼의 창 — 투창 그림 그대로
      stamp(ctx, images, 'raid/javelin.png', p.x, p.y, 68, Math.atan2(b.vy, b.vx))
    } else if (b.kind === 'signal') { drawSignal(ctx, images, b)
    } else if (b.kind === 'lob') { drawLob(ctx, images, b)
    } else if (b.kind === 'flame') {
      // 불바닥은 땅 표식 차례에 그렸다 (drawThreats)
    } else if (b.kind === 'stone') {
      // 적이 던진 돌·기름 단지: 던진 자리(tx,ty)에서 떨어질 자리로 포물선 · 뒤에 붉은 꼬리 점 (떨어질 자리 표식은 땅 차례에)
      const F = K.foe, u = 1 - Math.max(0, b.life) / M.lobDelay
      for (let j = F.lobTail; j >= 0; j--) {
        const v = Math.max(0, u - j * F.lobTailGap), px = b.tx + (b.x - b.tx) * v, py = b.ty + (b.y - b.ty) * v - Math.sin(v * Math.PI) * F.lobArc - F.lobLift
        if (j) { ctx.globalAlpha = .7 * (1 - j / (F.lobTail + 1)); ctx.fillStyle = F.rim; ctx.beginPath(); ctx.arc(px, py, F.lobSize * (1 - j / (F.lobTail + 1)), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; continue }
        if (!b.gen) { stamp(ctx, images, ROCK, px, py, F.lobSize * 3, u * 9); continue }
        ctx.fillStyle = F.rimDark; ctx.beginPath(); ctx.arc(px, py, F.lobSize + 2, 0, TAU); ctx.fill()
        ctx.fillStyle = F.jar; ctx.beginPath(); ctx.arc(px, py, F.lobSize, 0, TAU); ctx.fill()
        ctx.fillStyle = F.jarHot; ctx.beginPath(); ctx.arc(px, py - 1, F.lobSize * .45, 0, TAU); ctx.fill()
      }
    } else if (b.kind === 'pebble') {
      // 돌팔매: 손 높이에서 떠나 포물선을 그리고 땅에 떨어진다 · 땅에는 작아지는 그림자
      const u = 1 - Math.max(0, b.life) / C.slingFlight
      ctx.save(); ctx.globalAlpha = .35; ctx.fillStyle = '#0a0806'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 7 + 4 * u, 3 + 2 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
      stamp(ctx, images, ROCK, b.x, b.y - C.heroShotHeight * (1 - u) - Math.sin(u * Math.PI) * C.slingArc, 17, u * 9)
    } else if (b.kind === 'skip') {
      // 연환석: 튈 때마다 통통 뛰는 작은 돌
      const hop = Math.abs(Math.sin((C.skipLife - b.life) * 9))
      stamp(ctx, images, ROCK, p.x, p.y + C.heroShotHeight * .6 - hop * 22, 16, b.life * 14)
    } else if (b.kind === 'boulder') {
      // 거암돌진: 땅을 굴러간다 (굴러간 거리만큼 돈다)
      const r = b.radius, roll = (C.boulderLife - b.life) * C.boulderSpeed / r * Math.sign(b.vx || 1)
      ctx.save(); ctx.globalAlpha = .4; ctx.fillStyle = '#0a0806'; ctx.beginPath(); ctx.ellipse(b.x, b.y + 2, r * .9, r * .3, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
      stamp(ctx, images, ROCK, b.x, b.y - r * .75, r * 1.9, roll)
    } else if (b.kind === 'knife') {
      stamp(ctx, images, 'raid/knife.png', p.x, p.y, 40, Math.atan2(b.vy, b.vx))
    } else if (b.kind === 'soul') {
      stamp(ctx, images, 'raid/soul.png', p.x, p.y, 44, Math.atan2(b.vy, b.vx))
    } else if (b.kind === 'wave') {
      stamp(ctx, images, images.has('raid/sword-wave.png') ? 'raid/sword-wave.png' : 'raid/wind-blade.png', p.x, p.y, b.gen ? 40 : b.big ? KITS58.sword.waveSize : 58, Math.atan2(b.vy,b.vx))
    } else if (b.kind === 'barrage') {
      // 산적 일제 사격: 화살이 붉은 줄을 끌며 내리꽂힌다 (떨어질 자리 표식은 땅 차례에 · 두목 내려찍기·던진 돌과 같은 붉은 말)
      const k = Math.max(0, b.life) / C.barrageDelay, r = C.barrageRadius
      ctx.strokeStyle = K.foe.rim; ctx.lineWidth = K.trail.foeWidth; ctx.beginPath()
      for (let i = 0; i < 5; i++) { const x = b.x + Math.cos(i * 2.4) * r * .5, y = b.y + Math.sin(i * 2.4) * r * .35 - 24 - k * 260 - i * 16; ctx.moveTo(x, y); ctx.lineTo(x, y - K.trail.foeLen) }
      ctx.stroke()
      for (let i = 0; i < 5; i++) stamp(ctx, images, 'raid/arrow.png', b.x + Math.cos(i * 2.4) * r * .5, b.y + Math.sin(i * 2.4) * r * .35 - 14 - k * 260 - i * 16, 38, Math.PI / 2)
    } else if (b.kind === 'lasso') {
      // 올가미: 장수 손에서 고리까지 출렁이는 삼 밧줄 + 끝의 고리 (겨눈 쪽으로 열려 있다)
      drawRope(ctx, s.x, s.y - C.heroShotHeight, p.x, p.y, 1, RP.lassoSag * Math.sin(b.life * 18), ULT_COLOR[s.kit])
      ctx.strokeStyle = RP.rim; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(p.x, p.y, RP.lassoLoop, RP.lassoLoop * .6, b.angle, 0, TAU); ctx.stroke()
      ctx.strokeStyle = '#c8b48a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, RP.lassoLoop, RP.lassoLoop * .6, b.angle, 0, TAU); ctx.stroke()
    } else if (b.kind === 'rain') {
      // 화살비: 남은 시간만큼 위에서 화살 셋이 무기 묶음 빛을 끌며 내려온다 (떨어질 자리의 금빛 테는 땅 차례에 · 판정은 땅 좌표 그대로)
      const k = Math.max(0, b.life) / C.rainDelay
      ctx.strokeStyle = ULT_COLOR[s.kit]; ctx.lineWidth = K.trail.ownWidth; ctx.globalAlpha = K.trail.ownAlpha; ctx.beginPath()
      for (let i = 0; i < 3; i++) { const x = b.x + (i - 1) * 18, y = b.y - 30 - k * 150 - i * 12; ctx.moveTo(x, y); ctx.lineTo(x, y - K.trail.ownLen) }
      ctx.stroke(); ctx.globalAlpha = 1
      for (let i = 0; i < 3; i++) stamp(ctx, images, 'raid/arrow.png', b.x + (i - 1) * 18, b.y - 20 - k * 150 - i * 12, 40, Math.PI / 2)
    } else stamp(ctx, images, 'raid/wind-blade.png', p.x, p.y, 27, Math.atan2(b.vy,b.vx))
  }
  // 채찍: 올가미·휘몰이에 끌려오는 적마다 장수 손에서 줄 한 가닥 (끌려오는 동안만)
  if (s.kit === 'whip') for (const e of s.enemies) if (e.pull && e.hp > 0) { ctx.save(); drawRope(ctx, s.x, s.y - C.heroShotHeight, e.x, e.y - 22, 1, RP.gatherSag * Math.sin(e.pull.t * 40), ULT_COLOR.whip, 2); ctx.restore() }
  if (s.combos.includes('soulstorm')) for (let i = 0, n = C.stormOrbs + s.ranks.echo; i < n; i++) {
    const a = s.t * 3.2 + i * Math.PI * 2 / n
    stamp(ctx, images, 'raid/soul.png', s.x + Math.cos(a) * C.stormRadius * areaScale(s), s.y - 18 + Math.sin(a) * C.stormRadius * areaScale(s), 42, a + Math.PI / 2)
  }
  if (s.combos.includes('cyclone')) for (let i = 0; i < 3; i++) {
    const a = s.t * 2.8 + i * Math.PI * 2 / 3
    axe(ctx, images, s.x + Math.cos(a) * C.orbitRadius * areaScale(s), s.y - 18 + Math.sin(a) * C.orbitRadius * areaScale(s), a + s.t * 4, 48)
  }
  // 맞은 불꽃(hit)은 새것 drawHits 개만 — 화살이 무리를 꿰면 한 프레임에 수백 개가 쌓여 폰이 버벅였다 (11-17 형 「이쯤 오면 렉」)
  let hitSkip = -C.drawHits, deathSkip = -C.drawDeaths; for (const f of s.fx) if (f.kind === 'hit') hitSkip++; else if (f.kind === 'death') deathSkip++
  let particleBudget = FX_ART.particleBudget
  let flareBudget = HIT_FLARE.budget
  for (const f of s.fx) {
    if (f.championCue) continue // State-based champion rings below; do not borrow bell-magic artwork.
    if (view && !inView(view, f.x, f.y, WD.view.cull + f.r * 2) && !inView(view, f.x2, f.y2, WD.view.cull)) continue
    if (f.kind === 'hit' ? hitSkip-- > 0 : f.kind === 'death' && deathSkip-- > 0) continue   // 쓰러지는 몸도 새것 drawDeaths 개만
    const remaining = f.life - (ending?.effectTime ?? 0); if (remaining <= 0) continue
    const age = 1 - remaining / f.total; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / f.total * 1.5); ctx.strokeStyle = f.color; ctx.fillStyle = f.color; ctx.lineWidth = 3
    if (!f.weaponImpact && particleBudget > 0 && (f.kind === 'hit' || f.kind === 'death')) particleBudget -= drawImpactParticles(ctx, images, f, age, particleBudget)
    if (flareBudget > 0 && f.weaponImpact) {
      if (drawWeaponContact(ctx, f.weaponImpact, age * f.total)) flareBudget--
    } else if ((f.kind === 'hit' || f.kind === 'death') && flareBudget > 0 && age * f.total < HIT_FLARE.glowTime) { flareBudget--; drawHitFlare(ctx, f, age) }   // 타격 섬광 (GAP §15-1 · 한 방에 쓰러지는 놈이 대부분이라 쓰러짐에도)
    if (f.kind === 'bolt') {
      const img=images.get('raid/lightning-strip.png'),dx=f.x2-f.x,dy=f.y2-f.y
      ctx.translate(f.x,f.y-20);ctx.rotate(Math.atan2(dy,dx))
      if(img) ctx.drawImage(img,impactFrame(age)*256,0,256,128,0,-14,Math.hypot(dx,dy),28)
    } else if (f.kind === 'thrust' && f.lash) {
      drawLash(ctx, s, f, age)
    } else if (f.kind === 'thrust' && f.color !== AXE_CRACK_COLOR) {
      // A quick, narrow line with a point that travels down the reach.
      ctx.translate(f.x, f.y - C.heroShotHeight); ctx.rotate(f.angle)
      const tip = f.r * Math.min(1, age * 3 + .3), tail = Math.max(0, tip - f.r * .72)
      const width = Math.max(2, 10 * (1 - age))
      ctx.fillStyle = '#fff2c9'
      ctx.beginPath(); ctx.moveTo(tail, 0); ctx.lineTo(tip - width * 2.3, -width * .43)
      ctx.lineTo(tip, 0); ctx.lineTo(tip - width * 2.3, width * .43); ctx.closePath(); ctx.fill()
    } else if (f.kind === 'slash' && f.color === AXE_SWING_COLOR) {
      const x = f.x + Math.cos(f.angle) * f.r * .55, y = f.y + Math.sin(f.angle) * f.r * .55
      const radius = f.r * (.26 + .35 * age)
      const dust = f.r * (.36 + .33 * age)
      ctx.globalAlpha *= 1 - age
      for (let side = -1; side <= 1; side++) {
        drawFx(ctx, images, 'fx_dust_puff', x + side * radius * .6, y - 9 - age * dust * .22, dust, dust * .66)
      }
      ctx.strokeStyle = '#e9b36d'
      ctx.lineWidth = 3.5
      ctx.beginPath(); ctx.ellipse(x, y, radius, radius * .44, 0, 0, TAU); ctx.stroke()
      ctx.fillStyle = '#493425'
      for (let i = 0; i < 6; i++) {
        const angle = i * TAU / 6 + .3, spread = radius * (i % 2 ? .7 : .96)
        const rockX = x + Math.cos(angle) * spread, rockY = y + Math.sin(angle) * spread * .48 - 21 * Math.sin(age * Math.PI)
        ctx.beginPath(); ctx.moveTo(rockX - 3, rockY + 2); ctx.lineTo(rockX, rockY - 3); ctx.lineTo(rockX + 4, rockY + 1); ctx.closePath(); ctx.fill()
      }
    } else if (f.kind === 'thrust') {
      ctx.translate(f.x, f.y); ctx.rotate(f.angle)
      ctx.globalAlpha *= 1 - age
      ctx.beginPath(); ctx.moveTo(0, 0)
      const reach = f.r * Math.min(1, .4 + 2.5 * age)
      for (let i = 1; i <= 6; i++) ctx.lineTo(reach * i / 6, (i % 2 === 1 ? 6 : -5) * (1 - i / 7))
      ctx.stroke()
    } else if (f.kind === 'slash') {
      if (!f.paintedSwordSwing || !basicImage(images,s)) {
        effectStrip(ctx,images,'slash',f.x,f.y-C.heroShotHeight,f.r,age,f.angle)
      }
    } else if (f.kind === 'thud') {
      // 돌팔매가 떨어진 자리: 흙먼지 고리 + 작은 터짐 (맞는 둘레 그대로)
      ctx.globalAlpha *= 1 - age; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (.5 + .5 * age), f.r * .55 * (.5 + .5 * age), 0, 0, Math.PI * 2); ctx.stroke()
      impact(ctx, images, f.x, f.y - 6, f.r * .8, age)
    } else if (f.kind === 'spike') {
      impact(ctx, images, f.x, f.y - 8, f.r, age)
    } else if (f.kind === 'skill' || f.kind === 'ult') {
      const nativeAwake = f.ult ? drawUlt(ctx, images, s, f, age) : false
      if (!f.ult) impact(ctx, images, f.x, f.y - 12, f.r, age)
      if (!nativeAwake && (f.awakened ?? f.tru) && f.kind === 'ult') { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffd66a'; ctx.lineWidth = 3; ctx.globalAlpha = Math.max(0, 1 - age); const r = 14 + 46 * age; ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * .5, 0, 0, Math.PI * 2); ctx.stroke() }
    } else if (f.kind === 'ring' && FAN_RINGS.has(f.color) && usesFan(spriteName(heroArt.base), s.kit)) {
      // 부채 바람의 쪽은 화면이 처음 볼 때 정해 들고 있는다(판 상태에는 쓰지 않는다)
      let angle = fanAngles.get(f)
      if (angle === undefined) fanAngles.set(f, angle = s.basicSwing?.angle ?? (s.face < 0 ? Math.PI : 0))
      drawRaidFan(ctx, f.x, f.y, f.r, age, false, angle)
    } else if (f.kind === 'ring') {
      // 방울 파동 · 만신 굿: 고리가 맞는 범위까지 퍼지며 옅어진다
      const img = images.get('raid/bell-ring.png'), r = f.r * (.35 + .65 * age)
      if (img) { ctx.globalAlpha *= 1 - age * .6; ctx.drawImage(img, f.x - r, f.y - r * .6, r * 2, r * 1.2) }
    } else if (f.kind === 'buff') {
      // 무당이 둘레를 북돋는 고리(적 · 나를 때리진 않는다 = 검붉고 가늘게) · 영웅의 투지를 켠 순간(내 것 = 하늘빛)
      const foe = f.r === M.shamanRadius
      ctx.strokeStyle = foe ? K.foe.buff : K.own.grit; ctx.lineWidth = foe ? K.foe.buffWidth : 4; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * age, f.r * age * .55, 0, 0, Math.PI * 2); ctx.stroke()
    } else if (f.kind === 'blast') {
      const foe = blastOf.get(f)
      if (foe) {
        // 적의 것이 떨어졌다: 불 종류는 불 · 돌·화살은 흙먼지 · 붉은 테가 퍼져 나가며 옅어진다
        if (foe === 2) effectStrip(ctx, images, 'fire', f.x, f.y, f.r * 1.3, age); else impact(ctx, images, f.x, f.y - 6, f.r * 1.25, age)
        ctx.strokeStyle = K.foe.rim; ctx.lineWidth = 1 + K.foe.rimWidth * (1 - age); ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1 + K.foe.shock * age), 0, TAU); ctx.stroke()
      } else {
        // 내 것: 불빛(부적·뇌화)은 불 · 찬 빛(화살비·혼불)은 흙먼지 터짐 · 그 빛의 가는 고리가 번진다
        if (warm(f.color)) effectStrip(ctx, images, 'fire', f.x, f.y, f.r * 1.3, age); else impact(ctx, images, f.x, f.y - 6, f.r, age)
        ctx.lineWidth = K.own.ringWidth; ctx.globalAlpha *= K.own.ringAlpha; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (.55 + .45 * age), 0, TAU); ctx.stroke()
      }
    } else if (f.kind === 'death') {
      if (f.mob && !(s.giantFlow?.finalDefeated && f.mob === 'boss') && !criticalFinishHandled(s, f)) {
        const away = -(f.face ?? 1), elite = f.mob === 'elite' || f.mob === 'boss'
        const flight = Math.min(1, age / FEEL.deathBounceAt)
        const bounce = age < FEEL.deathBounceAt ? Math.sin(Math.PI * flight) * FEEL.deathLift : Math.sin(Math.PI * (age - FEEL.deathBounceAt) / (1 - FEEL.deathBounceAt)) * FEEL.deathBounce
        ctx.save()
        if (f.launch && f.launchAt!==undefined) {
          const at=launchPose(f.launch,f.launchAt+age*f.total)
          const moved=at.travel-launchPose(f.launch,f.launchAt).travel
          const gx=f.x+f.launch.dx*moved,gy=f.y+20+f.launch.dy*moved
          drawLaunchGround(ctx,gx,gy,at.height,at.landing,artHeight(f.mob,s.stage))
          ctx.translate(gx,gy-at.height*(calmMotion ? .45 : 1))
          if (!calmMotion) ctx.rotate(at.tilt+Math.sign(f.launch.dx)*moved*.85)
          ctx.scale(1+.10*at.compression,1-.15*at.compression)
        } else if (f.anchoredDeath) {
          ctx.translate(f.x,f.y+20)
        } else {
          ctx.translate(f.x + away * flight * (elite ? FEEL.deathEliteDistance : FEEL.deathDistance), f.y + 20 - bounce)
          ctx.rotate(away * flight * FEEL.deathSpin)
        }
        ctx.globalAlpha *= Math.min(1, (1 - age) / (1 - FEEL.deathFadeAt))
        sprite(ctx, images, warlord(f.mob, s.stage), 0, 0, artHeight(f.mob, s.stage), 18, f.face ?? 1)
        ctx.restore()
      }
      effectStrip(ctx,images,'death',f.x,f.y+12,f.r*1.6,age)
    } else if (!f.weaponImpact) stamp(ctx, images, 'raid/hit.png', f.x, f.y, 30 * (1 - age * .5))
    ctx.restore()
  }
  drawBossAir(ctx)   // 12-01 보스 타격 먼지·돌 파편·장수 피해 숫자
  drawCriticalFinishFrames(ctx, finishFrames, (mob, face, white) => sprite(ctx, images, warlord(mob, s.stage), 0, 0, artHeight(mob, s.stage), 18, face, white ? 'white' : false), { size: FEEL.criticalFinish.starSize, color: FEEL.criticalFinish.starColor }, criticalLow ? undefined : { hero: heroRedraw ?? undefined, view: view ?? { left: -W, top: -H, right: 2 * W, bottom: 2 * H }, p: FEEL.criticalFinish })
  // 붉은 예고(공격이 떨어질 자리)는 이제 땅 표식 차례에 깐다 (형 11-23 「패턴이 인물 위로 그려지는 건 이상하다 · 던파·테일즈위버도 그렇게 안 한다」) — 여기는 실제로 터지는 물줄기만
  for(const e of s.enemies)if(e.giant?.kind==='imugi'&&e.hp>0){const g=heldGiant(e.giant);drawImugiWater(ctx,g.state==='strike'?g.attack:null,images,g.state==='strike'&&g.attack?.move==='jaw-dash'?imugiMouth(g,e.flash):undefined)}   // 12-25 돌진 물줄기는 끝난 뒤에도 잠깐 옅어지며 남는다
  // 피해 숫자 — 알갱이로 튀어 나간다 (trackNumbers · drawNumbers)
  const numberView = cam && s.skillAction?.weightedSpear ? fieldView(cam) : undefined
  trackNumbers(s, feel?.isBig); ctx.save(); drawNumbers(ctx, images, s, s.t + (ending?.effectTime ?? 0), finishFrames.some(f => f.big && f.age < f.hold),numberView?.top,numberView?.bottom); ctx.restore()
  trackBreaks(s); drawBreakText(ctx, s)   // 64-BREAK 「부위 파괴!」
  drawWellHeal(ctx, s); drawHeroWater(ctx, s); trackCap(s); drawCap(ctx, s)   // 최고 레벨 「수련을 모두 마쳤습니다」 · 66-CAP 「+금 · 회복」
  drawChampionOverlays(ctx, images, s, mobHeight, cam ? fieldView(cam) : undefined)
  // 여기부터 화면에 붙은 것 — 확대해도 그대로 (흔들림만)
  if (camOn) fieldTransform(ctx, 1, qx, qy)
  // 59-WIDE 화면 가장자리 화살표: 화면 밖 정예(큰 놈 사냥) · 땅의 상자 · 닫히는 결전장 — 판 안의 그림을 작게 (글 없음)
  if (s.wide && cam && !ending?.active) drawEdgeArrows(ctx, edgeArrows(s, cam), time, (kind, x, y, r) => {
    if (kind === 'chest') { const img = images.get('raid/chest.png'); if (img) ctx.drawImage(img, x - r * .85, y - r * .85, r * 1.7, r * 1.7) }
    else if (kind === 'tent' || kind === 'gate') { const img = images.get(kind === 'tent' ? BREACH_ART.tent : PALISADE_ART.gate); if (img) { const w = r * 1.8, h = img.height * w / img.width; ctx.drawImage(img, x - w / 2, y - h / 2, w, h) } }   // 83-BREACH 다음 목표
    else { const mob = kind === 'elite' ? 'elite' : 'boss', h = artHeight(mob, s.stage); sprite(ctx, images, warlord(mob, s.stage), x, y + h * WD.view.arrow.face, h, 4, 1) }
  })
  if (s.hurt > 0) { ctx.strokeStyle = '#ff735a99'; ctx.lineWidth = 12; ctx.strokeRect(0, 0, W, H) }
  drawBossScreen(ctx, W, H)
  const boss = s.enemies.find(e => e.kind === 'boss' && !e.giant)
  if (boss) {
    // Upper-right lane beneath the clock, clear of the DOM health/loadout HUD.
    const bx=W-440, by=128, name=s.mode==='vanguard'?tr('raid.boss.captain', { n: s.captains, b: s.breaches }):rk(ST[s.stage].bossName)
    const bar=images.get('raid/ui/bar-boss.png'), plate=images.get('raid/ui/plaque.png')
    if (bar && plate) {
      // H21 두목 게이지: 통째로 같은 배율(늘이지 않음) · 투명하게 뚫린 홈(BOSS_WIN) 밑에 채움을 먼저 칠한다 · 이름은 아래 이름판에
      const k=420/bar.width, [wx0,wy0,wx1,wy1]=BOSS_WIN, top=by-wy0*k
      ctx.fillStyle='#071519';ctx.fillRect(bx+wx0*k,by,(wx1-wx0)*k,(wy1-wy0)*k)
      ctx.fillStyle='#a9413b';ctx.fillRect(bx+wx0*k,by,(wx1-wx0)*k*boss.hp/boss.max,(wy1-wy0)*k)
      ctx.drawImage(bar,bx,top,420,bar.height*k)
      const pw=200, ph=pw*plate.height/plate.width, py=by+(wy1-wy0)*k+8
      ctx.drawImage(plate,bx+210-pw/2,py,pw,ph)
      ctx.fillStyle='#fff5dc';ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,bx+210,py+ph/2);ctx.textBaseline='alphabetic'
    } else {
      ctx.fillStyle='#071519dd';ctx.fillRect(bx,by,420,28)
      ctx.fillStyle='#a9413b';ctx.fillRect(bx+2,by+2,416*boss.hp/boss.max,24)
      ctx.fillStyle='#fff5dc';ctx.font='bold 16px system-ui';ctx.textAlign='center'
      ctx.fillText(name,bx+210,by+21)
    }
  }
  if (s.state === 'playing' && awakeCastDim(s.cast) > 0) { fieldTransform(ctx); drawAwakeCastDim(ctx, s.cast, W, H) }
}
