/**
 * 원화 관문 — 새 띠를 「원화」와 「형이 승인한 띠」에 견준다 (형 12-08 「그림체 다른 거랑 괴물 같은 걸 왜 못 찾지 · 원화 기준으로」).
 * asset-vision 은 칸끼리(0번과 나머지)만 견줘서, 0번부터 괴물이면(음즙 즙: 목 없이 작은 머리 = 인면조) 20칸이 다 같이 괴물이어도 통과했다.
 * 이 관문은 한 장(tools/asset-orig-board.py)에 원화 · 승인 띠 둘 · 새 띠 여섯 칸을 3배로 놓고 묻는다:
 *   몸(괴물 비율·목·머리 크기·팔다리) · 원화와 같은 사람인가(얼굴·나이·몸집·머리·옷·소품) · 승인 띠와 같은 그림 결인가.
 *   node tools/asset-orig-vision.mjs <키> <새 띠.png> [--out=D:/…/orig.json]
 * 판정은 JSON { pass, problems:[{cell, kind, what}] } · 의심스러우면 떨군다. 쓴 토큰은 tools/out/api-ledger.tsv.
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { ASSET_ROOT } from './data-disk.mjs'
import { pathToFileURL } from 'node:url'
import Anthropic from '@anthropic-ai/sdk'
import { apiKey } from './asset-vision.mjs'

const MODEL = process.env.CLAUDE_REVIEW_MODEL || 'claude-opus-5-5'
const LEDGER = path.resolve('tools/out/api-ledger.tsv')
const MAN = 'public/realm/anim-px/manifest.json'
/** 기준 판 (메모리 sprite-cells-wide-few · sprite-proportion-crown) · 여: 감실·감실 각성(노출 기준) · 남: g-40 아단 · g-38 팔매
 *  12-08 처음엔 누리·물가를 썼다가 형 「w50 은 다시 검사해 봐야」 → 물가는 칠이 납작하고 장화가 몸 절반 · 혼자 결이 달랐다 */
export const ANCHOR = { m: ['gen-base-g-40-anya-adan', 'gen-base-g-38-chopal-palmae'], w: ['gen-gamsil', 'gen-aw1-gamsil'] }

const BRIEF = `You are the strictest art director for a pixel-art strategy game. Two images. The first, left to right: ORIGINAL ART (the painted character portrait — the identity source of truth), two APPROVED sprites (the owner approved these; they define the game's body proportions and pixel-art rendering style), then six cells of a NEW sprite strip for the same character as the ORIGINAL ART (idle 0, walk 6, attack 13 and 15, hit 18, downed 19).
Fail the NEW strip for ANY of these, even if all six NEW cells agree with each other:
1. anatomy — monstrous or uncanny body: head too small or too large compared with the APPROVED sprites' head-to-body ratio, missing or hidden neck so the head sits sunk into the shoulders or chest (a "human-faced bird" look), head not attached naturally, twisted or extra limbs, wrong hand count, broken joints.
2. identity — not the same person as the ORIGINAL ART: different face, age, build (e.g. heavy-set vs slim), hairstyle, costume, colours, or a signature prop replaced or lost (e.g. a sheaf of grain turned into a mace). Small simplification for pixel scale is fine.
3. style — rendering not matching the APPROVED sprites: smoother/airbrushed or painterly instead of crisp pixel shading, flat cartoon fill, thicker or thinner outlines, different lighting, different saturation family.
4. pose — the hit cell 18 must read as being struck (recoil), not as an attack; downed cell 19 lies on the ground.
6. body twist — use the SECOND image (cells 19, 18, 13 enlarged 6x) and check it cell by cell; do not pass from the small cells. Chest, waist and hips are one piece joined by one continuous spine. A woman's downed cell 19 is meant to lie face-down seen from behind (back, buttocks and backs of the legs all seen from behind, like one long low body on the ground). Fail if the waist is wrung (the upper body and the hips turned different ways), if the hips are lifted high like kneeling instead of only slightly raised, if the legs are folded off to the side instead of lying together and straight, or if a shoulder or lump has no limb attached.
5. exposure (adult women only) — the battle sprite must show at least as much skin as the ORIGINAL ART, ideally more, like the APPROVED women sprites (bare shoulders, cleavage, midriff, thighs where the original shows them). A costume that covers up what the original shows (sleeves added, neckline closed, midriff or legs hidden) fails as identity. Stay within a 15+ rating: no nipples, no see-through fabric.
Be specific and name the cell. When unsure, fail. Return only JSON: {"pass": boolean, "problems": [{"cell": number or null, "kind": "anatomy"|"identity"|"style"|"pose"|"twist", "what": short concrete description}]}.`

