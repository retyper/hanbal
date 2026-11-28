import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { practiceConfig } from '../../src/field/practice.ts'
import { labSetup } from '../../src/field/scenario.ts'
import { createField } from '../../src/field/sim.ts'
import { readField } from '../../src/field/viewRead.ts'
import { groundSeason, seasonScenery, seasonGatePath } from '../../src/field/viewSeasonGround.ts'

test('봄·장마·눈밭 재질과 식생은 실제 본편 수성 모델에서 계절마다 선택된다', () => {
  const materials = new Set<string>()
  for (const season of ['spring','summer','autumn','winter'] as const) {
    const setup = labSetup({...practiceConfig('earthDef')!, season})
    const model = readField(createField(setup))
    const material = groundSeason(model.season) ?? 'meadow'
    assert.ok(statSync('public/realm/field-riverfort/' + material + '.webp').size > 10000)
    materials.add(material)
    const scenery = seasonScenery(model)
    if (season !== 'autumn') {
      assert.ok(scenery.some(p => p.k === 'oak' || p.k === 'pine'))
      assert.ok(scenery.every(p => Math.abs(p.u-model.seasonalFort!.wall) > 6))
      assert.equal(scenery, seasonScenery(model))
    }
  }
  assert.equal(materials.size,4)
})

test('사계절 중앙 통행로 양끝·해자·중앙 여울이 실제 지형과 맞는다', () => {
  for (const id of ['riverFort','riverFortDef','earthDef']) {
    const m=readField(createField(labSetup({...practiceConfig(id)!,season:'winter'})))
    const path=seasonGatePath(m)
    assert.ok(path[0]!.x<0 && path[path.length-1]!.x>m.mapU)
    for (const p of path) {
      for (const trench of m.pieces.filter(q=>q.kind==='moat')) {
        const dx=Math.max(0,trench.u0-.55-p.x,p.x-trench.u1-.55)
        const dy=Math.max(0,trench.v0-p.y,p.y-trench.v1)
        assert.ok(Math.hypot(dx,dy)>=1.4)
      }
      const river=m.seasonalRiver
      if (river && p.x>=river.lo && p.x<=river.hi) {
        const ford=river.fords[1]!
        assert.ok(p.y>ford[0] && p.y<ford[1])
      }
    }
  }
})
