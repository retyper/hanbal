/**
 * 무기 궤적을 감상실과 같은 자리 계산으로 실제 그림 칸에 얹어 본다 (형 12-14 「이펙트랑 무기사이 조금 비어있음」).
 *   node --experimental-strip-types --no-warnings tools/trail-sheet.ts 장수... > 칸.json  →  py -3 -X utf8 tools/trail-sheet.py 칸.json 나갈.png
 */
import { readFileSync } from 'node:fs'
import { galleryTrail, type GalleryFrame } from '../src/duel/gallery-trail.ts'
import { rasterTrail, strokeAt, trailStage, trailStroke, type TrailAction } from '../src/duel/weapon-trail.ts'
import { TRAIL_TRACES } from '../src/duel/trail-traces.ts'
import { P } from '../src/tune/params.ts'
import type { Kit } from '../src/raid/haebi.ts'

type Frame = GalleryFrame & { id: number; source: string; crop: readonly number[]; flip?: boolean }
type Actor = { sprite: string; actions: Record<TrailAction, Frame[]> }
const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const rep = read('../public/realm/omake/motions.json'), cast = read('../public/realm/omake/new-cast/motions.json') as Actor[]
const actors: Actor[] = [...rep.actors, ...rep.additionalActors, ...cast], wanted = process.argv.slice(2)
const out: object[] = []
for (const sprite of wanted) {
  const actor = actors.find(a => a.sprite === sprite)!, kit = TRAIL_TRACES[sprite]!.kit as Kit
  for (const action of ['basicA', 'basicB', 'skill'] as const) actor.actions[action].forEach((frame, index, frames) => {
    const trail = galleryTrail(sprite, action, frames, index, 0, rep.hz)
    const stroke = trail && trailStroke(sprite, action, trail.cue.strike), stage = trail && trailStage(kit, trail.cue.age, trail.cue.haste)
    if (!stroke || stage === null || stage === undefined) return
    const drawn = strokeAt(stroke, trail!.cue.cel)
    if (!drawn) return
    const { x, y, w, h, ink, front } = rasterTrail(kit, drawn, stage)
    const at = frame.positions?.[0] ?? frame.rect
    out.push({ sprite, action, id: frame.id, index, hit: !!frame.contact, stage, source: frame.source, crop: frame.crop, flip: !!frame.flip,
      at: [at[0], at[1], frame.rect[2], frame.rect[3]], rect: trail!.rect, size: stroke.size, colors: P.duel.trail.color[kit], trail: { x, y, w, h, ink: Buffer.from(ink).toString('base64'), front: Buffer.from(front).toString('base64') } })
  })
}
process.stdout.write(JSON.stringify(out))
