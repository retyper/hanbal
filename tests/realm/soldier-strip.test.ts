import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { SOL_ANIM_AR, SOL_BODY } from '../../src/realm/data/art.ts'
import { plainKind } from '../../src/realm/data/iron-art.ts'
import { soldierBox, soldierFiles, soldierKey, soldierKits, type SoldierSpec } from '../../src/ui/realm/soldier-strip.ts'

const DIR = 'public/realm/anim-px/field-units'
const SPECS = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')) as Record<string, SoldierSpec>
const SEVEN = ['spear', 'shield', 'bow', 'crossbow', 'pike', 'horse', 'militia']

test('일곱 병종은 새 그림과 물들임 자리만 받고 옛 띠는 안 받는다', () => {
  for (const f of soldierFiles(SPECS, SEVEN)) {
    assert.match(f, /^anim-px\/field-units\//)
    assert.ok(existsSync(`public/realm/${f}`), f)
  }
  assert.equal(soldierFiles(SPECS, SEVEN).length, 14)
})

test('표에 없는 병종은 옛 띠 · manifest 줄이 생기면 저절로 새 그림', () => {
  const { axe: _axe, ...without } = SPECS
  assert.deepEqual(soldierFiles(without, ['axe']), ['anim-px/axe.png'])
  assert.deepEqual(soldierFiles({ ...without, axe: SPECS['spear']! }, ['axe']), ['anim-px/field-units/axe.png', 'anim-px/field-units/axe-mask.png'])
})

test('새 칸은 옛 말과 같은 키로, 같은 발 줄에 앉는다', () => {
  for (const [k, s] of Object.entries(SPECS)) {
    const b = soldierBox(plainKind(k), s, [0, s.cell[0]]) // 철갑 띠도 본 병종의 크기 표로 놓인다
    const perPx = b.height / 100 / s.cell[1]
    assert.ok(Math.abs(s.bodyPx * perPx - SOL_BODY[plainKind(k)]!) < 1e-9, `${k} 키`)
    assert.ok(Math.abs(b.bottom / 100 + (s.cell[1] - s.feet) * perPx - 2 / 128) < 1e-9, `${k} 발`)
    assert.ok(Math.abs(b.left + b.width / 2 - 50) < 1e-9, `${k} 가운데`)
    assert.ok(Math.abs(b.width / 100 * SOL_ANIM_AR[plainKind(k)]! / (b.height / 100) - s.cell[0] / s.cell[1]) < 1e-9, `${k} 가로세로 비`)
  }
})

test('두 편의 옷 빛이 다르면 그림도 따로', () => {
  const [us, foe] = soldierKits('baekje', 'mokji')
  assert.notEqual(soldierKey('spear', us, ''), soldierKey('spear', foe, ''))
  assert.match(soldierKey('spear', us, ''), /^spear-[0-9a-f]{12}$/)
})

test('카드 전투 · 스플래시 · 열전 코드는 옛 병졸 그림을 바로 부르지 않는다', () => {
  const raid = readdirSync('src/raid').filter((f) => f.endsWith('.ts')).map((f) => join('src/raid', f))
  const old = new RegExp(`anim(?:2|-px)?/(?:${SEVEN.join('|')})(?:-x|-hold)?\\.png`)
  for (const f of ['src/ui/realm/battlefield.ts', 'src/ui/realm/battle-strikes.ts', 'src/realm-main.ts', 'src/raid-main.ts', ...raid]) {
    const s = readFileSync(f, 'utf8')
    assert.doesNotMatch(s, old, f)
    assert.doesNotMatch(s, /anim-px\/\$\{k\}\.png/, f)
  }
})
