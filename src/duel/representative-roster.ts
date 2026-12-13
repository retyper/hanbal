import { DUEL_WEAPONS } from './weapon-profile.ts'
import type {Kit} from '../raid/haebi.ts'

// The order is the column order of the guard atlas.
const roster = [
  {sprite:'ara',mu:5,name:'아라',kit:'sword',weapon:'검',portrait:'w-04-gaya-swordswoman'},
  {sprite:'haebi',mu:4,name:'해비',kit:'axe',weapon:'도끼',portrait:'w-95-michuhol-haebi'},
  {sprite:'sori',mu:4,name:'소리',kit:'dagger',weapon:'단검',portrait:'w-11-assassin'},
  {sprite:'haesol',mu:3,name:'해솔',kit:'spear',weapon:'창',portrait:'w-63-us-haesol'},
  {sprite:'jumong',mu:9,name:'주몽',kit:'bow',weapon:'활',portrait:'g-64-jumong'},
  {sprite:'base-g-38-chopal-palmae',mu:6,name:'팔매',kit:'sling',weapon:'돌팔매',portrait:'g-38-chopal-palmae'},
  {sprite:'gaon',mu:2,name:'가온',kit:'magic',weapon:'방울',portrait:'w-19-buyeo-fur-princess'},
  {sprite:'malgalgi',mu:7,name:'말갈기',kit:'whip',weapon:'채찍',portrait:'w-77-sabeol-malgalgi'},
] as const satisfies readonly {sprite:string,name:string,mu:number,kit:Kit,weapon:string,portrait:string}[]

export const duelRepresentatives = roster.map(hero => ({...hero, reach:DUEL_WEAPONS[hero.kit].reach}))

export function duelRepresentative(sprite:string){
  return duelRepresentatives.find(hero=>hero.sprite===sprite)
}
