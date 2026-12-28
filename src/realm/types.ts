/**
 * 나라(realm)의 상태 — 판 하나 (docs/realm/SYSTEMS.md §0 · BUILD §1-2)
 *
 * **JSON 으로 그대로 직렬화되는 평범한 객체**만 쓴다 — 클래스·함수·Map 금지.
 * 그래야 저장·비교·리플레이가 공짜다 (BUILD §1-2). 모음은 배열이 아니라 id 를 열쇠로 한 기록이다.
 *
 * R1 의 범위: 지도 · 세력 · 장수 · 군대 · 정보 · 경계.
 * R1.5 (FLOW, 2026-10-18): 가호·창고(곡식·철) · 징병·해산 · 관계·사신 · 이김·짐. 사건·회유는 R3~R4.
 */
import type { Equip, Kit, Outcome, UnitKind } from './battle.ts'
import type { Source } from './intel.ts'
import type { RoundAt } from './tactics.ts'

/** 계절 번호 0 = 첫해 봄. 계절 = 번호 % 4 */
import type { CardKind, QuarrelWhy, SwornPair } from './data/cards.ts'
import type { GuardWhy } from './council.ts'
import type { CustomId } from './data/customs.ts'

export type SeasonOfYear = 'spring' | 'summer' | 'autumn' | 'winter'

/** 고을 종류 (SYSTEMS §1-1) */
export type NodeKind = 'capital' | 'village' | 'sodo' | 'port' | 'fort' | 'ironMine' | 'wild'

/**
 * 지형 꼬리표 (SYSTEMS §1-2) — 화면에는 숫자가 아니라 문장으로 나간다 (data/prose).
 * 규칙에 걸리는 것만 둔다; 늘릴 때는 SYSTEMS §1-2 표에 먼저 적는다.
 */
export type Tag = 'reeds' | 'shallows' | 'pines' | 'high' | 'palisade' | 'moat' | 'fog' | 'iron' | 'sodo' | 'pasture' | 'earthwall'

/** 길 종류 (SYSTEMS §1-1) */
export type EdgeKind = 'field' | 'pass' | 'forest' | 'reeds' | 'ford' | 'sea' | 'mudflat'

export interface RNode {
  readonly id: string
  readonly name: string
  /** 지금 지명으로 바꾼 고을의 옛 이름 (꼬리말 뗀 것 · '' 이면 바꿨으되 따로 적을 옛 이름 없음) — data/placenames.ts */
  readonly old?: string
  /** 옛 판의 고을 일터 하나 — 이제는 lots (works.lvOf 가 둘 다 읽는다) */
  readonly work?: import('./works.ts').WorkWhat
  /** 일터의 단 (없으면 1) — 올릴수록 효과가 곱으로 붙는다 */
  readonly workLv?: number
  /** 터마다 일터 — 일터 → 단 (고을 종류만큼 터 · works.lotCap) · 고을과 함께 넘어간다 (형 11-05: 논을 지으면 다른 걸 못 짓는 게 말이 안 된다) */
  readonly lots?: Readonly<Partial<Record<import('./works.ts').WorkWhat, number>>>
  /** 터마다 일터와 단 — 터 차례대로 · 같은 일터가 여럿일 수 있다 (형 11-09: 논 넷도 된다) · 없으면 옛 lots 를 읽는다 (works.sitesOf) */
  readonly sites?: ReadonlyArray<import('./works.ts').Site>
  /** 공사로 더 닦은 터 수 (works.lotCap 에 더한다 · 형 11-08: "자물쇠 걸어놨으면 열 수도 있다는 거 아님?") */
  readonly lotsOpen?: number
  /** 다 지은 큰 공사 (wonders.ts) — 고을과 함께 넘어간다 · 그 고을을 쥔 나라가 힘을 갖는다. 옛 저장에는 없다 */
  readonly wonder?: import('./wonders.ts').WonderId
  /** 성벽 밖에 놓아 둔 함정 — 밟힌 만큼 사라진다 (traps.ts). 옛 저장에는 없다 */
  traps?: import('../field/traps.ts').TrapStock
  /** 토성 궁성 (palace.ts) — 4단 궁궐이 선 도읍은 지킴이 한 단 더 든든하다 */
  walled?: true
  readonly kind: NodeKind
  readonly tags: readonly Tag[]
  /** 다스리는 세력 id. 무주지는 null */
  owner: string | null
  /** 가호 (집 수) — 군사·장정·수확의 원천 (FLOW §2). 징병하면 줄고 해산하면 돌아온다 */
  hh: number
  /** 봄에 심은 가호 — 가을 수확은 이것이 정한다 (FLOW §1: 봄 징병은 그해 농사를 깎는다) */
  sown: number
  /** 빈땅(kind 'wild')만 — 이 땅이 품을 수 있는 가호 상한. 개척해 사람을 보내면 여기까지 빨리 큰다 (economy.settleLimit) */
  readonly room?: number
  /** 억지로 이주시킨 고을 — 이 계절까지 집이 늘지 않는다 (economy.migrateHouses · 형: "강제이주"). 없으면 없음 */
  uprooted?: number
  /** 이번 계절 이 고을에서 억지로 내보낸 집 — 한 계절 몫(migrateShare)을 여러 번 나눠 눌러도 넘지 않게 */
  movedOut?: { readonly season: number; readonly n: number }
  /** 달 시계 — 이번 계절 이 고을에서 뽑은 군사 · 개척으로 떠나보낸 집 (한 계절 한도를 석 달에 나눠 써도 넘지 않게 · economy.spentThisSeason) */
  drafted?: { readonly season: number; readonly n: number; readonly hh: number }
  settledOut?: { readonly season: number; readonly n: number }
  /** 백성 배치로 이 고을로 오는 길 위의 집 — 계절마다 조금씩 닿는다 (economy.stepInbound). 없으면 없음 · 옛 저장에도 없다 */
  inbound?: { readonly faction: string; readonly n: number }
  /** 곳간을 열어 유민을 부른 턴 (economy.applyCall · 고을마다 한 계절에 한 번) */
  calledAt?: number
  /** 고을 세율 (형 12-15 · 문명의 생산력) — 0 가볍게 · 2 무겁게 · 없으면 보통. 무거우면 가을걷이 + · 집이 덜 는다 (economy.taxHarvest · taxGrow) */
  tax?: 0 | 2
  /** 지금 주인이 이 고을을 쥔 계절 (차지·개척·다시 일어남) — 화면의 「최근에 차지한 고을 먼저」 (형 10-27). 판 처음부터 쥔 고을은 없음 */
  takenAt?: number
  /** 개척으로 이 마을을 연 나라 (빈 땅에 처음 선 때만 · 차지한 고을엔 없다) — 새내기 유예(grace.freshSpared)가 묻는다. 옛 저장에는 없다 */
  foundedBy?: string
  /** 주인 없는 철광·포구에 쌓인 것 — 군대가 밟으면 그 나라가 거둔다 (economy.stepSites · 형 11-05) */
  stash?: Partial<Record<Good, number>>
  /** 도읍과 길이 끊긴 동안 이 고을에 쌓인 곡식 */
  localGrain?: number
}

export interface REdge {
  readonly id: string
  readonly a: string
  readonly b: string
  readonly kind: EdgeKind
  readonly waterway?: 'river'
  readonly coastalEnd?: string
  readonly tags: readonly Tag[]
}

/** 세력의 머리 — 플레이어인가, 어떤 성향의 AI 인가 (SYSTEMS §11, R1 은 둘만) */
export type Mind = 'player' | 'greedy' | 'cautious'

export interface Faction {
  readonly id: string
  readonly name: string
  readonly mind: Mind
  /** 국읍 고을 id */
  readonly capital: string
  /** 새로 뽑는 군사의 장비 (FLOW §2) */
  readonly equip: Equip
  /** 계절마다 바깥과의 교역으로 들어오는 것 — 독로국의 왜 교역 같은 (FLOW §3). 없으면 0 */
  readonly income?: { readonly grain: number; readonly iron: number }
  /**
   * 군주 — 장수 id (docs/realm/HEROES.md, 형: "군주는 따로 있어야 하고 장군이랑 별개"). 군대를 이끌지 않고 도읍에 머문다.
   * 능력치가 나라 전체에 작게 걸린다 (heroes.rulerOf). 옛 판에는 없다.
   */
  readonly ruler?: string
  /** 집 자동 분배를 껐다 (economy.stepMigration). 없으면 켜짐 — 옛 판도 켜짐. AI 는 늘 켜짐 */
  migrateOff?: boolean
  /** 달 시계 — 이번 계절 백성 배치로 옮긴 집 (한 계절 한도 placeShare 장부 · economy.placeLimit) */
  placed?: { readonly season: number; readonly n: number }
  /** 풍습 (data/customs.ts · CUSTOMS.md §7) — 없으면 제 결의 풍습 둘. 섞임으로 받거나 버리면 여기 적힌다 */
  customs?: CustomId[]
  /**
   * 도읍을 잃고 피한 조정 (형: "내도읍 뺏기자마자 지는건 좀 오바") — since 계절부터 seat 고을에서 버틴다.
   * exileSeasons 안에 도읍을 되찾으면 사라지고, 못 되찾거나 고을을 다 잃으면 진다 (season.stepExile)
   */
  exile?: { since: number; seat: string }
  /**
   * 연패 (달 시계 · FOCUS C) — 잇달아 진 싸움 수 n. beatenStreak 에 닿으면 until 턴까지 AI 가 새 출정을 쉰다 (rout.ts).
   * 옛 판·플레이어 나라에는 없다
   */
  beaten?: { n: number; until?: number }
  /** 싸움에서 잃은 사람 장부 (달 시계 · AI 징병 상한에서 뺀다 · 계절마다 warDeadHeal 몫씩 아문다 · rout.ts). 옛 판에는 없다 */
  warDead?: number
  /** 궁궐 (palace.ts · CAPITAL §1-1) — tier 단 · stage 다음 단까지 쌓은 몫 · busy 지금 쌓는 몫이 끝나는 턴 · lost 도읍을 잃어 한 단 내려왔다. 없으면 1단 · 옛 저장에는 없다 */
  palace?: { tier: 1 | 2 | 3 | 4; stage: number; busy?: number; lost?: true }
  /** 조정 — 자리 → 앉은 장수 id (palace.ts · CAPITAL §1-2). 옛 저장에는 없다 */
  seats?: Partial<Record<import('./palace.ts').Seat, string>>
  /** 연 자리 — 연 차례대로 (첫 자리는 건의의 몫이 하나 크다 · 형 12-25). 옛 저장에는 없다: 앉은 자리를 연 자리로 친다 */
  seatOrder?: import('./palace.ts').Seat[]
  /** 조정 건의 (court.ts · 형 12-25) — 앉은 턴 · 밀려서 다음 몫이 하나 커진 자리 · 마지막으로 말한 계절 번호 · 마지막으로 자리를 청한 계절 번호. 옛 저장에는 없다 */
  seatSince?: Partial<Record<import('./palace.ts').Seat, number>>
  seatWait?: Partial<Record<import('./palace.ts').Seat, 1>>
  seatSpoke?: Partial<Record<import('./palace.ts').Seat, number>>
  wantAt?: number
  /** 대장군이 앉아 있으면 계절마다 알아서 뽑는다 (season.autoDraftOrders). 없으면 끔 */
  autoDraft?: boolean
}

/** 나라 사이 관계 (FLOW §4) — 판은 중립에서 시작한다. 화친은 `until` 계절에 끝난다 */
export interface Relation {
  state: 'war' | 'neutral' | 'truce' | 'ally'
  until: number | null
  /**
   * 호감 −100..100 (외교 둘째판, 2026-10-18 — 형: "외교가 좀 재미없음"). 없으면 0.
   * 선물·받아 준 청·교역·장터·같은 적과 싸움으로 오르고, 들킨 공작·거절·깨진 약속·저버린 부탁으로 내린다 (diplomacy.addFavor)
   */
  favor?: number
  /** 함께 치자는 약속 — `by` 가 `node` 를 `until` 계절까지 친다 (diplomacy.checkPledges) */
  pledges?: Pledge[]
  /** 땅을 앗은 마지막 계절 — 앗은 나라 id 로 (stance.tookRecently: 밀리는 쪽이 화친을 청할 까닭) */
  took?: Record<string, number>
  /**
   * 조공하는 사이 — 이 쌍의 한쪽이 `lord` 에게 `until` 계절까지 조공한다 (맹주의 길 — suzerain.ts). 전쟁이 나면 끊긴다.
   * waive — 이 턴 앞까지는 공물을 덜어 줬다 (사건 「속국의 하소연」 · diplomacy.waiveTribute). 옛 저장에는 없다
   */
  vassal?: { readonly lord: string; readonly until: number; readonly waive?: number }
  /** 두 나라 사이에 있었던 일 — 새것이 뒤, 오래된 것부터 걷는다 (P.realm.deedsKeep). 나라 카드의 "우리 사이에 있었던 일" */
  deeds?: Deed[]
}

/**
 * 나라 사이에 있었던 일 하나 — `by` 가 한 일 (형: "이나라가 나한테 잘못한일 잘한일 … 언제 그랬는지와 함께").
 *   rel 사이가 바뀜(st·why) · take 고을을 빼앗음(n) · yes/no 청을 들어줌·물리침(ask) · gift 선물 ·
 *   kept/broke 함께 치자는 약속을 지킴·어김(n) · plot 공작이 들킴
 */
export interface Deed {
  readonly s: number
  readonly by: string
  readonly k: 'rel' | 'take' | 'yes' | 'no' | 'gift' | 'kept' | 'broke' | 'plot'
  readonly st?: Relation['state']
  readonly why?: RelationWhy
  readonly n?: string
  readonly ask?: string
}

/**
 * 속셈의 까닭 (stance.ts) — 남의 나라가 화친·동맹·깨기·청을 꺼내는 까닭. 화면에 말로 보인다.
 * losing 밀린다 · fronts 두 쪽 싸움 · hungry 굶주림 · leader 앞서가는 나라 · commonFoe 같은 적 · favor 가까워짐 ·
 * weak 센 이웃이 두렵다 · strong 제 힘을 믿는다 · surplus 남는 것 · ally 동맹이라 · tooBig 상대가 너무 커졌다 · prey 상대가 만만하다
 */
export type Why =
  | 'losing' | 'fronts' | 'hungry' | 'leader' | 'commonFoe' | 'favor'
  | 'weak' | 'strong' | 'surplus' | 'ally' | 'tooBig' | 'prey'
  /** 두 큰 나라 사이에서 줄을 탄다 (사벌 「줄타기」 — data/customs.ts) */
  | 'between'

/** 동맹의 약속 하나 — 지키면 호감 +, 저버리면 호감 크게 − */
export interface Pledge {
  readonly by: string
  readonly node: string
  readonly until: number
}

/**
 * 한 나라의 창고 — 국읍 창고 (SYSTEMS §7-5). 곡식·철에 땅마다 나는 소금·나무·말
 * (형: "자원들도 다각화해야할거같은데 — 뭘하든 돈만쓰면 되는게 맞나" · "갯마을은 철이 안나는 지역인가?").
 * 소금·나무·말은 옛 저장에 없다 — 없으면 0 (economy.goodOf).
 *   소금 — 바닷가에서 난다. 겨울에 곡식이 썩지 않게 하고, 멀리 나간 군대의 양식을 아낀다. 뭍의 나라가 탐낸다
 *   나무 — 솔숲·산·숲길 고을에서 난다. 목책·해자를 짓고, 배(수군)를 만들고, 빈땅을 일군다
 *   말   — 너른 들(목장)에서 난다. 기병을 뽑는다. 변한엔 드물다
 */
export interface Stock {
  grain: number
  iron: number
  salt?: number
  wood?: number
  horse?: number
}

/** 창고의 것 다섯 */
export type Good = 'grain' | 'iron' | 'salt' | 'wood' | 'horse'

/**
 * 사이가 바뀐 까닭 — attack 땅에 군대를 들였다 · betray 화친·동맹을 깨고 쳤다 · distrust 남의 배신을 보고 등 돌렸다 ·
 * plot 공작이 드러났다 · sow 이간에 넘어갔다 · tribute 조공 요구를 거절당했다 · demand 요구를 거절당했다 · break 약조를 깼다 · expire 기한이 끝났다 · envoy 사신이 맺었다
 */
/** council — 여섯 마을에 묻고 싸움을 정했다(사로) · rescue — 손잡은 나라의 도읍을 에워 구하러 왔다(이서 도읍 에우기) (data/customs.ts) · league — 합종(앞서가는 나라를 함께 치는 연합)에 들어 칼을 뽑았다 (coalition.ts) */
export type RelationWhy = 'attack' | 'betray' | 'distrust' | 'plot' | 'sow' | 'tribute' | 'demand' | 'break' | 'expire' | 'envoy' | 'council' | 'rescue' | 'league'

/** 판 — 변한 6국 축소판 · 영남 판 (형: "사료대로 키우고 땅도 넓힘" — 2026-10-18) */
/** 판 — tutorial 은 배우는 1:1 판 (변한 축소판의 지도를 빌린다) */
export type RegionId = 'tutorial' | 'mahan' | 'jumong' | 'seorabeol' | 'gujibong' | 'daemusin' | 'byeonhan-mini' | 'yeongnam' | 'south' | 'world'

