/** 56-A storage boundary. KV is injected so tests never touch a player's localStorage. */
import { t } from '../../i18n/index.ts'
import type { KV } from './saves.ts'
import type { Realm, ReportLine } from '../../realm/types.ts'
import { personOf, DEX_DEMON } from '../../realm/person.ts'
import { clearedAll } from '../../raid/link.ts'
import { consumeSouls, loadSouls, saveSouls, soulsStarted, startSouls } from '../../raid/souls.ts'
import { applyCampaignAwakening, awakeningPersonAllowed, campaignAwakeningProofs, mergeAwakeningProfile, type AwakeningProfile, type AwakeningProof } from '../../realm/awakening.ts'

export const AWAKENING_KEY = 'hanbal.realm.awakening.v1'
export type AwakeningWrite = { ok: boolean; changed: boolean; why?: string }
const empty = (): AwakeningProfile => ({ v: 1, people: {} })
const obj = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x)
const parse = (raw: string | null): unknown => { try { return raw === null ? null : JSON.parse(raw) as unknown } catch { return undefined } }
const get = (kv: KV, key: string): string | null => { try { return kv.getItem(key) } catch { return null } }
function valid(x: unknown): x is AwakeningProfile {
  return obj(x) && x['v'] === 1 && obj(x['people'])
    && Object.values(x['people']).every(e => obj(e) && e['unlocked'] === true && (e['appearanceAwake'] === undefined || typeof e['appearanceAwake'] === 'boolean'))
}

/** Standalone raids can recover old campaign/trial unlocks without importing the campaign app.
 * DEX_AWOKE alone is deliberately excluded: old borrowed tutorial records are ambiguous. */
export function storedAwakeningProofs(kv: KV): AwakeningProof[] {
  const out: AwakeningProof[] = []
  const current = parse(get(kv, 'hanbal.realm.v2'))
  const saved = obj(current) && current['v'] === 2 && obj(current['realm']) ? current : parse(get(kv, 'hanbal.realm.v2.prev'))
  if (obj(saved) && saved['v'] === 2 && obj(saved['realm'])) {
    const r = saved['realm']
    if (typeof r['player'] === 'string' && obj(r['heroes'])) for (const [id, value] of Object.entries(r['heroes'])) {
      if (obj(value) && value['faction'] === r['player'] && value['ascended'] === true && (id !== 'tut-malgalgi' || value['trialCleared'] === true))
        out.push({ heroId: id, unlocked: true, ...(typeof value['awakeningLook'] === 'boolean' ? { appearanceAwake: value['awakeningLook'] } : {}) })
    }
  }
  const roster = parse(get(kv, 'hanbal.raid.roster'))
  if (Array.isArray(roster)) for (const h of roster) if (obj(h) && typeof h['id'] === 'string' && h['ascended'] === true && (h['id'] !== 'tut-malgalgi' || h['trialCleared'] === true))
    out.push({ heroId: h['id'], unlocked: true, ...(typeof h['awakeningLook'] === 'boolean' ? { appearanceAwake: h['awakeningLook'] } : {}) })
  // 12-15 혼 시대: 「그 장수로 세 판을 다 깸」·도깨비 도장은 더는 각성 증거가 아니다 — 시대가 열릴 때 각성 기록에 박아 두었다 (startSoulEra)
  if (soulsStarted(kv)) return out
  const meta = parse(get(kv, 'hanbal.raid.meta'))
  if (obj(meta) && obj(meta['heroes'])) for (const [id, stages] of Object.entries(meta['heroes']))
    if (clearedAll(stages)) out.push({ heroId: id, unlocked: true })
  const dex = parse(get(kv, 'hanbal.realm.dex'))
  if (obj(dex)) for (const [id, e] of Object.entries(dex))
    if (obj(e) && typeof e['f'] === 'number' && (e['f'] & DEX_DEMON) !== 0) out.push({ heroId: id, unlocked: true })
  return out
}

/** Read-only effective profile, including legacy proofs. Never overwrites malformed/future data. */
export function readAwakeningProfile(kv: KV): AwakeningProfile {
  const raw = parse(get(kv, AWAKENING_KEY))
  return mergeAwakeningProfile(valid(raw) ? raw : empty(), storedAwakeningProofs(kv))
}
export function readHeroAwakening(kv: KV, id: string): { permanentAwake: boolean; appearanceAwake: boolean } {
  const entry = awakeningPersonAllowed(id) ? readAwakeningProfile(kv).people[personOf(id)] : undefined
  return { permanentAwake: entry?.unlocked === true, appearanceAwake: entry?.appearanceAwake !== false }
}

