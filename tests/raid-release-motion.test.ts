import {test} from 'node:test'
import assert from 'node:assert/strict'
import {brakeTravel} from '../src/raid/skill-space.ts'
import {signatureCel,signatureMoves} from '../src/raid/signature-moves.ts'
import {skillCel,drawPaintedSkill} from '../src/raid/skill-cels.ts'
import type {SkillAction} from '../src/raid/skill-motion.ts'
import {drawAxeEarth} from '../src/raid/axe-earth.ts'
import type {Effect} from '../src/raid/haebi.ts'

test('the pouch completes three orbits before the empty sling releases',()=>{
  const seen:number[]=[]
  for(let i=0;i<=Math.ceil(signatureMoves.sling.end*60);i++){
    const cel=signatureCel('sling',i/60)
    if(cel!==seen.at(-1))seen.push(cel)
  }
  assert.deepEqual(seen.filter(n=>n===4||n===10||n===12),[4,10,4,10,4,10,12])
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
      let flip=0
      const ctx={save(){},restore(){},translate(){},drawImage(){},scale(x:number){flip=x}} as unknown as CanvasRenderingContext2D
      drawPaintedSkill(ctx,{} as HTMLImageElement,'dagger',action,0,0,sign,false)
      assert.equal(flip*(cel>=36?-1:1),-sign)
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
