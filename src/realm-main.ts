import { t as tr } from './i18n/index.ts'
import './duel/arena-controls.css'
import { titleAsset } from './ui/realm/title-film.ts'
/**
 * 칠십팔국 시험판 — 앱 화면의 진입점 (realm.html, docs/realm/FLOW.md)
 *
 * 활터(index.html)와 번들을 나눴다: 시험판이 기존 게임의 첫 화면·예산을 건드리지 않게.
 * 저장은 `hanbal.realm.v2` — 고른 나라 · 판 시작 시드 + 계절마다 명령 기록 + 최신 판.
 * v1(나라 고르기·살림 전) 저장은 이어 받지 않는다 — 판의 모양이 달라졌다. 나라 고르기부터 다시.
 * 활터의 저장(`hanbal.save.v1`)은 건드리지 않는다.
 *
 * **판 기록** (`hanbal.realm.games`, 형: "내가 테스트하는 모든 기록도 다 데이터로서 저장해" — 2026-10-18):
 * 판마다 나라·시드·계절마다 내 명령·보고·내 살림·고민한 시간·누른 것. 새 판을 열어도 지난 판은 남는다.
 * 나라 판의 "기록 내보내기"로 JSON 한 장을 받고, tools/realm-records.ts 로 읽는다.
 */
// 맨 먼저 — 기록 지우기 뒤의 새로고침이면 다른 모듈이 저장을 읽기 전에 한 번 더 지운다 (wipe.ts)
import { wipeAndMark } from './ui/realm/wipe.ts'
import { startGfxSafe } from './ui/gfxsafe.ts'
import { armCursorPress } from './ui/cursor.ts'
// 갤럭시(Xclipse) 크롬은 부드러운 그러데이션·filter 색 함수를 못 그린다 — 그 기기에서만 되는 꼴로 바꿔 끼운다 (gfxsafe.ts · 형 10-28)
startGfxSafe()
import { refreshSavedRoutes, startRegion } from './realm/data/regions/index.ts'
import { headcount } from './realm/battle.ts'
import { forceOf, seasonOf } from './realm/season.ts'
import { isOldTutorial, migrate, remapOldTutorial, remapOldTutorialJson } from './realm/migrate.ts'
import type { Hero, Order, Realm, RegionId, ReportLine } from './realm/types.ts'
import { ding, mountRealmApp, warmSfx } from './ui/realm/app.ts'
import { snd } from './ui/realm/sound.ts'
import { allowsStartPresentation, openStartGate, startPreload, type StartGate } from './ui/realm/startgate.ts'
import { trailerSeen } from './ui/realm/trailer.ts'
import { takeRetainers } from './ui/realm/legacy.ts'
import { clanHeroes } from './ui/realm/dex.ts'
import { applyBonds } from './realm/bonds.ts'
import { bondMemory } from './ui/realm/bonds.ts'
import { account, deleteAccount, finishSignIn, signIn, signOut } from './net/auth.ts'
import { canSync, makeSync, pushRaids } from './net/sync.ts'
import { loadRaidGames, sendAllRaids } from './raid/runlog-store.ts'
import { bringRetainers } from './realm/legacy.ts'
import { drillRealm } from './realm/drill.ts'
import { loadDrill } from './ui/realm/drill.ts'
import { relicLevels, relicRealm } from './realm/relics.ts'
import { loadRelics } from './ui/realm/relics.ts'
import { dexCatalog } from './realm/dex.ts'
import { applyTier } from './realm/tier.ts'
import { watchUpdates } from './ui/realm/update.ts'
import { pinPage } from './ui/realm/scroll.ts'
import type { SlotInfo } from './ui/realm/front.ts'
import { defaultLabel, dropSave, listSaves, makeSaveFile, parseSaveFile, readSave, saveFileName, writeSave, type KV, type Saved, type SaveFile } from './ui/realm/saves.ts'
import { P } from './tune/params.ts'
import { loadTip, tipHtml, tipReadMs } from './ui/realm/loadtips.ts'
import { worldMapReady } from './ui/realm/worldmap.ts'
import { loadBar, type LoadBar } from './ui/realm/loadbar.ts'
import { showBoot } from './ui/realm/boot.ts'
import { openingSeen } from './ui/realm/opening.ts'
import { openCredits } from './ui/realm/credits.ts'
import { placeIcon } from './ui/realm/settlement-growth.ts'
import { preloadSoldiers } from './ui/realm/soldier-strip.ts'
import { generalSprite, MIGRANT_ANIM, genArtOf } from './realm/data/art.ts'
import { guardMedia } from './ui/media-guard.ts'
import { watchMarks } from './ui/marks.ts'
guardMedia() // 그림 길게 누름 메뉴·끌기 막기 (11-19)
watchMarks(document.body, `${import.meta.env.BASE_URL}realm/`) // 글 속 이모지를 게임 표식 그림으로 (12-27)

