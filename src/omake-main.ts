import { drawFanGust, fanArtworkCue, usesFan } from './fan-effects.ts'
import { drawSwordTrail } from './duel/sword-trail.ts'
import { duelRepresentative } from './duel/representative-roster.ts'
import { drawMannequin, migrateRigPose, type RigPose } from './omake-mannequin.ts'
import './omake.css'

const ACTIONS = {
  idle: '대기',
  walk: '걷기',
  basicA: '평타 A',
  basicB: '평타 B',
  guard: '막기',
  hit: '피격',
  skill: '기술',
  fall: '쓰러짐',
} as const

type Action = keyof typeof ACTIONS
type Box = readonly [x: number, y: number, width: number, height: number]
type Bounds = readonly [left: number, top: number, right: number, bottom: number]
type Frame = {
  source: string
  id: string | number
  crop: Box
  rect: Box
  flip: boolean
  ticks: number
  contact?: boolean
  positions?: readonly (readonly [number, number])[]
}
type Actor = {
  sprite: string
  name: string
  kit: string
  review?: string
  actions: Record<Action, readonly Frame[]>
}
type Motions = { hz: number; actors: readonly Actor[]; additionalActors?: readonly Actor[] }
type Rigs = {
  version?: number
  actorBounds?: Record<string, Bounds>
  actors: Record<string, Partial<Record<Action, Record<string, RigPose>>>>
}

const actionKeys = Object.keys(ACTIONS) as Action[]
const base = new URL(import.meta.env.BASE_URL, location.href)
const realmAssets = new URL('realm/', base)
const params = new URLSearchParams(location.search)
const actorPick = document.querySelector<HTMLSelectElement>('#actor')!
const actionPick = document.querySelector<HTMLSelectElement>('#action')!
const spriteCanvas = document.querySelector<HTMLCanvasElement>('#sprite')!
const rigCanvas = document.querySelector<HTMLCanvasElement>('#rig')!
const spriteStatus = document.querySelector<HTMLElement>('#sprite-status')!
const rigStatus = document.querySelector<HTMLElement>('#rig-status')!
const frameLabel = document.querySelector<HTMLOutputElement>('#frame')!
const previous = document.querySelector<HTMLButtonElement>('#previous')!
const next = document.querySelector<HTMLButtonElement>('#next')!
const play = document.querySelector<HTMLButtonElement>('#play')!
const returnLink = document.querySelector<HTMLAnchorElement>('#return')!
const review = document.querySelector<HTMLElement>('#review')!

function updateReturnLink(sprite: string | null): void {
  if (params.get('from') !== 'duel') return
  const ordinary = sprite && motions?.additionalActors?.some(actor => actor.sprite === sprite)
  const url = new URL(ordinary ? 'duel.html' : 'duel.html?set=representative', base)
  if (sprite) url.searchParams.set('me', sprite)
  returnLink.textContent = ordinary ? '겨루기' : '겨루기 선택'
  returnLink.href = url.href
}

const images = new Map<string, HTMLImageElement>()
let motions: Motions
let rigs: Rigs | null
let actor: Actor
let action: Action
let frames: readonly Frame[] = []
let bounds: Bounds = [-1, -1, 1, 1]
let index = 0
let playing = false
let animation = 0
let previousTime = 0
let timeInFrame = 0
let fanContact = -1
let fanElapsed = 0
let fanAudio: HTMLAudioElement | null = null

async function readJson<T>(path: string): Promise<T> {
  const response = await fetch(new URL(path, realmAssets))
  if (!response.ok) throw new Error(String(response.status))
  return response.json() as Promise<T>
}

function imageOf(source: string): HTMLImageElement {
  let image = images.get(source)
  if (image !== undefined) return image
  image = new Image()
  image.addEventListener('load', paint)
  image.addEventListener('error', paint)
  images.set(source, image)
  image.src = new URL(source, realmAssets).href
  return image
}

