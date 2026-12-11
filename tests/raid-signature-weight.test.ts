import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {signatureMoves,signatureCel} from '../src/raid/signature-moves.ts'
import {skillBeat,type SkillAction} from '../src/raid/skill-motion.ts'

const classic={axe:[.55,1.08],sword:[.35,.84],bow:[.56,.99],magic:[.64,1.16],sling:[.50,1.03],whip:[.43,1.03]} as const
for(const kit of ['axe','sword','bow','magic','sling','whip'] as const){
  test(kit+' shows a full anticipation and recovery at normal speed',()=>{
    const move=signatureMoves[kit], cues=move.frames
    const beat=skillBeat(kit,{signature:true,extendedPose:true} as SkillAction)
    assert.equal(cues.length,24)
    assert.equal(signatureCel(kit,beat.contact),12)
    assert.ok(beat.contact>=.75 && beat.settle>=.65)
    assert.ok(cues[12]!-cues[10]!<=.19)
    const visible=new Set(Array.from({length:Math.ceil(move.end*30)},(_,i)=>signatureCel(kit,i/30)))
    assert.equal(visible.size,24)
    const atlas=readFileSync('public/realm/raid/ult-'+move.actor+'.webp')
    const tag=atlas.toString('ascii',12,16)
    assert.ok(tag==='VP8X'||tag==='VP8L')
    const size=atlas.readUInt32LE(21)
    const width=tag==='VP8X' ? atlas.readUIntLE(24,3)+1 : (size&0x3fff)+1
    const height=tag==='VP8X' ? atlas.readUIntLE(27,3)+1 : ((size>>>14)&0x3fff)+1
    assert.deepEqual([width,height],[1024,1536])
    const old=skillBeat(kit,{signature:true} as SkillAction)
    assert.equal(old.contact,classic[kit][0])
    assert.equal(old.contact+old.settle,classic[kit][1])
  })
}
