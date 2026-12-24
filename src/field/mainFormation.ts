/**
 * 군대 편성 판 (시험판 lab.html · docs/realm/battle-study/62-army-formation.md) — 전투 전에 자리 넷(방패 · 창 · 활 · 기병)에 장수를 보석처럼 끼운다.
 * DOM 이다. 판(sim)을 모른다 — 셈은 formation.ts 가 하고 여기서는 읽어 보여 주기만 한다.
 * 끌기 없이 누름만: 자리를 누르면 그 자리가 끼울 자리가 되고(차 있으면 뺀다) · 장수 얼굴을 누르면 끼울 자리에 앉는다(앉은 장수를 누르면 빠진다).
 * 같은 결 둘이 이웃하면 두 자리 사이로 번개 줄이 흐른다 — 캔버스에 낱낱의 가닥으로 그린다 (가려진 탭 · 닫힌 판 · 이어진 곳이 없을 때는 돌지 않는다).
 * 판 · 띠 · 단추 · 둥근 테는 게임 그림(public/realm/ui) 그대로.
 */
import { t, type Key } from '../i18n/index.ts'
import { P } from '../tune/params.ts'
import { FORM_HEROES, FORM_KINDS, FORM_NEED, FORM_SLOTS, formNextFree, formPct, formSeat, formToggle, formationOf, type FormKind, type FormPick } from './formation.ts'

export interface FormBoard {
  /** 판을 연다 (전투 전 준비 화면마다) */
  open(): void
  isOpen(): boolean
  pick(): FormPick
}

const B = import.meta.env.BASE_URL
/** 병종 그림 — 파일 이름을 통째로 적는다 (사이트 판이 이름 적힌 그림만 싣는다) */
const UNIT: Readonly<Record<FormKind, string>> = {
  shield: 'realm/icon/unit-shield-wall.png', spear: 'realm/icon/unit-spear.png', bow: 'realm/icon/unit-archer.png', horse: 'realm/icon/unit-buyeo-cavalry.png',
}
/** 장수 이름 글자를 줄이는 아래 끝 (px) */
const NAME_MIN_PX = 8
const pctOff = (permille: number): number => Math.round((1000 - permille) / 10)