function canvasScene(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const { width, height } = canvas.getBoundingClientRect()
  const ratio = Math.min(devicePixelRatio, 2)
  const pixelsWide = Math.max(1, Math.round(width * ratio))
  const pixelsHigh = Math.max(1, Math.round(height * ratio))
  if (canvas.width !== pixelsWide) canvas.width = pixelsWide
  if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh
  const context = canvas.getContext('2d')!
  context.resetTransform()
  context.clearRect(0, 0, pixelsWide, pixelsHigh)
  const [left, top, right, bottom] = bounds
  const scale = Math.min(pixelsWide * 0.88 / Math.max(1, right - left), pixelsHigh * 0.82 / Math.max(1, bottom - top))
  const originX = Math.round((pixelsWide - (left + right) * scale) / 2)
  const originY = Math.round((pixelsHigh - (top + bottom) * scale) / 2)
  context.strokeStyle = '#d3a66935'
  context.beginPath()
  context.moveTo(pixelsWide * .08, originY)
  context.lineTo(pixelsWide * .92, originY)
  context.stroke()
  context.setTransform(scale, 0, 0, scale, originX, originY)
  context.imageSmoothingEnabled = false
  return context
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

function paintArtwork(frame: Frame): void {
  const real = canvasScene(spriteCanvas)
  const image = imageOf(frame.source)
  const loaded = image.complete && image.naturalWidth > 0
  spriteStatus.textContent = loaded ? '' : image.complete ? '그림을 불러오지 못했습니다.' : '그림을 불러오는 중입니다.'
  if (loaded) {
    const [left, top, width, height] = frame.rect
    const tick = Math.min(frame.ticks - 1, Math.floor(timeInFrame * motions.hz / 1000))
    const [x, y] = frame.positions?.[tick] ?? [left, top]
    if (actor.sprite === 'ara' && typeof frame.id === 'number') {
      // The gallery splits the damage tick from the hold of the same painted cel.
      let prior = 0, tail = 0
      const sameCel = (other?: Frame) => other?.id === frame.id && other.source === frame.source
      for (let i = index - 1; sameCel(frames[i]); i--) prior += frames[i]!.ticks
      for (let i = index + 1; sameCel(frames[i]); i++) tail += frames[i]!.ticks
      const progress = (prior + timeInFrame * motions.hz / 1000) / Math.max(1, prior + frame.ticks + tail)
      drawSwordTrail(real, { ...frame, id: frame.id }, progress, reducedMotion.matches)
    }
    if (actor.sprite === 'goeun' && fanContact >= 0 && index >= fanContact) {
      const cue = fanArtworkCue(action)
      const contact = frames[fanContact]!
      const [cx, cy] = contact.positions?.[0] ?? contact.rect
      const progress = reducedMotion.matches ? index === fanContact ? 0 : 1 : fanElapsed / (action === 'skill' ? 490 : 205)
      if (cue) drawFanGust(real, cx + cue.anchor[0], cy + cue.anchor[1], cue.reach, cue.rise, cue.curls, progress)
    }
    if (frame.flip) {
      real.translate(x + width, y)
      real.scale(-1, 1)
      real.drawImage(image, ...frame.crop, 0, 0, width, height)
    } else {
      real.drawImage(image, ...frame.crop, x, y, width, height)
    }
  }
}

function paint(): void {
  const frame = frames[index]
  if (frame === undefined) return
  fanElapsed = index < fanContact || fanContact < 0 ? 0
    : frames.slice(fanContact, index).reduce((ms, frame) => ms + frame.ticks * 1000 / motions.hz, 0) + timeInFrame
  paintArtwork(frame)
  const mannequin = canvasScene(rigCanvas)
  const actionRigs = rigs?.actors[actor.sprite]?.[action]
  const pose = actionRigs?.[String(index)]
  if (pose !== undefined) drawMannequin(mannequin, pose)
  if (pose !== undefined) rigStatus.textContent = ''
  else if (actionRigs !== undefined && Object.keys(actionRigs).length > 0) rigStatus.textContent = '이 프레임의 마네퀸 자료가 없습니다.'
  else rigStatus.textContent = '이 동작의 마네퀸 자료가 없습니다.'
  frameLabel.textContent = `프레임 ${index + 1} / ${frames.length}${frame.contact ? ' · 타격' : ''}`
}

function selectAction(key: Action, firstFrame = 0): void {
  action = key
  actionPick.value = key
  frames = actor.actions[key]
  fanAudio?.pause()
  fanAudio = null
  fanContact = actor.sprite === 'goeun' && fanArtworkCue(key) ? frames.findIndex(frame => frame.contact) : -1
  if (fanContact >= 0) {
    fanAudio = new Audio(new URL(fanArtworkCue(key)!.sound, base).href)
    fanAudio.preload = 'auto'
  }
  index = Math.min(firstFrame, frames.length - 1)
  previousTime = 0
  timeInFrame = 0
  previous.disabled = next.disabled = play.disabled = frames.length < 2
  if (frames.length < 2) setPlaying(false)
  for (const { source } of frames) imageOf(source)
  paint()
}

function actorExtent(subject: Actor): Bounds {
  const measured = rigs?.actorBounds?.[subject.sprite]
  if (measured !== undefined) return measured

  let left = 0, top = 0, right = 0, bottom = 0
  for (const sequence of Object.values(subject.actions)) {
    for (const { rect: [x, y, width, height] } of sequence) {
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x + width)
      bottom = Math.max(bottom, y + height)
    }
  }
  return [left, top, right, bottom]
}

