import {test} from 'node:test'
import assert from 'node:assert/strict'
import {brakeTravel} from '../src/raid/skill-space.ts'
import {signatureCel,signatureMoves} from '../src/raid/signature-moves.ts'
import {skillCel,drawPaintedSkill} from '../src/raid/skill-cels.ts'
import type {SkillAction} from '../src/raid/skill-motion.ts'
import {drawAxeEarth} from '../src/raid/axe-earth.ts'
import type {Effect} from '../src/raid/haebi.ts'

test('the four sling revolutions accelerate continuously into release and a drawn recovery',()=>{
  const changes:{id:number;tick:number}[]=[]
  for(let tick=0;tick<=Math.ceil(signatureMoves.sling.end*60);tick++){
    const id=signatureCel('sling',tick/60)
    if(id!==changes.at(-1)?.id) changes.push({id,tick})
  }
  const starts=changes.filter(frame=>frame.id===4).map(frame=>frame.tick)
  const throwPrep=changes.find(frame=>frame.id===11)!.tick
  const release=changes.find(frame=>frame.id===12)!.tick
  assert.equal(starts.length,4,'four distinct passes of the pouch')
  const turns=starts.map((start,index)=>(starts[index+1]??throwPrep)-start)
  for(let i=1;i<turns.length;i++) assert.ok(turns[i]! < turns[i-1]!, 'each full turn must take fewer ticks')
  assert.ok(turns[0]! >= 3*turns.at(-1)!)
  assert.ok(release-throwPrep<=2,'the last turn feeds straight into release')
  assert.equal(changes.filter(frame=>frame.id===10).length,4)
  assert.deepEqual(changes.filter(frame=>frame.id>12).map(frame=>frame.id),[13,14,15,16,17,18,19,20,21,22,23])
  assert.ok(signatureMoves.sling.end-release/60>=.9)
  // The duel renderer can advance six simulation ticks between paints.
  for (let offset=0;offset<6;offset++) {
    const recovery=new Set<number>()
    for(let tick=offset;tick<signatureMoves.sling.end*60;tick+=6) {
      const cel=signatureCel('sling',tick/60)
      if(cel>12) recovery.add(cel)
    }
    assert.deepEqual([...recovery],[13,14,15,16,17,18,19,20,21,22,23], 'recovery at render offset '+offset)
  }
})

test('dagger skids after palm contact and preserves facing from slide to idle',()=>{
  for(const sign of [-1,1]){
    const travel=(t:number)=>brakeTravel(160*sign,0,t,50,true)
    assert.ok(travel(0).remaining-travel(.055).remaining>120)
    assert.ok(travel(.055).remaining>travel(.14).remaining && travel(.14).remaining>travel(.24).remaining)
    assert.equal(travel(.33).remaining,0)
    for(const [t,expected] of [[0,36],[.06,37],[.12,38],[.2,39],[.34,40],[.46,41],[.56,35],[.7,11]]){
      const action={elapsed:t,landAt:0,extendedPose:true} as SkillAction
      const cel=skillCel('dagger',action)
      assert.equal(cel,expected)
      let horizontalScale=1
      let drawnScale:number|undefined
      const ctx={
        save(){},restore(){},translate(){},
        scale(x:number){horizontalScale*=x},
        drawImage(){drawnScale=horizontalScale},
      } as unknown as CanvasRenderingContext2D
      drawPaintedSkill(ctx,{} as HTMLImageElement,'dagger',action,0,0,sign,false)
      assert.equal(drawnScale,cel>=36?sign:-sign)
    }
  }
})
test('axe fissure is fixed to the horizontal blade contact even for a vertical lane',()=>{
  for(const dx of [-30,30]){
    const positions:number[][]=[]
    const ctx={globalAlpha:1,translate(x:number,y:number){positions.push([x,y])},save(){},restore(){},rotate(){},moveTo(){},lineTo(){},stroke(){},beginPath(){}} as unknown as CanvasRenderingContext2D
    const fx={x:100,y:200,x2:100,y2:50,r:35} as Effect
    drawAxeEarth(ctx,fx,.03,dx)
    drawAxeEarth(ctx,fx,.65,dx)
    assert.deepEqual(positions,[[100+dx,200],[100+dx,200]])
  }
})
