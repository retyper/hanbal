import { deltaE, inkOn, luminance, rgbOf, nationKit, type NationKit } from '../ui/realm/kitcolor.ts'
import { P } from '../tune/params.ts'

type Nations = readonly [string | null, string | null]
type Kits = readonly [NationKit, NationKit]
interface BattleRealm {
  player: string
  nodes: Record<string, { owner: string | null }>
  armies?: Record<string, { faction: string; march: { from: string; to: string } | null }>
}

// The practice commanders Ara and Bakdal belong to Anya and Bullae respectively.
const practiceNations: Nations = ['anya', 'bullae']

export function battleNations(realm: BattleRealm | null, site: string | null, from: string | null, defending: boolean): Nations {
  if (!site || !realm) return practiceNations
  if (!defending) return [realm.player, realm.nodes[site]?.owner ?? null]
  const invader = Object.values(realm.armies ?? {}).find(a => a.faction !== realm.player &&
    a.march?.to === site && (!from || a.march.from === from))
  const owner = from ? realm.nodes[from]?.owner : null
  return [realm.player, invader?.faction ?? (owner === realm.player ? null : owner) ?? null]
}

/** 국기는 유지하고 어두운 전투복의 사기 막대만 밝힌다. 바탕 #111511과 4.5:1 이상. */
export function moraleFill(color: string): string {
  const min = 4.5 * (luminance('#111511') + 0.05) - 0.05
  if (luminance(color) >= min) return color
  const rgb = rgbOf(color)
  for (let step = 1; step <= 20; step++) {
    const tint = '#' + rgb.map(v => Math.round(v + (255 - v) * step / 20).toString(16).padStart(2, '0')).join('')
    if (luminance(tint) >= min) return tint
  }
  return '#ffffff'
}

function reverse(kit: NationKit): NationKit {
  return { c: kit.c2, c2: kit.c, ink: inkOn(kit.c2) }
}

export function battleColors(nations: Nations): Kits {
  const a = nationKit(nations[0]), b = nationKit(nations[1])
  // Keep both home strips whenever they read clearly at the size of a soldier.
  // Prefer changing the visiting strip, then try the home alternate if necessary.
  const choices: Kits[] = [[a,b], [a,reverse(b)], [reverse(a),b], [reverse(a),reverse(b)]]
  let best = choices[0]!, furthest = 0
  for (const pair of choices) {
    const distance = deltaE(pair[0].c, pair[1].c)
    if (distance >= Math.max(P.realm.kitMainFar, P.realm.kitSecondFar)) return pair
    if (distance > furthest) { best = pair; furthest = distance }
  }
  return best
}

// A field page owns a single matchup. Configure before the first sprite is baked.
export let fieldNations = practiceNations
export let fieldKits = battleColors(practiceNations)
export let sideColors: readonly [string, string] = [fieldKits[0].c, fieldKits[1].c]
export function setFieldNations(nations: Nations): void {
  fieldNations = nations
  fieldKits = battleColors(nations)
  sideColors = [fieldKits[0].c, fieldKits[1].c]
}
