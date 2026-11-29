# desktop/ — 삼한열전 데스크톱 포장 시제품 (Electron)

웹판(realm.html)을 Windows 실행 파일로 감싼다. **게임 루트 package.json 의 런타임 의존성은 0 그대로**이고, Electron 은 이 폴더의 devDependencies 에만 있다. `src/` 는 건드리지 않았다.

## 구조
- `main.cjs` : 창(1280x800, 최소 960x600, 메뉴 없음, F11/Alt+Enter 전체화면, ESC 는 게임에 맡김) · 단일 실행 잠금 · `app://game/` 프로토콜(standard+secure, fetch·Range 지원)
- `build-game.mjs` : 루트에서 `vite build --outDir desktop/game` (base `/` 그대로라 Pages 배포와 충돌 없음) 뒤 `_tmp`·`sw.js`·카톡 원본·검토용 `.x-*.mp4` 를 덜어낸다
- `preload.cjs` : 비어 있음. steamworks.js 다리가 들어갈 자리
- `verify.mjs` / `verify-main.cjs` : 숨긴 창 자동 검수

## 쓰는 법 (C: 가 차 있으면 아래 환경변수를 D: 로)
```
set TMP=D:\tmp-node & set TEMP=D:\tmp-node
set ELECTRON_CACHE=D:\tmp-node\electron-cache & set electron_config_cache=D:\tmp-node\electron-cache
set ELECTRON_BUILDER_CACHE=D:\tmp-node\electron-cache\builder
cd desktop && npm install
npm run build:game     # 웹판 → desktop/game → 미디어 줄이기 (약 4분 + 줄이기 첫 회 약 10분, 캐시 뒤엔 해시 계산뿐)
npm start              # 개발 실행   (루트에서는 npm run desktop)
npm run pack           # dist/win-unpacked/열국군웅전.exe
node verify.mjs            # 개발 실행 검수
node verify.mjs --packed   # 포장본 검수
```
저장 위치를 바꾸려면 `SAMHAN_USER_DATA=경로`. localStorage 는 userData 의 `app://game` 출처에 남는다.

## 검수한 것 (2026-11-29 · 같은 PC · Electron 33.4.11 · 형 「니 제안대로 가고」 — 엔진은 안 옮기고 이 포장 판으로 스팀에 낸다)
개발 실행과 포장본(`dist/win-unpacked/열국군웅전.exe`) 모두 **9개 전부 통과**. 11-11 의 여덟에 하나를 더했다:
- **실시간 전장**: `field.html?mvp&seed=4` 를 iframe 으로 열어(본편 육상 싸움이 여는 꼴 그대로) 「전투 개시」→ ▶▶ → 8초 뒤 대가 실제로 움직였는가 · 오류 0 · 캡처 `D:\tmp-node\desktop-field.png`
- 크기: `desktop/game` 1.79GB(영상·소리 308개 1882MB → 483MB) · 포장본 2.06GB. 11-11(1.06GB · 1.33GB)보다 늘었다 — 그 뒤 들어온 그림·영상 몫.
- 여전히 안 본 것: Steam Deck · 컨트롤러 · F11 전체화면 · 단일 실행 잠금 · steamworks(업적·클라우드 저장) · 본편 → 전장 → 결과 복귀의 온 흐름(검수는 전장 화면만 따로 연다).

## 검수한 것 (2026-11-11, Windows 10, Electron 33.4)
개발 실행과 포장본 모두 8개 전부 통과.
1. 제목 화면 렌더 (스플래시 걷힘, 캡처 PNG 1.1MB) — D:\tmp-node\desktop-title.png
2. `realm/awaken-loop/w-31-dabeol-dalbit.mp4` (H.264 720x1280) 재생: readyState 4, currentTime 진행
3. AudioContext 생성·running (48kHz)
4. localStorage 쓰기 → 종료 → 재실행 → 값 유지 → 시험 키만 제거 (`clear()` 안 씀)
5. 두 번 모두 종료 코드 0

