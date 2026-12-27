/**
 * 글 속 이모지를 게임 표식 그림으로 (12-27).
 *
 * ⚔ ⏳ 🔒 같은 글자는 기기마다 다른 그림으로 나오고(윈도우 · 애플 · 스팀덱) 손으로 그린 게임 그림과 결이 안 맞았다.
 * 글(i18n)은 그대로 두고, 화면에 붙는 글에서만 표식으로 바꾼다 — 표식은 글자 빛깔을 그대로 받는 한 빛깔 그림(마스크)이라 어두운 단추 위에서도 읽힌다.
 * 그림은 public/realm/icon/sy-*.png · mk-*.png. 캔버스와 SVG 글, title 같은 속성은 건드리지 않는다.
 *
 * 바뀐 곳만 고치는 판(morph.ts)은 새 글도 먼저 markTree 로 바꾼 뒤 견준다 — 아니면 표식 자리마다 「달라졌다」고 보고 매번 갈아 끼운다.
 */
export const MARKS: Readonly<Record<string, string>> = {
  '⚔': 'sy-war', '⏳': 'sy-wait', '🔒': 'sy-lock', '🔓': 'sy-unlock', '🔨': 'sy-hammer', '⚡': 'sy-bolt', '👁': 'sy-eye', '📌': 'sy-pin',
  '⚙': 'sy-gear', '📜': 'sy-scroll', '👆': 'sy-hand', '👉': 'sy-hand mkr', '👇': 'sy-hand mkd', '🔥': 'sy-flame', '🎯': 'sy-target', '⛓': 'sy-knot',
  '✨': 'sy-spark', '🔗': 'sy-knot', '💗': 'sy-heart', '♥': 'sy-heart', '🌙': 'sy-moon', '🔔': 'sy-bell', '🏯': 'sy-gate', '☠': 'sy-fall',
  '🔊': 'sy-sound', '⚠': 'sy-warn', '❄': 'sy-snow', '🧭': 'sy-steps', '⏸': 'sy-tent', '⌂': 'sy-home', '📲': 'sy-get',
  '🏹': 'mk-bow', '🛡': 'mk-shield', '🪓': 'mk-axe', '⚓': 'mk-boat',
}
const RE = new RegExp(`(${Object.keys(MARKS).join('|')})\\uFE0F?`, 'u')
const SKIP: ReadonlySet<string> = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'TITLE', 'OPTION'])
const HTML = 'http://www.w3.org/1999/xhtml'

export type MarkPart = { readonly text: string } | { readonly mark: string; readonly was: string }

/** 글을 조각으로 — 이모지 자리는 표식 이름, 나머지는 글 (이모지가 없으면 null) */
export function markParts(s: string): readonly MarkPart[] | null {
  if (!RE.test(s)) return null
  const out: MarkPart[] = []
  let rest = s
  for (let m = RE.exec(rest); m !== null; m = RE.exec(rest)) {
    if (m.index > 0) out.push({ text: rest.slice(0, m.index) })
    out.push({ mark: MARKS[m[1]!]!, was: m[1]! })
    rest = rest.slice(m.index + m[0].length)
  }
  if (rest !== '') out.push({ text: rest })
  return out
}

/** 그림 자리(…/realm/) — watchMarks 가 켠다. 켜기 전에는 아무것도 바꾸지 않는다 */
let art: string | null = null

function swap(t: Text): void {
  const p = t.parentNode
  if (art === null || p === null) return
  if (p.nodeType === Node.ELEMENT_NODE && (SKIP.has((p as Element).tagName) || (p as Element).namespaceURI !== HTML)) return
  const parts = markParts(t.data)
  if (parts === null) return
  // 이름이 따로인 요소로 — <i>·<span> 을 쓰면 단추와 칩의 i·span 꾸밈이 걸린다. 글과 함께면 한 덩이로 묶는다(가로 배치에서 둘로 갈라져 벌어진다)
  const nodes = parts.map((x): Node => {
    if ('text' in x) return document.createTextNode(x.text)
    const [name, turn] = x.mark.split(' ')
    const i = document.createElement('x-mk')
    if (turn !== undefined) i.className = turn
    i.style.setProperty('--mk', `url("${art}icon/${name}.png")`)
    i.setAttribute('role', 'img'); i.setAttribute('aria-label', x.was)
    return i
  })
  if (nodes.length === 1) { t.replaceWith(nodes[0]!); return }
  const w = document.createElement('x-mw')
  w.append(...nodes)
  t.replaceWith(w)
}

/** 이 조각 안의 글을 모두 표식으로 — 화면에 붙이기 전의 판에도 쓴다 */
export function markTree(n: Node): void {
  if (art === null) return
  if (n.nodeType === Node.TEXT_NODE) { swap(n as Text); return }
  const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), hits: Text[] = []
  for (let t = w.nextNode() as Text | null; t !== null; t = w.nextNode() as Text | null) if (RE.test(t.data)) hits.push(t)
  for (const t of hits) swap(t)
}

/** 이 판의 글을 지켜본다 — 새로 붙는 글마다 그리기 전에 바꾼다 (한 쪽에 한 번만 부른다) */
export function watchMarks(root: HTMLElement, base: string): void {
  if (art !== null) return
  art = base
  const css = document.createElement('style')
  css.textContent = 'x-mk { display: inline-block; width: 1.12em; height: 1.12em; vertical-align: -.2em; background: currentColor; -webkit-mask: var(--mk) center / contain no-repeat; mask: var(--mk) center / contain no-repeat; } x-mk.mkr { transform: rotate(90deg); } x-mk.mkd { transform: rotate(180deg); }'
  document.head.append(css)
  markTree(root)
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'characterData') { if (RE.test((m.target as Text).data)) swap(m.target as Text) } else for (const n of m.addedNodes) markTree(n)
    }
  }).observe(root, { childList: true, subtree: true, characterData: true })
}
