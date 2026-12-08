# 예고편 (스팀 상점 영상)


## 다음에 이어서 할 것 (12-01 저녁 · 지금 판은 v3)

- **지금 판(v3):** `D:/에셋창고/trailer/v3/first-realms-trailer-v3.mp4` (50.7초) — 아래 v3 절. 다음: 60초를 넘기려면 열전 다른 스테이지(백두 대호 등)·전장 다른 땅을 더 찍는다 · 등용 카드 장수 말과 각성 붓글씨 「각성」 그림의 영어판이 생기면 등용·각성 컷을 길게 다시 쓴다 · 나라 판에서 실제로 무언가 짓거나 뽑는 순간(지금은 사절 판만).
- **지금 판(v2.2 · 12-01 16:23):** `D:/에셋창고/trailer/v2/first-realms-trailer-v2.2.mp4` (30초 · 900칸 · -14.3 LUFS · 참 피크 -2.4) — `node --experimental-strip-types tools/trailer-cut.ts --edl v2 --out D:/에셋창고/trailer/v2/first-realms-trailer-v2.2.mp4` (편집표 `v2()` 는 지금 v2.2 · v2.1 파일은 그대로 남김). 시트 `v2/contact-v2.2.jpg` · `v2/boss-zoom.jpg`.
- v2.2 보스 구간(22.5~27.3초): 대두목 내려찍기 1.5초 → **구미호 등장 영상**(`clips/gumiho-entrance.mp4` 2.6~5.1초 · 여인만 → 꼬리 아홉 → 첫 여우불 · 1280×720 24fps → lanczos 1920×1080 · fps=30 은 가까운 칸 되풀이 · 소리 트랙 안 씀 · ✦ 그대로) 2.5초 → 게임 속 구미호 분신 셋 0.8초. 각성 컷인 2.5→2.0초 · 로고 3→2.7초. 효과음: 땅울림·타격(+0.7/+0.9) · 여우 웃음(등장 +0.15) · 바람(꼬리 +0.8) · 작은 불(첫 여우불 +2.1) · 여우 웃음 작게(게임 화면).
- v2.1 항목: ① 그림 덜 뜸 — **됨**(칸마다 `__rec.ready()` · joined-f·capture-f·awaken-b 다시 찍음 · 액자 온전) ② 큰 기병 띠 — **됨**(1920·844 둘 다 잘림·겹침 없음) ③ 게임 카메라 당김 — **됨**(휠 2.5배 · 병사 약 80px · 넓은 샷 1.5초) ④ 적 대장 = 송비 — **됨**(`foehero=songbi`).
- 끝 카드 문구: 로고 1초 → **「Capture. Awaken. Unite.」** + 작게 「Wishlist on Steam」 (「No gacha」 뺌).
- 구미호 등장 영상은 v2.2 에 넣었다. 남은 것: 등장 영상(어두운 남색 숲 · 그림체 일러스트)에서 게임 화면(밝은 베이지 들판)으로 넘어가는 컷의 색 차이 · 분신 첫 0.2초는 반투명으로 갈라지는 중.
- 다시 찍는 명령(개발 서버 5174 · 헤드리스):
  - 보스: `node --experimental-strip-types tools/trailer-rec.ts raid-slam,raid-boss --sec 6` (땅금 모양이 또 바뀌면)
  - 전장: `node --experimental-strip-types tools/trailer-rec.ts field-cav2 --pre 1000 --sec 14 --zoomAt 0` (기병 컷 시각 찾기: `--find "!!document.querySelector('.fd-cavalry-scene:not([hidden])')" --max 2700`)
  - 여장수: `node --experimental-strip-types tools/trailer-rec.ts capture-f,joined-f,awaken-b`
- 남은 흠: 사로잡음 아래 글 「Persuade **him**」(영어 글 쪽) · 열전·대두목 화면의 작은 한글 HUD(「회피 Shift」 등) · 소리는 귀로 못 들음 · `src/ui/realm/app.ts` 에 개발판 한 줄 `__capScene` 이 있다(사로잡음 장면 녹화용).
대본은 `STEAM-STORE.md` §6(30초) · 할 일은 `LAUNCH-PLAN.md` 「할 일 1 — 게임 화면 녹화 도구」. 이 문서는 **도구 쓰는 법 · 장면 표 · 판마다 쓴 것**만 적는다.

