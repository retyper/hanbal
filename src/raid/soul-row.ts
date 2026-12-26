/**
 * 혼 홈 셋 + 각성 단추 (12-15 형 「소지한 개수를 보여주고 장수 아무한테나 장착 · 빼고 낄 수 있게 · 3개 다 끼우면 각성 버튼 ·
 * 누르면 주의 팝업 · 혼 3개 다 껴져 있으면 누를 수밖에 없는 멋진 이펙트」).
 * 홈은 판마다 하나 (숲 구미호 · 여울 이무기 · 목책 불가사리) · 보석 그림은 raid/aw-gem-<판>.png, 빈 홈은 aw-socket-off.png.
 * 각성 단추는 붓글씨 「각성」(fx/awaken/word.png) · 셋이 차면 금빛 고리와 소용돌이가 돈다 (작은 것의 transform 만 · 폰 GPU).
 * 묻는 창은 상점 되돌리기 창과 같은 꼴(.refund-ask)을 쓴다.
 */
import { SOUL_KINDS, equipSoul, freeSouls, heroSouls, loadSouls, saveSouls, soulsFull, unequipSoul, type SoulKind } from './souls.ts'
import { HAEBI_SOUL_VIEW as V } from '../tune/params.ts'
import { t as tr } from '../i18n/index.ts'

type Tr = (key: string, vars?: Record<string, string | number>) => string
const tt: Tr = (key, vars) => tr(key as Parameters<typeof tr>[0], vars)
interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }
/** 혼 홈의 순간 — set 끼움 · full 셋째가 찼다 · tap 뺌과 묻는 창 · no 안 되는 손길 · wake 영구 각성이 시작됨 */
export type SoulCue = 'set' | 'full' | 'tap' | 'no' | 'wake'
export interface SoulSound { slot: 'dex_new' | 'ax_rise' | 'ax_flash'; vol: number; rate: number; /** 파일의 몇 초부터 */ from: number; /** 몇 초만 (0 끝까지) */ dur: number; /** 몇 초 뒤 */ at: number }
/** 그 순간에 낼 본편 소리 — n 은 지금 끼운 수. tap · no 는 장터의 엽전 소리라 여기 없다 (raid-main soulCue) */
export function soulSounds(cue: SoulCue, n: number): SoulSound[] {
  const one = (slot: SoulSound['slot'], vol: number, more: Partial<SoulSound> = {}): SoulSound => ({ slot, vol, rate: 1, from: 0, dur: 0, at: 0, ...more })
  if (cue === 'wake') return [one('ax_rise', V.riseVol, { from: V.riseFrom, dur: V.riseS }), one('ax_flash', V.flashVol, { at: V.flashAt })]
  if (cue !== 'set' && cue !== 'full') return []
  const set = one('dex_new', V.setVol, { rate: V.setRate[Math.max(0, Math.min(V.setRate.length, n) - 1)]! })
  return cue === 'full' ? [set, one('ax_flash', V.fullVol)] : [set]
}
export interface SoulRowOpts {
  /** …/realm/ */ art: string; hero: string; name: string; lang: 'ko' | 'en'; kv: KV
  /** 각성 기록을 쓰고 혼을 없앤다 — 됐으면 ok */
  awaken: () => { ok: boolean }
  /** 각성이 끝난 뒤 (화면을 각성 모습으로) */
  done: () => void
  /** 그 순간의 소리 (n 지금 끼운 수) */
  cue?: (cue: SoulCue, n: number) => void
}

const soulName = (t: Tr, k: SoulKind) => t('soul.name', { name: t(`spirit.name.${k}`) })

