import { layTraps, type TrapStock } from './traps.ts'
import { bindElevations, elevationAt } from './bowRange.ts'
import { layShore } from './shore.ts'
import { placeCampProps, placeSiteScenery, plantApproachWood, placeReedBeds, type SiteRoute } from './siteScenery.ts'
import { mountainSample, smoothGrade, tablelandHeights } from './tableland.ts'
/**
 * 맵 — 바닥 칸 · 진영 · 조각 (docs/realm/battle-study/40-cards.md F2a · 30-integrated.md §3 첫 조각 다섯)
 *
 * 지어진 것: 대로(meet) · 개울(cross) · 목책(stake) · 기습(ambush) · 높은 터(high) + 비교용 hold(평지에서 한 편이 지킴).
 * 육상 기습은 여울과 방어시설을 보존한다. 바닷길에서 마주친 군대는 탁 트인 해전 지도로 들어간다.
 * 목책 마디·문은 열전 palisade.ts 의 마디·문 틀을 쓰지 않고 자료(Piece)만 새로 둔다 (열전 파일은 안 건드린다 · 마디 깨기는 F2b).
 * 칸 순서: cells[cu * w + cv]. 해시·기록은 cells 를 직접 훑는다 (JSON 을 거치지 않는다).
 */
import { P, SITE_PLANS } from '../tune/params.ts'
import { layShapes, sitePlan, type SitePlan } from './sites.ts'
import type { RNode, REdge } from '../realm/types.ts'
import { G_BLOCK, G_DEEP, G_FORD, G_HIGH, G_ICE, G_MUD, G_PLAIN, G_RIVER, G_SHALLOW, G_WOOD } from './types.ts'
import type { Camp, Deco, FieldMap, FieldSeason, Ground, Hill, MapRule, Piece } from './types.ts'
import { idiv } from './num.ts'
import { roll } from '../core/rng.ts'

const camp = (u: number, v: number, face: 1 | -1, spread: number, hold = false, over: Partial<Camp> = {}): Camp => ({ u, v, face, spread, axis: 0, hold, ...over })

function blank(rule: MapRule, c0: Camp, c1: Camp, pieces: Piece[] = [], highOwner: -1 | 0 | 1 = -1): FieldMap {
  const u = P.field.mapLenCells, w = P.field.mapWidthCells
  return { v: 1, u, w, cells: new Uint8Array(u * w), camps: [c0, c1], pieces, rule, highOwner }
}

/** 두 진영 기본 자리: 우리(0)는 왼 끝, 적(1)은 오른 끝 · 줄은 폭 전체로 퍼진다 */
function baseCamps(hold1: boolean): [Camp, Camp] {
  const u = P.field.mapLenCells, w = P.field.mapWidthCells, m = P.field.startMarginCells
  return [camp(m, idiv(w, 2), 1, w), camp(u - m, idiv(w, 2), -1, w, hold1)]
}

/** 지키는 편이 있는 맵의 진영: 치는 쪽이 지키는 쪽 앞에서 campGapCells 만큼 떨어져 시작한다 (첫 접촉 ≤ 20초) */
function holdCamps(): [Camp, Camp] {
  const [c0, c1] = baseCamps(true)
  return [{ ...c0, u: c1.u - P.field.campGapCells }, c1]
}

/** u 칸 [a, b) 의 모든 줄을 이 바닥으로 */
function fillCols(map: FieldMap, a: number, b: number, g: Ground): void {
  for (let cu = Math.max(0, a); cu < Math.min(map.u, b); cu++) map.cells.fill(g, cu * map.w, (cu + 1) * map.w)
}

/** 대로에서 만남 — 평지 · 두 진영이 양 끝 · 한가운데서 부딪힘 */
export function meetMap(): FieldMap {
  const [c0, c1] = baseCamps(false)
  return blank('meet', c0, c1)
}

/** 시험판(field.html?mvp)의 대로 — 두 진영이 판 끝에서 mvpStartMarginCells 에 서서 더 멀리서 시작하고(생각할 틈) · 정사각형 판의 가운데에 mvpMapWidthCells 너비로 전열을 놓는다 */
export function mvpMap(): FieldMap {
  const u = P.field.mapLenCells, w = u, m = P.field.mvpStartMarginCells
  const frontage = Math.min(w, P.field.mvpMapWidthCells)
  return { ...blank('meet', camp(m, idiv(w, 2), 1, frontage), camp(u - m, idiv(w, 2), -1, frontage)), w, cells: new Uint8Array(u * w) }
}

/** 넓은 얕은 강 도하전. 수비 진영 가까이에 강이 있고, 세 여울 밖도 건널 수 있다. */
export function riverMap(defender: 0 | 1 = 1, bend = 0, bankCells = P.field.riverBankCells): FieldMap {
  const m = mvpMap(), F = P.field, c = m.camps[defender]
  const center = c.u + c.face * bankCells
  const lo = center - idiv(F.riverWidthCells, 2), hi = lo + F.riverWidthCells
  const fords: [number, number][] = [1, 2, 3].map(i => { const v = idiv(m.w * i, 4) - idiv(F.riverFordCells, 2) + bend; return [v, v + F.riverFordCells] })
  const deco: Deco[] = []
  for (let v = 0; v < m.w; v++) {
    const ford = fords.some(([a,b])=>v>=a&&v<b)
    for (let u = lo; u < hi; u++) m.cells[u*m.w+v] = ford ? G_FORD : G_RIVER
    // 갈대는 덤불로 듬성듬성 — 네 칸마다 한 줄로 세우면 자로 그은 듯했다 (형 11-30 「강 너무 어색」) · 여울 앞은 비운다
    if (ford) continue
    for (const [side, u0] of [[0, lo - 1], [1, hi]] as const) {
      const h = (k: string): number => roll(0, 0, `reed:${side}:${v}:${k}`)
      if (h('on') > 0.34) continue
      const n = 1 + Math.floor(h('n') * 3)
      for (let i = 0; i < n; i++) deco.push({ k: h(`k${i}`) < 0.6 ? 'reeds' : h(`k${i}`) < 0.85 ? 'reeds-big' : 'cattail', u: u0 + 0.5 + (h(`u${i}`) * 2 - 1) * 0.9 + (side === 0 ? -0.4 : 0.4), v: v + h(`v${i}`) })
    }
  }
  const camps = m.camps.map((cp,i)=>({...cp,hold:i===defender})) as [Camp,Camp]
  return {...m,rule:'cross',camps,deco,river:{lo,hi,defender,fords},defense:{side:defender,u:c.u,v:c.v}}
}

