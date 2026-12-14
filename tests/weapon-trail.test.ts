/**
 * 무기 궤적 시험. 옛 tests/sword-trail.test.ts(아라 전용 · 가는 선 두 줄)를 대신한다.
 *  - 이어받은 뜻: 머리가 그림의 칼끝과 만난다 · A 는 내려오고 B 는 올라간다 · 뒤집으면 그대로 거울 · 예비·회수에는 없다 ·
 *    움직임 줄이기면 안 그린다 · 낮은 칼이 발바닥 아래로 안 내려간다 · 아라의 손잡이와 칼날은 한 줄
 *  - 바꾼 것: 「안쪽은 비워 둔다(fill 금지)」는 옛 선 두 줄 모양을 못박은 것이라 속이 찬 최소 두께로 갈았다
 *    (형: 「공격 궤적에 따라 스컬·산나비 같은 궤적」). 투명도로 흐려지던 것은 꼬리부터 깎이는 것으로 갈았다.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { drawWeaponTrail, hasWeaponTrail, rasterTrail, strokeAt, sweepSections, TRAIL_STAGES, trailSeconds, trailStage, trailStroke, type TrailRaster } from '../src/duel/weapon-trail.ts'
import { basicTrail, signatureTrail } from '../src/duel/skill-trail.ts'
import { TRAIL_TRACES, type TrailAction, type TrailStroke } from '../src/duel/trail-traces.ts'
import { galleryTrail, type GalleryFrame } from '../src/duel/gallery-trail.ts'
import type { Kit } from '../src/raid/haebi.ts'
import { releaseCel, signatureMoves, whipVolley } from '../src/raid/signature-moves.ts'
import { P } from '../src/tune/params.ts'
import { trailTracesText } from '../tools/bake-weapon-trails.ts'

const REPS = ['ara', 'haebi', 'sori', 'haesol', 'jumong', 'base-g-38-chopal-palmae', 'gaon', 'malgalgi']
const ACTIONS: TrailAction[] = ['basicA', 'basicB', 'skill']
const all = Object.entries(TRAIL_TRACES).flatMap(([sprite, trace]) => ACTIONS.flatMap(action =>
  trace[action].map((stroke, strike) => ({ name: `${sprite} ${action} ${strike}`, sprite, kit: trace.kit as Kit, action, strike, stroke }))))
const area = (r: TrailRaster) => r.ink.reduce((n, ink) => n + (ink ? 1 : 0), 0)
const tipOf = (stroke: TrailStroke) => stroke.poses.at(-1)!.slice(4) as [number, number]
/** 색칠된 곳에 들어가는 가장 큰 네모의 한 변 — 가늘고 긴 선은 아무리 길어도 작다 */
function thickness({ ink, w }: Pick<TrailRaster, 'ink' | 'w'>): number {
  const size = new Int16Array(ink.length)
  let best = 0
  for (let i = 0; i < ink.length; i++) if (ink[i]) {
    size[i] = i % w && i >= w ? 1 + Math.min(size[i - 1]!, size[i - w]!, size[i - w - 1]!) : 1
    best = Math.max(best, size[i]!)
  }
  return best
}
/** 모양마다 키에 견준 최소 두께 */
const THICK: Record<TrailStroke['shape'], number> = { arc: .13, thrust: .13, stab: .08, lash: .06, burst: .09, ring: .06 }