/** 발견의 길 — 어떻게 그 나라를 알게 됐나 (discovery.ts · 형: "시간지나서 발견국가가 많아지면 확장하는거지 지도도") */
export type DiscoverHow = 'border' | 'envoy' | 'market' | 'war' | 'spy' | 'scout' | 'ally' | 'rumor'

/** 주고받는 몫 — 사신·청·선물. 곡식·철은 늘 있고 나머지는 없으면 0 */
export interface Goods {
  readonly grain: number
  readonly iron: number
  readonly salt?: number
  readonly wood?: number
  readonly horse?: number
}

/**
 * 사신이 청하는 것. 관계마다 할 수 있는 것이 다르다 (diplomacy.envoyOptions):
 *   gift 선물 · joint 함께 치자(동맹) · aid 지원 요청(동맹) · troops 군대 빌리기(동맹) · break 화친·동맹을 깬다
 */
export type EnvoyAsk = 'truce' | 'trade' | 'tribute' | 'alliance' | 'gift' | 'joint' | 'aid' | 'troops' | 'break'

/**
 * 밤 판의 손 — 직접 쏜 결과(dead·wounded·fled·withdrew) 또는 건너뛰기(skip: 자객 솜씨로 굴린다).
 * 구출(rescue)은 보초를 다 쓰러뜨려 묶인 장수를 데려 나오면 cleared 다.
 * 건너뛰기의 `seen` 은 진짜 지붕을 본 뒤에 맡겼나 — 그러면 굴림이 plotSkipSeenMul 만큼 준다 (보고 고르는 맛을 막는다)
 */
export interface Hand {
  readonly result: 'dead' | 'wounded' | 'fled' | 'withdrew' | 'cleared' | 'skip'
  readonly alarm: boolean
  readonly seen?: boolean
}

export type Vow = 'hold' | 'rescue' | 'heart' | 'turned'

/** 옥중 담판의 말할 거리 — 달래기 · 명분 · 이익 · 겁주기 · 인연 (docs/realm/WOO.md §2-2) */
export type WooApproach = 'soothe' | 'cause' | 'gain' | 'fear' | 'bond'
/** 갇힌 이의 반응 — 크게 흔들림 · 흔들림 · 버팀 · 노여움 */
export type WooReact = 'big' | 'sway' | 'hold' | 'rage'

export type HeroStatus = 'free' | 'captive' | 'dead'

export interface Hero {
  readonly id: string
  readonly name: string
  faction: string
  /**
   * 능력치 여섯 1~10 (docs/realm/HEROES.md §1 — 화면 이름은 prose.STAT_NAME):
   * 무예 mu · 통솔 tong · 지략 ryak · 내정 chi · 매력 deok · 의리 uiri (나라·주인에 대한 마음 — 낮으면 회유·매수에 넘어간다)
   */
  // 다섯은 자란다 (HEROES §6 — heroes.gainXp). 의리는 타고난다
  mu: number
  tong: number
  ryak: number
  chi: number
  deok: number
  readonly uiri: number
  /** 특성 id (data/traits.ts) — 0~3개 */
  readonly traits: readonly string[]
  /** 남 g · 여 w — 그림 짝짓기와 글에 쓴다 */
  readonly look: 'g' | 'w'
  status: HeroStatus
  /** 사로잡힌 곳의 세력 id */
  captor: string | null
  /**
   * 군대 없이 혼자 머무는 고을 — 군대를 이끄는 동안은 null (자리는 그 군대의 자리).
   * 맡은 고을(post)이 있으면 그 고을이다 (HEROES §3).
   */
  at: string | null
  /** 맡은 고을 — 내정·지략·매력·특성이 그 고을에 걸린다. 없으면 null */
  post: string | null
  /** 회유 중 — 사로잡은 나라가 계절마다 곡식을 내며 설득한다 (HEROES §4-1). by = 맡은 장수 */
  /**
   * 회유 — resist 는 남은 마음의 벽(림월드의 저항). 계절마다 깎이고, 다 깎인 뒤엔 계절마다 넘어올지 굴린다 (heroes.stepHeroes).
   * left 는 옛 판의 남은 계절 (resist 가 없으면 그대로 센다)
   */
  persuade?: {
    by: string | null; left: number; resist?: number; tries?: number
    /** 회유를 시작한 계절 (담판의 「처음」 · docs/realm/WOO.md §3) */
    since?: number
    /** 마지막으로 담판을 연 계절 · 그때 본 걸 거리 (새 걸 거리가 생기면 담판이 다시 뜬다) */
    talkAt?: number
    hooks?: readonly string[]
    /** 이 계절 담판에서 「이익」으로 더 낸 곡식 */
    talkGrain?: number
    /** 이 계절 담판의 「손을 내민다」가 먹혔다 — 계절 끝에 넘어온다 */
    handAt?: number
  }
  /** 옥에 갇힌 계절 (담판의 「아무도 구하러 오지 않았다」) — 갇힐 때 heroes.stepHeroes 가 적는다 */
  caughtAt?: number
  /** 처음 섬긴 나라 — 넘어갈 때 적는다 (없으면 지금 나라) */
  born?: string
  /** 원한 — 담판에서 노엽게 한 겹 (넘어올 확률이 깎이고, 넘어와도 정이 낮다) */
  grudge?: number
  /** 마음이 기욺 — 제천 대회 장수 겨루기에서 졌거나, 사로잡힌 동안 어버이를 모셔 왔다. 마음의 벽(resistOf)이 이만큼 낮다 (heroes.leanHero) */
  lean?: number
  /** 자리 없이 조정에서 뽑힌 말의 수 — 차면 자리를 청한다 (court.ts). 옛 저장에는 없다 */
  courtWins?: number
  /** 다친 장수 — 이 계절까지 군대를 이끌지 못한다 (암살이 먹혔다, plots.ts) */
  woundedUntil?: number
  /** 사신을 따라 나갔다 — 이 계절까지 자리를 비운다 (맡은 고을에 손이 안 간다) */
  awayUntil?: number
  /**
   * 정(情) 0~100 — 주인을 얼마나 믿나 (HEROES §6, 형: "장수를 오래쓰면 친밀도? 이런게 올라야 하지 않을까"). 군주는 없다.
   * 없으면 P.realm.bondStart. 섬긴 계절·이긴 싸움으로 오르고 진 싸움으로 준다. 70 이면 믿는 장수, 100 이면 특성 하나에 눈뜬다
   */
  bond?: number
  /** 각성 전 공훈 / 각성 후 기술 연료. 0이 되어도 이미 얻은 각성은 유지한다. */
  flames?: number
  /** 각성했다 — 이 판에서 능력치가 모두 오르고 얼굴이 각성 초상으로 (heroes.battleGrowth) */
  ascended?: boolean
  /** 56-A cosmetic only; missing means awake appearance on. Power remains ascended. */
  awakeningLook?: boolean
  /** Once opened through military merit, Haebi's trial stays open in this campaign. */
  trialReady?: boolean
  /** Campaign reward receipt. Prevents duplicate stat awards across saves/retries. */
  trialCleared?: boolean
  /** 이 판에서 깨어난 횟수. 과거 저장의 재각성 횟수도 보존한다. */
  ascents?: number
  /** 자라는 능력치마다 쌓인 공 — growNeed 를 채우면 한 단계 오른다 */
  xp?: Partial<Record<GrowStat, number>>
  /** 이 장수가 자라서 오른 단계 (화면이 "얼마나 컸나"를 보인다) */
  grown?: Partial<Record<GrowStat, number>>
  /** 이 나라를 섬긴 계절 */
  served?: number
  /** 정이 다 차서 눈뜬 특성 — 한 번만 */
  awoken?: string
  /** 혼인한 짝 (혈통 — heroes.wed · SYSTEMS §5-10). 한 사람은 한 번 */
  spouse?: string
  /** 부모 — 혼인에서 난 자식 장수 */
  parents?: readonly [string, string]
  /**
   * 판 밖 단련을 들고 왔다 (drill.applyDrill) — lv 단련 단계 · add 판을 열 때 더해 준 몫 (10 에 막혀 덜 든 것은 뺀 값).
   * 옛 저장 · 남의 나라 장수 · 단련 없는 장수에는 없다
   */
  drill?: { readonly lv: number; readonly add: Partial<Record<GrowStat, number>>; readonly uiri?: number }
  /**
   * 지닌 유물 (relics.applyRelics · data/relics.ts) — 이긴 판의 껴묻거리를 단련터에서 끼워 들고 왔다. 판이 그 효과를 읽는다.
   * 옛 저장 · 남의 나라 장수 · 유물 없는 장수에는 없다
   */
  relics?: readonly string[]
  /** 지닌 유물의 강화 단계 (relics.relicLvOf · ★ 둘 이상인 것만) — 옛 저장 · 강화 안 한 유물은 없다 (= 1) */
  relicLv?: Readonly<Record<string, number>>
  /** 능력치 유물이 판을 열 때 더해 준 몫 (10 에 막혀 덜 든 것은 뺀 값) */
  relicAdd?: Partial<Record<GrowStat, number>>
  /** 이 판에 이미 쓴 판마다 몇 번짜리 유물 효과 — 오리모양 토기 escape · 진묘수 ward (relics.spendRelic) */
  relicSpent?: Partial<Record<'escape' | 'ward', number>>
  /** 우리 집에서 자라 장수로 나선 계절 (heroes.stepGrowing) — 「갓 자란」 말은 이때부터 네 계절 안에만. 옛 저장에는 없다 */
  came?: number
  /**
   * 기억 (docs/realm/MEMORY.md §3 · memory.ts) — 최근 P.realm.memMax 줄, 계절 차례. 판정이 이미 낸 보고 줄에서 옮겨 적는다(굴림 없음).
   * 아직 판을 바꾸지 않는다 — 회의·회유가 읽을 것. 옛 저장에는 없다 (빈 기억)
   */
  mem?: Mem[]
}

/**
 * 장수의 기억 한 줄 — 열쇠를 짧게 둔다 (저장 크기 · 사람마다 12줄 × 장수 수백).
 *   s 계절 · k 무엇 · at 고을 · foe 상대 나라 · who 상대 사람 · how 길(Approach · 'field' 들판)·공작(PlotOp)·거리(WooApproach 를 '+'로)·풀려난 까닭
 *   res — 싸움·겨루기·나눠 떠남은 이 사람 쪽에서 본 결과(won/lost/draw · ok 도읍이 무사 · fail 털림), 공작·회유는 그 일이 먹혔나(ok/fail)
 *   n — 나눠 떠남: 떠난 고을에 남긴 몫(백분율) · on — 당한 쪽(지킨 싸움 · 공작·회유를 받았다) · keep — 줄이 넘쳐도 지우지 않는다
 */
export interface Mem {
  readonly s: number
  readonly k: MemKind
  readonly at?: string
  readonly foe?: string
  readonly who?: string
  readonly how?: string
  res?: 'won' | 'lost' | 'draw' | 'ok' | 'fail'
  readonly n?: number
  readonly on?: 1
  keep?: true
}
export type MemKind =
  | 'battle'      // 이끈 싸움: 어디서 · 누구와 · 어느 길로 · 결과
  | 'split'       // 나눠 떠남: 남긴 몫 · 그 뒤 도읍이 털렸나
  | 'plot'        // 공작을 했다/당했다: 방화·이간·매수·암살
  | 'council'     // 회의에서 낸 안: how 안의 종류 · at 칠 고을 · n 1 받아들여짐/0 안 받아들여짐 · res 결과(won·lost·ok·fail, 나면) (memory.rememberCouncil)
  | 'captured'    // 사로잡혔다: 누구에게 · 어디서
  | 'freed'       // 풀려났다: 화친(peace) · 도읍이 떨어짐(take) · 어버이에게 돌려보냄(kin) · 구출(rescue) · 넘어옴(turned)
  | 'woo'         // 회유를 받았다/했다: 누가 · 무엇으로 · 노여움
  | 'duel'        // 겨루기
  | 'betrayed'    // 동맹이 등을 돌림 · 약조 깨짐 (TODO)

/**
 * 나라의 전례 장부 한 줄 (MEMORY §3-1) — 장수가 바뀌어도 나라가 기억한다. r.lessons[나라][상대 나라] 에 최근 P.realm.lessonMax 줄.
 *   k: b 싸움 · p 공작 · s 나눠 떠남
 *   b — how 진군 길 · res 이 나라 쪽 결과 · on 지킨 싸움 · plot 바로 앞에 그 나라에 먹힌 공작이 있었다 · ally 칠 때 그 나라와 손잡은 나라 수
 *   p — how 공작 · res 먹혔나 · on 당했다 (누가 했는지 드러났을 때만 적힌다)
 *   s — at 떠난 고을 · n 남긴 몫(백분율) · raid 그 사이 떠난 고을·도읍을 빼앗겼다 · res 그 나라와 붙은 싸움의 결과(있으면)
 */
export interface Lesson {
  readonly s: number
  readonly k: 'b' | 'p' | 's'
  readonly at?: string
  readonly how?: string
  res?: 'won' | 'lost' | 'draw' | 'ok' | 'fail'
  readonly on?: 1
  readonly n?: number
  raid?: 1
  readonly plot?: 1
  readonly ally?: number
}

/** 사건 카드 한 장 (events.ts · data/cards.ts) — season 계절에 답한다. hero·hero2·node 는 카드에 붙은 사람·고을 */
export interface Card {
  readonly kind: CardKind
  readonly season: number
  readonly hero?: string
  readonly hero2?: string
  readonly node?: string
  /** 장수 다툼의 까닭 — 덩이쇠 몫 · 고을 맡기 · 술자리 시비 (없으면 덩이쇠 몫 · 옛 저장) */
  readonly why?: QuarrelWhy
  /** 쫓겨 온 사람 — 떠돌이 명단(HERO_POOL)의 그 사람. 뽑을 때 정해 두어 받기 전에 얼굴·재주를 본다 (없으면 옛 저장 — 받을 때 굴린다) */
  readonly guest?: string
  /** 그 일이 난 이웃 나라 — 쫓겨 온 사람의 고향 · 소도 도망자를 내놓으라는 나라 */
  readonly from?: string
  /** 그 일의 둘째 나라 — from 과 싸우는 나라(국경을 넘은 사람들) · 사신이 가던 나라(길 잃은 사신) */
  readonly to?: string
  /** 의형제의 잔: 맹세한 두 장수가 남자 둘이 아닐 때 (의자매 · 의남매 — 말과 그림이 갈린다) */
  readonly pair?: SwornPair
  /** 재해의 세기 — 1 작은 · 2 보통 · 3 큰 (형 11-05: "더 강한 전염병 · 더 약한 왜구 · 재해 강도를 표시하면서 variation") · 없으면 보통(옛 저장) */
  readonly sev?: 1 | 2 | 3
  /** 제천 대회 — 궁궐 3단 이상의 하늘 제사 (festival.ts). hero 우리 겨룰 장수 · hero2 이웃의 이름난 장수 · guest 찾아올 명궁 */
  readonly grand?: true
  /** 뒷일: 어느 답이 돌아온 것인가 (echoes.ts) · 화면의 「그때」 한 줄 */
  readonly was?: { readonly kind: CardKind; readonly pick: 0 | 1 | 2; readonly season: number; readonly why?: QuarrelWhy }
  /** 뒷일: 그때 낸 곡식 (길값 · 꿔 준 곡식) */
  readonly paid?: number
  /** 대장장이의 새 틀: 투석기를 곧장 놓을 우리 대장간 고을 (놓을 자리가 있을 때만) */
  readonly engine?: string
  /** 그 나라와 싸우는 중에 온 카드 — 글이 갈린다 (마한왕의 꾸짖음 · 사냥 · 이웃에서 온 형) */
  readonly war?: true
  /** 장수 화해: 함께 이긴 싸움 없이 풀린 사이 — 글이 갈린다 */
  readonly calm?: true
  /** 풍년 조짐이 봄에 왔다 (이삭이 패기 전) — 글이 갈린다 */
  readonly early?: true
}

/** 뒷일의 갈래 (echoes.ts): 소도에서 나온 사람 · 외면당한 장수 · 길값을 기억하는 무리 · 그해 쌓은 보 · 꿔 준 곡식 */
export type EchoId = 'sodo' | 'feud' | 'raid' | 'weir' | 'loan'
/** 기다리는 뒷일 하나: 어느 카드(kind)의 어느 답(pick)이 언제(made) 났고 언제(due)부터 펼 수 있나 */
export interface Echo {
  readonly id: EchoId
  readonly kind: CardKind
  readonly pick: 0 | 1 | 2
  readonly made: number
  readonly due: number
  readonly hero?: string
  readonly hero2?: string
  readonly node?: string
  readonly from?: string
  readonly why?: QuarrelWhy
  readonly sev?: 1 | 2 | 3
  /** 낸 곡식 · 다투기 전 둘의 친밀 */
  readonly n?: number
}

