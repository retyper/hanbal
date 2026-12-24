/**
 * 각성 영상을 정지 초상 위에 얹는다 (형 12-24: 「각성영웅들은 막상 각성을 했는데 움직이는 영상을 볼 기회가 별로 없는거같아서 아쉬움」).
 *
 *  - 정지 그림은 그대로 두고 그 바로 뒤에 <video class="awv-v"> 를 끼운다. 영상이 실제로 돌기 시작하면(playing) awv-on 이 붙어
 *    정지 그림 위로 떠오른다 — 영상이 없거나 못 받으면 정지 그림 그대로다. 자리·크기는 쓰는 화면의 CSS 가 정한다(.awv-v).
 *  - 한 번에 하나만: 새로 얹으면 앞의 것을 뗀다 (폰 성능).
 *  - 소리 없이(muted · playsinline). 판이 여럿이면 끝날 때 다음 판, 하나면 loop.
 *  - 저사양(q-low) · 움직임 줄이기(q-calm · prefers-reduced-motion)에선 얹지 않는다.
 *  - 가려진 탭에서는 받지도 돌리지도 않는다 — 보이게 되면 그때 (규칙 4). 타이머·rAF 는 쓰지 않는다.
 *  - 화면이 걷히면 awvDrop 으로 뗀다. 부르지 못하고 떨어져 나간 영상은 다음 timeupdate 에서 스스로 비운다 (메모리에 남지 않게).
 */

let cur: HTMLVideoElement | null = null
let takesOf: readonly string[] = []
let listening = false

/** 여기서 영상을 돌려도 되나 — 저사양 · 움직임 줄이기면 정지 그림 */
export function awvOk(scope: Element): boolean {
  // 받는 중에 화면째 지워진 영상은 timeupdate 가 오지 않아 주소를 쥔 채 남는다 — 여기(머무는 동안 프레임마다 불린다)서 놓는다
  if (cur !== null && !cur.isConnected) awvDrop()
  if (scope.closest('.q-low, .q-calm') !== null) return false
  if (rmq === undefined) rmq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
  return rmq?.matches !== true
}
/** 움직임 줄이기 물음 — 한 번만 만든다 (부를 때마다 새로 만들지 않는다) */
let rmq: MediaQueryList | null | undefined

/** 영상이 쥔 것을 놓는다 — 멈추고 주소를 떼어 받던 것·디코더를 푼다 (화면에서 빼는 것은 부르는 쪽이) */
export function awvFree(v: HTMLVideoElement): void {
  v.pause()
  v.removeAttribute('src')
  v.load()
}

const visible = (): boolean => document.visibilityState === 'visible'

function start(v: HTMLVideoElement): void {
  if (v.getAttribute('src') === null && takesOf[0] !== undefined) v.setAttribute('src', takesOf[0])
  void v.play().catch(() => undefined)
}

function onVis(): void {
  const v = cur
  if (v === null) return
  if (!v.isConnected) { awvDrop(); return }
  if (visible()) start(v)
  else v.pause()
}

/** 얹어 둔 영상을 뗀다 — within 을 주면 그 안에 있는 것만 */
export function awvDrop(within?: Element): void {
  const v = cur
  if (v === null) return
  if (within !== undefined && !within.contains(v)) return
  cur = null
  takesOf = []
  awvFree(v)
  v.remove()
}

/**
 * still(정지 초상) 바로 뒤에 각성 영상을 얹는다. takes — 영상 주소들(첫 판이 기본).
 * 얹었으면 true · 저사양이거나 영상이 없으면 false (정지 그림 그대로).
 */
export function awvPut(still: HTMLElement, takes: readonly string[]): boolean {
  awvDrop()
  if (takes.length === 0 || !still.isConnected || !awvOk(still)) return false
  const v = document.createElement('video')
  v.className = `awv-v${takes[0]!.endsWith('.sq.mp4') ? ' sq' : ''}`
  v.muted = true
  v.defaultMuted = true
  v.playsInline = true
  v.setAttribute('muted', '')
  v.setAttribute('playsinline', '')
  v.setAttribute('aria-hidden', 'true')
  v.dataset['quiet'] = '1' // app.ts 의 「새로 뜬 영상은 소리를 켠다」에서 빠진다
  v.preload = 'metadata' // 다 받아 두지 않는다 — 돌릴 때(start 의 play)가 받게 한다
  v.loop = takes.length === 1
  if (still instanceof HTMLImageElement && still.currentSrc !== '') v.poster = still.currentSrc
  v.addEventListener('playing', () => v.classList.add('awv-on'), { once: true })
  v.addEventListener('ended', () => {
    if (cur !== v || takesOf.length < 2) return
    const now = takesOf.indexOf(v.getAttribute('src') ?? '')
    v.setAttribute('src', takesOf[(now + 1) % takesOf.length]!)
    if (visible()) void v.play().catch(() => undefined)
  })
  v.addEventListener('timeupdate', () => { if (!v.isConnected && cur === v) awvDrop() })
  v.addEventListener('error', () => { if (cur === v) awvDrop() })
  cur = v
  takesOf = takes
  still.after(v)
  if (!listening) { listening = true; document.addEventListener('visibilitychange', onVis) }
  if (visible()) start(v)
  return true
}
