/**
 * 영어 화면의 보고 줄 전부 (12-24) — 달마다 뜨는 소식 · 소문 · 풍습 · 사건 카드 결과. 한국어는 realm/data/prose.ts reportText 그대로.
 * 종류를 빠뜨리면 타입 검사가 막는다(default 없음). 한글이 새는지는 tools/i18n-play.ts · tests/realm/report-en.test.ts 가 본다.
 * 낱말은 docs/realm/I18N-GLOSSARY.md · 사람을 he/him 으로 부르지 않는다 · 긴 줄표 금지.
 */
import type { Ask, PlotOp, Realm, ReportLine, Why } from '../realm/types.ts'
import type { Outcome } from '../realm/battle.ts'
import { dateLabel, exposedOf, fieldName, goodsLine, raidNewsLines, arriveWhen, seasonLabel, spanLabel, trapList, turnsLabel, turnWord } from '../realm/data/prose.ts'
import { RAID_KINDS, cardInfo, specOfLine } from '../realm/data/cards.ts'
import { DESTS } from '../realm/data/dests.ts'
import { HERO_POOL } from '../realm/data/heroes-pool.ts'
import { RELIC } from '../realm/data/relics.ts'
import { WORKS } from '../realm/works.ts'
import { WONDERS, wonderEffect, wonderRace, wonderWorkOf } from '../realm/wonders.ts'
import { knows } from '../realm/discovery.ts'
import { ascendNeed, hasTrait } from '../realm/heroes.ts'
import { hasAwakeningTrial } from '../realm/trial-rules.ts'
import { monthly, yearOf } from '../realm/calendar.ts'
import { P } from '../tune/params.ts'
import { homesN, menN } from './heads.ts'
import { t } from './index.ts'
import { enName, type NameNs } from './names.ts'
import { rn } from './roman.ts'

type Line<K extends ReportLine['kind']> = Extract<ReportLine, { kind: K }>

export const capEn = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1)
const low = (x: string): string => x.charAt(0).toLowerCase() + x.slice(1)
const name = (ns: NameNs, key: string | number): string => enName(ns, String(key)) ?? '?'
/** 글 가운데 오는 병종 — 수군은 셀 수 있는 말로 */
export const unitsEn = (key: string): string => key === 'boat' ? 'navy troops' : low(name('unit', key))
const signed = (n: number): string => (n > 0 ? `+${n}` : String(n))
const list = (xs: readonly string[]): string => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`
const BOWS = ['short bow', 'Maek bow', 'horn bow', 'divine bow'] as const
const mix = (m: Readonly<Partial<Record<string, number>>>): number => Object.values(m).reduce<number>((s, v) => s + (v ?? 0), 0)

/** 「the Baekje army under Haesol」 — 장수 없는 군대는 사람 수로 가른다 */
function army(r: Realm, id: string): string {
  const a = r.armies[id]
  if (a === undefined) return 'a scattered army'
  const f = rn(r.factions[a.faction]?.name ?? '?')
  const h = a.hero !== null ? r.heroes[a.hero] : undefined
  return h !== undefined ? `the ${f} army under ${rn(h.name)}` : `the ${f} army of ${menN(mix(a.mix))}`
}

const OUTCOME: Record<Outcome, string> = {
  rout: 'won a crushing victory', win: 'won', draw: 'pulled back after an even fight', lose: 'lost', routed: 'was crushed',
}
const UPSET = 0.35

const PLOT_OK: Record<PlotOp, (target: string, where: string, other: string, r: Realm) => string> = {
  rumor: (x) => `Rumors spread through the ${x} camp and morale fell.`,
  sow: (x, _w, o) => `${x} and ${o} have fallen out.`,
  bribe: (_x, w, _o, r) => `The militia of ${w} will not turn out for ${spanLabel(r, P.realm.plotBribeSeasons)}.`,
  burn: (x) => `The granary of ${x} went up in flames.`,
  spy: (_x, w, _o, r) => `A spy is in place in ${w}. We can see its strength for ${spanLabel(r, P.realm.plotSpySeasons)}.`,
  assassin: (x) => `An assassin's arrow flew into the ${x} camp.`,
  rescue: (x) => `Our hero was freed from the prison of ${x}.`,
}
const PLOT_NO: Record<PlotOp, (target: string, where: string, other: string) => string> = {
  rumor: (x) => `We tried to spread rumors in the ${x} camp, but no one believed them. Morale is unchanged.`,
  sow: (x, _w, o) => `We tried to turn ${x} and ${o} against each other, but neither believed us.`,
  bribe: (_x, w) => `We tried to bribe the militia of ${w}, but they refused. They will still fight.`,
  burn: (x) => `We tried to burn the granary of ${x}, but it was too well guarded to reach.`,
  spy: (_x, w) => `We tried to place a spy in ${w}, but they could not blend in. Its strength is still hidden.`,
  assassin: (x) => `We sent an assassin into the ${x} camp, but there was no chance to take the shot.`,
  rescue: (x) => `We sent people to the prison of ${x}, but they could not get past the guards.`,
}

/** 속셈의 까닭 — them 은 「우리」 또는 나라 이름 (prose.whyLine 과 같은 받음) */
export function whyEn(why: Why | undefined, aboutKo: string, themKo: string): string {
  const about = rn(aboutKo)
  const us = themKo === '우리'
  const them = us ? 'us' : rn(themKo)
  switch (why) {
    case undefined: return ''
    case 'losing': return 'They are losing the war.'
    case 'fronts': return `They are fighting too many nations at once.${about !== '' ? ` They want to focus on ${about}.` : ''}`
    case 'hungry': return 'They are out of grain and cannot keep fighting.'
    case 'leader': return `${about} has grown too strong. They think it will win unless others stand together.`
    case 'commonFoe': return `Both are at war with ${about}.`
    case 'favor': return 'Relations have grown warm.'
    case 'weak': return `They fear ${us ? 'our' : `${them}'s`} strength.`
    case 'strong': return 'They trust in their own strength.'
    case 'surplus': return 'They want to trade what they have spare for what they lack.'
    case 'ally': return 'They are counting on their ally.'
    case 'tooBig': return `They think ${us ? 'we have' : `${them} has`} grown too strong and will win if left alone.`
    case 'prey': return `They see ${them} as easy prey.`
    case 'between': return 'They are playing two great nations against each other.'
  }
}

/** 남의 나라가 걸어온 청 — prose.askLine 의 영어 */
export function askEn(a: Ask, fromKo: string, placeKo: string, span: string): string {
  const from = rn(fromKo), place = rn(placeKo)
  switch (a.kind) {
    case 'truce': return `${from} offers a truce: no attacks on each other, and the markets open.`
    case 'alliance': return `${from} offers an alliance against a common enemy.`
    case 'trade': return `${from} offers ${goodsLine(a.give)} for ${goodsLine(a.take)}.`
    case 'tribute': return `${from} bows and offers ${goodsLine(a.give)} as tribute.`
    case 'demand': return `${from} demands ${goodsLine(a.take)}. Refuse, and it means war.`
    case 'joint': return `${from} asks us to strike ${place !== '' ? `${place} ` : ''}together within ${span}. If we accept, we must attack too. Breaking the promise badly sours relations.`
    case 'aid': return `Our ally ${from} asks for ${goodsLine(a.take)}. Refusing will disappoint them.`
  }
}

const touches = (r: Realm, node: string, viewer: string): boolean =>
  Object.values(r.edges).some((e) => (e.a === node && r.nodes[e.b]?.owner === viewer) || (e.b === node && r.nodes[e.a]?.owner === viewer))

