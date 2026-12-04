import { HAEBI_CHAMPION as B, HAEBI_RUN as C, HAEBI_STAGES as ST, HAEBI_FX as K, RAID_BOSS_FEEL as BF } from '../tune/params.ts'
import { championFanAngles, championWindup, segmentDistance, type SpawnView } from './champion.ts'
import type { HaebiRun, Mob, StageId } from './haebi.ts'
import { drawTellLanes } from './tell-fill.ts'
import { entryShift } from './boss-feel.ts'
import { rk } from '../i18n/raid.ts'

const TAU = Math.PI * 2
const wholeField: SpawnView = { left: 0, top: 0, right: C.width, bottom: C.height }
const telling = (e: Mob) => !!e.champion && e.hp > 0 && e.champion.mode === 'tell' && e.wind > 0
export const championRecovery = (e: Mob) => e.champion ? Math.max(0, Math.min(1, (e.recovery ?? 0) / B.recoverySeconds)) : 0
/** 기존 스프라이트의 준비·타격·회복 칸을 판 시계에 맞춘다. */
export function championPose(e: Mob, walkFrame = 0) {
  const c = e.champion
  if (!c) return e.kind === 'boss' ? e.wind > 0 ? 13 : walkFrame : null
  const recovery = championRecovery(e)
  if (recovery > 0) {
    if (e.kind !== 'boss') return 18
    const [hit, recover, settle] = B.view.recoveryPoses
    return recovery > hit! && e.pattern !== 'guard' ? 15 : recovery > recover! ? 16 : recovery > settle! ? 17 : 0
  }
  if (c.mode === 'roar') return 12
  if (c.mode === 'guard') return 13
  if (c.mode === 'dash') return 14
  if (c.mode === 'tell') {
    const wind = championWindup(e.pattern)
    if (!wind) return 13
    const progress = 1 - e.wind / wind
    const [prepare, strike] = B.view.windupPoses
    return progress < prepare! ? 12 : progress < strike! ? 13 : 14
  }
  return walkFrame
}
export function championFacing(e: Mob, fallback: number) {
  const c = e.champion
  const committed = c && (c.mode === 'tell' || c.mode === 'dash' || c.mode === 'guard' || (e.recovery ?? 0) > 0)
  return committed && Math.abs(c.dx) >= B.view.attackTurn ? Math.sign(c.dx) : fallback
}

interface ChampionMotion {
  x: number; y: number; t: number; distance: number; lateral: number; face: number; frame: number
}
const motions = new WeakMap<Mob, ChampionMotion>()

/** 실제로 움직인 거리에만 걷기 칸을 넘긴다. 짧은 밀림과 옆으로 스치는 장수는 방향을 바꾸지 않는다. */
export function championMotion(e: Mob, t: number, height: number, heroX: number): Readonly<ChampionMotion> {
  let m = motions.get(e)
  if (!m || t < m.t || t - m.t > B.view.motionGap) {
    m = { x: e.x, y: e.y, t, distance: 0, lateral: 0, face: championFacing(e, heroX < e.x ? -1 : 1), frame: 0 }
    motions.set(e, m)
    return m
  }
  if (t === m.t) return m
  const dx = e.x - m.x, d = Math.hypot(dx, e.y - m.y), dt = t - m.t
  const walking = e.champion ? (e.champion.mode === 'chase' || e.champion.mode === 'enter') && !(e.recovery ?? 0) : e.wind <= 0
  const committedFace = championFacing(e, 0)
  if (committedFace) { m.face = committedFace; m.lateral = 0 }
  if (walking && d >= dt * B.view.walkMinSpeed && d < height) {
    m.distance += d
    const stride = height * B.view.walkStrideShare
    m.frame = 4 + Math.floor(m.distance / stride * 8) % 8
    m.lateral += dx
    if (Math.abs(m.lateral) >= height * B.view.turnDistanceShare) { m.face = Math.sign(m.lateral); m.lateral = 0 }
  } else {
    m.frame = 0; m.distance = 0; m.lateral = 0
  }
  m.x = e.x; m.y = e.y; m.t = t
  return m
}
export function championLaneContains(e: Mob, x: number, y: number) {
  if (!telling(e)) return false
  const c = e.champion!
  if (e.pattern === 'dash') return segmentDistance(x, y, c.startX, c.startY, e.aimX, e.aimY) < B.dashWidth
  if (e.pattern !== 'fan') return false
  const range = B.fanSpeed * B.fanLife
  return championFanAngles(e).some(a => segmentDistance(x, y, c.startX, c.startY, c.startX + Math.cos(a) * range, c.startY + Math.sin(a) * range) < B.fanHitRadius)
}
/**
 * Exactly the five missile corridors; never fill the safe gaps as a cone.
 * 12-01 「차오르는 원」 문법 (tell-fill.ts): 판정 너비 그대로의 알약 테 · 시작에서 끝으로 진행도만큼 차오른다 · 마지막 깜빡임.
 */
