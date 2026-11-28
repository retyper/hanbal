import { rgbOf, type NationKit } from '../ui/realm/kitcolor.ts'

type Rgb = readonly [number, number, number]
const luma = (r: number, g: number, b: number) => .2126*r + .7152*g + .0722*b

// Both paintings use the same silhouettes, lighting, metal, skin and horses.
// The difference of their cool/warm chroma identifies the original faction dye.
export function uniformMask(blue: Uint8ClampedArray, red: Uint8ClampedArray): Uint8Array {
  const weights = new Uint8Array(blue.length / 4)
  for (let p = 0; p < weights.length; p++) {
    const i = p * 4
    if (blue[i + 3]! < 8 || red[i + 3]! < 8) continue
    const shift = blue[i + 2]! - blue[i]! - red[i + 2]! + red[i]!
    const t = Math.max(0, Math.min(1, (shift - 12) / 46))
    weights[p] = Math.round(255 * t*t*(3 - 2*t))
  }
  return weights
}

// For a given dye, precompute its 256 shades. Scale to the source luminance,
// adding white above gamut so folds and highlights keep their painted volume.
function shades(color: Rgb): Uint8ClampedArray {
  const table = new Uint8ClampedArray(3 * 256)
  const baseLuma = luma(...color), peak = Math.max(...color)
  const peakLuma = peak ? baseLuma * 255 / peak : 0
  for (let y = 0; y < 256; y++) {
    for (let c = 0; c < 3; c++) {
      const channel = color[c]!
      table[3*y+c] = y <= peakLuma && baseLuma > 0
        ? channel * y / baseLuma
        : peakLuma >= 255 ? 255 : (channel * 255 / (peak || 1)) * (255-y)/(255-peakLuma) + 255*(y-peakLuma)/(255-peakLuma)
    }
  }
  return table
}

/** The secondary dye follows a narrow lower hem of the original colored fabric. */
export function dyeUniform(pixels: Uint8ClampedArray, mask: Uint8Array, width: number, kit: NationKit): void {
  const primary = shades(rgbOf(kit.c)), secondary = shades(rgbOf(kit.c2))
  for (let p = 0; p < mask.length; p++) {
    const amount = mask[p]! / 255
    if (!amount) continue
    const i = p * 4
    const y = 3 * Math.round(luma(pixels[i]!, pixels[i+1]!, pixels[i+2]!))
    const hem = amount * Math.max(0, amount - (mask[p + width] ?? 0)/255)
    for (let c = 0; c < 3; c++) {
      const dye = primary[y+c]! + hem * (secondary[y+c]! - primary[y+c]!)
      pixels[i+c] = pixels[i+c]! + amount*(dye-pixels[i+c]!)
    }
  }
}