## v3 (12-01 저녁) — 벤치마크 감점을 메우는 판 · 50.7초

`D:/에셋창고/trailer/v3/first-realms-trailer-v3.mp4` — 50.7초 · 1521칸 · 1920×1080 30fps · -13.9 LUFS · 참 피크 -1.5 dBFS · 약 28MB. 시트 `v3/contact.jpg`(1초마다) · `v3/hook.jpg`(앞 6초 0.2초마다) · 음량 `v3/loudness.txt`(1초마다 순간 음량 막대 · ffmpeg ebur128 그림 출력은 이 ffmpeg 에서 멈춰 표로 대신).
`node --experimental-strip-types tools/trailer-cut.ts --edl v3` (편집표 `v3()` · 클립은 `D:/에셋창고/trailer/v3clips` — 영어 UI 로 모두 다시 찍음).

| 초 | 화면 | 자막 |
|---|---|---|
| 0~3 | **생포의 순간**(capturefx): 우리 장수 손의 밧줄이 송비에게 세 번 감겨 조이고 주저앉음 · 첫 칸부터 게임 화면 | Defeat them. Capture them. |
| 3~6.8 | **내가 지휘한다**: 커서가 부대 카드를 누름 → 오른쪽 누름 → 진격 점선·목표 깃발 → 활 카드 → 휠로 게임 카메라 당김 | Command the field. |
| 6.8~12.8 | 우리 장수가 송비(적 대장 · `foehero=songbi`)의 줄로 돌격 · 맞붙음 | 〃 |
| 12.8~21.9 | 우리 줄이 흔들림(흰 깃) → 「To the King!」 띠 + 구령 → 기병이 들이침 → 적 흰 깃 | |
| 21.9~26.1 | Captured(쇠창살) → 송비 얼굴 → Recruited | Win them over. |
| 26.1~31.1 | 지도(깃발 일흔여덟) → 본편 지도에서 비류 도읍을 누름 → 나라 판(사절 Truce 95% · Trade · Vassalage · 계략) | Seventy-eight kingdoms. |
| 31.1~36.9 | 열전 「Heaven Splitter」 컷인 → 쓸어 버림 → 송비 각성 컷인(학 날개) | Then they awaken. |
| 36.9~40.3 | 몽타주: 겨루기 「Aryeong × Haebi」 → **레벨 카드에서 커서가 Catapult 를 실제로 누름** → 겨루기 Perfect! | |
| 40.3~41.9 | 대두목 땅금 내려찍기 · 끝 0.6초 음악 비움(한 박) | |
| 41.9~45.4 | 구미호 등장 영상(여인만 → 꼬리 아홉 → 여우불) · 음악 가장 큼 | |
| 45.4~46.9 | 게임 속 구미호 | |
| 46.9~50.7 | 로고 1초 → Capture. Awaken. Unite. / **Wishlist on Steam**(58px · v2 의 36px 보다 크게) | |

