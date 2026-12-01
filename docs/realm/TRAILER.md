# 예고편 (스팀 상점 영상)

대본은 `STEAM-STORE.md` §6(30초) · 할 일은 `LAUNCH-PLAN.md` 「할 일 1 — 게임 화면 녹화 도구」. 이 문서는 **도구 쓰는 법 · 장면 표 · 판마다 쓴 것**만 적는다.

## 도구 둘

| 도구 | 하는 일 |
|---|---|
| `tools/trailer-rec.ts` | 헤드리스 크롬으로 장면 하나를 **프레임 단위**로 찍어 mp4 클립(1920×1080 · 30fps · H.264)으로 |
| `tools/trailer-cut.ts` | 클립을 대본 순서로 하드 컷 · 아래 영어 자막 · 로고 카드 · 음악 · 끝 1초 페이드 → 한 편 / 1초마다 한 장 시트 / 길이·칸 수·멈춘 그림 검사 |

```
node --experimental-strip-types tools/trailer-rec.ts list
node --experimental-strip-types tools/trailer-rec.ts raid-boss,duel [--sec 6] [--fps 30] [--size 1920x1080] [--lang en] [--zoom 1.5] [--keep]
node --experimental-strip-types tools/trailer-cut.ts            # v0 편집표(파일 안 V0)로 한 편
node --experimental-strip-types tools/trailer-cut.ts sheet <mp4> [jpg]
node --experimental-strip-types tools/trailer-cut.ts check <mp4>
```

- 개발 서버 **5174** 가 떠 있어야 한다(개발판 손잡이 `__op2` · `__raid` · `__ascend` · `__duel*`). 5173 은 쓰지 않는다(형이 플레이 중일 수 있다).
- 클립은 `D:/에셋창고/trailer/clips/<장면>.mp4`, 한 편은 `D:/에셋창고/trailer/v0/`. 낱 칸은 디스크에 쌓지 않고 ffmpeg 에 바로 흘린다(`--keep` 이면 `D:/에셋창고/tmp/trailer-frames/`).
- 크롬 임시 프로필은 `D:/에셋창고/tmp`(tools/tmp-root.ts) · 끝나면 스스로 지운다. 소리는 끈다(`--mute-audio`). HMR 새로 고침은 막는다(찍는 도중 다른 일꾼이 src 를 고쳐도 판이 다시 읽히지 않게).
- ffmpeg 는 환경 변수 `FFMPEG` 또는 imageio-ffmpeg 바이너리(C 의 exe 를 **실행만** 한다).

## 시계 — 왜 프레임이 빠지지 않나

실시간으로 찍지 않고 **시간을 우리가 넘긴다.** 페이지가 열리기 전에 rAF · `performance.now` · `Date.now` · `setTimeout/Interval` · CSS/웹 애니메이션 · `<video>` 를 얼릴 수 있는 시계(`window.__rec`)로 갈아 끼운다. 장면을 연 뒤 얼리고, 칸마다 `tick(1000/fps)` 로 한 칸 밀고 찍는다. 찍는 데 한 칸 0.1~0.2초가 걸려도 영상 속 시간은 정확하다(30fps 6초 = 180칸 · 20~40초).

- 12-01 시험(새 오프닝 34.4초부터 30칸): **이 방식 30칸 중 29칸이 서로 다름 · 게임 시계가 칸마다 정확히 1/30초.** `Emulation.setVirtualTimePolicy` 는 rAF 가 예산마다 돌지 않아 30칸 중 5칸이 앞 칸 그대로였고, 오프닝 시계가 0.2~0.5초 뒤로 튀었다(빠진 틈을 빼는 코드 때문). 새 헤드리스(크롬 158)엔 `HeadlessExperimental.beginFrame` 이 없다.
- 영상(`<video>`): 얼린 뒤 `play()` 를 먹고, 칸마다 `currentTime` 을 직접 넘겨 `seeked` 를 기다린다(각성 초상 영상 · 오프닝 영상).
- 그림(띠 수백 장)은 얼린 **뒤에** 다 올 때까지 기다린다 — 얼리기 전에 기다리면 그동안 판이 혼자 돌아 열전 장수가 쓰러지고 겨루기가 끝나 있었다(12-01).

