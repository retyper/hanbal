/**
 * 장수 열전의 판 밖 기록 — 금 · 상점 영구 강화 · 스테이지 휘장 (형 11-16: 다이센카식 「돈을 모아 상점에서 사서 새 판마다 기본 능력치가 자란다
 * · 중간 패배는 조금, 다 깨면 많이 · 스테이지를 깨면 휘장」). 본편 저장(hanbal.realm.*)과 따로인 한 칸.
 * 상점 값은 언제든 전부 되돌려 받는다 (다이센카와 같이) · 다만 되돌리기 값을 낸다 (11-19 형 · refundFee).
 */
import { HAEBI_SHOP as SH, HAEBI_STAGES as ST, HAEBI_WALL as WALL, HAEBI_REFUND as RF, HAEBI_GOODS as GD } from '../tune/params.ts'
import { NO_BONUS, type Bonus, type Kit, type StageId } from './haebi.ts'
import { META_KEY } from './link.ts'
import { DLC } from '../realm/dlc.ts'
import { DEMO } from '../realm/edition.ts'

export type ShopKey = keyof Bonus
export const SHOP: readonly { key: ShopKey; name: string; glyph: string; desc: (lv: number) => string }[] = [
  { key: 'might', name: '힘', glyph: '力', desc: lv => `모든 공격 피해 +${Math.round(lv * SH.might.step * 100)}%` },
  { key: 'vigor', name: '체력', glyph: '體', desc: lv => `최대 체력 +${lv * SH.vigor.step}` },
  { key: 'armor', name: '갑옷', glyph: '甲', desc: lv => `받는 피해 −${lv * SH.armor.step}` },
  { key: 'regen', name: '회복', glyph: '癒', desc: lv => `초마다 체력 +${(lv * SH.regen.step).toFixed(1)}` },
  { key: 'haste', name: '손놀림', glyph: '迅', desc: lv => `공격 속도 +${Math.round(lv * SH.haste.step * 100)}%` },
  { key: 'swift', name: '발놀림', glyph: '足', desc: lv => `이동 속도 +${Math.round(lv * SH.swift.step * 100)}%` },
  { key: 'magnet', name: '끌어오기', glyph: '引', desc: lv => lv >= SH.magnet.max ? '화면 전체의 기세를 끌어옵니다' : `기세 줍는 거리 +${Math.round(lv * SH.magnet.step * 100)}%` },
  { key: 'wisdom', name: '깨달음', glyph: '智', desc: lv => `기세 얻는 양 +${Math.round(lv * SH.wisdom.step * 100)}%` },
  { key: 'revive', name: '부활', glyph: '魂', desc: lv => `쓰러지면 ${lv}번 다시 일어남` },
  { key: 'reroll', name: '다시 고르기', glyph: '擲', desc: lv => `판마다 다시 고르기 +${lv}번` },
  { key: 'greed', name: '전리품', glyph: '金', desc: lv => `판이 끝나고 받는 금 +${Math.round(lv * SH.greed.step * 100)}%` },
  { key: 'luck', name: '급소', glyph: '運', desc: lv => `${Math.round(lv * SH.luck.step * 100)}% 확률로 두 배 피해` },
]
/** 본편 스테이지 셋 + 진각성 묶음(DLC)의 둘 (realm/dlc.ts) */
// 체험판은 숲 한 판 (realm/edition.ts)
export const STAGE_ORDER: readonly Exclude<StageId, 'trial'>[] = DEMO ? ['forest'] : ['forest', 'ford', 'palisade', ...(DLC.trueWake ? ['snow', 'fortress'] as const : [])]
export interface RaidMeta { gold: number; spent: number; shop: Bonus; cleared: Partial<Record<StageId, boolean>>; best: Partial<Record<StageId, number>>; runs: number
  /** 장수마다 깬 스테이지 — 본편 진각성 자격 (link.ts SEAL_STAGE) */
  heroes: Record<string, StageId[]>
  /** 장수마다 보물 상자 대박 횟수 (60-JACKPOT · 다이센카의 캐릭터 기록) — five 5개가 터진 번수 · eight 8개가 터진 번수 */
  jackpots: Record<string, JackpotRecord>
  /** 82-HARD 장수마다 「험」으로 깬 스테이지 — 힘은 없고 출전 목록의 ★ 표시만 (20 Minutes Till Dawn 의 캐릭터 밑 기록 · Hades 무기마다 열기) */
  hard: Record<string, StageId[]>
  /** 출전 화면에서 「험」을 켜 두었나 — 다음에 열어도 그대로 (깬 스테이지에서만 실제로 켜진다 · hardOpen) */
  hardOn: boolean
  /** 82-HARD 산 강화 가운데 꺼 둔 칸 (Vampire Survivors 의 PowerUp 끄기) — 값 없이 켰다 껐다 · 금은 돌려주지 않는다 · 산 단계는 그대로 */
  off: ShopKey[]
  /** 장터에서 사서 다음 판에 들고 갈 물건 (판을 시작하면 빈다 · HAEBI_GOODS) */
  pack: GoodKey[]
  /** 지금 장터 — run 번째 판 뒤의 물건 · rolls 이번에 바꾼 번수 · sold 이번 물건 가운데 산 것 */
  market: { run: number; rolls: number; sold: GoodKey[] } }
