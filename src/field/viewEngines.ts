/** 투석기와 날아가는 돌을 그린다 (engines.ts 의 판을 읽기만 한다 · 시험장만). 그림은 열전 투석기와 들판 바위를 빌린다 */
import { P } from '../tune/params.ts'
import { combatImage, type Art } from './viewArt.ts'
import type { VModel } from './viewRead.ts'

const px = (): number => P.field.cellPx / P.field.unit

/** 땅에 붙는 것 — 떨어질 자리 표시와 투석기 */
export function drawEngines(ctx: CanvasRenderingContext2D, art: Art, m: VModel, alpha: number, zoom: number): void {
  const F = P.field, k = px()
  for (const e of m.engines ?? []) {
    if (e.shot) {
      const t = Math.max(0, Math.min(1, (m.tick + alpha - e.shot.at) / (e.shot.land - e.shot.at))), r = F.engineBlastCells * F.cellPx
      const x = e.shot.u * k, y = e.shot.v * k
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(58,14,8,${0.12 + 0.28 * t})`; ctx.fill()
      ctx.strokeStyle = 'rgba(255,120,72,.9)'; ctx.lineWidth = 2 / zoom; ctx.stroke()
    }
    // 다루는 사람이 다 쓰러진 투석기는 부서진 그림으로 (12-25 · 전에는 온전한 그림을 기울였다)
    const whole = combatImage(art, 'raid/prop-catapult.png'), img = e.crew <= 0 ? combatImage(art, 'raid/prop-catapult-broken.png') ?? whole : whole
    if (!img) continue
    const w = F.engineDrawCells * F.cellPx, h = w * img.naturalHeight / img.naturalWidth, x = e.u * k, y = e.v * k
    ctx.save(); ctx.translate(x, y)
    // 그림은 오른쪽에 돌주머니가 있다 — 왼쪽으로 던지는 그림이라 오른쪽을 치는 편은 뒤집는다
    if (e.side === 0) ctx.scale(-1, 1)
    ctx.drawImage(img, -w / 2, -h * .8, w, h)
    ctx.restore()
    if (e.crew <= 0) continue
    // 다루는 사람이 줄었으면 붉은 띠, 자리 잡는 중이면 금빛 띠
    const share = e.crew < 1 ? e.crew : e.ready
    if (share <= 0 || share >= 1) continue
    const bw = w * .6, bh = 4 / zoom, by = y - h * .85
    ctx.fillStyle = 'rgba(10,14,16,.8)'; ctx.fillRect(x - bw / 2, by, bw, bh)
    ctx.fillStyle = e.crew < 1 ? '#d8553c' : '#e5c26a'; ctx.fillRect(x - bw / 2, by, bw * share, bh)
  }
}

/** 병사 위로 나는 돌 */
export function drawStones(ctx: CanvasRenderingContext2D, art: Art, m: VModel, alpha: number): void {
  const F = P.field, k = px()
  for (const e of m.engines ?? []) {
    const img = e.shot ? combatImage(art, 'field-props/rock.png') : null
    if (!e.shot || !img) continue
    const t = Math.max(0, Math.min(1, (m.tick + alpha - e.shot.at) / (e.shot.land - e.shot.at))), w = F.engineStoneCells * F.cellPx
    const x = (e.u + (e.shot.u - e.u) * t) * k, y = (e.v + (e.shot.v - e.v) * t) * k - F.engineArcCells * F.cellPx * 4 * t * (1 - t)
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 9)
    ctx.drawImage(img, -w / 2, -w / 2, w, w * img.naturalHeight / img.naturalWidth)
    ctx.restore()
  }
}
