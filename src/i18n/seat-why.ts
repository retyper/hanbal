/**
 * 궁전 자리에 못 앉는 까닭 — src/realm/palace.ts seatBlocked 가 한국어로 돌려준다(판 규칙 쪽은 그대로) · 영어 화면이면 여기서 바꾼다 (12-07).
 */
import { lang } from './lang.ts'

const EN: Readonly<Record<string, string>> = {
  '나라가 없습니다': 'No realm',
  '비어 있습니다': 'Empty',
  '우리 장수가 아닙니다': 'Not one of our heroes',
  '앉을 수 없는 몸입니다': 'Not free to take a seat',
  '군주는 앉지 않습니다': 'The ruler does not take a seat',
  '군대를 이끌고 있습니다': 'Leading an army',
  '길 위에 있습니다': 'Away on the road',
  '다쳐 누웠습니다': 'Laid up with wounds',
  '도읍이 있어야 합니다': 'Needs a capital',
  '배우는 판에서는 짓지 않습니다': 'Not built in the tutorial',
  '이미 토성 궁성입니다': 'Already an earthen palace',
  '이 이야기에서는 큰 마루 집까지 짓습니다': 'This story builds up to the great hall only',
  '한 번을 쌓는 중입니다': 'A stage is being built',
}

export function seatWhyL(s: string | null): string | null {
  if (s === null || lang() !== 'en') return s
  const tier = /^궁궐 (\d+)단부터 앉힙니다$/.exec(s)
  return tier !== null ? `Opens at palace tier ${tier[1]}` : EN[s] ?? s
}