/** 목책과 해자: 가운데 통로, 구간별 돌파, 양 끝 우회가 모두 실제 지형이다. plan 을 주면 그 고을의 터(field/sites.ts)에 세운다. */
export function fortMap(defender: 0 | 1 = 1, palisade = true, moat = false, river = false, earthwall = false, highland = false, strength = earthwall ? P.realm.fortEarth : 1, bend = 0, plan?: SitePlan): FieldMap {
  const F = P.field
  // 강은 들어온 길의 땅이다. 고을의 터보다 바깥에서 흐른다
  const siteBank = F.mvpStakeFromCampCells + SITE_PLANS.ring + 2 + idiv(F.riverWidthCells, 2)
  const m = river ? riverMap(defender,bend,plan ? siteBank : undefined) : mvpMap(), c=m.camps[defender]
  const wall=c.u+c.face*F.mvpStakeFromCampCells-(defender===0?1:0), v0=0,v1=m.w
  const gateWidth=Math.min(F.gateCells,m.w-12)
  const mid=idiv(m.w,2)+(plan?.gate??0),g0=mid-idiv(gateWidth,2),g1=g0+gateWidth
  const formationTop = idiv(m.w, 2) - idiv(c.spread, 2)
  const north=Math.max(1,Math.min(formationTop + F.fortEdgeCells-2,g0-5))
  const sidePasses: [number,number][]=plan ? plan.passes.map(([a,b])=>[idiv(m.w,2)+a,idiv(m.w,2)+b]) : [[north,north+4],[m.w-north-4,m.w-north]]
  const pieces:Piece[]=[], trench=moat ? (defender===0?wall+2:wall-F.moatWidthCells-1) : null
  const put=(kind:Piece['kind'],u:number,a:number,b:number,width:number,hp:number):void=>{
    if(a>=b)return
    const p:Piece={id:pieces.length,kind,u0:u,v0:a,u1:u+width,v1:b,hp,owner:defender}
    pieces.push(p)
    for(let x=p.u0;x<p.u1;x++)for(let y=a;y<b;y++)m.cells[x*m.w+y]=kind==='moat'?G_DEEP:G_BLOCK
  }
  const cuts=[v0,...[...sidePasses,[g0,g1]].sort((a,b)=>a[0]!-b[0]!).flat(),v1]
  for(let i=0;i+1<cuts.length;i++){
    const start=cuts[i]!,end=cuts[i+1]!
    if(sidePasses.some(([a])=>a===start))continue
    const gate=start===g0
    const segments=gate?1:Math.ceil((end-start)/F.fortSegmentCells)
    for(let j=0;j<segments;j++){
      const a=start+Math.floor(j*(end-start)/segments),b=start+Math.floor((j+1)*(end-start)/segments)
      if(palisade || earthwall)put(gate?'gate':'stake',wall,a,b,1,Math.round((gate?F.fortGateHp:F.fortWallHp)*strength))
      if(trench!==null && !gate)put('moat',trench,a,b,F.moatWidthCells,F.moatWorkHp)
    }
  }
  // 샛길: 뚫어 두지 않고 얕은 목책으로 막는다 — 깨기 쉬운 곳 · 그리로 가는 길(drawSideTrails)이 힌트 (형 12-15)
  if (palisade || earthwall) for (const [a, b] of sidePasses) { put('stake', wall, a, b, 1, Math.round(F.fortPassHp * strength)); pieces[pieces.length - 1]!.weak = true }
  if (earthwall || highland) for (let u = 0; u < m.u; u++) {
    const inside = (wall - u) * c.face
    if (inside < 1) continue
    for (let v = v0; v < v1; v++) {
      const opening = (v >= g0 && v < g1) || sidePasses.some(([a,b]) => v >= a && v < b)
      if (opening && inside <= F.earthCrestCells) continue
      const crest = earthwall && inside <= F.earthCrestCells
      if ((crest || highland) && m.cells[u * m.w + v] === G_PLAIN) m.cells[u * m.w + v] = G_HIGH
    }
  }
  if (plan) layShapes(m, plan, wall, c.face)
  return {...m,rule:'stake',pieces,camps:m.camps.map((p,i)=>({...p,hold:i===defender})) as [Camp,Camp],deco:m.deco??[],
    fort:{side:defender,wall,moat:trench,v0,v1,sidePasses,...(earthwall?{earth:true as const}:{}),...(highland?{hill:true as const}:{}),...(plan?{ring:SITE_PLANS.ring}:{})},defense:{side:defender,u:c.u,v:c.v},highOwner:earthwall||highland?defender:m.highOwner}
}

/** 비교용 — 평지에서 적 편이 제자리를 지킨다 (지형의 몫을 가르는 대조군) */
export function holdMap(): FieldMap {
  const [c0, c1] = holdCamps()
  return blank('hold', c0, c1)
}

/** 개울 — 지키는 쪽 앞줄 바로 앞에 얕은 물 띠 + 여울(평지) 몇 칸. 지키는 쪽은 건너편에서 제자리를 지킨다 */
export function crossMap(): FieldMap {
  const [c0, c1] = holdCamps()
  const map = blank('cross', c0, c1)
  const far = c1.u - P.field.streamFromFrontCells
  fillCols(map, far - P.field.streamWidthCells, far, G_SHALLOW)
  const n = P.field.fordCount
  for (let i = 0; i < n; i++) {
    const cv = idiv(map.w * (2 * i + 1), 2 * n) - idiv(P.field.fordCells, 2)
    for (let cu = far - P.field.streamWidthCells; cu < far; cu++) for (let k = 0; k < P.field.fordCells; k++) {
      const v = cv + k
      if (v >= 0 && v < map.w) map.cells[cu * map.w + v] = G_PLAIN
    }
  }
  return map
}

/** 목책 — 지키는 쪽 앞에 막힘 줄 하나, 가운데에 문. 마디·문은 Piece 로 hp 를 들고 부서져야 길이 열린다 (sim 이 판의 지도 사본에서 깬다) */
export function stakeMap(): FieldMap {
  const [c0, c1] = holdCamps()
  const wallU = c1.u - P.field.stakeFromFrontCells
  const mid = idiv(P.field.mapWidthCells, 2), half = idiv(P.field.gateCells, 2)
  const g0 = mid - half, g1 = g0 + P.field.gateCells
  const pieces: Piece[] = [
    { id: 0, kind: 'stake', u0: wallU, v0: 0, u1: wallU + 1, v1: g0, hp: P.field.stakeHp, owner: 1 },
    { id: 1, kind: 'gate', u0: wallU, v0: g0, u1: wallU + 1, v1: g1, hp: P.field.gateHp, owner: 1 },
    { id: 2, kind: 'stake', u0: wallU, v0: g1, u1: wallU + 1, v1: P.field.mapWidthCells, hp: P.field.stakeHp, owner: 1 },
  ]
  const map = blank('stake', c0, c1, pieces)
  for (const p of pieces) for (let v = p.v0; v < p.v1; v++) map.cells[wallU * map.w + v] = G_BLOCK
  return map
}

/** 높은 터 — 지키는 쪽 진영 뒤쪽이 높다. 그 편은 제자리를 지키고, 위에 선 활이 세다 · 올라오는 쪽은 느리다 */
export function highMap(): FieldMap {
  const [c0, c1] = holdCamps()
  const map = blank('high', c0, c1, [], 1)
  fillCols(map, map.u - P.field.highDepthCells, map.u, G_HIGH)
  return map
}

/** 기습 — 치는 쪽(0)이 지키는 쪽(1)의 옆구리(폭 가장자리)에서 줄지어 시작한다. 먹혔으면 지키는 쪽이 잠든 채 시작 */
export function ambushMap(success: boolean): FieldMap {
  const [, c1] = baseCamps(false)
  const c0 = camp(c1.u - P.field.ambushUFromEndCells, P.field.ambushEdgeCells, 1, P.field.ambushSpreadCells, false, { axis: 1 })
  const map = blank('ambush', c0, { ...c1, asleep: success ? P.field.asleepSec : 0 })
  return map
}

