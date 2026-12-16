import { spriteStrip } from './png.mjs'
import { torsoBreaks } from './sprite-torso.mjs'
import {motionFindings} from './asset-motion.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedRejection,validSourceGrid} from './asset-regeneration.mjs'
import {createHash} from 'node:crypto'
import {enableReviewedHd,enableReviewedHdSheets,ownerApproved,reviewBlock,validHdMetadata} from './asset-repair-workflow.mjs'
import {cellStyleFindings} from './asset-cellstyle.mjs'
test('a compact input sheet must supply exactly one cell per selected destination', ()=>{
  assert.equal(validSourceGrid([2,1],[18,19]),true)
  assert.equal(validSourceGrid([3,2],[12,13,14,15,16,17]),true)
  assert.equal(validSourceGrid([5,4],[18,19]),false)
  assert.equal(validSourceGrid([2,1],undefined),false)
  assert.equal(validSourceGrid([2,0],[]),false)
})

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

test('a packed generation retries only for a rejection tied to those exact pixels', ()=>{
  const candidate = {sha1,hdSha1:'c'.repeat(40)}
  assert.equal(packedRejection(candidate,{sha1,status:'Full visual review has not passed'},{}),null)
  assert.equal(packedRejection(candidate,{sha1,status:'technical-review-failed',issues:['frame 19 clipped']},{}),'frame 19 clipped')
  assert.equal(packedRejection(candidate,{sha1:original,status:'technical-review-failed',issues:['outdated']},{}),null)
  assert.match(packedRejection(candidate,{sha1},{base:{...pass,same:false,notes:'Attack repeats'}}),/Attack repeats/)
  assert.equal(packedRejection(candidate,{sha1},{base:{...pass,sha1:original,same:false}}),null)
  assert.match(packedRejection(candidate,{sha1},{hd:{...pass,sha1:candidate.hdSha1,same:false,notes:'HD face changed'}}),/HD face changed/)
})

test('HD provenance is tied to actual pixels, registered cell dimensions and native scale', ()=>{
  const bytes = Buffer.from('new native source')
  const layout = {cell:[384,320],cols:10}
  const meta = {...layout,feet:312,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),
    scale:{grid:1.3},sources:{grid:'master.png'}}
  assert.equal(validHdMetadata(meta,bytes,layout),true)
  const singleSheet = {...meta,scale:1.24,sources:['native-grid.png']}
  assert.equal(validHdMetadata(singleSheet,bytes,layout),true)
  assert.equal(validHdMetadata({...singleSheet,scale:1.301},bytes,layout),false)
  assert.equal(validHdMetadata({...singleSheet,sources:['native-grid.png','other.png']},bytes,layout),false)
  assert.equal(validHdMetadata({...meta,scale:{grid:1.301}},bytes,layout),false)
  assert.equal(validHdMetadata(meta,Buffer.from('different pixels'),layout),false)
  assert.equal(validHdMetadata({...meta,cols:9},bytes,layout),false)
})

