/**
 * 카드 전투의 병졸 그림 — 실시간 전장과 같은 그림(public/realm/anim-px/field-units)을 같은 옷 물들이기로 쓴다 (형 11-29 · 12-25 「같은 그림으로 맞춰」).
 *
 * 전장은 캔버스에 찍고 카드 전투는 <b class="spf"> 의 배경으로 칸을 넘기므로, 한 줄 띠를 편 옷 빛으로 한 번만 물들여 주소(blob)로 쥐고
 * data-sol="<병종>-<빛>" 규칙 하나로 건다. 그래서 전장 글(HTML)은 그림이 오기 전과 뒤가 같고, 다시 그려도 움직임이 끊기지 않는다.
 * 어느 병종이 새 그림인지는 field-units/manifest.json 이 정한다 — 그림·물들임 자리·manifest 줄만 넣으면 여기와 전장이 저절로 쓴다.
 * 돌팔매병·척후·불화살병은 옛 띠가 없다(새 그림만). 표에 없는 병종(배 탄 수군)과 받다가 깨진 병종만 옛 띠(anim-px/<병종>.png)로 그린다.
 */
import { battleColors } from '../../field/viewLivery.ts'
import { dyeByMask } from '../../field/viewUniform.ts'
import { SOL_ANIM2, SOL_ANIM_AR, SOL_BODY } from '../../realm/data/art.ts'
import { IRON_ART, plainKind, soldierArt } from '../../realm/data/iron-art.ts'
import { P } from '../../tune/params.ts'
import type { NationKit } from './kitcolor.ts'

export interface SoldierSpec { readonly cell: readonly [number, number]; readonly feet: number; readonly bodyPx: number }
/** 칸 안에서 그림이 있는 가로 자리 [왼쪽, 오른쪽) */
type Crop = readonly [number, number]
/** 무기가 가장 멀리 뻗은 칸과 그 끝 자리 (잘라 낸 칸의 0~1) — 맞부딪힘 연출이 여기를 상대 몸에 댄다 */
export type StrikeTip = readonly [number, number, number]

const FRAMES = 20
/** 무기를 뻗는 칸 (공격 12~17 가운데 준비·거두기를 뺀다) */
const REACH = [13, 14, 15] as const
/** 옛 띠의 칸 높이와 발 줄 — 전장 말(.tk)의 높이가 이 칸이다 */
const OLD_CELL = 128, OLD_FEET = 126

let specs: Readonly<Record<string, SoldierSpec>> | null = null
let loading: Promise<void> | undefined
/** done: 제 나라 빛으로 다 물들였다 (그 전에는 물들이지 않은 본 그림이 걸려 있다) */
interface Look { el: HTMLStyleElement | null; url: string | null; tip: StrikeTip | null; used: number; done: boolean }
const looks = new Map<string, Look>()
let clock = 0
/** 물들일 차례를 기다리는 그림 · 나라 빛마다 한 줄 */
const waiting: { readonly tint: string; readonly run: () => Promise<void> }[] = []
let dressing = false

/** 새 그림이 있는 병종 표를 한 번 받는다 */
export function loadSoldierSpecs(art: string): Promise<void> {
  return loading ??= fetch(`${art}anim-px/field-units/manifest.json`).then((r) => r.json() as Promise<Record<string, SoldierSpec>>)
    .then((m) => { specs = m }, () => { specs = {} })
}

/** 병종들이 쓸 그림 파일 (미리 받기) — 표에 있으면 새 그림과 물들임 자리, 없으면 옛 띠 */
export function soldierFiles(table: Readonly<Record<string, SoldierSpec>>, kinds: Iterable<string>): string[] {
  return [...new Set(kinds)].flatMap((k) => table[k] !== undefined ? [`anim-px/field-units/${k}.png`, `anim-px/field-units/${k}-mask.png`]
    : SOL_ANIM2[k] !== undefined ? [`anim-px/${k}.png`] : [])
}
/** 병졸 그림을 미리 받는다 (스플래시) */
export async function preloadSoldiers(art: string): Promise<void> {
  await loadSoldierSpecs(art)
  await Promise.all(soldierFiles(specs ?? {}, [...Object.keys(SOL_ANIM2), ...[...IRON_ART].map((k) => soldierArt(k, true))]).map((f) => new Promise<void>((ok) => { const im = new Image(); im.onload = im.onerror = () => ok(); im.src = art + f })))
}

