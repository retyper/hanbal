/** Offline inputs from the same pixel-centre grid as each painted strategy map. */
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { inflateSync } from 'node:zlib'
import type { RegionId } from '../src/realm/types.ts'

export interface WaterSurface {
  readonly w: number
  readonly h: number
  readonly bits: Uint8Array
  readonly hash: string
}
interface Relief {
  water: WaterSurface
  ridges: { w: number; h: number; base64: string }
}
const cache = new Map<RegionId, Relief>()

export function readTerrain(region: RegionId): Relief {
  const cached = cache.get(region)
  if (cached) return cached
  const file = readFileSync(new URL('./strategy-terrain/' + region + '.terrain', import.meta.url))
  if (file.toString('ascii', 0, 4) !== 'HBT1') throw Error(region + ' 지형 형식')
  const w = file.readUInt16LE(4), h = file.readUInt16LE(6)
  const rw = file.readUInt16LE(8), rh = file.readUInt16LE(10)
  const bytes = Math.ceil(w*h/8)
  const raw = inflateSync(file.subarray(12), {maxOutputLength: bytes + rw*rh})
  if (!w || !h || !rw || !rh || raw.length !== bytes + rw*rh) throw Error(region + ' 지형 격자 크기')
  const relief = {
    water: { w, h, bits: raw.subarray(0,bytes), hash: createHash('sha256').update(file).digest('hex') },
    ridges: { w: rw, h: rh, base64: raw.subarray(bytes).toString('base64') },
  }
  cache.set(region, relief)
  return relief
}

export function wetPixel(surface: WaterSurface, x: number, y: number): number {
  const pixel = y*surface.w + x
  return ((surface.bits[pixel >> 3] ?? 0) >> (pixel & 7)) & 1
}
