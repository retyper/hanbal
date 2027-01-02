import {test} from 'node:test'
import assert from 'node:assert/strict'
import {P} from '../../src/tune/params.ts'
import {fortMap,groundAt} from '../../src/field/map.ts'
import {LAB_DEFAULT, labSetup, plainSetup, PRACTICE_GROUND, type LabSide} from '../../src/field/scenario.ts'
import {bladeLine,createField,stepField} from '../../src/field/sim.ts'
import {G_BLOCK,G_PLAIN,OP_BREACH,OP_HERO_DIR,OP_MOVE} from '../../src/field/types.ts'
import {heroInput} from '../../src/field/hero.ts'
import {readField} from '../../src/field/viewRead.ts'
import {keepOnly} from './kit.ts'
import {missionSetup} from '../../src/realm/field-command.ts'

const U=P.field.unit
for(const [g,grp] of [[0,'front'],[1,'bows'],[2,'horse'],[3,'hero']] as const){
  test(`수비 ${grp} 이동 명령으로 성문 출성·복귀 뒤 자동 폐문`,()=>{
    const s=createField({...plainSetup(7,1200,g===3,fortMap(0,true,true)),mvp:true})
    const gate=s.map.pieces.find(p=>p.kind==='gate')!,hp=gate.hp
    const q=s.squads.find(q=>q.side===0&&q.grp===(g===3?'front':grp))!, e=s.squads.find(q=>q.side===1)!
    keepOnly(s,[q,e])
    Object.assign(e,{manual:1,goal:null,u:150*U,v:55*U})
    const actor=g===3?s.heroes[0]!:q
    if(g===3)Object.assign(q,{manual:1,goal:null,u:2*U,v:2*U})
    const v=(gate.v0+2)*U
    actor.u=(gate.u0-6)*U;actor.v=v-6*U
    for(const to of [gate.u1+8,gate.u0-8]){
      stepField(s,[{tick:s.tick,g,op:OP_MOVE,u:to*U,v}])
      let opened=false
      for(let i=0;i<40*P.field.hz&&Math.abs(actor.u-to*U)>U&&s.end===null;i++){
        stepField(s)
        if(groundAt(s.map,gate.u0*U,v)===G_PLAIN){opened=true;assert.equal(readField(s).pieces.find(p=>p.id===gate.id)?.open,true)}
      }
      assert.ok(opened,'닫힌 문을 부수지 않고 개방한다')
      assert.ok(Math.abs(actor.u-to*U)<=U,`목표 ${to}, 실제 ${actor.u/U},${actor.v/U}`)
      assert.equal(gate.hp,hp);assert.equal(groundAt(s.map,gate.u0*U,v),G_BLOCK)
    }
  })
}

test('반대편 수비 장수가 출성할 때만 공격 장수도 문간을 통과한다',()=>{
  const s=createField({...plainSetup(3,1200,true,fortMap(1,true,true)),mvp:true})
  const gate=s.map.pieces.find(p=>p.kind==='gate')!,hp=gate.hp
  const a=s.heroes[0]!,d=s.heroes[1]!,v=(gate.v0+1)*U
  for(const q of s.squads)Object.assign(q,{u:(q.side===0?8:150)*U,manual:1,goal:null})
  Object.assign(a,{u:(gate.u0-2)*U,v});Object.assign(d,{u:(gate.u1+2)*U,v:(gate.v1-1)*U,manual:1,goal:null})
  stepField(s,[{tick:s.tick,g:3,op:OP_HERO_DIR,u:0,v:1}])
  for(let i=0;i<2*P.field.hz;i++)stepField(s)
  assert.ok(a.u<gate.u0*U);assert.equal(groundAt(s.map,gate.u0*U,v),G_BLOCK)
  const left={u:(gate.u0-1)*U,v},right={u:(gate.u1+1)*U,v}
  assert.equal(bladeLine(s.map,left,right),false)
  heroInput(s,{tick:s.tick,g:3,op:OP_MOVE,u:(gate.u0-8)*U,v:d.v},1)
  let opened=false
  for(let i=0;i<10*P.field.hz;i++){stepField(s);if(gate.open){opened=true;assert.equal(bladeLine(s.map,left,right),true)}}
  assert.ok(opened);assert.ok(d.u<gate.u0*U);assert.ok(a.u>gate.u1*U)
  assert.equal(gate.hp,hp);assert.equal(groundAt(s.map,gate.u0*U,v),G_BLOCK)
})

