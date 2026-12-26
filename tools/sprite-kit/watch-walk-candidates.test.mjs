import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const worker = fileURLToPath(new URL('./watch-walk-candidates.mjs',import.meta.url))
const project = fileURLToPath(new URL('../../',import.meta.url))
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0CEAAAAASUVORK5CYII=','base64')

test('reuses current results, retries an incomplete image, and rejects stale results',async () => {
  const folder = mkdtempSync(join(project,'walk-review-test-'))
  const put = (name,data) => writeFileSync(join(folder,name),data)
  const contract = join(folder,'work.json'), result = join(folder,'result.json')
  const checker = join(folder,'check.mjs')
  const args = [worker,contract,result,'--checker',checker]
  const run = (...options) => spawnSync(process.execPath,[...args,...options],{encoding:'utf8',timeout:15000,windowsHide:true})
  const output = () => JSON.parse(readFileSync(result,'utf8'))
  try {
    put('work.json',JSON.stringify({baseline:['base.txt'],frames:{
      4:{candidate:'4.png',metadata:['4.json']},5:{candidate:'5.png',metadata:['5.json']}
    }}))
    put('base.txt','baseline')
    put('4.json','{}')
    put('5.json','{}')
    put('4.png',pixel)
    put('5.png',pixel.subarray(0,-12))
    put('check.mjs',`
      import {appendFileSync,readFileSync} from 'node:fs';
      const frame = Number(process.argv[3]);
      appendFileSync(new URL('./calls.log',import.meta.url),frame+'\\n');
      const metadata=JSON.parse(readFileSync(new URL('./'+frame+'.json',import.meta.url),'utf8'));
      console.log(JSON.stringify({frame,ready:!metadata.fail}));
      process.exitCode=metadata.fail?1:0;
    `)
    assert.equal(run('--once').status,1)
    assert.deepEqual(Object.keys(output().results),['4'])
    const vanished = spawn(process.execPath,['-e',''],{stdio:'ignore',windowsHide:true})
    await new Promise(ok=>vanished.once('exit',ok))
    mkdirSync(result+'.lock')
    put('result.json.lock/owner.json',JSON.stringify({pid:vanished.pid,token:'decadead'}))
    const pending = spawn(process.execPath,[...args,'--watch','60','--ready-file',join(folder,'ready')],{stdio:'ignore',windowsHide:true})
    try {
      const active = () => {
        try { return JSON.parse(readFileSync(result+'.lock/owner.json','utf8')).pid===pending.pid }
        catch { return false }
      }
      for (let tries=0;!active() && tries<2400;tries++) await new Promise(r=>setTimeout(r,25))
      assert.ok(active())
      assert.ok(existsSync(result+'.lock.retired-decadead/owner.json'))
      assert.equal(run('--once').status,1)
      put('5.png',pixel)
      for (let tries=0;!output().results['5'] && tries<1600;tries++) await new Promise(r=>setTimeout(r,25))
      assert.equal(output().results['5'].pass,true)
      assert.equal(pending.exitCode,null)
      const packaging=spawn(process.execPath,[...args,'--assert','--wait','30'],{stdio:'ignore',windowsHide:true})
      const packaged=new Promise(ok=>packaging.once('exit',ok))
      await new Promise(ok=>setTimeout(ok,400))
      assert.equal(packaging.exitCode,null)
      const stopped=new Promise(ok=>pending.once('exit',ok))
      put('ready','complete')
      assert.equal(await stopped,0)
      assert.equal(await packaged,0)
    } finally {
      if (pending.exitCode === null) pending.kill()
    }
    assert.equal(run('--assert').status,0)
    assert.deepEqual(output().results['5'].report,{frame:5,ready:true})
    const initial = output().results
    put('4.json','{"fail":true}')
    assert.equal(run('--assert').status,1)
    assert.equal(run('--once').status,1)
    assert.equal(output().results['4'].pass,false)
    assert.equal(output().results['5'].fingerprint,initial['5'].fingerprint)
    assert.equal(readFileSync(join(folder,'calls.log'),'utf8'),'4\n5\n4\n')
    put('base.txt','changed baseline')
    assert.equal(run('--once').status,1)
    assert.notEqual(output().results['5'].fingerprint,initial['5'].fingerprint)
    assert.equal(readFileSync(join(folder,'calls.log'),'utf8'),'4\n5\n4\n4\n5\n')
  } finally {
    assert.equal(dirname(realpathSync(folder)),realpathSync(project))
    rmSync(folder,{recursive:true,force:true})
  }
})
