/**
 * 여장수 쓰러짐(19) 칸 린트 (형 12-08 「용 데리고 다니는 여캐 죽었을 때 또 해부학적으로 엉망 · 이게 몇 번째야 · 린트 개발하라고 했잖아」)
 * 원화 관문 한 번에 여섯 가지를 물으면 그때그때 빠뜨렸다 → 쓰러짐 하나만, 형이 승인한 견본 셋과 나란히, 보이는 것을 낱낱이 묻고 판정은 코드가 한다.
 * 세 번 묻고, 한 흠을 셋 다 대거나 흠 표 합계가 넷 이상이면 떨어뜨린다. 시험 묶음(tools/downed-lint-cases.json · 틀린 것은 다 잡고 승인된 것은 다 통과)을 맞춘 뒤에만 쓴다.
 *   node tools/downed-lint.mjs <키> <띠.png>     · 한 띠
 *   node tools/downed-lint.mjs --gallery [이름..] · 감상실 새 장수의 마지막 쓰러짐 칸 (이름을 안 주면 여장수 전원 · 12-13: 새 장수 열하나가 이 검사를 한 번도 안 거쳐 여섯이 규칙을 어긴 채 등록됐다)
 *   node tools/downed-lint.mjs --cell <키> <한 칸.png> · 등록 전 후보 한 칸
 *   node tools/downed-lint.mjs --test             · 시험 묶음 (틀린 것 잡음 n/n · 승인 통과 n/n)
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import Anthropic from '@anthropic-ai/sdk'
import { apiKey } from './asset-vision.mjs'
import { ASSET_ROOT } from './data-disk.mjs'

const MAN = 'public/realm/anim-px/manifest.json'
const REF = ASSET_ROOT + '/install-1207/redo-1207/ref-fall/승인-쓰러짐-누리옛띠-달빛-매화.png'
const LEDGER = 'tools/out/api-ledger.tsv'
const TMP = ASSET_ROOT + '/tmp/downed-lint'
const RUNS = 3
const TOTAL_FAIL = 4

const SYS = `You inspect one pixel-art sprite cell: a woman lying defeated on the ground. The FIRST image shows three APPROVED examples of this pose (good): she lies face-down seen from behind as one long, low body, shoulders, back, hips and legs in one line, legs together and straight.
The SECOND image is the CANDIDATE, enlarged. Look at it part by part and answer each question about the CANDIDATE with true or false. Report only what you can see.
- wrong_view: the shoulders and hips are not visibly seen from behind or three-quarter behind, or the character is shown mostly front-on or in a flat side view. Check the direction of the back and hips together. An obscured face is fine.
- lump: there is a bare-skin bump or mass (often behind or beside the head) that is not clearly part of an arm, a shoulder joined to an arm, or the torso.
- wrung: the upper body and the hips are turned different ways (for example the back or chest faces one way and the buttocks or lap face another), like a towel wrung at the waist.
- mound: the hips/buttocks are lifted clearly higher above the ground than in the APPROVED examples, forming a hill or kneeling shape.
- folded: the legs are bent off to the side, crossed, or knotted instead of lying together and roughly straight.
- lost_limb: a visible hand, arm or sleeve appears to emerge from the waist or hip or cannot be traced to a plausible shoulder, or the visible limb count is anatomically impossible. Natural occlusion of a limb is fine.
- no_neck: the head looks pasted onto the shoulders or collar with no readable neck or head-to-body connection.
- head_right: the head is at the RIGHT end of the body and the feet at the left (in the APPROVED examples the head is at the left).
- line_hidden: the line from shoulders through the waist to the hips cannot be read from behind, because long hair, a cloak, baggage, a weapon or loose cloth covers it, or because the body is one flat slab with no dip at the waist and no rounded hips. A skirt or trousers whose shape still follows waist and hips is fine.
Return only JSON: {"wrong_view":bool,"lump":bool,"wrung":bool,"mound":bool,"folded":bool,"lost_limb":bool,"no_neck":bool,"head_right":bool,"line_hidden":bool,"note":"short"}`
const KEYS = ['wrong_view', 'lump', 'wrung', 'mound', 'folded', 'lost_limb', 'no_neck', 'head_right', 'line_hidden']
const KO = { wrong_view: '등과 골반의 뒤 또는 뒤 3/4 방향이 읽히지 않음', lump: '어디에도 안 붙은 맨살 덩어리', wrung: '허리가 비틀림(윗몸과 엉덩이 방향이 다름)', mound: '엉덩이가 견본보다 높이 솟음', folded: '다리가 옆으로 접히거나 꼬임', lost_limb: '팔다리가 몸에 묻히거나 엉뚱한 데서 나옴', no_neck: '목이 안 보이고 머리가 붙어 있음', head_right: '머리가 오른쪽(견본은 왼쪽)', line_hidden: '허리에서 골반으로 이어지는 선이 안 읽힘' }

// 판정은 그림 바이트에 묶어 적는다. asset-lint L21 이 읽어, 안 본 그림·바뀐 그림·떨어진 그림이면 빨개진다
const VERDICTS = 'tools/downed-gallery.json'
// 감상실 새 장수: 남녀를 여기 적는다. 어느 쪽에도 없는 이름이 나오면 멈춘다(말없이 빠지지 않게)
const GALLERY = 'public/realm/omake/new-cast/motions.json'
/** 각성한 모습(aw1-)은 평소 장수를 따른다 */
const both = (names) => names.flatMap((n) => [n, 'aw1-' + n])
export const WOMEN = both(['yucheongan', 'dokmudeom', 'singwigan', 'wan', 'hwalmi', 'irang', 'gureum', 'halla', 'bira', 'goeun', 'danbi', 'areum', 'byeol', 'noeul', 'aryeong', 'soebi', 'heo', 'beomi', 'soenun', 'mulbeom', 'sogeumbi', 'sagong', 'gom', 'maehwa', 'songbi', 'mir', 'dalli', 'gamsil', 'baram', 'nuri', 'jinha', 'dangung', 'bakdal', 'soseono', 'base-w-83-gyeonji-beodeul', 'gaennae', 'beom', 'base-w-64-miri-dallae', 'base-w-23-usisan-whale-queen', 'base-w-25-bihwa-priestess', 'base-w-24-apdok-queen', 'base-w-61-iseo-sinae', 'haedal'])
export const MEN = both(['base-g-60-eupcha-hangyeol', 'base-g-20-samul-sea-lord', 'alpyeong', 'base-g-24-wansan-onsan', 'sobeol', 'damul', 'olddaeso', 'pidogan', 'onjo', 'hojin', 'mari', 'oi', 'daeso', 'hyeokgeose', 'suro', 'hyeopbo', 'eureum', 'ogan', 'maryeo', 'duman', 'youth', 'geumbawi', 'gwaeyu', 'horselord', 'base-g-04-jinhan-giant', 'base-g-61-apdok-ap', 'base-g-37-eumjeup-jeup', 'jita', 'base-g-44-maga-malgup', 'daemusin', 'base-g-40-anya-adan', 'base-g-41-goja-bau', 'base-g-42-dokro-garam', 'base-g-17-saro-isageum', 'keundol', 'maenun', 'songyang', 'guryema', 'jibaekho'])