test('publishing approved native pairs adds runtime mappings once', ()=>{
  const source = "export const HERO_HD: Readonly<Record<string, string>> = {\n  'anim-px/gen-a.png': 'anim-px/gen-a_hd.png',\n}\n"
  const result = enableReviewedHd(source,['gen-a','gen-b','gen-b'])
  assert.equal(result,source.replace('}\n',"  'anim-px/gen-b.png': 'anim-px/gen-b_hd.png',\n}\n"))
  assert.equal(enableReviewedHd(result,['gen-a','gen-b']),result)
})
test('새 HD 가 처음 들어오면 짜임 표에도 한 번만 적힌다 (12-16 압독 왕비·이서 신애·미리 달래)', ()=>{
  const head = "export const HERO_HD_SHEETS: Readonly<Record<string, { cell: readonly [number, number]; cols: number }>> = {\n"
  const source = head+"  'anim-px/gen-a_hd.png': { cell: [384, 320], cols: 10 },\n}\n"
  const result = enableReviewedHdSheets(source,[{key:'gen-a',cell:[1,1],cols:1},{key:'gen-b',cell:[368,320],cols:11},{key:'gen-b',cell:[368,320],cols:11}])
  assert.equal(result,source.replace('}\n',"  'anim-px/gen-b_hd.png': { cell: [368, 320], cols: 11 },\n}\n"))
  assert.equal(enableReviewedHdSheets(result,[{key:'gen-b',cell:[368,320],cols:11}]),result)
})
test('replacing an approved strip needs the owner to approve that exact candidate (형 12-07)', ()=>{
  assert.equal(ownerApproved({}, 'gen-x', 'abc'), false)
  assert.equal(ownerApproved({'gen-x':'old'}, 'gen-x', 'abc'), false)
  assert.equal(ownerApproved({'gen-x':'abc'}, 'gen-x', 'abc'), true)
  assert.equal(ownerApproved(undefined, 'gen-x', 'abc'), false)
})
test('L8 flags a cell whose outline/texture drifts from idle cell 0 (형 12-07 그림체가 다르다)', ()=>{
  const base = {outline:50, contrast:50, texture:22, dark:.5, sat:.45, height:136, head:40}
  const cells = Array.from({length:20}, () => ({...base}))
  assert.deepEqual(cellStyleFindings(cells), [])
  cells[5] = {...base, outline:77, texture:18}
  const f = cellStyleFindings(cells)
  assert.deepEqual(f.map(x => x.cell + ':' + x.what), ['5:outline'])
  cells[6] = {...base, height:120}
  assert.ok(cellStyleFindings(cells).some(x => x.cell === 6 && x.what === 'height'))
  cells[14] = {...base, height:90}
  assert.ok(!cellStyleFindings(cells).some(x => x.cell === 14 && x.what === 'height'), 'attack poses are not height-compared')
})
test('a candidate whose idle layout differs from the live strip is flagged (mounted soebo redrawn on foot, 12-07)', async ()=>{
  const {layoutChanged} = await import('./asset-repair-workflow.mjs')
  assert.deepEqual(layoutChanged({width:123,area:8554},{width:82,area:6230}), {w:0.67,a:0.73})
  assert.equal(layoutChanged({width:63,area:5434},{width:66,area:5783}), null)
  assert.equal(layoutChanged({width:87,area:6602},{width:81,area:6600}), null)
})
test('adult-woman downed-pose rule covers numbered and named strips, including HD', async ()=>{
  const {isAdultWoman, ADULT_WOMAN_FALL} = await import('./asset-vision.mjs')
  assert.equal(isAdultWoman('gen-base-w-50-siljik-mulga'), true)
  assert.equal(isAdultWoman('gen-aw1-base-w-43-uga-nuri'), true)
  for (const key of ['gen-aw1-mir', 'gen-aw1-mulsae', 'gen-aw1-nuri', 'gen-aw1-odi', 'gen-soseono']) {
    assert.equal(isAdultWoman(key), true, key)
    assert.equal(isAdultWoman(key + '_hd'), true, key + '_hd')
  }
  assert.equal(isAdultWoman('gen-soebo'), false)
  assert.equal(isAdultWoman('gen-base-g-70-siljik-pado'), false)
  assert.equal(isAdultWoman('gen-maehwa', ['gen-maehwa']), true)
  assert.match(ADULT_WOMAN_FALL, /head on the left/)
  assert.match(ADULT_WOMAN_FALL, /emerge from the waist/)
  assert.match(reviewBlock(pass, sha1, original, original, true), /cell 19/)
  assert.equal(reviewBlock({...pass, fallRule:true}, sha1, original, original, true), null)
})

test('walk validation rejects a half-cycle copied into the opposite stride', () => {
  const cw = 15, ch = 15, w = cw * 20
  const makeStrip = (walk) => {
    const px = new Uint8Array(w * ch * 4)
    for (const [index, x] of walk.entries()) {
      for (let y = 4; y < 11; y++) {
        px[(y * w + (index + 4) * cw + x) * 4 + 3] = 255
      }
    }
    return { cw, ch, img: { w, h: ch, px } }
  }
  const findWalkRepeat = (walk) => motionFindings(makeStrip(walk), Array(20).fill(0), { strictWalk: true }).find(x => x.code === 'repeat' && x.phase === '걷기')
  assert.deepEqual(findWalkRepeat([3, 4, 5, 6, 3, 4, 5, 6])?.frames, [4, 5, 6, 7, 8, 9, 10, 11])
  assert.equal(findWalkRepeat([3, 4, 5, 6, 3, 4, 5, 7]), undefined)
})

function soseonoIdle() {
  const cw = 272, ch = 160
  const atlas = spriteStrip(new URL('../public/realm/anim-px/gen-aw1-soseono.png', import.meta.url), [cw, ch], 20, 20)
  const px = new Uint8Array(cw * ch * 4)
  for (let y = 0; y < ch; y++) px.set(atlas.px.subarray(y * atlas.w * 4, (y * atlas.w + cw) * 4), y * cw * 4)
  return { img: { w: cw, h: ch, px }, cw, ch, cells: 1 }
}

test('a missing attachment or a shifted lower body is detected in the real standing sprite', () => {
  const intact = soseonoIdle()
  assert.deepEqual(torsoBreaks(intact), [])
  for (const mutation of ['gap', 'offset']) {
    const sprite = soseonoIdle(), { img, cw, ch } = sprite
    const cut = 98
    if (mutation === 'gap') img.px.fill(0, cut * cw * 4, (cut + 2) * cw * 4)
    else for (let y = cut; y < ch; y++) {
      const offset = y * cw * 4
      const scan = img.px.slice(offset, offset + cw * 4)
      img.px.fill(0, offset, offset + cw * 4)
      img.px.set(scan.subarray(0, (cw - 82) * 4), offset + 82 * 4)
    }
    assert.ok(torsoBreaks(sprite).some(f => f.issue === mutation), mutation)
  }
})

