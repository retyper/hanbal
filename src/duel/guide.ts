/**
 * 첫 겨루기 손잡이 설명 — 싸움을 멈춰 두고 네 가지를 한 장에 (형 12-14 「어떻게 싸우는지도 모르는데 너무 빠르게 시작되는 거 같아」).
 * 한 번 읽고 시작한 기기에서는 다시 안 뜬다. 그림은 화면 아래 손잡이와 같은 것이라 자리가 바로 이어진다.
 */
import { t } from '../i18n/index.ts'
import { bindCapture, bindLabel, resetBinds, setBind, type BindAction } from '../input/binds.ts'

const SEEN = 'duel.how'
const ICONS = {
  move: 'M16 3v26M3 16h26M16 3l-4 4m4-4 4 4M16 29l-4-4m4 4 4-4M3 16l4-4m-4 4 4 4M29 16l-4-4m4 4-4 4',
  attack: 'M25 4l3-1-1 5-12 12m-3-3L25 4M10 16l7 7m-5-2-5 6-3-3 6-5',
  guard: 'M16 3l10 4v8c0 6-5 11-10 14C11 26 6 21 6 15V7l10-4zm0 5v15m-5-9h10',
  evade: 'M2 11h7m-8 5h6m-5 5h4M11 7l8 9-8 9m8-18 8 9-8 9',
} as const
const CSS = `
.duelhow{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(10px,3vh,24px);padding:12px calc(14px + env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left));box-sizing:border-box;background:#0a0704e0;color:#f3e7cc;font-family:'Gowun Dodum','Malgun Gothic',sans-serif;word-break:keep-all}
.duelhow h2{margin:0;font:400 clamp(24px,7vh,44px)/1 'Song Myung','Gowun Batang',serif;color:#f0d394}
.duelhow ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(8px,1.6vw,18px);width:min(100%,1080px)}
.duelhow li{display:flex;flex-direction:column;align-items:center;gap:6px;padding:clamp(10px,2.6vh,22px) 10px;text-align:center;background:#1d1710;border:1px solid #6a5433;border-radius:6px}
.duelhow svg{width:clamp(34px,10vh,64px);aspect-ratio:1;fill:none;stroke:#ffe2a0;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.duelhow b{font-size:clamp(16px,4.2vh,22px)}
.duelhow b kbd{margin-left:6px;padding:1px 7px;border:1px solid #8a7347;border-radius:4px;font:700 .72em system-ui;color:#ffe2a0;cursor:var(--cur-ptr,pointer)}
.duelhow b kbd+kbd{margin-left:3px}
.duelhow b kbd:hover{border-color:#ffe2a0}
.duelhow b kbd.wait{background:#ffe2a0;color:#2b1a09}
.duelhow .keyhelp{font-size:clamp(12px,3vh,15px);color:#bfae88}
.duelhow .keyreset{min-height:36px;font-family:inherit;border-radius:6px;cursor:var(--cur-ptr,pointer);padding:4px 14px;font-size:clamp(13px,3.2vh,16px);color:#e6d8af;background:#1d1710;border:1px solid #6a5433}
.duelhow .foot{display:flex;gap:12px;align-items:center}
.duelhow p{margin:0;font-size:clamp(13px,3.3vh,16px);line-height:1.45;color:#d9cbac}
.duelhow .mst{padding:8px 16px;border:1px solid #b4573f;border-radius:6px;color:#ffc9b6;background:#3a1610}
.duelhow button.go{min-width:220px;min-height:52px;font-family:inherit;font-weight:700;font-size:clamp(17px,4.4vh,22px);color:#2b1a09;background:linear-gradient(180deg,#e7c47d,#c08a3e 55%,#8d5f26);border:1px solid #f4dfa6;border-radius:8px;cursor:var(--cur-ptr,pointer)}
.duelhow button.go:active{transform:translateY(2px)}
@media(pointer:coarse){.duelhow kbd,.duelhow .keyhelp,.duelhow .keyreset{display:none}}
@media(max-width:620px){.duelhow ul{grid-template-columns:repeat(2,minmax(0,1fr))}}
`

