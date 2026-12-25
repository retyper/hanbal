// 등급 판(15세 · 스팀·스토브) 사본에 15세 그림을 바꿔 끼운다 (형 12-26 · docs/realm/LAUNCH-TODO.md 4번).
// 저장소의 public/ 은 건드리지 않는다. 형이 시험하는 사이트 판은 지금 그림 그대로다 (assets_r19/README.md).
//   1. assets_15/realm/<폴더>/<이름> 이 사본에 같은 경로로 있으면 덮어쓴다 (없는 파일은 새로 넣지 않는다)
//   2. 옛 초상으로 구운 숨 쉬는 영상(edition.RATED_STILL)은 사본에서 뺀다 · 게임은 VITE_RATED=1 이라 그 영상을 부르지 않는다
// 쓰는 법: node --experimental-strip-types desktop/rated-overlay.mjs [게임폴더] [--dry]
import { copyFileSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { RATED_STILL } from '../src/realm/edition.ts'

const here = dirname(fileURLToPath(import.meta.url))
export const SOURCE = join(here, '..', 'assets_15', 'realm')

/** 바꿔 끼울 파일 [원본, 사본 안 경로] — 보관용 다른 판(.a.jpg)과 원화(png)는 뺀다 */
export function overlayFiles(src = SOURCE) {
  const out = []
  const walk = (d, rel) => {
    for (const f of readdirSync(d).sort()) {
      const p = join(d, f)
      if (statSync(p).isDirectory()) walk(p, rel === '' ? f : `${rel}/${f}`)
      else if (/\.(jpg|webp|mp4)$/.test(f) && !/\.a\.[a-z0-9]+$/.test(f)) out.push([p, `realm/${rel}/${f}`])
    }
  }
  if (existsSync(src)) walk(src, '')
  return out
}

/** 사본에서 뺄 영상 — 그 장수의 모든 판(.2.mp4 …) */
export const stillVideo = (name) => { const m = /^(.+?)(\.\d+)?\.mp4$/.exec(name); return m !== null && RATED_STILL.has(m[1]) }

export function overlay(game, dry = false) {
  const files = overlayFiles()
  if (files.length === 0) throw new Error('assets_15/realm 이 비어 있다. 등급 판은 15세 그림 없이 만들지 않는다')
  let put = 0, cut = 0
  const missing = []
  for (const [from, rel] of files) {
    const to = join(game, rel)
    if (!existsSync(to)) { missing.push(rel); continue }
    if (!dry) copyFileSync(from, to)
    put++
  }
  const loops = join(game, 'realm', 'awaken-loop')
  if (existsSync(loops)) for (const f of readdirSync(loops)) if (stillVideo(f)) { if (!dry) rmSync(join(loops, f)); cut++ }
  return { put, cut, missing }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const game = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : join(here, 'game')
  const r = overlay(game, process.argv.includes('--dry'))
  console.log(`등급 판: 15세 그림 ${r.put}장 바꿈 · 옛 초상 영상 ${r.cut}개 뺌${r.missing.length > 0 ? ` · 사본에 없어 건너뜀 ${r.missing.join(', ')}` : ''}`)
}
