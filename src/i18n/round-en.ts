/**
 * 영어 화면의 싸움 이야기(prose.roundStory) · 나라 사이에 있었던 일(prose.deedText) — 12-24.
 * 한국어와 같은 차례 · 같은 문턱. 쪽은 「우리/적」 또는 나라 이름으로 받아 we · the enemy · 이름으로 부른다.
 */
import type { UnitKind } from '../realm/battle.ts'
import type { StoryCtx } from '../realm/data/prose.ts'
import { groupOf } from '../realm/tactics.ts'
import type { Art, Cmd, Deed, Grp, Realm, RoundLog, RoundOrder } from '../realm/types.ts'
import { P } from '../tune/params.ts'
import { menN } from './heads.ts'
import { enName } from './names.ts'
import { capEn, unitsEn } from './report-en.ts'
import { rn } from './roman.ts'

type S = 'a' | 'd'
const ix = (s: S): 0 | 1 => (s === 'a' ? 0 : 1)
const opp = (s: S): S => (s === 'a' ? 'd' : 'a')
const GRP: Record<Grp, string> = { front: 'front line', bows: 'archers', horse: 'cavalry' }

/** 명령마다 그 무리가 한 일 — 지난 일 꼴 */
const DID: Readonly<Partial<Record<Cmd, string>>> = {
  charge: 'lowered their spears and charged', hold: 'locked shields and held firm', open: 'opened ranks to clear a path for the archers',
  ford: 'blocked the ford', rocks: 'rolled boulders down the slope', gate: 'stormed the gate', ram: 'rammed with their prows',
  volley: 'loosed a rain of arrows', counter: 'aimed at the archers across the field', fire: 'loosed fire arrows', height: 'shot down from the high ground',
  flank: 'swung around the side', punch: 'burst out through the front line', pursue: 'chased the wavering foe', guard: 'stood guard by their hero',
}
const did = (c: Cmd): string => DID[c] ?? 'stood their ground'

