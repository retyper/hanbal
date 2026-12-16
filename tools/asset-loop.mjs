#!/usr/bin/env node
/**
 * 띠 고리 — Codex 가 쉬지 않고 띠를 다시 그리고, 관문이 바로 거르고, 떨어지면 흠을 적어 다시 시킨다 (형 12-08 「루프엔지니어링 제대로 적용 안 된 것 같은데 · 챗지피티도 에셋 만들기랑 프레임 강화에 더 심혈을」).
 *
 * 전엔 Claude 가 주문서를 손으로 써서 Codex 를 한 번씩 깨웠다 → 그 사이 Codex 가 놀았다. 이제는:
 *   큐(칸별 결·몸 L8 · 대두 L2 기준선에서) → 묶음(BATCH 명)마다 주문서 자동 → codex exec → 끝나면 다음 묶음을 먼저 띄우고(그리는 동안)
 *   방금 묶음을 관문(assets:repair --prepare --review=claude · L2~L8 · 눈 검수)에 → 붙으면 형 비교판에 쌓고, 떨어지면 흠을 다음 주문에 (TRIES 번까지).
 * 게임에 넣기는 여기서 하지 않는다 — 형이 비교판을 보고 「넣어」한 것만 tools/asset-owner-approvals.json 에 적고 --apply (asset-repair-workflow).
 * 무거운 일은 둘까지: Codex 한 실행 + 관문 하나 (메모리 watch-pc-resources).
 *
 *   node tools/asset-loop.mjs seed [--only gen-base,gen-aw1]   큐 채우기 (기준선에서 · 이미 있는 키는 그대로)
 *   node tools/asset-loop.mjs tick                              한 걸음 (끝난 실행 거두기 · 관문 · 다음 묶음 띄우기)
 *   node tools/asset-loop.mjs run [--every 90]                  큐가 빌 때까지 tick 을 되풀이
 *   node tools/asset-loop.mjs status                            큐 현황 · 형 승인 기다리는 것
 * 기록은 D:/에셋창고/asset-loop (C 드라이브에 쓰지 않는다 · CLAUDE.md).
 */
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { ASSET_ROOT } from './data-disk.mjs'
import { fileURLToPath } from 'node:url'
import { origArtOf, origReview, origBoard, isWoman, ANCHOR } from './asset-orig-vision.mjs'
import { downedLint } from './downed-lint.mjs'
// 돈 나가는 Claude API(눈 검수·원화 관문·쓰러짐 린트)는 형이 그 실행을 허락할 때만 (12-16 · tools/asset-vision.mjs apiKey 잠금과 같은 스위치)
const PAID = process.env.HANBAL_CLAUDE_API_ALLOW === '1'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
/** 자료 하드 — 12-16 새 윈도우 뒤 옛 D: 가 F: 가 됐다. D 로 되돌리면 D 를 쓴다 */
const DISK = ASSET_ROOT.slice(0, 2)
const HOME = process.env.ASSET_LOOP_HOME ?? `${DISK}/에셋창고/asset-loop`
const STATE = join(HOME, 'state.json')
// npm -g @openai/codex 의 실행 파일 (12-16 · 옛 Codex 앱 경로는 옛 C 와 함께 사라짐)
const CODEX = process.env.CODEX_EXE ?? join(process.env.APPDATA ?? '', 'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe')
// 로그인은 새 윈도우의 기본 자리(~/.codex) · 옛 F:/.codex 는 옛 계정 소유라 못 읽는다
const CODEX_HOME = process.env.CODEX_HOME_DIR ?? join(homedir(), '.codex')
// 12-16 밤: 새 윈도우에서 Codex 앱의 샌드박스 서비스가 격리 계정을 잡고 있어 CLI 의 workspace-write 가 명령마다 관리자 허용 창을 띄우고 실패했다(형 「몇번씩이나 예를 해야」) · 형 허락으로 격리 없이 · 되돌리려면 CODEX_SANDBOX=workspace-write
const SANDBOX = process.env.CODEX_SANDBOX ?? 'danger-full-access'
const BATCH = Number(process.env.ASSET_LOOP_BATCH ?? 3)
/** Codex 줄 수 — 그림은 서버에서 구워 PC 부담이 작다 (형 12-08 「크레딧 넘쳐나니 빨리」) · 관문은 하나씩 */
const LANES = Number(process.env.ASSET_LOOP_LANES ?? 3)
const TRIES = 3
/** 형이 정해 둔 것 — 고리에 넣지 않는다 (12-08 네 번 떨어져 지금 띠 그대로) */
const SKIP = new Set(['gen-base-g-38-chopal-palmae', 'gen-base-w-83-gyeonji-beodeul'])