/** 보고 한 줄 — 안 보이는 줄이면 null (한국어로 떨어지지 않는다) */
export function reportEnAll(before: Realm, after: Realm, line: ReportLine, viewer: string): string | null {
  const A = (id: string): string => army(before.armies[id] !== undefined ? before : after, id)
  const F = (id: string | undefined): string => rn(id !== undefined ? after.factions[id]?.name ?? '?' : '?')
  const N = (id: string): string => rn(after.nodes[id]?.name ?? id)
  const W = (id: string): string => rn((before.nodes[id] ?? after.nodes[id])?.name ?? id) // 주인이 바뀌던 때의 이름 (prose.reportText 의 was)
  const H = (id: string | null | undefined, or = 'a hero'): string => { const h = id != null ? after.heroes[id] ?? before.heroes[id] : undefined; return h !== undefined ? rn(h.name) : or }
  const oursNow = (id: string): boolean => (after.armies[id] ?? before.armies[id])?.faction === viewer
  const oursWas = (id: string): boolean => before.armies[id]?.faction === viewer
  const mineHero = (id: string): boolean => after.heroes[id]?.faction === viewer
  const word = turnWord(after)

  switch (line.kind) {
    case 'scout': return line.faction === viewer ? t(line.detected ? 'rpt.scoutSeen' : 'rpt.scout', { node: N(line.node) }) : null
    case 'blocked': {
      if (!oursWas(line.army)) return null
      const why = line.why === 'winterPass' ? 'Snow has closed the pass' : 'Summer rains have closed the ford'
      if (line.lost === undefined) return `${why}. ${capEn(A(line.army))} could not set out.`
      return line.why === 'winterPass'
        ? `${capEn(A(line.army))} is crossing a snowbound pass. ${menN(line.lost)} troops froze, and it will take one more ${word}.`
        : `${capEn(A(line.army))} is crossing a swollen ford. ${menN(line.lost)} troops were swept away, and it will take one more ${word}.`
    }
    case 'hungry':
      if (!oursNow(line.army)) return null
      return `${capEn(A(line.army))} ${line.node !== undefined ? `could not refill its rations at ${N(line.node)}.` : 'has no local supply and ran out of rations.'}`
        + (line.lost > 0 ? ` ${menN(line.lost)} troops deserted.` : '')
        + (line.morale !== undefined ? (line.morale < 0 ? ` Morale ${line.morale}%.` : '') : ' Morale fell.')
    case 'scatter': {
      const ours = line.faction === viewer
      if (!ours && line.by !== viewer) return null
      const a = capEn(A(line.army))
      if (!line.wiped) return `${a} lost ${menN(line.lost)} more troops as it fell back.`
      if (!line.cut) return `${a} was beaten, and its last ${menN(line.lost)} troops scattered.`
      const h = line.hero !== undefined ? H(line.hero) : null
      const fate = h === null ? '' : line.fate === 'captive' ? (ours ? ` ${h} was captured by ${F(line.by)}.` : ` We captured its hero, ${h}.`) : ` ${h} got away wounded.`
      return `${a} had nowhere to retreat, and all ${menN(line.lost)} troops scattered.${fate}`
    }
    case 'beaten':
      return line.faction === viewer ? null
        : `Rumor: ${F(line.faction)} has pulled back its troops after a string of defeats. No new attacks from them for ${turnsLabel(after, Math.max(1, line.until - after.season + 1))}.`
    case 'arrive': return oursNow(line.army) ? `${capEn(A(line.army))} reached ${N(line.node)}.` : null
    case 'split': return oursWas(line.army) ? `A detachment split off from ${A(line.army)}.` : null
    case 'merge': return oursWas(line.army) ? `${capEn(A(line.army))} joined ${A(line.into)}.` : null
    case 'take':
      if (line.faction !== viewer && !touches(after, line.node, viewer)) return null
      return `${line.faction === viewer ? 'We' : F(line.faction)} took ${W(line.node)}.`
    case 'battle': return battle(before, after, line, viewer, A, F, W, H)
    case 'harvest': return line.faction === viewer ? `Harvest: ${line.grain} grain went into the granary.` : null
    case 'draft': return line.faction === viewer ? `Drafted ${menN(line.n)} ${unitsEn(line.unit)} in ${N(line.node)}.` : null
    case 'disband': return oursWas(line.army) ? `${capEn(A(line.army))} was sent home. ${homesN(line.n)} households returned to ${N(line.node)}.` : null
    case 'relicSave': {
      const relic = RELIC[line.relic]?.name ?? 'relic'
      if (line.node === undefined) return line.faction === viewer ? `${H(line.hero)} nearly fell, but a ${relic} saved them. They got away wounded.` : null
      if (line.faction === viewer) return `${F(line.foe)} came for ${N(line.node)}, but the ${relic} of ${H(line.hero)} guarded the gate. They turned back without a fight.`
      return line.foe === viewer ? `We marched on ${N(line.node)}, but the power of a ${relic} frightened our troops into turning back.` : null
    }
    case 'freed':
      if (line.faction !== viewer) return null
      return line.why === 'peace' ? `We made a truce with ${F(line.from)}, and ${H(line.hero)} was released and came home.`
        : `The capital of ${F(line.from)} fell, and ${H(line.hero)} was freed from prison and came home.`
    case 'heroGo': return line.faction === viewer ? `${H(line.hero)} set out with ${P.realm.escortMen} elite guards and took charge of ${N(line.to)}.` : null
    case 'chancellor': {
      if (line.faction !== viewer) return null
      if (line.army !== undefined) {
        const a = before.armies[line.army] ?? after.armies[line.army]
        return a === undefined ? null : `${H(line.hero)} took command of ${menN(line.men ?? mix(a.mix))} troops at ${N(a.at)} on their own.`
      }
      if (line.node === undefined) return null
      return line.far === true ? t('rpt.govFar', { name: H(line.hero), node: N(line.node), n: P.realm.escortMen }) : t('rpt.govHere', { name: H(line.hero), node: N(line.node) })
    }
    case 'party': return line.faction === viewer ? `${homesN(line.n)} households of settlers gathered at ${N(line.node)}. They will found a village when they reach the Wilds.` : null
    case 'partyWait': {
      if (line.faction !== viewer) return null
      const who = `${homesN(line.n)} households of settlers`
      if (line.why === 'goalLost') {
        const owner = after.nodes[line.to]?.owner
        const cause = owner != null && owner !== viewer
          ? `${F(owner)} claimed ${N(line.to)} first.`
          : `A village can no longer be founded at ${N(line.to)}.`
        return `${cause} Our ${who} await a new destination.`
      }
      return line.why === 'winterPass' ? `Snow has closed the pass, so ${who} cannot leave for ${N(line.to)}. They will set out when it opens in spring.`
        : line.why === 'summerFord' ? `Summer rains have closed the ford, so ${who} cannot leave for ${N(line.to)}. They will set out when the rains end.`
          : line.why === 'foe' ? `Another nation's army is staying at ${N(line.to)}, so ${who} cannot leave. They will set out once it moves.`
            : `The road is blocked, so ${who} cannot leave for ${N(line.to)}. They will set out once it opens.`
    }
    case 'partyLost': return line.faction === viewer ? `${homesN(line.n)} households of settlers met the enemy at ${N(line.node)} and scattered.` : null
    case 'partyBack': return line.faction === viewer ? `${F(line.by)} settled ${N(line.node)} first. Our ${homesN(line.n)} households returned to ${N(line.back)} and await a new destination.` : null
    case 'spoils': {
      const got = goodsLine({ ...(line.grain > 0 ? { grain: line.grain } : {}), ...(line.iron > 0 ? { iron: line.iron } : {}) })
      const more = line.underdog === true ? ' We won against the odds and took more.' : ''
      if (line.faction === viewer) return line.how === 'take' ? `We seized the stores of ${W(line.node)}: ${got}.${more}` : `We took the supplies the enemy left behind: ${got}.${more}`
      if (line.from === viewer) return line.how === 'take' ? `We lost the stores of ${W(line.node)}: ${got}.` : `We lost supplies in the retreat: ${got}.`
      return null
    }
    case 'after':
      if (line.faction !== viewer) return null
      if (line.what === 'haul') return `We hauled away all the stores of ${N(line.node)}: ${goodsLine({ grain: line.grain, iron: line.iron })}.${line.homes < 0 ? ` ${homesN(-line.homes)} households packed up and left.` : ''}`
      if (line.what === 'calm') return `We handed out ${-line.grain} grain in ${N(line.node)}.${line.homes > 0 ? ` ${homesN(line.homes)} scattered households came home.` : ''}${(line.favor ?? 0) > 0 ? ` Our neighbors' favor rose by ${line.favor}.` : ''}`
      return `We chased the fleeing army${line.foe !== null ? ` of ${F(line.foe)}` : ''} and struck down ${menN(line.men)} more. Our morale fell.`
    case 'vassalEnd':
      if (line.lord === viewer) return line.why === 'other' ? `${F(line.vassal)} now serves another nation. They are no longer our vassal.` : line.why === 'expire' ? `${F(line.vassal)} finished their term and left our service.` : `${F(line.vassal)} is no longer our vassal.`
      if (line.vassal === viewer) return `We no longer serve ${F(line.lord)}. Our tribute has ended.`
      return null
    case 'tribute': {
      const got = goodsLine({ grain: line.grain, iron: line.iron })
      if (line.to === viewer) return `Your vassal ${F(line.from)} paid tribute: ${got}.${line.left <= 1 ? ' Their term is almost over. Send an envoy to extend it.' : ''}`
      if (line.from === viewer) return `We paid tribute to ${F(line.to)}: ${got}.`
      return null
    }
    case 'haul':
      if (line.faction === viewer) return `Our troops brought back what had piled up at ${N(line.node)}: ${goodsLine(line.goods)}. Stay to collect every season, or leave and it will pile up again.`
      return touches(after, line.node, viewer) ? `Rumor: ${F(line.faction)} carried off what had piled up at ${N(line.node)}.` : null
    case 'settle':
      if (line.faction === viewer) return `${homesN(line.n)} households from ${N(line.from)} settled in ${N(line.to)}. A new village stands.`
      return touches(after, line.to, viewer) ? `Rumor: ${F(line.faction)} sent settlers to ${N(line.to)}.` : null
    case 'cohabit': return line.faction === viewer ? `${H(line.hero)} went to ${N(line.to)} to live with ${H(line.with)}.` : null
    case 'place': return line.faction === viewer ? `${homesN(line.n)} households were resettled. ${list(line.to.map(N))} gained people. Their homes will not grow for a while as they settle in.` : null
    case 'migrate':
      if (line.faction !== viewer) return null
      if (line.walk === true && line.from === line.to) return `${homesN(line.n)} households of settlers came back to ${N(line.to)} and settled down again.`
      if (line.walk === true) return `${homesN(line.n)} households from ${N(line.from)} moved to ${N(line.to)} and settled.`
      if (line.auto === true) return `${N(line.from)} was crowded, so ${homesN(line.n)} households moved to ${N(line.to)}.`
      return `Moved ${homesN(line.n)} households from ${N(line.from)} to ${N(line.to)}. Homes in both towns will not grow for a while as they settle in.`
    case 'contest':
      if (line.faction !== viewer) return null
      return line.won ? `We beat Songyang of ${F(line.with)} in an archery contest. "Heaven itself sent you," said Songyang, and leaned strongly toward us.`
        : `We lost an archery contest to Songyang of ${F(line.with)}. Songyang now looks down on us.`
    case 'rite':
      if (line.faction !== viewer) return `Rumor: ${F(line.faction)} held a rite at the Sodo.`
      return line.season === 'spring' ? 'We held the spring rite at the Sodo. This autumn\'s harvest will grow.' : 'We held the autumn rite at the Sodo. The troops\' morale rose.'
    case 'market': return line.a === viewer || line.b === viewer ? `A market opened with ${F(line.a === viewer ? line.b : line.a)}. We gained ${line.grain} grain.` : null
    case 'ironMarket':
      if (line.from === viewer) return `${F(line.to)} bought ${line.iron} iron from us at the market for ${line.grain} grain.`
      return line.to === viewer ? `We bought ${line.iron} iron from ${F(line.from)} at the market for ${line.grain} grain.` : null
    case 'pathIron':
      return line.faction === viewer ? `We hold the iron mines and harbors, with ${line.iron} iron ingots in store. At ${line.need}, the iron of Byeonjin will flow through our sea lanes.`
        : `Rumor: Iron ingots pile up like mountains in ${F(line.faction)}. Take an iron mine or harbor from them, or that nation wins.`
    case 'pathRite': {
      if (line.faction !== viewer) return `Rumor: ${F(line.faction)} has not missed a single rite to Heaven. The grand rite is near. We must shake the land beside the Sodo.`
      const left = Math.max(0, line.need - line.chain)
      const homes = line.hh >= line.hhNeed ? 'We have enough homes.' : `We need ${homesN(line.hhNeed - line.hh)} more homes to hold the grand rite.`
      return left > 0 ? `Rite chain ${line.chain}/${line.need}: none missed so far. ${left} more, and we can hold the grand rite. ${homes}`
        : `The rite chain is complete. The grand rite opens in autumn if we have enough homes. ${homes}`
    }
    case 'ask': return null
    case 'answered':
      if (line.from === viewer) return null
      if (line.yes) return `We accepted the request from ${F(line.from)}.`
      return line.askKind === 'demand' ? `We refused to become a vassal of ${F(line.from)}. It is war.` : `We turned down the request from ${F(line.from)}.`
    case 'plot': return plot(after, line, viewer, F, N, H)
    case 'confess':
      if (line.to === viewer) return `The captured assassin ${H(line.hero)} has talked: ${F(line.from)} sent them.`
      return line.from === viewer ? `${H(line.hero)} confessed in captivity. ${F(line.to)} now knows we sent them.` : null
    case 'bowUp': return line.faction === viewer ? `The assassin's bow is now a ${BOWS[line.tier] ?? 'new bow'}. It shoots farther and harder.` : null
    case 'mystery':
      if (line.faction !== viewer) return null
      switch (line.what) {
        case 'morale': return 'Ominous rumors are going around the camp, and morale fell. No one knows who started them.'
        case 'grain': return 'The granary caught fire in the night. No one knows who set it.'
        case 'militia': return `The militia of ${line.node !== undefined ? N(line.node) : 'a village'} are uneasy. Someone seems to have gotten to them.`
        case 'wound': return `${capEn(H(line.hero))} was hit by an arrow in the night. The archer vanished.`
        case 'death': return `${capEn(H(line.hero))} was killed by an arrow in the night. The archer vanished.`
      }
      return null
    case 'pledge': {
      const at = N(line.node)
      if (line.from === viewer) return line.kept ? `We struck ${at} as we promised ${F(line.to)}. Their trust in us grew.` : `We broke our promise to ${F(line.to)} to strike ${at}. Relations have soured.`
      if (line.to !== viewer) return null
      return line.kept ? `${F(line.from)} struck ${at} as promised.` : `${F(line.from)} broke its promise to strike ${at}.`
    }
    case 'lent': {
      if (line.to !== viewer) return null
      const till = line.until !== undefined ? ` They stay until ${seasonLabel(after, line.until)}.` : ''
      if (line.back) return `The army on loan from ${F(line.from)} went home.`
      if (line.arrived === true) return `The ${F(line.from)} army reached ${N(line.node)} and now guards it.${till}`
      if (line.eta === undefined || line.eta <= 0) return `The ${F(line.from)} army guards ${N(line.node)}.${till}`
      return `The ${F(line.from)} army set out to guard ${N(line.node)}: ${arriveWhen(after, line.eta)}.${till}`
    }
    case 'arm':
      if (line.faction !== viewer) return null
      return line.unit !== undefined ? `${menN(line.n ?? 0)} ${unitsEn(line.unit)} of ${A(line.army)} were rearmed for ${line.iron} iron: ${low(name('gear', `${line.unit}.${line.equip}`))}.`
        : line.all !== undefined ? (line.equip === 'iron' ? `${menN(line.n ?? 0)} troops of ${A(line.army)} put on iron armor for ${line.iron} iron.` : `${menN(line.n ?? 0)} troops of ${A(line.army)} were given ${low(name('equip', line.equip))} for ${line.iron} iron.`)
        : `${capEn(A(line.army))} spent ${line.iron} iron to upgrade all its arms by one tier.`
    case 'persuade': {
      if (line.faction !== viewer) return null
      const h = H(line.hero)
      const by = line.by != null ? H(line.by) : undefined
      const d = Math.abs(line.d ?? 0).toFixed(1)
      if (line.step === 'drop') return t('rpt.wooDrop', { name: h, d }) + (by !== undefined ? ` (${by})` : '')
      if (line.step === 'talk') {
        const how = line.broke === true ? t('rpt.wooBroke') : (line.d ?? 0) > 0 ? t('rpt.wooUp', { d }) : (line.d ?? 0) < 0 ? t('rpt.wooDown', { d }) : t('rpt.wooSame')
        return `${by !== undefined ? t('rpt.wooTalkBy', { by, name: h }) : t('rpt.wooTalk', { name: h })} ${how}`
      }
      return line.step === 'waver' ? t('rpt.wooWaver', { name: h }) : t('rpt.wooRefuse', { name: h })
    }
    case 'recruit':
      if (line.faction !== viewer) return null
      if (line.how === 'persuade' && line.talk === true && line.by != null) return t('rpt.joinTalk', { name: H(line.hero), by: H(line.by) })
      return line.how === 'persuade' ? t('rpt.joinWoo', { name: H(line.hero) }) : t('rpt.join', { name: H(line.hero) })
    case 'grow': return mineHero(line.hero) ? `${H(line.hero)} leveled up. ${name('stat', line.stat)} +${line.n ?? 1}` : null
    case 'bond':
      if (!mineHero(line.hero)) return null
      return line.tier === 'sworn' ? `${H(line.hero)} is now one with us. The army they lead gains great morale, and they earn merit twice as fast.`
        : `${H(line.hero)} has come to trust us. The army they lead gains morale, and they are harder to turn.`
    case 'awaken': return mineHero(line.hero) ? `${H(line.hero)} discovered a new trait: ${name('trait', line.trait)}.` : null
    case 'kindle': {
      const h = after.heroes[line.hero]
      if (h === undefined || h.faction !== viewer) return null
      const trial = hasAwakeningTrial(h)
      if (trial && line.n >= ascendNeed(h)) return `All flames of ${H(line.hero)} are lit. You can now take on the Awakening trial.`
      return `One flame of ${H(line.hero)} was lit. When all are lit, ${trial ? 'the Awakening trial opens' : 'they awaken'}. A defeat puts one out.`
    }
    case 'ascend': return mineHero(line.hero) ? `${H(line.hero)} has awakened! All stats +${P.realm.ascendBonus}.` : null
    case 'fade': return mineHero(line.hero) ? `All flames of ${H(line.hero)} have gone out. Win a tough fight to light them again.` : null
    case 'card': return card(after, line, viewer, H, F)
    case 'echoLost': return line.faction !== viewer ? null : `The ${line.dike === true ? 'dike' : 'weir'} we built at ${after.nodes[line.node] !== undefined ? N(line.node) : 'that town'} now ${line.dike === true ? 'guards' : 'waters'} fields that are no longer ours.`
    case 'omen': {
      if (line.faction !== viewer) return null
      const by = line.shaman ? 'A hero of shaman blood read the omens' : 'Omens were read after the rite'
      return `${by}: next season, ${line.card !== null ? `signs of "${cardInfo({ kind: line.card, ...(line.grand === true ? { grand: true as const } : {}) }).name}"` : 'all looks quiet'}. Omens are sometimes wrong.`
    }
    case 'spirit':
      return line.faction === viewer ? [t('spirit.back', { hero: H(line.hero), name: t(`spirit.name.${line.stage}`) }), t('rb.news.reward', { grain: line.grain, iron: line.iron }), ...raidNewsLines(after, line.effects)].join(' · ') : null
    case 'spirit-rival':
      return viewer === after.player ? [t('spirit.rivalWon', { faction: F(line.faction), place: N(line.node), name: t(`spirit.name.${line.stage}`), grain: line.grain, iron: line.iron }), ...raidNewsLines(after, line.effects)].join(' · ') : null
    case 'malgal-warning': {
      const raid = line.raid
      return raid.faction === viewer ? t('malgal.warning', { place: N(raid.node), date: dateLabel(after, raid.due + 1), need: raid.defenders, grain: raid.grain, iron: raid.iron, homes: raid.households }) : null
    }
    case 'malgal-result': {
      if (line.faction !== viewer) return null
      const place = N(line.node)
      if (line.outcome === 'held') return t('malgal.held', { place, grain: line.grain, iron: line.iron })
      return line.outcome === 'looted' ? t('malgal.looted', { place, homes: line.households }) : t('malgal.cancelled', { place })
    }
    case 'expGo': return line.faction === viewer ? `${H(line.hero)} left on an expedition to ${line.dest === 'juho' ? 'the ' : ''}${DESTS[line.dest].name} and will be back in ${turnsLabel(after, line.back - after.season + 1)}.` : null
    case 'expStay': return line.faction === viewer ? `${H(line.hero)} could not leave for ${DESTS[line.dest].name}${/[가-힣]/.test(line.why) ? '' : `: ${line.why}`}.` : null
    case 'expBack': {
      if (line.faction !== viewer) return null
      const g = line.got
      const what = g.kind === 'iron' || g.kind === 'grain' ? `They brought back ${g.n} ${g.kind}.`
        : g.kind === 'wanderer' ? `${H(g.hero)}, whom they met there, came along and is now our hero!`
          : g.kind === 'skill' ? `They learned a new trait from the people there: ${name('trait', g.trait)}.` : 'They came back empty-handed.'
      return `${H(line.hero)} returned from ${DESTS[line.dest].name}. ${what}`
    }
    case 'wed': return line.faction === viewer ? `${H(line.a)} and ${H(line.b)} were married with a great feast. A child will come of age in about ${turnsLabel(after, line.due - after.season + 1)}.` : null
    case 'birth': {
      if (line.faction !== viewer) return null
      const grow = (after.growing ?? []).find((g) => g.hero.id === line.hero)
      const kid = after.heroes[line.hero] ?? grow?.hero
      return `${kid !== undefined ? rn(kid.name) : 'A child'} was born to ${H(line.a)} and ${H(line.b)}.`
        + (grow !== undefined ? ` The child will join us as a hero in ${turnsLabel(after, grow.grown - after.season)}.` : '')
        + (line.surprise !== undefined ? ` The child has a trait neither parent had: ${name('trait', line.surprise)}!` : '')
    }
    case 'grown': return line.faction === viewer ? `${H(line.hero)} has come of age and joined us as a hero.` : null
    case 'wanderer': return null
    case 'heroMoved': {
      if (line.faction !== viewer) return line.captor === viewer ? `We captured ${H(line.hero)} of ${F(line.faction)}, who could not escape when the town fell.` : null
      const h = H(line.hero)
      const to = line.to !== null ? N(line.to) : 'a nearby town'
      if (line.fate === 'fell') return `${h} fell defending the town.`
      if (line.fate === 'caught' && line.captor !== null) return `${h} was captured by ${F(line.captor)} while retreating to ${to}.`
      if (line.fate === 'slipped' && line.to !== null) return `${h} lost the town but slipped past the enemy to ${to}.`
      return line.captor !== null ? `${h} lost the town and was captured by ${F(line.captor)}.` : `${h} lost the town and fell back to ${to}.`
    }
    case 'guard': return line.faction === viewer ? `More torches and lookouts were posted in ${N(line.node)}.` : null
    case 'build': {
      if (line.faction !== viewer) return null
      const what = name('build', line.what)
      return line.done ? `${what} finished in ${N(line.node)}.` : `Work began on the ${low(what)} in ${N(line.node)}. It will be ready ${monthly(after) ? 'in three months' : 'when this season ends'}.`
    }
    case 'trap': return line.faction === viewer ? t('rpt.trap', { node: N(line.node), what: t(line.what === 'pit' ? 'trap.pit' : 'trap.caltrop') }) : null
    case 'trapUsed': return line.faction === viewer ? t('rpt.trapUsed', { node: N(line.node), list: trapList(line) }) : null
    case 'merchant': return line.faction === viewer ? t(line.come ? 'rpt.merchantCome' : 'rpt.merchantGo', { node: N(line.node) }) : null
    case 'buy': {
      if (line.faction !== viewer) return null
      const got = line.what === 'merc' && line.unit !== undefined ? `hired ${menN(line.n)} ${unitsEn(line.unit)}`
        : line.what === 'drum' ? 'bought a great drum' : line.what === 'heal' ? 'bought herbs and honey' : line.what === 'seed' ? 'bought fine seed' : line.what === 'silk' ? 'bought silk'
          : `bought ${line.n} ${line.good !== undefined ? low(name('good', line.good)) : 'goods'}`
      const then = line.what === 'drum' ? ' Our armies\' morale rose.' : line.what === 'heal' ? ' Our wounded heroes are back on their feet.' : line.what === 'seed' ? ' The coming harvest will grow.' : line.what === 'silk' ? ' It was sent to our neighbors as gifts.' : ''
      return `We ${got} from the caravan for ${line.price} grain.${then}`
    }
    case 'call': return line.faction === viewer ? `We opened the granary in ${N(line.node)}. For ${line.grain} grain, ${homesN(line.n)} wandering households are on their way.` : null
    case 'wish':
      if (line.faction !== viewer) return null
      return line.reward === 'famed' ? 'The caravan took our great order and brought a famous hero, who will join for free.'
        : line.reward === 'hero' ? 'The caravan took our order and introduced a wandering hero, who will join for free.' : 'The caravan took our order and brought word of a far nation.'
    case 'scale': return line.faction === viewer ? `At the market scales, we ${line.buy ? 'bought' : 'sold'} ${line.n} ${low(name('good', line.good))} for ${line.grain} grain.` : null
    case 'sell': return line.faction === viewer ? `We sold ${line.n} ${low(name('good', line.good))} to the caravan for ${line.grain} grain.` : null
    case 'work': {
      if (line.faction !== viewer) return null
      if (!line.done && !(after.works ?? []).some((x) => x.node === line.node && x.what === line.what)) return null // 같은 달에 이미 섰다 (prose.ts 와 같은 규칙)
      const w = WORKS[line.what]
      const lv = line.lv !== undefined ? ` (tier ${line.lv})` : ''
      return line.done ? `${w.name}${lv} finished in ${N(line.node)}. ${w.does}.` : `Work began on ${w.name}${lv} in ${N(line.node)}.`
    }
    case 'wonder': {
      const w = WONDERS[line.what].name
      const race = wonderRace(after, viewer, line)
      if (race === 'close') return `Rumor: ${F(line.faction)} is about to complete ${w}. Only the first to finish keeps it.`
      if (race === 'start') return wonderWorkOf(after, viewer)?.what === line.what ? `Rumor: ${F(line.faction)} has started ${w} too. Only the first to finish keeps it.` : `Rumor: ${F(line.faction)} has started ${w}.`
      if (line.faction !== viewer) return line.ev === 'done' && knows(after, viewer, line.faction) ? `Rumor: ${F(line.faction)} completed ${w} in ${N(line.node)}. ${wonderEffect(line.what)}.` : null
      switch (line.ev) {
        case 'pour': return `Stage ${line.stage} of ${w} in ${N(line.node)} is under way. ${line.grain ?? 0} grain was spent.`
        case 'stage': return `Stage ${line.stage} of ${w} in ${N(line.node)} is done.`
        case 'done': return `${w} stands complete in ${N(line.node)}! ${wonderEffect(line.what)}.`
        case 'beaten': return `${F(line.by)} completed ${w} first. We recovered ${line.grain ?? 0} of the grain we spent.`
        case 'lost': return `We lost ${N(line.node)}, and the work on ${w} collapsed.`
      }
      return null
    }
    case 'palace': {
      if (line.faction !== viewer) return null
      const p = name('palace', Math.max(1, Math.min(4, line.tier)))
      switch (line.ev) {
        case 'pour': return `Stage ${line.stage} of raising the palace to ${p} is under way. ${line.grain ?? 0} grain was spent.`
        case 'stage': return `Stage ${line.stage} of the palace is done.`
        case 'done': return `The palace is now the ${p}!`
        case 'fall': return `We lost the capital, and the palace dropped to ${p}.`
      }
      return null
    }
    case 'seat':
      if (line.faction !== viewer) return null
      return line.hero !== undefined ? `${H(line.hero)} was named ${name('seat', line.seat)}.` : `The seat of ${name('seat', line.seat)} is empty.`
    case 'court': {
      if (line.faction !== viewer) return null
      const who = `On the advice of ${H(line.hero)}, `
      const paid = [line.grain !== undefined ? `${line.grain} grain` : '', line.iron !== undefined ? `${line.iron} iron` : ''].filter((x) => x !== '').join(' and ')
      const pay = paid !== '' ? ` It cost ${paid}.` : ''
      const at = (line.nodes ?? []).map(N).join(', ')
      switch (line.act) {
        case 'call': return line.morale !== undefined ? `${who}we filled the soldiers' pots. Morale +${line.morale}%.${pay}` : `${who}we opened the granary. ${homesN(line.hh ?? 0)} wandering households are heading for ${at}.${pay}`
        case 'rush': return line.levy !== undefined ? `${who}we set the tax ledgers right and collected ${line.levy} grain from ${at}.` : `${who}we finished the works in ${at} this month.${pay}`
        case 'arm': return `${who}${menN(line.men ?? 0)} troops were armed one tier better.${pay}`
        case 'guard': return `${who}we posted more torches and lookouts in ${at}.`
        case 'heaven': return line.rite === true ? `${who}we held a rite to heaven.${pay}` : `${who}we asked heaven. ${line.omen != null ? `Next season shows signs of "${cardInfo({ kind: line.omen }).name}".${line.eased === true ? ' Devotion has softened the blow.' : ''}` : 'Next season will be quiet.'}`
        case 'heart': return line.wall !== undefined ? `${who}we spoke with ${H(line.heroes?.[0])}. Resolve −${line.wall.toFixed(1)}` : `${who}we comforted our heroes. ${(line.heroes ?? []).map((h) => H(h)).join(', ')}: bond +${line.bond ?? 0}`
      }
      return null
    }
    case 'courtSeat':
      if (line.faction !== viewer) return null
      return line.yes ? `${H(line.hero)} asked for the seat of ${name('seat', line.seat)} and got it.${line.over !== undefined ? ` ${H(line.over)} stepped down and is hurt.` : ''}` : `${H(line.hero)} asked for the seat of ${name('seat', line.seat)}, but agreed to wait.`
    case 'feast': {
      if (line.faction !== viewer) return null
      const odds = `(${Math.round(line.p * 100)}%)`
      const head = `We spent ${line.grain} grain on a great feast.`
      if (line.got === 'guest') return `${head} The famous ${rn(HERO_POOL.find((h) => h.id === line.who)?.name ?? '손님')} came as a guest and will join for free. ${odds}`
      if (line.got === 'king') return `${head} The king of ${F(line.who)} came to visit, and relations grew warmer. ${odds}`
      return `${head} Army morale rose, and our heroes earned merit. ${odds}`
    }
    case 'clearLot':
      if (line.faction !== viewer) return null
      return line.done ? `A new lot was cleared in ${N(line.node)}. One more workplace can be built.` : `Work began on clearing a new lot in ${N(line.node)}.`
    case 'spoil': return line.faction === viewer ? `${line.grain} grain rotted over the winter. We were short of salt.` : null
    case 'discover': {
      if (line.faction !== viewer) return null
      const n = F(line.nation)
      switch (line.how) {
        case 'border': return `Our borders met, and we came to know ${n}.`
        case 'envoy': return `Envoys came and went, and we came to know ${n}.`
        case 'market': return `We met the people of ${n} at the market.`
        case 'war': return `We met ${n} for the first time on the battlefield.`
        case 'spy': return `Our spy heard of ${n}.`
        case 'scout': return `Our scouts saw the land of ${n}.`
        case 'ally': return `Our ally told us of ${n}.`
        case 'rumor': return `A merchant told us of ${n}. New land appears on the map.`
      }
      return null
    }
    case 'rumor': {
      if (line.viewer !== viewer) return null
      const head = `Word from ${F(line.about)}:`
      const at = N(line.node ?? '')
      switch (line.fact) {
        case 'hungry': return `${head} their granary is running low.`
        case 'hoard': return `${head} they have stockpiled ${low(name('good', line.good ?? 'iron'))}.`
        case 'settled': return `${head} they founded a new village at ${at}.`
        case 'building': return `${head} they are building defenses at ${at}.`
        case 'drafting': return `${head} they are drafting troops.`
        case 'armed': return `${head} their forges burn day and night. They have upgraded their arms.`
        case 'seekAlly': return `${head} their envoys often visit ${line.other === viewer ? 'us' : F(line.other)}.`
        case 'seekTruce': return `${head} they are said to want an end to the war${line.other !== undefined ? ` with ${line.other === viewer ? 'us' : F(line.other)}` : ''}.`
      }
      return null
    }
    case 'supply':
      if (line.faction !== viewer) return null
      if (line.isolated !== true) return `The capital is well supplied. Army morale recovered by up to +${line.morale}%.`
      if (line.morale > 0 && line.lost === 0) return `The supply line to ${N(line.node)} is cut, but the army holds on the rations it carried. Local grain: ${line.grain}. Morale up to ${signed(line.morale)}%.`
      return `The supply line to ${N(line.node)} is cut. Local grain: ${line.grain}.${line.lost > 0 ? ` ${menN(line.lost)} troops deserted.` : ''}${line.morale === 0 ? '' : ` Morale up to ${signed(line.morale)}%.`}`
    case 'hunger': return line.faction === viewer ? `The capital is short of rations, and army morale fell.${line.fled ? ` ${menN(line.fled)} troops deserted.` : ''}` : null
    case 'envoy': return envoy(before, after, line, viewer, F)
    case 'custom': return custom(line, viewer, F, N, word)
    case 'stationed':
      if (line.faction === viewer) return `${F(line.owner)} resents our army staying at ${N(line.node)} without a pact. Their favor is falling.`
      return line.owner === viewer ? `The ${F(line.faction)} army is staying at ${N(line.node)} without a pact.` : null
    case 'recall':
      if (line.faction === viewer) {
        const a = A(line.army)
        if (line.why === 'order') return `${capEn(a)}, bound for ${N(line.node)}, is turning back to the town it left.`
        if (line.owner !== undefined && line.why === 'halt') return `${N(line.node)} fell to ${F(line.owner)} while our army was on the way. We are not at war with them, so ${a} has halted.`
        if (line.owner !== undefined && line.why === 'held') return `The ${F(line.owner)} army already stands at ${N(line.node)}. We are not at war with them, so ${a} does not enter.`
        if (line.owner !== undefined) return `${N(line.node)} fell to ${F(line.owner)} while our army was on the way. We are not at war with them, so ${a} is turning back.`
        return `We made a pact, so ${a}, bound for ${N(line.node)}, is turning back.`
      }
      return line.owner === undefined && after.nodes[line.node]?.owner === viewer ? `The ${F(line.faction)} army marching on ${N(line.node)} has turned back.` : null
    case 'relation': return relation(line, viewer, F)
    case 'exile': {
      if (line.faction !== viewer) return null
      const left = turnsLabel(after, Math.max(1, line.until - after.season + 1))
      return line.moved === true ? `Our refuge was taken too. The court has moved to ${N(line.seat)}. We have ${left} left to retake the capital, ${N(line.capital)}.`
        : `The capital, ${N(line.capital)}, has fallen. The chieftain and the court fled to ${N(line.seat)}. Retake the capital within ${left}, or the nation is finished.`
    }
    case 'retake': return line.faction === viewer ? `We retook the capital, ${N(line.capital)}! The court has returned.` : null
    case 'end': {
      if (line.faction !== viewer) return null
      const win = line.outcome === 'win'
      const over = 'Our game ends here.'
      if (line.path === 'ironsea') return win ? 'The iron of Byeonjin flows through our sea lanes, and every neighbor buys from us. We rule the sea.' : `${F(line.by)} seized the iron and the sea lanes, and every neighbor buys from them. ${over}`
      if (line.path === 'rite') return win ? 'All the land gathered to bow to Heaven. The grand rite was held, and the chieftains stood before our Sodo.' : `${F(line.by)} held the grand rite, and all the land bowed before its Sodo. ${over}`
      if (line.path === 'suzerain') return win ? 'The chieftains gathered and raised ours as King of Jin. We are the Overlord.' : `${F(line.by)} has the King of Jin, and many nations stand below. ${over}`
      if (win) return 'We hold capitals enough. We are the overlord of this land.'
      return after.nodes[after.factions[viewer]?.capital ?? '']?.owner === viewer
        ? 'Time ran out before we reached our goal.'
        : 'We never retook the capital. The nation has fallen.'
    }
    case 'coalition': {
      if (line.against !== viewer) return null
      const names = list(line.members.map(F))
      const left = turnsLabel(after, Math.max(1, (line.at ?? after.season) - after.season))
      const who = F(line.who)
      switch (line.ev) {
        case 'form': return `League: ${names} joined hands to stop us. They will attack together in ${left}.`
        case 'strike': return `The league is on the move: ${names} drew their swords together. Hold out for ${left} and it will break up.`
        case 'leave':
          return line.why === 'truce' ? `${who} made peace with us and left the league.` : line.why === 'beaten' ? `${who} left the league after a string of defeats.`
            : line.why === 'sow' ? `${who} fell out with its allies and left the league.` : `${who} has fallen and is gone from the league.`
        case 'broken': return `The league is broken! ${names} withdrew and went their separate ways.`
        case 'spent': return `The league took ${plural(line.took ?? 0, 'town')} from us and withdrew.`
        case 'scatter': return 'The league broke up: too few nations remain to attack together.'
        case 'fade': return 'The league broke up: they no longer fear us.'
      }
      return null
    }
    case 'suzerain': {
      const left = plural(Math.max(0, P.realm.suzerainSeasons - line.streak), 'season')
      if (line.faction !== viewer) return line.streak > 0 ? `Rumor: Chieftains have gathered around ${F(line.faction)}. In ${left}, they will have the King of Jin. That pact must be broken.` : `Rumor: Chieftains are gathering around ${F(line.faction)}, which wants the title King of Jin.`
      return line.streak > 0 ? `Pact: ${line.have}/${line.need}. Hold it for ${left} more to become King of Jin.` : `Toward the pact: ${line.have}/${line.need}. A vassal counts as one nation, an ally as half. Fill the count and the pact begins.`
    }
    case 'envoyHeld':
      if (line.from === viewer) return `${F(line.to)} seized ${H(line.hero)}, our envoy.`
      return line.to === viewer ? `We seized ${H(line.hero)}, the envoy from ${F(line.from)}.` : null
    case 'sighted': {
      if (viewer !== before.player) return null
      const a = before.armies[line.army] ?? after.armies[line.army]
      const n = a !== undefined ? mix(a.mix) : 0
      return `The ${F(line.faction)} army is marching from ${N(line.from)} to ${N(line.to)}.${n > 0 ? ` About ${menN(Math.max(10, Math.round(n / 10) * 10))} troops.` : ''}${line.suspect === true ? ' Something is off. It may be a surprise attack.' : ''}`
    }
  }
}

