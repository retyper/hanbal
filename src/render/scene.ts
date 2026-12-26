/**
 * 장면 조립 — 배경 → 지면 → 과녁 → 궤적 → 화살 → 궁수 → 이펙트 → HUD.
 *
 * ARCHITECTURE A1: World는 읽기만 한다. events도 읽되 비우지 않는다 (게임 루프가 소비).
 * A5: save/restore 남발 금지, shadowBlur·filter 금지, 프레임당 힙 할당 0.
 */
import { TAU, clamp, clamp01, lerp, valueNoise } from '../core/math.ts'
import { P } from '../tune/params.ts'
import { groundAt, hasHills } from '../sim/terrain.ts'
import { TRAIL_POINTS } from '../sim/types.ts'
import type { Target, World } from '../sim/types.ts'
import {
  THEME, VIEW, createCamera, resizeCamera, updateCamera, worldToScreenX, worldToScreenY, screenToWorldX,
} from './camera.ts'
import type { Camera } from './camera.ts'
import { drawArcher } from './stickman.ts'
import { skyOf, drawShadow } from './sky.ts'
import { BOOST } from './boost.ts'
import { drawFoeBar, FOE_BAR } from './foebar.ts'
import type { SkyPalette } from './sky.ts'
import { drawFoeArcher, drawFoeGunner, drawFoeRusher, drawFoeSlinger } from './foe.ts'
import { drawBuildings, drawBuildingFronts, windowOf } from './buildings.ts'
import { createFx, pumpEvents, updateFx, drawFx, drawFxFlash, drawCorpseLayer, hitStopMs, oneShotAmount, targetSquash, targetFlinch, PLAYER_PIN, CORPSE_PIN0, corpsePose, type CorpseArt } from './effects.ts'
import { drawNewBossBody, drawNewBossFace } from './bosses.ts'
import { BOSS_EYES, drawBossArt, drawEyeArt, drawFoxArt, warmBossArt } from './bossart.ts'
import { ARROW_ART_LENGTH, ARROW_TAIL_FRACTION, arrowArtLength, drawAnimalArt, drawArrowPinArt, drawArrowArt, drawArrowCrisp, drawArrowTailArt, drawLongArt, drawPondArt, drawPennantArt, drawStandArt, drawPoleArt, drawFalconArt, drawFoeArt, drawPropArt, drawShotArt, drawStoneArt, drawTargetArt, warmFoeArt } from './foeart.ts'
import { backdrop } from './sprites.ts'
import { ANIMAL_LOOK, bossGrammar, bossWeakSpot, foeWeakSpot } from '../sim/target.ts'
import type { Fx } from './effects.ts'
import { drawHud } from './hud.ts'
import type { HudState } from './hud.ts'

/**
 * 장면의 갈고리 — 활터 장면을 빌려 쓰는 작은 판(바다도적 막기 · src/pirate/draw.ts)이 제 그림을 끼우는 자리.
 * 활터·밤 판·겨루기는 부르지 않으므로 그대로다. 갈고리도 **읽기만** 한다 (A1).
 */
export interface SceneHooks {
  /** 하늘·능선 대신 — 그렸으면 true */
  backdrop?(ctx: CanvasRenderingContext2D, cam: Camera, w: World): boolean
  /** 땅을 그린 뒤, 과녁보다 먼저 (물가·목책) */
  ground?(ctx: CanvasRenderingContext2D, cam: Camera, w: World): void
  /** 과녁 하나를 대신 그린다 — 그렸으면 true (기본 그림을 건너뛴다) */
  target?(ctx: CanvasRenderingContext2D, cam: Camera, w: World, t: Target, x: number, y: number, rx: number, ry: number): boolean
  /** 돌진·보스에서 궁수로 긋는 붉은 위협선을 끈다 (몰려오는 판에서는 줄이 화면을 덮는다) */
  readonly noThreat?: boolean
  /** 땅·풀을 판이 제 그림으로 깔았다 — 활터의 땅 타일을 건너뛴다 (backdrop 이 땅까지 한 장으로 깐다) */
  readonly ownGround?: boolean
  /** 과녁의 받침과 매단 줄을 판이 제 그림으로 그린다 — 활터의 막대와 줄을 건너뛴다 */
  readonly ownStand?: boolean
  /** 과녁이 딛고 선 높이(땅에서 더 올린 m) — 그림자가 그 발밑에 진다 */
  lift?(w: World, t: Target): number
  /** 쓰러진 사람을 판의 그림으로 (그렸으면 true · effects.ts CorpseArt) */
  corpse?: CorpseArt
}
let sceneHooks: SceneHooks | null = null
export function setSceneHooks(h: SceneHooks | null): void {
  sceneHooks = h
}

/**
 * 능선 높이 테이블. valueNoise는 호출마다 클로저를 만들어서(core/math.ts) 매 프레임 90번 부르면
 * 프레임당 힙 할당 0이 깨진다 (A5). 생성 시 한 번만 굽고, 그릴 땐 인덱싱+보간만 한다.
 */
const RIDGE_N = 160
const RIDGE_X0 = -10
const RIDGE_X1 = 40
const RIDGE_STEP = (RIDGE_X1 - RIDGE_X0) / (RIDGE_N - 1)

/** 배경 실루엣 2겹 (GDD 8장 — 색 수를 극도로 제한) */
const BG = {
  segments: 44,
  farBase: 6.4,
  farAmp: 2.1,
  farFreq: 0.055,
  farParallax: 0.35,
  nearBase: 3.4,
  nearAmp: 1.3,
  nearFreq: 0.11,
  nearParallax: 0.62,
  /** 세 번째(가장 먼) 능선 — 하늘과 산 사이의 한 겹 더 */
  faintBase: 8.6,
  faintAmp: 2.8,
  faintFreq: 0.03,
  faintParallax: 0.16,
  /** 산안개 밴드 (월드 y) */
  mistLo: 2.6,
  mistHi: 5.4,
  mistAlpha: 0.07,
  /** 소나무 — 근경 능선을 따라 선다 */
  pines: 9,
  pineX0: -8,
  pineX1: 46,
  pineHMin: 1.6,
  pineHMax: 3.2,
  /** 구름 — 아주 느리게 흐른다 (m/s, 월드 기준) */
  clouds: 3,
  cloudDrift: 0.18,
  cloudAlpha: 0.5,
  groundLineW: 1.5,
} as const

/**
 * 화약 상자의 치수 (과녁 반경 대비 배수). 손맛 노브가 아니라 그림의 비율이라 params.ts가 아니다
 * (A2는 "손맛에 관여하는 숫자"의 규칙이다 — DRAW 와 같은 자리).
 */
/**
 * ── 화약궤(火藥櫃) 의 치수·색 (2026-09-11 다시 그림) ─────────────────────────
 *
 * 형: **"폭탄박스 전혀 화약상자처럼 안보이니까 수정해."**
 *
 * 맞다. 예전 것은 **활색 네모에 ×자 두 줄**이었다 — 그건 나무 궤짝이 아니라 포장 상자다.
 * 화약궤를 화약궤로 만드는 것은 넷이다:
 *   ① **두께.** 윗면이 보여야 상자다. 납작한 네모는 판때기다.
 *   ② **쇠테.** 가로로 두른 띠와 징 — 나무를 묶어 놓았다는 표시.
 *   ③ **붉은 인장.** 火 한 글자. 이게 있으면 "안에 든 것"이 읽힌다.
 *   ④ **도화선과 불씨.** 지금 위험하다는 말.
 */
const BARREL = {
  /** 궤짝의 반너비/반높이 (반경 대비). */
  box: 0.8,
  /** 윗면(뚜껑)의 깊이 — 반높이 대비. 이 한 면이 '상자'를 만든다. */
  lid: 0.34,
  /** 윗면이 뒤로 물러나는 양 (반너비 대비). 비스듬히 내려다본 각이다. */
  skew: 0.16,
  /** 널 사이의 결 — 세로 줄 셋. */
  plank: 0.05,
  /** 쇠테의 굵기와 자리 (반높이 대비, 가운데에서). */
  bandW: 0.17,
  bandAt: 0.42,
  /** 징 반지름 (반너비 대비). */
  rivet: 0.075,
  /** 붉은 인장의 반지름 (반너비 대비). */
  seal: 0.36,
  edge: 0.055,
  fuse: 0.08,
  /** 도화선이 휘는 높이 / 끝 높이 (궤짝 반높이 대비) */
  fuseUp: 2.1,
  fuseTop: 1.7,
  spark: 0.17,
  /** 색 — 어두운 나무, 그보다 밝은 뚜껑, 쇠테, 인장. */
  wood: '#4a3521',
  woodLid: '#6b4f30',
  grain: '#2e2013',
  iron: '#8b929c',
  ironDark: '#555c66',
  seal2: '#b4342a',
} as const

const DRAW = {
  arrowLen: ARROW_ART_LENGTH,
  /** 화살촉 길이 / 반너비 (화살 길이 대비). 선 하나로 그리면 어느 쪽이 앞인지 안 읽힌다. */
  arrowHead: 0.26,
  arrowHeadW: 0.075,
  /** 깃 — 뒤끝에서 앞으로 이만큼 지점에 사선 둘 */
  arrowFletch: 0.2,
  arrowWidthPx: 2,
  trailWidthPx: 1.7,
  /** 몰기에서 궤적이 굵어지는 배수. 색만 바꾸면 작은 배율에서 안 읽힌다. */
  trailMolgiMul: 1.6,
  /** 궤적 꼬리의 굵기 비율. 1이면 균일(예전), 작을수록 뾰족한 리본이 된다. */
  trailTaper: 0.35,
  /** 촉 앞의 공기 — 이 속도(m/s)를 넘어야 보이고, 이만큼 더 빠르면 최대다. */
  airMinSpeed: 18,
  airFullSpeed: 45,
  /** 화살 길이 대비 공기의 길이 · 납작한 정도 · 진하기 */
  airLen: 0.5,
  airFlat: 0.16,
  airAlpha: 0.16,

  /**
   * 과녁의 띠 (반경 비율, 바깥부터).
   *
   * 예전에는 얇은 원 두 개 + 가운데 사각형이었다. 어두운 배경에서 **선만** 있으니
   * 멀리 있는 작은 과녁이 배경에 묻혔고, "어디가 중심인지"도 링 두 개로는 안 읽혔다.
   * 이제 면으로 채운 띠 넷이다 — 밝은 테로 찾고, 어두운 띠로 테를 떼어내고,
   * 강조색으로 중심을 부르고, 흰 점이 정중앙이다. 색은 하나도 늘지 않았다 (GDD 8장).
   */
  ringRim: 1,
  ringBand: 0.76,
  ringAccent: 0.5,
  ringCore: 0.2,
  targetLineW: 2,
  /** 반경이 이보다 작으면 띠를 다 그려봐야 뭉갠다. 점 하나로 떨어진다 (px). */
  ringMinPx: 5,
  /** 폭탄 과녁(TargetSpec.bomb) 위에 얹는 경고 halo — 반경 배수·점선 패턴·맥박 속도. */
  bombRingMul: 1.35,
  bombDash: 5,
  bombPulseHz: 2.2,

  aerialStem: 0.35,
  /** 공중 과녁 후광 — 매달린 등불이라는 걸 말해주는 유일한 신호 */
  haloRings: 2,
  haloStep: 0.42,
  haloAlpha: 0.22,

  /** 지면 기둥. 이보다 높이 뜬 과녁은 세운 게 아니라 매달린 것으로 본다 (m). */
  postMaxY: 4.4,
  postW: 2,
  /** 보급 과녁 십자의 길이(반경 비율)와 굵기(반경 비율) */
  bonusCross: 0.55,
  bonusCrossW: 0.16,
  /** 돌진 과녁이 궁수까지 남긴 거리를 보여주는 선 */
  threatLineW: 1.5,
  threatLineAlpha: 0.3,
  /** 이 거리(m) 안으로 들어오면 선이 위험색으로 깜빡인다 */
  threatNear: 8,
  threatPulseHz: 3,
  /** 이동 과녁의 레일 — 어디까지 가는지 미리 보여준다. 리드 샷은 예측이지 반사신경이 아니다. */
  railW: 1.5,
  /** 그림 레일의 굵기 하한 (px) — 그림이 20:1 로 길쭉해서 짧은 레일은 실오라기가 된다. */
  railArtPx: 7,
  railAlpha: 0.5,
  railCapPx: 3,

  // ── 하늘 ──
  stars: 70,
  starParallax: 0.06,
  starSizePx: 1.6,
  moonX: 0.82,
  moonY: 0.2,
  moonR: 26,
  moonInset: 0.34,

  // ── 땅의 결 ──
  tufts: 54,
  tuftH: 0.34,
  tuftW: 1.2,
} as const

/**
 * 바람 깃발 — **지금까지 화면에 없던 것.**
 *
 * 26판부터 바람이 부는데(stages.ts), 화면에는 바람을 알려주는 게 하나도 없었다.
 * GDD가 "깃발을 보고 기다렸다 쏘는 판단이 성립하게 한다"고 적어둔 그 깃발이 없어서,
 * 바람 판은 읽고 대응하는 판이 아니라 **그냥 빗나가는 판**이었다.
 *
 * 깃대는 궁수와 첫 과녁 사이에 선다 — 조준선 위가 아니라 아래쪽 지면이다 (C1: 조준을 가리지 않는다).
 */
const FLAG = {
  /** 궁수에서 이만큼 앞 (m) */
  atX: 6.5,
  poleH: 3.2,
  /** 그림 깃대의 굵기 (m) · 그림 천의 길이 배율 · 펄럭임을 각의 떨림으로 옮기는 배율 (rad/m) */
  poleArtW: 0.11,
  artLen: 1.25,
  artWobble: 0.9,
  poleW: 2,
  /** 천의 길이 (m) 와 폭 */
  clothLen: 1.5,
  clothH: 0.45,
  /** 파형 마디 수와 흔들리는 속도 (Hz). 시계는 sim tick 이라 결정론이다. */
  waveSegs: 6,
  waveHz: 1.6,
  /**
   * 풍속 1m/s당 천이 들리는 각 (rad). 무풍이면 slack 만큼 아래로 늘어지고,
   * 세질수록 수평에 가까워진다. **수평을 넘지는 않는다** — 깃발은 바람에 들리는 게 아니라
   * 끌려가는 것이라 위로 솟으면 거짓말이 된다.
   *
   * 실제 판의 풍속은 2.5~6.5 m/s 다 (stages.ts · endless.ts). 그 구간에서 각이 골고루
   * 벌어져야 눈금이 된다 — 0.19에서는 2 m/s가 -50°, 6 m/s가 -6°로 아래쪽에 몰려 있었다.
   * 0.24면 2 m/s -44° · 4 m/s -17° · 5 m/s 이상 수평이다 (렌더 프로브로 실측).
   */
  liftPerSpeed: 0.24,
  liftMax: 1.25,
  /** 무풍일 때 늘어진 각 (rad, 아래쪽) */
  slack: -1.25,
  /** 펄럭임 진폭 (m). 풍속에 비례해 커진다. */
  flutter: 0.12,
  /** 이 풍속(m/s)에서 펄럭임이 최대 */
  flutterFull: 3,
} as const

/**
 * 궤적 알파 밴드 수. 세그먼트마다 stroke를 부르면 화살 하나당 프레임당 47회가 나가고,
 * globalAlpha<1 에서 round lineCap이 관절마다 겹쳐 이중 블렌딩으로 선이 마디져 보인다.
 * 밴드로 묶어 폴리라인 하나씩만 그린다 (effects.ts의 유령 궤적이 이미 쓰는 방식).
 */
const TRAIL_BANDS = 4

export interface Renderer {
  resize(): void
  /**
   * hud는 game/ui 레이어의 상태다 (훈련치·음소거). World(=sim)에 넣지 않고 인자로 받는다 (A1).
   * 같은 객체를 매 프레임 제자리에서 갱신해 넘긴다 — 프레임당 할당 0 (A5).
   */
  draw(w: World, alpha: number, dtReal: number, hud: HudState): void
  dispose(): void
}

interface RendererX extends Renderer {
  canvas: HTMLCanvasElement
  /** 지금 DPR 상한 — 폰이면 낮게 시작하고, 느리면 한 단계씩 내린다 (형 11-10: 컴퓨터는 매끄러운데 폰은 늘 버벅) */
  dprCap: number
  /** 이 가운데값(ms)보다 느리면 DPR 을 내린다 */
  slowMs: number
  /** DPR 을 이 아래로는 안 내린다 · 느린 묶음이 이만큼 잇달아야 내린다 (한 번 버벅인 것으로 흐려지지 않게) */
  dprFloor: number
  slowRuns: number
  slowSeen: number
  /** 프레임 간격(ms) 모음 · 60개마다 가운데값을 본다 */
  gaps: number[]
  ctx: CanvasRenderingContext2D
  cam: Camera
  fx: Fx
  far: Float32Array
  near: Float32Array
  stars: Float32Array
  faint: Float32Array
  pines: Float32Array
  clouds: Float32Array
  tufts: Float32Array
  grad: CanvasGradient | null
  gradH: number
  /** 그라디언트를 구운 하늘의 이름. 장이 바뀌면 다시 굽는다 (프레임당 할당 0, A5). */
  gradSky: string
  dead: boolean
}

function bakeRidge(base: number, amp: number, freq: number, seed: number): Float32Array {
  const tab = new Float32Array(RIDGE_N)
  for (let i = 0; i < RIDGE_N; i++) {
    tab[i] = base + valueNoise((RIDGE_X0 + i * RIDGE_STEP) * freq, seed) * amp
  }
  return tab
}

function drawRidge(
  ctx: CanvasRenderingContext2D, cam: Camera,
  tab: Float32Array, parallax: number, color: string,
): void {
  const step = cam.w / BG.segments
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, cam.h)
  for (let i = 0; i <= BG.segments; i++) {
    const sx = i * step
    // 원경일수록 월드 좌표를 덜 반영해 느리게 흐른다
    const u = (screenToWorldX(cam, sx) * parallax - RIDGE_X0) / RIDGE_STEP
    const j = u < 0 ? 0 : u > RIDGE_N - 2 ? RIDGE_N - 2 : u | 0
    const f = u - j < 0 ? 0 : u - j > 1 ? 1 : u - j
    const h = lerp(tab[j] ?? 0, tab[j + 1] ?? 0, f)
    ctx.lineTo(sx, worldToScreenY(cam, h))
  }
  ctx.lineTo(cam.w, cam.h)
  ctx.closePath()
  ctx.fill()
}

