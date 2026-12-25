import { isMonsoon, seasonOf, type Clocked } from '../realm/calendar.ts'
/**
 * 시험·벤치용 시작 판 (본편 Side 에서 LiveSetup 을 짓는 liveSetupOf 는 L 카드가 만든다).
 * 한 편 사람 수 men 을 앞줄 절반 · 활 4분의 1 · 기병 4분의 1 로 나눈 같은 두 편. 맵은 기본 대로(meet).
 */
import { meetMap, mixMap, mvpHighMap, mvpMap, fortMap, riverMap, mapFor } from './map.ts'
import { roll } from '../core/rng.ts'
import { P } from '../tune/params.ts'
import type { DuoId, FieldMap, FieldSeason, LiveReinf, LiveSetup, LiveSide } from './types.ts'
import { formationOf, type FormPick } from './formation.ts'

export function plainSetup(seed: number, men: number, withHero = true, map: FieldMap = meetMap()): LiveSetup {
  const front = Math.trunc(men / 2), bows = Math.trunc(men / 4), horse = men - front - bows
  const side = (): LiveSide => ({ men: { front, bows, horse }, F: 0, morale: 700, hero: withHero ? { id: 'hero', mu: 50 } : null, player: false, seen: true })
  return { v: 1, key: `${map.rule}:${seed}:${men}`, seed, map, sides: [{ ...side(), player: true }, side()], night: map.raid !== undefined }
}

/**
 * 고르고 오른쪽 누름 시험판 (field.html?mvp) — 넓고 긴 대로(mvpMap) · 병종은 세모 상성 셋만(앞줄 창 · 활 활 · 기병 기병: 창 ▶ 기병 ▶ 활 ▶ 창 · KIND_BEATS) ·
 * 진은 두 편 다 하나로 못 박는다(진 고르기 없음) · 사람 편은 장수를 안 따라 제자리 (LiveSetup.mvp).
 */
export function mvpSetup(seed: number, men: number, season?: FieldSeason): LiveSetup {
  const su = plainSetup(seed, men, true, mixMap(seed, season)) // ③e: 시험판의 땅은 들판(섞임) · 옛 대로는 실험실의 「평지」
  // 적 사람 수는 씨앗으로 mvpFoeMenPermille ± mvpFoeMenSpreadPermille (진이 자리를 다시 잡아 시작 흩음이 지워지므로 판마다 다른 것은 이것)
  const pm = P.field.mvpFoeMenPermille + Math.round((roll(seed, 0, 'mvp:foe') * 2 - 1) * P.field.mvpFoeMenSpreadPermille)
  const n = Math.round(men * pm / 1000), front = Math.trunc(n / 2), bows = Math.trunc(n / 4), horse = n - front - bows
  const kinds = (sd: LiveSide): LiveSide => ({ ...sd, form: 0, kinds: { spear: sd.men.front, bow: sd.men.bows, horse: sd.men.horse } })
  return { ...su, sides: [kinds(su.sides[0]), kinds({ ...su.sides[1], men: { front, bows, horse } })], mvp: true, ...(season !== undefined ? { season } : {}) }
}

/** Hold a quarter of the allied force in reserve for the ridge relief battle. */
export function prepareCavalryRescue(setup: LiveSetup): void {
  const ours = setup.sides[0]
  const total = ours.men.front + ours.men.bows + ours.men.horse
  const reserve = Math.min(300, Math.floor(total / 4))
  if (reserve === 0) return
  const main = total - reserve, front = Math.floor(main / 2), bows = Math.floor(main / 4)
  const horse = main - front - bows
  ours.men = { front, bows, horse }
  ours.kinds = { spear: front, bow: bows, horse }
  const map = setup.map, crest = map.hills?.[0]?.lobes[0]
  const edge = crest && crest.v > map.w / 2 ? 2 : 1
  if (crest && !map.defense) {
    const camp = map.camps[0], enemy = map.camps[1]
    const u = Math.min(crest.u - 15, enemy.u - 30)
    if (u > camp.u && map.cells[u * map.w + camp.v] === 0) map.camps = [{ ...camp, u }, enemy]
  }
  setup.reinf = [{ kind: 'horse', men: reserve, sec: 0, callSec: 0, edge, rescue: true }, null]
}

