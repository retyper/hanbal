import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { test } from 'node:test'

type Point = readonly [number, number]
type Color = readonly [number, number, number]
type Palette = { l: number; a: number; b: number; chroma80: number; redRamp80: number }
type Frame = { id: number; source: string; crop: [number, number, number, number] }
type Atlas = { w: number; h: number; px: Uint8Array }
type Actor = { sprite: string; name: string; actions: { fall: Frame[] } }

const { decodePng } = await import(new URL('../tools/png.mjs', import.meta.url).href) as {
  decodePng: (file: URL | string) => Atlas
}
const { actors } = JSON.parse(readFileSync(new URL('../public/realm/omake/motions.json', import.meta.url), 'utf8')) as {
  actors: Actor[]
}
const annotations = JSON.parse(readFileSync(new URL('../tools/sprite-kit/weapon-reaction-poses.json', import.meta.url), 'utf8')) as
  Record<string, { fall: Record<number, { j: readonly [Point, Point, Point, ...Point[]]; sourceCell?: readonly [number, number] }> }>

const linear = Array.from({ length: 256 }, (_, channel) => {
  const srgb = channel / 255
  return srgb <= .04045 ? srgb / 12.92 : ((srgb + .055) / 1.055) ** 2.4
})

function lab(red: number, green: number, blue: number): Color {
  const [r, g, b] = [linear[red]!, linear[green]!, linear[blue]!]
  const f = (v: number) => v > (6 / 29) ** 3 ? Math.cbrt(v) : v / (3 * (6 / 29) ** 2) + 4 / 29
  const x = f((.4124564 * r + .3575761 * g + .1804375 * b) / .95047)
  const y = f(.2126729 * r + .7151522 * g + .072175 * b)
  const z = f((.0193339 * r + .119192 * g + .9503041 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

function percentile(values: number[], portion: number) {
  const sorted = values.sort((a, b) => a - b)
  const at = (sorted.length - 1) * portion
  const lower = Math.floor(at)
  return sorted[lower]! + (sorted[Math.ceil(at)]! - sorted[lower]!) * (at - lower)
}

function readAtlas(actor: Actor): Atlas {
  const source = actor.actions.fall[0]!.source
  assert.equal(source, 'raid/reaction-' + actor.sprite + '.png')
  assert.ok(actor.actions.fall.every(frame => frame.source === source), actor.sprite)
  const ara = actor.sprite === 'ara' ? process.env.OMAKE_REACTION_ARA_PALETTE_PNG : undefined
  const directory = process.env.OMAKE_REACTION_PALETTE_DIR
  return decodePng(ara ?? (directory ? join(directory, basename(source)) : new URL('../public/realm/' + source, import.meta.url)))
}

function garmentSamples(img: Atlas, actor: Actor, frame: Frame): Color[] {
  const [cx, cy, width, height] = frame.crop
  const pose = annotations[actor.sprite]!.fall[frame.id]!
  const [, neck, hip] = pose.j
  const [sourceWidth, sourceHeight] = pose.sourceCell ?? [width, height]
  const sx = width / sourceWidth, sy = height / sourceHeight
  const dx = hip[0] - neck[0]
  const dy = hip[1] - neck[1]
  const squared = dx * dx + dy * dy
  const colors: Color[] = []
  // The opaque center of the torso limits influence from the changing silhouette and skin.
  for (let y = 0; y < sourceHeight; y++) {
    for (let x = 0; x < sourceWidth; x++) {
      const rasterX = Math.floor((x + .5) * sx)
      const rasterY = Math.floor((y + .5) * sy)
      const offset = ((cy + rasterY) * img.w + cx + rasterX) * 4
      if (img.px[offset + 3]! < 247) continue
      const px = x - neck[0]
      const py = y - neck[1]
      const t = (px * dx + py * dy) / squared
      if (t < .21 || t > .78 || Math.hypot(px - t * dx, py - t * dy) > 10) continue
      colors.push(lab(img.px[offset]!, img.px[offset + 1]!, img.px[offset + 2]!))
    }
  }
  assert.ok(colors.length >= 200, actor.sprite + ' cel ' + frame.id + ' garment sample: ' + colors.length)
  return colors
}

function chestPalette(colors: Color[]): Palette {
  return {
    l: percentile(colors.map(([l]) => l), .5),
    a: percentile(colors.map(([,a]) => a), .5),
    b: percentile(colors.map(([,,b]) => b), .5),
    chroma80: percentile(colors.map(([,a,b]) => Math.hypot(a, b)), .8),
    redRamp80: percentile(colors.map(([,a,b]) => a - .42 * b), .8),
  }
}

type Pigment = { color: Color; samples: number }

function interiorInks(img: Atlas, frames: Frame[]): Pigment[] {
  const inks = new Map<number, Pigment>()
  for (const { crop: [cx, cy, width, height] } of frames) {
    for (let y = 3; y < height - 3; y++) {
      for (let x = 3; x < width - 3; x++) {
        const i = ((cy + y) * img.w + cx + x) * 4
        const r = img.px[i]!, g = img.px[i + 1]!, b = img.px[i + 2]!
        if (r - g <= 16 || b - g <= 12 || b <= r * .75) continue
        const inside = [-3, 0, 3].every(dy =>
          [-3, 0, 3].every(dx => img.px[i + 4 * (dy * img.w + dx) + 3]! >= 247))
        if (!inside) continue
        const key = (r << 16) | (g << 8) | b
        const pigment = inks.get(key) ?? { color: [r, g, b] as Color, samples: 0 }
        pigment.samples++
        inks.set(key, pigment)
      }
    }
  }
  return [...inks.values()]
}

// Half a five-bit color step accommodates antialiasing at a genuine fabric edge.
// Compare to actual opaque interior colors so a channel-bin boundary cannot hide a match.
function matchesGarment(r: number, g: number, b: number, pigments: Pigment[]) {
  let matches = 0
  for (const { color, samples } of pigments) {
    if (Math.max(Math.abs(r - color[0]), Math.abs(g - color[1]), Math.abs(b - color[2])) > 4) continue
    matches += samples
    if (matches >= 3) return true
  }
  return false
}

type Backdrop = 'magenta' | 'mint'

function keySpill(img: Atlas, frame: Frame, material: Pigment[], backdrop: Backdrop = 'magenta') {
  const [cx, cy, width, height] = frame.crop
  const pixel = (x: number, y: number) => ((cy + y) * img.w + cx + x) * 4
  let count = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = pixel(x, y)
      if (!img.px[i + 3]) continue
      const r = img.px[i]!, g = img.px[i + 1]!, b = img.px[i + 2]!
      // This chroma key leaks red and blue together. Genuine interior purple is excluded.
      const coverage = img.px[i + 3]! / 255
      const magenta = (r - g) * coverage > 16 && (b - g) * coverage > 12 && b > r * .75
      // Sori's authored backdrop is RGB(1, 235, 134). The violet ribbons and steel reflections are original paint.
      const mint = (g - r) * coverage > 16 && (g - b) * coverage > 12 && b > r
      const saturatedMagenta = Math.min(r - g, b - g) * coverage > 65
      if (backdrop === 'mint' ? !mint && !saturatedMagenta : !magenta) continue
      let onOutline = false
      for (let dy = -2; dy <= 2 && !onOutline; dy++) {
        for (let dx = -2; dx <= 2 && !onOutline; dx++) {
          if (dx * dx + dy * dy > 5) continue
          const nx = x + dx, ny = y + dy
          onOutline = nx < 0 || ny < 0 || nx >= width || ny >= height || img.px[pixel(nx, ny) + 3] === 0
        }
      }
      if (onOutline && (backdrop === 'mint' || !matchesGarment(r, g, b, material))) count++
    }
  }
  return count
}

function distanceFromReference(center: Color[], reference: Color[]) {
  // Use chromaticity only. Turning between the sleeve, armor, and shirt changes brightness legitimately.
  const outside = ([low, high]: [number, number], v: number) => Math.max(0, low - v, v - high)
  return Math.hypot(...([1,2] as const).map(channel => {
    const values = reference.map(color => color[channel])
    const range: [number, number] = [percentile(values, .25), percentile(values, .75)]
    return outside(range, percentile(center.map(color => color[channel]), .5))
  }))
}

for (const actor of actors) {
  test(actor.name + ' keeps the original garment color and a clean fall outline', () => {
    const image = readAtlas(actor)
    const frames = actor.actions.fall
    // Palmae originally had just the stagger and settled poses. The other seven also retain two transitions.
    const retained = actor.sprite === 'base-g-38-chopal-palmae' ? [100, 107] : [100, 102, 104, 107]
    const colors = new Map(frames.map(frame => [frame.id, garmentSamples(image, actor, frame)]))
    const material = interiorInks(image, frames.filter(frame => retained.includes(frame.id)))
    const backdrop: Backdrop = actor.sprite === 'sori' ? 'mint' : 'magenta'
    const spill = new Map(frames.map(frame => [frame.id, keySpill(image, frame, material, backdrop)]))
    const failures: string[] = []
    for (const { id } of frames) {
      if (retained.includes(id)) continue
      const after = retained.findIndex(index => index > id)
      const from = retained[after - 1]!
      const to = retained[after]!
      const reference = [...colors.get(from)!, ...colors.get(to)!]
      const drift = distanceFromReference(colors.get(id)!, reference)
      const edgePixels = spill.get(id)!
      const edgeLimit = Math.max(2, spill.get(from)!, spill.get(to)!)
      if (drift > 3) failures.push(actor.sprite + ' cel ' + id + ' garment Δa*b*=' + drift.toFixed(2) + ' > 3')
      if (edgePixels > edgeLimit) failures.push(actor.sprite + ' cel ' + id + ' chroma-key outline=' + edgePixels + ' px > ' + edgeLimit)
    }
    assert.deepEqual(failures, [], actor.sprite + ' inserted fall art exceeds the retained palette or outline')
  })
}

test('Ara retains her existing bronze armor palette across inserted fall cels', () => {
  const ara = actors.find(actor => actor.sprite === 'ara')
  assert.ok(ara)
  const image = readAtlas(ara)
  const palettes = new Map(ara.actions.fall.map(frame => [frame.id, chestPalette(garmentSamples(image, ara, frame))]))
  // Retained poses on either side supply the local anchor. The nearer visible plate gets more weight.
  const anchors = [[101, 100, 102, .80], [103, 102, 104, .85], [105, 104, 107, .35], [106, 104, 107, .70]] as const
  const failures: string[] = []
  for (const [cel, from, to, blend] of anchors) {
    const a = palettes.get(from)!
    const b = palettes.get(to)!
    const actual = palettes.get(cel)!
    const anchor = (channel: keyof Palette) => a[channel] * (1 - blend) + b[channel] * blend
    const hue = Math.hypot(actual.a - anchor('a'), actual.b - anchor('b'))
    const chroma = Math.abs(actual.chroma80 - anchor('chroma80'))
    const red = actual.redRamp80 - anchor('redRamp80')
    const light = Math.abs(actual.l - anchor('l'))
    if (hue > 5.5 || chroma > 5.5 || red > 3 || light > 7) {
      failures.push('ara cel ' + cel + ' hue=' + hue.toFixed(2) + ' chroma=' + chroma.toFixed(2) +
        ' red ramp=' + red.toFixed(2) + ' lightness=' + light.toFixed(2))
    }
  }
  assert.deepEqual(failures, [], 'Ara fall cels shifted away from her existing armor palette')
})

test('outline inspection detects visible key contamination and recognizes garment ink across quantization boundaries', () => {
  const px = new Uint8Array(9 * 9 * 4)
  const img: Atlas = { w: 9, h: 9, px }
  const frame: Frame = { id: 0, source: '', crop: [0, 0, 9, 9] }
  const paint = (rgb: Color, alpha: number, material: Pigment[] = [], backdrop: Backdrop = 'magenta') => {
    px.set([...rgb, alpha], 4 * (4 * 9 + 4))
    return keySpill(img, frame, material, backdrop)
  }
  const garment: Pigment[] = [{ color: [103, 71, 105], samples: 3 }]
  assert.equal(paint([245, 5, 238], 255, garment), 1)
  assert.equal(paint([245, 5, 238], 128, garment), 1)
  assert.equal(paint([245, 5, 238], 1, garment), 0)
  assert.equal(paint([106, 72, 106], 255, garment), 0)
  assert.equal(paint([106, 72, 106], 255, [{ color: [103, 71, 105], samples: 1 }]), 1)
  assert.equal(paint([116, 72, 116], 255, garment), 1)
  assert.equal(paint([1, 235, 134], 255, [], 'mint'), 1)
  assert.equal(paint([1, 235, 134], 128, [], 'mint'), 1)
  assert.equal(paint([1, 235, 134], 1, [], 'mint'), 0)
  assert.equal(paint([186, 138, 160], 255, [], 'mint'), 0)
  assert.equal(paint([245, 5, 238], 255, [], 'mint'), 1)
})
