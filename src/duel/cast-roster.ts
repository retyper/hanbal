import type { Kit } from '../raid/haebi.ts'
import { DUEL_WEAPONS } from './weapon-profile.ts'
import { duelRepresentatives } from './representative-roster.ts'

/**
 * 동작 전부(서기 · 걷기 · 평타 둘 · 막기 · 맞기 · 비기 · 쓰러짐)를 새로 그린 장수.
 * 그림과 칸 시간은 realm/omake/new-cast/motions.json 한 곳에만 있고 감상실과 겨루기가 같이 읽는다.
 * 이름과 무예는 본편 장수 자료와 같아야 한다 (tests/duel-cast.test.ts).
 */
const roster = [
  { sprite: 'hwalmi', id: 'goguryeo-2', mu: 6, name: '혜미', kit: 'bow', weapon: '활', portrait: 'w-65-goguryeo-hwalmi' },
  { sprite: 'irang', id: 'jomun-ruler', mu: 6, name: '이랑', kit: 'dagger', weapon: '단검', portrait: 'w-59-jomun-irang' },
  { sprite: 'hojin', id: 'sr-hojin', mu: 6, name: '호진', kit: 'axe', weapon: '도끼', portrait: 'g-82-saro-hojin' },
  { sprite: 'onjo', id: 'mh-onjo', mu: 6, name: '온조', kit: 'sword', weapon: '검', portrait: 'g-71-baekje-onjo' },
  { sprite: 'gureum', id: 'goryong-ruler', mu: 4, name: '구름', kit: 'spear', weapon: '창', portrait: 'w-49-goryong-gureum' },
  { sprite: 'halla', id: 'tamna-ruler', mu: 4, name: '한라', kit: 'magic', weapon: '도술', portrait: 'w-58-tamna-halla' },
  { sprite: 'bira', id: 'michuhol-ruler', mu: 4, name: '비라', kit: 'whip', weapon: '채찍', portrait: 'w-28-michuhol-bira' },
  { sprite: 'oi', id: 'jm-oi', mu: 7, name: '오이', kit: 'spear', weapon: '창', portrait: 'g-16-goguryeo-gaema-commander' },
  { sprite: 'goeun', id: 'wander-18', mu: 3, name: '고은', kit: 'magic', weapon: '부채', portrait: 'w-01-silla-princess' },
  { sprite: 'danbi', id: 'sr-danbi', mu: 7, name: '단비', kit: 'bow', weapon: '활', portrait: 'w-90-saro-danbi' },
  { sprite: 'areum', id: 'wander-16', mu: 5, name: '아름', kit: 'axe', weapon: '도끼', portrait: 'w-20-gaya-smith-daughter' },
  { sprite: 'mari', id: 'jm-mari', mu: 6, name: '마리', kit: 'spear', weapon: '창', portrait: 'g-92-goguryeo-mari' },
  { sprite: 'byeol', id: 'byeokjin-ruler', mu: 4, name: '별', kit: 'sword', weapon: '검', portrait: 'w-62-byeokjin-byeol' },
  { sprite: 'daeso', id: 'jm-daeso', mu: 7, name: '대소', kit: 'sword', weapon: '검', portrait: 'g-67-buyeo-daeso' },
  { sprite: 'noeul', id: 'saro-2', mu: 6, name: '노을', kit: 'bow', weapon: '활', portrait: 'w-66-saro-noeul' },
  { sprite: 'aryeong', id: 'sr-aryeong', mu: 3, name: '알영', kit: 'spear', weapon: '창', portrait: 'l-L7-aryeong' },
  { sprite: 'soebi', id: 'guya-3', mu: 6, name: '쇠비', kit: 'axe', weapon: '망치', portrait: 'w-30-guya-soebi' },
  { sprite: 'hyeokgeose', id: 'sr-hyeokgeose', mu: 6, name: '혁거세', kit: 'sword', weapon: '검', portrait: 'g-74-saro-hyeokgeose' },
  { sprite: 'suro', id: 'gj-suro', mu: 7, name: '수로', kit: 'sword', weapon: '검', portrait: 'g-96-garak-suro' },
  { sprite: 'heo', id: 'gj-heo', mu: 3, name: '허황옥', kit: 'spear', weapon: '창', portrait: 'l-L3-heo-hwangok' },
  { sprite: 'hyeopbo', id: 'jm-hyeopbo', mu: 5, name: '협보', kit: 'sword', weapon: '검', portrait: 'g-06-strategist' },
  { sprite: 'beomi', id: 'sr-jinji-1', mu: 6, name: '범이', kit: 'spear', weapon: '창', portrait: 'w-93-saro-beomi' },
  { sprite: 'eureum', id: 'mh-eureum', mu: 6, name: '을음', kit: 'sword', weapon: '검', portrait: 'g-73-baekje-eureum' },
  { sprite: 'soenun', id: 'gwanna-2', mu: 7, name: '쇠눈', kit: 'spear', weapon: '창', portrait: 'w-42-gwanna-soenun' },
  { sprite: 'mulbeom', id: 'bukokjeo-1', mu: 5, name: '물범', kit: 'spear', weapon: '작살', portrait: 'w-70-bukokjeo-mulbeom' },
  { sprite: 'sogeumbi', id: 'dongokjeo-2', mu: 5, name: '소금비', kit: 'sword', weapon: '검', portrait: 'w-44-okjeo-sogeumbi' },
  { sprite: 'sagong', id: 'samul-1', mu: 5, name: '사공', kit: 'axe', weapon: '노', portrait: 'w-73-samul-sagong' },
  { sprite: 'gom', id: 'ungcheon-1', mu: 5, name: '곰', kit: 'axe', weapon: '몽둥이', portrait: 'w-82-ungcheon-gom' },
  { sprite: 'ogan', id: 'mh-ogan', mu: 7, name: '오간', kit: 'bow', weapon: '활', portrait: 'g-13-baekje-general' },
  { sprite: 'maryeo', id: 'tut-maryeo', mu: 5, name: '마려', kit: 'axe', weapon: '괭이', portrait: 'g-89-baekje-maryeo' },
  { sprite: 'maehwa', id: 'wander-02', mu: 6, name: '매화', kit: 'bow', weapon: '활', portrait: 'w-03-goguryeo-archer' },
  { sprite: 'songbi', id: 'jm-songbi', mu: 6, name: '송비', kit: 'bow', weapon: '활', portrait: 'w-52-biryuna-songbi' },
  { sprite: 'mir', id: 'dm-mir', mu: 7, name: '미르', kit: 'bow', weapon: '활', portrait: 'w-97-goguryeo-mir' },
  { sprite: 'dalli', id: 'maga-ruler', mu: 6, name: '달리', kit: 'bow', weapon: '활', portrait: 'w-54-maga-dalli' },
  { sprite: 'gamsil', id: 'gammun-2', mu: 3, name: '감실', kit: 'magic', weapon: '방울', portrait: 'w-33-gammun-gamsil' },
  { sprite: 'duman', id: 'bukokjeo-ruler', mu: 6, name: '두만', kit: 'spear', weapon: '창', portrait: 'g-34-bukokjeo-duman' },
  { sprite: 'baram', id: 'gosaburi-ruler', mu: 4, name: '바람', kit: 'dagger', weapon: '단검', portrait: 'w-47-gosaburi-baram' },
  { sprite: 'nuri', id: 'guga-ruler', mu: 4, name: '누리', kit: 'spear', weapon: '창', portrait: 'w-55-guga-nuri' },
  { sprite: 'jinha', id: 'mh-jinwang', mu: 4, name: '진하', kit: 'magic', weapon: '방울대', portrait: 'g-76-mokji-jinha' },
  { sprite: 'dangung', id: 'haseulla-ruler', mu: 6, name: '단궁', kit: 'bow', weapon: '활', portrait: 'w-51-haseulla-dangung' },
  { sprite: 'bakdal', id: 'bullae-ruler', mu: 6, name: '박달', kit: 'bow', weapon: '활', portrait: 'w-57-bullae-bakdal' },
  { sprite: 'soseono', id: 'mh-soseono', mu: 3, name: '소서노', kit: 'spear', weapon: '창', portrait: 'l-L2-soseono' },
  { sprite: 'geumbawi', id: 'mh-mahan-3', mu: 6, name: '금바위', kit: 'sword', weapon: '검', portrait: 'g-86-mokji-geumbawi' },
  { sprite: 'gwaeyu', id: 'dm-gwaeyu', mu: 10, name: '괴유', kit: 'sword', weapon: '큰칼', portrait: 'g-98-goguryeo-gwaeyu' },
  { sprite: 'horselord', id: 'dm-buyeo-1', mu: 7, name: '너른', kit: 'sword', weapon: '검', portrait: 'g-10-buyeo-horse-lord' },
  { sprite: 'base-g-04-jinhan-giant', id: 'guya-2', mu: 6, name: '마루', kit: 'axe', weapon: '도끼', portrait: 'g-04-jinhan-giant' },
  { sprite: 'base-g-61-apdok-ap', id: 'apdok-1', mu: 5, name: '압', kit: 'axe', weapon: '도끼', portrait: 'g-61-apdok-ap' },
  { sprite: 'base-w-83-gyeonji-beodeul', id: 'wander-05', mu: 3, name: '버들', kit: 'dagger', weapon: '낫', portrait: 'w-83-gyeonji-beodeul' },
  { sprite: 'base-g-37-eumjeup-jeup', id: 'eumjeup-ruler', mu: 4, name: '즙', kit: 'magic', weapon: '호리병', portrait: 'g-37-eumjeup-jeup' },
  { sprite: 'gaennae', id: 'michuhol-2', mu: 4, name: '갯내', kit: 'dagger', weapon: '단검', portrait: 'w-37-michuhol-gaennae' },
  { sprite: 'beom', id: 'golbeol-ruler', mu: 7, name: '범', kit: 'dagger', weapon: '쇠 손톱', portrait: 'w-60-golbeol-beom' },
  { sprite: 'jita', id: 'sr-jita', mu: 4, name: '지타', kit: 'dagger', weapon: '단검', portrait: 'g-81-saro-jita' },
  { sprite: 'base-g-44-maga-malgup', id: 'maga-1', mu: 7, name: '말굽', kit: 'whip', weapon: '채찍', portrait: 'g-44-maga-malgup' },
  // 12-15 비각성 새 그림 22명 (asset-loop base-d2r · d4a · d5a · d6a)
  { sprite: 'base-g-17-saro-isageum', id: 'saro-ruler', mu: 3, name: '아로', kit: 'sword', weapon: '검', portrait: 'g-17-saro-isageum' },
  { sprite: 'base-g-40-anya-adan', id: 'anya-ruler', mu: 4, name: '아단', kit: 'sword', weapon: '검', portrait: 'g-40-anya-adan' },
  { sprite: 'base-g-41-goja-bau', id: 'goja-ruler', mu: 5, name: '바우', kit: 'spear', weapon: '창', portrait: 'g-41-goja-bau' },
  { sprite: 'base-g-42-dokro-garam', id: 'dokro-ruler', mu: 6, name: '가람', kit: 'spear', weapon: '창', portrait: 'g-42-dokro-garam' },
  { sprite: 'base-w-23-usisan-whale-queen', id: 'usisan-ruler', mu: 4, name: '소금', kit: 'spear', weapon: '창', portrait: 'w-23-usisan-whale-queen' },
  { sprite: 'base-w-24-apdok-queen', id: 'apdok-ruler', mu: 3, name: '누리', kit: 'magic', weapon: '도술', portrait: 'w-24-apdok-queen' },
  { sprite: 'base-w-25-bihwa-priestess', id: 'bihwa-ruler', mu: 3, name: '빛나', kit: 'magic', weapon: '도술', portrait: 'w-25-bihwa-priestess' },
  { sprite: 'base-w-61-iseo-sinae', id: 'iseo-ruler', mu: 3, name: '시내', kit: 'magic', weapon: '도술', portrait: 'w-61-iseo-sinae' },
  { sprite: 'base-w-64-miri-dallae', id: 'miri-ruler', mu: 2, name: '달래', kit: 'spear', weapon: '창', portrait: 'w-64-miri-dallae' },
  { sprite: 'daemusin', id: 'dm-daemusin', mu: 8, name: '대무신왕', kit: 'bow', weapon: '활', portrait: 'g-95-goguryeo-daemusin' },
  { sprite: 'damul', id: 'goguryeo-ruler', mu: 7, name: '다물', kit: 'sword', weapon: '검', portrait: 'g-65-goguryeo-damul' },
  { sprite: 'guryema', id: 'sr-guryema', mu: 6, name: '구례마', kit: 'bow', weapon: '활', portrait: 'g-80-saro-guryema' },
  { sprite: 'haedal', id: 'jm-haedal', mu: 7, name: '해달', kit: 'bow', weapon: '활', portrait: 'w-67-buyeo-haedal' },
  { sprite: 'jibaekho', id: 'sr-jibaekho', mu: 7, name: '지백호', kit: 'spear', weapon: '창', portrait: 'g-79-saro-jibaekho' },
  { sprite: 'keundol', id: 'mh-mahan-1', mu: 7, name: '큰돌', kit: 'axe', weapon: '망치', portrait: 'g-83-mokji-keundol' },
  { sprite: 'maenun', id: 'chief', mu: 7, name: '매눈', kit: 'bow', weapon: '활', portrait: 'g-94-golpo-maenun' },
  { sprite: 'olddaeso', id: 'dm-daeso', mu: 7, name: '대소', kit: 'whip', weapon: '채찍', portrait: 'g-100-buyeo-old-daeso' },
  { sprite: 'base-g-20-samul-sea-lord', id: 'samul-ruler', mu: 6, name: '물결', kit: 'spear', weapon: '작살 창', portrait: 'g-20-samul-sea-lord' },
  { sprite: 'dokmudeom', id: 'balla-1', mu: 6, name: '독무덤', kit: 'dagger', weapon: '단검', portrait: 'w-74-balla-dokmudeom' },
  { sprite: 'alpyeong', id: 'sr-alpyeong', mu: 5, name: '알평', kit: 'axe', weapon: '쇠테 방망이', portrait: 'g-78-saro-alpyeong' },
  { sprite: 'base-g-24-wansan-onsan', id: 'wansan-ruler', mu: 6, name: '온산', kit: 'dagger', weapon: '단검', portrait: 'g-24-wansan-onsan' },
  { sprite: 'yucheongan', id: 'gj-yucheongan', mu: 4, name: '유천간', kit: 'magic', weapon: '벼 이삭 지팡이', portrait: 'w-99-garak-yucheongan' },
  { sprite: 'base-g-60-eupcha-hangyeol', id: 'wander-14', mu: 4, name: '한결', kit: 'magic', weapon: '깃발', portrait: 'g-60-eupcha-hangyeol' },
  { sprite: 'pidogan', id: 'gj-pidogan', mu: 6, name: '피도간', kit: 'axe', weapon: '도끼', portrait: 'g-103-garak-pidogan' },
  { sprite: 'singwigan', id: 'gj-singwigan', mu: 6, name: '신귀간', kit: 'dagger', weapon: '단검', portrait: 'w-101-garak-singwigan' },
  { sprite: 'sobeol', id: 'sr-sobeol', mu: 5, name: '소벌도리', kit: 'magic', weapon: '도술', portrait: 'g-77-saro-sobeol' },
  { sprite: 'songyang', id: 'jm-songyang', mu: 4, name: '송양왕', kit: 'bow', weapon: '활', portrait: 'g-91-biryu-songyang' },
  { sprite: 'wan', id: 'wansan-1', mu: 5, name: '완', kit: 'bow', weapon: '활', portrait: 'w-78-wansan-wan' },
] as const satisfies readonly { sprite: string; id: string; mu: number; name: string; kit: Kit; weapon: string; portrait: string }[]

