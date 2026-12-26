/**
 * 큰 공사 완공 · 큰 잔치 · 남이 먼저 지었다 — 화면 가득한 한 장면 (형 12-25 「문명에서 불가사의 세워지듯이」 · 「다른나라에서 먼저 지어서 못짓게 되면 그것도 제대로 알려줘야함」)
 *
 * 완공: 같은 자리에서 본 그림 넷(터 → 반쯤 → 거의 → 완공)이 차례로 바뀌고, 마지막에 번쩍이며 이름이 내려꽂힌다.
 * 철갑(armory): 대장간에서 망치가 울리며 병사들이 갑옷을 입고, 군대의 전투력이 올라간다 (형 12-25 「이게 업그레이드야?」).
 * 한 번 누르면 끝 모습으로 건너뛰고, 다시 누르면 닫힌다. 스스로도 걷힌다. 판을 읽기만 한다.
 */
import { P } from '../../tune/params.ts'

export interface GreatShow {
  /** gain · loss — 속국의 첫 공물 · 우리가 바친 첫 공물과 깨진 맹세 (음악은 그대로 두고 장면만) */
  readonly kind: 'done' | 'feast' | 'beaten' | 'rival' | 'race' | 'gain' | 'loss' | 'armory'
  /** 차례로 보일 그림 (끝이 끝 모습) */
  readonly art: readonly string[]
  readonly head: string
  readonly title: string
  readonly sub: string
  /** 얻은 것·돌려받은 것 — 이미 이스케이프된 html, 하나씩 튀어나온다 */
  readonly chips: readonly string[]
  /** 깃발 html (남이 지었을 때) */
  readonly flag?: string
  /** 닫으면서 할 일 하나 더 (남이 지은 고을을 지도에서 본다) */
  readonly go?: { readonly label: string; readonly run: () => void }
}
export interface GreatKit {
  readonly esc: (s: string) => string
  /** 글이 다 읽힐 만큼 떠 있는 시간 (app.noticeMs) */
  readonly life: (text: string) => number
  readonly step: (i: number) => void
  readonly land: () => void
  readonly chip: (i: number) => void
  readonly close: () => void
  readonly ok: string
}

const EMBERS = 22

