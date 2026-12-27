/**
 * 사건 카드 — 스토리텔러의 카드 한 장, 선택 둘 (docs/realm/SYSTEMS.md §9 · CONTENT §2 · 슬롯 ⑧).
 *
 * 화면과 글(prose)이 읽는다. 효과는 엔진(events.ts)이 kind 로 건다. 선택지 0 이 기본값 (고르지 않으면 이것).
 * 그림은 이미 받아 둔 사건 삽화 (public/realm/event/). 글은 쉬운 말로 (메모리 realm-plain-words).
 */
import { lang } from '../../i18n/lang.ts'
import { tc } from '../../i18n/content.ts'

export type CardKind = 'drought' | 'bounty' | 'locust' | 'plague' | 'flood' | 'halo' | 'quarrel' | 'waship' | 'pirates' | 'bandits' | 'exile' | 'fugitive' | 'whale' | 'fishbridge' | 'gogak' | 'romance'
  | 'sowfest' | 'skyfest' | 'mentor' | 'smith' | 'homenews' | 'song' | 'spring' | 'gift' | 'hunt' | 'rival'
  | 'mhscold' | 'mhhunt' | 'opengate' | 'redsail' | 'selfpot'
  | 'sodoThanks' | 'sodoBrother' | 'feudMend' | 'feudPack' | 'raidAgain' | 'raidChief' | 'weirFull' | 'loanBack'
  | BoardKind

/**
 * 내 판이 부르는 카드 (형 12-26 · boardcards.ts): 지금 이 판에서 벌어진 일이 까닭이라 까닭이 섰을 때만 온다.
 * 뽑는 차례이기도 하다 (굴림이 이 차례를 읽으니 뒤에만 더한다)
 */
export const BOARD_ORDER = [
  'captiveKin', 'veterans', 'elders', 'refugees', 'lostEnvoy', 'oldFlag',
  'granaryRats', 'vassalPlea', 'tiredBuilders', 'awakenCrowd', 'omenCalf', 'sworn',
] as const
export type BoardKind = (typeof BOARD_ORDER)[number]

export interface CardOpt { readonly name: string; readonly does: string; /** 고름 곁의 그림 (public/realm/icon) */ readonly icon?: string }

export interface CardInfo {
  readonly name: string
  /** 카드 머리글 — {a} {b} 는 장수 이름, {n} 은 고을 이름, {f} {t} 는 나라 이름, {g} 는 찾아온 이의 이름 (화면이 바꿔 넣는다) */
  readonly line: string
  readonly art: string
  /**
   * 자막 — 한 장에 두 줄을 넘지 않게(서른 자 안팎), 탭하면 다음 장 (형 10-27 지인: "스토리 이벤트는 화면에 두 줄 넘어가면 안 돼 · 조금씩 쉽게 펴내 가야 · 성세천하처럼").
   * {a} {b} {n} 은 line 과 같다
   */
  readonly beats: readonly string[]
  /** 고를 때의 물음 — 한 줄 */
  readonly ask: string
  /** 선택지 둘(장수 다툼만 셋 — 침묵) — 이름은 세 마디 안(많아야 대여섯) · does 는 길게 눌러 보는 자세한 뜻 (아는 만큼) */
  readonly opts: readonly [CardOpt, CardOpt, ...CardOpt[]]
  /** 갈래 — 하늘 · 사람 · 바깥 · 소도 */
  readonly kind: 'sky' | 'people' | 'outside' | 'sodo'
  /** 나쁜 일인가 — 난세 단계가 높을수록 잦다 */
  readonly bad: boolean
  /** 보고 줄의 작은 그림 (public/realm/icon) */
  readonly icon: string
}

