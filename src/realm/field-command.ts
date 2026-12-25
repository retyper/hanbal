import { mapFor, type MapMeta } from '../field/map.ts'
import { parse } from '../field/rec.ts'
import { trapsLeft } from '../field/traps.ts'
import { heroGap2, runField, sideMorale } from '../field/sim.ts'
import { P } from '../tune/params.ts'
import { roll } from '../core/rng.ts'
import { dist2 } from '../field/num.ts'
import { GRPS, KIND_GRP, type FieldState, type OfficerTroops, type UnitKind, type LiveReinf, type LiveSetup, type LiveSide } from '../field/types.ts'
import { groupMen, heroesOf, riverGuideMen, type Side, type FightResult } from './tactics.ts'
import { enginesOf, equipMul, fate, type Equip, type Outcome, type UnitKind as Kind } from './battle.ts'
import { ironClad } from './data/iron-art.ts'
import { fieldGrade } from './field-grade.ts'
import { siteSeasons } from '../field/scenario.ts'
import { farKitOf, type FarKit } from './ranged.ts'
import type { Realm, Tactic } from './types.ts'
import type { DuelSide } from '../duel/view.ts'

export interface FieldMission {
  key: string
  seed: number
  defender: 0 | 1
  ground: MapMeta
  sides: [LiveSide,LiveSide]
  waves: (LiveReinf & {side:0|1})[]
  tutorialCaptive?: string
  weather: Pick<LiveSetup,'season'|'visualSeason'>
  /** 편마다 끌고 온 투석기 수 (battle.enginesOf · 성을 치는 편만 전장에 놓인다 · field/engines.ts) — 없으면 옛 판과 같다 */
  engines?: [number, number]
}
export interface CampaignFrame extends HTMLIFrameElement {
  /** heroStrips: 장수 id → 전투 띠 이름(본편 generalSprite · 각성 모습 포함 · 그림에만) — art.ts 를 여기서 부르면 순환 참조라 본편 화면이 채운다 */
  campaignBattle?: {mission:FieldMission; nations:[string,string]; heroStrips?:Readonly<Record<string,string>>; heroNames?:Readonly<Record<string,string>>; duelSides?:Readonly<Record<string,DuelSide>>; duelTier?:number; duelBg?:string; practice?:true; finish:(orders:string, capture?:boolean)=>void}
}
type FrameBattle = NonNullable<CampaignFrame['campaignBattle']>

/** 연습 싸움의 전장에서는 적장 사로잡기 표지와 끝 상자 줄을 감춘다. */
export function fieldCapturable(c: FrameBattle | undefined): c is FrameBattle {
  return c !== undefined && c.practice !== true && !!c.mission.sides[1]?.hero
}

export function fieldEndButton(c: FrameBattle | undefined): 'field.again' | 'field.campaign.return' | 'field.campaign.title' {
  return c === undefined ? 'field.again' : c.practice === true ? 'field.campaign.title' : 'field.campaign.return'
}

/**
 * 본편의 무장을 전장으로 — 병종마다 장비 배수(천분율)와 철갑을 입은 병종 (12-25 까지 전장은 무장을 안 봤다: 철제 강화가 맡긴 싸움에만 들었다).
 * 수군은 창병으로 서므로 창병과 합친다. 장정(levy)은 돌·나무 무장으로 창병에 섞여 들어오니 창병 몫에서 뺀다 — 장정의 약함은 militiaPowerPermille 이 맡는다.
 */
export function armsOf(s: Pick<Side, 'mix' | 'kit'>, levy: number): Pick<LiveSide, 'arms' | 'iron'> {
  if (s.kit === undefined) return {}
  const men: Partial<Record<Kind, Partial<Record<Equip, number>>>> = {}
  for (const [k, tiers] of Object.entries(s.kit) as Array<[Kind, Partial<Record<Equip, number>>]>) {
    if (k === 'catapult') continue
    const into = (men[k === 'boat' ? 'spear' : k] ??= {})
    for (const [e, n] of Object.entries(tiers) as Array<[Equip, number]>) into[e] = (into[e] ?? 0) + n
  }
  if (men.spear?.stone !== undefined) men.spear.stone = Math.max(0, men.spear.stone - levy)
  const arms: Partial<Record<Kind, number>> = {}
  const iron: Kind[] = []
  for (const [k, tiers] of Object.entries(men) as Array<[Kind, Partial<Record<Equip, number>>]>) {
    const n = Object.values(tiers).reduce((t, v) => t + (v ?? 0), 0)
    if (n <= 0) continue
    arms[k] = Math.round((Object.entries(tiers) as Array<[Equip, number]>).reduce((t, [e, v]) => t + v * equipMul(e), 0) * 1000 / n)
    if (ironClad({ mix: { [k]: n }, equip: 'stone', kit: { [k]: tiers } }, k)) iron.push(k)
  }
  return { arms, ...(iron.length > 0 ? { iron } : {}) }
}

