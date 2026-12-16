/**
 * 화면 눈 검수 (12-08 · 형 12-07 「ui 진짜 이게 최선이야? 궁전은 허접한 이미지들로 퉁치는게 맞아??? 너 뭐가문제인지 검수가 안돼?」)
 * landscape-audit 은 배치 숫자(겹침·잘림·작음)만 본다. 「AI 슬롭」「임진록2 보다 못하다」 같은 품질은 숫자로 안 잡혀서,
 * 찍은 화면을 Claude API 의 눈으로 상용 게임 스크린샷과 나란히 놓는 기준으로 매긴다.
 *
 *   node tools/ui-vision.mjs <찍은 폴더 또는 jpg…> [--again] [--par=3] [--only=궁전,newgame]
 *     찍은 폴더 — landscape-audit --shots --out 의 폴더 (그 안의 *.jpg 전부 · 크기별로 여럿이면 가장 넓은 것 하나만)
 *   결과: 폴더/ui-vision.json (파일 sha1 로 묶음 · 같은 그림은 다시 안 봄) · 점수 7 아래거나 must 가 있으면 떨어짐(종료 코드 1)
 *   키는 tools/asset-vision.mjs 와 같은 차례로 읽고 찍지 않는다 · 쓴 토큰은 tools/out/api-ledger.tsv
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import Anthropic from '@anthropic-ai/sdk'

const MODEL = process.env.CLAUDE_REVIEW_MODEL || 'claude-opus-5-5'
const LEDGER = path.resolve('tools/out/api-ledger.tsv')
export const UI_SCHEMA = 1
/** 형이 실제로 떨어뜨린 화면들에서 뽑은 기준 — 새 지적이 나오면 여기에 한 줄 더한다 (형 지적 하나 = 검사 하나) */
export const BRIEF = `You are a senior UI art director reviewing one screenshot of a commercial PC/phone-landscape strategy game set in proto-Three-Kingdoms Korea, about to launch on Steam at $14.99. The owner has rejected earlier screens as "AI slop" and "worse than a 1990s RTS". Judge it the way a Steam shopper would next to screenshots of Darkest Dungeon, Hades, Total War: Three Kingdoms, Hearthstone or Slay the Spire.

Look for these failures the owner has actually rejected (each is "must" when clearly present):
1. Dialogue that does not read as dialogue: both speakers equally lit, no clear speaker, no name plate, text floating with no box, or a speaker cut off at the edge.
2. Cheap stand-in art: faces in coin-like circles or medallions where people should stand, clip-art icons where a scene should be, washed-out or blurry backdrops, a backdrop that does not match the subject, mixed art styles on one screen.
3. Dead space: a large part of the screen (roughly a quarter or more) that is empty or a flat panel with nothing meaningful.
4. A screen that is only text boxes or lists when the information could be shown with pictures (the game rule is "show, do not make players read").
5. Badly cropped people: heads, crowns or faces cut, portraits sliced at the neck, a figure floating with no ground, a person pasted with a visible rectangular background or halo.
6. Chinese or Japanese motifs presented as Korean: rising-sun discs, Chinese cloud-scroll or key-fret (meander) borders, three-legged ding cauldrons, dragon thrones, torii, katana, ninja masks.
7. Unreadable text: low contrast over busy art, tiny text for a phone held sideways, text overlapping art or other text.
8. Unclear main action: the player cannot tell what to press next, or the primary button does not stand out.
Also note smaller polish issues as "should".

Ignore: a small tooltip bubble that is clearly a transient hint, placeholder numbers in resource bars, and screenshot test data.
Write "what" and "fix" in Korean, short and concrete (name the place on screen: 왼쪽 위, 가운데 아래 …). Return only JSON: {"score": 1-10 (7 means it would not embarrass a $15 Steam page), "verdict": "pass" or "fail", "problems": [{"level": "must" or "should", "rule": 1-8 or 0 for other, "where": "...", "what": "...", "fix": "..."}]}. verdict is fail when score < 7 or any must is present.`

function apiKey() {
  // 12-16 형 「검수랑 린트는 llm 안 쓴 자동인 줄 알았는데 또 크레딧 써버렸네」 — Claude API 는 형이 그 실행을 허락할 때만 (HANBAL_CLAUDE_API_ALLOW=1)
  if (process.env.HANBAL_CLAUDE_API_ALLOW !== '1') throw new Error('Claude API 잠김: 형 허락 없이 부르지 않는다 (HANBAL_CLAUDE_API_ALLOW=1)')
  if (process.env.HANBAL_CLAUDE_KEY) return process.env.HANBAL_CLAUDE_KEY.trim()
  const p = [path.join(os.homedir(), '.keys', '클로드키.txt'), path.join(os.homedir(), 'Downloads', '클로드키.txt')].find(f => fs.existsSync(f))
  if (!p) throw new Error('키가 없다: 환경 변수 HANBAL_CLAUDE_KEY 또는 ~/.keys/클로드키.txt')
  const k = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').trim()
  if (!k.startsWith('sk-ant-')) throw new Error('키 파일 모양이 다르다(내용은 찍지 않음)')
  return k
}

