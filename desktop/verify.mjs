// 데스크톱 포장 시험. 숨긴 창으로 세 번 띄워(저장 유지 확인) 제목 화면·mp4·오디오·localStorage·종료를 검사한다.
// 사용: node verify.mjs [--packed]   (--packed 면 dist/win-unpacked 의 실행 파일을, 아니면 개발용 electron 을 쓴다)
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const here = dirname(fileURLToPath(import.meta.url))
const packed = process.argv.includes('--packed')
// --demo: 체험판 포장(dist-demo) 을 띄운다
const distDir = process.argv.includes('--demo') ? 'dist-demo' : 'dist'
const packedDir = process.env.SAMHAN_PACKED_DIR || join(here, distDir, 'win-unpacked')
const outDir = process.env.SAMHAN_OUT || 'D:/tmp-node'
mkdirSync(outDir, { recursive: true })
const commonAppData = packed ? process.env.SAMHAN_VERIFY_APP_DATA : undefined
const userData = commonAppData ? null : mkdtempSync(join(outDir, 'samhan-ud-'))
const expectedProfile = distDir === 'dist-demo' ? 'samhan-desktop-demo' : 'samhan-desktop'

function run(phase) {
  return new Promise((resolve) => {
    let cmd
    const args = ['--mute-audio']
    const env = { ...process.env, SAMHAN_OUT: outDir }
    if (userData === null) delete env.SAMHAN_USER_DATA
    else env.SAMHAN_USER_DATA = userData
    if (packed) {
      const executable = readdirSync(packedDir).find((n) => n.endsWith('.exe') && !/^(elevate|crashpad)/i.test(n))
      if (!executable) throw new Error('검수용 실행 파일 없음: ' + packedDir)
      cmd = join(packedDir, executable)
      env.SAMHAN_VERIFY_PHASE = phase
    }
    else { cmd = createRequire(import.meta.url)('electron'); args.push(join(here, 'verify-main.cjs'), phase) }
    const t0 = Date.now()
    const p = spawn(cmd, args, { cwd: here, env })
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    let err = ''
    p.stderr.on('data', (d) => { err = (err + d).slice(-4000) })
    p.once('error', (e) => { clearTimeout(kill); resolve({ error: e.message, err }) })
    const kill = setTimeout(() => { p.kill(); resolve({ timeout: true, out, err }) }, 150000)
    p.on('exit', (code, sig) => { clearTimeout(kill); const m = out.match(/VERIFY_RESULT (.*)/); resolve({ code, sig, ...(code === 0 ? {} : { err }), ms: Date.now() - t0, result: m ? JSON.parse(m[1]) : null }) })
  })
}

const r1 = await run('phase1')
const r2 = await run('phase2')
const r3 = await run('phase3')
console.log(JSON.stringify({ r1, r2, r3 }, null, 1))
const c1 = r1.result?.checks ?? {}, c2 = r2.result?.checks ?? {}, c3 = r3.result?.checks ?? {}
const rows = [
  ['제목 화면 렌더(스플래시 걷힘, PNG>200KB)', c1.title?.bytes > 200000 && r1.result?.splash === 'gone'],
  ['mp4(H.264) 재생', !!c1.video?.ok],
  ['AudioContext 생성', !!c1.audio?.ok],
  ['실시간 전장 열림·개전·대가 움직임 (app:// iframe)', !!c1.field?.ok],
  ['localStorage 쓰기', c1.lsWrite === 'persist-42'],
  ['재실행 뒤 localStorage 유지', c2.lsRead === 'persist-42'],
  ['시험 키 제거', c2.lsAfterRemove === null],
  ['새 프로필에서 다른 판의 이어 하기 없음', c1.cleanStart === true],
  ['외부 통신 차단 상태에서 더보기와 로그인 요구 없음', c1.noLogin === true],
  ['배우는 판 첫 실행·종료·이어 하기에서 날짜와 곡식 일치',
    !!c1.saved?.date && !!c1.saved?.grain && c1.saved.date === c2.resumed?.date && c1.saved.grain === c2.resumed?.grain],
  ['1장을 새로 시작해 몇 달을 넘김', !!c3.play?.ok],
  ['없는 파일을 부르지 않음', [r1, r2, r3].every((r) => r.result?.miss?.length === 0)],
  ['정상 종료(1회차)', r1.code === 0 && !r1.timeout],
  ['정상 종료(2회차)', r2.code === 0 && !r2.timeout],
  ['정상 종료(3회차)', r3.code === 0 && !r3.timeout],
]
if (commonAppData) rows.push([
  '같은 Windows 데이터 루트 아래 판별 저장 폴더 유지',
  [r1, r2, r3].every((r) => r.result?.profile === expectedProfile),
])
let fail = 0
for (const [n, ok] of rows) { console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) fail++ }
if (userData !== null) rmSync(userData, { recursive: true, force: true })
process.exit(fail ? 1 : 0)
