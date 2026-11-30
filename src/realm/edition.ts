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
