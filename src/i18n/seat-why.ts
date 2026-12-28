/**
 * 못 하는 까닭 — 궁전 자리·쌓기(palace.ts) · 백성 부르기 · 원정 · 큰 잔치 · 터 닦기의 규칙이 한국어로 돌려준다(판 규칙 쪽은 그대로) · 영어 화면이면 여기서 바꾼다 (12-07 · 12-25 모두 여기로). 빠진 글은 tests/realm/en-no-hangul.test.ts 가 잡는다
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
  '이미 토성 궁성입니다': 'Already an Earthwork Palace',
  '이 이야기에서는 큰 마루 집까지 짓습니다': 'This story builds up to the great hall only',
  '한 번을 쌓는 중입니다': 'A stage is being built',
  // 백성 부르기 (economy.callWhy)
  '우리 고을이 아닙니다': 'Not one of our towns',
  '이번 계절엔 이미 불렀습니다': 'Already called people this season',
  '남의 군대가 머물러 백성이 오지 않습니다': 'People stay away while a foreign army is here',
  '곳간이 비어 백성을 먹일 수 없습니다': 'The granary is too empty to feed more people',
  '이 고을은 집이 꽉 찼습니다': 'Every house in this town is full',
  '곡식이 모자랍니다': 'Not enough grain',
  // 원정 (expedition.expBlock)
  '우리 장수만 보낼 수 있다': 'Only our own heroes can go',
  '군주는 나라를 비울 수 없다': 'The ruler cannot leave the nation',
  '벌써 원정 중이다': 'Already on an expedition',
  '다쳐 누워 있다': 'Laid up with wounds',
  '자리를 비웠다': 'Away',
  '군대를 이끌고 가는 중이다': 'Marching with an army',
  '이 땅에서는 닿지 않는다': 'Out of reach from this land',
  '바닷길은 포구가 있어야 간다': 'Sea routes need a harbor',
  '길 양식이 모자란다': 'Not enough grain for the road',
  // 큰 잔치 (wonders.feastBlocked) · 터 닦기 (works.clearBlocked)
  '지난 잔치의 여운이 남았습니다': 'It is too soon after the last feast',
  '곳간이 더 차야 합니다': 'The granary needs more grain first',
  '소도에는 터를 닦지 않는다': 'No lots can be cleared at a Sodo',
  '자리를 모두 열었습니다': 'Every seat is already open',
  '더 닦을 땅이 없다': 'No more land to clear',
}

export function whyL(s: string | null): string | null {
  if (s === null || lang() !== 'en') return s
  const tier = /^궁궐을 (\d+)단으로 높이면 자리를 하나 더 엽니다$/.exec(s)
  const exp = /^원정은 한꺼번에 (\d+)까지다$/.exec(s)
  if (exp !== null) return `Only ${exp[1]} expeditions at a time`
  return tier !== null ? `Palace tier ${tier[1]} opens one more seat` : EN[s] ?? s
}
