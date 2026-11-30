/**
 * 구미호 그림 — 숲 산길 판에만 늦게 불러온다 (이 모듈을 불러도 그림 요청은 없다 · tiger-art.ts 와 같은 길).
 * 그림은 tools/bake-gumiho.mjs 가 Codex 72 자세 두 장(여인 · 반여우 · 2×2 네 자세)과 꼬리 아홉(Codex 67 · 셋째만 Codex 72)을 잘라 줄인 것.
 * 자세 그림은 모두 같은 몫(원본 0.8)으로 구웠고 발 자리(feet)에 맞춰 그린다 · 관절 자리는 HAEBI_GUMIHO.rig.poses (판정과 같은 점).
 */
const DIR = 'raid/giants/gumiho/'
export const GUMIHO_POSE_ART = ['woman-0', 'woman-1', 'woman-2', 'woman-3', 'fox-0', 'fox-1', 'fox-2', 'fox-3'] as const
export const GUMIHO_TAIL_ART = ['tail-1', 'tail-2', 'tail-3', 'tail-4', 'tail-5', 'tail-6', 'tail-7', 'tail-8', 'tail-9'] as const
export const GUMIHO_PIECES = [...GUMIHO_POSE_ART, ...GUMIHO_TAIL_ART] as const
export type GumihoPiece = typeof GUMIHO_PIECES[number]
export type GumihoPoseArt = typeof GUMIHO_POSE_ART[number]
export type GumihoTailArt = typeof GUMIHO_TAIL_ART[number]
export const GUMIHO_ART = Object.fromEntries(GUMIHO_PIECES.map(p => [p, `${DIR}${p}.png`])) as Readonly<Record<GumihoPiece, string>>
/** 구운 그림: 원본에서 잘라 낸 자리 [x, y, w, h] · 구운 크기 [w, h] · 자세는 발 자리 [x, y] (tools/bake-gumiho.mjs 출력) */
export const GUMIHO_SOURCE: Readonly<Record<GumihoPiece, { readonly crop: readonly [number, number, number, number]; readonly size: readonly [number, number]; readonly feet?: readonly [number, number] }>> = {
  'woman-0': { crop: [55, 49, 473, 575], size: [378, 460], feet: [194, 456] },
  'woman-1': { crop: [614, 6, 527, 618], size: [422, 494], feet: [239, 490] },
  'woman-2': { crop: [6, 654, 567, 614], size: [454, 491], feet: [233, 487] },
  'woman-3': { crop: [562, 639, 674, 631], size: [539, 505], feet: [251, 501] },
  'fox-0': { crop: [54, 40, 477, 584], size: [382, 467], feet: [200, 462] },
  'fox-1': { crop: [609, 0, 533, 626], size: [426, 501], feet: [241, 496] },
  'fox-2': { crop: [8, 648, 567, 619], size: [454, 495], feet: [233, 490] },
  'fox-3': { crop: [561, 630, 675, 641], size: [540, 513], feet: [251, 508] },
  'tail-1': { crop: [235, 131, 590, 1227], size: [177, 368] },
  'tail-2': { crop: [106, 188, 1324, 640], size: [397, 192] },
  'tail-3': { crop: [162, 123, 890, 1053], size: [267, 316] },
  'tail-4': { crop: [253, 153, 700, 998], size: [210, 299] },
  'tail-5': { crop: [209, 131, 821, 1022], size: [246, 307] },
  'tail-6': { crop: [411, 142, 1132, 640], size: [340, 192] },
  'tail-7': { crop: [143, 123, 932, 1048], size: [280, 314] },
  'tail-8': { crop: [295, 157, 727, 991], size: [218, 297] },
  'tail-9': { crop: [193, 143, 878, 940], size: [263, 282] },
}
/** 꼬리 그림의 뿌리(굵은 끝) · 끝(가는 끝) — 구운 그림 px · 그리는 쪽이 이 줄을 꼬리 뼈에 맞춘다 */
export const GUMIHO_TAIL_BONE: Readonly<Record<GumihoTailArt, { readonly base: readonly [number, number]; readonly tip: readonly [number, number] }>> = {
  'tail-1': { base: [85, 365], tip: [173, 5] },
  'tail-2': { base: [345, 188], tip: [5, 148] },
  'tail-3': { base: [116, 310], tip: [3, 95] },
  'tail-4': { base: [99, 295], tip: [14, 5] },
  'tail-5': { base: [114, 300], tip: [39, 5] },
  'tail-6': { base: [30, 175], tip: [338, 20] },
  'tail-7': { base: [90, 305], tip: [275, 75] },
  'tail-8': { base: [70, 290], tip: [213, 5] },
  'tail-9': { base: [72, 275], tip: [257, 5] },
}
/** 그로기 동작 칸 (Codex 86 덧 · 형 11-23 「그로기 때 그로기 모습이 아니다 · 던파 여성형 보스처럼」) — tools/sprite-kit/bake-gm.py 로 구움 · 칸마다 발이 feet 자리 · 원래 자세 그림과 같은 축척 */
export const GUMIHO_GROGGY = {
  intact: { path: `${DIR}gm_groggy.png`, frames: 8, cell: [328, 471], feet: [163, 465] },
  torn: { path: `${DIR}gm_groggy-t3.png`, frames: 8, cell: [334, 471], feet: [176, 464] },
} as const
const pending = new WeakMap<Map<string, HTMLImageElement>, Promise<boolean>>()
export const gumihoArtReady = (images: ReadonlyMap<string, HTMLImageElement>) => GUMIHO_PIECES.every(key => { const i = images.get(GUMIHO_ART[key]), d = GUMIHO_SOURCE[key].size; return !!i && i.complete && (i.naturalWidth || i.width) === d[0] && (i.naturalHeight || i.height) === d[1] })
/** 숲 산길 출전 전에 미리 데운다. 실패하면 false 이고 일부만 넣지 않는다. */
export function prewarmGumihoArt(stage: string, images: Map<string, HTMLImageElement>, base: string, make: () => HTMLImageElement = () => new Image()): Promise<boolean> {
  // 12-01 새 자세 스무 장은 따로 (실패해도 옛 여덟 장으로 싸움은 그대로 · 출전을 막지 않는다 · 브라우저에서만)
  if (stage === 'forest' && typeof document !== 'undefined') void prewarmGumihoPoses(stage, images, base, make)
  if (stage !== 'forest' || gumihoArtReady(images)) return Promise.resolve(true)
  const prior = pending.get(images); if (prior) return prior
  const job = Promise.all(GUMIHO_PIECES.map(key => new Promise<readonly [string, HTMLImageElement]>((resolve, reject) => {
    const img = make(), path = GUMIHO_ART[key]
    img.onload = () => { void (async () => { try { await img.decode?.(); const d = GUMIHO_SOURCE[key].size; if ((img.naturalWidth || img.width) !== d[0] || (img.naturalHeight || img.height) !== d[1]) throw Error('gumiho-native-size'); resolve([path, img]) } catch (e) { reject(e) } })() }
    img.onerror = () => reject(Error('gumiho-art-load')); img.src = base + path
  }))).then(items => { for (const [path, img] of items) images.set(path, img); return true }, () => false).finally(() => pending.delete(images))
  pending.set(images, job); return job
}

