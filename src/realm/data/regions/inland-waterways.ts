import type { REdge, RegionId } from '../../types.ts'

export const mahanEstuary: REdge = {
  id: 'h08', a: 'mh-hannaru', b: 'mh-asan', kind: 'sea', coastalEnd: 'mh-asan', tags: [],
}

const river = (id: string, a: string, b: string): REdge => ({ id, a, b, kind: 'sea', waterway: 'river', tags: [] })

const michuholEstuary: REdge = {
  id: 's54', a: 'm-baekje-v', b: 'm-michuhol-cap', kind: 'sea', coastalEnd: 'm-michuhol-cap', tags: [],
}

const HAN_RIVER = [river('s49', 'm-baekje-cap', 'm-baekje-v'), michuholEstuary] as const

const ROUTES: Partial<Record<RegionId, readonly REdge[]>> = {
  tutorial: [river('t02', 'tut-wirye-cap', 'tut-galdae')],
  mahan: [river('h14', 'mh-wirye-cap', 'mh-hannaru')],
  south: HAN_RIVER,
  world: HAN_RIVER,
}

export function inlandWaterways(region: RegionId): readonly REdge[] {
  return ROUTES[region] ?? []
}