/** 두 편의 옷 빛 — 전장과 같은 고르기 (빛이 비슷한 두 나라는 한쪽을 뒤집는다) */
export const soldierKits = (us: string | undefined, foe: string | undefined): readonly [NationKit, NationKit] => battleColors([us ?? null, foe ?? null])

const px = (n: number): string => `${n.toFixed(3)}%`
/**
 * 새 칸을 옛 말 자리에 앉힌다: 몸 키는 옛 띠의 몸 키와 같게, 발 줄도 같은 자리에. 돌려주는 값은 말(.tk) 크기의 %.
 * 칸은 그림이 있는 폭(crop)만 남긴다 — 칸 폭의 반 넘게가 빈 자리라 메모리만 먹었다
 */
export function soldierBox(kind: string, spec: SoldierSpec, crop: Crop): { width: number; height: number; left: number; bottom: number } {
  const s = (SOL_BODY[kind] ?? 1) / spec.bodyPx
  const ar = SOL_ANIM_AR[kind] ?? 1
  return {
    width: (crop[1] - crop[0]) * s / ar * 100, height: spec.cell[1] * s * 100,
    left: 50 + (crop[0] - spec.cell[0] / 2) * s / ar * 100,
    bottom: ((OLD_CELL - OLD_FEET) / OLD_CELL - (spec.cell[1] - spec.feet) * s) * 100,
  }
}

/** 한 병졸의 그림 열쇠 — 처음 부르면 그림을 받아 물들이기 시작한다 (한 번에 하나씩) */
export function soldierKey(kind: string, kit: NationKit, art: string): string {
  const tint = (kit.c + kit.c2).replaceAll('#', '')
  const key = `${kind}-${tint}`
  if (typeof document === 'undefined') return key
  const had = looks.get(key)
  if (had !== undefined) { had.used = ++clock; return key }
  const look: Look = { el: null, url: null, tip: null, used: ++clock, done: false }
  looks.set(key, look)
  // 받기는 한꺼번에, 물들이기는 한 번에 하나씩 (싸움 들머리가 도는 동안 다 끝나게 · 한 틀에 몰리지 않게)
  const both = (k: string): Promise<readonly [HTMLImageElement, HTMLImageElement]> => Promise.all([picture(`${art}anim-px/field-units/${k}.png`), picture(`${art}anim-px/field-units/${k}-mask.png`)])
  const plain = plainKind(kind) // 철갑 그림이 없거나 깨졌으면 본 병종 그림으로
  const files = loadSoldierSpecs(art).then(() => specs?.[plain] === undefined ? null
    : (specs[kind] === undefined ? both(plain) : both(kind).catch(() => both(plain))).catch(() => null))
  // 제 빛으로 물들기 전에는 본 그림을 그대로 보인다. 느린 기기에서 첫 합이 시작되도록 적이 그림자만 있었다 (12-26 잼)
  void files.then((f) => {
    const spec = specs?.[plain]
    if (f !== null && spec !== undefined && !look.done) put(look, stripRule(key, f[0].src, soldierBox(plain, spec, [0, spec.cell[0]])))
  })
  waiting.push({ tint, run: async () => dress(key, plain, kit, art, look, await files) })
  void dressAll()
  return key
}

/** 기다리는 그림을 하나씩 물들인다. 두 편을 번갈아: 한 편을 다 끝내고 나서 다른 편을 하면 적만 늦게 선다 */
async function dressAll(): Promise<void> {
  if (dressing) return
  dressing = true
  let last = ''
  while (waiting.length > 0) {
    const i = Math.max(0, waiting.findIndex((w) => w.tint !== last))
    const next = waiting.splice(i, 1)[0]!
    last = next.tint
    await next.run().catch(() => {})
  }
  dressing = false
}

/**
 * 띠 하나를 말 자리에 거는 규칙.
 * 칸 넘기기: 새 띠는 13·14 에서 뻗고 15~17 에서 거둔다 (옛 띠는 15·16). 끝은 맞음 칸 대신 서기로 (spthr 의 --t*)
 */
const stripRule = (key: string, url: string, b: { width: number; height: number; left: number; bottom: number }): string =>
  `.ap .wf2s .tk.wsp.v2 .spf[data-sol="${key}"] { background-image: url('${url}'); inset: auto auto ${px(b.bottom)} ${px(b.left)}; width: ${px(b.width)}; height: ${px(b.height)}; transform: none; --t2: ${px(1300 / 19)}; --t3: ${px(1400 / 19)}; --t4: ${px(1400 / 19)}; --t5: ${px(1500 / 19)}; --t6: 0%; }`