/** 조정 건의 (court.ts) — 유민 부르기 · 공사 서두르기 · 무장 올리기 · 국경 지키기 · 하늘의 뜻 · 마음 얻기 */
export type CourtAct = 'call' | 'rush' | 'arm' | 'guard' | 'heaven' | 'heart'
/** 고을을 차지한 뒤 — 곳간을 싣는다 · 백성을 다독인다 · 달아나는 적을 쫓는다 (aftertake.ts) */
export type AfterWhat = 'haul' | 'calm' | 'chase'
export interface CourtVoice {
  readonly hero: string
  /** 어느 자리의 일인가 */
  readonly seat: import('./palace.ts').Seat
  readonly act: CourtAct
  /** 몇 곳까지 (1 ~ courtMax) */
  readonly n: number
  /** 자리 없는 장수의 말 */
  readonly out?: true
}
export interface Court {
  /** 답할 턴 */
  readonly season: number
  readonly voices: readonly CourtVoice[]
  /** 자리를 청한다 — 있으면 voices 는 비어 있다. over 는 그 자리에 앉은 이 */
  readonly want?: { readonly hero: string; readonly seat: import('./palace.ts').Seat; readonly over?: string }
}

/** 원정 한 번 — back 계절에 돌아와 got 을 푼다 */
export interface Expedition {
  readonly hero: string
  readonly faction: string
  readonly dest: ExpDest
  readonly len: 0 | 1 | 2
  readonly back: number
  readonly got: ExpGot
}
export type ExpDest = 'wa' | 'juho' | 'neukdo' | 'north' | 'hills'
/** 원정에서 얻은 것 — 철 · 곡식 · 떠돌이 장수 · 낯선 재주(특성) · 빈손 */
export type ExpGot =
  | { readonly kind: 'iron' | 'grain'; readonly n: number }
  | { readonly kind: 'wanderer'; readonly hero: string }
  | { readonly kind: 'skill'; readonly trait: string }
  | { readonly kind: 'none' }

/** 자라는 능력치 — 의리는 타고난다 */
export type GrowStat = 'mu' | 'tong' | 'ryak' | 'chi' | 'deok'

/** 떠돌이 인재 — 봄에 어느 고을에 나타나 값을 내면 들어온다 (HEROES §4-2). until 계절이 지나면 떠난다 */
export interface Wanderer {
  readonly hero: Hero
  readonly node: string
  readonly until: number
  readonly price: number
}

/** 행군 중인 군대 — 길 위에 있다. `left` 계절 뒤 `to` 에 닿는다 */
export interface March {
  readonly from: string
  readonly to: string
  readonly edge: string
  left: number
  /** 기습으로 들어가는가 — 아니면 정면 (S = 1.0). approach 가 대로가 아니면 참 */
  readonly ambush: boolean
  /** 진군 방식 (tactics.ts) — 없으면 옛 판: ambush 면 밤길, 아니면 대로 */
  readonly approach?: Approach
  /** 계절에 막힌 길을 억지로 간다 — 눈 덮인 고개 · 불어난 나루 (사람·사기를 잃었다) */
  readonly hard?: 'winterPass' | 'summerFord'
  /** 뒤따른다 — 같은 고을을 치는 다른 우리 군대 뒤에서 원군으로 몇 합 늦게 들이친다 (형 10-25) */
  readonly follow?: boolean
  /** 군막에서 이 길을 권한 장수 — 싸움이 드러날 때 「○○의 말대로」 (COUNCIL.md · 1주 조각) */
  readonly adviser?: string
  /**
   * 떠날 때 그 고을의 주인 (null = 빈땅). 가는 사이 싸우지 않는 다른 나라 땅이 됐으면 들어가지 않고 돌아선다 —
   * 빈땅을 일구러 갔다가 남이 먼저 쥔 땅에 "우리가 군대를 들였다"가 되던 것 (형: "전쟁시도하지 않았는데 왜"). 없으면 옛 판 — 그대로 들어간다
   */
  readonly aim?: string | null
  /** 빈 땅에 선 군대를 알고 치러 간다 — 싸우지 않는 사이라도 들어가 싸운다 (전쟁이 된다). 없으면 그런 군대 앞에서 돌아선다 (season.heldBy) */
  readonly force?: true
}

/**
 * 진군 방식 (형: "강을 도하해 기습 · 대로로 행군 · 산기슭으로 · 절벽을 올라간다" 2026-10-19) — tactics.approachOptions
 *   road 대로 — 드러내 놓고 간다. 기습이 없고 질서 있게 닿는다
 *   night 밤길 — 어둠을 타고 숨어 닿는다 (옛 '기습')
 *   ford 여울 건너기 — 강 있는 길만. 먹히면 성·장정을 건너뛰고, 들키면 물 한가운데서 맞는다
 *   ridge 산기슭 돌기 — 한 계절 더 걸리지만 잘 숨고, 먹히면 뒤를 친다
 *   cliff 절벽 타기 — 산성·높은 터만. 소수 정예일수록 잘 되고, 먹히면 성을 넘는다. 떨어지면 크게 잃는다
 */
export type Approach = 'road' | 'night' | 'ford' | 'ridge' | 'cliff'

/** 챙길 군량 — 가볍게(곡식이 안 들지만 닿자마자 바닥 — 싸울 때 오래 못 버틴다) · 넉넉히(곡식이 든다) */
/**
 * 군량 — 길 계절에 더해 챙기는 계절 수(0 = 길 계절만, 닿자마자 바닥). 옛 명령의 'light'·'full' 도 받는다 (0 · rationReserve)
 * (형: "군량은 넉넉히랑 안듦 두개밖에 없는데 이거 기본수치로 주고 줄일수 있게 해야할듯")
 */
export type Ration = 'light' | 'full' | number

/**
 * 싸움의 명령 (tactics.ts — 형: "포켓몬이나 가위바위보식 상성 · 포획시도는 유저가 직접" 2026-10-19)
 *   세모: 돌격 charge > 화살비 volley > 방진 hold > 돌격
 *   한 번씩: 옆치기 flank · 불 fire · 장수 겨루기 duel
 *   사로잡기 capture · 물러나기 retreat
 */
export type Cmd =
  // 앞줄(창·방패) — 돌격 · 방진 · 길 트기 · 땅의 수: 여울 막기 · 바위 굴리기 · 성문 깨기 · 배 들이받기
  | 'charge' | 'hold' | 'open' | 'ford' | 'rocks' | 'gate' | 'ram'
  // 활 — 화살비(적 앞줄) · 맞쏘기(적 활) · 불화살 · 높은 곳
  | 'volley' | 'counter' | 'fire' | 'height'
  // 말 — 옆치기 · 돌파 · 추격 · 호위
  | 'flank' | 'punch' | 'pursue' | 'guard'
  // 장수 — 북을 친다(그냥 지휘) · 장수 겨루기 · 적장 사로잡기 · 물러나기 · 그 장수만의 비기(한 판에 한 번 — Art) · 호궤(곳간의 곡식을 풀어 먹인다 — 한 판에 한 번)
  | 'drum' | 'duel' | 'capture' | 'retreat' | 'art' | 'feast'
  // 각성기 — 각성한 우리 장수가 불꽃 하나를 태워 그 합의 규칙 하나를 꺾는다 (한 판에 한 번 · 위원회 11-04 던파 ① · DESIRE §8·§13-3)
  | 'wake'

/**
 * 장수의 비기 — 장수마다 하나, 한 판에 한 번 (형 2026-10-20: "장수스킬 장수가 있건없건 똑같나?? 싸우는 장수의 특별한 액티브 스킬이 있다면
 * 아이콘과 함께 그거라는걸 알게 해줘야함"). 특성이 먼저, 없으면 가장 높은 능력치(7 이상)에서 (heroes.heroArt).
 *   snipe 명궁의 한 발 · rite 진중 굿 · sway 항복 권유 · stand 버텨라 · ambush 샛길 기습 · vanguard 선봉에 선다 · feint 거짓 퇴각 · order 진을 다잡는다 · shout 큰 외침
 */
export type Art = 'snipe' | 'rite' | 'sway' | 'stand' | 'ambush' | 'vanguard' | 'feint' | 'order' | 'shout'

/**
 * 전투 2판 (docs/realm/BATTLE.md §전투 2판 · 형 2026-10-19: "어떤 군대가 창병움직이면 다른애들 가만있냐. 각자 행동 컨트롤") —
 * 군대를 세 무리로 나눠 깃발마다 따로 부린다: 앞줄(창·방패·긴창 · 물 위의 배) · 활(궁수·쇠뇌) · 말(기병).
 */
export type Grp = 'front' | 'bows' | 'horse'

/** 한 합의 명령 — 무리마다 하나 + 장수의 명령 하나. 빠진 무리는 맡긴다 */
export interface RoundOrder {
  readonly front?: Cmd
  readonly bows?: Cmd
  readonly horse?: Cmd
  readonly lead?: Cmd
  /** 장수의 명령을 낼 우리 장수 — 비기·겨루기 (없으면 총대장, 비기는 아직 안 쓴 장수부터) */
  readonly who?: string
  /** 사로잡을 적장 (없으면 적의 총대장) */
  readonly target?: string
  /** 손으로 치른 장수 겨루기의 끝 (겨루기 시험판 · 형 11-09) — 있으면 굴림 대신 이것 · 비기면 없다(굴림) */
  readonly duel?: 'win' | 'lose'
  /** 선봉 난전에서 확보한 돌파 수. 이번 비기와 함께 한 번 적용. */
  readonly breakthrough?: import('./vanguard.ts').Breakthrough
}

/**
 * 한 합에서 일어난 일 하나 — 누가(s · g) 몇이(n) 무엇을(c) 누구에게(tg) 해서 어떻게 됐나(res) · 상대가 잃은 사람(tl) · 우리가 잃은 사람(sl).
 * 화면은 이것으로 "우리 기병 120이 왼쪽으로 돌아 적 궁수를 쳤다. 적 궁수 30이 쓰러졌다" 를 짓는다 (prose.roundStory)
 */
export interface Act {
  readonly terrainSupport?: import('../field/types.ts').TerrainRole
  readonly breakthrough?: import('./vanguard.ts').Breakthrough
  readonly s: 'a' | 'd'
  readonly g: Grp | 'lead'
  readonly c: Cmd
  readonly n: number
  readonly tg?: Grp | 'lead'
  readonly tl?: number
  readonly sl?: number
  readonly res: 'won' | 'lost' | 'even' | 'hit' | 'blocked' | 'wasted' | 'ok' | 'fail' | 'stall'
  /** 사로잡기 — 적장 곁 호위 */
  readonly guard?: number
  /** 장수의 비기 — c 가 'art' 일 때 무엇 */
  readonly art?: Art
  /** 각성기의 기운 — c 가 'wake' 일 때 (realm/elem.ts) */
  readonly wake?: import('./elem.ts').Elem
  /** 진각성으로 낸 각성기 (큰 싸움 · 한 판에 한 번 · DESIRE §17) */
  readonly true?: true
  /** 나선 장수 (비기 · 겨루기 · 사로잡힌 이) */
  readonly hero?: string
}

/** 라운드 하나의 기록 — 화면이 그대로 풀어 보인다. n 은 처음 사람의 몫 0~1, m 은 사기 */
export interface RoundLog {
  /** 이 합 처음에 원군이 닿았다 — 그 쪽 · 닿은 사람 · 기병이 있었나 (tactics.fightRounds · 형: "로한의 기병대 같은 쾌감") */
  readonly relief?: {
    readonly side: 'a' | 'd'; readonly men: number; readonly horse: boolean; readonly cavalryOnly?: true; readonly rescue?: true
    /** 원군과 함께 닿은 장수 — 이때부터 싸움에 선다(비기·겨루기). chief: 그 쪽에 총대장이 없어 지휘를 맡았다 (형 11-03: "2합 때 도착한 내 장수가 지휘관 되는 게 맞나 · 기술도 생기고") */
    readonly heroes?: readonly string[]; readonly chief?: string
  }
  /** 그 합의 앞줄 명령(앞줄이 없으면 장수·활·말의 것) — 요약 칩 */
  readonly a: Cmd
  readonly d: Cmd
  /** 세모에서 이긴 쪽 */
  readonly beat: 'a' | 'd' | null
  /** 이번 라운드에 공격 쪽이 민 몫 0~1 (잃은 사람으로) */
  readonly push: number
  readonly na: number
  readonly nd: number
  readonly ma: number
  readonly md: number
  /** 이 라운드의 큰일 */
  readonly ev?: 'capture-ok' | 'capture-fail' | 'duel-win' | 'duel-lose' | 'fire-ok' | 'fire-back' | 'retreat' | 'retreat-fail'
  /** ev 를 낸 쪽 */
  readonly by?: 'a' | 'd'
  /** 두 쪽의 무리별 명령 */
  readonly oa?: RoundOrder
  readonly od?: RoundOrder
  /** 이 합에서 일어난 일 — 차례대로 */
  readonly acts?: readonly Act[]
  /** 합이 끝났을 때 무리별 남은 사람 (공격 쪽 · 지킴 쪽) */
  readonly ga?: Readonly<Partial<Record<Grp, number>>>
  readonly gd?: Readonly<Partial<Record<Grp, number>>>
  /** 이 합에 장수를 잃었는데 싸움은 이어진다 — 사로잡힌(taken) · 겨루기에서 쓰러진(fell) 장수 · 지휘를 넘겨받은 장수(chief) */
  readonly lostHero?: { readonly side: 'a' | 'd'; readonly hero: string; readonly how: 'taken' | 'fell'; readonly chief?: string }
  /** 어둠 속의 합 — 밤 싸움의 때, 또는 해가 진 뒤 한 합 더 (tactics 의 밤 규칙이 걸렸다) */
  readonly night?: boolean
}

/**
 * 플레이어가 고른 싸움 명령 — advance 의 tactics[battleKey] (snipes 와 같은 길).
 * cmds[i] 가 i 라운드의 명령 — 무리별 RoundOrder (옛 판의 Cmd 한 개도 받는다: 그 명령을 맞는 무리에 건다). 모자라면 맡긴다(AI 가 고른다).
 * open 이면 모자란 데서 다음 고를 것을 pending 에 적는다 (전장 화면의 시험 돌림) — 나머지는 맡긴 것으로 끝까지 돈다
 */
export interface Tactic {
  readonly fieldOrders?: string
  readonly fieldCapture?: boolean
  readonly cmds: readonly (Cmd | RoundOrder)[]
  readonly open?: boolean
  /**
   * 마지막 때마다 고른 것 (해시계 — docs/realm/BATTLE.md §해시계). dusk[k] 가 k 번째 「해질녘(밤 싸움이면 새벽)」의 고름.
   * 없으면 — 그 합의 명령(cmds)이 이미 있으면 밀어붙인 것으로 본다(옛 기록), 아니면 장수가 고른다(맡김 · AI 와 같은 셈)
   */
  readonly dusk?: readonly Dusk[]
}

/** 마지막 때의 고름 — 진을 친다(여기서 멈춘다) · 한 합 더(밤싸움 · 날이 밝아도 밀어붙인다) · 물러난다 */
export type Dusk = 'camp' | 'press' | 'retreat'

/** 싸움의 해시계 — 밤 싸움(기습·야습)이면 한밤→새벽, 아니면 아침→해질녘. slots 가 때(합)의 수 */
export interface Clock {
  readonly night: boolean
  readonly slots: number
}

/** 마지막 때에 두 쪽이 고른 것 — at 은 그 다음 합의 번호 (한 합 더면 그 합이 at) · 밀어붙인 쪽이 낸 곡식(굶었으면 hungry) */
export interface DuskLog {
  readonly at: number
  readonly a: Dusk
  readonly d: Dusk
  /** 물러나려다 따라잡힌 쪽 — 그 자리에 진을 친 것으로 (상대가 밀어붙이면 싸움이 이어진다) */
  readonly caught?: 'a' | 'd'
  readonly grain?: Readonly<Partial<Record<'a' | 'd', number>>>
  readonly hungry?: Readonly<Partial<Record<'a' | 'd', boolean>>>
}

/** 마지막 때에 우리가 고를 것 — 전장 화면이 큰 판으로 묻는다 */
export interface DuskAsk {
  /** 몇 번째 마지막 때인가 (0 이 해질녘 · 밤 싸움이면 새벽) */
  readonly k: number
  /** 밤 싸움의 끝(새벽)인가 */
  readonly night: boolean
  readonly options: readonly Dusk[]
  /** 한 합 더 — 드는 곡식 · 곳간에 있나 · 깎일 사기(처음을 100) */
  readonly grain: number
  readonly hasGrain: boolean
  readonly morale: number
  /** 지금 판세 (우리 몫 0..1) · 진을 치면 어떻게 정해지나 (우리 눈) */
  readonly edge: number
  readonly camp: 'win' | 'draw' | 'lose'
  /** 물러나면 잃을 군사 (빠져나가면) */
  readonly retreatLoss: number
  /** 물러날 가망 · 따라잡히면 잃을 군사 */
  readonly retreatP?: number
  readonly retreatFailLoss?: number
}

