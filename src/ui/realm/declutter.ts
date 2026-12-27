/**
 * 지도 글씨 자리 잡기 (형: "여전히 텍스트가 확대 했을때 장수밑 군사숫자와 겹친다던가 하는 문제가있음") —
 *
 * mapview.placeLabels 는 그리기 전에 글씨 크기를 어림해 자리를 잡는다. 확대하면 글씨·말에 위 끝(clamp)이 걸려
 * 어림과 실제가 어긋나고, 이름이 고을에서 멀어지거나 말·숫자와 겹친다. 그래서 그린 뒤 **실제 자리를 재서** 다시 둔다:
 * 이름마다 제 고을 그림의 실제 테두리 아래에 붙인다. 걸리면 더 아래로만 내리고(옆·위로는 안 간다 · 형 10-31), 그래도 걸리면 덜 중요한 이름은 숨긴다.
 * 장애물 = 우리 군대 말(얼굴·숫자) · 고을 그림 · 깃발 · 군세 칩 · 갈 곳 칩, 그리고 먼저 자리 잡은 이름 (도읍이 먼저).
 * 지도를 다시 그렸을 때와 배율이 바뀌었을 때 한 번씩 (rAF 하나 — 보이는 탭에서만 돈다).
 */

import { P } from '../../tune/params.ts'

interface Box { l: number; t: number; r: number; b: number }

const box = (e: Element): Box => {
  const r = e.getBoundingClientRect()
  return { l: r.left, t: r.top, r: r.right, b: r.bottom }
}
const hit = (a: Box, b: Box, pad: number): boolean => a.l < b.r + pad && a.r + pad > b.l && a.t < b.b + pad && a.b + pad > b.t

/** 걸리면 안 되는 것들 — 이름 말고 지도 위의 기호 (군대 숫자 칸 .tok b 는 따로 센다) */
const OBST = '.tok img, .nd img.st, .nd .thr, .nd .men, .ndo .tchip'

