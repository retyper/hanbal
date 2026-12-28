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
      [line('형님과 나는 졸본을 떠나 남쪽으로 왔소. 형님은 미추홀에, 나는 이곳 위례에 자리를 잡았지.', 'My brother and I left Jolbon together. Now he holds Michuhol, and I hold Wirye.'), line('미추홀 군사가 강 건너 갯골을 차지했습니다. 그곳을 지나야 미추홀에 갈 수 있습니다.', 'Michuhol has pitched camp at Gaetgol, across from Galdaeul. Two banners now stand by the river.')],
      [line('형님에게 가려면 갯골부터 되찾아야겠군.', 'We must open the road to my brother. It runs through Gaetgol.'), line('제 부대가 갈대울에서 기다리고 있습니다. 명령만 내려 주십시오.', 'The soldiers at Galdaeul are ready. Give me your first order.')],
      [line('말갈기, 갈대울 부대를 이끌고 갯골을 치시오. 이기면 미추홀로 가는 길이 열리오.', 'Lead your troops at Galdaeul against Gaetgol Village. Once the road is open, we march on Michuhol.'), line('지도에서 갈대울의 제 부대를 고른 뒤, 강 건너 갯골을 누르십시오.', 'Select the troops and tap Gaetgol. We will choose our approach at the war council.')],
    ],
  },
  mahan: {
    cast: ['mh-onjo', 'mh-eureum'],
    first: { kind: 'march', army: 'a-mh-us2', target: 'mh-handeul', hint: line('을음 부대를 {target}(으)로 이동', 'Move Eureum’s troops to {target}') },
    scenes: [
      [line('우리가 위례에 세운 백제는 아직 작소. 남쪽 마한에서는 백제를 자기 편의 작은 나라로 보는군.', 'We have held Wirye for twenty-six years. Mokji still treats us as one of its petty towns.'), line('마한 군사가 진위에 모였습니다. 북쪽으로 움직이면 한강이 위험합니다.', 'Mahan’s soldiers have gathered at Jinwi. If they start north, they may reach the Han.')],
      [line('마한에 사냥을 간다고 알리시오. 그 사이 진위로 가는 길을 먼저 잡겠소.', 'Tell them we are going hunting. We will move first.'), line('남한산 부대라면 한내 들을 거쳐 진위로 갈 수 있습니다.', 'From Namhansan we can reach Hannae Field and take the road to Jinwi. Wonsan and Geumhyeon are both garrisoned.')],
      [line('을음, 남한산 부대를 한내 들로 보내시오. 진위를 지나 마한의 도읍 목지로 가겠소.', 'Eureum, move your Namhansan troops to Hannae Field. Open the Jinwi road and march toward Mokji.'), line('목지만 잡으면 두 성이 남습니다. 원산성과 금현성까지 차지해야 이 싸움이 끝납니다.', 'We cannot stop at Mokji. The war ends once Wonsan and Geumhyeon are ours as well.')],
    ],
  },
  seorabeol: {
    cast: ['sr-hyeokgeose', 'sr-aryeong'],
    first: { kind: 'envoy', faction: 'sr-yangsan', target: 'sr-yangsan-cap', hint: line('{target}에 사신 보내기', 'Send an envoy to {target}') },
    scenes: [
      [line('여섯 마을 촌장들이 나를 왕으로 추대했소. 그래도 마을마다 여전히 제 일을 스스로 정하오.', 'The chiefs have gone home from Najeong. Calling me king has not made us one country.'), line('함께 살려면 먼저 각 마을의 걱정을 들어야 합니다. 농사짓는 땅과 물길부터요.', 'All six villages worry about fields and water. We should hear them out first.')],
      [line('어느 마을부터 찾아가면 좋겠소?', 'Which village should we speak to first?'), line('양산의 알평부터 만나 보시지요. 한 마을이라도 군사로 위협하면 다른 촌장들도 경계할 겁니다.', 'Send an envoy to Alpyeong of Yangsan. If we crush one village, the other five will hear of it.')],
      [line('양산에 사신을 보내시오. 선물로 관계를 쌓고 여섯 마을에 동맹이나 조공을 제안하겠소.', 'Start with Yangsan. Offer a gift, then bring all six villages together through alliances or tribute.'), line('나정의 군사는 마을을 지키게 두십시오. 첫발은 사신이 떼는 게 좋겠습니다.', 'Keep the troops at Najeong. The chiefs are watching to see whose side our swords will serve.')],
    ],
  },
  jumong: {
    cast: ['jm-jumong', 'jm-songyang'],
    first: { kind: 'contest', target: 'jm-biryu-cap', hint: line('송양의 활쏘기 겨루기', 'Meet Songyang’s archery challenge') },
    scenes: [
      [line('부여 왕자들의 추격을 피해 강을 건넜소. 여기 졸본에 고구려를 세울 생각이오.', 'Buyeo’s riders pursued us here. Our banner will stand at Jolbon.'), line('나는 이웃 비류국의 왕 송양이오. 새 나라를 세우겠다니, 먼저 나와 활쏘기를 겨뤄 보시오.', 'Biryu already flies its banner on this river. If you call yourself a king, draw your bow.')],
      [line('겨뤄 봅시다. 그 뒤엔 두 나라가 서로 도울 수 있을지 이야기합시다.', 'Let us shoot. Afterward, we will talk about whether our countries can stand together.'), line('솜씨를 보이면 사신도 만나겠소. 군대를 보내면 협상은 끝이오.', 'Show me your skill and I will hear your envoy. Draw a sword on Biryu and the talks are over.')],
      [line('송양과 활을 겨루는 게 첫 일이오. 그 뒤 비류와 동맹을 맺거나 조공을 받겠소.', 'First comes Songyang’s challenge. Bring Biryu to our side through an alliance or tribute.'), line('행인국과 북옥저로 군사를 보낼 때는 흘골에서 국내 들로 가시오. 개마가 그 길목이오.', 'When the army marches, go from Heulgol to Gungnae Field. The road through Gaema leads to the capitals of Haengin and North Okjeo.')],
    ],
  },
  gujibong: {
    cast: ['gj-suro', 'gj-musoe'],
    first: { kind: 'envoy', faction: 'gj-ado', target: 'gj-ado-cap', hint: line('{target}에 사신 보내기', 'Send an envoy to {target}') },
    scenes: [
      [line('구지봉에 모인 아홉 마을이 나를 왕으로 추대했소. 이제 마을마다 어떻게 힘을 합칠지 정해야 하오.', 'The song from Gujibong carried through the valley. Now nine chiefs watch me from their villages.'), line('우리에겐 쇠가 있습니다. 이웃에 쇠를 내다 팔고 서로 필요한 물건을 들여올 수 있습니다.', 'Our furnaces burn hot, but stockpiling iron will win us no partners.')],
      [line('제일 가까운 아도 마을부터 찾아가 거래를 제안합시다.', 'Speak to Chief Ado first. I want to open a road for our iron.'), line('도읍에서 한 길이면 닿습니다. 사신이 먼저 관계를 열면 쇠 거래를 의논할 수 있습니다.', 'Ado Village is one road from our capital. Once envoys travel it, our iron can reach other villages.')],
      [line('아도에 사신을 보내시오. 아홉 마을을 하나로 모으고, 같은 해 다섯 나라와 쇠를 거래할 것이오.', 'Send an envoy to Ado first. Bring all nine chiefs under our banner and exchange iron with five countries within one year.'), line('군사를 보내 성을 잡더라도 쇠를 사 줄 이웃은 따로 만나야 합니다.', 'The army can force a way through a hostile town. Even after taking it, we still need partners for our iron.')],
    ],
  },
  daemusin: {
    cast: ['dm-daemusin', 'dm-gwaeyu'],
    first: { kind: 'march', army: 'a-dm-us', target: 'dm-biryusu', hint: line('괴유 부대를 {target}(으)로 이동', 'Move Goeyu’s troops to {target}') },
    scenes: [
      [line('부여의 대소왕은 주몽 때부터 우리와 맞섰소. 국내에 군사를 모았으니 이번에는 우리가 북으로 가겠소.', 'Daeso still watches us from Buyeo. Our troops are gathered at Gungnae. This time we march north.'), line('부여 도읍 앞에 수렁이 있습니다. 장맛물이 불면 말과 수레가 빠져 곧장 가기 어렵습니다.', 'The South Buyeo Mire is the trouble. When the rains come, horses and carts cannot cross.')],
      [line('수렁 앞에서 기다리다간 군량이 다 떨어지겠소. 돌아갈 길이 있소?', 'We will run out of grain staring at that mire. Show me another road.'), line('비류수 가에서 적곡으로 돌아 서쪽 목장을 잡으십시오. 그쪽에서 수렁을 피해 부여 도읍에 갈 수 있습니다.', 'Turn from Biryu Riverside through Jeokgok Valley to the West Buyeo Pastures. Take the pastures and we can assault Buyeo without crossing the mire.')],
      [line('괴유, 국내의 부대를 비류수 가로 보내시오. 서쪽 목장을 거쳐 부여 도읍을 치겠소.', 'Move Goeyu’s force from Gungnae to Biryu Riverside. Take the West Buyeo Pastures first, then march on Buyeo’s capital.'), line('도읍을 잡은 뒤에도 대소가 군사를 모을 수 있습니다. 대소를 사로잡거나 쓰러뜨려야 끝납니다.', 'The capital alone will not end it. We keep the army in the field until Daeso is captured or defeated.')],
    ],
  },
}

export const introOf = (r: Pick<Realm, 'region'>): CampaignIntro | undefined => r.region === undefined ? undefined : INTRO[r.region]
export const introLine = (text: Text): string => text[lang()]
export const openingHint = (r: Realm, order: OpeningOrder): string => {
  const target = rn(r.nodes[order.target]?.name ?? '')
  return introLine(order.hint).replace('{target}(으)로', josa(target, '으로', '로')).replace('{target}', target)
}