export const duelCast = roster.map(hero => ({ ...hero, reach: DUEL_WEAPONS[hero.kit].reach }))

/** 각성한 모습도 동작 전부를 새로 그린 장수 (형 12-14 「비각성과 각성이 차이가 커야」). 이름 · 무예 · 무기는 평소와 같고 그림만 다르다 */
const awakened: readonly (typeof roster)[number]['sprite'][] = ['onjo', 'suro', 'hojin', 'mari', 'oi', 'daeso', 'hyeokgeose', 'hyeopbo', 'maryeo']
export const duelAwakened = awakened.map(base => ({ ...duelCast.find(hero => hero.sprite === base)!, sprite: `aw1-${base}` as const }))

/** 이름도 초상도 사람마다 다른 자녀들이 함께 쓰는 그림. 겨루기 고르기 목록에는 없다 */
export const duelShared = [{ sprite: 'youth', kit: 'sword' as Kit, weapon: '검', name: '젊은이', mu: 5, reach: DUEL_WEAPONS.sword.reach }] as const

export const duelCastMember = (sprite: string) => [...duelCast, ...duelAwakened, ...duelShared].find(hero => hero.sprite === sprite)

/** 겨루기에서 고를 수 있는 장수 전부 — 대표 여덟 먼저 */
export const duelHeroes = [...duelRepresentatives, ...duelCast]
export const duelHero = (sprite: string) => duelHeroes.find(hero => hero.sprite === sprite)