/** 한 장면을 띄운다. 숨은 탭에서는 부르지 않는다 (app 의 차례가 기다린다) */
export function greatShow(root: HTMLElement, x: GreatShow, kit: GreatKit): void {
  const R = P.realm
  const last = x.art.length - 1
  const landMs = last * R.greatStepMs + R.greatLandMs
  const good = x.kind === 'done' || x.kind === 'feast' || x.kind === 'gain' || x.kind === 'armory'
  const el = document.createElement('div')
  el.className = `gwov gw-${x.kind}${good ? ' gw-good' : ' gw-bad'}`
  el.style.cssText = `--gwstep:${R.greatStepMs}ms;--gwland:${landMs}ms;--gwchip:${R.gainChipMs}ms`
  const embers = good ? Array.from({ length: EMBERS }, (_, i) => `<i class="gwem" style="--x:${(i * 37) % 100}%;--d:${(i * 7) % 23}00ms;--s:${2 + (i % 3)}px;--w:${((i * 13) % 60) - 30}px"></i>`).join('') : ''
  el.innerHTML = `<div class="gwpic">${x.art.map((a, i) => `<img src="${a}" class="gwfr" style="--i:${i}" alt="" onerror="this.remove()">`).join('')}</div>${embers}<i class="gwshade"></i><i class="gwflash"></i>`
    + `<div class="gwtxt">${x.flag !== undefined ? `<span class="gwflag">${x.flag}</span>` : ''}<small class="gwhead">${kit.esc(x.head)}</small><b class="gwname">${kit.esc(x.title)}</b><span class="gwsub">${kit.esc(x.sub)}</span>`
    + `<span class="gwchips">${x.chips.map((c, i) => `<b class="gwchip" style="--k:${i}">${c}</b>`).join('')}</span><span class="gwbtns">${x.go !== undefined ? `<button class="btn gwok gwgo">${kit.esc(x.go.label)}</button>` : ''}<button class="btn pri gwok">${kit.ok}</button></span></div>`
  const timers: number[] = []
  let landed = false
  const after = (ms: number, f: () => void): void => { timers.push(window.setTimeout(f, ms)) }
  const gone = (): void => {
    if (!el.isConnected || el.classList.contains('out')) return
    timers.forEach((t) => window.clearTimeout(t))
    el.classList.add('out')
    window.setTimeout(() => { el.remove(); kit.close() }, R.greatOutMs)
  }
  const land = (): void => {
    if (landed || !el.isConnected) return
    landed = true
    timers.splice(0).forEach((t) => window.clearTimeout(t))
    el.classList.add('landed')
    kit.land()
    // 숫자가 앞 값에서 뒤 값으로 올라간다
    el.querySelectorAll<HTMLElement>('.gwnum').forEach((n, i) => {
      const a = Number(n.dataset['from']), b = Number(n.dataset['to'])
      n.textContent = a.toLocaleString('ko-KR')
      for (let t = 1; t <= R.greatCountSteps; t++) after(R.greatNameMs + i * R.gainChipMs + (R.greatCountMs * t) / R.greatCountSteps, () => {
        const u = 1 - (1 - t / R.greatCountSteps) ** 3
        n.textContent = Math.round(a + (b - a) * u).toLocaleString('ko-KR')
        if (t === R.greatCountSteps) n.classList.add('up')
      })
    })
    x.chips.forEach((_, i) => after(R.greatNameMs + i * R.gainChipMs, () => kit.chip(i)))
    after(R.greatNameMs + kit.life(el.querySelector('.gwtxt')?.textContent ?? ''), gone)
  }
  if (x.kind === 'armory') {
    // 망치질 — 칠 때마다 불빛이 튄다
    for (let i = 0; i * R.greatHitMs < landMs - R.greatHitMs / 2; i++) after(i * R.greatHitMs, () => {
      kit.step(i)
      el.querySelector('.gwflash')?.animate([{ opacity: .3 }, { opacity: 0 }], { duration: R.greatHitMs / 2 })
    })
  } else for (let i = 0; i < last; i++) after(i * R.greatStepMs, () => kit.step(i))
  after(landMs, land)
  let going = false
  el.addEventListener('click', (ev) => {
    ev.stopPropagation()
    if (!landed) { land(); return }
    if (!going && (ev.target as HTMLElement).closest('.gwgo') !== null) { going = true; window.setTimeout(() => x.go?.run(), R.greatOutMs) }
    gone()
  })
  root.append(el)
}

