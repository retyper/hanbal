import {test} from 'node:test'
import assert from 'node:assert/strict'
import {skillCel,skillCelFile} from '../src/raid/skill-cels.ts'
import {SKILL_BEATS,type SkillAction} from '../src/raid/skill-motion.ts'

const at=(elapsed:number,extra:Partial<SkillAction>={})=>({elapsed,...extra}) as SkillAction

test('the equipped costume and weapon must both match the painted strip',()=>{
  assert.ok(skillCelFile('anim-px/gen-haesol.png','spear'))
  assert.ok(skillCelFile('anim-px/gen-sori.png','dagger'))
  assert.equal(skillCelFile('anim-px/gen-sori.png','spear'),undefined)
  assert.equal(skillCelFile('anim-px/gen-aw1-sori.png','dagger'),undefined)
  assert.equal(skillCelFile('anim-px/gen-haebi.png','spear'),undefined)
})

test('the spear holds the arch, reaches the contact cel on release, then returns to guard',()=>{
  const id=(t:number)=>skillCel('spear',at(t))
  assert.equal(id(.36),25)
  assert.equal(id(.44),25)
  assert.equal(id(SKILL_BEATS.spear.contact-.001),20)
  assert.equal(id(SKILL_BEATS.spear.contact),9)
  assert.equal(id(1.08),id(0))
  assert.equal(new Set(Array.from({length:108},(_,i)=>id(i/100))).size,27)
})

test('each actual dagger strike and the landing select their own cels even in a short chain',()=>{
  const shown=new Set<number>()
  for(let i=0;i<=340;i+=5)shown.add(skillCel('dagger',at(i/1000)))
  for(let strike=0;strike<5;strike++){
    const strikeAt=1+strike*.07
    const phases=[.001,.033,.060].map(age=>skillCel('dagger',at(strikeAt+age,{strike,strikeAt})))
    assert.equal(new Set(phases).size,3)
    phases.forEach(f=>shown.add(f))
  }
  for(const landAt of [.34,1.7]){
    const id=(age:number)=>skillCel('dagger',at(landAt+age,{landAt}))
    assert.equal(id(.03),24)
    assert.equal(id(.075),25)
    assert.equal(id(.13),26)
    assert.equal(id(.32),11)
    for(let i=0;i<=320;i+=5)shown.add(id(i/1000))
  }
  assert.equal(shown.size,28)
})