export function roundStoryEn(rd: RoundLog, prev: RoundLog | undefined, c: StoryCtx): string[] {
  const acts = rd.acts ?? []
  const raw = (s: S): string => c.side[ix(s)]
  /** 주어 · 꾸밈말 · 임자말 */
  const who = (s: S): string => (raw(s) === '우리' ? 'we' : raw(s) === '적' ? 'the enemy' : rn(raw(s)))
  const adj = (s: S): string => (raw(s) === '우리' ? 'our' : raw(s) === '적' ? 'enemy' : rn(raw(s)))
  const the = (s: S): string => (raw(s) === '우리' ? 'our' : `the ${adj(s)}`)
  const units = (s: S, g: Grp | 'lead' | undefined): string => {
    if (g === undefined || g === 'lead') return 'hero'
    const m = c.mix[ix(s)]
    const ks = (Object.keys(m) as UnitKind[]).filter((k) => (m[k] ?? 0) > 0 && groupOf(k) === g).sort((p, q) => (m[q] ?? 0) - (m[p] ?? 0))
    return ks.length === 0 ? GRP[g] : ks.slice(0, 2).map(unitsEn).join(' and ')
  }
  /** 「180 of our spearmen」 · 「180 enemy spearmen」 */
  const some = (n: number, s: S, g: Grp | 'lead' | undefined): string => g === undefined || g === 'lead' ? `${the(s)} hero` : raw(s) === '우리' ? `${menN(n)} of our ${units(s, g)}` : `${menN(n)} ${adj(s)} ${units(s, g)}`
  const troops = (n: number, s: S): string => (raw(s) === '우리' ? `${menN(n)} of our troops` : `${menN(n)} ${adj(s)} troops`)
  const heroOf = (s: S): string => { const h = c.hero[ix(s)]; return h !== null ? rn(h) : `${the(s)} hero` }
  const named = (id: string | undefined, s: S): string => { const n = id !== undefined ? c.names?.[id] : undefined; return n !== undefined ? rn(n) : heroOf(s) }
  const orderOf = (s: S): RoundOrder | undefined => (s === 'a' ? rd.oa : rd.od)
  const out: string[] = []
  const say = (x: string): void => { out.push(capEn(x)) }

  for (const a of acts) {
    if (a.g !== 'lead') continue
    const x = a.s, y = opp(x)
    const h = named(a.hero, x)
    if (a.c === 'art' && a.art !== undefined) {
      const tl = a.tl ?? 0
      const line: Record<Art, string> = {
        snipe: `${h} drew a bow and hit ${heroOf(y)}. Unease spread through ${the(y)} ranks.`,
        rite: `A shaman's rite began in the camp of ${h}. The drums and bells stirred ${the(x)} troops.`,
        sway: a.res === 'hit' ? `${h} called out that all who dropped their weapons would live. ${troops(tl, y)} laid down their spears.` : `${h} called on them to surrender, but ${the(y)} troops did not budge.`,
        stand: `${h} called a hundred soldiers by name and told them to hold. ${capEn(the(x))} troops gritted their teeth.`,
        ambush: a.res === 'hit' ? `A swift band under ${h} took a side path and struck first. ${some(tl, y, a.tg)} fell.` : `A swift band under ${h} took a side path but found nothing to strike.`,
        vanguard: a.breakthrough !== undefined
          ? `Vanguard breakthrough by ${h}: ${a.breakthrough}/3. ${a.breakthrough > 0 ? `${troops(tl, y)} in the front line fell, and ${the(x)} front line pushed through the gap.` : 'They could not break through and rejoined the main force. The awakening holds.'}`
          : `${h} drew a sword and took the lead. ${capEn(the(x))} front line roared.`,
        feint: a.res === 'won' ? `${h} pretended to retreat, and ${the(y)} troops rushed in, straight into a waiting flank attack.` : `${h} pretended to retreat, but ${the(y)} troops did not follow.`,
        order: `${h} pulled the broken ranks together. ${capEn(the(x))} line stands again.`,
        shout: `${h} gave a great shout and rallied the troops. ${capEn(the(x))} morale rose.`,
      }
      say(line[a.art])
    } else if (a.c === 'wake' && a.wake !== undefined) {
      const line: Record<typeof a.wake, string> = {
        earth: `Like a bear rising, ${the(x)} line took root in the earth. It will not break in this battle.`,
        wind: `A wind like crane wings rose, and ${the(y)} arrows scattered in the air.`,
        fire: `Like a roaring tiger, ${the(x)} troops will not give ground even when pushed.`,
        water: `A dragon raised the crest of a wave, and one by one ${the(x)} fallen troops stood up again.`,
        bolt: `A hawk soared high over ${the(y)} lines. In this battle, ${the(y)} moves are seen first.`,
      }
      say(`${h} burned one flame. ${line[a.wake]}`)
    } else if (a.c === 'retreat') {
      say(a.res === 'fail' ? `${who(x)} beat the gong to pull back, but ${the(y)} troops gave chase and cut down ${menN(a.sl ?? 0)}.` : `${who(x)} beat the gong and pulled back, losing ${menN(a.sl ?? 0)} on the way.`)
    } else if (a.c === 'duel') {
      say(`${h} stepped forward and dueled ${heroOf(y)}: ${a.res === 'won' ? `${heroOf(y)} was thrown from the saddle, and unease spread through ${the(y)} troops.` : `${h} was driven back, wounded, and unease spread through ${the(x)} troops.`}`)
    } else if (a.c === 'capture') {
      const yo = orderOf(y)
      const where = (c.mix[ix(x)].horse ?? 0) > 0 ? 'rode around the flank' : yo?.front === 'open' ? 'slipped through the open front line' : 'squeezed through the front line'
      const guard = `${menN(a.guard ?? 0)} ${yo?.horse === 'guard' ? 'guards ringed by cavalry' : 'guards'}`
      say(a.res === 'ok' ? `a swift band of ${troops(a.n, x)} ${where}, broke through ${guard} and captured ${named(a.hero, y)}!`
        : `a swift band of ${troops(a.n, x)} ${where} but was stopped by ${guard}. They lost ${menN(a.sl ?? 0)} and turned back.`)
    }
  }

  const fr = acts.filter((a) => a.g === 'front' && a.tg === 'front')
  if (fr.length > 0) {
    const win = fr.find((a) => a.res === 'won')
    const lose = fr.find((a) => a.res === 'lost')
    const p = fr[0]!, q = fr[1]
    if (win !== undefined) {
      const x = win.s, y = opp(x), yc = orderOf(y)?.front
      const why = win.c === 'hold' || win.c === 'ford' || win.c === 'rocks' ? `${the(y)} charge broke against the shield wall`
        : win.c === 'open' ? `${the(y)} shield wall stood still and became a target`
          : yc === 'open' ? `they drove through ${the(y)} open front line`
            : lose !== undefined || yc === 'hold' ? `${the(y)} wavering shield wall gave way` : `${the(y)} ${units(y, 'front')} were pushed back`
      say(`${some(win.n, x, 'front')} ${did(win.c)}, and ${why}. ${troops(win.tl ?? 0, y)} in the front line fell. ${capEn(who(x))} lost ${(win.sl ?? 0) > 0 ? menN(win.sl ?? 0) : 'no one'}.`)
    } else if (p.res === 'stall') {
      say(q !== undefined ? `${some(p.n, p.s, 'front')} and ${some(q.n, q.s, 'front')} faced each other, but both held back.` : `${some(p.n, p.s, 'front')} ${did(p.c)}.`)
    } else if (q !== undefined) {
      const shaky = (p.c === 'hold' && q.c === 'charge') || (p.c === 'charge' && q.c === 'hold')
      say(`${some(p.n, p.s, 'front')} ${did(p.c)}, while ${some(q.n, q.s, 'front')} ${did(q.c)}. ${shaky ? 'The wavering shield wall could not stop the charge. ' : ''}${troops(p.sl ?? 0, p.s)} and ${troops(q.sl ?? 0, q.s)} fell.`)
    } else say(`${some(p.n, p.s, 'front')} ${did(p.c)}. ${troops(p.tl ?? 0, opp(p.s))} fell.`)
  }

  const rest = acts.filter((a) => a.g !== 'lead' && !(a.g === 'front' && a.tg === 'front') && a.c !== 'guard' && !(a.c === 'punch' && a.res === 'hit'))
    .filter((a) => (a.tl ?? 0) > 0 || a.res === 'blocked' || a.res === 'wasted' || a.res === 'fail')
    .sort((p, q) => (q.tl ?? 0) - (p.tl ?? 0))
  for (const a of rest) {
    if (out.length >= 3) break
    const x = a.s, y = opp(x)
    const me = some(a.n, x, a.g), hit = some(a.tl ?? 0, y, a.tg)
    if (a.c === 'charge') say(`${the(x)} charge carried on into ${the(y)} ${units(y, a.tg)}. ${menN(a.tl ?? 0)} fell.`)
    else if (a.c === 'punch') say(`${me} burst out through the front line but crashed into ${the(y)} shield wall and suffered badly.`)
    else if (a.c === 'fire') say(a.res === 'fail' ? `${me} loosed fire arrows, but the wind turned and blew the flames back.` : `${me} loosed fire arrows. The flames spread through ${the(y)} lines, and ${menN(a.tl ?? 0)} fell.`)
    else if (a.res === 'wasted') say(a.c === 'pursue' ? `${me} gave chase, but ${the(y)} line had not wavered yet. It was for nothing.` : `${me} found no archers to shoot back at and wasted their arrows.`)
    else if (a.c === 'flank' && a.res === 'blocked') say(`${me} swung around the side, but ${the(y)} cavalry blocked them. ${troops(a.tl ?? 0, y)} and ${troops(a.sl ?? 0, x)} fell.`)
    else if (a.c === 'flank') say(`${me} swung around and hit the flank. ${hit} fell.`)
    else if (a.res === 'won') say(`${me} rained arrows over the shield wall. ${hit} fell.`)
    else say(`${me} ${did(a.c)}. ${hit} fell.`)
  }

  for (const s of ['a', 'd'] as const) {
    const m = s === 'a' ? rd.ma : rd.md
    const was = prev === undefined ? c.m0[ix(s)] : s === 'a' ? prev.ma : prev.md
    const base = Math.max(0.05, c.m0[ix(s)])
    if (rd.ev !== 'capture-ok' && rd.ev !== 'retreat' && m / base < P.realm.tacHoldSteady && was / base >= P.realm.tacHoldSteady) say(`${the(s)} line is wavering. The banners tilt and the ranks thin out.`)
  }
  return out
}

