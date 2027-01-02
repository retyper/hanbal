import test from 'node:test'
import assert from 'node:assert/strict'
import { battleColors, battleNations, moraleFill } from '../../src/field/viewLivery.ts'
import { nationKit, deltaE, luminance } from '../../src/ui/realm/kitcolor.ts'
import { P } from '../../src/tune/params.ts'

test('사벌국 보조색이 걸려도 양쪽 사기 막대는 바탕과 구분된다', () => {
  const [, away] = battleColors(['miri', 'sabeol'])
  assert.equal(away.c, nationKit('sabeol').c2)
  for (const color of [away.c, nationKit('sabeol').c, '#000000', '#ffffff']) {
    const fill = moraleFill(color)
    assert.ok((luminance(fill) + 0.05) / (luminance('#111511') + 0.05) >= 4.5, fill)
  }
  assert.equal(moraleFill('#5f9ea0'), '#5f9ea0')
})

test('the field reads the saved player and the opposing army or site owner', () => {
  const realm = { player: 'saro', nodes: { home: { owner: 'saro' }, foreign: { owner: 'goguryeo' } },
    armies: { a: { faction: 'anya', march: { from: 'foreign', to: 'home' } } } }
  assert.deepEqual(battleNations(realm, 'foreign', 'home', false), ['saro', 'goguryeo'])
  assert.deepEqual(battleNations(realm, 'home', 'foreign', true), ['saro', 'anya'])
  assert.deepEqual(battleNations(null, null, null, false), ['anya', 'bullae'])
  assert.deepEqual(battleNations({ ...realm, armies: {} }, 'home', null, true), ['saro', null])
})

test('army uniforms keep the national pair and can use an away strip for similar home colors', () => {
  const [home, away] = battleColors(['anya', 'bullae'])
  const kit = nationKit('anya'), other = nationKit('bullae')
  assert.deepEqual(new Set([home.c, home.c2]), new Set([kit.c, kit.c2]))
  assert.deepEqual(new Set([away.c, away.c2]), new Set([other.c, other.c2]))
  assert.equal(away.c, other.c2, 'the two warm practice strips need the blue visiting shirt at minimap scale')
  const close = battleColors(['anya','anya'])
  assert.ok(deltaE(close[0].c, close[1].c) >= P.realm.kitMainFar)
  assert.equal(close[0].c, kit.c)
  assert.equal(close[1].c, kit.c2)
})