type Nm = (id: string | undefined) => string
type Hn = (id: string | null | undefined, or?: string) => string

function battle(before: Realm, after: Realm, line: Line<'battle'>, viewer: string, A: (id: string) => string, F: Nm, N: (id: string) => string, H: Hn): string {
  const weAtk = (line.atkFaction ?? before.armies[line.attacker]?.faction) === viewer // 이번 달 나눠 보낸 군대는 before 에 없다 (12-25)
  const nd = after.nodes[line.node]
  const walled = nd !== undefined && (nd.kind === 'fort' || nd.tags.includes('palisade') || nd.tags.includes('high'))
  const amb = line.ambush === 'success'
    ? `${weAtk ? ' We struck before the enemy knew we were there.' : ' We were taken by surprise.'}${walled ? ` ${weAtk ? 'We were in' : 'They were in'} before the gates could close.` : ''} The militia had no time to gather.`
    : line.ambush === 'caught' ? (weAtk ? ' Our surprise attack was spotted, and the enemy was waiting.' : ' We spotted their surprise attack in time.') : ''
  const who = `${A(line.attacker)}${line.allies.length === 0 ? '' : ` and ${plural(line.allies.length, 'allied army', 'allied armies')}${line.pincer ? ', coming by two roads,' : ''}`}`
  const via = line.via === 'sea' ? ' by sea' : line.via === 'ford' ? ' across the ford' : line.via === 'reeds' ? ' through the reeds' : line.via === 'pass' ? ' over the pass' : line.via === 'mudflat' ? ' across the mudflats' : line.via === 'forest' ? ' through the forest' : ''
  const head = line.field === true && line.edge !== undefined
    ? `The armies met at ${low(fieldName(after, line.edge))}. ${capEn(who)} fought ${F(line.defender)} and ${OUTCOME[line.outcome]}.`
    : `${N(line.node)}: ${who} attacked ${F(line.defender)}${via} and ${OUTCOME[line.outcome]}.`
  if (!weAtk && line.defender !== viewer) return `Rumor: ${head}`
  const won = line.outcome === 'rout' || line.outcome === 'win', lost = line.outcome === 'lose' || line.outcome === 'routed'
  const odds = (won && line.p < UPSET) || (lost && line.p > 1 - UPSET) ? ' No one expected it.' : ''
  const y = line.yielded
  const yl = y !== undefined && y.join + y.hh > 0
    ? ` ${menN(y.n)} troops laid down their arms, and ${menN(y.join)} of them joined ${(y.side === 'a') === weAtk ? 'our' : 'the enemy'} army${y.hh > 0 ? `. ${homesN(y.hh)} households settled in the town` : ''}.` : ''
  return head + odds + amb + (line.captured !== null ? ` ${H(line.captured)} was captured.` : '') + (line.killed !== null ? ` ${H(line.killed)} was killed.` : '') + yl
}