/** 키 → 원화 (게임이 고르는 길과 같게: 각성 띠는 각성 원화, 기본 띠는 초상) */
export function origArtOf(key) {
  const r = spawnSync('npx', ['tsx', 'tools/asset-orig-art.ts', key], { shell: true, encoding: 'utf8' })
  const line = r.stdout.trim().split('\n').pop() ?? ''
  const p = line.split(' ')[2]
  return p && p !== '없음' ? p : null
}
export const isWoman = (key, orig) => /(^|-)w-/.test(key) || /(^|\/)(w-|l-L2|l-L7)/.test(orig ?? '')

/** 원화판만 만든다 (API 없음 · 12-16 눈 검수를 Claude Code 창에서 직접 볼 때) */
export function origBoard(key, file, outDir) {
  const orig = origArtOf(key)
  if (orig === null) return null
  const pool = ANCHOR[isWoman(key, orig) ? 'w' : 'm'].filter((a) => a !== key)
  const [a1, a2] = pool.length >= 2 ? pool : [...pool, ...ANCHOR[isWoman(key, orig) ? 'w' : 'm']].slice(0, 2)
  fs.mkdirSync(outDir, { recursive: true })
  const board = path.join(outDir, `${key}-orig.png`)
  const b = spawnSync('py', ['-3', '-X', 'utf8', '-I', 'tools/asset-orig-board.py', MAN, key, file, orig, a1, a2, board], { encoding: 'utf8' })
  if (b.status !== 0) throw new Error('비교판 실패: ' + (b.stderr || '').slice(-200))
  return { board, orig }
}

/** owner — 형이 시킨 바꿈(원화와 달라도 받는다 · 예: 소서노 하의 팬티스타킹) */
export async function origReview(key, file, outDir, owner = '') {
  const made = origBoard(key, file, outDir)
  if (made === null) return { pass: false, problems: [{ cell: null, kind: 'identity', what: '원화를 못 찾음' }] }
  const { board, orig } = made
  const client = new Anthropic({ apiKey: apiKey() })
  const res = await client.beta.messages.create({
    model: MODEL, max_tokens: 3000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'high' }, system: BRIEF,
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: fs.readFileSync(board).toString('base64') } },
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: fs.readFileSync(board.replace(/\.png$/, '-zoom.png')).toString('base64') } },
      { type: 'text', text: 'Judge the NEW strip against the ORIGINAL ART and the APPROVED sprites.' + (owner ? ` The game owner ordered this change from the ORIGINAL ART; it is required and must not be counted as an identity error, and the NEW strip fails if it does not show it: ${owner}` : '') },
    ] }],
  })
  const u = res.usage || {}
  fs.mkdirSync(path.dirname(LEDGER), { recursive: true })
  fs.appendFileSync(LEDGER, [new Date().toISOString(), res.model, `orig:${key}`, u.input_tokens ?? '', u.output_tokens ?? ''].join('\t') + '\n')
  if (res.stop_reason === 'refusal') return { pass: false, problems: [{ cell: null, kind: 'identity', what: '검수 거절' }], board }
  const text = res.content.filter((x) => x.type === 'text').map((x) => x.text).join('')
  const v = JSON.parse((text.match(/\{[\s\S]*\}/) ?? [text])[0])
  if (typeof v.pass !== 'boolean' || !Array.isArray(v.problems)) throw new Error('판정 모양이 다르다')
  if (v.pass && v.problems.length) v.pass = false // 흠을 적고 통과시키지 않는다
  return { ...v, board, orig }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [key, file] = process.argv.slice(2)
  const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6)
  const v = await origReview(key, file, ASSET_ROOT + '/tmp/orig-vision')
  console.log(JSON.stringify(v, null, 1))
  if (out) fs.writeFileSync(out, JSON.stringify(v, null, 1) + '\n')
  if (!v.pass) process.exitCode = 2
}