function selectActor(sprite: string, preferred = action, firstFrame = 0): void {
  const chosen = motions.actors.find(entry => entry.sprite === sprite)
  if (chosen === undefined) return
  actor = chosen
  bounds = actorExtent(actor)
  actorPick.value = sprite
  review.textContent = actor.review ?? ''
  review.hidden = !actor.review
  actionPick.replaceChildren()
  for (const key of actionKeys) {
    const available = actor.actions[key]?.length > 0
    const option = new Option(ACTIONS[key] + (available ? '' : ' (자료 없음)'), key)
    option.disabled = !available
    actionPick.add(option)
  }
  const first = actionKeys.find(key => actor.actions[key]?.length > 0)
  if (first === undefined) return
  actionPick.disabled = false
  selectAction(actor.actions[preferred]?.length ? preferred : first, firstFrame)
  updateReturnLink(actor.sprite)
}

function animate(now: number): void {
  if (!playing) return
  const previousTick = Math.floor(timeInFrame * motions.hz / 1000)
  if (previousTime !== 0) timeInFrame += Math.min(100, now - previousTime)
  previousTime = now
  let duration = Math.max(1, frames[index]!.ticks) * 1000 / motions.hz
  const oldIndex = index
  while (timeInFrame >= duration) {
    timeInFrame -= duration
    index = (index + 1) % frames.length
    if (index === fanContact) playFanSound()
    duration = Math.max(1, frames[index]!.ticks) * 1000 / motions.hz
  }
  if (index !== oldIndex || fanContact >= 0 && index >= fanContact) paint()
  else if ((frames[index]?.positions || actor.sprite === 'ara' && (action === 'basicA' || action === 'basicB' || action === 'skill')) &&
      previousTick !== Math.floor(timeInFrame * motions.hz / 1000)) paintArtwork(frames[index]!)
  animation = requestAnimationFrame(animate)
}

function playFanSound(): void {
  if (!fanAudio) return
  let volume = .55
  try {
    if (localStorage.getItem('hanbal.realm.mute') === '1') return
    const setting = Number(localStorage.getItem('hanbal.realm.volume.sfx') ?? 1)
    if (Number.isFinite(setting)) volume *= Math.max(0, Math.min(1, setting))
  } catch { /* Storage is optional. */ }
  if (volume <= 0) return
  fanAudio.volume = volume
  fanAudio.currentTime = 0
  void fanAudio.play().catch(() => undefined)
}

function setPlaying(active: boolean): void {
  if (playing === active) return
  playing = active
  previousTime = 0
  play.textContent = active ? '일시 정지' : '재생'
  if (active) animation = requestAnimationFrame(animate)
  else {
    cancelAnimationFrame(animation)
    fanAudio?.pause()
  }
}

function step(delta: number): void {
  setPlaying(false)
  timeInFrame = 0
  index = (index + delta + frames.length) % frames.length
  paint()
}

actorPick.addEventListener('change', () => selectActor(actorPick.value))
actionPick.addEventListener('change', () => selectAction(actionPick.value as Action))
previous.addEventListener('click', () => step(-1))
next.addEventListener('click', () => step(1))
play.addEventListener('click', () => setPlaying(!playing))
new ResizeObserver(paint).observe(spriteCanvas)

void Promise.all([
  readJson<Motions>('omake/motions.json'),
  readJson<Rigs>('omake/rigs.json').catch(() => null),
]).then(([data, comparison]) => {
  motions = { ...data, actors: [...data.actors, ...(data.additionalActors ?? [])] }
  if (comparison && (comparison.version ?? 1) < 2) {
    for (const actions of Object.values(comparison.actors)) {
      for (const frames of Object.values(actions)) {
        for (const pose of Object.values(frames)) migrateRigPose(pose)
      }
    }
  }
  rigs = comparison
  if (!(motions.hz > 0) || motions.actors.length === 0) throw new Error('motion data')
  for (const { name, sprite, kit } of motions.actors) {
    const weapon = usesFan(sprite, kit) ? "부채" : duelRepresentative(sprite)?.weapon
    actorPick.add(new Option(weapon === undefined ? name : name + ' · ' + weapon, sprite))
  }
  actorPick.disabled = false
  const requested = params.get('sprite')
  const initialActor = motions.actors.find(entry => entry.sprite === requested) ?? motions.actors[0]!
  const initialAction = actionKeys.find(key => key === params.get('action')) ?? 'idle'
  const requestedFrame = Number(params.get('frame'))
  const initialFrame = Number.isSafeInteger(requestedFrame) && requestedFrame > 0 ? requestedFrame - 1 : 0
  selectActor(initialActor.sprite, initialAction, initialFrame)
}).catch(() => {
  spriteStatus.textContent = '동작을 불러오지 못했습니다.'
  rigStatus.textContent = '동작을 불러오지 못했습니다.'
})
