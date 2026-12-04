import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { loadCache, REVIEW_SCHEMA, rowOf, sha1Of } from './asset-vision.mjs'
import { HERO_HD_SHEETS } from '../src/raid/hero-hd.ts'

const BRIEF = `Redraw this twenty-cell game atlas in the exact same art style, character design and pose order. 5 columns by 4 rows, row-major. 0–3 standing, 4–11 alternating left-right walking, 12–17 attack with distinct anticipation, impact and return, 18 flinch, 19 lying down. Keep the face, age, hair, outfit, weapon, palette and pixel density constant. Use the original walking rhythm and weapon action as references. If the original proportions are too short, use a compact adult game sprite around 4.2 heads with no cartoon head growth. Complete the figures and weapons with comfortable transparent margins. No labels, grid lines, effects, shadows or backgrounds. Use transparent alpha throughout the empty space, or pure #ff00ff as the background. The fixes below refer to zero-based cell numbers.`

const readBatch = file => existsSync(file)
  ? new Map(JSON.parse(readFileSync(file,'utf8')).map(item=>[item.key,item]))
  : new Map()

export function packedRejection(candidate, report, reviews) {
  if (report?.sha1 !== candidate.sha1) return null
  if (report.status === 'technical-review-failed') return report.issues?.join('; ') || 'Technical review failed'
  for (const [review, expected] of [[reviews.base,candidate.sha1],[reviews.hd,candidate.hdSha1]]) {
    if (!expected || review?.sha1 !== expected || review.schema !== REVIEW_SCHEMA || !review.model) continue
    if (review.same === false || review.problems?.length) {
      return [review.notes,JSON.stringify(review.problems ?? [])].filter(Boolean).join(' ')
    }
  }
  return null
}

function archiveRejected(inbox, last, files) {
  const history = join(inbox,'generated','rejected',last.key+'-'+last.attempt)
  mkdirSync(history,{recursive:true})
  for (const [name,path,fingerprint] of files) {
    if (!existsSync(path) || sha1Of(path) !== fingerprint) throw new Error('Generated candidate changed: '+name)
    const target = join(history,name+'.png')
    if (!existsSync(target)) writeFileSync(target,readFileSync(path),{flag:'wx'})
    if (sha1Of(target) !== fingerprint) throw new Error('Rejected candidate archive changed: '+name)
  }
  for (const [,path] of files) rmSync(path)
}

export function validSourceGrid(grid, frames) {
  return Array.isArray(grid) && grid.length === 2 && grid.every(value=>Number.isInteger(value) && value>0 && value<=20)
    && grid[0]*grid[1] === frames?.length
}

function regenerationJobs(plan, options, old) {
  const {inbox, sprites, manifest, retry} = options
  const folder = join(inbox,'generated')
  const jobs = []
  const report = retry ? readBatch(join(inbox,'report.json')) : new Map()
  const visual = retry ? loadCache(join(inbox,'asset-vision-cache.json')) : {}
  for (const {key,source,sourceHD,findings,motion,frames,sourceGrid} of plan) {
    const entry = manifest[key]
    const sourceFile = join(sprites,key+'.png')
    const output = join(inbox,key+'.png')
    const hdKey = key+'_hd'
    const hdFile = join(sprites,hdKey+'.png')
    const hd = sourceHD ? HERO_HD_SHEETS['anim-px/'+hdKey+'.png'] : undefined
    if (entry?.cells !== 20 || entry.kind !== 'general' || source !== sha1Of(sourceFile)) continue
    if ((existsSync(hdFile) ? sha1Of(hdFile) : null) !== (sourceHD ?? null)) continue
    const last = old.get(key)
    const hdOutput = join(inbox,hdKey+'.png')
    let attempt = last?.attempt ?? 0
    let feedback = last?.reason ?? last?.feedback
    let retryPacked = false
    if (retry && attempt < 2 && last?.status === 'generated-and-packed' && last.sha1 &&
        existsSync(output) && sha1Of(output) === last.sha1 &&
        (!sourceHD || (last.hdSha1 && existsSync(hdOutput) && sha1Of(hdOutput) === last.hdSha1))) {
      const rejection = packedRejection(last,report.get(key),{base:visual[key],hd:visual[hdKey]})
      if (rejection) {
        const files = [[key,output,last.sha1]]
        if (sourceHD) files.unshift([hdKey,hdOutput,last.hdSha1])
        archiveRejected(inbox,last,files)
        feedback = rejection
        retryPacked = true
      }
    }
    // Manually staged or merely unreviewed candidates stay in place.
    if (existsSync(output) || (sourceHD && (!hd || existsSync(hdOutput)))) continue
    if (retry && (retryPacked || last?.status === 'invalid-generated-grid') && attempt < 2) attempt++
    const reference = join(folder,key+'-reference.png')
    const out = join(folder,key+(attempt?'-retry'+attempt:'')+'.png')
    const layout = sourceGrid
      ? 'Draw only '+frames.length+' poses in an exact '+sourceGrid[0]+' by '+sourceGrid[1]+' transparent grid. Read left to right and top to bottom; the cells correspond to these installed poses in this order: '+frames.join(', ')+'. Use the reference for the design, pose and scale of those cells. Do not add other poses or any solid backdrop.'
      : BRIEF
    const prompt = [layout, ...(findings ?? []), JSON.stringify(motion ?? []), frames ? 'Priority frames to repair: '+frames.join(', ') : '',
      feedback ? 'Prior technical rejection: '+feedback : ''].join('\n')
    mkdirSync(folder,{recursive:true})
    writeFileSync(reference,rowOf(sourceFile,entry))
    jobs.push({key,output,entry,hd,attempt,out,frames,sourceGrid,sourceFile,feedback,images:[reference],prompt,size:'1536x1024'})
  }
  return jobs
}

