/**
 * 풍습의 셈 — 결 풍습 · 나라 고리 · 땅 한 수가 판에 거는 규칙 (docs/realm/CUSTOMS.md §8 · data/customs.ts).
 *
 * 한 곳에서 끝나는 규칙은 그 자리에 둔다 — 징병·쇠·짓기는 economy, 사신은 diplomacy, 싸움과 행군은 season.
 * 여기에는 ① 여러 곳이 함께 묻는 셈(숨기 덤 · 고갯길 · 도읍 에우기 · 다시 일어날 불씨)과 ② 계절 끝의 걸음(다시 일어남 · 쇠 실은 배 ·
 * 말 치는 들 · 거른 봄 제사 · 여름 큰물)과 ③ 판을 열 때의 것(바닷가 여덟 나라)과 ④ 지도 표(규칙은 지도에 보이게 · GAP §11)를 둔다.
 * 순수 함수 — 굴림이 없다 (A1). 셈은 hasCustom 하나로만 묻는다.
 */
import { P } from '../tune/params.ts'
import { isSeasonEnd, monthly, seasonOf, seasons, yearOf } from './calendar.ts'
import { customDef, hasCustom, holders, noteCustom, noteOnce, type CustomId } from './data/customs.ts'
import { addGood, framesOf, goodOf, harvestModOf, isRiverside, sodoNeighbors, stockOf } from './economy.ts'
import { addFavor, declareWar, makeTruce, relationOf } from './diplomacy.ts'
import { addBond } from './heroes.ts'
import { t } from '../i18n/index.ts'
import { rn } from '../i18n/roman.ts'
import type { Army, EdgeKind, Realm, ReportLine } from './types.ts'

const menIn = (a: Army): number => Object.values(a.mix).reduce((s, v) => s + (v ?? 0), 0)

/** 어느 나라든 그 나라의 도읍인가 */
export function isCapitalNode(r: Realm, node: string): boolean {
  return Object.values(r.factions).some((f) => f.capital === node)
}

/** 그 고을과 길로 맞닿은 고을 — id 순서 */
function nextTo(r: Realm, node: string): string[] {
  const out = new Set<string>()
  for (const ed of Object.values(r.edges)) {
    if (ed.a === node) out.add(ed.b)
    else if (ed.b === node) out.add(ed.a)
  }
  return [...out].sort()
}

// ───────── 여러 곳이 함께 묻는 셈

/** 그 나라 군대가 이 길로 숨어 갈 때 더 숨는 몫 — 갈대밭(갈대·나루 길) · 뱃길(바닷길) */
export function concealBonus(r: Realm, faction: string | null | undefined, kind: EdgeKind, waterway?: 'river'): number {
  if (faction == null) return 0
  let c = 0
  if ((kind === 'reeds' || kind === 'ford') && hasCustom(r, faction, 'landReeds')) c += P.realm.landReedsConceal
  if (kind === 'sea' && waterway !== 'river' && hasCustom(r, faction, 'landPort')) c += P.realm.landPortConceal
  return c
}

/** 그 나라 군대가 이 길을 지날 때 더 걸리는 계절 — 고갯목의 값: 고갯길 한 계절 더 */
export function passExtra(r: Realm, faction: string | null | undefined, kind: EdgeKind): number {
  if (faction == null || kind !== 'pass') return 0
  return hasCustom(r, faction, 'landHigh') ? P.realm.landHighPass : 0
}

/**
 * 여섯 마을의 뜻(사로) — 사이가 무던한(중립) 나라는 불시에 치지 못한다. 그 고을로 떠나려던 턴에는 묻고 싸움만 정한다
 * (판정 season.applyOrders 와 적이 온다 예고 ai.strikeTurns 가 같이)
 */
export function asksFirst(r: Realm, faction: string, to: string): boolean {
  const n = r.nodes[to]
  return n !== undefined && n.owner !== null && n.owner !== faction && n.kind !== 'sodo' && relationOf(r, faction, n.owner).state === 'neutral' && hasCustom(r, faction, 'yeoseotmaeul')
}

/** 도읍 에우기(이서) — 남의 도읍을 칠 때의 성 배수 `t` 를 siegeFortPow 제곱으로 (판정 season.fight 와 셈 estimate 가 같이) */
export function siegeFort(r: Realm, faction: string, node: { readonly id: string; readonly owner: string | null }, t: number): number {
  if (t <= 1 || node.owner === faction || !isCapitalNode(r, node.id) || !hasCustom(r, faction, 'geumseong')) return t
  return Math.pow(t, P.realm.siegeFortPow)
}