/** 실험실(lab.html)의 땅 — 평지(시험판 대로) · 높은 터 · 개울 · 목책 · 밤 기습 먹힘 · 기습 들킴 (map.ts 에 있는 것 그대로) */
export type PracticeGround = { defender: 0 | 1; river: boolean; palisade: boolean; moat: boolean; earthwall: boolean; highland: boolean; palace: boolean; /** 바닷길·갯벌로 들어오는 상륙 (본편의 바다 길 → 고을) */ landing?: 'sea' | 'mudflat'; /** 바다 위 싸움 (배끼리) */ fleet?: boolean }
export const PRACTICE_GROUND: PracticeGround = { defender: 1, river: false, palisade: false, moat: false, earthwall: false, highland: false, palace: false }
export type LabMap = 'site' | 'mix' | 'meet' | 'high' | 'cross' | 'river' | 'riverDef' | 'stake' | 'stakeDef' | 'moat' | 'moatDef' | 'fort' | 'fortDef' | 'riverFort' | 'riverFortDef' | 'ambushOk' | 'ambushBad'
export const LAB_MAPS: readonly LabMap[] = ['mix', 'meet', 'high', 'cross', 'river', 'riverDef', 'stake', 'stakeDef', 'moat', 'moatDef', 'fort', 'fortDef', 'riverFort', 'riverFortDef', 'ambushOk', 'ambushBad', 'site']
/** 실험실의 한 편 — 자리 1 가운데(앞줄 병종) · 2 뒷줄(활 병종) · 3·4 날개(기병 · 사람 수는 둘이 반씩) · 5 대장(장수) */
export interface LabSide { front: { kind: 'spear' | 'pike' | 'shield' | 'axe' | 'militia'; men: number }; bows: { kind: 'bow' | 'crossbow' | 'slinger' | 'firebow'; men: number }; horse: number; /** 날개의 병종 (없으면 기병) */ horseKind?: 'horse' | 'scout'; /** 앞줄 가운데 방패병 수 (front.men 안에서 · 군대 편성 판이 쓴다 · 없으면 앞줄이 한 병종) */ shield?: number }
/** 실험실 판 짜임 (기록에 그대로 남는다) — foe: 적 사람 수 배(천분율 · 짠 적 군에 곱한다) · spread: 그 배가 씨앗으로 흔들리는 폭(천분율) */
export interface LabConfig { v: 1; map: LabMap; ground?: PracticeGround; rescue?: boolean; sides: [LabSide, LabSide]; tricks: boolean; foe: number; spread: number; seed: number; reinf: [LiveReinf | null, LiveReinf | null]; /** 높은 터: 적이 높은 곳을 지킴(참) / 거리가 닿으면 내려와 침(거짓) */ hillHold: boolean; /** 철 (없으면 기준 = 가을 · 들판은 개울 둘레와 소품이 바뀐다) */ season?: FieldSeason; /** 장수 짝 (편마다 · 없으면 짝 없음 = 옛 판 그대로) */ duo?: [DuoId | null, DuoId | null]; /** 군대 편성 (편마다 자리 넷의 장수 id · 없거나 다 비면 옛 판 그대로 · formation.ts) */ formation?: [FormPick | null, FormPick | null]; /** 투석기 수 (편마다 · 성을 치는 편만 쓴다) */ engines?: [number, number] }
/** 묶음 단추 — 고른 군 · 보병 많은 군 · 기병 많은 군 · 수가 적은 군(800) · 장정 군(앞줄이 장정) */
export const LAB_PRESETS: Readonly<Record<'even' | 'foot' | 'horse' | 'small' | 'militia', LabSide>> = {
  militia: { front: { kind: 'militia', men: 600 }, bows: { kind: 'bow', men: 300 }, horse: 300 },
  even: { front: { kind: 'spear', men: 600 }, bows: { kind: 'bow', men: 300 }, horse: 300 },
  foot: { front: { kind: 'spear', men: 800 }, bows: { kind: 'bow', men: 200 }, horse: 200 },
  horse: { front: { kind: 'spear', men: 400 }, bows: { kind: 'bow', men: 300 }, horse: 500 },
  small: { front: { kind: 'spear', men: 400 }, bows: { kind: 'bow', men: 200 }, horse: 200 },
}
/** 실험실의 처음 짜임 = 시험판(?mvp)과 같은 판 (적은 고른 군의 mvpFoeMenPermille ± mvpFoeMenSpreadPermille · 같은 씨앗이면 같은 판) */
export const LAB_DEFAULT: LabConfig = { v: 1, map: 'mix', sides: [LAB_PRESETS.even, LAB_PRESETS.even], tricks: false, foe: P.field.mvpFoeMenPermille, spread: P.field.mvpFoeMenSpreadPermille, seed: 7, reinf: [null, null], hillHold: true }
/** 원군을 켤 때의 처음 값 — 우리는 대장이 부르면(R) 15초 뒤 · 적은 60초에 · 둘 다 기병 300 · 우리 위 · 적 뒤 */
export const LAB_REINF: readonly [LiveReinf, LiveReinf] = [{ kind: 'horse', men: 300, sec: -1, callSec: 15, edge: 1 }, { kind: 'horse', men: 300, sec: 60, callSec: 15, edge: 0 }]
/** 판 묶음 — 시험판과 같게(적 86%) · 맞대결(1200 : 1200 · 흔들림 없음) */
export const LAB_SCENES: Readonly<Record<'mvp' | 'duel', Pick<LabConfig, 'sides' | 'foe' | 'spread'>>> = {
  mvp: { sides: [LAB_PRESETS.even, LAB_PRESETS.even], foe: P.field.mvpFoeMenPermille, spread: P.field.mvpFoeMenSpreadPermille },
  duel: { sides: [LAB_PRESETS.even, LAB_PRESETS.even], foe: 1000, spread: 0 },
}

