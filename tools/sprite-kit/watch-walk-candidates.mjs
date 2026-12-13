import { spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const readJson = file => JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const clock = () => new Date().toISOString()
const pngEnd = Buffer.from('0000000049454e44ae426082','hex')
const [contractArg,resultArg,...args] = process.argv.slice(2)
const option = name => {
  const i=args.indexOf(name)
  if(i<0)return undefined
  if(!args[i+1] || args[i+1].startsWith('--'))throw Error('Missing value for '+name)
  return args[i+1]
}
const stableMs = 300

function readProof(path) {
  const bytes = readFileSync(path)
  const ext = extname(path).toLowerCase()
  if (!bytes.length ||
      (ext === '.png' && (bytes.subarray(0,8).toString('hex') !== '89504e470d0a1a0a' || !bytes.subarray(-12).equals(pngEnd))) ||
      ((ext === '.jpg' || ext === '.jpeg') && bytes.subarray(-2).toString('hex') !== 'ffd9') ||
      (ext === '.webp' && (bytes.length < 12 || bytes.toString('ascii',0,4) !== 'RIFF' ||
        bytes.toString('ascii',8,12) !== 'WEBP' || bytes.readUInt32LE(4) + 8 !== bytes.length)))
    throw Error('Incomplete file')
  if (ext === '.json') JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''))
  return {path,bytes:bytes.length,sha256:digest(bytes)}
}

function snapshot(contract,checker) {
  const {frames,baseline,...settings} = readJson(contract)
  if (!Array.isArray(baseline) || !frames || Array.isArray(frames) || !Object.keys(frames).length)
    throw Error('Contract must provide baseline and at least one frame')
  const cached = new Map()
  const root = dirname(contract)
  return Object.fromEntries(Object.entries(frames).map(([id,entry])=>{
    const {candidate,metadata=[]} = entry
    if (!/^\d+$/.test(id) || !Array.isArray(metadata) || [candidate,...baseline,...metadata].some(x=>typeof x !== 'string' || !x))
      throw Error('Invalid candidate or dependency for frame '+id)
    const paths = [...new Set([checker,...baseline, candidate,...metadata].map(path=>resolve(root,path)))]
    const inputs = []
    for (const path of paths) {
      try {
        if (!cached.has(path)) cached.set(path,readProof(path))
        inputs.push(cached.get(path))
      } catch (error) {
        return [id,{pending:{path,reason:error.code ?? error.message}}]
      }
    }
    return [id,{fingerprint:digest(JSON.stringify({settings,entry,inputs})),inputs}]
  }))
}

