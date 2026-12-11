import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHaebi,stepHaebi,barrageArcher,type Mob} from '../src/raid/haebi.ts'
import {launchPose} from '../src/raid/spear-launch.ts'

test('the manual slam sends light foes outward once, carries fatal hits, and leaves heavy foes planted',()=>{
  const s=createHaebi(102,'stage','spear',{weightedSpear:true,skillMotion:true,spearLaunch:true})
  s.level=3;s.spawn=s.nextElite=s.nextBarrage=s.attack=1e8
  const step=()=>stepHaebi(s,{x:0,y:0},1/120)
  stepHaebi(s,{x:0,y:0,skill:true},1/120)
  while(s.cast)step()
  assert.ok(s.skillAction)
  while(s.skillAction!.elapsed<.685)step()
  const mob=(id:number,x:number,kind:Mob['kind'],hp:number):Mob=>({id,x:s.x+x,y:s.y,hp,max:hp,kind,cd:9,flash:0,wind:0,aimX:0,aimY:0,act:0,vx:0,vy:0,buff:0,poison:0,pdps:0,daze:2})
  const right=mob(1,75,'club',1e7),left=mob(2,-70,'club',1),heavy=mob(3,40,'iron',1e7)
  const blocked=mob(4,0,'club',1)
  blocked.y=s.y+55
  s.solids=[{x0:s.x-10,x1:s.x+10,y:s.y+94,r:12}]
  s.enemies.push(right,left,heavy,blocked)
  while(!s.skillAction!.released)step()
  assert.ok(right.launch);assert.ok(right.launch.dx>0);assert.equal(heavy.launch,undefined)
  const death=s.fx.find(f=>f.kind==='death'&&f.launch)
  assert.ok(death?.launch);assert.ok(death.launch.dx<0)
  const blockedDeath=s.fx.find(f=>f.kind==='death' && f.launch && f.launch.dy>0)
  assert.ok(blockedDeath?.launch)
  assert.ok(blocked.y+blockedDeath.launch.dy<=s.y+82,'a defeated enemy lands on this side of the rock')
  right.kind='archer'
  assert.equal(barrageArcher(s),undefined,'airborne archers cannot lead a volley')
  s.nextBarrage=s.t
  stepHaebi(s,{x:0,y:0,barrageSource:right.id},1/120)
  assert.ok(!s.shots.some(shot=>shot.source===right.id),'recorded input also waits for landing')
  const initialX=right.x,first=right.launch
  for(let i=0;i<15;i++)step()
  assert.ok(right.x>initialX && launchPose(first,s.t).height>8)
  for(let i=0;i<12;i++)step()
  assert.equal(right.launch,first)
  for(let i=0;i<55;i++)step()
  assert.equal(right.launch,undefined)
  assert.equal(barrageArcher(s)?.id,right.id)
  assert.equal(launchPose(first,s.t).height,0)
})