function plot(after: Realm, line: Line<'plot'>, viewer: string, F: Nm, N: (id: string) => string, H: Hn): string | null {
  const target = F(line.target)
  const where = line.node !== undefined ? N(line.node) : target
  const other = line.other !== undefined ? F(line.other) : ''
  if (line.faction === viewer) {
    if ((line.op === 'assassin' || line.op === 'rescue') && line.hero !== undefined) {
      const who = H(line.hero)
      const agent = line.agent !== undefined ? H(line.agent, 'the assassin') : 'the hired agent'
      const fate = !line.caught ? ''
        : line.agent === undefined ? ` ${capEn(agent)} was caught. Our money is gone.`
          : line.agentFate === 'escaped' ? ` ${capEn(agent)} was spotted but escaped over the rooftops.` : ` ${capEn(agent)} was captured.`
      const known = !line.caught ? '' : exposedOf(line) ? ` ${target} knows it was us. Relations have badly soured.`
        : line.agentFate === 'captured' ? ` They have not talked yet. ${target} does not know who sent them.` : ` ${target} does not know who was behind it.`
      const gone = ` ${capEn(agent)} slipped away into the dark.`
      if (line.op === 'rescue') return line.ok ? `We freed ${who} from the prison of ${target}, and they are coming home.${fate}${known}` : `The rescue failed. ${who} is still held in ${target}.${line.caught ? fate + known : gone}`
      if (!line.ok) return `The assassination failed.${line.caught ? fate + known : gone}`
      return `The assassin's arrow struck ${who}. ${line.result === 'kill' ? `${who} is dead.` : `${who} will be laid up for ${turnsLabel(after, monthly(after) ? P.realm.plotWoundMonths : 1)}.`}${fate}${known}`
    }
    const knew = !line.caught ? '' : exposedOf(line) ? ` ${target} knows it was us. Relations have soured.` : ` ${target} noticed, but does not know who did it.`
    return (line.ok ? `The scheme worked. ${PLOT_OK[line.op](target, where, other, after)}` : PLOT_NO[line.op](target, where, other)) + knew
  }
  if ((line.target !== viewer && line.other !== viewer) || !line.caught) return null
  const from = exposedOf(line) ? F(line.faction) : null
  const got = line.agent === undefined || line.agentFate === 'captured'
  if (line.op === 'assassin' && line.target === viewer) {
    const v = H(line.hero)
    const hit = !line.ok ? `An arrow meant for ${v} missed.` : line.result === 'kill' ? `${capEn(v)} was killed by an assassin's arrow.` : `${capEn(v)} was hit by an assassin's arrow.`
    return `${hit} ${got ? 'We caught the assassin.' : 'The assassin escaped over the rooftops.'} ${from !== null ? `${from} sent them.` : got ? 'They will not say who sent them.' : 'We do not know who sent them.'}`
  }
  if (line.op === 'rescue' && line.target === viewer) {
    const v = H(line.hero, 'our captive')
    return `${line.ok ? `Someone broke ${v} out of our prison in the night.` : `We stopped a break-in at the prison. ${capEn(v)} is still held.`} ${got ? 'We caught one of the intruders.' : 'The intruders got away.'}${from !== null ? ` ${from} sent them.` : ''}`
  }
  const still = line.ok ? ' But the damage was done.' : ''
  if (from !== null) return `We uncovered a scheme by ${from}: ${low(name('plot', line.op))}.${still}`
  if (line.other === viewer && line.target !== viewer) return null
  return `We uncovered a scheme: ${low(name('plot', line.op))}. We do not know who sent it.${still}`
}