## 장면 표 (`trailer-rec.ts list`)

| 이름 | 대본 | 여는 길 |
|---|---|---|
| `op-map` | 0~3 일흔여덟 나라 | 새 오프닝 `?op=2` → `__op2.seek(34.2)` → 얼리고 `run()` · 지도가 밝아지며 깃발이 남→북 |
| `battle` | 3~8 싸움 | 첫 화면 「더 보기」 → 연습 싸움 → 맡김(자동) · 2배속 · `--seed N` 으로 판 고정(연습 판은 Math.random 으로 고른다 · 녹화기가 그 페이지의 Math.random 만 씨앗 있는 것으로 바꾼다) |
| `capture` | (안 씀) | 「더 보기 → 오프닝」 26.5초 — 12-01 지금은 새 오프닝이 열려 대장간 컷이 찍힌다. 생포 장면 아님 |
| `persuade` | 8~13 회유 | 판 저장 `woo0`(phone-save) → 옥중 담판 `dp-talk` → 세 마디(`dp-sel` 셋째 「Gain」 → `dp-say`) → 「손을 내민다」(`dp-hand`) → 적장이 무릎 꿇는 글. 판이 세로로 좁아 편집에서 `focus` 로 잘라 키우고 뒤는 흐리게 |
| `raid-wake` | 13~20 각성 | 열전 숲 검수 재생 → 영구 각성 켬 → Space 비기 컷인 → 각성한 장수가 싸움 |
| `awaken` | 13~20 각성 | 판 저장 `none@2` → `__ascend('guya-3')`(견지 쇠비) 각성 연출 · 앞 2.8초는 불러오기 화면이라 잘라 쓴다 |
| `duel` | 20~25 겨루기 | `duel.html?me=aryeong&foe=haebi` → 깃발 → 고리마다 정확히 누르는 손(tools/duel-fps-probe.ts 의 손과 같은 셈) |
| `raid-boss` | 20~25 보스 | 열전 숲 검수 재생 → 1138초로 뛰어 거대 두목 구미호 · 장수는 네모를 그리며 걷는다 |
| `raid-entry` · `raid-mid` | (예비) | 구미호 등장 · 대두목 땅금 |

열전 장면은 `--zoom 1.5`(뷰포트 1280×720 을 1.5배로) — 1920 그대로면 판이 작다. 장수는 체력을 크게 둬 쓰러지지 않게 하고, 체력 숫자는 숨긴다(검수 판이라는 티).

## v0 (12-01) — 형이 「이 장면 빼 · 이건 더」를 말할 내부용

`D:/에셋창고/trailer/v0/first-realms-trailer-v0.mp4` — 1920×1080 · 30fps · H.264 yuv420p(tv) · AAC 192k · 30.0초 · 898칸 · 약 12MB · -14.0 LUFS(참 피크 -1.5) · 한 장 시트 `v0/contact.jpg`.
편집표는 `tools/trailer-cut.ts` 의 `V0`. 클립은 `D:/에셋창고/trailer/clips/`.

| 초 | 클립(시작 초) | 화면 | 자막 |
|---|---|---|---|
| 0~3 | `op-map`(0) | 어둠 → 지도가 밝아지며 깃발이 남→북 | Seventy-eight kingdoms. |
| 3~8 | `battle`(9.0) · `--seed 3 --duel` | 아산만 바닷가 싸움 · 「Capture Commander → Hit」 · 끝에 Great victory 큰 글 | Defeat them. Capture them. |
| 8~13 | `persuade`(8.0) · focus | 옥중 담판 끝 — 손을 내밀고 적장 읍차 갈미가 무릎 꿇는 글 | Win them over. |
| 13~16 | `raid-wake`(0) | 열전 해비 비기 컷인 「천지개벽」 → 금빛으로 깨어난 해비 | Then they awaken. |
| 16~20 | `awaken`(2.9) | 본편 각성 연출 · 견지 쇠비(불꽃 범) | Then they awaken. |
| 20~22.5 | `duel`(1.2) | 겨루기 · 고리 정확 → 흰 번쩍 · 「Perfect!」 베기 | |
| 22.5~25 | `raid-boss`(2.6) | 열전 숲 거대 두목 구미호 · 분신 셋 | |
| 25~30 | 로고 카드 | `public/realm/logo/title-en.png` | No gacha. Wishlist now. |

