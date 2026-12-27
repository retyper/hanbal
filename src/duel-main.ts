/// <reference types="vite/client" />
/**
 * 장수 겨루기 시험판 (duel.html) — 주소에 ?me=aryeong&foe=haebi&muMe=5&muFoe=5&tier=1&seed=1
 * 화면·손·소리는 src/duel/view.ts (본편 전투판도 같은 것을 띄운다).
 */
import './duel/arena-controls.css'
import {duelCastMember, duelHero} from './duel/cast-roster.ts'
import {showRepresentativeSelect} from './duel/representative-select.ts'
import { mountDuel } from './duel/view.ts'
import { loadRoster } from './raid/link.ts'
import { GEN_OWN, HERO_BUST } from './realm/data/art.ts'
import { guardMedia } from './ui/media-guard.ts'
import { watchMarks } from './ui/marks.ts'
import { P } from './tune/params.ts'
declare const __DUEL_CAST_NAMES__: Readonly<Record<string, string | undefined>>
guardMedia() // 그림 길게 누름 메뉴·끌기 막기 (11-19)
watchMarks(document.body, `${import.meta.env.BASE_URL}realm/`) // 글 속 이모지를 게임 표식 그림으로 (12-27)

const params = new URLSearchParams(location.search)
const num = (k: string, d: number): number => { const v = Number(params.get(k)); return params.get(k) !== null && Number.isFinite(v) ? v : d }
const NAMES: Record<string, string> = {
  aryeong: '알영', haebi: '해비', jumong: '주몽', soseono: '소서노', onjo: '온조', ara: '아라', gamsil: '감실', mir: '궁수 미르', soebi: '쇠비', eomni: '엄니',
  malgalgi: '말갈기', daeso: '대소', hyeokgeose: '혁거세', duman: '두만', heo: '허황옥', irang: '이랑', gureum: '구름', beombal: '범발', dalli: '달리',
}
/** 각성했어도 이름·초상은 원래 장수의 것이고 전투 띠는 고른 형태 그대로다. */
const side = (sprite: string, mu: number) => {
  const base = sprite.replace(/^aw[12]-/, '')
  const owner = Object.entries(GEN_OWN).find(([id, key]) => key === base && HERO_BUST[id] !== undefined)?.[0]
  const saved = loadRoster().find(hero => hero.id === owner || (base !== sprite && hero.awake === sprite))
  const id = owner ?? saved?.id
  const portrait = id !== undefined && Object.hasOwn(HERO_BUST, id) ? HERO_BUST[id] : undefined
  const knownName = Object.hasOwn(NAMES, base) ? NAMES[base] : saved?.name ?? duelHero(base)?.name
  const castName = id !== undefined && Object.hasOwn(__DUEL_CAST_NAMES__, id) ? __DUEL_CAST_NAMES__[id] : undefined
  const name = knownName ?? castName ?? (portrait === undefined ? sprite : base)
  return { name, mu, sprite, ...(portrait !== undefined ? { portrait } : {}) }
}
/** 배경 시험 — ?bg=pass (battle-<이름>.jpg) · 없는 이름은 들판 */
const bgKey = params.get('bg') ?? '', bg = Object.hasOwn(P.duel.bgGround, bgKey) ? { bg: `${import.meta.env.BASE_URL}realm/battle/battle-${bgKey}.jpg` } : {}
const meKey = params.get('me') ?? 'aryeong'
const foeKey = params.get('foe') ?? 'haebi'
if (params.get('set') === 'representative') {
  const pick=(sprite:string)=>duelHero(sprite)??duelCastMember(sprite), me=pick(meKey), foe=pick(foeKey)
  if (params.has('me') && params.has('foe') && me && foe) {
    void mountDuel({me:{...me,mu:num('muMe',me.mu)},foe:{...foe,mu:num('muFoe',foe.mu)},
      tier:num('tier',1),seed:num('seed',1),standalone:true,...bg,representative:true})
  } else {
    showRepresentativeSelect(params)
  }
} else {
  void mountDuel({me:side(meKey,num('muMe',5)),foe:side(foeKey,num('muFoe',5)),
    tier:num('tier',1),seed:num('seed',1),standalone:true,...bg})
}
