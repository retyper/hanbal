import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeOmakeMotions } from '../tools/bake-omake-motions.ts'
import { representativeGrab } from '../src/duel/representative-motion.ts'
import { HAEBI_KO } from '../src/tune/params.ts'
import { createArena, stepArena } from '../src/duel/arena.ts'
import { arenaAttackFrame, arenaWalkCycleTicks, arenaWalkFrame, pxAtlas } from '../src/duel/fighter-motion.ts'
import { SPRITE_PX } from '../src/realm/data/spritePx.ts'
import { representativeReactionPlate } from '../src/raid/representative-reaction.ts'
import { SKILL_BEATS } from '../src/raid/skill-motion.ts'

const { decodePng } = await import(new URL('../tools/png.mjs', import.meta.url).href) as {
  decodePng(path: URL): { w: number; h: number; px: Uint8Array }
}
const realm = new URL('../public/realm/', import.meta.url)
const dimensions = new Map<string, readonly [number, number]>()
function imageSize(relative: string): readonly [number, number] {
  const known = dimensions.get(relative)
  if (known) return known
  const raw = readFileSync(new URL(relative, realm))
  let size: readonly [number, number]
  if (relative.endsWith('.png')) {
    assert.equal(raw.toString('ascii', 12, 16), 'IHDR', relative)
    size = [raw.readUInt32BE(16), raw.readUInt32BE(20)]
  } else {
    assert.equal(raw.toString('ascii', 8, 12), 'WEBP', relative)
    const format = raw.toString('ascii', 12, 16)
    if (format === 'VP8X') size = [raw.readUIntLE(24, 3) + 1, raw.readUIntLE(27, 3) + 1]
    else {
      assert.equal(format, 'VP8L', relative)
      const packed = raw.readUInt32LE(21)
      size = [(packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1]
    }
  }
  dimensions.set(relative, size)
  return size
}

const motions = makeOmakeMotions()
test('오마케 정본 재생 파일이 현재 게임과 같은 제작기로 다시 만들어진다', () => {
  assert.equal(readFileSync(new URL('omake/motions.json', realm), 'utf8'), JSON.stringify(motions) + '\n')
})

test('대표 여덟 명의 모든 동작은 실제 아틀라스 안의 양수 지속 칸으로 진행한다', () => {
  assert.equal(motions.actors.length, 8)
  for (const {sprite, actions} of motions.actors) {
    assert.deepEqual(Object.keys(actions), ['idle', 'walk', 'basicA', 'basicB', 'guard', 'hit', 'skill', 'fall'])
    for (const [action, frames] of Object.entries(actions)) {
      assert.ok(frames.length > 0, `${sprite} ${action}`)
      for (const frame of frames) {
        const label = `${sprite} ${action} ${frame.id}`
        assert.match(frame.source, /^(anim-px|duel|raid)\//, label)
        assert.ok(Number.isInteger(frame.ticks) && frame.ticks > 0, label)
        const [width, height] = imageSize(frame.source)
        const [x, y, w, h] = frame.crop
        assert.ok(frame.crop.every(Number.isInteger), label)
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height, label)
        assert.ok(frame.rect.every(Number.isFinite) && frame.rect[2] > 0 && frame.rect[3] > 0, label)
      }
    }
  }
})

test('접촉 표식과 아라의 회수 원본, 쓰러짐 여덟 칸과 마지막 누움이 실제 순서를 따른다', () => {
  for (const {sprite, actions} of motions.actors) {
    for (const [row, swing] of [actions.basicA, actions.basicB].entries()) {
      const contact = swing.filter(frame => frame.contact)
      assert.deepEqual(contact.map(frame => [frame.id, frame.ticks]), [[row * 8 + 4, 1]], sprite)
      if (sprite === 'ara') {
        assert.equal(swing.at(-1)?.source, 'anim-px/gen-ara.png')
        assert.equal(swing.at(-1)?.id, 0)
      }
    }
    const hitTicks = actions.skill.reduce<number[]>((at, frame, i, frames) => {
      if (frame.contact) at.push(frames.slice(0, i).reduce((sum, item) => sum + item.ticks, 0))
      return at
    }, [])
    assert.deepEqual(hitTicks, representativeGrab(sprite)!.beats.map(beat => Math.ceil(beat * motions.hz - 1e-9)), sprite)
    const fall = actions.fall
    assert.equal(fall.at(-1)?.ticks, Math.round(HAEBI_KO.hold * motions.hz), sprite)
    const slinger = sprite === 'base-g-38-chopal-palmae'
    assert.deepEqual(fall.map(frame => frame.id), [100,101,102,103,104,105,106,107], sprite)
    assert.ok(fall.every(frame => frame.source === 'raid/reaction-' + sprite + '.png'), sprite)
    assert.equal(new Set(fall.map(frame => frame.crop.join(','))).size, 8, sprite)
    if (slinger) assert.deepEqual(actions.hit.map(frame => frame.id), [108,109,110])
  }
  assert.ok(motions.actors.find(a => a.sprite === 'sori')?.actions.skill.some(frame => frame.flip))
})
const jointNames = [
  'head', 'neck', 'hip', 'nearShoulder', 'nearElbow', 'nearHand', 'farShoulder',
  'farElbow', 'farHand', 'nearKnee', 'nearFoot', 'farKnee', 'farFoot',
] as const
type PosePoint = readonly [number, number]
type ReactionPose = { j: PosePoint[]; w: PosePoint[]; occluded?: string[] }

test('오마케 피격과 쓰러짐의 관절 표식은 실제 재생하는 모든 원본 셀에 있다', () => {
  const url = new URL('../tools/sprite-kit/weapon-reaction-poses.json', import.meta.url)
  const poses = JSON.parse(readFileSync(url, 'utf8')) as Record<string, Record<'hit' | 'fall', Record<string, ReactionPose>>>
  assert.deepEqual(Object.keys(poses).sort(), [...motions.actors, ...motions.additionalActors.filter(a => a.sprite.endsWith('soseono'))].map(a => a.sprite).sort())
  for (const { sprite, actions } of motions.actors) for (const action of ['hit', 'fall'] as const) {
    const table = poses[sprite]?.[action]
    assert.ok(table, `${sprite} ${action}`)
    assert.equal(Object.keys(table).length, actions[action].length)
    for (const frame of actions[action]) {
      const pose: ReactionPose | undefined = table[`${frame.source}:${frame.id}`] ?? table[frame.id]
      const label = `${sprite} ${action} ${frame.id}`
      assert.ok(pose, label)
      assert.equal(pose.j.length, jointNames.length, label)
      const [,,width,height] = frame.crop
      for (const [x, y] of [...pose.j, ...pose.w]) {
        assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < width && y < height, label)
      }
      for (const name of pose.occluded ?? []) {
        const legacy = name.replace(/^right/, 'near').replace(/^left/, 'far')
        assert.ok(jointNames.some(key => key === legacy), label)
      }
    }
  }
  const slinger = poses['base-g-38-chopal-palmae']!
  assert.equal(new Set(Object.values(slinger.hit).map(pose => JSON.stringify(pose.j))).size, 3)
})