function card(after: Realm, line: Line<'card'>, viewer: string, H: Hn, F: Nm): string | null {
  if (line.faction !== viewer) return null
  const grand = line.grand === true
  const c = cardInfo(specOfLine(line))
  const guest = line.guest !== undefined ? HERO_POOL.find((h) => h.id === line.guest) : undefined
  const raiders = RAID_KINDS.has(line.card)
  const what = line.card === 'quarrel' ? (line.pick === 2 ? 'we stayed out of the quarrel' : line.why === 'town' ? `we chose ${H(line.hero)}` : `we sided with ${H(line.hero)}`) : c.opts[line.pick]?.name ?? ''
  const bits: string[] = []
  if (line.card === 'quarrel' && line.good !== undefined) bits.push(line.good ? 'The two made up over a drink' : 'Bad blood remains and both feel slighted')
  else if (line.card === 'romance' && line.good !== undefined) bits.push(line.good ? 'The two grew closer' : 'The rumor died down')
  else if (line.card === 'redsail' && line.good !== undefined) bits.push(line.good ? 'The guest came with our retainer' : '"I will not follow so lightly," said the guest. Her ship stays in the harbor')
  else if (grand && line.good !== undefined) bits.push(line.pick === 0 ? (!line.good ? 'The arrow missed' : guest === undefined ? 'A hit! The crowd cheered' : `A hit! ${rn(guest.name)}, a famed ${hasTrait(guest, 'archer') ? 'archer' : 'warrior'}, came to the capital`) : line.good ? 'We won the bout, and that hero now leans toward us' : 'We lost the bout')
  else if (line.good === true) bits.push(raiders ? (line.held !== undefined ? 'All three waves held: the raiders were driven off' : 'The raiders were driven off') : line.card === 'gogak' ? `${H(line.hero, 'Our hero')} brought back the drum and horns of Biryu` : line.card === 'lostEnvoy' ? 'No one noticed the broken seal' : line.card === 'oldFlag' ? `${H(line.hero, 'Our troops')} scattered the band and took down the old flag` : 'Luckily, it passed')
  else if (line.good === false) bits.push(raiders ? (line.held !== undefined ? `The palisade broke in wave ${Math.min(3, line.held + 1)}` : 'The raiders got through') : line.card === 'gogak' ? 'We were caught, and Songyang is furious' : line.card === 'lostEnvoy' ? 'The broken seal was noticed' : line.card === 'oldFlag' ? 'The band saw us coming and set fire to the town' : 'Luck was not with us')
  if (line.perfect === true) bits.push('We captured their leader')
  if (line.post !== undefined) bits.push(line.post ? 'They now govern the town' : 'They had already left on another road and could not take the town')
  if (line.short === true) bits.push('There was not enough grain to hold the wedding')
  if (line.card === 'fishbridge' && line.pick === 0) bits.push('Scouts from Jolbon harried the East Buyeo troops by the river')
  if ((line.card === 'pirates' || line.card === 'bandits') && line.pick === 0) bits.push('Their leader gazed long at the granary, then turned away')
  if (line.card === 'feudPack' && line.pick === 1 && line.hero !== undefined) bits.push(`${line.name !== undefined ? rn(line.name) : H(line.hero)} has left us and stays in the capital for now`)
  if (line.card === 'exile' && line.hero !== undefined) bits.push(`${H(line.hero)} is now our hero`)
  if (line.freed !== undefined) bits.push(`${H(line.freed)} went home`)
  if (line.card === 'captiveKin' && line.pick === 1 && line.hero !== undefined) bits.push(`${H(line.hero)} leans much closer to us`)
  if (line.card === 'sworn' && line.pick === 0) bits.push('The two are now sworn siblings')
  if (line.spied !== undefined) bits.push(`We learned the troop numbers in ${line.spied.n} ${line.spied.n === 1 ? 'town' : 'towns'} of ${F(line.spied.faction)}`, `Their granary holds ${line.spied.grain}`)
  if (line.waived !== undefined) bits.push(`No tribute from ${F(line.waived.faction)} for ${turnsLabel(after, line.waived.turns)}`)
  if (line.haste !== undefined) bits.push(line.haste > 0 ? `The great work will end ${turnsLabel(after, line.haste)} sooner` : `The great work will end ${turnsLabel(after, -line.haste)} later`)
  if (line.grain !== undefined) bits.push(`Grain ${signed(line.grain)}`)
  if (line.iron !== undefined) bits.push(`Iron ${signed(line.iron)}`)
  if (line.hh !== undefined) bits.push(`Homes ${line.hh > 0 ? '+' : ''}${homesN(line.hh)}`)
  if (line.morale !== undefined) bits.push(`Our army morale up to ${signed(line.morale)}%`)
  if (line.foeMorale !== undefined) bits.push(`Enemy army morale up to ${signed(line.foeMorale)}%`)
  if (line.favor !== undefined) bits.push(`Favor up to ${signed(line.favor)}`)
  if (line.bond !== undefined) bits.push(`Hero bond up to ${signed(line.bond)}`)
  if (line.watch !== undefined) bits.push(`Town alert up to ${signed(line.watch)}%`)
  if (line.joined !== undefined && line.card !== 'exile') bits.push(`${H(line.joined, 'A new hero')} joined us`)
  if (line.harvest !== undefined) bits.push(`${(after.harvestMod?.[viewer]?.year ?? 0) > yearOf(after, after.season - 1) ? 'Next year\'s' : 'This year\'s'} harvest ${signed(line.harvest)}%`)
  return `${c.name}: ${what}.${bits.length > 0 ? ` ${bits.join(' · ')}.` : ''}`
}

