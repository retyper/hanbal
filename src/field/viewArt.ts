import { fieldKits, fieldNations } from './viewLivery.ts'
import { flagIcon } from '../realm/data/art.ts'
import { plainKind, soldierArt } from '../realm/data/iron-art.ts'
import { uniformMask, dyeByMask, dyeUniform } from './viewUniform.ts'
/**
 * 전장 그림 고르기: 있는 그림만 쓴다.
 *  - 병사·장수 띠: public/realm/anim-px/<열쇠>.png (20컷 한 줄 · 칸 크기·발 줄·몸 키는 같은 폴더 manifest.json)
 *    컷 차례: 서기 0~3 · 걷기 4~11 · 공격 12~17 · 맞음 18 · 쓰러짐 19
 *  - 바닥 realm/raid/ground-forest.webp · 조각 realm/fx/field/*.png
 * 편 색을 입힌 복사본은 띠마다 한 번만 만들어 둔다 (viewTint.ts).
 */
import { P } from '../tune/params.ts'
import { teamTint } from './viewTint.ts'

export const CELLS = 20
/** 덧띠 한 줄 칸 수 */
export const RUN_N = 8
export const STAND0 = 0, STAND_N = 4, WALK0 = 4, WALK_N = 8, ATTACK0 = 12, ATTACK_N = 6, HIT = 18, DOWN = 19

/** 무리 → 띠 (sim 의 kind 가 병종 이름표이고 띠가 있으면 그것을 먼저 쓴다) */
const GRP_STRIP: Readonly<Record<string, string>> = { front: 'spear', bows: 'bow', horse: 'horse' }
export const DEFAULT_HERO = 'gen-ara'

interface Entry { cell: readonly [number, number]; feet: number; bodyPx: number; kind: string }

/** 구운 판 한 장 (캔버스 또는 굳힌 그림) */
export type Sheet = CanvasImageSource & { width: number; height: number }
/**
 * 구운 띠 — 원본 띠(폭 8760~10060px)를 프레임마다 줄여 찍지 않도록, 그릴 크기로 한 번 줄여 4096px 아래 폭으로 접어 둔다
 * (열전 src/raid/haebi-view.ts 의 bakedStrip 을 본뜸 · 폰 GPU 텍스처 한도). 물들임은 구운 뒤에 · 뒤집은 판도 같이 구워 둬 프레임마다 뒤집지 않는다.
 * 새 덧띠(질주·달리기 따위)도 bakeLayout/bakeSheet 한 길로 받는다.
 */
export interface Strip {
  /** 구운 칸 가로·세로 · 한 줄 칸 수 · 발 줄(칸 위에서 y) · 몸 키(px) — 모두 구운 크기 기준, 그릴 때 몸 키를 맞춘다 */
  cw: number; ch: number; cols: number; feet: number; bodyPx: number
  /** 병사 띠면 편 색을 입힌다 */
  soldier: boolean
  /** 방패 띠면 방패 면도 편 색을 입힌다 */
  shield: boolean
  /** [보통, 뒤집힘] */
  plain: [Sheet, Sheet]
  base: HTMLCanvasElement
  /** [편][보통, 뒤집힘] — 처음 쓸 때 만든다 */
  tint: [[Sheet | null, Sheet | null], [Sheet | null, Sheet | null]]
  n: number
}
export interface Art {
  base: string
  manifest: Record<string, Entry> | null
  fieldUnits?: Record<string, Entry>
  /** 이번 프레임에 새로 구운 병사 그림 수 — 한 장까지만 (프레임마다 화면 쪽이 0 으로 되돌린다) */
  baked?: number
  strips: Map<string, { ready: boolean; strip: Strip }>
  ground: HTMLImageElement
  pieces: Map<string, HTMLImageElement>
  /** 장수가 쏘는 화살 (대결과 같은 그림 · 촉이 오른쪽) */
  heroArrow?: HTMLImageElement
  /** 들판 소품 표 (철 판 이름) — 아직 안 불렀으면 undefined · 부르는 중이면 null */
  propMan?: Record<string, { seasons?: Record<string, string> }> | null
}

/** 다 풀린(디코드된) 그림 — 안 풀린 그림을 캔버스에 찍으면 그 프레임이 풀릴 때까지 멈춘다 (싸움 시작의 끊김 · 12-14) */
const decoded = new WeakSet<HTMLImageElement>()
const load = (src: string): HTMLImageElement => {
  const i = new Image(); i.decoding = 'async'; i.src = src
  const done = (): void => { decoded.add(i) }
  if (typeof i.decode === 'function') i.decode().then(done, done); else decoded.add(i)
  return i
}
export const usable = (i: HTMLImageElement): boolean => i.complete && i.naturalWidth > 0 && decoded.has(i)