- **커서:** 헤드리스는 마우스 커서를 찍지 않으니 녹화기가 **실제로 보낸 마우스 입력 좌표에** 커서 그림(50×64)을 얹는다(`CURSOR` · `mousePath`). 전장은 CDP 마우스 누름(왼쪽=부대 카드 · 오른쪽=진격 · 휠=카메라), 레벨 카드도 CDP 누름. 나라 판은 DOM click 이고 커서는 누른 요소의 가운데로 간다. 게임이 그리는 선택 고리·진격 점선·목표 깃발이 그대로 찍힌다.
- **소리 높낮이:** `musicVol`(초·dB 열쇠 칸) + `musicGap`(한 박 비움) 을 편집표에 더했다. 전장 -10~-15 → 등용 -18~-24 → 지도·나라 -18~-21 → 열전 다시 오름 → 39~40초 비움(-18~-20) → 구미호 -9~-11(가장 큼). 섞은 뒤 loudnorm(평평하게 만든다)을 빼고 리미터만.
- **흠 검사(0.5초마다 시트):** 한글 — 송비 등용 카드의 장수 말 한 줄(「제 화살은 빗나가지 않사옵니다…」 · 그래서 그 칸은 1.1초로 짧게) · 각성 컷 카드 아래 붓글씨 그림 「각성」(fx/awaken/word.png · 그 앞에서 끊고 주몽 각성 컷은 뺐다). 빨간 사선: 쓴 구간 안에 없음(열전 4~5초 예고 줄은 피함). 흰 번쩍: 등용 가운데 0.6초는 잘라 냄 · 겨루기 Perfect 흰 베기(연출)는 둠. 멈춤: 로고 카드만(45.3~47.3).
- 15세 선: 해달 각성 컷은 가슴 노출이 커서 뺐다(찍어만 둠: `v3clips/haedal`).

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
| `joined` | 8~10 등용 | 판 저장 `woo0` → 담판 세 마디 → 손 → 확인 → 「다음 달」(두 번) → 등용 연출 `hireSceneHtml`(웃는 얼굴 → 번쩍 → Recruited). 달 넘기기까지는 진짜 시간, 그 뒤 얼림 |
| `raid-wake2` | 12~14.5 각성 | 열전 + 판 확대(`#zoom`) + 영구 각성 → Space · 컷인 뒤(3초~)를 쓴다 |
| `raid-ninetail` | 20~25 보스 | 열전 + 판 확대 · 1138초로 뛰고 구미호 체력을 25% 로 내려 아홉 꼬리를 부른다 |
| `raid-slam` | (예비) | 열전 + 판 확대 · 대두목 땅금 내려찍기 예고부터 |
| `awaken-b` | 14.5~17.5 각성(v1b) | 판 저장 none@2 · 주몽 판 고구려 → `__ascend('jm-songbi')`(송비) |
| `field-cav` | v2 0~9 실시간 전장 | `field.html?mvp&seed=4&reinforcements=cavalry` → 시작 단추 · `--find` · `--pre` 로 기병 컷 앞부터 (v2 절) |
| `capture-f` | v2 9~12 여장수 사로잡음 | 판 저장 none@2(주몽 판 고구려) → `__capScene('jm-songbi','jm-biryu-cap')` |
| `joined-f` · `jail-f` | v2 12~14 여장수 등용 · (예비) | woo0 판을 고쳐 송비를 옥에 → 담판 → 등용 · jail-f 는 담판이 저절로 떠 쓸모 적음 |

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

## v1 (12-01) — 첫 6초에 싸움 → 생포 · 죽은 12초를 걷어 냄

`D:/에셋창고/trailer/v1/first-realms-trailer-v1a.mp4`(각성 컷인 견지 쇠비) · `…-v1b.mp4`(송비 · 15세 선에서 더 무난한 그림) — 형이 고른다. 시트 `v1/contact.jpg`(1초마다) · `v1/contact-v1b.jpg` · `v1/hook.jpg`(앞 6초 0.2초마다).
`node --experimental-strip-types tools/trailer-cut.ts --edl v1a`(또는 `v1b`) · 편집표는 `tools/trailer-cut.ts` 의 `v1()` · 줌은 `zoom: [[토막 안 초, 배율, 가운데 x, y], …]`(zoompan · 코사인으로 이음) · `still: true` 는 한 칸 멈춤.

