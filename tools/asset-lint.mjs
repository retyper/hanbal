/**
 * 에셋 린트 — 사람이 눈으로 잡은 그림 흠을 숫자 검사로 박아 둔다 (감자 피라미드: 사람의 지적 하나 = 검사 하나).
 *
 *   npm run lint:assets                 검사 · 기준선(tools/asset-lint-baseline.json)에 없는 새 실패가 있으면 exit 1
 *   node --experimental-strip-types tools/asset-lint.mjs --sheet    + 눈으로 볼 증거판 D:/에셋창고/tmp/asset-lint/sheet-<검사>.png·.html
 *   ... --shrink        고쳐진 것을 기준선에서 뺀다 (기준선은 줄기만 한다 · 새 실패를 기준선에 더하는 길은 없다)
 *   ... --init-baseline 기준선 파일이 없을 때만: 지금의 실패를 기준선으로 적는다
 *   ... --init-new-checks 기준선에 아직 칸이 없는 새 검사만 한 번 적는다 (있는 검사 칸에는 못 더한다)
 *   ... --calib         문턱 맞추기용 숫자 (기준 띠 · 나쁜 띠 · 분포)
 *
 * 검사
 *   L1 장수-제띠  장수(기본·각성)가 제 전투 띠(anim-px manifest 의 gen-<띠>)로 서는가
 *   L2 대두        서기 칸의 등신(정수리~발 / 정수리~목)
 *   L3 같은-사람   서기 칸과 공격 칸의 색 구성이 같은 사람인가
 *   L4 띠-파일     manifest 의 띠 파일이 있고 칸 수·크기가 맞는가
 *   L5 명령그림   전장 명령 그림(mainCmdIcons.ts)이 명령마다 따로 있고 옛 깃발 경로가 전장 코드에 없는가
 *   L6 눈검수     띠마다 Claude 눈 검수(tools/asset-vision.mjs)를 받았고 「같은 사람」인가 · 파일이 바뀌면 다시 받아야 한다
 *
 * 띠 칸 차례 (src/realm/data/art.ts 의 GEN_ANIM 설명 · 20컷): 서기 0~3 · 걷기 4~11 · 공격 12~17 · 움찔 18 · 쓰러짐 19
 * 런타임 의존 없음. TS 모듈은 node --experimental-strip-types 로 읽는다 (art.ts 를 먼저 읽어야 지역 자료의 순환 읽기가 풀린다).
 */
import { WOMEN as GALLERY_WOMEN, MEN as GALLERY_MEN, galleryStamp } from './downed-lint.mjs'
import { torsoBreaks } from './sprite-torso.mjs'
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { skillCelFile } from '../src/raid/skill-cels.ts'
import { decodePng, encodePng, spriteStrip } from './png.mjs'
import { motionFindings } from './asset-motion.mjs'
import { stripCellMetrics, cellStyleFindings } from './asset-cellstyle.mjs'

const REPO = new URL('..', import.meta.url)
const P = (rel) => new URL(rel, REPO)
const PX_DIR = 'public/realm/anim-px/'
const MANIFEST = `${PX_DIR}manifest.json`
const BASELINE = 'tools/asset-lint-baseline.json'
const OUT = 'D:/에셋창고/tmp/asset-lint'
const args = new Set(process.argv.slice(2))

// ── 문턱 (--calib 의 숫자로 정했다 · 바꾸면 기준선도 다시 본다) ────────────────
/**
 * 등신이 이보다 작으면 대두. 머리카락·상투·관까지 머리로 재므로 여자(올림머리)는 낮게 나온다 → 남녀 따로.
 * 남: 기준 g-40 4.25 · g-38 4.48 · g-20 4.50 ↔ 알려진 대두 g-15 무당 2.86 → 가운데 3.6
 * 여: 기준 소서노 4.50 · 감실 3.53 · 진하 3.49 (올림머리 탓) → 기준 최저보다 0.24 아래 3.25 (알려진 대두 여자 띠는 아직 없다 · 여자 최저 aw1-gamsil 3.29)
 */
const L2_MIN_HEADS = { g: 3.6, w: 3.25 }
/**
 * 서기↔공격 옷 색 차이(부드러운 색 분포 거리 0~1 · 공격 칸 여섯의 중앙값)가 이보다 크면 다른 옷·다른 사람.
 * 12-03 띠 345개: 중앙 0.10 · 95% 0.22 · 둘째 0.28 → 맨 위 0.36(완산 온산) 사이의 유일한 틈. 기준 띠는 0.08~0.22.
 */
const L3_MAX_DIST = 0.3
/** 사람이 「다른 사람 같다」고 잡았지만 색 숫자로는 안 잡히는 띠 — 증거판에 늘 싣는다 (번예 단비 · 형 12-03: 같은 물감, 다른 옷 짜임·얼굴) */
const L3_HUMAN = ['gen-bdanbi', 'gen-aw1-bdanbi']
const A_ON = 40 // 알파가 이보다 크면 몸 (tools/sprite-audit.mjs 와 같다)
const IDLE = [0, 1, 2, 3]
const ATTACK = [12, 13, 14, 15, 16, 17]
const GENERIC = new Set(['g-sword', 'g-bow', 'g-spear', 'w-spear', 'w-bow', 'mount'])

function checkSoriLanding() {
  const selected = skillCelFile('anim-px/gen-sori.png', 'dagger')
  const file = selected && P('public/realm/' + selected)
  const fail = msg => ({ pass: 0, fails: [{ id: 'sori-landing', msg }] })
  if (!file || !existsSync(file)) return fail('소리 환영난무 시트를 찾을 수 없음')
  const useLauncher = !process.env.SPRITE_PYTHON && process.platform === 'win32'
  const python = process.env.SPRITE_PYTHON || (useLauncher ? 'py' : 'python3')
  const check = fileURLToPath(P('tools/sprite-kit/check-sori-landing.py'))
  const run = spawnSync(python, [...(useLauncher ? ['-3'] : []), '-B', check, fileURLToPath(file)], { encoding: 'utf8' })
  if (run.status !== 0) return fail(run.error?.message || (run.stderr + run.stdout).trim())
  return { pass: 6, fails: [] }
}

function checkPaintedCharacter(scriptName) {
  const launcher = !process.env.SPRITE_PYTHON && process.platform === 'win32'
  const python = process.env.SPRITE_PYTHON || (launcher ? 'py' : 'python3')
  const script = fileURLToPath(P('tools/sprite-kit/'+scriptName+'.py'))
  const run = spawnSync(python, [...(launcher ? ['-3'] : []), '-B', script], { encoding: 'utf8' })
  if (run.stdout?.trim()) return JSON.parse(run.stdout)
  return { pass: 0, fails: [{ id: scriptName, msg: run.error?.message || run.stderr?.trim() || scriptName+' 검사 실패' }] }
}