const CSS = `
#fmn{position:absolute;inset:0;z-index:7;display:flex;flex-direction:column;align-items:center;gap:4px;box-sizing:border-box;padding:6px calc(10px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) 44px;background:#0b0d10f2;color:#f3ecd8;font-size:13px;word-break:keep-all;user-select:none;-webkit-user-select:none}
#fmn[hidden]{display:none}
#fmn button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.fmn-board{flex:1 1 auto;min-height:0;width:min(100%,920px);box-sizing:border-box;display:flex;flex-direction:column;gap:4px;padding:2px 8px 4px;border:14px solid transparent;border-image:url(${B}realm/ui/frame-panel.png?v=3) 118 / 14px stretch;background:#1f1710 padding-box}
.fmn-head{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:12px;height:26px;padding:0 14px;background:url(${B}realm/ui/bar.png) center / 100% 100% no-repeat}
.fmn-head b{font-size:15px;color:#ffd27a;letter-spacing:.08em}
.fmn-head span{font-size:11px;color:#f3ecd8c8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.fmn-slots{position:relative;flex:1 1 auto;min-height:0;display:grid;grid-template-columns:repeat(${FORM_SLOTS},1fr);gap:0 3.2%}
.fmn-slot{position:relative;min-width:0;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:6px 4px 7px;border:0;background:url(${B}realm/ui/card.png) center / 100% 100% no-repeat}
.fmn-unit{display:flex;align-items:center;gap:4px;max-width:100%;font-size:13px;color:#eedbae}
.fmn-unit img{width:clamp(26px,9vh,44px);height:clamp(26px,9vh,44px);object-fit:contain}
.fmn-sock{position:relative;flex:0 1 auto;height:clamp(50px,19vh,96px);aspect-ratio:1;box-sizing:border-box;border-radius:50%;border:solid transparent;border-width:clamp(8px,3.2vh,16px);background:url(${B}realm/ui/ring-portrait.png) center / 100% 100% no-repeat,#17110c;background-origin:border-box;overflow:hidden}
.fmn-sock img{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover;object-position:50% 22%;animation:fmn-in .28s cubic-bezier(.2,1.6,.4,1) both}
.fmn-slot.fmn-cur .fmn-sock{filter:drop-shadow(0 0 5px #ffd27a) drop-shadow(0 0 2px #ffd27a)}
.fmn-slot.fmn-cur .fmn-val{color:#ffd27a}
.fmn-val{min-height:1.3em;font-size:13px;font-weight:700;color:#f3ecd8aa;text-align:center;line-height:1.25}
.fmn-val.fmn-up{animation:fmn-pop .32s cubic-bezier(.2,1.6,.4,1) both}
.fmn-val.fmn-own{color:#ffe9a8}
.fmn-val.fmn-off{color:#f3ecd8c8}
.fmn-bolt{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.fmn-tag{position:absolute;transform:translate(-50%,-50%);padding:2px 12px;font-size:12px;font-weight:700;color:#fff7d6;white-space:nowrap;pointer-events:none;background:url(${B}realm/ui/bar.png) center / 100% 100% no-repeat;animation:fmn-pop .32s cubic-bezier(.2,1.6,.4,1) both}
.fmn-syn{flex:0 0 auto;display:grid;grid-template-columns:repeat(${FORM_SLOTS},1fr);gap:0 3.2%;font-size:12px}
.fmn-chip{display:flex;align-items:center;justify-content:center;gap:4px;min-width:0;color:#f3ecd899;white-space:nowrap}
.fmn-chip img{width:18px;height:18px;object-fit:contain;opacity:.6}
.fmn-chip.fmn-open{color:#ffe9a8;font-weight:700}
.fmn-chip.fmn-open img{opacity:1}
.fmn-note{flex:0 0 auto;min-height:1.3em;font-size:12px;line-height:1.3;text-align:center;color:#f3ecd8c8}
.fmn-note.fmn-open{color:#ffe9a8}
.fmn-heroes{flex:0 0 auto;display:grid;grid-template-columns:repeat(${FORM_SLOTS},1fr);gap:0 3.2%}
.fmn-grp{min-width:0;display:grid;grid-template-columns:repeat(3,1fr);gap:0 2px}
.fmn-hero{position:relative;min-width:0;display:flex;flex-direction:column;align-items:center;gap:1px;padding:0;border:0;background:none;font-size:11px;line-height:1.15}
.fmn-face{position:relative;width:clamp(38px,12.5vh,56px);aspect-ratio:1;box-sizing:border-box;border-radius:50%;border:solid transparent;border-width:clamp(6px,2vh,9px);background:url(${B}realm/ui/ring-portrait.png) center / 100% 100% no-repeat,#17110c;background-origin:border-box}
.fmn-face>img{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover;object-position:50% 22%}
.fmn-kind{position:absolute;right:-11px;bottom:-9px;width:26px;height:26px;object-fit:contain;pointer-events:none}
.fmn-hero b{width:100%;overflow:hidden;white-space:nowrap;text-align:center;font-weight:600;color:#f3ecd8}
.fmn-hero i{font-style:normal;color:#f3ecd8aa}
.fmn-hero.fmn-on b,.fmn-hero.fmn-on i{color:#ffd27a}
.fmn-hero.fmn-on .fmn-face>img{opacity:.45}
.fmn-hero.fmn-on .fmn-face::after{content:'✓';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;color:#ffd27a;text-shadow:0 1px 2px #000}
.fmn-go{flex:0 0 auto;min-width:240px;height:44px;padding:0 28px;border:solid transparent;border-width:12px 16px;border-image:url(${B}realm/ui/btn-dark.png) 30 35 fill / 12px 16px stretch;font-size:15px;font-weight:700;color:#f3ecd8!important;line-height:20px;white-space:nowrap}
.fmn-go.fmn-full{border-image-source:url(${B}realm/ui/btn-gold.png?v=2);color:#2a1606!important;text-shadow:1px 1px 0 #f7dc9a}
@media (max-width:720px){.fmn-hero{font-size:10px}.fmn-grp{gap:0}}
@keyframes fmn-in{0%{transform:scale(.4);opacity:0}100%{transform:none;opacity:1}}
@keyframes fmn-pop{0%{transform:translate(var(--fmn-x,0),var(--fmn-y,0)) scale(.6)}100%{transform:translate(var(--fmn-x,0),var(--fmn-y,0))}}
.fmn-tag{--fmn-x:-50%;--fmn-y:-50%}
@media (prefers-reduced-motion:reduce){.fmn-sock img,.fmn-val.fmn-up,.fmn-tag{animation:none}}
`

