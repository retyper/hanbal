import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DUEL_ATLASES, LEGACY_ATLAS, arenaAttackFrame, arenaWalkCycleTicks, arenaWalkFrame, fighterMotion, pxAtlas } from '../src/duel/fighter-motion.ts'
import { createArena, stepArena } from '../src/duel/arena.ts'
import { HAEBI_ANIM, P } from '../src/tune/params.ts'
import { DRAWN_IDLE } from '../src/realm/data/drawnIdle.ts'
const atlas = DUEL_ATLASES.aryeong!

test('채택한 작화 대기는 모두 범위 안이고 피격/공격을 가리지 않는다',()=>{
  assert.ok(['aryeong','soseono','heo','gamsil','eomni'].every(key=>DRAWN_IDLE[key]!==undefined))
  for(const [key,layout] of Object.entries(DRAWN_IDLE)){
    const sheet=DUEL_ATLASES[key]!
    assert.equal(sheet.cells,layout.cells)
    assert.equal(new Set(sheet.idle).size,key==='eomni'?2:3)
    for(const t of [0,650,1300,1950]){
      const f=fighterMotion(sheet,{kind:'idle',t0:0},t,false)
      assert.ok(f.frame>=0&&f.frame<sheet.cells);assert.equal(f.dx,0)
    }
    assert.equal(fighterMotion(sheet,{kind:'hit',t0:0},10,false).frame,sheet.hit)
    assert.equal(fighterMotion(sheet,{kind:'attack',t0:0},0,false).frame,sheet.attack[0])
  }
})

test('추가 네 장수는 작화 대기 프레임을 순환하고 피격은 기존 컷을 유지한다',()=>{
  for(const key of ['soseono','heo','gamsil','eomni']){
    const sheet=DUEL_ATLASES[key]!
    const frames=[0,650,1300,1950].map(t=>fighterMotion(sheet,{kind:'idle',t0:0},t,false).frame)
    assert.deepEqual(frames,key==='eomni'?[16,17,16,17]:[16,17,18,17])
    assert.equal(sheet.cells,key==='eomni'?18:19)
    assert.equal(fighterMotion(sheet,{kind:'hit',t0:0},10,false).frame,14)
  }
})

test('알영은 추가 작화 세 컷을 대기 중 순환하고 공격 때 기존 자세로 전환한다',()=>{
  const idle={kind:'idle',t0:0} as const
  assert.deepEqual([0,650,1300,1950,2600].map(t=>fighterMotion(atlas,idle,t,false).frame),[16,17,18,17,16])
  assert.equal(fighterMotion(atlas,{kind:'attack',t0:1000},1000,false).frame,10) // 5 는 내닫는 그림 — 공격에 안 쓴다 (형 12-15)
})

test('빈틈 노출 중에도 피격·방어가 비틀거림보다 먼저 나온다', () => {
  const hit = fighterMotion(atlas, {kind:'hit',t0:100}, 130, true)
  const guard = fighterMotion(atlas, {kind:'guard',t0:100}, 130, true)
  assert.equal(hit.frame, 14); assert.ok(hit.dx < 0)
  assert.equal(guard.frame, 11); assert.ok(Math.abs(guard.dx) < Math.abs(hit.dx))
  for (const kind of ['hit','guard'] as const) {
    const after = fighterMotion(atlas,{kind,t0:100},100+P.duel.fighterHitMs+P.duel.fighterGuardMs,true)
    assert.ok(atlas.stagger.includes(after.frame)); assert.equal(after.dx, 0)
  }
})
test('비틀거림은 두 자세로 바뀌어도 의미 없는 위치 진동이 없다', () => {
  const poses = new Set<number>()
  for(let now=0;now<2000;now+=16){
    const f=fighterMotion(atlas,{kind:'stagger',t0:0},now,true)
    poses.add(f.frame);assert.equal(f.dx,0)
  }
  assert.deepEqual([...poses].sort(),[12,13])
})
test('구형 20칸과 새 16칸의 모든 상태가 범위 안이며 불완전한 창 자세는 선택하지 않는다', () => {
  for(const sheet of [atlas,LEGACY_ATLAS]) for(const kind of ['idle','windup','attack','guard','hit','stagger'] as const)
    for(const rush of [false,true]) for(let now=0;now<1000;now+=16){
      const f=fighterMotion(sheet,{kind,t0:0},now,rush)
      assert.ok(f.frame>=0 && f.frame<sheet.cells)
      if(sheet===atlas) assert.notEqual(f.frame,6)
    }
})
test('결판은 피격·방어와 빈틈보다 우선한다',()=>{
  assert.deepEqual(fighterMotion(atlas,{kind:'guard',t0:0},20,true,'dead'),{frame:15,dx:0})
})

