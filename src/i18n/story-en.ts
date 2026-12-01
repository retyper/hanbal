/**
 * 영어 화면의 싸움 끝 한 줄(prose.endStory)과 회유·등용 보고 몇 줄 — 예고편에 찍히는 것만(12-01 예고편 화면 카드).
 * 한국어는 prose.ts 그대로 · 영어 화면에서만 화면(ui/realm)이 이 함수를 먼저 부른다(null 이면 한국어 틀 그대로).
 * 사람을 he/him 으로 부르지 않는다(이름 · 주어 없는 꼴) — docs/realm/I18N-GLOSSARY.md §8.
 */
import type { Realm, ReportLine } from '../realm/types.ts'
import { endStory, groupLabel, type StoryCtx } from '../realm/data/prose.ts'
import { groupOf } from '../realm/tactics.ts'
import type { UnitKind } from '../realm/battle.ts'
import { P } from '../tune/params.ts'
import { lang } from './lang.ts'
import { t } from './index.ts'
import { nm, rn } from './roman.ts'

type Battle = Extract<ReportLine, { kind: 'battle' }>

const ix = (s: 'a' | 'd'): 0 | 1 => (s === 'a' ? 0 : 1)
const opp = (s: 'a' | 'd'): 'a' | 'd' => (s === 'a' ? 'd' : 'a')
const men = (n: number): string => Math.round(n).toLocaleString('en-US')
/** 쪽을 부르는 말 — 「우리」 · 「적」 (그 밖은 이름) */
const side = (s: string): { who: string; army: string } => s === '우리' ? { who: 'we', army: 'our troops' } : s === '적' ? { who: 'the enemy', army: 'enemy troops' } : { who: nm(s), army: `${nm(s)} troops` }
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
      return `${h != null ? nm(h) : `The ${L.who === 'we' ? 'our' : L.who} hero`} was captured, and ${L.army} scattered with no one to lead them.`
    }
    case 'men': return `${cap(L.army)} fell from ${men(c.men0[ix(loser)])} to ${men(now(loser))} and could hold no longer.`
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
      return worst !== null ? `When the ${groupLabel(g0, worst)} broke, ${L.army} lost heart and fled.` : `${cap(L.army)} lost heart and fled.`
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

/** 영어 화면의 회유·등용·고을지기 보고 줄 — 맞는 줄이 아니면 null (prose.reportText 그대로) */
export function reportEn(before: Realm, after: Realm, line: ReportLine, viewer: string): string | null {
  if (lang() !== 'en') return null
  const hero = (id: string | null | undefined): string => (id == null ? '?' : nm(after.heroes[id]?.name ?? before.heroes[id]?.name ?? '?'))
  switch (line.kind) {
    case 'persuade': {
      if (line.faction !== viewer) return null
      const h = hero(line.hero)
      const by = line.by != null ? hero(line.by) : undefined
      const d = Math.abs(line.d ?? 0).toFixed(1)
      if (line.step === 'drop') return t('rpt.wooDrop', { name: h, d }) + (by !== undefined ? ` (${by})` : '')
      if (line.step === 'talk') {
        const how = line.broke === true ? t('rpt.wooBroke') : (line.d ?? 0) > 0 ? t('rpt.wooUp', { d }) : (line.d ?? 0) < 0 ? t('rpt.wooDown', { d }) : t('rpt.wooSame')
        return `${by !== undefined ? t('rpt.wooTalkBy', { by, name: h }) : t('rpt.wooTalk', { name: h })} ${how}`
      }
      return line.step === 'waver' ? t('rpt.wooWaver', { name: h }) : t('rpt.wooRefuse', { name: h })
    }
    case 'recruit': {
      if (line.faction !== viewer) return null
      const h = hero(line.hero)
      const by = line.by != null ? hero(line.by) : undefined
      if (line.how === 'persuade' && line.talk === true && by !== undefined) return t('rpt.joinTalk', { name: h, by })
      return line.how === 'persuade' ? t('rpt.joinWoo', { name: h }) : t('rpt.join', { name: h })
    }
    case 'chancellor': {
      if (line.faction !== viewer || line.army !== undefined || line.node === undefined) return null
      const who = hero(line.hero), at = rn(after.nodes[line.node]?.name ?? line.node)
      return line.far === true ? t('rpt.govFar', { name: who, node: at, n: P.realm.escortMen }) : t('rpt.govHere', { name: who, node: at })
    }
    default: return null
  }
}