export function declutter(map: HTMLElement): void {
  const named = nations(map)
  const labels = [...map.querySelectorAll<HTMLElement>('.lbs .lb')]
  if (labels.length === 0) return
  // 읽기를 모두 먼저 — 예전엔 이름 하나 옮길 때마다 다음 이름을 재며 배치를 통째로 다시 해(이름 수만큼) 확대·축소가 끝날 때 폰 4배 느림에서
  // 수백 ms 멈췄다 (형 10-31 "확대 축소 버벅" · tools/realm-zoomperf.ts). 글씨 상자의 크기는 자리와 상관없다(한 줄 · nowrap) — 쓰기 전에 재도 같다
  const mr = map.getBoundingClientRect()
  if (mr.width <= 0) return
  // 군대 숫자 칸 밑은 이름표의 금테(그림자)만큼 더 비운다 — 칸 아래쪽의 사기 막대를 테가 덮지 않게 · 닿는 때를 적은 딱지도 글이라 덮지 않는다
  const men = [...map.querySelectorAll('.tok b, .toks.mv .mvtag')].map(box).filter((b) => b.r > b.l && b.b > b.t).map((b) => ({ ...b, b: b.b + P.realm.mapLabelRimPx }))
  const obst = [...[...map.querySelectorAll(OBST)].map(box).filter((b) => b.r > b.l && b.b > b.t), ...men, ...named]
  const lords = [...map.querySelectorAll('.nd.mycap .gov.lord')].map(box).filter((b) => b.r > b.l && b.b > b.t)
  const icons = new Map<string, Box>()
  for (const nd of map.querySelectorAll<HTMLElement>('.nd[data-node]')) {
    const id = nd.dataset['node'] ?? ''
    const im = icons.has(id) ? null : nd.querySelector('img.st')
    if (im !== null) icons.set(id, box(im))
  }
  // 먼저 자리를 잡는 차례 — 도읍(별) · 우리 고을 · 여느 고을 · 주인 없는 땅 (지도 글씨의 위계 — GAP M1)
  // 도읍(우리 도읍이 맨 먼저)은 제 고을 바로 아래를 지키고 나머지가 비켜난다 (형 12-14) · 그다음이 고른 고을 · 위협받는 고을(.lkeep) — 숨지 않는다 (FOCUS G)
  const rank = (l: HTMLElement): number => (l.querySelector('.star') !== null ? (l.classList.contains('me') ? -2 : -1) : l.classList.contains('lkeep') ? 0 : l.classList.contains('me') ? 1 : l.classList.contains('k-free') ? 3 : 2)
  const items = labels.map((l) => ({ l, r: rank(l), b0: box(l), ic: icons.get(l.dataset['n'] ?? '') }))
  items.sort((a, b) => a.r - b.r)
  const placed: Box[] = []
  const writes: Array<() => void> = []
  for (const { l, r: rk, b0, ic } of items) {
    const w = b0.r - b0.l
    const h = b0.b - b0.t
    if (ic === undefined || w <= 0 || h <= 0) continue
    const cx = (ic.l + ic.r) / 2
    // 후보 — 이름 상자의 왼쪽 위 (화면 좌표) · 늘 고을 아래, 걸리면 더 아래로만 (형 10-31: "왼쪽 갔다 위로 갔다 오른쪽 갔다 정신 사나움")
    const tries: Array<[number, number]> = [
      [cx - w / 2, ic.b + 1], // 아래
      [cx - w / 2, ic.b + h * 0.9], // 더 아래 (말 숫자 밑)
      [cx - w / 2, ic.b + h * 1.9], // 한 줄 더 아래
    ]
    // 그 밑에 걸린 것(군대 숫자 칸 등)을 모두 지난 바로 아래 — 숫자와 사기를 덮지 않게 (형 12-14)
    const under = obst.filter((o) => o.l < cx + w / 2 && o.r > cx - w / 2 && o.t < ic.b + h * 1.9 && o.b > ic.b).reduce((y, o) => Math.max(y, o.b), ic.b)
    tries.push([cx - w / 2, under + 1])
    tries.sort((a, b) => a[1] - b[1])
    const at = ([x, y]: readonly [number, number]): Box => ({ l: x, t: y, r: x + w, b: y + h })
    // 빈 데가 없을 때도 군대 숫자(와 그 안의 사기)와 먼저 놓인 이름만은 덮지 않는다 — 걸린 것을 하나씩 지나 내려간 첫 자리
    // 도읍은 남의 숫자 칸 위 테두리에 살짝 닿는 것까지는 참는다 — 한두 점 때문에 이웃 고을 밑까지 내려가지 않게 (숫자와 사기는 칸 안쪽이라 그대로 보인다)
    const lip = rk < 0 ? P.realm.mapLabelRimPx : 0
    const walls = [...men.map((o) => ({ ...o, t: o.t + lip })), ...named, ...placed.map((o) => ({ ...o, t: o.t - 2, b: o.b + 1 }))]
    let free = ic.b + 1
    for (let o: Box | undefined; (o = walls.find((q) => hit(at([cx - w / 2, free]), q, 0))) !== undefined;) free = o.b + 1
    let pick: readonly [number, number] = [cx - w / 2, free]
    // 도읍 이름은 남의 고을 그림을 피하느라 내려가지 않는다 — 내려가면 이웃 고을 이름처럼 읽힌다
    let found = rk < 0
    for (const [x, y] of found ? [] : tries) {
      const b = at([x, y])
      if (obst.some((o) => hit(b, o, 0)) || placed.some((o) => hit(b, o, 2))) continue
      pick = [x, y]
      found = true
      break
    }
    // 빈 데가 없으면 덜 중요한 이름은 숨긴다 — 가까이 보면 다시 뜬다 (CK3·지도 그리기의 글씨 위계). 도읍·우리 고을은 늘 남는다
    // 가까이가 아니면 우리 고을 이름도 겹치면 숨긴다 — 큰 나라는 이름표가 거의 다 우리 고을이라 아무것도 안 걸러졌다 (형 11-04 "아직도 너무 어지럽다")
    const crowd = !found && rk >= (map.dataset['zl'] === 'near' ? 2 : 1)
    if (crowd) { writes.push(() => l.classList.add('crowd')); continue }
    // 이웃 고을 이름이 우리 군주 얼굴을 가리면 제 고을 그림 아랫도리로 조금만 올라선다 (반 넘게는 안 올라간다)
    const face = rk === -2 ? undefined : lords.find((q) => hit(at(pick), q, 0))
    if (face !== undefined) {
      const up = face.t - h - 1
      if (up >= (ic.t + ic.b) / 2 && !walls.some((q) => hit(at([pick[0], up]), q, 0))) pick = [pick[0], up]
    }
    // .lb 는 translateX(-50%) 로 가운데를 맞춘다 — left 는 상자 가운데
    const left = `${(((pick[0] + w / 2) - mr.left) / mr.width * 100).toFixed(3)}%`
    const top = `${((pick[1] - mr.top) / mr.height * 100).toFixed(3)}%`
    writes.push(() => { l.classList.remove('crowd'); l.style.left = left; l.style.top = top })
    placed.push({ l: pick[0], t: pick[1], r: pick[0] + w, b: pick[1] + h })
  }
  // 쓰기는 끝에 한꺼번에 — 배치는 다음 그리기에서 한 번만
  for (const f of writes) f()
}

