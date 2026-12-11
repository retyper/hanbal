import assert from 'node:assert/strict'
import {test} from 'node:test'
import {choose, createHaebi, gaugeNeed, gaugeRatio, kitCombos, stepHaebi, wakeReady, xpNeeded} from '../src/raid/haebi.ts'

const still = {x:0, y:0, dash:false, skill:false}

for (const mode of ['stage','vanguard','trial'] as const) test(mode+' preserves a large pickup and spaces the next decisions', () => {
  const s = createHaebi(37,mode,'sword',{survivorPace:true})
  s.spawn = s.nextElite = s.nextBarrage = 1e9
  if (mode === 'vanguard') s.breaches = 1 // Keep the scheduled captain and its XP outside this isolated pickup test.
  s.drops.push({x:s.x,y:s.y,value:10000,age:0})
  const times:number[] = []
  let spent = 0
  for (let tick=0; tick<1221; tick++) {
    stepHaebi(s,still,.05)
    if (s.offers.length) {
      times.push(s.t)
      spent += xpNeeded(s)
      assert.ok(choose(s,s.offers[0]!))
      assert.equal(s.offers.length,0)
    }
  }
  assert.ok(times.length >= 3 && times.length <= 5)
  const firstBar = mode === 'vanguard' ? 20 : 8
  assert.ok(Math.abs(times[0]!-firstBar)<.1)
  assert.ok(times.slice(1).every((t,i) => t-times[i]! >= 11.9))
  assert.ok(Math.abs(spent+s.xp+s.growthBank!-10000)<.001)
})

test('grit needs both elapsed battle time and earned charge after each use', () => {
  const s = createHaebi(37,'stage','sword',{survivorPace:true})
  s.gauge = gaugeNeed(s)
  s.t = 54
  assert.equal(wakeReady(s),false)
  assert.ok(gaugeRatio(s)<1)
  s.t = 55
  assert.equal(wakeReady(s),true)
  stepHaebi(s,{...still,wake:true},.05)
  assert.equal(s.wakes,1)
  s.form = 'normal'
  s.gauge = gaugeNeed(s)
  s.t += 89.9
  assert.equal(wakeReady(s),false)
  s.t += .2
  s.gauge--
  assert.equal(wakeReady(s),false)
  s.gauge++
  assert.equal(wakeReady(s),true)
})

test('manual skill cooldown in battle seconds preserves earned upgrades and old recordings', () => {
  for (const [modern,awake,upgraded,seconds] of [[false,false,false,13],[true,false,false,45],[true,false,true,36],[true,true,true,28.8]] as const) {
    const s = createHaebi(4,'stage','sword',{simRules:'56B',permanentAwake:awake,...(modern?{survivorPace:true as const}:{})})
    s.level = 2
    if(upgraded) {
      const id=kitCombos('sword')[0]!.id
      s.combos.push(id)
      s.comboRanks[id]=3
    }
    stepHaebi(s,{...still,skill:true},.05)
    assert.ok(s.cast)
    assert.ok(Math.abs(s.skillCd-seconds)<1e-6)
  }
})

test('XP held during a sword cut-in stays in the bank until the delayed card is chosen', () => {
  const s = createHaebi(37,'stage','sword',{survivorPace:true,skillMotion:true,representativeImpact:true})
  s.level = 3
  s.spawn = s.nextElite = s.nextBarrage = 1e9
  s.growthBank = 1000
  s.xp = xpNeeded(s)-.01
  for (let tick=0; tick<400 && !s.offers.length; tick++) {
    stepHaebi(s,{...still,skill:tick===0},.025)
    assert.ok(s.xp <= xpNeeded(s))
  }
  assert.ok(s.t>.25)
  assert.ok(choose(s,s.offers[0]!))
  assert.equal(s.xp,0)
  assert.ok(Math.abs(s.growthBank!-999.99)<.001)
})

test('fully earned XP can still reach the regular and awakened cap within a forest run', () => {
  for (const awake of [false,true]) {
    const s = createHaebi(19,'stage','sword',{
      survivorPace:true,capRules:'66-CAP',awakeCapRules:'70B-AWAKECAP',permanentAwake:awake,simRules:'56B',
    })
    s.growthBank=1e9
    s.spawn=s.nextElite=s.nextBarrage=1e9
    const goal = awake ? 60 : 50
    let last=0
    for(let tick=0; tick<12000 && s.level<goal; tick++) {
      stepHaebi(s,still,.05)
      if(!s.offers.length) continue
      assert.ok(s.t-last >= (awake ? 6 : 8)-.051)
      last=s.t
      assert.ok(choose(s,s.offers[0]!))
    }
    assert.equal(s.level,goal)
    assert.ok(s.growthBank!>0)
  }
})

test('the starter forest gives earned shop upgrades room to matter without changing previous runs', async () => {
  const {powerScale, spawnMob} = await import('../src/raid/haebi.ts')
  const opts = {stage:'forest' as const,survivorPace:true as const}
  const previous = createHaebi(7,'stage','axe',opts)
  const fresh = createHaebi(7,'stage','axe',{...opts,shopProgression:true})
  const geared = createHaebi(7,'stage','axe',{...opts,shopProgression:true,bonus:{might:1}})
  for (const s of [previous,fresh,geared]) { s.level=8; spawnMob(s,'shield') }
  assert.ok(powerScale(fresh)<powerScale(previous))
  assert.ok(fresh.enemies[0]!.hp>previous.enemies[0]!.hp)
  assert.equal(fresh.enemies[0]!.hp,geared.enemies[0]!.hp)
  assert.ok(Math.abs(powerScale(geared)/powerScale(fresh)-1.06)<1e-9)
  assert.equal(xpNeeded(fresh),xpNeeded(previous))
})
