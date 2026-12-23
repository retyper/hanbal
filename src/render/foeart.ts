/**
 * 적의 몸 — **그림** (2026-09-20, 형: "캐릭터 적군 보스 등등도 전부 에셋 받아서 적용해야지.")
 *
 * 사람 적은 〈몸통·머리·다리〉만 그림이다. **팔과 무기는 여전히 절차적으로 그린다** (render/foe.ts) —
 * 나를 겨누는 팔, 당겨지는 시위, 물려 있는 화살이 이 게임의 예고(windup)라서 그림에 굳히면 안 된다.
 * 그래서 그림은 "팔 없는 몸"으로 받았다 (public/sprites/foe-*.png · 출처는 같은 폴더).
 *
 * 보스(render/bossart.ts)와 같은 원리다:
 * 1. **그림의 머리가 sim 의 헤드샷 자리에 온다.** 기준점은 머리 중심이고, 크기는 〈머리 → 발밑〉으로 정한다.
 * 2. 그림이 아직 안 떴거나 헤드리스면 false — 부르는 쪽이 벡터 몸을 그린다. 폴백은 지우지 않는다.
 * 3. 읽기만 한다 (A1). 프레임당 힙 할당 0 (A5).
 *
 * 아래 숫자는 손맛 노브가 아니라 **그림 한 장 한 장의 좌표**다. 재는 법: tools/preview (?hit=1).
 */
import { sprite } from './sprites.ts'
import { BOOST, drawPinBoost } from './boost.ts'
import { PIRATE_VISIBILITY as V } from '../tune/params.ts'

interface FoeArt {
  /** 머리 중심 — 그림 안의 자리 (0~1). */
  readonly headU: number
  readonly headV: number
  /** 발밑의 v. */
  readonly footV: number
  /** 어깨 — 팔이 나오는 자리. 그림은 왼쪽을 본다. */
  readonly shU: number
  readonly shV: number
}

/**
 * drawFoeArt 가 채우는 어깨의 화면 자리. ★ 팔은 여기서 나온다 (2026-09-20 두 번째 판).
 * 첫 판은 그림을 겨냥각에 따라 기우는 머리에 못 박아서 적이 겨눌 때마다 늘었다 줄었고, 팔은 코드의 어깨에서 나와 몸과 따로 놀았다.
 * sim 의 헤드샷 자리는 **곧게 선** 몸의 머리(target.y + r·archerHeadUp)다 — 기울기는 애초에 그림의 것이었다. 그래서 그림은 곧게 세운다.
 */
export const FOE_SH = { x: 0, y: 0 }

const ART = {
  archer: { headU: 0.5, headV: 0.112, footV: 0.985, shU: 0.47, shV: 0.31 },
  armored: { headU: 0.485, headV: 0.112, footV: 0.985, shU: 0.5, shV: 0.31 },
  gunner: { headU: 0.345, headV: 0.2, footV: 0.985, shU: 0.6, shV: 0.35 },
  slinger: { headU: 0.43, headV: 0.108, footV: 0.985, shU: 0.62, shV: 0.3 },
} as const satisfies Record<string, FoeArt>

export type FoeArtName = keyof typeof ART

/** 적의 테두리 빛 — 위협색(THEME.threat 계열). 몸 높이에 비례해 번진다. */
const RIM = { color: 'rgba(255, 96, 64, 0.95)', perHeight: 0.09, minPx: 4 } as const

/** 미리 받아 둔다 — 안 그러면 적이 나온 첫 몇 프레임은 벡터였다가 그림으로 툭 바뀐다. */
export function warmFoeArt(): void {
  for (const name of Object.keys(ART)) sprite(`foe-${name}`)
  for (let i = 0; i < SCOUT.length; i++) sprite(`foe-scout-${i}`)
  sprite('foe-falcon-a')
  sprite('foe-falcon-b')
  for (const name of Object.keys(PROP)) sprite(name)
  for (const c of CORPSE) sprite(c.name)
  for (const name of BOSS_CORPSE) sprite(name)
  for (const name of Object.keys(HERO)) sprite(`hero-${name}`)
  for (const name of Object.keys(TARGET)) sprite(`target-${name}`)
  for (const k of Object.keys(ARM) as (keyof typeof ARM)[]) { sprite(ARM[k].upper); sprite(ARM[k].fore) }
  sprite('limb-fist')
  sprite('prop-pole')
  sprite('prop-gun')
  sprite('prop-pennant')
  for (const n of ['hare-a', 'hare-b', 'hare-dead', 'deer-a', 'deer-b', 'deer-dead', 'pheasant-a', 'pheasant-b', 'pheasant-dead', 'carp-a', 'carp-dead', 'pond']) sprite(`animal-${n}`)
  for (const n of ['prop-shield', 'prop-shield-broken', 'prop-crown', 'prop-rope', 'prop-sheath', 'prop-rail', 'prop-sword']) sprite(n)
  sprite('fly-soul')
  sprite('fly-ball')
  for (const id of Object.keys(BOW_STRIP)) sprite(`bowstrip-${id}`)
  for (const name of Object.values(FLY)) sprite(name)
  for (const c of SHOT_ART) if (c !== null) sprite(c.name)
}

/**
 * 적의 몸을 그림으로 그린다. 그렸으면 true.
 * (hx, hy) 머리 중심의 화면 자리 (sim 의 헤드샷 자리) · footY 발밑의 화면 y.
 * 그림은 전부 **왼쪽(궁수 쪽)** 을 본다. faceRight 면 뒤집는다.
 */
export function drawFoeArt(
  ctx: CanvasRenderingContext2D, name: FoeArtName, hx: number, hy: number, footY: number, faceRight: boolean,
): boolean {
  const im = sprite(`foe-${name}`)
  if (im === null) return false
  const art = ART[name]
  const span = (art.footV - art.headV) * im.naturalHeight
  if (span <= 0 || footY <= hy) return false
  const s = (footY - hy) / span
  const dw = im.naturalWidth * s
  const dh = im.naturalHeight * s
  // ★ 적은 **눈에 띄어야 한다.** 그린 적은 예전의 빨간 막대보다 어두워서 밤·노을 배경에 묻힌다 (남빛 총통수가 특히).
  //   캔버스의 그림자는 그림의 알파를 따라 번지므로, 위협색 그림자를 오프셋 없이 주면 **실루엣을 두른 붉은 테**가 된다.
  ctx.save()
  ctx.shadowColor = RIM.color
  ctx.shadowBlur = BOOST.on ? 0 : Math.max(RIM.minPx, dh * RIM.perHeight) // 막기 판은 폰 GPU 가 그림자 번짐에서 가장 버벅였다 (11-16)
  const dir = faceRight ? -1 : 1
  ctx.translate(hx, hy)
  ctx.scale(dir, 1)
  ctx.drawImage(im, -art.headU * dw, -art.headV * dh, dw, dh)
  ctx.restore()
  FOE_SH.x = hx + dir * (art.shU - art.headU) * dw
  FOE_SH.y = hy + (art.shV - art.headV) * dh
  return true
}

