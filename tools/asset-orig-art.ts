// 띠 키 → 원화 경로 (각성 띠는 각성 원화 · 기본 띠는 초상 · 이름 띠는 art.ts 의 옛 짝으로) · tools/asset-orig-vision.mjs 가 부른다
import { bustOf } from '../src/realm/data/art.ts'
import { existsSync, readFileSync } from 'node:fs'
const src = readFileSync('src/realm/data/art.ts', 'utf8')
const lit = src.slice(src.indexOf('const LEGACY_GEN_OWN')).split('\n')[0]
const own = [...(lit ?? '').matchAll(/'?([\w-]+)'?:\s*'([\w-]+)'/g)].map((m) => [m[1]!, m[2]!])
for (const k of process.argv.slice(2)) {
  const aw = k.startsWith('gen-aw1-'), name = k.replace(/^gen-(aw1-)?/, '').replace(/^base-/, '')
  let bust: string | undefined = k.includes('base-') ? name : undefined
  if (bust === undefined) { const id = own.find(([, g]) => g === name)?.[0]; bust = id !== undefined ? bustOf(id) : undefined }
  const c = [aw ? `public/realm/awaken-hd/${bust}.jpg` : '', aw ? `public/realm/awaken/${bust}.jpg` : '', `public/realm/bust-hd/${bust}.jpg`].filter((p) => p && existsSync(p))
  console.log(k, bust, c[0] ?? '없음')
}