// 12-15 형 「샛길은 뚫어놓지 말고 더 약한 목책으로 바꿔두고 맵에 보이는 길로 힌트」 — 샛길은 얕은 목책: 이동만으로는 못 지나고, 돌파하면 보통 목책보다 빨리 깨진다
for(const index of [0,1] as const){
  test(`${index===0?'북쪽':'남쪽'} 샛길은 얕은 목책 · 돌파하면 보통 구간보다 빨리 깨지고 그 길로 들어간다`,()=>{
    const s=createField({...plainSetup(5,1200,false,fortMap(1,true,true)),mvp:true})
    const gate=s.map.pieces.find(p=>p.kind==='gate')!
    const [top,bottom]=s.map.fort!.sidePasses![index]!,v=(top+bottom)*U/2
    const weak=s.map.pieces.find(p=>p.weak&&p.v0===top)!, wall=s.map.pieces.find(p=>p.kind==='stake'&&!p.weak)!
    assert.ok(weak,'샛길에 얕은 목책'); assert.ok(weak.hp<wall.hp/2,`얕은 목책 ${weak.hp} · 보통 ${wall.hp}`)
    assert.equal(groundAt(s.map,weak.u0*U,v),G_BLOCK,'샛길은 뚫려 있지 않다')
    const q=s.squads.find(q=>q.side===0&&q.grp==='front')!,e=s.squads.find(q=>q.side===1)!
    keepOnly(s,[q,e]);Object.assign(e,{manual:1,goal:null,u:150*U,v:32*U})
    Object.assign(q,{u:(weak.u0-3)*U,v})
    stepField(s,[{tick:s.tick,g:0,op:OP_BREACH,u:weak.id,v:0}])
    for(let i=0;i<45*P.field.hz&&weak.hp>0&&s.end===null;i++)stepField(s)
    assert.equal(weak.hp,0);assert.equal(groundAt(s.map,weak.u0*U,v),G_PLAIN)
    stepField(s,[{tick:s.tick,g:0,op:OP_MOVE,u:(gate.u1+5)*U,v}])
    for(let i=0;i<20*P.field.hz&&q.u<(gate.u1+2)*U&&s.end===null;i++)stepField(s)
    assert.ok(q.u>gate.u1*U,'깬 샛길로 들어간다');assert.equal(groundAt(s.map,gate.u0*U,(gate.v0+1)*U),G_BLOCK,'성문은 그대로')
  })
}

test('명시적으로 성문을 돌파한 뒤 새 이동 명령으로 열린 문을 통과한다',()=>{
  const s=createField({...plainSetup(7,1200,false,fortMap(1,true,false)),mvp:true})
  const gate=s.map.pieces.find(p=>p.kind==='gate')!,v=(gate.v0+2)*U
  const q=s.squads.find(q=>q.side===0&&q.grp==='front')!,d=s.squads.find(q=>q.side===1)!
  keepOnly(s,[q,d]);Object.assign(d,{manual:1,goal:null,u:150*U,v:55*U})
  Object.assign(q,{u:(gate.u0-3)*U,v})
  stepField(s,[{tick:s.tick,g:0,op:OP_BREACH,u:gate.id,v:0}])
  for(let i=0;i<45*P.field.hz&&gate.hp>0&&s.end===null;i++){
    assert.ok(!gate.open);assert.ok(q.u<gate.u0*U)
    stepField(s)
  }
  assert.equal(gate.hp,0);assert.equal(groundAt(s.map,gate.u0*U,v),G_PLAIN)
  stepField(s,[{tick:s.tick,g:0,op:OP_MOVE,u:(gate.u1+7)*U,v}])
  for(let i=0;i<15*P.field.hz&&q.u<gate.u1*U&&s.end===null;i++)stepField(s)
  assert.ok(q.u>=gate.u1*U)
})
test('성을 가로지르는 이동은 구조물 공격으로 바뀌지 않는다 · 샛길도 얕은 목책이라 이동만으로는 못 들어간다 (12-15)', () => {
  const s = createField({ ...plainSetup(7, 1200, false, fortMap(1, true, true)), mvp: true })
  const gate = s.map.pieces.find(p => p.kind === 'gate')!
  const moat = s.map.pieces.find(p => p.kind === 'moat')!
  const q = s.squads.find(q => q.side === 0 && q.grp === 'front')!
  const e = s.squads.find(q => q.side === 1)!
  keepOnly(s, [q, e])
  Object.assign(q, { u: (moat.u0 - 5) * U, v: (gate.v0 + 2) * U })
  Object.assign(e, { manual: 1, goal: null, u: 150 * U, v: 55 * U })
  const hp = s.map.pieces.map(p => p.hp)
  const u = (gate.u1 + 10) * U, v = q.v
  stepField(s, [{ tick: s.tick, g: 0, op: OP_MOVE, u, v }])
  for (let i = 0; i < 55 * P.field.hz && q.u < u - U && s.end === null; i++) stepField(s)
  assert.deepEqual(s.map.pieces.map(p => p.hp), hp, '이동 명령만으로 시설을 치지 않는다')
  assert.ok(q.u < gate.u0 * U, '열린 길이 없으면 성 밖에 머문다 (깨려면 돌파 명령)')
})