/** 채운 타원 하나. 띠를 바깥부터 겹쳐 그리면 그게 곧 과녁의 링이 된다. */
function band(
  ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string,
): void {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

/** 마름모 하나. 관통 과녁의 실루엣 — 색을 못 봐도 "얘는 뚫린다"가 모양으로 읽힌다. */
function diamond(
  ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string,
): void {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - ry)
  ctx.lineTo(x + rx, y)
  ctx.lineTo(x, y + ry)
  ctx.lineTo(x - rx, y)
  ctx.closePath()
  ctx.fill()
}

/**
 * 화약 상자 (TargetKind 'barrel') — **과녁이 아니라 판에 놓인 물건이다.**
 *
 * 형: "터지는 과녁을 따로 만들지 말고 다이너마이트상자나 딱봐도 폭발물인 상자들 만들어서
 *      그거 맞히면 터지게 만들어야 하지 않냐? 그건 과녁으로 안치고 말이야."
 *
 * 그래서 링(과녁의 문법)을 **한 겹도 안 그린다.** 대신 셋으로 "터지는 궤짝"을 만든다:
 *   ① 네모난 나무 궤짝 — 원과 실루엣이 달라서 멀리서도 과녁이 아님이 읽힌다
 *   ② 대각선 두 줄(널판) + 테두리 — 나무라는 재질
 *   ③ 위로 뻗은 짧은 도화선과 불씨 — 위험색(threat)은 여기 한 점에만
 * 색을 새로 만들지 않는다 (GDD 8장): 나무는 활 색(bow), 불씨는 경고색(threat)이다.
 */