type Told = { text: string; tone: 'good' | 'bad' | 'us' | 'plain' }

export function deedEn(r: Realm, viewer: string, other: string, d: Deed): Told {
  const o = rn(r.factions[other]?.name ?? '?')
  const n = d.n !== undefined ? rn(r.nodes[d.n]?.name ?? '?') : '?'
  const ask = (d.ask === undefined ? 'request' : (d.ask.startsWith('a:') ? enName('askKind', d.ask.slice(2)) : enName('ask', d.ask)) ?? 'request').toLowerCase()
  const we = d.by === viewer
  const us = (a: string, b: string, tone: 'good' | 'bad'): Told => (we ? { text: a, tone: 'us' } : { text: b, tone })
  switch (d.k) {
    case 'take': return us(`We took ${n} from ${o}`, `${o} took ${n} from us`, 'bad')
    case 'gift': return us(`We sent ${o} a gift`, `${o} sent us a gift`, 'good')
    case 'yes': return us(`We accepted a proposal from ${o}: ${ask}`, `${o} accepted our proposal: ${ask}`, 'good')
    case 'no': return us(`We refused a proposal from ${o}: ${ask}`, `${o} refused our proposal: ${ask}`, 'bad')
    case 'kept': return us(`We kept our promise and struck ${n}`, `${o} struck ${n} as promised`, 'good')
    case 'broke': return us(`We broke our promise to strike ${n}`, `${o} broke its promise to strike ${n}`, 'bad')
    case 'plot': return us(`Our scheme against ${o} was exposed`, `A scheme by ${o} against us was exposed`, 'bad')
    case 'rel': {
      const st = d.st ?? 'neutral'
      const theirs = d.by === other
      if (st === 'ally') return { text: `We formed an alliance with ${o}`, tone: 'good' }
      if (d.why === 'sow') return { text: `Someone turned us and ${o} against each other: ${(enName('rel', st) ?? st).toLowerCase()}`, tone: 'plain' }
      if (st === 'war') {
        if (we) return { tone: 'us', text: d.why === 'council' ? `Our six villages agreed to fight ${o}` : d.why === 'rescue' ? `We went to war with ${o} to save an ally`
          : d.why === 'betray' ? `We broke our pact and attacked ${o}` : d.why === 'tribute' || d.why === 'demand' ? `${o} refused our demand, and it came to war` : `We marched into ${o}, and it came to war` }
        if (theirs) return { tone: 'bad', text: d.why === 'council' ? `${o} asked its six villages and chose to fight us` : d.why === 'rescue' ? `${o} went to war with us to save an ally` : d.why === 'league' ? `${o} joined a league against us`
          : d.why === 'betray' ? `${o} broke our pact and invaded` : d.why === 'attack' ? `${o} invaded our land` : d.why === 'tribute' || d.why === 'demand' ? `We refused their demand, and ${o} went to war` : d.why === 'plot' ? `Our scheme was exposed, and ${o} went to war` : `${o} declared war on us` }
        return { text: `War broke out with ${o}`, tone: 'plain' }
      }
      if (st === 'truce') {
        if (d.why === 'distrust') return { text: `${o} trusted us less and ended the alliance, leaving a truce`, tone: 'bad' }
        return d.why === 'expire' ? { text: `The alliance with ${o} fell back to a truce`, tone: 'plain' } : { text: `We made a truce with ${o}`, tone: 'good' }
      }
      if (d.why === 'break') return us(`We broke our pact with ${o}`, `${o} broke its pact with us`, 'bad')
      if (d.why === 'distrust') return { text: `${o} stopped trusting us and ended our pact`, tone: 'bad' }
      return { text: d.why === 'expire' ? `The truce with ${o} ended` : `Relations with ${o} became neutral`, tone: 'plain' }
    }
  }
}