export function regenerateMissing(plan, options) {
  const {root,inbox,provider,runStage} = options
  const lock = join(inbox,'.generation.lock')
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  try {
    const lastFile = join(inbox,'generation-report.json')
    const result = readBatch(lastFile)
    const jobs = regenerationJobs(plan,options,result)
    const jobSheet = join(inbox,'generation-jobs.json')
    const needsImage = jobs.filter(job => !existsSync(job.out))
    writeFileSync(jobSheet,JSON.stringify(needsImage.map(({key,out,images,prompt,size}) => ({key,out,images,prompt,size})),null,2)+'\n')
    if (provider === 'project' && needsImage.length) {
      // The existing facility retains its project credit/authorization gate.
      runStage(process.execPath,[join(root,'tools/gpt-image.mjs'),jobSheet,'2'],true)
    }
    const python = process.env.SPRITE_PYTHON || (process.platform === 'win32' ? 'py' : 'python3')
    const pyOptions = !process.env.SPRITE_PYTHON && process.platform === 'win32' ? ['-3'] : []
    for (const job of jobs) {
      if (!existsSync(job.out)) {
        result.set(job.key,{key:job.key,status:'awaiting-generated-grid',attempt:job.attempt,feedback:job.feedback})
        continue
      }
      const {entry,hd} = job
      const props = [...entry.cell,entry.feet,entry.bodyPx].map(String)
      if (hd) props.push('--hd',...hd.cell.map(String),String(hd.cols),'--hd-meta',join(inbox,job.key+'-native-hd.json'))
      if (job.frames) props.push('--previous',job.sourceFile,'--frames',...job.frames.map(String))
      if (job.sourceGrid) props.push('--source-grid',...job.sourceGrid.map(String))
      const baked = spawnSync(python,[...pyOptions,'-B',join(root,'tools/sprite-kit/bake-repair-grid.py'),job.out,job.output,...props],
        {cwd:root,stdio:['ignore','pipe','pipe'],encoding:'utf8',windowsHide:true})
      if (baked.error) throw baked.error
      const outcome = {key:job.key,attempt:job.attempt}
      if (baked.status === 0) {
        outcome.status = 'generated-and-packed'
        outcome.sha1 = sha1Of(job.output)
        if (hd) outcome.hdSha1 = sha1Of(join(inbox,job.key+'_hd.png'))
      } else {
        outcome.status = 'invalid-generated-grid'
        outcome.reason = baked.stderr.trim().split(/\r?\n/).at(-1)
      }
      result.set(job.key,outcome)
    }
    writeFileSync(lastFile,JSON.stringify([...result.values()],null,2)+'\n')
    return result
  } finally {
    rmSync(lock,{force:true})
  }
}