/** A night column has either passed the gate or been intercepted on approach. */
export function nightRaidMap(m: FieldMap, defender: 0 | 1, success: boolean): FieldMap {
  const attacker = defender === 0 ? 1 : 0
  const gate = m.pieces.find(p => p.kind === 'gate')
  if (!gate) return m
  const inward = defender === 1 ? 1 : -1
  const frontage = m.camps[defender].spread, top = idiv(m.w - frontage, 2)
  const camps: [Camp, Camp] = [{ ...m.camps[0] }, { ...m.camps[1] }]
  camps[defender] = { ...camps[defender], asleep: success ? P.field.asleepSec : 0,
    v: success ? top + Math.floor(frontage*.64) : camps[defender].v,
    spread: Math.floor(frontage / (success ? 3 : 2)), hold: true }
  camps[attacker] = { ...camps[attacker], u: gate.u0 + inward * (success ? 12 : -18),
    v: success ? top + Math.floor(frontage / 8) : Math.floor(m.w / 2), spread: 12 }
  const deco: Deco[] = [...(m.deco ?? [])]
  for (const [kind, du, dv] of [['smithy',20,11], ['yard',30,16], ['market',33,48], ['yard',17,53]] as const) {
    deco.push({ k: 'town-'+kind, u: Math.max(2, Math.min(m.u-3,gate.u0+inward*du)), v: top + Math.round(frontage*dv/64) })
  }
  return { ...m, rule: 'ambush', camps, deco, raid: { defender, success } }
}

/** 본편이 이미 가진 값으로 맵을 고른다 (season.ts fight() 의 값 · 22 §2). 본편 연결은 L2 이므로 시나리오가 손으로 만든다 */
export interface MapMeta {
  /** 지키는 고을이 놓아 둔 함정 수 */
  traps?: TrapStock
  edgeKind: string
  nodeKind: string
  landing?: 'sea' | 'mudflat'
  siteRoute?: SiteRoute
  site?: { id: string; kind: RNode['kind']; tags: RNode['tags'] }
  tags: { palisade?: boolean; moat?: boolean; earthwall?: boolean; highland?: boolean; palace?: boolean }
  approach: string
  ambush: 'none' | 'success' | 'fail'
  water: boolean
  field: boolean
}

/** A detected column stays on approach. A concealed column deploys on the defender's flank. */
function landAmbush(map: FieldMap, defender: 0 | 1, success: boolean): FieldMap {
  const attacker = defender === 1 ? 0 : 1
  const camps: [Camp, Camp] = [{...map.camps[0]}, {...map.camps[1]}]
  const guard = camps[defender]
  guard.asleep = success ? P.field.asleepSec : 0
  if (success) {
    const gap = map.fort?.sidePasses?.[0]
    const flank = gap ? Math.floor((gap[0] + gap[1]) / 2) : Math.max(4, guard.v - Math.floor(guard.spread / 2))
    camps[attacker] = {...camps[attacker], u:guard.u, v:flank, spread:P.field.ambushSpreadCells, axis:1, face:1}
  }
  return {...map, camps}
}

/** A land battlefield can have a river to cross, including reed-lined banks. */
export function hasRiverCrossing(meta: Pick<MapMeta, 'edgeKind' | 'landing' | 'water'>): boolean {
  return !meta.water && !meta.landing && (meta.edgeKind === 'ford' || meta.edgeKind === 'reeds')
}

/** Open water on a route is a fleet encounter. Settlements keep their existing approach rules. */
function mapForApproach(meta: MapMeta, defender: 0 | 1): FieldMap | null {
  const t = meta.tags
  const crossing = hasRiverCrossing(meta)
  if (meta.water) return meta.field && meta.nodeKind === 'field' ? { ...mvpMap(), rule: 'sea' } : null
  if (t.moat || t.earthwall || t.palisade || t.palace) {
    const strength = (t.earthwall ? P.realm.fortEarth : 1) * (t.palace ? P.realm.palaceFort : 1)
    const fort = fortMap(defender,t.palisade===true,t.moat===true,crossing,!!(t.earthwall || t.palace),t.highland===true,strength,meta.siteRoute?.bend,meta.site && sitePlan(meta.site))
    if (meta.ambush === 'none') return fort
    if (meta.approach === 'night' && fort.pieces.some(p => p.kind === 'gate')) return nightRaidMap(fort, defender, meta.ambush === 'success')
    return landAmbush(fort, defender, meta.ambush === 'success')
  }
  const fieldSite = meta.edgeKind === 'field' ? meta.site?.kind : undefined
  const upland = t.highland || meta.edgeKind === 'pass' || fieldSite === 'ironMine'
  const woods = (meta.edgeKind === 'forest' || fieldSite === 'sodo') && !upland && !crossing
  const pass = meta.edgeKind === 'pass' && !crossing
  if (crossing || upland || woods) {
    const map = crossing
      ? (upland ? fortMap(defender,false,false,true,false,true,1,meta.siteRoute?.bend) : riverMap(defender,meta.siteRoute?.bend))
      : pass ? passMap(defender,meta.siteRoute) : woods ? forestMap(undefined,undefined,meta.siteRoute,defender) : mvpHighMap(defender)
    const base = map.camps[defender]
    map.defense ??= {side:defender,u:base.u,v:base.v}
    return meta.ambush === 'none' ? map : landAmbush(map,defender,meta.ambush === 'success')
  }
  if (meta.ambush !== 'none') {
    const raid = ambushMap(meta.ambush === 'success')
    if (defender === 0) {
      const [a,d] = raid.camps
      raid.camps = [{...d,u:raid.u-d.u,face:1},{...a,u:raid.u-a.u,face:-1}]
    }
    return raid
  }
  const settled = meta.nodeKind === 'village' || meta.nodeKind === 'capital'
  // 마을·도읍 앞은 집·곳간이 서는 맨 들판 · 그 밖의 들길은 옆에 작은 숲이 있는 개활지
  const plain = settled || meta.landing ? mvpMap() : openMap()
  if (settled && !meta.site) {
    // The Gaetgol placement table is authored against the flat campaign map in cells.
    // These anchors affect scenery only. They clear both camps and the middle approach.
    plain.deco = [
      { k: 'village-hut.webp', u: 56.33, v: 73.24, heightCells: 5.6 },
      { k: 'village-granary.webp', u: 63.89, v: 72.32, heightCells: 5.2 },
      { k: 'village-jars.webp', u: 63.20, v: 75.19, heightCells: 2.8 },
      { k: 'sotdae', u: 68.59, v: 74.73, heightCells: 4.25 },
      { k: 'watchtower', u: 110.53, v: 74.84, heightCells: 4.85 },
    ]
  }
  if (meta.landing) {
    const base = plain.camps[defender]
    return {...plain,camps:plain.camps.map((camp,i)=>({...camp,hold:i===defender})) as [Camp,Camp],
      defense:{side:defender,u:base.u,v:base.v}}
  }
  return plain
}

