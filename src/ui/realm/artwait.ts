/**
 * 화면을 갈아 끼우기 전에 그 안의 그림을 받아 풀어 둔다 (형 11-30: 「전투나 마을 들어갔다 나갔다 할 때 화면이 깜빡인다」).
 * 새 판(마을 안 · VS 들머리)이 먼저 뜨고 바탕·초상이 몇 백 ms 뒤에 하나씩 들어차던 것 — 헤드리스로 잰 것은 tools/out/flicker/.
 * html 의 <img src> 와 style 의 url(...) 을 모아 Image.decode() 를 기다린다. 늦어도 maxMs 에 놓는다(못 받은 그림 때문에 화면이 멈추지 않게).
 */

/** 푼 그림을 잠깐 붙들어 둔다 — 놓으면 브라우저가 푼 것을 먼저 버린다 · 오래된 것부터 놓는다 */
const HOLD_MAX = 48
const held = new Map<string, HTMLImageElement>()

/** html 안의 그림 주소 — img 의 src 와 style 의 url(...) */
export function artUrls(html: string): string[] {
  const out = new Set<string>()
  for (const m of html.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g)) out.add(m[1]!.replaceAll('&amp;', '&'))
  for (const m of html.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) out.add(m[2]!.replaceAll('&amp;', '&'))
  return [...out].filter((u) => u !== '' && !u.startsWith('data:'))
}

/** 그림들을 받아 풀 때까지 — 다 됐거나 maxMs 가 지나면 풀린다 (실패한 그림은 기다리지 않는다) */
export function artReady(urls: readonly string[], maxMs: number): Promise<void> {
  const waits = urls.map((u) => {
    let im = held.get(u)
    if (im === undefined) {
      im = new Image()
      im.decoding = 'async'
      // 곧 보일 그림이다 — 같은 때 받는 싸움 소리 묶음보다 먼저 (11-30 잼: VS 초상이 소리 받기 뒤에 줄 서 1초 넘게 늦었다)
      im.fetchPriority = 'high'
      im.src = u
    } else held.delete(u)
    held.set(u, im)
    return im.decode().catch(() => undefined)
  })
  while (held.size > HOLD_MAX) held.delete(held.keys().next().value!)
  if (waits.length === 0) return Promise.resolve()
  return new Promise((done) => {
    const t = window.setTimeout(done, maxMs)
    void Promise.all(waits).then(() => { window.clearTimeout(t); done() })
  })
}
