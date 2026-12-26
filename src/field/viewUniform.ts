import { rgbOf, type NationKit } from '../ui/realm/kitcolor.ts'
import { P } from '../tune/params.ts'

type Rgb = readonly [number, number, number]
/** 물들이기 전 무명 바탕색 (흙빛이 도는 생베) */
const LINEN: Rgb = [178, 164, 136]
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
// lift: 바탕 그림의 옷은 짙은 남빛이라, 밝은 나라 빛(노랑·흰빛)은 제 밝기 쪽으로 조금 끌어올려야 흙빛으로 죽지 않는다 (12-26)
function shades(color: Rgb, lift: number): Uint8ClampedArray {
  const table = new Uint8ClampedArray(3 * 256)
  const baseLuma = luma(...color), peak = Math.max(...color)
  const peakLuma = peak ? baseLuma * 255 / peak : 0
  for (let i = 0; i < 256; i++) {
    const y = Math.min(255, i * lift)
    for (let c = 0; c < 3; c++) {
      const channel = color[c]!
      table[3*i+c] = y <= peakLuma && baseLuma > 0
        ? channel * y / baseLuma
        : peakLuma >= 255 ? 255 : (channel * 255 / (peak || 1)) * (255-y)/(255-peakLuma) + 255*(y-peakLuma)/(255-peakLuma)
    }
  }
  return table
}

/** 물들임 자리 그림(빨강 값 = 세기)을 따라 판 전체의 옷을 물들인다 — 전장(viewArt)과 카드 전투(ui/realm/soldier-strip)가 같이 쓴다 */
export function dyeByMask(ctx: CanvasRenderingContext2D, maskPixels: Uint8ClampedArray, width: number, height: number, kit: NationKit): void {
  const pixels = ctx.getImageData(0, 0, width, height)
  const weights = new Uint8Array(maskPixels.length / 4)
  for (let i = 0; i < weights.length; i++) weights[i] = maskPixels[i * 4]!
  dyeUniform(pixels.data, weights, width, kit)
  ctx.putImageData(pixels, 0, 0)
}

/** The secondary dye follows a narrow lower hem of the original colored fabric. */
export function dyeUniform(pixels: Uint8ClampedArray, mask: Uint8Array, width: number, kit: NationKit): void {
  // 옷은 무명 바탕에 편 색을 uniformDyePct 만큼만 (몸 전체가 편 색 막대로 읽히던 것 · 12-01 아트 판정) — 편은 발밑 원판과 깃발로 읽는다
  const k = P.field.uniformDyePct / 100
  const mute = (c: Rgb): Rgb => [LINEN[0] + (c[0] - LINEN[0]) * k, LINEN[1] + (c[1] - LINEN[1]) * k, LINEN[2] + (c[2] - LINEN[2]) * k]
  const lift = (c: Rgb): number => 1 + (luma(...c) / P.field.uniformClothLuma - 1) * P.field.uniformLiftPct / 100
  const first = mute(rgbOf(kit.c)), second = mute(rgbOf(kit.c2)), primary = shades(first, lift(first)), secondary = shades(second, lift(second))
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