const KEY = 'hanbal.realm.v2'
/** 한 계절 앞의 저장 — 지금 것이 깨졌으면 이걸로 되살린다 */
const PREV = 'hanbal.realm.v2.prev'
const GAMES = 'hanbal.realm.games'
/**
 * 다른 판 — 새 판을 열거나 다른 판으로 옮기면 하던 판(안 끝난 것)이 여기 남는다 (형 10-25: "본인이 하던 게임 저장된 거는 골라서 플레이할 수 있어야 ·
 * 마지막 자동저장이 맨 위에 있는 게 맞지만"). 판마다 열쇠 하나(시드) + 목록 하나. 이 기기에만 — 계정 맞추기는 지금 판만 간다
 */
const SLOTS = 'hanbal.realm.slots'
const slotKey = (seed: number): string => `hanbal.realm.slot.${seed}`
/** 남겨 두는 판 수 — 넘치면 가장 오래 안 한 판부터 뺀다 */
const SLOT_MAX = 6
/** 판 기록이 이보다 커지면 오래된 판부터 누른 것을 덜고, 그래도 크면 판을 덜어 낸다 (localStorage 는 5MB 안팎) */
const GAMES_MAX_CHARS = 3_000_000

/** 이번 계절에 정해 둔 명령 (app.ts 의 DRAFT_KEY) — 손 저장에 함께 담는다 */
const DRAFT = 'hanbal.realm.draft'

/** 한 계절의 기록 */
interface Turn {
  /** 넘긴 계절 번호 */
  readonly s: number
  /** 넘긴 때 (벽시계) */
  readonly at: string
  /** 그 계절을 붙잡고 있던 시간 (ms) */
  readonly ms: number
  /** 내 명령 */
  readonly orders: Order[]
  readonly lines: readonly ReportLine[]
  /** 넘긴 뒤 내 살림 */
  readonly me: { nodes: number; hh: number; men: number; grain: number; iron: number }
  /** 넘긴 뒤 모든 나라 — [고을, 백성(집), 군사, 곡식, 철] (판 끝 흥망 그래프 · DESIRE §9 lotOfAll) · 옛 기록엔 없거나 앞의 셋뿐 */
  readonly all?: Readonly<Record<string, readonly number[]>>
  /** 누른 것 — [계절 시작부터 ms, 손짓, 대상] */
  taps: Array<[number, string, string]>
}

interface GameRecord {
  readonly v: 1
  readonly nation: string
  /** 판 · 나라 이름 · 난세 단계 — 「나의 역사」에 (10-25 부터 적는다 · 옛 기록엔 없다) */
  readonly region?: string
  readonly name?: string
  readonly tier?: number
  /** 판의 시계 (calendar.ts) — 달 시계 판이면 'month' */
  readonly clock?: 'month'
  readonly seed: number
  readonly started: string
  readonly screen: string
  turns: Turn[]
  end: { kind: 'win' | 'lose' | 'quit'; season: number; at: string } | null
}

function load(): Saved | null {
  return loadFrom(KEY) ?? loadFrom(PREV)
}

function loadFrom(key: string): Saved | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return null
    const s = JSON.parse(raw) as Saved
    if (s.v !== 2) return null
    return normalize(s)
  } catch {
    return null
  }
}

/** 옛 판을 지금 모양으로 — 자동 저장·선반·손 저장·파일 모두 이 길로 연다 */
function normalize(s0: Saved): Saved | null {
  try {
    let s = s0
    // 옛 배우는 판(골포·가락) → 한강 아래 백제·미추홀 — 하던 자리 그대로 잇는다 (migrate.remapOldTutorial)
    if (isOldTutorial(s.realm)) {
      const fresh = startRegion('tutorial', s.seed, 'baekje')
      s = { ...s, nation: 'baekje', realm: remapOldTutorial(s.realm, fresh), before: s.before !== null ? remapOldTutorial(s.before, fresh) : null, report: s.report !== null ? remapOldTutorialJson(s.report) : null, log: remapOldTutorialJson(s.log) }
    }
    // 옛 판이면 사람의 눈금을 키운다 (migrate.ts — 위서 동이전의 규모)
    if (s.realm) migrate(s.realm)
    if (s.before) migrate(s.before)
    // 새로 명령할 길의 거리를 현재 지도에서 읽는다. 출발한 군대의 남은 달은 저장값이다.
    return {
      ...s,
      realm: refreshSavedRoutes(s.realm),
      before: s.before ? refreshSavedRoutes(s.before) : s.before,
    }
  } catch {
    return null
  }
}

function save(s: Saved): Saved {
  const out: Saved = { ...s, at: new Date().toISOString() }
  try {
    const old = localStorage.getItem(KEY)
    if (old !== null) localStorage.setItem(PREV, old)
  } catch {
    // 앞 저장을 못 옮겨도 지금 것은 쓴다
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(out))
  } catch {
    // 저장이 막힌 창(사생활 보호 모드) — 판은 계속 돈다, 다음에 이어서 못 할 뿐
  }
  return out
}

