/**
 * 군주에게 하는 글 대사를 하옵소서체로 (tools/sageuk-lint.ts 의 「합쇼→왕」을 고친다 · 형 12-08 「KBS 사극 말투로」).
 *   node tools/sageuk-convert.mjs <파일> [--keys=<정규식>] [--write]
 * 문장 끝만 바꾼다: -습니다→-사옵니다 · -입니다→-이옵니다 · 받침ㅂ+니다→-옵니다(합니다→하옵니다) · -십시오→-시옵소서 · 같은 꼴의 -니까.
 * ㄹ 줄기로 뜻이 갈리는 것(납니다·압니다·깁니다·듭니다…)은 바꾸지 않고 「손으로」 목록에 낸다.
 */
import fs from 'node:fs'

const [file, ...rest] = process.argv.slice(2)
const keys = rest.find((a) => a.startsWith('--keys='))?.slice(7)
const keyRe = keys ? new RegExp(keys) : null
const B = 17 // 받침 ㅂ
const split = (c) => { const n = c.charCodeAt(0) - 0xac00; return n < 0 || n > 11171 ? null : { cho: Math.floor(n / 588), jung: Math.floor((n % 588) / 28), jong: n % 28 } }
const join = (cho, jung, jong) => String.fromCharCode(0xac00 + cho * 588 + jung * 28 + jong)
/** ㄹ 줄기일 수 있어 뜻이 갈리는 ㅂ 글자 (나다/날다 · 알다 · 길다 · 들다 · 말다 · 울다 · 살다 · 멀다 · 달다 · 열다 · 걸다 · 놀다 · 팔다 · 밀다 · 불다 · 빌다 · 졸다 · 갈다 · 물다) */
/** 그대로 「~옵니다」로 바꾸면 뜻이 갈리거나 어색한 것 — 풀어 쓴다 (겁니다=것입니다 · 빕니다=비어 있다 · 압니다=알다 · 멉니다=멀다) */
const SPECIAL = { '겁': '것이', '빕': '비어 있사', '압': '알고 있사', '멉': '멀기만 하' }
const manual = []
let changed = 0

function convSentenceEnd(text) {
  // 문장 끝 (뒤에 . ! ? 따옴표·공백·끝)
  return text.replace(/([가-힣])(니다|니까)(?=[.!?…"'」\s]|$)/g, (m, ch, tail, off) => {
    const q = tail === '니까' ? '옵니까' : '옵니다'
    if (ch === '습') { changed++; return '사' + q }
    const d = split(ch)
    if (d === null || d.jong !== B) return m
    if (ch === '입') { changed++; return '이' + q }
    if (ch in SPECIAL) { changed++; manual.push(text.slice(Math.max(0, off - 12), off + 4) + ' → ' + SPECIAL[ch] + q); return SPECIAL[ch] + q }
    if (/옵$/.test(ch) || ch === '옵') return m
    changed++
    return join(d.cho, d.jung, 0) + q
  }).replace(/([가-힣])십시오(?=[.!?…"'」\s]|$)/g, (m, ch) => { changed++; return ch + '시옵소서' })
    .replace(/(?<![가-힣])십시오/g, (m) => m)
}

const lines = fs.readFileSync(file, 'utf8').split('\n')
const out = lines.map((ln) => {
  if (/^\s*(\*|\/\/|import )/.test(ln)) return ln
  if (keyRe && !keyRe.test(ln)) return ln
  return ln.replace(/(['"`])((?:\\.|(?!\1).)*?)\1/g, (m, q, body) => /[가-힣]/.test(body) ? q + convSentenceEnd(body) + q : m)
})
console.log(`바꿈 ${changed} · 풀어 쓴 것 ${manual.length}`)
for (const x of manual) console.log('  풀어 씀:', x)
if (rest.includes('--write')) fs.writeFileSync(file, out.join('\n'))
else {
  let n = 0
  for (let i = 0; i < lines.length && n < 25; i++) if (lines[i] !== out[i]) { console.log('-', lines[i].trim().slice(0, 150)); console.log('+', out[i].trim().slice(0, 150)); n++ }
}