function drawBarrel(
  ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number,
): void {
  // ★ 그림이 있으면 그림이다 (render/foeart.ts) — 쇠테 두른 궤짝에 불꽃 표식과 타는 심지.
  if (drawPropArt(ctx, 'crate', x, y, y + ry * BARREL.box)) return
  const w = rx * BARREL.box
  const h = ry * BARREL.box
  const lid = h * BARREL.lid
  const sk = w * BARREL.skew
  const top = y - h + lid

  // ── 앞면 — 어두운 나무. 여기가 궤짝의 몸이다 ──
  ctx.fillStyle = BARREL.wood
  ctx.fillRect(x - w, top, w * 2, y + h - top)
  // 널의 결 — 세로 줄 둘. 나무라는 말은 결이 한다.
  ctx.strokeStyle = BARREL.grain
  ctx.lineWidth = Math.max(1, rx * BARREL.plank)
  ctx.beginPath()
  for (const u of [-0.34, 0.34]) {
    ctx.moveTo(x + w * u, top)
    ctx.lineTo(x + w * u, y + h)
  }
  ctx.stroke()

  // ── 윗면(뚜껑) — 뒤로 물러난 사다리꼴. **이 한 면이 상자를 만든다** ──
  ctx.fillStyle = BARREL.woodLid
  ctx.beginPath()
  ctx.moveTo(x - w, top)
  ctx.lineTo(x - w + sk, y - h)
  ctx.lineTo(x + w - sk, y - h)
  ctx.lineTo(x + w, top)
  ctx.closePath()
  ctx.fill()

  // ── 쇠테 둘 — 가로로 두른 띠. 묶여 있다는 표시다 ──
  ctx.fillStyle = BARREL.iron
  const bw = h * BARREL.bandW
  for (const u of [-BARREL.bandAt, BARREL.bandAt]) {
    ctx.fillRect(x - w, y + h * u - bw / 2, w * 2, bw)
  }
  // 징 — 띠 양 끝에 넷. 작은 점 넷이 쇠붙이를 만든다.
  ctx.fillStyle = BARREL.ironDark
  const rr = Math.max(1, rx * BARREL.rivet)
  for (const u of [-BARREL.bandAt, BARREL.bandAt]) {
    for (const s2 of [-0.82, 0.82]) {
      ctx.beginPath()
      ctx.arc(x + w * s2, y + h * u, rr, 0, TAU)
      ctx.fill()
    }
  }

  // ── 붉은 인장 — 火. 안에 든 것이 여기서 읽힌다 ──
  const sr = w * BARREL.seal
  ctx.fillStyle = BARREL.seal2
  ctx.beginPath()
  ctx.arc(x, y + h * 0.02, sr, 0, TAU)
  ctx.fill()
  // 글자는 너무 작으면 먼지가 된다 — 그때는 인장만 남긴다.
  if (sr >= 7) {
    ctx.fillStyle = '#f6efdd'
    // 명조 — 캔버스의 큰 글자와 같은 스택이어야 한 화면으로 읽힌다 (render/hud.ts).
    ctx.font = `700 ${Math.round(sr * 1.5)}px "Gowun Batang","Apple SD Gothic Neo","Batang",serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('火', x, y + h * 0.04)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  // ── 테두리 — 궤짝의 모서리 ──
  ctx.strokeStyle = BARREL.grain
  ctx.lineWidth = Math.max(1, rx * BARREL.edge)
  ctx.strokeRect(x - w, top, w * 2, y + h - top)

  // ── 도화선 + 불씨 — 지금 위험하다는 말 ──
  ctx.strokeStyle = THEME.threat
  ctx.lineWidth = Math.max(1, rx * BARREL.fuse)
  ctx.beginPath()
  ctx.moveTo(x + w * 0.1, y - h)
  ctx.quadraticCurveTo(x + w * 0.7, y - h * BARREL.fuseUp, x + w * 0.2, y - h * BARREL.fuseTop)
  ctx.stroke()
  ctx.fillStyle = THEME.threat
  ctx.beginPath()
  ctx.arc(x + w * 0.2, y - h * BARREL.fuseTop, Math.max(1.2, rx * BARREL.spark), 0, TAU)
  ctx.fill()
}

/**
 * 과녁을 지면에 세운 기둥. 낮게 놓인 과녁만 — 높이 뜬 건 매달린 것이다.
 * 아주 어둡게 긋는다. **있는 줄 모를 만큼**이어야 조준을 방해하지 않는다 (GDD 7장 절제).
 */
function drawPost(
  ctx: CanvasRenderingContext2D, cam: Camera, w: World, x: number, y: number, wx: number, wy: number, r: number,
): void {
  // 기둥의 높이는 **땅에서** 잰다 — 언덕 위의 과녁은 언덕 위에 세운 것이다 (sim/terrain.ts).
  const g = groundAt(w.stage, wx)
  if (wy - g > DRAW.postMaxY) return
  const gy = worldToScreenY(cam, g)
  if (gy <= y + r) return
  // 받침은 나무 장대다 (render/foeart.ts). 굵기는 과녁 크기를 따르되 너무 가늘어지지 않게.
  if (drawPoleArt(ctx, x, y + r * 0.6, gy, Math.max(5, r * 0.22))) return
  ctx.strokeStyle = THEME.prop
  ctx.lineWidth = DRAW.postW
  ctx.beginPath()
  ctx.moveTo(x, y + r)
  ctx.lineTo(x, gy)
  ctx.stroke()
}

/**
 * 이동 과녁이 오갈 구간. **리드 샷은 예측이지 반사신경이 아니다** — 어디까지 가는지
 * 미리 보이지 않으면 첫 발은 언제나 운이다. 양끝에 짧은 마개를 찍어 구간의 끝을 못박는다.
 */
function drawRail(ctx: CanvasRenderingContext2D, cam: Camera, t: Target): void {
  if (t.kind !== 'moving') return
  const ax = t.ampX
  const ay = t.ampY
  if (ax === 0 && ay === 0) return
  const x0 = worldToScreenX(cam, t.baseX - ax)
  const y0 = worldToScreenY(cam, t.baseY - ay)
  const x1 = worldToScreenX(cam, t.baseX + ax)
  const y1 = worldToScreenY(cam, t.baseY + ay)

  // 레일도 그림이다 — 쇠마구리를 씌운 나무 가로대. 그림이 길쭉해서 짧은 레일에서는 굵기를 하한(railArtPx)이 정한다.
  if (drawLongArt(ctx, 'prop-rail', x0, y0, x1, y1, 1, false, 1, DRAW.railArtPx)) return
  ctx.globalAlpha = DRAW.railAlpha
  ctx.strokeStyle = THEME.prop
  ctx.lineWidth = DRAW.railW
  ctx.lineCap = 'butt'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()

  // 끝 마개 — 진행 방향과 직각으로 짧게.
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len > 1) {
    const nx = (-dy / len) * DRAW.railCapPx
    const ny = (dx / len) * DRAW.railCapPx
    ctx.beginPath()
    ctx.moveTo(x0 - nx, y0 - ny)
    ctx.lineTo(x0 + nx, y0 + ny)
    ctx.moveTo(x1 - nx, y1 - ny)
    ctx.lineTo(x1 + nx, y1 + ny)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/**
 * 돌진 과녁에서 궁수까지 남은 거리를 잇는 선.
 *
 * **얼마나 남았는지가 보여야 판단이 성립한다.** 다른 과녁을 먼저 정리할지, 지금 저걸 쏠지 —
 * 그 판단이 이 메커닉의 전부인데, 남은 거리를 눈대중으로만 재게 하면 판단이 아니라 도박이 된다.
 * 가까워지면 위험색으로 깜빡인다.
 */
function drawThreatLine(
  ctx: CanvasRenderingContext2D, cam: Camera, w: World, t: Target, x: number, y: number,
): void {
  const dist = t.x - w.archer.x
  const near = dist < DRAW.threatNear
  const ax = worldToScreenX(cam, w.archer.x)
  const ay = worldToScreenY(cam, w.archer.y)
  // 시계는 sim tick 이다. 실시간을 쓰면 리플레이에서 다른 그림이 나온다 (A1).
  const pulse = near ? 0.35 + 0.65 * Math.abs(Math.sin(w.tick * w.dt * DRAW.threatPulseHz * TAU)) : 1
  ctx.globalAlpha = DRAW.threatLineAlpha * pulse
  ctx.strokeStyle = near ? THEME.threat : THEME.threatDim
  ctx.lineWidth = DRAW.threatLineW
  ctx.lineCap = 'butt'
  ctx.beginPath()
  ctx.moveTo(ax, ay)
  ctx.lineTo(x, y)
  ctx.stroke()
  ctx.globalAlpha = 1
}

/**
 * ★ 그리는 순서는 엄격하다 (2026-09-20, 형: "우선순위는 밖에있는 투사체 > 적군 > 건물 > 건물속 궁수 이런식의 순서가 엄격해야해").
 *   그래서 두 번 돈다: inside = true 는 **창 안의 사수만** (건물의 앞면보다 먼저), false 는 그 밖의 전부 (건물보다 나중).
 *   예전엔 한 번에 다 그리고 창틀을 맨 나중에 얹어서, 건물 앞을 지나는 매·군졸·화약궤가 창틀에 덮였다.
 */
function drawTargets(
  ctx: CanvasRenderingContext2D, cam: Camera, w: World, alpha: number, fx: Fx, inside: boolean,
): void {
  for (let i = 0; i < w.targets.length; i++) {
    const t = w.targets[i]
    if (t === undefined || !t.alive) continue
    if ((t.kind === 'archer' && (t.look === 1 || t.look === 2) && windowOf(t) !== null) !== inside) continue
    const wy = lerp(t.py, t.y, alpha)
    const x = worldToScreenX(cam, lerp(t.px, t.x, alpha))
    const y = worldToScreenY(cam, wy)
    const r = t.r * cam.scale
    if (r < 0.5) continue

    // ── 사냥감 (2026-09-20, sim/target.ts ANIMAL_LOOK) — 받침도 레일도 링도 없다. 산 것은 제 발로 다닌다 ──
    if (t.look >= ANIMAL_LOOK && t.kind !== 'archer' && t.kind !== 'boss') {
      const gy = worldToScreenY(cam, groundAt(w.stage, t.baseX))
      if (t.look === 23) {
        // 잉어 — **물 밖에 있을 때만** 보인다 (땅 아래는 화살도 못 간다). 연못은 잉어 앞에 얹는다: 물에서 솟는다.
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 0, cam.w, gy)
        ctx.clip()
        // 오를 때는 머리가 위, 떨어질 때는 몸이 돌아 머리가 아래로 간다.
        const fall = clamp(-t.vy / HUNT.carpTiltAt, -1, 1)
        drawAnimalArt(ctx, 23, x, y, r, false, true, (fall + 1) * 0.5 * HUNT.carpTilt)
        ctx.restore()
        drawPondArt(ctx, worldToScreenX(cam, t.baseX), gy, r * HUNT.pondW)
      } else {
        // 걷는 짐승은 **간 거리**로 발을 바꾼다 (척후와 같은 규칙 — 디딘 발이 안 미끄러진다). 꿩은 시계로 날개를 친다.
        const moving = Math.abs(t.vx) > HUNT.walkAt
        const frameB = t.look === 22
          ? Math.sin(w.elapsed * HUNT.flapHz * TAU + t.id) > 0
          : moving && Math.floor(t.x / (t.look === 20 ? HUNT.hareStep : HUNT.deerStep)) % 2 === 0
        // 서 있는 놈은 나를 본다 (왼쪽). 움직이는 놈은 가는 쪽을 본다.
        drawAnimalArt(ctx, t.look, x, y, r, frameB, moving ? t.vx < 0 : true, 0)
      }
      ctx.globalAlpha = 1
      continue
    }

    // 받침은 과녁보다 먼저. 나중에 그리면 링 위로 선이 지나간다.
    if (!t.falling) {
      if (sceneHooks?.ownStand !== true) drawRail(ctx, cam, t)
      if ((t.kind === 'static' || t.kind === 'pierceable') && sceneHooks?.ownStand !== true) drawPost(ctx, cam, w, x, y, t.x, wy, r)
      if ((t.kind === 'charger' || t.kind === 'boss') && sceneHooks?.noThreat !== true) drawThreatLine(ctx, cam, w, t, x, y)
    }

    // 맞은 순간 눌렸다 부푼다 (HOOK ★6-2). 즉사한 과녁은 여기 안 오므로(alive false)
    // 그쪽 몫은 effects.ts가 파열 링으로 대신 그린다 — 여기서 눌리는 건 살아남는 과녁,
    // 즉 낙하 중인 공중 과녁과 관통 과녁뿐이다.
    // ★ 반환값은 공유 스크래치라 **다음 호출 전에** 다 읽는다 (A5).
    const sq = targetSquash(fx, t.id)
    const rx = r * sq.sx
    const ry = r * sq.sy
    if (sceneHooks?.target !== undefined && sceneHooks.target(ctx, cam, w, t, x, y, rx, ry)) {
      ctx.globalAlpha = 1
      continue
    }

    // 맞아서 떨어지는 중인 과녁은 이미 죽은 것이다. 아직 살아 있는 것과 헷갈리면 안 된다.
    if (t.falling) ctx.globalAlpha = 0.55

    if (t.kind === 'aerial') {
      // 매달린 등불 — 줄과 후광. 후광이 "떨어질 수 있는 것"이라고 말한다.
      // 줄도 그림이다 — 삼줄과 쇠갈고리 (위에서 아래로).
      if (!drawLongArt(ctx, 'prop-rope', x, y - ry - DRAW.aerialStem * cam.scale, x, y - ry * 0.86, 1, false, 1, 3)) {
      ctx.strokeStyle = THEME.accentDim
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, y - ry)
      ctx.lineTo(x, y - ry - DRAW.aerialStem * cam.scale)
      ctx.stroke()
      }
      if (!t.falling) {
        ctx.strokeStyle = THEME.accent
        for (let h = 1; h <= DRAW.haloRings; h++) {
          ctx.globalAlpha = DRAW.haloAlpha / h
          const k = 1 + DRAW.haloStep * h
          ctx.beginPath()
          ctx.ellipse(x, y, rx * k, ry * k, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.globalAlpha = 1
      }
    }

    if (t.kind === 'archer') {
      // ── 적 궁수 (docs/RUN.md 6장) — 과녁이 아니라 **사람 실루엣**이어야 한다 ──
      // windup(당김 예고) 동안 활이 당겨지고 색이 달아오른다. 예고 없는 피해는 없다.
      const wind = P.enemy.windup
      const f = t.fireAt > 0
        ? clamp01(1 - (t.fireAt - w.elapsed) / wind)
        : 0
      const drawF = w.elapsed >= t.fireAt - wind ? f : 0
      const hot = drawF > 0
      const bodyCol = hot ? THEME.threat : THEME.threatDim

      // ── 조준선 — **나를 향한다.** 적의 몸도 활도 이 축 위에 선다 (render/foe.ts) ──
      // 형의 반려("활 똑바로 좀 잡고 쏘게"): 예전 적의 활은 몸 옆(-x)에 못박혀 있어서
      // 내가 어디 있든 왼쪽을 겨눴다. 이제 방향은 하나뿐이다 — 나.
      const meX = worldToScreenX(cam, w.archer.x)
      const meY = worldToScreenY(cam, w.archer.y)
      const aLen = Math.hypot(meX - x, meY - y) || 1
      const aimX = (meX - x) / aLen
      const aimY = (meY - y) / aLen

      // 조준선 예고 — 당김이 깊어질수록 또렷해진다. "곧 저기서 날아온다"를 먼저 보여준다.
      if (hot) {
        ctx.globalAlpha = 0.22 * drawF
        ctx.strokeStyle = THEME.threat
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(meX, meY)
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      // ── 창문의 사수 (look 1·2) ──
      //   건물은 여기서 짓지 않는다. render/buildings.ts가 판 시작에 한 번 세운다.
      //   형의 반려 "적군이 죽었는데 건물은 왜 없어져"의 뿌리가 여기였다 — 벽을 적이
      //   들고 있었으니 적이 죽으면 벽도 같이 사라졌다. 이제 여기는 **사람만** 그린다.
      if (t.look === 1 || t.look === 2) {
        const win = windowOf(t)
        // 숨은 사수(look 2)의 창은 그냥 빈 창이다 — 덧창이 아니라 부재(不在)가 은신이다.
        if (win !== null && !(t.look === 2 && t.hidden)) {
          const wx = worldToScreenX(cam, win.cx)
          const wy2 = worldToScreenY(cam, win.cy)
          const whw = win.hw * cam.scale
          const whh = win.hh * cam.scale
          // 상반신만 — 창턱 아래는 클립이 자른다. 세상에 하반신을 내놓는 저격수는 없다.
          // 활과 활팔은 클립 밖이라 창밖으로 내민 활이 된다 (foe.ts).
          // ★ 사수는 **제 자리(sim 의 y)** 에 서고 창은 그보다 위에 달려 있다 (buildings.ts CELL.lift) — 창턱이 허리 아래를 자르고
          //   머리 위로는 창이 넉넉히 빈다. 예전엔 창의 중심에 세워서 무릎까지 보이고 상투가 윗틀에 닿았다.
          // 건물 속의 사수는 **활과 팔까지** 창 안에 갇힌다 — 예전엔 활이 클립 밖이라 벽 위에 그려졌다 (건물 > 건물 속 궁수).
          ctx.save()
          ctx.beginPath()
          ctx.rect(wx - whw, wy2 - whh, whw * 2, whh * 2)
          ctx.clip()
          drawFoeArcher(ctx, wx, y, rx, ry, aimX, aimY, drawF, bodyCol, t.armored, false, null, t.bounty)
          ctx.restore()
          // 창의 사수는 젖히지 않는다(창틀이 자른다) — 번쩍임만.
          drawFlash(ctx, wx, y, rx, targetFlinch(fx, t.id))
          // 체력 바 — 창 위. 숨어 있으면 바도 없다 (없는 것은 잴 수 없다).
          drawHpBar(ctx, wx, wy2 - whh - 12, Math.max(26, rx * 1.4), t.hpMax > 0 ? t.hp / t.hpMax : 0)
        }
        ctx.globalAlpha = 1
        continue
      }
      // ── 매 (look 3) — 드론이 있던 자리 (2026-09-10, 형: "드론말고 아마 새같은게 좋을거 같다.
      //    고려나 조선 시대쯤으로 생각하고 있는데 그거에 맞게 다좀 고쳐봐봐") ──
      //
      //    드론은 이 세계의 것이 아니었다. 매사냥(放鷹)은 고려·조선의 것이고, **매를 부려 위에서
      //    돌을 떨어뜨리는 것**이면 하늘의 위협이 시대 안으로 들어온다. 판정은 그대로다 —
      //    바뀐 건 그림과 날아오는 것뿐이다 (sim/types.ts EnemyShot.look).
      if (t.look === 3) {
        drawFalcon(ctx, w, t, x, y, rx, ry, hot ? THEME.threat : bodyCol, hot)
        drawHpBar(ctx, x, y - ry * 0.9 - 14, Math.max(26, rx * 1.4), t.hpMax > 0 ? t.hp / t.hpMax : 0)
        ctx.globalAlpha = 1
        continue
      }
      // ── 총통수(銃筒手) — 승자총통을 든 군졸 (look 5, 2026-09-11) ──
      //    형: "항상 새로움을 줄 수 있도록 다양한 적군들 만들어놓도록해."
      //    곧고 빠른 탄환을 쏜다 — **산 방패가 잘 듣는** 적이다.
      if (t.look === 5) {
        const fl2 = targetFlinch(fx, t.id)
        if (fl2 > 0) {
          ctx.save()
          ctx.translate(x, y + ry)
          ctx.rotate(FLINCH.lean * fl2 * fl2)
          ctx.translate(-x, -(y + ry))
        }
        drawFoeGunner(ctx, x, y, rx, ry, aimX, aimY, drawF, bodyCol, t.armored, true, null)
        if (fl2 > 0) ctx.restore()
        drawFlash(ctx, x, y, rx, fl2)
        drawHpBar(ctx, x, y - ry * 0.22 - rx * 0.92 - 12, Math.max(26, rx * 1.4), t.hpMax > 0 ? t.hp / t.hpMax : 0)
        ctx.globalAlpha = 1
        continue
      }
      // ── 투석군(投石軍) — 무릿매로 **넘겨 던진다** (look 6, 2026-09-11) ──
      //    돌이 방패 위를 넘어온다 (sim/target.ts fireOne 의 높은 호). 답은 환도이거나
      //    던지기 전에 눕히는 것이다. 머리 위에서 도는 돌이 이 적의 서명이다.
      if (t.look === 6) {
        const fl2 = targetFlinch(fx, t.id)
        // 도는 위상 — sim 의 시계에서 온다 (A1). 예고가 깊어질수록 빨리 돈다.
        const spin = w.elapsed * SLING_HZ * TAU * (1 + drawF * 2) + t.id * 1.7
        if (fl2 > 0) {
          ctx.save()
          ctx.translate(x, y + ry)
          ctx.rotate(FLINCH.lean * fl2 * fl2)
          ctx.translate(-x, -(y + ry))
        }
        drawFoeSlinger(ctx, x, y, rx, ry, aimX, aimY, drawF, spin, bodyCol, t.armored, true, null)
        if (fl2 > 0) ctx.restore()
        drawFlash(ctx, x, y, rx, fl2)
        drawHpBar(ctx, x, y - ry * 0.22 - rx * 1.4 - 12, Math.max(26, rx * 1.4), t.hpMax > 0 ? t.hp / t.hpMax : 0)
        ctx.globalAlpha = 1
        continue
      }
      // ── 화차(火車) — 신기전을 부채꼴로 쏘는 수레 (look 4, 2026-09-10) ──
      if (t.look === 4) {
        drawHwacha(ctx, w, t, x, y, rx, ry, bodyCol, drawF, hot)
        drawHpBar(ctx, x, y - ry * 1.15 - 14, Math.max(26, rx * 1.4), t.hpMax > 0 ? t.hp / t.hpMax : 0)
        ctx.globalAlpha = 1
        continue
      }

      // ── 들판 궁수 (look 0) — 나를 향해 몸을 돌리고 활을 쥔다 (render/foe.ts) ──
      // 맞으면 **움찔한다** — 발을 축으로 뒤(+x)로 젖혀졌다 돌아온다 (2026-09-10, 형: "때리면 아파하거나").
      const fl = targetFlinch(fx, t.id)
      if (fl > 0) {
        ctx.save()
        ctx.translate(x, y + ry)
        ctx.rotate(FLINCH.lean * fl * fl)
        ctx.translate(-x, -(y + ry))
      }
      drawFoeArcher(ctx, x, y, rx, ry, aimX, aimY, drawF, bodyCol, t.armored, true, null, t.bounty)
      if (fl > 0) ctx.restore()
      drawFlash(ctx, x, y, rx, fl)

      // 체력 바 — 머리 위 (형: "전부 바 형태로").
      drawHpBar(
        ctx, x, y - ry * 0.22 - rx * 0.92 - 12,
        Math.max(26, rx * 1.4), t.hpMax > 0 ? t.hp / t.hpMax : 0,
      )
    } else if (t.kind === 'boss') {
      // ★ 보스 = 눈알귀신 (형: "빨간 원이 둥실둥실 다가오는 건 말이 안 되잖아. 눈알귀신이라도").
      //   너덜너덜한 귀신 몸뚱이 + 위쪽의 거대한 눈알 하나. 눈알은 **약점 히트박스 그 자리**다 —
      //   동공이 궁수를 계속 노려보니 "눈을 쏘라"는 말이 필요 없다.
      // 급소 자리는 몸마다 다르다 (sim/target.ts bossWeakSpot) — sim 이 보는 그 자리를
      // 그대로 읽는다. 두 벌로 두면 언젠가 갈라지고, 갈라지는 날 "맞았는데 안 맞았다"가 된다.
      const ws2 = bossWeakSpot(t.look)
      const hy = y - ry * ws2.up
      const hr = Math.max(4, rx * ws2.r)

      // ── 몸 ── 유령 계열(0~3)은 여기서, 2026-09-10 에 선 넷(거인·구미호·장승·저승사자)은
      //         render/bosses.ts 에서 그린다. 실루엣이 통째로 다르면 한 함수에 못 담는다.
      // ★ 몸은 **그림**이다 (2026-09-20, render/bossart.ts). 그림의 눈구멍을 급소(x, hy)에 못 박고
      //   발밑까지의 거리로 크기를 정한다. 그림이 아직 안 떴거나 헤드리스면 아래 벡터 몸이 선다.
      const footY2 = t.look >= 4 ? worldToScreenY(cam, t.baseY - t.r) : y + ry * 1.1
      const swing = t.look >= 4 ? Math.sin(w.elapsed * P.target.bossStepFreq * TAU) : Math.sin(w.elapsed * 1.7)
      // 구미호는 **옆으로 달려온다** — 급소(눈)가 몸 앞에 있다 (sim bossWeakSpot 의 fwd). 쏘기 직전에는 덮치는 컷.
      const eyeX = x + rx * ws2.fwd
      const foxWind = P.enemy.windup
      const foxAtk = t.look === 5 && t.fireAt > 0 ? clamp01(1 - (t.fireAt - w.elapsed) / foxWind) : 0
      const art = t.look === 5
        ? (drawFoxArt(ctx, eyeX, hy, rx, swing, foxAtk) || drawBossArt(ctx, t.look, x, hy, footY2, swing))
        : drawBossArt(ctx, t.look, x, hy, footY2, swing)
      if (art) {
        // 그림이 몸이다 — 벡터 몸은 안 그린다.
      } else if (t.look >= 4) {
        // 발이 닿는 지면의 화면 y — 걷는 놈은 여기에 발을 붙인다 (형: "왜 다 둥실둥실 떠다니냐").
        // baseY 는 몸 중심의 기준 높이라 거기서 반경을 빼면 그게 곧 발밑이다.
        drawNewBossBody(ctx, w, t, x, y, rx, ry, footY2)
      } else {
        // 몸 — 어두운 덩어리. 밑단은 흘러내리는 세 겹 자락 (유령의 문법).
        ctx.fillStyle = THEME.threatDim
        ctx.beginPath()
        ctx.moveTo(x - rx, y)
        ctx.quadraticCurveTo(x - rx, y - ry * 1.05, x, y - ry * 1.1)
        ctx.quadraticCurveTo(x + rx, y - ry * 1.05, x + rx, y)
        // 자락 — 아래로 갈수록 파도친다. 시간은 sim elapsed (A1: 렌더는 읽기만).
        const wob = Math.sin(w.elapsed * 1.7) * ry * 0.08
        ctx.quadraticCurveTo(x + rx * 0.72, y + ry * 1.1 + wob, x + rx * 0.5, y + ry * 0.7)
        ctx.quadraticCurveTo(x + rx * 0.25, y + ry * 1.15 - wob, x, y + ry * 0.75)
        ctx.quadraticCurveTo(x - rx * 0.25, y + ry * 1.1 + wob, x - rx * 0.5, y + ry * 0.72)
        ctx.quadraticCurveTo(x - rx * 0.75, y + ry * 1.12 - wob, x - rx, y)
        ctx.closePath()
        ctx.fill()

        // ── 변종별 몸치장 — 실루엣이 달라야 '또 그놈'이 아니다 (형: "소스 재활용이 보인다"). ──
        if (t.look === 1) {
          // 갑주귀신 — 몸을 금속 판 세 장이 두른다. 이음매가 '판금'을 만든다.
          ctx.fillStyle = '#7e93a6'
          ctx.beginPath()
          ctx.moveTo(x - rx * 0.95, y + ry * 0.1)
          ctx.lineTo(x - rx * 0.6, y - ry * 0.85)
          ctx.lineTo(x + rx * 0.6, y - ry * 0.85)
          ctx.lineTo(x + rx * 0.95, y + ry * 0.1)
          ctx.lineTo(x + rx * 0.55, y + ry * 0.75)
          ctx.lineTo(x - rx * 0.55, y + ry * 0.75)
          ctx.closePath()
          ctx.fill()
          ctx.strokeStyle = THEME.targetBand
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.moveTo(x - rx * 0.75, y - ry * 0.25)
          ctx.lineTo(x + rx * 0.75, y - ry * 0.25)
          ctx.moveTo(x - rx * 0.8, y + ry * 0.25)
          ctx.lineTo(x + rx * 0.8, y + ry * 0.25)
          ctx.stroke()
          // 리벳 — 판금의 서명.
          ctx.fillStyle = THEME.targetBand
          for (const [px2, py2] of [[-0.6, -0.55], [0.6, -0.55], [-0.7, 0.5], [0.7, 0.5]] as const) {
            ctx.beginPath()
            ctx.arc(x + rx * px2, y + ry * py2, 2.2, 0, TAU)
            ctx.fill()
          }
        } else if (t.look === 3) {
          // ── 폭주귀신 — 혜성처럼 타오르며 온다. 잔상·화염 갈기·찢어진 아가리. ──
          // ① 잔상 두 벌 — 몸이 못 따라오는 속도. 뒤(+x)로 갈수록 옅어진다.
          for (let g2 = 1; g2 <= 2; g2++) {
            ctx.globalAlpha = g2 === 1 ? 0.28 : 0.13
            ctx.fillStyle = THEME.threatDim
            ctx.beginPath()
            ctx.ellipse(x + rx * (0.55 + g2 * 0.55), y + ry * 0.05, rx * (1 - g2 * 0.18), ry * (0.92 - g2 * 0.14), 0, 0, TAU)
            ctx.fill()
          }
          ctx.globalAlpha = 1
          // ② 불꽃 갈기 — 몸 뒤로 찢어지는 세 가닥 화염 자락. 박동은 sim elapsed (A1).
          const lick = Math.sin(w.elapsed * 9) * ry * 0.1
          ctx.fillStyle = '#ff9a45'
          for (let g2 = 0; g2 < 3; g2++) {
            const fy = y - ry * 0.45 + g2 * ry * 0.42
            const fl = rx * (1.05 - g2 * 0.15)
            ctx.globalAlpha = 0.8 - g2 * 0.2
            ctx.beginPath()
            ctx.moveTo(x + rx * 0.55, fy - ry * 0.1)
            ctx.quadraticCurveTo(x + rx * 0.9 + fl * 0.5, fy + lick * (g2 % 2 === 0 ? 1 : -1), x + rx * 0.8 + fl, fy)
            ctx.quadraticCurveTo(x + rx * 0.9 + fl * 0.5, fy + ry * 0.12, x + rx * 0.55, fy + ry * 0.12)
            ctx.closePath()
            ctx.fill()
          }
          ctx.globalAlpha = 1
          // ③ 이빨 — 몸 앞자락(-x)의 찢어진 아가리. 위협은 표정이 절반이다.
          ctx.fillStyle = THEME.target2
          const my = y + ry * 0.34
          ctx.beginPath()
          ctx.moveTo(x - rx * 0.88, my)
          for (let g2 = 0; g2 < 4; g2++) {
            const tx2 = x - rx * (0.88 - g2 * 0.19)
            ctx.lineTo(tx2 + rx * 0.09, my + ry * 0.16)
            ctx.lineTo(tx2 + rx * 0.19, my)
          }
          ctx.closePath()
          ctx.fill()
        }

      }

      // ── 눈알 = 약점. 뜨고 감는다 (sim Target.weak) · 멈추면(stagger) 활짝 뜬다 ──
      //   2026-09-10 (형: "약점 공략하는 맛도 없고"). 예전엔 3.7초마다 장식으로 깜빡였다.
      //   이제 눈꺼풀은 sim 의 사실이다 — 감긴 눈에 쏜 화살은 몸통샷이다. 렌더는 읽기만 한다.
      const stag = t.stagger > 0
      // 몸이 여덟이어도 **푸는 법은 넷**이다 (sim/target.ts bossGrammar). look 숫자를 여기서
      // 다시 해석하면 보스를 늘릴 때마다 if 가 세 군데씩 늘어난다.
      const gram = bossGrammar(t.look)
      const open = stag ? 1 : t.weak
      // 비틀거림 — 몸이 좌우로 떨린다. 넘어진 폭주귀신은 기울어 눕는다 (y 는 sim 이 내려앉혔다).
      const sway = stag ? Math.sin(w.elapsed * 14) * rx * 0.07 : 0
      const legKind = gram === 'leg'
      if (stag) {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(legKind ? 0.55 : 0)
        ctx.translate(-x + sway, -y)
      }
      const ax2 = worldToScreenX(cam, w.archer.x)
      const ay2 = worldToScreenY(cam, w.archer.y)
      if (t.look >= 4) {
        // ★ 2026-09-10 에 선 넷은 **제 얼굴이 있는 것들**이다 (render/bosses.ts).
        //   그 위에 공용 눈알을 얹지 않는다 (형: "왕눈이 뇌속에 들어있게 보여지고").
        //   눈꺼풀 상태(open·stag)만 넘기면 저마다의 눈이 저마다의 방식으로 감았다 뜬다.
        drawNewBossFace(ctx, t, x, y, rx, ry, eyeX, hy, hr, open, stag, ax2, ay2, art ? BOSS_EYES : null)
      } else {
      // ── 유령 넷(0~3) — **몸이 곧 눈알이다.** 여기서만 공용 큰 눈을 그린다 ──
      // 변종별 눈: 갑주(1)는 투구 틈의 가로 슬릿 · 폭주(3)는 성난 사선 · 쌍눈(2)은 작고 말갛다.
      const eyeFull = t.look === 1 ? hr * 0.5
        : t.look === 3 ? hr * 0.6
          : hr * 0.92
      // 갑주는 투구 틈이 실낱이다 — 비틀거릴 때만 열린다. 멈춘 눈은 놀라서 커진다.
      const eyeH = eyeFull * (gram === 'guard' && !stag ? 0.12 : open) * (stag ? 1.2 : 1)
      if (t.look === 1 && !art) {
        // 투구 돔 — 눈은 그 틈으로만 보인다. (그림에는 투구가 이미 있다.)
        band(ctx, x, hy - hr * 0.2, hr * 1.15, hr * 0.95, '#66788a')
      }
      if (eyeH < hr * 0.07) {
        // 감았다 — 눈꺼풀 한 줄. 지금 쏘면 몸통이다.
        ctx.strokeStyle = THEME.target2
        ctx.lineWidth = Math.max(2, hr * 0.18)
        ctx.beginPath()
        ctx.moveTo(x - hr, hy)
        ctx.lineTo(x + hr, hy)
        ctx.stroke()
      } else {
        // 몸이 그림이면 눈알도 그림이다 (bossart.ts) — 갑주귀신의 투구 틈은 빛나는 실눈이라 예전 그대로 둔다.
        if (art && t.look !== 1 && drawEyeArt(ctx, t.look === 3 ? 'berserk' : 'ghost', x, hy, hr * 1.02, eyeH / (hr * 0.92), false)) {
          // 그렸다.
        } else {
        band(ctx, x, hy, hr, eyeH, THEME.target2)
        const dl = Math.hypot(ax2 - x, ay2 - hy) || 1
        const px2 = x + ((ax2 - x) / dl) * hr * 0.34
        const py2 = hy + ((ay2 - hy) / dl) * Math.min(hr * 0.3, eyeH * 0.3)
        const iw = t.look === 2 ? hr * 0.4 : hr * 0.52
        band(ctx, px2, py2, iw, Math.min(eyeH * 0.85, iw), t.look === 2 ? '#ff9a45' : THEME.threat)
        band(ctx, px2, py2, iw * 0.5, Math.min(eyeH * 0.5, iw * 0.5), THEME.targetBand)
        // 눈빛 점 — 이게 있어야 젖은 눈알로 보인다.
        band(ctx, px2 - hr * 0.12, py2 - hr * 0.14, hr * 0.09, hr * 0.09, THEME.target2)
        if (legKind && !stag) {
          // 성난 눈두덩 — 사선 한 줄이 표정을 만든다. 넘어지면 표정도 풀린다.
          ctx.strokeStyle = THEME.threatDim
          ctx.lineWidth = Math.max(2, hr * 0.16)
          ctx.beginPath()
          ctx.moveTo(x - hr, hy - eyeH * 1.15)
          ctx.lineTo(x + hr * 0.7, hy - eyeH * 0.55)
          ctx.stroke()
        }
        }
      }
      }
      // 약점이 열렸다 — 금빛 고리가 숨 쉰다. "지금 쏴라"를 글자 없이 말한다.
      // 멈췄을 때는 굵고 빠르게, 그냥 뜬 눈은 가늘고 느리게. 폭주는 다리가 약점이라 다리에 그린다.
      if (stag || (open >= 1 && gram !== 'guard')) {
        const fast = stag
        const pulse = 0.5 + 0.5 * Math.sin(w.elapsed * (fast ? 12 : 5))
        ctx.strokeStyle = THEME.accent
        ctx.globalAlpha = fast ? 0.55 + 0.45 * pulse : 0.16 + 0.2 * pulse
        ctx.lineWidth = Math.max(2, hr * (fast ? 0.22 : 0.13))
        ctx.beginPath()
        if (legKind && !stag) {
          // 다리 구간 — 몸통 아래를 도는 넓은 호. sim 의 bossLegZone 과 같은 자리다.
          ctx.ellipse(x, y + ry * P.target.bossLegZone, rx * 0.95, ry * 0.32, 0, 0, TAU)
        } else {
          // 고리는 **급소 그 자리**에 — 구미호는 눈이 몸 앞에 있다 (eyeX).
          ctx.arc(eyeX, hy, hr * (fast ? 1.45 + 0.1 * pulse : 1.3), 0, TAU)
        }
        ctx.stroke()
        ctx.globalAlpha = 1
      }
      if (stag) {
        // 별 셋이 머리 위를 돈다 — 만화의 문법. 멈춘 것이 한눈에 읽힌다.
        for (let k = 0; k < 3; k++) {
          const a2 = w.elapsed * 5 + (k * TAU) / 3
          band(ctx, x + Math.cos(a2) * hr * 1.7, hy - hr * 1.6 + Math.sin(a2) * hr * 0.35, hr * 0.15, hr * 0.15, THEME.accent)
        }
        ctx.restore()
      }

      // 체력 바 — 눈 위. 보스의 남은 목숨이 멀리서도 한 줄로 읽힌다.
      drawHpBar(ctx, x, hy - hr - 14, Math.max(40, rx * 1.2), t.hpMax > 0 ? t.hp / t.hpMax : 0)
    } else if (t.kind === 'charger') {
      // ★ 나를 향해 **칼을 들고 달려오는 사람** (2026-08-31, 형: "척후는 비행체가 아니라
      //   칼을 들고 나에게 달려오는 사람모습이어야해").
      //
      //   예전에는 왼쪽을 가리키는 삼각형 + 꼬리 둘이었다 — 날아오는 물건의 그림이다.
      //   그런데 죽으면 sim 이 **사람 시체**를 세웠다(sim/target.ts downEvent, look 0).
      //   본 것과 남는 것이 서로 다른 종이었다. 그림 쪽을 사람으로 맞춘다 —
      //   이 게임에서 나를 향해 오는 것은 기계가 아니라 사람이어야 무섭기 때문이다.
      const dir = w.archer.x < t.x ? -1 : 1
      // 달리는 위상 — 발이 땅을 치는 주기. 시계는 sim 의 것이다 (A1: 렌더는 읽기만).
      // 그림의 컷은 **간 거리**로 넘긴다 (P.render.rusherCycleM) — 디딘 발이 땅에서 안 미끄러진다. 선 그림은 예전대로 시계다.
      const phase = w.elapsed * P.render.rusherCadence * TAU + t.id * 1.3
      const stride = (-dir * t.x / P.render.rusherCycleM) * TAU
      // 발밑은 sim 의 몸 중심이 아니라 **땅**에서 잰다 — 몸이 오르내려도 발은 땅에 있다.
      const soleY = worldToScreenY(cam, groundAt(w.stage, t.x))
      // (속도선은 걷었다 — 달리는 그림 뒤에 그은 두 줄은 만화 스티커였다. 빠르다는 건 달리는 컷이 말한다.)
      drawFoeRusher(ctx, x, y, rx, ry, dir, phase, THEME.threat, stride, soleY)
    } else if (
      // ★ 과녁은 **그림**이다 (2026-09-20, render/foeart.ts) — 짚 과녁 · 마름모 널판 · 보급(화살 묶음) · 회복(약 호리병),
      //   그리고 공중 과녁은 **등(燈)** 이다 (깨지는 소리가 나는 그 물건). 판정 타원에 맞춰 늘려 얹으므로 눌림도 그대로다.
      //   너무 작아 링이 뭉개지는 크기(ringMinPx)와 화약궤는 아래 가지가 맡는다. 그림이 안 떴으면 아래 선 그림이 선다.
      t.kind !== 'barrel' && r >= DRAW.ringMinPx && drawTargetArt(
        ctx,
        t.kind === 'bonus' ? (t.healGive > 0 ? 'heal' : 'supply')
          : t.kind === 'pierceable' ? 'pierce'
            : t.kind === 'aerial' ? 'lantern' : 'static',
        x, y, rx, ry,
      )
    ) {
      // 그림이 섰다.
    } else if (t.kind === 'bonus') {
      // 보급 — 무엇을 주는지 그림이 말한다 (형: "화살인지 체력인지 확실히").
      //  · 기력: 초록 원 + 십자 (치료의 문법)
      //  · 화살: 청록 원 + 화살 픽토그램 (촉·깃까지)
      const isHeal = t.healGive > 0
      const col = isHeal ? '#7fd88a' : THEME.bonus
      band(ctx, x, y, rx, ry, col)
      band(ctx, x, y, rx * DRAW.ringBand, ry * DRAW.ringBand, THEME.targetBand)
      ctx.strokeStyle = col
      ctx.lineWidth = Math.max(1.5, r * DRAW.bonusCrossW)
      ctx.lineCap = 'butt'
      if (isHeal) {
        const cw = rx * DRAW.bonusCross
        const ch = ry * DRAW.bonusCross
        ctx.beginPath()
        ctx.moveTo(x - cw, y)
        ctx.lineTo(x + cw, y)
        ctx.moveTo(x, y - ch)
        ctx.lineTo(x, y + ch)
        ctx.stroke()
      } else {
        // 화살 픽토그램 — 살대 + 촉 + 깃. 이 원은 '화살이 나오는 원'이다.
        const aw = rx * 0.62
        ctx.beginPath()
        ctx.moveTo(x - aw, y)
        ctx.lineTo(x + aw, y)
        ctx.moveTo(x - aw, y)
        ctx.lineTo(x - aw + rx * 0.24, y - ry * 0.16)
        ctx.moveTo(x - aw, y)
        ctx.lineTo(x - aw + rx * 0.24, y + ry * 0.16)
        ctx.moveTo(x + aw, y)
        ctx.lineTo(x + aw - rx * 0.22, y - ry * 0.18)
        ctx.moveTo(x + aw - rx * 0.2, y)
        ctx.lineTo(x + aw - rx * 0.42, y - ry * 0.18)
        ctx.stroke()
      }
    } else if (r < DRAW.ringMinPx && t.kind !== 'barrel') {
      // 너무 작다. 띠를 다 그리면 뭉개져 오히려 안 보인다 — 밝은 점 하나가 낫다.
      band(ctx, x, y, rx, ry, THEME.targetRim)
      band(ctx, x, y, rx * DRAW.ringAccent, ry * DRAW.ringAccent, THEME.accent)
    } else if (t.kind === 'barrel') {
      // ★ 화약 상자 — **과녁이 아니다.** 형: "다이너마이트상자나 딱봐도 폭발물인 상자."
      //   그래서 링을 그리지 않는다. 링은 '맞히면 점수'라는 약속인데 이건 점수가 없다.
      //   나무 궤짝 + 대각 띠 + 도화선. 실루엣만으로 '터지는 물건'이 읽혀야 한다.
      drawBarrel(ctx, x, y, rx, ry)
    } else if (t.kind === 'pierceable') {
      // 마름모 세 겹. 원과 실루엣이 달라야 "뚫린다"가 모양으로 읽힌다.
      diamond(ctx, x, y, rx, ry, THEME.targetRim)
      diamond(ctx, x, y, rx * DRAW.ringBand, ry * DRAW.ringBand, THEME.targetBand)
      diamond(ctx, x, y, rx * DRAW.ringAccent, ry * DRAW.ringAccent, THEME.accent)
    } else {
      // 밝은 테로 찾고 → 어두운 띠로 테를 떼어내고 → 강조색이 중심을 부르고 → 흰 점이 정중앙.
      band(ctx, x, y, rx, ry, THEME.targetRim)
      band(ctx, x, y, rx * DRAW.ringBand, ry * DRAW.ringBand, THEME.targetBand)
      band(ctx, x, y, rx * DRAW.ringAccent, ry * DRAW.ringAccent, THEME.accent)
      band(ctx, x, y, rx * DRAW.ringCore, ry * DRAW.ringCore, THEME.target2)
    }

    // 폭탄 halo — 죽으면 둘레를 같이 치는 과녁이라는 경고 (sim/target.ts, 형: "폭발하는
    // 폭탄 같은 것도 넣어야지"). 점선 + 맥박이라 색을 하나도 늘리지 않고도(GDD 8장 절제)
    // "이건 다르다"가 먼저 읽힌다. 위(마지막)에 그려 어떤 과녁 모양 위에도 또렷하다.
    // 상자는 생김새가 이미 '폭발물'이라 halo 를 겹치지 않는다 — 링은 과녁의 문법이다.
    if (t.bomb && !t.falling && t.kind !== 'barrel') {
      const pulse = 0.55 + 0.45 * Math.sin(w.elapsed * DRAW.bombPulseHz * TAU)
      ctx.save()
      ctx.globalAlpha = pulse
      ctx.strokeStyle = THEME.threat
      ctx.lineWidth = Math.max(1.5, r * 0.09)
      ctx.setLineDash([DRAW.bombDash, DRAW.bombDash])
      ctx.beginPath()
      ctx.ellipse(x, y, rx * DRAW.bombRingMul, ry * DRAW.bombRingMul, 0, 0, TAU)
      ctx.stroke()
      ctx.restore()
    }

    ctx.globalAlpha = 1
  }
}

/**
 * 바람 깃발. `w.wind`는 이미 돌풍까지 반영된 **지금 이 순간의** 풍속이라
 * 천이 눕는 정도가 곧 화살이 받을 힘이다 — 보고 기다렸다 쏘면 된다.
 *
 * 시계는 `w.tick * w.dt`. 실시간을 쓰면 같은 리플레이에서 다른 그림이 나온다 (A1).
 */
function drawWindFlag(ctx: CanvasRenderingContext2D, cam: Camera, w: World): void {
  if (w.stage.wind === 0) return

  const baseX = w.archer.x + FLAG.atX
  const px = worldToScreenX(cam, baseX)
  const gy = worldToScreenY(cam, groundAt(w.stage, baseX))

  const mag = Math.abs(w.wind)
  const dir = w.wind >= 0 ? 1 : -1
  // 무풍이면 늘어지고, 셀수록 수평에 가깝게 들린다. 이 각도 하나가 풍속의 눈금이다.
  const lift = FLAG.slack + Math.min(FLAG.liftMax, mag * FLAG.liftPerSpeed)
  const t = w.tick * w.dt
  const flutter = FLAG.flutter * Math.min(1, mag / FLAG.flutterFull)

  // ★ 깃대와 천도 그림이다 (2026-09-20). 눈금은 그대로 **천의 각도**다 — 그림을 그 각으로 돌리고, 펄럭임은 각의 잔떨림으로 옮긴다.
  const topY = worldToScreenY(cam, FLAG.poleH)
  if (drawPoleArt(ctx, px, topY, gy, Math.max(3, FLAG.poleArtW * cam.scale))) {
    const wob = Math.sin(t * FLAG.waveHz * TAU) * flutter * FLAG.artWobble
    if (drawPennantArt(ctx, px, topY, FLAG.clothLen * FLAG.artLen * cam.scale, dir, -(lift + wob))) return
  }

  ctx.strokeStyle = THEME.windPole
  ctx.lineWidth = FLAG.poleW
  ctx.lineCap = 'butt'
  ctx.beginPath()
  ctx.moveTo(px, gy)
  ctx.lineTo(px, topY)
  ctx.stroke()

  ctx.strokeStyle = THEME.windCloth
  ctx.lineWidth = Math.max(1.5, FLAG.clothH * cam.scale)
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i <= FLAG.waveSegs; i++) {
    const u = i / FLAG.waveSegs
    const along = u * FLAG.clothLen
    // 뒤로 갈수록 크게 펄럭인다. 깃대에 묶인 쪽은 움직이지 않는다.
    const wave = Math.sin(t * FLAG.waveHz * TAU - u * TAU) * flutter * u
    const sx = worldToScreenX(cam, baseX + dir * along * Math.cos(lift))
    const sy = worldToScreenY(cam, FLAG.poleH + along * Math.sin(lift) + wave)
    if (i === 0) ctx.moveTo(sx, sy)
    else ctx.lineTo(sx, sy)
  }
  ctx.stroke()
  ctx.lineCap = 'butt'
}

function drawTrails(ctx: CanvasRenderingContext2D, cam: Camera, w: World): void {
  // 몰기 — 궤적이 금빛으로 서고 한 겹 굵어진다 (docs/MEGAHIT.md §1).
  // 화면에 배너를 띄우지 않는 이유: 조준 중에 읽어야 하는 신호는 **곁눈**으로 읽혀야 한다.
  // 색을 새로 만들지 않고 이미 있는 강조색을 쓴다 (GDD 8장 — 색 수를 늘리지 않는다).
  const base = w.molgi ? DRAW.trailWidthPx * DRAW.trailMolgiMul : DRAW.trailWidthPx
  ctx.lineCap = 'round'
  ctx.strokeStyle = w.molgi ? THEME.accent : THEME.trailHit
  for (let i = 0; i < w.arrows.length; i++) {
    const ar = w.arrows[i]
    if (ar === undefined || !ar.alive) continue
    const n = ar.trailLen < TRAIL_POINTS ? ar.trailLen : TRAIL_POINTS
    if (n < 2) continue
    // 오래된 점일수록 옅게. 링버퍼를 뒤에서부터 되짚되, 알파를 밴드로 묶어 밴드마다 한 번만 stroke.
    for (let b = 0; b < TRAIL_BANDS; b++) {
      const j0 = (((n - 1) * b) / TRAIL_BANDS) | 0
      const j1 = (((n - 1) * (b + 1)) / TRAIL_BANDS) | 0
      if (j1 <= j0) continue
      const k = (b + 1) / TRAIL_BANDS
      ctx.globalAlpha = k * 0.7
      // 뒤로 갈수록 **가늘어진다** (docs/MEGAHIT.md §4-3, 렌즈 ⑥).
      // 예전엔 굵기가 균일해서 리본이 아니라 그냥 선이었다. 알파만으로는 꼬리가 안 생긴다.
      ctx.lineWidth = base * (DRAW.trailTaper + (1 - DRAW.trailTaper) * k)
      ctx.beginPath()
      for (let j = j0; j <= j1; j++) {
        const idx = ((ar.trailHead - n + j) % TRAIL_POINTS + TRAIL_POINTS) % TRAIL_POINTS
        const sx = worldToScreenX(cam, ar.trail[idx * 2] ?? 0)
        const sy = worldToScreenY(cam, ar.trail[idx * 2 + 1] ?? 0)
        if (j === j0) ctx.moveTo(sx, sy)
        else ctx.lineTo(sx, sy)
      }
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

/**
 * 날아가는 화살. 대 + 촉 + 깃.
 *
 * 예전엔 선 하나였다. 빠를 땐 궤적이 방향을 말해주지만 정점에서 느려지는 순간
 * **어느 쪽이 앞인지** 알 수가 없었다. 촉이 있으면 멈춰 있어도 방향이 읽힌다.
 */
/**
 * 체력 바 — 모든 목숨 있는 것의 문법 (형: "체력은 전부 캐릭터 머리 위나 다리 밑에 바 형태").
 * 화면 좌표로 그린다. 잃은 만큼이 어두워지는 단순한 두 겹 — 숫자는 안 쓴다.
 *//**
 * 매 (放鷹) — 하늘의 위협 (2026-09-10, 드론이 있던 자리).
 *
 * 날개는 **사인 하나로** 친다: 위상이 0이면 활짝, π면 접힌다. 두 장을 반대 위상으로 그리면
 * 옆에서 본 새가 된다. 발톱에 돌 하나를 쥐고 있고, 쏠 때(예고 중)는 그 돌이 붉게 달아오른다 —
 * 곧 놓는다는 뜻이다. 약점(눈)은 sim 과 **같은 자리**다 (archerHeadUp·archerHeadR).
 */
function drawFalcon(
  ctx: CanvasRenderingContext2D, w: World, t: Target,
  x: number, y: number, rx: number, ry: number, col: string, hot: boolean,
): void {
  const flap = Math.sin(w.elapsed * FALCON.flapHz * TAU)
  // ★ 몸은 그림이다 (render/foeart.ts) — 두 컷을 날갯짓 위상으로 번갈아 쓴다. 눈(급소)이 기준점이다.
  //   발톱의 돌은 그림 위에 그대로 그린다 — 달아오르는 돌이 이 적의 예고라서.
  {
    const spot0 = foeWeakSpot(3)
    if (drawFalconArt(ctx, x + rx * spot0.fwd, y - ry * spot0.up, rx, flap > 0)) {
      // 발톱의 돌 — 그림 위에 선으로 그린 발톱과 납작한 원이 남아 있었다 (형: "부적절한 SVG가 남아있던데").
      // 돌도 그림이다. 달아오름(예고)은 붉은 테가 말한다.
      const sr = Math.max(3, rx * 0.2)
      if (drawStoneArt(ctx, x, y + ry * 0.5, sr, 0) && hot) {
        ctx.strokeStyle = THEME.threat
        ctx.lineWidth = Math.max(1.5, rx * 0.05)
        ctx.beginPath()
        ctx.arc(x, y + ry * 0.5, sr * 1.2, 0, TAU)
        ctx.stroke()
      }
      return
    }
  }
  // ── 날개 둘 — 뒤쪽(먼) 날개를 먼저, 어둡게. 위아래로 크게 친다.
  for (const [side, dim] of [[1, true], [-1, false]] as const) {
    const lift = flap * ry * FALCON.flap * (dim ? 0.82 : 1)
    ctx.fillStyle = dim ? THEME.threatDim : col
    ctx.beginPath()
    ctx.moveTo(x + rx * 0.1, y - ry * 0.05)
    ctx.quadraticCurveTo(
      x + side * rx * 0.7, y - lift - ry * 0.45,
      x + side * rx * 1.5, y - lift * 1.25 - ry * 0.1,
    )
    ctx.quadraticCurveTo(x + side * rx * 0.75, y - lift * 0.5 + ry * 0.2, x + rx * 0.05, y + ry * 0.16)
    ctx.closePath()
    ctx.fill()
  }
  // ── 몸통 — 앞(-x)이 뾰족한 방추형. 새는 앞으로 길다.
  ctx.fillStyle = col
  ctx.beginPath()
  ctx.ellipse(x, y, rx * 0.66, ry * 0.3, -0.12, 0, TAU)
  ctx.fill()
  // ── 꼬리 — 뒤로 벌어진 부채.
  ctx.beginPath()
  ctx.moveTo(x + rx * 0.45, y - ry * 0.12)
  ctx.lineTo(x + rx * 1.15, y - ry * 0.32)
  ctx.lineTo(x + rx * 1.12, y + ry * 0.2)
  ctx.closePath()
  ctx.fill()
  // ── 머리와 부리 — 갈고리 부리 하나면 맹금이 된다.
  //    머리는 **급소 그 자리**에 온다 (sim/target.ts foeWeakSpot). 예전엔 판정이 몸 위
  //    0.62r 에 있는데 머리는 앞아래에 그려서, 그 틈을 노란 공으로 메우고 있었다.
  const spot = foeWeakSpot(3)
  const hcx = x + rx * spot.fwd
  const hy2 = y - ry * spot.up
  ctx.beginPath()
  ctx.ellipse(hcx, hy2, rx * 0.28, ry * 0.24, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = FALCON.beak
  ctx.beginPath()
  ctx.moveTo(hcx - rx * 0.18, hy2 - ry * 0.06)
  ctx.lineTo(hcx - rx * 0.48, hy2 + ry * 0.1)
  ctx.lineTo(hcx - rx * 0.16, hy2 + ry * 0.14)
  ctx.closePath()
  ctx.fill()
  // ── 발톱과 돌 — 쥐고 있다가 놓는다. 예고 중엔 돌이 달아오른다.
  ctx.strokeStyle = FALCON.beak
  ctx.lineWidth = Math.max(1.2, rx * 0.06)
  ctx.beginPath()
  ctx.moveTo(x - rx * 0.08, y + ry * 0.22)
  ctx.lineTo(x - rx * 0.02, y + ry * 0.5)
  ctx.stroke()
  ctx.fillStyle = hot ? THEME.threat : FALCON.stone
  ctx.beginPath()
  ctx.arc(x, y + ry * 0.6, Math.max(2, rx * 0.16), 0, TAU)
  ctx.fill()
  // ── 눈 = 급소. **노란 공을 얹지 않는다** (2026-09-11, 형: "노란 동그라미가 왜 자꾸 있는거").
  //    맹금의 눈은 밝은 홍채 안의 검은 눈동자다. 그 두 겹이 곧 표식이라 덧칠이 필요 없다.
  //    판정 반경(0.3r)보다 훨씬 작게 그린다 — 표시는 작고 판정은 너그러운 쪽이 맞다.
  const er = Math.max(1.6, rx * 0.115)
  ctx.fillStyle = hot ? THEME.threat : FALCON.iris
  ctx.beginPath()
  ctx.arc(hcx - rx * 0.04, hy2 - ry * 0.03, er, 0, TAU)
  ctx.fill()
  ctx.fillStyle = FALCON.pupil
  ctx.beginPath()
  ctx.arc(hcx - rx * 0.05, hy2 - ry * 0.03, er * 0.55, 0, TAU)
  ctx.fill()
  // 눈빛 점 — 이것 하나가 구슬을 눈으로 만든다.
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(hcx - rx * 0.09, hy2 - ry * 0.08, Math.max(0.8, er * 0.24), 0, TAU)
  ctx.fill()
  void t
}

/** 매의 치수. */
const FALCON = {
  /** 날갯짓 (Hz). 맹금은 느리게 친다 — 참새처럼 빨리 치면 작아 보인다. */
  flapHz: 2.1,
  /** 날개 끝이 오르내리는 폭 (ry 배수). */
  flap: 0.55,
  beak: "#e8b45c",
  stone: "#8d939c",
  /** 눈 — 맹금의 홍채는 짙은 호박색, 눈동자는 검다. 노란 공이 아니라 **눈**이어야 한다. */
  iris: "#c98a2e",
  pupil: "#150f08",
} as const

/**
 * 화차(火車) — 신기전을 부채꼴로 쏘는 수레 (2026-09-10, 형: "잡몹들도 좀 다양하게").
 *
 * 조선의 다연장 로켓이다. 바퀴 둘 위의 수레에 벌집 같은 발사틀이 얹혀 있고, 예고(windup) 동안
 * 구멍마다 심지가 붉게 달아오른다 — **여러 발이 한꺼번에 온다**는 말을 그림이 먼저 한다.
 * 답은 방패이거나 **패링**이다 (한 번에 다 쳐낸다).
 */
function drawHwacha(
  ctx: CanvasRenderingContext2D, w: World, t: Target,
  x: number, y: number, rx: number, ry: number, col: string, drawF: number, hot: boolean,
): void {
  const wheelR = ry * 0.34
  const baseY = y + ry * 0.72
  // ★ 몸은 그림이다 (render/foeart.ts). 그림의 **화약궤를 sim 의 급소 자리**에 못 박고 바퀴 밑을 땅에 붙인다.
  //   포수도 그림이다 (총통수와 같은 군졸). 예고(hot)는 궤의 심지에서 불씨가 자라는 것으로 말한다.
  {
    const ws0 = foeWeakSpot(4)
    const kx0 = x + rx * ws0.fwd
    const ky0 = y - ry * ws0.up
    const sole0 = baseY + wheelR
    if (drawPropArt(ctx, 'hwacha', kx0, ky0, sole0)) {
      drawFoeArt(ctx, 'gunner', x + rx * 1.12, y - ry * 0.6, sole0, false)
      if (hot) {
        ctx.fillStyle = THEME.threat
        ctx.globalAlpha = 0.9
        ctx.beginPath()
        ctx.arc(kx0 + rx * 0.04, ky0 - ry * 0.36, Math.max(2, rx * (0.07 + 0.13 * drawF)), 0, TAU)
        ctx.fill()
        ctx.globalAlpha = 1
      }
      return
    }
  }
  // ── 바퀴 둘 — 살 넷. 굴러온다는 말은 바퀴가 한다.
  ctx.strokeStyle = HWACHA.wood
  ctx.lineWidth = Math.max(1.5, rx * 0.07)
  for (const s of [-0.5, 0.55]) {
    const cx = x + rx * s
    ctx.beginPath()
    ctx.arc(cx, baseY, wheelR, 0, TAU)
    ctx.stroke()
    for (let k = 0; k < 4; k++) {
      const a2 = (k * Math.PI) / 4 + w.elapsed * 0.9
      ctx.beginPath()
      ctx.moveTo(cx - Math.cos(a2) * wheelR, baseY - Math.sin(a2) * wheelR)
      ctx.lineTo(cx + Math.cos(a2) * wheelR, baseY + Math.sin(a2) * wheelR)
      ctx.stroke()
    }
  }
  // ── 수레 — 비스듬히 선 발사틀을 받치는 판.
  ctx.fillStyle = HWACHA.wood
  ctx.beginPath()
  ctx.moveTo(x - rx * 0.95, baseY - wheelR * 0.55)
  ctx.lineTo(x + rx * 0.95, baseY - wheelR * 0.55)
  ctx.lineTo(x + rx * 0.8, baseY - wheelR * 1.15)
  ctx.lineTo(x - rx * 0.8, baseY - wheelR * 1.15)
  ctx.closePath()
  ctx.fill()
  // ── 발사틀 — 앞으로 기운 상자. 벌집 구멍이 앞(-x)을 본다.
  ctx.save()
  ctx.translate(x, y - ry * 0.1)
  ctx.rotate(-HWACHA.tilt)
  ctx.fillStyle = HWACHA.frame
  ctx.fillRect(-rx * 0.82, -ry * 0.46, rx * 1.6, ry * 0.86)
  ctx.strokeStyle = HWACHA.wood
  ctx.lineWidth = Math.max(1, rx * 0.05)
  ctx.strokeRect(-rx * 0.82, -ry * 0.46, rx * 1.6, ry * 0.86)
  // 구멍 — 3×5. 예고 중엔 앞줄부터 붉게 달아오른다.
  for (let r2 = 0; r2 < 3; r2++) {
    for (let c2 = 0; c2 < 5; c2++) {
      const lit = hot && c2 / 5 <= drawF
      ctx.fillStyle = lit ? THEME.threat : HWACHA.hole
      ctx.beginPath()
      ctx.arc(-rx * 0.62 + c2 * rx * 0.31, -ry * 0.26 + r2 * ry * 0.28, Math.max(1.2, rx * 0.075), 0, TAU)
      ctx.fill()
    }
  }
  ctx.restore()
  // ── 포수(砲手) 하나 — 수레 뒤에 **서서** 화승으로 심지를 붙인다 ────────────────
  //
  // 2026-09-11, 형: **"화차 기수는 사람처럼 안보이고."** 맞다 — 예전 것은 대각선 획 하나에
  // 동그라미 하나였다. 그건 사람이 아니라 깃대다. 사람으로 읽히려면 최소한 넷이 필요하다:
  //   ① 두 다리로 **땅을 딛는다** (수레 바퀴가 닿는 그 선)
  //   ② 몸통이 세로로 있고 어깨가 있다
  //   ③ 팔이 **하는 일**이 있다 — 화승(火繩) 막대를 발사틀 쪽으로 뻗는다
  //   ④ 머리에 **전립(氈笠)** 이 있다. 조선 군졸의 표식이고, 이것 하나로 시대가 읽힌다
  const gx = x + rx * 1.12
  const soleY = baseY + wheelR          // 수레 바퀴가 닿는 선 = 이 사람이 딛는 땅
  const hipY = y + ry * 0.34
  const shY = y - ry * 0.28
  const headY = y - ry * 0.6
  const hr = Math.max(2, rx * 0.15)
  const lw = Math.max(1.8, rx * 0.085)
  ctx.save()
  ctx.strokeStyle = col
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // 다리 둘 — 무릎에서 꺾여 앞뒤로 벌어진다. 곧은 막대 둘은 서 있는 것으로 안 보인다.
  ctx.lineWidth = lw
  for (const sgn of [-1, 1] as const) {
    ctx.beginPath()
    ctx.moveTo(gx, hipY)
    ctx.lineTo(gx + sgn * rx * 0.1, (hipY + soleY) * 0.5)
    ctx.lineTo(gx + sgn * rx * 0.24, soleY)
    ctx.stroke()
  }
  // 몸통
  ctx.lineWidth = lw * 1.35
  ctx.beginPath()
  ctx.moveTo(gx, hipY)
  ctx.lineTo(gx, shY)
  ctx.stroke()
  // 두 팔 — 앞(-x)으로 뻗어 화승을 발사틀에 댄다. 팔이 하는 일이 있어야 사람이다.
  const handX = gx - rx * 0.52
  const handY = y - ry * 0.06
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.moveTo(gx, shY)
  ctx.lineTo(gx - rx * 0.26, shY + ry * 0.2)
  ctx.lineTo(handX, handY)
  ctx.moveTo(gx, shY)
  ctx.lineTo(gx - rx * 0.14, shY + ry * 0.3)
  ctx.lineTo(handX + rx * 0.08, handY + ry * 0.06)
  ctx.stroke()
  // 목 · 머리
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.moveTo(gx, shY)
  ctx.lineTo(gx, headY + hr * 0.7)
  ctx.stroke()
  ctx.fillStyle = col
  ctx.beginPath()
  ctx.arc(gx, headY, hr, 0, TAU)
  ctx.fill()
  // 전립 — 넓은 챙 + 낮은 모자. 조선 군졸의 머리는 이 실루엣 하나로 읽힌다.
  ctx.fillStyle = HWACHA.hat
  ctx.beginPath()
  ctx.ellipse(gx, headY - hr * 0.75, hr * 2.1, hr * 0.4, 0, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(gx, headY - hr * 1.15, hr * 0.95, hr * 0.62, 0, 0, TAU)
  ctx.fill()
  // 화승(火繩) — 손에서 발사틀로 뻗은 막대. 쏠 때가 되면 끝이 붉게 산다.
  ctx.strokeStyle = HWACHA.wood
  ctx.lineWidth = Math.max(1.2, rx * 0.05)
  ctx.beginPath()
  ctx.moveTo(handX + rx * 0.14, handY + ry * 0.05)
  ctx.lineTo(handX - rx * 0.34, handY - ry * 0.12)
  ctx.stroke()
  ctx.fillStyle = hot ? THEME.threat : HWACHA.ember
  ctx.beginPath()
  ctx.arc(handX - rx * 0.36, handY - ry * 0.13, Math.max(1.2, rx * 0.055), 0, TAU)
  ctx.fill()
  ctx.restore()

  // ── 급소 = **화약궤(火藥櫃)**. 노란 공이 아니다 (2026-09-11, 형의 반려) ────────────
  //    sim 은 이 자리를 급소로 본다 (foeWeakSpot look 4) — 발사틀 한가운데, 신기전이
  //    물려 있는 그 상자다. 그러니 표를 얹을 게 아니라 **거기 있는 물건을 그리면 된다**:
  //    쇠테 두른 나무 궤 하나. 예고 중엔 궤의 심지가 붉게 산다 — 터질 것이 거기 있다는 뜻이다.
  const ws = foeWeakSpot(4)
  const kx = x + rx * ws.fwd
  const ky = y - ry * ws.up
  const kw = rx * 0.32
  const kh = ry * 0.28
  ctx.save()
  ctx.translate(kx, ky)
  ctx.rotate(-HWACHA.tilt)
  ctx.fillStyle = HWACHA.keg
  ctx.fillRect(-kw, -kh, kw * 2, kh * 2)
  ctx.strokeStyle = HWACHA.band
  ctx.lineWidth = Math.max(1.1, rx * 0.045)
  ctx.strokeRect(-kw, -kh, kw * 2, kh * 2)
  ctx.beginPath()
  ctx.moveTo(-kw, -kh * 0.3)
  ctx.lineTo(kw, -kh * 0.3)
  ctx.moveTo(-kw, kh * 0.45)
  ctx.lineTo(kw, kh * 0.45)
  ctx.stroke()
  // 심지 — 궤 위로 나온 짧은 꼬리. 예고 중엔 달아오른다.
  ctx.strokeStyle = hot ? THEME.threat : HWACHA.band
  ctx.lineWidth = Math.max(1, rx * 0.04)
  ctx.beginPath()
  ctx.moveTo(0, -kh)
  ctx.quadraticCurveTo(kw * 0.5, -kh * 1.5, kw * 0.15, -kh * 1.9)
  ctx.stroke()
  ctx.restore()
  void t
}

/** 화차의 치수·색. */
const HWACHA = {
  /** 발사틀이 앞으로 기운 각 (rad). */
  tilt: 0.28,
  wood: "#7a5c38",
  frame: "#463424",
  hole: "#20180f",
  /** 화약궤 — 쇠테 두른 나무 상자. 여기가 급소다 (sim foeWeakSpot look 4). */
  keg: "#5c4326",
  band: "#9a8a70",
  /** 포수가 든 화승의 불씨. */
  ember: "#e07a2c",
  /** 전립(氈笠) — 조선 군졸의 벙거지. 몸색보다 어두워야 머리와 안 붙는다. */
  hat: "#2b2f38",
} as const

/** 움찔의 생김새 — 젖혀지는 각(rad)과 번쩍임의 문턱·세기. */
const FLINCH = {
  lean: 0.42,
  /** 이 위(맞은 직후)만 번쩍인다. 0.22초 중 앞 0.1초. */
  flashFrom: 0.55,
  flashAlpha: 0.6,
} as const

/**
 * 맞은 직후의 하얀 번쩍임 — 몸 위에 흰 원 하나. 격투 게임의 히트 플래시다 (2026-09-10).
 * fl 은 targetFlinch (1 = 방금). 문턱 아래면 아무것도 안 그린다.
 */
function drawFlash(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, fl: number): void {
  if (fl <= FLINCH.flashFrom) return
  ctx.globalAlpha = ((fl - FLINCH.flashFrom) / (1 - FLINCH.flashFrom)) * FLINCH.flashAlpha
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x, y, rx * 0.95, 0, TAU)
  ctx.fill()
  ctx.globalAlpha = 1
}

function drawHpBar(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number,
): void {
  const h = 5
  if (BOOST.on) {
    // 막기 판 — 바다도적 두목·방패와 같은 한 꼴 (render/foebar.ts · 11-16 형: 「체력바도 색이 다르고 제대로 보이지도 않아」)
    drawFoeBar(ctx, x, y - FOE_BAR.h / 2, Math.max(FOE_BAR.minW, w), ratio)
    return
  }
  ctx.fillStyle = THEME.gaugeBack
  ctx.fillRect(x - w / 2, y, w, h)
  ctx.fillStyle = THEME.gaugeWarn
  ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, ratio)), h)
}

/**
 * 몸에 박힌 화살 (형: "맞으면 정확히 박힌 위치에 보여져야"). 과녁 상대좌표라
 * 보스가 움직여도 몸에 붙어 다닌다. 주인이 죽으면 함께 사라진다 — 시체는 안 그린다.
 */
/** 누운 시체의 살이 박히는 가장 낮은 높이 (시체 반경 몫 · 땅 밑으로 꽂히지 않게) */
const CORPSE_PIN_FLOOR = 0.25
/** 시체 그림과 같은 값 — 누운 컷으로 바뀌는 높이(반경 몫) · 넘어가는 동안 도는 몫 (pirate/draw.ts FALL) */
const CORPSE_LIE = { at: 0.7, spin: 0.6 } as const
function drawBodyPins(ctx: CanvasRenderingContext2D, cam: Camera, w: World, fx: Fx): void {
  const n = fx.pId.length
  for (let i = 0; i < n; i++) {
    const id = fx.pId[i] ?? -1
    if (id === -1) continue
    let cx2 = 0
    let cy2 = 0
    if (id <= CORPSE_PIN0) {
      // 시체에 박힌 살 (막기 판) — 쓰러지는 몸을 따라 돈다. 누우면 몸 위로 깃이 비죽 선다
      const pose = corpsePose(fx, CORPSE_PIN0 - id)
      if (pose === null) {
        fx.pId[i] = -1
        continue
      }
      const dx0 = fx.pDx[i] ?? 0
      const dy0 = fx.pDy[i] ?? 0
      // 뒤로 넘어간다 (궁수 반대쪽) — 누운 몸에서 살은 위로 비스듬히. 몸 중심이 땅에 거의 닿으면 누운 것으로 (pirate/draw.ts drawFallen 과 같은 문턱)
      const lying = pose.settle > 0 || pose.y - pose.g < pose.r * CORPSE_LIE.at
      const rot = lying ? -Math.PI / 2 : pose.ang * CORPSE_LIE.spin
      const c = Math.cos(rot)
      const sn = Math.sin(rot)
      const ax3 = pose.x + dx0 * c - dy0 * sn
      const ay3 = Math.max(pose.g + pose.r * CORPSE_PIN_FLOOR, pose.y + dx0 * sn + dy0 * c)
      const ang3 = (fx.pA[i] ?? 0) + rot
      const kind = fx.pKind[i] ?? 'basic'
      const L3 = BOOST.on ? arrowArtLength(kind) * ARROW_TAIL_FRACTION : BOOST.pinLen
      ctx.globalAlpha = pose.fade
      drawArrowPinArt(
        ctx,
        worldToScreenX(cam, ax3 - Math.cos(ang3) * L3), worldToScreenY(cam, ay3 - Math.sin(ang3) * L3),
        worldToScreenX(cam, ax3), worldToScreenY(cam, ay3), cam.dpr, kind,
      )
      ctx.globalAlpha = 1
      continue
    }
    if (id === PLAYER_PIN) {
      cx2 = w.archer.x
      cy2 = w.archer.y
    } else {
      let found = false
      for (const tg of w.targets) {
        if (tg.id === id && tg.alive) {
          cx2 = tg.x
          cy2 = tg.y
          found = true
          break
        }
      }
      if (!found) {
        fx.pId[i] = -1
        continue
      }
    }
    const ax2 = cx2 + (fx.pDx[i] ?? 0)
    const ay2 = cy2 + (fx.pDy[i] ?? 0)
    const ang = fx.pA[i] ?? 0
    const ux2 = Math.cos(ang)
    const uy2 = Math.sin(ang)
    const L = DRAW.arrowLen * 0.55
    const isEnemy = id === PLAYER_PIN
    if (BOOST.on && !isEnemy) {
      const kind = fx.pKind[i] ?? 'basic'
      const pinLen = arrowArtLength(kind) * ARROW_TAIL_FRACTION
      drawArrowPinArt(ctx, worldToScreenX(cam, ax2 - ux2 * pinLen), worldToScreenY(cam, ay2 - uy2 * pinLen), worldToScreenX(cam, ax2), worldToScreenY(cam, ay2), cam.dpr, kind)
      continue
    }
    // 박힌 살도 그림이다 — 깃 쪽만 밖으로 나와 있다 (foeart.ts drawArrowTailArt).
    if (drawArrowTailArt(
      ctx, isEnemy ? 'enemy' : 'basic',
      worldToScreenX(cam, ax2 - ux2 * L), worldToScreenY(cam, ay2 - uy2 * L),
      worldToScreenX(cam, ax2), worldToScreenY(cam, ay2),
    )) continue
    ctx.strokeStyle = isEnemy ? THEME.threat : THEME.arrow
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(worldToScreenX(cam, ax2 - ux2 * L), worldToScreenY(cam, ay2 - uy2 * L))
    ctx.lineTo(worldToScreenX(cam, ax2), worldToScreenY(cam, ay2))
    ctx.stroke()
  }
}

/** 적 화살 — 위험색 짧은 대. 내 화살과 색이 달라야 "날아오는 것"이 즉시 구분된다. */
/**
 * 산 방패 (game/defense.ts · P.defense) — 궁수 앞에 박아 세운 널판.
 *
 * 그리는 규칙 셋:
 *  1. **몸을 통째로 덮는다.** 화면의 높이가 판정의 높이(P.defense.shieldTop)와 같아야 한다 —
 *     넘어가 보이는데 막히거나, 막히는데 넘어가 보이면 그게 배신이다.
 *  2. **사격구가 보인다.** 널판 한가운데의 가로 틈 하나. 내 화살이 나가는 길이 저기라는 걸
 *     말하지 않으면, 몸보다 높은 판때기 뒤에서 어떻게 쏘는지가 설명이 안 된다.
 *  3. **남은 내구가 보인다.** 널판이 닳는 게 아니라 **화살이 꽂힌다** — 삼킨 발수만큼
 *     판에 화살대가 박혀 있다. 숫자를 안 읽어도 "이제 한 발 남았다"가 보인다.
 */
/** 사냥감의 몸짓 — 생김새의 값이다 (손맛이 아니다: 판정은 sim 의 원 그대로). */
const HUNT = {
  /** 이 속도(m/s) 아래면 서 있는 것으로 그린다. */
  walkAt: 0.12,
  /** 토끼·고라니가 자세를 한 번 바꾸는 거리 (m). */
  hareStep: 0.55,
  deerStep: 0.9,
  /** 꿩의 날갯짓 (Hz). */
  flapHz: 3.2,
  /** 잉어가 떨어질 때 도는 각 (rad) · 그 각에 다 닿는 낙하 속도 (m/s). */
  carpTilt: 1.9,
  carpTiltAt: 2,
  /** 연못의 폭 (잉어 반경 배수). */
  pondW: 6.5,
} as const

/** 그림 방패의 폭 (높이 대비) — 받은 그림은 0.65 인데 옆에서 비껴 본 널판이라 눌러 쓴다. */
const SHIELD_ART_W = 0.42

function drawShield(ctx: CanvasRenderingContext2D, cam: Camera, w: World): void {
  if (w.shield <= 0 || w.shieldMax <= 0) return
  const cx = worldToScreenX(cam, w.archer.x + P.defense.shieldX)
  const gy = worldToScreenY(cam, 0)
  const ty = worldToScreenY(cam, P.defense.shieldTop)
  const half = Math.max(2, P.defense.shieldHalf * cam.scale)
  // ★ 방패도 그림이다 (2026-09-20) — 쇠테 두른 널판. **높이는 판정의 높이 그대로**고(규칙 1), 폭은 그림의 비례를 조금 눌러 쓴다.
  //   사격구는 그림에 뚫려 있다. 반 넘게 닳으면 갈라진 널판으로 바뀐다 — 박힌 살과 함께 "얼마 안 남았다"를 말한다.
  {
    const hh = gy - ty
    const worn = w.shield * 2 <= w.shieldMax
    if (drawStandArt(ctx, worn ? 'prop-shield-broken' : 'prop-shield', cx, gy, Math.max(half * 2, hh * SHIELD_ART_W), hh)) {
      const used0 = w.shieldMax - w.shield
      for (let i = 0; i < used0; i++) {
        const py = ty + (hh * (i + 0.5)) / w.shieldMax
        drawArrowTailArt(ctx, 'enemy', cx + half * 1.9, py - half * 0.42, cx + half * 0.25, py)
      }
      return
    }
  }
  ctx.fillStyle = THEME.bow
  ctx.fillRect(cx - half, ty, half * 2, gy - ty)
  ctx.strokeStyle = THEME.groundLine
  ctx.lineWidth = Math.max(1, half * 0.14)
  ctx.strokeRect(cx - half, ty, half * 2, gy - ty)
  // 널판의 결 — 세로 두 줄. 이게 없으면 그냥 밝은 사각형이라 UI로 읽힌다.
  ctx.strokeStyle = THEME.prop
  ctx.lineWidth = Math.max(1, half * 0.1)
  ctx.beginPath()
  ctx.moveTo(cx - half * 0.34, ty)
  ctx.lineTo(cx - half * 0.34, gy)
  ctx.moveTo(cx + half * 0.34, ty)
  ctx.lineTo(cx + half * 0.34, gy)
  ctx.stroke()
  // 사격구 — 궁수의 손 높이에 뚫린 가로 틈. 내 화살이 나가는 길이다.
  const slot = worldToScreenY(cam, w.archer.y)
  ctx.fillStyle = THEME.sky0
  ctx.fillRect(cx - half * 0.86, slot - Math.max(1.5, half * 0.16), half * 1.72, Math.max(3, half * 0.32))
  // 삼킨 화살 — 오른쪽(적 쪽)에서 비스듬히 꽂혀 있다. 쓴 발수만큼.
  const used = w.shieldMax - w.shield
  if (used > 0) {
    const h = gy - ty
    ctx.strokeStyle = THEME.arrow
    ctx.lineWidth = Math.max(1, half * 0.12)
    ctx.beginPath()
    for (let i = 0; i < used; i++) {
      const py = ty + (h * (i + 0.5)) / w.shieldMax
      // 널판에 박힌 적의 살 — 그림이 있으면 그림 (깃이 적 쪽으로 나와 있다).
      if (drawArrowTailArt(ctx, 'enemy', cx + half * 2.6, py - half * 0.6, cx + half * 0.2, py)) continue
      ctx.moveTo(cx + half * 0.2, py)
      ctx.lineTo(cx + half * 2.1, py - half * 0.5)
    }
    ctx.stroke()
  }
}

/**
 * 날아오는 것 — 화살 · **돌**(매가 놓은 것) · **신기전**(화차의 불화살) ·
 * **혼불(魂火)**(귀신이 던지는 것, 2026-09-11).
 * 판정은 넷이 같다 (sim/world.ts). 다른 건 그림뿐이지만, 다르게 보여야 어디서 온 것인지 안다.
 */
function drawEnemyShots(ctx: CanvasRenderingContext2D, cam: Camera, w: World): void {
  ctx.lineCap = 'round'
  for (let i = 0; i < w.shots.length; i++) {
    const sh = w.shots[i]
    if (sh === undefined || !sh.alive) continue
    const sx = worldToScreenX(cam, sh.x)
    const sy = worldToScreenY(cam, sh.y)
    // ★ 화살·돌·신기전은 그림이다 (render/foeart.ts) — 붉은 테를 둘러서 날아오는 것이 보인다.
    //   혼불과 탄환은 빛과 꼬리가 곧 가독성이라 아래 그대로 그린다.
    {
      const spd = Math.hypot(sh.vx, sh.vy) || 1
      if (drawShotArt(ctx, sh.look, sx, sy, sh.vx / spd, -sh.vy / spd, DRAW.arrowLen * cam.scale, w.elapsed * 9 + i)) continue
    }
    if (sh.look === 1) {
      // 돌 — 짧은 꼬리 없이 덩어리 하나. 구르듯 도는 것이 화살과 다른 점이다.
      ctx.fillStyle = SHOT.stone
      ctx.beginPath()
      ctx.arc(sx, sy, SHOT.stoneR, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = SHOT.stoneEdge
      ctx.lineWidth = 1
      ctx.stroke()
      continue
    }
    if (sh.look === 4) {
      // ── 탄환 — 승자총통이 뱉은 납덩이 (2026-09-11) ──
      //    화살처럼 길지 않고 돌처럼 굵지도 않다. **작고 검고 빠르다.**
      //    빠름은 길이가 아니라 **흰 예광**이 말한다 — 뒤로 곧게 늘어진 한 줄.
      const sp3 = Math.hypot(sh.vx, sh.vy) || 1
      ctx.strokeStyle = SHOT.tracer
      ctx.globalAlpha = 0.5
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(
        worldToScreenX(cam, sh.x - (sh.vx / sp3) * SHOT.tracerLen),
        worldToScreenY(cam, sh.y - (sh.vy / sp3) * SHOT.tracerLen),
      )
      ctx.lineTo(sx, sy)
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.fillStyle = SHOT.ball
      ctx.beginPath()
      ctx.arc(sx, sy, SHOT.ballR, 0, TAU)
      ctx.fill()
      continue
    }
    if (sh.look === 3) {
      // ── 혼불(魂火) — 귀신이 던지는 것 (2026-09-11) ──
      //   화살도 돌도 아니어야 한다: 심(파랑)·겉불(연파랑)·꼬리 세 겹의 **불덩이**다.
      //   박동은 sim 의 시계로 (A1) — 같은 시드면 같은 불꽃이 흔들린다.
      const wob = 1 + Math.sin(w.elapsed * SHOT.soulHz * TAU + sh.x) * SHOT.soulWob
      const sp2 = Math.hypot(sh.vx, sh.vy) || 1
      // 꼬리 — 지나온 쪽으로 옅게 끌린다.
      ctx.globalAlpha = 0.45
      ctx.strokeStyle = SHOT.soulGlow
      ctx.lineWidth = SHOT.soulR * 1.4
      ctx.beginPath()
      ctx.moveTo(
        worldToScreenX(cam, sh.x - (sh.vx / sp2) * SHOT.soulTail),
        worldToScreenY(cam, sh.y - (sh.vy / sp2) * SHOT.soulTail),
      )
      ctx.lineTo(sx, sy)
      ctx.stroke()
      ctx.globalAlpha = 0.5
      ctx.fillStyle = SHOT.soulGlow
      ctx.beginPath()
      ctx.arc(sx, sy, SHOT.soulR * 1.9 * wob, 0, TAU)
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.fillStyle = SHOT.soul
      ctx.beginPath()
      ctx.arc(sx, sy, SHOT.soulR * wob, 0, TAU)
      ctx.fill()
      ctx.fillStyle = SHOT.soulCore
      ctx.beginPath()
      ctx.arc(sx, sy, SHOT.soulR * 0.45, 0, TAU)
      ctx.fill()
      continue
    }
    const sp = Math.hypot(sh.vx, sh.vy) || 1
    const ux = sh.vx / sp
    const uy = sh.vy / sp
    if (sh.look === 2) {
      // 신기전 — 불꼬리를 단 화살. 꼬리가 길어야 로켓으로 읽힌다.
      ctx.strokeStyle = SHOT.fire
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(worldToScreenX(cam, sh.x - ux * SHOT.fireTail), worldToScreenY(cam, sh.y - uy * SHOT.fireTail))
      ctx.lineTo(sx, sy)
      ctx.stroke()
    }
    ctx.strokeStyle = THEME.threat
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(worldToScreenX(cam, sh.x - ux * 0.5), worldToScreenY(cam, sh.y - uy * 0.5))
    ctx.lineTo(sx, sy)
    ctx.stroke()
  }
}

/** 날아오는 것들의 생김새. */
const SHOT = {
  stone: '#8d939c',
  stoneEdge: '#5a606a',
  stoneR: 3.2,
  fire: '#ff9a45',
  /** 불꼬리 길이 (m). */
  fireTail: 1.4,
  // ── 혼불 — 귀신의 것이라 **차가운 파랑**이다. 신기전(주황)과 한눈에 갈린다.
  soul: '#79d8ff',
  soulCore: '#ffffff',
  soulGlow: '#3a8fd0',
  soulR: 4.2,
  soulTail: 1.8,
  /** 불덩이가 커졌다 작아지는 박자와 폭. 숨 쉬는 불이라야 불로 보인다. */
  soulHz: 3.2,
  soulWob: 0.18,
  // ── 탄환 — 작고 검고 빠르다. 흰 예광 한 줄이 속도를 말한다.
  ball: '#2a2e36',
  ballR: 2.4,
  tracer: '#ffffff',
  tracerLen: 2.6,
} as const

/** 무릿매가 도는 박자 (Hz). 예고가 깊어질수록 빨라진다 — 그게 "곧 놓는다"의 눈금이다. */
const SLING_HZ = 1.6

function drawArrows(ctx: CanvasRenderingContext2D, cam: Camera, w: World, alpha: number): void {
  ctx.lineCap = 'round'
  for (let i = 0; i < w.arrows.length; i++) {
    const ar = w.arrows[i]
    if (ar === undefined || !ar.alive) continue
    const wx = lerp(ar.px, ar.x, alpha)
    const wy = lerp(ar.py, ar.y, alpha)
    const ux = Math.cos(ar.angle)
    const uy = Math.sin(ar.angle)
    const tipX = worldToScreenX(cam, wx)
    const tipY = worldToScreenY(cam, wy)
    // 애기살(편전)은 반 길이 — 통아를 떠난 짧은 살이 그대로 난다 (stickman.ts와 같은 비율).
    const shaft = arrowArtLength(ar.kind)
    const backX = worldToScreenX(cam, wx - ux * shaft)
    const backY = worldToScreenY(cam, wy - uy * shaft)
    // 화면 방향의 단위 벡터. 월드는 y가 위로 +, 화면은 아래로 + 라 여기서 한 번 뒤집힌다.
    const dx = tipX - backX
    const dy = tipY - backY
    const len = Math.hypot(dx, dy)
    if (len < 1) continue
    const sx = dx / len
    const sy = dy / len
    const nx = -sy
    const ny = sx

    // 막기 판(산적·바다도적) — 밤 판의 살 그대로 (night/draw.ts drawFlying): 옅은 짧은 꼬리 한 줄 + 구운 또렷한 살 한 대.
    // 공기 타원·검은 테·밝은 꼬리를 얹으니 살이 「미사일」이 됐다 (11-16 형). 밝은 바탕이라 꼬리는 어두운 색으로
    if (BOOST.on) {
      ctx.strokeStyle = BOOST.streak
      ctx.lineWidth = Math.max(1, cam.scale * 0.02)
      ctx.beginPath()
      ctx.moveTo(worldToScreenX(cam, lerp(ar.px, ar.x, alpha) - (ar.x - ar.px) * BOOST.streakSteps), worldToScreenY(cam, lerp(ar.py, ar.y, alpha) - (ar.y - ar.py) * BOOST.streakSteps))
      ctx.lineTo(backX, backY)
      ctx.stroke()
      if (drawArrowCrisp(ctx, ar.kind, backX, backY, tipX, tipY, 1, cam.dpr)) continue
    }

    // ── 공기 — 촉 앞에 눌린 타원 한 겹 (docs/MEGAHIT.md §4-3) ──
    // 제목이 '한 발'인데 화면에서 가장 수수한 게 화살이었다 (렌즈 ⑥).
    // 빠를수록 길고 옅게 눌린다. 색은 하늘색을 안 쓰고 화살색을 아주 낮은 알파로 —
    // 색을 늘리지 않는 규칙(GDD 8장)을 지키면서 '가르고 있다'만 남긴다.
    const spd = Math.hypot(ar.vx, ar.vy)
    if (spd > DRAW.airMinSpeed) {
      const k2 = Math.min(1, (spd - DRAW.airMinSpeed) / DRAW.airFullSpeed)
      const ar1 = len * DRAW.airLen * k2
      ctx.globalAlpha = DRAW.airAlpha * k2
      ctx.fillStyle = THEME.arrow
      ctx.beginPath()
      ctx.ellipse(
        tipX + sx * ar1 * 0.6, tipY + sy * ar1 * 0.6,
        ar1, Math.max(0.6, ar1 * DRAW.airFlat), Math.atan2(sy, sx), 0, TAU,
      )
      ctx.fill()
      ctx.globalAlpha = 1
    }

    // ★ 화살은 **그림**이다 (2026-09-20, render/foeart.ts) — 촉·대·깃이 있는 그 살. 공기 가르는 잔상은 위에서 그대로 그렸다.
    if (drawArrowArt(ctx, ar.kind, backX, backY, tipX, tipY)) continue

    ctx.strokeStyle = THEME.arrow
    ctx.lineWidth = DRAW.arrowWidthPx
    ctx.beginPath()
    ctx.moveTo(backX, backY)
    ctx.lineTo(tipX, tipY)
    ctx.stroke()

    // 촉 — 채운 삼각형. 화살이라는 걸 말하는 부분이라 제일 또렷하다.
    const hl = len * DRAW.arrowHead
    const hw = len * DRAW.arrowHeadW
    ctx.fillStyle = THEME.arrow
    ctx.beginPath()
    ctx.moveTo(tipX, tipY)
    ctx.lineTo(tipX - sx * hl + nx * hw, tipY - sy * hl + ny * hw)
    ctx.lineTo(tipX - sx * hl - nx * hw, tipY - sy * hl - ny * hw)
    ctx.closePath()
    ctx.fill()

    // 깃 — 뒤끝의 사선 둘. 작게. 여기까지 그리면 실루엣이 완성된다.
    const fl = len * DRAW.arrowFletch
    ctx.strokeStyle = THEME.bodyDim
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(backX, backY)
    ctx.lineTo(backX + sx * fl + nx * fl * 0.5, backY + sy * fl + ny * fl * 0.5)
    ctx.moveTo(backX, backY)
    ctx.lineTo(backX + sx * fl - nx * fl * 0.5, backY + sy * fl - ny * fl * 0.5)
    ctx.stroke()
  }
}

/**
 * 하늘 — 별과 달.
 *
 * 좌표는 만들 때 한 번만 굽는다. 매 프레임 난수를 뽑으면 별이 깜빡이는 게 아니라 **춤춘다**.
 * 시차는 거의 0이다 (아주 멀리 있으니까). 그래서 카메라가 움직여도 하늘은 거의 제자리다.
 */
function bakeStars(): Float32Array {
  const tab = new Float32Array(DRAW.stars * 3)
  for (let i = 0; i < DRAW.stars; i++) {
    // valueNoise 는 시드가 다르면 다른 파형이라, 축마다 다른 시드로 뽑으면 격자가 안 생긴다.
    tab[i * 3] = (valueNoise(i * 1.7, 101) + 1) * 0.5
    tab[i * 3 + 1] = (valueNoise(i * 2.3, 202) + 1) * 0.5
    tab[i * 3 + 2] = (valueNoise(i * 3.1, 303) + 1) * 0.5
  }
  return tab
}

function drawSky(ctx: CanvasRenderingContext2D, cam: Camera, stars: Float32Array, elapsed: number, sky: SkyPalette): void {
  // 달 — 초승달 + 달무리. 무리는 알파 낮은 큰 원 두 겹뿐이다 (그림자·필터 금지, A5).
  const mx = cam.w * DRAW.moonX
  const my = cam.h * DRAW.moonY
  ctx.fillStyle = THEME.moon
  ctx.globalAlpha = 0.05
  ctx.beginPath()
  ctx.arc(mx, my, DRAW.moonR * 2.6, 0, TAU)
  ctx.fill()
  ctx.globalAlpha = 0.09
  ctx.beginPath()
  ctx.arc(mx, my, DRAW.moonR * 1.7, 0, TAU)
  ctx.fill()
  ctx.globalAlpha = 0.55
  ctx.beginPath()
  ctx.arc(mx, my, DRAW.moonR, 0, TAU)
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.fillStyle = sky.sky0
  ctx.beginPath()
  ctx.arc(mx - DRAW.moonR * DRAW.moonInset, my - DRAW.moonR * DRAW.moonInset, DRAW.moonR, 0, TAU)
  ctx.fill()

  ctx.fillStyle = THEME.star
  const drift = cam.x * DRAW.starParallax * cam.scale
  for (let i = 0; i < DRAW.stars; i++) {
    const u = stars[i * 3] ?? 0
    const v = stars[i * 3 + 1] ?? 0
    const b = stars[i * 3 + 2] ?? 0
    // 화면 위쪽 절반에만. 아래쪽은 능선과 지면이 먹는다.
    const sy = v * cam.h * 0.5
    let sx = u * cam.w - drift
    // 화면 폭으로 감싼다. 카메라가 멀리 가도 하늘이 비지 않는다.
    sx = ((sx % cam.w) + cam.w) % cam.w
    const size = DRAW.starSizePx * (0.5 + b)
    // 밝은 별 몇은 천천히 숨쉰다 — 시계는 sim elapsed (A1: 렌더는 읽기만).
    const tw = b > 0.75 ? 0.75 + 0.25 * Math.sin(elapsed * 0.8 + i * 2.1) : 1
    ctx.globalAlpha = (0.25 + b * 0.55) * tw
    ctx.fillRect(sx, sy, size, size)
  }
  ctx.globalAlpha = 1
}

/**
 * 밤구름 — 하늘보다 반 톤 밝은 길쭉한 덩어리가 아주 느리게 흐른다.
 * 정지화면이던 하늘에 시간이 흐르게 하는 가장 싼 방법이다 (형: "배경이 밋밋해").
 */
function bakeClouds(): Float32Array {
  // u(가로 위상 0..1), v(세로 0..1), 길이 배수, 두께 배수
  const t = new Float32Array(BG.clouds * 4)
  for (let i = 0; i < BG.clouds; i++) {
    // 별과 같은 관례 — valueNoise 시드 분리로 뽑는다 (렌더는 rng 스트림을 만들지 않는다).
    const n = (k: number, seed: number): number => (valueNoise(i * k, seed) + 1) * 0.5
    t[i * 4] = n(1.9, 811)
    t[i * 4 + 1] = 0.08 + n(2.7, 822) * 0.22
    t[i * 4 + 2] = 0.7 + n(3.3, 833) * 0.8
    t[i * 4 + 3] = 0.5 + n(4.1, 844)
  }
  return t
}

function drawClouds(ctx: CanvasRenderingContext2D, cam: Camera, clouds: Float32Array, elapsed: number, sky: SkyPalette): void {
  ctx.fillStyle = sky.cloud
  for (let i = 0; i < BG.clouds; i++) {
    const u = clouds[i * 4] ?? 0
    const v = clouds[i * 4 + 1] ?? 0
    const len = (clouds[i * 4 + 2] ?? 1) * cam.w * 0.28
    const th = (clouds[i * 4 + 3] ?? 1) * 10
    let sx = (u * cam.w + elapsed * BG.cloudDrift * cam.scale * 0.2) % (cam.w + len)
    sx = sx < 0 ? sx + cam.w + len : sx
    const y = v * cam.h
    ctx.globalAlpha = BG.cloudAlpha * 0.5
    // 둥근 끝 막대 세 개를 겹쳐 뭉게 실루엣을 만든다 — 필터 없이.
    ctx.beginPath()
    ctx.ellipse(sx - len / 2, y, len * 0.5, th, 0, 0, TAU)
    ctx.ellipse(sx - len * 0.15, y - th * 0.6, len * 0.3, th * 0.9, 0, 0, TAU)
    ctx.ellipse(sx - len * 0.8, y + th * 0.3, len * 0.28, th * 0.7, 0, 0, TAU)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

/** 산안개 — 가장 먼 능선의 발치를 가로로 지운다. 겹과 겹 사이에 공기가 생긴다. */
function drawMist(ctx: CanvasRenderingContext2D, cam: Camera, sky: SkyPalette): void {
  const top = worldToScreenY(cam, BG.mistHi)
  const bot = worldToScreenY(cam, BG.mistLo)
  ctx.fillStyle = sky.mist
  ctx.globalAlpha = BG.mistAlpha
  ctx.fillRect(0, top, cam.w, Math.max(1, bot - top))
  ctx.globalAlpha = BG.mistAlpha * 0.6
  ctx.fillRect(0, top - (bot - top) * 0.5, cam.w, Math.max(1, (bot - top) * 0.5))
  ctx.globalAlpha = 1
}

/**
 * 소나무 실루엣 — 근경 능선을 따라 선다. 삼각 세 단 + 줄기.
 * "무슨 그림인지 알아보기 어렵다"(형)의 답: 산 능선만으론 밤하늘 그래프다 —
 * 나무가 서야 산이 된다. 자리는 월드에 박아 카메라와 같이 흐른다 (근경 시차).
 */
function bakePines(): Float32Array {
  // x(월드), 높이, 폭 배수
  const t = new Float32Array(BG.pines * 3)
  for (let i = 0; i < BG.pines; i++) {
    const n = (k: number, seed: number): number => (valueNoise(i * k, seed) + 1) * 0.5
    t[i * 3] = BG.pineX0 + ((BG.pineX1 - BG.pineX0) * (i + n(1.3, 911) * 0.8)) / BG.pines
    t[i * 3 + 1] = BG.pineHMin + n(2.1, 922) * (BG.pineHMax - BG.pineHMin)
    t[i * 3 + 2] = 0.7 + n(2.9, 933) * 0.6
  }
  return t
}

function drawPines(
  ctx: CanvasRenderingContext2D, cam: Camera, pines: Float32Array, nearTab: Float32Array, sky: SkyPalette,
): void {
  ctx.fillStyle = sky.pine
  for (let i = 0; i < BG.pines; i++) {
    const wx = pines[i * 3] ?? 0
    const h = pines[i * 3 + 1] ?? 2
    const wmul = pines[i * 3 + 2] ?? 1
    // 근경 능선과 같은 시차로 선다 — 능선 높이를 그대로 발밑으로 쓴다.
    const px = (wx - cam.x) * BG.nearParallax * cam.scale + cam.w * 0.5
    if (px < -60 || px > cam.w + 60) continue
    const u = (wx * BG.nearParallax - RIDGE_X0) / RIDGE_STEP
    const j = u < 0 ? 0 : u > RIDGE_N - 2 ? RIDGE_N - 2 : u | 0
    const footWorld = nearTab[j] ?? BG.nearBase
    const foot = worldToScreenY(cam, footWorld)
    const hp = h * cam.scale * 0.55
    const wp = hp * 0.42 * wmul
    // 줄기
    ctx.fillRect(px - 1.5, foot - hp * 0.25, 3, hp * 0.25)
    // 삼각 세 단
    for (let tLv = 0; tLv < 3; tLv++) {
      const ty = foot - hp * (0.2 + tLv * 0.27)
      const tw = wp * (1 - tLv * 0.24)
      ctx.beginPath()
      ctx.moveTo(px, ty - hp * 0.33)
      ctx.lineTo(px - tw, ty)
      ctx.lineTo(px + tw, ty)
      ctx.closePath()
      ctx.fill()
    }
  }
}

/**
 * 지면의 결 — 짧은 풀 몇 포기. 지면선 하나만 있으면 바닥이 '선'이지 '땅'이 아니다.
 * 월드 좌표에 박아 두어 카메라와 같이 흐른다 (시차 1).
 */
function bakeTufts(): Float32Array {
  const tab = new Float32Array(DRAW.tufts * 2)
  for (let i = 0; i < DRAW.tufts; i++) {
    tab[i * 2] = RIDGE_X0 + ((valueNoise(i * 1.31, 404) + 1) * 0.5) * (RIDGE_X1 - RIDGE_X0)
    tab[i * 2 + 1] = 0.4 + (valueNoise(i * 2.11, 505) + 1) * 0.5
  }
  return tab
}

function drawTufts(ctx: CanvasRenderingContext2D, cam: Camera, w: World, tufts: Float32Array): void {
  ctx.strokeStyle = THEME.grass
  ctx.lineWidth = DRAW.tuftW
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i < DRAW.tufts; i++) {
    const wx = tufts[i * 2] ?? 0
    const h = (tufts[i * 2 + 1] ?? 1) * DRAW.tuftH
    const sx = worldToScreenX(cam, wx)
    if (sx < -8 || sx > cam.w + 8) continue
    // 풀은 그 자리 땅에서 난다 (sim/terrain.ts).
    const g = groundAt(w.stage, wx)
    ctx.moveTo(sx, worldToScreenY(cam, g))
    ctx.lineTo(sx + h * cam.scale * 0.35, worldToScreenY(cam, g + h))
  }
  ctx.stroke()
}

/** 화면을 가로지르며 땅을 표본할 간격 (px). 언덕은 완만해서 이만큼이면 곡선으로 읽힌다. */
const GROUND_STEP_PX = 6

/**
 * 땅. 평지(대부분의 판)는 예전처럼 사각형 한 장 + 지면선 한 줄이다.
 * 언덕이 있으면 화면 왼쪽부터 오른쪽까지 6px마다 땅 높이를 재어 꺾은선을 긋고 그 아래를 채운다.
 * 표본은 화면 좌표라 줌에 따라 자동으로 촘촘해진다. 색은 평지와 똑같다 — 땅은 땅이다.
 */
/**
 * ★ 땅은 **그림**이다 (2026-09-20, 형: "땅 랜더링도 적절하게 배경만들어"). public/bg/ground.webp — 풀이 듬성한 다져진 흙길의 단면.
 *   굽는 법은 tools/preview bakeGround: 좌우로 뒤집은 것을 옆에 붙여 구웠으므로 **그대로 이어 붙이면 이음매가 없다.**
 *   월드 좌표에 못 박아 카메라와 같이 흐른다. 띠의 아래는 띠가 녹아든 그 색(bottom)으로 채운다.
 *   언덕이 있는 판은 띠를 **세로 조각**으로 썰어 조각마다 그 자리 땅 높이에 건다.
 */
const GROUND_ART = {
  /** 띠 한 장(2048px)이 덮는 거리 (m) — 풀포기와 자갈이 사람 크기에 맞는 값. 깊이는 여기서 나온다 (≈2.2m). */
  tileM: 26,
  /** 띠에서 땅의 겉(발이 닿는 선)이 있는 높이 (0~1) — bakeGround 가 돌려준 값. 그 위는 풀끝이다. */
  surfV: 0.109,
  bottom: '#12151e',
  /** 하늘의 시각에 맞춰 땅색(sky.ground)을 이만큼 덮는다 — 밤의 땅과 노을의 땅이 같은 갈색이면 안 된다. */
  tint: 0.38,
  /** 언덕을 써는 조각의 폭 (px) */
  slicePx: 8,
} as const

function drawGroundArt(ctx: CanvasRenderingContext2D, cam: Camera, w: World, sky: SkyPalette): boolean {
  const im = backdrop('ground')
  if (im === null) return false
  const tw = GROUND_ART.tileM * cam.scale
  const th = tw * (im.naturalHeight / im.naturalWidth)
  const up = th * GROUND_ART.surfV
  if (!hasHills(w.stage)) {
    const groundY = worldToScreenY(cam, 0)
    const top = groundY - up
    ctx.fillStyle = GROUND_ART.bottom
    ctx.fillRect(0, top + th - 1, cam.w, Math.max(0, cam.h - top - th + 2))
    const first = Math.floor(screenToWorldX(cam, 0) / GROUND_ART.tileM) * GROUND_ART.tileM
    for (let sx = worldToScreenX(cam, first); sx < cam.w; sx += tw) ctx.drawImage(im, sx, top, tw + 1, th)
    ctx.globalAlpha = GROUND_ART.tint
    ctx.fillStyle = sky.ground
    ctx.fillRect(0, groundY, cam.w, Math.max(0, cam.h - groundY))
    ctx.globalAlpha = 1
    return true
  }
  const step = GROUND_ART.slicePx
  const sw = (step / tw) * im.naturalWidth
  for (let sx = 0; sx < cam.w; sx += step) {
    const wx = screenToWorldX(cam, sx + step / 2)
    const gy = worldToScreenY(cam, groundAt(w.stage, wx))
    const f = wx / GROUND_ART.tileM
    const u = Math.min((f - Math.floor(f)) * im.naturalWidth, im.naturalWidth - sw)
    ctx.drawImage(im, u, 0, sw, im.naturalHeight, sx, gy - up, step + 0.5, th)
    ctx.fillStyle = GROUND_ART.bottom
    ctx.fillRect(sx, gy - up + th - 1, step + 0.5, Math.max(0, cam.h - gy + up - th + 2))
    ctx.globalAlpha = GROUND_ART.tint
    ctx.fillStyle = sky.ground
    ctx.fillRect(sx, gy, step + 0.5, Math.max(0, cam.h - gy))
    ctx.globalAlpha = 1
  }
  return true
}

function drawGround(ctx: CanvasRenderingContext2D, cam: Camera, w: World, sky: SkyPalette): boolean {
  if (drawGroundArt(ctx, cam, w, sky)) return true
  drawGroundFlat(ctx, cam, w, sky)
  return false
}

/** 그림이 아직 안 떴을 때(그리고 헤드리스 프로브)의 땅 — 예전 그대로다. */
function drawGroundFlat(ctx: CanvasRenderingContext2D, cam: Camera, w: World, sky: SkyPalette): void {
  if (!hasHills(w.stage)) {
    const groundY = worldToScreenY(cam, 0)
    ctx.fillStyle = sky.ground
    ctx.fillRect(0, groundY, cam.w, cam.h - groundY)
    ctx.strokeStyle = sky.groundLine
    ctx.lineWidth = BG.groundLineW
    ctx.beginPath()
    ctx.moveTo(0, groundY)
    ctx.lineTo(cam.w, groundY)
    ctx.stroke()
    return
  }
  ctx.beginPath()
  ctx.moveTo(-2, worldToScreenY(cam, groundAt(w.stage, screenToWorldX(cam, -2))))
  for (let sx = 0; sx <= cam.w + GROUND_STEP_PX; sx += GROUND_STEP_PX) {
    ctx.lineTo(sx, worldToScreenY(cam, groundAt(w.stage, screenToWorldX(cam, sx))))
  }
  ctx.lineTo(cam.w + 2, cam.h + 2)
  ctx.lineTo(-2, cam.h + 2)
  ctx.closePath()
  ctx.fillStyle = sky.ground
  ctx.fill()
  // 능선 — 채운 뒤에 윗선만 다시 긋는다 (닫힌 경로를 stroke 하면 화면 아래 테두리까지 그려진다).
  ctx.strokeStyle = sky.groundLine
  ctx.lineWidth = BG.groundLineW
  ctx.beginPath()
  ctx.moveTo(-2, worldToScreenY(cam, groundAt(w.stage, screenToWorldX(cam, -2))))
  for (let sx = 0; sx <= cam.w + GROUND_STEP_PX; sx += GROUND_STEP_PX) {
    ctx.lineTo(sx, worldToScreenY(cam, groundAt(w.stage, screenToWorldX(cam, sx))))
  }
  ctx.stroke()
}

/**
 * 배경 그림 — 하늘의 시각(sky.name)마다 한 장. public/bg/*.webp.
 *
 * 그림은 "산의 밑동이 그림의 아래 12% 에서 어둠으로 꺼지게" 받았다 — 그 선(BACKDROP.baseV)을 궁수가 딛는
 * 땅의 화면 높이에 맞추고, 그 위를 화면 폭에 꽉 차게(cover) 덮는다. 땅은 그 위에 지금처럼 그린다.
 * 카메라가 움직이면 아주 조금만 따라 밀린다 (먼 산의 시차). 그림은 화면보다 조금 크게 깔아 그 여유를 만든다.
 */
const BACKDROP = {
  file: { '여명 전': 'predawn', '새벽': 'dawn', '안개 아침': 'mist', '노을': 'sunset', '밤': 'night' } as Record<string, string>,
  /** 산 띠에서 산의 밑동이 있는 높이 (0~1) — tools/preview bakeBackdrop 의 SPLIT 에서 나온다: (0.9−0.34)/(0.93−0.34). */
  baseV: 0.95,
  /** 화면보다 이만큼 크게 깐다 — 시차로 밀릴 여유. */
  over: 1.08,
  /** 카메라가 1m 갈 때 밀리는 양 (px 배수). 하늘은 산보다 덜 움직인다. */
  parallaxRidge: 0.02,
  parallaxSky: 0.006,
  /** 산 띠가 하늘 영역(화면 위 ~ 땅)에서 차지할 수 있는 최대 비율. */
  ridgeMax: 0.7,
  /** 산 띠에서 산의 몸통(불투명)이 시작되는 높이 (0~1, sunset-ridge 를 재니 0.238) — 하늘은 적어도 여기까지 내려와야 틈이 안 뜬다. */
  ridgeBodyV: 0.24,
  /**
   * 그림 위에 얹는 어둠 — 앞에 선 것들과 HUD 글자가 배경보다 밝아야 한다. 밝은 시각일수록 많이 덮는다
   * (안개 아침은 하늘이 거의 흰색이라 그대로 두면 왼쪽 위 숫자와 판 설명이 묻혔다).
   */
  dim: { predawn: 0.14, dawn: 0.26, mist: 0.42, sunset: 0.16, night: 0.16 } as Record<string, number>,
  /** HUD 가 서는 화면 위쪽의 그늘 — 위에서 이만큼(화면 높이 비율)에 걸쳐 옅어진다. */
  hudShade: 0.34,
  hudShadeAlpha: 0.42,
} as const

/**
 * 두 겹이다 (tools/preview bakeBackdrop): **하늘은 화면 위에, 산은 땅에** 못 박는다.
 * 한 장을 폭에 맞춰 덮으면 가로로 긴 화면에서 하늘과 달이 통째로 잘리고 산이 판 이름을 덮는다.
 */
let hudShade: CanvasGradient | null = null
let hudShadeH = -1
let hudShadeSky = ''

function drawBackdrop(ctx: CanvasRenderingContext2D, cam: Camera, sky: SkyPalette): boolean {
  const file = BACKDROP.file[sky.name]
  if (file === undefined) return false
  const top = backdrop(`${file}-sky`)
  const ridge = backdrop(`${file}-ridge`)
  if (top === null || ridge === null) return false
  // ★ 두 그림 다 **가로세로 같은 배율**로만 키운다 (2026-09-21, 형: "가로나 세로로 플레이하거나 웹에서 할때
  // 배경이미지 찌그러지는데"). 예전에는 산을 세로로만 누르고 하늘 아래 띠를 세로로 늘려 틈을 메웠다 —
  // 화면 비율이 그림과 다르면 그게 그대로 찌그러짐이었다. 이제 남는 쪽은 **잘라낸다**.
  const groundY = worldToScreenY(cam, 0)
  // 시차 — 여유(slack) 안에서만 밀린다. (클로저를 만들지 않는다: 프레임당 할당 0, A5)
  const pan = -cam.x * cam.scale
  // 산 — 폭에 꽉 차게, 밑동을 땅에.
  // 산 띠는 하늘 영역의 ridgeMax 까지만 올라온다 — 멀리 당겨 잡는 판에서는 땅이 화면 중간까지 올라와서,
  // 그대로 두면 산이 달을 가리고 판 이름 뒤까지 올라온다. 넘치면 누르지 않고 **땅 밑으로 내려 묻는다**
  // (밑동은 뒤에 그리는 땅이 가린다).
  const rs = (cam.w * BACKDROP.over) / ridge.naturalWidth
  const rw = ridge.naturalWidth * rs
  const ridgeH = ridge.naturalHeight * rs
  const ry = Math.max(groundY - ridgeH * BACKDROP.baseV, groundY * (1 - BACKDROP.ridgeMax))
  const rSlack = (rw - cam.w) / 2
  const rx = (cam.w - rw) / 2 + Math.max(-rSlack, Math.min(rSlack, pan * BACKDROP.parallaxRidge))
  // 하늘 — 위에 붙이고, 산의 불투명한 몸통까지 닿도록 필요한 만큼 **고르게** 키운다. 넘친 옆은 잘린다.
  const ss = Math.max((cam.w * BACKDROP.over) / top.naturalWidth, (ry + ridgeH * BACKDROP.ridgeBodyV) / top.naturalHeight)
  const sw = top.naturalWidth * ss
  const sSlack = (sw - cam.w) / 2
  const sx = (cam.w - sw) / 2 + Math.max(-sSlack, Math.min(sSlack, pan * BACKDROP.parallaxSky))
  ctx.drawImage(top, sx, 0, sw, top.naturalHeight * ss)
  ctx.drawImage(ridge, rx, ry, rw, ridgeH)
  ctx.globalAlpha = BACKDROP.dim[file] ?? 0.16
  ctx.fillStyle = sky.ground
  ctx.fillRect(0, 0, cam.w, cam.h)
  // HUD 의 그늘 — 글자가 서는 위쪽만 한 번 더 누른다.
  // 그라디언트는 화면 높이나 시각이 바뀔 때만 다시 만든다 (프레임당 할당 0, A5).
  if (hudShade === null || hudShadeH !== cam.h || hudShadeSky !== sky.name) {
    hudShade = ctx.createLinearGradient(0, 0, 0, cam.h * BACKDROP.hudShade)
    hudShade.addColorStop(0, sky.ground)
    hudShade.addColorStop(1, 'rgba(0,0,0,0)')
    hudShadeH = cam.h
    hudShadeSky = sky.name
  }
  ctx.globalAlpha = BACKDROP.hudShadeAlpha
  ctx.fillStyle = hudShade
  ctx.fillRect(0, 0, cam.w, cam.h * BACKDROP.hudShade)
  ctx.globalAlpha = 1
  return true
}

/** 폰이 버거우면 DPR 을 한 단계씩 내린다 (night-main watchLoad 와 같은 셈 · 바닥 VIEW.dprFloor) */
function watchLoad(r: RendererX, dt: number): void {
  if (r.cam.dpr <= r.dprFloor || dt <= 0 || dt > 0.5) return
  r.gaps.push(dt * 1000)
  if (r.gaps.length < 60) return
  const mid = r.gaps.sort((a, b) => a - b)[30]!
  r.gaps.length = 0
  if (mid <= r.slowMs) { r.slowSeen = 0; return }
  if (++r.slowSeen < r.slowRuns) return
  r.slowSeen = 0
  // 지금 실제 DPR 에서 한 단계 — 상한이 3 이고 기기가 2.6 이면 3→2.5 는 아무것도 안 바꾸고 한 번을 버린다
  r.dprCap = Math.max(r.dprFloor, Math.min(r.dprCap, r.cam.dpr) - VIEW.dprStep)
  r.resize()
}

/** 그림판 바깥에서 고르는 것 — 폰 DPR 상한과 DPR 을 내리는 프레임 간격 (산적·바다도적이 쓴다) */
export interface RendererOpts {
  readonly dprCap?: number
  readonly slowMs?: number
  /** DPR 바닥 (없으면 VIEW.dprFloor) · 느린 묶음(60프레임)이 몇 번 잇달아야 내리나 (없으면 1) */
  readonly dprFloor?: number
  readonly slowRuns?: number
}

export function createRenderer(canvas: HTMLCanvasElement, opts: RendererOpts = {}): Renderer {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (ctx === null) throw new Error('Canvas2D 컨텍스트를 얻지 못했다')
  warmBossArt()
  warmFoeArt()

  const r: RendererX = {
    canvas,
    ctx,
    cam: createCamera(),
    fx: createFx(),
    far: bakeRidge(BG.farBase, BG.farAmp, BG.farFreq, 11),
    near: bakeRidge(BG.nearBase, BG.nearAmp, BG.nearFreq, 23),
    faint: bakeRidge(BG.faintBase, BG.faintAmp, BG.faintFreq, 37),
    pines: bakePines(),
    clouds: bakeClouds(),
    stars: bakeStars(),
    tufts: bakeTufts(),
    grad: null,
    gradH: -1,
    gradSky: "",
    dead: false,
    dprCap: opts.dprCap ?? (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? VIEW.touchDprCap : VIEW.dprCap),
    slowMs: opts.slowMs ?? VIEW.slowFrameMs,
    dprFloor: opts.dprFloor ?? VIEW.dprFloor,
    slowRuns: opts.slowRuns ?? 1,
    slowSeen: 0,
    gaps: [],

    resize(): void {
      resizeCamera(r.cam, r.canvas, r.dprCap)
      // 그라디언트 객체는 크기가 바뀔 때만 다시 만든다 (프레임당 할당 0)
      r.grad = null
      r.gradH = -1
      r.gradSky = ""
    },

    draw(w: World, alpha: number, dtReal: number, hud: HudState): void {
      if (r.dead) return
      const cam = r.cam
      const c = r.ctx
      // dpr 스케일을 여기서 한 번만 건다. 이후 모든 좌표는 CSS 픽셀이다.
      c.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0)

      // 갱신 → 수집 순서. 반대로 하면 이번 프레임에 쌓인 히트스톱이 같은 프레임에 한 번 깎이고,
      // 새로 태어난 파티클이 수명을 한 프레임 잃는다.
      updateFx(r.fx, dtReal)
      pumpEvents(r.fx, w)
      updateCamera(cam, w, dtReal)

      // ── 이 판의 하늘 (render/sky.ts) ──
      // 장이 곧 하루의 시각이다. 진행 표시 UI 백 개보다 강한 게 하늘이 달라지는 것이고,
      // 비용은 색 상수 다섯 벌뿐이다. **몸 색은 안 건드린다** — 실루엣 계약(GDD 8장)은 그대로.
      const sky = skyOf(w.stage.id)
      if (r.grad === null || r.gradH !== cam.h || r.gradSky !== sky.name) {
        r.gradSky = sky.name
        const g = c.createLinearGradient(0, 0, 0, cam.h)
        g.addColorStop(0, sky.sky0)
        g.addColorStop(1, sky.sky1)
        r.grad = g
        r.gradH = cam.h
      }
      watchLoad(r, dtReal)

      // 하늘은 능선보다 먼저. 별이 산 위로 뜨면 산이 유리가 된다.
      // ★ 배경은 **그림**이다 (2026-09-20) — 그 시각의 그림이 있으면 하늘·구름·능선·안개·솔을 통째로 대신한다.
      //   없거나 아직 안 왔으면 예전 벡터 풍경이 선다.
      // 판의 그림이 화면을 다 덮으면 그 아래 하늘 칠은 헛일이다 — 폰에서 한 화면을 두 번 칠하던 것 (형 11-10)
      if (sceneHooks?.backdrop?.(c, cam, w) === true) {
        // 판이 제 그림을 깔았다 (setSceneHooks)
      } else if ((c.fillStyle = r.grad, c.fillRect(0, 0, cam.w, cam.h), !drawBackdrop(c, cam, sky))) {
        drawSky(c, cam, r.stars, w.elapsed, sky)
        drawClouds(c, cam, r.clouds, w.elapsed, sky)
        drawRidge(c, cam, r.faint, BG.faintParallax, sky.ridgeFaint)
        drawMist(c, cam, sky)
        drawRidge(c, cam, r.far, BG.farParallax, sky.ridgeFar)
        drawRidge(c, cam, r.near, BG.nearParallax, sky.ridgeNear)
        drawPines(c, cam, r.pines, r.near, sky)
      }

      // ── 땅 — 평지면 한 줄, 언덕이 있으면 꺾은선을 따라 (sim/terrain.ts) ──
      // 그림 땅에는 풀이 이미 그려져 있다 — 선으로 그은 풀포기는 그림이 없을 때만.
      if (sceneHooks?.ownGround !== true && !drawGround(c, cam, w, sky)) drawTufts(c, cam, w, r.tufts)
      sceneHooks?.ground?.(c, cam, w)

      // ── 그림자 — 가장 싼 입체감 (docs/MEGAHIT.md §4-2, 렌즈 ⑥ "전부 떠 있다") ──
      // 지면 위·과녁 아래. 색을 새로 만들지 않고 지면색을 알파로 겹칠 뿐이다 (GDD 8장).
      // 땅을 딛는 것만 그린다 — 공중 과녁·드론은 발이 없으므로 그림자도 없다.
      for (let i = 0; i < w.targets.length; i++) {
        const t = w.targets[i]
        if (t === undefined || !t.alive || t.falling) continue
        if (t.kind === 'aerial' || (t.kind === 'archer' && t.look === 3)) continue
        // 나는 꿩과 물속의 잉어도 땅에 그림자가 없다.
        if (t.kind !== 'archer' && t.kind !== 'boss' && t.look >= ANIMAL_LOOK + 2) continue
        // 창가의 사수는 건물 안이라 땅에 그림자를 못 드리운다.
        if (t.kind === 'archer' && (t.look === 1 || t.look === 2)) continue
        drawShadow(c, sky, worldToScreenX(cam, t.x), worldToScreenY(cam, groundAt(w.stage, t.x) + (sceneHooks?.lift?.(w, t) ?? 0)), t.r * 2 * cam.scale)
      }
      // 궁수 — 키는 골반+다리라 몸 반경이 아니라 실제 화면 높이를 준다. 궁수의 발밑은 언제나 0이다.
      drawShadow(c, sky, worldToScreenX(cam, w.archer.x), worldToScreenY(cam, 0), 1.6 * cam.scale)

      // ── '한 발' — 배경이 물러난다 (docs/MEGAHIT.md §2) ──
      // 채도를 죽이는 필터는 금지다 (A5). 대신 **하늘의 가장 어두운 색을 한 겹 덮는다** —
      // 배경만 가라앉고 그 위에 그려질 과녁·화살·궁수는 그대로 밝게 남는다. fillRect 하나다.
      const one = oneShotAmount(r.fx)
      if (one > 0.002) {
        c.globalAlpha = one * P.render.oneShotDim
        c.fillStyle = sky.pine
        c.fillRect(0, 0, cam.w, cam.h)
        c.globalAlpha = 1
      }

      // 건물은 과녁보다 먼저 — 사수는 창 **안**에 있다. 그리고 적이 죽어도 여기 남는다.
      // ★ 순서: 건물 속 사수 → 건물(창틀) → 밖의 적·과녁 → (궁수) → 날아다니는 것. drawTargets 의 주석.
      drawBuildings(c, cam, w)
      drawTargets(c, cam, w, alpha, r.fx, true)
      // 창틀·창턱은 창 안의 사람보다 나중 — 벽이 하반신을 가린다는 말의 마침표다.
      drawBuildingFronts(c, cam)
      // 깃발은 과녁보다 먼저 — 과녁 위로 천이 지나가면 조준을 가린다 (C1).
      drawWindFlag(c, cam, w)
      // 쓰러진 적은 과녁·화살보다 **먼저** — 시체가 살아 있는 것들을 가리면 안 된다.
      drawCorpseLayer(c, cam, r.fx, sceneHooks?.corpse)
      drawTargets(c, cam, w, alpha, r.fx, false)
      // 패링 성공의 흰 번쩍임은 **궁수보다 먼저** 칠한다 — 뒤에 칠하면 그 순간의 칼을 덮는다
      // (2026-09-10 feel-lens). 빛이 뒤에서 터지고 그 앞에 사람과 칼이 서 있어야 맞다.
      drawFxFlash(c, cam, r.fx)
      drawArcher(c, cam, w, alpha)
      // 방패는 궁수보다 나중 — 앞에 세운 물건이니 앞에 그린다 (game/defense.ts).
      drawShield(c, cam, w)
      // 날아다니는 것이 **맨 위**다 — 내 화살도 적의 것도. 무엇에도 안 가려져야 피하고 읽는다.
      if (!BOOST.on) drawTrails(c, cam, w) // 막기 판은 밤 판처럼 리본 궤적 없이 (drawArrows 가 짧은 꼬리를 긋는다)
      drawArrows(c, cam, w, alpha)
      drawEnemyShots(c, cam, w)
      drawBodyPins(c, cam, w, r.fx)
      drawFx(c, cam, r.fx)
      drawHud(c, cam, w, hud)
    },

    dispose(): void {
      r.dead = true
      r.grad = null
    },
  }

  r.resize()
  return r
}

export function getCamera(r: Renderer): Camera {
  return (r as RendererX).cam
}

/** 게임 루프가 히트스톱을 읽는 통로. Fx 인스턴스를 밖으로 노출하지 않기 위함. */
export function getHitStopMs(r: Renderer): number {
  return hitStopMs((r as RendererX).fx)
}

/**
 * '한 발'의 세기 0..1 (docs/MEGAHIT.md §2). 게임 루프가 이걸로 sim의 **벽시계**를 늘린다.
 * 히트스톱과 같은 급이다 — 스텝 수는 그대로고 실시간 배치만 달라지므로 결정론은 무사하다 (A1).
 */
export function getOneShot(r: Renderer): number {
  return oneShotAmount((r as RendererX).fx)
}
