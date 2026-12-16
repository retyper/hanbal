/** Prepare or apply a reviewed batch of repaired battle sprites. */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { inspectSpriteFiles } from './asset-lint.mjs'
import { spriteStrip } from './png.mjs'
import { regenerateMissing, validSourceGrid } from './asset-regeneration.mjs'
import { HERO_HD_SHEETS } from '../src/raid/hero-hd.ts'
import { duelCast } from '../src/duel/cast-roster.ts'
const NO_HD = new Set(duelCast.map(({sprite})=>sprite))
import { isAdultWoman, loadCache, REVIEW_SCHEMA, rowOf } from './asset-vision.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const sprites = join(root, 'public/realm/anim-px')
const cachePath = join(root, 'tools/asset-vision-cache.json')
const hdRuntimePath = join(root, 'src/raid/hero-hd.ts')
const hdRegistryPath = join(root, 'tools/sprite-kit/hero-hd2.json')
const defaultQueue = 'D:/에셋창고/tmp/asset-lint/regenerate.json'
const validKey = /^gen-[a-z0-9][a-z0-9-]*$/
const readJson = file => JSON.parse(readFileSync(file, 'utf8'))
const hash = bytes => createHash('sha1').update(bytes).digest('hex')
const hash256 = bytes => createHash('sha256').update(bytes).digest('hex')
const sorted = value => Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b, 'en')))

export function reviewBlock(review, candidate, expectedOriginal, production, requireDownedPose = false) {
  if (expectedOriginal !== production) return 'Production sprite changed since this repair was queued'
  if (!review || review.schema !== REVIEW_SCHEMA || review.same !== true || !Array.isArray(review.problems) || review.problems.length > 0 || !review.model) {
    return 'Full visual review has not passed'
  }
  if (review.sha1 !== candidate) return 'Visual review belongs to a different candidate'
  if (requireDownedPose && review.fallRule !== true) return 'Adult-woman downed pose (cell 19) has not been reviewed'
  return null
}

function writeAtomically(file, bytes) {
  const temp = file + '.pending-' + process.pid
  try {
    writeFileSync(temp, bytes, {flag:'wx'})
    renameSync(temp, file)
  } finally {
    rmSync(temp, {force:true})
  }
}

export function validHdMetadata(meta, bytes, layout) {
  const scale = meta?.scale
  const scales = typeof scale === 'number'
    ? (Array.isArray(meta.sources) && meta.sources.length === 1 ? [scale] : [])
    : Object.values(scale ?? {})
  return meta?.sha256 === hash256(bytes) && meta.bytes === bytes.length
    && meta.cell?.[0] === layout.cell[0] && meta.cell?.[1] === layout.cell[1] && meta.cols === layout.cols
    && Number.isInteger(meta.feet) && meta.feet >= 300 && meta.feet <= 320
    && scales.length > 0 && scales.every(scale=>Number.isFinite(scale) && scale>0 && scale<=1.3)
    && Object.keys(meta.sources ?? {}).length > 0
}

export function enableReviewedHd(source, keys) {
  const declaration = 'export const HERO_HD: Readonly<Record<string, string>> = {'
  const start = source.indexOf(declaration)
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const end = source.indexOf(newline+'}',start)
  if (start < 0 || end < 0) throw new Error('Missing runtime HD mapping')
  const table = source.slice(start,end)
  const entries = [...new Set(keys)].filter(key=>!table.includes(`'anim-px/${key}.png':`))
    .map(key=>`  'anim-px/${key}.png': 'anim-px/${key}_hd.png',`)
  return entries.length ? source.slice(0,end)+newline+entries.join(newline)+source.slice(end) : source
}

/** HD 짜임 표(HERO_HD_SHEETS)에 없는 줄을 더한다 — 12-15 에 옛 HD 등록을 뺀 장수(압독 왕비·이서 신애·미리 달래)는 새 HD 가 처음 들어올 때 짜임도 같이 적어야 런타임이 칸을 자른다 */
export function enableReviewedHdSheets(source, sheets) {
  const declaration = 'export const HERO_HD_SHEETS: Readonly<Record<string, { cell: readonly [number, number]; cols: number }>> = {'
  const start = source.indexOf(declaration)
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const end = source.indexOf(newline+'}',start)
  if (start < 0 || end < 0) throw new Error('Missing runtime HD sheet layouts')
  const table = source.slice(start,end), seen = new Set()
  const entries = sheets.filter(({key})=>!table.includes(`'anim-px/${key}_hd.png':`) && !seen.has(key) && seen.add(key))
    .map(({key,cell,cols})=>`  'anim-px/${key}_hd.png': { cell: [${cell[0]}, ${cell[1]}], cols: ${cols} },`)
  return entries.length ? source.slice(0,end)+newline+entries.join(newline)+source.slice(end) : source
}

