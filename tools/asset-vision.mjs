/**
 * 그림 눈 검수 — 숫자(asset-lint L2·L3)가 못 잡는 「서기와 공격이 다른 사람」을 Claude API 의 눈으로 본다 (12-03 · 감자 피라미드 ③ 검증).
 * 막는 것: 같은 물감이라 색 숫자는 같은데 얼굴·옷 짜임·머리 모양이 바뀐 띠 (번예 단비: 서기는 저고리, 공격은 조끼 · 형 12-03 「아예 다른 사람 되는 거 같은데」)
 *
 *   node --experimental-strip-types tools/asset-vision.mjs [띠 열쇠…] [--all] [--par=4] [--again]
 *     띠 열쇠 — gen-bdanbi 처럼 (여럿) · --all: anim-px 의 20칸 장수 띠 전부
 *     --candidate-dir=D:/... — 운영 띠 대신 이 폴더의 후보를 읽는다. 결과 캐시도 이 폴더에 쓴다.
 *     --again — 이미 본 띠도 다시 (기본은 파일이 바뀐 띠만 · 결과는 파일 sha1 로 묶인다)
 *
 * 여장수의 누운 칸(19)은 이 한 번의 물음으로 정하지 않는다. 승인 견본과 나란히 크게 놓고 세 번 묻는 쓰러짐 검사(downed-lint)를 **늘** 같이 돌려 그 판정을 쓴다
 *   (12-14: 작은 칸을 한 번 물으면 형이 승인한 말갈기도, 세 번 다 통과한 다섯 명도 떨어졌고, 거꾸로 통과한 띠의 누운 칸은 아무도 다시 안 봤다)
 * 한 띠 = 같은 물음 세 번, 다수결: 20칸 전부를 5×4 비교판에 담아 대기 자세와 비교한다.
 * 결과: tools/asset-vision-cache.json (저장소에 커밋 · CI 의 asset-lint L6 가 이 결과만 읽는다 — CI 는 API 를 부르지 않는다)
 * 줄 그림(증거): D:/에셋창고/tmp/asset-vision/<열쇠>.png
 * 키는 tools/claude-review.mjs 와 같은 차례로 읽고 찍지 않는다 · 쓴 토큰은 tools/out/api-ledger.tsv
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import Anthropic from '@anthropic-ai/sdk'
import { encodePng, spriteStrip } from './png.mjs'
import { HERO_HD_SHEETS } from '../src/raid/hero-hd.ts'
import { bustOf, GEN_OWN } from '../src/realm/data/art.ts'

const MODEL = process.env.CLAUDE_REVIEW_MODEL || 'claude-opus-5-5'
const LEDGER = path.resolve('tools/out/api-ledger.tsv')
const CACHE = path.resolve('tools/asset-vision-cache.json')
const OUT = 'D:/에셋창고/tmp/asset-vision'
const PX = 'public/realm/anim-px/'
export const REVIEW_SCHEMA = 2
const COLS = 5, ROWS = 4, COUNT = COLS * ROWS
const BRIEF = `You check one game sprite sheet. It has 20 cells in 5 columns and 4 rows, numbered left to right, top to bottom, starting at 0. Standing cells 0–3 are the design reference; 0 is the approved idle. Walking is 4–11, attack 12–17, hit 18, downed 19. Inspect every active cell, including the full walk and the downed figure. Compare face, age, hairstyle/headwear, body proportions, costume silhouettes and layers, palette, carried weapon, and the outline and shading style. Allow motion, occlusion, a downed posture, foreshortening, and lighting. Do not allow changed identity or art style, implausible joints, repeated walk phases with the same leg leading throughout, lost or doubled hands/weapons, or visible clipping. An obscured face alone is not an error if the other identity anchors remain. Trace the sternum through the waist and pelvis into each hip, knee and planted foot. Judge the lumbar-to-sacrum alignment under the belt from the rib cage and pelvic volume, independently of the belt ornament. A correctly covered leg is acceptable. Clothing can hide disconnected or sideways-displaced anatomy. Check adjacent frames for a swapped near/far leg and an unstable pelvis. Name the exact cell and visible difference. Return only JSON with keys same (boolean; false for an important defect), confidence (0–1), and problems (array of objects with zero-based cell, category as identity, style, pose or clipping, and what as a short specific visual difference).`
/** 형 11-23 「죽어 있는 팬티 보이는 자세는 모든 여캐에」 · 12-07 새 누리·물가가 앞을 보고 누워 왔다 (ART-SKELETON §9). */
export const ADULT_WOMAN_FALL = 'This hero is an adult woman. Cell 19 must show her lying as if asleep with her head on the left and feet on the right, seen from behind or three-quarter behind so her hip and buttock curve is clearly visible; her face may be half visible or hidden. Head on the right, lying on her back, or a side view where the back and hips cannot be read is a pose error at cell 19. Trace each visible arm from the shoulder to the hand. A hand or sleeve that appears to emerge from the waist, hip or ground without a traceable upper arm is a pose error at cell 19. Do not fail cell 19 only because she lies flat or the face is hidden.'
const namedWomen = new Set(Object.entries(GEN_OWN)
  .filter(([id]) => /^(w-|l-L2-|l-L7-)/.test(bustOf(id) ?? ''))
  .map(([, name]) => name))
