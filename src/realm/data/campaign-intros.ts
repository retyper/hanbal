import type { Realm, RegionId } from '../types.ts'
import { lang } from '../../i18n/lang.ts'
import { rn } from '../../i18n/roman.ts'
import { josa } from '../../core/josa.ts'

type Text = { readonly ko: string; readonly en: string }
const line = (ko: string, en: string): Text => ({ ko, en })
type Conversation = readonly [Text, Text]
export type OpeningOrder =
  | { readonly kind: 'march'; readonly army: string; readonly target: string; readonly hint: Text }
  | { readonly kind: 'envoy'; readonly faction: string; readonly target: string; readonly hint: Text }
  | { readonly kind: 'contest'; readonly target: string; readonly hint: Text }
export interface CampaignIntro {
  readonly cast: readonly [string, string]
  readonly scenes: readonly [Conversation, Conversation, Conversation]
  readonly first: OpeningOrder
}

/** 세 장면은 정황, 선택, 첫 지령 순이다. 지령에는 첫 지도에 있는 부대·고을·나라만 쓴다. */
const INTRO: Partial<Record<RegionId, CampaignIntro>> = {
  tutorial: {
    cast: ['tut-onjo', 'tut-malgalgi'],
    first: { kind: 'march', army: 'a-us', target: 'tut-gaetgol', hint: line('말갈기 부대를 {target}(으)로 출정', 'Order Malgalgi to march on {target}') },
    scenes: [
      [line('졸본을 떠날 때까진 형님과 같은 길을 걸었소. 이제 형님은 미추홀에, 나는 위례에 있소.', 'My brother and I left Jolbon together. Now he holds Michuhol, and I hold Wirye.'), line('갈대울 건너 갯골에 미추홀 군사가 진을 쳤사옵니다. 강가에 두 나라의 깃발이 서옵니다.', 'Michuhol has pitched camp at Gaetgol, across from Galdaeul. Two banners now stand by the river.')],
      [line('형님에게 갈 길부터 열어야겠소. 갯골을 두고는 미추홀로 갈 수 없으니.', 'We must open the road to my brother. It runs through Gaetgol.'), line('갈대울 병사들은 준비되었사옵니다. 첫 군령은 제가 받들겠사옵니다.', 'The soldiers at Galdaeul are ready. Give me your first order.')],
      [line('갈대울의 그대 부대로 갯골 마을을 치시오. 길이 열리면 미추홀 도읍으로 간다.', 'Lead your troops at Galdaeul against Gaetgol Village. Once the road is open, we march on Michuhol.'), line('군사를 고르고 갯골을 짚으시면 되옵니다. 진군할 길은 군막에서 정하겠사옵니다.', 'Select the troops and tap Gaetgol. We will choose our approach at the war council.')],
    ],
  },
  mahan: {
    cast: ['mh-onjo', 'mh-eureum'],
    first: { kind: 'march', army: 'a-mh-us2', target: 'mh-handeul', hint: line('을음 부대를 {target}(으)로 이동', 'Move Eureum’s troops to {target}') },
    scenes: [
      [line('위례에 자리 잡은 지 어언 스물여섯 해가 되었소. 목지에선 여전히 나를 마한의 작은 읍군으로 보는군.', 'We have held Wirye for twenty-six years. Mokji still treats us as one of its petty towns.'), line('마한 군사가 진위에 모였사옵니다. 다음에 말발굽이 울리면 한강까지 올 기세이옵니다.', 'Mahan’s soldiers have gathered at Jinwi. If they start north, they may reach the Han.')],
      [line('사냥을 간다고 전하시오. 우리가 먼저 움직일 것이오.', 'Tell them we are going hunting. We will move first.'), line('남한산에서 한내 들로 나가면 진위로 가는 들길을 잡을 수 있사옵니다. 원산성과 금현성에도 수비가 있사옵니다.', 'From Namhansan we can reach Hannae Field and take the road to Jinwi. Wonsan and Geumhyeon are both garrisoned.')],
      [line('을음, 남한산 부대를 한내 들로 보내시오. 진위 길을 열고 목지 도읍으로 향한다.', 'Eureum, move your Namhansan troops to Hannae Field. Open the Jinwi road and march toward Mokji.'), line('목지에서 멈추지 않겠사옵니다. 원산성과 금현성까지 쥐어야 마한의 싸움이 끝나옵니다.', 'We cannot stop at Mokji. The war ends once Wonsan and Geumhyeon are ours as well.')],
    ],
  },
  seorabeol: {
    cast: ['sr-hyeokgeose', 'sr-aryeong'],
    first: { kind: 'envoy', faction: 'sr-yangsan', target: 'sr-yangsan-cap', hint: line('{target}에 사신 보내기', 'Send an envoy to {target}') },
    scenes: [
      [line('나정에 모였던 촌장들이 제각기 마을로 돌아갔소. 왕이라 불렀다고 해서 벌써 한 나라가 된 것은 아니오.', 'The chiefs have gone home from Najeong. Calling me king has not made us one country.'), line('여섯 마을 모두 들과 물길을 두고 걱정이 크옵니다. 그 사정을 먼저 들으셔야 하옵니다.', 'All six villages worry about fields and water. We should hear them out first.')],
      [line('어느 마을에 먼저 말을 건네면 좋겠소?', 'Which village should we speak to first?'), line('양산의 알평에게 사신을 보내시옵소서. 군사를 앞세워 한 마을을 꺾으면, 그 소문은 나머지 다섯에도 닿사옵니다.', 'Send an envoy to Alpyeong of Yangsan. If we crush one village, the other five will hear of it.')],
      [line('양산부터 찾아가겠소. 선물로 마음을 열고, 동맹이나 조공으로 여섯 마을을 한데 모으시오.', 'Start with Yangsan. Offer a gift, then bring all six villages together through alliances or tribute.'), line('나정의 병사는 두시옵소서. 우리가 먼저 칼을 뽑을지, 지켜 줄지는 촌장들도 보고 있사옵니다.', 'Keep the troops at Najeong. The chiefs are watching to see whose side our swords will serve.')],
    ],
  },
  jumong: {
    cast: ['jm-jumong', 'jm-songyang'],
    first: { kind: 'contest', target: 'jm-biryu-cap', hint: line('송양의 활쏘기 겨루기', 'Meet Songyang’s archery challenge') },
    scenes: [
      [line('부여의 추격을 피해 여기까지 왔소. 이곳 졸본에 우리 깃발을 세우겠소.', 'Buyeo’s riders pursued us here. Our banner will stand at Jolbon.'), line('이 강에는 이미 비류의 깃발이 있소. 그대가 왕이라면 활을 들어 보시오.', 'Biryu already flies its banner on this river. If you call yourself a king, draw your bow.')],
      [line('활을 겨룹시다. 그 뒤에 두 나라가 등을 맞댈 수 있는지도 이야기하리다.', 'Let us shoot. Afterward, we will talk about whether our countries can stand together.'), line('솜씨를 보이면 사신의 말을 듣겠소. 비류를 굴복시키려 칼부터 뽑으면 대화는 여기서 끝이오.', 'Show me your skill and I will hear your envoy. Draw a sword on Biryu and the talks are over.')],
      [line('첫 일은 송양의 겨루기요. 비류와는 동맹이나 조공으로 뜻을 모으겠소.', 'First comes Songyang’s challenge. Bring Biryu to our side through an alliance or tribute.'), line('군사를 낼 때는 흘골에서 국내 들로 잡으시오. 개마 들머리를 거쳐 행인국과 북옥저 도읍으로 길이 이어지오.', 'When the army marches, go from Heulgol to Gungnae Field. The road through Gaema leads to the capitals of Haengin and Northern Okjeo.')],
    ],
  },
  gujibong: {
    cast: ['gj-suro', 'gj-musoe'],
    first: { kind: 'envoy', faction: 'gj-ado', target: 'gj-ado-cap', hint: line('{target}에 사신 보내기', 'Send an envoy to {target}') },
    scenes: [
      [line('구지봉에서 부른 노래가 온 골짜기에 퍼졌소. 이제 아홉 간이 제 마을에서 나를 지켜보고 있소.', 'The song from Gujibong carried through the valley. Now nine chiefs watch me from their villages.'), line('화덕은 뜨겁사오나, 쇠를 쌓아 두기만 하면 어느 마을도 우리와 한배를 타지 않사옵니다.', 'Our furnaces burn hot, but stockpiling iron will win us no partners.')],
      [line('먼저 아도간에게 말을 전하시오. 쇠를 함께 쓰는 길부터 열고 싶소.', 'Speak to Chief Ado first. I want to open a road for our iron.'), line('아도 마을은 도읍에서 한 길이옵니다. 사신이 오가는 길을 열면 다음 마을에도 쇠를 보낼 수 있사옵니다.', 'Ado Village is one road from our capital. Once envoys travel it, our iron can reach other villages.')],
      [line('아도부터 사신을 보내시오. 아홉 간을 아우르고, 같은 한 해 안에 다섯 나라와 쇠를 주고받는다.', 'Send an envoy to Ado first. Bring all nine chiefs under our banner and exchange iron with five countries within one year.'), line('막히는 고을은 군사를 보낼 수 있사옵니다. 다만 성을 잡아도 쇠를 함께 쓸 상대는 따로 얻어야 하옵니다.', 'The army can force a way through a hostile town. Even after taking it, we still need partners for our iron.')],
    ],
  },
  daemusin: {
    cast: ['dm-daemusin', 'dm-gwaeyu'],
    first: { kind: 'march', army: 'a-dm-us', target: 'dm-biryusu', hint: line('괴유 부대를 {target}(으)로 이동', 'Move Gwaeyu’s troops to {target}') },
    scenes: [
      [line('대소는 아직도 부여에서 우리를 내려다보오. 국내 일대에 군사를 모았으니 이번엔 우리가 북으로 가겠소.', 'Daeso still watches us from Buyeo. Our troops are gathered at Gungnae. This time we march north.'), line('부여 앞 수렁이 문제이옵니다. 장맛물이 들면 말도 수레도 건너지 못하옵니다.', 'The mire before Buyeo is the trouble. When the rains come, horses and carts cannot cross.')],
      [line('수렁만 바라보다 군량을 다 쓰겠소. 다른 길을 말해 보시오.', 'We will run out of grain staring at that mire. Show me another road.'), line('비류수 가에서 적곡으로 돌면 서쪽 목장이 나오옵니다. 목장을 잡으면 수렁을 건너지 않고 부여 도읍을 칠 수 있사옵니다.', 'Turn from the Biryu River through Jeokgok to the Western Pastures. Take the pastures and we can assault Buyeo without crossing the mire.')],
      [line('괴유의 부대를 국내 도읍에서 비류수 가로 보내시오. 서쪽 목장을 먼저 잡고 부여 도읍으로 간다.', 'Move Gwaeyu’s force from Gungnae to the Biryu River. Take the Western Pastures first, then march on Buyeo’s capital.'), line('도읍만 잡아서는 끝나지 않사옵니다. 대소를 사로잡거나 쓰러뜨릴 때까지 군사를 거두지 않겠사옵니다.', 'The capital alone will not end it. We keep the army in the field until Daeso is captured or defeated.')],
    ],
  },
}

export const introOf = (r: Pick<Realm, 'region'>): CampaignIntro | undefined => r.region === undefined ? undefined : INTRO[r.region]
export const introLine = (text: Text): string => text[lang()]
export const openingHint = (r: Realm, order: OpeningOrder): string => {
  const target = rn(r.nodes[order.target]?.name ?? '')
  return introLine(order.hint).replace('{target}(으)로', josa(target, '으로', '로')).replace('{target}', target)
}