/** 전장 화면이 다음 라운드를 고를 때 보는 것 — 시험 돌림(open)에서만 나온다 */
export interface Pending {
  readonly round: number
  /** 우리 무리마다 — 지금 사람 수 · 고를 수 있는 명령 */
  readonly groups: ReadonlyArray<{ readonly g: Grp; readonly men: number; readonly options: readonly Cmd[] }>
  /** 장수의 명령 */
  readonly lead: readonly Cmd[]
  /** 적 무리마다 지금 사람 수 */
  readonly foe: Readonly<Partial<Record<Grp, number>>>
  /** 적이 흔들린다 — 사기가 꺾여 방진이 돌격을 못 받아 낼 지경 (눈에 보인다) */
  readonly foeWaver: boolean
  /** 사로잡기 확률 — 적장이 없으면 0 (화면은 말·색으로) */
  readonly capture: number
  /** 물러날 가망 — 우리 말이 호위하지 않을 때 · 호위할 때 (형 10-27: 물러나기는 시도다) */
  readonly retreatP?: number
  readonly retreatGuardP?: number
  /** 물러날 가망의 까닭들 — [까닭, 더하고 깎는 몫] (바탕은 빼고 · 화면의 설명 창) */
  readonly retreatWhy?: ReadonlyArray<readonly [string, number]>
  /** 사로잡으러 보낼 날랜 무리 · 적장 곁 호위 (사람 수 — 셀 수 있는 것) */
  readonly squad: number
  readonly escort: number
  /** 적진의 낌새 — 적 앞줄의 다음 명령. 본 것(saw) 또는 들은 것(habit). 없으면 null */
  readonly hint: Cmd | null
  readonly hintSrc?: 'saw' | 'habit'
  /** 우리가 공격 쪽인가 */
  readonly weAtk: boolean
  /** 상대를 보고 있나 (척후·첩자·눈앞) */
  readonly seen: boolean
  /** 우리 장수의 비기 — 장수의 명령에 'art' 가 있으면 그것 */
  readonly art?: Art
  /** 각성기를 낼 장수의 기운 — 장수의 명령에 'wake' 가 있으면 그것 (깃발 그림·이름) */
  readonly wake?: import('./elem.ts').Elem
  /** 각성기를 낼 장수가 진각성할 수 있는 장수면 — 'big' 이 싸움이 커서 각성기를 쓰면 진각성 · 'small' 싸움이 작아 각성기만 (tactics · DESIRE §17) */
  readonly trueWake?: 'big' | 'small'
  /** 이 싸움의 우리 장수들 — 총대장이 먼저 · 비기 · 썼나 (장수가 여럿이면 누가 나설지 고른다) */
  readonly heroes?: ReadonlyArray<{ readonly id: string; readonly chief: boolean; readonly mu: number; readonly art?: Art; readonly artUsed: boolean; readonly breakthrough?: true }>
  /** 적장들 — 사로잡을 수 있는 몫 (총대장은 호위가 두껍다) */
  readonly foeHeroes?: ReadonlyArray<{ readonly id: string; readonly chief: boolean; readonly p: number }>
  /** 총대장을 잃어 지휘가 흔들린다 — 이 합엔 북과 물러나기뿐 */
  readonly shaken?: boolean
  /** 호궤에 드는 곡식 — 장수의 명령에 'feast' 가 있으면 그 값 */
  readonly feast?: number
  /** 고르기 전 짐작의 판 — 화면이 깃발마다 tactics.lookRound 로 이번 합을 짐작한다 (문명의 싸움 예상처럼 · 형 10-26) */
  readonly look?: RoundAt
  /** 마지막 때다 — 깃발 대신 진을 친다 · 한 합 더 · 물러난다를 묻는다 (해시계 · 형 10-26) */
  readonly dusk?: DuskAsk
}

/**
 * 깃발을 들면 이번 합이 어떻게 될까 (tactics.lookRound · 형 10-26: "어느정도가 +- 범위이고 어느정도가 확률인지").
 * 값마다 [아래, 위] — 적이 낼 만한 수와 우리 운을 여러 번 굴린 판들의 가운데 (위아래로 tacLookBand 몫씩 뗐다)
 */
export interface Look {
  /** 본 귀띔으로 좁혔나 — saw: 귀띔이 나올 법한 만큼 무게를 줬다 · all: 적이 어떻게 나오든 */
  readonly by: 'saw' | 'all'
  /** 우리가 잃을 사람 */
  readonly us: readonly [number, number]
  /** 적이 잃을 사람 */
  readonly foe: readonly [number, number]
  /** 사기의 바뀜 — 처음 사기(덤 포함)를 100 으로 [나쁠 때, 좋을 때] */
  readonly usMor: readonly [number, number]
  readonly foeMor: readonly [number, number]
  /** 이 합 뒤 판세 — 우리 쪽 0..1, 0.5 가 팽팽 */
  readonly edge: readonly [number, number]
  /** 지금 판세 */
  readonly edge0: number
  /** 사로잡기를 들면 — 잡을 확률 [아래, 위]. 이때 잃을 사람·사기는 놓쳤을 때다 (잡으면 그 자리에서 판이 끝난다) */
  readonly capture?: readonly [number, number]
  /** 이 합 뒤 무너지는 선 밑으로 떨어질 몫 — 우리 · 적 (굴린 판 가운데 무너진 판의 몫) */
  readonly fall?: number
  readonly foeFall?: number
}

/** 싸움이 시작될 때 — 사람 수 · 사기 · 이끄는 장수 (공격, 지킴). 전장 화면이 막대의 처음으로 쓴다 */
export interface BattleStart {
  readonly men: readonly [number, number]
  readonly morale: readonly [number, number]
  readonly heroes: readonly [string | null, string | null]
  /** 부장 — 총대장 말고 이 싸움에 함께 선 장수 (공격 쪽 · 지킴 쪽) */
  readonly aides?: readonly [readonly string[], readonly string[]]
  /** 병종 — 싸움 이야기가 무리 이름(창병·방패병 …)을 짓는다 */
  readonly mix?: readonly [Readonly<Partial<Record<UnitKind, number>>>, Readonly<Partial<Record<UnitKind, number>>>]
  /** 철갑을 입은 병종 (공격, 지킴) — 병졸 그림에만. 없으면 아무도 안 입었다 */
  readonly iron?: readonly [readonly string[], readonly string[]]
  /** 무너지는 선의 사기 (공격, 지킴) — 사기가 이 밑이면 그 쪽이 무너진다 (tactics: 처음 사기 × tacBreakMorale · 덤은 빼고). 옛 보고에는 없다 */
  readonly brk?: readonly [number, number]
  /** 늦게 닿는 원군의 병종 (공격, 지킴) — mix 안에 들어 있지만 닿기(RoundLog.relief) 전엔 싸움터에 없다 · 화면이 그 그림을 숨겼다가 걸어 들어오게 */
  readonly late?: readonly [Readonly<Partial<Record<UnitKind, number>>>, Readonly<Partial<Record<UnitKind, number>>>]
}

/** 싸움이 끝난 까닭 — 이야기의 마지막 줄 (withdraw: 마지막 때에 물러났다) */
export type EndWhy = 'captured' | 'men' | 'morale' | 'retreat' | 'share' | 'draw' | 'withdraw'

/** 개척단 — 고을에서 떠난 백성 몇 가구. 빈땅에 닿으면 마을이 선다 (parties.ts) */
export interface Party {
  readonly id: string
  readonly faction: string
  /** 떠난 고을 */
  readonly home: string
  at: string
  readonly hh: number
  march: { readonly from: string; readonly to: string; readonly edge: string; left: number } | null
  /** 갈 빈땅 — 우리 땅을 거쳐 한 칸씩 저절로 간다 (도읍에 맞닿지 않은 빈땅 · 형 11-01: "토함 산성 빈땅인데 왜 개척단이 안 보내지냐") */
  goal?: string
  /** 이 턴부터 떠날 수 있다 — 꾸린 뒤 도읍에서 채비하는 동안은 서 있다 (P.realm.partyPrepTurns · 형 11-03) */
  readyAt?: number
  /** 편입 값을 떠날 때 미리 치른 주인 없는 철광·포구 — 그곳에 닿으면 더 안 치른다 (형 11-05) */
  readonly paid?: string
  /** 갈 길이 막혀 서 있는 까닭 가운데 마지막으로 알린 것 — 까닭이 바뀌면 또 알리고 다시 떠나면 지운다 (parties.goOn · 비평 12-27). 옛 저장에는 없거나 까닭 없이 true 다 (그러면 한 번 더 알린다) */
  stuck?: Exclude<Extract<ReportLine, { kind: 'partyWait' }>['why'], 'goalLost'>
}

export interface Army {
  readonly id: string
  readonly faction: string
  hero: string | null
  /** 병종별 사람 수 — 합이 병력 N */
  mix: Partial<Record<UnitKind, number>>
  /** @deprecated 옛 화면 값 — 가장 많은 사람이 든 단계 (kit.syncKit 가 다시 셈한다). 판정은 kit 를 쓴다 */
  equip: Equip
  /** 병종마다 무장 — 병종 → 단계 → 사람 수. 병종마다 합 = mix (kit.ts). 없으면 equip 하나로 다 든 것으로 본다 (옛 저장) */
  kit?: Kit
  morale: number
  /** 머무는 고을 (행군 중이면 떠난 고을) */
  at: string
  march: March | null
  /** 남은 군량 (계절치) — 제 땅·동맹 땅에선 다시 찬다. 없으면 넉넉한 것으로 본다 (옛 판) */
  food?: number
  /** 남은 군량의 유상 곡식. 옛 저장에서 없으면 되돌릴 곡식은 없다. */
  foodValue?: number
  /** 이 고을에 닿은 계절 — 같은 계절에 적이 들이치면 원군으로 늦게 붙는다 (season.fight) */
  came?: number
  /** 동맹에게 빌려준 군대 — `to` 나라의 `node` 고을로 가서 `until` 계절까지 머물며 지킨다 (diplomacy troops). 그동안 AI 가 마음대로 안 움직인다 */
  lent?: { readonly to: string; readonly node: string; readonly until: number; readonly arrived?: boolean }
  /** 먼 갈 곳 — 닿을 때까지 계절마다 한 걸음씩 저절로 간다 (goal.ts). 없으면 그냥 선다 */
  goal?: string
  /** 갈 곳을 정할 때 그 고을의 주인 (null = 주인 없는 땅) — 가는 사이 싸우지 않는 나라 땅이 되면 멈춘다 (goal.ts · 비평 12-26 #10) */
  goalAim?: string | null
  /** 집결로 가는 길 — 갈 곳에 닿으면 그 고을의 장수 없는 군대끼리 하나로 합친다 (season.rallyMerge · 형 11-11) */
  rally?: true
  /**
   * 칠 채비 (달 시계 · loop 리뷰 11-01: "치는 달이 늘 계절 첫 달이고 아무 낌새가 없다") — AI 가 플레이어 고을을 한 달 길로 치기 전에
   * 제 자리에서 한 달 모인다. `at` 턴에 `edge` 로 `node` 를 친다 · `est` 는 채비할 때 본 승률(가운데) — 그사이 크게 떨어지면 거둔다 (ai.ts strikes).
   * 지도가 「칠 채비」로 보여 준다. 옛 저장·옛 판에는 없다
   */
  strike?: { readonly node: string; readonly edge: string; readonly at: number; readonly ambush: boolean; readonly est?: number }
}

/** 한 세력이 한 고을에 대해 아는 것 (SYSTEMS §2-1 세 겹 가운데 땅·군세) */
export interface NodeIntel {
  /** 땅 — 한 번 보면 안 낡는다 */
  land: boolean
  /** 군세 — 그때의 참 전투력 · 출처 · u · 본 계절. 없으면 본 적 없음 · mixAt 은 병종 몫(mix)을 본 턴 (파수가 군세만 새로 볼 때 · 없으면 season) */
  force: { f0: number; src: Source; u: number; season: number; mix?: Partial<Record<UnitKind, number>>; mixAt?: number } | null
  /** 경계 — 본 값과 본 계절 */
  alert: { v: number; season: number } | null
  /** 그 고을 주인 나라의 곳간 — 정찰이 본 곡식과 본 계절 (회의의 「먼저 공작」이 읽는다 · 옛 저장에는 없다) */
  grain?: { v: number; season: number }
}

/** 고을의 경계·방심 (SYSTEMS §3) — 기습의 덧셈 값 */
export interface Watch {
  alert: number
  lull: number
  /** 경계를 강화한 계절 (guard 명령) — 한 고을 한 계절 한 번. 옛 저장에는 없다 */
  guarded?: number
  /** 경계를 강화하며 몸소 고른 지킬 길 — guarded 와 같은 계절(달 시계면 석 달) 동안만 (council.guardPick) */
  path?: Approach
  /** 매수 공작이 먹혀 장정이 서지 않는 마지막 계절 (plots.ts). 옛 저장에는 없다 */
  bribedUntil?: number
}

/**
 * 공작 — 몰래 하는 일 (형: "다양한 외교나 공작이 가능 해야하는거 아님?" — 2026-10-18, plots.ts)
 *   rumor 소문 · sow 이간 · bribe 매수 · burn 방화 · spy 첩자 · assassin 암살 · rescue 구출(잡혀간 우리 장수를 빼낸다)
 */
export type PlotOp = 'rumor' | 'sow' | 'bribe' | 'burn' | 'spy' | 'assassin' | 'rescue'

/** 심어 둔 첩자 — `until` 계절까지 그 고을 군세를 계절마다 새로 안다 */
export interface Spy {
  readonly node: string
  readonly until: number
}

/**
 * 남의 나라가 거는 청(請) — 플레이어가 받기·거절로 답한다 (형: "적이 뭔가 거래를 걸어온다거나 동맹요구하거나" — 2026-10-18).
 *   truce · alliance — 화친·동맹을 청한다
 *   trade   — 맞바꿈: `give` 는 그쪽이 주고 `take` 는 우리가 준다
 *   tribute — 그쪽이 조공을 바친다 (`give`). 받으면 화친이 된다
 *   demand  — 그쪽이 조공을 내놓으라 한다 (`take`). 내면 화친, **거절하면 전쟁**
 * `until` 계절 안에 답해야 한다. 답이 없으면 거절로 친다.
 */
/** 청의 갈래 — joint(함께 치자 · node) · aid(곡식을 보태 달라) 는 동맹이 건다 */
export type AskKind = 'truce' | 'trade' | 'tribute' | 'alliance' | 'demand' | 'joint' | 'aid'

export interface Ask {
  readonly id: string
  readonly from: string
  readonly to: string
  readonly kind: AskKind
  readonly give: Goods
  readonly take: Goods
  readonly until: number
  /** joint — 함께 칠 고을 */
  readonly node?: string
  /** 왜 청하나 (stance.ts) — 까닭이 가리키는 나라는 about */
  readonly why?: Why
  readonly about?: string
}

/**
 * 캠페인 장의 목표 하나 (scenario.ts · CAMPAIGN.md §2)
 *   hold 이 고을들을 쥔다 · submit 이 나라들이 따른다(동맹·조공) · fell 이 장수를 쓰러뜨린다(사로잡음·죽음) ·
 *   event 그 장의 사건을 이룬다 · survive 이만큼 버틴다 · trade 지난 한 해 안에 철을 주고받은 나라 수 (paths.ironTrade)
 */
export type Goal =
  | { readonly kind: 'hold'; readonly nodes: readonly string[] }
  | { readonly kind: 'submit'; readonly factions: readonly string[]; readonly how: 'ally' | 'tribute' | 'either'; /** 그 나라 도읍을 쥐어도 따른 것으로 친다 (4장 아홉 간 · 쳐서 아우름) */ readonly take?: boolean }
  | { readonly kind: 'fell'; readonly hero: string }
  | { readonly kind: 'event'; readonly id: string }
  | { readonly kind: 'survive'; readonly seasons: number }
  | { readonly kind: 'trade'; readonly partners: number }

/** 캠페인의 장 — 판을 열 때 얹힌다 (data/campaign.ts). `marks` 는 이룬 사건 id (id 순서) */
export interface Scenario {
  readonly id: string
  readonly win: readonly Goal[]
  /** 기한 — 이 계절 수 안에 이뤄야 한다. 없으면 없음 */
  readonly limit?: number
  marks?: string[]
}

