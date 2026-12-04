import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reviewBlock} from './asset-repair-workflow.mjs'
const sha1 = 'a'.repeat(40)
const original = 'b'.repeat(40)
const pass = { schema:2,same:true,sha1,problems:[],model:'local-visual',notes:'Compared all twenty frames.' }
test('asset install requires the exact candidate and the original it was made against', ()=>{
  assert.equal(reviewBlock(pass,sha1,original,original),null)
  assert.match(reviewBlock(pass,'c'.repeat(40),original,original),/candidate/i)
  assert.match(reviewBlock(pass,sha1,original,'a'.repeat(40)),/production/i)
  assert.match(reviewBlock({...pass,same:false},sha1,original,original),/visual/i)
  assert.match(reviewBlock({...pass,problems:[{cell:18}]},sha1,original,original),/visual/i)
  assert.match(reviewBlock(undefined,sha1,original,original),/visual/i)
})