test('소서노의 일반·각성 감상은 자기 겨루기 원화와 재생 시간을 유지한다', () => {
  const added = motions.additionalActors.filter(a => a.sprite.endsWith('soseono'))
  assert.ok(added, '소서노 두 형태가 기존 감상실에 누락됐다')
  assert.deepEqual(added.map(a => a.sprite), ['soseono', 'aw1-soseono'])
  for (const {sprite, actions} of added) {
    const atlas = pxAtlas(sprite)
    const meta = SPRITE_PX['gen-' + sprite]!
    const [w, h] = meta.cell
    const arena = createArena({seed: 1, muMe: 5, muFoe: 1, tier: 0, weapons: {me: 'spear', foe: 'sword'}})
    stepArena(arena, {x: 0, y: 0, attack: true, guard: false})
    const contact = arena.me.hitAt - arena.me.since
    const ready = arena.me.readyAt - arena.me.since
    const ids = (frames: readonly {id: number; ticks: number}[]) => frames.flatMap(f => Array<number>(f.ticks).fill(f.id))
    assert.deepEqual(ids(actions.walk), Array.from({length: arenaWalkCycleTicks(atlas)}, (_, t) => arenaWalkFrame(atlas, t)), sprite)
    assert.deepEqual(ids(actions.basicA), Array.from({length: ready}, (_, t) => arenaAttackFrame(atlas, t, 0, contact, ready)), sprite)
    assert.equal(actions.basicA.filter(f => f.contact).length, 1, sprite)
    assert.equal(actions.basicA.filter(f => f.contact)[0]?.ticks, 1, sprite)
    assert.deepEqual(actions.basicB, [], sprite)
    const skill = actions.skill
    assert.deepEqual(skill.map(f => f.id),Array.from({length:12},(_,i)=>i),sprite)
    assert.equal(skill.reduce((ticks,f)=>ticks+f.ticks,0),Math.ceil((SKILL_BEATS.spear.contact+SKILL_BEATS.spear.settle)*motions.hz),sprite)
    assert.equal(skill.slice(0,8).reduce((ticks,f)=>ticks+f.ticks,0),Math.ceil(SKILL_BEATS.spear.contact*motions.hz),sprite)
    assert.deepEqual(skill.filter(f=>f.contact).map(f=>f.id),[8],sprite)
    for (const f of skill) {
      assert.equal(f.source,'raid/ult-'+sprite+'.webp',sprite)
      assert.deepEqual(f.crop,[f.id%4*344,Math.floor(f.id/4)*296,344,296],sprite)
    }
    assert.equal(skill[11]?.positions?.length,skill[11]?.ticks,sprite)
    assert.deepEqual(skill[11]?.positions?.at(-1),skill[0]?.rect.slice(0,2),sprite)
    for (const f of [...actions.idle, ...actions.walk, ...actions.basicA]) {
      assert.equal(f.source, 'anim-px/gen-' + sprite + '.png', sprite)
      assert.deepEqual(f.crop, [f.id * w, 0, w, h], sprite)
      assert.deepEqual(f.rect, [-w / 2, -meta.feet, w, h], sprite)
    }
    assert.deepEqual(actions.fall.map(f => f.id), [100,101,102,103,104,105,106,107], sprite)
    assert.deepEqual(actions.guard.map(f => f.id), [111], sprite)
    assert.deepEqual(actions.hit.map(f => f.id), [108,109,110], sprite)
    assert.deepEqual(pxAtlas(sprite, true, false).guard, [13], sprite + ' images not loaded')
    for (const f of [...actions.fall, ...actions.guard, ...actions.hit]) {
      const real = representativeReactionPlate(sprite, f.id)
      assert.deepEqual([f.source, f.crop, f.rect], [real?.source, real?.crop, real?.rect], sprite)
      const [width, height] = imageSize(f.source)
      assert.ok(f.crop[0] + f.crop[2] <= width && f.crop[1] + f.crop[3] <= height, sprite)
    }
  }
  const rigs = JSON.parse(readFileSync(new URL('omake/rigs.json', realm), 'utf8'))
  for (const {sprite} of added) {
    assert.equal(Object.keys(rigs.actors[sprite].guard).length, 1, sprite)
    assert.equal(Object.keys(rigs.actors[sprite].hit).length, 3, sprite)
    assert.equal(new Set(Object.values(rigs.actors[sprite].hit).map(pose => JSON.stringify(pose))).size, 3, sprite)
    assert.equal(rigs.actorBounds[sprite]?.length, 4, sprite)
  }
})

