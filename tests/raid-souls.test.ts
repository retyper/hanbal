// 12-15 형 「혼 셋을 얻어 아무 장수에게나 끼우고 · 각성 전까지 빼고 끼고 · 셋이면 각성 · 각성하면 혼이 사라진다 · 3개 잡고 1명 각성」
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOULS_KEY, loadSouls, gainSoul, equipSoul, unequipSoul, freeSouls, soulsFull, saveSouls } from '../src/raid/souls.ts'
import { AWAKENING_KEY, startSoulEra, awakenWithSouls, readHeroAwakening } from '../src/ui/realm/awakening-store.ts'

class Mem { data = new Map<string, string>(); getItem(k: string) { return this.data.get(k) ?? null } setItem(k: string, v: string) { this.data.set(k, v) } removeItem(k: string) { this.data.delete(k) } }

test('두목마다 그 판의 혼 하나 · 세 판 밖은 없음', () => {
  const s = loadSouls(new Mem())
  assert.equal(gainSoul(s, 'forest'), 'forest'); assert.equal(gainSoul(s, 'snow'), null)
  assert.deepEqual(s.have, { forest: 1, ford: 0, palisade: 0 })
})
test('남은 혼만 끼우고 · 한 장수 한 홈에 하나 · 빼면 돌아온다', () => {
  const s = loadSouls(new Mem()); gainSoul(s, 'forest')
  assert.ok(equipSoul(s, 'guya-1', 'forest')); assert.equal(freeSouls(s, 'forest'), 0)
  assert.ok(!equipSoul(s, 'anya-1', 'forest'), '남은 것이 없다'); assert.ok(!equipSoul(s, 'guya-1', 'forest'), '같은 홈 둘은 안 된다')
  assert.ok(unequipSoul(s, 'guya-1', 'forest')); assert.equal(freeSouls(s, 'forest'), 1)
  assert.ok(equipSoul(s, 'anya-1', 'forest'))
})
test('셋이 차야 각성하고, 각성하면 끼운 셋이 사라진다', () => {
  const kv = new Mem(); assert.ok(startSoulEra(kv))
  const s = loadSouls(kv); for (const k of ['forest', 'ford', 'palisade', 'forest'] as const) gainSoul(s, k)
  equipSoul(s, 'guya-1', 'forest'); equipSoul(s, 'guya-1', 'ford'); saveSouls(kv, s)
  assert.equal(awakenWithSouls(kv, 'guya-1').ok, false); assert.equal(readHeroAwakening(kv, 'guya-1').permanentAwake, false)
  const t = loadSouls(kv); equipSoul(t, 'guya-1', 'palisade'); assert.ok(soulsFull(t, 'guya-1')); saveSouls(kv, t)
  assert.equal(awakenWithSouls(kv, 'guya-1').ok, true)
  assert.equal(readHeroAwakening(kv, 'guya-1').permanentAwake, true)
  const after = loadSouls(kv); assert.deepEqual(after.have, { forest: 1, ford: 0, palisade: 0 }); assert.equal(after.equip['guya-1'], undefined)
})
test('혼 시대를 열 때: 다 깬 장수는 각성이 남고 · 반쯤 깬 장수는 깬 만큼 혼이 끼워진 채 · 그 뒤 세 판을 다 깨도 저절로 각성하지 않는다', () => {
  const kv = new Mem()
  kv.setItem('hanbal.raid.meta', JSON.stringify({ heroes: { 'guya-1': ['forest', 'ford', 'palisade'], 'anya-1': ['forest', 'ford'] } }))
  assert.equal(readHeroAwakening(kv, 'guya-1').permanentAwake, true, '옛 규칙 각성')
  assert.ok(startSoulEra(kv))
  assert.ok(kv.getItem(AWAKENING_KEY)?.includes('"unlocked":true'))
  assert.equal(readHeroAwakening(kv, 'guya-1').permanentAwake, true, '각성이 풀리지 않는다')
  const s = loadSouls(kv); assert.deepEqual(s.equip['anya-1'], ['forest', 'ford']); assert.deepEqual(s.have, { forest: 1, ford: 1, palisade: 0 }); assert.equal(s.equip['guya-1'], undefined)
  kv.setItem('hanbal.raid.meta', JSON.stringify({ heroes: { 'guya-1': ['forest', 'ford', 'palisade'], 'anya-1': ['forest', 'ford', 'palisade'] } }))
  assert.equal(readHeroAwakening(kv, 'anya-1').permanentAwake, false, '혼 시대엔 세 판 기록만으로 각성하지 않는다')
  assert.ok(kv.getItem(SOULS_KEY) !== null)
  assert.ok(startSoulEra(kv)); assert.deepEqual(loadSouls(kv).equip['anya-1'], ['forest', 'ford'], '두 번 열어도 그대로')
})
