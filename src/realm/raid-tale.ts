import type { Realm } from './types.ts'
import { DEMO } from './edition.ts'

/** 한내 들을 지나 진위를 얻은 뒤에 열리는 을음의 설화. */
export const JINWI_TALE = { id: 'jinwi', hero: 'mh-eureum', node: 'mh-jinwi', stage: 'ford' } as const

export const isJinwiTaleCampaign = (r: Realm): boolean => !DEMO && r.region === 'mahan' && r.player === 'baekje'

export function jinwiTaleOf(r: Realm, id: string): 'open' | 'won' | null {
  if (!isJinwiTaleCampaign(r) || id !== JINWI_TALE.hero || r.heroes[id]?.faction !== r.player) return null
  if (r.jinwiTale === 'won') return 'won'
  return r.jinwiTale === 'open' || r.nodes[JINWI_TALE.node]?.owner === r.player ? 'open' : null
}

/** 고을을 다시 빼앗겨도 그때 들은 이야기는 남는다. 기존 저장에서의 점령도 이어받는다. */
export function noteJinwiTale(before: Realm, after: Realm): void {
  if (!isJinwiTaleCampaign(after) || after.jinwiTale !== undefined) return
  if (jinwiTaleOf(before, JINWI_TALE.hero) === 'open' || jinwiTaleOf(after, JINWI_TALE.hero) === 'open') after.jinwiTale = 'open'
}

export function winJinwiTale(r: Realm, hero: string): boolean {
  if (jinwiTaleOf(r, hero) !== 'open') return false
  r.jinwiTale = 'won'
  return true
}