test('대표 여덟 사람은 모두 평타 둘과 비기에 궤적이 있고, 자료는 자세 표에서 다시 구워도 같다', () => {
  for (const sprite of REPS) for (const action of ACTIONS) assert.ok(trailStroke(sprite, action), `${sprite} ${action}`)
  const saved = readFileSync(new URL('../src/duel/trail-traces.ts', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  assert.equal(saved, trailTracesText())
})

test('날붙이와 채찍은 궤적 머리가 잰 무기 끝에서 2px 안에 있고 그 앞으로 새지 않는다', () => {
  for (const { name, kit, stroke } of all) {
    const [x, y] = tipOf(stroke), raster = rasterTrail(kit, stroke, 0)
    if (stroke.shape === 'burst' || stroke.shape === 'ring') continue
    let near = Infinity
    raster.ink.forEach((ink, i) => { if (ink) near = Math.min(near, Math.hypot(raster.x + i % raster.w - x, raster.y + Math.floor(i / raster.w) - y)) })
    assert.ok(near <= 2, `${name}: 칼끝에서 ${near.toFixed(1)}px`)
    if (stroke.shape !== 'arc') continue
    // 나아가는 쪽으로 칼날 선을 넘은 색칠
    const [px, py] = stroke.poses.at(-1)!, ux = (x - px!) / Math.hypot(x - px!, y - py!), uy = (y - py!) / Math.hypot(x - px!, y - py!)
    let over = 0
    raster.ink.forEach((ink, i) => {
      const dx = raster.x + i % raster.w - x, dy = raster.y + Math.floor(i / raster.w) - y
      if (ink && Math.abs(dx * ux + dy * uy) < stroke.body * .2) over = Math.max(over, (ux * dy - uy * dx) * stroke.sense)
    })
    assert.ok(over <= 2, `${name}: 칼날보다 ${over.toFixed(1)}px 앞섰다`)
  }
})

test('베고 찌른 궤적은 한 덩이이고, 다음 칸에서도 칼끝에 붙어 있거나 걷힌다 (형 12-14)', () => {
  for (const { name, kit, stroke } of all) {
    if (!['arc', 'thrust', 'stab'].includes(stroke.shape)) { assert.equal(strokeAt(stroke, -99), stroke, name + ': 놓은 자리에 남는다'); continue }
    assert.equal(strokeAt(stroke, -99), null, name + ': 무기가 떠난 칸에는 없다')
    const next = stroke.after && strokeAt(stroke, stroke.after.cel)
    for (const path of [stroke, ...(next ? [next] : [])]) {
      const raster = rasterTrail(kit, path, 0), [x, y] = tipOf(path)
      let near = Infinity
      raster.ink.forEach((ink, i) => { if (ink) near = Math.min(near, Math.hypot(raster.x + i % raster.w - x, raster.y + Math.floor(i / raster.w) - y)) })
      assert.ok(near <= 2, `${name}: 칼끝에서 ${near.toFixed(1)}px`)
      // 무기 하나에 줄 하나: 심(가장 밝은 줄)을 가로질러 세면 늘 한 덩이다
      const seen = new Uint8Array(raster.ink.length), sizes: number[] = []
      raster.ink.forEach((ink, start) => {
        if (ink !== 1 || seen[start]) return
        const stack = [start]; let size = 0; seen[start] = 1
        while (stack.length) {
          const i = stack.pop()!; size++
          for (const j of [i - 1, i + 1, i - raster.w, i + raster.w, i - raster.w - 1, i - raster.w + 1, i + raster.w - 1, i + raster.w + 1]) if (raster.ink[j] === 1 && !seen[j]) { seen[j] = 1; stack.push(j) }
        }
        sizes.push(size)
      })
      const whole = sizes.reduce((a, b) => a + b, 0)
      assert.ok(Math.max(...sizes) >= whole * .8, `${name}: 밝은 줄이 ${sizes.length}덩이`)
    }
  }
})

test('아라·해비의 머리는 자세 표의 칼끝 그대로다', () => {
  const poses = JSON.parse(readFileSync(new URL('../tools/sprite-kit/weapon-basic-poses.json', import.meta.url), 'utf8'))
  for (const sprite of ['ara', 'haebi']) for (const action of ['basicA', 'basicB'] as const) {
    const stroke = trailStroke(sprite, action)!, tip = tipOf(stroke)
    assert.ok(poses[sprite][stroke.cel].w.some(([x, y]: [number, number]) => Math.hypot(x - tip[0], y - tip[1]) <= 2), `${sprite} ${action}`)
  }
})

test('궤적은 속이 차 있다 — 옛 가는 선 두 줄은 이 자에서 떨어진다', () => {
  for (const { name, kit, stroke } of all) {
    const share = thickness(rasterTrail(kit, stroke, 0)) / stroke.body
    // 단검은 칼이 짧아 베기도 가늘다
    assert.ok(share >= (kit === 'dagger' && stroke.shape === 'arc' ? .06 : THICK[stroke.shape]), `${name}: 두께가 키의 ${share.toFixed(3)}`)
  }
  // 옛 모양: 가장 굵은 곳이 2.8px 인 줄과 안쪽 1.6px 줄
  for (const action of ['basicA', 'basicB'] as const) {
    const stroke = trailStroke('ara', action)!, { x, y, w, h } = rasterTrail('sword', stroke, 0), ink = new Uint8Array(w * h)
    for (const { tip, pivot } of sweepSections(stroke, P.duel.trail.arc.sword, 400)) for (const [back, half] of [[0, 1.4], [.13, .8]] as const) {
      const cx = tip[0] + (pivot[0] - tip[0]) * back, cy = tip[1] + (pivot[1] - tip[1]) * back
      for (let i = 0; i < ink.length; i++) if (Math.hypot(x + i % w - cx, y + Math.floor(i / w) - cy) <= half) ink[i] = 1
    }
    assert.ok(thickness({ ink, w }) / stroke.body < THICK.arc, '자가 가는 선을 통과시킨다')
  }
})

test('타격 칸에 한 번에 다 뜨고, 칸마다 깎이다가 2~4칸 뒤 완전히 사라진다', () => {
  assert.ok(TRAIL_STAGES >= 2 && TRAIL_STAGES <= 4)
  for (const { name, kit, stroke } of all) {
    const areas = Array.from({ length: TRAIL_STAGES }, (_, stage) => area(rasterTrail(kit, stroke, stage)))
    assert.ok(areas[0]! > 0 && areas.at(-1)! > 0, name)
    if (stroke.shape === 'ring') continue // 고리는 넓어지며 얇아진다
    for (let i = 1; i < areas.length; i++) assert.ok(areas[i]! < areas[i - 1]!, `${name}: ${areas}`)
    assert.ok(areas.at(-1)! < areas[0]! * .45, `${name}: ${areas}`)
  }
  for (const kit of Object.keys(P.duel.trail.stageMs) as Kit[]) {
    assert.equal(trailStage(kit, -.01), null, '타격 전')
    assert.equal(trailStage(kit, 0), 0)
    assert.equal(trailStage(kit, trailSeconds(kit) - .001), TRAIL_STAGES - 1)
    assert.equal(trailStage(kit, trailSeconds(kit)), null, '마지막 칸 뒤')
    assert.ok(trailSeconds(kit) <= .26, `${kit} ${trailSeconds(kit)}`)
  }
})

test('칼 궤적의 꼬리가 머리보다 먼저 사라진다', () => {
  for (const { name, kit, stroke } of all.filter(one => one.stroke.shape === 'arc')) {
    const raster = rasterTrail(kit, stroke, TRAIL_STAGES - 1), sections = sweepSections(stroke, P.duel.trail.arc[kit as 'sword'])
    const paintedNear = ([x, y]: readonly [number, number]) => raster.ink.some((ink, i) => ink > 0 && Math.hypot(raster.x + i % raster.w - x, raster.y + Math.floor(i / raster.w) - y) <= 2)
    assert.ok(paintedNear(sections.at(-1)!.tip), name + ' 머리')
    assert.ok(!paintedNear(sections[Math.floor(sections.length * .4)]!.tip), name + ' 꼬리')
  }
})

test('같은 입력이면 같은 그림이다', () => {
  for (const { name, kit, stroke } of all) for (let stage = 0; stage < TRAIL_STAGES; stage++) {
    assert.deepEqual(rasterTrail(kit, stroke, stage), rasterTrail(kit, structuredClone(stroke), stage), name)
  }
})

test('내려치기는 머리 위에서 내려오고 올려베기는 아래에서 올라온다', () => {
  for (const { name, kit, action, stroke } of all) {
    if (stroke.shape !== 'arc' || action === 'skill') continue
    const sections = sweepSections(stroke, P.duel.trail.arc[kit as 'sword']), head = sections.at(-1)!.tip
    const start = sections[Math.floor(sections.length * .45)]!.tip
    if (action === 'basicA') assert.ok(head[1] > start[1] + stroke.body * .1, name + ' 는 내려와야 한다')
    else assert.ok(head[1] < start[1] - stroke.body * .1, name + ' 는 올라와야 한다')
  }
})

test('창 평타는 초승달이 아니라 찌르기 쐐기다', () => {
  const spears = all.filter(one => one.kit === 'spear' && one.action !== 'skill')
  assert.ok(spears.length >= 2)
  for (const { name, stroke } of spears) {
    assert.equal(stroke.shape, 'thrust', name)
    // 무기가 겨눈 길보다 훨씬 좁다
    const { ink, x, y, w } = rasterTrail('spear', stroke, 0), [, , rx, ry, tx, ty] = stroke.poses.at(-1)! as number[]
    const d = Math.hypot(tx! - rx!, ty! - ry!), ux = (tx! - rx!) / d, uy = (ty! - ry!) / d
    let long = 0, wide = 0
    ink.forEach((c, i) => {
      if (!c) return
      const dx = x + i % w - tx!, dy = y + Math.floor(i / w) - ty!
      long = Math.max(long, -(dx * ux + dy * uy)); wide = Math.max(wide, Math.abs(dx * uy - dy * ux) * 2)
    })
    assert.ok(long > wide * 1.8, `${name}: 길이 ${long.toFixed(0)} 너비 ${wide.toFixed(0)}`)
  }
})

test('낮은 궤적이 발바닥 아래로 내려가지 않는다', () => {
  for (const { name, kit, stroke } of all.filter(one => one.stroke.shape === 'arc')) {
    for (const { tip } of sweepSections(stroke, P.duel.trail.arc[kit as 'sword'])) assert.ok(tip[1] <= Math.max(stroke.foot, tipOf(stroke)[1]) + .01, `${name}: ${tip[1]} > ${stroke.foot}`)
  }
})

test('장수 앞에 오는 겹은 얼굴과 몸통에서 떨어져 있다', () => {
  for (const { name, kit, stroke } of all) for (let stage = 0; stage < TRAIL_STAGES; stage++) {
    const { front, x, y, w } = rasterTrail(kit, stroke, stage), [px, py] = stroke.poses.at(-1)!
    if (kit === 'dagger') assert.ok(!front.includes(1), name + ': 단검은 몸이 앞질러 나간다')
    front.forEach((on, i) => {
      if (on) assert.ok(Math.hypot(x + i % w - px!, y + Math.floor(i / w) - py!) > stroke.body * .35, name)
    })
  }
})

test('네모를 키우거나 뒤집어도 장수 그림과 같은 격자에 얹고, 움직임 줄이기면 그리지 않는다', () => {
  const calls: { image: { width: number; height: number }; box: number[]; smooth: boolean }[] = []
  let flips = 0, depth = 0
  const plate = () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) })
  const before = globalThis.document
  Object.assign(globalThis, { document: { createElement: plate } })
  try {
    const ctx = {
      imageSmoothingEnabled: true, globalAlpha: 1,
      save: () => { depth++ }, restore: () => { depth-- }, translate() {}, scale: (x: number) => { if (x < 0) flips++ },
      drawImage(image: never, ...box: number[]) { calls.push({ image, box, smooth: this.imageSmoothingEnabled }) },
    }
    const real = ctx as unknown as CanvasRenderingContext2D, cue = { sprite: 'ara', action: 'basicA', age: 0 } as const
    const [w, h] = trailStroke('ara', 'basicA')!.size, rect = [10, 20, w! * 2, h! * 2] as const
    assert.equal(drawWeaponTrail(real, 'back', cue, { rect }, true), false)
    assert.equal(drawWeaponTrail(real, 'back', { ...cue, age: 9 }, { rect }), false)
    assert.equal(drawWeaponTrail(real, 'back', { ...cue, sprite: 'nobody' }, { rect }), false)
    assert.equal(drawWeaponTrail(real, 'back', { ...cue, age: -.1 }, { rect }), false, '감아 드는 동안엔 굽기만 한다')
    assert.equal(calls.length, 0)
    for (const layer of ['back', 'front'] as const) assert.equal(drawWeaponTrail(real, layer, cue, { rect }), true)
    assert.equal(drawWeaponTrail(real, 'back', cue, { rect, flip: true }), true)
    for (const { image, box, smooth } of calls) {
      assert.equal(smooth, false, '보간 금지')
      assert.deepEqual([box[2], box[3]], [image.width * 2, image.height * 2])
      assert.equal((box[0]! - 10) % 2, 0)
      assert.equal((box[1]! - 20) % 2, 0)
    }
    assert.equal(flips, 1)
    assert.equal(depth, 0)
    assert.equal(ctx.imageSmoothingEnabled, true)
  } finally { Object.assign(globalThis, { document: before }) }
})