| 초 | 클립(시작) | 화면 | 자막 | 효과음(영상 기준 초 · 파일) |
|---|---|---|---|---|
| 0~1.55 | `battle`(8.8) 줌 1.0→3.2 | 맞붙는 한가운데 → 우리 장수(깃발)와 쓰러진 적장 쪽으로 다가감 | Defeat them. Capture them. | 0.05 `war_cry_h1.mp3` · 0 `war_drums_a.ogg`(-6) · 1.05 `raid/swing_2.ogg` |
| 1.55~1.75 | 같은 클립 10.35초 한 칸 멈춤 | 우리 장수가 쓰러진 적장에게 닿는 순간 | 〃 | 1.55 `capt_lock_g4.wav` · `capture_b.ogg` |
| 1.75~3.65 | 같은 클립 줌 3.2→1.0 | 적장을 머리에 이고 우리 진으로 | 〃 | |
| 3.65~8.0 | `battle`(12.25) | Great victory 큰 글 → 결과 띠(「Captured Sinji Keundol!」) | 〃 | 3.9 `horn_victory_a.ogg` |
| 8~10 | `joined`(1.2) | 사로잡은 읍차 갈미가 우리 장수가 됨 — 웃는 얼굴 크게 → 번쩍 → **Recruited** | Win them over. | 8.0 `hire_go_g3.mp3` |
| 10~12 | `op-map`(새 오프닝 36.8초 · 깃발이 다 선 뒤) 줌 1.3→1.5 | 일흔여덟 나라 깃발 | Seventy-eight kingdoms. | 10.0 `war_drum_c4.ogg` |
| 12~14.5 | `raid-wake2`(3.0 · 판 확대 + 편집 줌 2.0→2.3) | 금빛으로 깨어난 해비가 떼를 벰 · 「천지개벽」 컷인이 걷힌 뒤 | Then they awaken. | 12.2 `raid/skill_hit.ogg` · 13.1 `raid/swing_3.ogg` |
| 14.5~17.5 | `awaken`(3.2) / `awaken-b`(3.2) | 각성 컷인(쇠비 불꽃 범 / 송비 흰 학 날개) | Then they awaken. | 14.5 `ax_flash_g3.mp3` · 16.7 `ax_tiger_g2.mp3` / 16.9 `ax_crane_g1.mp3` |
| 17.5~20 | `duel`(1.2) | 겨루기 고리 정확 → 흰 번쩍 · Perfect! | | 18.25 `duel/perfect_h.mp3` · 18.3 `duel/crit_a.ogg` |
| 20~25 | `raid-ninetail`(0 · 판 확대 + 줌 1.75 · 위로 당겨 발밑 「구미호」 이름표를 뺌) | 구미호 아홉 꼬리 — 여우불이 사방으로 | | 20.1 `raid/boss_f_laugh_1.ogg` · 21.0 `raid/wind_1.ogg` · 22.6 `raid/hit_c2.ogg` · 25.1 `raid/boss_f_scream_1.ogg` |
| 25~27 | `raid-boss`(3.2 · 줌 1.75) | 구미호 분신 셋 | | |
| 27~30 | 로고 3초 | First Realms | No gacha. Wishlist now. | 27.0 `cmd_drum_c1.ogg` |

음악 `bgm_raid_boss.ogg` 38초부터 -5dB(효과음 아래) → 섞은 뒤 loudnorm → 한 번 재서 -14 LUFS 로 맞추고 리미터(참 피크 -1.5 아래).

**v0 에서 바뀐 까닭:**
- 담판 5초 뺌 → 등용 연출 2초(`hireSceneHtml` · 영어 「Recruited」 · 그림이 크다). 길: 판 저장 woo0 → 담판 세 마디 → 손 → 확인 → 「다음 달」 두 번(첫 번은 쉬는 장수 안내) — 이 길은 진짜 시간으로 돌고 달 넘긴 뒤부터 얼려 찍는다.
- 열전 각성은 판 확대 단추(`#zoom` · 게임 기능)를 누르고 찍고, 컷인 글이 걷힌 3초부터 쓴다.
- 구미호가 허옇게 뜬 까닭: **검수 표시가 아니라 거대 두목 판의 「안개 문」**(`src/raid/wide-view.ts` drawWideFog · 숲 `#c4d2bd` · 진하기 0.82). 두목과 싸우는 고리 밖을 안개로 덮는 실제 연출이다. 판 확대 + 편집 줌으로 고리 안을 크게 잡아 안개 몫을 줄였다.
- 보스는 아홉 꼬리(여우불 방사)를 골랐다. 대두목 땅금 내려찍기(`raid-slam`)도 찍었지만 떼가 많아 어수선하고 「45 연속 격파」 같은 한글 HUD 가 보인다.
- 898칸 → 900칸: 로고 카드(PNG 를 25fps 로 되풀이 → 148칸)가 2칸 모자랐다. 30fps 로 읽고 끝을 채운다.

**v1 판정(내 눈 · 시트로):** 900칸 · 30.0초 · 컷 시각이 편집표와 맞음(장면 바뀜 검출 8.0 · 12 · 14.5 · 17.5 · 20 · 25 · 27) · -14.3 LUFS · 참 피크 -2.3(v1a) / -2.1(v1b) dBFS · 약 17MB.
- 좋아진 곳: 첫 0.2초부터 싸움 한가운데 · 1.2~1.8초 줌에서 깃발 든 우리 장수와 쓰러진 적장이 한 화면에 크게(장수 키가 화면 높이의 3할 남짓) · 멈춘 뒤 적장을 이고 오는 모습 · Great victory · 등용 「Recruited」 · 밝은 지도 · 구미호가 크게.
- 아직 약한 곳: 포승줄은 이 싸움 판에 그림이 없어 안 보인다(사로잡음은 「이고 옴」 + 결과 띠의 작은 「Captured Sinji Keundol!」 로만 읽힌다) · 줌 3.2 는 1920 원본을 키운 것이라 조금 무르다 · 결과 띠에 한글 한 줄(「신지 큰돌이 사로잡히자 …」)이 작게 보인다(6~8초) · 등용은 웃는 얼굴 0.5초 → 번쩍 → Recruited 라 얼굴이 짧다.
- **4K 로 다시 찍기는 실패:** 같은 `--seed 3 --duel` 이라도 판 크기(960×540 · 1920×1080@2배)나 불러오기 시간이 달라지면 연습 판이 바뀌어(성 목책 판 · 생포 Blocked) 같은 생포 장면이 다시 안 나왔다. 다음에는 연습 판 대신 생포가 확정된 판(판 저장 + 전투 보고)을 여는 길이 필요하다.
## v2 (12-01) — 실시간 전장 · 기병 원군 · 여장수 송비 한 이야기

