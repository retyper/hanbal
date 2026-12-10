/**
 * 만든 이 - 부팅 카드(ui/realm/boot.ts)와 크레딧(ui/realm/credits.ts)이 함께 읽는 한 곳 (형 11-11: 스튜디오 이름 확정).
 * 영문 표기 그대로 쓴다 (한국어 화면에서도). 비우면 부팅의 제작사 카드는 건너뛰고, 크레딧에는 「준비 중」이 나간다.
 */
export const STUDIO_NAME: string = 'Hephaestosian'
/** 스튜디오 사이트 - 크레딧에만 싣는다 (시작 카드에는 이름만) */
export const STUDIO_URL: string = 'https://hephaestosian.github.io/'
/** 시작 때 트는 제작사 영상 (public/ 아래 주소 · 형 12-10 「hephaestosian 도 동영상으로」) · 비우면 이름 글 카드 */
export const STUDIO_FILM: string = 'realm/logo/studio-ident.mp4'
/** 만든 사람(개발자) 이름 - 비면 STUDIO_NAME 을 쓴다 */
export const DEVELOPER_NAME: string = ''