/**
 * 그리지 않고 **어깨의 자리만** 구한다 — 팔·활의 자리는 몸보다 먼저 정해져야 해서 (foe.ts 는 어깨에서 그립을 뻗는다).
 * 그림이 아직 안 떴으면 false. 인자는 drawFoeArt 와 같다.
 */
export function foeShoulder(name: FoeArtName, hx: number, hy: number, footY: number, faceRight: boolean): boolean {
  const im = sprite(`foe-${name}`)
  if (im === null) return false
  const art = ART[name]
  const span = (art.footV - art.headV) * im.naturalHeight
  if (span <= 0 || footY <= hy) return false
  const s = (footY - hy) / span
  const dir = faceRight ? -1 : 1
  FOE_SH.x = hx + dir * (art.shU - art.headU) * im.naturalWidth * s
  FOE_SH.y = hy + (art.shV - art.headV) * im.naturalHeight * s
  return true
}

/**
 * 척후 — **칼을 내리치며 달려오는 4컷** (2026-09-20 두 번째 판, 형: "판떼기가 흔들려오는거같아. 칼을 휘두르며 달려오는 모션이어야해").
 * 컷마다 자세가 달라 트림된 크기가 다르다 — srcH 는 원본에서의 키(px)라, 그걸로 **네 컷의 배율을 하나로** 맞춘다 (안 그러면 컷마다 사람이 커졌다 작아진다).
 * 그림은 오른쪽을 본다.
 *
 * ★ 기준점은 **발밑의 땅**이다 (세 번째 판). 가로는 머리(headU), 세로는 그림의 바닥 = 땅 + air.
 *   컷의 순서는 **디딤 → 뜸 → 디딤 → 뜸** 이다: 디딘 컷(0·2)은 앞발이 땅에 닿고, 뜬 컷(1·3)은 두 발이 다 공중이라
 *   air(곧게 선 키 대비)만큼 띄운다. 머리는 저절로 디딜 때 낮고 뜰 때 높다 — 그게 달리기의 오르내림이다.
 */
const SCOUT = [
  { headU: 0.65, srcH: 396, air: 0 },
  { headU: 0.586, srcH: 342, air: 0.05 },
  { headU: 0.572, srcH: 309, air: 0 },
  { headU: 0.808, srcH: 320, air: 0.08 },
] as const
/** 원본에서 곧게 선 사람의 키 (px) — 주인공·적 시트와 같은 비례로 받았다. */
const SCOUT_STAND = 360

/** phase 는 달리기의 위상 (rad). hx 는 머리의 가로 자리, soleY 는 발밑의 땅. tall 은 곧게 선 사람의 키 (px). */
export function drawScoutArt(
  ctx: CanvasRenderingContext2D, phase: number, hx: number, soleY: number, tall: number, faceLeft: boolean,
): boolean {
  const n = SCOUT.length
  const i = ((Math.floor((phase / (Math.PI * 2)) * n) % n) + n) % n
  const im = sprite(`foe-scout-${i}`)
  if (im === null) return false
  const f = SCOUT[i]
  if (f === undefined) return false
  const dh = tall * (f.srcH / SCOUT_STAND)
  const dw = dh * (im.naturalWidth / im.naturalHeight)
  ctx.save()
  ctx.shadowColor = RIM.color
  ctx.shadowBlur = BOOST.on ? 0 : Math.max(RIM.minPx, tall * RIM.perHeight)
  ctx.translate(hx, soleY - f.air * tall)
  ctx.scale(faceLeft ? -1 : 1, 1)
  ctx.drawImage(im, -f.headU * dw, -dh, dw, dh)
  ctx.restore()
  return true
}

/**
 * 매 — 두 컷 (날개를 든 a · 내린 b). 기준점은 **눈**이다 — sim 의 급소(foeWeakSpot 3)가 눈이라서.
 * perRx 는 그림의 긴 변이 몸 반경(rx)의 몇 배인가다. 두 컷은 트림된 크기가 달라(날개를 들면 세로로 길다)
 * 같은 값을 쓰면 몸이 커졌다 작아졌다 한다 — 원본에서 **몸길이가 같도록** 잰 두 값이다 (몸길이 ≈ 2.2rx).
 */
const FALCON = {
  a: { eyeU: 0.12, eyeV: 0.805, perRx: 2.7 },
  b: { eyeU: 0.115, eyeV: 0.147, perRx: 2.36 },
} as const

/** 매를 그림으로 그린다. (ex, ey) 눈의 화면 자리 · rx 몸의 반경 · wingsUp 날개를 든 컷인가. */
export function drawFalconArt(
  ctx: CanvasRenderingContext2D, ex: number, ey: number, rx: number, wingsUp: boolean,
): boolean {
  const im = sprite(wingsUp ? 'foe-falcon-a' : 'foe-falcon-b')
  if (im === null) return false
  const f = wingsUp ? FALCON.a : FALCON.b
  const s = (rx * f.perRx) / Math.max(im.naturalWidth, im.naturalHeight)
  const dw = im.naturalWidth * s
  const dh = im.naturalHeight * s
  ctx.drawImage(im, ex - f.eyeU * dw, ey - f.eyeV * dh, dw, dh)
  return true
}

/**
 * 물건 — 화차 · 화약궤. 기준점(u, v)을 화면의 한 점에 못 박고, 크기는 〈기준점 → 밑단〉으로 정한다.
 * 화차의 기준점은 **화약궤**다 — sim 의 급소(foeWeakSpot 4)가 거기라서.
 */
const PROP = {
  hwacha: { u: 0.354, v: 0.553, bottomV: 0.99 },
  crate: { u: 0.5, v: 0.62, bottomV: 0.99 },
} as const

export function drawPropArt(
  ctx: CanvasRenderingContext2D, name: keyof typeof PROP, ax: number, ay: number, bottomY: number,
): boolean {
  const im = sprite(name)
  if (im === null) return false
  const a = PROP[name]
  const span = (a.bottomV - a.v) * im.naturalHeight
  if (span <= 0 || bottomY <= ay) return false
  const s = (bottomY - ay) / span
  ctx.drawImage(im, ax - a.u * im.naturalWidth * s, ay - a.v * im.naturalHeight * s, im.naturalWidth * s, im.naturalHeight * s)
  return true
}

/**
 * 시체 — 나뒹구는 몸 한 장을 래그돌의 각도(ang)로 돌린다. 가라앉으면(settle → 1) **눕는다**:
 * rest 는 그 그림을 땅에 눕히는 각도다 (그림마다 몸의 기울기가 달라서 따로 잰다).
 * span 은 그림의 긴 변이 몸 반경(r)의 몇 배인가 · lift 는 누웠을 때 중심을 땅 위로 올리는 양 (r 배수).
 *
 * ★ span 은 **산 모습의 키에서** 나온다 (2026-09-20, 형: "죽은 시체가 살아있는 원본이랑 크기 동일하게 유지하게 해줘. 갑자기 확 커지잖아").
 *   산 사람의 키는 (1 + archerHeadUp) / 0.89 ≈ 1.82r 이다 (foe.ts). 첫 값 2.9r 은 그 1.6배였다 — 죽는 순간 사람이 거인이 됐다.
 *   널브러진 몸은 팔다리가 벌어진 만큼만 길다: 2.0r. 갓 쓴 총통수는 갓만큼 더 길다.
 */
