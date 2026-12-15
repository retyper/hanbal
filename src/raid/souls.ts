/**
 * 혼 셋 각성 (형 12-15 「구미호의 혼, 이무기의 혼, 불가사리의 혼을 얻어서 내가 소지한 개수를 보여주고 장수 아무한테나 장착 ·
 * 각성하기 전까지는 빼고 낄 수 있게 · 3개 다 끼우면 각성 버튼 · 각성하면 장착된 혼이 소멸 · 3개 잡고 1명 각성」).
 *  - 열전 세 판(숲 구미호 · 여울 이무기 · 목책 불가사리)의 두목을 쓰러뜨릴 때마다 그 혼 하나 (계정 단위 · 장수와 따로)
 *  - 아무 장수에게나 판마다 한 홈씩 끼운다 · 각성 전까지는 빼고 낀다 · 셋이 다 차면 각성할 수 있고, 각성하면 끼운 셋이 사라진다
 *  - have 는 가진 수(끼운 것 포함) · 남은 수 = have − 끼운 수
 * 판의 셈(sim)은 여기를 읽지 않는다. 저장은 KV 로 받아 시험이 플레이어 저장을 건드리지 않는다.
 */
import { AWAKEN_STAGES, META_KEY } from './link.ts'

export type SoulKind = typeof AWAKEN_STAGES[number]
export const SOUL_KINDS: readonly SoulKind[] = AWAKEN_STAGES
export const SOULS_KEY = 'hanbal.raid.souls.v1'
export interface Souls { v: 1; have: Record<SoulKind, number>; equip: Record<string, SoulKind[]> }
interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

const empty = (): Souls => ({ v: 1, have: { forest: 0, ford: 0, palisade: 0 }, equip: {} })
const isKind = (x: unknown): x is SoulKind => typeof x === 'string' && (SOUL_KINDS as readonly string[]).includes(x)
const obj = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x)

function parse(raw: string | null): Souls | null {
  if (raw === null) return null
  let x: unknown
  try { x = JSON.parse(raw) } catch { return null }
  if (!obj(x) || x['v'] !== 1 || !obj(x['have']) || !obj(x['equip'])) return null
  const s = empty()
  for (const k of SOUL_KINDS) { const n = x['have'][k]; s.have[k] = typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0 }
  for (const [id, list] of Object.entries(x['equip'])) if (Array.isArray(list)) { const kinds = [...new Set(list.filter(isKind))]; if (kinds.length) s.equip[id] = kinds }
  return s
}

/** 저장이 있나 (혼 시대가 시작됐나 · 옛 「장수마다 세 판」 각성 증거를 더는 새로 세지 않는다) */
export function soulsStarted(kv: KV): boolean { try { return kv.getItem(SOULS_KEY) !== null } catch { return false } }
/** 읽기 — 없거나 깨졌으면 빈 것 */
export function loadSouls(kv: KV): Souls { try { return parse(kv.getItem(SOULS_KEY)) ?? empty() } catch { return empty() } }
export function saveSouls(kv: KV, s: Souls): boolean { try { kv.setItem(SOULS_KEY, JSON.stringify(s)); return true } catch { return false } }

/** 끼운 수 */
export const equipped = (s: Souls, kind: SoulKind): number => Object.values(s.equip).reduce((n, l) => n + (l.includes(kind) ? 1 : 0), 0)
/** 남은 수 (아직 아무에게도 안 끼운 것) */
export const freeSouls = (s: Souls, kind: SoulKind): number => Math.max(0, s.have[kind] - equipped(s, kind))
export const heroSouls = (s: Souls, hero: string): readonly SoulKind[] => s.equip[hero] ?? []
/** 셋이 다 찼나 */
export const soulsFull = (s: Souls, hero: string): boolean => SOUL_KINDS.every(k => heroSouls(s, hero).includes(k))

/** 두목을 쓰러뜨렸다 — 그 판의 혼 하나 (세 판이 아니면 없음) */
export function gainSoul(s: Souls, stage: string): SoulKind | null {
  if (!isKind(stage)) return null
  s.have[stage]++
  return stage
}
/** 끼우기 — 남은 혼이 있고, 그 장수의 그 홈이 비었을 때만 */
export function equipSoul(s: Souls, hero: string, kind: SoulKind): boolean {
  const list = s.equip[hero] ?? []
  if (list.includes(kind) || freeSouls(s, kind) <= 0) return false
  s.equip[hero] = [...list, kind]
  return true
}
/** 빼기 — 각성 전까지는 언제나 */
export function unequipSoul(s: Souls, hero: string, kind: SoulKind): boolean {
  const list = s.equip[hero] ?? []
  if (!list.includes(kind)) return false
  const rest = list.filter(k => k !== kind)
  if (rest.length) s.equip[hero] = rest; else delete s.equip[hero]
  return true
}
/** 각성 — 셋이 다 찼으면 끼운 셋이 사라진다 (각성 기록은 부르는 쪽이 적는다) */
export function consumeSouls(s: Souls, hero: string): boolean {
  if (!soulsFull(s, hero)) return false
  for (const k of SOUL_KINDS) s.have[k] = Math.max(0, s.have[k] - 1)
  delete s.equip[hero]
  return true
}

/**
 * 혼 시대로 옮기기 (한 번) — 옛 규칙(그 장수로 세 판을 다 깸)에서 반쯤 온 장수는 깬 판만큼 혼을 가진 채 그 장수에게 끼워 둔다 (진행이 사라지지 않는다).
 * 다 깬 장수(이미 각성)는 건드리지 않는다 · 각성 기록에 박는 일은 awakening-store 가 먼저 한다.
 */
export function startSouls(kv: KV, awake: (hero: string) => boolean): Souls {
  if (soulsStarted(kv)) return loadSouls(kv)
  const s = empty()
  let meta: unknown = null
  try { meta = JSON.parse(kv.getItem(META_KEY) ?? 'null') } catch { meta = null }
  if (obj(meta) && obj(meta['heroes'])) for (const [id, stages] of Object.entries(meta['heroes'])) {
    if (!Array.isArray(stages) || awake(id)) continue
    const kinds = SOUL_KINDS.filter(k => stages.includes(k))
    if (kinds.length === SOUL_KINDS.length || !kinds.length) continue
    for (const k of kinds) s.have[k]++
    s.equip[id] = [...kinds]
  }
  saveSouls(kv, s)
  return s
}
