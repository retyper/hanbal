/**
 * 조정 건의의 말 (realm/court.ts · 형 12-25) — 결 여섯에 다섯 마디씩, 자리를 청하는 말 셋. 한국어 · 영어.
 * 군주에게 하는 말이라 문장마다 하옵소서체 (docs/realm/SAGEUK-STYLE.md · tools/sageuk-lint.ts). 목소리 녹음은 없다.
 * 고르기는 굴림이 없다: 사람마다 첫 마디가 다르고, 건의가 열릴 때마다 다음 마디로 넘어가 다섯 번 안에는 같은 말을 안 한다.
 */
import { lang } from '../../i18n/lang.ts'
import type { CourtAct } from '../../realm/types.ts'

/** 말의 갈래 — 부를 빈 집이 없는 베푸는 재상은 feed · 짓는 것이 없는 셈하는 재상은 levy */
export type CourtTalk = CourtAct | 'feed' | 'levy'

const SAYS: Readonly<Record<CourtTalk, readonly string[]>> = {
  call: [
    '곳간을 여시옵소서. 빈 집마다 연기가 오를 것이옵니다.',
    '길 위에서 떠는 백성이 많사옵니다. 우리 땅으로 부르시옵소서.',
    '쌓아 둔 곡식보다 밥 짓는 집이 나라의 힘이옵니다.',
    '빈 집을 그냥 두면 쥐만 드나드옵니다. 사람을 들이시옵소서.',
    '한 그릇의 밥이 한 집을 얻사옵니다. 문을 열어 주시옵소서.',
  ],
  rush: [
    '짓던 것을 먼저 끝내시옵소서. 반만 지은 집에는 비가 새옵니다.',
    '셈을 마쳤사옵니다. 지금 곡식을 더 내면 이달 안에 끝나옵니다.',
    '일꾼을 한곳에 모으겠사옵니다. 늦출수록 손해가 커지옵니다.',
    '새 일을 벌이기보다 벌인 일을 거두시옵소서.',
    '품삯을 미리 내어 주시옵소서. 이달 안에 지붕을 올리겠사옵니다.',
  ],
  feed: [
    '군사들의 솥이 비었사옵니다. 오늘 하루는 배불리 먹이시옵소서.',
    '주린 군사는 나라를 지키지 못하옵니다. 곡식을 풀어 주시옵소서.',
    '따뜻한 국 한 그릇이 천 마디 호령보다 낫사옵니다.',
    '추운 성벽 위에 선 이들을 먼저 돌보시옵소서.',
  ],
  levy: [
    '장부를 맞추어 보았사옵니다. 새는 곡식이 적지 않사옵니다.',
    '걷힌 세와 적힌 세가 다르옵니다. 소신이 바로잡겠사옵니다.',
    '곳간은 하루아침에 비지 않사옵니다. 새는 곳부터 막으시옵소서.',
    '큰 고을 몇 곳만 살펴도 곡식이 나올 것이옵니다. 맡겨 주시옵소서.',
    '눈금 하나가 어긋나면 한 해 농사가 어긋나옵니다. 되를 다시 재겠사옵니다.',
  ],
  arm: [
    '낡은 창으로는 이길 수 없사옵니다. 쇠를 내어 주시옵소서.',
    '군사들의 칼날이 무디옵니다. 싸움터에 서기 전에 갈아 주시옵소서.',
    '쇠를 곳간에 재워 두면 녹이 슬 뿐이옵니다. 군사의 손에 쥐여 주시옵소서.',
    '좋은 무기 하나가 군사 하나를 살려 돌아오게 하옵니다.',
    '소장이 앞장서 치겠사옵니다. 다만 저들에게 쓸 만한 무기를 주시옵소서.',
  ],
  guard: [
    '국경이 비어 있사옵니다. 소장이 길목을 막겠사옵니다.',
    '이웃이 조용한 때가 가장 위태로운 때이옵니다. 횃불을 늘리시옵소서.',
    '값은 들지 않사옵니다. 길목마다 눈을 세워 두겠사옵니다.',
    '적은 우리가 잠든 밤을 고를 것이옵니다. 먼저 깨어 있겠사옵니다.',
    '성벽보다 먼저 지켜야 할 것은 길이옵니다. 소장에게 맡겨 주시옵소서.',
  ],
  heaven: [
    '하늘의 뜻을 먼저 물으시옵소서.',
    '새들이 낮게 나옵니다. 소신이 하늘에 여쭙겠사옵니다.',
    '정성이 닿으면 큰 화도 작아지는 법이옵니다.',
    '방울이 밤새 울었사옵니다. 다가올 철을 살펴보시옵소서.',
    '제단에 불을 올리겠사옵니다. 하늘이 답을 줄 것이옵니다.',
  ],
  heart: [
    '칼로 얻은 땅은 마음으로 지키는 것이옵니다. 소신이 다독이겠사옵니다.',
    '사람의 마음은 문과 같사옵니다. 두드리면 열릴 것이옵니다.',
    '말 한마디가 백 자루 창보다 깊이 들어가옵니다. 소신을 보내 주시옵소서.',
    '서운함은 작을 때 풀어야 하옵니다. 술 한 동이면 넉넉하옵니다.',
    '굳은 얼굴 뒤에도 사연이 있사옵니다. 소신이 들어 보겠사옵니다.',
  ],
}
const WANT: readonly string[] = [
  '여러 번 소인의 말을 들어 주셨사옵니다. 이제 자리를 주시옵소서.',
  '문밖에서 아뢰기에는 할 일이 많사옵니다. 조정에 앉혀 주시옵소서.',
  '그 자리의 일이라면 감히 자신이 있사옵니다. 맡겨 주시옵소서.',
]