const CORPSE = [
  /* 0 */ { name: 'dead-archer', rest: -1.1, span: 2.0, lift: 0.29 },
  /* 1 */ { name: 'dead-archer', rest: -1.1, span: 2.0, lift: 0.29 },
  /* 2 */ { name: 'dead-archer', rest: -1.1, span: 2.0, lift: 0.29 },
  /* 3 매     */ { name: 'dead-falcon', rest: 0.25, span: 2.4, lift: 0.7 },
  /* 4 화차   */ { name: 'dead-hwacha', rest: 0, span: 3.0, lift: 0.56 },
  /* 5 총통수 */ { name: 'dead-gunner', rest: -0.95, span: 2.15, lift: 0.31 },
  /* 6 투석군 */ { name: 'dead-slinger', rest: -0.6, span: 2.0, lift: 0.29 },
] as const

/**
 * 보스의 죽은 모습 (look 이 음수 — sim 이 −1 − 보스의 look 으로 보낸다). 유령은 **빈 누더기**로 무너지고(몸이 없는 것들이다),
 * 도깨비·구미호는 눕고, 장승은 쪼개지고, 저승사자는 빈 도포와 갓만 남는다. 쌍눈귀신(2)은 눈알귀신과 같은 누더기를 쓴다.
 * 보스는 나뒹굴지 않는다 — 그 자리에서 **무너진다**: 가라앉는 만큼 세로로 자라 올라 제 크기가 된다.
 */
const BOSS_CORPSE = [
  /* 0 눈알 */ 'dead-boss-0', /* 1 갑주 */ 'dead-boss-1', /* 2 쌍눈 */ 'dead-boss-0', /* 3 폭주 */ 'dead-boss-3',
  /* 4 도깨비 */ 'dead-boss-4', /* 5 구미호 */ 'dead-boss-5', /* 6 장승 */ 'dead-boss-6', /* 7 저승사자 */ 'dead-boss-7',
] as const
/** 죽은 그림의 폭이 몸 반경의 몇 배인가. */
const BOSS_CORPSE_SPAN = 2.4

export function drawCorpseArt(
  ctx: CanvasRenderingContext2D, look: number, x: number, y: number, r: number, ang: number, settle: number,
): boolean {
  if (look < 0) {
    const name = BOSS_CORPSE[-1 - look]
    if (name === undefined) return false
    const bim = sprite(name)
    if (bim === null) return false
    const bw = r * BOSS_CORPSE_SPAN
    const full = bw * (bim.naturalHeight / bim.naturalWidth)
    // 밑단은 땅에 붙인다 — 시체의 y 는 가라앉으면 땅 언저리다 (effects.ts stepCorpses). 무너지는 동안 위에서부터 내려앉는다.
    const bh = full * (0.35 + 0.65 * settle)
    ctx.drawImage(bim, x - bw / 2, y + r * 0.18 - bh, bw, bh)
    return true
  }
  if (look >= 20) {
    // 사냥감 — 나뒹굴지 않는다. 그 자리에 **눕는다**: 떨어지는 동안은 기울고, 닿으면 죽은 그림이 땅에 눕는다.
    const an = ANIMAL[look - 20]
    if (an === undefined) return false
    const dim = sprite(`animal-${an.name}-dead`)
    if (dim === null) return false
    const s2 = (r * an.span) / an.ref
    const w2 = dim.naturalWidth * s2
    const h2 = dim.naturalHeight * s2
    ctx.translate(x, y)
    ctx.rotate(ang * 0.35 * (1 - settle))
    // 시체의 y 는 땅에서 반경의 절반 위에 멎는다 (effects.ts stepCorpses) — 누운 그림의 밑변을 그만큼 내려 땅에 댄다.
    ctx.drawImage(dim, -w2 / 2, r * 0.5 * settle - h2 * (0.5 + 0.5 * settle), w2, h2)
    return true
  }
  const c = CORPSE[look]
  if (c === undefined) return false
  const im = sprite(c.name)
  if (im === null) return false
  const s = (r * c.span) / Math.max(im.naturalWidth, im.naturalHeight)
  const dw = im.naturalWidth * s
  const dh = im.naturalHeight * s
  // 화차는 구르지 않는다 — 부서져 주저앉을 뿐이다.
  const spin = look === 4 ? ang * 0.25 : ang
  // (x, y) 는 몸의 **중심**이다. 누우면 중심이 땅에 닿아 몸의 절반이 땅 밑으로 들어가므로, 가라앉는 만큼 들어 올린다.
  ctx.translate(x, y - r * c.lift * settle)
  ctx.rotate(spin * (1 - settle) + c.rest * settle)
  ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh)
  return true
}

/**
 * 궁수(주인공)의 몸 — 적 궁수와 같은 길이다: **몸통·머리·다리만 그림**이고, 활팔·활·시위팔·화살은
 * render/stickman.ts 가 지금처럼 관절 위에 그린다. 당김·겨냥·떨림은 전부 팔과 활에 있어서 그대로다.
 * 척추가 "언제나 수직"인 것이 이 게임의 자세 규격(docs/FORM.md 2-2)이라 선 그림 한 장이 그대로 맞는다.
 *
 * plain 맨몸 · a0 가죽갑 · a1 두정갑 · a2 찰갑 (World.armorLook). 갑옷이 다 벗겨지면 맨몸으로 돌아간다.
 * 끄려면 HERO_ART 를 false 로 — 스틱맨으로 돌아간다 (벡터 몸은 폴백으로 그대로 있다).
 */
export const HERO_ART = true

/**
 * ★ 2026-09-20 두 번째 판 — 형: **"커서를 움직일때마다 캐릭터가 커졌다 작아졌다 하는 버그랑 어깨 위치가 고정되지 못하고
 *   계속 팔이랑 몸통이 분리되는 문제"**, 그리고 **"활쏘는 자세가 아니라 너무 곧게 서있잖아."**
 *
 * 첫 판은 그림을 **머리**에 못 박았다. 그런데 스틱맨의 머리와 어깨는 겨냥각을 따라 턱 둘레를 돈다 (computeRig) —
 * 그래서 〈머리 → 발〉 거리가 커서를 따라 변했고(= 그림이 늘었다 줄었다 했고), 그림의 어깨와 팔의 시작점이 따로 놀았다.
 * 이제는 이렇다:
 *   1. 그림은 **턱(앵커)** 에 못 박는다. 턱은 sim 의 고정점(ArcherState.x·y)이라 겨냥해도 안 움직인다.
 *      크기는 〈턱 → 땅〉이고 둘 다 상수다 — 그림은 더 이상 숨을 쉬지 않는다.
 *   2. 팔은 rig 의 어깨가 아니라 **그림의 어깨 두 점**에서 나온다 (HERO_SH). 손의 자리(그립·시위손)는 여전히 rig 의 것이라
 *      당김과 겨냥은 그대로다. 달라진 것은 윗팔의 시작점 몇 cm 뿐이다.
 *   3. 몸은 사법 자세로 다시 받았다 — 발을 넓게 딛고 가슴을 열고 머리만 과녁을 본다. 가슴이 보는 사람을 향하므로 어깨가 둘이다:
 *      활팔은 과녁 쪽(화면 오른쪽) 어깨, 시위팔은 반대쪽 어깨.
 */