export function loadArt(base: string): Art {
  const art: Art = { base, manifest: null, strips: new Map(), ground: load(`${base}raid/ground-forest.webp`), pieces: new Map(), heroArrow: load(`${base}raid/arrow.png`) }
  fetch(`${base}anim-px/field-units/manifest.json`).then(r => r.json()).then((units: Record<string, Entry>) => { art.fieldUnits = units }).catch(() => { art.fieldUnits = {} })
  fetch(`${base}anim-px/manifest.json`).then(r => r.json()).then((m: Record<string, Entry>) => { art.manifest = m }).catch(() => { art.manifest = {} })
  return art
}

/** 구운 판의 칸 배치: 원래 칸 cw×ch 를 높이 fh 로 줄이고(원본보다 크게는 안 키운다) 폭 maxW 안에 여러 줄로 접는다 */
export function bakeLayout(cw: number, ch: number, n: number, wantH: number, maxW: number): { fw: number; fh: number; cols: number; rows: number } {
  const fh = Math.max(1, Math.min(ch, Math.round(wantH)))
  const fw = Math.max(1, Math.round(cw * fh / ch))
  const cols = Math.max(1, Math.min(n, Math.floor(maxW / fw)))
  return { fw, fh, cols, rows: Math.ceil(n / cols) }
}

/** 띠를 구워 캔버스 한 장으로 (mirror 면 칸마다 좌우를 뒤집어서) */
export function bakeSheet(src: CanvasImageSource, cw: number, ch: number, n: number, lay: { fw: number; fh: number; cols: number; rows: number }, mirror: boolean, read = false): HTMLCanvasElement {
  const cv = document.createElement('canvas')
  cv.width = lay.cols * lay.fw; cv.height = lay.rows * lay.fh
  // 구운 뒤 화소를 읽을 판은 처음부터 메모리에 둔다 (그래픽 카드에서 되읽으면 0.3~0.5초씩 멈췄다)
  const g = cv.getContext('2d', read ? { willReadFrequently: true } : undefined) as CanvasRenderingContext2D
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
  for (let i = 0; i < n; i++) {
    const dx = (i % lay.cols) * lay.fw, dy = Math.floor(i / lay.cols) * lay.fh
    if (mirror) { g.save(); g.translate(dx + lay.fw, dy); g.scale(-1, 1); g.drawImage(src, i * cw, 0, cw, ch, 0, 0, lay.fw, lay.fh); g.restore() }
    else g.drawImage(src, i * cw, 0, cw, ch, dx, dy, lay.fw, lay.fh)
  }
  return cv
}

/** 구운 캔버스를 굳힌 그림(ImageBitmap)으로 바꿔 쥔다 — 캔버스를 원본으로 찍으면 찍을 때마다 사본을 뜰 수 있다 */
function solidify(cv: HTMLCanvasElement, put: (b: Sheet) => void): void {
  if (typeof createImageBitmap === 'function') void createImageBitmap(cv).then(put, () => {})
}

/** 열쇠의 띠 (처음 부르면 그림을 받기 시작한다 · 구워질 때까지는 null) */
export function stripByKey(art: Art, key: string): Strip | null { return stripFile(art, key, key, CELLS) }

/**
 * 덧띠(달리기·질주): 규격(칸 크기·발 줄·몸 키)은 본 띠 baseKey 의 것을 빌리고 파일만 <baseKey>-x.png (n 칸).
 * manifest.json 은 고치지 않는다. 파일이 아직 없으면 null — 그림이 생기면 새로 열 때 저절로 쓴다.
 */
export function extraStrip(art: Art, baseKey: string, n: number, suffix = 'x'): Strip | null { return stripFile(art, `${baseKey}-${suffix}`, baseKey, n) }
/** 방진으로 버티는 창병 두 칸 (칸 1 버팀 · 칸 2 더 낮춰 받음) — 창병만 */
export const HOLD_N = 2
export const HAS_HOLD_STRIP: ReadonlySet<string> = new Set(['spear', 'shield', 'pike'])
export function holdStripFor(art: Art, grp: string, kind: string): Strip | null {
  const k = stripKey(art, grp, kind)
  return HAS_HOLD_STRIP.has(k) ? extraStrip(art, k, HOLD_N, 'hold') : null
}
/** 덧띠가 있는 병종 */
export const HAS_RUN_STRIP: ReadonlySet<string> = new Set(['spear', 'horse', 'shield', 'bow', 'crossbow', 'militia', 'pike'])