function rowHtml(o: SoulRowOpts): string {
  const s = loadSouls(o.kv), mine = heroSouls(s, o.hero), full = soulsFull(s, o.hero), n = mine.length
  const slots = SOUL_KINDS.map((k, i) => {
    const on = mine.includes(k), free = freeSouls(s, k), name = soulName(tt, k)
    const tip = on ? tt('soul.slotOn', { soul: name }) : free > 0 ? tt('soul.slotEmpty', { soul: name, n: free }) : tt('soul.slotNone', { soul: name, boss: tt(`spirit.name.${k}`) })
    return `<button class="soul-slot${on ? ' on' : ''}${!on && free === 0 ? ' none' : ''}" data-kind="${k}" style="--i:${i}" aria-pressed="${on}" aria-label="${tip}" data-tip="${tip}"><img src="${o.art}raid/${on ? `aw-gem-${k}` : 'aw-socket-off'}.png" alt="" draggable="false"><small>×${free}</small></button>`
  }).join('')
  const word = `${o.art}fx/awaken/${o.lang === 'en' ? 'word-en' : 'word'}.png`
  const aura = full ? `<img class="soul-ring" src="${o.art}fx/awaken/ring-earth.png" alt=""><img class="soul-orb" src="${o.art}fx/awaken/orb-earth.png" alt="">` : ''
  return `<div class="soul-row${full ? ' full' : ''}" role="group" aria-label="${tt('soul.title')}">${slots}<button class="soul-awaken${full ? ' ready' : ''}" ${full ? '' : 'aria-disabled="true"'} aria-label="${tt('soul.awaken')}">${aura}<img class="soul-word" src="${word}" alt="" draggable="false"><small>${n}/${SOUL_KINDS.length}</small></button><p class="soul-tip" role="status"></p></div>`
}

function askHtml(o: SoulRowOpts): string {
  return `<div id="soul-ask" class="refund-ask" role="dialog" aria-label="${tt('soul.awaken')}"><div><b>${tt('soul.confirm', { name: o.name })}</b><p>${tt('soul.confirmNote')}</p><div class="soul-ask-gems">${SOUL_KINDS.map(k => `<img src="${o.art}raid/aw-gem-${k}.png" alt="${soulName(tt, k)}">`).join('')}</div><div class="ask-acts"><button id="soul-no">${tt('soul.cancel')}</button><button id="soul-yes" class="primary">${tt('soul.yes')}</button></div></div></div>`
}

/** host 안에 그리고 누름을 단다 · 바뀌면 스스로 다시 그린다 */
export function mountSoulRow(host: HTMLElement, o: SoulRowOpts): void {
  const cue = (c: SoulCue) => o.cue?.(c, heroSouls(loadSouls(o.kv), o.hero).length)
  const draw = (pop?: SoulKind) => {
    host.innerHTML = rowHtml(o)
    const tip = host.querySelector<HTMLElement>('.soul-tip')!
    if (pop) host.querySelector<HTMLElement>(`.soul-slot[data-kind="${pop}"]`)?.classList.add('pop')
    if (pop && soulsFull(loadSouls(o.kv), o.hero)) host.querySelector<HTMLElement>('.soul-awaken')?.classList.add('pop')
    host.querySelectorAll<HTMLButtonElement>('.soul-slot').forEach(b => b.onclick = () => {
      const k = b.dataset['kind'] as SoulKind, s = loadSouls(o.kv)
      if (heroSouls(s, o.hero).includes(k)) { unequipSoul(s, o.hero, k); if (saveSouls(o.kv, s)) { cue('tap'); draw() } return }
      if (!equipSoul(s, o.hero, k)) { cue('no'); tip.textContent = b.dataset['tip'] ?? ''; b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); return }
      if (saveSouls(o.kv, s)) { cue(soulsFull(s, o.hero) ? 'full' : 'set'); draw(k) }
    })
    host.querySelector<HTMLButtonElement>('.soul-awaken')!.onclick = () => {
      if (!soulsFull(loadSouls(o.kv), o.hero)) { cue('no'); tip.textContent = tt('soul.needAll'); return }
      cue('tap')
      document.getElementById('soul-ask')?.remove()
      document.body.insertAdjacentHTML('beforeend', askHtml(o))
      const ask = document.getElementById('soul-ask')!, close = () => ask.remove(), no = () => { cue('tap'); close() }
      document.getElementById('soul-no')!.onclick = no
      ask.onclick = e => { if (e.target === ask) no() }
      const yes = document.getElementById('soul-yes')!; yes.focus()
      yes.onclick = () => {
        close()
        if (!o.awaken().ok) { cue('no'); draw(); host.querySelector<HTMLElement>('.soul-tip')!.textContent = tt('soul.fail'); return }
        cue('wake')
        host.querySelector('.soul-row')?.classList.add('burst')
        window.setTimeout(() => { o.done() }, V.burstMs)
      }
    }
  }
  draw()
}