test('일기토 타격 틱에 공격 접촉 칸이 나오고 다음 틱부터 회수한다', () => {
  const sheets = [
    { label: '20칸', atlas: LEGACY_ATLAS, contact: 15, first: 12, last: 17 },
    { label: '범 덧 띠', atlas: pxAtlas('beom'), contact: 29, first: 26, last: 33 },
    { label: '알영 전용', atlas: DUEL_ATLASES.aryeong!, contact: 8, first: 10, last: 0 },
  ]
  for (const { label, atlas, contact, first, last } of sheets) {
    const fight = createArena({ seed: 7, muMe: 5, muFoe: 5, tier: 1 })
    fight.me.x = 46
    fight.foe.x = 54
    fight.foe.readyAt = 999
    const attacks = {x:0,y:0,attack:true,guard:false}
    stepArena(fight, attacks)
    const clock = fight.me
    const pose = (tick: number): number => arenaAttackFrame(atlas, tick, clock.since, clock.hitAt, clock.readyAt)
    let hit: ReturnType<typeof stepArena> = []
    while (fight.t < clock.hitAt) hit = stepArena(fight, { ...attacks, attack:false })
    assert.ok(hit.some(event => event.target === 'foe' && event.contact === 'hit'), label)
    assert.notEqual(pose(clock.hitAt - 1), contact, label)
    assert.equal(pose(clock.hitAt), contact, label)
    assert.equal(pose(clock.since), first, label)
    assert.equal(pose(clock.readyAt - 1), last, label)
  }
})

test('작화가 있는 공격은 명중과 헛침의 회수 박자가 다르고 피격도 두 자세를 쓴다', () => {
  const sheet = pxAtlas('beom')
  const [start, contact, ready] = [10, 25, 44]
  assert.equal(arenaAttackFrame(sheet, contact, start, contact, ready, false), 29)
  assert.equal(arenaAttackFrame(sheet, contact + 2, start, contact, ready, false), 30)
  assert.equal(arenaAttackFrame(sheet, contact + 2, start, contact, ready, true), 29)
  assert.equal(arenaAttackFrame(sheet, ready - 1, start, contact, ready, false), 33)
  const hit = { kind: 'hit', t0: 0 } as const
  assert.equal(fighterMotion(sheet, hit, 0, false).frame, 34)
  assert.equal(fighterMotion(sheet, hit, HAEBI_ANIM.hurtSnap * 1000 + 1, false).frame, 35)
  assert.equal(fighterMotion(pxAtlas('beom', false), hit, 0, false).frame, 18)
})

test('덧 띠를 받기 전에는 없는 공격 칸을 사용하지 않는다', () => {
  const full = pxAtlas('beom')
  const loading = pxAtlas('beom', false)
  assert.ok(full.plan?.attack?.cells.some(cell => cell >= 20))
  assert.equal(loading.plan?.attack, undefined)
})

test('각성 소서노의 도트 걷기는 발의 이동 거리에 따라 각 칸을 유지한다', () => {
  const expected = [6, 3, 4, 6, 4, 6, 5, 6]
  for (const sheet of [pxAtlas('aw1-soseono'), pxAtlas('aw1-soseono', false, false)]) {
    const total = expected.reduce((sum, ticks) => sum + ticks, 0)
    assert.equal(arenaWalkCycleTicks(sheet), total)
    const first = expected.flatMap((ticks, index) => Array<number>(ticks).fill(4 + index))
    assert.deepEqual(Array.from({ length: 2 * total }, (_, tick) => arenaWalkFrame(sheet, tick)), [...first, ...first])
  }
})