export const CARDS: Readonly<Record<CardKind, CardInfo>> = {
  // ── 2장 졸본만의 사건 (events.chapterCard) — 『삼국사기』 고구려본기 동명성왕
  fishbridge: {
    name: '엄리대수의 다리', kind: 'sky', bad: false, icon: 'status-good-omen', art: 'event-fish-bridge',
    line: '부여를 탈출한 주몽이 엄리대수에 막혔을 때 물고기와 자라가 다리를 놓았다는 이야기가 전해진다. 주몽은 졸본에 나라를 세웠지만, 동부여군은 여전히 위협이다.',
    beats: ['부여 왕자들의 추격을 피해 주몽은 남쪽으로 달아났다.', '갈 길을 막은 큰 강이 엄리대수다.', '설화에는 물고기와 자라가 다리를 놓아 주었다고 전한다.', '주몽은 졸본에 나라를 세웠다. 동부여군은 여전히 위협이다.'],
    ask: '주몽은 강을 건너 졸본에 정착했다. 동부여의 추격에 어떻게 대응할까?',
    opts: [
      { name: '정찰대를 보낸다', does: '강가에 정찰대를 보내 동부여군을 교란한다. 동부여군 사기가 떨어진다.' },
      { name: '건넌 이야기를 알린다', does: '졸본에 탈출 이야기를 전한다. 우리 군대 사기와 장수들의 정이 오른다.' },
    ],
  },
  gogak: {
    name: '비류국의 북과 뿔나팔', kind: 'outside', bad: false, icon: 'status-good-omen', art: 'event-ritual-drums',
    line: '비류국 왕 송양은 의식에서 쓰는 북과 뿔나팔로 나라의 위세를 보인다. {a} 장수가 그것을 가져오겠다고 나선다.',
    beats: ['송양은 북과 뿔나팔로 위세를 세운다.', '우리 나라엔 아직 그런 의장이 없다.', '{a} 장수가 나선다. "몰래 가져올 수 있습니다."'],
    ask: '비류의 위세를 꺾을까, 송양과 관계를 쌓을까?',
    opts: [
      { name: '몰래 훔쳐 온다', does: '되면 비류국 군대의 기가 꺾인다 · 들키면 송양이 크게 노한다' },
      { name: '예를 갖춘다', does: '비류국의 마음이 조금 오른다' },
    ],
  },
  drought: {
    name: '가뭄', kind: 'sky', bad: true, icon: 'status-drought', art: 'event-sky-drought',
    line: '비가 오지 않는다. 논바닥이 갈라진다. 올여름은 장마가 없어 나루가 막히지 않지만, 가을 수확량이 크게 줄어든다.',
    beats: ['비가 오지 않는다.', '논바닥이 쩍쩍 갈라진다. 올여름은 장마도 없다.', '이대로면 가을걷이가 크게 준다.'],
    ask: '지금 곡식을 아낄까, 곡식을 써서 가을 농사를 지킬까?',
    opts: [
      { name: '하늘에 비를 빈다', does: '곡식을 조금 바친다. 물길을 손보지 않아 가을 수확이 더 줄어든다.' },
      { name: '보를 쌓는다', does: '곡식을 더 써서 논에 물을 댄다. 가을 수확의 손실을 줄인다.' },
    ],
  },
  bounty: {
    name: '풍년 조짐', kind: 'sky', bad: false, icon: 'status-feast', art: 'event-good-sprouts',
    line: '씨를 다 뿌린 마을마다 밤새 노래하고 춤춘다. 싹이 고르고 비도 알맞다. 올해는 풍년이 들겠다.',
    beats: ['씨를 다 뿌린 마을마다 밤새 노래하고 춤춘다.', '싹이 고르고 비도 알맞다. 올해는 풍년이 들겠다.'],
    ask: '풍년을 어찌 쓸까?',
    opts: [
      { name: '창고에 쌓는다', does: '가을 수확량이 크게 늘어난다' },
      { name: '크게 잔치한다', does: '풍년 몫을 먹는다 · 가을걷이가 조금 늘고 군대 사기와 장수의 정이 오른다' },
      { name: '이웃에 꿔 준다', does: '씨앗이 모자란 {f}에 곡식을 꿔 준다 · {f}의 호감이 오른다' },
    ],
  },
  locust: {
    name: '메뚜기 떼', kind: 'sky', bad: true, icon: 'status-famine', art: 'event-locust',
    line: '하늘이 누렇게 메뚜기 떼가 몰려온다.',
    beats: ['하늘이 누렇게 물든다.', '메뚜기 떼가 몰려온다!'],
    ask: '메뚜기를 어찌 막을까?',
    opts: [
      { name: '불을 지른다', does: '밭을 조금 태운다 · 가을 수확량이 줄어든다 (틀림없이)' },
      { name: '산천에 빈다', does: '곡식을 조금 바친다 · 흔히 메뚜기가 사라져 그대로, 안 되면 가을걷이를 크게 잃는다 (파사왕의 옛일)' },
    ],
  },
  plague: {
    name: '돌림병', kind: 'people', bad: true, icon: 'status-plague', art: 'event-plague',
    line: '{n}에 돌림병이 돈다. 앓는 집이 늘어 간다.',
    beats: ['{n}에 돌림병이 돈다.', '앓는 집이 날마다 는다.'],
    ask: '고을 문을 닫을까?',
    opts: [
      { name: '문을 닫는다', does: '{n}의 집이 조금 줄어든다 · 곡식이 조금 든다 · 번지지 않는다' },
      { name: '내버려 둔다', does: '그냥 지나가기도 하고, 번져서 집이 크게 줄기도 한다' },
    ],
  },
  // 강 범람 — 문명의 범람원처럼: 크게 넘치면 집이 쓸려 가지만, 물이 빠진 들은 기름져 그해 가을걷이가 는다 (형 11-05)
  flood: {
    name: '강 범람', kind: 'sky', bad: true, icon: 'status-bad-omen', art: 'event-flood',
    line: '큰비에 강이 넘친다. {n} 들이 물에 잠긴다.',
    beats: ['때 이른 큰비가 며칠째 그치지 않는다.', '강둑을 넘은 물이 {n} 들로 밀려든다.'],
    ask: '물을 어찌할까?',
    opts: [
      { name: '둑을 쌓는다', does: '곡식이 든다 · 집은 거의 안 잃지만 들에 새 흙도 안 앉는다' },
      { name: '물이 빠지길 기다린다', does: '강가 고을 집을 잃는다 · 물이 빠진 들에 기름진 흙이 앉아 그해 가을걷이가 는다 (클수록 둘 다 크다)' },
    ],
  },
  halo: {
    name: '해무리', kind: 'sky', bad: false, icon: 'status-good-omen', art: 'event-sun-halo',
    line: '해 둘레에 둥근 무리가 섰다. 사람들이 수군댄다.',
    beats: ['해 둘레에 둥근 무리가 섰다.', '사람들이 하늘을 보며 수군댄다.'],
    ask: '징조를 어찌 풀까?',
    opts: [
      { name: '길조라 외친다', does: '우리 군대의 사기가 오른다' },
      { name: '근신한다', does: '고을마다 경계를 높인다' },
    ],
  },
  // 글·그림은 까닭마다 따로 (QUARREL_WHY · cardInfo) — 여기는 옛 저장과 보고 줄이 읽는 기본(덩이쇠 몫)
  quarrel: {
    name: '장수끼리 다툼', kind: 'people', bad: true, icon: 'status-morale-down', art: 'event-quarrel-spoils',
    line: '싸움에서 거둔 덩이쇠 몫을 두고 {a} · {b} 두 장수가 다툰다.',
    beats: ['싸움에서 거둔 덩이쇠 몫을 두고 {a} · {b} 두 장수가 다툰다.'],
    ask: '누구 편을 들까?',
    opts: [
      { name: '{a} 편', does: '{a} 쪽 정이 오르고 {b} 쪽 정이 떨어진다 · 둘 사이에 앙금이 남는다' },
      { name: '{b} 편', does: '{b} 쪽 정이 오르고 {a} 쪽 정이 떨어진다 · 둘 사이에 앙금이 남는다' },
      { name: '침묵한다', does: '둘이 스스로 풀기를 기다린다. 풀리면 둘이 가까워지고, 앙금이 남으면 둘 다 군장이 외면했다고 서운해한다' },
    ],
  },
  waship: {
    name: '왜의 배', kind: 'outside', bad: false, icon: 'treasure-iron-ingots', art: 'event-iron-trade',
    line: '{n}에 왜의 배가 들어왔다. 쇠와 곡식을 바꾸러 온 배다.',
    beats: ['{n}에 왜의 배가 들어왔다.', '쇠와 곡식을 바꾸러 온 배다.'],
    ask: '쇠를 어찌할까?',
    opts: [
      { name: '쇠를 판다', does: '쇠를 내주고 곡식을 넉넉히 받는다' },
      { name: '쇠를 산다', does: '곡식을 내주고 쇠를 받는다' },
    ],
  },
  pirates: {
    name: '바다 도적', kind: 'outside', bad: true, icon: 'status-bad-omen', art: 'event-sea-pirates',
    line: '바다 도적 떼가 나타났다. 노리는 곳은 {n}!',
    beats: ['바다 도적 떼가 나타났다.', '노리는 곳은 {n}!'],
    ask: '도적을 어찌할까?',
    opts: [
      { name: '몸값을 준다', does: '곡식이 든다 · 아무도 다치지 않는다' },
      { name: '맞선다', does: '직접 활을 쏘아 도적 물결 셋을 막는다 · 다 막으면 도적의 쇠를 넉넉히 빼앗고, 뚫리면 집과 곡식을 잃는다(오래 버틸수록 덜 잃는다) · 포구 장수의 무예가 당김을, 경계가 목책을 늘린다' },
      { name: '장수에게 맡긴다', does: '이기면 도적의 쇠를 빼앗고, 지면 집과 곡식을 잃는다 · 무예가 가장 높은 장수가 나선다 · 그 무예와 포구의 경계가 이길 확률을 올린다' },
    ],
  },
  // 산적 — 바다 도적의 뭍 짝 (형 11-10: "해적만 오는데 산적도 오게") · 산골 마을을 노린다 · 맞선다는 pirate.html?mode=bandit
  bandits: {
    name: '산적', kind: 'outside', bad: true, icon: 'status-bad-omen', art: 'event-mountain-bandits',
    line: '산적 떼가 나타났다. 노리는 곳은 {n}!',
    beats: ['산적 떼가 나타났다.', '노리는 곳은 {n}!'],
    ask: '산적을 어찌할까?',
    opts: [
      { name: '길값을 준다', does: '곡식이 든다 · 아무도 다치지 않는다' },
      { name: '맞선다', does: '직접 활을 쏘아 산적 물결 셋을 막는다 · 방패 든 자는 몸통을 두 번 맞혀야 방패가 깨진다 · 다 막으면 산적의 쇠를 넉넉히 빼앗고, 목책이 한 칸도 안 부서졌으면 두목을 사로잡아 곱절로 빼앗는다 · 뚫리면 집과 곡식을 잃는다(오래 버틸수록 덜 잃는다) · 마을을 맡은 장수의 무예가 당김을, 경계가 목책을 늘린다' },
      { name: '장수에게 맡긴다', does: '이기면 산적의 쇠를 빼앗고, 지면 집과 곡식을 잃는다 · 무예가 가장 높은 장수가 나선다 · 그 무예와 마을의 경계가 이길 확률을 올린다' },
    ],
  },
  // 누가 오는지는 카드를 뽑을 때 정한다(Card.guest) — 받기 전에 얼굴·재주를 보고 고른다 · 자막은 화면(card-lines.exileBeats)이 그 사람에 맞춰
  exile: {
    name: '쫓겨 온 사람', kind: 'outside', bad: false, icon: 'unit-general', art: 'event-wanderer-arrives',
    line: '이웃 나라에서 쫓겨난 이가 우리를 찾아왔다.',
    beats: ['이웃 나라에서 쫓겨난 이가 왔다.', '우리 앞에 머리를 숙인다.'],
    ask: '받아 줄까?',
    opts: [
      { name: '받아들인다', does: '곡식을 조금 쓴다 · 새 장수가 된다 · 쫓아낸 나라가 노한다' },
      { name: '돌려보낸다', does: '쫓아낸 나라가 우리를 좋게 본다' },
    ],
  },
  // 어느 나라가 내놓으라 하나는 뽑을 때 정한다(Card.from) — 효과가 그 나라에 걸린다 · 없으면(옛 저장·아는 나라 없음) 옛 글
  fugitive: {
    name: '소도의 도망자', kind: 'sodo', bad: false, icon: 'status-good-omen', art: 'event-sodo-fugitive',
    line: '죄를 지은 이가 소도로 달아났다. 소도에 들어간 사람은 잡지 않는 것이 법이다.',
    beats: ['죄지은 이가 소도로 달아났다.', '소도에 든 이는 잡지 않는 법이다.'],
    ask: '소도의 법을 지킬까?',
    opts: [
      { name: '내버려 둔다', does: '이웃 나라들이 우리를 조금 좋게 본다 · 장수들 마음이 놓인다' },
      { name: '끌어낸다', does: '몸값 곡식이 들어온다 · 이웃 나라들이 우리를 나쁘게 본다' },
    ],
  },
  // 혼인 안 한 우리 남녀 장수 둘 (핏줄·부부 아님 · heroes.canWed) — 자막은 화면(card-lines.romanceBeats)이 둘의 결에 맞춰
  romance: {
    name: '연정 소문', kind: 'people', bad: false, icon: 'mood-warm', art: 'event-romance',
    line: '{a} · {b} 두 장수 사이에 연정이 싹텄다는 소문이 돈다.',
    beats: ['{a} · {b} 두 장수 사이에 연정이 싹텄다는 소문이 돈다.'],
    ask: '{a} · {b} 두 장수 사이에 연정이 싹텄다는 소문이 돈다. 두 사람을 어찌할까?',
    opts: [
      { name: '짝지어 준다', does: '혼례 곡식이 든다 · 둘이 혼인한다 (몇 해 뒤 자식 장수)' },
      { name: '모른 척한다', does: '둘에게 맡긴다: 마음이 깊어지면 둘 다 정이 조금 오르고, 소문이 잦아들면 둘 사이가 조금 멀어진다' },
      { name: '떼어 놓는다', does: '군기는 선다 · 둘 다 정이 떨어진다' },
    ],
  },
  whale: {
    name: '떠밀려 온 고래', kind: 'outside', bad: false, icon: 'emblem-sailboat', art: 'event-whale-hunt',
    line: '{n} 바닷가에 큰 고래가 떠밀려 왔다.',
    beats: ['{n} 바닷가에 큰 고래가 떠밀려 왔다.', '온 고을 사람이 몰려든다.'],
    ask: '고래를 어찌할까?',
    opts: [
      { name: '내다 판다', does: '곡식이 들어온다' },
      { name: '나눠 먹는다', does: '군대 사기와 장수의 정이 오른다' },
    ],
  },
  // ── 좋은 것 둘 가운데 하나 (형 10-31: "이득 이벤트를 더 많이 · 장수들은 맨날 싸우기만 하냐" · docs/realm/EVENTS-1031.md)
  sowfest: {
    name: '씨 뿌린 뒤 잔치', kind: 'sky', bad: false, icon: 'status-feast', art: 'event-sow-dance',
    line: '씨를 다 뿌렸다. 마을마다 밤새 노래하고 춤춘다.',
    beats: ['씨를 다 뿌렸다.', '마을마다 밤새 노래하고 춤춘다.'],
    ask: '이 기운을 어디에 쓸까?',
    opts: [
      { name: '함께 춤춘다', does: '군대 사기와 장수의 정이 오른다' },
      { name: '밭을 돌본다', does: '그해 가을걷이가 늘어난다' },
    ],
  },
  skyfest: {
    name: '하늘 제사', kind: 'sodo', bad: false, icon: 'status-good-omen', art: 'event-yeonggo',
    line: '가을걷이를 마치고 온 나라가 모여 하늘에 제사를 지낸다.',
    beats: ['가을걷이를 마쳤다.', '온 나라가 모여 하늘에 제사를 지낸다.'],
    ask: '제사에 누구를 부를까?',
    opts: [
      { name: '이웃을 부른다', does: '곡식을 내어 잔치를 연다 · 우리와 싸우지 않는 나라마다 우리를 좋게 본다' },
      { name: '군대가 맹세한다', does: '군대 사기가 크게 오른다' },
    ],
  },
  // ── 장마다 사서의 한 장면 (위원회 11-04 역사 ③ · events.chapterCard 가 정해진 계절에 · 자유 판에는 안 온다)
  // 1장 마한 — 『삼국사기』 백제본기 온조왕 24년 「王慙 遂壞其柵」
  mhscold: {
    name: '마한왕의 꾸짖음', kind: 'outside', bad: false, icon: 'mood-angry', art: 'event-mahan-scold',
    line: '마한왕은 백제가 처음 위례에 자리 잡도록 땅을 내주었다. 온조가 국경 가까이 목책을 세우자 마한왕이 사신을 보냈다.',
    beats: ['마한은 온조 일행이 처음 한강에 왔을 때 땅을 내줬다.', '백제가 국경에 목책을 세우자 마한왕이 따졌다.', '“우리가 내준 땅에서 이제 우리를 막겠다는 거요?”'],
    ask: '마한왕이 국경의 목책에 항의한다. 관계를 달랠까, 경계를 굳힐까?',
    opts: [
      { name: '사신에게 물러서겠다고 답한다', does: '마한의 호감이 오른다.' },
      { name: '항의를 거절하고 경계를 선다', does: '우리 고을의 경계가 오르고 마한의 호감이 떨어진다.' },
    ],
  },
  // 1장 마한 — 온조왕 26년 「陽言田獵 潛襲馬韓」
  mhhunt: {
    name: '사냥을 나간다', kind: 'people', bad: false, icon: 'unit-scouts', art: 'event-mahan-hunt',
    line: '온조가 사냥을 간다며 군사를 모았다. 사냥으로 끝낼 수도 있고, 대열을 국경에 보여 마한을 위협할 수도 있다.',
    beats: ['가을 사냥 철이 되었다.', '장수들이 군사를 모아 들로 나갈 채비를 한다.'],
    ask: '사냥에 모인 군사로 마한을 위협할까, 병사들을 먹이고 쉬게 할까?',
    opts: [
      { name: '국경을 따라 군사를 보인다', does: '마한 군대가 겁을 먹어 사기가 꺾인다' },
      { name: '사냥감을 병사들과 나눈다', does: '군대 사기와 장수의 정이 오른다' },
    ],
  },
  // 2장 서라벌 — 혁거세 30년, 바깥 군대가 밤에도 문을 열어 둔 것을 보고 「도가 있는 나라」라며 물러갔다
  opengate: {
    name: '밤에도 문을 열어 둔 나라', kind: 'outside', bad: false, icon: 'settle-palisade', art: 'event-open-gate-night',
    line: '바깥 군대가 서라벌 가까이 왔다는 소문이 돈다.',
    beats: ['바깥 군대가 서라벌 가까이 왔다는 소문이 돈다.', '우리 마을 사람들은 밤에도 문을 닫지 않는다.'],
    ask: '낯선 군대가 가까이 왔다. 문을 열어 신뢰를 보일까, 닫고 방비할까?',
    opts: [
      { name: '문을 열어 둔다', does: '우리와 싸우지 않는 나라마다 우리를 좋게 보고 장수들 정이 오른다' },
      { name: '성문을 닫는다', does: '고을마다 경계가 오른다' },
    ],
  },
  // 4장 구지봉 — 『삼국유사』 가락국기 48년, 붉은 돛을 단 배가 서남쪽 바다에서 왔다
  redsail: {
    name: '붉은 돛', kind: 'outside', bad: false, icon: 'route-caravan', art: 'event-eight-harbours',
    line: '붉은 돛을 단 아유타국의 배가 {n}에 닿았다. 배에는 허황옥이 타고 있다.',
    beats: ['바다 건너에서 붉은 돛을 단 배가 들어온다.', '{n}에 닿은 배에 아유타국에서 온 허황옥이 타고 있다.', '신하들이 수로에게 손님을 어떻게 맞을지 묻는다.'],
    ask: '신하를 보내 맞을까, 왕이 몸소 맞을까?',
    opts: [
      { name: '신하를 보내 맞는다', does: '손님이 따라오면 허황옥이 우리 장수가 되고 장수들 정과 사기가 크게 오른다 · 「가벼이 따라가지 않겠다」 하면 배는 포구에 머물고 장수들 정이 조금 떨어진다' },
      { name: '몸소 장막을 치고 기다린다', does: '잔치 곡식이 든다 · 허황옥이 틀림없이 우리 장수가 된다 · 장수들 정과 사기가 크게 오른다' },
    ],
  },
  // 5장 대무신왕 — 대무신왕 4년, 비류수 가에서 저절로 끓는 솥을 얻었고 솥을 진 사내에게 성을 내렸다
  selfpot: {
    name: '저절로 끓는 솥', kind: 'sky', bad: false, icon: 'good-soybean-jar', art: 'event-boiling-pot',
    line: '비류수 가에서 불 없이 저절로 끓는 솥을 얻었다.',
    beats: ['비류수 가에서 불 없이 저절로 끓는 솥을 얻었다.', '솥을 지고 온 힘센 사내가 곁에 섰다.'],
    ask: '부여로 떠날 군량을 얻을까, 신비한 솥을 지고 온 사람을 우리 편으로 맞을까?',
    opts: [
      { name: '솥으로 군량을 댄다', does: '곡식이 들어온다' },
      { name: '솥을 지고 온 사내를 맞는다', does: '새 장수를 들인다. 올 장수가 없으면 이 일을 기억한 우리 장수들의 정이 오른다.' },
    ],
  },
  // 맞수 — 같은 적장과 여러 번 맞선 우리 장수 (위원회 11-04 역사 ① · memory.rivalOf) · 『삼국사기』 동명성왕 원년 주몽과 송양의 활 겨루기
  rival: {
    name: '맞수', kind: 'people', bad: false, icon: 'treasure-ring-sword', art: 'event-rivals',
    line: '{a} 장수가 {b}의 이름을 되뇐다.',
    beats: ['{a} 장수가 {b}의 이름을 되뇐다.', '벌써 몇 번째 맞선 사이다.'],
    ask: '맞수를 어찌할까?',
    opts: [
      { name: '도전장을 보낸다', does: '{a}의 무예가 오르고 정이 오른다' },
      { name: '술 한 동이를 보낸다', does: '곡식이 조금 든다 · 그 나라가 우리를 좋게 본다 · {b} 장수에게 원한이 있으면 풀린다 (뒤에 데려오기 쉽다)' },
    ],
  },
  mentor: {
    name: '스승과 제자', kind: 'people', bad: false, icon: 'mood-warm', art: 'event-master-pupil',
    line: '{a} 장수가 {b}에게 무예를 가르치겠다고 청한다.',
    beats: ['{a} 장수가 {b}에게 무예를 가르치겠다고 청한다.'],
    ask: '어떻게 할까?',
    opts: [
      { name: '가르치게 한다', does: '{b}의 무예가 오른다' },
      { name: '함께 다니게 한다', does: '두 장수가 가까워진다 · 군장과의 정도 조금 오른다' },
    ],
  },
  smith: {
    name: '대장장이의 새 틀', kind: 'people', bad: false, icon: 'treasure-iron-ingots', art: 'event-smith-mold',
    line: '{n} 쇠부리터에서 쇠를 더 단단히 녹이는 틀을 찾았다.',
    beats: ['{n} 쇠부리터에서', '쇠를 더 단단히 녹이는 틀을 찾았다.'],
    ask: '새 틀을 어디에 쓸까?',
    opts: [
      { name: '쇠를 더 뽑는다', does: '쇠가 바로 들어온다 · 한 해 동안 쇠 산출이 크게 늘어난다' },
      { name: '괭이를 찍어 나눈다', does: '다음 가을 수확량이 크게 늘어난다' },
      { name: '투석기를 짓는다', does: '대장간 고을에 투석기 한 대와 다룰 사람이 곧바로 선다 · 나무와 쇠와 곡식이 들지 않는다' },
    ],
  },
  homenews: {
    name: '고향 소식', kind: 'people', bad: false, icon: 'unit-general', art: 'event-hometown-folk',
    line: '{a} 장수의 고향 사람들이 찾아와 함께 살게 해 달라고 한다.',
    beats: ['{a} 장수의 고향 사람들이 찾아왔다.', '함께 살게 해 달라고 한다.'],
    ask: '어찌할까?',
    opts: [
      { name: '받아들인다', does: '곡식이 조금 든다 · {n}의 집이 늘어난다' },
      { name: '장수와 쉬게 한다', does: '{a} 장수의 정이 크게 오른다' },
    ],
  },
  song: {
    name: '노래 짓기', kind: 'people', bad: false, icon: 'mood-joy', art: 'event-war-song',
    line: '{a} 장수가 우리 군대를 기리는 노래를 지었다.',
    beats: ['{a} 장수가', '우리 군대를 기리는 노래를 지었다.'],
    ask: '노래를 어디로 퍼뜨릴까?',
    opts: [
      { name: '군대에 퍼뜨린다', does: '군대 사기가 오른다' },
      { name: '이웃에 퍼뜨린다', does: '우리와 싸우지 않는 나라마다 우리를 좋게 본다' },
    ],
  },
  spring: {
    name: '새 샘', kind: 'sky', bad: false, icon: 'status-good-omen', art: 'event-new-spring',
    line: '{n} 뒤에서 맑은 샘이 솟았다.',
    beats: ['{n} 뒤에서', '맑은 샘이 솟았다.'],
    ask: '샘을 어찌할까?',
    opts: [
      { name: '마을을 넓힌다', does: '{n}의 집이 늘어난다' },
      { name: '샘에 제사한다', does: '그해 가을걷이가 늘어난다' },
    ],
  },
  gift: {
    name: '사신의 선물', kind: 'outside', bad: false, icon: 'mood-joy', art: 'event-outside-envoy',
    line: '{f}에서 사신이 선물을 들고 왔다.',
    beats: ['{f}에서 사신이', '선물을 들고 왔다.'],
    ask: '어떻게 맞을까?',
    opts: [
      { name: '선물을 받는다', does: '곡식이 들어온다' },
      { name: '크게 답례한다', does: '곡식을 내어 답례한다 · {f}의 호감이 크게 오른다' },
    ],
  },
  hunt: {
    name: '사냥 대회', kind: 'people', bad: false, icon: 'unit-general', art: 'event-goguryeo-hunt',
    line: '겨울 들판에서 장수들이 사냥을 겨룬다.',
    beats: ['겨울 들판에서', '장수들이 사냥을 겨룬다.'],
    ask: '잡은 짐승을 어찌할까?',
    opts: [
      { name: '고기를 나눈다', does: '군대 사기와 장수의 정이 오른다' },
      { name: '가죽을 판다', does: '곡식이 들어온다' },
    ],
  },
  // ── 뒷일 (echoes.ts · 형 12-25): 고른 답이 몇 달 뒤 돌아온다. {g} 는 새로 온 사람 · {a} 편을 받은 장수 · {b} 외면당한 장수
  sodoThanks: {
    name: '소도에서 나온 사람', kind: 'sodo', bad: false, icon: 'status-good-omen', art: 'event-sodo-return',
    line: '소도에 숨었던 이가 제 발로 걸어 나왔다. 이름은 {g}. {f} 땅의 길을 훤히 안다.',
    beats: ['소도에 숨었던 이가 제 발로 걸어 나왔다.', '"그때 문을 닫아 주지 않으셨다면 소인은 이미 죽은 목숨이옵니다."', '이름은 {g}. {f} 땅의 길을 훤히 안다.'],
    ask: '이 사람을 어찌 쓸까?',
    opts: [
      { name: '곁에 둔다', does: '{g}, 이 사람이 새 장수가 된다 · {f}의 호감이 떨어진다' },
      { name: '고향 길을 묻는다', does: '길을 들킨 {f} 군대의 사기가 꺾인다 · 우리 고을마다 경계가 오른다 · 이 사람은 떠난다' },
    ],
  },
  sodoBrother: {
    name: '넘겨준 이의 아우', kind: 'sodo', bad: true, icon: 'status-bad-omen', art: 'event-brother-revenge',
    line: '산길을 막은 무리가 있다. 앞에 선 자는 우리가 {f}에 넘겨준 이의 아우다.',
    beats: ['산길을 막은 무리가 있다. 앞에 선 자가 소리친다.', '"내 형을 {f} 손에 넘긴 게 너희지!"', '{n} 앞에 불빛이 다가온다.'],
    ask: '이들을 어찌할까?',
    opts: [
      { name: '형을 데려온다', does: '곡식으로 형의 몸값을 치른다 · {f}의 호감이 오른다 · 흩어진 무리가 {n}에 눌러앉아 집이 는다' },
      { name: '맞선다', does: '직접 활을 쏘아 도적 물결 셋을 막는다 · 다 막으면 쇠를 넉넉히 빼앗는다 · 뚫리면 집과 곡식을 잃는다(오래 버틸수록 덜 잃는다) · 마을을 맡은 장수의 무예가 당김을, 경계가 목책을 늘린다' },
      { name: '장수에게 맡긴다', does: '이기면 쇠를 빼앗고, 지면 집과 곡식을 잃는다 · 무예가 가장 높은 장수가 나선다 · 그 무예와 마을의 경계가 이길 확률을 올린다' },
    ],
  },
  feudMend: {
    name: '풀린 앙금', kind: 'people', bad: false, icon: 'mood-warm', art: 'event-feud-mended',
    line: '함께 싸워 이긴 뒤, {b} 장수가 술병을 들고 {a} 장수를 찾았다.',
    beats: ['함께 싸워 이긴 뒤, {b} 장수가 술병을 들고 {a} 장수를 찾았다.', '"그날 일은 묻지. 자네가 내 등을 지켰으니."'],
    ask: '두 사람에게 무엇을 줄까?',
    opts: [
      { name: '자리를 비켜 준다', does: '둘 사이가 크게 가까워진다 · 군장과의 정도 조금 오른다' },
      { name: '함께 잔을 든다', does: '술 빚을 곡식이 든다 · 둘 사이가 가까워지고 군장과의 정이 크게 오른다' },
    ],
  },
  feudPack: {
    name: '묶어 둔 짐', kind: 'people', bad: true, icon: 'status-morale-down', art: 'event-packed-saddle',
    line: '새벽, 마구간에 {b} 장수의 짐이 묶여 있다.',
    beats: ['새벽, 마구간에 {b} 장수의 짐이 묶여 있다.', '"군장께서는 그날 이미 사람을 고르셨사옵니다."'],
    ask: '{b} 장수를 붙잡을까?',
    opts: [
      { name: '내가 틀렸다고 말한다', does: '{b} 장수의 정이 크게 오른다 · 그때 편을 받은 {a} 장수의 정이 조금 떨어진다' },
      { name: '노자를 주어 보낸다', does: '{b} 장수가 우리를 떠난다 · 두 계절 동안 도읍에 머물러 다시 들일 수 있다 · 남은 장수들의 정이 조금 오른다' },
    ],
  },
  // 그림은 처음 온 도적을 따라 (산적 · 바다 도적 · cardInfoKo)
  raidAgain: {
    name: '다시 온 도적', kind: 'outside', bad: true, icon: 'status-bad-omen', art: 'event-raiders-return',
    line: '지난번 그 무리가 {n} 앞에 다시 왔다.',
    beats: ['지난번 그 무리가 {n} 앞에 다시 왔다.', '"그때 잘 받았소. 그새 식구가 늘었소."'],
    ask: '또 길값을 줄까?',
    opts: [
      { name: '길값을 더 준다', does: '처음보다 많은 곡식을 낸다(두 배까지) · 이 무리는 다시 오지 않는다' },
      { name: '맞선다', does: '직접 활을 쏘아 도적 물결 셋을 막는다 · 다 막으면 처음 준 곡식을 되찾고 쇠를 넉넉히 빼앗는다 · 뚫리면 집과 곡식을 잃는다(오래 버틸수록 덜 잃는다) · 그 고을을 맡은 장수의 무예가 당김을, 경계가 목책을 늘린다' },
      { name: '장수에게 맡긴다', does: '이기면 처음 준 곡식을 되찾고 쇠를 빼앗는다 · 지면 집과 곡식을 잃는다 · 무예가 가장 높은 장수가 나선다 · 그 무예와 고을의 경계가 이길 확률을 올린다' },
    ],
  },
  raidChief: {
    name: '갇힌 두목의 청', kind: 'outside', bad: false, icon: 'unit-general', art: 'event-chief-in-cell',
    line: '옥에 갇힌 도적 두목이 군장을 뵙겠다고 한다.',
    beats: ['옥에 갇힌 도적 두목이 군장을 뵙겠다고 한다.', '"소인의 무리는 이 언저리 길을 다 아옵니다. 부디 써 주시옵소서."'],
    ask: '두목을 어찌할까?',
    opts: [
      { name: '무리를 받아들인다', does: '먹일 곡식이 든다 · {n}에 무리가 눌러앉아 집이 는다 · 우리 고을마다 경계가 오른다' },
      { name: '다짐을 받고 풀어 준다', does: '네 해 동안 산적과 바다 도적이 오지 않는다' },
    ],
  },
  weirFull: {
    name: '그해 쌓은 보', kind: 'sky', bad: false, icon: 'status-good-omen', art: 'event-weir-full',
    line: '그해 {n}에 쌓은 보에 봄물이 가득 찼다.',
    beats: ['그해 {n}에 쌓은 보에 봄물이 가득 찼다.', '늙은 농부가 군장의 소매를 잡아끈다.', '"보십시오. 그때는 여기가 다 못 쓰는 땅이었습니다."'],
    ask: '넘치는 물을 어디로 돌릴까?',
    opts: [
      { name: '새 논을 연다', does: '올가을 수확량이 늘어난다 · {n}의 집이 는다 · 앞으로 오는 가뭄이 한 단 약해진다' },
      { name: '이웃과 나눈다', does: '맞닿은 {f}의 호감이 크게 오른다 · 장수들의 정이 오른다 · 앞으로 오는 가뭄이 한 단 약해진다' },
      { name: '못에 물고기를 기른다', does: '곡식이 들어온다 · 앞으로 오는 가뭄이 한 단 약해진다' },
    ],
  },
  loanBack: {
    name: '돌아온 곡식 수레', kind: 'outside', bad: false, icon: 'mood-joy', art: 'event-grain-carts',
    line: '그해 곡식을 꿔 간 {f}에서 수레가 줄지어 왔다.',
    beats: ['그해 곡식을 꿔 간 {f}에서 수레가 줄지어 왔다.', '"그 곡식으로 한 마을이 겨울을 났소. 이자까지 얹어 왔소."'],
    ask: '수레를 받을까?',
    opts: [
      { name: '이자까지 받는다', does: '꿔 준 것보다 많은 곡식이 들어온다' },
      { name: '갚지 말라 한다', does: '수레를 돌려보낸다 · {f}의 호감이 크게 오른다' },
    ],
  },
  // ── 내 판이 부르는 카드 (boardcards.ts · 형 12-26): 지금 이 판에서 벌어진 일이 있을 때만 온다. 그림은 public/realm/event/event-<이름>.jpg
  captiveKin: {
    name: '포로의 어버이', kind: 'people', bad: false, icon: 'plot-rescue', art: 'event-captive-kin',
    line: '옥에 갇힌 {a}의 어버이가 곡식 수레를 끌고 {f} 땅에서 찾아왔다.',
    beats: ['늙은 부부가 곡식 수레를 끌고 옥 앞에 엎드렸다.', '{f} 땅에서 온 {a}의 어버이다.', '"자식을 돌려주시옵소서. 가진 것은 이 수레뿐이옵니다."'],
    ask: '{a} 장수를 어찌할까?',
    opts: [
      { name: '돌려보낸다', does: '{a} 장수가 풀려나 제 나라로 돌아간다 · {f}의 호감이 크게 오른다 · 어버이가 싣고 온 곡식을 받는다' },
      { name: '어버이를 모셔 온다', does: '어버이가 살 집과 먹을 곡식을 내준다 · {a} 장수의 마음의 벽이 크게 낮아져 회유하기 쉽다' },
    ],
  },
  veterans: {
    name: '늙은 병사들', kind: 'people', bad: false, icon: 'unit-militia', art: 'event-veterans',
    line: '머리 센 병사들이 이제는 고향에 돌아가고 싶다고 한다.',
    beats: ['머리 센 병사들이 투구를 벗어 땅에 내려놓았다.', '몇 해째 창을 놓지 못한 이들이다.', '"이제는 제 밭을 갈아 보고 싶사옵니다."'],
    ask: '늙은 병사들을 어찌할까?',
    opts: [
      { name: '고향에 땅을 준다', does: '땅과 씨앗을 나눠 줄 곡식이 든다 · {n}의 집이 는다 · 장수들의 정이 오른다' },
      { name: '젊은 병사를 맡긴다', does: '늙은 병사들이 젊은 병사를 가르친다 · 군대 사기가 크게 오른다(사기가 오를 군대가 없으면 우리 고을마다 경계가 오른다)' },
    ],
  },
  elders: {
    name: '새 고을의 어른들', kind: 'people', bad: false, icon: 'settle-yard', art: 'event-elders',
    line: '{n} 어른들이 옛 법을 지켜 달라고 청한다.',
    beats: ['{n} 어른들이 마당에 나란히 섰다.', '깃발은 바뀌었어도 제삿날과 장날은 그대로 두고 싶어 한다.', '"옛 법만 지켜 주시면 따르겠사옵니다."'],
    ask: '{n}, 이 고을을 어느 법으로 다스릴까?',
    opts: [
      { name: '옛 법대로 둔다', does: '마음 놓은 사람들이 돌아와 {n}의 집이 크게 는다' },
      { name: '우리 법을 세운다', does: '세금을 새로 매겨 곡식이 들어온다 · 우리 고을마다 경계가 오른다 · 떠나는 이가 있어 {n}의 집이 조금 준다' },
    ],
  },
  refugees: {
    name: '국경을 넘은 사람들', kind: 'outside', bad: false, icon: 'route-column', art: 'event-refugees',
    line: '{f} 땅의 싸움을 피해 사람들이 밤에 강을 건너 {n}에 닿았다.',
    beats: ['{f} 땅에 싸움이 났다.', '짐을 진 사람들이 밤에 강을 건너 {n}에 닿았다.', '"하룻밤만 재워 주시옵소서. 돌아갈 집이 없사옵니다."'],
    ask: '이 사람들을 어찌할까?',
    opts: [
      { name: '받아들인다', does: '먹일 곡식이 든다 · {n}의 집이 크게 는다 · 제 백성을 빼앗겼다며 {f}의 호감이 떨어진다' },
      { name: '먹여서 돌려보낸다', does: '곡식이 조금 든다 · {f}의 호감이 오른다 · 장수들의 정이 오른다' },
    ],
  },
  lostEnvoy: {
    name: '길 잃은 사신', kind: 'outside', bad: false, icon: 'plot-spy', art: 'event-lost-envoy',
    line: '{t}에 가던 {f} 사신이 우리 땅에서 길을 잃었다.',
    beats: ['안개 낀 고개에서 {f} 사신이 길을 잃었다.', '품에는 {t}에 전할 편지가 들어 있다.', '"이 길이 {t} 가는 길이 맞소?"'],
    ask: '봉한 편지를 어찌할까?',
    opts: [
      { name: '편지를 뜯어본다', does: '{f} 고을 전부의 군사와 곳간을 지금 값으로 안다 · 뜯은 자국을 들키면 {f}의 호감이 떨어진다' },
      { name: '길을 일러 보낸다', does: '{f}의 호감이 오른다' },
    ],
  },
  // 『삼국사기』 백제본기 온조왕 34년: 마한의 옛 장수 주근이 우곡성에서 일어났다
  oldFlag: {
    name: '옛 깃발', kind: 'people', bad: false, icon: 'war-broken-banner', art: 'event-old-flag',
    line: '망한 {f}의 깃발이 {n} 뒷산에 올랐다. 앞에 선 이의 이름은 {g}.',
    beats: ['망한 {f}의 깃발이 {n} 뒷산에 올랐다.', '앞에 선 이의 이름은 {g}.', '"나라는 무너졌어도 깃발은 꺾이지 않았소!"'],
    ask: '{n}에 모인 무리를 어찌할까?',
    opts: [
      { name: '우두머리에게 벼슬을 준다', does: '내줄 곡식이 든다 · 우두머리가 우리 장수가 된다 · 우리 장수들의 정이 조금 떨어진다' },
      { name: '밤에 에워싼다', does: '무예가 가장 높은 장수가 나선다 · 그 무예와 고을의 경계가 이길 확률을 올린다 · 이기면 쇠를 빼앗고 우리 고을마다 경계가 오른다 · 지면 {n}의 집이 준다' },
    ],
  },
  granaryRats: {
    name: '곳간의 쥐 떼', kind: 'people', bad: false, icon: 'good-rice', art: 'event-granary-rats',
    line: '곡식이 너무 많이 쌓인 곳간에 쥐 떼가 끓는다.',
    beats: ['곳간 문을 열자 쥐 떼가 쏟아져 나왔다.', '쌓아 둔 곡식이 너무 많아 구석까지 손이 안 간다.', '"이대로 두면 반은 쥐가 먹사옵니다."'],
    ask: '넘치는 곡식을 어찌할까?',
    opts: [
      { name: '백성에게 푼다', does: '곳간의 곡식을 크게 덜어 나눠 준다 · 우리 고을마다 집이 는다 · 장수들의 정이 오른다' },
      { name: '다락 곳간을 짓는다', does: '곡식과 쇠가 조금 든다 · 상하는 곡식이 줄어 다음 가을걷이가 는다' },
    ],
  },
  vassalPlea: {
    name: '속국의 하소연', kind: 'outside', bad: false, icon: 'ask-tribute', art: 'event-vassal-plea',
    line: '우리를 섬기는 {f}에서 올해 공물을 덜어 달라는 사신이 왔다.',
    beats: ['{f} 사신이 궤짝을 열었다. 이삭 몇 줄기뿐이다.', '올해는 바칠 것이 모자란다고 한다.', '"올해만 덜어 주시옵소서. 은혜는 잊지 않겠사옵니다."'],
    ask: '{f}의 공물을 어찌할까?',
    opts: [
      { name: '공물을 덜어 준다', does: '한 해 동안 {f}에서 공물이 오지 않는다 · {f}의 호감이 크게 오른다' },
      { name: '정한 대로 받는다', does: '밀린 곡식이 지금 들어온다 · {f}의 호감이 떨어진다' },
    ],
  },
  tiredBuilders: {
    name: '지친 일꾼들', kind: 'people', bad: false, icon: 'unit-porters', art: 'event-tired-builders',
    line: '{n}의 큰 공사에 나온 일꾼들이 지쳐 주저앉는다.',
    beats: ['{n}의 큰 공사는 아직 끝이 멀었다.', '짐을 지던 일꾼들이 하나둘 주저앉는다.', '"하루만 눕게 해 주시옵소서."'],
    ask: '지친 일꾼들을 어찌할까?',
    opts: [
      { name: '쉬게 한다', does: '공사가 한 달 늦어진다 · {n}의 집이 는다 · 장수들의 정이 오른다' },
      { name: '밥과 술을 낸다', does: '곡식이 든다 · 공사는 그대로 간다 · 군대 사기가 오른다(사기가 오를 군대가 없으면 장수들의 정이 오른다)' },
      { name: '밤에도 일하게 한다', does: '공사가 한 달 빨라진다 · {n}의 집이 준다 · 장수들의 정이 떨어진다' },
    ],
  },
  // 그 장수의 각성 영상이 있으면 그림 자리에 영상을 튼다 (ui app.cardHtml)
  awakenCrowd: {
    name: '각성한 장수를 보러 온 사람들', kind: 'people', bad: false, icon: 'status-morale-up', art: 'event-awaken-crowd',
    line: '각성한 {a} 이야기를 듣고 온 사람들이 {n} 마당 앞에 늘어섰다.',
    beats: ['각성한 {a} 이야기가 온 땅에 퍼졌다.', '{n} 마당 앞에 사람들이 끝없이 늘어섰다.', '"얼굴 한 번만 뵙게 해 주시옵소서!"'],
    ask: '몰려든 사람들 앞에서 무엇을 할까?',
    opts: [
      { name: '마당에서 보여 준다', does: '눌러앉는 이가 있어 {n}의 집이 는다 · 아는 나라마다 호감이 오른다' },
      { name: '젊은 장수를 맡긴다', does: '{b} 장수의 무예가 크게 오른다 · {a} · {b} 두 사람 사이가 가까워진다' },
    ],
  },
  // 『삼국사기』 백제본기 온조왕 25년: 왕궁의 우물이 넘치고 말이 소를 낳으니, 일관이 이웃 나라를 아우를 징조라 했다
  omenCalf: {
    name: '말이 소를 낳았다', kind: 'sky', bad: false, icon: 'good-ox', art: 'event-omen-calf',
    line: '궁궐 우물이 넘치고 말이 소를 낳았다. 점치는 이는 이웃 나라를 아우를 징조라 한다.',
    beats: ['달 밝은 밤, 궁궐 우물이 넘쳐흘렀다.', '그 밤에 마구간의 말이 소를 낳았다.', '점치는 이가 아뢴다. "이웃 나라를 아우르실 징조이옵니다."'],
    ask: '이 징조를 어찌할까?',
    opts: [
      { name: '징조를 널리 알린다', does: '군대 사기와 장수들의 정이 크게 오른다 · 제 땅을 노린다며 아는 나라마다 호감이 떨어진다' },
      { name: '우물에 제사한다', does: '바칠 곡식이 조금 든다 · 조용히 넘기고 다음 가을걷이가 는다' },
    ],
  },
  sworn: {
    name: '의형제의 잔', kind: 'people', bad: false, icon: 'mood-warm', art: 'event-sworn',
    line: '{a} · {b} 두 장수가 의형제를 맺겠다고 한다.',
    beats: ['{a} · {b} 두 장수가 한 잔에 술을 나눠 마셨다.', '서로 등을 맡긴 지 오래다.', '"오늘부터 그대와 나는 한 핏줄이오."'],
    ask: '두 장수의 맹세를 어찌할까?',
    opts: [
      { name: '잔을 따라 준다', does: '술 빚을 곡식이 조금 든다 · 둘 사이가 크게 가까워진다 · 둘의 정이 오른다' },
      { name: '군기를 앞세운다', does: '사사로운 맹세를 막는다 · 군대 사기가 오른다(사기가 오를 군대가 없으면 우리 고을마다 경계가 오른다) · 둘의 정이 조금 떨어진다' },
    ],
  },
}

