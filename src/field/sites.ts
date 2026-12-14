/**
 * 고을마다 하나뿐인 터 (형 12-14 「같은 마을이라면 수성전할때 지형이 절대 변하면 안되겠지」 · docs/realm/battle-study/57).
 * 터는 고을 이름표와 생김새로만 정한다. 들어온 길·철·씨앗은 받지 않는다 (tests/field/sites.test.ts 가 대조한다).
 * 자리는 벽에서 바깥으로 센 칸(out)과 판 가운데에서 센 줄(row)로 적는다. 지키는 편이 어느 쪽이든 같은 땅이 된다.
 */
import { roll } from '../core/rng.ts'
import { SITE_PLANS } from '../tune/params.ts'
import type { NodeKind, Tag } from '../realm/types.ts'
import { G_BLOCK, G_HIGH, G_MUD, G_PLAIN, type Deco, type FieldMap, type Ground, type Hill } from './types.ts'

export type SiteKind = 'field' | 'mountain' | 'shore'
type Shape = { kind: 'hill' | 'rock' | 'mud'; out: number; row: number; ru: number; rv: number }
export interface SitePlan {
  readonly kind: SiteKind
  /** 문 가운데가 판 가운데에서 벗어난 줄 수 */
  readonly gate: number
  /** 벽에 난 샛길 [처음, 끝) · 판 가운데에서 센 줄 */
  readonly passes: readonly (readonly [number, number])[]
  readonly shapes: readonly Shape[]
}
export interface Site { readonly id: string; readonly kind: NodeKind; readonly tags: readonly Tag[] }

/** 지은 것(목책·해자·토성)은 보지 않는다. 지었다고 땅이 바뀌면 안 된다. */
export function siteKind(site: Site): SiteKind {
  if (site.kind === 'fort' || site.kind === 'ironMine' || site.tags.includes('high')) return 'mountain'
  if (site.kind === 'port' || site.tags.includes('reeds') || site.tags.includes('shallows')) return 'shore'
  return 'field'
}

export function sitePlan(site: Site): SitePlan {
  const kind = siteKind(site)
  const plan = SITE_PLANS[kind]
  // 같은 들이라도 고을마다 언덕이 문의 이쪽이거나 저쪽이다
  const turned = roll(57, 0, `site:${site.id}`) < .5
  if (!turned) return { kind, ...plan }
  return {
    kind,
    gate: -plan.gate,
    passes: plan.passes.map(([a, b]) => [-b, -a] as const).sort((a, b) => a[0] - b[0]),
    shapes: plan.shapes.map(s => ({ ...s, row: -s.row })),
  }
}

const GROUND: Record<Shape['kind'], Ground> = { hill: G_HIGH, rock: G_BLOCK, mud: G_MUD }
const ROCKS = ['rock-big', 'rock-moss', 'rock'] as const

/** 벽 바깥에 언덕·바위·갯벌을 놓는다. 벽과 문, 해자, 강은 덮지 않는다. */
export function layShapes(map: FieldMap, plan: SitePlan, wall: number, face: 1 | -1): void {
  const middle = Math.floor(map.w / 2)
  const hills: Hill[] = [...(map.hills ?? [])], deco: Deco[] = [...(map.deco ?? [])]
  for (const shape of plan.shapes) {
    const u = wall + face * shape.out, v = middle + shape.row
    for (let x = Math.ceil(u - shape.ru); x <= u + shape.ru; x++) for (let y = Math.ceil(v - shape.rv); y <= v + shape.rv; y++) {
      const du = (x - u) / shape.ru, dv = (y - v) / shape.rv
      if (du * du + dv * dv > 1 || map.cells[x * map.w + y] !== G_PLAIN) continue
      map.cells[x * map.w + y] = GROUND[shape.kind]
      const h = roll(x, y, `shape:${shape.kind}`)
      if (shape.kind === 'rock' && (h < .4 || (x === u && y === v))) deco.push({ k: ROCKS[Math.floor(h * 7) % ROCKS.length]!, u: x + .5, v: y + .8 })
      if (shape.kind === 'mud' && h < .07) deco.push({ k: h < .04 ? 'reeds' : 'cattail', u: x + .5, v: y + .8 })
    }
    if (shape.kind === 'hill') hills.push({ lobes: [{ u, v, ru: shape.ru, rv: shape.rv }] })
  }
  map.deco = deco
  if (plan.shapes.length) map.siteTerrain = true // 미리 그린 성 그림 한 장 대신 칸의 땅을 그린다 (viewRead)
  if (hills.length) map.hills = hills
  if (plan.shapes.some(s => s.kind === 'rock')) map.sidestep = true
}