function makeStrip(img: CanvasImageSource, e: Entry, n: number, specKey: string, preDyed = false, dye?: { mask: CanvasImageSource; side: 0 | 1 }): Strip {
  const soldier = e.kind === 'soldier'
  const F = P.field
  const drawH = F.soldierCells * F.cellPx * (soldier ? 1 : F.heroScale / 100)
  const wantH = e.cell[1] * drawH / e.bodyPx * F.bakeUpPermille / 1000
  const lay = bakeLayout(e.cell[0], e.cell[1], n, wantH, F.bakeMaxPx)
  const r = lay.fh / e.cell[1]
  const base = bakeSheet(img, e.cell[0], e.cell[1], n, lay, false, dye !== undefined)
  if (dye) {
    const maskSheet = bakeSheet(dye.mask, e.cell[0], e.cell[1], n, lay, false, true)
    const ctx = base.getContext('2d')!
    dyeByMask(ctx, maskSheet.getContext('2d')!.getImageData(0, 0, base.width, base.height).data, base.width, base.height, fieldKits[dye.side])
  }
  const st: Strip = { cw: lay.fw, ch: lay.fh, cols: lay.cols, feet: e.feet * r, bodyPx: e.bodyPx * r, soldier: soldier && !preDyed && !dye, shield: specKey === 'shield', plain: [base, mirrorAtlas(base, lay.fw, lay.fh, lay.cols, n)], base, tint: [[null, null], [null, null]], n }
  solidify(base, b => { st.plain[0] = b })
  solidify(st.plain[1] as HTMLCanvasElement, b => { st.plain[1] = b })
  return st
}

function mirrorAtlas(src: HTMLCanvasElement, cw: number, ch: number, cols: number, n: number): HTMLCanvasElement {
  const mirror = document.createElement('canvas')
  mirror.width = src.width; mirror.height = src.height
  const ctx = mirror.getContext('2d')!
  for (let i = 0; i < n; i++) {
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch
    ctx.setTransform(-1, 0, 0, 1, x + cw, y)
    ctx.drawImage(src, x, y, cw, ch, 0, 0, cw, ch)
  }
  return mirror
}

/** Each field regiment uses the same source paintings for both armies. */
export function fieldUnitStrip(art: Art, kind: string, side: 0 | 1, extra = false): Strip | null {
  const entry = art.fieldUnits?.[kind]
  if (!entry) return null
  const path = `anim-px/field-units/${kind}${extra ? '-extra' : ''}`
  const kit = fieldKits[side]
  const key = `${path}:${kit.c}:${kit.c2}`
  const cached = art.strips.get(key)
  if (cached) return cached.strip
  const source = combatImage(art, path + '.png'), mask = combatImage(art, path + '-mask.png')
  if (!source || !mask || (art.baked ?? 0) > 0) return null
  art.baked = 1
  const strip = makeStrip(source, entry, extra ? 22 : CELLS, plainKind(kind), false, { mask, side })
  art.strips.set(key, { ready: true, strip })
  return strip
}

/** 대의 그림 이름 — 철갑을 입었고 그 그림이 있으면 철갑 그림, 없거나 받다가 깨졌으면 본 그림 */
export function unitArtKey(art: Art, kind: string, iron: boolean): string {
  const key = soldierArt(kind, iron)
  return key !== kind && art.fieldUnits?.[key] !== undefined && !unitArtBroken(art, key) ? key : kind
}
const unitArtBroken = (art: Art, key: string): boolean => [`${key}.png`, `${key}-mask.png`].some(f => {
  const img = art.pieces.get(`anim-px/field-units/${f}`)
  return img !== undefined && img.complete && img.naturalWidth === 0
})

/** 이 병종의 새 그림을 아직 받는 중인가 — 그동안 옛 그림을 대신 굽지 않는다 (두 벌을 굽느라 멈췄다) */
export function fieldUnitPending(art: Art, kind: string): boolean {
  if (art.fieldUnits === undefined) return true
  if (!art.fieldUnits[kind]) return false
  // 받다가 깨진 것만 옛 그림으로 넘어간다
  return !unitArtBroken(art, kind)
}