/** 이제 뽑지 않는 카드 (형 12-25): 약해서 뺐거나(해무리 · 새 샘) 합쳤다(씨 뿌린 뒤 잔치 → 풍년 조짐). 옛 저장과 지난 기록이 읽게 글은 남긴다 */
export const RETIRED: ReadonlySet<CardKind> = new Set<CardKind>(['halo', 'spring', 'sowfest'])
/** 뒷일로만 오는 카드 (echoes.ts) */
export const ECHO_KINDS: ReadonlySet<CardKind> = new Set<CardKind>(['sodoThanks', 'sodoBrother', 'feudMend', 'feudPack', 'raidAgain', 'raidChief', 'weirFull', 'loanBack'])
export const BOARD_KINDS: ReadonlySet<CardKind> = new Set<CardKind>(BOARD_ORDER)
/** 도적이 쳐들어온 카드: 답이 셋(값을 준다 · 직접 쏜다 · 장수에게 맡긴다)이고 셈이 하나다 (events.raidPlan) */
export const RAID_KINDS: ReadonlySet<CardKind> = new Set<CardKind>(['pirates', 'bandits', 'sodoBrother', 'raidAgain'])
/** 바다에서 온 도적인가 (다시 온 도적은 처음 온 무리를 따라) */
export const isSeaRaid = (c: { readonly kind: CardKind; readonly was?: { readonly kind: CardKind } }): boolean => c.kind === 'pirates' || c.was?.kind === 'pirates'

