import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { effectLandmarksText } from '../tools/bake-duel-effect-landmarks.ts'
import { createArena, opponent, stepArena, type Arena, type Side, type Strike } from '../src/duel/arena.ts'
import { basicEffectGeometry, grabEffectGeometry, type EffectView } from '../src/duel/weapon-effect-geometry.ts'
import { representativeGrab } from '../src/duel/representative-motion.ts'
import { duelRepresentatives } from '../src/duel/representative-roster.ts'
import { DUEL_WEAPONS, isRangedWeapon } from '../src/duel/weapon-profile.ts'
import { SPRITE_PX } from '../src/realm/data/spritePx.ts'
import { P } from '../src/tune/params.ts'

const wait = { x: 0, y: 0, attack: false, guard: false }
const face = (n: number) => n < 0 ? -1 : 1
function view(a: Arena, side: Side, attenuation = 1): EffectView {
  const target = opponent(side)
  const place = (who: Side) => ({
    sprite: a.geometry!.sprites[who],
    foot: { x: a[who].x * 8.6, y: 350 + a[who].y * 2 },
    body: SPRITE_PX['gen-' + a.geometry!.sprites[who]]!.bodyPx * attenuation,
  })
  return { attacker: place(side), defender: place(target) }
}
function fixture(sprite: string, side: Side, facing: number) {
  const representative = duelRepresentatives.find(h => h.sprite === sprite)!
  const defender = sprite === 'gaon' ? 'ara' : 'gaon'
  const target = opponent(side)
  const arena = createArena({ seed: 9, tier: 0, muMe: 5, muFoe: 5,
    weapons: { [side]: representative.kit, [target]: defender === 'gaon' ? 'magic' : 'sword' } as Arena['weapons'] },
    undefined, { [side]: representativeGrab(sprite), [target]: representativeGrab(defender) } as Arena['grabMoves'],
    { representative: true, px: true, sprites: { [side]: sprite, [target]: defender } as NonNullable<Arena['geometry']>['sprites'], viewport: { width: 1000, height: 428 } })
  arena[side].x = 50
  arena[target].x = 50 + facing * 9
  arena[side].y = arena[target].y = 26
  arena[side].faceX = facing
  arena[target].faceX = -facing
  arena.nextAttack = Number.MAX_SAFE_INTEGER
  return arena
}

const contactFrames = {
  ara: [12], haebi: [12], sori: [3, 4, 17, 19, 7], haesol: [9], jumong: [12],
  'base-g-38-chopal-palmae': [12], gaon: [12], malgalgi: [12, 13, 14, 15, 16, 17],
}

test('runtime weapon anchors regenerate from the current art points', () => {
  assert.equal(readFileSync(new URL('../src/duel/effect-landmarks.ts', import.meta.url), 'utf8'), effectLandmarksText())
})