function checkNewGalleryCast() {
  const launcher = !process.env.SPRITE_PYTHON && process.platform === 'win32'
  const python = process.env.SPRITE_PYTHON || (launcher ? 'py' : 'python3')
  const paths = ['tools/sprite-kit/new-cast-gate.py', 'public/realm',
    'public/realm/omake/new-cast/motions.json']
  const run = spawnSync(python, [...(launcher ? ['-3'] : []), '-B', ...paths.map(path => fileURLToPath(P(path)))], { encoding: 'utf8' })
  if (run.stdout?.trim()) return JSON.parse(run.stdout)
  return { pass: 0, fails: [{ id: 'new-gallery-cast', msg: run.error?.message || run.stderr?.trim() || '새 장수 검사 실패' }] }
}

/** 새 여장수 쓰러짐: 눈 판정(tools/downed-lint.mjs --gallery)이 지금 그림 바이트에 붙어 있고 합격이어야 한다 (형 12-13 「여자들은 고정적으로 뒤태」) */
function checkGalleryFalls() {
  const verdicts = existsSync(P('tools/downed-gallery.json')) ? JSON.parse(readFileSync(P('tools/downed-gallery.json'), 'utf8')) : {}
  const cast = JSON.parse(readFileSync(P('public/realm/omake/new-cast/motions.json'), 'utf8'))
  // 감상실이 실제로 읽는 것은 합친 파일이다. 원본만 바꾸고 다시 안 구우면 검사는 초록인데 화면엔 옛 그림이 나온다 (12-13 여장수 쓰러짐에서 실제로 났다)
  const played = new Map(JSON.parse(readFileSync(P('public/realm/omake/motions.json'), 'utf8')).additionalActors.map((a) => [a.sprite, JSON.stringify(a)]))
  const fails = []; let pass = 0
  for (const a of cast) if (played.get(a.sprite) !== JSON.stringify(a)) fails.push({ id: 'played:' + a.sprite, msg: `${a.sprite} · 감상실에 옛 동작이 나온다 → node --experimental-strip-types tools/bake-omake-motions.ts` })
  for (const a of Array.isArray(cast) ? cast : cast.actors) {
    if (GALLERY_MEN.includes(a.sprite)) continue
    const v = verdicts[a.sprite]
    const why = !GALLERY_WOMEN.includes(a.sprite) ? '남녀가 안 적혔다 → downed-lint.mjs 의 WOMEN/MEN'
      : v === undefined || v.stamp !== galleryStamp(a.actions.fall.at(-1)) ? `지금 그림을 아직 안 봤다 → node tools/downed-lint.mjs --gallery ${a.sprite}`
        : v.pass ? '' : v.problems.join(' · ')
    if (why === '') pass++
    else fails.push({ id: 'fall:' + a.sprite, msg: `${a.sprite} 쓰러짐 · ${why}` })
  }
  return { pass, fails }
}

/** 걷기: 이름 예외도 손으로 찍은 좌표도 없이 그림에서 직접 잰다. 못 잰 규칙은 통과로 세지 않고 따로 알린다 (형 12-13 「아름 다리 이상한데 5번프레임부터」) */
function checkWalks() {
  const launcher = !process.env.SPRITE_PYTHON && process.platform === 'win32'
  const python = process.env.SPRITE_PYTHON || (launcher ? 'py' : 'python3')
  const out = fileURLToPath(P('tools/out/walk-lint.json'))
  const run = spawnSync(python, [...(launcher ? ['-3'] : []), '-B', '-X', 'utf8', fileURLToPath(P('tools/sprite-kit/walk-lint.py')),
    '--motions', fileURLToPath(P('public/realm/omake/motions.json')), '--json', out], { encoding: 'utf8', timeout: 900_000 })
  if (![0, 1, 2].includes(run.status)) return { pass: 0, fails: [{ id: 'walk-lint', msg: run.error?.message || run.stderr?.trim().slice(-300) || '걷기 검사가 안 돌았다' }] }
  const fails = []; let pass = 0; const blind = []
  for (const a of JSON.parse(readFileSync(out, 'utf8')).actors) {
    const id = a.id
    for (const [rule, r] of Object.entries(a.rules)) {
      if (r.state === 'fail') fails.push({ id: `${id}:${rule}`, msg: `${id} ${rule} ${r.name} · ${r.findings.map((x) => x.text).join(' / ').slice(0, 300)}` })
      else if (r.state === 'unknown') blind.push(`${id} ${rule}`)
      else pass++
    }
  }
  if (blind.length) console.log(`L22 못 잰 것 ${blind.length} (통과가 아니다 · 눈으로 본다): ${blind.join(', ')}`)
  return { pass, fails }
}

const CHECKS = {
  L22: { name: '감상실 걷기', blocks: '앞뒤 다리가 바뀌거나, 같은 걸음을 되풀이해 절뚝이거나, 칸마다 얼굴·옷·무기 기울기가 달라지는 걷기를 막는다' },
  L21: { name: '새 여장수 쓰러짐', blocks: '여장수가 뒷모습·머리 왼쪽·허리와 골반선 규칙을 어기고 쓰러지거나, 그 검사를 안 거치고 등록되는 것을 막는다' },
  L20: { name: '새 감상실 장수', blocks: '동작 칸 수·잘림·빈 칸·같은 그림 되풀이·맞는 칸·활 도약이 어긋난 새 장수를 막는다(이름 예외 없음)' },
  L19: { name: '아라 배경 누끼', blocks: '막기·피격·섬광참에서 확인한 배경 자국이 칼날 밖에 다시 나타나는지 검사한다' },
  L18: { name: '해솔 용오름창의 팔 윤곽', blocks: '두 손이 창을 쥔 공중 자세에서 허리 뒤로 별도 손이 그려지는 오류를 검출한다' },
  L16: { name: '주몽의 동작 간 키', blocks: '감상실·겨루기의 실제 재생 배율에서 활 대기에서 평타·비기로 넘어갈 때 몸이 줄어드는 현상을 막는다' },
  L17: { name: '주몽 보행 보폭', blocks: '감상실 원화에서 통과 뒤 보폭이 한 컷 만에 최대가 되는 양발 전환을 검출한다' },
  L15: { name: '소리 등신비와 등 윤곽', blocks: '기본·고전·고해상도 대기와 걷기에서 얼굴 크기와 등 뒤 금빛 테두리를 검사한다' },
  L14: { name: '각성 소서노 보행 접지', blocks: '실제 그림에서 지지발과 반대 발의 교대, 급격한 보폭 변화, 키와 잘림을 검사한다' },
  L13: { name: '상체·골반 연결', blocks: '허리 높이에서 상체와 하체가 끊기거나 옆으로 어긋난 프레임을 찾는다' },
  L12: { name: '소서노 복식 색', blocks: '걷기 여덟 장에 보이는 붉은 천과 금실 색을 같은 형태의 전투 동작에 대조한다' },
  L11: { name: '소서노 창', blocks: '일반·각성 대기와 걷기에서 창의 길이와 각도를 해솔의 원화에 맞춰 본다' },
  L10: { name: '말갈기 복식·체형', blocks: '승인한 대기 체형과 황토 저고리가 전투·각성·고전 표시에서도 이어지는지 본다' },
  L9: { name: '소리 착지 두건', blocks: '소리가 착지할 때 두건·낮은 매듭과 맨얼굴이 바뀌는 것을 막는다' },
  L1: { name: '장수-제띠', blocks: '장수가 제 그림 대신 다른 사람(기본 띠 견지 아라 등)으로 전장에 서는 것을 막는다' },
  L2: { name: '대두', blocks: '머리만 큰 옛 비율(3등신) 띠가 4.5등신 장수들 사이에 섞이는 것을 막는다' },
  L3: { name: '같은-사람', blocks: '서 있을 때와 공격할 때 옷·머리색이 달라 다른 사람처럼 보이는 띠를 막는다' },
  L4: { name: '띠-파일', blocks: '띠 파일이 없거나 비었거나 칸 수가 틀려 그림이 깨지는 것을 막는다' },
  L5: { name: '명령그림', blocks: '전장 명령 둘이 같은 그림을 쓰거나(돌격=내닫기) 옛 깃발 그림이 단추에 남는 것을 막는다' },
  L7: { name: '동작·화풍', blocks: '서기와 다른 색·질감, 반복 자세, 칸 경계에서 잘린 동작을 찾는다' },
  L8: { name: '칸마다-결·몸', blocks: '서기 칸과 걷기·공격·맞음 칸의 윤곽·명암·질감·어둠·채도·키가 크게 달라 그림체·비율이 바뀌는 띠를 막는다 (형 12-07 「idle 이랑 걷기랑 그림체도 다르고 비율도 다르고 얼굴도 달라」 · 원인을 고쳐라: 그 칸을 서기 0 을 붙여 다시 그린다)' },
  L6: { name: '눈검수', blocks: '서 있을 때와 공격할 때 얼굴·머리·옷 짜임이 달라 다른 사람처럼 보이는 띠를 막는다 (색 숫자가 못 잡는 것 · Claude 눈 검수 결과)' },
}