/** 번개 가닥의 마디 흩음 — 가벼운 굴림 (그림 전용 · 판과 상관없다) */
function scatter(seed: number): () => number {
  let x = (seed | 0) || 1
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 2001) / 1000 - 1 }
}

export function mountFormation(root: HTMLElement, first: FormPick, h: { onStart(pick: FormPick): void }): FormBoard {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const el = document.createElement('div'); el.id = 'fmn'; el.hidden = true
  el.innerHTML = `<div class="fmn-board"><div class="fmn-head"><b>${t('fmn.title')}</b><span>${t('fmn.hint')}</span></div><div class="fmn-slots"></div><div class="fmn-syn"></div><div class="fmn-note"></div><div class="fmn-heroes"></div></div><button type="button" class="fmn-go" data-act="go"></button>`
  root.append(el)
  const slotsEl = el.querySelector<HTMLElement>('.fmn-slots')!, synEl = el.querySelector<HTMLElement>('.fmn-syn')!, noteEl = el.querySelector<HTMLElement>('.fmn-note')!
  const heroesEl = el.querySelector<HTMLElement>('.fmn-heroes')!, goEl = el.querySelector<HTMLButtonElement>('.fmn-go')!
  const cv = document.createElement('canvas'); cv.className = 'fmn-bolt'; cv.setAttribute('aria-hidden', 'true')
  const ctx = cv.getContext('2d')
  const still = matchMedia('(prefers-reduced-motion: reduce)')

  let pick: FormPick = FORM_KINDS.map((_, i) => first[i] ?? null)
  let cur = formNextFree(pick)
  /** 방금 바뀐 자리 (값이 튀어 오른다) */
  let fresh = -1
  /** 이어진 쌍의 캔버스 안 끝점 (px) */
  let wires: { ax: number; ay: number; bx: number; by: number }[] = []
  let raf = 0, lastBolt = -Infinity, frame = 0

  const heroName = (id: string): string => t(`fmn.hero.${id}` as Key)
  const synNote = (k: FormKind): string => t(`fmn.syn.${k}.rule` as Key, { n: k === 'shield' ? pctOff(P.field.formWallArrowPermille) : pctOff(P.field.formSlowSpeedPermille), s: k === 'bow' ? P.field.formSlowSec : P.field.formAgainSec })

  function paint(): void {
    const r = formationOf(pick)
    slotsEl.replaceChildren(...FORM_KINDS.map((k, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = `fmn-slot${i === cur ? ' fmn-cur' : ''}`; b.dataset['slot'] = String(i)
      const seat = r.seats[i] ?? null
      b.setAttribute('aria-label', seat === null ? t('fmn.slot.empty', { kind: t(`fmn.kind.${k}` as Key) }) : t('fmn.slot.out', { name: heroName(seat.id) }))
      const val = seat === null ? t('fmn.empty') : t(`fmn.val.${k}` as Key, { n: r.pct[i]! })
      b.innerHTML = `<span class="fmn-unit"><img src="${B}${UNIT[k]}" alt="">${t(`fmn.kind.${k}` as Key)}</span><span class="fmn-sock">${seat === null ? '' : `<img src="${B}${seat.bust}" alt="">`}</span><span class="fmn-val${seat === null ? '' : seat.kind === k ? ' fmn-own' : ' fmn-off'}${i === fresh ? ' fmn-up' : ''}">${val}</span>`
      return b
    }), cv)
    synEl.innerHTML = FORM_KINDS.map(k => {
      const on = r.open.includes(k)
      return `<span class="fmn-chip${on ? ' fmn-open' : ''}"><img src="${B}${UNIT[k]}" alt="">${on ? t(`fmn.syn.${k}` as Key) : t('fmn.count', { kind: t(`fmn.kind.${k}` as Key), n: Math.min(FORM_NEED, r.count[k]), m: FORM_NEED })}</span>`
    }).join('')
    noteEl.className = `fmn-note${r.open.length > 0 ? ' fmn-open' : ''}`
    noteEl.textContent = r.open.length > 0 ? r.open.map(synNote).join(' · ') : t('fmn.note')
    // 장수는 결마다 셋씩, 제 결의 자리 바로 아래에 모여 선다
    heroesEl.innerHTML = FORM_KINDS.map(k => `<div class="fmn-grp">${FORM_HEROES.filter(x => x.kind === k).map(x => {
      const on = pick.includes(x.id), gain = cur >= 0 ? formPct(cur, x) : x.pow
      return `<button type="button" class="fmn-hero${on ? ' fmn-on' : ''}" data-hero="${x.id}" aria-pressed="${on}"><span class="fmn-face"><img src="${B}${x.bust}" alt=""><img class="fmn-kind" src="${B}${UNIT[x.kind]}" alt="${t(`fmn.kind.${x.kind}` as Key)}"></span><b>${heroName(x.id)}</b><i>+${on ? r.pct[pick.indexOf(x.id)]! : gain}%</i></button>`
    }).join('')}</div>`).join('')
    // 긴 이름(영어)은 칸에 들어갈 때까지 글자를 줄인다 (잘린 이름 · 말줄임표를 두지 않는다)
    for (const b of heroesEl.querySelectorAll<HTMLElement>('.fmn-hero b')) {
      if (b.scrollWidth <= b.clientWidth) continue
      const px = parseFloat(getComputedStyle(b).fontSize)
      b.style.fontSize = `${Math.max(NAME_MIN_PX, Math.floor(px * b.clientWidth / b.scrollWidth * 10) / 10)}px`
    }
    const full = r.seats.every(s => s !== null)
    goEl.className = `fmn-go${full ? ' fmn-full' : ''}`
    goEl.textContent = t(full ? 'fmn.go' : r.formation === null ? 'fmn.go.none' : 'fmn.go.part')
    // 열린 능력 이름표 — 이어진 두 자리 사이 한가운데
    measure(r.links)
    for (const [n, w] of wires.entries()) {
      const tag = document.createElement('span'); tag.className = 'fmn-tag'
      tag.textContent = t(`fmn.syn.${r.seats[r.links[n]![0]]!.kind}` as Key)
      tag.style.left = `${(w.ax + w.bx) / 2}px`; tag.style.top = `${(w.ay + w.by) / 2 - P.field.formBoltJitterPx - 14}px`
      slotsEl.append(tag)
    }
    fresh = -1
    lastBolt = -Infinity
    drawBolts(0)
    wake()
  }

  /** 이어진 자리 쌍의 둥근 테 가장자리를 캔버스 좌표로 잰다 */
  function measure(links: readonly (readonly [number, number])[]): void {
    const box = slotsEl.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1)
    const w = Math.max(1, Math.round(box.width * dpr)), hh = Math.max(1, Math.round(box.height * dpr))
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh }
    const socks = [...slotsEl.querySelectorAll<HTMLElement>('.fmn-sock')].map(s => s.getBoundingClientRect())
    wires = links.flatMap(([a, b]) => {
      const A = socks[a], Z = socks[b]
      if (A === undefined || Z === undefined || A.width === 0) return []
      return [{ ax: A.right - box.left - A.width * 0.08, ay: A.top + A.height / 2 - box.top, bx: Z.left - box.left + Z.width * 0.08, by: Z.top + Z.height / 2 - box.top }]
    })
  }

  /** 번개 — 줄마다 formBoltStrands 가닥 · 가닥마다 formBoltJoints 마디가 줄 밖으로 formBoltJitterPx 까지 꺾인다 · 모양은 formBoltMs 마다 바뀐다 */
  function drawBolts(now: number): void {
    if (ctx === null) return
    if (now - lastBolt < P.field.formBoltMs && lastBolt !== -Infinity) return
    lastBolt = now; frame++
    const dpr = cv.width / Math.max(1, slotsEl.getBoundingClientRect().width)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, cv.width, cv.height)
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    const joints = P.field.formBoltJoints, jit = P.field.formBoltJitterPx
    for (const [n, w] of wires.entries()) {
      const dx = w.bx - w.ax, dy = w.by - w.ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len
      for (let k = 0; k < P.field.formBoltStrands; k++) {
        const rnd = scatter((still.matches ? 1 : frame) * 7919 + n * 131 + k * 17 + 1)
        const pts: [number, number][] = [[w.ax, w.ay]]
        for (let j = 1; j < joints; j++) {
          // 두 끝은 테에 붙고 가운데로 갈수록 크게 꺾인다
          const f = j / joints, amp = jit * Math.sin(Math.PI * f) * (k === 0 ? 0.6 : 1), off = rnd() * amp
          pts.push([w.ax + dx * f + nx * off, w.ay + dy * f + ny * off])
        }
        pts.push([w.bx, w.by])
        const path = (): void => { ctx.beginPath(); ctx.moveTo(pts[0]![0], pts[0]![1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.stroke() }
        ctx.globalAlpha = k === 0 ? 0.6 : 0.35; ctx.strokeStyle = '#4fb4ff'; ctx.lineWidth = k === 0 ? 7 : 4; path()
        ctx.globalAlpha = k === 0 ? 1 : 0.85; ctx.strokeStyle = k === 0 ? '#fffdf0' : '#cfeeff'; ctx.lineWidth = k === 0 ? 2.4 : 1.3; path()
      }
      // 테에 닿는 두 끝의 불티
      ctx.globalAlpha = 1; ctx.fillStyle = '#fffdf0'
      for (const [x, y] of [[w.ax, w.ay], [w.bx, w.by]] as const) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill() }
    }
    ctx.globalAlpha = 1
  }
  const tick = (now: number): void => {
    raf = 0
    if (el.hidden || document.hidden || wires.length === 0 || still.matches) return
    drawBolts(now)
    raf = requestAnimationFrame(tick)
  }
  /** 번개가 흘러야 할 때만 rAF 를 건다 (가려진 탭 · 닫힌 판 · 이어진 곳 없음 · 움직임 줄이기면 안 건다) */
  function wake(): void {
    if (raf !== 0 || el.hidden || document.hidden || wires.length === 0 || still.matches) return
    raf = requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange', wake)
  addEventListener('resize', () => { if (!el.hidden) paint() })

  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null
    if (b === null) return
    if (b.dataset['act'] === 'go') { el.hidden = true; cancelAnimationFrame(raf); raf = 0; h.onStart(pick); return }
    const slot = b.dataset['slot'], hero = b.dataset['hero']
    if (slot !== undefined) {
      const i = Number(slot)
      if ((pick[i] ?? null) !== null) pick = formSeat(pick, i, null)
      cur = i
    } else if (hero !== undefined) {
      const at = pick.indexOf(hero)
      if (at >= 0) { pick = formToggle(pick, hero, at); cur = at }
      else if (cur >= 0) { pick = formToggle(pick, hero, cur); fresh = cur; cur = formNextFree(pick, cur + 1) }
    }
    paint()
  })
  // 판 위의 누름은 전장으로 새지 않는다
  for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'wheel', 'contextmenu'] as const) el.addEventListener(ev, e => e.stopPropagation())

  return {
    open() { el.hidden = false; cur = formNextFree(pick); paint() },
    isOpen: () => !el.hidden,
    pick: () => pick,
  }
}
