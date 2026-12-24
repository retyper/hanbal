export {}
/**
 * 번들 예산 검사 — **GDD 1장 C6을 실제로 막는 자.**
 *
 * 왜 생겼나: GDD C6은 "CI에서 번들 크기 측정"이라고 적혀 있었는데 `deploy.yml`에는
 * 그런 단계가 없었다. 그동안 사람이 손으로 세고 있었다 — 문서가 거짓말을 하고 있었던 것이다.
 *
 * 왜 자가 둘인가 (2026-08-25, 형: "크기 굳이 꾸역꾸역 작게 제한할 필요 없어"):
 *   예전 C6은 **raw 150KB** 하나였는데, 그건 유저가 내는 값이 아니다.
 *     · 유저가 첫 방문에 실제로 받는 건 **압축된 바이트**다 (gzip ~35%). 그게 로딩 시간이다.
 *     · CPU가 파싱하는 건 **raw 바이트**다. 그건 저사양 기기에서만 의미가 있다.
 *   둘은 다른 것을 지키므로 자도 둘이어야 한다. 하나로 세면 반드시 한쪽을 잘못 잰다.
 *
 * 이 숫자의 진짜 일은 로딩 속도가 아니라 **"런타임 의존성 0개"의 방아쇠**다 (ARCHITECTURE A6).
 * 세는 걸 그만두면 언젠가 게임 엔진이 들어온다. 그러니 넉넉하되, 반드시 센다.
 *
 * 실행: node --experimental-strip-types tools/budget.ts
 */
import { gzipSync } from 'node:zlib'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * dist 전체의 상한. 청크 하나가 아니라 **첫 방문이 받는 총량**이 유저의 경험이다.
 *
 * ── 2026-09-10, 형의 결정 ────────────────────────────────────────────
 * **"번들 억지로 크기 왜 자꾸 줄이냐고. 효과적인 소리 이미지 다 담으려면 크기는 2순위야."**
 *
 * 그래서 110/300 → **150/400** 으로 올린다. 이 상한의 뜻이 바뀐 것은 아니다 — 여전히
 * "라이브러리를 몰래 들였는지" 알아채는 경보기다(A6). 다만 **소리와 그림 때문에 기능을 깎는
 * 일은 없다.** 실제로 소리·그림·글꼴은 public/ 에 있어 이 숫자에 안 들어간다 (번들 밖) —
 * 여기서 재는 건 JS 뿐이다. 그러니 이 상한이 진짜로 막아야 할 것은 코드의 군살 하나다.
 *
 * ── 2026-09-20, 형이 **두 번째로** 말했다 ─────────────────────────────
 * **"아니 왜이렇게 번들 크기에 연연하는거야. 가벼울수록 좋은게 맞지만 그렇게 까지 강박적으로 가벼워야할 이유가 없어.
 *   항상 게임퀄리티가 우선이야."**
 *
 * 여유가 8KB 남았다고 "다음엔 뭘 걷어내야 한다"고 보고했다가 들은 말이다. 맞다 — 391KB 의 JS 는 어떤 기기에서도 문제가 아니고,
 * 이 숫자 때문에 화면을 덜 만들 이유는 없다. 150/400 → **300/800**. 이 상한은 이제 **경보기일 뿐**이다 (라이브러리를 몰래 들였거나
 * 같은 코드가 두 번 묶였을 때 울린다). 여유가 줄었다는 것을 작업 보고의 걱정거리로 올리지 말 것.
 *
 * ── 2026-10-19 ─ 칠십팔국 판이 넷(쉰 나라 · 고을 좌표 · 길 모양 데이터)이 되며 raw 813KB 로 경보가 울렸다.
 * 라이브러리가 아니라 우리 판 데이터다 — 위의 결정대로 300/800 → **400/1200**. 배포가 이 경보에 막히지 않게.
 *
 * ── 2026-10-23 ─ 화면 말·단추 정리(마우스 말풍선 · 승리·패배 음악 자리)로 raw 1201.5KB — 1.5KB 넘어 배포가 막혔다.
 * 역시 라이브러리가 아니라 우리 코드다 — 400/1200 → **600/1800**. 다음 경보까지 넉넉히.
 *
 * ── 2026-10-27 ─ gzip 609KB 로 하루 내내 배포가 막혀 형이 고친 것을 못 봤다 ("하단 고정 단추가 안 뜨는데?").
 * 우리 코드다 — 600/1800 → **1000/3000**. 경보가 배포를 막아 형의 눈을 가리는 일이 없게 넉넉히.
 *
 * ── 2026-11-01 ─ 각성 불 셰이더·달 시계로 raw 3005.6KB — 5.6KB 넘어 하룻밤 배포가 다 막혔다 (형 폰엔 옛 계절 판이 돌았다).
 * 우리 코드다 — 1000/3000 → **1600/5000**. 형: 퀄리티가 번들 크기보다 먼저.
 */