export interface HeroArt {
  /** 턱(앵커)의 자리 */
  readonly jawU: number
  readonly jawV: number
  /** 활팔 어깨 (과녁 쪽) · 시위팔 어깨 */
  readonly bowU: number
  readonly strU: number
  readonly shV: number
  readonly footV: number
}
// ★ 세 번째 판 (2026-09-20, 형: "다리를 너무 쩍벌리고있어. 레골라스 처럼 적당히 벌리고") — 같은 그림의 다리만 모았다 (tools/narrow-stance.mjs).
//   트림된 폭이 328 → 217px 로 줄어서 (이제 어깨가 가장 넓다) 가로 비율을 다시 적는다: U' = (U·328 − 56) / 217. 세로는 그대로다.
const STANCE: HeroArt = { jawU: 0.536, jawV: 0.199, bowU: 0.711, strU: 0.218, shV: 0.276, footV: 0.99 }
const HERO: Record<'plain' | 'a0' | 'a1' | 'a2', HeroArt> = {
  plain: STANCE,
  a0: STANCE,
  a1: STANCE,
  /* 찰갑은 어깨 가리개가 있어 어깨가 조금 높고 넓다 */
  a2: { ...STANCE, bowU: 0.714, strU: 0.205, shV: 0.262 },
}

/** drawHeroArt 가 채우는 두 어깨의 화면 자리. */
export const HERO_SH = { bowX: 0, bowY: 0, strX: 0, strY: 0 }

/**
 * 다른 판이 주인공의 몸을 바꿔 끼우는 자리 — 밤의 암살판(src/night)의 여자 자객 (docs/realm/SNIPE.md §0-1).
 * **활터는 이걸 부르지 않는다** — null 이면 위의 HERO 그대로라 활터 화면은 한 픽셀도 안 바뀐다.
 * `body` 는 public/sprites/ 의 그림 이름, `art` 는 그 그림의 턱·어깨·발 비율. 팔은 소매 그림 대신 `sleeve`·`skin` 색의 선이다.
 */
export interface HeroSkin {
  readonly body: string
  readonly art: HeroArt
  readonly sleeve: string
  readonly skin: string
  /** 팔 그림이 따로 있으면 그것 (ARM 과 같은 뜻 · 바다도적·산적 판의 장군) — 아직 안 떴으면 위의 선 */
  readonly arm?: { readonly art: string; readonly skip: number; readonly upperCut: number; readonly w: number }
}
let heroSkin: HeroSkin | null = null
export function setHeroSkin(s: HeroSkin | null): void {
  heroSkin = s
}

/** 그 갑옷의 그림이 있는가 — 없는 벌은 부르는 쪽이 벡터 몸을 그린다. */
export function heroArtName(armorOn: boolean, armorLook: number): keyof typeof HERO | null {
  if (!HERO_ART) return null
  if (!armorOn) return 'plain'
  const name = `a${armorLook}`
  return name in HERO ? (name as keyof typeof HERO) : null
}

/**
 * (jawX, jawY) 턱의 화면 자리 · footY 발밑의 화면 y. 그림은 오른쪽을 본다 — faceLeft 면 뒤집는다.
 * 그렸으면 true 이고, HERO_SH 에 두 어깨의 화면 자리가 들어 있다.
 */
export function drawHeroArt(
  ctx: CanvasRenderingContext2D, name: keyof typeof HERO, jawX: number, jawY: number, footY: number, faceLeft: boolean,
): boolean {
  const im = sprite(heroSkin?.body ?? `hero-${name}`)
  if (im === null) return false
  const art = heroSkin?.art ?? HERO[name]
  const span = (art.footV - art.jawV) * im.naturalHeight
  if (span <= 0 || footY <= jawY) return false
  const s = (footY - jawY) / span
  const dw = im.naturalWidth * s
  const dh = im.naturalHeight * s
  const dir = faceLeft ? -1 : 1
  ctx.save()
  ctx.translate(jawX, jawY)
  ctx.scale(dir, 1)
  ctx.drawImage(im, -art.jawU * dw, -art.jawV * dh, dw, dh)
  ctx.restore()
  HERO_SH.bowX = jawX + dir * (art.bowU - art.jawU) * dw
  HERO_SH.strX = jawX + dir * (art.strU - art.jawU) * dw
  HERO_SH.bowY = jawY + (art.shV - art.jawV) * dh
  HERO_SH.strY = HERO_SH.bowY
  return true
}

/**
 * 과녁 — 정면에서 본 그림을 **판정 타원(rx, ry)에 맞춰 늘려** 얹는다. 맞으면 눌리는 것(rx ≠ ry)이 그대로 산다.
 * 링의 비율은 점수의 문법이다 (scene.ts DRAW.ringBand 0.76 · ringAccent 0.5 · ringCore 0.2) — 그림도 그 비율로 주문했다.
 * k 는 그림이 판정 원보다 얼마나 큰가 (짚 테두리·등의 뚜껑처럼 판정 밖으로 나가는 장식). up 은 위로 올리는 양 (ry 배수).
 */
const TARGET = {
  static: { k: 1.08, up: 0 },
  pierce: { k: 1.12, up: 0 },
  supply: { k: 1.05, up: 0 },
  heal: { k: 1.05, up: 0 },
  lantern: { k: 1.12, up: 0.06 },
} as const

export function drawTargetArt(
  ctx: CanvasRenderingContext2D, name: keyof typeof TARGET, x: number, y: number, rx: number, ry: number,
): boolean {
  const im = sprite(`target-${name}`)
  if (im === null) return false
  const a = TARGET[name]
  // 그림의 가로세로비는 지킨다 (등은 세로로 길다) — 긴 변을 판정 지름 × k 에 맞춘다.
  const long = Math.max(im.naturalWidth, im.naturalHeight)
  const dw = (im.naturalWidth / long) * rx * 2 * a.k
  const dh = (im.naturalHeight / long) * ry * 2 * a.k
  ctx.drawImage(im, x - dw / 2, y - dh / 2 - ry * a.up, dw, dh)
  return true
}

/**
 * 팔 — **관절은 그대로고 옷만 입힌다** (2026-09-20, 형: "팔도 … 전부 에셋 바꿔야하는거아냐?").
 *
 * 어깨·팔꿈치·손의 자리는 여전히 render/stickman.ts · foe.ts 가 계산한다 (당김·겨냥·떨림이 거기 있다).
 * 여기서는 그 두 토막 〈어깨→팔꿈치〉〈팔꿈치→손〉 위에 **세로로 선 소매 그림**을 돌려서 늘려 얹을 뿐이다.
 * 그림은 위가 몸 쪽 끝이다. upperCut 은 윗팔로 쓸 때 그림의 위에서 몇 할만 쓰는가 —
 * 산적은 윗팔 그림을 못 받아서 아랫팔 그림의 소매 부분(손목 감개 위)을 윗팔로 쓴다.
 */