/** 활 · 돌팔매 · 방울 장수는 전장에서 멀리 쏜다 */
function farOf(r: Realm, id: string): { far?: FarKit } {
  const h = r.heroes[id], far = h && farKitOf(h)
  return far ? { far } : {}
}

export function campaignMission(r: Realm,key:string,a:Side,d:Side,ground:MapMeta,militia:number): FieldMission | undefined {
  if ((!a.player && !d.player) || (ground.water && !(ground.field && ground.nodeKind === 'field'))) return
  const defender = a.player ? 1 : 0
  function officerTroops(h: NonNullable<Side['hero']>, kind?: UnitKind): OfficerTroops[] {
    const command = h.terrainCommand
    if (!command || ground.water) return []
    const groups = command.role === 'river' ? ['front', 'bows'] as const : ['front'] as const
    const eligible = riverGuideMen(command.mix)
    return groups.flatMap(group => {
      const men = kind === undefined
        ? eligible[group]
        : kind !== 'militia' && KIND_GRP[kind] === group ? command.mix[kind] ?? 0 : 0
      return men > 0 ? [{hero:h.id, role:command.role, group, men}] : []
    })
  }
  const army = (s:Side,levy:number): LiveSide => {
    const h = s.hero, art = h?.art
    // 투석기를 다루는 사람은 줄에 서지 않는다 (투석기 곁에 있다 · engines)
    const {boat = 0, catapult: _crew = 0, ...land} = s.mix
    const kinds = {...land, militia:Math.min(levy,land.spear ?? 0)}
    if (boat) kinds.spear = (kinds.spear ?? 0) + boat
    if (kinds.militia) kinds.spear = (kinds.spear ?? 0)-kinds.militia
    return {men:groupMen({...land, boat}),kinds,...armsOf(s,kinds.militia),F:s.F,morale:Math.round(1000*Math.max(0,Math.min(1,s.morale+(s.moraleBonus ?? 0)))),
      hero:h ? {id:h.id,mu:h.mu*10,tong:(r.heroes[h.id]?.tong ?? h.mu)*10,art:art === 'stand' || art === 'shout' || art === 'snipe' || art === 'vanguard' ? art : 'none', ...farOf(r, h.id)} : null,
      ...(s.aides?.length ? {aides:s.aides.map(h => h.id)} : {}),
      ...(heroesOf(s).some(h => h.terrainCommand) ? {officers:heroesOf(s).flatMap(h => officerTroops(h))} : {}),
      seen:s.seen,player:s.player,form:0}
  }
  // Keep a late army together. Infantry, archers and horsemen of the same wave
  // arrive on the same tick with their original composition.
  const waves: FieldMission['waves'] = []
  const teams = a.player ? [a,d] : [d,a]
  for (const side of [0,1] as const) {
    const relief = teams[side]!.relief
    if (!relief) continue
    const kinds = Object.entries(relief.mix).filter(([,n])=>n>0)
    for (const [k,n] of kinds) {
      if (k === 'catapult') continue // 뒤늦게 오는 투석기는 싸움에 못 낀다
      const officers = k === 'boat' ? [] : (relief.heroes ?? []).flatMap(h => officerTroops(h, k as UnitKind))
      waves.push({side,kind:k === 'boat' ? 'spear' : k as UnitKind,men:n,sec:relief.at*P.field.timeSec,callSec:0,edge:1,
        ...(officers.length ? {officers} : {}),
        ...(!ground.water && side === 0 && kinds.length === 1 && KIND_GRP[k as UnitKind] === 'horse' ? {rescue:true} : {})})
    }
  }
  const engines: [number, number] = a.player ? [enginesOf(a.mix), enginesOf(d.mix)] : [enginesOf(d.mix), enginesOf(a.mix)]
  return {key,seed:r.seed,defender,ground,waves,...(engines[0] + engines[1] > 0 ? {engines} : {}),...(r.region === 'tutorial' && (a.player ? d : a).hero?.id === 'tut-haebi' ? {tutorialCaptive:'tut-haebi'} : {}),sides:a.player ? [army(a,0),army(d,militia)] : [army(d,militia),army(a,0)],weather:siteSeasons(r)}
}
export function missionSetup(m:FieldMission, allowCapture = true): LiveSetup | null {
  const map = mapFor(m.ground,m.defender)
  const sides = m.sides.map((s,side)=>{
    const men = {...s.men}, kinds = {...s.kinds}
    for (const wave of m.waves) if (wave.side === side) {
      men[KIND_GRP[wave.kind]] -= wave.men
      kinds[wave.kind] = (kinds[wave.kind] ?? 0)-wave.men
    }
    return {...s,men,kinds}
  }) as [LiveSide,LiveSide]
  return map ? {v:1,key:m.key,seed:m.seed,map,sides,waves:m.waves,night:m.ground.ambush !== 'none',mvp:true,...(m.engines ? {engines:m.engines} : {}),...(allowCapture && m.sides[1].hero ? { captureHero: { guaranteed: m.tutorialCaptive !== undefined } } : {}),...m.weather} : null
}