export const GREAT_CSS = `
.ap .gwov { position: absolute; inset: 0; z-index: 91; overflow: hidden; background: #07080c; cursor: var(--cur-ptr, pointer); transition: opacity .4s ease; animation: gwin .35s ease-out both; }
.ap .gwov.out { opacity: 0; }
@keyframes gwin { from { opacity: 0; } to { opacity: 1; } }
.ap .gwpic { position: absolute; inset: 0; animation: gwpush calc(var(--gwland) + 6s) ease-out both; }
@keyframes gwpush { from { transform: scale(1.02); } to { transform: scale(1.1); } }
.ap .gwfr { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 22%; opacity: 0; animation: gwfr .7s ease-in-out calc(var(--i) * var(--gwstep)) forwards; }
.ap .gwfr:first-child { opacity: 1; animation: none; }
.ap .gwov.landed .gwfr { opacity: 1; animation: none; }
@keyframes gwfr { from { opacity: 0; } to { opacity: 1; } }
.ap .gwshade { position: absolute; left: 0; right: 0; bottom: 0; height: 62%; pointer-events: none; opacity: 0; transition: opacity .5s ease; background: linear-gradient(0deg, #07080cf2 0, #07080cc4 38%, #07080c00 100%); }
.ap .gwov.landed .gwshade { opacity: 1; }
.ap .gwflash { position: absolute; inset: 0; background: #ffe9b8; opacity: 0; pointer-events: none; }
.ap .gwov.gw-good.landed .gwflash { animation: gwflash .7s ease-out both; }
@keyframes gwflash { 0% { opacity: 0; } 12% { opacity: .62; } 100% { opacity: 0; } }
.ap .gwov.gw-good.landed .gwpic { animation: gwshake .45s steps(6) both; }
@keyframes gwshake { 0%, 100% { transform: scale(1.05); } 20% { transform: scale(1.06) translate(-7px, 4px); } 45% { transform: scale(1.06) translate(6px, -4px); } 70% { transform: scale(1.055) translate(-3px, 2px); } }
.ap .gwtxt { position: absolute; left: 0; right: 0; bottom: max(14px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 0 16px; text-align: center; color: #f7ecd2; text-shadow: 0 2px 4px #000, 0 0 12px #000; visibility: hidden; }
.ap .gwov.landed .gwtxt { visibility: visible; }
.ap .gwflag img, .ap .gwflag svg { width: 52px; height: 52px; }
.ap .gwov.landed .gwflag { animation: gwdrop .45s cubic-bezier(.2, 1.5, .4, 1) both; }
.ap .gwhead { font-size: 15px; color: #f0cf86; }
.ap .gwbad .gwhead, .ap .gw-bad .gwhead { color: #e7b3a4; }
.ap .gwname { font-size: clamp(30px, 6.4vh, 56px); line-height: 1.12; color: #ffe7ad; }
.ap .gw-bad .gwname { color: #f1ded2; }
.ap .gwov.landed .gwname { animation: gwslam .5s cubic-bezier(.2, 1.4, .4, 1) both; }
@keyframes gwslam { 0% { opacity: 0; transform: scale(2.3); } 60% { opacity: 1; transform: scale(.94); } 100% { transform: scale(1); } }
@keyframes gwdrop { from { opacity: 0; transform: translateY(-40px); } to { opacity: 1; transform: none; } }
.ap .gwsub { font-size: 15px; max-width: 640px; }
.ap .gwchips { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 18px; min-height: 30px; }
.ap .gwchip { display: inline-flex; align-items: center; gap: 6px; font-size: 18px; color: #fff3cf; }
.ap .gwchip img { width: 28px; height: 28px; object-fit: contain; }
.ap .gwov.landed .gwchip { animation: gwpop .4s cubic-bezier(.2, 1.7, .4, 1) calc(.5s + var(--k) * var(--gwchip)) both; }
@keyframes gwpop { from { opacity: 0; transform: translateY(18px) scale(.4); } to { opacity: 1; transform: none; } }
.ap .gw-armory .gwchips { gap: 6px 26px; } .ap .gw-armory .gwchip .armfig { width: 46px; height: 74px; } .ap .gw-armory .gwchip .armfig.armwide { width: 96px; } .ap .armcnt { margin-left: 8px; display: flex; flex-direction: column; align-items: flex-start; line-height: 1.25; } .ap .armcnt small { font-size: 14px; color: #e6d6b4; }
.ap .gwnum { font-style: normal; display: inline-block; min-width: 3.2em; text-align: left; font-size: 22px; color: #ffe7ad; font-variant-numeric: tabular-nums; } .ap .gwnum.up { animation: gwnum .4s cubic-bezier(.2, 1.7, .4, 1); }
@keyframes gwnum { 0% { transform: scale(1); } 40% { transform: scale(1.35); color: #fff; } 100% { transform: scale(1); } }
.ap .gwbtns { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
.ap .gwok { margin-top: 4px; min-width: 140px; display: inline-flex; justify-content: center; align-items: center; text-shadow: none; }
.ap .gwem { position: absolute; left: var(--x); bottom: -8px; width: var(--s); height: var(--s); background: #ffcf6b; opacity: 0; pointer-events: none; }
.ap .gwov.landed .gwem { animation: gwem 2.8s linear var(--d) infinite; }
@keyframes gwem { 0% { opacity: 0; transform: translate(0, 0); } 12% { opacity: .95; } 100% { opacity: 0; transform: translate(var(--w), -86vh); } }
@media (prefers-reduced-motion: reduce) { .ap .gwpic, .ap .gwov.landed .gwpic, .ap .gwov.landed .gwem, .ap .gwov.landed .gwflash { animation: none; } }
`
