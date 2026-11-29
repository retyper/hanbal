/** 이 빌드의 이름 — vite.config.ts 가 넣는다 (dev 에서는 'dev'). 같은 이름이 dist/version.txt 에도 적힌다 */
declare const __BUILD_ID__: string
/** 시작 화면 그림·영상 자리 가운데 public/realm/title/ 에 실제로 있는 파일 이름 — vite.config.ts 가 넣는다 (ui/realm/startgate.ts) */
declare const __START_ART__: readonly string[]
/** 19세 판에만 있는 열전 승패 그림 이름 — 개발 서버를 `npm run dev:r19` 로 켰을 때만 채워진다 (vite.config.ts · 빌드에서는 늘 빈 목록) */
declare const __R19_STILLS__: readonly string[]