export const isAdultWoman = (key, extra = []) => {
  const base = key.replace(/_hd$/, '')
  const name = base.replace(/^gen-(aw1-)?/, '')
  return name.startsWith('base-w-') || namedWomen.has(name) || extra.includes(key) || extra.includes(base)
}
export function apiKey() {
  // 12-16 형 「검수랑 린트는 llm 안 쓴 자동인 줄 알았는데 또 크레딧 써버렸네」 — Claude API 는 형이 그 실행을 허락할 때만 (HANBAL_CLAUDE_API_ALLOW=1)
  if (process.env.HANBAL_CLAUDE_API_ALLOW !== '1') throw new Error('Claude API 잠김: 형 허락 없이 부르지 않는다 (HANBAL_CLAUDE_API_ALLOW=1)')
  if (process.env.HANBAL_CLAUDE_KEY) return process.env.HANBAL_CLAUDE_KEY.trim()
  const p = [path.join(os.homedir(), '.keys', '클로드키.txt'), path.join(os.homedir(), 'Downloads', '클로드키.txt')].find(f => fs.existsSync(f))
  if (!p) throw new Error('키가 없다: 환경 변수 HANBAL_CLAUDE_KEY 또는 ~/.keys/클로드키.txt')
  const k = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').trim()
  if (!k.startsWith('sk-ant-')) throw new Error('키 파일 모양이 다르다(내용은 찍지 않음)')
  return k
}

/** Two alternating neutral values make cell edges readable at game scale. */
export function rowOf(file, ent) {
  const [cw, ch] = ent.cell
  const img = spriteStrip(file,ent.cell,ent.cols ?? COUNT,COUNT)
  const gap = 8, W = COLS * (cw + gap) + gap, H = ROWS * (ch + gap) + gap
  const buf = new Uint8Array(W * H * 4)
  for (let i = 0; i < W * H; i++) buf.set([78, 78, 78, 255], i * 4)
  for (let c = 0; c < COUNT; c++) {
    const x0 = gap + c % COLS * (cw + gap), y0 = gap + Math.floor(c / COLS) * (ch + gap)
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const si = (y * img.w + c * cw + x) * 4
      const a = img.px[si + 3] / 255
      const di = ((y0 + y) * W + x0 + x) * 4
      for (let j = 0; j < 3; j++) buf[di + j] = Math.round(img.px[si + j] * a + (c === 0 ? 150 : 124) * (1 - a))
    }
  }
  return encodePng(W, H, buf)
}

export const sha1Of = (file) => createHash('sha1').update(fs.readFileSync(file)).digest('hex')
export const loadCache = (file = CACHE) => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}