음악: `bgm_raid_boss.ogg` 38초부터(13초 무렵 커짐 = 각성 컷) +2.4dB · 리미터 · 끝 1초 페이드.

**15세 선(쓴 장수):** 해비(열전 · 겨루기 상대 · 가죽 윗옷) · 알영(겨루기 · 흰 옷) · 견지 쇠비(각성 · 깊은 목선 · 비침·유두 윤곽 없음) · 구미호(두목 · 트임 치마 · 목선) · 을음 · 신지 큰돌 · 읍차 갈미 · 견지 거타(남자). 비침이 보이는 그림은 없다 — 다만 쇠비 각성 그림의 목선이 가장 깊다(형 판정 필요).

## 알려진 한계

- **소리:** 화면만 찍는다. v0 은 음악 한 곡(`bgm_raid_boss.ogg` · Gemini Lyria 로 만든 곡 · 38초부터 · 13초에 커짐)만. 효과음은 다음 판.
- **실제 화면만:** 가짜 화면을 만들어 넣지 않는다(스팀 규칙). 생포는 연습 싸움에서 실제로 일어난 「Capture Commander → Hit」 다 — 다만 1920 한 판에서 적장을 들고 오는 장수가 작아 눈에 잘 안 띈다.
- **멈춘 듯한 토막:** 담판(8~13초)은 글 판이라 움직임이 거의 없다(freezedetect 8.0~9.2 · 10.3~13.0). 로고 카드(25.9~29)는 일부러 정지.
- **한국어가 남은 곳(12-01 찍은 때):** 담판 대사·결과 글(적장의 말 · 「…무릎을 꿇었다」) · 열전 HUD 와 비기 이름 「천지개벽」 · 마지막 두목 · 구미호 · 회피 · 격파 · 열전 장수 이름 「해비」 · 각성 연출 앞 불러오기 화면 팁(잘라 냄) · 싸움 결과 줄의 한 줄(「신지 큰돌이 사로잡히자 …」 · 이번 토막 밖). 싸움 판·겨루기·지도는 영어로 나온다.
- **연습 싸움은 판마다 다르다:** Math.random 으로 고른다 — 녹화기가 `--seed` 로 그 페이지의 Math.random 을 고정한다. `--duel` 은 적장 있는 판을 세우는 개발 손잡이 `__sparDuel`.
- **각성 영상:** `<video>` 는 칸마다 currentTime 을 넘겨 찍는다(쇠비 숨 쉬는 영상이 움직이는 것 확인).
- **열전 화면 글은 한국어:** raid.html 의 HUD(장수 이름 · 마지막 두목 · 구미호 · 회피 Shift · 비기 이름 · 격파 · 도전 실패)는 영어로 안 바뀐다.

## 다음 판에 필요한 것

- 효과음 믹스(타격 · 치명 · 포승줄 · 각성 섬광) — 오프닝처럼 소리 격자로 · -14 LUFS 안팎.
- 60~90초 판(LAUNCH-PLAN 재고 #1: 첫 5초 생포 → 열전 → 각성 → 지도 칭왕 → 찜하기).
- 세로 쇼츠 판(1080×1920): `--size 1080x1920` 로 찍고 편집표만 바꾼다.
- 생포 클로즈업: 싸움 판에서 적장을 들고 오는 장수 쪽으로 다가가는 줌(편집의 focus 를 시간에 따라 움직이게) — 「싸워서 → 포승줄 → 우리 장수」 5초.
- 담판 토막을 줄이거나(2초) 담판의 「벽이 무너지는」 순간만. 열전 HUD·비기 이름·담판 대사 영어 옮김이 끝나면 다시 찍는다(명령 한 줄).
- 생포·각성 컷 뒤 「우리 장수가 되었다」 화면(영웅전 카드 등).