/** 싸움에 나오는 병종 그림을 미리 굽는다 — 한 번 부를 때 한 장만 (한 프레임에 몰리지 않게). 다 됐으면 true */
export function warmFieldUnits(art: Art, kinds: readonly string[]): boolean {
  if (art.manifest === null || art.fieldUnits === undefined) return false
  let waiting = false
  for (const kind of kinds) {
    if (!art.fieldUnits[kind]) continue
    for (const side of [0, 1] as const) for (const extra of [false, true]) {
      if (fieldUnitStrip(art, kind, side, extra)) continue
      const name = `anim-px/field-units/${kind}${extra ? '-extra' : ''}`
      const broken = [`${name}.png`, `${name}-mask.png`].some(f => { const img = art.pieces.get(f); return img !== undefined && img.complete && img.naturalWidth === 0 })
      if (!broken) waiting = true
    }
  }
  return !waiting
}

function stripFile(art: Art, key: string, specKey: string, n: number): Strip | null {
  const had = art.strips.get(key)
  if (had !== undefined) return had.ready ? had.strip : null
  const e = art.manifest?.[specKey]
  if (e === undefined) return null
  const img = load(`${art.base}anim-px/${key}.png`)
  const slot: { ready: boolean; strip: Strip } = { ready: false, strip: null as unknown as Strip }
  art.strips.set(key, slot)
  img.addEventListener('load', () => {
    slot.strip = makeStrip(img, e, n, specKey)
    slot.ready = true
  })
  return null
}

/** 그릴 판: 병사는 편 색을 입힌 것(처음 쓸 때 구운 작은 판에 입힌다) · 장수(side -1)는 그대로 */
export function sheetOf(s: Strip, side: -1 | 0 | 1, flip: boolean): Sheet {
  const f = flip ? 1 : 0
  if (side < 0 || !s.soldier) return s.plain[f]
  const row = s.tint[side as 0 | 1]!
  if (row[f] === null) {
    const lay = { fw: s.cw, fh: s.ch, cols: s.cols, rows: Math.ceil(s.n / s.cols) }
    const t = teamTint(s.base, side as 0 | 1, s.shield ? { cw: s.cw, ch: s.ch, cols: s.cols, n: s.n } : undefined)
    row[0] = t
    const m = document.createElement('canvas'); m.width = t.width; m.height = t.height
    const g = m.getContext('2d') as CanvasRenderingContext2D
    for (let i = 0; i < s.n; i++) { const dx = (i % lay.cols) * lay.fw, dy = Math.floor(i / lay.cols) * lay.fh; g.save(); g.translate(dx + lay.fw, dy); g.scale(-1, 1); g.drawImage(t, dx, dy, lay.fw, lay.fh, 0, 0, lay.fw, lay.fh); g.restore() }
    row[1] = m
  }
  return row[f]!
}

/** 무리·병종 → 본 띠 열쇠 */
export function stripKey(art: Art, grp: string, kind: string): string { return art.manifest?.[kind]?.kind === 'soldier' ? kind : GRP_STRIP[grp] ?? 'militia' }
export function stripFor(art: Art, grp: string, kind: string): Strip | null { return stripByKey(art, stripKey(art, grp, kind)) }
/** 달리는 대의 띠 (덧띠가 있는 병종만 · 없거나 아직 안 구워졌으면 null) */
export function runStripFor(art: Art, grp: string, kind: string): Strip | null {
  const k = stripKey(art, grp, kind)
  return HAS_RUN_STRIP.has(k) ? extraStrip(art, k, RUN_N) : null
}

/**
 * 장수 id → 전투 띠 이름 (본편이 넘긴 hero.strip · field-main 이 판을 만들 때 채운다 · 그림에만 쓴다).
 * 띠 열쇠는 장수 id 가 아니라 그림 이름이라(gen-soebi · gen-ara …) gen-<id> 로는 하나도 안 맞아 210명 모두 아라로 나왔다 (형 12-03 「아군 장수는 왜 죄다 견지 아라」)
 */
export const heroStripNames = new Map<string, string>()
/** 장수 띠 열쇠: 주소 ?hero= → 본편이 넘긴 띠 이름 → gen-<장수 id> → 기본 */
export function heroKey(art: Art, id: string, pick: string | null): string | null {
  const m = art.manifest
  if (m === null) return null
  const named = heroStripNames.get(id)
  if (pick !== null && m[pick] !== undefined) return pick
  if (named !== undefined && m[`gen-${named}`] !== undefined) return `gen-${named}`
  return m[`gen-${id}`] !== undefined ? `gen-${id}` : DEFAULT_HERO
}
/** 장수 띠 (heroKey 의 고름) */
export function heroStrip(art: Art, id: string, pick: string | null): Strip | null {
  const key = heroKey(art, id, pick)
  return key === null ? null : stripByKey(art, key)
}

