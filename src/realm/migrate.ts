/**
 * 옛 판을 지금 판으로 — 사람의 눈금 (형: "가구수랑 징병량이 초반이라서 적은건가? 실제로 이시대에 이수준이었나?" — 2026-10-18)
 *
 * 위서 동이전: 변진 큰 나라 4~5천 가, 작은 나라 6~7백 가. 옛 판은 도읍 300~750 집 · 군대 100~200 명이었다.
 * 지금 판은 사람(가호·빈땅의 품·군사·장정)을 PEOPLE_SCALE 배로 센다 — 큰 나라 3~5천 집, 군대 수백 명.
 * 곡식·철 같은 물건의 셈은 그대로다: 한 사람당 드는 곡식·철(수확·군량·채비·무장)을 같은 배로 나눴다 (params "사람 눈금 ×4").
 * 그래서 판의 흐름(누가 이기나)은 옛 판과 같고, 숫자만 사료에 가까워졌다.
 *
 * 옛 저장(scale 없음 = 1)은 판을 넘기거나 먼저 해 볼 때(season.advance · planned) 한 번 키운다.
 */
import { initialKnown } from './discovery.ts'
import { modernizeNames } from './data/placenames.ts'
import { scaleMen, wholeEngines } from './kit.ts'
import { P } from '../tune/params.ts'
import type { Realm } from './types.ts'

/** 지금 판의 사람 눈금 — 옛 판의 몇 배인가 */
export const PEOPLE_SCALE = 4

/**
 * 옛 이름 → 우리 역사책의 이름 (형: "가장 중요한 건 한국사 기록이야" — 2026-10-18). 저장된 판의 나라·도읍 이름도 바꾼다.
 * 세력 id(guya 등)는 그대로라 판의 셈은 같다.
 */
const RENAME: Readonly<Record<string, string>> = {
  갯마을: '골포국', 구야국: '가락국', 안야국: '아라국', 미리미동국: '추화국', 고자미동국: '고자국', 독로국: '거칠산국',
  '갯마을 도읍': '골포 도읍', '구야 도읍': '가락 도읍', '안야 도읍': '아라 도읍', '미리미동 도읍': '추화 도읍', '고자미동 도읍': '고자 도읍', '독로 도읍': '거칠산 도읍',
}

function rename(r: Realm): void {
  for (const f of Object.values(r.factions)) {
    const to = RENAME[f.name]
    if (to !== undefined) (f as { name: string }).name = to
  }
  for (const id of Object.keys(r.nodes)) {
    const n = r.nodes[id]!
    const to = RENAME[n.name]
    if (to !== undefined) r.nodes[id] = { ...n, name: to }
  }
}

/** 옛 판이면 사람을 키운다 (제자리에서 바꾼다). 이미 지금 눈금이면 아무 일도 없다. 옛 이름은 늘 고친다 */
export function migrate(r: Realm): void {
  rename(r)
  // 고을 이름은 지금 지명으로 · 옛 이름은 작게 (형 11-03 · data/placenames.ts)
  modernizeNames(r)
  // 활 쏘는 장군의 이름이 '신궁'이던 옛 판 (형: "군장이 신궁이다는 설명 너무 짜치는디")
  const chief = r.heroes['chief']
  if (chief !== undefined && chief.name === '신궁') (chief as { name: string }).name = '살해 매눈'
  // 요즘 이름이던 아이들 — 옛 느낌의 우리말로 (형 10-23: "번예 이든은 외국 이름 아냐?") · 칭호는 두고 끝 낱말만
  const KID_OLD: Readonly<Record<string, string>> = { 다온: '솔매', 라온: '다물', 새롬: '달구', 은솔: '모루', 해랑: '부루', 이든: '소미', 온새: '별이', 푸름: '덕이', 가온: '가시' }
  for (const h of Object.values(r.heroes)) {
    if (!h.id.startsWith('kid-')) continue
    const parts = h.name.split(' ')
    const last = parts[parts.length - 1]!
    if (KID_OLD[last] !== undefined) (h as { name: string }).name = [...parts.slice(0, -1), KID_OLD[last]].join(' ')
  }
  // 자동 분배를 끄던 판 — 이제 자동은 늘 켜져 있다 (형: "백성 배치는 … 간편하면서도 직관적이게" · 끄고 켜는 단추를 지웠다)
  for (const f of Object.values(r.factions)) if (f.migrateOff !== undefined) delete f.migrateOff
  // 특성이 생기기 전의 판 — 장수마다 빈 특성 줄을 채운다 (없으면 정이 100에 닿는 계절에 막혔다)
  for (const h of Object.values(r.heroes)) if (!Array.isArray(h.traits)) (h as { traits: readonly string[] }).traits = []
  // 불꽃이 연료가 되기 전(11-04 각성기)의 판 — 깨어난 장수는 불꽃을 지웠다. 그대로면 첫 패배에 각성이 풀린다 (sim-lens 11-04) · 다 켠 채로 시작
  for (const h of Object.values(r.heroes)) if (h.ascended === true && h.flames === undefined) h.flames = Math.round(P.realm.ascendWins)
  for (const w of r.wanderers ?? []) if (!Array.isArray(w.hero.traits)) (w.hero as { traits: readonly string[] }).traits = []
  // 옥중 담판이 생기기 전의 판 (docs/realm/WOO.md) — 갇힌 계절을 모르는 포로는 지금 갇힌 것으로 (시작한 계절이 없는 회유는 「마주 앉기」를 바로 열 수 있다)
  for (const h of Object.values(r.heroes)) if (h.status === 'captive') h.caughtAt ??= r.season
  // 장수의 기억이 생기기 전의 판 (docs/realm/MEMORY.md §3) — 빈 기억으로 시작한다. 깨진 칸은 걷고, 넘치는 줄은 최근 것만
  for (const h of Object.values(r.heroes)) {
    if (h.mem === undefined) continue
    if (!Array.isArray(h.mem)) delete h.mem
    else if (h.mem.length > P.realm.memMax) h.mem = h.mem.slice(-P.realm.memMax)
  }
  if (r.lessons !== undefined && (r.lessons === null || typeof r.lessons !== 'object' || Array.isArray(r.lessons))) delete r.lessons
  // 발견이 없던 영남 판 — 이웃과, 이미 사이가 생긴(사신·싸움·약조) 나라만 아는 것으로 (형: "시작할땐 주변 밝혀진애들만")
  if (r.region === 'yeongnam' && r.known === undefined) {
    const k = initialKnown(r)
    for (const key of Object.keys(r.relations ?? {})) {
      const [a, b] = key.split('|')
      if (a === undefined || b === undefined || r.factions[a] === undefined || r.factions[b] === undefined) continue
      if (!k[a]!.includes(b)) k[a]!.push(b)
      if (!k[b]!.includes(a)) k[b]!.push(a)
    }
    for (const x of Object.values(k)) x.sort()
    r.known = k
  }
  // 투석기 사람 수가 한 대 몫의 배수가 아닌 판 (12-25 앞: 싸움 손실로 40 → 38 · 또는 P.field.engineCrew 를 바꾼 뒤) — 내림한 대 수로 맞추고 남는 사람은 창병으로
  for (const a of Object.values(r.armies)) wholeEngines(a)
  const s = r.scale ?? 1
  if (s === PEOPLE_SCALE || !(s > 0)) return
  const f = PEOPLE_SCALE / s
  const up = (x: number): number => Math.round(x * f)
  for (const id of Object.keys(r.nodes).sort()) {
    const n = r.nodes[id]!
    r.nodes[id] = { ...n, hh: up(n.hh), sown: up(n.sown), ...(n.room !== undefined ? { room: up(n.room) } : {}) }
  }
  for (const a of Object.values(r.armies)) scaleMen(a, f)
  for (const known of Object.values(r.intel)) {
    for (const k of Object.values(known)) if (k.force && Number.isFinite(k.force.f0)) k.force = { ...k.force, f0: k.force.f0 * f }
  }
  r.scale = PEOPLE_SCALE
}

