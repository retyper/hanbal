/**
 * 영어 화면에 남은 한글 — landscape-audit 이 떠 둔 글(<out>/text/*.json)에서 한글이 든 조각만 화면마다 모은다.
 *   node --experimental-strip-types tools/landscape-audit.ts --lang en --text --size 1280x720 --jobs 2 --out tools/out/en
 *   node --experimental-strip-types tools/i18n-left.ts tools/out/en        → 남은 조각 · 끝에 「남은 곳 N」 · 있으면 나가는 값 1
 * 언어 고르는 단추의 「한국어」는 일부러 한글이라 뺀다.
 */
import { readdirSync, readFileSync } from 'node:fs'

const dir = `${process.argv[2] ?? 'tools/out/en'}/text`
const OK = new Set(['한국어'])
const seen = new Map<string, Set<string>>()
const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
let failed = 0
for (const f of files) {
  const data = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as { nodes: string[]; attrs: string[]; pseudo: string[] } | { err: string } | null
  if (data === null || 'err' in data) { failed++; console.log(`글을 못 뜸: ${f}`); continue }
  for (const s of [...data.nodes, ...data.attrs, ...data.pseudo]) {
    const text = s.trim()
    if (!/[가-힣]/.test(text) || OK.has(text)) continue
    seen.set(text, (seen.get(text) ?? new Set()).add(f.replace('.json', '')))
  }
}
for (const [text, at] of [...seen].sort((a, b) => b[1].size - a[1].size)) console.log(`${String(at.size).padStart(3)}  ${text.slice(0, 110)}  ← ${[...at].slice(0, 3).join(' · ')}`)
console.log(`화면 ${files.length} · 못 뜬 것 ${failed} · 남은 곳 ${seen.size}`)
process.exitCode = seen.size > 0 || failed > 0 ? 1 : 0