export function mapFor(meta: MapMeta, defender: 0 | 1 = 1): FieldMap | null {
  const map = mapForApproach(meta,defender)
  if (!map || map.rule === 'sea') return map
  if (meta.landing) layShore(map,meta.landing,defender)
  if (meta.traps) layTraps(map,defender,meta.traps)
  if (meta.site) {
    if (meta.edgeKind === 'reeds' || meta.site.tags.includes('reeds')) placeReedBeds(map,meta.siteRoute?.id ?? meta.site.id)
    if (meta.edgeKind === 'forest' || meta.edgeKind === 'pass' ||
        meta.site.tags.includes('pines') || meta.site.kind === 'sodo') {
      if (!map.approachTrail) plantApproachWood(map,meta.siteRoute?.id ?? meta.site.id,defender)
    }
    placeSiteScenery(map,meta.site,defender)
    if (!meta.landing) placeCampProps(map,defender === 1 ? 0 : 1)
  }
  return map
}

/** A coastal route ends on land when the target is a settlement. */
export const landingKind = (kind: REdge['kind']): REdge['kind'] => kind === 'sea' ? 'ford' : kind === 'mudflat' ? 'reeds' : kind

export function settlementGround(
  node: Pick<RNode, 'kind' | 'tags' | 'walled'> & Partial<Pick<RNode, 'id' | 'traps'>>,
  edge: (Pick<REdge, 'kind' | 'tags'> & Partial<Pick<REdge,'id'>>) | undefined,
  approach: MapMeta['approach'] = 'march',
  ambush: MapMeta['ambush'] = 'none',
  bend = 0,
): MapMeta {
  const waterway = edge ? edge.tags.includes('shallows') : node.tags.includes('shallows')
  return {
    nodeKind: node.kind,
    edgeKind: waterway ? 'ford' : landingKind(edge?.kind ?? 'field'),
    ...(edge?.kind === 'sea' || edge?.kind === 'mudflat' ? {landing:edge.kind} : {}),
    ...(node.id ? {site:{id:node.id,kind:node.kind,tags:node.tags},siteRoute:{id:node.id+':'+(edge?.id??'site'),bend}} : {}),
    field: false,
    water: false,
    ...(node.traps ? { traps: node.traps } : {}),
    approach,
    ambush,
    tags: {
      palisade: node.tags.includes('palisade'), moat: node.tags.includes('moat'), earthwall: node.tags.includes('earthwall'),
      highland: node.tags.includes('high') || node.kind === 'fort', palace: !!node.walled,
    },
  }
}

/** Practice and campaign play use the same terrain for the same approach. */
export function fieldMapForSite(node: Pick<RNode, 'kind' | 'tags' | 'walled'> & Partial<Pick<RNode, 'id'>>, edge: (Pick<REdge, 'kind' | 'tags'> & Partial<Pick<REdge,'id'>>) | undefined, defender: 0 | 1, approach?: MapMeta['approach'], ambush?: MapMeta['ambush'], bend = 0): FieldMap | null {
  return mapFor(settlementGround(node, edge, approach, ambush,bend), defender)
}

/**
 * (u, v) 단위 좌표의 바닥 — O(1) · 판 밖은 막힘.
 * 판 안은 [0, 칸 수 × unit - 1] 이다 (칸은 반열림). 그래야 u 를 L-1-u 로 뒤집을 때 칸과 판 끝이 정확히 뒤집힌다 (45 §1-6).
 */
export function groundAt(map: FieldMap, u: number, v: number): Ground {
  const unit = P.field.unit
  if (u < 0 || v < 0 || u >= map.u * unit || v >= map.w * unit) return G_BLOCK
  return map.cells[idiv(u, unit) * map.w + idiv(v, unit)] as Ground
}

/**
 * 진영 경계 u = b(칸 수)의 단위 점 — 경계에서 제 편 뒤쪽 첫 단위 (편 0 은 앞쪽이 +u 라 b × unit - 1 · 편 1 은 b × unit).
 * 1단위 규약 하나 (45 §1-6): u 를 L-1-u 로 뒤집고 편을 바꾸면 경계는 칸 수 - b 로, 이 점도 정확히 그 점으로 간다.
 * 앞의 목책 칸(stakeFromFrontCells)은 늘 진영 점 앞에 남는다. v 는 뒤집지 않으므로 b × unit 그대로.
 */
export function campPointU(b: number, side: 0 | 1): number {
  return b * P.field.unit - (side === 0 ? 1 : 0)
}

export const walkable = (g: Ground): boolean => g !== G_DEEP && g !== G_BLOCK
export { G_HIGH, G_SHALLOW }

// A field army can hold the upper bench across its full frontage. The lower terraces
// are traversable too; every position samples its own grade for movement and range.
export function mvpHighMap(defender: 0 | 1 = 1): FieldMap {
  const map = mvpMap(), base = map.camps[defender]
  const heights = tablelandHeights(map.cells, map.w, defender)
  for (let i = 0; i < heights.length; i++) if (heights[i]! >= 480) map.cells[i] = G_HIGH
  const camps: [Camp, Camp] = [...map.camps]
  camps[defender] = { ...base, hold:true }
  const summit: Hill = { lobes:[{u:base.u,v:base.v,ru:Math.round(map.u*.16),rv:Math.round(map.w*.38)}] }
  return { ...map, rule:'high', highOwner:defender, tableland:defender, hills:[summit], camps }
}

/**
 * 숲길 — 본편 길(edge)이 숲인 싸움. 두 진영 터와 가운데 길·빈터만 트였고 나머지는 숲이다.
 * 길 위의 대는 화살을 그대로 맞고, 숲에 든 대는 덜 맞는 대신 약하게 친다 (sim fight · woodArrowTaken · woodAttack).
 * 숲 두 칸 안쪽은 활 시선이 닿지 않는다(woodClear). 가장자리 흔들림은 굴림이라 씨앗 없이도 늘 같은 꼴이다.
 */
export function forestMap(road = P.field.forestRoadCells, glade = P.field.forestGladeCells, route?: SiteRoute, defender: 0 | 1 = 1): FieldMap {
  const F = P.field, map = mvpMap(), U = map.u, W = map.w
  const [c0, c1] = map.camps, mid = idiv(c0.u + c1.u, 2), cv0 = idiv(W, 2)
  const roadHalf = idiv(road, 2), lineHalf = idiv(F.mvpMapWidthCells, 2) + 3
  // 길 가장자리 흔들림 (-3~3칸) — 굴림을 이웃 다섯 칸으로 고르게
  const raw = Array.from({ length: U }, (_, cu) => Math.round((roll(0, 0, route
    ? `forest:${route.id}:${defender===1?cu:U-1-cu}` : `forest:${cu}`) * 2 - 1) * 4))
  const center = (u: number): number => {
    if (!route) return cv0
    const span = c1.u-c0.u
    const t = Math.max(0,Math.min(1,(u-c0.u)/span))
    return cv0+4*t*(1-t)*route.bend
  }
  if (route) map.approachTrail = Array.from({length:U+1},(_,x)=>({x,y:center(x)}))
  const off = raw.map((_, cu) => { let t = 0; for (let k = -2; k <= 2; k++) t += raw[Math.max(0, Math.min(U - 1, cu + k))]!; return Math.round(t / 5) })
  const open = (cu: number, cv: number): boolean => {
    const dv = Math.abs(cv - cv0)
    if (Math.abs(cv-center(cu)) <= roadHalf + off[cu]!) return true
    for (const c of [c0, c1]) if (Math.abs(cu - c.u) < F.forestCampClearCells && dv <= lineHalf + (route ? 0 : off[cu]!)) return true
    if (glade <= 0) return false
    const gu = (cu - mid) / glade, gv = dv / Math.max(1, roadHalf + glade)
    return gu * gu + gv * gv < 1
  }
  for (let cu = 0; cu < U; cu++) for (let cv = 0; cv < W; cv++) if (!open(cu, cv)) map.cells[cu * W + cv] = G_WOOD
  // 나무 그림 — 트인 땅 가까운 숲은 빽빽이, 깊은 숲은 듬성듬성 (그리는 수를 줄인다)
  const deco: Deco[] = []
  const trees = ['pine', 'pine', 'pine-big', 'pine-small', 'oak'] as const
  for (let cu = 0; cu < U; cu++) for (let cv = 0; cv < W; cv++) {
    if (map.cells[cu * W + cv] !== G_WOOD) continue
    let near = false
    for (let k = 1; k <= 10 && !near; k++) near = (cv + k < W && map.cells[cu * W + cv + k] !== G_WOOD) || (cv - k >= 0 && map.cells[cu * W + cv - k] !== G_WOOD) || (cu + k < U && map.cells[(cu + k) * W + cv] !== G_WOOD) || (cu - k >= 0 && map.cells[(cu - k) * W + cv] !== G_WOOD)
    const h = (k: string): number => roll(0, 0, `forestd:${k}:${cu}:${cv}`)
    if (h('t') * 1000 >= (near ? F.forestTreePermille : idiv(F.forestTreePermille, 3))) continue
    deco.push({ k: trees[Math.floor(h('k') * trees.length) % trees.length]!, u: cu + h('x'), v: cv + h('y') })
  }
  map.deco = deco
  return map
}