`D:/에셋창고/trailer/v2/first-realms-trailer-v2.mp4` — 30.0초 · 900칸 · -14.3 LUFS · 참 피크 -2.4 dBFS. 시트 `v2/contact.jpg`(1초마다) · `v2/hook.jpg`(앞 9초 0.25초마다). `node --experimental-strip-types tools/trailer-cut.ts --edl v2`.

| 초 | 클립(시작) | 화면 | 자막 | 효과음 |
|---|---|---|---|---|
| 0~2 | `field-early`(3.0) 줌 1.15→1.35 | 실시간 전장 넓은 샷 — 개울 · 두 군의 대형 · 깃발 | Command the field. | 0 `war_drums_a.ogg` |
| 2~3.5 | `field-late`(3.0) 줌 1.7→2.0 | 앞줄이 맞붙음(먼지) | 〃 | 2.0 `war_cry_h1.mp3` · 2.2 `battle_clash_g3.mp3` |
| 3.5~5 | `field-late`(5.8) 줌 →2.4 왼쪽 위 | 기병 원군 컷 「To the King!」(mainCavalryScene) | (화면 글) | 3.7 `public/realm/voice/cavalry-en.ogg` |
| 5~7 | `field-late`(7.3) 줌 2.1 | 우리 기병이 언덕에서 내리 달림 | | 5.0 `field_hoof_loop.ogg` |
| 7~9 | `field-late`(9.8) 줌 1.5 | 적이 흰 깃을 듦 · 「Enemy morale -3」 | | 7.3 `horn_victory_a.ogg` |
| 9~12 | `capture-f`(0.6) | 사로잡음 장면 — 송비 초상 → 쇠창살이 내려와 닫힘 · **Captured** | Defeat them. Capture them. | 10.4 `capt_lock_g4.wav` · `capture_b.ogg` |
| 12~14 | `joined-f`(1.0) | 다음 달 등용 — 송비 얼굴 크게 → 번쩍 → **Recruited** | Win them over. | 12.0 `hire_go_g3.mp3` |
| 14~16 | `op-map`(0) | 일흔여덟 나라 깃발 | Seventy-eight kingdoms. | 14.0 `war_drum_c4.ogg` |
| 16~18.5 | `raid-wake2`(3.0) | 열전 각성 해비 | Then they awaken. | 16.2 · 17.1 |
| 18.5~21 | `awaken-b`(3.4) | 송비 각성 컷인(흰 학 날개) | Then they awaken. | 18.5 `ax_flash_g3.mp3` · 20.5 `ax_crane_g1.mp3` |
| 21~23 | `duel`(1.2) | 겨루기 번쩍 · Perfect! | | 21.75 · 21.8 |
| 23~27 | `raid-ninetail`(0) **— 다시 찍을 것** | 구미호 아홉 꼬리 (분신·땅바닥 예고 표시 고침 뒤 다시) | | 23.1 · 24.0 · 25.6 |
| 27~30 | 로고 | | No gacha. Wishlist now. | 27.0 `cmd_drum_c1.ogg` |