function readResults(file,contract) {
  try {
    const record = readJson(file)
    if (record.version === 1 && record.contract === contract) return record.results ?? {}
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return {}
}

function currentStatus(frames,results) {
  return Object.fromEntries(Object.entries(frames).map(([id,state])=>{
    if (state.pending) return [id,{status:'pending',...state.pending}]
    const result = results[id]
    if (result?.fingerprint !== state.fingerprint) return [id,{status:'pending',reason:'Current fingerprint has no check'}]
    if (result.error) return [id,{status:'pending',reason:result.error}]
    return [id,{status:result.pass?'pass':'fail'}]
  }))
}

function recordAtomic(result,data) {
  const temp = result+'.'+process.pid+'.tmp'
  try {
    writeFileSync(temp,JSON.stringify(data,null,2)+'\n')
    renameSync(temp,result)
  } finally {
    rmSync(temp,{force:true})
  }
}

function ownerOf(lock) {
  try {
    const owner = readJson(join(lock,'owner.json'))
    if (!Number.isInteger(owner.pid) || owner.pid < 1 || !/^[a-f0-9-]+$/.test(owner.token))
      throw Error('Invalid review lock: '+lock)
    return owner
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

function running(pid) {
  try { process.kill(pid,0); return true }
  catch (error) { if (error.code === 'ESRCH') return false; throw error }
}

async function acquire(lock) {
  const token = randomUUID()
  const claim = lock+'.claim-'+token
  mkdirSync(claim)
  const record = join(claim,'owner.json')
  try {
    writeFileSync(record,JSON.stringify({pid:process.pid,token}))
    for (let attempt=0;attempt<8;attempt++) {
      try { renameSync(claim,lock); return () => {
        renameSync(lock,claim)
        rmSync(record)
        rmdirSync(claim)
      } } catch (error) {
        if (!['EEXIST','ENOTEMPTY','EPERM','EACCES'].includes(error.code)) throw error
        const owner = ownerOf(lock)
        if (owner && running(owner.pid)) throw Error('Review worker already running: PID '+owner.pid)
        if (owner) {
          // Keep the nonempty retired directory. A second reclaimer with the
          // old token cannot replace it with a newer worker's directory.
          const retired = lock+'.retired-'+owner.token
          try { renameSync(lock,retired) }
          catch (race) { if (!existsSync(retired) && race.code !== 'ENOENT') throw race }
        }
        await delay(30)
      }
    }
    throw Error('Could not acquire review lock: '+lock)
  } finally {
    if (existsSync(claim)) {
      rmSync(record,{force:true})
      rmdirSync(claim)
    }
  }
}

function runChecker(checker,contract,id,timeout) {
  const startedAt = clock()
  const python = process.env.SPRITE_PYTHON || (process.platform==='win32'?'py':'python3')
  const isPython = extname(checker)==='.py'
  const prefix = isPython ? [...(!process.env.SPRITE_PYTHON && process.platform==='win32'?['-3']:[]),'-B','-X','utf8'] : []
  const run = spawnSync(isPython?python:process.execPath,[...prefix,checker,contract,id],
    {encoding:'utf8',windowsHide:true,timeout,maxBuffer:1024*1024})
  const finishedAt = clock()
  if (run.error || ![0,1].includes(run.status)) return {
    startedAt,finishedAt,error:run.error?.message ?? (run.stderr.trim() || 'Checker exit '+run.status),
  }
  try {
    const report = JSON.parse(run.stdout)
    if (!report || typeof report !== 'object' || Array.isArray(report)) throw Error('Expected a JSON object')
    return {startedAt,finishedAt,pass:run.status===0,report}
  } catch (error) {
    return {startedAt,finishedAt,error:run.stderr.trim() || error.message}
  }
}

async function main() {
  if (!contractArg || !resultArg) throw Error('Usage: node watch-walk-candidates.mjs <contract.json> <result.json> [--once|--watch seconds|--assert] [--checker file]')
  const contract = resolve(contractArg), result = resolve(resultArg)
  const checker = resolve(option('--checker') ?? fileURLToPath(new URL('./check-walk-candidate.py',import.meta.url)))
  if (result === contract || result === checker) throw Error('Choose a separate result file')
  const seconds = Number(option('--watch') ?? 0)
  if (!Number.isFinite(seconds) || seconds < 0) throw Error('Invalid watch duration')
  const readyFile = option('--ready-file')
  if (readyFile && !seconds) throw Error('--ready-file requires --watch seconds')
  const assert = args.includes('--assert')
  if (Number(assert)+Number(args.includes('--once'))+Number(args.includes('--watch'))>1) throw Error('Choose one mode')
  const lock = result+'.lock'
  if (assert) {
    const secondsToWait = Number(option('--wait') ?? 120)
    if (!Number.isFinite(secondsToWait) || secondsToWait<0) throw Error('Invalid assertion wait')
    const until=Date.now()+secondsToWait*1000
    do {
      const owner = ownerOf(lock)
      if (!owner || !running(owner.pid)) {
        const current = currentStatus(snapshot(contract,checker),readResults(result,contract))
        const live = ownerOf(lock)
        if (!live || !running(live.pid)) {
          console.log(JSON.stringify({contract,current}))
          return Object.values(current).length>0 && Object.values(current).every(frame=>frame.status==='pass')
        }
      }
      if (Date.now()<until) await delay(Math.min(stableMs,until-Date.now()))
    } while(Date.now()<until)
    throw Error('Review worker has not finished: '+lock)
  }

  const release=await acquire(lock)
  try {
    const deadline=Date.now()+seconds*1000
    let results=readResults(result,contract)
    let current={}
    let contractError
    do {
      const producerFinished = readyFile && existsSync(readyFile)
      contractError=undefined
      try {
        const before=snapshot(contract,checker)
        await delay(stableMs)
        let active=snapshot(contract,checker)
        for (const [id,state] of Object.entries(active)) {
          if (state.pending || state.fingerprint!==before[id]?.fingerprint ||
              (state.fingerprint===results[id]?.fingerprint && !results[id].error)) continue
          if (seconds && Date.now()>=deadline) break
          const timeout=seconds ? Math.max(1,Math.min(30000,deadline-Date.now())) : 30000
          const report=runChecker(checker,contract,id,timeout)
          active=snapshot(contract,checker)
          if (state.fingerprint!==active[id]?.fingerprint) continue
          results[id]={...state,...report}
          recordAtomic(result,{version:1,contract,observedAt:clock(),current:currentStatus(active,results),results})
        }
        results=Object.fromEntries(Object.entries(results).filter(([id])=>id in active))
        current=currentStatus(active,results)
      } catch (error) {
        contractError=error.message
        current={}
      }
      recordAtomic(result,{version:1,contract,observedAt:clock(),current,contractError,results})
      if (producerFinished || (!readyFile && !contractError && Object.values(current).length &&
          Object.values(current).every(frame=>frame.status==='pass'))) break
      if (Date.now()<deadline) await delay(Math.min(stableMs,deadline-Date.now()))
    } while(Date.now()<deadline)
    console.log(JSON.stringify({contract,result,current,contractError}))
    return !contractError && Object.values(current).length>0 && Object.values(current).every(frame=>frame.status==='pass')
  } finally {
    release()
  }
}

main().then(passed=>{process.exitCode=passed?0:1}).catch(error=>{
  console.error(error.message)
  process.exitCode=1
})
