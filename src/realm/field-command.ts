import { mapFor, type MapMeta } from '../field/map.ts'
import { parse } from '../field/rec.ts'
import { runField, sideMorale } from '../field/sim.ts'
import { P } from '../tune/params.ts'
import { GRPS, KIND_GRP, type UnitKind, type LiveReinf, type LiveSetup, type LiveSide } from '../field/types.ts'
import { groupMen, type Side, type FightResult } from './tactics.ts'
import { fieldGrade } from './field-grade.ts'
import { siteSeasons } from '../field/scenario.ts'
import type { Realm, Tactic } from './types.ts'

export interface FieldMission {
  key: string
  seed: number
  defender: 0 | 1
  ground: MapMeta
  sides: [LiveSide,LiveSide]
  waves: (LiveReinf & {side:0|1})[]
  tutorialCaptive?: string
  weather: Pick<LiveSetup,'season'|'visualSeason'>
}
export interface CampaignFrame extends HTMLIFrameElement {
  campaignBattle?: {mission:FieldMission; nations:[string,string]; finish:(orders:string)=>void}
}
export function campaignMission(r: Realm,key:string,a:Side,d:Side,ground:MapMeta,militia:number): FieldMission | undefined {
  if ((!a.player && !d.player) || ground.water) return
  const defender = a.player ? 1 : 0
  const army = (s:Side,levy:number): LiveSide => {
    const h = s.hero, art = h?.art
    const {boat = 0, ...land} = s.mix
    const kinds = {...land, militia:Math.min(levy,land.spear ?? 0)}
    if (boat) kinds.spear = (kinds.spear ?? 0) + boat
    if (kinds.militia) kinds.spear = (kinds.spear ?? 0)-kinds.militia
    return {men:groupMen(s.mix),kinds,F:s.F,morale:Math.round(1000*Math.max(0,Math.min(1,s.morale+(s.moraleBonus ?? 0)))),
      hero:h ? {id:h.id,mu:h.mu*10,tong:(r.heroes[h.id]?.tong ?? h.mu)*10,art:art === 'stand' || art === 'shout' || art === 'snipe' || art === 'vanguard' ? art : 'none'} : null,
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
      waves.push({side,kind:k === 'boat' ? 'spear' : k as UnitKind,men:n,sec:relief.at*P.field.timeSec,callSec:0,edge:1,
        ...(side === 0 && kinds.length === 1 && k === 'horse' ? {rescue:true} : {})})
    }
  }
  return {key,seed:r.seed,defender,ground,waves,...(r.region === 'tutorial' && (a.player ? d : a).hero?.id === 'tut-haebi' ? {tutorialCaptive:'tut-haebi'} : {}),sides:a.player ? [army(a,0),army(d,militia)] : [army(d,militia),army(a,0)],weather:siteSeasons(r)}
}
export function missionSetup(m:FieldMission): LiveSetup | null {
  const map = mapFor(m.ground,m.defender)
  const sides = m.sides.map((s,side)=>{
    const men = {...s.men}, kinds = {...s.kinds}
    for (const wave of m.waves) if (wave.side === side) {
      men[KIND_GRP[wave.kind]] -= wave.men
      kinds[wave.kind] = (kinds[wave.kind] ?? 0)-wave.men
    }
    return {...s,men,kinds}
  }) as [LiveSide,LiveSide]
  return map ? {v:1,key:m.key,seed:m.seed,map,sides,waves:m.waves,night:m.ground.ambush !== 'none',mvp:true,...m.weather} : null
}

// Campaign orders store the actual command log. Rehearsals and the committed turn
// resolve it with the same armies, battlefield and role as the playable frame.
export function resolveField(m:FieldMission | undefined,tactic:Tactic | undefined): FightResult | null {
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
  const captive = m.tutorialCaptive && s.winner === 0 ? m.tutorialCaptive : null
  const losingSide = a === 0 ? 'd' as const : 'a' as const
  return {outcome:a === 0 ? grade : reverse[grade],na:atk.fraction,nd:def.fraction,ga:atk.groups,gd:def.groups,dma:atk.delta,dmd:def.delta,
    ...(atk.away ? {unarrivedA:atk.away} : {}),...(def.away ? {unarrivedD:def.away} : {}),
    captured:captive ? losingSide : null,broke,duel:null,rounds:[],led:true,taken:captive ? [{side:losingSide,hero:captive}] : [],fell:[],chiefA:setup.sides[a].hero?.id ?? null,chiefD:setup.sides[d].hero?.id ?? null,
    fedA:false,fedD:false,endWhy:s.end === 'retreat' || s.end === 'men' || s.end === 'morale' ? s.end : grade === 'draw' ? 'draw' : 'share',
    clock:{night:setup.night,slots:1},dusk:[],pressA:0,pressD:0}
}
