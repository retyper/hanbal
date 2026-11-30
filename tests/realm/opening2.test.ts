/**
 * 새 오프닝 v5 의 장면표 (src/ui/realm/opening-score.ts · 콘티 docs/realm/OPENING-STORYBOARD.md).
 * 숏이 빈틈·겹침 없이 0~63.75초를 덮는가 · 경계가 모두 박인가 · 빛이 78 인가 · 자막 키가 한국어·영어에 다 있는가 ·
 * 자리 채움 그림·소리 파일이 실제로 있는가.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { SHOTS, SND, SILENT, TOTAL_BEATS, HAVE, VOICE, V5_DIR, LIGHTS_TOTAL, DRONE, VARY, MUSIC, MUSIC_FILES, beatSec, cueTiming, isMusic, droneEdges, droneOn, fireSpots, hitBeats, shotAt, silentBeat, vary } from '../../src/ui/realm/opening-score.ts'
import { P } from '../../src/tune/params.ts'
import { ko } from '../../src/i18n/ko.ts'
import { en } from '../../src/i18n/en.ts'
import { WORLD_DATA, worldGeo } from '../../src/realm/data/regions/world.ts'
import { WORLD_GEO } from '../../src/realm/data/regions/world-geo.ts'
import { flagIcon } from '../../src/realm/data/art.ts'

const PUB = 'public/realm/'

test('스물네 숏이 0~63.75초를 빈틈·겹침 없이 덮고 경계는 모두 박(정수)이다', () => {
  assert.equal(SHOTS.length, 24)
  assert.equal(SHOTS[0]!.b0, 0)
  for (let i = 0; i < SHOTS.length; i++) {
    const s = SHOTS[i]!
    assert.ok(Number.isInteger(s.b0) && Number.isInteger(s.b1), `${s.id} 경계가 박이 아니다`)
    assert.ok(s.b1 > s.b0, `${s.id} 길이가 0 이하`)
    if (i > 0) assert.equal(s.b0, SHOTS[i - 1]!.b1, `${SHOTS[i - 1]!.id} → ${s.id} 사이 빈틈·겹침`)
  }
  assert.equal(P.opening2.bpm, 80)
  assert.equal(TOTAL_BEATS * beatSec(P.opening2.bpm), 63.75)
  assert.equal(new Set(SHOTS.map((s) => s.id)).size, 24, '숏 이름이 겹친다')
  assert.equal(shotAt(0), 0)
  assert.equal(shotAt(TOTAL_BEATS - 0.01), 23)
  assert.equal(shotAt(TOTAL_BEATS), -1)
})

test('콘티의 초가 그대로다 (주요 박)', () => {
  const sec = (id: string): [number, number] => { const s = SHOTS.find((x) => x.id === id)!; const b = beatSec(80); return [s.b0 * b, s.b1 * b] }
  assert.deepEqual(sec('H2'), [0.75, 3.75])
  assert.deepEqual(sec('M1'), [4.5, 8.25])
  assert.deepEqual(sec('M3'), [14.25, 18.75])
  assert.deepEqual(sec('M5b'), [29.25, 33])
  assert.deepEqual(sec('M4c'), [24.75, 27])
  assert.deepEqual(sec('M6'), [33, 39])
  assert.deepEqual(sec('8b'), [44.25, 48.75])
  assert.deepEqual(sec('9c'), [54, 55.5])
  assert.deepEqual(sec('10'), [55.5, 60.75])
  assert.deepEqual(sec('L2'), [61.5, 63.75])
  const b = beatSec(80)
  assert.equal(SHOTS.find((s) => s.id === 'M4c')!.flash![0]! * b, 26.25)
  assert.equal(SHOTS.find((s) => s.id === 'M6')!.lightAt! * b, 34.5)
  assert.equal(SHOTS.find((s) => s.id === 'M6')!.fireAt! * b, 37.5)
  assert.equal(SHOTS.find((s) => s.id === '10')!.unifyAt! * b, 58.5)
  assert.deepEqual(SHOTS.find((s) => s.id === '9a')!.at!.map((x) => x * b), [50.25, 51, 51.75])
})

test('숏 안의 신호(자막·소리·섬광·밀기·켜짐)는 그 숏 안에 있고 반 박 격자 위다', () => {
  for (const s of SHOTS) {
    const ats = [...(s.cap ?? []).map((p) => p.at), ...(s.cues ?? []).map((c) => c.at), ...(s.flash ?? []), ...(s.push ?? []), ...(s.at ?? []), s.lightAt, s.fireAt, s.unifyAt].filter((x): x is number => x !== undefined)
    for (const a of ats) {
      assert.ok(a >= s.b0 && a < s.b1, `${s.id} 의 신호 ${a} 가 숏 밖`)
      assert.ok(Number.isInteger(a * 2), `${s.id} 의 신호 ${a} 가 반 박 격자 밖`)
    }
  }
  for (const [a, b] of SILENT) assert.ok(Number.isInteger(a) && Number.isInteger(b) && b > a)
})

test('자막 키가 한국어·영어에 다 있고 긴 줄표가 없다', () => {
  const keys = SHOTS.flatMap((s) => (s.cap ?? []).map((p) => p.key))
  assert.ok(keys.length >= 17)
  for (const k of keys) {
    assert.ok(typeof ko[k] === 'string' && ko[k].length > 0, `ko 에 ${k} 없음`)
    assert.ok(typeof en[k] === 'string' && en[k]!.length > 0, `en 에 ${k} 없음`)
    assert.ok(!ko[k].includes('—') && !en[k]!.includes('—'), `${k} 에 긴 줄표`)
  }
  // 콘티 표의 구절 낱말 그대로
  assert.equal(ko['opening2.M1'], '아득한 옛날, 하늘이 열렸다')
  assert.equal(ko['opening2.10.2'], '하나로 이끄리라')
})

test('빛은 깃발 52 + 화톳불 26 = 78 이고 화톳불은 뭍 위 · 씨앗이 같으면 자리도 같다', () => {
  // opening.ts flagSpots 와 같은 셈 — 도읍 자리와 깃발이 있는 나라
  const flags = WORLD_DATA.STARTS.flatMap((n) => {
    const ll = worldGeo(n.faction.capital)
    if (ll === undefined || flagIcon(n.faction.id) === undefined) return []
    const [x, y] = WORLD_GEO.pos(ll[0], ll[1])
    return [{ x, y }]
  })
  assert.equal(flags.length, 52)
  const aspect = 0.9
  const fires = fireSpots(flags, LIGHTS_TOTAL - flags.length, P.opening2.fireSeed, P.opening2.fireGap, aspect, P.opening2.fireLatMax)
  assert.equal(fires.length, 26)
  assert.equal(flags.length + fires.length, 78)
  const Pj = WORLD_GEO.proj
  for (const f of fires) assert.ok(WORLD_GEO.onLand(Pj.lon0 + f.x * (Pj.lon1 - Pj.lon0), Pj.lat1 - f.y * (Pj.lat1 - Pj.lat0)), '화톳불이 바다 위')
  assert.deepEqual(fireSpots(flags, 26, P.opening2.fireSeed, P.opening2.fireGap, aspect, P.opening2.fireLatMax), fires)
})

test('자리 채움 그림 · 소리 · 들어왔다고 적은 새 그림과 낭독은 파일이 실제로 있다', () => {
  for (const s of SHOTS) {
    const pics = [s.base, ...(s.layers ?? []).flatMap((l) => (l.k === 'pic' ? [l.pic] : []))].filter((p) => p !== undefined)
    for (const p of pics) if (p!.fb !== undefined) assert.ok(existsSync(PUB + p!.fb), `${s.id} 자리 채움 그림 없음: ${p!.fb}`)
    if (s.film?.fb !== undefined) assert.ok(existsSync(PUB + s.film.fb), `${s.id} 자리 채움 영상 없음: ${s.film.fb}`)
    for (const id of s.who ?? []) assert.ok(existsSync(`${PUB}bust-hd/${id}.jpg`), `${s.id} 초상 없음: ${id}`)
  }
  for (const [id, v] of Object.entries(SND)) if (v.f !== null) assert.ok(existsSync(`${PUB}sfx/${v.f}`), `소리 ${id} 파일 없음: ${v.f}`)
  for (const f of HAVE) assert.ok(existsSync(PUB + V5_DIR + f), `HAVE 에 적었지만 없는 그림: ${f}`)
  for (const v of VOICE) assert.ok(existsSync(`${PUB}voice/opening2/${v}.ogg`), `VOICE 에 적었지만 없는 낭독: ${v}`)
})

test('낭독은 숏 하나에 파일 하나 · 이름은 숏 id · 낭독 없는 숏은 H1·H2·H3·L1·L2', () => {
  const ids = new Set(SHOTS.map((s) => s.id))
  for (const v of VOICE) assert.ok(ids.has(v), `낭독 ${v} 에 맞는 숏이 없다`)
  assert.equal(VOICE.size, 19)
  for (const s of ['H1', 'H2', 'H3', 'L1', 'L2']) assert.ok(!VOICE.has(s))
  // 궤 멈춤 · 징은 18.0초 · M3 둘째 구절은 숏 시작 +2.25초
  const m3 = SHOTS.find((s) => s.id === 'M3')!
  const b = beatSec(80)
  assert.equal(m3.cues!.find((c) => c.snd === 'gong')!.at * b, 18)
  assert.equal((m3.cap![1]!.at - m3.b0) * b, 2.25)
  assert.equal(SHOTS.find((s) => s.id === 'M5b')!.cues!.find((c) => c.snd === 'roll')!.at * b, 31.5)
})

test('소리 대응표: 비어 있는 것은 드론(코드가 만든다)·파도 · 끈 음악 재료뿐이고 적은 파일은 다 있다 · 소리마다 신호가 하나 이상', () => {
  const empty = Object.entries(SND).filter(([, v]) => v.f === null).map(([k]) => k).sort()
  const offMusic = (Object.keys(MUSIC) as Array<keyof typeof MUSIC>).filter((k) => MUSIC[k] === null)
  assert.deepEqual(empty, ['drone', 'waves', ...offMusic].sort())
  for (const [id, v] of Object.entries(SND)) if (v.f !== null) assert.ok(existsSync(`${PUB}sfx/${v.f}`), `소리 ${id} 파일 없음: ${v.f}`)
  const used = new Set(SHOTS.flatMap((s) => (s.cues ?? []).map((c) => c.snd)))
  for (const id of Object.keys(SND)) assert.ok(used.has(id as keyof typeof SND), `소리 ${id} 를 부르는 숏이 없다`)
})

test('콘티 소리 규칙: 박(딱따기)은 4.5·61.5초 · 징은 M3(18.0)·M6(34.5) 한 번씩 · 무음 구간 안에서 시작하는 소리 없음', () => {
  const b = beatSec(80)
  const at = (snd: string): number[] => SHOTS.flatMap((s) => (s.cues ?? []).filter((c) => c.snd === snd).map((c) => c.at * b)).sort((x, y) => x - y)
  assert.deepEqual(at('clap'), [4.5, 61.5])
  assert.deepEqual(at('gong'), [18, 34.5])
  assert.deepEqual(SILENT.map(([a, c]) => [a * b, c * b]), [[3.75, 4.5], [33, 34.5], [46.5, 47.25], [60.75, 61.5]])
  for (const s of SHOTS) for (const c of s.cues ?? []) assert.ok(!silentBeat(c.at), `${s.id} 의 ${c.snd} 가 무음 구간(${c.at * b}초)에서 시작`)
})

test('드론: 8.25초에 켜고 · 무음 구간과 L1 부터는 0 · 37.5초 4도 · 58.5초 옥타브 · 큰 타격 박', () => {
  const b = beatSec(80)
  assert.deepEqual([DRONE.from * b, DRONE.fourthAt * b, DRONE.octaveAt * b, DRONE.to * b], [8.25, 37.5, 58.5, 60.75])
  assert.deepEqual(droneEdges().map((e) => [e.at * b, e.on]), [[8.25, true], [33, false], [34.5, true], [46.5, false], [47.25, true], [60.75, false]])
  for (let x = 0; x < TOTAL_BEATS; x += 0.25) if (silentBeat(x) || x >= DRONE.to || x < DRONE.from) assert.equal(droneOn(x), false, `${x * b}초`)
  const hits = hitBeats().map((x) => x * b)
  for (const s of [18, 26.25, 34.5, 58.5, 61.5]) assert.ok(hits.includes(s), `큰 타격 ${s}초가 빠짐`)
})

test('되풀이 소리 흔들림은 박 번호에서 나와 늘 같고 범위 안이다', () => {
  assert.ok(VARY.has('drum'))
  const seen = new Set<string>()
  for (const s of SHOTS) for (const c of s.cues ?? []) {
    if (!VARY.has(c.snd)) continue
    const v = vary(c.at, P.opening2.varyDb, P.opening2.varyCents, P.opening2.varySeed)
    assert.deepEqual(v, vary(c.at, P.opening2.varyDb, P.opening2.varyCents, P.opening2.varySeed))
    assert.ok(Math.abs(v.db) <= P.opening2.varyDb && Math.abs(v.cents) <= P.opening2.varyCents)
    seen.add(`${v.db.toFixed(3)}/${v.cents.toFixed(3)}`)
  }
  assert.ok(seen.size >= 10, '박마다 다른 값이어야 한다')
})

test('음악 재료(제미나이): 판 표의 파일이 다 있고 고른 넷은 합쳐 1.5MB 안쪽 · MUSIC 의 값은 판 표에 있다', () => {
  for (const id of Object.keys(MUSIC_FILES)) assert.ok(existsSync(`${PUB}sfx/${id}.ogg`), `음악 재료 파일 없음: ${id}.ogg`)
  let bytes = 0
  for (const v of Object.values(MUSIC)) {
    if (v === null) continue
    assert.ok(MUSIC_FILES[v] !== undefined, `MUSIC 의 ${v} 가 MUSIC_FILES 에 없다`)
    bytes += statSync(`${PUB}sfx/${v}.ogg`).size
  }
  assert.ok(bytes < 1.5 * 1024 * 1024, `고른 음악 재료 합 ${bytes} 바이트`)
  for (const k of Object.keys(MUSIC) as Array<keyof typeof MUSIC>) assert.equal(SND[k].bus, 'music', `${k} 는 음악 버스로`)
})

test('음악 재료 자리: 대금 4.5초~33.0 전 · pad 8.25~60.75 고리 · 스웰 정점과 합창 들어옴이 34.5·58.5 (58.5 스웰은 55.5 부터 오르막) · 로고 전 무음 넘어 울리지 않음', () => {
  const b = beatSec(80)
  const tm = (snd: string) => SHOTS.flatMap((s) => (s.cues ?? []).filter((c) => c.snd === snd).map((c) => ({ c, t: cueTiming(c, b) })))
  for (const [k, v] of Object.entries(MUSIC)) if (v !== null) assert.ok(tm(k).length > 0, `${k} 신호 없음`)
  const close = (x: number, y: number): boolean => Math.abs(x - y) < 1e-9
  if (MUSIC.daegeum !== null) {
    const [d] = tm('daegeum')
    assert.ok(close(d!.t.start, 4.5))
    assert.ok(d!.t.start + MUSIC_FILES[MUSIC.daegeum]!.dur <= 33.0, '대금이 33.0 무음에 닿는다')
    assert.ok(close(d!.t.end!, d!.t.start + MUSIC_FILES[MUSIC.daegeum]!.dur), '늦게 끼어들 끝 시각')
  }
  if (MUSIC.pad !== null) {
    const [p] = tm('pad')
    assert.equal(p!.c.loop, true)
    assert.ok(close(p!.t.start, 8.25) && close(p!.t.start + p!.t.dur!, 60.75))
  }
  if (MUSIC.swell !== null) {
    const s = tm('swell')
    assert.deepEqual(s.map((x) => x.t.mark), [34.5, 58.5])
    const mark = MUSIC_FILES[MUSIC.swell]!.mark
    // 34.5: 정점 0.2초 앞부터 걸어도 33.0~34.5 무음 문 뒤라 들리는 것은 정점부터 · 58.5: 3초 오르막
    assert.ok(close(s[0]!.t.start, 34.3) && close(s[0]!.t.off!, mark - 0.2))
    assert.ok(close(s[1]!.t.start, 55.5) && close(s[1]!.t.off!, mark - 3))
    assert.ok(close(s[1]!.t.start + s[1]!.t.dur!, 60.75))
  }
  if (MUSIC.choir !== null) {
    const c = tm('choir')
    assert.deepEqual(c.map((x) => x.t.mark), [34.5, 58.5])
    assert.ok(close(c[0]!.t.start, 34.5 - MUSIC_FILES[MUSIC.choir]!.mark) && close(c[0]!.t.off!, 0))
    assert.ok(close(c[1]!.t.start + c[1]!.t.dur!, 60.75))
  }
  // 끝 시각: 어느 재료도 로고 전 무음(60.75)을 넘어 울리지 않는다 · 무음 구간 안에서 「들리기 시작」하는 재료 없음: 시작이 무음 안이면 박(mark)은 그 무음의 끝이어야 한다
  for (const k of Object.keys(MUSIC)) for (const { t } of tm(k)) assert.ok(t.end! <= 60.75 + 1e-9, `${k} 가 ${t.end}초까지 울린다`)
  for (const k of Object.keys(MUSIC)) for (const { c, t } of tm(k)) {
    const sil = SILENT.find(([x, y]) => t.start >= x * b && t.start < y * b)
    if (sil !== undefined) assert.ok(close(c.at, sil[1]), `${k} 가 무음 구간(${sil[0] * b}초)에서 시작해 무음 끝에 박이 없다`)
  }
})

test('MUSIC 이 모두 null 이어도 돈다: 음악 재료 신호는 파일 없음으로 건너뛰고 다른 소리는 그대로', () => {
  const none = { pad: null, daegeum: null, swell: null, choir: null }
  const b = beatSec(80)
  let skipped = 0
  for (const s of SHOTS) for (const c of s.cues ?? []) {
    const off = cueTiming(c, b, none)
    if (isMusic(c.snd)) { assert.equal(off.file, null); skipped++ } else assert.deepEqual(off, cueTiming(c, b))
  }
  assert.equal(skipped, 6)
})