export const galleryStamp = (f) => createHash('sha256').update(fs.readFileSync(`public/realm/${f.source}`)).update(f.crop.join(',')).digest('hex')

export async function downedLint(key, png, client = new Anthropic({ apiKey: apiKey() })) {
  fs.mkdirSync(TMP, { recursive: true })
  const cell = path.join(TMP, `${key}-${path.basename(path.dirname(png))}-19.png`)
  const b = spawnSync('py', ['-3', '-X', 'utf8', '-I', 'tools/downed-lint-board.py', MAN, key, png, cell], { encoding: 'utf8' })
  if (b.status !== 0) throw new Error('쓰러짐 칸 자르기 실패: ' + (b.stderr || '').slice(-200))
  return downedCell(key, cell, client)
}

export async function downedCell(key, cell, client = new Anthropic({ apiKey: apiKey() })) {
  const img = (f) => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: fs.readFileSync(f).toString('base64') } })
  const votes = await Promise.all(Array.from({ length: RUNS }, async () => {
    const res = await client.messages.create({ model: 'claude-opus-5-5', max_tokens: 4000, output_config: { effort: 'high' }, system: SYS,
      messages: [{ role: 'user', content: [img(REF), img(cell), { type: 'text', text: 'First image: APPROVED examples. Second image: CANDIDATE. Answer about the CANDIDATE.' }] }] })
    const u = res.usage || {}
    fs.appendFileSync(LEDGER, [new Date().toISOString(), res.model, `downed:${key}`, u.input_tokens ?? '', u.output_tokens ?? ''].join('\t') + '\n')
    const t = res.content.filter((x) => x.type === 'text').map((x) => x.text).join('')
    try {
      const verdict = JSON.parse((t.match(/\{[\s\S]*\}/) ?? [t])[0])
      return KEYS.every((key) => typeof verdict?.[key] === 'boolean') ? verdict : null
    } catch { fs.appendFileSync(path.join(TMP, 'raw.log'), `${key} ${res.stop_reason} ${t.slice(0, 300)}\n`); return null }
  }))
  const ok = votes.filter(Boolean)
  const hits = Object.fromEntries(KEYS.map((k) => [k, ok.filter((v) => v[k] === true).length]))
  // 셋 다 같은 흠을 대야 떨어뜨린다 — 둘이면 승인 띠(감실 각성 리본)도 떨어졌다 (시험 묶음 12-08)
  // 한 흠을 셋 다 대거나, 흠 표가 모두 합쳐 넷 이상이면 탈락 — 물을 때마다 표가 흔들려 한 흠 만장일치만으론 아령을 놓쳤다 (시험 묶음 두 번 · 틀린 띠 합계 4~13 · 승인 띠 0~1)
  const total = KEYS.reduce((n, k) => n + hits[k], 0)
  const bad = KEYS.filter((k) => {
    const threshold = k === 'wrong_view' || k === 'lost_limb' ? 2 : RUNS
    return hits[k] >= threshold || (total >= TOTAL_FAIL && hits[k] > 0)
  })
  return { key, pass: ok.length === RUNS && bad.length === 0, hits, problems: bad.map((k) => ({ cell: 19, kind: 'downed', what: `${KO[k]} (${hits[k]}/${RUNS})` })), notes: ok.map((v) => v.note), cell }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.includes('--test')) {
    const cases = JSON.parse(fs.readFileSync('tools/downed-lint-cases.json', 'utf8'))
    const client = new Anthropic({ apiKey: apiKey() })
    let caught = 0, passed = 0
    for (const c of [...cases.bad.map((x) => ({ ...x, want: false })), ...cases.good.map((x) => ({ ...x, want: true }))]) {
      const r = c.cell !== undefined ? await downedCell(c.key, c.cell, client) : await downedLint(c.key, c.png, client)
      const right = r.pass === c.want
      if (right && !c.want) caught++
      if (right && c.want) passed++
      console.log(`${right ? '✓' : '✗'} ${c.want ? '승인' : '틀림'} ${c.key} → ${r.pass ? '통과' : '떨어짐'} ${JSON.stringify(r.hits)}`)
    }
    console.log(`틀린 것 잡음 ${caught}/${cases.bad.length} · 승인 통과 ${passed}/${cases.good.length}`)
    process.exitCode = caught === cases.bad.length && passed === cases.good.length ? 0 : 1
  } else if (process.argv.includes('--gallery')) {
    const cast = JSON.parse(fs.readFileSync(GALLERY, 'utf8'))
    const actors = Array.isArray(cast) ? cast : cast.actors
    const unknown = actors.map((a) => a.sprite).filter((n) => !WOMEN.includes(n) && !MEN.includes(n))
    if (unknown.length > 0) throw new Error(`남녀를 적지 않은 새 장수: ${unknown.join(', ')} → downed-lint.mjs 의 WOMEN/MEN`)
    const names = process.argv.slice(process.argv.indexOf('--gallery') + 1)
    const client = new Anthropic({ apiKey: apiKey() })
    fs.mkdirSync(TMP, { recursive: true })
    const verdicts = fs.existsSync(VERDICTS) ? JSON.parse(fs.readFileSync(VERDICTS, 'utf8')) : {}
    let failed = 0
    for (const a of actors.filter((x) => (names.length > 0 ? names : WOMEN).includes(x.sprite))) {
      const f = a.actions.fall.at(-1)
      const cell = path.join(TMP, `gallery-${a.sprite}.png`)
      const cut = spawnSync('py', ['-3', '-X', 'utf8', '-I', 'tools/downed-lint-board.py', '--crop', `public/realm/${f.source}`, f.crop.join(','), cell], { encoding: 'utf8' })
      if (cut.status !== 0) throw new Error('칸 자르기 실패: ' + (cut.stderr || '').slice(-200))
      const r = await downedCell(a.sprite, cell, client)
      if (!r.pass) failed++
      verdicts[a.sprite] = { stamp: galleryStamp(f), pass: r.pass, problems: r.problems.map((x) => x.what) }
      fs.writeFileSync(VERDICTS, JSON.stringify(verdicts, null, 1) + '\n')
      console.log(`${r.pass ? '✓' : '✗'} ${a.sprite} ${r.problems.map((x) => x.what).join(' · ')}`)
    }
    process.exitCode = failed === 0 ? 0 : 2
  } else if (process.argv[2] === '--cell') {
    const r = await downedCell(process.argv[3], process.argv[4])
    console.log(JSON.stringify(r, null, 1))
    process.exitCode = r.pass ? 0 : 2
  } else {
    const [key, png] = process.argv.slice(2)
    const r = await downedLint(key, png)
    console.log(JSON.stringify(r, null, 1))
    process.exitCode = r.pass ? 0 : 2
  }
}