/**
 * 형 승인 (형 12-07 「누리물가쇠보 통과라고??? … 지랄났네」) — 이미 게임에 있는 띠(승인된 띠)를 갈아 끼우려면
 * tools/asset-owner-approvals.json 에 그 후보의 sha1 이 적혀 있어야 한다. 형이 비교판을 보고 「넣어」라고 한 것만 Claude 가 적는다.
 * 기계 검사(L2·L3·L7·L8)와 눈 검수가 통과해도 이것 없이는 설치하지 않는다. 처음 들어오는 띠(게임에 없던 것)는 묻지 않는다.
 */
/** 서기 칸 0 의 발바닥 줄 (알파 110 넘는 가장 아래 화소) */
/** 서기 칸 0 의 그림 폭·면적 (불투명 화소) */
export function standFootprint(file, cell) {
  const img = spriteStrip(file, cell, 20, 20)
  let lo = cell[0], hi = -1, area = 0
  for (let y = 0; y < cell[1]; y++) for (let x = 0; x < cell[0]; x++) if (img.px[(y * img.w + x) * 4 + 3] > 110) { area++; if (x < lo) lo = x; if (x > hi) hi = x }
  return { width: hi - lo + 1, area }
}
/** 지금 띠와 구도가 크게 다른가 (12-07 말 탄 쇠보를 보병으로 그린 후보가 눈 검수를 통과했다 — 눈 검수는 띠 안의 칸끼리만 본다) */
export function layoutChanged(live, cand) {
  const w = cand.width / Math.max(1, live.width), a = cand.area / Math.max(1, live.area)
  // 12-07 잰 값: 말 탄 쇠보 → 보병 = 폭 ×0.67 · 면적 ×0.73 / 같은 구도로 다시 그린 누리 ×1.05·1.06 · 물가 ×0.93·1.00
  return w < 0.8 || w > 1.3 || a < 0.8 || a > 1.35 ? { w: Math.round(w * 100) / 100, a: Math.round(a * 100) / 100 } : null
}

function soleOf(file, cell) {
  const img = spriteStrip(file, cell, 20, 20)
  let sole = -1
  for (let y = 0; y < cell[1]; y++) for (let x = 0; x < cell[0]; x++) if (img.px[(y * img.w + x) * 4 + 3] > 110) sole = y
  return sole
}

export const OWNER_APPROVALS = 'tools/asset-owner-approvals.json'
export function ownerApproved(approvals, key, sha1) { return approvals?.[key] === sha1 }

function applyBatch(eligible, visual) {
  // Reinspect the production fingerprint after acquiring the writer lock.
  const lock = join(root, 'tools/.asset-repair.lock')
  writeFileSync(lock, String(process.pid), {flag:'wx'})
  try {
    const assets = eligible.flatMap(item => item.hd ? [item,item.hd] : [item])
    const writes = assets.map(item => {
      const before = readFileSync(item.live)
      if (hash(before) !== item.source) throw new Error(item.key + ': production file changed')
      const after = readFileSync(item.file)
      if (hash(after) !== item.sha1) throw new Error(item.key + ': candidate file changed')
      return { file:item.live, before, after }
    }).filter(({before,after})=>!before.equals(after))
    const cache = loadCache(cachePath)
    for (const item of eligible) {
      cache[item.key] = visual[item.key]
      if (item.hd) cache[item.hd.key] = visual[item.hd.key]
    }
    writes.push({file:cachePath, before:readFileSync(cachePath), after:JSON.stringify(sorted(cache),null,1)+'\n'})
    const registered = eligible.filter(item => item.hd?.metadata)
    if (registered.length) {
      const registryBytes = readFileSync(hdRegistryPath)
      const registry = JSON.parse(registryBytes)
      for (const {key,hd} of registered) if (!NO_HD.has(key.slice(4))) registry[key.slice(4)] = hd.metadata
      writes.push({file:hdRegistryPath,before:registryBytes,after:JSON.stringify(registry,null,1)+'\n'})
      const runtimeBytes = readFileSync(hdRuntimePath)
      const runtime = runtimeBytes.toString('utf8')
      // 겨루기 명단(새로 그린 장수)은 2배 띠를 켜지 않는다 — 12-14 허·알영처럼 HD 에 몸이 한 배로 들어가 절반 크기로 보였다 (tests/raid-hd.test.ts)
      const runtimeHd = registered.filter(({key})=>!NO_HD.has(key.slice(4)))
      const enabled = enableReviewedHdSheets(enableReviewedHd(runtime,runtimeHd.map(({key})=>key)),
        runtimeHd.map(({key,hd})=>({key,cell:hd.layout.cell,cols:hd.layout.cols})))
      if (enabled !== runtime) writes.push({file:hdRuntimePath,before:runtimeBytes,after:enabled})
    }
    const completed = []
    try {
      for (const write of writes) {
        writeAtomically(write.file, write.after)
        completed.push(write)
      }
    } catch (error) {
      for (const write of completed.reverse()) writeAtomically(write.file, write.before)
      throw error
    }
  } finally {
    rmSync(lock, {force:true})
  }
}

