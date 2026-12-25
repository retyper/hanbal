/**
 * 체험판(스팀 Next Fest 2027-02) 빌드 — `npm run build:demo` (vite --mode demo · .env.demo 의 VITE_DEMO=1) 로 켜진다.
 * 범위는 출시 작전 그대로: 배우는 판(0장) + 1장 + 열전 숲 한 판 (docs/realm/LAUNCH-PLAN.md · RATING-KR.md 「데모」).
 * 본편 빌드·시험(node)에서는 늘 꺼져 있다.
 */
const env = (import.meta as { env?: Record<string, string | undefined> }).env
export const DEMO: boolean = env?.VITE_DEMO === '1'
/** 체험판에서 열리는 판 */
export const DEMO_REGIONS: ReadonlySet<string> = new Set(['tutorial', 'mahan'])
/** 체험판에서 이 판이 잠겼나 */
export const demoLocked = (region: string | null | undefined): boolean => DEMO && (region == null || !DEMO_REGIONS.has(region))

/**
 * 등급 판 (형 12-26 · 스팀·스토브에 내는 15세 판) — `node desktop/build-game.mjs --rated` 가 VITE_RATED=1 로 켠다.
 * 그림은 빌드 때 assets_15 의 것으로 바꿔 끼운다 (desktop/rated-overlay.mjs). 사이트 판·시험에서는 늘 꺼져 있다.
 */
export const RATED: boolean = env?.VITE_RATED === '1'
/**
 * 등급 판에서 숨 쉬는 영상 대신 정지 초상을 쓰는 장수 — 영상이 옛(비치는) 초상으로 구워져 있어 15세 초상과 어긋난다.
 * 15세 초상으로 영상을 다시 구우면 여기서 뺀다. desktop/rated-overlay.mjs 가 이 목록의 영상 파일도 빌드에서 뺀다.
 */
export const RATED_STILL: ReadonlySet<string> = new Set([
  'w-101-garak-singwigan', 'w-17-mahan-pearl-diver', 'w-21-baekje-court-dancer', 'w-23-usisan-whale-queen', 'w-29-golpo-janmul',
  'w-40-mujin-munui', 'w-53-hwanna-gabi', 'w-58-tamna-halla', 'w-64-miri-dallae', 'w-83-gyeonji-beodeul',
  'w-18-jinhan-salt-widow', 'w-98-byeonhan-danbi',
])
