/**
 * 판이 끝났나. 이긴 뒤 「계속하기 (무한 모드)」로 이어 하는 판은 끝난 것이 아니다.
 * outcome 만 보던 화면이 이어 하는 판에서 사건 카드를 감춰, 답을 못 고른 채 저절로 걸렸다 (비평 12-27)
 */
import type { Realm } from './types.ts'

export const runOver = (r: Pick<Realm, 'outcome' | 'endless'>): boolean => r.outcome != null && r.endless !== true