// 2026-11-21 지시61: 거대 보스·연출의 자체 코드 증가. 품질 우선, 런타임 의존성0 유지.
// 2026-11-25: 본편 새 전투 시험장(src/field · 엔진·화면·깃발·소리 층)으로 raw 5607.6KB — 7.6KB 넘어 배포가 세 번 막혔다.
// 우리 코드다(라이브러리 아님 · 런타임 의존성 0 그대로) — 1800/5600 → 2400/7500. 다음 경보까지 넉넉히.
const LIMIT = {
  /** 전송 크기 (gzip, KB). 로딩 시간을 지배하는 값. */
  // 2026-12-24: 영어판 글(군장 문답·달 보고·유물) · 마을 사람 · 지도 날씨로 raw 9545.6KB — 45.6KB 넘어 배포가 막혔다. 우리 코드·글이다 → 3600/11500
  gzipKB: 3600,
  /** 파싱 크기 (raw, KB). 저사양 기기의 CPU가 내는 값. */
  rawKB: 11500,
} as const

const DIST = 'dist'

function walk(dir: string, out: string[]): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

let files: string[]
try {
  files = walk(DIST, [])
} catch {
  console.error(`✗ ${DIST}/ 가 없다. 먼저 npm run build.`)
  process.exit(1)
}

// public/ 에서 복사돼 온 것(소리·스프라이트·글꼴)은 세지 않는다 — 번들이 아니고,
// 첫 페인트를 막지도 않는다 (소리는 첫 제스처 뒤에 받고 audio/samples.ts,
// 글꼴 CSS는 첫 프레임 뒤에 ui/overlay.ts 가 붙인다 · font-display: swap).
//
// 확장자만 보면 public/fonts/fonts.css 같은 것이 '번들 CSS'로 잡힌다 (2026-08-31에
// 실제로 그렇게 잡혀 예산을 1KB 넘겼다). 그래서 **public/ 의 실제 파일 목록**과 대조한다 —
// 규칙을 글로만 적어두면 언젠가 또 어긋난다.
const publicFiles = new Set<string>()
try {
  for (const p of walk('public', [])) {
    publicFiles.add(p.replace(/\\/g, '/').replace(/^public\//, ''))
  }
} catch { /* public/ 이 없으면 대조할 것도 없다 */ }

const CODE = /\.(js|css|html)$/
const rows: Array<{ name: string; raw: number; gz: number }> = []
for (const f of files) {
  if (!CODE.test(f)) continue
  if (publicFiles.has(f.replace(/\\/g, '/').replace(/^dist\//, ''))) continue
  const buf = readFileSync(f)
  rows.push({ name: f.replace(/\\/g, '/'), raw: buf.length, gz: gzipSync(buf, { level: 9 }).length })
}
rows.sort((a, b) => b.raw - a.raw)

const rawSum = rows.reduce((s, r) => s + r.raw, 0)
const gzSum = rows.reduce((s, r) => s + r.gz, 0)
const kb = (n: number): string => (n / 1024).toFixed(1)

console.log('번들 예산 (GDD 1장 C6)\n')
console.log('  ' + '파일'.padEnd(34) + 'raw'.padStart(10) + 'gzip'.padStart(10))
for (const r of rows) {
  console.log('  ' + r.name.padEnd(34) + `${kb(r.raw)}KB`.padStart(10) + `${kb(r.gz)}KB`.padStart(10))
}
console.log('  ' + '─'.repeat(52))
console.log('  ' + '합계'.padEnd(33) + `${kb(rawSum)}KB`.padStart(10) + `${kb(gzSum)}KB`.padStart(10))
console.log('')

let bad = 0
function gate(label: string, got: number, limit: number): void {
  const ok = got <= limit * 1024
  if (!ok) bad++
  const pct = ((got / (limit * 1024)) * 100).toFixed(0)
  console.log(
    `  ${ok ? 'ok ' : '✗  '} ${label.padEnd(24)} ${kb(got)}KB / ${limit}KB  (${pct}%)` +
    (ok ? `  여유 ${kb(limit * 1024 - got)}KB` : '  ★ 초과'),
  )
}
gate('전송 크기 (gzip)', gzSum, LIMIT.gzipKB)
gate('파싱 크기 (raw)', rawSum, LIMIT.rawKB)

if (bad > 0) {
  console.log('\n예산 초과. 기능을 넣기 전에 먼저 줄이거나, GDD C6을 고칠 근거를 대라.')
  process.exit(1)
}
console.log('\n예산 안에 있다.')
