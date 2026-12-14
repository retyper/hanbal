import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CAST_ACTIONS, castPose, castSwing, castWeapon, type CastActor } from '../src/duel/cast-motion.ts'
import { duelAwakened, duelCast, duelHeroes, duelShared } from '../src/duel/cast-roster.ts'
import { weaponGrab } from '../src/duel/representative-motion.ts'
import { DUEL_WEAPONS } from '../src/duel/weapon-profile.ts'
import { kitOfSprite } from '../src/raid/hero-kit.ts'
import { GEN_OWN, HERO_BUST } from '../src/realm/data/art.ts'
import { AWAKENED_BY_BASE } from '../src/realm/data/awakenedSpritesGenerated.ts'
import { P } from '../src/tune/params.ts'

const realm = new URL('../public/realm/', import.meta.url)
const actors = JSON.parse(readFileSync(new URL('omake/new-cast/motions.json', realm), 'utf8')) as CastActor[]
const regions = ['seorabeol', 'south', 'world', 'mahan', 'jumong', 'yeongnam'].map(name =>
  readFileSync(new URL(`../src/realm/data/regions/${name}.ts`, import.meta.url), 'utf8')).join('\n') +
  readFileSync(new URL('../src/realm/data/heroes-pool.ts', import.meta.url), 'utf8')

test('감상실의 새 장수는 모두 겨루기에 나오고 그림 · 무기 · 초상이 본편과 같다', () => {
  assert.deepEqual([...duelCast, ...duelAwakened, ...duelShared].map(hero => hero.sprite).sort(), actors.map(actor => actor.sprite).sort())
  for (const hero of duelShared) assert.equal(kitOfSprite(hero.sprite), hero.kit)
  for (const hero of duelAwakened) assert.equal(AWAKENED_BY_BASE[hero.sprite.slice(4)], hero.sprite)
  assert.equal(new Set(duelHeroes.map(hero => hero.sprite)).size, duelHeroes.length)
  for (const hero of duelCast) {
    assert.equal(kitOfSprite(hero.sprite), hero.kit, hero.name)
    assert.equal(actors.find(actor => actor.sprite === hero.sprite)!.kit, hero.kit, hero.name)
    assert.equal(GEN_OWN[hero.id], hero.sprite, hero.name)
    assert.equal(HERO_BUST[hero.id], hero.portrait, hero.name)
    assert.ok(existsSync(new URL(`bust-hd/${hero.portrait}.jpg`, realm)), hero.portrait)
    const row = regions.split('\n').find(line => line.includes(`'${hero.id}'`) && line.includes(hero.name) && /\[\s*\d+(,\s*\d+){5}\]/.test(line))
    if (row) assert.equal(Number(/\[\s*(\d+)/.exec(row)?.[1] ?? hero.mu), hero.mu, row)
  }
})

test('평타와 앞잡기의 때리는 칸이 실제 타격 틱에 뜬다', () => {
  for (const actor of actors) {
    const kit = kitOfSprite(actor.sprite.replace(/^aw1-/, '')), weapon = DUEL_WEAPONS[kit], hz = P.duel.hz
    for (const row of [0, 1]) for (const pace of [.6, 1]) {
      const hitAt = 100 + Math.round(weapon.windup * pace * hz), readyAt = hitAt + Math.round(weapon.recovery * pace * hz)
      const swing = { row, since: 100, hitAt, readyAt }
      const shown = Array.from({ length: readyAt - 100 }, (_, i) => castSwing(actor, swing, 100 + i))
      const frames = actor.actions[row ? 'basicB' : 'basicA']
      assert.equal(shown.findIndex(pose => frames[pose.index]!.contact), hitAt - 100, actor.sprite)
      assert.ok(shown.every((pose, i) => i === 0 || pose.index >= shown[i - 1]!.index), actor.sprite)
      assert.equal(shown.at(-1)!.index, frames.length - 1, actor.sprite)
    }
    const beats = weaponGrab(kit).beats
    beats.forEach((beat, strike) => {
      const pose = castPose(actor, 'skill', beat * hz), contacts = actor.actions.skill.flatMap((frame, i) => frame.contact ? [i] : [])
      assert.equal(contacts.length, beats.length, actor.sprite)
      assert.equal(pose.index, contacts[strike], `${actor.sprite} ${strike}`)
    })
  }
})

test('모든 동작의 칸이 있고 쓰러지면 마지막 칸에 머문다', () => {
  for (const actor of actors) {
    for (const action of CAST_ACTIONS) for (const frame of actor.actions[action]) {
      assert.ok(frame.ticks > 0 && existsSync(new URL(frame.source, realm)), `${actor.sprite} ${action}`)
    }
    assert.equal(castPose(actor, 'fall', Infinity).index, actor.actions.fall.length - 1)
    // 부채(고은)만 무기 궤적 대신 바람을 쓴다
    const weapon = castWeapon(actor, 'basicA')
    if (actor.sprite === 'goeun') assert.equal(weapon, null)
    else assert.ok(weapon!.tip.x > 25 && weapon!.tip.y < 0, `${actor.sprite} ${JSON.stringify(weapon)}`)
  }
})