function envoy(before: Realm, after: Realm, line: Line<'envoy'>, viewer: string, F: Nm): string | null {
  const about = line.about !== undefined ? after.factions[line.about]?.name ?? '' : ''
  const reads = (f: string): boolean => after.relations?.[f < viewer ? `${f}|${viewer}` : `${viewer}|${f}`]?.state === 'ally'
    || (after.spies?.[viewer] ?? []).some((s) => s.until >= before.season && after.nodes[s.node]?.owner === f)
  const mind = (f: string, them: string): string => (reads(f) ? ` Our source says: ${whyEn(line.why, about, them)}` : '')
  if (line.from !== viewer && line.to !== viewer) {
    if (!line.accepted || line.why === undefined) return null
    const a = F(line.from), b = F(line.to)
    const w = mind(line.from, after.factions[line.to]?.name ?? '')
    if (line.ask === 'alliance') return `Rumor: ${a} and ${b} formed an alliance.${w}`
    if (line.ask === 'truce') return `Rumor: ${a} and ${b} made a truce.${w}`
    return line.ask === 'break' ? `Rumor: ${a} broke its pact with ${b}.${w}` : null
  }
  const o = F(line.from === viewer ? line.to : line.from)
  const what = low(name('ask', line.ask))
  if (line.from !== viewer) return line.ask === 'break' ? `${o} broke its pact with us.${mind(line.from, '우리')} They may attack at any time.` : `An envoy came from ${o}: ${what}.`
  if (line.ask === 'break') return `We broke our pact with ${o}.`
  const at = line.node !== undefined ? after.nodes[line.node] : undefined
  if (line.ask === 'joint' && at !== undefined) {
    const place = `${rn(at.name)}${at.owner != null ? ` (${F(at.owner)})` : ''}`
    return line.accepted ? `${o} agreed to strike ${place} together. Their army will march there within ${spanLabel(after, P.realm.pledgeSeasons)}.` : `${o} refused to strike ${place} together.`
  }
  return `${o} ${line.accepted ? 'accepted' : 'refused'} our proposal: ${what}.`
}

