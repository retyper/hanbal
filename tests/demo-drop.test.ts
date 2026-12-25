/** 체험판에서 빼는 그림 — 체험판 판에 나올 수 있는 장수의 것은 하나도 빼지 않는다 (desktop/demo-drop.mjs · 형 12-25) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// @ts-expect-error 스팀 빌드 도구 (mjs · 타입 없음)
import { artSets, FIELD_DEFAULTS, ownerOf } from '../desktop/demo-drop.mjs'
import { aiOrders, decide } from '../src/realm/ai.ts'
import { generalSprite, HERO_BUST } from '../src/realm/data/art.ts'
import { startRegion } from '../src/realm/data/regions/index.ts'
import { DEMO_REGIONS } from '../src/realm/edition.ts'
import { advance } from '../src/realm/season.ts'

const { keep, all } = artSets() as { keep: Set<string>; all: Set<string> }
const owner = ownerOf as (name: string, all: Set<string>) => string | null

test('파일 이름에서 장수를 가린다', () => {
  assert.equal(owner('gen-mdallae-x.png', all), 'mdallae')
  assert.equal(owner('victory_aw_g-09-farmer-conscript.jpg', all), 'g-09-farmer-conscript')
  assert.equal(owner('bandit-club.png', all), null)
  assert.equal(owner('gen-g-spear.png', all), null, '두루 쓰는 띠는 남긴다')
  const field = readFileSync('src/field/viewArt.ts', 'utf8') + readFileSync('src/field-main.ts', 'utf8')
  const used = [...field.matchAll(/DEFAULT_HERO = 'gen-([a-z0-9-]+)'|HERO_KEY_OURS = '([a-z0-9-]+)'|\?\? '([a-z0-9-]+)'$/gm)].map((m) => m[1] ?? m[2] ?? m[3]).filter((k) => k !== undefined && all.has(k))
  assert.ok(used.length >= 2 && used.every((k) => (FIELD_DEFAULTS as string[]).includes(k!)), `전장 기본 띠 ${used}`)
  assert.ok(keep.size > 60 && all.size > keep.size * 2)
})

test('체험판 판을 돌려 나온 장수는 모두 남기는 쪽이다', () => {
  for (const region of DEMO_REGIONS) for (let seed = 1; seed <= 6; seed++) {
    let r = startRegion(region as 'mahan', seed, 'baekje')
    for (let t = 0; t < 30 && r.outcome == null; t++) {
      for (const h of [...Object.values(r.heroes), ...(r.wanderers ?? []).map((w) => w.hero)]) for (const k of [HERO_BUST[h.id], generalSprite(h), generalSprite({ ...h, ascended: true })]) {
        if (k !== undefined && all.has(k)) assert.ok(keep.has(k), `${region} ${seed}: ${h.id} ${k}`)
      }
      r = advance(r, [...decide(r, 'baekje', 'cautious'), ...aiOrders(r)]).next
    }
  }
})