const SAYS_EN: Readonly<Record<CourtTalk, readonly string[]>> = {
  call: [
    'Open the granary, my lord. Every empty house will have smoke by winter.',
    'Families are shivering on the roads. Call them to our land.',
    'A cooking fire is worth more to us than a full storehouse.',
    'Empty houses only shelter mice. Let us fill them with people.',
    'One bowl of rice wins one household. Open the gates, my lord.',
  ],
  rush: [
    'Finish what we have begun, my lord. A half-built roof keeps out no rain.',
    'I have done the sums. A little more grain, and it is done this month.',
    'Let me gather the workers in one place. Every delay costs us more.',
    'Before we start anything new, let us finish the old.',
    'Pay the workers now, and I will have the roof up within the month.',
  ],
  feed: [
    'The soldiers\' pots are empty, my lord. Let them eat well today.',
    'A hungry army cannot guard a nation. Share the grain with them.',
    'A bowl of hot soup does more than a thousand orders.',
    'Look first to those who stand on the cold walls.',
  ],
  levy: [
    'I checked the ledgers, my lord. Too much grain is slipping away.',
    'What we collect and what is written do not match. Let me set it right.',
    'No granary empties overnight. Let us stop the leaks first.',
    'A look at our largest towns will turn up grain. Leave it to me.',
    'One crooked measure spoils a whole harvest. I will test every scale.',
  ],
  arm: [
    'We cannot win with worn spears, my lord. Give me iron.',
    'Our blades are dull. Let me replace them before the next battle.',
    'Iron in a storehouse only rusts. Put it in our soldiers\' hands.',
    'One good weapon brings one more soldier home.',
    'I will lead the charge myself. Just give them something worth swinging.',
  ],
  guard: [
    'Our border stands open, my lord. Let me hold the passes.',
    'Quiet neighbors are the ones to watch. Light more torches.',
    'It will cost us nothing. I will put eyes on every road.',
    'They will come on the night we sleep. So we will not sleep.',
    'Guard the roads before the walls, my lord. Leave it to me.',
  ],
  heaven: [
    'Ask what heaven intends, my lord, before we act.',
    'The birds are flying low. Let me ask heaven why.',
    'Enough devotion can make a great disaster small.',
    'The bells rang all night. We should look to the season ahead.',
    'I will light the altar, my lord. Heaven will answer.',
  ],
  heart: [
    'Land is won by the sword and kept by the heart. Let me speak with them.',
    'A heart is like a door, my lord. Knock, and it opens.',
    'One kind word goes deeper than a hundred spears. Send me.',
    'Settle a grudge while it is small. One jar of wine will do.',
    'There is a story behind every hard face. Let me hear it.',
  ],
}
const WANT_EN: readonly string[] = [
  'You have listened to me many times, my lord. Now give me the seat.',
  'There is too much to do from outside the door. Let me sit in your court.',
  'I know the work of that seat, my lord. Trust me with it.',
]

const hash = (s: string): number => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }

/** 이 사람이 이번 계절에 할 말 */
export function courtSay(hero: string, act: CourtTalk | 'want', seasonNo: number): string {
  const en = lang() === 'en'
  const list = act === 'want' ? (en ? WANT_EN : WANT) : (en ? SAYS_EN : SAYS)[act]
  return list[(hash(hero) + seasonNo) % list.length]!
}
