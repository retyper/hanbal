import { FORMATION_MAX_WIDTH, FORMATION_MIN_WIDTH } from './sim.ts'
import { HERO_DIR, type MoveFormation } from './types.ts'

const TOUCH_SLOP = 14
const TOUCH_BASE_WIDTH = 700

export function touchFormation(dx: number, dy: number, previous?: MoveFormation): MoveFormation | undefined {
  const distance = Math.hypot(dx, dy)
  if (distance < TOUCH_SLOP) return previous
  // Keep the current heading through light finger movement near a 45° boundary.
  const current = previous && HERO_DIR[previous.dir]
  const dir = previous && current && dx * current[0] + dy * current[1] >= distance * 870
    ? previous.dir
    : (HERO_DIR.length + 2 * Math.round(Math.atan2(dy, dx) / (Math.PI / 4))) % HERO_DIR.length
  const width = Math.max(FORMATION_MIN_WIDTH, Math.min(FORMATION_MAX_WIDTH,
    Math.round((TOUCH_BASE_WIDTH + (distance - TOUCH_SLOP) * 12.5) / 25) * 25))
  return { dir, width }
}