/**
 * 도읍 에우기의 값 — 이서가 남의 도읍을 치면 그 나라와 동맹인 나라들이 모두 구하러 온다 (전쟁).
 * 「伊西古國來攻金城…忽有異兵來 其數不可勝紀 人皆珥竹葉」 — 구원군이 나타나 물리친 이야기를 값으로
 */
export function rescueCapital(r: Realm, attacker: string, node: string, victim: string | null, lines: ReportLine[]): void {
  if (victim === null || !isCapitalNode(r, node) || !hasCustom(r, attacker, 'geumseong')) return
  let n = 0
  for (const x of Object.keys(r.factions).sort()) {
    if (x === attacker || x === victim || relationOf(r, x, victim).state !== 'ally' || relationOf(r, x, attacker).state === 'war') continue
    declareWar(r, x, attacker, lines, 'rescue')
    n++
  }
  noteCustom(r, lines, attacker, 'geumseong', { node, other: victim, n })
}

/** 다시 일어남 — 도읍을 빼앗긴 채 불씨가 살아 있으면 [빼앗긴 계절, 들고일어날 수 있는 첫 계절, 마지막 계절]. 아니면 null */
export function riseState(r: Realm, faction: string): { lost: number; from: number; until: number } | null {
  if (!hasCustom(r, faction, 'ireoseom')) return null
  const st = r.rise?.[faction]
  if (st === undefined || st === 'done') return null
  const cap = r.factions[faction]?.capital
  if (cap === undefined || r.nodes[cap]?.owner === faction) return null
  if (r.season - st > seasons(r, P.realm.riseWindow)) return null
  return { lost: st, from: st + seasons(r, P.realm.riseWait), until: st + seasons(r, P.realm.riseWindow) }
}

// ───────── 판을 열 때

/**
 * 바닷가 여덟 나라(포상) — 판에 있는 포상 나라끼리 화친으로 시작한다. 가락은 처음부터 그들을 미워한다
 * (「浦上八國謀侵加羅」 — 나해이사금 14년). 판을 여는 함수(data/regions)가 한 번 부른다
 */
export function startCustoms(r: Realm): void {
  const ps = holders(r, 'posang')
  if (ps.length >= 2) for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) makeTruce(r, ps[i]!, ps[j]!)
  if (r.factions['guya'] !== undefined && !ps.includes('guya')) for (const p of ps) addFavor(r, 'guya', p, -P.realm.posangGuyaFavor)
}

// ───────── 계절 끝 (season.advance 9)

export function stepCustoms(r: Realm, lines: ReportLine[]): void {
  // 늘 걸린 것은 처음 한 번만 적는다 — 달천 철광(철광을 쥐었을 때) · 바닷가 여덟 나라(손잡은 포상 나라가 있을 때)
  for (const f of holders(r, 'dalcheon')) {
    const mine = Object.values(r.nodes).filter((n) => n.owner === f && n.kind === 'ironMine').sort((a, b) => (a.id < b.id ? -1 : 1))[0]
    if (mine !== undefined) noteOnce(r, lines, f, 'dalcheon', { node: mine.id })
  }
  for (const f of holders(r, 'posang')) {
    const mate = holders(r, 'posang').find((x) => x !== f && (relationOf(r, f, x).state === 'ally' || relationOf(r, f, x).state === 'truce'))
    if (mate !== undefined) noteOnce(r, lines, f, 'posang', { other: mate })
  }
  stepRise(r, lines)
  // 계절마다 한 번 도는 것 — 달 시계면 그 계절의 마지막 달에만 (calendar.isSeasonEnd)
  if (!isSeasonEnd(r)) return
  stepFuneral(r, lines)
  stepIronShip(r, lines)
  stepPasture(r, lines)
  stepSodoSkip(r, lines)
  stepFlood(r, lines)
}