function relation(line: Line<'relation'>, viewer: string, F: Nm): string | null {
  const { by, why } = line
  if (line.a !== viewer && line.b !== viewer) {
    const [x, y] = by === line.b ? [line.b, line.a] : [line.a, line.b]
    if (line.state === 'ally') return `${F(x)} and ${F(y)} formed an alliance.`
    if (line.state !== 'war') return null
    if (by === undefined) return `War broke out between ${F(x)} and ${F(y)}.`
    const how = why === 'betray' ? 'they broke their pact and invaded' : why === 'tribute' ? 'their demand for tribute was refused' : why === 'sow' ? 'someone turned them against each other' : why === 'plot' ? 'a scheme was exposed'
      : why === 'council' ? 'the six villages agreed to fight' : why === 'rescue' ? 'they came to the aid of an ally' : 'they marched in'
    return `${F(x)} went to war with ${F(y)}: ${how}.`
  }
  const other = line.a === viewer ? line.b : line.a
  const o = F(other)
  switch (line.state) {
    case 'war':
      if (by === viewer) {
        if (why === 'council') return null
        if (why === 'rescue') return `${o} besieged our ally's capital. We go to their rescue, and it is war with ${o}.`
        if (why === 'tribute' || why === 'demand') return `${o} refused our demand. It is war.`
        return why === 'betray' ? `We broke our pact and attacked ${o}. It is war, and other nations trust us less.` : `We attacked ${o}. It is war.`
      }
      if (by === other) {
        const how = why === 'betray' ? 'They broke our pact and invaded' : why === 'attack' ? 'They attacked us'
          : why === 'tribute' ? 'We refused their demand for tribute' : why === 'demand' ? 'We refused their demand' : why === 'plot' ? 'They found out about our scheme'
            : why === 'council' ? 'The six villages agreed to fight' : why === 'rescue' ? 'We besieged their ally\'s capital, and they came to help' : 'They drew their swords'
        return `${o} declared war on us. ${how}.`
      }
      return why === 'sow' ? `Someone turned us and ${o} against each other, and it is war.` : `It is war with ${o}.`
    case 'truce':
      if (why === 'distrust') return `${o} trusts us less and ended the alliance, leaving only a truce.`
      return why === 'plot' || why === 'sow' ? `Relations with ${o} soured, and the alliance fell back to a truce.` : `We made a truce with ${o}.`
    case 'ally': return `We formed an alliance with ${o}.`
    case 'neutral':
      if (why === 'break') return null
      if (why === 'distrust') return `${o} no longer trusts us and ended our pact.`
      if (why === 'tribute') return `${o} was insulted by our call to serve us and ended our pact.`
      return why === 'plot' ? `Our scheme was exposed, and ${o} turned away from us.` : `The truce with ${o} has ended.`
  }
}