// ★ 2026-09-20 두 번째 판 — 형: "상박과 하박이 자연스럽게 이어지지 못하고 어긋나있어."
//   윗팔 그림(헐렁한 비대칭 소매)과 아랫팔 그림(좁은 소매)이 폭도 중심선도 달라서 팔꿈치에서 턱이 졌다.
//   이제 **같은 소매 그림**으로 위·아래를 잇는다 — 윗팔은 그 그림의 소매 부분(upperCut), 폭은 거의 같게.
// ★ 세 번째 판 (2026-09-20, 형: "어깨가 이미지에서 보이는듯한 이미지가 아니고 팔이 비정상적으로 커").
//   받은 소매 그림의 **맨 위에는 살색 동그라미**가 있다 (소매의 구멍을 위에서 본 것). 그걸 그대로 쓰니 어깨와 팔꿈치에
//   살색 혹이 달렸다. skip 은 그림의 위에서 그만큼을 **버리고** 쓴다는 뜻이다 — 구멍 아래의 소매만 남는다.
//   윗팔은 skip ~ upperCut, 아랫팔은 skip ~ 끝.
const ARM = {
  hero: { upper: 'limb-hero-fore', skip: 0.2, upperCut: 0.62, upperW: 1.1, fore: 'limb-hero-fore', foreW: 1 },
  foe: { upper: 'limb-foe-fore', skip: 0.22, upperCut: 0.64, upperW: 1.1, fore: 'limb-foe-fore', foreW: 1 },
  gunner: { upper: 'limb-gunner-fore', skip: 0.24, upperCut: 0.7, upperW: 1.1, fore: 'limb-gunner-fore', foreW: 1 },
  peasant: { upper: 'limb-peasant-fore', skip: 0.04, upperCut: 0.34, upperW: 1.12, fore: 'limb-peasant-fore', foreW: 1 },
} as const
export type ArmSkin = keyof typeof ARM

function segment(
  ctx: CanvasRenderingContext2D, im: HTMLImageElement, skip: number, cut: number,
  x0: number, y0: number, x1: number, y1: number, wide: number,
): void {
  const len = Math.hypot(x1 - x0, y1 - y0)
  if (len < 0.5) return
  // 토막 끝을 조금씩 겹친다 — 안 그러면 굽은 팔꿈치에 틈이 보인다.
  const over = wide * 0.3
  ctx.save()
  ctx.translate(x0, y0)
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2)
  ctx.drawImage(im, 0, im.naturalHeight * skip, im.naturalWidth, im.naturalHeight * (cut - skip), -wide / 2, -over, wide, len + over * 2)
  ctx.restore()
}

/**
 * 팔 하나 (화면 px). (x0,y0) 어깨 → (jx,jy) 팔꿈치 → (x1,y1) 손. wide 는 아랫팔의 굵기 (px).
 * 그림이 아직 안 떴으면 false — 부르는 쪽이 선으로 그린다.
 */
export function drawArmArt(
  ctx: CanvasRenderingContext2D, skin: ArmSkin,
  x0: number, y0: number, jx: number, jy: number, x1: number, y1: number, wide: number,
): boolean {
  // 바꿔 끼운 몸(setHeroSkin)이면 주인공의 팔은 소매 색 선 — 윗팔과 아래팔은 소매, 손목 끝만 살색
  if (skin === 'hero' && heroSkin !== null) {
    const own = heroSkin.arm
    const im = own !== undefined ? sprite(own.art) : null
    if (own !== undefined && im !== null) {
      segment(ctx, im, own.skip, own.upperCut, x0, y0, jx, jy, wide * own.w)
      segment(ctx, im, own.skip, 1, jx, jy, x1, y1, wide * own.w)
      return true
    }
    ctx.lineCap = 'round'
    ctx.strokeStyle = heroSkin.sleeve
    ctx.lineWidth = wide * 0.95
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(jx, jy)
    const hx = jx + (x1 - jx) * 0.78
    const hy = jy + (y1 - jy) * 0.78
    ctx.lineTo(hx, hy)
    ctx.stroke()
    ctx.strokeStyle = heroSkin.skin
    ctx.lineWidth = wide * 0.6
    ctx.beginPath()
    ctx.moveTo(hx, hy)
    ctx.lineTo(x1, y1)
    ctx.stroke()
    return true
  }
  const a = ARM[skin]
  const up = sprite(a.upper)
  const fore = sprite(a.fore)
  if (up === null || fore === null) return false
  segment(ctx, up, a.skip, a.upperCut, x0, y0, jx, jy, wide * a.upperW)
  segment(ctx, fore, a.skip, 1, jx, jy, x1, y1, wide * a.foreW)
  return true
}

/** 주먹 — 활대를 쥐었다 · 줄을 쥐었다는 못. r 은 반지름 (px). 그림은 손가락이 오른쪽을 본다. */
export function drawFistArt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, faceLeft: boolean): boolean {
  const im = sprite('limb-fist')
  if (im === null) return false
  const dh = r * 2.3
  const dw = dh * (im.naturalWidth / im.naturalHeight)
  ctx.save()
  ctx.translate(x, y)
  if (faceLeft) ctx.scale(-1, 1)
  ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh)
  ctx.restore()
  return true
}

/**
 * 날아가는 것 — 그림은 전부 **가로로 누워 촉이 오른쪽**이다. 꽁무니에서 촉으로 가는 방향으로 돌려서 그 길이에 맞춰 얹는다.
 * 굵기는 그림의 비율을 따르되 minPx 아래로는 안 내려간다 — 화살은 가늘어서 멀리 당겨 잡은 판에서 실오라기가 된다.
 */
/** 기존 화살 그림 길이. 관통살의 짧은 몸도 비행/박힘에서 같이 쓴다. */
export const ARROW_ART_LENGTH = 0.72
export function arrowArtLength(kind: string): number { return ARROW_ART_LENGTH * (kind === 'pierce' ? 0.52 : 1) }

const FLY = {
  basic: 'fly-basic', burst: 'fly-fire', chain: 'fly-whistle', heavy: 'fly-heavy', pierce: 'fly-dart',
  /** 적이 시위에 물린 화살 — 날아올 그것과 같은 그림이다. */
  enemy: 'fly-enemy',
} as const

function lying(
  ctx: CanvasRenderingContext2D, im: HTMLImageElement,
  backX: number, backY: number, tipX: number, tipY: number, minPx: number, fat = 1,
): void {
  const len = Math.hypot(tipX - backX, tipY - backY)
  const h = Math.max(minPx, len * (im.naturalHeight / im.naturalWidth) * fat)
  ctx.save()
  ctx.translate(backX, backY)
  ctx.rotate(Math.atan2(tipY - backY, tipX - backX))
  ctx.drawImage(im, 0, -h / 2, len, h)
  ctx.restore()
}