/** 갈대밭(땅)의 값 — 여름 큰물: 여름이 끝날 때 우리 강가 고을의 집이 landReedsFlood 만큼 준다 */
function stepFlood(r: Realm, lines: ReportLine[]): void {
  if (seasonOf(r) !== 'summer' || P.realm.landReedsFlood <= 0) return
  for (const f of holders(r, 'landReeds')) {
    let lost = 0
    let at: string | undefined
    for (const n of Object.values(r.nodes).sort((a, b) => (a.id < b.id ? -1 : 1))) {
      if (n.owner !== f || n.hh <= 0 || !isRiverside(r, n.id)) continue
      const d = Math.round(n.hh * P.realm.landReedsFlood)
      if (d <= 0) continue
      n.hh -= d
      lost += d
      at ??= n.id
    }
    if (lost > 0) noteCustom(r, lines, f, 'landReeds', { ...(at !== undefined ? { node: at } : {}), n: lost })
  }
}

/**
 * 다시 일어남(압독·실직) — 도읍을 빼앗기고 riseWait 계절이 지나 riseWindow 안에, 빼앗은 나라가 도읍에 둔 군사가
 * 그 도읍 장정의 riseGuard 배보다 적으면 사람들이 들고일어나 되찾는다. 판에 한 번. 그 뒤 도읍의 집이 riseHH 만큼 준다
 * (「押督叛 發兵討平之 徙其餘衆於南地」 — 게임에서는 들고일어난 쪽이 이기는 갈래를 연다)
 */
function stepRise(r: Realm, lines: ReportLine[]): void {
  const R = P.realm
  for (const f of holders(r, 'ireoseom')) {
    const st = r.rise?.[f]
    if (st === 'done') continue
    const cap = r.factions[f]!.capital
    const node = r.nodes[cap]
    if (node === undefined) continue
    if (node.owner === f) {
      if (st !== undefined) delete r.rise![f]
      continue
    }
    if (st === undefined) {
      (r.rise ??= {})[f] = r.season
      continue
    }
    const since = r.season - st
    if (since > seasons(r, R.riseWindow)) {
      r.rise![f] = 'done' // 불씨가 꺼졌다
      continue
    }
    if (since < seasons(r, R.riseWait) || node.owner === null) continue
    const holder = node.owner
    const here = Object.values(r.armies).filter((a) => a.at === cap && a.march === null && a.faction === holder)
    const guard = here.reduce((s, a) => s + menIn(a), 0)
    if (guard >= node.hh * R.militiaPerHH * R.riseGuard) continue
    // 들고일어난다 — 남은 지킴이는 흩어지고, 도읍이 돌아온다
    for (const a of here) {
      if (a.hero !== null && r.heroes[a.hero] !== undefined) r.heroes[a.hero]!.at = null
      delete r.armies[a.id]
    }
    const men = Math.round(node.hh * R.riseMen)
    node.owner = f
    node.takenAt = r.season
    node.hh = Math.max(0, Math.round(node.hh * (1 - R.riseHH)))
    node.sown = Math.min(node.sown, node.hh)
    if (men > 0) {
      let i = 1
      while (r.armies[`a-${f}-rise-${r.season}-${i}`] !== undefined) i++
      const id = `a-${f}-rise-${r.season}-${i}`
      r.armies[id] = { id, faction: f, hero: null, mix: { spear: men }, equip: 'stone', morale: 1, at: cap, march: null }
    }
    r.rise![f] = 'done'
    if (relationOf(r, f, holder).state !== 'war') declareWar(r, f, holder, lines, 'attack')
    for (const known of Object.values(r.intel)) {
      const k = known[cap]
      if (k !== undefined) k.force = null
    }
    lines.push({ kind: 'take', faction: f, node: cap })
    noteCustom(r, lines, f, 'ireoseom', { node: cap, other: holder, n: men })
  }
}

/**
 * 말 장례(마한) — 가을마다 곡식(소)과 가진 말을 장례에 바쳐 크게 묻는다. 군주 말고 우리 장수마다 정이 오른다
 * (「牛馬盡於送死」 — 소와 말은 장례에 다 쓴다). 곡식이 모자라면 그해는 거른다
 */
function stepFuneral(r: Realm, lines: ReportLine[]): void {
  const R = P.realm
  if (seasonOf(r) !== 'autumn') return
  for (const f of holders(r, 'maljangrye')) {
    const s = stockOf(r, f)
    if (s.grain < R.maljangGrain) continue
    const horses = Math.max(0, Math.floor(goodOf(s, 'horse')))
    s.grain -= R.maljangGrain
    if (horses > 0) addGood(r, f, 'horse', -horses)
    const d = R.maljangBond + Math.min(R.maljangBond, horses * R.maljangHorseBond)
    const heroes = Object.values(r.heroes).filter((h) => h.faction === f && h.status === 'free').sort((a, b) => (a.id < b.id ? -1 : 1))
    for (const h of heroes) addBond(r, h, d, lines)
    noteCustom(r, lines, f, 'maljangrye', { n: horses, m: Math.round(d) })
  }
}