## 크기
- 용량 줄이기 (`shrink-media.mjs`, build-game.mjs 가 마지막에 부른다 · `SHRINK=0` 이면 건너뜀): **desktop/game 사본만** 다시 인코딩한다. public/ 원본은 그대로다.
  - mp4 111개: H.264 CRF 28 · preset slow · 해상도(720x1280)·프레임률 그대로 · AAC 96k(영상 소리를 app.ts 가 켜서 쓰므로 남김) · +faststart. CRF 26/29/32 를 얼굴 확대 프레임으로 원본과 나란히 비교해 눈에 띄는 뭉개짐이 없는 28 로 골랐다(32 는 피부·진주가 살짝 무름). 영상 하나 약 10MB → 2.5~3MB
  - mp3 400KB 이상 → 128k · ogg 300KB 이상 → Vorbis q4. 같은 형식·같은 파일 이름이라 코드가 부르는 경로는 그대로. 결과가 원본의 90% 미만일 때만 바꾼다
  - 원본 내용 해시로 `D:/tmp-node/shrink-cache` 에 캐시(환경변수 SHRINK_CACHE · FFMPEG · SHRINK_JOBS). 설정을 바꾸면 RECIPES 의 tag 를 바꿔 캐시를 무효화
  - png·jpg(약 560MB)·wav 는 알파·경로 때문에 손대지 않았다 (webp 변환은 코드 경로 수정이 필요해 보류)
- 결과 (2026-11-11): 손댄 232개 1013MB → 307MB · 게임 빌드 desktop/game 1.8GB → 약 1.06GB · 포장본 win-unpacked 2.1GB → 약 1.33GB. 포장본 검수 8개 전부 통과(mp4 재생 포함)
- 남은 큰 덩어리: png 340MB · jpg 220MB (각성 그림 awaken2·awaken2-hd 등). 다음 줄이기는 webp 변환 + 경로 매핑
- `compression: store` 라 포장 단계 재압축은 없다
- 참고: 루트 `dist/` 는 오래된 빌드라 기준이 아니다

## 알려진 위험
- **용량**: 영상·소리는 줄였다(위 크기 항). 남은 1.3GB 는 대부분 그림(png·jpg). 미사용 파일은 코드 참조를 증명하지 못해 지우지 않았다(awaken-loop/*.2.mp4 등은 쓰는 것으로 보임)
- **미검수**: 단일 실행 잠금·F11 전체화면·창 크기 복원은 코드만 있고 자동 검수 없음(숨긴 창 한계). 눈으로 한 번 확인 필요
- **미서명**: exe 서명 없음 → SmartScreen 경고 가능 (Steam 배포본은 보통 무관)
- 서비스 워커는 `app:` 에서 켜지지 않는다(https 에서만 등록). 웹판 자동 갱신 알림(update.ts)이 데스크톱에서 어떻게 보이는지 확인 안 함
- 항상 보이는 창이 아닐 때 rAF 가 멈추는 규칙 4 는 데스크톱에서도 동일하게 적용됨(최소화 시 정지)
- 검수는 하드웨어 GPU 가 있는 이 PC 한 대. 저사양·Steam Deck 에서의 프레임은 미측정

## 다음 (Steam)
1. steamworks.js 로 업적·오버레이·클라우드 세이브(userData 또는 localStorage 내보내기) — `preload.cjs` 에 contextBridge 로 노출, Steam 앱 ID 는 형이 만든 뒤에
2. Steam Deck(Proton): 같은 Windows 빌드를 Proton 에서 실행 — 영상 코덱, 창/전체화면, 소리 지연, 저장 위치 확인. 데크 화면 1280x800 에 맞는 UI 크기
3. 컨트롤러: 게임 입력은 마우스·터치 중심 — Gamepad API 로 커서 이동·확정·취소 매핑, 스팀 입력 기본 설정 추가
4. 영상·음성 용량 줄이기, 다국어(src/i18n) 반영 후 재빌드
5. 설치기(NSIS) 대신 Steam 이 depot 로 올리므로 `win-unpacked` 폴더가 그대로 depot 내용