export function labMap(m: LabMap, seed = 0, season?: FieldSeason, ground = PRACTICE_GROUND): FieldMap {
  switch (m) {
    case 'site':
      // Same land-route resolver used when entering a settlement from the campaign.
      if (ground.fleet) return mapFor({ edgeKind: 'sea', nodeKind: 'field', tags: ground, approach: 'march', ambush: 'none', water: true, field: true }, ground.defender)!
      if (ground.landing) return mapFor({ edgeKind: ground.landing === 'sea' ? 'ford' : 'reeds', nodeKind: 'village', tags: ground,
        landing: ground.landing, approach: 'march', ambush: 'none', water: false, field: false }, ground.defender)!
      return mapFor({ edgeKind: ground.river ? 'ford' : 'field', nodeKind: 'field', tags: ground,
        approach: 'march', ambush: 'none', water: false, field: true }, ground.defender)!
    case 'high': return mvpHighMap()
    case 'cross': return riverMap(1)
    case 'river': return riverMap(1)
    case 'riverDef': return riverMap(0)
    case 'stake': return fortMap(1)
    case 'stakeDef': return fortMap(0)
    case 'moat': return fortMap(1,false,true)
    case 'moatDef': return fortMap(0,false,true)
    case 'fort': return fortMap(1,true,true)
    case 'fortDef': return fortMap(0,true,true)
    case 'riverFort': return fortMap(1,true,true,true)
    case 'riverFortDef': return fortMap(0,true,true,true)
    case 'ambushOk': case 'ambushBad': {
      const battlefield = mapFor({ edgeKind:'road', nodeKind:'town', tags:{palisade:true}, approach:'night', ambush:m === 'ambushOk' ? 'success' : 'fail', water:false, field:false })!
      if (battlefield.raid?.success) battlefield.camps[1].asleep = P.field.mvpAsleepSec
      return battlefield
    }
    case 'meet': return mvpMap()
    default: return mixMap(seed, season)
  }
}

/** 군대 편성 판을 쓰는 실험실 판 짜임 — 우리 편성을 싣고 · 장수 짝은 뺀다 · 자리 넷이 다 쓰이게 창 앞줄의 반을 방패병으로 (두 편 다 · 이미 정해져 있으면 그대로) */
export function withFormation(cfg: LabConfig, pick: FormPick): LabConfig {
  const mixed = (l: LabSide): LabSide => l.front.kind === 'spear' && l.shield === undefined ? { ...l, shield: Math.trunc(l.front.men / 2) } : l
  const { duo: _duo, ...rest } = cfg
  return { ...rest, sides: [mixed(cfg.sides[0]), mixed(cfg.sides[1])], formation: [pick, null] }
}

