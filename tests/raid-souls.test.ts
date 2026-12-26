// 12-15 형 「혼 셋을 얻어 아무 장수에게나 끼우고 · 각성 전까지 빼고 끼고 · 셋이면 각성 · 각성하면 혼이 사라진다 · 3개 잡고 1명 각성」
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOULS_KEY, loadSouls, gainSoul, equipSoul, unequipSoul, freeSouls, soulsFull, saveSouls } from '../src/raid/souls.ts'
import { AWAKENING_KEY, startSoulEra, awakenWithSouls, readHeroAwakening } from '../src/ui/realm/awakening-store.ts'
import { mountSoulRow, soulSounds } from '../src/raid/soul-row.ts'
import { HAEBI_SOUL_VIEW as V } from '../src/tune/params.ts'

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

/** 혼 줄이 만지는 만큼만 흉내 낸 화면 — 그린 글에서 홈을 읽어 두고 눌러 본다 */
function fakeRow() {
  const el = (kind = '') => {
    const cls = new Set<string>()
    return { dataset: { kind, tip: '' }, textContent: '', offsetWidth: 0, onclick: null as ((e: object) => void) | null, cls, classList: { add: (c: string) => { cls.add(c) }, remove: (c: string) => { cls.delete(c) } }, focus() {}, remove() {} }
  }
  let slots: ReturnType<typeof el>[] = [], parts: Record<string, ReturnType<typeof el>> = {}
  const host = {
    set innerHTML(html: string) { slots = [...html.matchAll(/class="soul-slot[^>]*?data-kind="(\w+)"/g)].map(m => el(m[1])); parts = { '.soul-tip': el(), '.soul-awaken': el(), '.soul-row': el() } },
    querySelector: (q: string) => parts[q] ?? slots.find(s => q.includes(`"${s.dataset.kind}"`)) ?? null,
    querySelectorAll: () => slots,
  }
  const ask: Record<string, ReturnType<typeof el>> = { 'soul-ask': el(), 'soul-no': el(), 'soul-yes': el() }
  Object.assign(globalThis, { document: { getElementById: (id: string) => ask[id], body: { insertAdjacentHTML() {} } }, window: { setTimeout: (f: () => void) => { f() } } })
  return { host: host as unknown as HTMLElement, press: (q: string) => (parts[q] ?? ask[q] ?? slots.find(s => s.dataset.kind === q))!.onclick!({}), awakenPopped: () => parts['.soul-awaken']!.cls.has('pop') }
}
test('혼 홈의 순간마다 소리가 한 번씩: 끼움 · 셋째 · 빼기 · 안 되는 손길 · 각성 (12-26 점검 59)', () => {
  const kv = new Mem(); assert.ok(startSoulEra(kv))
  const s = loadSouls(kv); gainSoul(s, 'forest'); gainSoul(s, 'ford'); saveSouls(kv, s)
  const row = fakeRow(), heard: string[] = []
  const press = (q: string) => { heard.length = 0; row.press(q); return heard.join(' ') }
  mountSoulRow(row.host, { art: '/', hero: 'guya-1', name: '해비', lang: 'ko', kv, awaken: () => awakenWithSouls(kv, 'guya-1'), done: () => { heard.push('done') }, cue: (c, n) => { heard.push(c + n) } })
  assert.equal(press('forest'), 'set1')
  assert.equal(press('palisade'), 'no1', '가지지 않은 혼')
  assert.equal(press('.soul-awaken'), 'no1', '셋이 안 찼다')
  assert.equal(press('ford'), 'set2')
  assert.equal(press('ford'), 'tap1', '빼기')
  assert.equal(press('ford'), 'set2'); assert.ok(!row.awakenPopped())
  const more = loadSouls(kv); gainSoul(more, 'palisade'); saveSouls(kv, more)
  assert.equal(press('palisade'), 'full3'); assert.ok(row.awakenPopped(), '각성 단추가 튀어나온다')
  assert.equal(press('.soul-awaken'), 'tap3', '묻는 창')
  assert.equal(press('soul-no'), 'tap3')
  assert.equal(press('soul-yes'), 'wake0 done')
  assert.equal(readHeroAwakening(kv, 'guya-1').permanentAwake, true)
})
test('혼 소리의 결: 끼울 때마다 높아지고 · 셋째엔 큰 소리가 얹히고 · 각성은 차오른 뒤 보석이 모일 때 터진다', () => {
  const one = [1, 2, 3].map(n => soulSounds('set', n)[0]!)
  assert.deepEqual(one.map(p => p.slot), ['dex_new', 'dex_new', 'dex_new'])
  assert.ok(one[0]!.rate < one[1]!.rate && one[1]!.rate < one[2]!.rate)
  assert.deepEqual(soulSounds('full', 3).map(p => p.slot), ['dex_new', 'ax_flash'])
  const [rise, flash] = soulSounds('wake', 0)
  assert.equal(rise!.slot, 'ax_rise'); assert.ok(rise!.from > 0 && rise!.dur > 0)
  assert.equal(flash!.slot, 'ax_flash'); assert.ok(flash!.at > 0 && flash!.at <= rise!.dur && flash!.at * 1000 < V.burstMs)
  assert.deepEqual([...soulSounds('tap', 1), ...soulSounds('no', 1)], [], '엽전 소리는 장터 것을 쓴다')
})