const args = process.argv.slice(2)
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19)
const log = (s) => { const line = `${now()} ${s}`; console.log(line); appendFileSync(join(HOME, 'loop.log'), line + '\n') }
mkdirSync(HOME, { recursive: true })

const load = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : { items: {}, runs: [], next: 1 })
const save = (s) => writeFileSync(STATE, JSON.stringify(s, null, 1) + '\n')
const manifest = () => JSON.parse(readFileSync(join(ROOT, 'public/realm/anim-px/manifest.json'), 'utf8'))
const hdReg = () => JSON.parse(readFileSync(join(ROOT, 'tools/sprite-kit/hero-hd2.json'), 'utf8'))
const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }

/** 큐 채우기 — 비각성 장수 띠(gen-base) 먼저, 각성(gen-aw1)은 그 뒤(형 12-14 「비각성 먼저 완성도 있게」), 그다음 걸린 칸이 많은 차례 */
function seed(s) {
  const base = JSON.parse(readFileSync(join(ROOT, 'tools/asset-lint-baseline.json'), 'utf8'))
  const cells = new Map()
  for (const e of base.L8 ?? []) { const [k, , n] = e.split(':'); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(Number(n)) }
  for (const k of base.L2 ?? []) if (!cells.has(k)) cells.set(k, [])
  const big = new Set(base.L2 ?? [])
  const only = opt('only')?.split(',')
  const man = manifest()
  let n = 0
  for (const [k, cs] of cells) {
    if (SKIP.has(k) || s.items[k] !== undefined || man[k] === undefined) continue
    if (only !== undefined && !only.some((p) => k.startsWith(p))) continue
    const hero = k.startsWith('gen-base-') || k.startsWith('gen-aw1-')
    s.items[k] = { status: 'queued', cells: cs.sort((a, b) => a - b), bigHead: big.has(k), tries: 0, notes: [], pri: (k.startsWith('gen-base-') ? 2000 : hero ? 1000 : 0) + cs.length + (big.has(k) ? 50 : 0) }
    n++
  }
  log(`큐에 ${n}개 더함 · 모두 ${Object.keys(s.items).length}`)
}

