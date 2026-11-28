type Surface = HTMLCanvasElement | HTMLImageElement | ImageBitmap

// The panorama has one authored road near its equator. On repeated rows of a
// moated fort that road would advertise a crossing through an unbroken trench.
const bands = new WeakMap<Surface, HTMLCanvasElement>()
export function drawOuterGround(ctx: CanvasRenderingContext2D, ground: Surface,
  sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): void {
  ctx.drawImage(ground, sx, sy, sw, sh, x, y, w, h)
  const top = Math.floor(ground.height * .36), bottom = Math.ceil(ground.height * .65)
  const start = Math.max(sy, top), end = Math.min(sy + sh, bottom)
  if (end <= start) return
  let band = bands.get(ground)
  if (!band) {
    band = document.createElement('canvas')
    band.width = ground.width; band.height = bottom - top
    const brush = band.getContext('2d')!
    // Use the same columns of the southern pasture so the bank, current and
    // shadows retain the orientation and texel scale of the rest of the map.
    brush.drawImage(ground, 0, top + Math.floor(ground.height * .25), band.width, band.height,
      0, 0, band.width, band.height)
    const fade = brush.createLinearGradient(0, 0, 0, band.height)
    fade.addColorStop(0, 'transparent'); fade.addColorStop(.19, '#000')
    fade.addColorStop(.81, '#000'); fade.addColorStop(1, 'transparent')
    brush.globalCompositeOperation = 'destination-in'
    brush.fillStyle = fade; brush.fillRect(0, 0, band.width, band.height)
    bands.set(ground, band)
  }
  ctx.drawImage(band, sx, start - top, sw, end - start,
    x, y + (start - sy) * h / sh, w, (end - start) * h / sh)
}