// ── L6 눈 검수 (tools/asset-vision.mjs 가 Claude API 로 본 결과 · CI 는 결과 파일만 읽는다) ─────────────
const VISION_CACHE = 'tools/asset-vision-cache.json'
function checkL6(man) {
  const fails = []; let pass = 0
  const cache = existsSync(P(VISION_CACHE)) ? JSON.parse(readFileSync(P(VISION_CACHE), 'utf8')) : {}
  const keys = Object.keys(man).filter((k) => k.startsWith('gen-') && man[k].cells === 20 && man[k].kind !== 'mount' && !/mount|horse|rider/.test(k))
  for (const k of keys) {
    const f = fileOf(k), c = cache[k]
    if (!existsSync(P(f))) continue // L4 가 잡는다
    const sha = createHash('sha1').update(readFileSync(P(f))).digest('hex')
    if (!c || c.sha1 !== sha) fails.push({ id: `unseen:${k}`, msg: `${k}: 바뀐(또는 새) 띠를 눈 검수하지 않았다 → node --experimental-strip-types tools/asset-vision.mjs ${k} 를 돌려 결과(tools/asset-vision-cache.json)를 같이 커밋해라` })
    else if (c.same !== true) fails.push({ id: k + '@' + sha, msg: `${k}: 서기와 다른 칸이 다른 사람이다 (눈 검수 ${c.confidence ?? '?'}): ${(c.problems ?? []).map((p) => `칸${p.cell} ${p.what}`).join(' / ').slice(0, 300)} → 서기를 기준으로 그 동작 칸을 다시 그려라 (증거 줄 D:/에셋창고/tmp/asset-vision/${k}.png)` })
    else pass++
  }
  return { pass, fails }
}

// ── L5 명령 그림 (src/field/mainCmdIcons.ts 한 표) ─────────────────────────────────
/** 전장 코드에 옛 깃발 그림 경로가 남으면 실패 — 명령 그림은 cmdIcon(이름) 으로만 */
const FIELD_SRC = ['src/field-main.ts', 'src/field', 'src/ui/realm/battlefield.ts', 'src/ui/realm/howwin.ts']
function walkTs(rel, out = []) {
  const st = statSync(P(rel))
  if (!st.isDirectory()) { if (rel.endsWith('.ts')) out.push(rel); return out }
  for (const f of readdirSync(P(rel))) walkTs(`${rel}/${f}`, out)
  return out
}
async function checkL5() {
  const fails = []; let pass = 0
  const { CMD_ICON } = await import(P('src/field/mainCmdIcons.ts').href)
  const seen = new Map()
  for (const [name, rel] of Object.entries(CMD_ICON)) {
    const f = `public/realm/${rel}`
    if (!existsSync(P(f)) || statSync(P(f)).size === 0) { fails.push({ id: `icon:${name}`, msg: `명령 ${name}: 그림 ${f} 이 없거나 비었다 → 그림을 굽어 넣어라 (다른 명령의 그림을 빌려 쓰지 마라)` }); continue }
    const img = decodePng(P(f))
    const sig = createHash('sha1').update(img.px).digest('hex')
    if (seen.has(sig)) { fails.push({ id: `icon:${name}`, msg: `명령 ${name} 과 ${seen.get(sig)} 이 같은 그림이다 → 명령마다 제 그림을 그려 넣어라 (형 12-03 「돌격이랑 내닫기는 왜 똑같은 이미지」)` }); continue }
    seen.set(sig, name); pass++
  }
  for (const file of FIELD_SRC.flatMap((r) => walkTs(r))) {
    const lines = readFileSync(P(file), 'utf8').split('\n')
    const before = fails.length
    lines.forEach((ln, i) => {
      if (/flag\/flag-/.test(ln) && !/^\s*(\*|\/\/)/.test(ln)) fails.push({ id: `flag:${file}:${i + 1}`, msg: `${file}:${i + 1} 옛 깃발 그림 경로(flag/flag-…)가 전장에 남았다 → cmdIcon('<명령>') 으로 바꾸고 없는 그림은 mainCmdIcons.ts 표에 더해라 (형 12-03 「화살비랑 방진은 아직도 깃발」)` })
    })
    if (fails.length === before) pass++
  }
  return { pass, fails }
}

// ── 장수 목록 ───────────────────────────────────────────────────────────────
async function loadHeroes() {
  const art = await import(P('src/realm/data/art.ts').href) // 먼저 (순환 읽기)
  const { dexCatalog } = await import(P('src/realm/dex.ts').href)
  const { HERO_POOL } = await import(P('src/realm/data/heroes-pool.ts').href)
  const byId = new Map()
  for (const e of dexCatalog()) byId.set(e.hero.id, e.hero)
  for (const h of HERO_POOL) if (!byId.has(h.id)) byId.set(h.id, h)
  try { // 길잡이 판 등 영웅전에 안 오르는 판의 장수
    const R = await import(P('src/realm/data/regions/index.ts').href)
    for (const reg of R.REGION_IDS) {
      try { const r = R.startRegion(reg, 1, ''); for (const h of Object.values(r.heroes)) if (!byId.has(h.id)) byId.set(h.id, h) } catch { /* 그 판은 건너뜀 */ }
    }
  } catch { /* 지역 목록을 못 읽으면 영웅전 + HERO_POOL 만 */ }
  return { heroes: [...byId.values()], art }
}