/** 폴더면 화면 이름마다 가장 넓은 한 장 (landscape-audit 이름: <상태>-<가로>x<세로>.jpg) */
export function pickShots(args) {
  const files = []
  for (const a of args) {
    if (fs.statSync(a).isDirectory()) {
      const best = new Map()
      for (const f of fs.readdirSync(a).filter(f => /\.(jpe?g|png)$/i.test(f))) {
        const m = f.match(/^(.*)-(\d+)x(\d+)\.(jpe?g|png)$/i), name = m ? m[1] : f, w = m ? Number(m[2]) : 0
        if (!best.has(name) || best.get(name).w < w) best.set(name, { f: path.join(a, f), w })
      }
      files.push(...[...best.values()].map(v => v.f))
    } else files.push(a)
  }
  return files
}

async function main() {
  const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true] }))
  const args = process.argv.slice(2).filter(a => !a.startsWith('--'))
  if (!args.length) throw new Error('찍은 폴더나 그림을 주세요')
  let shots = pickShots(args)
  if (opt.only) { const want = String(opt.only).split(','); shots = shots.filter(f => want.some(w => path.basename(f).includes(w))) }
  const cacheFile = path.join(fs.statSync(args[0]).isDirectory() ? args[0] : path.dirname(args[0]), 'ui-vision.json')
  const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {}
  const client = new Anthropic({ apiKey: apiKey() })
  const todo = shots.map(f => { const buf = fs.readFileSync(f); return { f, buf, sha1: createHash('sha1').update(buf).digest('hex') } })
    .filter(x => opt.again || cache[path.basename(x.f)]?.sha1 !== x.sha1 || cache[path.basename(x.f)]?.schema !== UI_SCHEMA)
  console.log(`화면 ${shots.length} · 볼 것 ${todo.length}`)
  const one = async ({ f, buf, sha1 }) => {
    const res = await client.beta.messages.create({
      model: MODEL, max_tokens: 3000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'medium' }, system: BRIEF,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: /\.png$/i.test(f) ? 'image/png' : 'image/jpeg', data: buf.toString('base64') } },
        { type: 'text', text: `Screen: ${path.basename(f)}. Review it.` },
      ] }],
    })
    const u = res.usage || {}
    fs.mkdirSync(path.dirname(LEDGER), { recursive: true })
    fs.appendFileSync(LEDGER, [new Date().toISOString(), res.model, `ui-vision:${path.basename(f)}`, u.input_tokens ?? '', u.output_tokens ?? ''].join('\t') + '\n')
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('')
    const m = text.match(/\{[\s\S]*\}/)
    const v = JSON.parse(m ? m[0] : text)
    if (typeof v.score !== 'number' || !Array.isArray(v.problems)) throw new Error('모양이 다른 답')
    const must = v.problems.filter(p => p.level === 'must').length
    return { schema: UI_SCHEMA, sha1, score: v.score, pass: v.score >= 7 && must === 0, problems: v.problems, model: res.model, at: new Date().toISOString().slice(0, 10) }
  }
  let next = 0
  const par = Number(opt.par || 3)
  await Promise.all(Array.from({ length: par }, async () => {
    while (next < todo.length) {
      const x = todo[next++]
      try { cache[path.basename(x.f)] = await one(x) } catch (e) { console.log(`  못 봄 ${path.basename(x.f)}: ${String(e?.message ?? e).slice(0, 120)}`) }
      fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1) + '\n')
    }
  }))
  let fail = 0
  for (const f of shots) {
    const r = cache[path.basename(f)]; if (!r) continue
    if (!r.pass) fail++
    console.log(`${r.pass ? '통과' : '떨굼'} ${String(r.score).padStart(2)}점 ${path.basename(f)}`)
    for (const p of r.problems) console.log(`   ${p.level === 'must' ? '!!' : ' -'} [${p.where}] ${p.what} → ${p.fix}`)
  }
  console.log(`떨굼 ${fail} / ${shots.length} · ${cacheFile}`)
  process.exitCode = fail ? 1 : 0
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))) await main()
