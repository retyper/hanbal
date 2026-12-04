import { FIELD_BENDS } from './field-bends.generated.ts'
import type { REdge, RegionId } from '../../types.ts'

/** Tactical bend or ford offset, measured from the campaign route toward its target. */
export function approachBend(region: RegionId, edge: REdge, target: string): number {
  return (FIELD_BENDS[region]?.[edge.id] ?? 0) * (target===edge.a?-1:1)
}