/** 주문서 한 장 — 공통 규칙(공통.md) + 사람마다 흠 */
function order(s, batch, keys) {
  const man = manifest(), hd = hdReg()
  const dir = join(HOME, `b${batch}`)
  mkdirSync(join(dir, 'out'), { recursive: true })
  const rows = keys.map((k) => {
    const it = s.items[k], m = man[k], h = hd[k.slice(4)]
    it.orig ??= origArtOf(k)
    const anc = ANCHOR[isWoman(k, it.orig) ? 'w' : 'm'].map((a) => `public/realm/anim-px/${a}.png`).join(' · ')
    const flaw = [it.owner ? `★형 주문: ${it.owner}` : '', ...it.notes.slice(-2).map((x) => `지난 관문에서 떨어진 까닭: ${x}`)].filter(Boolean).join('<br>') || '-'
    return `| ${k} | ${it.orig ?? '없음(멈추고 전달에 적기)'} | ${anc} (0번 칸) | ${m.cell[0]}×${m.cell[1]} · 발 ${m.feet} | ${h ? `HD ${h.cell[0]}×${h.cell[1]} · ${h.cols}열 · 발 ${h.feet}` : '없음'} | ${flaw.replace(/\|/g, '/')} |`
  })
  const text = `# 띠 고리 ${batch}번 묶음 (${now()} · tools/asset-loop.mjs 가 썼다 · Codex 는 그림만)

규칙은 \`${join(HOME, '공통.md')}\` 를 먼저 끝까지 읽고 그대로 따른다. 쓰기는 \`${dir}/\` 아래만 (out/ · 전달.md).
**원화가 기준이다.** 얼굴·나이·몸집·머리·옷·색·소품은 원화 그대로, 몸 비율과 도트 결은 승인 띠 그대로. 지금 띠(public/realm/anim-px/<키>.png)는 말을 탔는지·무기 손·칸 안 크기만 본다 · 지금 띠의 얼굴·비율·소품은 따르지 않는다(옛 잘못이 있다). 경로는 저장소(D:/flutter/arrow_game_one) 기준.

| 키 | 원화 (기준) | 승인 띠 (비율·결 기준) | 일반판 칸 | HD | 지난 흠 |
| --- | --- | --- | --- | --- | --- |
${rows.join('\n')}

사람마다 끝나면 \`${dir}/전달.md\` 에 줄을 바로 더한다.
`
  writeFileSync(join(dir, '주문.md'), text)
  return dir
}

function launch(s) {
  // 비각성(gen-base) 먼저 — 각성은 비각성 띠가 다 나간 뒤 (형 12-14 「비각성 먼저 완성도 있게」)
  // 형 12-14 「비각성 먼저」 → 12-16 밤 형 「각성띠도 해」로 다시 엶 · 비각성이 큐에 있으면 늘 먼저 · 각성은 ASSET_LOOP_LANES=1 BATCH=1 로 한 사람씩(12-14 각성 여럿 한꺼번에 두 번 떨어짐)
  const rank = ([k, v]) => (k.startsWith('gen-base-') ? 1e6 : 0) + v.pri
  const keys = Object.entries(s.items).filter(([k, v]) => v.status === 'queued' && (k.startsWith('gen-base-') || k.startsWith('gen-aw1-'))).sort((a, b) => rank(b) - rank(a)).slice(0, BATCH).map(([k]) => k)
  if (keys.length === 0) return false
  const batch = s.next++
  const dir = order(s, batch, keys)
  const env = { ...process.env, CODEX_HOME }
  mkdirSync(join(CODEX_HOME, 'generated_images'), { recursive: true })
  // 주문서 속 옛 D: 경로를 지금 자료 하드로 (12-16)
  if (DISK !== 'D:') { const f = join(dir, '주문.md'); writeFileSync(f, readFileSync(f, 'utf8').replace(/\bD:([\\/])/g, `${DISK}$1`).replace(/[DF]:[\\/]flutter[\\/]arrow_game_one/g, ROOT.replace(/\\/g, '/'))) }
  const out = openSync(join(dir, 'run.log'), 'a'), err = openSync(join(dir, 'run.err'), 'a'), inp = openSync(join(dir, '주문.md'), 'r')
  const p = spawn(CODEX, ['exec', '-C', dir, '--skip-git-repo-check', '-s', SANDBOX, ...(SANDBOX === 'workspace-write' ? ['--add-dir', join(CODEX_HOME, 'generated_images')] : []), '-o', join(dir, 'run-last.md'), '-'], { env, stdio: [inp, out, err], detached: true, windowsHide: true })
  p.unref()
  for (const k of keys) { s.items[k].status = 'drawing'; s.items[k].batch = batch; s.items[k].tries++ }
  s.runs.push({ batch, pid: p.pid, keys, started: now() })
  log(`${batch}번 묶음 띄움 pid ${p.pid}: ${keys.join(' · ')}`)
  return true
}