function loadSlots(): SlotInfo[] {
  try {
    const v = JSON.parse(localStorage.getItem(SLOTS) ?? '[]') as SlotInfo[]
    return Array.isArray(v) ? v.filter((x) => typeof x?.seed === 'number') : []
  } catch {
    return []
  }
}

function writeSlots(xs: readonly SlotInfo[]): void {
  try { localStorage.setItem(SLOTS, JSON.stringify(xs)) } catch { /* 목록을 못 쓰면 다음에 다시 */ }
}

/**
 * 하던 판을 올릴 선반 자리 — 보통은 그 판의 시드. 옮겨 갈 판이 같은 판(같은 시드)의 다른 때면(손 저장을 불러올 때) 새 자리를 낸다:
 * 시드 자리에 두면 「다른 판」 목록이 지금 판과 같은 시드라 가리고, 그 판을 다시 선반에 올릴 때 덮어쓴다
 */
function shelfIdFor(pick: Saved): number {
  if (state === null || state.seed !== pick.seed) return state?.seed ?? 0
  const used = new Set(loadSlots().map((x) => x.seed))
  let id = Date.now() % 0x7fffffff
  while (used.has(id) || id === pick.seed) id = (id + 1) % 0x7fffffff
  return id
}

/**
 * 하던 판을 선반에 — 끝난 판은 안 남긴다(첫 화면이 이어 하지 않는 판). 자리가 모자라면 가장 오래된 판부터 빼고 다시 쓴다.
 * 써졌는지 다시 읽어 확인한다 — 못 썼으면 false (부르는 쪽은 지금 판을 덮지 않는다)
 */
function shelve(s: Saved | null, id = s?.seed ?? 0): boolean {
  if (s === null) return true
  const r = s.realm
  if (r.outcome && !(r.endless === true && r.outcome.kind === 'win')) return true
  let xs = loadSlots().filter((x) => x.seed !== id)
  const json = JSON.stringify(s)
  for (;;) {
    try {
      localStorage.setItem(slotKey(id), json)
      break
    } catch {
      const old = [...xs].sort((a, b) => (a.at < b.at ? -1 : 1))[0]
      if (old === undefined) return false
      try { localStorage.removeItem(slotKey(old.seed)) } catch { /* 그대로 */ }
      xs = xs.filter((x) => x.seed !== old.seed)
    }
  }
  let ok = false
  try { ok = localStorage.getItem(slotKey(id)) === json } catch { ok = false }
  if (!ok) return false
  xs = [{ seed: id, nation: s.nation, name: r.factions[r.player]?.name ?? '', region: r.region ?? 'byeonhan-mini', season: r.season, ...(r.clock !== undefined ? { clock: r.clock } : {}), at: s.at ?? new Date().toISOString() }, ...xs]
  while (xs.length > SLOT_MAX) {
    const drop = xs.pop()!
    try { localStorage.removeItem(slotKey(drop.seed)) } catch { /* 그대로 */ }
  }
  writeSlots(xs)
  return true
}

/**
 * 고른 판을 지금 판으로 — 하던 판을 선반에 확실히 올린 뒤, 고른 판을 KEY 에 써 보고 써졌을 때만 바꾼다.
 * 어디서든 막히면 지금 판·자동 저장은 그대로 두고 까닭을 돌려준다 (메모리: localStorage 되돌리기)
 */
function switchTo(pick: Saved): string | null {
  if (!shelve(state, shelfIdFor(pick))) return '지금 판을 「다른 판」에 남길 자리가 모자라다. 판을 바꾸지 않았다. 「파일로 내려받기」로 지금 판을 남겨 두자.'
  const out: Saved = { ...pick, at: new Date().toISOString() }
  const json = JSON.stringify(out)
  let old: string | null = null
  try { old = localStorage.getItem(KEY) } catch { old = null }
  let ok = false
  try { localStorage.setItem(KEY, json); ok = localStorage.getItem(KEY) === json } catch { ok = false }
  if (!ok) {
    if (old !== null) { try { localStorage.setItem(KEY, old) } catch { /* 쓰기 전과 같은 것 — 들어간다 */ } }
    return '고른 판을 쓸 자리가 모자라다. 판을 바꾸지 않았다. 지금 판은 그대로다.'
  }
  if (old !== null) { try { localStorage.setItem(PREV, old) } catch { /* 한 계절 앞 저장은 못 옮겨도 된다 · 지금 판은 선반에 있다 */ } }
  state = out
  game = recordFor(state)
  turnStart = Date.now()
  taps = []
  sync.dirty(true)
  return null
}

/** 저장소 손잡이 — 손 저장 칸 (ui/realm/saves.ts) */
const kv: KV = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
  removeItem: (k) => localStorage.removeItem(k),
}

/** 이번 계절에 정해 둔 명령 — 손 저장·파일에 함께 */
function draftNow(): unknown {
  try { return JSON.parse(localStorage.getItem(DRAFT) ?? 'null') as unknown } catch { return null }
}

