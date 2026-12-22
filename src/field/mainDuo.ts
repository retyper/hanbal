/**
 * 장수 짝이 터진 순간 (실험실 · battle-study/61-hero-duo.md) — 두 장수가 양옆에서 튀어나와 맞부딪고 사라진다. 글은 없다. 판을 안 건드린다(누름도 안 먹는다).
 */
import { P } from '../tune/params.ts'
import { DUO_HEROES, type DuoId } from './types.ts'

/** 파일 이름을 통째로 적는다: 사이트 판(tools/pages-shrink.mjs)은 번들에 이름이 적힌 누끼 초상만 싣는다. 이름을 조립하면 안 쓰는 243장이 딸려 가 용량 한도에 걸린다 (12-22 배포 실패) */
const FACE: Readonly<Record<string, string>> = {
  'g-64-jumong': 'realm/bust-cut/g-64-jumong.webp',
  'w-63-us-haesol': 'realm/bust-cut/w-63-us-haesol.webp',
  'w-77-sabeol-malgalgi': 'realm/bust-cut/w-77-sabeol-malgalgi.webp',
}
export const duoFace = (hero: string): string => `${import.meta.env.BASE_URL}${FACE[hero] ?? ''}`

const CSS = `
#fd-duo{position:absolute;right:1%;bottom:0;height:min(34vh,280px);display:flex;pointer-events:none;z-index:7}
#fd-duo[hidden]{display:none}
#fd-duo img{height:100%;filter:drop-shadow(0 4px 10px #000a);animation:fd-duo-l var(--ms) cubic-bezier(.2,1.5,.4,1) both}
#fd-duo img+img{margin-left:-7%;animation-name:fd-duo-r}
@keyframes fd-duo-l{0%{transform:translateX(-90%);opacity:0}18%{transform:translateX(9%) scale(1.12);opacity:1}30%,72%{transform:none;opacity:1}100%{transform:translateY(30%);opacity:0}}
@keyframes fd-duo-r{0%{transform:translateX(90%);opacity:0}18%{transform:translateX(-9%) scale(1.12);opacity:1}30%,72%{transform:none;opacity:1}100%{transform:translateY(30%);opacity:0}}
`
/** hit(): 짝이 터졌다 — duoCutGapMs 안에 다시 터진 것은 조용히 넘긴다 */
export function mountDuo(root: HTMLElement): { hit(duo: DuoId, now: number): void } {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const el = document.createElement('div'); el.id = 'fd-duo'; el.hidden = true; el.setAttribute('aria-hidden', 'true')
  el.style.setProperty('--ms', `${P.field.duoCutMs}ms`)
  root.append(el)
  let at = -Infinity, timer = 0
  return { hit(duo, now) {
    if (now - at < P.field.duoCutGapMs) return
    at = now
    el.replaceChildren(...DUO_HEROES[duo].map(h => { const i = new Image(); i.src = duoFace(h); return i }))
    el.hidden = false
    clearTimeout(timer); timer = window.setTimeout(() => { el.hidden = true }, P.field.duoCutMs)
  } }
}