test('새 장수들은 기술의 서로 다른 원화와 대표 타격 간격을 갖는다', () => {
  const targets = [
    { sprite: 'hwalmi', contacts: [62], ticks: 119 },
    { sprite: 'irang', contacts: [39, 46, 53, 60, 68], ticks: 134 },
    { sprite: 'hojin', contacts: [59], ticks: 122 },
    { sprite: 'onjo', contacts: [51], ticks: 110 },
    { sprite: 'gureum', contacts: [42], ticks: 83 },
    { sprite: 'halla', contacts: [65], ticks: 134 },
    { sprite: 'bira', contacts: [51, 54, 59, 63, 68, 73], ticks: 108 },
    { sprite: 'oi', contacts: [42], ticks: 83, cels: 20 },
    { sprite: 'goeun', contacts: [65], ticks: 134 },
    { sprite: 'danbi', contacts: [62], ticks: 119 },
    { sprite: 'areum', contacts: [59], ticks: 122 },
    { sprite: 'mari', contacts: [42], ticks: 83 },
    { sprite: 'byeol', contacts: [51], ticks: 110 },
    { sprite: 'noeul', contacts: [62], ticks: 119 },
    { sprite: 'daeso', contacts: [51], ticks: 110 },
  ]
  for (const target of targets) {
    const actor = motions.additionalActors.find(candidate => candidate.sprite === target.sprite)
    assert.ok(actor, target.sprite)
    const { actions } = actor
    assert.deepEqual(Object.keys(actions), ['idle', 'walk', 'basicA', 'basicB', 'guard', 'hit', 'skill', 'fall'])
    assert.equal(actions.idle.length, 4)
    assert.equal(actions.walk.length, 8)
    assert.equal(actions.fall.length, 8)
    assert.equal(actions.skill.length, 'cels' in target ? target.cels : 16)
    let elapsed = 0
    const contacts: number[] = []
    for (const frame of actions.skill) {
      if (frame.contact) contacts.push(elapsed)
      elapsed += frame.ticks
    }
    assert.deepEqual(contacts, target.contacts)
    assert.equal(elapsed, target.ticks)
    for (const [action, frames] of Object.entries(actions)) {
      assert.ok(frames.length > 0, target.sprite + ' ' + action)
      assert.equal(new Set(frames.map(frame => frame.source + ':' + frame.crop.join(','))).size, frames.length)
      for (const frame of frames) {
        const [width, height] = imageSize(frame.source)
        const [x, y, w, h] = frame.crop
        assert.ok(frame.source.startsWith('omake/new-cast/'), frame.source)
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height)
        assert.ok(Number.isInteger(frame.ticks) && frame.ticks > 0)
      }
    }
  }
})

