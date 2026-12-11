import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {KIT_BY_SPRITE} from '../src/raid/kit-table.ts'
import {skillCelFile} from '../src/raid/skill-cels.ts'
import {signatureMoves, signatureCel} from '../src/raid/signature-moves.ts'
import {skillBeat, SKILL_BEATS, type SkillAction} from '../src/raid/skill-motion.ts'

for(const [kit,move] of Object.entries(signatureMoves)){
  test(kit+' uses its own actor, release picture and complete recovery',()=>{
    const weapon=kit as keyof typeof signatureMoves
    assert.equal(KIT_BY_SPRITE[move.actor],kit)
    const asset=skillCelFile('anim-px/gen-'+move.actor+'.png',weapon)
    assert.equal(asset,'raid/ult-'+move.actor+'.webp')
    assert.equal(readFileSync('public/realm/'+asset).toString('ascii',8,12),'WEBP')
    assert.equal(skillCelFile('anim-px/gen-aw1-'+move.actor+'.png',weapon),undefined)
    const action={signature:true,extendedPose:true} as SkillAction
    const beat=skillBeat(weapon,action)
    assert.equal(signatureCel(weapon,beat.contact-.001),11)
    assert.equal(signatureCel(weapon,beat.contact),12)
    assert.equal(signatureCel(weapon,beat.contact+beat.settle),23)
    assert.equal(new Set(move.frames.map(t=>signatureCel(weapon,t))).size,24)
    assert.deepEqual(skillBeat(weapon,{} as SkillAction),SKILL_BEATS[weapon])
  })
}
