import { P } from '../tune/params.ts'
import type { Outcome } from './battle.ts'
import { edgeOf } from './tactics.ts'

export function fieldGrade(winner: number, end: string, squads: readonly {side:0|1; men:number}[], morale: readonly number[]): Outcome {
  if (winner !== 0 && winner !== 1) return 'draw'
  const power: [number,number] = [0,0]
  for (const q of squads) power[q.side] += q.men*morale[q.side]!
  const broken = end === 'men' || end === 'morale' || end === 'retreat'
  const decisive = end === 'capture' || (broken && edgeOf(power[winner],power[1-winner]!) >= P.realm.tacRoutShare)
  return winner === 0 ? (decisive ? 'rout' : 'win') : (decisive ? 'routed' : 'lose')
}