/**
 * 실시간 전장에서 적장을 사로잡을 가망 — 옛 카드 전투의 사로잡기(「그냥 싸우다 운 좋게 잡히는 게 아니라」 · season.battleFates)를
 * 전장이 끝난 자리로 잇는다 (docs/realm/BATTLE-LIVE.md 「사로잡기」 · battle-study 49 §1 · 54). 전장 sim 은 읽기만 한다.
 *  - 우리(편 0)가 이겼고 적이 무너졌다(사기 · 사람 · 진영 점령) — 물러남 · 때 끝 · 지켜 냄은 0
 *  - 판이 끝날 때 우리 칼(앞줄·기병 대 · 우리 장수)이 적장 몸에 fieldCapReachCells 칸 안으로 붙어 있다 — 아무도 없으면 적장은 빠져나갔다(0)
 *  - 가망 = battle.fate(등급, 덧값).capture — 대패 captureRout · 패 captureLose + 적장이 쓰러진 채 fieldCapDownBonus
 *    + 붙은 것이 기병 fieldCapHorseBonus + 두 장수 무예 차 × tacCapPerMu → [0, captureMax]
 * 사로잡히는 것은 늘 적장(편 1)이다 — 우리 장수가 전장에서 잡히는 길은 없다 (player-heroes-never-die).
 */
export function fieldCaptureOdds(s: FieldState, grade: Outcome): { p: number; by: 'horse' | 'front' | 'hero' | null; down: boolean } {
  const R = P.realm, U = P.field.unit
  const foe = s.heroes.find((h) => h.side === 1)
  const none = { p: 0, by: null, down: false }
  if (foe === undefined || (grade !== 'win' && grade !== 'rout') || (s.end !== 'morale' && s.end !== 'men' && s.end !== 'capture')) return none
  const reach = R.fieldCapReachCells * U
  const near = (grp: string): boolean => s.squads.some((q) => q.side === 0 && q.grp === grp && q.men > 0 && q.flee === 0 && heroGap2(foe, q) <= reach * reach)
  const me = s.heroes.find((h) => h.side === 0)
  const box = 2 * Math.round(U * P.field.heroBoxPermille / 1000)
  const heroNear = me !== undefined && me.stun === 0 && dist2(me.u, me.v, foe.u, foe.v) <= (reach + box) * (reach + box)
  const by = near('horse') ? 'horse' : near('front') ? 'front' : heroNear ? 'hero' : null
  const down = foe.stun > 0
  if (by === null) return { ...none, down }
  const bonus = (down ? R.fieldCapDownBonus : 0) + (by === 'horse' ? R.fieldCapHorseBonus : 0) + R.tacCapPerMu * ((me?.mu ?? 0) - foe.mu) / 10
  return { p: fate(grade, bonus).capture, by, down }
}

