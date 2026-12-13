/** KO art shared by the raid, duel and motion gallery. The ordinary sheet remains the fallback. */
const actors = new Set(['ara', 'haebi', 'sori', 'haesol', 'jumong', 'base-g-38-chopal-palmae', 'gaon', 'malgalgi'])
const doubleDensity = new Set(['malgalgi', 'aw1-malgalgi', 'soseono', 'aw1-soseono'])
const malgalgiRecovery = new Set(['malgalgi', 'aw1-malgalgi'])
const soseonoForms = new Set(['soseono', 'aw1-soseono'])
const slinger = 'base-g-38-chopal-palmae'
const width = 240, height = 224, columns = 4, root = 120, foot = 204
const fall = [100, 101, 102, 103, 104, 105, 106, 107] as const
const hit = [108, 109, 110] as const

export const representativeReactionFile = (sprite: string) => (actors.has(sprite) || doubleDensity.has(sprite)) ? 'raid/reaction-' + sprite + '.png' : undefined
export const representativeFall = (sprite: string): readonly number[] | undefined => representativeReactionFile(sprite) ? fall : undefined
export const representativeHit = (sprite: string): readonly number[] | undefined => sprite === slinger || soseonoForms.has(sprite) ? hit : undefined
export const representativeGuard = (sprite: string) => soseonoForms.has(sprite) ? 111 : undefined
export const isRepresentativeFall = (cells: readonly number[]) => cells.length === fall.length && cells[0] === fall[0]

export function representativeHitCell(cells: readonly number[], time: number, span: number): number {
  const p = time / Math.max(span, Number.EPSILON)
  return cells[p < .25 ? 0 : p < .62 ? 1 : 2]!
}

export function representativeReactionPlate(sprite: string, cel: number) {
  const source = representativeReactionFile(sprite)
  const recovery = malgalgiRecovery.has(sprite) && cel >= 34 && cel <= 37
  const index = recovery ? fall.length + cel - 34 : cel - fall[0]
  const guard = representativeGuard(sprite)
  const count = fall.length + (representativeHit(sprite)?.length ?? 0) + (guard === undefined ? 0 : 1)
  if (!source || (!recovery && (index < 0 || index >= count))) return undefined
  const density = doubleDensity.has(sprite) ? 2 : 1
  const sampleWidth = width * density, sampleHeight = height * density
  return {
    source,
    crop: [(index % columns) * sampleWidth, Math.floor(index / columns) * sampleHeight, sampleWidth, sampleHeight] as const,
    rect: [-root, -foot, width, height] as const,
  }
}