/** 들판 소품 그림 (public/realm/field-props · 두 배로 구워 둠 · tools/field-props-bake.py) — 안 왔으면 null */
export function propImg(art: Art, name: string, season: string | null = null): HTMLImageElement | null {
  // 철이 있으면 그 철 판으로 바꿔 끼운다 (manifest.json 의 seasons · 굽기 스크립트가 적는다 · 표가 오기 전에는 바탕 그림)
  if (season !== null) {
    if (art.propMan === undefined) { art.propMan = null; fetch(`${art.base}field-props/manifest.json`).then(r => r.json()).then((m: Record<string, { seasons?: Record<string, string> }>) => { art.propMan = m }).catch(() => { art.propMan = {} }) }
    const alt = art.propMan?.[name]?.seasons?.[season]
    if (alt !== undefined) name = alt
  }
  const key = `fp:${name}`
  let i = art.pieces.get(key)
  if (i === undefined) {
    const file = name.endsWith('.webp') ? name : `${name}.png`
    i = load(`${art.base}field-props/${file}`)
    art.pieces.set(key, i)
  }
  return usable(i) ? i : null
}
export function battleBanner(art: Art, side: 0 | 1): HTMLImageElement | null {
  const flag = flagIcon(fieldNations[side]) ?? (side === 0 ? 'nflag-anya' : 'nflag-bullae')
  return combatImage(art, `icon/${flag}.png`)
}

export function moraleIcon(art: Art, up: boolean): HTMLImageElement | null {
  return combatImage(art, up ? 'icon/status-morale-up.png' : 'icon/status-morale-down.png')
}

export function combatImage(art: Art, key: string): HTMLImageElement | null {
  let img = art.pieces.get(key)
  if (!img) {
    if (typeof Image === 'undefined') return null
    img = load(art.base + key); art.pieces.set(key, img)
  }
  return usable(img) ? img : null
}

export function pieceImg(art: Art, name: string): HTMLImageElement | null {
  let i = art.pieces.get(name)
  if (i === undefined) { i = load(`${art.base}fx/field/${name}.png`); art.pieces.set(name, i) }
  return usable(i) ? i : null
}

const riverUniform: Entry = { cell: [160, 160], feet: 145, bodyPx: 124, kind: 'soldier' }

/** Includes locally dyed fabric on both teams and the original pose timeline. */
export function riverFortTroop(art: Art, kind: string, side: number): Strip | null {
  if (kind !== 'spear' && kind !== 'bow' && kind !== 'horse') return null
  const key = `riverfort:${kind}-${side}`
  const cached = art.strips.get(key)
  if (cached) return cached.strip
  const blue = riverFortImage(art, `${kind}-0`), red = riverFortImage(art, `${kind}-1`)
  if (!blue || !red) return null
  const sheet = document.createElement('canvas')
  sheet.width = blue.naturalWidth; sheet.height = blue.naturalHeight
  const brush = sheet.getContext('2d', { willReadFrequently: true })!
  const pixels = [blue, red].map(source => {
    brush.clearRect(0, 0, sheet.width, sheet.height)
    brush.drawImage(source, 0, 0)
    return brush.getImageData(0, 0, sheet.width, sheet.height)
  })
  const mask = uniformMask(pixels[0]!.data, pixels[1]!.data)
  for (const faction of [0, 1] as const) {
    const frame = pixels[faction]!
    dyeUniform(frame.data, mask, sheet.width, fieldKits[faction])
    brush.putImageData(frame, 0, 0)
    const strip = makeStrip(sheet, riverUniform, CELLS, kind, true)
    art.strips.set(`riverfort:${kind}-${faction}`, { ready: true, strip })
  }
  return art.strips.get(key)!.strip
}

/** 그 그림을 아직 받는 중인가 (받다 실패했으면 false — 그때는 옛 바닥으로 그린다) */
export function riverFortPending(art: Art, name: string): boolean {
  const img = art.pieces.get(`riverfort:${name}`)
  return img === undefined || !img.complete || (img.naturalWidth > 0 && !decoded.has(img))
}
export function riverFortImage(art: Art, name: string): HTMLImageElement | null {
  const key = `riverfort:${name}`
  let img = art.pieces.get(key)
  if (!img) { img = load(`${art.base}field-riverfort/${name}.webp`); art.pieces.set(key, img) }
  return usable(img) ? img : null
}