/**
 * 12-01 새 자세 스무 장 (보스전 개편 DESIGN §3 · 검은 바탕 2×2 판 다섯 D:/에셋창고/gumiho-poses/GP-1~5 → tools/bake-gumiho-poses.mjs · 원본 0.8 몫 = 옛 여덟 장과 같은 축척).
 * 파일 이름 = 자세 키 (raid/giants/gumiho/<키>.png) · 여인 w* · 반여우 f* · 공중 자세(w4·f4)의 발 자리는 몸 가운데(땅에 닿은 데가 없어서).
 * 그림 일꾼이 새 자세를 더 넣으면: 같은 폴더에 <키>.png · 아래 표에 한 줄 (crop·size·feet 는 굽는 도구가 찍는다) → HAVE 에 저절로 든다.
 */
export const GUMIHO_NEW = {
  'w1-gale-end': { crop: [38,46,620,574], size: [496,459], feet: [236,454] },
  'w2-veil': { crop: [686,7,468,611], size: [374,489], feet: [197,484] },
  'w3-crouch': { crop: [7,791,575,443], size: [460,354], feet: [230,349] },
  'w4-air': { crop: [569,636,664,469], size: [531,375], feet: [250,371] },
  'w5-land': { crop: [42,125,531,474], size: [425,379], feet: [212,375] },
  'w6-hit': { crop: [639,34,517,562], size: [414,450], feet: [229,446] },
  'w-laugh': { crop: [59,632,480,610], size: [384,488], feet: [217,483] },
  'w-raise': { crop: [597,615,542,627], size: [434,502], feet: [224,497] },
  'f1-gale-end': { crop: [30,22,606,599], size: [485,479], feet: [214,475] },
  'f2-veil': { crop: [644,8,495,612], size: [396,490], feet: [204,485] },
  'f3-crouch': { crop: [24,811,564,445], size: [451,356], feet: [236,352] },
  'f4-air': { crop: [570,635,666,495], size: [533,396], feet: [250,391] },
  'f5-land': { crop: [32,114,547,490], size: [438,392], feet: [219,388] },
  'f6-hit': { crop: [632,11,531,589], size: [425,471], feet: [226,466] },
  'f7-tailsweep': { crop: [82,633,500,613], size: [400,490], feet: [197,485] },
  'f8-gather': { crop: [632,634,509,611], size: [407,489], feet: [210,484] },
  'f9-burst': { crop: [45,11,522,575], size: [418,460], feet: [228,455] },
  'f-slash': { crop: [617,123,594,463], size: [475,370], feet: [238,365] },
  'f-clawup': { crop: [64,603,512,636], size: [410,509], feet: [219,504] },
  'f-point': { crop: [604,599,552,640], size: [442,512], feet: [219,508] },
} as const satisfies Record<string, { readonly crop: readonly number[]; readonly size: readonly [number, number]; readonly feet: readonly [number, number] }>
export type GumihoNewPose = keyof typeof GUMIHO_NEW
/** 들어온 새 자세 (표에 있는 것만 받는다 · 없는 파일은 더듬지 않는다 — 404 없음) */
export const HAVE: ReadonlySet<string> = new Set(Object.keys(GUMIHO_NEW))
export const gumihoNewPath = (key: GumihoNewPose) => `${DIR}${key}.png`
const pendingNew = new WeakMap<Map<string, HTMLImageElement>, Promise<boolean>>()
/** 새 자세는 따로 데운다 — 하나가 실패해도 옛 여덟 장으로 싸움은 그대로 (그 칸만 옛 자세로 대신) */
export function prewarmGumihoPoses(stage: string, images: Map<string, HTMLImageElement>, base: string, make: () => HTMLImageElement = () => new Image()): Promise<boolean> {
  if (stage !== 'forest') return Promise.resolve(true)
  const prior = pendingNew.get(images); if (prior) return prior
  const keys = [...HAVE].filter(k => !images.has(gumihoNewPath(k as GumihoNewPose))) as GumihoNewPose[]
  if (!keys.length) return Promise.resolve(true)
  const job = Promise.all(keys.map(key => new Promise<boolean>(resolve => {
    const img = make(), path = gumihoNewPath(key)
    img.onload = () => { void (async () => { try { await img.decode?.(); const d = GUMIHO_NEW[key].size; if ((img.naturalWidth || img.width) === d[0] && (img.naturalHeight || img.height) === d[1]) { images.set(path, img); resolve(true) } else resolve(false) } catch { resolve(false) } })() }
    img.onerror = () => resolve(false); img.src = base + path
  }))).then(r => r.every(Boolean)).finally(() => pendingNew.delete(images))
  pendingNew.set(images, job); return job
}
