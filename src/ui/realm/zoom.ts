/**
 * 지도 확대·축소·끌기 (형: "가로화면 플레이 할때 지도 너무 작은거 아냐? 확대하고 축소하고 이럴수 있어야할듯" — 2026-10-18)
 *
 * 배율 z 는 "지도 높이 = 칸 높이" 를 1 로 친다. 처음엔 칸을 가로로도 꽉 채우는 배율(cover)로 연다 — 가로 화면에서 옆이 비지 않게.
 * 손가락 둘로 벌리기 · 마우스 휠 · ＋/－ 단추로 키우고, 끌어서 옮긴다 (터치는 브라우저 스크롤, 마우스는 여기서).
 * 루프·타이머 없이 이벤트에서 바로 바꾼다 (절대 규칙 4). 지도 칸을 다시 그려도 `apply` 로 배율이 이어진다.
 *
 * 손을 움직이는 동안(휠·두 손가락)은 지도를 GPU 로만 늘린다(transform) — 높이를 바꾸면 고을·그림·물결 필터가 통째로 다시 배치돼 버벅인다
 * (형 10-24: "맵 확대 축소할 때 버벅거리지 않게"). 손을 떼면(휠은 COMMIT_MS 쉬면) 한 번만 진짜 배율로 굳힌다.
 */

import { declutterSoon } from './declutter.ts'
import { P } from '../../tune/params.ts'

/** 지도 바탕 그림의 가로:세로 (mapview 의 W / H) */
const ASPECT = 1264 / 848
/** cover 배율에 곱해 가장 크게 · 한 단추에 키우는 몫 · 끌기로 치는 거리(px) */
const MAX_OVER_COVER = 2.2 // PC · 폰은 P.realm.mapZoomMaxTouch (형 11-11: 폰에서 확대가 더 안 돼 부대가 이름표와 겹쳐 못 누른다)
const STEP = 1.35
const DRAG_PX = 6
const KEY_PAN = {
  KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0],
} as const
/** 밝혀진 땅 둘레에 두는 여백 (지도 너비·높이의 몫) */
const SEEN_PAD = 0.07

export interface MapZoom {
  /** 다시 그린 지도에 지금 배율을 입힌다 — keep 이 있으면 단계를 재기 전에 그 굴린 자리로 먼저 돌려 놓는다 */
  apply(keep?: readonly [number, number]): void
  /** ＋/－ — 칸 가운데를 축으로 */
  step(dir: 1 | -1): void
  /** 방금 끌었으면 참 — 그 손짓의 click 은 고을 누르기가 아니다 */
  dragged(): boolean
}

/** 끈 뒤 이만큼 안의 click 만 끌기의 끝으로 본다 (ms) — 화면의 손짓이라 params 가 아니라 여기 */
const DRAG_HOLD_MS = 500
/** 손가락 화면(폰) — 화면 밖 둘레를 좁게 둔다 */
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
/** 휠이 이만큼 쉬면 늘린 그림을 진짜 배율로 굳힌다 (ms) */
const COMMIT_MS = 220
/** ＋/－ 단추의 부드러운 늘림 (ms) — 한 번에 툭 바뀌던 것을 GPU 늘림으로 잇는다 (형 10-26: "확대 축소할 땐 너무 버벅거리지 않게 자연스럽게") */
const STEP_MS = 200

