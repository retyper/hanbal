/**
 * 트레일러 — 처음 켤 때 한 번, 부팅 카드 다음 · 스플래시(로딩바) 앞에 화면 가득 튼다 · 설정의 「트레일러 보기」로 다시
 * (형 12-07 「게임 시작할 때에도」 · 12-08 「영상 → 로딩바 → 아무 키나 누르세요 → 시작 메뉴 차례로」)
 * 끝까지 보면 마지막 장면으로 trailerHoldMs 머문 뒤 trailerOutMs 동안 걷힌다 (형 12-08 「너무 짧게 끊긴다」).
 *
 * 영상은 public/realm/trailer/first-realms-60s.mp4 (D:/에셋창고/열국군웅전-트레일러-1206/First-Realms-FINAL · recut-final.py · 제미나이 웅장한 곡 · H.264+AAC).
 * 한국어 화면이면 first-realms-60s-ko.mp4 (같은 편집 · 게임 화면 한국어 녹화 · 소서노·기병대장 한국어 대사 새 Flow 판 · recut-korean.py · 형 12-08).
 * 아무 키 · 화면 누름 · 「건너뛰기」로 바로 끝난다. 숨은 탭에선 멈추고 돌아오면 이어 튼다 (규칙 4).
 * 소리 끄기면 소리 없이 · 도는 동안 게임 음악은 잠잠히(hush). 영상을 못 틀면(파일 없음 · 막힘) 조용히 걷힌다.
 */
import { t, lang } from '../../i18n/index.ts'
import type { OpeningHooks } from './opening.ts'
import { P } from '../../tune/params.ts'

const SEEN_KEY = 'hanbal.trailer.seen'
const FILE = { ko: 'realm/trailer/first-realms-60s-ko.mp4', en: 'realm/trailer/first-realms-60s.mp4' } as const
/** 띄우자마자 들어온 누름(시작 화면을 넘긴 바로 그 누름)으로 꺼지지 않게 잠깐 */
const ARM_MS = 600
const FADE_MS = 320

/** 이번 접속(탭)에서 트레일러를 봤나 (건너뛰어도 본 것으로) · 켤 때마다 제작사 카드 바로 뒤에 튼다 (형 12-08 「Hephaestosian studio 나온 직후에 영상 나와야 하는 거 아님?」 · 전엔 기기마다 평생 한 번이라 두 번째부터 안 나왔다) */
export function trailerSeen(): boolean {
  try { return sessionStorage.getItem(SEEN_KEY) === '1' } catch { return true }
}

const CSS = `
#ktrailer { position: fixed; inset: 0; z-index: 2147483000; background: #000; display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity var(--ktr-fade, ${FADE_MS}ms) ease; }
#ktrailer.held .ktr-skip, #ktrailer.held .ktr-snd { opacity: 0; pointer-events: none; transition: opacity .4s; }
#ktrailer.on { opacity: 1; }
#ktrailer video { width: 100%; height: 100%; object-fit: contain; background: #000; }
#ktrailer .ktr-skip { position: absolute; right: max(16px, env(safe-area-inset-right)); bottom: max(16px, env(safe-area-inset-bottom)); min-height: 44px; padding: 0 20px;
  border: 1px solid #e2c17a88; border-radius: 22px; background: #0009; color: #fff3d6; font: 700 15px/1 'Gowun Batang', serif; letter-spacing: .08em; cursor: pointer; }
#ktrailer .ktr-skip:hover, #ktrailer .ktr-skip:focus-visible { background: #e2c17a33; outline: none; }
#ktrailer .ktr-snd { position: absolute; right: max(16px, env(safe-area-inset-right)); top: max(16px, env(safe-area-inset-top)); min-height: 44px; padding: 0 18px;
  border: 1px solid #e2c17a88; border-radius: 22px; background: #0009; color: #fff3d6; font: 700 15px/1 'Gowun Batang', serif; letter-spacing: .06em; cursor: pointer; }
#ktrailer .ktr-snd:hover, #ktrailer .ktr-snd:focus-visible { background: #e2c17a33; outline: none; }
#ktrailer .ktr-play { position: absolute; left: 50%; top: 50%; width: 96px; height: 96px; margin: -48px 0 0 -48px; border-radius: 50%; border: 2px solid #e2c17a; background: #000a; color: #fff3d6; font-size: 40px; line-height: 1; padding-left: 8px; cursor: pointer; }
#ktrailer .ktr-play:hover, #ktrailer .ktr-play:focus-visible { background: #e2c17a44; outline: none; }
`

/**
 * 트레일러를 튼다. 숨은 탭이거나 이미 떠 있으면 false.
 * onDone: 끝났거나 건너뛰었을 때
 */
