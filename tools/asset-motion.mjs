import { createHash } from 'node:crypto'
import { edgeTouch, sharpOf } from './sprite-clean.mjs'

export const MOTION_GROUPS = [
  { name:'서기', frames:[0,1,2,3], limit:0.34 },
  { name:'걷기', frames:[4,5,6,7,8,9,10,11], limit:0.34 },
  { name:'공격', frames:[12,13,14,15,16,17], limit:0.38 },
  { name:'피격', frames:[18], limit:0.43 },
  { name:'쓰러짐', frames:[19], limit:0.46 },
]

function visibleSignature(s, cell) {
  const bytes = Buffer.alloc(s.cw * s.ch * 4)
  for (let y = 0; y < s.ch; y++) {
    const start = (y * s.img.w + cell * s.cw) * 4
    for (let x = 0; x < s.cw * 4; x += 4) {
      const from = start + x, to = y * s.cw * 4 + x
      const a = s.img.px[from + 3]
      if (a <= 40) continue
      bytes[to] = s.img.px[from]
      bytes[to + 1] = s.img.px[from + 1]
      bytes[to + 2] = s.img.px[from + 2]
      bytes[to + 3] = a
    }
  }
  return createHash('sha1').update(bytes).digest('hex')
}

/** Gives frame numbers of measurable departures from the approved standing frames. */
export function motionFindings(s, distances, { strictWalk = false } = {}) {
  const findings = []
  const add = (code, phase, frames) => { if (frames.length) findings.push({ code, phase, frames }) }
  const fingerprints = new Map()
  const standingSharp = sharpOf(s.img, 0, s.cw)
  for (const { name, frames, limit } of MOTION_GROUPS) {
    const distant = frames.filter(frame => distances[frame] > limit)
    add('palette', name, distant)
    add('edge', name, frames.filter(frame => edgeTouch(s.img, frame * s.cw, s.cw, undefined, 0, undefined).some(edge => edge.px >= 3)))
    if (name === '걷기' || name === '공격') {
      for (const frame of frames) fingerprints.set(frame, visibleSignature(s, frame))
      const cycle = frames.map(frame => fingerprints.get(frame))
      const half = cycle.length / 2
      const repeatedStride = strictWalk && name === '걷기' && cycle.slice(0, half).every((pose, i) => pose === cycle[i + half])
      if (new Set(cycle).size <= 2 || repeatedStride) add('repeat', name, frames)
    }
    if (standingSharp > 0 && name !== '서기') {
      add('texture', name, frames.filter(frame => {
        const sharp = sharpOf(s.img, frame * s.cw, s.cw)
        return sharp > 0 && (sharp > standingSharp * 2.4 || sharp < standingSharp * 0.38)
      }))
    }
  }
  return findings
}