test('도트 전용 걷기 박자는 Hz를 바꿔도 한 바퀴를 유지하고 다른 띠에 퍼지지 않는다', () => {
  const awakened = pxAtlas('aw1-soseono')
  for (const [hz, expected] of [
    [30, [3, 2, 2, 3, 2, 3, 2, 3]],
    [120, [12, 6, 8, 12, 8, 12, 10, 12]],
  ] as const) {
    const poses = expected.flatMap((ticks, index) => Array<number>(ticks).fill(4 + index))
    assert.equal(arenaWalkCycleTicks(awakened, hz), poses.length)
    assert.deepEqual(Array.from({ length: poses.length }, (_, tick) => arenaWalkFrame(awakened, tick, hz)), poses)
    assert.equal(arenaWalkFrame(awakened, poses.length, hz), 4)
  }
  for (const [atlas, first, count] of [
    [pxAtlas('soseono'), 4, 8], [pxAtlas('jumong'), 4, 8],
    [DUEL_ATLASES['aw1-soseono']!, 3, 6], [DUEL_ATLASES.soseono!, 1, 4],
    [LEGACY_ATLAS, 4, 8],
  ] as const) {
    assert.equal(arenaWalkCycleTicks(atlas, 60), Math.ceil(count * 5.7))
    for (let tick = 0; tick < 150; tick++)
      assert.equal(arenaWalkFrame(atlas, tick, 60), first + Math.floor(tick / 5.7) % count)
  }
})

test('겨루기 띠마다 칸 수가 그림 폭과 맞는다 — 어긋나면 걸을 때 옆 칸 사람이 보인다 (형 12-15 금바위)', async () => {
  const { openSync, readSync, closeSync, readdirSync, existsSync } = await import('node:fs')
  const { usesMainDuelStrip } = await import('../src/duel/sprite-source.ts')
  const width = (path: string): number => { const fd = openSync(path, 'r'), b = Buffer.alloc(24); readSync(fd, b, 0, 24, 0); closeSync(fd); return b.readUInt32BE(16) }
  const bad: string[] = []
  for (const f of readdirSync('public/realm/duel/sprites')) {
    const name = /^gen-(.+)\.png$/.exec(f)?.[1]
    if (name === undefined || usesMainDuelStrip(name)) continue
    const w = width(`public/realm/duel/sprites/${f}`), cells = (DUEL_ATLASES[name] ?? LEGACY_ATLAS).cells
    if (w % cells !== 0) bad.push(`${name} ${w}/${cells}`)
  }
  assert.deepEqual(bad, [])
  // 새로 그린 장수는 겨루기에서도 새 그림이다
  assert.deepEqual(readdirSync('public/realm/omake/new-cast').filter((n) => existsSync(`public/realm/duel/sprites/gen-${n}.png`) && existsSync(`public/realm/anim-px/gen-${n}.png`) && !usesMainDuelStrip(n)), [])
})

test('겨루기 띠는 걷는 칸과 치는 칸이 겹치지 않고 · 공격은 내닫는 그림으로 시작하지 않는다 (형 12-15 신지 큰돌)', () => {
  for (const [key, atlas] of Object.entries(DUEL_ATLASES)) {
    const walk = new Set(Array.from({ length: 600 }, (_, tick) => arenaWalkFrame(atlas, tick)))
    for (const cell of atlas.attack) if (cell > 0) assert.ok(!walk.has(cell), `${key} 걷기에 공격 칸 ${cell}`)
    for (const cell of [atlas.hit, atlas.dead, ...atlas.guard]) if (cell > 0) assert.ok(!walk.has(cell), `${key} 걷기에 ${cell}`)
    const dash = atlas.walk?.[0] === 1 ? 5 : atlas.walk?.[0] === 3 ? 9 : -1
    assert.ok(!atlas.attack.includes(dash), `${key} 공격에 내닫는 칸`)
  }
})
