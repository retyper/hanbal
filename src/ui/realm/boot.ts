/**
 * 부팅 연출 — 제작사 카드 → 게임 로고 카드. 처음 켤 때 한 번(탭 하나에 한 번)만, 아무 데나 누르면 바로 건너뛴다.
 * 스플래시(realm.html #splash) 위에 얹혀 같이 흐른다 — 받는 일은 뒤에서 계속되고, 걷히면 스플래시(도움말 한 줄)가 이어 보인다.
 * 제작사 이름이 비어 있으면(realm/studio.ts) 제작사 카드는 없다. 로고는 그림이라 제목이 바뀌어도 코드는 그대로.
 * 숨은 탭에서는 시작하지 않고, 도중에 숨으면 바로 걷는다 (규칙 4).
 */
import { t } from '../../i18n/index.ts'
import { lang } from '../../i18n/lang.ts'
import { STUDIO_NAME } from '../../realm/studio.ts'
import { P } from '../../tune/params.ts'

const SEEN_KEY = 'hanbal.boot'
let shown = false

function seenThisSession(): boolean {
  if (shown) return true
  try { return sessionStorage.getItem(SEEN_KEY) === '1' } catch { return false }
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

const CSS = `
#bootcards { position: fixed; inset: 0; z-index: 10000; display: grid; place-items: center; background: #0a0907 radial-gradient(ellipse at 50% 45%, #1d1812 0, #0a0907 70%); cursor: pointer; transition: opacity var(--bfade) ease; }
#bootcards.out { opacity: 0; pointer-events: none; }
#bootcards .bc { grid-area: 1 / 1; display: flex; flex-direction: column; align-items: center; gap: 14px; max-width: 86vw; text-align: center; opacity: 0; transition: opacity var(--bfade) ease; }
#bootcards .bc.on { opacity: 1; }
#bootcards .bcname { margin: 0; font: 700 34px/1.3 'Gowun Batang', serif; letter-spacing: .1em; color: #c9a45a; background: linear-gradient(#f0d28a, #a8803f 60%, #7a5a2a); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; filter: drop-shadow(0 2px 10px #000); word-break: keep-all; }
#bootcards .bcsub { margin: 0; font: 13px/1.4 'Gowun Dodum', sans-serif; letter-spacing: .3em; color: #8e8166; }
#bootcards img { max-width: min(80vw, 520px); max-height: 46vh; width: auto; height: auto; filter: drop-shadow(0 0 22px #e8b85a40); }
@media (prefers-reduced-motion: reduce) { #bootcards, #bootcards .bc { transition: none; } }
`

/**
 * 부팅 카드를 연다. 카드가 다 걷히면(또는 안 보이면 곧바로) 풀리는 약속을 돌려준다 — 스플래시는 그 뒤부터 제 시간을 센다.
 * 카드가 뜨는 동안 스플래시 안(문장·도움말·막대)은 realm.html 의 html.booting 이 가린다 — 전엔 문장 → 카드 → 문장(잠깐) → 첫 화면으로
 * 화면이 오락가락했다 (형 11-30: "스플래시 화면이 뜨다 갑자기 다른거 뜨다 하던데 이거 꼬인거같으니")
 */
export function showBoot(base: string): Promise<void> {
  const unveil = (): void => document.documentElement.classList.remove('booting')
  if (seenThisSession() || document.hidden) { unveil(); return Promise.resolve() }
  shown = true
  let release = (): void => {}
  const over = new Promise<void>((ok) => { release = () => { unveil(); ok() } })
  try { sessionStorage.setItem(SEEN_KEY, '1') } catch { /* 못 남겨도 이 로드에서는 한 번뿐 */ }
  const cards: string[] = []
  if (STUDIO_NAME.trim() !== '') cards.push(`<div class="bc"><p class="bcname">${esc(STUDIO_NAME)}</p><p class="bcsub">${esc(t('boot.presents'))}</p></div>`)
  cards.push(`<div class="bc"><img src="${base}realm/logo/${lang() === 'en' ? 'title-en' : 'title'}.png" alt="${esc(t('boot.logoAlt'))}" /></div>`)

  const el = document.createElement('div')
  el.id = 'bootcards'
  el.setAttribute('role', 'presentation')
  el.style.setProperty('--bfade', `${P.realm.bootFadeMs}ms`)
  el.innerHTML = `<style>${CSS}</style>${cards.join('')}`
  document.body.appendChild(el)

  const els = [...el.querySelectorAll<HTMLElement>('.bc')]
  const timers: number[] = []
  let done = false
  const end = (): void => {
    if (done) return
    done = true
    timers.forEach((x) => clearTimeout(x))
    document.removeEventListener('visibilitychange', onVis)
    removeEventListener('keydown', end, true)
    el.classList.add('out')
    release()
    setTimeout(() => el.remove(), P.realm.bootFadeMs + 60)
  }
  const onVis = (): void => { if (document.hidden) { el.remove(); done = true; timers.forEach((x) => clearTimeout(x)); release() } }
  document.addEventListener('visibilitychange', onVis)
  el.addEventListener('pointerdown', end)
  addEventListener('keydown', end, true)

  // 한 장 = 들어옴(fade) + 또렷이 머묾(card) + 나감(fade) — 머무는 시간에 fade 를 안 섞는다 (형 11-11: "너무 빨리 지나가는데")
  const card = P.realm.bootCardMs
  const fade = P.realm.bootFadeMs
  const span = card + fade * 2
  els.forEach((c, i) => {
    const at = i * span
    timers.push(window.setTimeout(() => c.classList.add('on'), at + 30))
    timers.push(window.setTimeout(() => c.classList.remove('on'), at + fade + card))
  })
  timers.push(window.setTimeout(end, els.length * span))
  return over
}
