/**
 * 첫 겨루기 손잡이 설명 — 싸움을 멈춰 두고 네 가지를 한 장에 (형 12-14 「어떻게 싸우는지도 모르는데 너무 빠르게 시작되는 거 같아」).
 * 한 번 읽고 시작한 기기에서는 다시 안 뜬다. 그림은 화면 아래 손잡이와 같은 것이라 자리가 바로 이어진다.
 */
import { t } from '../i18n/index.ts'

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
.duelhow b kbd{margin-left:6px;padding:1px 7px;border:1px solid #8a7347;border-radius:4px;font:700 .72em system-ui;color:#ffe2a0}
.duelhow p{margin:0;font-size:clamp(13px,3.3vh,16px);line-height:1.45;color:#d9cbac}
.duelhow .mst{padding:8px 16px;border:1px solid #b4573f;border-radius:6px;color:#ffc9b6;background:#3a1610}
.duelhow button{min-width:220px;min-height:52px;font-family:inherit;font-weight:700;font-size:clamp(17px,4.4vh,22px);color:#2b1a09;background:linear-gradient(180deg,#e7c47d,#c08a3e 55%,#8d5f26);border:1px solid #f4dfa6;border-radius:8px;cursor:var(--cur-ptr,pointer)}
.duelhow button:active{transform:translateY(2px)}
@media(pointer:coarse){.duelhow kbd{display:none}}
@media(max-width:620px){.duelhow ul{grid-template-columns:repeat(2,minmax(0,1fr))}}
`

/** 설명이 필요하면 띄우고 참 — 「시작하기」를 누르면 next. 이미 읽었으면 거짓 (적장이 모두 튕겨 내는 명수면 늘 띄운다 — 규칙이 달라서) */
export function duelGuide(host: HTMLElement, next: () => void, master: boolean): boolean {
  let seen = false
  try { seen = localStorage.getItem(SEEN) === '1' } catch { /* 저장이 막힌 곳 */ }
  if (seen && !master) return false
  const el = document.createElement('div')
  el.className = 'duelhow'
  const item = (k: keyof typeof ICONS, name: string, key: string, line: string): string =>
    `<li><svg viewBox="0 0 32 32" aria-hidden="true"><path d="${ICONS[k]}"/></svg><b>${name}<kbd>${key}</kbd></b><p>${line}</p></li>`
  el.innerHTML = `<style>${CSS}</style><h2>${t('duel.howTitle')}</h2><ul>${item('move', t('duel.move'), 'WASD', t('duel.howMove'))}${item('attack', t('duel.attack'), 'Z', t('duel.howAttack'))}${item('guard', t('duel.guard'), 'X', t('duel.howGuard'))}${item('evade', t('duel.evade'), 'C', t('duel.howEvade'))}</ul>${master ? `<p class="mst">${t('duel.howMaster')}</p>` : ''}<button type="button">${t('duel.howGo')}</button>`
  host.append(el)
  const button = el.querySelector('button')!
  button.addEventListener('click', () => {
    try { localStorage.setItem(SEEN, '1') } catch { /* 저장이 막힌 곳 */ }
    el.remove(); next()
  })
  button.focus({ preventScroll: true })
  return true
}