/**
 * 들길(개활지) — 트인 들판이되 두 전열 바깥 옆에 작은 숲 덩이 몇 (말 길을 조금 막고 숨을 곳이 된다).
 * 전열 폭(mvpMapWidthCells) 안과 두 진영 터는 비운다 — 맞붙는 들판은 그대로 트였다
 */
export function openMap(): FieldMap {
  const F = P.field, map = mvpMap(), U = map.u, W = map.w, cv0 = idiv(W, 2), mid = idiv(U, 2)
  const keepHalf = idiv(F.mvpMapWidthCells, 2) + 6
  const groves: [number, number, number][] = [[mid - 22, cv0 - keepHalf - 12, 7], [mid + 18, cv0 + keepHalf + 11, 8], [mid + 34, cv0 - keepHalf - 16, 5], [mid - 30, cv0 + keepHalf + 17, 5]]
  const trees = ['pine', 'pine-big', 'oak', 'pine-small'] as const
  const deco: Deco[] = []
  for (const [gu, gv, r] of groves) for (let cu = gu - r - 2; cu <= gu + r + 2; cu++) for (let cv = gv - r - 2; cv <= gv + r + 2; cv++) {
    if (cu < 0 || cv < 0 || cu >= U || cv >= W || Math.abs(cv - cv0) <= keepHalf) continue
    const h = (k: string): number => roll(0, 0, `grove:${k}:${cu}:${cv}`)
    const dv12 = (cv - gv) * 1.2, d = Math.sqrt((cu - gu) * (cu - gu) + dv12 * dv12) + (h('e') * 2 - 1) * 1.6
    if (d > r) continue
    map.cells[cu * W + cv] = G_WOOD
    if (h('t') < .42) deco.push({ k: trees[Math.floor(h('k') * trees.length) % trees.length]!, u: cu + h('x'), v: cv + h('y') })
  }
  map.deco = deco
  return map
}

/** 고갯길 벼랑·돌무더기·쓰러진 나무 (그림만 · 칸·길 찾기·판정은 건드리지 않는다) — 길 양옆 숲 가장자리에 놓고, 마루 앞뒤는 큰 벼랑, 길가 한 곳에 서낭당 */
function passScenery(map: FieldMap, campU: number, face: number, routeKey: string): Deco[] {
  const F = P.field, U = map.u, W = map.w, cv0 = idiv(W, 2), out: Deco[] = []
  const wood = (cu: number, cv: number): boolean => cu >= 0 && cv >= 0 && cu < U && cv < W && map.cells[cu * W + cv] === G_WOOD
  // 굽은 길의 중심에서 바깥으로 처음 만나는 숲 칸.
  const edge = (cu: number, side: number): number => { let cv = Math.round(map.approachTrail?.[cu]?.y ?? cv0); while (cv >= 0 && cv < W && !wood(cu, cv)) cv += side; return cv }
  const put = (k: string, cu: number, side: number, key: string): boolean => {
    const e = edge(cu, side), cv = side > 0 ? e + (k === 'cairn' ? 3 : 1) : e - 1
    if (!wood(cu, cv)) return false
    out.push({ k, u: cu + 0.5, v: cv + 0.5 + roll(0, 0, 'passd:y:'+key) * 0.4 })
    return true
  }
  const ahead = (cu: number): number => (cu - campU) * face
  const s0 = F.passSaddleCells + F.passCliffSaddleFromCells, s1 = s0 + F.passCliffSaddleLenCells
  let cairnAt = -1
  for (const side of [-1, 1]) {
    let cu = 4 + Math.floor(roll(0, side, routeKey) * 9), previous = ''
    while (cu < U - 4) {
      const key = routeKey+':'+side+':'+cu, h = (n: string): number => roll(0, 0, 'passd:'+n+':'+key)
      // 아래쪽 바위 그림의 몸통은 길 방향으로 솟으므로 뿌리를 숲 안쪽에 더 깊게 둔다.
      const cv = edge(cu, side) + side * (1 + Math.floor(h('inset') * 6) + (side > 0 ? 5 : 0))
      if (wood(cu, cv) && h('p') * 1000 < F.passCliffPermille) {
        const u = cu + .5, v = cv + .3 + h('row') * .4
        const z = (x: number) => elevationAt(map.cells, W, x * F.unit, v * F.unit)
        const grade = z(u + 2) - z(u - 2)
        const a = ahead(cu), inSaddle = a >= s0 && a <= s1
        const slopeEnd = grade > 0 ? 'cliff-end-left' : 'cliff-end-right'
        const bedrock = Math.abs(grade) >= 32 ? slopeEnd : 'cliff-wide'
        const choices = inSaddle ? [bedrock, 'cliff-pine', 'cliff-scree'] : [bedrock, 'cliff-scree', 'rock-moss', 'pine-curved']
        const fresh = choices.filter(k => k !== previous)
        const k = fresh[Math.floor(h('shape') * fresh.length)]!
        const height = k === 'rock-moss' ? 2.1 : k === 'pine-curved' ? 4.5 : inSaddle ? 4.6 : 3.3
        out.push({ k, u, v, heightCells: height * (.8 + .4 * h('height')) })
        previous = k
      }
      cu += F.passCliffGapCells + 2 + Math.floor(h('gap') * 9)
    }
  }
  // 서낭당: 마루 바로 앞 길가에 하나 (진영 터를 벤 자리가 끝나 길이 좁아지는 곳 · 위쪽 숲 가장자리)
  for (let d = 0; d < 6 && cairnAt < 0; d++) for (const sgn of [1, -1]) {
    const cu = campU + face * (F.forestCampClearCells + 1 + d * sgn)
    if (cairnAt < 0 && wood(cu, edge(cu, -1)) && put('cairn', cu, -1, 'cairn')) cairnAt = cu
  }
  // 쓰러진 큰 나무: 길가 몇 곳
  for (let i = 0; i < F.passFallenCount; i++) {
    const cu = 10 + Math.floor(roll(0, 0, `passd:f:${i}`) * (U - 20)), side = roll(0, 0, `passd:fs:${i}`) < 0.5 ? -1 : 1
    if (Math.abs(cu - cairnAt) > 3) put('fallen-pine', cu, side, `f${i}`)
  }
  return out
}