for (const hero of duelRepresentatives) {
  test(hero.name + ' basic A/B uses the authentic atlas and mirrors every visual origin', () => {
    const side: Side = 'me'
    const effects = [0, 1].map(row => [-1, 1].map(facing => {
      const arena = fixture(hero.sprite, side, facing)
      arena.t = 20
      const hit: Strike = { target: 'foe', contact: 'hit', damage: 12 }
      const swing = { since: 10, hitAt: 20, readyAt: 40, face: facing, aimX: facing, aimY: 0, row }
      const visual = basicEffectGeometry(arena, side, swing, view(arena, side), hit)!
      assert.ok(visual)
      assert.equal(visual.source, 'raid/basic-' + hero.sprite + '.webp')
      assert.equal(visual.cel, row * 8 + 4)
      assert.equal(visual.kit, hero.kit)
      assert.equal(visual.profile, DUEL_WEAPONS[hero.kit])
      assert.equal(visual.projectile, isRangedWeapon(hero.kit))
      assert.ok(Math.abs(Math.hypot(visual.aim.x, visual.aim.y) - 1) < 1e-9)
      const miss = basicEffectGeometry(arena, side, swing, view(arena, side, .75))!
      assert.ok(miss && Number.isFinite(miss.to.x) && Number.isFinite(miss.to.y))
      if (!miss.projectile) assert.deepEqual(miss.to, miss.weapon)
      return visual
    }))
    assert.notDeepEqual(effects[0]![0]!.weapon, effects[1]![0]!.weapon)
    for (const pair of effects) {
      assert.ok(Math.abs(pair[0]!.from.x + pair[1]!.from.x - 860) < 1e-8)
      assert.ok(Math.abs(pair[0]!.weapon.x + pair[1]!.weapon.x - 860) < 1e-8)
      assert.deepEqual(pair.map(x => face(x.aim.x)), [-face(pair[1]!.aim.x), face(pair[1]!.aim.x)])
    }
  })

  test(hero.name + ' carries every real front-grab beat and its painted frame', () => {
    const beginnings = [-1, 1].map(facing => {
      const side: Side = facing === -1 ? 'foe' : 'me'
      const arena = fixture(hero.sprite, side, facing)
      const grab = representativeGrab(hero.sprite)!
      arena.counter = { kind:'grapple', owner:side, since:arena.t, breaksPosture:false }
      const target = opponent(side)
      const effects = []
      const health = arena[target].hp
      for (let i = 0; i < Math.ceil(grab.duration * P.duel.hz); ++i) {
        for (const strike of stepArena(arena, wait)) {
          if (strike.contact !== 'counterHit') continue
          assert.equal(strike.target, target)
          const effect = grabEffectGeometry(arena, side, view(arena, side), strike)!
          assert.ok(effect)
          assert.equal(effect.kit, hero.kit)
          assert.equal(effect.profile, DUEL_WEAPONS[hero.kit])
          assert.equal(effect.beat, effects.length)
          assert.equal(effect.source, 'raid/ult-' + hero.sprite + '.webp')
          assert.ok(effect.to.y < view(arena, side).defender.foot.y)
          assert.ok(Number.isFinite(effect.aim.x) && Number.isFinite(effect.aim.y))
          effects.push(effect)
        }
      }
      assert.ok(arena[target].hp < health)
      assert.equal(effects.length, grab.beats.length)
      assert.deepEqual(effects.map(e => e.cel), contactFrames[hero.sprite])
      return effects
    })
    for (const [i, left] of beginnings[0]!.entries()) {
      const right = beginnings[1]![i]!
      assert.equal(left.cel, right.cel)
      assert.ok(Math.abs(left.weapon.x + right.weapon.x - 860) < 1e-8)
      assert.equal(left.weapon.y, right.weapon.y)
    }
  })
}

test('simulation blade contact and per-frame recipient location win over approximate surface', () => {
  const arena = fixture('sori', 'me', 1)
  const swing = { since: 10, hitAt: 20, readyAt: 40, face: 1, aimX: 1, aimY: 0, row: 1 }
  arena.t = 20
  const contact = { x: 501.25, y: 289.75 }
  const render = view(arena, 'me')
  render.defender.contact = { x: 515, y: 287 }
  assert.equal(basicEffectGeometry(arena, 'me', swing, render, { target: 'foe', contact: 'hit', damage: 7, point: contact })?.to, contact)
  const result = basicEffectGeometry(arena, 'me', swing, render, { target: 'foe', contact: 'block', damage: 1 })
  assert.equal(result?.to, render.defender.contact)
  assert.equal(result?.cel, 12)
})

test('visual attack directions distinguish downward and rising blade strokes', () => {
  for (const sprite of ['ara', 'haebi']) {
    const arena = fixture(sprite, 'me', 1)
    arena.t = 20
    const swing = { since: 10, hitAt: 20, readyAt: 40, face: 1, aimX: 1, aimY: 0, row: 0 }
    assert.ok(basicEffectGeometry(arena, 'me', swing, view(arena, 'me'))!.aim.y > 0)
    assert.ok(basicEffectGeometry(arena, 'me', { ...swing, row: 1 }, view(arena, 'me'))!.aim.y < 0)
  }
})

test('a projectile starts at the painted release point even when its target is absent', () => {
  for (const hero of ['jumong', 'base-g-38-chopal-palmae', 'gaon']) {
    const a = fixture(hero, 'me', 1)
    a.t = 20
    const swing = { since: 10, hitAt: 20, readyAt: 40, face: 1, aimX: 1, aimY: 0, row: 1 }
    const projected = basicEffectGeometry(a, 'me', swing, view(a, 'me'))!
    assert.ok(projected.from.x > view(a, 'me').attacker.foot.x + 20)
    assert.ok(Math.abs(projected.to.x - projected.from.x - 8.6 * a.reach.me) < 1e-8)
    assert.equal(projected.to.y, projected.from.y)
  }
})