/** 관문 하나 — 붙으면 passed (형 승인 기다림) · 떨어지면 흠을 적고 다시 큐로 (TRIES 까지) */
async function gate(s, batch, k) {
  const it = s.items[k], dir = join(HOME, `b${batch}`, 'out')
  if (!existsSync(join(dir, `${k}.png`))) { fail(s, k, 'Codex 가 그림을 내지 않음'); return }
  const G = join(HOME, 'gate', `b${batch}`, k)
  mkdirSync(G, { recursive: true })
  for (const f of [`${k}.png`, `${k}_hd.png`, `${k}-native-hd.json`]) if (existsSync(join(dir, f))) copyFileSync(join(dir, f), join(G, f))
  const Q = `${G}.queue.json`
  writeFileSync(Q, JSON.stringify([{ key: k, motion: 'all', findings: [`띠 고리 ${batch}번 · 0번 칸 결로 20칸`] }]) + '\n')
  const r = spawnSync('npm', ['run', '-s', 'assets:repair', '--', G, Q, '--prepare', ...(PAID ? ['--review=claude'] : [])], { cwd: ROOT, shell: true, encoding: 'utf8', timeout: 900_000 })
  let rep = null
  try { rep = JSON.parse(readFileSync(join(G, 'report.json'), 'utf8')) } catch { /* 아래에서 실패로 */ }
  const x = (rep?.report ?? rep ?? []).find?.((e) => e.key === k)
  if (x === undefined) { fail(s, k, `관문이 답을 못 냄 (${((r.stderr ?? '').split('\n').find((l) => /^\w*Error:/.test(l)) ?? (r.stderr ?? '').split('\n').filter(Boolean).pop() ?? '').slice(0, 160)})`); return }
  // 12-16 형 「검수랑 린트는 llm 안 쓴 자동인 줄 알았는데 또 크레딧 써버렸네」 — API 잠금이면 숫자 검사만 붙은 띠를
  //   탈락으로 세지 않고 원화판·비교판(파이썬 · 무료)을 만들어 「눈 검수 대기」로 둔다. 눈 검수는 Claude Code 창에서 직접 본다.
  if (!PAID && !(x.issues ?? []).length && /visual review has not passed/i.test(x.status ?? '')) {
    let o = null
    try { o = origBoard(k, join(G, `${k}.png`), join(HOME, 'orig')) } catch (e) { fail(s, k, `원화판 오류 ${String(e.message ?? e).slice(0, 120)}`); return }
    it.status = 'eye'; it.sha1 = x.sha1; it.hdSha1 = x.hdSha1 ?? null; it.gate = G
    mkdirSync(join(HOME, 'boards'), { recursive: true })
    if (o) copyFileSync(o.board, join(HOME, 'boards', `${k}-orig.png`))
    board(k, join(G, `${k}.png`))
    appendFileSync(join(HOME, '눈-검수-대기.md'), `- ${now()} ${k} · ${batch}번 · sha1 ${x.sha1}${x.hdSha1 ? ` · hd ${x.hdSha1}` : ''} · gate ${G}${isWoman(k, it.orig) ? ' · 여장수(쓰러짐 칸 직접)' : ''}\n`)
    log(`숫자 검사 통과 · 눈 검수 대기 ${k}`)
    return
  }
  if (x.status === 'needs-owner-approval' || x.status === 'eligible') {
    // 원화 관문 (형 12-08 「원화 기준으로 · 괴물 같은 걸 왜 못 찾지」) · 칸끼리만 보던 눈 검수 뒤에 원화·승인 띠와 견준다
    let o
    try { o = await origReview(k, join(G, `${k}.png`), join(HOME, 'orig'), it.ownerEn ?? '') } catch (e) { fail(s, k, `원화 관문 오류 ${String(e.message ?? e).slice(0, 120)}`); return }
    if (!o.pass) { fail(s, k, '원화 관문: ' + o.problems.map((q) => `${q.cell ?? '-'}칸 ${q.kind}: ${q.what}`).join(' / ').slice(0, 900)); return }
    // 쓰러짐 린트 — 여장수는 쓰러짐 칸만 따로 · 승인 견본 셋과 나란히 · 세 번 물어 셋 다 대면 탈락 (형 12-08 「또 해부학적으로 엉망 · 이게 몇 번째야 · 린트 개발하라고 했잖아」)
    if (isWoman(k, it.orig)) {
      let d
      try { d = await downedLint(k, join(G, `${k}.png`)) } catch (e) { fail(s, k, `쓰러짐 린트 오류 ${String(e.message ?? e).slice(0, 120)}`); return }
      if (!d.pass) { fail(s, k, '쓰러짐 린트: ' + d.problems.map((q) => q.what).join(' / ')); return }
      log(`쓰러짐 린트 통과 ${k} ${JSON.stringify(d.hits)}`)
      it.downed = d.hits
    }
    it.status = 'passed'; it.sha1 = x.sha1; it.hdSha1 = x.hdSha1 ?? null; it.gate = G
    mkdirSync(join(HOME, 'boards'), { recursive: true })
    copyFileSync(o.board, join(HOME, 'boards', `${k}-orig.png`))
    board(k, join(G, `${k}.png`))
    appendFileSync(join(HOME, '형-승인-대기.md'), `- ${now()} ${k} · ${batch}번 · sha1 ${x.sha1}${x.hdSha1 ? ` · hd ${x.hdSha1}` : ''} · 원화판 boards/${k}-orig.png · 비교판 boards/${k}.jpg${it.downed ? ` · 쓰러짐 린트 ${JSON.stringify(it.downed)}` : ''}\n`)
    log(`관문 통과 ${k}`)
    return
  }
  let eye = ''
  try { const c = JSON.parse(readFileSync(join(G, 'asset-vision-cache.json'), 'utf8')); eye = Object.values(c).filter((v) => !v.same).flatMap((v) => v.problems.map((q) => `칸${q.cell} ${q.what}`)).join(' / ') } catch { /* 눈 검수 전에 떨어짐 */ }
  fail(s, k, [x.status, ...(x.issues ?? []), eye].filter(Boolean).join(' / ').slice(0, 600))
}
function fail(s, k, why) {
  const it = s.items[k]
  it.notes.push(why)
  it.status = it.tries >= TRIES ? 'held' : 'queued'
  log(`관문 탈락 ${k} (${it.tries}/${TRIES}) ${why.slice(0, 200)}`)
}

