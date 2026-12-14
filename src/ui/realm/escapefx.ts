/**
 * 놓침 연출 — 사로잡지 못한 판 (형 12-14 「사로잡기 성공연출 실패연출 따로 둬야」). 성공(capturefx.ts)과 처음부터 끝까지 다르다.
 * 성공은 줄이 몸을 세 번 감고 꿇리는 느리고 무거운 장면 · 놓침은 빠르고 차갑다:
 * 오랏줄이 날아든다 → 적장이 무기를 휘둘러 허공에서 잘라 낸다(흰 금 · 멈춤) → 두 동강 난 줄이 떨어지고
 * → 적장은 돌아서서 화면 밖으로 달아나고 우리 장수가 몇 걸음 쫓다 멈춘다 → 빈 들판 위로 결과 글.
 * 그림은 모두 있는 것(띠 · 싸움터 바탕 · 먼지). 줄과 금, 찬 빛깔만 코드가 그린다. 숫자는 P.realm.escapeFx.
 */
import { P } from '../../tune/params.ts'
import { cellXY, clamp01, drawRope, ease, hash, loadImg, measure, sheetGeo, toSheet, type CapFxCast, type CapFxHooks, type Measure, type Sheet, type XY } from './capturefx.ts'

const WALK = 4, WALK_N = 8, ATTACK = 12, ATTACK_N = 6

interface Actor { readonly s: Sheet; readonly m: Measure; readonly sc: number; readonly x: number; readonly px: number }

