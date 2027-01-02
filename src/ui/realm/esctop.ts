/**
 * Esc · Enter 가 갈 곳 — 맨 위에 뜬 것 하나를 찾는다 (PC 점검 12-25: More 판·보고판·저장 창·마을에서 Esc 가 안 먹었다).
 * 찾기만 한다 — 닫는 일은 그 판의 닫기 단추를 누른 것과 같은 길(app.ts 의 data-act)로 간다.
 * 위에서부터 차례로 본다(z-index 차례 · appstyle.ts). close 가 없거나 그 안에 닫기 단추가 없으면 「붙든다」 —
 * 꼭 골라야 하는 사건 카드·사신의 청·담판·전투 앞 장면은 닫지 않고, 그 밑의 판도 건드리지 않는다.
 */
export interface TopLayer {
  readonly sel: string
  /** 이 판 안의 닫기 단추들 — 앞의 것부터 · '' 이면 판 자체를 누른다 · 없으면 붙든다 */
  readonly close?: readonly string[]
}
interface Node1<E> { querySelector(sel: string): E | null }
/** box — 맨 위에 뜬 그 판 */
export type TopHit<E> = { readonly kind: 'click'; readonly el: E; readonly box: E } | { readonly kind: 'hold'; readonly box: E } | { readonly kind: 'none' }

const act = (a: string): string => `[data-act="${a}"]:not([aria-disabled="true"], [disabled])`

export const ESC_LAYERS: readonly TopLayer[] = [
  // 제 손으로 키를 듣는 것 · 읽어 들이는 가림막 · 꼭 골라야 하는 두 판
  { sel: 'dialog[open]' }, { sel: '#bootcards' }, { sel: '#ktrailer' }, { sel: '#opening' }, { sel: '#crwrap' },
  { sel: '#splash:not(.out)' }, { sel: '#kstart:not(.ks-under)' }, { sel: '.ap .loadcov:not(.out)' }, { sel: '.ap.tply-on' }, { sel: '.ap .cloudpick' },
  { sel: '.ap .warnpop', close: [act('warn-no')] },
  { sel: '.ap .bringov', close: [act('bring-x')] },
  { sel: '.ap .rbov', close: [act('rb-x')] },
  { sel: '.ap .saveov', close: [act('sv-no'), act('sv-x')] },
  { sel: '.ap .scaskpop', close: [act('scout-ask-no')] },
  { sel: '.ap .bview', close: [''] },
  { sel: '.ap .guidebox', close: [act('guide-close'), act('set-x')] },
  { sel: '.ap .ascfx' },
  // 전략 회의 — 「그대로 간다」(data-v=keep)는 달을 넘기니 누르지 않는다
  { sel: '.ap .stov', close: ['[data-act="strat-x"]:not([data-v="keep"])'] },
  { sel: '.ap .dpov', close: [act('dp-parley-close'), act('dp-parley-skip'), act('dp-x')] },
  // 장면 — 확인으로 닫는 것만. 침략(싸움 시작)은 붙든다 · 싸움 결과 판은 다 센 뒤의 「계속」(세는 동안은 battletally 가 듣는다)
  { sel: '.ap .cere.invade' }, { sel: '.ap .cere.btly', close: ['.btl-go:not([hidden], [disabled])'] }, { sel: '.ap .cere:not(.out)', close: ['.cok', ''] },
  { sel: '.ap .nightov', close: ['[data-close]'] },
  { sel: '.ap .wr' }, { sel: '.ap.war-open' },
  { sel: '.ap .cjov', close: [''] },
  { sel: '.ap .pal2-gov', close: [''] },
  { sel: '.ap .townov:not(.out)', close: [act('town-out')] },
  { sel: '.ap .townov' },
  { sel: '.ap .gnpop', close: [''] },
  { sel: '.ap .failbox', close: [act('failclose')] },
  { sel: '.ap .bookov', close: [act('book-close')] },
  { sel: '.ap.modal-open .modal', close: [act('land-ok'), act('rep-close')] },
  { sel: '.ap .prologue:not(.out)', close: [act('pl-skip')] },
  { sel: '.ap .front.title .fmore[open]', close: ['.fmx'] },
  { sel: '.ap .front.title .instc', close: [act('inst-ok')] },
  { sel: '.ap:not(.sheet-open, .choosing) .legend[data-expanded="true"]', close: ['.legend-more'] },
]

/** Enter 로 넘어가는 것 — 그 판에 단추가 하나뿐인 자리만 (고를 것이 있는 판은 없다) */
export const ENTER_LAYERS: readonly TopLayer[] = [
  { sel: 'dialog[open]' }, { sel: '#bootcards' }, { sel: '#ktrailer' }, { sel: '#opening' }, { sel: '#crwrap' }, { sel: '#kstart:not(.ks-under)' }, { sel: '.ap .loadcov:not(.out)' }, { sel: '.ap.tply-on' },
  { sel: '.ap .dpov.parley-open', close: [act('dp-parley-next')] },
  { sel: '.ap :is(.cloudpick, .warnpop, .bringov, .rbov, .saveov, .scaskpop, .bview, .guidebox, .ascfx, .stov, .dpov, .nightov)' },
  { sel: '.ap .cere.btl-dealt' }, // 고를 카드가 놓인 판 — Enter 로 고르기를 버리지 않는다 (12-27)
  { sel: '.ap .cere.btly', close: ['.btl-go:not([hidden], [disabled])'] },
  { sel: '.ap .cere.invade' }, { sel: '.ap .cere:not(.out)', close: ['.cok'] },
  { sel: '.ap .wr' }, { sel: '.ap .townov' },
  { sel: '.ap.modal-open .modal', close: [act('land-ok'), act('rep-close')] },
  { sel: '.ap .prologue:not(.out)', close: [act('pl-next'), ''] },
]

/** 맨 위 하나 — click(이 단추를 누른다) · hold(닫지 않고 그 밑도 건드리지 않는다) · none(뜬 것이 없다) */
export function topHit<E extends Node1<E>>(doc: Node1<E>, layers: readonly TopLayer[]): TopHit<E> {
  for (const l of layers) {
    const box = doc.querySelector(l.sel)
    if (box === null) continue
    for (const c of l.close ?? []) {
      const el = c === '' ? box : box.querySelector(c)
      if (el !== null) return { kind: 'click', el, box }
    }
    return { kind: 'hold', box }
  }
  return { kind: 'none' }
}

/** 초점이 있는 단추가 맨 위 판에 덮여 있나 — 그 판 바깥의 단추면 자판이 닿으면 안 된다 */
export function isCovered<E extends { matches(sel: string): boolean; contains(x: E): boolean }>(hit: TopHit<E>, at: E): boolean {
  return hit.kind !== 'none' && at.matches('button, a, summary, [role="button"]') && !hit.box.contains(at)
}