/** 이 카드에서 고를 수 있는 답의 번호: 사정에 따라 없는 답이 있다 (화면 · 엔진 · 시험이 함께 쓴다) */
export function cardPicks(c: { readonly kind: CardKind; readonly from?: string; readonly engine?: string; readonly grand?: true }): readonly (0 | 1 | 2)[] {
  if (c.kind === 'skyfest' && c.grand === true) return [0, 1, 2]
  if (c.kind === 'smith') return c.engine !== undefined ? [0, 1, 2] : [0, 1]
  if (c.kind === 'bounty') return c.from !== undefined ? [0, 1, 2] : [0, 1]
  if (c.kind === 'weirFull') return c.from !== undefined ? [0, 1] : [0, 2]
  return CARDS[c.kind].opts.length > 2 ? [0, 1, 2] : [0, 1]
}

/** 점괘가 잘못 볼 수 있는 갈래: 지금 뽑히는 카드만 (뒷일과 내 판이 부르는 카드는 까닭이 있어야 하므로 헛보지 않는다) */
export const CARD_KINDS = (Object.keys(CARDS) as CardKind[]).filter((k) => !RETIRED.has(k) && !ECHO_KINDS.has(k) && !BOARD_KINDS.has(k))

/**
 * 장수 다툼의 까닭 — 아무 까닭 없이 「누구 편?」만 물으니 이상했다 (형 10-29: "아무맥락없이 편드는건 이상하잖아").
 * 셋 다 고르기는 {a} 편 · {b} 편 · 침묵 (효과는 events.cardPreview). 이름 뒤에는 조사를 붙이지 않는다 (josa 규칙).
 */
