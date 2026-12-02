/**
 * 그림 눈 검수 — 숫자(asset-lint L2·L3)가 못 잡는 「서기와 공격이 다른 사람」을 Claude API 의 눈으로 본다 (12-03 · 감자 피라미드 ③ 검증).
 * 막는 것: 같은 물감이라 색 숫자는 같은데 얼굴·옷 짜임·머리 모양이 바뀐 띠 (번예 단비: 서기는 저고리, 공격은 조끼 · 형 12-03 「아예 다른 사람 되는 거 같은데」)
 *
 *   node --experimental-strip-types tools/asset-vision.mjs [띠 열쇠…] [--all] [--par=4] [--again]
 *     띠 열쇠 — gen-bdanbi 처럼 (여럿) · --all: anim-px 의 20칸 장수 띠 전부
 *     --again — 이미 본 띠도 다시 (기본은 파일이 바뀐 띠만 · 결과는 파일 sha1 로 묶인다)
 *
 * 한 띠 = 한 물음: 서기 0 · 걷기 6 · 공격 13·15·16 · 움찔 18 을 2배로 나란히 붙인 한 줄 (회색 바탕).
 * 결과: tools/asset-vision-cache.json (저장소에 커밋 · CI 의 asset-lint L6 가 이 결과만 읽는다 — CI 는 API 를 부르지 않는다)
 * 줄 그림(증거): D:/에셋창고/tmp/asset-vision/<열쇠>.png
 * 키는 tools/claude-review.mjs 와 같은 차례로 읽고 찍지 않는다 · 쓴 토큰은 tools/out/api-ledger.tsv
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import Anthropic from '@anthropic-ai/sdk'
import { decodePng, encodePng } from './png.mjs'

const MODEL = process.env.CLAUDE_REVIEW_MODEL || 'claude-opus-5-5'
const LEDGER = path.resolve('tools/out/api-ledger.tsv')
const CACHE = path.resolve('tools/asset-vision-cache.json')
const OUT = 'D:/에셋창고/tmp/asset-vision'
const PX = 'public/realm/anim-px/'
const CELLS = [0, 6, 13, 15, 16, 18]
const LABELS = ['standing (reference)', 'walking', 'attack 1', 'attack 2', 'attack 3', 'hit flinch']
const SCALE = 2

const BRIEF = `You check 2D pixel-art battle sprites of ONE game character. The image is one row of game-size cells on a grey background, left to right: ${LABELS.map((l, i) => `${i + 1}) ${l}`).join(', ')}.
Cell 1 is the approved standing pose. Decide whether every other cell shows the SAME person as cell 1, the way a player would see it at game size.
Count as a different person (identity): a different face shape or apparent age or a more mature/serious look, a different hairstyle or hair color, different headwear (a head-wrap vs a helmet vs bare head), a different garment type or layering (one wrap jacket vs a shirt with a vest over it, long robe vs short tunic, skirt vs trousers, a covered blouse vs a low-cut bodice), clearly different main clothing colors, a different weapon type, or a clearly different body size/proportion (head much bigger or smaller relative to the body).
Do NOT count: motion blur, a raised arm hiding part of the outfit, small pixel noise, shading differences from the pose, the weapon moving.
Answer ONLY with JSON: {"same": true|false, "confidence": 0.0-1.0, "problems": [{"cell": <2-6>, "what": "<short concrete difference vs cell 1>"}]}. If all cells are the same person, problems is [].`

function apiKey() {
  if (process.env.HANBAL_CLAUDE_KEY) return process.env.HANBAL_CLAUDE_KEY.trim()
  const p = [path.join(os.homedir(), '.keys', '클로드키.txt'), path.join(os.homedir(), 'Downloads', '클로드키.txt')].find(f => fs.existsSync(f))
  if (!p) throw new Error('키가 없다: 환경 변수 HANBAL_CLAUDE_KEY 또는 ~/.keys/클로드키.txt')
  const k = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').trim()
  if (!k.startsWith('sk-ant-')) throw new Error('키 파일 모양이 다르다(내용은 찍지 않음)')
  return k
}

/** 한 띠 → 비교 줄 PNG (서기·걷기·공격 셋·움찔 · 2배 · 회색 바탕 · 칸 사이 8px) */
export function rowOf(file, ent) {
  const img = decodePng(file)
  const [cw, ch] = ent.cell
  const gap = 8, W = CELLS.length * (cw * SCALE + gap) + gap, H = ch * SCALE + 2 * gap
  const buf = new Uint8Array(W * H * 4)
  for (let i = 0; i < W * H; i++) buf.set([128, 128, 128, 255], i * 4)
  CELLS.forEach((c, k) => {
    const x0 = gap + k * (cw * SCALE + gap)
    for (let y = 0; y < ch * SCALE; y++) for (let x = 0; x < cw * SCALE; x++) {
      const si = ((Math.floor(y / SCALE) * img.w) + c * cw + Math.floor(x / SCALE)) * 4
      const a = img.px[si + 3] / 255
      const di = ((y + gap) * W + x0 + x) * 4
      for (let j = 0; j < 3; j++) buf[di + j] = Math.round(img.px[si + j] * a + 128 * (1 - a))
    }
  })
  return encodePng(W, H, buf)
}

