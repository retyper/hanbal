import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { idlePlan } from '../src/raid/hero-idle.ts'
import { HERO_HD, HERO_HD_SHEETS } from '../src/raid/hero-hd.ts'

type Rect = [number, number, number, number]
type Color = [number, number, number]
type Plate = { cell: [number,number,number]; ids: number[]; idOffset?: number; shoulder: Rect; chest: Rect; belt?: Rect; beltByCel?: Record<number,Rect>; skirt?: Rect }
const regions = ['shoulder','chest'] as const
type Region = typeof regions[number]
type Swatch = Record<Region, Color> & Partial<Record<'belt'|'skirt', Color>>
type Frame = { source:string; id:number }

const plates = JSON.parse(readFileSync(new URL('../tools/sprite-kit/ara-idle-armor.json', import.meta.url), 'utf8')) as Record<string, Plate>
const { decodePng } = await import(new URL('../tools/png.mjs', import.meta.url).href) as {
  decodePng(file: URL | string): { px: Uint8Array; w: number; h: number }
}
const realm = new URL('../public/realm/', import.meta.url)
const sourceOverride = process.env.ARA_IDLE_ARMOR_DIR
const linear = Array.from({length:256}, (_, n) => {
  const s = n / 255
  return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4
})

function lab(red: number, green: number, blue: number): Color {
  const r = linear[red]!, g = linear[green]!, b = linear[blue]!
  const f = (v: number) => v > .008856 ? Math.cbrt(v) : 7.787 * v + 4 / 29
  const x = f((.4124564*r + .3575761*g + .1804375*b) / .95047)
  const y = f(.2126729*r + .7151522*g + .072175*b)
  const z = f((.0193339*r + .119192*g + .9503041*b) / 1.08883)
  return [116*y - 16, 500*(x-y), 200*(y-z)]
}

const samples = new Map<string, Map<number,Swatch>>()
function swatches(source: string) {
  const previous = samples.get(source)
  if (previous) return previous
  const plate = plates[source]!
  const image = decodePng(sourceOverride ? join(sourceOverride,source) : new URL(source,realm))
  const [width,height,cols] = plate.cell
  assert.equal(image.w, width*cols, source)
  const byId = new Map<number,Swatch>()
  for (const id of plate.ids) {
    const index = id - (plate.idOffset ?? 0), cx = (index%cols)*width, cy = Math.floor(index/cols)*height
    assert.ok(cy+height<=image.h, source + ' cel ' + id)
    const read = (region: Region | 'belt' | 'skirt'): Color => {
      const [left,top,right,bottom] = region === 'belt' ? (plate.beltByCel?.[id] ?? plate.belt!) : plate[region]!
      const pixels: Color[] = []
      for (let y=cy+top;y<cy+bottom;y++) for(let x=cx+left;x<cx+right;x++) {
        const p=(y*image.w+x)*4
        if (image.px[p+3]!>=247) pixels.push(lab(image.px[p]!,image.px[p+1]!,image.px[p+2]!))
      }
      assert.ok(pixels.length>=65, source + ' cel ' + id + ' ' + region + ' material pixels ' + pixels.length)
      return [0,1,2].map(channel => {
        const sorted=pixels.map(color=>color[channel]!).sort((a,b)=>a-b)
        return (sorted[Math.floor((sorted.length-1)/2)]!+sorted[Math.floor(sorted.length/2)]!)/2
      }) as Color
    }
    byId.set(id,{shoulder:read('shoulder'),chest:read('chest'),
      ...(plate.belt ? {belt:read('belt')} : {}), ...(plate.skirt ? {skirt:read('skirt')} : {})})
  }
  samples.set(source,byId)
  return byId
}

function checkTransition(failures: string[], from: Frame, to: Frame) {
  const before=swatches(from.source).get(from.id)!, after=swatches(to.source).get(to.id)!
  for (const material of regions) {
    const [l0,a0,b0]=before[material], [l1,a1,b1]=after[material]
    const hue=Math.hypot(a1-a0,b1-b0), light=Math.abs(l1-l0)
    if (hue>6 || light>8.5) {
      failures.push(material + ' ' + from.source + ' #' + from.id + ' → ' + to.source + ' #' + to.id +
        ' Δa*b*=' + hue.toFixed(2) + ' ΔL*=' + light.toFixed(2))
    }
  }
}

for (const key of ['ara','aw1-ara']) for (const hd of [false,true]) {
  test(key + ' ' + (hd?'HD':'native') + ' idle armor stays consistent through the flourish and loop boundary', () => {
    const basePath='anim-px/gen-'+key+'.png'
    const plan=idlePlan(basePath)!
    const source=hd?HERO_HD[basePath]!:basePath
    if (hd) {
      const layout=HERO_HD_SHEETS[source]!
      assert.deepEqual(plates[source]!.cell,[...layout.cell,layout.cols])
    }
    const extra=basePath.replace('.png','-x.png')
    assert.deepEqual(plates[extra]!.ids,plan.quirk)
    const failures:string[]=[]
    const baseFrames=plates[source]!.ids.map(id=>({source,id}))
    for(const [i,frame] of baseFrames.entries()) checkTransition(failures,frame,baseFrames[(i+1)%baseFrames.length]!)
    const flourish=plates[extra]!.ids.map(id=>({source:extra,id}))
    for(const [i,frame] of flourish.slice(1).entries()) checkTransition(failures,flourish[i]!,frame)
    for(const id of plan.base) {
      checkTransition(failures,{source,id},flourish[0]!)
      checkTransition(failures,flourish.at(-1)!,{source,id})
    }
    assert.deepEqual(failures,[])
  })
}

test('the explicit legacy Ara duel texture retains one armor palette around its idle loop', () => {
  const source='anim2/gen-ara.png'
  const frames=plates[source]!.ids.map(id=>({source,id}))
  const failures:string[]=[]
  for(const [i,frame] of frames.entries()) checkTransition(failures,frame,frames[(i+1)%frames.length]!)
  assert.deepEqual(failures,[])
})


test('Ara’s sash and lower lamellar panels keep their material through the sword check', () => {
  const standing=swatches('anim-px/gen-ara.png').get(0)!
  const inspecting=swatches('anim-px/gen-ara-x.png')
  for (const [id,pose] of inspecting) for (const part of ['belt','skirt'] as const) {
    const [l0,a0,b0]=standing[part]!, [l1,a1,b1]=pose[part]!
    assert.ok(Math.hypot(a1-a0,b1-b0)<7 && Math.abs(l1-l0)<13,part+' material changed on cel '+id)
  }
})