/**
 * 옛 배우는 판(골포·가락 — 변한 지도를 빌린 판) → 한강 아래 백제·미추홀 (2026-10-22, data/regions/tutorial.ts).
 * 판의 id 를 새 판 것으로 바꾸고 이름·생김(그림이 붙는 것)은 새 판에서 가져온다. 하던 판은 그 자리 그대로 잇는다.
 * 'sodo' 는 꼴(kind)·표(tag) 값과 글자가 같아 통째 바꾸기에서 빼고 따로 옮긴다.
 */
const OLD_TUT_ID: Readonly<Record<string, string>> = {
  'our-cap': 'tut-wirye-cap', 'our-north': 'tut-acha', 'our-east': 'tut-galdae', 'wild-dolseom': 'tut-solmoe', 'guya-vil': 'tut-gaetgol', 'guya-cap': 'tut-michuhol-cap',
  'us-ruler': 'tut-onjo', chief: 'tut-ogan', 'us-1': 'tut-maryeo', 'guya-ruler': 'tut-biryu', 'guya-3': 'tut-haebi', us: 'baekje', guya: 'michuhol',
}
export function isOldTutorial(r: Realm | null | undefined): boolean {
  return r?.region === 'tutorial' && r.nodes['our-cap'] !== undefined
}
/** 판 밖의 것(보고 등)도 같은 id 로 — JSON 으로 받아 JSON 으로 돌려준다 */
export function remapOldTutorialJson<T>(v: T): T {
  let j = JSON.stringify(v)
  for (const [a, b] of Object.entries(OLD_TUT_ID)) j = j.replaceAll(`"${a}"`, `"${b}"`)
  return JSON.parse(j) as T
}
export function remapOldTutorial(r: Realm, fresh: Realm): Realm {
  if (!isOldTutorial(r)) return r
  const x = remapOldTutorialJson(r) as Realm & { nodes: Record<string, Realm['nodes'][string]>; edges: Record<string, Realm['edges'][string]> }
  // 소도 — 고을 열쇠 · 길 끝 · 앎 · 지켜봄
  if (x.nodes['sodo'] !== undefined) { x.nodes['tut-sodo'] = { ...x.nodes['sodo']!, id: 'tut-sodo' }; delete x.nodes['sodo'] }
  for (const [id, e] of Object.entries(x.edges)) x.edges[id] = { ...e, a: e.a === 'sodo' ? 'tut-sodo' : e.a, b: e.b === 'sodo' ? 'tut-sodo' : e.b, kind: fresh.edges[id]?.kind ?? e.kind }
  for (const k of Object.values(x.intel)) if (k['sodo'] !== undefined) { k['tut-sodo'] = k['sodo']!; delete k['sodo'] }
  if (x.watch['sodo'] !== undefined) { x.watch['tut-sodo'] = x.watch['sodo']!; delete x.watch['sodo'] }
  for (const id of Object.keys(x.nodes)) { const n = fresh.nodes[id]; if (n !== undefined) x.nodes[id] = { ...x.nodes[id]!, name: n.name } }
  for (const id of Object.keys(x.heroes)) { const h = fresh.heroes[id]; if (h !== undefined) x.heroes[id] = { ...x.heroes[id]!, name: h.name, look: h.look } }
  for (const id of Object.keys(x.factions)) { const f = fresh.factions[id]; if (f !== undefined) x.factions[id] = { ...x.factions[id]!, name: f.name } }
  return x
}