const laneEnds: { x: number; y: number }[] = []
export function drawChampionTells(ctx: CanvasRenderingContext2D, s: HaebiRun) {
  for (const e of s.enemies) {
    if (!telling(e) || e.pattern !== 'dash' && e.pattern !== 'fan') continue
    const c = e.champion!, range = B.fanSpeed * B.fanLife, progress = Math.max(0, Math.min(1, 1 - e.wind / championWindup(e.pattern)))
    laneEnds.length = 0
    if (e.pattern === 'dash') laneEnds.push({ x: e.aimX, y: e.aimY })
    else for (const a of championFanAngles(e)) laneEnds.push({ x: c.startX + Math.cos(a) * range, y: c.startY + Math.sin(a) * range })
    drawTellLanes(ctx, { x: c.startX, y: c.startY }, laneEnds, e.pattern === 'dash' ? B.dashWidth : B.fanHitRadius, progress, e.wind)
  }
}

// ── 12-01 중간 보스(각 스테이지 champion 의 대두목) — 크게 · 내려찍기 칸 · 땅금 · 낙하 등장 (그리기만 · 판은 읽기만) ──
const WL = BF.warlord, CR = WL.crack
/** 대두목인가 (정예 champion · 큰 보스 · 선봉의 두목은 아니다) */
export const isWarlord = (e: Mob) => e.kind === 'boss' && !!e.champion && !e.giant
type StageCells = { readonly lift: number; readonly hold: number; readonly swing: number; readonly strike: number; readonly recover: readonly number[]; readonly land: number }
const cellsOf = (stage: StageId): StageCells => (WL.stages as Partial<Record<StageId, StageCells>>)[stage] ?? WL.stages.forest
/** 내려찍기 뒤 회복 몇 초째인가 (아니면 -1) — 판의 회복 시계(e.recovery) 그대로 */
const slamAfter = (e: Mob) => e.pattern === 'slam' && (e.recovery ?? 0) > 0 && e.champion?.mode === 'chase' ? B.recoverySeconds - e.recovery! : -1
/** 대두목 그림: 칸 · 낙하 높이 · 떨림 · 반짝임(0~1) · 얼굴 방향(고정) — 판 시계(e.wind · e.recovery · c.t)에 매단다 */
export interface WarlordLook { frame: number | null; dy: number; glint: number; facing: number | null; slam: boolean }
const LOOK: WarlordLook = { frame: null, dy: 0, glint: 0, facing: null, slam: false }
export function warlordLook(e: Mob, stage: StageId): WarlordLook {
  const c = e.champion!, S = cellsOf(stage)
  LOOK.frame = null; LOOK.dy = 0; LOOK.glint = 0; LOOK.facing = null; LOOK.slam = false
  if (c.mode === 'enter') {
    const el = B.entrySeconds - c.t, u = Math.min(1, el / WL.entry.fall.v)
    LOOK.frame = u < 1 ? S.hold : S.land; LOOK.dy = -WL.entry.drop.v * (1 - u * u)
    return LOOK
  }
  if (c.mode === 'tell' && e.pattern === 'slam' && e.wind > 0) {
    const t = B.slamWind - e.wind
    LOOK.slam = true; LOOK.facing = Math.abs(c.dx) >= B.view.attackTurn ? Math.sign(c.dx) : null
    if (t < WL.lift.v) LOOK.frame = S.lift
    else if (e.wind > WL.swing.v) LOOK.frame = S.hold
    else LOOK.frame = S.swing
    const g = (WL.glint.v - e.wind) / WL.glintLife.v
    if (g > 0 && g < 1) LOOK.glint = Math.sin(Math.PI * g)
    return LOOK
  }
  const r = slamAfter(e)
  if (r >= 0) {
    LOOK.slam = true; LOOK.facing = Math.abs(c.dx) >= B.view.attackTurn ? Math.sign(c.dx) : null
    const rest = (B.recoverySeconds - WL.strike.v) / 2
    LOOK.frame = r < WL.strike.v ? S.strike : r < WL.strike.v + rest ? S.recover[0]! : S.recover[S.recover.length - 1]!
  }
  return LOOK
}
/** 반짝임 — 무기 끝 (흰 네 갈래 빛 · 더하기 빛) */
export function drawWarlordGlint(ctx: CanvasRenderingContext2D, e: Mob, height: number, facing: number, k: number) {
  if (k <= 0) return
  const x = e.x + facing * height * WL.weaponReach.v, y = e.y - height * WL.weaponLift.v, r = WL.glintSize.v * (.6 + .6 * k)
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= k; ctx.fillStyle = '#ffffff'
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x - r * .18, y - r * .18); ctx.lineTo(x, y - r); ctx.lineTo(x + r * .18, y - r * .18); ctx.lineTo(x + r, y); ctx.lineTo(x + r * .18, y + r * .18); ctx.lineTo(x, y + r); ctx.lineTo(x - r * .18, y + r * .18); ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.arc(x, y, r * .3, 0, TAU); ctx.fill(); ctx.restore()
}
/** 발밑 — 어두운 타원 그림자 + 얇은 붉은 고리 (정예 표식 · 지름 = 몸 너비의 ringShare 배) */
export function drawWarlordGround(ctx: CanvasRenderingContext2D, e: Mob, height: number, dy = 0) {
  const lift = Math.min(1, Math.max(0, -dy / WL.entry.drop.v)), rx = height * WL.shadowWidth.v * (1 - .5 * lift), ry = rx * WL.shadowSquash.v
  const a0 = ctx.globalAlpha
  ctx.fillStyle = '#0a0806'; ctx.globalAlpha = a0 * WL.shadowAlpha.v * (1 - .6 * lift); ctx.beginPath(); ctx.ellipse(e.x, e.y + 2, rx, ry, 0, 0, TAU); ctx.fill()
  const rr = height * WL.bodyShare.v * WL.ringShare.v / 2
  ctx.strokeStyle = WL.ring; ctx.lineWidth = WL.ringWidth.v; ctx.globalAlpha = a0 * WL.ringAlpha.v * (1 - lift); ctx.beginPath(); ctx.ellipse(e.x, e.y + 2, rr, rr * WL.shadowSquash.v, 0, 0, TAU); ctx.stroke()
  ctx.globalAlpha = a0
}
/** 땅금 — 두목 발에서 붉은 원 가운데까지 지그재그 (마디 6~8 · ±25°) · tell 진행도만큼 자라고 끝머리에서 흙이 튄다 · strike 에 붉게 빛나고 1초에 걸쳐 사라진다 */
const crackPts: { x: number; y: number }[] = Array.from({ length: 13 }, () => ({ x: 0, y: 0 }))
const hashOf = (a: number, b: number) => { const v = Math.sin(a * 91.7 + b * 47.3) * 24634.6345; return v - Math.floor(v) }
function crackPath(e: Mob, fx: number, fy: number): number {
  const seq = e.patternSeq ?? 0, n = Math.round(CR.segsMin.v + (CR.segsMax.v - CR.segsMin.v) * hashOf(seq, 1))
  const dx = e.aimX - fx, dy = e.aimY - fy, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, step = len / n
  for (let i = 0; i <= n; i++) {
    const p = crackPts[i]!, t = i / n, side = i % 2 ? 1 : -1, off = i === 0 || i === n ? 0 : side * step * Math.tan(CR.bend.v) * (.35 + .65 * hashOf(seq, i + 2)) * .5
    p.x = fx + dx * t + nx * off; p.y = fy + dy * t + ny * off
  }
  return n
}
function strokeCrack(ctx: CanvasRenderingContext2D, n: number, upto: number, color: string, widthK: number) {
  ctx.strokeStyle = color; ctx.lineCap = 'round'
  for (let i = 0; i < n && i < upto; i++) {
    const a = crackPts[i]!, b = crackPts[i + 1]!, part = Math.min(1, upto - i)
    ctx.lineWidth = (CR.widthFrom.v + (CR.widthTo.v - CR.widthFrom.v) * i / n) * widthK
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part); ctx.stroke()
  }
}
export function drawWarlordCrack(ctx: CanvasRenderingContext2D, e: Mob) {
  const c = e.champion!
  const telling = c.mode === 'tell' && e.pattern === 'slam' && e.wind > 0, r = slamAfter(e)
  if (!telling && (r < 0 || r >= CR.glow.v + CR.fade.v)) return
  const n = crackPath(e, e.x, e.y), a0 = ctx.globalAlpha
  ctx.save()
  try {
    if (telling) {
      const t = B.slamWind - e.wind, grow = Math.min(1, t / B.slamWind / CR.grow.v), upto = grow * n
      ctx.globalAlpha = a0 * CR.halo.v; strokeCrack(ctx, n, upto, CR.edge, CR.haloWidth.v)   // 붉은 번짐 (갈색 땅 위에서 금이 뜨게)
      ctx.globalAlpha = a0 * .95; strokeCrack(ctx, n, upto, CR.color, 1)
      ctx.translate(0, -CR.widthFrom.v * .5); ctx.globalAlpha = a0 * .85; strokeCrack(ctx, n, upto, CR.edge, CR.edgeWidth.v / CR.widthFrom.v); ctx.translate(0, CR.widthFrom.v * .5)
      // 끝머리 흙: dirtEvery 초마다 하나씩 튀어 dirtLife 초 동안 포물선
      ctx.fillStyle = CR.dirtColor; const ds = CR.dirtSize.v
      for (let k = Math.max(0, Math.floor((t - CR.dirtLife.v) / CR.dirtEvery.v)); k * CR.dirtEvery.v <= t; k++) {
        const born = k * CR.dirtEvery.v, u = (t - born) / CR.dirtLife.v; if (u < 0 || u >= 1) continue
        const at = Math.min(1, born / B.slamWind / CR.grow.v) * n, i = Math.min(n - 1, Math.floor(at)), f = at - i, p = crackPts[i]!, q = crackPts[i + 1]!
        const x = p.x + (q.x - p.x) * f + (hashOf(k, 7) - .5) * 14 * u, y = p.y + (q.y - p.y) * f - 4 * CR.dirtHop.v * u * (1 - u)
        ctx.globalAlpha = a0 * (1 - u); ctx.fillRect(Math.round(x - ds / 2), Math.round(y - ds / 2), ds, ds)
      }
    } else {
      // strike: 금 전체가 한 번 붉게 빛나고(glow) · 그 뒤 fade 초에 걸쳐 사라진다
      const glow = r < CR.glow.v, k = glow ? 1 : 1 - (r - CR.glow.v) / CR.fade.v
      ctx.globalAlpha = a0 * CR.halo.v * k; strokeCrack(ctx, n, n, CR.edge, CR.haloWidth.v)
      ctx.globalAlpha = a0 * .95 * k; strokeCrack(ctx, n, n, CR.color, 1)
      ctx.globalAlpha = a0 * k; ctx.globalCompositeOperation = glow ? 'lighter' : 'source-over'; strokeCrack(ctx, n, n, glow ? CR.glowColor : CR.edge, glow ? 1.4 : CR.edgeWidth.v / CR.widthFrom.v)
    }
  } finally { ctx.restore() }
}
export function drawGroundChests(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun) {
  const image = images.get('raid/chest.png'); if (!image) return
  for (const chest of s.chests ?? []) {
    if (chest.state !== 'ground') continue
    const size = chest.large ? B.view.chestLargeSize : B.view.chestSize
    ctx.save()
    if (chest.large) { ctx.globalAlpha *= B.view.chestGlowAlpha; ctx.fillStyle = K.own.rim; ctx.beginPath(); ctx.arc(chest.x, chest.y - size / 2, size / 2, 0, TAU); ctx.fill(); ctx.globalAlpha = 1 }
    ctx.drawImage(image, chest.x - size / 2, chest.y - size, size, size); ctx.restore()
  }
}
/** World-space markers/nameplates inherit the active DPR/camera transform. */
export function drawChampionOverlays(ctx: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, s: HaebiRun, heightOf: (kind: string) => number, bounds: SpawnView = wholeField) {
  const V = B.view
  for (const e of s.enemies) {
    const c = e.champion
    if (!c || e.hp <= 0) continue
    const h = heightOf(e.kind), recovery = championRecovery(e)
    ctx.save(); ctx.strokeStyle = K.own.rim; ctx.lineWidth = K.own.rimWidth
    if (recovery > 0) { ctx.globalAlpha = V.recoveryRingAlpha * recovery; ctx.beginPath(); ctx.arc(e.x, e.y, V.recoveryRingRadius, 0, TAU); ctx.stroke() }
    if (c.mode === 'roar' || c.mode === 'enter') {
      const progress = Math.max(0, Math.min(1, 1 - c.t / (c.mode === 'enter' ? B.entrySeconds : B.roarSeconds))), rings = c.mode === 'roar' ? Math.max(1, (e.phase ?? 1) - 1) : 1
      ctx.globalAlpha = V.roarRingAlpha * (1 - progress)
      const sh = c.mode === 'enter' && isWarlord(e) ? entryShift(e) : null
      for (let i = 1; i <= rings; i++) { ctx.beginPath(); ctx.arc(e.x + (sh?.x ?? 0), e.y + (sh?.y ?? 0) - h / 2, V.roarRingRadius * progress * i / rings, 0, TAU); ctx.stroke() }
    }
    ctx.restore()
    if (e.kind !== 'elite' || e.x < bounds.left || e.x > bounds.right || e.y < bounds.top || e.y > bounds.bottom) continue
    const w = V.elitePlateWidth, ph = V.elitePlateHeight, margin = V.eliteMargin
    const x = Math.max(bounds.left + margin, Math.min(bounds.right - margin - w, e.x - w / 2))
    const y = Math.max(bounds.top + margin, Math.min(bounds.bottom - (bounds.bottom - bounds.top) * V.eliteBottomInset - margin - ph - V.eliteHpHeight, e.y - h - V.elitePlateLift - ph))
    const plate = images.get('raid/ui/plaque.png')
    ctx.save()
    if (plate) ctx.drawImage(plate, x, y, w, ph)
    else { ctx.fillStyle = '#111c'; ctx.fillRect(x, y, w, ph) }
    ctx.fillStyle = '#fff5dc'; ctx.font = 'bold ' + V.eliteNameFont + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(rk(ST[s.stage].eliteName), x + w / 2, y + ph / 2, w - margin * 2)
    ctx.fillStyle = '#111c'; ctx.fillRect(x, y + ph, w, V.eliteHpHeight)
    ctx.fillStyle = '#ef9873'; ctx.fillRect(x, y + ph, w * Math.max(0, Math.min(1, e.hp / e.max)), V.eliteHpHeight)
    ctx.restore()
  }
}