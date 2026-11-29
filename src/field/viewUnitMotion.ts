/** Offsets in the field soldiers' 22-frame supplementary strip. */
export const RUN_START = 12, HOLD_START = 20

export function hitFrame(progress: number): number {
  return Math.min(3, Math.max(0, Math.floor(progress * 4)))
}

export function knockFrame(progress: number): number {
  if (progress < .2) return hitFrame(progress / .2)
  if (progress < .65) return 4 + hitFrame((progress - .2) / .45)
  return 8 + hitFrame((progress - .65) / .35)
}

export function casualtyFrame(ageMs: number, hitMs: number, fallMs: number): number {
  if (ageMs < hitMs && hitMs > 0) return hitFrame(ageMs / hitMs)
  return 4 + hitFrame((ageMs - hitMs) / Math.max(1, fallMs))
}