test('Ara strikes with the blade she is drawn holding, never past its reach', () => {
  // 12-14: B's contact cel was redrawn with the sword in the near hand. The blade now
  // lies almost level (y 81 to 74 in the cel) and meets Sori's chest itself at x=616.
  // Her contact cels were pulled back onto the planted foot (A 11 px, B 9 px), so
  // she stands that much closer (x1.38) and the blade meets Sori where it did.
  const cases = [
    { row: 0, tick: 55, attackerX: 483.72, victimX: 630, visible: undefined },
    { row: 1, tick: 84, attackerX: 480.96, victimX: 700, visible: undefined },
    { row: 1, tick: 84, attackerX: 480.96, victimX: 616, visible: { left: 602, top: 177, right: 612, bottom: 183 } },
    { row: 1, tick: 84, attackerX: 480.96, victimX: 640, visible: undefined },
  ]
  for (const sample of cases) {
    const arena = fixture('ara', 'me', 1)
    arena.t = sample.tick
    const attack = { since: sample.tick - 10, hitAt: sample.tick, readyAt: sample.tick + 18, face: 1, aimX: 1, aimY: 0, row: sample.row }
    const render = { attacker: { sprite: 'ara', foot: { x: sample.attackerX, y: 280 }, body: 138 },
      defender: { sprite: 'sori', foot: { x: sample.victimX, y: 280 }, body: 138 } }
    const event: Strike = { target: 'foe', contact: 'hit', damage: 12 }
    const result = basicEffectGeometry(arena, 'me', attack, render, event)!
    const { visible } = sample
    assert.equal(result.contactBasis, visible ? 'edge' : 'body')
    if (visible) {
      const { x, y } = result.to
      assert.ok(x >= visible.left - 1 && x <= visible.right + 1 && y >= visible.top - 1 && y <= visible.bottom + 1,
        JSON.stringify(result.to))
    }
    const mirrored = { attacker: { ...render.attacker, foot: { x: 1000 - sample.attackerX, y: 280 } },
      defender: { ...render.defender, foot: { x: 1000 - sample.victimX, y: 280 } } }
    arena.foe.faceX = 1
    const left = basicEffectGeometry(arena, 'me', { ...attack, face: -1 }, mirrored, event)!
    assert.equal(left.contactBasis, result.contactBasis)
    assert.ok(Math.abs(result.to.x + left.to.x - 1000) < 1e-8)
    assert.ok(Math.abs(result.to.y - left.to.y) < 1e-8)
  }
})

test('a visible blade crossing wins over the sweep, without counting its grip or endpoint beyond the body', () => {
  const arena=fixture('ara','me',1)
  arena.t=20
  const render={attacker:{sprite:'ara',foot:{x:483.72,y:280},body:138},
    defender:{sprite:'sori',foot:{x:592,y:280},body:138}}
  const swing={since:10,hitAt:20,readyAt:39,face:1,aimX:1,aimY:0,row:0}
  const hit: Strike={target:'foe',contact:'hit',damage:12}
  const visual=basicEffectGeometry(arena,'me',swing,render,hit)!
  assert.equal(visual.contactBasis,'edge')
  // The current pixel overlay crosses the thigh first, near (580, 229). The
  // weapon artist marks separate grip, metal base, and tip points.
  assert.ok(Math.abs(visual.to.x-580) < 1 && Math.abs(visual.to.y-229) < 1)
  const metalBase = { x: 483.72 + (149.5 - 83) * 1.38, y: 280 + (111.5 - 150) * 1.38 }
  assert.ok(visual.to.x > metalBase.x && visual.to.x < visual.weapon.x)
  const u = (visual.to.x - metalBase.x) / (visual.weapon.x - metalBase.x)
  assert.ok(Math.abs(metalBase.y + (visual.weapon.y - metalBase.y) * u - visual.to.y) < 1e-9)
  render.defender.foot.x=730
  assert.equal(basicEffectGeometry(arena,'me',swing,render,hit)?.contactBasis,'body')
})
