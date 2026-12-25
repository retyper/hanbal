/**
 * 멀리서 싸우는 장수 (활 · 돌팔매 · 방울) — 전장(src/field)이 제 사거리에서 쏘게 한다 (형 12-25 「원거리 장수들이 근거리일때만 때리는거 아주 잘못됨」).
 * 그림의 무기(raid/hero-kit.ts kitOfSprite)와 같아야 한다. 그 표는 그림 쪽(art.ts)을 거쳐 규칙에서 부르면 순환 참조라 여기 따로 적는다 · tests/realm/ranged.test.ts 가 견준다.
 */
export type FarKit = 'bow' | 'sling' | 'magic'

const FAR: Readonly<Record<FarKit, readonly string[]>> = {
  bow: ['anya-2', 'baekje-2', 'biryuna-ruler', 'bullae-1', 'bullae-ruler', 'buyeo-1', 'chief', 'dabeol-2', 'dm-buyeo-2', 'dm-daemusin', 'dm-mir', 'gammun-1', 'gj-dana', 'goguryeo-2', 'gosaburi-1', 'gosaburi-2', 'guga-1', 'haseulla-1', 'haseulla-ruler', 'hwanna-2', 'jm-haedal', 'jm-haengin-1', 'jm-jumong', 'jm-songbi', 'jm-songyang', 'jomun-1', 'maek-ruler', 'maga-ruler', 'mh-ogan', 'saro-2', 'sr-danbi', 'sr-goya-1', 'sr-guryema', 'tut-ogan', 'wander-02', 'wander-23', 'wansan-1', 'yangmaek-1', 'yangmaek-ruler'],
  sling: ['chopal-ruler'],
  magic: ['apdok-ruler', 'balla-ruler', 'bihwa-ruler', 'buyeo-ruler', 'daegaya-ruler', 'eumjeup-ruler', 'gammun-2', 'gammun-ruler', 'gj-sincheongan', 'gj-yucheongan', 'hwanna-1', 'iseo-ruler', 'jm-haengin-ruler', 'mh-jinwang', 'miri-2', 'mokji-ruler', 'mujin-2', 'sr-sobeol', 'tamna-ruler', 'wander-07', 'wander-09', 'wander-14', 'wander-18', 'wander-19'],
}
const KIT_OF: ReadonlyMap<string, FarKit> = new Map((Object.keys(FAR) as FarKit[]).flatMap((k) => FAR[k].map((id) => [id, k] as const)))

/** 이 장수의 멀리 쏘는 무기 — 붙어 싸우면 undefined. 제 그림이 없는 장수(자녀 · 가문의 젊은이)는 그림과 같은 규칙으로 명궁 여인만 활이다 */
export function farKitOf(h: { readonly id: string; readonly look: 'g' | 'w'; readonly traits: readonly string[] }): FarKit | undefined {
  const own = KIT_OF.get(h.id)
  if (own !== undefined) return own
  return /^(kid|clan)-/.test(h.id) && h.look === 'w' && h.traits.includes('archer') ? 'bow' : undefined
}