/**
 * 고갯길 — 숲 사이 좁은 길(passRoadCells · 빈터 없음)이고, 지키는 편 진영 터가 고개 마루(높은 터)다.
 * 치는 편은 좁은 길로 몰리거나 숲으로 흩어져 오르고, 지키는 편 활은 마루 위에서 멀리 쏜다 (본편 「좁은 고갯길」 · 형 11-30 「산길 … 반영 다 해야」)
 */
export function passMap(defender: 0 | 1 = 1, route?: SiteRoute): FieldMap {
  const F = P.field, map = forestMap(F.passRoadCells, 0,route,defender), U = map.u, W = map.w, c = map.camps[defender]
  const elevations = new Uint16Array(map.cells.length)
  const center = W / 2, saddle = F.passSaddleCells
  // 완만한 오르막이 좌우 산비탈 사이의 고개로 이어진다. 숲의 높이도 같은 산등성이에서 구한다.
  for (let u = 0; u < U; u++) {
    const ahead = (u + .5 - c.u) * c.face
    const climb = smoothGrade((saddle + 28 - ahead) / 34)
    const foothill = smoothGrade((saddle + 56 - ahead) / 50)
    const x = (defender === 1 ? u + .5 : U - u - .5) / U
    const road = map.approachTrail ? (map.approachTrail[u]!.y + map.approachTrail[u + 1]!.y) / 2 : center
    for (let v = 0; v < W; v++) {
      const shoulder = smoothGrade((Math.abs(v + .5 - road) - F.passRoadCells * .3) / 25)
      const relief = mountainSample(1 - x, (v + .5) / W)
      const height = Math.round(610 * climb + foothill * (95 * relief + shoulder * (215 + 155 * relief)))
      const i = u * W + v
      elevations[i] = height
      if (height >= 520 && map.cells[i] === G_PLAIN) map.cells[i] = G_HIGH
    }
  }
  bindElevations(map.cells, elevations)
  map.deco = [...(map.deco ?? []), ...passScenery(map, c.u, c.face,route?.id ?? 'pass')]
  const camps: [Camp, Camp] = [...map.camps]
  camps[defender] = { ...c, hold: true }
  return { ...map, rule: 'high', highOwner: defender, camps, elevations }
}

/**
 * 실험실의 목책 — 지키는 편의 앞줄이 장수 앞에 줄 맞춰 서므로(진 자리) 목책을 그 앞줄 앞 mvpStakeFromCampCells(진영 자리에서)에 세운다.
 * 옛 stakeMap 은 진영 자리 바로 앞이라 앞줄이 목책 바깥에 섰다. 마디·문은 stakeMap 과 같은 꼴.
 */
export function mvpStakeMap(): FieldMap {
  const [c0, c1] = holdCamps()
  const wallU = c1.u - P.field.mvpStakeFromCampCells
  const mid = idiv(P.field.mapWidthCells, 2), half = idiv(P.field.gateCells, 2)
  const g0 = mid - half, g1 = g0 + P.field.gateCells
  const pieces: Piece[] = [
    { id: 0, kind: 'stake', u0: wallU, v0: 0, u1: wallU + 1, v1: g0, hp: P.field.stakeHp, owner: 1 },
    { id: 1, kind: 'gate', u0: wallU, v0: g0, u1: wallU + 1, v1: g1, hp: P.field.gateHp, owner: 1 },
    { id: 2, kind: 'stake', u0: wallU, v0: g1, u1: wallU + 1, v1: P.field.mapWidthCells, hp: P.field.stakeHp, owner: 1 },
  ]
  const map = blank('stake', c0, c1, pieces)
  for (const p of pieces) for (let v = p.v0; v < p.v1; v++) map.cells[wallU * map.w + v] = G_BLOCK
  return map
}

/** 실험실의 목책 지키기 — 우리(0)가 목책 뒤에서 지키고 적이 친다. 우리 진영 자리에서 앞(적 쪽)으로 mvpStakeFromCampCells 에 목책 줄 · 가운데 문 */
export function mvpStakeDefMap(): FieldMap {
  const u = P.field.mapLenCells, w = P.field.mapWidthCells, m = P.field.mvpStartMarginCells
  const c0 = camp(m, idiv(w, 2), 1, w), c1 = camp(u - m, idiv(w, 2), -1, w)
  const wallU = c0.u + P.field.mvpStakeFromCampCells
  const mid = idiv(w, 2), half = idiv(P.field.gateCells, 2)
  const g0 = mid - half, g1 = g0 + P.field.gateCells
  const pieces: Piece[] = [
    { id: 0, kind: 'stake', u0: wallU, v0: 0, u1: wallU + 1, v1: g0, hp: P.field.stakeHp, owner: 0 },
    { id: 1, kind: 'gate', u0: wallU, v0: g0, u1: wallU + 1, v1: g1, hp: P.field.gateHp, owner: 0 },
    { id: 2, kind: 'stake', u0: wallU, v0: g1, u1: wallU + 1, v1: w, hp: P.field.stakeHp, owner: 0 },
  ]
  const map = blank('stake', c0, c1, pieces)
  for (const p of pieces) for (let v = p.v0; v < p.v1; v++) map.cells[wallU * map.w + v] = G_BLOCK
  return map
}

/**
 * 들판(섞임) — 시험판·실험실의 처음 땅 (씨앗마다 다르게 · roll 이름 'mix:*'). 정사각형 한 변은 대로 길이의 mixLenPermille 배이고, mixWidthPermille는 중앙 전선의 지형 배치를 정한다.
 * 한 옆에 낮은 언덕(누구 것도 아니다 · 오르면 느리고 위의 활은 멀리) · 비스듬한 개울(얕은 물)과 여울 둘 · 숲 두 덩이(기병 느림 · 활 시선 막음) ·
 * 바위 덩이 몇(막힘) · 가운데는 비운다. deco 는 그리는 소품 자리(판은 안 읽는다).
 */