export type GoodKey = keyof typeof GD.items
export const GOODS = Object.keys(GD.items) as GoodKey[]
export interface JackpotRecord { five: number; eight: number }
const KEY = META_KEY
const fresh = (): RaidMeta => ({ gold: 0, spent: 0, shop: { ...NO_BONUS }, cleared: {}, best: {}, runs: 0, heroes: {}, jackpots: {}, hard: {}, hardOn: false, off: [], pack: [], market: { run: 0, rolls: 0, sold: [] } })

/** 다음 단계 값 — 단계가 오를수록 비싸진다 */
export const shopCost = (key: ShopKey, lv: number) => Math.round(SH[key].cost * (lv + 1) ** SH.growth)
export const shopMax = (key: ShopKey) => SH[key].max
/** 깨야 열리는 스테이지 — 앞 스테이지를 깨면 다음이 열린다 */
export const stageOpen = (m: RaidMeta, id: Exclude<StageId, 'trial'>) => { const i = STAGE_ORDER.indexOf(id); return i <= 0 || !!m.cleared[STAGE_ORDER[i - 1]!] }
export const stageName = (id: StageId) => ST[id].name
/** 판에 실제로 붙는 강화 — 꺼 둔 칸(off)은 0 */
export const activeShop = (m: Pick<RaidMeta, 'shop' | 'off'>): Bonus => { const b = { ...m.shop }; for (const k of m.off) b[k] = 0; return b }
/** 칸 끄기·켜기 — 산 적 없는 칸은 끌 것이 없다 (false) */
export function toggleOff(m: RaidMeta, key: ShopKey) {
  if (m.off.includes(key)) { m.off = m.off.filter(k => k !== key); return true }
  if (m.shop[key] <= 0) return false
  m.off = [...m.off, key]; return true
}
/** 82-HARD 「험」이 열렸나 — 그 스테이지를 (계정 누구라도) 한 번 깼으면 (VS Hyper 처럼 스테이지마다) */
export const hardOpen = (m: Pick<RaidMeta, 'cleared'>, id: StageId) => !!m.cleared[id]
/** 이 장수가 이 스테이지를 「험」으로 깼나 */
export const hardCleared = (m: Pick<RaidMeta, 'hard'>, hero: string, id: StageId) => !!m.hard[hero]?.includes(id)
/** 상점을 끝까지 올리는 데 드는 금. 추천 문턱은 자석의 예전 상한을 인수로 받는다. */
export const shopTotal = (magnetCap: number = SH.magnet.max) => SHOP.reduce((sum, it) => { const max = it.key === 'magnet' ? Math.min(magnetCap, shopMax(it.key)) : shopMax(it.key); for (let lv = 0; lv < max; lv++) sum += shopCost(it.key, lv); return sum }, 0)
/**
 * 벽 앞인가 — 그 스테이지가 「1분 벽」이 있는 판이고(HAEBI_WALL · 목책) 아직 못 깼는데, 거기서 오래 버틴 적도 없고 상점도 얇다.
 * 벽을 넘었다고 보는 때: 그 스테이지에서 WALL.survive 초를 넘겨 버텼거나, 상점에 쓴 금이 전체 값의 WALL.shop[묶음] 몫에 닿았다.
 */
export const behindWall = (m: RaidMeta, id: Exclude<StageId, 'trial'>, kit: Kit) =>
  id === WALL.stage && !m.cleared[id] && (m.best[id] ?? 0) <= WALL.survive && m.spent < shopTotal(SH.magnet.recommendationCap) * WALL.shop[kit]
