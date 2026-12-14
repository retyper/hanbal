// 사람 수 눈금 (i18n/heads.ts) — 병사·집이 들어가는 글이 빠짐없이 표에 있나 · 장수 수는 안 커지나
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ko } from '../src/i18n/ko.ts'
import { tIn } from '../src/i18n/index.ts'
import { BY_HAND, HOMES, MEN, PERSON, headVars, homes, men, menN } from '../src/i18n/heads.ts'

test('「{n}명」·「{n}집」·「{n}가구」가 든 글은 모두 병사 · 집 · 낱사람 가운데 하나로 적혀 있다', () => {
  const missing: string[] = []
  for (const [key, msg] of Object.entries(ko)) {
    for (const m of msg.matchAll(/\{(\w+)(?:\|[^}]*)?\}(?:<\/b>)?\s*(명|가구|집|채)(?!우)/g)) {
      const known = PERSON.has(key) || BY_HAND.has(key) || MEN[key]?.includes(m[1]!) || HOMES[key]?.includes(m[1]!)
      if (!known) missing.push(`${key} {${m[1]}} ${msg}`)
    }
  }
  assert.deepEqual(missing, [])
})

test('표의 키와 자리표는 실제 글에 있다 (두 말 다)', () => {
  for (const t of [MEN, HOMES]) for (const [key, vars] of Object.entries(t)) {
    const msg = (ko as Record<string, string>)[key]
    assert.ok(msg !== undefined, key)
    for (const v of vars) assert.ok(new RegExp(`\\{${v}[|}]`).test(msg), `${key} {${v}}`)
  }
})

test('판의 수를 그대로 넘기면 화면에는 키운 수 · 한 번만', () => {
  assert.equal(tIn('ko', 'gear.men', { n: 640 }), `군사 ${menN(640)}명`)
  assert.equal(tIn('ko', 'gear.men', { n: '1,240' }), `군사 ${menN(1240)}명`)
  assert.equal(tIn('ko', 'todo.idle', { n: 3 }), tIn('ko', 'todo.idle', { n: '3' }), '장수 수는 그대로')
  assert.ok(tIn('ko', 'todo.idle', { n: 3 }).includes('3명'))
  assert.deepEqual(headVars('node.status', { hh: 100, n: 10, men: 20 }), { hh: homes(100).toLocaleString('ko-KR'), n: String(men(10)), men: String(men(20)) })
  assert.equal(headVars('hero.fxMilitia', { n: '-8' })!.n, `-${men(8)}`, '부호는 남는다')
})
