import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { verifyReferenceJobs } from './reference-preflight.mjs'

const asset = relative => fileURLToPath(new URL('../../public/realm/' + relative, import.meta.url))
const source = (role,path) => ({role,path,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')})
const body = source('body',asset('anim-px/gen-ara.png'))
const original = source('official costume',asset('skill-body/aw1/l-L2-soseono.jpg'))
const guide = source('pose',asset('anim-px/gen-aw1-soseono.png'))
const candidate = source('candidate',asset('anim-px/gen-soseono.png'))
const old = source('old portrait',asset('awaken-hd/l-L2-soseono.jpg'))
const order = [{id:'ordinary',inputs:[body,original]},{id:'with-guide',inputs:[body,original,guide]}]
const receipt = inputs => [{id:'ordinary',inputs},{id:'with-guide',inputs:[body,original,guide]}]

test('a reference list depends on the request, and preserves attachment order',()=>{
  const [ordinary,withGuide] = verifyReferenceJobs(order,receipt([body,original]))
  assert.deepEqual(ordinary.inputs.map(item=>item.sha256),[body.sha256,original.sha256])
  assert.equal(ordinary.referenced_image_paths.length,2)
  assert.equal(withGuide.referenced_image_paths.length,3)
  assert.deepEqual(verifyReferenceJobs([{id:'without-reference',inputs:[]}])[0].referenced_image_paths,[])
})

test('new candidates, old artwork and unrequested guides are rejected',()=>{
  assert.throws(()=>verifyReferenceJobs(order,receipt([candidate,original])),/Unapproved attachment.*gen-soseono/)
  assert.throws(()=>verifyReferenceJobs(order,receipt([body,old])),/Unapproved attachment.*awaken-hd/)
  assert.throws(()=>verifyReferenceJobs(order,receipt([body,original,guide])),/Unapproved attachment.*gen-aw1-soseono/)
})

test('duplicates, missing and reordered inputs are rejected',()=>{
  assert.throws(()=>verifyReferenceJobs(order,receipt([body,body])),/Duplicate attachment/)
  assert.throws(()=>verifyReferenceJobs(order,receipt([body])),/Missing attachment.*official costume/)
  assert.throws(()=>verifyReferenceJobs(order,receipt([original,body])),/Attachment order/)
})

test('edited approved bytes and stale receipt fingerprints are rejected',()=>{
  const changed = {...original,sha256:'0'.repeat(64)}
  assert.throws(()=>verifyReferenceJobs([{id:'ordinary',inputs:[body,changed]}]),/Approved file changed.*official costume/)
  assert.throws(()=>verifyReferenceJobs(order,receipt([body,changed])),/Receipt fingerprint differs.*official costume/)
})

test('representative motion rejects an unmeasured standing model or a small head',()=>{
  const job = marks => [{id:'sori/walk',kind:'malgalgi-cast-motion',inputs:[{...body,headMarks:marks}]}]
  assert.throws(()=>verifyReferenceJobs(job(undefined)),/standing crown/i)
  // Same units as the source PNG. Exclude hair accessories, hats and weapons.
  assert.throws(()=>verifyReferenceJobs(job([18,42,154])),/head height/i)
  assert.throws(()=>verifyReferenceJobs(job([19,48,199])),/outside.*PNG/i)
  assert.throws(()=>verifyReferenceJobs(job([19,19,154])),/standing crown/i)
  assert.equal(verifyReferenceJobs(job([19,48,154]))[0].referenced_image_paths.length,1)
  assert.equal(verifyReferenceJobs(job([19,48,154]))[0].transparent_background,true)
})