export function playEscapeFx(host: HTMLElement, cast: CapFxCast, hooks: CapFxHooks, cardNow: () => void): () => void {
  const C = P.realm.escapeFx, B = P.realm.captureFx
  const el = document.createElement('div')
  el.className = 'capfx'
  el.setAttribute('role', 'presentation')
  el.style.setProperty('--fo', `${B.fadeS}s`)
  el.innerHTML = '<canvas></canvas>'
  host.appendChild(el)
  const cv = el.querySelector('canvas')!, g = cv.getContext('2d')
  const fg = sheetGeo(cast.art, cast.foe.file), ug = cast.us !== null ? sheetGeo(cast.art, cast.us.file) : null
  const foeImg = loadImg(fg.src), usImg = ug !== null ? loadImg(ug.src) : null, bgImg = loadImg(cast.bg), dustImg = loadImg(`${cast.art}fx/dust.png`)
  let raf = 0, last = -1, waited = 0, t = 0, carded = false, gone = false
  const card = (): void => { if (!carded) { carded = true; cardNow() } }
  const remove = (): void => { if (gone) return; gone = true; cancelAnimationFrame(raf); el.remove() }
  el.addEventListener('click', (e) => { e.stopPropagation(); remove(); card() })
  if (g === null) { remove(); card(); return remove }

  // ── 시간표 (초): 던짐 → 베어 끊음(멈춤) → 돌아섬 → 달아남 ──
  const cutAt = C.throwAt + C.throwS, stopEnd = cutAt + C.stopS, runAt = stopEnd + C.turnS, cardAt = runAt + C.runS
  const vis = (x: number): number => (x < cutAt ? x : x < stopEnd ? cutAt : x - C.stopS)
  const runV = runAt - C.stopS

  let W = 0, H = 0, dpr = 1, foe: Actor | null = null, us: Actor | null = null, ready = false
  const actor = (img: HTMLImageElement, geo: ReturnType<typeof sheetGeo>, body: number, share: number, x: number): Actor => {
    const s = toSheet(img, geo), px = Math.min(H * share, W * B.maxBodyW)
    return { s, m: measure(s, 0, body), sc: px / (s.ch * body), x: W * x, px }
  }
  const layout = (): void => {
    W = Math.max(1, el.clientWidth); H = Math.max(1, el.clientHeight)
    dpr = Math.min(hooks.low ? 1 : 2, window.devicePixelRatio || 1)
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    foe = actor(foeImg, fg, cast.foe.body, C.bodyH, C.foeX)
    us = usImg !== null && ug !== null && cast.us !== null ? actor(usImg, ug, cast.us.body, C.bodyH, C.usX) : null
  }
  const ground = (): number => H * C.groundY
  /** 달아난 거리 — 처음엔 무겁게 차고 나가 점점 빨라진다 */
  const ran = (tv: number): number => { const u = Math.max(0, tv - runV); return u <= 0 ? 0 : W * C.runSpeed * u * u / (u + 0.25) }
  const chase = (tv: number): number => (us === null ? 0 : us.px * C.chase * ease((tv - runV - 0.1) / C.chaseS))

  const put = (a: Actor, cell: number, x: number, right: boolean, alpha: number): void => {
    const [sx, sy] = cellXY(a.s, cell)
    g.save(); g.globalAlpha = 0.42 * alpha; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, ground() + 2, a.px * 0.2, a.px * 0.035, 0, 0, Math.PI * 2); g.fill()
    g.globalAlpha = alpha; g.translate(x, ground()); g.scale(right ? a.sc : -a.sc, a.sc)
    g.drawImage(a.s.img, sx, sy, a.s.cw, a.s.ch, -a.m.cx, -a.m.feet, a.s.cw, a.s.ch)
    g.restore()
  }
  const dust = (x: number, y: number, r: number, alpha: number, spin: number): void => {
    if (alpha <= 0 || !dustImg.complete || dustImg.naturalWidth === 0) return
    g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(spin); g.drawImage(dustImg, -r, -r, r * 2, r * 2); g.restore()
  }

  const draw = (tv: number, real: number): void => {
    const f = foe!, gy = ground(), inA = clamp01(tv / 0.2)
    const jolt = real >= cutAt && !hooks.low ? Math.exp(-9 * (real - cutAt)) * C.shakePx * (H / 1080) : 0
    g.setTransform(dpr, 0, 0, dpr, dpr * jolt * Math.sin(real * 90), dpr * jolt * Math.cos(real * 71))
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
    // 달아나는 쪽으로 화면이 조금 따라간다 (바탕은 덜)
    const pan = W * C.pan * ease((tv - runV) / C.runS)
    if (bgImg.naturalWidth > 0) {
      const s = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight) * 1.12, bw = bgImg.naturalWidth * s, bh = bgImg.naturalHeight * s
      g.drawImage(bgImg, (W - bw) / 2 - pan * 0.5, (H - bh) / 2, bw, bh)
    }
    // 차고 흐린 빛 — 성공의 따뜻한 금빛과 첫눈에 갈리게
    g.fillStyle = `rgba(24,38,58,${C.cold})`; g.fillRect(-40, -40, W + 80, H + 80)

    const fx = f.x + ran(tv) - pan, ux = us === null ? 0 : us.x + chase(tv) - pan
    const rw = Math.max(B.ropeW * f.px, B.ropeMinPx)
    const A: XY = us === null ? { x: -W * 0.05, y: H * 0.3 } : { x: ux + B.handX * us.px, y: gy - B.handY * us.px }
    const hitP: XY = { x: f.x - f.px * C.cutGap, y: gy - f.px * 0.62 }
    const arc = (from: XY, to: XY, lift: number, n = 16): XY[] => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u - 4 * u * (1 - u) * lift } })

    const u = clamp01((tv - C.throwAt) / C.throwS)
    if (tv >= C.throwAt && tv < cutAt) {
      // 날아드는 올가미
      const tip: XY = { x: A.x + (hitP.x - A.x) * u, y: A.y + (hitP.y - A.y) * u - 4 * u * (1 - u) * H * 0.12 }
      drawRope(g, arc(A, tip, H * 0.05 * u), rw)
      g.save(); g.translate(tip.x, tip.y); g.rotate(real * 15)
      drawRope(g, Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI * 2; return { x: Math.cos(a) * f.px * 0.1, y: Math.sin(a) * f.px * 0.055 } }), rw * 0.9)
      g.restore()
    } else if (tv >= cutAt) {
      // 두 동강 — 우리 쪽 토막은 손에서 늘어지고, 잘린 올가미는 돌며 떨어진다
      const s = tv - cutAt, drop = Math.min(1, s / 0.34), k = drop * drop
      drawRope(g, arc(A, { x: hitP.x + (A.x + f.px * 0.5 - hitP.x) * k, y: hitP.y + (gy - 3 - hitP.y) * k }, -H * 0.03 * (1 - k)), rw)
      for (let i = 0; i < 3; i++) {
        const d = Math.min(1, s / (0.4 + i * 0.07)), x = hitP.x + f.px * (0.06 + i * 0.1) * d * 2 - pan, y = Math.min(gy - 2, hitP.y - f.px * 0.5 * d * (1 - d) * 4 * hash(i, 3) + (gy - hitP.y) * d * d), a = s < 0.5 ? s * (7 + i * 3) : (7 + i * 3) * 0.5, r = f.px * (0.07 + 0.03 * hash(i, 1))
        drawRope(g, [-1, -0.4, 0.3, 1].map(q => ({ x: x + q * r * Math.cos(a), y: y + q * r * Math.sin(a) * (d >= 1 ? 0.12 : 1) - (1 - q * q) * r * 0.3 })), rw * 0.9)
      }
    }

    // 우리 장수 — 던지고(서기), 끊기면 쫓아 나가다 멈춘다
    if (us !== null) {
      const going = tv > runV + 0.1 && tv < runV + 0.1 + C.chaseS
      put(us, going ? WALK + Math.floor(tv / C.usStepS) % WALK_N : Math.floor(tv / B.idleCellS) % 4, ux, true, inA)
    }
    // 적장 — 맞춰 휘두른다 → 돌아서 달아난다
    {
      const swingFrom = cutAt - C.swingS, swing = clamp01((tv - swingFrom) / (C.swingS * 1.6))
      const cell = tv >= runV ? WALK + Math.floor((tv - runV) / C.runStepS) % WALK_N
        : tv >= swingFrom && swing < 1 ? ATTACK + Math.min(ATTACK_N - 1, Math.floor(swing * ATTACK_N)) : Math.floor(tv / B.idleCellS) % 4
      if (tv >= runV && !hooks.low) for (let i = 1; i <= 2; i++) if (ran(tv) > f.px * 0.5) put(f, cell, fx - f.px * 0.16 * i, true, 0.14) // 빠르기 잔상
      put(f, cell, fx, tv >= runV, inA)
    }
    // 발밑에서 이는 먼지 — 한 걸음에 하나씩 뒤에 남는다
    const n = hooks.low ? 5 : 10
    for (let i = 0; i < n; i++) {
      const born = runV + i * C.runStepS * 1.6, a = tv - born
      if (a < 0 || a > 0.7) continue
      dust(f.x + ran(born) - f.px * 0.1 - pan, gy - f.px * (0.02 + a * 0.12), f.px * (0.07 + a * 0.2), 0.6 * (1 - a / 0.7), hash(i, 5) * 6)
    }

    // 베는 순간의 흰 금 · 짧은 번쩍
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const c = real - cutAt
    if (c >= 0 && c < C.slashS) {
      const k = c / C.slashS, grow = ease(k * 2.4), L = f.px * 0.95, dx = -0.62, dy = 0.78, w = f.px * 0.05 * (1 - k)
      g.save(); g.translate(hitP.x, hitP.y); g.globalAlpha = 1 - k * k; g.fillStyle = '#f4fbff'
      g.beginPath(); g.moveTo(-dx * L * grow, -dy * L * grow); g.lineTo(-dy * w, dx * w); g.lineTo(dx * L * grow, dy * L * grow); g.lineTo(dy * w, -dx * w); g.closePath(); g.fill(); g.restore()
      if (c < 0.09) { g.fillStyle = `rgba(226,240,255,${(0.4 * (1 - c / 0.09)).toFixed(3)})`; g.fillRect(0, 0, W, H) }
    }
    const R = Math.hypot(W, H) / 2, vg = g.createRadialGradient(W * 0.5, H * 0.55, R * 0.5, W * 0.5, H * 0.55, R * 1.05)
    vg.addColorStop(0, 'rgba(4,10,20,0)'); vg.addColorStop(1, 'rgba(4,10,20,.72)')
    g.fillStyle = vg; g.fillRect(0, 0, W, H)
  }

  const fired = new Set<string>()
  const cue = (key: string, at: number, f: () => void): void => { if (t >= at && !fired.has(key)) { fired.add(key); f() } }
  const frame = (now: number): void => {
    if (gone) return
    const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    if (!ready) {
      waited += dt
      const ok = (im: HTMLImageElement | null): boolean => im === null || (im.complete && im.naturalWidth > 0)
      if (ok(foeImg) && ok(usImg) && ok(bgImg)) { ready = true; layout() }
      else if (waited > B.loadMaxS || (foeImg.complete && foeImg.naturalWidth === 0)) { remove(); card(); return }
      raf = requestAnimationFrame(frame)
      return
    }
    if (el.clientWidth !== W || el.clientHeight !== H) layout()
    t += dt
    cue('throw', C.throwAt, () => hooks.sound('throw', 0))
    cue('cut', cutAt, () => { hooks.sound('break', 0); hooks.buzz([70]) })
    draw(vis(t), t)
    if (t >= cardAt && !carded) { card(); el.classList.add('out') }
    if (t >= cardAt + B.fadeS + 0.05) { remove(); return }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return remove
}