/**
 * 멀리 볼 때의 나라 이름 (FOCUS G) — 겹치면 덜 중요한 쪽(우리 나라가 먼저, 그다음 본 땅이 넓은 나라)을 숨긴다.
 * 군대 말·숫자에 걸리면 위아래로 가장 조금만 비켜선다 (형 12-14). 돌려주는 값은 보이는 이름들의 자리.
 * 감춘 단계(중간·가까이)에서는 상자가 없어 아무것도 안 한다 — 멀리로 바뀔 때 배율이 바뀌어 다시 불린다
 */
function nations(map: HTMLElement): Box[] {
  const els = [...map.querySelectorAll<HTMLElement>('.nnms .nnm')]
  const toks = [...map.querySelectorAll('.tok img, .tok b')].map(box).filter((b) => b.r > b.l && b.b > b.t)
  const items = els.map((e) => {
    const was = parseFloat(e.style.translate.split(' ')[1] ?? '') || 0 // 지난번에 비킨 만큼은 빼고 본디 자리에서 다시 잰다
    const b = box(e)
    const at = (dy: number): Box => ({ ...b, t: b.t - was + dy, b: b.b - was + dy })
    const clear = (dy: number): boolean => !toks.some((o) => hit(at(dy), o, 0))
    const o0 = at(0)
    const far = (b.b - b.t) * P.realm.mapNationNudge
    const dy = [0, ...toks.flatMap((o) => [o.b + 1 - o0.t, o.t - 1 - o0.b])].filter((v) => Math.abs(v) <= far).sort((p, q) => Math.abs(p) - Math.abs(q)).find(clear) ?? 0
    return { e, w: Number(e.dataset['w']) || 0, b: at(dy), dy }
  }).filter((q) => q.b.r > q.b.l && q.b.b > q.b.t)
  items.sort((a, b) => b.w - a.w)
  const placed: Box[] = []
  const hide: HTMLElement[] = []
  const show: HTMLElement[] = []
  for (const q of items) {
    if (placed.some((o) => hit(q.b, o, 2))) { hide.push(q.e); continue }
    placed.push(q.b)
    show.push(q.e)
  }
  for (const e of hide) e.classList.add('crowd')
  for (const e of show) e.classList.remove('crowd')
  for (const { e, dy } of items) e.style.translate = dy === 0 ? '' : `0 ${dy.toFixed(1)}px`
  return placed
}

/** 한 프레임 뒤에 한 번 — 그 사이 여러 번 불러도 한 번만 돈다 */
export function declutterSoon(wrap: HTMLElement): void {
  const w = wrap as HTMLElement & { _dc?: number | undefined }
  if (w._dc !== undefined) return
  w._dc = requestAnimationFrame(() => {
    w._dc = undefined
    const m = wrap.querySelector<HTMLElement>('.map')
    if (m !== null) declutter(m)
  })
}