/** 손 저장(칸·파일) 하나를 연다 — 판을 바꾼 뒤 그때 정해 둔 명령을 되살린다 (app.show 의 restoreDraft 가 읽는다) */
function openSave(f: SaveFile): string | null {
  const pick = normalize(f.game)
  if (pick === null) return '판이 깨져 있다: 불러오지 않았다'
  const why = switchTo(pick)
  if (why !== null) return why
  try { localStorage.setItem(DRAFT, JSON.stringify(f.draft ?? null)) } catch { /* 명령 없이 그 계절 처음부터 */ }
  app.show(state!.realm, state!.before, state!.report)
  return null
}

/** 파일로 내려받는다 — 「기록 내보내기」와 같은 길 (Blob + a.download) */
function download(name: string, body: string): void {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([body], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000) // 바로 거두면 받기가 끊기는 브라우저가 있다 — 한 번만 도는 정리
}

function loadGames(): GameRecord[] {
  try {
    const raw = localStorage.getItem(GAMES)
    const g = raw === null ? [] : (JSON.parse(raw) as GameRecord[])
    return Array.isArray(g) ? g : []
  } catch {
    return []
  }
}

function saveGames(games: GameRecord[]): void {
  try {
    let json = JSON.stringify(games)
    // 넘치면: 오래된 판의 누른 것부터, 그다음 오래된 판 통째로. 지금 판은 남긴다
    for (let i = 0; json.length > GAMES_MAX_CHARS && i < games.length - 1; i++) {
      for (const t of games[i]!.turns) t.taps = []
      json = JSON.stringify(games)
    }
    while (json.length > GAMES_MAX_CHARS && games.length > 1) {
      games.shift()
      json = JSON.stringify(games)
    }
    localStorage.setItem(GAMES, json)
  } catch {
    // 위와 같다
  }
}

function fresh(nation: string, region: RegionId, tier = 1): Saved {
  // 시드는 화면 바깥(ui)에서만 시계로 만든다 — realm 안에서는 시계를 못 읽는다 (절대 규칙 1)
  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0
  const realm = startRegion(region, seed, nation)
  applyTier(realm, tier) // 난세 단계 — 이웃이 처음부터 세다 (tier.ts)
  const bodyOf = (id: string): Hero | undefined => dexCatalog().find((x) => x.id === id)?.hero ?? clanHeroes().find((x) => x.id === id)?.hero
  bringRetainers(realm, takeRetainers(region, tier, bodyOf)) // 동행 — 영웅전에서 고른 이가 우리 도읍에 (VISION §5-4 · 형 10-25)
  applyBonds(realm, bondMemory(), bodyOf) // 인연 단 — 2단 시작 정 · 3단 기억한 재주 · 5단 덤 동행 (BONDS §2 · 판을 열 때 한 번 판 저장본에 들어간다)
  drillRealm(realm, loadDrill()) // 단련 — 우리 장수(처음 장수 · 군주 · 동행)가 단련터에서 키운 몸으로 (HERO-GROWTH ★ 둘째 판 · 난세 단계와 상관없이)
  const relicStore = loadRelics()
  relicRealm(realm, relicStore.wear, relicLevels(relicStore.own)) // 유물 — 단련터에서 끼운 껴묻거리를 지니고 온다 (HERO-GROWTH ★ §B · 칸 수는 단련 단계로 · 강화 단계까지)
  return { v: 2, nation, seed, log: [], realm, before: null, report: null }
}

function myLot(r: Realm): Turn['me'] {
  const me = r.player
  const nodes = Object.values(r.nodes).filter((n) => n.owner === me)
  const st = r.stock[me] ?? { grain: 0, iron: 0 }
  return {
    nodes: nodes.length,
    hh: Math.round(nodes.reduce((s, n) => s + n.hh, 0)),
    men: Object.values(r.armies).filter((a) => a.faction === me).reduce((s, a) => s + headcount(forceOf(r, a)), 0),
    grain: Math.round(st.grain),
    iron: Math.round(st.iron),
  }
}

/** 모든 나라의 고을·집·군사·곡식·철 — 판 끝 흥망 그래프 (형 11-05: "자원양도 보여주고") (형 11-05: "게임 끝났을 때 그래프 만들어 준다며") · 망한 나라(고을·군사 0)는 뺀다 */
function lotOfAll(r: Realm): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  for (const f of Object.keys(r.factions).sort()) {
    const nodes = Object.values(r.nodes).filter((n) => n.owner === f)
    const men = Object.values(r.armies).filter((a) => a.faction === f).reduce((s, a) => s + headcount(forceOf(r, a)), 0)
    if (nodes.length === 0 && men === 0) continue
    const st = r.stock[f]
    out[f] = [nodes.length, Math.round(nodes.reduce((s, n) => s + n.hh, 0)), men, Math.round(st?.grain ?? 0), Math.round(st?.iron ?? 0)]
  }
  return out
}

let state: Saved | null = load()
const games = loadGames()
/** 지금 판의 기록 — 시드로 찾는다. 기록 전에 시작한 판이면 지금부터 적는다 */
let game: GameRecord | null = null
let turnStart = Date.now()
let taps: Turn['taps'] = []

