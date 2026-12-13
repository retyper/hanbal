import type { Kit } from '../raid/haebi.ts'
import { DUEL_WEAPONS } from './weapon-profile.ts'
import { duelRepresentatives } from './representative-roster.ts'

/**
 * 동작 전부(서기 · 걷기 · 평타 둘 · 막기 · 맞기 · 비기 · 쓰러짐)를 새로 그린 장수.
 * 그림과 칸 시간은 realm/omake/new-cast/motions.json 한 곳에만 있고 감상실과 겨루기가 같이 읽는다.
 * 이름과 무예는 본편 장수 자료와 같아야 한다 (tests/duel-cast.test.ts).
 */
const roster = [
  { sprite: 'hwalmi', id: 'goguryeo-2', mu: 6, name: '혜미', kit: 'bow', weapon: '활', portrait: 'w-65-goguryeo-hwalmi' },
  { sprite: 'irang', id: 'jomun-ruler', mu: 6, name: '이랑', kit: 'dagger', weapon: '단검', portrait: 'w-59-jomun-irang' },
  { sprite: 'hojin', id: 'sr-hojin', mu: 6, name: '호진', kit: 'axe', weapon: '도끼', portrait: 'g-82-saro-hojin' },
  { sprite: 'onjo', id: 'mh-onjo', mu: 6, name: '온조', kit: 'sword', weapon: '검', portrait: 'g-71-baekje-onjo' },
  { sprite: 'gureum', id: 'goryong-ruler', mu: 4, name: '구름', kit: 'spear', weapon: '창', portrait: 'w-49-goryong-gureum' },
  { sprite: 'halla', id: 'tamna-ruler', mu: 4, name: '한라', kit: 'magic', weapon: '도술', portrait: 'w-58-tamna-halla' },
  { sprite: 'bira', id: 'michuhol-ruler', mu: 4, name: '비라', kit: 'whip', weapon: '채찍', portrait: 'w-28-michuhol-bira' },
  { sprite: 'oi', id: 'jm-oi', mu: 7, name: '오이', kit: 'spear', weapon: '창', portrait: 'g-16-goguryeo-gaema-commander' },
  { sprite: 'goeun', id: 'wander-18', mu: 3, name: '고은', kit: 'magic', weapon: '부채', portrait: 'w-01-silla-princess' },
  { sprite: 'danbi', id: 'sr-danbi', mu: 7, name: '단비', kit: 'bow', weapon: '활', portrait: 'w-90-saro-danbi' },
  { sprite: 'areum', id: 'wander-16', mu: 5, name: '아름', kit: 'axe', weapon: '도끼', portrait: 'w-20-gaya-smith-daughter' },
  { sprite: 'mari', id: 'jm-mari', mu: 6, name: '마리', kit: 'spear', weapon: '창', portrait: 'g-92-goguryeo-mari' },
  { sprite: 'byeol', id: 'byeokjin-ruler', mu: 4, name: '별', kit: 'sword', weapon: '검', portrait: 'w-62-byeokjin-byeol' },
  { sprite: 'daeso', id: 'jm-daeso', mu: 7, name: '대소', kit: 'sword', weapon: '검', portrait: 'g-67-buyeo-daeso' },
  { sprite: 'noeul', id: 'saro-2', mu: 6, name: '노을', kit: 'bow', weapon: '활', portrait: 'w-66-saro-noeul' },
  { sprite: 'aryeong', id: 'sr-aryeong', mu: 3, name: '알영', kit: 'spear', weapon: '창', portrait: 'l-L7-aryeong' },
  { sprite: 'soebi', id: 'guya-3', mu: 6, name: '쇠비', kit: 'axe', weapon: '망치', portrait: 'w-30-guya-soebi' },
  { sprite: 'hyeokgeose', id: 'sr-hyeokgeose', mu: 6, name: '혁거세', kit: 'sword', weapon: '검', portrait: 'g-74-saro-hyeokgeose' },
  { sprite: 'suro', id: 'gj-suro', mu: 7, name: '수로', kit: 'sword', weapon: '검', portrait: 'g-96-garak-suro' },
  { sprite: 'heo', id: 'gj-heo', mu: 3, name: '허황옥', kit: 'spear', weapon: '창', portrait: 'l-L3-heo-hwangok' },
  { sprite: 'hyeopbo', id: 'jm-hyeopbo', mu: 5, name: '협보', kit: 'sword', weapon: '검', portrait: 'g-06-strategist' },
  { sprite: 'beomi', id: 'sr-jinji-1', mu: 6, name: '범이', kit: 'spear', weapon: '창', portrait: 'w-93-saro-beomi' },
] as const satisfies readonly { sprite: string; id: string; mu: number; name: string; kit: Kit; weapon: string; portrait: string }[]

export const duelCast = roster.map(hero => ({ ...hero, reach: DUEL_WEAPONS[hero.kit].reach }))

export const duelCastMember = (sprite: string) => duelCast.find(hero => hero.sprite === sprite)

/** 겨루기에서 고를 수 있는 장수 전부 — 대표 여덟 먼저 */
export const duelHeroes = [...duelRepresentatives, ...duelCast]
export const duelHero = (sprite: string) => duelHeroes.find(hero => hero.sprite === sprite)