test('돌파 명령은 선택한 구간만 깎고, 뒤이어 보낸 이동은 공격을 중단한다', () => {
  const s = createField({ ...plainSetup(7, 1200, false, fortMap(1, true, false)), mvp: true })
  const gate = s.map.pieces.find(p => p.kind === 'gate')!
  const q = s.squads.find(q => q.side === 0 && q.grp === 'front')!
  const e = s.squads.find(q => q.side === 1)!
  keepOnly(s, [q, e])
  Object.assign(q, { u: (gate.u0 - 1) * U, v: gate.v0 * U + U / 2 })
  Object.assign(e, { manual: 1, goal: null, u: 150 * U, v: 55 * U })
  const hp = s.map.pieces.map(p => p.hp)
  stepField(s, [{ tick: s.tick, g: 0, op: OP_BREACH, u: gate.id, v: 0 }])
  for (let i = 0; i < 2 * P.field.hz; i++) stepField(s)
  assert.ok(gate.hp < hp[s.map.pieces.indexOf(gate)]!)
  assert.ok(s.map.pieces.every((p, i) => p === gate || p.hp === hp[i]))
  const left = gate.hp
  stepField(s, [{ tick: s.tick, g: 0, op: OP_MOVE, u: (gate.u0 - 10) * U, v: q.v }])
  for (let i = 0; i < 2 * P.field.hz; i++) stepField(s)
  assert.equal(gate.hp, left, '후퇴시키면 그 틱부터 성문 공격을 멈춘다')
})

test('캠페인 목책의 정문은 일반 보병이 붙어도 몇 초 만에 무너지지 않는다', () => {
  const men = { front: 845, bows: 195, horse: 260 }
  const s = createField(missionSetup({
    key: 'gate-breach', seed: 7, defender: 1, waves: [], weather: {},
    ground: { nodeKind: 'capital', edgeKind: 'field', tags: { palisade: true }, approach: 'march', ambush: 'none', water: false, field: false },
    sides: [
      { men, kinds: { spear: men.front, bow: men.bows, horse: men.horse }, player: true, seen: true, form: 0, F: 0, morale: 900, hero: { id: 'hero', mu: 50 } },
      { men: { front: 500, bows: 160, horse: 0 }, kinds: { spear: 500, bow: 160 }, player: false, seen: true, form: 0, F: 0, morale: 700, hero: { id: 'foe', mu: 50 } },
    ],
  })!)
  const gate = s.map.pieces.find(p => p.kind === 'gate')!
  const firstHp = gate.hp
  let contact = -1
  while (gate.hp > 0 && s.end === null && s.tick < 50 * P.field.hz) {
    const orders = s.tick % (6 * P.field.hz) === 0
      ? ([0, 2, 3, 4] as const).map(g => ({ tick: s.tick, g, op: OP_BREACH, u: gate.id, v: 0 }))
      : []
    stepField(s, orders)
    if (contact < 0 && gate.hp < firstHp) contact = s.tick
  }
  assert.ok(contact >= 0, '진영에서 출발한 군대가 문을 타격한다')
  assert.equal(gate.hp, 0, '정문은 공성 중에 뚫을 수 있어야 한다')
  const seconds = (s.tick - contact) / P.field.hz
  assert.ok(seconds >= 8, `통상 병력의 첫 피해부터 파괴까지 ${seconds}초`)
})

for (const map of ['fort', 'site'] as const) {
  test(`정문 돌파에서 도끼병과 투석기는 일반 병력보다 빠르다 · ${map}`, () => {
    const run = (kind: 'spear' | 'axe', engines: number) => {
      const attacker: LabSide = { front: { kind, men: 780 - engines * P.field.engineCrew }, shield: 380, bows: { kind: 'bow', men: 180 }, horse: 240 }
      const defender: LabSide = { front: { kind: 'spear', men: 460 }, bows: { kind: 'bow', men: 140 }, horse: 0 }
      const s = createField(labSetup({
        ...LAB_DEFAULT, map, foe: 1000, spread: 0, seed: 7, sides: [attacker, defender], engines: [engines, 0],
        ...(map === 'site' ? { ground: { ...PRACTICE_GROUND, palisade: true, moat: true, earthwall: true } } : {}),
      }))
      const gate = s.map.pieces.find(p => p.kind === 'gate')!
      while (gate.hp > 0 && s.end === null && s.tick < 80 * P.field.hz) {
        const orders = s.tick % (6 * P.field.hz) === 0
          ? ([0, 2, 3, 4] as const).map(g => ({ tick: s.tick, g, op: OP_BREACH, u: gate.id, v: 0 }))
          : []
        stepField(s, orders)
      }
      assert.equal(gate.hp, 0, `${kind}·투석기 ${engines}대가 정문에 도달해 돌파한다`)
      if (engines) assert.ok(s.log.events.some(e => e.kind === 'stone' && e.n === 0), '투석기가 정문 돌파 전에 벽을 맞힌다')
      return s.tick
    }
    const regular = run('spear', 0)
    const axes = run('axe', 0)
    const stones = run('spear', 1)
    assert.ok(regular - axes >= 4 * P.field.hz, `정문 돌파 틱: 일반 ${regular}, 도끼 ${axes}`)
    assert.ok(regular - stones >= 4 * P.field.hz, `정문 돌파 틱: 일반 ${regular}, 투석기 ${stones}`)
  })
}
