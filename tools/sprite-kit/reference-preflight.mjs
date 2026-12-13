import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const json = file => JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const absolutePath = (base,file) => resolve(base,file).replaceAll('\\','/')
const pathKey = file => process.platform === 'win32' ? file.toLowerCase() : file
const isDigest = sha => typeof sha === 'string' && /^[0-9a-f]{64}$/i.test(sha)

// Measured on the approved Malgalgi idle at native scale. Exclude the topknot,
// helmet decorations and weapon; use the crown, underside of chin and boot sole.
function checkStandingModel(data, marks, id) {
  if (!Array.isArray(marks) || marks.length !== 3 || !marks.every(Number.isFinite))
    throw Error(id + ': standing crown, chin and boot sole are required')
  const [crown, chin, sole] = marks
  if (!(0 <= crown && crown < chin && chin < sole))
    throw Error(id + ': invalid standing crown, chin or boot sole')
  if (data.length < 24 || data.readUInt32BE(0) !== 0x89504e47 ||
      data.readUInt32BE(4) !== 0x0d0a1a0a || sole > data.readUInt32BE(20))
    throw Error(id + ': standing landmarks outside source PNG')
  const headAtNativeSize = 135 * (chin - crown) / (sole - crown)
  // Two native pixels cover hand placement of anatomical landmarks and the
  // small difference between taller and stockier members of the same cast.
  if (Math.abs(headAtNativeSize - 29) > 2)
    throw Error(id + ': head height ' + headAtNativeSize.toFixed(1) + 'px; expected 27–31px per 135px of standing height')
}

function jobsById(jobs,label) {
  if (!Array.isArray(jobs)) throw Error(label + ': expected an array of requests')
  const entries = new Map()
  for (const job of jobs) {
    const id = job?.id ?? job?.startsAt
    if ((typeof id !== 'string' && typeof id !== 'number') || id === '' ||
        entries.has(String(id)) || !Array.isArray(job.inputs)) throw Error(label + ': invalid request id or inputs: ' + id)
    entries.set(String(id),job)
  }
  return entries
}

// Use approval data to build the exact ImageGen attachments. When the recorded
// inputs are also provided, check them before accepting the generated art.
export function verifyReferenceJobs(approved, receipt, approvedBase=process.cwd(), receiptBase=approvedBase) {
  const contracts = jobsById(approved,'Approval')
  const sent = receipt === undefined ? undefined : jobsById(receipt,'Receipt')
  for (const id of sent?.keys() ?? []) if (!contracts.has(id)) throw Error('Unapproved request: ' + id)
  return [...contracts].map(([id,job]) => {
    const approvedInputs = job.inputs
    if (job.kind === 'malgalgi-cast-motion' && !approvedInputs.length)
      throw Error(id + ': standing crown and model required')
    const byPath = new Map()
    const byDigest = new Set()
    for (const input of approvedInputs) {
      const { role, path, sha256 } = input ?? {}
      if (typeof role !== 'string' || !role.trim() || typeof path !== 'string' || !path || !isDigest(sha256))
        throw Error(id + ': invalid approval input')
      const file = absolutePath(approvedBase,path)
      const key = pathKey(file)
      const digest = sha256.toLowerCase()
      if (byPath.has(key) || byDigest.has(digest)) throw Error(id + ': duplicate approved attachment: ' + role)
      const data = readFileSync(file)
      if (createHash('sha256').update(data).digest('hex') !== digest) throw Error(id + ': Approved file changed: ' + role + ' ' + file)
      if (job.kind === 'malgalgi-cast-motion' && input === approvedInputs[0]) checkStandingModel(data,input.headMarks,id)
      byPath.set(key,{role,path:file,sha256:digest,bytes:data.length})
      byDigest.add(digest)
    }

    if (sent) {
      const receiptInputs = sent.get(id)?.inputs
      if (!receiptInputs) throw Error('Missing receipt for request: ' + id)
      const seen = new Set()
      const fingerprints = new Set()
      for (const input of receiptInputs) {
        const {path,sha256} = input ?? {}
        if (typeof path !== 'string' || !path || !isDigest(sha256)) throw Error(id + ': invalid receipt input')
        const file = absolutePath(receiptBase,path)
        const key = pathKey(file)
        const digest = sha256.toLowerCase()
        if (seen.has(key) || fingerprints.has(digest)) throw Error(id + ': Duplicate attachment: ' + file)
        const accepted = byPath.get(key)
        if (!accepted) throw Error(id + ': Unapproved attachment: ' + file)
        if (accepted.sha256 !== digest) throw Error(id + ': Receipt fingerprint differs: ' + accepted.role + ' ' + file)
        seen.add(key)
        fingerprints.add(digest)
      }
      const missing = [...byPath].find(([key])=>!seen.has(key))
      if (missing) throw Error(id + ': Missing attachment: ' + missing[1].role + ' ' + missing[1].path)
      const receiptOrder = [...seen]
      if ([...byPath.keys()].some((key,index)=>key !== receiptOrder[index])) throw Error(id + ': Attachment order differs')
    }
    const inputs = [...byPath.values()]
    const request = {id,inputs,referenced_image_paths:inputs.map(input=>input.path)}
    if (job.kind === 'malgalgi-cast-motion') request.transparent_background = true
    return request
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [approved,receipt] = process.argv.slice(2)
  try {
    if (!approved) throw Error('Usage: node tools/sprite-kit/reference-preflight.mjs <approved.json> [actual-receipt.json]')
    const checked = verifyReferenceJobs(json(approved),receipt ? json(receipt) : undefined,dirname(resolve(approved)),receipt ? dirname(resolve(receipt)) : undefined)
    console.log(JSON.stringify(checked,null,2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