// ── 띠 읽기 ─────────────────────────────────────────────────────────────────
const stripCache = new Map()
function fileOf(key) { return key.startsWith('crowd-') ? `${PX_DIR}crowd/${key.slice(6)}.png` : `${PX_DIR}${key}.png` }
function loadStrip(key, ent) {
  if (stripCache.has(key)) return stripCache.get(key)
  const img = decodePng(P(fileOf(key)))
  const s = { key, img, cw: ent.cell[0], ch: ent.cell[1], cells: ent.cells }
  stripCache.set(key, s)
  return s
}
const alphaAt = (s, c, x, y) => s.img.px[((y * s.img.w) + c * s.cw + x) * 4 + 3]
const rgbAt = (s, c, x, y) => { const i = ((y * s.img.w) + c * s.cw + x) * 4; return [s.img.px[i], s.img.px[i + 1], s.img.px[i + 2]] }
const med = (a) => { const v = [...a].sort((x, y) => x - y); return v.length ? v[v.length >> 1] : 0 }
const r2 = (v) => Math.round(v * 100) / 100

/** 한 줄의 불투명 토막들 (1px 틈은 이어 본다) */
function runsOf(s, c, y) {
  const out = []
  let a = -1, last = -9
  for (let x = 0; x < s.cw; x++) {
    if (alphaAt(s, c, x, y) <= A_ON) continue
    if (x - last > 2) { if (a >= 0) out.push([a, last]); a = x }
    last = x
  }
  if (a >= 0) out.push([a, last])
  return out
}

/**
 * 등신 재기 (한 칸). 허리께(55%) 가장 넓은 토막 = 몸통, 거기서 위로 겹치는 토막을 따라 올라가 몸의 줄 폭을 얻는다
 * (옆에 떨어진 창·활은 따라오지 않는다). 정수리는 깃털·상투 같은 가는 뿔을 빼고(머리 폭의 35% 미만인 줄),
 * 목 = 정수리 아래 12~36% 구간에서 가장 가는 줄. 등신 = (발 - 정수리) / (목 - 정수리).
 */
function headsOf(s, c, ref = 0) {
  let top = -1, bot = -1
  for (let y = 0; y < s.ch && top < 0; y++) for (let x = 0; x < s.cw; x++) if (alphaAt(s, c, x, y) > A_ON) { top = y; break }
  for (let y = s.ch - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < s.cw; x++) if (alphaAt(s, c, x, y) > A_ON) { bot = y; break }
  if (top < 0) return null
  // ref(서기 몸 키)가 있으면 공격 칸: 칼·베기 자국이 bbox 를 키워도 허리께는 발에서 서기 키로 잡는다
  const ym = ref ? Math.max(top, Math.round(bot - 0.45 * ref)) : Math.round(top + 0.55 * (bot - top))
  const mid = runsOf(s, c, ym)
  if (!mid.length) return null
  let prev = mid.reduce((b, r) => (r[1] - r[0] > b[1] - b[0] ? r : b))
  const w = new Map()
  let crown = ym
  for (let y = ym; y >= 0; y--) {
    const rs = runsOf(s, c, y).filter((r) => r[1] >= prev[0] && r[0] <= prev[1])
    if (!rs.length) break
    const r = rs.reduce((b, q) => (Math.min(q[1], prev[1]) - Math.max(q[0], prev[0]) > Math.min(b[1], prev[1]) - Math.max(b[0], prev[0]) ? q : b))
    w.set(y, r[1] - r[0] + 1); crown = y; prev = r
  }
  const hb0 = ref || bot - crown + 1
  let headW = 0
  for (let y = crown; y < crown + 0.2 * hb0; y++) headW = Math.max(headW, w.get(y) ?? 0)
  let c2 = crown
  while (c2 < ym && (w.get(c2) ?? 0) < 0.35 * headW) c2++
  const hb = ref || bot - c2 + 1
  let neck = -1, nw = 1e9
  for (let y = Math.round(c2 + 0.12 * hb); y <= Math.round(c2 + 0.36 * hb); y++) { const v = w.get(y) ?? 1e9; if (v < nw) { nw = v; neck = y } }
  if (neck <= c2) return null
  let hw = 0
  for (let y = c2; y < neck; y++) hw = Math.max(hw, w.get(y) ?? 0)
  return { crown: c2, neck, bot, hb: bot - c2 + 1, px: neck - c2, hw, heads: (bot - c2 + 1) / (neck - c2) }
}

/**
 * 색 칸: 색상 8 × 밝기 3 + 무채색 밝기 3 = 27칸. 부드럽게 나눠 담는다(이웃 칸에 비례로) —
 * 딱 자르면 그늘이 조금 짙어진 것만으로 밝기 칸을 넘어가 「다른 옷」으로 잘못 잡힌다(고구려 아씨 공격 칸).
 */
function addColor(h, r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx / 255, sat = mx ? (mx - mn) / mx : 0
  const chroma = Math.min(1, Math.max(0, (sat - 0.12) / 0.16)) * Math.min(1, Math.max(0, (v - 0.08) / 0.08)) // 0 = 무채색
  const vf = Math.min(2, Math.max(0, v * 3 - 0.5)), v0 = Math.floor(vf), v1 = Math.min(2, v0 + 1), vt = vf - v0
  if (chroma < 1) { const w = 1 - chroma; h[24 + v0] += w * (1 - vt); h[24 + v1] += w * vt }
  if (chroma <= 0) return
  let hu = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4
  if (hu < 0) hu += 6
  const hf = (hu / 6) * 8 - 0.5, h0 = ((Math.floor(hf) % 8) + 8) % 8, h1 = (h0 + 1) % 8, ht = hf - Math.floor(hf)
  for (const [hb, hw] of [[h0, 1 - ht], [h1, ht]]) { h[hb * 3 + v0] += chroma * hw * (1 - vt); h[hb * 3 + v1] += chroma * hw * vt }
}
/** 칸 하나의 색 분포 (알파 128 넘는 화소 · 합 1) */
function histOf(s, c) {
  const h = new Float64Array(27); let n = 0
  for (let y = 0; y < s.ch; y++) for (let x = 0; x < s.cw; x++) {
    if (alphaAt(s, c, x, y) <= 128) continue
    const [r, g, b] = rgbAt(s, c, x, y); addColor(h, r, g, b); n++
  }
  if (n) for (let i = 0; i < 27; i++) h[i] /= n
  return h
}
const tv = (A, B) => { let d = 0; for (let i = 0; i < A.length; i++) d += Math.abs(A[i] - B[i]); return d / 2 }
/**
 * 서기↔공격: 서기 네 칸의 평균 색 분포와 공격 칸 하나하나의 거리(0 같음 ~ 1 전혀 다름) → 중앙값 (칼빛 한 칸에 흔들리지 않게).
 * 걷기도 같이 잰다 — 걷기도 멀면 서기 쪽이 남의 그림이다.
 * 한계: 같은 물감으로 다른 옷·다른 얼굴을 그린 것(번예 단비)은 못 잡는다 — 그건 증거판을 사람이 본다.
 */