export type QuarrelWhy = 'spoils' | 'town' | 'feast'
export const QUARREL_WHYS: readonly QuarrelWhy[] = ['spoils', 'town', 'feast']

const QUARREL_WHY: Readonly<Record<QuarrelWhy, Pick<CardInfo, 'line' | 'art' | 'beats' | 'ask' | 'opts'>>> = {
  // 덩이쇠 몫 — 누가 먼저 목책을 넘었나
  spoils: {
    art: 'event-quarrel-spoils',
    line: '싸움에서 거둔 덩이쇠 몫을 두고 {a} · {b} 두 장수가 다툰다.',
    beats: ['싸움에서 거둔 덩이쇠가 마당에 쌓였다.', '"목책을 먼저 넘은 건 나다!": 장수 {a}', '"길을 열어 준 건 내 군사다!": 장수 {b}', '둘 다 칼자루에 손이 간다. 모두가 군장만 본다.'],
    ask: '{a} · {b} 두 장수가 덩이쇠 몫을 두고 다툰다. 누구에게 더 줄까?',
    opts: [
      { name: '{a} 몫으로', does: '{a} 쪽 정이 오르고 {b} 쪽 정이 떨어진다 · 둘 사이에 앙금이 남는다' },
      { name: '{b} 몫으로', does: '{b} 쪽 정이 오르고 {a} 쪽 정이 떨어진다 · 둘 사이에 앙금이 남는다' },
      { name: '침묵한다', does: '둘이 스스로 나누기를 기다린다. 풀리면 둘이 가까워지고, 앙금이 남으면 둘 다 군장이 외면했다고 서운해한다' },
    ],
  },
  // 고을 맡기 — 새로 얻은 고을의 우두머리 자리
  town: {
    art: 'event-quarrel-town',
    line: '{n}, 그 고을을 누가 맡을지를 두고 {a} · {b} 두 장수가 다툰다.',
    beats: ['{n}, 그 고을을 맡을 사람을 아직 정하지 않았다.', '"그 고을 길은 내가 훤히 안다.": 장수 {a}', '"고을 사람들이 따르는 건 나다.": 장수 {b}', '둘 다 물러설 생각이 없다.'],
    ask: '{a} · {b} 두 장수가 서로 맡겠다고 다투는 곳, {n}. 누구 손에 맡길까?',
    opts: [
      { name: '{a} 손에', does: '{a} 장수가 그 고을을 맡는다 · {a} 쪽 정이 오르고 {b} 쪽 정이 떨어진다 · 둘 사이에 앙금이 남는다' },
      { name: '{b} 손에', does: '{b} 장수가 그 고을을 맡는다 · {b} 쪽 정이 오르고 {a} 쪽 정이 떨어진다 · 둘 사이에 앙금이 남는다' },
      { name: '침묵한다', does: '둘이 스스로 정하기를 기다린다. 풀리면 둘이 가까워지고, 앙금이 남으면 둘 다 군장이 외면했다고 서운해한다' },
    ],
  },
  // 술자리 시비 — 말 한마디가 화근
  feast: {
    art: 'event-quarrel-feast',
    line: '잔치 술자리에서 {a} · {b} 두 장수가 말다툼 끝에 맞붙으려 한다.',
    beats: ['잔치 술자리가 무르익은 밤.', '"그 활은 말로만 쏘는가?": 장수 {b}', '술잔이 엎어졌다. 장수 {a}, 벌떡 일어선다.', '모두가 숨을 죽이고 군장만 본다.'],
    ask: '잔치 자리에서 {a} · {b} 두 장수가 맞붙으려 한다. 누구 편을 들까?',
    opts: [
      { name: '{a} 편', does: '{a} 쪽 정이 오르고 {b} 쪽 정이 떨어진다 · 둘 사이에 앙금이 남는다' },
      { name: '{b} 편', does: '{b} 쪽 정이 오르고 {a} 쪽 정이 떨어진다 · 둘 사이에 앙금이 남는다' },
      { name: '침묵한다', does: '술이 깨면 스스로 풀기를 기다린다. 풀리면 둘이 가까워지고, 앙금이 남으면 둘 다 군장이 외면했다고 서운해한다' },
    ],
  },
}