export interface Realm {
  /** 길목의 기억 — 「친 나라>맞은 나라」마다 마지막으로 온 길 (council.ts · 되풀이하면 읽힌다) */
  pathMemo?: Record<string, Approach>
  /** 나라의 전례 장부 — lessons[나라][상대 나라] (memory.ts · MEMORY §3-1). 옛 저장에는 없다 */
  lessons?: Record<string, Record<string, Lesson[]>>
  readonly seed: number
  /** 턴 번호 — 옛 판은 계절을, 달 시계(`clock: 'month'`)면 달을 센다. 철·해·달은 calendar.ts 로만 셈한다 */
  season: number
  /** 판의 시계 — 'month' 면 한 턴 = 한 달 (형 10-31 · calendar.ts). 옛 저장에는 없다 = 한 턴 한 계절 */
  readonly clock?: 'month'
  /** 길마다 지도 위 길이(km) — 달 시계에서 행군 달 수를 셈한다 (calendar · season.marchTurns). 판을 열 때 정해진다. 옛 저장·지도 자리 없는 판에는 없다 */
  readonly roadKm?: Readonly<Record<string, number>>
  /** 달 시계 — 이번 계절 앞 달들에 싸움이 난 고을 (계절 끝 달의 살림 셈이 같이 본다 · season.advance). 계절 끝에 지운다 */
  foughtSeason?: string[]
  /** 달 시계 — 나라마다 마지막으로 제사를 지낸 계절 번호 (calendar.seasonIdx · 제사는 계절에 한 번 · 큰 제사 사슬이 센다) */
  riteSeason?: Record<string, number>
  readonly nodes: Record<string, RNode>
  readonly edges: Record<string, REdge>
  readonly factions: Record<string, Faction>
  heroes: Record<string, Hero>
  armies: Record<string, Army>
  /** intel[세력][고을] */
  intel: Record<string, Record<string, NodeIntel>>
  watch: Record<string, Watch>
  /** 플레이어가 먼저 치거나 땅을 뺏은 나라 — 초반 유예가 없다 (ai.ts spared). id 순서. 옛 저장에는 없다 */
  provoked?: string[]
  /** 플레이어의 나라 id (FLOW §3 — 판을 열 때 고른다) */
  readonly player: string
  /** 나라마다 국읍 창고 */
  stock: Record<string, Stock>
  /** 나라 사이 관계 — 열쇠는 diplomacy.pairKey(a, b). 없으면 중립 */
  relations: Record<string, Relation>
  /** 판의 끝 — 플레이어가 이겼나 졌나 (FLOW §7 #1) */
  /** `path` — 어느 길로 끝났나 (정복 · 맹주 · 철과 뱃길 · 큰 제사). 옛 판은 없다 = 정복. `by` — 그 길을 이룬 나라 (남이면 우리가 진다) */
  outcome: { kind: 'win' | 'lose'; season: number; path?: 'conquest' | 'suzerain' | 'ironsea' | 'rite'; by?: string } | null
  /** 이긴 뒤에도 계속 둔다 — 남은 나라까지 (형: "이어서 진행해서 전부 점령하고 싶은 마음도"). 화면의 일이라 판정은 안 바뀐다 */
  endless?: boolean
  /** 계속 둬서 도읍을 모두 쥔 계절 */
  unified?: number
  /** 놀고 있는 계절 셈 (idle.ts · 추천 딱지). 옛 저장에는 없다 */
  idle?: { seasons: number; army: Record<string, number> }
  /** 지난 판에서 따라온 장수 (계승 가신 — legacy.ts · VISION §5-4). 판을 열 때 한 번 정해진다. 옛 저장에는 없다 */
  retainers?: string[]
  /**
   * 단련 공 — 이 판에서 우리 장수마다 쌓인 공 (drill.ts · HERO-GROWTH ★ §A). 판이 끝나면 판 밖 단련 공으로 새긴다.
   * 쓰러지거나 사로잡혀도 지우지 않는다 — 다음 판엔 돌아온다. 옛 저장에는 없다 (없으면 0)
   */
  merit?: Record<string, number>
  /**
   * 의리가 움직일 일 — 이 판에서 우리 장수가 겪은 것 (drill.addVow · docs/realm/UIRI.md). 판이 끝나면 판 밖 의리로 새긴다.
   * hold 잡혔다가 끝내 버티고 돌아옴 · rescue 구출로 빠져나옴 · heart 정이 100 · turned 회유에 넘어감. 옛 저장에는 없다
   */
  vows?: Record<string, Vow[]>
  /** 난세 단계 1~10 (tier.ts) — 판을 열 때 정해진다. 없으면 1 */
  tier?: number
  /** 그해 가을걷이 배수 — 사건이 건다 (events.ts · economy.harvestModOf). year = Math.floor(season / 4). 옛 저장에는 없다 */
  harvestMod?: Record<string, { year: number; mul: number }>
  /** 이번 계절 우리 나라에 온 사건 카드 (events.ts) · 한 계절 앞서 뽑아 둔 다음 카드 (점괘가 엿본다). 옛 저장에는 없다 */
  card?: Card | null
  cardNext?: Card | null
  /** 이번 달 조정에 올라온 건의 (court.ts) · 마지막으로 열린 계절 번호. 옛 저장에는 없다 */
  court?: Court
  courtAt?: number
  /** 본 카드의 열쇠(갈래+주인공) → 본 턴 — 한동안 덜 온다 (events.cardKey · 위원회 11-04 F13) */
  /** 본 카드의 갈래 → 본 턴: 한동안 안 온다 (events.seenAt). 옛 저장은 「갈래:주인공」 열쇠도 있다 · 사람·나라마다 한 번뿐인 카드도 그 꼴로 적는다 (boardcards.onceKey) */
  cardSeen?: Record<string, number>
  /** 기다리는 뒷일 · 이 판에서 이미 온 뒷일의 갈래 · 무작위 카드가 쉬는 끝 계절 번호 (echoes.ts). 옛 저장에는 없다 */
  echoes?: Echo[]
  echoSeen?: EchoId[]
  echoRest?: number
  /** 이 턴 앞까지 산적·바다 도적이 안 온다 (두목의 다짐 · events.ts). 옛 저장에는 없다 */
  quietUntil?: number
  /** 우리의 지난 가을걷이 곡식: 사건 카드의 곡식 값을 재는 자 (economy.stepEconomy 가 적는다). 옛 저장에는 없다 */
  lastHarvest?: number
  /** 한 해 동안 쇠부리터 산출이 는다 (사건 — 대장장이의 새 틀) · until 계절 앞까지 */
  ironYear?: Record<string, { until: number; mul: number }>
  /** 혼인의 열매 — due 계절에 자식 장수가 나선다 (heroes.stepHeroes). 옛 저장에는 없다 */
  /** 혼인의 열매 — due 계절에 아이가 나선다 · wed 혼인한 계절 · late 신혼에 떨어져 지내 늦어진 계절 (옛 저장엔 wed·late 가 없다) */
  births?: Array<{ a: string; b: string; faction: string; due: number; wed?: number; late?: number }>
  /** 장수 둘 사이의 친밀 (0~tieMax) — 열쇠는 「작은 id|큰 id」. 같은 곳에 머문 계절 · 함께 이긴 싸움으로 오른다 (heroes.addTie · 형 10-31). 옛 저장엔 없다 */
  ties?: Record<string, number>
  /**
   * 자라는 아이 — 태어나서 grown 계절까지는 장수가 아니다 (판의 장수 목록에 없다 · 일을 못 맡는다). 때가 되면 장수로 나선다
   * (형 10-24: "태어난 아이는 장수로 바로 쓰지 않고 성장 중으로 · 4계절쯤 지나면 장수로")
   */
  growing?: Array<{ hero: Hero; grown: number }>
  /** 원정 — 지도 바깥 먼 땅으로 간 장수. 결과는 보낼 때 정해진다 (expedition.ts · SYSTEMS §15-4). 옛 저장에는 없다 */
  expeditions?: Expedition[]
  /** 길 위·고을에 선 개척단 (parties.ts) — 옛 저장에는 없다 */
  parties?: Record<string, Party>
  /** 봄 제사를 지낸 해 (Math.floor(season / 4)) — 나라마다. 그해 가을 수확이 는다 (economy.riteAllowed). 옛 저장에는 없다 */
  blessed?: Record<string, number>
  /** 답을 기다리는 청 (diplomacy.openAsks). 옛 저장에는 없다 */
  asks?: Ask[]
  /** 맹약 시계 — 나라마다 맹주의 셈을 채운 계절이 내리 몇인가 · 지난 계절 손잡은 나라 수 (suzerain.ts). 옛 저장에는 없다 */
  suzerain?: Record<string, { streak: number; have: number }>
  /** 교역 장부 — 나라마다 오간 철 (계절 s · 상대 w · 철 n). 네 계절 창 (paths.ts 철과 뱃길). 옛 저장에는 없다 */
  ironBook?: Record<string, Array<{ s: number; w: string; n: number }>>
  /** 제사 사슬 — 나라마다 봄·가을 제사를 내리 지낸 수 (paths.ts 큰 제사). 옛 저장에는 없다 */
  riteChain?: Record<string, number>
  /** 소문을 이미 낸 길 — "iron:<나라>" · "rite:<나라>" (같은 소문을 되풀이하지 않게) */
  pathNear?: Record<string, true>
  /**
   * 합종 — 앞서가는 플레이어를 겁낸 나라들의 연합 (coalition.ts · 위원회 11-08 ⑤). 쉬움(촌장)엔 없다.
   * 옛 저장에는 없다 = 연합 없음. coalRest 는 지난 연합이 끝난 뒤 새 연합이 설 수 있는 턴
   */
  coalition?: Coalition | null
  coalRest?: number
  /** 나라마다 심어 둔 첩자 (plots.ts spy). 옛 저장에는 없다 */
  spies?: Record<string, Spy[]>
  /** 나라마다 자객의 활 단계 0..3 (plots.assassinBow). 옛 저장에는 없다 — 0 */
  assassinBow?: Record<string, number>
  /**
   * 붙잡혔지만 누가 보냈는지 입을 다문 자객 장수 — 장수 id → 보낸 나라 · 잡은 나라 (plots.ts).
   * 계절마다 실토할 수 있다(P.realm.plotConfess). 풀려나거나 죽으면 지운다. 옛 저장에는 없다
   */
  hiddenAgents?: Record<string, { readonly from: string; readonly to: string }>
  /** 지금 떠도는 인재 (heroes.ts) · 이미 나온 명단 id */
  wanderers?: Wanderer[]
  /** 제천 대회를 연 해(festival.ts) — 같은 해에 또 열리지 않는다. 옛 저장에는 없다 */
  festYear?: number
  poolUsed?: string[]
  /** 나라마다 능력치를 본 남의 장수 — 싸워 봤거나 정찰·첩자로 봤다 (heroes.heroSeen) */
  met?: Record<string, string[]>
  /**
   * 재상 — 쉬는 장수는 계절 끝에 재상이 일을 맡긴다 (heroes.idleHeroOrders · 형 10-26: "왕이 신하한테 하나하나 할 일 매 턴 알려주는 게 이상하잖아").
   * autoIdle 이 false 면 재상이 손을 놓는다 (없으면 켜짐). manual[나라] — 그 나라 군주가 직접 부리는 장수 id (재상이 안 건드린다). 옛 저장에는 없다
   */
  autoIdle?: boolean
  manual?: Record<string, string[]>
  /**
   * 사람의 눈금 (형: "가구수랑 징병량이 … 실제로 이 시대에 이 수준이었나?" — 위서 동이전: 변진 큰 나라 4~5천 가).
   * 이 판의 가호·군사가 옛 판의 몇 배인가 — 옛 저장(없음 = 1)은 migrate.ts 가 키운다
   */
  scale?: number
  /** 어느 판인가 — 변한 6국 축소판(없으면 이것) · 영남 판 (data/regions/index.ts) */
  region?: RegionId
  /** 짓는 중 — 이 계절 끝에 그 고을 꼬리표가 된다 (economy.applyBuild · stepBuilds) */
  builds?: Array<{ readonly faction: string; readonly node: string; readonly what: BuildWhat; readonly done: number }>
  /** 짓는 중인 고을 일터 (works.ts) — 목책 줄과 따로 */
  works?: Array<{ readonly faction: string; readonly node: string; readonly what: import('./works.ts').WorkWhat; readonly done: number; readonly lv?: number; readonly lot?: number; readonly at?: number }>
  /** 닦는 중인 터 (works.ts · 터 닦기) */
  clears?: Array<{ readonly faction: string; readonly node: string; readonly done: number }>
  /** 짓는 중인 큰 공사 (wonders.ts · 위원회 11-08 ⑦) — 나라마다 하나. 옛 저장에는 없다 */
  wonderWorks?: import('./wonders.ts').WonderWork[]
  /** 나라마다 마지막 큰 잔치를 연 턴 (wonders.ts). 옛 저장에는 없다 */
  feastAt?: Record<string, number>
  /** 머무는 떠돌이 상단 — 나라마다 (merchant.ts) */
  markets?: Record<string, import('./merchant.ts').Market>
  /** 장터 저울을 이번 달 쓴 곡식 몫 — 나라마다 (merchant.scaleRoom) */
  scaleUsed?: Record<string, { readonly season: number; readonly grain: number }>
  /** 상단이 남긴 쪽지 — 다음에 올 때 모아 둘 것과 갚음 (merchant.makeWish · 나라마다 하나) */
  marketWish?: Record<string, import('./merchant.ts').Wish>
  /** 이 판에서 진각성한 장수 — 한 판에 한 번 (heroes.trueWakeOf · DESIRE §17) */
  trueWoke?: string[]
  /** 장수 열전에서 마지막 스테이지를 깬 장수 — 진각성 자격 (heroes.trueWakeOf). 본편 화면이 열전 기록(raid/link.ts raidSealed)에서 옮겨 적는다 */
  raidSeals?: string[]
  /**
   * 장수 열전에 나간 달 — 장수 id → 나간 턴(t)·그 턴에 나간 횟수(n) (raid-month.ts · 형 11-19 「한 달에 한 번」).
   * 화면만 읽고 쓴다 (출전 단추 잠금 · 추천). 판의 셈은 읽지 않는다. 옛 저장에는 없다
   */
  raidRuns?: Record<string, { readonly t: number; readonly n: number }>
  /** 첫 본편 군사 행동·사신·겨루기의 결과를 본 뒤 열전이 열린다. */
  raidIntroReady?: true
  /** 진위를 잡았을 때 열린 을음의 설화. 판에서 한 번 기록한다. */
  jinwiTale?: 'open' | 'won'
  /** 열전 표적을 깨서 평정한 고을 — 고을 id · 깬 턴 · 스테이지 · 장수 (raid-bounty.ts · 형 11-22) · 지도에 깃발 · 옛 저장에는 없다 */
  raidWins?: { readonly node: string; readonly t: number; readonly stage: 'forest' | 'ford' | 'palisade' | 'snow' | 'fortress'; readonly hero: string; readonly defender?: string }[]
  /** 소도의 신령 (spirit.ts) — 잡은 수 · 마지막으로 잡은 턴 · 마지막 신령 · 깃든 신령과 경쟁 · 대신 간 장수. 옛 저장에는 없다 */
  spirits?: { readonly n: number; readonly t: number; readonly last?: 'forest' | 'ford' | 'palisade'; readonly active?: import('./spirit.ts').SpiritPresence; readonly trip?: { readonly hero: string; readonly stage: 'forest' | 'ford' | 'palisade'; readonly from: number; readonly army?: string; readonly node?: string } }
  /** 3장 말갈 습격. 없으면 예고 전, null이면 이 판에서 끝난 사건. */
  malgalRaid?: import('./malgal-raid.ts').MalgalRaid | null
  /** 다음 상단이 올 턴 — 나라마다 */
  marketNext?: Record<string, number>
  /**
   * 발견 (2026-10-19) — 나라마다 아는 나라 id (id 순서). 없으면(옛 판 · 변한·영남 판) 모두 안다.
   * 삼한 남부 판은 제 나라와 이웃만 알고 시작한다 (discovery.ts)
   */
  known?: Record<string, string[]>
  /** 캠페인의 장 (scenario.ts) — 있으면 이 장의 목표로 이긴다. 자유 판 · 옛 저장에는 없다 */
  scenario?: Scenario
  /** 1장 첫 싸움의 「겨루기 → 사로잡기」 안내를 마쳤다 (season.lessonOn · 첫 30분 깔때기 · docs/realm/FIRST-HOUR.md 11-11) */
  lessonDone?: true
  /** 나라마다 처음 걸린 풍습·나라 고리 — 처음 터지는 순간만 크게 (customs-rules.ts · 「custom」 보고의 first). 옛 저장에는 없다 */
  customSeen?: Record<string, CustomId[]>
  /** 다시 일어남(압독·실직) — 도읍을 빼앗긴 계절, 또는 들고일어나 다 쓴 것('done'). 옛 저장에는 없다 */
  rise?: Record<string, number | 'done'>
  /** 쇠뇌 틀 — 나라마다 (골벌 「쇠뇌」). 없으면 처음 틀 수 (P.realm.sonoeFrames). 옛 저장에는 없다 */
  frames?: Record<string, number>
  /**
   * 새 나라 소개 줄 (FOCUS G · 형: "한 계절에 모르는 도시 2개 이상이면 과부하") — 플레이어가 알게 됐지만 화면에 아직 이름·땅을 안 보인 나라.
   * 한 계절에 P.realm.meetPerSeason 나라씩 소개한다 (discovery.stepMeet). 판의 셈(known)은 그대로 — 화면만 늦춘다.
   * at 은 마지막으로 소개한 계절 번호(seasonIdx) · n 은 그 계절에 소개한 수. 옛 저장에는 없다 (없으면 줄이 빈 것)
   */
  meet?: { wait: Array<{ readonly nation: string; readonly how: DiscoverHow }>; at: number; n: number }
}