export const sha1Of = (file) => createHash('sha1').update(fs.readFileSync(file)).digest('hex')
export const loadCache = () => fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {}

async function main() {
  const args = process.argv.slice(2)
  const opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')))
  const man = JSON.parse(fs.readFileSync(`${PX}manifest.json`, 'utf8'))
  const heroKeys = Object.keys(man).filter(k => k.startsWith('gen-') && man[k].cells === 20 && man[k].kind !== 'mount' && !/mount|horse|rider/.test(k))
  const keys = 'all' in opt ? heroKeys : args.filter(a => !a.startsWith('--'))
  const cache = loadCache()
  const todo = keys.filter(k => {
    if (!man[k]) { console.log(`${k}: manifest 에 없다`); return false }
    const c = cache[k]
    return 'again' in opt || !c || c.sha1 !== sha1Of(`${PX}${k}.png`)
  })
  console.log(`띠 ${keys.length} · 볼 것 ${todo.length} (나머지는 같은 파일을 이미 봤다)`)
  if (!todo.length) return
  fs.mkdirSync(OUT, { recursive: true })
  const client = new Anthropic({ apiKey: apiKey() })
  const one = async (k) => {
    const file = `${PX}${k}.png`
    const png = rowOf(file, man[k])
    fs.writeFileSync(`${OUT}/${k}.png`, png)
    const res = await client.beta.messages.create({
      model: MODEL, max_tokens: 4000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: opt.effort || 'medium' }, system: BRIEF,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: png.toString('base64') } },
        { type: 'text', text: 'Is every cell the same person as cell 1?' },
      ] }],
    })
    const u = res.usage || {}
    fs.mkdirSync(path.dirname(LEDGER), { recursive: true })
    fs.appendFileSync(LEDGER, [new Date().toISOString(), res.model, `vision:${k}`, u.input_tokens ?? '', u.output_tokens ?? ''].join('\t') + '\n')
    if (res.stop_reason === 'refusal') return { refusal: true }
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('')
    const m = text.match(/\{[\s\S]*\}/)
    return { ...JSON.parse(m ? m[0] : text), model: res.model }
  }
  let next = 0, bad = 0, err = 0
  const par = Number(opt.par || 4)
  await Promise.all(Array.from({ length: par }, async () => {
    while (next < todo.length) {
      const k = todo[next++]
      try {
        const v = await one(k)
        if (v.refusal) { err++; console.log(`${k}: 거절`); continue }
        cache[k] = { sha1: sha1Of(`${PX}${k}.png`), same: !!v.same, confidence: v.confidence ?? null, problems: v.problems ?? [], model: v.model, at: new Date().toISOString().slice(0, 10) }
        if (!v.same) { bad++; console.log(`✗ ${k} (${v.confidence}): ${(v.problems ?? []).map(p => `칸${p.cell} ${p.what}`).join(' / ')}`) }
        fs.writeFileSync(CACHE, JSON.stringify(Object.fromEntries(Object.entries(cache).sort()), null, 1) + '\n')
      } catch (e) { err++; console.log(`${k}: 오류 ${String(e.message || e).slice(0, 160)}`) }
    }
  }))
  console.log(`끝: 본 띠 ${todo.length - err} · 다른 사람 ${bad} · 오류·거절 ${err} → ${path.relative(process.cwd(), CACHE)} · 줄 그림 ${OUT}`)
}

if (process.argv[1] && import.meta.url === new URL(`file:///${path.resolve(process.argv[1]).replace(/\\/g, '/')}`).href) await main()