/** 실험실 판 — 짠 대로 두 편을 세우고 시험판 규칙(고르고 오른쪽 누름 · 명령 없으면 제자리)으로 · 적 사람 수는 씨앗으로 ± spread 천분율 */
export function labSetup(cfg: LabConfig, seed: number = cfg.seed): LiveSetup {
  const su = plainSetup(seed, 1200, true, labMap(cfg.map, seed, cfg.season, cfg.ground))
  // 시험판과 같은 굴림 열쇠·같은 나눔(사람 수를 배로 곱한 뒤 앞줄·활은 내림 · 나머지는 기병) — 처음 짜임이면 시험판과 똑같은 판이 선다
  const k = (cfg.foe ?? 1000) + Math.round((roll(seed, 0, 'mvp:foe') * 2 - 1) * cfg.spread)
  const side = (base: LiveSide, l: LabSide, mul: number): LiveSide => {
    const all = l.front.men + l.bows.men + l.horse, n = Math.max(0, Math.round(all * mul / 1000))
    const front = all > 0 ? Math.trunc(n * l.front.men / all) : 0, bows = all > 0 ? Math.trunc(n * l.bows.men / all) : 0, horse = Math.max(0, n - front - bows)
    // 앞줄에 방패병을 섞는다 (shield · 사람 수 배에 맞춰 줄인다)
    const sh = l.shield !== undefined && l.front.kind !== 'shield' && l.front.men > 0 ? Math.min(front, Math.trunc(front * l.shield / l.front.men)) : 0
    return { ...base, form: 0, men: { front, bows, horse }, kinds: sh > 0 ? { shield: sh, [l.front.kind]: front - sh, [l.bows.kind]: bows, [l.horseKind ?? 'horse']: horse } : { [l.front.kind]: front, [l.bows.kind]: bows, [l.horseKind ?? 'horse']: horse } }
  }
  const formed = (s: LiveSide, i: 0 | 1): LiveSide => { const f = cfg.formation?.[i] ? formationOf(cfg.formation[i]!).formation : null; return f === null ? s : { ...s, formation: f } }
  const setup: LiveSetup = { ...su, key: `lab:${cfg.map}:${seed}`, sides: [formed(side(su.sides[0], cfg.sides[0], 1000), 0), formed(side(su.sides[1], cfg.sides[1], k), 1)], mvp: true, mvpTricks: cfg.tricks, reinf: cfg.reinf ?? [null, null], ...(cfg.duo ? { duo: cfg.duo } : {}), ...(cfg.engines?.some(n => n > 0) ? { engines: cfg.engines } : {}), ...(cfg.map === 'high' && cfg.hillHold !== false ? { mvpHillHold: true } : {}), ...(cfg.season !== undefined ? { season: cfg.season } : {}) }
  if (cfg.rescue) {
    prepareCavalryRescue(setup)
    const { men } = setup.sides[0]
    setup.sides[0].kinds = { [cfg.sides[0].front.kind]: men.front, [cfg.sides[0].bows.kind]: men.bows, [cfg.sides[0].horseKind ?? 'horse']: men.horse }
    setup.reinf = [setup.reinf?.[0] ?? null, cfg.reinf?.[1] ?? null]
  }
  return setup
}

/**
 * 본편에서 전장으로 넘길 철 (calendar.ts seasonOf · isMonsoon 그대로 받는다) — 여름은 장마(7·8월)일 때만 「여름 장마」 판 · 장마 아닌 여름은 기준(가을) 판.
 * 본편 연결 때 labSetup/mvpSetup 의 season 에 넣는다
 */
export function fieldSeason(season: FieldSeason, monsoon: boolean): FieldSeason {
  return season === 'summer' && !monsoon ? 'autumn' : season
}

/** World battles keep their calendar scenery during a clear June. A selected practice
 * season uses the same default weather as the lab's explicit season selection. */
export function siteSeasons(clock?: Clocked, override?: FieldSeason): Pick<LiveSetup,'season'|'visualSeason'> {
  if (override) return {season:override}
  if (!clock || !Number.isSafeInteger(clock.season)) return {}
  const visible=seasonOf(clock), weather=fieldSeason(visible,isMonsoon(clock))
  return visible===weather ? {season:weather} : {season:weather,visualSeason:visible}
}