/** 형 비교판 — 지금 띠와 새 띠 여섯 칸씩 (서기·걷기·공격 둘·맞음·쓰러짐) */
function board(k, file) {
  mkdirSync(join(HOME, 'boards'), { recursive: true })
  spawnSync('py', ['-3', '-X', 'utf8', '-I', join(ROOT, 'tools/asset-loop-board.py'), join(ROOT, 'public/realm/anim-px/manifest.json'), k, join(ROOT, `public/realm/anim-px/${k}.png`), file, join(HOME, 'boards', `${k}.jpg`)], { encoding: 'utf8' })
}

/** Codex 사용량 한도에 걸린 실행이면 다시 해도 되는 때(ms) · 아니면 null (run.err 의 「try again at Dec 10th, 2026 4:38 PM」) */
function limitHit(batch) {
  let e = ''
  try { e = readFileSync(join(HOME, `b${batch}`, 'run.err'), 'utf8').slice(-6000) } catch { return null }
  if (!/usage limit|rate limit/i.test(e)) return null
  const m = e.match(/try again at ([A-Z][a-z]{2})[a-z]* (d+)(?:st|nd|rd|th)?, (d{4}) (d+):(d+) ?([AP]M)/)
  if (m) {
    const [, mon, d, y, h, mi, ap] = m
    const t = new Date(`${mon} ${d} ${y} ${(+h % 12) + (ap === 'PM' ? 12 : 0)}:${mi}:00`)
    if (!Number.isNaN(+t)) return +t + 2 * 60000
  }
  return Date.now() + 60 * 60000
}