function identityOf(s) {
  const idleH = new Float64Array(27)
  for (const c of IDLE) { const h = histOf(s, c); for (let i = 0; i < 27; i++) idleH[i] += h[i] / IDLE.length }
  const distance = Array.from({ length: 20 }, (_, c) => tv(idleH, histOf(s, c)))
  const per = ATTACK.map((c) => distance[c])
  const walk = distance.slice(4, 12)
  const sorted = per.slice().sort((x, y) => x - y)
  const worst = ATTACK[per.indexOf(sorted[sorted.length - 1])] // 증거판에 보일 칸 = 가장 먼 공격 칸
  return { dist: med(per), walk: med(walk), per, worst, distance }
}

// ── 검사 ────────────────────────────────────────────────────────────────────
function checkL4(man) {
  const fails = []; let pass = 0
  for (const [key, ent] of Object.entries(man)) {
    const f = fileOf(key)
    const why = (() => {
      if (!existsSync(P(f))) return `파일 없음 ${f}`
      if (statSync(P(f)).size === 0) return `0바이트 ${f}`
      let img
      try { img = decodePng(P(f)) } catch (e) { return `PNG 를 못 읽음 (${e.message})` }
      if (img.w !== ent.cell[0] * ent.cells || img.h !== ent.cell[1]) return `크기 ${img.w}×${img.h} ≠ 칸 ${ent.cell[0]}×${ent.cell[1]} × ${ent.cells}칸`
      return null
    })()
    if (why) fails.push({ id: key, msg: `${key}: ${why} → 띠를 다시 굽거나 manifest 를 굽는 도구로 다시 써라 (manifest 를 손으로 맞추지 마라)` })
    else pass++
  }
  return { pass, fails }
}

function checkL1(heroes, art, man) {
  const fails = []; let pass = 0
  const users = new Map() // 띠 열쇠 → 장수 이름들
  const looks = new Map() // 띠 열쇠 → 장수 look(g/w)들
  for (const h of heroes) {
    const base = art.generalSprite(h)
    const aw = art.generalSprite({ ...h, ascended: true })
    for (const [tag, k] of [['기본', base], ['각성', aw]]) {
      if (tag === '각성' && aw === base) continue
      const key = `gen-${k}`
      if (!users.has(key)) users.set(key, [])
      users.get(key).push(tag === '각성' ? `${h.name}(각성)` : h.name)
      if (!looks.has(key)) looks.set(key, new Set())
      looks.get(key).add(h.look)
      let why = null
      if (GENERIC.has(k)) why = `제 그림이 없어 결 원형 「${k}」로 대신 선다 → GEN_OWN(src/realm/data/art.ts)에 이 장수의 띠를 굽고 이어라`
      else if (man[key] === undefined) why = `anim-px/manifest.json 에 「${key}」가 없어 기본 띠(견지 아라)로 나온다 → 그 띠를 anim-px 로 굽거나 GEN_OWN 이름을 고쳐라, 기본값으로 가리지 마라`
      else if (art.genArtOf(k).kind !== k) why = `GEN_ANIM 에 「${k}」가 없어 「${art.genArtOf(k).kind}」로 선다 → GEN_ANIM/FULL20_ANIM 에 이 띠를 더해라`
      const id = `${h.id}${tag === '각성' ? '+aw' : ''}`
      if (why) fails.push({ id, msg: `장수 ${h.name}(${id}) [${tag}] 는 제 전투 띠로 서지 않는다: ${why}` })
      else pass++
    }
  }
  return { pass, fails, users, looks }
}

function genStrips(man, art) {
  return Object.entries(man).filter(([k, e]) => e.kind === 'general' && e.cells === 20 && existsSync(P(fileOf(k))))
    .map(([k, e]) => ({ key: k, ent: e, mount: art.GEN_ANIM?.[k.slice(4)]?.mount === true }))
}

function measureAll(strips) {
  const rows = []
  for (const st of strips) {
    let s
    try { s = loadStrip(st.key, st.ent) } catch { continue }
    if (s.img.w !== s.cw * 20) continue
    rows.push(measureStrip(st, s))
  }
  return rows
}

function measureStrip(st, s) {
  const heads = IDLE.map(c => headsOf(s, c)).filter(Boolean).sort((a, b) => a.heads - b.heads)
  return { ...st, s, head: heads[heads.length >> 1] ?? null, idn: identityOf(s) }
}

/** Check staged sprites against the same technical rules as the deployment gate. */
export async function inspectSpriteFiles(files) {
  const man = JSON.parse(readFileSync(P(MANIFEST), 'utf8'))
  const { heroes, art } = await loadHeroes()
  const { users, looks } = checkL1(heroes, art, man)
  return files.map(({key, file, cell = man[key]?.cell, cols = 20}) => {
    const original = man[key]
    if (!original || original.kind !== 'general' || original.cells !== 20 || !cell?.every(n => Number.isInteger(n) && n > 0)) {
      return { key, issues: ['Expected a registered 20-frame general'] }
    }
    try {
      const [cw, ch] = cell
      const img = spriteStrip(file,cell,cols,20)
      const s = {key, img, cw, ch, cells: 20}
      const counts = Array(20).fill(0)
      for (let y = 0; y < ch; y++) for (let x = 0; x < img.w; x++) {
        if (img.px[(y * img.w + x) * 4 + 3] > A_ON) counts[Math.floor(x / cw)]++
      }
      if (counts.some(n => n === 0)) return { key, issues: ['One or more animation frames are empty'] }
      const row = measureStrip({ key, mount: false }, s)
      const motion = motionFindings(s, row.idn.distance, { strictWalk: true })
      const issues = [
        ...checkL2([row], users, looks).fails.map(f => f.msg),
        ...checkL3([row], users).fails.map(f => f.msg),
        ...torsoBreaks(s).map(v => `anatomy: torso ${v.issue} at cell ${v.cell}, y ${v.y}`),
        ...motion.flatMap(issue => issue.frames.map(frame => `${issue.code}: ${issue.phase} ${frame}`)),
        // L8 칸마다 결·몸 (형 12-07) — 서기 칸 0 과 그림체·키가 달라진 칸
        ...cellStyleFindings(stripCellMetrics(s)).map(i => `cellstyle: ${i.what} ${i.cell} (${i.d})`),
      ]
      return {key, issues, heads: row.head?.heads ?? null, palette: row.idn.dist}
    } catch (error) {
      return {key, issues: [error.message]}
    }
  })
}

/** 띠의 남녀: 쓰는 장수의 look → 없으면 이름(base-g-/base-w-) → 모르면 여(느슨한 문턱) */
function sexOf(key, looks) {
  const l = looks.get(key)
  if (l && l.size === 1) return [...l][0]
  if (/(^|-)g-\d/.test(key)) return 'g'
  return 'w'
}

function checkL2(rows, users, looks) {
  const fails = []; let pass = 0
  for (const r of rows) {
    r.sex = sexOf(r.key, looks)
    if (r.mount || r.head === null) continue
    const who = (users.get(r.key) ?? []).join('·') || '(쓰는 장수 없음)'
    const min = L2_MIN_HEADS[r.sex]
    if (r.head.heads < min) fails.push({ id: r.key, v: r.head.heads, msg: `${who} — ${r.key}: ${r2(r.head.heads)}등신 (${r.sex === 'g' ? '남' : '여'} 문턱 ${min}) → 대두 옛 띠다. 원화(초상)로 기준 비율(4.5등신 · ART-SKELETON.md)에 맞춰 다시 그려라, 줄여 붙이거나 문턱을 낮추지 마라` })
    else pass++
  }
  return { pass, fails: fails.sort((a, b) => a.v - b.v) }
}