/** `onRefit` 은 창 크기가 바뀌어 지도를 다시 앉힌 뒤에 부른다 — 열어 둔 고을 카드를 칸 안으로 다시 들인다 */
export function attachZoom(wrap: HTMLElement, onRefit?: () => void): MapZoom {
  let z = 0 // 0 = 아직 안 정함 — 처음 apply 때 cover 로
  /** 배율을 정한 판 — 새 판(다른 비율)을 열면 cover 부터 다시 */
  let zFor = ''
  let moved = false
  /** 마지막으로 끈 때 — 끈 뒤 잠깐만 "끌었다"로 친다 (끌기가 남아 다음 누르기를 삼키지 않게) */
  let movedAt = 0

  // 판마다 지도 비율·가장 큰 배율이 다르다 (영남 판은 고을이 빽빽해 더 크게 본다) — mapview 가 data-aspect · data-zmax 로 단다
  const aspect = (): number => Number(map()?.dataset["aspect"]) || ASPECT
  const maxOver = (): number => Number(map()?.dataset["zmax"]) || (TOUCH ? P.realm.mapZoomMaxTouch : MAX_OVER_COVER)
  const cover = (): number => Math.max(1, wrap.clientWidth / (wrap.clientHeight * aspect()))
  /**
   * 가장 작게 볼 배율 — 밝혀진 땅(mapview 의 data-seen)이 칸을 채우는 데까지만 줄인다
   * (형: "지도크기도 문명처럼 유저가 보이는 구역을 기반으로 최대 축소 가능한 정도를 조절"). 땅이 넓어지면 더 줄일 수 있다.
   */
  const minZ = (): number => {
    const b = (map()?.dataset["seen"] ?? "0,0,1,1").split(",").map(Number)
    const bw = Math.min(1, (b[2]! - b[0]!) + 2 * SEEN_PAD)
    const bh = Math.min(1, (b[3]! - b[1]!) + 2 * SEEN_PAD)
    const fit = Math.min(wrap.clientWidth / (bw * wrap.clientHeight * aspect()), 1 / bh)
    // 밝혀진 땅이 한눈에 다 들어올 때까지 줄인다 — 칸보다 작아지면 판이 가운데 놓이고 둘레는 어둡게 (형 10-26: "멀리볼때 맵이 한눈에 들어오는지").
    // 예전엔 칸을 꽉 채우는 데서 멈춰, 넓은 화면은 위아래가 · 폰은 옆이 잘린 채 더 못 줄였다
    return Math.min(fit, cover() * maxOver() * 0.8)
  }
  const clamp = (v: number): number => Math.min(cover() * maxOver(), Math.max(minZ(), v))
  const map = (): HTMLElement | null => wrap.querySelector<HTMLElement>('.map')

  /** 판의 왼쪽 위가 칸 안에서 놓인 자리 — 칸보다 작으면 가운데 놓이므로 0 이 아니다 */
  const off = (): [number, number] => { const m = map(); return m === null ? [0, 0] : [m.offsetLeft, m.offsetTop] }

  /**
   * 화면에 고을이 얼마나 빽빽한가 — 보이는 칸 넓이를 보이는 고을 수로 나눈 한 변(px). 배율이 커도 땅이 넓어 고을이 많이 보이면 작다
   * (형 11-04: "화면에 오브젝트 개수를 세어서 확대 축소에 따라 간소화를 진행하는 보더라인" · docs/realm/MAP-LOD.md)
   */
  function spacing(m: HTMLElement): number {
    const mw = m.offsetWidth
    const mh = m.offsetHeight
    if (mw <= 0 || mh <= 0) return Infinity
    const [ox, oy] = off()
    const x0 = (wrap.scrollLeft - ox) / mw
    const y0 = (wrap.scrollTop - oy) / mh
    const x1 = x0 + wrap.clientWidth / mw
    const y1 = y0 + wrap.clientHeight / mh
    let n = 0
    for (const nd of m.querySelectorAll<HTMLElement>('.nd[data-node]')) {
      const x = parseFloat(nd.style.left) / 100
      const y = parseFloat(nd.style.top) / 100
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) n++
    }
    return n === 0 ? Infinity : Math.sqrt((wrap.clientWidth * wrap.clientHeight) / n)
  }
  const ZL_RANK = { far: 0, mid: 1, near: 2 } as const
  type Zl = keyof typeof ZL_RANK
  /** 배율로 본 단계와 빽빽함으로 본 단계 가운데 더 간소한 쪽 · 경계에서 깜빡이지 않게 지금 단계 쪽으로 mapLodHyst 만큼 끈다 */
  function tierOf(m: HTMLElement): Zl {
    const R = P.realm
    const rz = z / cover()
    // 고을이 드문 판(배우는 판·변한)은 배율로는 「멀리」만 가른다 — 가까이·중간은 빽빽함이 정한다 (처음 여는 배율에서 걷는 군사가 그대로 보이게)
    const dense = m.dataset['dense'] !== undefined
    const byZoom: Zl = rz >= (dense ? R.mapZoomNearAt : R.mapZoomMidAt) ? 'near' : rz >= R.mapZoomMidAt ? 'mid' : 'far'
    const cur = (m.dataset['zl'] ?? 'mid') as Zl
    const sp = spacing(m)
    const h = (lim: number, tier: Zl): number => lim * (ZL_RANK[cur] >= ZL_RANK[tier] ? 1 - R.mapLodHyst : 1 + R.mapLodHyst)
    const byDense: Zl = sp >= h(R.mapLodNearPx, 'near') ? 'near' : sp >= h(R.mapLodMidPx, 'mid') ? 'mid' : 'far'
    return ZL_RANK[byZoom] <= ZL_RANK[byDense] ? byZoom : byDense
  }

  /**
   * 화면 밖은 그리지 않는다 (형 11-08: "유저 화면에 보이는 것들만 확실하게 렌더링 · 카메라 벗어나는 것들은 덜 그리면서" · "맵 조금만 커지니까 마을 에셋들이 안 보이는 경우")
   * 고을마다 멈추지 않는 움직임(연기·불·깃발·배)이 있어 화면 밖 것까지 그래픽 층을 차지했다 — 폰 그래픽 한도를 넘으면 일부가 통째로 안 그려진다.
   * 보이는 칸에서 둘레로 mapCullPad 화면만큼까지만 두고, 그 밖은 .cull (숨김 + 움직임 끔). 미는 동안엔 mapCullMs 마다 한 번만 잰다.
   */
  const CULL_SEL = '.nd[data-node], .ndo, .toks, .lb, .nnm, .fogc, .rumor'
  let cullAt = -Infinity
  /** 칸·굴린 자리 재기 — 한 번에 읽는다. 단계 속성을 쓰기 전에 재 두고 cull 에 넘기면, 쓴 뒤 읽느라 배치를 또 하지 않는다 (카드 C) */
  const gauge = (m: HTMLElement): { mw: number; mh: number; ox: number; oy: number; cw: number; ch: number; sl: number; st: number } =>
    ({ mw: m.offsetWidth, mh: m.offsetHeight, ox: m.offsetLeft, oy: m.offsetTop, cw: wrap.clientWidth, ch: wrap.clientHeight, sl: wrap.scrollLeft, st: wrap.scrollTop })
  /**
   * 보이는 가운데가 판의 어디인가(몫) · 잰 때의 칸 크기와 바탕 배율. 창 크기가 바뀌거나 폰을 돌리면 이 자리로 돌려 놓는다
   * (12-27: 배율은 칸 높이의 몫이라 지도는 따라 줄지만 굴린 자리(px)는 그대로라, 우리 땅이 화면 밖으로 나가고 판 아래 빈 어둠이 보였다)
   */
  let seat: { x: number; y: number; w: number; h: number; base: number } | null = null
  const baseZ = (): number => Math.max(cover(), minZ())
  function sit(g: ReturnType<typeof gauge>): void {
    if (seat !== null && (seat.w !== g.cw || seat.h !== g.ch)) return // 칸이 막 바뀌었다: refit 이 옛 자리로 돌려 놓을 때까지 덮지 않는다
    seat = { x: (g.sl + g.cw / 2 - g.ox) / g.mw, y: (g.st + g.ch / 2 - g.oy) / g.mh, w: g.cw, h: g.ch, base: baseZ() }
  }
  function cull(force = false, g?: ReturnType<typeof gauge>): void {
    const now = performance.now()
    if (!force && now - cullAt < P.realm.mapCullMs) return
    cullAt = now
    const m = map()
    if (m === null) return
    const now0 = g ?? gauge(m)
    const { mw, mh, ox, oy, cw, ch, sl, st } = now0
    if (mw <= 0 || mh <= 0 || cw <= 0 || ch <= 0) return
    sit(now0)
    const pad = TOUCH ? P.realm.mapCullPadTouch : P.realm.mapCullPad
    const px = (cw * pad) / mw
    const py = (ch * pad) / mh
    const x0 = (sl - ox) / mw - px
    const y0 = (st - oy) / mh - py
    const x1 = x0 + cw / mw + 2 * px
    const y1 = y0 + ch / mh + 2 * py
    for (const el of m.querySelectorAll<HTMLElement>(CULL_SEL)) {
      const x = parseFloat(el.style.left) / 100
      const y = parseFloat(el.style.top) / 100
      if (Number.isNaN(x) || Number.isNaN(y)) continue
      const out = x < x0 || x > x1 || y < y0 || y > y1
      if (el.classList.contains('cull') !== out) el.classList.toggle('cull', out)
    }
  }

  /** 단계만 다시 — 밀어서 보이는 고을이 바뀌었을 때 (배율은 그대로) */
  function retier(): void {
    const m = map()
    if (m === null) return
    const zl = tierOf(m)
    const g = gauge(m) // 단계 속성을 쓰기 전에 — 쓴 뒤 재면 배치를 또 한다
    if (m.dataset['zl'] !== zl) { m.dataset['zl'] = zl; declutterSoon(wrap); wrap.dispatchEvent(new CustomEvent('mapzoomed')) }
    cull(true, g)
  }

  function paintZ(keep?: readonly [number, number]): void {
    const m = map()
    if (m === null) return
    m.style.height = `${z * 100}%`
    // 칸보다 낮으면 위아래 가운데로 (옆은 .map 의 margin auto 가 맞춘다)
    m.style.marginTop = z < 1 ? `${((1 - z) / 2) * wrap.clientHeight}px` : ''
    // 아래 띠(할 일 · 다음 달 · 보기/＋/－) 높이만큼 굴릴 여백 — 남해안 고을이 띠 밑에 갇혀 못 눌렸다 (위원회 11-04 UX ②)
    m.style.marginBottom = `${P.realm.mapBottomRoom}px`
    // 글씨는 배율의 제곱근만큼 — 크게 보면 조금 커지되 고을 그림만큼 부풀지 않게
    m.style.setProperty('--z', String(z))
    m.style.setProperty('--zs', String(Math.sqrt(z)))
    // 줌 단계 — 멀리(나라 이름만) · 중간(도읍·우리 고을 · 꾸밈 칩 없이) · 가까이(전부). 이름표를 보이고 감추는 건 CSS 가 이 값 하나로 한다
    // (FOCUS G · 형: "이름표가 줌과 상관없이 고정 → 멀리서 이름표만 보임" · mapview MAP_CSS 의 data-zl 규칙)
    // 다시 그린 직후엔 칸이 잠깐 줄었다 늘어 굴린 자리가 틀어져 있다 — 그대로 재면 보이는 고을 수가 엉터리라 「가까이」로 번쩍였다가 밀기가 멈출 때 돌아왔다 (형 11-11: 누를 때마다 깜빡 · 이름표·아이콘이 한꺼번에 떴다 사라짐)
    if (keep !== undefined) { wrap.scrollLeft = keep[0]; wrap.scrollTop = keep[1] }
    const zl = tierOf(m)
    const g = gauge(m) // 단계 속성을 쓰기 전에 — 쓴 뒤 재면 배치를 또 한다
    if (m.dataset['zl'] !== zl) m.dataset['zl'] = zl
    // 아주 크게 볼 때 — 이름표 칸의 그림을 다 보인다 (평소엔 가장 중요한 하나 · mapview trayItems · 아트 검토 12-01)
    const zx = z / cover() >= P.realmMap.trayAllAt
    if ((m.dataset['zx'] !== undefined) !== zx) { if (zx) m.dataset['zx'] = ''; else delete m.dataset['zx'] }
    cull(true, g)
    declutterSoon(wrap) // 배율이 바뀌면 글씨가 말·숫자와 겹칠 수 있다 — 그린 뒤 비킨다
    wrap.dispatchEvent(new CustomEvent('mapzoomed')) // 땅·길 캔버스가 굳은 배율에 맞춰 다시 그린다 (mapcanvas.ts · 잠깐 기다린 뒤 한 번)
  }

  /** (cx, cy) 칸 안의 점을 축으로 배율을 바꾼다 — 그 점 아래 땅이 손가락 밑에 남는다 */
  function zoomAt(next: number, cx: number, cy: number): void {
    const n = clamp(next)
    if (n === z) return
    const k = n / z
    const [ox, oy] = off()
    const px = (wrap.scrollLeft + cx - ox) * k
    const py = (wrap.scrollTop + cy - oy) * k
    z = n
    paintZ()
    const [ox1, oy1] = off()
    wrap.scrollLeft = px + ox1 - cx
    wrap.scrollTop = py + oy1 - cy
  }

  /**
   * 손짓 하나 — 시작한 점(cx0, cy0 · 칸 안)을 축으로 s 배 늘리고 (tx, ty) 만큼 옮겨 보인다. 높이·스크롤은 아직 그대로다
   */
  let live: { s: number; cx0: number; cy0: number; sl0: number; st0: number; ox0: number; oy0: number; tx: number; ty: number } | null = null
  let commitTimer = 0
  let panT = 0
  const liveStart = (cx: number, cy: number): void => {
    if (live !== null) return
    const [ox0, oy0] = off()
    live = { s: 1, cx0: cx, cy0: cy, sl0: wrap.scrollLeft, st0: wrap.scrollTop, ox0, oy0, tx: 0, ty: 0 }
    const m = map()
    if (m !== null) { m.style.transformOrigin = `${live.sl0 + cx - ox0}px ${live.st0 + cy - oy0}px`; m.style.willChange = 'transform' }
    // 「미는 중」 표시 — 튜토리얼이 보고, 흐르는 점선(GPU 로 못 가는 하나)만 멈춘다 (mapview · 예전엔 고을 움직임 전부를 멈춰 지도 전체 스타일을 다시 셈했다)
    wrap.classList.add('panning')
  }
  const liveSet = (s: number, tx: number, ty: number): void => {
    if (live === null) return
    live.s = clamp(z * s) / z
    live.tx = tx
    live.ty = ty
    const m = map()
    if (m !== null) m.style.transform = `translate(${tx}px, ${ty}px) scale(${live.s})`
  }
  /** 늘린 그림을 진짜 배율로 — 축이던 땅이 손 밑에 그대로 남게 스크롤을 맞춘다 */
  const commit = (): void => {
    window.clearTimeout(commitTimer)
    const g = live
    live = null
    const m = map()
    if (m !== null) { m.style.transform = ''; m.style.transformOrigin = ''; m.style.willChange = '' }
    window.clearTimeout(panT)
    panT = window.setTimeout(() => { wrap.classList.remove('panning'); retier() }, P.realm.mapPanRestMs) // 다 밀고 나면 보이는 고을 수로 단계를 다시
    if (g === null || g.s === 1) return
    z = clamp(z * g.s)
    paintZ()
    const [ox1, oy1] = off()
    wrap.scrollLeft = (g.sl0 + g.cx0 - g.ox0) * g.s + ox1 - (g.cx0 + g.tx)
    wrap.scrollTop = (g.st0 + g.cy0 - g.oy0) * g.s + oy1 - (g.cy0 + g.ty)
  }

  // 미는 동안 — 「미는 중」 표시 (튜토리얼이 보고 흐르는 점선만 멈춘다). 예전엔 이걸로 고을 움직임 전부를 멈췄다 (형 10-25: "슬라이드 하다보면 마을들이 눈에 안보이는 버그") —
  // 그 까닭이던 메인 스레드 움직임(box-shadow·background-position)은 10-31 에 모두 GPU 움직임으로 바꿨다
  wrap.addEventListener('scroll', () => {
    cull()
    wrap.classList.add('panning')
    window.clearTimeout(panT)
    panT = window.setTimeout(() => { wrap.classList.remove('panning'); retier() }, P.realm.mapPanRestMs) // 다 밀고 나면 보이는 고을 수로 단계를 다시
  }, { passive: true })

  wrap.addEventListener('wheel', (ev) => {
    if (map() === null) return
    ev.preventDefault()
    const rect = wrap.getBoundingClientRect()
    liveStart(ev.clientX - rect.left, ev.clientY - rect.top)
    if (live !== null) liveSet(live.s * Math.exp(-ev.deltaY * 0.0015), 0, 0)
    window.clearTimeout(commitTimer)
    commitTimer = window.setTimeout(commit, COMMIT_MS)
  }, { passive: false })

  // 손가락 둘 — 벌린 만큼 (손가락 사이 가운데가 움직이면 지도도 따라 옮긴다)
  // 칸의 화면 자리는 손가락을 댈 때 한 번만 잰다 — touchmove 마다 재면 방금 바꾼 transform 때문에 스타일 계산을 그 자리에서 강제했다
  let pinch: { d: number; l: number; t: number } | null = null
  const dist = (t: TouchList): number => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY)
  const mid = (t: TouchList, l: number, top: number): readonly [number, number] =>
    [(t[0]!.clientX + t[1]!.clientX) / 2 - l, (t[0]!.clientY + t[1]!.clientY) / 2 - top]
  wrap.addEventListener('touchstart', (ev) => {
    if (ev.touches.length !== 2) return
    commit()
    const rect = wrap.getBoundingClientRect()
    pinch = { d: dist(ev.touches), l: rect.left, t: rect.top }
    const [cx, cy] = mid(ev.touches, pinch.l, pinch.t)
    liveStart(cx, cy)
  }, { passive: true })
  wrap.addEventListener('touchmove', (ev) => {
    if (pinch === null || live === null || ev.touches.length !== 2) return
    ev.preventDefault()
    const [cx, cy] = mid(ev.touches, pinch.l, pinch.t)
    moved = true
    movedAt = performance.now()
    liveSet(dist(ev.touches) / pinch.d, cx - live.cx0, cy - live.cy0)
  }, { passive: false })
  const pinchEnd = (ev: TouchEvent): void => {
    if (ev.touches.length >= 2 || pinch === null) return
    pinch = null
    commit()
  }
  wrap.addEventListener('touchend', pinchEnd, { passive: true })
  wrap.addEventListener('touchcancel', pinchEnd, { passive: true })

  // 마우스로 끌기 — 터치는 브라우저가 스크롤한다
  let drag: { x: number; y: number; sl: number; st: number } | null = null
  wrap.addEventListener('pointerdown', (ev) => {
    moved = false
    if (ev.pointerType !== 'mouse' || ev.button !== 0) return
    drag = { x: ev.clientX, y: ev.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop }
  })
  wrap.addEventListener('pointermove', (ev) => {
    if (drag === null) return
    const dx = ev.clientX - drag.x
    const dy = ev.clientY - drag.y
    if (!moved && Math.hypot(dx, dy) < DRAG_PX) return
    moved = true
    movedAt = performance.now()
    wrap.classList.add('dragging')
    wrap.scrollLeft = drag.sl - dx
    wrap.scrollTop = drag.st - dy
  })
  const end = (): void => {
    drag = null
    wrap.classList.remove('dragging')
  }
  wrap.addEventListener('pointerup', end)
  wrap.addEventListener('pointerleave', end)
  wrap.addEventListener('pointercancel', end)

  /** 창 크기 · 폰 방향이 바뀌었다: 보던 땅을 가운데에, 바탕 배율에 견준 크기도 그대로 */
  function refit(): void {
    const m = map()
    const was = seat
    if (m === null || was === null || z === 0) return
    const cw = wrap.clientWidth
    const ch = wrap.clientHeight
    if (cw <= 0 || ch <= 0 || (was.w === cw && was.h === ch)) return
    if (live !== null) { window.clearTimeout(commitTimer); live = null; m.style.transform = ''; m.style.transformOrigin = ''; m.style.willChange = '' }
    z = clamp((z * baseZ()) / was.base)
    seat = null
    paintZ()
    const [ox, oy] = off()
    wrap.scrollLeft = was.x * m.offsetWidth + ox - cw / 2
    wrap.scrollTop = was.y * m.offsetHeight + oy - ch / 2
    retier()
    onRefit?.()
  }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(refit).observe(wrap)

  // OS의 키 반복 지연 대신 화면 시계로 움직인다. 짧은 탭도 한 번은 이동한다.
  const held = new Set<keyof typeof KEY_PAN>()
  let frame = 0, last = 0, vx = 0, vy = 0, rx = 0, ry = 0
  function stopPan(): void {
    cancelAnimationFrame(frame)
    held.clear()
    frame = last = vx = vy = rx = ry = 0
  }
  function canPan(): boolean {
    return wrap.isConnected && map() !== null && drag === null && pinch === null &&
      !wrap.closest('.choosing, .sheet-open, .modal-open') &&
      !document.querySelector('#bootcards, #ktrailer, #splash:not(.out), iframe[data-campaign]:not([hidden]), .duelhow, .guidebox, .duelx') &&
      !document.activeElement?.closest('input, textarea, select, [contenteditable], [role="dialog"]') &&
      getComputedStyle(wrap).visibility === 'visible'
  }
  function panFrame(now: number): void {
    if (!canPan()) { stopPan(); return }
    const dt = Math.max(0, Math.min(0.033, (now - last) / 1000))
    last = now
    let x = 0, y = 0
    for (const code of held) { x += KEY_PAN[code][0]; y += KEY_PAN[code][1] }
    const speed = 650 / Math.max(1, Math.hypot(x, y))
    const k = 1 - Math.exp(-dt * (held.size ? 18 : 26))
    vx += (x * speed - vx) * k
    vy += (y * speed - vy) * k
    rx += vx * dt; ry += vy * dt
    const dx = Math.round(rx), dy = Math.round(ry)
    rx -= dx; ry -= dy
    if (dx || dy) wrap.scrollBy(dx, dy)
    if (!held.size && Math.hypot(vx, vy) < 8) { stopPan(); return }
    frame = requestAnimationFrame(panFrame)
  }
  window.addEventListener('keydown', (ev) => {
    if (!Object.hasOwn(KEY_PAN, ev.code) || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing || !canPan()) return
    ev.preventDefault()
    if (ev.repeat) return
    if (live !== null) commit()
    const code = ev.code as keyof typeof KEY_PAN
    if (!held.size) {
      // 감속 중에 다시 짧게 눌러도 입력이 한 프레임 사이에서 사라지지 않게 한다.
      vx = KEY_PAN[code][0] * 250; vy = KEY_PAN[code][1] * 250
    }
    held.add(code)
    if (!frame) {
      last = performance.now()
      frame = requestAnimationFrame(panFrame)
    }
  })
  window.addEventListener('keyup', (ev) => held.delete(ev.code as keyof typeof KEY_PAN), true)
  window.addEventListener('blur', stopPan)
  document.addEventListener('visibilitychange', stopPan)
  wrap.addEventListener('pointerdown', stopPan)
  wrap.addEventListener('wheel', stopPan)

  return {
    apply(keep) {
      // 손짓 도중 지도를 다시 그렸으면 늘리던 것은 버린다 (새 지도엔 transform 이 없다)
      if (live !== null) { window.clearTimeout(commitTimer); live = null }
      const region = map()?.dataset["region"] ?? ''
      if (z === 0 || region !== zFor) z = Math.max(cover(), minZ())
      zFor = region
      z = clamp(z)
      if (keep === undefined) seat = null // 처음 깐 판: 곧 우리 국읍으로 굴린다
      paintZ(keep)
    },
    step(dir) {
      commit()
      // 칸 가운데를 축으로 STEP_MS 동안 GPU 로 늘린 뒤 한 번 굳힌다 (숨은 탭이면 바로 굳힌다 — 규칙 4)
      const to = clamp(dir > 0 ? z * STEP : z / STEP) / z
      if (to === 1) return
      if (document.hidden) { zoomAt(z * to, wrap.clientWidth / 2, wrap.clientHeight / 2); return }
      liveStart(wrap.clientWidth / 2, wrap.clientHeight / 2)
      const t0 = performance.now()
      const tick = (now: number): void => {
        if (live === null) return
        const k = Math.min(1, (now - t0) / STEP_MS)
        const e = 1 - (1 - k) * (1 - k) * (1 - k)
        liveSet(1 + (to - 1) * e, 0, 0)
        if (k < 1 && !document.hidden) requestAnimationFrame(tick)
        else commit()
      }
      requestAnimationFrame(tick)
    },
    dragged: () => moved && performance.now() - movedAt < DRAG_HOLD_MS,
  }
}
