import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
const sheet=new URL('../public/realm/duel/weapon-impact.png',import.meta.url)
const evade=new URL('../public/realm/sfx/duel/evade.wav',import.meta.url)

test('the duel has a multi-cel painted effect for each weapon, including misses and front grabs',()=>{
  assert.ok(existsSync(sheet),'the weapon-specific atlas is missing')
  const data=readFileSync(sheet)
  assert.equal(data.readUInt32BE(16),72*7)
  assert.equal(data.readUInt32BE(20),64*8*3)
})

test('the dodge cue has a short attack, a second grounded step and a quiet tail',()=>{
  assert.ok(existsSync(evade),'there is no dodge audio asset')
  const data=readFileSync(evade)
  assert.equal(data.toString('ascii',0,4),'RIFF')
  const rate=data.readUInt32LE(24)
  const pcm=data.subarray(data.indexOf('data',12,'ascii')+8)
  function rms(start:number,end:number){
    const slice=pcm.subarray(2*Math.floor(start*rate),2*Math.floor(end*rate))
    let sum=0
    for(let i=0;i+1<slice.length;i+=2) sum+=(slice.readInt16LE(i)/32768)**2
    return Math.sqrt(sum/(slice.length/2))
  }
  assert.ok(rms(.015,.075)>.035)
  assert.ok(rms(.126,.180)>.028)
  assert.ok(rms(.205,.229)<.017)
})

import { drawWeaponGround, type WeaponCue } from '../src/duel/weapon-effects.ts'

test('a ground finisher connects the planted weapon to the struck fighters feet on the damage beat',()=>{
  const lines:number[][]=[]
  const ctx={
    save(){},restore(){},beginPath(){},stroke(){},translate(){},scale(){},
    moveTo(x:number,y:number){lines.push([x,y])}, lineTo(x:number,y:number){lines.push([x,y])},
    globalAlpha:1,strokeStyle:'',lineWidth:1,
  } as unknown as CanvasRenderingContext2D
  const cue: WeaponCue = {kit:'spear',mode:'grab',point:{x:530,y:231},aim:{x:1,y:0},groundSource:{x:676,y:299},foot:{x:538,y:291},body:142,reverse:false,start:400}
  drawWeaponGround(ctx,cue,400)
  assert.ok(lines.some(([x,y])=>x===676 && y===299),'first crack must start at the planted spear')
  assert.ok(lines.some(([x,y])=>x===538 && y===291),'the same beat reaches the target on the ground')
  lines.length=0
  drawWeaponGround(ctx,{...cue,mode:'miss'},400)
  assert.deepEqual(lines,[])
})

