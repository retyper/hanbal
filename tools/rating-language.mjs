// Usage: node --experimental-strip-types tools/rating-language.mjs <output.txt>
import { statSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { ko } from '../src/i18n/ko.ts'
import { en } from '../src/i18n/en.ts'

const output = process.argv[2]
if (!output) throw new Error('출력할 TXT 경로가 필요합니다.')
const root = fileURLToPath(new URL('../', import.meta.url))
const sourceFiles = [
  'src/i18n',
  'src/realm/data',
  'src/ui',
  'src/duel',
  'src/field',
  'src/raid',
  'src/realm-main.ts',
  'src/duel-main.ts',
  'src/field-main.ts',
  'src/raid-main.ts',
  'realm.html',
  'field.html',
  'raid.html',
  'duel.html',
]
const tableFiles = new Set(['src/i18n/ko.ts', 'src/i18n/en.ts'])
const unused = /^\s*$|^[a-z\d_-]+(?:[./][a-z\d_-]+)*$/i
const text = [
  '열국군웅전 심사용 언어 자료 · 소스 추출 검토본',
  '한국어와 영어 인터페이스, 장수 대사, 사건 선택지, 서막과 결과 내레이션.',
  '{ } 안에는 플레이 중 이름, 수치, 조사가 들어갑니다.',
  '공용 소스 기준입니다. 판마다 접근 범위가 다릅니다. 영상에 직접 들어간 자막과 음성은 별도 대조가 필요합니다.',
]
let unmatched = 0
for (const [key, value] of Object.entries(ko)) {
  text.push('', '[' + key + ']', '한국어  ' + value)
  if (en[key] === undefined) unmatched++
  text.push('English  ' + (en[key] ?? value))
}

function collect(folder) {
  if (statSync(resolve(root, folder)).isFile()) return [folder]
  return readdirSync(resolve(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const name = folder + '/' + entry.name
    if (entry.isDirectory()) return collect(name)
    return name.endsWith('.ts') && !name.endsWith('.d.ts') && !tableFiles.has(name) ? [name] : []
  })
}

const seen = new Set([...Object.values(ko), ...Object.values(en)])
let separate = 0
for (const name of sourceFiles.flatMap(collect).sort()) {
  const source = readFileSync(resolve(root, name), 'utf8')
  const rows = []
  if (name.endsWith('.html')) {
    const body = source.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    for (const [, segment] of body.matchAll(/>([^<>]+)</g)) {
      const value = segment.trim()
      if (value && !seen.has(value)) { seen.add(value); rows.push(value) }
    }
    if (rows.length) text.push('', '[' + name + ']', ...rows)
    separate += rows.length
    continue
  }
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true)
  function visit(node) {
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
      const value = ts.isTemplateExpression(node)
        ? node.head.text + node.templateSpans.map((span) => '{값}' + span.literal.text).join('')
        : node.text
      const playerText = value.replace(/<[^>]*>/g, '').trim()
      const sourceExpression = /(?:class=|function |=>|https?:|data-act=|url\(|aria-|\.png|\.jpg|\.mp4|value=)/.test(playerText)
      if (!unused.test(playerText) && !sourceExpression && (/[가-힣]/.test(playerText) || /[a-z] [a-z]/i.test(playerText)) && !seen.has(playerText)) {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart(file))
        seen.add(playerText)
        rows.push((line + 1) + '  ' + playerText)
      }
      if (ts.isTemplateExpression(node)) {
        for (const span of node.templateSpans) visit(span.expression)
      }
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  if (rows.length) text.push('', '[' + name + ']', ...rows)
  separate += rows.length
}

writeFileSync(output, '\uFEFF' + text.join('\r\n') + '\r\n')
console.log(JSON.stringify({ uiKeys: Object.keys(ko).length, koreanFallbacks: unmatched, additionalStrings: separate, output }))