// Campaign orders store the actual command log. Rehearsals and the committed turn
// resolve it with the same armies, battlefield and role as the playable frame.
// season — 사로잡기 굴림의 계절 (같은 판·같은 명령 기록·같은 계절이면 같은 결과)
export function resolveField(m:FieldMission | undefined,tactic:Tactic | undefined,season = 0): FightResult | null {
  if (!m || typeof tactic?.fieldOrders !== 'string') return null
  const setup = missionSetup(m), inputs = parse(tactic.fieldOrders)
  if (!setup || !inputs) throw new Error('Invalid campaign field orders')
  const s = runField(setup,inputs)
  if (!s.end || s.end === 'invalid') throw new Error('Invalid campaign field setup')
  const a = m.defender === 1 ? 0 : 1, d = m.defender
  const morale = [sideMorale(s,0),sideMorale(s,1)]
  const grade = fieldGrade(s.winner,s.end,s.squads,morale)
  const reverse = {win:'lose',rout:'routed',lose:'win',routed:'rout',draw:'draw'} as const
  const keep = (side:0|1) => {
    const initial = m.sides[side].men, left = {front:0,bows:0,horse:0}
    const away = {front:0,bows:0,horse:0}
    const absent = s.reinf?.filter(r=>r.side === side && !r.done) ?? []
    for (const r of absent) {
      const group = KIND_GRP[r.kind]
      left[group] += r.men
      away[group] += r.men / initial[group]
    }
    for (const q of s.squads) if (q.side === side) left[q.grp] += q.men
    const total = GRPS.reduce((n,g)=>n+initial[g],0)
    const fraction = GRPS.reduce((n,g)=>n+left[g],0)/Math.max(1,total)
    for (const g of GRPS) left[g] = initial[g] ? left[g]/initial[g] : 1
    return {groups:left,fraction,away:absent.length ? away : undefined,delta:(morale[side]!/1000-1)*setup.sides[side].morale/1000}
  }
  const atk = keep(a), def = keep(d)
  const broke = (s.end === 'morale' || s.end === 'men') && s.winner >= 0 ? (s.winner === a ? 'd' : 'a') : null
  // 배우는 판의 해비는 이기면 반드시 · 그 밖의 적장은 전장이 끝난 자리로 굴린다 (fieldCaptureOdds)
  const foeId = setup.sides[1].hero?.id ?? null
  const attempt = s.heroCapture?.result ?? null
  const captive = m.tutorialCaptive ? (s.winner === 0 ? m.tutorialCaptive : null)
    : attempt !== null ? (attempt === 'caught' && s.winner === 0 ? foeId : null)
    : tactic.fieldCapture !== false && foeId !== null && roll(m.seed, season, `${m.key}:fieldcap`) < fieldCaptureOdds(s, grade).p ? foeId : null
  const losingSide = a === 0 ? 'd' as const : 'a' as const
  // 전장에서 맞붙어 겨룬 끝 — 이긴 장수에게 단련 공이 간다 (drill.battleMerit · 12-25 까지는 늘 비어 있었다)
  const fought = s.duel?.result ?? 0
  const duelBy = fought === 0 ? undefined : setup.sides[fought > 0 ? 0 : 1].hero?.id
  const duel = fought === 0 ? null : {loser:(fought > 0) === (a === 0) ? 'd' as const : 'a' as const,kill:false,...(duelBy !== undefined ? {winner:duelBy} : {})}
  return {...(s.map.traps ? {traps:trapsLeft(s)} : {}),outcome:a === 0 ? grade : reverse[grade],na:atk.fraction,nd:def.fraction,ga:atk.groups,gd:def.groups,dma:atk.delta,dmd:def.delta,
    ...(atk.away ? {unarrivedA:atk.away} : {}),...(def.away ? {unarrivedD:def.away} : {}),
    captured:captive ? losingSide : null,broke,duel,rounds:[],led:true,taken:captive ? [{side:losingSide,hero:captive}] : [],fell:[],chiefA:setup.sides[a].hero?.id ?? null,chiefD:setup.sides[d].hero?.id ?? null,
    fedA:false,fedD:false,endWhy:s.end === 'retreat' || s.end === 'men' || s.end === 'morale' ? s.end : grade === 'draw' ? 'draw' : 'share',
    clock:{night:setup.night,slots:1},dusk:[],pressA:0,pressD:0}
}