function recordFor(s: Saved): GameRecord {
  const had = games.find((g) => g.seed === s.seed && g.nation === s.nation)
  if (had !== undefined) return had
  const g: GameRecord = {
    v: 1, nation: s.nation, region: s.realm.region ?? 'byeonhan-mini', name: s.realm.factions[s.realm.player]?.name ?? '', tier: s.realm.tier ?? 1, ...(s.realm.clock !== undefined ? { clock: s.realm.clock } : {}), seed: s.seed, started: new Date().toISOString(),
    screen: `${window.innerWidth}x${window.innerHeight}`, turns: [], end: null,
  }
  games.push(g)
  return g
}

if (state !== null) game = recordFor(state)

// ───────── 계정 · 서버 맞추기 (docs/realm/SERVER.md) — 판은 늘 기기가 먼저, 서버는 뒤따른다
const sync = makeSync({
  local: () => state,
  record: () => game,
  adopt(saveJson, recordJson) {
    // 서버 판으로 바꾼다 — 기기에 쓰고 판을 새로 연다 (불러오기·migrate 는 여느 때처럼 load 가 한다). 기기의 하던 판은 선반에
    let there = Number.NaN
    try { there = (JSON.parse(saveJson) as Partial<Saved>).seed ?? Number.NaN } catch { /* 깨진 판이면 아래 load 가 거른다 */ }
    if (state !== null && state.seed !== there) shelve(state)
    try { localStorage.setItem(KEY, saveJson) } catch { return false }
    if (recordJson !== null) {
      try {
        const rec = JSON.parse(recordJson) as GameRecord
        const i = games.findIndex((g) => g.seed === rec.seed)
        if (i < 0 || games[i]!.turns.length < rec.turns.length) { if (i >= 0) games.splice(i, 1); games.push(rec); saveGames(games) }
      } catch { /* 기록이 깨졌으면 판만 */ }
    }
    location.reload()
    return true
  },
}, () => app.cloudChanged())
// 열전 판 기록도 본편이 열릴 때 올린다 (형은 본편부터 연다 · 열전 화면에서만 올리면 폰에 쌓인 채 남는다 · 11-23)
setTimeout(() => { void sendAllRaids(pushRaids).then((n) => { if (n > 0) console.info(`[열전 기록] ${n}판 올림`) }, (e) => console.warn('[열전 기록] 서버에 못 올렸다 · 다음에 다시:', e)) }, 4000)

const root = document.getElementById('realm')!
/** 시작 화면 「아무 키나 누르세요」 — 스플래시 밑에 깔려 있다가 스플래시가 걷히기 시작하면 움직이고 누름을 받는다 (startgate.ts) */
let startGate: StartGate | null = null
/**
 * 스플래시를 걷는다 — 글꼴과 첫 화면 그림을 다 받았을 때 (늦어도 SPLASH_MAX_MS). 너무 빨리 걷히면 번쩍이므로 SPLASH_MIN_MS 는 보인다
 * (realm.html #splash · 형 10-23: "이미지 로딩되는 게 고스란히 보이는데")
 */