/** 소도의 도망자 — 내놓으라는 나라가 있을 때 ({f} 는 그 나라 이름) */
const FUGITIVE_FROM: Pick<CardInfo, 'line' | 'beats' | 'ask' | 'opts'> = {
  line: '{f} 땅에서 죄를 짓고 달아난 자가 소도로 숨어들었다. {f} 사신이 그자를 내놓으라 한다.',
  beats: ['{f} 땅에서 죄를 짓고 달아난 자가 소도로 숨어들었다.', '소도에 든 이는 잡지 않는 법이다.', '{f} 사신이 그자를 내놓으라 한다.'],
  ask: '소도의 법을 지킬까?',
  opts: [
    { name: '법을 지킨다', does: '{f} 호감이 떨어진다 · 우리 장수들 마음이 놓인다' },
    { name: '넘겨준다', does: '{f} 호감이 오르고 사례 곡식이 들어온다 · 다른 이웃 나라들은 우리가 법을 깼다고 나쁘게 본다' },
  ],
}

/** 그해 쌓은 보: 범람 때 쌓은 둑이면 */
const WEIR_FLOOD: Pick<CardInfo, 'name' | 'line' | 'beats'> = {
  name: '그해 쌓은 둑',
  line: '그해 {n}에 쌓은 둑 안쪽에 봄물이 가득 찼다.',
  beats: ['그해 {n}에 쌓은 둑 안쪽에 봄물이 가득 찼다.', '늙은 농부가 군장의 소매를 잡아끈다.', '"보십시오. 그때는 여기가 다 못 쓰는 땅이었습니다."'],
}

