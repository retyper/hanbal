/**
 * 군대 판의 철제 강화 — 병졸이 지금 모습과 강화 뒤 모습으로 나란히 서고, 군대를 한 번에 올리는 큰 단추 하나 (형 12-25 「너무 밋밋하고 찾기 어려운데다가 … 이게 업그레이드야?」).
 * 그림은 지도의 병졸 띠(map-unit.mapSquad)를 그대로 쓴다. 판을 읽기만 한다 — 누름은 app 의 `arm`.
 */
import type { Equip, UnitKind } from '../../realm/battle.ts'
import { soldierArt } from '../../realm/data/iron-art.ts'
import { kitLines, raiseAll } from '../../realm/kit.ts'
import type { Army } from '../../realm/types.ts'
import { mapSquad } from './map-unit.ts'

/** 서 있는 병졸 하나 — 숨 쉬는 네 칸을 돈다 */
export function armSoldier(kind: UnitKind, clad: boolean, art: string, cls = ''): string {
  const a: Army = { id: '', faction: '', hero: null, mix: { [kind]: 1 }, equip: clad ? 'iron' : 'stone', morale: 1, at: '', march: null }
  const s = mapSquad([kind], undefined, art, true, a)[0]!
  const wide = 'r' in s && s.r !== undefined ? s.ar * s.r : s.ar
  return `<i class="armsol${cls !== '' ? ` ${cls}` : ''}"><b style="aspect-ratio:${wide.toFixed(3)};background-image:url('${s.src}')"></b></i>`
}
/** 말을 탄 병종 — 자리를 넓게 */
const WIDE: ReadonlySet<UnitKind> = new Set(['horse', 'scout'])
/** 철갑을 입은 병졸 한 칸 (완성 장면) — 말은 자리를 넓게 */
export const armFig = (kind: UnitKind, art: string): string => `<span class="armfig${WIDE.has(kind) ? ' armwide' : ''}">${armSoldier(kind, true, art)}</span>`
/** 철갑 그림이 따로 있는 병종인가 (없으면 투구 표로 알린다) */
const drawn = (kind: UnitKind): boolean => { const key = kind === 'boat' ? 'marine' : kind; return soldierArt(key, true) !== key } // 수군은 걸어 싸우는 그림(marine)
const best = (rows: ReadonlyArray<{ tier: Equip; n: number }>): Equip => rows.reduce((x, y) => (y.n >= x.n ? y : x)).tier
const clad = (t: Equip): boolean => t === 'iron' || t === 'ringSword'

/** 군대를 `to` 로 올린 사본 */
export function raised(a: Army, to: Equip): Army {
  const b: Army = { ...a, mix: { ...a.mix } }
  raiseAll(b, to)
  return b
}

export interface ArmKit {
  readonly art: string
  readonly unit: (k: UnitKind) => string
  readonly men: (n: number) => string
  /** 병종이 그 단계에서 드는 것 (쇠날 창 · 뼈촉 화살) */
  readonly gear: (k: UnitKind, e: Equip) => string
  /** 단계 표 그림 (쇠날 = 창날 · 철갑 = 투구) */
  readonly badge: (e: Equip) => string
}

/** 한 줄로 선 군대 — 병종마다 하나씩, 저마다 가장 많은 무장의 모습으로 */
function rank(a: Army, k: ArmKit, cls: string): string {
  const rows = Object.values(kitLines(a)) as Array<Array<{ tier: Equip; n: number }>>
  const kinds = Object.keys(kitLines(a)) as UnitKind[]
  return `<span class="armrank ${cls}${kinds.length > 3 ? ' armmany' : ''}" style="--n:${kinds.length}">${kinds.map((kind, i) => { const t = best(rows[i]!); return `<span class="armfig${WIDE.has(kind) ? ' armwide' : ''}">${armSoldier(kind, clad(t), k.art)}${clad(t) && drawn(kind) ? '' : k.badge(t)}</span>` }).join('')}</span>`
}
/** 지금 선 군대 ▶ 강화 뒤의 군대, 그 밑에 병종마다 몇 명이 무엇을 들었나. `to` 가 없으면 지금 모습만 */
export function armRows(a: Army, to: Equip | null, k: ArmKit): string {
  const chips = (Object.entries(kitLines(a)) as Array<[UnitKind, Array<{ tier: Equip; n: number }>]>).map(([kind, rows]) => {
    const n = rows.reduce((s, x) => s + x.n, 0)
    const tip = `${k.unit(kind)}: ${rows.slice().reverse().map((x) => `${k.gear(kind, x.tier)} ${k.men(x.n)}`).join(' · ')}`
    return `<span class="armchip" data-tip="${tip}">${k.unit(kind)} <b>${k.men(n)}</b>${k.badge(best(rows))}</span>`
  }).join('')
  return `<div class="armrow">${rank(a, k, 'armold')}${to !== null ? `<u class="armto">▶</u>${rank(raised(a, to), k, 'armnew')}` : ''}</div><div class="armchips">${chips}</div>`
}

