export const FAN_SWISH = 'realm/sfx/raid/wind_1.ogg'
export const FAN_GUST = 'realm/sfx/raid/wind_3.ogg'

export function usesFan(sprite: string, kit: string): boolean {
  return kit === 'magic' && (sprite === 'goeun' || sprite === 'aw1-goeun')
}

const shapes = {
  basicA: { anchor: [196, 83], reach: 48, rise: -24, curls: 1, sound: FAN_SWISH },
  basicB: { anchor: [189, 151], reach: 54, rise: 12, curls: 1, sound: FAN_SWISH },
  skill: { anchor: [94, 120], reach: 145, rise: -38, curls: 3, sound: FAN_GUST },
} as const

export function fanArtworkCue(action: string) {
  return Object.hasOwn(shapes, action) ? shapes[action as keyof typeof shapes] : undefined
}

export function drawFanGust(
  ctx: CanvasRenderingContext2D, x: number, y: number,
  reach: number, rise: number, curls: number, progress: number,
): void {
  if (progress < 0 || progress >= 1) return
  const drift = .52 + .48 * progress
  const taper = 1 - progress
  for (let i = 0; i < curls + 1; i++) {
    const dy = (i - curls / 2) * Math.abs(reach) * .085
    const width = reach * drift * (1 - .13 * i)
    const sweep = rise * drift + dy
    const thick = Math.max(1, Math.round(Math.abs(reach) * .036 * taper))
    const tail = progress * .38
    ctx.fillStyle = i === 0 ? '#e5f7df' : i % 2 === 1 ? '#92cfb8' : '#578d90'
    ctx.beginPath()
    ctx.moveTo(Math.round(x + width * tail), Math.round(y + dy))
    ctx.lineTo(Math.round(x + width * .45), Math.round(y + sweep * .23 + dy))
    ctx.lineTo(Math.round(x + width * .78), Math.round(y + sweep * .65 + dy - thick))
    ctx.lineTo(Math.round(x + width), Math.round(y + sweep + dy))
    ctx.lineTo(Math.round(x + width * .78), Math.round(y + sweep * .65 + dy + thick))
    ctx.lineTo(Math.round(x + width * .45), Math.round(y + sweep * .23 + dy + thick))
    ctx.closePath()
    ctx.fill()
  }
}