/** 풍습의 줄 — 이름은 customs-en.ts 와 같은 말 */
function custom(line: Line<'custom'>, viewer: string, F: Nm, N: (id: string) => string, word: string): string | null {
  const ours = line.faction === viewer, theirs = line.other === viewer
  const f = F(line.faction), o = line.other !== undefined ? F(line.other) : '', w = line.with !== undefined ? F(line.with) : ''
  const at = line.node !== undefined ? N(line.node) : ''
  const n = line.n ?? 0, m = line.m ?? 0
  switch (line.id) {
    case 'yeoseotmaeul': return ours ? `The six villages were asked and agreed to fight ${o}. The army can set out from next ${word}.` : theirs ? `${f} asked its six villages and will fight us.` : `Rumor: ${f} asked its six villages and will fight ${o}.`
    case 'judge': return ours ? `King Suro's Judgment: the ruling of ${o} stopped our war with ${w}. We paid ${n} grain for it.` : theirs ? `${f} asked for our judgment and paid ${n} grain for it.` : line.with === viewer ? `${o} gave a ruling, and our war with ${f} has stopped.` : null
    case 'dalcheon': return ours ? 'The Dalcheon mine yields double iron. Its miners are not drafted.' : null
    case 'sonoe': return ours ? `${menN(n)} crossbowmen were raised in ${at}. Crossbows pierce shields.` : null
    case 'ireoseom': return ours ? `The people of ${at} rose up and drove out ${o}! The capital is ours again, but it lost many homes.` : theirs ? `The people of ${f} rose up in ${at} and drove out our garrison. We left the capital too thinly held.` : `Rumor: The people of ${f} rose up in ${at} and retook their capital.`
    case 'dalbeol': return ours ? `The Dalbeol earthen wall stands in ${at}, a stronghold in the middle of the plain.` : null
    case 'geumseong': return ours ? `We besieged ${at} directly.${n > 0 ? ` ${plural(n, 'nation')} allied with ${o} came to help.` : ''}` : theirs ? `${f} besieged our capital, ${at}, directly.` : null
    case 'julta': return ours ? `We joined hands with ${o}, walking the line between two great nations.${w !== '' ? ` ${w} is displeased.` : ''}` : line.with === viewer ? `${f} joined hands with ${o} and is walking the line between us.` : null
    case 'soebae': return ours ? `The iron ships set sail. We traded ${n} iron for ${m} grain.` : null
    case 'posang': return ours ? `The eight nations of the coast: we start out allied with ${o}. Garak hates us.` : null
    case 'chaekhwa': return ours ? `${o} trespassed on ${at} and must pay under Chaekhwa. Their morale broke in the first clash.` : theirs ? `We stepped onto ${f} land and must pay under Chaekhwa. Our army's morale fell.` : null
    case 'maljangrye': return ours ? `Autumn funeral: ${n > 0 ? `${n} oxen and horses were` : 'an ox was'} offered in a grand burial. Our heroes' bonds deepened.` : null
    case 'deongisoe': return ours ? `We paid for the draft with ${n} iron ingots. Iron is money here.` : null
    case 'girbikyeo': return ours ? `Making way: our envoys pass freely, and ${o} accepted our request.` : null
    case 'landIron': return ours ? 'Ironworking: upgrading arms cost less iron.' : null
    case 'landPort': return ours ? (m > 0 ? `We reached ${at} unseen by sea, sails down among the waves.` : `Sea Lanes: the navy in ${at} was drafted for half the timber.`) : null
    case 'landReeds': return ours ? (m > 0 ? `We closed in on ${at}, hidden in the reeds.` : `Summer floods washed away ${homesN(n)} homes in our riverside towns.`) : null
    case 'landHigh':
      if (ours && m > 0) return `Mountain Pass: the defenses of ${at} cost half as much.`
      return ours ? `We rolled boulders down the pass at ${at} and broke the morale of ${o}.` : theirs ? `Boulders came down the pass at ${at} and broke our army's morale.` : null
    case 'landPasture': return ours ? `We raised ${plural(n, 'horse')} on the open plain. They ate ${m} grain.` : null
    case 'landSodo': return ours ? (n > 0 ? 'Near Sodo: the rite cost half as much.' : 'We skipped the spring rite. Beside the Sodo, that shrinks this year\'s harvest.') : null
    default: return null
  }
}