function checkL3(rows, users) {
  const fails = []; let pass = 0
  for (const r of rows) {
    const who = (users.get(r.key) ?? []).join('·') || '(쓰는 장수 없음)'
    if (r.idn.dist > L3_MAX_DIST) {
      const fix = r.idn.walk > L3_MAX_DIST
        ? '걷기도 멀다: 서기 칸이 남의 그림이다. 걷기·공격과 같은 옷으로 서기를 다시 그려라'
        : '공격 칸이 다른 옷·다른 사람이다. 서기 그림을 기준으로 공격 칸을 다시 그려라(같은 옷·머리)'
      fails.push({ id: r.key, v: r.idn.dist, msg: `${who} — ${r.key}: 서기↔공격 옷 색 거리 ${r2(r.idn.dist)} (문턱 ${L3_MAX_DIST} · 서기↔걷기 ${r2(r.idn.walk)}) → ${fix}. 색만 덧칠하거나 문턱을 올리지 마라. 고치기 전에 증거판(--sheet)으로 눈 확인` })
    }
    else pass++
  }
  return { pass, fails: fails.sort((a, b) => b.v - a.v) }
}

// ── 증거판 ──────────────────────────────────────────────────────────────────
/** 숫자 찍기 (3×5 글꼴 · sc 배) */
function stamp(buf, W, x0, y0, text, sc = 2) {
  let x = x0
  for (const ch of text) {
    for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) {
      if (!glyphOn(ch, col, row)) continue
      for (let dy = 0; dy < sc; dy++) for (let dx = 0; dx < sc; dx++) {
        const i = ((y0 + row * sc + dy) * W + x + col * sc + dx) * 4
        if (i >= 0 && i < buf.length) { buf[i] = 255; buf[i + 1] = 235; buf[i + 2] = 120; buf[i + 3] = 255 }
      }
    }
    x += 4 * sc
  }
}
/** 3×5 숫자 글꼴 */
const GLYPH = {
  '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'], '.': ['000', '000', '000', '000', '010'], '%': ['101', '001', '010', '100', '101'], '#': ['101', '111', '101', '111', '101'],
}
const glyphOn = (ch, col, row) => GLYPH[ch]?.[row]?.[col] === '1'

/** 칸 하나를 (dx,dy)에 붙인다 · lines = [[y, rgb]] 가로줄 */
function blitCell(buf, W, s, c, dx, dy, lines = []) {
  for (let y = 0; y < s.ch; y++) for (let x = 0; x < s.cw; x++) {
    const si = ((y * s.img.w) + c * s.cw + x) * 4, di = ((dy + y) * W + dx + x) * 4
    const a = s.img.px[si + 3] / 255
    for (let k = 0; k < 3; k++) buf[di + k] = Math.round(s.img.px[si + k] * a + buf[di + k] * (1 - a))
    buf[di + 3] = 255
  }
  for (const [y, rgb] of lines) for (let x = 0; x < s.cw; x++) { const di = ((dy + y) * W + dx + x) * 4; buf[di] = rgb[0]; buf[di + 1] = rgb[1]; buf[di + 2] = rgb[2] }
}

function writeSheet(check, items, users, extraRefs = []) {
  const list = [...extraRefs.map((r) => ({ r, ref: true })), ...items.map((r) => ({ r, ref: false }))]
  if (!list.length) return null
  const CW = 280, CH = 160, PADY = 14, COLS = check === 'L2' ? 6 : 3
  const tileW = check === 'L2' ? CW : CW * 2 + 4
  const W = COLS * (tileW + 8), rows = Math.ceil(list.length / COLS), H = rows * (CH + PADY + 6)
  const buf = new Uint8Array(W * H * 4)
  for (let i = 0; i < W * H; i++) { buf[i * 4] = 40; buf[i * 4 + 1] = 44; buf[i * 4 + 2] = 52; buf[i * 4 + 3] = 255 }
  const html = []
  list.forEach(({ r, ref }, n) => {
    const x0 = (n % COLS) * (tileW + 8), y0 = Math.floor(n / COLS) * (CH + PADY + 6)
    const s = r.s
    if (ref) for (let y = y0; y < y0 + CH + PADY; y++) for (let x = x0; x < x0 + tileW; x++) { const i = (y * W + x) * 4; buf[i] = 30; buf[i + 1] = 70; buf[i + 2] = 50 }
    const idleC = 0
    if (check === 'L2') {
      const h = r.head
      blitCell(buf, W, s, idleC, x0, y0, h ? [[h.crown, [80, 200, 255]], [h.neck, [255, 70, 70]], [h.bot, [80, 200, 255]]] : [])
      stamp(buf, W, x0 + 2, y0 + CH + 2, `#${n + 1} ${h ? r2(h.heads).toFixed(2) : '0'}`)
    } else {
      blitCell(buf, W, s, idleC, x0, y0)
      blitCell(buf, W, s, r.idn.worst, x0 + s.cw + 4, y0)
      stamp(buf, W, x0 + 2, y0 + CH + 2, `#${n + 1} ${r.idn.dist.toFixed(2)}`)
    }
    const who = (users.get(r.key) ?? []).join(' · ') || '(쓰는 장수 없음)'
    const num = check === 'L2' ? `${r2(r.head?.heads ?? 0)}등신 (${r.sex === 'g' ? '남' : '여'})` : `서기↔공격 색 거리 ${r.idn.dist.toFixed(2)} · 서기↔걷기 ${r.idn.walk.toFixed(2)} · 보인 공격 칸 ${r.idn.worst}`
    html.push(`<tr${ref ? ' class=ref' : ''}><td>#${n + 1}</td><td>${ref ? '기준 ' : L3_HUMAN.includes(r.key) && check === 'L3' ? '사람 지적 ' : ''}${who}</td><td><code>${r.key}</code></td><td>${num}</td></tr>`)
  })
  mkdirSync(OUT, { recursive: true })
  const png = `${OUT}/sheet-${check}.png`
  writeFileSync(png, encodePng(W, H, buf))
  const desc = check === 'L2'
    ? '서기 0번 칸 · 파란 줄 = 정수리·발 · 빨간 줄 = 목(머리 끝). 초록 바탕 = 합격 기준 띠(비교용). 숫자 = 등신.'
    : '왼쪽 = 서기 0번 칸 · 오른쪽 = 서기와 가장 다른 공격 칸. 초록 바탕 = 비교용 보통 띠. 숫자 = 서기와 공격 칸의 색 분포 거리(0 같음 ~ 1 전혀 다름 · 공격 여섯 칸의 중앙값).'
  writeFileSync(`${OUT}/sheet-${check}.html`, `<!doctype html><meta charset=utf-8><title>${check} ${CHECKS[check].name}</title><style>body{background:#22262e;color:#ddd;font:14px sans-serif}img{max-width:100%;image-rendering:pixelated}td{padding:2px 8px}.ref{color:#8d8}</style><h2>${check} ${CHECKS[check].name}</h2><p>막는 것: ${CHECKS[check].blocks}</p><p>${desc}</p><img src="sheet-${check}.png"><table>${html.join('')}</table>`)
  return png
}