/**
 * 출전 화면이 골라 두는 스테이지 — 열렸고 아직 못 깬 첫 스테이지(다 깼으면 첫 스테이지). 다만 벽 앞이면 바로 앞 스테이지를 골라 둔다 (각성 v2 가9):
 * 상점이 얇은 손님이 목책에서 곧바로 쓰러져 금 한두 자리를 받는 판을 되풀이하지 않게. 골라 두기만 한다: 손님이 직접 목책을 누르는 것은 막지 않는다.
 */
export function pickStage(m: RaidMeta, kit: Kit): Exclude<StageId, 'trial'> {
  const i = STAGE_ORDER.findIndex(id => stageOpen(m, id) && !m.cleared[id])
  return STAGE_ORDER[i > 0 && behindWall(m, STAGE_ORDER[i]!, kit) ? i - 1 : Math.max(0, i)]!
}

export function loadMeta(): RaidMeta {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return fresh()
    const m = JSON.parse(raw) as Partial<RaidMeta>
    const shop = { ...NO_BONUS }
    for (const k of Object.keys(shop) as ShopKey[]) shop[k] = Math.max(0, Math.min(shopMax(k), Math.floor(Number(m.shop?.[k] ?? 0)) || 0))
    return { gold: Math.max(0, Math.floor(Number(m.gold) || 0)), spent: Math.max(0, Math.floor(Number(m.spent) || 0)), shop, cleared: m.cleared ?? {}, best: m.best ?? {}, runs: Math.max(0, Number(m.runs) || 0), heroes: cleanHeroes(m.heroes), jackpots: cleanJackpots(m.jackpots), hard: cleanHeroes(m.hard), hardOn: m.hardOn === true, off: Array.isArray(m.off) ? [...new Set(m.off.filter((k): k is ShopKey => typeof k === 'string' && k in shop))] : [], pack: cleanGoods(m.pack).slice(0, GD.packMax), market: { run: count(m.market?.run), rolls: count(m.market?.rolls), sold: cleanGoods(m.market?.sold) } }
  } catch { return fresh() }
}
export function saveMeta(m: RaidMeta) { try { localStorage.setItem(KEY, JSON.stringify(m)) } catch { /* 사생활 창 등 — 이번 판만 */ } }

export function buy(m: RaidMeta, key: ShopKey) {
  const lv = m.shop[key]; if (lv >= shopMax(key)) return false
  const cost = shopCost(key, lv); if (m.gold < cost) return false
  m.gold -= cost; m.spent += cost; m.shop[key] = lv + 1; return true
}
/**
 * 되돌리기 값 (11-19 형: 「능력치 초기화는 무료로 하지 말고 돈 써서」 · HAEBI_REFUND) — 쓴 금의 몫 · 적어도 min · 많아야 쓴 금 · 쓴 금이 없으면 0
 */