test('온조의 기술은 타격 전에 튀어나가고 타격 뒤 제동해 멈춘다', () => {
  const onjo = motions.additionalActors.find(actor => actor.sprite === 'onjo')
  assert.ok(onjo)
  const frames = onjo.actions.skill
  const xs = frames.map(frame => frame.rect[0])
  const hit = frames.findIndex(frame => frame.contact)
  assert.ok(Math.min(...xs.slice(0, hit)) < xs[0]!, '힘을 모으며 뒤로 중심을 옮긴다')
  assert.ok(xs[hit]! - xs[hit - 1]! >= 15, '타격 직전에 전진한다')
  const braking = xs.slice(hit).slice(1).map((x, i) => x - xs[hit + i]!)
  assert.ok(braking[0]! > 0)
  assert.ok(braking.every((step, i) => step >= 0 && (i === 0 || step <= braking[i - 1]!)))
  assert.deepEqual(braking.slice(-2), [0, 0])
  for (const frame of frames) {
    assert.equal(frame.positions?.length, frame.ticks)
    assert.deepEqual(frame.positions?.[0], frame.rect.slice(0, 2))
  }
})

test('온조 평타 B 4컷의 뒤쪽 망토에 분리된 손과 금색 소매가 없다', () => {
  const frame = motions.additionalActors.find(actor => actor.sprite === 'onjo')?.actions.basicB[3]
  assert.ok(frame)
  const image = decodePng(new URL(frame.source, realm))
  const [left, top] = frame.crop

  // This region lies behind the shoulder in the recovery pose; only navy cloth and alpha belong here.
  let warmPixels = 0
  for (let y = 86; y <= 108; y++) {
    for (let x = 61; x <= 99; x++) {
      const p = ((top + y) * image.w + left + x) * 4
      const [red, green, blue, alpha] = image.px.subarray(p, p + 4)
      if (alpha! > 128 && red! > 98 && red! - green! >= 17 && green! - blue! >= 8) warmPixels++
    }
  }
  assert.equal(warmPixels, 0, 'visible fist or sleeve in the cape region')
})

