import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

test('지도는 다시 접속하면 새 해안을 받고 오프라인에서도 최근 해안을 쓴다', async () => {
  const cache = new Map<string, string>()
  const origin = 'https://example.org'
  let online = true
  let dispatch: (event: { request: Request; respondWith: (response: Promise<Response>) => void }) => void
  const reply = (body: string) => {
    const response = new Response(body)
    Object.defineProperty(response, 'type', { value: 'basic' })
    return response
  }
  runInNewContext(readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8'), {
    URL, Response,
    self: { location: { origin }, addEventListener(name: string, handler: typeof dispatch) { if (name === 'fetch') dispatch = handler } },
    caches: {
      async match(request: Request) { const content = cache.get(request.url); return content === undefined ? undefined : reply(content) },
      async open() { return { async put(request: Request, response: Response) { cache.set(request.url, await response.text()) } } },
    },
    async fetch() { if (!online) throw Error('offline'); return reply('새 지도') },
  })
  const read = (url: string) => new Promise<Response>((resolve) => dispatch({ request: new Request(url), respondWith: resolve })).then(r => r.text())
  const map = origin + '/hanbal/realm/map-han/tutorial.webp'
  const bundle = origin + '/hanbal/assets/realm-AB12cd34.js'
  cache.set(map, '옛 지도')
  cache.set(bundle, '같은 청크')
  assert.equal(await read(map), '새 지도')
  assert.equal(await read(bundle), '같은 청크')
  online = false
  assert.equal(await read(map), '새 지도')
})