/** 플레이어(또는 AI)가 한 계절에 내리는 명령 */
export type Order =
  | { readonly kind: 'march'; readonly army: string; readonly edge: string; readonly ambush: boolean; readonly approach?: Approach; readonly ration?: Ration; readonly follow?: boolean; readonly adviser?: string; /** 싸우지 않는 사이의 군대가 선 빈 땅이라도 들어가 친다 (March.force) */ readonly force?: true }
  /** 먼 갈 곳을 둔다(node) · 지운다(null) — 그 계절의 첫 걸음은 함께 낸 march 가 간다 (goal.ts) */
  | { readonly kind: 'goal'; readonly army: string; readonly node: string | null; readonly rally?: boolean }
  /** 서 있는 고을을 친다 — 동맹을 깨는 등으로 그 땅이 싸울 땅이 됐을 때, 길을 나서지 않고 그 자리에서 (형 10-24) */
  | { readonly kind: 'assault'; readonly army: string }
  | { readonly kind: 'rationStock'; readonly army: string; readonly fill: boolean; /** 이 달수까지만 채운다 — 비우면 다 찰 때까지 (season.splitFed) */ readonly to?: number }
  /** 칠 채비 — 이번 달엔 떠나지 않고 모여, 다음 달 이 길로 친다 (Army.strike · AI 만 낸다 · 달 시계) */
  | { readonly kind: 'poise'; readonly army: string; readonly edge: string; readonly ambush: boolean; readonly est?: number }
  /** 전장에서 직접 내린 명령 — 그 판(key)의 라운드마다 (advance 가 tactics 로 받는다 · 판 기록에 남아 다시 돌려도 같다) */
  | { readonly kind: 'command'; readonly fieldOrders?: string; readonly fieldCapture?: boolean; readonly key: string; readonly cmds: readonly (Cmd | RoundOrder)[]; /** 마지막 때마다 고른 것 (Tactic.dusk) — 옛 기록에는 없다 */ readonly dusk?: readonly Dusk[] }
  | { readonly kind: 'scout'; readonly faction: string; readonly node: string; readonly hero: string | null }
  /** 나누기 (SYSTEMS §4-5) — `id` 는 새 군대의 이름 (season.newArmyId). `hero` 면 장수가 별동대를 이끈다 */
  | {
      readonly kind: 'split'
      readonly army: string
      readonly id: string
      readonly take: Readonly<Partial<Record<UnitKind, number>>>
      readonly hero: boolean
    }
  /** 모으기 — `army` 를 `into` 에 붓는다 */
  | { readonly kind: 'merge'; readonly army: string; readonly into: string }
  /** 징병 (FLOW §2) — 그 고을의 가호에서 n 명. 그 고을에 쉬는 제 군대가 있으면 거기 들고(여럿이면 머무는 가장 큰 군대 · season.draftInto), 없으면 새 군대 */
  /** iron — 철을 들여 한 단계 위 장비로 뽑는다 (economy.draftIronCost) */
  | { readonly kind: 'draft'; readonly faction: string; readonly node: string; readonly unit: UnitKind; readonly n: number; readonly iron?: boolean }
  /** 해산 — 제 고을에 쉬는 군대를 집으로 (사람은 그 고을 가호로 돌아간다) */
  | { readonly kind: 'disband'; readonly army: string }
  /** 회군 — 길 위의 군대를 떠난 고을로 돌린다. 온 만큼 걸려 돌아간다(적어도 한 계절) */
  | { readonly kind: 'turnBack'; readonly army: string }
  /** 개척 — 제 고을 `from` 의 가호 n 을 길로 맞닿은 빈땅 `to` 로 옮긴다. 곡식이 든다 (economy.settleLimit · settleCost) */
  | { readonly kind: 'settle'; readonly faction: string; readonly from: string; readonly to: string; readonly n: number }
  /** 개척단 꾸리기 — 고을 `node` 의 백성을 떼어 낸다. edge 를 주면 바로 그 길로 떠난다 · goal 을 주면 우리 땅을 거쳐 그 빈땅까지 저절로 간다 (parties.ts) */
  | { readonly kind: 'party'; readonly faction: string; readonly node: string; readonly edge?: string; readonly goal?: string }
  /** 개척단을 길 하나로 보낸다 */
  | { readonly kind: 'partyGo'; readonly party: string; readonly edge: string }
  /** 상단의 주문을 맞바꾼다 — 모아 둔 물건을 내고 갚음을 받는다 (merchant.applyWish) */
  | { readonly kind: 'wish'; readonly faction: string }
  /** 장터 저울 — 상단이 없어도 장터에서 바꾼다 (merchant.applyScale · buy 면 곡식으로 산다) */
  | { readonly kind: 'scale'; readonly faction: string; readonly good: Good; readonly n: number; readonly buy: boolean }
  /** 곳간 열기 · 유민 부르기 — 곡식을 내고 n 집이 걸어 들어온다 (economy.applyCall) */
  | { readonly kind: 'call'; readonly faction: string; readonly node: string; readonly n: number }
  /** 고을을 차지한 뒤 고른 것 하나 — 결과 판에서 고르고 다음 달 맨 앞에 치른다 (aftertake.ts) · army 는 쫓는 적군 */
  | { readonly kind: 'after'; readonly faction: string; readonly node: string; readonly what: AfterWhat; readonly army?: string }
  /** 백성 배치(사민) — 고을마다 더하고 빼는 집 (합 0) */
  | { readonly kind: 'place'; readonly faction: string; readonly delta: Readonly<Record<string, number>> }
  /** 개척단이 선 우리 고을에 눌러앉는다 — 이주 */
  | { readonly kind: 'partyJoin'; readonly party: string }
  /** 이주 — 제 고을 `from` 의 집 n 을 제 땅으로 이어진 제 고을 `to` 로 억지로 옮긴다. 곡식이 들고 두 고을은 한동안 집이 안 는다 (economy.migrateLimit) */
  | { readonly kind: 'migrate'; readonly faction: string; readonly from: string; readonly to: string; readonly n: number }
  /** 집 자동 분배 켜기·끄기 (Faction.migrateOff) */
  | { readonly kind: 'migrateAuto'; readonly faction: string; readonly on: boolean }
  /** 곡식으로 서두르기 — 그 고을에서 짓는 일터가 이번 달 끝에 선다 (works.rushCost · economy.applyRush) */
  | { readonly kind: 'rush'; readonly faction: string; readonly node: string }
  /** 고을 세율 바꾸기 — 0 가볍게 · 1 보통 · 2 무겁게 (economy.applyTax) */
  | { readonly kind: 'tax'; readonly faction: string; readonly node: string; readonly level: 0 | 1 | 2 }
  /** 소도 제사 — 봄·가을에, 소도와 길로 맞닿은 고을을 쥔 나라만. 곡식이 든다 (economy.riteAllowed · riteCost) */
  | { readonly kind: 'rite'; readonly faction: string }
  /** 장의 겨루기 — 밤 판에서 손으로 쏜 결과 (2장 송양의 활쏘기 · scenario.resolveContests) */
  | { readonly kind: 'contest'; readonly faction: string; readonly id: 'archery'; readonly won: boolean }
  /** 청에 답한다 — 받기(yes) · 거절. 답하지 않은 청은 거절로 친다 */
  | { readonly kind: 'answer'; readonly ask: string; readonly yes: boolean }
  /** 경계 강화 — 곡식을 내고 그 고을 경계를 올린다 (economy.canGuard · guardCost). 한 고을 한 계절 한 번 */
  /** `ap` — 지킬 길을 몸소 고른다 (형 11-01 FOCUS E: 맡긴 길이 엉뚱해 「길이 빗겨나감」). 없으면 지키는 장수에게 맡긴다 (council.guardPick) */
  | { readonly kind: 'guard'; readonly faction: string; readonly node: string; readonly ap?: Approach }
  /** 공작 (plots.ts) — 한 계절에 plotsPerSeason 까지, 같은 대상에 같은 공작은 하나. sow 는 `other`, bribe·spy 는 `node` */
  | {
      readonly kind: 'plot'; readonly faction: string; readonly op: PlotOp; readonly target: string; readonly node?: string; readonly other?: string
      /** 암살(assassin) — 노릴 장수 · 보낼 자객(우리 장수, 혼자 머무는 이). 자객이 없으면 고용 자객 (곡식 더) */
      /** 구출(rescue) — hero 는 잡혀간 우리 장수, node 는 잡은 나라의 도읍 */
      readonly hero?: string; readonly agent?: string
      /** 밤 판(night.html)에서 손으로 쏜 암살·구출의 결과 — 있으면 굴림 대신 이것 (SNIPE §0-3). 값은 똑같이 든다 */
      readonly hand?: Hand
    }
  /** 장수를 고을에 맡긴다 (HEROES §3) — 장수가 그 고을에 있어야 한다. node null 이면 맡은 자리를 떠난다 (그 고을에 혼자 머문다) */
  /** by 'chancellor' — 재상이 쉬는 장수에게 맡긴 일 (계절 보고에 「재상이 …」로 남는다) */
  | { readonly kind: 'assign'; readonly hero: string; readonly node: string | null; readonly by?: 'chancellor' }
  /** 혼자 머무는 장수가 같은 고을의 장수 없는 군대를 이끈다 */
  | { readonly kind: 'lead'; readonly hero: string; readonly army: string; readonly by?: 'chancellor' }
  /** 짝에게 가서 함께 지낸다 — 신방에 들었는데 떨어져 있을 때 (형 10-23: "버튼 하나 눌러서 같이 지내게") */
  | { readonly kind: 'cohabit'; readonly hero: string }
  /** 포로 회유를 시작한다 — 다 될 때까지 계절마다 곡식이 든다. by = 설득을 맡은 우리 장수 (매력·매혹이 빠르기를 정한다) */
  /** talk — 이 계절 담판에서 건 말할 거리 (마디마다 하나 · 셋까지 · docs/realm/WOO.md). 없으면 맡긴다 */
  | { readonly kind: 'persuade'; readonly hero: string; readonly by: string | null; readonly talk?: readonly WooApproach[] }
  /** 떠돌이 인재를 들인다 — 그 인재가 머문 고을의 주인만, 곡식 price */
  | { readonly kind: 'hire'; readonly faction: string; readonly hero: string }
  /** 사건 카드의 답 — 고르지 않으면 0 (장수 다툼은 2 침묵) (events.resolveCard) */
  /** held — 바다도적 막기(pirate.html)에서 손으로 막은 물결 수 0~3 · 있으면 굴림 대신 이것 (SNIPE §0-9) */
  | { readonly kind: 'card'; readonly faction: string; readonly pick: 0 | 1 | 2; readonly held?: number; readonly perfect?: boolean }
  /** 장수를 지도 바깥 먼 땅으로 원정 보낸다 — len 0 짧게 · 1 보통 · 2 길게 (expedition.ts) */
  | { readonly kind: 'expedition'; readonly faction: string; readonly hero: string; readonly dest: ExpDest; readonly len: 0 | 1 | 2 }
  /** 우리 장수 둘(남녀)을 혼인시킨다 — 잔치 곡식이 들고, 몇 계절 뒤 자식 장수가 나선다 (SYSTEMS §5-10 · 팰 교배) */
  | { readonly kind: 'wed'; readonly faction: string; readonly a: string; readonly b: string }
  /**
   * 전략 회의에서 들은 안 — 판을 바꾸지 않고 장수의 기억에만 적는다 (memory.noteMemory · MEMORY §3-2 1).
   * foe 칠 나라 · at 칠 고을 · said 말한 장수마다 안의 종류(how)와 받아들였나(took)
   */
  | { readonly kind: 'council'; readonly faction: string; readonly foe: string; readonly at: string; readonly said: ReadonlyArray<{ readonly hero: string; readonly how: string; readonly took: boolean }> }
  /** 사신 (FLOW §4) — 한 나라가 한 계절에 하나. give 는 보내는 쪽이, take 는 받는 쪽이 내놓는다 */
  | {
      readonly kind: 'envoy'
      readonly from: string
      readonly to: string
      readonly ask: EnvoyAsk
      readonly give: Goods
      readonly take: Goods
      /** joint — 함께 칠 고을 · troops — 빌린 군대가 지킬 우리 고을 */
      readonly target?: string
      /**
       * 사신과 함께 가는 장수 (형: "장사꾼 장수는 특별히 뭘 할 수 없잖아. 사신 보낼 때 같이 보내는 것도 아니고") —
       * 그 장수의 매력·매혹·장사꾼이 이 사신에 걸린다. 그 계절엔 군대를 못 이끌고 고을도 못 맡는다 (다음 계절에 돌아온다)
       */
      readonly hero?: string
      /** AI 가 보낸 사신의 까닭 (stance.ts) — 보고에 말로 */
      readonly why?: Why
      readonly about?: string
    }
  /** 무장 올리기 (철의 쓰임) — unit 이 있으면 그 병종 가운데 가장 낮은 무장을 한 단계, 없으면 병종마다 그렇게 (economy.armCost · kit.upgradeKind) */
  | { readonly kind: 'arm'; readonly army: string; readonly unit?: UnitKind; /** 군대 전부를 이 단계까지 한 번에 (economy.raiseCost · 군대 판의 큰 단추 12-25) */ readonly to?: Equip }
  /** 짓기 (나무의 쓰임) — 제 고을에 목책 또는 (목책이 있으면) 해자. 나무·곡식이 들고 다음 계절부터 선다 (economy.buildCost) */
  | { readonly kind: 'build'; readonly faction: string; readonly node: string; readonly what: BuildWhat }
  /** 함정 놓기 — 목책을 두른 제 고을에 · 그 달에 바로 놓인다 (traps.ts) */
  | { readonly kind: 'trap'; readonly faction: string; readonly node: string; readonly what: TrapWhat }
  /** 터 닦기 — 잠긴 터 하나를 연다 (works.ts) */
  | { readonly kind: 'clearLot'; readonly faction: string; readonly node: string }
  /** 큰 공사에 한 단을 붓는다 (wonders.ts) · 큰 잔치를 연다 */
  | { readonly kind: 'wonder'; readonly faction: string; readonly what: import('./wonders.ts').WonderId }
  | { readonly kind: 'feast'; readonly faction: string; /** 미리 해 보는 판에서만 (season.planned): 곡식만 붓고 굴리지 않는다 */ readonly dry?: true }
  /** 궁궐에 한 번 붓는다 (palace.ts) · 조정 자리에 장수를 앉힌다(hero null 이면 비운다) · 대장군의 대신 뽑기를 켜고 끈다 */
  | { readonly kind: 'palace'; readonly faction: string }
  | { readonly kind: 'seat'; readonly faction: string; readonly seat: import('./palace.ts').Seat; readonly hero: string | null }
  | { readonly kind: 'autoDraft'; readonly faction: string; readonly on: boolean }
  /** 조정 건의의 답 (court.ts) — 0·1 그 사람의 말대로 · null 다음에. 자리를 청할 때는 0 앉힌다 · 1 기다리라 */
  | { readonly kind: 'court'; readonly faction: string; readonly pick: 0 | 1 | null }
  /** 고을 일터 짓기 (works.ts) */
  | { readonly kind: 'work'; readonly faction: string; readonly node: string; readonly what: import('./works.ts').WorkWhat; /** 손댈 터 (빈 터 차례면 새 터) · 없으면 같은 일터의 첫 터 */ readonly lot?: number; /** 새로 세울 마을 그림의 자리 (works.plotsOf) */ readonly at?: number }
  /** 상단에서 사기 · 팔기 (merchant.ts) */
  | { readonly kind: 'buy'; readonly faction: string; readonly offer: string }
  | { readonly kind: 'sell'; readonly faction: string; readonly good: Good; readonly n: number }
  /** 자객의 활을 한 단계 올린다 — 곡식·철이 크게 든다 (plots.bowUpCost) */
  | { readonly kind: 'bowUp'; readonly faction: string }

/** 지을 수 있는 것 — 그 고을 꼬리표가 된다 */
/** earthwall — 흙성 (다벌의 나라 고리 「달벌 흙성」만 · data/customs.ts) */
export type TrapWhat = import('../field/types.ts').TrapKind
export type BuildWhat = 'palisade' | 'moat' | 'earthwall'

/**
 * 첩보 (형: "속셈은 … 간접정보로 전달받아야함. 첩보로 뭔가 철광이 새로 생겼다거나 그런거") — 첩자가 그 나라에서 듣고 본 것.
 *   hungry 곡식이 바닥나 간다 · hoard 무엇을 쌓는다(good) · settled 새 마을을 일궜다(node) · drafting 군사를 모은다 ·
 *   seekAlly ○○와 손잡으려 한다(other) · seekTruce ○○와 화친을 바란다(other) · armed 무장을 올렸다 · building 무엇을 짓는다(node)
 */
export type RumorFact = 'hungry' | 'hoard' | 'settled' | 'drafting' | 'seekAlly' | 'seekTruce' | 'armed' | 'building'

/** 직접 쏜 저격의 결과 — 판 열쇠(battleKey)마다. R1 에는 저격이 없어 비어 있다 (SNIPE · SYSTEMS §6) */
export type SnipeZone = 'head' | 'body' | 'leg' | 'drum' | 'miss'