/** 국경을 넘은 사람들: 그 나라와 싸우는 나라를 우리가 알면 */
const REFUGEES_WAR: Pick<CardInfo, 'line' | 'beats'> = {
  line: '{f} · {t} 두 나라의 싸움을 피해 사람들이 밤에 강을 건너 {n}에 닿았다.',
  beats: ['{f} · {t} 두 나라의 싸움이 길어진다.', '짐을 진 사람들이 밤에 강을 건너 {n}에 닿았다.', '"하룻밤만 재워 주시옵소서. 돌아갈 집이 없사옵니다."'],
}

/**
 * 의형제의 잔: 맹세한 두 장수가 남자 둘이 아닐 때 — ww 여자 둘 · mw 남녀. 부르는 말과 그림이 갈린다 (남자 둘은 CARDS.sworn 그대로)
 * 남녀는 돌 위의 잔을 두고 손을 맞잡은 그림이 이미 있다 · 여자 둘은 전용 그림이 없어 사람이 안 나오는 큰 잔치 그림을 쓴다
 */
export type SwornPair = 'ww' | 'mw'
export const SWORN_PAIR: Readonly<Record<SwornPair, Pick<CardInfo, 'name' | 'line' | 'art'>>> = {
  ww: { name: '의자매의 잔', line: '{a} · {b} 두 장수가 의자매를 맺겠다고 한다.', art: 'event-great-feast' },
  mw: { name: '의남매의 잔', line: '{a} · {b} 두 장수가 의남매를 맺겠다고 한다.', art: 'event-alliance-oath' },
}

type CardSpec = {
  readonly kind: CardKind; readonly why?: QuarrelWhy; readonly from?: string; readonly to?: string; readonly pair?: SwornPair; readonly sev?: 1 | 2 | 3; readonly grand?: true; readonly was?: { readonly kind: CardKind }
  readonly war?: true; readonly calm?: true; readonly early?: true
}

/**
 * 사정이 다르면 글이 갈리는 카드 (비평 12-27: 글이 판과 어긋났다). 영어 열쇠는 card.<kind>.<갈래>.<칸>
 *   war 그 나라와 싸우는 중 · calm 함께 이긴 싸움 없이 풀린 사이 · early 이삭이 패기 전, 봄
 */
type AltKey = 'war' | 'calm' | 'early'
export const CARD_ALT: Readonly<Partial<Record<CardKind, { readonly [K in AltKey]?: Partial<Pick<CardInfo, 'line' | 'beats' | 'ask' | 'opts'>> }>>> = {
  bounty: { early: {
    line: '얼었던 땅이 고르게 풀리고 봄비가 알맞다. 올해는 풍년이 들겠다.',
    beats: ['얼었던 땅이 고르게 풀리고 봄비가 알맞다.', '올해는 풍년이 들겠다.'],
  } },
  mhscold: { war: {
    line: '싸움이 이어지는 겨울, 마한왕이 사신을 보내 온조를 꾸짖었다.',
    beats: ['싸움이 이어지는 겨울, 마한왕이 사신을 보내왔다.', '마한은 온조 일행이 처음 한강에 왔을 때 땅을 내줬다.', '“땅을 내준 은혜를 창으로 갚는 거요?”'],
    ask: '마한왕의 꾸짖음에 어떻게 답할까?',
    opts: [
      { name: '사신을 달래어 보낸다', does: '마한의 호감이 오른다.' },
      { name: '꾸짖음을 물리치고 경계를 선다', does: '우리 고을의 경계가 오르고 마한의 호감이 떨어진다.' },
    ],
  } },
  mhhunt: { war: { ask: '사냥으로 배불리 먹인 군사를 국경에 보일까, 쉬게 할까?' } },
  sodoBrother: { war: { opts: [
    { name: '형을 몰래 빼 온다', does: '{f} 땅에서 형을 몰래 데려오느라 곡식이 든다 · 흩어진 무리가 {n}에 눌러앉아 집이 는다' },
    CARDS.sodoBrother.opts[1], CARDS.sodoBrother.opts[2]!,
  ] } },
  feudMend: { calm: {
    line: '달 밝은 밤, {b} 장수가 술병을 들고 {a} 장수를 찾았다.',
    beats: ['달 밝은 밤, {b} 장수가 술병을 들고 {a} 장수를 찾았다.', '"그날 일은 묻지. 한솥밥을 먹는 사이 아닌가."'],
  } },
}
const altOf = (c: CardSpec): AltKey | null => (['war', 'calm', 'early'] as const).find((k) => c[k] === true && CARD_ALT[c.kind]?.[k] !== undefined) ?? null

/** 다시 온 바다 도적: 처음 준 것이 길값이 아니라 몸값이다 */
const RAID_AGAIN_SEA: Pick<CardInfo, 'ask' | 'opts'> = {
  ask: '또 몸값을 줄까?',
  opts: [{ ...CARDS.raidAgain.opts[0], name: '몸값을 더 준다' }, CARDS.raidAgain.opts[1], CARDS.raidAgain.opts[2]!],
}

/** 보고 줄에 남은 사정으로 그 카드를 다시 찾는다: 답의 이름이 카드에 떠 있던 그대로 적히게 (events.resolveCard) */
export const specOfLine = (l: { readonly card: CardKind; readonly why?: QuarrelWhy; readonly from?: string; readonly pair?: SwornPair; readonly grand?: true; readonly was?: CardKind; readonly war?: true }): CardSpec => ({
  kind: l.card, ...(l.why !== undefined ? { why: l.why } : {}), ...(l.from !== undefined ? { from: l.from } : {}), ...(l.pair !== undefined ? { pair: l.pair } : {}),
  ...(l.grand === true ? { grand: true as const } : {}), ...(l.was !== undefined ? { was: { kind: l.was } } : {}), ...(l.war === true ? { war: true as const } : {}),
})