type Key = BindAction<'duel'>
/** 조작법 판 — 키 글자는 키 묶음 표에서 읽고, 글자를 누른 뒤 새 키를 누르면 바뀐다 (Esc 는 그만둠). 닫으면 next */
function panel(host: HTMLElement, next: () => void, master: boolean, title: string, done: string, onClose: () => void, start = false): void {
  const el = document.createElement('div')
  el.className = 'duelhow'
  const chip = (a: Key): string => `<kbd data-bind="${a}" role="button" tabindex="0" title="${t('duel.keysHint')}">${bindLabel('duel', a)}</kbd>`
  const item = (k: keyof typeof ICONS, name: string, keys: readonly Key[], line: string): string =>
    `<li><svg viewBox="0 0 32 32" aria-hidden="true"><path d="${ICONS[k]}"/></svg><b>${name}${keys.map(chip).join('')}</b><p>${line}</p></li>`
  el.innerHTML = `<style>${CSS}</style><h2>${title}</h2><ul>${item('move', t('duel.move'), ['up', 'left', 'down', 'right'], t('duel.howMove'))}${item('attack', t('duel.attack'), ['attack'], t('duel.howAttack'))}${item('guard', t('duel.guard'), ['guard'], t('duel.howGuard'))}${item('evade', t('duel.evade'), ['evade'], t('duel.howEvade'))}</ul>${master ? `<p class="mst">${t('duel.howMaster')}</p>` : ''}<p class="keyhelp">${t('duel.keysHint')}</p><div class="foot"><button type="button" class="keyreset">${t('duel.keysReset')}</button><button type="button" class="go">${done}</button></div>`
  host.append(el)
  const chips = [...el.querySelectorAll<HTMLElement>('kbd[data-bind]')]
  const paint = (): void => { for (const c of chips) { c.textContent = bindLabel('duel', c.dataset['bind'] as Key); c.classList.remove('wait') } }
  let waiting: HTMLElement | null = null
  const stop = (): void => { waiting = null; bindCapture.on = false; paint() }
  const onKey = (e: KeyboardEvent): void => {
    if (waiting === null) {
      if (!el.isConnected || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
      // 멈춘 전투의 조작 버튼으로 초점이 빠져나가지 않게 한다. 터치 화면은 시작 버튼만 보인다.
      if (e.key === 'Tab') {
        const first = chips.find(c => c.getClientRects().length > 0) ?? button
        if (e.shiftKey ? e.target === first : e.target === button) {
          e.preventDefault()
          const target = e.shiftKey ? button : first
          target.focus({ preventScroll: true })
        }
        return
      }
      if (e.key === 'Enter' || e.code === 'Space') {
        const chip = chips.find(c => c === e.target)
        if (chip) {
          e.preventDefault(); e.stopImmediatePropagation()
          if (!e.repeat) chip.click()
          return
        }
        if (e.target === reset) return
      }
      if (!start) return
      if (e.key !== 'Enter' && e.key.length !== 1 && !/^(Key[A-Z]|Digit\d|Arrow(Up|Down|Left|Right)|Space)$/.test(e.code)) return
      e.preventDefault(); e.stopImmediatePropagation()
      if (!e.repeat) button.click()
      return
    }
    e.preventDefault(); e.stopImmediatePropagation()
    if (e.repeat) return // 변경을 시작한 키를 계속 누르고 있어도 새 키로 등록하지 않는다
    if (e.code !== 'Escape' && e.code !== '') setBind('duel', waiting.dataset['bind'] as Key, e.code)
    stop()
  }
  window.addEventListener('keydown', onKey, true)
  for (const c of chips) c.addEventListener('click', () => {
    if (waiting === c) { stop(); return }
    paint(); waiting = c; bindCapture.on = true
    c.classList.add('wait'); c.textContent = t('duel.keysPress')
  })
  const reset = el.querySelector<HTMLButtonElement>('.keyreset')!
  reset.addEventListener('click', () => { resetBinds('duel'); stop() })
  const button = el.querySelector<HTMLButtonElement>('.go')!
  button.addEventListener('click', () => {
    stop(); window.removeEventListener('keydown', onKey, true)
    onClose(); el.remove(); next()
  })
  button.focus({ preventScroll: true })
}
/** 싸우는 중에 연 키 설정 판 — 닫으면 next (다시 「준비」부터) */
export function duelKeys(host: HTMLElement, next: () => void): void { panel(host, next, false, t('duel.keysTitle'), t('duel.keysDone'), () => undefined) }

/** 설명이 필요하면 띄우고 참 — 「시작하기」를 누르면 next. 이미 읽었으면 거짓 (적장이 모두 튕겨 내는 명수면 늘 띄운다 — 규칙이 달라서) */
export function duelGuide(host: HTMLElement, next: () => void, master: boolean): boolean {
  let seen = false
  try { seen = localStorage.getItem(SEEN) === '1' } catch { /* 저장이 막힌 곳 */ }
  if (seen && !master) return false
  panel(host, next, master, t('duel.howTitle'), t('duel.howGo'), () => { try { localStorage.setItem(SEEN, '1') } catch { /* 저장이 막힌 곳 */ } }, true)
  return true
}