const SPLASH_MIN_MS = 2600 // 형 10-28: 조금 더 길게 — 고지문도 읽히게
const SPLASH_MAX_MS = 6000
/** 하던 판이 있으면 그 판의 지도까지 받는다 — 느린 폰에서도 이만큼은 기다린다 */
const SPLASH_MAX_GAME_MS = 15000
function hideSplashWhenReady(bootDone: Promise<void>): void {
  const el = document.getElementById('splash')
  if (el === null) return
  const bar = el.querySelector<HTMLElement>('.lbar')
  const fill = bar?.querySelector<HTMLElement>('i') ?? null
  // 받은 만큼 + 기다린 만큼 점점 찬다 — 무거운 지도 바탕이 막대의 큰 몫 (ui/realm/loadbar.ts · 형 11-04: "95% 에서 멈춰 있다가 100")
  // 막대는 스플래시가 보이기 시작할 때(부팅 카드·트레일러 뒤) 0 에서 시작한다 — 받는 일은 그 전부터 뒤에서 돌고,
  // 보일 때 아직 안 끝난 일만 막대에 건다. 전엔 카드가 도는 동안 다 받아 막대가 꽉 찬 채로 나타났다 (형 12-08)
  bar?.classList.add('go')
  if (fill !== null) fill.style.width = '0%'
  let lb: LoadBar | null = null
  const early: { p: Promise<unknown>; w: number; ms: number; done: boolean }[] = []
  const track = <T,>(p: Promise<T>, w: number, ms: number): Promise<T> => {
    const j = { p, w, ms, done: false }
    early.push(j)
    const end = (): void => { j.done = true }
    p.then(end, end)
    return p
  }
  const R = P.realm
  const img = (src: string, w: number): Promise<void> => {
    const p = new Promise<void>((ok) => { const i = new Image(); i.onload = i.onerror = () => ok(); i.src = src })
    return track(p, w, R.loadBarImgExpectMs)
  }
  const base = import.meta.env.BASE_URL
  const art = `${base}realm/`
  // 판을 하던 사람이면 그 판의 지도 바탕(조각을 잇고 계절 빛을 입히는 데 몇 초 걸린다) · 고을 그림 · 병사·장수 그림띠까지 받고 걷는다
  // (형 11-03: "스플래시가 게임에 필요한 소스들이 다 로드될 때까지 기다리는 용도가 되어야지 · 빨리 넘어가면 뭐해 맵이 로딩도 안 되어 있는데")
  const r = state?.realm ?? null
  const game: string[] = r === null ? [] : [
    ...new Set(Object.values(r.nodes).map((n) => `${art}icon/${placeIcon(r, r.player, n)}.png`)),
    ...new Set(Object.values(r.heroes).map((h) => `${art}${genArtOf(generalSprite(h)).file}`)),
    `${art}${MIGRANT_ANIM.file}`,
  ]
  // 시작 화면의 그림 — 로비 그림이 아니면 같이 받아 둔다 (스플래시가 걷히자마자 그 그림이 깔리게)
  const startStill = startPreload(base)
  // 몫 — 지도 바탕이 있으면 그것이 loadBarMapShare, 나머지를 글꼴과 그림들이 똑같이 나눈다
  const smalls = 3 + (startStill !== null ? 1 : 0) + game.length + (r !== null ? 1 : 0)
  const mapW = r !== null ? (smalls * R.loadBarMapShare) / (1 - R.loadBarMapShare) : 0
  const fonts = document.fonts.ready.then(() => undefined)
  const ready = Promise.all([
    track(fonts, 1, R.loadBarImgExpectMs), img(titleAsset(base + 'realm/title/', 'start-16x9.jpg'), 1), img(`${base}realm/logo/emblem-dagger.png`, 1),
    ...(startStill !== null ? [img(startStill, 1)] : []),
    ...game.map((u) => img(u, 1)),
    ...(r !== null ? [track(preloadSoldiers(art), 1, R.loadBarImgExpectMs)] : []), // 병졸 — 카드 전투와 실시간 전장이 같은 파일을 쓴다 (soldier-strip.ts)
    ...(r !== null ? [track(worldMapReady(art, seasonOf(r), r.region ?? 'byeonhan-mini'), mapW, R.loadBarMapExpectMs)] : []),
  ])
  // 새로 시작하는 사람은 시작 화면이 다 뜬 뒤에 받아 둔다 — 첫 싸움에서 병졸이 늦게 나타나지 않게
  if (r === null) void ready.then(() => preloadSoldiers(art))
  const late = new Promise<void>((ok) => setTimeout(ok, r !== null ? SPLASH_MAX_GAME_MS : SPLASH_MAX_MS))
  // 가운데 한 줄 — 도움말 · 옛 기록 · 읽을 만큼 머문다 (형 11-03: "스플래시 좀 더 길게 · 읽을 수 있을 정도로") · 다 받았으면 누르면 바로 걷힌다
  const tip = loadTip()
  const tipEl = el.querySelector<HTMLElement>('.sptip')
  const minMs = Math.max(SPLASH_MIN_MS, tipReadMs(tip, P.realm.loadTipMinMs, P.realm.loadTipPerCharMs, P.realm.loadTipMaxMs))
  const gone = (): void => {
    if (el.classList.contains('out')) return
    lb?.finish()
    el.classList.add('out')
    el.addEventListener('transitionend', () => el.remove(), { once: true })
    startGate?.arm()
    app.introOver()
  }
  // 부팅 카드(제작사 · 로고)가 다 걷힌 뒤부터 도움말을 띄우고 읽힐 시간을 센다 — 카드 밑에서 시간이 먼저 흘러 문장 화면이 잠깐 비쳤다 사라지던 것 (형 11-30)
  void bootDone.then(() => {
    const t0 = performance.now()
    if (fill !== null) {
      lb = loadBar(fill, 0)
      for (const j of early) if (!j.done) lb.add(j.p, j.w, j.ms)
    }
    if (tipEl !== null) { tipEl.innerHTML = tipHtml(tip, (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)); tipEl.classList.add('on') }
    // 읽힐 시간도 막대의 몫 — 다 받고도 100% 에서 몇 초 멈춰 있지 않게, 걷히는 때에 100% 가 되게 (받는 일들과 같은 무게)
    lb?.add(new Promise<void>((ok) => setTimeout(ok, minMs)), smalls + mapW, minMs, true)
    return Promise.race([ready, late]).then(() => {
      el.addEventListener('click', gone)
      setTimeout(gone, Math.max(0, minMs - (performance.now() - t0)))
    })
  })
}
const credits = new URLSearchParams(location.search).get('credits') === '1'
// realm.html 의 가림 안전 시계는 게임 코드가 돌면 끈다 — 60초 트레일러 도중에 풀려 로딩 화면이 뒤에서 먼저 떴다 (12-10)
clearTimeout((window as unknown as { __bootSafe?: number }).__bootSafe)
armCursorPress()
if (credits) { document.documentElement.classList.remove('booting'); void openCredits(import.meta.env.BASE_URL) }
/**
 * 시작 차례 (형 12-08): 부팅 카드 → 트레일러(이 영상 버전당 한 번) → 스플래시 로딩바 → 「아무 키나 누르세요」 → 시작 메뉴.
 * 트레일러가 도는 동안은 스플래시 안(도움말·막대)을 가려 둔다(html.booting) — 걷힐 때 로딩바 화면이 이어 보인다.
 */