function write(kv: KV, before: string | null, profile: AwakeningProfile): AwakeningWrite {
  const json = JSON.stringify(profile)
  if (json === before) return { ok: true, changed: false }
  try {
    kv.setItem(AWAKENING_KEY, json)
    if (kv.getItem(AWAKENING_KEY) !== json) throw new Error('readback')
    return { ok: true, changed: true }
  } catch {
    try { if (before === null) kv.removeItem(AWAKENING_KEY); else kv.setItem(AWAKENING_KEY, before) } catch { /* best effort, keep prior entitlement */ }
    return { ok: false, changed: false, why: t('awk.noSave') }
  }
}
function writable(kv: KV): { before: string | null; profile: AwakeningProfile } | null {
  let before: string | null
  try { before = kv.getItem(AWAKENING_KEY) } catch { return null }
  const raw = parse(before)
  return before === null ? { before, profile: empty() } : valid(raw) ? { before, profile: raw } : null
}
export function mergeAwakeningProofs(kv: KV, proofs: readonly AwakeningProof[]): AwakeningWrite {
  const old = writable(kv)
  if (old === null) return { ok: false, changed: false, why: t('awk.badFile') }
  return write(kv, old.before, mergeAwakeningProfile(old.profile, [...proofs, ...storedAwakeningProofs(kv)]))
}
const FROZEN_KEY = 'hanbal.realm.awakening.palisade-frozen'
/**
 * 12-08 각성 문을 「목책 한 판」에서 「그 장수로 숲·여울·목책 모두」로 바꿨다 (raid/link.ts AWAKEN_STAGES).
 * 옛 규칙으로 이미 각성한 장수(열전 기록에 목책이 있는 장수)는 각성이 풀리지 않게 각성 기록에 한 번 박아 둔다.
 * 각성 기록을 읽을 수 없는 꼴이면 아무것도 쓰지 않고 다음에 다시 해 본다.
 */
export function freezePalisadeAwakening(kv: KV): void {
  try { if (kv.getItem(FROZEN_KEY) !== null) return } catch { return }
  const meta = parse(get(kv, 'hanbal.raid.meta')), proofs: AwakeningProof[] = []
  if (obj(meta) && obj(meta['heroes'])) for (const [id, stages] of Object.entries(meta['heroes']))
    if (Array.isArray(stages) && stages.includes('palisade')) proofs.push({ heroId: id, unlocked: true })
  if (proofs.length > 0 && !mergeAwakeningProofs(kv, proofs).ok) return
  try { kv.setItem(FROZEN_KEY, '1') } catch { /* 다음에 다시 */ }
}
/**
 * 혼 시대를 연다 (한 번 · 12-15 형 「3개 잡고 1명 각성」) — 옛 증거로 이미 각성한 장수를 각성 기록에 먼저 박고(풀리지 않게),
 * 옛 규칙에서 반쯤 온 장수는 깬 판만큼 혼을 끼운 채로 옮긴다. 각성 기록을 쓸 수 없으면 아무것도 바꾸지 않고 다음에 다시 해 본다.
 */
export function startSoulEra(kv: KV): boolean {
  if (soulsStarted(kv)) return true
  if (!mergeAwakeningProofs(kv, []).ok) return false
  startSouls(kv, id => readHeroAwakening(kv, id).permanentAwake)
  return soulsStarted(kv)
}
/** 혼 셋으로 각성 — 각성 기록을 먼저 쓰고, 쓰였을 때만 끼운 셋이 사라진다 */
export function awakenWithSouls(kv: KV, id: string): AwakeningWrite {
  if (!awakeningPersonAllowed(id)) return { ok: false, changed: false, why: t('awk.notAllowed') }
  const souls = loadSouls(kv)
  if (!consumeSouls(souls, id)) return { ok: false, changed: false, why: t('awk.needSouls') }
  const done = mergeAwakeningProofs(kv, [{ heroId: id, unlocked: true }])
  if (!done.ok) return done
  if (!saveSouls(kv, souls)) return { ok: false, changed: true, why: t('awk.noSouls') }
  return { ok: true, changed: true }
}
export function setHeroAwakeningAppearance(kv: KV, id: string, on: boolean): AwakeningWrite {
  const old = writable(kv)
  if (old === null) return { ok: false, changed: false, why: t('awk.badFile') }
  const profile = mergeAwakeningProfile(old.profile, storedAwakeningProofs(kv)), key = personOf(id), entry = profile.people[key]
  if (!awakeningPersonAllowed(id) || entry?.unlocked !== true) return { ok: false, changed: false, why: t('awk.onlyAwake') }
  return write(kv, old.before, { ...profile, people: { ...profile.people, [key]: { ...entry, appearanceAwake: on } } })
}
/** A borrowed tutorial awakening belongs to this save only. A real unlock still uses the account preference. */
export function checkpointBorrowedLook(kv: KV, realm: Realm, id: string, checkpoint: (next: Realm) => string | null) {
  const h = realm.heroes[id]
  if (id !== 'tut-malgalgi' || !h?.ascended || h.faction !== realm.player || h.trialCleared || readHeroAwakening(kv, id).permanentAwake) return null
  const next = structuredClone(realm)
  next.heroes[id]!.awakeningLook = h.awakeningLook === false
  const why = checkpoint(next)
  return { next: why === null ? next : realm, why }
}

/** Actual checkpoint boundary shared with tests. Failed saves never adopt the candidate. */
export function checkpointCampaignAwakening(realm: Realm, profile: AwakeningProfile, checkpoint: (next: Realm) => string | null): { next: Realm; changed: boolean; lines: ReportLine[]; why: string | null } {
  const candidate = applyCampaignAwakening(realm, profile)
  if (!candidate.changed) return { ...candidate, why: null }
  const why = checkpoint(candidate.next)
  return why ? { next: realm, changed: false, lines: [], why } : { ...candidate, why: null }
}
export { campaignAwakeningProofs }