/** 내 화살 한 대. kind 에 제 그림이 없으면(세전·산전·연주전·신전) 유엽전 그림을 쓴다. */
export function drawArrowArt(
  ctx: CanvasRenderingContext2D, kind: string, backX: number, backY: number, tipX: number, tipY: number,
  /** 굵기 배율 — 사람 손에 물린 화살은 날아가는 것보다 가늘어야 사람 크기에 맞는다. */
  fat = 1,
): boolean {
  const im = sprite((FLY as Record<string, string>)[kind] ?? FLY.basic)
  if (im === null) return false
  lying(ctx, im, backX, backY, tipX, tipY, 5 * fat, fat)
  return true
}

/**
 * 또렷한 화살 한 대 (밤 판 night/draw.ts 에서 옮겨 왔다 · 형 11-11: 화살 이미지도 너무 뿌얘) — 192px 그림을 30px 안팎으로
 * 한 번에 줄이면 뭉개진다. 기기 화소 크기로 **반씩 줄여 한 번 구워** 두고 (그림·길이별 하나) 프레임마다는 그걸 1:1 로 얹는다.
 * 막기 판(산적·바다도적)도 이 살을 쓴다 (11-16 형: 「화살이 왜 미사일같이 커다란 이미지야 · 신궁에서 만든 걸 쓴 것도 아니고」).
 */
const arrowBakes = new Map<string, { image: HTMLCanvasElement, pad: number }>()
export function drawArrowCrisp(
  ctx: CanvasRenderingContext2D, kind: string, backX: number, backY: number, tipX: number, tipY: number, fat: number, dpr: number,
): boolean {
  return drawCrisp(ctx, kind, backX, backY, tipX, tipY, fat, dpr, 1)
}

/** 비행과 tail이 같은 축소 그림을 쓴다. crop은 그림 뒤쪽만 남긴다. */
function drawCrisp(
  ctx: CanvasRenderingContext2D, kind: string, backX: number, backY: number, tipX: number, tipY: number,
  fat: number, dpr: number, crop: number,
): boolean {
  const name = (FLY as Record<string, string>)[kind] ?? FLY.basic
  const im = sprite(name)
  if (im === null) return false
  const len = Math.hypot(tipX - backX, tipY - backY)
  if (len < 1) return true
  const fullLen = len / crop
  const h = Math.max(5 * fat, fullLen * (im.naturalHeight / im.naturalWidth) * fat)
  const tw = Math.max(2, Math.round(fullLen * dpr))
  const th = Math.max(2, Math.round(h * dpr))
  const key = `${name}:${tw}x${th}:${dpr}:${BOOST.on ? 'rim' : 'plain'}`
  let bake = arrowBakes.get(key)
  if (bake === undefined) {
    let cur: CanvasImageSource = im
    let cw = im.naturalWidth
    let ch = im.naturalHeight
    while (cw / 2 >= tw) {
      const nw = Math.ceil(cw / 2)
      const nh = Math.max(th, Math.ceil(ch / 2))
      const t = document.createElement('canvas')
      t.width = nw
      t.height = nh
      const tc = t.getContext('2d')
      if (tc === null) break
      tc.imageSmoothingQuality = 'high'
      tc.drawImage(cur, 0, 0, nw, nh)
      cur = t
      cw = nw
      ch = nh
    }
    const image = document.createElement('canvas')
    const pad = BOOST.on ? Math.ceil((V.arrowRim + Math.max(V.arrowShadowX, V.arrowShadowY)) * dpr) + 1 : 0
    image.width = tw + pad * 2
    image.height = th + pad * 2
    const bc = image.getContext('2d')
    if (bc === null) return false
    bc.imageSmoothingQuality = 'high'
    if (BOOST.on) {
      // 알파 실루엣만 짙게 칠해 한 번 굽는다. blur/filter/readback 없이 하드 그림자와 8방향 테.
      const ink = document.createElement('canvas')
      ink.width = tw
      ink.height = th
      const ic = ink.getContext('2d')
      if (ic === null) return false
      ic.drawImage(cur, 0, 0, tw, th)
      ic.globalCompositeOperation = 'source-in'
      ic.fillStyle = V.arrowInk
      ic.fillRect(0, 0, tw, th)
      bc.globalAlpha = V.arrowShadowAlpha
      bc.drawImage(ink, pad + V.arrowShadowX * dpr, pad + V.arrowShadowY * dpr)
      bc.globalAlpha = 1
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4
        bc.drawImage(ink, pad + Math.cos(angle) * V.arrowRim * dpr, pad + Math.sin(angle) * V.arrowRim * dpr)
      }
    }
    bc.drawImage(cur, pad, pad, tw, th)
    bake = { image, pad }
    if (arrowBakes.size >= 48) arrowBakes.delete(arrowBakes.keys().next().value!)
    arrowBakes.set(key, bake)
  }
  ctx.save()
  ctx.translate(backX, backY)
  ctx.rotate(Math.atan2(tipY - backY, tipX - backX))
  const padPx = bake.pad / dpr
  const sourceW = crop === 1 ? bake.image.width : bake.pad + tw * crop
  ctx.drawImage(bake.image, 0, 0, sourceW, bake.image.height,
    -padPx, -h / 2 - padPx, fullLen * sourceW / tw, h + padPx * 2)
  ctx.restore()
  return true
}

/**
 * 박힌 화살 — 몸·방패에 꽂혀 **깃 쪽만 밖으로 나온** 살. 그림의 뒤쪽 TAIL 만 잘라 쓴다 (촉은 속에 있다).
 * tail 은 깃 끝, entry 는 박힌 자리.
 */
export const ARROW_TAIL_FRACTION = 0.58
const TAIL = ARROW_TAIL_FRACTION
export function drawArrowTailArt(
  ctx: CanvasRenderingContext2D, kind: string, tailX: number, tailY: number, entryX: number, entryY: number,
  dpr = 1,
): boolean {
  if (BOOST.on) return drawCrisp(ctx, kind, tailX, tailY, entryX, entryY, 1, dpr, TAIL)
  const im = sprite((FLY as Record<string, string>)[kind] ?? FLY.basic)
  if (im === null) return false
  const len = Math.hypot(entryX - tailX, entryY - tailY)
  const h = Math.max(4, (len / TAIL) * (im.naturalHeight / im.naturalWidth))
  ctx.save()
  ctx.translate(tailX, tailY)
  ctx.rotate(Math.atan2(entryY - tailY, entryX - tailX))
  ctx.drawImage(im, 0, 0, im.naturalWidth * TAIL, im.naturalHeight, 0, -h / 2, len, h)
  ctx.restore()
  return true
}

/** 막기 판 몸/시체에 박힌 살. 그림 미로드 때만 기존 벡터 폴백. */
export function drawArrowPinArt(
  ctx: CanvasRenderingContext2D, tailX: number, tailY: number, entryX: number, entryY: number, dpr = 1, kind = 'basic',
): void {
  if (!BOOST.on || !drawArrowTailArt(ctx, kind, tailX, tailY, entryX, entryY, dpr)) drawPinBoost(ctx, tailX, tailY, entryX, entryY)
}