export const ARMORY_CSS = `
.ap .tabs img.armdot { position: absolute; top: 1px; left: 1px; width: 21px; height: 21px; object-fit: contain; filter: drop-shadow(0 0 2px #ffd88a) drop-shadow(0 0 2px #ffd88a); animation: armdot 1.2s ease-in-out 3; pointer-events: none; }
@keyframes armdot { 50% { transform: scale(1.3); } }
.ap .armrow { display: flex; align-items: flex-end; justify-content: center; gap: 2px; margin: 4px 0 2px; }
.ap .armrank { flex: 0 1 calc(var(--n) * 54px); min-width: 0; display: flex; height: 70px; align-items: flex-end; } .ap .armrank > .armfig { flex: 1 1 0; min-width: 0; } .ap .armrank > .armwide { flex-grow: 2.3; } .ap .armrow { padding-right: 8px; } .ap .armrow .armto { margin: 0 7px; } .ap .armmany { height: 56px; } .ap .armmany > .armfig { height: 50px; }
.ap .armfig { position: relative; display: block; width: 50px; height: 64px; }
.ap .armto { font-size: 20px; align-self: center; flex: none; text-decoration: none; color: var(--gold); }
.ap .armchips { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 12px; font-size: 12.5px; color: #c8c0b0; } .ap .armchip { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; } .ap .armchip b { color: #f0e4c8; } .ap .armchip img { width: 17px; height: 17px; object-fit: contain; }
.ap .armsol { position: absolute; inset: 0; overflow: visible; display: block; }
.ap .armsol > b { position: absolute; bottom: 0; left: 50%; height: 100%; transform: translateX(-50%); background-size: 2000% 100%; background-repeat: no-repeat; animation: armidle .9s steps(1) infinite; }
@keyframes armidle { 0% { background-position: 0 0; } 25% { background-position: calc(100% / 19) 0; } 50% { background-position: calc(200% / 19) 0; } 75% { background-position: calc(300% / 19) 0; } }
.ap .armfig > img { position: absolute; right: -4px; bottom: -2px; width: 22px; height: 22px; object-fit: contain; filter: drop-shadow(0 1px 2px #000); }
.ap .armnew .armsol { filter: drop-shadow(0 0 5px #ffd88a88); }
.ap .btn.wide.armgo { padding: 5px 8px; } .ap .armgo { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; justify-content: center; margin-top: 6px; min-height: 44px; }
.ap .armgo .armpow { white-space: nowrap; } .ap .armgo .armpow b { color: #fff; } .ap .armgo img.ic { width: 26px; height: 26px; }
.ap .armset { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 6px; color: #ffe7ad; font-size: 14px; } .ap .armset > span { display: flex; flex-direction: column; } .ap .armset .btn { margin-left: auto; flex: none; min-height: 40px; }
.ap .armjust .armnew .armsol > b { animation: armidle .9s steps(1) infinite, armhit .55s cubic-bezier(.2, 1.6, .4, 1) both; }
@keyframes armhit { 0% { filter: brightness(4) saturate(0); transform: translateX(-50%) scale(1.5); } 35% { filter: brightness(2.2); transform: translateX(-50%) scale(.92); } 100% { filter: none; transform: translateX(-50%) scale(1); } }
.ap p.tip > img.rci { width: 24px; height: 24px; vertical-align: middle; margin-right: 4px; }
@media (prefers-reduced-motion: reduce) { .ap .armsol > b, .ap .armjust .armnew .armsol > b { animation: none; } }
`