test('평타는 타격 순간부터만 뜨고, 빨라진 손이면 회수가 끝나기 전에 사라진다', () => {
  assert.equal(basicTrail('ara', 'axe', 0, 0, 1), undefined, '다른 무기를 든 판은 빌리지 않는다')
  const slow = basicTrail('ara', 'sword', 1, 0, 1)!, quick = basicTrail('ara', 'sword', 1, 0, .1)!
  assert.equal(slow.action, 'basicB')
  assert.equal(slow.haste, 1)
  assert.equal(trailStage('sword', .1, quick.haste), null)
  assert.ok(hasWeaponTrail('ara', 'sword'))
})

test('비기는 놓는 칸에 뜨고, 채찍은 맞는 때마다 다시 뜬다', () => {
  for (const kit of ['sword', 'bow', 'magic'] as const) {
    const contact = signatureMoves[kit].frames[releaseCel]!
    assert.ok(signatureTrail(kit, contact - .02).age < -1e-6)
    assert.ok(Math.abs(signatureTrail(kit, contact).age) < 1e-6)
  }
  whipVolley.forEach(({ time }, strike) => {
    const cue = signatureTrail('whip', time)
    assert.equal(cue.strike, strike)
    assert.ok(trailStroke(cue.sprite, 'skill', strike), `채찍 ${strike}`)
    assert.equal(trailStage('whip', cue.age), 0)
  })
})