/** 쇠 실은 배(가락) — 가을에 포구가 있으면 soebaeKeep 을 넘는 쇠를 soebaeMax 까지 배에 실어 곡식으로 바꾼다 */
function stepIronShip(r: Realm, lines: ReportLine[]): void {
  const R = P.realm
  if (seasonOf(r) !== 'autumn') return
  for (const f of holders(r, 'soebae')) {
    const port = Object.values(r.nodes).filter((n) => n.owner === f && n.kind === 'port').sort((a, b) => (a.id < b.id ? -1 : 1))[0]
    if (port === undefined) continue
    const s = stockOf(r, f)
    const x = Math.min(R.soebaeMax, Math.floor(s.iron - R.soebaeKeep))
    if (x <= 0) continue
    const grain = Math.round(x * R.soebaePrice)
    s.iron -= x
    s.grain += grain
    noteCustom(r, lines, f, 'soebae', { node: port.id, n: x, m: grain })
  }
}

/** 말 치는 들(땅) — 그 나라 고을과 맞닿은(또는 쥔) 목장 땅이 남의 것이 아니면, 겨울 빼고 계절마다 말이 들고 먹이 곡식이 든다 */
function stepPasture(r: Realm, lines: ReportLine[]): void {
  const R = P.realm
  if (seasonOf(r) === 'winter') return
  for (const f of holders(r, 'landPasture')) {
    const field = pastureFor(r, f)
    if (field === null) continue
    const s = stockOf(r, f)
    if (s.grain < R.landPastureGrain) continue
    s.grain -= R.landPastureGrain
    addGood(r, f, 'horse', R.landPastureHorse)
    noteOnce(r, lines, f, 'landPasture', { node: field, n: R.landPastureHorse, m: R.landPastureGrain }) // 계절마다 드는 것은 처음 한 번만 적는다 (지도 표가 늘 말한다)
  }
}

/** 그 나라가 말을 치는 목장 땅 — 쥐었거나, 제 고을과 맞닿고 주인이 없는 목장. 없으면 null */
export function pastureFor(r: Realm, faction: string): string | null {
  const mine = Object.values(r.nodes).filter((n) => n.owner === faction).map((n) => n.id).sort()
  for (const id of mine) if (r.nodes[id]!.tags.includes('pasture')) return id
  for (const id of mine) {
    for (const nb of nextTo(r, id)) {
      const n = r.nodes[nb]
      if (n !== undefined && n.tags.includes('pasture') && (n.owner === null || n.owner === faction)) return nb
    }
  }
  return null
}

/** 소도 곁(땅) — 봄이 끝날 때까지 봄 제사를 안 지냈으면 그해 가을걷이가 준다 (소도와 맞닿은 고을이 있을 때만) */
function stepSodoSkip(r: Realm, lines: ReportLine[]): void {
  if (seasonOf(r) !== 'spring') return
  const year = yearOf(r)
  for (const f of holders(r, 'landSodo')) {
    const near = sodoNeighbors(r, f)
    if (near.length === 0 || r.blessed?.[f] === year) continue
    const mul = harvestModOf(r, f) * P.realm.landSodoSkip
    ;(r.harvestMod ??= {})[f] = { year, mul }
    noteCustom(r, lines, f, 'landSodo', { node: near[0]!, n: 0 })
  }
}

// ───────── 지도 표 (규칙은 지도에 보이게 — GAP §11)

export interface CustomMark {
  readonly id: CustomId
  /** 고을 이름표 옆의 짧은 글 (두세 낱말) */
  readonly label: string
  /** 누르면 뜨는 말 */
  readonly tip: string
  /** 지금 막 걸려 있다 (빛나게) */
  readonly hot?: boolean
}

/**
 * 그 고을에 지금 걸린 풍습 — 보는 나라(viewer)의 것만, 다시 일어날 불씨는 누구의 것이든 (빼앗은 쪽이 알아야 한다).
 * 규칙이 걸릴 때만 뜬다: 여름의 갈대 · 봄의 소도 · 쌓인 덩이쇠 · 가을의 쇠배.
 */