async function tick() {
  const s = load()
  const done = s.runs.filter((r) => !r.gated && !alive(r.pid))
  const drawing = s.runs.filter((r) => !r.gated && alive(r.pid)).length
  // 사용량 한도: 그림을 못 낸 사람은 탈락으로 세지 않고(기회 돌려줌) 큐로 · 풀릴 때까지 새 묶음을 안 띄운다
  // (형 12-08 「You're out of Codex usage」 · 한도에 걸린 줄 모르고 50번의 기회를 「그림을 내지 않음」으로 태웠다)
  for (const r of done) {
    const until = limitHit(r.batch)
    if (until === null) continue
    r.limited = true
    s.pauseUntil = Math.max(s.pauseUntil ?? 0, until)
    log(`${r.batch}번 묶음: Codex 사용량 한도 · 못 그린 사람은 기회 돌려주고 큐로 · ${new Date(s.pauseUntil).toLocaleString('ko-KR')} 까지 새 묶음 쉼`)
  }
  // 끝난 실행이 있으면 다음 묶음을 먼저 띄운다 (Codex 가 그리는 동안 관문을 돈다)
  if ((s.pauseUntil ?? 0) <= Date.now()) for (let n = drawing; n < LANES; n++) if (!launch(s)) break
  save(s)
  for (const r of done) {
    log(`${r.batch}번 묶음 끝남 → 관문`)
    for (const k of r.keys) {
      if (r.limited && !existsSync(join(HOME, `b${r.batch}`, 'out', `${k}.png`))) { const it = s.items[k]; it.status = 'queued'; it.tries = Math.max(0, it.tries - 1); save(s); continue }
      await gate(s, r.batch, k); save(s)
    }
    r.gated = now(); save(s)
  }
  return s.runs.some((r) => !r.gated) || Object.values(s.items).some((v) => v.status === 'queued')
}

function status() {
  const s = load(), c = {}
  for (const v of Object.values(s.items)) c[v.status] = (c[v.status] ?? 0) + 1
  console.log(JSON.stringify(c), '· 실행', s.runs.filter((r) => !r.gated).map((r) => `${r.batch}(pid ${r.pid}${alive(r.pid) ? '' : ' 끝'})`).join(' ') || '없음')
  for (const [k, v] of Object.entries(s.items)) if (v.status === 'passed') console.log('  승인 기다림', k, v.sha1)
  for (const [k, v] of Object.entries(s.items)) if (v.status === 'eye') console.log('  눈 검수 대기(Claude Code 창)', k, v.sha1)
  for (const [k, v] of Object.entries(s.items)) if (v.status === 'held') console.log('  멈춤', k, v.notes.at(-1)?.slice(0, 120))
}

/** 방법이 바뀌어 다시 그릴 것 · 붙었던 것을 원화 관문 결과와 함께 큐 앞으로 (tries 0) */
function requeue(s) {
  const r = existsSync(join(HOME, 'orig-recheck.json')) ? JSON.parse(readFileSync(join(HOME, 'orig-recheck.json'), 'utf8')) : {}
  let n = 0
  for (const [k, v] of Object.entries(s.items)) if (v.status === 'passed' || v.status === 'held' || v.status === 'drawing') {
    v.status = 'queued'; v.tries = 0; v.notes = r[k]?.problems ? ['원화 관문: ' + r[k].problems.map((q) => `${q.cell ?? '-'}칸 ${q.kind}: ${q.what}`).join(' / ').slice(0, 900)] : []; v.pri += 2000; n++
  }
  s.runs.forEach((x) => { x.gated ??= now() })
  log(`원화 기준으로 다시: ${n}개 큐 앞으로`)
}

const cmd = args[0]
if (cmd === 'seed') { const s = load(); seed(s); save(s) }
else if (cmd === 'tick') await tick()
else if (cmd === 'status') status()
else if (cmd === 'requeue') { const s = load(); requeue(s); save(s) }
else if (cmd === 'run') {
  const every = Number(opt('every') ?? 90) * 1000
  while (await tick()) await new Promise((ok) => setTimeout(ok, every))
  log('큐가 비었다 · 고리 끝')
} else console.log('seed | tick | run | status')
