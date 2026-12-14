import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drawSoseonoSpear,HAESOL_SPEAR_ART,skillCel,skillCelFile,soseonoSpearSpriteFrame,SPEAR_CEL_CONTACT} from '../src/raid/skill-cels.ts'
import {heroSkillFiles,setHeroArt} from '../src/raid/haebi-view.ts'
import {SKILL_BEATS,type SkillAction} from '../src/raid/skill-motion.ts'

const at=(elapsed:number,extra:Partial<SkillAction>={})=>({elapsed,...extra}) as SkillAction

test('the equipped costume and weapon must both match the painted strip',()=>{
  assert.ok(skillCelFile('anim-px/gen-haesol.png','spear'))
  assert.ok(skillCelFile('anim-px/gen-sori.png','dagger'))
  assert.equal(skillCelFile('anim-px/gen-sori.png','spear'),undefined)
  assert.equal(skillCelFile('anim-px/gen-aw1-sori.png','dagger'),undefined)
  assert.equal(skillCelFile('anim-px/gen-haebi.png','spear'),undefined)
})

test('Soseono uses a separate painted spear animation for each equipped form', () => {
  // 비각성 소서노는 12-14 부터 새로 그린 전투 띠의 기술 칸을 쓴다 (형 「일단 새걸로 가자」) · 각성은 전용 그림 그대로
  assert.equal(skillCelFile('anim-px/gen-soseono.png','spear'),undefined)
  assert.equal(skillCelFile('anim-px/gen-aw1-soseono.png','spear'),'raid/ult-aw1-soseono.webp')
  assert.equal(skillCelFile('anim-px/gen-aw1-soseono.png','sword'),undefined)
  assert.equal(skillCelFile('anim-px/gen-aw1-haesol.png','spear'),undefined)
  setHeroArt('soseono','aw1-soseono')
  assert.deepEqual(heroSkillFiles('spear'),['raid/ult-aw1-soseono.webp'])
  setHeroArt('haesol')
  assert.deepEqual(heroSkillFiles('spear'),[HAESOL_SPEAR_ART])
  setHeroArt('sori','aw1-sori')
  assert.deepEqual(heroSkillFiles('dagger'),['raid/ult-sori.webp'])
  setHeroArt('haebi','aw1-haebi')
})

test('Soseono draws all twelve cels, plants the spear on the shared beat, and returns to the native root', () => {
  const {contact,settle}=SKILL_BEATS.spear
  const rendered=Array.from({length:109},(_,i)=>soseonoSpearSpriteFrame(i/100,-28,false))
  assert.deepEqual([...new Set(rendered.map(frame=>frame.id))],[0,1,2,3,4,5,6,7,8,9,10,11])
  assert.equal(soseonoSpearSpriteFrame(contact-.001,-1,false).id,7)
  assert.equal(soseonoSpearSpriteFrame(contact,-1,false).id,8)
  for (const elapsed of [contact,.78,.88]) {
    const {rect}=soseonoSpearSpriteFrame(elapsed,-28,false)
    assert.deepEqual([rect[0]+292/2,rect[1]+266/2],SPEAR_CEL_CONTACT)
  }
  assert.deepEqual(soseonoSpearSpriteFrame(.925,-1,false).rect,[-52,-121,172,148])
  const returning=soseonoSpearSpriteFrame(.972,-1,false).rect
  const returned=soseonoSpearSpriteFrame(contact+settle,-1,false).rect
  assert.ok(returning[0]>returned[0] && returning[0]<-52)
  assert.deepEqual(returned,soseonoSpearSpriteFrame(0,-1,false).rect)
  assert.ok(soseonoSpearSpriteFrame(.38,-28,true).rect[1]>soseonoSpearSpriteFrame(.38,-28,false).rect[1])
  for (const frame of rendered) {
    assert.deepEqual(frame.crop,[frame.id%4*344,Math.floor(frame.id/4)*296,344,296])
  }
  const draws: unknown[][]=[]
  const ctx={drawImage: (...args: unknown[])=>draws.push(args)} as unknown as CanvasRenderingContext2D
  const atlas={} as HTMLImageElement
  drawSoseonoSpear(ctx,atlas,contact,-1,false)
  assert.deepEqual(draws,[[atlas,0,592,344,296,-83,-127,172,148]])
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