test('감상실의 모든 장수 × 모든 동작 × 모든 칸에서 예외가 없고, 휘두르지 않는 동작은 아무것도 안 그린다', () => {
  type Motions = { hz: number; actors: { sprite: string; actions: Record<string, GalleryFrame[]> }[] }
  const read = (path: string) => JSON.parse(readFileSync(new URL('../public/realm/' + path, import.meta.url), 'utf8')) as Motions
  const main = read('omake/motions.json') as Motions & { additionalActors: Motions['actors'] }
  const extra = read('omake/new-cast/motions.json') as unknown as Motions['actors']
  const people = new Map([...main.actors, ...main.additionalActors, ...extra].map(one => [one.sprite, one]))
  assert.ok(people.size >= 25, `${people.size}명`)
  const swung = new Set<string>()
  for (const { sprite, actions } of people.values()) for (const action of ['idle', 'walk', 'guard', 'hit', 'fall', ...Object.keys(actions)]) {
    trailStroke(sprite, action)
    const frames = actions[action] ?? []
    frames.forEach((frame, index) => {
      for (const part of [0, .5, .99]) {
        const trail = galleryTrail(sprite, action, frames, index, frame.ticks / main.hz * part, main.hz)
        if (!trail) continue
        assert.ok(ACTIONS.includes(action as TrailAction), `${sprite} ${action} ${index}`)
        assert.ok(trail.cue.age >= 0 && trail.rect.every(Number.isFinite), `${sprite} ${action} ${index}`)
        swung.add(`${sprite} ${action}`)
      }
    })
  }
  for (const { sprite, action } of all) assert.ok(swung.has(`${sprite} ${action}`), `${sprite} ${action}: 감상실에서 안 뜬다`)
  for (const odd of ['fall', 'kit', 'toString', '']) assert.equal(trailStroke('ara', odd), undefined)
  assert.equal(galleryTrail('없는 사람', 'basicA', people.get('ara')!.actions.basicA!, 0, 0, main.hz), null)
})

test('아라의 올려베기 내내 손잡이와 칼날은 한 줄이다', () => {
  const poses = JSON.parse(readFileSync(new URL('../tools/sprite-kit/weapon-basic-poses.json', import.meta.url), 'utf8'))
  for (const id of [8, 9, 10, 11, 12, 13, 14, 15]) {
    const [grip, guard, tip] = poses.ara[id].w as [number, number][]
    const hiltX = guard![0] - grip![0], hiltY = guard![1] - grip![1]
    const bladeX = tip![0] - guard![0], bladeY = tip![1] - guard![1]
    const alignment = (hiltX * bladeX + hiltY * bladeY) / (Math.hypot(hiltX, hiltY) * Math.hypot(bladeX, bladeY))
    assert.ok(alignment > .95, `frame ${id}: grip bends away from the blade (${alignment})`)
  }
})