- 실시간 전장 자막 후보: **「Command the field.」**(지금) · 「Hold the line. Call the riders.」
- 시간 배분: 전장 9초(새 기둥 · 화면이 가장 넓고 움직임이 많다) · 사로잡음 3초(초상이 크고 쇠창살이 닫히는 움직임이 있다) · 등용·지도는 2초(글 판) · 각성 5초를 열전 2.5 + 컷인 2.5 로 나눔(송비가 사로잡힘 → 등용 → 각성으로 한 사람의 이야기) · 겨루기 2초 · 보스 4초(다시 찍을 것).
- 장면 여는 길:
  - `field-cav` — `field.html?mvp&seed=4&reinforcements=cavalry` · 「.fd-go」(시작 단추 · 버튼 click 은 컷을 닫는 pointerdown/keydown 이 아니다)를 누르고 얼림. `--find "<식>"` 로 기병 컷(`.fd-cavalry-scene:not([hidden])`)이 뜨는 칸을 찾으니 시작 뒤 1168칸(38.9초) · `--pre 1000 --sec 13` 으로 그 앞부터 찍어 `field-late` · 0초부터 36초는 `field-early`. `map=high` 는 90초 안에 컷이 안 떴다.
  - **헤드리스에서 전장이 검게 찍힌다는 보고의 까닭(코드로 본 것):** `fieldready` 사건은 `?campaign` 으로 본편 iframe 안에서 열렸을 때만 보낸다(`field-main.ts` 1533 · `window.frameElement`) — 혼자 연 `field.html?mvp` 에서는 끝내 오지 않으니 그것을 기다리면 시간이 다 돼 빈 판(그림 받기 전)을 찍는다. 그리고 숨은 탭이면 rAF 를 걸지 않는다(1464). 이 도구는 보이는 헤드리스 탭 · 그림이 다 올 때까지 기다림(얼린 뒤) · 시작 단추를 누르는 길이라 판이 제대로 찍혔다.
  - `capture-f` — **개발판 손잡이를 하나 넣었다**: `src/ui/realm/app.ts` `__capScene(장수 id, 고을 id)` (import.meta.env.DEV 안 한 줄 · 본편 ceremonyFx 의 사로잡음 그림 `captureSceneHtml` 을 그대로 띄움 · 판·규칙 손대지 않음 · `npx tsc --noEmit` 통과). 본편에서 여장수가 사로잡히는 싸움을 헤드리스로 확정해 내는 길(판 저장 + 실제 전투)은 두 시간 안에 못 만들었다.
  - `joined-f` — 주몽 판(고구려) woo0 판 저장을 녹화기가 고쳐(`captiveIs('jm-songbi','biryuna')` · 헤드리스 임시 프로필에만) 송비를 옥에 두고 담판 → 손 → 다음 달.
- 송비를 고른 까닭: 초상을 열어 본 셋(해달 · 송비 · 소서노) 가운데 웃는 얼굴 · 옷이 다 가려짐 · 각성 그림도 노출이 적다(v1b 와 같은 사람) · 주몽 판에서 비류나 군의 실제 적장이다.
- 남은 흠: 사로잡음 장면 아래 글 「Persuade **him** and he becomes our hero」 — 여장수에게도 him(영어 글 일꾼에게) · 사로잡음 장면 배경 그림은 묶인 남자(정해진 사건 그림) · 실시간 전장 속 적 대장은 송비가 아니다(전장 시험판의 정해진 장수) · 기병 컷 그림은 화면 왼쪽 위의 작은 띠라 편집 줌으로 키웠다(조금 무르다) · 전장 병사는 줌 2.0 에서도 작다.

### v2.1 (12-01) — 그림 덜 뜸 고침 · 큰 기병 띠 · 게임 카메라 당김 · 적 대장 송비 · 끝 카드 새 글