function opaqueIn(frame: (typeof motions.additionalActors)[number]['actions']['walk'][number],
                  bounds: readonly [number, number, number, number]): number {
  const sprite = decodePng(new URL(frame.source, realm))
  const [left, top] = frame.crop
  const [x0, y0, x1, y1] = bounds
  let count = 0
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (sprite.px[((top + y) * sprite.w + left + x) * 4 + 3]! > 160) count++
    }
  }
  return count
}

test('한라 기술 9~11컷에는 몸 오른쪽 위에 방울 지팡이 끝이 보인다', () => {
  const actor = motions.additionalActors.find(entry => entry.sprite === 'halla')
  assert.ok(actor)
  for (const [index, frame] of actor.actions.skill.entries()) {
    if (index < 8 || index > 10) continue
    assert.ok(opaqueIn(frame, [192, 43, 246, 100]) >= 12, 'staff tip in cel ' + (index + 1))
  }
})

test('비라 걷기 4컷에서는 앞으로 넘어가는 부츠가 바닥에 붙지 않는다', () => {
  const actor = motions.additionalActors.find(entry => entry.sprite === 'bira')
  assert.ok(actor)
  const first = actor.actions.walk[0]!
  const passing = actor.actions.walk[3]!
  assert.ok(opaqueIn(first, [145, 197, 181, 208]) >= 12, 'front contact in cel 1')
  assert.ok(opaqueIn(passing, [145, 197, 181, 208]) <= 3, 'airborne front foot in cel 4')
})

test('한라 걷기 5~7컷에서 화면쪽 허벅지의 명암이 반대편으로 넘어가지 않는다', () => {
  const actor = motions.additionalActors.find(entry => entry.sprite === 'halla')
  assert.ok(actor)
  const atlas = decodePng(new URL(actor.actions.walk[4]!.source, realm))
  // These boxes were traced on the actual thigh cloth, away from the boot and hanging sash.
  // Near-side thigh: rear on 5 and 6, overlapping the far thigh in front on 7.
  const boxes = [
    { near: [112, 169, 123, 180], far: [141, 172, 151, 183] },
    { near: [117, 164, 127, 174], far: [132, 168, 144, 179] },
    { near: [141, 156, 151, 171], far: [132, 178, 141, 187] },
  ] as const
  for (const [index, pair] of boxes.entries()) {
    const frame = actor.actions.walk[index + 4]!
    const [left, top] = frame.crop
    function thighValue([x0, y0, x1, y1]: readonly [number, number, number, number]): number {
      const values: number[] = []
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const offset = ((top + y) * atlas.w + left + x) * 4
          const red = atlas.px[offset]!, green = atlas.px[offset + 1]!
          const blue = atlas.px[offset + 2]!, alpha = atlas.px[offset + 3]!
          if (alpha > 180 && red > 36 && red < 115 && green > 18 && red - green < 59) {
            values.push(0.2126 * red + 0.7152 * green + 0.0722 * blue)
          }
        }
      }
      assert.ok(values.length >= 10, 'visible trouser material in cel ' + (index + 5))
      values.sort((a, b) => a - b)
      return values[Math.floor(values.length / 2)]!
    }
    assert.ok(thighValue(pair.near) - thighValue(pair.far) >= 4, 'near thigh in cel ' + (index + 5))
  }
})