export function mixMap(seed: number, season?: FieldSeason): FieldMap {
  const F = P.field
  const U = idiv(F.mapLenCells * F.mixLenPermille, 1000), W = U
  const frontage = Math.min(W, idiv(F.mvpMapWidthCells * F.mixWidthPermille, 1000))
  const flankInset = idiv(W - frontage, 2)
  const gap = F.mapLenCells - 2 * F.mvpStartMarginCells, m = idiv(U - gap, 2)
  const c0 = camp(m, idiv(W, 2), 1, F.mvpMapWidthCells), c1 = camp(U - m, idiv(W, 2), -1, F.mvpMapWidthCells)
  const cells = new Uint8Array(U * W)
  const r = (k: string): number => roll(seed, 0, `mix:${k}`)
  const set = (cu: number, cv: number, g: Ground): void => { if (cu >= 0 && cv >= 0 && cu < U && cv < W) cells[cu * W + cv] = g }
  const get = (cu: number, cv: number): number => cu < 0 || cv < 0 || cu >= U || cv >= W ? -1 : cells[cu * W + cv]!
  const mid = idiv(U, 2)
  // 개울: 위에서 아래로 비스듬히 (기울기 ±mixStreamSlopePermille) · 가운데에서 ±mixStreamShiftCells
  const slope = (r('slope') < 0.5 ? -1 : 1) * (F.mixStreamSlopePermille / 1000) * (0.6 + 0.4 * r('slopeK'))
  const sx = mid + Math.round((r('shift') * 2 - 1) * F.mixStreamShiftCells)
  const streamU = (cv: number): number => Math.round(sx + (cv - W / 2) * slope)
  for (let cv = 0; cv < W; cv++) for (let k = 0; k < F.mixStreamCells; k++) set(streamU(cv) + k - idiv(F.mixStreamCells, 2), cv, G_SHALLOW)
  // 여울 둘: 위 반·아래 반에 하나씩 (얕은 물을 유지하고 디딤돌로 구분)
  const fords = [Math.round(W * (0.2 + 0.15 * r('ford0'))), Math.round(W * (0.65 + 0.15 * r('ford1')))]
  for (const fv of fords) for (let cv = fv; cv < fv + F.mixFordCells; cv++) for (let k = -2; k <= F.mixStreamCells; k++) if (get(streamU(cv) + k - idiv(F.mixStreamCells, 2), cv) === G_SHALLOW) set(streamU(cv) + k - idiv(F.mixStreamCells, 2), cv, G_FORD)
  // 낮은 언덕: 한 옆(위 또는 아래) · 개울 한쪽에 (타원)
  // 개울에서 언덕 가로 반지름 + 3칸 + 언덕 높이만큼 개울이 비껴가는 몫을 띄운다 (개울이 언덕으로 흘러들지 않게) · 진영 시작 자리와도 띄운다
  const Ru = F.mixHillRuCells, Rv = F.mixHillRvCells
  const top = r('hillSide') < 0.5, hv = top ? flankInset + Rv + 1 : W - flankInset - Rv - 2
  const clear = Ru + 3 + Math.ceil(Math.abs(slope) * Rv)
  const lo = c0.u + F.mixHillCampCells, hi = c1.u - F.mixHillCampCells
  // 처음 자리: 판 가운데에서 한쪽으로 (가로 반지름 + 개울 비킴 끝값) — 개울과 clear 보다 가까우면 개울 반대쪽으로 밀어낸다
  let hu = mid + (r('hillU') < 0.5 ? -1 : 1) * (Ru + F.mixStreamShiftCells)
  let side = hu >= streamU(hv) ? 1 : -1
  if (Math.abs(hu - streamU(hv)) < clear) hu = streamU(hv) + side * clear
  if (hu < lo || hu > hi) { side = -side; hu = streamU(hv) + side * clear }
  hu = Math.max(lo, Math.min(hi, hu))
  // 타원 둘의 합: 큰 몸 + 개울 반대쪽 판 안쪽으로 비켜선 작은 둔덕 (둘레가 둥글게 일그러져 자연스럽게)
  const inward = top ? 1 : -1
  const hill: Hill = { lobes: [
    { u: hu, v: hv, ru: Ru, rv: Rv },
    { u: hu + side * Math.round(Ru * (0.35 + 0.2 * r('lobeU'))), v: hv + inward * Math.round(Rv * (0.25 + 0.2 * r('lobeV'))), ru: Math.round(Ru * 0.6), rv: Math.round(Rv * 0.7) },
  ] }
  // A connected valley wall runs out to the flank. The stream bed stays level in every season.
  const elevations = new Uint16Array(cells.length)
  for (let u = 0; u < U; u++) for (let v = 0; v < W; v++) {
    const bank = (u-streamU(v))*side
    const bankWidth = Math.max(1,Math.abs(hu-streamU(hv))-F.mixStreamCells)
    const rise = smoothGrade((Math.abs(bank)-F.mixStreamCells)/bankWidth)
    const shoulder = smoothGrade(.92-(v-hv)*inward/(Rv*1.15))
    const sample = mountainSample(side > 0 ? 1-u/U : u/U,top ? v/W : 1-v/W)
    const z = Math.round(1000*rise*(bank > 0 ? .12+.61*shoulder+.27*sample : .08+.43*sample))
    elevations[u*W+v] = z
    if (z >= 720 && get(u,v) === G_PLAIN) set(u,v,G_HIGH)
  }
  // 막지 않을 곳: 두 진영 시작 자리 · 가운데 너른 땅
  const keep = (cu: number, cv: number): boolean => Math.abs(cu - c0.u) < F.mixCampClearCells || Math.abs(cu - c1.u) < F.mixCampClearCells || (Math.abs(cu - mid) < F.mixOpenCells && Math.abs(cv - W / 2) < F.mixOpenCells)
  const blob = (u0: number, v0: number, rad: number, g: Ground): void => {
    for (let cu = u0 - rad; cu <= u0 + rad; cu++) for (let cv = v0 - rad; cv <= v0 + rad; cv++) {
      if ((cu - u0) * (cu - u0) + (cv - v0) * (cv - v0) > rad * rad + rad || get(cu, cv) !== G_PLAIN || keep(cu, cv)) continue
      set(cu, cv, g)
    }
  }
  // 숲 두 덩이: 언덕 반대 옆에 하나 · 진영 사이 다른 쪽에 하나
  const ov = top ? W - F.mixWoodCells - 3 : F.mixWoodCells + 2
  blob(mid + Math.round((r('wood0') * 2 - 1) * F.mixHillRuCells), ov, F.mixWoodCells, G_WOOD)
  blob(mid - Math.round((r('wood1u') * 0.5 + 0.5) * F.mixHillRuCells * (hu > mid ? 1 : -1)), Math.round(W / 2 + (top ? 1 : -1) * W * 0.18), F.mixWoodCells - 1, G_WOOD)
  // 바위 덩이: mixRockCount 개 (작은 막힘)
  // 진 사이 줄(두 진영 폭 안)에 두면 진이 바위 앞에서 서고 맞붙음이 늦어진다(봇 판 길이 85 → 117초) — 바깥 옆 띠(기병 길 안쪽)와 두 진영 뒤에만 둔다
  const half = idiv(F.mvpMapWidthCells, 2), edge = Math.max(2, idiv(W, 2) - half - 1)
  for (let i = 0; i < F.mixRockCount; i++) {
    const back = i % 2 === 1, c = i % 4 < 2 ? c0 : c1
    const u = back ? c.u - c.face * Math.round(F.mixCampClearCells + 4 + 16 * r(`rockU${i}`)) : Math.round(c0.u + (c1.u - c0.u) * (0.25 + 0.5 * r(`rockU${i}`)))
    const v = back ? Math.round(W * (0.2 + 0.6 * r(`rockV${i}`))) : (r(`rockV${i}`) < 0.5 ? edge + 1 : W - edge - 2)
    blob(u, v, back ? 1 + Math.floor(r(`rockR${i}`) * 2) : 1, G_BLOCK)
  }
  // 철 (자리는 철과 상관없이 같다 · 개울 둘레만 바뀐다): 여름 장마 = 개울이 넓고 불었다(여울 말고는 허리까지 차 mvpRainWaterPermille 로 느림 · 막힌 깊은 물로 두면 적 진이 여울 한 곳에 몰려 판이 안 끝났다) · 겨울 = 언 개울(어디로든) · 봄 = 개울가 진흙
  if (season !== undefined && season !== 'autumn') {
    const half = idiv(F.mixStreamCells, 2), wide = season === 'summer' ? F.mixRainStreamCells : 0, mud = season === 'spring' ? F.mixMudCells : 0
    const isFord = (cv: number): boolean => fords.some(fv => cv >= fv && cv < fv + F.mixFordCells)
    for (let cv = 0; cv < W; cv++) {
      const a = streamU(cv) - half, b = a + F.mixStreamCells - 1
      for (let cu = a - (wide >> 1) - mud; cu <= b + wide - (wide >> 1) + mud; cu++) {
        const g = get(cu, cv), band = cu >= a - (wide >> 1) && cu <= b + wide - (wide >> 1)
        if (g === -1 || g === G_HIGH || g === G_BLOCK) continue
        const stream = g === G_SHALLOW || g === G_FORD
        if (season === 'summer' && band) set(cu, cv, isFord(cv) ? G_FORD : G_SHALLOW)
        else if (season === 'winter' && stream) set(cu, cv, G_ICE)
        else if (season === 'spring' && !band && g === G_PLAIN) set(cu, cv, G_MUD)
      }
    }
  }
  const map: FieldMap = { v: 1, u: U, w: W, cells, camps: [c0, c1], pieces: [], rule: 'meet', highOwner: -1, sidestep: true, hills: [hill], deco: [] }
  map.elevations = elevations
  bindElevations(cells,elevations)
  map.deco = mixDeco(map, seed, streamU, fords, season)
  return map
}

