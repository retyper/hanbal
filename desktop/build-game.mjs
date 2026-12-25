// 웹판을 desktop/game 으로 빌드하고, 포장에 필요 없는 것(작업 폴더·검토용 파일)을 덜어낸다.
// base 는 '/' 그대로 — app://game/ 이 루트이므로 Pages 배포(PUBLIC_BASE)와 충돌하지 않는다.
import { execSync } from 'node:child_process'
import { rmSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repo = join(here, '..')
const out = join(here, 'game')
rmSync(out, { recursive: true, force: true })
// --demo: 스팀 Next Fest 체험판 (src/realm/edition.ts · 배우는 판 + 1장 + 열전 숲)
const demo = process.argv.includes('--demo')
// --rated: 스팀·스토브에 내는 15세 판 (src/realm/edition.ts RATED · rated-overlay.mjs)
const rated = process.argv.includes('--rated')
execSync(`npx vite build --outDir "${out}" --emptyOutDir${demo ? ' --mode demo' : ''}`, { cwd: repo, stdio: 'inherit', env: { ...process.env, ...(rated ? { VITE_RATED: '1' } : {}) } })

for (const p of ['_tmp', 'sound-picker.html', 'sw.js']) rmSync(join(out, p), { recursive: true, force: true })
for (const f of readdirSync(out)) if (/^KakaoTalk_/.test(f)) rmSync(join(out, f))
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.x-.*\.mp4$/.test(f)) rmSync(p) } }
walk(out)
if (!existsSync(join(out, 'realm.html'))) throw new Error('realm.html 이 없다')
// 게임이 부를 수 없는 파일은 사이트 판과 같은 규칙으로 뺀다 (화질을 낮추는 다시 굽기는 하지 않는다 · 12-25)
execSync(`node --experimental-strip-types "${join(repo, 'tools', 'pages-shrink.mjs')}" "${out}" --drop-only`, { cwd: repo, stdio: 'inherit' })
// 체험판에 나올 수 없는 장수의 영상 · 전투 그림 (형 12-25)
if (demo) execSync(`node --experimental-strip-types "${join(here, 'demo-drop.mjs')}" "${out}"`, { cwd: repo, stdio: 'inherit' })
if (rated) execSync(`node --experimental-strip-types "${join(here, 'rated-overlay.mjs')}" "${out}"`, { cwd: repo, stdio: 'inherit' })
if (process.env.SHRINK !== '0') execSync('node "' + join(here, 'shrink-media.mjs') + '" "' + out + '"', { stdio: 'inherit' })
console.log('game build ok →', out)