test('오이 기술은 공중의 정점을 지나 착지하며 창날이 아래로 떨어진다', () => {
  const actor = motions.additionalActors.find(entry => entry.sprite === 'oi')
  assert.ok(actor)
  const skill = actor.actions.skill
  const landing = skill.findIndex(frame => frame.contact)
  const floorY = skill[0]!.rect[1]
  const rise = skill.slice(0, landing).map(frame => floorY - frame.rect[1])
  const apex = Math.max(...rise)
  assert.ok(apex >= 32, 'clearly leaves the ground')
  assert.ok(rise.filter(value => value >= 20).length >= 5, 'visible time in the air')
  assert.ok(rise[rise.length - 1]! > 0 && rise[rise.length - 1]! < apex, 'descends before landing')
  assert.equal(skill[landing]!.rect[1], floorY)
  assert.ok(skill[landing]!.rect[0] - skill[0]!.rect[0] >= 55, 'travels forward during the leap')
  const atlas = decodePng(new URL(skill[landing]!.source, realm))
  for (const index of [landing]) {
    const [left, top, width, height] = skill[index]!.crop
    const ink: [number, number][] = []
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const offset = ((top + y) * atlas.w + left + x) * 4
        const red = atlas.px[offset]!, green = atlas.px[offset + 1]!
        const blue = atlas.px[offset + 2]!, alpha = atlas.px[offset + 3]!
        // The silver point is distinct from brown boots and the dark wooden shaft.
        if (x > 163 && alpha > 150 && red > 120 && green > 99 && blue > 80 &&
            red - green < 28 && green - blue < 26) ink.push([x, y])
      }
    }
    const tipX = Math.max(...ink.map(([x]) => x))
    const shaft = ink.filter(([x]) => x >= tipX - 13)
    assert.ok(shaft.length >= 16, 'visible spearhead in cel ' + (index + 1))
    const xMean = shaft.reduce((total, [x]) => total + x, 0) / shaft.length
    const yMean = shaft.reduce((total, [, y]) => total + y, 0) / shaft.length
    const variance = shaft.reduce((total, [x]) => total + (x - xMean) ** 2, 0)
    const covariance = shaft.reduce((total, [x, y]) => total + (x - xMean) * (y - yMean), 0)
    assert.ok(covariance / variance > 0.4, 'downward spear in cel ' + (index + 1))
  }
})


test('단비는 공중 회전 구간을 통과하고 지면을 딛은 뒤 발사한다', () => {
  const actor = motions.additionalActors.find(entry => entry.sprite === 'danbi')
  assert.ok(actor)
  const frames = actor.actions.skill
  const restY = frames[0]!.rect[1]
  const lift = frames.map(frame => restY - frame.rect[1])
  const release = frames.findIndex(frame => frame.contact)
  assert.ok(lift[4]! >= 30 && lift[3]! > 20, 'midair turn')
  assert.ok(lift[6]! > 10 && lift[6]! < lift[4]!, 'descending return')
  assert.equal(release, 11)
  assert.deepEqual(lift.slice(8, release + 1), [0, 0, 0, 0])
})


test('마리는 공중에서 창을 들어 올리고 착지에서 내려친다', () => {
  const actor = motions.additionalActors.find(entry => entry.sprite === 'mari')
  assert.ok(actor)
  const frames = actor.actions.skill
  const ground = frames[0]!.rect[1]
  const landing = frames.findIndex(frame => frame.contact)
  assert.ok(landing > 7)
  const lift = frames.slice(0, landing).map(frame => ground - frame.rect[1])
  assert.ok(Math.max(...lift) >= 30 && lift.filter(value => value >= 18).length >= 4)
  assert.ok(lift.at(-1)! > 0 && lift.at(-1)! < Math.max(...lift))
  assert.equal(frames[landing]!.rect[1], ground)
})

test('별은 검 돌진의 타격 전 가속하고 타격 뒤 감속한다', () => {
  const actor = motions.additionalActors.find(entry => entry.sprite === 'byeol')
  assert.ok(actor)
  const frames = actor.actions.skill
  const hit = frames.findIndex(frame => frame.contact)
  const x = frames.map(frame => frame.rect[0])
  assert.ok(hit > 4)
  assert.ok(Math.min(...x.slice(0, hit)) < x[0]!)
  assert.ok(x[hit]! - x[hit - 1]! > 15)
  const after = x.slice(hit).slice(1).map((n, i) => n - x[hit+i]!)
  assert.ok(after[0]! > 0 && after.at(-1) === 0)
  assert.ok(after.every((value, i) => value >= 0 && (i === 0 || value <= after[i-1]!)))
})