/** 무기 끝 — 아직 안 구웠거나 옛 띠면 undefined */
export const soldierTip = (key: string | undefined): StrikeTip | undefined => (key === undefined ? undefined : looks.get(key)?.tip ?? undefined)

async function picture(src: string): Promise<HTMLImageElement> {
  const im = new Image()
  im.fetchPriority = 'high' // 싸움 들머리의 다른 그림에 밀려 4초 넘게 늦었다 (12-25 잼)
  im.src = src
  await im.decode()
  return im
}

async function dress(key: string, kind: string, kit: NationKit, art: string, look: Look, files: readonly [HTMLImageElement, HTMLImageElement] | null): Promise<void> {
  const spec = specs?.[kind]
  look.done = true // 여기부터는 물들인 그림(못 구웠으면 옛 띠)만 건다
  if (spec !== undefined && files !== null) {
    try {
      const baked = bake(files[0], files[1], spec, kit)
      const blob = await new Promise<Blob | null>((ok) => baked.sheet.toBlob(ok))
      baked.sheet.width = baked.sheet.height = 0
      if (blob === null) throw new Error('blob')
      const url = URL.createObjectURL(blob)
      await picture(url) // 풀린 뒤에 건다 — 빈 틀이 비치지 않게
      const b = soldierBox(kind, spec, baked.crop)
      look.url = url
      look.tip = baked.tip
      // 적 진의 누런 덧칠(sepia)은 뺀다 — 옷이 이미 제 나라 빛이다
      put(look, `${stripRule(key, url, b)}
.ap .foe:where(:not(.waver)) .tk.wsp.v2.k-${kind}:where(:not(.tb2, .tkd)) { filter: drop-shadow(0 0 2px #ff6a5a) drop-shadow(0 2px 2px #000c); }`)
      prune()
      return
    } catch { /* 못 구웠으면 옛 띠로 */ }
  }
  put(look, `.ap .wf2s .tk.wsp.v2 .spf[data-sol="${key}"] { background-image: url('${art}anim-px/${kind}.png'); }`)
}

/** 그림 하나에 규칙 하나 — 다시 부르면 갈아 끼운다 */
function put(look: Look, css: string): void {
  if (look.el === null) { look.el = document.createElement('style'); document.head.append(look.el) }
  look.el.textContent = css
}

/** 오래 안 쓴 나라 빛의 그림은 놓는다 */
function prune(): void {
  const ready = [...looks].filter(([, l]) => l.done).sort((a, b) => a[1].used - b[1].used)
  for (const [key, l] of ready.slice(0, Math.max(0, ready.length - P.realm.warSolKeep))) {
    l.el?.remove()
    if (l.url !== null) URL.revokeObjectURL(l.url)
    looks.delete(key)
  }
}

function bake(src: HTMLImageElement, mask: HTMLImageElement, spec: SoldierSpec, kit: NationKit): { sheet: HTMLCanvasElement; crop: Crop; tip: StrikeTip } {
  const [cw, ch] = spec.cell
  const sheet = document.createElement('canvas')
  const g = sheet.getContext('2d', { willReadFrequently: true })!
  // 칸마다 따로 읽어 그림이 있는 폭을 찾는다 (판 전체를 한 번에 쥐지 않는다)
  sheet.width = cw; sheet.height = ch
  let c0 = cw, c1 = 0
  let tip: readonly [number, number, number] = [REACH[1], 0, 0]
  for (let f = 0; f < FRAMES; f++) {
    g.clearRect(0, 0, cw, ch)
    g.drawImage(src, -f * cw, 0)
    const d = g.getImageData(0, 0, cw, ch).data
    const reach = (REACH as readonly number[]).includes(f)
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      if (d[(y * cw + x) * 4 + 3]! < 8) continue
      if (x < c0) c0 = x
      if (x >= c1) c1 = x + 1
      if (reach && (x > tip[1] || (x === tip[1] && f === REACH[1]))) tip = [f, x, y]
    }
  }
  const w = c1 - c0
  const strip = (im: HTMLImageElement): void => { for (let f = 0; f < FRAMES; f++) g.drawImage(im, f * cw + c0, 0, w, ch, f * w, 0, w, ch) }
  sheet.width = w * FRAMES; sheet.height = ch
  strip(mask)
  const where = g.getImageData(0, 0, sheet.width, ch).data
  g.clearRect(0, 0, sheet.width, ch)
  strip(src)
  dyeByMask(g, where, sheet.width, ch, kit)
  return { sheet, crop: [c0, c1], tip: [tip[0], (tip[1] - c0) / w, tip[2] / ch] }
}