export function playTrailer(base: string, onDone?: () => void, hooks?: OpeningHooks): boolean {
  if (document.hidden || document.getElementById('ktrailer') !== null) return false
  try { sessionStorage.setItem(SEEN_KEY, '1') } catch { /* 못 남기면 다시 읽을 때 또 볼 뿐 */ }
  if (document.getElementById('ktrailer-css') === null) {
    const st = document.createElement('style')
    st.id = 'ktrailer-css'
    st.textContent = CSS
    document.head.appendChild(st)
  }
  const el = document.createElement('div')
  el.id = 'ktrailer'
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-label', t('trailer.aria'))
  const video = document.createElement('video')
  video.src = `${base}${lang() === 'ko' ? FILE.ko : FILE.en}`
  video.playsInline = true
  video.preload = 'auto'
  video.muted = hooks?.muted?.() === true
  const skip = document.createElement('button')
  skip.type = 'button'
  skip.className = 'ktr-skip'
  skip.textContent = t('trailer.skip')
  el.append(video, skip)
  document.body.appendChild(el)
  hooks?.hush?.(true)
  const openedAt = performance.now()
  let done = false

  let holdT = 0
  /** slow: 끝까지 본 뒤 천천히 걷힌다 · 건너뛰면 짧게 */
  const finish = (slow = false): void => {
    if (done) return
    done = true
    window.clearTimeout(holdT)
    window.removeEventListener('keydown', onKey, true)
    document.removeEventListener('visibilitychange', onVis)
    video.pause()
    const out = slow ? P.realm.trailerOutMs : FADE_MS
    el.style.setProperty('--ktr-fade', `${out}ms`)
    el.classList.remove('on')
    window.setTimeout(() => {
      video.removeAttribute('src')
      video.load()
      el.remove()
      hooks?.hush?.(false)
      onDone?.()
    }, out)
  }
  /** 끝났다 — 마지막 장면으로 머물다 걷힌다 (누르면 바로) */
  const ended = (): void => {
    if (done || holdT !== 0) return
    el.classList.add('held')
    holdT = window.setTimeout(() => finish(true), P.realm.trailerHoldMs)
  }
  const armed = (): boolean => performance.now() - openedAt >= ARM_MS
  const onKey = (e: KeyboardEvent): void => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (/^(Shift|Control|Alt|Meta|AltGraph|CapsLock|NumLock|ScrollLock|Fn|FnLock|OS|F\d{1,2})$/.test(e.key)) return
    e.preventDefault()
    e.stopPropagation() // 넘긴 키가 로비에서 또 먹지 않게
    if (armed()) finish()
  }
  const onVis = (): void => {
    if (document.hidden) video.pause()
    else if (!done) void video.play().catch(() => { /* 다시 막히면 「건너뛰기」로 */ })
  }
  el.addEventListener('pointerup', (e) => { e.stopPropagation(); if (armed()) finish() })
  skip.addEventListener('click', (e) => { e.stopPropagation(); finish() })
  /** 소리 있는 자동 재생이 막혀 소리 없이 도는 중이면 「소리 켜기」 (첫 화면은 아직 누른 적이 없어 브라우저가 소리를 막는다) */
  const soundButton = (): void => {
    if (hooks?.muted?.() === true || el.querySelector('.ktr-snd') !== null) return
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'ktr-snd'
    b.textContent = `🔊 ${t('trailer.sound')}`
    b.addEventListener('pointerup', (e) => e.stopPropagation())
    b.addEventListener('click', (e) => { e.stopPropagation(); video.muted = false; b.remove() })
    el.appendChild(b)
  }
  window.addEventListener('keydown', onKey, true)
  document.addEventListener('visibilitychange', onVis)
  video.addEventListener('ended', ended)
  video.addEventListener('error', () => finish())

  requestAnimationFrame(() => el.classList.add('on'))
  void video.play().catch(() => {
    // 소리 있는 자동 재생이 막혔다 — 소리 없이 한 번 더, 그래도 막히면 큰 ▶ 단추 (누르면 그 누름으로 튼다)
    video.muted = true
    void video.play().then(soundButton, () => {
      if (done) return
      const go = document.createElement('button')
      go.type = 'button'
      go.className = 'ktr-play'
      go.setAttribute('aria-label', t('trailer.play'))
      go.textContent = '▶'
      go.addEventListener('pointerup', (e) => e.stopPropagation())
      go.addEventListener('click', (e) => {
        e.stopPropagation()
        video.muted = hooks?.muted?.() === true
        go.remove()
        void video.play().catch(() => finish())
      })
      el.appendChild(go)
    })
  })
  return true
}