async function main() {
  const args = process.argv.slice(2)
  const opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')))
  const man = JSON.parse(fs.readFileSync(`${PX}manifest.json`, 'utf8'))
  const heroKeys = Object.keys(man).filter(k => k.startsWith('gen-') && man[k].cells === 20 && man[k].kind !== 'mount' && !/mount|horse|rider/.test(k))
  const keys = 'all' in opt ? heroKeys : args.filter(a => !a.startsWith('--'))
  const dir = opt['candidate-dir'] ? path.resolve(opt['candidate-dir']) : null
  const out = dir === null ? OUT : path.join(dir, 'vision-boards')
  const cacheFile = dir === null ? CACHE : path.join(dir, 'asset-vision-cache.json')
  const spriteFile = k => dir === null ? PX + k + '.png' : path.join(dir, k + '.png')
  const layout = k => man[k] ?? HERO_HD_SHEETS['anim-px/'+k+'.png']
  const pack = k => {
    const f = spriteFile(k)
    return { png: rowOf(f, layout(k)), sha1: sha1Of(f) }
  }
  const women = String(opt['adult-woman'] ?? '').split(',').filter(Boolean)
  const woman = k => isAdultWoman(k, women)
  const cache = loadCache(cacheFile)
  const todo = keys.filter(k => {
    if (!layout(k)) { console.log(`${k}: manifest 에 없다`); return false }
    const c = cache[k]
    return 'again' in opt || !c || c.schema !== REVIEW_SCHEMA || c.sha1 !== sha1Of(spriteFile(k)) || (woman(k) && !c.fallRule)
  })
  console.log(`띠 ${keys.length} · 볼 것 ${todo.length} (나머지는 같은 파일을 이미 봤다)`)
  if (!todo.length) return
  fs.mkdirSync(out, { recursive: true })
  if ('prepare' in opt) {
    for (const k of todo) fs.writeFileSync(`${out}/${k}-all.png`, pack(k).png)
    console.log(`비교판 ${todo.length}장 · ${out}`)
    return
  }
  const client = new Anthropic({ apiKey: apiKey() })
  const one = async (k) => {
    const { png, sha1 } = pack(k)
    fs.writeFileSync(`${out}/${k}.png`, png)
    const res = await client.beta.messages.create({
      model: MODEL, max_tokens: 4000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: opt.effort || 'medium' }, system: BRIEF,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: png.toString('base64') } },
        { type: 'text', text: 'Inspect all twenty cells against cell 0 and report exact zero-based frame numbers.' + (woman(k) ? ' ' + ADULT_WOMAN_FALL : '') },
      ] }],
    })
    const u = res.usage || {}
    fs.mkdirSync(path.dirname(LEDGER), { recursive: true })
    fs.appendFileSync(LEDGER, [new Date().toISOString(), res.model, `vision:${k}`, u.input_tokens ?? '', u.output_tokens ?? ''].join('\t') + '\n')
    if (res.stop_reason === 'refusal') return { refusal: true }
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('')
    const m = text.match(/\{[\s\S]*\}/)
    const verdict = JSON.parse(m ? m[0] : text)
    if (typeof verdict.same !== 'boolean' || !Array.isArray(verdict.problems) || verdict.problems.some(p => !Number.isInteger(p?.cell) || p.cell < 0 || p.cell >= COUNT || typeof p.what !== 'string') || (verdict.same && verdict.problems.length)) throw new Error('Invalid full-sheet verdict')
    return { ...verdict, sha1, model: res.model }
  }
  let next = 0, bad = 0, err = 0
  const par = Number(opt.par || 4)
  await Promise.all(Array.from({ length: par }, async () => {
    while (next < todo.length) {
      const k = todo[next++]
      try {
        // 늘 세 번 묻고 두 번 이상 같은 칸을 짚은 것만 흠이다(downed-lint 와 같은 셈). 한 번 물으면 통과도 낙제도 물을 때마다 바뀌었다(12-14 협보·각성 소서노 걷기)
        const asked = await Promise.all([one(k), one(k), one(k)])
        if (asked.some(a => a.refusal)) { err++; console.log(`${k}: 거절`); continue }
        const twice = [...new Set(asked.flatMap(a => a.problems.map(p => p.cell)))].filter(c => asked.filter(a => a.problems.some(p => p.cell === c)).length >= 2).sort((a, b) => a - b)
        const v = { ...asked[0], problems: twice.map(c => asked.flatMap(a => a.problems).find(p => p.cell === c)), confidence: Math.min(...asked.map(a => a.confidence ?? 0)), votes: 3 }
        v.same = v.problems.length === 0 && asked.filter(a => a.same).length >= 1
        let fall = {}
        if (woman(k)) {
          const { downedLint } = await import('./downed-lint.mjs')
          const d = await downedLint(k, spriteFile(k), client)
          v.problems = [...v.problems.filter(p => p.cell !== COUNT - 1), ...d.problems.map(p => ({ cell: p.cell, what: p.what }))]
          v.same = v.problems.length === 0 && d.pass
          fall = { fallRule: true, fall: { pass: d.pass, votes: d.hits } }
        }
        cache[k] = { schema: REVIEW_SCHEMA, sha1: v.sha1, same: !!v.same, confidence: v.confidence ?? null, problems: v.problems ?? [], model: v.model, votes: v.votes, ...fall, at: new Date().toISOString().slice(0, 10) }
        if (!v.same) { bad++; console.log(`✗ ${k} (${v.confidence}): ${(v.problems ?? []).map(p => `칸${p.cell} ${p.what}`).join(' / ')}`) }
        fs.writeFileSync(cacheFile, JSON.stringify(Object.fromEntries(Object.entries(cache).sort()), null, 1) + '\n')
      } catch (e) { err++; console.log(`${k}: 오류 ${String(e.message || e).slice(0, 160)}`) }
    }
  }))
  if (err) process.exitCode = 1
  console.log(`끝: 본 띠 ${todo.length - err} · 다른 사람 ${bad} · 오류·거절 ${err} → ${path.relative(process.cwd(), cacheFile)} · 줄 그림 ${out}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch((e) => { console.error(e); process.exitCode = 1 }) // await 를 붙이면 downed-lint 가 이 파일을 되부를 때 서로 기다리다 조용히 끝난다