const introDone = (credits ? Promise.resolve() : showBoot(import.meta.env.BASE_URL)).then(() => new Promise<void>((ok) => {
  if (credits || trailerSeen() || document.hidden || !allowsStartPresentation(location.search)) { ok(); return }
  const html = document.documentElement
  html.classList.add('booting')
  const done = (): void => { html.classList.remove('booting'); ok() }
  if (!app.trailer(done)) done()
}))
hideSplashWhenReady(introDone)

const app = mountRealmApp(root, {
  onCheckpoint(next) {
    if (state === null || state.realm.seed !== next.seed || state.realm.player !== next.player || state.realm.season !== next.season) return tr('awk.changed')
    const out = { ...state, realm: next, at: new Date().toISOString() }
    try { localStorage.setItem(KEY, JSON.stringify(out)) } catch { return tr('awk.full') }
    state = out
    sync.dirty(true)
    return null
  },
  onAdvance(next, report, orders, mine) {
    if (state === null) return
    state = save({ ...state, log: [...state.log, [...orders]], before: state.realm, realm: next, report })
    game ??= recordFor(state)
    const now = Date.now()
    game.turns.push({
      s: report.season, at: new Date(now).toISOString(), ms: now - turnStart,
      orders: [...mine], lines: report.lines, me: myLot(next), all: lotOfAll(next), taps,
    })
    if (next.outcome && game.end === null) game.end = { kind: next.outcome.kind, season: next.outcome.season, at: new Date(now).toISOString() }
    turnStart = now
    taps = []
    saveGames(games)
    sync.dirty(next.outcome != null) // 판이 끝났으면 바로, 아니면 2분 묶음
  },
  onNewGame(nation, region, tier) {
    // 하던 판은 선반에 — 첫 화면 「다른 판」에서 다시 이어 한다 (못 남겨도 새 판은 연다 · 한 계절 앞 저장 PREV 도 남아 있다)
    shelve(state)
    state = save(fresh(nation, region, tier ?? 1))
    game = recordFor(state)
    turnStart = Date.now()
    taps = []
    saveGames(games)
    sync.dirty(true)
    app.show(state.realm, null, null, true) // 새 판 — 서막부터
    if (region !== 'tutorial' && !openingSeen()) app.opening() // 이 기기에서 처음 판을 여는 때 한 번 (끝나면 아래 서막이 그대로 보인다)
  },
  slots: () => loadSlots().filter((x) => x.seed !== state?.seed),
  onResume(seed) {
    // 고른 판을 먼저 읽고(없으면 멈춤), 하던 판을 선반에 확실히 올린 뒤에야 지금 판을 바꾼다 — 판을 날리지 않게 (메모리: localStorage 되돌리기)
    const pick = loadFrom(slotKey(seed))
    if (pick === null) return false
    if (switchTo(pick) !== null) return false
    try { localStorage.removeItem(slotKey(seed)) } catch { /* 남아도 목록에서 빠지면 안 보인다 */ }
    writeSlots(loadSlots().filter((x) => x.seed !== seed))
    app.show(state!.realm, state!.before, state!.report)
    return true
  },
  saves: {
    list: () => listSaves(kv),
    save(n, label) {
      if (state === null) return '저장할 판이 없다'
      const w = writeSave(kv, n, makeSaveFile(state, draftNow(), label, new Date().toISOString()))
      if (w.ok) return null
      return w.why === 'full' ? '저장할 자리가 모자라다. 아무것도 바꾸지 않았다. 「파일로 내려받기」로 이 판을 파일에 남겨 두자.' : '없는 칸이다'
    },
    load(n) {
      const p = readSave(kv, n)
      return p.ok ? openSave(p.file) : p.why
    },
    drop(n) {
      return dropSave(kv, n) ? null : '칸을 비우지 못했다. 그대로 두었다'
    },
    download(label) {
      if (state === null) return '내려받을 판이 없다'
      const f = makeSaveFile(state, draftNow(), label.trim() === '' ? defaultLabel(state.realm) : label, new Date().toISOString())
      try { download(saveFileName(f), JSON.stringify(f)) } catch { return '파일을 만들지 못했다' }
      return null
    },
    loadFile(text) {
      if (text.length > P.realm.saveFileMaxMB * 1024 * 1024) return '파일이 너무 크다. 열국군웅전 판으로 읽을 수 없습니다'
      const p = parseSaveFile(text)
      return p.ok ? openSave(p.file) : p.why
    },
  },
  onDropSlot(seed) {
    try { localStorage.removeItem(slotKey(seed)) } catch { /* 그대로 */ }
    writeSlots(loadSlots().filter((x) => x.seed !== seed))
  },
  onTap(act, arg) {
    if (taps.length < 400) taps.push([Date.now() - turnStart, act, arg])
  },
  onExport() {
    // 그 계절에 정해 둔 명령도 담는다 — 막힌 판을 그대로 다시 돌려 보려고 (형: "9년 가을에서 다음으로 안넘어가져")
    // 장수 열전 판 기록도 같이 (raid/runlog-store.ts · 형 11-19)
    const body = JSON.stringify({ exported: new Date().toISOString(), games, raids: loadRaidGames(), save: state, draft: draftNow() }, null, 1)
    download(`78guk-records-${new Date().toISOString().slice(0, 10)}.json`, body)
  },
  gameCount: () => games.length,
  pastGames: () => [...games].reverse().map((g) => ({
    nation: g.nation, name: g.name ?? '', region: g.region ?? null, tier: g.tier ?? null, ...(g.clock !== undefined ? { clock: g.clock } : {}), started: g.started,
    end: g.end, seasons: g.turns.length, current: g.seed === state?.seed, seed: g.seed,
  })),
  history: () => (game?.turns ?? []).map((t) => ({ s: t.s, lines: t.lines, me: t.me, ...(t.all !== undefined ? { all: t.all } : {}) })),
  pastHistory: (seed) => (games.find((g) => g.seed === seed)?.turns ?? []).map((t) => ({ s: t.s, lines: t.lines, me: t.me, ...(t.all !== undefined ? { all: t.all } : {}) })),
  savedAt: () => state?.at ?? null,
  async resetPlay() {
    // 서버 것부터 — 이 기기만 지우면 다음 맞추기 때 서버의 도감·해금이 되살아난다. 서버를 못 지우면 이 기기 것도 그대로 둔다
    if (account() !== null) {
      try { await sync.wipe() } catch (e) { console.warn('[기록] 서버 기록을 못 지웠다:', e); return e instanceof Error ? e.message : '서버에 닿지 않았습니다' }
      sync.forget()
    }
    // 판·판 밖 기록 전부 — 설정과 계정·기기 표시는 남긴다 (wipe.ts · localStorage.clear() 는 쓰지 않는다)
    wipeAndMark()
    location.reload()
    return null
  },
  cloud: {
    available: canSync,
    who: () => account(),
    state: () => sync.state(),
    signIn,
    signOut() { signOut(); sync.forget(); app.cloudChanged() },
    syncNow() { void sync.start() },
    choose(pick) { void sync.choose(pick) },
    async remove() {
      // 서버 자료부터 지우고 계정을 지운다. 로그인이 오래돼 계정이 안 지워지면 로그아웃까지만 — 다시 들어와 한 번 더 (맞추기가 다시 올리지 않게)
      let r: 'ok' | 'relogin' | 'error' = 'error'
      try { await sync.wipe(); r = await deleteAccount() } catch (e) { console.warn('[계정] 지우기 실패:', e) }
      if (r === 'relogin') signOut()
      if (r !== 'error') sync.forget()
      app.cloudChanged()
      return r
    },
  },
})
app.show(state?.realm ?? null, state?.before ?? null, state?.report ?? null)
// 시작 화면 — 로비 앞에 한 장 (Codex 59-A · 형 11-21: "시작할 때 아무 키나 누르세요 이런 게 없다"). 무엇이 어긋나도 로비는 보이게
try {
  // 처음 누를 때 한 번 트레일러 (형 12-07) · 다시 보기는 설정의 「트레일러 보기」
  startGate = openStartGate({ base: import.meta.env.BASE_URL, root, ding: () => ding(snd('tap_drum'), P.realm.startSfxVol), warm: () => warmSfx([snd('tap_drum')]) })
} catch (e) {
  console.warn('[시작 화면] 못 열었다:', e)
  document.getElementById('kstart')?.remove()
  root.style.visibility = ''
}

void finishSignIn()
  .then((r) => { if (r !== null && 'error' in r) console.warn('[계정] 로그인 못 함:', r.error) })
  .catch((e: unknown) => console.warn('[계정] 로그인 못 함:', e))
  .finally(() => { if (account() !== null) void sync.start(); app.cloudChanged() })
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sync.flush() })
// 새 빌드가 올라왔으면 띠로 알린다 — 켜 둔 판이 옛 코드로 계속 돌지 않게 (형 10-24)
watchUpdates(root, () => sync.flush())
// 페이지는 굴러가지 않는다 — 전체화면을 끈 뒤 싸움 결과로 굴리다 판 전체가 밀려 위 카드가 잘렸다 (형 10-24)
pinPage()

// 홈 화면에 앱으로 (형: "매번 웹페이지로 플레이해야돼?") — 활터와 같은 워커. https 에서만, 로드가 끝난 뒤에 (main.ts 와 같은 규칙)
if (location.protocol === 'https:' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}) }, { once: true })
}