// 반려된 사건 그림은 파일 이름을 바꿔도 다시 배포할 수 없다.
function checkRejectedEventArt() {
  const rejected = new Map([
    ['3f03832fd292cdc9e8edf9f485045c2ec28263a6ee413c37447589ba35dd8245',
      '그해 쌓은 보 · 농부의 두 팔이 같은 어깨에서 나온 것처럼 보임'],
    ['10c92ef434bb96880399155201598f99a7525d3a6a422b48f52c42a6ec49e82d',
      '그해 쌓은 보 v2 · 오른팔이 왼팔처럼 그려짐'],
  ])
  let count = 0
  let failed = false
  for (const dir of ['event', 'event-v']) {
    const folder = `public/realm/${dir}`
    for (const file of readdirSync(P(folder), { withFileTypes: true })) {
      if (!file.isFile()) continue
      const rel = `${folder}/${file.name}`
      const sha = createHash('sha256').update(readFileSync(P(rel))).digest('hex')
      const reason = rejected.get(sha)
      if (reason !== undefined) {
        console.error(`반려된 사건 그림: ${rel} · ${reason}`)
        failed = true
      }
      count++
    }
  }
  if (!failed) console.log(`사건 그림 ${count}개 · 반려된 파일 0개`)
  return !failed
}

