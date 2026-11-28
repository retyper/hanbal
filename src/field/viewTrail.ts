interface Point { x: number; y: number }

const materials = new WeakMap<HTMLImageElement, ImageData>()
const frosted = new WeakMap<HTMLImageElement, ImageData>()
function material(image: HTMLImageElement, winter: boolean): ImageData {
  const cache = winter ? frosted : materials
  const cached = cache.get(image)
  if (cached) return cached
  const surface = document.createElement('canvas')
  surface.width = image.naturalWidth
  surface.height = image.naturalHeight
  const ctx = surface.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, surface.width, surface.height)
  if (winter) {
    const {data,width,height} = pixels
    for (let y=0; y<height; y++) {
      // Wheels scour the centre dark; undisturbed powder hides the margins.
      const shoulder = Math.abs(2*y/(height-1)-1)
      for (let x=0; x<width; x++) {
        const i=(y*width+x)*4
        const light=.30*data[i]!+.59*data[i+1]!+.11*data[i+2]!
        const cover=Math.min(.94, .12+.76*shoulder**2+.14*(light/255))
        const snow=138+.37*light
        for (let ch=0;ch<3;ch++) {
          const earth=.58*data[i+ch]!+.32*light
          data[i+ch]=earth+(snow+ch*4-earth)*cover
        }
        data[i+3]=data[i+3]!*(1-.68*shoulder**3)
      }
    }
  }
  cache.set(image, pixels)
  return pixels
}

/** Sample by distance along and across the track. A turn rotates the ruts and keeps their spacing. */
export function paintTrail(canvas: HTMLCanvasElement, image: HTMLImageElement, line: Point[],
  width: number, opacityAt: (x: number, y: number) => number, winter = false): void {
  const ctx = canvas.getContext('2d')!
  const output = ctx.createImageData(canvas.width, canvas.height)
  const source = material(image, winter)
  const best = new Float32Array(canvas.width * canvas.height)
  best.fill(Infinity)
  const radius = width / 2, density = (source.height - 1) / width
  let distance = 0
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy)
    if (!length) continue
    const vx = dx / length, vy = dy / length
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - radius))
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - radius))
    const x1 = Math.min(canvas.width - 1, Math.ceil(Math.max(a.x, b.x) + radius))
    const y1 = Math.min(canvas.height - 1, Math.ceil(Math.max(a.y, b.y) + radius))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const rx = x + .5 - a.x, ry = y + .5 - a.y
      const along = Math.max(0, Math.min(length, rx * vx + ry * vy))
      const residualX = rx - along * vx, residualY = ry - along * vy
      const squared = residualX * residualX + residualY * residualY
      const index = y * canvas.width + x
      if (squared >= radius * radius || squared >= best[index]!) continue
      const ySource = Math.round((radius + ry * vx - rx * vy) * density)
      const span = source.width - 1, phase = Math.round((distance + along) * density) % (2 * span)
      const xSource = phase <= span ? phase : 2 * span - phase
      const p = (ySource * source.width + xSource) * 4, q = index * 4
      best[index] = squared
      output.data[q] = source.data[p]!
      output.data[q + 1] = source.data[p + 1]!
      output.data[q + 2] = source.data[p + 2]!
      output.data[q + 3] = source.data[p + 3]! * opacityAt(x + .5, y + .5)
    }
    distance += length
  }
  ctx.putImageData(output, 0, 0)
}