export const refundFee = (m: Pick<RaidMeta, 'spent'>) => m.spent <= 0 ? 0 : Math.min(m.spent, Math.max(RF.min, Math.round(m.spent * RF.share / RF.round) * RF.round))
/** 산 것을 모두 되돌린다 — 지금 가진 금에서 값(refundFee)을 내고 쓴 금을 전부 돌려받는다 · 금이 모자라거나 쓴 금이 없으면 false */
const cleanGoods = (x: unknown): GoodKey[] => Array.isArray(x) ? x.filter((k): k is GoodKey => typeof k === 'string' && k in GD.items) : []
/** 지금 장터 — 판이 끝났으면(runs 가 바뀌면) 새 물건 */
export function marketNow(m: RaidMeta) { if (m.market.run !== m.runs) m.market = { run: m.runs, rolls: 0, sold: [] }; return m.market }
/** 장터 물건 slots 개 — 판 번호와 바꾼 번수로 정해진다(같은 기록이면 같은 물건 · 다시 열어도 그대로) */
export function marketStock(m: RaidMeta): GoodKey[] {
  const mk = marketNow(m), pool = [...GOODS], out: GoodKey[] = []
  let h = (Math.imul(m.runs + 1, 2654435761) ^ Math.imul(mk.rolls + 7, 40503)) >>> 0
  while (out.length < GD.slots && pool.length) { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0; out.push(pool.splice(h % pool.length, 1)[0]!) }
  return out
}
export const rerollCost = (m: RaidMeta) => GD.reroll + marketNow(m).rolls * GD.rerollGrow
/** 금을 내고 장터 물건을 바꾼다 · 모자라면 false */
export function rerollMarket(m: RaidMeta) { const c = rerollCost(m); if (m.gold < c) return false; m.gold -= c; m.market.rolls++; m.market.sold = []; return true }
/** 장터 물건을 보따리에 산다 — 이번 물건에 있고 · 안 팔렸고 · 보따리에 자리가 있고 · 금이 있으면 */
export function buyGood(m: RaidMeta, k: GoodKey) {
  if (!marketStock(m).includes(k) || m.market.sold.includes(k) || m.pack.length >= GD.packMax || m.gold < GD.items[k].cost) return false
  m.gold -= GD.items[k].cost; m.market.sold.push(k); m.pack.push(k); return true
}
/** 보따리 i 번째 물건을 값 그대로 되돌린다 (판 시작 전) — 지금 장터의 그 물건이면 다시 살 수 있게 */
export function returnGood(m: RaidMeta, i: number) {
  const k = m.pack[i]; if (k === undefined) return false
  m.pack.splice(i, 1); m.gold += GD.items[k].cost
  const s = marketNow(m).sold.indexOf(k); if (s >= 0) m.market.sold.splice(s, 1)
  return true
}
/** 보따리 물건을 강화에 더한다 — 이번 판 한 번만 (단 끝을 넘어도) */
export function packBonus(b: Bonus, pack: readonly GoodKey[]): Bonus { const o = { ...b }; for (const k of pack) o[GD.items[k].key] += GD.items[k].add; return o }
export function refund(m: RaidMeta) {
  const fee = refundFee(m); if (m.spent <= 0 || m.gold < fee) return false
  m.gold += m.spent - fee; m.spent = 0; m.shop = { ...NO_BONUS }; m.off = []; return true
}
const cleanHeroes = (x: unknown): Record<string, StageId[]> => {
  const out: Record<string, StageId[]> = {}
  if (x && typeof x === 'object') for (const [id, s] of Object.entries(x)) if (Array.isArray(s)) out[id] = s.filter((v): v is StageId => typeof v === 'string' && v in ST)
  return out
}
const count = (v: unknown) => Math.max(0, Math.floor(Number(v)) || 0)
const cleanJackpots = (x: unknown): Record<string, JackpotRecord> => {
  const out: Record<string, JackpotRecord> = {}
  if (x && typeof x === 'object') for (const [id, v] of Object.entries(x)) if (v && typeof v === 'object') out[id] = { five: count((v as Partial<JackpotRecord>).five), eight: count((v as Partial<JackpotRecord>).eight) }
  return out
}
/** 그 장수의 상자 대박 기록 (없으면 0 · 0) */
export const heroJackpots = (m: RaidMeta, hero: string): JackpotRecord => m.jackpots[hero] ?? { five: 0, eight: 0 }
/** 이번 판에서 터진 대박을 그 장수 기록에 더한다 (판이 끝날 때 한 번) */
export function recordJackpots(m: RaidMeta, hero: string, five: number, eight: number) {
  if (count(five) + count(eight) <= 0) return
  const r = m.jackpots[hero] ??= { five: 0, eight: 0 }
  r.five += count(five); r.eight += count(eight)
}
/** 판 결과를 적는다 — 받은 금 · 깸(휘장 · 그 장수의 깸) · 가장 오래 버틴 시간. 새로 휘장을 받았으면 first, 이 장수로 처음 깼으면 heroFirst */
export function record(m: RaidMeta, stage: StageId, gold: number, won: boolean, seconds: number, hero?: string, hard = false) {
  m.gold += gold; m.runs++
  m.best[stage] = Math.max(m.best[stage] ?? 0, Math.floor(seconds))
  const first = won && !m.cleared[stage]
  if (won) m.cleared[stage] = true
  const mine = won && hero !== undefined ? (m.heroes[hero] ??= []) : null
  const heroFirst = mine !== null && !mine.includes(stage)
  if (heroFirst) mine.push(stage)
  // 82-HARD: 「험」으로 이겼으면 그 장수의 ★ — 처음이면 hardFirst
  const hardMine = won && hard && hero !== undefined ? (m.hard[hero] ??= []) : null
  const hardFirst = hardMine !== null && !hardMine.includes(stage)
  if (hardFirst) hardMine.push(stage)
  return { first, heroFirst, hardFirst }
}