// ── 본문 ────────────────────────────────────────────────────────────────────
async function main() {
  if (!checkRejectedEventArt()) {
    process.exitCode = 1
    return
  }
  if (args.has('--event-art-only')) return

  const t0 = Date.now()
  const man = JSON.parse(readFileSync(P(MANIFEST), 'utf8'))
  const { heroes, art } = await loadHeroes()
  const l4 = checkL4(man)
  const l1 = checkL1(heroes, art, man)
  const rows = measureAll(genStrips(man, art))
  const l2 = checkL2(rows, l1.users, l1.looks)
  const l3 = checkL3(rows, l1.users)
  const l5 = await checkL5()
  const l6 = checkL6(man)
  const inspected = rows.filter(r => !r.mount && !GENERIC.has(r.key.slice(4)))
  const motion = inspected.map(r => ({ key: r.key, issues: motionFindings(r.s, r.idn.distance) }))
  const l7 = { pass: motion.filter(r => !r.issues.length).length, fails: motion.flatMap(r => r.issues.flatMap(({ code, phase, frames }) => frames.map(frame => ({
    id: r.key + ':' + code + ':' + phase + ':' + frame,
    msg: r.key + ' ' + phase + ' 칸 ' + frame + ' · ' + ({ palette:'대기 칸과 색 차이', edge:'그림이 칸 경계에 닿음', repeat:'같은 자세 반복', texture:'대기 칸과 명암 경계의 밀도 차이' })[code],
  })))) }
  const cellStyle = inspected.map(r => ({ key: r.key, issues: cellStyleFindings(stripCellMetrics(r.s)) }))
  const l8 = { pass: cellStyle.filter(r => !r.issues.length).length, fails: cellStyle.flatMap(r => [...new Set(r.issues.map(i => i.cell))].map(cell => ({
    id: r.key + ':cell:' + cell,
    msg: r.key + ' 칸 ' + cell + ' · 서기 칸 0 과 ' + r.issues.filter(i => i.cell === cell).map(i => ({ outline:'윤곽', contrast:'명암', texture:'질감', dark:'어둠', sat:'채도', height:'키', head:'머리 폭' })[i.what] + ' ' + i.d).join(' · ') + ' 차이',
  }))) }
  const torso = inspected.map(r => ({ key: r.key, findings: torsoBreaks(r.s) }))
  const l13 = { pass: torso.filter(r => !r.findings.length).length, fails: torso.flatMap(r => r.findings.map(f => ({
    id: r.key + ':waist:' + f.cell,
    msg: r.key + ' 칸 ' + f.cell + ' 허리 ' + (f.axis ?? 'y') + '=' + f.y + (f.issue === 'gap' ? ' 상하체 사이가 비었다' : ' 상체와 골반 중심이 옆으로 어긋났다')
  }))) }
  const res = { L1: l1, L2: l2, L3: l3, L4: l4, L5: l5, L6: l6, L7: l7, L8: l8, L9: checkSoriLanding(), L10: checkPaintedCharacter('check-malgalgi-costume'), L11: checkPaintedCharacter('check-soseono-spear'), L12: checkPaintedCharacter('check-soseono-costume'), L13: l13, L14: checkPaintedCharacter('check-soseono-walk'), L15: checkPaintedCharacter('check-sori-style'), L16: checkPaintedCharacter('check-jumong-scale'), L17: checkPaintedCharacter('check-jumong-walk'), L18: checkPaintedCharacter('check-haesol-waist'), L19: checkPaintedCharacter('check-ara-matte'), L20: checkNewGalleryCast(), L21: checkGalleryFalls(), L22: checkWalks() }
  if (args.has('--queue')) {
    mkdirSync(OUT, { recursive: true })
    const l6ByKey = new Map(l6.fails.map(f => [f.id.replace(/^unseen:/, '').split('@')[0], f.msg]))
    const l2ByKey = new Map(l2.fails.map(f => [f.id, f.msg]))
    const l3ByKey = new Map(l3.fails.map(f => [f.id, f.msg]))
    const jobs = motion.flatMap(r => {
      const findings = [l2ByKey.get(r.key), l3ByKey.get(r.key), l6ByKey.get(r.key)].filter(Boolean)
      return findings.length || r.issues.length ? [{ key:r.key, reference: fileOf(r.key), standingFrames:[0,1,2,3], findings, motion:r.issues }] : []
    })
    writeFileSync(OUT + '/regenerate.json', JSON.stringify(jobs, null, 2) + '\n')
    console.log('재검토 후보 ' + jobs.length + '개 · ' + OUT + '/regenerate.json')
  }
  if (args.has('--calib')) console.log(`재기 ${((Date.now() - t0) / 1000).toFixed(1)}초`)

  if (args.has('--calib')) {
    const show = (k) => { const r = rows.find((q) => q.key === k); return r ? `${k} 등신 ${r2(r.head?.heads ?? 0)} · 서기↔공격 ${r2(r.idn.dist)} (칸별 ${r.idn.per.map(r2).join(' ')}) · 서기↔걷기 ${r2(r.idn.walk)}` : `${k} 없음` }
    console.log('— 기준 (여) —'); for (const k of ['gen-soseono', 'gen-gamsil', 'gen-jinha']) console.log(show(k))
    console.log('— 기준 (남) —'); for (const k of ['gen-base-g-40-anya-adan', 'gen-base-g-38-chopal-palmae', 'gen-base-g-20-samul-sea-lord']) console.log(show(k))
    console.log('— 알려진 나쁨 —'); for (const k of ['gen-base-g-15-shaman-man', 'gen-bdanbi', 'gen-aw1-bdanbi']) console.log(show(k))
    const pct = (a, p) => r2(a[Math.min(a.length - 1, Math.floor(a.length * p))])
    for (const sex of ['g', 'w']) {
      const sel = rows.filter((r) => !r.mount && r.head && r.sex === sex).sort((a, b) => a.head.heads - b.head.heads)
      const hv = sel.map((r) => r.head.heads)
      console.log(`등신 분포 ${sex === 'g' ? '남' : '여'} n=${hv.length}: 최소 ${r2(hv[0])} · 10% ${pct(hv, 0.1)} · 25% ${pct(hv, 0.25)} · 중앙 ${pct(hv, 0.5)} · 75% ${pct(hv, 0.75)} · 최대 ${r2(hv[hv.length - 1])}`)
      console.log('  낮은 25:', sel.slice(0, 25).map((r) => `${r.key.slice(4)} ${r2(r.head.heads)}`).join(' | '))
    }
    const byD = rows.slice().sort((a, b) => b.idn.dist - a.idn.dist)
    const dv = byD.map((r) => r.idn.dist).reverse()
    console.log(`서기↔공격 거리 분포 n=${dv.length}: 중앙 ${pct(dv, 0.5)} · 75% ${pct(dv, 0.75)} · 90% ${pct(dv, 0.9)} · 95% ${pct(dv, 0.95)} · 최대 ${r2(dv[dv.length - 1])}`)
    console.log('  높은 25 (공격/걷기):', byD.slice(0, 25).map((r) => `${r.key.slice(4)} ${r2(r.idn.dist)}/${r2(r.idn.walk)}`).join(' | '))
    console.log(`  bdanbi 순위 ${byD.findIndex((r) => r.key === 'gen-bdanbi') + 1}/${rows.length} · aw1-bdanbi ${byD.findIndex((r) => r.key === 'gen-aw1-bdanbi') + 1}`)
  }

  const base = existsSync(P(BASELINE)) ? JSON.parse(readFileSync(P(BASELINE), 'utf8')) : null
  if (args.has('--init-baseline')) {
    if (base) { console.log(`기준선이 이미 있다 (${BASELINE}) — 기준선은 줄기만 한다. --shrink 를 써라.`); process.exitCode = 1; return }
    const out = { note: '지금 남아 있는 실패. 줄기만 한다 — 고치면 --shrink 로 빼고, 새 실패를 여기에 더하지 마라(원인을 고쳐라).' }
    for (const k of Object.keys(res)) out[k] = res[k].fails.map((f) => f.id).sort()
    writeFileSync(P(BASELINE), JSON.stringify(out, null, 1) + '\n')
    console.log(`기준선을 적었다: ${Object.keys(res).map((k) => `${k} ${out[k].length}`).join(' · ')}`)
  }
  // 새 검사를 처음 들일 때만: 기준선에 그 검사 칸이 아직 없으면 지금의 실패를 한 번 적는다 (있는 검사 칸에는 더하지 못한다)
  if (args.has('--init-new-checks') && base) {
    const added = Object.keys(res).filter((k) => base[k] === undefined)
    for (const k of added) base[k] = res[k].fails.map((f) => f.id).sort()
    if (added.length) { writeFileSync(P(BASELINE), JSON.stringify(base, null, 1) + '\n'); console.log(`새 검사의 기준선을 적었다: ${added.map((k) => `${k} ${base[k].length}`).join(' · ')}`) }
    else console.log('새 검사가 없다 — 있는 검사 칸에는 더하지 않는다')
  }
  const known = base ?? (existsSync(P(BASELINE)) ? JSON.parse(readFileSync(P(BASELINE), 'utf8')) : {})

  console.log('\n검사 | 이름 | 통과 | 실패 | 기준선 | 새 실패 | 고쳐짐 | 막는 것')
  let anyNew = false
  const fixed = {}
  for (const [k, r] of Object.entries(res)) {
    const b = new Set(known[k] ?? [])
    const cur = new Set(r.fails.map((f) => f.id))
    const fresh = r.fails.filter((f) => !b.has(f.id))
    fixed[k] = [...b].filter((id) => !cur.has(id))
    if (fresh.length) anyNew = true
    console.log(`${k} | ${CHECKS[k].name} | ${r.pass} | ${r.fails.length} | ${b.size} | ${fresh.length} | ${fixed[k].length} | ${CHECKS[k].blocks}`)
  }
  for (const [k, r] of Object.entries(res)) {
    if (!r.fails.length) continue
    const b = new Set(known[k] ?? [])
    const fresh = r.fails.filter((f) => !b.has(f.id))
    if (fresh.length) { console.log(`\n✗ ${k} 새 실패 ${fresh.length}`); for (const f of fresh) console.log(`  ${f.msg}`) }
    const old = r.fails.filter((f) => b.has(f.id))
    if (old.length) {
      const lim = args.has('--all') ? old.length : 15
      console.log(`\n· ${k} 기준선 안의 실패 ${old.length}${old.length > lim ? ` (앞 ${lim} · 전부는 --all)` : ''}`)
      for (const f of old.slice(0, lim)) console.log(`  ${f.msg}`)
    }
  }
  const nFixed = Object.values(fixed).reduce((t, a) => t + a.length, 0)
  if (nFixed && args.has('--shrink') && base) {
    for (const k of Object.keys(fixed)) base[k] = (base[k] ?? []).filter((id) => !fixed[k].includes(id))
    writeFileSync(P(BASELINE), JSON.stringify(base, null, 1) + '\n')
    console.log(`\n기준선에서 고쳐진 ${nFixed}개를 뺐다.`)
  } else if (nFixed) console.log(`\n고쳐진 ${nFixed}개가 기준선에 남아 있다 → --shrink 로 빼라 (기준선은 줄기만 한다).`)

  if (args.has('--sheet')) {
    const refKeys = ['gen-soseono', 'gen-gamsil', 'gen-jinha', 'gen-base-g-40-anya-adan', 'gen-base-g-38-chopal-palmae', 'gen-base-g-20-samul-sea-lord']
    const refs = refKeys.map((k) => rows.find((r) => r.key === k)).filter(Boolean)
    const pick = (fails) => fails.map((f) => rows.find((r) => r.key === f.id)).filter(Boolean)
    const p2 = writeSheet('L2', pick(l2.fails), l1.users, refs)
    // L3 은 문턱을 넘은 것 + 거리 큰 15 + 사람이 잡았는데 숫자가 못 잡은 것 — 숫자가 놓친 것을 사람이 이어 본다
    const top = rows.slice().sort((a, b) => b.idn.dist - a.idn.dist).slice(0, 15)
    const l3Items = [...new Set([...pick(l3.fails), ...top, ...L3_HUMAN.map((k) => rows.find((r) => r.key === k)).filter(Boolean)])]
    const p3 = writeSheet('L3', l3Items, l1.users, refs.slice(0, 3))
    console.log(`\n증거판: ${[p2, p3].filter(Boolean).map((p) => `${p} · ${p.replace('.png', '.html')}`).join(' · ')}`)
  }
  if (anyNew) { console.log('\n새 실패가 있다 → 위 메시지대로 원인(그림·표)을 고쳐라. 기준선에 더하거나 문턱을 낮춰 가리지 마라.'); process.exitCode = 1 }
}

export { loadStrip, headsOf, histOf, identityOf, fileOf, med }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
