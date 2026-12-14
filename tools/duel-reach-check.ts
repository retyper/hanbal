/**
 * 겨루기에서 그려진 무기 끝과 규칙의 닿는 거리가 얼마나 어긋나나 (형 12-14 「공격범위도 어이없었고」)
 *   node --experimental-strip-types tools/duel-reach-check.ts
 * 판 1000×428 기준 화소. 「끝」= 때리는 칸에서 무기 끝이 발에서 앞으로 나간 거리 · 「규칙」= 몸 가장자리에 닿는 거리(reach).
 * 틈 = 규칙 − 끝 − 상대 몸통 반쪽. 크면 안 닿은 것처럼 보이는데 맞고, 많이 작으면 지나갔는데 안 맞는다.
 */
import { readFileSync } from 'node:fs'
import { castWeapon, type CastActor } from '../src/duel/cast-motion.ts'
import { DUEL_WEAPONS, isRangedWeapon } from '../src/duel/weapon-profile.ts'
import { kitOfSprite } from '../src/raid/hero-kit.ts'

const UNIT = 8.6, HALF_BODY = 22
const actors = JSON.parse(readFileSync(new URL('../public/realm/omake/new-cast/motions.json', import.meta.url), 'utf8')) as CastActor[]
const rows = actors.flatMap(actor => {
  const kit = kitOfSprite(actor.sprite.replace(/^aw1-/, ''))
  if (isRangedWeapon(kit)) return []
  return [(['basicA', 'basicB'] as const).reduce<Record<string, string | number>>((row, action) => {
    const tip = castWeapon(actor, action)?.tip.x
    return { ...row, [action]: tip === undefined ? 0 : Math.round(tip), [`틈${action.at(-1)}`]: tip === undefined ? 0 : Math.round((DUEL_WEAPONS[kit].reach + 2) * UNIT - tip - HALF_BODY) }
  }, { 장수: actor.sprite, 무기: kit, 규칙: Math.round((DUEL_WEAPONS[kit].reach + 2) * UNIT) })]
})
console.table(rows)
for (const kit of new Set(rows.map(r => r['무기']))) {
  const gaps = rows.filter(r => r['무기'] === kit).flatMap(r => [r['틈A'] as number, r['틈B'] as number]).sort((a, b) => a - b)
  console.log(kit, '틈 가운데값', gaps[gaps.length >> 1], '범위', gaps[0], '~', gaps.at(-1))
}
