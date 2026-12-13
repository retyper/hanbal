/** 땅에 놓인 함정을 그린다 — 우리가 놓은 것은 늘, 남이 놓은 것은 밟힌 뒤에만 보인다 (traps.ts 의 판을 읽기만 한다) */
import { P } from '../tune/params.ts'
import { riverFortImage, type Art } from './viewArt.ts'
import type { VModel } from './viewRead.ts'

export function drawTraps(ctx: CanvasRenderingContext2D, art: Art, m: VModel): void {
  const F = P.field, px = F.cellPx / F.unit
  for (const t of m.traps ?? []) {
    if (t.owner !== 0 && !t.sprung) continue
    const pit = t.kind === 'pit'
    const img = riverFortImage(art, pit ? (t.sprung ? 'pit-open' : 'pit-set') : 'caltrop')
    if (!img) continue
    const w = (pit ? F.pitDrawCells : F.caltropDrawCells) * F.cellPx, h = w * img.naturalHeight / img.naturalWidth
    // 마름쇠는 쓰인 만큼 옅어진다
    ctx.globalAlpha = pit ? 1 : t.share
    if (ctx.globalAlpha > 0) ctx.drawImage(img, t.u * px - w / 2, t.v * px - h / 2, w, h)
  }
  ctx.globalAlpha = 1
}
