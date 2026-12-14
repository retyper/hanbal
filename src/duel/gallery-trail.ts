import { isTrailAction, rasterTrail, trailFollows, trailKit, trailStroke, type TrailCue, type TrailFrame } from './weapon-trail.ts'

type Box = readonly [x: number, y: number, width: number, height: number]
type Edges = readonly [left: number, top: number, right: number, bottom: number]
export interface GalleryFrame {
  id: string | number
  rect: Box
  flip: boolean
  ticks: number
  contact?: boolean
  positions?: readonly (readonly [number, number])[]
}

/** 감상실: 지금 칸에서 거슬러 가장 가까운 타격 칸의 궤적과 그 칸이 놓인 네모. 휘두르지 않는 동작이나 자료 없는 장수는 null. */
export function galleryTrail(sprite: string, action: string, frames: readonly GalleryFrame[], index: number, secondsInFrame: number, hz: number): TrailFrame & { cue: TrailCue } | null {
  if (!isTrailAction(action) || !trailStroke(sprite, action)) return null
  let age = secondsInFrame
  for (let i = index; i >= 0; i--) {
    const contact = frames[i]!
    if (contact.contact) {
      for (let strike = 0; ; strike++) {
        const stroke = trailStroke(sprite, action, strike)
        if (!stroke) return null
        if (stroke.cel !== contact.id) continue
        const now = frames[index]!, held = trailFollows(stroke) ? now : contact
        const tick = held === now ? Math.min(now.ticks - 1, Math.floor(secondsInFrame * hz)) : 0, [x, y] = held.positions?.[tick] ?? held.rect
        return { cue: { sprite, action, strike, age, cel: now.id }, rect: [x, y, held.rect[2], held.rect[3]], flip: held.flip }
      }
    }
    if (i > 0) age += frames[i - 1]!.ticks / hz
  }
  return null
}

/** 궤적까지 다 들어가는 그림판 넓이 — 머리 위로 크게 도는 베기가 위에서 잘리지 않게. */
export function widenForTrails(sprite: string, actions: Readonly<Record<string, readonly GalleryFrame[]>>, bounds: Edges): Edges {
  let [left, top, right, bottom] = bounds
  const kit = trailKit(sprite)
  if (!kit) return bounds
  for (const [action, frames] of Object.entries(actions)) frames.forEach((frame, index) => {
    if (!frame.contact) return
    const trail = galleryTrail(sprite, action, frames, index, 0, 1)
    if (!trail) return
    const stroke = trailStroke(sprite, action, trail.cue.strike)!, art = rasterTrail(kit, stroke, 0)
    const [x, y, w, h] = trail.rect, sx = w / stroke.size[0]!, sy = h / stroke.size[1]!
    art.ink.forEach((ink, i) => {
      if (!ink) return
      const near = (art.x + i % art.w) * sx, high = y + (art.y + Math.floor(i / art.w)) * sy
      left = Math.min(left, x + (trail.flip ? w - near - sx : near))
      right = Math.max(right, x + (trail.flip ? w - near : near + sx))
      top = Math.min(top, high)
      bottom = Math.max(bottom, high + sy)
    })
  })
  return [left, top, right, bottom]
}