function runStage(command, args, safeFailure = false) {
  const stage = spawnSync(command,args,{cwd:root,stdio:'inherit',windowsHide:true})
  if (stage.error) throw stage.error
  if (stage.status !== 0 && !safeFailure) throw new Error('Repair stage failed: ' + command)
}

const spritePath = (dir,key) => join(dir,key+'.png')
const spriteHash = path => existsSync(path) ? hash(readFileSync(path)) : null

function prepareBoards(inbox, manifest, candidates) {
  const boards = join(inbox,'boards')
  mkdirSync(boards,{recursive:true})
  for (const {key, live, file, sha1, status, hd} of candidates) {
    writeFileSync(join(boards,key+'-installed.png'),rowOf(live,manifest[key]))
    if (sha1 && status !== 'technical-review-failed') {
      writeFileSync(join(boards,key+'-candidate.png'),rowOf(file,manifest[key]))
    }
    if (hd?.sha1 && status !== 'technical-review-failed') {
      writeFileSync(join(boards,hd.key+'-candidate.png'),rowOf(hd.file,hd.layout))
    }
  }
}

async function main() {
  const args = process.argv.slice(2)
  const [directory, queue = defaultQueue] = args.filter(arg => !arg.startsWith('--'))
  if (!directory) throw new Error('Usage: npm run assets:repair -- <inbox> [queue.json] [--masters=path] [--regenerate] [--retry-generation] [--generate=project] [--prepare] [--review=claude] [--apply]')
  const argValue = name => args.find(arg => arg.startsWith(name+'='))?.slice(name.length+1)
  const archive = argValue('--masters')
  const generator = argValue('--generate')
  if (generator && generator !== 'project') throw new Error('Unknown image generation provider')
  const provider = argValue('--review')
  if (provider && provider !== 'claude') throw new Error('Unknown visual review provider')
  const inbox = resolve(directory)
  mkdirSync(inbox, {recursive:true})
  const planFile = join(inbox,'plan.json')
  const manifest = readJson(join(sprites,'manifest.json'))
  if (!existsSync(planFile)) {
    const plan = readJson(queue).map(job => {
      if (!validKey.test(job.key) || !manifest[job.key]) throw new Error('Unknown sprite key: ' + job.key)
      const live = join(sprites, job.key + '.png')
      return {key:job.key, source:hash(readFileSync(live)), sourceHD:spriteHash(spritePath(sprites,job.key+'_hd')), motion:job.motion, findings:job.findings, frames:job.frames, sourceGrid:job.sourceGrid}
    })
    writeFileSync(planFile, JSON.stringify(plan,null,2)+'\n', {flag:'wx'})
  }
  const plan = readJson(planFile)
  if (new Set(plan.map(job => job.key)).size !== plan.length) throw new Error('Duplicate sprite in repair plan')
  for (const {key,frames,sourceGrid} of plan) {
    if (!validKey.test(key) || !manifest[key]) throw new Error('Unknown sprite key: ' + key)
    if (frames && (!Array.isArray(frames) || !frames.length || new Set(frames).size!==frames.length || frames.some(n=>!Number.isInteger(n)||n<0||n>=20))) {
      throw new Error('Invalid frame selection: '+key)
    }
    if (sourceGrid !== undefined && !validSourceGrid(sourceGrid,frames)) throw new Error('Invalid source grid: '+key)
  }
  if (archive) {
    const python = process.env.SPRITE_PYTHON || (process.platform === 'win32' ? 'py' : 'python3')
    const version = !process.env.SPRITE_PYTHON && process.platform === 'win32' ? ['-3'] : []
    runStage(python,[...version,'-B',join(root,'tools/sprite-kit/repair-queue.py'),inbox,resolve(archive)])
  }
  const generation = args.includes('--regenerate') || generator
    ? regenerateMissing(plan,{root,inbox,sprites,manifest,provider:generator,retry:args.includes('--retry-generation'),runStage}) : new Map()
  const visualPath = join(inbox,'asset-vision-cache.json')
  const hdRegistry = readJson(hdRegistryPath)
  const candidates = plan.map(job => {
    const live = join(sprites, job.key + '.png')
    const file = join(inbox, job.key + '.png')
    const production = hash(readFileSync(live))
    const sha1 = existsSync(file) ? hash(readFileSync(file)) : null
    if (!sha1) return {...job, live, file, sha1, status:generation.get(job.key)?.status ?? 'awaiting-candidate'}
    const hdKey = job.key + '_hd'
    const hdLive = spritePath(sprites,hdKey)
    const hdProduction = spriteHash(hdLive)
    const hdFile = spritePath(inbox,hdKey)
    const hdCandidate = spriteHash(hdFile)
    if (production === sha1 && (!hdCandidate || hdCandidate === hdProduction)) {
      return {...job, live, file, sha1, status:'unchanged'}
    }
    const candidate = {...job, live, file, sha1, status:'check'}
    if (job.source !== production || (job.sourceHD && job.sourceHD !== hdProduction)) {
      candidate.status = 'Production sprite changed since this repair was queued'
      return candidate
    }
    if (hdProduction && (!job.sourceHD || !hdCandidate || hdProduction === hdCandidate)) {
      candidate.status = 'needs-hd-atlas'
      return candidate
    }
    if (hdProduction) {
      const metadataFile = join(inbox,job.key+'-native-hd.json')
      // 등록된 짜임이 없으면(12-15 에 옛 HD 등록을 뺀 장수) 새 그림과 같이 온 native-hd.json 의 칸·열을 쓴다 — 넣을 때 짜임 표에도 적힌다
      const native = existsSync(metadataFile) ? readJson(metadataFile) : undefined
      const layout = HERO_HD_SHEETS['anim-px/'+hdKey+'.png'] ?? (native?.cell && native?.cols ? { cell:native.cell, cols:native.cols } : undefined)
      if (!layout) return {...candidate,status:'unknown-hd-layout'}
      const metadata = existsSync(metadataFile) ? readJson(metadataFile) : hdRegistry[job.key.slice(4)]
      if (!validHdMetadata(metadata,readFileSync(hdFile),layout)) return {...candidate,status:'needs-hd-provenance'}
      candidate.hd = { key:hdKey, live:hdLive, file:hdFile, sha1:hdCandidate, source:hdProduction, layout, metadata }
    }
    return candidate
  })
  const inspect = new Map((await inspectSpriteFiles(candidates.filter(item => item.status === 'check'))).map(item => [item.key,item]))
  // anim-check (발 줄 ±1 · 걷기 흔들림 · 서기↔걷기 키 · 위·옆 잘림) — 따로 돌리는 도구였는데 아무도 안 돌렸다 (12-07 전수조사)
  //   칸 크기는 manifest 대로 · 발 줄은 서기 칸 0 의 실제 발바닥 (manifest feet 는 승인 띠도 1~2px 어긋나 있다) · 승인 기준 띠 감실·진하는 합격
  const ownerApprovals = existsSync(join(root, OWNER_APPROVALS)) ? JSON.parse(readFileSync(join(root, OWNER_APPROVALS), 'utf8')) : {}
  for (const [key, test] of inspect) {
    const item = candidates.find(c => c.key === key)
    const cell = manifest[key]?.cell
    if (!item || !item.file || !cell || cell[1] !== 160) continue
    const sole = soleOf(item.file, cell)
    if (item.live && existsSync(item.live)) {
      const moved = layoutChanged(standFootprint(item.live, cell), standFootprint(item.file, cell))
      // 형이 비교판을 보고 그 후보 sha1 을 승인했으면 구도 변화는 형이 본 것이다 (12-07 물가: 물 갈고리 → 덩이쇠 · 폭 ×0.68)
      if (moved && !ownerApproved(ownerApprovals, key, item.sha1)) test.issues.push(`layout: 서기 칸 0 의 구도가 지금 띠와 다르다 (폭 ×${moved.w} · 면적 ×${moved.a}) — 말 탄 장수·무기·자세가 바뀌었나`)
    }
    const launcher = process.platform === 'win32' && !process.env.SPRITE_PYTHON
    const python = process.env.SPRITE_PYTHON || (launcher ? 'py' : 'python3')
    const pythonArgs = [...(launcher ? ['-3'] : []), '-B', '-X', 'utf8']
    if (key === 'gen-aw1-soseono' && item.hd) {
      const gait = spawnSync(python, [...pythonArgs, join(root, 'tools/sprite-kit/check-soseono-walk.py'),
        '--sheets', item.file, item.hd.file], {encoding:'utf8',windowsHide:true})
      if (gait.status !== 0) test.issues.push('walk: ' + (gait.error?.message || gait.stdout || gait.stderr || '검사 실패').trim())
    }
    const run = spawnSync(python, [...pythonArgs, '-I', join(root, 'tools/sprite-kit/anim-check.py'), item.file, 'cw=' + cell[0], 'ch=' + cell[1], 'root=' + (cell[0] >> 1), 'foot=' + sole], { encoding: 'utf8' })
    if (run.error) { test.issues.push('anim-check: python 을 못 돌렸다 (' + run.error.message + ')'); continue }
    if (run.status !== 0) {
      const details = (run.stdout + run.stderr).split('\n').filter(l => /불합격|FAIL|잘림/.test(l)).slice(0,6)
      for (const line of details.length ? details : ['검사가 종료 코드 ' + run.status + '로 실패했다']) test.issues.push('anim-check: ' + line.trim())
    }
  }
  for (const item of candidates) {
    if (inspect.get(item.key)?.issues.length) item.status = 'technical-review-failed'
  }
  const pendingReview = candidates.filter(item => item.status === 'check')
  const hdAssets = pendingReview.filter(item => item.hd)
  const hdInspect = await inspectSpriteFiles(hdAssets.map(({key,hd}) => ({key,file:hd.file,...hd.layout})))
  for (const [index, {issues}] of hdInspect.entries()) {
    const item = hdAssets[index]
    if (issues.length) {
      item.status = 'technical-review-failed'
      inspect.get(item.key).issues.push(...issues.map(issue => 'HD: ' + issue))
    }
  }
  if (args.includes('--prepare')) prepareBoards(inbox,manifest,candidates)
  const needsVision = pendingReview.filter(item => item.status === 'check')
  if (provider === 'claude' && needsVision.length) {
    runStage(process.execPath,[
      '--experimental-strip-types',join(root,'tools/asset-vision.mjs'),
      ...needsVision.flatMap(item => item.hd ? [item.key,item.hd.key] : [item.key]),'--candidate-dir='+inbox,'--par=2',
    ],true)
  }
  const visual = loadCache(visualPath)
  const approvalsPath = join(root, OWNER_APPROVALS)
  const approvals = existsSync(approvalsPath) ? JSON.parse(readFileSync(approvalsPath, 'utf8')) : {}
  const eligible = []
  const report = candidates.map(({key, source, sha1, status, live, file, hd}) => {
    const test = inspect.get(key)
    if (!test) return {key, source, sha1, status, reason:generation.get(key)?.reason}
    if (status === 'technical-review-failed') return {key, source, sha1, status, ...test}
    const requireDownedPose = isAdultWoman(key)
    const reason = reviewBlock(visual[key],sha1,source,source,requireDownedPose)
    if (reason) return {key, source, sha1, status:reason, ...test}
    if (hd && reviewBlock(visual[hd.key],hd.sha1,hd.source,hd.source,requireDownedPose)) {
      return {key, source, sha1, status:'HD visual review has not passed', ...test}
    }
    // 게임에 이미 있는 띠를 바꾸는 것이면 형 승인 (비교판: report 의 key · 후보 sha1 을 형에게 보인다)
    if (existsSync(live) && (!ownerApproved(approvals, key, sha1) || (hd && !ownerApproved(approvals, hd.key, hd.sha1)))) {
      return {key, source, sha1, status:'needs-owner-approval', hdSha1: hd?.sha1, ...test}
    }
    eligible.push({key, source, sha1, live, file, hd})
    return {key, source, sha1, status:args.includes('--apply')?'applied':'verified', ...test}
  })
  if (args.includes('--apply') && eligible.length) applyBatch(eligible, visual)
  writeAtomically(join(inbox,'report.json'),JSON.stringify(report,null,2)+'\n')
  const counts = report.reduce((acc,{status}) => ({...acc,[status]:(acc[status]??0)+1}),{})
  console.log(JSON.stringify({total:report.length, ...counts, report:join(inbox,'report.json')}))
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main()
