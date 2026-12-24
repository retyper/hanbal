/**
 * 영어 화면의 싸움 끝 한 줄(prose.endStory). 한국어는 prose.ts 그대로 · 달마다의 보고 줄은 report-en.ts · 합마다의 이야기는 round-en.ts.
 * 사람을 he/him 으로 부르지 않는다(이름 · 주어 없는 꼴) — docs/realm/I18N-GLOSSARY.md §8.
 */
import type { ReportLine } from '../realm/types.ts'
import { endStory, groupLabel, type StoryCtx } from '../realm/data/prose.ts'
import { groupOf } from '../realm/tactics.ts'
import type { UnitKind } from '../realm/battle.ts'
import { lang } from './lang.ts'
import { menN } from './heads.ts'
import { rn as nm } from './roman.ts'

type Battle = Extract<ReportLine, { kind: 'battle' }>

const ix = (s: 'a' | 'd'): 0 | 1 => (s === 'a' ? 0 : 1)
const opp = (s: 'a' | 'd'): 'a' | 'd' => (s === 'a' ? 'd' : 'a')
/** 쪽을 부르는 말 — 「우리」 · 「적」 (그 밖은 이름) */
const side = (s: string): { who: string; army: string; hero: string } => s === '우리' ? { who: 'we', army: 'our troops', hero: 'Our hero' } : s === '적' ? { who: 'the enemy', army: 'enemy troops', hero: 'The enemy hero' } : { who: nm(s), army: `${nm(s)} troops`, hero: `The ${nm(s)} hero` }
const cap = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1)

type EndLog = Pick<Battle, 'outcome' | 'endWhy' | 'rounds'> & Partial<Pick<Battle, 'clock' | 'dusk'>>

/** 싸움이 끝난 까닭 한 줄 — 영어 화면이면 영어, 아니면 prose.endStory 그대로 */
export function endStoryL(l: EndLog, c: StoryCtx): string {
  return lang() === 'en' ? endStoryEn(l, c) : endStory(l, c)
}

function endStoryEn(l: EndLog, c: StoryCtx): string {
  const rds = l.rounds ?? []
  const last = rds[rds.length - 1]
  const atkLost = l.outcome === 'lose' || l.outcome === 'routed'
  let loser: 'a' | 'd' = atkLost ? 'a' : 'd'
  if (l.endWhy === 'retreat' && last?.by !== undefined) loser = last.by
  const night = l.clock?.night === true
  const over = l.clock !== undefined && rds.length > l.clock.slots
  const dusk = l.dusk?.[l.dusk.length - 1]
  if (l.endWhy === 'withdraw' && dusk !== undefined && (dusk.a === 'retreat') !== (dusk.d === 'retreat')) loser = dusk.a === 'retreat' ? 'a' : 'd'
  const when = night ? (over ? 'When the sun rose high' : 'At dawn') : over ? 'Deep into the night' : 'At sunset'
  const w = opp(loser)
  const L = side(c.side[ix(loser)])
  const now = (s: 'a' | 'd'): number => Math.round(c.men0[ix(s)] * (last === undefined ? 1 : s === 'a' ? last.na : last.nd))
  const drawLine = l.clock === undefined ? 'Neither side broke, and both pulled back as night fell.' : `Neither side broke. ${when}, both made camp with no winner.`
  switch (l.endWhy) {
    case 'captured': {
      const h = c.hero[ix(loser)]
      return `${h != null ? nm(h) : L.hero} was captured, and ${L.army} scattered with no one to lead them.`
    }
    case 'men': return `${cap(L.army)} fell from ${menN(c.men0[ix(loser)])} to ${menN(now(loser))} and could hold no longer.`
    case 'morale': {
      const g0 = c.mix[ix(loser)]
      const ga = last === undefined ? undefined : loser === 'a' ? last.ga : last.gd
      let worst: 'front' | 'bows' | 'horse' | null = null
      let wf = 1
      for (const g of ['front', 'bows', 'horse'] as const) {
        let n0 = 0
        for (const k of Object.keys(g0) as UnitKind[]) if (groupOf(k) === g) n0 += g0[k] ?? 0
        if (n0 <= 0 || ga?.[g] === undefined) continue
        const f = ga[g]! / n0
        if (f < wf) { wf = f; worst = g }
      }
      return worst !== null ? `When the ${groupLabel(g0, worst).toLowerCase().replace('·', ' and ')} broke, ${L.army} lost heart and fled.` : `${cap(L.army)} lost heart and fled.`
    }
    case 'retreat': return `${cap(L.who)} beat the gong and pulled back before losing more.`
    case 'withdraw':
      if (l.outcome === 'draw') return `${when}, both sides broke camp and withdrew.`
      return night ? `${when}, ${L.who} gave up and withdrew.` : `${when}, ${L.who} slipped away under cover of dark.`
    case 'draw': return drawLine
    default: {
      if (l.outcome === 'draw') return drawLine
      const till = l.clock === undefined ? 'to the end' : night ? (over ? 'until the sun was high' : 'until dawn') : over ? 'late into the night' : 'until sunset'
      const W = side(c.side[ix(w)])
      return `They fought ${till}, and ${W.who} held the field with more troops standing.`
    }
  }
}