/** 이 카드의 글·그림 — 영어 화면이면 i18n/content-en.ts 의 글로 (없는 칸은 한국어 · 한국어 화면은 아래 그대로) */
export function cardInfo(c: CardSpec): CardInfo {
  const ko = cardInfoKo(c)
  if (lang() !== 'en') return ko
  const grand = c.kind === 'skyfest' && c.grand === true
  const base = grand ? 'card.grandfest' : `card.${c.kind}`
  const alt = grand ? null : c.kind === 'quarrel' ? c.why ?? 'spoils' : c.kind === 'fugitive' && c.from !== undefined ? 'from' : c.kind === 'weirFull' && c.was?.kind === 'flood' ? 'flood' : c.kind === 'refugees' && c.to !== undefined ? 'war' : altOf(c)
  const key = alt === null ? base : `${base}.${alt}`
  const pick = (f: string, v: string): string => tc(`${key}.${f}`, tc(`${base}.${f}`, v))
  // 세기가 다른 재해: 이름과 덧붙는 마지막 자막 한 줄 (card.<kind>.sev0|1.name · .beat · 12-07) · 글이 통째로 다른 작은 재해는 card.<kind>.sev0.line · beat0…
  const sev = !grand && c.sev !== undefined && c.sev !== 2 && SEV[c.kind] !== undefined ? (c.sev === 1 ? 0 : 1) : null
  const mild = sev === 0 && SEV[c.kind]!.mild !== undefined
  const nBase = grand ? ko.beats.length : CARDS[c.kind].beats.length
  return {
    ...ko,
    name: sev !== null ? tc(`${base}.sev${sev}.name`, ko.name) : pick('name', ko.name),
    line: mild ? tc(`${base}.sev0.line`, ko.line) : pick('line', ko.line),
    ask: pick('ask', ko.ask),
    beats: ko.beats.map((b, i) => (mild ? tc(`${base}.sev0.beat${i}`, b) : sev !== null && i >= nBase ? tc(`${base}.sev${sev}.beat`, b) : pick(`beat${i}`, b))),
    opts: ko.opts.map((o, i) => ({ ...o, name: pick(`opt${i}.name`, o.name), does: pick(`opt${i}.does`, o.does) })) as unknown as CardInfo['opts'],
  }
}

/** 이 카드의 한국어 글·그림 — 장수 다툼은 까닭(why)에 따라 (없으면 덩이쇠 몫) · 소도의 도망자는 내놓으라는 나라가 있으면 (보고 줄 prose 도 읽는다) */
export function cardInfoKo(c: CardSpec): CardInfo {
  if (c.kind === 'skyfest' && c.grand === true) return GRAND_FEST
  if (c.kind === 'quarrel') return { ...CARDS.quarrel, ...QUARREL_WHY[c.why ?? 'spoils'] }
  if (c.kind === 'fugitive' && c.from !== undefined) return { ...CARDS.fugitive, ...FUGITIVE_FROM }
  if (c.kind === 'weirFull' && c.was?.kind === 'flood') return { ...CARDS.weirFull, ...WEIR_FLOOD }
  if (c.kind === 'refugees' && c.to !== undefined) return { ...CARDS.refugees, ...REFUGEES_WAR }
  if (c.kind === 'sworn' && c.pair !== undefined) return { ...CARDS.sworn, ...SWORN_PAIR[c.pair] }
  if (c.kind === 'raidAgain' || c.kind === 'raidChief') return { ...CARDS[c.kind], ...(c.kind === 'raidAgain' && isSeaRaid(c) ? RAID_AGAIN_SEA : {}), art: isSeaRaid(c) ? CARDS.pirates.art : CARDS.bandits.art }
  const a = altOf(c)
  const base: CardInfo = a === null ? CARDS[c.kind] : { ...CARDS[c.kind], ...CARD_ALT[c.kind]![a] }
  const s = SEV[c.kind]
  if (s === undefined || c.sev === undefined || c.sev === 2) return base
  if (c.sev === 1 && s.mild !== undefined) return { ...base, name: s.name[0], ...s.mild }
  // 세기가 다르면 이름과 자막 한 줄이 다르다 — 「큰 돌림병」은 첫 장부터 무겁게 (형 11-05)
  const i = c.sev === 1 ? 0 : 1
  return { ...base, name: s.name[i]!, beats: [...base.beats, s.beat[i]!] }
}

/**
 * 세기마다의 이름(작은 · 큰)과 덧붙는 자막 한 줄 — 보통은 본래 이름 (SEV_KINDS).
 * mild — 작은 재해의 글이 본래 글과 맞지 않아 통째로 바꾸는 것 (「논바닥이 쩍쩍 갈라진다」 다음에 「다행히 아주 메마르진 않았다」 · 비평 12-27)
 */
const SEV: Partial<Record<CardKind, { readonly name: readonly [string, string]; readonly beat: readonly [string, string]; readonly mild?: Pick<CardInfo, 'line' | 'beats'> }>> = {
  drought: { name: ['가벼운 가뭄', '큰 가뭄'], beat: ['', '우물마저 말라 간다. 몇 해 만의 큰 가뭄이다!'], mild: {
    line: '비가 뜸하다. 올여름은 장마가 없어 나루가 막히지 않지만, 가을 수확량이 조금 줄어든다.',
    beats: ['비가 뜸하다.', '논물이 줄었지만 땅이 아주 메마르진 않았다. 올여름은 장마도 없다.', '가을걷이가 조금 줄겠다.'],
  } },
  locust: { name: ['메뚜기 몇 무리', '하늘을 덮은 메뚜기'], beat: ['', '해가 가려질 만큼 끝없이 몰려온다!'], mild: {
    line: '들 끝에 메뚜기 몇 무리가 내려앉았다.',
    beats: ['들 끝에 메뚜기 몇 무리가 내려앉았다.', '무리가 크지는 않다.'],
  } },
  plague: { name: ['가벼운 돌림병', '큰 돌림병'], beat: ['앓는 이가 아직 많지는 않다.', '마을마다 곡소리가 끊이지 않는다!'] },
  pirates: { name: ['좀도둑 배 몇 척', '바다 도적 큰 무리'], beat: ['배 몇 척뿐인 좀도둑이다.', '수평선을 메운 큰 무리다!'] },
  bandits: { name: ['좀도둑 몇 놈', '산적 큰 무리'], beat: ['몇 놈뿐인 좀도둑이다.', '끝이 안 보이는 큰 무리다!'] },
  flood: { name: ['작은 물난리', '큰 홍수'], beat: ['물은 무릎께에서 멎었다.', '지붕까지 물이 찬다. 몇십 년 만의 큰물이다!'] },
}
/** 세기를 굴리는 재해 */
export const SEV_KINDS: ReadonlySet<CardKind> = new Set(Object.keys(SEV) as CardKind[])

/**
 * 고르지 않으면 둘째가 걸리는 카드: 망명자는 돌려보낸다 · 연정 소문은 모른 척 · 소도에서 나온 사람은 길만 묻는다 · 두목은 풀어 준다 ·
 * 내 판이 부르는 카드는 잃는 것이 적은 쪽 (가만히 있는데 잡아 둔 장수가 풀려나거나, 새 장수가 들거나, 곳간의 넷째 몫이 나가는 일이 없게)
 */
const SECOND_FALLS: ReadonlySet<CardKind> = new Set<CardKind>(['exile', 'romance', 'sodoThanks', 'raidChief', 'captiveKin', 'veterans', 'refugees', 'lostEnvoy', 'oldFlag', 'granaryRats', 'vassalPlea', 'omenCalf'])
/** 고르지 않으면 걸리는 답 — 장수 다툼은 침묵 · 위 표의 카드는 둘째 · 나머지는 첫째 */
export const cardFallback = (kind: CardKind, grand?: boolean): 0 | 1 | 2 => (kind === 'quarrel' || (kind === 'skyfest' && grand === true) ? 2 : SECOND_FALLS.has(kind) ? 1 : 0)

/** 제천 대회 — 궁궐 3단 이상의 하늘 제사 (festival.ts · CAPITAL §1-3). 옛 skyfest 를 키운 것: 고름 셋 · 놀이는 활쏘기·장수 겨루기 · 노래와 춤은 놀이 없이 (놀이를 끄고 나와도 노래와 춤) */
export const GRAND_FEST: CardInfo = {
  name: '제천 대회', kind: 'sky', bad: false, icon: 'status-good-omen', art: 'event-skyfest',
  line: '도읍 궁궐 앞마당에 온 나라가 모여 하늘에 제사를 지낸다.',
  beats: ['궁궐 앞마당에 모닥불이 높이 올랐다.', '온 나라가 모여 하늘에 제사를 지낸다.', '이웃의 손님들도 구경하러 왔다.'],
  ask: '하늘 아래 무엇으로 겨룰까?',
  opts: [
    { name: '활쏘기 겨루기', does: '직접 쏩니다. 맞히면 이름난 무사가 도읍을 찾아오고 이웃 나라가 우리를 좋게 봅니다', icon: 'unit-archer' },
    { name: '장수 겨루기', does: '우리 장수가 이웃의 이름난 장수와 겨룹니다. 이기면 그 장수의 마음이 우리 쪽으로 기울고 군대 사기가 오릅니다', icon: 'treasure-ring-sword' },
    { name: '노래와 춤', does: '놀이 없이 하늘에 노래와 춤을 바칩니다. 도읍에 사람이 늘고 장수들 정이 오릅니다', icon: 'status-feast' },
  ],
}