/**
 * 적이 쏜 것 (EnemyShot.look): 0 화살 · 1 돌 · 2 신기전 · 3 혼불 · 4 탄환. long 은 길쭉한 것(방향으로 돌린다),
 * 아니면 둥근 것(size = 지름 px). ★ 날아오는 것은 **보여야 피한다** — 적과 같은 붉은 테를 두른다.
 * 혼불과 탄환은 예전의 빛·꼬리가 곧 가독성이라 그림으로 안 바꾼다 (null).
 */
// ★ 혼불·탄환도 그림이다 (2026-09-20, 형: "적군 투사체도 제대로 에셋 적용해줘"). len 은 화살 길이 대비 그림의 길이,
//   headAt 은 그림에서 **맞는 점**(sim 의 좌표)이 있는 자리 (0 꼬리 ~ 1 앞끝) — 혼불은 불덩이의 심이, 탄환은 납덩이가 그 점이다.
//   rim 은 붉은 테 — 혼불은 제 빛이 있어 안 두른다.
const SHOT_ART = [
  /* 0 */ { name: 'fly-enemy', long: true, size: 0, len: 1, headAt: 1, rim: true },
  /* 1 */ { name: 'fly-stone', long: false, size: 15, len: 1, headAt: 1, rim: true },
  /* 2 */ { name: 'fly-rocket', long: true, size: 0, len: 1, headAt: 1, rim: true },
  /* 3 혼불 */ { name: 'fly-soul', long: true, size: 0, len: 1.15, headAt: 0.62, rim: false },
  /* 4 탄환 */ { name: 'fly-ball', long: true, size: 0, len: 0.8, headAt: 0.82, rim: true },
] as const

export function drawShotArt(
  ctx: CanvasRenderingContext2D, look: number, x: number, y: number, dirX: number, dirY: number, lenPx: number, spin: number,
): boolean {
  const c = SHOT_ART[look]
  if (c === undefined) return false
  const im = sprite(c.name)
  if (im === null) return false
  ctx.save()
  if (c.rim) {
    ctx.shadowColor = RIM.color
    ctx.shadowBlur = BOOST.on ? 0 : 6
  }
  if (c.long) {
    const L = lenPx * c.len
    lying(ctx, im, x - dirX * L * c.headAt, y - dirY * L * c.headAt, x + dirX * L * (1 - c.headAt), y + dirY * L * (1 - c.headAt), 6)
  } else {
    ctx.translate(x, y)
    ctx.rotate(spin)
    ctx.drawImage(im, -c.size / 2, -c.size / 2, c.size, c.size * (im.naturalHeight / im.naturalWidth))
  }
  ctx.restore()
  return true
}

/** 과녁의 받침 — 나무 장대. 위(y0)에서 땅(y1)까지 세로로 이어 깐다. wide 는 굵기 (px). */
/**
 * 바람 깃발의 천 — 깃대 끝(x, y)에 매여 ang(화면 각, 0 = 수평) 만큼 늘어진다. dir 은 바람이 부는 쪽 (+1 오른쪽).
 * 그림은 매인 쪽이 왼쪽이다. len 은 천의 길이 (px).
 */
export function drawPennantArt(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, dir: number, ang: number): boolean {
  const im = sprite('prop-pennant')
  if (im === null) return false
  const h = len * (im.naturalHeight / im.naturalWidth)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(dir, 1)
  ctx.rotate(ang)
  // 매인 고리는 그림의 왼쪽 위에 있다.
  ctx.drawImage(im, -len * 0.04, -h * 0.12, len, h)
  ctx.restore()
  return true
}

export function drawPoleArt(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number, wide: number): boolean {
  const im = sprite('prop-pole')
  if (im === null) return false
  const th = wide * (im.naturalHeight / im.naturalWidth)
  // 땅에서 위로 깐다 — 맨 위 토막은 과녁 뒤에 가려져서 잘려도 안 보인다.
  for (let y = y1 - th; y > y0 - th; y -= th) {
    const top = Math.max(y, y0)
    const cut = (top - y) / th
    ctx.drawImage(im, 0, im.naturalHeight * cut, im.naturalWidth, im.naturalHeight * (1 - cut), x - wide / 2, top, wide, th * (1 - cut))
  }
  return true
}

/**
 * 활 — **그림이 실제로 휜다** (2026-09-20, 형: "활 이미지 에셋들도 만들고 리깅까지 해서 활시위 당길때 실제 구부러지듯하게").
 *
 * 활의 곡선은 여전히 render/stickman.ts 가 계산한다 (당기면 림이 젖혀지고 고자는 안 휜다 · 줌통은 활손 그 점).
 * 여기서는 그 곡선 위의 점들(BOW_PATH)을 받아, **곧게 편 활 그림**(tools/unbend-bow.mjs)을 점과 점 사이마다 잘라 돌려 붙인다 —
 * 메시 변형이다. 곡선이 휘면 그림도 그만큼 휜다. 그림은 위가 윗고자, 가운데가 줌통, 오른쪽이 과녁 쪽(배)이다.
 * aspect 는 곧게 편 원본 띠의 폭/길이 — 다섯 자루를 같은 40px 폭으로 구워 놨으므로 제 굵기는 여기서 되살린다.
 */
const BOW_STRIP: Record<string, number> = {
  practice: 27 / 707, gakgung: 37 / 692, longbow: 31 / 710, recurve: 51 / 691, compound: 58 / 681,
}
/** 활의 경로 — 화면 px 의 (x, y) 쌍. stickman.ts 가 채우고 drawBowArt 가 읽는다. 프레임마다 새로 만들지 않는다 (A5). */
export const BOW_PATH_N = 16
export const BOW_PATH = new Float32Array(BOW_PATH_N * 2)
const BOW_LEN = new Float32Array(BOW_PATH_N)
/** 그림을 곡선보다 얼마나 굵게 그릴 것인가 — 멀리 당겨 잡은 판에서도 활이 활로 보여야 한다. */
const BOW_FAT = 1.5

export function drawBowArt(ctx: CanvasRenderingContext2D, skin: string, mirror: boolean): boolean {
  const aspect = BOW_STRIP[skin]
  if (aspect === undefined) return false
  const im = sprite(`bowstrip-${skin}`)
  if (im === null) return false
  let total = 0
  BOW_LEN[0] = 0
  for (let i = 1; i < BOW_PATH_N; i++) {
    total += Math.hypot(
      (BOW_PATH[i * 2] ?? 0) - (BOW_PATH[i * 2 - 2] ?? 0), (BOW_PATH[i * 2 + 1] ?? 0) - (BOW_PATH[i * 2 - 1] ?? 0),
    )
    BOW_LEN[i] = total
  }
  if (total < 4) return false
  const wide = Math.max(4, total * aspect * BOW_FAT)
  const H = im.naturalHeight
  for (let i = 0; i < BOW_PATH_N - 1; i++) {
    const x0 = BOW_PATH[i * 2] ?? 0
    const y0 = BOW_PATH[i * 2 + 1] ?? 0
    const x1 = BOW_PATH[i * 2 + 2] ?? 0
    const y1 = BOW_PATH[i * 2 + 3] ?? 0
    const seg = Math.hypot(x1 - x0, y1 - y0)
    if (seg < 0.01) continue
    const sy = ((BOW_LEN[i] ?? 0) / total) * H
    const sh = (((BOW_LEN[i + 1] ?? 0) - (BOW_LEN[i] ?? 0)) / total) * H
    ctx.save()
    ctx.translate(x0, y0)
    ctx.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2)
    if (mirror) ctx.scale(-1, 1)
    // 조각 끝을 조금 겹친다 — 휜 자리에서 틈이 안 보이게.
    ctx.drawImage(im, 0, sy, im.naturalWidth, sh, -wide / 2, -0.6, wide, seg + 1.2)
    ctx.restore()
  }
  return true
}