/** 보고의 한 줄 — 글은 ui 가 짓는다. 여기는 무슨 일이 있었는지만 */
export type ReportLine =
  | { readonly kind: 'scout'; readonly faction: string; readonly node: string; readonly detected: boolean }
  /** 막힌 길 — lost 가 있으면 억지로 떠나 그만큼 잃었다 (2026-10-19 부터). 없으면 옛 보고: 떠나지 못했다 */
  | { readonly kind: 'blocked'; readonly army: string; readonly edge: string; readonly why: 'winterPass' | 'summerFord'; readonly lost?: number }
  /** 군량이 떨어졌다 — 사기가 꺾이고 lost 명이 빠졌다 */
  | { readonly kind: 'hungry'; readonly army: string; readonly lost: number; readonly morale?: number; readonly node?: string }
  /**
   * 진 군대가 흩어졌다 (달 시계 · FOCUS C) — 싸움 뒤 lost 명이 달아났다. wiped 면 군대가 다 흩어졌다:
   * cut 이면 물러날 곳이 끊겨 섬멸됐다(아니면 남은 사람이 너무 적었다). by = 이긴 나라. 섬멸된 군대를 이끈 장수가 있었으면 hero 와 그 운명
   * (captive 면 by 에게 사로잡힘 · wounded 면 다쳐서 빠져나옴)
   */
  | {
      readonly kind: 'scatter'; readonly faction: string; readonly army: string; readonly node: string; readonly lost: number
      readonly wiped: boolean; readonly cut: boolean; readonly by: string; readonly hero?: string; readonly fate?: 'captive' | 'wounded'
    }
  /** 연달아 진 나라가 군사를 거두고 숨을 고른다 — until 턴까지 새 출정이 없다 (달 시계 · rout.ts) */
  | { readonly kind: 'beaten'; readonly faction: string; readonly until: number }
  | { readonly kind: 'arrive'; readonly army: string; readonly node: string; readonly edge?: string }
  | { readonly kind: 'split'; readonly army: string; readonly id: string }
  | { readonly kind: 'merge'; readonly army: string; readonly into: string }
  | { readonly kind: 'take'; readonly faction: string; readonly node: string }
  /** 고을을 차지한 뒤 고른 것 (aftertake.ts) — 곡식·철·집은 + 얻음 · − 잃음 · foe 와 men 은 쫓은 나라와 더 쓰러뜨린 적 */
  | { readonly kind: 'after'; readonly faction: string; readonly node: string; readonly what: AfterWhat; readonly grain: number; readonly iron: number; readonly homes: number; readonly foe: string | null; readonly men: number; /** 이웃 나라들의 호감이 오른 만큼 (12-27 앞의 보고에는 없다) */ readonly favor?: number }
  /** 전리품 — 고을을 차지하며 거둔 곳간 몫(take) · 물러난 적의 군량(baggage). 싸움 줄 바로 뒤에 온다 (economy.takeSpoils · baggageSpoils · 형 12-24) */
  | { readonly kind: 'spoils'; readonly faction: string; readonly from: string | null; readonly node: string; readonly how: 'take' | 'baggage'; readonly grain: number; readonly iron: number; readonly underdog?: true }
  | {
      readonly kind: 'battle'
      readonly node: string
      /** 앞선 공격 군대 (판의 열쇠) · 함께 친 군대들 (§4-5 협공) */
      readonly attacker: string
      readonly allies: readonly string[]
      readonly pincer: boolean
      readonly defender: string
      readonly ambush: 'none' | 'success' | 'caught'
      readonly p: number
      readonly outcome: Outcome
      readonly captured: string | null
      readonly killed: string | null
      /** 이 싸움에서 사로잡히거나 쓰러진 장수 모두 (장수가 여럿이면 하나가 아닐 수 있다) */
      readonly captives?: readonly string[]
      readonly fallen?: readonly string[]
      /** 판정에 선 장정 수 — 기습이 먹히면 0 (모이지 못했다) */
      readonly militia: number
      /** 친 나라 — 군대가 흩어져도 남는다 (약속 셈 · diplomacy.checkPledges). 옛 보고에는 없다 */
      readonly atkFaction?: string
      /**
       * 들판 싸움 — 같은 길을 마주 보고 가던 두 군대가 길 위에서 맞붙었다. 성·장정·기습이 없다.
       * 그때 `edge` 는 그 길, `node` 는 공격 쪽이 가던 고을. 고을 싸움이면 false (옛 보고에는 없다)
       */
      readonly field?: boolean
      readonly edge?: string
      readonly arrivalEdges?: Readonly<Record<string, string>>
      /** 라운드마다 (tactics.ts) — 옛 보고에는 없다 */
      readonly rounds?: readonly RoundLog[]
      /** 앞선 군대의 진군 방식 · 절벽에서 떨어졌나 */
      readonly approach?: Approach
      /** 지키는 쪽이 지킨 길목과 그 까닭 · 앞선 군대에게 그 길을 권한 장수 (council.ts — 옛 보고에는 없다) */
      readonly guarded?: Approach
      readonly gwhy?: GuardWhy
      /** 지킨 길을 그 나라 군주가 몸소 골랐다 (경계 강화 · 지킬 길) */
      readonly gord?: true
      readonly adviser?: string
      readonly fell?: boolean
      /** 판의 열쇠 (season.battleKey · 들판이면 fieldKey) */
      readonly key?: string
      /** 시험 돌림(open)에서 멈춘 자리 */
      readonly pending?: Pending
      /** 플레이어가 직접 명령을 낸 판인가 */
      readonly led?: boolean
      readonly fieldMission?: import('./field-command.ts').FieldMission
      readonly start?: BattleStart
      /** 앞선 군대가 걸어온 길의 종류 — 싸움 이름(○○나루 싸움 …)에 쓴다. 들판이면 edge 의 종류 */
      readonly via?: EdgeKind
      /** 싸움이 끝난 까닭 */
      readonly endWhy?: EndWhy
      /** 항복 권유로 무기를 버린 적을 이긴 쪽이 거뒀다 — 군대에 든 수 · 고을에 든 집 (형 10-29) */
      /** 싸움 앞뒤 사람 수 (공격 쪽 · 지킨 쪽 · 지킨 쪽은 장정까지) — 결과 화면의 격파 수 (형 12-24 · 옛 보고에는 없다) */
      readonly men?: { readonly a0: number; readonly d0: number; readonly a1: number; readonly d1: number }
      readonly yielded?: { readonly side: 'a' | 'd'; readonly n: number; readonly join: number; readonly hh: number }
      /** 해시계 — 낮 싸움인가 밤 싸움인가 · 때의 수 (옛 보고에는 없다) */
      readonly clock?: Clock
      /** 마지막 때마다 두 쪽이 고른 것 */
      readonly dusk?: readonly DuskLog[]
    }
  /** 가을 수확 — `blessed` 는 그 가운데 봄 제사로 더 든 몫 */
  | { readonly kind: 'harvest'; readonly faction: string; readonly grain: number; readonly blessed?: number }
  /** 소도 제사 — 봄은 그해 수확, 가을은 군대 사기 */
  | { readonly kind: 'rite'; readonly faction: string; readonly season: 'spring' | 'autumn' }
  /** 장의 겨루기 결과 — with 는 겨룬 나라 */
  | { readonly kind: 'contest'; readonly faction: string; readonly with: string; readonly won: boolean }
  /** 장터 — 화친·동맹인 두 나라가 이번 계절 곡식을 얻었다 (둘 다 grain 씩) */
  | { readonly kind: 'market'; readonly a: string; readonly b: string; readonly grain: number }
  | { readonly kind: 'draft'; readonly faction: string; readonly node: string; readonly unit: UnitKind; readonly n: number; readonly army: string }
  /** 주인 없는 철광·포구에 쌓인 것을 군대가 거뒀다 (형 11-05: 밟은 군사의 나라가 철을 얻는다) */
  /** 속국이 계절마다 바친 공물 (diplomacy.stepTribute · 형 12-25) · left = 남은 계절 */
  /** 섬기는 사이가 끝났다 — 기한이 다함 · 깨짐 · 다른 나라를 섬김 */
  | { readonly kind: 'vassalEnd'; readonly vassal: string; readonly lord: string; readonly why: 'expire' | 'broke' | 'other' }
  | { readonly kind: 'tribute'; readonly from: string; readonly to: string; readonly grain: number; readonly iron: number; readonly left: number }
  | { readonly kind: 'haul'; readonly faction: string; readonly node: string; readonly goods: Readonly<Partial<Record<Good, number>>> }
  | { readonly kind: 'disband'; readonly army: string; readonly node: string; readonly n: number }
  | { readonly kind: 'settle'; readonly faction: string; readonly from: string; readonly to: string; readonly n: number }
  /** 집이 옮겨 갔다 — auto 면 붐비는 고을에서 저절로, 아니면 억지 이주 */
  | { readonly kind: 'migrate'; readonly faction: string; readonly from: string; readonly to: string; readonly n: number; readonly auto?: boolean; readonly walk?: boolean }
  | { readonly kind: 'place'; readonly faction: string; readonly n: number; readonly to: readonly string[] }
  | { readonly kind: 'call'; readonly faction: string; readonly node: string; readonly n: number; readonly grain: number }
  | { readonly kind: 'scale'; readonly faction: string; readonly good: Good; readonly n: number; readonly grain: number; readonly buy: boolean }
  | { readonly kind: 'wish'; readonly faction: string; readonly reward: 'hero' | 'news' | 'famed'; readonly who: string; /** 후반 큰 주문의 덤 — 곡식으로 돌려받은 양 */ readonly back?: number }
  | { readonly kind: 'cohabit'; readonly faction: string; readonly hero: string; readonly with: string; readonly to: string }
  | { readonly kind: 'supply'; readonly faction: string; readonly node: string; readonly grain: number; readonly lost: number; readonly morale: number; readonly isolated?: true }
  | { readonly kind: 'hunger'; readonly faction: string; /** 굶어 흩어진 군사 수 */ readonly fled?: number }
  | { readonly kind: 'envoy'; readonly from: string; readonly to: string; readonly ask: EnvoyAsk; readonly accepted: boolean; readonly why?: Why; readonly about?: string; readonly hero?: string; readonly node?: string }
  /** 화친·동맹을 맺어 상대 땅으로 가던 군대가 발길을 돌렸다 — `node` 는 가려던 고을 */
  /** 동맹·화친 땅에 약속 없이 머무는 우리 군대를 그 나라가 언짢아한다 (호감 −) */
  | { readonly kind: 'stationed'; readonly faction: string; readonly owner: string; readonly node: string }
  | { readonly kind: 'recall'; readonly faction: string; readonly army: string; readonly node: string; /** 왜 돌아섰나 — 없으면 화친·동맹을 맺어서, owner 면 가는 사이 그 나라 땅이 돼서, why 'order' 면 회군 명령 · 'held' 면 싸우지 않는 owner 나라의 군대가 빈 땅에 먼저 와 있어서 */ readonly owner?: string; readonly why?: 'order' | 'halt' | 'held' }
  /** 함께 치자는 약속을 지켰나 저버렸나 — `from` 이 약속한 나라, `to` 가 약속받은 나라 */
  | { readonly kind: 'pledge'; readonly from: string; readonly to: string; readonly node: string; readonly kept: boolean }
  /** 군대를 빌려줬다 (`army` 가 `to` 의 `node` 를 지키러 간다) · 돌아갔다 (back) */
  | { readonly kind: 'lent'; readonly from: string; readonly to: string; readonly node: string; readonly army: string; readonly back: boolean; readonly arrived?: boolean; readonly until?: number; readonly eta?: number }
  /** 무장을 올렸다 */
  | { readonly kind: 'arm'; readonly faction: string; readonly army: string; readonly equip: Equip; readonly iron: number; readonly unit?: UnitKind; readonly n?: number; /** 군대 전부를 한 번에 올렸다 — 장비 배수 [앞, 뒤] (철갑 장면의 힘 숫자) */ readonly all?: readonly [number, number] }
  /**
   * 두 나라 사이가 바뀌었다. `by` — 먼저 그렇게 만든 나라 (전쟁을 건 쪽 · 깬 쪽), `why` — 까닭
   * (형: "누가 나랑 전쟁나면 상대가 걸어왔다는걸 알려줘야지... 그냥무작정 전쟁이다라 그러면 어떡하냐"). 옛 기록엔 없다
   */
  | { readonly kind: 'relation'; readonly a: string; readonly b: string; readonly state: Relation['state']; readonly by?: string; readonly why?: RelationWhy }
  /** 도읍이 무너져 조정이 seat 으로 피했다 · until 계절까지 되찾아야 · 또는 피한 곳을 옮겼다(moved) */
  | { readonly kind: 'exile'; readonly faction: string; readonly capital: string; readonly seat: string; readonly until: number; readonly moved?: boolean }
  /** 잃었던 도읍을 되찾았다 */
  | { readonly kind: 'retake'; readonly faction: string; readonly capital: string }
  | { readonly kind: 'end'; readonly outcome: 'win' | 'lose'; readonly faction: string; readonly path?: 'conquest' | 'suzerain' | 'ironsea' | 'rite'; readonly by?: string }
  /** 큰 제사의 사슬 — 우리 것이면 제사철마다, 남의 것이면 가까워졌을 때 소문 (paths.ts) */
  | { readonly kind: 'pathRite'; readonly faction: string; readonly chain: number; readonly need: number; readonly hh: number; readonly hhNeed: number }
  /** 철과 뱃길 — 가까워졌을 때 (우리 것이면 알림, 남의 것이면 소문) */
  | { readonly kind: 'pathIron'; readonly faction: string; readonly iron: number; readonly need: number }
  /** 장터에서 철이 팔렸다 — `from` 이 `to` 에게 철 `iron` 을 곡식 `grain` 에 */
  | { readonly kind: 'ironMarket'; readonly from: string; readonly to: string; readonly iron: number; readonly grain: number }
  /** 맹약 — `faction` 과 손잡은 나라 `have` / 필요한 `need` · 내리 `streak` 계절 (suzerain.ts — 우리 것이면 맹약의 해, 남의 것이면 소문) */
  | { readonly kind: 'suzerain'; readonly faction: string; readonly have: number; readonly need: number; readonly streak: number }
  /**
   * 합종 (coalition.ts) — form 연합이 섰다(at 턴에 함께 친다) · strike 함께 칼을 뽑았다 · leave 한 나라가 빠졌다(who · why) ·
   * broken 출정을 막아 냈다(연합이 흩어진다) · spent 우리 고을 took 곳을 앗고 흩어졌다 · scatter 남은 나라가 모자라 흩어졌다 · fade 두려움이 걷혔다
   */
  | {
      readonly kind: 'coalition'; readonly ev: 'form' | 'strike' | 'leave' | 'broken' | 'spent' | 'scatter' | 'fade'
      readonly against: string; readonly members: readonly string[]; readonly head?: string; readonly at?: number
      readonly who?: string; readonly why?: CoalLeave; readonly took?: number
    }
  /** 전쟁 중인 나라에 사신으로 간 장수가 붙잡혔다 */
  | { readonly kind: 'envoyHeld'; readonly from: string; readonly to: string; readonly hero: string }
  /** 우리 고을에 맞닿은 길 위의 남의 군대 — 행군은 보인다 (FLOW §7 #2) */
  /** `suspect` — 우리 고을로 오는 기습을 낌새챘다 (경계·굴림). 못 챘으면 그냥 행군으로 보인다 */
  | { readonly kind: 'sighted'; readonly faction: string; readonly army: string; readonly from: string; readonly to: string; readonly suspect?: boolean }
  /** 새 청이 왔다 — 다음 계절에 답한다 */
  | { readonly kind: 'ask'; readonly ask: Ask }
  /** 청에 답했다 (답이 없어 거절로 친 것도) */
  | { readonly kind: 'answered'; readonly ask: string; readonly yes: boolean; readonly from: string; readonly askKind: AskKind }
  /** 대신 보낸 장수가 소도의 신령을 잡고 돌아왔다 (spirit.ts) */
  | { readonly kind: 'spirit'; readonly faction: string; readonly hero: string; readonly stage: 'forest' | 'ford' | 'palisade'; readonly grain: number; readonly iron: number; readonly effects?: readonly import('./raid-news.ts').RaidNewsChange[] }
  | { readonly kind: 'spirit-rival'; readonly faction: string; readonly node: string; readonly stage: 'forest' | 'ford' | 'palisade'; readonly grain: number; readonly iron: number; readonly effects?: readonly import('./raid-news.ts').RaidNewsChange[] }
  | { readonly kind: 'malgal-warning'; readonly raid: import('./malgal-raid.ts').MalgalRaid }
  | { readonly kind: 'malgal-result'; readonly faction: string; readonly node: string; readonly outcome: 'held' | 'looted' | 'cancelled'; readonly grain: number; readonly iron: number; readonly households: number }
  /** 경계 강화 */
  | { readonly kind: 'guard'; readonly faction: string; readonly node: string }
  /**
   * 지닌 유물이 장수·고을을 살렸다 — 오리모양 토기: 싸움에서 잡히거나 쓰러질 장수가 다친 몸으로 빠져나왔다 (node 없음) ·
   * 진묘수: 그 장수가 맡은 고을(node)에 쳐들어온 나라(foe)의 군대가 싸움 없이 돌아갔다
   */
  | { readonly kind: 'relicSave'; readonly faction: string; readonly hero: string; readonly relic: string; readonly node?: string; readonly foe?: string }
  /** 사로잡혔던 장수가 풀려나 돌아왔다 — 화친(peace) · 잡아 둔 나라의 도읍이 떨어져서(take) · 찾아온 어버이에게 돌려보내서(kin · 사건 카드) */
  | { readonly kind: 'freed'; readonly hero: string; readonly faction: string; readonly from: string; readonly why: 'peace' | 'take' | 'kin' }
  /** 장수가 정예 호위를 거느리고 맡을 고을로 떠났다 (멀리 맡기기) */
  | { readonly kind: 'heroGo'; readonly faction: string; readonly hero: string; readonly from: string; readonly to: string }
  /** 재상이 쉬는 장수에게 일을 맡겼다 — 고을지기(node · far 면 정예를 거느리고 갔다) 또는 군대(army) */
  | { readonly kind: 'chancellor'; readonly faction: string; readonly hero: string; readonly node?: string; readonly far?: boolean; readonly army?: string; /** 맡은 그때의 군사 수 */ readonly men?: number }
  /** 개척단이 떠났다 · 흩어졌다 */
  | { readonly kind: 'party'; readonly faction: string; readonly party: string; readonly node: string; readonly n: number }
  | { readonly kind: 'partyLost'; readonly faction: string; readonly party: string; readonly node: string; readonly n: number }
  /** 가는 빈땅을 `by` 가 먼저 일궜다 — 개척단이 떠나온 곳(back)으로 돌아와 멈춰 선다 (가구는 그대로) */
  | { readonly kind: 'partyBack'; readonly faction: string; readonly party: string; readonly node: string; readonly by: string; readonly back: string; readonly n: number }
  /** 떠날 수 있는데 갈 길이 막혀 `from` 에 서 있다 — 막힌 그때와 까닭이 바뀐 그때 한 번씩 (겨울 고개 · 장마 나루 · foe 갈 곳에 남의 군대가 머문다 · cut 길이 끊겼다) */
  | { readonly kind: 'partyWait'; readonly faction: string; readonly party: string; readonly from: string; readonly to: string; readonly why: 'winterPass' | 'summerFord' | 'foe' | 'cut' | 'goalLost'; readonly n: number }
  /** 짓기 — 시작했다(done false) · 섰다(done true) */
  | { readonly kind: 'build'; readonly faction: string; readonly node: string; readonly what: BuildWhat; readonly done: boolean }
  | { readonly kind: 'trap'; readonly faction: string; readonly node: string; readonly what: TrapWhat }
  /** 싸움에서 밟혀 사라진 함정 수 */
  | { readonly kind: 'trapUsed'; readonly faction: string; readonly node: string; readonly pit: number; readonly caltrop: number }
  | { readonly kind: 'work'; readonly faction: string; readonly node: string; readonly what: import('./works.ts').WorkWhat; readonly done: boolean; readonly lv?: number }
  | { readonly kind: 'clearLot'; readonly faction: string; readonly node: string; readonly done: boolean }
  /** 큰 공사 (wonders.ts) — pour 한 단을 부었다 · stage 한 단이 다 섰다 · done 다 지었다 · beaten 남이 먼저 지어 몫을 돌려받았다 · lost 고을을 잃어 무너졌다 */
  | { readonly kind: 'wonder'; readonly faction: string; readonly what: import('./wonders.ts').WonderId; readonly node: string; readonly ev: 'pour' | 'stage' | 'done' | 'beaten' | 'lost'; readonly stage: number; readonly grain?: number; readonly by?: string }
  /** 궁궐 (palace.ts) — pour 한 번 부었다 · stage 한 번이 다 섰다 · done 한 단이 다 올랐다(tier) · fall 도읍을 잃어 한 단 내려왔다 */
  | { readonly kind: 'palace'; readonly faction: string; readonly ev: 'pour' | 'stage' | 'done' | 'fall'; readonly tier: number; readonly stage: number; readonly grain?: number }
  /** 조정 (palace.ts) — 장수가 자리에 앉았다 · 비웠다(hero 없음) */
  | { readonly kind: 'seat'; readonly faction: string; readonly seat: import('./palace.ts').Seat; readonly hero?: string; readonly left?: string }
  /** 조정 건의대로 했다 (court.ts) — omen 은 하늘의 뜻으로 미리 본 다음 계절의 일(없으면 null) · eased 재해가 약해졌다 */
  | {
      readonly kind: 'court'; readonly faction: string; readonly hero: string; readonly seat: import('./palace.ts').Seat; readonly act: CourtAct; readonly n: number
      readonly grain?: number; readonly iron?: number; readonly nodes?: readonly string[]; readonly heroes?: readonly string[]; readonly men?: number; readonly hh?: number; readonly levy?: number; readonly morale?: number
      readonly rite?: true; readonly wall?: number; readonly bond?: number; readonly omen?: CardKind | null; readonly eased?: true
    }
  /** 자리를 청한 장수에게 답했다 — over 는 밀려난 이 */
  | { readonly kind: 'courtSeat'; readonly faction: string; readonly hero: string; readonly seat: import('./palace.ts').Seat; readonly yes: boolean; readonly over?: string }
  /** 큰 잔치 (wonders.ts) — 부은 곡식 · 나온 갈래 · 온 장수나 나라 · 그 갈래의 확률 (판 기록에 실제 숫자) */
  | { readonly kind: 'feast'; readonly faction: string; readonly grain: number; readonly got: import('./wonders.ts').FeastGot; readonly who?: string; readonly p: number }
  | { readonly kind: 'merchant'; readonly faction: string; readonly node: string; readonly come: boolean }
  | { readonly kind: 'buy'; readonly faction: string; readonly what: import('./merchant.ts').OfferWhat; readonly n: number; readonly price: number; readonly good?: Good; readonly unit?: import('./battle.ts').UnitKind }
  | { readonly kind: 'sell'; readonly faction: string; readonly good: Good; readonly n: number; readonly grain: number }
  /** 겨울에 소금이 모자라 곡식이 썩었다 */
  | { readonly kind: 'spoil'; readonly faction: string; readonly grain: number }
  /** 첩보 — `viewer` 의 첩자가 `about` 나라에서 들은 것 (보는 나라에게만) */
  /** 새 나라를 알게 됐다 — `faction` 이 `nation` 을 `how` 길로 (discovery.ts) */
  | { readonly kind: 'discover'; readonly faction: string; readonly nation: string; readonly how: DiscoverHow }
  | { readonly kind: 'rumor'; readonly viewer: string; readonly about: string; readonly fact: RumorFact; readonly good?: Good; readonly node?: string; readonly other?: string }
  /** 공작의 결과. 당한 쪽이 플레이어면 화면은 들켰을 때만 누가 했는지 보인다 */
  | {
      readonly kind: 'plot'
      readonly faction: string
      readonly op: PlotOp
      readonly target: string
      readonly node?: string
      readonly other?: string
      readonly ok: boolean
      /** 들켰다 — 당한 나라가 일이 있었음을 안다 (경계가 오른다) */
      readonly caught: boolean
      /**
       * 누가 보냈는지까지 드러났다 (caught 일 때만 참일 수 있다) — 그때만 사이·호감이 나빠진다.
       * 옛 줄에는 없다 — 그때는 들킴이 곧 드러남이었다 (caught 와 같다고 본다)
       */
      readonly exposed?: boolean
      /** 암살 — 노린 장수 · 보낸 자객(없으면 고용 자객) · 먹혔으면 다쳤나 죽었나. 구출 — hero 는 빼내려던 우리 장수 */
      readonly hero?: string
      readonly agent?: string
      readonly result?: 'wound' | 'kill'
      /** 들킨 자객 장수의 끝 — 도망쳤다 · 사로잡혔다 (고용 자객이면 없다 — 값만 잃는다) */
      readonly agentFate?: 'escaped' | 'captured'
    }
  /** 붙잡혀 입을 다물던 자객 장수가 실토했다 — 이제 누가 보냈는지 안다 (plots.ts) */
  | { readonly kind: 'confess'; readonly hero: string; readonly from: string; readonly to: string }
  /** 자객의 활을 한 단계 올렸다 (plots.bowUp) — 0 단궁 · 1 맥궁 · 2 각궁 · 3 신궁 */
  | { readonly kind: 'bowUp'; readonly faction: string; readonly tier: number }
  /** 누가 했는지 모르는 일 — 당한 나라의 눈 (사기가 꺾였다 · 곡식이 탔다 · 장정이 안 나왔다) */
  | { readonly kind: 'mystery'; readonly faction: string; readonly what: 'morale' | 'grain' | 'militia' | 'wound' | 'death'; readonly node?: string; readonly hero?: string }
  /** 장수가 들어왔다 — 회유가 끝났거나 떠돌이를 들였다 */
  /** by · talk — 회유로 넘어왔으면 달랜 이 · 담판의 「손을 내민다」로 넘어왔나 */
  | { readonly kind: 'recruit'; readonly hero: string; readonly faction: string; readonly how: 'persuade' | 'wanderer'; readonly by?: string | null; readonly talk?: boolean }
  /** 회유가 한 걸음 — waver 마음의 벽이 무너졌다(이제부터 넘어올 수도) · refuse 또 고개를 저었다 */
  /** drop 맡긴 계절에 벽이 d 만큼 깎였다(by 가 달래서) · talk 담판 (반응 · 벽의 바뀜 d · 무너졌나) */
  | {
      readonly kind: 'persuade'; readonly hero: string; readonly faction: string; readonly step: 'waver' | 'refuse' | 'drop' | 'talk'
      readonly by?: string | null; readonly d?: number; readonly reacts?: readonly WooReact[]; readonly broke?: boolean
    }
  /** 장수가 자랐다 — 능력치 하나가 한 단계 (HEROES §6) */
  | { readonly kind: 'grow'; readonly hero: string; readonly stat: GrowStat; /** 오른 몫 (없으면 1) */ readonly n?: number }
  /** 정이 문턱을 넘었다 — 믿는 장수가 됐다 */
  | { readonly kind: 'bond'; readonly hero: string; readonly tier: 'trust' | 'sworn' }
  /** 정이 다 차서 특성 하나에 눈떴다 */
  | { readonly kind: 'awaken'; readonly hero: string; readonly trait: string }
  /** 각성 불꽃이 하나 켜졌다 — n 은 지금 켜진 불꽃 수(처음부터 켜진 덤 칸은 안 센다) · 문턱은 heroes.ascendNeed. 시련 장수는 문턱에 닿아도 이 줄만 낸다 (형 10-31 · 11-15) */
  | { readonly kind: 'kindle'; readonly hero: string; readonly n: number }
  /** 깨어났다 · again 이면 이 판에서 다시 깨어난 것 (화면은 짧은 연출 ascendAgainMs) */
  | { readonly kind: 'ascend'; readonly hero: string; readonly again?: true }
  /** 옛 줄 — 지금은 내보내는 곳이 없다. 각성은 져도 안 풀리고 불꽃은 각성기의 연료로만 준다 (heroes.dimFlame · 11-04 뒤). 옛 판 기록에 남은 줄을 읽으려고 둔다 */
  | { readonly kind: 'fade'; readonly hero: string }
  /**
   * 풍습·나라 고리·땅 한 수가 걸렸다 (data/customs.ts · customs-rules.ts) — 누가 · 무엇이 · 어디서 · 누구와 · 얼마나.
   * first — 이 나라에 처음 걸렸다 (화면이 크게: 도장 · 사서 한 줄 · 북)
   */
  | { readonly kind: 'custom'; readonly faction: string; readonly id: CustomId; readonly node?: string; readonly other?: string; readonly with?: string; readonly n?: number; readonly m?: number; readonly first?: boolean }
  /** 사건 카드의 결과 — 무엇이 얼마나 오갔나 · good 은 운에 맡긴 쪽이 잘됐나 */
  | {
      readonly kind: 'card'; readonly faction: string; readonly card: CardKind; readonly pick: 0 | 1 | 2; readonly grand?: true; readonly why?: QuarrelWhy; readonly pair?: SwornPair
      readonly grain?: number; readonly iron?: number; readonly hh?: number; readonly good?: boolean; readonly hero?: string; readonly node?: string
      readonly harvest?: number; readonly morale?: number; readonly foeMorale?: number; readonly favor?: number; readonly bond?: number
      readonly watch?: number; readonly joined?: string
      /** 떠난 장수의 이름 (명단에서 빠져 나중에 찾을 수 없다 · 뒷일 feudPack) */
      readonly name?: string
      /** 바다도적 막기에서 막은 물결 수 (손으로 쏜 판) */
      readonly held?: number
      /** 물결 셋을 흠 없이 막아 두목을 사로잡았다 (쇠 곱절) */
      readonly perfect?: boolean
      /** 내 판이 부르는 카드 (형 12-26): 풀어 준 남의 장수 · 군사와 곳간을 다 본 나라와 고을 수 · 공물을 덜어 준 속국과 쉬는 턴 · 큰 공사가 빨라진(+) 늦어진(−) 턴 */
      readonly freed?: string
      readonly spied?: { readonly faction: string; readonly n: number; readonly grain: number }
      readonly waived?: { readonly faction: string; readonly turns: number }
      readonly haste?: number
      /** 카드에 떠 있던 답의 이름을 그대로 적으려고: 그 일이 난 나라 · 돌아온 뒷일의 갈래 · 그 나라와 싸우는 중 · 붉은 돛 배의 손님 */
      readonly from?: string
      readonly was?: CardKind
      readonly war?: true
      readonly guest?: string
      /** 장수 다툼 「고을 맡기」: 고른 장수가 정말 맡았나 (그달에 길을 떠났으면 false) */
      readonly post?: boolean
      /** 짝지어 주려 했으나 혼례를 치르지 못했다 (곡식이 모자랐다) */
      readonly short?: true
    }
  /** 뒷일이 깨졌다: 보를 쌓은 고을을 빼앗겼다 (echoes.ts) */
  | { readonly kind: 'echoLost'; readonly faction: string; readonly node: string; /** 보가 아니라 큰물 때 쌓은 둑 */ readonly dike?: true }
  /** 점괘 — 다음 계절 카드를 엿봤다 (card null 이면 조용한 계절). right 는 맞았나 — 화면에는 안 보인다 */
  | { readonly kind: 'omen'; readonly faction: string; readonly card: CardKind | null; readonly right: boolean; readonly shaman: boolean; /** 제천 대회 (궁궐이 여는 큰 하늘 제사) */ readonly grand?: true }
  /** 원정을 떠났다 · 돌아왔다 (got 을 풀었다) */
  | { readonly kind: 'expGo'; readonly faction: string; readonly hero: string; readonly dest: ExpDest; readonly back: number }
  | { readonly kind: 'expBack'; readonly faction: string; readonly hero: string; readonly dest: ExpDest; readonly got: ExpGot }
  /** 원정 명령이 계절을 넘길 때 막혔다 (곡식이 다른 데 먼저 쓰였거나 원정 수가 찼다) — 말없이 빠지지 않게 */
  | { readonly kind: 'expStay'; readonly faction: string; readonly hero: string; readonly dest: ExpDest; readonly why: string }
  /** 혼인했다 — due 계절에 아이가 나선다 */
  | { readonly kind: 'wed'; readonly faction: string; readonly a: string; readonly b: string; readonly due: number }
  /** 혼인의 열매 — 자식 장수가 나섰다. surprise = 부모 누구에게도 없던 특성이 터졌다 */
  | { readonly kind: 'birth'; readonly faction: string; readonly hero: string; readonly a: string; readonly b: string; readonly surprise?: string }
  /** 자라던 아이가 다 자라 장수로 나섰다 */
  | { readonly kind: 'grown'; readonly faction: string; readonly hero: string }
  /** 떠돌이 인재가 그 고을에 나타났다 — 고을 주인이 until 계절까지 들일 수 있다 */
  | { readonly kind: 'wanderer'; readonly hero: string; readonly node: string; readonly until: number; readonly price: number }
  /** 맡긴 장수가 고을을 잃어 물러났다 · 사로잡혔다 */
  | {
      readonly kind: 'heroMoved'; readonly hero: string; readonly faction: string; readonly to: string | null; readonly captor: string | null
      /** 어떻게 — fell 지키다 쓰러졌다 · caught 물러나다 붙잡혔다 · slipped 이웃이 없었지만 빠져나왔다 (없으면 옛 꼴: 물러났다/사로잡혔다) */
      readonly fate?: 'fell' | 'caught' | 'slipped'
    }

export interface Report {
  readonly season: number
  readonly lines: readonly ReportLine[]
}

/** 합종에서 빠진 까닭 — fall 무너짐 · truce 우리와 화친·동맹 · beaten 우리에게 잇달아 짐 · sow 이간으로 동맹이 깨짐 */
export type CoalLeave = 'fall' | 'truce' | 'beaten' | 'sow'

/**
 * 합종 하나 (coalition.ts) — `against` 를 함께 친다. strikeAt 턴부터 endAt 턴 앞까지가 출정 (그 사이 노릴 값이 크다).
 * bound 는 연합이 맺어 준 동맹(pairKey) — 연합이 흩어지면 화친으로 내려간다. defeats 는 나라마다 우리에게 진 싸움 · took 은 앗은 우리 고을 수
 */
export interface Coalition {
  readonly against: string
  members: string[]
  readonly head: string
  readonly formed: number
  readonly strikeAt: number
  readonly endAt: number
  bound: string[]
  /** 설 때 이미 우리와 화친이던 나라 — 칠 때 화친을 깨고 온다 (그 화친으로는 빠지지 않는다 · 새로 맺은 화친이면 빠진다) */
  peace?: string[]
  defeats: Record<string, number>
  took: number
  marched?: boolean
}
