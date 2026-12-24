/**
 * 후보 띠 폴더 검사 — 설치 관문과 같은 기술 검사(L2 대두 · L3 같은 사람 · L7 동작·화풍 · L8 칸마다 결·몸) + anim-check(발 줄·흔들림·잘림)
 *   node --experimental-strip-types tools/asset-check-dir.mjs <폴더>   → 띠마다 ✓/✗ 한 줄 · 하나라도 ✗ 면 exit 1
 * 그림 만드는 쪽(Codex)이 넘기기 전에 스스로 돌린다 (12-07 전수조사: 있던 검사를 아무도 안 돌렸다)
 */
import { readdirSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { inspectSpriteFiles } from './asset-lint.mjs'
import { spriteStrip } from './png.mjs'
const dir = process.argv[2]
const man = JSON.parse(readFileSync(new URL('../public/realm/anim-px/manifest.json', import.meta.url), 'utf8'))
const files = readdirSync(dir).filter(f => /^gen-.*\.png$/.test(f) && !f.includes('_hd')).map(f => ({ key: f.slice(0, -4), file: dir + '/' + f }))
const res = await inspectSpriteFiles(files)
for (const r of res) {
  const cell = man[r.key]?.cell, f = files.find(x => x.key === r.key).file
  let ac = ''
  if (cell) {
    const img = spriteStrip(f, cell, 20, 20); let sole = -1
    for (let y = 0; y < cell[1]; y++) for (let x = 0; x < cell[0]; x++) if (img.px[(y * img.w + x) * 4 + 3] > 110) sole = y
    const run = spawnSync('py', ['-3', '-X', 'utf8', '-I', fileURLToPath(new URL('./sprite-kit/anim-check.py', import.meta.url)), f, 'cw=' + cell[0], 'ch=' + cell[1], 'root=' + (cell[0] >> 1), 'foot=' + sole], { encoding: 'utf8' })
    ac = run.status === 0 ? 'anim 합격' : (run.stdout.split('\n').filter(l => l.startsWith('불합격')).map(l => l.replace(/\s+/g, ' ')).join(' / '))
  }
  const cs = r.issues.filter(i => i.startsWith('cellstyle')), other = r.issues.filter(i => !i.startsWith('cellstyle'))
  if (r.issues.length || ac !== 'anim 합격') process.exitCode = 1
  console.log((r.issues.length || ac !== 'anim 합격' ? '✗ ' : '✓ ') + r.key, '| L8 걸린 칸', new Set(cs.map(i => i.split(' ')[2])).size, '|', other.slice(0, 3).join(' ; '), '|', ac.slice(0, 200))
}
// 12-24 장수 한결같음(같은 몸 · 무기 차례) — 게임이 그 칸들을 어떻게 이어 쓰는가까지 본다 (tools/hero-consistency-lint.ts · 형 「돌개나 노을 같은 거 못 잡아냈다면 테스트가 쓰레기」)
const { lintStripDir } = await import(new URL('./hero-consistency-lint.ts', import.meta.url).href)
for (const i of lintStripDir(dir)) { process.exitCode = 1; console.log(`✗ gen-${i.hero} | 한결같음 ${i.rule} ${i.what} ${i.value} (기준 ${i.limit}) | ${i.note}`) }
