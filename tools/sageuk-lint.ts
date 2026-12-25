/**
 * 사극 말투 린트 (형 12-08 「스토리 대사들은 정말 대하드라마 · KBS 사극의 스크립트와 말투를 학습해 쓰고 검수 린트도 · 아직 녹음 안 된 대사에도」).
 * 규칙서: docs/realm/SAGEUK-STYLE.md (근거 · 출처). 지금 사극 말투는 고증이 아니라 시청자와 맺은 관례 → 끝맺음·부름·낱말 목록으로 판정한다.
 *
 *   node --experimental-strip-types tools/sageuk-lint.ts            글 대사(녹음 안 된 것) 걸린 곳 · 0 이어야 한다
 *   node --experimental-strip-types tools/sageuk-lint.ts --voiced   녹음된 대사도 (다시 녹음할 때 고칠 목록 · 실패로 치지 않는다)
 *   node --experimental-strip-types tools/sageuk-lint.ts --list     걸린 줄 전부
 */
import { readFileSync } from 'node:fs'

const args = process.argv.slice(2)

type To = 'king' | 'any'
/** 글 대사 — 녹음이 없다 · 걸리면 고친다. to: 'king' = 장수가 군주에게 (하옵소서체) */
const TEXT: { file: string; to: To; keys?: RegExp }[] = [
  { file: 'src/ui/realm/council-says.ts', to: 'king' },
  { file: 'src/ui/realm/court-says.ts', to: 'king' },
  { file: 'src/i18n/ko.ts', to: 'king', keys: /^\s*'scheme\./ },
  { file: 'src/realm/data/campaign-intros.ts', to: 'any' },
  { file: 'src/ui/realm/card-lines.ts', to: 'any' },
  ...['tutorial', 'mahan', 'jumong', 'seorabeol', 'south', 'world', 'byeonhan-mini', 'yeongnam', 'ruler'].map((n) => ({ file: `src/realm/data/woo-talk/${n}.ts`, to: 'any' as To })),
]
/** 녹음된 대사 — 글만 고치면 목소리와 어긋난다 · 다시 녹음할 때 함께 고친다 */
const VOICED = ['src/ui/realm/voice-hero.ts', 'src/ui/realm/voice-hero-2.ts', 'src/realm/data/hire-lines.ts', 'src/ui/realm/voice-b.ts', 'src/ui/realm/voice-c.ts', 'src/ui/realm/voice-new.ts', 'src/ui/realm/chief-lines.ts', 'src/ui/realm/chief-lines-b.ts', 'src/ui/realm/voice.ts']

/** 끝맺음 등급 (문장 끝에서) */
const HIGH = /(옵니다|옵니까|옵소서|나이다|리이다|옵지요|시지요|사옵|이옵|하옵)$/
const HAO = /((?<!십)시오|[하이되보가]오|소|구려|구료|리다)$/
const HAERA = /(라|느냐|거라|니라|로다|도다|구나|더냐|이냐|느니라|겠느냐|리라)$/
const HAPSHO = /(습니다|ㅂ니다|니다|니까|십시오)$/

interface Rule { id: string; re: RegExp; what: string }
/** 모든 대사 */
const ALL: Rule[] = [
  { id: '해요체', re: /(에요|예요|해요|어요|아요|게요|거든요|잖아요|네요|세요|죠|래요|군요|나요|가요|대요|봐요|줘요|돼요|까요|데요|면서요|던데요)$/, what: '해요체 끝 · 사극에 없다' },
  { id: '요즘말', re: /(진짜|대박|되게|엄청|(?<!배)짱|근데|암튼|아무튼|솔직히|오케이|파이팅|완전 [가-힣]|그쵸|맞죠|뭐야|어떡해)/, what: '요즘 입말' },
  { id: '외래어', re: /((?<![가-힣])(팀|미션|체크|스트레스|타이밍|플랜|리더|파트너|보스|레벨|스타일|찬스)|[A-Za-z]{2,})/, what: '외래어·로마자' },
  { id: '칭호', re: /(전하(?=[,!.]|께|의 )|폐하|마마|저하(?=[,!.]|께)|세자)/, what: '조선·황제 칭호 · 원삼국은 대왕·태왕(고구려 계통)·군장' },
  { id: '겹말', re: /(의 어명|그리 하겠구려)/, what: '겹말 (국립국어연구원 1999)' },
]
/** 경고만 (근거가 약하다 · 세지 않는다) */
const WARN: Rule[] = [
  { id: '줄임', re: /((는|은|던|할|된|한) (건|걸) |할 게 |뭔[가데지]|거야|건데)/, what: '줄인 입말 (것은→건)' },
]
/** 군주에게 하는 말 — 마지막 문장은 하옵소서체 (-옵니다·-사옵니다·-옵소서·-나이다·-시지요) */
const KING: Rule[] = [
  { id: '하오체→왕', re: HAO, what: '군주에게 하오체 · 하옵소서체로' },
  { id: '해라체→왕', re: HAERA, what: '군주에게 해라체' },
]

function strings(file: string, keys?: RegExp): { line: number; s: string }[] {
  const out: { line: number; s: string }[] = []
  readFileSync(file, 'utf8').split('\n').forEach((ln, i) => {
    if (keys && !keys.test(ln)) return
    if (/^\s*(\*|\/\/|import )/.test(ln)) return
    for (const m of ln.matchAll(/(['"`])((?:\\.|(?!\1).)*?[가-힣](?:\\.|(?!\1).)*?)\1/g)) {
      const s = m[2]!
      if (!/[.!?…]|[가-힣]{2,}/.test(s) || s.length < 6) continue
      if (keys && m.index !== undefined && ln.slice(0, m.index).trim().endsWith("'scheme.")) continue
      out.push({ line: i + 1, s })
    }
  })
  return out
}
const sentences = (s: string) => s.replace(/\{[^}]*\}/g, '그').replace(/\$\{[^}]*\}/g, '그').split(/(?<=[.!?…])\s+/).map((x) => x.replace(/[「」"'’”\s.!?…~,·)]+$/g, '')).filter((x) => /[가-힣]/.test(x))

function check(s: string, to: To): string[] {
  const hits: string[] = []
  const ss = sentences(s)
  for (const x of ss) for (const r of ALL) if (r.re.test(x)) hits.push(`${r.id}: ${r.what} 「${x.slice(-24)}」`)
  if (to === 'king') for (const x of ss) {
    if (HIGH.test(x)) continue
    const k = KING.find((r) => r.re.test(x))
    if (k) hits.push(`${k.id}: ${k.what} 「${x.slice(-24)}」`)
    else if (HAPSHO.test(x)) hits.push(`합쇼→왕: 하옵소서체로(-옵니다·-사옵니다·-옵소서·-시지요) 「${x.slice(-24)}」`)
  }
  if (args.includes('--warn')) for (const x of ss) for (const r of WARN) if (r.re.test(x)) hits.push(`(경고) ${r.id}: ${r.what} 「${x.slice(-24)}」`)
  return hits.filter(Boolean)
}

let bad = 0
const report = (file: string, to: To, keys: RegExp | undefined, label: string) => {
  let n = 0
  for (const { line, s } of strings(file, keys)) {
    const h = check(s, to)
    if (!h.length) continue
    n += h.length
    if (args.includes('--list')) for (const x of h) console.log(`${file}:${line}  ${x}`)
  }
  console.log(`${label} ${String(n).padStart(4)}  ${file}`)
  return n
}
console.log('── 글 대사 (녹음 없음 · 0 이어야 함)')
for (const t of TEXT) bad += report(t.file, t.to, t.keys, '  ')
if (args.includes('--voiced')) {
  console.log('── 녹음된 대사 (다시 녹음할 때 고침 · 실패 아님)')
  for (const f of VOICED) report(f, 'any', undefined, '  ')
}
console.log(`걸린 곳 ${bad}`)
if (bad > 0) process.exitCode = 1