export function customMarks(r: Realm, nodeId: string, viewer: string): CustomMark[] {
  const n = r.nodes[nodeId]
  if (n === undefined) return []
  const out: CustomMark[] = []
  const season = seasonOf(r)
  // 다시 일어날 불씨 — 빼앗긴 도읍 (누구에게나)
  for (const f of holders(r, 'ireoseom')) {
    if (r.factions[f]?.capital !== nodeId) continue
    const st = riseState(r, f)
    if (st === null) continue
    const who = r.factions[f]?.name ?? ''
    out.push({ id: 'ireoseom', label: t('hook.ireoseom.label'), tip: t('hook.ireoseom.tip', { who: rn(who) }), hot: r.season >= st.from })
  }
  const owner = n.owner
  if (owner !== viewer || owner === null) return out
  const has = (id: CustomId): boolean => hasCustom(r, owner, id)
  const cap = r.factions[owner]?.capital === nodeId
  // 책화 — 남의 땅과 맞닿은 우리 고을 (경계): 들어온 적은 물어내야 한다
  if (has('chaekhwa') && nextTo(r, nodeId).some((x) => { const o = r.nodes[x]?.owner; return o != null && o !== owner && r.nodes[x]?.kind !== 'sodo' })) out.push({ id: 'chaekhwa', label: t('hook.chaekhwa.label'), tip: t('hook.chaekhwa.tip') })
  if (cap && has('maljangrye')) out.push({ id: 'maljangrye', label: t('hook.maljangrye.label'), tip: t('hook.maljangrye.tip'), hot: season === 'autumn' })
  if (n.kind === 'ironMine' && has('dalcheon')) out.push({ id: 'dalcheon', label: t('hook.dalcheon.label'), tip: t('hook.dalcheon.tip', { name: customDef('dalcheon').name }) })
  if (n.kind === 'ironMine' && has('landIron')) out.push({ id: 'landIron', label: t('hook.landIron.label'), tip: t('hook.landIron.tip') })
  if (cap && has('sonoe')) out.push({ id: 'sonoe', label: t('hook.sonoe.label', { n: framesOf(r, owner) }), tip: t('hook.sonoe.tip') })
  if (cap && has('deongisoe') && goodOf(stockOf(r, owner), 'iron') >= P.realm.deongiCovet) out.push({ id: 'deongisoe', label: t('hook.deongisoe.label'), tip: t('hook.deongisoe.tip'), hot: true })
  if (n.kind === 'port' && has('soebae') && season === 'autumn') out.push({ id: 'soebae', label: t('hook.soebae.label'), tip: t('hook.soebae.tip'), hot: true })
  if (n.kind === 'port' && has('landPort')) out.push({ id: 'landPort', label: t('hook.landPort.label'), tip: t('hook.landPort.tip') })
  const edges = Object.values(r.edges).filter((e) => e.a === nodeId || e.b === nodeId)
  if (has('landReeds') && (n.tags.includes('reeds') || n.tags.includes('shallows') || edges.some((e) => e.kind === 'reeds' || e.kind === 'ford'))) {
    out.push(season === 'summer'
      ? { id: 'landReeds', label: t('hook.landReeds.label.summer'), tip: t('hook.landReeds.tip.summer'), hot: true }
      : { id: 'landReeds', label: t('hook.landReeds.label'), tip: t('hook.landReeds.tip') })
  }
  if (has('landHigh') && (n.tags.includes('high') || n.kind === 'fort' || edges.some((e) => e.kind === 'pass'))) out.push({ id: 'landHigh', label: t('hook.landHigh.label'), tip: t(monthly(r) ? 'hook.landHigh.tip.month' : 'hook.landHigh.tip') })
  if (has('landSodo') && sodoNeighbors(r, owner).includes(nodeId)) {
    out.push(season === 'spring' && r.blessed?.[owner] !== yearOf(r)
      ? { id: 'landSodo', label: t('hook.landSodo.label.spring'), tip: t('hook.landSodo.tip.spring'), hot: true }
      : { id: 'landSodo', label: t('hook.landSodo.label'), tip: t('hook.landSodo.tip') })
  }
  if (has('landPasture') && pastureFor(r, owner) !== null && nextTo(r, nodeId).includes(pastureFor(r, owner)!)) out.push({ id: 'landPasture', label: t('hook.landPasture.label'), tip: t('hook.landPasture.tip') })
  return out
}
