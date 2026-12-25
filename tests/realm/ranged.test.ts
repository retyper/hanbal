/** 전장의 원거리 장수 표 = 그림의 무기 (realm/ranged.ts · 형 12-25) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kitOfSprite } from '../../src/raid/hero-kit.ts'
import { generalSprite } from '../../src/realm/data/art.ts'
import { HERO_POOL } from '../../src/realm/data/heroes-pool.ts'
import { REGION_IDS, regionNations, startRegion } from '../../src/realm/data/regions/index.ts'
import { farKitOf } from '../../src/realm/ranged.ts'
import type { Hero } from '../../src/realm/types.ts'

test('활 · 돌팔매 · 방울을 든 장수는 모두 전장에서 멀리 쏜다', () => {
  const all = new Map<string, Hero>(HERO_POOL.map((h) => [h.id, h]))
  for (const g of REGION_IDS) for (const f of regionNations(g)) for (const h of Object.values(startRegion(g, 1, f).heroes)) all.set(h.id, h)
  const base = HERO_POOL[0]!
  for (const look of ['g', 'w'] as const) for (const traits of [['archer'], ['farmer']] as const) for (const id of ['kid-1', 'clan-1']) all.set(id + look + traits, { ...base, id: `${id}-${look}`, look, traits: traits as unknown as Hero['traits'] })
  let far = 0
  for (const h of all.values()) {
    const kit = kitOfSprite(generalSprite({ ...h, ascended: false })), want = kit === 'bow' || kit === 'sling' || kit === 'magic' ? kit : undefined
    assert.equal(farKitOf(h), want, `${h.id} ${h.name}`)
    if (want) far++
  }
  assert.ok(far > 30)
})
