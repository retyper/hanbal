import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHaebi } from '../src/raid/haebi.ts'
import { drawField } from '../src/raid/haebi-view.ts'
import { HAEBI_RUN as C } from '../src/tune/params.ts'
import { fieldPixels, heroCacheHeight, wantsHeroHd } from '../src/raid/surface.ts'
import { sprite, setHeroArt, heroHdFiles } from '../src/raid/haebi-view.ts'
import { drawEnding } from '../src/raid/ending-view.ts'
import { RaidEnding } from '../src/raid/ending.ts'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { HERO_HD, HERO_HD_SHEETS } from '../src/raid/hero-hd.ts'
import { SPRITE_PX } from '../src/realm/data/spritePx.ts'
import { duelCast } from '../src/duel/cast-roster.ts'
const { decodePng } = await import(new URL('../tools/png.mjs', import.meta.url).href) as { decodePng: (file: URL) => { w: number; h: number; px: Uint8Array } }
import { readdirSync } from 'node:fs'

function context() {
  const transforms: number[][] = []
  const ctx = new Proxy({ canvas: { width: C.width * 2, height: C.height * 2 }, setTransform: (...v: number[]) => transforms.push(v) }, {
    get: (o, k) => k in o ? o[k as keyof typeof o] : () => undefined,
    set: (o, k, v) => { (o as Record<string | symbol, unknown>)[k] = v; return true },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, transforms }
}
test('53-A field retains backing density in its identity and zoom transforms', () => {
  const { ctx, transforms } = context(), s = createHaebi(53)
  drawField(ctx, new Map(), s, null, { zoom: 1.8, x: C.width / 2, y: C.height / 2 })
  assert.deepEqual(transforms[0], [2, 0, 0, 2, 0, 0], 'base backing density must survive renderer reset')
  assert.equal(transforms[1]![0], 3.6, 'camera zoom multiplies backing density')
  assert.equal(transforms.at(-1)![0], 2, 'screen overlays restore backing density, not one')
})
test('53-A actual CSS content controls backing, low tier uses DPR1, pointer logical size stays1120x720', () => {
  assert.deepEqual(fieldPixels(587.984375, 378, 2), { width: 1176, height: 756, ratio: 2 })
  assert.deepEqual(fieldPixels(587.984375, 378, 3), fieldPixels(587.984375, 378, 2))
  assert.deepEqual(fieldPixels(587.984375, 378, 2, true), { width: 588, height: 378, ratio: 1 })
  assert.equal(heroCacheHeight(94, 1.8 * 2, 160), 160)
  assert.equal(heroCacheHeight(94, 1.8 * 2, 320), 320)
  assert.equal(wantsHeroHd(1.3), false); assert.equal(wantsHeroHd(1.3001), true)
  setHeroArt('jumong', 'aw1-jumong')
  assert.deepEqual(heroHdFiles(1), []); assert.deepEqual(heroHdFiles(1.8), ['anim-px/gen-jumong_hd.png', 'anim-px/gen-aw1-jumong_hd.png'], '11-22: 각성 주몽도 2배 띠(bake-hero-hd2)')
  // 2배 띠가 아직 없는 장수 하나를 그때그때 고른다 (Codex 78 로 하나씩 늘어난다 · 11-22)
  const noHd = readdirSync('public/realm/anim-px').map(f => /^gen-(.+)\.png$/.exec(f)?.[1]).find(k => k && !k.endsWith('_hd') && !k.startsWith('aw1-') && !(`anim-px/gen-${k}_hd.png` in HERO_HD_SHEETS))!
  setHeroArt(noHd)
  assert.deepEqual(heroHdFiles(4), [], 'a hero without a baked 2x strip never asks for one (11-22: Dana now has one)')
})
// 12-14: 허와 알영의 2배 띠에 몸이 한 배로 들어가 서 있을 때만 절반 크기로 보였다 → 새로 그린 장수는 2배 띠 없이 한 결로 그리고, 남은 2배 띠는 몸 키를 잰다
test('새로 그린 장수는 2배 띠를 부르지 않는다', () => {
  for (const { sprite: key } of duelCast) { setHeroArt(key); assert.deepEqual(heroHdFiles(2).filter(f => f === `anim-px/gen-${key}_hd.png`), [], key) }
})
test('2배 띠의 선 몸은 본 띠의 두 배다', () => {
  const tall = (file: string, cw: number, ch: number, cols: number) => {
    const { w, h, px } = decodePng(new URL(`../public/realm/${file}`, import.meta.url)), rows: number[] = []
    assert.ok(w >= cw * cols && h >= ch, file)
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (px[(y * w + x) * 4 + 3]! > 100) { rows.push(y); break }
    return rows.at(-1)! - rows[0]! + 1
  }
  for (const [path, hd] of Object.entries(HERO_HD)) {
    const main = SPRITE_PX[path.slice(8, -4)]!, sheet = HERO_HD_SHEETS[hd]!
    const ratio = tall(hd, sheet.cell[0], sheet.cell[1], sheet.cols) / tall(path, main.cell[0], main.cell[1], 20)
    assert.ok(ratio > 1.8 && ratio < 2.1, `${path} 2배 띠의 몸이 본 띠의 ${ratio.toFixed(2)}배`)
  }
})
test('53-A density cache preserves logical size, folds wideHD, prewarms white without getImageData', () => {
  const old = globalThis.document, made: { width: number; height: number; draws: number }[] = []
  const fake = { createElement: () => { const c = { width: 0, height: 0, draws: 0, getContext: () => ({ drawImage: () => c.draws++, fillRect: () => undefined, getImageData: () => { throw Error('readback stall') } }) }; made.push(c); return c } }
  Object.defineProperty(globalThis, 'document', { value: fake, configurable: true })
  try {
    const draws: unknown[][] = [], ctx = { canvas: { width: 2240, height: 1440 }, translate() {}, scale() {}, drawImage: (...a: unknown[]) => draws.push(a), imageSmoothingEnabled: true } as unknown as CanvasRenderingContext2D
    const im = { width: 7680, height: 320, complete: true } as HTMLImageElement, images = new Map([['hero-hd', im]])
    sprite(ctx, images, 'hero-hd', 1, 1, 94, 0, 1, false, 2)
    assert.equal(draws[0]![8], 94, 'cache source density must not enlarge the logical hero')
    assert.ok(made.length >= 2, 'normal rendering warmed the white mask already')
    assert.ok(made.every(c => c.width <= C.spriteBakeMax), 'wideHD is folded below4096')
    const count = made.length
    sprite(ctx, images, 'hero-hd', 1, 1, 94, 18, 1, 'white', 2)
    assert.equal(made.length, count, 'first white hit allocates no new mask')
  } finally { if (old === undefined) Reflect.deleteProperty(globalThis, 'document'); else Object.defineProperty(globalThis, 'document', { value: old, configurable: true }) }
})
test('53-A ending overlay also restores backing transform while using logical dimensions', () => {
  const { ctx, transforms } = context(), end = new RaidEnding(), s = createHaebi(53)
  s.state = 'lost'; end.observe(s); end.advance(.4, true)
  drawEnding(ctx, end, 0, new Map())
  assert.deepEqual(transforms[0], [2, 0, 0, 2, 0, 0])
})
test('53-A shipped nativeHD itself fits4096, and folded frame18 uses row1 without changing20-frame order', () => {
  const path = 'anim-px/gen-jumong_hd.png', sheet = HERO_HD_SHEETS[path]!, draws: unknown[][] = []
  const png = readFileSync(new URL('../public/realm/anim-px/gen-jumong_hd.png', import.meta.url))
  // 11-22: 주몽 2배 띠도 bake-hero-hd2 로 다시 구움(새 공격 칸) · 2배 띠 모두의 원본·배율·sha 는 tools/sprite-kit/hero-hd2.json
  const reg = JSON.parse(readFileSync(new URL('../tools/sprite-kit/hero-hd2.json', import.meta.url), 'utf8')) as Record<string, { cell: [number, number]; cols: number; feet: number; scale: Record<string, number>; sha256: string }>
  assert.ok(Object.keys(reg).length >= 30 && 'jumong' in reg)
  for (const [key, meta] of Object.entries(reg)) {
    const file = readFileSync(new URL(`../public/realm/anim-px/gen-${key}_hd.png`, import.meta.url))
    assert.equal(createHash('sha256').update(file).digest('hex'), meta.sha256, key)
    assert.equal(file.readUInt32BE(16), meta.cell[0] * meta.cols, key); assert.equal(file.readUInt32BE(20), meta.cell[1] * Math.ceil(20 / meta.cols), key)
    assert.ok(file.readUInt32BE(16) <= 4096 && meta.cell[1] === 320 && meta.feet >= 300 && meta.feet <= 320, key)
    assert.ok(Object.values(meta.scale).every(v => v <= 1.3), `${key}: hi-res sources are reduced or only mildly enlarged, never the 160 strip`)
    assert.deepEqual(HERO_HD_SHEETS[`anim-px/gen-${key}_hd.png`], { cell: meta.cell, cols: meta.cols }, key)
  }
  assert.equal(png.readUInt32BE(16), 3840); assert.equal(png.readUInt32BE(20), 640)
  const ctx = { canvas: { width: 2240, height: 1440 }, translate() {}, scale() {}, drawImage: (...a: unknown[]) => draws.push(a), imageSmoothingEnabled: true } as unknown as CanvasRenderingContext2D
  sprite(ctx, new Map([[path, { width: sheet.cell[0] * sheet.cols, height: 640, complete: true } as HTMLImageElement]]), path, 1, 1, 94, 18, 1, false, 4)
  assert.deepEqual(draws[0]!.slice(1, 5), [3072, 320, 384, 320])
  assert.equal(draws[0]![7], 113, 'logical width stays the same rounded113px as the approved normal strip')
})