`D:/에셋창고/trailer/v2/first-realms-trailer-v2.1.mp4` — 30.0초 · 900칸 · -14.3 LUFS · 참 피크 -2.1 dBFS. 시트 `v2/contact.jpg` · `v2/hook.jpg` · `v2/joined-zoom.jpg`(11.5~14초 0.1초마다) · 기병 띠 `v2/cav-1920.jpg` · `v2/cav-844.jpg`.
- **그림이 반만 뜬 까닭과 고침:** 녹화기는 JS 로 src 를 넣은 그림만 기다렸다(pending). 등용 연출의 금빛 액자처럼 연출이 뜬 뒤 innerHTML 로 붙는 `<img>` 와 CSS 배경 그림은 세지 않아, 덜 받은 채 찍혔다. 이제 **칸마다 찍기 전에** 화면의 모든 `<img>` 가 받아지고 디코드됐는지 · 보이는 요소의 CSS 배경 그림 주소를 같은 주소로 받아 다 왔는지 확인하고, 안 됐으면 시계를 얼린 채 기다린다(`__rec.ready()` · 모든 장면). 기다리는 동안 새로 생긴 CSS 애니메이션도 그 칸에서 바로 멈춰 둔다. joined-f · capture-f · awaken-b 를 다시 찍었고 `joined-zoom.jpg` 에서 액자가 1.9초부터 끝까지 온전하다.
- **기병 띠:** mainCavalryScene.css 를 키운 판(코디네이터가 고침)으로 다시 찍었다. 1920 에서 가운데 1280×380 띠 · 글 「To the King!」 · 위 HUD(높이 40px)와 겹치지 않음 · 잘림 없음. 844×390 에서 화면 폭 띠 · 글 가운데 · 잘림·겹침 없음.
- **게임 카메라 당김:** 전장은 휠로 당긴다(`setUserZoom` · 최대 2.5배). 녹화기가 캔버스에 WheelEvent 여섯 번을 보낸다(`field-cav2` · 기병 컷은 wheel 에 닫히니 컷 전에 · `--zoomAt` 칸). 병사 키 약 80px(1080 화면). 넓은 샷은 맨 앞 1.5초만(field-early).
- **적 대장 = 송비:** `field.html` 의 `foehero=songbi`(띠 열쇠 · 머리말에 없는 숨은 인자 · field-main.ts 144줄). 맞붙는 2초(1.5~3.5초)에 파란 고리 안 송비(노란 저고리)가 보인다. 기병 컷은 시작 뒤 1175칸(39.2초)으로 거의 같다.
- 사로잡음 장면은 쇠창살이 닫힌 직후까지만(2.5초) — 아래 작은 글 「Persuade him…」 이 오래 읽히지 않게. 「him」 은 영어 글 쪽 흠(다른 일꾼).
- 보스 23~27초: 대두목 땅금 내려찍기(새 땅바닥 예고 · 판 확대 + 줌 1.7) 2초 + 구미호 분신 셋이 갈라지는 순간 2초 — **구미호 자리는 등장 영상(`D:/에셋창고/trailer/clips/gumiho-entrance.mp4`)으로 갈아 끼울 것**(형 12-01: 공격 말고 멋진 등장씬).
- 끝 카드: 로고만 1초 → **「Capture. Awaken. Unite.」** + 작게 **「Wishlist on Steam」**(「No gacha」 는 뺌 · 형 12-01).
- 한 번 실패: 녹화 도중 한 판이 `reinforcements=cavalry` 가 빠진 채(예비 기병 없음) 열려 기병이 오지 않았다 — 같은 명령으로 다시 찍으니 맞았다(개발 서버가 그 순간 다른 판을 낸 듯 · 까닭은 못 봄). raid-slam 한 번은 `appendChild` null 로 실패 · 다시 찍어 됨.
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
- 생포 장면을 고해상도로: 생포가 늘 나오는 판(판 저장 + 전투 보고 · 또는 연습 판 결과를 고정하는 개발 손잡이)을 `--size 3840x2160 --zoom 2` 로 찍어 줌 4~5 에서도 또렷하게. 포승줄 그림이 싸움 판에 들어오면 그 순간을 멈춤으로.
- 담판 토막을 줄이거나(2초) 담판의 「벽이 무너지는」 순간만. 열전 HUD·비기 이름·담판 대사 영어 옮김이 끝나면 다시 찍는다(명령 한 줄).
- 생포·각성 컷 뒤 「우리 장수가 되었다」 화면(영웅전 카드 등).

## 60초 최종판 출처 표기 (12-08 형 「영상 끝 박물관 문구 지워라」)

영상 안의 「동검 사진: 국립중앙박물관」 줄은 뺐다. 오프닝 동검은 국립중앙박물관 소장품 사진(본관11377 · 공공누리 제1유형)을 바탕으로 만들었으니 **출처는 영상 밖에 꼭 적는다** — 유튜브 설명 · 스팀 트레일러/상점 설명 · 보도 자료의 끝줄:
- 한국어: 동검 사진 출처: 국립중앙박물관 (공공누리 제1유형)
- English: Bronze dagger photograph: National Museum of Korea (KOGL Type 1)

편집 스크립트는 `D:/에셋창고/열국군웅전-트레일러-1206/recut-final.py --lang ko|en --music <wav>` 하나 (한국어판·영어판 같은 편집).