/** 들판 소품 자리 (칸 · 소수) — 숲에 나무 · 바위 칸에 바위 · 물가에 갈대 · 여울에 디딤돌 · 언덕에 그루터기·마른 풀 · 들에 풀·꽃 · 진영 뒤에 망루·솟대 */
function mixDeco(map: FieldMap, seed: number, streamU: (cv: number) => number, fords: readonly number[], season?: FieldSeason): Deco[] {
  const F = P.field, U = map.u, W = map.w, out: Deco[] = []
  const h = (k: string): number => roll(seed, 0, `mixd:${k}`)
  const pick = <T,>(xs: readonly T[], k: string): T => xs[Math.floor(h(k) * xs.length) % xs.length]!
  const at = (cu: number, cv: number): number => cu < 0 || cv < 0 || cu >= U || cv >= W ? -1 : map.cells[cu * W + cv]!
  for (let cu = 0; cu < U; cu++) for (let cv = 0; cv < W; cv++) {
    const g = at(cu, cv), key = `${cu}:${cv}`
    if (g === G_WOOD && h(`w${key}`) < 0.42) out.push({ k: pick(['pine', 'pine', 'pine-big', 'pine-small', 'oak', 'tree-autumn'], `wt${key}`), u: cu + h(`wx${key}`), v: cv + h(`wy${key}`) })
    else if (g === G_BLOCK) {
      const lone = at(cu - 1, cv) !== G_BLOCK && at(cu, cv - 1) !== G_BLOCK
      if (lone || h(`b${key}`) < 0.5) out.push({ k: lone ? pick(['rock-big', 'rock-big', 'rock-moss'], `bk${key}`) : pick(['rock', 'rock-small', 'rock-moss'], `bk${key}`), u: cu + 0.5, v: cv + 0.8 })
    } else if (g === G_HIGH && h(`h${key}`) < 0.035) out.push({ k: pick(['stump', 'grass-dry', 'tree-dead', 'grass-dry', 'pebbles'], `hk${key}`), u: cu + h(`hx${key}`), v: cv + h(`hy${key}`) })
    else if (g === G_PLAIN) {
      const wet = (g2: number): boolean => g2 === G_SHALLOW || g2 === G_DEEP || g2 === G_ICE || g2 === G_FORD
      const wetBy = wet(at(cu - 1, cv)) || wet(at(cu + 1, cv))
      if (wetBy && h(`r${key}`) < 0.3) out.push({ k: pick(['reeds', 'cattail', 'reeds-big', 'iris', 'grass'], `rk${key}`), u: cu + h(`rx${key}`), v: cv + h(`ry${key}`) })
      else if (h(`g${key}`) < F.mixGrassPermille / 1000) out.push({ k: pick(['grass-small', 'grass', 'grass-small', 'flowers', 'flower', 'pebbles', 'grass-dry'], `gk${key}`), u: cu + h(`gx${key}`), v: cv + h(`gy${key}`) })
    }
  }
  // 철에만 놓는 소품 (철을 받은 판만 · 이름 열쇠가 달라 다른 소품 자리는 안 밀린다)
  if (season !== undefined) for (let cu = 0; cu < U; cu++) for (let cv = 0; cv < W; cv++) {
    const g = at(cu, cv), key = `${season}:${cu}:${cv}`, x = cu + h(`ex${key}`), y = cv + h(`ey${key}`), p = h(`e${key}`)
    if (season === 'winter' && g === G_PLAIN && p < F.mixGrassPermille / 2000) out.push({ k: p < F.mixGrassPermille / 8000 ? 'snow-big' : 'snow', u: x, v: y })
    else if (season === 'summer' && g === G_PLAIN && p < 0.006) out.push({ k: p < 0.002 ? 'puddle' : p < 0.004 ? 'puddle-small' : 'bush-wet', u: x, v: y })
    else if (season === 'spring' && g === G_MUD && p < 0.12) out.push({ k: p < 0.05 ? 'mud-reeds' : 'mud', u: x, v: y })
    else if (season === 'spring' && g === G_PLAIN && p < 0.002) out.push({ k: 'bush-spring', u: x, v: y })
    else if (season === 'autumn' && g === G_PLAIN && p < 0.008) out.push({ k: pick(['leaf-pile', 'leaves', 'leaves', 'silver-grass'], `ek${key}`), u: x, v: y })
    else if (season === 'autumn' && g === G_WOOD && p < 0.08) out.push({ k: p < 0.05 ? 'maple' : 'maple-bush', u: x, v: y })
  }
  if (season === 'autumn') for (const c of map.camps) for (let i = 0; i < 3; i++) out.push({ k: 'sheaves', u: c.u - c.face * (10 + i * 2), v: c.v + 24 + i * 2 * (c.face > 0 ? 1 : -1) })
  // 여울의 디딤돌: 물이던 줄을 따라
  for (const fv of fords) for (let cv = fv; cv < fv + F.mixFordCells; cv += 2) for (let k = 0; k < F.mixStreamCells; k++) out.push({ k: `step-${1 + Math.floor(h(`s${cv}:${k}`) * 5)}`, u: streamU(cv) + k - (F.mixStreamCells >> 1) + 0.5, v: cv + 0.5 + h(`sy${cv}:${k}`) })
  // 진영 뒤 망루 하나씩 · 우리 쪽에 솟대
  const [c0, c1] = map.camps
  out.push({ k: 'watchtower', u: c0.u - c0.face * 16, v: c0.v - 20 }, { k: 'watchtower', u: c1.u - c1.face * 16, v: c1.v + 20 }, { k: 'sotdae', u: c0.u - c0.face * 12, v: c0.v + 14 })

  return out
}