/** 받은 총통 그림은 포신처럼 굵다 — 사람이 어깨에 대는 것으로 보이게 눌러 쓴다. */
const GUN_FAT = 0.55

/**
 * ── 사냥감 (2026-09-20, sim/target.ts ANIMAL_LOOK) ─────────────────────────────
 * 토끼 20 · 고라니 21 · 꿩 22 · 잉어 23. 자세 둘(a · b)과 죽은 모습 하나씩 — 한 장에서 **같은 배율로** 잘랐으므로
 * (tools/cut-animals.mjs) 종마다 배율 하나면 세 컷이 다 맞는다: ref 는 a 컷의 기준 변(px), span 은 그 변이 반경의 몇 배인가.
 * foot 이 true 면 발이 땅을 딛는 짐승이다 — 그림의 밑변을 몸 중심 + 반경(= 땅)에 댄다. 아니면 몸 중심에 가운데를 댄다.
 * 그림은 전부 오른쪽을 본다. 위협이 아니므로 붉은 테는 안 두른다.
 */
const ANIMAL = [
  /* 20 토끼   */ { name: 'hare', ref: 108, span: 2.5, foot: true, hop: 0.45 },
  /* 21 고라니 */ { name: 'deer', ref: 138, span: 2.7, foot: true, hop: 0.12 },
  /* 22 꿩     */ { name: 'pheasant', ref: 166, span: 3.6, foot: false, hop: 0 },
  /* 23 잉어   */ { name: 'carp', ref: 110, span: 2.6, foot: false, hop: 0 },
] as const

/**
 * (x, y) 몸 중심 · r 반경 (px) · frameB 둘째 자세인가 · faceLeft 왼쪽을 보는가 · tilt 몸을 기울이는 각 (잉어가 떨어질 때).
 * 둘째 자세의 발 짐승은 **뛰는 중**이라 hop 만큼 띄운다.
 */
export function drawAnimalArt(
  ctx: CanvasRenderingContext2D, look: number, x: number, y: number, r: number, frameB: boolean, faceLeft: boolean, tilt: number,
): boolean {
  const a = ANIMAL[look - 20]
  if (a === undefined) return false
  const im = sprite(`animal-${a.name}-${frameB && a.name !== 'carp' ? 'b' : 'a'}`)
  if (im === null) return false
  const s = (r * a.span) / a.ref
  const dw = im.naturalWidth * s
  const dh = im.naturalHeight * s
  ctx.save()
  ctx.translate(x, a.foot ? y + r - (frameB ? r * a.hop : 0) : y)
  ctx.scale(faceLeft ? -1 : 1, 1)
  if (tilt !== 0) ctx.rotate(tilt)
  ctx.drawImage(im, -dw / 2, a.foot ? -dh : -dh / 2, dw, dh)
  ctx.restore()
  return true
}

/** 잉어의 연못 — 땅 위에 얹는다. (cx, groundY) 는 수면의 가운데, w 는 폭 (px). */
export function drawPondArt(ctx: CanvasRenderingContext2D, cx: number, groundY: number, w: number): boolean {
  const im = sprite('animal-pond')
  if (im === null) return false
  const h = w * (im.naturalHeight / im.naturalWidth)
  // 그림의 아래 1/3 이 물이다 — 수면이 땅의 선에 오게 조금 내려 얹는다.
  ctx.drawImage(im, cx - w / 2, groundY - h * 0.72, w, h)
  return true
}

/**
 * 길쭉한 소품 한 장을 두 점 사이에 눕힌다 — 환도·칼집·레일·줄 (2026-09-20, 남은 선 그림을 걷는 마지막 묶음).
 * 그림은 가로로 누워 (x0, y0) 쪽이 왼쪽이다. part 는 그림의 **앞에서부터 얼마를** 쓰는가 (0~1) —
 * 칼이 칼집에서 자라 나올 때 자루부터 그만큼만 보인다. flipV 는 위아래를 뒤집는다 (날의 볼록이 반대여야 할 때).
 * fat 은 굵기 배율, minPx 는 굵기의 하한.
 */
export function drawLongArt(
  ctx: CanvasRenderingContext2D, name: string, x0: number, y0: number, x1: number, y1: number,
  part: number, flipV: boolean, fat: number, minPx: number,
): boolean {
  const im = sprite(name)
  if (im === null) return false
  const len = Math.hypot(x1 - x0, y1 - y0)
  if (len < 0.5 || part <= 0) return true
  const full = len / part
  const h = Math.max(minPx, full * (im.naturalHeight / im.naturalWidth) * fat)
  ctx.save()
  ctx.translate(x0, y0)
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0))
  if (flipV) ctx.scale(1, -1)
  ctx.drawImage(im, 0, 0, im.naturalWidth * part, im.naturalHeight, 0, -h / 2, len, h)
  ctx.restore()
  return true
}

/** 세로로 선 소품 — 방패 널판, 금관. (cx, bottomY) 는 밑변의 가운데, w·h 는 화면 크기. */
export function drawStandArt(ctx: CanvasRenderingContext2D, name: string, cx: number, bottomY: number, w: number, h: number): boolean {
  const im = sprite(name)
  if (im === null) return false
  ctx.drawImage(im, cx - w / 2, bottomY - h, w, h)
  return true
}

/** 총통수의 총통 — 개머리판에서 총구로. 그림은 가로로 누워 총구가 오른쪽이다. */
export function drawGunArt(ctx: CanvasRenderingContext2D, buttX: number, buttY: number, muzX: number, muzY: number): boolean {
  const im = sprite('prop-gun')
  if (im === null) return false
  const len = Math.hypot(muzX - buttX, muzY - buttY)
  const h = len * (im.naturalHeight / im.naturalWidth) * GUN_FAT
  ctx.save()
  ctx.translate(buttX, buttY)
  ctx.rotate(Math.atan2(muzY - buttY, muzX - buttX))
  // 총구가 왼쪽(궁수 쪽)을 향하면 돌린 그림의 위아래가 뒤집힌다 — 세로로 한 번 뒤집어 개머리판이 아래로 오게 한다.
  if (muzX < buttX) ctx.scale(1, -1)
  ctx.drawImage(im, 0, -h / 2, len, h)
  ctx.restore()
  return true
}

/** 투석군의 돌 — 끈 끝에서 돈다. */
export function drawStoneArt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): boolean {
  const im = sprite('fly-stone')
  if (im === null) return false
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(spin)
  ctx.drawImage(im, -r, -r, r * 2, r * 2)
  ctx.restore()
  return true
}
